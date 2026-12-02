// Configuration › Products › Money Market Placement
import { Landmark } from 'lucide-react';
import { addDays, daysBetween, rollDate, tenorDays } from '../dealMath.js';
import { cptySsis } from '../../config/dealFamilies.js';
import { CODE_RE, PRODUCTS_BASE, createProductStore, f, fillPolicy, isBlank, money, nextId, num, refStatus, round, seeded, show, today } from './core.js';
import { ACCRUAL_FREQ, AMENDABLE_FIELDS, AMOUNT_COLUMNS, APPROVAL_RULE, BACKDATED, BLOCK_OR, BOOKS, BUSINESS_DAYS, CASHFLOW_TEMPLATES, CHANGE_AFTER, CP_TYPES, CUSTOMER_TYPES, DAY_COUNTS, EVENT_COLUMNS, IFRS9, INDICES, LK_CCY, LK_CFT, LK_INDEX, LK_PC, LK_POOL, LK_SIGN, LK_TEMPLATE, LK_WHT, POSTING_RULES, REGIMES, ROUNDING, TEMPLATES, WHT_CODES, calendarOf, cashflowTemplate, cpShort, cpTypeOf, currencyError, eventRows, postingError, template, timeError, wholeError } from './refs.js';
import { agreementForDeal, agreementStore, LK_AGREEMENT } from './collateral.js';
import { cpId, workday } from './fx.js';

export const MM_TYPES = { MM_TERM: 'Term', MM_CALL: 'Call', MM_SECURED: 'Secured', MM_MUDARABAH: 'Mudarabah', MM_WAKALAH: 'Wakalah', MM_CMURABAHA: 'Commodity murabaha' };
const RATES = { MM_TERM: ['Fixed', 'Floating'], MM_CALL: ['Fixed (changeable)'], MM_SECURED: ['Fixed', 'Floating'], MM_MUDARABAH: ['Declared after period'], MM_WAKALAH: ['Expected return'], MM_CMURABAHA: ['Mark-up at start'] };
const NIB = ['MM_MUDARABAH', 'MM_WAKALAH', 'MM_CMURABAHA'];
export const isNib = (v) => NIB.includes(v.type);
const call = (v) => v.type === 'MM_CALL';
const floating = (v) => v.rateType === 'Floating';
export const MM_TENORS = ['1 day', '7 days', '14 days', '30 days', '60 days', '90 days', '180 days', '365 days'];
const BREAK = { Placement: ['Replacement cost', 'Fixed fee', 'None'], Taking: ['Reduced rate', 'Fixed penalty rate', 'No interest'] };
const EVENTS = (v) => [['E01', 'Deal booked'], ['E02', 'Start'], ['E04', call(v) ? 'Amount or rate changed' : 'Rolled over'], ['E07', 'Accrued'], ['E09', 'Matured'], ['E12', 'Liquidated early']];
const callNa = (v) => (call(v) ? 'n/a: call deal' : null);
const floatNa = (v) => (floating(v) ? null : 'n/a: not floating');

export const mmDef = {
  key: 'mm',
  base: `${PRODUCTS_BASE}/money-market-placement`,
  title: 'Money Market Placement',
  one: 'Money market product',
  icon: Landmark,
  flow: 'summary',
  retire: 'Retire',
  policyNew: ['minTenor', 'maxTenor', 'maturityEntry', 'startRule', 'forwardStart', 'bdc', 'calendar', 'payOptions', 'defaultPay', 'payDateRule', 'cutoff', 'backdated', 'approval', 'instruction', 'books', 'ifrs9', 'accrual', 'income', 'pc', 'rollover', 'atMaturity', 'rolloverRate', 'liqBy', 'breakCost'],
  policy: {
    minTenor: '1 day',
    maxTenor: '365 days',
    maturityEntry: 'Tenor or date',
    startRule: 'Same day (T+0)',
    forwardStart: 'Not allowed',
    bdc: 'Modified Following',
    calendar: 'Deal currency',
    payOptions: ['At maturity', 'Monthly', 'Quarterly'],
    defaultPay: 'At maturity',
    payDateRule: 'Same day of month',
    resetFreq: 'Quarterly',
    fixLag: '2',
    cutoff: '16:00',
    backdated: 'Within policy window',
    approval: 'Above threshold',
    instruction: 'Required at booking',
    books: ['IFRS', 'Regulatory'],
    ifrs9: 'Amortised cost',
    accrual: 'Daily',
    income: 'Effective interest',
    pc: 'PC_TREASURY',
    rollover: ['Principal only', 'Principal + interest'],
    atMaturity: 'Repay',
    rolloverRate: 'Dealer enters rate',
    liqBy: 'Either party',
    breakCost: (v) => (v.direction === 'Taking' ? 'Reduced rate' : 'Replacement cost'),
    agreement: 'COL-AGR-000402',
    pledge: 'Pledged custody',
    release: 'On full repayment',
  },
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Product',
          fields: [
            f.text('code', 'Product Code', { req: true, info: 'Capitals, digits and underscores (MMC-001)' }),
            f.text('name', 'Product Name', { req: true }),
            f.sel('type', 'Product Type', Object.keys(MM_TYPES).map((value) => ({ value, label: value })), { req: true }),
            f.radio('direction', 'Direction', ['Placement', 'Taking'], { req: true }),
            f.sel('regime', 'Banking Regime', REGIMES, { req: true, info: 'Must suit the product type (MMC-002)' }),
            f.multi('cpTypes', 'Counterparty Types', CP_TYPES, { req: true }),
            f.looks('currencies', 'Currencies', LK_CCY, { req: true, info: 'Only currencies with an active holiday calendar (MMC-003)' }),
            f.date('from', 'Effective From', { req: true }),
            f.date('to', 'Effective To'),
            f.looks('signs', 'Required Sign-offs', LK_SIGN, { req: true, info: 'Non-interest products add the Advisory Board' }),
            f.area('description', 'Description'),
          ],
        },
      ],
    },
    {
      id: 'interest',
      label: 'Interest and Pricing',
      sections: [
        {
          title: 'Interest',
          fields: [
            f.sel('rateType', 'Rate Type', (v) => RATES[v.type], { req: true }),
            f.sel('dayCount', 'Day Count', DAY_COUNTS, { req: true }),
            f.look('index', 'Reference Index', LK_INDEX, { req: floating, na: floatNa, info: 'MMC-012' }),
            f.num('spread', 'Spread (%)', { req: floating, na: floatNa, info: 'MMC-012' }),
            f.sel('method', 'Interest Method', ['Simple', 'Compound'], { req: true }),
            f.sel('rounding', 'Interest Rounding', ROUNDING, { req: true }),
            f.look('pool', 'Profit Pool', LK_POOL, { when: (v) => ['MM_MUDARABAH', 'MM_WAKALAH'].includes(v.type), info: 'MMC-005' }),
            f.num('share', 'Investor Profit Share (%)', { when: (v) => v.type === 'MM_MUDARABAH', info: 'MMC-005' }),
            f.num('indicative', 'Indicative Profit Rate (%)', { when: (v) => ['MM_MUDARABAH', 'MM_WAKALAH'].includes(v.type), info: 'MMC-005' }),
            f.sel('markup', 'Mark-up Basis', ['Cost plus fixed mark-up', 'Cost plus benchmark'], { when: (v) => v.type === 'MM_CMURABAHA', info: 'MMC-005' }),
          ],
        },
        {
          title: 'Rate Bands',
          fields: [
            f.rows(
              'bands',
              'Rate Bands per Currency',
              [
                { type: 'sel', key: 'ccy', label: 'Currency', options: (v) => v.currencies ?? [] },
                { type: 'num', key: 'min', label: 'Minimum (%)' },
                { type: 'num', key: 'max', label: 'Maximum (%)' },
                { type: 'sel', key: 'action', label: 'Action', options: BLOCK_OR },
              ],
              { req: true, min: 1, info: 'One for each currency (MMC-004)' }
            ),
          ],
        },
      ],
    },
    {
      id: 'tenor',
      label: 'Tenor and Schedule',
      sections: [
        {
          title: 'Tenor',
          fields: [
            f.sel('minTenor', 'Minimum Tenor', MM_TENORS, { na: callNa }),
            f.sel('maxTenor', 'Maximum Tenor', MM_TENORS, { na: callNa }),
            f.sel('maturityEntry', 'Maturity Entry', ['Tenor', 'Date', 'Tenor or date'], { na: callNa }),
            f.num('notice', 'Notice Period (days)', { na: (v) => (call(v) ? null : 'n/a: term deal'), info: '0 to 30 business days' }),
            f.sel('startRule', 'Start Date Rule', ['Same day (T+0)', 'Next business day (T+1)', 'T+2']),
            f.sel('forwardStart', 'Forward Start', ['Not allowed', 'Allowed']),
            f.sel('bdc', 'Business Day Convention', BUSINESS_DAYS),
            f.sel('calendar', 'Calendar', ['Deal currency', 'Deal currency and NGN']),
          ],
        },
        {
          title: 'Schedule',
          fields: [
            f.multi('payOptions', 'Payment Options', ['At maturity', 'Monthly', 'Quarterly', 'Half-yearly']),
            f.sel('defaultPay', 'Default Payment', (v) => (isBlank(v.payOptions) ? ['At maturity', 'Monthly', 'Quarterly', 'Half-yearly'] : v.payOptions)),
            f.sel('capital', 'Capitalisation', ['None', 'At each payment date']),
            f.sel('payDateRule', 'Payment Date Rule', ['Same day of month', 'End of month']),
            f.sel('resetFreq', 'Rate Reset Frequency', ['Monthly', 'Quarterly', 'Half-yearly'], { na: floatNa }),
            f.num('fixLag', 'Fixing Lag (days)', { na: floatNa, info: '0 to 10 days' }),
          ],
        },
      ],
    },
    {
      id: 'trading',
      label: 'Trading Rules',
      sections: [
        {
          title: 'Trading Rules',
          fields: [
            f.time('cutoff', 'Deal Cut-off Time'),
            f.sel('backdated', 'Back-dated Booking', BACKDATED, { info: 'Whether a deal can have a past start date, up to the bank policy window. (MMD-009)' }),
            f.sel('approval', 'Approval Rule', APPROVAL_RULE),
            f.sel('instruction', 'Maturity Instruction', ['Required at booking', 'Before maturity'], { na: callNa }),
          ],
        },
        { title: 'Amount Rules', fields: [f.rows('amounts', 'Amount Rules per Currency', AMOUNT_COLUMNS([]).map((c) => (c.key === 'ccy' ? { ...c, options: (v) => v.currencies ?? [] } : c)), { info: 'MMD-003' })] },
      ],
    },
    {
      id: 'accounting',
      label: 'Accounting and Tax',
      sections: [
        {
          title: 'Accounting',
          fields: [
            f.look('actTemplate', 'Accounting Template', LK_TEMPLATE('mm'), { info: 'Must match the type and direction' }),
            f.multi('books', 'Accounting Books', BOOKS),
            f.sel('ifrs9', 'IFRS 9 Classification', IFRS9),
            f.sel('accrual', 'Accrual Frequency', ACCRUAL_FREQ),
            f.sel('income', 'Income Recognition', ['Effective interest', 'Straight line']),
            f.look('cft', 'Cash Flow Template', LK_CFT('mm'), { info: 'Which template the cash flow engine uses (MMC-011)' }),
            f.look('pc', 'Profit Centre', LK_PC),
          ],
        },
        {
          title: 'Tax',
          fields: [
            f.tick('whtApplies', 'WHT Applies'),
            f.look('wht', 'WHT Code', LK_WHT, { na: (v) => (v.whtApplies ? null : 'n/a: WHT does not apply') }),
            f.tick('whtExempt', 'Exemption by Counterparty', { na: (v) => (v.whtApplies ? null : 'n/a: WHT does not apply') }),
          ],
        },
        { title: 'Posting Rules', fields: [f.rows('events', 'Event to Posting Rule Mapping', EVENT_COLUMNS, { fixed: true, info: 'MMC-007' })] },
      ],
    },
    {
      id: 'lifecycle',
      label: 'Lifecycle',
      sections: [
        {
          title: 'Lifecycle',
          fields: [
            f.multi('rollover', 'Rollover Options', ['Principal only', 'Principal + interest'], { na: (v) => (call(v) ? 'n/a: call deal' : v.type === 'MM_CMURABAHA' ? 'n/a: cannot roll' : null) }),
            f.sel('atMaturity', 'Default at Maturity', ['Repay', 'Roll principal', 'Roll principal and interest'], { na: callNa }),
            f.sel('rolloverRate', 'Rollover Rate', ['Dealer enters rate', 'Market rate on the day'], { na: (v) => (call(v) ? 'n/a: call deal' : v.type === 'MM_CMURABAHA' ? 'n/a: cannot roll' : null) }),
            f.sel('liqBy', 'Liquidation By', ['Either party', 'The bank', 'The counterparty']),
            f.sel('breakCost', 'Break Cost Method', (v) => BREAK[v.direction], { info: 'Reduced rate: the contract rate less 5.00%' }),
            f.num('minLiq', 'Minimum Liquidation'),
            f.multi('amendable', 'Amendable Fields', AMENDABLE_FIELDS),
            f.sel('changeAfter', 'Change After Confirm', CHANGE_AFTER),
          ],
        },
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
            f.look('agreement', 'Standard Agreement', LK_AGREEMENT('Standard'), { when: (v) => v.type === 'MM_SECURED', info: 'Used for customer deals. Bank counterparties use their own agreement with a signed NMRA or GMRA. (MMC-013)' }),
            f.sel('cover', 'Cover Basis', ['Principal', 'Principal and interest'], { when: (v) => v.type === 'MM_SECURED' }),
            f.sel('pledge', 'Pledge Held In', ['Pledged custody', 'Bank custody account'], { when: (v) => v.type === 'MM_SECURED' }),
            f.sel('release', 'Release at Maturity', ['On full repayment', 'On maturity date'], { when: (v) => v.type === 'MM_SECURED' }),
            f.ro('agHaircut', 'Eligibility and Haircut', (v) => agreementText(v.agreement, 'schedule'), { when: (v) => v.type === 'MM_SECURED' }),
            f.ro('agMargin', 'Margin', (v) => agreementText(v.agreement, 'margin'), { when: (v) => v.type === 'MM_SECURED' }),
          ],
        },
      ],
    },
  ],
  blank: () => fillPolicy(mmDef, { code: '', name: '', type: 'MM_TERM', direction: 'Placement', regime: 'Conventional', cpTypes: [], currencies: [], from: today(), to: '', signs: [], description: '', rateType: 'Fixed', dayCount: 'ACT/365 Fixed', index: '', spread: '', method: 'Simple', rounding: ROUNDING[0], pool: '', share: '', indicative: '', markup: '', bands: [{ ccy: '', min: '', max: '', action: 'Block' }], minTenor: '', maxTenor: '', maturityEntry: '', notice: '', startRule: '', forwardStart: '', bdc: '', calendar: '', payOptions: [], defaultPay: '', capital: '', payDateRule: '', resetFreq: '', fixLag: '', cutoff: '', backdated: '', approval: '', instruction: '', amounts: [], actTemplate: '', books: [], ifrs9: '', accrual: '', income: '', cft: '', pc: '', whtApplies: false, wht: '', whtExempt: false, events: eventRows(EVENTS({ type: 'MM_TERM' })), rollover: [], atMaturity: '', rolloverRate: '', liqBy: '', breakCost: '', minLiq: '', amendable: [], changeAfter: '', agreement: '', cover: '', pledge: '', release: '' }, mmDef.policyNew),
  sample: () => ({ code: 'MM_PLC_FIXED_CORP', name: 'Corporate Fixed Placement', cpTypes: ['Corporate'], currencies: ['NGN'], signs: ['Treasury'], description: 'Fixed placements with corporates', bands: [{ ccy: 'NGN', min: '10', max: '30', action: 'Block' }], amounts: [{ ccy: 'NGN', min: '1000000', max: '20000000000', senior: '5000000000' }], actTemplate: 'ACT_MM_PLC_01', cft: 'CFT_MM_TERM', minLiq: '1000000', capital: 'None', amendable: ['Maturity instruction', 'Deal notes'], changeAfter: 'New confirmation' }),
  onChange(key, val, v) {
    const p = {};
    if (key === 'type') {
      const next = { ...v, type: val };
      p.rateType = RATES[val].includes(v.rateType) ? v.rateType : RATES[val][0];
      p.events = eventRows(EVENTS(next), v.events);
      if (NIB.includes(val) && v.regime === 'Conventional') p.regime = 'Full non-interest';
      if (!NIB.includes(val) && v.regime !== 'Conventional') p.regime = 'Conventional';
      p.signs = NIB.includes(val) ? [...new Set([...(v.signs ?? []), 'Advisory Board'])] : (v.signs ?? []).filter((x) => x !== 'Advisory Board');
      if (p.rateType !== 'Floating') Object.assign(p, { index: '', spread: '', resetFreq: '', fixLag: '' });
      if (val === 'MM_CALL') Object.assign(p, { minTenor: '', maxTenor: '', notice: v.notice || '2' });
      else Object.assign(p, { notice: '', minTenor: v.minTenor || '1 day', maxTenor: v.maxTenor || '365 days' });
      if (val === 'MM_SECURED') Object.assign(p, { cover: v.cover || 'Principal' });
      const c = cashflowTemplate(v.cft);
      if (c && (c.fits === 'call') !== (val === 'MM_CALL')) p.cft = '';
    }
    if (key === 'direction') {
      p.breakCost = val === 'Taking' ? 'Reduced rate' : 'Replacement cost';
      if (template(v.actTemplate)?.fits !== val) p.actTemplate = '';
    }
    if (key === 'rateType' && val !== 'Floating') Object.assign(p, { index: '', spread: '' });
    if (key === 'whtApplies' && !val) Object.assign(p, { wht: '', whtExempt: false });
    return p;
  },
  validate(v, rec) {
    const e = {};
    if (v.code && !CODE_RE.test(v.code)) e.code = 'Use capital letters, digits and underscores only';
    else if (v.code && mmStore.getAll().some((r) => r.id !== rec?.id && r.v.code === v.code)) e.code = 'Product code already exists (MMC-001)';
    if (isNib(v) !== (v.regime !== 'Conventional')) e.regime = 'Product type does not suit this banking regime (MMC-002)';
    e.currencies = currencyError(v.currencies)?.concat(' (MMC-003)');
    if (v.to && v.from && v.to <= v.from) e.to = 'Effective To must be after Effective From';
    if (!RATES[v.type].includes(v.rateType)) e.rateType = 'Choose a rate type of this product type';
    if (floating(v) && (!v.index || isBlank(v.spread))) e[v.index ? 'spread' : 'index'] = 'Floating rate needs an index and spread (MMC-012)';
    else if (floating(v) && refStatus(INDICES, v.index) !== 'Active') e.index = 'Reference index is not active';
    if (['MM_MUDARABAH', 'MM_WAKALAH'].includes(v.type)) {
      if (!v.pool) e.pool = 'Non-interest settings are required for this type (MMC-005)';
      if (isBlank(v.indicative)) e.indicative = 'Enter the indicative rate (MMC-005)';
    }
    if (v.type === 'MM_MUDARABAH' && (num(v.share) == null || num(v.share) <= 0 || num(v.share) > 100)) e.share = 'Investor share between 0 and 100% (MMC-005)';
    if (v.type === 'MM_CMURABAHA' && !v.markup) e.markup = 'Choose the mark-up basis (MMC-005)';
    const bands = v.bands ?? [];
    if ((v.currencies ?? []).some((c) => bands.filter((b) => b.ccy === c && !isBlank(b.min) && !isBlank(b.max)).length !== 1) || bands.some((b) => !b.ccy)) e.bands = 'Add a rate band for each currency (MMC-004)';
    if (!call(v) && v.minTenor && v.maxTenor && tenorDays(v.maxTenor) < tenorDays(v.minTenor)) e.maxTenor = 'Must not be shorter than the minimum tenor';
    if (call(v)) e.notice = wholeError(v.notice, 0, 30, 'Notice 0 to 30 business days');
    if (floating(v)) e.fixLag = wholeError(v.fixLag, 0, 10, 'Fixing lag 0 to 10 days');
    if (v.defaultPay && !isBlank(v.payOptions) && !v.payOptions.includes(v.defaultPay)) e.defaultPay = 'Choose one of the payment options';
    e.cutoff = timeError(v.cutoff);
    const t = template(v.actTemplate);
    if (t && t.status !== 'Active') e.actTemplate = 'Accounting template is inactive';
    else if (t && t.fits !== v.direction) e.actTemplate = 'Accounting template does not match the type and direction';
    const c = cashflowTemplate(v.cft);
    if (c && (c.status !== 'Active' || (c.fits === 'call') !== call(v))) e.cft = 'Cash flow template inactive or not matching type and direction (MMC-011)';
    e.events = postingError(v.events, 'MMC-007');
    if (v.whtApplies && v.wht && refStatus(WHT_CODES, v.wht) !== 'Active') e.wht = 'WHT code is not active';
    if (v.type === 'MM_SECURED' && v.agreement && agreementStore.get(v.agreement)?.status !== 'Active') e.agreement = 'Collateral agreement is inactive in Collateral Management (MMC-013)';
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
      { header: 'Regime', get: (r) => r.v.regime },
      { header: 'Currencies', get: (r) => r.v.currencies.join(', ') },
      { header: 'Version', get: (r) => `v${r.version}` },
    ],
    filters: [
      { key: 'type', label: 'Type', get: (r) => r.v.type },
      { key: 'direction', label: 'Direction', get: (r) => r.v.direction },
      { key: 'regime', label: 'Regime', get: (r) => r.v.regime },
    ],
  },
  hero: (r) => ({ tag: r.v.code, title: r.v.name, subtitle: `${MM_TYPES[r.v.type]} · ${r.v.direction} · ${r.v.regime}` }),
  facts: (r, deals) => [['Currencies', r.v.currencies.join(', ')], ['Effective from', r.v.from, 'date'], ['Version', `v${r.version} · ${deals} ${deals === 1 ? 'deal' : 'deals'}`], ['Last updated', r.updatedAt, 'date']],
  retireMsg: (r) => `${r.v.code} will no longer be available in deal capture. Live deals run to maturity.`,
  signs: (v) => (isNib(v) ? [...new Set([...(v.signs ?? []), 'Advisory Board'])] : (v.signs ?? [])),
  engine: (v) => v.type,
  refs: (v) => [
    ...v.currencies.flatMap((c) => [{ name: `Currency ${c}`, status: 'Active' }, { name: `${c} calendar`, status: calendarOf(c) ? 'Active' : 'Missing' }]),
    ...(v.index ? [{ name: `Reference index ${v.index}`, status: refStatus(INDICES, v.index) }] : []),
    ...(v.actTemplate ? [{ name: `Accounting template ${v.actTemplate}`, status: refStatus(TEMPLATES, v.actTemplate) }] : []),
    ...(v.cft ? [{ name: `Cash flow template ${v.cft}`, status: refStatus(CASHFLOW_TEMPLATES, v.cft) }] : []),
    ...(v.wht ? [{ name: `WHT code ${v.wht}`, status: refStatus(WHT_CODES, v.wht) }] : []),
    ...(v.type === 'MM_SECURED' && v.agreement ? [{ name: `Collateral agreement ${v.agreement}`, status: agreementStore.get(v.agreement)?.status ?? 'Missing' }] : []),
    ...v.events.filter((x) => x.rule).map((x) => ({ name: `Posting rule ${x.rule} (${x.event})`, status: refStatus(POSTING_RULES, x.rule) })),
  ],
  submitCode: 'MMC-008',
  task: { subject: 'Money market product', from: 'Product Manager' },
};
const agreementText = (id, what) => {
  const a = agreementStore.get(id);
  if (!a) return 'From the agreement';
  return what === 'schedule' ? a.v.schedule || 'HCS-000101 (bank policy)' : `${a.v.marginMethod || 'Haircut (% of market value)'} · threshold ${a.v.threshold || '2.00'}%`;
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
    const band = v.bands.find((b) => b.ccy === v.currencies[0]);
    const mid = v.type === 'MM_CMURABAHA' || band == null ? 18.5 : Math.min(Math.max(v.direction === 'Taking' ? 15 : 18.5, num(band.min) ?? 0), num(band.max) ?? 99);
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
      c('Dates', ok, ok ? 'The tenor is in range' : 'The tenor is outside the product’s range', 'MMD-002', 'Use a tenor inside the range, or change Minimum and Maximum Tenor on Tenor and Schedule.');
    }
    const rule = v.amounts.find((a) => a.ccy === d.ccy);
    const amtOk = p > 0 && (!rule || ((isBlank(rule.min) || p >= num(rule.min)) && (isBlank(rule.max) || p <= num(rule.max))));
    c('Amount', amtOk, amtOk ? 'The principal is inside the product’s limits' : `Amount outside the product’s limits for ${d.ccy}`, 'MMD-003', 'Use an amount inside the limits, or change Amount Rules per Currency on Trading Rules.');
    if (rule && !isBlank(rule.senior)) c('Amount', p <= num(rule.senior), p <= num(rule.senior) ? 'Below the senior approval amount' : 'Above the senior approval amount', null, 'Nothing to fix: a real deal this size goes to a senior approver.', true);
    const band = v.bands.find((b) => b.ccy === d.ccy);
    const inBand = band && rate >= num(band.min) && rate <= num(band.max);
    c('Pricing', inBand, inBand ? 'The rate is inside the band' : band ? `Rate outside the band ${band.min}% to ${band.max}%${band.action === 'Approver sign-off' ? ': approver sign-off' : ''}` : `No rate band for ${d.ccy}`, 'MMD-005', 'Use a rate inside the band, or widen the band for this currency.', band?.action === 'Approver sign-off');
    if (floating(v)) c('Pricing', refStatus(INDICES, v.index) === 'Active', `Reference index ${v.index}`, 'MMC-012', 'Pick an active reference index.');
    if (v.pool) c('Pricing', true, `Profit pool ${v.pool}`, 'MMC-005');
    if (declared(v)) c('Pricing', false, 'The profit rate is indicative: it is declared after the period', 'MMD-018', 'Nothing to fix: the rate is declared after the period.', true);
    const ssi = cptySsis(d.cpty, d.ccy).length > 0;
    c('Counterparty', ssi, ssi ? 'The counterparty has an SSI' : 'No SSI for the counterparty', 'MMD-007', 'Add an SSI for this counterparty and currency in Configuration › Settlement › SSI.');
    if (v.type === 'MM_SECURED') {
      const a = agreementForDeal(d.cpty, v.agreement);
      const std = CUSTOMER_TYPES.includes(type);
      c('Collateral', a.ok, a.ok ? `${a.id}: ${std ? 'the standard agreement' : 'the bank’s own signed agreement'}` : a.why, std ? 'MMC-013' : 'MMD-023', 'Set up or activate the agreement, with its signed contract, in Collateral Management.');
    }
    const t = template(v.actTemplate);
    const ct = cashflowTemplate(v.cft);
    const tOk = (!t || t.status === 'Active') && (!ct || ct.status === 'Active');
    c('Accounting', tOk, tOk ? 'Accounting and cash flow templates are active' : 'A template is inactive', 'MMC-011', 'Pick an active template.');
    const bad = postingError(v.events, 'MMC-007');
    c('Accounting', !bad, bad ? 'A posting rule is inactive' : 'Posting rules are active', 'MMC-007', 'Activate those posting rules.');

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
      [show({ type: 'date', key: 'x' }, {}, d.start), 'Principal', `${pay} ${d.ccy} ${money(p)}`, `${plc ? 'Dr placements / Cr nostro' : 'Dr nostro / Cr takings'}`, `E02, template ${v.actTemplate || 'standard'}`],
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
    ...mmDef.blank(), from: '2026-01-05', signs: nib ? ['Treasury', 'Advisory Board'] : ['Treasury', 'Finance'], regime: nib ? 'Full non-interest' : 'Conventional', rateType: RATES[o.type][0], currencies: ['NGN'], bands: [{ ccy: 'NGN', min: '5', max: '35', action: 'Block' }],
    amounts: [{ ccy: 'NGN', min: '1000000', max: '50000000000', senior: '10000000000' }], actTemplate: nib ? 'ACT_MM_NIB_01' : c ? (o.direction === 'Taking' ? 'ACT_MM_CALL_TKG' : 'ACT_MM_CALL_PLC') : o.direction === 'Taking' ? 'ACT_MM_TKG_01' : 'ACT_MM_PLC_01', cft: c ? 'CFT_MM_CALL' : 'CFT_MM_TERM', events: eventRows(EVENTS(o)), minLiq: '1000000', capital: 'None', amendable: ['Maturity instruction', 'Deal notes'], changeAfter: 'New confirmation',
    ...(c ? { notice: '2', minTenor: '', maxTenor: '', maturityEntry: '', instruction: '', rollover: [], atMaturity: '', rolloverRate: '' } : {}), ...(o.type === 'MM_SECURED' ? { cover: 'Principal' } : {}), breakCost: '', ...o,
  });
  return seeded(id, status, v, { signs: v.signs, ...more });
};
const seed = () => [
  S('PRD-000201', 'Active', { code: 'MM_PLC_FIXED_INTERBANK', name: 'Interbank Fixed Placement', type: 'MM_TERM', direction: 'Placement', cpTypes: [FI] }, { version: 2 }),
  S('PRD-000202', 'Active', { code: 'MM_TKG_FIXED_CORP', name: 'Corporate Fixed Taking', type: 'MM_TERM', direction: 'Taking', cpTypes: ['Corporate', 'SME'], whtApplies: true, wht: 'WHT_INT_10' }),
  S('PRD-000203', 'Active', { code: 'MM_PLC_FLOAT_USD', name: 'USD Floating Placement', type: 'MM_TERM', direction: 'Placement', cpTypes: [FI], currencies: ['USD'], rateType: 'Floating', index: 'SOFR_3M', spread: '0.75', dayCount: 'ACT/360', bands: [{ ccy: 'USD', min: '1', max: '10', action: 'Approver sign-off' }], amounts: [{ ccy: 'USD', min: '100000', max: '50000000', senior: '20000000' }] }),
  S('PRD-000204', 'Active', { code: 'MM_CALL_IB_NGN', name: 'Interbank Call Placement', type: 'MM_CALL', direction: 'Placement', cpTypes: [FI], currencies: ['NGN', 'USD'], bands: [{ ccy: 'NGN', min: '5', max: '35', action: 'Block' }, { ccy: 'USD', min: '1', max: '25', action: 'Block' }] }),
  S('PRD-000205', 'Pending approval', { code: 'MM_MUD_INV_NGN', name: 'Mudarabah Investment', type: 'MM_MUDARABAH', direction: 'Taking', cpTypes: ['Corporate', 'Individual'], pool: 'POOL_GENERAL', share: '70', indicative: '14.00' }),
  S('PRD-000207', 'Active', { code: 'MM_PLC_SECURED_INST', name: 'Institutional Secured Placement', type: 'MM_SECURED', direction: 'Placement', cpTypes: [FI] }),
  S('PRD-000208', 'Active', { code: 'MM_TKG_SECURED_INST', name: 'Institutional Secured Taking', type: 'MM_SECURED', direction: 'Taking', cpTypes: [FI] }),
  S('PRD-000209', 'Active', { code: 'MM_PLC_CBN_SDF', name: 'CBN Standing Deposit Facility', type: 'MM_TERM', direction: 'Placement', cpTypes: ['Central Bank'] }),
  S('PRD-000210', 'Active', { code: 'MM_LND_TERM_CORP', name: 'Corporate Term Lending', type: 'MM_TERM', direction: 'Placement', cpTypes: ['Corporate'] }),
  S('PRD-000211', 'Active', { code: 'MM_LND_SECURED', name: 'Secured Lending', type: 'MM_SECURED', direction: 'Placement', cpTypes: ['Corporate', 'SME'] }),
  S('PRD-000212', 'Active', { code: 'MM_CALL_DEP', name: 'Call Deposit', type: 'MM_CALL', direction: 'Taking', cpTypes: ['Corporate', 'SME', 'Individual'], currencies: ['NGN', 'USD', 'GBP', 'EUR'], bands: ['NGN', 'USD', 'GBP', 'EUR'].map((ccy) => ({ ccy, min: ccy === 'NGN' ? '2' : '0.5', max: ccy === 'NGN' ? '25' : '15', action: 'Block' })) }),
  S('PRD-000213', 'Draft', { code: 'MM_PLC_FIXED_SME', name: 'SME Fixed Placement', type: 'MM_TERM', direction: 'Placement', cpTypes: ['SME'], from: '2026-12-15' }),
];
export const mmStore = createProductStore({ seed, newId: (_v, all) => nextId('PRD-', 6, all.filter((r) => r.id.startsWith('PRD-0002')), 201), def: () => mmDef });
mmDef.store = mmStore;
