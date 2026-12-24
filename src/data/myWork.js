import { useSyncExternalStore } from 'react';
import { DEALS } from './mockData.js';
import { MATURING, SETTLEMENTS_TODAY, isWaiting, ngn } from './dashboardData.js';
import { scheduleFor } from './eodOps.js';

/*
 * Home › My Work: what needs the signed-in user, what they left half-done, what's coming up, and their
 * own activity. Workflow items come from the live stores; the rest is repeatable sample data (times are
 * relative to now) until the API exists. Picking up and settling are kept for the page load.
 */

const MIN = 60e3;
const HOUR = 60 * MIN;
const ago = (ms) => new Date(Date.now() - ms).toISOString();

let state = { picked: [], settled: [] };
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const set = (patch) => {
  state = { ...state, ...patch };
  emit();
};
export const useMyWork = () => useSyncExternalStore(subscribe, () => state);
export const myWorkStore = {
  pickUp: (id) => !state.picked.includes(id) && set({ picked: [...state.picked, id] }),
  settle: (id) => !state.settled.includes(id) && set({ settled: [...state.settled, id] }),
};

/* ---------- tasks other people gave me ---------- */

export const ASSIGNMENTS = [
  { id: 'as-recon', by: 'Sarah Ojomo', title: 'Reconcile USD nostro breaks', detail: '3 unmatched items · Citibank New York', at: ago(25 * MIN) },
  { id: 'as-limit', by: 'Chinedu Okafor', title: 'Review Zenith Bank limit increase', detail: '91% of the ₦4.5B limit used', at: ago(42 * MIN) },
];

// things I started and didn't finish
export const DRAFTS = [
  { id: 'dr-deal', kind: 'deal', title: 'FX Spot deal', detail: 'Access Bank Plc · USD 1,250,000', progress: 0.6, step: '4 of 7 sections', at: ago(2 * HOUR), to: '/operation/my-deals/new' },
  { id: 'dr-batch', kind: 'batch', title: 'Batch upload', detail: 'Treasury Bills · 24 rows checked', progress: 0.85, step: 'Ready to submit', at: ago(20 * HOUR), to: '/operation/batch-deals/new' },
];

/* ---------- needs my attention ---------- */

// minutes left on each waiting item's approval SLA, in queue order (negative: breached)
const SLA_LEFT = [-25, 38, 75, 190, 310, 420, 560, 700, 840, 980];
const CUT_OFFS = ['12:00', '14:00', '15:30'];
export const SLA_RISK_MIN = 90;

const atToday = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};

/**
 * Every item that needs the user, most urgent first.
 * kind: 'sla' (approval SLA breached or under 90 min) | 'approval' | 'due' (settles today) | 'exception' (an open rate exception) | 'returned' | 'assigned'
 * Blocking rate exceptions come first, warnings after today's settlements, information last but one.
 */
const EXC_RANK = { BLOCKING: -1000, WARNING: 150, INFO: 250 };
export function attentionItems(tasks, { picked, settled }, exceptions = []) {
  const waiting = tasks.filter(isWaiting).map((t, i) => {
    const left = SLA_LEFT[i % SLA_LEFT.length];
    return { id: t.id, kind: left <= SLA_RISK_MIN ? 'sla' : 'approval', task: t, title: t.product, ref: t.ref, by: t.user, meta: `${t.from} → ${t.to}`, left, rank: left };
  });
  const due = SETTLEMENTS_TODAY.slice(0, CUT_OFFS.length)
    .map((s, i) => ({ id: `due-${s.ref}`, kind: 'due', title: `Settle with ${s.counterparty}`, ref: s.ref, amount: s.amount, currency: s.currency, cutOff: CUT_OFFS[i], rank: 100 + i }))
    .filter((d) => !settled.includes(d.id));
  const returned = [
    ...tasks.filter((t) => t.status === 'Rejected').map((t) => ({ id: t.id, kind: 'returned', task: t, title: t.product, ref: t.ref, by: t.user, meta: `Returned to ${t.to}`, rank: 200 })),
    { id: 'rt-ntb', kind: 'returned', title: 'Treasury Bill purchase', ref: 'NTB2026/0000812', by: 'Grace Williams', meta: 'Settlement account doesn’t match the trading book', at: ago(19 * HOUR), rank: 201 },
  ];
  const exc = exceptions.map((e, i) => ({ ...e, ref: e.id, kind: 'exception', rank: (EXC_RANK[e.cls] ?? 150) + i / 100 }));
  const assigned = ASSIGNMENTS.map((a, i) => ({ ...a, kind: 'assigned', meta: a.detail, picked: picked.includes(a.id), rank: 300 + i }));
  return [...waiting, ...due, ...exc, ...returned, ...assigned].sort((a, b) => a.rank - b.rank || (a.kind === 'approval') - (b.kind === 'approval'));
}

/* ---------- what's coming up ---------- */

const hhmm = (sec) => `${String(Math.floor(sec / 3600) % 24).padStart(2, '0')}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}`;
// today at that time, or tomorrow when it has passed
const nextAt = (time) => {
  const d = atToday(time);
  if (d < new Date()) d.setDate(d.getDate() + 1);
  return d;
};
const onDay = (iso, time) => new Date(`${iso}T${time}:00`);

// when the next end-of-day run starts
export const nextEod = () => nextAt(hhmm(scheduleFor('EOD').start));

export function comingUp() {
  const settleTotal = SETTLEMENTS_TODAY.reduce((t, s) => t + ngn(s.amount, s.currency), 0);
  const [m1, m2] = MATURING;
  return [
    { id: 'cu-cutoff', icon: 'clock', hue: 4, tag: 'Critical', title: 'Interbank settlement cut-off', detail: `${SETTLEMENTS_TODAY.length} settlements still to clear`, amount: settleTotal, currency: 'NGN', party: 'NIBSS · RTGS', at: nextAt('15:30'), to: '/operation/my-deals' },
    { id: `cu-${m1.ref}`, icon: 'layers', hue: 2, tag: 'Scheduled', title: `${m1.product} matures`, detail: m1.ref, amount: m1.amount, currency: m1.currency, party: m1.counterparty, at: onDay(m1.date, '12:00'), to: '/operation/my-deals' },
    { id: `cu-${m2.ref}`, icon: 'file', hue: 3, tag: 'Scheduled', title: `${m2.product} matures`, detail: m2.ref, amount: m2.amount, currency: m2.currency, party: m2.counterparty, at: onDay(m2.date, '10:00'), to: '/operation/my-deals' },
  ].sort((a, b) => a.at - b.at);
}

/* ---------- how the business is doing ---------- */

const GROUPS = [
  { label: 'Money market', products: ['SDF Placement', 'Interbank Call', 'Money Market Placement', 'Fixed Deposit', 'Repo Agreement', 'Commercial Paper', 'Treasury Bill'] },
  { label: 'Fixed income', products: ['FGN Bond', 'Bond', 'Mutual Fund'] },
  { label: 'FX & derivatives', products: ['FX Spot', 'FX Forward', 'Swap'] },
];

// what's still outstanding on open deals, in naira, by book
export function exposure() {
  const open = DEALS.filter((d) => d.balance > 0 && d.status !== 'Liquidated' && d.status !== 'Matured');
  const groups = GROUPS.map((g) => {
    const rows = open.filter((d) => g.products.includes(d.product));
    return { label: g.label, deals: rows.length, value: rows.reduce((t, d) => t + ngn(d.balance, d.currency), 0) };
  });
  const total = groups.reduce((t, g) => t + g.value, 0);
  return { total, deals: open.length, groups: groups.map((g) => ({ ...g, share: g.value / (total || 1) })) };
}

export const PERIODS = [
  { value: 'today', label: 'Today', vs: 'yesterday' },
  { value: 'week', label: 'This week', vs: 'last week' },
  { value: 'month', label: 'This month', vs: 'last month' },
];

export const THROUGHPUT = {
  today: { onTime: 98.5, processed: 68, delta: 4, turnaround: 42, breaches: 1, rework: 2.4 },
  week: { onTime: 97.9, processed: 341, delta: 22, turnaround: 47, breaches: 4, rework: 2.9 },
  month: { onTime: 96.8, processed: 1412, delta: 86, turnaround: 51, breaches: 13, rework: 3.4 },
};
export const SLA_TARGET = 95;

export const INCOME = {
  today: { parts: [38.6e6, 12.4e6, 4.1e6], delta: 6.2e6, target: 0.62 },
  week: { parts: [184.2e6, 51.7e6, 19.3e6], delta: 21.5e6, target: 0.71 },
  month: { parts: [742.9e6, 208.4e6, 77.6e6], delta: -18.3e6, target: 0.88 },
};
export const INCOME_PARTS = ['Interest income', 'Trading gains', 'Fees & commissions'];
