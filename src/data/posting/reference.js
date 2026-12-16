/*
 * Operation › Deals › Posting — reference data (Posting Module Build Spec, 14 Dec 2026, §5 and §8.4).
 * There is no GL accounts screen in this module: accounts and the product GL mapping are read from the bank's chart of
 * accounts, which is kept outside Posting (synchronised from core banking).
 */
export const POSTING_BASE = '/posting';

// the two people of the demonstration (§3, §17); in the product the user comes from sign-in
export const PEOPLE = { MAKER: 'Pamela Ogochukwu', APPROVER: 'Femi Adeyemi' };
export const ROLE_OF = { [PEOPLE.MAKER]: 'Accounts officer', [PEOPLE.APPROVER]: 'Financial controller' };

export const MODULES = ['Deals', 'EOD Operations', 'Cashflow engine'];
export const PRODUCTS = ['Money Market', 'Reverse repo', 'Repo', 'FX Spot', 'FX Forward', 'FX Swap', 'Bonds', 'Treasury Bills'];

// the accounting attributes an event carries (the same lists as the accounting event): type, category, property,
// retroactivity, booking method, prompt and the deal steps that trigger it
export const EVENT_TYPES = ['Accrual', 'MTM', 'Nominal', 'Interest'];
export const EVENT_CATEGORIES = ['INVENTORY', 'BALANCE', 'OFF', 'PHYSICAL', 'REALIZED'];
export const EVENT_PROPERTIES = ['NONE', 'BOOK_CANCEL', 'BOOK_ZERO', 'NET', 'UNNET', 'PAYMENT', 'STOCK'];
export const RETROACTIVITY = ['None', 'Closing Period', 'Full', 'Account Closing Date', 'Current', 'Entered Date'];
export const BOOKING_METHODS = ['N/A', 'Incremental', 'Reversal'];
export const PROMPTS = ['Real time', 'EOD (batch)', 'Manual'];
export const TRIGGERS = ['TRADE_CREATION', 'TRADE_VALUATION', 'POSITION_VALUATION', 'PAYMENT', 'TRADE_TERMINATION', 'SETTLEMENT', 'FX_REVALUATION', 'IMPAIRMENT', 'MATURITY'];
export const triggerLabel = (t) => (t.startsWith('FX_') ? `FX ${t.slice(3).toLowerCase().replace(/_/g, ' ')}` : t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, ' '));
/* the services a deal of each product can go through (16 Dec 2026): the deal view's Manage service ones for every
   product (Amend, Adjust, Cancel, Liquidate, Revaluate, Confirm), plus each product's own. An event is raised by one or more of them. */
const BASE_SERVICES = ['New deal', 'Amend', 'Adjust', 'Cancel', 'Liquidate', 'Revaluate', 'Confirm'];
export const SERVICES_BY_PRODUCT = {
  'Money Market': ['Rollover', 'Top-up', 'Interest payment', 'Early termination', 'Maturity'],
  'Reverse repo': ['Rollover', 'Margin call', 'Early termination', 'Maturity'],
  Repo: ['Rollover', 'Margin call', 'Early termination', 'Maturity'],
  'FX Spot': ['Settlement'],
  'FX Forward': ['Early take-up', 'Extension', 'Settlement'],
  'FX Swap': ['Near leg settlement', 'Far leg settlement', 'Early take-up'],
  Bonds: ['Coupon payment', 'Partial redemption', 'Redemption', 'Maturity'],
  'Treasury Bills': ['Rediscount', 'Maturity'],
};
export const servicesFor = (product) => [...BASE_SERVICES, ...(SERVICES_BY_PRODUCT[product] ?? [])];
// the deal step behind each service (what the engine listens for)
const SERVICE_TRIGGER = { 'New deal': 'TRADE_CREATION', Amend: 'TRADE_CREATION', Adjust: 'TRADE_CREATION', Cancel: 'TRADE_TERMINATION', Liquidate: 'TRADE_TERMINATION', 'Early termination': 'TRADE_TERMINATION', Revaluate: 'TRADE_VALUATION', Confirm: 'TRADE_CREATION', Maturity: 'MATURITY', Redemption: 'MATURITY', 'Partial redemption': 'PAYMENT', 'Coupon payment': 'PAYMENT', 'Interest payment': 'PAYMENT', Settlement: 'SETTLEMENT', 'Near leg settlement': 'SETTLEMENT', 'Far leg settlement': 'SETTLEMENT', 'Early take-up': 'SETTLEMENT' };
export const triggersOf = (services) => [...new Set((services ?? []).map((x) => SERVICE_TRIGGER[x] ?? 'TRADE_CREATION'))];
// events set up before services were named: read them from the deal steps that trigger them
const TRIGGER_SERVICE = { TRADE_CREATION: 'New deal', MATURITY: 'Maturity', SETTLEMENT: 'Settlement', TRADE_TERMINATION: 'Liquidate', PAYMENT: 'Interest payment', TRADE_VALUATION: 'Revaluate', POSITION_VALUATION: 'Revaluate', FX_REVALUATION: 'Revaluate', IMPAIRMENT: 'Revaluate' };
export const servicesOf = (e) => (e?.services?.length ? e.services : [...new Set((e?.triggers ?? []).map((t) => TRIGGER_SERVICE[t]).filter(Boolean))]);

// the start of an event key for each product; the rest comes from the event name
export const KEY_PREFIX = { 'Money Market': 'mm', 'Reverse repo': 'repo.reverse', Repo: 'repo', 'FX Spot': 'fx.spot', 'FX Forward': 'fx.fwd', 'FX Swap': 'fx.swap', Bonds: 'bond', 'Treasury Bills': 'tbill' };
export const keyFrom = (product, name, taken = []) => {
  const words = String(name ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/).filter((w) => w && !['a', 'an', 'the', 'at', 'of', 'on', 'to', 'and', 'by'].includes(w));
  const prefix = KEY_PREFIX[product] ?? 'event';
  const own = words.filter((w) => !prefix.split('.').includes(w));
  if (!own.length) return '';
  let tail = own.slice(0, 3).join('-');
  if (/^\d/.test(tail)) tail = `n${tail}`;
  const base = `${prefix}.${tail}`;
  let key = base;
  for (let n = 2; taken.includes(key); n += 1) key = `${base}-${n}`;
  return key;
};

// the chart of accounts as Posting reads it: code, name, type, currency, status
export const ACCOUNTS = [
  { code: '10110001', name: 'Nostro – settlement (NGN)', type: 'Asset', ccy: 'NGN', status: 'Active' },
  { code: '10110002', name: 'Nostro – foreign currency', type: 'Asset', ccy: 'USD', status: 'Active' },
  { code: '10310001', name: 'Money market placements', type: 'Asset', ccy: 'NGN', status: 'Active' },
  { code: '10410001', name: 'Interest receivable', type: 'Asset', ccy: 'NGN', status: 'Active' },
  { code: '10450021', name: 'Withholding tax receivable', type: 'Asset', ccy: 'NGN', status: 'Closed' },
  { code: '10510001', name: 'Investment securities – FVOCI', type: 'Asset', ccy: 'NGN', status: 'Active' },
  { code: '10520001', name: 'Investment securities – amortised cost', type: 'Asset', ccy: 'NGN', status: 'Active' },
  { code: '10610001', name: 'Reverse repo receivable', type: 'Asset', ccy: 'NGN', status: 'Active' },
  { code: '19990001', name: 'Suspense – unmatched entries', type: 'Asset', ccy: 'NGN', status: 'Active' },
  { code: '30210001', name: 'OCI reserve – fair value', type: 'Equity', ccy: 'NGN', status: 'Active' },
  { code: '40110001', name: 'Interest income – placements', type: 'Income', ccy: 'NGN', status: 'Active' },
  { code: '40120001', name: 'Interest income – securities', type: 'Income', ccy: 'NGN', status: 'Active' },
  { code: '40130001', name: 'Repo interest income', type: 'Income', ccy: 'NGN', status: 'Active' },
  { code: '40210001', name: 'Trading income – FX', type: 'Income', ccy: 'NGN', status: 'Active' },
  { code: '40220001', name: 'FX revaluation – unrealised', type: 'Income', ccy: 'NGN', status: 'Active' },
];
export const accountOf = (code) => ACCOUNTS.find((a) => a.code === code) ?? null;
export const accountName = (code) => accountOf(code)?.name ?? code ?? '—';
export const NOSTRO_NGN = '10110001';
export const NOSTRO_FX = '10110002';
export const SUSPENSE = '19990001';

// product GL mapping (§5.1): a rule names the key, so moving a product to a new GL changes the mapping, not the rules
export const MAPPING = {
  'placement-asset': '10310001',
  'interest-receivable': '10410001',
  'interest-income-placements': '40110001',
  'interest-income-securities': '40120001',
  'securities-fvoci': '10510001',
  'securities-amortised': '10520001',
  'oci-reserve': '30210001',
  'repo-receivable': '10610001',
  'repo-income': '40130001',
  'fx-trading-income': '40210001',
  'fx-revaluation': '40220001',
};
export const MAPPING_KEYS = Object.keys(MAPPING);

// resolvers (§5.2)
export const RESOLVERS = [
  { value: 'NOSTRO', label: 'Settlement nostro' },
  { value: 'PRODUCT_GL', label: 'Product mapping' },
  { value: 'FIXED_GL', label: 'Named GL account' },
  { value: 'SUSPENSE', label: 'Suspense' },
];
export const resolverLabel = (v) => RESOLVERS.find((r) => r.value === v)?.label ?? v;

export const GROUPS = ['A', 'B', 'C', 'D'];

// release settings (§8.4)
export const MODES = [
  { value: 'SYNC', label: 'SYNC', words: 'Synchronous: the deal step waits for the general ledger' },
  { value: 'ASYNC', label: 'ASYNC', words: 'Asynchronous: released right after the deal step' },
  { value: 'DEFERRED', label: 'DEFERRED', words: 'Deferred: released in the end-of-day GL hand-off' },
  { value: 'MANUAL', label: 'MANUAL', words: 'Manual: held for an authorised release' },
];
export const modeWords = (m) => MODES.find((x) => x.value === m)?.words ?? m;
export const FUNDS = ['None', 'Enquiry', 'Lien'];
export const ORDERS = ['Sequential', 'Parallel'];
export const ON_FAIL = ['Stop and hold', 'Continue', 'Compensate'];
export const CUTOFF = ['Queue', 'Next value date', 'Reject'];
export const DUP_ACTIONS = ['Hold', 'Warn', 'Allow'];
export const DUP_MATCH = 'Settlement account + amount + currency';

export const NOTIFY = {
  posted: ['Dealer (originating user)', 'Treasury operations', 'Counterparty advice (email)'],
  rejected: ['Originating user', 'Finance operations queue', 'Head of Treasury'],
  unknown: ['Finance operations queue', 'Head of Operations'],
  held: ['Releaser role', 'Finance operations queue'],
};
export const NOTIFY_LABELS = { posted: 'When posted', rejected: 'When rejected', unknown: 'When unknown', held: 'When held' };

export const MJ_REASONS = ['Correction', 'Reclassification', 'Period-end adjustment', 'Charge or fee', 'Other'];
export const KINDS = ['Automatic', 'Manual', 'Reversal', 'Correction'];
export const JOURNAL_STATUSES = ['Pending approval', 'Ready', 'In batch', 'Posted', 'Failed', 'Held in suspense', 'Rejected', 'Reversed'];
export const EVENT_STATUSES = ['Pending approval', 'Active', 'Returned'];
export const RULE_STATES = ['DRAFT', 'PENDING', 'ACTIVE', 'RETIRED'];

// the trading book a product's journals belong to
export const BOOK_OF = {
  'Money Market': 'TB_MM_BOOK',
  'Reverse repo': 'TB_LIQUIDITY',
  Repo: 'TB_LIQUIDITY',
  'FX Spot': 'TB_FX_TRADING',
  'FX Forward': 'TB_FX_TRADING',
  'FX Swap': 'TB_FX_TRADING',
  Bonds: 'TB_FI_TRADING',
  'Treasury Bills': 'TB_FI_TRADING',
};

/* ---------- formats: dd/mm/yyyy, NGN 1,000.00 ---------- */
export const fmtDate = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');
export const fmtWhen = (iso) => (iso ? `${fmtDate(iso.slice(0, 10))} ${iso.slice(11, 16)}` : '—');
export const fmtNum = (v) => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtAmt = (v, ccy = 'NGN') => `${ccy} ${fmtNum(v)}`;
