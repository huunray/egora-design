import { createApprovalStore, seedActivity } from './approvalStore.js';
import { entitiesStore } from './legalEntities.js';
import { CURRENT_USER } from './mockData.js';
import { todayIso } from '../utils/format.js';

/*
 * Account Definition (mock data until the API is wired up): the institution's internal accounts.
 * Each one has an account type (a value of the `accountType` domain in Domain Data), a currency, an
 * owning legal entity, the processing organization it belongs to and the GL account it posts to, plus its
 * settle-account settings, an optional balance check and free-form attributes.
 * Creates and edits go through maker-checker approval.
 *
 * `status` is the approval state kept by the store (Active / Inactive / Pending approval / Rejected);
 * `lifecycle` is the Enabled / Disabled setting on the form. `accountStatus()` combines them for display.
 */

export const ALL = 'ALL';

export const ACCOUNT_FIELDS = {
  number: 'Core banking acct. no.',
  name: 'Account name',
  legalEntityId: 'Legal entity',
  processingOrg: 'Processing organization',
  role: 'Role',
  currency: 'Currency',
  accountType: 'Account type',
  glAccount: 'GL account',
  interfaceOrder: 'Interface order',
  parentId: 'Parent',
  endOfYearAccount: 'End of year closing account',
  lastClosingDate: 'Last closing date',
  comment: 'Comment',
  checkBalance: 'Check balance',
  frequency: 'Frequency',
  day: 'Day',
  rule: 'Rule',
  dateRoll: 'Date roll',
  activeFrom: 'Active from',
  activeTo: 'Active to',
  accountSubtype: 'Account subtype',
  lifecycle: 'Status',
  interestBearing: 'Interest bearing',
  billing: 'Billing',
  statement: 'Statement',
  attributes: 'Attributes',
  branch: 'Branch',
  multicurrency: 'Multicurrency account',
  defaultCharge: 'Default charge account',
  portfolioManaged: 'Portfolio managed account',
  effectiveDate: 'Effective date',
};

// Version 1 account form: branches an account can sit in
export const BRANCHES = ['Head Office - MWML', 'Lagos Island Branch', 'Abuja Branch', 'Port Harcourt Branch'];

export const INTERFACE_ORDERS = ['Aggregated', 'Single'];
export const FREQUENCIES = ['Daily', 'Weekly', 'Monthly'];
export const BALANCE_DAYS = ['Business Day', 'Calendar Day', 'Month End'];
export const BALANCE_RULES = ['Follow Calendar', 'Ignore Calendar'];
export const DATE_ROLLS = ['Following', 'Preceding', 'Modified Following', 'None'];
export const SUBTYPES = ['Cash', 'Securities', 'Settlement', 'Suspense', 'Nostro', 'Margin'];
export const LIFECYCLES = ['Enabled', 'Disabled'];

// Attribute names offered under Attributes, each with the values it can take
export const ACCOUNT_ATTRIBUTES = [
  { name: 'GL Code', options: ['100100 - Cash in Bank', '110200 - Due from Banks', '150000 - Position Control', '200100 - Customer Deposits'] },
  { name: 'Cost Centre', options: ['TRS001 - Treasury', 'OPS002 - Operations', 'FIN003 - Finance'] },
  { name: 'Profit Centre', options: ['PC100 - Global Markets', 'PC200 - Retail Banking', 'PC300 - Corporate'] },
  { name: 'Region', options: ['North America', 'Europe', 'Africa', 'Asia Pacific'] },
  { name: 'Country', options: ['United States', 'United Kingdom', 'Nigeria', 'Germany'] },
  { name: 'Department', options: ['Treasury Operations', 'Finance', 'Risk', 'Compliance'] },
  { name: 'Is Default Account', options: ['Yes', 'No'] },
  { name: 'Tax Applicable', options: ['Yes', 'No'] },
  { name: 'Tax Code', options: ['VAT0 - Exempt', 'VAT7.5 - Standard'] },
];
export const attributeDef = (name) => ACCOUNT_ATTRIBUTES.find((a) => a.name === name);

const SUBMITTER = 'Sarah Ojomo';
const APPROVER = 'Omotoyosi Iodeyeyiwa';
const MAKERS = ['jdoe', 'asmith', 'mjohnson'];

const entityId = (short) => entitiesStore.getAll().find((e) => e.shortName === short)?.id ?? '';

const SUBTYPE_OF = { 'Cash & Balances': 'Cash', 'Due from Banks': 'Nostro', 'CCY Position Account': 'Settlement', Liability: 'Settlement', 'Retained Earnings': 'Settlement', Income: 'Settlement', Expense: 'Settlement' };

// [number, name, account type, currency, entity, GL account, status]
const BASE_ROWS = [
  ['1000100001', 'Operating Cash – USD', 'Cash & Balances', 'USD', 'EGORA', '1010-USD-001', 'Active'],
  ['1000100002', 'Operating Cash – GBP', 'Cash & Balances', 'GBP', 'EGORA', '1010-GBP-001', 'Active'],
  ['1000100003', 'Operating Cash – EUR', 'Cash & Balances', 'EUR', 'EGORA', '1010-EUR-001', 'Pending approval'],
  ['1000200001', 'Nostro – Citibank New York', 'Due from Banks', 'USD', 'EGORA', '1120-USD-010', 'Active'],
  ['1000200002', 'Nostro – Standard Chartered London', 'Due from Banks', 'GBP', 'EGORA', '1120-GBP-011', 'Inactive'],
  ['1000200003', 'Nostro – Deutsche Bank Frankfurt', 'Due from Banks', 'EUR', 'EGORA', '1120-EUR-012', 'Active'],
  ['1000300001', 'FX Position – USD', 'CCY Position Account', 'USD', 'EGORA', '1500-USD-100', 'Active'],
  ['1000300002', 'FX Position – NGN', 'CCY Position Account', 'NGN', 'MERISTEM', '1500-NGN-100', 'Rejected'],
  ['2000100001', 'Customer Deposits – NGN', 'Liability', 'NGN', 'MERISTEM', '2010-NGN-001', 'Pending approval'],
  ['2000200001', 'Retained Earnings', 'Retained Earnings', 'NGN', 'MERISTEM', '3100-NGN-001', 'Active'],
  ['4000100001', 'Interest Income – Treasury Bills', 'Income', 'NGN', 'MERISTEM', '4010-NGN-020', 'Active'],
  ['5000100001', 'Operating Expenses', 'Expense', 'NGN', 'MERISTEM', '5010-NGN-001', 'Inactive'],
];

// A longer list so the Version 1 mini list and table have plenty to scroll through
const FIRST = ['Ogunsanwo', 'Ajani', 'Idowu', 'Gwani', 'Adeola', 'Bola', 'Johnson', 'Sandra', 'Chinedu', 'Fatima', 'Emeka', 'Aisha', 'Tunde', 'Ngozi', 'Kemi'];
const LAST = ['Anjola', 'Akinlolu', 'Opeyemi', 'Yashim Jehu', 'Sunday', 'Ifeoluwa', 'Adeola', 'Ifeoma', 'Okafor', 'Bello', 'Eze', 'Musa', 'Balogun', 'Obi', 'Adebayo'];
const GEN_TYPES = ['Liability', 'Expense', 'Cash & Balances', 'Due from Banks', 'Asset', 'Equity', 'Income', 'Settlement Account'];
const GEN_CCY = ['NGN', 'USD', 'NGN', 'GBP', 'NGN', 'EUR'];
const GENERATED = Array.from({ length: 80 }, (_, k) => {
  const accountType = GEN_TYPES[(k * 3) % GEN_TYPES.length];
  const currency = GEN_CCY[k % GEN_CCY.length];
  const name = `${FIRST[k % FIRST.length]} ${LAST[(k * 7 + 3) % LAST.length]}`.toUpperCase();
  return [String(3200 + k * 37).padStart(10, '0'), name, accountType, currency, k % 4 === 3 ? 'MERISTEM' : 'EGORA', `${1000 + k}-${currency}-${String(k + 20).padStart(3, '0')}`, k % 6 === 5 ? 'Inactive' : k % 11 === 7 ? 'Pending approval' : k % 13 === 9 ? 'Rejected' : 'Active'];
});

// Every other legal entity's own accounts, so each one's Account section has something in it: a settlement
// account in its home currency, a USD nostro / vostro and a deposit account.
const HOME_CCY = { NG: 'NGN', US: 'USD', GB: 'GBP', DE: 'EUR', FR: 'EUR', CH: 'CHF', ZA: 'ZAR', SG: 'SGD', AE: 'AED', IN: 'INR', CN: 'CNY', JP: 'JPY', CA: 'CAD', AU: 'AUD', GH: 'GHS', KE: 'KES' };
const ENTITY_ROWS = entitiesStore
  .getAll()
  .filter((e) => e.shortName !== 'EGORA' && e.shortName !== 'MERISTEM')
  .flatMap((e, n) => {
    const home = HOME_CCY[e.countryOfResidence] ?? 'USD';
    const base = 6000000000 + n * 10;
    return [
      [String(base + 1), `${e.fullName} – ${home} Settlement`, 'Settlement Account', home, e.shortName, `1150-${home}-${String(n + 1).padStart(3, '0')}`, 'Active'],
      [String(base + 2), `${e.fullName} – USD Nostro / Vostro`, 'Due from Banks', 'USD', e.shortName, `1120-USD-${String(n + 101).padStart(3, '0')}`, n % 7 === 4 ? 'Inactive' : 'Active'],
      [String(base + 3), `${e.fullName} – ${home} Deposits`, 'Liability', home, e.shortName, `2010-${home}-${String(n + 1).padStart(3, '0')}`, n % 9 === 5 ? 'Pending approval' : 'Active'],
    ];
  });

const ROWS = [...BASE_ROWS, ...GENERATED, ...ENTITY_ROWS].map(([number, name, accountType, currency, owner, glAccount, status], i) => {
  const at = `2024-0${(i % 9) + 1}-1${i % 9}T10:00:00`;
  const cash = accountType === 'Cash & Balances';
  return {
    id: String(i + 1),
    accountId: `ACC${String(12301 + i).padStart(8, '0')}`,
    number,
    name,
    legalEntityId: entityId(owner),
    processingOrg: i % 3 === 0 ? entityId('EGORA') : ALL,
    role: ALL,
    currency,
    accountType,
    glAccount,
    interfaceOrder: i % 2 === 0 ? 'Aggregated' : 'Single',
    parentId: i === 1 || i === 2 ? '1' : '',
    endOfYearAccount: i === 9 ? '' : '10',
    lastClosingDate: '2025-12-31',
    comment: cash ? `Day-to-day ${currency} operating cash.` : '',
    checkBalance: cash,
    frequency: cash ? 'Daily' : '',
    day: cash ? 'Business Day' : '',
    rule: cash ? 'Follow Calendar' : '',
    dateRoll: cash ? 'Following' : '',
    activeFrom: '2024-01-01',
    activeTo: '2099-12-31',
    accountSubtype: SUBTYPE_OF[accountType] ?? 'Settlement',
    lifecycle: status === 'Inactive' ? 'Disabled' : 'Enabled',
    interestBearing: accountType === 'Due from Banks' || cash,
    billing: false,
    statement: cash || accountType === 'Due from Banks',
    attributes:
      i < 3
        ? [
            { id: `at${i}1`, name: 'GL Code', value: '100100 - Cash in Bank' },
            { id: `at${i}2`, name: 'Cost Centre', value: 'TRS001 - Treasury' },
            { id: `at${i}3`, name: 'Region', value: ['North America', 'Europe', 'Europe'][i] },
          ]
        : [],
    branch: BRANCHES[i % 4 === 3 ? 1 : 0],
    multicurrency: false,
    defaultCharge: i % 2 === 0,
    portfolioManaged: i % 5 === 4,
    effectiveDate: '2024-01-01',
    createdBy: MAKERS[i % 3],
    status,
    pending: status === 'Pending approval' ? { type: 'create', by: SUBMITTER, at: '2026-10-09T15:20:00' } : null,
    createdAt: at,
    updatedAt: `2024-0${(i % 9) + 1}-1${i % 9}T15:30:00`,
    activity: status === 'Pending approval'
      ? [{ id: 's0', action: 'Created and submitted for approval', by: SUBMITTER, at: '2026-10-09T15:20:00' }]
      : status === 'Rejected'
        ? [{ id: 's2', action: 'Rejected', by: APPROVER, at: '2026-10-09T16:05:00', note: 'Details did not match the core banking record.' }, { id: 's0', action: 'Created and submitted for approval', by: SUBMITTER, at: '2026-10-09T15:20:00' }]
        : seedActivity({ createdBy: SUBMITTER, createdAt: at, approvedBy: APPROVER, approvedAt: `2024-0${(i % 9) + 1}-1${i % 9}T15:30:00` }),
  };
});

// The accounts the Accounting module's rules post to (Configuration › Accounting › Chart of Accounts):
// accrued interest, MTM, coupons, settlement, and the year-end, transit, suspense and stock ledgers.
// [key, name, account type, currency, GL account, extra]
const ACCOUNTING_SPEC = [
  ['accLiab', 'Accrued Liabilities', 'Liability', 'USD', '2150000', { comment: 'Roll-up of accrued liabilities.' }],
  ['aip', 'Accrued Interest Payable - USD', 'Liability', 'USD', '2150010', { parent: 'accLiab', comment: 'Interest accrued on USD loans, not yet paid' }],
  ['aie', 'Accrued Interest Expense - USD', 'Expense', 'USD', '5100020', { closing: 'yec' }],
  ['mtmRes', 'MTM Reserve - USD', 'Asset', 'USD', '1450030', { org: 'ALL' }],
  ['mtmGain', 'MTM Gain - USD', 'Income', 'USD', '4200010', { org: 'ALL', closing: 'yec' }],
  ['cpnRec', 'Coupon Receivable - USD', 'Asset', 'USD', '1300010', {}],
  ['intInc', 'Interest Income - Bonds USD', 'Income', 'USD', '4100010', { closing: 'yec' }],
  ['loans', 'Loans and Advances - USD', 'Asset', 'USD', '1200010', { attributes: [['IFRS Line Item', 'Loans and advances'], ['Regulatory Return', 'Form 1002, row 14']] }],
  ['oci', 'OCI Reserve - USD', 'Equity', 'USD', '3200010', { comment: 'Fair value reserve for AFS / FVOCI books.' }],
  ['fxPnl', 'FX Revaluation P&L - USD', 'Income', 'USD', '4300010', { org: 'ALL', closing: 'yec' }],
  ['feeInc', 'Fee Income - USD', 'Income', 'USD', '4400010', { closing: 'yec' }],
  ['realised', 'Realised Gain / Loss - USD', 'Income', 'USD', '4500010', { closing: 'yec' }],
  ['nostro', 'Nostro_USD_LDN', 'Settlement Account', 'USD', '1010001', { subtype: 'Cash', settle: true, entity: 'EGORA', interface: 'Single' }],
  ['cashSettle', 'Cash Settlement - USD', 'Settlement Account', 'USD', '1010002', { subtype: 'Cash', settle: true, interface: 'Single', overdraft: 0, statements: false }],
  ['fxTransit', 'FX Transit - USD', 'Link', 'USD', '1990010', { comment: 'Temporary transit account. Nets to zero within the value date.' }],
  ['suspense', 'Suspense - USD', 'Suspense', 'USD', '1999010', { comment: 'Unallocated funds. Must be zero at end of day.' }],
  ['yec', 'Year-End Closing', 'Closing', 'USD', '3900010', { comment: 'Zeroes P&L into retained earnings at year-end.' }],
  ['secLedger', 'Securities Ledger - USD', 'Stock', 'USD', '1600010', { comment: 'Face value and market value of securities held.' }],
];
const ACC_ID = Object.fromEntries(ACCOUNTING_SPEC.map(([key], k) => [key, String(ROWS.length + k + 1)]));
const ACCOUNTING_ROWS = ACCOUNTING_SPEC.map(([key, name, accountType, currency, glAccount, x], k) => {
  const i = ROWS.length + k;
  const at = '2026-06-16T09:30:00';
  return {
    id: ACC_ID[key],
    accountId: `ACC${String(12301 + i).padStart(8, '0')}`,
    number: `9${String(100001 + k).padStart(9, '0')}`,
    name,
    legalEntityId: entityId(x.entity ?? 'EGORA'),
    processingOrg: x.org === 'ALL' ? ALL : entityId('EGORA'),
    role: x.settle ? 'Nostro' : ALL,
    currency,
    accountType,
    glAccount,
    interfaceOrder: x.interface ?? 'Aggregated',
    parentId: x.parent ? ACC_ID[x.parent] : '',
    endOfYearAccount: x.closing ? ACC_ID[x.closing] : '',
    lastClosingDate: '2025-12-31',
    comment: x.comment ?? '',
    checkBalance: true,
    frequency: 'Monthly',
    day: 'Month End',
    rule: '',
    dateRoll: 'Modified Following',
    activeFrom: x.settle ? '2026-07-01' : '2026-06-16',
    activeTo: '',
    accountSubtype: x.subtype ?? '',
    lifecycle: 'Enabled',
    interestBearing: Boolean(x.settle),
    billing: false,
    statement: x.settle ? (x.statements ?? true) : false,
    proprietary: !x.settle,
    postingDate: 'Trade Date',
    overdraftLimit: x.settle ? (x.overdraft ?? 5000000) : null,
    attributes: [['Cost Centre', 'CC-1001'], ['Reporting Group', 'Treasury - Funding'], ...(x.attributes ?? [])].map(([n, v], j) => ({ id: `acp${k}${j}`, name: n, value: v })),
    branch: BRANCHES[0],
    multicurrency: false,
    defaultCharge: false,
    portfolioManaged: false,
    effectiveDate: '2026-06-16',
    createdBy: 'jdoe',
    status: 'Active',
    pending: null,
    createdAt: at,
    updatedAt: at,
    activity: seedActivity({ createdBy: SUBMITTER, createdAt: at, approvedBy: APPROVER, approvedAt: '2026-06-16T11:00:00' }),
  };
});
ROWS.push(...ACCOUNTING_ROWS);
// key → account id, for the accounting module's seeded rules and postings
export const ACCOUNTING_ACCOUNT_IDS = ACC_ID;

const yn = (v) => (v ? 'Yes' : 'No');
const accountIdOf = (id) => store.find((a) => a.id === id)?.accountId ?? id;

const display = (field, value) => {
  if (field === 'legalEntityId') return entitiesStore.get(value)?.shortName ?? value;
  if (field === 'processingOrg') return value === ALL ? 'ALL' : (entitiesStore.get(value)?.shortName ?? value);
  if (field === 'parentId' || field === 'endOfYearAccount') return value ? accountIdOf(value) : '—';
  if (['checkBalance', 'interestBearing', 'billing', 'statement', 'multicurrency', 'defaultCharge', 'portfolioManaged'].includes(field)) return yn(value);
  if (field === 'attributes') return (value ?? []).map((a) => `${a.name}: ${a.value}`).join('; ') || 'none';
  return value;
};

const store = createApprovalStore({ seed: ROWS, fields: ACCOUNT_FIELDS, display, audit: { object: 'Account', id: (a) => a.number ?? a.id } });

export const accountDiff = store.diff;

// What users see: approval states win, a deactivated account reads Disabled, otherwise the Enabled / Disabled setting
export const accountStatus = (a) => (a.status === 'Pending approval' || a.status === 'Rejected' ? a.status : a.status === 'Inactive' ? 'Disabled' : (a.lifecycle ?? 'Enabled'));
export const ACCOUNT_STATUSES = ['Enabled', 'Disabled', 'Pending approval', 'Rejected'];

export const nextAccountId = () => `ACC${String(1 + Math.max(12300, ...store.getAll().map((a) => Number(a.accountId?.slice(3)) || 0))).padStart(8, '0')}`;
export const childAccounts = (id) => store.getAll().filter((a) => a.parentId === id);

// Why `parentId` can't be the parent of account `id` (null = fine): not itself, and not one of its own descendants
export function parentError(id, parentId) {
  if (!parentId) return null;
  if (id && parentId === id) return 'An account can’t be its own parent.';
  const seen = new Set();
  for (let p = store.get(parentId); p && !seen.has(p.id); p = p.parentId ? store.get(p.parentId) : null) {
    if (id && p.parentId === id) return 'That account sits under this one — choose another parent.';
    seen.add(p.id);
  }
  return null;
}

// What a record needs besides the Version 1 fields, so the other versions can still show it
const PULL_DEFAULTS = {
  processingOrg: ALL, role: ALL, glAccount: '', interfaceOrder: 'Single', parentId: '', endOfYearAccount: '', lastClosingDate: '', comment: '',
  checkBalance: false, frequency: '', day: '', rule: '', dateRoll: '', activeTo: '', accountSubtype: 'Settlement', lifecycle: 'Enabled', interestBearing: false, billing: false, statement: false, attributes: [],
};

export const accountsStore = {
  ...store,
  // Pull one account from core banking: it arrives Active (no approval) and is logged as pulled
  pull({ customer, account }) {
    const existing = store.find((x) => x.number === account.number);
    // already in Egora: refresh its core-banking details (status, entity and the rest stay as they are)
    if (existing) {
      const { status: _status, ...fresh } = account;
      store.amend(existing.id, (r) => ({ ...r, ...fresh, customerId: customer.id }), { action: 'Refreshed from core banking' });
      return { refreshed: true };
    }
    const today = todayIso();
    store.insert(
      { ...PULL_DEFAULTS, ...account, lifecycle: account.status === 'Inactive' ? 'Disabled' : 'Enabled', legalEntityId: entityId(customer.legalEntity), effectiveDate: today, activeFrom: today, customerId: customer.id },
      { accountId: nextAccountId(), createdBy: CURRENT_USER.name },
      'Pulled from core banking'
    );
    return { refreshed: false };
  },
  isNumberTaken: (number, exceptId) => store.find((a) => a.id !== exceptId && a.number === number.trim()),
  submitCreate(data) {
    return store.submitCreate(data, { accountId: nextAccountId(), createdBy: CURRENT_USER.name });
  },
};
export const useAccounts = store.use;
export const findAccount = (id) => store.get(id);
