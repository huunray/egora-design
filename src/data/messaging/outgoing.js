// Messaging › Outgoing Messages store (spec §8, §9 F1, §10, §11 R8–R9 R18–R20, §12). CONTRACT (other areas rely on these):
//   useOutgoing() → records · findOutgoing(id) · outgoingStore.add(record) → record (GPI queries and replies land here)
//   useOutgoingTasks() → Home › My Work items for messages waiting for approval
// A record is a SwiftMessageRecord with direction 'outgoing'. Stored status → label / tab (spec §10):
//   Draft → Draft · Waiting for approval → "Waiting for approval" / "k of N approvals" · Sent → Released ·
//   Accepted → ACK (tab Sent) · Rejected → NAK (tab Failed).
import { useMemo, useSyncExternalStore } from 'react';
import { addActivityEntry } from '../../state/activityPanel.js';
import { MESSAGING_BASE } from '../../config/messaging.js';
import { NAK_CODES, OUR_BANK, PEOPLE, ROLE_OF, bankName, createStore, daysAgo, hoursAgo, messageName, uetrFrom } from './common.js';
import { amountOf, buildMessage, isPaymentType, sampleValues } from './outgoingTypes.js';

export const OUTGOING_BASE = `${MESSAGING_BASE}/outgoing`;
export const outgoingPath = (id) => `${OUTGOING_BASE}/${encodeURIComponent(id)}`;
export const builderPath = (id) => (id ? `${outgoingPath(id)}/edit` : `${OUTGOING_BASE}/new`);

export const STATUS_LABEL = { Draft: 'Draft', 'Waiting for approval': 'Waiting for approval', Sent: 'Released', Accepted: 'ACK', Rejected: 'NAK' };
export const TABS = [
  { value: 'all', label: 'All' },
  { value: 'drafts', label: 'Drafts', status: 'Draft' },
  { value: 'waiting', label: 'Waiting for approval', status: 'Waiting for approval' },
  { value: 'released', label: 'Released', status: 'Sent' },
  { value: 'sent', label: 'Sent', status: 'Accepted' },
  { value: 'failed', label: 'Failed', status: 'Rejected' },
];
// "Waiting for approval" or "1 of 2 approvals"
export const statusLabel = (m) =>
  m.status === 'Waiting for approval' && (m.approvalsRequired ?? 1) > 1 ? `${(m.approvedBy ?? []).length} of ${m.approvalsRequired} approvals` : STATUS_LABEL[m.status] ?? m.status;

/* ---------- building a record ---------- */

let seq = 0;
const yymmdd = (d = new Date()) => d.toISOString().slice(2, 10).replace(/-/g, '');
const newMur = () => `MUR${yymmdd()}${String(++seq).padStart(4, '0')}`;
const step = (s, actor, timestamp, status, note) => ({ step: s, actor, timestamp, status, ...(note ? { note } : {}) });

/**
 * A complete outgoing record from what the builder (or a seed) knows: the type, receiver, fields, linked deal or
 * transfer. The raw message is built here and stored as the truth (R18); the UETR is kept once made (R20).
 */
export function makeRecord({ code, format, receiverBic, values, instrument, source = 'Manual', uetr, mur, ...rest }) {
  const bic = String(receiverBic ?? '').toUpperCase();
  const u = uetr ?? (isPaymentType(code) ? uetrFrom(`${code}-${values?.['20'] ?? ''}-${Date.now()}-${seq}`) : undefined);
  const m = mur ?? newMur();
  const money = amountOf(code, values);
  return {
    direction: 'outgoing',
    source,
    reference: values?.['20'] ?? values?.['20C'] ?? values?.Id ?? values?.TxId ?? '',
    messageType: code,
    messageName: messageName(code),
    format: format ?? (code?.includes('.') ? 'MX' : 'MT'),
    counterpartyBank: bankName(bic),
    counterpartyBic: bic,
    instrumentReference: instrument?.ref ?? '',
    instrumentKind: instrument?.kind ?? '',
    instrumentCustomer: instrument?.customer ?? '',
    amount: money.amount,
    currency: money.currency,
    fields: { ...values },
    rawContent: buildMessage({ code, receiverBic: bic, values: values ?? {}, uetr: u, mur: m }),
    uetr: u,
    mur: m,
    approvalsRequired: 1,
    approvedBy: [],
    history: [],
    ...rest,
  };
}

// SWIFT's network answer (R8): ACK {451:0} with {177:} time and {108:} MUR; NAK {451:1}{405:CODE001}
const yymmddhhmm = (iso) => {
  const d = new Date(iso);
  return `${yymmdd(d)}${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
};
const ackRaw = (r, at) => `{1:F21${OUR_BANK.bic.slice(0, 8)}AXXX0000${String(Math.abs(hashOf(r.mur)) % 1e6).padStart(6, '0')}}{4:{177:${yymmddhhmm(at)}}{451:0}{108:${r.mur}}}`;
const nakRaw = (r, at, code) => `{1:F21${OUR_BANK.bic.slice(0, 8)}AXXX0000${String(Math.abs(hashOf(r.mur)) % 1e6).padStart(6, '0')}}{4:{177:${yymmddhhmm(at)}}{451:1}{405:${code}001}{108:${r.mur}}}`;
function hashOf(s = '') {
  return [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
}

/* ---------- demo data (spec §16, treasury) ---------- */

function seed({ id, code, rcv, inst, maker, status, days = 0, hours, approvalsRequired = 1, approvedBy = [], nak, source = 'Workflow', fields, format, answerAfter = 3 }) {
  const values = { ...sampleValues(code, { receiverBic: rcv, instrument: inst }), ...(fields ?? {}) };
  if (values['20']) values['20'] = fields?.['20'] ?? `MER${id.slice(-6)}`;
  if (values['20C']) values['20C'] = fields?.['20C'] ?? `MER${id.slice(-6)}`;
  if (values.TxId) values.TxId = fields?.TxId ?? `MER${id.slice(-6)}`;
  if (values.Id) values.Id = fields?.Id ?? `CASE-${id.slice(-6)}`;
  const created = hours != null ? hoursAgo(hours) : daysAgo(days, 9, 10);
  const at = (mins) => new Date(new Date(created).getTime() + mins * 60e3).toISOString();
  const r = makeRecord({ code, format, receiverBic: rcv, values, instrument: inst, source, uetr: isPaymentType(code) ? uetrFrom(id) : undefined, mur: `MUR${yymmdd(new Date(created))}${id.slice(-4)}`, id, approvalsRequired, submittedBy: maker, maker, at: created });
  const h = [step('Draft saved', maker, at(0), 'Draft')];
  if (status !== 'Draft') h.push(step('Submitted for approval', maker, at(6), 'Waiting for approval'));
  approvedBy.forEach((p, k) => h.push(step(`Approved (${k + 1} of ${approvalsRequired})`, p, at(20 + k * 12), 'Waiting for approval')));
  if (['Sent', 'Accepted', 'Rejected'].includes(status)) {
    const by = approvalsRequired > 1 ? [PEOPLE.checker2, PEOPLE.checker] : [PEOPLE.checker];
    approvedBy = by;
    by.forEach((p, k) => h.push(step(`Approved (${k + 1} of ${approvalsRequired})`, p, at(20 + k * 12), 'Waiting for approval')));
    h.push(step('Released to SWIFT', 'System', at(21 + (by.length - 1) * 12), 'Sent'));
  }
  let confirmation = null;
  let rejectionReason;
  if (status === 'Sent') confirmation = { kind: 'Waiting' };
  if (status === 'Accepted') {
    const t = at(21 + answerAfter);
    confirmation = { kind: 'ACK', at: t, raw: ackRaw(r, t) };
    h.push(step('ACK from SWIFT', 'SWIFT', t, 'Accepted', 'Delivered to the receiver.'));
  }
  if (status === 'Rejected') {
    const t = at(21 + answerAfter);
    confirmation = { kind: 'NAK', at: t, errorCode: nak, meaning: NAK_CODES[nak], raw: nakRaw(r, t, nak) };
    rejectionReason = `SWIFT refused the message [${nak}] ${NAK_CODES[nak]}.`;
    h.push(step(`NAK from SWIFT (${nak})`, 'SWIFT', t, 'Rejected', NAK_CODES[nak]));
  }
  return { ...r, status, approvedBy, history: h, confirmation, rejectionReason, updatedAt: h[h.length - 1].timestamp };
}

const DEAL = (ref, customer, ccy, amount, extra = {}) => ({ ref, kind: 'deal', customer, ccy, amount, ...extra });
const TRF = (ref, customer, ccy, amount, extra = {}) => ({ ref, kind: 'transfer', customer, ccy, amount, ...extra });
const today = () => new Date().toISOString().slice(0, 10);
const plus = (d) => {
  const t = new Date();
  t.setDate(t.getDate() + d);
  return t.toISOString().slice(0, 10);
};

const SEEDS = () => [
  // waiting for approval
  seed({ id: 'OUT-260001', code: 'MT320', rcv: 'ABNGNGLA', inst: DEAL('MMP2026/0000087', 'Access Bank Plc', 'NGN', 5000000000, { trade: today(), value: today(), maturity: plus(30), rate: 27.5, interest: 113013698.63 }), maker: PEOPLE.maker, status: 'Waiting for approval', hours: 2 }),
  seed({ id: 'OUT-260002', code: 'pacs.009', rcv: 'BARCGB22', inst: TRF('TRF-100231', 'BARCLAYS', 'USD', 5000000, { value: plus(1) }), maker: PEOPLE.settlements, status: 'Waiting for approval', hours: 3, approvalsRequired: 2, approvedBy: [PEOPLE.checker2] }),
  seed({ id: 'OUT-260003', code: 'MT541', rcv: 'CSDNNGLA', inst: DEAL('BND2026/0000045', 'Access Bank Plc', 'NGN', 500000000, { trade: today(), value: plus(2), isin: 'NGFGB0000123' }), maker: PEOPLE.me, status: 'Waiting for approval', hours: 1, source: 'Manual' }),
  // drafts
  seed({ id: 'OUT-260004', code: 'MT518', rcv: 'SBICNGLX', inst: DEAL('FGN2026/0001034', 'Debt Management Office', 'NGN', 1200000000, { trade: today(), value: plus(2), isin: 'NGFGB0000456' }), maker: PEOPLE.maker, status: 'Draft', hours: 5, source: 'Manual' }),
  seed({ id: 'OUT-260005', code: 'MT999', rcv: 'FIDTNGLA', inst: DEAL('IBC2026/0000154', 'Fidelity Bank', 'NGN', 300000000), maker: PEOPLE.me, status: 'Draft', hours: 0.6, source: 'Manual', fields: { 79: 'RE IBC20260000154\nPLEASE CONFIRM THE CALL RATE FOR\nTODAY BEFORE 3PM.' } }),
  // released, no answer yet
  seed({ id: 'OUT-260006', code: 'MT103', format: 'MT', rcv: 'DEUTDEFF', inst: DEAL('FXS2026/0000122', 'Dangote Cement Plc', 'EUR', 1200000, { value: plus(2) }), maker: PEOPLE.maker, status: 'Sent', hours: 1.5, source: 'Manual' }),
  seed({ id: 'OUT-260007', code: 'sese.023', rcv: 'CSDNNGLA', inst: DEAL('ZCB2026/0000214', 'Access Bank Plc', 'NGN', 450000000, { trade: today(), value: plus(2), isin: 'NGTB00000182' }), maker: PEOPLE.settlements, status: 'Sent', hours: 4 }),
  seed({ id: 'OUT-260008', code: 'camt.110', rcv: 'DEUTDEFF', inst: TRF('TRF-100236', 'DEUTSCHE', 'EUR', 2300000), maker: PEOPLE.settlements, status: 'Sent', hours: 0.8, source: 'Manual' }),
  // ACK
  seed({ id: 'OUT-260009', code: 'MT300', rcv: 'ZEIBNGLA', inst: DEAL('FXS2026/0000123', 'Zenith Bank Plc', 'USD', 2000000, { trade: today(), value: plus(2), rate: 1452.75 }), maker: PEOPLE.maker, status: 'Accepted', hours: 6 }),
  seed({ id: 'OUT-260010', code: 'pacs.008', rcv: 'CHASUS33', inst: DEAL('FXS2026/0000125', 'Zenith Bank Plc', 'USD', 1250000, { value: plus(1) }), maker: PEOPLE.maker, status: 'Accepted', days: 1, approvalsRequired: 2 }),
  seed({ id: 'OUT-260011', code: 'MT330', rcv: 'GTBINGLA', inst: DEAL('SDF2026/0000057', 'Central Bank of Nigeria', 'NGN', 750000000, { trade: plus(-1), value: plus(-1), rate: 24 }), maker: PEOPLE.maker, status: 'Accepted', days: 1 }),
  seed({ id: 'OUT-260012', code: 'MT210', rcv: 'CHASUS33', inst: TRF('TRF-100232', 'BARCLAYS', 'USD', 5000000, { value: plus(1) }), maker: PEOPLE.settlements, status: 'Accepted', days: 2 }),
  seed({ id: 'OUT-260013', code: 'MT199', rcv: 'DEUTDEFF', inst: DEAL('FXS2026/0000122', 'Dangote Cement Plc', 'EUR', 1200000), maker: PEOPLE.settlements, status: 'Accepted', days: 2, source: 'Manual' }),
  // NAK
  seed({ id: 'OUT-260014', code: 'MT202', format: 'MT', rcv: 'SCBLGB2L', inst: TRF('TRF-100240', 'STANCHART', 'USD', 1200000, { value: plus(1) }), maker: PEOPLE.settlements, status: 'Rejected', hours: 7, nak: 'T47', fields: { 20: 'TRF_100240/PAY' } }),
  seed({ id: 'OUT-260015', code: 'MT299', rcv: 'CITIUS33', inst: TRF('TRF-100225', 'CITIBANK', 'USD', 8000000), maker: PEOPLE.maker, status: 'Rejected', days: 1, nak: 'H50', source: 'Manual' }),
  seed({ id: 'OUT-260016', code: 'MT543', rcv: 'CSDNNGLA', inst: DEAL('RP2026/0005736', 'Folorunso Isaac', 'NGN', 250000000, { trade: plus(-2), value: plus(-1), isin: 'NGFGB0000789' }), maker: PEOPLE.maker, status: 'Rejected', days: 2, nak: 'T13' }),
];

const store = createStore(SEEDS());

/* ---------- actions ---------- */

const me = () => PEOPLE.me;
const now = () => new Date().toISOString();
const put = (id, fn) => store.set((list) => list.map((m) => (m.id === id ? { ...fn(m), updatedAt: now() } : m)));
let nextId = 260100;

export const outgoingStore = {
  ...store,
  // a ready record from another area (e.g. a GPI query, a recall); missing parts get sensible defaults
  add(record) {
    const r = {
      id: record.id ?? `OUT-${++nextId}`,
      direction: 'outgoing',
      source: 'Workflow',
      fields: {},
      history: [],
      approvalsRequired: 1,
      approvedBy: [],
      at: now(),
      updatedAt: now(),
      ...record,
    };
    if (!r.history.length) r.history = [step(r.status === 'Draft' ? 'Draft saved' : 'Sent', r.submittedBy ?? me(), r.at, r.status)];
    store.set((list) => [r, ...list]);
    return r;
  },
};

export const useOutgoing = () => useSyncExternalStore(store.subscribe, store.get);
export const findOutgoing = (id) => store.get().find((m) => m.id === id) ?? null;

/** Save as draft (new or existing). form: { code, format, receiverBic, values, instrument, replyTo } → record */
export function saveDraft(form, id) {
  if (id && findOutgoing(id)) {
    const old = findOutgoing(id);
    const r = makeRecord({ ...form, uetr: old.uetr, mur: old.mur, source: old.source });
    put(id, (m) => ({ ...m, ...r, id, status: 'Draft', approvedBy: [], history: [...m.history, step('Draft saved', me(), now(), 'Draft')] }));
    return findOutgoing(id);
  }
  const r = { ...makeRecord(form), id: `OUT-${++nextId}`, status: 'Draft', submittedBy: me(), maker: me(), at: now(), updatedAt: now(), history: [step('Draft saved', me(), now(), 'Draft')] };
  store.set((list) => [r, ...list]);
  return r;
}

/** Submit for approval (new, a draft, or Edit and resend of a NAK — the UETR is kept). → record */
export function submitForApproval(form, id) {
  const old = id ? findOutgoing(id) : null;
  if (old) {
    const r = makeRecord({ ...form, uetr: old.uetr, mur: old.status === 'Rejected' ? undefined : old.mur, source: old.source });
    const what = old.status === 'Rejected' ? 'Edited and resent for approval' : 'Submitted for approval';
    put(id, (m) => ({ ...m, ...r, id, status: 'Waiting for approval', approvedBy: [], submittedBy: me(), maker: me(), confirmation: null, rejectionReason: undefined, history: [...m.history, step(what, me(), now(), 'Waiting for approval')] }));
    return findOutgoing(id);
  }
  const r = { ...makeRecord(form), id: `OUT-${++nextId}`, status: 'Waiting for approval', submittedBy: me(), maker: me(), at: now(), updatedAt: now(), history: [step('Submitted for approval', me(), now(), 'Waiting for approval')] };
  store.set((list) => [r, ...list]);
  return r;
}

/**
 * A checker approves (R9): refused for the maker and for someone who already approved. When the approvals reach N
 * the message is Released to SWIFT, waiting for its ACK or NAK. → { error } | { final, k, n }
 */
export function approve(id, by = me()) {
  const m = findOutgoing(id);
  if (!m || m.status !== 'Waiting for approval') return { error: 'This message is not waiting for approval.' };
  if (m.submittedBy === by) return { error: 'You made this message, so another person must approve it.' };
  if ((m.approvedBy ?? []).includes(by)) return { error: 'You have already approved this message.' };
  const approvedBy = [...(m.approvedBy ?? []), by];
  const n = m.approvalsRequired ?? 1;
  const k = approvedBy.length;
  const final = k >= n;
  const t = now();
  put(id, (x) => ({
    ...x,
    approvedBy,
    status: final ? 'Sent' : 'Waiting for approval',
    confirmation: final ? { kind: 'Waiting' } : x.confirmation,
    releasedAt: final ? t : x.releasedAt,
    history: [...x.history, step(`Approved (${k} of ${n})`, by, t, 'Waiting for approval'), ...(final ? [step('Released to SWIFT', 'System', t, 'Sent')] : [])],
  }));
  return { final, k, n };
}

/** Return with a reason: back to Draft, the reason added as a comment. */
export function returnToDraft(id, reason, note, by = me()) {
  const text = [reason, note].filter(Boolean).join(': ');
  put(id, (m) => ({ ...m, status: 'Draft', approvedBy: [], history: [...m.history, step('Returned to draft', by, now(), 'Draft', text)] }));
  addActivityEntry(outgoingPath(id), { kind: 'comment', by, text: `Returned: ${text}` });
}

/** Resend a Released message that SWIFT has not answered: back through approval. */
export function resend(id) {
  put(id, (m) => ({ ...m, status: 'Waiting for approval', approvedBy: [], submittedBy: me(), confirmation: null, history: [...m.history, step('Resent for approval (no answer from SWIFT)', me(), now(), 'Waiting for approval')] }));
}

/* ---------- Home › My Work ---------- */

export function useOutgoingTasks() {
  const list = useOutgoing();
  return useMemo(
    () =>
      list
        .filter((m) => m.status === 'Waiting for approval')
        .map((m) => ({
          id: `out-${m.id}`,
          category: 'messaging',
          ref: m.reference || m.id,
          product: `${m.messageType} · ${m.messageName} to ${m.counterpartyBank}${(m.approvalsRequired ?? 1) > 1 ? ` (${(m.approvedBy ?? []).length} of ${m.approvalsRequired})` : ''}`,
          from: ROLE_OF[m.submittedBy] ?? 'Maker',
          to: 'Treasury Ops Checker',
          user: m.submittedBy,
          submitted: (m.history ?? []).filter((h) => /Submitted|resent/i.test(h.step)).at(-1)?.timestamp ?? m.at,
          status: 'Submitted',
          path: outgoingPath(m.id),
        })),
    [list]
  );
}
