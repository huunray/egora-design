/*
 * Static Data › Rate Engine — state, actions and the reviews it sends to Home › My Work.
 * The engine (engine.js) is pure; every action here clones the state, runs the engine and publishes the result.
 * The rates clock starts at 10:30 on the business date; the demonstration controls move it.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { createStore } from '../messaging/common.js';
import { CURRENT_USER } from '../mockData.js';
import { todayIso } from '../../utils/format.js';
import * as E from './engine.js';
import { EXC_CLASS, EXC_TYPES, fDay, ratePath } from './config.js';

const startDate = () => {
  let d = todayIso();
  while (!E.isBusinessDay(d)) d = E.addDays(d, -1);
  return d;
};
export const rateStore = createStore(E.seedState(startDate(), CURRENT_USER.name));
export const useRates = () => useSyncExternalStore(rateStore.subscribe, rateStore.get);

// run an engine action on a copy; `pick` finds the record to act on inside the copy
function act(fn) {
  const s = structuredClone(rateStore.get());
  const out = fn(s) ?? { ok: true };
  if (!out.error && !out.errors) rateStore.set(s);
  return out;
}
const fx = (s, id) => E.fixingById(s, id);
const ex = (s, id) => s.exceptions.find((e) => e.id === id);

export const rates = {
  collect: (id) => act((s) => E.collect(s, fx(s, id), { hold: true })),
  publish: (id) => act((s) => E.publishCollected(s, fx(s, id))),
  collectDue: () => act((s) => E.collectDue(s)),
  approve: (id) => act((s) => E.approveFixing(s, fx(s, id))),
  reject: (id) => act((s) => E.rejectFixing(s, fx(s, id))),
  manual: (id, v) => act((s) => E.manualFixing(s, fx(s, id), v)),
  carry: (id) => act((s) => E.carryPrevious(s, fx(s, id))),
  announce: (key, v) => act((s) => E.enterNewRate(s, key, v)),
  requestCorrection: (id, v) => act((s) => E.requestCorrection(s, fx(s, id), v)),
  approveCorrection: (id) => act((s) => E.approveCorrection(s, fx(s, id))),
  declineCorrection: (id) => act((s) => E.declineCorrection(s, fx(s, id))),
  submitType: (draft, isNew) => act((s) => E.submitType(s, draft, isNew)),
  decideType: (key, approve) => act((s) => E.decideType(s, key, approve)),
  setMargin: (segment, value) => act((s) => void (s.margins[segment] = Number(value))),
  proposeBoard: () => act((s) => E.proposeBoard(s)),
  decideBoard: (id, approve) => act((s) => E.decideBoard(s, s.board.find((b) => b.id === id), approve)),
  issueQuote: (q) => act((s) => E.issueQuote(s, q)),
  useQuote: (ref) => act((s) => E.useQuote(s, ref)),
  acknowledge: (id) => act((s) => E.acknowledge(s, ex(s, id))),
  own: (id) => act((s) => E.takeOwnership(s, ex(s, id))),
  note: (id, text) => act((s) => E.addNote(s, ex(s, id), text)),
  setCondition: (src, cond) => act((s) => E.setCondition(s, src, cond)),
  advance: (min) => act((s) => E.advance(s, min)),
  nextDay: () => act((s) => E.nextDay(s)),
  reset: () => rateStore.set(E.seedState(startDate(), CURRENT_USER.name)),
};

/* ---------- what waits for review ---------- */
export const pendingFixings = (s) => s.fixings.filter((f) => f.status === 'PENDING_APPROVAL' || f.correction);
export const openExceptions = (s) => s.exceptions.filter(E.isOpen);
export const useFixingBadge = () => pendingFixings(useRates()).length;
export const useExceptionBadge = () => openExceptions(useRates()).length;

// Home › My Work › Needs your attention: every open rate exception, blocking ones first
export function useRateExceptions() {
  const s = useRates();
  return useMemo(
    () =>
      openExceptions(s).map((e) => ({
        id: e.id,
        cls: e.cls,
        clsLabel: EXC_CLASS[e.cls]?.[0] ?? e.cls,
        title: `${EXC_TYPES[e.type]?.label ?? e.type} · ${E.SOURCES.some((x) => x.key === e.subject) ? E.sourceName(e.subject) : E.instName(s, e.subject)}`,
        meta: e.status === 'ACKNOWLEDGED' ? `Rates · acknowledged${e.owner ? ` by ${e.owner}` : ''}` : 'Rates · open',
        path: ratePath.exception(e.id),
      })),
    [s]
  );
}

// Home › My Work: every item waiting for a second person; deciding there is the same as deciding on the record
export function useRateTasks() {
  const s = useRates();
  return useMemo(() => {
    const task = (id, product, user, submitted, path) => ({ id: `rate-${id}`, category: 'rates', ref: id, product, from: 'Rates', to: 'Treasury approver', user, submitted, status: 'Submitted', path });
    return [
      ...pendingFixings(s).map((f) =>
        f.correction
          ? task(f.id, `Correction · ${E.instName(s, f.inst)} ${fDay(f.date)}`, f.correction.requestedBy, f.correction.at, ratePath.fixing(f.id))
          : task(f.id, `${f.kind === 'manual' ? 'Manual fixing' : f.kind === 'carry' ? 'Carry' : f.kind === 'announce' ? 'New rate' : 'Fixing'} · ${E.instName(s, f.inst)} ${fDay(f.date)}`, f.requestedBy, f.at, ratePath.fixing(f.id))
      ),
      ...s.types.filter((t) => t.state === 'PENDING' || t.pending).map((t) => task(t.key, `${t.pending ? 'Rate type change' : 'New rate type'} · ${t.name || t.key}`, t.pending?.requestedBy ?? t.requestedBy, t.pending?.at ?? t.requestedAt, ratePath.type(t.key))),
      ...s.board.filter((b) => b.status === 'Pending approval').map((b) => task(b.id, 'Board rate proposal · USD/NGN', b.proposedBy, b.effective, ratePath.board(b.id))),
    ];
  }, [s]);
}
