import {
  CONFIRMATION_DEBT,
  CUSTODIAN_INFO,
  DEALING_METHODS_NEW,
  DEBT_CUSTODIANS,
  DEBT_TYPES,
  ENTITY_DESK,
  FX_BROKERS,
  FX_CHANNELS,
  FX_PURPOSES,
  FX_TENORS,
  MM_INVESTMENT_TYPES,
  MM_MATURITY_INSTRUCTIONS,
  MM_SETTLEMENT_METHODS,
  MM_TENORS,
  OUR_SECURITIES_ACCOUNTS,
  REPO_INVESTMENT_TYPES,
  REPO_MATURITY_INSTRUCTIONS,
  REPO_TENORS,
  cptyCode,
  cptySecuritiesSsi,
  cptySsis,
  familyOf,
  isCustomer,
  masterAgreement,
  ourSsis,
} from './dealFamilies.js';
import { TRADING_BOOKS } from './dealProducts.js';
import { addDays, dayText, directionLabel, fmt, mmProduct, num, pairsOf, repoProduct } from '../data/dealMath.js';

// working days from trade to settlement (T+n)
const businessDaysBetween = (a, b) => {
  if (!a || !b || b <= a) return 0;
  let n = 0;
  for (let d = addDays(a, 1); d <= b; d = addDays(d, 1)) if (![0, 6].includes(new Date(`${d}T00:00:00`).getDay())) n += 1;
  return n;
};

/*
 * The fields of each deal family's tabs, in screen order. A field: { key, label, type, tab, group, req, show(v, f),
 * options (list or (v, f, productId) => list), get(v, f, x) for read-only values, ccy(v, f) for money, dp, full }.
 * type: ro · text · textarea · date · time · select · counterparty · money · rate · radio · quote · instrument · pl · fxValueDate
 * Labels may be functions of (v, f). x = { ref, dealStatus, dealer }.
 */

const amt = (n) => (n == null ? '' : fmt(n));
const CCYS = ['NGN', 'USD', 'GBP', 'EUR'];
const ro = (key, label, get, o = {}) => ({ key, label, type: 'ro', get, ...o });
const opt = (list) => list.map((x) => (typeof x === 'string' ? { value: x, label: x } : x));
const ssiOpts = (list, current) => opt([...new Set([...list, ...(current ? [current] : [])])].filter(Boolean));

const common = {
  ref: ro('dealReference', 'Deal Reference', (v, f, x) => x.ref),
  status: ro('dealStatusView', 'Deal Status', (v, f, x) => x.dealStatus, { pill: true }),
  product: ro('productCode', 'Product', (v) => v.productCode, { req: true }),
  cpty: { key: 'counterparty', label: 'Counterparty', type: 'counterparty', req: true },
  trade: { key: 'tradeDate', label: 'Trade Date', type: 'date', req: true },
  notes: { key: 'dealNotes', label: 'Deal Notes', type: 'textarea', full: true },
};

/* ---------- Money Market ---------- */
const MM = [
  { ...common.ref, tab: 'terms', group: 'Deal' },
  { ...common.status, tab: 'terms', group: 'Deal' },
  { ...common.product, tab: 'terms', group: 'Deal' },
  ro('direction', 'Direction', (v) => v.direction, { tab: 'terms', group: 'Deal' }),
  { ...common.cpty, tab: 'terms', group: 'Deal' },
  ro('entityDesk', 'Entity / Desk', () => ENTITY_DESK.mm, { tab: 'terms', group: 'Deal' }),
  { ...common.trade, tab: 'terms', group: 'Deal' },
  { key: 'startDate', label: 'Start Date', type: 'date', req: true, tab: 'terms', group: 'Deal' },
  { key: 'currency', label: 'Currency', type: 'select', req: true, options: (v) => (v.call ? [v.currency] : CCYS), tab: 'terms', group: 'Deal' },
  { key: 'principal', label: 'Principal', type: 'money', req: true, ccy: (v) => v.currency, tab: 'terms', group: 'Deal' },
  { key: 'tenor', label: 'Tenor', type: 'select', options: MM_TENORS, req: true, show: (v) => !v.call, tab: 'terms', group: 'Deal' },
  ro('maturityDate', 'Maturity Date', (v, f) => dayText(f.maturityDate), { req: true, show: (v) => !v.call, tab: 'terms', group: 'Deal' }),
  { key: 'investmentType', label: 'Investment Type', type: 'select', options: MM_INVESTMENT_TYPES, tab: 'terms', group: 'Deal' },
  ro('rateType', 'Rate Type', (v) => v.rateType, { tab: 'terms', group: 'Interest' }),
  { key: 'rate', label: 'Rate (%)', type: 'rate', dp: 4, req: true, tab: 'terms', group: 'Interest' },
  ro('dayCount', 'Day Count', (v) => v.dayCount, { tab: 'terms', group: 'Interest' }),
  { key: 'interestPayment', label: 'Interest Payment', type: 'select', req: true, options: (v, f, p) => mmProduct(p, v.subProduct)?.interestPayments ?? ['At maturity'], tab: 'terms', group: 'Interest' },
  ro('grossInterest', 'Gross Interest', (v, f) => amt(f.gross), { num: true, tab: 'terms', group: 'Interest' }),
  ro('wht', (v) => (v.whtExempt ? 'WHT (exempt)' : 'WHT (10%)'), (v, f) => amt(f.wht), { num: true, tab: 'terms', group: 'Interest' }),
  ro('netInterest', 'Net Interest', (v, f) => amt(f.net), { num: true, tab: 'terms', group: 'Interest' }),
  { ...common.notes, tab: 'terms', group: 'Deal Notes' },

  { key: 'maturityInstruction', label: 'Maturity Instruction', type: 'select', options: MM_MATURITY_INSTRUCTIONS, req: true, tab: 'settlement', group: 'Maturity' },
  ro('maturityAmount', 'Maturity Amount', (v, f) => amt(f.maturityAmount), { num: true, tab: 'settlement', group: 'Maturity' }),
  { key: 'settlementMethod', label: 'Settlement Method', type: 'select', options: MM_SETTLEMENT_METHODS, tab: 'settlement', group: 'Settlement' },
  { key: 'bankPays', label: (v) => `Bank Pays (${v.direction === 'Taking' ? 'maturity' : 'start'})`, type: 'select', req: true, options: (v) => ssiOpts(cptySsis(v.counterparty, v.currency), v.bankPays), tab: 'settlement', group: 'Settlement' },
  { key: 'bankReceives', label: (v) => `Bank Receives (${v.direction === 'Taking' ? 'start' : 'maturity'})`, type: 'select', req: true, options: (v) => ssiOpts(ourSsis(v.currency), v.bankReceives), tab: 'settlement', group: 'Settlement' },
  ro('settlementMessage', 'Settlement Message', (v) => (isCustomer(v.counterparty) ? 'pacs.008 / MT103 (from SSI)' : 'pacs.009 / MT202 (from SSI)'), { tab: 'settlement', group: 'Settlement' }),
  { key: 'confirmationMethod', label: 'Confirmation Method', type: 'select', options: ['MT320 (SWIFT)', 'E-mail'], tab: 'settlement', group: 'Settlement' },
];

/* ---------- Repo ---------- */
const REPO = [
  { ...common.ref, tab: 'terms', group: 'Deal' },
  { ...common.status, tab: 'terms', group: 'Deal' },
  { ...common.product, tab: 'terms', group: 'Deal' },
  ro('typeDirection', 'Type / Direction', (v) => `${v.kind}, ${v.term} / ${v.direction}`, { tab: 'terms', group: 'Deal' }),
  // a product set to Both leaves the direction to the dealer
  { key: 'direction', label: 'Direction', type: 'select', req: true, options: ['Repo', 'Reverse repo'], show: (v) => repoProduct(v.subProduct)?.direction === 'Both', tab: 'terms', group: 'Deal' },
  { ...common.cpty, tab: 'terms', group: 'Deal' },
  ro('entityDesk', 'Entity / Desk', () => ENTITY_DESK.repo, { tab: 'terms', group: 'Deal' }),
  ro('masterAgreement', 'Master Agreement', (v) => masterAgreement(v.counterparty) || 'None on file', { tab: 'terms', group: 'Deal' }),
  { ...common.trade, tab: 'terms', group: 'Deal' },
  { key: 'startDate', label: 'Start Date', type: 'date', req: true, tab: 'terms', group: 'Deal' },
  { key: 'currency', label: 'Currency', type: 'select', req: true, options: CCYS, tab: 'terms', group: 'Deal' },
  { key: 'cashAmount', label: 'Cash Amount', type: 'money', req: true, ccy: (v) => v.currency, tab: 'terms', group: 'Deal' },
  { key: 'tenor', label: 'Tenor', type: 'select', options: REPO_TENORS, req: true, show: (v) => v.term !== 'open', tab: 'terms', group: 'Deal' },
  ro('maturityDate', 'Maturity Date', (v, f) => dayText(f.maturityDate), { req: true, show: (v) => v.term !== 'open', tab: 'terms', group: 'Deal' }),
  { key: 'investmentType', label: 'Investment Type', type: 'select', options: REPO_INVESTMENT_TYPES, tab: 'terms', group: 'Deal' },
  { key: 'rate', label: 'Repo Rate (%)', type: 'rate', dp: 4, req: true, tab: 'terms', group: 'Rate and Interest' },
  ro('dayCount', 'Day Count', (v) => v.dayCount, { tab: 'terms', group: 'Rate and Interest' }),
  ro('repoInterest', 'Repo Interest', (v, f) => (f.open ? 'Accrues until notice' : amt(f.interest)), { num: true, tab: 'terms', group: 'Rate and Interest' }),
  ro('repurchaseAmount', (v) => (v.kind === 'Sell and buy back' ? 'Repurchase Amount (forward price)' : 'Repurchase Amount'), (v, f) => (f.open ? 'On notice' : amt(f.repurchase)), { num: true, tab: 'terms', group: 'Rate and Interest' }),
  { ...common.notes, tab: 'terms', group: 'Deal Notes' },

  { key: 'maturityInstruction', label: 'Maturity Instruction', type: 'select', options: REPO_MATURITY_INSTRUCTIONS, req: true, tab: 'settlement', group: 'Maturity' },
  ro('repurchaseView', 'Repurchase Amount', (v, f) => (f.open ? 'On notice' : amt(f.repurchase)), { num: true, tab: 'settlement', group: 'Maturity' }),
  { key: 'settlementMethod', label: 'Settlement Method', type: 'select', options: ['DVP (from product)', 'Free of payment'], tab: 'settlement', group: 'Settlement' },
  { key: 'custodian', label: 'Custodian', type: 'select', options: ['CUST_NGN_01', 'CUST_LOCAL_01'], req: true, tab: 'settlement', group: 'Settlement' },
  { key: 'ourCashSsi', label: 'Our Cash SSI', type: 'select', req: true, options: (v) => ssiOpts(ourSsis(v.currency), v.ourCashSsi), tab: 'settlement', group: 'Settlement' },
  { key: 'cptyCashSsi', label: 'Counterparty Cash SSI', type: 'select', req: true, options: (v) => ssiOpts(cptySsis(v.counterparty, v.currency), v.cptyCashSsi), tab: 'settlement', group: 'Settlement' },
  { key: 'ourSecAccount', label: 'Our Securities Account', type: 'select', req: true, options: OUR_SECURITIES_ACCOUNTS, tab: 'settlement', group: 'Settlement' },
  { key: 'cptySecSsi', label: 'Counterparty Securities SSI', type: 'select', req: true, options: (v) => ssiOpts([cptySecuritiesSsi(v.counterparty)], v.cptySecSsi), tab: 'settlement', group: 'Settlement' },
  ro('depository', 'Depository (CSD)', (v) => CUSTODIAN_INFO[v.custodian]?.csd ?? 'CSD_01', { tab: 'settlement', group: 'Settlement' }),
  ro('settlementMessages', 'Settlement Messages', () => 'pacs.009 (cash); sese.023 (securities)', { tab: 'settlement', group: 'Settlement' }),
  { key: 'confirmationMethod', label: 'Confirmation Method', type: 'select', options: ['MT320 (SWIFT)', 'E-mail'], tab: 'settlement', group: 'Settlement' },
];

/* ---------- FX ---------- */
const swap = (v) => v.dealType === 'FX swap';
const FX = [
  { ...common.ref, tab: 'terms', group: 'Deal' },
  { ...common.status, tab: 'terms', group: 'Deal' },
  { ...common.product, tab: 'terms', group: 'Deal' },
  ro('dealType', 'Deal Type', (v) => v.dealType, { tab: 'terms', group: 'Deal' }),
  { ...common.cpty, tab: 'terms', group: 'Deal' },
  ro('entityBook', 'Entity / Book', () => ENTITY_DESK.fx, { tab: 'terms', group: 'Deal' }),
  ro('dealer', 'Dealer', (v, f, x) => `${x.dealer} (logged-in user)`, { tab: 'terms', group: 'Deal' }),
  { key: 'tradeDate', label: 'Trade Date', type: 'date', req: true, tab: 'terms', group: 'Deal' },
  { key: 'tradeTime', label: 'Trade Time', type: 'time', req: true, tab: 'terms', group: 'Deal' },
  { key: 'channel', label: 'Deal Channel', type: 'select', options: FX_CHANNELS, tab: 'terms', group: 'Deal' },
  { key: 'broker', label: 'Broker', type: 'select', options: FX_BROKERS, tab: 'terms', group: 'Deal' },
  { key: 'pair', label: 'Currency Pair', type: 'select', req: true, options: (v) => [...new Set([...pairsOf(), v.pair])].filter(Boolean), tab: 'terms', group: 'Deal' },
  { key: 'bankDirection', label: (v) => (swap(v) ? 'Bank Direction (near leg)' : 'Bank Direction'), type: 'select', req: true, options: (v, f) => [{ value: 'sells', label: directionLabel(true, f.base, f.quote) }, { value: 'buys', label: directionLabel(false, f.base, f.quote) }], tab: 'terms', group: 'Deal' },
  { key: 'dealAmount', label: (v, f) => `Deal Amount (${v.amountIn === 'Quote' ? f.quote : f.base})`, type: 'money', req: true, ccy: (v, f) => (v.amountIn === 'Quote' ? f.quote : f.base), tab: 'terms', group: 'Deal' },
  { key: 'amountIn', label: 'Amount Entered In', type: 'select', req: true, options: (v, f) => [{ value: 'Base', label: `Base (${f.base})` }, { value: 'Quote', label: `Quote (${f.quote})` }], tab: 'terms', group: 'Deal' },
  { key: 'tenor', label: (v) => (swap(v) ? 'Near Tenor' : 'Tenor'), type: 'select', req: true, options: (v) => (v.dealType === 'Spot' || swap(v) ? ['SPOT'] : FX_TENORS.filter((t) => t !== 'SPOT')), tab: 'terms', group: 'Deal' },
  ro('spotDate', 'Spot Date', (v, f) => dayText(f.spotDate), { tab: 'terms', group: 'Deal' }),
  { key: 'valueDate', label: (v) => (swap(v) ? 'Value Date (far)' : 'Value Date'), type: 'fxValueDate', req: true, tab: 'terms', group: 'Deal' },
  { key: 'externalRef', label: 'External Reference', type: 'text', tab: 'terms', group: 'Deal' },
  ro('marketSpot', 'Market Spot (reference)', (v, f) => fmt(f.market, f.dp), { num: true, tab: 'terms', group: 'Pricing' }),
  { key: 'spotRate', label: 'Spot Rate', type: 'rate', dp: (v, f) => f.dp, req: true, tab: 'terms', group: 'Pricing' },
  { key: 'forwardPoints', label: 'Forward Points', type: 'rate', dp: (v, f) => f.dp, show: (v) => v.tenor !== 'SPOT' && !swap(v), tab: 'terms', group: 'Pricing' },
  ro('dealerRate', 'Dealer Rate', (v, f) => fmt(f.dealerRate, f.dp), { num: true, tab: 'terms', group: 'Pricing' }),
  { key: 'margin', label: 'Margin', type: 'rate', dp: (v, f) => f.dp, req: true, tab: 'terms', group: 'Pricing' },
  ro('customerRate', 'Customer Rate', (v, f) => fmt(f.customerRate, f.dp), { num: true, tab: 'terms', group: 'Pricing' }),
  ro('counterAmount', (v, f) => `Counter Amount (${v.amountIn === 'Quote' ? f.base : f.quote})`, (v, f) => amt(v.amountIn === 'Quote' ? f.baseAmount : f.counterAmount), { num: true, tab: 'terms', group: 'Pricing' }),
  ro('marginIncome', (v, f) => `Margin Income (${f.quote})`, (v, f) => amt(f.marginIncome), { num: true, tab: 'terms', group: 'Pricing' }),
  ro('ngnEquivalent', 'NGN Equivalent', (v, f) => amt(f.ngnEquivalent), { num: true, show: (v, f) => f.quote !== 'NGN', tab: 'terms', group: 'Pricing' }),
  ro('deviation', 'Deviation vs Market', (v, f) => (f.deviation == null ? '' : `${fmt(Math.abs(f.deviation), 2)}%: ${Math.abs(f.deviation) > 0.5 ? 'above tolerance' : 'within tolerance'}`), { tab: 'terms', group: 'Pricing' }),
  { ...common.notes, tab: 'terms', group: 'Deal Notes' },

  { key: 'bankPaysSsi', label: (v, f) => `Bank Pays (${f.sells ? f.base : f.quote})`, type: 'select', req: true, options: (v, f) => ssiOpts(ourSsis(f.sells ? f.base : f.quote), v.bankPaysSsi), tab: 'settlement', group: 'Settlement' },
  { key: 'bankReceivesSsi', label: (v, f) => `Bank Receives (${f.sells ? f.quote : f.base})`, type: 'select', req: true, options: (v, f) => ssiOpts(ourSsis(f.sells ? f.quote : f.base), v.bankReceivesSsi), tab: 'settlement', group: 'Settlement' },
  { key: 'settlementMethod', label: 'Settlement Method', type: 'select', options: ['Gross', 'Net'], tab: 'settlement', group: 'Settlement' },
  ro('settlementMessage', 'Settlement Message', (v) => (isCustomer(v.counterparty) ? 'pacs.008 / MT103 (customer)' : 'pacs.009 / MT202 (bank)'), { tab: 'settlement', group: 'Settlement' }),
  { key: 'confirmationMethod', label: 'Confirmation Method', type: 'select', options: ['MT300 (SWIFT)', 'E-mail / portal (customer)'], tab: 'settlement', group: 'Settlement' },
  { key: 'purpose', label: 'Purpose of Transaction', type: 'select', options: FX_PURPOSES, req: true, show: (v) => isCustomer(v.counterparty), tab: 'settlement', group: 'Customer Deal Compliance' },
  { key: 'regulatoryRef', label: 'Regulatory Document Ref', type: 'text', req: true, show: (v) => isCustomer(v.counterparty), tab: 'settlement', group: 'Customer Deal Compliance' },
  { key: 'customerAccount', label: 'Customer Account', type: 'text', req: true, show: (v) => isCustomer(v.counterparty), tab: 'settlement', group: 'Customer Deal Compliance' },

  ro('nearTenorDate', 'Near Tenor / Date', (v, f) => `SPOT / ${dayText(f.nearDate)}`, { tab: 'swap', group: 'Swap Terms' }),
  { key: 'farTenor', label: 'Far Tenor', type: 'select', options: FX_TENORS.filter((t) => t !== 'SPOT'), req: true, tab: 'swap', group: 'Swap Terms' },
  { key: 'farDate', label: 'Far Date', type: 'date', show: (v) => v.farTenor === 'Broken', req: true, tab: 'swap', group: 'Swap Terms' },
  ro('farDateView', 'Far Date', (v, f) => dayText(f.farDate), { show: (v) => v.farTenor !== 'Broken', tab: 'swap', group: 'Swap Terms' }),
  { key: 'nearRate', label: 'Near Rate', type: 'rate', dp: 4, req: true, tab: 'swap', group: 'Swap Terms' },
  { key: 'swapPoints', label: 'Swap Points', type: 'rate', dp: 2, req: true, tab: 'swap', group: 'Swap Terms' },
  ro('farRate', 'Far Rate', (v, f) => fmt(f.farRate, 4), { num: true, tab: 'swap', group: 'Swap Terms' }),
  { key: 'evenAmounts', label: 'Even amounts', type: 'check', tab: 'swap', group: 'Swap Terms' },
  { key: 'farAmount', label: (v, f) => `Far Amount (${f.base})`, type: 'money', ccy: (v, f) => f.base, show: (v) => v.evenAmounts === false, tab: 'swap', group: 'Swap Terms' },
  ro('rollConvention', 'Roll Convention', () => 'Modified Following', { tab: 'swap', group: 'Swap Terms' }),
];

/* ---------- Debt instruments ---------- */
const bill = (v, f) => f.instrument?.kind === 'bill';
const DEBT = [
  { ...common.ref, tab: 'terms', group: 'Deal' },
  { ...common.product, tab: 'terms', group: 'Deal' },
  { key: 'instrument', label: 'Instrument', type: 'instrument', req: true, tab: 'terms', group: 'Deal' },
  { key: 'direction', label: 'Direction', type: 'radio', options: ['Buy', 'Sell'], req: true, tab: 'terms', group: 'Deal' },
  { ...common.cpty, tab: 'terms', group: 'Deal' },
  ro('legalEntity', 'Legal Entity', () => ENTITY_DESK.debt, { tab: 'terms', group: 'Deal' }),
  { key: 'tradingBook', label: 'Trading Book', type: 'select', options: TRADING_BOOKS, req: true, tab: 'terms', group: 'Deal' },
  { ...common.trade, tab: 'terms', group: 'Deal' },
  { key: 'settlementDate', label: (v) => `Settlement Date (T+${businessDaysBetween(v.tradeDate, v.settlementDate)})`, type: 'date', req: true, tab: 'terms', group: 'Deal' },
  { key: 'billType', label: 'Type', type: 'select', options: DEBT_TYPES, req: true, show: bill, tab: 'terms', group: 'Price and Amounts' },
  { key: 'nominal', label: (v, f) => (bill(v, f) ? 'Tentative Face Value' : 'Nominal (face)'), type: 'money', req: true, ccy: (v, f) => f.ccy, tab: 'terms', group: 'Price and Amounts' },
  { key: 'quote', label: 'Quote Entry', type: 'quote', req: true, tab: 'terms', group: 'Price and Amounts' },
  ro('faceValue', 'Face Value', (v, f) => amt(f.nominal), { num: true, show: bill, tab: 'terms', group: 'Price and Amounts' }),
  ro('yieldOrPrice', 'Yield or Price (auto)', (v, f) => (bill(v, f) ? (v.quoteBy === 'yield' ? `Price ${fmt(f.price, 6)}` : `Price ${fmt(f.price, 6)}`) : v.quoteBy === 'yield' ? `Clean ${fmt(f.clean, 6)}` : f.yld == null ? '' : `${fmt(f.yld, 4)}%`), { num: true, tab: 'terms', group: 'Price and Amounts' }),
  ro('discountedNominal', 'Discounted Nominal', (v, f) => amt(f.discountedNominal), { num: true, show: bill, tab: 'terms', group: 'Price and Amounts' }),
  ro('quantity', 'Quantity (units)', (v, f) => amt(f.quantity), { num: true, tab: 'terms', group: 'Price and Amounts' }),
  ro('dirty', 'Dirty Price (auto)', (v, f) => fmt(f.dirty, 6), { num: true, tab: 'terms', group: 'Price and Amounts' }),
  ro('accruedDays', 'Accrued Days', (v, f) => (bill(v, f) ? 'n/a (no coupon)' : f.accruedDays == null ? '' : `${f.accruedDays} (${dayText(f.prev)} to ${dayText(v.settlementDate)})`), { tab: 'terms', group: 'Price and Amounts' }),
  ro('principal', 'Principal', (v, f) => amt(f.principal), { num: true, show: (v, f) => !bill(v, f), tab: 'terms', group: 'Price and Amounts' }),
  ro('accruedInterest', 'Accrued Interest', (v, f) => amt(f.accrued), { num: true, tab: 'terms', group: 'Price and Amounts' }),
  ro('settlementAmount', 'Settlement Amount', (v, f) => amt(f.settlement), { num: true, tab: 'terms', group: 'Price and Amounts' }),
  ro('dealer', 'Dealer', (v, f, x) => x.dealer, { tab: 'terms', group: 'Price and Amounts' }),
  { key: 'pl', label: 'Profit / Loss (auto)', type: 'pl', show: (v) => v.direction === 'Sell', tab: 'terms', group: 'Price and Amounts' },
  { ...common.notes, tab: 'terms', group: 'Deal Notes' },

  { key: 'dealingMethod', label: 'Dealing Method', type: 'select', options: DEALING_METHODS_NEW, req: true, tab: 'settlement', group: 'Settlement' },
  { key: 'custodian', label: 'Custodian', type: 'select', options: DEBT_CUSTODIANS, req: true, tab: 'settlement', group: 'Settlement' },
  ro('settlementMethodView', 'Settlement Method', () => 'DVP (from product)', { tab: 'settlement', group: 'Settlement' }),
  ro('ourSsi', 'Our SSI', (v) => CUSTODIAN_INFO[v.custodian]?.ssi ?? '', { tab: 'settlement', group: 'Settlement' }),
  { key: 'cptySsi', label: 'Counterparty SSI', type: 'select', req: true, options: (v) => ssiOpts([`SSI-000512: ${cptyCode(v.counterparty)} / ${CUSTODIAN_INFO[v.custodian]?.csd ?? 'CSD_LOCAL_01'}`, `SSI-000514: ${cptyCode(v.counterparty)} / ${CUSTODIAN_INFO[v.custodian]?.csd ?? 'CSD_LOCAL_01'} (new account)`], v.cptySsi), tab: 'settlement', group: 'Settlement' },
  ro('depository', 'Depository (CSD)', (v) => CUSTODIAN_INFO[v.custodian]?.csd ?? '', { tab: 'settlement', group: 'Settlement' }),
  ro('settlementMessage', 'Settlement Message', (v) => `sese.023 (${v.direction === 'Sell' ? 'deliver' : 'receive'} against payment)`, { tab: 'settlement', group: 'Settlement' }),
  { key: 'confirmationMethod', label: 'Confirmation Method', type: 'select', options: CONFIRMATION_DEBT, tab: 'settlement', group: 'Settlement' },
  ro('baseFcy', 'Base FCY Equivalent – USD', (v, f) => (f.reporting ? `${amt(f.reporting.usd)} @ ${fmt(f.reporting.usdRate)}` : ''), { num: true, tab: 'settlement', group: 'Currency Reporting', after: 'charges' }),
  ro('localCcy', 'Local CCY Equivalent – NGN', (v, f) => (f.reporting ? `${amt(f.reporting.ngn)} @ ${fmt(f.reporting.ngnRate)}` : ''), { num: true, tab: 'settlement', group: 'Currency Reporting', after: 'charges' }),
  ro('settlementStatus', 'Settlement Status', () => 'Pending', { pill: true, tab: 'settlement', group: 'Status', after: 'charges' }),

  // Implied terms: worked out by the system, view only
  ...[
    ['atDisc', 'Bought At Disc / Prem', (i) => i.atDisc],
    ['discPrem', 'Discount / Premium', (i, c) => `${c} ${fmt(i.discPrem)}`],
    ['opt', 'Profit Bought / Sold opt.', (i) => i.opt],
    ['profitBought', 'Profit Bought / Sold', (i, c) => `YES · ${c} ${fmt(i.profitBought)}`],
    ['amortRate', 'Amortization Rate (%)', (i) => fmt(i.amortRate, 4)],
    ['accruedAdj', 'Profit Accrued Adj.', (i, c) => `${c} ${fmt(i.accruedAdj)}`],
    ['amortized', 'Disc / Prem Amortized', (i, c) => `${c} ${fmt(i.amortized)}`],
    ['unamortized', 'Disc / Prem Un Amortized', (i, c) => `${c} ${fmt(i.unamortized)}`],
    ['dailyProfit', 'Daily Profit Amount', (i, c) => `${c} ${fmt(i.dailyProfit)}`],
    ['dailyAmort', 'Daily Amortization Amount', (i, c) => `${c} ${fmt(i.dailyAmort)}`],
    ['unearnedType', 'Unearned Income Profit/Loss Type', (i) => i.unearnedType],
    ['unearned', 'Unearned Buy Income', (i, c) => `${c} ${fmt(i.unearned)}`],
    ['accountType', 'Account Profit/Loss Type', () => ''],
    ['accountProfit', 'Account Profit', (i, c) => `${c} ${fmt(i.accountProfit)}`],
    ['tradeType', 'Trade Profit/Loss Type', (i) => i.tradeType],
    ['tradeProfit', 'Trading Profit', (i, c) => `${c} ${fmt(i.tradeProfit)}`],
    ['eir', 'EIR (%)', (i) => fmt(i.eir, 4)],
  ].map(([k, label, get]) => ro(`imp_${k}`, label, (v, f) => (f.implied ? get(f.implied, f.ccy) : ''), { tab: 'implied', group: 'Implied Terms', show: (v, f) => !bill(v, f), num: /fmt/.test(String(get)) })),
  ...[
    ['discountAmount', 'Discount Amount'],
    ['discountAmortized', 'Discount Amortized'],
    ['adjustment', 'Discount Amortized Adjustment'],
    ['dailyDiscount', 'Daily Discount'],
    ['unearnedType', 'Unearned Buy Profit/Loss Type', true],
    ['unearned', 'Unearned Buy Income'],
    ['accountType', 'Account Profit/Loss Type', true],
    ['accountProfit', 'Account Profit'],
    ['tradeType', 'Trade Profit/Loss Type', true],
    ['tradeProfit', 'Trade Profit'],
  ].map(([k, label, text]) => ro(`impb_${k}`, label, (v, f) => (!f.implied ? '' : text ? (f.implied[k] ?? '') : `${f.ccy} ${fmt(f.implied[k])}`), { tab: 'implied', group: 'Implied Terms', show: bill, num: !text })),
];

export const FAMILY_FIELDS = { mm: MM, repo: REPO, fx: FX, debt: DEBT };
export const fieldsOf = (productId) => FAMILY_FIELDS[familyOf(productId)] ?? [];
export const labelOf = (def, v, f) => (typeof def.label === 'function' ? def.label(v, f) : def.label);
export const isShown = (def, v, f) => !def.show || def.show(v, f);
export const optionsOf = (def, v, f, productId) => opt(typeof def.options === 'function' ? def.options(v, f, productId) : (def.options ?? []));
// the editable required fields (progress counters)
export const requiredKeys = (productId, v, f, tab) => fieldsOf(productId).filter((d) => d.req && d.type !== 'ro' && (d.type !== 'fxValueDate' || v.tenor === 'Broken') && d.tab === tab && isShown(d, v, f)).map((d) => d.key);
// labels for the change history and the amend comparison
export const familyLabels = (productId, v = {}, f = {}) => Object.fromEntries(fieldsOf(productId).filter((d) => d.type !== 'ro').map((d) => [d.key, (() => {
  try {
    return labelOf(d, v, f);
  } catch {
    return d.key;
  }
})()]));
export const numberOrBlank = num;
