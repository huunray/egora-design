// Configuration › Products › Repo and Reverse Repo
import { Repeat } from 'lucide-react';
import { addDays, daysBetween, rollDate, tenorDays } from '../dealMath.js';
import { SECURITIES, cptySsis, findSecurity, freeHolding } from './deal-refs.js';
import { CODE_RE, PRODUCTS_BASE, createProductStore, f, fillPolicy, isBlank, money, nextId, num, refStatus, round, seeded, show, today } from './core.js';
import { ACCRUAL_FREQ, AMENDABLE_FIELDS, BLOCK_OR, BOOKS, BUSINESS_DAYS, CASHFLOW_TEMPLATES, CHANGE_AFTER, CP_TYPES, CUSTOMER_TYPES, DAY_COUNTS, EVENT_COLUMNS, IFRS9, INDICES, LK_CCY, LK_CFT, LK_INDEX, LK_PC, LK_SIGN, LK_TEMPLATE, LK_WHT, METHOD_INFO_SEC, POSTING_RULES, PRICE_SOURCES, REGIMES, ROUNDING, TEMPLATES, WHT_CODES, calendarOf, cashflowTemplate, cpByShort, cpShort, cpTypeOf, currencyError, eventRows, postingError, secMethods, template, wholeError } from './refs.js';
import { agreementForDeal, agreementStore, haircutFor, haircutStore, LK_AGREEMENT } from './collateral.js';
import { workday } from './fx.js';

export const REPO_TENORS = ['1 day', '7 days', '14 days', '30 days', '60 days', '90 days', '180 days', '365 days'];
const bsb = (v) => v.type === 'REPO_BSB';
const open = (v) => v.maturity === 'Open';
const floating = (v) => v.rateType === 'Floating';
const classicNa = (v) => (bsb(v) ? 'n/a: buy/sell-back' : null);
const floatNa = (v) => (floating(v) ? null : 'n/a: not floating');
const EVENTS = (v) => [['E01', 'Deal booked'], ['E02', 'Start leg settled'], ['E04', bsb(v) ? 'Forward price accrued' : 'Rolled or substituted'], ['E07', 'Accrued'], ['E09', 'End leg settled'], ['E12', 'Terminated early']];
const ag = (v) => agreementStore.get(v.agreement || 'COL-AGR-000402')?.v;

export const repoDef = {
  key: 'repo',
  base: `${PRODUCTS_BASE}/repo`,
  title: 'Repo and Reverse Repo',
  one: 'Repo product',
  icon: Repeat,
  flow: 'summary',
  retire: 'Retire',
  policyNew: ['rateType', 'dayCount', 'rounding', 'agreement', 'heldIn', 'allocation', 'minTenor', 'maxTenor', 'startRule', 'bdc', 'calendar', 'interestPay', 'method', 'cashSsi', 'secAccount', 'payMsg', 'secMsg', 'holiday', 'confirm', 'matching', 'chase', 'unconfirmed', 'books', 'ifrs9', 'accrual', 'pc', 'rollover', 'atMaturity', 'subApproval', 'termBy', 'breakCost'],
  policy: {
    rateType: 'Fixed',
    dayCount: 'ACT/365 Fixed',
    rounding: ROUNDING[0],
    agreement: 'COL-AGR-000402',
    heldIn: 'Bank custody account',
    allocation: 'Lowest haircut first',
    minTenor: '1 day',
    maxTenor: '365 days',
    notice: '1',
    startRule: 'T+0',
    bdc: 'Modified Following',
    calendar: 'Deal currency',
    interestPay: 'At maturity',
    resetFreq: 'Daily',
    method: 'CSD',
    cashSsi: 'Counterparty default SSI',
    secAccount: 'Default custody account',
    payMsg: 'pacs.009 / MT202',
    secMsg: 'MT540 to MT543',
    holiday: 'Not allowed',
    confirm: 'MT320',
    matching: 'Auto-match',
    chase: '1 business day',
    unconfirmed: 'Override',
    books: ['IFRS', 'Regulatory'],
    ifrs9: 'Amortised cost',
    accrual: 'Daily',
    pc: 'PC_TREASURY',
    rollover: ['Cash only', 'Cash plus interest'],
    atMaturity: 'Repurchase',
    subApproval: 'Back office approval',
    termBy: 'Either by agreement',
    breakCost: 'Replacement cost',
  },
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Product',
          fields: [
            f.text('code', 'Product Code', { req: true, info: 'Capitals, digits and underscores (RPC-001)' }),
            f.text('name', 'Product Name', { req: true }),
            f.sel('type', 'Product Type', ['REPO_CLASSIC', 'REPO_BSB'], { req: true }),
            f.radio('direction', 'Direction', ['Repo', 'Reverse repo'], { req: true }),
            f.radio('maturity', 'Maturity', ['Term', 'Open'], { req: true, disabled: bsb, info: 'A buy/sell-back is always term' }),
            f.sel('regime', 'Banking Regime', REGIMES, { req: true, info: 'Repos only in Conventional, by bank policy (RPC-002)' }),
            f.multi('cpTypes', 'Counterparty Types', CP_TYPES, { req: true }),
            f.looks('currencies', 'Currencies', LK_CCY, { req: true, info: 'Only currencies with an active holiday calendar (RPC-003)' }),
            f.date('from', 'Effective From', { req: true }),
            f.date('to', 'Effective To'),
            f.looks('signs', 'Required Sign-offs', LK_SIGN, { req: true }),
            f.area('description', 'Description'),
          ],
        },
      ],
    },
    {
      id: 'rate',
      label: 'Rate',
      sections: [
        {
          title: 'Rate',
          fields: [
            f.sel('rateType', 'Rate Type', ['Fixed', 'Floating']),
            f.sel('dayCount', 'Day Count', DAY_COUNTS),
            f.look('index', 'Reference Index', LK_INDEX, { na: floatNa, info: 'RPC-012' }),
            f.num('spread', 'Spread (%)', { na: floatNa, info: 'RPC-012' }),
            f.sel('rounding', 'Interest Rounding', ROUNDING),
          ],
        },
        { title: 'Rate Bands', fields: [f.rows('bands', 'Rate Bands per Currency', [{ type: 'sel', key: 'ccy', label: 'Currency', options: (v) => v.currencies ?? [] }, { type: 'num', key: 'min', label: 'Minimum (%)' }, { type: 'num', key: 'max', label: 'Maximum (%)' }, { type: 'sel', key: 'action', label: 'Action', options: BLOCK_OR }], { info: 'RPC-004' })] },
      ],
    },
    {
      id: 'collateral',
      label: 'Collateral',
      sections: [
        {
          title: 'Collateral',
          fields: [
            f.look('agreement', 'Standard Agreement', LK_AGREEMENT('Standard'), { info: 'Used when the counterparty isn’t a bank. Banks use their own agreement with a signed GMRA or NMRA. (RPC-005)' }),
            f.ro('coupon', 'Coupon Treatment', (v) => (bsb(v) ? 'In forward price' : 'Manufactured payment')),
            f.sel('heldIn', 'Collateral Held In', ['Bank custody account', 'Tri-party agent', 'Counterparty account']),
            f.sel('allocation', 'Auto-allocation Order', ['Lowest haircut first', 'Shortest maturity first', 'Largest holding first']),
            f.ro('agSchedule', 'Eligibility Schedule', (v) => ag(v)?.schedule || 'HCS-000101'),
            f.ro('agPrice', 'Price Source', (v) => PRICE_SOURCES.find((p) => p.id === (ag(v)?.priceSource || 'FMDQ_LIST'))?.name),
            f.ro('agSub', 'Substitution', (v) => ag(v)?.substitution || 'With consent'),
            f.ro('agMargin', 'Margin Terms', (v) => `Threshold ${ag(v)?.threshold || '2.00'}% · minimum transfer ${ag(v)?.minTransfer || '10,000,000.00'}`),
          ],
        },
        {
          title: 'Bands',
          fields: [
            f.rows('agBands', 'Eligibility and Haircut', [{ type: 'ro', key: 'type', label: 'Instrument Type' }, { type: 'ro', key: 'life', label: 'Life (years)' }, { type: 'ro', key: 'haircut', label: 'Haircut %' }, { type: 'ro', key: 'status', label: 'Status' }], {
              readOnly: true,
              value: (v) => (haircutStore.get(ag(v)?.schedule || 'HCS-000101')?.v.bands ?? []).map((b) => ({ type: b.type, life: `${b.from} to ${b.to || 'no limit'}`, haircut: b.haircut, status: b.status })),
            }),
          ],
        },
      ],
    },
    {
      id: 'tenor',
      label: 'Tenor',
      sections: [
        {
          title: 'Tenor',
          fields: [
            f.sel('minTenor', 'Minimum Tenor', REPO_TENORS, { na: (v) => (open(v) ? 'n/a: open repo' : null) }),
            f.sel('maxTenor', 'Maximum Tenor', REPO_TENORS, { na: (v) => (open(v) ? 'n/a: open repo' : null) }),
            f.num('notice', 'Notice Period (days)', { na: (v) => (open(v) ? null : 'n/a: term repo'), info: '0 to 5 business days' }),
            f.sel('startRule', 'Start Date Rule', ['T+0', 'T+1', 'T+2']),
            f.sel('bdc', 'Business Day Convention', BUSINESS_DAYS),
            f.sel('calendar', 'Calendar', ['Deal currency', 'Deal currency and NGN']),
            f.sel('interestPay', 'Interest Payment', (v) => (open(v) ? ['At maturity', 'Monthly'] : ['At maturity'])),
            f.sel('resetFreq', 'Rate Reset Frequency', ['Daily', 'Weekly', 'Monthly'], { na: floatNa }),
          ],
        },
      ],
    },
    {
      id: 'settlement',
      label: 'Settlement',
      sections: [
        {
          title: 'Settlement',
          fields: [
            f.sel('method', 'Settlement Method', (v) => secMethods([v.method]), { info: METHOD_INFO_SEC }),
            f.sel('cashSsi', 'Cash SSI Selection', ['Counterparty default SSI', 'Dealer chooses']),
            f.sel('secAccount', 'Securities Account', ['Default custody account', 'Dealer chooses']),
            f.sel('payMsg', 'Payment Message', ['pacs.009 / MT202', 'pacs.008 / MT103']),
            f.sel('secMsg', 'Securities Messages', ['MT540 to MT543', 'sese.023']),
            f.sel('holiday', 'Settle on Holiday', ['Not allowed', 'Allowed with approval']),
          ],
        },
        { title: 'Confirmation', fields: [f.sel('confirm', 'Confirmation Method', ['MT320', 'E-mail', 'Platform']), f.sel('matching', 'Matching Mode', ['Auto-match', 'Manual']), f.sel('chase', 'Chase After', ['1 business day', '2 business days', '3 business days']), f.sel('unconfirmed', 'If Unconfirmed', ['Block', 'Override', 'Warn'], { info: 'Override: block, the approver can override' })] },
      ],
    },
    {
      id: 'accounting',
      label: 'Accounting and Tax',
      sections: [
        {
          title: 'Accounting',
          fields: [
            f.look('actTemplate', 'Accounting Template', LK_TEMPLATE('repo'), { info: 'Must match the direction (RPC-007)' }),
            f.multi('books', 'Accounting Books', BOOKS),
            f.sel('ifrs9', 'IFRS 9', IFRS9),
            f.sel('accrual', 'Accrual Frequency', ACCRUAL_FREQ),
            f.look('cft', 'Cash Flow Template', LK_CFT('repo'), { info: 'Must match the type (RPC-011)' }),
            f.ro('recognition', 'Collateral Recognition', (v) => (v.direction === 'Repo' ? 'Stays on the bank’s balance sheet' : 'Off balance sheet, held as collateral')),
            f.look('pc', 'Profit Centre', LK_PC),
          ],
        },
        { title: 'Tax', fields: [f.tick('whtApplies', 'WHT Applies'), f.look('wht', 'WHT Code', LK_WHT, { na: (v) => (v.whtApplies ? null : 'n/a: WHT does not apply') })] },
        { title: 'Posting Rules', fields: [f.rows('events', 'Event to Posting Rule Mapping', EVENT_COLUMNS, { fixed: true, info: 'RPC-007' })] },
      ],
    },
    {
      id: 'lifecycle',
      label: 'Lifecycle',
      sections: [
        {
          title: 'Lifecycle',
          fields: [
            f.multi('rollover', 'Rollover Options', ['Cash only', 'Cash plus interest'], { na: (v) => classicNa(v) ?? (open(v) ? 'n/a: open repo' : null) }),
            f.sel('subApproval', 'Substitution Approval', ['Back office approval', 'Not needed'], { na: classicNa }),
            f.sel('atMaturity', 'Default at Maturity', ['Repurchase', 'Roll cash'], { na: (v) => (open(v) ? 'n/a: open repo' : null) }),
            f.sel('termBy', 'Termination By', ['Either by agreement', 'The bank', 'The counterparty']),
            f.sel('breakCost', 'Break Cost Method', ['Replacement cost', 'Fixed fee', 'None']),
            f.num('minLiq', 'Minimum Liquidation'),
            f.multi('amendable', 'Amendable Fields', AMENDABLE_FIELDS),
            f.sel('changeAfter', 'Change After Confirm', CHANGE_AFTER),
          ],
        },
      ],
    },
  ],
  blank: () => fillPolicy(repoDef, { code: '', name: '', type: 'REPO_CLASSIC', direction: 'Reverse repo', maturity: 'Term', regime: 'Conventional', cpTypes: [], currencies: [], from: today(), to: '', signs: [], description: '', rateType: '', dayCount: '', index: '', spread: '', rounding: '', bands: [], agreement: '', heldIn: '', allocation: '', minTenor: '', maxTenor: '', notice: '', startRule: '', bdc: '', calendar: '', interestPay: '', resetFreq: '', method: '', cashSsi: '', secAccount: '', payMsg: '', secMsg: '', holiday: '', confirm: '', matching: '', chase: '', unconfirmed: '', actTemplate: '', books: [], ifrs9: '', accrual: '', cft: '', pc: '', whtApplies: false, wht: '', events: eventRows(EVENTS({})), rollover: [], subApproval: '', atMaturity: '', termBy: '', breakCost: '', minLiq: '', amendable: [], changeAfter: '' }, repoDef.policyNew),
  sample: () => ({ code: 'RR_CLASSIC_SME', name: 'SME Reverse Repo', cpTypes: ['SME'], currencies: ['NGN'], signs: ['Treasury'], description: 'Reverse repos with SME customers', bands: [{ ccy: 'NGN', min: '10', max: '30', action: 'Block' }], actTemplate: 'ACT_RREPO_01', cft: 'CFT_REPO_CLASSIC', minLiq: '10000000', amendable: ['Deal notes'], changeAfter: 'New confirmation' }),
  onChange(key, val, v) {
    const p = {};
    if (key === 'type') {
      const next = { ...v, type: val };
      p.events = eventRows(EVENTS(next), v.events);
      if (val === 'REPO_BSB') Object.assign(p, { maturity: 'Term', rollover: [], subApproval: '', notice: '' });
      if (cashflowTemplate(v.cft) && cashflowTemplate(v.cft).fits !== val) p.cft = '';
    }
    if (key === 'maturity') Object.assign(p, val === 'Open' ? { minTenor: '', maxTenor: '', rollover: [], atMaturity: '', notice: v.notice || '1' } : { notice: '', interestPay: 'At maturity', minTenor: '1 day', maxTenor: '365 days' });
    if (key === 'direction' && template(v.actTemplate)?.fits !== val) p.actTemplate = '';
    if (key === 'rateType' && val !== 'Floating') Object.assign(p, { index: '', spread: '', resetFreq: '' });
    if (key === 'whtApplies' && !val) p.wht = '';
    return p;
  },
  validate(v, rec) {
    const e = {};
    if (v.code && !CODE_RE.test(v.code)) e.code = 'Use capital letters, digits and underscores only';
    else if (v.code && repoStore.getAll().some((r) => r.id !== rec?.id && r.v.code === v.code)) e.code = 'Product code already exists (RPC-001)';
    if (v.regime !== 'Conventional') e.regime = 'Repos are not allowed in this banking regime (RPC-002)';
    if (currencyError(v.currencies)) e.currencies = 'Currency inactive or missing a calendar (RPC-003)';
    if (bsb(v) && open(v)) e.maturity = 'A buy/sell-back is always term';
    if (v.to && v.from && v.to <= v.from) e.to = 'Effective To must be after Effective From';
    if (floating(v) && (!v.index || isBlank(v.spread))) e[v.index ? 'spread' : 'index'] = 'Floating rate needs an index and spread (RPC-012)';
    else if (floating(v) && refStatus(INDICES, v.index) !== 'Active') e.index = 'Reference index is not active';
    const b = v.bands ?? [];
    if (b.length && (b.some((x) => !x.ccy || isBlank(x.min) || isBlank(x.max)) || new Set(b.map((x) => x.ccy)).size !== b.length)) e.bands = 'Add a rate band for each currency (RPC-004)';
    if (open(v)) e.notice = wholeError(v.notice, 0, 5, 'Notice 0 to 5 business days');
    else if (v.minTenor && v.maxTenor && tenorDays(v.maxTenor) < tenorDays(v.minTenor)) e.maxTenor = 'Must not be shorter than the minimum tenor';
    if (v.agreement && agreementStore.get(v.agreement)?.status !== 'Active') e.agreement = 'Standard agreement inactive (RPC-005)';
    const t = template(v.actTemplate);
    if (t && (t.status !== 'Active' || t.fits !== v.direction)) e.actTemplate = 'Posting rule or template inactive or not matching the direction (RPC-007)';
    e.events = postingError(v.events, 'RPC-007');
    const c = cashflowTemplate(v.cft);
    if (c && (c.status !== 'Active' || c.fits !== v.type)) e.cft = 'Cash flow template does not match the type and direction (RPC-011)';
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
      { header: 'Maturity', get: (r) => r.v.maturity },
      { header: 'Currencies', get: (r) => r.v.currencies.join(', ') },
      { header: 'Version', get: (r) => `v${r.version}` },
    ],
    filters: [
      { key: 'type', label: 'Type', get: (r) => r.v.type },
      { key: 'direction', label: 'Direction', get: (r) => r.v.direction },
      { key: 'maturity', label: 'Maturity', get: (r) => r.v.maturity },
    ],
  },
  hero: (r) => ({ tag: r.v.code, title: r.v.name, subtitle: `${bsb(r.v) ? 'Buy/sell-back' : 'Classic'} · ${r.v.direction} · ${r.v.maturity}` }),
  facts: (r, deals) => [['Currencies', r.v.currencies.join(', ')], ['Effective from', r.v.from, 'date'], ['Version', `v${r.version} · ${deals} ${deals === 1 ? 'deal' : 'deals'}`], ['Last updated', r.updatedAt, 'date']],
  retireMsg: (r) => `${r.v.code} will no longer be available in deal capture. Live deals run to maturity.`,
  signs: (v) => v.signs ?? [],
  engine: (v) => `${v.type} · ${v.maturity}`,
  refs: (v) => {
    const a = agreementStore.get(v.agreement || 'COL-AGR-000402');
    const sch = a?.v.schedule || 'HCS-000101';
    return [
      ...v.currencies.flatMap((c) => [{ name: `Currency ${c}`, status: 'Active' }, { name: `${c} calendar`, status: calendarOf(c) ? 'Active' : 'Missing' }]),
      { name: `Standard agreement ${a?.id ?? v.agreement}`, status: a?.status ?? 'Missing' },
      { name: `Haircut schedule ${sch}`, status: haircutStore.get(sch)?.status ?? 'Missing' },
      { name: `Price source ${a?.v.priceSource || 'FMDQ_LIST'}`, status: refStatus(PRICE_SOURCES, a?.v.priceSource || 'FMDQ_LIST') },
      ...(v.index ? [{ name: `Reference index ${v.index}`, status: refStatus(INDICES, v.index) }] : []),
      ...(v.actTemplate ? [{ name: `Accounting template ${v.actTemplate}`, status: refStatus(TEMPLATES, v.actTemplate) }] : []),
      ...(v.cft ? [{ name: `Cash flow template ${v.cft}`, status: refStatus(CASHFLOW_TEMPLATES, v.cft) }] : []),
      ...(v.wht ? [{ name: `WHT code ${v.wht}`, status: refStatus(WHT_CODES, v.wht) }] : []),
      ...v.events.filter((x) => x.rule).map((x) => ({ name: `Posting rule ${x.rule} (${x.event})`, status: refStatus(POSTING_RULES, x.rule) })),
    ];
  },
  submitCode: 'RPC-008',
  task: { subject: 'Repo product', from: 'Product Manager' },
};

/* ---------- simulation ---------- */
const d8 = (iso) => show({ type: 'date', key: 'x' }, {}, iso);
const matOf = (d, v) => (open(v) ? '' : d.start && d.tenor ? rollDate(addDays(d.start, tenorDays(d.tenor))) : '');
const SEC_TYPE = { 'Treasury bill': 'NTB', 'Government bond': 'FGN bond', 'Commercial paper': 'Corporate bond' };
repoDef.sim = {
  sections: [
    { title: 'Sample deal', fields: [f.look('cpty', 'Counterparty', null, { req: true, lookupName: 'cpty' }), f.num('cash', 'Cash Amount', { req: true }), f.date('start', 'Start Date', { req: true }), f.sel('tenor', 'Tenor', REPO_TENORS, { req: true, whenP: (p) => !p || p.maturity !== 'Open' }), f.num('rate', 'Repo Rate (%)', { req: true })] },
    { title: 'Collateral', fields: [f.sel('security', 'Security', () => SECURITIES.map((s) => ({ value: s.id, label: `${s.id} ${s.description}` })), { req: true }), f.num('nominal', 'Nominal', { req: true }), f.ro('dirty', 'Dirty Price', (d) => money(findSecurity(d.security)?.price, 4))] },
  ],
  sample(v) {
    const own = v.direction === 'Repo';
    const want = v.cpTypes[0];
    const pick = { 'Financial Institution': 'ZENITH', 'Central Bank': 'CBN', Corporate: 'DANGOTE', SME: 'NBL', Individual: 'INDV-001' }[want] ?? 'ZENITH';
    const b = v.bands.find((x) => x.ccy === 'NGN');
    const rate = b ? Math.min(Math.max(19, num(b.min)), num(b.max)) : 19;
    return { cpty: cpByShort(pick), cash: own ? '500,000,000.00' : '1,000,000,000.00', start: workday(), tenor: open(v) ? '' : '30 days', rate: money(rate), security: own ? 'SEC-TB-0627' : 'SEC-GB-2031', nominal: own ? '600,000,000.00' : '1,200,000,000.00' };
  },
  describe: (d, v) => `${v.direction} NGN ${d.cash} at ${d.rate}%${open(v) ? ', open' : ` for ${d.tenor}`}, ${cpShort(d.cpty)}`,
  run(v, d, rec) {
    const cash = num(d.cash) ?? 0;
    const rate = num(d.rate) ?? 0;
    const nominal = num(d.nominal) ?? 0;
    const sec = findSecurity(d.security);
    const type = cpTypeOf(d.cpty);
    const maturity = matOf(d, v);
    const days = maturity ? daysBetween(d.start, maturity) : 0;
    const basis = ['ACT/360', '30/360'].includes(v.dayCount) ? 360 : 365;
    const checks = [];
    const c = (stage, ok, text, code, advice, warn) => checks.push({ stage, result: ok ? 'pass' : warn ? 'warn' : 'fail', text, code, advice });
    c('Product', rec.status !== 'Inactive', rec.status === 'Inactive' ? 'The product is inactive' : 'The product can be used', null, 'Pick a product that is not retired.');
    c('Product', v.from <= d.start, v.from <= d.start ? 'The product is effective on the start date' : 'The product is not effective on the start date', null, 'Use a start date on or after Effective From.');
    c('Counterparty', v.cpTypes.includes(type), v.cpTypes.includes(type) ? `${type} is an allowed counterparty type` : `Counterparty type not allowed: ${type}`, 'RPD-016', 'Pick a counterparty of an allowed type, or add its type under General › Counterparty Types.');
    const wk = [0, 6].includes(new Date(`${d.start}T12:00:00`).getDay());
    c('Dates', !wk, wk ? 'The start date is not a business day' : open(v) ? 'The start date is a business day' : 'The start date is a business day, and maturity is moved to one', 'RPD-001', 'Use a business day as the start date.');
    if (!open(v)) {
      const t = tenorDays(d.tenor);
      const ok = t >= tenorDays(v.minTenor || '1 day') && t <= tenorDays(v.maxTenor || '365 days');
      c('Dates', ok, ok ? 'The tenor is in range' : 'The tenor is outside the product’s range', 'RPD-002', 'Use a tenor inside the range, or change Minimum and Maximum Tenor on Tenor.');
    }
    const band = v.bands.find((x) => x.ccy === 'NGN');
    const inBand = !band || (rate >= num(band.min) && rate <= num(band.max));
    c('Pricing', inBand, inBand ? 'The rate is inside the band' : `Rate outside the band ${band.min}% to ${band.max}%`, 'RPD-021', 'Use a rate inside the band, or widen the band for this currency.', band?.action === 'Approver sign-off');
    const a = agreementForDeal(d.cpty, v.agreement);
    const std = CUSTOMER_TYPES.includes(type);
    c('Collateral', a.ok, a.ok ? `${a.id}: ${std ? 'the standard agreement' : 'the bank’s own signed agreement'}` : a.why, std ? 'RPC-005' : 'RPD-018', 'Set up or activate the agreement, with its signed contract, in Collateral Management.');
    const life = sec ? daysBetween(d.start, sec.maturity) / 365 : 0;
    const h = haircutFor(a.schedule, SEC_TYPE[sec?.type], life);
    c('Collateral', h.eligible, h.eligible ? `${d.security} is eligible at a ${money(h.haircut)}% haircut` : `Security not eligible: ${d.security}`, 'RPD-004', 'Pick an eligible security, or add it to the agreement’s haircut schedule.');
    const mv = round((nominal * (sec?.price ?? 0)) / 100);
    const after = round(mv * (1 - (h.haircut ?? 100) / 100));
    c('Collateral', after >= cash, after >= cash ? 'The collateral covers the cash after haircut' : `The collateral is ${money(round(cash - after))} short of the cash`, 'RPD-005', 'Raise the nominal, or lower the cash amount.');
    if (v.direction === 'Repo') {
      const free = freeHolding(d.security);
      c('Collateral', nominal <= free, nominal <= free ? 'The bank holds it unencumbered' : `Only ${money(free)} is unencumbered`, 'RPD-022', 'Use a nominal inside the unencumbered holding.');
    }
    const ssi = cptySsis(d.cpty, 'NGN').length > 0;
    c('Counterparty', ssi, ssi ? 'The counterparty has its SSIs' : 'No SSI for the counterparty', 'RPD-007', 'Add an SSI for this counterparty and currency in Configuration › Settlement › SSI.');
    const t = template(v.actTemplate);
    c('Accounting', !t || t.status === 'Active', t && t.status !== 'Active' ? 'A template is inactive' : 'Accounting and cash flow templates are active', 'RPC-011', 'Pick an active template.');
    const bad = postingError(v.events, 'RPC-007');
    c('Accounting', !bad, bad ? 'A posting rule is inactive' : 'Posting rules are active', 'RPC-007', 'Activate those posting rules.');

    const interest = round((cash * (rate / 100) * days) / basis);
    const rep = round(cash + interest);
    const wht = v.whtApplies ? round(interest * 0.1) : 0;
    const coupon = bsb(v) && sec?.couponDates && maturity ? sec.couponDates.map((md) => `${d.start.slice(0, 4)}-${md}`).find((x) => x > d.start && x <= maturity) : null;
    const couponAmt = coupon ? round((nominal * sec.coupon) / 200) : 0;
    const couponInt = coupon ? round((couponAmt * (rate / 100) * daysBetween(coupon, maturity)) / basis) : 0;
    const rows = [
      ['Dirty price', money(sec?.price, 4), `${d.security}, ${PRICE_SOURCES.find((p) => p.id === (a.v?.priceSource || 'FMDQ_LIST'))?.name}`],
      ['Market value', money(mv), `${money(nominal)} × ${money(sec?.price, 4)} ÷ 100`],
      ['Haircut', h.haircut == null ? '—' : `${money(h.haircut)}%`, a.ok ? `Schedule ${a.schedule}, from ${a.id}` : 'No agreement'],
      ['Value after haircut', money(after), after >= cash ? 'Covers the cash' : 'Short of the cash'],
      ['Repo interest', open(v) ? '—' : money(interest), open(v) ? 'Worked out when notice is given' : `${money(cash)} × ${rate}% × ${days} ÷ ${basis}`],
      ['WHT', money(wht), v.whtApplies ? 'Deducted from the interest' : 'Not applied'],
      ['Repurchase amount', open(v) ? 'Repayment on notice' : money(rep), open(v) ? 'Cash, with interest to the notice date' : `${money(cash)} + ${money(interest)}`],
      ...(coupon ? [['Forward (sell-back) amount', money(round(rep - couponAmt - couponInt)), `Repurchase − coupon ${money(couponAmt)} − interest on the coupon ${money(couponInt)}`]] : []),
      ['Daily accrual', money(round((cash * (rate / 100)) / basis)), `${money(cash)} × ${rate}% ÷ ${basis}`],
    ];
    const rev = v.direction === 'Reverse repo';
    const flows = [
      [d8(d.start), 'Cash', `${rev ? 'Bank pays' : 'Bank receives'} NGN ${money(cash)}`, rev ? 'Dr reverse repos / Cr nostro' : 'Dr nostro / Cr repos', 'E02'],
      [d8(d.start), `Securities ${d.security}`, `${rev ? 'Bank receives' : 'Bank delivers'} ${money(nominal)}`, rev ? 'Memo: collateral held' : 'Memo: collateral given', `${v.method || 'CSD'}`],
      ['Daily', 'Accrual', `NGN ${money(round((cash * (rate / 100)) / basis))}`, rev ? 'Dr interest receivable / Cr interest income' : 'Dr interest expense / Cr interest payable', 'E07'],
      [open(v) ? 'On notice' : d8(maturity), 'Repurchase', `${rev ? 'Bank receives' : 'Bank pays'} NGN ${open(v) ? money(cash) : money(rep)}`, rev ? 'Dr nostro / Cr reverse repos, interest receivable' : 'Dr repos, interest payable / Cr nostro', 'E09'],
    ];
    return { checks, previews: [{ title: 'Deal preview', columns: ['Item', 'Value', 'How'], rows }, { title: 'Cash flows and postings preview', columns: ['Date', 'Cash flow', 'Amount', 'Posting', 'How'], rows: flows }] };
  },
};

/* ---------- seeds ---------- */
const FI = 'Financial Institution';
const S = (id, status, o) => {
  const v = fillPolicy(repoDef, { ...repoDef.blank(), from: '2026-01-05', signs: ['Treasury', 'Finance'], currencies: ['NGN'], bands: [{ ccy: 'NGN', min: '5', max: '35', action: 'Block' }], actTemplate: o.direction === 'Repo' ? 'ACT_REPO_01' : 'ACT_RREPO_01', cft: o.type === 'REPO_BSB' ? 'CFT_REPO_BSB' : 'CFT_REPO_CLASSIC', events: eventRows(EVENTS(o)), minLiq: '10000000', amendable: ['Deal notes'], changeAfter: 'New confirmation', ...(o.maturity === 'Open' ? { minTenor: '', maxTenor: '', rollover: [], atMaturity: '', notice: '1' } : {}), ...(o.type === 'REPO_BSB' ? { rollover: [], subApproval: '' } : {}), ...o });
  return seeded(id, status, v, { signs: v.signs });
};
export const repoStore = createProductStore({
  seed: () => [
    S('PRD-000502', 'Active', { code: 'RR_CLASSIC_INTERBANK', name: 'Interbank Reverse Repo', type: 'REPO_CLASSIC', direction: 'Reverse repo', maturity: 'Term', cpTypes: [FI] }),
    S('PRD-000503', 'Active', { code: 'RP_CLASSIC_INTERBANK', name: 'Interbank Repo', type: 'REPO_CLASSIC', direction: 'Repo', maturity: 'Term', cpTypes: [FI] }),
    S('PRD-000504', 'Active', { code: 'RR_CLASSIC_OPEN', name: 'Open Reverse Repo', type: 'REPO_CLASSIC', direction: 'Reverse repo', maturity: 'Open', cpTypes: [FI] }),
    S('PRD-000505', 'Active', { code: 'RR_BSB_INTERBANK', name: 'Interbank Buy/Sell-back', type: 'REPO_BSB', direction: 'Reverse repo', maturity: 'Term', cpTypes: [FI] }),
    S('PRD-000506', 'Draft', { code: 'RR_CORP_SECURED', name: 'Corporate Reverse Repo', type: 'REPO_CLASSIC', direction: 'Reverse repo', maturity: 'Term', cpTypes: ['Corporate'], from: '2026-12-15' }),
    S('PRD-000507', 'Active', { code: 'RP_CBN_SLF', name: 'CBN Standing Lending Facility', type: 'REPO_CLASSIC', direction: 'Repo', maturity: 'Term', cpTypes: ['Central Bank'] }),
  ],
  newId: (_v, all) => nextId('PRD-', 6, all.filter((r) => r.id.startsWith('PRD-0005')), 502),
  def: () => repoDef,
});
repoDef.store = repoStore;
