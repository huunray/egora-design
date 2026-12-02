// Configuration › Products › Foreign Exchange (FX product review, 1 Dec 2026: settings other parts of Egora own are off
// the product — Rules Engine, workflow, calendars and currencies, notifications, the SWIFT engine, the posting engine)
import { ArrowLeftRight } from 'lucide-react';
import { addBusinessDays, addMonths, rollDate } from '../dealMath.js';
import { cptySsis } from '../../config/dealFamilies.js';
import { domainById } from '../domains.js';
import { CODE_RE, PRODUCTS_BASE, allFields, createProductStore, f, fillPolicy, isBlank, money, nextId, num, refStatus, round, seeded, show, tierClash, today } from './core.js';
import { AMENDABLE_FIELDS, CASHFLOW_TEMPLATES, CHANGE_AFTER, CP_TYPES, FIXING_SOURCES, LK_CFT, LK_FIXING, LK_PAIRS, LK_PC, LK_RATE_SOURCE, LK_SIGN, LK_TEMPLATE, METHOD_INFO_CASH, RATE_SOURCES, TEMPLATES, calendarOf, cashMethods, cashflowTemplate, cpByShort, cpShort, cpTypeOf, pairOk, pairOf, template } from './refs.js';

/* ---------- FX Type: the bank's own list (Static Data › Domain Data › fxType), each mapped to one of Egora's engines ---------- */
export const fxTypes = () => (domainById('fxType')?.values ?? []).filter((x) => x.fields).map((x) => ({ code: x.fields.code, name: x.fields.name, engine: x.fields.engine, status: x.status }));
export const fxTypeOf = (code) => fxTypes().find((t) => t.code === code) ?? null;
// the engine that prices and books the product: Spot, Forward, Swap, NDF or NDS
export const engineOf = (v) => fxTypeOf(v?.type)?.engine ?? 'Spot';
export const fxTypeName = (v) => fxTypeOf(v?.type)?.name ?? v?.type ?? '';
export const TENORS = { Spot: ['TOD', 'TOM', 'Spot'], Forward: ['1W', '1M', '2M', '3M', '6M', '9M', '1Y'], Swap: ['1W', '1M', '2M', '3M', '6M', '9M', '1Y'], NDF: ['1M', '2M', '3M', '6M', '9M', '1Y'], NDS: ['1M', '2M', '3M', '6M', '9M', '1Y'] };
export const tenorsOf = (v) => TENORS[engineOf(v)];
const ORDER = ['TOD', 'TOM', 'Spot', '1W', '1M', '2M', '3M', '6M', '9M', '1Y'];
const spot = (v) => engineOf(v) === 'Spot';
// non-deliverable: an NDF or an NDS
const ndf = (v) => ['NDF', 'NDS'].includes(engineOf(v));
const fixDefaults = { source: 'FMDQ_NAFEX', lag: 2, ccy: 'USD' };
const CONFIRM_METHODS = ['MT300', 'ISO 20022 fxtr.014', 'Email'];
const PAY_MESSAGES = ['MT202', 'MT203', 'pacs.009'];
// a margin tier row nobody has typed into
const blankTier = (t) => ['cpType', 'pair', 'from', 'to', 'margin', 'max'].every((k) => isBlank(t[k]));
const tiersOf = (v) => (v.tiers ?? []).filter((t) => !blankTier(t));

export const fxDef = {
  key: 'fx',
  base: `${PRODUCTS_BASE}/fx`,
  title: 'Foreign Exchange',
  one: 'FX product',
  typeLabel: 'FX Type',
  icon: ArrowLeftRight,
  flow: 'summary',
  retire: 'Deactivate',
  policyNew: ['methods', 'ssi', 'payMsg', 'revalMethod', 'revalFreq', 'revalCurve', 'realised', 'pc', 'extRate'],
  policy: {
    minTenor: (v) => tenorsOf(v)[0],
    maxTenor: (v) => tenorsOf(v).at(-1),
    methods: ['SWIFT', 'RTGS'],
    ssi: 'Counterparty default SSI',
    payMsg: 'MT202',
    revalMethod: 'Discounted MTM',
    revalFreq: 'Daily',
    revalCurve: 'Pair forward points curve',
    realised: 'At settlement',
    pc: 'PC_TREASURY',
    extRate: 'Current market rate',
  },
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Product',
          fields: [
            f.text('code', 'Product Code', { req: true, info: 'Capitals, digits and underscores. Locked once a deal has been booked on it. (FXC-001)', disabled: (v) => v._codeLocked }),
            f.text('name', 'Product Name', { req: true }),
            f.sel('type', 'FX Type', (v) => fxTypes().filter((t) => t.status === 'Active' || t.code === v.type).map((t) => ({ value: t.code, label: t.name })), { req: true, info: 'From Static Data › Domain Data › FX Type' }),
            f.switch('nonInterest', 'Non-Interest Window', { info: 'On: the product generates no interest. Only Spot is allowed. (FXC-002)' }),
            f.multi('cpTypes', 'Counterparty Types', CP_TYPES, { req: true }),
            f.looks('pairs', 'Currency Pairs', LK_PAIRS, { req: true, info: 'Active pairs with spot lag and calendars (FXC-003)' }),
            f.date('from', 'Effective From', { req: true }),
            f.date('to', 'Effective To'),
            f.sel('directions', 'Directions', ['Buy Only', 'Sell Only', 'Both'], { req: true }),
            f.looks('signs', 'Required Sign-offs', LK_SIGN, { req: true, info: 'Each one signs off the settings on the Configuration Summary' }),
            f.area('description', 'Description'),
          ],
        },
      ],
    },
    {
      id: 'pricing',
      label: 'Pricing and Margin',
      sections: [
        {
          title: 'Pricing',
          fields: [
            f.look('rateSource', 'Rate Source', LK_RATE_SOURCE, { req: true }),
            f.sel('refSide', 'Reference Rate Side', ['Bid', 'Mid', 'Offer'], { req: true }),
            f.sel('points', 'Forward Points Source', ['Pair forward points curve'], { req: true, when: (v) => !spot(v) }),
            f.sel('broken', 'Broken-date Method', ['Linear by days', 'Flat to nearest tenor'], { req: true, when: (v) => !spot(v) }),
            f.sel('marginMethod', 'Margin Method', ['Rate points', 'Percent of rate', 'Fixed amount'], { req: true }),
            f.sel('rateRounding', 'Rate Rounding', ['Half up', 'Down', 'Up'], { req: true }),
          ],
        },
        {
          title: 'Margin Tiers',
          fields: [
            f.rows(
              'tiers',
              'Margin Tiers',
              [
                { type: 'sel', key: 'cpType', label: 'Counterparty Type', options: (v) => v.cpTypes ?? [] },
                { type: 'sel', key: 'pair', label: 'Currency Pair', options: (v) => v.pairs ?? [] },
                { type: 'num', key: 'from', label: 'Deal Amount From' },
                { type: 'num', key: 'to', label: 'Deal Amount To' },
                { type: 'num', key: 'margin', label: 'Margin' },
                { type: 'num', key: 'max', label: 'Max Override' },
              ],
              { info: 'Deal amounts in the pair’s base currency. No overlap or gap in a counterparty type and pair; max override at least the margin. (FXC-004)' }
            ),
          ],
        },
      ],
    },
    {
      id: 'trading',
      label: 'Trading Rules',
      sections: [
        {
          title: 'Tenor',
          fields: [
            f.sel('minTenor', 'Minimum Tenor', (v) => tenorsOf(v)),
            f.sel('maxTenor', 'Maximum Tenor', (v) => tenorsOf(v)),
            f.tick('brokenAllowed', 'Broken Dates Allowed', { na: (v) => (spot(v) ? 'n/a: spot' : null) }),
          ],
        },
      ],
    },
    {
      id: 'settlement',
      label: 'Settlement and Confirmation',
      sections: [
        {
          title: 'Settlement',
          fields: [
            f.multi('methods', 'Settlement Methods', (v) => cashMethods(v.methods ?? []), { info: METHOD_INFO_CASH }),
            f.sel('ssi', 'SSI Selection', ['Counterparty default SSI', 'Dealer chooses']),
            f.sel('payMsg', 'Payment Message', PAY_MESSAGES),
          ],
        },
        { title: 'Confirmation', fields: [f.sel('confirm', 'Confirmation Method', CONFIRM_METHODS)] },
        {
          title: 'NDF Settings',
          fields: [
            f.look('fixSource', 'Fixing Source', LK_FIXING, { when: (v) => ndf(v), info: 'Blank uses the pair’s default fixing (FXC-005)' }),
            f.sel('settleCcy', 'Settlement Currency', (v) => [...new Set((v.pairs ?? []).flatMap((p) => p.split('/')))], { when: (v) => ndf(v) }),
          ],
        },
      ],
    },
    {
      id: 'accounting',
      label: 'Accounting',
      sections: [
        {
          title: 'Accounting',
          fields: [
            f.look('actTemplate', 'Accounting Template', LK_TEMPLATE('fx'), { info: 'Must match the FX Type’s engine' }),
            f.sel('revalMethod', 'Revaluation Method', ['Discounted MTM', 'Undiscounted MTM', 'Spot rate']),
            f.sel('revalFreq', 'Revaluation Frequency', ['Daily', 'Monthly']),
            f.sel('revalCurve', 'Revaluation Curve', ['Pair forward points curve', 'Discount curve']),
            f.sel('realised', 'Realised P&L', ['At settlement', 'At trade date']),
            f.look('pc', 'Profit Centre', LK_PC),
            f.look('cft', 'Cash Flow Template', LK_CFT('fx'), { info: 'Which template the cash flow engine uses (FXC-011)' }),
          ],
        },
      ],
    },
    {
      id: 'lifecycle',
      label: 'Lifecycle',
      sections: [
        {
          title: 'Lifecycle',
          fields: [
            f.multi('liquidation', 'Liquidation Methods', ['Cash settlement', 'Offsetting deal', 'Early delivery'], { info: 'An NDF can only be liquidated by cash settlement' }),
            f.num('minLiq', 'Minimum Liquidation'),
            f.sel('extRate', 'Extension Rate Basis', ['Current market rate'], { info: 'A historical rate is not allowed', na: (v) => (spot(v) ? 'n/a: spot' : null) }),
            f.num('maxExt', 'Maximum Extensions', { na: (v) => (spot(v) ? 'n/a: spot' : null) }),
            f.multi('amendable', 'Amendable Fields', AMENDABLE_FIELDS),
            f.sel('changeAfter', 'Change After Confirm', CHANGE_AFTER),
          ],
        },
      ],
    },
  ],
  blank: () => {
    const v = { code: '', name: '', type: 'FX_SPOT', nonInterest: false, cpTypes: [], pairs: [], from: today(), to: '', directions: 'Both', signs: [], description: '', rateSource: '', refSide: 'Mid', points: 'Pair forward points curve', broken: 'Linear by days', marginMethod: 'Rate points', rateRounding: 'Half up', tiers: [], minTenor: '', maxTenor: '', brokenAllowed: false, methods: [], ssi: '', payMsg: '', confirm: '', fixSource: '', settleCcy: '', actTemplate: '', revalMethod: '', revalFreq: '', revalCurve: '', realised: '', pc: '', cft: '', liquidation: [], minLiq: '', extRate: '', maxExt: '', amendable: [], changeAfter: '' };
    return fillPolicy(fxDef, v, fxDef.policyNew);
  },
  sample: () => ({ code: 'FX_SPOT_SME', name: 'SME Spot', cpTypes: ['SME'], pairs: ['USD/NGN'], signs: ['Treasury'], description: 'Spot deals with SME customers', rateSource: 'MKT_FX_RATES_01', tiers: [{ cpType: 'SME', pair: 'USD/NGN', from: '0', to: '500000', margin: '3.00', max: '4.00' }, { cpType: 'SME', pair: 'USD/NGN', from: '500000', to: '', margin: '2.00', max: '3.00' }], actTemplate: 'ACT_FX_SPOT_01', cft: 'CFT_FX_SPOT', liquidation: ['Offsetting deal'], minLiq: '1000', amendable: ['Counterparty SSI', 'Deal notes'], changeAfter: 'New confirmation' }),
  onChange(key, val, v) {
    const p = {};
    if (key === 'type') {
      const next = { ...v, type: val };
      const engine = engineOf(next);
      p.minTenor = tenorsOf(next).includes(v.minTenor) ? v.minTenor : '';
      p.maxTenor = tenorsOf(next).includes(v.maxTenor) ? v.maxTenor : '';
      if (template(v.actTemplate)?.fits !== engine) p.actTemplate = '';
      if (cashflowTemplate(v.cft)?.fits !== engine) p.cft = '';
      if (engine === 'NDF') p.liquidation = (v.liquidation ?? []).filter((x) => x === 'Cash settlement');
      if (engine === 'Spot') Object.assign(p, { brokenAllowed: false, maxExt: '', extRate: '' });
    }
    return p;
  },
  validate(v, rec) {
    const e = {};
    const others = fxStore.getAll().filter((r) => r.id !== rec?.id);
    if (v.code && !CODE_RE.test(v.code)) e.code = 'Use capital letters, digits and underscores only';
    else if (v.code && others.some((r) => r.v.code === v.code)) e.code = 'Product code already exists (FXC-001)';
    const type = fxTypeOf(v.type);
    if (v.type && (!type || type.status !== 'Active')) e.type = 'FX Type is inactive or missing';
    if (v.nonInterest && !spot(v)) e.nonInterest = 'Only Spot is allowed in the non-interest window (FXC-002)';
    if ((v.pairs ?? []).some((p) => !pairOk(p))) e.pairs = 'Currency pair is inactive or missing spot lag or calendars (FXC-003)';
    if (v.to && v.from && v.to <= v.from) e.to = 'Effective To must be after Effective From';
    if ((v.description ?? '').length > 250) e.description = 'Keep it to 250 characters';
    const tiers = tiersOf(v);
    if (tiers.some((t) => !t.cpType || !t.pair || isBlank(t.margin) || isBlank(t.max) || isBlank(t.from))) e.tiers = 'Fill in every margin tier, or remove it';
    else if (tierClash(tiers, (t) => `${t.cpType}|${t.pair}`)) e.tiers = 'Margin tiers overlap or leave a gap (FXC-004)';
    else if (tiers.some((t) => num(t.max) < num(t.margin))) e.tiers = 'Max override must be at least the margin';
    const list = tenorsOf(v);
    if (v.minTenor && !list.includes(v.minTenor)) e.minTenor = 'Not a tenor for this FX Type';
    if (v.maxTenor && !list.includes(v.maxTenor)) e.maxTenor = 'Not a tenor for this FX Type';
    else if (v.minTenor && v.maxTenor && ORDER.indexOf(v.maxTenor) < ORDER.indexOf(v.minTenor)) e.maxTenor = 'Must not be shorter than the Minimum Tenor';
    if (engineOf(v) === 'NDF' && (v.liquidation ?? []).some((x) => x !== 'Cash settlement')) e.liquidation = 'An NDF can only be liquidated by cash settlement';
    const t = template(v.actTemplate);
    if (t && t.status !== 'Active') e.actTemplate = 'Accounting template is inactive';
    else if (t && t.fits !== engineOf(v)) e.actTemplate = 'Accounting template does not match the FX Type';
    const c = cashflowTemplate(v.cft);
    if (c && (c.status !== 'Active' || c.fits !== engineOf(v))) e.cft = 'Cash flow template selected is inactive or does not match the FX Type (FXC-011)';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${r.v.code} ${r.v.name}`,
    columns: [
      { header: 'ID', get: (r) => r.id, strong: true },
      { header: 'Code', get: (r) => r.v.code, mono: true },
      { header: 'Name', get: (r) => r.v.name, wrap: true },
      { header: 'FX Type', get: (r) => fxTypeName(r.v) },
      { header: 'Effective from', get: (r) => r.v.from, date: true },
      { header: 'Version', get: (r) => `v${r.version}` },
    ],
    filters: [{ key: 'type', label: 'FX Type', get: (r) => fxTypeName(r.v) }],
  },
  hero: (r) => ({ tag: r.v.code, title: r.v.name, subtitle: `${fxTypeName(r.v)}${r.v.nonInterest ? ' · Non-interest window' : ''}` }),
  facts: (r, deals) => [['Currency pairs', r.v.pairs.length > 2 ? `${r.v.pairs[0]} +${r.v.pairs.length - 1}` : r.v.pairs.join(', ')], ['Effective from', r.v.from, 'date'], ['Version', `v${r.version} · ${deals} ${deals === 1 ? 'deal' : 'deals'}`], ['Last updated', r.updatedAt, 'date']],
  retireMsg: (r, d) => `Effective To will be updated to ${d}. ${r.v.code} will no longer be available in deal capture.`,
  retireValues: () => ({ to: today() }),
  signs: (v) => v.signs ?? [],
  engine: (v) => `${fxTypeName(v)} · ${engineOf(v)} engine`,
  refs: (v) => [
    { name: `FX Type ${v.type}`, status: fxTypeOf(v.type)?.status ?? 'Missing' },
    ...v.pairs.map((p) => ({ name: `Currency pair ${p}`, status: pairOf(p)?.status ?? 'Missing' })),
    ...[...new Set(v.pairs.flatMap((p) => p.split('/')))].map((c) => ({ name: `${c} calendar`, status: calendarOf(c) ? 'Active' : 'Missing' })),
    { name: `Rate source ${v.rateSource}`, status: refStatus(RATE_SOURCES, v.rateSource) },
    ...(spot(v) ? [] : v.pairs.map((p) => ({ name: `Forward points curve ${p}`, status: 'Active' }))),
    ...(ndf(v) ? [{ name: `Fixing source ${v.fixSource || `${fixDefaults.source} (pair default)`}`, status: refStatus(FIXING_SOURCES, v.fixSource || fixDefaults.source) }] : []),
    ...(v.actTemplate ? [{ name: `Accounting template ${v.actTemplate}`, status: refStatus(TEMPLATES, v.actTemplate) }] : []),
    ...(v.cft ? [{ name: `Cash flow template ${v.cft}`, status: refStatus(CASHFLOW_TEMPLATES, v.cft) }] : []),
  ],
  readiness: (v) => (ndf(v) ? [{ text: v.fixSource ? `NDF settings: fixing source ${v.fixSource}` : 'NDF settings: the pair’s default fixing', ok: true }] : []),
  submitCode: 'FXC-008',
  task: { subject: 'FX product', from: 'Product Manager' },
};

/* ---------- simulation ---------- */
const MARKET = { 'USD/NGN': [1520, 20], 'EUR/USD': [1.0842, 0.0021], 'GBP/USD': [1.2711, 0.0018], 'USD/EUR': [0.9223, -0.0018], 'USD/JPY': [151.2, -0.42], 'USD/CHF': [0.8841, -0.0021], 'EUR/GBP': [0.853, 0.0012], 'GBP/EUR': [1.1723, -0.0016] };
const MONTHS = { '1W': 0.25, '1M': 1, '2M': 2, '3M': 3, '6M': 6, '9M': 9, '1Y': 12 };
// the margin tier of a deal; undefined when the product has none for it (the Rules Engine, or 0, gives the margin)
export const tierFor = (v, cpType, pair, amount) => tiersOf(v).find((t) => t.cpType === cpType && t.pair === pair && amount >= (num(t.from) ?? 0) && (isBlank(t.to) || amount < num(t.to)));
const valueDateOf = (d, pair) => {
  const lag = pairOf(pair)?.spotDays ?? 2;
  const spotDate = addBusinessDays(d.tradeDate, lag);
  if (d.tenor === 'TOD') return d.tradeDate;
  if (d.tenor === 'TOM') return addBusinessDays(d.tradeDate, 1);
  if (d.tenor === 'Spot') return spotDate;
  if (d.tenor === 'Broken') return d.brokenDate;
  return rollDate(addMonths(spotDate, MONTHS[d.tenor] ?? 0));
};
fxDef.sim = {
  sections: [
    {
      title: 'Sample deal',
      fields: [
        f.look('cpty', 'Counterparty', null, { req: true, lookupName: 'cpty' }),
        f.sel('direction', 'Direction', [{ value: 'sells', label: 'Bank sells' }, { value: 'buys', label: 'Bank buys' }], { req: true }),
        f.sel('pair', 'Currency Pair', (d, p) => p?.pairs ?? [], { req: true }),
        f.num('amount', 'Amount', { req: true }),
      ],
    },
    {
      title: 'Dates',
      fields: [
        f.date('tradeDate', 'Trade Date', { req: true }),
        f.sel('tenor', 'Tenor', (d, p) => [...tenorsOf(p ?? {}), ...(p?.brokenAllowed ? ['Broken'] : [])], { req: true }),
        f.date('brokenDate', 'Broken Date', { when: (d) => d.tenor === 'Broken', req: true }),
        f.ro('valueDate', 'Value Date', (d) => (d.tradeDate && d.pair ? show({ type: 'date', key: 'x' }, {}, valueDateOf(d, d.pair)) : '—')),
      ],
    },
  ],
  sample(v) {
    const want = v.cpTypes[0];
    const pick = { 'Financial Institution': 'ZENITH', 'Central Bank': 'CBN', Corporate: 'DANGOTE', SME: 'NBL', Individual: 'INDV-001' }[want] ?? 'ZENITH';
    const t = tenorsOf(v);
    return { cpty: cpByCode(pick), direction: v.directions === 'Buy Only' ? 'buys' : 'sells', pair: v.pairs[0] ?? '', amount: '1,000,000.00', tradeDate: workday(), tenor: spot(v) ? 'Spot' : t.includes('6M') ? '6M' : t[0], brokenDate: '' };
  },
  describe: (d) => `${d.direction === 'sells' ? 'Bank sells' : 'Bank buys'} ${d.pair.split('/')[0]} ${d.amount} ${d.pair}, ${d.tenor}, ${cpShort(d.cpty)}`,
  run(v, d, rec) {
    const [base, quote] = d.pair.split('/');
    const amount = num(d.amount) ?? 0;
    const type = cpTypeOf(d.cpty);
    const sells = d.direction === 'sells';
    const vd = valueDateOf(d, d.pair);
    const engine = engineOf(v);
    const checks = [];
    const c = (stage, ok, text, code, advice, warn) => checks.push({ stage, result: ok ? 'pass' : warn ? 'warn' : 'fail', text, code, advice });
    c('Product', rec.status !== 'Inactive', rec.status === 'Inactive' ? 'The product is inactive' : 'The product can be used', null, 'Pick a product that is not retired.');
    c('Product', v.from <= d.tradeDate && (!v.to || v.to >= d.tradeDate), v.from <= d.tradeDate ? 'The product is effective on the trade date' : 'The product is not effective on the trade date', null, 'Use a trade date inside the product’s effective dates.');
    c('Counterparty', v.cpTypes.includes(type), v.cpTypes.includes(type) ? `${type} is an allowed counterparty type` : `Counterparty type not allowed: ${type}`, 'FXD-016', 'Pick a counterparty of an allowed type, or add its type under General › Counterparty Types.');
    const dirOk = v.directions === 'Both' || (v.directions === 'Sell Only') === sells;
    c('Deal event', dirOk, dirOk ? 'The direction is allowed' : 'The direction is not allowed', null, 'Use an allowed direction, or change Directions on General.');
    c('Dates', pairOk(d.pair), pairOk(d.pair) ? `${d.pair} is active with calendars` : `${d.pair} is inactive or has no calendar`, 'FXC-003', 'Set up and activate a holiday calendar for that currency in Static Data › Holiday Calendars.');
    const list = tenorsOf(v);
    const lo = list.indexOf(v.minTenor || list[0]);
    const hi = list.indexOf(v.maxTenor || list.at(-1));
    const at = list.indexOf(d.tenor);
    const tenorOk = d.tenor === 'Broken' ? v.brokenAllowed : at >= lo && at <= hi;
    c('Dates', tenorOk, tenorOk ? 'The tenor is in range' : 'The tenor is outside the product’s range', 'FXD-002', 'Use a tenor inside the range, or change Minimum and Maximum Tenor on Trading Rules.');
    const weekend = [0, 6].includes(new Date(`${vd}T12:00:00`).getDay());
    c('Dates', !weekend && Boolean(vd), weekend ? 'The value date is not a business day' : `The value date is a business day in ${base} and ${quote}`, 'FXD-001', 'Use a trade date or a broken date that gives a business day.');
    c('Amount', amount > 0, amount > 0 ? 'The amount is above zero' : 'Enter an amount above zero', 'FXD-003', 'Amount limits are rules in the Rules Engine.');
    const m = MARKET[d.pair];
    c('Pricing', Boolean(m), m ? 'A rate and forward points are available' : `No rate for ${d.pair}`, null, 'Pick a pair the rate source quotes.');
    const tier = tierFor(v, type, d.pair, amount);
    c('Pricing', Boolean(tier), tier ? 'A margin tier was found' : 'No margin tier for this deal: the margin comes from the Rules Engine, or 0', 'FXC-004', 'Add a margin tier for this counterparty type, pair and deal amount on Pricing and Margin, or set the margin in a rule.', true);
    const ssi = cptySsis(d.cpty, sells ? quote : base).length > 0;
    c('Counterparty', ssi, ssi ? 'The counterparty has an SSI' : 'No SSI for the counterparty', 'FXD-007', 'Add an SSI for this counterparty and currency in Configuration › Settlement › SSI.');
    if (ndf(v)) {
      const src = v.fixSource || fixDefaults.source;
      c('Pricing', refStatus(FIXING_SOURCES, src) === 'Active', `Fixing source ${src}`, 'FXC-005', 'Pick an active fixing source.');
    }
    const t = template(v.actTemplate);
    c('Accounting', !t || t.status === 'Active', t && t.status !== 'Active' ? 'Accounting template is inactive' : 'Accounting and cash flow templates are active', 'FXC-011', 'Pick an active template.');

    const dp = quote === 'NGN' ? 2 : 4;
    const [mid, perMonth] = m ?? [0, 0];
    const pts = spot(v) ? 0 : round(perMonth * (MONTHS[d.tenor] ?? 0), dp);
    const dealer = round(mid + pts, dp);
    const raw = num(tier?.margin) ?? 0;
    const margin = v.marginMethod === 'Percent of rate' ? round((dealer * raw) / 100, dp) : v.marginMethod === 'Fixed amount' ? round(amount ? raw / amount : 0, 6) : raw;
    const cust = round(dealer + (sells ? margin : -margin), dp);
    const n = (x) => money(x, dp);
    const fixing = vd ? minusBusiness(vd, fixDefaults.lag) : '';
    const prices = [
      [`Spot rate (${v.refSide.toLowerCase()})`, n(mid), `${v.rateSource}, ${d.pair}`],
      ...(spot(v) ? [] : [[`${d.tenor} forward points`, n(pts), d.tenor === 'Broken' ? 'Interpolation between tenors' : `Pair forward points curve, ${d.tenor} tenor`]]),
      ...(['Swap', 'NDS'].includes(engine) ? [['Near leg rate (spot)', n(mid), 'The near leg settles at spot']] : []),
      ['Dealer rate', n(dealer), spot(v) ? 'Spot rate, no forward points' : `Spot ${n(mid)} + points ${n(pts)}`],
      ['Margin', n(margin), tier ? `Margin tier: ${type}, ${d.pair}, ${tier.margin} ${{ 'Rate points': num(tier.margin) === 1 ? 'rate point' : 'rate points', 'Percent of rate': '% of rate', 'Fixed amount': 'fixed' }[v.marginMethod]}` : 'No margin tier: 0 unless a rule sets it'],
      ['Customer rate', n(cust), `Dealer rate ${sells ? '+' : '−'} margin (the bank ${sells ? 'sells' : 'buys'} ${base})`],
      [`Customer ${sells ? 'pays' : 'receives'} (${quote})`, money(round(amount * cust)), `${base} ${money(amount)} × ${n(cust)}`],
      [`Margin income (${quote})`, money(round(amount * margin)), `${base} ${money(amount)} × ${n(margin)}`],
      ...(ndf(v) ? [['Fixing date', show({ type: 'date', key: 'x' }, {}, fixing), `${fixDefaults.lag} business days before the value date, from the fixing source`], ['Settlement currency', v.settleCcy || fixDefaults.ccy, 'From the product’s NDF settings']] : []),
    ];
    const q = money(round(amount * cust));
    const entries = [
      ['E01', 'Deal booked', `Memo: Dr FX ${sells ? 'sold' : 'bought'} ${base} ${money(amount)} / Cr commitment ${quote} ${q}`, `Template ${v.actTemplate || 'standard'}`],
      ['E02', 'Confirmation', v.confirm ? `${v.confirm} to ${cpShort(d.cpty)}` : 'No confirmation method set', 'Confirmation Method'],
      ...(ndf(v) ? [['E11', 'Fixed', `Difference against ${v.fixSource || fixDefaults.source}`, 'NDF settings'], ['E12', 'Cash settled', `Net ${v.settleCcy || fixDefaults.ccy} on the value date`, 'Cash settlement']] : [['E05', 'Settled', `${sells ? 'Pay' : 'Receive'} ${base} ${money(amount)}, ${sells ? 'receive' : 'pay'} ${quote} ${q}`, `${(v.methods ?? []).join(', ')}`]]),
      ['E07', 'Revalued', v.revalMethod || fxDef.policy.revalMethod, `${v.revalFreq || 'Daily'}, ${v.revalCurve || fxDef.policy.revalCurve}`],
    ];
    return { checks, previews: [{ title: 'Pricing preview', columns: ['Item', 'Value', 'How'], rows: prices }, { title: 'Accounting and messages preview', columns: ['Event', 'What happens', 'Entry or message', 'How'], rows: entries }] };
  },
};
function minusBusiness(iso, n) {
  const d = new Date(`${iso}T12:00:00`);
  let left = n;
  while (left > 0) {
    d.setDate(d.getDate() - 1);
    if (![0, 6].includes(d.getDay())) left -= 1;
  }
  return d.toISOString().slice(0, 10);
}
const cpByCode = cpByShort;
export const workday = () => {
  const d = new Date();
  while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const cpId = cpByShort;

/* ---------- seeds ---------- */
const tiers = (...list) => list.map(([cpType, pair, from, to, margin, max]) => ({ cpType, pair, from, to, margin, max }));
const FI = 'Financial Institution';
const ACT = { FX_SPOT: 'ACT_FX_SPOT_01', FX_FORWARD: 'ACT_FX_FWD_01', FX_SWAP: 'ACT_FX_SWAP_01', FX_NDF: 'ACT_FX_NDF_01', FX_NDS: 'ACT_FX_NDS_01' };
const CFT = { FX_SPOT: 'CFT_FX_SPOT', FX_FORWARD: 'CFT_FX_FWD', FX_SWAP: 'CFT_FX_SWAP', FX_NDF: 'CFT_FX_NDF', FX_NDS: 'CFT_FX_NDS' };
const S = (id, status, o, more) => {
  const type = o.type;
  const v = fillPolicy(fxDef, { ...fxDef.blank(), description: '', from: '2026-01-05', rateSource: 'MKT_FX_RATES_01', signs: ['Treasury', 'Finance'], confirm: 'MT300', actTemplate: ACT[type], cft: CFT[type], liquidation: type === 'FX_NDF' ? ['Cash settlement'] : ['Offsetting deal'], minLiq: '100000', amendable: ['Counterparty SSI', 'Deal notes'], changeAfter: 'New confirmation', ...o });
  return seeded(id, status, v, { signs: v.signs, ...more });
};
const seed = () => [
  S('PRD-000301', 'Active', { code: 'FX_SPOT_INTERBANK', name: 'Interbank Spot', type: 'FX_SPOT', cpTypes: [FI, 'Central Bank'], pairs: ['USD/NGN', 'EUR/USD', 'GBP/USD'], tiers: tiers([FI, 'USD/NGN', '0', '', '1.00', '2.00'], [FI, 'EUR/USD', '0', '', '0.0005', '0.0010'], [FI, 'GBP/USD', '0', '', '0.0005', '0.0010'], ['Central Bank', 'USD/NGN', '0', '', '0.00', '0.00']) }, { version: 3 }),
  S('PRD-000302', 'Active', { code: 'FX_FWD_CORP', name: 'Corporate Outright Forward', type: 'FX_FORWARD', cpTypes: ['Corporate'], pairs: ['USD/NGN', 'EUR/USD'], brokenAllowed: true, tiers: tiers(['Corporate', 'USD/NGN', '0', '1000000', '8.00', '10.00'], ['Corporate', 'USD/NGN', '1000000', '', '6.00', '10.00'], ['Corporate', 'EUR/USD', '0', '', '0.0020', '0.0030']) }),
  S('PRD-000303', 'Active', { code: 'FX_SWAP_INTERBANK', name: 'Interbank Swap', type: 'FX_SWAP', cpTypes: [FI], pairs: ['USD/NGN', 'EUR/USD', 'GBP/USD'], tiers: tiers([FI, 'USD/NGN', '0', '', '1.50', '2.50'], [FI, 'EUR/USD', '0', '', '0.0005', '0.0010'], [FI, 'GBP/USD', '0', '', '0.0005', '0.0010']) }, { version: 2 }),
  S('PRD-000304', 'Active', { code: 'FX_NDF_INTERBANK', name: 'Interbank NDF', type: 'FX_NDF', cpTypes: [FI], pairs: ['USD/NGN'], from: '2026-11-02', fixSource: 'FMDQ_NAFEX', settleCcy: 'USD', tiers: tiers([FI, 'USD/NGN', '0', '', '2.00', '4.00']) }),
  S('PRD-000305', 'Active', { code: 'FX_SPOT_CORP', name: 'Corporate Spot', type: 'FX_SPOT', cpTypes: ['Corporate', 'SME'], pairs: ['USD/NGN', 'EUR/USD', 'GBP/USD'], confirm: 'Email', tiers: tiers(['Corporate', 'USD/NGN', '0', '', '4.00', '10.00'], ['Corporate', 'EUR/USD', '0', '', '0.0020', '0.0040'], ['Corporate', 'GBP/USD', '0', '', '0.0020', '0.0040'], ['SME', 'USD/NGN', '0', '', '5.00', '10.00']) }),
  S('PRD-000306', 'Pending approval', { code: 'FX_FWD_SME', name: 'SME Outright Forward', type: 'FX_FORWARD', cpTypes: ['SME'], pairs: ['USD/NGN'], confirm: 'Email', tiers: tiers(['SME', 'USD/NGN', '0', '', '9.00', '12.00']) }),
  S('PRD-000307', 'Active', { code: 'FX_NDS_INTERBANK', name: 'Interbank NDS', type: 'FX_NDS', cpTypes: [FI], pairs: ['USD/NGN'], fixSource: 'FMDQ_NAFEX', settleCcy: 'USD', tiers: tiers([FI, 'USD/NGN', '0', '', '2.00', '4.00']) }),
  S('PRD-000308', 'Draft', { code: 'FX_FWD_RETAIL', name: 'Retail Outright Forward', type: 'FX_FORWARD', cpTypes: ['Individual'], pairs: ['USD/NGN'], from: '2026-12-15', confirm: '', tiers: [] }),
];
export const fxStore = createProductStore({ seed, newId: (_v, all) => nextId('PRD-', 6, all.filter((r) => r.id.startsWith('PRD-0003')), 301), def: () => fxDef });
fxDef.store = fxStore;
export { allFields };
