import { useSyncExternalStore } from 'react';
import { getEod, getProcessor, severityFor } from './eodSetup.js';
import { eodBlockedByAudit } from './audit/store.js';
import { todayIso } from '../utils/format.js';

/*
 * Processing Cycle (Operation › Processing Cycle): run, watch, fix and close the end-of-day batch, and review what happened.
 * Shared run state for Live Operation, Exception & Recovery, Period Close, History & Audit and System Diagnostics,
 * built on the configuration published in Processing Cycle Setup. Execution is simulated (a scripted engine with one scripted
 * incident); everything resets on reload. Audit records are append-only.
 */

export const OPS_BASE = '/operation/eod-operations';

// The signed-in user is the Administrator, who may do everything; the other roles name the people in the seed data
export const ROLES = {
  admin: { key: 'admin', label: 'Administrator', name: 'Pamela Ogochukwu' },
  ops: { key: 'ops', label: 'Treasury Operations', name: 'Pamela Ogochukwu' },
  approver: { key: 'approver', label: 'Approver / Supervisor', name: 'Omotoyosi Iodeyeyiwa' },
  tech: { key: 'tech', label: 'Treasury Tech / Admin', name: 'Sarah Ojomo' },
  fc: { key: 'fc', label: 'Financial Control', name: 'John Doe' },
  audit: { key: 'audit', label: 'Internal Audit', name: 'Grace Williams' },
};
export const RUN_TYPES = [
  { value: 'EOD', label: 'Standard EOD' },
  { value: 'EOM', label: 'EOM' },
  { value: 'EOY', label: 'EOY' },
];
export const RUN_TYPE_LABEL = { EOD: 'Standard EOD', EOM: 'EOM Close', EOY: 'EOY Close' };
export const SCENARIOS = [
  { value: 'normal', label: 'Normal' },
  { value: 'warning', label: 'Warning' },
  { value: 'blocker', label: 'Blocker' },
  { value: 'stale', label: 'Checks > 15 min old' },
];
export const STALE_MS = 15 * 60 * 1000;

// Appendix A: expected duration (seconds) and engine per stage
const REFERENCE = {
  'Trade & Position Cutoff': [84, 'Trade Document & LC Compliance Cutoff Daemon'],
  'Static & Reference Data Validation': [130, 'FX Fixing & Sanctions Watchlist Screening Engine'],
  'Accrual Processing': [252, 'Trade Interest, Fee & Guarantee Amortization Engine'],
  'Valuation & Revaluation': [185, 'Mark-to-Market FX & Trade Exposure Valuation Engine'],
  'General Ledger Posting': [160, 'Trade Settlement & General Ledger Posting Engine'],
  'Position Roll-Forward': [135, 'Contingent Liability & Maturity Roll-Forward Engine'],
  'Milestone Processing': [110, 'Milestone Event & Automated Covenant Evaluation Engine'],
  'Subledger vs GL Reconciliation': [160, 'Trade Subledger vs Core GL Reconciliation'],
  'Reporting & Completeness Confirmation': [89, 'Regulatory Reporting, FinStat & Audit Trail Certification'],
};
const DEFAULT_STAGE_SECONDS = 120;
const CHECKS_SECONDS = 30;

export const BOOKS = [
  { id: 'X', name: 'Book X FX Trading', desk: 'FX Desk', product: 'FX Forward/Swap', deals: 350 },
  { id: 'Y', name: 'Book Y Money Market', desk: 'Money Market Desk', product: 'Interbank Placements', deals: 250 },
  { id: 'A', name: 'Book A Fixed Income', desk: 'Fixed Income Desk', product: 'Govt Bonds & T-Bills', deals: 250 },
  { id: 'B', name: 'Book B Trade Credit', desk: 'Trade Finance Desk', product: 'Import LC', deals: 150 },
];
export const TOTAL_DEALS = BOOKS.reduce((n, b) => n + b.deals, 0);

// simulated speed: seconds of run time per real second
const SPEED = 24;
const ATTENTION_SPEED = 4;
const TICK_MS = 200;

/* ---------- dates & clock ---------- */

const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const weekday = (d) => d.getDay() !== 0 && d.getDay() !== 6;
export const BUSINESS_DATE = (() => {
  const d = new Date(`${todayIso()}T00:00:00`);
  while (!weekday(d)) d.setDate(d.getDate() - 1);
  return isoOf(d);
})();
export const fmtDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const compact = (iso) => iso.replaceAll('-', '');

// the last n business days up to and including `iso`, oldest first
export function businessDays(n, iso = BUSINESS_DATE) {
  const out = [];
  const d = new Date(`${iso}T00:00:00`);
  while (out.length < n) {
    if (weekday(d)) out.unshift(isoOf(d));
    d.setDate(d.getDate() - 1);
  }
  return out;
}
const previousBusinessDay = () => businessDays(2)[0];

// "19:04" / "19:04:05" for a time given in seconds after midnight
export const hhmm = (sec) => `${pad(Math.floor(sec / 3600) % 24)}:${pad(Math.floor((sec % 3600) / 60))}`;
export const hhmmss = (sec) => `${hhmm(sec)}:${pad(Math.floor(sec % 60))}`;
// "8m 15s"
export const dur = (sec) => {
  const s = Math.max(0, Math.round(Math.abs(sec)));
  return `${Math.floor(s / 60)}m ${pad(s % 60)}s`;
};

// a stand-in fingerprint (display data, as in the prototype)
export function fingerprint(text) {
  let h1 = 0x811c9dc5;
  let out = '';
  for (let round = 0; round < 8; round++) {
    for (const c of `${text}:${round}`) h1 = Math.imul(h1 ^ c.charCodeAt(0), 16777619) >>> 0;
    out += h1.toString(16).padStart(8, '0');
  }
  return out;
}

/* ---------- schedule (from Processing Cycle Setup) ---------- */

export function scheduleFor(type) {
  const s = getEod().schedules.find((x) => x.pipelineId === type);
  const startTime = s?.startOption === 'time' ? s.startTime : type === 'EOD' ? '19:00' : type === 'EOM' ? '20:00' : '21:00';
  const [h, m] = startTime.split(':').map(Number);
  const cycle = s?.cycle ?? (type === 'EOD' ? 30 : type === 'EOM' ? 90 : 120);
  return { start: h * 3600 + m * 60, cycle, deadline: h * 3600 + m * 60 + cycle * 60 };
}

/* ---------- the scripted incident (Book X, EUR/USD fixing, 5 deals) ---------- */

export const FAILED_DEALS = [
  { ref: 'FXF-26-10481', counterparty: 'ZENITH', notional: 1250000, ccy: 'EUR', tenor: '3M', matures: '2027-01-26' },
  { ref: 'FXF-26-10492', counterparty: 'ACCESS', notional: 980000, ccy: 'EUR', tenor: '1M', matures: '2026-11-26' },
  { ref: 'FXS-26-20417', counterparty: 'CITI-NY', notional: 750000, ccy: 'EUR', tenor: '6M', matures: '2027-04-26' },
  { ref: 'FXF-26-10503', counterparty: 'SCB-LON', notional: 700000, ccy: 'EUR', tenor: '2M', matures: '2026-12-28' },
  { ref: 'FXS-26-20431', counterparty: 'JPM', notional: 600000, ccy: 'EUR', tenor: '1Y', matures: '2027-10-26' },
];
export const FAILED_TOTAL = FAILED_DEALS.reduce((n, d) => n + d.notional, 0);
export const money = (n, ccy = 'EUR') => `${ccy} ${n.toLocaleString('en-GB')}`;
const INCIDENT_STAGE = 'Accrual Processing';
const INCIDENT_PROCESSOR = 'P10';
const REASON = 'EUR/USD fixing missing';
const TECH = (date) => `RateNotFoundException: EURUSD 17:00 fixing not available for value date ${date}`;

/* ---------- seed: history, exceptions and audit ---------- */

const HIST_DAYS = businessDays(11).slice(0, 10);
const RETRY_DAY = HIST_DAYS[6];
const septemberEnd = (() => {
  const d = new Date(`${BUSINESS_DATE.slice(0, 4)}-${BUSINESS_DATE.slice(5, 7)}-01T00:00:00`);
  d.setDate(0);
  while (!weekday(d)) d.setDate(d.getDate() - 1);
  return isoOf(d);
})();
const fyPrevEnd = `${Number(BUSINESS_DATE.slice(0, 4)) - 1}-12-31`;

const SEED_HISTORY = [
  ...HIST_DAYS.map((d, i) => {
    const retry = d === RETRY_DAY;
    const durS = 1260 + ((i * 37) % 120) + (retry ? 300 : 0);
    return {
      runId: `EXE-${compact(d)}-EOD-01`,
      businessDate: d,
      runType: 'EOD',
      status: 'Completed',
      start: 19 * 3600,
      end: 19 * 3600 + durS,
      duration: durS,
      jobs: { successful: 9, failed: 0, blocked: 0 },
      executedBy: 'Scheduler Daemon',
      signedOffBy: '—',
      recovery: retry
        ? { type: 'Scoped retry', target: 'Book Y Money Market · 3 deals', action: 'Scoped rerun (SINGLE)', handledBy: ROLES.ops.name, reason: 'Placement rate corrected and reloaded', linkedException: `EXC-${compact(d)}-001` }
        : { type: 'Straight-through' },
      auditReference: `AUD-${compact(d)}-EOD`,
    };
  }),
  {
    runId: `EXE-${compact(septemberEnd)}-EOM-01`,
    businessDate: septemberEnd,
    runType: 'EOM',
    status: 'Completed',
    start: 20 * 3600,
    end: 20 * 3600 + 4380,
    duration: 4380,
    jobs: { successful: 6, failed: 0, blocked: 0 },
    executedBy: 'Scheduler Daemon',
    signedOffBy: ROLES.fc.name,
    recovery: { type: 'Straight-through' },
    auditReference: `AUD-${compact(septemberEnd)}-EOM`,
  },
  {
    runId: `EXE-${compact(fyPrevEnd)}-EOY-01`,
    businessDate: fyPrevEnd,
    runType: 'EOY',
    status: 'Completed',
    start: 21 * 3600,
    end: 21 * 3600 + 6900,
    duration: 6900,
    jobs: { successful: 4, failed: 0, blocked: 0 },
    executedBy: ROLES.ops.name,
    signedOffBy: ROLES.fc.name,
    recovery: { type: 'Waiver / override', target: 'December month-end', action: 'Waiver recorded', handledBy: ROLES.fc.name, reason: 'Late custodian statement accepted with Finance sign-off' },
    auditReference: `AUD-${compact(fyPrevEnd)}-EOY`,
  },
].sort((a, b) => b.businessDate.localeCompare(a.businessDate));

const SEED_EXCEPTIONS = [
  {
    id: `EXC-${compact(RETRY_DAY)}-001`,
    businessDate: RETRY_DAY,
    entity: 'MERISTEM',
    book: 'Book Y Money Market',
    product: 'Interbank Placements',
    stage: '03',
    stageName: 'Accrual Processing',
    processor: 'Interest Accrual & Fee Amortization',
    category: 'Market Data/Rate',
    severity: 'High',
    blocking: false,
    description: 'The placement rate for 3 deals was stale when Stage 03 ran.',
    technicalError: 'StaleRateException: NIBOR 1M rate older than business date',
    rootCause: 'Stale placement rate',
    status: 'Resolved/Closed',
    owner: { name: ROLES.ops.name, team: ROLES.ops.label },
    raisedAt: '19:05',
    deals: [
      { ref: 'MMP-26-03311', counterparty: 'ZENITH', notional: 500000000, ccy: 'NGN', tenor: '1M', matures: '2026-11-20', reason: 'Stale placement rate', technical: 'StaleRateException' },
      { ref: 'MMP-26-03318', counterparty: 'ACCESS', notional: 350000000, ccy: 'NGN', tenor: '1M', matures: '2026-11-20', reason: 'Stale placement rate', technical: 'StaleRateException' },
      { ref: 'MMP-26-03324', counterparty: 'NBL', notional: 250000000, ccy: 'NGN', tenor: '2M', matures: '2026-12-21', reason: 'Stale placement rate', technical: 'StaleRateException' },
    ],
    financialImpact: 'NGN 1,100,000,000',
    blockedDownstream: [],
    investigationNotes: 'Placement rate corrected and reloaded',
    correctionRecorded: true,
    resolution: { by: ROLES.ops.name, at: '19:14', reason: 'Placement rate corrected and reloaded' },
    rerunReference: `RRN-${compact(RETRY_DAY)}-01`,
    rerunOutcome: '3 deals rerun successfully at 19:14.',
    lineage: { original: `EXE-${compact(RETRY_DAY)}-EOD-01`, reprocessing: `EXE-${compact(RETRY_DAY)}-RRN-01`, replacement: `EXE-${compact(RETRY_DAY)}-EOD-01R` },
    approval: null,
    timeline: [
      { time: '19:05', user: 'Scheduler Daemon', action: 'Exception raised', comment: 'Stage 03 failed for 3 deals in Book Y' },
      { time: '19:07', user: ROLES.ops.name, action: 'Investigation started', comment: '' },
      { time: '19:12', user: ROLES.ops.name, action: 'Correction recorded', comment: 'Placement rate corrected and reloaded' },
      { time: '19:14', user: ROLES.ops.name, action: 'Recovery Executed', comment: '3 deals rerun successfully' },
    ],
  },
];

const sig = (id) => ({ sha256: fingerprint(id), wormBlock: `WORM-${fingerprint(`${id}-blk`).slice(0, 10).toUpperCase()}`, algorithm: 'ECDSA P-256', verified: true });
const auditRec = (r) => ({ outcome: 'Success', lineage: [], relatedRecords: [], parameters: { summary: [], raw: {} }, ...r, signature: sig(r.id) });

const SEED_AUDIT = [
  ...SEED_HISTORY.map((h) =>
    auditRec({
      id: `${h.auditReference}-01`,
      title: `${RUN_TYPE_LABEL[h.runType]} run executed`,
      executionId: h.runId,
      businessDate: h.businessDate,
      action: 'Run executed',
      actionType: 'Execution',
      initiatedBy: h.executedBy,
      role: h.executedBy === 'Scheduler Daemon' ? 'Scheduler Daemon' : ROLES.ops.label,
      timestamp: `${h.businessDate} ${hhmmss(h.start)}`,
      scope: `${RUN_TYPE_LABEL[h.runType]} · ${fmtDate(h.businessDate)}`,
      outcome: h.recovery.type === 'Straight-through' ? 'Success' : h.recovery.type === 'Waiver / override' ? 'Overridden' : 'Partial Success',
      parameters: { summary: [['Run type', RUN_TYPE_LABEL[h.runType]], ['Business date', h.businessDate], ['Jobs', String(h.jobs.successful)], ['Duration', dur(h.duration)]], raw: { runId: h.runId, runType: h.runType, businessDate: h.businessDate, jobs: h.jobs } },
      relatedRecords: [{ kind: 'Execution', ref: h.runId }],
    })
  ),
  auditRec({
    id: `AUD-${compact(RETRY_DAY)}-RRN`,
    title: 'Scoped rerun executed · Book Y Money Market',
    executionId: `EXE-${compact(RETRY_DAY)}-RRN-01`,
    businessDate: RETRY_DAY,
    action: 'Scoped rerun',
    actionType: 'Corrective Reprocessing',
    initiatedBy: ROLES.ops.name,
    role: ROLES.ops.label,
    timestamp: `${RETRY_DAY} 19:14:02`,
    scope: 'Book Y Money Market · 3 deals',
    outcome: 'Success',
    previousExecutionId: `EXE-${compact(RETRY_DAY)}-EOD-01`,
    replacementExecutionId: `EXE-${compact(RETRY_DAY)}-EOD-01R`,
    parameters: { summary: [['Mode', 'SINGLE'], ['Deals', '3'], ['Book', 'Book Y Money Market'], ['What’s been done', 'Placement rate corrected and reloaded']], raw: { mode: 'SINGLE', deals: ['MMP-26-03311', 'MMP-26-03318', 'MMP-26-03324'], book: 'Book Y Money Market' } },
    lineage: [`EXE-${compact(RETRY_DAY)}-EOD-01`, `EXE-${compact(RETRY_DAY)}-RRN-01`, `EXE-${compact(RETRY_DAY)}-EOD-01R`],
    relatedRecords: [
      { kind: 'Execution', ref: `EXE-${compact(RETRY_DAY)}-EOD-01` },
      { kind: 'Exception', ref: `EXC-${compact(RETRY_DAY)}-001` },
      { kind: 'Recovery', ref: `RRN-${compact(RETRY_DAY)}-01` },
    ],
  }),
  auditRec({
    id: `AUD-${compact(septemberEnd)}-SGN`,
    title: 'EOM sign-off executed',
    executionId: `EXE-${compact(septemberEnd)}-EOM-01`,
    businessDate: septemberEnd,
    action: 'Period sign-off',
    actionType: 'Sign-off',
    initiatedBy: ROLES.fc.name,
    role: ROLES.fc.label,
    timestamp: `${septemberEnd} 21:32:10`,
    scope: `EOM · ${new Date(`${septemberEnd}T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`,
    parameters: { summary: [['Period', septemberEnd.slice(0, 7)], ['Books reconciled', '4 / 4'], ['Signer', ROLES.fc.name]], raw: { period: septemberEnd.slice(0, 7), reconciled: 4 } },
    relatedRecords: [{ kind: 'Execution', ref: `EXE-${compact(septemberEnd)}-EOM-01` }],
  }),
  auditRec({
    id: `AUD-${compact(fyPrevEnd)}-WVR`,
    title: 'EOY waiver recorded · December month-end',
    executionId: `EXE-${compact(fyPrevEnd)}-EOY-01`,
    businessDate: fyPrevEnd,
    action: 'Waiver approved',
    actionType: 'Override',
    initiatedBy: ROLES.fc.name,
    role: ROLES.fc.label,
    timestamp: `${fyPrevEnd} 20:41:55`,
    scope: 'EOY · December month-end',
    outcome: 'Overridden',
    overrideReason: 'Late custodian statement accepted with Finance sign-off',
    approver: ROLES.fc.name,
    parameters: { summary: [['Period', fyPrevEnd.slice(0, 4)], ['Prerequisite', 'December month-end']], raw: { fy: fyPrevEnd.slice(0, 4) } },
    relatedRecords: [{ kind: 'Execution', ref: `EXE-${compact(fyPrevEnd)}-EOY-01` }],
  }),
].sort((a, b) => b.timestamp.localeCompare(a.timestamp));

/* ---------- period close ---------- */

const RECON_EOM = [
  ['Book X FX Trading', 1842560000],
  ['Book Y Money Market', 3125400000],
  ['Book A Fixed Income', 2718950000],
  ['Book B Trade Credit', 964300000],
];
const RECON_EOY = [...RECON_EOM, ['Retained Earnings & P&L equity rollover', 418250000]];
const closeSeed = (type) => ({ type, waiver: { status: 'None' }, processing: 'Blocked', gl: 'Waiting', reconciled: false, recon: (type === 'EOM' ? RECON_EOM : RECON_EOY).map(([book, bal]) => ({ book, subledger: bal, gl: bal, variance: 0 })), signOff: null });

/* ---------- store ---------- */

let state = {
  role: 'admin',
  demo: { scenario: 'normal', needsApproval: false },
  runType: 'EOD',
  fxLoaded: true,
  checks: { state: 'not_checked', index: 0, results: [], lastCheckedAt: null },
  starting: null,
  run: null,
  exceptions: SEED_EXCEPTIONS,
  history: SEED_HISTORY,
  audit: SEED_AUDIT,
  period: { EOM: closeSeed('EOM'), EOY: closeSeed('EOY') },
  updatedAt: Date.now(),
};

const listeners = new Set();
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const set = (patch) => {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch), updatedAt: Date.now() };
  listeners.forEach((l) => l());
};
export const useOps = () => useSyncExternalStore(subscribe, () => state);
export const getOps = () => state;
export const actorOps = () => ROLES[state.role];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const refreshOps = () => set({});
export const phaseOf = (s = state) => s.run?.phase ?? 'PRE_RUN';
export const canRecover = (role = state.role) => role !== 'audit';
export const canApproveRerun = (role = state.role) => ['admin', 'approver', 'fc'].includes(role);
export const canApproveWaiver = (role = state.role) => ['admin', 'approver', 'fc'].includes(role);
export const canSignOff = (role = state.role) => ['admin', 'fc'].includes(role);
export const isIT = (role = state.role) => ['admin', 'tech'].includes(role);

export function setRunType(type) {
  if (phaseOf() !== 'PRE_RUN') return;
  set({ runType: type, checks: { state: 'not_checked', index: 0, results: [], lastCheckedAt: null } });
}

export function setScenario(scenario) {
  set((s) => ({ demo: { ...s.demo, scenario }, fxLoaded: scenario !== 'blocker', checks: { state: 'not_checked', index: 0, results: [], lastCheckedAt: null } }));
  // a check result from 16 minutes ago: Start re-runs every check first
  if (scenario === 'stale') {
    const results = evaluateChecks().map((r) => ({ ...r }));
    set({ checks: { state: 'done', index: results.length, results, lastCheckedAt: Date.now() - 16 * 60 * 1000 } });
  }
}
export const setNeedsApproval = (v) => set((s) => ({ demo: { ...s.demo, needsApproval: v } }));

const addAudit = (r) => set((s) => ({ audit: [auditRec({ id: `AUD-${compact(BUSINESS_DATE)}-${String(s.audit.length + 1).padStart(3, '0')}`, businessDate: BUSINESS_DATE, ...r }), ...s.audit] }));
const nowStamp = () => {
  const sec = state.run ? state.run.startSec + state.run.sim : new Date().getHours() * 3600 + new Date().getMinutes() * 60 + new Date().getSeconds();
  return `${BUSINESS_DATE} ${hhmmss(sec)}`;
};
export const clockNow = () => (state.run ? hhmm(state.run.startSec + state.run.sim) : hhmm(new Date().getHours() * 3600 + new Date().getMinutes() * 60));

/* ---------- pre-run checks ---------- */

const CHECK_TEXT = {
  C01: () => {
    const p = getEod().pipelines.find((x) => x.id === state.runType);
    return p?.publishedAt ? ['PASSED', `Version ${p.lastPublished.version} published`] : ['BLOCKED', 'Pipeline not published'];
  },
  C02: () => ['PASSED', `Closing ${fmtDate(BUSINESS_DATE)} · business day`],
  C03: (c) => {
    const parts = { 'Core banking': 'Core banking (online, 12 ms)', SWIFT: 'SWIFT Alliance (online, 28 ms)' };
    return ['PASSED', (c.settings.connectedSystems ?? []).map((x) => parts[x]).join(' · ')];
  },
  C04: () => ['PASSED', `${fmtDate(previousBusinessDay())} EOD finished cleanly at 19:22:15`],
  C05: (c, sev) => {
    const limit = c.settings.pendingThreshold ?? 20;
    const n = pendingCount(limit);
    if (n <= limit) return ['PASSED', `${n} pending · below the limit of ${limit}`];
    return [sev === 'Blocking' ? 'BLOCKED' : 'WARNING', `${n} pending · exceeds the limit of ${limit}`, 'pending'];
  },
  C06: (c, sev) => (state.fxLoaded ? ['PASSED', 'Official 17:00 fixing rates & 18:55 curves ingested'] : [sev === 'Blocking' ? 'BLOCKED' : 'WARNING', 'Fixing rates feed timed out · 0 curve points ingested', 'fx']),
  C07: () => (state.history.some((h) => h.runType === 'EOD' && h.businessDate === BUSINESS_DATE && h.status === 'Completed') ? ['PASSED', "Today's EOD finished successfully."] : ['BLOCKED', "Today's EOD hasn't finished yet."]),
  C08: () => ['PASSED', 'Special month-end rates have been received.'],
  C09: () => ['BLOCKED', "December month-end hasn't finished yet."],
  C10: () => ['PASSED', 'Finance sign-off has been received.'],
};
export const FIX_LABEL = { pending: 'Review pending transactions', fx: 'Reload FX fixing rates, then re-check' };

export function pendingCount(limit) {
  return state.demo.scenario === 'warning' ? limit + 4 : 2;
}

// the enabled checks for the selected pipeline, from Processing Cycle Setup › Pre-run checks (disabled ones are left out)
export function evaluateChecks() {
  return getEod()
    .checks.filter((c) => c.appliesTo.includes(state.runType) && c.isEnabled)
    .map((c) => {
      const sev = severityFor(c, state.runType);
      const [status, text, fix] = (CHECK_TEXT[c.id] ?? (() => ['PASSED', c.description]))(c, sev);
      return { id: c.id, name: c.name, severity: sev, status, text, fix };
    });
}

export const checkOutcome = (results) => ({
  blocking: results.filter((r) => r.status === 'BLOCKED').length,
  warnings: results.filter((r) => r.status === 'WARNING').length,
  passed: results.filter((r) => r.status === 'PASSED').length,
});
export const checksStale = (s = state) => s.checks.state !== 'done' || !s.checks.lastCheckedAt || Date.now() - s.checks.lastCheckedAt > STALE_MS;

let checking = null;
export function runChecks() {
  if (checking) return checking;
  checking = (async () => {
    const final = evaluateChecks();
    set({ checks: { state: 'checking', index: 0, results: final.map((r) => ({ ...r, status: 'QUEUED' })), lastCheckedAt: state.checks.lastCheckedAt } });
    for (let i = 0; i < final.length; i++) {
      set((s) => ({ checks: { ...s.checks, index: i + 1, results: s.checks.results.map((r, k) => (k === i ? { ...r, status: 'VALIDATING' } : r)) } }));
      await wait(380);
      set((s) => ({ checks: { ...s.checks, results: s.checks.results.map((r, k) => (k === i ? final[i] : r)) } }));
    }
    set((s) => ({ checks: { ...s.checks, state: 'done', lastCheckedAt: Date.now() } }));
    checking = null;
    return checkOutcome(final);
  })();
  return checking;
}

export function reloadFxRates() {
  set({ fxLoaded: true });
  return runChecks();
}

export const PENDING_STATUSES = ['Pending Confirmation', 'Pending Approval', 'Pending Rate Check', 'Pending Settlement', 'Pending Sign-Off'];
export function pendingDeals() {
  const cps = ['ZENITH', 'ACCESS', 'CITI-NY', 'SCB-LON', 'JPM', 'NBL'];
  return Array.from({ length: 6 }, (_, i) => ({
    ref: `${['FXF', 'MMP', 'FIB', 'ILC'][i % 4]}-26-${String(11020 + i * 17)}`,
    book: BOOKS[i % 4].name,
    counterparty: cps[i],
    amount: money([450000, 1200000000, 820000000, 310000, 640000, 975000000][i], i % 2 ? 'NGN' : 'EUR'),
    status: PENDING_STATUSES[i % PENDING_STATUSES.length],
  }));
}

/* ---------- starting a run ---------- */

// after the confirmation (or the warning override): checks run one by one, users are signed out, the lock is taken, stage 1 starts
export async function startRun(ack) {
  // a changed audit event stops End of Day until Internal Audit clears it (Audit › Integrity)
  if (eodBlockedByAudit().blocked) return { ok: false, auditBlocked: true };
  set({ starting: 'checks' });
  const outcome = await runChecks();
  if (outcome.blocking) {
    set({ starting: null });
    return { ok: false, outcome };
  }
  if (outcome.warnings && !ack) {
    set({ starting: null });
    return { ok: false, needsOverride: true, outcome };
  }
  if (getEod().session.signOut) {
    set({ starting: 'signout' });
    await wait(1200);
  }
  beginRun(ack);
  set({ starting: null });
  return { ok: true };
}

function buildStages(type) {
  const setup = getEod();
  const p = setup.pipelines.find((x) => x.id === type);
  const snap = p.lastPublished ?? { stages: p.stages, dependencies: p.dependencies };
  return snap.stages.map((s, i) => {
    const [expected, engine] = REFERENCE[s.name] ?? [DEFAULT_STAGE_SECONDS, s.processorIds.map((id) => getProcessor(id)?.displayName).filter(Boolean).join(' · ')];
    const dep = snap.dependencies.find((d) => d.targetStageId === s.id);
    return {
      id: s.id,
      no: String(i + 1).padStart(2, '0'),
      name: s.name,
      description: s.description,
      mode: s.executionMode,
      engine,
      expected,
      deps: dep?.dependsOnStageIds ?? [],
      status: s.status === 'Inactive' ? 'skipped' : 'waiting',
      progress: 0,
      startAt: null,
      endAt: null,
      processors: s.processorIds.map((id) => ({ id, name: getProcessor(id)?.displayName ?? id, status: 'waiting', processed: 0, total: TOTAL_DEALS })),
      books: BOOKS.map((b) => ({ ...b, processed: 0, failed: 0 })),
      incident: type === 'EOD' && s.name === INCIDENT_STAGE,
    };
  });
}

let ticker = null;
function beginRun(ack) {
  const type = state.runType;
  const sched = scheduleFor(type);
  const execId = `EXE-${compact(BUSINESS_DATE)}-${type}-01`;
  const run = {
    id: execId,
    type,
    phase: 'RUNNING',
    startSec: sched.start,
    deadlineSec: sched.deadline,
    cycle: sched.cycle,
    sim: CHECKS_SECONDS,
    stages: buildStages(type),
    ack: ack ?? null,
    lock: { scope: `${RUN_TYPE_LABEL[type]} · ${fmtDate(BUSINESS_DATE)}`, executionId: execId, acquiredAt: hhmmss(sched.start + CHECKS_SECONDS), reason: 'Prevents double processing' },
    logs: [],
    checksAt: hhmm(sched.start),
    rerun: null,
    endSec: null,
  };
  set({ run });
  log('INFO', 'scheduler', `Run lock acquired · ${execId}`);
  addAudit({
    title: `${RUN_TYPE_LABEL[type]} run started`,
    executionId: execId,
    action: 'Run started',
    actionType: 'Execution',
    initiatedBy: actorOps().name,
    role: actorOps().label,
    timestamp: nowStamp(),
    scope: run.lock.scope,
    parameters: { summary: [['Run type', RUN_TYPE_LABEL[type]], ['Business date', BUSINESS_DATE], ['Stages', String(run.stages.length)]], raw: { runType: type, businessDate: BUSINESS_DATE, executionId: execId } },
    relatedRecords: [{ kind: 'Execution', ref: execId }],
  });
  if (ack) {
    addAudit({
      title: 'EOD started with active warnings',
      executionId: execId,
      action: 'Start with warnings',
      actionType: 'Override',
      initiatedBy: ack.by,
      role: actorOps().label,
      timestamp: nowStamp(),
      scope: run.lock.scope,
      outcome: 'Overridden',
      overrideReason: ack.reason,
      parameters: { summary: ack.warnings.map((w) => ['Warning', w]), raw: { warnings: ack.warnings, reason: ack.reason, acknowledgedBy: ack.by, at: ack.at } },
      relatedRecords: [{ kind: 'Execution', ref: execId }],
    });
  }
  clearInterval(ticker);
  ticker = setInterval(tick, TICK_MS);
}

function log(level, worker, message, extra = {}) {
  const r = state.run;
  if (!r) return;
  const line = { at: hhmmss(r.startSec + r.sim), level, worker, message, ...extra };
  set({ run: { ...r, logs: [...r.logs, line] } });
}

const isFinished = (s) => s.status === 'done' || s.status === 'skipped';
const updateRun = (fn) => set((s) => ({ run: { ...s.run, ...fn(s.run) } }));

function tick() {
  const r = state.run;
  if (!r || r.phase === 'COMPLETED') {
    clearInterval(ticker);
    return;
  }
  const sim = r.sim + (TICK_MS / 1000) * (r.phase === 'ATTENTION' ? ATTENTION_SPEED : SPEED);
  const byId = Object.fromEntries(r.stages.map((s) => [s.id, s]));
  const events = [];
  let raised = null;
  const stages = r.stages.map((s) => {
    if (s.status === 'waiting' && s.deps.every((d) => !byId[d] || isFinished(byId[d]))) {
      events.push(['INFO', `stage-${s.no}`, `Stage ${s.no} ${s.name} started · ${s.processors.length} processor${s.processors.length === 1 ? '' : 's'}`]);
      return { ...s, status: 'running', startAt: Math.max(sim, CHECKS_SECONDS), processors: s.processors.map((p) => ({ ...p, status: 'running' })) };
    }
    if (s.status === 'running') {
      const progress = Math.min(1, (sim - s.startAt) / s.expected);
      const books = s.books.map((b) => ({ ...b, processed: Math.round(b.deals * progress) }));
      const processors = s.processors.map((p) => ({ ...p, processed: Math.round(p.total * progress) }));
      if (progress < 1) return { ...s, progress, books, processors };
      if (s.incident && !r.incidentDone) {
        raised = s;
        events.push(['ERROR', `stage-${s.no}`, `${REASON} · 5 deals failed in Book X FX Trading`]);
        FAILED_DEALS.forEach((d) => events.push(['ERROR', `worker-${s.no}-2`, `${d.ref}: ${TECH(BUSINESS_DATE)}`, { dealRef: d.ref }]));
        return {
          ...s,
          status: 'attention',
          progress: 1,
          endAt: sim,
          books: s.books.map((b) => (b.id === 'X' ? { ...b, processed: b.deals - FAILED_DEALS.length, failed: FAILED_DEALS.length } : { ...b, processed: b.deals })),
          processors: s.processors.map((p) => (p.id === INCIDENT_PROCESSOR ? { ...p, status: 'attention', processed: p.total - FAILED_DEALS.length, failed: FAILED_DEALS.length } : { ...p, status: 'done', processed: p.total })),
        };
      }
      events.push(['INFO', `stage-${s.no}`, `Stage ${s.no} ${s.name} completed · ${TOTAL_DEALS} of ${TOTAL_DEALS} deals`]);
      return { ...s, status: 'done', progress: 1, endAt: sim, books: s.books.map((b) => ({ ...b, processed: b.deals })), processors: s.processors.map((p) => ({ ...p, status: 'done', processed: p.total })) };
    }
    return s;
  });

  let phase = r.phase;
  let rerun = r.rerun;
  // a scoped rerun finishing: only the 5 deals are reprocessed, then waiting stages resume
  if (rerun && sim >= rerun.endAt) {
    const i = stages.findIndex((s) => s.status === 'attention');
    if (i >= 0) {
      stages[i] = { ...stages[i], status: 'done', books: stages[i].books.map((b) => ({ ...b, processed: b.deals, failed: 0 })), processors: stages[i].processors.map((p) => ({ ...p, status: 'done', processed: p.total, failed: 0 })) };
    }
    events.push(['INFO', 'recovery', `Scoped rerun complete · ${FAILED_DEALS.length} deals reprocessed · downstream resumed`]);
    finishRerun(rerun, sim);
    rerun = null;
    phase = 'RUNNING';
  }
  const lines = events.map(([level, worker, message, extra]) => ({ at: hhmmss(r.startSec + sim), level, worker, message, ...extra }));
  const next = { ...r, sim, stages, rerun, phase: raised ? 'ATTENTION' : phase, incidentDone: r.incidentDone || Boolean(raised), logs: lines.length ? [...r.logs, ...lines] : r.logs };
  set({ run: next });
  if (raised) raiseIncident(raised, sim);

  const open = state.exceptions.some((e) => e.businessDate === BUSINESS_DATE && e.runId === r.id && e.status !== 'Resolved/Closed');
  if (stages.every(isFinished) && !open && next.phase !== 'RECOVERING') completeRun();
}

/* ---------- the incident becomes an exception ---------- */

function dependentsOf(stages, id) {
  const out = new Set();
  let grew = true;
  while (grew) {
    grew = false;
    stages.forEach((s) => {
      if (!out.has(s.id) && s.deps.some((d) => d === id || out.has(d))) {
        out.add(s.id);
        grew = true;
      }
    });
  }
  return stages.filter((s) => out.has(s.id));
}

function raiseIncident(stage, sim) {
  const r = state.run;
  const down = dependentsOf(r.stages, stage.id);
  const range = down.length ? `${down[0].no}–${down.at(-1).no}` : '';
  const exc = {
    id: `EXC-${compact(BUSINESS_DATE)}-001`,
    runId: r.id,
    businessDate: BUSINESS_DATE,
    entity: 'MERISTEM',
    book: 'Book X FX Trading',
    product: 'FX Forward/Swap',
    stage: stage.no,
    stageName: stage.name,
    processor: getProcessor(INCIDENT_PROCESSOR)?.displayName ?? 'Accrual processor',
    category: 'Market Data/Rate',
    severity: 'Critical',
    blocking: true,
    description: `The 17:00 EUR/USD fixing was missing when Stage ${stage.no} ran.`,
    technicalError: TECH(BUSINESS_DATE),
    rootCause: 'EUR/USD 17:00 fixing missing',
    status: 'New',
    owner: null,
    raisedAt: hhmm(r.startSec + sim),
    deals: FAILED_DEALS.map((d) => ({ ...d, reason: REASON, technical: TECH(BUSINESS_DATE), status: 'Failed' })),
    financialImpact: money(FAILED_TOTAL),
    blockedDownstream: down.map((s) => s.no),
    downstreamRange: range,
    investigationNotes: '',
    correctionRecorded: false,
    resolution: null,
    rerunReference: null,
    rerunOutcome: null,
    lineage: { original: r.id },
    approval: null,
    timeline: [{ time: hhmm(r.startSec + sim), user: 'Scheduler Daemon', action: 'Exception raised', comment: `Stage ${stage.no} failed for 5 deals in Book X` }],
  };
  set((s) => ({ exceptions: [exc, ...s.exceptions] }));
  addAudit({
    title: `Stage ${stage.no} partially failed · Book X FX Trading`,
    executionId: r.id,
    action: 'Stage partially failed',
    actionType: 'Execution',
    initiatedBy: 'Scheduler Daemon',
    role: 'Scheduler Daemon',
    timestamp: nowStamp(),
    scope: `Stage ${stage.no} · Book X FX Trading · 5 deals`,
    outcome: 'Partial Failure',
    parameters: { summary: [['Stage', `${stage.no} ${stage.name}`], ['Processed', `${TOTAL_DEALS - 5} of ${TOTAL_DEALS}`], ['Failed', '5'], ['Exception', exc.id]], raw: { stage: stage.no, processed: TOTAL_DEALS - 5, failed: 5, exception: exc.id } },
    relatedRecords: [
      { kind: 'Execution', ref: r.id },
      { kind: 'Exception', ref: exc.id },
    ],
  });
}

const updateExc = (id, fn) => set((s) => ({ exceptions: s.exceptions.map((e) => (e.id === id ? { ...e, ...fn(e) } : e)) }));
const stamp = () => clockNow();

export function investigate(id) {
  const me = actorOps();
  updateExc(id, (e) => ({ status: e.status === 'New' ? 'Under Investigation' : e.status, owner: { name: me.name, team: me.label }, timeline: [...e.timeline, { time: stamp(), user: me.name, action: 'Investigation started', comment: '' }] }));
}

export function saveNotes(id, notes) {
  updateExc(id, () => ({ investigationNotes: notes }));
}

// the root cause is fixed outside the run (e.g. the corrected rate loaded); validation then makes it ready for rerun
export async function recordCorrection(id, note) {
  const me = actorOps();
  updateExc(id, (e) => ({ status: 'Pending Correction', investigationNotes: note || e.investigationNotes, owner: e.owner ?? { name: me.name, team: me.label }, timeline: [...e.timeline, { time: stamp(), user: me.name, action: 'Correction recorded', comment: note }] }));
  await wait(900);
  updateExc(id, (e) => ({ status: 'Ready for Rerun', correctionRecorded: true, deals: e.deals.map((d) => ({ ...d, status: 'Ready for rerun' })), timeline: [...e.timeline, { time: stamp(), user: 'System', action: 'Correction validated', comment: 'Ready for rerun' }] }));
}

// the drawer's summary of the lifecycle: Open (New, Under Investigation) · Fixing · Rerunning · Resolved
export const excUiStatus = (e) => (e.rerunning ? 'Rerunning' : e.status === 'Resolved/Closed' || e.status === 'Reprocessed' ? 'Resolved' : e.status === 'Pending Correction' || e.status === 'Ready for Rerun' ? 'Fixing' : 'Open');
export const isOpen = (e) => e.status !== 'Resolved/Closed';

export function requestRerunApproval(id, note) {
  const me = actorOps();
  updateExc(id, (e) => ({ investigationNotes: note, approval: { status: 'Pending', requestedBy: me.name, at: stamp(), note }, timeline: [...e.timeline, { time: stamp(), user: me.name, action: 'Rerun approval requested', comment: note }] }));
  const e = state.exceptions.find((x) => x.id === id);
  addAudit({
    title: `Scoped rerun requested · ${e.book}`,
    executionId: e.runId,
    action: 'Rerun approval requested',
    actionType: 'Approval',
    initiatedBy: me.name,
    role: me.label,
    timestamp: nowStamp(),
    scope: `${e.book} · ${e.deals.length} deals`,
    outcome: 'Blocked',
    parameters: { summary: [['Requester', me.name], ['Scope', `${e.deals.length} deals`], ['What’s been done', note]], raw: { exception: id, note } },
    relatedRecords: [{ kind: 'Exception', ref: id }],
  });
}

// the requester can never approve their own rerun
export function approveRerun(id) {
  const me = actorOps();
  const e = state.exceptions.find((x) => x.id === id);
  if (!e?.approval || e.approval.requestedBy === me.name || !canApproveRerun()) return false;
  updateExc(id, (x) => ({ approval: { ...x.approval, status: 'Approved', approvedBy: me.name }, timeline: [...x.timeline, { time: stamp(), user: me.name, action: 'Rerun approved', comment: '' }] }));
  addAudit({
    title: `Scoped rerun approved · ${e.book}`,
    executionId: e.runId,
    action: 'Rerun approved',
    actionType: 'Approval',
    initiatedBy: e.approval.requestedBy,
    role: ROLES.ops.label,
    approver: me.name,
    timestamp: nowStamp(),
    scope: `${e.book} · ${e.deals.length} deals`,
    parameters: { summary: [['Requester', e.approval.requestedBy], ['Approver', me.name], ['What’s been done', e.approval.note]], raw: { exception: id } },
    relatedRecords: [{ kind: 'Exception', ref: id }],
  });
  executeRerun(id, e.approval.note);
  return true;
}

// scoped re-execution (mode SINGLE): only the listed deals; completed deals are not touched
export function executeRerun(id, note) {
  const r = state.run;
  const me = actorOps();
  const e = state.exceptions.find((x) => x.id === id);
  if (!r || !e) return;
  const reprocessing = `${r.id.replace(/-01$/, '')}-RRN-01`;
  updateExc(id, (x) => ({
    rerunning: { startedAt: stamp(), by: me.name },
    investigationNotes: note,
    rerunReference: `RRN-${compact(BUSINESS_DATE)}-01`,
    lineage: { ...x.lineage, reprocessing },
    timeline: [...x.timeline, { time: stamp(), user: me.name, action: 'Scoped rerun started', comment: note }],
  }));
  updateRun((run) => ({ phase: 'RECOVERING', rerun: { excId: id, startAt: run.sim, endAt: run.sim + 60, by: me.name, note } }));
  log('INFO', 'recovery', `Scoped rerun started · mode SINGLE · ${e.deals.length} deals in ${e.book}`);
}

function finishRerun(rerun, sim) {
  const r = state.run;
  const e = state.exceptions.find((x) => x.id === rerun.excId);
  const at = hhmm(r.startSec + sim);
  const replacement = `${r.id}R`;
  updateExc(rerun.excId, (x) => ({
    rerunning: null,
    status: 'Resolved/Closed',
    deals: x.deals.map((d) => ({ ...d, status: 'Reprocessed' })),
    resolution: { by: rerun.by, at, reason: rerun.note },
    rerunOutcome: `${x.deals.length} deals rerun successfully at ${at}.`,
    resolvedAtSec: r.startSec + sim,
    lineage: { ...x.lineage, replacement },
    timeline: [...x.timeline, { time: at, user: rerun.by, action: 'Recovery Executed', comment: `${x.deals.length} deals rerun successfully` }],
  }));
  addAudit({
    title: `Scoped rerun executed · ${e.book}`,
    executionId: e.lineage.reprocessing ?? `${r.id}-RRN`,
    action: 'Scoped rerun',
    actionType: 'Corrective Reprocessing',
    initiatedBy: rerun.by,
    role: ROLES[Object.keys(ROLES).find((k) => ROLES[k].name === rerun.by)]?.label ?? ROLES.ops.label,
    approver: e.approval?.approvedBy,
    timestamp: `${BUSINESS_DATE} ${hhmmss(r.startSec + sim)}`,
    scope: `${e.book} · ${e.deals.length} deals`,
    previousExecutionId: r.id,
    replacementExecutionId: replacement,
    parameters: { summary: [['Mode', 'SINGLE'], ['Deals', String(e.deals.length)], ['Book', e.book], ['What’s been done', rerun.note]], raw: { mode: 'SINGLE', deals: e.deals.map((d) => d.ref), book: e.book, note: rerun.note } },
    lineage: [r.id, e.lineage.reprocessing ?? `${r.id}-RRN`, replacement],
    relatedRecords: [
      { kind: 'Execution', ref: r.id },
      { kind: 'Exception', ref: e.id },
      { kind: 'Recovery', ref: `RRN-${compact(BUSINESS_DATE)}-01` },
    ],
  });
}

function completeRun() {
  clearInterval(ticker);
  const r = state.run;
  const recovered = state.exceptions.find((e) => e.runId === r.id);
  const durS = r.sim;
  const hist = {
    runId: r.id,
    businessDate: BUSINESS_DATE,
    runType: r.type,
    status: 'Completed',
    start: r.startSec,
    end: r.startSec + durS,
    duration: durS,
    jobs: { successful: r.stages.filter((s) => s.status === 'done').length, failed: 0, blocked: 0 },
    executedBy: actorOps().name,
    signedOffBy: '—',
    recovery: recovered
      ? { type: 'Scoped retry', target: `${recovered.book} · ${recovered.deals.length} deals`, action: 'Scoped rerun (SINGLE)', handledBy: recovered.resolution?.by, reason: recovered.resolution?.reason, linkedException: recovered.id }
      : r.ack
        ? { type: 'Waiver / override', target: 'Pre-run warnings', action: 'Started with warnings', handledBy: r.ack.by, reason: r.ack.reason }
        : { type: 'Straight-through' },
    auditReference: `AUD-${compact(BUSINESS_DATE)}-${r.type}`,
    jobTimeline: r.stages.map((s) => ({ no: s.no, name: s.name, start: s.startAt, end: s.endAt, mode: s.mode })),
  };
  set((s) => ({ run: { ...s.run, phase: 'COMPLETED', lock: null, endSec: r.startSec + durS }, history: [hist, ...s.history] }));
  addAudit({
    title: `${RUN_TYPE_LABEL[r.type]} run completed`,
    executionId: r.id,
    action: 'Run completed',
    actionType: 'Execution',
    initiatedBy: 'Scheduler Daemon',
    role: 'Scheduler Daemon',
    timestamp: `${BUSINESS_DATE} ${hhmmss(r.startSec + durS)}`,
    scope: r.lock?.scope ?? RUN_TYPE_LABEL[r.type],
    outcome: recovered ? 'Partial Success' : 'Success',
    parameters: { summary: [['Stages', `${hist.jobs.successful} done`], ['Duration', dur(durS)], ['Recovery', hist.recovery.type]], raw: { runId: r.id, duration: durS, recovery: hist.recovery.type } },
    relatedRecords: [{ kind: 'Execution', ref: r.id }, ...(recovered ? [{ kind: 'Exception', ref: recovered.id }] : [])],
  });
}

// demo only: clear tonight's run so it can be started again
export function resetRun() {
  clearInterval(ticker);
  set((s) => ({
    run: null,
    starting: null,
    fxLoaded: s.demo.scenario !== 'blocker',
    checks: { state: 'not_checked', index: 0, results: [], lastCheckedAt: null },
    exceptions: s.exceptions.filter((e) => e.businessDate !== BUSINESS_DATE),
    history: s.history.filter((h) => h.businessDate !== BUSINESS_DATE),
    period: { EOM: closeSeed('EOM'), EOY: closeSeed('EOY') },
  }));
}

/* ---------- forecast ---------- */

// projected finish = now + the remaining expected durations along the pipeline (stages waiting behind a failure count from now)
export function forecast(run) {
  if (!run) return null;
  const end = {};
  const byId = Object.fromEntries(run.stages.map((s) => [s.id, s]));
  const finish = (s) => {
    if (end[s.id] != null) return end[s.id];
    if (s.status === 'skipped') return (end[s.id] = CHECKS_SECONDS);
    if (s.status === 'done') return (end[s.id] = s.endAt);
    const ready = Math.max(run.sim, ...s.deps.map((d) => (byId[d] ? finish(byId[d]) : 0)));
    if (s.status === 'running') return (end[s.id] = s.startAt + s.expected > run.sim ? s.startAt + s.expected : run.sim);
    if (s.status === 'attention') return (end[s.id] = run.rerun ? run.rerun.endAt : run.sim + 60);
    return (end[s.id] = Math.max(ready, CHECKS_SECONDS) + s.expected);
  };
  const projected = Math.max(CHECKS_SECONDS, ...run.stages.map(finish));
  return { projected: run.startSec + projected, headroom: run.deadlineSec - (run.startSec + projected), ends: end };
}

export const plannedTotal = (stages) => {
  const end = {};
  const byId = Object.fromEntries(stages.map((s) => [s.id, s]));
  const f = (s) => end[s.id] ?? (end[s.id] = Math.max(CHECKS_SECONDS, ...s.deps.map((d) => (byId[d] ? f(byId[d]) : 0))) + (s.status === 'skipped' ? 0 : s.expected));
  return Math.max(CHECKS_SECONDS, ...stages.map(f));
};
export const previewStages = (type = state.runType) => buildStages(type);
export { CHECKS_SECONDS };

/* ---------- period close ---------- */

export function prerequisites(type) {
  if (type === 'EOM') {
    const days = businessDays(30);
    const today = state.history.some((h) => h.runType === 'EOD' && h.businessDate === BUSINESS_DATE && h.status === 'Completed');
    const exc = state.exceptions.find((e) => e.businessDate === BUSINESS_DATE && isOpen(e));
    return days.map((d) => ({ key: d, label: fmtDate(d), complete: d !== BUSINESS_DATE || today, exception: d === BUSINESS_DATE && !today ? exc ?? null : null, notRun: d === BUSINESS_DATE && !today && !exc }));
  }
  const year = Number(BUSINESS_DATE.slice(0, 4));
  const month = Number(BUSINESS_DATE.slice(5, 7));
  const eomSigned = Boolean(state.period.EOM.signOff);
  return Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    const label = new Date(year, i, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    return { key: `${year}-${pad(m)}`, label, complete: m < month || (m === month && eomSigned), notDue: m > month, current: m === month };
  });
}

export function closeState(type) {
  const c = state.period[type];
  const pre = prerequisites(type);
  const attention = pre.filter((p) => !p.complete);
  const waived = c.waiver.status === 'Recorded';
  const satisfied = attention.length === 0 || (waived && attention.every((p) => p.exception));
  let label;
  if (c.signOff) label = 'Period Closed & Signed Off';
  else if (!satisfied) label = 'Not Ready for Sign-Off';
  else if (c.processing === 'Completed' && c.gl === 'Posted' && c.reconciled) label = 'Ready for Sign-Off';
  else if (c.processing === 'In Progress' || c.processing === 'Completed') label = c.gl === 'Posted' ? 'Reconciliation' : c.processing === 'Completed' ? 'GL Posting' : 'Processing';
  else label = 'Prerequisites Satisfied · Ready for Processing';
  return { pre, attention, satisfied, waived, label, close: c };
}

const updateClose = (type, patch) => set((s) => ({ period: { ...s.period, [type]: { ...s.period[type], ...patch } } }));

export function requestWaiver(type, reason) {
  const me = actorOps();
  const authorised = canApproveWaiver();
  const blocker = closeState(type).attention.find((p) => p.exception);
  updateClose(type, { waiver: { status: authorised ? 'Recorded' : 'Pending Approval', reason, by: me.name, role: me.label, at: stamp(), exceptionId: blocker?.exception?.id } });
  addAudit({
    title: `${type} waiver ${authorised ? 'recorded' : 'submitted'}`,
    executionId: `${type}-${BUSINESS_DATE.slice(0, 7)}`,
    action: authorised ? 'Waiver approved' : 'Waiver submitted',
    actionType: authorised ? 'Override' : 'Approval',
    initiatedBy: me.name,
    role: me.label,
    timestamp: nowStamp(),
    scope: `${type} · ${blocker?.exception?.id ?? 'prerequisite'}`,
    outcome: authorised ? 'Overridden' : 'Blocked',
    overrideReason: reason,
    approver: authorised ? me.name : undefined,
    parameters: { summary: [['Exception', blocker?.exception?.id ?? '—'], ['Reason', reason]], raw: { type, reason } },
    relatedRecords: blocker?.exception ? [{ kind: 'Exception', ref: blocker.exception.id }] : [],
  });
  return authorised;
}

export function approveWaiver(type) {
  const me = actorOps();
  const c = state.period[type];
  if (!canApproveWaiver() || c.waiver.status !== 'Pending Approval') return false;
  updateClose(type, { waiver: { ...c.waiver, status: 'Recorded', by: me.name, role: me.label, at: stamp() } });
  addAudit({
    title: `${type} waiver recorded`,
    executionId: `${type}-${BUSINESS_DATE.slice(0, 7)}`,
    action: 'Waiver approved',
    actionType: 'Override',
    initiatedBy: c.waiver.by,
    role: c.waiver.role,
    approver: me.name,
    timestamp: nowStamp(),
    scope: `${type} · ${c.waiver.exceptionId ?? 'prerequisite'}`,
    outcome: 'Overridden',
    overrideReason: c.waiver.reason,
    parameters: { summary: [['Submitted by', c.waiver.by], ['Approved by', me.name], ['Reason', c.waiver.reason]], raw: { type } },
  });
  return true;
}

export async function runProcessing(type) {
  if (!closeState(type).satisfied) return false;
  const me = actorOps();
  updateClose(type, { processing: 'In Progress' });
  await wait(1600);
  updateClose(type, { processing: 'Completed', gl: 'In Progress' });
  await wait(1600);
  updateClose(type, { gl: 'Posted' });
  await wait(900);
  updateClose(type, { reconciled: true });
  addAudit({
    title: `${type} processing & GL posting`,
    executionId: `EXE-${compact(BUSINESS_DATE)}-${type}-PRC`,
    action: `${type} processing`,
    actionType: 'Execution',
    initiatedBy: me.name,
    role: me.label,
    timestamp: nowStamp(),
    scope: `${type} · ${type === 'EOM' ? BUSINESS_DATE.slice(0, 7) : `FY${BUSINESS_DATE.slice(0, 4)}`}`,
    parameters: { summary: [['Processing', 'Completed'], ['GL posting', 'Posted'], ['Books reconciled', `${state.period[type].recon.length} / ${state.period[type].recon.length}`]], raw: { type } },
  });
  return true;
}

export function signOff(type) {
  const c = state.period[type];
  const me = actorOps();
  if (!canSignOff() || !(c.processing === 'Completed' && c.gl === 'Posted' && c.reconciled)) return false;
  const at = nowStamp();
  const sha = fingerprint(`${type}-${BUSINESS_DATE}-${me.name}-${at}`);
  updateClose(type, { signOff: { by: me.name, role: type === 'EOY' ? 'CFO / Financial Control' : 'Financial Controller', at, sha256: sha } });
  addAudit({
    title: `${type} sign-off executed`,
    executionId: `EXE-${compact(BUSINESS_DATE)}-${type}-SGN`,
    action: 'Period sign-off',
    actionType: 'Sign-off',
    initiatedBy: me.name,
    role: me.label,
    timestamp: at,
    scope: `${type} · ${type === 'EOM' ? BUSINESS_DATE.slice(0, 7) : `FY${BUSINESS_DATE.slice(0, 4)}`}`,
    parameters: { summary: [['Signer', me.name], ['SHA-256', `${sha.slice(0, 16)}…`]], raw: { type, sha256: sha } },
  });
  return true;
}

/* ---------- diagnostics ---------- */

export function stageHistory(stages) {
  return stages.map((s, i) => ({
    ...s,
    runs: Array.from({ length: 30 }, (_, k) => {
      const base = s.expected;
      const wobble = ((k * 7 + i * 13) % 21) - 10;
      const spike = (k + i) % 17 === 0;
      const fast = (k + 2 * i) % 19 === 0;
      const v = Math.round(base * (1 + wobble / 100) * (spike ? 1.45 : fast ? 0.72 : 1));
      return { run: 30 - k, date: businessDays(31)[30 - k - 1], duration: v, flag: spike ? 'spike' : fast ? 'fast' : 'normal' };
    }),
  }));
}
