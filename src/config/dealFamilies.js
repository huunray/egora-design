import { entitiesStore, findEntity } from '../data/legalEntities.js';

/*
 * Deal families (Operation › Deals): the screens from the deal screen specifications
 *   mm    Money Market (EGORA-SCR-MMP-004): Deposit / Placement / Taking, Lending, Call Account Trade, Call Deposit
 *   repo  Repurchase Agreement (EGORA-SCR-RPO-002)
 *   fx    FX (EGORA-SCR-FXD-001): Spot, Outright Forwards, Swap, Non Deliverables Forwards, Non Deliverables Swap
 *   debt  Debt Instruments (EGORA-SCR-DI-004S): Zero Coupon Bonds (T-bills), Bonds, Promissory Notes
 * Every other product keeps the Treasury Bill form (family `legacy`).
 *
 * This file is reference data only: the tabs of each family, product set-ups (what a product fills in), SSIs,
 * the security master and the bank's holdings, instruments, charges set-ups and message set-ups. Rates, prices,
 * haircuts and GL codes are illustrative, as in the specifications.
 */

export const FAMILY_OF = {
  deposit: 'mm',
  lending: 'mm',
  'call-trade': 'mm',
  'call-deposit': 'mm',
  repo: 'repo',
  'fx-spot': 'fx',
  'fx-forward': 'fx',
  'fx-swap': 'fx',
  ndf: 'fx',
  nds: 'fx',
  zcb: 'debt',
  bond: 'debt',
  'promissory-note': 'debt',
};
export const familyOf = (productId) => FAMILY_OF[productId] ?? 'legacy';
export const isNewFamily = (productId) => familyOf(productId) !== 'legacy';

// The tabs of the deal screen (they replace the Deal Setup areas). `when` greys a tab out with `off` as its tooltip.
export const FAMILY_TABS = {
  mm: [
    { id: 'terms', label: 'Deal Terms' },
    { id: 'settlement', label: 'Maturity and Settlement' },
    { id: 'cashflow', label: 'Cash Flow Schedule' },
    { id: 'collateral', label: 'Collateral', when: (v) => v.secured, off: 'Collateral applies to secured products (MM_SECURED) only.' },
    { id: 'messages', label: 'Messages' },
  ],
  repo: [
    { id: 'terms', label: 'Deal Terms' },
    { id: 'settlement', label: 'Maturity and Settlement' },
    { id: 'cashflow', label: 'Cash Flow Schedule' },
    { id: 'collateral', label: 'Collateral' },
    { id: 'messages', label: 'Messages' },
  ],
  fx: [
    { id: 'terms', label: 'Deal Terms' },
    { id: 'settlement', label: 'Settlement and Compliance' },
    { id: 'cashflow', label: 'Cash Flow Schedule' },
    { id: 'swap', label: 'Swap Legs', when: (v) => v.dealType === 'FX swap', off: 'Swap legs apply to FX swaps only.' },
    { id: 'messages', label: 'Messages' },
  ],
  debt: [
    { id: 'terms', label: 'Main' },
    { id: 'settlement', label: 'Settlement and Charges' },
    { id: 'cashflow', label: 'Cash Flow Schedule' },
    { id: 'documents', label: 'External Documents' },
    { id: 'implied', label: 'Implied Terms' },
    { id: 'messages', label: 'Messages' },
  ],
};

/* ---------- shared lists ---------- */

export const ENTITY_DESK = { mm: 'MERISTEM / DESK_MM', repo: 'MERISTEM / DESK_MM', fx: 'MERISTEM / DESK_FX', debt: 'MERISTEM' };
export const AMEND_REASONS = ['Counterparty request', 'Booked in error', 'Settlement instructions changed', 'Price terms corrected', 'Customer request'];
export const CANCEL_REASONS = ['Booked in error', 'Duplicate deal', 'Counterparty withdrew', 'Wrong trading book'];
export const ADJUST_REASONS = ['Reference corrected', 'Notes updated', 'Counterparty request', 'Operational correction'];
export const PART_LIQUIDATION_REASONS = ['Counterparty request', 'Liquidity need', 'Limit reduction', 'Portfolio rebalancing'];
export const REVALUE_REASONS = ['Market rate moved', 'Month-end revaluation', 'Risk request', 'Price correction'];
export const CONFIRM_METHODS = ['SWIFT', 'E-mail', 'Recorded phone line', 'Signed confirmation'];
export const MESSAGE_CHANGE_REASONS = ['Counterparty asked for it', 'Custodian request', 'MT320 is enough for this bank', 'Advice via internet banking', 'sese.023 is enough'];
export const MM_TENORS = ['7 days', '14 days', '30 days', '60 days', '90 days', '180 days', '365 days'];
export const REPO_TENORS = ['1 day', '7 days', '14 days', '30 days', '60 days', '90 days'];
export const INTEREST_PAYMENTS = ['At maturity', 'Monthly', 'Quarterly'];
export const MM_MATURITY_INSTRUCTIONS = ['Repay principal and interest', 'Roll principal', 'Roll principal and interest'];
export const REPO_MATURITY_INSTRUCTIONS = ['Repurchase and return collateral', 'Roll cash and interest, same collateral', 'Roll cash only, same collateral'];
export const MM_SETTLEMENT_METHODS = ['Gross RTGS (from product)', 'Net settlement', 'Book transfer'];
export const MM_INVESTMENT_TYPES = ['Interbank placement', 'Interbank taking', 'Customer deposit', 'Customer loan', 'CBN standing facility'];
export const REPO_INVESTMENT_TYPES = ['Interbank reverse repo', 'Interbank repo', 'CBN standing facility'];
export const FX_TENORS = ['SPOT', '1W', '1M', '2M', '3M', '6M', '9M', '1Y', 'Broken'];
export const FX_CHANNELS = ['Voice', 'Platform', 'Branch'];
export const FX_BROKERS = ['None', 'Tullett Prebon', 'ICAP Africa', 'FMDQ Broker Desk'];
export const FX_PURPOSES = ['Import: goods', 'Import: services', 'School fees', 'Personal travel allowance', 'Loan repayment', 'Dividend repatriation'];
export const DEALING_METHODS_NEW = ['Phone', 'Broker', 'Platform'];
export const DEBT_TYPES = ['Upfront', 'Primary auction', 'Secondary market'];
export const CONFIRMATION_DEBT = ['SWIFT', 'SWIFT and e-mail', 'E-mail'];
export const DEBT_CUSTODIANS = ['CUST_LOCAL_01', 'CUST_INTL_01'];
export const CUSTODIAN_INFO = {
  CUST_LOCAL_01: { ssi: 'SSI-000301: CSD_LOCAL_01 a/c 30418', account: '30418', csd: 'CSD_LOCAL_01', email: 'ops@cust-local-01.example', bic: 'CSDNGLAXXXX' },
  CUST_INTL_01: { ssi: 'SSI-000245: CSD_INTL_01 a/c 77120', account: '77120', csd: 'CSD_INTL_01', email: 'ops@cust-intl-01.example', bic: 'CSDILULLXXX' },
  CUST_NGN_01: { ssi: 'CUST-NGN-001', account: 'CUST-NGN-001', csd: 'CSD_01', email: 'ops@cust-ngn-01.example', bic: 'CSDNGLAXXXX' },
};
export const OUR_BIC = 'MERINGLAXXX';
export const WHT_RATE = 0.1;
export const FX_TOLERANCE = 0.5; // % off market before a warning
export const FX_MARGIN_TIER_MAX = 10; // rate points
export const FX_DESK = { limit: 10_000_000, position: 6_200_000 }; // USD net open position
export const DEBT_PRICE_TOLERANCE = 0.25; // price points

/* ---------- counterparties ---------- */

const byShort = (s) => entitiesStore.getAll().find((e) => e.shortName === s);
export const entityIdOf = (shortName) => byShort(shortName)?.id ?? '';
// a bank or the central bank is an interbank counterparty; corporates and individuals are customers
export const isCustomer = (id) => ['CORP', 'IND'].includes(findEntity(id)?.typeCode);
export const cptyCode = (id) => findEntity(id)?.shortName ?? '';
export const cptyBic = (id) => {
  const s = cptyCode(id).replace(/[^A-Z]/g, '');
  return s ? `${s.padEnd(4, 'X').slice(0, 4)}NGLAXXX` : '';
};
export const cptyEmail = (id) => {
  const s = cptyCode(id).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return s ? `treasury.ops@${s}.example` : '';
};
// master agreements on file (GMRA for repo): banks and the central bank have one; corporates do not
export const masterAgreement = (id) => (isCustomer(id) || !findEntity(id) ? '' : 'GMRA 2011');

/* ---------- SSIs (Static Data) ---------- */

const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 900, 7);
// the counterparty's SSIs in a currency (cash), and its securities SSI
export function cptySsis(id, ccy) {
  const code = cptyCode(id);
  if (!code) return [];
  const n = 400 + hash(`${code}${ccy}`);
  return [
    `SSI-${String(n).padStart(6, '0')}: ${code} ${ccy} ${ccy === 'NGN' ? 'RTGS' : 'nostro'}`,
    `SSI-${String(n + 1).padStart(6, '0')}: ${code} ${ccy} settlement`,
  ];
}
export const cptySecuritiesSsi = (id) => (cptyCode(id) ? `SSI-${String(500 + hash(cptyCode(id))).padStart(6, '0')}: ${cptyCode(id)} / CSD_01` : '');
export const OUR_SSIS = {
  NGN: ['SSI-000411: MERISTEM NGN settlement', 'SSI-000102: MERISTEM NGN RTGS'],
  USD: ['SSI-000245: MERISTEM USD nostro', 'SSI-000246: MERISTEM USD Citi NY'],
  GBP: ['SSI-000255: MERISTEM GBP nostro'],
  EUR: ['SSI-000265: MERISTEM EUR nostro'],
};
export const ourSsis = (ccy) => OUR_SSIS[ccy] ?? [`SSI-000299: MERISTEM ${ccy} nostro`];
export const OUR_SECURITIES_ACCOUNTS = ['CUST-NGN-001', 'CUST-NGN-002'];

/* ---------- money market products (sub-products) ---------- */

// code, direction, secured, rate band, day count, call (no tenor) — the product fills these in
const mm = (id, name, code, o) => ({ id, name, code, currency: 'NGN', rateType: 'Fixed', dayCount: 'ACT/365 Fixed', interestPayments: INTEREST_PAYMENTS, band: [5, 35], ...o });
export const MM_PRODUCTS = {
  deposit: [
    mm('mm-plc-interbank', 'Interbank placement', 'MM_PLC_FIXED_INTERBANK', { direction: 'Placement', rate: 18.5, tenor: '90 days', cpty: 'ZENITH', investmentType: 'Interbank placement' }),
    mm('mm-tkg-corp', 'Corporate taking', 'MM_TKG_FIXED_CORP', { direction: 'Taking', rate: 15, tenor: '90 days', cpty: 'DANGOTE', investmentType: 'Customer deposit' }),
    mm('mm-plc-secured', 'Secured placement', 'MM_PLC_SECURED_INST', { direction: 'Placement', secured: true, rate: 17, tenor: '90 days', cpty: 'ACCESS', investmentType: 'Interbank placement' }),
    mm('mm-tkg-secured', 'Secured taking', 'MM_TKG_SECURED_INST', { direction: 'Taking', secured: true, rate: 16, tenor: '90 days', cpty: 'ZENITH', investmentType: 'Interbank taking' }),
    mm('cbn-sdf', 'CBN Standing Deposit Facility', 'MM_PLC_CBN_SDF', { direction: 'Placement', rate: 25.75, tenor: '7 days', cpty: 'CBN', investmentType: 'CBN standing facility', whtExempt: true }),
  ],
  lending: [
    mm('lnd-term-corp', 'Term loan, corporate', 'MM_LND_TERM_CORP', { direction: 'Placement', rate: 24, tenor: '180 days', cpty: 'MTN-NG', investmentType: 'Customer loan' }),
    mm('lnd-secured', 'Secured lending', 'MM_LND_SECURED', { direction: 'Placement', secured: true, rate: 22.5, tenor: '90 days', cpty: 'NBL', investmentType: 'Customer loan' }),
  ],
};
// Call Account Trade / Call Deposit: one product per currency, no tenor or maturity date
export const callProduct = (productId, ccy) =>
  productId === 'call-deposit'
    ? mm(`ccy-${ccy}`, ccy, `MM_CALL_DEP_${ccy}`, { currency: ccy, direction: 'Taking', call: true, rate: 12, cpty: 'DANGOTE', investmentType: 'Customer deposit', interestPayments: ['Monthly', 'At maturity'] })
    : mm(`ccy-${ccy}`, ccy, `MM_CALL_IB_${ccy}`, { currency: ccy, direction: 'Placement', call: true, rate: 20, cpty: 'ACCESS', investmentType: 'Interbank placement', interestPayments: ['At maturity'] });

/* ---------- repo products ---------- */

const rp = (id, name, code, o) => ({ id, name, code, currency: 'NGN', dayCount: 'ACT/365 Fixed', band: [5, 35], ...o });
export const REPO_PRODUCTS = [
  rp('rr-classic-interbank', 'Classic reverse repo, term', 'RR_CLASSIC_INTERBANK', { kind: 'Classic', term: 'term', direction: 'Reverse repo', rate: 19, tenor: '30 days', cpty: 'ZENITH', investmentType: 'Interbank reverse repo' }),
  rp('rp-classic-interbank', 'Classic repo, term', 'RP_CLASSIC_INTERBANK', { kind: 'Classic', term: 'term', direction: 'Repo', rate: 18, tenor: '30 days', cpty: 'ACCESS', investmentType: 'Interbank repo' }),
  rp('rr-classic-open', 'Classic reverse repo, open', 'RR_CLASSIC_OPEN', { kind: 'Classic', term: 'open', direction: 'Reverse repo', rate: 18, cpty: 'ACCESS', investmentType: 'Interbank reverse repo' }),
  rp('rr-bsb-interbank', 'Sell and buy back, term', 'RR_BSB_INTERBANK', { kind: 'Sell and buy back', term: 'term', direction: 'Reverse repo', rate: 19.5, tenor: '14 days', cpty: 'ZENITH', investmentType: 'Interbank reverse repo' }),
  rp('cbn-slf', 'CBN Standing Lending Facility', 'RP_CBN_SLF', { kind: 'Classic', term: 'term', direction: 'Repo', rate: 30.75, tenor: '1 day', cpty: 'CBN', investmentType: 'CBN standing facility' }),
];

/* ---------- FX products ---------- */

export const FX_PRODUCTS = {
  'fx-spot': { code: 'FX_SPOT_CORP', dealType: 'Spot', tenor: 'SPOT', cpty: 'DANGOTE' },
  'fx-forward': { code: 'FX_FWD_CORP', dealType: 'Outright forward', tenor: '6M', cpty: 'DANGOTE' },
  'fx-swap': { code: 'FX_SWAP_IB', dealType: 'FX swap', tenor: 'SPOT', farTenor: '1M', cpty: 'ZENITH' },
  ndf: { code: 'FX_NDF_IB', dealType: 'Outright forward', tenor: '3M', cpty: 'CITI-NY', nonDeliverable: true },
  nds: { code: 'FX_NDS_IB', dealType: 'FX swap', tenor: 'SPOT', farTenor: '3M', cpty: 'SCB-LON', nonDeliverable: true },
};
// mid market spot by pair (Market Data, signed-off set at trade time) and forward points per month
export const FX_MARKET = {
  'USD/NGN': { spot: 1519.5, pointsPerMonth: 20 },
  'EUR/NGN': { spot: 1648.2, pointsPerMonth: 22 },
  'GBP/NGN': { spot: 1930.4, pointsPerMonth: 26 },
  'EUR/USD': { spot: 1.0842, pointsPerMonth: 0.0021 },
  'GBP/USD': { spot: 1.2711, pointsPerMonth: 0.0018 },
  'USD/ZAR': { spot: 18.12, pointsPerMonth: 0.09 },
};
export const fxMarket = (pair) => FX_MARKET[pair] ?? { spot: 1, pointsPerMonth: 0 };

/* ---------- securities: master, eligibility and the bank's holdings ---------- */

export const SECURITIES = [
  { id: 'SEC-TB-0627', type: 'Treasury bill', description: 'Treasury bill, 25/06/2027', maturity: '2027-06-25', price: 98, haircut: 2, eligible: true },
  { id: 'SEC-TB-0327', type: 'Treasury bill', description: 'Treasury bill, 25/03/2027', maturity: '2027-03-25', price: 98.9, haircut: 2, eligible: true },
  { id: 'SEC-GB-2031', type: 'Government bond', description: 'Government bond, 15/03/2031', maturity: '2031-03-15', price: 95, haircut: 8, eligible: true, coupon: 12.5, couponDates: ['03-15', '09-15'] },
  { id: 'SEC-FGN-2034', type: 'Government bond', description: 'FGN MAR 2034', maturity: '2034-03-18', price: 101.25, haircut: 5, eligible: true, coupon: 15.45, couponDates: ['03-18', '09-18'] },
  { id: 'SEC-CP-DNG-27', type: 'Commercial paper', description: 'Dangote Cement CP, 2027', maturity: '2027-08-30', price: 92.4, haircut: 15, eligible: false },
];
export const findSecurity = (id) => SECURITIES.find((s) => s.id === id);
export const BANK_HOLDINGS = [
  { id: 'SEC-TB-0627', free: 785_000_000 },
  { id: 'SEC-TB-0327', free: 400_000_000 },
  { id: 'SEC-GB-2031', free: 250_000_000 },
];

/* ---------- debt instruments (Instrument master) ---------- */

const plus = (iso, days) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const BASE = '2026-11-03';
const bill = (id, name, isin, days, quote, o = {}) => ({
  id, name, isin, kind: 'bill', type: 'Treasury bill (discount)', badge: 'Treasury bill', issuer: 'Federal Government (sovereign)', currency: 'NGN', issueDate: BASE, maturityDate: plus(BASE, days), tenorDays: days,
  coupon: 0, dayCount: 'Actual/365', denomination: 1000, redemption: 'At par (100%) on maturity', optionality: 'None', cycle: 'T+0 (primary), T+2 (secondary)', csd: 'CSD_LOCAL_01', custodian: 'CUST_LOCAL_01', quote, rate: quote?.mid ?? 17.5, ...o,
});
const bondI = (id, name, isin, o) => ({ id, kind: 'bond', name, isin, denomination: 1000, redemption: 'Bullet at par (100%)', optionality: 'None (not callable)', cycle: 'T+2', frequency: 2, ...o });
export const DEBT_INSTRUMENTS = {
  zcb: [
    // "Treasury Bill" keeps the old NTB 91-day id so saved deals still resolve
    bill('ntb-91', 'Treasury Bill', 'NGTB27020301', 91, { bid: 17.6, ask: 17.4, mid: 17.5 }),
    bill('ntb-182', 'NTB 182-day', 'NGTB27050302', 182, { bid: 18.8, ask: 18.5, mid: 18.65 }),
    bill('ntb-364', 'NTB 364-day', 'NGTB27110203', 364, null),
  ],
  bond: [
    bondI('corp-a-2037', 'CORP_A 6.375% 2037', 'XS2703150412', { type: 'Fixed-rate corporate bond', badge: 'Corporate bond', issuer: 'CORP_A', currency: 'USD', seniority: 'Senior unsecured', issueDate: '2023-09-15', maturityDate: '2037-09-15', coupon: 6.375, couponDates: ['03-15', '09-15'], dayCount: '30E/360', csd: 'CSD_INTL_01', custodian: 'CUST_INTL_01', quote: { bid: 101.15, ask: 101.25, mid: 101.2 }, price: 101.25 }),
    bondI('fgn-2029', 'FGN APR 2029', 'NGFGN2029041', { type: 'FGN bond (fixed coupon)', badge: 'Government bond', issuer: 'Federal Government of Nigeria', currency: 'NGN', seniority: 'Sovereign', issueDate: '2019-04-26', maturityDate: '2029-04-26', coupon: 14.55, couponDates: ['04-26', '10-26'], dayCount: 'Actual/365', csd: 'CSD_LOCAL_01', custodian: 'CUST_LOCAL_01', quote: { bid: 98.1, ask: 98.4, mid: 98.25 }, price: 98.4 }),
    bondI('fgn-2034', 'FGN MAR 2034', 'NGFGN2034031', { type: 'FGN bond (fixed coupon)', badge: 'Government bond', issuer: 'Federal Government of Nigeria', currency: 'NGN', seniority: 'Sovereign', issueDate: '2024-03-18', maturityDate: '2034-03-18', coupon: 15.45, couponDates: ['03-18', '09-18'], dayCount: 'Actual/365', csd: 'CSD_LOCAL_01', custodian: 'CUST_LOCAL_01', quote: { bid: 101.1, ask: 101.4, mid: 101.25 }, price: 101.25 }),
  ],
  'promissory-note': [
    bill('cp-dangote-270', 'Dangote Cement PN 270-day', 'NGDCPN27080301', 270, { bid: 21.2, ask: 20.8, mid: 21 }, { issuer: 'Dangote Cement Plc', type: 'Promissory note (discount)', badge: 'Promissory note' }),
    bill('cp-mtn-180', 'MTN Nigeria PN 180-day', 'NGMTNP27050201', 180, { bid: 20.4, ask: 20.1, mid: 20.25 }, { issuer: 'MTN Nigeria Communications Plc', type: 'Promissory note (discount)', badge: 'Promissory note' }),
    bill('pn-fgn-365', 'FGN Promissory Note 365-day', 'NGFGPN27110301', 365, { bid: 19, ask: 18.8, mid: 18.9 }, { type: 'Promissory note (discount)', badge: 'Promissory note' }),
  ],
};
export const DEBT_PRODUCT_CODE = { zcb: 'DI_TBILL', bond: 'DI_BOND', 'promissory-note': 'DI_PN' };
export const findInstrument = (productId, id) => (DEBT_INSTRUMENTS[productId] ?? []).find((i) => i.id === id);
export const instrumentLabel = (i) => (i ? `${i.isin} ${i.name}` : '');
// the bank's holdings of an instrument (lots it can sell): nominal held, amortised cost and OCI reserve today
export const DEBT_HOLDINGS = {
  'corp-a-2037': [{ lot: 1, deal: 'BND2026/0000101', nominal: 2_000_000, amortisedCost: 2_023_879.84, oci: 18_025.88, purchaseCost: 2_025_000 }],
  'fgn-2034': [{ lot: 1, deal: 'BND2026/0000088', nominal: 500_000_000, amortisedCost: 503_120_400, oci: 1_250_000, purchaseCost: 506_250_000 }],
  'fgn-2029': [{ lot: 1, deal: 'BND2026/0000061', nominal: 250_000_000, amortisedCost: 244_310_000, oci: -2_140_000, purchaseCost: 241_500_000 }],
  'ntb-91': [{ lot: 1, deal: 'ZCB2026/0000102', nominal: 5_000_000_000, amortisedCost: 4_788_867_833.22, oci: -5_351_422.36, purchaseCost: 4_563_698_650 }],
  'ntb-182': [{ lot: 1, deal: 'ZCB2026/0000102', nominal: 5_000_000_000, amortisedCost: 4_788_867_833.22, oci: -5_351_422.36, purchaseCost: 4_563_698_650 }],
  'ntb-364': [{ lot: 1, deal: 'ZCB2026/0000077', nominal: 1_000_000_000, amortisedCost: 862_400_000, oci: 410_000, purchaseCost: 840_000_000 }],
};
export const DEBT_DOCUMENTS = [
  { id: 'management-approval', name: 'Management Approval' },
  { id: 'client-mandate', name: 'CLIENT MANDATE 06' },
  { id: 'customer-request', name: 'Customer Request Form' },
  { id: 'allocation-notice', name: 'Allocation Notice' },
  { id: 'evidence-of-payment', name: 'Evidence of Payment' },
];

/* ---------- charges set-up (Charges BRD): by family ---------- */
// basis: pct (of `of`), flat, wht; waivable unless tax
export const CHARGES_SETUP = {
  mm: [
    { code: 'WHT_INT_10', type: 'Tax', basis: 'Withholding tax: 10% of gross interest, deducted by counterparty', kind: 'wht' },
    { code: 'MM_DEAL_FEE', type: 'Fee', basis: 'Deal fee per placement', kind: 'flat', amount: 5000, waivedByDefault: (v) => !v.customer },
  ],
  repo: [
    { code: 'CUST_COMM', type: 'Fee', basis: 'Custodian commission: 0.01% of cash amount', kind: 'pct', rate: 0.0001, of: 'cash' },
    { code: 'SEC_TRF_FEE', type: 'Fee', basis: 'Securities transfer fee per DVP leg', kind: 'flat', amount: 5000 },
  ],
  fx: [
    { code: 'FX_COMM', type: 'Fee', basis: 'FX commission: 0.10% of deal amount', kind: 'pct', rate: 0.001, of: 'deal', ccy: 'base', waivedByDefault: (v) => v.customer },
    { code: 'PAY_FEE', type: 'Fee', basis: 'Outgoing payment fee', kind: 'flat', amount: 2500, ccy: 'NGN' },
  ],
  debt: [
    { code: 'CUST_COMM', type: 'Fee', basis: 'Custodian commission: 0.01% of settlement amount', kind: 'pct', rate: 0.0001, of: 'settlement' },
    { code: 'SEC_TRF_FEE', type: 'Fee', basis: 'Per deal', kind: 'flat', amount: 50, ngnAmount: 5000 },
    { code: 'WHT_CPN_10', type: 'Tax', basis: 'On each coupon received (10%)', kind: 'whtCoupon', bondBuy: true },
    { code: 'WHT_ZC_10', type: 'Tax', basis: 'WHT Zero Coupon: 10% of the discount, withheld at maturity', kind: 'whtDiscount', billBuy: true },
  ],
};
