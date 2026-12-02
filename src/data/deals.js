import { useSyncExternalStore } from 'react';
import { CURRENT_USER, DEALS } from './mockData.js';
import { entitiesStore, findEntity } from './legalEntities.js';
import { accountsStore } from './accounts.js';
import {
  INVESTMENT_TYPES,
  IN_WORKFLOW,
  TRADING_BOOKS,
  TRADING_BOOK_OWNER,
  categoryOf,
  findProduct,
  PRODUCT_LINK,
  findSubProduct,
  formFor,
  hasForm,
  queuesFor,
  subProductsFor,
} from '../config/dealProducts.js';
import { AUXILIARY_FIELDS, IMPLIED_AMOUNTS, PORTFOLIOS, SECURITY_FIELDS, USD_NGN_RATE } from '../config/dealAreas.js';
import { formatDay, todayIso } from '../utils/format.js';
import { isNewFamily } from '../config/dealFamilies.js';
import { familyLabels } from '../config/dealFamilyFields.js';
import { familyFigures, familySample, familyValidate, listFacts, withListFacts } from './dealMath.js';

/*
 * Operation › Deals (mock data until the API is wired up): the deals store, the status rules, the Treasury Bill
 * calculations, validation and the approval workflow. Every deal starts in the first queue of its category
 * (FO Input) as Submitted; each approval moves it on, and the last one activates it.
 *
 * A deal: { id, ref, productId, subProductId, status, queue, queueHistory, activity, createdBy, createdAt,
 * updatedAt, values, start, balance, currency, settlement, trade, counterpartyName, liquidations }
 * `values` holds everything captured on the form; the top-level amounts and dates are what the list shows.
 */

const ME = CURRENT_USER.name;
const YEAR = todayIso().slice(0, 4);
const DAY_MS = 864e5;

/* ---------- small helpers ---------- */

export const isBlank = (v) => v === '' || v == null || (Array.isArray(v) && v.length === 0);
export const toNumber = (v) => {
  if (isBlank(v)) return null;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isNaN(n) ? null : n;
};
export const formatAmount = (n, dp = 2) => (n == null ? '' : n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }));
const daysBetween = (from, to) => Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / DAY_MS);
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const round = (n, dp) => Math.round(n * 10 ** dp) / 10 ** dp;

export const counterpartyName = (v) => (isBlank(v) ? '' : (findEntity(v)?.fullName ?? v));
export const productName = (d) => findProduct(d.productId)?.name ?? '';
export const subProductName = (d) => findSubProduct(d.productId, d.subProductId)?.name ?? '';
// "Fixed Income › Zero Coupon Bonds › Treasury Bill"
export const dealPathLabel = (productId, subProductId) =>
  [categoryOf(productId)?.name, findProduct(productId)?.name, findSubProduct(productId, subProductId)?.name].filter(Boolean).join(' › ');

/* ---------- Treasury Bill calculations ---------- */

/**
 * Everything worked out from the captured values:
 * Price = 100 × (1 − rate × t), t = settlement → maturity (ACT/365), 4 decimals; Discounted Nominal = Face × Price / 100;
 * the Implied Terms; Days To Maturity (trade → maturity); and Currency Reporting (NGN and USD deals only).
 */
export function dealFigures(v) {
  const face = toNumber(v.faceValue);
  const rate = toNumber(v.discountRate);
  const t = v.settlementDate && v.maturityDate ? daysBetween(v.settlementDate, v.maturityDate) : null;
  const price = rate != null && t != null && t > 0 ? round(100 * (1 - (rate / 100) * (t / 365)), 4) : null;
  const discountedNominal = face != null && price != null ? round((face * price) / 100, 2) : null;
  const discountAmount = face != null && discountedNominal != null ? round(face - discountedNominal, 2) : null;
  const discountAmortized = discountAmount != null ? 0 : null;
  const discountAmortizedAdjustment = discountAmount != null ? round(discountAmount - discountAmortized, 2) : null;
  const dailyDiscount = discountAmount != null && t > 0 ? round(discountAmount / t, 2) : null;
  const daysToMaturity = v.tradeDate && v.maturityDate ? daysBetween(v.tradeDate, v.maturityDate) : null;
  // yield on the discounted price: rate ÷ (1 − rate × t), as a percentage, 4 decimals
  const currentYield = rate != null && t != null && t > 0 && price > 0 ? round(rate / (1 - (rate / 100) * (t / 365)), 4) : null;
  // at booking nothing is earned or realised yet: a Buy carries the whole discount as unearned income
  const unearnedBuyIncome = discountAmount != null ? (v.direction === 'Sell' ? 0 : discountAmortizedAdjustment) : null;
  const accountProfit = discountAmount != null ? 0 : null;
  const tradeProfit = discountAmount != null ? 0 : null;
  const plType = (n) => (n == null ? null : n > 0 ? 'Profit' : n < 0 ? 'Loss' : 'Nil');
  const naira = face == null ? null : v.currency === 'NGN' ? face : v.currency === 'USD' ? face * USD_NGN_RATE : null;
  return {
    price,
    discountedNominal,
    discountAmount,
    discountAmortized,
    discountAmortizedAdjustment,
    dailyDiscount,
    daysToMaturity,
    currentYield,
    securityRate: rate,
    unearnedBuyIncome,
    accountProfit,
    tradeProfit,
    unearnedBuyProfitType: plType(unearnedBuyIncome),
    accountProfitType: plType(accountProfit),
    tradeProfitType: plType(tradeProfit),
    baseFcy: naira == null ? null : round(naira / USD_NGN_RATE, 2),
    baseFcyRate: naira == null ? null : USD_NGN_RATE,
    localCcy: naira == null ? null : round(naira, 2),
    localCcyRate: naira == null ? null : 1,
  };
}

/* ---------- form values ---------- */

// Security facts a sub-product fills in (and locks)
const FACTS = { bondIssuer: 'issuer', issue: 'issue', issueDate: 'issueDate', maturityDate: 'maturityDate' };
export const lockedFields = (productId, subProductId) => {
  const sub = findSubProduct(productId, subProductId);
  return new Set(Object.keys(FACTS).filter((k) => sub && !isBlank(sub[FACTS[k]])));
};

export const blankValues = (productId, subProductId) => {
  if (isNewFamily(productId)) return familySample(productId, subProductId);
  const sub = findSubProduct(productId, subProductId) ?? {};
  return {
    dealType: findProduct(productId)?.name ?? '',
    commonReference: '',
    counterparty: '',
    direction: '',
    tradeDate: todayIso(),
    settlementDate: '',
    bookingType: '',
    currency: sub.currency ?? 'NGN',
    faceValue: '',
    tentativeFaceValue: '',
    discountRate: sub.rate != null ? String(sub.rate) : '',
    dealNotes: '',
    tradingBook: '',
    investmentType: '',
    bondIssuer: sub.issuer ?? '',
    issue: sub.issue ?? '',
    issueDate: sub.issueDate ?? '',
    maturityDate: sub.maturityDate ?? '',
    dayCountBasis: 'Actual/Actual',
    counterpartyReference: '',
    confirmationRequired: 'Yes',
    deliveryType: '',
    dealingMethod: '',
    custodian: '',
    custodianCommission: '',
    custodianCommissionCcy: 'NGN',
    portfolio: '',
    documentMeta: {},
    externalDocs: [],
    documents: {},
    chargeAccount: '',
    settlementAccount: '',
  };
};

// The Cashflow accounts on offer: active, in the deal's currency, owned by the trading book's legal entity
export const cashflowAccountFilter = (currency, tradingBook) => {
  const owner = entitiesStore.getAll().find((e) => e.shortName === TRADING_BOOK_OWNER[tradingBook])?.id;
  return (a) => a.status === 'Active' && (a.lifecycle ?? 'Enabled') === 'Enabled' && a.currency === currency && Boolean(owner) && a.legalEntityId === owner;
};
export const accountLabel = (id) => {
  const a = id ? accountsStore.get(id) : null;
  return a ? `${a.number} — ${a.name}` : '';
};

/* ---------- validation and progress ---------- */

// Which area of the form a field (or error key) belongs to
export const areaOf = (key) => {
  if (key.startsWith('doc:') || ['chargeAccount', 'externalDocs'].includes(key)) return 'records';
  if (SECURITY_FIELDS.some((f) => f.key === key)) return 'security';
  if (AUXILIARY_FIELDS.some((f) => f.key === key)) return 'auxiliary';
  return 'terms';
};

export function validateDeal(v, productId) {
  if (isNewFamily(productId)) return familyValidate(v, productId);
  const form = formFor(productId);
  const e = {};
  form.terms.forEach((f) => {
    if (f.required && f.message && isBlank(v[f.key])) e[f.key] = f.message;
  });
  const face = toNumber(v.faceValue);
  if (!e.faceValue && (face == null || face <= 0)) e.faceValue = 'Enter an amount above 0.';
  const rate = toNumber(v.discountRate);
  if (!e.discountRate && (rate == null || rate < 0 || rate >= 100)) e.discountRate = 'Enter a rate between 0 and 100.';
  if (!e.settlementDate && v.tradeDate && v.settlementDate < v.tradeDate) e.settlementDate = 'Settlement date can’t be before the trade date.';
  else if (!e.settlementDate && v.maturityDate && v.settlementDate >= v.maturityDate) e.settlementDate = `Settles on or after maturity (${formatDay(v.maturityDate)}).`;
  form.documents.forEach((d) => {
    if (d.required && !v.documents?.[d.id]) e[`doc:${d.id}`] = d.message;
  });
  return e;
}

// Captured counters for the Deal Setup menu; the overall gauge counts the required fields only
export function dealProgress(v, productId, extra = {}) {
  const form = formFor(productId);
  const fig = dealFigures(v);
  const has = (k) => !isBlank(k in fig ? fig[k] : v[k]);
  const required = form.terms.filter((f) => f.required).map((f) => f.key);
  const docs = form.documents.filter((d) => d.required);
  const count = (keys) => ({ done: keys.filter(has).length, total: keys.length });
  const terms = count(required);
  const records = { done: docs.filter((d) => v.documents?.[d.id]).length, total: docs.length };
  const aux = AUXILIARY_FIELDS.map((f) => f.key);
  const auxDone = aux.filter((k) => (k === 'dealStatus' || k === 'dealer' ? Boolean(extra[k]) : has(k))).length;
  return {
    terms,
    implied: count(IMPLIED_AMOUNTS),
    security: count(SECURITY_FIELDS.map((f) => f.key)),
    auxiliary: { done: auxDone, total: aux.length },
    records,
    overall: { done: terms.done + records.done, total: terms.total + records.total },
  };
}

/* ---------- status rules ---------- */

// permissions (always granted in the prototype)
export const CAN_MANAGE_DEALS = true;
export const NO_PERMISSION = 'You need the “Manage Deals” permission.';
export const DEAL_STATUSES = ['Activated', 'Submitted', 'Pending', 'Rejected', 'Matured', 'Liquidated', 'Inactive'];
// what an Activated deal may still change (everything else needs Amend Deal)
export const LIMITED_FIELDS = ['commonReference', 'dealNotes', 'chargeAccount', 'settlementAccount'];

const CLOSED = ['Matured', 'Liquidated', 'Inactive'];
const allowed = (reason) => (CAN_MANAGE_DEALS ? reason : NO_PERMISSION);
export const editBlock = (d) => allowed(CLOSED.includes(d.status) ? `${d.status} deals can’t be edited.` : null);
export const deleteBlock = (d) => allowed(IN_WORKFLOW.includes(d.status) ? null : `${d.status} deals can’t be deleted.`);
// Deactivate: deals in the workflow and Activated deals
export const deactivateBlock = (d) => allowed(IN_WORKFLOW.includes(d.status) || d.status === 'Activated' ? null : `${d.status} deals can’t be deactivated.`);
// Duplicate and Amend need a deal form for the product (Amend opens every term, whatever the status)
export const duplicateBlock = (d) => allowed(hasForm(d.productId) ? null : 'This product has no deal form yet.');
export const amendBlock = (d) => allowed(hasForm(d.productId) ? null : 'This product has no deal form yet.');
export const liquidateBlock = (d) => allowed(d.status === 'Activated' ? null : 'Only activated deals can be liquidated.');
// Reverse Deal (Service History): reverses a liquidation, or deactivates the deal as Reversed
export const reverseBlock = (d) => allowed(d.status === 'Liquidated' || d.status === 'Activated' ? null : `${d.status} deals can’t be reversed.`);

export const nextQueueOf = (d) => {
  const path = queuesFor(d.productId);
  const i = path.indexOf(d.queue);
  return i >= 0 ? (path[i + 1] ?? null) : null;
};
export const previousQueueOf = (d) => {
  const path = queuesFor(d.productId);
  const i = path.indexOf(d.queue);
  return i > 0 ? path[i - 1] : null;
};
// the latest Pend / Reject decision (its reason shows in the review banner)
export const lastDecision = (d) => [...(d.queueHistory ?? [])].reverse().find((h) => h.action === 'Pended' || h.action === 'Rejected');

/* ---------- change history ---------- */

const FIELD_LABELS = {
  ...Object.fromEntries(formFor().terms.map((f) => [f.key, f.label])),
  currency: 'Currency',
  ...Object.fromEntries(SECURITY_FIELDS.map((f) => [f.key, f.label])),
  ...Object.fromEntries(AUXILIARY_FIELDS.map((f) => [f.key, f.label])),
  externalDocs: 'External Document',
  documents: 'Documents',
  chargeAccount: 'Charge Account',
  settlementAccount: 'Settlement Account',
};
const show = (k, v) => {
  if (k === 'counterparty') return counterpartyName(v) || '—';
  if (k === 'chargeAccount' || k === 'settlementAccount') return accountLabel(v) || '—';
  if (k === 'documents') return `${Object.values(v ?? {}).filter(Boolean).length} uploaded`;
  if (k === 'externalDocs') return `${(v ?? []).length} linked`;
  if (k === 'faceValue') return formatAmount(toNumber(v)) || '—';
  if (/Date$/.test(k) && v) return formatDay(v);
  return isBlank(v) ? '—' : String(v);
};
const famShow = (k, v) => {
  if (k === 'counterparty') return counterpartyName(v) || '—';
  if (k === 'collateral') return (v ?? []).map((r) => `${r.security} ${r.nominal}`).join(', ') || '—';
  if (k === 'waived') return Object.entries(v ?? {}).filter(([, on]) => on).map(([c]) => c).join(', ') || 'None waived';
  if (k === 'msgSend') return `${Object.keys(v ?? {}).length} changed from set-up`;
  if (/Date$/.test(k) && v) return formatDay(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return isBlank(v) ? '—' : String(v);
};
export const dealChanges = (before, after, productId) => {
  if (productId && isNewFamily(productId)) {
    const labels = { ...familyLabels(productId, after, familyFigures(after, productId)), collateral: 'Collateral', waived: 'Waived charges', msgSend: 'Messages' };
    return Object.keys(labels)
      .filter((k) => JSON.stringify(before?.[k] ?? '') !== JSON.stringify(after?.[k] ?? ''))
      .map((k) => ({ field: labels[k], from: famShow(k, before?.[k]), to: famShow(k, after?.[k]) }));
  }
  return Object.keys(FIELD_LABELS)
    .filter((k) => k in after && JSON.stringify(before[k] ?? '') !== JSON.stringify(after[k] ?? ''))
    .map((k) => ({ field: FIELD_LABELS[k], from: show(k, before[k]), to: show(k, after[k]) }));
};

/* ---------- seed: the 24 deals from mockData, mapped onto the product catalogue ---------- */

// mock product name → [product id, sub-product id (or the currency pair's name)]
const PRODUCT_OF = {
  'SDF Placement': ['deposit', 'cbn-sdf'],
  'FX Spot': ['fx-spot', 'USD/NGN'],
  'Interbank Call': ['call-trade', 'NGN'],
  'FGN Bond': ['bond', 'fgn-2034'],
  'Treasury Bill': ['zcb', 'ntb-91'],
  Swap: ['fx-swap', 'USD/NGN'],
  'Repo Agreement': ['repo', 'cbn-slf'],
  'Mutual Fund': ['fund', 'fund-money-market'],
  Bond: ['bond', 'fgn-2029'],
  'FX Forward': ['fx-forward', 'USD/NGN'],
  'Money Market Placement': ['deposit', 'term-30'],
  'Commercial Paper': ['promissory-note', 'cp-dangote-270'],
  'Fixed Deposit': ['deposit', 'term-90'],
};
const subFor = (productId, key) => {
  const subs = subProductsFor(productId);
  return subs.find((s) => s.id === key || s.name === key) ?? subs[0];
};

// the deals still in the workflow: where they sit and why they were pended
const PENDED = {
  'FXS2026/0000219': { queue: 'BO Input', reason: 'Waiting for the counterparty’s confirmation.' },
  'IBC2026/0000154': { queue: 'BO Authorizer', reason: 'Settlement account to be confirmed.' },
  'CPP2026/0000118': { queue: 'Internal Control', reason: 'Management approval to be re-signed.' },
};
const DEALERS = [ME, 'Sarah Ojomo', 'Chinedu Okafor'];
const APPROVERS = ['Omotoyosi Iodeyeyiwa', 'Femi Adewale', 'Grace Williams', 'Ngozi Okafor', 'John Doe', 'Sarah Ojomo'];
const at = (date, minutes) => new Date(new Date(`${date}T09:00:00`).getTime() + minutes * 60e3).toISOString();

const SEED = DEALS.map((m, i) => {
  const [productId, subKey] = PRODUCT_OF[m.product] ?? ['zcb', 'ntb-91'];
  const sub = subFor(productId, subKey);
  const path = queuesFor(productId);
  const pended = PENDED[m.ref];
  const createdBy = pended ? APPROVERS[(i + 2) % 4] : DEALERS[i % DEALERS.length];
  const entity = entitiesStore.getAll().find((e) => e.fullName === m.counterparty);
  // matured deals reached maturity on their settlement date; the rest mature with their sub-product
  const maturityDate = m.status === 'Matured' ? m.settlement : sub?.maturityDate && sub.maturityDate > m.settlement ? sub.maturityDate : addDays(m.settlement, 91);
  const tradingBook = TRADING_BOOKS[i % TRADING_BOOKS.length];
  const firstAccount = accountsStore.getAll().find(cashflowAccountFilter(m.currency, tradingBook))?.id ?? '';

  const famValues = isNewFamily(productId)
    ? withListFacts(productId, blankValues(productId, sub?.id), { counterparty: entity?.id, trade: m.trade, settlement: m.settlement, currency: m.currency, amount: m.start })
    : null;
  const values = famValues ?? {
    ...blankValues(productId, sub?.id),
    counterparty: entity?.id ?? m.counterparty,
    direction: i % 3 === 2 ? 'Sell' : 'Buy',
    tradeDate: m.trade,
    settlementDate: m.settlement,
    currency: m.currency,
    faceValue: formatAmount(m.start),
    // sub-products without a rate of their own (e.g. currency pairs) still need one for Price
    discountRate: sub?.rate != null ? String(sub.rate) : '15.00',
    dealNotes: `${m.product} with ${m.counterparty}.`,
    tradingBook,
    investmentType: INVESTMENT_TYPES[i % INVESTMENT_TYPES.length],
    maturityDate,
    deliveryType: i % 2 ? 'Receive Against Payment Confirmation' : 'Deliver Against Payment Confirmation',
    dealingMethod: i % 4 === 3 ? 'Broker' : 'Phone',
    portfolio: PORTFOLIOS[i % PORTFOLIOS.length],
    documents: { 'client-instruction': 'Client Instruction.pdf' },
    chargeAccount: firstAccount,
    settlementAccount: firstAccount,
  };

  // queue history: submitted at FO Input, then one approval per queue (up to where a pended deal sits)
  const stop = pended ? path.indexOf(pended.queue) : path.length;
  const history = [{ id: `${m.ref}-q0`, queue: path[0], action: 'Submitted', by: createdBy, at: at(m.trade, 0) }];
  for (let q = 0; q < stop; q += 1) history.push({ id: `${m.ref}-q${q + 1}`, queue: path[q], action: 'Approved', by: APPROVERS[(i + q) % APPROVERS.length], at: at(m.trade, 40 * (q + 1)) });
  if (pended) history.push({ id: `${m.ref}-qp`, queue: pended.queue, action: 'Pended', by: APPROVERS[(i + stop) % APPROVERS.length], at: at(m.trade, 40 * (stop + 1)), reason: pended.reason });

  const activity = history.map((h, n) => ({
    id: `${m.ref}-a${n}`,
    action: h.action === 'Submitted' ? `Created and submitted to ${h.queue}` : `${h.action} at ${h.queue}`,
    by: h.by,
    at: h.at,
    note: h.reason,
  }));
  if (!pended) activity.push({ id: `${m.ref}-act`, action: 'Activated', by: history[history.length - 1].by, at: history[history.length - 1].at });
  const liquidations = [];
  if (m.status === 'Liquidated') {
    const when = at(m.settlement, 120);
    liquidations.push({ id: `${m.ref}-l1`, date: m.settlement, amount: m.start, by: createdBy });
    activity.push({ id: `${m.ref}-liq`, action: 'Liquidated', by: createdBy, at: when, changes: [{ field: 'Status', from: 'Activated', to: 'Liquidated' }] });
  }
  if (m.status === 'Matured') activity.push({ id: `${m.ref}-mat`, action: 'Matured', by: 'System', at: at(m.settlement, 480), changes: [{ field: 'Status', from: 'Activated', to: 'Matured' }] });

  return {
    id: m.ref,
    ref: m.ref,
    productId,
    subProductId: sub?.id ?? '',
    status: m.status,
    queue: pended ? pended.queue : null,
    queueHistory: history,
    // newest first, like every other record's activity
    activity: activity.reverse(),
    createdBy,
    createdAt: history[0].at,
    updatedAt: activity[0].at,
    values,
    start: m.start,
    balance: m.balance,
    currency: m.currency,
    settlement: m.settlement,
    trade: m.trade,
    counterpartyName: m.counterparty,
    liquidations,
  };
});

/* ---------- store ---------- */

let deals = SEED;
const listeners = new Set();
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const commit = (next) => {
  deals = next;
  listeners.forEach((l) => l());
};
let seq = 0;
const uid = (p) => `${p}${Date.now().toString(36)}${++seq}`;
const now = () => new Date().toISOString();
const log = (action, extra = {}) => ({ id: uid('a'), action, by: ME, at: now(), ...extra });
const queueEntry = (queue, action, extra = {}) => ({ id: uid('q'), queue, action, by: ME, at: now(), ...extra });
const patch = (ref, fn) => commit(deals.map((d) => (d.ref === ref ? { ...fn(d), updatedAt: now() } : d)));

// the list's columns follow the captured values
const withValues = (d, values) => {
  const facts = listFacts(values, d.productId);
  if (facts) return { ...d, values, start: facts.start, balance: d.balance === d.start ? facts.start : d.balance, currency: facts.currency, settlement: facts.settlement, trade: values.tradeDate, counterpartyName: counterpartyName(values.counterparty) };
  const start = toNumber(values.faceValue) ?? 0;
  return {
    ...d,
    values,
    start,
    balance: d.balance === d.start ? start : d.balance,
    currency: values.currency,
    settlement: values.settlementDate,
    trade: values.tradeDate,
    counterpartyName: counterpartyName(values.counterparty),
  };
};

export const useDeals = () => useSyncExternalStore(subscribe, () => deals);
export const findDeal = (ref) => deals.find((d) => d.ref === ref);

// The next reference for a product: prefix + year / 7-digit sequence, e.g. ZCB2026/0000001
export function nextDealRef(productId) {
  const prefix = `${findProduct(productId)?.prefix ?? 'DL'}${YEAR}/`;
  const max = Math.max(0, ...deals.filter((d) => d.ref.startsWith(prefix)).map((d) => Number(d.ref.slice(prefix.length)) || 0));
  return `${prefix}${String(max + 1).padStart(7, '0')}`;
}

export const dealsStore = {
  getAll: () => deals,
  get: findDeal,

  // saved as Submitted in the first queue (FO Input)
  create({ productId, subProductId, values }) {
    const ref = nextDealRef(productId);
    const first = queuesFor(productId)[0];
    const start = listFacts(values, productId)?.start ?? toNumber(values.faceValue) ?? 0;
    const deal = withValues(
      {
        id: ref,
        ref,
        productId,
        subProductId,
        status: 'Submitted',
        queue: first,
        queueHistory: [queueEntry(first, 'Submitted')],
        activity: [log(`Created and submitted to ${first}`)],
        createdBy: ME,
        createdAt: now(),
        updatedAt: now(),
        start,
        balance: start,
        liquidations: [],
        ...(PRODUCT_LINK.stamp?.(productId, values) ?? {}),
      },
      values
    );
    commit([deal, ...deals]);
    return deal;
  },

  // A Rejected deal (or an amendment) goes back to the first queue; other edits apply in place
  save(ref, values, { amend = false } = {}) {
    patch(ref, (d) => {
      const changes = dealChanges(d.values, values, d.productId);
      const next = withValues(d, values);
      if (amend || d.status === 'Rejected') {
        const first = queuesFor(d.productId)[0];
        const action = d.status === 'Rejected' ? 'Resubmitted' : 'Amended';
        return {
          ...next,
          status: 'Submitted',
          queue: first,
          version: amend ? (d.version ?? 1) + 1 : d.version,
          queueHistory: [...d.queueHistory, queueEntry(first, action, amend && values.amendReason ? { reason: [values.amendReason, values.amendComment].filter(Boolean).join(': ') } : {})],
          activity: [log(`${amend ? 'Amended' : 'Edited'} and resubmitted to ${first}`, { changes, note: amend ? [values.amendReason, values.amendComment].filter(Boolean).join(': ') || undefined : undefined }), ...d.activity],
        };
      }
      return { ...next, activity: [log('Edited', { changes }), ...d.activity] };
    });
  },

  // to the next queue; the last approval activates the deal and takes it out of the workflow
  approve(ref) {
    patch(ref, (d) => {
      const next = nextQueueOf(d);
      const history = [...d.queueHistory, queueEntry(d.queue, 'Approved')];
      const approved = log(`Approved at ${d.queue}`);
      if (next) return { ...d, status: 'Submitted', queue: next, queueHistory: history, activity: [approved, ...d.activity] };
      return { ...d, status: 'Activated', queue: null, queueHistory: history, activity: [log('Activated'), approved, ...d.activity] };
    });
  },
  reject(ref, reason) {
    patch(ref, (d) => ({ ...d, status: 'Rejected', queueHistory: [...d.queueHistory, queueEntry(d.queue, 'Rejected', { reason })], activity: [log(`Rejected at ${d.queue}`, { note: reason }), ...d.activity] }));
  },
  pend(ref, reason) {
    patch(ref, (d) => ({ ...d, status: 'Pending', queueHistory: [...d.queueHistory, queueEntry(d.queue, 'Pended', { reason })], activity: [log(`Pended at ${d.queue}`, { note: reason }), ...d.activity] }));
  },

  /**
   * Sample deals of other modules (the front office tools' example day): added once, at the given status, with their
   * queue history. items: [{ ref, productId, subProductId, values, status, createdBy, at, reason }]
   */
  seedDeals(items) {
    const known = new Set(deals.map((d) => d.ref));
    const fresh = items
      .filter((i) => !known.has(i.ref))
      .map((i) => {
        const path = queuesFor(i.productId);
        const inFlow = IN_WORKFLOW.includes(i.status);
        const hist = [{ id: `${i.ref}-q0`, queue: path[0], action: 'Submitted', by: i.createdBy, at: i.at }];
        if (!inFlow) path.forEach((q, n) => hist.push({ id: `${i.ref}-q${n + 1}`, queue: q, action: 'Approved', by: APPROVERS[n % APPROVERS.length], at: i.at }));
        if (i.status === 'Rejected') hist.push({ id: `${i.ref}-qr`, queue: path[0], action: 'Rejected', by: 'Grace Williams', at: i.at, reason: i.reason });
        const base = { id: i.ref, ref: i.ref, productId: i.productId, subProductId: i.subProductId, status: i.status, queue: inFlow ? path[0] : null, queueHistory: hist, activity: [{ id: `${i.ref}-a0`, action: `Created and submitted to ${path[0]}`, by: i.createdBy, at: i.at }], createdBy: i.createdBy, createdAt: i.at, updatedAt: i.at, start: 0, balance: 0, liquidations: [] };
        return withValues(base, i.values);
      });
    if (fresh.length) commit([...fresh, ...deals]);
  },

  // Cancel Deal (deal families): a cancel before the start date, a reversal after; it goes to four-eyes
  requestCancel(ref, { type, reason, comment }) {
    patch(ref, (d) => ({ ...d, queueHistory: [...(d.queueHistory ?? []), queueEntry(d.queue ?? 'BO Authorizer', `${type} requested`, { reason: [reason, comment].filter(Boolean).join(': ') })], activity: [log(`${type} requested, waiting for approval`, { note: [reason, comment].filter(Boolean).join(': ') }), ...(d.activity ?? [])] }));
  },
  deactivate(ref) {
    patch(ref, (d) => ({ ...d, status: 'Inactive', activity: [log('Deactivated', { changes: [{ field: 'Status', from: d.status, to: 'Inactive' }] }), ...d.activity] }));
  },
  // Manage service › Adjust: non-financial details (references, notes) changed in place — no re-approval
  adjust(ref, fields, { reason, comment } = {}) {
    patch(ref, (d) => {
      const changes = Object.entries(fields)
        .filter(([k, val]) => (d.values[k] ?? '') !== val)
        .map(([k, val]) => ({ field: k === 'dealNotes' ? 'Deal Notes' : k === 'externalRef' || k === 'commonReference' ? 'External Reference' : k, from: d.values[k] || '—', to: val || '—' }));
      return {
        ...d,
        values: { ...d.values, ...fields },
        activity: [log('Adjusted', { changes, note: [reason, comment].filter(Boolean).join(': ') || undefined }), ...d.activity],
      };
    });
  },
  // Manage service › Part Liquidation: part of the balance is paid back early; the deal stays Activated
  partLiquidate(ref, amount, { date = todayIso(), reason, comment } = {}) {
    patch(ref, (d) => {
      if (amount >= d.balance) return d;
      const balance = Math.round((d.balance - amount) * 100) / 100;
      return {
        ...d,
        balance,
        liquidations: [...d.liquidations, { id: uid('l'), date, amount, by: ME, partial: true }],
        activity: [log('Part liquidated', { note: [reason, comment].filter(Boolean).join(': ') || undefined, changes: [{ field: 'Balance', from: formatAmount(d.balance), to: formatAmount(balance) }] }), ...d.activity],
      };
    });
  },
  // Manage service › Liquidate › Full (and the Settlement tab's Liquidate): the whole balance, today
  liquidate(ref, { reason, comment } = {}) {
    patch(ref, (d) => ({
      ...d,
      status: 'Liquidated',
      balance: 0,
      liquidations: [...d.liquidations, { id: uid('l'), date: todayIso(), amount: d.balance, by: ME }],
      activity: [log('Liquidated', { note: [reason, comment].filter(Boolean).join(': ') || undefined, changes: [{ field: 'Status', from: d.status, to: 'Liquidated' }] }), ...d.activity],
    }));
  },
  // Manage service › Revaluate: the deal marked to the market rate; the gain or loss joins Service History
  revaluate(ref, { rate, booked, result, ccy, reason, comment }) {
    const at = now();
    patch(ref, (d) => ({
      ...d,
      services: [...(d.services ?? []), { id: uid('s'), kind: 'Revaluation', amount: Math.abs(result), currency: ccy, at, channel: 'Egora web', by: ME }],
      activity: [log('Revalued', { note: [reason, comment].filter(Boolean).join(': ') || undefined, changes: [{ field: 'Rate', from: String(booked), to: String(rate) }, { field: result < 0 ? 'Revaluation loss' : 'Revaluation gain', from: '—', to: `${ccy} ${formatAmount(Math.abs(result))}` }] }), ...d.activity],
    }));
  },
  // Manage service › Confirm: the counterparty's confirmation recorded; it joins Service History
  confirm(ref, { method, theirRef, person, comment }) {
    const at = now();
    patch(ref, (d) => ({
      ...d,
      confirmedAt: at,
      services: [...(d.services ?? []), { id: uid('s'), kind: 'Deal Confirmation', amount: d.start ?? 0, currency: d.currency, at, channel: method, msg: theirRef, by: ME }],
      activity: [log('Confirmed by the counterparty', { note: [`${method} · ref ${theirRef}`, person && `with ${person}`, comment].filter(Boolean).join(' · ') }), ...d.activity],
    }));
  },
  // Service History › Reverse Deal: a liquidated deal gets its balance back (Activated again); an Activated one is deactivated as Reversed
  reverse(ref) {
    patch(ref, (d) => {
      if (d.status === 'Liquidated') {
        const last = d.liquidations[d.liquidations.length - 1];
        return {
          ...d,
          status: 'Activated',
          balance: d.balance + (last?.amount ?? 0),
          liquidations: d.liquidations.slice(0, -1),
          activity: [log('Liquidation reversed', { changes: [{ field: 'Status', from: 'Liquidated', to: 'Activated' }] }), ...d.activity],
        };
      }
      return { ...d, status: 'Inactive', activity: [log('Reversed', { note: 'Deactivated as Reversed', changes: [{ field: 'Status', from: d.status, to: 'Inactive' }] }), ...d.activity] };
    });
  },
  remove(ref) {
    commit(deals.filter((d) => d.ref !== ref));
  },

  /**
   * A fully approved batch: its deals join Deals one by one as single, Activated deals (references already on
   * file are left alone). The batch's deals only carry the list's columns, so the rest of the form starts blank.
   * batch: { ref, productId, subTypeId, uploadedBy }, rows: [{ ref, counterparty, currency, startAmount, balanceAmount, settlementDate, tradeDate }]
   */
  addFromBatch(batch, rows) {
    const known = new Set(deals.map((d) => d.ref));
    const at = now();
    const fresh = rows
      .filter((r) => r.ref && !known.has(r.ref) && (known.add(r.ref), true))
      .map((r) => {
        const entity = entitiesStore.getAll().find((e) => e.fullName === r.counterparty);
        const values = isNewFamily(batch.productId)
          ? withListFacts(batch.productId, blankValues(batch.productId, batch.subTypeId), { counterparty: entity?.id, trade: r.tradeDate, settlement: r.settlementDate, currency: r.currency, amount: r.startAmount })
          : {
          ...blankValues(batch.productId, batch.subTypeId),
          counterparty: entity?.id ?? r.counterparty,
          tradeDate: r.tradeDate,
          settlementDate: r.settlementDate,
          currency: r.currency,
          faceValue: formatAmount(r.startAmount),
          dealNotes: `Booked from batch ${batch.ref}.`,
          };
        return {
          id: r.ref,
          ref: r.ref,
          productId: batch.productId,
          subProductId: batch.subTypeId,
          status: 'Activated',
          queue: null,
          queueHistory: [{ id: uid('q'), queue: 'Batch', action: 'Activated', by: ME, at, reason: `Batch ${batch.ref}` }],
          activity: [log(`Activated from batch ${batch.ref}`)],
          createdBy: batch.uploadedBy,
          createdAt: at,
          updatedAt: at,
          values,
          start: r.startAmount,
          balance: r.balanceAmount,
          currency: r.currency,
          settlement: r.settlementDate,
          trade: r.tradeDate,
          counterpartyName: r.counterparty,
          liquidations: [],
          batchRef: batch.ref,
        };
      });
    if (fresh.length) commit([...fresh, ...deals]);
    return fresh.length;
  },
};

/* ---------- Home › Workflow ---------- */

const SUBMISSIONS = ['Submitted', 'Resubmitted', 'Amended'];

// The Deal tab of Home's Workflow card: deals still in the workflow (Submitted, Pending, Rejected)
export function dealWorkflowTasks(list) {
  return list
    .filter((d) => IN_WORKFLOW.includes(d.status) && d.queue)
    .map((d) => {
      const submitted = [...d.queueHistory].reverse().find((h) => SUBMISSIONS.includes(h.action));
      return {
        id: `deal-${d.ref}`,
        category: 'deal',
        ref: d.ref,
        product: productName(d),
        from: previousQueueOf(d) ?? '—',
        to: d.queue,
        user: d.createdBy,
        submitted: submitted?.at ?? d.createdAt,
        status: d.status,
      };
    });
}
