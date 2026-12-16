// Audit — the trail, its seals, and what auditors do with it. Events are only ever added.
import { useSyncExternalStore } from 'react';
import { createStore } from '../messaging/common.js';
import { CURRENT_USER } from '../mockData.js';
import { roleName } from '../systemRoles.js';
import { currentRoleId } from '../../state/currentRole.js';
import { downloadCsv } from '../../utils/csv.js';
import { ANOMALIES, CLASSES, DECLARED, MASK, UNKNOWN_LIMIT_MINS, fHours, fShort, fSpan, fStamp, fTime, minsBetween, nowIso, plural, sha256 } from './config.js';
import { SEED_EVENTS, SEED_FINDINGS, SEED_FLAGS, TAMPER } from './seed.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const ZERO = '0'.repeat(64);

/* ---------- seals ---------- */
// the event in a fixed form. Its flag is left out, so reviewing never breaks a seal
function canon(e) {
  const sort = (v) => (Array.isArray(v) ? v.map(sort) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v);
  const { flag: _f, flagWas: _w, ...rest } = e;
  return JSON.stringify(sort(rest));
}
function seal(list, from = []) {
  const out = [...from];
  for (const e of list) {
    const copy = canon(e);
    out.push({ id: e.id, copy, seal: sha256((out.at(-1)?.seal ?? ZERO) + copy) });
  }
  return out;
}

// Rebuilds the chain: every stored event must give the seal recorded for it, in the same place. Changed, deleted and moved events all show.
export function verify(s) {
  const links = s.sealed.map((x, i) => {
    const e = s.events.find((k) => k.id === x.id) ?? null;
    const moved = Boolean(e) && outOfOrder(s, x.id);
    const now = e ? sha256((s.sealed[i - 1]?.seal ?? ZERO) + canon(e)) : null;
    return { n: i + 1, id: x.id, seal: x.seal, now, ok: now === x.seal && !moved, event: JSON.parse(x.copy), missing: !e, moved };
  });
  const bad = links.filter((l) => !l.ok);
  return { ok: bad.length === 0, firstBad: bad[0]?.id ?? null, badIds: bad.map((l) => l.id), count: links.length, at: nowIso(), links };
}
// moved: the events that remain are no longer in the order they were sealed
function outOfOrder(s, id) {
  const order = s.sealed.map((x) => x.id);
  const i = s.events.findIndex((e) => e.id === id);
  const prev = s.events[i - 1];
  return Boolean(prev) && order.indexOf(prev.id) > order.indexOf(id);
}

/* ---------- state ---------- */
const initial = () => {
  const events = clone(SEED_EVENTS);
  const s = { events, sealed: seal(events), flags: clone(SEED_FLAGS), findings: clone(SEED_FINDINGS), holds: {}, shown: false, clearance: null, views: [], told: {}, tampered: false };
  return { ...s, check: verify(s) };
};
export const auditStore = createStore(initial());
export const useAudit = () => useSyncExternalStore(auditStore.subscribe, auditStore.get);
const get = () => auditStore.get();
const set = (patch) => auditStore.set((s) => ({ ...s, ...patch }));
const recheck = () => set({ check: verify(get()) });

const me = () => ({ name: CURRENT_USER.name, role: roleName(currentRoleId()), kind: 'person' });
export const myName = () => CURRENT_USER.name;
export const myRole = () => roleName(currentRoleId());

/* ---------- reading the trail ---------- */
export const moduleOf = (e) => e.module;
export const eventById = (s, id) => s.events.find((e) => e.id === id) ?? s.check.links.find((l) => l.id === id)?.event ?? null;
export const isUnknown = (e) => e.result === 'Not confirmed';
export const isOpenUnknown = (e) => isUnknown(e) && !e.resolvedBy;
export const outcomeOf = (e) => (isUnknown(e) ? 'Unknown' : 'Success');
export const isChanged = (s, id) => s.check.badIds.includes(id);
export function flagOf(s, e) {
  if (isChanged(s, e.id)) return 'Changed after recording';
  if (e.flag === 'Unknown outcome' && isOpenUnknown(e) && minsBetween(e.at, nowIso()) > UNKNOWN_LIMIT_MINS) return 'Breached limit';
  return e.flag ?? null;
}
export const flagState = (s, id) => s.flags[id] ?? { status: 'Not reviewed' };
export const isAnomaly = (s, e) => ANOMALIES.includes(e.flag);
export const newestFirst = (list) => [...list].sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
export const oldestFirst = (list) => [...list].sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));

// "Waited 2 h 25 min for this approval (target 4 h)" and the like → { text, late }
export function waitOf(s, e) {
  if (isUnknown(e)) {
    const by = e.resolvedBy && s.events.find((x) => x.id === e.resolvedBy);
    if (by) {
      const m = minsBetween(e.at, by.at);
      return { text: `Unconfirmed for ${fSpan(m)}, until ${by.who.name} confirmed it (${fShort(by.at)}, ${fTime(by.at)})`, late: m > UNKNOWN_LIMIT_MINS };
    }
    const m = minsBetween(e.at, nowIso());
    return { text: `Still unconfirmed after ${fSpan(m)}. The limit is ${fHours(UNKNOWN_LIMIT_MINS)}`, late: m > UNKNOWN_LIMIT_MINS };
  }
  if (e.waitedSince) {
    const m = minsBetween(e.waitedSince, e.at);
    return { text: `Waited ${fSpan(m)} for this approval (target ${fHours(e.targetMins)})`, late: m > e.targetMins };
  }
  return null;
}
export function connection(e) {
  if (e.who.kind === 'outside' || (!e.place && !e.technical.ip)) return null;
  if (e.place === 'Outside the bank') return { label: 'Outside the bank network (no VPN)', tone: 'red' };
  if (e.technical.ip?.startsWith('10.250.') || e.place?.includes('VPN')) return { label: 'Bank VPN', tone: 'amber' };
  return { label: 'Bank network', tone: 'slate' };
}
export const shownValue = (s, c, v) => (v == null ? '—' : c.hidden && !s.shown ? MASK : v);
const isAudit = (e) => e.record.type === 'Audit' || e.record.type === 'Finding';

export function records(s) {
  const map = new Map();
  for (const e of s.events) {
    if (isAudit(e)) continue;
    const r = map.get(e.record.ref) ?? { ...e.record, id: e.record.ref, module: moduleOf(e), events: [] };
    r.events.push(e);
    map.set(e.record.ref, r);
  }
  return [...map.values()]
    .map((r) => ({ ...r, flags: r.events.filter((e) => flagOf(s, e)).length, last: newestFirst(r.events)[0].at, hold: s.holds[r.ref] ?? null }))
    .sort((a, b) => b.last.localeCompare(a.last));
}
export const recordOf = (s, ref) => records(s).find((r) => r.ref === ref) ?? null;

export function actors(s) {
  const map = new Map();
  for (const e of s.events) {
    const a = map.get(e.who.name) ?? { ...e.who, events: [] };
    a.events.push(e);
    map.set(e.who.name, a);
  }
  return [...map.values()].map((a) => ({ ...a, flags: a.events.filter((e) => flagOf(s, e)).length })).sort((a, b) => b.flags - a.flags || b.events.length - a.events.length);
}

// Control Register: every use of authority, worked out from the events
export function register(s) {
  return newestFirst(s.events.filter((e) => e.control || e.register)).map((e) => ({
    id: e.id,
    e,
    authority: e.authKind,
    ref: e.authority,
    approvers: e.control ? e.control.checker ?? '—' : '—',
    sod: e.control?.fourEyes === 'Broken' || e.flag === 'Self-approval' ? 'violated' : isAnomaly(s, e) ? 'privileged' : e.authKind === 'Approval' ? 'held' : null,
  }));
}

// Batch Audit: the checks of the newest recorded End of Day run
export function batchRun(s) {
  const last = newestFirst(s.events.filter((e) => e.kind === 'eod'))[0];
  if (!last) return null;
  const events = oldestFirst(s.events.filter((e) => e.record.ref === last.record.ref));
  const find = (action) => events.find((e) => e.technical.action === action) ?? null;
  const gate = find('eod.gate');
  const over = find('eod.override');
  const check = (label, ev, ok = 'passed') => ({ id: label, label, ev, result: ev ? ok : 'not recorded' });
  return {
    date: events[0].at.slice(0, 10),
    events,
    checks: [
      !s.check.ok ? { id: 'gate', label: 'End of Day could start', ev: gate, result: 'blocked' } : check('End of Day could start', gate),
      check('Accruals counted and checked', find('accrual.run.complete')),
      check('Business date rolled', find('calendar.date.roll')),
      { id: 'over', label: 'No one overrode anything', ev: over, result: over ? 'overridden' : 'passed' },
    ],
  };
}

// Coverage: what each module declares against what the trail holds
export function coverage(s) {
  const limit = Date.now() - 30 * 864e5;
  return DECLARED.map(([module, list]) => {
    const actions = list.map(([code, meaning]) => {
      const at = newestFirst(s.events.filter((e) => e.technical.action === code))[0]?.at;
      return { code, meaning, state: !at ? 'none' : new Date(at).getTime() < limit ? 'old' : 'seen' };
    });
    const seen = actions.filter((a) => a.state !== 'none').length;
    return { id: module, module, actions, seen, missing: actions.filter((a) => a.state !== 'seen'), status: seen === actions.length ? 'complete' : 'gap' };
  });
}

// the seal of a whole day
export function daySeals(s) {
  const days = [...new Set(s.sealed.map((x) => JSON.parse(x.copy).at.slice(0, 10)))].sort().reverse();
  return days.map((day) => {
    const list = s.sealed.filter((x) => JSON.parse(x.copy).at.startsWith(day));
    return { id: day, day, count: list.length, ok: !list.some((x) => isChanged(s, x.id)), seal: sha256(list.map((x) => x.seal).join('')) };
  });
}
export const sealOf = (s, id) => s.sealed.find((x) => x.id === id)?.seal ?? '';

// recorded (sealed) against stored now → [{ field, recorded, stored, hidden }]
export function changedFields(s, id) {
  const link = s.check.links.find((l) => l.id === id);
  if (!link) return [];
  const was = link.event;
  const now = s.events.find((e) => e.id === id);
  if (!now) return [{ field: 'Event', recorded: was.text, stored: 'Deleted' }];
  const out = [];
  const add = (field, a, b, hidden) => JSON.stringify(a ?? null) !== JSON.stringify(b ?? null) && out.push({ field, recorded: a ?? '—', stored: b ?? '—', hidden });
  add('What happened', was.text, now.text);
  add('When', fStamp(was.at), fStamp(now.at));
  add('Who', was.who.name, now.who.name);
  add('Role', was.who.role, now.who.role);
  add('Authority', was.authority, now.authority);
  add('Outcome', outcomeOf(was), outcomeOf(now));
  add('Reason', was.reason, now.reason);
  add('Record', was.record.ref, now.record.ref);
  add('Evidence', was.evidence?.join(', '), now.evidence?.join(', '));
  const fields = new Set([...(was.changes ?? []), ...(now.changes ?? [])].map((c) => c.field));
  for (const f of fields) {
    const a = was.changes?.find((c) => c.field === f);
    const b = now.changes?.find((c) => c.field === f);
    add(`${f}, before`, a?.before, b?.before, a?.hidden);
    add(`${f}, after`, a?.after, b?.after, a?.hidden);
  }
  add('Maker', was.control?.maker, now.control?.maker);
  add('Checker', was.control?.checker, now.control?.checker);
  if (link.moved) out.push({ field: 'Place in the trail', recorded: `Event ${link.n}`, stored: `Event ${s.events.findIndex((e) => e.id === id) + 1}` });
  return out;
}

// fields of a record as they stood after its k-th changing event
export function asOf(events, k) {
  const out = new Map();
  oldestFirst(events.filter((e) => e.changes?.length))
    .slice(0, k)
    .forEach((e) => e.changes.forEach((c) => out.set(c.field, c)));
  return [...out.values()];
}

/* ---------- End of Day ---------- */
export function eodBlockedByAudit() {
  const s = get();
  const c = verify(s);
  return { count: c.badIds.length, blocked: c.badIds.some((id) => !s.clearance?.ids.includes(id)) };
}

/* ---------- what auditors do (recorded too) ---------- */
function record(text, rec, extra = {}) {
  const s = get();
  const top = Math.max(...s.sealed.map((x) => Number(x.id.slice(3))));
  const { action = 'audit.action', ...more } = extra;
  const e = {
    id: `AE-${String(top + 1).padStart(4, '0')}`,
    at: nowIso(),
    who: me(),
    text,
    kind: 'access',
    module: 'Audit',
    record: rec ?? { type: 'Audit', ref: 'Audit' },
    result: 'Done',
    authority: `Role: ${me().role}`,
    ...more,
    technical: { action, session: null, ip: null, correlation: `c${String(top + 1).padStart(4, '0')}` },
  };
  const events = [...s.events, e];
  set({ events, sealed: seal([e], s.sealed) });
  recheck();
  return e.id;
}
const patchFinding = (id, patch, step) =>
  set({ findings: get().findings.map((f) => (f.id === id ? { ...f, ...patch, steps: [...f.steps, { at: nowIso(), by: myName(), text: step }] } : f)) });
const findingRec = (id) => ({ type: 'Finding', ref: id });

export const audit = {
  view(page) {
    const v = { id: `${Date.now()}-${Math.random()}`, at: nowIso(), by: me().name, role: me().role, page };
    set({ views: [v, ...get().views].slice(0, 40) });
  },
  showHidden(reason, note) {
    set({ shown: true });
    record('Showed hidden values', null, { reason: note ? `${reason}: ${note}` : reason });
  },
  review(id, note) {
    const s = get();
    set({ flags: { ...s.flags, [id]: { status: 'Reviewed', by: myName(), ...(note ? { note } : {}) } } });
    record(`Marked ${id} reviewed`, eventById(s, id)?.record && { type: 'Audit', ref: id }, { ...(note ? { reason: note } : {}) });
  },
  raise(f) {
    const s = get();
    const id = `AUD-F-${String(7 + s.findings.length).padStart(4, '0')}`;
    const asked = f.ask && f.explainFrom;
    const finding = { id, title: f.title.trim(), severity: f.severity, owner: f.owner, due: f.due, status: 'Waiting for explanation', raisedBy: myName(), raisedAt: nowIso(), eventId: f.eventId || null, found: f.found.trim(), explainFrom: asked ? f.explainFrom : null, steps: [{ at: nowIso(), by: myName(), text: asked ? `Raised the finding and asked ${f.explainFrom} to explain` : 'Raised the finding' }] };
    set({ findings: [finding, ...s.findings], ...(f.eventId ? { flags: { ...s.flags, [f.eventId]: { status: 'Finding raised', findingId: id } } } : {}) });
    record(`Raised finding ${id}`, findingRec(id));
    const ev = f.eventId && eventById(get(), f.eventId);
    if (f.hold && ev) audit.hold(ev.record.ref, `Finding ${id}`);
    return id;
  },
  explain(id, text) {
    const f = get().findings.find((x) => x.id === id);
    patchFinding(id, { explanation: text }, f.explainFrom ? `Recorded ${f.explainFrom}’s explanation` : 'Recorded the explanation');
    record(`Recorded the explanation on ${id}`, findingRec(id));
  },
  agreeFix(id, text, by) {
    patchFinding(id, { fix: text, fixBy: by, status: 'Fix agreed' }, 'Agreed the fix');
    record(`Agreed the fix on ${id}`, findingRec(id));
  },
  close(id, text) {
    patchFinding(id, { closingNote: text, status: 'Closed' }, 'Closed the finding');
    record(`Closed finding ${id}`, findingRec(id));
  },
  hold(ref, reason, caseRef) {
    const s = get();
    if (s.holds[ref]) return;
    set({ holds: { ...s.holds, [ref]: { by: me().name, role: me().role, at: nowIso(), reason, ...(caseRef ? { caseRef } : {}) } } });
    record(`Placed a legal hold on ${ref}`, { type: 'Audit', ref: 'Legal hold' }, { reason: caseRef ? `${reason} · ${caseRef}` : reason });
  },
  release(ref, reason) {
    const { [ref]: _gone, ...rest } = get().holds;
    set({ holds: rest });
    record(`Released the legal hold on ${ref}`, { type: 'Audit', ref: 'Legal hold' }, { reason });
  },
  clearEod(reason) {
    const s = get();
    set({ clearance: { ids: s.check.badIds, by: myName(), reason, at: nowIso() } });
    record('Cleared End of Day while a changed event is investigated', { type: 'Audit', ref: 'End of Day' }, { reason, authority: 'Override: Internal Audit clearance', authKind: 'Override', register: true });
  },
  tellIt(id) {
    set({ told: { ...get().told, [id]: nowIso() } });
    record(`Told IT that ${id} was changed after recording`, { type: 'Audit', ref: id });
  },
  verify() {
    recheck();
    const ok = get().check.ok;
    record(ok ? 'Verified the whole chain: intact' : `Verified the whole chain: broken at ${get().check.firstBad}`, { type: 'Audit', ref: 'Integrity' });
    return ok;
  },
  signedExport(ref) {
    record(`Generated an export of ${ref}`, { type: 'Audit', ref: 'Export' });
  },
  exported(what, rows) {
    record(`Exported ${what} (${plural(rows, 'row')})`, { type: 'Audit', ref: 'Export' });
  },
  // demo only: an edit made straight in the store, with no approval and nothing recorded
  tamper(on) {
    const s = get();
    const was = JSON.parse(s.sealed.find((x) => x.id === TAMPER.id).copy);
    const flag = SEED_EVENTS.find((e) => e.id === TAMPER.id)?.flag;
    set({
      tampered: on,
      events: s.events.map((e) => (e.id !== TAMPER.id ? e : on ? { ...e, changes: e.changes.map((c) => (c.field === TAMPER.field ? { ...c, after: TAMPER.value } : c)) } : { ...was, ...(flag ? { flag } : {}) })),
    });
    recheck();
  },
};

/* ---------- CSV files ---------- */
const EVENT_COLUMNS = [
  { header: 'S/N', value: (r) => r.n },
  { header: 'When', value: (r) => fStamp(r.at) },
  { header: 'Who', value: (r) => r.who.name },
  { header: 'Role', value: (r) => r.who.role },
  { header: 'What happened', value: (r) => r.text },
  { header: 'Record', value: (r) => r.record.ref },
  { header: 'Module', value: (r) => moduleOf(r) },
  { header: 'Result', value: (r) => outcomeOf(r) },
  { header: 'Authority', value: (r) => r.authority },
  { header: 'Reason', value: (r) => r.reason },
  { header: 'Event', value: (r) => r.id },
];
const safe = (x) => x.replace(/[^\w.-]+/g, '-');
export function exportEvents(file, what, events) {
  downloadCsv(`${safe(file)}.csv`, EVENT_COLUMNS, events.map((e, i) => ({ ...e, n: i + 1 })));
  audit.exported(what, events.length);
}
export function exportRows(file, what, columns, rows) {
  downloadCsv(`${safe(file)}.csv`, columns.map(([header, value]) => ({ header, value })), rows);
  audit.exported(what, rows.length);
}
export { CLASSES };
