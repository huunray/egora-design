// Notifications — React binding over state.js. Every action goes through act(); a result with `error` leaves state as is.
import { useMemo, useSyncExternalStore } from 'react';
import { createStore } from '../messaging/common.js';
import * as S from './state.js';
import { APPROVAL_KINDS, NOTIFY_BASE } from './config.js';
import { CURRENT_USER } from '../mockData.js';
import { todayIso } from '../../utils/format.js';

const seed = () => S.seedState({ today: todayIso(), user: CURRENT_USER.name });
export const notifyStore = createStore(seed());
export const useNotify = () => useSyncExternalStore(notifyStore.subscribe, notifyStore.get);

function act(fn, ...args) {
  const { state, result } = fn(notifyStore.get(), ...args);
  if (!result?.error) notifyStore.set(state);
  return result;
}

export const notifyActions = {
  createTemplate: (spec) => act(S.createTemplate, spec),
  createType: (spec) => act(S.createType, spec),
  changeType: (code, change, patch) => act(S.changeType, code, change, patch),
  saveTemplate: (key, patch) => act(S.saveTemplate, key, patch),
  markPreviewed: (key) => act(S.markPreviewed, key),
  testSend: (key, channels, opts) => act(S.testSend, key, channels, opts),
  submitTemplate: (key) => act(S.submitTemplate, key),
  retireTemplate: (key, reason) => act(S.retireTemplate, key, reason),
  createRule: (spec) => act(S.createRule, spec),
  saveRule: (id, patch) => act(S.saveRule, id, patch),
  saveSchedule: (id, patch) => act(S.saveSchedule, id, patch),
  changeMilestoneDate: (id, date, why) => act(S.changeMilestoneDate, id, date, why),
  stopMilestone: (id, reason) => act(S.stopMilestone, id, reason),
  resend: (nid, opts) => act(S.resend, nid, opts),
  cancel: (nid, reason) => act(S.cancelNotification, nid, reason),
  acknowledge: (nid) => act(S.acknowledge, nid),
  requestAckOnBehalf: (nid, opts) => act(S.requestAckOnBehalf, nid, opts),
  requestBulkResend: (opts) => act(S.requestBulkResend, opts),
  markRead: (nid, read) => act(S.markRead, nid, read),
  markAllRead: () => act(S.markAllRead),
  setConsent: (cid, ch, v, marketing) => act(S.setConsent, cid, ch, v, marketing),
  setTopics: (cid, topics) => act(S.setTopics, cid, topics),
  setPrefs: (cid, prefs) => act(S.setPrefs, cid, prefs),
  unsubscribeAll: (cid) => act(S.unsubscribeAll, cid),
  liftSuppression: (id, reason) => act(S.liftSuppression, id, reason),
  createAudience: (spec) => act(S.createAudience, spec),
  createCampaign: (spec) => act(S.createCampaign, spec),
  testSendCampaign: (id) => act(S.testSendCampaign, id),
  submitCampaign: (id) => act(S.submitCampaign, id),
  setCampaignState: (id, next, reason) => act(S.setCampaignState, id, next, reason),
  pickWinner: (id, key) => act(S.pickWinner, id, key),
  saveBrandKit: (patch, note) => act(S.saveBrandKit, patch, note),
  setSetting: (patch) => act(S.setSetting, patch),
  toggleKill: (kind, id, note) => act(S.toggleKill, kind, id, note),
  claim: (id) => act(S.claimApproval, id),
  approve: (id, note) => act(S.decide, id, true, note),
  reject: (id, note) => act(S.decide, id, false, note),
  sendBack: (id, note) => act(S.decide, id, false, note, true),
  // the day-to-day flow
  resendMessage: (id, opts) => act(S.resendMessage, id, opts),
  bulkResend: () => act(S.bulkResend),
  sendAdhoc: (spec) => act(S.sendAdhoc, spec),
  ack: (id, kind, text) => act(S.ackAction, id, kind, text),
  emailCounterparty: (id, spec) => act(S.emailCounterparty, id, spec),
  changeDealDate: (id, date) => act(S.changeDealDate, id, date),
  closeDeal: (id, reason) => act(S.closeDeal, id, reason),
  submitSchedule: (spec) => act(S.submitSchedule, spec),
  submitNonProduct: (spec, change) => act(S.submitNonProduct, spec, change),
  submitTemplateChange: (spec) => act(S.submitTemplateChange, spec),
  saveCampaignDraft: (spec) => act(S.saveCampaign, spec),
  campaign: (id, kind) => act(S.campaignAction, id, kind),
  readInapp: (id) => act(S.readInapp, id),
  reset: () => notifyStore.set(seed()),
};

/* ---------- paths ---------- */
export const notifyPath = {
  overview: `${NOTIFY_BASE}/overview`,
  log: `${NOTIFY_BASE}/log`,
  logTab: (tab, q) => `${NOTIFY_BASE}/log${tab ? `?tab=${tab}` : ''}${q ? `${tab ? '&' : '?'}q=${encodeURIComponent(q)}` : ''}`,
  adhoc: `${NOTIFY_BASE}/adhoc`,
  newAdhoc: `${NOTIFY_BASE}/adhoc/new`,
  nonProduct: `${NOTIFY_BASE}/non-product`,
  newNonProduct: `${NOTIFY_BASE}/non-product/new`,
  editNonProduct: (id) => `${NOTIFY_BASE}/non-product/${id}`,
  newSchedule: `${NOTIFY_BASE}/schedules/new`,
  editCampaign: (id) => `${NOTIFY_BASE}/campaigns/${id}/edit`,
  centre: `${NOTIFY_BASE}/centre`,
  templates: `${NOTIFY_BASE}/templates`,
  template: (key) => `${NOTIFY_BASE}/templates/${encodeURIComponent(key)}`,
  newTemplate: `${NOTIFY_BASE}/templates/new`,
  types: `${NOTIFY_BASE}/types`,
  newType: `${NOTIFY_BASE}/types/new`,
  type: (code) => `${NOTIFY_BASE}/types/${encodeURIComponent(code)}`,
  brand: `${NOTIFY_BASE}/branding`,
  brandEdit: (ch) => `${NOTIFY_BASE}/branding/${ch}`,
  rules: `${NOTIFY_BASE}/rules`,
  rule: (id) => `${NOTIFY_BASE}/rules/${id}`,
  newRule: `${NOTIFY_BASE}/rules/new`,
  schedules: `${NOTIFY_BASE}/schedules`,
  schedule: (id) => `${NOTIFY_BASE}/schedules/${id}`,
  campaigns: `${NOTIFY_BASE}/campaigns`,
  campaign: (id) => `${NOTIFY_BASE}/campaigns/${id}`,
  newCampaign: `${NOTIFY_BASE}/campaigns/new`,
  audiences: `${NOTIFY_BASE}/audiences`,
  settings: `${NOTIFY_BASE}/settings`,
  approval: (id) => `${NOTIFY_BASE}/approvals/${id}`,
};

/* ---------- lookups ---------- */
export const findType = (code) => notifyStore.get().types.find((t) => t.code === code) ?? null;
export const findTemplate = (key) => notifyStore.get().templates.find((t) => t.key === key) ?? null;
export const findRule = (id) => notifyStore.get().rules.find((r) => r.id === id) ?? null;
export const findSchedule = (id) => notifyStore.get().schedules.find((x) => x.id === id) ?? null;
export const findCampaign = (id) => notifyStore.get().cmps.find((c) => c.id === id) ?? null;
export const findNonProduct = (id) => notifyStore.get().nonProduct.find((t) => t.id === id) ?? null;
export const findApproval = (id) => notifyStore.get().approvals.find((a) => a.id === id) ?? null;

// the signed-in user's notification centre: in-app items addressed to them, newest first
export function useMyNotifications() {
  const s = useNotify();
  return useMemo(() => s.notifications.filter((n) => n.recipient.kind === 'Staff' && n.recipient.name === s.user && n.messages.some((m) => m.channel === 'INAPP')).map((n) => ({ ...n, read: Boolean(s.inbox[n.id]?.read) })), [s.notifications, s.inbox, s.user]);
}
export const useUnreadCount = () => useNotify().inapp.filter((m) => !m.read).length;

// Home › My Work: every pending Notifications request for a checker other than the requester
export function useNotifyTasks() {
  const s = useNotify();
  return useMemo(
    () =>
      s.approvals
        .filter((a) => a.status === 'PENDING')
        .map((a) => ({
          id: `ntf-${a.id}`,
          category: 'notifications',
          ref: a.id,
          product: `${APPROVAL_KINDS[a.kind] ?? a.kind} · ${a.summary}`,
          from: 'Notifications',
          to: 'Checker',
          user: a.requestedBy,
          submitted: a.requestedAt,
          status: 'Submitted',
          path: notifyPath.approval(a.id),
        })),
    [s.approvals]
  );
}

export * from './state.js';
