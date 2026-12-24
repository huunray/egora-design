import { useSyncExternalStore } from 'react';
import { domainByName } from './domains.js';
import { ACCOUNTING_ACCOUNT_IDS as A, accountStatus, accountsStore } from './accounts.js';
import { entitiesStore } from './legalEntities.js';
import { allTradingBooks } from './tradingBooks.js';

/*
 * Accounting module (Configuration › Accounting), mock data until the API exists.
 * Setup, done once by Finance in order: Domain Data → Accounting Book → Accounts → Accounting Event →
 * Rule Definition → Rule Mapping → Book Mapping. Runtime then turns every trade event into balanced
 * postings that go to the General Ledger.
 *
 * Every configuration change is maker-checker: Save sends the record to Pending approval and a different
 * user approves it (ACC-010). Every action is written to the immutable audit log.
 */

export const ACC_BASE = '/configuration/accounting'; // Configuration › Accounting again since 21 Dec 2026
export const ALL = 'ALL';
export const TODAY = '2026-10-27';

/* ---------- people and permissions (Table 40) ---------- */

// The signed-in user is the Administrator, who holds every permission below; the other roles name the people in the seed data
export const ROLES = {
  administrator: { key: 'administrator', label: 'Administrator', name: 'Pamela Ogochukwu', ip: '10.20.4.31' },
  admin: { key: 'admin', label: 'Accounting Admin', name: 'Sarah Ojomo', ip: '10.20.4.17' },
  operator: { key: 'operator', label: 'Accountant / Operator', name: 'Pamela Ogochukwu', ip: '10.20.4.31' },
  supervisor: { key: 'supervisor', label: 'Accounting Supervisor', name: 'Omotoyosi Iodeyeyiwa', ip: '10.20.4.22' },
  fm: { key: 'fm', label: 'Finance Manager', name: 'Chinedu Okafor', ip: '10.20.4.40' },
  cfo: { key: 'cfo', label: 'CFO / Controller', name: 'John Doe', ip: '10.20.4.9' },
  auditor: { key: 'auditor', label: 'Auditor (read-only)', name: 'Grace Williams', ip: '10.20.6.12' },
};
export const PERMISSIONS = [
  ['Configure', 'admin'],
  ['Approve config', 'supervisor'],
  ['Manual reversal', 'operator'],
  ['Approve reversal', 'supervisor'],
  ['Soft close', 'fm'],
  ['Hard close', 'cfo'],
];
const may = (r, role) => r === 'administrator' || r === role;
export const canConfigure = (r = state.role) => may(r, 'admin');
export const canApproveConfig = (r = state.role) => may(r, 'supervisor');
export const canInitiatePosting = (r = state.role) => may(r, 'operator');
export const canApprovePosting = (r = state.role) => may(r, 'supervisor');
export const canSoftClose = (r = state.role) => may(r, 'fm');
export const canHardClose = (r = state.role) => may(r, 'cfo');
export const canReopen = (r = state.role) => may(r, 'admin');
export const isReadOnly = (r = state.role) => r === 'auditor';
export const actor = () => ROLES[state.role];

/* ---------- standard messages (Table 43) ---------- */

export const MESSAGES = {
  'ACC-001': 'Name already exists. Enter a unique name.',
  'ACC-002': 'Required field missing: {field}.',
  'ACC-003': 'Classification cannot be changed: postings exist. Supervisor override required.',
  'ACC-004': 'Cannot delete: postings exist. Close or deactivate the record.',
  'ACC-005': 'SETTLE accounts need a specific Processing Org and Currency.',
  'ACC-006': 'INVENTORY events must include TRADE_VALUATION or POSITION_VALUATION.',
  'ACC-007': 'Rule is unbalanced: set different debit and credit accounts.',
  'ACC-008': 'Period {p} is HARD CLOSED. Posting rejected.',
  'ACC-009': 'FX rate missing for {pair} on {date}. Posting blocked.',
  'ACC-010': 'You cannot approve your own change.',
  'ACC-011': 'Posting suppressed by retroactivity {mode}. Logged.',
  'ACC-012': 'GL export failed after 3 attempts. Operations alerted.',
  'ACC-013': 'No accounting book linked to trading book {tb}.',
};
export const msg = (code, vars = {}) => `${code} · ${MESSAGES[code].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? k)}`;

/* ---------- lists: from Domain Data when the domain exists (SCR-05), so new values work at once ---------- */

const domainList = (name, fallback) => {
  const d = domainByName(name);
  const v = d ? d.values.filter((x) => x.status === 'Active').map((x) => x.value) : [];
  return v.length ? v : fallback;
};
const domainNote = (name, value) => domainByName(name)?.values.find((x) => x.value === value)?.comment ?? '';

export const classifications = () => domainList('accountingClassification', ['AmortizedValue', 'AmortizedCost', 'Trading', 'FairValue']);
export const gaaps = () => domainList('accountingGAAP', ['IFRS 9', 'US GAAP', 'Local GAAP']);
export const eventTypes = () => domainList('accountingEventType', ['Accrual', 'MTM', 'Nominal', 'Interest']);
export const retroactivityModes = () => domainList('retroactivityOptions', ['Closing Period', 'None', 'Full', 'Account Closing Date', 'Current', 'DATE:MM/DD/YYYY', 'Entered Date']);
export const reversalRules = () => domainList('reversalRule', ['None', 'Next Day', 'Next Business Day', 'Next Inventory Date', 'Next Day, Next Inventory Date', 'End of Adjustment Period']);
export const eventProperties = () => domainList('eventProperty', ['NONE', 'BOOK_CANCEL', 'BOOK_ZERO', 'NET', 'UNNET', 'PAYMENT', 'STOCK']);
export const triggerEvents = () => domainList('triggerEvent', ['TRADE_CREATION', 'TRADE_VALUATION', 'POSITION_VALUATION', 'PAYMENT', 'TRADE_TERMINATION', 'SETTLEMENT', 'FX_REVALUATION', 'IMPAIRMENT', 'MATURITY']);
export const settleSubtypes = () => domainList('accountSubtype', ['Cash', 'Security']);
export const rollConventions = () => domainList('dateRollConvention', ['Following', 'Modified Following', 'Preceding', 'None']);
export const classificationNote = (v) => domainNote('accountingClassification', v);
export const retroNote = (v) => domainNote('retroactivityOptions', v) || (v?.startsWith('DATE:') ? 'No postings before the given date (typical go-live cut-over)' : '');
export const reversalNote = (v) => domainNote('reversalRule', v);
export const propertyNote = (v) => domainNote('eventProperty', v);

// Table 6: what a classification means
export const CLASSIFICATION_INFO = {
  AmortizedValue: { aka: 'AFS / FVOCI / OCI', measurement: 'Fair value plus amortisation of premium or discount (EIR)', gains: 'OCI (equity); recycled to P&L on disposal', instruments: 'Available-for-sale bonds' },
  AmortizedCost: { aka: 'HTM / AMC', measurement: 'Amortised cost (EIR); no mark-to-market', gains: 'P&L (interest only)', instruments: 'Held-to-maturity bonds, loans, deposits' },
  Trading: { aka: 'Held for trading', measurement: 'Fair value, valued daily (MTM)', gains: 'P&L', instruments: 'Derivatives, trading bonds, FX' },
  FairValue: { aka: 'FVTPL', measurement: 'Fair value through profit or loss', gains: 'P&L', instruments: 'Instruments designated at fair value' },
};
export const BOOK_STATUSES = ['Active', 'Suspended', 'Closed'];
export const BOOK_STATUS_NOTE = { Active: 'Accepts postings', Suspended: 'No new postings', Closed: 'Read-only, no postings' };
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'NGN'];

export const EVENT_CATEGORIES = ['INVENTORY', 'BALANCE', 'OFF', 'PHYSICAL', 'REALIZED'];
export const CATEGORY_NOTE = {
  INVENTORY: 'Follows closing-period dates; supports reversals; feeds the back-office P&L report',
  BALANCE: 'Balance sheet postings. For information and reporting only',
  OFF: 'Off balance sheet postings. For information and reporting only',
  PHYSICAL: 'Stock ledger events based on a security transfer',
  REALIZED: 'Builds the back-office P&L report',
};
export const BOOKING_METHODS = ['Incremental', 'Reversal', 'N/A'];
export const BOOKING_NOTE = { Incremental: 'Post only the difference between old and new value', Reversal: 'Reverse the previous value and post the new value', 'N/A': 'Not applicable to the event' };
export const PRODUCTS = ['Bond', 'FX', 'FX Forward', 'FX Swap', 'Corporate Action', 'Loan', 'Money Market', 'Equity', 'Derivative', 'Commodity', 'Credit', 'Other'];
export const VALUATION_TRIGGERS = ['TRADE_VALUATION', 'POSITION_VALUATION'];
// fee definitions with Accounting ticked (a Fee Event must carry one of these names)
export const ACCOUNTING_FEES = ['FEE', 'Brokerage_Fee', 'Arrangement_Fee'];

// Table 18
export const ACCOUNT_TYPES = [
  ['ASSET', 'Debit', 'Cash, securities, receivables, derivatives with positive fair value.'],
  ['LIABILITY', 'Credit', 'Payables, short positions, derivatives with negative fair value.'],
  ['EQUITY', 'Credit', 'Retained earnings and OCI reserves (needed for FVOCI and hedge postings).'],
  ['INCOME', 'Credit', 'P&L accounts. Need a Closing Account for year-end.'],
  ['EXPENSE', 'Debit', 'P&L accounts. Need a Closing Account for year-end.'],
  ['CLOSING', 'Either', 'Year-end account that zeroes P&L into retained earnings. No manual postings.'],
  ['LINK', 'Either', 'Temporary transit account. Must net to zero within the same value date.'],
  ['SETTLE', 'Either', 'Settlement and delivery; customer accounts. One organisation and one currency. Supports statements, interest, billing, limits.'],
  ['STOCK', 'Debit', 'Securities (physical) ledger. Tracks face value and market value.'],
  ['SUSPENSE', 'Either', 'Holds unallocated funds or securities. Must be zero at end of day; non-zero raises an alert.'],
].map(([type, normal, behaviour]) => ({ type, normal, behaviour }));
export const accountTypeInfo = (t) => ACCOUNT_TYPES.find((x) => x.type === t);

// Account types in Domain Data → the accounting type that decides how the account behaves
const TYPE_OF = {
  Liability: 'LIABILITY', 'OBS Liability': 'LIABILITY', Expense: 'EXPENSE', Expenses: 'EXPENSE', 'CCY Position Account': 'ASSET',
  'Retained Earnings': 'EQUITY', Reserves: 'EQUITY', Equity: 'EQUITY', Income: 'INCOME', Asset: 'ASSET', 'OBS Asset': 'ASSET',
  'Cash & Balances': 'ASSET', 'Due from Banks': 'ASSET', 'Settlement Account': 'SETTLE', Closing: 'CLOSING', Link: 'LINK', Stock: 'STOCK', Suspense: 'SUSPENSE',
};
export const accountingType = (a) => TYPE_OF[a?.accountType] ?? 'ASSET';
export const INTERFACE_LABEL = { Aggregated: 'Aggregate', Single: 'Detail' };
export const INTERFACE_NOTE = { Aggregate: 'Net postings per day before export', Detail: 'Export each posting' };
export const accountActive = (a) => a && accountStatus(a) === 'Enabled';
export const findAccount = (id) => accountsStore.get(id);
export const accountName = (id) => findAccount(id)?.name ?? '—';
export const orgName = (id) => (!id || id === ALL ? 'ALL' : (entitiesStore.get(id)?.shortName ?? id));
export const entityName = (id) => (id ? (entitiesStore.get(id)?.shortName ?? id) : '—');

// Accounts a rule line can use: filtered by type, active, and currency-compatible with the rule (FR-RL-04)
export function accountsFor(type, ruleCurrency) {
  return accountsStore
    .getAll()
    .filter((a) => accountActive(a) && (!type || accountingType(a) === type) && (!ruleCurrency || ruleCurrency === 'Trade Currency' || a.currency === ruleCurrency || a.currency === ALL));
}

/* ---------- formatting ---------- */

export const money = (n, dp = 2) => (n == null || Number.isNaN(n) ? '—' : Number(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }));
export const ddmmyyyy = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');
export const dateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
// UTC, for the audit log and posting entry dates
export const utcTime = (iso) => (iso ? `${ddmmyyyy(iso)} ${iso.slice(11, 16)} UTC` : '—');
const nowIso = () => new Date().toISOString();
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/* ---------- seed: accounting books (SCR-01) ----------
 * The ids match the Accounting Books the Trading Book screen already links to (ledgerBookId). */

const egora = () => entitiesStore.getAll().find((e) => e.shortName === 'EGORA')?.id;
const meristem = () => entitiesStore.getAll().find((e) => e.shortName === 'MERISTEM')?.id;
const ADMIN = ROLES.admin.name;
const SUP = ROLES.supervisor.name;
const approvedActivity = (at, by = ADMIN, approver = SUP) => [
  { id: `${at}-a`, action: 'Approved', by: approver, at: at.replace('T09', 'T11') },
  { id: `${at}-c`, action: 'Created and submitted for approval', by, at },
];

// [id, name, description, classification, gaap, ccy, org, status, extra trading books]
// extras (22 Dec 2026): the Nigerian trading books also post to an IFRS 9 book, and five Egora books to the Local GAAP book, so a trading book shows one book per standard
const BOOK_SPEC = [
  ['ACB-001', 'Rates_AMC', 'Rates Book – Amortised Cost', 'AmortizedCost', 'IFRS 9', 'USD', 'E', 'Active', ['TBK000090', 'TBK000086']],
  ['ACB-002', 'FX_Trading', 'FX Trading Positions', 'Trading', 'IFRS 9', 'USD', 'E', 'Active', ['TBK000108', 'TBK000082']],
  ['ACB-003', 'MoneyMarket_AMC', 'Money Market Book – Amortised Cost', 'AmortizedCost', 'IFRS 9', 'USD', 'E', 'Active', ['TBK000107', 'TBK000100', 'TBK000098', 'TBK000096', 'TBK000092', 'TBK000091', 'TBK000076']],
  ['ACB-004', 'Credit_AMC', 'Credit Book – Amortised Cost', 'AmortizedCost', 'IFRS 9', 'USD', 'E', 'Active'],
  ['ACB-005', 'Equities_FVTPL', 'Equities Book – Fair Value', 'FairValue', 'IFRS 9', 'USD', 'E', 'Active'],
  ['ACB-006', 'Commodities_FVTPL', 'Commodities Book – Fair Value', 'FairValue', 'IFRS 9', 'USD', 'E', 'Active'],
  ['ACB-007', 'Deriv_FVTPL', 'Derivatives at Fair Value', 'FairValue', 'IFRS 9', 'USD', 'E', 'Active'],
  ['ACB-008', 'Hedge_FVTPL', 'Hedge Accounting Book', 'FairValue', 'IFRS 9', 'USD', 'E', 'Active'],
  ['ACB-009', 'Bond_OCI', 'Amortized Value (Available For Sale)', 'AmortizedValue', 'IFRS 9', 'USD', 'E', 'Active', ['TBK000120', 'TBK000089', 'TBK000085', 'TBK000084', 'TBK000109']],
  ['ACB-010', 'Loans_AMC', 'Loans Book – Amortized Cost', 'AmortizedCost', 'IFRS 9', 'USD', 'E', 'Active', ['TBK000106']],
  ['ACB-011', 'NG_Treasury_LocalGAAP', 'Nigeria Treasury Book – Local GAAP', 'AmortizedCost', 'Local GAAP', 'NGN', 'M', 'Active', ['TBK000125', 'TBK000123', 'TBK000122', 'TBK000120', 'TBK000115']],
  ['ACB-012', 'US_Trading_USGAAP', 'US Trading Book – US GAAP', 'Trading', 'US GAAP', 'USD', 'E', 'Active'],
  ['ACB-013', 'Bond_HTM', 'Amortized Cost (Held To Maturity)', 'AmortizedCost', 'IFRS 9', 'USD', 'E', 'Active'],
  ['ACB-014', 'Bond_OCI_LocalGAAP', 'Local regulatory view', 'AmortizedValue', 'Local GAAP', 'NGN', 'M', 'Suspended', ['TBK000109']],
  // more books (22 Dec 2026): every standard has a few, so Link accounting book on a trading book has real choices
  ['ACB-016', 'US_Rates_USGAAP', 'US Rates Book – US GAAP', 'AmortizedCost', 'US GAAP', 'USD', 'E', 'Active'],
  ['ACB-017', 'US_AFS_USGAAP', 'Available-for-sale securities – US GAAP', 'AmortizedValue', 'US GAAP', 'USD', 'E', 'Active'],
  ['ACB-018', 'US_Deriv_USGAAP', 'Derivatives at fair value – US GAAP', 'FairValue', 'US GAAP', 'USD', 'E', 'Active'],
  ['ACB-019', 'US_MoneyMarket_USGAAP', 'Money market – US GAAP', 'AmortizedCost', 'US GAAP', 'USD', 'E', 'Active'],
  ['ACB-020', 'Rates_HTM_IAS39', 'Held to maturity – IAS 39', 'AmortizedCost', 'IAS 39', 'USD', 'E', 'Active'],
  ['ACB-021', 'Securities_AFS_IAS39', 'Available for sale – IAS 39', 'AmortizedValue', 'IAS 39', 'USD', 'E', 'Active'],
  ['ACB-022', 'Trading_HFT_IAS39', 'Held for trading – IAS 39', 'Trading', 'IAS 39', 'USD', 'E', 'Active'],
  ['ACB-023', 'Deriv_FVTPL_IAS39', 'Derivatives at fair value – IAS 39', 'FairValue', 'IAS 39', 'USD', 'E', 'Active'],
  ['ACB-024', 'NG_Trading_LocalGAAP', 'Nigeria trading book – Local GAAP', 'Trading', 'Local GAAP', 'NGN', 'M', 'Active'],
  ['ACB-025', 'NG_FX_LocalGAAP', 'Nigeria FX positions – Local GAAP', 'FairValue', 'Local GAAP', 'NGN', 'M', 'Active'],
  ['ACB-026', 'NG_MoneyMarket_LocalGAAP', 'Nigeria money market – Local GAAP', 'AmortizedCost', 'Local GAAP', 'NGN', 'M', 'Active'],
  ['ACB-027', 'NG_Investments_LocalGAAP', 'Nigeria investment securities – Local GAAP', 'AmortizedValue', 'Local GAAP', 'NGN', 'M', 'Active'],
];
const SEED_BOOKS = BOOK_SPEC.map(([id, name, description, classification, gaap, currency, org, status, extra = []], i) => {
  const at = i < 14 ? `2026-0${i < 10 ? 5 : 6}-${String(10 + i).padStart(2, '0')}T09:30:00` : `2026-07-${String(i - 4).padStart(2, '0')}T09:30:00`;
  return {
    id, name, description, classification, gaap, currency, status,
    org: org === 'M' ? meristem() : egora(), lotCost: classification === 'AmortizedValue' ? 'Weighted average' : 'FIFO', pendingLinks: [],
    extraTradingBooks: extra, approval: 'Approved', pending: null, createdBy: ADMIN, createdAt: at, updatedAt: at,
    activity: status === 'Suspended' ? [{ id: `${id}-s`, action: 'Status changed', by: ADMIN, at: '2026-09-02T10:00:00', changes: [{ field: 'Status', from: 'Active', to: 'Suspended' }] }, ...approvedActivity(at)] : approvedActivity(at),
  };
});
// One waiting for a second person, made by the Accounting Admin
SEED_BOOKS.push({
  id: 'ACB-015', name: 'Deriv_USGAAP', description: 'Derivatives – US GAAP view', classification: 'Trading', gaap: 'US GAAP', currency: 'USD', status: 'Active', org: egora(), lotCost: 'FIFO', pendingLinks: [],
  extraTradingBooks: [], approval: 'Pending approval', pending: { type: 'create', by: ADMIN, at: '2026-10-26T15:12:00' }, createdBy: ADMIN, createdAt: '2026-10-26T15:12:00', updatedAt: '2026-10-26T15:12:00',
  activity: [{ id: 'ACB-015-c', action: 'Created and submitted for approval', by: ADMIN, at: '2026-10-26T15:12:00' }],
});
SEED_BOOKS.sort((a, b) => a.id.localeCompare(b.id)); // ACB-015 in its place among the others

/* ---------- seed: accounting events (SCR-02, Table 15 + product-specific events) ---------- */

// [type, product, category, booking, triggers, retroactivity, (unused), property, description, fee]
const EVENT_SPEC = [
  ['Nominal', ALL, 'BALANCE', 'N/A', ['TRADE_CREATION'], 'None', 'EOD', 'NONE', 'Principal / notional at inception'],
  ['Accrual', ALL, 'INVENTORY', 'Reversal', ['TRADE_VALUATION'], 'Full', 'EOD', 'NONE', 'Accrual of income or expense over time based on contractual terms.'],
  ['MTM', ALL, 'INVENTORY', 'Incremental', ['TRADE_VALUATION'], 'Closing Period', 'EOD', 'NONE', 'Mark-to-market valuation of positions.'],
  ['Interest', ALL, 'INVENTORY', 'Reversal', ['TRADE_VALUATION'], 'Closing Period', 'EOD', 'NONE', 'Interest recognition based on accrual rules.'],
  ['Payment', ALL, 'REALIZED', 'N/A', ['PAYMENT'], 'None', 'REAL_TIME', 'PAYMENT', 'Coupon, dividend, principal cash flow'],
  ['Realised_PnL', ALL, 'REALIZED', 'N/A', ['TRADE_TERMINATION'], 'None', 'REAL_TIME', 'NONE', 'Gain or loss on sale or close-out'],
  ['Fee', ALL, 'REALIZED', 'N/A', ['TRADE_CREATION'], 'None', 'REAL_TIME', 'NONE', 'Fees (Fee Event ticked)', true],
  ['CST', ALL, 'PHYSICAL', 'N/A', ['SETTLEMENT'], 'None', 'REAL_TIME', 'NONE', 'Cash settlement postings'],
  ['Amortisation', ALL, 'INVENTORY', 'Reversal', ['TRADE_VALUATION'], 'Closing Period', 'EOD', 'NONE', 'Premium or discount amortisation'],
  ['FX_Revaluation', ALL, 'INVENTORY', 'Reversal', ['FX_REVALUATION'], 'Closing Period', 'EOD', 'NONE', 'Period-end FX translation'],
  ['Impairment', ALL, 'INVENTORY', 'Incremental', ['IMPAIRMENT'], 'Closing Period', 'EOD', 'NONE', 'IFRS 9 expected credit loss'],
  ['Maturity', ALL, 'REALIZED', 'N/A', ['MATURITY'], 'None', 'EOD', 'NONE', 'Derecognition at maturity'],
  ['Hedge_Adj', ALL, 'INVENTORY', 'Incremental', ['TRADE_VALUATION'], 'Closing Period', 'EOD', 'NONE', 'Hedge fair value adjustment'],
  ['Accrual', 'Bond', 'INVENTORY', 'Reversal', ['TRADE_VALUATION'], 'Account Closing Date', 'EOD', 'NONE', 'Daily coupon accrual on bonds.'],
  ['Amortisation', 'Bond', 'INVENTORY', 'Reversal', ['TRADE_VALUATION'], 'Closing Period', 'EOD', 'NONE', 'Premium or discount amortisation on bonds (EIR).'],
  ['Payment', 'Bond', 'REALIZED', 'N/A', ['PAYMENT'], 'None', 'REAL_TIME', 'PAYMENT', 'Bond coupon received.'],
  ['FX_Revaluation', 'FX', 'INVENTORY', 'Reversal', ['FX_REVALUATION'], 'Closing Period', 'EOD', 'NONE', 'Period-end translation of FX positions.'],
  ['MTM', 'FX Forward', 'INVENTORY', 'Incremental', ['TRADE_VALUATION'], 'Closing Period', 'EOD', 'NONE', 'Fair value change on FX forwards.'],
  ['CST', 'FX Swap', 'PHYSICAL', 'N/A', ['SETTLEMENT'], 'None', 'REAL_TIME', 'NET', 'Netted cash settlement on FX swap legs.'],
  ['Nominal', 'Loan', 'BALANCE', 'N/A', ['TRADE_CREATION'], 'None', 'EOD', 'NONE', 'Loan principal at drawdown.'],
  ['Accrual', 'Loan', 'INVENTORY', 'Reversal', ['TRADE_VALUATION'], 'Full', 'EOD', 'NONE', 'Daily interest accrual on loans.'],
  ['Interest', 'Money Market', 'INVENTORY', 'Reversal', ['TRADE_VALUATION'], 'Closing Period', 'EOD', 'NONE', 'Interest on deposits and placements.'],
  ['MTM', 'Derivative', 'INVENTORY', 'Incremental', ['TRADE_VALUATION', 'POSITION_VALUATION'], 'Closing Period', 'EOD', 'BOOK_ZERO', 'Fair value change on derivatives.'],
  ['Impairment', 'Credit', 'INVENTORY', 'Incremental', ['IMPAIRMENT'], 'Closing Period', 'EOD', 'NONE', 'Expected credit loss on credit exposures.'],
  ['Payment', 'Corporate Action', 'REALIZED', 'N/A', ['PAYMENT'], 'None', 'REAL_TIME', 'PAYMENT', 'Dividend or redemption from a corporate action.'],
];
const SEED_EVENTS = EVENT_SPEC.map(([eventType, product, category, bookingMethod, triggers, retroactivity, , property, description, fee = false], i) => {
  const at = `2026-06-${String(1 + (i % 20)).padStart(2, '0')}T09:00:00`;
  return {
    id: `EV${String(101 + i).padStart(4, '0')}`, eventType, product, category, bookingMethod, triggers, retroactivity, retroDate: '', property, description, fee,
    status: 'Active', approval: 'Approved', pending: null, createdBy: ADMIN, createdAt: at, updatedAt: at, activity: approvedActivity(at),
  };
});

/* ---------- seed: accounting rules (SCR-04) ---------- */

const line = (id, event, polarity, debit, credit) => ({ id, event, polarity, debitAccount: debit, creditAccount: credit });
const mapping = (id, bookId, product, sdf, priority, name) => ({ id, bookId, product, sdf, priority, name });
// Bulk seed: Accrual / MTM rules per product and branch, so the three rule tables have pages to browse. Each rule maps its own
// book + product (+ SDF), so no two rules claim the same combination for an event (FR-RL-05) and every seeded record stays editable.
const BULK_PRODUCTS = ['Loan', 'Bond', 'FX', 'FX Forward', 'FX Swap', 'Corporate Action', 'Money Market', 'Equity', 'Derivative', 'Commodity', 'Credit', 'Other'];
const BULK_BOOKS = BOOK_SPEC.slice(0, 13).map((b) => b[0]);
const BRANCHES = [['London', 'GBLON', 'E'], ['New York', 'USNYC', ALL], ['Lagos', 'NGLAG', ALL], ['Frankfurt', 'DEFRA', 'E'], ['Paris', 'FRPAR', 'E'], ['Singapore', 'SGSIN', ALL]];
const KINDS = [['Accrual', ['Accrual']], ['MTM', ['MTM']], ['MTM & Accrual', ['Accrual', 'MTM']]];
const BULK_REVERSALS = ['Next Day', 'Next Business Day', 'None', 'End of Adjustment Period'];
const BULK_SDFS = ['', 'SDF_LOAN_USD', 'SDF_BOND_USD', 'SDF_FX_ALL', 'SDF_DERIV_ALL', 'SDF_MM_NGN'];
const LEGS = { Accrual: [A.aie, A.aip], MTM: [A.mtmRes, A.mtmGain] };
const bookTitle = (id) => BOOK_SPEC.find((b) => b[0] === id)[1];
const BULK_RULES = Array.from({ length: 120 }, (_, i) => {
  const product = BULK_PRODUCTS[i % BULK_PRODUCTS.length];
  const bookId = BULK_BOOKS[Math.floor(i / BULK_PRODUCTS.length) % BULK_BOOKS.length];
  const [city, holiday, org] = BRANCHES[Math.floor(i / BULK_PRODUCTS.length) % BRANCHES.length];
  const [kind, events] = KINDS[Math.floor(i / (BULK_PRODUCTS.length * BRANCHES.length)) % KINDS.length];
  const name = `${product} ${kind} Rule – ${city}`;
  const reversalRule = BULK_REVERSALS[i % BULK_REVERSALS.length];
  const status = i % 10 === 7 ? 'Pending approval' : i % 10 === 9 ? 'Draft' : 'Active';
  // a second, catch-all mapping on every fourth rule: ALL products of another book
  const k = i / 4;
  const sdf = '';
  const other = [BULK_BOOKS[k % BULK_BOOKS.length], BULK_SDFS[Math.floor(k / BULK_BOOKS.length)]];
  return {
    id: `BR${String(126 + i).padStart(6, '0')}`, name, processingOrg: org, currency: i % 4 === 1 ? 'USD' : 'Trade Currency', holiday, reversalRule, adjustDays: reversalRule === 'End of Adjustment Period' ? String(3 + (i % 5)) : '',
    lines: events.flatMap((ev, k) => [line(`l${2 * k + 1}`, ev, '+', ...LEGS[ev]), line(`l${2 * k + 2}`, ev, '−', ...[...LEGS[ev]].reverse())]),
    bookMappings:
      status === 'Draft'
        ? []
        : [
            mapping('m1', bookId, product, sdf, 40 + (i % 5) * 5, `${bookTitle(bookId)} - ${name}`),
            ...(i % 4 === 0 ? [mapping('m2', other[0], ALL, other[1], 70, `${bookTitle(other[0])} - ${name} (all products)`)] : []),
          ],
    status, createdBy: 'Sarah Ojomo', createdAt: `2026-${String(7 + (i % 4)).padStart(2, '0')}-${String(1 + (i % 27)).padStart(2, '0')}T09:${String(10 + (i % 50)).padStart(2, '0')}:00`, approvedBy: status === 'Active' ? SUP : null,
  };
});
const SEED_RULES = [
  {
    id: 'BR000123', name: 'MTM & Accrual Posting Rule', processingOrg: 'E', currency: 'Trade Currency', holiday: 'GBLON', reversalRule: 'Next Day', adjustDays: '',
    lines: [line('l1', 'Accrual', '+', A.aie, A.aip), line('l2', 'Accrual', '−', A.aip, A.aie), line('l3', 'MTM', '+', A.mtmRes, A.mtmGain), line('l4', 'MTM', '−', A.mtmGain, A.mtmRes)],
    bookMappings: [mapping('m1', 'ACB-010', 'Loan', 'SDF_LOAN_USD', 50, 'Loans Book - Loan Rule Mapping'), mapping('m2', 'ACB-007', 'Derivative', 'SDF_DERIV_ALL', 60, 'Derivatives Book - Rule Mapping')],
    status: 'Active', createdBy: 'Sarah Ojomo', createdAt: '2026-06-16T09:10:00', approvedBy: SUP,
  },
  {
    id: 'BR000122', name: 'Interest Posting Rule', processingOrg: ALL, currency: 'USD', holiday: 'USNYC', reversalRule: 'Next Business Day', adjustDays: '',
    lines: [line('l1', 'Interest', '+', A.cpnRec, A.intInc), line('l2', 'Interest', '−', A.intInc, A.cpnRec), line('l3', 'Payment', '+', A.nostro, A.cpnRec)],
    bookMappings: [mapping('m1', 'ACB-009', 'Bond', 'SDF_BOND_USD', 50, 'Investments Book - Bond Rule')],
    status: 'Active', createdBy: 'Sarah Ojomo', createdAt: '2026-06-16T10:05:00', approvedBy: SUP,
  },
  {
    id: 'BR000121', name: 'Trade Settlement Rule', processingOrg: ALL, currency: 'USD', holiday: 'USNYC', reversalRule: 'Next Day', adjustDays: '',
    lines: [line('l1', 'Nominal', '+', A.loans, A.cashSettle), line('l2', 'Fee', '+', A.cashSettle, A.feeInc)],
    bookMappings: [mapping('m1', 'ACB-010', 'Loan', 'SDF_LOAN_USD', 40, 'Loans Book - Settlement Mapping')],
    status: 'Active', createdBy: 'Sarah Ojomo', createdAt: '2026-06-15T14:20:00', approvedBy: SUP,
  },
  {
    id: 'BR000120', name: 'FX Revaluation Rule', processingOrg: 'E', currency: 'Trade Currency', holiday: 'GBLON', reversalRule: 'Next Business Day', adjustDays: '',
    lines: [line('l1', 'FX_Revaluation', '+', A.fxTransit, A.fxPnl), line('l2', 'FX_Revaluation', '−', A.fxPnl, A.fxTransit)],
    bookMappings: [mapping('m1', 'ACB-002', 'FX', 'SDF_FX_ALL', 60, 'FX Book - Rule Mapping')],
    status: 'Active', createdBy: 'Sarah Ojomo', createdAt: '2026-06-16T11:45:00', approvedBy: SUP,
  },
  {
    id: 'BR000124', name: 'Bond Amortisation Rule', processingOrg: 'E', currency: 'USD', holiday: 'GBLON', reversalRule: 'End of Adjustment Period', adjustDays: '7',
    lines: [line('l1', 'Amortisation', '+', A.cpnRec, A.intInc), line('l2', 'Amortisation', '−', A.intInc, A.cpnRec)],
    bookMappings: [mapping('m1', 'ACB-013', 'Bond', 'SDF_BOND_USD', 50, 'Bond_HTM - Amortisation Mapping')],
    status: 'Pending approval', createdBy: 'Sarah Ojomo', createdAt: '2026-10-24T16:30:00', approvedBy: null,
  },
  {
    id: 'BR000125', name: 'Realised P&L Rule', processingOrg: ALL, currency: 'Trade Currency', holiday: 'GBLON', reversalRule: 'None', adjustDays: '',
    lines: [line('l1', 'Realised_PnL', '+', A.cashSettle, A.realised)],
    bookMappings: [],
    status: 'Draft', createdBy: 'Sarah Ojomo', createdAt: '2026-10-26T10:00:00', approvedBy: null,
  },
  ...BULK_RULES,
].map((r) => ({
  ...r,
  bookMappings: r.bookMappings.map((m) => ({ ...m, id: `${r.id}-${m.id}` })),
  lines: r.lines.map((l) => ({ ...l, id: `${r.id}-${l.id}` })),
  processingOrg: r.processingOrg === 'E' ? egora() : r.processingOrg,
  step: r.bookMappings.length ? 3 : r.lines.length ? 2 : 1,
  updatedAt: r.createdAt,
  liveVersion: r.status === 'Active',
  activity:
    r.status === 'Active'
      ? [{ id: `${r.id}-a`, action: 'Approved and activated', by: SUP, at: r.createdAt.replace(/T\d\d/, 'T17') }, { id: `${r.id}-s`, action: 'Submitted for approval', by: r.createdBy, at: r.createdAt }]
      : r.status === 'Pending approval'
        ? [{ id: `${r.id}-s`, action: 'Submitted for approval', by: r.createdBy, at: r.createdAt }]
        : [{ id: `${r.id}-d`, action: 'Rule definition saved', by: r.createdBy, at: r.createdAt }],
}));

export const SDFS = [
  { name: 'SDF_LOAN_USD', description: 'USD loans' },
  { name: 'SDF_BOND_USD', description: 'USD bonds' },
  { name: 'SDF_FX_ALL', description: 'All FX trades' },
  { name: 'SDF_DERIV_ALL', description: 'All derivative trades' },
  { name: 'SDF_MM_NGN', description: 'NGN money market deals' },
];
export const RULE_STATUSES = ['Draft', 'Pending approval', 'Active', 'Rejected', 'Archived'];

/* ---------- seed: postings (SCR-07, Table 35) ---------- */

// The runtime steps a posting goes through (Figure 1, A to H)
export const RUNTIME_STEPS = [
  ['A', 'Trade Event', 'Booked, valued, paid'],
  ['B', 'Book Resolution', 'Find accounting books'],
  ['C', 'Rule Match', 'Product + event + priority'],
  ['D', 'Retro Check', 'Gate: allowed?'],
  ['E', 'Amount + FX', 'Calculate, convert'],
  ['F', 'Validate', 'Dr = Cr, dates, accounts'],
  ['G', 'Post', 'POSTED, then reversal if due'],
  ['H', 'GL Export', 'Queue, send, confirm'],
].map(([key, name, hint]) => ({ key, name, hint }));
export const POSTING_STATUSES = ['PENDING', 'POSTED', 'EXPORTED', 'FAILED', 'REVERSED'];

let pseq = 10400;
const nextPostingId = () => `PS00${++pseq}`;
const posting = (p) => ({
  id: nextPostingId(), kind: 'NEW', reversalOfId: null, reversalReason: '', glExportRef: '', fxRate: 1, error: null, manualRef: null, pendingReversal: null,
  entryDate: `${p.bookingDate}T${p.prompt === 'REAL_TIME' ? '11:24:08' : '19:06:42'}Z`, baseAmount: p.amount, ...p,
});

function seedPostings() {
  const out = [];
  // Worked example (Table 36): USD 1,000,000 loan at 6% → 164.38 a day, rule BR000123 with Next Day reversal
  for (let d = 1; d <= 26; d++) {
    const day = `2026-10-${String(d).padStart(2, '0')}`;
    const exported = d <= 24;
    const base = { tradeId: 'TR-88231', bookId: 'ACB-010', product: 'Loan', eventType: 'Accrual', ruleId: 'BR000123', currency: 'USD', amount: 164.38, bookingDate: day, prompt: 'EOD' };
    const acc = posting({ ...base, polarity: '+', debitAccount: A.aie, creditAccount: A.aip, effectiveDate: day, status: exported ? 'EXPORTED' : 'POSTED', glExportRef: exported ? `SAP-77${String(100 + d)}` : '' });
    out.push(acc);
    out.push(posting({ ...base, kind: 'REVERSAL', polarity: '+', debitAccount: A.aip, creditAccount: A.aie, effectiveDate: addDays(day, 1), reversalOfId: acc.id, status: exported ? 'EXPORTED' : 'POSTED', glExportRef: exported ? `SAP-77${String(100 + d)}` : '' }));
  }
  // MTM on a derivative (BR000123 MTM lines), one reversed by a supervisor
  [[2, 12450], [9, -3180.5], [16, 8920.25], [23, 4115.75]].forEach(([d, v], k) => {
    const day = `2026-10-${String(d).padStart(2, '0')}`;
    const pos = v >= 0;
    out.push(posting({ tradeId: 'TR-90112', bookId: 'ACB-007', product: 'Derivative', eventType: 'MTM', ruleId: 'BR000123', polarity: pos ? '+' : '−', debitAccount: pos ? A.mtmRes : A.mtmGain, creditAccount: pos ? A.mtmGain : A.mtmRes, currency: 'USD', amount: Math.abs(v), effectiveDate: day, bookingDate: day, prompt: 'EOD', status: k === 1 ? 'REVERSED' : 'EXPORTED', glExportRef: `SAP-78${300 + k}` }));
  });
  const reversed = out.find((p) => p.status === 'REVERSED');
  out.push(posting({ ...reversed, id: undefined, kind: 'REVERSAL', debitAccount: reversed.creditAccount, creditAccount: reversed.debitAccount, reversalOfId: reversed.id, reversalReason: 'Wrong valuation curve used on 09/10; revalued.', bookingDate: '2026-10-12', effectiveDate: '2026-10-12', entryDate: '2026-10-12T10:14:22Z', status: 'EXPORTED', manualBy: ROLES.operator.name, approvedBy: SUP }));
  out[out.length - 1].id = nextPostingId();
  // Bond coupon interest and payment (BR000122)
  [5, 12, 19, 26].forEach((d, k) => {
    const day = `2026-10-${String(d).padStart(2, '0')}`;
    out.push(posting({ tradeId: 'TR-77120', bookId: 'ACB-009', product: 'Bond', eventType: 'Interest', ruleId: 'BR000122', polarity: '+', debitAccount: A.cpnRec, creditAccount: A.intInc, currency: 'USD', amount: 6250, effectiveDate: day, bookingDate: day, prompt: 'EOD', status: d <= 19 ? 'EXPORTED' : 'POSTED', glExportRef: d <= 19 ? `SAP-77${200 + k}` : '' }));
  });
  out.push(posting({ tradeId: 'TR-77120', bookId: 'ACB-009', product: 'Bond', eventType: 'Payment', ruleId: 'BR000122', polarity: '+', debitAccount: A.nostro, creditAccount: A.cpnRec, currency: 'USD', amount: 25000, effectiveDate: '2026-10-15', bookingDate: '2026-10-15', prompt: 'REAL_TIME', status: 'EXPORTED', glExportRef: 'SAP-77120' }));
  // FX revaluation in EUR, converted to the book's USD (BR000120)
  out.push(posting({ tradeId: 'TR-55410', bookId: 'ACB-002', product: 'FX', eventType: 'FX_Revaluation', ruleId: 'BR000120', polarity: '+', debitAccount: A.fxTransit, creditAccount: A.fxPnl, currency: 'EUR', amount: 12000, fxRate: 1.162, baseAmount: 13944, effectiveDate: '2026-09-30', bookingDate: '2026-09-30', prompt: 'EOD', status: 'EXPORTED', glExportRef: 'SAP-76990' }));
  // Loan drawdown and arrangement fee (BR000121)
  out.push(posting({ tradeId: 'TR-88231', bookId: 'ACB-010', product: 'Loan', eventType: 'Nominal', ruleId: 'BR000121', polarity: '+', debitAccount: A.loans, creditAccount: A.cashSettle, currency: 'USD', amount: 1000000, effectiveDate: '2026-10-01', bookingDate: '2026-10-01', prompt: 'EOD', status: 'EXPORTED', glExportRef: 'SAP-77101' }));
  out.push(posting({ tradeId: 'TR-88231', bookId: 'ACB-010', product: 'Loan', eventType: 'Fee', ruleId: 'BR000121', polarity: '+', debitAccount: A.cashSettle, creditAccount: A.feeInc, currency: 'USD', amount: 2500, effectiveDate: '2026-10-01', bookingDate: '2026-10-01', prompt: 'REAL_TIME', status: 'EXPORTED', glExportRef: 'SAP-77101' }));
  // Unallocated cash parked in suspense: must be cleared before the period can close
  out.push(posting({ tradeId: 'TR-77120', bookId: 'ACB-009', product: 'Bond', eventType: 'Payment', ruleId: 'BR000122', polarity: '+', debitAccount: A.nostro, creditAccount: A.suspense, currency: 'USD', amount: 1850, effectiveDate: '2026-10-26', bookingDate: '2026-10-26', prompt: 'REAL_TIME', status: 'POSTED', note: 'Coupon over-payment, counterparty not yet confirmed.' }));
  // Failed postings, each stopped at its step
  out.push(posting({ tradeId: 'TR-77125', bookId: 'ACB-010', product: 'Loan', eventType: 'Accrual', ruleId: 'BR000123', polarity: '+', debitAccount: A.aie, creditAccount: A.aip, currency: 'USD', amount: 98, effectiveDate: '2026-10-01', bookingDate: '2026-10-01', prompt: 'EOD', status: 'FAILED', error: { step: 'F', code: 'ACC-008', text: msg('ACC-008', { p: 'Aug-2026' }) }, note: 'Back-dated amendment into Aug-2026.' }));
  out.push(posting({ tradeId: 'TR-55433', bookId: 'ACB-002', product: 'FX', eventType: 'FX_Revaluation', ruleId: 'BR000120', polarity: '+', debitAccount: A.fxTransit, creditAccount: A.fxPnl, currency: 'NGN', amount: 4500000, fxRate: null, baseAmount: null, effectiveDate: '2026-10-26', bookingDate: '2026-10-26', prompt: 'EOD', status: 'FAILED', error: { step: 'E', code: 'ACC-009', text: msg('ACC-009', { pair: 'EUR/NGN', date: '26/10/2026' }) } }));
  out.push(posting({ tradeId: 'TR-61208', bookId: 'ACB-014', product: 'Bond', eventType: 'Interest', ruleId: 'BR000122', polarity: '+', debitAccount: A.cpnRec, creditAccount: A.intInc, currency: 'NGN', amount: 350000, effectiveDate: '2026-10-20', bookingDate: '2026-10-20', prompt: 'EOD', status: 'FAILED', error: { step: 'F', code: 'FR-BK-08', text: 'Accounting book Bond_OCI_LocalGAAP is Suspended. New postings are rejected.' } }));
  return out;
}

// Postings the retroactivity gate stopped before the engine (FR-EV-03): logged, never written to the ledger
const SEED_SUPPRESSED = [
  { id: 'SUP-0042', at: '2026-10-21T19:06:40Z', tradeId: 'TR-90112', bookId: 'ACB-007', eventType: 'MTM', mode: 'Closing Period', effectiveDate: '2026-08-28', reason: msg('ACC-011', { mode: 'Closing Period' }), detail: 'Amendment dated before the last closing period (Aug-2026). Correct the GL manually.' },
  { id: 'SUP-0041', at: '2026-10-14T19:06:38Z', tradeId: 'TR-77120', bookId: 'ACB-009', eventType: 'Interest', mode: 'Closing Period', effectiveDate: '2026-09-15', reason: msg('ACC-011', { mode: 'Closing Period' }), detail: 'Back-dated coupon change before the last closing period (Sep-2026).' },
  { id: 'SUP-0040', at: '2026-10-03T11:20:05Z', tradeId: 'TR-55410', bookId: 'ACB-002', eventType: 'FX_Revaluation', mode: 'Current', effectiveDate: '2026-10-02', reason: msg('ACC-011', { mode: 'Current' }), detail: 'No postings dated before today.' },
];

/* ---------- seed: periods (SCR-06) and GL export (SCR-08) ---------- */

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// The Local GAAP books follow an April to March fiscal year
export const fiscalStart = (bookId) => (bookId === 'ACB-011' || bookId === 'ACB-014' ? 4 : 1);
export const FISCAL_YEARS = [2025, 2026];
export const fiscalLabel = (bookId, fy) => (fiscalStart(bookId) === 1 ? String(fy) : `${fy}/${String(fy + 1).slice(2)} (Apr–Mar)`);
const pad = (n) => String(n).padStart(2, '0');
const monthEnd = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

// The 12 periods of a fiscal year, oldest first: { key, label, start, end, y, m }
export function periodsOf(bookId, fy) {
  const s = fiscalStart(bookId);
  return Array.from({ length: 12 }, (_, i) => {
    const m0 = s - 1 + i;
    const y = fy + Math.floor(m0 / 12);
    const m = (m0 % 12) + 1;
    return { key: `${y}-${pad(m)}`, label: `${MONTHS[m - 1]}-${y}`, start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-${pad(monthEnd(y, m))}`, y, m, last: i === 11 };
  });
}
const CURRENT_PERIOD = '2026-10';
const seedPeriodStatus = (key) => (key < '2026-09' ? 'HARD CLOSED' : key === '2026-09' ? 'SOFT CLOSED' : 'OPEN');
const seedClosed = (key) => {
  const [y, m] = key.split('-').map(Number);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  if (key === '2026-09') return { by: ROLES.fm.name, at: '2026-10-03T16:20:00' };
  return key < '2026-09' ? { by: ROLES.cfo.name, at: `${ny}-${pad(nm)}-${pad(10 + (m % 3))}T17:05:00` } : null;
};

export const CHECKLIST = [
  ['Run EOD accruals (EIR, coupon, fee)', 'Automated', 'Posting Engine'],
  ['Run FX revaluation of non-functional currency positions', 'Automated', 'Posting Engine'],
  ['Run ECL impairment (IFRS 9)', 'Automated', 'Risk Engine'],
  ['Confirm all SUSPENSE accounts are zero', 'Manual', 'Operations'],
  ['Run debit/credit reconciliation (must be zero)', 'Automated', 'Posting Engine'],
  ['Generate GL export and confirm transmission', 'Automated', 'GL Interface'],
  ['Run closing entries, P&L to retained earnings (year-end)', 'Automated', 'Posting Engine'],
  ['Soft close the period', 'Manual approval', 'Finance Manager'],
  ['Generate trial balance, P&L, balance sheet pack', 'Automated', 'Reporting'],
  ['Hard close after management sign-off', 'Manual approval', 'CFO / Controller'],
].map(([name, type, owner], i) => ({ no: i + 1, name, type, owner }));

export const EXPORT_FORMATS = ['CSV', 'ISO 20022 XML', 'REST API'];
export const EXPORT_MODES = ['Real-time', 'Scheduled', 'Manual'];
export const EXPORT_SCHEDULES = ['Every 15 minutes', 'Every 30 minutes', 'Hourly', 'EOD'];
export const RETRY_INTERVALS = ['1 minute', '5 minutes', '10 minutes', '15 minutes'];
const SEED_BATCHES = [
  ['GLB-000932', 'ACB-009', 'ISO 20022 XML', 128, 'Pending', 0, null, ''],
  ['GLB-000931', 'ACB-009', 'ISO 20022 XML', 1240, 'Exported', 1, '2026-10-26T18:00:00', 'SAP-77120'],
  ['GLB-000930', 'ACB-007', 'CSV', 3, 'Failed', 3, '2026-10-26T17:30:00', ''],
  ['GLB-000929', 'ACB-010', 'ISO 20022 XML', 2210, 'Exported', 1, '2026-10-26T17:00:00', 'SAP-77119'],
  ['GLB-000928', 'ACB-002', 'REST API', 4380, 'Exported', 2, '2026-10-25T19:30:00', 'SAP-77101'],
  ['GLB-000927', 'ACB-001', 'ISO 20022 XML', 3940, 'Exported', 1, '2026-10-24T19:30:00', 'SAP-77088'],
  ['GLB-000926', 'ACB-011', 'CSV', 3132, 'Exported', 1, '2026-10-23T19:30:00', 'SAP-77061'],
].map(([id, bookId, format, postings, status, attempts, lastAttempt, glRef]) => ({ id, bookId, format, postings, status, attempts, lastAttempt, glRef, alerted: status === 'Failed' }));
const defaultExport = (b) => ({ format: b.id === 'ACB-007' || b.gaap === 'Local GAAP' ? 'CSV' : b.id === 'ACB-002' ? 'REST API' : 'ISO 20022 XML', mode: 'Scheduled', schedule: 'Every 30 minutes', maxRetries: 3, retryInterval: '5 minutes' });

/* ---------- seed: audit log ---------- */

let aseq = 900;
const audit = (e) => ({ id: `AUD-${++aseq}`, ip: Object.values(ROLES).find((r) => r.name === e.user)?.ip ?? '10.20.0.5', changes: [], ...e });
const SEED_AUDIT = [
  audit({ at: '2026-10-26T15:12:00Z', entity: 'Accounting Book', entityId: 'ACB-015', name: 'Deriv_USGAAP', action: 'Create', user: ADMIN, changes: [{ field: 'Status', before: '—', after: 'Pending approval' }] }),
  audit({ at: '2026-10-26T10:00:00Z', entity: 'Accounting Rule', entityId: 'BR000125', name: 'Realised P&L Rule', action: 'Create', user: ADMIN, changes: [{ field: 'Status', before: '—', after: 'Draft' }] }),
  audit({ at: '2026-10-24T16:30:00Z', entity: 'Accounting Rule', entityId: 'BR000124', name: 'Bond Amortisation Rule', action: 'Status change', user: ADMIN, changes: [{ field: 'Status', before: 'Draft', after: 'Pending approval' }] }),
  audit({ at: '2026-10-21T19:06:40Z', entity: 'Posting', entityId: 'SUP-0042', name: 'TR-90112 · MTM', action: 'Suppressed', user: 'System Process (API)', ip: '10.20.9.2', changes: [{ field: 'Reason', before: '—', after: msg('ACC-011', { mode: 'Closing Period' }) }] }),
  audit({ at: '2026-10-12T10:14:22Z', entity: 'Posting', entityId: 'PS0010455', name: 'TR-90112 · MTM', action: 'Reverse', user: SUP, changes: [{ field: 'Status', before: 'EXPORTED', after: 'REVERSED' }, { field: 'Reversal reason', before: '—', after: 'Wrong valuation curve used on 09/10; revalued.' }] }),
  audit({ at: '2026-10-03T16:20:00Z', entity: 'Period', entityId: 'ACB-009 · Sep-2026', name: 'Bond_OCI · Sep-2026', action: 'Status change', user: ROLES.fm.name, changes: [{ field: 'Status', before: 'OPEN', after: 'SOFT CLOSED' }] }),
  audit({ at: '2026-09-02T10:00:00Z', entity: 'Accounting Book', entityId: 'ACB-014', name: 'Bond_OCI_LocalGAAP', action: 'Status change', user: ADMIN, changes: [{ field: 'Status', before: 'Active', after: 'Suspended' }] }),
  audit({ at: '2026-06-16T17:10:00Z', entity: 'Accounting Rule', entityId: 'BR000123', name: 'MTM & Accrual Posting Rule', action: 'Approve', user: SUP, changes: [{ field: 'Status', before: 'Pending approval', after: 'Active' }] }),
  audit({ at: '2026-06-16T11:00:00Z', entity: 'Account', entityId: 'ACC00012393', name: 'Accrued Interest Payable - USD', action: 'Approve', user: SUP, changes: [{ field: 'Status', before: 'Pending approval', after: 'Active' }] }),
  audit({ at: '2026-05-19T09:30:00Z', entity: 'Accounting Book', entityId: 'ACB-009', name: 'Bond_OCI', action: 'Create', user: ADMIN, changes: [{ field: 'Classification', before: '—', after: 'AmortizedValue' }, { field: 'Financial Standard', before: '—', after: 'IFRS 9' }] }),
];

/* ---------- store ---------- */

let state = {
  role: 'administrator',
  books: SEED_BOOKS,
  events: SEED_EVENTS,
  rules: SEED_RULES,
  postings: seedPostings(),
  suspended: SEED_SUPPRESSED,
  manual: [],
  periods: {},
  checks: {},
  exportSettings: Object.fromEntries(SEED_BOOKS.map((b) => [b.id, defaultExport(b)])),
  batches: SEED_BATCHES,
  audit: SEED_AUDIT,
};
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useAccounting = () => useSyncExternalStore(subscribe, () => state);
export const getAccounting = () => state;

const log = (e) => set({ audit: [audit({ at: nowIso(), user: actor().name, ip: actor().ip, ...e }), ...state.audit] });
const activity = (action, extra = {}) => ({ id: `act${++aseq}`, action, by: actor().name, at: nowIso(), ...extra });
const ok = (extra = {}) => ({ ok: true, ...extra });
const fail = (error) => ({ ok: false, error });

/* ---------- books ---------- */

export const BOOK_FIELDS = { name: 'Name', org: 'Processing organisation', description: 'Description', classification: 'Classification', gaap: 'Accounting standard', currency: 'Functional currency', lotCost: 'Lot cost method', status: 'Status' };
const showField = (k, v) => v || '—';
const diffOf = (fields, before, after) =>
  Object.keys(fields)
    .filter((k) => k in after && JSON.stringify(before[k] ?? '') !== JSON.stringify(after[k] ?? ''))
    .map((k) => ({ field: fields[k], before: showField(k, before[k]), after: showField(k, after[k]) }));

export const findBook = (id) => state.books.find((b) => b.id === id);
export const bookName = (id) => findBook(id)?.name ?? id ?? '—';
export const bookPostings = (id) => state.postings.filter((p) => p.bookId === id);
export const bookHasPostings = (id) => state.postings.some((p) => p.bookId === id && p.status !== 'FAILED');
export const liveBooks = () => state.books.filter((b) => b.approval !== 'Rejected' && !(b.pending?.type === 'create'));
// Trading books linked to an accounting book: the trading book's own Accounting Book, plus extra links (FR-BK-05)
export const linkedTradingBooks = (bookId) => {
  const b = findBook(bookId);
  return allTradingBooks().filter((t) => t.ledgerBookId === bookId || b?.extraTradingBooks?.includes(t.id));
};
export const accountingBooksOf = (tradingBookId) => {
  const t = allTradingBooks().find((x) => x.id === tradingBookId);
  return state.books.filter((b) => b.id === t?.ledgerBookId || b.extraTradingBooks?.includes(tradingBookId));
};
export const bookMappingsFor = (bookId) => state.rules.flatMap((r) => r.bookMappings.filter((m) => m.bookId === bookId).map((m) => ({ ...m, rule: r })));

const NAME_RX = /^[A-Za-z0-9_]+$/;
export function validateBook(v, exceptId) {
  const e = {};
  if (!v.name?.trim()) e.name = msg('ACC-002', { field: 'Name' });
  else if (!NAME_RX.test(v.name.trim())) e.name = 'Use letters, digits and underscore only. Example: Bond_OCI.';
  else if (v.name.trim().length > 100) e.name = 'Use 100 characters or fewer.';
  else if (state.books.some((b) => b.id !== exceptId && b.approval !== 'Rejected' && b.name.toLowerCase() === v.name.trim().toLowerCase())) e.name = msg('ACC-001');
  if ((v.description ?? '').length > 255) e.description = 'Use 255 characters or fewer.';
  if (!v.classification) e.classification = msg('ACC-002', { field: 'Classification' });
  if (!v.gaap) e.gaap = msg('ACC-002', { field: 'Financial Standard' });
  if (!v.currency) e.currency = msg('ACC-002', { field: 'Functional Currency' });
  if (!v.status) e.status = msg('ACC-002', { field: 'Status' });
  // trading books picked on the New book page must fit the classification (FR-BK-07)
  if (v.tradingBooks?.length && v.classification) {
    const draft = { name: v.name || 'this book', classification: v.classification, gaap: v.gaap || 'its financial standard', status: 'Active' };
    const bad = allTradingBooks().filter((t) => v.tradingBooks.includes(t.id)).map((t) => eligibility(draft, t)).find(Boolean);
    if (bad) e.tradingBooks = bad;
  }
  return e;
}
const pickBook = (v) => ({ name: v.name.trim(), org: v.org, description: (v.description ?? '').trim(), classification: v.classification, gaap: v.gaap, currency: v.currency, lotCost: v.lotCost, status: v.status ?? 'Active' });
const nextBookId = () => `ACB-${String(1 + Math.max(0, ...state.books.map((b) => Number(b.id.slice(4)) || 0))).padStart(3, '0')}`;
const patchBook = (id, fn) => set({ books: state.books.map((b) => (b.id === id ? fn(b) : b)) });

export function createBook(values) {
  const id = nextBookId();
  const at = nowIso();
  const data = pickBook(values);
  // trading books picked on the New book page are linked from the start
  const extra = [...new Set(values.tradingBooks ?? [])];
  const names = allTradingBooks().filter((t) => extra.includes(t.id)).map((t) => t.name);
  set({ books: [{ id, ...data, pendingLinks: [], extraTradingBooks: extra, approval: 'Pending approval', pending: { type: 'create', by: actor().name, at }, createdBy: actor().name, createdAt: at, updatedAt: at, activity: [activity('Created and submitted for approval', names.length ? { note: `Linked trading books: ${names.join(', ')}` } : {})] }, ...state.books] });
  log({ entity: 'Accounting Book', entityId: id, name: data.name, action: 'Create', changes: [...diffOf(BOOK_FIELDS, {}, data), ...(names.length ? [{ field: 'Linked trading books', before: '—', after: names.join(', ') }] : [])] });
  return id;
}
// A change made elsewhere (e.g. a business rule attached in the Rules Engine) written to the book's activity and the audit log
export function noteBookChange(bookId, action, note, change) {
  const b = findBook(bookId);
  if (!b) return;
  patchBook(bookId, (x) => ({ ...x, activity: [activity(action, { note }), ...x.activity] }));
  log({ entity: 'Accounting Book', entityId: bookId, name: b.name, action: 'Update', changes: change ? [change] : [] });
}
// Live books hold the change until a second person approves it. Rejected new books are fixed and resubmitted.
export function updateBook(id, values) {
  const b = findBook(id);
  const data = pickBook(values);
  const changes = diffOf(BOOK_FIELDS, b, data);
  if (!changes.length) return fail('No changes to submit.');
  const override = b.classification !== data.classification && bookHasPostings(id);
  if (b.approval === 'Rejected' || b.pending?.type === 'create') {
    patchBook(id, (x) => ({ ...x, ...data, approval: 'Pending approval', pending: { type: 'create', by: actor().name, at: nowIso() }, updatedAt: nowIso(), activity: [activity('Edited and resubmitted for approval', { changes }), ...x.activity] }));
  } else {
    patchBook(id, (x) => ({ ...x, approval: 'Pending approval', pending: { type: 'edit', by: actor().name, at: nowIso(), values: data, changes, override }, activity: [activity(override ? 'Classification change submitted for supervisor override' : 'Edited and submitted for approval', { changes }), ...x.activity] }));
  }
  log({ entity: 'Accounting Book', entityId: id, name: b.name, action: 'Update', changes, note: override ? msg('ACC-003') : undefined });
  return ok({ override });
}
export function approveBook(id) {
  const b = findBook(id);
  if (b.pending?.by === actor().name) return fail(msg('ACC-010'));
  const p = b.pending;
  patchBook(id, (x) => ({ ...x, ...(p.type === 'edit' ? p.values : {}), approval: 'Approved', pending: null, updatedAt: nowIso(), activity: [activity(p.override ? 'Approved with supervisor override' : 'Approved'), ...x.activity] }));
  log({ entity: 'Accounting Book', entityId: id, name: b.name, action: 'Approve', changes: p.type === 'edit' ? p.changes : [{ field: 'Status', before: 'Pending approval', after: 'Approved' }], note: p.override ? 'Supervisor override (ACC-003)' : undefined });
  return ok();
}
export function rejectBook(id, reason) {
  const b = findBook(id);
  if (b.pending?.by === actor().name) return fail(msg('ACC-010'));
  patchBook(id, (x) => ({ ...x, approval: x.pending.type === 'create' ? 'Rejected' : 'Approved', pending: null, updatedAt: nowIso(), activity: [activity('Rejected', { note: reason }), ...x.activity] }));
  log({ entity: 'Accounting Book', entityId: id, name: b.name, action: 'Reject', changes: [{ field: 'Reason', before: '—', after: reason }] });
  return ok();
}
// Delete: blocked when postings exist (FR-BK-04 / ACC-004)
export function deleteBook(id) {
  const b = findBook(id);
  if (bookHasPostings(id)) return fail(msg('ACC-004'));
  set({ books: state.books.filter((x) => x.id !== id) });
  log({ entity: 'Accounting Book', entityId: id, name: b.name, action: 'Delete' });
  return ok();
}
// Closing, step 1: no open trades may remain in the linked trading books
export const openTradesFor = (id) => linkedTradingBooks(id).filter((t) => t.status === 'Active' && t.usage?.deals > 0);
export const CLOSE_REASONS = ['BUSINESS_DISCONTINUED', 'BOOK_MERGED', 'REGULATORY_CHANGE', 'MIGRATED', 'CREATED_IN_ERROR'];
export function closeBook(id, reasonCode) {
  const b = findBook(id);
  if (openTradesFor(id).length) return fail('Open trades remain in the linked trading books.');
  patchBook(id, (x) => ({ ...x, status: 'Closed', closeReason: reasonCode, updatedAt: nowIso(), activity: [activity('Closed', { changes: [{ field: 'Status', from: x.status, to: 'Closed' }], note: reasonCode }), ...x.activity] }));
  log({ entity: 'Accounting Book', entityId: id, name: b.name, action: 'Status change', changes: [{ field: 'Status', before: b.status, after: 'Closed' }, { field: 'Reason code', before: '—', after: reasonCode }] });
  return ok();
}

// FR-BK-07: a trade's product must be eligible for the book's classification before linking
const DEBT = ['Fixed Income', 'Money Market'];
export function eligibility(book, tradingBook) {
  if ((book.classification === 'AmortizedCost' || book.classification === 'AmortizedValue') && !DEBT.includes(tradingBook.productCategory))
    return `${tradingBook.productCategory} is not eligible for ${book.classification} under ${book.gaap}. Only debt instruments (bonds, loans, deposits) are measured at amortised cost or value.`;
  if (book.status !== 'Active') return `${book.name} is ${book.status}. Only Active books can be linked.`;
  return null;
}
export function linkTradingBook(bookId, tradingBookId) {
  const b = findBook(bookId);
  const t = allTradingBooks().find((x) => x.id === tradingBookId);
  const err = eligibility(b, t);
  if (err) return fail(err);
  if (linkedTradingBooks(bookId).some((x) => x.id === tradingBookId)) return fail(`${t.name} is already linked.`);
  patchBook(bookId, (x) => ({ ...x, extraTradingBooks: [...x.extraTradingBooks, tradingBookId], activity: [activity('Trading book linked', { note: t.name }), ...x.activity] }));
  log({ entity: 'Accounting Book', entityId: bookId, name: b.name, action: 'Update', changes: [{ field: 'Linked trading books', before: '—', after: t.name }] });
  return ok();
}
export function unlinkTradingBook(bookId, tradingBookId) {
  const b = findBook(bookId);
  const t = allTradingBooks().find((x) => x.id === tradingBookId);
  patchBook(bookId, (x) => ({ ...x, extraTradingBooks: x.extraTradingBooks.filter((y) => y !== tradingBookId), activity: [activity('Trading book unlinked', { note: t?.name }), ...x.activity] }));
  log({ entity: 'Accounting Book', entityId: bookId, name: b.name, action: 'Update', changes: [{ field: 'Linked trading books', before: t?.name ?? tradingBookId, after: '—' }] });
}

/* ---------- Accounting Books redo (21 Dec 2026): status, lot cost, link / unlink sent for approval ---------- */

export const LOT_COST_METHODS = ['FIFO', 'Weighted average', 'Specific lot'];
export const ACC_STANDARDS = () => [...new Set(['IFRS 9', 'IAS 39', ...gaaps()])];
// what each classification means: shown under it in the dropdown, and as Measurement on the book
export const CLASS_LOOK = {
  Trading: { measurement: 'Fair value through profit or loss', hint: 'Fair value through profit or loss. Held to trade. Revalued every day. All gains and losses go to profit or loss.' },
  FairValue: { measurement: 'Fair value through profit or loss (designated)', hint: 'Fair value through profit or loss, by choice. Revalued every day. Gains and losses go to profit or loss.' },
  AmortizedValue: { measurement: 'Fair value through OCI', hint: 'Fair value through OCI. Held to collect and sell. Gains wait in OCI until the deal is sold.' },
  AmortizedCost: { measurement: 'Amortized cost', hint: 'Held to collect. Earns interest at the effective rate. Fair value is disclosed, never posted.' },
};
// Active ⇄ Suspended (no new postings while suspended)
export function setBookStatus(id, status) {
  const b = findBook(id);
  patchBook(id, (x) => ({ ...x, status, updatedAt: nowIso(), activity: [activity(status === 'Suspended' ? 'Suspended' : 'Made active again', { changes: [{ field: 'Status', from: x.status, to: status }] }), ...x.activity] }));
  log({ entity: 'Accounting Book', entityId: id, name: b.name, action: 'Status change', changes: [{ field: 'Status', before: b.status, after: status }] });
}
// a link or an unlink waits for approval; the trading book keeps posting as before until it is approved
export const pendingLinkOf = (bookId, tradingBookId) => findBook(bookId)?.pendingLinks?.find((l) => l.tradingBookId === tradingBookId) ?? null;
export function requestLink(bookId, tradingBookId, type, reason = '') {
  const b = findBook(bookId);
  const t = allTradingBooks().find((x) => x.id === tradingBookId);
  if (!b || !t) return fail('Not found.');
  if (pendingLinkOf(bookId, tradingBookId)) return fail(`A change to ${t.name} is already waiting for approval.`);
  const req = { tradingBookId, type, reason, by: actor().name, at: nowIso() };
  patchBook(bookId, (x) => ({ ...x, pendingLinks: [...(x.pendingLinks ?? []), req], activity: [activity(type === 'link' ? 'Link sent for approval' : 'Unlink sent for approval', { note: reason ? `${t.name}: ${reason}` : t.name }), ...x.activity] }));
  log({ entity: 'Accounting Book', entityId: bookId, name: b.name, action: 'Update', changes: [{ field: type === 'link' ? 'Link trading book (pending approval)' : 'Unlink trading book (pending approval)', before: '—', after: t.name }] });
  return ok();
}

/* ---------- events ---------- */

export const EVENT_FIELDS = { eventType: 'Event Type', product: 'Product', description: 'Description', retroactivity: 'Retroactivity', bookingMethod: 'Booking Method', category: 'Event Category', property: 'Event Property', triggers: 'Trigger Events', fee: 'Fee Event' };
export const findEvent = (id) => state.events.find((e) => e.id === id);
export const eventLabel = (e) => (e ? `${e.eventType} (${e.product === ALL ? 'All' : e.product})` : '—');
export const retroText = (e) => (e.retroactivity === 'DATE:MM/DD/YYYY' && e.retroDate ? `DATE:${e.retroDate}` : e.retroactivity);
// The event config a rule line's event type resolves to for a product: product-specific beats ALL
export const eventFor = (type, product) => state.events.find((e) => e.eventType === type && e.product === product && e.status === 'Active') ?? state.events.find((e) => e.eventType === type && e.product === ALL && e.status === 'Active');
export const isInventory = (type) => state.events.some((e) => e.eventType === type && e.category === 'INVENTORY');
export const rulesUsingEvent = (e) => state.rules.filter((r) => r.lines.some((l) => l.event === e.eventType) && (e.product === ALL || r.bookMappings.some((m) => m.product === e.product || m.product === ALL)));

export function validateEvent(v, exceptId) {
  const e = {};
  if (!v.eventType) e.eventType = msg('ACC-002', { field: 'Event Type' });
  if (!v.product) e.product = msg('ACC-002', { field: 'Product' });
  if ((v.description ?? '').length > 255) e.description = 'Use 255 characters or fewer.';
  if (!v.retroactivity) e.retroactivity = msg('ACC-002', { field: 'Retroactivity' });
  else if (v.retroactivity === 'DATE:MM/DD/YYYY' && !/^\d{2}\/\d{2}\/\d{4}$/.test(v.retroDate ?? '')) e.retroDate = 'Enter the cut-over date as MM/DD/YYYY.';
  if (!v.category) e.category = msg('ACC-002', { field: 'Event Category' });
  if (!v.bookingMethod) e.bookingMethod = v.category === 'INVENTORY' ? 'Booking Method is mandatory for INVENTORY events.' : msg('ACC-002', { field: 'Booking Method' });
  else if (v.category === 'INVENTORY' && v.bookingMethod === 'N/A') e.bookingMethod = 'INVENTORY events need Incremental or Reversal.';
  if (!v.property) e.property = msg('ACC-002', { field: 'Event Property' });
  if (!v.triggers?.length) e.triggers = msg('ACC-002', { field: 'Trigger Events' });
  else if (v.category === 'INVENTORY' && !v.triggers.some((t) => VALUATION_TRIGGERS.includes(t))) e.triggers = msg('ACC-006');
  if (v.fee && !ACCOUNTING_FEES.some((f) => f.toLowerCase() === String(v.eventType).toLowerCase())) e.fee = `The event name must equal a fee name with Accounting ticked (${ACCOUNTING_FEES.join(', ')}).`;
  if (v.eventType && v.product && v.triggers?.length && state.events.some((x) => x.id !== exceptId && x.approval !== 'Rejected' && x.eventType === v.eventType && x.product === v.product && x.triggers.some((t) => v.triggers.includes(t))))
    e.eventType = `${v.eventType} for ${v.product === ALL ? 'All' : v.product} with this trigger already exists.`;
  return e;
}
const pickEvent = (v) => ({ eventType: v.eventType, product: v.product, description: (v.description ?? '').trim(), retroactivity: v.retroactivity, retroDate: v.retroactivity === 'DATE:MM/DD/YYYY' ? v.retroDate : '', bookingMethod: v.bookingMethod, category: v.category, property: v.property, triggers: v.triggers, fee: Boolean(v.fee) });
const showEv = (k, v) => (Array.isArray(v) ? v.join(', ') || '—' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v || '—');
const diffEvent = (before, after) => Object.keys(EVENT_FIELDS).filter((k) => JSON.stringify(before[k] ?? '') !== JSON.stringify(after[k] ?? '')).map((k) => ({ field: EVENT_FIELDS[k], before: showEv(k, before[k]), after: showEv(k, after[k]) }));
const patchEvent = (id, fn) => set({ events: state.events.map((e) => (e.id === id ? fn(e) : e)) });
const nextEventId = () => `EV${String(1 + Math.max(100, ...state.events.map((e) => Number(e.id.slice(2)) || 0))).padStart(4, '0')}`;

export function createEvent(values) {
  const id = nextEventId();
  const data = pickEvent(values);
  const at = nowIso();
  set({ events: [{ id, ...data, status: 'Active', approval: 'Pending approval', pending: { type: 'create', by: actor().name, at }, createdBy: actor().name, createdAt: at, updatedAt: at, activity: [activity('Created and submitted for approval')] }, ...state.events] });
  log({ entity: 'Accounting Event', entityId: id, name: eventLabel(data), action: 'Create', changes: diffEvent({}, data) });
  return id;
}
export function updateEvent(id, values) {
  const ev = findEvent(id);
  const data = pickEvent(values);
  const changes = diffEvent(ev, data);
  if (!changes.length) return fail('No changes to submit.');
  if (ev.approval === 'Rejected' || ev.pending?.type === 'create') patchEvent(id, (x) => ({ ...x, ...data, approval: 'Pending approval', pending: { type: 'create', by: actor().name, at: nowIso() }, activity: [activity('Edited and resubmitted for approval', { changes }), ...x.activity] }));
  else patchEvent(id, (x) => ({ ...x, approval: 'Pending approval', pending: { type: 'edit', by: actor().name, at: nowIso(), values: data, changes }, activity: [activity('Edited and submitted for approval', { changes }), ...x.activity] }));
  log({ entity: 'Accounting Event', entityId: id, name: eventLabel(ev), action: 'Update', changes });
  return ok();
}
export function approveEvent(id) {
  const ev = findEvent(id);
  if (ev.pending?.by === actor().name) return fail(msg('ACC-010'));
  const p = ev.pending;
  patchEvent(id, (x) => ({ ...x, ...(p.type === 'edit' ? p.values : {}), approval: 'Approved', pending: null, updatedAt: nowIso(), activity: [activity('Approved'), ...x.activity] }));
  log({ entity: 'Accounting Event', entityId: id, name: eventLabel(ev), action: 'Approve', changes: p.type === 'edit' ? p.changes : [{ field: 'Status', before: 'Pending approval', after: 'Approved' }] });
  return ok();
}
export function rejectEvent(id, reason) {
  const ev = findEvent(id);
  if (ev.pending?.by === actor().name) return fail(msg('ACC-010'));
  patchEvent(id, (x) => ({ ...x, approval: x.pending.type === 'create' ? 'Rejected' : 'Approved', pending: null, activity: [activity('Rejected', { note: reason }), ...x.activity] }));
  log({ entity: 'Accounting Event', entityId: id, name: eventLabel(ev), action: 'Reject', changes: [{ field: 'Reason', before: '—', after: reason }] });
  return ok();
}
export const eventHasPostings = (e) => state.postings.some((p) => p.eventType === e.eventType && (e.product === ALL || p.product === e.product));
// Blocked when postings exist: the event is deactivated instead
export function deleteEvent(id) {
  const ev = findEvent(id);
  if (eventHasPostings(ev)) return fail(msg('ACC-004'));
  set({ events: state.events.filter((x) => x.id !== id) });
  log({ entity: 'Accounting Event', entityId: id, name: eventLabel(ev), action: 'Delete' });
  return ok();
}
export function setEventStatus(id, status) {
  const ev = findEvent(id);
  patchEvent(id, (x) => ({ ...x, status, updatedAt: nowIso(), activity: [activity(status === 'Active' ? 'Activated' : 'Deactivated', { changes: [{ field: 'Status', from: x.status, to: status }] }), ...x.activity] }));
  log({ entity: 'Accounting Event', entityId: id, name: eventLabel(ev), action: 'Status change', changes: [{ field: 'Status', before: ev.status, after: status }] });
}

/* ---------- rules ---------- */

export const findRule = (id) => state.rules.find((r) => r.id === id);
export const ruleEvents = (r) => [...new Set(r.lines.map((l) => l.event))];
export const ruleHasPostings = (id) => state.postings.some((p) => p.ruleId === id);
export const holidayText = (code) => ({ GBLON: 'London Holiday Calendar', USNYC: 'New York Calendar', NGLAG: 'Lagos Holiday Calendar', DEFRA: 'Frankfurt Calendar', FRPAR: 'Paris Calendar', SGSIN: 'Singapore Calendar' })[code] ?? code ?? '—';

export function validateRuleDefinition(v, exceptId) {
  const e = {};
  if (!v.name?.trim()) e.name = msg('ACC-002', { field: 'Rule Name' });
  else if (v.name.trim().length > 100) e.name = 'Use 100 characters or fewer.';
  else if (state.rules.some((r) => r.id !== exceptId && r.name.toLowerCase() === v.name.trim().toLowerCase())) e.name = msg('ACC-001');
  if (!v.processingOrg) e.processingOrg = msg('ACC-002', { field: 'Processing Organisation' });
  if (!v.currency) e.currency = msg('ACC-002', { field: 'Currency' });
  if (!v.holiday) e.holiday = msg('ACC-002', { field: 'Holiday' });
  if (!v.reversalRule) e.reversalRule = msg('ACC-002', { field: 'Reversal Rule' });
  if (v.reversalRule === 'End of Adjustment Period') {
    const n = Number(v.adjustDays);
    if (!Number.isInteger(n) || n < 1 || n > 31) e.adjustDays = 'Enter a whole number from 1 to 31.';
  }
  return e;
}
// A posting line: one debit and one credit account, different, active and currency-compatible (FR-RL-01, FR-RL-04)
export function validateLine(l, rule) {
  const e = {};
  if (!l.event) e.event = msg('ACC-002', { field: 'Event' });
  if (!l.polarity) e.polarity = msg('ACC-002', { field: 'Polarity' });
  if (!l.debitAccount) e.debitAccount = msg('ACC-002', { field: 'Debit account' });
  if (!l.creditAccount) e.creditAccount = msg('ACC-002', { field: 'Credit account' });
  if (l.debitAccount && l.debitAccount === l.creditAccount) e.creditAccount = msg('ACC-007');
  const allowed = (id) => accountsFor(null, rule?.currency).some((a) => a.id === id);
  if (l.debitAccount && !allowed(l.debitAccount)) e.debitAccount = 'The account must be active and match the rule currency.';
  if (l.creditAccount && !allowed(l.creditAccount)) e.creditAccount = 'The account must be active and match the rule currency.';
  return e;
}
// INVENTORY events must be mapped for both + and − (FR-RL-03)
export const missingPolarity = (lines) =>
  [...new Set(lines.map((l) => l.event))].filter((ev) => isInventory(ev)).flatMap((ev) => ['+', '−'].filter((p) => !lines.some((l) => l.event === ev && l.polarity === p)).map((p) => ({ event: ev, polarity: p })));
export function validateMapping(m, rule) {
  const e = {};
  if (!m.bookId) e.bookId = msg('ACC-002', { field: 'Accounting Book' });
  if (!m.product) e.product = msg('ACC-002', { field: 'Product Type' });
  const n = Number(m.priority);
  if (m.priority === '' || !Number.isInteger(n) || n < 1 || n > 99) e.priority = 'Enter a whole number from 1 to 99.';
  if (!m.name?.trim()) e.name = msg('ACC-002', { field: 'Book Mapping Name' });
  else if (state.rules.some((r) => r.bookMappings.some((x) => x.id !== m.id && x.name.toLowerCase() === m.name.trim().toLowerCase())) || rule.bookMappings.some((x) => x.id !== m.id && x.name.toLowerCase() === m.name.trim().toLowerCase())) e.name = msg('ACC-001');
  // identical book + product + SDF + event is rejected (FR-RL-05)
  if (m.bookId && m.product) {
    const evs = ruleEvents(rule);
    const clash = state.rules.find((r) => r.id !== rule.id && r.status !== 'Archived' && r.bookMappings.some((x) => x.bookId === m.bookId && x.product === m.product && (x.sdf ?? '') === (m.sdf ?? '')) && ruleEvents(r).some((ev) => evs.includes(ev)));
    if (clash) e.bookId = `${clash.id} ${clash.name} already maps ${bookName(m.bookId)} + ${m.product}${m.sdf ? ` + ${m.sdf}` : ''} for ${ruleEvents(clash).filter((ev) => evs.includes(ev)).join(', ')}.`;
  }
  return e;
}
const nextRuleId = () => `BR${String(1 + Math.max(0, ...state.rules.map((r) => Number(r.id.slice(2)) || 0))).padStart(6, '0')}`;
const patchRule = (id, fn) => set({ rules: state.rules.map((r) => (r.id === id ? fn(r) : r)) });
// Editing an approved rule puts it back to Draft; its approved version keeps firing until the change is approved
const toDraft = (r) => (r.status === 'Active' || r.status === 'Rejected' || r.status === 'Pending approval' ? 'Draft' : r.status);

// Step 1 → rule ID BR000123
export function saveRuleDefinition(values, id) {
  const data = { name: values.name.trim(), processingOrg: values.processingOrg, currency: values.currency, holiday: values.holiday, reversalRule: values.reversalRule, adjustDays: values.reversalRule === 'End of Adjustment Period' ? String(values.adjustDays) : '' };
  if (!id) {
    const rid = nextRuleId();
    const at = nowIso();
    set({ rules: [{ id: rid, ...data, lines: [], bookMappings: [], status: 'Draft', step: 1, liveVersion: false, createdBy: actor().name, createdAt: at, updatedAt: at, approvedBy: null, activity: [activity('Rule definition saved')] }, ...state.rules] });
    log({ entity: 'Accounting Rule', entityId: rid, name: data.name, action: 'Create', changes: [{ field: 'Status', before: '—', after: 'Draft' }] });
    return rid;
  }
  const r = findRule(id);
  const changes = [['name', 'Rule Name'], ['processingOrg', 'Processing Organisation'], ['currency', 'Currency'], ['holiday', 'Holiday'], ['reversalRule', 'Reversal Rule'], ['adjustDays', 'Adjust Days']]
    .filter(([k]) => (r[k] ?? '') !== (data[k] ?? ''))
    .map(([k, f]) => ({ field: f, before: k === 'processingOrg' ? orgName(r[k]) : r[k] || '—', after: k === 'processingOrg' ? orgName(data[k]) : data[k] || '—' }));
  if (changes.length) {
    patchRule(id, (x) => ({ ...x, ...data, status: toDraft(x), updatedAt: nowIso(), activity: [activity('Rule definition saved', { changes }), ...x.activity] }));
    log({ entity: 'Accounting Rule', entityId: id, name: data.name, action: 'Update', changes });
  }
  return id;
}
// Step 2 → posting lines. `oneAtATime` (adding or recycling a single line) leaves the both-polarities and at-least-one checks to submit.
export function saveRuleLines(id, lines, { oneAtATime = false } = {}) {
  const r = findRule(id);
  if (!lines.length && !oneAtATime) return fail('Add at least one posting line.');
  const bad = lines.find((l) => l.debitAccount === l.creditAccount);
  if (bad) return fail(msg('ACC-007'));
  const missing = missingPolarity(lines);
  if (missing.length && !oneAtATime) return fail(`INVENTORY events must be mapped for both + and − polarity. Missing: ${missing.map((m) => `${m.event} ${m.polarity}`).join(', ')}.`);
  patchRule(id, (x) => ({ ...x, lines, step: Math.max(x.step, 2), status: toDraft(x), updatedAt: nowIso(), activity: [activity('Rule mapping saved', { note: `${lines.length} posting line${lines.length === 1 ? '' : 's'}` }), ...x.activity] }));
  log({ entity: 'Book Mapping', entityId: id, name: `${r.name} · Rule Mapping`, action: 'Update', changes: [{ field: 'Posting lines', before: String(r.lines.length), after: String(lines.length) }] });
  return ok();
}
// Step 3 → book mappings; the rule becomes usable once approved
export function saveBookMappings(id, mappings) {
  const r = findRule(id);
  patchRule(id, (x) => ({ ...x, bookMappings: mappings, step: 3, status: toDraft(x), updatedAt: nowIso(), activity: [activity('Book mapping saved', { note: `${mappings.length} book mapping${mappings.length === 1 ? '' : 's'}` }), ...x.activity] }));
  log({ entity: 'Book Mapping', entityId: id, name: `${r.name} · Book Mapping`, action: 'Update', changes: [{ field: 'Book mappings', before: String(r.bookMappings.length), after: String(mappings.length) }] });
  return ok();
}
export const ruleReady = (r) => r.lines.length > 0 && r.bookMappings.length > 0 && missingPolarity(r.lines).length === 0;
export function submitRule(id) {
  const r = findRule(id);
  if (!ruleReady(r)) return fail('Complete all three steps before submitting: posting lines for both polarities and at least one book mapping.');
  patchRule(id, (x) => ({ ...x, status: 'Pending approval', submittedBy: actor().name, updatedAt: nowIso(), activity: [activity('Submitted for approval'), ...x.activity] }));
  log({ entity: 'Accounting Rule', entityId: id, name: r.name, action: 'Status change', changes: [{ field: 'Status', before: r.status, after: 'Pending approval' }] });
  return ok();
}
// The user who creates a rule cannot activate it (FR-RL-06)
export function approveRule(id) {
  const r = findRule(id);
  if (r.createdBy === actor().name || r.submittedBy === actor().name) return fail(msg('ACC-010'));
  patchRule(id, (x) => ({ ...x, status: 'Active', liveVersion: true, approvedBy: actor().name, updatedAt: nowIso(), activity: [activity('Approved and activated'), ...x.activity] }));
  log({ entity: 'Accounting Rule', entityId: id, name: r.name, action: 'Approve', changes: [{ field: 'Status', before: 'Pending approval', after: 'Active' }] });
  return ok();
}
export function rejectRule(id, reason) {
  const r = findRule(id);
  if (r.createdBy === actor().name || r.submittedBy === actor().name) return fail(msg('ACC-010'));
  patchRule(id, (x) => ({ ...x, status: 'Rejected', updatedAt: nowIso(), activity: [activity('Rejected', { note: reason }), ...x.activity] }));
  log({ entity: 'Accounting Rule', entityId: id, name: r.name, action: 'Reject', changes: [{ field: 'Reason', before: '—', after: reason }] });
  return ok();
}
export function archiveRule(id) {
  const r = findRule(id);
  patchRule(id, (x) => ({ ...x, status: 'Archived', liveVersion: false, updatedAt: nowIso(), activity: [activity('Archived'), ...x.activity] }));
  log({ entity: 'Accounting Rule', entityId: id, name: r.name, action: 'Status change', changes: [{ field: 'Status', before: r.status, after: 'Archived' }] });
}
// A rule used by postings cannot be deleted; archive it (FR-RL-07)
export function deleteRule(id) {
  const r = findRule(id);
  if (ruleHasPostings(id)) return fail('This rule is used by postings and cannot be deleted. Archive it instead.');
  set({ rules: state.rules.filter((x) => x.id !== id) });
  log({ entity: 'Accounting Rule', entityId: id, name: r.name, action: 'Delete' });
  return ok();
}

/* ---------- postings ---------- */

export const findPosting = (id) => state.postings.find((p) => p.id === id);
const bookable = (p) => p.status !== 'FAILED' && p.status !== 'PENDING';
// Balance in the account's currency: debits minus credits of live postings (reversals net their originals)
export function accountBalance(accountId) {
  return state.postings.filter(bookable).reduce((n, p) => n + (p.debitAccount === accountId ? p.amount : 0) - (p.creditAccount === accountId ? p.amount : 0), 0);
}
export const accountPostings = (accountId) => state.postings.filter((p) => p.debitAccount === accountId || p.creditAccount === accountId);
export const suspenseBalances = () =>
  accountsStore
    .getAll()
    .filter((a) => accountingType(a) === 'SUSPENSE')
    .map((a) => ({ account: a, balance: accountBalance(a.id) }))
    .filter((x) => Math.abs(x.balance) > 0.005);
// Debits = credits per book per day (DOUBLE ENTRY): every posting is one balanced pair
export const totals = (list) => list.filter(bookable).reduce((n, p) => n + (p.baseAmount ?? 0), 0);

// The runtime trace (A to H) of a posting: done, failed, skipped or waiting
export function traceOf(p) {
  const failAt = p.error?.step;
  const order = RUNTIME_STEPS.map((s) => s.key);
  const failIdx = failAt ? order.indexOf(failAt) : -1;
  const book = findBook(p.bookId);
  const rule = findRule(p.ruleId);
  const notes = {
    A: `${p.tradeId} · ${p.eventType}${p.kind === 'REVERSAL' ? ' reversal' : ''} · ${p.prompt === 'REAL_TIME' ? 'real time' : 'EOD batch'}`,
    B: `${book?.name ?? p.bookId}${book ? ` · ${book.gaap} · ${book.classification}` : ''}`,
    C: p.manualRef ? 'Manual posting · no rule' : `${rule?.id ?? p.ruleId} ${rule?.name ?? ''} · ${p.polarity ?? '+'} polarity`,
    D: p.manualRef ? 'Not applied to manual postings' : `Allowed by ${eventFor(p.eventType, p.product)?.retroactivity ?? 'retroactivity'}`,
    E: p.fxRate && p.currency !== book?.currency ? `${money(p.amount)} ${p.currency} × ${p.fxRate} = ${money(p.baseAmount)} ${book?.currency}` : `${money(p.amount)} ${p.currency}`,
    F: 'Accounts active · amount non-zero · debit = credit · period OPEN',
    G: p.kind === 'REVERSAL' ? `Mirror of ${p.reversalOfId}` : 'POSTED',
    H: p.glExportRef ? `Confirmed · ${p.glExportRef}` : p.status === 'POSTED' ? 'Queued for the next export' : '—',
  };
  return RUNTIME_STEPS.map((s, i) => {
    let st = 'done';
    if (failIdx >= 0) st = i < failIdx ? 'done' : i === failIdx ? 'failed' : 'skipped';
    else if (p.status === 'PENDING') st = i <= 5 ? 'done' : i === 6 ? 'waiting' : 'skipped';
    else if (s.key === 'H' && !p.glExportRef) st = p.status === 'REVERSED' ? 'done' : 'waiting';
    return { ...s, state: st, note: i === failIdx ? p.error.text : notes[s.key] };
  });
}

// Period of a date for a book, and its status
export const periodKey = (iso) => iso.slice(0, 7);
export const periodLabel = (key) => `${MONTHS[Number(key.slice(5, 7)) - 1]}-${key.slice(0, 4)}`;
export const periodStatus = (bookId, key) => state.periods[`${bookId}|${key}`]?.status ?? seedPeriodStatus(key);
export const periodClosed = (bookId, key) => {
  const p = state.periods[`${bookId}|${key}`];
  return p ? p.closed : seedClosed(key);
};

// Reversal: reason mandatory, supervisor approval, mirror posting, original REVERSED (SCR-07)
export function requestReversal(id, reason) {
  const p = findPosting(id);
  if (!reason?.trim()) return fail('Enter a reason for the reversal.');
  if (p.status !== 'POSTED' && p.status !== 'EXPORTED') return fail('Only POSTED postings can be reversed.');
  set({ postings: state.postings.map((x) => (x.id === id ? { ...x, pendingReversal: { by: actor().name, at: nowIso(), reason: reason.trim() } } : x)) });
  log({ entity: 'Posting', entityId: id, name: `${p.tradeId} · ${p.eventType}`, action: 'Reverse requested', changes: [{ field: 'Reversal reason', before: '—', after: reason.trim() }] });
  return ok();
}
export function approveReversal(id) {
  const p = findPosting(id);
  if (p.pendingReversal.by === actor().name) return fail(msg('ACC-010'));
  const period = periodKey(TODAY);
  if (periodStatus(p.bookId, period) === 'HARD CLOSED') return fail(msg('ACC-008', { p: periodLabel(period) }));
  const mirror = posting({ ...p, id: undefined, kind: 'REVERSAL', debitAccount: p.creditAccount, creditAccount: p.debitAccount, reversalOfId: p.id, reversalReason: p.pendingReversal.reason, bookingDate: TODAY, effectiveDate: TODAY, entryDate: nowIso(), status: 'POSTED', glExportRef: '', pendingReversal: null, manualBy: p.pendingReversal.by, approvedBy: actor().name });
  mirror.id = nextPostingId();
  set({ postings: [mirror, ...state.postings.map((x) => (x.id === id ? { ...x, status: 'REVERSED', pendingReversal: null } : x))] });
  log({ entity: 'Posting', entityId: id, name: `${p.tradeId} · ${p.eventType}`, action: 'Reverse', changes: [{ field: 'Status', before: p.status, after: 'REVERSED' }, { field: 'Mirror posting', before: '—', after: mirror.id }] });
  return ok({ mirror: mirror.id });
}
export function rejectReversal(id, reason) {
  const p = findPosting(id);
  if (p.pendingReversal.by === actor().name) return fail(msg('ACC-010'));
  set({ postings: state.postings.map((x) => (x.id === id ? { ...x, pendingReversal: null } : x)) });
  log({ entity: 'Posting', entityId: id, name: `${p.tradeId} · ${p.eventType}`, action: 'Reverse rejected', changes: [{ field: 'Reason', before: '—', after: reason }] });
  return ok();
}

// Manual posting: balanced debit/credit lines, reason, maker-checker approval (SCR-07, item 4)
let mseq = 20;
export function validateManual(v) {
  const e = {};
  if (!v.bookId) e.bookId = msg('ACC-002', { field: 'Accounting Book' });
  if (!v.effectiveDate) e.effectiveDate = msg('ACC-002', { field: 'Effective Date' });
  if (!v.currency) e.currency = msg('ACC-002', { field: 'Currency' });
  if (!v.reason?.trim()) e.reason = msg('ACC-002', { field: 'Reason' });
  const book = findBook(v.bookId);
  if (book && book.status !== 'Active') e.bookId = `${book.name} is ${book.status}. It rejects new postings.`;
  if (v.bookId && v.effectiveDate) {
    const st = periodStatus(v.bookId, periodKey(v.effectiveDate));
    if (st === 'HARD CLOSED') e.effectiveDate = msg('ACC-008', { p: periodLabel(periodKey(v.effectiveDate)) });
    else if (st === 'SOFT CLOSED' && !v.overrideReason?.trim()) e.overrideReason = `${periodLabel(periodKey(v.effectiveDate))} is SOFT CLOSED. An administrator override reason is needed to post.`;
  }
  e.lines = v.lines.map((l) => {
    const le = {};
    if (!l.debitAccount) le.debitAccount = 'Choose the account to debit.';
    if (!l.creditAccount) le.creditAccount = 'Choose the account to credit.';
    if (l.debitAccount && l.debitAccount === l.creditAccount) le.creditAccount = msg('ACC-007');
    [l.debitAccount, l.creditAccount].forEach((id, k) => {
      const a = findAccount(id);
      if (a && accountingType(a) === 'CLOSING') le[k ? 'creditAccount' : 'debitAccount'] = 'CLOSING accounts take no manual postings.';
      else if (a && !accountActive(a)) le[k ? 'creditAccount' : 'debitAccount'] = 'The account must be active.';
    });
    if (!(Number(l.amount) > 0)) le.amount = 'Enter an amount above zero.';
    return le;
  });
  if (e.lines.every((le) => !Object.keys(le).length)) delete e.lines;
  return e;
}
export function createManualPosting(v) {
  const ref = `MP-${String(++mseq).padStart(4, '0')}`;
  const book = findBook(v.bookId);
  const rows = v.lines.map((l) => {
    const p = posting({ tradeId: ref, bookId: v.bookId, product: '—', eventType: 'Manual', ruleId: null, polarity: '+', debitAccount: l.debitAccount, creditAccount: l.creditAccount, currency: v.currency, amount: Number(l.amount), baseAmount: v.currency === book?.currency ? Number(l.amount) : null, fxRate: v.currency === book?.currency ? 1 : null, effectiveDate: v.effectiveDate, bookingDate: TODAY, prompt: 'REAL_TIME', status: 'PENDING', manualRef: ref, manualBy: actor().name, reason: v.reason.trim(), overrideReason: v.overrideReason?.trim() || '', entryDate: nowIso() });
    return p;
  });
  set({ postings: [...rows, ...state.postings] });
  log({ entity: 'Posting', entityId: ref, name: `Manual posting · ${rows.length} line${rows.length === 1 ? '' : 's'}`, action: 'Create', changes: [{ field: 'Amount', before: '—', after: `${money(rows.reduce((n, p) => n + p.amount, 0))} ${v.currency}` }, { field: 'Reason', before: '—', after: v.reason.trim() }] });
  return ref;
}
export const manualRefs = () => [...new Set(state.postings.filter((p) => p.manualRef && p.status === 'PENDING').map((p) => p.manualRef))];
export function approveManual(ref) {
  const rows = state.postings.filter((p) => p.manualRef === ref);
  if (rows[0].manualBy === actor().name) return fail(msg('ACC-010'));
  set({ postings: state.postings.map((p) => (p.manualRef === ref ? { ...p, status: 'POSTED', approvedBy: actor().name } : p)) });
  log({ entity: 'Posting', entityId: ref, name: 'Manual posting', action: 'Approve', changes: [{ field: 'Status', before: 'PENDING', after: 'POSTED' }] });
  return ok();
}
export function rejectManual(ref, reason) {
  const rows = state.postings.filter((p) => p.manualRef === ref);
  if (rows[0].manualBy === actor().name) return fail(msg('ACC-010'));
  set({ postings: state.postings.map((p) => (p.manualRef === ref ? { ...p, status: 'FAILED', error: { step: 'F', code: 'REJECTED', text: `Rejected by ${actor().name}: ${reason}` } } : p)) });
  log({ entity: 'Posting', entityId: ref, name: 'Manual posting', action: 'Reject', changes: [{ field: 'Reason', before: '—', after: reason }] });
  return ok();
}

/* ---------- periods (SCR-06) ---------- */

const pkey = (bookId, key) => `${bookId}|${key}`;
const patchPeriod = (bookId, key, patch) => set({ periods: { ...state.periods, [pkey(bookId, key)]: { status: periodStatus(bookId, key), closed: periodClosed(bookId, key), ...state.periods[pkey(bookId, key)], ...patch } } });
const isPast = (key) => key < CURRENT_PERIOD;
const ranEod = (key) => key <= CURRENT_PERIOD;

// The 10-step checklist for one period: automated steps tick themselves, manual steps need a user
export function checklistOf(bookId, period) {
  const key = period.key;
  const status = periodStatus(bookId, key);
  const closedish = status !== 'OPEN';
  const confirm = state.checks[pkey(bookId, key)] ?? (isPast(key) ? { by: ROLES.operator.name, at: `${key}-28T18:00:00` } : null);
  const suspense = key === CURRENT_PERIOD ? suspenseBalances() : [];
  const batches = state.batches.filter((b) => b.bookId === bookId && (b.status === 'Pending' || b.status === 'Failed'));
  const exportDone = isPast(key) || (key === CURRENT_PERIOD && batches.length === 0 && !state.postings.some((p) => p.bookId === bookId && p.status === 'POSTED'));
  return CHECKLIST.map((c) => {
    let done = false;
    let note = '';
    if (c.no <= 3) done = ranEod(key);
    if (c.no === 3 && !['IFRS 9'].includes(findBook(bookId)?.gaap)) note = 'Runs for IFRS 9 books; recorded as complete';
    if (c.no === 4) {
      done = Boolean(confirm) && !suspense.length;
      note = suspense.length ? `${suspense.map((s) => `${s.account.name} ${money(s.balance)}`).join(' · ')} not zero` : confirm ? `Confirmed by ${confirm.by}` : '';
    }
    if (c.no === 5) done = ranEod(key);
    if (c.no === 6) {
      done = exportDone || closedish;
      if (!done && batches.some((b) => b.status === 'Failed')) note = 'A failed GL export batch needs a retry';
      else if (!done) note = 'Postings still waiting for export';
    }
    if (c.no === 7) {
      done = period.last ? closedish : ranEod(key);
      if (!period.last) note = 'Year-end only · not needed this period';
    }
    if (c.no === 8) done = closedish;
    if (c.no === 9) done = closedish;
    if (c.no === 10) done = status === 'HARD CLOSED';
    return { ...c, done, note };
  });
}
export const canSoftCloseNow = (list) => list.slice(0, 7).every((c) => c.done);
export function confirmSuspense(bookId, key) {
  if (suspenseBalances().length && key === CURRENT_PERIOD) return fail('SUSPENSE accounts are not zero. Clear them with a manual posting first.');
  set({ checks: { ...state.checks, [pkey(bookId, key)]: { by: actor().name, at: nowIso() } } });
  log({ entity: 'Period', entityId: `${bookId} · ${periodLabel(key)}`, name: `${bookName(bookId)} · ${periodLabel(key)}`, action: 'Checklist', changes: [{ field: 'Step 4', before: 'Open', after: 'Suspense accounts confirmed zero' }] });
  return ok();
}
export function softClose(bookId, period) {
  if (!canSoftCloseNow(checklistOf(bookId, period))) return fail('Steps 1 to 7 must be complete first.');
  patchPeriod(bookId, period.key, { status: 'SOFT CLOSED', closed: { by: actor().name, at: nowIso() } });
  log({ entity: 'Period', entityId: `${bookId} · ${period.label}`, name: `${bookName(bookId)} · ${period.label}`, action: 'Status change', changes: [{ field: 'Status', before: 'OPEN', after: 'SOFT CLOSED' }] });
  return ok();
}
export function hardClose(bookId, period) {
  if (periodStatus(bookId, period.key) !== 'SOFT CLOSED') return fail('Only a SOFT CLOSED period can be hard closed.');
  patchPeriod(bookId, period.key, { status: 'HARD CLOSED', closed: { by: actor().name, at: nowIso() } });
  log({ entity: 'Period', entityId: `${bookId} · ${period.label}`, name: `${bookName(bookId)} · ${period.label}`, action: 'Status change', changes: [{ field: 'Status', before: 'SOFT CLOSED', after: 'HARD CLOSED' }] });
  return ok();
}
export const REOPEN_REASONS = ['LATE_ADJUSTMENT', 'AUDIT_FINDING', 'POSTING_ERROR', 'REGULATORY_RESTATEMENT'];
export function reopenPeriod(bookId, period, reasonCode) {
  if (periodStatus(bookId, period.key) !== 'SOFT CLOSED') return fail('Only a SOFT CLOSED period can be re-opened.');
  patchPeriod(bookId, period.key, { status: 'OPEN', closed: null, reopened: { by: actor().name, at: nowIso(), reason: reasonCode } });
  log({ entity: 'Period', entityId: `${bookId} · ${period.label}`, name: `${bookName(bookId)} · ${period.label}`, action: 'Re-open', changes: [{ field: 'Status', before: 'SOFT CLOSED', after: 'OPEN' }, { field: 'Reason code', before: '—', after: reasonCode }] });
  return ok();
}

/* ---------- GL export (SCR-08) ---------- */

export const exportSettingsOf = (bookId) => state.exportSettings[bookId] ?? defaultExport(findBook(bookId) ?? {});
export function saveExportSettings(bookId, settings) {
  const before = exportSettingsOf(bookId);
  const labels = { format: 'Format', mode: 'Mode', schedule: 'Schedule', maxRetries: 'Max Retries', retryInterval: 'Retry Interval' };
  const changes = Object.keys(labels).filter((k) => String(before[k]) !== String(settings[k])).map((k) => ({ field: labels[k], before: String(before[k]), after: String(settings[k]) }));
  if (!changes.length) return fail('No changes to save.');
  set({ exportSettings: { ...state.exportSettings, [bookId]: { ...settings, maxRetries: Number(settings.maxRetries) } } });
  log({ entity: 'GL Export', entityId: bookId, name: `${bookName(bookId)} · Export Settings`, action: 'Update', changes });
  return ok();
}
let bseq = 932;
// Export Now: a manual export of the selected book's POSTED postings; the GL confirms with a reference
export function exportNow(bookId) {
  const waiting = state.postings.filter((p) => p.bookId === bookId && p.status === 'POSTED');
  const pending = state.batches.filter((b) => b.bookId === bookId && b.status === 'Pending');
  const count = waiting.length + pending.reduce((n, b) => n + b.postings, 0);
  if (!count) return fail(`No postings are waiting for export in ${bookName(bookId)}.`);
  const id = `GLB-000${++bseq}`;
  const glRef = `SAP-${77120 + bseq - 930}`;
  const s = exportSettingsOf(bookId);
  set({
    batches: [{ id, bookId, format: s.format, postings: count, status: 'Exported', attempts: 1, lastAttempt: nowIso(), glRef, alerted: false, manual: true }, ...state.batches.filter((b) => !pending.includes(b))],
    postings: state.postings.map((p) => (waiting.includes(p) ? { ...p, status: 'EXPORTED', glExportRef: glRef } : p)),
  });
  log({ entity: 'GL Export', entityId: id, name: `${bookName(bookId)} · Export Now`, action: 'Export', changes: [{ field: 'Postings', before: '—', after: String(count) }, { field: 'GL Ref', before: '—', after: glRef }] });
  return ok({ id, count, glRef });
}
// Retry re-sends a FAILED batch
export function retryBatch(id) {
  const b = state.batches.find((x) => x.id === id);
  if (b.status !== 'Failed') return fail('Only FAILED batches can be retried.');
  const glRef = `SAP-${78000 + Number(id.slice(-3))}`;
  set({ batches: state.batches.map((x) => (x.id === id ? { ...x, status: 'Exported', attempts: x.attempts + 1, lastAttempt: nowIso(), glRef, alerted: false } : x)) });
  log({ entity: 'GL Export', entityId: id, name: `${bookName(b.bookId)} · Retry`, action: 'Retry', changes: [{ field: 'Status', before: 'Failed', after: 'Exported' }, { field: 'GL Ref', before: '—', after: glRef }] });
  return ok({ glRef });
}
export const batchFile = (b) => {
  const rows = [['GL Account', 'Amount', 'Effective Date', 'Currency', 'Narrative']];
  state.postings
    .filter((p) => p.bookId === b.bookId && (p.glExportRef === b.glRef || (!b.glRef && p.status === 'POSTED')))
    .slice(0, 50)
    .forEach((p) => {
      rows.push([findAccount(p.debitAccount)?.glAccount ?? '', p.amount.toFixed(2), ddmmyyyy(p.effectiveDate), p.currency, `${p.eventType} ${p.tradeId} Dr`]);
      rows.push([findAccount(p.creditAccount)?.glAccount ?? '', (-p.amount).toFixed(2), ddmmyyyy(p.effectiveDate), p.currency, `${p.eventType} ${p.tradeId} Cr`]);
    });
  return rows;
};

/* ---------- audit ---------- */

export const AUDIT_ENTITIES = ['Accounting Book', 'Account', 'Accounting Event', 'Accounting Rule', 'Book Mapping', 'Posting', 'Period', 'GL Export'];



// Paths
export const bookPath = (id) => `${ACC_BASE}/books/${id}`;
export const BOOK_NEW = `${ACC_BASE}/books/new`;
// Edit happens on the record's view; ?edit=1 opens it straight into editing
export const bookEditPath = (id) => `${bookPath(id)}?edit=1`;
export const accountPath = (id) => `/static-data/account/accounts/${id}`;
export const eventPath = (id) => `${ACC_BASE}/events/${id}`;
export const EVENT_NEW = `${ACC_BASE}/events/new`;
export const eventEditPath = (id) => `${eventPath(id)}?edit=1`;
export const RULE_NEW = `${ACC_BASE}/rules/new`;
export const RULE_MAPPING_NEW = `${ACC_BASE}/rules/mapping/new`;
export const BOOK_MAPPING_NEW = `${ACC_BASE}/rules/book-mapping/new`;
// the Accounting Rules tabs' own view screens: one rule definition, one posting line, one book mapping
export const ruleDefinitionPath = (id) => `${ACC_BASE}/rules/definition/${id}`;
export const ruleMappingPath = (id) => `${ACC_BASE}/rules/mapping/${id}`;
export const bookMappingPath = (id) => `${ACC_BASE}/rules/book-mapping/${id}`;
export const ruleEditPath = (id) => `${ruleDefinitionPath(id)}?edit=1`;
export const tabPath = (tab, extra = '') => `${ACC_BASE}?tab=${tab}${extra}`;
export const DOMAIN_DATA_PATH = '/static-data/domain-manager/domains-values?domain=accountingGAAP';
