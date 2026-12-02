// Messaging › Incoming Messages – Product Map store (spec §6, §9 F4, §10, §11 R10 R11 R17, §12). CONTRACT:
//   useProductMaps() → rows · findProductMap(id) · useProductMapTasks() → Home › My Work items for map changes
//   productMapStore (raw store) · plus the router used by Incoming Messages: routeFor(), linkableFor()
//
// Two layers, as in the spec: the **rows** people see and change (8 on screen), and the **routing rules** behind them
// (19) that the router reads to link a received message to a deal or a settlement transfer.
import { useMemo, useSyncExternalStore } from 'react';
import { DEAL_PRODUCTS, findProduct } from '../../config/dealProducts.js';
import { MESSAGE_TYPES, PEOPLE, createStore, daysAgo, fmtDay, hoursAgo, messageName } from './common.js';

/* ---------- products a message can link to ---------- */

const CATEGORY = { fx: 'Foreign Exchange', fi: 'Fixed Income', mm: 'Money Market', deriv: 'Derivatives', funds: 'Funds & Fees', equity: 'Equity' };
// two targets beside the deal products: any deal (free format), and Settlement › Transfers (Egora's inflow workflow)
export const ANY_DEAL = 'ANY_DEAL';
export const TRANSFERS = 'TRANSFERS';
export const MAP_TARGETS = [
  { id: ANY_DEAL, name: 'Any deal', category: 'All products' },
  { id: TRANSFERS, name: 'Settlement transfers', category: 'Payments' },
  ...DEAL_PRODUCTS.map((p) => ({ id: p.id, name: p.name, category: CATEGORY[p.category] ?? p.category })),
];
export const findTarget = (id) => MAP_TARGETS.find((t) => t.id === id) ?? null;
export const targetName = (id) => findTarget(id)?.name ?? id;
export const targetCategory = (id) => findTarget(id)?.category ?? '';
// "Spot deals", "Any deal", "Settlement transfers"
export const targetPhrase = (id) => (id === ANY_DEAL || id === TRANSFERS ? targetName(id) : `${targetName(id)} deals`);

// the message types the form offers: every MT we handle, then each MX once
export const MAP_TYPE_OPTIONS = [
  ...MESSAGE_TYPES.filter((t) => !t.mx).map((t) => ({ value: t.code, label: `${t.code} – ${t.name}` })),
  ...MESSAGE_TYPES.filter((t) => t.mx).map((t) => ({ value: t.code, label: `${t.code} – ${t.name} (MX)` })),
];

export const SWIFT_CUSTOMER = { code: 'SWIFT CUSTOMER', name: 'SWIFT CUSTOMER (any sender)' };

/* ---------- the routing rules (ProductMapRule) ---------- */

const rule = (id, messageType, weReceiveItWhen, linksTo, findBy, ifNotFound, condition, status = 'Active') => ({
  id,
  messageType,
  messageName: messageType
    .split(' / ')
    .map((c) => messageName(c))
    .join(' / '),
  weReceiveItWhen,
  linksTo,
  findBy,
  ifNotFound,
  status,
  ...(condition ? { condition } : {}),
});
export const ROUTING_RULES = [
  rule('R01', 'MT300', 'A bank confirms a forward we dealt with it', 'fx-forward', 'Field 22C (common reference)', 'Not matched', { field: '72', operator: 'starts with', value: '/FXCONF/FWD' }),
  rule('R02', 'MT300', 'A bank confirms the near and far legs of a swap', 'fx-swap', 'Field 22C (common reference)', 'Not matched', { field: '72', operator: 'starts with', value: '/FXCONF/SWP' }),
  rule('R03', 'MT300', 'A bank confirms an FX deal we dealt with it', 'fx-spot', 'Field 22C (common reference)', 'Not matched'),
  rule('R04', 'MT320', 'A bank confirms a repo booked as a fixed loan', 'repo', 'Field 21 (our deal reference)', 'Not matched', { field: '72', operator: 'contains', value: 'REPO' }),
  rule('R05', 'MT320', 'A bank confirms a placement or taking with us', 'deposit', 'Field 21 (our deal reference)', 'Not matched'),
  rule('R06', 'MT330', 'A bank confirms a call or notice deposit', 'call-trade', 'Field 21 (our deal reference)', 'Not matched'),
  rule('R07', 'MT518', 'A broker confirms a Treasury Bill trade', 'zcb', 'Field 20C (our trade reference)', 'Not matched', { field: '35B', operator: 'contains', value: 'NGTB' }),
  rule('R08', 'MT518', 'A broker confirms a bond trade', 'bond', 'Field 20C (our trade reference)', 'Not matched'),
  rule('R09', 'MT545', 'The custodian confirms securities we received against payment', 'bond', 'Field 20C (our settlement reference)', 'Not matched'),
  rule('R10', 'MT547', 'The custodian confirms securities we delivered against payment', 'zcb', 'Field 20C (our settlement reference)', 'Not matched'),
  rule('R11', 'MT103 / pacs.008', 'A customer pays FX deal proceeds to us', 'fx-spot', 'Field 70 (our deal reference after /FXDEAL/)', 'Not matched', { field: '70', operator: 'starts with', value: '/FXDEAL/' }),
  rule('R12', 'MT103 / pacs.008', 'Money for a customer arrives in our nostro', TRANSFERS, 'Field 20 / EndToEndId (the transfer reference)', 'Not matched'),
  rule('R13', 'MT202 / pacs.009', 'A bank pays us for a deal or a coupon', TRANSFERS, 'Field 21 (our transfer reference)', 'Not matched'),
  rule('R14', 'MT910 / camt.054', 'Our correspondent confirms a credit to our nostro', TRANSFERS, 'Field 21 (the payment reference)', 'Not matched'),
  rule('R15', 'MT950', 'Our correspondent sends the nostro statement', TRANSFERS, 'Statement lines (field 61 references)', 'Not matched'),
  rule('R16', 'MT940 / camt.053', 'A custodian or bank sends an account statement', TRANSFERS, 'Statement lines (field 61 references)', 'Not matched'),
  rule('R17', 'MT199', 'A bank asks about a payment or a deal', ANY_DEAL, 'Field 21 (our reference)', 'Not matched'),
  rule('R18', 'MT299', 'A bank sends a free-format note about a transfer', ANY_DEAL, 'Field 21 (our reference)', 'Not matched'),
  rule('R19', 'MT296', 'A bank answers our query', ANY_DEAL, 'Field 21 (our query reference)', 'Not matched'),
];

const typeMatches = (ruleType, code) => ruleType.split(' / ').includes(code);
const holds = (cond, fields) => {
  const v = String(fields?.[cond.field] ?? '').toLowerCase();
  const want = String(cond.value).toLowerCase();
  if (cond.operator === 'is') return v === want;
  if (cond.operator === 'starts with') return v.startsWith(want);
  return v.includes(want);
};
/**
 * R10 — routing an incoming message: take the Active rules for its type; the first whose field condition holds
 * wins (case-insensitive: is / starts with / contains); otherwise the rule with no condition; none → null (Not matched).
 */
export function routeFor(code, fields) {
  const rules = ROUTING_RULES.filter((r) => r.status === 'Active' && typeMatches(r.messageType, code));
  return rules.find((r) => r.condition && holds(r.condition, fields)) ?? rules.find((r) => !r.condition) ?? null;
}
// "Field 72 starts with “/FXCONF/FWD”"
export const conditionText = (c) => (c ? `Field ${c.field} ${c.operator} “${c.value}”` : 'No condition (the fallback)');
/**
 * R11 — the deals a message may be matched to by hand: no rule or Any deal → every deal; Settlement transfers
 * (Egora's inflow workflow) → none (payments go to Settlement › Transfers); otherwise that product's deals.
 */
export function linkableFor(rule, deals) {
  if (!rule || rule.linksTo === ANY_DEAL) return deals;
  if (rule.linksTo === TRANSFERS) return [];
  return deals.filter((d) => d.productId === rule.linksTo);
}

/* ---------- the rows on screen (IncomingProductMapRow) and their changes ---------- */

const row = (id, messageType, product, customerCode, customer, servicingBranch, effectiveDate, status, more = {}) => ({
  id,
  messageType,
  product,
  productCategory: targetCategory(product),
  customerCode,
  customer,
  sendToCustomerAfterAuthorisation: false,
  homeBranch: 'Head Office - MWML',
  servicingBranch,
  relationshipManager: '',
  effectiveDate,
  status,
  ...more,
});

const SEED_ROWS = [
  row('PM-001', 'MT300', 'fx-spot', 'SWIFT CUSTOMER', SWIFT_CUSTOMER.name, 'Head Office - MWML', '2026-01-02', 'Active', { relationshipManager: 'Sarah Ojomo' }),
  row('PM-002', 'MT320', 'deposit', 'SWIFT CUSTOMER', SWIFT_CUSTOMER.name, 'Head Office - MWML', '2026-01-02', 'Active'),
  row('PM-003', 'MT330', 'call-trade', 'ACCESS', 'Access Bank Plc', 'Lagos Island Branch', '2026-03-16', 'Active', { sendToCustomerAfterAuthorisation: true, relationshipManager: 'Chinedu Okafor' }),
  row('PM-004', 'MT518', 'bond', 'STANBIC-AM', 'Stanbic IBTC Asset Management Limited', 'Head Office - MWML', '2026-02-09', 'Active'),
  row('PM-005', 'MT545', 'zcb', 'CBN', 'Central Bank of Nigeria', 'Abuja Branch', '2025-11-03', 'Inactive', { homeBranch: 'Abuja Branch' }),
  row('PM-006', 'MT103', TRANSFERS, 'SWIFT CUSTOMER', SWIFT_CUSTOMER.name, 'Head Office - MWML', '2025-11-17', 'Active', { sendToCustomerAfterAuthorisation: true }),
  row('PM-007', 'MT202', TRANSFERS, 'SWIFT CUSTOMER', SWIFT_CUSTOMER.name, 'Head Office - MWML', '2025-11-17', 'Active', { pendingId: 'PMAP-000118' }),
  // a new map waiting for its first approval
  row('PM-008', 'pacs.008', TRANSFERS, 'SWIFT CUSTOMER', SWIFT_CUSTOMER.name, 'Head Office - MWML', '2026-11-30', 'Waiting for approval', { isNew: true, pendingId: 'PMAP-000119', sendToCustomerAfterAuthorisation: true }),
];

const snapshot = (r) => {
  const { pendingId, isNew, ...rest } = r; // eslint-disable-line no-unused-vars
  return rest;
};
const SEED_CHANGES = [
  {
    id: 'PMAP-000118',
    action: 'Change map',
    rowId: 'PM-007',
    before: snapshot(SEED_ROWS[6]),
    after: { ...snapshot(SEED_ROWS[6]), servicingBranch: 'Lagos Island Branch', relationshipManager: 'Sarah Ojomo', effectiveDate: '2026-12-01' },
    maker: PEOPLE.setupAdmin,
    at: hoursAgo(5),
    status: 'Waiting',
  },
  {
    id: 'PMAP-000119',
    action: 'Add map',
    rowId: 'PM-008',
    before: null,
    after: { ...snapshot(SEED_ROWS[7]), status: 'Active' },
    maker: PEOPLE.setupAdmin,
    at: daysAgo(1, 15, 10),
    status: 'Waiting',
  },
];

const store = createStore({ rows: SEED_ROWS, changes: SEED_CHANGES, seq: 120, rowSeq: 9 });
export const productMapStore = store;
const useState_ = () => useSyncExternalStore(store.subscribe, store.get);

export const useProductMaps = () => useState_().rows;
export const useProductMapChanges = () => useState_().changes;
export const findProductMap = (id) => store.get().rows.find((r) => r.id === id) ?? null;
export const findMapChange = (id) => store.get().changes.find((c) => c.id === id) ?? null;
// what the list shows: a row with an open change is "Waiting for approval"
export const mapStatus = (r) => (r.pendingId ? 'Waiting for approval' : r.status);
// "MT330 → Call Account Trade"
export const mapTitle = (v) => `${v.messageType} → ${targetName(v.product)}`;

/**
 * F4 — a maker submits a change (Add map, Change map, Activate, Deactivate). It becomes a My Work task; the row
 * shows "Waiting for approval" and takes no second change until it is decided. A new map shows as waiting.
 * Returns the change.
 */
export function submitMapChange({ action, rowId, values }) {
  const s = store.get();
  const id = `PMAP-${String(s.seq).padStart(6, '0')}`;
  let rows = s.rows;
  let targetRow = rowId;
  let before = null;
  let after;
  if (action === 'Add map') {
    targetRow = `PM-${String(s.rowSeq).padStart(3, '0')}`;
    after = { ...values, id: targetRow, productCategory: targetCategory(values.product) };
    rows = [{ ...after, status: 'Waiting for approval', isNew: true, pendingId: id }, ...rows];
  } else {
    const current = rows.find((r) => r.id === rowId);
    before = snapshot(current);
    after = action === 'Activate' ? { ...before, status: 'Active' } : action === 'Deactivate' ? { ...before, status: 'Inactive' } : { ...before, ...values, productCategory: targetCategory(values.product) };
    rows = rows.map((r) => (r.id === rowId ? { ...r, pendingId: id } : r));
  }
  const change = { id, action, rowId: targetRow, before, after, maker: PEOPLE.me, at: new Date().toISOString(), status: 'Waiting' };
  store.set({ ...s, rows, changes: [change, ...s.changes], seq: s.seq + 1, rowSeq: s.rowSeq + (action === 'Add map' ? 1 : 0) });
  return change;
}

/**
 * The approver's decision on the change (from the review panel opened from My Work).
 * Approved: the row is added or replaced, live from its effective date. Rejected or Returned: the change is dropped
 * and the row is as before (a new map disappears). Nobody approves their own change.
 */
export function decideMapChange(id, decision, reason = '') {
  const s = store.get();
  const c = s.changes.find((x) => x.id === id);
  if (!c || c.status !== 'Waiting') return { ok: false, error: 'This change has already been decided.' };
  if (decision === 'Approved' && c.maker === PEOPLE.me) return { ok: false, error: 'You submitted this change. Another person must approve it.' };
  let rows = s.rows;
  if (decision === 'Approved') {
    rows = rows.map((r) => (r.id === c.rowId ? { ...c.after, id: r.id } : r));
  } else {
    rows = c.action === 'Add map' ? rows.filter((r) => r.id !== c.rowId) : rows.map((r) => (r.id === c.rowId ? snapshot(r) : r));
  }
  const changes = s.changes.map((x) => (x.id === id ? { ...x, status: decision, decidedBy: PEOPLE.me, decidedAt: new Date().toISOString(), reason } : x));
  store.set({ ...s, rows, changes });
  return { ok: true };
}

// the change lines the approver checks (spec §6.4)
export function changeLines(c) {
  const v = c.after;
  const b = c.before;
  const line = (label, get) => ({ label, before: b ? get(b) : '—', after: get(v) });
  return [
    { label: 'Change', before: '—', after: c.action },
    line('Message type', (x) => `${x.messageType} – ${messageName(x.messageType)}`),
    line('Product', (x) => targetName(x.product)),
    line('Product category', (x) => targetCategory(x.product)),
    line('Customer', (x) => x.customer),
    line('Send to customer', (x) => (x.sendToCustomerAfterAuthorisation ? 'Yes' : 'No')),
    line('Home branch', (x) => x.homeBranch || '—'),
    line('Servicing branch', (x) => x.servicingBranch),
    line('Relationship manager', (x) => x.relationshipManager || '—'),
    line('Effective date', (x) => (x.effectiveDate ? fmtDay(x.effectiveDate) : '')),
    line('Status', (x) => x.status),
  ];
}

/* ---------- validation (R17) ---------- */

export function validateMap(v) {
  const e = {};
  if (!v.messageType) e.messageType = 'Choose the message type.';
  if (!v.customerCode) e.customerCode = 'Choose the customer.';
  if (!v.product) e.product = 'Choose the product.';
  if (!v.servicingBranch) e.servicingBranch = 'Choose the servicing branch.';
  if (!v.effectiveDate) e.effectiveDate = 'Enter the effective date.';
  return e;
}

/* ---------- Home › My Work ---------- */

export function useProductMapTasks() {
  const changes = useProductMapChanges();
  return useMemo(
    () =>
      changes
        .filter((c) => c.status === 'Waiting')
        .map((c) => ({
          id: `pmap-${c.id}`,
          category: 'messaging',
          ref: c.id,
          product: `Product map · ${c.action} · ${mapTitle(c.after)}`,
          from: 'Messaging setup',
          to: 'Messaging setup approval queue',
          user: c.maker,
          submitted: c.at,
          status: 'Submitted',
          path: `/messaging/product-map?review=${c.id}`,
        })),
    [changes]
  );
}

export { findProduct };
