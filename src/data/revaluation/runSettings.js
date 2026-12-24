import { useSyncExternalStore } from 'react';
import { RATE_SETS, defaultEntity, settingsFor as mdSettingsFor } from '../marketData/defs.js';
import { rateSetLabel, rvSettingsFor } from './defs.js';

/*
 * The Revaluation settings (17 Dec 2026): one bank-wide set, opened from the Settings button on the Revaluation
 * Monitor in a slide-in. Save keeps a draft; Submit for approval puts the change up for a checker, the monitor shows
 * an amber banner and the slide-in is locked until it is approved or rejected. For the demo the signed-in user may
 * approve their own change. An approved change takes effect from the next business day (REV-011), so today's run is
 * not affected.
 */
export const RUN_FIELDS = [
  { key: 'trigger', label: 'Run Trigger', type: 'select', options: ['After official curves are built', 'At a set time'], info: 'What starts the daily revaluation: as soon as the official curves are built, or at a fixed time.' },
  { key: 'latestStart', label: 'Latest Start Time', type: 'time', info: 'The latest time the revaluation begins. If curves are late or one failed, it still starts at this time and applies the rule for deals that cannot be valued, so end-of-day is not held up.' },
  { key: 'cannotValue', label: 'Deal Cannot Be Valued', type: 'select', options: ['Keep last value, flag it', 'Leave unvalued and raise exception'], info: 'What the run does with a deal it cannot value today: keep the last value and flag it for Middle Office, or leave it unvalued and raise an exception.' },
  { key: 'escalate', label: 'Escalate After (BD)', type: 'num', min: 1, max: 10, unit: 'business days', info: 'How many business days a deal may stay on a kept, last-known value before the Market Data Owner and Finance are alerted. 1 to 10.' },
  { key: 'fxReval', label: 'FX Revaluation', type: 'select', options: ['On, daily', 'On, month-end', 'Off'], info: 'Whether deals and positions in a foreign currency are translated into naira, and how often. The difference posts as an FX gain or loss.' },
  { key: 'fxRate', label: 'FX Revaluation Rate', type: 'select', options: RATE_SETS.map((s) => ({ value: s, label: rateSetLabel(s) })), info: 'The rate set that converts foreign currency balances into naira; usually the OFFICIAL closing rates. It changes the FX gains or losses posted.' },
  { key: 'manualLevel', label: 'Level for Manual Prices', type: 'select', options: ['Level 3', 'Level 2'], info: 'The fair value level given to a security valued from a manually entered price. It shows on the valuation and in the IFRS 13 disclosure.' },
  { key: 'history', label: 'Snapshot History (years)', type: 'num', min: 5, max: 30, unit: 'years', info: 'How many years of revaluation snapshots are kept: each run’s values, inputs and results per deal. 5 to 30.' },
  { key: 'onCorrection', label: 'On Market Data Correction', type: 'ro', info: 'What happens when market data is corrected after the run. Set in Market Data Governance.' },
  { key: 'postingRules', label: 'Posting Rules', type: 'ro', info: 'Where the revaluation adjustments post. Set per accounting book in Accounting and Posting.' },
];
export const RUN_GROUPS = [
  { title: 'Run', keys: ['trigger', 'latestStart', 'cannotValue', 'escalate'] },
  { title: 'Prices and FX', keys: ['fxReval', 'fxRate', 'manualLevel', 'history'] },
  { title: 'Set elsewhere', keys: ['onCorrection', 'postingRules'] },
];
const EDITABLE = RUN_FIELDS.filter((f) => f.type !== 'ro').map((f) => f.key);
const labelOf = (key) => RUN_FIELDS.find((f) => f.key === key)?.label ?? key;

function initial() {
  const s = rvSettingsFor();
  const correction = (mdSettingsFor(defaultEntity())?.correction ?? 'Notify and owner decides').replace(/^./, (c) => c.toLowerCase());
  const values = Object.fromEntries(EDITABLE.map((k) => [k, String(s[k] ?? '')]));
  return {
    current: { ...values, onCorrection: `From Market Data Governance: ${correction}`, postingRules: 'Per accounting book (Accounting and Posting)' },
    version: 1,
    approved: { by: 'Chinedu Okafor', at: '2026-12-10T16:20' },
    draft: null, // { values, by, at }: saved, not yet submitted
    pending: null, // { values, by, at, changes }: submitted, waiting for approval
  };
}

let state = initial();
const listeners = new Set();
const set = (next) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};
export const useRunSettings = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state
  );

/** The fields that differ from the settings in force, as [label, from, to]. */
export const changesOf = (values) => EDITABLE.filter((k) => String(values[k] ?? '') !== String(state.current[k] ?? '')).map((k) => [labelOf(k), state.current[k], values[k]]);

export function validate(values) {
  const e = {};
  RUN_FIELDS.forEach((f) => {
    if (f.type === 'ro') return;
    const v = String(values[f.key] ?? '').trim();
    if (!v) e[f.key] = 'Required';
    else if (f.type === 'num' && !(Number(v) >= f.min && Number(v) <= f.max)) e[f.key] = `${f.min} to ${f.max} ${f.unit}`;
    else if (f.type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) e[f.key] = 'HH:MM';
  });
  return e;
}

// local time, as the top bar shows it
const now = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export function saveDraft(values, by) {
  set({ draft: { values: { ...values }, by, at: now() } });
  return { ok: true, message: 'Revaluation settings saved as a draft' };
}
export function submit(values, by) {
  const changes = changesOf(values);
  if (!changes.length) return { ok: false, error: 'Nothing has changed from the settings in force.' };
  set({ draft: null, pending: { values: { ...values }, by, at: now(), changes } });
  return { ok: true, message: 'Revaluation settings sent for approval' };
}
export function approve(by) {
  if (!state.pending) return { ok: false, error: 'No change is waiting for approval.' };
  set({ current: { ...state.current, ...state.pending.values }, version: state.version + 1, approved: { by, at: now() }, pending: null });
  return { ok: true, message: `Revaluation settings approved (version ${state.version}); they apply from the next business day` };
}
export function reject() {
  set({ pending: null });
  return { ok: true, message: 'Revaluation settings change rejected; the settings in force stay' };
}
