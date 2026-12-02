/*
 * Notifications — the day-to-day flow of NOTIFICATIONS.md (30 Nov 2026), in Egora terms: the message log, adhoc messages,
 * acknowledgements, campaigns, schedules and reminders, non-product templates and the user's in-app messages.
 * customer → counterparty · relationship manager → dealer · instrument → deal · Head of Trade → Head of Treasury.
 * Pure functions: each takes the state and returns { state, result }.
 */
import { CHANNELS, dataModel } from './config.js';
import { addDays, sampleData } from './engine.js';
import { fillHtml, fillText, htmlToText } from './richtext.js';
import { calStore } from '../calendars/store.js';
import { calOf, isOpen } from '../calendars/engine.js';

const clone = (x) => structuredClone(x);
const nowIso = () => new Date().toISOString();
const refuse = (state, error) => ({ state, result: { error } });
const note = (s, action, detail) => s.activity.unshift({ id: `NL-${s.activity.length + 1}`, at: nowIso(), by: s.user, action, detail });
const seq = (s, prefix) => {
  s.seq = (s.seq ?? 100) + 1;
  return `${prefix}-${s.seq}`;
};
export const REASONS = ['Counterparty requested a copy', 'Counterparty did not receive it', 'Counterparty deleted it'];

/* ---------- contacts: who receives notices, by which channels and when (Communication Preferences) ---------- */
const P = (id, name, org, dealer, channels, time, extra = {}) => {
  const host = org.toLowerCase().replace(/\b(plc|limited|ltd|bank|of|the|for)\b/g, '').replace(/[^a-z]/g, '');
  const [a, b] = name.toLowerCase().split(' ');
  return { id, name, org, dealer, email: `${a}.${b}@${host}.com`, phone: `+234 803 ${String(210 + Number(id.slice(2)) * 37).padStart(3, '0')} ${String(1042 + Number(id.slice(2)) * 311).slice(0, 4)}`, address: `${org}, Treasury, ${12 + Number(id.slice(2))} Broad Street, Lagos`, channels, time, ...extra };
};
export const PEOPLE2 = [
  P('CT01', 'Ngozi Eze', 'Zenith Bank Plc', 'Adeola Odeku', ['EMAIL', 'SMS'], 'Morning'),
  P('CT02', 'Ifeoma Nwosu', 'Access Bank Plc', 'Adeola Odeku', ['EMAIL', 'WHATSAPP'], 'Morning'),
  P('CT03', 'Chika Obi', 'Dangote Cement Plc', 'Chinedu Okafor', ['WHATSAPP', 'EMAIL'], 'Afternoon'),
  P('CT04', 'Olumide Shittu', 'Lafarge Africa Plc', 'Adeola Odeku', ['WHATSAPP', 'EMAIL'], 'Morning'),
  P('CT05', 'Halima Yusuf', 'Nestlé Nigeria Plc', 'Chinedu Okafor', ['EMAIL'], 'Any time'),
  P('CT06', 'Yetunde Afolabi', 'Fidelity Bank Plc', 'Adeola Odeku', ['EMAIL'], 'Evening', { stopped: 'Hard bounce: the mailbox does not exist' }),
  P('CT07', 'Emeka Okonkwo', 'Stanbic IBTC Bank Plc', 'Chinedu Okafor', ['EMAIL', 'SMS'], 'Morning'),
  P('CT08', 'Aisha Bello', 'United Bank for Africa Plc', 'Adeola Odeku', ['EMAIL', 'SMS', 'WHATSAPP'], 'Morning'),
];
export const contactOf = (org) => PEOPLE2.find((c) => c.org === org) ?? PEOPLE2[0];
export const PREF_TIME = { Morning: '09:00', Afternoon: '13:00', Evening: '17:00', 'Any time': '09:00' };
export const addressFor = (c, ch) => (ch === 'EMAIL' ? c.email : ch === 'SMS' || ch === 'WHATSAPP' ? c.phone : ch === 'INAPP' ? c.dealer : c.address);

/* ---------- deals an adhoc message can be about, by product ---------- */
const D = (ref, product, org, amount) => ({ ref, product, org, amount });
export const DEALS2 = [
  D('MMP2026/0000087', 'MMP', 'Zenith Bank Plc', 'NGN 500,000,000.00'),
  D('MMP2026/0000091', 'MMP', 'Access Bank Plc', 'NGN 1,250,000,000.00'),
  D('MMP2026/0000079', 'MMP', 'Dangote Cement Plc', 'NGN 2,000,000,000.00'),
  D('FXS2026/0000123', 'FXS', 'Zenith Bank Plc', 'USD 2,000,000.00'),
  D('FXS2026/0000219', 'FXS', 'Fidelity Bank Plc', 'USD 750,000.00'),
  D('BND2026/0000045', 'BND', 'Access Bank Plc', 'NGN 1,000,000,000.00'),
  D('PMN2026/0000018', 'PMN', 'Nestlé Nigeria Plc', 'NGN 3,000,000,000.00'),
  D('RP2026/0005736', 'RP', 'Stanbic IBTC Bank Plc', 'NGN 850,000,000.00'),
  D('ZCB2026/0000210', 'ZCB', 'Lafarge Africa Plc', 'NGN 1,000,000,000.00'),
  D('LND2026/0000098', 'LND', 'Dangote Cement Plc', 'NGN 4,000,000,000.00'),
  D('SET2026/0001184', 'SET', 'United Bank for Africa Plc', 'NGN 530,547,945.21'),
];
export const dealsFor = (product) => DEALS2.filter((d) => d.product === product);
export const dealOf = (ref) => DEALS2.find((d) => d.ref === ref) ?? null;
// the values a template is filled with for a deal
export function dealData(trigger, deal) {
  const d = { ...sampleData(trigger) };
  if (!deal) return d;
  const c = contactOf(deal.org);
  const put = (k, v) => k in d && (d[k] = v);
  put('counterparty.name', deal.org);
  put('contact.firstName', c.name.split(' ')[0]);
  put('dealer.name', c.dealer);
  put('deal.reference', deal.ref);
  put('deal.amount', deal.amount);
  return d;
}
const unmark = (h) => h.replace(/<mark[^>]*>|<\/mark>/g, '');
// a template's wording for one method, filled for a deal: { subject, body }
export function wordingFor(template, ch, deal) {
  const v = template?.variants?.[ch];
  if (!v) return null;
  const d = dealData(template.trigger, deal);
  return { subject: fillText(v.subject ?? v.title ?? '', d), body: unmark(fillHtml(v.body ?? '', d)), dispatch: v.delivery };
}

/* ---------- the log ---------- */
const day = (today, n, hm) => `${addDays(today, n)}T${hm}:00`;
const M = (id, nid, ref, type, method, org, status, at, extra = {}) => ({ id, nid, ref, type, method, org, who: contactOf(org).name, to: addressFor(contactOf(org), method), subject: null, body: null, adhoc: false, status, sentAt: at, sentBy: 'Egora', tries: 1, history: [], attachments: null, ...extra });
export const logSeed = (today) => [
  M('MSG-1001', 'NTF-501', 'SET2026/0001184', 'STLADVICE', 'EMAIL', 'United Bank for Africa Plc', 'Delivered', day(today, 0, '09:12')),
  M('MSG-1002', 'NTF-501', 'SET2026/0001184', 'STLADVICE', 'SMS', 'United Bank for Africa Plc', 'Failed', day(today, 0, '09:12'), { tries: 4, reason: 'Number not reachable' }),
  M('MSG-1003', 'NTF-501', 'SET2026/0001184', 'STLADVICE', 'PRINT', 'United Bank for Africa Plc', 'Printed', day(today, 0, '09:14'), { dispatch: 'DISPATCH' }),
  M('MSG-1004', 'NTF-502', 'FXS2026/0000219', 'FXVALREM', 'EMAIL', 'Fidelity Bank Plc', 'Failed', day(today, 0, '08:31'), { tries: 1, reason: 'Bounced: the mailbox does not exist' }),
  M('MSG-1005', 'NTF-503', 'MMP2026/0000091', 'DEALCONF', 'EMAIL', 'Access Bank Plc', 'Delivered', day(today, 0, '08:05')),
  M('MSG-1006', 'NTF-504', 'MMP2026/0000087', 'MMROLLREQ', 'EMAIL', 'Zenith Bank Plc', 'Delivered', day(today, -1, '16:20')),
  M('MSG-1007', 'NTF-505', 'BND2026/0000045', 'BNDCOUPON', 'EMAIL', 'Access Bank Plc', 'Waiting', day(today, 0, '10:02'), { tries: 0 }),
  M('MSG-1008', 'NTF-506', 'MMP2026/0000079', 'WHTNOTICE', 'PRINT', 'Dangote Cement Plc', 'Printed', day(today, -2, '11:40'), { dispatch: 'HAND' }),
  M('MSG-1009', 'NTF-507', 'femi.adewale', null, 'EMAIL', 'Meristem Securities', 'Delivered', day(today, -3, '07:58'), { who: 'Femi Adewale', to: 'femi.adewale@meristem.com.ng', label: 'Password reset', subject: 'Reset your Egora password', body: '<p>Hello Femi,</p><p>Use the link below to set a new password. It works for 30 minutes.</p>' }),
  M('MSG-1010', 'NTF-508', 'MMP2026/0000087', 'DEALCONF', 'EMAIL', 'Zenith Bank Plc', 'Delivered', day(today, -1, '14:32'), { adhoc: true, sentBy: 'Femi Adewale' }),
];
export const stateOfMany = (ms) => (ms.every((m) => m.status === 'Failed') ? 'Failed' : ms.some((m) => m.status === 'Failed') ? 'Partly failed' : ms.some((m) => m.status === 'Waiting') ? 'Waiting' : 'Delivered');
export const STATE_TONE = { Delivered: 'green', Printed: 'green', Sent: 'green', Acknowledged: 'green', Waiting: 'amber', 'Partly failed': 'amber', Scheduled: 'amber', Pending: 'amber', Failed: 'red', Overdue: 'red', Escalated: 'red', Declined: 'red', Draft: 'slate', Closed: 'slate', Cancelled: 'slate', Inactive: 'slate', Active: 'green', 'Waiting for approval': 'amber' };
// one row per notification, its messages inside
export function grouped(log) {
  const by = new Map();
  log.forEach((m) => by.set(m.nid, [...(by.get(m.nid) ?? []), m]));
  return [...by.values()].map((ms) => ({ id: ms[0].nid, ms, first: ms[0], at: ms.map((m) => m.sentAt).sort().at(-1), state: stateOfMany(ms) })).sort((a, b) => b.at.localeCompare(a.at));
}
// the failure class, worked out from the reason
export function failureClass(m) {
  const r = (m.reason ?? '').toLowerCase();
  if (/cancel/.test(r)) return { label: 'Cancelled', tone: 'slate' };
  if (/opted|not approved|unsubscrib/.test(r)) return { label: 'Permanent — policy', tone: 'amber' };
  if (/bounce|invalid|not exist|suppress/.test(r)) return { label: 'Permanent — address', tone: 'red' };
  if (/temporar|retrying|mailbox full|not reachable|timeout/.test(r) && m.tries < 4) return { label: 'Transient — retrying', tone: 'amber' };
  return { label: 'Provider — retries exhausted', tone: 'red' };
}
export const RETRY_TEXT = { EMAIL: 'After 1, 5 and 30 minutes', SMS: 'After 1, 2 and 10 minutes', WHATSAPP: 'After 1, 10 and 60 minutes', INAPP: 'Not needed', PRINT: 'Print again by hand' };
const okStatus = (method) => (method === 'PRINT' ? 'Printed' : 'Delivered');

// resend one message: optionally to another address; a reason only when it is asked for
export function resendMessage(state, id, { to, reason } = {}) {
  const s = clone(state);
  const m = s.log.find((x) => x.id === id);
  if (!m) return refuse(state, 'Message not found.');
  const other = to?.trim() && to.trim() !== m.to ? to.trim() : undefined;
  m.history.push({ at: nowIso(), by: s.user, action: 'Resent', to: other, reason: reason || undefined });
  m.tries += 1;
  m.status = okStatus(m.method);
  if (other) m.to = other;
  note(s, 'Resent a message', `${m.ref} by ${CHANNELS[m.method].label}`);
  return { state: s, result: { ok: true } };
}
export function bulkResend(state) {
  const s = clone(state);
  const ids = s.log.filter((m) => m.status === 'Failed').map((m) => m.id);
  if (!ids.length) return refuse(state, 'Nothing has failed.');
  if (s.approvals.some((a) => a.kind === 'BULK_RESEND' && a.status === 'PENDING')) return refuse(state, 'A bulk resend is already waiting for approval.');
  const id = seq(s, 'NTF-RESEND');
  s.approvals.unshift({ id, kind: 'BULK_RESEND', subjectId: 'bulk', ids, summary: `Resend ${ids.length} failed message${ids.length > 1 ? 's' : ''}`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Supervisor' });
  return { state: s, result: { ok: true, id } };
}
// an adhoc message goes straight away
export function sendAdhoc(state, spec) {
  const s = clone(state);
  const id = seq(s, 'MSG');
  s.log.unshift({ id, nid: seq(s, 'NTF'), adhoc: true, sentAt: nowIso(), sentBy: s.user, tries: 1, history: [], status: okStatus(spec.method), ...clone(spec) });
  note(s, 'Sent an adhoc message', `${spec.ref} by ${CHANNELS[spec.method].label}`);
  return { state: s, result: { ok: true, id } };
}

/* ---------- acknowledgements ---------- */
const hoursFrom = (iso, h) => new Date(new Date(iso).getTime() + h * 36e5).toISOString();
const A = (id, ref, org, notice, channels, sentAt, hours, status, extra = {}) => ({ id, ref, org, who: contactOf(org).name, notice, channels, sentAt, dueAt: hoursFrom(sentAt, hours), status, ...extra });
export const acksSeed = (today) => [
  A('ACK-201', 'MMP2026/0000087', 'Zenith Bank Plc', 'Rollover instruction request', ['EMAIL', 'WHATSAPP'], day(today, 0, '08:10'), 48, 'Pending'),
  A('ACK-202', 'LND2026/0000098', 'Dangote Cement Plc', 'Loan repayment due', ['EMAIL', 'SMS'], day(today, -3, '09:00'), 48, 'Escalated', { escalatedTo: 'Chinedu Okafor (dealer)' }),
  A('ACK-203', 'SET2026/0001184', 'United Bank for Africa Plc', 'Settlement advice (debit / credit)', ['EMAIL', 'SMS'], day(today, -1, '09:30'), 24, 'Acknowledged', { confirmedAt: day(today, -1, '10:05'), via: 'Email link' }),
  A('ACK-204', 'PMN2026/0000018', 'Nestlé Nigeria Plc', 'Promissory note final maturity notice', ['EMAIL'], day(today, -4, '09:00'), 24, 'Acknowledged', { confirmedAt: day(today, -4, '15:20'), via: 'Phone, recorded by Pamela Ogochukwu' }),
];
export const isOverdue = (a) => ['Escalated', 'Overdue'].includes(a.status);
export function ackAction(state, id, kind, text) {
  const s = clone(state);
  const a = s.acks.find((x) => x.id === id);
  if (!a) return refuse(state, 'Acknowledgement not found.');
  if (['record', 'outcome'].includes(kind) && !text?.trim()) return refuse(state, 'Say what happened.');
  if (kind === 'confirm') Object.assign(a, { status: 'Acknowledged', confirmedAt: nowIso(), via: 'Email link' });
  if (kind === 'record') Object.assign(a, { status: 'Acknowledged', confirmedAt: nowIso(), via: `${text.trim()} (recorded by ${s.user})` });
  if (kind === 'outcome') Object.assign(a, { status: 'Closed', outcome: text.trim(), closedBy: s.user });
  if (kind === 'timeout') {
    const c = contactOf(a.org);
    Object.assign(a, { status: 'Escalated', escalatedTo: `${c.dealer} (dealer)` });
    s.inapp.unshift({ id: seq(s, 'INA'), title: `Acknowledgement overdue — ${a.ref}`, body: `${a.org} has not confirmed “${a.notice}”. ${c.dealer} has been told here and by email.`, at: nowIso(), read: false });
  }
  note(s, 'Acknowledgement', `${a.ref}: ${a.status}`);
  return { state: s, result: { ok: true } };
}
export function emailCounterparty(state, id, { to, subject, body }) {
  const s = clone(state);
  const a = s.acks.find((x) => x.id === id);
  if (!to?.trim() || !subject?.trim() || !body?.trim()) return refuse(state, 'Enter who it goes to, the subject and the message.');
  s.log.unshift({ id: seq(s, 'MSG'), nid: seq(s, 'NTF'), ref: a.ref, type: null, label: 'Acknowledgement follow-up', method: 'EMAIL', org: a.org, who: a.who, to: to.trim(), subject: subject.trim(), body: `<p>${body.trim().replace(/</g, '&lt;').split('\n').join('<br>')}</p>`, adhoc: false, status: 'Delivered', sentAt: nowIso(), sentBy: s.user, tries: 1, history: [], attachments: [] });
  note(s, 'Emailed a counterparty', `${a.ref}: ${to.trim()}`);
  return { state: s, result: { ok: true } };
}

/* ---------- channels today ---------- */
export const CHANNELS_TODAY = [
  { channel: 'EMAIL', sent: 412, failed: 3, status: 'Working' },
  { channel: 'SMS', sent: 288, failed: 6, status: 'Slow' },
  { channel: 'WHATSAPP', sent: 97, failed: 1, status: 'Working' },
  { channel: 'INAPP', sent: 640, failed: 0, status: 'Working' },
  { channel: 'PRINT', sent: 18, failed: 0, status: 'Working' },
];
export const EVENT_FILTER = [
  { value: 'BOOKED', label: 'Deal booked', types: ['DEALCONF'] },
  { value: 'ROLLOVER', label: 'Rollover requested', types: ['MMROLLREQ'] },
  { value: 'POSTED', label: 'Settlement confirmed (debit / credit advice)', types: ['STLADVICE', 'FXSETADV'] },
  { value: 'TAX', label: 'Withholding tax notice', types: ['WHTNOTICE'] },
  { value: 'COUPON', label: 'Coupon paid', types: ['BNDCOUPON'] },
  { value: 'TASK', label: 'Task assigned', types: ['TASKASSIGN'] },
  { value: 'REMIND', label: 'Reminders', types: ['MMMATREM', 'FXVALREM', 'RPREPUR', 'LNDREPAY'] },
];

/* ---------- schedules and reminders ---------- */
export const MILESTONE_KINDS = ['Placement maturity', 'Promissory note maturity', 'Repo repurchase', 'FX value date', 'T-Bill maturity', 'Loan repayment', 'Bond coupon'];
export const OFFSETS = [60, 30, 14, 7, 3, 1, 0];
export const SEND_TIMES = ['08:00', '09:00', '10:00', '12:00'];
export const remRulesSeed = () => [
  { id: 'SCH-01', name: 'Placement maturity', kind: 'Placement maturity', daysBefore: [30, 14, 7], channels: ['WHATSAPP', 'EMAIL'], sendAt: '09:00', adjust: 'PREVIOUS', template: 'MMMATREM', on: true },
  { id: 'SCH-02', name: 'Promissory note maturity', kind: 'Promissory note maturity', daysBefore: [14, 7, 1], channels: ['EMAIL'], sendAt: '09:00', adjust: 'PREVIOUS', template: 'CPMATFINAL', on: true },
  { id: 'SCH-03', name: 'Repo repurchase', kind: 'Repo repurchase', daysBefore: [30, 14], channels: ['EMAIL'], sendAt: '09:00', adjust: 'PREVIOUS', template: 'RPREPUR', on: true },
];
const R = (id, ref, org, kind, date, amount) => ({ id, ref, org, kind, date, amount, open: true, was: null, sent: [], log: [] });
// business days come from Configuration › Calendars (Nigeria)
export const isBusiness = (d) => (calOf(calStore.get(), 'NG') ? isOpen(calStore.get(), 'NG', d) : ![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay()));
export function sendDay(date, offset, adjust = 'PREVIOUS') {
  const raw = addDays(date, -offset);
  let d = raw;
  for (let i = 0; i < 15 && !isBusiness(d); i += 1) d = addDays(d, adjust === 'NEXT' ? 1 : -1);
  return { due: d, raw, moved: d !== raw };
}
const ruleFor = (s, deal) => s.remRules.find((r) => r.kind === deal.kind && r.on);
export function remDealsSeed(today, rules) {
  const deals = [
    R('RD-1', 'MMP2026/0000102', 'Lafarge Africa Plc', 'Placement maturity', addDays(today, 34), 'NGN 1,500,000,000.00'),
    R('RD-2', 'MMP2026/0000110', 'Dangote Cement Plc', 'Placement maturity', addDays(today, 53), 'NGN 2,000,000,000.00'),
    R('RD-3', 'PMN2026/0000018', 'Nestlé Nigeria Plc', 'Promissory note maturity', addDays(today, 7), 'NGN 3,000,000,000.00'),
    R('RD-4', 'MMP2026/0000087', 'Zenith Bank Plc', 'Placement maturity', addDays(today, 30), 'NGN 500,000,000.00'),
    R('RD-5', 'RP2026/0005736', 'Stanbic IBTC Bank Plc', 'Repo repurchase', addDays(today, 14), 'NGN 850,000,000.00'),
  ];
  // what had already gone before today
  deals.forEach((d) => {
    const r = rules.find((x) => x.kind === d.kind);
    d.sent = r.daysBefore.map((n) => ({ n, ...sendDay(d.date, n, r.adjust) })).filter((x) => x.due < today).map((x) => ({ ...x, channels: r.channels }));
  });
  return deals;
}
// every reminder of a deal: what went out, and what is still to go, worked out from its schedule
export function remindersFor(s, deal, date = deal.date) {
  const rule = ruleFor(s, deal);
  const c = contactOf(deal.org);
  const chans = (list) => {
    const want = (list ?? []).filter((x) => c.channels.includes(x));
    return want.length ? want : list ?? [];
  };
  const at = PREF_TIME[c.time] && c.time !== 'Any time' ? PREF_TIME[c.time] : rule?.sendAt ?? '09:00';
  const sent = deal.sent.map((x) => ({ ...x, state: 'Sent', channels: chans(x.channels) }));
  const left = rule
    ? rule.daysBefore
        .filter((n) => !sent.some((x) => x.n === n))
        .map((n) => ({ n, ...sendDay(date, n, rule.adjust) }))
        .filter((x) => x.due >= s.today)
        .map((x) => ({ ...x, state: deal.open ? (x.due === s.today ? 'Due today' : 'Scheduled') : 'Cancelled', channels: chans(rule.channels) }))
    : [];
  return [...sent, ...left].sort((a, b) => b.n - a.n).map((x) => ({ ...x, key: `${deal.id}:${x.n}`, deal, at, contact: c }));
}
export const allReminders = (s) => s.remDeals.flatMap((d) => remindersFor(s, d)).sort((a, b) => a.due.localeCompare(b.due));
export function changeDealDate(state, id, date) {
  const s = clone(state);
  const d = s.remDeals.find((x) => x.id === id);
  if (!d || !d.open) return refuse(state, 'This deal is closed.');
  if (!date || date === d.date) return refuse(state, 'Pick a different date.');
  d.log.unshift({ at: nowIso(), by: s.user, text: `Date changed from ${d.date} to ${date}` });
  d.was = d.date;
  d.date = date;
  note(s, 'Changed a milestone date', d.ref);
  return { state: s, result: { ok: true } };
}
export function closeDeal(state, id, reason) {
  const s = clone(state);
  const d = s.remDeals.find((x) => x.id === id);
  if (!d || !d.open) return refuse(state, 'This deal is closed.');
  d.open = false;
  d.log.unshift({ at: nowIso(), by: s.user, text: `Closed${reason?.trim() ? `: ${reason.trim()}` : ''}; unsent reminders cancelled` });
  note(s, 'Closed a deal’s reminders', d.ref);
  return { state: s, result: { ok: true } };
}
export function submitSchedule(state, spec) {
  const s = clone(state);
  if (spec.id && s.remRules.find((r) => r.id === spec.id)?.waiting) return refuse(state, 'A change to this schedule is already waiting for approval.');
  if (!spec.kind || !spec.daysBefore?.length || !spec.channels?.length) return refuse(state, 'Add the milestone, at least one offset, at least one channel.');
  if (!spec.id && (s.remRules.some((r) => r.kind === spec.kind) || s.approvals.some((a) => a.kind === 'SCHEDULE' && a.status === 'PENDING' && a.spec?.kind === spec.kind))) return refuse(state, `${spec.kind} already has a schedule. Edit it instead.`);
  const id = seq(s, spec.id ? 'NTF-REM' : 'NTF-SCHED');
  s.approvals.unshift({ id, kind: 'SCHEDULE', subjectId: spec.id ?? 'new', spec: clone(spec), summary: `${spec.id ? 'Edit' : 'New'} schedule: ${spec.kind}`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Second person' });
  if (spec.id) s.remRules.find((r) => r.id === spec.id).waiting = id;
  note(s, 'Submitted a schedule', spec.kind);
  return { state: s, result: { ok: true, id } };
}

/* ---------- non-product templates ---------- */
export const NP_TYPES = ['Password reset', 'New user', 'User locked', 'Password about to expire', 'End of day finished', 'Rates uploaded'];
const F = (key, label, sample) => ({ key, label, sample, kind: 'text' });
export const NP_FIELDS = [F('user.name', 'User name', 'Pamela Ogochukwu'), F('user.login', 'Login ID', 'pamela.o'), F('reset.link', 'Reset link', 'egora.ng/reset/8F2K'), F('days.left', 'Days left', '5'), F('branch.name', 'Branch name', 'Head Office'), F('today', 'Today’s date', '30 Nov 2026')];
export const npData = () => Object.fromEntries(NP_FIELDS.map((f) => [f.key, f.sample]));
const NP = (id, templateType, method, description, subject, body, effective, status = 'ACTIVE') => ({ id, templateType, method, description, subject, body, effective, status, pending: null });
export const nonProductSeed = (today) => [
  NP('NP-01', 'Password reset', 'EMAIL', 'Sent when a user asks for a new password', 'Reset your Egora password', '<p>Hello {{user.name}},</p><p>Use this link to set a new password: {{reset.link}}. It works for 30 minutes.</p>', addDays(today, -90)),
  NP('NP-02', 'New user', 'EMAIL', 'Sent when an account is created', 'Your Egora account is ready', '<p>Hello {{user.name}},</p><p>Your login ID is {{user.login}}. Set your password here: {{reset.link}}.</p>', addDays(today, -90)),
  NP('NP-03', 'Password about to expire', 'INAPP', 'Reminder before a password expires', 'Your password expires in {{days.left}} days', '<p>Change it from My profile.</p>', addDays(today, -60)),
  NP('NP-04', 'User locked', 'SMS', 'Sent when an account is locked', '', '<p>Egora: your account {{user.login}} is locked. Call IT Support.</p>', addDays(today, -30), 'INACTIVE'),
];
export function submitNonProduct(state, spec, change = 'EDIT') {
  const s = clone(state);
  const old = spec.id ? s.nonProduct.find((x) => x.id === spec.id) : null;
  if (old?.pending) return refuse(state, 'A change to this template is already waiting for approval.');
  if (!old && s.nonProduct.some((x) => x.templateType === spec.templateType && x.method === spec.method)) return refuse(state, `${spec.templateType} already has a ${CHANNELS[spec.method].label} template.`);
  const id = seq(s, 'NTF');
  let rec = old;
  if (!rec) {
    rec = { ...clone(spec), id: seq(s, 'NP'), isNew: true };
    s.nonProduct.unshift(rec);
  }
  rec.pending = { id, change: old ? change : 'NEW', patch: clone(spec), by: s.user };
  s.approvals.unshift({ id, kind: 'NONPRODUCT', subjectId: rec.id, summary: `${old ? (change === 'STATUS' ? (spec.status === 'ACTIVE' ? 'Activate' : 'Deactivate') : 'Edit') : 'New'} non-product template: ${rec.templateType} by ${CHANNELS[rec.method].label}`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Second person' });
  note(s, 'Submitted a non-product template', rec.templateType);
  return { state: s, result: { ok: true, id } };
}

/* ---------- templates: one per type, a wording per method; the tick is the method's Active switch ---------- */
// product → the event or milestone whose fields a new template for it can use
const TRIGGER_FOR = { MMP: 'mm.maturity', FXS: 'fx.value-date', BND: 'bond.coupon', PMN: 'cp.maturity', RP: 'repo.repurchase', ZCB: 'tbill.maturity', SET: 'settlement.completed', LIM: 'limit.breached', ACR: 'accrual.run-incomplete', MSG: 'message.nack', WRK: 'task.assigned', SEC: 'signin.new-device', SVC: 'service.maintenance', MKT: 'campaign.send' };
export const triggerForProduct = (product) => TRIGGER_FOR[product] ?? 'deal.booked';
export const fieldsOfTemplate = (trigger) => dataModel(trigger).fields;
export const METHOD_CHANGE = { ADDED: 'Added', CHANGED: 'Changed', OFF: 'Turned off', ON: 'Turned on' };
export function templateChanges(old, next) {
  return Object.keys(CHANNELS)
    .map((ch) => {
      const was = old?.variants?.[ch];
      const wasOn = Boolean(was) && old.on?.[ch] !== false;
      const v = next.variants[ch];
      const on = Boolean(next.on[ch]);
      if (!was) return on ? { ch, change: 'ADDED' } : null;
      if (wasOn && !on) return { ch, change: 'OFF' };
      if (!wasOn && on) return { ch, change: 'ON' };
      return on && JSON.stringify(was) !== JSON.stringify(v) ? { ch, change: 'CHANGED' } : null;
    })
    .filter(Boolean);
}
export function submitTemplateChange(state, { code, name, trigger, category, variants, on, effective }) {
  const s = clone(state);
  let t = s.templates.find((x) => x.code === code);
  if (t?.pending) return refuse(state, 'A change to this template is already waiting for approval.');
  const changes = templateChanges(t, { variants, on });
  if (!changes.length && t?.effective === effective) return refuse(state, 'Nothing has changed yet.');
  const id = seq(s, 'NTF');
  if (!t) {
    t = { key: code.toLowerCase(), code, name, category, trigger, owner: s.user, state: 'ACTIVE', version: 1, languages: ['English'], variants: {}, on: {}, usedBy: 0, sends30: 0, isNew: true };
    s.templates.unshift(t);
  }
  t.pending = { id, variants: clone(variants), on: clone(on), effective, changes, by: s.user, at: nowIso() };
  s.approvals.unshift({ id, kind: 'TEMPLATE', subjectId: t.key, summary: `${t.name}: ${changes.map((c) => `${CHANNELS[c.ch].label} ${METHOD_CHANGE[c.change].toLowerCase()}`).join(', ') || 'effective date'}`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Second person' });
  note(s, 'Submitted a template', `${t.name} (${code})`);
  return { state: s, result: { ok: true, key: t.key, id } };
}

/* ---------- campaigns: email only, own queue, approved by Compliance and the Head of Treasury ---------- */
export const AUDIENCES2 = ['Money market counterparties', 'FX counterparties', 'All counterparties'];
export const OBJECTIVES = ['Bids submitted', 'Deals booked', 'Portal sign-ups', 'Link clicked'];
export const SEGMENTS = {
  segment: { label: 'Segment', options: ['Corporate', 'Bank', 'Asset manager', 'Individual'] },
  sector: { label: 'Sector', options: ['Manufacturing', 'Banking', 'Oil and gas', 'Agriculture', 'Consumer goods'] },
  branch: { label: 'Branch', options: ['Head Office', 'Abuja', 'Port Harcourt', 'Kano'] },
  product: { label: 'Product', options: ['Money Market', 'FX', 'Bonds', 'T-Bills'] },
};
const FIRST = ['Ngozi', 'Tunde', 'Ifeoma', 'Bola', 'Chika', 'Musa', 'Yetunde', 'Emeka', 'Aisha', 'Kemi', 'Femi', 'Olumide', 'Halima', 'Segun', 'Grace', 'Adeola'];
const LAST = ['Eze', 'Bakare', 'Nwosu', 'Adeyemi', 'Obi', 'Danjuma', 'Afolabi', 'Okonkwo', 'Bello', 'Adebayo', 'Ogunleye', 'Shittu', 'Yusuf', 'Alabi', 'Okoro'];
// 248 contacts (40 from uploaded lists); 7 unsubscribed and 3 on hold are left out
export const CAMPAIGN_CONTACTS = Array.from({ length: 248 }, (_, i) => ({
  id: `CC-${i + 1}`,
  name: `${FIRST[(i * 7) % FIRST.length]} ${LAST[(i * 11 + Math.floor(i / 15)) % LAST.length]}`,
  email: `${FIRST[(i * 7) % FIRST.length].toLowerCase()}.${LAST[(i * 11 + Math.floor(i / 15)) % LAST.length].toLowerCase()}${i}@counterparty${(i % 40) + 1}.com`,
  segment: SEGMENTS.segment.options[i % 4],
  sector: SEGMENTS.sector.options[(i * 3) % 5],
  branch: SEGMENTS.branch.options[Math.floor(i / 3) % 4],
  product: SEGMENTS.product.options[(i * 5 + Math.floor(i / 4)) % 4],
  uploaded: i >= 208,
  out: [11, 43, 77, 102, 151, 190, 230].includes(i) ? 'Unsubscribed' : [29, 88, 170].includes(i) ? 'On hold' : null,
}));
export function audienceOf(c) {
  return CAMPAIGN_CONTACTS.filter((x) => !x.out && (c.usesUploadedList || !x.uploaded) && (c.audience === 'All counterparties' || (c.audience === 'FX counterparties' ? ['FX', 'Bonds'] : ['Money Market', 'T-Bills']).includes(x.product)) && Object.keys(SEGMENTS).every((k) => !c.segments?.[k]?.length || c.segments[k].includes(x[k])));
}
export function reachOf(c) {
  const all = audienceOf(c).length;
  const control = Math.round((all * (c.controlPct ?? 0)) / 100);
  return { all, control, sent: all - control, hours: Math.max(1, Math.ceil((all - control) / (c.perHour || 150))) };
}
export const readiness = (c) => [
  { key: 'test', label: 'A test was sent to the seed list and viewed', ok: Boolean(c.testSent) },
  { key: 'design', label: 'Design checks pass (readable colours, alt text, links work)', ok: true },
  { key: 'unsub', label: 'Unsubscribe block is in every message', ok: true },
  { key: 'attest', label: 'Uploaded list attested (if used)', ok: !c.usesUploadedList || Boolean(c.attested) },
  { key: 'reach', label: 'The audience has contacts we can reach', ok: audienceOf(c).length > 0 },
];
const CMP = (id, name, kind, objective, extra) => ({ id, name, kind, objective, audience: 'All counterparties', segments: {}, usesUploadedList: false, attested: false, subject: name, subjectB: '', testPct: 20, body: '', button: 'Talk to your dealer', when: '', perHour: 150, batch: 50, controlPct: 5, testSent: false, status: 'Draft', approvals: null, results: null, by: 'Tolu Bankole', ...extra });
export const cmpsSeed = (today) => [
  CMP('CMP-301', 'Q1 T-Bill auction calendar', 'Promotional', 'Bids submitted', { audience: 'Money market counterparties', subject: 'Next T-Bill auction dates', subjectB: 'Bid in the Q1 auctions', body: '<p>Dear client,</p><p>The Q1 T-Bill auction calendar is out. Send your bid through your Meristem dealer.</p>', when: `${addDays(today, 3)}T09:00`, testSent: true, status: 'Scheduled', approvals: { compliance: 'Grace Williams', head: 'Femi Adewale' } }),
  CMP('CMP-302', 'Placement rates for month end', 'Promotional', 'Deals booked', { audience: 'Money market counterparties', usesUploadedList: true, subject: 'Month-end placement rates', body: '<p>Dear client,</p><p>See our month-end placement rates and book before noon.</p>', button: 'See the rates', when: `${addDays(today, 6)}T10:00` }),
  CMP('CMP-303', 'New settlement cut-off times', 'Service', 'Link clicked', { subject: 'Our settlement cut-off times change', body: '<p>Dear client,</p><p>From 1 December RTGS closes at 14:00 and USD at 12:00.</p>', button: 'Read the notice', when: `${addDays(today, -9)}T10:00`, testSent: true, status: 'Sent', approvals: { compliance: 'Grace Williams', head: 'Femi Adewale' } }),
].map((c) => (c.status === 'Sent' ? { ...c, results: resultsOf(c) } : c));
// each recipient's result, the same every time
export function recipientState(c, i) {
  const k = (i * 37 + c.id.length * 13 + i * i) % 100;
  return k < 2 ? 'Bounced' : k < 3 ? 'Unsubscribed' : k < 12 ? 'Converted' : k < 30 ? 'Clicked' : k < 62 ? 'Opened' : 'Delivered';
}
export function recipientsOf(c) {
  const all = audienceOf(c);
  const control = reachOf(c).control;
  return all.slice(0, all.length - control).map((x, i) => ({ ...x, state: c.status === 'Sent' ? recipientState(c, i) : 'Scheduled' }));
}
function resultsOf(c) {
  const list = recipientsOf({ ...c, status: 'Sent' });
  const n = (...st) => list.filter((x) => st.includes(x.state)).length;
  return { sent: list.length, opened: n('Opened', 'Clicked', 'Converted'), clicked: n('Clicked', 'Converted'), converted: n('Converted'), unsubscribed: n('Unsubscribed'), bounced: n('Bounced'), controlRate: 2.4 };
}
export const upliftOf = (c) => (c.results && c.controlPct ? { rate: Math.round((c.results.converted / c.results.sent) * 1000) / 10, control: c.results.controlRate } : null);
export function saveCampaign(state, spec) {
  const s = clone(state);
  const old = spec.id ? s.cmps.find((c) => c.id === spec.id) : null;
  if (old && !['Draft', 'Declined'].includes(old.status)) return refuse(state, 'Only a draft or declined campaign can be changed.');
  if (old) {
    const same = ['subject', 'subjectB', 'body', 'button'].every((k) => old[k] === spec[k]);
    Object.assign(old, clone(spec), { testSent: same && old.testSent, status: 'Draft' });
    return { state: s, result: { ok: true, id: old.id } };
  }
  const id = seq(s, 'CMP');
  s.cmps.unshift({ ...CMP(id, spec.name, spec.kind, spec.objective, clone(spec)), id, by: s.user });
  note(s, 'Saved a campaign draft', spec.name);
  return { state: s, result: { ok: true, id } };
}
export function campaignAction(state, id, kind) {
  const s = clone(state);
  const c = s.cmps.find((x) => x.id === id);
  if (!c) return refuse(state, 'Campaign not found.');
  if (kind === 'test') c.testSent = true;
  if (kind === 'submit') {
    const open = readiness(c).find((r) => !r.ok);
    if (open) return refuse(state, `${open.label}.`);
    c.status = 'Waiting for approval';
    const ref = seq(s, 'NTF-CMP');
    s.approvals.unshift({ id: ref, kind: 'CAMPAIGN', subjectId: id, summary: `Campaign: ${c.name}`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Compliance and Head of Treasury' });
  }
  if (kind === 'send') {
    c.status = 'Sent';
    c.results = resultsOf(c);
  }
  note(s, `Campaign ${kind}`, c.name);
  return { state: s, result: { ok: true } };
}

/* ---------- the user's in-app messages (top bar) ---------- */
export const inappSeed = (today) => [
  { id: 'INA-1', title: 'Task assigned: approve deal FXS2026/0000123', body: 'From Folorunso Isaac, in the BO Authorizer queue. Due today at 4:00 PM.', at: day(today, 0, '09:40'), read: false },
  { id: 'INA-2', title: 'Acknowledgement overdue — LND2026/0000098', body: 'Dangote Cement Plc has not confirmed “Loan repayment due”. The dealer has been told.', at: day(today, 0, '09:00'), read: false },
  { id: 'INA-3', title: 'Address stopped: yetunde.afolabi@fidelity.com', body: 'Emails to this address bounced. Correct it on the counterparty’s contact.', at: day(today, 0, '08:31'), read: false },
  { id: 'INA-4', title: 'Schedule approved: Placement maturity', body: 'Reminders go 30, 14 and 7 days before.', at: day(today, -2, '15:10'), read: true },
];
export function readInapp(state, id) {
  const s = clone(state);
  s.inapp.forEach((m) => (!id || m.id === id) && (m.read = true));
  return { state: s, result: { ok: true } };
}

/* ---------- what an approval does (called from decide() in state.js); true when handled ---------- */
export function applyFlow(s, a, approve, returned) {
  if (a.kind === 'BULK_RESEND') {
    if (approve)
      (a.ids ?? []).forEach((id) => {
        const m = s.log.find((x) => x.id === id);
        if (!m) return;
        m.status = okStatus(m.method);
        m.tries += 1;
        m.history.push({ at: nowIso(), by: a.requestedBy, action: 'Bulk resend', reason: `approved by ${s.user}` });
      });
    return true;
  }
  if (a.kind === 'CAMPAIGN') {
    const c = s.cmps.find((x) => x.id === a.subjectId);
    if (c) Object.assign(c, approve ? { status: 'Scheduled', approvals: { compliance: s.user, head: s.user } } : { status: returned ? 'Draft' : 'Declined' });
    return true;
  }
  if (a.kind === 'SCHEDULE') {
    const r = s.remRules.find((x) => x.id === a.subjectId);
    if (r) {
      if (approve) Object.assign(r, a.spec);
      delete r.waiting;
    } else if (approve) s.remRules.push({ ...a.spec, id: seq(s, 'SCH'), name: a.spec.kind, on: true });
    return true;
  }
  if (a.kind === 'NONPRODUCT') {
    const i = s.nonProduct.findIndex((x) => x.id === a.subjectId);
    if (i < 0) return true;
    const r = s.nonProduct[i];
    if (approve) Object.assign(r, r.pending?.patch ?? {}, { id: r.id, pending: null, isNew: false });
    else if (r.isNew) s.nonProduct.splice(i, 1);
    else r.pending = null;
    return true;
  }
  if (a.kind === 'TEMPLATE') {
    const i = s.templates.findIndex((x) => x.key === a.subjectId);
    const t = s.templates[i];
    if (!t?.pending) return false;
    if (approve) Object.assign(t, { variants: Object.fromEntries(Object.entries({ ...t.variants, ...t.pending.variants }).filter(([ch]) => t.variants[ch] || t.pending.on[ch])), on: t.pending.on, effective: t.pending.effective, previous: t.isNew ? undefined : { version: t.version, variants: t.variants }, version: t.isNew ? 1 : t.version + 1, isNew: false, pending: null, approvedBy: s.user, approvedAt: nowIso() });
    else if (t.isNew) s.templates.splice(i, 1);
    else t.pending = null;
    return true;
  }
  return false;
}
export const plain = (html) => htmlToText(unmark(html ?? ''));

export const flowSeed = (today) => {
  const remRules = remRulesSeed();
  return { log: logSeed(today), acks: acksSeed(today), remRules, remDeals: remDealsSeed(today, remRules), nonProduct: nonProductSeed(today), cmps: cmpsSeed(today), inapp: inappSeed(today), seq: 600 };
};
// templates as the flow keeps them: every method it has is on; no drafts — one waits for approval
export function flowTemplates(templates) {
  return templates.map((t) => {
    const on = Object.fromEntries(Object.keys(t.variants).map((ch) => [ch, true]));
    if (t.key === 'mm.maturity-reminder') on.SMS = false;
    const base = { ...t, on, state: 'ACTIVE', pending: null, effective: t.effective ?? '2026-11-02' };
    if (t.state === 'SUBMITTED') base.pending = { id: 'NA-01', variants: clone(t.variants), on, effective: base.effective, changes: [{ ch: 'EMAIL', change: 'CHANGED' }], by: t.submittedBy ?? 'Femi Adewale', at: nowIso() };
    return base;
  });
}
