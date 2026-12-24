// Configuration › Products › Foreign Exchange (FX product review, 1 Dec 2026: settings other parts of Egora own are off
// the product — Rules Engine, workflow, calendars and currencies, notifications, the SWIFT engine, the posting engine)
import { ArrowLeftRight } from 'lucide-react';
import { addBusinessDays, addMonths, rollDate } from '../dealMath.js';
import { cptySsis } from '../../config/dealFamilies.js';
import { domainById, valueName } from '../domains.js';
import { rateStore } from '../rates/store.js';
import { CODE_RE, PRODUCTS_BASE, TYPE_INFO, allProductsPath, categoryTypeOptions, confirmField, whoseSsiField, allFields, createProductStore, f, fillPolicy, isBlank, lk, money, nextId, num, refStatus, round, seeded, show, today } from './core.js';
import { FIXING_SOURCES, LK_FIXING, LK_PAIRS, LK_RATE_SOURCE, METHOD_INFO_CASH, RATE_SOURCES, calendarOf, cashMethods, cpByShort, cpShort, cpTypeOf, pairOk, pairOf } from './refs.js';

/* ---------- FX scope and pricing (16 Dec 2026 review) ---------- */
// FX deals are with these three counterparty types only
export const FX_CP_TYPES = ['Financial Institution', 'Central Bank', 'Corporate'];
// Reference Rate: the benchmark pricing starts from, one of the FX rate types set up in Rates › Rate Types
const fxRateTypes = () =>
  (rateStore.get()?.types ?? [])
    .filter((t) => ['FX fixing', 'Derived'].includes(t.family) && / per /.test(t.unit ?? ''))
    .map((t) => ({ id: t.key, name: t.name, family: t.family, unit: t.unit, status: t.state === 'ACTIVE' ? 'Active' : 'Inactive' }));
export const LK_REF_RATE = lk('Reference Rate', fxRateTypes, {
  label: (r) => r.name,
  describe: (r) => `${r.family} · ${r.unit}`,
  columns: [{ key: 'id', header: 'Rate Type' }, { key: 'name', header: 'Name' }, { key: 'family', header: 'Family' }, { key: 'status', header: 'Status' }],
});
const refRateName = (key) => fxRateTypes().find((t) => t.id === key)?.name ?? key;

/* ---------- FX Type: the bank's own list (Static Data › Domain Data › fxType), each mapped to one of Egora's engines ---------- */
export const fxTypes = () => (domainById('fxType')?.values ?? []).filter((x) => x.fields).map((x) => ({ code: x.fields.code, name: x.fields.name, engine: x.fields.engine, status: x.status }));
export const fxTypeOf = (code) => fxTypes().find((t) => t.code === code) ?? null;
// the engine that prices and books the product: Spot, Forward, Swap, NDF or NDS
export const engineOf = (v) => fxTypeOf(v?.type)?.engine ?? 'Spot';
export const fxTypeName = (v) => fxTypeOf(v?.type)?.name ?? v?.type ?? '';
export const TENORS = { Spot: ['TOD', 'TOM', 'Spot'], Forward: ['1W', '1M', '2M', '3M', '6M', '9M', '1Y'], Swap: ['1W', '1M', '2M', '3M', '6M', '9M', '1Y'], NDF: ['1M', '2M', '3M', '6M', '9M', '1Y'], NDS: ['1M', '2M', '3M', '6M', '9M', '1Y'] };
export const tenorsOf = (v) => TENORS[engineOf(v)];
// the tenors as the form shows them: full names, not TOD, TOM, 1W… (16 Dec 2026)
export const TENOR_NAMES = { TOD: 'Today', TOM: 'Tomorrow', Spot: 'Spot', '1W': '1 Week', '1M': '1 Month', '2M': '2 Months', '3M': '3 Months', '6M': '6 Months', '9M': '9 Months', '1Y': '1 Year' };
const tenorOptions = (v) => tenorsOf(v).map((t) => ({ value: t, label: TENOR_NAMES[t] ?? t }));
const ORDER = ['TOD', 'TOM', 'Spot', '1W', '1M', '2M', '3M', '6M', '9M', '1Y'];
const spot = (v) => engineOf(v) === 'Spot';
// non-deliverable: an NDF or an NDS
const ndf = (v) => ['NDF', 'NDS'].includes(engineOf(v));
const fixDefaults = { source: 'FMDQ_NAFEX', lag: 2, ccy: 'USD' };

export const fxDef = {
  key: 'fx',
  base: `${PRODUCTS_BASE}/fx`,
  listTo: allProductsPath(),
  title: 'Foreign Exchange',
  one: 'FX product',
  typeLabel: 'FX Type',
  icon: ArrowLeftRight,
  flow: 'summary',
  retire: 'Deactivate',
  policyNew: ['methods', 'ssi', 'realised', 'extRate'],
  policy: {
    minTenor: (v) => tenorsOf(v)[0],
    maxTenor: (v) => tenorsOf(v).at(-1),
    methods: ['SWIFT', 'RTGS'],
    ssi: 'Counterparty',
    realised: 'At settlement',
    extRate: 'Current market rate',
  },
  // Two tabs since the 3 Dec 2026 review took most settings off the product (7 Dec 2026 clean-up): General holds the
  // product, its scope, dates and tenor, and pricing (Mr. Emma: "one screen"); Settlement and Lifecycle holds the rest.
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Product',
          whole: true,
          fields: [
            f.text('code', 'Product Code', { req: true, placeholder: 'e.g. FX_SPOT_SME', info: 'The unique short code for this FX product, such as FX_SPOT_SME. Dealers pick it in deal capture, and deals, charges, limits and reports refer to it. Use capital letters, digits and underscores; it cannot be changed once a deal has been booked on the product.', disabled: (v) => v._codeLocked }),
            f.text('name', 'Product Name', { req: true, placeholder: 'e.g. FX spot – SME' }),
            f.sel('type', 'Product Type', categoryTypeOptions('FX'), { req: true, info: TYPE_INFO }),
            f.text('description', 'Description', { placeholder: 'What this product is for' }),
          ],
        },
        {
          title: 'Scope',
          whole: true,
          fields: [
            f.multi('cpTypes', 'Counterparty Types', FX_CP_TYPES, { req: true }),
            f.looks('pairs', 'Currency Pairs', LK_PAIRS, { req: true, info: 'The currency pairs dealers can trade on this product, such as USD/NGN. Deal capture offers only these pairs, and each brings its spot lag and both currencies’ holiday calendars to set value dates. A pair can be added only when it is active and has its spot lag and calendars set up.' }),
            f.sel('directions', 'Directions', ['Buy', 'Sell', 'Both'], { req: true, info: 'Buy: the bank buys the base currency. Sell: the bank sells it. Both: either.' }),
          ],
        },
        {
          title: 'Dates and Tenor',
          whole: true,
          fields: [
            f.date('from', 'Effective From', { req: true }),
            f.date('to', 'Effective To'),
            f.sel('minTenor', 'Minimum Tenor', (v) => tenorsOf(v)),
            f.sel('maxTenor', 'Maximum Tenor', (v) => tenorsOf(v)),
          ],
        },
        {
          title: 'Pricing',
          whole: true,
          fields: [
            f.look('refRate', 'Reference Rate', LK_REF_RATE, { req: true, info: 'The benchmark rate pricing starts from, taken from Rates › Rate Types (for example USD/NGN market close).' }),
            f.sel('marginMethod', 'Margin Method', ['Rate points', 'Percent of rate', 'Fixed amount'], { req: true, info: 'How the margin the Rules Engine sets is applied' }),
            f.sel('points', 'Forward Points Source', ['Pair forward points curve'], { req: true, when: (v) => !spot(v) }),
            f.sel('broken', 'Broken-date Method', ['Linear by days', 'Flat to nearest tenor'], { req: true, when: (v) => !spot(v) }),
          ],
        },
        {
          // the Rate Source is there for currency revaluation (16 Dec 2026)
          title: 'Revaluation',
          whole: true,
          fields: [f.look('rateSource', 'Rate Source', LK_RATE_SOURCE, { req: true, info: 'Where the rates used to revalue this product’s currency positions come from.' })],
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
            f.multi('methods', 'Settlement Methods', (v) => cashMethods(v.methods ?? []), { info: METHOD_INFO_CASH }),
            whoseSsiField(), // Counterparty is selected by default on a new product
            confirmField('FX'),
          ],
        },
        {
          title: 'NDF Settings',
          whole: true,
          fields: [
            f.look('fixSource', 'Fixing Source', LK_FIXING, { when: (v) => ndf(v), info: 'The published rate used to settle a non-deliverable deal, such as FMDQ NAFEX. On the fixing date Egora reads this rate to work out the difference that is paid in the settlement currency. Leave it blank to use the currency pair’s own default fixing source.' }),
            f.sel('settleCcy', 'Settlement Currency', (v) => [...new Set((v.pairs ?? []).flatMap((p) => p.split('/')))], { when: (v) => ndf(v) }),
          ],
        },
        {
          // Accounting Template, Revaluation and Profit Centre are off the product (3 Dec 2026 review): the posting engine
          // owns them. Realised P&L, the one accounting setting left, sits here rather than on a tab of its own.
          title: 'Lifecycle',
          whole: true,
          fields: [
            f.sel('liquidation', 'Liquidation Method', ['Average', 'FIFO', 'LIFO'], { info: 'How the deals being liquidated are matched: weighted average cost, first in first out, or last in first out' }),
            f.sel('realised', 'Realised P&L', ['At settlement', 'At trade date']),
            f.sel('extRate', 'Extension Rate Basis', ['Current market rate'], { info: 'The rate used when a forward deal is extended to a later date. Egora prices the extension at today’s market rate, so the profit or loss to date is recognised rather than rolled into the new date. Extending at the old deal rate (a historical rate) is not allowed.', na: (v) => (spot(v) ? 'n/a: spot' : null) }),
          ],
        },
        { title: 'Additional Information', whole: true, fields: [f.kv('attributes', 'Additional Information')] },
      ],
    },
  ],
  blank: () => {
    const v = { code: '', name: '', type: 'FX_SPOT', cpTypes: [], pairs: [], from: today(), to: '', directions: 'Both', signs: [], description: '', rateSource: '', refRate: '', points: 'Pair forward points curve', broken: 'Linear by days', marginMethod: 'Rate points', minTenor: '', maxTenor: '', methods: [], ssi: 'Counterparty', confirm: [], fixSource: '', settleCcy: '', realised: '', liquidation: '', extRate: '' };
    return fillPolicy(fxDef, v, fxDef.policyNew);
  },
  sample: () => ({ attributes: [{ key: 'Desk reference', value: 'FXD-SPOT-01' }], code: 'FX_SPOT_CORP_02', name: 'Corporate Spot (branch desk)', cpTypes: ['Corporate'], pairs: ['USD/NGN'], signs: ['Treasury'], description: 'Spot deals booked by the branch desk', rateSource: 'FMDQ', refRate: 'FX.USDNGN.CLOSE', liquidation: 'Average' }),
  onChange(key, val, v) {
    const p = {};
    if (key === 'type') {
      const next = { ...v, type: val };
      const engine = engineOf(next);
      p.minTenor = tenorsOf(next).includes(v.minTenor) ? v.minTenor : '';
      p.maxTenor = tenorsOf(next).includes(v.maxTenor) ? v.maxTenor : '';
      if (engine === 'Spot') Object.assign(p, { extRate: '' });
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
    if ((v.pairs ?? []).some((p) => !pairOk(p))) e.pairs = 'Currency pair is inactive or missing spot lag or calendars (FXC-003)';
    if (v.to && v.from && v.to <= v.from) e.to = 'Effective To must be after Effective From';
    if ((v.description ?? '').length > 250) e.description = 'Keep it to 250 characters';
    const list = tenorsOf(v);
    if (v.minTenor && !list.includes(v.minTenor)) e.minTenor = 'Not a tenor for this FX Type';
    if (v.maxTenor && !list.includes(v.maxTenor)) e.maxTenor = 'Not a tenor for this FX Type';
    else if (v.minTenor && v.maxTenor && ORDER.indexOf(v.maxTenor) < ORDER.indexOf(v.minTenor)) e.maxTenor = 'Must not be shorter than the Minimum Tenor';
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
  hero: (r) => ({ tag: r.v.code, title: r.v.name, subtitle: fxTypeName(r.v) }),
  facts: (r, deals) => [['Currency pairs', r.v.pairs.length > 2 ? `${r.v.pairs[0]} +${r.v.pairs.length - 1}` : r.v.pairs.join(', ')], ['Effective from', r.v.from, 'date'], ['Version', `v${r.version} · ${deals} ${deals === 1 ? 'deal' : 'deals'}`], ['Last updated', r.updatedAt, 'date']],
  retireMsg: (r, d) => `Effective To will be updated to ${d}. ${r.v.code} will no longer be available in deal capture.`,
  retireValues: () => ({ to: today() }),
  signs: () => [], // Required Sign-offs is off the product (7 Dec 2026): approval is the product's workflow approval
  engine: (v) => `${fxTypeName(v)} · ${engineOf(v)} engine`,
  refs: (v) => [
    { name: `FX Type ${v.type}`, status: fxTypeOf(v.type)?.status ?? 'Missing' },
    ...v.pairs.map((p) => ({ name: `Currency pair ${p}`, status: pairOf(p)?.status ?? 'Missing' })),
    ...[...new Set(v.pairs.flatMap((p) => p.split('/')))].map((c) => ({ name: `${c} calendar`, status: calendarOf(c) ? 'Active' : 'Missing' })),
    { name: `Rate source ${v.rateSource}`, status: refStatus(RATE_SOURCES, v.rateSource) },
    ...(spot(v) ? [] : v.pairs.map((p) => ({ name: `Forward points curve ${p}`, status: 'Active' }))),
    ...(ndf(v) ? [{ name: `Fixing source ${v.fixSource || `${fixDefaults.source} (pair default)`}`, status: refStatus(FIXING_SOURCES, v.fixSource || fixDefaults.source) }] : []),
  ],
  readiness: (v) => (ndf(v) ? [{ text: v.fixSource ? `NDF settings: fixing source ${v.fixSource}` : 'NDF settings: the pair’s default fixing', ok: true }] : []),
  submitCode: 'FXC-008',
  task: { subject: 'FX product', from: 'Product Manager' },
};

/* ---------- simulation ---------- */
const MARKET = { 'USD/NGN': [1520, 20], 'EUR/USD': [1.0842, 0.0021], 'GBP/USD': [1.2711, 0.0018], 'USD/EUR': [0.9223, -0.0018], 'USD/JPY': [151.2, -0.42], 'USD/CHF': [0.8841, -0.0021], 'EUR/GBP': [0.853, 0.0012], 'GBP/EUR': [1.1723, -0.0016] };
const MONTHS = { '1W': 0.25, '1M': 1, '2M': 2, '3M': 3, '6M': 6, '9M': 9, '1Y': 12 };
// Margin Tiers are off the product (3 Dec 2026 review): the Rules Engine sets the margin. No product gives a tier any
// more, so a deal opens on margin 0 unless a rule sets it (data/products/link.js → fxTier gives `{ none: true }`).
export const tierFor = () => undefined;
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
        f.sel('tenor', 'Tenor', (d, p) => tenorsOf(p ?? {}), { req: true }),
        f.date('brokenDate', 'Broken Date', { when: (d) => d.tenor === 'Broken', req: true }),
        f.ro('valueDate', 'Value Date', (d) => (d.tradeDate && d.pair ? show({ type: 'date', key: 'x' }, {}, valueDateOf(d, d.pair)) : '—')),
      ],
    },
  ],
  sample(v) {
    const want = v.cpTypes[0];
    const pick = { 'Financial Institution': 'ZENITH', 'Central Bank': 'CBN', Corporate: 'DANGOTE' }[want] ?? 'ZENITH';
    const t = tenorsOf(v);
    return { cpty: cpByCode(pick), direction: v.directions === 'Buy' ? 'buys' : 'sells', pair: v.pairs[0] ?? '', amount: '1,000,000.00', tradeDate: workday(), tenor: spot(v) ? 'Spot' : t.includes('6M') ? '6M' : t[0], brokenDate: '' };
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
    const dirOk = v.directions === 'Both' || (v.directions === 'Sell') === sells;
    c('Deal event', dirOk, dirOk ? 'The direction is allowed' : 'The direction is not allowed', null, 'Use an allowed direction, or change Directions on General.');
    c('Dates', pairOk(d.pair), pairOk(d.pair) ? `${d.pair} is active with calendars` : `${d.pair} is inactive or has no calendar`, 'FXC-003', 'Set up and activate a holiday calendar for that currency in Static Data › Holiday Calendars.');
    const list = tenorsOf(v);
    const lo = list.indexOf(v.minTenor || list[0]);
    const hi = list.indexOf(v.maxTenor || list.at(-1));
    const at = list.indexOf(d.tenor);
    const tenorOk = at >= lo && at <= hi;
    c('Dates', tenorOk, tenorOk ? 'The tenor is in range' : 'The tenor is outside the product’s range', 'FXD-002', 'Use a tenor inside the range, or change Minimum and Maximum Tenor on General › Dates and Tenor.');
    const weekend = [0, 6].includes(new Date(`${vd}T12:00:00`).getDay());
    c('Dates', !weekend && Boolean(vd), weekend ? 'The value date is not a business day' : `The value date is a business day in ${base} and ${quote}`, 'FXD-001', 'Use a trade date or a broken date that gives a business day.');
    c('Amount', amount > 0, amount > 0 ? 'The amount is above zero' : 'Enter an amount above zero', 'FXD-003', 'Amount limits are rules in the Rules Engine.');
    const m = MARKET[d.pair];
    c('Pricing', Boolean(m), m ? 'A rate and forward points are available' : `No rate for ${d.pair}`, null, 'Pick a pair the rate source quotes.');
    const ssi = cptySsis(d.cpty, sells ? quote : base).length > 0;
    c('Counterparty', ssi, ssi ? 'The counterparty has an SSI' : 'No SSI for the counterparty', 'FXD-007', 'Add an SSI for this counterparty and currency in Configuration › Settlement › SSI.');
    if (ndf(v)) {
      const src = v.fixSource || fixDefaults.source;
      c('Pricing', refStatus(FIXING_SOURCES, src) === 'Active', `Fixing source ${src}`, 'FXC-005', 'Pick an active fixing source.');
    }

    const dp = quote === 'NGN' ? 2 : 4;
    const [mid, perMonth] = m ?? [0, 0];
    const pts = spot(v) ? 0 : round(perMonth * (MONTHS[d.tenor] ?? 0), dp);
    const dealer = round(mid + pts, dp);
    const raw = 0; // the margin comes from the Rules Engine; this simulation shows the rate before it
    const margin = v.marginMethod === 'Percent of rate' ? round((dealer * raw) / 100, dp) : v.marginMethod === 'Fixed amount' ? round(amount ? raw / amount : 0, 6) : raw;
    const cust = round(dealer + (sells ? margin : -margin), dp);
    const n = (x) => money(x, dp);
    const fixing = vd ? minusBusiness(vd, fixDefaults.lag) : '';
    const prices = [
      [`Spot rate (${refRateName(v.refRate) || 'reference rate'})`, n(mid), `Reference rate, ${d.pair}`],
      ...(spot(v) ? [] : [[`${d.tenor} forward points`, n(pts), d.tenor === 'Broken' ? 'Interpolation between tenors' : `Pair forward points curve, ${d.tenor} tenor`]]),
      ...(['Swap', 'NDS'].includes(engine) ? [['Near leg rate (spot)', n(mid), 'The near leg settles at spot']] : []),
      ['Dealer rate', n(dealer), spot(v) ? 'Spot rate, no forward points' : `Spot ${n(mid)} + points ${n(pts)}`],
      ['Margin', n(margin), `Set by the Rules Engine (${v.marginMethod.toLowerCase()}); 0 in this simulation`],
      ['Customer rate', n(cust), `Dealer rate ${sells ? '+' : '−'} margin (the bank ${sells ? 'sells' : 'buys'} ${base})`],
      [`Customer ${sells ? 'pays' : 'receives'} (${quote})`, money(round(amount * cust)), `${base} ${money(amount)} × ${n(cust)}`],
      [`Margin income (${quote})`, money(round(amount * margin)), `${base} ${money(amount)} × ${n(margin)}`],
      ...(ndf(v) ? [['Fixing date', show({ type: 'date', key: 'x' }, {}, fixing), `${fixDefaults.lag} business days before the value date, from the fixing source`], ['Settlement currency', v.settleCcy || fixDefaults.ccy, 'From the product’s NDF settings']] : []),
    ];
    const q = money(round(amount * cust));
    const entries = [
      ['E01', 'Deal booked', `Memo: Dr FX ${sells ? 'sold' : 'bought'} ${base} ${money(amount)} / Cr commitment ${quote} ${q}`, 'Posting engine'],
      ['E02', 'Confirmation', [].concat(v.confirm ?? []).filter(Boolean).length ? `${[].concat(v.confirm).filter(Boolean).map((c) => valueName('confirmationMethod', c)).join(' and ')} to ${cpShort(d.cpty)}` : 'No confirmation method set', 'Confirmation Method'],
      ...(ndf(v) ? [['E11', 'Fixed', `Difference against ${v.fixSource || fixDefaults.source}`, 'NDF settings'], ['E12', 'Cash settled', `Net ${v.settleCcy || fixDefaults.ccy} on the value date`, 'Cash settlement']] : [['E05', 'Settled', `${sells ? 'Pay' : 'Receive'} ${base} ${money(amount)}, ${sells ? 'receive' : 'pay'} ${quote} ${q}`, `${(v.methods ?? []).join(', ')}`]]),
      ['E07', 'Revalued', 'As set up in the posting engine', 'Posting engine'],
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
const FI = 'Financial Institution';
const S = (id, status, o, more) => {
  const type = o.type;
  const v = fillPolicy(fxDef, { ...fxDef.blank(), description: '', from: '2026-01-05', rateSource: 'FMDQ', refRate: 'FX.USDNGN.CLOSE', signs: ['Treasury', 'Finance'], confirm: ['SWIFT'], liquidation: 'Average', ...o });
  return seeded(id, status, v, { signs: v.signs, ...more });
};
const seed = () => [
  S('PRD-000301', 'Active', { code: 'FX_SPOT_INTERBANK', name: 'Interbank Spot', type: 'FX_SPOT', cpTypes: [FI, 'Central Bank'], pairs: ['USD/NGN', 'EUR/USD', 'GBP/USD'] }, { version: 3 }),
  S('PRD-000302', 'Active', { code: 'FX_FWD_CORP', name: 'Corporate Outright', type: 'FX_FORWARD', cpTypes: ['Corporate'], pairs: ['USD/NGN', 'EUR/USD'] }),
  S('PRD-000303', 'Active', { code: 'FX_SWAP_INTERBANK', name: 'Interbank Swap', type: 'FX_SWAP', cpTypes: [FI], pairs: ['USD/NGN', 'EUR/USD', 'GBP/USD'] }, { version: 2 }),
  S('PRD-000304', 'Active', { code: 'FX_NDF_INTERBANK', name: 'Interbank NDF', type: 'FX_NDF', cpTypes: [FI], pairs: ['USD/NGN'], from: '2026-11-02', fixSource: 'FMDQ_NAFEX', settleCcy: 'USD' }),
  S('PRD-000305', 'Active', { code: 'FX_SPOT_CORP', name: 'Corporate Spot', type: 'FX_SPOT', cpTypes: ['Corporate'], pairs: ['USD/NGN', 'EUR/USD', 'GBP/USD'], confirm: ['SWIFT', 'EMAIL'] }),
  S('PRD-000306', 'Pending approval', { code: 'FX_FWD_CORP_GBP', name: 'Corporate Outright (GBP)', type: 'FX_FORWARD', cpTypes: ['Corporate'], pairs: ['GBP/USD'], confirm: ['EMAIL'] }),
  S('PRD-000307', 'Active', { code: 'FX_NDS_INTERBANK', name: 'Interbank NDS', type: 'FX_NDS', cpTypes: [FI], pairs: ['USD/NGN'], fixSource: 'FMDQ_NAFEX', settleCcy: 'USD' }),
  S('PRD-000308', 'Draft', { code: 'FX_FWD_CBN', name: 'Central Bank Outright', type: 'FX_FORWARD', cpTypes: ['Central Bank'], pairs: ['USD/NGN'], from: '2026-12-15', confirm: [] }),
];
export const fxStore = createProductStore({ seed, newId: (_v, all) => nextId('PRD-', 6, all.filter((r) => r.id.startsWith('PRD-0003')), 301), def: () => fxDef });
fxDef.store = fxStore;
export { allFields };
