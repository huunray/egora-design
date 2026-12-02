/*
 * Maker-checker for the Messaging Framework set-ups (BRD §6.10, MSG-27, MSG-28; §3.2 segregation of duties).
 * Every New, Update, Copy, Deactivate and Delete on a Message Set-up ('setup') or Sender Set-up ('sender') is a
 * request with status PENDING; nothing changes until a Checker approves it. The Checker is never the Maker — the rule
 * lives here (approveRequest), not only on the screen. While a request is pending its set-up is locked. Approval is
 * all or nothing. Every step goes to an audit log that only grows.
 *
 * request: { id '2026-0436', kind, type, targetId, targetLabel, reason, changes [{ field, from, to }], payload,
 *            status PENDING | APPROVED | REJECTED | RETURNED, maker, at, decidedBy?, decidedAt?, comment?, history [] }
 * audit entry: { kind, targetId, at, user, action, field, from, to, request }
 */
import { useMemo, useSyncExternalStore } from 'react';
import { PEOPLE, createStore, hoursAgo } from './common.js';
import { VALIDATION } from './framework.js';

export const requestPath = (id) => `/messaging/approvals/${id}`;
const KIND_LABEL = { setup: 'Message Set-up', sender: 'Sender Set-up' };
export const kindLabel = (kind) => KIND_LABEL[kind] ?? kind;
export const targetIdLabel = (kind) => (kind === 'sender' ? 'Config Id' : 'Set-up Id');
export const targetPathOf = (kind, id) => (kind === 'sender' ? `/messaging/senders/${id}` : `/messaging/setup/${id}`);

// ---------- seeds: requests waiting for a Checker (BRD Screen 5) and the audit trail of the seeded set-ups ----------
const SEED_REQUESTS = [
  {
    id: '2026-0429', kind: 'setup', type: 'New', targetId: 100560, targetLabel: 'Spot · ACTIVATED_TRADE · CONFIRM → Zenith Bank Plc', maker: PEOPLE.maker, at: hoursAgo(50),
    reason: 'Zenith asked for its spot confirmations as PDF by e-mail as well as MT 300.',
    changes: [
      { field: 'Product Type', from: '—', to: 'Spot' }, { field: 'Event Type', from: '—', to: 'ACTIVATED_TRADE' }, { field: 'Message Type', from: '—', to: 'CONFIRM' },
      { field: 'Receiver', from: '—', to: 'Zenith Bank Plc' }, { field: 'Address Type', from: '—', to: 'EMAIL' }, { field: 'Gateway', from: '—', to: 'EMAIL' }, { field: 'Format Type', from: '—', to: 'PDF' }, { field: 'Template', from: '—', to: 'CONFIRM_FX · v3' },
    ],
  },
  {
    id: '2026-0431', kind: 'setup', type: 'Update', targetId: 100245, targetLabel: 'FX Swap · CONFIRMED_TRADE · CONFIRM', maker: PEOPLE.setupAdmin, at: hoursAgo(0.2),
    reason: 'Move to template v3 for the new address rules',
    changes: [
      { field: 'Template', from: 'MT300_FXSWAP_NEAR_FAR · v2', to: 'MT300_FXSWAP_NEAR_FAR · v3' },
      { field: 'Audit Filter Mode', from: 'Regenerate unless only listed fields change', to: 'Regenerate on listed fields' },
    ],
    payload: { templateVersion: 3, auditMode: 'A' },
  },
  {
    id: '2026-0432', kind: 'setup', type: 'Copy', targetId: 100561, targetLabel: 'Copy of 100310 → Meristem Abuja Treasury', maker: PEOPLE.maker, at: hoursAgo(26),
    reason: 'Abuja desk starts paying through its own agents next month.',
    changes: [{ field: 'Processing Org', from: 'ALL', to: 'Meristem Abuja Treasury' }, { field: 'Inactive', from: '—', to: 'Yes' }],
  },
  {
    id: '2026-0433', kind: 'setup', type: 'Deactivate', targetId: 100520, targetLabel: 'Deposit · ACTIVATED_TRADE · CONFIRM', maker: PEOPLE.setupAdmin, at: hoursAgo(0.1),
    reason: 'Money market confirmations move to the group-level definition 100599.',
    changes: [{ field: 'Inactive', from: 'No', to: 'Yes' }],
    payload: { inactive: true },
  },
  {
    id: '2026-0434', kind: 'setup', type: 'Delete', targetId: 100299, targetLabel: 'Bonds · AUTHORISED_SEC_DELIVERY · SEC_DELIVERYMSG', maker: PEOPLE.maker, at: hoursAgo(0.05),
    reason: 'Created in error: duplicate of the group-level delivery set-up, never used.',
    changes: [{ field: 'Set-up', from: 'Active', to: 'Deleted' }],
  },
  {
    id: '2026-0435', kind: 'setup', type: 'Update', targetId: 100402, targetLabel: 'Interest Rate Swap · AUTHORISED_RATE_RESET · RATE_RESET', maker: PEOPLE.me, at: hoursAgo(0.02),
    reason: 'Rates contact replaces the default contact for resets.',
    changes: [{ field: 'Rec. Contact Type', from: 'SWIFT', to: 'RATES' }, { field: 'Address Type', from: 'SWIFT', to: 'EMAIL' }, { field: 'Gateway', from: 'SWIFT', to: 'EMAIL' }, { field: 'Format Type', from: 'SWIFT', to: 'PDF' }, { field: 'Template', from: 'MT362_RATE_RESET · v1', to: 'RATE_RESET_PDF · v1' }],
    payload: { recContact: 'RATES', address: 'EMAIL', gateway: 'EMAIL', format: 'PDF', templateId: 'RATE_RESET_PDF', templateVersion: 1 },
  },
].map((r) => ({ status: 'PENDING', payload: null, history: [{ action: 'SUBMITTED', by: r.maker, at: r.at }], ...r }));

// [targetId, at, user, action, field, from, to, request]
const SEED_AUDIT = [
  [100245, '2026-01-02T08:02:00Z', 'Chinedu Okafor', 'CREATED', 'Set-up created', '—', '—', '2026-0007'],
  [100245, '2026-01-02T08:15:00Z', 'Femi Adewale', 'APPROVED', 'Request 2026-0007', '—', '—', '2026-0007'],
  [100245, '2026-10-28T13:40:00Z', 'Chinedu Okafor', 'UPDATED', 'Receiver Role', 'ALL', 'CounterParty', '2026-0412'],
  [100245, '2026-10-28T14:05:00Z', 'Femi Adewale', 'APPROVED', 'Request 2026-0412', '—', '—', '2026-0412'],
  [100231, '2025-11-04T09:10:00Z', 'Chinedu Okafor', 'CREATED', 'Set-up created', '—', '—', '2025-0188'],
  [100231, '2025-11-04T10:02:00Z', 'Grace Williams', 'APPROVED', 'Request 2025-0188', '—', '—', '2025-0188'],
  [100310, '2026-02-11T11:20:00Z', 'Ngozi Okafor', 'CREATED', 'Set-up created', '—', '—', '2026-0061'],
  [100310, '2026-02-11T12:41:00Z', 'Femi Adewale', 'APPROVED', 'Request 2026-0061', '—', '—', '2026-0061'],
  [100311, '2026-02-12T09:05:00Z', 'Ngozi Okafor', 'CREATED', 'Do Not Send Message', '—', 'Yes', '2026-0064'],
  [100311, '2026-02-12T09:31:00Z', 'Femi Adewale', 'APPROVED', 'Request 2026-0064', '—', '—', '2026-0064'],
  [100455, '2026-03-30T15:00:00Z', 'Chinedu Okafor', 'UPDATED', 'Inactive', 'No', 'Yes', '2026-0140'],
  [100455, '2026-03-30T16:22:00Z', 'Grace Williams', 'APPROVED', 'Request 2026-0140', '—', '—', '2026-0140'],
  [100402, '2026-05-06T10:10:00Z', 'Chinedu Okafor', 'CREATED', 'Set-up created', '—', '—', '2026-0201'],
  [100402, '2026-05-06T11:00:00Z', 'Femi Adewale', 'APPROVED', 'Request 2026-0201', '—', '—', '2026-0201'],
];

const state = createStore({
  requests: SEED_REQUESTS,
  audit: [
    ...SEED_AUDIT.map(([targetId, at, user, action, field, from, to, request]) => ({ kind: 'setup', targetId, at, user, action, field, from, to, request })),
    ...SEED_REQUESTS.map((r) => ({ kind: r.kind, targetId: r.targetId, at: r.at, user: r.maker, action: 'SUBMITTED', field: `${r.type} request`, from: '—', to: '—', request: r.id })),
  ],
  seq: 436,
});

// the store other screens read: the list of requests (audit kept alongside)
export const changeRequestsStore = {
  get: () => state.get().requests,
  set: (next) => state.set((s) => ({ ...s, requests: typeof next === 'function' ? next(s.requests) : next })),
  subscribe: state.subscribe,
};
export const useChangeRequests = () => useSyncExternalStore(state.subscribe, changeRequestsStore.get);
const useAuditLog = () => useSyncExternalStore(state.subscribe, () => state.get().audit);
export const findRequest = (id) => changeRequestsStore.get().find((r) => r.id === id) ?? null;

// ---------- each set-up store registers how an approved change applies to it, and (optionally) how its lock shows ----------
const appliers = {};
const statusSyncs = {};
export const registerApplier = (kind, fn) => {
  appliers[kind] = fn;
};
// fn(targetId, { pending, request, outcome }) — called on submit and on every decision so the target's status follows
export const registerStatusSync = (kind, fn) => {
  statusSyncs[kind] = fn;
};

const now = () => new Date().toISOString();
const log = (entries) => state.set((s) => ({ ...s, audit: [...s.audit, ...entries] }));
const patchReq = (id, fn) => changeRequestsStore.set((list) => list.map((r) => (r.id === id ? fn(r) : r)));

export const pendingRequestFor = (kind, targetId) => changeRequestsStore.get().find((r) => r.kind === kind && String(r.targetId) === String(targetId) && r.status === 'PENDING') ?? null;
export const returnedRequestFor = (kind, targetId) =>
  [...changeRequestsStore.get()].reverse().find((r) => r.kind === kind && String(r.targetId) === String(targetId) && (r.status === 'RETURNED' || r.status === 'PENDING')) ?? null;

/** Maker: a new request. Refused while the target already has one pending (it is locked). */
export function submitRequest({ kind, type, targetId, targetLabel, reason, changes = [], payload = null }) {
  if (pendingRequestFor(kind, targetId)) return { error: `${targetIdLabel(kind)} ${targetId} is locked: a request for it is already waiting for a Checker.` };
  if (!String(reason ?? '').trim()) return { error: 'Enter a reason for this request.' };
  const s = state.get();
  const id = `2026-${String(s.seq).padStart(4, '0')}`;
  const at = now();
  const request = { id, kind, type, targetId, targetLabel, reason: reason.trim(), changes, payload, status: 'PENDING', maker: PEOPLE.me, at, history: [{ action: 'SUBMITTED', by: PEOPLE.me, at }] };
  state.set((x) => ({ ...x, seq: x.seq + 1, requests: [request, ...x.requests] }));
  log([{ kind, targetId, at, user: PEOPLE.me, action: 'SUBMITTED', field: `${type} request`, from: '—', to: '—', request: id }]);
  statusSyncs[kind]?.(targetId, { pending: true, request });
  return request;
}

/** Maker: fix a returned request and send it again under the same number. */
export function resubmitRequest(id, { reason, changes, payload } = {}) {
  const r = findRequest(id);
  if (!r || r.status !== 'RETURNED') return { error: 'Only a returned request can be resubmitted.' };
  if (r.maker !== PEOPLE.me) return { error: 'Only the Maker can resubmit this request.' };
  const at = now();
  patchReq(id, (x) => ({ ...x, status: 'PENDING', reason: reason?.trim() || x.reason, changes: changes ?? x.changes, payload: payload ?? x.payload, at, comment: undefined, history: [...x.history, { action: 'RESUBMITTED', by: PEOPLE.me, at }] }));
  log([{ kind: r.kind, targetId: r.targetId, at, user: PEOPLE.me, action: 'SUBMITTED', field: `${r.type} request (resubmitted)`, from: '—', to: '—', request: id }]);
  statusSyncs[r.kind]?.(r.targetId, { pending: true, request: findRequest(id) });
  return findRequest(id);
}

function decide(id, outcome, comment) {
  const r = findRequest(id);
  if (!r) return { error: 'Request not found.' };
  if (r.status !== 'PENDING') return { error: `Request ${id} is ${r.status.toLowerCase()} already.` };
  // segregation of duties: enforced here, not only on the screen
  if (r.maker === PEOPLE.me) return { error: VALIDATION.ownApproval };
  if (outcome !== 'APPROVED' && !String(comment ?? '').trim()) return { error: VALIDATION.commentNeeded };
  const at = now();
  if (outcome === 'APPROVED') {
    // all or nothing: the store applies the whole change, or nothing happens
    try {
      appliers[r.kind]?.({ ...r, approvedBy: PEOPLE.me, approvedAt: at });
    } catch (e) {
      return { error: `The change could not be applied: ${e.message}` };
    }
  }
  patchReq(id, (x) => ({ ...x, status: outcome, decidedBy: PEOPLE.me, decidedAt: at, comment: comment?.trim() || undefined, history: [...x.history, { action: outcome, by: PEOPLE.me, at, comment: comment?.trim() || undefined }] }));
  const entries = [];
  if (outcome === 'APPROVED') {
    const action = { New: 'CREATED', Copy: 'CREATED', Update: 'UPDATED', Deactivate: 'UPDATED', Delete: 'DELETED' }[r.type] ?? 'UPDATED';
    (r.changes.length ? r.changes : [{ field: `${r.type}`, from: '—', to: '—' }]).forEach((c) => entries.push({ kind: r.kind, targetId: r.targetId, at, user: r.maker, action, field: c.field, from: c.from, to: c.to, request: id }));
  }
  entries.push({ kind: r.kind, targetId: r.targetId, at, user: PEOPLE.me, action: outcome, field: `Request ${id}`, from: '—', to: comment?.trim() || '—', request: id });
  log(entries);
  statusSyncs[r.kind]?.(r.targetId, { pending: false, request: findRequest(id), outcome });
  return { ok: true, request: findRequest(id) };
}
export const approveRequest = (id, comment) => decide(id, 'APPROVED', comment);
export const rejectRequest = (id, comment) => decide(id, 'REJECTED', comment);
export const returnRequest = (id, comment) => decide(id, 'RETURNED', comment);

// ---------- audit trail (read only, newest first) ----------
export const auditTrailFor = (kind, targetId) =>
  state
    .get()
    .audit.filter((e) => e.kind === kind && String(e.targetId) === String(targetId))
    .sort((a, b) => (a.at < b.at ? 1 : -1));
export function useAuditTrail(kind, targetId) {
  const audit = useAuditLog();
  return useMemo(() => audit.filter((e) => e.kind === kind && String(e.targetId) === String(targetId)).sort((a, b) => (a.at < b.at ? 1 : -1)), [audit, kind, targetId]);
}

// age of a request in hours; > 24 h amber, > 48 h escalated to the Head of Operations
export const ageHours = (r) => (Date.now() - new Date(r.at).getTime()) / 36e5;
export const ageText = (r) => {
  const h = ageHours(r);
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} m`;
  if (h < 48) return `${Math.floor(h)} h`;
  return `${Math.floor(h / 24)} d ${Math.floor(h % 24)} h`;
};

/** Home › My Work: every pending set-up change (a Checker opens it to approve, reject or return). */
export function useChangeRequestTasks() {
  const list = useChangeRequests();
  return useMemo(
    () =>
      list
        .filter((r) => r.status === 'PENDING')
        .map((r) => ({
          id: `chg-${r.id}`,
          category: 'messaging',
          ref: `Request ${r.id}`,
          product: `${r.type} · ${kindLabel(r.kind)} ${r.targetId} · ${r.targetLabel}`,
          from: 'Setup Maker',
          to: 'Setup Checker',
          user: r.maker,
          submitted: r.at,
          status: 'Submitted',
          path: requestPath(r.id),
        })),
    [list]
  );
}
