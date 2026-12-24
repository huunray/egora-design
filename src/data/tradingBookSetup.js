/*
 * Configuration › Trading books, the simpler setup (22 Dec 2026, from the user's screenshots). A trading book is where a
 * desk keeps its deals: it names the desk, the product (which picks the posting rules), the base currency and the yield
 * curves the valuation run uses. Its accounting books (one per accounting standard) come from Accounting › Books.
 * Sits on top of the trading book store (tradingBooks.js); the fields added here are desk, product, discountCurve and
 * secondCurve, worked out for the seeded books when they are not set.
 */
import { allTradingBooks } from './tradingBooks.js';
import { allTeams } from './teams.js';
import { curveStore } from './yieldCurves/defs.js';
import { accountingBooksOf, getAccounting, pendingLinkOf } from './accounting.js';
import { findAccEvent } from './accEvents.js';
import { entitiesStore } from './legalEntities.js';

export const TB_BASE = '/configuration/trading-books';
export const tbPath = (id) => `${TB_BASE}/${encodeURIComponent(id)}`;

/* ---------- product: one per trading book; it picks the posting rules ---------- */
// product → what the rest of Egora reads: the product category, the business activity and the instruments booked
export const TB_PRODUCTS = [
  { value: 'Money market', category: 'Money Market', activity: 'Trading – Money Market', items: ['MM Placement', 'Call Deposit'] },
  { value: 'Bonds', category: 'Fixed Income', activity: 'Investment – Securities', items: ['FGN Bonds', 'Eurobonds', 'Corporate Bonds'] },
  { value: 'Treasury bills', category: 'Fixed Income', activity: 'Investment – Securities', items: ['Treasury Bills'] },
  { value: 'FX', category: 'FX Spot', activity: 'Trading – FX', items: ['FX Spot', 'FX Forward', 'FX Swap'] },
  { value: 'Derivatives', category: 'Derivatives', activity: 'Trading – Derivatives', items: ['Interest Rate Swap', 'Cross Currency Swap', 'Forward Rate Agreement'] },
  { value: 'Repo', category: 'Money Market', activity: 'Trading – Money Market', items: ['Repo'] },
  { value: 'Loans', category: 'Money Market', activity: 'Banking – Loans', items: ['Loans'] },
  { value: 'Equities', category: 'Equities', activity: 'Trading – Equities', items: ['Equities', 'ETF'] },
];
export const productInfo = (p) => TB_PRODUCTS.find((x) => x.value === p) ?? null;
// the seeded books' product, read from what they book
export function productOf(b) {
  if (b?.product) return b.product;
  const items = b?.products ?? [];
  const has = (n) => items.includes(n);
  if (has('Treasury Bills') && !items.some((x) => /Bonds/.test(x))) return 'Treasury bills';
  if (items.some((x) => /Bonds|Eurobonds/.test(x))) return 'Bonds';
  if (has('Repo')) return 'Repo';
  if (has('Loans')) return 'Loans';
  if (items.some((x) => /^FX|NDF/.test(x))) return 'FX';
  if (items.some((x) => /Swap|Rate Agreement|Futures|Option/.test(x))) return 'Derivatives';
  if (items.some((x) => /Equit|ETF/.test(x))) return 'Equities';
  if (/Money Market/.test(b?.businessActivity ?? '') || items.some((x) => /MM|Deposit/.test(x))) return 'Money market';
  return 'Bonds';
}

/* ---------- desk ---------- */
// the desk set on the book, else the desk that runs it (Administration › Desks), else one by its business activity
const DESK_BY_ACTIVITY = [
  [/Money Market|Loans/, 'TEAM-002'],
  [/Investment|Hedging/, 'TEAM-006'],
  [/.*/, 'TEAM-001'],
];
export function deskOf(b) {
  const teams = allTeams();
  if (b?.desk) return teams.find((t) => t.id === b.desk) ?? null;
  const running = teams.find((t) => (t.books ?? []).some((l) => l.id === b?.id && l.status !== 'Pending approval'));
  if (running) return running;
  const id = DESK_BY_ACTIVITY.find(([rx]) => rx.test(b?.businessActivity ?? ''))?.[1];
  return teams.find((t) => t.id === id) ?? null;
}
export const deskName = (b) => deskOf(b)?.name ?? '—';

/* ---------- yield curves ---------- */
const liveCurves = () => curveStore.getAll().filter((r) => r.status === 'Active').map((r) => r.v);
export const curveOf = (code) => curveStore.getAll().find((r) => r.v.code === code)?.v ?? null;
export const curveRecord = (code) => curveStore.getAll().find((r) => r.v.code === code) ?? null;
// a discount curve: a discount or government bond yield curve in the base currency
export const discountCurvesFor = (ccy) => liveCurves().filter((c) => c.currency === ccy && (c.purpose === 'Discount' || c.purpose === 'Government bond yield'));
// a second curve: any other live curve (another currency's, a projection or an FX forward curve)
export const secondCurvesFor = (discount) => liveCurves().filter((c) => c.code !== discount);
const PREFERRED = { Bonds: /GOVT|EUROBOND|UST/, 'Treasury bills': /TBILL/, 'Money market': /MM|SOFR/, Repo: /REPO/, Loans: /MM/ };
export function defaultDiscount(product, ccy) {
  const list = discountCurvesFor(ccy);
  return (list.find((c) => PREFERRED[product]?.test(c.code)) ?? list.find((c) => c.purpose === 'Discount') ?? list[0])?.code ?? '';
}
export const defaultSecond = (product, ccy) => (product === 'FX' ? liveCurves().find((c) => c.purpose === 'FX forward' && c.currency.includes(ccy === 'NGN' ? 'USD' : ccy))?.code ?? '' : '');
export const discountOf = (b) => b?.discountCurve ?? defaultDiscount(productOf(b), b?.baseCurrency);
export const secondOf = (b) => (b?.secondCurve !== undefined ? b.secondCurve : defaultSecond(productOf(b), b?.baseCurrency));
export const curveLabel = (code) => {
  const c = curveOf(code);
  return c ? `${c.code}` : code || 'None';
};

/* ---------- accounting books: one per accounting standard ---------- */
export const tbAccountingBooks = (b) => (b ? accountingBooksOf(b.id) : []);
export const bookFor = (b, gaap) => tbAccountingBooks(b).find((x) => x.gaap === gaap) ?? null;
// the links waiting for approval, as accounting books
export const pendingLinksOf = (b) => (b ? getAccounting().books.filter((x) => pendingLinkOf(x.id, b.id)?.type === 'link') : []);
// what a fair value change does in a book of this classification
export function fairValueText(classification) {
  const t = findAccEvent('MTM')?.treatment?.[classification];
  if (!t) return '—';
  const where = t.where.replace(/\b[A-Z][a-z]/g, (m) => m.toLowerCase()); // lower the first letters, keep OCI and other short codes
  return t.posted ? `Posted to ${where}` : `Not posted (${where})`;
}

/* ---------- processing organisation ---------- */
export const orgLabel = (id) => {
  const e = entitiesStore.get(id);
  return e ? `${e.fullName ?? e.shortName} (${e.shortName})` : '—';
};
// the firm's own booking entities
export const orgOptions = () => entitiesStore.getAll().filter((e) => (e.roles ?? []).includes('Processing Org')).map((e) => ({ value: e.id, label: `${e.fullName ?? e.shortName} (${e.shortName})` }));
