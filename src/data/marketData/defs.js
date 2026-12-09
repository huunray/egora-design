// Configuration › Market Risks › Market Data Governance: the set-up records (EGORA-BRD-MDG-001 SCR-01 and SCR-02), on the
// Products engine (stepper form, list, view, four-eyes approval in Home › My Work).
import { CandlestickChart, Cable, FileStack, SlidersHorizontal } from 'lucide-react';
import { createProductStore, f, isBlank, lk, nextId, num, seeded } from '../products/core.js';
import { LK_ENTITY, bankEntities } from '../products/refs.js';
import { debtProductStore, instrumentStore } from '../products/debt.js';
import { MDG_BASE, mdgTab } from '../../config/marketRisk.js';

/* ---------- lists (bank-maintained; shipped values) ---------- */
export const DATA_TYPES = ['FX spot rate', 'FX forward points', 'FX fixing', 'Money market rate', 'OIS or swap rate', 'Rate index fixing', 'Bill discount rate', 'Bill or bond yield', 'Bond price (clean)'];
export const TERM_TYPES = ['FX forward points', 'Money market rate', 'OIS or swap rate'];
export const RATE_SETS = ['OFFICIAL', 'INTERBANK', 'MARKET', 'FIXING', 'INTERNAL'];
export const DATA_CLASSES = ['Official EOD', 'Intraday'];
export const SIDES = ['Bid', 'Mid', 'Ask'];
export const TENORS = ['ON', '1W', '1M', '2M', '3M', '6M', '9M', '1Y', '2Y', '5Y', '10Y'];
export const ITEM_GROUPS = ['FX rates', 'Securities', 'Interest rates', 'Rate indices'];
export const OWNERS = ['Market Data Owner (Middle Office)', 'Head of Treasury Ops', 'Market Risk'];
export const SOURCE_TYPES = ['Feed', 'File', 'Manual', 'Internal'];
export const CHANNELS = ['API stream', 'SFTP pickup', 'Upload on Workbench'];
const UNITS = { 'FX spot rate': ['Rate'], 'FX fixing': ['Rate'], 'FX forward points': ['Points'], 'Bond price (clean)': ['Price per 100'] };
const unitsOf = (v) => UNITS[v.dataType] ?? ['Percent p.a.', 'Rate'];
const DECIMALS = { 'FX spot rate': '4', 'FX fixing': '4', 'FX forward points': '2', 'Bond price (clean)': '3' };
export const isTerm = (v) => TERM_TYPES.includes(v.dataType);
export const isIndex = (v) => v.dataType === 'Rate index fixing';
const PAIRS = ['USD/NGN', 'EUR/NGN', 'GBP/NGN', 'CNY/NGN', 'EUR/USD', 'GBP/USD'];
const INDICES = ['NGN.NIBOR', 'NGN.NITTY', 'SOFR', 'SONIA', 'EURIBOR'];
const CALENDARS = [
  { id: 'NGLA', name: 'Nigeria (Lagos) business days' },
  { id: 'USNY', name: 'United States (New York) business days' },
  { id: 'GBLO', name: 'United Kingdom (London) business days' },
  { id: 'TARGET', name: 'Euro TARGET2 days' },
];
export const LK_CALENDAR = lk('Calendar', () => CALENDARS.map((c) => ({ ...c, status: 'Active' })));
const isins = () => instrumentStore.getAll().map((r) => r.v.isin).filter(Boolean);
// the underlying by data type: a pair, a currency or index, or a debt issue (MDG-004: Active only)
const underlyings = (v) => {
  if (['FX spot rate', 'FX forward points', 'FX fixing'].includes(v.dataType)) return PAIRS.map((id) => ({ id, name: 'Currency pair', status: 'Active' }));
  if (['Bond price (clean)', 'Bill discount rate', 'Bill or bond yield'].includes(v.dataType)) return [...new Set([...isins(), 'NGFGN2026009'])].map((id) => ({ id, name: 'Debt issue', status: id === 'NGFGN2026009' ? 'Inactive (matured)' : 'Active' }));
  return [...['NGN', 'USD', 'GBP', 'EUR'].map((id) => ({ id, name: 'Currency', status: 'Active' })), ...INDICES.map((id) => ({ id, name: 'Index', status: 'Active' }))];
};
const entityName = (id) => bankEntities().find((e) => e.id === id)?.shortName ?? id;
export const defaultEntity = () => bankEntities()[0]?.id ?? '';

/* ---------- SCR-02A sources ---------- */
export const sourceDef = {
  key: 'mdSource',
  base: `${MDG_BASE}/sources`,
  listTo: mdgTab('sources'),
  title: 'Sources',
  one: 'Market data source',
  icon: Cable,
  flow: 'classic',
  retire: 'Deactivate',
  tabs: [
    {
      id: 'source',
      label: 'Source Details',
      sections: [
        {
          title: 'Source Details',
          fields: [
            f.text('code', 'Source Code', { req: true, info: 'The short name that identifies this data provider across Egora. Market data items name it in their ranked sources, and the Workbench and audit trail show it against every value it delivers. It is locked once any item uses it, so the record of where each rate came from stays traceable. Use capitals, digits and underscore.' }),
            f.text('name', 'Name', { req: true }),
            f.sel('type', 'Source Type', SOURCE_TYPES, { req: true, info: 'How values arrive from this provider: a live Feed, a delivered File, Manual keying on the Workbench, or Internal (worked out inside Egora). The type decides which of the fields below apply and how the daily load collects the values. The shipped MANUAL source is always kept, so a value can still be keyed when every other source fails.' }),
            f.sel('channel', 'Channel', CHANNELS, { req: (v) => v.type !== 'Internal', na: (v) => (v.type === 'Internal' ? 'n/a: internal' : null) }),
            f.text('template', 'File Template', { req: (v) => v.type === 'File', na: (v) => (v.type === 'File' ? null : 'n/a: files only'), info: 'The column layout Egora expects in this provider’s files: which column holds the code, the value and the date. Every file picked up or uploaded from this source is read against it. A file that does not match the layout is rejected, so none of its values reach the day set until a correct file is loaded.' }),
            f.text('codeField', 'Code Field', { req: (v) => ['Feed', 'File'].includes(v.type), na: (v) => (['Feed', 'File'].includes(v.type) ? null : 'n/a'), info: 'Where the provider’s own code for each rate or price sits in a feed message or file line, such as a column name or feed field. Egora reads it to match every incoming value to the market data item that maps that vendor code. If it points to the wrong place, values land under Unmapped on the Workbench instead of on their items.' }),
            f.text('arrival', 'Expected Arrival', { req: true, info: 'The time of day, in the entity’s time zone, by which this provider normally delivers its closing values, or Continuous for a streaming feed. The Workbench measures lateness from this time, and each item’s wait minutes are added to it before Egora stops waiting and falls back to the next ranked source.' }),
            f.look('days', 'Arrival Days', LK_CALENDAR, { req: true, info: 'The business-day calendar on which this provider is expected to deliver. Egora only watches for this source’s values on those days. On a holiday in this calendar no delivery is expected, so the source is not flagged late and no fallback or alert is raised.' }),
            f.sel('usage', 'Usage Restriction', ['Internal use only', 'No redistribution', 'Unrestricted'], { info: 'What the provider’s licence lets the bank do with these values: use them only internally, use them but not pass them on, or use them freely. It is kept on the source so operations and reporting teams can check it before any of these values leave the bank, for example in client rate sheets or published reports.' }),
            f.text('contact', 'Support Contact'),
          ],
        },
      ],
    },
  ],
  blank: () => ({ code: '', name: '', type: '', channel: '', template: '', codeField: '', arrival: '', days: 'NGLA', usage: 'Internal use only', contact: '' }),
  sample: () => ({ code: 'VENDOR_D', name: 'Bond dealer quotes file (closing mid prices)', type: 'File', channel: 'SFTP pickup', template: 'TPL_DEALER_CSV_V1', codeField: 'Column "ISIN"', arrival: '17:20', days: 'NGLA', usage: 'Internal use only', contact: 'quotes@dealer.example' }),
  onChange: () => ({}),
  validate(v, rec) {
    const e = {};
    if (v.code && !/^[A-Z0-9_]+$/.test(v.code)) e.code = 'Capitals, digits and underscore only';
    else if (v.code && sourceStore.getAll().some((r) => r.id !== rec?.id && r.v.code === v.code)) e.code = 'A source with this code already exists';
    if (rec && rec.v.code !== v.code && itemsUsing(rec.v.code).length) e.code = 'Used by items, so it can’t change';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${r.v.code} ${r.v.name}`,
    columns: [
      { header: 'Code', get: (r) => r.v.code, strong: true },
      { header: 'Type', get: (r) => r.v.type },
      { header: 'Channel', get: (r) => r.v.channel },
      { header: 'Expected', get: (r) => r.v.arrival },
      { header: 'Items Mapped', get: (r) => itemsUsing(r.v.code).length },
      { header: 'Last Received', get: (r) => r.v.lastReceived ?? '—' },
    ],
    filters: [{ key: 'type', label: 'Type', get: (r) => r.v.type }],
  },
  hero: (r) => ({ tag: r.id, title: r.v.code, subtitle: r.v.name }),
  facts: (r) => [['Type', r.v.type], ['Channel', r.v.channel || '—'], ['Expected arrival', r.v.arrival], ['Items mapped', itemsUsing(r.v.code).length]],
  retireMsg: (r) => `${r.v.code} can no longer be ranked on items.`,
  retireBlock: (r) => (r.v.code === 'MANUAL' ? 'MANUAL is shipped and can’t be removed' : itemsUsing(r.v.code, true).length ? 'Used by active items, so it can’t be deactivated (MDG-008)' : null),
  actions: (r, toast) => [{ label: 'Test Connection', onClick: () => toast(r.v.type === 'Manual' ? 'MANUAL has no connection to test' : `${r.v.channel} reachable · last ${r.v.type === 'File' ? 'file' : 'message'} received ${r.v.lastReceived ?? 'none yet'} · nothing loaded`) }],
  task: { subject: 'Market data source', from: 'Market Data Governance', category: 'market-data' },
};
const src = (id, status, v, lastReceived) => seeded(id, status, { usage: 'Internal use only', contact: '', ...v, lastReceived });
export const sourceStore = createProductStore({
  seed: () => [
    src('SRC-000001', 'Active', { code: 'VENDOR_A', name: 'Market data vendor A (streaming rates and prices)', type: 'Feed', channel: 'API stream', template: '', codeField: 'RIC', arrival: 'Continuous, EOD 17:00', days: 'NGLA', contact: 'support@vendor-a.example' }, 'today 17:04'),
    src('SRC-000002', 'Active', { code: 'VENDOR_B', name: 'Market data vendor B (closing file, cross-check)', type: 'File', channel: 'SFTP pickup', template: 'TPL_VENDOR_B_V1', codeField: 'Column "Ticker"', arrival: '17:10', days: 'NGLA' }, 'today 17:12'),
    src('SRC-000003', 'Active', { code: 'MARKET_FILE', name: 'Exchange end-of-day market file (closing rates and prices)', type: 'File', channel: 'SFTP pickup', template: 'TPL_MKT_CSV_V2', codeField: 'Column "Instrument"', arrival: '17:00', days: 'NGLA', contact: 'market-data-support@provider.example' }, 'today 17:09'),
    src('SRC-000004', 'Active', { code: 'MANUAL', name: 'Keyed on the Workbench (reason and source reference)', type: 'Manual', channel: 'Upload on Workbench', template: '', codeField: '', arrival: '-', days: 'NGLA' }, 'today 17:31'),
    src('SRC-000005', 'Inactive', { code: 'VENDOR_C', name: 'Market data vendor C (retired contract)', type: 'Feed', channel: 'API stream', template: '', codeField: 'Symbol', arrival: '17:00', days: 'NGLA' }, '12/11/2026 17:01'),
  ],
  newId: (_v, all) => nextId('SRC-', 6, all, 1),
  def: () => sourceDef,
});
sourceDef.store = sourceStore;
export const activeSources = () => sourceStore.getAll().filter((r) => r.status === 'Active').map((r) => r.v.code);

/* ---------- SCR-01 market data items ---------- */
const SOURCE_COLUMNS = [
  { type: 'sel', key: 'rank', label: 'Rank', options: ['1', '2', '3', 'Check'] },
  { type: 'sel', key: 'source', label: 'Source', options: () => activeSources() },
  { type: 'text', key: 'code', label: 'Vendor Code' },
  { type: 'text', key: 'field', label: 'Vendor Field' },
  { type: 'sel', key: 'side', label: 'Side Mapped', options: (v) => (v.sides?.length ? v.sides : SIDES) },
  { type: 'num', key: 'wait', label: 'Wait (min)' },
  { type: 'sel', key: 'use', label: 'Use', options: ['Primary', 'Fallback', 'Cross-check only'] },
];
export const itemDef = {
  key: 'mdItem',
  base: `${MDG_BASE}/items`,
  listTo: MDG_BASE,
  title: 'Market Data Items',
  one: 'Market data item',
  icon: CandlestickChart,
  flow: 'classic',
  retire: 'Deactivate',
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Item Details',
          fields: [
            f.text('code', 'Item Code', { req: true, info: 'The unique name of this rate or price, for example USDNGN.OFFICIAL.CLOSE. Curves, revaluation, accruals, limits and reports all read the value by this code, and every stored value is filed under it. It is locked once values exist, so history and downstream links never break. Use capitals, digits, dots and underscores.' }),
            f.area('desc', 'Description', { req: true }),
            f.sel('dataType', 'Data Type', DATA_TYPES, { req: true, info: 'The kind of market observation this item holds, such as an FX spot rate, forward points, a deposit rate or a bond price. Choosing it sets the unit and default decimals, decides whether tenors and the rate index details apply, and decides which modules read the item, such as Revaluation, Yield Curves or the Accruals.' }),
            f.look('underlying', 'Underlying', (v) => lk('Underlying', () => underlyings(v), { columns: [{ key: 'id', header: 'Underlying' }, { key: 'name', header: 'Kind' }, { key: 'status', header: 'Status' }] }), { req: true, info: 'What the value is quoted on: a currency pair for FX rates, a currency or rate index for interest rates, or a debt issue (ISIN) for bill and bond prices. Only Active underlyings can be chosen, and the item cannot be activated while its underlying is inactive, for example a matured bond.' }),
            f.sel('rateSet', 'Rate Set', RATE_SETS, { req: true, info: 'Which version of the rate this item carries: OFFICIAL closing rates, INTERBANK dealing rates, MARKET prices, FIXING values or INTERNAL rates. Each module reads the rate set it needs, for example Revaluation reads OFFICIAL FX closes. Only one item may exist for the same underlying, data type, rate set and tenor, so every module finds exactly one value.' }),
            f.sel('dataClass', 'Data Class', DATA_CLASSES, { req: true, info: 'Whether the item carries signed-off end-of-day values or live intraday values. Official EOD values go through the daily day set and checker sign-off, then feed revaluation, accounting, limits and curves. Intraday values serve dealers and deal capture only and never reach revaluation or accounting.' }),
            f.multi('sides', 'Sides Held', SIDES, { req: true, info: 'Which sides of the quote the item stores: Bid, Mid, Ask or a mix. Each source is mapped to one of these sides, and every module reads the side it needs, such as Mid for revaluation. Holding both Bid and Ask switches on the bid-above-ask check and the maximum spread check. At least one side is needed.' }),
            f.sel('unit', 'Unit', unitsOf, { req: true }),
            f.num('decimals', 'Decimals', { info: 'How many decimal places values of this item are held and shown with, for example 4 for FX rates or 2 for forward points. The Workbench, the test view and the modules that show the item use this precision. It is filled in from the data type and can be set from 0 to 10.' }),
            f.multi('tenors', 'Tenors', TENORS, { req: isTerm, na: (v) => (isTerm(v) ? null : 'Single value (no tenors)'), info: 'The maturities this item quotes, such as 1M, 3M and 1Y, for term data like forward points, money market rates and swap rates. One value is expected for each tenor every day, and curve points in Yield Curves read the item at these tenors. Single-value types such as spot rates have no tenors.' }),
            f.look('calendar', 'Calendar', LK_CALENDAR, { req: true }),
            f.looks('entities', 'Legal Entities', LK_ENTITY, { req: true, info: 'The bank’s own booking entities that use this item. The item is collected, checked and signed off in the daily day set of each entity named here, and becomes available to those entities’ curves, revaluation runs, limits and reports.' }),
            f.sel('group', 'Item Group', ITEM_GROUPS, { req: true }),
            f.sel('owner', 'Data Owner', OWNERS, { req: true }),
          ],
        },
        {
          title: 'Rate Index Details',
          fields: [
            f.text('indexCode', 'Index Code', { req: isIndex, na: (v) => (isIndex(v) ? null : 'n/a: rate index fixing only') }),
            f.sel('indexTenor', 'Index Tenor', TENORS, { req: isIndex, na: (v) => (isIndex(v) ? null : 'n/a') }),
            f.sel('dayCount', 'Day Count', ['ACT/365F', 'ACT/360', 'ACT/ACT', '30/360'], { req: isIndex, na: (v) => (isIndex(v) ? null : 'n/a') }),
            f.num('pubLag', 'Publication Lag (BD)', { na: (v) => (isIndex(v) ? null : 'n/a'), info: 'How many business days after the fixing date the index administrator publishes the rate; SOFR, for example, is published one business day later. The Accrual and Cashflow engines use it to know when each fixing is due, so a rate that is simply not yet published is not reported as missing. Set 0 to 5 business days.' }),
            f.text('administrator', 'Administrator', { na: (v) => (isIndex(v) ? null : 'n/a') }),
            f.sel('indexStatus', 'Index Status', ['Active', 'Ceased'], { req: isIndex, na: (v) => (isIndex(v) ? null : 'n/a') }),
            f.text('fallbackIndex', 'Fallback Index', { req: (v) => isIndex(v) && v.indexStatus === 'Ceased', na: (v) => (isIndex(v) ? null : 'n/a'), info: 'The replacement index to use once this index has been ceased by its administrator, as when risk-free rates replaced IBORs. Floating deals and accruals that reference the ceased index read the fallback instead. It is needed when Index Status is Ceased and must name an Active index.' }),
          ],
        },
      ],
    },
    {
      id: 'sources',
      label: 'Sources and Fallback',
      sections: [
        { title: 'Ranked Sources and Vendor Code Mapping', fields: [f.rows('sources', 'Ranked Sources and Vendor Code Mapping', SOURCE_COLUMNS, { req: true, min: 1, info: 'The providers this item takes its value from, in order of preference, with each provider’s own code and field for it. Rank 1 is used when it arrives in time; if it is later than its wait minutes, Egora takes rank 2, then rank 3. A Check row is only compared with the chosen value. A vendor code can map to one item only.' })] },
        {
          title: 'Fallback Rules',
          fields: [
            f.sel('ifAllFail', 'If All Sources Fail', ['Hold as missing (block publication)', 'Carry forward previous approved with warning'], { req: true }),
            f.tick('fallbackApproval', 'Fallback Needs Approval', { info: 'When ticked, any value taken from a lower-ranked source instead of rank 1 is marked as a fallback on the Workbench. The checker must approve each fallback at day-set sign-off before the values are published. Untick it to let fallback values pass without that extra approval.' }),
            f.tick('mixed', 'Mixed Sources per Tenor', { na: (v) => (isTerm(v) ? null : 'n/a (single value)') }),
            f.radio('manual', 'Manual Entry Allowed', ['Only as ranked source', 'Never'], { req: true }),
          ],
        },
      ],
    },
    {
      id: 'validation',
      label: 'Validation',
      sections: [
        {
          title: 'Movement and Freshness',
          fields: [
            f.sel('tolMethod', 'Tolerance Method', ['Percentage vs previous approved', 'Absolute vs previous approved', 'Both'], { req: true }),
            f.num('tolLimit', 'Tolerance Limit (%)', { req: (v) => v.tolMethod !== 'Absolute vs previous approved', na: (v) => (v.tolMethod === 'Absolute vs previous approved' ? 'n/a: absolute only' : null) }),
            f.num('absLimit', 'Absolute Limit', { req: (v) => v.tolMethod !== 'Percentage vs previous approved', na: (v) => (v.tolMethod === 'Percentage vs previous approved' ? 'n/a: percentage only' : null), info: 'The largest move allowed against the previous approved value, in the item’s own unit, for example 15 naira on USD/NGN or 0.50 on a bond price. Every new value is compared with the last approved one; a bigger move is raised as an exception or a hard error, as Breach Severity says.' }),
            f.sel('severity', 'Breach Severity', ['Exception (override allowed)', 'Hard error'], { req: true }),
            f.num('staleAfter', 'Stale After (BD)', { info: 'How many business days a value may stay unchanged before Egora treats it as stale. When the same value keeps arriving for longer than this, the Workbench raises a warning that a user must confirm, which catches frozen feeds and forgotten manual rates.' }),
            f.tick('carryForward', 'Carry Forward on Holiday', { info: 'When ticked, on a holiday in the item’s calendar the last approved value is carried into the day set. Carried values are labelled carry-forward rather than stale, so they raise no false warnings, and modules such as revaluation still find a value for the day.' }),
          ],
        },
        {
          title: 'Value Checks',
          fields: [
            f.num('min', 'Minimum', { info: 'The lowest believable value for this item, used with Maximum as a sanity range. Every incoming value is checked against it; a value outside the range is rejected as a hard error that cannot be overridden, which catches typing mistakes and corrupt feed values. Leave it blank for no lower bound.' }),
            f.num('max', 'Maximum'),
            f.sel('zeroNeg', 'Zero or Negative', ['Not allowed (hard error)', 'Allowed'], { req: true }),
            f.ro('bidAsk', 'Bid / Ask Check', (v) => (v.sides?.includes('Bid') && v.sides?.includes('Ask') ? 'On: bid above ask is a hard error (MDG-023)' : 'n/a (no bid and ask)')),
            f.num('maxSpread', 'Max Bid-Ask Spread (%)', { na: (v) => (v.sides?.includes('Bid') && v.sides?.includes('Ask') ? null : 'n/a'), info: 'The widest gap allowed between bid and ask, as a percentage of the mid. Each time both sides arrive Egora measures the spread; a wider spread is raised as a warning on the Workbench, flagging thin or unreliable quotes for a user to confirm before sign-off.' }),
            f.sel('xsrcSource', 'Cross-Source Check', () => ['None', ...activeSources().filter((s) => s !== 'MANUAL')], { info: 'A second provider used only to check the chosen value, never to supply it. Each day Egora compares the chosen value with this provider’s value; if they differ by more than the Allowed Difference, the value becomes an exception that must be overridden or corrected before sign-off. Choose None to skip the check.' }),
            f.num('xsrcDiff', 'Allowed Difference', { na: (v) => (!v.xsrcSource || v.xsrcSource === 'None' ? 'n/a: no cross-check' : null), info: 'The largest gap accepted between the chosen value and the cross-check provider’s value, in the item’s own unit, for example 2.0000 on USD/NGN. A larger gap turns the value into an exception on the Workbench for investigation. It applies only when a Cross-Source Check provider is chosen.' }),
            f.multi('mandatory', 'Mandatory Tenors', (v) => v.tenors ?? [], { na: (v) => (isTerm(v) ? null : 'n/a (single value)'), info: 'The tenors that must have a value every day for this item. If any of them is missing, it is a hard error for the whole day set, which cannot be published until the gap is filled. Tenors not ticked here may be missing without blocking publication.' }),
          ],
        },
      ],
    },
  ],
  blank: () => ({ code: '', desc: '', dataType: '', underlying: '', rateSet: '', dataClass: 'Official EOD', sides: ['Mid'], unit: '', decimals: '', tenors: [], calendar: 'NGLA', entities: [defaultEntity()].filter(Boolean), group: '', owner: OWNERS[0], indexCode: '', indexTenor: '', dayCount: '', pubLag: '', administrator: '', indexStatus: '', fallbackIndex: '', sources: [], ifAllFail: 'Hold as missing (block publication)', fallbackApproval: true, mixed: true, manual: 'Only as ranked source', tolMethod: 'Percentage vs previous approved', tolLimit: '2.00', absLimit: '', severity: 'Exception (override allowed)', staleAfter: '1', carryForward: true, min: '', max: '', zeroNeg: 'Not allowed (hard error)', maxSpread: '', xsrcSource: 'None', xsrcDiff: '', mandatory: [] }),
  sample: () => ({ code: 'GBPNGN.INTERBANK', desc: 'GBP/NGN live interbank bid and ask for dealers', dataType: 'FX spot rate', underlying: 'GBP/NGN', rateSet: 'INTERBANK', dataClass: 'Intraday', sides: ['Bid', 'Ask'], unit: 'Rate', decimals: '4', group: 'FX rates', sources: [{ rank: '1', source: 'VENDOR_A', code: 'GBPNGN=', field: 'BID/ASK', side: 'Bid', wait: '5', use: 'Primary' }], maxSpread: '0.50' }),
  onChange: (k, x) => (k === 'dataType' ? { unit: unitsOf({ dataType: x })[0], decimals: DECIMALS[x] ?? '4', ...(TERM_TYPES.includes(x) ? {} : { tenors: [], mandatory: [] }) } : {}),
  validate(v, rec) {
    const e = {};
    const others = itemStore.getAll().filter((r) => r.id !== rec?.id);
    if (v.code && !/^[A-Z0-9._]+$/.test(v.code)) e.code = 'Capitals, digits, dot and underscore only';
    else if (v.code && others.some((r) => r.v.code === v.code)) e.code = 'An item with this code already exists (MDG-001)';
    if (rec && rec.v.code !== v.code && rec.status !== 'Draft') e.code = 'Item Code can’t change once values exist (FR-MD-02)';
    const tenorKey = (x) => (x.tenors?.length === 1 ? x.tenors[0] : x.indexTenor || '');
    if (v.underlying && v.dataType && v.rateSet && others.some((r) => ['Active', 'Pending approval'].includes(r.status) && r.v.underlying === v.underlying && r.v.dataType === v.dataType && r.v.rateSet === v.rateSet && tenorKey(r.v) === tenorKey(v))) e.rateSet = 'An item with this underlying, type and rate set already exists (MDG-001)';
    if (!isBlank(v.decimals) && !(num(v.decimals) >= 0 && num(v.decimals) <= 10)) e.decimals = '0 to 10';
    if (!isBlank(v.pubLag) && !(num(v.pubLag) >= 0 && num(v.pubLag) <= 5)) e.pubLag = '0 to 5 business days';
    const rows = v.sources ?? [];
    const ranked = rows.filter((r) => r.rank && r.rank !== 'Check');
    if (rows.some((r) => !r.source || !r.rank || !r.side || !r.use)) e.sources = 'Fill in rank, source, side and use on every row';
    else if (!ranked.length) e.sources = 'At least one ranked source is required (MDG-006)';
    else if (ranked.map((r) => Number(r.rank)).sort().some((n, i) => n !== i + 1)) e.sources = 'Ranks must run 1, 2, 3 with no gaps (FR-MD-07)';
    else if (rows.some((r) => r.rank === 'Check' && ranked.some((x) => x.source === r.source))) e.sources = 'A source can’t be both ranked and cross-check on one item (FR-MD-08)';
    else if (rows.some((r) => r.source !== 'MANUAL' && !r.code)) e.sources = 'Every source except MANUAL needs its vendor code';
    else {
      const clash = rows.find((r) => r.code && others.some((o) => (o.v.sources ?? []).some((x) => x.source === r.source && x.code === r.code && x.field === r.field)));
      if (clash) e.sources = `Vendor code ${clash.code} from ${clash.source} is already mapped to ${others.find((o) => (o.v.sources ?? []).some((x) => x.source === clash.source && x.code === clash.code)).v.code} (MDG-002)`;
    }
    if (!isBlank(v.min) && !isBlank(v.max) && num(v.min) > num(v.max)) e.max = 'Maximum must be at least the minimum';
    if (v.tolMethod !== 'Absolute vs previous approved' && !isBlank(v.tolLimit) && !(num(v.tolLimit) > 0)) e.tolLimit = 'Above 0';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${r.v.code} ${r.v.desc} ${r.v.underlying}`,
    columns: [
      { header: 'Item Code', get: (r) => r.v.code, strong: true },
      { header: 'Data Type', get: (r) => r.v.dataType },
      { header: 'Rate Set', get: (r) => r.v.rateSet },
      { header: 'Class', get: (r) => r.v.dataClass },
      { header: 'Group', get: (r) => r.v.group },
    ],
    filters: [
      { key: 'group', label: 'Item Group', get: (r) => r.v.group },
      { key: 'dataType', label: 'Data Type', get: (r) => r.v.dataType },
    ],
  },
  hero: (r) => ({ tag: r.id, title: r.v.code, subtitle: r.v.desc }),
  facts: (r) => [['Data type', r.v.dataType], ['Underlying', r.v.underlying], ['Rate set / class', `${r.v.rateSet} / ${r.v.dataClass}`], ['Version', `v${r.version}`]],
  // SCR-01D readiness: activation is refused while a check fails (MDG-003)
  readinessOf: (v) => {
    const srcs = sourceStore.getAll();
    const ranked = (v.sources ?? []).filter((x) => x.rank && x.rank !== 'Check');
    const u = underlyings(v).find((x) => x.id === v.underlying);
    return [
      { ok: u?.status === 'Active', text: `Underlying ${v.underlying || '—'} ${u?.status === 'Active' ? 'active' : 'not active (MDG-004)'}` },
      { ok: Boolean(v.calendar), text: `Calendar ${v.calendar || '—'} loaded to 2030` },
      { ok: ranked.length > 0 && ranked.every((x) => srcs.find((s) => s.v.code === x.source)?.status === 'Active'), text: ranked.length ? 'All ranked sources active' : 'No ranked source (MDG-006)' },
      { ok: !itemDef.validate(v, itemStore.getAll().find((r) => r.v.code === v.code)).sources, text: 'Vendor codes unique' },
      { ok: historyDays(v.code) >= 5, text: `Tested on ${historyDays(v.code)} days of history` },
    ];
  },
  readyText: ['Ready to activate', 'Activation is refused while a check fails (MDG-003)'],
  extraTabs: (r) => [
    {
      id: 'test',
      label: 'Last 5 Approved Values',
      sections: [{ title: 'Last 5 approved values (test view with these settings)', columns: ['Date', 'Value', 'Move', 'Result with these settings'], rows: testView(r.v) }],
    },
    {
      id: 'used',
      label: 'Where Used',
      sections: [{ title: 'Where used', columns: ['Consumer', 'Reads', 'Rate set / class'], rows: consumersOf(r.v) }],
    },
  ],
  retireMsg: (r) => `${r.v.code} will stop accepting values; its history is kept.`,
  task: { subject: 'Market data item', from: 'Market Data Governance', category: 'market-data' },
};

// filled in by ops.js (history lives there)
let history = () => [];
export const setHistoryReader = (fn) => (history = fn);
const historyDays = (code) => history(code).length;
function testView(v) {
  const rows = history(v.code).slice(-5);
  return rows.map((h, i) => {
    const prev = rows[i - 1]?.value ?? history(v.code).at(-6)?.value;
    const move = prev ? ((h.value - prev) / prev) * 100 : 0;
    const limit = num(v.tolLimit) ?? Infinity;
    return [h.date, h.value.toFixed(num(v.decimals) ?? 4), `${move >= 0 ? '+' : ''}${move.toFixed(2)}%`, Math.abs(move) > limit ? (v.severity === 'Hard error' ? 'Hard error' : 'Exception') : 'Pass'];
  });
}
function consumersOf(v) {
  const out = [];
  if (v.dataClass === 'Intraday') out.push(['FX Product (deal capture)', 'Live reference rate', `${v.rateSet} / Intraday`], ['Front Office Treasury Reports', 'Intraday rates', `${v.rateSet} / Intraday`]);
  else {
    if (['FX spot rate'].includes(v.dataType) && v.rateSet === 'OFFICIAL') out.push(['Revaluation', 'Official FX closing rate', 'OFFICIAL / Official EOD'], ['Limits', 'Converts exposures', 'OFFICIAL / Official EOD'], ['Accounting and reports', 'Official FX closing rate', 'OFFICIAL / Official EOD']);
    if (['Bond price (clean)', 'Bill discount rate', 'Bill or bond yield'].includes(v.dataType)) out.push(['Revaluation', 'Security price', 'MARKET / Official EOD'], ['Debt Instruments', 'Last official price, read-only', 'MARKET / Official EOD'], ['Collateral Management', 'Security market value (via Revaluation)', 'MARKET / Official EOD']);
    if (TERM_TYPES.includes(v.dataType) || v.dataType === 'Bill or bond yield') out.push(['Yield Curves and Pricing', 'Curve inputs', `${v.rateSet} / Official EOD`]);
    if (v.dataType === 'Rate index fixing') out.push(['Accruals, Amortisation and Accretion Engine', 'Rate index fixings', 'OFFICIAL / Official EOD'], ['Cashflow Engine', 'Rate index fixings', 'OFFICIAL / Official EOD']);
    if (v.dataType === 'FX fixing') out.push(['FX Product (deal capture)', 'NDF fixing', 'FIXING']);
  }
  return out.length ? out : [['Market Risk (after MVP)', 'Time series', 'All / Official EOD']];
}

const base = { calendar: 'NGLA', owner: OWNERS[0], indexCode: '', indexTenor: '', dayCount: '', pubLag: '', administrator: '', indexStatus: '', fallbackIndex: '', ifAllFail: 'Hold as missing (block publication)', fallbackApproval: true, mixed: false, manual: 'Only as ranked source', tolMethod: 'Percentage vs previous approved', tolLimit: '2.00', absLimit: '', severity: 'Exception (override allowed)', staleAfter: '1', carryForward: true, zeroNeg: 'Not allowed (hard error)', maxSpread: '', xsrcSource: 'None', xsrcDiff: '', mandatory: [], tenors: [], sides: ['Mid'] };
const S = (rank, source, code, field, side = 'Mid', wait = '', use = rank === '1' ? 'Primary' : rank === 'Check' ? 'Cross-check only' : 'Fallback') => ({ rank, source, code, field, side, wait, use });
const item = (id, status, v) => seeded(id, status, { ...base, entities: [defaultEntity()].filter(Boolean), ...v }, { version: v.version ?? 1 });
const fx = (pair, set) => ({ dataType: 'FX spot rate', underlying: pair, rateSet: set, dataClass: 'Official EOD', unit: 'Rate', decimals: '4', group: 'FX rates' });
const bond = (isin, tpl = 'TPL_BOND_PRICE') => ({ code: `${isin}.PRICE`, desc: `${isin} clean price used for revaluation`, dataType: 'Bond price (clean)', underlying: isin, rateSet: 'MARKET', dataClass: 'Official EOD', unit: 'Price per 100', decimals: '3', group: 'Securities', min: '20.000', max: '150.000', xsrcSource: 'VENDOR_B', xsrcDiff: '0.100', template: tpl, sources: [S('1', 'VENDOR_A', isin, 'CLOSE_MID', 'Mid', '10'), S('2', 'MARKET_FILE', isin, 'Clean Price', 'Mid', '15'), S('3', 'MANUAL', '', 'Keyed value'), S('Check', 'VENDOR_B', `${isin} Corp`, 'PX_MID')] });
// the curve-input items: [code, type, underlying, rate set, tenor, source code, description]
const CURVE_ITEMS = [
  ...['ON', '1M', '3M', '6M', '1Y'].map((t, i) => [`NGN.DEP.${t}`, 'Money market rate', 'NGN', 'INTERBANK', t, `NGN_DEP_${t}`, `NGN interbank deposit rate, ${t}`, 200 + i]),
  ...['1M', '3M', '6M'].map((t, i) => [`USD.SOFR.${t}`, 'Money market rate', 'USD', 'INTERBANK', t, `USDSOFR${t}=`, `USD SOFR term deposit rate, ${t}`, 210 + i]),
  ...['1Y', '2Y', '3Y'].map((t, i) => [`USD.SOFR.OIS.${t}`, 'OIS or swap rate', 'USD', 'MARKET', t, `USDSOFROIS${t}=`, `USD SOFR OIS par rate, ${t}`, 215 + i]),
  ...['3M', '6M', '1Y', '2Y', '5Y', '10Y'].map((t, i) => [`NGN.GOVT.YLD.${t}`, 'Bill or bond yield', 'NGN', 'MARKET', t, `NGN_GOVT_YLD_${t}`, `FGN government yield, ${t}`, 220 + i]),
  ['NGN.NIBOR.ON', 'Rate index fixing', 'NGN.NIBOR', 'OFFICIAL', 'ON', 'NGN_NIBOR_ON', 'NGN NIBOR overnight fixing', 230],
  ['NGN.NIBOR.1Y', 'Rate index fixing', 'NGN.NIBOR', 'OFFICIAL', '1Y', 'NGN_NIBOR_1Y', 'NGN NIBOR 1-year fixing', 231],
];
const curveItems = () =>
  CURVE_ITEMS.map(([code, dataType, underlying, rateSet, tenor, vendor, desc, n]) =>
    item(`MDI-000${n}`, 'Active', {
      code,
      desc,
      dataType,
      underlying,
      rateSet,
      dataClass: 'Official EOD',
      unit: 'Percent p.a.',
      decimals: '4',
      group: dataType === 'Rate index fixing' ? 'Rate indices' : 'Interest rates',
      ...(TERM_TYPES.includes(dataType) ? { tenors: [tenor], mandatory: [tenor] } : {}),
      ...(dataType === 'Rate index fixing' ? { indexCode: code, indexTenor: tenor, dayCount: 'ACT/365F', pubLag: '0', administrator: 'FMDQ', indexStatus: 'Active' } : {}),
      sources: [S('1', 'MARKET_FILE', vendor, 'Rate', 'Mid', '15'), S('2', 'MANUAL', '', 'Keyed value')],
    })
  );
export const itemStore = createProductStore({
  seed: () => [
    item('MDI-000114', 'Active', { ...fx('USD/NGN', 'OFFICIAL'), code: 'USDNGN.OFFICIAL.CLOSE', desc: 'USD/NGN official closing rate used for revaluation and regulatory returns', min: '500.0000', max: '3000.0000', xsrcSource: 'VENDOR_B', xsrcDiff: '2.0000', version: 3, sources: [S('1', 'MARKET_FILE', 'USDNGN_CLOSE', 'Closing Rate', 'Mid', '15'), S('2', 'VENDOR_A', 'NGNOFC=', 'CLOSE', 'Mid', '10'), S('3', 'MANUAL', '', 'Keyed value'), S('Check', 'VENDOR_B', 'USDNGN OFF Curncy', 'PX_LAST')] }),
    item('MDI-000115', 'Active', { ...fx('USD/NGN', 'INTERBANK'), dataClass: 'Intraday', code: 'USDNGN.INTERBANK', desc: 'USD/NGN live interbank bid and ask for dealers and deal capture', sides: ['Bid', 'Ask'], maxSpread: '0.50', sources: [S('1', 'VENDOR_A', 'NGN=', 'BID/ASK', 'Bid', '5')] }),
    item('MDI-000116', 'Active', { ...fx('USD/NGN', 'FIXING'), dataType: 'FX fixing', code: 'USDNGN.FIXING', desc: 'USD/NGN daily fixing for settling non-deliverable forwards', sources: [S('1', 'VENDOR_A', 'NGNFIX=', 'FIXING', 'Mid', '10'), S('2', 'MANUAL', '', 'Keyed value')] }),
    item('MDI-000117', 'Active', { ...fx('USD/NGN', 'INTERBANK'), dataType: 'FX forward points', code: 'USDNGN.FWD.POINTS', desc: 'USD/NGN forward points by tenor for the FX forward curve', unit: 'Points', decimals: '2', tenors: ['1M', '3M', '6M', '1Y'], mandatory: ['1M', '3M', '6M', '1Y'], mixed: true, tolLimit: '3.00', sources: [S('1', 'VENDOR_A', 'NGNFWD=', 'MID', 'Mid', '10'), S('2', 'VENDOR_B', 'USDNGN FWD Curncy', 'PX_MID', 'Mid', '10')] }),
    item('MDI-000118', 'Active', { ...fx('EUR/NGN', 'OFFICIAL'), code: 'EURNGN.OFFICIAL.CLOSE', desc: 'EUR/NGN official closing rate', min: '500.0000', max: '3500.0000', sources: [S('1', 'MARKET_FILE', 'EURNGN_CLOSE', 'Closing Rate', 'Mid', '15'), S('2', 'MANUAL', '', 'Keyed value')] }),
    item('MDI-000119', 'Active', { ...fx('GBP/NGN', 'OFFICIAL'), code: 'GBPNGN.OFFICIAL.CLOSE', desc: 'GBP/NGN official closing rate', min: '500.0000', max: '4000.0000', sources: [S('1', 'MARKET_FILE', 'GBPNGN_CLOSE', 'Closing Rate', 'Mid', '15'), S('2', 'MANUAL', '', 'Keyed value')] }),
    item('MDI-000131', 'Active', bond('NGFGN2034035')),
    item('MDI-000132', 'Active', bond('NGFGN2033078')),
    item('MDI-000133', 'Active', { ...bond('XS2703150412'), desc: 'XS2703150412 Eurobond clean price used for revaluation' }),
    item('MDI-000134', 'Active', { code: 'NGTB27070902.DISC', desc: 'NGTB27070902 treasury bill discount rate', dataType: 'Bill discount rate', underlying: 'NGTB27070902', rateSet: 'MARKET', dataClass: 'Official EOD', unit: 'Percent p.a.', decimals: '4', group: 'Securities', min: '0.0100', max: '60.0000', template: 'TPL_BILL_DISC', sources: [S('1', 'MARKET_FILE', 'NGTB27070902', 'Discount Rate', 'Mid', '15'), S('2', 'MANUAL', '', 'Keyed value')] }),
    item('MDI-000140', 'Active', { code: 'NGN.NIBOR.3M', desc: 'NGN NIBOR 3-month fixing for floating accruals', dataType: 'Rate index fixing', underlying: 'NGN.NIBOR', rateSet: 'OFFICIAL', dataClass: 'Official EOD', unit: 'Percent p.a.', decimals: '4', group: 'Rate indices', indexCode: 'NGN.NIBOR.3M', indexTenor: '3M', dayCount: 'ACT/365F', pubLag: '0', administrator: 'FMDQ', indexStatus: 'Active', sources: [S('1', 'MARKET_FILE', 'NGN_NIBOR_3M', 'Rate', 'Mid', '15'), S('2', 'MANUAL', '', 'Keyed value')] }),
    item('MDI-000141', 'Active', { code: 'NGN.NIBOR.6M', desc: 'NGN NIBOR 6-month fixing for floating accruals', dataType: 'Rate index fixing', underlying: 'NGN.NIBOR', rateSet: 'FIXING', dataClass: 'Official EOD', unit: 'Percent p.a.', decimals: '4', group: 'Rate indices', indexCode: 'NGN.NIBOR.6M', indexTenor: '6M', dayCount: 'ACT/365F', pubLag: '0', administrator: 'FMDQ', indexStatus: 'Active', sources: [S('1', 'MARKET_FILE', 'NGN_NIB_6M', 'Rate', 'Mid', '15'), S('2', 'MANUAL', '', 'Keyed value')] }),
    item('MDI-000150', 'Pending approval', { code: 'SOFR.ON', desc: 'SOFR overnight fixing for USD floating deals', dataType: 'Rate index fixing', underlying: 'SOFR', rateSet: 'OFFICIAL', dataClass: 'Official EOD', unit: 'Percent p.a.', decimals: '5', group: 'Rate indices', calendar: 'USNY', indexCode: 'SOFR.ON', indexTenor: 'ON', dayCount: 'ACT/360', pubLag: '1', administrator: 'Federal Reserve Bank of New York', indexStatus: 'Active', sources: [S('1', 'VENDOR_A', 'SOFRRATE=', 'FIXING', 'Mid', '10'), S('2', 'MANUAL', '', 'Keyed value')] }),
    // curve inputs read by Yield Curves and Pricing (one item per tenor, as the curves' pillars name them)
    ...curveItems(),
    item('MDI-000120', 'Inactive', { ...bond('NGFGN2026009'), desc: 'NGFGN2026009 clean price (matured)' }),
  ],
  newId: (_v, all) => nextId('MDI-', 6, all, 151),
  def: () => itemDef,
});
itemDef.store = itemStore;
export const itemByCode = (code) => itemStore.getAll().find((r) => r.v.code === code) ?? null;
export const itemsUsing = (code, activeOnly = false) => itemStore.getAll().filter((r) => (!activeOnly || r.status === 'Active') && (r.v.sources ?? []).some((x) => x.source === code));

/* ---------- SCR-02B governance settings (one record per legal entity) ---------- */
export const settingsDef = {
  key: 'mdSettings',
  base: `${MDG_BASE}/settings`,
  listTo: mdgTab('sources', 'sub=settings'),
  title: 'Governance Settings',
  one: 'Governance settings',
  icon: SlidersHorizontal,
  flow: 'classic',
  retire: 'Deactivate',
  tabs: [
    {
      id: 'settings',
      label: 'Governance Settings',
      sections: [
        {
          title: 'Legal Entity',
          fields: [f.look('entity', 'Legal Entity', LK_ENTITY, { req: true, info: 'The legal entity these governance settings belong to; each entity has one record. Its cut-off, deadline and escalation rules govern that entity’s daily market data day set on the Workbench. Settings are versioned, and an approved change takes effect from the next business day so the current day set is not disturbed.' })],
        },
        {
          title: 'Cut-off and Sign-off',
          fields: [
            f.time('cutoff', 'EOD Cut-off', { req: true, info: 'The time of day, in the entity’s time zone, by which the day set should be submitted for sign-off. The Workbench counts down to it, and a day set submitted after it is flagged late in the audit trail. It must be earlier than the Publish Deadline.' }),
            f.time('deadline', 'Publish Deadline', { req: true, info: 'The time by which the day set must be approved and published, so curves, revaluation and end-of-day runs can start on time. The Workbench shows whether the day is before or after it, and if it passes without publication the day is escalated to the Market Data Owner. It must be after the EOD Cut-off.' }),
            f.sel('scope', 'Sign-off Scope', ['One day set per entity and class', 'One per entity, class and item group'], { req: true }),
            f.sel('autoApprove', 'Auto-approve Clean Feeds', ['No (checker reviews all)', 'Yes for feed values with no warnings'], { req: true }),
            f.sel('intraday', 'Intraday Publication', ['Automatic when checks pass', 'Manual'], { req: true }),
            f.sel('overrideRoute', 'Override Approver', ['Checker', 'Checker; Risk above a move of N%'], { req: true }),
            f.num('riskAbove', 'Risk Above Move (%)', { req: (v) => v.overrideRoute !== 'Checker', na: (v) => (v.overrideRoute === 'Checker' ? 'n/a: checker only' : null) }),
          ],
        },
        {
          title: 'After Publication and History',
          fields: [
            f.sel('lateValue', 'Late Value after Publish', ['New version needs approval', 'Reject'], { req: true }),
            f.sel('correction', 'Correction after Publish', ['Rerun affected runs', 'Notify only', 'Notify and owner decides'], { req: true }),
            f.num('staleDefault', 'Default Stale After (BD)', { req: true, info: 'How many business days a value may stay unchanged before it is flagged stale, for any item that does not set its own Stale After. It catches frozen feeds and forgotten manual rates across the whole entity. Set 1 to 10 business days.' }),
            f.sel('duplicate', 'Duplicate Value', ['Ignore if identical, else warn', 'Reject'], { req: true }),
            f.num('retention', 'History Retention (years)', { req: true, info: 'How many years of approved market data values are kept for this entity. The history serves market risk calculations, audit enquiries and reruns of past days, so it cannot be shorter than the 5-year market risk look-back. Set 5 to 30 years.' }),
            f.sel('missing', 'Missing at Cut-off', ['Escalate to owner', 'Escalate to owner and Risk'], { req: true }),
          ],
        },
      ],
    },
  ],
  blank: () => ({ entity: '', cutoff: '17:30', deadline: '18:00', scope: 'One day set per entity and class', autoApprove: 'No (checker reviews all)', intraday: 'Automatic when checks pass', overrideRoute: 'Checker; Risk above a move of N%', riskAbove: '5.00', lateValue: 'New version needs approval', correction: 'Notify and owner decides', staleDefault: '1', duplicate: 'Ignore if identical, else warn', retention: '10', missing: 'Escalate to owner' }),
  sample: () => ({ entity: bankEntities()[1]?.id ?? '' }),
  onChange: () => ({}),
  validate(v, rec) {
    const e = {};
    if (v.entity && settingsStore.getAll().some((r) => r.id !== rec?.id && r.v.entity === v.entity)) e.entity = 'This legal entity already has its settings';
    if (v.cutoff && v.deadline && v.deadline <= v.cutoff) e.deadline = 'The deadline must be after the cut-off';
    if (!isBlank(v.staleDefault) && !(num(v.staleDefault) >= 1 && num(v.staleDefault) <= 10)) e.staleDefault = '1 to 10';
    if (!isBlank(v.retention) && !(num(v.retention) >= 5 && num(v.retention) <= 30)) e.retention = 'Retention cannot be shorter than the market risk look-back of 5 years (MDG-045)';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${entityName(r.v.entity)}`,
    columns: [
      { header: 'Legal Entity', get: (r) => entityName(r.v.entity), strong: true },
      { header: 'EOD Cut-off', get: (r) => r.v.cutoff },
      { header: 'Publish Deadline', get: (r) => r.v.deadline },
      { header: 'Override Approver', get: (r) => (r.v.overrideRoute === 'Checker' ? 'Checker' : `Risk above ${r.v.riskAbove}%`) },
      { header: 'Version', get: (r) => `v${r.version}` },
    ],
    filters: [],
  },
  hero: (r) => ({ tag: r.id, title: entityName(r.v.entity), subtitle: `Cut-off ${r.v.cutoff} · publish by ${r.v.deadline}` }),
  facts: (r) => [['EOD cut-off', r.v.cutoff], ['Publish deadline', r.v.deadline], ['Retention', `${r.v.retention} years`], ['Settings version', `v${r.version}`]],
  retireMsg: () => 'The entity stops running day sets.',
  task: { subject: 'Governance settings', from: 'Market Data Governance', category: 'market-data' },
};
export const settingsStore = createProductStore({
  seed: () => bankEntities().map((e, i) => seeded(`MDS-00000${i + 1}`, 'Active', { ...settingsDef.blank(), entity: e.id }, { version: i ? 1 : 2 })),
  newId: (_v, all) => nextId('MDS-', 6, all, 1),
  def: () => settingsDef,
});
settingsDef.store = settingsStore;
export const settingsFor = (entity) => (settingsStore.getAll().find((r) => r.v.entity === entity && r.status === 'Active') ?? settingsStore.getAll()[0])?.v ?? settingsDef.blank();

/* ---------- SCR-02C price item templates ---------- */
const debtProducts = () => debtProductStore.getAll().map((r) => r.v.code).filter(Boolean);
export const templateDef = {
  key: 'mdTemplate',
  base: `${MDG_BASE}/templates`,
  listTo: mdgTab('sources', 'sub=templates'),
  title: 'Price Item Templates',
  one: 'Price item template',
  icon: FileStack,
  flow: 'classic',
  retire: 'Deactivate',
  tabs: [
    {
      id: 'template',
      label: 'Template',
      sections: [
        {
          title: 'Template',
          fields: [
            f.text('code', 'Template Code', { req: true }),
            f.multi('products', 'Applies to Products', debtProducts, { req: true, info: 'The debt products, such as bonds or treasury bills, whose issues get a price item from this template. When a new issue of one of these products is approved, Egora creates and activates its market data item automatically from the settings here. A product can sit in one active template only, so each issue gets exactly one price item.' }),
            f.sel('dataType', 'Data Type', ['Bond price (clean)', 'Bill discount rate', 'Bill or bond yield'], { req: true }),
            f.ro('rateSetClass', 'Rate Set / Class', () => 'MARKET / Official EOD'),
            f.text('pattern', 'Item Code Pattern', { req: true, info: 'How the code of each automatically created price item is formed. {ISIN} is replaced with the issue’s ISIN, so {ISIN}.PRICE becomes NGFGN2034035.PRICE, and Revaluation and Debt Instruments look up the issue’s price under that code. The pattern must contain {ISIN}.' }),
            f.multi('sides', 'Sides', SIDES, { req: true }),
            f.num('decimals', 'Decimals', { req: true }),
            f.sel('group', 'Item Group', ITEM_GROUPS, { req: true }),
            f.sel('owner', 'Owner', OWNERS, { req: true }),
            f.sel('stop', 'Stop Expecting Values', ['Day after maturity or deactivation', 'Day after last holding closed'], { req: true }),
          ],
        },
        {
          title: 'Sources and Vendor Code Rule',
          fields: [
            f.rows(
              'sources',
              'Sources and Vendor Code Rule',
              [
                { type: 'sel', key: 'rank', label: 'Rank', options: ['1', '2', '3', 'Check'] },
                { type: 'sel', key: 'source', label: 'Source', options: () => activeSources() },
                { type: 'text', key: 'rule', label: 'Vendor Code Rule' },
                { type: 'text', key: 'field', label: 'Field' },
                { type: 'num', key: 'wait', label: 'Wait' },
              ],
              { req: true, min: 1, info: 'The ranked providers every created price item will use, each with a rule that builds the provider’s code from the issue’s ISIN, for example {ISIN} Corp. When an item is created, {ISIN} is filled in for that issue, so the new item is mapped to its feeds from day one with no manual set-up.' }
            ),
          ],
        },
        {
          title: 'Validation Defaults',
          fields: [
            f.num('tolLimit', 'Tolerance (%)', { req: true }),
            f.num('staleAfter', 'Stale After (BD)', { req: true }),
            f.num('min', 'Minimum'),
            f.num('max', 'Maximum'),
            f.sel('zeroNeg', 'Zero or Negative', ['Not allowed (hard error)', 'Allowed'], { req: true }),
            f.sel('xsrcSource', 'Cross-Source Check', () => ['None', ...activeSources().filter((s) => s !== 'MANUAL')]),
            f.num('xsrcDiff', 'Allowed Difference', { na: (v) => (!v.xsrcSource || v.xsrcSource === 'None' ? 'n/a' : null) }),
          ],
        },
      ],
    },
  ],
  blank: () => ({ code: '', products: [], dataType: '', pattern: '{ISIN}.PRICE', sides: ['Mid'], decimals: '3', group: 'Securities', owner: OWNERS[0], stop: 'Day after maturity or deactivation', sources: [], tolLimit: '2.00', staleAfter: '1', min: '', max: '', zeroNeg: 'Not allowed (hard error)', xsrcSource: 'None', xsrcDiff: '' }),
  sample: () => ({ code: 'TPL_CP_DISC', products: ['DI_CP'], dataType: 'Bill discount rate', pattern: '{ISIN}.DISC', decimals: '4', sources: [{ rank: '1', source: 'MARKET_FILE', rule: '{ISIN}', field: 'Discount Rate', wait: '15' }] }),
  onChange: () => ({}),
  validate(v, rec) {
    const e = {};
    if (v.code && templateStore.getAll().some((r) => r.id !== rec?.id && r.v.code === v.code)) e.code = 'A template with this code already exists';
    if (v.pattern && !v.pattern.includes('{ISIN}')) e.pattern = 'Must contain {ISIN}';
    const clash = (v.products ?? []).find((p) => templateStore.getAll().some((r) => r.id !== rec?.id && r.status === 'Active' && (r.v.products ?? []).includes(p)));
    if (clash) e.products = `Product ${clash} is already in active template ${templateStore.getAll().find((r) => r.id !== rec?.id && (r.v.products ?? []).includes(clash)).v.code} (MDG-014)`;
    if ((v.sources ?? []).some((x) => !x.rank || !x.source)) e.sources = 'Fill in rank and source on every row';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${r.v.code} ${(r.v.products ?? []).join(' ')}`,
    columns: [
      { header: 'Template Code', get: (r) => r.v.code, strong: true },
      { header: 'Products', get: (r) => (r.v.products ?? []).join(', ') },
      { header: 'Data Type', get: (r) => r.v.dataType },
      { header: 'Pattern', get: (r) => r.v.pattern, mono: true },
      { header: 'Items Created', get: (r) => itemStore.getAll().filter((i) => i.v.template === r.v.code).length },
    ],
    filters: [],
    noStatusFilter: true,
  },
  hero: (r) => ({ tag: r.id, title: r.v.code, subtitle: `${r.v.dataType} · ${(r.v.products ?? []).join(', ')}` }),
  facts: (r) => [['Data type', r.v.dataType], ['Pattern', r.v.pattern], ['Sides / decimals', `${(r.v.sides ?? []).join(', ')} / ${r.v.decimals}`], ['Items created', itemStore.getAll().filter((i) => i.v.template === r.v.code).length]],
  extraTabs: (r) => [
    {
      id: 'created',
      label: 'Items Created from this Template',
      sections: [
        {
          title: 'Items created (the issue approval covers the item: no second approval)',
          columns: ['Item', 'Issue', 'Created', 'From Issue Approval', 'Status'],
          rows: itemStore
            .getAll()
            .filter((i) => i.v.template === r.v.code)
            .map((i) => [i.v.code, i.v.underlying, i.createdAt?.slice(0, 10) ?? '—', i.v.issueApproval ?? 'APR-0007731 (Omotoyosi Iodeyeyiwa)', i.status === 'Inactive' ? 'Inactive (matured)' : i.status]),
        },
      ],
    },
  ],
  retireMsg: (r) => `${r.v.code} will stop creating price items for new issues.`,
  task: { subject: 'Price item template', from: 'Market Data Governance', category: 'market-data' },
};
export const templateStore = createProductStore({
  seed: () => [
    seeded('TPL-000001', 'Active', { ...templateDef.blank(), code: 'TPL_BOND_PRICE', products: ['DI_BOND'], dataType: 'Bond price (clean)', pattern: '{ISIN}.PRICE', min: '20.000', max: '150.000', xsrcSource: 'VENDOR_B', xsrcDiff: '0.100', sources: [{ rank: '1', source: 'VENDOR_A', rule: '{ISIN}', field: 'CLOSE_MID', wait: '10' }, { rank: '2', source: 'MARKET_FILE', rule: '{ISIN}', field: 'Clean Price', wait: '15' }, { rank: '3', source: 'MANUAL', rule: '-', field: 'Keyed value', wait: '' }, { rank: 'Check', source: 'VENDOR_B', rule: '{ISIN} Corp', field: 'PX_MID', wait: '' }] }),
    seeded('TPL-000002', 'Active', { ...templateDef.blank(), code: 'TPL_BILL_DISC', products: ['DI_TBILL'], dataType: 'Bill discount rate', pattern: '{ISIN}.DISC', decimals: '4', min: '0.0100', max: '60.0000', sources: [{ rank: '1', source: 'MARKET_FILE', rule: '{ISIN}', field: 'Discount Rate', wait: '15' }, { rank: '2', source: 'MANUAL', rule: '-', field: 'Keyed value', wait: '' }] }),
  ],
  newId: (_v, all) => nextId('TPL-', 6, all, 1),
  def: () => templateDef,
});
templateDef.store = templateStore;

/**
 * 10.8 Automatic price items: every Active debt issue whose product is in an active template gets its price item,
 * Active straight away (the issue approval covers it; E16). Runs on load and whenever an issue changes.
 */
export function syncPriceItems() {
  const productCode = (id) => debtProductStore.get(id)?.v.code;
  instrumentStore.getAll().forEach((issue) => {
    if (issue.status !== 'Active' || !issue.v.isin) return;
    const tpl = templateStore.getAll().find((t) => t.status === 'Active' && (t.v.products ?? []).includes(productCode(issue.v.product) ?? issue.v.product));
    if (!tpl) return;
    const code = tpl.v.pattern.replace('{ISIN}', issue.v.isin);
    if (itemByCode(code)) return;
    const rec = itemStore.create(
      {
        ...itemDef.blank(),
        code,
        desc: `${issue.v.isin} ${tpl.v.dataType.toLowerCase()} (from ${tpl.v.code})`,
        dataType: tpl.v.dataType,
        underlying: issue.v.isin,
        rateSet: 'MARKET',
        unit: unitsOf({ dataType: tpl.v.dataType })[0],
        sides: tpl.v.sides,
        decimals: tpl.v.decimals,
        group: tpl.v.group,
        owner: tpl.v.owner,
        min: tpl.v.min,
        max: tpl.v.max,
        tolLimit: tpl.v.tolLimit,
        staleAfter: tpl.v.staleAfter,
        zeroNeg: tpl.v.zeroNeg,
        xsrcSource: tpl.v.xsrcSource,
        xsrcDiff: tpl.v.xsrcDiff,
        template: tpl.v.code,
        issueApproval: `${issue.id} approval`,
        sources: tpl.v.sources.map((s) => ({ rank: s.rank, source: s.source, code: s.rule === '-' ? '' : s.rule.replace('{ISIN}', issue.v.isin), field: s.field, side: tpl.v.sides[0] ?? 'Mid', wait: s.wait, use: s.rank === '1' ? 'Primary' : s.rank === 'Check' ? 'Cross-check only' : 'Fallback' })),
      },
      { submit: true }
    );
    itemStore.approve(rec.id);
  });
}
