/*
 * Configuration › Business Rules — seed data (spec §10). Built once into the store in businessRules.js.
 * The worked example is FX deal validation (fx.deal-validation); Posting rules (acct.posting-rules) is the other
 * fully seeded rule; the other eleven are lighter seeds so the catalog, summaries and health chips look real.
 */

import { MODULE_TERMS_SEED } from './brProductClasses.js';

/* ---------- people ---------- */

export const BR_USERS = [
  { id: 'pamela', name: 'Pamela Ogochukwu', role: 'Rule author', roleLabel: 'Rule author' },
  { id: 'femi', name: 'Femi Adeyemi', role: 'Approver', roleLabel: 'Approver · business owner' },
  { id: 'ngozi', name: 'Ngozi Bello', role: 'Compliance', roleLabel: 'Compliance' },
  { id: 'kemi', name: 'Kemi Adebayo', role: 'Viewer', roleLabel: 'Viewer' },
  { id: 'chidi', name: 'Chidi Eze', role: 'Engineering', roleLabel: 'Engineering' },
];
const PAMELA = 'Pamela Ogochukwu';
const FEMI = 'Femi Adeyemi';
const NGOZI = 'Ngozi Bello';
const TUNDE = 'Tunde Bakare';

/* ---------- reference lists ---------- */

export const DOMAINS = [
  'Validation',
  'Eligibility',
  'Pricing & charges',
  'Limits & exposure',
  'Compliance & regulatory',
  'Confirmation matching',
  'Sanctions & AML',
  'Exception classification',
  'Derivation',
  'Alerts',
  'Anomaly & risk signals',
];
export const MODULES = [
  'FX Deal Capture',
  'Money Market Deal Capture',
  'Static Data',
  'Charges',
  'Limits',
  'Regulatory Reporting',
  'Confirmations (SWIFT)',
  'Payments',
  'EOD',
  'Accounting',
  'Notification',
  'Repo & Collateral',
  // added with the use case library (13 Nov 2026)
  'Settlement',
  'Workflow',
  'Transaction Processing',
  'General Ledger',
  'Fixed Income Deal Capture',
];
export const OWNERS = ['Head of Treasury', 'Head of Treasury Ops', 'Financial Controller', 'Chief Risk Officer', 'Head of Compliance', 'Head of Operations'];

export const GL_ACCOUNTS = [
  'Investment securities – FVOCI',
  'Investment securities – amortised cost',
  'Nostro – settlement (NGN)',
  'Nostro – foreign currency',
  'Interest income – securities',
  'OCI reserve – fair value',
  'FX revaluation – unrealised',
  'Trading income – FX',
  'Interest receivable',
  'Interest income – placements',
  'Money market placements',
  'Suspense – unmatched entries',
];

/* ---------- vocabulary (§8.4) ---------- */

export const VOCABULARY_SEED = [
  { id: 'product', label: 'Product', type: 'list', values: ['FX Spot', 'FX Forward', 'FX Swap', 'FX NDF'], source: 'FX Deal Capture' },
  { id: 'vdBusinessDay', label: 'Value date is a business day', type: 'list', values: ['Yes', 'No'], source: 'Holiday Calendar' },
  { id: 'tenor', label: 'Tenor (days)', type: 'number', source: 'FX Deal Capture' },
  { id: 'kyc', label: 'Counterparty KYC status', type: 'list', values: ['Current', 'Expiring', 'Expired'], source: 'Static Data › Counterparty' },
  { id: 'limit', label: 'Limit check result', type: 'list', values: ['Pass', 'Override needed', 'Breach'], source: 'Limits' },
  { id: 'ssi', label: 'Settlement instructions on file', type: 'list', values: ['Yes', 'No'], source: 'Settlement' },
  { id: 'deviation', label: 'Rate deviation from mid (%)', type: 'number', source: 'Market Data' },
  { id: 'amount', label: 'Deal amount (USD eq.)', type: 'amount', source: 'FX Deal Capture' },
  { id: 'nearVd', label: 'Near-leg value date', type: 'date', source: 'FX Deal Capture' },
  { id: 'farVd', label: 'Far-leg value date', type: 'date', source: 'FX Deal Capture' },
  { id: 'rating', label: 'Counterparty internal rating', type: 'list', values: ['A', 'B', 'C', 'D'], source: 'Static Data › Counterparty' },
  { id: 'segment', label: 'Counterparty segment', type: 'list', values: ['Bank', 'Corporate', 'Fund', 'Government'], source: 'Static Data › Counterparty' },
  { id: 'productClass', label: 'Product class', type: 'list', values: ['Bonds', 'Treasury Bills', 'FX Spot', 'FX Forward', 'Money Market'], source: 'Product setup' },
  { id: 'accCategory', label: 'Accounting category', type: 'list', values: ['AC', 'FVOCI', 'FVTPL'], source: 'Static Data › Trading Book' },
  { id: 'dealEvent', label: 'Deal event', type: 'list', values: ['Trade booked', 'Coupon', 'Revaluation', 'Daily accrual', 'Maturity'], source: 'Deal lifecycle' },
  { id: 'direction', label: 'Trade direction', type: 'list', values: ['Buy', 'Sell'], source: 'Deal capture' },
  // terms the use case library reads (13 Nov 2026)
  { id: 'txnType', label: 'Transaction type', type: 'list', values: ['Deal booking', 'Settlement payment', 'Internal transfer', 'Coupon receipt', 'Maturity repayment', 'Fee charge', 'Reversal'], source: 'Transaction Processing' },
  { id: 'settleMethod', label: 'Settlement method', type: 'list', values: ['SWIFT', 'RTGS', 'NIP', 'Internal book transfer', 'CSD (DVP)'], source: 'Settlement' },
  { id: 'settleCcy', label: 'Settlement currency', type: 'list', values: ['NGN', 'USD', 'EUR', 'GBP', 'CNY'], source: 'Settlement' },
  { id: 'cutoffMins', label: 'Minutes to cut-off', type: 'number', source: 'Settlement › Cut-off times' },
  { id: 'approvalAmount', label: 'Approval amount (NGN eq.)', type: 'amount', source: 'Workflow' },
  { id: 'cptyCountry', label: 'Counterparty country', type: 'list', values: ['Nigeria', 'Ghana', 'Kenya', 'South Africa', 'United Kingdom', 'United States', 'Other'], source: 'Static Data › Country' },
  { id: 'sanctionsScore', label: 'Sanctions match score', type: 'number', source: 'Sanctions screening' },
  { id: 'daysToMaturity', label: 'Days to maturity', type: 'number', source: 'Deal lifecycle' },
  { id: 'collateralType', label: 'Collateral type', type: 'list', values: ['FGN Bond', 'Treasury Bill', 'Corporate Bond', 'Eurobond', 'Cash'], source: 'Repo & Collateral' },
  { id: 'instrumentRating', label: 'Instrument rating', type: 'list', values: ['AAA', 'AA', 'A', 'BBB', 'BB', 'B or below'], source: 'Market Data' },
  { id: 'accountClass', label: 'Account class', type: 'list', values: ['Asset', 'Liability', 'Income', 'Expense', 'Equity', 'Suspense'], source: 'General Ledger' },
  { id: 'paymentChannel', label: 'Payment channel', type: 'list', values: ['SWIFT MT103', 'SWIFT MT202', 'RTGS', 'NIP', 'Internal'], source: 'Payments' },
  { id: 'nettingEligible', label: 'Netting eligible', type: 'list', values: ['Yes', 'No'], source: 'Settlement' },
  { id: 'confStatus', label: 'Confirmation status', type: 'list', values: ['Matched', 'Unmatched', 'Pending', 'Disputed'], source: 'Confirmations (SWIFT)' },
  { id: 'utilisation', label: 'Limit utilisation (%)', type: 'number', source: 'Limits' },
  { id: 'hoursSinceTrade', label: 'Hours since trade', type: 'number', source: 'Deal capture' },
  { id: 'entriesBalanced', label: 'Entries balanced', type: 'list', values: ['Yes', 'No'], source: 'General Ledger' },
  { id: 'glPeriod', label: 'Accounting period', type: 'list', values: ['Open', 'Closing', 'Closed'], source: 'General Ledger' },
  { id: 'sameAsMaker', label: 'Checker is the maker', type: 'list', values: ['Yes', 'No'], source: 'Workflow' },
  { id: 'priceDeviation', label: 'Price deviation from market (%)', type: 'number', source: 'Market Data' },
  { id: 'coverage', label: 'Collateral coverage (%)', type: 'number', source: 'Repo & Collateral' },
  { id: 'pep', label: 'Counterparty is a PEP', type: 'list', values: ['Yes', 'No'], source: 'Compliance' },
  // the fields each calling module adds (1 Dec 2026)
  ...MODULE_TERMS_SEED,
].map((t) => ({ status: 'Active', ...t }));

/* ---------- IR builders ---------- */

export const cond = (term, op, value) => ({ term, op, against: 'VALUE', value });
export const condT = (term, op, term2) => ({ term, op, against: 'TERM', term2 });
export const setOut = (output, value) => ({ type: 'SET', output, value });
export const reason = (code, severity) => ({ type: 'REASON', code, severity });
export const refer = (agent) => ({ type: 'REFER', agent });
export const exc = (excClass, excType) => ({ type: 'EXC', excClass, excType });

const dec = (id, name, description, { priority = 50, effective, owner, mode = 'ALL', conds, groups = [], then, ...rest }) => ({
  id,
  name,
  description,
  owner,
  priority,
  effective,
  enabled: true,
  when: { mode, conds, groups },
  then,
  ...rest,
});

const ver = (no, state, effective, extra) => ({
  no,
  state,
  effective,
  sourceRef: '',
  author: PAMELA,
  approver: state === 'Draft' ? '' : FEMI,
  note: '',
  basedOn: null,
  basedOnNote: '',
  createdAt: `${effective}T09:00:00`,
  decisions: [],
  table: null,
  tests: [],
  testRun: null,
  simulation: null,
  ...extra,
});

const clone = (x) => JSON.parse(JSON.stringify(x));

/* ---------- FX deal validation (§10.1) ---------- */

const FX_OWNER = 'Head of Treasury Ops';
const FX_OUTPUTS = [{ name: 'Valid', values: ['Yes', 'No'] }, { name: 'Reasons' }, { name: 'Referral' }];

const fxTable = () => {
  const row = (id, name, cells, valid, code, sev) => ({
    id,
    name,
    cells: { product: '-', vdBusinessDay: '-', kyc: '-', limit: '-', ssi: '-', ...cells },
    outputs: { Valid: valid, Reason: code, Severity: sev },
    isDefault: false,
  });
  return {
    name: 'Deal checks',
    hitPolicy: 'Collect',
    condCols: ['product', 'vdBusinessDay', 'kyc', 'limit', 'ssi'],
    outCols: ['Valid', 'Reason', 'Severity'],
    rows: [
      row('R1', 'Value date not a business day', { vdBusinessDay: 'No' }, 'No', 'VD_NOT_BUSINESS_DAY', 'Error'),
      row('R2', 'KYC expired', { kyc: 'Expired' }, 'No', 'KYC_EXPIRED', 'Error'),
      row('R3', 'KYC expiring', { kyc: 'Expiring' }, 'Yes', 'KYC_EXPIRING', 'Warning'),
      row('R4', 'Limit breached', { limit: 'Breach' }, 'No', 'LIMIT_BREACH', 'Error'),
      row('R5', 'Limit override needed', { limit: 'Override needed' }, 'Yes', 'LIMIT_OVERRIDE_NEEDED', 'Warning'),
      row('R6', 'Settlement instructions missing', { ssi: 'No' }, 'Yes', 'SSI_MISSING', 'Warning'),
      { id: 'RD', name: 'Otherwise', cells: { product: '-', vdBusinessDay: '-', kyc: '-', limit: '-', ssi: '-' }, outputs: { Valid: 'Yes', Reason: '', Severity: '' }, isDefault: true },
    ],
  };
};

const tenorMax = (id, product, days, severity, effective) =>
  dec(id, `Tenor maximum · ${product}`, `${product} deals may not run longer than ${days} days.`, {
    priority: 40,
    effective,
    owner: FX_OWNER,
    conds: [cond('product', '=', product), cond('tenor', '>', days)],
    then: [reason('TENOR_ABOVE_MAX', severity)],
    templateId: 'TPL-TENOR',
    params: { product, maxDays: days, reason: 'TENOR_ABOVE_MAX', severity },
  });

const offMarket = dec('G1', 'Large off-market rate', 'A large deal priced well away from mid is flagged and sent to the off-market rate reviewer.', {
  priority: 30,
  effective: '2026-10-01',
  owner: FX_OWNER,
  conds: [cond('deviation', '>', 0.5), cond('amount', '>=', 1000000)],
  then: [reason('OFF_MARKET_RATE', 'Warning'), refer('Off-market rate reviewer')],
});

const swapLegs = dec('G2', 'Swap legs in order', 'The far leg of an FX swap must settle after the near leg.', {
  priority: 20,
  effective: '2026-11-13',
  owner: FX_OWNER,
  conds: [cond('product', '=', 'FX Swap'), condT('farVd', '<=', 'nearVd')],
  then: [setOut('Valid', 'No'), reason('SWAP_LEG_ORDER', 'Error')],
});

// the clean deal every test starts from; a test lists only what differs
export const FX_CLEAN_DEAL = {
  product: 'FX Spot',
  vdBusinessDay: 'Yes',
  tenor: 2,
  kyc: 'Current',
  limit: 'Pass',
  ssi: 'Yes',
  deviation: 0.1,
  amount: 500000,
  nearVd: '2026-11-17',
  farVd: '',
  rating: 'A',
  segment: 'Bank',
};

const test = (id, name, facts, valid, reasons) => ({ id, name, facts, expected: { valid, reasons } });
const FX_TESTS_V3 = [
  test('T1', 'Clean spot', {}, 'Yes', []),
  test('T2', 'Holiday value date', { vdBusinessDay: 'No' }, 'No', ['VD_NOT_BUSINESS_DAY']),
  test('T3', 'KYC expired', { kyc: 'Expired' }, 'No', ['KYC_EXPIRED']),
  test('T4', 'KYC expiring', { kyc: 'Expiring' }, 'Yes', ['KYC_EXPIRING']),
  test('T5', 'Limit breached', { limit: 'Breach' }, 'No', ['LIMIT_BREACH']),
  test('T6', 'Limit override', { limit: 'Override needed' }, 'Yes', ['LIMIT_OVERRIDE_NEEDED']),
  test('T7', 'No SSI', { ssi: 'No' }, 'Yes', ['SSI_MISSING']),
  test('T8', 'Spot 5-day tenor', { tenor: 5 }, 'No', ['TENOR_ABOVE_MAX']),
  test('T9', 'Forward 400 days', { product: 'FX Forward', tenor: 400 }, 'Yes', ['TENOR_ABOVE_MAX']),
  test('T10', 'Swap over 2 years', { product: 'FX Swap', tenor: 800, nearVd: '2026-11-17', farVd: '2029-01-26' }, 'Yes', ['TENOR_ABOVE_MAX']),
  test('T11', 'Large off-market deal', { deviation: 0.9, amount: 2500000 }, 'Yes', ['OFF_MARKET_RATE']),
];
const FX_TESTS_V4 = [
  ...FX_TESTS_V3,
  test('T12', 'Swap legs reversed', { product: 'FX Swap', tenor: 30, nearVd: '2026-11-20', farVd: '2026-11-18' }, 'No', ['SWAP_LEG_ORDER']),
];

function fxRule() {
  const v1 = ver(1, 'Retired', '2026-03-02', {
    sourceRef: 'CR-0101',
    note: 'Used for deals before 01/06/2026',
    approvedAt: '2026-02-27T14:10:00',
    decisions: [tenorMax('TM-SPOT', 'FX Spot', 2, 'Error', '2026-03-02'), tenorMax('TM-FWD', 'FX Forward', 365, 'Warning', '2026-03-02')],
    table: (() => {
      const t = fxTable();
      t.rows = t.rows.filter((r) => !['R5', 'R6'].includes(r.id));
      return t;
    })(),
    tests: FX_TESTS_V3.slice(0, 9).filter((t) => !['T6', 'T7'].includes(t.id)),
  });
  const v2 = ver(2, 'Retired', '2026-06-01', {
    sourceRef: 'CR-0144',
    note: 'Used for deals before 01/10/2026',
    approvedAt: '2026-05-28T11:30:00',
    decisions: [tenorMax('TM-SPOT', 'FX Spot', 2, 'Error', '2026-03-02'), tenorMax('TM-FWD', 'FX Forward', 365, 'Warning', '2026-03-02'), tenorMax('TM-SWAP', 'FX Swap', 730, 'Warning', '2026-06-01')],
    table: fxTable(),
    tests: FX_TESTS_V3.slice(0, 10),
  });
  const v3 = ver(3, 'Live', '2026-10-01', {
    sourceRef: 'TC-2026-22',
    approvedAt: '2026-09-29T16:05:00',
    decisions: [...clone(v2.decisions), clone(offMarket)],
    table: fxTable(),
    tests: clone(FX_TESTS_V3),
  });
  const v4decisions = clone(v3.decisions).map((d) => (d.id === 'TM-FWD' ? tenorMax('TM-FWD', 'FX Forward', 540, 'Warning', '2026-11-13') : d));
  const v4 = ver(4, 'Draft', '2026-11-13', {
    sourceRef: 'TC-2026-31',
    basedOn: 3,
    createdAt: '2026-11-11T15:20:00',
    decisions: [...v4decisions, clone(swapLegs)],
    table: fxTable(),
    tests: clone(FX_TESTS_V4),
  });
  return {
    key: 'fx.deal-validation',
    name: 'FX deal validation',
    domain: 'Validation',
    module: 'FX Deal Capture',
    question: 'Is this FX deal valid?',
    outputs: FX_OUTPUTS,
    tier: 1,
    owner: FX_OWNER,
    terms: ['product', 'vdBusinessDay', 'tenor', 'kyc', 'limit', 'ssi', 'deviation', 'amount', 'nearVd', 'farVd', 'rating', 'segment'],
    evaluations30d: 18420,
    worked: true,
    versions: [v1, v2, v3, v4],
  };
}

/* ---------- Posting rules (§10.2) ---------- */

const POST_OWNER = 'Financial Controller';
export const BOOK_NAMES = {
  TBK000120: 'Government Bonds Book',
  TBK000109: 'Nigeria Treasury Bills Book',
  TBK000110: 'US Bonds Book (GAAP)',
  TBK000124: 'FX Spot Trading Book',
  TBK000108: 'Nigeria FX Book',
  TBK000123: 'Money Market Trading Book',
  TBK000115: 'Overnight Deposits Book',
};
export const posting = (id, { cls, cat, event, dir, dr, cr, books, effective = '2026-08-01', description }) => {
  const conds = [cond('productClass', '=', cls)];
  if (cat) conds.push(cond('accCategory', '=', cat));
  conds.push(cond('dealEvent', '=', event));
  if (dir) conds.push(cond('direction', '=', dir));
  return dec(id, id, description ?? `${cls}${cat ? ` · ${cat}` : ''} · ${event}${dir ? ` · ${dir}` : ''}: Dr ${dr}, Cr ${cr}.`, {
    priority: 50,
    effective,
    owner: POST_OWNER,
    conds,
    then: [setOut('Debit account', dr), setOut('Credit account', cr)],
    attachedOn: books ?? [],
  });
};
const POSTINGS = [
  posting('BNDBANKAFSBUY', { cls: 'Bonds', cat: 'FVOCI', event: 'Trade booked', dir: 'Buy', dr: 'Investment securities – FVOCI', cr: 'Nostro – settlement (NGN)', books: ['TBK000120'] }),
  posting('BNDBANKHTMBUY', { cls: 'Bonds', cat: 'AC', event: 'Trade booked', dir: 'Buy', dr: 'Investment securities – amortised cost', cr: 'Nostro – settlement (NGN)', books: ['TBK000109'] }),
  posting('BNDCOUPON', { cls: 'Bonds', event: 'Coupon', dr: 'Nostro – settlement (NGN)', cr: 'Interest income – securities', books: ['TBK000120', 'TBK000110'] }),
  posting('BNDREVALOCI', { cls: 'Bonds', cat: 'FVOCI', event: 'Revaluation', dr: 'Investment securities – FVOCI', cr: 'OCI reserve – fair value', books: ['TBK000120'] }),
  posting('FXSPOTBUY', { cls: 'FX Spot', event: 'Trade booked', dir: 'Buy', dr: 'Nostro – foreign currency', cr: 'Nostro – settlement (NGN)', books: ['TBK000124', 'TBK000108'] }),
  posting('FXSPOTSELL', { cls: 'FX Spot', event: 'Trade booked', dir: 'Sell', dr: 'Nostro – settlement (NGN)', cr: 'Nostro – foreign currency', books: ['TBK000124', 'TBK000108'] }),
  posting('FXSPOTREVAL', { cls: 'FX Spot', cat: 'FVTPL', event: 'Revaluation', dr: 'FX revaluation – unrealised', cr: 'Trading income – FX', books: ['TBK000124'] }),
  posting('MMACCRUAL', { cls: 'Money Market', cat: 'AC', event: 'Daily accrual', dr: 'Interest receivable', cr: 'Interest income – placements', books: ['TBK000123', 'TBK000115'] }),
  posting('MMMATURITY', { cls: 'Money Market', event: 'Maturity', dr: 'Nostro – settlement (NGN)', cr: 'Money market placements', books: ['TBK000123'] }),
];
// the postings New decision offers next, in order (§9)
export const NEXT_POSTINGS = [
  { id: 'BNDBANKAFSSELL', cls: 'Bonds', cat: 'FVOCI', event: 'Trade booked', dir: 'Sell', dr: 'Nostro – settlement (NGN)', cr: 'Investment securities – FVOCI' },
  { id: 'BNDBANKHTMSELL', cls: 'Bonds', cat: 'AC', event: 'Trade booked', dir: 'Sell', dr: 'Nostro – settlement (NGN)', cr: 'Investment securities – amortised cost' },
  { id: 'BNDMATURITY', cls: 'Bonds', event: 'Maturity', dr: 'Nostro – settlement (NGN)', cr: 'Investment securities – amortised cost' },
  { id: 'TBILLACCRUAL', cls: 'Treasury Bills', cat: 'AC', event: 'Daily accrual', dr: 'Interest receivable', cr: 'Interest income – securities' },
  { id: 'FXFWDREVAL', cls: 'FX Forward', cat: 'FVTPL', event: 'Revaluation', dr: 'FX revaluation – unrealised', cr: 'Trading income – FX' },
];

function postingRule() {
  const v8 = ver(8, 'Retired', '2026-05-04', { note: 'Used for deals before 01/08/2026', sourceRef: 'FC-2026-07', approvedAt: '2026-04-30T10:00:00', decisions: clone(POSTINGS.filter((p) => !['FXSPOTREVAL', 'MMMATURITY'].includes(p.id))) });
  const v9 = ver(9, 'Live', '2026-08-01', { sourceRef: 'FC-2026-12', approvedAt: '2026-07-29T12:40:00', decisions: clone(POSTINGS) });
  return {
    key: 'acct.posting-rules',
    name: 'Posting rules',
    domain: 'Derivation',
    module: 'Accounting',
    question: 'Which accounts does this trade post to?',
    outputs: [
      { name: 'Debit account', values: GL_ACCOUNTS },
      { name: 'Credit account', values: GL_ACCOUNTS },
    ],
    tier: 1,
    owner: POST_OWNER,
    terms: ['productClass', 'accCategory', 'dealEvent', 'direction'],
    evaluations30d: 42610,
    posting: true,
    versions: [v8, v9],
  };
}

/* ---------- the other eleven (§10.3), lighter ---------- */

function light({ key, name, domain, module, question, outputs, tier = 1, owner, terms, evaluations30d, versions, flags = {} }) {
  return { key, name, domain, module, question, outputs, tier, owner, terms, evaluations30d, versions, flags };
}

function otherRules() {
  const YN = ['Yes', 'No'];
  const d = (id, name, description, owner, conds, then, extra = {}) => dec(id, name, description, { owner, conds, then, effective: '2026-09-01', ...extra });

  const mmDecisions = [
    d('MM1', 'Tenor within placement limit', 'Placements may not run longer than a year.', 'Head of Treasury Ops', [cond('tenor', '>', 365)], [setOut('Valid', 'No'), reason('MM_TENOR_ABOVE_MAX', 'Error')], { priority: 20 }),
    d('MM2', 'Counterparty KYC expired', 'No placement with a counterparty whose KYC has expired.', 'Head of Treasury Ops', [cond('kyc', '=', 'Expired')], [setOut('Valid', 'No'), reason('KYC_EXPIRED', 'Error')], { priority: 30 }),
    d('MM3', 'Settlement instructions missing', 'Warn when the counterparty has no settlement instructions on file.', 'Head of Treasury Ops', [cond('ssi', '=', 'No')], [reason('SSI_MISSING', 'Warning')], { priority: 40 }),
    d('MM4', 'Government counterparty above USD 50m', 'Very large placements with government counterparties are flagged.', 'Head of Treasury Ops', [cond('segment', '=', 'Government'), cond('amount', '>', 50000000)], [reason('LARGE_GOVT_PLACEMENT', 'Info')], { priority: 60 }),
  ];
  const cptyDecisions = [
    d('CE1', 'Funds may not trade FX swaps', 'Fund counterparties are not set up for FX swaps.', 'Head of Treasury', [cond('segment', '=', 'Fund'), cond('product', '=', 'FX Swap')], [setOut('Eligible', 'No'), reason('PRODUCT_NOT_ALLOWED', 'Error')]),
    d('CE2', 'D-rated counterparties: spot only', 'D-rated counterparties may only trade spot.', 'Head of Treasury', [cond('rating', '=', 'D'), cond('product', '!=', 'FX Spot')], [setOut('Eligible', 'No'), reason('RATING_D_SPOT_ONLY', 'Error')]),
    d('CE3', 'C-rated forwards go to the advisor', 'Forwards with C-rated counterparties are referred to the eligibility advisor.', 'Head of Treasury', [cond('rating', '=', 'C'), cond('product', 'in', ['FX Forward', 'FX NDF'])], [refer('Counterparty eligibility advisor'), reason('REVIEW_NEEDED', 'Warning')]),
  ];
  const chgV5 = [
    d('CH1', 'Bonds brokerage', 'Brokerage on bond trades.', 'Financial Controller', [cond('productClass', '=', 'Bonds')], [setOut('Fee type', 'Brokerage'), setOut('Commission %', '0.10')]),
    d('CH2', 'Treasury bill commission', 'Commission on treasury bill trades.', 'Financial Controller', [cond('productClass', '=', 'Treasury Bills')], [setOut('Fee type', 'Commission'), setOut('Commission %', '0.05')]),
    d('CH3', 'FX spot flat fee', 'A flat fee on FX spot trades.', 'Financial Controller', [cond('productClass', '=', 'FX Spot')], [setOut('Fee type', 'Flat fee'), setOut('Commission %', '0.00')]),
  ];
  const chgV6 = [
    clone(chgV5[0]),
    { ...clone(chgV5[1]), then: [setOut('Fee type', 'Commission'), setOut('Commission %', '0.04')], effective: '2026-11-13' },
    clone(chgV5[2]),
    d('CH4', 'Money market commission', 'Commission on money market placements.', 'Financial Controller', [cond('productClass', '=', 'Money Market')], [setOut('Fee type', 'Commission'), setOut('Commission %', '0.02')], { effective: '2026-11-13' }),
  ];
  const limDecisions = [
    d('LC1', 'Within limit', 'Deals inside the counterparty limit pass.', 'Chief Risk Officer', [cond('amount', '<=', 5000000)], [setOut('Outcome', 'Pass')], { priority: 60 }),
    d('LC2', 'Above limit, A or B rated', 'Highly rated counterparties above the limit need an override.', 'Chief Risk Officer', [cond('amount', '>', 5000000), cond('rating', 'in', ['A', 'B'])], [setOut('Outcome', 'Override needed')], { priority: 40 }),
    d('LC3', 'Above limit, C or D rated', 'Lower-rated counterparties above the limit breach.', 'Chief Risk Officer', [cond('amount', '>', 5000000), cond('rating', 'in', ['C', 'D'])], [setOut('Outcome', 'Breach'), reason('LIMIT_BREACH', 'Error')], { priority: 30 }),
  ];
  const fmdqDecisions = [
    d('FM1', 'Report large deals', 'Deals at or above the reporting threshold (placeholder) are reported the same day.', 'Head of Compliance', [cond('amount', '>=', 1000000)], [setOut('Report', 'Yes'), setOut('Deadline', 'T+0 by 17:00')]),
    d('FM2', 'Report every bond trade', 'All bond trades are reported, whatever their size.', 'Head of Compliance', [cond('productClass', '=', 'Bonds')], [setOut('Report', 'Yes'), setOut('Deadline', 'T+0 by 17:00')]),
  ];
  const fmdqV2 = [...clone(fmdqDecisions), d('FM3', 'Report FX forwards above USD 500,000', 'FX forwards at or above USD 500,000 are reported by the next morning.', 'Head of Compliance', [cond('product', '=', 'FX Forward'), cond('amount', '>=', 500000)], [setOut('Report', 'Yes'), setOut('Deadline', 'T+1 by 10:00')], { effective: '2026-11-13' })];
  const nopV2 = [
    d('NP1', 'Open position above NOP limit', 'Block deals that take the net open position above the CBN limit (placeholder).', 'Chief Risk Officer', [cond('amount', '>', 20000000)], [setOut('Within NOP', 'No'), reason('NOP_LIMIT_BREACH', 'Error')]),
    d('NP2', 'Close to the NOP limit', 'Warn when a deal brings the position within 10% of the limit.', 'Chief Risk Officer', [cond('amount', '>', 18000000), cond('amount', '<=', 20000000)], [reason('NOP_NEAR_LIMIT', 'Warning')]),
  ];
  const nopV3 = [...clone(nopV2), d('NP3', 'Funds count double', 'Fund counterparties use a tighter threshold.', 'Chief Risk Officer', [cond('segment', '=', 'Fund'), cond('amount', '>', 10000000)], [setOut('Within NOP', 'No'), reason('NOP_FUND_LIMIT', 'Error')], { effective: '2026-11-13' })];
  const confDecisions = [
    d('CF1', 'Rate within tolerance', 'MT300 rates within 0.01% of the deal rate match.', 'Head of Operations', [cond('deviation', '<=', 0.01)], [setOut('Match', 'Matched')]),
    d('CF2', 'Rate outside tolerance', 'Larger rate differences are referred to the confirmation matching assistant.', 'Head of Operations', [cond('deviation', '>', 0.01)], [setOut('Match', 'Refer'), refer('Confirmation matching assistant'), reason('RATE_MISMATCH', 'Warning')]),
  ];
  const amlDecisions = [
    d('AM1', 'Screening hit on a large payment', 'Hold large payments with a screening hit and ask the analyst.', 'Head of Compliance', [cond('amount', '>=', 250000)], [setOut('Release', 'Refer'), refer('Payment screening assistant'), reason('SCREENING_HIT', 'Warning')]),
    d('AM2', 'Missing instructions', 'Hold payments without settlement instructions.', 'Head of Compliance', [cond('ssi', '=', 'No')], [setOut('Release', 'Hold'), reason('SSI_MISSING', 'Error')]),
  ];
  const eodDecisions = [
    d('EX1', 'Missing settlement instructions', 'Blocks EOD until instructions are added.', 'Head of Operations', [cond('ssi', '=', 'No')], [exc('BLOCKING', 'Settlement failure')]),
    d('EX2', 'KYC expiring', 'Warns the desk at EOD.', 'Head of Operations', [cond('kyc', '=', 'Expiring')], [exc('WARNING', 'Missing confirmation')]),
    d('EX3', 'Rate outside tolerance', 'Logs off-market rates for information.', 'Head of Operations', [cond('deviation', '>', 1)], [exc('INFO', 'Rate tolerance breach')]),
  ];
  const eodV3 = [...clone(eodDecisions), d('EX4', 'KYC expired at EOD', 'A counterparty whose KYC has expired blocks the close until static data is fixed.', 'Head of Operations', [cond('kyc', '=', 'Expired')], [exc('BLOCKING', 'Static data mismatch')], { effective: '2026-11-16' })];
  const alertDecisions = [
    d('AL1', 'Override needed', 'Amber alert to the desk head.', 'Chief Risk Officer', [cond('limit', '=', 'Override needed')], [setOut('Alert', 'Amber')]),
    d('AL2', 'Limit breached', 'Red alert to the CRO.', 'Chief Risk Officer', [cond('limit', '=', 'Breach')], [setOut('Alert', 'Red')]),
    d('AL3', 'Government breach', 'A separate alert for government counterparties.', 'Chief Risk Officer', [cond('limit', '=', 'Breach'), cond('segment', '=', 'Government')], [setOut('Alert', 'Red'), reason('GOVT_LIMIT_BREACH', 'Info')]),
  ];
  const alertV2 = [...clone(alertDecisions), d('AL4', 'Utilisation above 90%', 'An amber alert once a limit is 90% used.', 'Chief Risk Officer', [cond('limit', '=', 'Override needed'), cond('segment', '=', 'Corporate')], [setOut('Alert', 'Amber'), reason('LIMIT_90_PCT', 'Info')], { effective: '2026-11-13' })];
  const riskDecisions = [
    d('OM1', 'Small deviation', 'Deviations up to 0.5% are cleared.', 'Head of Treasury', [cond('deviation', '<=', 0.5)], [setOut('Flag', 'Clear')]),
    d('OM2', 'Medium deviation', 'Deviations between 0.5% and 3% go to the agent.', 'Head of Treasury', [cond('deviation', '>', 0.5), cond('deviation', '<=', 3)], [setOut('Flag', 'Review'), refer('Off-market rate reviewer')]),
    d('OM3', 'Large deviation', 'Deviations above 3% are blocked.', 'Head of Treasury', [cond('deviation', '>', 3)], [setOut('Flag', 'Block'), reason('OFF_MARKET_RATE', 'Error')]),
  ];

  const haircutDecisions = [
    d('HC1', 'A-rated bonds at 2%', 'Bonds from A-rated counterparties are accepted at a 2% haircut.', 'Head of Treasury', [cond('rating', '=', 'A'), cond('productClass', '=', 'Bonds')], [setOut('Eligible', 'Yes'), setOut('Haircut %', '2')], { effective: '2026-11-13' }),
    d('HC2', 'C or D rated not accepted', 'Collateral from C or D rated counterparties is not accepted.', 'Head of Treasury', [cond('rating', 'in', ['C', 'D'])], [setOut('Eligible', 'No'), setOut('Haircut %', '0'), reason('COLLATERAL_NOT_ELIGIBLE', 'Error')], { effective: '2026-11-13' }),
  ];
  const live = (no, effective, decisions, extra = {}) => ver(no, 'Live', effective, { decisions, approvedAt: `${effective}T09:00:00`, ...extra });
  const retired = (no, effective, decisions, until) => ver(no, 'Retired', effective, { decisions, note: `Used for deals before ${until}`, approvedAt: `${effective}T09:00:00` });

  return [
    light({
      key: 'mm.deal-validation',
      name: 'Money market deal validation',
      domain: 'Validation',
      module: 'Money Market Deal Capture',
      question: 'Is this money market deal valid?',
      outputs: [{ name: 'Valid', values: YN }, { name: 'Reasons' }],
      owner: 'Head of Treasury Ops',
      terms: ['tenor', 'kyc', 'ssi', 'segment', 'amount', 'rating'],
      evaluations30d: 6240,
      versions: [retired(1, '2026-04-01', clone(mmDecisions.slice(0, 3)), '01/09/2026'), live(2, '2026-09-01', mmDecisions)],
      flags: { neverFired: 'MM4' },
    }),
    light({
      key: 'cpty.product-eligibility',
      name: 'Counterparty product eligibility',
      domain: 'Eligibility',
      module: 'Static Data',
      question: 'May this counterparty trade this product?',
      outputs: [{ name: 'Eligible', values: YN }, { name: 'Reasons' }],
      tier: 2,
      owner: 'Head of Treasury',
      terms: ['segment', 'rating', 'product', 'kyc'],
      evaluations30d: 9310,
      versions: [retired(2, '2026-05-15', clone(cptyDecisions.slice(0, 2)), '01/09/2026'), live(3, '2026-09-01', cptyDecisions)],
    }),
    light({
      key: 'chg.brokerage-tariff',
      name: 'Brokerage & commission tariff',
      domain: 'Pricing & charges',
      module: 'Charges',
      question: 'What commission does this trade pay?',
      outputs: [{ name: 'Fee type', values: ['Brokerage', 'Commission', 'Flat fee'] }, { name: 'Commission %' }],
      owner: 'Financial Controller',
      terms: ['productClass', 'amount', 'segment'],
      evaluations30d: 7105,
      versions: [
        live(5, '2026-07-01', chgV5),
        ver(6, 'Pending approval', '2026-11-13', { decisions: chgV6, basedOn: 5, sourceRef: 'FC-2026-19', approver: '', author: PAMELA, submittedAt: '2026-11-11T16:40:00', createdAt: '2026-11-10T10:00:00', seenBy: [FEMI] }),
      ],
    }),
    light({
      key: 'lim.check-outcome',
      name: 'Limit check outcome',
      domain: 'Limits & exposure',
      module: 'Limits',
      question: 'Does this deal fit the counterparty limit?',
      outputs: [{ name: 'Outcome', values: ['Pass', 'Override needed', 'Breach'] }, { name: 'Reasons' }],
      owner: 'Chief Risk Officer',
      terms: ['amount', 'rating', 'segment', 'product'],
      evaluations30d: 21880,
      versions: [live(3, '2026-08-15', limDecisions)],
      flags: { defaultRising: true },
    }),
    light({
      key: 'reg.fmdq-reporting',
      name: 'FMDQ trade reporting',
      domain: 'Compliance & regulatory',
      module: 'Regulatory Reporting',
      question: 'Must this trade be reported to FMDQ, and by when?',
      outputs: [{ name: 'Report', values: YN }, { name: 'Deadline' }],
      owner: 'Head of Compliance',
      terms: ['amount', 'productClass', 'segment'],
      evaluations30d: 12450,
      versions: [
        live(1, '2026-06-01', fmdqDecisions),
        ver(2, 'Pending approval', '2026-11-13', { decisions: fmdqV2, basedOn: 1, approver: '', author: PAMELA, sourceRef: 'CMP-2026-08', submittedAt: '2026-11-12T10:15:00', createdAt: '2026-11-12T09:05:00', seenBy: [] }),
      ],
    }),
    light({
      key: 'lim.nop-check',
      name: 'Net open position check',
      domain: 'Limits & exposure',
      module: 'Limits',
      question: 'Does this deal keep the bank inside its net open position limit?',
      outputs: [{ name: 'Within NOP', values: YN }, { name: 'Reasons' }],
      owner: 'Chief Risk Officer',
      terms: ['amount', 'segment', 'product'],
      evaluations30d: 15020,
      versions: [live(2, '2026-09-15', nopV2), ver(3, 'Draft', '2026-11-13', { decisions: nopV3, basedOn: 2, author: PAMELA, createdAt: '2026-11-12T09:30:00' })],
    }),
    light({
      key: 'conf.fx-matching',
      name: 'FX confirmation matching (MT300)',
      domain: 'Confirmation matching',
      module: 'Confirmations (SWIFT)',
      question: 'Does the counterparty’s MT300 match our deal?',
      outputs: [{ name: 'Match', values: ['Matched', 'Mismatch', 'Refer'] }, { name: 'Reasons' }],
      tier: 2,
      owner: 'Head of Operations',
      terms: ['deviation', 'amount', 'product', 'nearVd'],
      evaluations30d: 8760,
      versions: [live(2, '2026-08-01', confDecisions)],
    }),
    light({
      key: 'aml.settlement-screening',
      name: 'Settlement payment screening',
      domain: 'Sanctions & AML',
      module: 'Payments',
      question: 'Can this MT202 / MT103 payment be released?',
      outputs: [{ name: 'Release', values: ['Release', 'Hold', 'Refer'] }, { name: 'Reasons' }],
      tier: 2,
      owner: 'Head of Compliance',
      terms: ['amount', 'ssi', 'segment', 'kyc'],
      evaluations30d: 5390,
      versions: [live(4, '2026-09-20', amlDecisions)],
    }),
    light({
      key: 'eod.exception-class',
      name: 'EOD exception classification',
      domain: 'Exception classification',
      module: 'EOD',
      question: 'How serious is this EOD exception?',
      outputs: [{ name: 'Class', values: ['BLOCKING', 'WARNING', 'INFO'] }],
      owner: 'Head of Operations',
      terms: ['ssi', 'kyc', 'deviation', 'limit'],
      evaluations30d: 2140,
      versions: [
        retired(2, '2026-07-15', eodDecisions, '16/11/2026'),
        ver(3, 'Live', '2026-11-16', { decisions: eodV3, basedOn: 2, sourceRef: 'OPS-2026-14', submittedAt: '2026-11-10T15:00:00', approvedAt: '2026-11-12T11:30:00', createdAt: '2026-11-10T09:30:00' }),
      ],
    }),
    light({
      key: 'alert.limit-utilisation',
      name: 'Limit utilisation alert',
      domain: 'Alerts',
      module: 'Notification',
      question: 'Who should be alerted about this limit?',
      outputs: [{ name: 'Alert', values: ['None', 'Amber', 'Red'] }, { name: 'Reasons' }],
      owner: 'Chief Risk Officer',
      terms: ['limit', 'segment', 'rating'],
      evaluations30d: 3980,
      versions: [
        live(1, '2026-08-01', alertDecisions),
        ver(2, 'Draft', '2026-11-13', {
          decisions: alertV2,
          basedOn: 1,
          author: PAMELA,
          approver: '',
          createdAt: '2026-11-09T10:00:00',
          submittedAt: '2026-11-10T09:10:00',
          note: 'Rejected: Please split the amber and red thresholds by counterparty segment before this goes live.',
          rejection: { by: FEMI, at: '2026-11-11T15:20:00', reason: 'Please split the amber and red thresholds by counterparty segment before this goes live.' },
        }),
      ],
      flags: { neverFired: 'AL3' },
    }),
    light({
      key: 'col.haircut-by-rating',
      name: 'Collateral haircut by rating',
      domain: 'Eligibility',
      module: 'Repo & Collateral',
      question: 'What haircut applies to collateral from this counterparty?',
      outputs: [{ name: 'Eligible', values: YN }, { name: 'Haircut %' }, { name: 'Reasons' }],
      owner: 'Head of Treasury',
      terms: ['rating', 'productClass', 'amount', 'segment'],
      evaluations30d: 0,
      versions: [ver(1, 'Draft', '2026-11-13', { decisions: haircutDecisions, author: PAMELA, approver: '', createdAt: '2026-11-12T08:40:00' })],
    }),
    light({
      key: 'risk.off-market-review',
      name: 'Off-market rate review',
      domain: 'Anomaly & risk signals',
      module: 'FX Deal Capture',
      question: 'Is this deal’s rate too far from the market?',
      outputs: [{ name: 'Flag', values: ['Clear', 'Review', 'Block'] }, { name: 'Reasons' }],
      tier: 3,
      owner: 'Head of Treasury',
      terms: ['deviation', 'amount', 'product', 'segment'],
      evaluations30d: 18420,
      versions: [live(2, '2026-10-01', riskDecisions)],
    }),
    // conditions for Accounting › Posting rules (23 Dec 2026): a posting rule attaches these; it is used only when each says Yes
    ...[
      ['acct.cond-liability', 'Deposit taking deals', 'Is this deal money the bank has taken in?', ['direction', 'productClass'], [d('DT1', 'Money market taking', 'A money market deal where the bank borrows.', 'Financial Controller', [cond('direction', '=', 'Sell'), cond('productClass', '=', 'Money Market')], [setOut('Applies', 'Yes')])], 3120],
      ['acct.cond-foreign-ccy', 'Foreign currency deals', 'Is this deal settled in a foreign currency?', ['settleCcy'], [d('FC1', 'Settled outside naira', 'Deals settled in USD, EUR, GBP or CNY.', 'Financial Controller', [cond('settleCcy', 'in', ['USD', 'EUR', 'GBP', 'CNY'])], [setOut('Applies', 'Yes')])], 2480],
      ['acct.cond-large-deals', 'Large deals', 'Is this deal above USD 10 million?', ['amount'], [d('LD1', 'Above USD 10m', 'Deals above USD 10,000,000 equivalent.', 'Financial Controller', [cond('amount', '>', 10000000)], [setOut('Applies', 'Yes')])], 960],
      ['acct.cond-govt-cpty', 'Government counterparties', 'Is the counterparty a government body?', ['segment'], [d('GC1', 'Government segment', 'Counterparties in the Government segment.', 'Financial Controller', [cond('segment', '=', 'Government')], [setOut('Applies', 'Yes')])], 740],
    ].map(([key, name, question, terms, decisions, evaluations30d]) =>
      light({ key, name, domain: 'Eligibility', module: 'Accounting', question, outputs: [{ name: 'Applies', values: YN }], owner: 'Financial Controller', terms, evaluations30d, versions: [live(1, '2026-10-01', decisions)] })
    ),
  ];
}

export function seedRules() {
  return [fxRule(), postingRule(), ...otherRules()];
}

/* ---------- templates (§8.1) ---------- */

export function seedTemplates() {
  return [
    {
      id: 'TPL-TENOR',
      ruleKey: 'fx.deal-validation',
      name: 'Tenor maximum by product',
      description: 'A product may not run longer than a set number of days.',
      builtIn: true,
      createdAt: '2026-03-02T09:00:00',
      body: dec('', 'Tenor maximum · {product}', 'Tenor maximum for {product}.', {
        priority: 40,
        effective: '2026-11-13',
        owner: FX_OWNER,
        conds: [cond('product', '=', 'FX Spot'), cond('tenor', '>', 2)],
        then: [reason('TENOR_ABOVE_MAX', 'Error')],
      }),
      blanks: [
        { key: 'product', label: 'Product', path: 'when.conds.0.value', type: 'list', values: ['FX Spot', 'FX Forward', 'FX Swap', 'FX NDF'] },
        { key: 'maxDays', label: 'Max days', path: 'when.conds.1.value', type: 'number' },
        { key: 'reason', label: 'Reason', path: 'then.0.code', type: 'code' },
        { key: 'severity', label: 'Severity', path: 'then.0.severity', type: 'list', values: ['Error', 'Warning', 'Info'] },
      ],
    },
    {
      id: 'TPL-POSTING',
      ruleKey: 'acct.posting-rules',
      name: 'Posting entry',
      description: 'One debit and one credit for a product, category, event and direction.',
      createdAt: '2026-08-01T09:00:00',
      body: posting('{name}', { cls: 'Bonds', cat: 'FVOCI', event: 'Trade booked', dir: 'Sell', dr: 'Nostro – settlement (NGN)', cr: 'Investment securities – FVOCI', effective: '2026-11-13' }),
      blanks: [
        { key: 'cls', label: 'Product class', path: 'when.conds.0.value', type: 'list', values: ['Bonds', 'Treasury Bills', 'FX Spot', 'FX Forward', 'Money Market'] },
        { key: 'cat', label: 'Accounting category', path: 'when.conds.1.value', type: 'list', values: ['AC', 'FVOCI', 'FVTPL'] },
        { key: 'event', label: 'Deal event', path: 'when.conds.2.value', type: 'list', values: ['Trade booked', 'Coupon', 'Revaluation', 'Daily accrual', 'Maturity'] },
        { key: 'dir', label: 'Trade direction', path: 'when.conds.3.value', type: 'list', values: ['Buy', 'Sell'] },
        { key: 'dr', label: 'Debit account', path: 'then.0.value', type: 'list', values: GL_ACCOUNTS },
        { key: 'cr', label: 'Credit account', path: 'then.1.value', type: 'list', values: GL_ACCOUNTS },
      ],
    },
    {
      id: 'TPL-BIGLOW',
      ruleKey: 'fx.deal-validation',
      name: 'Big deal, low-rated counterparty',
      description: 'Block large deals with low-rated counterparties.',
      createdAt: '2026-10-05T09:00:00',
      body: dec('', 'Big deal, {rating}-rated counterparty', 'Large deals with low-rated counterparties are blocked.', {
        priority: 30,
        effective: '2026-11-13',
        owner: FX_OWNER,
        conds: [cond('rating', '=', 'D'), cond('amount', '>', 1000000)],
        then: [setOut('Valid', 'No'), reason('HIGH_RISK_COUNTERPARTY', 'Error')],
      }),
      blanks: [
        { key: 'rating', label: 'Rating', path: 'when.conds.0.value', type: 'list', values: ['A', 'B', 'C', 'D'] },
        { key: 'amount', label: 'Amount above (USD)', path: 'when.conds.1.value', type: 'number' },
        { key: 'reason', label: 'Reason', path: 'then.1.code', type: 'code' },
        { key: 'severity', label: 'Severity', path: 'then.1.severity', type: 'list', values: ['Error', 'Warning', 'Info'] },
      ],
    },
  ];
}

/* ---------- approvals (§8.2) ---------- */

export function seedApprovals() {
  return [
    { id: 'APR-0032', kind: 'Rule set version', title: 'FMDQ trade reporting · v2 (1 decision change)', ruleKey: 'reg.fmdq-reporting', versionNo: 2, submittedBy: PAMELA, needsRole: 'Approver', status: 'Waiting', at: '2026-11-12T10:15:00', sourceRef: 'CMP-2026-08' },
    { id: 'APR-0022', kind: 'Rule set version', title: 'EOD exception classification · v3 (1 decision change)', ruleKey: 'eod.exception-class', versionNo: 3, submittedBy: PAMELA, needsRole: 'Approver', status: 'Approved', at: '2026-11-10T15:00:00', decidedBy: FEMI, decidedAt: '2026-11-12T11:30:00', sourceRef: 'OPS-2026-14' },
    { id: 'APR-0023', kind: 'Rule set version', title: 'Limit utilisation alert · v2 (1 decision change)', ruleKey: 'alert.limit-utilisation', versionNo: 2, submittedBy: PAMELA, needsRole: 'Approver', status: 'Rejected', reason: 'Please split the amber and red thresholds by counterparty segment before this goes live.', at: '2026-11-10T09:10:00', decidedBy: FEMI, decidedAt: '2026-11-11T15:20:00' },
    { id: 'APR-0031', kind: 'Rule set version', title: 'Brokerage & commission tariff · v6', ruleKey: 'chg.brokerage-tariff', versionNo: 6, submittedBy: PAMELA, needsRole: 'Approver', status: 'Waiting', at: '2026-11-11T16:40:00', sourceRef: 'FC-2026-19' },
    { id: 'APR-0030', kind: 'Guardrail change', title: 'Settlement payment screening · new guardrail', ruleKey: 'aml.settlement-screening', guardrailId: 'GR-4', submittedBy: PAMELA, needsRole: 'Compliance', status: 'Waiting', at: '2026-11-10T11:15:00' },
    { id: 'APR-0029', kind: 'Autonomy change', title: 'Off-market rate review · Act with approval', ruleKey: 'risk.off-market-review', submittedBy: PAMELA, needsRole: 'Approver', status: 'Approved', at: '2026-10-20T10:05:00', decidedBy: FEMI, decidedAt: '2026-10-21T09:12:00' },
    { id: 'APR-0028', kind: 'Rule set version', title: 'FX deal validation · v3', ruleKey: 'fx.deal-validation', versionNo: 3, submittedBy: PAMELA, needsRole: 'Approver', status: 'Approved', at: '2026-09-26T14:00:00', decidedBy: FEMI, decidedAt: '2026-09-29T16:05:00', sourceRef: 'TC-2026-22' },
    { id: 'APR-0027', kind: 'Rule set version', title: 'Off-market rate review · v2', ruleKey: 'risk.off-market-review', versionNo: 2, submittedBy: TUNDE, needsRole: 'Approver', status: 'Approved', at: '2026-09-25T09:00:00', decidedBy: FEMI, decidedAt: '2026-09-28T15:30:00' },
    { id: 'APR-0026', kind: 'Guardrail change', title: 'FX confirmation matching · amount cap', ruleKey: 'conf.fx-matching', guardrailId: 'GR-3', submittedBy: TUNDE, needsRole: 'Compliance', status: 'Approved', at: '2026-08-04T10:00:00', decidedBy: NGOZI, decidedAt: '2026-08-05T12:00:00' },
    { id: 'APR-0025', kind: 'Rule set version', title: 'Posting rules · v9', ruleKey: 'acct.posting-rules', versionNo: 9, submittedBy: PAMELA, needsRole: 'Approver', status: 'Approved', at: '2026-07-27T11:00:00', decidedBy: FEMI, decidedAt: '2026-07-29T12:40:00', sourceRef: 'FC-2026-12' },
    { id: 'APR-0024', kind: 'Autonomy change', title: 'Settlement payment screening · Act within bounds', ruleKey: 'aml.settlement-screening', submittedBy: TUNDE, needsRole: 'Approver', status: 'Rejected', reason: 'Not before the screening agent passes its golden set.', at: '2026-07-10T09:00:00', decidedBy: FEMI, decidedAt: '2026-07-11T14:20:00' },
  ];
}

/* ---------- AI governance (§8.5) ---------- */

export function seedGovernance() {
  return {
    autonomy: [
      { id: 'AU-1', ruleKey: 'risk.off-market-review', context: 'Deviation between 0.5% and 3%', agent: 'Off-market rate reviewer', agentStatus: 'Promoted', autonomy: 'Act with approval', bounds: '', pending: null },
      { id: 'AU-2', ruleKey: 'fx.deal-validation', context: 'Large off-market rate referral', agent: 'Off-market rate reviewer', agentStatus: 'Promoted', autonomy: 'Act with approval', bounds: '', pending: null },
      { id: 'AU-3', ruleKey: 'cpty.product-eligibility', context: 'C-rated forwards', agent: 'Counterparty eligibility advisor', agentStatus: 'Golden set passed', autonomy: 'Advise', bounds: '', pending: null },
      { id: 'AU-4', ruleKey: 'conf.fx-matching', context: 'MT300 rate outside tolerance', agent: 'Confirmation matching assistant', agentStatus: 'Promoted', autonomy: 'Act within bounds', bounds: 'Rate difference up to 0.05% and confidence at least 0.95', pending: null },
      { id: 'AU-5', ruleKey: 'aml.settlement-screening', context: 'Screening hit on payments ≥ USD 250,000', agent: 'Payment screening assistant', agentStatus: 'New', autonomy: 'Advise', bounds: '', pending: null },
    ],
    guardrails: [
      { id: 'GR-1', ruleKey: 'risk.off-market-review', text: 'No agent may clear a deal whose rate is more than 3% from mid.', effect: 'Veto', state: 'Approved' },
      { id: 'GR-2', ruleKey: 'fx.deal-validation', text: 'An agent may not change Valid from No to Yes.', effect: 'Veto', state: 'Approved' },
      { id: 'GR-3', ruleKey: 'conf.fx-matching', text: 'Agent matches are capped at USD 5,000,000 per confirmation.', effect: 'Cap', state: 'Approved' },
      { id: 'GR-4', ruleKey: 'aml.settlement-screening', text: 'Every screening hit above USD 1,000,000 needs a person to approve the release.', effect: 'Force approval', state: 'Waiting for Compliance' },
      { id: 'GR-5', ruleKey: 'cpty.product-eligibility', text: 'An agent may not make a D-rated counterparty eligible.', effect: 'Veto', state: 'Approved' },
    ],
    agents: [
      { id: 'AG-1', name: 'Off-market rate reviewer', rules: ['risk.off-market-review', 'fx.deal-validation'], version: 'v1.3', status: 'Active', acceptedPct: 84, overriddenPct: 16, actingAs: 'Act with approval' },
      { id: 'AG-2', name: 'Counterparty eligibility advisor', rules: ['cpty.product-eligibility'], version: 'v0.9', status: 'Active', acceptedPct: 77, overriddenPct: 23, actingAs: 'Advise' },
      { id: 'AG-3', name: 'Confirmation matching assistant', rules: ['conf.fx-matching'], version: 'v2.1', status: 'Active', acceptedPct: 93, overriddenPct: 7, actingAs: 'Act within bounds' },
      { id: 'AG-4', name: 'Payment screening assistant', rules: ['aml.settlement-screening'], version: 'v0.4', status: 'Shadow', acceptedPct: 61, overriddenPct: 39, actingAs: 'Advise' },
    ],
    killSwitches: [],
    suggestions: [
      {
        id: 'SG-1',
        ruleKey: 'fx.deal-validation',
        title: 'Block NDFs with expired KYC',
        plain: 'If product is FX NDF and counterparty KYC status is Expiring, then add reason NDF_KYC_EXPIRING (Warning).',
        evidence: '14 NDFs in the last 30 days were booked with expiring KYC; 9 were later amended by the back office.',
        decision: dec('', 'NDF with expiring KYC', 'NDFs with counterparties whose KYC is expiring get a warning.', {
          priority: 45,
          effective: '2026-11-13',
          owner: FX_OWNER,
          conds: [cond('product', '=', 'FX NDF'), cond('kyc', '=', 'Expiring')],
          then: [reason('NDF_KYC_EXPIRING', 'Warning')],
        }),
        dismissedUntil: null,
      },
      {
        id: 'SG-2',
        ruleKey: 'lim.check-outcome',
        title: 'Funds above USD 3m need an override',
        plain: 'If counterparty segment is Fund and deal amount (USD eq.) is more than 3,000,000, then set Outcome to Override needed.',
        evidence: 'Reviewers overrode the agent on 11 of 12 fund deals between USD 3m and 5m this month.',
        decision: dec('', 'Fund above USD 3m', 'Fund counterparties need an override above USD 3 million.', {
          priority: 35,
          effective: '2026-11-13',
          owner: 'Chief Risk Officer',
          conds: [cond('segment', '=', 'Fund'), cond('amount', '>', 3000000)],
          then: [setOut('Outcome', 'Override needed')],
        }),
        dismissedUntil: null,
      },
    ],
  };
}

/* ---------- Explain: the result log (§8.3) ---------- */

export function seedResults() {
  const r = (id, ref, ruleKey, ruleName, module, businessDate, versionNo, latencyMs, outcome, inputs, steps, agentRun = null, at = `${businessDate}T10:40:00`) => ({
    id,
    ref,
    ruleKey,
    ruleName,
    module,
    businessDate,
    versionNo,
    latencyMs,
    outcome,
    inputs,
    steps,
    agentRun,
    at,
  });
  return [
    r(
      'RES-88412',
      'FXS-2026-0412',
      'fx.deal-validation',
      'FX deal validation',
      'FX Deal Capture',
      '2026-11-12',
      3,
      2.4,
      { label: 'Valid · 1 warning · referred', tone: 'amber' },
      [
        ['Product', 'FX Spot'],
        ['Value date is a business day', 'Yes'],
        ['Tenor (days)', '2'],
        ['Counterparty KYC status', 'Current'],
        ['Limit check result', 'Pass'],
        ['Settlement instructions on file', 'Yes'],
        ['Rate deviation from mid (%)', '0.9'],
        ['Deal amount (USD eq.)', '2,500,000'],
        ['Counterparty internal rating', 'B'],
      ],
      [
        { kind: 'decision', name: 'Large off-market rate', text: 'Decision "Large off-market rate" fired because rate deviation from mid (%) is 0.9 and deal amount (USD eq.) is 2,500,000 → add OFF_MARKET_RATE (Warning) and refer to the Off-market rate reviewer.' },
        { kind: 'default', name: 'Otherwise', text: 'No row of "Deal checks" matched, so the default row answered: Valid Yes.' },
        { kind: 'result', name: 'Result', text: 'Valid Yes with 1 warning (OFF_MARKET_RATE), referred to the Off-market rate reviewer. Decided by v3, in force on 12/11/2026.' },
      ],
      {
        agent: 'Off-market rate reviewer',
        version: 'v1.3',
        proposal: 'Clear the off-market flag: the rate matches the 10:42 CBN window fix.',
        confidence: 0.86,
        guardrail: 'Passed: the deviation (0.9%) is under the 3% veto.',
        rationale: 'The quoted rate is within 0.05% of the CBN window fix published at 10:42; the screen mid was stale by 6 minutes.',
        evidence: ['CBN window fix 10:42: 1,602.40', 'Screen mid 10:36: 1,588.10', 'Deal rate: 1,602.70'],
        autonomy: 'Act with approval',
        final: 'Accepted by Femi Adeyemi at 10:51',
      },
      '2026-11-12T10:44:00'
    ),
    r('RES-88409', 'FXF-2026-0198', 'fx.deal-validation', 'FX deal validation', 'FX Deal Capture', '2026-11-12', 3, 1.9, { label: 'Valid · 1 warning', tone: 'amber' },
      [['Product', 'FX Forward'], ['Tenor (days)', '400'], ['Counterparty KYC status', 'Current'], ['Limit check result', 'Pass'], ['Deal amount (USD eq.)', '1,200,000']],
      [
        { kind: 'decision', name: 'Tenor maximum · FX Forward', text: 'Decision "Tenor maximum · FX Forward" fired because product is FX Forward and tenor (days) is 400 → add TENOR_ABOVE_MAX (Warning).' },
        { kind: 'default', name: 'Otherwise', text: 'No row of "Deal checks" matched, so the default row answered: Valid Yes.' },
        { kind: 'result', name: 'Result', text: 'Valid Yes with 1 warning (TENOR_ABOVE_MAX). Decided by v3, in force on 12/11/2026.' },
      ], null, '2026-11-12T09:58:00'),
    r('RES-88395', 'FXS-2026-0409', 'fx.deal-validation', 'FX deal validation', 'FX Deal Capture', '2026-11-11', 3, 2.1, { label: 'Not valid', tone: 'red' },
      [['Product', 'FX Spot'], ['Value date is a business day', 'Yes'], ['Counterparty KYC status', 'Expired'], ['Limit check result', 'Pass'], ['Deal amount (USD eq.)', '800,000']],
      [
        { kind: 'row', name: 'KYC expired', text: 'Row "KYC expired" of "Deal checks" matched because counterparty KYC status is Expired → Valid No, add KYC_EXPIRED (Error).' },
        { kind: 'result', name: 'Result', text: 'Not valid (KYC_EXPIRED). The save was blocked. Decided by v3, in force on 11/11/2026.' },
      ], null, '2026-11-11T15:12:00'),
    r('RES-88371', 'FXW-2026-0077', 'fx.deal-validation', 'FX deal validation', 'FX Deal Capture', '2026-11-11', 3, 2.6, { label: 'Valid · 2 warnings', tone: 'amber' },
      [['Product', 'FX Swap'], ['Tenor (days)', '91'], ['Limit check result', 'Override needed'], ['Settlement instructions on file', 'No']],
      [
        { kind: 'row', name: 'Limit override needed', text: 'Row "Limit override needed" matched because limit check result is Override needed → add LIMIT_OVERRIDE_NEEDED (Warning).' },
        { kind: 'row', name: 'Settlement instructions missing', text: 'Row "Settlement instructions missing" matched because settlement instructions on file is No → add SSI_MISSING (Warning).' },
        { kind: 'result', name: 'Result', text: 'Valid Yes with 2 warnings. Decided by v3, in force on 11/11/2026.' },
      ], null, '2026-11-11T11:20:00'),
    r('RES-88350', 'BND-2026-0331', 'acct.posting-rules', 'Posting rules', 'Accounting', '2026-11-11', 9, 1.2, { label: 'Posted', tone: 'green' },
      [['Product class', 'Bonds'], ['Accounting category', 'FVOCI'], ['Deal event', 'Trade booked'], ['Trade direction', 'Buy']],
      [
        { kind: 'decision', name: 'BNDBANKAFSBUY', text: 'Decision "BNDBANKAFSBUY" fired because product class is Bonds, accounting category is FVOCI, deal event is Trade booked and trade direction is Buy → Dr Investment securities – FVOCI, Cr Nostro – settlement (NGN).' },
        { kind: 'result', name: 'Result', text: 'Posted to the two accounts above. Decided by v9, in force on 11/11/2026.' },
      ], null, '2026-11-11T10:02:00'),
    r('RES-88322', 'MMP-2026-0912', 'mm.deal-validation', 'Money market deal validation', 'Money Market Deal Capture', '2026-11-10', 2, 1.4, { label: 'Valid', tone: 'green' },
      [['Tenor (days)', '30'], ['Counterparty KYC status', 'Current'], ['Settlement instructions on file', 'Yes']],
      [{ kind: 'result', name: 'Result', text: 'No decision fired, so the deal is valid. Decided by v2, in force on 10/11/2026.' }], null, '2026-11-10T14:45:00'),
    r('RES-88301', 'PAY-2026-1188', 'aml.settlement-screening', 'Settlement payment screening', 'Payments', '2026-11-10', 4, 3.8, { label: 'Held · referred', tone: 'amber' },
      [['Deal amount (USD eq.)', '420,000'], ['Settlement instructions on file', 'Yes'], ['Counterparty segment', 'Corporate']],
      [
        { kind: 'decision', name: 'Screening hit on a large payment', text: 'Decision "Screening hit on a large payment" fired because deal amount (USD eq.) is 420,000 → set Release to Refer, add SCREENING_HIT (Warning) and refer to the Payment screening assistant.' },
        { kind: 'result', name: 'Result', text: 'Held for review. Decided by v4, in force on 10/11/2026.' },
      ],
      {
        agent: 'Payment screening assistant',
        version: 'v0.4',
        proposal: 'Release: the hit is a partial name match on a different country.',
        confidence: 0.71,
        guardrail: 'No guardrail applies (amount under USD 1,000,000).',
        rationale: 'The beneficiary name shares two tokens with a listed entity, but the address and country differ.',
        evidence: ['Match score 0.62', 'Listed entity country: different', 'Beneficiary account opened 2019'],
        autonomy: 'Advise',
        final: 'Released by Ngozi Bello at 15:20',
      }, '2026-11-10T15:02:00'),
    r('RES-88277', 'MT300-0466', 'conf.fx-matching', 'FX confirmation matching (MT300)', 'Confirmations (SWIFT)', '2026-11-10', 2, 1.1, { label: 'Matched', tone: 'green' },
      [['Rate deviation from mid (%)', '0.004'], ['Deal amount (USD eq.)', '3,000,000']],
      [
        { kind: 'decision', name: 'Rate within tolerance', text: 'Decision "Rate within tolerance" fired because rate deviation from mid (%) is 0.004 → set Match to Matched.' },
        { kind: 'result', name: 'Result', text: 'Matched. Decided by v2, in force on 10/11/2026.' },
      ], null, '2026-11-10T09:31:00'),
    r('RES-88240', 'EOD-2026-1109-14', 'eod.exception-class', 'EOD exception classification', 'EOD', '2026-11-09', 2, 0.8, { label: 'BLOCKING', tone: 'red' },
      [['Settlement instructions on file', 'No'], ['Counterparty KYC status', 'Current']],
      [
        { kind: 'decision', name: 'Missing settlement instructions', text: 'Decision "Missing settlement instructions" fired because settlement instructions on file is No → raise a BLOCKING exception (Settlement failure).' },
        { kind: 'result', name: 'Result', text: 'BLOCKING. Decided by v2, in force on 09/11/2026.' },
      ], null, '2026-11-09T18:05:00'),
  ];
}

/* ---------- monitoring (§5.4.5) ---------- */

export const SERVICES = {
  'fx.deal-validation': [
    ['FX Deal Capture', 'v3', 'In step'],
    ['Deal amend service', 'v3', 'In step'],
    ['Batch upload', 'v3', 'Behind · 4 min'],
  ],
  'acct.posting-rules': [
    ['Accounting engine', 'v9', 'In step'],
    ['EOD posting run', 'v9', 'In step'],
  ],
};

// 40 recorded deals (13/10/2026 – 11/11/2026) for Simulate on history: 4 long forwards and 3 reversed swaps differ under v4
export function seedHistory() {
  const out = [];
  const base = new Date('2026-10-13T00:00:00');
  for (let i = 0; i < 40; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + Math.floor((i * 30) / 40));
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    let facts = { ...FX_CLEAN_DEAL };
    let ref = `FXS-2026-${String(300 + i).padStart(4, '0')}`;
    if ([3, 11, 22, 34].includes(i)) {
      facts = { ...facts, product: 'FX Forward', tenor: [380, 420, 455, 510][[3, 11, 22, 34].indexOf(i)] };
      ref = `FXF-2026-${String(150 + i).padStart(4, '0')}`;
    } else if ([7, 19, 28].includes(i)) {
      facts = { ...facts, product: 'FX Swap', tenor: 30, nearVd: '2026-11-20', farVd: '2026-11-18' };
      ref = `FXW-2026-${String(60 + i).padStart(4, '0')}`;
    } else if (i % 9 === 4) facts = { ...facts, kyc: 'Expiring' };
    else if (i % 11 === 5) facts = { ...facts, ssi: 'No' };
    else if (i % 13 === 6) facts = { ...facts, deviation: 0.8, amount: 1500000 };
    out.push({ ref, businessDate: day, facts });
  }
  return out;
}
