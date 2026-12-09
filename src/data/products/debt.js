// Configuration › Products › Debt Instruments: debt products and the instruments (issues) built on them
import { FileText, ScrollText } from 'lucide-react';
import { addDays, addMonths, daysBetween } from '../dealMath.js';
import { PRODUCTS_BASE, TYPE_INFO, allProductsPath, categoryTypeOptions, confirmField, createProductStore, whoseSsiField, f, isBlank, lk, money, nextId, num, refStatus, round, seeded, today } from './core.js';
import { CP_TYPES, LK_BOOKS, LK_CCY, LK_ENTITY, LK_TEAM, LK_WHT, METHOD_INFO_SEC, WHT_CODES, bankEntities, calendarOf, currencyCodes, secMethods, wholeError } from './refs.js';
import { allTradingBooks } from '../tradingBooks.js';
import { calendarsStore } from '../holidayCalendars.js';
import { DEBT_HOLDINGS } from '../../config/dealFamilies.js';

export const DEBT_BASE = '/configuration/debt-instruments'; // its own entry under Configuration since 3 Dec 2026
const R = (id, name, o = {}) => ({ id, name, status: 'Active', ...o });
export const ISSUERS = [R('FGN', 'Federal Government of Nigeria', { country: 'NG' }), R('CBN', 'Central Bank of Nigeria', { country: 'NG' }), R('CORP_A', 'Corporate A Plc', { country: 'NG' }), R('DANGOTE', 'Dangote Cement Plc', { country: 'NG' }), R('BLOCKED_01', 'Blocked issuer', { country: 'RU', sanctioned: true })];
export const CSDS = [R('CSD_LOCAL_01', 'Local central securities depository'), R('CSD_INTL_01', 'International central securities depository')];
export const AGENTS = [R('AGENT_PAY_01', 'Paying agent 01'), R('AGENT_REG_01', 'Registrar 01')];
const COUNTRIES = ['NG', 'GB', 'US', 'ZA', 'KE', 'GH'];
const BLOCKED = ['RU', 'IR', 'KP'];
export const PRODUCT_TYPES = ['Bond', 'Treasury bill', 'Commercial paper', 'Promissory note'];
const LK_CSD = lk('Depository (CSD)', () => CSDS);
const LK_ISSUER = lk('Issuer', () => ISSUERS, { columns: [{ key: 'id', header: 'Issuer' }, { key: 'name', header: 'Name' }, { key: 'country', header: 'Country' }] });
const LK_AGENT = lk('Agent', () => AGENTS);
const LK_INDEX_D = lk('Reference Rate Index', () => [R('NIBOR_3M', 'NIBOR 3 months'), R('SOFR_3M', 'SOFR 3 months')]);
const COUPON_OPTS = ['Fixed', 'Floating', 'Zero coupon', 'Discount'];

/* ---------- products ---------- */
export const debtProductDef = {
  key: 'debtProduct',
  base: `${PRODUCTS_BASE}/debt-products`,
  listTo: allProductsPath(),
  title: 'Debt Products',
  one: 'Debt product',
  icon: ScrollText,
  flow: 'classic',
  retire: 'Deactivate',
  // Three tabs since the 3 Dec 2026 review (7 Dec 2026 clean-up, as FX): General holds the product, scope, dates and
  // trading rules; Pricing; Settlement and Lifecycle the rest. Off the product: Banking Regime, Rounding Method,
  // Settlement Message, Accounting Templates and Revaluation Source (posting engine).
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Product',
          whole: true,
          fields: [
            f.text('code', 'Product Code', { req: true, placeholder: 'e.g. DI_BOND', disabled: (v) => v._approved, info: 'The short unique code that identifies this debt product, in capital letters, digits and underscores. Instruments, deal capture, reports and accounting entries all refer to it. Once the product is approved the code is locked, so existing instruments and deals keep pointing at the same product.' }),
            f.text('name', 'Product Name', { req: true, placeholder: 'e.g. FGN bond' }),
            f.sel('type', 'Product Type', categoryTypeOptions('DEBT', { valueAs: 'label' }), { req: true, disabled: (v) => v._used, info: `${TYPE_INFO}. Locked once a deal uses the code (DIC-003)` }),
            f.text('description', 'Description', { placeholder: 'What this product is for' }),
          ],
        },
        {
          title: 'Scope',
          whole: true,
          fields: [
            // hidden for a treasury bill: it is sold at a discount and repaid at face value, with no coupons (set to None)
            f.multi('coupons', 'Coupon Allowed', ['Fixed', 'Floating', 'Zero coupon', 'None'], { req: true, disabled: (v) => v._used, when: (v) => v.type !== 'Treasury bill', info: 'The kinds of interest this product’s instruments may pay: fixed, floating, zero coupon, or none for paper sold at a discount. Each instrument picks its interest basis from this list, which shapes its coupon schedule and accruals. A treasury bill is sold at a discount and pays no coupons, so it is fixed to None.' }),
            f.multi('directions', 'Directions', ['Buy', 'Sell'], { req: true, info: 'Whether dealers can buy, sell, or both under this product. Only the directions ticked here are offered on the deal ticket. Selling also needs Sale Before Maturity to be allowed on the Lifecycle tab; issuing the bank’s own paper is not yet offered as a direction.' }),
            f.looks('entities', 'Legal Entities', LK_ENTITY, { req: true, info: 'The bank’s legal entities that may book deals in this product. Deal capture only offers the product to these entities, and their books and accounting carry the deals. Each must be an active entity; an inactive one stops the product from being saved.' }),
            f.multi('markets', 'Markets', ['Primary', 'Secondary'], { req: true }),
          ],
        },
        {
          title: 'Dates',
          whole: true,
          fields: [
            f.date('from', 'Effective From', { req: true }),
            f.date('to', 'Effective To', { info: 'The last date the product can be used. After it, no new instruments or deals can be booked on the product; deals already booked are not affected. Leave it blank for no end date; if set, it must be after Effective From.' }),
            f.ro('version', 'Version', (v) => `v${v._version ?? 1}`),
          ],
        },
        {
          title: 'Trading Rules',
          whole: true,
          fields: [
            f.multi('cpTypes', 'Counterparty Types', CP_TYPES, { req: true }),
            f.looks('desks', 'Desks', LK_TEAM, { req: true, message: 'Choose at least one desk.' }),
            f.looks('books', 'Trading Books', LK_BOOKS, { req: true, message: 'Choose at least one trading book.' }),
            f.tick('short', 'Allow Short Sale'),
            f.num('backValue', 'Back-Value Days', { info: 'How many days in the past a deal’s trade date may be set when it is booked late. Deal capture refuses back-dated deals older than this, which limits late bookings that would change earlier positions and accruals. Use 0 to 30; 0 means deals must be booked on the trade date.' }),
          ],
        },
        { title: 'Currencies', fields: [f.rows('ccys', 'Per-Currency Settings', [{ type: 'sel', key: 'ccy', label: 'Currency', options: currencyCodes }, { type: 'num', key: 'min', label: 'Minimum' }, { type: 'num', key: 'max', label: 'Maximum' }, { type: 'num', key: 'lag', label: 'Settlement Lag (days)' }], { req: true, message: 'Add at least one currency.' })] },
      ],
    },
    {
      id: 'pricing',
      label: 'Pricing',
      sections: [
        {
          title: 'Pricing',
          whole: true,
          fields: [
            f.sel('quote', 'Quote Type', ['Clean price', 'Yield', 'Discount rate', 'Simple yield'], { req: true }),
            f.sel('discountBasis', 'Discount Pricing Basis', ['Discount rate', 'Simple yield'], { req: (v) => (v.coupons ?? []).some((c) => ['None', 'Zero coupon'].includes(c)), message: 'Discount Pricing Basis required for issues without coupons (DIC-007)' }),
            f.sel('yieldConv', 'Yield Convention', ['Street', 'ISMA', 'Money market'], { req: true }),
            f.ro('priceBase', 'Price Base', () => '100'),
            f.num('priceDp', 'Price Decimals', { req: true, info: 'How many decimal places prices carry for this product, for example 6 for a clean price of 99.512345. Deal capture, valuation and confirmations round prices to this precision using the Rounding Method. Use a whole number from 0 to 12.' }),
            f.num('yieldDp', 'Yield Decimals', { req: true, info: 'How many decimal places yields and discount rates carry, for example 4 for 17.5481%. Deal capture, price-to-yield conversion and valuation reports round rates to this precision. Use a whole number from 0 to 12.' }),
            f.num('amountDp', 'Amount Decimals', { req: true, info: 'How many decimal places money amounts carry: consideration, accrued interest, coupons and settlement amounts. Cash flows, accrual postings and settlement instructions are rounded to this precision, usually 2 for the currency’s minor unit. Use a whole number from 0 to 12.' }),
            f.num('tick', 'Price Tick'),
            f.tick('negative', 'Allow Negative Rates'),
          ],
        },
      ],
    },
    {
      id: 'settlement',
      label: 'Settlement and Lifecycle',
      sections: [
        {
          title: 'Settlement and Confirmation',
          whole: true,
          fields: [
            f.sel('method', 'Settlement Method', (v) => secMethods([v.method]), { req: true, info: METHOD_INFO_SEC }),
            f.look('csd', 'Default CSD', LK_CSD, { req: true }),
            whoseSsiField(), // Counterparty is selected by default
            f.tick('autoConfirm', 'Auto-Confirmation'),
            confirmField('DEBT', { req: true }),
          ],
        },
        {
          title: 'Accounting and Tax',
          whole: true,
          fields: [
            f.sel('premium', 'Premium / Discount Method', ['Effective interest', 'Straight line'], { req: true }),
            f.sel('accrual', 'Accrual Posting', ['Daily', 'Monthly'], { req: true }),
            f.sel('asset', 'Regulatory Asset Class', ['Sovereign', 'Central bank', 'Bank', 'Corporate'], { req: true }),
            f.sel('tax', 'Tax Treatment', ['Exempt', 'Taxable'], { req: true }),
            f.look('wht', 'Withholding Tax Code', LK_WHT, { req: (v) => v.tax === 'Taxable', na: (v) => (v.tax === 'Taxable' ? null : 'n/a: exempt'), message: 'Withholding tax code required when Taxable' }),
          ],
        },
        {
          title: 'Lifecycle',
          whole: true,
          fields: [
            f.sel('coupon', 'Coupon Processing', ['Automatic', 'Manual'], { req: true }),
            f.sel('fixing', 'FRN Rate Fixing', ['Automatic', 'Manual'], { na: (v) => ((v.coupons ?? []).includes('Floating') ? null : 'n/a: no floating issues') }),
            f.sel('maturity', 'Maturity Processing', ['Automatic', 'Manual'], { req: true }),
            f.sel('option', 'Call / Put Exercise', ['Approver decides', 'Not allowed'], { req: true }),
            f.sel('sale', 'Sale Before Maturity', ['Allowed', 'Allowed with approval', 'Not allowed'], { req: true }),
            f.sel('reclass', 'Reclassification', ['Not allowed', 'Allowed with approval'], { req: true }),
            f.sel('pledge', 'Pledge as Collateral', ['Allowed', 'Not allowed'], { req: true }),
            f.sel('amend', 'Amendment Approval', ['Always', 'Above threshold'], { req: true }),
            f.sel('cancel', 'Cancellation Window', ['Same day', 'Until settlement', 'Not allowed'], { req: true }),
          ],
        },
        { title: 'Additional Information', whole: true, fields: [f.kv('attributes', 'Additional Information')] },
      ],
    },
  ],
  blank: () => ({ code: '', name: '', type: 'Bond', coupons: [], directions: ['Buy', 'Sell'], entities: [], markets: [], from: today(), to: '', description: '', quote: 'Clean price', discountBasis: '', yieldConv: 'Street', priceDp: '6', yieldDp: '4', amountDp: '2', tick: '', negative: false, cpTypes: [], desks: [], books: [], short: false, backValue: '', ccys: [], method: 'CSD', csd: '', ssi: 'Counterparty', autoConfirm: false, confirm: 'MT515', premium: 'Effective interest', accrual: 'Daily', asset: '', tax: 'Exempt', wht: '', coupon: 'Automatic', fixing: '', maturity: 'Automatic', option: 'Approver decides', sale: 'Allowed', reclass: 'Not allowed', pledge: 'Allowed', amend: 'Always', cancel: 'Same day' }),
  sample: () => ({ attributes: [{ key: 'Desk reference', value: 'DID-BND-01' }], code: 'DI_STATE_BOND', name: 'State Government Bond', coupons: ['Fixed'], entities: [bankEntities()[0]?.id].filter(Boolean), markets: ['Primary', 'Secondary'], description: 'Bonds of state governments', cpTypes: ['Financial Institution'], desks: ['TEAM-001'], books: ['TBK000120'], ccys: [{ ccy: 'NGN', min: '1000', max: '5000000000', lag: '2' }], csd: 'CSD_LOCAL_01', asset: 'Corporate', backValue: '2'}),
  onChange(key, val, v) {
    const p = {};
    if (key === 'type') Object.assign(p, val === 'Treasury bill' ? { coupons: ['None'], quote: 'Discount rate', discountBasis: 'Discount rate' } : v.type === 'Treasury bill' ? { coupons: [] } : {});
    if (key === 'tax' && val !== 'Taxable') p.wht = '';
    return p;
  },
  validate(v, rec) {
    const e = {};
    if (v.code && debtProductStore.getAll().some((r) => r.id !== rec?.id && r.v.code === v.code)) e.code = 'Code already exists (DIC-001)';
    else if (v.code && !/^[A-Z0-9_]+$/.test(v.code)) e.code = 'Use capital letters, digits and underscores only';
    if ((v.entities ?? []).some((id) => !bankEntities().some((x) => x.id === id && x.status === 'Active'))) e.entities = 'Legal entity not active (DIC-005)';
    if (v.to && v.from && v.to <= v.from) e.to = 'Effective To after From (DIC-006)';
    ['priceDp', 'yieldDp', 'amountDp'].forEach((k) => (e[k] = wholeError(v[k], 0, 12, 'Decimals 0 to 12 (DIC-008)')));
    e.backValue = wholeError(v.backValue, 0, 30, 'Back-value 0 to 30');
    if ((v.ccys ?? []).some((c) => !c.ccy)) e.ccys = 'Choose the currency on every row';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${r.v.code} ${r.v.name}`,
    columns: [
      { header: 'ID', get: (r) => r.id, strong: true },
      { header: 'Code', get: (r) => r.v.code, mono: true },
      { header: 'Name', get: (r) => r.v.name, wrap: true },
      { header: 'Type', get: (r) => r.v.type },
      { header: 'Coupon allowed', get: (r) => r.v.coupons.join(', ') },
      { header: 'Trading books', get: (r) => r.v.books.length },
      { header: 'Instruments', get: (r) => instrumentsOf(r.id).length },
      { header: 'Effective from', get: (r) => r.v.from, date: true },
      { header: 'Version', get: (r) => `v${r.version}` },
    ],
    filters: [{ key: 'type', label: 'Type', get: (r) => r.v.type }],
  },
  hero: (r) => ({ tag: r.v.code, title: r.v.name, subtitle: r.v.type === 'Treasury bill' ? r.v.type : `${r.v.type} · ${r.v.coupons.join(', ')}` }),
  facts: (r, deals) => [['Instruments', instrumentsOf(r.id).length], ['Effective from', r.v.from, 'date'], ['Version', `v${r.version} · ${deals} ${deals === 1 ? 'deal' : 'deals'}`], ['Last updated', r.updatedAt, 'date']],
  retireMsg: (r) => `${r.v.code} will no longer be available for new instruments or deals.`,
  // what must be right before deals can use it
  readinessOf(v) {
    const books = v.books.map((id) => allTradingBooks().find((b) => b.id === id)).filter(Boolean);
    const items = [];
    const add = (ok, text) => items.push({ ok, text });
    add(v.entities.every((id) => bankEntities().some((x) => x.id === id)), 'Legal entities are active');
    add(v.ccys.every((c) => calendarOf(c.ccy)), 'Every currency has an active calendar');
    add(books.length === v.books.length && books.length > 0, `${books.length} trading ${books.length === 1 ? 'book' : 'books'} set`);
    add(refStatus(CSDS, v.csd) === 'Active', `Default CSD ${v.csd || 'not set'}`);
    if (v.tax === 'Taxable') add(refStatus(WHT_CODES, v.wht) === 'Active', `Withholding tax code ${v.wht || 'not set'}`);
    add(!(v.directions.includes('Sell') && v.sale === 'Not allowed'), v.directions.includes('Sell') && v.sale === 'Not allowed' ? 'Sell is allowed but Sale Before Maturity is not' : 'Sell and Sale Before Maturity agree');
    return items;
  },
  task: { subject: 'Debt product', from: 'Product Manager' },
};
const P = (id, status, o) => seeded(id, status, { ...debtProductDef.blank(), from: '2026-01-02', entities: [bankEntities()[0]?.id].filter(Boolean), markets: ['Primary', 'Secondary'], cpTypes: ['Financial Institution', 'Central Bank'], desks: ['TEAM-001'], books: ['TBK000120', 'TBK000125'], ccys: [{ ccy: 'NGN', min: '1000', max: '50000000000', lag: '2' }], csd: 'CSD_LOCAL_01', asset: 'Sovereign', backValue: '2', ...o });
export const debtProductStore = createProductStore({
  seed: () => [
    P('PRD-000401', 'Active', { code: 'DI_BOND', name: 'Bonds', type: 'Bond', coupons: ['Fixed', 'Floating', 'Zero coupon'], discountBasis: 'Discount rate', fixing: 'Automatic', cpTypes: ['Financial Institution', 'Central Bank', 'Corporate'], ccys: [{ ccy: 'NGN', min: '1000', max: '50000000000', lag: '2' }, { ccy: 'USD', min: '1000', max: '100000000', lag: '2' }], tax: 'Taxable', wht: 'WHT_CPN_10' }),
    P('PRD-000402', 'Active', { code: 'DI_TBILL', name: 'Treasury Bills', type: 'Treasury bill', coupons: ['None'], quote: 'Discount rate', discountBasis: 'Discount rate', yieldConv: 'Money market' }),
    P('PRD-000403', 'Pending approval', { code: 'DI_CP', name: 'Commercial Paper', type: 'Commercial paper', coupons: ['None'], quote: 'Discount rate', discountBasis: 'Discount rate', yieldConv: 'Money market', asset: 'Corporate' }),
    P('PRD-000404', 'Active', { code: 'DI_PN', name: 'Promissory Notes', type: 'Promissory note', coupons: ['None'], quote: 'Discount rate', discountBasis: 'Discount rate', yieldConv: 'Money market', cpTypes: ['Financial Institution', 'Central Bank', 'Corporate'] }),
  ],
  newId: (_v, all) => nextId('PRD-', 6, all, 401),
  def: () => debtProductDef,
});
debtProductDef.store = debtProductStore;
export const instrumentsOf = (productId) => instrumentStore.getAll().filter((r) => r.v.product === productId);
const productRec = (id) => debtProductStore.get(id);
const LK_DEBT_PRODUCT = lk('Product', () => debtProductStore.getAll().filter((r) => r.status === 'Active').map((r) => ({ id: r.id, name: `${r.v.code} ${r.v.name}`, status: r.status })), { label: (r) => r.name });

/* ---------- instruments ---------- */
// ISIN check digit
export function isinOk(isin) {
  if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin ?? '')) return false;
  const digits = [...isin].map((c) => (/\d/.test(c) ? c : String(c.charCodeAt(0) - 55))).join('');
  let sum = 0;
  [...digits].reverse().forEach((c, i) => {
    let n = Number(c);
    if (i % 2) n = n * 2 > 9 ? n * 2 - 9 : n * 2;
    sum += n;
  });
  return sum % 10 === 0;
}
// the prudential tables: HQLA category and risk weight by issuer
const HQLA = { FGN: ['Level 1', '0'], CBN: ['Level 1', '0'] };
const hqlaOf = (v) => HQLA[v.issuer] ?? ['Not eligible', '100'];
const discount = (v) => v.basis === 'Discount';
const zero = (v) => ['Zero coupon', 'Discount'].includes(v.basis);
const couponNa = (v) => (zero(v) ? 'n/a: no coupons' : null);
const floatNa = (v) => (v.basis === 'Floating' ? null : 'n/a: not floating');
const held = (v) => v._held;
const basesFor = (v) => {
  const c = productRec(v.product)?.v.coupons ?? ['Fixed', 'Floating', 'Zero coupon', 'None'];
  return [c.includes('Fixed') && { value: 'Fixed', label: 'Fixed' }, c.includes('Floating') && { value: 'Floating', label: 'Floating' }, c.includes('Zero coupon') && { value: 'Zero coupon', label: 'Zero coupon' }, c.includes('None') && { value: 'Discount', label: 'Discount only' }].filter(Boolean);
};
const PER_YEAR = { Annual: 1, 'Semi-annual': 2, Quarterly: 4, Monthly: 12 };
const basisDays = (dc) => (dc === 'ACT/360' || dc === '30/360' || dc === '30E/360' ? 360 : 365);
const years = (v) => (v.issue && v.maturity ? daysBetween(v.issue, v.maturity) / basisDays(v.dayCount) : 0);

export const instrumentDef = {
  key: 'instrument',
  base: `${DEBT_BASE}/instruments`,
  listTo: DEBT_BASE,
  title: 'Debt Instruments',
  one: 'Debt instrument',
  icon: FileText,
  flow: 'classic',
  retire: 'Deactivate',
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Issue',
          fields: [
            f.text('name', 'Instrument Name', { req: true }),
            f.look('product', 'Product', LK_DEBT_PRODUCT, { req: true, disabled: held, info: 'The debt product this instrument is issued under. It decides which interest bases are allowed and fills defaults such as quote type, depository and regulatory asset class from the product. It is locked once the bank holds the security, so the position stays under the same product rules.' }),
            f.text('isin', 'ISIN', { req: (v) => !v._draft, info: 'The 12-character international securities identification number of the issue, checked against its check digit. It identifies the security in deal capture, settlement messages to the depository and price feeds for valuation, so no two instruments may share it. A draft may leave it blank for a when-issued line, but it is needed before approval.' }),
            f.look('issuer', 'Issuer', LK_ISSUER, { req: true, info: 'The government, central bank or company that issued the security and owes its coupons and principal. Choosing it fills the country of risk, HQLA category and risk weight on the Regulatory tab. A sanctioned issuer, or one in a blocked country, cannot be saved.' }),
            f.sel('country', 'Country of Risk', COUNTRIES, { req: true }),
            f.look('ccy', 'Issue Currency', LK_CCY, { req: true, disabled: held, info: 'The currency the instrument is denominated in, so the currency of its price, coupons and redemption. Deals, cash flows and settlement for the instrument are in this currency. It must be one of the currencies set up on the product, and is locked once the bank holds the security.' }),
            f.date('issue', 'Issue Date', { req: true, disabled: held }),
            f.date('start', 'Interest Start Date', { req: true, disabled: held }),
            f.date('maturity', 'Maturity Date', { req: true, disabled: held, info: 'The date the issuer repays the principal at the redemption price and the last coupon falls due. It ends the coupon schedule and accruals and sets the remaining life used for yield, duration and collateral haircuts. It must be after the interest start date and is locked once the bank holds the security.' }),
            f.num('issuePrice', 'Issue Price', { req: true, disabled: held, autoOf: 'issueRate' }),
            f.num('redemption', 'Redemption Price', { req: true, disabled: held }),
            f.num('amount', 'Amount Issued', { req: true }),
            f.num('face', 'Face Value per Unit', { req: true }),
            f.num('minDenom', 'Minimum Denomination', { req: true, info: 'The smallest face amount of this issue that can be bought or sold, for example 1,000 or 200,000. Deal sizes are expected to meet it and then step up by the Denomination Increment. It cannot be less than the face value per unit.' }),
            f.num('increment', 'Denomination Increment'),
          ],
        },
      ],
    },
    {
      id: 'coupon',
      label: 'Coupon',
      sections: [
        {
          title: 'Coupon',
          fields: [
            f.sel('basis', 'Interest Basis', basesFor, { req: true, disabled: held, info: 'How the instrument pays interest: a fixed coupon, a floating coupon reset off a reference rate, zero coupon, or discount only with no coupon. Only the bases allowed on the product are offered. The choice decides which coupon fields apply, how the coupon schedule is built and how the issue is priced; zero coupon and discount issues repay in one bullet.' }),
            f.num('coupon', 'Coupon Rate', { req: (v) => v.basis === 'Fixed', disabled: held, na: (v) => couponNa(v) ?? (v.basis === 'Floating' ? 'n/a: floating' : null), info: 'The fixed yearly interest rate paid on the face value, as a percentage, for example 16.25. Each coupon on the schedule and the daily accrual are worked out from it with the day count and coupon frequency. It is needed for fixed-rate issues, must be between 0 and 100, and is locked once the bank holds the security.' }),
            f.sel('dayCount', 'Day Count', ['ACT/365', 'ACT/360', 'ACT/ACT', '30/360', '30E/360'], { req: true, disabled: held }),
            f.sel('freq', 'Coupon Frequency', Object.keys(PER_YEAR), { req: (v) => !zero(v), disabled: held, na: couponNa }),
            f.look('index', 'Reference Rate Index', LK_INDEX_D, { req: (v) => v.basis === 'Floating', na: floatNa }),
            f.num('spread', 'Spread (bps)', { na: floatNa, info: 'The margin in basis points added to the reference rate index to set each floating coupon, for example 95 for index plus 0.95%. It is added at every rate fixing and shows on the coupon schedule. It may be negative and must be between −1,000 and 10,000.' }),
            f.num('fixLag', 'Fixing Lag (BD)', { na: floatNa }),
            f.num('cap', 'Cap', { na: floatNa }),
            f.num('floor', 'Floor', { na: floatNa }),
            f.num('issueRate', 'Issue Rate', { na: (v) => (discount(v) ? null : 'n/a: not a discount issue'), autoOf: 'issuePrice', info: 'For a discount issue such as a treasury bill, the discount rate at which it was sold. It is linked to the Issue Price: typing one works out the other from the time to maturity, and the one typed last wins. It also drives the money-market yield shown next to it.' }),
            f.ro('mmYield', 'Money-Market Yield', (v) => (discount(v) && num(v.issuePrice) && years(v) ? `${money(((100 - num(v.issuePrice)) / num(v.issuePrice) / years(v)) * 100, 4)}%` : '—'), { when: discount }),
          ],
        },
      ],
    },
    {
      id: 'schedule',
      label: 'Schedule and Market',
      sections: [
        {
          title: 'Schedule',
          fields: [
            f.multi('calendars', 'Holiday Calendars', () => calendarsStore.getAll().filter((c) => c.status === 'Active').map((c) => ({ value: c.id, label: `${c.id} ${c.name}` }))),
            f.sel('combine', 'Calendar Combination', ['Any holiday closes', 'All must be closed']),
            f.sel('bdc', 'Business Day Convention', ['Following', 'Modified Following', 'Preceding', 'Unadjusted']),
            f.sel('accrualAdj', 'Accrual Period Adjustment', ['Unadjusted', 'Adjusted']),
            f.sel('direction', 'Generation Direction', ['Backward from maturity', 'Forward from start'], { na: couponNa }),
            f.num('rollDay', 'Roll Day', { na: couponNa }),
            f.date('firstCoupon', 'First Coupon Date', { na: couponNa }),
            f.date('penultimate', 'Penultimate Coupon Date', { na: couponNa }),
            f.sel('exRule', 'Ex-Coupon Rule', ['None', 'Calendar days', 'Business days'], { na: couponNa }),
            f.num('exDays', 'Ex-Coupon Days', { na: (v) => couponNa(v) ?? (v.exRule && v.exRule !== 'None' ? null : 'n/a: no ex-coupon rule'), info: 'How many days before a coupon payment the security goes ex-coupon, after which a buyer no longer receives that coupon. It sets the ex-coupon date on each coupon schedule row, counted in calendar or business days as the Ex-Coupon Rule says, and affects accrued interest on trades near a coupon. Use 1 to 60.' }),
            f.num('recordOffset', 'Record Date Offset', { na: couponNa }),
            f.num('payLag', 'Payment Lag'),
          ],
        },
        { title: 'Market', fields: [f.sel('quote', 'Quote Type', ['Clean price', 'Yield', 'Discount rate', 'Simple yield']), f.text('listing', 'Listing / Venue'), f.look('csd', 'Depository (CSD)', LK_CSD, { req: true }), f.look('payAgent', 'Paying Agent', LK_AGENT), f.look('registrar', 'Registrar', LK_AGENT)] },
      ],
    },
    {
      id: 'redemption',
      label: 'Redemption',
      sections: [
        { title: 'Redemption', fields: [f.sel('profile', 'Principal Profile', (v) => (zero(v) ? ['Bullet'] : ['Bullet', 'Amortising']), { req: true, disabled: held }), f.sel('call', 'Issuer Call', ['No', 'Yes']), f.sel('put', 'Holder Put', ['No', 'Yes'])] },
        {
          title: 'Schedules',
          fields: [
            f.rows('amort', 'Amortisation', [{ type: 'date', key: 'date', label: 'Date' }, { type: 'num', key: 'pct', label: '% of Principal' }], { when: (v) => v.profile === 'Amortising', req: (v) => v.profile === 'Amortising', min: 1, info: 'The dates on which part of the principal is repaid, and the percentage of the original principal repaid each time, for an amortising issue. Each repayment reduces the outstanding face on which later coupons are paid. Dates must fall within the life of the issue and the percentages must total 100%.' }),
            f.rows('options', 'Option Schedule', [{ type: 'sel', key: 'kind', label: 'Option', options: ['Call', 'Put'] }, { type: 'date', key: 'date', label: 'Date' }, { type: 'num', key: 'price', label: 'Price' }], { when: (v) => v.call === 'Yes' || v.put === 'Yes', req: (v) => v.call === 'Yes' || v.put === 'Yes', min: 1, info: 'The dates and prices at which the issuer may redeem early (call) or holders may sell the security back to the issuer (put). When a date falls due, exercise follows the product’s Call / Put Exercise rule. Dates must run in order between issue and maturity, and every price must be above 0.' }),
          ],
        },
      ],
    },
    {
      id: 'regulatory',
      label: 'Regulatory',
      sections: [
        {
          title: 'Regulatory',
          fields: [
            f.text('cfi', 'CFI Code'),
            f.text('fisn', 'FISN'),
            f.sel('seniority', 'Seniority', ['Sovereign', 'Senior unsecured', 'Senior secured', 'Subordinated']),
            f.sel('security', 'Security / Guarantee', ['None', 'Secured', 'Guaranteed']),
            f.text('guarantor', 'Guarantor', { na: (v) => (v.security === 'Guaranteed' ? null : 'n/a: not guaranteed') }),
            f.text('ratings', 'Credit Ratings'),
            f.sel('hqla', 'HQLA Category', ['Level 1', 'Level 2A', 'Level 2B', 'Not eligible'], { info: 'The high-quality liquid asset level of the security under the liquidity rules: Level 1, 2A, 2B or not eligible. It is filled from the prudential tables when the issuer is chosen and feeds liquidity coverage reporting. Changing it from the derived value requires an Override Reason.' }),
            f.num('riskWeight', 'Risk Weight (%)', { info: 'The capital risk weight applied to holdings of this security, as a percentage, such as 0 for federal government paper or 100 for corporate bonds. It is filled from the prudential tables when the issuer is chosen and drives capital adequacy reporting. Changing it from the derived value requires an Override Reason.' }),
            f.text('overrideReason', 'Override Reason', { when: (v) => Boolean(v.issuer) && ((v.hqla && v.hqla !== hqlaOf(v)[0]) || (!isBlank(v.riskWeight) && v.riskWeight !== hqlaOf(v)[1])) }),
            f.sel('sppi', 'SPPI Result', ['Pass', 'Fail', 'Not tested']),
            f.sel('asset', 'Regulatory Asset Class', ['Sovereign', 'Central bank', 'Bank', 'Corporate']),
            f.sel('restricted', 'Restricted', ['No', 'Yes']),
          ],
        },
      ],
    },
    { id: 'couponSchedule', label: 'Coupon Schedule', custom: 'couponSchedule', sections: [] },
  ],
  blank: () => ({ name: '', product: '', isin: '', issuer: '', country: '', ccy: '', issue: '', start: '', maturity: '', issuePrice: '', redemption: '100', amount: '', face: '', minDenom: '', increment: '', basis: 'Fixed', coupon: '', dayCount: 'ACT/365', freq: 'Semi-annual', index: '', spread: '', fixLag: '', cap: '', floor: '', issueRate: '', calendars: [], combine: 'Any holiday closes', bdc: 'Modified Following', accrualAdj: 'Unadjusted', direction: 'Backward from maturity', rollDay: '', firstCoupon: '', penultimate: '', exRule: 'None', exDays: '', recordOffset: '', payLag: '0', quote: '', listing: '', csd: '', payAgent: '', registrar: '', profile: 'Bullet', call: 'No', put: 'No', amort: [], options: [], cfi: '', fisn: '', seniority: '', security: 'None', guarantor: '', ratings: '', hqla: '', riskWeight: '', overrideReason: '', sppi: '', asset: '', restricted: 'No', dates: {}, linked: 'price' }),
  sample: () => ({ name: 'FGN 16.25% JUL 2033', product: 'PRD-000401', isin: 'NGFGN2033078', issuer: 'FGN', country: 'NG', ccy: 'NGN', issue: '2026-07-15', start: '2026-07-15', maturity: '2033-07-15', issuePrice: '100', amount: '250,000,000,000', face: '1,000', minDenom: '1,000', increment: '1,000', coupon: '16.25', calendars: ['NGLAG'], quote: 'Clean price', listing: 'FMDQ', csd: 'CSD_LOCAL_01', seniority: 'Sovereign', hqla: 'Level 1', riskWeight: '0', sppi: 'Pass', asset: 'Sovereign' }),
  onChange(key, val, v) {
    const p = {};
    const n = { ...v, [key]: val };
    if (key === 'product') {
      const rec = productRec(val);
      const list = basesFor(n).map((x) => x.value);
      if (!list.includes(v.basis)) p.basis = list[0] ?? '';
      if (rec) Object.assign(p, { quote: rec.v.quote, csd: v.csd || rec.v.csd, asset: v.asset || rec.v.asset });
      if (p.basis && zeroBasis(p.basis)) Object.assign(p, { coupon: '', freq: '', index: '', spread: '', profile: 'Bullet', amort: [] });
    }
    if (key === 'basis') {
      if (zeroBasis(val)) Object.assign(p, { coupon: '', freq: '', index: '', spread: '', profile: 'Bullet', amort: [] });
      else Object.assign(p, { freq: v.freq || 'Semi-annual', issueRate: '' });
      if (val !== 'Floating') Object.assign(p, { index: '', spread: '', fixLag: '', cap: '', floor: '' });
    }
    if (key === 'issuer') {
      const [h, w] = hqlaOf(n);
      const c = ISSUERS.find((x) => x.id === val)?.country;
      Object.assign(p, { hqla: h, riskWeight: w, overrideReason: '', ...(COUNTRIES.includes(c) ? { country: c } : {}) });
    }
    if (key === 'issue' && !v.start) p.start = val;
    if (key === 'profile' && val === 'Amortising' && isBlank(v.amort)) p.amort = [{ date: v.maturity, pct: '100' }];
    if (['call', 'put'].includes(key) && val === 'Yes' && isBlank(v.options)) p.options = [{ kind: key === 'call' ? 'Call' : 'Put', date: '', price: '100' }];
    // a discount issue: price and rate are linked, the one typed last wins
    if (n.basis === 'Discount' && years(n) > 0) {
      const last = key === 'issuePrice' ? 'price' : key === 'issueRate' ? 'rate' : v.linked;
      p.linked = last;
      if (last === 'price' && !isBlank(n.issuePrice)) p.issueRate = String(round(((100 - num(n.issuePrice)) / 100 / years(n)) * 100, 4));
      if (last === 'rate' && !isBlank(n.issueRate)) p.issuePrice = String(round(100 * (1 - (num(n.issueRate) / 100) * years(n)), 6));
    }
    return p;
  },
  validate(v, rec, { draft } = {}) {
    const e = {};
    if (v.isin && v.isin !== rec?.v.isin && !isinOk(v.isin)) e.isin = 'ISIN not valid (DIC-014)';
    else if (v.isin && instrumentStore.getAll().some((r) => r.id !== rec?.id && r.v.isin === v.isin)) e.isin = 'ISIN already used (DIC-015)';
    else if (!v.isin && !draft) e.isin = 'Enter the ISIN.';
    if (v.maturity && v.start && v.maturity <= v.start) e.maturity = 'Maturity after interest start (DIC-016)';
    const p = productRec(v.product);
    if (p && v.ccy && !p.v.ccys.some((c) => c.ccy === v.ccy)) e.ccy = 'Currency not set up for the product (DIC-009)';
    if (num(v.minDenom) != null && num(v.face) != null && num(v.minDenom) < num(v.face)) e.minDenom = 'Minimum denomination ≥ face value (DIC-010)';
    if (ISSUERS.find((x) => x.id === v.issuer)?.sanctioned || BLOCKED.includes(v.country)) e.issuer = 'Issuer or country blocked by sanctions (DIC-022)';
    if (p && v.basis && !basesFor(v).some((b) => b.value === v.basis)) e.basis = 'Interest basis not allowed for the product';
    if (v.basis === 'Fixed' && !isBlank(v.coupon) && (num(v.coupon) == null || num(v.coupon) < 0 || num(v.coupon) > 100)) e.coupon = 'Rate outside the allowed range (DIC-017)';
    if (!isBlank(v.spread) && (num(v.spread) == null || num(v.spread) < -1000 || num(v.spread) > 10000)) e.spread = 'Rate outside the allowed range (DIC-017)';
    if (!isBlank(v.cap) && !isBlank(v.floor) && num(v.floor) > num(v.cap)) e.floor = 'Floor not above the cap';
    if (v.exRule && v.exRule !== 'None' && !zero(v)) e.exDays = isBlank(v.exDays) ? 'Ex-days 1 to 60 (DIC-018)' : wholeError(v.exDays, 1, 60, 'Ex-days 1 to 60 (DIC-018)');
    if (zero(v) && v.profile === 'Amortising') e.profile = 'An issue without coupons repays in one bullet';
    if (v.profile === 'Amortising') {
      const total = round((v.amort ?? []).reduce((s, r) => s + (num(r.pct) ?? 0), 0));
      if (v.amort.some((r) => !r.date || r.date > v.maturity || r.date <= v.issue) || total !== 100) e.amort = 'Amortisation dates must be in the term and total 100% (DIC-019)';
    }
    if (v.call === 'Yes' || v.put === 'Yes') {
      const o = v.options ?? [];
      if (o.some((r, i) => !r.date || r.date <= v.issue || r.date >= v.maturity || !(num(r.price) > 0) || (i && r.date <= o[i - 1].date))) e.options = 'Option dates ascending between issue and maturity, prices above 0 (DIC-018)';
    }
    if (instrumentDef.tabs[4].sections[0].fields.find((x) => x.key === 'overrideReason').when(v) && !v.overrideReason) e.overrideReason = 'Reason required to override derived HQLA or risk weight';
    if (Object.values(v.dates ?? {}).some((d) => d.date && !d.comment)) e.dates = 'Comment on every changed date (DIC-020)';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${r.v.name} ${r.v.isin}`,
    columns: [
      { header: 'Instrument', get: (r) => r.id, strong: true },
      { header: 'Name', get: (r) => r.v.name, wrap: true },
      { header: 'ISIN', get: (r) => r.v.isin, mono: true },
      { header: 'Product', get: (r) => productRec(r.v.product)?.v.code },
      { header: 'Interest basis', get: (r) => (r.v.basis === 'Discount' ? 'Discount only' : r.v.basis) },
      { header: 'Currency', get: (r) => r.v.ccy },
      { header: 'Issue date', get: (r) => r.v.issue, date: true },
      { header: 'Maturity', get: (r) => r.v.maturity, date: true },
    ],
    filters: [
      { key: 'product', label: 'Product', get: (r) => productRec(r.v.product)?.v.code },
      { key: 'basis', label: 'Interest Basis', get: (r) => (r.v.basis === 'Discount' ? 'Discount only' : r.v.basis) },
    ],
  },
  hero: (r) => ({ tag: r.v.isin || 'No ISIN', title: r.v.name, subtitle: `${productRec(r.v.product)?.v.code ?? ''} · ${r.v.basis === 'Discount' ? 'Discount only' : r.v.basis} · ${r.v.ccy}` }),
  facts: (r) => [['Issuer', ISSUERS.find((x) => x.id === r.v.issuer)?.name ?? '—'], ['Issue date', r.v.issue, 'date'], ['Maturity', r.v.maturity, 'date'], ['Last updated', r.updatedAt, 'date']],
  retireMsg: (r) => `${r.v.name} will no longer be available in deal capture.`,
  task: { subject: 'Debt instrument', from: 'Product Manager' },
};
const zeroBasis = (b) => ['Zero coupon', 'Discount'].includes(b);
// the bank holds the ISIN: the economic terms are locked
const HELD_ISIN = { 'corp-a-2037': 'XS2703150412', 'ntb-182': 'NGTB27070902', 'fgn-2034': 'NGFGN2034035' };
export const isHeld = (v) => Object.keys(DEBT_HOLDINGS).some((k) => HELD_ISIN[k] && HELD_ISIN[k] === v.isin);

/* ---------- the coupon schedule ---------- */
const isHoliday = (iso) => [0, 6].includes(new Date(`${iso}T12:00:00`).getDay());
function rollBy(iso, conv) {
  if (conv === 'Unadjusted' || !isHoliday(iso)) return iso;
  let a = iso;
  const step = conv === 'Preceding' ? -1 : 1;
  while (isHoliday(a)) a = addDays(a, step);
  if (conv === 'Modified Following' && a.slice(5, 7) !== iso.slice(5, 7)) {
    a = iso;
    while (isHoliday(a)) a = addDays(a, -1);
  }
  return a;
}
const d30 = (a, b) => {
  const [y1, m1, q1] = a.split('-').map(Number);
  const [y2, m2, q2] = b.split('-').map(Number);
  return 360 * (y2 - y1) + 30 * (m2 - m1) + (Math.min(q2, 30) - Math.min(q1, 30));
};
const dayCountOf = (dc, a, b) => (dc.startsWith('30') ? d30(a, b) : daysBetween(a, b));
const moveBusiness = (iso, n) => {
  let d = iso;
  let left = Math.abs(n);
  while (left > 0) {
    d = addDays(d, n < 0 ? -1 : 1);
    if (!isHoliday(d)) left -= 1;
  }
  return d;
};
export function couponSchedule(v) {
  if (!v.start || !v.maturity || v.maturity <= v.start) return [];
  const per = PER_YEAR[v.freq];
  let ends = [];
  if (!zero(v) && per) {
    const step = 12 / per;
    if (v.direction === 'Forward from start') {
      for (let d = v.firstCoupon || addMonths(v.start, step), k = 1; d < v.maturity && k < 400; k += 1) {
        ends.push(d);
        d = addMonths(v.firstCoupon || addMonths(v.start, step), step * k);
      }
      ends.push(v.maturity);
    } else {
      ends = [v.maturity];
      for (let k = 1; k < 400; k += 1) {
        const d = addMonths(v.maturity, -step * k);
        if (d <= v.start || (v.firstCoupon && d < v.firstCoupon)) break;
        ends.unshift(d);
      }
      if (v.penultimate && !ends.includes(v.penultimate)) ends.splice(ends.length - 1, 0, v.penultimate);
    }
  } else ends = [v.maturity];
  let prev = v.start;
  return ends.map((end, i) => {
    const own = v.dates?.[end];
    const pay = own?.date || rollBy(num(v.payLag) ? moveBusiness(end, num(v.payLag)) : end, v.bdc || 'Unadjusted');
    const to = v.accrualAdj === 'Adjusted' ? pay : end;
    const row = { n: i + 1, start: prev, end, pay, changed: Boolean(own?.date), comment: own?.comment ?? '', days: dayCountOf(v.dayCount, prev, to), record: num(v.recordOffset) ? moveBusiness(pay, -num(v.recordOffset)) : '', ex: v.exRule && v.exRule !== 'None' && num(v.exDays) && !zero(v) ? (v.exRule === 'Business days' ? moveBusiness(pay, -num(v.exDays)) : addDays(pay, -num(v.exDays))) : '', rate: v.basis === 'Fixed' ? `${v.coupon}%` : v.basis === 'Floating' ? `${v.index || 'Index'} + ${v.spread || 0} bps` : '—' };
    prev = to;
    return row;
  });
}
// yield and modified duration at the issue price
export function yieldAt(v) {
  const price = num(v.issuePrice);
  const rows = couponSchedule(v);
  if (!price || !rows.length || v.basis === 'Floating') return null;
  const per = PER_YEAR[v.freq] ?? 1;
  if (zero(v)) {
    const t = daysBetween(v.issue || v.start, v.maturity) / 365;
    const y = v.basis === 'Discount' ? (100 - price) / price / t : (100 / price) ** (1 / t) - 1;
    return { yield: y * 100, duration: t / (1 + y) };
  }
  const c = (num(v.coupon) ?? 0) / per;
  const red = num(v.redemption) ?? 100;
  const pv = (y) => rows.reduce((s, r, i) => s + (c + (i === rows.length - 1 ? red : 0)) / (1 + y / per) ** (i + 1), 0);
  let lo = -0.5;
  let hi = 2;
  for (let k = 0; k < 120; k += 1) {
    const m = (lo + hi) / 2;
    if (pv(m) > price) lo = m;
    else hi = m;
  }
  const y = (lo + hi) / 2;
  const mac = rows.reduce((s, r, i) => s + (((i + 1) / per) * (c + (i === rows.length - 1 ? red : 0))) / (1 + y / per) ** (i + 1), 0) / price;
  return { yield: y * 100, duration: mac / (1 + y / per) };
}

const I = (id, status, o) => seeded(id, status, { ...instrumentDef.blank(), redemption: '100', calendars: ['NGLAG'], combine: 'Any holiday closes', csd: 'CSD_LOCAL_01', listing: 'FMDQ', payAgent: 'AGENT_PAY_01', registrar: 'AGENT_REG_01', sppi: 'Pass', ...o });
export const instrumentStore = createProductStore({
  seed: () => [
    I('DI-0001847', 'Active', { name: 'CORP_A 6.375% Sr Notes 2037', product: 'PRD-000401', isin: 'XS2703150412', issuer: 'CORP_A', country: 'NG', ccy: 'USD', issue: '2023-09-15', start: '2023-09-15', maturity: '2037-09-15', issuePrice: '99.50', amount: '500,000,000', face: '1,000', minDenom: '200,000', increment: '1,000', basis: 'Fixed', coupon: '6.375', dayCount: '30E/360', freq: 'Semi-annual', calendars: ['USNYC', 'GBLON'], quote: 'Clean price', csd: 'CSD_INTL_01', listing: 'LSE', seniority: 'Senior unsecured', hqla: 'Not eligible', riskWeight: '100', asset: 'Corporate', ratings: 'B+ / B1', cfi: 'DBFUFR', fisn: 'CORP A/6.375 NT 20370915' }),
    I('DI-0001848', 'Active', { name: 'TBILL 182D 09/07/2027', product: 'PRD-000402', isin: 'NGTB27070902', issuer: 'FGN', country: 'NG', ccy: 'NGN', issue: '2027-01-08', start: '2027-01-08', maturity: '2027-07-09', issuePrice: '91.25', issueRate: '17.5481', linked: 'price', amount: '200,000,000,000', face: '1,000', minDenom: '1,000', increment: '1,000', basis: 'Discount', coupon: '', freq: '', quote: 'Discount rate', seniority: 'Sovereign', hqla: 'Level 1', riskWeight: '0', asset: 'Sovereign' }),
    I('DI-0001849', 'Active', { name: 'FGN 15.45% MAR 2034', product: 'PRD-000401', isin: 'NGFGN2034035', issuer: 'FGN', country: 'NG', ccy: 'NGN', issue: '2024-03-18', start: '2024-03-18', maturity: '2034-03-18', issuePrice: '100', amount: '350,000,000,000', face: '1,000', minDenom: '1,000', increment: '1,000', basis: 'Fixed', coupon: '15.45', dayCount: 'ACT/365', freq: 'Semi-annual', quote: 'Clean price', seniority: 'Sovereign', hqla: 'Level 1', riskWeight: '0', asset: 'Sovereign' }),
    I('DI-0001850', 'Draft', { name: 'CORP_A FRN NIBOR 3M + 95 2030', product: 'PRD-000401', isin: '', issuer: 'CORP_A', country: 'NG', ccy: 'NGN', issue: '2026-12-15', start: '2026-12-15', maturity: '2030-12-15', issuePrice: '100', amount: '20,000,000,000', face: '1,000', minDenom: '1,000', increment: '1,000', basis: 'Floating', index: 'NIBOR_3M', spread: '95', fixLag: '2', dayCount: 'ACT/365', freq: 'Quarterly', quote: 'Clean price', seniority: 'Senior unsecured', hqla: 'Not eligible', riskWeight: '100', asset: 'Corporate' }),
  ],
  newId: (_v, all) => nextId('DI-', 7, all, 1847),
  def: () => instrumentDef,
});
instrumentDef.store = instrumentStore;
export { COUPON_OPTS };
