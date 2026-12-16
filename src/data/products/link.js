// How products reach the deal screens (Products-Module.md §15): the pick lists, the set-up a deal uses, the rules at
// Save, and what the deal stores. The deal screens' old fixed set-ups (config/dealFamilies.js) are matched by code and
// only give a new deal its sample rate, tenor and counterparty.
import { FX_PRODUCTS, MM_PRODUCTS, REPO_PRODUCTS, callProduct, findInstrument } from '../../config/dealFamilies.js';
import { PRODUCT_FINDERS, PRODUCT_LINK, PRODUCT_LISTS } from '../../config/dealProducts.js';
import { pairLabel, pairsStore } from '../currencyPairs.js';
import { CUSTOMER_TYPES, cpTypeOf, pairOf } from './refs.js';
import { isBlank, isLive, num, today } from './core.js';
import { engineOf, fxStore, tenorsOf, tierFor } from './fx.js';
import { mmStore } from './mm.js';
import { repoStore } from './repo.js';
import { debtProductStore } from './debt.js';

const open = (r, on = today()) => isLive(r) && (!r.v.from || r.v.from <= on) && (!r.v.to || r.v.to > on);
const SAMPLE_CPTY = { 'Financial Institution': 'ZENITH', 'Central Bank': 'CBN', Corporate: 'DANGOTE', SME: 'NBL', Individual: 'INDV-001' };
const bandOf = (v, ccy) => {
  const b = v.bands?.find((x) => x.ccy === ccy) ?? v.bands?.[0];
  return b ? [num(b.min), num(b.max)] : [0, 100];
};
const inBand = (rate, [lo, hi]) => Math.min(Math.max(rate, lo), hi);

/* ---------- money market ---------- */
const OLD_MM = [...MM_PRODUCTS.deposit, ...MM_PRODUCTS.lending];
const lendingOnly = (r) => r.v.direction === 'Placement' && r.v.cpTypes.every((t) => CUSTOMER_TYPES.includes(t));
function mmSetup(r) {
  const old = OLD_MM.find((o) => o.code === r.v.code);
  const ccy = r.v.currencies[0];
  const band = bandOf(r.v, ccy);
  return { currency: ccy, rateType: 'Fixed', interestPayments: isBlank(r.v.payOptions) ? ['At maturity', 'Monthly', 'Quarterly'] : r.v.payOptions.filter((x) => x !== 'Half-yearly'), rate: inBand(18, band), tenor: '90 days', cpty: SAMPLE_CPTY[r.v.cpTypes[0]] ?? 'ZENITH', investmentType: r.v.direction === 'Taking' ? 'Interbank taking' : 'Interbank placement', ...(old ?? {}), id: old?.id ?? r.id, legacyId: old?.id, productRef: r.id, name: r.v.name, code: r.v.code, direction: r.v.direction, dayCount: r.v.dayCount === '30/360' ? 'ACT/365 Fixed' : r.v.dayCount, band, max: num(r.v.amounts?.find((x) => x.ccy === ccy)?.max) ?? undefined, secured: r.v.type === 'MM_SECURED' || undefined };
}
export const mmList = (productId) =>
  mmStore
    .getAll()
    .filter((r) => open(r) && ['MM_TERM', 'MM_SECURED'].includes(r.v.type) && (productId === 'lending') === lendingOnly(r))
    .map(mmSetup);
const callRec = (productId, any) => mmStore.getAll().find((r) => r.v.type === 'MM_CALL' && r.v.direction === (productId === 'call-deposit' ? 'Taking' : 'Placement') && (any || open(r)));
export const callList = (productId) => (callRec(productId)?.v.currencies ?? []).map((c) => ({ id: `ccy-${c}`, name: c, currency: c }));
export function mmProductFor(productId, subId) {
  if (['call-trade', 'call-deposit'].includes(productId)) {
    const ccy = (subId ?? 'ccy-NGN').replace(/^ccy-/, '') || 'NGN';
    const base = callProduct(productId, ccy);
    const r = callRec(productId, true);
    if (!r) return base;
    const band = bandOf(r.v, ccy);
    return { ...base, productRef: r.id, code: r.v.code, band, rate: inBand(base.rate, band) };
  }
  const now = mmList(productId);
  // a deal booked before the link, or on a product retired since, still finds its set-up
  const all = [...now, ...mmStore.getAll().filter((r) => ['MM_TERM', 'MM_SECURED'].includes(r.v.type)).map(mmSetup), ...(MM_PRODUCTS[productId] ?? [])];
  return all.find((p) => p.id === subId || p.productRef === subId) ?? now[0] ?? (MM_PRODUCTS[productId] ?? [])[0];
}

/* ---------- repo ---------- */
function repoSetup(r) {
  const old = REPO_PRODUCTS.find((o) => o.code === r.v.code);
  const band = bandOf(r.v, r.v.currencies[0]);
  return { currency: r.v.currencies[0], rate: inBand(19, band), tenor: '30 days', cpty: SAMPLE_CPTY[r.v.cpTypes[0]] ?? 'ZENITH', investmentType: r.v.direction === 'Repo' ? 'Interbank repo' : 'Interbank reverse repo', ...(old ?? {}), id: old?.id ?? r.id, legacyId: old?.id, productRef: r.id, name: r.v.name, code: r.v.code, kind: r.v.type === 'REPO_BSB' ? 'Sell and buy back' : 'Classic', term: r.v.maturity === 'Open' ? 'open' : 'term', direction: r.v.direction, dayCount: 'ACT/365 Fixed', band };
}
export const repoList = () => repoStore.getAll().filter((r) => open(r)).map(repoSetup);
export function repoProductFor(subId) {
  const now = repoList();
  return [...now, ...repoStore.getAll().map(repoSetup), ...REPO_PRODUCTS].find((p) => p.id === subId || p.productRef === subId) ?? now[0] ?? REPO_PRODUCTS[0];
}

/* ---------- FX ---------- */
// each deal screen takes the products whose FX Type runs on its engine
const FX_ENGINE_OF = { 'fx-spot': 'Spot', 'fx-forward': 'Forward', 'fx-swap': 'Swap', ndf: 'NDF', nds: 'NDS' };
const FX_FITS = Object.fromEntries(Object.entries(FX_ENGINE_OF).map(([k, engine]) => [k, (v) => engineOf(v) === engine]));
const fxLive = (productId, on) => fxStore.getAll().filter((r) => open(r, on) && FX_FITS[productId]?.(r.v));
export const fxPairList = (productId) =>
  [...new Set(fxLive(productId).flatMap((r) => r.v.pairs))].map((name) => {
    const p = pairOf(name);
    return p ? { id: `pair-${p.id}`, name, currency: p.base } : null;
  }).filter(Boolean);
// the live product that fits the counterparty and the pair
export const fxRecordFor = (productId, cpty, pair, on) => fxLive(productId, on).find((r) => r.v.pairs.includes(pair) && r.v.cpTypes.includes(cpTypeOf(cpty))) ?? null;
export const fxProductFor = (productId) => {
  const old = FX_PRODUCTS[productId] ?? FX_PRODUCTS['fx-spot'];
  return { ...old, code: fxLive(productId)[0]?.v.code ?? old.code };
};
// the tier of a deal: the margin a new deal opens on, and the most a dealer may take it to. Tiers are optional
// (FX product review, 1 Dec 2026): a product with no tier for the deal gives `{ none: true }` — margin 0 unless a
// Rules Engine rule sets it, and no tier check at Save. No product at all → null (the deal screen's own defaults).
export function fxTier(productId, cpty, pair, amount) {
  const r = fxRecordFor(productId, cpty, pair);
  if (!r) return null;
  return tierFor(r.v, cpTypeOf(cpty), pair, amount ?? 0) ?? { none: true, margin: '0' };
}

/* ---------- debt ---------- */
const DEBT_TYPE = { bond: 'Bond', zcb: 'Treasury bill', 'promissory-note': 'Promissory note' };
export const debtRecordFor = (productId) => debtProductStore.getAll().find((r) => isLive(r) && r.v.type === DEBT_TYPE[productId]) ?? null;

/* ---------- which product a deal is on ---------- */
export function productOfDeal(productId, v) {
  if (['deposit', 'lending', 'call-trade', 'call-deposit'].includes(productId)) return mmStore.get(mmProductFor(productId, v.subProduct)?.productRef);
  if (productId === 'repo') return repoStore.get(repoProductFor(v.subProduct)?.productRef);
  if (FX_FITS[productId]) return fxRecordFor(productId, v.counterparty, v.pair, v.tradeDate);
  if (DEBT_TYPE[productId]) return debtRecordFor(productId);
  return null;
}
// what the deal stores
export function stampOf(productId, v) {
  const r = productOfDeal(productId, v);
  return r ? { productRef: r.id, productVersion: r.version, productCode: r.v.code } : {};
}

/* ---------- rules at Save ---------- */
const ORDER = ['TOD', 'TOM', 'Spot', '1W', '1M', '2M', '3M', '6M', '9M', '1Y'];
export function productRuleErrors(productId, v, fig = {}) {
  const e = {};
  const type = v.counterparty ? cpTypeOf(v.counterparty) : null;
  const amount = (list, ccy, n, key, code) => {
    const a = list?.find((x) => x.ccy === ccy);
    if (!a || n == null) return;
    if (!isBlank(a.min) && n < num(a.min)) e[key] = `Below the product’s minimum of ${a.min} (${code})`;
    if (!isBlank(a.max) && n > num(a.max)) e[key] = `Above the product’s maximum of ${a.max} (${code})`;
  };
  const days = (t) => Number(String(t ?? '').match(/\d+/)?.[0] ?? 0);
  if (['deposit', 'lending', 'call-trade', 'call-deposit'].includes(productId)) {
    const r = mmStore.get(mmProductFor(productId, v.subProduct)?.productRef);
    if (!r) return e;
    if (!open(r, v.tradeDate)) e.tradeDate = `${r.v.code} is not live on the trade date`;
    if (type && !r.v.cpTypes.includes(type)) e.counterparty = `Counterparty type not allowed on ${r.v.code} (MMD-016)`;
    if (v.currency && !r.v.currencies.includes(v.currency)) e.currency = `${r.v.code} does not offer ${v.currency}`;
    if (!v.call && v.tenor && (days(v.tenor) < days(r.v.minTenor || '1 day') || days(v.tenor) > days(r.v.maxTenor || '365 days'))) e.tenor = 'Tenor outside the product’s range (MMD-002)';
    amount(r.v.amounts, v.currency, num(v.principal), 'principal', 'MMD-003');
    const b = r.v.bands?.find((x) => x.ccy === v.currency); // rate bands moved to the Rules Engine (3 Dec 2026): none on newer products
    if (b && b.action === 'Block' && num(v.rate) != null && (num(v.rate) < num(b.min) || num(v.rate) > num(b.max))) e.rate = `Rate outside the band ${b.min}% to ${b.max}% (MMD-005)`;
  } else if (productId === 'repo') {
    const r = repoStore.get(repoProductFor(v.subProduct)?.productRef);
    if (!r) return e;
    if (!open(r, v.tradeDate)) e.tradeDate = `${r.v.code} is not live on the trade date`;
    if (type && !r.v.cpTypes.includes(type)) e.counterparty = `Counterparty type not allowed on ${r.v.code} (RPD-016)`;
    if (v.term !== 'open' && v.tenor && (days(v.tenor) < days(r.v.minTenor || '1 day') || days(v.tenor) > days(r.v.maxTenor || '365 days'))) e.tenor = 'Tenor outside the product’s range (RPD-002)';
    const b = r.v.bands?.find((x) => x.ccy === v.currency); // rate bands moved to the Rules Engine (3 Dec 2026): none on newer products
    if (b && b.action === 'Block' && num(v.rate) != null && (num(v.rate) < num(b.min) || num(v.rate) > num(b.max))) e.rate = `Rate outside the band ${b.min}% to ${b.max}% (RPD-021)`;
  } else if (FX_FITS[productId]) {
    const list = fxLive(productId, v.tradeDate);
    const onPair = list.filter((r) => r.v.pairs.includes(v.pair));
    if (v.pair && !onPair.length) e.pair = `No live product offers ${v.pair}`;
    else if (type && !onPair.some((r) => r.v.cpTypes.includes(type))) e.counterparty = 'Counterparty type not allowed on the products for this pair (FXD-016)';
    const r = fxRecordFor(productId, v.counterparty, v.pair, v.tradeDate);
    if (!r) return e;
    const tenor = v.dealType === 'FX swap' ? v.farTenor : v.tenor;
    const range = tenorsOf(r.v);
    if (tenor && ORDER.includes(tenor) && engineOf(r.v) !== 'Spot') {
      const at = ORDER.indexOf(tenor);
      if (at < ORDER.indexOf(r.v.minTenor || range[0]) || at > ORDER.indexOf(r.v.maxTenor || range.at(-1))) e[v.dealType === 'FX swap' ? 'farTenor' : 'tenor'] = 'Tenor outside the product’s range (FXD-002)';
    }
    // amount limits are Rules Engine rules now, not product settings
  } else if (DEBT_TYPE[productId]) {
    const r = debtRecordFor(productId);
    if (!r || !open(r, v.tradeDate)) e.instrument = 'No live product for this instrument type';
    else if (type && !r.v.cpTypes.includes(type)) e.counterparty = `Counterparty type not allowed on ${r.v.code}`;
  }
  return e;
}

/* ---------- deals booked on a record ---------- */
const CODES = new Map();
export function dealsOn(def, rec, deals) {
  if (!['fx', 'mm', 'repo', 'debtProduct', 'instrument'].includes(def.key)) return [];
  if (def.key === 'instrument') return deals.filter((d) => rec.v.isin && findInstrument(d.productId, d.values?.instrument)?.isin === rec.v.isin);
  return deals.filter((d) => {
    if (d.productRef) return d.productRef === rec.id;
    // a deal from before the link: worked out once
    const key = `${d.ref}|${d.values?.subProduct ?? ''}|${d.values?.pair ?? ''}`;
    if (!CODES.has(key)) CODES.set(key, d.values ? (productOfDeal(d.productId, d.values)?.id ?? null) : null);
    return CODES.get(key) === rec.id;
  });
}

/* ---------- the pick lists ---------- */
const anyPair = (subId) => {
  const p = pairsStore.getAll().find((x) => `pair-${x.id}` === subId);
  return p ? { id: subId, name: pairLabel(p), currency: p.base } : undefined;
};
const asRate = (p) => ({ ...p, rate: p.rate });
PRODUCT_LISTS.deposit = () => mmList('deposit').map(asRate);
PRODUCT_LISTS.lending = () => mmList('lending').map(asRate);
PRODUCT_LISTS.repo = () => repoList().map(asRate);
['call-trade', 'call-deposit'].forEach((k) => (PRODUCT_LISTS[k] = () => callList(k)));
Object.keys(FX_FITS).forEach((k) => {
  PRODUCT_LISTS[k] = () => fxPairList(k);
  PRODUCT_FINDERS[k] = anyPair;
});
['deposit', 'lending'].forEach((k) => (PRODUCT_FINDERS[k] = (id) => mmProductFor(k, id)));
PRODUCT_FINDERS.repo = (id) => repoProductFor(id);
['call-trade', 'call-deposit'].forEach((k) => (PRODUCT_FINDERS[k] = (id) => (id ? { id, name: id.replace(/^ccy-/, ''), currency: id.replace(/^ccy-/, '') } : undefined)));

Object.assign(PRODUCT_LINK, { mm: mmProductFor, repo: repoProductFor, fx: fxProductFor, tier: fxTier, rules: productRuleErrors, stamp: stampOf });
