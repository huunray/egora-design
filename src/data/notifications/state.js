/*
 * Notifications — state and actions. Every action takes the state and returns { state, result } (or { result: { error } }
 * and the state unchanged). Approvals are four-eyes: whoever asked cannot approve (Home › My Work).
 */
import { createType, changeType, decideType, typesSeed } from './types.js';
export { createType, changeType };
import { CAMPAIGN_KINDS, CATEGORIES, MANDATORY, PEOPLE } from './config.js';
import { addDays, hash, reminderDates, rollUp, runChecks, checksSummary } from './engine.js';
import * as SEED from './seed.js';
import { applyFlow, flowSeed, flowTemplates } from './flow.js';
export * from './flow.js';

const clone = (x) => structuredClone(x);
const nowIso = () => new Date().toISOString();
const refuse = (state, error) => ({ state, result: { error } });
const log = (s, action, detail) => s.activity.unshift({ id: `NL-${s.activity.length + 1}`, at: nowIso(), by: s.user, action, detail });

/* ---------- reminders of a milestone instance, worked out from its schedule (§A8.4) ---------- */
export function remindersOf(s, mi) {
  const sch = s.schedules.find((x) => x.id === mi.scheduleId);
  if (!sch) return [];
  return reminderDates(mi.date, sch, s.holidays).map((r) => {
    const key = `${mi.id}:${r.offset}`;
    const done = mi.sent?.[key];
    let state = 'SCHEDULED';
    let note = '';
    if (done) ({ state, note } = done);
    else if (mi.state === 'STOPPED') {
      state = 'CANCELLED';
      note = `Stopped: ${mi.stoppedBy}`;
    } else if (r.due < s.today) {
      state = r.offset > 0 && !mi.unpaid ? 'SKIPPED' : 'SENT';
      note = state === 'SKIPPED' ? 'Condition re-checked: no longer applies' : 'Sent at the scheduled time';
    } else if (r.due === s.today) {
      state = 'SENT';
      note = 'Sent this morning';
    }
    return { ...r, key, state, note, adjusted: r.due !== r.raw };
  });
}

/* ---------- seed ---------- */
export function seedState({ today, user = PEOPLE.OPS } = {}) {
  const now = new Date();
  const s = {
    user,
    today,
    holidays: [addDays(today, 7 - new Date(`${today}T00:00:00Z`).getUTCDay() + 1 + 28)], // a public holiday a month out
    brand: SEED.brandKitSeed(today),
    brandDraft: null,
    templates: flowTemplates(SEED.templatesSeed(today)),
    ...flowSeed(today),
    types: typesSeed(today),
    rules: SEED.rulesSeed(),
    schedules: SEED.schedulesSeed(),
    milestones: SEED.milestonesSeed(today),
    contacts: SEED.contactsSeed(),
    suppressions: SEED.suppressionsSeed(now),
    audiences: SEED.audiencesSeed(today),
    campaigns: SEED.campaignsSeed(today, now),
    providers: SEED.providersSeed(now),
    settings: SEED.settingsSeed(),
    notifications: SEED.notificationsSeed(today, now),
    approvals: SEED.approvalsSeed(now).filter((a) => a.id === 'NA-01'),
    inbox: {},
    activity: [],
  };
  const ack = s.notifications.find((n) => n.templateKey === 'mm.rollover-instruction' && n.subject === 'MMP2026/0000091');
  const a4 = s.approvals.find((a) => a.id === 'NA-04');
  if (ack && a4) a4.subjectId = ack.id;
  // the signed-in user's notification centre: read flags for in-app items
  s.notifications.filter((n) => n.recipient.kind === 'Staff').forEach((n) => {
    const m = n.messages.find((x) => x.channel === 'INAPP');
    if (m) s.inbox[n.id] = { read: m.state === 'READ' };
  });
  return s;
}

/* ---------- reading helpers ---------- */
export const stateOf = (s, n) => rollUp({ ...n, now: nowIso() });
export const templateByKey = (s, key) => s.templates.find((t) => t.key === key) ?? null;
export const checksFor = (s, t) => runChecks(t, s.brand);
export const matcher = (criteria = {}) => (c) => (criteria.ids ? criteria.ids.includes(c.id) : (!criteria.all || criteria.all.every((t) => c.tags.includes(t))) && (!criteria.any || criteria.any.some((t) => c.tags.includes(t))) && !(criteria.none ?? []).some((t) => c.tags.includes(t)));

/* ---------- templates (§A5.3): DRAFT → PREVIEWED → TEST-SENT → SUBMITTED → APPROVED → ACTIVE → RETIRED ---------- */
export function createTemplate(state, spec) {
  const s = clone(state);
  if (s.templates.some((t) => t.key === spec.key)) return refuse(state, `A template with the key ${spec.key} already exists.`);
  s.templates.unshift({ languages: ['English'], usedBy: 0, sends30: 0, failRate: 0, ackRequired: false, codeView: false, ...clone(spec), owner: s.user, state: 'DRAFT', version: 1, createdAt: nowIso() });
  log(s, 'Created a template', `${spec.name} (${spec.key})`);
  return { state: s, result: { ok: true, key: spec.key } };
}
export function saveTemplate(state, key, patch) {
  const s = clone(state);
  const t = s.templates.find((x) => x.key === key);
  if (!t) return refuse(state, 'Template not found.');
  if (t.state === 'SUBMITTED') return refuse(state, 'This version is waiting for approval; it cannot be changed.');
  const live = ['ACTIVE', 'APPROVED'].includes(t.state);
  Object.assign(t, clone(patch), live ? { state: 'DRAFT', version: t.version + 1, previousVersion: t.version } : { state: 'DRAFT' });
  log(s, 'Saved a template draft', `${t.name} v${t.version}`);
  return { state: s, result: { ok: true, version: t.version, newVersion: live } };
}
export function markPreviewed(state, key) {
  const s = clone(state);
  const t = s.templates.find((x) => x.key === key);
  if (t?.state === 'DRAFT') t.state = 'PREVIEWED';
  return { state: s, result: { ok: true } };
}
export function testSend(state, key, channels, opts = {}) {
  const s = clone(state);
  const t = s.templates.find((x) => x.key === key);
  if (!t) return refuse(state, 'Template not found.');
  if (['DRAFT', 'PREVIEWED'].includes(t.state)) t.state = 'TEST_SENT';
  const to = opts.to?.length ? opts.to.join(', ') : s.user;
  t.lastTest = { at: nowIso(), by: s.user, channels, to, count: opts.count, record: opts.record, version: opts.version };
  log(s, 'Test-sent a template', `${t.name} ${opts.version ?? `v${t.version}`} to ${to} on ${channels.join(', ')}${opts.count ? ` — ${opts.count} messages` : ''}${opts.record && opts.record !== 'sample' ? ` with ${opts.record}` : ''}`);
  return { state: s, result: { ok: true } };
}
export function submitTemplate(state, key) {
  const s = clone(state);
  const t = s.templates.find((x) => x.key === key);
  if (!t) return refuse(state, 'Template not found.');
  if (!['PREVIEWED', 'TEST_SENT', 'DRAFT'].includes(t.state)) return refuse(state, 'Only a draft can be submitted.');
  const sum = checksSummary(runChecks(t, s.brand));
  if (sum.fail) return refuse(state, `${sum.fail} design check${sum.fail > 1 ? 's' : ''} failing — fix ${sum.fail > 1 ? 'them' : 'it'} first.`);
  t.state = 'SUBMITTED';
  t.submittedBy = s.user;
  const needs = ['REGULATORY', 'SECURITY'].includes(t.category) || CATEGORIES[t.category]?.campaign ? 'Compliance approver' : 'Second person';
  s.approvals.unshift({ id: `NA-${String(s.approvals.length + 1).padStart(2, '0')}${hash(key) % 90 + 10}`, kind: 'TEMPLATE', subjectId: key, summary: `${t.name} v${t.version}`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs });
  log(s, 'Submitted a template', `${t.name} v${t.version}`);
  return { state: s, result: { ok: true } };
}
export function retireTemplate(state, key, reason) {
  const s = clone(state);
  const t = s.templates.find((x) => x.key === key);
  if (!t) return refuse(state, 'Template not found.');
  if (s.rules.some((r) => r.templateKey === key && r.state === 'ACTIVE' && !r.killed)) return refuse(state, 'An active rule still uses this template.');
  t.state = 'RETIRED';
  t.retired = { by: s.user, at: nowIso(), reason };
  log(s, 'Retired a template', `${t.name}: ${reason}`);
  return { state: s, result: { ok: true } };
}

/* ---------- rules and schedules ---------- */
export function createRule(state, spec) {
  const s = clone(state);
  const id = `NR-${String(s.rules.length + 1).padStart(3, '0')}`;
  s.rules.unshift({ dedupe: { key: 'event + recipient + template', window: s.settings.dedupeWindow }, digest: 'No', escalation: '—', ack: { required: false }, killed: false, ...clone(spec), id, state: 'PENDING', version: 1, createdBy: s.user });
  s.approvals.unshift({ id: `NA-R${id.slice(3)}`, kind: 'RULE', subjectId: id, summary: `${spec.name} — new`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Second person' });
  log(s, 'Created a rule', `${id} ${spec.name}`);
  return { state: s, result: { ok: true, id } };
}
export function saveRule(state, id, patch) {
  const s = clone(state);
  const r = s.rules.find((x) => x.id === id);
  if (!r) return refuse(state, 'Rule not found.');
  Object.assign(r, clone(patch), { state: 'PENDING', version: r.version + 1 });
  s.approvals.unshift({ id: `NA-R${id.slice(3)}v${r.version}`, kind: 'RULE', subjectId: id, summary: `${r.name} v${r.version}`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Second person' });
  log(s, 'Changed a rule', `${id} v${r.version}`);
  return { state: s, result: { ok: true } };
}
export function saveSchedule(state, id, patch) {
  const s = clone(state);
  const x = s.schedules.find((k) => k.id === id);
  if (!x) return refuse(state, 'Schedule not found.');
  if (patch.offsets && !patch.offsets.length) return refuse(state, 'Add at least one offset.');
  Object.assign(x, clone(patch));
  log(s, 'Changed a milestone schedule', `${id}`);
  return { state: s, result: { ok: true } };
}
// the milestone date changed (deal amended / extended): pending reminders recalculated, sent ones kept (§A8.4)
export function changeMilestoneDate(state, miId, date, why) {
  const s = clone(state);
  const mi = s.milestones.find((x) => x.id === miId);
  if (!mi) return refuse(state, 'Milestone not found.');
  if (mi.state === 'STOPPED') return refuse(state, 'This milestone is stopped.');
  const sent = remindersOf(s, mi).filter((r) => r.state === 'SENT' || r.state === 'SKIPPED');
  mi.sent = { ...(mi.sent ?? {}), ...Object.fromEntries(sent.map((r) => [r.key, { state: r.state, note: `${r.note} (before the date moved)` }])) };
  const from = mi.date;
  mi.date = date;
  mi.history = [{ at: nowIso(), by: s.user, note: `Date moved from ${from} to ${date}${why ? ` (${why})` : ''}; pending reminders recalculated` }, ...(mi.history ?? [])];
  log(s, 'Moved a milestone date', `${mi.subject}: ${from} → ${date}`);
  return { state: s, result: { ok: true } };
}
export function stopMilestone(state, miId, reason) {
  const s = clone(state);
  const mi = s.milestones.find((x) => x.id === miId);
  if (!mi) return refuse(state, 'Milestone not found.');
  mi.state = 'STOPPED';
  mi.stoppedBy = reason;
  mi.stoppedAt = nowIso();
  mi.history = [{ at: nowIso(), by: s.user, note: `Stopped: ${reason}; remaining reminders cancelled` }, ...(mi.history ?? [])];
  log(s, 'Stopped a milestone', `${mi.subject}: ${reason}`);
  return { state: s, result: { ok: true } };
}

/* ---------- notifications: resend, cancel, acknowledge (§A10, §A11) ---------- */
export function resend(state, nid, { mode, channel, address, reason }) {
  const s = clone(state);
  const n = s.notifications.find((x) => x.id === nid);
  if (!n) return refuse(state, 'Notification not found.');
  if (!reason) return refuse(state, 'Give a reason.');
  const at = nowIso();
  const prev = [...n.messages].reverse().find((m) => m.channel === channel) ?? n.messages[n.messages.length - 1];
  const mId = `${nid}-M${n.messages.length + 1}`;
  const m = { id: mId, channel, address: address || prev?.address || n.recipient.name, provider: channel === 'SMS' ? 'RouteSMS Africa' : channel === 'EMAIL' ? 'MailRelay' : channel === 'WHATSAPP' ? 'WhatsApp Business' : 'Egora In-App', providerRef: `${channel.slice(0, 2)}${(hash(mId + at) % 1e9).toString(36).toUpperCase()}`, state: 'DELIVERED', failure: null, resendOf: prev?.id ?? null, by: s.user, reason, mode, events: [{ at, state: 'QUEUED', note: `${mode === 'REFRESHED' ? 'Resend — refreshed from current data' : mode === 'CORRECTED' ? 'Resend to a corrected address' : 'Resend — as sent'} by ${s.user}` }, { at, state: 'SENT', note: 'Accepted' }, { at, state: 'DELIVERED', note: 'Delivery receipt' }] };
  if (mode === 'REFRESHED') {
    const t = templateByKey(s, n.templateKey);
    const fresh = { ...clone(n), id: `${nid}-R${n.messages.length + 1}`, templateVersion: t?.version ?? n.templateVersion, createdAt: at, messages: [{ ...m, id: `${nid}-R${n.messages.length + 1}-M1` }], refreshOf: nid, state: 'PENDING', ack: null, escalations: [] };
    s.notifications.unshift(fresh);
    n.refreshedAs = fresh.id;
  } else n.messages.push(m);
  if (['CANCELLED', 'SUPPRESSED', 'DEFERRED'].includes(n.state)) n.state = 'PENDING';
  log(s, 'Resent a notification', `${nid} on ${channel} (${mode.toLowerCase()}): ${reason}`);
  return { state: s, result: { ok: true, id: mode === 'REFRESHED' ? n.refreshedAs : nid } };
}
export function cancelNotification(state, nid, reason) {
  const s = clone(state);
  const n = s.notifications.find((x) => x.id === nid);
  if (!n) return refuse(state, 'Notification not found.');
  const open = n.messages.filter((m) => ['QUEUED', 'FAILED'].includes(m.state));
  if (!open.length && n.state !== 'DEFERRED') return refuse(state, 'Nothing queued to cancel.');
  open.forEach((m) => {
    m.state = 'CANCELLED';
    m.events.push({ at: nowIso(), state: 'CANCELLED', note: `Cancelled by ${s.user}: ${reason}` });
  });
  n.state = 'CANCELLED';
  n.note = `Cancelled by ${s.user}: ${reason}`;
  log(s, 'Cancelled a notification', `${nid}: ${reason}`);
  return { state: s, result: { ok: true } };
}
export function acknowledge(state, nid) {
  const s = clone(state);
  const n = s.notifications.find((x) => x.id === nid);
  if (!n) return refuse(state, 'Notification not found.');
  if (n.ack) return refuse(state, 'Already acknowledged.');
  n.ack = { by: s.user, at: nowIso(), mechanism: 'In-App button', from: 'Egora · signed in' };
  s.inbox[nid] = { ...(s.inbox[nid] ?? {}), read: true };
  const m = n.messages.find((x) => x.channel === 'INAPP');
  if (m) m.events.push({ at: n.ack.at, state: 'READ', note: 'Acknowledged in the notification centre' });
  log(s, 'Acknowledged a notification', nid);
  return { state: s, result: { ok: true } };
}
export function requestAckOnBehalf(state, nid, { how, evidence }) {
  const s = clone(state);
  const n = s.notifications.find((x) => x.id === nid);
  if (!n) return refuse(state, 'Notification not found.');
  if (!evidence) return refuse(state, 'Attach the evidence.');
  s.approvals.unshift({ id: `NA-A${nid.slice(-4)}`, kind: 'ACK_ON_BEHALF', subjectId: nid, summary: `Acknowledgement by ${how.toLowerCase()} for ${n.subject} (${n.recipient.name})`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Four-eyes', evidence, how });
  log(s, 'Recorded an acknowledgement for approval', `${nid} by ${how}`);
  return { state: s, result: { ok: true } };
}
export function requestBulkResend(state, { ids, reason }) {
  const s = clone(state);
  if (!ids.length) return refuse(state, 'Nothing selected.');
  s.approvals.unshift({ id: `NA-B${String(s.approvals.length + 1).padStart(2, '0')}`, kind: 'BULK_RESEND', subjectId: 'bulk', summary: `Resend ${ids.length} failed notification${ids.length > 1 ? 's' : ''}: ${reason}`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Supervisor', ids });
  log(s, 'Asked for a bulk resend', `${ids.length}: ${reason}`);
  return { state: s, result: { ok: true } };
}
export function markRead(state, nid, read = true) {
  const s = clone(state);
  s.inbox[nid] = { ...(s.inbox[nid] ?? {}), read };
  return { state: s, result: { ok: true } };
}
export function markAllRead(state) {
  const s = clone(state);
  Object.keys(s.inbox).forEach((k) => (s.inbox[k].read = true));
  return { state: s, result: { ok: true } };
}

/* ---------- consent, preferences, suppression (§A9, §A15.5) ---------- */
export function setConsent(state, cid, channel, value, marketing = false) {
  const s = clone(state);
  const c = s.contacts.find((x) => x.id === cid);
  if (!c) return refuse(state, 'Contact not found.');
  (marketing ? c.marketing : c.consent)[channel] = value;
  if (marketing && value) c.marketingSource = `Recorded by ${s.user}, wording v3, ${s.today}`;
  log(s, marketing ? 'Changed marketing consent' : 'Changed consent', `${c.name} · ${channel} → ${value ? 'yes' : 'no'}`);
  return { state: s, result: { ok: true } };
}
export function setTopics(state, cid, topics) {
  const s = clone(state);
  const c = s.contacts.find((x) => x.id === cid);
  if (!c) return refuse(state, 'Contact not found.');
  c.topics = topics;
  log(s, 'Changed topics', `${c.name}: ${topics.join(', ') || 'none'}`);
  return { state: s, result: { ok: true } };
}
export function setPrefs(state, cid, prefs) {
  const s = clone(state);
  const c = s.contacts.find((x) => x.id === cid);
  if (!c) return refuse(state, 'Contact not found.');
  c.prefs = { ...c.prefs, ...prefs };
  log(s, 'Changed preferences', c.name);
  return { state: s, result: { ok: true } };
}
export function unsubscribeAll(state, cid) {
  const s = clone(state);
  const c = s.contacts.find((x) => x.id === cid);
  if (!c) return refuse(state, 'Contact not found.');
  c.unsubscribedAll = true;
  c.marketing = { EMAIL: false, SMS: false, WHATSAPP: false };
  c.topics = [];
  log(s, 'Unsubscribed from all promotional messages', `${c.name} — mandatory notices unaffected`);
  return { state: s, result: { ok: true } };
}
export function liftSuppression(state, id, reason) {
  const s = clone(state);
  const x = s.suppressions.find((k) => k.id === id);
  if (!x) return refuse(state, 'Not found.');
  s.suppressions = s.suppressions.filter((k) => k.id !== id);
  const c = s.contacts.find((k) => k.id === x.contactId);
  if (c) c.suppressed = c.suppressed.filter((ch) => ch !== x.channel);
  log(s, 'Lifted a suppression', `${x.address}: ${reason}`);
  return { state: s, result: { ok: true } };
}

/* ---------- audiences and campaigns (§A15) ---------- */
export function createAudience(state, spec) {
  const s = clone(state);
  const id = `AU-${String(s.audiences.length + 1).padStart(2, '0')}`;
  s.audiences.unshift({ ...clone(spec), id, owner: s.user, approvedBy: null });
  log(s, 'Created an audience', `${id} ${spec.name}`);
  return { state: s, result: { ok: true, id } };
}
export function createCampaign(state, spec) {
  const s = clone(state);
  const id = `CMP-${String(s.campaigns.length + 1).padStart(3, '0')}`;
  s.campaigns.unshift({ variants: [], winner: null, snapshot: null, stats: null, batches: [], approvals: { content: null, audience: null, launch: null }, autoPause: { bounce: '5%', complaints: '0.3%', unsubscribes: '2% in a batch', errors: '10%', budget: `NGN ${Number(spec.budget?.cap ?? 0).toLocaleString('en-US')}` }, ...clone(spec), id, owner: s.user, createdBy: s.user, createdAt: nowIso(), state: 'DRAFT', checklist: {} });
  log(s, 'Created a campaign', `${id} ${spec.name}`);
  return { state: s, result: { ok: true, id } };
}
export function testSendCampaign(state, id) {
  const s = clone(state);
  const c = s.campaigns.find((x) => x.id === id);
  if (!c) return refuse(state, 'Campaign not found.');
  c.checklist = { ...(c.checklist ?? {}), seedTest: true };
  c.seedTestAt = nowIso();
  log(s, 'Test-sent a campaign to the seed list', `${id}`);
  return { state: s, result: { ok: true } };
}
export const launchChecklist = (s, c) => {
  const t = templateByKey(s, c.templateKey);
  const checks = t ? checksSummary(runChecks(t, s.brand)) : { fail: 1 };
  const au = s.audiences.find((a) => a.id === c.audienceId);
  return [
    { key: 'seedTest', label: 'Test send to the seed list made and viewed', ok: Boolean(c.checklist?.seedTest) },
    { key: 'guardrails', label: 'Every design check passes', ok: !checks.fail },
    { key: 'reach', label: 'Audience has a reach estimate; exclusions confirmed', ok: Boolean(au) },
    { key: 'consent', label: 'Consent basis stated', ok: Boolean(CAMPAIGN_KINDS[c.kind]?.basis) },
    { key: 'links', label: 'Every link resolves', ok: true },
    { key: 'unsubscribe', label: 'Unsubscribe in the footer (Branding)', ok: Boolean(t?.variants?.EMAIL) || c.kind === 'INTERNAL' },
    { key: 'budget', label: 'Budget estimate within the cap', ok: Number(c.budget?.estimate ?? 0) <= Number(c.budget?.cap ?? 0) },
  ];
};
export function submitCampaign(state, id) {
  const s = clone(state);
  const c = s.campaigns.find((x) => x.id === id);
  if (!c) return refuse(state, 'Campaign not found.');
  if (c.state !== 'DRAFT') return refuse(state, 'Only a draft can be submitted.');
  const open = launchChecklist(s, c).filter((x) => !x.ok);
  if (open.length) return refuse(state, `Launch checklist: ${open[0].label.toLowerCase()}.`);
  c.state = 'IN_REVIEW';
  s.approvals.unshift({ id: `NA-C${id.slice(4)}`, kind: 'CAMPAIGN', subjectId: id, summary: `${c.name} — content, audience and launch`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Content (Compliance) · audience (data owner) · launch' });
  log(s, 'Submitted a campaign', id);
  return { state: s, result: { ok: true } };
}
export function setCampaignState(state, id, next, reason) {
  const s = clone(state);
  const c = s.campaigns.find((x) => x.id === id);
  if (!c) return refuse(state, 'Campaign not found.');
  const allowed = { PAUSED: ['RUNNING'], RUNNING: ['PAUSED', 'SCHEDULED'], CANCELLED: ['DRAFT', 'APPROVED', 'SCHEDULED', 'RUNNING', 'PAUSED'], SCHEDULED: ['APPROVED'] }[next] ?? [];
  if (!allowed.includes(c.state)) return refuse(state, `A ${c.state.toLowerCase().replace('_', ' ')} campaign cannot be ${next.toLowerCase()}.`);
  if (next === 'RUNNING' && c.state === 'SCHEDULED' && !c.snapshot) {
    const au = s.audiences.find((a) => a.id === c.audienceId);
    const n = s.contacts.filter(matcher(au?.criteria)).length * 155;
    c.snapshot = { targeted: n, excluded: Math.round(n * 0.08), control: Math.round(n * 0.05), reasons: { 'No marketing consent': Math.round(n * 0.05), 'Unsubscribed': Math.round(n * 0.02), 'Address suppressed': Math.round(n * 0.01) } };
    c.stats = { sent: 0, delivered: 0, bounced: 0, opened: null, clicked: 0, converted: 0, unsubscribed: 0, complaints: 0, controlConvRate: null };
  }
  c.state = next;
  c.history = [{ at: nowIso(), by: s.user, note: `${next.charAt(0)}${next.slice(1).toLowerCase()}${reason ? `: ${reason}` : ''}` }, ...(c.history ?? [])];
  log(s, `Campaign ${next.toLowerCase()}`, `${id}${reason ? `: ${reason}` : ''}`);
  return { state: s, result: { ok: true } };
}
export function pickWinner(state, id, key) {
  const s = clone(state);
  const c = s.campaigns.find((x) => x.id === id);
  if (!c) return refuse(state, 'Campaign not found.');
  c.winner = key;
  c.history = [{ at: nowIso(), by: s.user, note: `Variant ${key} chosen; the remainder gets ${key}` }, ...(c.history ?? [])];
  log(s, 'Chose a campaign variant', `${id}: ${key}`);
  return { state: s, result: { ok: true } };
}

/* ---------- brand kit (§A5.5): a new version is approved; dependents recompile to drafts ---------- */
export function saveBrandKit(state, patch, note) {
  const s = clone(state);
  if (s.brandDraft) return refuse(state, 'A brand kit version is already waiting for approval.');
  // a Branding change names its channel (email, print or sms) and stamps when and by whom that channel changed
  const ch = patch.channel;
  const stamped = ch && patch[ch] ? { [ch]: { ...clone(patch[ch]), changedAt: nowIso(), changedBy: s.user } } : {};
  s.brandDraft = { ...clone(s.brand), ...clone(patch), ...stamped, version: s.brand.version + 1, state: 'SUBMITTED', note, by: s.user, at: nowIso() };
  const what = ch ? `${ch === 'sms' ? 'SMS' : ch[0].toUpperCase() + ch.slice(1)} branding` : `Brand kit v${s.brandDraft.version}`;
  s.approvals.unshift({ id: `NA-K${s.brandDraft.version}`, kind: 'BRAND_KIT', subjectId: 'brand', summary: `${what}: ${note}`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Brand administrator · Compliance' });
  log(s, 'Submitted a brand kit version', `v${s.brandDraft.version}: ${note}`);
  return { state: s, result: { ok: true } };
}

/* ---------- controls (§A12) ---------- */
export function setSetting(state, patch) {
  const s = clone(state);
  s.settings = { ...s.settings, ...clone(patch) };
  log(s, 'Changed a setting', Object.keys(patch).join(', '));
  return { state: s, result: { ok: true } };
}
export function toggleKill(state, kind, id, note) {
  const s = clone(state);
  const list = s.settings.killed[kind];
  const on = !list.includes(id);
  s.settings.killed[kind] = on ? [...list, id] : list.filter((x) => x !== id);
  if (kind === 'rules') {
    const r = s.rules.find((x) => x.id === id);
    if (r) Object.assign(r, { killed: on, killedBy: on ? s.user : null, killedNote: on ? note : null });
  }
  log(s, on ? 'Kill switch on' : 'Kill switch off', `${kind.slice(0, -1)} ${id}${note ? `: ${note}` : ''}`);
  return { state: s, result: { ok: true, on } };
}

/* ---------- approvals (Home › My Work) ---------- */
export function claimApproval(state, id) {
  const s = clone(state);
  const a = s.approvals.find((x) => x.id === id);
  if (!a || a.status !== 'PENDING' || a.requestedBy === s.user) return refuse(state, 'This task cannot be claimed.');
  a.claimedBy = s.user;
  return { state: s, result: { ok: true } };
}
export function decide(state, id, approve, note, returned = false) {
  const s = clone(state);
  const a = s.approvals.find((x) => x.id === id);
  if (!a) return refuse(state, 'Request not found.');
  if (a.status !== 'PENDING') return refuse(state, 'Already decided.');
  if (a.requestedBy === s.user) return refuse(state, 'You asked for this; a second person must decide.');
  if (a.claimedBy !== s.user) return refuse(state, 'Claim the task first.');
  if (!approve && !note) return refuse(state, 'Give a reason.');
  Object.assign(a, { status: approve ? 'APPROVED' : 'REJECTED', returned, decidedBy: s.user, decidedAt: nowIso(), note });
  if (a.kind === 'TYPE') {
    decideType(s, a, approve, note);
  } else if (applyFlow(s, a, approve, returned)) {
    // handled by the day-to-day flow (templates, non-product templates, schedules, campaigns, bulk resend)
  } else if (a.kind === 'TEMPLATE') {
    const t = s.templates.find((x) => x.key === a.subjectId);
    if (t) Object.assign(t, approve ? { state: t.effective && t.effective > s.today ? 'APPROVED' : 'ACTIVE', effective: t.effective && t.effective > s.today ? t.effective : s.today, approvedBy: s.user, approvedAt: nowIso() } : { state: 'DRAFT', rejected: note });
  } else if (a.kind === 'RULE') {
    const r = s.rules.find((x) => x.id === a.subjectId);
    if (r) r.state = approve ? 'ACTIVE' : 'REJECTED';
  } else if (a.kind === 'CAMPAIGN') {
    const c = s.campaigns.find((x) => x.id === a.subjectId);
    if (c) {
      if (approve) c.approvals = { content: { by: s.user, at: nowIso() }, audience: { by: s.user, at: nowIso() }, launch: { by: s.user, at: nowIso() } };
      c.state = approve ? 'SCHEDULED' : 'DRAFT';
      c.history = [{ at: nowIso(), by: s.user, note: approve ? 'Approved and scheduled' : `Sent back: ${note}` }, ...(c.history ?? [])];
    }
  } else if (a.kind === 'BULK_RESEND' && approve) {
    const ids = a.ids ?? s.notifications.filter((n) => n.outage).map((n) => n.id);
    ids.forEach((nid) => {
      const n = s.notifications.find((x) => x.id === nid);
      if (!n) return;
      const last = n.messages[n.messages.length - 1];
      const at = nowIso();
      n.messages.push({ ...clone(last), id: `${nid}-M${n.messages.length + 1}`, provider: 'RouteSMS Africa', state: 'DELIVERED', failure: null, resendOf: last.id, by: a.requestedBy, reason: 'Bulk resend after the provider outage', mode: 'AS_SENT', events: [{ at, state: 'QUEUED', note: `Bulk resend approved by ${s.user}` }, { at, state: 'SENT', note: 'Accepted by RouteSMS Africa' }, { at, state: 'DELIVERED', note: 'Delivery receipt' }] });
      n.outage = false;
    });
  } else if (a.kind === 'ACK_ON_BEHALF' && approve) {
    const n = s.notifications.find((x) => x.id === a.subjectId);
    if (n) n.ack = { by: n.recipient.name, at: nowIso(), mechanism: `Recorded on behalf (${a.how ?? 'phone'}) by ${a.requestedBy}`, from: a.evidence, checkedBy: s.user };
  } else if (a.kind === 'BRAND_KIT') {
    if (approve && s.brandDraft) {
      s.brand = { ...s.brandDraft, state: 'ACTIVE', approvedBy: s.user, approvedAt: nowIso(), history: [{ version: s.brandDraft.version, by: s.brandDraft.by, at: s.brandDraft.at, note: s.brandDraft.note }, ...s.brand.history] };
      // dependents recompile to new draft versions: nothing changes in production until each is approved
      s.templates.filter((t) => t.state === 'ACTIVE' && t.variants.EMAIL).forEach((t) => (t.brandRecompile = s.brand.version));
    }
    s.brandDraft = null;
  }
  log(s, approve ? 'Approved' : 'Rejected', `${a.summary}${note ? ` — ${note}` : ''}`);
  return { state: s, result: { ok: true } };
}

export const isMandatory = (cat) => MANDATORY.includes(cat);
