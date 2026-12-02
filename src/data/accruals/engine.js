/*
 * Accrual Engine — pure calculation (Kachasi Accrual Engine spec KCH-DES-ACC-001 and its Build Blueprint).
 * No clock, no I/O: every function takes what it needs. The store (store.js) holds state and calls these.
 *
 * Seven principles: one entry per component per day · append-only ledger · back-dated change is recompute-and-diff ·
 * every entry explains itself · compute exactly, round once · a closed period stays closed · a component that cannot
 * accrue stops the day.
 */
import { TYPES, MINOR_UNITS, DENOMINATOR, pairFor, MEMO_PAIR, PPA_CREDIT } from './config.js';

// ---------- dates (ISO yyyy-mm-dd, UTC arithmetic) ----------
const toUtc = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const addDays = (iso, n) => new Date(toUtc(iso) + n * 86400000).toISOString().slice(0, 10);
export const days = (from, to) => Math.round((toUtc(to) - toUtc(from)) / 86400000);
export const monthOf = (iso) => iso.slice(0, 7);
export const minDate = (a, b) => (a < b ? a : b);
// "Oct 25, 2026" — the app's date style, for sentences
const DAY_FMT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export const dayText = (iso) => DAY_FMT.format(new Date(`${iso}T00:00:00Z`));

// ---------- money: compute exactly, round once (half-even to the currency's minor unit) ----------
export function roundHalfEven(x, dp = 2) {
  const m = 10 ** dp;
  const v = x * m;
  const f = Math.floor(v);
  const diff = v - f;
  if (Math.abs(diff - 0.5) < 1e-7) return (f % 2 === 0 ? f : f + 1) / m;
  return Math.round(v) / m;
}
export const roundCcy = (x, ccy) => roundHalfEven(x, MINOR_UNITS[ccy] ?? 2);
const NUM_FMT = {};
export const fmt = (n, dp = 2) => (NUM_FMT[dp] ??= new Intl.NumberFormat('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp })).format(Number(n));
export const money = (ccy, n) => `${ccy} ${fmt(n, MINOR_UNITS[ccy] ?? 2)}`;

export const isTimeBased = (c) => TYPES[c.type]?.kind === 'time';
export const isAmortised = (c) => TYPES[c.type]?.kind === 'amort';

// ---------- §5.1 basis and rate on a day ----------
const lastFrom = (list, d) => (list ?? []).filter((x) => x.from <= d).sort((a, b) => (a.from < b.from ? -1 : 1)).at(-1);
export const basisOn = (c, d) => lastFrom(c.basisHistory, d)?.amount ?? 0;

// fixings: [{ benchmark, resetDate, value }]; assumeLatest only for projections and previews, never the daily run
export function rateOn(c, d, fixings, { assumeLatest = false } = {}) {
  const r = c.rate;
  if (r.kind === 'FIXED') {
    const step = lastFrom(r.steps, d);
    const value = step ? step.value : r.value;
    return { ok: true, rate: value, src: step ? `fixed ${value}% (step from ${step.from})` : `fixed ${value}%` };
  }
  const reset = (r.resets ?? []).filter((x) => x <= d).sort().at(-1);
  const spreadStep = lastFrom(r.spreadSteps, d);
  const spread = spreadStep ? spreadStep.value : r.spread;
  let fx = fixings.find((f) => f.benchmark === r.benchmark && f.resetDate === reset);
  let assumed = false;
  if (!fx && assumeLatest) {
    fx = fixings.filter((f) => f.benchmark === r.benchmark && f.resetDate <= (reset ?? d)).sort((a, b) => (a.resetDate < b.resetDate ? -1 : 1)).at(-1);
    assumed = Boolean(fx);
  }
  if (!fx) return { ok: false, why: `No ${r.benchmark} fixing for reset ${reset}` };
  const rate = +(fx.value + spread).toFixed(10);
  return { ok: true, rate, src: `${r.benchmark} ${fx.value}% (reset ${reset}${assumed ? ', latest fixing assumed' : ''}) + spread ${spread}%` };
}

// ---------- §5.2 daily amount ----------
const inSuspension = (c, d) => c.suspendedFrom && c.suspendedFrom <= d && !(c.reinstatedFrom && c.reinstatedFrom <= d);

// activeBefore(d) → Σ of ACTIVE non-reversal entries of this component before d (amortised final-day absorption)
export function compute(c, d, fixings, { activeSumBefore = 0, assumeLatest = false } = {}) {
  if (isTimeBased(c)) {
    const basis = basisOn(c, d);
    const r = rateOn(c, d, fixings, { assumeLatest });
    if (!r.ok) return { ok: false, why: r.why };
    const den = DENOMINATOR[c.dayCount];
    const exact = (basis * r.rate) / 100 / den;
    const amount = roundCcy(exact, c.ccy);
    return {
      ok: true,
      type: inSuspension(c, d) ? 'MEMO' : 'ACCRUAL',
      exact,
      amount,
      basis,
      rate: r.rate,
      src: r.src,
      formula: `${fmt(basis)} × ${r.rate.toFixed(4)}% × 1/${den}  (${c.dayCount}) = ${exact.toFixed(6)} → rounded ${fmt(amount)}`,
    };
  }
  // amortised: straight-line over the tenor, or over the re-amortisation window; the last day takes the remainder
  const last = addDays(c.end, -1);
  const re = c.reamort && d >= c.reamort.from ? c.reamort : null;
  const daily = re ? re.remaining / re.days : c.total / days(c.start, c.end);
  if (d === last) {
    const amount = roundCcy(c.total - activeSumBefore, c.ccy);
    return { ok: true, type: inSuspension(c, d) ? 'MEMO' : 'RECOGNITION', exact: c.total - activeSumBefore, amount, basis: c.total, rate: null, src: 'final day absorbs the residual', formula: `${fmt(c.total)} − ${fmt(activeSumBefore)} recognised before = ${fmt(amount)} (final day)` };
  }
  const amount = roundCcy(daily, c.ccy);
  return {
    ok: true,
    type: inSuspension(c, d) ? 'MEMO' : 'RECOGNITION',
    exact: daily,
    amount,
    basis: re ? re.remaining : c.total,
    rate: null,
    src: re ? `re-amortised from ${re.from} over ${re.days} days` : `straight-line over ${days(c.start, c.end)} days`,
    formula: re ? `${fmt(re.remaining)} ÷ ${re.days} days = ${daily.toFixed(6)} → rounded ${fmt(amount)}` : `${fmt(c.total)} ÷ ${days(c.start, c.end)} days = ${daily.toFixed(6)} → rounded ${fmt(amount)}`,
  };
}

// ---------- ledger helpers ----------
export const activeEntryOn = (ledger, cid, d) => ledger.find((e) => e.cid === cid && e.date === d && e.status === 'ACTIVE' && e.type !== 'REVERSAL');
export const activeSumBefore = (ledger, cid, d) => roundHalfEven(ledger.filter((e) => e.cid === cid && e.date < d && e.status === 'ACTIVE' && e.type !== 'REVERSAL' && e.type !== 'MEMO').reduce((s, e) => s + e.amount, 0), 6);

// ---------- §6.1 accrue one component up to a date (mutates copies the store hands in) ----------
export function accrue(c, upto, runId, ctx) {
  // ctx: { ledger (array, appended to), fixings, nextId(), locked(month) }
  const res = { written: 0, skipped: 0, failed: null };
  if (c.status === 'CLOSED') return res;
  const first = c.lastAccrued ? addDays(c.lastAccrued, 1) : c.start;
  const stop = minDate(upto, addDays(c.end, -1));
  if (first > stop) {
    res.skipped += 1;
    return res;
  }
  for (let d = first; d <= stop; d = addDays(d, 1)) {
    if (activeEntryOn(ctx.ledger, c.id, d)) {
      res.skipped += 1;
      c.lastAccrued = d;
      continue;
    }
    const r = compute(c, d, ctx.fixings, { activeSumBefore: activeSumBefore(ctx.ledger, c.id, d) });
    if (!r.ok) {
      res.failed = { cid: c.id, date: d, why: r.why };
      break;
    }
    ctx.ledger.push({ id: ctx.nextId(), cid: c.id, date: d, type: r.type, amount: r.amount, exact: r.exact, basis: r.basis, rate: r.rate, src: r.src, formula: r.formula, dayCount: c.dayCount, version: c.version, runId, status: 'ACTIVE', ccy: c.ccy, ppa: false });
    res.written += 1;
    c.lastAccrued = d;
  }
  if (c.lastAccrued === addDays(c.end, -1) && c.status !== 'SUSPENDED') c.status = 'CLOSED';
  return res;
}

// ---------- §6.3 posting aggregation ----------
export function aggregate(entries, components) {
  const byId = Object.fromEntries(components.map((c) => [c.id, c]));
  const map = new Map();
  for (const e of entries) {
    if (e.type === 'REVERSAL' && !byId[e.cid]) continue;
    const c = byId[e.cid];
    const pair = e.type === 'MEMO' ? MEMO_PAIR : pairFor(c.type);
    const credit = e.ppa ? PPA_CREDIT : pair.credit;
    const key = `${pair.debit}|${credit}|${e.ccy}`;
    const row = map.get(key) ?? { debit: pair.debit, credit, ccy: e.ccy, amount: 0, count: 0, entries: [] };
    row.amount = roundHalfEven(row.amount + e.amount, 6);
    row.count += 1;
    row.entries.push(e.id);
    map.set(key, row);
  }
  return [...map.values()].map((r) => ({ ...r, amount: roundCcy(r.amount, r.ccy) }));
}
export const sumByCcy = (rows) => rows.reduce((acc, r) => ({ ...acc, [r.ccy]: roundHalfEven((acc[r.ccy] ?? 0) + r.amount, 6) }), {});

// ---------- §6.4 balances, projection, settlement quote ----------
export function balances(c, ledger) {
  const mine = ledger.filter((e) => e.cid === c.id && e.status === 'ACTIVE');
  const accrued = roundCcy(mine.filter((e) => e.type === 'ACCRUAL' || e.type === 'RECOGNITION').reduce((s, e) => s + e.amount, 0), c.ccy);
  const memo = roundCcy(mine.filter((e) => e.type === 'MEMO').reduce((s, e) => s + e.amount, 0), c.ccy);
  const deferred = isAmortised(c) ? roundCcy(c.total - accrued, c.ccy) : null;
  return { accrued, memo, deferred };
}

export function projection(c, ledger, fixings) {
  if (c.status === 'CLOSED') return { amount: 0, days: 0 };
  const from = c.lastAccrued ? addDays(c.lastAccrued, 1) : c.start;
  const last = addDays(c.end, -1);
  let sum = 0;
  let n = 0;
  let before = activeSumBefore(ledger, c.id, from);
  for (let d = from; d <= last; d = addDays(d, 1)) {
    const r = compute(c, d, fixings, { activeSumBefore: before, assumeLatest: true });
    if (!r.ok || r.type === 'MEMO') continue;
    sum += r.amount;
    before += r.amount;
    n += 1;
  }
  return { amount: roundCcy(sum, c.ccy), days: n };
}

export function settlementQuote(c, components, ledger, businessDate) {
  if (!isTimeBased(c) || c.type !== 'INTEREST_RECEIVABLE') return null;
  const same = components.filter((x) => x.instrument === c.instrument && isTimeBased(x));
  const extra = same.reduce((s, x) => {
    const b = balances(x, ledger);
    return s + b.accrued + b.memo;
  }, 0);
  return roundCcy(basisOn(c, businessDate) + extra, c.ccy);
}

// expected today: Σ compute(businessDate) by currency, memo included, latest fixing assumed where unpublished
export function expectedOn(components, fixings, d, ledger) {
  const out = {};
  for (const c of components) {
    if (c.status === 'CLOSED' || c.start > d || addDays(c.end, -1) < d) continue;
    const r = compute(c, d, fixings, { activeSumBefore: activeSumBefore(ledger, c.id, d), assumeLatest: true });
    if (r.ok) out[c.ccy] = roundHalfEven((out[c.ccy] ?? 0) + r.amount, 6);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, roundCcy(v, k)]));
}

// ---------- §6.5 amendment: recompute-and-diff ----------
export function previewAmendment(c, change, ledger, fixings, isLocked) {
  const c2 = JSON.parse(JSON.stringify(c));
  c2.version = c.version + 1;
  const { kind, value, eff } = change;
  if (kind === 'TENOR') {
    const from = c.lastAccrued ? addDays(c.lastAccrued, 1) : c.start;
    const b = balances(c, ledger);
    const remaining = roundCcy(c.total - b.accrued, c.ccy);
    c2.end = value;
    c2.reamort = { from, remaining, days: days(from, value) };
    return { c2, rows: [], delta: 0, ppa: false, prospective: true, summary: `Prospective: ${money(c.ccy, remaining)} re-amortised over ${days(from, value)} days from ${dayText(from)} (was ${days(from, c.end)}); no past entries change.` };
  }
  if (kind === 'RATE') {
    if (c.rate.kind === 'FIXED') c2.rate.steps = [...(c.rate.steps ?? []).filter((s) => s.from < eff), { from: eff, value: +value }];
    else c2.rate.spreadSteps = [...(c.rate.spreadSteps ?? []).filter((s) => s.from < eff), { from: eff, value: +value }];
  }
  if (kind === 'TOTAL') c2.total = +value;
  if (kind === 'BASIS') c2.basisHistory = [...c.basisHistory.filter((s) => s.from < eff), { from: eff, amount: +value }];
  const rows = [];
  let delta = 0;
  if (c.lastAccrued && eff <= c.lastAccrued) {
    for (let d = eff; d <= c.lastAccrued; d = addDays(d, 1)) {
      const actual = activeEntryOn(ledger, c.id, d);
      if (!actual) continue;
      const exp = compute(c2, d, fixings, { assumeLatest: true });
      if (!exp.ok) continue;
      if (actual.amount !== exp.amount || actual.type !== exp.type) {
        const locked = isLocked(monthOf(d));
        rows.push({ date: d, oldId: actual.id, old: actual.amount, oldType: actual.type, new: exp.amount, newType: exp.type, exp, locked });
        if (actual.type !== 'MEMO') delta -= actual.amount;
        if (exp.type !== 'MEMO') delta += exp.amount;
      }
    }
  }
  delta = roundCcy(delta, c.ccy);
  const ppa = rows.some((r) => r.locked);
  const summary = rows.length
    ? `${rows.length} days affected (${dayText(rows[0].date)} → ${dayText(rows.at(-1).date)}); net P&L ${delta >= 0 ? '+' : '−'} ${money(c.ccy, Math.abs(delta))}${ppa ? `; ${rows.filter((r) => r.locked).length} days in a locked month → prior-period adjustment` : ''}.`
    : 'No past entries change.';
  return { c2, rows, delta, ppa, prospective: rows.length === 0, summary };
}

// returns { component, appended } — the store replaces the component and appends entries; originals become REVERSED
export function applyAmendment(c, preview, ledger, runId, nextId) {
  const appended = [];
  for (const row of preview.rows) {
    const old = ledger.find((e) => e.id === row.oldId);
    old.status = 'REVERSED';
    appended.push({ id: nextId(), cid: c.id, date: row.date, type: 'REVERSAL', amount: -old.amount, exact: -old.exact, basis: old.basis, rate: old.rate, src: `reversal of ${old.id}`, formula: `reversal of ${old.id}: −${fmt(old.amount)}`, dayCount: old.dayCount, version: old.version, runId, status: 'ACTIVE', ccy: c.ccy, reversalOf: old.id, ppa: row.locked });
    const e = row.exp;
    appended.push({ id: nextId(), cid: c.id, date: row.date, type: e.type, amount: e.amount, exact: e.exact, basis: e.basis, rate: e.rate, src: e.src, formula: e.formula, dayCount: c.dayCount, version: preview.c2.version, runId, status: 'ACTIVE', ccy: c.ccy, ppa: row.locked });
  }
  const component = { ...preview.c2, lastAccrued: c.lastAccrued, status: c.status };
  return { component, appended };
}
