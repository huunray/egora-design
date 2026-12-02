/*
 * Message Set-up definitions (BRD Screen 1, §6.2–6.7). What is created, for which event, for whom, in which format
 * and through which gateway. Every change is a maker-checker request (changeRequests.js); a New or Copy exists as
 * PENDING APPROVAL until a Checker approves it, and a rejected one disappears again.
 */
import { useSyncExternalStore } from 'react';
import { createStore, hoursAgo } from './common.js';
import { AUDIT_MODES, PROCESSING_ORGS, PRODUCT_TYPES, productLabel, productLevel } from './framework.js';
import { findTemplate } from './templates.js';
import { findRequest, pendingRequestFor, registerApplier, registerStatusSync } from './changeRequests.js';
import { findProduct } from '../../config/dealProducts.js';

export const setupPath = (id) => `/messaging/setup/${id}`;

// a full definition with defaults (contract shape)
const def = (d) => ({
  product: 'ALL', event: 'ACTIVATED_TRADE', kind: 'CONFIRM', org: 'ALL', orgContact: 'SWIFT', inheritOrgContact: true, universalBic: false,
  receiver: 'ALL', role: 'CounterParty', recContact: 'SWIFT', inheritRecContact: true, language: 'EN', address: 'SWIFT', gateway: 'SWIFT', format: 'SWIFT',
  templateId: '', templateVersion: 1, sdFilter: '', genMode: '', auditFilter: '', auditMode: '', matching: false, doNotSend: false, inactive: false,
  usage: { generated: 0, first: null, last: null }, lastApproved: null, ...d,
});
const used = (generated, first, last) => ({ generated, first, last });
const approved = (by, at, request) => ({ by, at, request });

const SEED = [
  def({ id: 100231, product: 'ALL', event: 'CONFIRMED_TRADE', kind: 'CONFIRM', templateId: 'MT300_FX', templateVersion: 4, usage: used(9214, '2025-11-05', '2026-11-24'), lastApproved: approved('Grace Williams', '2025-11-04T10:02:00Z', '2025-0188') }),
  def({ id: 100245, product: 'fx-swap', event: 'CONFIRMED_TRADE', kind: 'CONFIRM', format: 'SWIFT – Near leg', templateId: 'MT300_FXSWAP_NEAR_FAR', templateVersion: 2, sdFilter: 'CP_NOT_INTERNAL', genMode: 'Specific only', auditFilter: 'FX_ECON_FIELDS', auditMode: 'B', matching: true, usage: used(1284, '2026-01-02', '2026-10-28'), lastApproved: approved('Femi Adewale', '2026-10-28T14:05:00Z', '2026-0412') }),
  def({ id: 100247, product: 'fx-option', event: 'EXERCISED_TRADE', kind: 'EXERCISE_NOTICE', recContact: 'CONFIRMATION', address: 'EMAIL', gateway: 'EMAIL', format: 'PDF', templateId: 'EXERCISE_NOTICE_OPT', usage: used(46, '2026-02-18', '2026-11-12'), lastApproved: approved('Femi Adewale', '2026-02-17T16:30:00Z', '2026-0072') }),
  def({ id: 100310, product: 'ALL', event: 'AUTHORISED_PAYMENT', kind: 'PAYMENTMSG', orgContact: 'PAYMENT', role: 'Agent', templateId: 'MT202_PAYMENT', templateVersion: 3, sdFilter: 'AGENT_HAS_MSG_FLAG', genMode: 'Specific only', auditFilter: 'PAYMENT_FIELDS', auditMode: 'A', usage: used(5320, '2026-02-12', '2026-11-25'), lastApproved: approved('Femi Adewale', '2026-02-11T12:41:00Z', '2026-0061') }),
  def({ id: 100311, product: 'ALL', event: 'AUTHORISED_PAYMENT', kind: 'PAYMENTMSG', orgContact: 'PAYMENT', receiver: 'Access Bank Plc', role: 'Agent', templateId: 'MT202_PAYMENT', templateVersion: 3, doNotSend: true, lastApproved: approved('Femi Adewale', '2026-02-12T09:31:00Z', '2026-0064') }),
  def({ id: 100402, product: 'irs', event: 'AUTHORISED_RATE_RESET', kind: 'RATE_RESET', templateId: 'MT362_RATE_RESET', templateVersion: 1, status: 'PENDING APPROVAL', usage: used(212, '2026-05-08', '2026-11-20'), lastApproved: approved('Femi Adewale', '2026-05-06T11:00:00Z', '2026-0201') }),
  def({ id: 100455, product: 'ALL', event: 'ACCOUNT_STATEMENT', kind: 'ACCOUNT_STATEMENT', orgContact: 'DEFAULT', recContact: 'STATEMENT', address: 'FILE', gateway: 'FILE', format: 'PDF', templateId: 'STATEMENT_PDF', templateVersion: 2, inactive: true, usage: used(388, '2025-12-01', '2026-03-29'), lastApproved: approved('Grace Williams', '2026-03-30T16:22:00Z', '2026-0140') }),
  def({ id: 100501, product: 'ALL', event: 'EX_MARGIN_CALL', kind: 'MC_STATEMENT', orgContact: 'SETTLEMENT', recContact: 'COLLATERAL', address: 'SFTP', gateway: 'SFTP', format: 'PDF', templateId: 'MC_STATEMENT_PDF', templateVersion: 2, usage: used(97, '2026-04-01', '2026-11-21'), lastApproved: approved('Grace Williams', '2026-03-31T10:00:00Z', '2026-0152') }),
  def({ id: 100512, product: 'fx-spot', event: 'ACTIVATED_TRADE', kind: 'CONFIRM', templateId: 'MT300_FX', templateVersion: 4, sdFilter: 'CP_BANKS_ONLY', genMode: 'Specific and general', auditFilter: 'FX_ECON_FIELDS', auditMode: 'A', matching: true, usage: used(3840, '2026-06-02', '2026-11-25'), lastApproved: approved('Femi Adewale', '2026-06-01T09:12:00Z', '2026-0233') }),
  def({ id: 100520, product: 'deposit', event: 'ACTIVATED_TRADE', kind: 'CONFIRM', templateId: 'MT320_MM', templateVersion: 2, auditFilter: 'MM_ECON_FIELDS', auditMode: 'A', matching: true, status: 'PENDING APPROVAL', usage: used(1102, '2026-06-10', '2026-11-24'), lastApproved: approved('Grace Williams', '2026-06-09T14:44:00Z', '2026-0240') }),
  def({ id: 100533, product: 'ALL', event: 'AUTHORISED_PAYMENT', kind: 'PAYMENTMSG', org: 'MERISTEM-LAGOS-TREASURY', orgContact: 'PAYMENT', role: 'Agent', format: 'XML', templateId: 'PACS008_PAYMENT', templateVersion: 2, auditFilter: 'PAYMENT_FIELDS', auditMode: 'A', usage: used(2410, '2026-07-14', '2026-11-25'), lastApproved: approved('Femi Adewale', '2026-07-13T11:05:00Z', '2026-0287') }),
  def({ id: 100540, product: 'ALL', event: 'ACTIVATED_TRADE', kind: 'TICKET', orgContact: 'DEFAULT', role: 'Processing Organization', recContact: 'DEFAULT', address: 'FILE', gateway: 'FILE', format: 'PDF', templateId: 'TICKET_ALL', templateVersion: 2, usage: used(12880, '2025-10-01', '2026-11-25'), lastApproved: approved('Grace Williams', '2025-09-30T17:00:00Z', '2025-0102') }),
  def({ id: 100548, product: 'ALL', event: 'ACCOUNT_STATEMENT', kind: 'ACCOUNT_STATEMENT', orgContact: 'DEFAULT', recContact: 'STATEMENT', address: 'EMAIL', gateway: 'EMAIL', format: 'PDF', templateId: 'STATEMENT_PDF', templateVersion: 3, usage: used(640, '2026-04-01', '2026-11-01'), lastApproved: approved('Grace Williams', '2026-03-30T16:25:00Z', '2026-0141') }),
  def({ id: 100599, product: 'ALL', event: 'ACTIVATED_TRADE', kind: 'CONFIRM', recContact: 'CONFIRMATION', address: 'EMAIL', gateway: 'EMAIL', format: 'PDF', templateId: 'CONFIRM_FX', templateVersion: 3, usage: used(2210, '2025-10-01', '2026-11-25'), lastApproved: approved('Grace Williams', '2025-09-30T17:05:00Z', '2025-0103'), note: 'Catch-all' }),
  def({ id: 100299, product: 'bond', event: 'AUTHORISED_SEC_DELIVERY', kind: 'SEC_DELIVERYMSG', orgContact: 'SETTLEMENT', role: 'Agent', recContact: 'SETTLEMENT', format: 'SWIFT', templateId: 'MT543_DELIVER', templateVersion: 2, status: 'PENDING APPROVAL', lastApproved: approved('Femi Adewale', '2026-09-02T10:00:00Z', '2026-0355') }),
  // waiting for their first approval (a New and a Copy)
  def({ id: 100560, product: 'fx-spot', event: 'ACTIVATED_TRADE', kind: 'CONFIRM', receiver: 'Zenith Bank Plc', recContact: 'CONFIRMATION', address: 'EMAIL', gateway: 'EMAIL', format: 'PDF', templateId: 'CONFIRM_FX', templateVersion: 3, status: 'PENDING APPROVAL', pendingNew: true, created: hoursAgo(50) }),
  def({ id: 100561, product: 'ALL', event: 'AUTHORISED_PAYMENT', kind: 'PAYMENTMSG', org: 'MERISTEM-ABUJA-TREASURY', orgContact: 'SWIFT', role: 'Agent', templateId: 'MT202_PAYMENT', templateVersion: 3, sdFilter: 'AGENT_HAS_MSG_FLAG', genMode: 'Specific only', auditFilter: 'PAYMENT_FIELDS', auditMode: 'A', inactive: true, status: 'PENDING APPROVAL', pendingNew: true, created: hoursAgo(26), copiedFrom: 100310 }),
].map((d) => ({ ...d, status: pendingRequestFor('setup', d.id) ? 'PENDING APPROVAL' : d.inactive ? 'INACTIVE' : 'ACTIVE' }));

export const setupsStore = createStore(SEED);
export const useSetups = () => useSyncExternalStore(setupsStore.subscribe, setupsStore.get);
export const findSetup = (id) => setupsStore.get().find((s) => String(s.id) === String(id)) ?? null;
const patch = (id, fn) => setupsStore.set((list) => list.map((s) => (String(s.id) === String(id) ? fn(s) : s)));
const statusOf = (s, pending) => (pending ? 'PENDING APPROVAL' : s.inactive ? 'INACTIVE' : 'ACTIVE');

// a new Set-up Id (MSG-24): created by the system, unique
export const nextSetupId = () => Math.max(...setupsStore.get().map((s) => s.id), 100600) + 1;

// ---------- labels for the screen and the change table ----------
export const FIELD_LABELS = {
  product: 'Product Type', event: 'Event Type', kind: 'Message Type', org: 'Processing Org', orgContact: 'Proc. Org Contact Type', inheritOrgContact: 'Inherit parent org contact',
  universalBic: 'Use universal sender BIC', receiver: 'Receiver', role: 'Receiver Role', recContact: 'Rec. Contact Type', inheritRecContact: 'Inherit parent contact', language: 'Language',
  address: 'Address Type', gateway: 'Gateway', format: 'Format Type', template: 'Template', sdFilter: 'SD Filter', genMode: 'Generation Mode', auditFilter: 'Audit Filter', auditMode: 'Audit Filter Mode',
  matching: 'Matching', doNotSend: 'Do Not Send Message', inactive: 'Inactive',
};
export const EDITABLE = ['product', 'event', 'kind', 'org', 'orgContact', 'inheritOrgContact', 'universalBic', 'receiver', 'role', 'recContact', 'inheritRecContact', 'language', 'address', 'gateway', 'format', 'template', 'sdFilter', 'genMode', 'auditFilter', 'auditMode', 'matching', 'doNotSend', 'inactive'];
export const orgLabel = (v) => PROCESSING_ORGS.find((o) => o.value === v)?.label ?? v;
export const auditModeLabel = (v) => AUDIT_MODES.find((m) => m.value === v)?.label ?? '';
export const templateText = (s) => (s.templateId ? `${s.templateId} · v${s.templateVersion}` : '—');
export function displayValue(s, key) {
  const v = s[key];
  if (key === 'product') return productLabel(v);
  if (key === 'org') return orgLabel(v);
  if (key === 'template') return templateText(s);
  if (key === 'auditMode') return auditModeLabel(v) || '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return v === '' || v == null ? '—' : String(v);
}
// field-by-field changes between two definitions (for an Update request)
export function diff(before, after) {
  return EDITABLE.filter((k) => displayValue(before, k) !== displayValue(after, k)).map((k) => ({ field: FIELD_LABELS[k], from: displayValue(before, k), to: displayValue(after, k) }));
}
export const pick = (s) => Object.fromEntries(['product', 'event', 'kind', 'org', 'orgContact', 'inheritOrgContact', 'universalBic', 'receiver', 'role', 'recContact', 'inheritRecContact', 'language', 'address', 'gateway', 'format', 'templateId', 'templateVersion', 'sdFilter', 'genMode', 'auditFilter', 'auditMode', 'matching', 'doNotSend', 'inactive'].map((k) => [k, s[k]]));
export const setupTitle = (s) => `${productLabel(s.product)} · ${s.event} · ${s.kind}`;

// ---------- the key (MSG-02, MSG-30): two active definitions with the same key are not allowed ----------
const KEY = ['product', 'event', 'kind', 'org', 'receiver', 'role', 'orgContact', 'recContact'];
export const keyOf = (s) => KEY.map((k) => s[k]).join('|');
export const duplicateOf = (s, exceptId) => setupsStore.get().find((x) => String(x.id) !== String(exceptId) && !x.inactive && !x.pendingNew && keyOf(x) === keyOf(s)) ?? null;

// ---------- §6.4: which definition does the system use? ----------
const groupOf = (product) => (findProduct(product) ? `group:${findProduct(product).category}` : null);
const ORG_PARENT = Object.fromEntries(PROCESSING_ORGS.map((o) => [o.value, o.parent]));
// the precedence row (1–8) a definition sits on for this event, or 0 when it doesn't apply
function rowFor(s, { product, org, receiver }) {
  const lvl = productLevel(s.product);
  const prodHit = lvl === 'product' ? s.product === product : lvl === 'group' ? s.product === groupOf(product) : true;
  if (!prodHit) return 0;
  const orgOne = s.org !== 'ALL';
  const recOne = s.receiver !== 'ALL';
  if (orgOne && s.org !== org) return 0;
  if (recOne && s.receiver !== receiver) return 0;
  if (lvl === 'product') return !orgOne && recOne ? 2 : orgOne && recOne ? 1 : orgOne ? 3 : 4;
  if (lvl === 'group') return orgOne && recOne ? 5 : recOne ? 6 : orgOne ? 7 : 8;
  return orgOne || recOne ? (orgOne && recOne ? 5 : recOne ? 6 : 7) : 8;
}
/**
 * Test this definition (MSG-32): which definition wins for a sample trade, and what happens — without sending.
 * → { steps: [text], winner, row, outcome: 'create' | 'do-not-send' | 'filtered' | 'none', candidates }
 */
export function resolveDefinition({ product, org, receiver, role, event, kind, meetsFilter = true }) {
  const steps = [];
  const active = setupsStore.get().filter((s) => !s.inactive && !s.pendingNew && s.event === event && s.kind === kind && s.role === role);
  steps.push(`${active.length} active definition${active.length === 1 ? '' : 's'} match ${event}, ${kind} and role ${role}.`);
  let orgTry = org;
  while (orgTry) {
    const ranked = active.map((s) => ({ s, row: rowFor(s, { product, org: orgTry, receiver }) })).filter((x) => x.row > 0).sort((a, b) => a.row - b.row || b.s.id - a.s.id);
    if (ranked.length) {
      const { s, row } = ranked[0];
      steps.push(`Row ${row} of the precedence table wins: Set-up ${s.id}${orgTry !== org ? ` (from the parent org ${orgLabel(orgTry)})` : ''}.`);
      if (s.doNotSend) {
        steps.push('It has Do Not Send Message ticked. Nothing is created.');
        return { steps, winner: s, row, outcome: 'do-not-send', candidates: ranked };
      }
      if (s.sdFilter) {
        if (!meetsFilter) {
          steps.push(`The trade does not meet SD Filter ${s.sdFilter}. No message is created${s.genMode === 'Specific and general' ? '' : ', even if a general definition exists'}.`);
          return { steps, winner: s, row, outcome: 'filtered', candidates: ranked };
        }
        steps.push(`The trade meets SD Filter ${s.sdFilter}. Generation Mode ${s.genMode || 'Specific only'}: ${s.genMode === 'Specific and general' ? 'two messages, this one and the general definition.' : 'one message from this definition.'}`);
      }
      steps.push(`A ${s.kind} goes to ${receiver === 'ALL' ? `every ${role}` : receiver} as ${s.format} through ${s.gateway}, template ${templateText(s)}.`);
      return { steps, winner: s, row, outcome: 'create', candidates: ranked };
    }
    const parent = ORG_PARENT[orgTry];
    if (parent) steps.push(`No definition for ${orgLabel(orgTry)}; trying its parent ${orgLabel(parent)}.`);
    orgTry = parent;
  }
  steps.push('No definition applies. Nothing is created.');
  return { steps, winner: null, row: 0, outcome: 'none', candidates: [] };
}

// ---------- the Maker's side: create the pending record for a New or a Copy ----------
export function addPending(record) {
  setupsStore.set((list) => [{ ...record, status: 'PENDING APPROVAL', pendingNew: true, created: new Date().toISOString(), usage: { generated: 0, first: null, last: null }, lastApproved: null }, ...list]);
}

// ---------- the Checker's side: how an approved request applies (all or nothing) ----------
registerApplier('setup', (r) => {
  const s = findSetup(r.targetId);
  if (!s) throw new Error(`Set-up ${r.targetId} no longer exists`);
  const lastApproved = { by: r.approvedBy, at: r.approvedAt, request: r.id };
  if (r.type === 'Delete') {
    // leaves the lists; a full copy stays in the audit trail
    setupsStore.set((list) => list.filter((x) => String(x.id) !== String(r.targetId)));
    return;
  }
  patch(r.targetId, (x) => {
    const next = { ...x, ...(r.payload ?? {}), lastApproved, pendingNew: false };
    return { ...next, status: statusOf(next, false) };
  });
});
// the lock follows the request: PENDING APPROVAL while waiting; a rejected New or Copy is removed again
registerStatusSync('setup', (targetId, { pending, request, outcome }) => {
  const s = findSetup(targetId);
  if (!s) return;
  if (!pending && s.pendingNew && (outcome === 'REJECTED' || outcome === 'RETURNED')) {
    if (outcome === 'REJECTED') return setupsStore.set((list) => list.filter((x) => String(x.id) !== String(targetId)));
    return patch(targetId, (x) => ({ ...x, status: 'PENDING APPROVAL' }));
  }
  patch(targetId, (x) => ({ ...x, status: statusOf(x, pending) }));
  void request;
});

// lock check for the screen (the store refuses too)
export const lockOf = (id) => pendingRequestFor('setup', id);
export { findRequest, PRODUCT_TYPES, findTemplate };
