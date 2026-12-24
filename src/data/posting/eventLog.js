/*
 * Posting › Event log (22 Dec 2026): every treasury event the posting engine received, newest first.
 * Each event keeps what it carried (trading book, event, deal, named amounts, counterparty type, deal direction,
 * how it settles) and what happened in each accounting book (simulate.js, worked out when it arrived).
 * Mock data in the browser until the posting service exists; "today" is the business date.
 */
import { useSyncExternalStore } from 'react';
import { todayIso } from '../../utils/format.js';
import { findAccEvent, tradingBookName } from '../accEvents.js';
import { POSTING_BASE } from './reference.js';
import { simulate, statusOf } from './simulate.js';

export const EVENT_LOG_STATUSES = ['Posted', 'Pending approval', 'Exception'];
export const EVENT_SOURCES = ['Deals', 'Valuation run', 'Credit risk', 'Accrual run', 'Cash flow engine', 'Posted by hand'];
export const LOG_PATH = `${POSTING_BASE}/log`;
export const LOG_NEW_PATH = `${POSTING_BASE}/log/new`;
export const logPath = (id) => `${POSTING_BASE}/log/${encodeURIComponent(id)}`;

// [minutes before 10:40 today, event, source, trading book, deal, amount, counterparty type, direction, settles, customer account]
const ROWS = [
  [1, 'Nominal', 'Deals', 'TBK000098', 'MM2026/0000017', 50000000, 'Corporate', 'Liability', 'customer', '0345678912'],
  [4, 'Fee', 'Deals', 'TBK000124', 'FX2026/0000032', 150000, 'Bank', 'Asset', 'nostro'],
  [7, 'Nominal', 'Deals', 'TBK000123', 'MM2026/0000016', 250000000, 'Bank', 'Asset', 'nostro'],
  [9, 'MTM', 'Valuation run', 'TBK000079', 'IR2026/0000004', 33854.19, 'Bank', 'Asset', 'nostro'],
  [11, 'Impairment', 'Credit risk', 'TBK000123', 'MM2026/0000015', 250000, 'Corporate', 'Asset', 'nostro'],
  [18, 'Accrual', 'Accrual run', 'TBK000123', 'MM2026/0000014', 1369863.01, 'Bank', 'Asset', 'nostro'],
  [26, 'InterestSettled', 'Deals', 'TBK000120', 'FI2026/0000021', 12500000, 'Government', 'Asset', 'nostro'],
  [34, 'Accrual', 'Accrual run', 'TBK000090', 'FI2026/0000019', 821917.81, 'Government', 'Asset', 'nostro'],
  [41, 'Maturity', 'Cash flow engine', 'TBK000097', 'MM2026/0000009', 100000000, 'Corporate', 'Asset', 'customer', '0112233445'],
  [57, 'FXReval', 'Valuation run', 'TBK000082', 'FX2026/0000029', 4210500, 'Corporate', 'Asset', 'nostro'],
  [68, 'Amortization', 'Accrual run', 'TBK000086', 'TB2026/0000011', 2740000, 'Government', 'Asset', 'nostro'],
  [83, 'WHT', 'Deals', 'TBK000090', 'FI2026/0000018', 1250000, 'Government', 'Asset', 'nostro'],
];

const stamp = (mins) => {
  const t = 10 * 60 + 40 - mins;
  return `${todayIso()}T${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}:00`;
};
const nowStamp = () => {
  const d = new Date();
  return `${todayIso()}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
};

// an event as it is kept: what it carried, and what the engine did with it
const record = (id, at, source, v) => {
  const sim = simulate(v);
  return { id, at, source, ...v, sim, status: statusOf(sim) };
};

const seed = () =>
  ROWS.map(([mins, event, source, tradingBook, deal, amount, cptyType, direction, settles, account = ''], i) => {
    const names = findAccEvent(event)?.amounts.map((a) => a.name) ?? [];
    const amounts = Object.fromEntries(names.map((n, j) => [n, j === 0 ? amount : Math.round(amount * 0.48)]));
    return record(`EVT-${String(242 - i).padStart(6, '0')}`, stamp(mins), source, { tradingBook, event, deal, amounts, cptyType, direction, settles, account });
  });

let state = null;
const get = () => (state ??= seed());
const subs = new Set();
const subscribe = (fn) => (subs.add(fn), () => subs.delete(fn));
export const useEventLog = () => useSyncExternalStore(subscribe, get);
export const eventLogSnapshot = get;
export const findLogEvent = (id) => get().find((e) => e.id === id) ?? null;

/* Post an event by hand: kept with the engine's result at the moment it was posted */
export function postEvent(v) {
  const last = Math.max(...get().map((e) => Number(e.id.slice(4))));
  const amounts = Object.fromEntries(Object.entries(v.amounts).map(([k, x]) => [k, Number(x) || 0]));
  const e = record(`EVT-${String(last + 1).padStart(6, '0')}`, nowStamp(), 'Posted by hand', { ...v, deal: v.deal.trim(), amounts, account: v.settles === 'customer' ? v.account : '' });
  state = [e, ...get()];
  subs.forEach((fn) => fn());
  return e;
}

export const eventTypeName = (key) => findAccEvent(key)?.name ?? key;
export const firstAmount = (e) => Object.values(e.amounts ?? {})[0] ?? 0;
export const eventBookName = (e) => tradingBookName(e.tradingBook);
export const eventResult = (e) =>
  e.sim.exceptions
    ? `${e.sim.exceptions} exception${e.sim.exceptions === 1 ? '' : 's'}`
    : e.sim.journals
      ? `${e.sim.journals} journal${e.sim.journals === 1 ? '' : 's'}`
      : 'Nothing to post';
export const isToday = (e) => e.at.slice(0, 10) === todayIso();
