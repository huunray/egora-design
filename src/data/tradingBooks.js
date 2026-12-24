import { useSyncExternalStore } from 'react';
import { ME_USER, entitiesStore } from './legalEntities.js';

/*
 * Trading Books (mock data until the API is wired up): every deal belongs to exactly one book. A book owns the deal
 * (its Legal Entity, a Processing Org) and reports under one accounting book = Financial Standard + Category, picked
 * here (a standard, not something we build). It lists the products and traders that book into it, the trading-day
 * cut-off, the base currency and the holiday calendars. Posting rules come from Configuration › Rules and are
 * attached to the book (bookPostingRules.js); no debit/credit accounts live on the book.
 * Saving a book sends it for approval (maker-checker).
 */

export const BUSINESS_ACTIVITIES = [
  'Trading – FX',
  'Trading – Rates',
  'Trading – Money Market',
  'Trading – Credit',
  'Trading – Equities',
  'Trading – Derivatives',
  'Investment – Securities',
  'Banking – Loans',
  'Hedging',
];

/* ---------- accounting book: Financial Standard + Category (fixed lists) ---------- */

export const FINANCIAL_STANDARDS = [
  { value: 'IFRS', label: 'IFRS (IFRS 9)', short: 'IFRS' },
  { value: 'GAAP', label: 'GAAP', short: 'GAAP' },
];
// portfolio: the derived Bank Portfolio; `code` is what posting rules test with bank_portfolio
export const ACCOUNTING_CATEGORIES = [
  { value: 'AC', standard: 'IFRS', label: 'Amortised Cost', portfolio: 'Held to Maturity', code: 'HTM', valuation: 'Amortised cost (what was paid plus interest)', meaning: 'Kept at what was paid plus interest and held to maturity. Price moves are not booked.' },
  { value: 'FVOCI', standard: 'IFRS', label: 'Fair Value through OCI', portfolio: 'Available for Sale', code: 'AFS', valuation: 'Fair value, changes to the OCI reserve', meaning: 'Revalued to fair value. Changes go to the OCI reserve in equity until the position is sold.' },
  { value: 'FVTPL', standard: 'IFRS', label: 'Fair Value through Profit or Loss', portfolio: 'Held for Trading', code: 'HFT', valuation: 'Fair value, changes to profit or loss', meaning: 'Revalued to fair value every day. Changes go straight to profit or loss.' },
  { value: 'FV', standard: 'GAAP', label: 'Fair Value', portfolio: 'Held for Trading', code: 'HFT', valuation: 'Fair value', meaning: 'Revalued to fair value. GAAP has one category for these books.' },
];
export const categoriesFor = (standard) => ACCOUNTING_CATEGORIES.filter((c) => c.standard === standard);
export const findCategory = (value) => ACCOUNTING_CATEGORIES.find((c) => c.value === value);
export const standardShort = (value) => FINANCIAL_STANDARDS.find((s) => s.value === value)?.short ?? value ?? '';
// "IFRS · Fair Value through OCI"
export const accountingBookText = (b) => (b?.financialStandard && b?.accountingCategory ? `${standardShort(b.financialStandard)} · ${findCategory(b.accountingCategory)?.label ?? b.accountingCategory}` : '—');

/* ---------- who books here: products (each in a rule product class) and traders (system user ids) ---------- */

export const BOOK_PRODUCTS = [
  ['FX Spot', 'Forex Spot'],
  ['FX Forward', 'Forex Forward'],
  ['FX Swap', 'Forex Swap'],
  ['NDF', 'Forex Forward', 'Forward'], // shown as "Forward" in the product dropdown
  ['FX Option', 'Currency Options'],
  ['FGN Bonds', 'Bonds'],
  ['Treasury Bills', 'Bonds'],
  ['Eurobonds', 'Bonds'],
  ['Corporate Bonds', 'Bonds'],
  ['MM Placement', 'Call Deposits'],
  ['Call Deposit', 'Call Deposits'],
  ['Repo', 'Borrowing & Lending'],
  ['Loans', 'Borrowing & Lending'],
  ['Interest Rate Swap', 'Cross Currency Swap'],
  ['Cross Currency Swap', 'Cross Currency Swap'],
  ['Forward Rate Agreement', 'Forward Rate Agreement'],
  ['Futures', 'Futures'],
  ['Equities', 'Equity'],
  ['ETF', 'Exchange Traded Funds'],
].map(([name, productClass, shown]) => ({ name, productClass, shown: shown ?? productClass }));
export const productClassOf = (name) => BOOK_PRODUCTS.find((p) => p.name === name)?.productClass;
export const productClassesOf = (products = []) => [...new Set(products.map(productClassOf).filter(Boolean))];

export const PROFIT_SHARING_TYPES = ['Amount', 'Percentage'];

// Kept for the hidden Accounting module (Configuration › Accounting), which still reads them; not shown on trading books.
export const ACCOUNTING_BOOKS = [
  ['MTM', 'Mark to Market', 'Measurement category'],
  ['FVTPL', 'Fair Value Through Profit or Loss (FVTPL)', 'Measurement category'],
  ['OCI', 'Other Comprehensive Income (OCI)', 'Measurement category'],
  ['AMORTISED_COST', 'Amortised Cost', 'Measurement category'],
  ['GAAP', 'Generally Accepted Accounting Principles (GAAP)', 'Accounting framework'],
].map(([id, name, scheme]) => ({ id, name, scheme }));
export const findAccountingBook = (id) => ACCOUNTING_BOOKS.find((a) => a.id === id);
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
// two books with no accounting book yet (22 Dec 2026): the Trading books list warns about them (BK-08)
const NO_LEDGER = ['Commodities Trading Book', 'Futures Clearing Book'];
const LEDGER_FOR_ACTIVITY = {
  'Trading – Rates': 'ACB-001',
  'Trading – FX': 'ACB-002',
  'Trading – Money Market': 'ACB-003',
  'Trading – Credit': 'ACB-004',
  'Trading – Equities': 'ACB-005',
  'Trading – Derivatives': 'ACB-007',
  Hedging: 'ACB-008',
  'Investment – Securities': 'ACB-009',
  'Banking – Loans': 'ACB-010',
};
const LEGACY_PRODUCT_CATEGORY = { 'Trading – FX': 'FX Spot', 'Trading – Money Market': 'Money Market', 'Trading – Equities': 'Equities', 'Trading – Derivatives': 'Derivatives', Hedging: 'Derivatives', 'Banking – Loans': 'Money Market' };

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
  legalEntityId: 'Legal Entity',
  parentId: 'Parent Book',
  status: 'Status',
  description: 'Description',
  financialStandard: 'Financial Standard',
  accountingCategory: 'Category',
  baseCurrency: 'Base Currency',
  timeZone: 'Time Zone',
  eod: 'Trading Cut-off (end of day)',
  holidays: 'Holiday Calendars',
  products: 'Products',
  traders: 'Traders',
  postingRules: 'Posting rules',
  profitSharingType: 'Profit Sharing Type',
  profitSharingAmount: 'Profit Sharing',
  effectiveDate: 'Effective Date',
  attributes: 'Attributes',
};

const egora = () => entitiesStore.getAll().find((e) => e.shortName === 'EGORA')?.id;
const meristem = () => entitiesStore.getAll().find((e) => e.shortName === 'MERISTEM')?.id;

const attrs = (pairs) => pairs.map(([name, value], i) => ({ id: `a${i}${name.length}`, name, value }));
const FULL = [['Risk Appetite', 'Medium'], ['Valuation Method', 'Fair value'], ['Performance Reporting', 'Daily'], ['Allow Manual Price', 'Yes'], ['Benchmarks', 'SOFR'], ['Internal Book', 'No'], ['FRTB designation', 'Trading book']];

// [name, activity, standard, category, entity, ccy, time zone, cut-off, status, by, holidays, deals, parent index, products]
const SPEC = [
  ['Global Rates Trading Book', 'Trading – Rates', 'IFRS', 'AC', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON', 'USNYC'], 1820, null, ['FGN Bonds', 'Eurobonds', 'Interest Rate Swap']],
  ['FX Spot Trading Book', 'Trading – FX', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON', 'USNYC'], 2410, null, ['FX Spot']],
  ['Money Market Trading Book', 'Trading – Money Market', 'IFRS', 'AC', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON'], 960, null, ['MM Placement', 'Call Deposit']],
  ['Credit Trading Book', 'Trading – Credit', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'mjohnson', ['GBLON', 'USNYC'], 410, null, ['Corporate Bonds', 'Eurobonds']],
  ['Equities Trading Book', 'Trading – Equities', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON'], 275, null, ['Equities', 'ETF']],
  ['Government Bonds Book', 'Investment – Securities', 'IFRS', 'FVOCI', 'E', 'USD', 'America/New_York', '17:00', 'Active', 'jdoe', ['USNYC'], 188, 0, ['FGN Bonds', 'Eurobonds', 'Treasury Bills']],
  ['Eurozone Rates Book', 'Trading – Rates', 'IFRS', 'AC', 'E', 'EUR', 'Europe/Berlin', '18:00', 'Inactive', 'mjohnson', ['DEFRA', 'FRPAR'], 0, 0, ['Eurobonds', 'Interest Rate Swap']],
  ['Sterling Rates Book', 'Trading – Rates', 'IFRS', 'AC', 'E', 'GBP', 'Europe/London', '17:30', 'Active', 'asmith', ['GBLON'], 210, 0, ['Interest Rate Swap', 'Forward Rate Agreement']],
  ['FX Forwards Book', 'Trading – FX', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON', 'USNYC'], 640, 1, ['FX Forward', 'NDF', 'FX Swap']],
  ['FX Options Book', 'Trading – Derivatives', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON', 'USNYC'], 95, 1, ['FX Option']],
  ['Overnight Deposits Book', 'Trading – Money Market', 'IFRS', 'AC', 'E', 'USD', 'Europe/London', '16:00', 'Active', 'mjohnson', ['GBLON'], 410, 2, ['Call Deposit']],
  ['Repo Book', 'Trading – Money Market', 'GAAP', 'FV', 'E', 'USD', 'America/New_York', '17:00', 'Active', 'jdoe', ['USNYC'], 150, 2, ['Repo']],
  ['Investment Grade Credit Book', 'Trading – Credit', 'IFRS', 'AC', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'mjohnson', ['GBLON', 'USNYC'], 120, 3, ['Corporate Bonds']],
  ['High Yield Credit Book', 'Trading – Credit', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Inactive', 'mjohnson', ['GBLON'], 0, 3, ['Corporate Bonds']],
  ['Commodities Trading Book', 'Trading – Derivatives', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON', 'USNYC'], 64, null, ['Futures']],
  ['Hedging Book', 'Hedging', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON'], 52, null, ['Interest Rate Swap', 'Cross Currency Swap', 'FX Forward']],
  ['Nigeria Treasury Bills Book', 'Investment – Securities', 'IFRS', 'FVOCI', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'jdoe', ['NGLAG'], 700, null, ['Treasury Bills', 'FGN Bonds']],
  ['Nigeria FX Book', 'Trading – FX', 'IFRS', 'FVTPL', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'asmith', ['NGLAG', 'USNYC'], 880, null, ['FX Spot', 'FX Forward', 'NDF', 'FX Swap', 'FX Option', 'Cross Currency Swap', 'Futures']],
  ['Nigeria Money Market Book', 'Trading – Money Market', 'IFRS', 'AC', 'M', 'NGN', 'Africa/Lagos', '16:00', 'Active', 'mjohnson', ['NGLAG'], 530, null, ['MM Placement', 'Call Deposit', 'Repo']],
  ['Corporate Loans Book', 'Banking – Loans', 'IFRS', 'AC', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'jdoe', ['NGLAG'], 140, null, ['Loans']],
  ['Legacy Rates Book', 'Trading – Rates', 'IFRS', 'AC', 'E', 'USD', 'Europe/London', '23:59', 'Inactive', 'asmith', ['GBLON'], 0, null, ['FGN Bonds']],
  ['Frontier Markets Book', 'Trading – FX', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Inactive', 'mjohnson', ['GBLON'], 0, null, ['FX Spot', 'NDF']],
  ['Structured Products Book', 'Trading – Derivatives', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON', 'USNYC'], 38, null, ['Interest Rate Swap', 'FX Option']],
  ['Asia Rates Book', 'Trading – Rates', 'IFRS', 'AC', 'E', 'USD', 'Asia/Singapore', '17:00', 'Active', 'asmith', ['SGSIN'], 260, null, ['Eurobonds']],
  ['Test Book (Sandbox)', 'Trading – Rates', 'GAAP', 'FV', 'E', 'USD', 'Europe/London', '23:59', 'Inactive', 'mjohnson', ['GBLON'], 0, null, ['FGN Bonds']],
  // more books (21 Dec 2026): so pickers that filter books by product (e.g. a posting rule's Trading book) have plenty to choose from
  ['Lagos Money Market Desk', 'Trading – Money Market', 'IFRS', 'AC', 'M', 'NGN', 'Africa/Lagos', '16:00', 'Active', 'jdoe', ['NGLAG'], 420, null, ['MM Placement', 'Call Deposit']],
  ['Interbank Placements Book', 'Trading – Money Market', 'IFRS', 'AC', 'E', 'USD', 'Europe/London', '16:00', 'Active', 'asmith', ['GBLON'], 380, null, ['MM Placement']],
  ['Interbank Takings Book', 'Trading – Money Market', 'IFRS', 'AC', 'M', 'NGN', 'Africa/Lagos', '16:00', 'Active', 'mjohnson', ['NGLAG'], 290, null, ['Call Deposit']],
  ['Term Deposits Book', 'Trading – Money Market', 'IFRS', 'AC', 'E', 'USD', 'Europe/London', '17:00', 'Active', 'jdoe', ['GBLON'], 240, null, ['MM Placement', 'Call Deposit']],
  ['Liquidity Management Book', 'Trading – Money Market', 'IFRS', 'AC', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'asmith', ['NGLAG'], 610, null, ['MM Placement', 'Call Deposit', 'Repo']],
  ['Dollar Money Market Book', 'Trading – Money Market', 'IFRS', 'AC', 'E', 'USD', 'America/New_York', '17:00', 'Active', 'mjohnson', ['USNYC'], 175, null, ['MM Placement']],
  ['Euro Money Market Book', 'Trading – Money Market', 'IFRS', 'AC', 'E', 'EUR', 'Europe/Berlin', '17:00', 'Active', 'jdoe', ['DEFRA'], 130, null, ['MM Placement', 'Call Deposit']],
  ['Sterling Money Market Book', 'Trading – Money Market', 'IFRS', 'AC', 'E', 'GBP', 'Europe/London', '16:30', 'Active', 'asmith', ['GBLON'], 115, null, ['MM Placement', 'Call Deposit']],
  ['Corporate Deposits Book', 'Trading – Money Market', 'IFRS', 'AC', 'M', 'NGN', 'Africa/Lagos', '16:00', 'Active', 'mjohnson', ['NGLAG'], 340, null, ['Call Deposit']],
  ['Abuja Treasury Desk', 'Trading – Money Market', 'IFRS', 'AC', 'M', 'NGN', 'Africa/Lagos', '16:00', 'Active', 'jdoe', ['NGLAG'], 205, null, ['MM Placement', 'Call Deposit']],
  ['FGN Bonds Trading Book', 'Trading – Rates', 'IFRS', 'FVTPL', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'asmith', ['NGLAG'], 470, null, ['FGN Bonds']],
  ['FGN Bonds Investment Book', 'Investment – Securities', 'IFRS', 'FVOCI', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'jdoe', ['NGLAG'], 320, null, ['FGN Bonds']],
  ['Held to Maturity Bonds Book', 'Investment – Securities', 'IFRS', 'AC', 'E', 'USD', 'Europe/London', '17:00', 'Active', 'mjohnson', ['GBLON'], 140, null, ['FGN Bonds', 'Eurobonds', 'Corporate Bonds']],
  ['Sovereign Eurobonds Book', 'Trading – Credit', 'IFRS', 'FVOCI', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON', 'USNYC'], 160, null, ['Eurobonds']],
  ['Treasury Bills Trading Book', 'Trading – Rates', 'IFRS', 'FVTPL', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'jdoe', ['NGLAG'], 520, null, ['Treasury Bills']],
  ['Treasury Bills Investment Book', 'Investment – Securities', 'IFRS', 'AC', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'mjohnson', ['NGLAG'], 300, null, ['Treasury Bills']],
  ['Liquid Assets Book', 'Investment – Securities', 'IFRS', 'FVOCI', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'asmith', ['NGLAG'], 260, null, ['Treasury Bills', 'FGN Bonds']],
  ['US Treasury Bills Book', 'Investment – Securities', 'IFRS', 'AC', 'E', 'USD', 'America/New_York', '17:00', 'Active', 'jdoe', ['USNYC'], 90, null, ['Treasury Bills']],
  ['Corporate FX Sales Book', 'Trading – FX', 'IFRS', 'FVTPL', 'M', 'NGN', 'Africa/Lagos', '17:00', 'Active', 'mjohnson', ['NGLAG'], 730, null, ['FX Spot', 'FX Forward']],
  ['FX Swaps Book', 'Trading – FX', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON', 'USNYC'], 310, null, ['FX Swap']],
  ['NDF Trading Book', 'Trading – FX', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'jdoe', ['GBLON', 'USNYC'], 180, null, ['NDF']],
  ['Rates Derivatives Book', 'Trading – Derivatives', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'mjohnson', ['GBLON', 'USNYC'], 145, null, ['Interest Rate Swap', 'Forward Rate Agreement']],
  ['Cross Currency Swaps Book', 'Trading – Derivatives', 'IFRS', 'FVTPL', 'E', 'USD', 'Europe/London', '23:59', 'Active', 'asmith', ['GBLON', 'USNYC'], 70, null, ['Cross Currency Swap']],
  ['Futures Clearing Book', 'Trading – Derivatives', 'IFRS', 'FVTPL', 'E', 'USD', 'America/New_York', '17:00', 'Active', 'jdoe', ['USNYC'], 55, null, ['Futures']],
  ['Repo Funding Book', 'Trading – Money Market', 'IFRS', 'AC', 'M', 'NGN', 'Africa/Lagos', '16:00', 'Active', 'mjohnson', ['NGLAG'], 190, null, ['Repo']],
  ['Reverse Repo Book', 'Trading – Money Market', 'IFRS', 'AC', 'E', 'USD', 'America/New_York', '17:00', 'Active', 'asmith', ['USNYC'], 120, null, ['Repo']],
];
// traders (system user ids), cycling through the dealing-room users; the Nigeria FX Book has eight
const TRADER_POOL = ['USR-0005', 'USR-0006', 'USR-0007', 'USR-0008', 'USR-0009', 'USR-0010', 'USR-0011', 'USR-0012'];
const tradersFor = (i) => (i === 17 ? TRADER_POOL : [TRADER_POOL[i % 8], ...(i % 3 === 0 ? [TRADER_POOL[(i + 3) % 8]] : [])]);
// one book waiting for a checker (sent by someone else, so the signed-in user can approve it)
const PENDING_ROW = 3;
// the first page of the list shows every status (22 Dec 2026): a Draft and a Closed book among the first ten
const DRAFT_ROW = 7;
const CLOSED_ROW = 9;

const day = (i) => {
  const d = new Date(Date.UTC(2025, 4, 18 - i));
  return d.toISOString().slice(0, 10);
};

// internal notes on a few books (not shown on deal tickets or external reports)
const DESCRIPTIONS = {
  0: 'Global rates trading book used for managing and booking all interest rate products.',
  1: 'Spot FX flow for the London desk.',
  16: 'Nigerian Treasury Bills held for investment.',
};

const SEED = SPEC.map(([name, businessActivity, financialStandard, accountingCategory, owner, baseCurrency, timeZone, eod, status, by, holidays, deals, parentIdx, products], i) => {
  const id = `TBK${String(125 - i).padStart(6, '0')}`;
  const created = `${day(i)}T10:15:00`;
  const rec = {
    id,
    name,
    parentId: parentIdx != null ? `TBK${String(125 - parentIdx).padStart(6, '0')}` : '',
    businessActivity,
    financialStandard,
    accountingCategory,
    products,
    traders: tradersFor(i),
    profitSharingType: 'Amount',
    profitSharingAmount: i === 0 ? 50000 : 0,
    effectiveDate: day(i),
    legalEntityId: owner === 'E' ? egora() : meristem(),
    timeZone,
    eod,
    baseCurrency,
    holidays,
    description: DESCRIPTIONS[i] ?? '',
    attributes: attrs(i === 0 ? FULL : i % 2 ? FULL.slice(0, 3) : FULL.slice(2, 6)),
    status,
    approval: 'Approved',
    pending: null,
    createdBy: by,
    createdAt: created,
    updatedBy: by,
    updatedAt: created,
    usage: { deals, valuationRuns: deals ? Math.ceil(deals / 150) : 0, limits: deals > 500 ? 2 : deals ? 1 : 0 },
    activity: [{ id: `${id}-c`, action: 'Created', by, at: created }],
    // read only by the hidden Accounting module
    ledgerBookId: NO_LEDGER.includes(name) ? '' : owner === 'M' ? 'ACB-011' : timeZone === 'America/New_York' ? 'ACB-012' : LEDGER_FOR_ACTIVITY[businessActivity],
    productCategory: LEGACY_PRODUCT_CATEGORY[businessActivity] ?? 'Fixed Income',
  };
  if (status === 'Inactive') {
    rec.updatedAt = `${day(i - 1)}T16:40:00`;
    rec.activity = [{ id: `${id}-d`, action: 'Deactivated', by: 'jdoe', at: rec.updatedAt, changes: [{ field: 'Status', from: 'Active', to: 'Inactive' }] }, ...rec.activity];
  }
  if (i === 0) {
    rec.updatedBy = 'asmith';
    rec.updatedAt = '2025-05-18T14:05:00';
    rec.activity = [
      { id: `${id}-u`, action: 'Updated', by: 'asmith', at: '2025-05-18T14:05:00', changes: [{ field: 'Holiday Calendars', from: 'GBLON', to: 'GBLON, USNYC' }] },
      ...rec.activity,
    ];
  }
  if (i === PENDING_ROW) {
    rec.approval = 'Pending approval';
    rec.pending = { type: 'update', by: 'jdoe', at: '2026-11-10T15:20:00' };
    rec.updatedBy = 'jdoe';
    rec.updatedAt = '2026-11-10T15:20:00';
    rec.activity = [{ id: `${id}-p`, action: 'Submitted for approval', by: 'jdoe', at: '2026-11-10T15:20:00', changes: [{ field: 'Traders', from: '1 trader', to: '2 traders' }] }, ...rec.activity];
  }
  if (i === DRAFT_ROW) {
    rec.approval = 'Draft';
    rec.usage = { deals: 0, valuationRuns: 0, limits: 0 };
    rec.activity = [{ id: `${id}-s`, action: 'Saved as draft', by, at: created }];
  }
  if (i === CLOSED_ROW) {
    rec.status = 'Closed';
    rec.closedReason = 'Options moved to the Rates Derivatives Book.';
    rec.updatedAt = '2026-12-01T11:20:00';
    rec.activity = [{ id: `${id}-x`, action: 'Closed', by: 'asmith', at: rec.updatedAt, note: rec.closedReason, changes: [{ field: 'Status', from: 'Active', to: 'Closed' }] }, ...rec.activity];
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
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const show = (field, v) => {
  if (field === 'parentId') return v ? nameOf(v) : '—';
  if (field === 'legalEntityId') return entitiesStore.get(v)?.fullName ?? v;
  if (field === 'description') return v ? (v.length > 48 ? `${v.slice(0, 48)}…` : v) : '—';
  if (field === 'financialStandard') return standardShort(v) || '—';
  if (field === 'accountingCategory') return findCategory(v)?.label ?? (v || '—');
  if (field === 'holidays' || field === 'products' || field === 'postingRules') return v?.join(', ') || '—';
  if (field === 'traders') return count(v?.length ?? 0, 'trader');
  if (field === 'attributes') return count(v.length, 'attribute');
  return v === '' || v == null ? '—' : String(v);
};
export const bookDiff = (before, after) =>
  Object.keys(BOOK_FIELDS)
    .filter((k) => k in after && k in before && JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .map((k) => ({ field: BOOK_FIELDS[k], from: show(k, before[k]), to: show(k, after[k]) }));

export const useTradingBooks = () => useSyncExternalStore(subscribe, () => state);
export const findBook = (id) => state.find((b) => b.id === id);
export const activeBooks = () => state.filter((b) => b.status === 'Active');
export const allTradingBooks = () => state;
export const bookOwnerName = (b) => entitiesStore.get(b.legalEntityId)?.shortName ?? '—';
// what the status pill shows: "Pending approval" while a checker hasn't approved the last save
export const bookStatus = (b) => (b.approval === 'Pending approval' || b.approval === 'Draft' ? b.approval : b.status);
export const canApproveBook = (b) => b.approval === 'Pending approval' && b.pending?.by !== ME_USER;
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

const pendingBy = (type, at, draft) => (draft ? { approval: 'Draft', pending: null } : { approval: 'Pending approval', pending: { type, by: ME_USER, at } });

export const booksStore = {
  // Book ID is generated on save (TBK000126…); the book waits for a checker
  // { draft: true } keeps it as a Draft instead of sending it for approval
  create(data, { draft = false } = {}) {
    const next = Math.max(...state.map((b) => Number(b.id.slice(3)))) + 1;
    const id = `TBK${String(next).padStart(6, '0')}`;
    const at = now();
    const rec = { status: 'Active', ...data, id, ...pendingBy('create', at, draft), createdBy: ME_USER, createdAt: at, updatedBy: ME_USER, updatedAt: at, usage: { deals: 0, valuationRuns: 0, limits: 0 }, activity: [entry(draft ? 'Saved as draft' : 'Created and submitted for approval', { at })] };
    set([rec, ...state]);
    return rec;
  },
  update(id, data, extraChanges = [], { draft = false } = {}) {
    const before = findBook(id);
    const changes = [...bookDiff(before, data), ...extraChanges];
    const at = now();
    set(state.map((b) => (b.id === id ? { ...b, ...data, ...pendingBy(b.approval === 'Draft' && !draft ? 'create' : 'update', at, draft), updatedBy: ME_USER, updatedAt: at, activity: [entry(draft ? 'Saved as draft' : 'Updated and submitted for approval', { at, changes }), ...b.activity] } : b)));
  },
  // a Draft sent for approval as it is
  submit(id) {
    const at = now();
    set(state.map((b) => (b.id === id ? { ...b, ...pendingBy('create', at), activity: [entry('Submitted for approval', { at }), ...b.activity] } : b)));
  },
  approve(id) {
    set(state.map((b) => (b.id === id ? { ...b, approval: 'Approved', pending: null, activity: [entry('Approved'), ...b.activity] } : b)));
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
  // close a trading book (22 Dec 2026): no new deals; the reason is kept in its activity
  close(id, reason) {
    const before = findBook(id);
    set(state.map((b) => (b.id === id ? { ...b, status: 'Closed', closedReason: reason, updatedBy: ME_USER, updatedAt: now(), activity: [entry('Closed', { note: reason, changes: [{ field: 'Status', from: before.status, to: 'Closed' }] }), ...b.activity] } : b)));
  },
};

// "Europe/London (UTC+00:00)"
export const tzText = (id, tzLabel) => id && `${id} (${(tzLabel(id).match(/^\(([^)]+)\)/) ?? [, ''])[1]})`;
