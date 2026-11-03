import { useSyncExternalStore } from 'react';
import { ME_USER, entitiesStore } from './legalEntities.js';

/*
 * Trading Books (mock data until the API is wired up): every deal belongs to exactly one book. A book owns
 * the deal (its Legal Entity, a Processing Org), sets the accounting scheme, the trading-day cut-off
 * (Time Zone + End of Day), the base currency for P&L, and the holiday calendars for value dates.
 */

export const BUSINESS_ACTIVITIES = [
  'Trading – Rates',
  'Trading – FX',
  'Trading – Money Market',
  'Trading – Credit',
  'Trading – Equities',
  'Trading – Commodities',
  'Trading – Derivatives',
  'Hedging',
  'Investment – Securities',
  'Banking – Loans',
];

// The accounting classification a book's postings follow ("Book Type" on screen). NOTE (to confirm in
// requirements validation): GAAP is a framework, not a measurement category equivalent to the other three,
// so how it combines with them still needs to be settled.
export const ACCOUNTING_BOOKS = [
  ['MTM', 'Mark to Market', 'Measurement category'],
  ['FVTPL', 'Fair Value Through Profit or Loss (FVTPL)', 'Measurement category'],
  ['OCI', 'Other Comprehensive Income (OCI)', 'Measurement category'],
  ['AMORTISED_COST', 'Amortised Cost', 'Measurement category'],
  ['GAAP', 'Generally Accepted Accounting Principles (GAAP)', 'Accounting framework'],
].map(([id, name, scheme]) => ({ id, name, scheme }));
export const findAccountingBook = (id) => ACCOUNTING_BOOKS.find((a) => a.id === id);

// Accounting Books (set up in the Accounting module, referenced here — BR-03): the accounting scheme and the
// ledger that receives a trading book's postings. Stored on a book as `ledgerBookId`.
export const LEDGER_BOOKS = [
  ['ACB-001', 'Rates Book – Amortised Cost', 'IFRS 9', 'GL 1101 – Rates', 'USD'],
  ['ACB-002', 'FX Book – Amortised Cost', 'IFRS 9', 'GL 1201 – Foreign Exchange', 'USD'],
  ['ACB-003', 'Money Market Book – Amortised Cost', 'IFRS 9', 'GL 1301 – Money Market', 'USD'],
  ['ACB-004', 'Credit Book – Amortised Cost', 'IFRS 9', 'GL 1401 – Credit', 'USD'],
  ['ACB-005', 'Equities Book – Fair Value', 'IFRS 9', 'GL 1501 – Equities', 'USD'],
  ['ACB-006', 'Commodities Book – Fair Value', 'IFRS 9', 'GL 1601 – Commodities', 'USD'],
  ['ACB-007', 'Derivatives Book – Fair Value', 'IFRS 9', 'GL 1701 – Derivatives', 'USD'],
  ['ACB-008', 'Hedge Accounting Book', 'IFRS 9', 'GL 1801 – Hedging', 'USD'],
  ['ACB-009', 'Investment Securities Book – FVOCI', 'IFRS 9', 'GL 1901 – Investments', 'USD'],
  ['ACB-010', 'Loans Book – Amortised Cost', 'IFRS 9', 'GL 2001 – Loans', 'USD'],
  ['ACB-011', 'Nigeria Treasury Book – Local GAAP', 'Nigerian GAAP', 'GL 3101 – NG Treasury', 'NGN'],
  ['ACB-012', 'US Trading Book – US GAAP', 'US GAAP', 'GL 4101 – US Trading', 'USD'],
].map(([id, name, scheme, ledger, currency]) => ({ id, name, scheme, ledger, currency }));
export const findLedgerBook = (id) => LEDGER_BOOKS.find((a) => a.id === id);
const LEDGER_FOR_ACTIVITY = {
  'Trading – Rates': 'ACB-001',
  'Trading – FX': 'ACB-002',
  'Trading – Money Market': 'ACB-003',
  'Trading – Credit': 'ACB-004',
  'Trading – Equities': 'ACB-005',
  'Trading – Commodities': 'ACB-006',
  'Trading – Derivatives': 'ACB-007',
  Hedging: 'ACB-008',
  'Investment – Securities': 'ACB-009',
  'Banking – Loans': 'ACB-010',
};

export const PRODUCT_CATEGORIES = ['FX Spot', 'FX Forward', 'FX Swap', 'FX Option', 'Money Market', 'Fixed Income', 'Derivatives', 'Equities', 'Commodities'];
export const PRODUCT_SUB_CATEGORIES = ['Spot', 'Forward', 'Swap', 'Option', 'Structured'];
export const BANK_PORTFOLIOS = ['Held for Trade', 'Held to Maturity', 'Available for Sale', 'Fair Value Option'];
export const PROFIT_SHARING_TYPES = ['Amount', 'Percentage'];

// Attributes a book can carry. Some take free text, some a fixed list.
export const ATTRIBUTE_DEFS = [
  { name: 'Risk Appetite', options: ['Low', 'Medium', 'High'] },
  { name: 'Valuation Method', options: null },
  { name: 'Performance Reporting', options: ['Daily', 'Weekly', 'Monthly'] },
  { name: 'Allow Manual Price', options: ['Yes', 'No'] },
  { name: 'Benchmarks', options: null },
  { name: 'Internal Book', options: ['Yes', 'No'] },
  { name: 'FRTB designation', options: ['Trading book', 'Banking book'] },
];
export const attributeDef = (name) => ATTRIBUTE_DEFS.find((a) => a.name === name);

export const BOOK_FIELDS = {
  name: 'Name',
  businessActivity: 'Business Activity',
  accountingBook: 'Book Type',
  ledgerBookId: 'Accounting Book',
  parentId: 'Parent Book',
  productCategory: 'Product Category',
  productSubCategory: 'Product Sub Category',
  bankPortfolio: 'Bank Portfolio',
  profitSharingType: 'Profit Sharing Type',
  profitSharingAmount: 'Profit Sharing',
  effectiveDate: 'Effective Date',
  legalEntityId: 'Legal Entity',
  timeZone: 'Time Zone',
  eod: 'End of Day',
  baseCurrency: 'Base Currency',
  holidays: 'Holidays',
  description: 'Description',
  attributes: 'Attributes',
  status: 'Status',
};

const egora = () => entitiesStore.getAll().find((e) => e.shortName === 'EGORA')?.id;
const meristem = () => entitiesStore.getAll().find((e) => e.shortName === 'MERISTEM')?.id;

const attrs = (pairs) => pairs.map(([name, value], i) => ({ id: `a${i}${name.length}`, name, value }));
const FULL = [['Risk Appetite', 'Medium'], ['Valuation Method', 'MTM'], ['Performance Reporting', 'Daily'], ['Allow Manual Price', 'Yes'], ['Benchmarks', 'SOFR'], ['Internal Book', 'No'], ['FRTB designation', 'Trading book']];

// [name, activity, accounting book id, entity, ccy, time zone, eod, status, by, holidays, deals, parent index]
const SPEC = [
  ['Global Rates Trading Book', 'Trading – Rates', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON', 'USNYC'], 1820],
  ['FX Spot Trading Book', 'Trading – FX', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON', 'USNYC'], 2410],
  ['Money Market Trading Book', 'Trading – Money Market', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON'], 960],
  ['Credit Trading Book', 'Trading – Credit', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'mjohnson', ['GBLON', 'USNYC'], 410],
  ['Equities Trading Book', 'Trading – Equities', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON'], 275],
  ['Government Bonds Book', 'Investment – Securities', 'OCI', 'E', 'USD', 'America/New_York', '17:00', 'Active', 'jdoe', ['USNYC'], 188, 0],
  ['Eurozone Rates Book', 'Trading – Rates', 'AMORTISED_COST', 'E', 'EUR', 'Europe/Berlin', '18:00', 'Active', 'mjohnson', ['DEFRA', 'FRPAR'], 320, 0],
  ['Sterling Rates Book', 'Trading – Rates', 'AMORTISED_COST', 'E', 'GBP', 'Europe/London', '17:30', 'Active', 'asmith', ['GBLON'], 210, 0],
  ['FX Forwards Book', 'Trading – FX', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON', 'USNYC'], 640, 1],
  ['FX Options Book', 'Trading – Derivatives', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON', 'USNYC'], 95, 1],
  ['Overnight Deposits Book', 'Trading – Money Market', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '16:00', 'Active', 'mjohnson', ['GBLON'], 410, 2],
  ['Repo Book', 'Trading – Money Market', 'AMORTISED_COST', 'E', 'USD', 'America/New_York', '17:00', 'Active', 'jdoe', ['USNYC'], 150, 2],
  ['Investment Grade Credit Book', 'Trading – Credit', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'mjohnson', ['GBLON', 'USNYC'], 120, 3],
  ['High Yield Credit Book', 'Trading – Credit', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '23:59', 'Inactive', 'mjohnson', ['GBLON'], 0, 3],
  ['Commodities Trading Book', 'Trading – Commodities', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON', 'USNYC'], 64],
  ['Hedging Book', 'Hedging', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON'], 52],
  ['Nigeria Treasury Bills Book', 'Investment – Securities', 'OCI', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'jdoe', ['NGLAG'], 700],
  ['Nigeria FX Book', 'Trading – FX', 'AMORTISED_COST', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'asmith', ['NGLAG', 'USNYC'], 880],
  ['Nigeria Money Market Book', 'Trading – Money Market', 'AMORTISED_COST', 'M', 'NGN', 'Africa/Lagos', '16:00', 'Active', 'mjohnson', ['NGLAG'], 530],
  ['Corporate Loans Book', 'Banking – Loans', 'AMORTISED_COST', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'jdoe', ['NGLAG'], 140],
  ['Legacy Rates Book', 'Trading – Rates', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '23:59', 'Inactive', 'asmith', ['GBLON'], 0],
  ['Frontier Markets Book', 'Trading – FX', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '23:59', 'Inactive', 'mjohnson', ['GBLON'], 0],
  ['Structured Products Book', 'Trading – Derivatives', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON', 'USNYC'], 38],
  ['Asia Rates Book', 'Trading – Rates', 'AMORTISED_COST', 'E', 'USD', 'Asia/Singapore', '17:00', 'Active', 'asmith', ['SGSIN'], 260],
  ['Test Book (Sandbox)', 'Trading – Rates', 'AMORTISED_COST', 'E', 'USD', 'Europe/London', '23:59', 'Inactive', 'mjohnson', ['GBLON'], 0],
];

const day = (i) => {
  const d = new Date(Date.UTC(2025, 4, 18 - i));
  return d.toISOString().slice(0, 10);
};

// "Business Activity" → "Product Category" (the activity concept folds into the product category now)
const PRODUCT_CATEGORY_OF = {
  'Trading – Rates': 'Fixed Income',
  'Trading – FX': 'FX Spot',
  'Trading – Money Market': 'Money Market',
  'Trading – Credit': 'Fixed Income',
  'Trading – Equities': 'Equities',
  'Trading – Commodities': 'Commodities',
  'Trading – Derivatives': 'Derivatives',
  Hedging: 'Derivatives',
  'Investment – Securities': 'Fixed Income',
  'Banking – Loans': 'Money Market',
};

// internal notes on a few books (not shown on deal tickets or external reports)
const DESCRIPTIONS = {
  0: 'Global rates trading book used for managing and booking all interest rate products.',
  1: 'Spot FX flow for the London desk.',
  16: 'Nigerian Treasury Bills held for investment.',
};

const SEED = SPEC.map(([name, businessActivity, accountingBook, owner, baseCurrency, timeZone, eod, status, by, holidays, deals, parentIdx], i) => {
  const id = `TBK${String(125 - i).padStart(6, '0')}`;
  const created = `${day(i)}T10:15:00`;
  const rec = {
    id,
    name,
    parentId: parentIdx != null ? `TBK${String(125 - parentIdx).padStart(6, '0')}` : '',
    businessActivity,
    productCategory: PRODUCT_CATEGORY_OF[businessActivity] ?? 'FX Spot',
    productSubCategory: i === 0 ? 'Government Bonds' : i === 1 ? 'Spot' : '',
    bankPortfolio: businessActivity === 'Investment – Securities' ? 'Held to Maturity' : 'Held for Trade',
    profitSharingType: 'Amount',
    profitSharingAmount: i === 0 ? 50000 : 0,
    effectiveDate: day(i),
    legalEntityId: owner === 'E' ? egora() : meristem(),
    accountingBook,
    ledgerBookId: owner === 'M' ? 'ACB-011' : timeZone === 'America/New_York' ? 'ACB-012' : LEDGER_FOR_ACTIVITY[businessActivity],
    timeZone,
    eod,
    baseCurrency,
    holidays,
    description: DESCRIPTIONS[i] ?? '',
    attributes: attrs(i === 0 ? FULL : i % 2 ? FULL.slice(0, 3) : FULL.slice(2, 6)),
    status,
    createdBy: by,
    createdAt: created,
    updatedBy: by,
    updatedAt: created,
    usage: { deals, valuationRuns: deals ? Math.ceil(deals / 150) : 0, limits: deals > 500 ? 2 : deals ? 1 : 0 },
    activity: [{ id: `${id}-c`, action: 'Created', by, at: created }],
  };
  if (status === 'Inactive') {
    rec.updatedAt = `${day(i - 1)}T16:40:00`;
    rec.activity = [{ id: `${id}-d`, action: 'Deactivated', by: 'jdoe', at: rec.updatedAt, changes: [{ field: 'Status', from: 'Active', to: 'Inactive' }] }, ...rec.activity];
  }
  if (i === 0) {
    rec.updatedBy = 'asmith';
    rec.updatedAt = '2025-05-18T14:05:00';
    rec.activity = [
      { id: `${id}-u`, action: 'Updated', by: 'asmith', at: '2025-05-18T14:05:00', changes: [{ field: 'Holidays', from: 'GBLON', to: 'GBLON, USNYC' }] },
      ...rec.activity,
    ];
  }
  return rec;
});

/* ---------- store ---------- */

let state = SEED;
const listeners = new Set();
const set = (next) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
let actSeq = 0;
const now = () => new Date().toISOString();
const entry = (action, extra = {}) => ({ id: `ba${++actSeq}`, action, by: ME_USER, at: now(), ...extra });

const nameOf = (id) => state.find((b) => b.id === id)?.name ?? id;
const show = (field, v) => {
  if (field === 'parentId') return v ? nameOf(v) : '—';
  if (field === 'legalEntityId') return entitiesStore.get(v)?.fullName ?? v;
  if (field === 'description') return v ? (v.length > 48 ? `${v.slice(0, 48)}…` : v) : '—';
  if (field === 'accountingBook') return findAccountingBook(v)?.name ?? v;
  if (field === 'ledgerBookId') return findLedgerBook(v)?.name ?? (v || '—');
  if (field === 'holidays') return v.join(', ') || '—';
  if (field === 'attributes') return `${v.length} attribute${v.length === 1 ? '' : 's'}`;
  return v === '' || v == null ? '—' : String(v);
};
export const bookDiff = (before, after) =>
  Object.keys(BOOK_FIELDS)
    .filter((k) => k in after && JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .map((k) => ({ field: BOOK_FIELDS[k], from: show(k, before[k]), to: show(k, after[k]) }));

export const useTradingBooks = () => useSyncExternalStore(subscribe, () => state);
export const findBook = (id) => state.find((b) => b.id === id);
export const activeBooks = () => state.filter((b) => b.status === 'Active');
export const allTradingBooks = () => state;
export const bookOwnerName = (b) => entitiesStore.get(b.legalEntityId)?.shortName ?? '—';
// Fields whose change re-times or revalues a book's existing deals (BR-05)
export const REVALUATION_FIELDS = ['baseCurrency', 'timeZone', 'eod'];
export const revaluationChanges = (before, after) => (before?.usage.deals ? REVALUATION_FIELDS.filter((k) => before[k] !== after[k]).map((k) => BOOK_FIELDS[k]) : []);
export const bookLabel = (b) => (b ? `${b.id} — ${b.name}` : '');
export const childrenOfBook = (id) => state.filter((b) => b.parentId === id);
export const ancestorsOfBook = (id) => {
  const out = [];
  const seen = new Set();
  let cur = findBook(id);
  while (cur?.parentId && !seen.has(cur.parentId)) {
    seen.add(cur.parentId);
    cur = findBook(cur.parentId);
    if (cur) out.push(cur);
  }
  return out;
};
export const bookWouldCycle = (id, parentId) => Boolean(id && parentId) && (parentId === id || ancestorsOfBook(parentId).some((a) => a.id === id));
export const isBookNameTaken = (name, exceptId) => state.some((b) => b.id !== exceptId && b.name.trim().toLowerCase() === name.trim().toLowerCase());

export const referencesForBook = (b) =>
  [
    { label: 'Deals', count: b.usage.deals },
    { label: 'Valuation runs', count: b.usage.valuationRuns },
    { label: 'Limits', count: b.usage.limits },
    { label: 'Child books', count: childrenOfBook(b.id).length },
  ].filter((r) => r.count > 0);

export const booksStore = {
  create(data) {
    const next = Math.max(...state.map((b) => Number(b.id.slice(3)))) + 1;
    const id = `TBK${String(next).padStart(6, '0')}`;
    const at = now();
    const rec = { status: 'Active', ...data, id, createdBy: ME_USER, createdAt: at, updatedBy: ME_USER, updatedAt: at, usage: { deals: 0, valuationRuns: 0, limits: 0 }, activity: [entry('Created', { at })] };
    set([rec, ...state]);
    return rec;
  },
  update(id, data) {
    const before = findBook(id);
    const changes = bookDiff(before, data);
    set(state.map((b) => (b.id === id ? { ...b, ...data, updatedBy: ME_USER, updatedAt: now(), activity: [entry('Updated', { changes }), ...b.activity] } : b)));
  },
  setStatus(id, status) {
    const before = findBook(id);
    set(
      state.map((b) =>
        b.id === id ? { ...b, status, updatedBy: ME_USER, updatedAt: now(), activity: [entry(status === 'Inactive' ? 'Deactivated' : 'Activated', { changes: [{ field: 'Status', from: before.status, to: status }] }), ...b.activity] } : b
      )
    );
  },
  remove(id) {
    set(state.filter((b) => b.id !== id));
  },
};

// "Europe/London (UTC+00:00)"
export const tzText = (id, tzLabel) => id && `${id} (${(tzLabel(id).match(/^\(([^)]+)\)/) ?? [, ''])[1]})`;
