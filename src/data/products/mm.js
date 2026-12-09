// Configuration › Products › Money Market Placement
import { Landmark } from 'lucide-react';
import { addDays, daysBetween, rollDate, tenorDays } from '../dealMath.js';
import { cptySsis } from '../../config/dealFamilies.js';
import { CODE_RE, PRODUCTS_BASE, TYPE_INFO, allProductsPath, categoryTypeOptions, createProductStore, f, fillPolicy, isBlank, money, nextId, num, refStatus, round, seeded, show, today } from './core.js';
import { ACCRUAL_FREQ, BACKDATED, CHANGE_AFTER, CP_TYPES, CUSTOMER_TYPES, DAY_COUNTS, IFRS9, INDICES, LK_CCY, LK_INDEX, LK_POOL, LK_WHT, WHT_CODES, calendarOf, cpShort, cpTypeOf, currencyError, wholeError } from './refs.js';
import { agreementForDeal } from './collateral.js';
import { cpId, workday } from './fx.js';

export const MM_TYPES = { MM_TERM: 'Term', MM_CALL: 'Call', MM_SECURED: 'Secured', MM_MUDARABAH: 'Mudarabah', MM_WAKALAH: 'Wakalah', MM_CMURABAHA: 'Commodity murabaha' };
const RATES = { MM_TERM: ['Fixed', 'Floating'], MM_CALL: ['Fixed (changeable)'], MM_SECURED: ['Fixed', 'Floating'], MM_MUDARABAH: ['Declared after period'], MM_WAKALAH: ['Expected return'], MM_CMURABAHA: ['Mark-up at start'] };
const NIB = ['MM_MUDARABAH', 'MM_WAKALAH', 'MM_CMURABAHA'];
// rate types of a product type; a type added in Domain Data that Egora doesn't know yet gets Term's
const ratesOf = (type) => RATES[type] ?? RATES.MM_TERM;
export const isNib = (v) => NIB.includes(v.type);
const call = (v) => v.type === 'MM_CALL';
const floating = (v) => v.rateType === 'Floating';
export const MM_TENORS = ['1 day', '7 days', '14 days', '30 days', '60 days', '90 days', '180 days', '365 days'];
const BREAK = { Placement: ['Replacement cost', 'Fixed fee', 'None'], Taking: ['Reduced rate', 'Fixed penalty rate', 'No interest'] };
const callNa = (v) => (call(v) ? 'n/a: call deal' : null);
const floatNa = (v) => (floating(v) ? null : 'n/a: not floating');

export const mmDef = {
  key: 'mm',
  base: `${PRODUCTS_BASE}/money-market-placement`,
  listTo: allProductsPath(),
  title: 'Money Market Placement',
  one: 'Money market product',
  icon: Landmark,
  flow: 'summary',
  retire: 'Retire',
  policyNew: ['minTenor', 'maxTenor', 'maturityEntry', 'startRule', 'forwardStart', 'calendar', 'payOptions', 'defaultPay', 'payDateRule', 'backdated', 'instruction', 'ifrs9', 'accrual', 'income', 'rollover', 'atMaturity', 'rolloverRate', 'liqBy', 'breakCost'],
  policy: {
    minTenor: '1 day',
    maxTenor: '365 days',
    maturityEntry: 'Tenor or date',
    startRule: 'Same day (T+0)',
    forwardStart: 'Not allowed',
    calendar: 'Deal currency',
    payOptions: ['At maturity', 'Monthly', 'Quarterly'],
    defaultPay: 'At maturity',
    payDateRule: 'Same day of month',
    resetFreq: 'Quarterly',
    fixLag: '2',
    backdated: 'Within policy window',
    instruction: 'Required at booking',
    ifrs9: 'Amortised cost',
    accrual: 'Daily',
    income: 'Effective interest',
    rollover: ['Principal only', 'Principal + interest'],
    atMaturity: 'Repay',
    rolloverRate: 'Dealer enters rate',
    liqBy: 'Either party',
    breakCost: (v) => (v.direction === 'Taking' ? 'Reduced rate' : 'Replacement cost'),
    pledge: 'Pledged custody',
    release: 'On full repayment',
  },
  // Four tabs since the 3 Dec 2026 review (7 Dec 2026 clean-up, as FX): General holds the product, scope, dates, tenor
  // and interest; Schedule the tenor rules and payments; Accounting and Lifecycle the rest; Collateral for secured
  // products. Off the product: Banking Regime, Interest Rounding, Rate Bands and Amount Rules (Rules Engine), Deal
  // Cut-off and Approval Rule, Accounting Template, Books, Profit Centre and the posting rules (posting engine),
  // Amendable Fields.
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Product',
          whole: true,
          fields: [
            f.text('code', 'Product Code', { req: true, placeholder: 'e.g. MM_PLC_FIXED_CORP', info: 'The unique code that identifies this product in deal capture, reports, accounting and interfaces. Dealers pick the product by this code when booking a placement or taking, and every deal keeps it for life. Use capital letters, digits and underscores; a code already used by another product is rejected.' }),
            f.text('name', 'Product Name', { req: true, placeholder: 'e.g. Fixed placement – corporate' }),
            f.sel('type', 'Product Type', categoryTypeOptions('MM'), { req: true, info: TYPE_INFO }),
            f.text('description', 'Description', { placeholder: 'What this product is for' }),
          ],
        },
        {
          title: 'Scope',
          whole: true,
          fields: [
            f.radio('direction', 'Direction', ['Placement', 'Taking'], { req: true }),
            f.multi('cpTypes', 'Counterparty Types', CP_TYPES, { req: true }),
            f.looks('currencies', 'Currencies', LK_CCY, { req: true, info: 'The currencies in which deals under this product can be booked. Each one needs an active holiday calendar, because Egora uses it to move start, payment and maturity dates onto business days. Deal capture only offers these currencies, and each one also needs its own rate band.' }),
          ],
        },
        {
          title: 'Dates and Tenor',
          whole: true,
          fields: [
            f.date('from', 'Effective From', { req: true }),
            f.date('to', 'Effective To'),
            f.sel('minTenor', 'Minimum Tenor', MM_TENORS, { na: callNa }),
            f.sel('maxTenor', 'Maximum Tenor', MM_TENORS, { na: callNa }),
          ],
        },
        {
          title: 'Interest',
          whole: true,
          fields: [
            f.sel('rateType', 'Rate Type', (v) => ratesOf(v.type), { req: true }),
            f.sel('dayCount', 'Day Count', DAY_COUNTS, { req: true }),
            f.look('index', 'Reference Index', LK_INDEX, { req: floating, na: floatNa, info: 'The market benchmark a floating-rate deal is priced on, such as SOFR. At each reset date Egora fixes the index and adds the spread to set the rate for the next interest period, which then drives accruals and the cash flow schedule. Only an active index can be used.' }),
            f.num('spread', 'Spread (%)', { req: floating, na: floatNa, info: 'The margin, in percent, added to the reference index to give the all-in rate of a floating deal (for example SOFR + 0.75%). It is applied at every reset, so it directly changes the interest accrued and paid. A floating product cannot be saved without it.' }),
            f.sel('method', 'Interest Method', ['Simple', 'Compound'], { req: true }),
            f.look('pool', 'Profit Pool', LK_POOL, { when: (v) => ['MM_MUDARABAH', 'MM_WAKALAH'].includes(v.type), info: 'The investment pool whose results pay the return on Mudarabah and Wakalah deals. The profit is not fixed: the pool earns it and it is shared out at the end of each period. Every deal under the product is linked to this pool when its profit is declared, so it must be set.' }),
            f.num('share', 'Investor Profit Share (%)', { when: (v) => v.type === 'MM_MUDARABAH', info: 'The investor’s share of the profit the pool earns, in percent; the bank, as manager (Mudarib), keeps the rest. When the pool’s profit is declared after each period, it is split on this ratio to give the customer’s actual return. Enter more than 0 and up to 100.' }),
            f.num('indicative', 'Indicative Profit Rate (%)', { when: (v) => ['MM_MUDARABAH', 'MM_WAKALAH'].includes(v.type), info: 'The expected profit rate quoted to the customer when a Mudarabah or Wakalah deal is booked. It is only a guide: the actual return is declared after the period from the pool’s results. Egora uses it for deal capture, projected cash flows and interim accruals until the real rate is declared.' }),
            f.sel('markup', 'Mark-up Basis', ['Cost plus fixed mark-up', 'Cost plus benchmark'], { when: (v) => v.type === 'MM_CMURABAHA', info: 'How the profit on a Commodity Murabaha is set: the commodity’s cost plus a fixed mark-up, or cost plus a mark-up linked to a benchmark. The mark-up is agreed at the start and stays fixed, giving the deferred sale price paid at maturity. That is why these deals cannot be rolled over.' }),
          ],
        },
      ],
    },
    {
      id: 'schedule',
      label: 'Schedule',
      sections: [
        {
          title: 'Tenor Rules',
          whole: true,
          fields: [
            f.sel('maturityEntry', 'Maturity Entry', ['Tenor', 'Date', 'Tenor or date'], { na: callNa }),
            f.num('notice', 'Notice Period (days)', { na: (v) => (call(v) ? null : 'n/a: term deal'), info: 'For call deals, the business days’ notice either side must give to end the deal and have the money repaid. A call deal has no fixed maturity: when notice is given, repayment falls this many business days later and interest runs to that date. Enter 0 to 30.' }),
            f.sel('startRule', 'Start Date Rule', ['Same day (T+0)', 'Next business day (T+1)', 'T+2']),
            f.sel('forwardStart', 'Forward Start', ['Not allowed', 'Allowed']),
            f.sel('calendar', 'Calendar', ['Deal currency', 'Deal currency and local currency']),
            f.sel('backdated', 'Back-dated Booking', BACKDATED, { info: 'Whether a dealer can book a deal with a start date in the past, for example one agreed yesterday but captured today. Not allowed blocks it; Within policy window allows it only as far back as bank policy permits; Allowed has no limit. Interest on a back-dated deal runs from its real start date.' }),
            f.sel('instruction', 'Maturity Instruction', ['Required at booking', 'Before maturity'], { na: callNa }),
          ],
        },
        {
          title: 'Payments',
          whole: true,
          fields: [
            f.multi('payOptions', 'Payment Options', ['Upfront', 'At maturity', 'Monthly', 'Quarterly', 'Half-yearly'], { info: 'Upfront: the interest is collected on the trade date' }),
            f.sel('defaultPay', 'Default Payment', (v) => (isBlank(v.payOptions) ? ['Upfront', 'At maturity', 'Monthly', 'Quarterly', 'Half-yearly'] : v.payOptions)),
            f.sel('capital', 'Capitalisation', ['None', 'At each payment date']),
            f.sel('payDateRule', 'Payment Date Rule', ['Same day of month', 'End of month']),
            f.sel('resetFreq', 'Rate Reset Frequency', ['Monthly', 'Quarterly', 'Half-yearly'], { na: floatNa }),
            f.num('fixLag', 'Fixing Lag (days)', { na: floatNa, info: 'How many days before each reset date the reference index is fixed on a floating deal. The index rate on the fixing date, plus the spread, becomes the rate for the next interest period, so the rate is known before the period starts. Enter 0 to 10 days.' }),
          ],
        },
      ],
    },
    {
      id: 'lifecycle',
      label: 'Accounting and Lifecycle',
      sections: [
        {
          title: 'Accounting and Tax',
          whole: true,
          fields: [
            f.sel('ifrs9', 'IFRS 9 Classification', IFRS9),
            f.sel('accrual', 'Accrual Frequency', ACCRUAL_FREQ),
            f.sel('income', 'Income Recognition', ['Effective interest', 'Straight line']),
            f.tick('whtApplies', 'WHT Applies'),
            f.look('wht', 'WHT Code', LK_WHT, { na: (v) => (v.whtApplies ? null : 'n/a: WHT does not apply') }),
            f.tick('whtExempt', 'Exemption by Counterparty', { na: (v) => (v.whtApplies ? null : 'n/a: WHT does not apply') }),
          ],
        },
        {
          title: 'Lifecycle',
          whole: true,
          fields: [
            f.multi('rollover', 'Rollover Options', ['Principal only', 'Principal + interest'], { na: (v) => (call(v) ? 'n/a: call deal' : v.type === 'MM_CMURABAHA' ? 'n/a: cannot roll' : null) }),
            f.sel('atMaturity', 'Default at Maturity', ['Repay', 'Roll principal', 'Roll principal and interest'], { na: callNa }),
            f.sel('rolloverRate', 'Rollover Rate', ['Dealer enters rate', 'Market rate on the day'], { na: (v) => (call(v) ? 'n/a: call deal' : v.type === 'MM_CMURABAHA' ? 'n/a: cannot roll' : null) }),
            f.sel('liqBy', 'Liquidation By', ['Either party', 'The bank', 'The counterparty']),
            f.sel('breakCost', 'Break Cost Method', (v) => BREAK[v.direction], { info: 'How the cost of ending a deal before maturity is charged when an early liquidation is booked. For a placement: replacement cost (the loss of re-placing the money at today’s rates), a fixed fee, or none. For a taking: interest at a reduced rate (the contract rate less 5.00%), a fixed penalty rate, or no interest.' }),
            f.sel('changeAfter', 'Change After Confirm', CHANGE_AFTER),
          ],
        },
        { title: 'Additional Information', whole: true, fields: [f.kv('attributes', 'Additional Information')] },
      ],
    },
    {
      id: 'collateral',
      label: 'Collateral',
      off: (v) => (v.type === 'MM_SECURED' ? null : 'Collateral applies to MM_SECURED products only'),
      sections: [
        {
          title: 'Collateral',
          fields: [
            f.sel('cover', 'Cover Basis', ['Principal', 'Principal and interest'], { when: (v) => v.type === 'MM_SECURED' }),
            f.sel('pledge', 'Pledge Held In', ['Pledged custody', 'Bank custody account'], { when: (v) => v.type === 'MM_SECURED' }),
            f.sel('release', 'Release at Maturity', ['On full repayment', 'On maturity date'], { when: (v) => v.type === 'MM_SECURED' }),
          ],
        },
      ],
    },
  ],
  blank: () => fillPolicy(mmDef, { code: '', name: '', type: 'MM_TERM', direction: 'Placement', regime: 'Conventional', cpTypes: [], currencies: [], from: today(), to: '', signs: [], description: '', rateType: 'Fixed', dayCount: 'ACT/365 Fixed', index: '', spread: '', method: 'Simple', pool: '', share: '', indicative: '', markup: '', minTenor: '', maxTenor: '', maturityEntry: '', notice: '', startRule: '', forwardStart: '', calendar: '', payOptions: [], defaultPay: '', capital: '', payDateRule: '', resetFreq: '', fixLag: '', backdated: '', instruction: '', ifrs9: '', accrual: '', income: '', whtApplies: false, wht: '', whtExempt: false, rollover: [], atMaturity: '', rolloverRate: '', liqBy: '', breakCost: '', changeAfter: '', cover: '', pledge: '', release: '' }, mmDef.policyNew),
  sample: () => ({ attributes: [{ key: 'Desk reference', value: 'MMD-PLC-01' }], code: 'MM_PLC_FIXED_CORP', name: 'Corporate Fixed Placement', cpTypes: ['Corporate'], currencies: ['NGN'], signs: ['Treasury'], description: 'Fixed placements with corporates', capital: 'None', changeAfter: 'New confirmation' }),
  onChange(key, val, v) {
    const p = {};
    if (key === 'type') {
      const next = { ...v, type: val };
      p.rateType = ratesOf(val).includes(v.rateType) ? v.rateType : ratesOf(val)[0];
      p.signs = NIB.includes(val) ? [...new Set([...(v.signs ?? []), 'Advisory Board'])] : (v.signs ?? []).filter((x) => x !== 'Advisory Board');
      if (p.rateType !== 'Floating') Object.assign(p, { index: '', spread: '', resetFreq: '', fixLag: '' });
      if (val === 'MM_CALL') Object.assign(p, { minTenor: '', maxTenor: '', notice: v.notice || '2' });
      else Object.assign(p, { notice: '', minTenor: v.minTenor || '1 day', maxTenor: v.maxTenor || '365 days' });
      if (val === 'MM_SECURED') Object.assign(p, { cover: v.cover || 'Principal' });
    }
    if (key === 'direction') {
      p.breakCost = val === 'Taking' ? 'Reduced rate' : 'Replacement cost';
    }
    if (key === 'rateType' && val !== 'Floating') Object.assign(p, { index: '', spread: '' });
    if (key === 'whtApplies' && !val) Object.assign(p, { wht: '', whtExempt: false });
    return p;
  },
  validate(v, rec) {
    const e = {};
    if (v.code && !CODE_RE.test(v.code)) e.code = 'Use capital letters, digits and underscores only';
    else if (v.code && mmStore.getAll().some((r) => r.id !== rec?.id && r.v.code === v.code)) e.code = 'Product code already exists (MMC-001)';
    e.currencies = currencyError(v.currencies)?.concat(' (MMC-003)');
    if (v.to && v.from && v.to <= v.from) e.to = 'Effective To must be after Effective From';
    if (!ratesOf(v.type).includes(v.rateType)) e.rateType = 'Choose a rate type of this product type';
    if (floating(v) && (!v.index || isBlank(v.spread))) e[v.index ? 'spread' : 'index'] = 'Floating rate needs an index and spread (MMC-012)';
    else if (floating(v) && refStatus(INDICES, v.index) !== 'Active') e.index = 'Reference index is not active';
    if (['MM_MUDARABAH', 'MM_WAKALAH'].includes(v.type)) {
      if (!v.pool) e.pool = 'Non-interest settings are required for this type (MMC-005)';
      if (isBlank(v.indicative)) e.indicative = 'Enter the indicative rate (MMC-005)';
    }
    if (v.type === 'MM_MUDARABAH' && (num(v.share) == null || num(v.share) <= 0 || num(v.share) > 100)) e.share = 'Investor share between 0 and 100% (MMC-005)';
    if (v.type === 'MM_CMURABAHA' && !v.markup) e.markup = 'Choose the mark-up basis (MMC-005)';
    if (!call(v) && v.minTenor && v.maxTenor && tenorDays(v.maxTenor) < tenorDays(v.minTenor)) e.maxTenor = 'Must not be shorter than the minimum tenor';
    if (call(v)) e.notice = wholeError(v.notice, 0, 30, 'Notice 0 to 30 business days');
    if (floating(v)) e.fixLag = wholeError(v.fixLag, 0, 10, 'Fixing lag 0 to 10 days');
    if (v.defaultPay && !isBlank(v.payOptions) && !v.payOptions.includes(v.defaultPay)) e.defaultPay = 'Choose one of the payment options';
    if (v.whtApplies && v.wht && refStatus(WHT_CODES, v.wht) !== 'Active') e.wht = 'WHT code is not active';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${r.v.code} ${r.v.name}`,
    columns: [
      { header: 'ID', get: (r) => r.id, strong: true },
      { header: 'Code', get: (r) => r.v.code, mono: true },
      { header: 'Name', get: (r) => r.v.name, wrap: true },
      { header: 'Type', get: (r) => r.v.type },
      { header: 'Direction', get: (r) => r.v.direction },
      { header: 'Currencies', get: (r) => r.v.currencies.join(', ') },
      { header: 'Version', get: (r) => `v${r.version}` },
    ],
    filters: [
      { key: 'type', label: 'Type', get: (r) => r.v.type },
      { key: 'direction', label: 'Direction', get: (r) => r.v.direction },
    ],
  },
  hero: (r) => ({ tag: r.v.code, title: r.v.name, subtitle: `${MM_TYPES[r.v.type] ?? r.v.type} · ${r.v.direction}` }),
  facts: (r, deals) => [['Currencies', r.v.currencies.join(', ')], ['Effective from', r.v.from, 'date'], ['Version', `v${r.version} · ${deals} ${deals === 1 ? 'deal' : 'deals'}`], ['Last updated', r.updatedAt, 'date']],
  retireMsg: (r) => `${r.v.code} will no longer be available in deal capture. Live deals run to maturity.`,
  signs: () => [], // Required Sign-offs is off the product (7 Dec 2026)
  engine: (v) => v.type,
  refs: (v) => [
    ...v.currencies.flatMap((c) => [{ name: `Currency ${c}`, status: 'Active' }, { name: `${c} calendar`, status: calendarOf(c) ? 'Active' : 'Missing' }]),
    ...(v.index ? [{ name: `Reference index ${v.index}`, status: refStatus(INDICES, v.index) }] : []),
    ...(v.wht ? [{ name: `WHT code ${v.wht}`, status: refStatus(WHT_CODES, v.wht) }] : []),
  ],
  submitCode: 'MMC-008',
  task: { subject: 'Money market product', from: 'Product Manager' },
};

/* ---------- simulation ---------- */
const matOf = (d, v) => (call(v) ? '' : d.start && d.tenor ? rollDate(addDays(d.start, tenorDays(d.tenor))) : '');
const declared = (v) => v.rateType === 'Declared after period';
mmDef.sim = {
  sections: [
    { title: 'Sample deal', fields: [f.look('cpty', 'Counterparty', null, { req: true, lookupName: 'cpty' }), f.sel('ccy', 'Currency', (d, p) => p?.currencies ?? [], { req: true }), f.num('principal', 'Principal', { req: true }), f.num('rate', 'Rate', { req: true, labelFn: (p) => (p && declared(p) ? 'Indicative Profit Rate' : 'Rate (%)') })] },
    { title: 'Terms', fields: [f.date('start', 'Start Date', { req: true }), f.sel('tenor', 'Tenor', MM_TENORS, { req: true, whenP: (p) => !p || p.type !== 'MM_CALL' }), f.ro('maturity', 'Maturity Date', (d, p) => (p?.type === 'MM_CALL' ? 'On notice' : show({ type: 'date', key: 'x' }, {}, matOf(d, p ?? {}))))] },
  ],
  sample(v) {
    const want = v.cpTypes[0];
    const pick = { 'Financial Institution': 'ZENITH', 'Central Bank': 'CBN', Corporate: 'DANGOTE', SME: 'NBL', Individual: 'INDV-001' }[want] ?? 'ZENITH';
    const mid = v.type === 'MM_CMURABAHA' ? 18.5 : v.direction === 'Taking' ? 15 : 18.5; // rate bands are Rules Engine rules now
    return { cpty: cpId(pick), ccy: v.currencies[0] ?? '', principal: '500,000,000.00', rate: money(v.indicative ? num(v.indicative) : mid), start: workday(), tenor: call(v) ? '' : '90 days' };
  },
  describe: (d, v) => `${v.direction} ${d.ccy} ${d.principal} at ${d.rate}%${call(v) ? ' on call' : ` for ${d.tenor}`}, ${cpShort(d.cpty)}`,
  run(v, d, rec) {
    const p = num(d.principal) ?? 0;
    const rate = num(d.rate) ?? 0;
    const type = cpTypeOf(d.cpty);
    const maturity = matOf(d, v);
    const days = maturity ? daysBetween(d.start, maturity) : 0;
    const basis = v.dayCount === 'ACT/360' || v.dayCount === '30/360' ? 360 : 365;
    const checks = [];
    const c = (stage, ok, text, code, advice, warn) => checks.push({ stage, result: ok ? 'pass' : warn ? 'warn' : 'fail', text, code, advice });
    c('Product', rec.status !== 'Inactive', rec.status === 'Inactive' ? 'The product is inactive' : 'The product can be used', null, 'Pick a product that is not retired.');
    c('Product', v.from <= d.start, v.from <= d.start ? 'The product is effective on the start date' : 'The product is not effective on the start date', null, 'Use a start date on or after Effective From.');
    c('Counterparty', v.cpTypes.includes(type), v.cpTypes.includes(type) ? `${type} is an allowed counterparty type` : `Counterparty type not allowed: ${type}`, 'MMD-016', 'Pick a counterparty of an allowed type, or add its type under General › Counterparty Types.');
    const cal = calendarOf(d.ccy);
    c('Dates', Boolean(cal), cal ? `${d.ccy} has an active calendar` : `No holiday calendar for ${d.ccy}`, 'MMC-003', 'Set up and activate a holiday calendar for that currency in Static Data › Holiday Calendars.');
    const wk = [0, 6].includes(new Date(`${d.start}T12:00:00`).getDay());
    c('Dates', !wk, wk ? 'The start date is not a business day' : call(v) ? 'The start date is a business day' : 'The start date is a business day, and maturity is moved to one', 'MMD-001', 'Use a business day as the start date.');
    if (!call(v)) {
      const t = tenorDays(d.tenor);
      const ok = t >= tenorDays(v.minTenor || '1 day') && t <= tenorDays(v.maxTenor || '365 days');
      c('Dates', ok, ok ? 'The tenor is in range' : 'The tenor is outside the product’s range', 'MMD-002', 'Use a tenor inside the range, or change Minimum and Maximum Tenor on General › Dates and Tenor.');
    }
    c('Amount', p > 0, p > 0 ? 'The principal is above zero' : 'Enter a principal above zero', 'MMD-003', 'Amount and rate limits are rules in the Rules Engine.');
    if (floating(v)) c('Pricing', refStatus(INDICES, v.index) === 'Active', `Reference index ${v.index}`, 'MMC-012', 'Pick an active reference index.');
    if (v.pool) c('Pricing', true, `Profit pool ${v.pool}`, 'MMC-005');
    if (declared(v)) c('Pricing', false, 'The profit rate is indicative: it is declared after the period', 'MMD-018', 'Nothing to fix: the rate is declared after the period.', true);
    const ssi = cptySsis(d.cpty, d.ccy).length > 0;
    c('Counterparty', ssi, ssi ? 'The counterparty has an SSI' : 'No SSI for the counterparty', 'MMD-007', 'Add an SSI for this counterparty and currency in Configuration › Settlement › SSI.');
    if (v.type === 'MM_SECURED') {
      const a = agreementForDeal(d.cpty);
      const std = CUSTOMER_TYPES.includes(type);
      c('Collateral', a.ok, a.ok ? `${a.id}: ${std ? 'the standard agreement' : 'the bank’s own signed agreement'}` : a.why, std ? 'MMC-013' : 'MMD-023', 'Set up or activate the agreement, with its signed contract, in Collateral Management.');
    }

    const word = isNib(v) ? 'Profit' : 'Interest';
    const gross = round((p * (rate / 100) * days) / basis);
    const exempt = v.whtExempt && ['Financial Institution', 'Central Bank'].includes(type);
    const wht = v.whtApplies && !exempt ? round(gross * 0.1) : 0;
    const net = round(gross - wht);
    const plc = v.direction === 'Placement';
    const interest = [
      ['Days', call(v) ? 'Until notice' : String(days), call(v) ? 'A call deal has no maturity' : `${v.dayCount}, ${show({ type: 'date', key: 'x' }, {}, d.start)} to ${show({ type: 'date', key: 'x' }, {}, maturity)}`],
      [word, call(v) ? '—' : money(gross), call(v) ? 'Worked out when notice is given' : `${money(p)} × ${rate}% × ${days} ÷ ${basis}`],
      ['WHT', money(wht), !v.whtApplies ? 'Not applied' : exempt ? 'Exempt: the counterparty is a bank' : plc ? 'Deducted by the counterparty (tax credit)' : 'Deducted by the bank'],
      [`Net ${word.toLowerCase()}`, call(v) ? '—' : money(net), `${word} less WHT`],
      ['Maturity amount', call(v) ? money(p) : money(round(p + net)), call(v) ? 'Principal, with interest to the notice date' : `${money(p)} + ${money(net)}`],
      ['Daily accrual', money(round((p * (rate / 100)) / basis)), `${money(p)} × ${rate}% ÷ ${basis}`],
    ];
    const pay = plc ? 'Bank pays' : 'Bank receives';
    const back = plc ? 'Bank receives' : 'Bank pays';
    const flows = [
      [show({ type: 'date', key: 'x' }, {}, d.start), 'Principal', `${pay} ${d.ccy} ${money(p)}`, `${plc ? 'Dr placements / Cr nostro' : 'Dr nostro / Cr takings'}`, 'E02, posting engine'],
      ['Daily', 'Accrual', `${d.ccy} ${money(round((p * (rate / 100)) / basis))}`, plc ? 'Dr interest receivable / Cr interest income' : 'Dr interest expense / Cr interest payable', `E07, ${v.accrual || 'Daily'}`],
      [call(v) ? 'On notice' : show({ type: 'date', key: 'x' }, {}, maturity), `Principal and ${word.toLowerCase()}`, `${back} ${d.ccy} ${call(v) ? money(p) : money(round(p + net))}`, plc ? 'Dr nostro / Cr placements, interest receivable' : 'Dr takings, interest payable / Cr nostro', 'E09'],
    ];
    return { checks, previews: [{ title: 'Interest preview', columns: ['Item', 'Value', 'How'], rows: interest }, { title: 'Cash flows and postings preview', columns: ['Date', 'Cash flow', 'Amount', 'Posting', 'How'], rows: flows }] };
  },
};

/* ---------- seeds ---------- */
const FI = 'Financial Institution';
const S = (id, status, o, more) => {
  const c = o.type === 'MM_CALL';
  const nib = NIB.includes(o.type);
  const v = fillPolicy(mmDef, {
    ...mmDef.blank(), from: '2026-01-05', signs: nib ? ['Treasury', 'Advisory Board'] : ['Treasury', 'Finance'], regime: nib ? 'Full non-interest' : 'Conventional', rateType: RATES[o.type][0], currencies: ['NGN'], capital: 'None', changeAfter: 'New confirmation',
    ...(c ? { notice: '2', minTenor: '', maxTenor: '', maturityEntry: '', instruction: '', rollover: [], atMaturity: '', rolloverRate: '' } : {}), ...(o.type === 'MM_SECURED' ? { cover: 'Principal' } : {}), breakCost: '', ...o,
  });
  return seeded(id, status, v, { signs: v.signs, ...more });
};
const seed = () => [
  S('PRD-000201', 'Active', { code: 'MM_PLC_FIXED_INTERBANK', name: 'Interbank Fixed Placement', type: 'MM_TERM', direction: 'Placement', cpTypes: [FI] }, { version: 2 }),
  S('PRD-000202', 'Active', { code: 'MM_TKG_FIXED_CORP', name: 'Corporate Fixed Taking', type: 'MM_TERM', direction: 'Taking', cpTypes: ['Corporate', 'SME'], whtApplies: true, wht: 'WHT_INT_10' }),
  S('PRD-000203', 'Active', { code: 'MM_PLC_FLOAT_USD', name: 'USD Floating Placement', type: 'MM_TERM', direction: 'Placement', cpTypes: [FI], currencies: ['USD'], rateType: 'Floating', index: 'SOFR_3M', spread: '0.75', dayCount: 'ACT/360' }),
  S('PRD-000204', 'Active', { code: 'MM_CALL_IB_NGN', name: 'Interbank Call Placement', type: 'MM_CALL', direction: 'Placement', cpTypes: [FI], currencies: ['NGN', 'USD'] }),
  S('PRD-000205', 'Pending approval', { code: 'MM_MUD_INV_NGN', name: 'Mudarabah Investment', type: 'MM_MUDARABAH', direction: 'Taking', cpTypes: ['Corporate', 'Individual'], pool: 'POOL_GENERAL', share: '70', indicative: '14.00' }),
  S('PRD-000207', 'Active', { code: 'MM_PLC_SECURED_INST', name: 'Institutional Secured Placement', type: 'MM_SECURED', direction: 'Placement', cpTypes: [FI] }),
  S('PRD-000208', 'Active', { code: 'MM_TKG_SECURED_INST', name: 'Institutional Secured Taking', type: 'MM_SECURED', direction: 'Taking', cpTypes: [FI] }),
  S('PRD-000209', 'Active', { code: 'MM_PLC_CBN_SDF', name: 'CBN Standing Deposit Facility', type: 'MM_TERM', direction: 'Placement', cpTypes: ['Central Bank'] }),
  S('PRD-000210', 'Active', { code: 'MM_LND_TERM_CORP', name: 'Corporate Term Lending', type: 'MM_TERM', direction: 'Placement', cpTypes: ['Corporate'] }),
  S('PRD-000211', 'Active', { code: 'MM_LND_SECURED', name: 'Secured Lending', type: 'MM_SECURED', direction: 'Placement', cpTypes: ['Corporate', 'SME'] }),
  S('PRD-000212', 'Active', { code: 'MM_CALL_DEP', name: 'Call Deposit', type: 'MM_CALL', direction: 'Taking', cpTypes: ['Corporate', 'SME', 'Individual'], currencies: ['NGN', 'USD', 'GBP', 'EUR'] }),
  S('PRD-000213', 'Draft', { code: 'MM_PLC_FIXED_SME', name: 'SME Fixed Placement', type: 'MM_TERM', direction: 'Placement', cpTypes: ['SME'], from: '2026-12-15' }),
];
export const mmStore = createProductStore({ seed, newId: (_v, all) => nextId('PRD-', 6, all.filter((r) => r.id.startsWith('PRD-0002')), 201), def: () => mmDef });
mmDef.store = mmStore;
