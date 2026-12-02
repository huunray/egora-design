// Accrual Engine — React binding over state.js. Every action goes through act(); a result with `error` leaves state as is.
import { useMemo, useSyncExternalStore } from 'react';
import { createStore } from '../messaging/common.js';
import * as S from './state.js';
import { ACCRUALS_BASE } from './config.js';
import { CURRENT_USER } from '../mockData.js';
import { todayIso } from '../../utils/format.js';

// the engine runs on the app's business date (the top bar) as the signed-in user
const seed = () => S.seedState({ today: todayIso(), user: CURRENT_USER.name });
export const accrualStore = createStore(seed());
export const useAccruals = () => useSyncExternalStore(accrualStore.subscribe, accrualStore.get);

const current = () => S.setBusinessDate(accrualStore.get(), todayIso());
function act(fn, ...args) {
  const { state, result } = fn(current(), ...args);
  if (!result?.error) accrualStore.set(state);
  return result;
}
export const actions = {
  runEod: () => act(S.runEod),
  // the Daily Run page shows progress first (in the Last Run box): prepare the run without saving it, then commit it when the animation ends
  prepareRun: () => S.runEod(current()),
  commit: (state) => accrualStore.set(state),
  rerunLastDate: () => act(S.rerunLastDate),
  prepareRerun: () => S.rerunLastDate(current()),
  publishFixing: (f) => act(S.publishFixing, f),
  createComponent: (spec) => act(S.createComponent, spec),
  requestAmendment: (cid, change, reason) => act(S.requestAmendment, cid, change, reason),
  requestSuspend: (cid, reason) => act(S.requestStatus, cid, 'SUSPEND', reason),
  requestReinstate: (cid, reason) => act(S.requestStatus, cid, 'REINSTATE', reason),
  approve: (id, note) => act(S.decide, id, true, note),
  decline: (id, note) => act(S.decide, id, false, note),
  lockPeriod: (month) => act(S.lockPeriod, month),
  setFxClosing: (rate) => act(S.setFxClosing, rate),
  reset: () => accrualStore.set(seed()),
};

export const componentPath = (id) => `${ACCRUALS_BASE}/components/${id}`;
export const approvalPath = (id) => `${ACCRUALS_BASE}/approvals/${id}`;
export const findComponent = (id) => accrualStore.get().components.find((c) => c.id === id) ?? null;
export const findApproval = (id) => accrualStore.get().approvals.find((a) => a.id === id) ?? null;
export const actorName = (s) => s.user;

const KIND_LABEL = { AMEND: 'Amendment', SUSPEND: 'Suspension (non-accrual)', REINSTATE: 'Reinstatement' };
export const kindLabel = (k) => KIND_LABEL[k] ?? k;

// Home › My Work: every pending accrual request (amendment, suspension, reinstatement) for a checker other than the requester
export function useAccrualTasks() {
  const s = useAccruals();
  return useMemo(
    () =>
      s.approvals
        .filter((a) => a.status === 'PENDING')
        .map((a) => {
          const c = s.components.find((x) => x.id === a.cid);
          return {
            id: `acc-${a.id}`,
            category: 'accruals',
            ref: c?.instrument ?? a.cid,
            product: `${kindLabel(a.kind)} · ${c?.name ?? a.cid}`,
            from: 'Finance',
            to: 'Checker',
            user: a.requestedBy,
            submitted: a.requestedAt,
            status: 'Submitted',
            path: approvalPath(a.id),
          };
        }),
    [s.approvals, s.components]
  );
}

export * from './state.js';
