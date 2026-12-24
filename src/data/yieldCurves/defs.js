// Configuration › Market Risks › Yield Curves and Pricing: the set-up records (EGORA-BRD-YCP-001 SCR-01 and SCR-02),
// on the Products engine (stepper form, list, view, four-eyes approval in Home › My Work).
import { Calculator, LineChart } from 'lucide-react';
import { createProductStore, f, isBlank, nextId, num, seeded } from '../products/core.js';
import { bankEntities } from '../products/refs.js';
import { fxStore } from '../products/fx.js';
import { mmStore } from '../products/mm.js';
import { LK_CALENDAR, defaultEntity, itemByCode, itemStore } from '../marketData/defs.js';
import { YC_BASE, ycTab } from '../../config/marketRisk.js';
import { TENORS, tenorOrder } from './math.js';

/* ---------- the allowed combinations (BRD table 47) ---------- */
export const PURPOSES = ['Discount', 'Index projection', 'Government bond yield', 'FX forward'];
const BOOT = 'From market rates (bootstrapping)';
export const METHODS_BY_PURPOSE = { Discount: [BOOT, 'From zero rates'], 'Index projection': [BOOT, 'From zero rates'], 'Government bond yield': ['From yields'], 'FX forward': ['FX spot plus points'] };
export const INTERP_BY_PURPOSE = { Discount: ['Linear on zero rates', 'Log-linear on discount factors', 'Flat'], 'Index projection': ['Linear on zero rates', 'Log-linear on discount factors'], 'Government bond yield': ['Linear on yields'], 'FX forward': ['Linear on points'] };
export const INSTRUMENTS_BY_METHOD = { [BOOT]: ['Deposit (simple rate)', 'Bill (discount rate)', 'OIS or par swap (annual)'], 'From yields': ['Bill or bond yield'], 'From zero rates': ['Zero rate'], 'FX spot plus points': ['FX points'] };
// the short build-method name the engine uses
export const methodKey = (m) => (m === BOOT ? 'From market rates' : m);
const isFx = (v) => v.purpose === 'FX forward';
const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR'];
const PAIRS = ['USD/NGN', 'EUR/NGN', 'GBP/NGN', 'EUR/USD', 'GBP/USD'];
const entityName = (id) => bankEntities().find((e) => e.id === id)?.shortName ?? id;
const activeItems = () => itemStore.getAll().filter((r) => r.status === 'Active');
// the market data items a pillar may read: Active, and of the curve's currency (or the pair for FX)
const pillarItems = (v) => {
  const ccy = isFx(v) ? v.currency : v.currency;
  return activeItems()
    .filter((r) => (isFx(v) ? r.v.dataType === 'FX forward points' && r.v.underlying === ccy : r.v.underlying === ccy || r.v.underlying?.startsWith(`${ccy}.`)))
    .map((r) => r.v.code);
};
export const indexItems = () => activeItems().filter((r) => r.v.dataType === 'Rate index fixing').map((r) => r.v.code);

/* ---------- SCR-01 Curve Definition ---------- */
export const curveDef = {
  key: 'ycCurve',
  base: `${YC_BASE}/curves`,
  listTo: YC_BASE,
  title: 'Curves',
  one: 'Curve',
  icon: LineChart,
  flow: 'classic',
  retire: 'Deactivate',
  splitTables: true, // the view shows each long table as two side by side
  // the form is one page with no step panel (17 Dec 2026): curve details, the FX forward fields, build checks, then the
  // instruments (curve points) last
  plain: true,
  formOrder: ['Curve Details', 'FX Forward Curves Only', 'Build Checks', 'Curve Points (pillars)'],
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Curve Details',
          fields: [
            f.text('code', 'Curve Code', { req: true, info: 'The unique name of this curve, for example NGN.MM.DISC. The Pricing Setup, valuation methods, revaluation results and curve history all refer to the curve by this code. It is locked once the curve has been used, so stored curve versions and valuations stay linked. Use capitals, digits, dots and underscores.' }),
            f.area('desc', 'Description', { req: true }),
            f.sel('purpose', 'Curve Purpose', PURPOSES, { req: true }),
            f.sel('currency', 'Currency', (v) => (isFx(v) ? PAIRS : CURRENCIES), { req: true, info: 'The currency the curve’s rates are in. It decides which market data items the curve points can read and which deals the curve can price. For an FX forward curve it is the currency pair instead, and the curve gives that pair’s forward rate for each date.' }),
            f.sel('index', 'Index', indexItems, { req: (v) => v.purpose === 'Index projection', na: (v) => (v.purpose === 'Index projection' ? null : 'n/a: projection curves only'), info: 'The floating rate index this projection curve forecasts, for example NGN NIBOR 3M. Floating-rate deals on this index use the curve to estimate their future fixings and cash flows before those are discounted. A projection curve must name its index; other curve purposes do not use it.' }),
            f.sel('method', 'Build Method', (v) => METHODS_BY_PURPOSE[v.purpose] ?? [], { req: true, info: 'How the curve is constructed: bootstrapped from deposit, bill and swap rates, taken directly from zero rates or yields, or built from FX spot plus forward points. Only methods that suit the Curve Purpose are offered, and the method decides which instrument types the curve points may use. Changing it clears the curve points.' }),
            f.sel('interpolation', 'Interpolation', (v) => INTERP_BY_PURPOSE[v.purpose] ?? [], { req: true, info: 'How Egora fills in rates between two curve points, for example for a deal maturing between 3M and 6M. Linear on zero rates is the usual choice; log-linear on discount factors gives smoother forward rates. The choice changes the rate, and so the value, of every deal that falls between points.' }),
            f.sel('extrapolation', 'Extrapolation', ['Flat', 'Linear'], { req: true }),
            f.ro('timeBasis', 'Curve Time Basis', () => 'ACT/365F, continuous zero rates'),
            f.look('calendar', 'Calendar', LK_CALENDAR, { req: true }),
            f.sel('bdc', 'Business-Day Convention', ['Following', 'Modified following', 'Preceding'], { req: true }),
            f.sel('dataClass', 'Data Class', ['Official EOD only', 'Official EOD and Intraday'], { req: true }),
            f.sel('owner', 'Curve Owner', ['Middle Office', 'Treasury', 'Market Risk'], { req: true }),
          ],
        },
      ],
    },
    {
      id: 'instruments',
      label: 'Instruments',
      sections: [
        {
          title: 'Curve Points (pillars)',
          fields: [
            f.rows(
              'pillars',
              'Curve Points (pillars)',
              [
                { type: 'sel', key: 'tenor', label: 'Tenor', options: TENORS },
                { type: 'sel', key: 'type', label: 'Instrument Type', options: (v) => INSTRUMENTS_BY_METHOD[v.method] ?? [] },
                { type: 'sel', key: 'item', label: 'Market Data Item', options: pillarItems },
                { type: 'sel', key: 'side', label: 'Side', options: ['Mid', 'Bid', 'Ask'] },
                { type: 'sel', key: 'dayCount', label: 'Day Count', options: ['ACT/365F', 'ACT/360', '30E/360'] },
                { type: 'sel', key: 'compounding', label: 'Compounding', options: ['Simple', 'Annual', 'Semi-annual', 'Continuous', 'Discount'] },
                { type: 'sel', key: 'mandatory', label: 'Mandatory', options: ['Yes', 'No'] },
              ],
              { req: true, min: 1, info: 'The fixed maturities (pillars) the curve is built from, each reading an approved market data item with its quote side, day count and compounding. Rates are never typed on the curve; they always come from Market Data Governance. Tenors must rise with no repeats, and a missing Mandatory pillar makes the build fail.' }
            ),
          ],
        },
        {
          title: 'FX Forward Curves Only',
          fields: [
            f.sel('spotItem', 'Spot Item', () => activeItems().filter((r) => r.v.dataType === 'FX spot rate' && r.v.dataClass === 'Official EOD').map((r) => r.v.code), { req: isFx, na: (v) => (isFx(v) ? null : 'n/a: FX forward only') }),
            f.num('pointFactor', 'Point Factor', { req: isFx, na: (v) => (isFx(v) ? null : 'n/a: FX forward only'), info: 'The number forward points are divided by to turn them into a rate: 1 when points are quoted in full rate units, 10,000 when quoted in pips as for EUR/USD. The forward rate is spot plus points divided by this factor, so a wrong factor misprices every FX forward and swap on the pair.' }),
          ],
        },
        {
          title: 'Build Checks',
          fields: [f.num('repriceTol', 'Reprice Tolerance (%)', { req: true, info: 'The largest difference allowed, in percentage points, between each input rate and the rate the built curve gives back for that instrument. After every build Egora reprices the inputs; if any differs by more than this, the build fails and the Pricing Setup rule for a failed curve applies.' }), f.tick('allowNegative', 'Allow Negative Rates', { info: 'Tick it when this market can genuinely trade at negative rates, as EUR once did. Without it, a build that gives negative zero rates or discount factors above 1 is treated as a failed build. With it, such points are accepted and used for pricing.' })],
        },
      ],
    },
  ],
  blank: () => ({ code: '', desc: '', purpose: '', currency: '', index: '', method: '', interpolation: '', extrapolation: 'Flat', calendar: 'NGLA', bdc: 'Modified following', dataClass: 'Official EOD only', entities: [defaultEntity()].filter(Boolean), owner: 'Middle Office', pillars: [], spotItem: '', pointFactor: '', repriceTol: '0.0001', allowNegative: false }),
  sample: () => ({ code: 'NGN.TBILL.DISC', desc: 'NGN treasury bill discount curve from bill discount rates', purpose: 'Discount', currency: 'NGN', method: BOOT, interpolation: 'Linear on zero rates', pillars: [{ tenor: '3M', type: 'Deposit (simple rate)', item: 'NGN.DEP.3M', side: 'Mid', dayCount: 'ACT/365F', compounding: 'Simple', mandatory: 'Yes' }] }),
  onChange: (k, x) => (k === 'purpose' ? { method: METHODS_BY_PURPOSE[x]?.[0] ?? '', interpolation: INTERP_BY_PURPOSE[x]?.[0] ?? '', currency: '', index: '' } : k === 'method' ? { pillars: [] } : {}),
  validate(v, rec) {
    const e = {};
    const others = curveStore.getAll().filter((r) => r.id !== rec?.id);
    if (v.code && !/^[A-Z0-9._]+$/.test(v.code)) e.code = 'Capitals, digits, dot and underscore only';
    else if (v.code && others.some((r) => r.v.code === v.code)) e.code = 'A curve with this code already exists (YCP-001)';
    if (rec && rec.status !== 'Draft' && rec.v.code !== v.code) e.code = 'Curve Code can’t change once used';
    if (v.purpose && v.method && !(METHODS_BY_PURPOSE[v.purpose] ?? []).includes(v.method)) e.method = `Not allowed for ${v.purpose} (FR-YC-01)`;
    if (v.purpose && v.interpolation && !(INTERP_BY_PURPOSE[v.purpose] ?? []).includes(v.interpolation)) e.interpolation = `Not allowed for ${v.purpose} (FR-YC-01)`;
    if (v.purpose === 'Index projection' && !v.index) e.index = 'A projection curve must name its index (YCP-007)';
    if (isFx(v) && (!v.spotItem || !(num(v.pointFactor) > 0))) e.spotItem = 'An FX forward curve needs a spot item and a point factor (YCP-008)';
    const p = v.pillars ?? [];
    const order = p.map((x) => tenorOrder(x.tenor));
    if (p.some((x) => !x.tenor || !x.type || !x.item || !x.side || !x.dayCount || !x.compounding)) e.pillars = 'Fill in every column of every pillar';
    else if (order.some((o, i) => i > 0 && o <= order[i - 1])) e.pillars = 'Pillars must have unique tenors in increasing order (YCP-003)';
    else {
      const bad = p.find((x) => !(INSTRUMENTS_BY_METHOD[v.method] ?? []).includes(x.type));
      const off = p.find((x) => itemByCode(x.item)?.status !== 'Active');
      if (bad) e.pillars = `Instrument type ${bad.type} is not allowed for build method ${methodKey(v.method)} (YCP-004)`;
      else if (off) e.pillars = `Market data item ${off.item} is not active (YCP-002)`;
    }
    if (!isBlank(v.repriceTol) && !(num(v.repriceTol) > 0)) e.repriceTol = 'Above 0';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${r.v.code} ${r.v.desc} ${r.v.currency}`,
    columns: [
      { header: 'Curve Code', get: (r) => r.v.code, strong: true },
      { header: 'Purpose', get: (r) => r.v.purpose },
      { header: 'Currency / Index', get: (r) => r.v.index || r.v.currency },
      { header: 'Build Method', get: (r) => methodKey(r.v.method) },
      { header: 'Interpolation', get: (r) => r.v.interpolation },
    ],
    filters: [{ key: 'purpose', label: 'Purpose', get: (r) => r.v.purpose }],
  },
  hero: (r) => ({ tag: r.id, title: r.v.code, subtitle: r.v.desc }),
  facts: (r) => [['Purpose', r.v.purpose], ['Currency / index', r.v.index || r.v.currency], ['Build method', methodKey(r.v.method)], ['Version', `v${r.version}`]],
  readyText: ['Ready to activate', 'Activation is refused while a check fails (YCP-009)'],
  retireMsg: (r) => `${r.v.code} will no longer be built; its versions and history are kept.`,
  retireBlock: (r) => (linkedIn(r.v.code) ? 'Curve is used in the pricing set-up and cannot be deactivated (YCP-006)' : null),
  task: { subject: 'Curve', from: 'Yield Curves and Pricing', category: 'market-data' },
};
const P = (tenor, type, item, dayCount = 'ACT/365F', compounding = 'Simple', mandatory = 'Yes') => ({ tenor, type, item, side: 'Mid', dayCount, compounding, mandatory });
const curve = (id, status, v, more) => seeded(id, status, { ...curveDef.blank(), ...v }, more);
export const curveStore = createProductStore({
  seed: () => [
    curve('CRV-000011', 'Active', { code: 'NGN.MM.DISC', desc: 'NGN money market discount curve from interbank deposit rates', purpose: 'Discount', currency: 'NGN', method: BOOT, interpolation: 'Linear on zero rates', dataClass: 'Official EOD and Intraday', pillars: [P('ON', 'Deposit (simple rate)', 'NGN.DEP.ON'), P('1M', 'Deposit (simple rate)', 'NGN.DEP.1M'), P('3M', 'Deposit (simple rate)', 'NGN.DEP.3M'), P('6M', 'Deposit (simple rate)', 'NGN.DEP.6M'), P('1Y', 'Deposit (simple rate)', 'NGN.DEP.1Y', 'ACT/365F', 'Simple', 'No')] }, { version: 2 }),
    curve('CRV-000012', 'Active', { code: 'USD.SOFR.OIS', desc: 'USD discount curve from SOFR deposits and OIS par rates', purpose: 'Discount', currency: 'USD', method: BOOT, interpolation: 'Log-linear on discount factors', calendar: 'USNY', pillars: [P('1M', 'Deposit (simple rate)', 'USD.SOFR.1M', 'ACT/360'), P('3M', 'Deposit (simple rate)', 'USD.SOFR.3M', 'ACT/360'), P('6M', 'Deposit (simple rate)', 'USD.SOFR.6M', 'ACT/360'), P('1Y', 'OIS or par swap (annual)', 'USD.SOFR.OIS.1Y', 'ACT/360', 'Annual'), P('2Y', 'OIS or par swap (annual)', 'USD.SOFR.OIS.2Y', 'ACT/360', 'Annual'), P('3Y', 'OIS or par swap (annual)', 'USD.SOFR.OIS.3Y', 'ACT/360', 'Annual')] }),
    curve('CRV-000013', 'Active', { code: 'NGN.NIBOR.3M.PROJ', desc: 'NGN NIBOR 3M projection curve for floating cash flows', purpose: 'Index projection', currency: 'NGN', index: 'NGN.NIBOR.3M', method: BOOT, interpolation: 'Linear on zero rates', pillars: [P('ON', 'Deposit (simple rate)', 'NGN.NIBOR.ON'), P('3M', 'Deposit (simple rate)', 'NGN.NIBOR.3M'), P('6M', 'Deposit (simple rate)', 'NGN.NIBOR.6M'), P('1Y', 'Deposit (simple rate)', 'NGN.NIBOR.1Y')] }),
    curve('CRV-000014', 'Active', { code: 'USDNGN.FWD', desc: 'USD/NGN forward curve: official close plus forward points', purpose: 'FX forward', currency: 'USD/NGN', method: 'FX spot plus points', interpolation: 'Linear on points', dataClass: 'Official EOD and Intraday', spotItem: 'USDNGN.OFFICIAL.CLOSE', pointFactor: '1', pillars: ['1M', '3M', '6M', '1Y'].map((t) => P(t, 'FX points', 'USDNGN.FWD.POINTS')) }),
    curve('CRV-000015', 'Active', { code: 'NGN.GOVT.YIELD', desc: 'FGN government bill and bond yield curve', purpose: 'Government bond yield', currency: 'NGN', method: 'From yields', interpolation: 'Linear on yields', pillars: [P('3M', 'Bill or bond yield', 'NGN.GOVT.YLD.3M'), P('6M', 'Bill or bond yield', 'NGN.GOVT.YLD.6M'), P('1Y', 'Bill or bond yield', 'NGN.GOVT.YLD.1Y'), P('2Y', 'Bill or bond yield', 'NGN.GOVT.YLD.2Y', 'ACT/365F', 'Annual'), P('5Y', 'Bill or bond yield', 'NGN.GOVT.YLD.5Y', 'ACT/365F', 'Annual'), P('10Y', 'Bill or bond yield', 'NGN.GOVT.YLD.10Y', 'ACT/365F', 'Annual')] }),
    // 17 Dec 2026: more curves so the list reads like a real treasury's (each Active one has published inputs in ops.js)
    curve('CRV-000016', 'Active', { code: 'GBP.SONIA.OIS', desc: 'GBP discount curve from SONIA deposits and OIS par rates', purpose: 'Discount', currency: 'GBP', method: BOOT, interpolation: 'Log-linear on discount factors', calendar: 'GBLO', pillars: [P('1M', 'Deposit (simple rate)', 'GBP.SONIA.1M'), P('3M', 'Deposit (simple rate)', 'GBP.SONIA.3M'), P('6M', 'Deposit (simple rate)', 'GBP.SONIA.6M'), P('1Y', 'OIS or par swap (annual)', 'GBP.SONIA.OIS.1Y', 'ACT/365F', 'Annual'), P('2Y', 'OIS or par swap (annual)', 'GBP.SONIA.OIS.2Y', 'ACT/365F', 'Annual')] }),
    curve('CRV-000017', 'Active', { code: 'EUR.ESTR.OIS', desc: 'EUR discount curve from €STR deposits and OIS par rates', purpose: 'Discount', currency: 'EUR', method: BOOT, interpolation: 'Log-linear on discount factors', calendar: 'TARGET', pillars: [P('1M', 'Deposit (simple rate)', 'EUR.ESTR.1M', 'ACT/360'), P('3M', 'Deposit (simple rate)', 'EUR.ESTR.3M', 'ACT/360'), P('6M', 'Deposit (simple rate)', 'EUR.ESTR.6M', 'ACT/360'), P('1Y', 'OIS or par swap (annual)', 'EUR.ESTR.OIS.1Y', 'ACT/360', 'Annual'), P('2Y', 'OIS or par swap (annual)', 'EUR.ESTR.OIS.2Y', 'ACT/360', 'Annual')] }),
    curve('CRV-000018', 'Active', { code: 'NGN.TBILL.DISC', desc: 'NGN treasury bill discount curve from bill discount rates', purpose: 'Discount', currency: 'NGN', method: BOOT, interpolation: 'Linear on zero rates', pillars: [P('1M', 'Bill (discount rate)', 'NGN.TBILL.1M'), P('3M', 'Bill (discount rate)', 'NGN.TBILL.3M'), P('6M', 'Bill (discount rate)', 'NGN.TBILL.6M'), P('1Y', 'Bill (discount rate)', 'NGN.TBILL.1Y')] }),
    curve('CRV-000019', 'Active', { code: 'NGN.REPO.DISC', desc: 'NGN repo discount curve from interbank repo rates', purpose: 'Discount', currency: 'NGN', method: BOOT, interpolation: 'Linear on zero rates', pillars: [P('ON', 'Deposit (simple rate)', 'NGN.REPO.ON'), P('1M', 'Deposit (simple rate)', 'NGN.REPO.1M'), P('3M', 'Deposit (simple rate)', 'NGN.REPO.3M'), P('6M', 'Deposit (simple rate)', 'NGN.REPO.6M', 'ACT/365F', 'Simple', 'No')] }),
    curve('CRV-000020', 'Active', { code: 'USD.MM.DISC', desc: 'USD money market discount curve from interbank deposit rates', purpose: 'Discount', currency: 'USD', method: BOOT, interpolation: 'Linear on zero rates', calendar: 'USNY', pillars: [P('ON', 'Deposit (simple rate)', 'USD.DEP.ON', 'ACT/360'), P('1M', 'Deposit (simple rate)', 'USD.DEP.1M', 'ACT/360'), P('3M', 'Deposit (simple rate)', 'USD.DEP.3M', 'ACT/360'), P('6M', 'Deposit (simple rate)', 'USD.DEP.6M', 'ACT/360'), P('1Y', 'Deposit (simple rate)', 'USD.DEP.1Y', 'ACT/360')] }),
    curve('CRV-000021', 'Draft', { code: 'NGN.OMO.DISC', desc: 'NGN discount curve from CBN open market operation bill rates', purpose: 'Discount', currency: 'NGN', method: BOOT, interpolation: 'Linear on zero rates', pillars: [P('3M', 'Bill (discount rate)', 'NGN.OMO.3M'), P('6M', 'Bill (discount rate)', 'NGN.OMO.6M'), P('1Y', 'Bill (discount rate)', 'NGN.OMO.1Y')] }),
    curve('CRV-000022', 'Active', { code: 'NGN.NIBOR.1M.PROJ', desc: 'NGN NIBOR 1M projection curve for monthly floating cash flows', purpose: 'Index projection', currency: 'NGN', index: 'NGN.NIBOR.1M', method: BOOT, interpolation: 'Linear on zero rates', pillars: [P('ON', 'Deposit (simple rate)', 'NGN.NIBOR.ON'), P('1M', 'Deposit (simple rate)', 'NGN.NIBOR.1M'), P('1Y', 'Deposit (simple rate)', 'NGN.NIBOR.1Y')] }),
    curve('CRV-000023', 'Pending approval', { code: 'NGN.NIBOR.6M.PROJ', desc: 'NGN NIBOR 6M projection curve for semi-annual floating cash flows', purpose: 'Index projection', currency: 'NGN', index: 'NGN.NIBOR.6M', method: BOOT, interpolation: 'Linear on zero rates', pillars: [P('ON', 'Deposit (simple rate)', 'NGN.NIBOR.ON'), P('6M', 'Deposit (simple rate)', 'NGN.NIBOR.6M'), P('1Y', 'Deposit (simple rate)', 'NGN.NIBOR.1Y')] }),
    curve('CRV-000024', 'Active', { code: 'NGN.NITTY.3M.PROJ', desc: 'NGN NITTY 3M projection curve for treasury-bill-linked floating notes', purpose: 'Index projection', currency: 'NGN', index: 'NGN.NITTY.3M', method: BOOT, interpolation: 'Linear on zero rates', pillars: [P('1M', 'Deposit (simple rate)', 'NGN.NITTY.1M'), P('3M', 'Deposit (simple rate)', 'NGN.NITTY.3M'), P('6M', 'Deposit (simple rate)', 'NGN.NITTY.6M'), P('1Y', 'Deposit (simple rate)', 'NGN.NITTY.1Y', 'ACT/365F', 'Simple', 'No')] }),
    curve('CRV-000025', 'Active', { code: 'USD.SOFR.3M.PROJ', desc: 'USD term SOFR 3M projection curve for USD floating cash flows', purpose: 'Index projection', currency: 'USD', index: 'USD.SOFR.3M', method: BOOT, interpolation: 'Log-linear on discount factors', calendar: 'USNY', pillars: [P('1M', 'Deposit (simple rate)', 'USD.SOFR.1M', 'ACT/360'), P('3M', 'Deposit (simple rate)', 'USD.SOFR.3M', 'ACT/360'), P('6M', 'Deposit (simple rate)', 'USD.SOFR.6M', 'ACT/360'), P('1Y', 'OIS or par swap (annual)', 'USD.SOFR.OIS.1Y', 'ACT/360', 'Annual')] }),
    curve('CRV-000026', 'Active', { code: 'EUR.EURIBOR.3M.PROJ', desc: 'EUR EURIBOR 3M projection curve for EUR floating cash flows', purpose: 'Index projection', currency: 'EUR', index: 'EUR.EURIBOR.3M', method: BOOT, interpolation: 'Linear on zero rates', calendar: 'TARGET', pillars: [P('1M', 'Deposit (simple rate)', 'EUR.EURIBOR.1M', 'ACT/360'), P('3M', 'Deposit (simple rate)', 'EUR.EURIBOR.3M', 'ACT/360'), P('6M', 'Deposit (simple rate)', 'EUR.EURIBOR.6M', 'ACT/360'), P('1Y', 'Deposit (simple rate)', 'EUR.EURIBOR.1Y', 'ACT/360')] }),
    curve('CRV-000027', 'Active', { code: 'NGN.TBILL.YIELD', desc: 'NGN treasury bill yield curve from NTB primary and secondary market yields', purpose: 'Government bond yield', currency: 'NGN', method: 'From yields', interpolation: 'Linear on yields', pillars: [P('1M', 'Bill or bond yield', 'NGN.TBILL.YLD.1M'), P('3M', 'Bill or bond yield', 'NGN.TBILL.YLD.3M'), P('6M', 'Bill or bond yield', 'NGN.TBILL.YLD.6M'), P('9M', 'Bill or bond yield', 'NGN.TBILL.YLD.9M'), P('1Y', 'Bill or bond yield', 'NGN.TBILL.YLD.1Y')] }),
    curve('CRV-000028', 'Active', { code: 'USD.UST.YIELD', desc: 'US Treasury yield curve for USD bond pricing', purpose: 'Government bond yield', currency: 'USD', method: 'From yields', interpolation: 'Linear on yields', calendar: 'USNY', pillars: [P('3M', 'Bill or bond yield', 'USD.UST.YLD.3M', 'ACT/360'), P('1Y', 'Bill or bond yield', 'USD.UST.YLD.1Y', 'ACT/360'), P('2Y', 'Bill or bond yield', 'USD.UST.YLD.2Y', 'ACT/ACT', 'Annual'), P('5Y', 'Bill or bond yield', 'USD.UST.YLD.5Y', 'ACT/ACT', 'Annual'), P('10Y', 'Bill or bond yield', 'USD.UST.YLD.10Y', 'ACT/ACT', 'Annual')] }),
    curve('CRV-000029', 'Active', { code: 'NGN.EUROBOND.YIELD', desc: 'FGN USD Eurobond yield curve', purpose: 'Government bond yield', currency: 'USD', method: 'From yields', interpolation: 'Linear on yields', calendar: 'USNY', pillars: [P('2Y', 'Bill or bond yield', 'FGN.EURO.YLD.2Y', 'ACT/365F', 'Annual'), P('5Y', 'Bill or bond yield', 'FGN.EURO.YLD.5Y', 'ACT/365F', 'Annual'), P('10Y', 'Bill or bond yield', 'FGN.EURO.YLD.10Y', 'ACT/365F', 'Annual')] }),
    curve('CRV-000030', 'Draft', { code: 'NGN.STATE.YIELD', desc: 'Nigerian state government bond yield curve', purpose: 'Government bond yield', currency: 'NGN', method: 'From yields', interpolation: 'Linear on yields', pillars: [P('3Y', 'Bill or bond yield', 'NGN.STATE.YLD.3Y', 'ACT/365F', 'Annual'), P('7Y', 'Bill or bond yield', 'NGN.STATE.YLD.7Y', 'ACT/365F', 'Annual')] }),
    curve('CRV-000031', 'Active', { code: 'EURNGN.FWD', desc: 'EUR/NGN forward curve: official close plus forward points', purpose: 'FX forward', currency: 'EUR/NGN', method: 'FX spot plus points', interpolation: 'Linear on points', spotItem: 'EURNGN.OFFICIAL.CLOSE', pointFactor: '1', pillars: ['1M', '3M', '6M', '1Y'].map((t) => P(t, 'FX points', `EURNGN.FWD.${t}`)) }),
    curve('CRV-000032', 'Active', { code: 'GBPNGN.FWD', desc: 'GBP/NGN forward curve: official close plus forward points', purpose: 'FX forward', currency: 'GBP/NGN', method: 'FX spot plus points', interpolation: 'Linear on points', spotItem: 'GBPNGN.OFFICIAL.CLOSE', pointFactor: '1', pillars: ['1M', '3M', '6M', '1Y'].map((t) => P(t, 'FX points', `GBPNGN.FWD.${t}`)) }),
    curve('CRV-000033', 'Inactive', { code: 'EURUSD.FWD', desc: 'EUR/USD forward curve: spot plus forward points (no longer traded)', purpose: 'FX forward', currency: 'EUR/USD', method: 'FX spot plus points', interpolation: 'Linear on points', calendar: 'TARGET', spotItem: 'EURUSD.SPOT', pointFactor: '0.0001', pillars: ['1M', '3M', '6M'].map((t) => P(t, 'FX points', `EURUSD.FWD.${t}`)) }),
  ],
  newId: (_v, all) => nextId('CRV-', 6, all, 34),
  def: () => curveDef,
});
curveDef.store = curveStore;
export const curveByCode = (code) => curveStore.getAll().find((r) => r.v.code === code) ?? null;

/* ---------- SCR-02 Pricing Set-up (one per legal entity) ---------- */
const USES = ['Discount curve', 'Projection curve', 'Government bond curve', 'FX forward curve', 'FX spot rate'];
const PURPOSE_OF_USE = { 'Discount curve': 'Discount', 'Projection curve': 'Index projection', 'Government bond curve': 'Government bond yield', 'FX forward curve': 'FX forward' };
// what a row applies to, by its use: a currency, a rate index or a currency pair
const keysFor = (use) => (use === 'Projection curve' ? indexItems() : ['FX forward curve', 'FX spot rate'].includes(use) ? PAIRS : CURRENCIES);
const curveOptions = (v, row) => {
  if (row?.use === 'FX spot rate') return itemStore.getAll().filter((r) => r.status === 'Active' && r.v.dataType === 'FX spot rate').map((r) => r.v.code);
  return curveStore.getAll().filter((r) => r.status === 'Active' && (!row?.use || r.v.purpose === PURPOSE_OF_USE[row.use])).map((r) => r.v.code);
};
// the valuation methods each product type may use (YCP-030)
// the valuation methods each product type may use, the usual one first (filtered by product type, YCP-030)
const DCF = 'Discounted cash flow';
const PDCF = 'Projected and discounted cash flow';
const FWD = 'Forward curve, discounted';
const SPOT = 'Spot rate, discounted';
export const METHODS_BY_PRODUCT = {
  'MM placement / taking': [DCF, PDCF],
  'MM floating': [PDCF, DCF],
  'Repo / reverse repo': [DCF, PDCF],
  'FX forward / FX swap': [FWD, SPOT],
  'FX spot (unsettled)': [SPOT, FWD],
};
const CURVES_USED = { 'Discounted cash flow': 'Discount curve of deal currency', 'Projected and discounted cash flow': 'Projection + discount curve', 'Forward curve, discounted': 'FX forward + discount curve', 'Spot rate, discounted': 'FX spot + discount curve' };
const missingText = (rule, product) => (rule === 'Hold dependent pricing' ? 'Hold pricing' : product.startsWith('FX spot') ? 'Use previous rate, flag' : 'Use previous curve, flag');
// the curves a method reads, for the row's product type
const usedBy = (product, method) => `${CURVES_USED[method] ?? '—'}${product.startsWith('Repo') && method !== FWD && method !== SPOT ? ' (cash currency)' : ''}`;
const methodRows = (rule) => Object.entries(METHODS_BY_PRODUCT).map(([product, [method]]) => ({ product, method, used: usedBy(product, method), missing: missingText(rule, product) }));
// the currencies an Active product uses: money market currencies and the quote currency of every FX pair (YCP-010)
export const usedCurrencies = () => [...new Set([...mmStore.getAll().filter((r) => r.status === 'Active').flatMap((r) => r.v.currencies ?? []), ...fxStore.getAll().filter((r) => r.status === 'Active').flatMap((r) => (r.v.pairs ?? []).map((p) => p.split('/')[1]))])].filter(Boolean);
export const pricingDef = {
  key: 'ycPricing',
  base: `${YC_BASE}/pricing`,
  listTo: ycTab('pricing'),
  title: 'Pricing Setup',
  one: 'Pricing setup',
  icon: Calculator,
  flow: 'classic',
  retire: 'Deactivate',
  tabs: [
    {
      id: 'curves',
      label: 'Curves and Rates',
      sections: [
        {
          title: 'Curves and Rates',
          fields: [
            f.rows(
              'links',
              'Curves and Rates',
              [
                { type: 'sel', key: 'use', label: 'Use', options: USES },
                { type: 'sel', key: 'key', label: 'Currency / Index / Pair', options: (v, row) => keysFor(row?.use) },
                { type: 'sel', key: 'curve', label: 'Curve or Rate Item', options: curveOptions },
                { type: 'sel', key: 'cls', label: 'Data Class', options: ['Official EOD', 'Intraday'] },
              ],
              { req: true, min: 1, info: 'Tells Egora which curve or rate to use for each job: the discount curve per currency, the projection curve per index, and the FX forward curve and spot rate per pair. Valuation and revaluation read these links when pricing deals. Every currency of an active product needs a discount curve, and approved changes apply from the next business day.' }
            ),
          ],
        },
        {
          title: 'Settings',
          whole: true,
          fields: [
            f.sel('priceSide', 'Price Side', ['Mid', 'Bid', 'Ask'], { req: true }),
            f.sel('failRule', 'If a Curve Fails', ['Use previous curve, flag it', 'Hold dependent pricing'], { req: true }),
            f.sel('trigger', 'Build Trigger', ['On market data publication', 'At a set time'], { req: true }),
            f.sel('intraday', 'Intraday Builds', ['Off', 'Every 15 minutes', 'Every 30 minutes', 'Every 60 minutes']),
            f.ro('pv01', 'PV01 Shift', () => '+0.01% parallel on zero rates'),
            f.num('history', 'Curve History (years)', { req: true, info: 'How many years of built curves are kept. Stored curves support market risk calculations, audit enquiries and reruns of past valuations, so this cannot be set below the market risk look-back. Set 5 to 30 years.' }),
          ],
        },
      ],
    },
    {
      id: 'methods',
      label: 'Valuation Methods',
      sections: [
        {
          title: 'Valuation Method by Product Type',
          fields: [
            f.rows(
              'methods',
              'Valuation Method by Product Type',
              [
                { type: 'ro', key: 'product', label: 'Product Type' },
                { type: 'sel', key: 'method', label: 'Valuation Method', options: (v, row) => METHODS_BY_PRODUCT[row?.product] ?? [] },
                { type: 'ro', key: 'used', label: 'Curves Used' },
                { type: 'ro', key: 'missing', label: 'If Inputs Missing' },
              ],
              { fixed: true, info: 'How each type of deal is valued and which curves that method reads, for example money market deals by discounting their cash flows and FX forwards from the forward curve. Revaluation applies the chosen method to every deal of that type, and only methods that suit the product type are offered.' }
            ),
          ],
        },
      ],
    },
  ],
  blank: () => ({ entity: defaultEntity(), links: [], priceSide: 'Mid', failRule: 'Use previous curve, flag it', trigger: 'On market data publication', intraday: 'Every 30 minutes', history: '10', methods: methodRows('Use previous curve, flag it') }),
  sample: () => ({ links: [{ use: 'Discount curve', key: 'NGN', curve: 'NGN.MM.DISC', cls: 'Official EOD' }, { use: 'Discount curve', key: 'USD', curve: 'USD.SOFR.OIS', cls: 'Official EOD' }] }),
  onChange: (k, x, s) => (k === 'failRule' ? { methods: (s.methods ?? []).map((m) => ({ ...m, missing: missingText(x, m.product) })) } : k === 'methods' ? { methods: x.map((m) => ({ ...m, used: usedBy(m.product, m.method) })) } : {}),
  validate(v, rec) {
    const e = {};
    const rows = v.links ?? [];
    if (rows.some((r) => !r.use || !r.key || !r.curve || !r.cls)) e.links = 'Fill in every column of every row';
    else if (new Set(rows.map((r) => `${r.use}|${r.key}`)).size !== rows.length) e.links = 'One row per use and key';
    // 17 Dec 2026: no longer blocks the save when a currency an active product uses has no discount curve (YCP-010;
    // the user did not want that error)
    if (!isBlank(v.history) && !(num(v.history) >= 5 && num(v.history) <= 30)) e.history = '5 to 30 years';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${entityName(r.v.entity)}`,
    columns: [
      { header: 'Legal Entity', get: (r) => entityName(r.v.entity), strong: true },
      { header: 'Curves and Rates', get: (r) => (r.v.links ?? []).length },
      { header: 'If a Curve Fails', get: (r) => r.v.failRule },
      { header: 'Build Trigger', get: (r) => r.v.trigger },
      { header: 'Version', get: (r) => `v${r.version}` },
    ],
    filters: [],
  },
  hero: (r) => ({ tag: r.id, title: entityName(r.v.entity), subtitle: `${(r.v.links ?? []).length} curves and rates · ${r.v.failRule.toLowerCase()}` }),
  facts: (r) => [['Price side', r.v.priceSide], ['If a curve fails', r.v.failRule], ['Build trigger', r.v.trigger], ['Setup version', `v${r.version}`]],
  retireMsg: () => 'The entity stops pricing with this setup.',
  task: { subject: 'Pricing setup', from: 'Yield Curves and Pricing', category: 'market-data' },
};
const LINKS = [
  { use: 'Discount curve', key: 'NGN', curve: 'NGN.MM.DISC', cls: 'Official EOD' },
  { use: 'Discount curve', key: 'USD', curve: 'USD.SOFR.OIS', cls: 'Official EOD' },
  { use: 'Projection curve', key: 'NGN.NIBOR.3M', curve: 'NGN.NIBOR.3M.PROJ', cls: 'Official EOD' },
  { use: 'Government bond curve', key: 'NGN', curve: 'NGN.GOVT.YIELD', cls: 'Official EOD' },
  { use: 'FX forward curve', key: 'USD/NGN', curve: 'USDNGN.FWD', cls: 'Official EOD' },
  { use: 'FX spot rate', key: 'USD/NGN', curve: 'USDNGN.OFFICIAL.CLOSE', cls: 'Official EOD' },
];
export const pricingStore = createProductStore({
  seed: () => bankEntities().map((e, i) => seeded(`PRS-00000${i + 1}`, 'Active', { ...pricingDef.blank(), entity: e.id, links: LINKS }, { version: i ? 1 : 3 })),
  newId: (_v, all) => nextId('PRS-', 6, all, 1),
  def: () => pricingDef,
});
pricingDef.store = pricingStore;
export const pricingFor = (entity) => (pricingStore.getAll().find((r) => r.v.entity === entity && r.status === 'Active') ?? pricingStore.getAll()[0])?.v ?? pricingDef.blank();
export const linkedIn = (code) => pricingStore.getAll().some((r) => r.status === 'Active' && (r.v.links ?? []).some((l) => l.curve === code));
