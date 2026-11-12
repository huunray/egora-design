import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from './mockData.js';
import { withRole } from './legalEntities.js';
import { allTradingBooks, findCategory, productClassesOf } from './tradingBooks.js';

/*
 * Configuration › Rules Engine (Business Rules Composer), mock data until the API exists.
 *
 * A rule is a named, reusable set of conditions (Code + Description + conditions joined by IF / AND / OR).
 * It only answers "does this record match?". The screen that attaches it decides what happens, e.g. an
 * trading book posts with an attached Account Rule (a posting rule) when it matches.
 *
 * Every rule has versions. A version is Draft → Pending approval → Active (→ Superseded by the next one),
 * or Rejected; an Active version can be Suspended or run past its expiry. One open version (Draft or
 * Pending approval) per rule at a time (RUL-004). The maker can't approve their own change (RUL-010).
 */

export const RULES_BASE = '/configuration/rules';
export const RULE_NEW = `${RULES_BASE}/new`;
export const rulePath = (code) => `${RULES_BASE}/${encodeURIComponent(code)}`;

/* ---------- reference data ---------- */

// [product class, data-object prefix, sub-categories, sub-products ([code, name, sub-category])]
const CLASS_SPEC = [
  ['Bonds', 'BOND',
    ['SBD [State Bond]', 'EBD [Eurobond]', 'FGBD [Foreign Bond]', 'BND [Bonds]', 'CBD [Corporate Bond]', 'FBD [Federal Bond]', 'SBS 010 [Sukuk Bonds]', 'MBD [Municipal Bond]'],
    [['FI203 [FederalBond]', 'FBD [Federal Bond]'], ['SBE 01 [Sukuk Bonds and Ethical Equities]', 'SBS 010 [Sukuk Bonds]'], ['FI222 [FGNBND222]', 'FBD [Federal Bond]'], ['FI204 [Eurobond]', 'EBD [Eurobond]'], ['FI205 [CorporateBond]', 'CBD [Corporate Bond]'], ['BND001 [Bond test trade]', 'BND [Bonds]']]],
  ['Borrowing & Lending', 'BORLEND', ['BRL [Borrowing]', 'LND [Lending]'], [['BL101 [Interbank Borrowing]', 'BRL [Borrowing]'], ['BL201 [Interbank Lending]', 'LND [Lending]']]],
  ['Business Role Limit', 'BRLIMIT', ['BRL [Business Role Limit]'], []],
  ['Call Account', 'CALLACC', ['CAC [Call Account]'], [['CA001 [Call Account NGN]', 'CAC [Call Account]']]],
  ['Call Deposits', 'CALLDEP', ['CDP [Call Deposit]', 'FDP [Fixed Deposit]'], [['CD001 [Call Deposit NGN]', 'CDP [Call Deposit]'], ['FD030 [Fixed Deposit 30 days]', 'FDP [Fixed Deposit]']]],
  ['Collateral Management', 'COLLAT', ['COL [Collateral]'], []],
  ['Contract For Difference', 'CFD', ['CFD [Contract For Difference]'], []],
  ['Counter Party Limit', 'CPLIMIT', ['CPL [Counterparty Limit]'], []],
  ['Country Limit', 'CTRYLIMIT', ['CTL [Country Limit]'], []],
  ['Cross Currency Swap', 'CCS', ['CCS [Cross Currency Swap]'], []],
  ['Currency Limit', 'CCYLIMIT', ['CYL [Currency Limit]'], []],
  ['Currency Options', 'CCYOPT', ['OPT [Vanilla Option]'], []],
  ['Desk Limit', 'DESKLIMIT', ['DSL [Desk Limit]'], []],
  ['Equity', 'EQUITY', ['EQT [Listed Equity]', 'UEQ [Unlisted Equity]'], [['EQ001 [NGX Listed Equity]', 'EQT [Listed Equity]']]],
  ['Exchange Traded Funds', 'ETF', ['ETF [Exchange Traded Fund]'], []],
  ['Forex Forward', 'FXFWD', ['FXF [FX Forward]', 'NDF [Non-Deliverable Forward]'], [['FX301 [Outright Forward]', 'FXF [FX Forward]'], ['FX302 [NDF USD/NGN]', 'NDF [Non-Deliverable Forward]']]],
  ['Forex Spot', 'FXSPOT', ['FXS [FX Spot]'], [['FX101 [FX Spot]', 'FXS [FX Spot]']]],
  ['Forex Swap', 'FXSWAP', ['FXW [FX Swap]'], [['FX201 [FX Swap]', 'FXW [FX Swap]']]],
  ['Forward Rate Agreement', 'FRA', ['FRA [Forward Rate Agreement]'], []],
  ['Futures', 'FUTURES', ['FUT [Futures]'], []],
];
export const PRODUCT_CLASSES = CLASS_SPEC.map(([c]) => c);
const CLASS = Object.fromEntries(CLASS_SPEC.map(([c, prefix, subs, products]) => [c, { prefix, subs, products }]));
export const subCategoriesOf = (pc) => CLASS[pc]?.subs ?? [];
export const subProductsOf = (pc, sub) => (CLASS[pc]?.products ?? []).filter(([, s]) => !sub || s === sub).map(([p]) => p);
// short label for a sub-category, e.g. "BND [Bonds]" → "BND"
export const subCode = (s) => (s ?? '').split(' [')[0];

export const SERVICES = ['Master', 'Create', 'Amend', 'Cancel', 'Milestone', 'Dematerialize'];
const ACTION = { Master: 'MASTER', Create: 'CREATE', Amend: 'AMEND', Cancel: 'CANCEL', Milestone: 'MILESTONE', Dematerialize: 'DEMATERILIZE' };
const DEMAT_CLASSES = ['Bonds', 'Equity'];
export const dataObjectsOf = (pc) => {
  const c = CLASS[pc];
  if (!c) return [];
  return ['CREATE', 'AMEND', 'CANCEL', ...(DEMAT_CLASSES.includes(pc) ? ['DEMATERILIZE'] : [])].map((a) => `${c.prefix}${a}`);
};
// the data object that matches a product class and service, when there is one
export const dataObjectFor = (pc, service) => dataObjectsOf(pc).find((d) => d === `${CLASS[pc]?.prefix}${ACTION[service]}`) ?? '';
const classOfObject = (dobj) => PRODUCT_CLASSES.find((pc) => dataObjectsOf(pc).includes(dobj));

// Category: what kind of rule it is, which decides where it can be attached
export const CATEGORIES = ['Process Flow', 'Process Event', 'Charges', 'Financial Message', 'Validation', 'Account Rule', 'Settlement', 'Notifications', 'Product Milestone', 'Advices', 'Documents', 'Cashflow'];
export const ATTACH_POINT = {
  'Account Rule': 'Trading Books (Static Data)',
  Charges: 'Charges set-up',
  Validation: 'Product and deal validation',
  Settlement: 'Settlement and SSI set-up',
  'Financial Message': 'Confirmation and message set-up',
  Cashflow: 'Cashflow set-up',
  'Product Milestone': 'Product milestones',
  'Process Flow': 'Process flows',
  'Process Event': 'Process events',
  Notifications: 'Notifications',
  Advices: 'Advices',
  Documents: 'Documents',
};

// Legal entities: the bank's own booking entities (Processing Orgs)
export const legalEntities = () => {
  const names = withRole('Processing Org').map((e) => e.shortName);
  return names.length ? names : ['MERISTEM', 'EGORA'];
};

export const FIELD_TYPES = ['List', 'Amount', 'Number', 'Currency', 'Date'];
const CURRENCY_CODES = ['USD', 'NGN', 'EUR', 'GBP', 'ZAR', 'GHS', 'KES', 'JPY', 'CNY'];
const COUNTERPARTIES = ['CPTY_CORP_B', 'ACCESS_BANK', 'ZENITH_BANK', 'FIRST_BANK', 'GTBANK', 'STANBIC_IBTC', 'CBN', 'DANGOTE_IND'];
const CPTY_TYPES = ['Bank', 'Corporate', 'Individual', 'Central Bank', 'Fund'];

// [key, label, field type, list values]
const F = {
  bank_portfolio: ['Bank Portfolio', 'List', ['AFS', 'HFT', 'HTM']],
  trade_direction: ['Trade Direction', 'List', ['Buy', 'Sell']],
  counterparty: ['Counterparty', 'List', COUNTERPARTIES],
  counterparty_type: ['Counterparty Type', 'List', CPTY_TYPES],
  amount_usd: ['Amount (USD eq.)', 'Amount'],
  face_value: ['Face Value', 'Amount'],
  realised_pnl: ['Realised P&L', 'Amount'],
  clean_price: ['Clean Price', 'Number'],
  tenor_days: ['Tenor (days)', 'Number'],
  rate: ['Rate', 'Number'],
  currency: ['Currency', 'Currency', CURRENCY_CODES],
  buy_currency: ['Buy Currency', 'Currency', CURRENCY_CODES],
  sell_currency: ['Sell Currency', 'Currency', CURRENCY_CODES],
  currency_pair: ['Currency Pair', 'List', ['USD/NGN', 'EUR/USD', 'GBP/USD', 'EUR/NGN', 'GBP/NGN', 'USD/ZAR']],
  trade_date: ['Trade Date', 'Date'],
  settlement_date: ['Settlement Date', 'Date'],
  value_date: ['Value Date', 'Date'],
  maturity_date: ['Maturity Date', 'Date'],
};
const toField = (key) => ({ key, label: F[key][0], type: F[key][1], values: F[key][2] ?? null });
export const ALL_FIELDS = Object.keys(F).map(toField);
export const findField = (key) => (F[key] ? toField(key) : null);
const FIELDS_OF = {
  BOND: ['bank_portfolio', 'trade_direction', 'counterparty', 'counterparty_type', 'amount_usd', 'face_value', 'realised_pnl', 'clean_price', 'tenor_days', 'currency', 'trade_date', 'settlement_date'],
  FX: ['trade_direction', 'counterparty', 'counterparty_type', 'amount_usd', 'currency_pair', 'buy_currency', 'sell_currency', 'rate', 'tenor_days', 'trade_date', 'value_date'],
  MM: ['trade_direction', 'counterparty', 'counterparty_type', 'amount_usd', 'rate', 'tenor_days', 'currency', 'trade_date', 'maturity_date'],
  ANY: ['bank_portfolio', 'trade_direction', 'counterparty', 'counterparty_type', 'amount_usd', 'tenor_days', 'currency', 'trade_date', 'settlement_date'],
};
const FAMILY = { Bonds: 'BOND', 'Forex Spot': 'FX', 'Forex Forward': 'FX', 'Forex Swap': 'FX', 'Currency Options': 'FX', 'Cross Currency Swap': 'FX', 'Call Account': 'MM', 'Call Deposits': 'MM', 'Borrowing & Lending': 'MM' };
// the fields a data object offers in Compose New (optionally of one field type)
export const fieldsOf = (dobj, type) => {
  const pc = classOfObject(dobj);
  if (!pc) return [];
  return FIELDS_OF[FAMILY[pc] ?? 'ANY'].map(toField).filter((f) => !type || f.type === type);
};

export const OPERATORS = ['=', '≠', 'in list', '<', '<=', '>', '>=', 'between'];
export const operatorsFor = (type) => (type === 'List' || type === 'Currency' ? ['=', '≠', 'in list'] : OPERATORS);

/* ---------- conditions and the "Reads" sentence ---------- */

const ddmmyyyy = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso ?? '');
export const showDate = (iso) => (iso ? ddmmyyyy(iso) : '—');
const showValue = (field, v) => {
  if (field?.type === 'Amount' || field?.type === 'Number') {
    const n = Number(v);
    return Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 6 }) : String(v);
  }
  if (field?.type === 'Date') return ddmmyyyy(v);
  return String(v);
};
// "Bank Portfolio = AFS", "Tenor (days) between 30 and 90", "Settlement Date > Trade Date"
export function expression(c) {
  const f = findField(c.field);
  const label = f?.label ?? c.field;
  if (c.compareAgainst === 'SAME_DATA_FIELD') return `${label} ${c.operator} ${findField(c.secondaryField)?.label ?? c.secondaryField}`;
  const vals = (c.value ?? []).map((v) => showValue(f, v));
  if (c.operator === 'between') return `${label} between ${vals[0] ?? '?'} and ${vals[1] ?? '?'}`;
  if (c.operator === 'in list') return `${label} in list (${vals.join(', ')})`;
  return `${label} ${c.operator} ${vals[0] ?? '?'}`;
}
export const conditionsText = (conditions = []) => conditions.map((c, i) => `${i === 0 ? 'IF' : c.join} ${expression(c)}`).join(' ');
// IF Bank Portfolio = AFS AND Trade Direction = Buy — for Bonds › BND [Bonds], on Create (MERISTEM)
export function readsOf(d) {
  if (!d) return '';
  const cond = conditionsText(d.conditions);
  const where = [d.productClass, d.subCategory].filter(Boolean).join(' › ');
  const tail = [where && `for ${where}`, d.service && `on ${d.service}`].filter(Boolean).join(', ');
  const ent = d.legalEntity ? ` (${d.legalEntity})` : '';
  const rest = `${tail}${ent}`.trim();
  if (!cond) return rest;
  return rest ? `${cond} — ${rest}` : cond;
}
// renumber and fix the joins after a change: the first condition is always IF
export const normalizeConditions = (list) => list.map((c, i) => ({ ...c, seq: i + 1, join: i === 0 ? 'IF' : c.join === 'IF' ? 'AND' : c.join }));

// Does a record match? AND binds tighter than OR; a condition on a missing field is false
export function evaluate(conditions, record) {
  const test = (c) => {
    const a = record[c.field];
    if (a == null || a === '') return false;
    const vals = c.compareAgainst === 'SAME_DATA_FIELD' ? [record[c.secondaryField]] : c.value ?? [];
    const num = (x) => (typeof x === 'number' ? x : /^\d{4}-\d{2}-\d{2}/.test(String(x)) ? Date.parse(x) : Number(x));
    const [b, b2] = vals;
    switch (c.operator) {
      case '=': return String(a) === String(b);
      case '≠': return String(a) !== String(b);
      case 'in list': return vals.map(String).includes(String(a));
      case '<': return num(a) < num(b);
      case '<=': return num(a) <= num(b);
      case '>': return num(a) > num(b);
      case '>=': return num(a) >= num(b);
      case 'between': return num(a) >= num(b) && num(a) <= num(b2);
      default: return false;
    }
  };
  const groups = [[]];
  conditions.forEach((c, i) => {
    if (i > 0 && c.join === 'OR') groups.push([]);
    groups[groups.length - 1].push(c);
  });
  return groups.some((g) => g.length > 0 && g.every(test));
}

/* ---------- dates ---------- */

const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = () => isoOf(new Date());
export const tomorrowIso = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return isoOf(d);
};
const nowIso = () => new Date().toISOString();
export const dateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/* ---------- messages ---------- */

export const RUL = {
  'RUL-001': 'Approved. Version {v} is active from {date}.',
  'RUL-002': '{field} is required.',
  'RUL-003': 'Effective From must be after today.',
  'RUL-004': 'A draft already exists for {rule} and {entity}.',
  'RUL-005': '{value} is not valid for {field}.',
  'RUL-006': '{rule} is not active.',
  'RUL-007': 'A rule that relaxes a control needs an expiry date.',
  'RUL-010': 'You made this change and cannot approve it.',
  'RUL-014': 'Only draft versions can be changed.',
};
export const rul = (code, vars = {}) => `${code} · ${RUL[code].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? k)}`;

/* ---------- seed ---------- */

const cond = (join, field, operator, value, extra = {}) => ({ join, fieldType: findField(field).type, field, compareAgainst: 'VALUE', operator, value: [].concat(value), secondaryField: null, ...extra });
const bond = (sub = 'BND [Bonds]') => ({ productClass: 'Bonds', subCategory: sub, subProduct: '', service: 'Create', dataObject: 'BONDCREATE' });
const SARAH = 'Sarah Ojomo';
const OMO = 'Omotoyosi Iodeyeyiwa';
const ME = CURRENT_USER.name;

// [code, description, category, data, conditions, versions spec]
const SEED = [
  ['BNDBANKAFSBUY', 'Bond Bank AFS Buy', 'Account Rule', bond(), [cond('IF', 'bank_portfolio', '=', 'AFS'), cond('AND', 'trade_direction', '=', 'Buy')], [{ status: 'Active', from: '2026-07-01', at: '2026-06-24T10:12:00' }]],
  ['BNDBANKAFSSELL', 'Bond Bank AFS Sell Profit', 'Account Rule', bond(), [cond('IF', 'bank_portfolio', '=', 'AFS'), cond('AND', 'trade_direction', '=', 'Sell'), cond('AND', 'realised_pnl', '>', 0)], [{ status: 'Superseded', from: '2026-06-01', at: '2026-05-22T09:40:00', conditions: [cond('IF', 'bank_portfolio', '=', 'AFS'), cond('AND', 'trade_direction', '=', 'Sell')] }, { status: 'Active', from: '2026-08-01', at: '2026-07-28T15:05:00', reason: 'Split AFS sales into profit and loss legs · Finance memo FM-0187' }]],
  ['BNDBANKAFSSELLLOSS', 'Bond Bank AFS Sell Loss', 'Account Rule', bond(), [cond('IF', 'bank_portfolio', '=', 'AFS'), cond('AND', 'trade_direction', '=', 'Sell'), cond('AND', 'realised_pnl', '<', 0)], [{ status: 'Active', from: '2026-08-01', at: '2026-07-28T15:09:00' }]],
  ['BNDBANKHTMBUY', 'Bond Bank HTM Buy', 'Account Rule', bond(), [cond('IF', 'bank_portfolio', '=', 'HTM'), cond('AND', 'trade_direction', '=', 'Buy')], [{ status: 'Active', from: '2026-07-01', at: '2026-06-24T10:20:00' }]],
  ['BNDBANKHFTBUY', 'Bond Bank HFT Buy', 'Account Rule', bond(), [cond('IF', 'bank_portfolio', '=', 'HFT'), cond('AND', 'trade_direction', '=', 'Buy')], [{ status: 'Pending approval', from: '2026-11-15', at: '2026-11-06T11:32:00', maker: ME, reason: 'New HFT desk mandate · ALCO minute 2026/41' }]],
  ['BNDCSHFLWBUY', 'Bond Buy Cashflow', 'Cashflow', bond(), [cond('IF', 'trade_direction', '=', 'Buy')], [{ status: 'Active', from: '2026-07-01', at: '2026-06-25T08:50:00' }]],
  ['FXCOMMCORPB', 'FX commission 0.10% – CPTY_CORP_B', 'Charges', { productClass: 'Forex Spot', subCategory: 'FXS [FX Spot]', subProduct: '', service: 'Create', dataObject: 'FXSPOTCREATE' }, [cond('IF', 'counterparty', '=', 'CPTY_CORP_B'), cond('AND', 'amount_usd', '>=', 1000000)], [{ status: 'Active', from: '2026-10-01', at: '2026-09-24T13:15:00', relaxes: true, expires: '2026-12-31', reason: 'Finance memo FM-0211 of 22/10/2026 · reduced commission for CPTY_CORP_B' }]],
  ['FXFWDLONGTENOR', 'FX Forward over 365 days', 'Validation', { productClass: 'Forex Forward', subCategory: 'FXF [FX Forward]', subProduct: '', service: 'Create', dataObject: 'FXFWDCREATE' }, [cond('IF', 'tenor_days', '>', 365)], [{ status: 'Pending approval', from: '2026-11-20', at: '2026-11-07T09:05:00', maker: SARAH, reason: 'Market Risk policy MR-12: forwards beyond one year need desk-head sign-off' }]],
  // one plain posting rule per product group, so every trading book has a rule to attach (posting rules are required on a book)
  ...[
    ['BNDTRADEPOST', 'Bond trading postings', 'Bonds', 'BND [Bonds]'],
    ['FXSPOTPOST', 'FX Spot postings', 'Forex Spot', 'FXS [FX Spot]'],
    ['FXFWDPOST', 'FX Forward and NDF postings', 'Forex Forward', 'FXF [FX Forward]'],
    ['FXSWAPPOST', 'FX Swap postings', 'Forex Swap', 'FXW [FX Swap]'],
    ['CCYOPTPOST', 'FX Option postings', 'Currency Options', 'OPT [Vanilla Option]'],
    ['MMDEPPOST', 'Money market placement postings', 'Call Deposits', 'CDP [Call Deposit]'],
    ['BORLENDPOST', 'Repo and loan postings', 'Borrowing & Lending', 'LND [Lending]'],
    ['CCSPOST', 'Swap postings', 'Cross Currency Swap', 'CCS [Cross Currency Swap]'],
    ['FRAPOST', 'FRA postings', 'Forward Rate Agreement', 'FRA [Forward Rate Agreement]'],
    ['FUTPOST', 'Futures postings', 'Futures', 'FUT [Futures]'],
    ['EQTPOST', 'Equity postings', 'Equity', 'EQT [Listed Equity]'],
    ['ETFPOST', 'ETF postings', 'Exchange Traded Funds', 'ETF [Exchange Traded Fund]'],
  ].map(([code, description, productClass, subCategory]) => [code, description, 'Account Rule', { productClass, subCategory, subProduct: '', service: 'Create', dataObject: dataObjectFor(productClass, 'Create') }, [cond('IF', 'trade_direction', 'in list', ['Buy', 'Sell'])], [{ status: 'Active', from: '2026-07-01', at: '2026-06-26T09:30:00' }]]),
];

let aseq = 0;
const act = (action, by, at, extra = {}) => ({ id: `ra${++aseq}`, action, by, at, ...extra });

function seedRule([code, description, category, data, conditions, specs]) {
  const versions = specs.map((s, i) => {
    const maker = s.maker ?? SARAH;
    const pending = s.status === 'Pending approval';
    return {
      no: i + 1,
      status: s.status,
      maker,
      submittedAt: s.at,
      checker: pending ? null : OMO,
      approvedAt: pending ? null : s.at.replace(/T(\d\d)/, (_, h) => `T${pad(Number(h) + 2)}`),
      origin: 'Basic',
      data: {
        description, category, ...data, legalEntity: 'MERISTEM',
        effectiveFrom: s.from, relaxes: Boolean(s.relaxes), expires: s.expires ?? '',
        reason: s.reason ?? 'Accounting policy AP-2026 · bond postings by portfolio',
        conditions: normalizeConditions(s.conditions ?? conditions),
      },
    };
  });
  const first = versions[0];
  const activity = versions.flatMap((v) => [
    act(v.no === 1 ? 'Created and submitted for approval' : `Version ${v.no} submitted for approval`, v.maker, v.submittedAt),
    ...(v.approvedAt ? [act(`Version ${v.no} approved`, v.checker, v.approvedAt)] : []),
  ]).reverse();
  return { code, createdBy: first.maker, createdAt: first.submittedAt, versions, activity };
}

/* ---------- skills (Advanced: the rule assistant) ---------- */

const SEED_SKILLS = [
  { id: 'sk-acc', name: 'Accounting postings', category: 'Account Rule', on: true, builtIn: true, instructions: 'Writes Account Rules (posting rules) that trading books attach.', glossary: [] },
  { id: 'sk-chg', name: 'Charges and waivers', category: 'Charges', on: false, builtIn: true, instructions: 'Writes Charges rules. A waiver, discount or lower rate relaxes a control, so it asks for an expiry date.', glossary: [] },
  { id: 'sk-val', name: 'Deal validation', category: 'Validation', on: false, builtIn: true, instructions: 'Writes Validation rules that stop or flag deals at capture.', glossary: [] },
  { id: 'sk-set', name: 'Settlement', category: 'Settlement', on: false, builtIn: true, instructions: 'Writes Settlement rules used by the settlement and SSI set-up.', glossary: [] },
  { id: 'sk-guard', name: 'Control checks', category: '', on: true, builtIn: true, instructions: 'Warns when a rule repeats an existing one and makes sure a rule that relaxes a control has an expiry date.', glossary: [] },
  {
    id: 'sk-desk', name: 'Bond desk terms', category: '', on: true, builtIn: false, instructions: 'Words the bond desk uses for counterparties and deal sizes.',
    glossary: [
      { phrase: 'prime client', field: 'counterparty_type', operator: '=', value: ['Corporate'] },
      { phrase: 'large ticket', field: 'amount_usd', operator: '>=', value: [5000000] },
      { phrase: 'short dated', field: 'tenor_days', operator: '<=', value: [90] },
    ],
    createdBy: SARAH, createdAt: '2026-10-30T10:00:00',
  },
];

/* ---------- store ---------- */

let state = {
  rules: SEED.map(seedRule),
  attachments: [
    // posting rules on trading books (Static Data › Trading Book)
    { id: 'att1', code: 'BNDBANKAFSBUY', targetType: 'TRADING_BOOK', targetId: 'TBK000120', attachedBy: SARAH, attachedAt: '2026-07-02T09:00:00' },
    { id: 'att2', code: 'BNDBANKAFSSELL', targetType: 'TRADING_BOOK', targetId: 'TBK000120', attachedBy: SARAH, attachedAt: '2026-08-02T09:00:00' },
    { id: 'att3', code: 'BNDBANKAFSSELLLOSS', targetType: 'TRADING_BOOK', targetId: 'TBK000120', attachedBy: SARAH, attachedAt: '2026-08-02T09:05:00' },
    { id: 'att4', code: 'BNDBANKAFSBUY', targetType: 'TRADING_BOOK', targetId: 'TBK000109', attachedBy: SARAH, attachedAt: '2026-07-03T10:00:00' },
    { id: 'att5', code: 'BNDBANKHTMBUY', targetType: 'TRADING_BOOK', targetId: 'TBK000125', attachedBy: SARAH, attachedAt: '2026-07-03T10:10:00' },
  ],
  skills: SEED_SKILLS,
};
let attSeq = 10;
let skillSeq = 10;
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useRules = () => useSyncExternalStore(subscribe, () => state);
export const getRules = () => state;
const ok = (extra = {}) => ({ ok: true, ...extra });
const fail = (error) => ({ ok: false, error });
const patchRule = (code, fn) => set({ rules: state.rules.map((r) => (r.code === code ? fn(r) : r)) });
const me = () => CURRENT_USER.name;

/* ---------- reading a rule ---------- */

export const findRule = (code) => state.rules.find((r) => r.code === code);
const isExpired = (v) => Boolean(v?.data.expires) && v.data.expires < todayIso();
// the version in force (Active or Suspended), the open one (Draft or Pending approval), and the newest
export const liveVersion = (r) => r.versions.find((v) => v.status === 'Active' || v.status === 'Suspended') ?? null;
export const openVersion = (r) => r.versions.find((v) => v.status === 'Draft' || v.status === 'Pending approval') ?? null;
export const latestVersion = (r) => r.versions[r.versions.length - 1];
// what the screens show: the version in force, else the open one, else the newest
export const shownVersion = (r) => liveVersion(r) ?? openVersion(r) ?? latestVersion(r);
// one status only: a change waiting for approval shows first, then the version in force
export function ruleStatus(r) {
  const open = openVersion(r);
  if (open?.status === 'Pending approval') return 'Pending approval';
  const live = liveVersion(r);
  if (live) return live.status === 'Active' && isExpired(live) ? 'Expired' : live.status;
  return open ? 'Draft' : latestVersion(r).status;
}
export const isUsable = (r) => ruleStatus(r) === 'Active' || (openVersion(r)?.status === 'Pending approval' && liveVersion(r)?.status === 'Active' && !isExpired(liveVersion(r)));
export const RULE_STATUSES = ['Draft', 'Pending approval', 'Active', 'Suspended', 'Expired', 'Rejected'];
export const attachmentsOf = (code) => state.attachments.filter((a) => a.code === code);
export const bookAttachments = (bookId) => state.attachments.filter((a) => a.targetType === 'ACCOUNTING_BOOK' && a.targetId === bookId);

/* ---------- validation (§7) ---------- */

const REQUIRED = [
  ['productClass', 'Product Class'],
  ['service', 'Service'],
  ['category', 'Category'],
  ['dataObject', 'Data Object'],
  ['code', 'Code'],
  ['description', 'Description'],
  ['legalEntity', 'Legal Entity'],
  ['effectiveFrom', 'Effective From'],
];
const CODE_RX = /^[A-Z0-9_]+$/;
// { field: message } in the order the checks run; `draft` only needs a valid, unique code
export function validateRule(v, { exceptCode, draft = false } = {}) {
  const e = {};
  const code = (v.code ?? '').trim();
  if (!draft) REQUIRED.forEach(([k, label]) => !String(v[k] ?? '').trim() && (e[k] = rul('RUL-002', { field: label })));
  if (!code) e.code = rul('RUL-002', { field: 'Code' });
  else if (!CODE_RX.test(code)) e.code = 'Use capital letters, digits and underscore only.';
  else if (code.length > 30) e.code = 'Use 30 characters or fewer.';
  else if (code !== exceptCode && findRule(code)) e.code = `Code ${code} already exists.`;
  if ((v.description ?? '').length > 100) e.description = 'Use 100 characters or fewer.';
  if ((v.reason ?? '').length > 200) e.reason = 'Use 200 characters or fewer.';
  if (draft) return e;
  if (v.effectiveFrom && v.effectiveFrom <= todayIso()) e.effectiveFrom = rul('RUL-003');
  if (v.relaxes && !v.expires) e.expires = rul('RUL-007');
  else if (v.expires && v.effectiveFrom && v.expires <= v.effectiveFrom) e.expires = 'Expires must be after Effective From.';
  if (!v.conditions?.length) e.conditions = 'Add at least one condition with + Add Item.';
  return e;
}
// a value that doesn't fit its field type (Compose New)
export function checkValue(field, raw) {
  if (raw === '' || raw == null) return null;
  const f = findField(field);
  if (!f) return null;
  if ((f.type === 'Amount' || f.type === 'Number') && !Number.isFinite(Number(String(raw).replace(/,/g, '')))) return rul('RUL-005', { value: raw, field: f.label });
  if (f.type === 'Date' && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return rul('RUL-005', { value: raw, field: f.label });
  if (f.values && !f.values.includes(raw)) return rul('RUL-005', { value: raw, field: f.label });
  return null;
}

/* ---------- changes ---------- */

const DATA_KEYS = ['description', 'productClass', 'subCategory', 'subProduct', 'category', 'service', 'dataObject', 'legalEntity', 'effectiveFrom', 'relaxes', 'expires', 'reason', 'conditions'];
export const FIELD_LABELS = { description: 'Description', productClass: 'Product Class', subCategory: 'Class SubCategory', subProduct: 'SubProduct', category: 'Category', service: 'Service', dataObject: 'Data Object', legalEntity: 'Legal Entity', effectiveFrom: 'Effective From', relaxes: 'Relaxes a control', expires: 'Expires', reason: 'Reason / authority', conditions: 'Conditions' };
const pick = (v) => Object.fromEntries(DATA_KEYS.map((k) => [k, k === 'conditions' ? normalizeConditions(v.conditions ?? []) : k === 'relaxes' ? Boolean(v.relaxes) : String(v[k] ?? '').trim()]));
const show = (k, v) => (k === 'conditions' ? conditionsText(v) || '—' : k === 'relaxes' ? (v ? 'Yes' : 'No') : k === 'effectiveFrom' || k === 'expires' ? showDate(v) : v || '—');
export const diffVersions = (before, after) =>
  DATA_KEYS.filter((k) => JSON.stringify(before?.[k] ?? '') !== JSON.stringify(after[k] ?? '')).map((k) => ({ field: FIELD_LABELS[k], from: before ? show(k, before[k]) : '—', to: show(k, after[k]) }));
// the form values of a rule: its open version if there is one, else the one in force
export const ruleFormOf = (r) => ({ code: r.code, ...(openVersion(r) ?? shownVersion(r)).data });
export const BLANK_RULE = { code: '', description: '', productClass: '', subCategory: '', subProduct: '', category: '', service: '', dataObject: '', legalEntity: '', effectiveFrom: '', relaxes: false, expires: '', reason: '', conditions: [] };

// New rule: version 1 as a Draft, or straight to Pending approval
export function createRule(values, { submit = true, origin = 'Basic' } = {}) {
  const errors = validateRule(values, { draft: !submit });
  if (Object.keys(errors).length) return fail(Object.values(errors)[0]);
  const code = values.code.trim();
  const at = nowIso();
  const data = pick(values);
  const version = { no: 1, status: submit ? 'Pending approval' : 'Draft', maker: me(), submittedAt: at, checker: null, approvedAt: null, origin, data };
  const activity = [act(submit ? 'Created and submitted for approval' : 'Saved as draft', me(), at, { note: origin === 'Advanced' ? 'Composed with the rule assistant' : undefined })];
  set({ rules: [{ code, createdBy: me(), createdAt: at, versions: [version], activity }, ...state.rules] });
  return ok({ code });
}

// Edit: changes the open draft, or starts a new draft version from the one in force (the live one keeps working)
export function saveRule(code, values, { submit = true } = {}) {
  const r = findRule(code);
  const open = openVersion(r);
  if (open?.status === 'Pending approval') return fail(rul('RUL-004', { rule: code, entity: open.data.legalEntity }));
  const neverApproved = !r.versions.some((v) => v.approvedAt);
  const newCode = neverApproved ? (values.code ?? code).trim() : code;
  const errors = validateRule({ ...values, code: newCode }, { exceptCode: code, draft: !submit });
  if (Object.keys(errors).length) return fail(Object.values(errors)[0]);
  const data = pick(values);
  const base = open ?? liveVersion(r) ?? latestVersion(r);
  const changes = diffVersions(base.data, data);
  if (!changes.length && !submit) return fail('No changes to save.');
  if (!changes.length && open?.status !== 'Draft') return fail('No changes to submit.');
  const at = nowIso();
  const status = submit ? 'Pending approval' : 'Draft';
  patchRule(code, (x) => {
    const versions = open
      ? x.versions.map((v) => (v === open || v.no === open.no ? { ...v, status, data, maker: me(), submittedAt: at } : v))
      : [...x.versions, { no: x.versions.length + 1, status, maker: me(), submittedAt: at, checker: null, approvedAt: null, origin: 'Basic', data }];
    const no = open?.no ?? x.versions.length + 1;
    return { ...x, code: newCode, versions, activity: [act(submit ? `Version ${no} submitted for approval` : `Version ${no} saved as draft`, me(), at, { changes: diffVersions(liveVersion(x)?.data ?? base.data, data) }), ...x.activity] };
  });
  return ok({ code: newCode });
}

export function submitRule(code) {
  const r = findRule(code);
  const open = openVersion(r);
  if (open?.status !== 'Draft') return fail('There is no draft to submit.');
  const errors = validateRule({ code, ...open.data }, { exceptCode: code });
  if (Object.keys(errors).length) return fail(Object.values(errors)[0]);
  const at = nowIso();
  patchRule(code, (x) => ({ ...x, versions: x.versions.map((v) => (v.no === open.no ? { ...v, status: 'Pending approval', maker: me(), submittedAt: at } : v)), activity: [act(`Version ${open.no} submitted for approval`, me(), at), ...x.activity] }));
  return ok();
}

// Approve (prototype shortcut: active at once; in production it is Scheduled until Effective From)
export function approveRule(code) {
  const r = findRule(code);
  const open = openVersion(r);
  if (open?.status !== 'Pending approval') return fail('Nothing is waiting for approval.');
  if (open.maker === me()) return fail(rul('RUL-010'));
  const at = nowIso();
  patchRule(code, (x) => ({
    ...x,
    versions: x.versions.map((v) => (v.no === open.no ? { ...v, status: 'Active', checker: me(), approvedAt: at } : v.status === 'Active' || v.status === 'Suspended' ? { ...v, status: 'Superseded' } : v)),
    activity: [act(`Version ${open.no} approved`, me(), at), ...x.activity],
  }));
  return ok({ message: rul('RUL-001', { v: open.no, date: showDate(open.data.effectiveFrom) }) });
}
export function rejectRule(code, reason) {
  const r = findRule(code);
  const open = openVersion(r);
  if (open?.status !== 'Pending approval') return fail('Nothing is waiting for approval.');
  if (open.maker === me()) return fail(rul('RUL-010'));
  const at = nowIso();
  patchRule(code, (x) => ({ ...x, versions: x.versions.map((v) => (v.no === open.no ? { ...v, status: 'Rejected', checker: me(), rejectNote: reason } : v)), activity: [act(`Version ${open.no} rejected`, me(), at, { note: reason }), ...x.activity] }));
  return ok();
}
// Suspend stops the rule at once: attached records behave as if it isn't attached
export function suspendRule(code, reason) {
  const live = liveVersion(findRule(code));
  if (live?.status !== 'Active') return fail('Only an Active rule can be suspended.');
  patchRule(code, (x) => ({ ...x, versions: x.versions.map((v) => (v.no === live.no ? { ...v, status: 'Suspended' } : v)), activity: [act('Suspended', me(), nowIso(), { note: reason }), ...x.activity] }));
  return ok();
}
export function reactivateRule(code) {
  const live = liveVersion(findRule(code));
  if (live?.status !== 'Suspended') return fail('Only a Suspended rule can be reactivated.');
  patchRule(code, (x) => ({ ...x, versions: x.versions.map((v) => (v.no === live.no ? { ...v, status: 'Active' } : v)), activity: [act('Reactivated', me(), nowIso()), ...x.activity] }));
  return ok();
}
// Recycle: blocked while anything uses the rule (suspend it instead)
export function recycleRule(code) {
  if (attachmentsOf(code).length) return fail(`${code} is used by ${attachmentsOf(code).length} record${attachmentsOf(code).length === 1 ? '' : 's'}. Suspend it instead.`);
  set({ rules: state.rules.filter((r) => r.code !== code) });
  return ok();
}
// discard an open draft (the version in force keeps working)
export function discardDraft(code) {
  const r = findRule(code);
  const open = openVersion(r);
  if (open?.status !== 'Draft') return fail('There is no draft to discard.');
  if (r.versions.length === 1) {
    set({ rules: state.rules.filter((x) => x.code !== code) });
    return ok({ removed: true });
  }
  patchRule(code, (x) => ({ ...x, versions: x.versions.filter((v) => v.no !== open.no), activity: [act(`Draft version ${open.no} discarded`, me(), nowIso()), ...x.activity] }));
  return ok();
}

/* ---------- attaching (first consumer: Accounting Books) ---------- */

// trading-book product category → the rule product classes it can carry
const CLASSES_FOR_CATEGORY = {
  'Fixed Income': ['Bonds'],
  'Money Market': ['Call Account', 'Call Deposits', 'Borrowing & Lending'],
  'FX Spot': ['Forex Spot'],
  'FX Forward': ['Forex Forward'],
  'FX Swap': ['Forex Swap', 'Cross Currency Swap'],
  'FX Option': ['Currency Options'],
  Derivatives: ['Cross Currency Swap', 'Forward Rate Agreement', 'Futures', 'Contract For Difference'],
  Equities: ['Equity', 'Exchange Traded Funds'],
  Commodities: ['Futures'],
};
export const classesForTradingBooks = (productCategories) => [...new Set(productCategories.flatMap((c) => CLASSES_FOR_CATEGORY[c] ?? []))];
// Account Rules a book can attach: Active ones whose product class fits its trading books (any, when none is linked);
// the rest of the Account Rules are listed as "not offered until approved"
export function attachableForBook(productCategories = []) {
  const classes = classesForTradingBooks(productCategories);
  const fits = (r) => !productCategories.length || classes.includes(shownVersion(r).data.productClass);
  const accountRules = state.rules.filter((r) => shownVersion(r).data.category === 'Account Rule' && fits(r));
  return { offered: accountRules.filter(isUsable), waiting: accountRules.filter((r) => !isUsable(r)) };
}
export function attachRule({ code, targetType = 'ACCOUNTING_BOOK', targetId, context }) {
  const r = findRule(code);
  if (!r || !isUsable(r)) return fail(rul('RUL-006', { rule: code }));
  if (state.attachments.some((a) => a.code === code && a.targetType === targetType && a.targetId === targetId && a.context === context)) return fail(`That rule is already attached for ${context}.`);
  const a = { id: `att${++attSeq}`, code, targetType, targetId, context, attachedBy: me(), attachedAt: nowIso() };
  set({ attachments: [...state.attachments, a] });
  patchRule(code, (x) => ({ ...x, activity: [act('Attached', me(), a.attachedAt, { note: `${targetId} · ${context}` }), ...x.activity] }));
  return ok({ attachment: a });
}
export function detachRule(id) {
  const a = state.attachments.find((x) => x.id === id);
  if (!a) return fail('Attachment not found.');
  set({ attachments: state.attachments.filter((x) => x.id !== id) });
  patchRule(a.code, (x) => ({ ...x, activity: [act('Detached', me(), nowIso(), { note: `${a.targetId} · ${a.context}` }), ...x.activity] }));
  return ok({ attachment: a });
}

/* ---------- posting rules on trading books ---------- */

// when a posting rule fires: the deal event its service stands for
const FIRES_ON = { Create: 'Deal created', Amend: 'Deal amended', Cancel: 'Deal cancelled', Milestone: 'Milestone reached', Master: 'Master data change', Dematerialize: 'Dematerialised' };
export const firesOn = (d) => (d?.service ? `${FIRES_ON[d.service] ?? d.service}${d.dataObject ? ` · ${d.dataObject}` : ''}` : '—');
// the bank portfolios a rule tests (bank_portfolio = / in list), or [] when it doesn't care
export const portfoliosOfRule = (d) => (d?.conditions ?? []).filter((c) => c.field === 'bank_portfolio' && (c.operator === '=' || c.operator === 'in list')).flatMap((c) => c.value);
export const tradingBookRules = (bookId) => state.attachments.filter((a) => a.targetType === 'TRADING_BOOK' && a.targetId === bookId);
// Posting rules a trading book can attach: Account Rules whose product class is one of the book's and whose
// portfolio (when the rule has one) is the book's. Active ones are offered; pending ones are listed as waiting.
export function postingRulesFor({ classes = [], portfolio = '' }) {
  const fits = (r) => {
    const d = shownVersion(r).data;
    if (d.category !== 'Account Rule' || !classes.includes(d.productClass)) return false;
    const p = portfoliosOfRule(d);
    return !p.length || p.includes(portfolio);
  };
  const all = state.rules.filter(fits);
  return { offered: all.filter((r) => ruleStatus(r) === 'Active'), waiting: all.filter((r) => ruleStatus(r) === 'Pending approval') };
}
// replace a trading book's posting rules with `codes` (on save); notes Attached / Detached on each rule
export function setTradingBookRules(bookId, codes) {
  const before = tradingBookRules(bookId);
  const at = nowIso();
  const kept = before.filter((a) => codes.includes(a.code));
  const added = codes.filter((c) => !before.some((a) => a.code === c)).map((code) => ({ id: `att${++attSeq}`, code, targetType: 'TRADING_BOOK', targetId: bookId, attachedBy: me(), attachedAt: at }));
  const removed = before.filter((a) => !codes.includes(a.code));
  if (!added.length && !removed.length) return;
  set({ attachments: [...state.attachments.filter((a) => !(a.targetType === 'TRADING_BOOK' && a.targetId === bookId)), ...kept, ...added] });
  added.forEach((a) => patchRule(a.code, (x) => ({ ...x, activity: [act('Attached', me(), at, { note: bookId }), ...x.activity] })));
  removed.forEach((a) => patchRule(a.code, (x) => ({ ...x, activity: [act('Detached', me(), at, { note: bookId }), ...x.activity] })));
}

// every seeded trading book without a posting rule gets the active ones that fit it
allTradingBooks().forEach((b) => {
  if (tradingBookRules(b.id).length) return;
  const { offered } = postingRulesFor({ classes: productClassesOf(b.products), portfolio: findCategory(b.accountingCategory)?.code ?? '' });
  const add = offered.map((r) => ({ id: `att${++attSeq}`, code: r.code, targetType: 'TRADING_BOOK', targetId: b.id, attachedBy: SARAH, attachedAt: '2026-07-02T09:00:00' }));
  state = { ...state, attachments: [...state.attachments, ...add] };
});

/* ---------- skills ---------- */

// "prime client => Counterparty Type = Corporate" → { phrase, field, operator, value }
export function parseGlossaryLine(line) {
  const [left, right] = line.split(/=>|→/);
  if (!left?.trim() || !right?.trim()) return null;
  const rhs = right.trim();
  const f = [...ALL_FIELDS].sort((a, b) => b.label.length - a.label.length).find((x) => rhs.toLowerCase().startsWith(x.label.toLowerCase()));
  if (!f) return null;
  const rest = rhs.slice(f.label.length).trim();
  const op = ['>=', '<=', '!=', '≠', 'in list', 'in', '=', '<', '>'].find((o) => rest.toLowerCase().startsWith(o));
  if (!op) return null;
  const operator = op === '!=' ? '≠' : op === 'in' ? 'in list' : op;
  const raw = rest.slice(op.length).trim().replace(/^\(|\)$/g, '');
  if (!raw) return null;
  const value = raw.split(',').map((s) => s.trim()).filter(Boolean).map((s) => (f.type === 'Amount' || f.type === 'Number' ? Number(s.replace(/,/g, '')) : (f.values?.find((x) => x.toLowerCase() === s.toLowerCase()) ?? s)));
  return { phrase: left.trim().toLowerCase(), field: f.key, operator, value };
}
export const glossaryText = (g) => `${g.phrase} => ${expression({ ...g, compareAgainst: 'VALUE' })}`;
export function addSkill({ name, category, instructions, glossary }) {
  const s = { id: `sk${++skillSeq}`, name: name.trim(), category: category || '', instructions: (instructions ?? '').trim(), glossary, on: true, builtIn: false, createdBy: me(), createdAt: nowIso() };
  set({ skills: [...state.skills, s] });
  return s;
}
export const toggleSkill = (id) => set({ skills: state.skills.map((s) => (s.id === id ? { ...s, on: !s.on } : s)) });
export const removeSkill = (id) => set({ skills: state.skills.filter((s) => s.id !== id || s.builtIn) });
