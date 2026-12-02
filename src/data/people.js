import { useSyncExternalStore } from 'react';
import { fullName, liveUsers } from './users.js';

/*
 * A person's profile panel (18 Nov 2026): who they are and what they do. Opened by clicking a person's name anywhere
 * (PersonLink); slides in from the right like the Activity panel. Activity, tasks, comments and the calendar are
 * mock data, made the same way for the same name every time, until the user-activity and calendar APIs exist.
 */

/* ---------- which person is open ---------- */
let open = null; // { name }
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const usePersonOpen = () => useSyncExternalStore(subscribe, () => open);
export function openPerson(name) {
  open = name ? { name } : null;
  emit();
}

// the system user behind a name, when there is one
export const userByName = (name) => liveUsers().find((u) => fullName(u).toLowerCase() === String(name).toLowerCase()) ?? null;

/* ---------- deterministic mock data per name ---------- */
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const rng = (seed) => {
  let x = seed || 1;
  return () => {
    x = (x * 1103515245 + 12345) >>> 0;
    return x / 2 ** 32;
  };
};
const pick = (r, list) => list[Math.floor(r() * list.length)];
const ago = (mins) => new Date(Date.now() - mins * 60e3).toISOString();
const ahead = (mins) => new Date(Date.now() + mins * 60e3).toISOString();

const RECORDS = [
  { what: 'LIM-000311 · Bank A Plc counterparty limit', module: 'Limits', to: '/configuration/limits/LIM-000311' },
  { what: 'LIM-000330 · Country limit United Kingdom', module: 'Limits', to: '/configuration/limits/LIM-000330' },
  { what: 'LIM-000345 · FX trading team limit', module: 'Limits', to: '/configuration/limits/LIM-000345' },
  { what: 'LIM-000370 · FX trading book limit', module: 'Limits', to: '/configuration/limits/LIM-000370' },
  { what: 'Breach ALT-000071', module: 'Limit Monitoring', to: '/configuration/limits/monitoring?limit=LIM-000330' },
  { what: 'FX deal validation', module: 'Business Rules', to: '/configuration/business-rules/rules/fx.deal-validation' },
  { what: 'Counterparty product eligibility', module: 'Business Rules', to: '/configuration/business-rules/rules/cpty.product-eligibility' },
  { what: 'TRF-100231 · Settlement transfer', module: 'Settlement', to: '/configuration/settlement/transfers/TRF-100231' },
  { what: 'TRF-100236 · Settlement transfer', module: 'Settlement', to: '/configuration/settlement/transfers/TRF-100236' },
  { what: 'Tenor Codes', module: 'Domain Data', to: '/static-data/domain-manager/domains-values?domain=tenorCode' },
  { what: 'Limit Types', module: 'Domain Data', to: '/static-data/domain-manager/domains-values?domain=limitType' },
  { what: 'Trading Desk', module: 'Desks', to: '/administration/desks/TEAM-001' },
  { what: 'Risk Office', module: 'Desks', to: '/administration/desks/TEAM-003' },
];
// what makes sense to do to each kind of record
const VERBS = {
  Limits: ['Approved', 'Edited', 'Viewed', 'Commented on', 'Submitted for approval', 'Exported', 'Rejected'],
  'Limit Monitoring': ['Acknowledged', 'Escalated', 'Resolved', 'Viewed', 'Saved the resolution of'],
  'Business Rules': ['Ran tests on', 'Edited a decision in', 'Submitted for approval', 'Approved', 'Viewed', 'Simulated'],
  Settlement: ['Released', 'Viewed', 'Commented on', 'Held', 'Approved'],
  'Domain Data': ['Added a value to', 'Edited', 'Approved a change to', 'Viewed'],
  Desks: ['Added a member to', 'Removed a member from', 'Edited', 'Viewed'],
};
const SIGN = ['Signed in', 'Signed in', 'Signed out'];

// what the person did, newest first: { id, action, what, module, to, at }
export function personActivity(name, count = 180) {
  const r = rng(hash(`act-${name}`));
  let t = 9;
  return Array.from({ length: count }, (_, i) => {
    t += 12 + Math.floor(r() * 220);
    if (r() < 0.12) return { id: `pa${i}`, action: pick(r, SIGN), what: '', module: 'Security', to: null, at: ago(t) };
    const rec = pick(r, RECORDS);
    return { id: `pa${i}`, action: pick(r, VERBS[rec.module] ?? ['Viewed']), what: rec.what, module: rec.module, to: rec.to, at: ago(t) };
  });
}

// [title, record] — the record the task is about
const TASKS = [
  ['Review the annual limit for Bank A Plc', 0],
  ['Resolve breach ALT-000071', 4],
  ['Approve the Tenor Code 4M', 9],
  ['Re-run the FX deal validation tests', 5],
  ['Confirm the USD correspondent on TRF-100231', 7],
  ['Update the Risk Office desk members', 12],
  ['Sign off the UK country limit increase', 1],
  ['Release TRF-100236 after the SSI check', 8],
  ['Review the counterparty eligibility decisions', 6],
  ['Close the trading book limit review', 3],
];
// tasks with due dates: overdue, due today, upcoming and done; `next` = the soonest open one
export function personTasks(name) {
  const r = rng(hash(`task-${name}`));
  const days = [-6, -2, 0, 0, 1, 3, 5, 9, -10, -14];
  const shift = hash(name) % 3; // a little different for each person
  const list = TASKS.map(([title, at], i) => {
    const dueIn = days[i] + (days[i] > 0 ? shift : 0);
    const done = dueIn < -8;
    const rec = RECORDS[at];
    return { id: `pt${i}`, title, module: rec.module, to: rec.to, due: ahead(dueIn * 1440 + 600), dueIn, done, by: pick(r, ['Ngozi Okafor', 'Tunde Bakare', 'Omotoyosi Iodeyeyiwa', 'Sarah Ojomo']) };
  });
  const open = list.filter((t) => !t.done).sort((a, b) => a.dueIn - b.dueIn);
  const next = open.find((t) => t.dueIn >= 0) ?? open[0] ?? null;
  return { list: [...open, ...list.filter((t) => t.done)], next };
}

const COMMENT_TEXTS = [
  'Checked against the source documents, all good from my side.',
  'Please confirm the settlement details with Operations before this goes live.',
  'Approved in principle. Let’s review again at month-end.',
  'Can we double-check the effective date? Treasury expects it from next week.',
  'Updated after the call with the counterparty this morning.',
  'The figures here don’t match the morning report; looking into it.',
  'Flagging for the final sign-off.',
  'Usage is back under the warning level after the maturities today.',
];
export function personComments(name) {
  const r = rng(hash(`com-${name}`));
  let t = 40;
  return Array.from({ length: 16 }, (_, i) => {
    t += 90 + Math.floor(r() * 900);
    const rec = pick(r, RECORDS);
    return { id: `pc${i}`, text: pick(r, COMMENT_TEXTS), what: rec.what, module: rec.module, to: rec.to, at: ago(t) };
  });
}

/* ---------- the calendar: connect Google or Outlook, then a week's agenda ---------- */
const connected = new Map(); // name → 'Google Calendar' | 'Microsoft Outlook'
const calListeners = new Set();
export const useCalendar = (name) =>
  useSyncExternalStore(
    (l) => (calListeners.add(l), () => calListeners.delete(l)),
    () => connected.get(name) ?? null
  );
export function connectCalendar(name, provider) {
  if (provider) connected.set(name, provider);
  else connected.delete(name);
  calListeners.forEach((l) => l());
}
const MEETINGS = ['Treasury morning call', 'ALCO', 'Limit review: Bank A Group', '1:1 with Head of Risk', 'Settlement cut-off check', 'Business rules walkthrough', 'Counterparty call: Citibank', 'Month-end close prep', 'Desk huddle'];
const PLACES = ['Teams', 'Board room', 'Google Meet', 'Desk 4', 'Zoom', 'Treasury floor'];
// the next 7 days: [{ day (ISO date), events: [{ id, start, end, title, place }] }]
export function personAgenda(name) {
  const r = rng(hash(`cal-${name}`));
  const out = [];
  for (let d = 0; d < 7; d += 1) {
    const date = new Date();
    date.setDate(date.getDate() + d);
    if (date.getDay() === 0 || date.getDay() === 6) continue;
    const n = 1 + Math.floor(r() * 3);
    const hours = [...new Set(Array.from({ length: n }, () => 8 + Math.floor(r() * 9)))].sort((a, b) => a - b);
    out.push({
      day: date.toISOString().slice(0, 10),
      events: hours.map((h, i) => ({ id: `ev${d}-${i}`, start: `${String(h).padStart(2, '0')}:${r() < 0.5 ? '00' : '30'}`, end: `${String(h + 1).padStart(2, '0')}:00`, title: pick(r, MEETINGS), place: pick(r, PLACES) })),
    });
  }
  return out;
}
