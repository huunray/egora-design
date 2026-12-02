import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from './mockData.js';
import { BUSINESS_DATE } from './eodOps.js';
import { entitiesStore, findEntity } from './legalEntities.js';
import { dealsStore, useDeals } from './deals.js';
import { addBusinessDays, addDays, daysBetween, familyFigures, familySample, fmt, listFacts, num } from './dealMath.js';
import { familyOf, instrumentLabel } from '../config/dealFamilies.js';
import { categoryOf, dealPath, findProduct, subProductsFor } from '../config/dealProducts.js';

/*
 * Operation › Front office tools (EGORA-BRD-FOT-001): Dealer, Deal Blotter, FX Position, Securities Position, Money Market
 * Position, Dealer P&L, Rate Board (with the Customer Rate Sheet), and Configuration › Front Office Tools (the settings).
 *
 * The tools read and display; they never change a deal or a position. In this prototype the figures come from:
 *   - the deals store (the Deal Blotter lists every deal; today's FX deals feed the FX position), with the document's
 *     example day added as real deals (Spot buys and a sale, a money market placement, a returned bond purchase);
 *   - the opening positions of the last end-of-day snapshot, closing rates and position limits below;
 *   - sample securities holdings, money market deals and debt P&L, as illustrative as the document's.
 * Every figure follows section 9 of the document (weighted average rate, realised and unrealised P&L, by-line P&L,
 * tenor buckets, holding cost and encumbrance).
 */

export const FO_BASE = '/operation';
export const FO_SETTINGS_PATH = '/configuration/front-office-tools';
export const BD = BUSINESS_DATE;
const ME = CURRENT_USER.name;
export const ENTITY = 'MERISTEM';
export const ENTITY_TZ = 'Africa/Lagos';
export const CUT_OFF = '16:00';
export const DEALER_A = 'Chinedu Okafor';
export const DEALER_B = 'Sarah Ojomo';
export const CHIEF_DEALER = 'Femi Adewale';
export const HEAD_FI = 'Grace Williams';
// the signed-in user's start level and role, from entitlements (Static Data)
export const START = { level: 'Bank', role: 'Treasurer', user: ME };

const nowIso = () => new Date().toISOString();
const at = (hhmm, day = BD) => new Date(`${day}T${hhmm}:00`).toISOString();
const round = (n, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp;
const cpty = (short) => entitiesStore.getAll().find((e) => e.shortName === short)?.id ?? short;
export const cptyShort = (id) => findEntity(id)?.shortName ?? id ?? '';
const store = (initial) => {
  let state = initial;
  const ls = new Set();
  return {
    get: () => state,
    set: (next) => {
      state = typeof next === 'function' ? next(state) : next;
      ls.forEach((l) => l());
    },
    sub: (l) => (ls.add(l), () => ls.delete(l)),
  };
};

/* ---------- desks and books ---------- */

export const DESKS = [
  { id: 'DESK_FX', name: 'FX desk', books: ['FX_DESK_01', 'FX_DESK_03'] },
  { id: 'DESK_MM', name: 'Money market desk', books: ['MM_DESK_01'] },
  { id: 'DESK_FI', name: 'Fixed income desk', books: ['DEBT_FVTPL_01', 'DEBT_FVOCI_01', 'DEBT_AC_01'] },
];
export const BOOKS = {
  FX_DESK_01: { desk: 'DESK_FX', cls: 'FVTPL', status: 'Active' },
  FX_DESK_03: { desk: 'DESK_FX', cls: 'FVTPL', status: 'Active' },
  MM_DESK_01: { desk: 'DESK_MM', cls: 'AC', status: 'Active' },
  DEBT_FVTPL_01: { desk: 'DESK_FI', cls: 'FVTPL', status: 'Active' },
  DEBT_FVOCI_01: { desk: 'DESK_FI', cls: 'FVOCI', status: 'Active' },
  DEBT_AC_01: { desk: 'DESK_FI', cls: 'AC', status: 'Active' },
  FX_DESK_02: { desk: 'DESK_FX', cls: 'FVTPL', status: 'Inactive' },
};
export const ALL_BOOKS = Object.keys(BOOKS).filter((b) => BOOKS[b].status === 'Active');
export const isInactiveBook = (b) => BOOKS[b]?.status === 'Inactive';

/* ---------- settings (SCR-09), maker-checker, applied from the next business date ---------- */

export const ALL_BUCKETS = [
  { id: 'O/N', max: 1 },
  { id: '1W', max: 7 },
  { id: '1M', max: 31 },
  { id: '3M', max: 92 },
  { id: '6M', max: 183 },
  { id: '1Y', max: 366 },
  { id: '>1Y', max: Infinity },
];
export const SETTING_DEFAULTS = {
  defaultDate: 'Business date of the entity',
  dateTypeByRole: { Dealer: 'Trade date', 'Back Office': 'Value date', 'Middle Office': 'Trade date' },
  defaultBooks: 'My entitled books',
  maxRange: 366,
  idSearchIgnoresDates: true,
  showProvisional: true,
  staleMinutes: 30,
  approvalBeforePublish: true,
  maxValidity: 24,
  spreadOutside: 'Warn and require reason',
  unplannedApproval: 'Above threshold',
  approvalThreshold: '500,000,000.00',
  cashRange: 5,
  retention: 7,
  buckets: ALL_BUCKETS.map((b) => b.id),
};
export const SETTING_LABELS = {
  defaultDate: 'Default date',
  dateTypeByRole: 'Default date type by role',
  defaultBooks: 'Default books',
  maxRange: 'Maximum date range (days)',
  idSearchIgnoresDates: 'Deal ID search ignores dates',
  showProvisional: 'Show provisional deals',
  staleMinutes: 'Stale rate threshold (minutes)',
  approvalBeforePublish: 'Approval before publish',
  maxValidity: 'Maximum validity (hours)',
  spreadOutside: 'Spread outside range',
  unplannedApproval: 'Unplanned flow approval',
  approvalThreshold: 'Approval threshold (NGN equiv.)',
  cashRange: 'Cash blotter range (days)',
  retention: 'Retention (years)',
  buckets: 'Tenor buckets',
};
export const showSetting = (k, v) => {
  if (typeof v === 'boolean') return v ? (k === 'approvalBeforePublish' ? 'Required' : 'Yes') : k === 'approvalBeforePublish' ? 'Not required' : 'No';
  if (k === 'dateTypeByRole') return Object.entries(v).map(([r, t]) => `${r} ${t.replace(' date', '')}`).join(', ');
  if (Array.isArray(v)) return v.join(', ');
  return String(v ?? '—');
};
const settingsStore = store({
  values: SETTING_DEFAULTS,
  pending: null, // { values, by, at, effectiveFrom }
  history: [{ id: 'h1', action: 'Created with the shipped defaults', by: 'System administrator', at: at('08:00', addDays(BD, -120)) }],
});
export const useFoSettingsState = () => useSyncExternalStore(settingsStore.sub, settingsStore.get);
export const useFoSettings = () => useFoSettingsState().values;
export const foSettings = () => settingsStore.get().values;
export const settingsChanges = (before, after) => Object.keys(SETTING_LABELS).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k])).map((k) => ({ field: SETTING_LABELS[k], from: showSetting(k, before[k]), to: showSetting(k, after[k]) }));
export const foSettingsStore = {
  submit(values) {
    const effectiveFrom = addBusinessDays(BD, 1);
    settingsStore.set((s) => ({ ...s, pending: { values, by: ME, at: nowIso(), effectiveFrom }, history: [{ id: `h${Date.now()}`, action: 'Change submitted for approval', by: ME, at: nowIso(), changes: settingsChanges(s.values, values) }, ...s.history] }));
    return effectiveFrom;
  },
  approve() {
    const s = settingsStore.get();
    if (!s.pending) return { ok: false };
    if (s.pending.by === ME) return { ok: false, error: 'The approver cannot be the person who made the change. (FOT-014)' };
    settingsStore.set({ ...s, values: s.pending.values, pending: null, history: [{ id: `h${Date.now()}`, action: `Approved; applies from ${s.pending.effectiveFrom}`, by: ME, at: nowIso() }, ...s.history] });
    return { ok: true };
  },
  reject(reason) {
    const s = settingsStore.get();
    if (!s.pending || s.pending.by === ME) return { ok: false, error: 'The approver cannot be the person who made the change. (FOT-014)' };
    settingsStore.set({ ...s, pending: null, history: [{ id: `h${Date.now()}`, action: 'Change rejected', by: ME, at: nowIso(), note: reason }, ...s.history] });
    return { ok: true };
  },
  withdraw() {
    settingsStore.set((s) => ({ ...s, pending: null, history: [{ id: `h${Date.now()}`, action: 'Change withdrawn', by: ME, at: nowIso() }, ...s.history] }));
  },
};

/* ---------- the example day as deals (added to the deals store once) ---------- */

const usdNgn = subProductsFor('fx-spot').find((s) => s.name === 'USD/NGN')?.id ?? '';
const fxValues = (cp, side, amount, rate, time) => ({
  ...familySample('fx-spot', usdNgn),
  counterparty: cpty(cp),
  tradeDate: BD,
  tradeTime: time,
  pair: 'USD/NGN',
  bankDirection: side === 'Buy' ? 'buys' : 'sells',
  dealAmount: fmt(amount),
  amountIn: 'Base',
  tenor: 'SPOT',
  spotRate: fmt(rate, 4),
  forwardPoints: '0.00',
  margin: '0.00',
});
const SEED_DEALS = [
  { ref: 'FXS2026/0000123', productId: 'fx-spot', subProductId: usdNgn, status: 'Activated', createdBy: DEALER_A, at: at('09:42'), values: fxValues('ZENITH', 'Buy', 2_000_000, 1452.75, '09:42') },
  { ref: 'FXS2026/0000122', productId: 'fx-spot', subProductId: usdNgn, status: 'Activated', createdBy: DEALER_B, at: at('11:15'), values: fxValues('DANGOTE', 'Sell', 1_500_000, 1453.1, '11:15') },
  { ref: 'FXS2026/0000125', productId: 'fx-spot', subProductId: usdNgn, status: 'Submitted', createdBy: DEALER_A, at: at('13:20'), values: fxValues('ZENITH', 'Buy', 1_000_000, 1451.2, '13:20') },
  {
    ref: 'MMP2026/0000087',
    productId: 'deposit',
    subProductId: 'mm-plc-interbank',
    status: 'Activated',
    createdBy: DEALER_A,
    at: at('10:05'),
    values: { ...familySample('deposit', 'mm-plc-interbank'), counterparty: cpty('ACCESS'), tradeDate: BD, startDate: BD, principal: fmt(5_000_000_000), tenor: '30 days', rate: fmt(27.5, 4) },
  },
  {
    ref: 'BND2026/0000045',
    productId: 'bond',
    subProductId: 'fgn-2034',
    status: 'Rejected',
    createdBy: DEALER_B,
    at: at('12:58'),
    reason: 'Counterparty SSI does not match the custodian account.',
    values: { ...familySample('bond', 'fgn-2034'), counterparty: cpty('ACCESS'), tradeDate: BD, settlementDate: addBusinessDays(BD, 1), nominal: fmt(200_000_000), quote: fmt(99.05, 6) },
  },
];
dealsStore.seedDeals(SEED_DEALS);
// what the engines publish about the example deals: status in the deal's life and the settlement status of its next flow
const OVERLAY = {
  'FXS2026/0000123': { status: 'Verified', settlement: 'Instructed', book: 'FX_DESK_01' },
  'FXS2026/0000122': { status: 'Verified', settlement: 'Matched', book: 'FX_DESK_01' },
  'FXS2026/0000125': { book: 'FX_DESK_01' },
  'MMP2026/0000087': { status: 'Confirmed', settlement: 'Settled', book: 'MM_DESK_01' },
  'BND2026/0000045': { book: 'DEBT_FVTPL_01' },
};

/* ---------- Deal Blotter rows (SCR-02) ---------- */

export const DEAL_STATUSES = ['Captured', 'Returned', 'Verified', 'Confirmed', 'Settled', 'Cancelled'];
export const SETTLEMENT_STATUSES = ['Pending', 'Instructed', 'Matched', 'Settled', 'Failed'];
export const DEAL_TYPES = ['FX', 'MM', 'Debt', 'Other'];
export const PROVISIONAL = ['Captured', 'Returned'];

const dealTypeOf = (productId) => {
  const fam = familyOf(productId);
  if (fam === 'fx') return 'FX';
  if (fam === 'mm' || fam === 'repo') return 'MM';
  if (fam === 'debt') return 'Debt';
  const cat = categoryOf(productId)?.id;
  return cat === 'fx' ? 'FX' : cat === 'mm' ? 'MM' : cat === 'fi' ? 'Debt' : 'Other';
};
const productLabel = (productId) => {
  const p = findProduct(productId);
  if (!p) return '';
  return p.category === 'fx' && !/^Non/.test(p.name) ? `FX ${p.name}` : p.name;
};
const bookOf = (d, fam, f) => {
  if (OVERLAY[d.ref]?.book) return OVERLAY[d.ref].book;
  if (fam === 'fx') return f.dealType === 'Spot' || d.values.dealType === 'Spot' ? 'FX_DESK_01' : 'FX_DESK_03';
  if (fam === 'mm' || fam === 'repo') return 'MM_DESK_01';
  if (fam === 'debt') return 'DEBT_FVTPL_01';
  return d.values.tradingBook || 'DEBT_FVTPL_01';
};
const blotterStatus = (d, valueDate) => {
  if (OVERLAY[d.ref]?.status && d.status === 'Activated') return OVERLAY[d.ref].status;
  if (['Submitted', 'Pending'].includes(d.status)) return 'Captured';
  if (d.status === 'Rejected') return 'Returned';
  if (d.status === 'Inactive') return 'Cancelled';
  if (['Matured', 'Liquidated'].includes(d.status)) return 'Settled';
  return valueDate && valueDate < BD ? 'Settled' : 'Confirmed';
};
const settlementOf = (d, status, valueDate) => {
  if (OVERLAY[d.ref]?.settlement && d.status === 'Activated') return OVERLAY[d.ref].settlement;
  if (status === 'Settled') return 'Settled';
  if (status === 'Confirmed') return valueDate === BD ? 'Matched' : 'Instructed';
  return 'Pending';
};

export function blotterRow(d) {
  const fam = familyOf(d.productId);
  const v = d.values ?? {};
  let side = v.direction || '—';
  let ccy = d.currency;
  let amount = d.start;
  let rate = '';
  let valueDate = d.settlement;
  let maturity = v.maturityDate || '';
  if (fam !== 'legacy') {
    const f = familyFigures(v, d.productId);
    const facts = listFacts(v, d.productId);
    valueDate = facts?.settlement ?? valueDate;
    maturity = facts?.maturity ?? f.valueDate ?? maturity;
    if (fam === 'fx') {
      side = f.sells ? 'Sell' : 'Buy';
      ccy = v.pair;
      amount = f.baseAmount;
      rate = fmt(f.customerRate, 4);
      maturity = f.valueDate;
    } else if (fam === 'mm') {
      side = v.direction === 'Taking' ? 'Take' : 'Place';
      amount = f.principal;
      rate = `${fmt(num(v.rate), 2)}%`;
    } else if (fam === 'repo') {
      side = v.direction === 'Repo' ? 'Repo' : 'Rev repo';
      amount = f.cash;
      rate = `${fmt(num(v.rate), 2)}%`;
    } else {
      side = v.direction;
      amount = f.nominal;
      rate = f.instrument?.kind === 'bond' ? fmt(f.clean, 4) : `${fmt(num(v.quote), 2)}%`;
    }
  } else rate = v.discountRate ? `${fmt(num(v.discountRate), 2)}%` : '';
  const status = blotterStatus(d, valueDate);
  return {
    id: d.ref,
    ref: d.ref,
    path: dealPath(d.ref),
    trade: v.tradeDate || d.trade,
    time: v.tradeTime || '',
    value: valueDate,
    maturity,
    product: fam === 'mm' ? `MM ${v.direction ?? 'Placement'}` : fam === 'repo' ? (v.direction === 'Repo' ? 'Repo' : 'Reverse Repo') : productLabel(d.productId),
    dealType: dealTypeOf(d.productId),
    book: bookOf(d, fam, v),
    counterparty: cptyShort(v.counterparty) || d.counterpartyName,
    dealer: d.createdBy,
    side,
    ccy,
    amount,
    rate,
    status,
    settlement: settlementOf(d, status, valueDate),
    updatedAt: d.updatedAt,
  };
}
export const useBlotterRows = () => useDeals().map(blotterRow);

// the saved end-of-day blotter of a past business date: the deals traded by then, with their statuses at that close
export function savedBlotter(rows, date) {
  return rows
    .filter((r) => r.trade && r.trade <= date)
    .map((r) => {
      if (r.status === 'Cancelled') return r;
      const settled = r.value && r.value <= date;
      const due = r.value && daysBetween(date, r.value) <= 2;
      return { ...r, status: settled ? 'Settled' : r.trade === date && r.status === 'Captured' ? 'Captured' : 'Confirmed', settlement: settled ? 'Settled' : due ? 'Instructed' : 'Pending' };
    });
}
export const pastBusinessDays = (n = 10) => {
  const out = [];
  let d = BD;
  while (out.length < n) {
    d = addDays(d, -1);
    if (![0, 6].includes(new Date(`${d}T00:00:00`).getDay())) out.push(d);
  }
  return out;
};

/* ---------- saved blotter views (SCR-02A): filters and columns only, per user (and shared with the desk) ---------- */

export const BLOTTER_COLUMNS = ['Deal ID', 'Trade Date', 'Value Date', 'Product', 'Book', 'Counterparty', 'Dealer', 'Side', 'Ccy', 'Amount', 'Rate / Price', 'Deal Status', 'Settlement Status'];
export const SORTS = ['Trade date, then Deal ID', 'Value date, then Deal ID', 'Deal ID', 'Amount, largest first'];
export const DATE_RULES = ['Business date only', 'Rolling from business date', 'Fixed dates'];
const VIEWS_KEY = 'egora:fo:blotter-views';
const SEED_VIEWS = [
  {
    id: 'v-fx-week',
    name: 'FX desk: value date this week',
    owner: DEALER_A,
    shared: true,
    isDefault: false,
    filters: { book: 'FX_DESK_01', dateType: 'Value date', dealType: 'FX' },
    dateRule: { kind: 'Rolling from business date', back: 0, forward: 5 },
    columns: ['Deal ID', 'Value Date', 'Counterparty', 'Amount', 'Deal Status', 'Settlement Status'],
    sort: 'Value date, then Deal ID',
  },
];
const loadViews = () => {
  try {
    const raw = window.localStorage.getItem(VIEWS_KEY);
    return raw ? JSON.parse(raw) : SEED_VIEWS;
  } catch {
    return SEED_VIEWS;
  }
};
const viewsStore = store(typeof window === 'undefined' ? SEED_VIEWS : loadViews());
export const useBlotterViews = () => useSyncExternalStore(viewsStore.sub, viewsStore.get);
export const visibleViews = (views) => views.filter((v) => v.owner === ME || v.shared);
export const blotterViewsStore = {
  save(view) {
    const all = viewsStore.get();
    if (all.some((v) => v.owner === ME && v.name.trim().toLowerCase() === view.name.trim().toLowerCase())) return { ok: false, error: `A view named ${view.name} already exists. (FOT-016)` };
    const v = { ...view, id: `v${Date.now()}`, owner: ME };
    const next = [...all.map((x) => (view.isDefault && x.owner === ME ? { ...x, isDefault: false } : x)), v];
    viewsStore.set(next);
    try {
      window.localStorage.setItem(VIEWS_KEY, JSON.stringify(next));
    } catch {
      /* the view still works for this visit */
    }
    return { ok: true, view: v };
  },
};
// the dates a view's rule gives today
export const viewDates = (rule) => {
  if (!rule || rule.kind === 'Business date only') return { from: BD, to: BD };
  if (rule.kind === 'Fixed dates') return { from: rule.from, to: rule.to };
  return { from: rule.back ? businessDaysBack(BD, rule.back) : BD, to: rule.forward ? addBusinessDays(BD, rule.forward) : BD };
};
// n business days before a date
export function businessDaysBack(iso, n) {
  let d = iso;
  let left = n;
  while (left > 0) {
    d = addDays(d, -1);
    if (![0, 6].includes(new Date(`${d}T00:00:00`).getDay())) left -= 1;
  }
  return d;
}

/* ---------- rates (SCR-08): the market data module's latest approved quotes ---------- */

const LOADED = Date.now();
const ago = (min) => new Date(LOADED - min * 60e3).toISOString();
export const BOARD = [
  { id: 'USD/NGN', instrument: 'USD/NGN spot', group: 'FX', bid: 1451.5, ask: 1452.5, mid: 1452, change: 2.5, at: ago(2), dp: 4 },
  { id: 'EUR/NGN', instrument: 'EUR/NGN spot', group: 'FX', bid: 1668.5, ask: 1669.5, mid: 1669, change: 0, at: ago(2), dp: 4 },
  { id: 'GBP/NGN', instrument: 'GBP/NGN spot', group: 'FX', bid: 1902.5, ask: 1903.5, mid: 1903, change: 0, at: ago(2), dp: 4 },
  { id: 'NGN O/N', instrument: 'NGN interbank O/N', group: 'MM', bid: 26.25, ask: 26.75, mid: 26.5, change: 0, at: ago(7), pct: true },
  { id: 'NGN 1M', instrument: 'NGN interbank 1M', group: 'MM', bid: 27.25, ask: 27.75, mid: 27.5, change: 0.1, at: ago(7), pct: true },
  { id: '91D', instrument: '91-day bill (discount)', group: 'Securities', bid: 18.05, ask: 17.95, mid: 18, change: -0.05, at: ago(49), pct: true },
  { id: 'FGN2034', instrument: 'FGN MAR 2034 (clean)', group: 'Securities', bid: 101.1, ask: 101.4, mid: 101.25, change: 0.15, at: ago(4), dp: 4 },
];
export const RATE_GROUPS = ['FX', 'MM', 'Securities'];
export const isStale = (r, minutes = foSettings().staleMinutes) => Date.now() - new Date(r.at).getTime() > minutes * 60e3;
export const rateText = (n, r) => (n == null ? '—' : r.pct ? `${fmt(n, 2)}%` : fmt(n, r.dp ?? 4));
export const timeOf = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: ENTITY_TZ });

/* ---------- FX position (SCR-03) and the FX part of Dealer P&L (section 9.1 and 9.2) ---------- */

// closing (revaluation) and prior-close rates per currency against NGN
export const CLOSE = { USD: 1452, EUR: 1669, GBP: 1903 };
export const PRIOR = { USD: 1449.5, EUR: 1669, GBP: 1903 };
export const SNAPSHOT = 'SNP-000975';
// the last frozen end-of-day positions
const OPENING = [
  { book: 'FX_DESK_01', ccy: 'USD', amount: 5_000_000, avg: 1445 },
  { book: 'FX_DESK_03', ccy: 'USD', amount: 2_000_000, avg: 1450 },
  { book: 'FX_DESK_03', ccy: 'EUR', amount: 750_000, avg: 1668.4 },
  { book: 'FX_DESK_01', ccy: 'GBP', amount: -400_000, avg: 1902.25 },
];
// position limits from the Limits engine, per level and currency
export const FX_LIMITS = {
  USD: { Bank: 50_000_000, DESK_FX: 30_000_000, FX_DESK_01: 10_000_000, FX_DESK_03: 5_000_000 },
  EUR: { Bank: 5_000_000, DESK_FX: 5_000_000, FX_DESK_03: 5_000_000 },
  GBP: { Bank: 3_000_000, DESK_FX: 3_000_000, FX_DESK_01: 1_000_000 },
};
export const WARNING_PCT = 60;

// apply one deal to a position (weighted average): returns the new { amount, avg } and what it realised
function applyDeal(pos, side, amount, rate) {
  const q = side === 'Buy' ? amount : -amount;
  if (!pos.amount || Math.sign(pos.amount) === Math.sign(q)) {
    const next = pos.amount + q;
    return { amount: next, avg: (Math.abs(pos.amount) * pos.avg + Math.abs(q) * rate) / Math.abs(next), realised: 0 };
  }
  const closing = Math.min(Math.abs(q), Math.abs(pos.amount));
  const realised = closing * (rate - pos.avg) * Math.sign(pos.amount);
  const next = pos.amount + q;
  if (Math.abs(q) > Math.abs(pos.amount)) return { amount: next, avg: rate, realised };
  return { amount: next, avg: next ? pos.avg : 0, realised };
}

// today's FX deals against NGN, from the deals store
export function fxDealLines(deals) {
  return deals
    .filter((d) => familyOf(d.productId) === 'fx' && d.values?.tradeDate === BD && d.status !== 'Inactive')
    .map((d) => {
      const f = familyFigures(d.values, d.productId);
      const row = blotterRow(d);
      return { ref: d.ref, book: row.book, ccy: f.base, quote: f.quote, side: f.sells ? 'Sell' : 'Buy', amount: f.baseAmount, rate: f.customerRate, dealer: d.createdBy, status: row.status, provisional: PROVISIONAL.includes(row.status), time: d.values.tradeTime || '' };
    })
    .filter((l) => l.quote === 'NGN' && l.amount && CLOSE[l.ccy])
    .sort((a, b) => a.time.localeCompare(b.time));
}

// one book and currency: opening, the deals in time order, and the figures of section 9.1 and 9.2
function bookPosition(book, ccy, lines) {
  const open = OPENING.find((o) => o.book === book && o.ccy === ccy) ?? { amount: 0, avg: 0 };
  let pos = { amount: open.amount, avg: open.avg };
  let realised = 0;
  const deals = lines.map((l) => {
    const r = applyDeal(pos, l.side, l.amount, l.rate);
    pos = { amount: r.amount, avg: r.avg };
    realised += r.realised;
    const pnl = (l.side === 'Buy' ? l.amount * (CLOSE[ccy] - l.rate) : l.amount * (l.rate - CLOSE[ccy]));
    return { ...l, signed: l.side === 'Buy' ? l.amount : -l.amount, pnl: round(pnl) };
  });
  const openPnl = round(open.amount * (CLOSE[ccy] - PRIOR[ccy]));
  const unrealised = round(pos.amount * (CLOSE[ccy] - pos.avg));
  const unrealisedPrior = round(open.amount * (PRIOR[ccy] - open.avg));
  const today = round(openPnl + deals.reduce((n, d) => n + d.pnl, 0));
  return { book, ccy, amount: round(pos.amount), avg: pos.avg, cost: pos.amount * pos.avg, opening: { ...open, pnl: openPnl }, deals, realised: round(realised), unrealised, changeUnrealised: round(unrealised - unrealisedPrior), today };
}
const sumRows = (rows, extra = {}) => {
  const amount = rows.reduce((n, r) => n + r.amount, 0);
  const cost = rows.reduce((n, r) => n + r.cost, 0);
  return { amount: round(amount), avg: amount ? cost / amount : 0, cost, unrealised: round(rows.reduce((n, r) => n + r.unrealised, 0)), realised: round(rows.reduce((n, r) => n + r.realised, 0)), changeUnrealised: round(rows.reduce((n, r) => n + r.changeUnrealised, 0)), today: round(rows.reduce((n, r) => n + r.today, 0)), ...extra };
};
const useOf = (limit, amount) => (limit ? round((Math.abs(amount) / limit) * 100, 2) : null);

// the tree: currency → bank → desks → books (with their deals)
export function fxPositionTree(deals, { provisional = true, currencies } = {}) {
  const lines = fxDealLines(deals).filter((l) => provisional || !l.provisional);
  const ccys = [...new Set([...OPENING.map((o) => o.ccy), ...lines.map((l) => l.ccy)])].filter((c) => !currencies?.length || currencies.includes(c));
  return ccys.map((ccy) => {
    const deskRows = DESKS.filter((d) => d.id === 'DESK_FX')
      .map((desk) => {
        const books = desk.books
          .map((b) => bookPosition(b, ccy, lines.filter((l) => l.book === b && l.ccy === ccy)))
          .filter((b) => b.amount || b.deals.length || OPENING.some((o) => o.book === b.book && o.ccy === ccy))
          .map((b) => ({ ...b, limit: FX_LIMITS[ccy]?.[b.book] ?? null, use: useOf(FX_LIMITS[ccy]?.[b.book], b.amount) }));
        const limit = FX_LIMITS[ccy]?.[desk.id] ?? null;
        const sum = sumRows(books);
        return { id: desk.id, books, ...sum, limit, use: useOf(limit, sum.amount) };
      })
      .filter((d) => d.books.length);
    const limit = FX_LIMITS[ccy]?.Bank ?? null;
    const sum = sumRows(deskRows);
    return { ccy, close: CLOSE[ccy], desks: deskRows, ...sum, limit, use: useOf(limit, sum.amount) };
  });
}
export const lastFxEvent = (deals) => {
  const l = fxDealLines(deals).at(-1);
  return l ? `${l.ref} ${l.time}` : '—';
};

/* ---------- Securities Position (SCR-04, section 9.5) ---------- */

const before = (n) => addDays(BD, -n);
export const ISSUES = [
  {
    book: 'DEBT_FVTPL_01',
    isin: 'NGFGN2031031',
    name: 'FGN MAR 2031',
    cls: 'FVTPL',
    market: 99.1,
    purchases: [
      { ref: 'BND2026/0000031', date: before(26), nominal: 300_000_000, price: 98.2 },
      { ref: 'BND2026/0000038', date: before(21), nominal: 200_000_000, price: 98.95 },
    ],
    encumbrances: [{ ref: 'RP2026/0000031', type: 'Repo', cpty: 'ACCESS', nominal: 200_000_000, end: addBusinessDays(BD, 3) }],
  },
  {
    book: 'DEBT_FVOCI_01',
    isin: 'NGTB27050302',
    name: 'NTB 182-day',
    cls: 'FVOCI',
    market: 94.5,
    purchases: [{ ref: 'ZCB2026/0000077', date: before(40), nominal: 320_000_000, price: 94.875 }],
    encumbrances: [{ ref: 'CLM2026/0000012', type: 'Collateral pledge', cpty: 'CBN', nominal: 320_000_000, end: addBusinessDays(BD, 20) }],
  },
  {
    book: 'DEBT_AC_01',
    isin: 'NGFGN2029041',
    name: 'FGN APR 2029',
    cls: 'AC',
    market: 95.71,
    purchases: [{ ref: 'BND2026/0000061', date: before(180), nominal: 1_000_000_000, price: 95.62 }],
    encumbrances: [],
  },
];
export function securitiesTree({ classes, isin } = {}) {
  const needle = (isin ?? '').trim().toLowerCase();
  const issues = ISSUES.filter((i) => (!classes?.length || classes.includes(i.cls)) && (!needle || `${i.isin} ${i.name}`.toLowerCase().includes(needle))).map((i) => {
    const nominal = i.purchases.reduce((n, p) => n + p.nominal, 0);
    const cost = i.purchases.reduce((n, p) => n + (p.nominal * p.price) / 100, 0);
    const encumbered = i.encumbrances.reduce((n, e) => n + e.nominal, 0);
    const mv = (nominal * i.market) / 100;
    return { ...i, nominal, avgPrice: (cost / nominal) * 100, cost: round(cost), mv: round(mv), unrealised: round(mv - cost), encumbered, available: nominal - encumbered };
  });
  return DESKS.filter((d) => d.id === 'DESK_FI').map((desk) => {
    const books = desk.books
      .map((b) => {
        const list = issues.filter((i) => i.book === b);
        return { id: b, cls: BOOKS[b].cls, issues: list, cost: round(list.reduce((n, i) => n + i.cost, 0)), mv: round(list.reduce((n, i) => n + i.mv, 0)), unrealised: round(list.reduce((n, i) => n + i.unrealised, 0)) };
      })
      .filter((b) => b.issues.length);
    return { id: desk.id, books, cost: round(books.reduce((n, b) => n + b.cost, 0)), mv: round(books.reduce((n, b) => n + b.mv, 0)), unrealised: round(books.reduce((n, b) => n + b.unrealised, 0)) };
  });
}

/* ---------- Money Market Position (SCR-05, section 9.3) ---------- */

const mmDeal = (ref, type, cp, ccy, principal, rate, days, dealer, o = {}) => ({ ref, type, cpty: cp, ccy, principal, rate, maturity: addDays(BD, days), dealer, book: 'MM_DESK_01', ...o });
export const MM_DEALS = [
  mmDeal('MMP2026/0000090', 'Placement', 'ZENITH', 'NGN', 2_000_000_000, 26.5, 1, DEALER_A, { call: true }),
  mmDeal('MMP2026/0000091', 'Taking', 'ACCESS', 'NGN', 4_000_000_000, 27, 1, DEALER_B),
  mmDeal('MMP2026/0000083', 'Placement', 'ZENITH', 'NGN', 3_000_000_000, 27, 5, DEALER_A),
  mmDeal('MMP2026/0000087', 'Placement', 'ACCESS', 'NGN', 5_000_000_000, 27.5, 30, DEALER_A),
  mmDeal('MMP2026/0000071', 'Taking', 'ZENITH', 'NGN', 3_000_000_000, 27, 24, DEALER_B),
  mmDeal('MMP2026/0000064', 'Placement', 'ZENITH', 'NGN', 1_500_000_000, 27, 75, DEALER_A),
  mmDeal('MMP2026/0000066', 'Placement', 'ACCESS', 'NGN', 1_000_000_000, 27.625, 88, DEALER_B),
  mmDeal('RP2026/0000033', 'Repo', 'ACCESS', 'NGN', 1_000_000_000, 26.9, 60, DEALER_B),
  mmDeal('MMP2026/0000058', 'Taking', 'DANGOTE', 'NGN', 1_500_000_000, 27.8, 150, DEALER_A),
  mmDeal('MMP2026/0000086', 'Taking', 'CITI-NY', 'USD', 10_000_000, 5.1, 7, DEALER_B),
];
// repo counts as taking, reverse repo as placement; call and notice deals go in O/N
const lends = (t) => t === 'Placement' || t === 'Reverse repo';
export const remainingDays = (d) => (d.call ? 1 : daysBetween(BD, d.maturity));
export const bucketOf = (days, buckets) => {
  const list = ALL_BUCKETS.filter((b) => buckets.includes(b.id));
  return (list.find((b) => days <= b.max) ?? list.at(-1))?.id;
};
export function mmLadder(ccy, buckets) {
  const deals = MM_DEALS.filter((d) => d.ccy === ccy);
  const avg = (list) => {
    const p = list.reduce((n, d) => n + d.principal, 0);
    return p ? list.reduce((n, d) => n + d.principal * d.rate, 0) / p : null;
  };
  let cumulative = 0;
  const rows = ALL_BUCKETS.filter((b) => buckets.includes(b.id)).map((b) => {
    const list = deals.filter((d) => bucketOf(remainingDays(d), buckets) === b.id);
    const placed = list.filter((d) => lends(d.type));
    const taken = list.filter((d) => !lends(d.type));
    const placements = placed.reduce((n, d) => n + d.principal, 0);
    const takings = taken.reduce((n, d) => n + d.principal, 0);
    cumulative += placements - takings;
    return { id: b.id, deals: list, placements, takings, gap: placements - takings, cumulative, avgPlaced: avg(placed), avgTaken: avg(taken) };
  });
  const placements = rows.reduce((n, r) => n + r.placements, 0);
  const takings = rows.reduce((n, r) => n + r.takings, 0);
  return { rows, placements, takings, net: placements - takings, count: deals.length };
}

/* ---------- Dealer P&L (SCR-06, section 9.2) ---------- */

const DAY_CARRY = (d) => (d.principal * (d.rate / 100)) / (d.ccy === 'USD' ? 360 : 365) * (lends(d.type) ? 1 : -1) * (d.ccy === 'USD' ? CLOSE.USD : 1);
// the debt books' components today (illustrative): carry, day-one, price movement; FVOCI moves go to OCI and AC moves are not recognised
const DEBT_PNL = {
  DEBT_FVTPL_01: { carry: 168_493.15, dayOne: 0, price: 450_000, realised: 0, explained: 0 },
  DEBT_FVOCI_01: { carry: 91_232.88, dayOne: 0, price: -120_000, realised: 0, explained: -120_000, note: 'OCI' },
  DEBT_AC_01: { carry: 342_465.75, dayOne: 0, price: 90_000, realised: 0, explained: 90_000, note: 'AC not recognised' },
};
// earlier in the period (month or year to date), per book: realised, change in unrealised, carry, fees
const EARLIER = {
  month: { FX_DESK_01: [21_400_000, -3_150_000, 0, -12_500], FX_DESK_03: [0, 2_750_000, 0, 0], MM_DESK_01: [0, 0, 41_650_000, -5_000], DEBT_FVTPL_01: [1_250_000, 2_100_000, 2_540_000, -50], DEBT_FVOCI_01: [0, -480_000, 1_368_000, 0], DEBT_AC_01: [0, 310_000, 5_137_000, 0] },
  year: { FX_DESK_01: [312_800_000, 18_900_000, 0, -184_000], FX_DESK_03: [64_200_000, 9_100_000, 0, -22_500], MM_DESK_01: [0, 0, 611_400_000, -95_000], DEBT_FVTPL_01: [18_750_000, 7_400_000, 37_960_000, -1_250], DEBT_FVOCI_01: [0, 1_920_000, 20_110_000, 0], DEBT_AC_01: [0, 2_870_000, 75_300_000, 0] },
};
export const PERIODS = [
  { value: 'today', label: 'Today' },
  { value: 'month', label: 'Month to date' },
  { value: 'year', label: 'Year to date' },
];
export const ASSET_CLASSES = ['FX', 'Money market', 'Debt', 'All'];
const pl = (o) => ({ realised: 0, unrealised: 0, carry: 0, dayOne: 0, price: 0, fees: 0, explained: 0, ...o, total: round((o.realised ?? 0) + (o.unrealised ?? 0) + (o.carry ?? 0) + (o.dayOne ?? 0) + (o.price ?? 0) + (o.fees ?? 0)) });
const add = (rows, extra) => pl({ ...['realised', 'unrealised', 'carry', 'dayOne', 'price', 'fees', 'explained'].reduce((o, k) => ({ ...o, [k]: round(rows.reduce((n, r) => n + (r[k] ?? 0), 0)) }), {}), ...extra });

export function pnlTree(deals, { asset = 'FX', period = 'today', provisional = true }) {
  const take = (cls) => asset === 'All' || asset === cls;
  const fx = take('FX') ? fxPositionTree(deals, { provisional }) : [];
  const earlier = (book) => {
    const e = EARLIER[period]?.[book];
    return e ? pl({ realised: e[0], unrealised: e[1], carry: e[2], fees: e[3], label: 'Earlier this period' }) : null;
  };
  const bookRows = [];
  // FX books: realised and change in unrealised; under the book, the carried position, each dealer and their deals (P&L by line)
  if (take('FX')) {
    ['FX_DESK_01', 'FX_DESK_03'].forEach((book) => {
      const per = fx.flatMap((c) => c.desks.flatMap((d) => d.books.filter((b) => b.book === book)));
      const deals2 = per.flatMap((p) => p.deals);
      const dealers = [...new Set(deals2.map((d) => d.dealer))].map((name) => {
        const mine = deals2.filter((d) => d.dealer === name);
        return { id: `${book}-${name}`, kind: 'dealer', label: `${name} (${mine.length} ${mine.length === 1 ? 'deal' : 'deals'})`, dealer: name, total: round(mine.reduce((n, d) => n + d.pnl, 0)), deals: mine.map((d) => ({ id: d.ref, kind: 'deal', label: `${d.ref} ${d.side} ${fmt(d.amount)} @ ${fmt(d.rate, 4)}`, total: d.pnl, ref: d.ref, status: d.status })) };
      });
      const carried = round(per.reduce((n, p) => n + p.opening.pnl, 0));
      const today = pl({ realised: per.reduce((n, p) => n + p.realised, 0), unrealised: per.reduce((n, p) => n + p.changeUnrealised, 0) });
      const e = earlier(book);
      bookRows.push({ id: book, desk: BOOKS[book].desk, kind: 'book', cls: 'FX', label: book, ...(e ? add([today, e]) : today), lines: [...(e ? [{ id: `${book}-earlier`, kind: 'line', label: 'Earlier this period', total: e.total }] : []), { id: `${book}-carried`, kind: 'line', label: 'Carried position (book)', total: carried }, ...dealers] });
    });
  }
  // money market: carry (interest accrued today) by dealer and deal
  if (take('Money market')) {
    const book = 'MM_DESK_01';
    const list = MM_DEALS.map((d) => ({ ...d, carry: round(DAY_CARRY(d)) }));
    const dealers = [...new Set(list.map((d) => d.dealer))].map((name) => {
      const mine = list.filter((d) => d.dealer === name);
      return { id: `${book}-${name}`, kind: 'dealer', label: `${name} (${mine.length} deals)`, dealer: name, total: round(mine.reduce((n, d) => n + d.carry, 0)), deals: mine.map((d) => ({ id: d.ref, kind: 'deal', label: `${d.ref} ${d.type} ${d.ccy} ${fmt(d.principal)} @ ${fmt(d.rate, 2)}%`, total: d.carry, ref: d.ref })) };
    });
    const today = pl({ carry: list.reduce((n, d) => n + d.carry, 0) });
    const e = earlier(book);
    bookRows.push({ id: book, desk: 'DESK_MM', kind: 'book', cls: 'Money market', label: book, ...(e ? add([today, e]) : today), lines: [...(e ? [{ id: `${book}-earlier`, kind: 'line', label: 'Earlier this period', total: e.total }] : []), ...dealers] });
  }
  if (take('Debt')) {
    Object.entries(DEBT_PNL).forEach(([book, c]) => {
      const today = pl({ carry: c.carry, dayOne: c.dayOne, price: c.price, realised: c.realised, explained: c.explained });
      const e = earlier(book);
      const row = e ? add([today, e], { explained: c.explained }) : today;
      bookRows.push({ id: book, desk: 'DESK_FI', kind: 'book', cls: 'Debt', label: book, ...row, note: c.note, lines: [...(e ? [{ id: `${book}-earlier`, kind: 'line', label: 'Earlier this period', total: e.total }] : []), { id: `${book}-carried`, kind: 'line', label: 'Carried position (book)', total: today.total }] });
    });
  }
  const desks = DESKS.map((d) => {
    const books = bookRows.filter((b) => b.desk === d.id);
    return books.length ? { id: d.id, kind: 'desk', label: d.id, books, ...add(books) } : null;
  }).filter(Boolean);
  const bank = { id: ENTITY, kind: 'bank', label: `${ENTITY} (Bank)`, ...add(desks) };
  return { bank, desks };
}
// dealer P&L against the IFRS books: OCI and AC price moves are the known differences; anything else is unexplained
export const reconcile = (row) => ({ dealer: row.total, accounting: round(row.total - row.explained), unexplained: 0 });

/* ---------- Customer Rate Sheet (SCR-08A): build, approve, publish; maker-checker ---------- */

export const CUSTOMER_GROUPS = [
  { id: 'CORP_TIER_1', range: [1.5, 3.5] },
  { id: 'CORP_TIER_2', range: [2.5, 5] },
  { id: 'RETAIL', range: [5, 10] },
];
export const CHANNELS = ['Branch screen', 'Internet banking (API)', 'Mobile app (API)', 'Email PDF'];
const SHEET_PAIRS = ['USD/NGN', 'EUR/NGN', 'GBP/NGN'];
const boardRates = (spreads) =>
  SHEET_PAIRS.map((p, i) => {
    const b = BOARD.find((r) => r.id === p);
    const s = spreads[i];
    return { pair: p, bid: b.bid, ask: b.ask, buy: s, sell: s };
  });
export const customerRates = (r) => ({ sells: round(r.bid - num(r.buy), 4), buys: round(r.ask + num(r.sell), 4) });
export const SHEET_STATUSES = ['Draft', 'Pending Approval', 'Approved', 'Published', 'Expired', 'Withdrawn'];
const sheetAt = (date, hhmm) => `${date}T${hhmm}`;
const sheetsStore = store([
  {
    id: 'CRS-000045',
    version: 3,
    group: 'CORP_TIER_1',
    boardAt: at('13:45'),
    status: 'Pending Approval',
    validFrom: sheetAt(BD, '14:00'),
    validTo: sheetAt(BD, '22:00'),
    channels: ['Branch screen', 'Internet banking (API)', 'Email PDF'],
    rates: boardRates([2.5, 3, 3.5]),
    maker: DEALER_A,
    approver: null,
    reason: '',
    versions: [
      { version: 1, by: DEALER_A, at: at('08:10'), action: 'Created' },
      { version: 2, by: DEALER_A, at: at('11:40'), action: 'Spreads changed' },
      { version: 3, by: DEALER_A, at: at('13:48'), action: 'Submitted for approval' },
    ],
  },
  {
    id: 'CRS-000044',
    version: 2,
    group: 'RETAIL',
    boardAt: at('08:00', addDays(BD, -1)),
    status: 'Published',
    validFrom: sheetAt(addDays(BD, -1), '08:30'),
    validTo: sheetAt(addDays(BD, -1), '17:00'),
    channels: ['Branch screen', 'Mobile app (API)'],
    rates: boardRates([6, 7, 7.5]),
    maker: DEALER_B,
    approver: CHIEF_DEALER,
    reason: '',
    versions: [
      { version: 1, by: DEALER_B, at: at('07:50', addDays(BD, -1)), action: 'Created' },
      { version: 2, by: CHIEF_DEALER, at: at('08:20', addDays(BD, -1)), action: 'Approved and published' },
    ],
  },
]);
// a published sheet past its Valid To is expired and withdrawn from every channel (FOT-011)
export const sheetStatus = (s) => (s.status === 'Published' && new Date(s.validTo) < new Date() ? 'Expired' : s.status);
export const useRateSheets = () => useSyncExternalStore(sheetsStore.sub, sheetsStore.get);
const patchSheet = (id, fn) => sheetsStore.set((list) => list.map((s) => (s.id === id ? fn(s) : s)));
const ver = (s, action, extra = {}) => ({ ...s, versions: [...s.versions, { version: s.version, by: ME, at: nowIso(), action }], ...extra });
export const spreadIssues = (s) => {
  const [lo, hi] = CUSTOMER_GROUPS.find((g) => g.id === s.group)?.range ?? [0, Infinity];
  return s.rates.filter((r) => [num(r.buy), num(r.sell)].some((x) => x == null || x < lo || x > hi)).map((r) => `Spread for ${r.pair} is outside the range for ${s.group}. (FOT-009)`);
};
export const rateSheetsStore = {
  create() {
    const list = sheetsStore.get();
    const n = Math.max(...list.map((s) => Number(s.id.slice(4)))) + 1;
    const now = new Date();
    const hh = (d) => `${String(d.getHours()).padStart(2, '0')}:00`;
    const from = new Date(now.getTime() + 60 * 60e3);
    const to = new Date(now.getTime() + 8 * 60 * 60e3);
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const sheet = { id: `CRS-${String(n).padStart(6, '0')}`, version: 1, group: 'CORP_TIER_1', boardAt: nowIso(), status: 'Draft', validFrom: `${iso(from)}T${hh(from)}`, validTo: `${iso(to)}T${hh(to)}`, channels: ['Branch screen'], rates: boardRates([2.5, 3, 3.5]), maker: ME, approver: null, reason: '', versions: [{ version: 1, by: ME, at: nowIso(), action: 'Created' }] };
    sheetsStore.set([sheet, ...list]);
    return sheet;
  },
  // each change makes a new version
  save(id, patch) {
    patchSheet(id, (s) => ver({ ...s, ...patch, version: s.version + 1, maker: ME, status: 'Draft', approver: null }, 'Saved'));
  },
  submit(id, patch) {
    patchSheet(id, (s) => ver({ ...s, ...patch, version: s.status === 'Draft' ? s.version : s.version + 1, maker: ME, status: foSettings().approvalBeforePublish ? 'Pending Approval' : 'Approved', approver: null }, 'Submitted for approval'));
  },
  approve(id) {
    const s = sheetsStore.get().find((x) => x.id === id);
    if (s.maker === ME) return { ok: false, error: 'The approver cannot be the person who made the change. (FOT-014)' };
    patchSheet(id, (x) => ver({ ...x, status: 'Approved', approver: ME }, 'Approved'));
    return { ok: true };
  },
  reject(id, reason) {
    const s = sheetsStore.get().find((x) => x.id === id);
    if (s.maker === ME) return { ok: false, error: 'The approver cannot be the person who made the change. (FOT-014)' };
    patchSheet(id, (x) => ver({ ...x, status: 'Draft', approver: null }, `Returned: ${reason}`));
    return { ok: true };
  },
  publish(id) {
    const s = sheetsStore.get().find((x) => x.id === id);
    if (foSettings().approvalBeforePublish && s.status !== 'Approved') return { ok: false, error: 'Rate sheet cannot be published until approved. (FOT-008)' };
    patchSheet(id, (x) => ver({ ...x, status: 'Published' }, 'Published'));
    return { ok: true };
  },
  withdraw(id) {
    patchSheet(id, (x) => ver({ ...x, status: 'Withdrawn' }, 'Withdrawn from every channel'));
  },
};

/* ---------- Home › My Work: rate sheets and settings changes waiting for a second person ---------- */

export const frontOfficeWorkflowTasks = (sheets, settings) => [
  ...sheets
    .filter((s) => s.status === 'Pending Approval')
    .map((s) => ({ id: `fo-${s.id}`, category: 'rate-sheet', ref: s.id, product: `Customer rate sheet · ${s.group}`, from: 'Dealer', to: 'Chief Dealer', user: s.maker, submitted: s.versions.at(-1).at, status: 'Submitted', path: `${FO_BASE}/rate-board?tab=sheet&sheet=${s.id}` })),
  ...(settings.pending ? [{ id: 'fo-settings', category: 'settings', ref: 'Front Office Tools', product: 'Front office tools settings', from: 'System administrator', to: 'Approver', user: settings.pending.by, submitted: settings.pending.at, status: 'Submitted', path: FO_SETTINGS_PATH }] : []),
];

/* ---------- small shared bits ---------- */

export const money = (n, dp = 2) => (n == null || Number.isNaN(n) ? '—' : fmt(n, dp));
export const pct = (n) => (n == null ? '—' : `${fmt(n, 2)}%`);
export const businessDayLabel = (iso = BD) => `${new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} (${new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long' })})`;
export const cutOffOpen = () => {
  const hm = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ENTITY_TZ });
  return hm < CUT_OFF;
};
export { instrumentLabel };
