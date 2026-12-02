/*
 * Calendars — state, requests and approvals. Every change is submitted as a request (CAL-CHG-nnnn) and applied when a
 * different person approves it from Home › My Work. The feed import is the one exception: it lands as provisional at once.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { createStore } from '../messaging/common.js';
import { CURRENT_USER } from '../mockData.js';
import { BUSINESS_DATE, CURRENCIES_IN_USE, calPath, fDay, fTime, fWeek } from './config.js';
import { daysBetween, hasRules, isThin, loadedTo, ownsLoading, ruleDates, timeOn, yearOf } from './engine.js';
import { FEED, seedState } from './seed.js';

export const calStore = createStore(seedState(CURRENT_USER.name));
export const useCal = () => useSyncExternalStore(calStore.subscribe, calStore.get);
const clone = (x) => structuredClone(x);
const now = () => {
  const d = new Date();
  return `${BUSINESS_DATE}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const nextRef = (s) => `CAL-CHG-${String(Math.max(...s.changes.map((c) => Number(c.id.slice(8)))) + 1).padStart(4, '0')}`;

const isWaiting = (r) => r.status === 'Waiting for approval';
export const waiting = (s, target) => s.requests.find((r) => isWaiting(r) && r.target === target) ?? null;
export const waitingLike = (s, prefix) => s.requests.filter((r) => isWaiting(r) && r.target?.startsWith(prefix));
export const QUEUE = { cal: 'Calendar approval queue', retro: 'Calendar approval queue (Operations and Finance)', fin: 'Finance approval queue' };
export const impactRefNext = (s) => `IMP-${BUSINESS_DATE}-${String(s.impacts + 1).padStart(3, '0')}`;

// spec: { kind, label, calendars, target, before, after, lines: [[label, value, was?]], reason, data, impact?, retroactive?, queue? }
export function submit(spec) {
  const s = clone(calStore.get());
  if (waiting(s, spec.target)) return { error: 'A change to this is already waiting for approval.' };
  const reference = nextRef(s);
  let impactRef;
  if (spec.impact) {
    impactRef = impactRefNext(s);
    s.impacts += 1;
  }
  const at = now();
  s.requests.unshift({ queue: QUEUE.cal, calendars: [], lines: [], ...clone(spec), reference, requestedBy: s.user, at, impactRef, status: 'Waiting for approval' });
  s.changes.unshift({ id: reference, at, calendars: spec.calendars ?? [], target: spec.target, what: spec.label, before: spec.before ?? '—', after: spec.after ?? '—', requestedBy: s.user, approver: '', reason: spec.reason, impactRef, status: 'Waiting for approval' });
  calStore.set(s);
  return { ok: true, reference };
}
export function claim(reference) {
  const s = clone(calStore.get());
  const r = s.requests.find((x) => x.reference === reference);
  if (r && isWaiting(r) && r.requestedBy !== s.user) r.claimedBy = s.user;
  calStore.set(s);
}

const newId = (r, i) => `H-${r.reference.slice(8)}-${i}`;
const APPLY = {
  declare(s, d, r) {
    d.codes.forEach((c, i) => s.holidays.push({ id: newId(r, i), calendar: c, date: d.date, name: d.name, status: 'Confirmed', cls: d.cls, halfDay: d.halfDay || undefined, source: d.source, declaredAt: r.at, version: 1 }));
  },
  confirm(s, d, r) {
    const h = s.holidays.find((x) => x.id === d.id);
    Object.assign(h, { status: 'Confirmed', date: d.date, name: d.name, source: d.source, declaredAt: r.at, version: h.version + 1 });
  },
  withdraw(s, d) {
    const h = s.holidays.find((x) => x.id === d.id);
    Object.assign(h, { status: 'Withdrawn', version: h.version + 1 });
  },
  cutoff(s, d) {
    if (!d.id) {
      s.cutoffs.push({ id: `CUT-${d.appliesTo}-${s.cutoffs.length + 1}`, name: d.name, scope: d.scope, appliesTo: d.appliesTo, timezone: d.timezone, times: [{ from: d.from, time: d.time, end: d.end }], effect: d.effect, setBy: d.setBy, version: 1 });
      return;
    }
    // a new dated time: the old one stays on record
    const c = s.cutoffs.find((x) => x.id === d.id);
    c.times = [...c.times.filter((t) => t.from !== d.from), { from: d.from, time: d.time, end: d.end }];
    c.version += 1;
  },
  override(s, d) {
    const c = s.cutoffs.find((x) => x.id === d.id);
    c.override = { date: d.date, time: d.time, reason: d.reason };
    c.version += 1;
  },
  calendar(s, d) {
    const i = s.calendars.findIndex((x) => x.code === d.code);
    if (i < 0) s.calendars.push({ id: `CAL-${d.code}`, version: 1, status: 'Active', loadedTo: d.weekend === 'None' ? null : '2026-12-31', usedBy: [], ...d });
    else s.calendars[i] = { ...s.calendars[i], ...d, version: s.calendars[i].version + 1 };
  },
  retire(s, d) {
    const c = s.calendars.find((x) => x.code === d.code);
    Object.assign(c, { status: 'Retired', version: c.version + 1 });
  },
  rule(s, d) {
    const i = s.rules.findIndex((x) => x.id === d.id);
    if (i < 0) s.rules.push({ ...d, id: `R${String(s.rules.length + 1).padStart(3, '0')}`, version: 1 });
    else s.rules[i] = { ...s.rules[i], ...d, version: s.rules[i].version + 1 };
  },
  'load-year'(s, d, r) {
    ruleDates(s.rules.filter((x) => x.calendar === d.code), d.year).forEach((h, i) => {
      if (s.holidays.some((x) => x.calendar === d.code && x.date === h.date)) return;
      s.holidays.push({ id: newId(r, i), calendar: d.code, date: h.date, name: h.name, status: h.status, cls: h.cls, halfDay: h.halfDay, ruleId: h.ruleId, source: h.status === 'Provisional' ? 'Lunar estimate' : 'Holiday rule', declaredAt: r.at, version: 1 });
    });
    s.calendars.find((x) => x.code === d.code).loadedTo = `${d.year}-12-31`;
  },
  binding(s, d) {
    const p = s.places.find((x) => x.place === d.place);
    if (p) p.calendar = d.calendar;
    else s.places.push({ place: d.place, name: d.name, calendar: d.calendar, note: '' });
  },
  lock(s, d, r) {
    Object.assign(s.periods.find((x) => x.id === d.id), { status: 'Locked', lockedBy: r.decidedBy, lockedAt: r.decidedAt });
  },
  policy(s, d) {
    const p = s.policies.find((x) => x.id === d.id);
    Object.assign(p, { note: `Was: ${p.v}`, v: d.v });
  },
};

// decision: 'approve' | 'return' | 'reject'
export function decide(reference, decision, note) {
  const s = clone(calStore.get());
  const r = s.requests.find((x) => x.reference === reference);
  if (!r || !isWaiting(r)) return { error: 'This request is already decided.' };
  if (r.requestedBy === s.user) return { error: 'You submitted this change, so you can’t approve it.' };
  if (r.claimedBy !== s.user) return { error: 'Claim the task first.' };
  const c = s.changes.find((x) => x.id === reference);
  const status = decision === 'approve' ? 'Approved' : 'Rejected';
  Object.assign(r, { status, decidedBy: s.user, decidedAt: now(), note, returned: decision === 'return' });
  if (c) Object.assign(c, { status, approver: s.user, note: decision === 'return' ? `Returned to maker: ${note}` : note });
  if (decision === 'approve') {
    APPLY[r.kind](s, r.data, r);
    if (!['lock', 'policy'].includes(r.kind)) {
      const day = BUSINESS_DATE.replace(/-/g, '.');
      const n = s.snapshot.version.startsWith(day) ? Number(s.snapshot.version.split('-')[1]) + 1 : 1;
      s.snapshot = { version: `${day}-${n}`, publishedAt: now() };
    }
  }
  calStore.set(s);
  return { ok: true };
}

/* ---------- the feed: lands at once, as provisional ---------- */
export const feedRows = (s) => FEED.rows.map((r) => ({ ...r, id: `${r.calendar}-${r.date}`, exists: s.holidays.some((h) => h.calendar === r.calendar && h.date === r.date && h.status !== 'Withdrawn') }));
export function importFeed() {
  const s = clone(calStore.get());
  const rows = feedRows(s).filter((r) => !r.exists);
  if (!rows.length) return { error: 'Everything in this release is already there.' };
  const reference = nextRef(s);
  rows.forEach((r, i) => s.holidays.push({ id: `H-${reference.slice(8)}-${i}`, calendar: r.calendar, date: r.date, name: r.name, status: 'Provisional', cls: r.cls, source: `Licensed feed, ${FEED.label}`, declaredAt: now(), version: 1 }));
  Object.entries(FEED.loads).forEach(([code, to]) => {
    const c = s.calendars.find((x) => x.code === code);
    if (c && (c.loadedTo ?? '') < to) c.loadedTo = to;
  });
  s.changes.unshift({ id: reference, at: now(), calendars: [...new Set(rows.map((r) => r.calendar))], what: `Import ${FEED.label} feed`, before: '—', after: `${rows.length} provisional holidays`, requestedBy: s.user, approver: 'Not needed: lands as provisional', reason: 'Licensed feed release', status: 'Approved' });
  calStore.set(s);
  return { ok: true, n: rows.length, reference };
}
export { FEED };

/* ---------- needs attention ---------- */
export function fixFor(s, c) {
  if (FEED.loads[c.code] && feedRows(s).some((r) => r.calendar === c.code && !r.exists)) return { label: 'Load from feed', to: calPath.feed };
  if (hasRules(s, c.code)) return { label: `Load ${yearOf(c.loadedTo) + 1}`, to: calPath.load(c.code) };
  return { label: 'Add rule', to: calPath.ruleAdd(c.code) };
}
export const missingCutoffs = (s) => CURRENCIES_IN_USE.filter((c) => !s.cutoffs.some((k) => k.scope === 'Currency' && k.appliesTo === c));
export function attention(s) {
  const out = [];
  s.holidays
    .filter((h) => h.status === 'Provisional' && h.date >= s.businessDate && daysBetween(s.businessDate, h.date) <= 10)
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((h) => {
      const r = waiting(s, `hol:${h.id}`);
      const mine = r?.requestedBy === s.user;
      const n = daysBetween(s.businessDate, h.date);
      out.push({
        key: h.id,
        icon: 'holiday',
        title: `Provisional holiday in ${n} ${n === 1 ? 'day' : 'days'}`,
        detail: `${h.name} on ${h.calendar}, ${fWeek(h.date)}`,
        short: `${h.calendar} holiday ${r && !mine ? 'to approve' : r ? 'waiting' : 'to confirm'}`,
        tag: !r ? 'Provisional' : mine ? 'Waiting for approval' : 'Your approval',
        action: !r ? 'Confirm or withdraw' : mine ? 'Open in My Work' : 'Review in My Work',
        to: r ? calPath.approval(r.reference) : null,
        holiday: h.id,
      });
    });
  s.calendars
    .filter((c) => ownsLoading(s, c) && isThin(s, c))
    .forEach((c) => {
      const r = waiting(s, `cal:${c.code}`);
      const load = r?.kind === 'load-year' ? r : null;
      const fix = load ? { label: 'Open in My Work', to: calPath.approval(load.reference) } : fixFor(s, c);
      const to = fDay(loadedTo(s, c));
      out.push({ key: c.code, icon: 'calendar', title: `${c.code} has holidays only to ${to}`, detail: c.name, short: `${c.code} holidays end ${to}`, tag: load ? 'Waiting for approval' : 'Below 18 months', action: fix.label, to: fix.to });
    });
  missingCutoffs(s).forEach((code) => {
    const r = waiting(s, `cutnew:Currency:${code}`);
    out.push({ key: `cut-${code}`, icon: 'cutoff', title: `No cut-off for ${code}`, detail: 'CUTOFF_MISSING: a value date cannot be worked out', short: `No ${code} cut-off`, tag: r ? 'Waiting for approval' : 'Not set', action: r ? 'Open in My Work' : 'Set cut-off', to: r ? calPath.approval(r.reference) : calPath.cutAdd(code) });
  });
  return out;
}

/* ---------- Home › My Work ---------- */
export function useCalTasks() {
  const s = useCal();
  return useMemo(
    () =>
      s.requests.filter(isWaiting).map((r) => ({
        id: `cal-${r.reference}`,
        category: 'calendars',
        ref: r.reference,
        product: `Setup change · ${r.label}`,
        from: 'Calendars',
        to: r.queue.replace(' approval queue', ''),
        user: r.requestedBy,
        submitted: r.at,
        status: 'Submitted',
        path: calPath.approval(r.reference),
      })),
    [s.requests]
  );
}
export function cutTimeText(c, date) {
  const t = timeOn(c, date) ?? c.times[0];
  return t.end ? `${fTime(t.time)} – ${fTime(t.end)}` : fTime(t.time);
}
