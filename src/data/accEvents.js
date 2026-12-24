import { useSyncExternalStore } from 'react';
import { ACC_BASE, getAccounting } from './accounting.js';
import { allTradingBooks } from './tradingBooks.js';
import { findBrRule } from './businessRules.js';

/*
 * Accounting › Accounting Events (21 Dec 2026 redo, from the user's screenshots). An event is something that happens to a
 * deal and must reach the accounts: it names the amounts it carries (what a posting rule can post) and says, for each
 * classification of accounting book, whether it posts there and where it goes (or why not). The posting rules listed on
 * an event are the rules written against it.
 * The earlier event model (AccEventsTab, AccEventFormPage, AccEventDetailsPage over data/accounting.js) is parked, not deleted.
 */

export const EVENTS_LIST = `${ACC_BASE}?tab=events`;
export const EVENT_NEW_PATH = `${ACC_BASE}/events/new`;
// an event opens in the Events list's slide-over (21 Dec 2026); its edit form is a page of its own
export const accEventPath = (key) => `${ACC_BASE}?tab=events&event=${encodeURIComponent(key)}`;
export const accEventEditPath = (key) => `${ACC_BASE}/events/${encodeURIComponent(key)}?edit=1`;

export const EVENT_CATEGORIES = ['Deal', 'Interest', 'Valuation', 'Settlement', 'Credit', 'Fees and tax'];
// Sent by = the Egora module that raises the event (23 Dec 2026: the app's modules, searchable). Each module offers only
// the products it handles, so Products on the event form waits for a module.
const ALL_PRODUCTS = ['Money market', 'Bonds', 'Treasury bills', 'FX', 'Derivatives', 'Repo'];
export const MODULE_PRODUCTS = {
  Deals: ALL_PRODUCTS,
  Accruals: ['Money market', 'Bonds', 'Treasury bills', 'Derivatives', 'Repo'],
  'Cash Flow': ['Money market', 'Bonds', 'Treasury bills', 'Derivatives', 'Repo'],
  Revaluation: ['Money market', 'Bonds', 'Treasury bills', 'FX', 'Derivatives'],
  'Processing Cycle': ALL_PRODUCTS,
  Settlement: ALL_PRODUCTS,
  Charges: ALL_PRODUCTS,
  'Collateral Management': ['Derivatives', 'Repo'],
  'Debt Instruments': ['Bonds', 'Treasury bills'],
  'Dealing Tools': ['Money market', 'FX'],
  Limits: ALL_PRODUCTS,
};
export const SENT_BY = Object.keys(MODULE_PRODUCTS);
/* Customer accounts (23 Dec 2026): named slots the module fills with an account number when it raises the event; a posting
   rule's "Customer account" resolver picks one by name. Insert field offers the ones the chosen module fills. */
export const CUSTOMER_ACCOUNTS = {
  customerAccount: { what: 'Customer settlement account', from: 'Transaction' },
  chargeAccount: { what: 'Customer charge account', from: 'Charges and Fees' },
  marginAccount: { what: 'Cash margin account', from: 'Transaction' },
  interestAccount: { what: 'Interest payment account', from: 'Cash Flow' },
  principalAccount: { what: 'Principal repayment account', from: 'Cash Flow' },
  taxAccount: { what: 'Withholding tax account', from: 'Charges and Fees' },
  collateralAccount: { what: 'Collateral account', from: 'Collateral Management' },
};
const MODULE_ACCOUNTS = {
  Deals: ['customerAccount', 'chargeAccount', 'marginAccount', 'interestAccount', 'principalAccount'],
  Accruals: ['interestAccount'],
  'Cash Flow': ['customerAccount', 'interestAccount', 'principalAccount', 'taxAccount'],
  Revaluation: [],
  'Processing Cycle': ['customerAccount'],
  Settlement: ['customerAccount', 'interestAccount', 'principalAccount'],
  Charges: ['chargeAccount', 'taxAccount'],
  'Collateral Management': ['collateralAccount', 'marginAccount'],
  'Debt Instruments': ['customerAccount', 'interestAccount', 'principalAccount'],
  'Dealing Tools': ['customerAccount'],
  Limits: [],
};
export const accountsOfModule = (m) => MODULE_ACCOUNTS[m] ?? [];
export const newAccountRow = (name) => ({ name, what: CUSTOMER_ACCOUNTS[name]?.what ?? '', required: true, from: CUSTOMER_ACCOUNTS[name]?.from ?? '' });
export const productsOfModule = (m) => MODULE_PRODUCTS[m] ?? [];
// the four kinds of accounting book, in the order the screens show them
export const CLASSES = ['Trading', 'FairValue', 'AmortizedValue', 'AmortizedCost'];
export const EVENT_STATUSES = ['Active', 'Retired'];
// the Where it goes, or why not dropdown (21 Dec 2026): where a posted event goes, or why it is not posted
export const WHERE_POSTED = ['Balance sheet only', 'Interest income', 'Interest expense', 'Cash, clears interest receivable', 'Cash, clears the asset', 'Profit and loss', 'OCI reserve (equity)', 'FX revaluation gain or loss', 'Realised gain or loss', 'Recycled from OCI to profit and loss', 'Loss allowance', 'Loss allowance (OCI)', 'Fee income', 'Tax receivable', 'Tax payable'];
export const WHY_NOT = ['Fair value already covers it', 'Fair value already reflects credit risk', 'Held at amortized cost, not revalued', 'Not used for this kind of book'];
export const whereOptions = (posted) => (posted ? WHERE_POSTED : WHY_NOT);

const T = (rows) => Object.fromEntries(CLASSES.map((c, i) => [c, { posted: rows[i][0], where: rows[i][1] }]));
const all = (where) => T(CLASSES.map(() => [true, where]));
const A = (name, meaning) => ({ name, meaning });
const E = (key, name, description, category, sentBy, amounts, treatment) => ({ key, name, description, category, sentBy, amounts, treatment, status: 'Active' });

const SEED_EVENTS = [
  E('Nominal', 'Deal settled (principal)', 'Principal is paid or received when a deal settles', 'Deal', 'Deals', [A('principal', 'Principal')], all('Balance sheet only')),
  E('Accrual', 'Interest accrued', 'Interest earned for the day', 'Interest', 'Accruals', [A('interest', 'Interest for the day')], all('Interest income')),
  E('Amortization', 'Discount or premium amortized', 'Effective-interest amortization of discount or premium', 'Interest', 'Accruals', [A('amortization', 'Amortized discount or premium')], T([[false, 'Fair value already covers it'], [false, 'Fair value already covers it'], [true, 'Interest income'], [true, 'Interest income']])),
  E('InterestSettled', 'Interest received', 'A coupon or interest payment is received in cash', 'Settlement', 'Deals', [A('interest', 'Interest received')], all('Cash, clears interest receivable')),
  E('Maturity', 'Principal repaid at maturity', 'The deal matures and principal comes back', 'Settlement', 'Deals', [A('principal', 'Principal repaid')], all('Cash, clears the asset')),
  E('MTM', 'Fair value change', 'Change in fair value since the last valuation run', 'Valuation', 'Revaluation', [A('fair_value_change', 'Change in fair value')], T([[true, 'Profit and loss'], [true, 'Profit and loss'], [true, 'OCI reserve (equity)'], [false, 'Held at amortized cost, not revalued']])),
  E('FXReval', 'Foreign currency revaluation', 'Revaluation of a foreign currency balance at the closing rate', 'Valuation', 'Revaluation', [A('fx_result', 'Revaluation gain or loss')], all('FX revaluation gain or loss')),
  E('Realized', 'Sold or matured (gain)', 'Gain or loss when a deal is sold or matures', 'Settlement', 'Deals', [A('gain', 'Realised gain or loss'), A('oci_reserve', 'OCI reserve recycled to profit and loss')], T([[true, 'Realised gain or loss'], [true, 'Realised gain or loss'], [true, 'Recycled from OCI to profit and loss'], [true, 'Realised gain or loss']])),
  E('Impairment', 'Expected credit loss', 'Change in the expected credit loss allowance', 'Credit', 'Processing Cycle', [A('ecl', 'Change in the loss allowance')], T([[false, 'Fair value already reflects credit risk'], [false, 'Fair value already reflects credit risk'], [true, 'Loss allowance (OCI)'], [true, 'Loss allowance']])),
  E('Fee', 'Fee charged', 'A fee or commission is charged on a deal', 'Fees and tax', 'Deals', [A('fee', 'Fee or commission')], all('Fee income')),
  E('WHT', 'Withholding tax on interest', 'Tax deducted at source from interest received', 'Fees and tax', 'Cash Flow', [A('wht', 'Tax withheld')], all('Tax receivable')),
];

// posting rules written against each event: [id, product, applies to, entries]
const ALL_BOOKS = 'All accounting books';
const LIABILITY = 'All accounting books · when deal direction is Liability';
// a seeded rule in full: books 'all' or one accounting book, conditions, Dr/Cr entries on the event's named amount
const ONE_BOOK = { 'RULE-BOND-MTM-OCI': 'ACB-009', 'RULE-BOND-OCI-RECYCLE': 'ACB-009', 'RULE-MM-DISCOUNT': 'ACB-003' };
const R = (event, rows) =>
  rows.map(([id, product, appliesTo, entries]) => {
    const ev = SEED_EVENTS.find((e) => e.key === event);
    const amount = id === 'RULE-BOND-OCI-RECYCLE' ? 'oci_reserve' : ev.amounts[0].name;
    const books = ONE_BOOK[id] ?? 'all';
    const liability = appliesTo === LIABILITY;
    const bookName = books === 'all' ? '' : ` in ${SEED_BOOK_NAMES[books]}`;
    return {
      id, event, product, books, tradingBook: '',
      conditions: liability ? [{ br: 'acct.cond-liability' }] : [],
      entries: entries.split(' / ').map((x) => ({ side: x.slice(0, 2), role: x.slice(3), amount })),
      negative: 'swap', release: 'once', name: `${ev.name}: ${product}${bookName}${liability ? ' (taking)' : ''}`,
      effective: '2026-10-01', narration: '{event} · {deal}', createdBy: 'Pamela Ogochukwu', status: 'Active',
    };
  });
const SEED_BOOK_NAMES = { 'ACB-009': 'Bond_OCI', 'ACB-003': 'MoneyMarket_AMC' };
const SEED_RULES = [
  ...R('Nominal', [
    ['RULE-MM-PRINCIPAL', 'Money market', ALL_BOOKS, 'Dr Asset / Cr Settlement account'],
    ['RULE-BOND-PRINCIPAL', 'Bonds', ALL_BOOKS, 'Dr Asset / Cr Settlement account'],
    ['RULE-TBILL-PRINCIPAL', 'Treasury bills', ALL_BOOKS, 'Dr Asset / Cr Settlement account'],
    ['RULE-FX-PRINCIPAL', 'FX', ALL_BOOKS, 'Dr Asset / Cr Settlement account'],
    ['RULE-DRV-PRINCIPAL', 'Derivatives', ALL_BOOKS, 'Dr Asset / Cr Settlement account'],
    ['RULE-MM-PRINCIPAL-TAKING', 'Money market', LIABILITY, 'Dr Settlement account / Cr Deposit liability'],
  ]),
  ...R('Accrual', [
    ['RULE-MM-ACCRUAL', 'Money market', ALL_BOOKS, 'Dr Interest receivable / Cr Interest income'],
    ['RULE-BOND-ACCRUAL', 'Bonds', ALL_BOOKS, 'Dr Interest receivable / Cr Interest income'],
    ['RULE-TBILL-ACCRUAL', 'Treasury bills', ALL_BOOKS, 'Dr Interest receivable / Cr Interest income'],
    ['RULE-REPO-ACCRUAL', 'Repo', ALL_BOOKS, 'Dr Interest receivable / Cr Interest income'],
    ['RULE-MM-ACCRUAL-TAKING', 'Money market', LIABILITY, 'Dr Interest expense / Cr Interest payable'],
  ]),
  ...R('Amortization', [
    ['RULE-BOND-DISCOUNT', 'Bonds', 'AmortizedValue, AmortizedCost books', 'Dr Asset / Cr Interest income'],
    ['RULE-BOND-PREMIUM', 'Bonds', 'AmortizedValue, AmortizedCost books', 'Dr Interest income / Cr Asset'],
    ['RULE-TBILL-DISCOUNT', 'Treasury bills', 'AmortizedValue, AmortizedCost books', 'Dr Asset / Cr Interest income'],
    ['RULE-MM-DISCOUNT', 'Money market', 'AmortizedCost books', 'Dr Asset / Cr Interest income'],
  ]),
  ...R('InterestSettled', [
    ['RULE-MM-INTEREST', 'Money market', ALL_BOOKS, 'Dr Settlement account / Cr Interest receivable'],
    ['RULE-BOND-COUPON', 'Bonds', ALL_BOOKS, 'Dr Settlement account / Cr Interest receivable'],
    ['RULE-REPO-INTEREST', 'Repo', ALL_BOOKS, 'Dr Settlement account / Cr Interest receivable'],
    ['RULE-DRV-INTEREST', 'Derivatives', ALL_BOOKS, 'Dr Settlement account / Cr Interest receivable'],
    ['RULE-MM-INTEREST-TAKING', 'Money market', LIABILITY, 'Dr Interest payable / Cr Settlement account'],
  ]),
  ...R('Maturity', [
    ['RULE-MM-MATURITY', 'Money market', ALL_BOOKS, 'Dr Settlement account / Cr Asset'],
    ['RULE-BOND-MATURITY', 'Bonds', ALL_BOOKS, 'Dr Settlement account / Cr Asset'],
    ['RULE-TBILL-MATURITY', 'Treasury bills', ALL_BOOKS, 'Dr Settlement account / Cr Asset'],
    ['RULE-REPO-MATURITY', 'Repo', ALL_BOOKS, 'Dr Settlement account / Cr Asset'],
    ['RULE-MM-MATURITY-TAKING', 'Money market', LIABILITY, 'Dr Deposit liability / Cr Settlement account'],
  ]),
  ...R('MTM', [
    ['RULE-BOND-MTM-PL', 'Bonds', 'Trading, FairValue books', 'Dr Asset / Cr Fair value gain'],
    ['RULE-BOND-MTM-OCI', 'Bonds', 'AmortizedValue books', 'Dr Asset / Cr OCI reserve'],
  ]),
  ...R('FXReval', [
    ['RULE-FX-REVAL', 'FX', ALL_BOOKS, 'Dr Asset / Cr FX revaluation gain'],
    ['RULE-MM-REVAL', 'Money market', ALL_BOOKS, 'Dr Asset / Cr FX revaluation gain'],
    ['RULE-BOND-REVAL', 'Bonds', ALL_BOOKS, 'Dr Asset / Cr FX revaluation gain'],
    ['RULE-TBILL-REVAL', 'Treasury bills', ALL_BOOKS, 'Dr Asset / Cr FX revaluation gain'],
    ['RULE-DRV-REVAL', 'Derivatives', ALL_BOOKS, 'Dr Asset / Cr FX revaluation gain'],
  ]),
  ...R('Realized', [
    ['RULE-BOND-SALE', 'Bonds', ALL_BOOKS, 'Dr Settlement account / Cr Realised gain'],
    ['RULE-TBILL-SALE', 'Treasury bills', ALL_BOOKS, 'Dr Settlement account / Cr Realised gain'],
    ['RULE-FX-REALISED', 'FX', ALL_BOOKS, 'Dr Settlement account / Cr Realised gain'],
    ['RULE-DRV-REALISED', 'Derivatives', ALL_BOOKS, 'Dr Settlement account / Cr Realised gain'],
    ['RULE-BOND-OCI-RECYCLE', 'Bonds', 'AmortizedValue books', 'Dr OCI reserve / Cr Realised gain'],
  ]),
  ...R('Impairment', [
    ['RULE-MM-ECL', 'Money market', 'AmortizedValue, AmortizedCost books', 'Dr Impairment charge / Cr Loss allowance'],
    ['RULE-BOND-ECL', 'Bonds', 'AmortizedValue, AmortizedCost books', 'Dr Impairment charge / Cr Loss allowance'],
    ['RULE-TBILL-ECL', 'Treasury bills', 'AmortizedValue, AmortizedCost books', 'Dr Impairment charge / Cr Loss allowance'],
  ]),
  ...R('Fee', [
    ['RULE-MM-FEE', 'Money market', ALL_BOOKS, 'Dr Settlement account / Cr Fee income'],
    ['RULE-BOND-FEE', 'Bonds', ALL_BOOKS, 'Dr Settlement account / Cr Fee income'],
    ['RULE-FX-FEE', 'FX', ALL_BOOKS, 'Dr Settlement account / Cr Fee income'],
    ['RULE-REPO-FEE', 'Repo', ALL_BOOKS, 'Dr Settlement account / Cr Fee income'],
    ['RULE-DRV-FEE', 'Derivatives', ALL_BOOKS, 'Dr Settlement account / Cr Fee income'],
  ]),
  ...R('WHT', [
    ['RULE-MM-WHT', 'Money market', ALL_BOOKS, 'Dr Tax receivable / Cr Interest receivable'],
    ['RULE-BOND-WHT', 'Bonds', ALL_BOOKS, 'Dr Tax receivable / Cr Interest receivable'],
    ['RULE-TBILL-WHT', 'Treasury bills', ALL_BOOKS, 'Dr Tax receivable / Cr Interest receivable'],
    ['RULE-REPO-WHT', 'Repo', ALL_BOOKS, 'Dr Tax receivable / Cr Interest receivable'],
    ['RULE-MM-WHT-TAKING', 'Money market', LIABILITY, 'Dr Interest payable / Cr Tax payable'],
  ]),
];

/* ---------- products and the amounts each carries (22 Dec 2026) ----------
   An event names the products it is raised for; its named amounts come from what those products carry. */
export const EVENT_PRODUCTS = ALL_PRODUCTS;
export const AMOUNT_MEANING = {
  principal: 'Principal',
  interest: 'Interest',
  amortization: 'Amortized discount or premium',
  fair_value_change: 'Change in fair value',
  fx_result: 'Revaluation gain or loss',
  gain: 'Realised gain or loss',
  oci_reserve: 'OCI reserve recycled to profit and loss',
  ecl: 'Change in the loss allowance',
  fee: 'Fee or commission',
  wht: 'Tax withheld',
  penalty: 'Penalty amount',
  coupon: 'Coupon',
  discount: 'Discount at purchase',
  premium: 'Premium at purchase',
  notional: 'Notional',
  settlement_amount: 'Settlement amount',
  margin: 'Margin',
  // 23 Dec 2026: more amounts for Amount to post
  accrued_interest: 'Accrued interest to date',
  ecl_release: 'Release of the loss allowance',
  write_off: 'Amount written off',
  recovery: 'Recovery after write-off',
  unrealised_gain: 'Unrealised gain or loss',
  brokerage: 'Brokerage',
  vat: 'VAT on fees',
};
export const PRODUCT_AMOUNTS = {
  'Money market': ['principal', 'interest', 'accrued_interest', 'amortization', 'fx_result', 'ecl', 'ecl_release', 'write_off', 'recovery', 'fee', 'vat', 'wht', 'penalty'],
  Bonds: ['principal', 'coupon', 'interest', 'accrued_interest', 'discount', 'premium', 'amortization', 'fair_value_change', 'unrealised_gain', 'fx_result', 'gain', 'oci_reserve', 'ecl', 'ecl_release', 'write_off', 'recovery', 'fee', 'brokerage', 'vat', 'wht'],
  'Treasury bills': ['principal', 'discount', 'interest', 'accrued_interest', 'amortization', 'fair_value_change', 'unrealised_gain', 'fx_result', 'gain', 'ecl', 'ecl_release', 'brokerage', 'wht'],
  FX: ['principal', 'settlement_amount', 'fx_result', 'unrealised_gain', 'gain', 'fee', 'brokerage', 'vat'],
  Derivatives: ['notional', 'principal', 'interest', 'accrued_interest', 'fair_value_change', 'unrealised_gain', 'fx_result', 'gain', 'margin', 'fee', 'brokerage'],
  Repo: ['principal', 'interest', 'accrued_interest', 'margin', 'fee', 'vat', 'wht', 'penalty'],
};
// the amount names the chosen products carry, in catalogue order
export const amountsForProducts = (products = []) => Object.keys(AMOUNT_MEANING).filter((n) => products.some((p) => (PRODUCT_AMOUNTS[p] ?? []).includes(n)));
// one product per event (23 Dec 2026); a seeded event takes the first of its module's products that a rule is written for
SEED_EVENTS.forEach((e) => (e.product = productsOfModule(e.sentBy).find((p) => SEED_RULES.some((r) => r.event === e.key && r.product === p)) ?? productsOfModule(e.sentBy)[0] ?? ''));

/* ---------- store ---------- */
let state = { events: SEED_EVENTS, rules: SEED_RULES };
const listeners = new Set();
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
export const useAccEvents = () => useSyncExternalStore(subscribe, () => state);
export const accEventsSnapshot = () => state;
export const findAccEvent = (key) => state.events.find((e) => e.key === key) ?? null;
export const rulesOf = (key, s = state) => s.rules.filter((r) => r.event === key);

// where the event posts: "Every classification", or the classifications it posts in
export const postsIn = (e) => {
  const on = CLASSES.filter((c) => e.treatment[c]?.posted);
  return on.length === CLASSES.length ? 'Every classification' : on.length ? on.join(', ') : 'Nowhere';
};

// the key a new event gets on save: its name in one word (Redeemed early (penalty) → RedeemedEarlyPenalty), kept unique
export const keyFor = (name) => {
  const base = String(name).replace(/[^A-Za-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'Event';
  let key = base;
  for (let n = 2; state.events.some((e) => e.key === key); n += 1) key = `${base}${n}`;
  return key;
};

export const NAME_RE = /^[a-z][a-z0-9_]*$/;
// what a filled-in event is missing, by field
export function eventProblems(v) {
  const e = {};
  if (!v.name.trim()) e.name = 'Give the event a name.';
  if (!v.category) e.category = 'Choose a category.';
  if (!v.sentBy) e.sentBy = 'Choose the module that sends it.';
  if (!v.product) e.product = 'Choose the product.';
  const named = v.amounts.filter((a) => a.name.trim() || a.meaning.trim());
  if (!named.length) e.amounts = 'Add at least one amount.';
  v.amounts.forEach((a, i) => {
    if (!a.name.trim() && !a.meaning.trim()) return;
    if (!a.name.trim()) e[`amount-${i}`] = 'Choose the amount.';
    else if (!NAME_RE.test(a.name.trim())) e[`amount-${i}`] = 'Lower case letters, digits and underscores, no spaces.';
    else if (v.amounts.findIndex((b) => b.name.trim() === a.name.trim()) !== i) e[`amount-${i}`] = 'This name is used twice.';
  });
  CLASSES.forEach((c) => {
    if (!v.treatment[c].where.trim()) e[`where-${c}`] = v.treatment[c].posted ? 'Choose where it goes.' : 'Choose why it is not posted.';
  });
  return e;
}

const clean = (v) => ({ ...v, name: v.name.trim(), description: v.description.trim(), amounts: v.amounts.filter((a) => a.name.trim()).map((a) => ({ name: a.name.trim(), meaning: a.meaning.trim() })) });
export const accEventActions = {
  create(v) {
    const ev = { ...clean(v), key: keyFor(v.name), status: 'Active' };
    set({ events: [...state.events, ev] });
    return ev;
  },
  update(key, v) {
    set({ events: state.events.map((e) => (e.key === key ? { ...e, ...clean(v), key } : e)) });
    return findAccEvent(key);
  },
  retire(key) {
    set({ events: state.events.map((e) => (e.key === key ? { ...e, status: 'Retired' } : e)) });
  },
};

// the New event form opens filled in (forms open prefilled)
export const sampleEvent = () => ({
  name: 'Redeemed early (penalty)',
  description: 'The counterparty repays before maturity and pays a penalty',
  category: 'Settlement',
  sentBy: 'Deals',
  product: 'Money market',
  accounts: [{ name: 'customerAccount', what: 'Customer settlement account', required: true, from: 'Transaction' }],
  amounts: [A('principal', 'Principal repaid'), A('penalty', 'Penalty amount')],
  treatment: all('Fee income'),
});
export const formOf = (e) => ({ name: e.name, description: e.description, category: e.category, sentBy: e.sentBy, product: e.product ?? '', accounts: (e.accounts ?? []).map((a) => ({ ...a })), amounts: e.amounts.map((a) => ({ ...a })), treatment: Object.fromEntries(CLASSES.map((c) => [c, { ...e.treatment[c] }])) });

/* ======================================================================================================================
 * Accounting › Posting Rules (21 Dec 2026, from the user's screenshots; the module's old Accounting Rules page is parked).
 * A posting rule gives the entries for one event on one product. The most specific rule wins: one that names a trading
 * book, then one that names an accounting book, then one with conditions, then the rule for all books.
 * ==================================================================================================================== */
export const RULES_LIST = `${ACC_BASE}?tab=rules`;
export const RULE_NEW_PATH = `${ACC_BASE}/rules/new`;
export const rulePath = (id) => `${ACC_BASE}?tab=rules&rule=${encodeURIComponent(id)}`;
export const ruleEditPath = (id) => `${ACC_BASE}/rules/${encodeURIComponent(id)}?edit=1`;
export const findRule = (id) => state.rules.find((r) => r.id === id) ?? null;

export const RULE_PRODUCTS = ['Money market', 'Bonds', 'Treasury bills', 'FX', 'Derivatives', 'Repo'];
const PRODUCT_CODE = { 'Money market': 'MM', Bonds: 'BOND', 'Treasury bills': 'TBILL', FX: 'FX', Derivatives: 'DRV', Repo: 'REPO' };
// the trading-book products (Static Data › Trading Book) each rule product matches
const BOOK_PRODUCTS_OF = {
  'Money market': ['MM Placement', 'Call Deposit'],
  Bonds: ['FGN Bonds', 'Eurobonds', 'Corporate Bonds'],
  'Treasury bills': ['Treasury Bills'],
  FX: ['FX Spot', 'FX Forward', 'FX Swap', 'NDF', 'FX Option'],
  Derivatives: ['Interest Rate Swap', 'Cross Currency Swap', 'Forward Rate Agreement', 'Futures', 'FX Option'],
  Repo: ['Repo'],
};
// the trading books whose products match the rule's product
export const tradingBooksFor = (product) => (allTradingBooks() ?? []).filter((b) => b.status !== 'Inactive' && (b.products ?? []).some((p) => (BOOK_PRODUCTS_OF[product] ?? []).includes(p)));
export const tradingBookName = (id) => (allTradingBooks() ?? []).find((b) => b.id === id)?.name ?? id;

// the accounting books (Accounting › Accounting Books)
export const accountingBooks = () => getAccounting().books.filter((b) => b.status === 'Active');
export const accBook = (id) => getAccounting().books.find((b) => b.id === id) ?? null;
export const accBookLabel = (b) => (b ? `${b.name} (${b.classification}, ${b.gaap})` : '');

// account roles and the GL account each resolves to in a book (by the rule's product and the book's classification)
export const ACCOUNT_ROLES = ['Asset', 'Settlement account', 'Deposit liability', 'Interest receivable', 'Interest income', 'Interest expense', 'Interest payable', 'Fair value gain', 'OCI reserve', 'FX revaluation gain', 'Realised gain', 'Impairment charge', 'Loss allowance', 'Fee income', 'Tax receivable', 'Tax payable'];
// the GL account a role resolves to in a book (Account Roles' mapping), by the rule's product and the book's classification
export const glFor = (roleName, product, cls) => {
  const r = roleByName(roleName);
  if (!r) return roleName;
  const code = roleGl(r, product, cls);
  if (code === null) return 'Nostro, or the customer account';
  if (!code) return r.resolve === 'one' || cls ? 'Not mapped' : `By ${r.resolve === 'class' ? 'classification' : 'product and classification'}`;
  return glName(code);
};

// the entries most rules for an event use ("Use the standard entries")
const STANDARD = { Nominal: ['Asset', 'Settlement account'], Accrual: ['Interest receivable', 'Interest income'], Amortization: ['Asset', 'Interest income'], InterestSettled: ['Settlement account', 'Interest receivable'], Maturity: ['Settlement account', 'Asset'], MTM: ['Asset', 'Fair value gain'], FXReval: ['Asset', 'FX revaluation gain'], Realized: ['Settlement account', 'Realised gain'], Impairment: ['Impairment charge', 'Loss allowance'], Fee: ['Settlement account', 'Fee income'], WHT: ['Tax receivable', 'Interest receivable'] };
export const standardEntries = (eventKey) => {
  const pair = STANDARD[eventKey];
  const amount = findAccEvent(eventKey)?.amounts[0]?.name ?? '';
  return pair ? [{ side: 'Dr', role: pair[0], amount }, { side: 'Cr', role: pair[1], amount }] : null;
};

// conditions: a field the event carries, a test, a value
export const COND_FIELDS = [
  { key: 'direction', label: 'Deal direction', values: ['Asset', 'Liability'] },
  { key: 'cptyType', label: 'Counterparty type', values: ['Bank', 'Central Bank', 'Corporate', 'Government', 'Individual'] },
  { key: 'currency', label: 'Deal currency', values: ['NGN', 'USD', 'EUR', 'GBP'] },
  { key: 'local', label: 'Local currency deal', values: ['Yes', 'No'] },
];
export const COND_TESTS = ['is', 'is not'];
/* 23 Dec 2026: a condition is a business rule attached from Business Rules ({ br: key }); the rule is used only when each
   attached business rule applies. Field / test / value conditions still read for older records. */
export const brCondName = (key) => findBrRule(key)?.name ?? key;
const condText = (c) => (c.br ? brCondName(c.br) : `${(COND_FIELDS.find((f) => f.key === c.field)?.label ?? c.field).toLowerCase()} ${c.test} ${c.value}`);
export const conditionsText = (r) => (r.conditions.length ? r.conditions.map(condText).join(' and ') : 'None');

// how a rule reads in tables
export const ruleAppliesTo = (r) =>
  [r.books === 'all' ? 'All accounting books' : (accBook(r.books)?.name ?? r.books), r.tradingBook && tradingBookName(r.tradingBook), r.conditions.length && `when ${r.conditions.map(condText).join(' and ')}`].filter(Boolean).join(' · ');
export const ruleEntriesText = (r) => r.entries.map((e) => `${e.side} ${e.role}`).join(' / ');
export const amountMeaning = (eventKey, name) => findAccEvent(eventKey)?.amounts.find((a) => a.name === name)?.meaning ?? AMOUNT_MEANING[name] ?? name;
// Amount to post (23 Dec 2026): the event's own amounts first, then every other amount its product carries
export const amountChoices = (eventKey, product) => {
  const ev = findAccEvent(eventKey);
  const own = (ev?.amounts ?? []).map((a) => ({ value: a.name, label: a.meaning || a.name, hint: 'Carried by the event' }));
  const p = ev?.product || product;
  const more = (PRODUCT_AMOUNTS[p] ?? []).filter((n) => !own.some((o) => o.value === n)).map((n) => ({ value: n, label: AMOUNT_MEANING[n] ?? n, hint: p ? `Carried by ${p.toLowerCase()}` : undefined }));
  return [...own, ...more];
};
// one side's debits equal its credits for every named amount
/* Entries by transaction group (23 Dec 2026, as Posting › Posting rules): each entry carries a group (g, 'A' when absent),
   a % of its named amount (pct, 100 when absent) and its own narration (narr, optional). A group balances when, for each
   named amount, the debit % equals the credit %, so it balances whatever the amounts are. */
export const ENTRY_GROUPS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const groupOf = (e) => e.g || 'A';
export const pctOf = (e) => Number(e.pct ?? 100) || 0;
export const entryGroups = (entries) => ENTRY_GROUPS.filter((g) => entries.some((e) => groupOf(e) === g));
// per named amount, debit % less credit %
export const groupNets = (entries, g) => {
  const n = {};
  entries.filter((e) => groupOf(e) === g && e.amount).forEach((e) => (n[e.amount] = (n[e.amount] ?? 0) + (e.side === 'Dr' ? 1 : -1) * pctOf(e)));
  return n;
};
export const groupBalanced = (entries, g) => Object.values(groupNets(entries, g)).every((x) => Math.abs(x) < 1e-9) && entries.some((e) => groupOf(e) === g && e.side === 'Dr') && entries.some((e) => groupOf(e) === g && e.side === 'Cr');
export const groupTotals = (entries, g) => {
  const rows = entries.filter((e) => groupOf(e) === g);
  return { dr: rows.filter((e) => e.side === 'Dr').reduce((t, e) => t + pctOf(e), 0), cr: rows.filter((e) => e.side === 'Cr').reduce((t, e) => t + pctOf(e), 0) };
};
// Balance it for me: an offsetting line for each amount a group leaves out of balance
export const balanceEntries = (entries) => {
  const out = [...entries];
  entryGroups(entries).forEach((g) => {
    Object.entries(groupNets(entries, g)).forEach(([amount, net]) => {
      if (Math.abs(net) < 1e-9) return;
      out.push({ g, side: net > 0 ? 'Cr' : 'Dr', role: '', amount, pct: Math.abs(net), narr: '' });
    });
  });
  return out;
};
/* How the groups run (23 Dec 2026, as Posting › Posting rules › Release): across groups (order, if a group fails, after the
   core cut-off), then one release set-up per transaction group (mode, wait for the core, auto-retries, funds, release only
   after). rule.run = { order, onFail, cutoff, groups: { A: { mode, wait, retries, funds, after } } }; missing parts read as defaults. */
export const RUN_ORDERS = [
  { value: 'SEQUENTIAL', label: 'One group after another', tag: 'SEQUENTIAL', tagTone: 'blue', words: 'One after another' },
  { value: 'PARALLEL', label: 'All groups at once', tag: 'PARALLEL', tagTone: 'purple', words: 'All at once' },
];
export const RUN_ON_FAIL = [
  { value: 'STOP_AND_HOLD', label: 'Stop and hold the rest', tag: 'STOP_AND_HOLD' },
  { value: 'CONTINUE', label: 'Carry on with the rest', tag: 'CONTINUE' },
  { value: 'COMPENSATE', label: 'Reverse what already posted', tag: 'COMPENSATE' },
];
export const RUN_CUTOFF = [
  { value: 'QUEUE', label: 'Queue for the next window', tag: 'QUEUE' },
  { value: 'NEXT_VALUE_DATE', label: 'Post with the next value date', tag: 'NEXT_VALUE_DATE' },
  { value: 'REJECT', label: 'Refuse the posting', tag: 'REJECT' },
];
export const GROUP_MODES = [
  { value: 'SYNC', label: 'SYNC', hint: 'Synchronous: the caller waits for the core', words: 'Synchronous', long: 'Synchronous — caller waits for the core' },
  { value: 'ASYNC', label: 'ASYNC', hint: 'Asynchronous: released right after the deal step', words: 'Asynchronous', long: 'Asynchronous — released right after the deal step' },
  { value: 'DEFERRED', label: 'DEFERRED', hint: 'Deferred: released in the end-of-day hand-off', words: 'Deferred', long: 'Deferred — released in the end-of-day hand-off' },
  { value: 'MANUAL', label: 'MANUAL', hint: 'Manual: held for an authorised release', words: 'Manual', long: 'Manual — held for an authorised release' },
];
export const GROUP_FUNDS = [
  { value: 'NONE', label: 'No funds check', tag: 'NONE' },
  { value: 'ENQUIRY', label: 'Balance enquiry first', tag: 'ENQUIRY' },
  { value: 'LIEN', label: 'Place a lien first', tag: 'LIEN' },
];
export const GROUP_DEFAULT = { mode: 'SYNC', wait: '30', retries: '0', funds: 'ENQUIRY', after: '' };
export const RUN_DEFAULT = { order: 'SEQUENTIAL', onFail: 'STOP_AND_HOLD', cutoff: 'QUEUE', groups: {} };
export const runOf = (r) => ({ ...RUN_DEFAULT, ...(r.run ?? {}), groups: { ...(r.run?.groups ?? {}) } });
export const groupRunOf = (r, g) => ({ ...GROUP_DEFAULT, ...(r.run?.groups?.[g] ?? {}) });
export const runLabel = (list, value) => list.find((x) => x.value === value)?.label ?? value;
export const modeWordsOf = (m) => GROUP_MODES.find((x) => x.value === m)?.words ?? m;
export const modeLongOf = (m) => GROUP_MODES.find((x) => x.value === m)?.long ?? m;

export const isBalanced = (entries) => {
  const used = entryGroups(entries);
  return used.length > 0 && entries.some((e) => e.amount) && used.every((g) => groupBalanced(entries, g));
};
// the accounting books a rule can post in, with the journal each gets
export const booksForRule = (r) => {
  const ev = findAccEvent(r.event);
  return accountingBooks()
    .filter((b) => (r.books === 'all' || b.id === r.books) && ev?.treatment[b.classification]?.posted)
    .map((b) => ({ ...b, journal: r.entries.map((e) => `${e.side} ${glFor(e.role, r.product, b.classification)}`).join(' / ') }));
};
// what the event does in the chosen book (or in every book), for the note under Where it applies
export const treatmentNote = (eventKey, bookId) => {
  const ev = findAccEvent(eventKey);
  if (!ev) return '';
  if (bookId && bookId !== 'all') {
    const b = accBook(bookId);
    if (!b) return '';
    const t = ev.treatment[b.classification];
    return t?.posted ? `${ev.name} posts in ${b.classification} books. The amount goes to: ${t.where.toLowerCase()}.` : `${ev.name} is not posted in ${b.classification} books: ${t?.where.toLowerCase() ?? 'not set'}.`;
  }
  const on = CLASSES.filter((c) => ev.treatment[c].posted);
  if (!on.length) return `${ev.name} posts in no kind of book.`;
  const where = [...new Set(on.map((c) => ev.treatment[c].where))];
  const kinds = on.length === CLASSES.length ? 'every kind of book' : `${on.join(', ')} books`;
  return where.length === 1 ? `${ev.name} posts in ${kinds}. The amount goes to: ${where[0].toLowerCase()}.` : `${ev.name} posts in ${kinds}. ${on.map((c) => `${c}: ${ev.treatment[c].where.toLowerCase()}`).join('; ')}.`;
};
export const RULE_STATUSES = ['Draft', 'Active', 'Retired'];
export const NEGATIVE = [
  { value: 'swap', label: 'Swap debit and credit', view: 'Debit and credit are swapped' },
  { value: 'minus', label: 'Post as it is, with a minus sign', view: 'Posted with a minus sign' },
];
export const RELEASE = [
  { value: 'once', label: 'Post at once', view: 'Posted at once' },
  { value: 'hold', label: 'Hold each journal for approval', view: 'Each journal held for approval' },
];

export function ruleProblems(v) {
  const e = {};
  const ev = findAccEvent(v.event);
  if (!ev) e.event = 'Choose the event.';
  if (!v.product) e.product = 'Choose the product.';
  if (v.books !== 'all') {
    const b = accBook(v.books);
    if (!b) e.books = 'Choose the accounting book.';
    else if (ev && !ev.treatment[b.classification]?.posted) e.books = `${ev.name} is not posted in ${b.classification} books.`;
  }
  if (v.entries.length < 2) e.entries = 'Add at least one debit and one credit.';
  v.entries.forEach((x, i) => {
    if (!x.role || !x.amount) e[`entry-${i}`] = 'Pick the account role and the amount.';
    else if (!(pctOf(x) > 0)) e[`entry-${i}`] = 'The % must be above zero.';
  });
  if (!e.entries && !isBalanced(v.entries)) e.entries = 'Each transaction group must balance: for each amount, as much debited as credited.';
  if (!v.name.trim()) e.name = 'Give the rule a name.';
  if (!v.effective) e.effective = 'Choose the date the rule applies from.';
  if (!v.narration.trim()) e.narration = 'Write the narration.';
  return e;
}

const ruleIdFor = (v) => {
  const base = `RULE-${PRODUCT_CODE[v.product] ?? 'X'}-${String(v.event).toUpperCase()}`;
  let id = base;
  for (let n = 2; state.rules.some((r) => r.id === id); n += 1) id = `${base}-${n}`;
  return id;
};
const cleanRule = (v) => ({ ...v, name: v.name.trim(), narration: v.narration.trim(), conditions: v.conditions.filter((c) => c.br || (c.field && c.value)), entries: v.entries.map((x) => ({ ...x })) });
export const ruleActions = {
  // status: 'Draft' from Save as draft, 'Active' from Submit
  create(v, status = 'Active') {
    const r = { ...cleanRule(v), id: ruleIdFor(v), createdBy: 'Pamela Ogochukwu', status };
    set({ rules: [...state.rules, r] });
    return r;
  },
  update(id, v, status) {
    set({ rules: state.rules.map((r) => (r.id === id ? { ...r, ...cleanRule(v), id, ...(status ? { status } : {}) } : r)) });
  },
  retire(id) {
    set({ rules: state.rules.map((r) => (r.id === id ? { ...r, status: 'Retired' } : r)) });
  },
};
// the default name: "Expected credit loss: Money market in MoneyMarket_AMC"
export const defaultRuleName = (v) => {
  const ev = findAccEvent(v.event);
  if (!ev || !v.product) return '';
  const b = v.books !== 'all' ? accBook(v.books) : null;
  return `${ev.name}: ${v.product}${b ? ` in ${b.name}` : ''}`;
};
// New posting rule opens filled in (forms open prefilled)
export const sampleRule = (pre = {}) => {
  const v = { event: 'Impairment', product: 'Money market', books: 'ACB-003', tradingBook: '', conditions: [], entries: standardEntries('Impairment'), negative: 'swap', release: 'once', name: '', effective: '2026-12-21', narration: '{event} · {deal}' };
  // opened from an accounting book's gap (?event=&product=&book=): that event, product and book
  if (pre.event && findAccEvent(pre.event)) Object.assign(v, { event: pre.event, entries: standardEntries(pre.event) ?? v.entries });
  if (pre.product && RULE_PRODUCTS.includes(pre.product)) v.product = pre.product;
  if (pre.book && accBook(pre.book)) v.books = pre.book;
  // the event names its product (23 Dec 2026), so the rule takes the event's product
  v.product = findAccEvent(v.event)?.product || v.product;
  return { ...v, name: defaultRuleName(v) };
};
export const ruleFormOf = (r) => ({ run: runOf(r), event: r.event, product: r.product, books: r.books, tradingBook: r.tradingBook, conditions: r.conditions.map((c) => ({ ...c })), entries: r.entries.map((x) => ({ ...x })), negative: r.negative, release: r.release, name: r.name, effective: r.effective, narration: r.narration });

// ---------- for Accounting Books (21 Dec 2026) ----------
// the rule products a trading book carries (its products, in posting-rule terms)
export const ruleProductsOf = (tradingBook) => RULE_PRODUCTS.filter((p) => (BOOK_PRODUCTS_OF[p] ?? []).some((x) => (tradingBook?.products ?? []).includes(x)));
// the rule the engine uses for an event and product in an accounting book: one that names the book, else the one for all books
export const ruleForBook = (eventKey, product, bookId) => {
  const live = state.rules.filter((r) => r.status === 'Active' && r.event === eventKey && r.product === product && !r.tradingBook && !r.conditions.length);
  return live.find((r) => r.books === bookId) ?? live.find((r) => r.books === 'all') ?? null;
};

/* ---------- Account roles (Accounting › Account Roles, 21 Dec 2026) ----------
 * A posting rule names account roles, not GL accounts. Each role is mapped here to the GL account it means:
 * one account in every book, one per classification, one per product and classification, or the deal's settlement instruction. */
export const ROLES_LIST = `${ACC_BASE}?tab=roles`;
export const ROLE_NEW_PATH = `${ACC_BASE}/roles/new`;
export const rolePath = (code) => `${ACC_BASE}/roles/${encodeURIComponent(code)}`;
export const roleEditPath = (code) => `${rolePath(code)}?edit=1`;

// the general ledger accounts a role can map to
export const GL_ACCOUNTS = [
  ['11100', 'Placements with banks – FVTPL'], ['11200', 'Placements with banks – FVOCI'], ['11300', 'Placements with banks – amortized cost'],
  ['12100', 'Investment securities – FVTPL'], ['12200', 'Investment securities – FVOCI'], ['12300', 'Investment securities – amortized cost'],
  ['13100', 'Treasury bills – FVTPL'], ['13200', 'Treasury bills – FVOCI'], ['13300', 'Treasury bills – amortized cost'],
  ['14100', 'FX position – FVTPL'], ['14200', 'FX position – FVOCI'], ['14300', 'FX position – amortized cost'],
  ['15100', 'Derivative assets – FVTPL'], ['15200', 'Derivative assets – FVOCI'], ['15300', 'Derivative assets – amortized cost'],
  ['17100', 'Reverse repo receivables – FVTPL'], ['17300', 'Reverse repo receivables – amortized cost'],
  ['10100', 'Nostro accounts'], ['16100', 'Interest receivable'], ['16500', 'Withholding tax receivable'],
  ['19200', 'Loss allowance – FVOCI'], ['19300', 'Loss allowance – amortized cost'],
  ['20100', 'Customer accounts control'], ['21100', 'Deposits from banks'], ['26100', 'Interest payable'], ['26500', 'Withholding tax payable'],
  ['31100', 'OCI fair value reserve'],
  ['40100', 'Interest income'], ['41010', 'Trading income – fair value gains'], ['41020', 'Trading income – fair value losses'],
  ['41500', 'FX revaluation gain'], ['42010', 'Gain on disposal'], ['43100', 'Fee and commission income'],
  ['50100', 'Impairment charge'], ['51100', 'Interest expense'],
].map(([code, name]) => ({ code, name }));
export const glName = (code) => GL_ACCOUNTS.find((g) => g.code === code)?.name ?? code;
export const glLabel = (code) => (code ? `${code} · ${glName(code)}` : 'Not used');

export const RESOLVE = [
  { value: 'one', label: 'One account in every book', hint: 'The same GL account in every book.' },
  { value: 'class', label: 'By classification', hint: 'A different GL account for each classification.' },
  { value: 'productClass', label: 'By product and classification', hint: 'A different GL account for each product and each classification.' },
  { value: 'ssi', label: "From the deal's settlement instruction", hint: "The nostro when the deal settles with a bank; the customer's own account when it settles through one." },
];
export const resolveLabel = (v) => RESOLVE.find((r) => r.value === v)?.label ?? v;
export const ROLE_STATUSES = ['Active', 'Retired'];
const SSI_TEXT = 'Nostro, or the customer account';

// the Asset role, per product and classification
const ASSET_GL = { 'Money market': '11', Bonds: '12', 'Treasury bills': '13', FX: '14', Derivatives: '15', Repo: '17' };
const CLS_SUFFIX = { Trading: '100', FairValue: '100', AmortizedValue: '200', AmortizedCost: '300' };
const assetMap = () =>
  Object.fromEntries(RULE_PRODUCTS.map((p) => [p, Object.fromEntries(CLASSES.map((c) => {
    const code = `${ASSET_GL[p]}${CLS_SUFFIX[c]}`;
    return [c, GL_ACCOUNTS.some((g) => g.code === code) ? code : `${ASSET_GL[p]}${c === 'AmortizedCost' ? '300' : '100'}`];
  }))]));
const role = (code, name, description, resolve, gl) => ({ code, name, description, resolve, gl, status: 'Active', createdBy: 'Pamela Ogochukwu' });
const SEED_ROLES = [
  role('ASSET', 'Asset', 'The balance sheet account that carries the deal', 'productClass', assetMap()),
  role('NOSTRO', 'Settlement account', "Cash paid or received on settlement: the nostro, or the customer's own account", 'ssi', { nostro: '10100', customer: '20100' }),
  role('DEP_LIAB', 'Deposit liability', 'Money taken from banks and customers', 'one', '21100'),
  role('INT_REC', 'Interest receivable', 'Interest earned and not yet received', 'one', '16100'),
  role('INT_INC', 'Interest income', 'Interest and amortization earned', 'one', '40100'),
  role('INT_EXP', 'Interest expense', 'Interest owed on money taken', 'one', '51100'),
  role('INT_PAY', 'Interest payable', 'Interest owed and not yet paid', 'one', '26100'),
  role('FV_PL', 'Fair value gain', 'Fair value change taken to profit or loss', 'one', '41010'),
  role('OCI', 'OCI reserve', 'Fair value change held in equity', 'one', '31100'),
  role('FX_PL', 'FX revaluation gain', 'Foreign currency revaluation result', 'one', '41500'),
  role('GAIN', 'Realised gain', 'Gain when a deal is sold or matures', 'one', '42010'),
  role('ECL_EXP', 'Impairment charge', 'Expected credit loss expense', 'one', '50100'),
  role('ECL_ALLOW', 'Loss allowance', 'Where the expected credit loss allowance is held', 'class', { Trading: '', FairValue: '', AmortizedValue: '19200', AmortizedCost: '19300' }),
  role('FEE_INC', 'Fee income', 'Fees and commissions earned', 'one', '43100'),
  role('WHT_REC', 'Tax receivable', 'Tax deducted at source, to be recovered', 'one', '16500'),
  role('WHT_PAY', 'Tax payable', 'Tax deducted from interest paid, owed to the tax office', 'one', '26500'),
];
state = { ...state, roles: SEED_ROLES };

export const findRole = (code) => state.roles.find((r) => r.code === code) ?? null;
export const roleByName = (name) => state.roles.find((r) => r.name === name) ?? null;
export const activeRoleNames = () => state.roles.filter((r) => r.status === 'Active').map((r) => r.name);
export const rulesUsingRole = (r, s = state) => s.rules.filter((x) => x.entries.some((e) => e.role === r.name));
// the GL account code a role resolves to for a product in a book of this classification ('' when not used, null for the settlement instruction)
export const roleGl = (r, product, cls) => {
  if (!r) return '';
  if (r.resolve === 'ssi') return null;
  if (r.resolve === 'one') return r.gl ?? '';
  if (r.resolve === 'class') return cls ? (r.gl?.[cls] ?? '') : '';
  return product && cls ? (r.gl?.[product]?.[cls] ?? '') : '';
};
// "20 of 24 mapped", or the one account
export const roleGlSummary = (r) => {
  if (r.resolve === 'ssi') return SSI_TEXT;
  if (r.resolve === 'one') return r.gl ? glLabel(r.gl) : 'Not mapped';
  const cells = r.resolve === 'class' ? CLASSES.map((c) => r.gl?.[c]) : RULE_PRODUCTS.flatMap((p) => CLASSES.map((c) => r.gl?.[p]?.[c]));
  return `${cells.filter(Boolean).length} of ${cells.length} mapped`;
};

export function roleProblems(v, exceptCode) {
  const e = {};
  if (!v.name.trim()) e.name = 'Give the role a name.';
  else if (state.roles.some((r) => r.code !== exceptCode && r.name.toLowerCase() === v.name.trim().toLowerCase())) e.name = 'Another account role has this name.';
  if (!v.resolve) e.resolve = 'Choose how the role is resolved.';
  if (v.resolve === 'one' && !v.one) e.one = 'Choose the GL account.';
  if (v.resolve === 'class' && !CLASSES.some((c) => v.byClass[c])) e.byClass = 'Map at least one classification.';
  if (v.resolve === 'ssi' && !v.ssi.nostro) e.ssiNostro = 'Choose the nostro GL account.';
  if (v.resolve === 'ssi' && !v.ssi.customer) e.ssiCustomer = 'Choose the customer accounts control account.';
  if (v.resolve === 'productClass' && !RULE_PRODUCTS.some((p) => CLASSES.some((c) => v.byProduct[p]?.[c]))) e.byProduct = 'Map at least one product and classification.';
  return e;
}
const codeFor = (name) => {
  const base = name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'ROLE';
  let code = base;
  for (let n = 2; state.roles.some((r) => r.code === code); n += 1) code = `${base}_${n}`;
  return code;
};
const glOf = (v) => (v.resolve === 'one' ? v.one : v.resolve === 'class' ? { ...v.byClass } : v.resolve === 'productClass' ? JSON.parse(JSON.stringify(v.byProduct)) : { ...v.ssi });
const emptyByClass = () => Object.fromEntries(CLASSES.map((c) => [c, '']));
const emptyByProduct = () => Object.fromEntries(RULE_PRODUCTS.map((p) => [p, emptyByClass()]));
export const roleActions = {
  create(v) {
    const r = { code: codeFor(v.name), name: v.name.trim(), description: v.description.trim(), resolve: v.resolve, gl: glOf(v), status: 'Active', createdBy: 'Pamela Ogochukwu' };
    set({ roles: [...state.roles, r] });
    return r;
  },
  // a new name follows into every rule that uses the role
  update(code, v) {
    const old = findRole(code);
    const name = v.name.trim();
    set({
      roles: state.roles.map((r) => (r.code === code ? { ...r, name, description: v.description.trim(), resolve: v.resolve, gl: glOf(v) } : r)),
      rules: old && old.name !== name ? state.rules.map((x) => ({ ...x, entries: x.entries.map((e) => (e.role === old.name ? { ...e, role: name } : e)) })) : state.rules,
    });
  },
  retire(code) {
    set({ roles: state.roles.map((r) => (r.code === code ? { ...r, status: 'Retired' } : r)) });
  },
};
// New account role opens filled in
export const sampleRole = () => ({ name: 'Fair value losses', description: 'Loss side of a fair value change, for rules that post gains and losses to separate accounts', resolve: 'one', one: '41020', byClass: emptyByClass(), byProduct: emptyByProduct(), ssi: { nostro: '10100', customer: '20100' } });
export const roleFormOf = (r) => ({
  name: r.name,
  description: r.description,
  resolve: r.resolve,
  one: r.resolve === 'one' ? (r.gl ?? '') : '',
  byClass: r.resolve === 'class' ? { ...emptyByClass(), ...r.gl } : emptyByClass(),
  byProduct: r.resolve === 'productClass' ? Object.fromEntries(RULE_PRODUCTS.map((p) => [p, { ...emptyByClass(), ...(r.gl?.[p] ?? {}) }])) : emptyByProduct(),
  ssi: r.resolve === 'ssi' ? { nostro: r.gl?.nostro ?? '', customer: r.gl?.customer ?? '' } : { nostro: '10100', customer: '20100' },
});
