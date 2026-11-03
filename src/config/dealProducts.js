import { pairLabel, pairsStore } from '../data/currencyPairs.js';

/*
 * The deal product catalogue for Operation › My Deals and Batch Deals: categories, products (each with its
 * reference prefix), sub-products and the approval queues. For now every product captures deals on the
 * Zero Coupon / Treasury Bill form (the deals module owns that form); a product keeps only its own name,
 * category, reference prefix and sub-product list until its own screens are supplied.
 */

export const DEAL_CATEGORIES = [
  { id: 'fx', name: 'Foreign Exchange' },
  { id: 'fi', name: 'Fixed Income' },
  { id: 'mm', name: 'Money Market' },
  { id: 'deriv', name: 'Derivatives' },
  { id: 'funds', name: 'Funds & Fees' },
  { id: 'equity', name: 'Equity' },
];

// [id, name, category, reference prefix, kind of sub-product list]
const PRODUCT_ROWS = [
  ['fx-spot', 'Spot', 'fx', 'FXS', 'pairs'],
  ['fx-forward', 'Forward', 'fx', 'FXF', 'pairs'],
  ['fx-swap', 'FX Swap', 'fx', 'FXW', 'pairs'],
  ['zcb', 'Zero Coupon Bonds', 'fi', 'ZCB', 'bills'],
  ['fgn-bond', 'FGN Bond', 'fi', 'FGN', 'bonds'],
  ['commercial-paper', 'Commercial Paper', 'fi', 'CPP', 'notes'],
  ['deposit', 'Deposit / Placement / Taking', 'mm', 'MMP', 'terms'],
  ['interbank-call', 'Interbank Call', 'mm', 'IBC', 'terms'],
  ['sdf', 'SDF Placement', 'mm', 'SDF', 'cbn'],
  ['repo', 'Repo Agreement', 'mm', 'RP', 'cbn'],
  ['irs', 'Interest Rate Swap', 'deriv', 'IRS', 'rates'],
  ['fra', 'Forward Rate Agreement', 'deriv', 'FRA', 'rates'],
  ['mutual-fund', 'Mutual Fund', 'funds', 'MFD', 'funds'],
  ['fee', 'Fee', 'funds', 'FEE', 'fees'],
  ['equity-buy', 'Equity Purchase', 'equity', 'EQB', 'equities'],
  ['equity-sell', 'Equity Sale', 'equity', 'EQS', 'equities'],
];
export const DEAL_PRODUCTS = PRODUCT_ROWS.map(([id, name, category, prefix, list]) => ({ id, name, category, prefix, list }));
export const findProduct = (id) => DEAL_PRODUCTS.find((p) => p.id === id);
export const productsIn = (category) => DEAL_PRODUCTS.filter((p) => p.category === category);
export const categoryOf = (product) => DEAL_CATEGORIES.find((c) => c.id === findProduct(product)?.category);

const YEAR = 2026;
const plusDays = (days) => {
  const d = new Date(`${YEAR}-11-03T00:00:00`);
  d.setDate(d.getDate() + days);
  // the local calendar date (toISOString would shift it a day back east of UTC)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Sub-products, built from data the app already has. Facts (`rate`, `maturityDate`, `issuer`, `issue`,
// `currency`) pre-fill the deal form; a missing fact simply leaves that field free.
const FIXED_LISTS = {
  // "Treasury Bill" keeps the old NTB 91-day id so saved deals still resolve
  bills: [
    { id: 'ntb-91', name: 'Treasury Bill', rate: 17.5, maturityDate: plusDays(91), issuer: 'Federal Government of Nigeria', issue: 'Treasury Bill', currency: 'NGN' },
    { id: 'ntb-182', name: 'NTB 182-day', rate: 18.25, maturityDate: plusDays(182), issuer: 'Federal Government of Nigeria', issue: 'Treasury Bill', currency: 'NGN' },
    { id: 'ntb-364', name: 'NTB 364-day', rate: 19.1, maturityDate: plusDays(364), issuer: 'Federal Government of Nigeria', issue: 'Treasury Bill', currency: 'NGN' },
  ],
  bonds: [
    { id: 'fgn-2029', name: 'FGN APR 2029', rate: 14.55, maturityDate: '2029-04-26', issuer: 'Federal Government of Nigeria', issue: 'FGN Bond', currency: 'NGN' },
    { id: 'fgn-2034', name: 'FGN MAR 2034', rate: 15.45, maturityDate: '2034-03-18', issuer: 'Federal Government of Nigeria', issue: 'FGN Bond', currency: 'NGN' },
  ],
  notes: [
    { id: 'cp-dangote-270', name: 'Dangote Cement CP 270-day', rate: 21.0, maturityDate: plusDays(270), issuer: 'Dangote Cement Plc', issue: 'Commercial Paper', currency: 'NGN' },
    { id: 'cp-mtn-180', name: 'MTN Nigeria CP 180-day', rate: 20.25, maturityDate: plusDays(180), issuer: 'MTN Nigeria Communications Plc', issue: 'Commercial Paper', currency: 'NGN' },
  ],
  terms: [
    { id: 'term-overnight', name: 'Overnight', rate: 26.5, maturityDate: plusDays(1), currency: 'NGN' },
    { id: 'term-30', name: '30 days', rate: 24.75, maturityDate: plusDays(30), currency: 'NGN' },
    { id: 'term-90', name: '90 days', rate: 23.5, maturityDate: plusDays(90), currency: 'NGN' },
  ],
  cbn: [
    { id: 'cbn-sdf', name: 'CBN Standing Deposit Facility', rate: 25.75, maturityDate: plusDays(1), issuer: 'Central Bank of Nigeria', currency: 'NGN' },
    { id: 'cbn-slf', name: 'CBN Standing Lending Facility', rate: 30.75, maturityDate: plusDays(1), issuer: 'Central Bank of Nigeria', currency: 'NGN' },
  ],
  rates: [
    { id: 'rate-nibor-3m', name: 'NIBOR 3M', rate: 27.1, currency: 'NGN' },
    { id: 'rate-sofr-3m', name: 'SOFR 3M', rate: 4.32, currency: 'USD' },
    { id: 'rate-sonia-3m', name: 'SONIA 3M', rate: 4.7, currency: 'GBP' },
  ],
  funds: [
    { id: 'fund-money-market', name: 'Meristem Money Market Fund', currency: 'NGN' },
    { id: 'fund-equity', name: 'Meristem Equity Market Fund', currency: 'NGN' },
  ],
  fees: [
    { id: 'fee-arrangement', name: 'Arrangement Fee', currency: 'NGN' },
    { id: 'fee-brokerage', name: 'Brokerage Fee', currency: 'NGN' },
  ],
  equities: [
    { id: 'eq-dangcem', name: 'DANGCEM', issuer: 'Dangote Cement Plc', currency: 'NGN' },
    { id: 'eq-mtnn', name: 'MTNN', issuer: 'MTN Nigeria Communications Plc', currency: 'NGN' },
    { id: 'eq-zenithbank', name: 'ZENITHBANK', issuer: 'Zenith Bank Plc', currency: 'NGN' },
  ],
};

// FX sub-products are the active currency pairs from Static Data › Currency Pairs
const pairSubProducts = () =>
  pairsStore
    .getAll()
    .filter((p) => p.status === 'Active')
    .map((p) => ({ id: `pair-${p.id}`, name: pairLabel(p), currency: p.base }));

export const subProductsFor = (productId) => {
  const product = findProduct(productId);
  if (!product) return [];
  return product.list === 'pairs' ? pairSubProducts() : FIXED_LISTS[product.list] ?? [];
};
export const findSubProduct = (productId, subId) => subProductsFor(productId).find((s) => s.id === subId);

/* ---------- approval queues ---------- */

// Every deal starts at FO Input; the rest of the path depends on the category
export const DEAL_QUEUES = {
  fi: ['FO Input', 'CIO Approve', 'BO Authorizer', 'Internal Control', 'Management Sign-off'],
  fx: ['FO Input', 'Middle Office Auth.', 'BO Input', 'BO Authorizer', 'Settlement Desk'],
  mm: ['FO Input', 'BO Authorizer', 'Internal Control', 'Settlement Desk'],
  deriv: ['FO Input', 'Middle Office Auth.', 'Risk Review', 'BO Authorizer', 'Internal Control', 'Management Sign-off'],
  // categories without their own path yet follow Fixed Income's
  funds: ['FO Input', 'CIO Approve', 'BO Authorizer', 'Internal Control', 'Management Sign-off'],
  equity: ['FO Input', 'CIO Approve', 'BO Authorizer', 'Internal Control', 'Management Sign-off'],
};
export const queuesFor = (productId) => DEAL_QUEUES[findProduct(productId)?.category] ?? DEAL_QUEUES.fi;

export const BATCH_QUEUES = ['FO Input', 'BO Authorizer', 'Internal Control', 'Management Sign-off'];

// Statuses that are still in the workflow (shown on Home › Workflow and open to approval)
export const IN_WORKFLOW = ['Submitted', 'Pending', 'Rejected'];

/* ---------- addresses ---------- */

// References hold a slash (ZCB2026/0000001); in an address it's written with a dash (ZCB2026-0000001)
export const refToSlug = (ref) => String(ref).replace('/', '-');
export const slugToRef = (slug) => String(slug).replace(/^([A-Z]+\d{4})-/, '$1/');

export const DEALS_BASE = '/operation/my-deals';
export const BATCHES_BASE = '/operation/batch-deals';
export const dealPath = (ref) => `${DEALS_BASE}/${refToSlug(ref)}`;
export const dealReviewPath = (ref) => `/workflow/deals/${refToSlug(ref)}`;
export const batchPath = (ref) => `${BATCHES_BASE}/${refToSlug(ref)}`;
export const batchReviewPath = (ref) => `/workflow/batch-deals/${refToSlug(ref)}`;

/* ---------- the deal form: Zero Coupon / Treasury Bill (every product uses it until its own is supplied) ---------- */

export const DIRECTIONS = ['Buy', 'Sell'];
export const TRADING_BOOKS = ['HFT 1', 'HFT 2', 'HFT 3', 'HFT 4', 'HFT 5', 'HFT 6', 'IGN', 'Treasury Financial Position'];
export const INVESTMENT_TYPES = ['Held to Maturity', 'Held for Trade', 'Available For Sale'];
export const PROCESS_ACTIONS = ['Treasury Input'];
export const DEAL_CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR'];

// Counterparty: an individual, a bank or a corporate organization (legal entity type), lifecycle Enabled
export const COUNTERPARTY_TYPES = ['IND', 'BANK', 'CORP'];
export const isCounterparty = (e) => COUNTERPARTY_TYPES.includes(e.typeCode) && e.lifecycle === 'Enabled';

// Cashflow accounts (Charge / Settlement): active accounts in the settlement currency owned by the trading
// book's legal entity (by short name). Every trading book above is booked by Meristem Securities.
export const TRADING_BOOK_OWNER = Object.fromEntries(TRADING_BOOKS.map((b) => [b, 'MERISTEM']));

/*
 * Deal Terms, in order. type: readonly | text | counterparty | select | date | amount | percent | calc | textarea.
 * `group` is the titled card it sits in on the stacked layout; `message` is the required-field error.
 */
export const TREASURY_BILL_FORM = {
  id: 'treasury-bill',
  groups: [
    { id: 'basic', title: 'Basic Info' },
    { id: 'pricing', title: 'Amounts and Pricing' },
    { id: 'booking', title: 'Booking and Settlement' },
  ],
  terms: [
    { key: 'dealType', label: 'Deal Type', type: 'readonly', group: 'basic' },
    { key: 'commonReference', label: 'Common Reference', type: 'text', group: 'basic' },
    { key: 'counterparty', label: 'Counterparty', type: 'counterparty', required: true, message: 'Choose counterparty.', group: 'basic' },
    { key: 'direction', label: 'Direction', type: 'select', options: DIRECTIONS, required: true, message: 'Choose direction.', group: 'basic' },
    { key: 'tradeDate', label: 'Trade Date', type: 'date', required: true, message: 'Enter trade date.', group: 'booking' },
    { key: 'settlementDate', label: 'Settlement Date', type: 'date', required: true, message: 'Enter settlement date.', group: 'booking' },
    { key: 'faceValue', label: 'Face Value', type: 'amount', required: true, message: 'Enter face value.', group: 'pricing' },
    { key: 'discountRate', label: 'Discount Rate (%)', type: 'percent', required: true, message: 'Enter discount rate.', group: 'pricing' },
    { key: 'price', label: 'Price', type: 'calc', required: true, group: 'pricing' },
    { key: 'discountedNominal', label: 'Discounted Nominal', type: 'calc', required: true, group: 'pricing' },
    { key: 'dealNotes', label: 'Deal Notes', type: 'textarea', required: true, message: 'Enter deal notes.', group: 'basic' },
    { key: 'tradingBook', label: 'Trading Book (Dealer)', type: 'select', options: TRADING_BOOKS, required: true, message: 'Choose trading book.', group: 'booking' },
    { key: 'investmentType', label: 'Investment Type', type: 'select', options: INVESTMENT_TYPES, required: true, message: 'Choose investment type.', group: 'booking' },
    { key: 'processAction', label: 'Process Action', type: 'select', options: PROCESS_ACTIONS, required: true, message: 'Choose process action.', group: 'booking' },
  ],
  // Deal Records › Documents
  documents: [
    { id: 'management-approval', name: 'Management Approval', required: true, message: 'Upload management approval.' },
    { id: 'deal-slip', name: 'Deal Slip' },
    { id: 'counterparty-confirmation', name: 'Counterparty Confirmation' },
    { id: 'payment-instruction', name: 'Payment Instruction' },
  ],
  // Deal Records › Charges (none configured yet)
  charges: [],
};

// The form a product captures deals on
export const formFor = () => TREASURY_BILL_FORM;
