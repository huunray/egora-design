import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from './mockData.js';

/*
 * Configuration › Cash Flow (10 Dec 2026): the cash flow templates deals use (CFT_MM_TERM_01 and so on). A template
 * says, for the products attached to it, which flows a deal's schedule has, how its dates behave where the product
 * doesn't already say, and which columns the deal's Cashflows tab shows. Nothing here repeats the product (day count,
 * calendar, start date rule, payment options, payment date rule, reset frequency, fixing lag, capitalisation, WHT),
 * the debt issue (coupon dates, frequency, business day convention) or the deal (amount, rate, dates).
 * Layouts, flow types and columns follow the Cashflow Engine BRD (EGORA-BRD-CF-001 v2.0, Part 2).
 * Template = { id, code, name, type, description, products: [product ids], flows: [flow keys], repayment, instalments,
 * bdc, accrualDates, netRow, view, columns: [column names], status, createdAt, createdBy, updatedAt, activity }.
 */

export const CASH_FLOW_BASE = '/configuration/cash-flow';
export const cftPath = (id) => `${CASH_FLOW_BASE}/${encodeURIComponent(id)}`;

/* ---------- the five layouts (BRD SCR-01 to SCR-05) and the columns each can show ---------- */
export const LAYOUTS = {
  bond: { name: 'Bond', screen: 'SCR-01', columns: ['#', 'Flow Type', 'Accrual Start', 'Accrual End', 'Days', 'Payment Date', 'Face', 'Rate %', 'Principal', 'Interest', 'Total', 'Status'] },
  discount: { name: 'Discount', screen: 'SCR-02', columns: ['#', 'Flow Type', 'Payment Date', 'Face', 'Discount Rate %', 'Price', 'Principal', 'Discount', 'Total', 'Status'] },
  mm: { name: 'Money market', screen: 'SCR-03', columns: ['#', 'Flow Type', 'Accrual Start', 'Accrual End', 'Days', 'Payment Date', 'Opening Principal', 'Rate %', 'Principal', 'Interest', 'Total', 'Status'] },
  repo: { name: 'Repo', screen: 'SCR-04', columns: ['#', 'Leg', 'Flow Type', 'Payment Date', 'ISIN / Ccy', 'Nominal', 'Rate %', 'Principal', 'Interest', 'Total', 'Status'] },
  fx: { name: 'FX delivery', screen: 'SCR-05', columns: ['#', 'Leg', 'Flow Type', 'Payment Date', 'Ccy', 'Amount', 'Rate', 'Status'] },
};
// columns every schedule needs, so they can't be switched off
export const FIXED_COLUMNS = ['#', 'Flow Type', 'Payment Date', 'Total', 'Amount', 'Ccy', 'Status'];
export const layoutName = (type) => {
  const l = LAYOUTS[cfType(type)?.layout];
  return l ? `${l.name} (${l.screen})` : '—';
};

/* ---------- flow types (BRD 8.1); `req` flows are always on the schedule ---------- */
export const FLOWS = {
  placement: 'Placement / Drawdown',
  interest: 'Interest',
  instalment: 'Instalment',
  maturity: 'Maturity',
  settlement: 'Settlement',
  coupon: 'Coupon',
  repoStart: 'Repo Start',
  repoEnd: 'Repo End',
  secIn: 'Securities Receipt',
  secOut: 'Securities Return',
  delivery: 'FX Delivery',
  tax: 'Tax',
  fee: 'Fee',
};

/* ---------- the product (the product subtype, from Domain Data › Product Category): the first thing a template picks (11 Dec 2026, was Cash Flow Type) ---------- */
// family: the product family whose products can be attached; layout: how the deal shows the schedule
export const CF_TYPES = [
  { key: 'MM_TERM', label: 'Money Market Term', family: 'mm', layout: 'mm', flows: { placement: 1, interest: 0, maturity: 1, tax: 0, fee: 0 } },
  { key: 'MM_CALL', label: 'Money Market Call', family: 'mm', layout: 'mm', flows: { placement: 1, interest: 1, maturity: 1, tax: 0, fee: 0 } },
  { key: 'MM_SECURED', label: 'Money Market Secured', family: 'mm', layout: 'mm', flows: { placement: 1, interest: 0, maturity: 1, secIn: 1, secOut: 1, tax: 0, fee: 0 } },
  { key: 'REPO', label: 'Repo', family: 'repo', layout: 'repo', flows: { repoStart: 1, repoEnd: 1, secIn: 1, secOut: 1, tax: 0, fee: 0 } },
  { key: 'FX_SPOT', label: 'FX Spot', family: 'fx', layout: 'fx', flows: { delivery: 1, fee: 0 } },
  { key: 'FX_FORWARD', label: 'FX Outright Forward', family: 'fx', layout: 'fx', flows: { delivery: 1, fee: 0 } },
  { key: 'FX_SWAP', label: 'FX Swap', family: 'fx', layout: 'fx', flows: { delivery: 1, fee: 0 } },
  { key: 'BOND', label: 'Bond', family: 'debtProduct', layout: 'bond', flows: { settlement: 1, coupon: 1, maturity: 1, tax: 0, fee: 0 } },
  { key: 'DISCOUNT', label: 'Treasury Bill / CP / PN', family: 'debtProduct', layout: 'discount', flows: { settlement: 1, maturity: 1, tax: 0, fee: 0 } },
];
export const cfType = (key) => CF_TYPES.find((t) => t.key === key) ?? null;
// an amortising term deal repays in instalments (principal and interest together) instead of interest and maturity rows
const AMORTISING = { placement: 1, instalment: 1, tax: 0, fee: 0 };
const flowMap = (type, repayment) => (type === 'MM_TERM' && repayment === 'Amortising' ? AMORTISING : cfType(type)?.flows ?? {});
export const flowsOf = (type, repayment) => Object.keys(flowMap(type, repayment));
export const requiredFlow = (type, f, repayment) => flowMap(type, repayment)[f] === 1;

/* ---------- the settings that show only for some types ---------- */
export const REPAYMENTS = ['Bullet', 'Amortising'];
export const INSTALMENTS = ['Monthly', 'Quarterly', 'Half-yearly'];
export const BDCS = ['Following', 'Modified following', 'Preceding'];
export const ACCRUAL_DATES = ['Unadjusted', 'Adjusted'];
export const VIEWS = ['All rows', 'Interest', 'Principal', 'Next 12 months'];
export const has = {
  repayment: (t) => t === 'MM_TERM',
  bdc: (t) => ['mm', 'repo'].includes(cfType(t)?.family),
  accrualDates: (t) => ['mm', 'repo'].includes(cfType(t)?.family),
  netRow: (t) => t === 'FX_SWAP',
  view: (t) => ['mm', 'bond'].includes(cfType(t)?.layout),
};

// what a new template of a type starts with: every flow and column on, the usual conventions
export function defaultsFor(type, more = {}) {
  const t = cfType(type);
  return {
    flows: flowsOf(type, more.repayment),
    repayment: has.repayment(type) ? more.repayment ?? 'Bullet' : '',
    instalments: '',
    bdc: has.bdc(type) ? 'Modified following' : '',
    accrualDates: has.accrualDates(type) ? 'Unadjusted' : '',
    netRow: has.netRow(type) ? 'Show' : '',
    view: has.view(type) ? 'All rows' : '',
    columns: t ? [...LAYOUTS[t.layout].columns] : [],
  };
}

/* ---------- seeds: the templates deals name today ---------- */
const at = (d, t = '09:20:00') => `${d}T${t}`;
const seedOne = (n, code, name, type, products, description, more = {}, made = '2026-11-12') => {
  const createdAt = at(made);
  return {
    id: `CFT-${String(n).padStart(4, '0')}`,
    code,
    name,
    type,
    description,
    products,
    ...defaultsFor(type, more),
    ...more,
    status: 'Active',
    createdAt,
    createdBy: 'Sarah Ojomo',
    updatedAt: createdAt,
    activity: [{ id: `cft${n}-c`, action: 'Created the template', by: 'Sarah Ojomo', at: createdAt, note: `${products.length} product${products.length === 1 ? '' : 's'} attached` }],
  };
};
let templates = [
  seedOne(1, 'CFT_MM_TERM_01', 'Money market term, bullet', 'MM_TERM', ['PRD-000201', 'PRD-000202', 'PRD-000203', 'PRD-000209'], 'Fixed-term placements and takings repaid in one amount at maturity, with interest paid as the product allows.'),
  seedOne(2, 'CFT_MM_LOAN_01', 'Money market term, amortising', 'MM_TERM', ['PRD-000210'], 'Term lending repaid in equal instalments; interest is worked on the principal still outstanding at each period start.', { repayment: 'Amortising', instalments: 'Quarterly' }),
  seedOne(3, 'CFT_MM_CALL_01', 'Money market call', 'MM_CALL', ['PRD-000204', 'PRD-000212'], 'Call placements and deposits: one open interest row to the next interest date until a call notice closes it.'),
  seedOne(4, 'CFT_MM_SECURED_01', 'Money market secured', 'MM_SECURED', ['PRD-000207', 'PRD-000208', 'PRD-000211'], 'Secured placements and takings: the money market rows plus the securities held as cover, carried as nominal only.'),
  seedOne(5, 'CFT_REPO_01', 'Repo and reverse repo', 'REPO', ['PRD-000502', 'PRD-000503', 'PRD-000504', 'PRD-000505', 'PRD-000507'], 'A cash leg (start and end) and a securities leg (receipt or delivery and its return).'),
  seedOne(6, 'CFT_FX_SPOT_01', 'FX spot', 'FX_SPOT', ['PRD-000301', 'PRD-000305'], 'One delivery row per currency on the spot value date.'),
  seedOne(7, 'CFT_FX_FWD_01', 'FX outright forward', 'FX_FORWARD', ['PRD-000302', 'PRD-000306'], 'One delivery row per currency on the forward value date, at spot plus points.'),
  seedOne(8, 'CFT_FX_SWAP_01', 'FX swap', 'FX_SWAP', ['PRD-000303', 'PRD-000307'], 'Near and far legs, four delivery rows, and the net by currency.'),
  seedOne(9, 'CFT_DI_BOND_01', 'Coupon bond', 'BOND', ['PRD-000401'], 'Coupon bonds: a settlement row at the price paid, a coupon row per remaining issue date, and redemption at maturity.', {}, '2026-11-14'),
  seedOne(10, 'CFT_DI_TBILL_01', 'Treasury bill and discount paper', 'DISCOUNT', ['PRD-000402', 'PRD-000403', 'PRD-000404'], 'Treasury bills, commercial paper and promissory notes: a settlement row at the price paid and one maturity row at face.', {}, '2026-11-14'),
];

/* ---------- store ---------- */
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
let seq = 0;
const stamp = () => new Date().toISOString().slice(0, 19);
const note = (action, extra) => ({ id: `cfa${++seq}`, action, by: CURRENT_USER.name, at: stamp(), ...extra });

export const useTemplates = () => useSyncExternalStore(subscribe, () => templates);
export const allTemplates = () => templates;
export const findTemplate = (id) => templates.find((t) => t.id === id) ?? null;
export const templateByCode = (code) => templates.find((t) => t.code === code) ?? null;
// the template a product is attached to
export const templateOfProduct = (productId) => templates.find((t) => t.products.includes(productId)) ?? null;

const CODE = /^[A-Z][A-Z0-9_]{2,39}$/;
export function validateTemplate(v, id) {
  const e = {};
  const code = String(v.code ?? '').trim();
  if (!code) e.code = 'Enter a template code.';
  else if (!CODE.test(code)) e.code = 'Use capitals, digits and underscores, 3 to 40 characters.';
  else if (templates.some((t) => t.id !== id && t.code === code)) e.code = 'Another template already uses this code.';
  if (!String(v.name ?? '').trim()) e.name = 'Enter a template name.';
  if (!v.type) e.type = 'Choose the product.';
  if (!v.products?.length) e.products = 'Attach at least one sub product.';
  else {
    const taken = v.products.map((p) => [p, templates.find((t) => t.id !== id && t.products.includes(p))]).find(([, t]) => t);
    if (taken) e.products = `${taken[0]} is already on ${taken[1].code}; a sub product uses one template.`;
  }
  if (v.repayment === 'Amortising' && !v.instalments) e.instalments = 'Choose how often instalments are paid.';
  return e;
}

const clean = (v) => {
  const keep = (k, ok) => (ok ? v[k] : '');
  return {
    code: String(v.code).trim(),
    name: String(v.name).trim(),
    type: v.type,
    description: String(v.description ?? '').trim(),
    products: v.products,
    flows: flowsOf(v.type, v.repayment).filter((f) => requiredFlow(v.type, f, v.repayment) || v.flows.includes(f)),
    repayment: keep('repayment', has.repayment(v.type)),
    instalments: v.repayment === 'Amortising' ? v.instalments : '',
    bdc: keep('bdc', has.bdc(v.type)),
    accrualDates: keep('accrualDates', has.accrualDates(v.type)),
    netRow: keep('netRow', has.netRow(v.type)),
    view: keep('view', has.view(v.type)),
    columns: LAYOUTS[cfType(v.type).layout].columns.filter((c) => FIXED_COLUMNS.includes(c) || v.columns.includes(c)),
  };
};

export const cftStore = {
  create(v) {
    const n = Math.max(0, ...templates.map((t) => Number(t.id.slice(4)))) + 1;
    const id = `CFT-${String(n).padStart(4, '0')}`;
    const now = stamp();
    const c = clean(v);
    templates = [{ id, ...c, status: 'Active', createdAt: now, createdBy: CURRENT_USER.name, updatedAt: now, activity: [note('Created the template', { note: `${c.products.length} product${c.products.length === 1 ? '' : 's'} attached` })] }, ...templates];
    emit();
    return id;
  },
  update(id, v) {
    templates = templates.map((t) => (t.id === id ? { ...t, ...clean(v), updatedAt: stamp(), activity: [note('Edited the template'), ...t.activity] } : t));
    emit();
  },
  setStatus(id, status) {
    templates = templates.map((t) => (t.id === id ? { ...t, status, updatedAt: stamp(), activity: [note(status === 'Active' ? 'Activated the template' : 'Deactivated the template'), ...t.activity] } : t));
    emit();
  },
  recycle(id) {
    templates = templates.filter((t) => t.id !== id);
    emit();
  },
};

// the sample values a New template opens with
export const sampleTemplate = () => ({ code: 'CFT_MM_TERM_02', name: 'Money market term, SME', type: 'MM_TERM', description: 'Fixed-term SME placements repaid at maturity.', products: ['PRD-000213'], ...defaultsFor('MM_TERM') });

/* ---------- preview: what a deal's Cashflows tab looks like under the template (BRD Part 2 worked examples) ---------- */
const fmt = (n, dp = 2) => (n == null || n === '' ? '' : Number(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }));
const r2 = (n) => Math.round(n * 100) / 100;
const iso = (d) => d.toISOString().slice(0, 10);
const day = (s) => new Date(`${s}T00:00:00Z`);
const addMonths = (s, m) => {
  const d = day(s);
  d.setUTCMonth(d.getUTCMonth() + m);
  return iso(d);
};
const between = (a, b) => Math.round((day(b) - day(a)) / 864e5);
const dmy = (s) => (s && /^\d{4}-/.test(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : s);

// rows hold values by column name, the flow key they belong to, and the deal the sample is
function sampleRows(type, t) {
  const START = '2026-11-05';
  if (type === 'MM_TERM' && t.repayment === 'Amortising') {
    const step = { Monthly: 1, Quarterly: 3, 'Half-yearly': 6 }[t.instalments] ?? 3;
    const n = 12 / step;
    const P = 1200000000;
    const each = P / n;
    const rows = [
      { flow: 'fee', 'Flow Type': 'Fee', 'Payment Date': START, Total: -250000, Status: 'Fixed' },
      { flow: 'placement', 'Flow Type': 'Drawdown', 'Payment Date': START, Principal: -P, Total: -P, Status: 'Fixed' },
    ];
    let open = P;
    let from = START;
    for (let i = 1; i <= n; i += 1) {
      const to = addMonths(START, i * step);
      const days = between(from, to);
      const int = r2((open * 0.215 * days) / 365);
      rows.push({ flow: 'instalment', 'Flow Type': 'Instalment', 'Accrual Start': from, 'Accrual End': to, Days: days, 'Payment Date': to, 'Opening Principal': open, 'Rate %': '21.50000000', Principal: each, Interest: int, Total: each + int, Status: i === 1 ? 'Fixed' : 'Projected' });
      open -= each;
      from = to;
    }
    return { deal: `Loan NGN 1,200,000,000.00 at 21.50%, 12 months, ${t.instalments?.toLowerCase() || 'quarterly'} instalments`, ccy: 'NGN', rows };
  }
  if (type === 'MM_TERM' || type === 'MM_SECURED') {
    const P = 800000000;
    const end = '2027-02-03';
    const int = 36493150.68;
    return {
      deal: `${type === 'MM_SECURED' ? 'Secured placement' : 'Placement'} NGN 800,000,000.00 at 18.50%, 90 days`,
      ccy: 'NGN',
      rows: [
        { flow: 'fee', 'Flow Type': 'Fee', 'Payment Date': START, Principal: '', Total: -25000, Status: 'Fixed' },
        { flow: 'placement', 'Flow Type': 'Placement', 'Payment Date': START, Principal: -P, Total: -P, Status: 'Fixed' },
        { flow: 'secIn', 'Flow Type': 'Securities Receipt · NGFGN0329', 'Payment Date': START, 'Opening Principal': 'Nominal 900,000,000', Total: '', Status: 'Fixed' },
        { flow: 'interest', 'Flow Type': 'Interest', 'Accrual Start': START, 'Accrual End': end, Days: 90, 'Payment Date': end, 'Opening Principal': P, 'Rate %': '18.50000000', Interest: int, Total: int, Status: 'Fixed' },
        { flow: 'tax', 'Flow Type': 'Tax (WHT 10%)', 'Payment Date': end, Interest: -3649315.07, Total: -3649315.07, Status: 'Fixed' },
        { flow: 'maturity', 'Flow Type': 'Maturity', 'Payment Date': end, Principal: P, Total: P, Status: 'Fixed' },
        { flow: 'secOut', 'Flow Type': 'Securities Return · NGFGN0329', 'Payment Date': end, 'Opening Principal': 'Nominal 900,000,000', Total: '', Status: 'Fixed' },
      ],
    };
  }
  if (type === 'MM_CALL') {
    return {
      deal: 'Call placement NGN 200,000,000.00 at 17.00% from 05/11/2026',
      ccy: 'NGN',
      rows: [
        { flow: 'placement', 'Flow Type': 'Placement', 'Payment Date': START, Principal: -200000000, Total: -200000000, Status: 'Fixed' },
        { flow: 'interest', 'Flow Type': 'Interest (open)', 'Accrual Start': START, 'Accrual End': '2026-12-05', Days: 30, 'Payment Date': '2026-12-07 +2d', 'Opening Principal': 200000000, 'Rate %': '17.00000000', Interest: 2794520.55, Total: 2794520.55, Status: 'Projected' },
        { flow: 'tax', 'Flow Type': 'Tax (WHT 10%)', 'Payment Date': '2026-12-07', Interest: -279452.06, Total: -279452.06, Status: 'Projected' },
        { flow: 'maturity', 'Flow Type': 'Maturity (on call)', 'Payment Date': 'On notice', Principal: 200000000, Total: 200000000, Status: 'Projected' },
      ],
    };
  }
  if (type === 'REPO') {
    const end = '2026-12-03';
    return {
      deal: 'Reverse repo NGN 1,000,000,000.00 at 19.00%, 28 days',
      ccy: 'NGN',
      rows: [
        { flow: 'repoStart', Leg: 'Cash', 'Flow Type': 'Repo Start', 'Payment Date': START, 'ISIN / Ccy': 'NGN', Principal: -1000000000, Total: -1000000000, Status: 'Fixed' },
        { flow: 'secIn', Leg: 'Securities', 'Flow Type': 'Securities Receipt', 'Payment Date': START, 'ISIN / Ccy': 'NGFGN0329', Nominal: 1050000000, Total: '', Status: 'Fixed' },
        { flow: 'fee', Leg: 'Cash', 'Flow Type': 'Fee', 'Payment Date': START, 'ISIN / Ccy': 'NGN', Total: -15000, Status: 'Fixed' },
        { flow: 'repoEnd', Leg: 'Cash', 'Flow Type': 'Repo End', 'Payment Date': end, 'ISIN / Ccy': 'NGN', 'Rate %': '19.00000000', Principal: 1000000000, Interest: 14575342.47, Total: 1014575342.47, Status: 'Fixed' },
        { flow: 'tax', Leg: 'Cash', 'Flow Type': 'Tax (WHT 10%)', 'Payment Date': end, 'ISIN / Ccy': 'NGN', Interest: -1457534.25, Total: -1457534.25, Status: 'Fixed' },
        { flow: 'secOut', Leg: 'Securities', 'Flow Type': 'Securities Return', 'Payment Date': end, 'ISIN / Ccy': 'NGFGN0329', Nominal: -1050000000, Total: '', Status: 'Fixed' },
      ],
    };
  }
  if (type.startsWith('FX')) {
    const legs =
      type === 'FX_SWAP'
        ? [
            ['Near', '2026-11-09', 1500],
            ['Far', '2027-02-09', 1560],
          ]
        : [[type === 'FX_SPOT' ? 'Spot' : 'Forward', type === 'FX_SPOT' ? '2026-11-09' : '2027-02-05', type === 'FX_SPOT' ? 1500 : 1530]];
    const rows = legs.flatMap(([leg, d, rate], i) => {
      const s = type === 'FX_SWAP' && i === 1 ? -1 : 1;
      return [
        { flow: 'delivery', Leg: leg, 'Flow Type': 'FX Delivery', 'Payment Date': d, Ccy: 'USD', Amount: s * 2000000, Rate: fmt(rate, 4), Status: 'Fixed' },
        { flow: 'delivery', Leg: leg, 'Flow Type': 'FX Delivery', 'Payment Date': d, Ccy: 'NGN', Amount: -s * 2000000 * rate, Rate: fmt(rate, 4), Status: 'Fixed' },
      ];
    });
    rows.push({ flow: 'fee', Leg: legs[0][0], 'Flow Type': 'Fee', 'Payment Date': legs[0][1], Ccy: 'NGN', Amount: -10000, Rate: '', Status: 'Fixed' });
    const net =
      type === 'FX_SWAP' && t.netRow === 'Show'
        ? [
            { net: true, Leg: 'Net', 'Flow Type': 'Net by currency', Ccy: 'USD', Amount: 0 },
            { net: true, Leg: 'Net', 'Flow Type': 'Net by currency', Ccy: 'NGN', Amount: 120000000 },
          ]
        : [];
    const deal = type === 'FX_SWAP' ? 'Swap USD 2,000,000.00 at 1,500.0000 near and 1,560.0000 far' : `${legs[0][0]} buy USD 2,000,000.00 at ${fmt(legs[0][2], 4)}`;
    return { deal, ccy: null, rows, net };
  }
  if (type === 'BOND') {
    const N = 2000000;
    const c = 63750;
    const coupons = ['2027-03-17', '2027-09-17'].map((d, i) => ({ flow: 'coupon', 'Flow Type': `Coupon ${i + 1} of 17`, 'Accrual Start': i ? '2027-03-17' : '2026-09-17', 'Accrual End': d, Days: 180, 'Payment Date': d, Face: N, 'Rate %': '6.37500000', Interest: c, Total: c, Status: 'Fixed' }));
    return {
      deal: 'Buy USD 2,000,000.00 of a 6.375% bond at 101.250',
      ccy: 'USD',
      rows: [
        { flow: 'settlement', 'Flow Type': 'Settlement', 'Payment Date': '2026-12-14', Face: N, Principal: -2025000, Interest: -30812.5, Total: -2055812.5, Status: 'Fixed' },
        { flow: 'fee', 'Flow Type': 'Fee', 'Payment Date': '2026-12-14', Total: -500, Status: 'Fixed' },
        coupons[0],
        { flow: 'tax', 'Flow Type': 'Tax (WHT 10%)', 'Payment Date': '2027-03-17', Interest: -6375, Total: -6375, Status: 'Fixed' },
        coupons[1],
        { flow: 'coupon', more: true, 'Flow Type': '… 14 more coupons of 63,750.00' },
        { flow: 'maturity', 'Flow Type': 'Maturity (coupon 17 + redemption)', 'Accrual Start': '2034-09-17', 'Accrual End': '2035-03-17', Days: 180, 'Payment Date': '2035-03-17', Face: N, 'Rate %': '6.37500000', Principal: N, Interest: c, Total: N + c, Status: 'Fixed' },
      ],
    };
  }
  if (type === 'DISCOUNT') {
    return {
      deal: 'Treasury bill NGN 5,000,000,000.00 at 17.50%, 182 days',
      ccy: 'NGN',
      rows: [
        { flow: 'settlement', 'Flow Type': 'Settlement', 'Payment Date': START, Face: 5000000000, 'Discount Rate %': '17.50000000', Price: '91.273973', Principal: -4563698650, Total: -4563698650, Status: 'Fixed' },
        { flow: 'fee', 'Flow Type': 'Fee', 'Payment Date': START, Total: -50000, Status: 'Fixed' },
        { flow: 'maturity', 'Flow Type': 'Maturity', 'Payment Date': '2027-05-06', Face: 5000000000, Principal: 5000000000, Discount: 436301350, Total: 5000000000, Status: 'Fixed' },
        { flow: 'tax', 'Flow Type': 'Tax (WHT 10% of discount)', 'Payment Date': '2027-05-06', Discount: -43630135, Total: -43630135, Status: 'Fixed' },
      ],
    };
  }
  return { deal: '', ccy: null, rows: [] };
}

const MONEY = new Set(['Principal', 'Interest', 'Total', 'Amount', 'Discount', 'Opening Principal', 'Face', 'Nominal']);
// the preview the template's page and form show: sample deal, the chosen columns, the chosen flows, a totals row
export function previewOf(t) {
  if (!cfType(t.type)) return null;
  const s = sampleRows(t.type, t);
  const cols = LAYOUTS[cfType(t.type).layout].columns.filter((c) => FIXED_COLUMNS.includes(c) || t.columns.includes(c));
  const on = new Set(t.flows);
  const rows = s.rows.filter((r) => on.has(r.flow) || requiredFlow(t.type, r.flow, t.repayment));
  let n = 0;
  const shown = rows.map((r) => (r.more ? { ...r, '#': '' } : { ...r, '#': ++n }));
  const view = t.view || 'All rows';
  const picked = shown.filter((r) => view === 'All rows' || r.more || (view === 'Interest' ? r.Interest != null && r.Interest !== '' : view === 'Principal' ? r.Principal != null && r.Principal !== '' : r['Payment Date'] <= '2027-11-05'));
  const totals = {};
  ['Principal', 'Interest', 'Discount', 'Total'].forEach((c) => {
    const vals = picked.filter((r) => typeof r[c] === 'number');
    if (vals.length) totals[c] = r2(vals.reduce((a, r) => a + r[c], 0));
  });
  const cell = (r, c) => {
    const v = r[c];
    if (v == null || v === '') return '';
    if (c === 'Payment Date' || c === 'Accrual Start' || c === 'Accrual End') {
      const [d, moved] = String(v).split(' ');
      return moved ? `${dmy(d)} ${moved}` : dmy(d);
    }
    return MONEY.has(c) && typeof v === 'number' ? fmt(v) : String(v);
  };
  return {
    deal: s.deal,
    ccy: s.ccy,
    columns: cols,
    money: (c) => MONEY.has(c) || ['Rate %', 'Rate', 'Days', 'Discount Rate %', 'Price'].includes(c),
    rows: picked.map((r) => ({ key: `${r['#']}-${r['Flow Type']}-${r.Ccy ?? ''}`, more: r.more, cells: cols.map((c) => (r.more && c !== 'Flow Type' ? '' : cell(r, c))) })),
    net: (s.net ?? []).map((r) => ({ key: `net-${r.Ccy}`, cells: cols.map((c) => cell(r, c)) })),
    // a sample that leaves rows out (the bond's middle coupons) gets no totals row: it would not add up to the deal
    totals: s.ccy && !picked.some((r) => r.more) ? { label: `${picked.filter((r) => !r.more).length} flows`, cells: cols.map((c) => (c === 'Flow Type' ? `${picked.filter((r) => !r.more).length} flows` : totals[c] != null ? fmt(totals[c]) : '')) } : null,
  };
}
