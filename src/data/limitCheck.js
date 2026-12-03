/*
 * Configuration › Limits › Check Transaction and Day End (sample logic until the Limit Service API exists).
 *   - checkTransaction: what the deal screen asks before anything is saved: which limits apply, how full each would be,
 *     and whether the transaction may go ahead. Nothing is stored.
 *   - dayEnd: what the service does on its own at each business-date roll: revalue, reset daily measures, expire limits,
 *     warn about reviews, end excesses and release stale reservations. A preview: nothing is stored.
 */
import {
  FX_TO_NGN,
  LIMIT_COUNTRIES,
  LIMIT_GROUPS,
  LIMIT_TEAMS,
  ccyOf,
  cptyOf,
  dealerOf,
  dealsOf,
  findLimitType,
  fmtM,
  fmtPct,
  limitStore,
  lineOf,
  panelKeyOf,
  typeName,
} from './limits.js';
import { formatDay, todayIso } from '../utils/format.js';

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const convert = (amount, from, to) => (amount * (FX_TO_NGN[from] ?? 1)) / (FX_TO_NGN[to] ?? 1);
const nameOf = (list, id) => list.find((x) => x.id === id)?.name ?? id;
export const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 864e5);
const keyOf = (r) => panelKeyOf(findLimitType(r.typeCode));
const inScope = (scope, product) => !scope?.length || scope.includes('All Product Types') || scope.includes(product);
const PREFIX = (product) => (/^FX/.test(product) ? 'FX' : /Paper|Bond|Bill/.test(product) ? 'SEC' : /Repo/.test(product) ? 'RP' : 'MM');

// the order results are listed in: the counterparty first, then what sits above it, then the dealer and the product
const ORDER = ['counterparty', 'group', 'settlement', 'country', 'tenor', 'dealer', 'dealerGroup', 'product'];

/* ---------- Check Transaction ---------- */

export const CHECK_DEFAULTS = { product: 'MM Placement', counterparty: 'CPTY_BANK_A', amount: '5000', currency: 'NGN', tenor: '30', dealer: 'DEALER_01' };

// the limits a transaction touches, each with "how this transaction counts" against it
function applicable(t, limits) {
  const cp = cptyOf(t.counterparty);
  const dealer = dealerOf(t.dealer);
  return limits
    .filter((r) => r.status === 'Active' && !r.pending?.type?.includes('create'))
    .map((r) => {
      const k = keyOf(r);
      if (k === 'counterparty' && r.counterparty === t.counterparty && inScope(r.productScope, t.product)) return { r, k, counts: 'Principal' };
      if (k === 'group' && cp?.group && r.group === cp.group && inScope(r.productScope, t.product)) return { r, k, counts: `Principal — member of ${nameOf(LIMIT_GROUPS, cp.group)}` };
      if (k === 'settlement' && r.counterparty === t.counterparty && (r.paymentCurrencies ?? []).includes(t.currency)) return { r, k, counts: `Payment on value date ${formatDay(addDays(todayIso(), 2))}` };
      if (k === 'country' && cp && r.country === cp.country && (!r.kinds || r.kinds === 'All' || r.kinds === cp.kind)) return { r, k, counts: `Counterparty exposure in ${nameOf(LIMIT_COUNTRIES, r.country)}, converted` };
      if (k === 'tenor' && ((r.appliesTo === 'Product Type' && r.productType === t.product) || (r.appliesTo !== 'Product Type' && r.counterparty === t.counterparty && inScope(r.productScope, t.product)))) return { r, k, counts: 'Tenor of the deal' };
      if (k === 'dealer' && r.dealer === t.dealer && r.productType === t.product) return { r, k, counts: 'Amount dealt today' };
      if (k === 'dealerGroup' && dealer && r.team === dealer.team && inScope(r.productScope, t.product)) return { r, k, counts: `Amount dealt today — member of ${nameOf(LIMIT_TEAMS, r.team)}` };
      if (k === 'product' && r.productType === t.product && (!dealer || r.desk === dealer.desk)) return { r, k, counts: r.measuredOn || 'Outstanding notional' };
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
}

const OUT = {
  pass: { tone: 'green', label: 'Pass' },
  warn: { tone: 'amber', label: 'Pass — warning' },
  soft: { tone: 'amber', label: 'Over — soft limit' },
  stop: { tone: 'red', label: 'Stopped' },
};

export function checkTransaction(t, limits = limitStore.getAll()) {
  const amount = num(t.amount) * 1e6;
  const tenor = num(t.tenor);
  const rows = applicable(t, limits).map(({ r, k, counts }) => {
    const ccy = ccyOf(r);
    const base = { id: r.id, r, k, counts, ccy, type: typeName(r.typeCode), control: r.control === 'Soft limit' ? 'Soft' : 'Hard' };
    if (k === 'tenor') {
      const max = num(r.maxTenor);
      const over = tenor > max;
      return { ...base, tenor: { days: tenor, max }, outcome: over ? { ...OUT.stop, code: 'LMT-015', text: `${tenor} days is over the ${max}-day maximum` } : { ...OUT.pass, text: `${tenor} days against a maximum of ${max}` } };
    }
    const line = lineOf(r);
    const before = k === 'settlement' ? 0 : num(r.used);
    const thisAmt = convert(amount, t.currency, ccy);
    const after = before + thisAmt;
    const pctBefore = line ? (before / line) * 100 : 0;
    const pct = line ? (after / line) * 100 : 0;
    const level = num(r.levelPct) || 100;
    const warn = num(r.warningPct) || 80;
    const over = after - (line * level) / 100;
    let outcome;
    // a dealer limit's per-deal maximum stops a single deal above it, whatever the day's total
    if ((k === 'dealer' || k === 'dealerGroup') && num(r.maxPerDay) > 0 && thisAmt > num(r.amount)) outcome = { ...OUT.stop, code: 'LMT-014', text: `Above the ${ccy} ${fmtM(num(r.amount))}m maximum per deal` };
    else if (pct > level) {
      const text = `Would take the limit to ${fmtPct(pct)}, ${ccy} ${fmtM(over)}m over`;
      outcome = r.control === 'Soft limit' ? { ...OUT.soft, code: 'LMT-013', text: `${text}; goes ahead and raises an alert` } : { ...OUT.stop, code: 'LMT-014', text };
    } else if (pct >= warn) outcome = { ...OUT.warn, text: 'In the warning zone' };
    else outcome = { ...OUT.pass, text: '' };
    return { ...base, line, before, this: thisAmt, after, pctBefore, pct, warn, level, available: line * (level / 100) - after, converted: t.currency !== ccy ? { from: t.currency, to: ccy, amount } : null, outcome };
  });
  const stopped = rows.filter((x) => x.outcome.tone === 'red');
  const soft = rows.filter((x) => x.outcome === OUT.soft || x.outcome.label === OUT.soft.label);
  const warned = rows.filter((x) => x.outcome.label === OUT.warn.label);
  const verdict = !rows.length
    ? { tone: 'slate', label: 'No limit applies', text: 'No active limit covers this product, counterparty and dealer.' }
    : stopped.length
      ? { tone: 'red', label: 'Stopped — not saved', text: 'A hard limit stops this transaction. It can go ahead only with an approved override.' }
      : soft.length
        ? { tone: 'amber', label: 'Goes ahead — with alerts', text: 'A soft limit is exceeded: the transaction is saved and the limit owner is alerted.' }
        : warned.length
          ? { tone: 'amber', label: 'Passes — with warnings', text: 'Every limit holds; some reach their warning level.' }
          : { tone: 'green', label: 'Passes', text: 'Every limit holds.' };
  const ref = `${PREFIX(t.product)}-2026-000508`;
  return { ref, rows, verdict, input: t };
}

/* ---------- Day End ---------- */

export const DAY_END_DEFAULTS = { rate: '1500', mvMove: '0', days: '1' };
export const ADVANCE_OPTIONS = [
  { value: '1', label: '1 day' },
  { value: '7', label: '7 days' },
  { value: '14', label: '14 days' },
  { value: '35', label: '35 days' },
];
const DAILY = (r, k) => k === 'dealer' || k === 'dealerGroup' || k === 'settlement' || (k === 'product' && r.measuredOn === 'Amount dealt today') || (k === 'stoploss' && r.period === 'Daily');
const MARKET = (r) => /Market value/.test(r.measuredOn ?? '');

// the limits the day end looks at, as they stand now
export function dayEndWatch(limits = limitStore.getAll(), today = todayIso()) {
  return limits
    .filter((r) => r.status === 'Active' && lineOf(r))
    .map((r) => ({ r, id: r.id, expires: r.expiryDate, expiresIn: daysBetween(today, r.expiryDate), review: r.reviewDate, excessUntil: r.excessUntil || '', pct: (num(r.used) / lineOf(r)) * 100 }))
    .sort((a, b) => a.expiresIn - b.expiresIn || b.pct - a.pct);
}

export function dayEnd(input, limits = limitStore.getAll(), today = todayIso()) {
  const rate = num(input.rate) || FX_TO_NGN.USD;
  const mv = num(input.mvMove);
  const days = Math.max(1, num(input.days));
  const date = addDays(today, days);
  const steps = { revalued: 0, reset: 0, expired: 0, reviews: 0, excess: 0, alerts: 0 };
  const rows = dayEndWatch(limits, today).map(({ r }) => {
    const k = keyOf(r);
    const ccy = ccyOf(r);
    const line = lineOf(r);
    const level = num(r.levelPct) || 100;
    const warn = num(r.warningPct) || 80;
    const before = num(r.used);
    let after = before;
    const events = [];
    // 1. revalue: USD usage on NGN limits and NGN usage on foreign-currency limits move with the closing rate
    if (rate !== FX_TO_NGN.USD) {
      if (ccy === 'NGN') {
        const usd = dealsOf(r).filter((d) => /^USD/.test(d.amount) || /^FX/.test(d.product)).reduce((t, d) => t + d.used, 0);
        after += usd * (rate / FX_TO_NGN.USD - 1);
      } else {
        const ngn = before * 0.4;
        after += ngn * (FX_TO_NGN.USD / rate - 1);
      }
    }
    // market-value measures follow prices
    if (mv && MARKET(r)) after *= 1 + mv / 100;
    if (Math.abs(after - before) >= 1) (steps.revalued++, events.push({ tone: 'blue', label: 'Revalued', text: `${ccy} ${fmtM(before)}m to ${fmtM(after)}m` }));
    // 2. daily measures start again at zero
    if (DAILY(r, k) && after > 0) {
      after = 0;
      steps.reset++;
      events.push({ tone: 'slate', label: 'Daily measure reset', text: 'Starts the new business date at zero' });
    }
    const pctBefore = (before / line) * 100;
    const pct = (after / line) * 100;
    // 3. expiry
    if (r.expiryDate && r.expiryDate <= date) (steps.expired++, events.push({ tone: 'red', label: 'Expired', text: `${formatDay(r.expiryDate)}: ${r.onExpiry === 'Suspend' ? 'limit suspended' : 'new deals blocked'}` }));
    // 4. review warnings: due within 30 days of the new date
    else if (r.reviewDate && r.reviewDate <= addDays(date, 30)) (steps.reviews++, steps.alerts++, events.push({ tone: 'purple', label: r.reviewDate <= date ? 'Review overdue' : 'Review due', text: `Review ${formatDay(r.reviewDate)}; "Review due" alert to the owner` }));
    // 5. a temporary excess that ends
    if (r.excessUntil && r.excessUntil <= date) (steps.excess++, events.push({ tone: pct > level ? 'red' : 'slate', label: pct > level ? 'Excess ended over limit' : 'Excess ended', text: `Temporary excess ended ${formatDay(r.excessUntil)}` }));
    // a limit passed without a new deal
    if (pct > level && pctBefore <= level) (steps.alerts++, events.push({ tone: 'red', label: 'Breach (passive)', text: `Now ${fmtPct(pct)} of its line; alert raised` }));
    else if (pct > level) events.push({ tone: 'red', label: 'Still over', text: `${fmtPct(pct)}; its open alert stays` });
    else if (pct >= warn && pctBefore < warn) (steps.alerts++, events.push({ tone: 'amber', label: 'Warning', text: `Now ${fmtPct(pct)}; warning alert raised` }));
    return { id: r.id, r, ccy, line, before, after, pctBefore, pct, events };
  });
  return {
    date,
    rate,
    mv,
    rows,
    steps: [
      { key: 'revalued', label: 'Revalued', value: steps.revalued },
      { key: 'reset', label: 'Daily measures reset', value: steps.reset },
      { key: 'expired', label: 'Limits expired', value: steps.expired },
      { key: 'reviews', label: 'Review warnings', value: steps.reviews },
      { key: 'excess', label: 'Excesses ended', value: steps.excess },
      { key: 'reservations', label: 'Stale reservations released', value: 0 },
      { key: 'alerts', label: 'Alerts raised', value: steps.alerts },
    ],
  };
}
