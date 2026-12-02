/*
 * Message Sender Set-up (BRD Screen 2, §6.8, SND-01..12): WHEN and HOW a message created by a Message Set-up is
 * sent — the status it is picked up in, the advice type, the address type and gateway (equal to the definition's,
 * SND-03), save and send, the sender adapter (looked up by name, SND-05), real-time or batch, retries and cut-offs.
 * Every change is a maker-checker request (changeRequests.js); approved requests are applied here by the applier.
 */
import { useSyncExternalStore } from 'react';
import { createStore, daysAgo, hoursAgo, PEOPLE } from './common.js';
import { REGISTERED_ADAPTERS, resolveAdapter } from './framework.js';
import { registerApplier } from './changeRequests.js';

export const senderPath = (id) => `/messaging/senders/${id}`;
export const SENDERS_BASE = '/messaging/senders';

// advice types that are payments: "Apply payment cut-off times" is ticked by default for them (SND-11)
export const PAYMENT_KINDS = ['PAYMENTMSG', 'RECEIPTMSG'];
export const DISPATCH_MODES = ['Real-time', 'Batch'];

// the adapter a set-up resolves to, and whether it is registered (SND-05)
export const adapterOf = (s) => (s.send ? resolveAdapter({ byMethod: s.byMethod, byGateway: s.byGateway, byJms: s.byJms, address: s.address, gateway: s.gateway }) : '');
export const adapterRegistered = (name) => REGISTERED_ADAPTERS.includes(name);
export const dispatchText = (s) => (s.dispatch === 'Batch' ? `Batch ${s.batchTime || '—'} UTC` : 'Real-time');
export const retryText = (s) => `${s.retries} × ${s.interval} min`;

// the empty form, opened prefilled with the BRD's worked example (sender 200101)
export const blankSender = () => ({
  status: 'READY_TO_SEND',
  kind: 'CONFIRM',
  product: 'ALL',
  sdFilter: 'CP_NOT_INTERNAL',
  address: 'SWIFT',
  gateway: 'SWIFT',
  save: true,
  send: true,
  byMethod: false,
  byGateway: true,
  byJms: false,
  jms: '',
  dispatch: 'Real-time',
  batchTime: '',
  retries: 3,
  interval: 5,
  cutoff: false,
});

// the editable fields with their screen labels (used for the "what will change" list of a request)
export const SENDER_FIELDS = [
  ['status', 'Message Status'],
  ['kind', 'Advice Type'],
  ['product', 'Product Type'],
  ['sdFilter', 'Static Data Filter'],
  ['address', 'Address Type'],
  ['gateway', 'Gateway'],
  ['save', 'Save to database'],
  ['send', 'Send the message'],
  ['byMethod', 'Send By Method'],
  ['byGateway', 'Send By Gateway'],
  ['byJms', 'Send By JMS'],
  ['jms', 'JMS Name'],
  ['dispatch', 'Dispatch Mode'],
  ['batchTime', 'Batch Time (UTC)'],
  ['retries', 'Retry Attempts'],
  ['interval', 'Retry Interval (min)'],
  ['cutoff', 'Apply payment cut-off times'],
];
const shown = (v) => (v === true ? 'Yes' : v === false ? 'No' : v === '' || v == null ? '—' : String(v));
export const diffSender = (from, to) =>
  SENDER_FIELDS.filter(([k]) => shown(from?.[k]) !== shown(to[k])).map(([k, field]) => ({ field, from: from ? shown(from[k]) : '—', to: shown(to[k]) }));

// [id, status, kind, product, sdFilter, address, gateway, byMethod, byGateway, byJms, jms, dispatch, batchTime, retries, interval, cutoff, inactive, sent, firstDays, maker]
const SEED = [
  ['200101', 'READY_TO_SEND', 'CONFIRM', 'ALL', 'CP_NOT_INTERNAL', 'SWIFT', 'SWIFT', false, true, false, '', 'Real-time', '', 3, 5, true, false, 1284, 327, PEOPLE.setupAdmin],
  ['200102', 'READY_TO_SEND', 'CONFIRM', 'ALL', 'CP_CORPORATES', 'EMAIL', 'EMAIL', true, false, false, '', 'Real-time', '', 3, 5, false, false, 642, 327, PEOPLE.setupAdmin],
  ['200110', 'READY_TO_SEND', 'PAYMENTMSG', 'ALL', '', 'SWIFT', 'SWIFT', false, true, false, '', 'Real-time', '', 3, 5, true, false, 2318, 320, PEOPLE.maker],
  ['200115', 'READY_TO_SEND', 'ACCOUNT_STATEMENT', 'ALL', '', 'FILE', 'FILE', false, true, false, '', 'Batch', '18:00', 3, 10, false, false, 214, 300, PEOPLE.maker],
  ['200120', 'READY_TO_SEND', 'RATE_RESET', 'irs', '', 'EMAIL', 'EMAIL', true, false, false, '', 'Real-time', '', 3, 5, false, false, 46, 210, PEOPLE.setupAdmin],
  ['200131', 'READY_TO_SEND', 'MC_STATEMENT', 'ALL', '', 'SFTP', 'SFTP', false, true, false, '', 'Batch', '09:00', 5, 5, false, false, 188, 180, PEOPLE.maker],
  ['200140', 'READY_TO_SEND', 'TICKET', 'ALL', '', 'FILE', 'FILE', false, true, false, '', 'Real-time', '', 3, 5, false, false, 3902, 327, PEOPLE.setupAdmin],
  ['200150', 'READY_TO_SEND', 'RECEIPTMSG', 'ALL', '', 'SWIFT', 'SWIFT', true, true, false, '', 'Real-time', '', 3, 5, true, false, 731, 260, PEOPLE.maker],
  ['200155', 'READY_TO_SEND', 'PAYMENTMSG', 'group:mm', '', 'FILE', 'FILE', false, false, true, 'EGR.ERP.GL.POSTINGS', 'Real-time', '', 3, 2, true, false, 1140, 150, PEOPLE.setupAdmin],
  ['200160', 'READY_TO_SEND', 'PAYMENT_ADVICE', 'ALL', 'CP_CORPORATES', 'EMAIL', 'EMAIL', true, false, false, '', 'Batch', '07:00', 3, 5, false, true, 95, 240, PEOPLE.maker],
];

const stamp = (days, h = 9, m = 30) => daysAgo(days, h, m);
const reqNo = (n) => `2026-${String(n).padStart(4, '0')}`;

export const sendersStore = createStore(
  SEED.map(([id, status, kind, product, sdFilter, address, gateway, byMethod, byGateway, byJms, jms, dispatch, batchTime, retries, interval, cutoff, inactive, sent, firstDays, maker], i) => {
    const created = stamp(firstDays, 8, 2 + i);
    const approved = stamp(firstDays, 8, 15 + i);
    const checker = maker === PEOPLE.maker ? PEOPLE.checker : PEOPLE.checker2;
    const history = [
      { at: created, user: maker, action: 'CREATED', field: 'Set-up created', from: '—', to: '—', request: reqNo(7 + i) },
      { at: approved, user: checker, action: 'APPROVED', field: `Request ${reqNo(7 + i)}`, from: '—', to: '—', request: reqNo(7 + i) },
    ];
    if (id === '200101') {
      history.push(
        { at: stamp(28, 13, 40), user: PEOPLE.maker, action: 'UPDATED', field: 'Static Data Filter', from: '—', to: 'CP_NOT_INTERNAL', request: '2026-0411' },
        { at: stamp(28, 14, 5), user: PEOPLE.checker, action: 'APPROVED', field: 'Request 2026-0411', from: '—', to: '—', request: '2026-0411' }
      );
    }
    if (id === '200131') {
      history.push(
        { at: stamp(12, 10, 12), user: PEOPLE.setupAdmin, action: 'UPDATED', field: 'Retry Attempts', from: '3', to: '5', request: '2026-0402' },
        { at: stamp(12, 11, 0), user: PEOPLE.checker2, action: 'APPROVED', field: 'Request 2026-0402', from: '—', to: '—', request: '2026-0402' }
      );
    }
    if (inactive) {
      history.push(
        { at: stamp(9, 15, 20), user: PEOPLE.maker, action: 'DEACTIVATED', field: 'Inactive', from: 'No', to: 'Yes', request: '2026-0418' },
        { at: stamp(9, 16, 2), user: PEOPLE.checker, action: 'APPROVED', field: 'Request 2026-0418', from: '—', to: '—', request: '2026-0418' }
      );
    }
    const last = [...history].reverse().find((h) => h.action === 'APPROVED');
    return {
      id,
      status,
      kind,
      product,
      sdFilter,
      address,
      gateway,
      save: true,
      send: true,
      byMethod,
      byGateway,
      byJms,
      jms,
      dispatch,
      batchTime,
      retries,
      interval,
      cutoff,
      inactive,
      usage: { sent, first: created, last: inactive ? stamp(10) : hoursAgo(1 + (i % 5)) },
      lastApproved: last ? { by: last.user, at: last.at, request: last.request } : null,
      history,
    };
  })
);
export const useSenders = () => useSyncExternalStore(sendersStore.subscribe, sendersStore.get);
export const findSender = (id) => sendersStore.get().find((s) => String(s.id) === String(id)) ?? null;

// the next Config Id (created on first save, field 19)
export const nextSenderId = () => String(Math.max(200100, ...sendersStore.get().map((s) => Number(s.id))) + 1);

const now = () => new Date().toISOString();
const patch = (id, fn) => sendersStore.set((list) => list.map((s) => (s.id === id ? fn(s) : s)));

// an approved request changes the store (all or nothing); changeRequests.js writes the audit entries.
// Registered after the module graph has loaded, so an import cycle with changeRequests.js can't catch it half-made.
const applySender = (req) => {
  const done = { by: req.approvedBy ?? PEOPLE.checker, at: req.approvedAt ?? now(), request: req.id };
  const fresh = () => ({ ...blankSender(), ...req.payload, id: String(req.targetId), usage: { sent: 0, first: null, last: null }, lastApproved: done, history: [] });
  if (req.type === 'New' || req.type === 'Copy') sendersStore.set((list) => [...list, fresh()]);
  else if (req.type === 'Update') patch(String(req.targetId), (s) => ({ ...s, ...req.payload, lastApproved: done }));
  else if (req.type === 'Deactivate') patch(String(req.targetId), (s) => ({ ...s, inactive: req.payload?.inactive ?? true, lastApproved: done }));
  else if (req.type === 'Delete') sendersStore.set((list) => list.filter((s) => s.id !== String(req.targetId)));
};
queueMicrotask(() => registerApplier('sender', applySender));

