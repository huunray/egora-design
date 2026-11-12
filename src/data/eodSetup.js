import { useSyncExternalStore } from 'react';
import { todayIso } from '../utils/format.js';

/*
 * Processing Cycle Setup (Configuration › Processing Cycle Setup): what runs at end of day, in what order, when, and under what
 * safety checks. In-memory mock store; everything resets on reload. Every change writes a configuration
 * history entry, and history entries are never edited or deleted.
 */

export const EOD_BASE = '/configuration/eod-setup';
export const PYTHON_NEW = `${EOD_BASE}/processors/python/new`;
export const pythonEditPath = (id) => `${EOD_BASE}/processors/python/${id}`;
export const SCHEDULE_NEW = `${EOD_BASE}/schedules/new`;
export const scheduleEditPath = (id) => `${EOD_BASE}/schedules/${id}/edit`;
// The signed-in user is the Administrator, who both builds and approves processors; the other two name the people in the seed data
export const PEOPLE = {
  admin: { key: 'admin', label: 'Administrator', name: 'Pamela Ogochukwu', role: 'Administrator', initials: 'PO' },
  developer: { key: 'developer', label: 'Developer', name: 'Femi Adewale', role: 'Lead Integration Developer', initials: 'FA' },
  approver: { key: 'approver', label: 'IT approver', name: 'Ngozi Okafor', role: 'IT Operations & Quality Approver', initials: 'NO' },
};

export const PIPELINE_IDS = ['EOD', 'EOM', 'EOY'];
export const MODE_LABEL = { Sequential: 'Linear', Parallel: 'Parallel' };
export const CONDITIONS = {
  'On Success': { label: 'Only if all succeed', short: 'Only if all succeed' },
  'On Complete': { label: 'Also if some finish with warnings', short: 'Also if some finish with warnings' },
  'Strict Zero Defect': { label: 'Strict zero defect', short: 'Strict zero defect' },
};
export const CYCLE_TIMES = [15, 20, 25, 30, 45, 60, 90, 120, 180];
export const LEAD_TIMES = [15, 30, 60];
export const NOTIFY_ROLES = ['Trade Operations', 'EOD owner', 'System Administrator', 'Branch Operations', 'Compliance'];
export const CHANNELS = [
  { value: 'in_app', label: 'In-app' },
  { value: 'email', label: 'Email' },
];
export const HOLIDAY_COUNTRY = 'Nigeria';
export const TIMEZONE = 'WAT (UTC+1)';
export const SESSION_EXCEPTIONS = ['EOD team', 'System administrators', 'Compliance officers'];
export const WARN_LEADS = [5, 10, 15, 30];
export const DEFAULT_BROADCAST = "EOD starts at 19:00. Save your work; you'll be signed out.";
export const MAX_RETRIES = 5;
export const JAR_LIMIT_MB = 50;

/* ---------- seed: processors ---------- */

const JAR = 'trade-finance-eod-processors.jar';
const jarSource = (v = '2.4.0') => `JAR · ${JAR} ${v}`;

const SANCTIONS_CODE = `def run(context):
    records = context.records("settlements")
    flagged = 0
    for r in records:
        if r["status"] == "HOLD":
            flagged += 1
    context.log(f"Screened {len(records)} settlements")
    return context.result(processed=len(records), flagged=flagged, message="Sanctions screening complete")
`;

const jarProc = (id, cls, displayName, description, extra = {}) => ({
  id,
  technicalName: `com.egora.eod.${cls}`,
  displayName,
  description,
  source: jarSource(),
  sourceType: 'jar',
  version: '2.4.0',
  activeVersion: '2.4.0',
  status: 'Active',
  isCustom: false,
  lastUpdated: '2026-09-14T10:20:00',
  lastUpdatedBy: PEOPLE.developer.name,
  detectedType: 'JavaBatchProcessor',
  scanResult: '4 checks passed · Clean',
  releaseNotes: '',
  versionHistory: [{ version: '2.4.0', updatedAt: '2026-09-14T10:20:00', updatedBy: PEOPLE.developer.name, approvedBy: PEOPLE.approver.name, reason: 'Release 2.4.0', status: 'Active' }],
  ...extra,
});

const SEED_PROCESSORS = [
  jarProc('P01', 'FxRateValidation', 'FX Rate Validation', 'Checks the FX rates used for the business date.'),
  jarProc('P02', 'TradeDocumentValidation', 'Trade Document Validation', 'Validates trade documents before cutoff.'),
  jarProc('P03', 'LcComplianceCheck', 'LC Compliance Check', 'Runs the LC compliance checks.'),
  jarProc('P04', 'SettlementInstructionValidation', 'Settlement Instruction Validation', 'Validates settlement instructions.'),
  jarProc('P05', 'TradePositionReconciliation', 'Trade Position Reconciliation', 'Reconciles trade positions against the ledger.'),
  jarProc('P06', 'ImportDocumentExtraction', 'Import Document Extraction', 'Extracts import documents.', {
    status: 'Draft',
    isCustom: true,
    lastUpdated: '2026-10-21T15:05:00',
    versionHistory: [{ version: '2.4.0', updatedAt: '2026-10-21T15:05:00', updatedBy: PEOPLE.developer.name, reason: 'Saved as draft from JAR', status: 'Draft' }],
  }),
  jarProc('P07', 'ExportDocumentValidation', 'Export Document Validation', 'Validates export documents.', {
    status: 'Pending approval',
    isCustom: true,
    lastUpdated: '2026-10-23T11:40:00',
    submittedBy: PEOPLE.developer.name,
    submittedAt: '2026-10-23T11:40:00',
    submissionReason: 'Export documents need validating before the reporting stage.',
    versionHistory: [{ version: '2.4.0', updatedAt: '2026-10-23T11:40:00', updatedBy: PEOPLE.developer.name, reason: 'Export documents need validating before the reporting stage.', status: 'Pending approval' }],
  }),
  jarProc('P08', 'GlSettlementPosting', 'GL Settlement Posting', 'Posts settlements to the general ledger.'),
  {
    id: 'P09',
    technicalName: 'com.egora.eod.python.sanctions_screening',
    displayName: 'Sanctions Screening',
    description: 'Screens settlements for sanctions holds.',
    source: 'Python',
    sourceType: 'python',
    version: '1.0.0',
    activeVersion: '1.0.0',
    status: 'Active',
    isCustom: true,
    lastUpdated: '2026-10-02T09:15:00',
    lastUpdatedBy: PEOPLE.developer.name,
    detectedType: 'PythonScriptProcessor',
    codeSnippet: SANCTIONS_CODE,
    activeVersionCode: SANCTIONS_CODE,
    permissionType: 'read_only',
    timeoutMinutes: 10,
    runtime: 'Python 3.11',
    testResult: { status: 'Passed', recordsProcessed: 240, duration: '1.4 s', timestamp: '2026-10-02T09:10:00' },
    versionHistory: [{ version: '1.0.0', updatedAt: '2026-10-02T09:15:00', updatedBy: PEOPLE.developer.name, approvedBy: PEOPLE.approver.name, reason: 'Tested and saved as draft', status: 'Active', codeSnippet: SANCTIONS_CODE }],
  },
  jarProc('P10', 'InterestAccrualFeeAmortization', 'Interest Accrual & Fee Amortization', 'Accrues interest and amortises fees.'),
  jarProc('P11', 'LcCommissionAccrual', 'Commission & Guarantee Fee Accrual', 'Accrues LC commission and guarantee fees.'),
  jarProc('P12', 'MarkToMarketValuation', 'Mark-to-Market FX & Exposure Valuation', 'Revalues FX and exposures at market.'),
  jarProc('P13', 'ContingentLiabilityRollForward', 'Contingent Liability Roll-Forward', 'Rolls contingent liabilities forward.'),
  jarProc('P14', 'ValueDateMaturityAdvancement', 'Value Date & Maturity Advancement', 'Advances value dates and maturities.'),
  jarProc('P15', 'FinStatRegulatoryExtract', 'Central Bank Regulatory Extract (FinStat)', 'Produces the central bank FinStat extract.'),
  jarProc('P16', 'EodCompletenessCertificate', 'EOD Completeness & Audit Certificate', 'Confirms completeness and issues the audit certificate.'),
  jarProc('P17', 'SwiftMessageArchival', 'SWIFT Trade Message Archival', 'Archives SWIFT trade messages.'),
  jarProc('P18', 'MilestoneProcessor', 'Milestone Processor', 'Processes milestones.'),
];

// what a scan of the trade-finance processors package finds (classes implementing EodProcessor, and skipped ones)
export const JAR_CLASSES = SEED_PROCESSORS.filter((p) => p.sourceType === 'jar').map((p) => ({ technicalName: p.technicalName, displayName: p.displayName, description: p.description }));
export const JAR_SKIPPED = [
  { technicalName: 'com.egora.eod.util.DateUtils', reason: 'Utility class' },
  { technicalName: 'com.egora.eod.model.TradeRecord', reason: 'Data model' },
];

/* ---------- seed: pipelines ---------- */

const stage = (id, name, mode, processorIds) => ({
  id,
  name,
  description: '',
  executionMode: mode,
  processorIds,
  status: 'Configured',
  timeoutMinutes: 15,
  failPolicy: 'Abort Pipeline',
  processorConfigs: Object.fromEntries(processorIds.map((p) => [p, { failPolicy: 'stop', retryCount: 2 }])),
});
const dep = (id, target, on, condition = 'On Success') => ({ id, targetStageId: target, dependsOnStageIds: on, executionCondition: condition, isCriticalPath: true, notes: '' });
const clone = (v) => JSON.parse(JSON.stringify(v));

const pipeline = (id, name, description, version, stages, dependencies, publishedAt) => ({
  id,
  name,
  description,
  version,
  stages,
  dependencies,
  publishedAt,
  publishedBy: PEOPLE.developer.name,
  lastPublished: { stages: clone(stages), dependencies: clone(dependencies), version },
});

const SEED_PIPELINES = [
  pipeline(
    'EOD',
    'EOD',
    'End of day · runs every business day',
    '12.4',
    [
      stage('S01', 'Trade & Position Cutoff', 'Sequential', ['P02', 'P04']),
      stage('S02', 'Static & Reference Data Validation', 'Parallel', ['P01', 'P03', 'P09']),
      stage('S03', 'Accrual Processing', 'Parallel', ['P10', 'P11']),
      stage('S04', 'Valuation & Revaluation', 'Parallel', ['P12']),
      stage('S05', 'General Ledger Posting', 'Sequential', ['P08']),
      stage('S06', 'Position Roll-Forward', 'Sequential', ['P13', 'P14']),
      stage('S07', 'Milestone Processing', 'Sequential', ['P18']),
      stage('S08', 'Subledger vs GL Reconciliation', 'Parallel', ['P05']),
      stage('S09', 'Reporting & Completeness Confirmation', 'Sequential', ['P15', 'P17', 'P16']),
    ],
    [
      dep('D03', 'S03', ['S01', 'S02']),
      dep('D04', 'S04', ['S03']),
      dep('D05', 'S05', ['S04']),
      dep('D06', 'S06', ['S05']),
      dep('D07', 'S07', ['S06']),
      dep('D08', 'S08', ['S05', 'S07'], 'Strict Zero Defect'),
      dep('D09', 'S09', ['S08']),
    ],
    '2026-10-19T18:10:00'
  ),
  pipeline(
    'EOM',
    'EOM',
    'End of month · runs at month-end',
    '1.0',
    [
      stage('M01', 'Trade & Position Cutoff', 'Sequential', ['P02']),
      stage('M02', 'Static & Reference Data Validation', 'Parallel', ['P01']),
      stage('M03', 'Month-End Interest & Fee Capitalization', 'Sequential', ['P10']),
      stage('M04', 'General Ledger Period-End Rollover', 'Sequential', ['P08']),
      stage('M05', 'Contingent Liability & Tenor Rollover', 'Sequential', ['P13']),
      stage('M06', 'Month-End Subledger vs GL Parity', 'Parallel', ['P05']),
    ],
    [dep('DM03', 'M03', ['M01', 'M02']), dep('DM04', 'M04', ['M03']), dep('DM05', 'M05', ['M04']), dep('DM06', 'M06', ['M05'])],
    '2026-09-30T17:40:00'
  ),
  pipeline(
    'EOY',
    'EOY',
    'End of year · runs at year-end',
    '1.0',
    [
      stage('Y01', 'Regulatory Cutoff & Sanctions Audit', 'Sequential', ['P09']),
      stage('Y02', 'Statutory Exposure & Capital Snapshot', 'Parallel', ['P12']),
      stage('Y03', 'Central Bank FinStat Data Extract', 'Sequential', ['P15']),
      stage('Y04', 'Audit Trail & Cryptographic Certificate', 'Sequential', ['P16']),
    ],
    [dep('DY02', 'Y02', ['Y01']), dep('DY03', 'Y03', ['Y02']), dep('DY04', 'Y04', ['Y03'])],
    '2026-09-30T17:55:00'
  ),
];

/* ---------- seed: schedules ---------- */

// per-pipeline defaults (Appendix C)
export const SCHEDULE_DEFAULTS = {
  EOD: { name: 'EOD · Standard', runsOn: 'Every business day', startOption: 'time', startTime: '19:00', cycle: 30, sla: 30 },
  EOM: { name: 'EOM · Month-end', runsOn: 'Last business day of the month', startOption: 'after_eod', startTime: '20:00', cycle: 90, sla: 90 },
  EOY: { name: 'EOY · Year-end', runsOn: 'Last business day of the year', startOption: 'after_eom', startTime: '21:00', cycle: 120, sla: 120 },
};

const times = (from, to) => {
  const out = [];
  for (let m = from; m <= to; m += 30) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  return out;
};
// start options per pipeline: [{ value, label, option }]
export const START_OPTIONS = {
  EOD: times(18 * 60, 21 * 60).map((t) => ({ value: `time:${t}`, label: `${t} WAT` })),
  EOM: [{ value: 'after_eod', label: "After today's EOD completes" }, ...times(20 * 60, 22 * 60).map((t) => ({ value: `time:${t}`, label: `${t} WAT` }))],
  EOY: [
    { value: 'after_eom', label: "After today's EOM completes" },
    { value: 'after_eod', label: "After today's EOD completes" },
    ...times(21 * 60, 22 * 60 + 30).map((t) => ({ value: `time:${t}`, label: `${t} WAT` })),
  ],
};

// run history used by the timing analysis
export const RUN_HISTORY = {
  EOD: { min: 18, max: 24, avg: 21, runs: 20 },
  EOM: { min: 68, max: 78, avg: 74, runs: 12 },
};

const SEED_SCHEDULES = [
  {
    id: 'SCH-EOD',
    pipelineId: 'EOD',
    ...SCHEDULE_DEFAULTS.EOD,
    status: 'Active',
    suspendedUntil: null,
    suspendedReason: '',
    notifyBeforeStart: true,
    notifyLeadTime: 30,
    notifyRoles: ['Trade Operations', 'EOD owner'],
    notifyChannels: ['in_app', 'email'],
  },
  {
    id: 'SCH-EOM',
    pipelineId: 'EOM',
    ...SCHEDULE_DEFAULTS.EOM,
    status: 'Active',
    suspendedUntil: null,
    suspendedReason: '',
    notifyBeforeStart: true,
    notifyLeadTime: 30,
    notifyRoles: ['Trade Operations', 'EOD owner'],
    notifyChannels: ['in_app'],
  },
];

/* ---------- seed: pre-run checks (Appendix B) ---------- */

const check = (id, name, description, appliesTo, extra = {}) => ({ id, name, description, appliesTo, severity: 'Blocking', pipelineSeverity: {}, isLocked: false, isEnabled: true, settings: {}, ...extra });
const SEED_CHECKS = [
  check('C01', 'Pipeline published', 'The pipeline has been published.', ['EOD', 'EOM', 'EOY'], { isLocked: true }),
  check('C02', 'Business date correct', "Today is a business day and hasn't been closed yet.", ['EOD', 'EOM', 'EOY'], { isLocked: true }),
  check('C03', 'Connected systems reachable', 'The platform can connect to the selected systems.', ['EOD', 'EOM', 'EOY'], { settings: { connectedSystems: ['Core banking', 'SWIFT'] } }),
  check('C04', 'Previous EOD completed', "Yesterday's EOD finished successfully.", ['EOD'], { isLocked: true }),
  check('C05', 'Pending transactions', 'Counts deals and approvals still waiting.', ['EOD', 'EOM', 'EOY'], {
    severity: 'Warning',
    pipelineSeverity: { EOD: 'Warning', EOM: 'Warning', EOY: 'Blocking' },
    settings: { pendingThreshold: 20 },
  }),
  check('C06', 'Daily FX fixing rates loaded', "Today's official FX rates have been received.", ['EOD']),
  check('C07', "Today's EOD completed", "Today's EOD finished successfully.", ['EOM'], { isLocked: true }),
  check('C08', 'Month-end rates loaded', 'Special month-end rates have been received.', ['EOM', 'EOY']),
  check('C09', 'December month-end completed', 'December month-end finished successfully.', ['EOY'], { isLocked: true }),
  check('C10', 'Finance sign-off received', 'Finance sign-off has been received.', ['EOY']),
];
export const CONNECTED_SYSTEMS = ['Core banking', 'SWIFT'];

const SEED_SESSION = {
  warnUsers: true,
  warnLead: 10,
  message: DEFAULT_BROADCAST,
  signOut: true,
  blockSignIns: true,
  exceptions: ['EOD team'],
};

/* ---------- seed: configuration history ---------- */

const who = (p) => ({ name: p.name, role: p.role, initials: p.initials });
const SEED_HISTORY = [
  {
    id: 'H008',
    at: '2026-10-23T11:40:00',
    user: who(PEOPLE.developer),
    pipeline: 'EOD',
    area: 'Processor',
    change: "Submitted 'Export Document Validation' for approval",
    before: 'Draft',
    after: 'Pending approval',
    reason: 'Export documents need validating before the reporting stage.',
    version: 'v2.4.0 Draft',
    approvedBy: 'Not required',
    publishedIn: 'Draft · not yet live',
  },
  {
    id: 'H007',
    at: '2026-10-21T15:05:00',
    user: who(PEOPLE.developer),
    pipeline: 'EOD',
    area: 'Processor',
    change: 'Saved 2 processors as draft from trade-finance-eod-processors.jar',
    before: '16 processors',
    after: '18 processors',
    reason: 'Adds import and export document processors.',
    version: 'Draft',
    approvedBy: 'Not required',
    publishedIn: 'Draft · not yet live',
  },
  {
    id: 'H006',
    at: '2026-10-19T18:10:00',
    user: who(PEOPLE.developer),
    pipeline: 'EOD',
    area: 'Release',
    change: 'Published Release v12.4 to Live EOD Engine',
    before: 'EOD v12.3',
    after: 'EOD v12.4',
    reason: '9 stages · 16 processors · 7 dependency rules validated',
    version: 'EOD v12.4',
    approvedBy: PEOPLE.approver.name,
    publishedIn: 'EOD v12.4',
  },
  {
    id: 'H005',
    at: '2026-10-12T09:30:00',
    user: who(PEOPLE.developer),
    pipeline: 'Shared',
    area: 'Pre-run check',
    change: "Enabled pre-run check 'Daily FX fixing rates loaded'",
    before: 'Disabled',
    after: 'Blocking · Enabled',
    reason: 'No reason required',
    version: '—',
    approvedBy: 'Not required',
    publishedIn: '—',
  },
  {
    id: 'H004',
    at: '2026-10-02T09:20:00',
    user: who(PEOPLE.approver),
    pipeline: 'EOD',
    area: 'Processor',
    change: 'Approved Sanctions Screening (v1.0.0) for production use',
    before: 'Pending approval',
    after: 'Active',
    reason: 'No reason required',
    version: 'v1.0.0 Active',
    approvedBy: PEOPLE.approver.name,
    publishedIn: '—',
  },
  {
    id: 'H003',
    at: '2026-09-30T17:55:00',
    user: who(PEOPLE.developer),
    pipeline: 'EOY',
    area: 'Release',
    change: 'Published Release v1.0 to Live EOD Engine',
    before: 'Draft',
    after: 'EOY v1.0',
    reason: '4 stages · 4 processors · 3 dependency rules validated',
    version: 'EOY v1.0',
    approvedBy: PEOPLE.approver.name,
    publishedIn: 'EOY v1.0',
  },
  {
    id: 'H002',
    at: '2026-09-30T17:40:00',
    user: who(PEOPLE.developer),
    pipeline: 'EOM',
    area: 'Release',
    change: 'Published Release v1.0 to Live EOD Engine',
    before: 'Draft',
    after: 'EOM v1.0',
    reason: '6 stages · 6 processors · 4 dependency rules validated',
    version: 'EOM v1.0',
    approvedBy: PEOPLE.approver.name,
    publishedIn: 'EOM v1.0',
  },
  {
    id: 'H001',
    at: '2026-09-28T16:00:00',
    user: who(PEOPLE.developer),
    pipeline: 'EOD',
    area: 'Schedule',
    change: 'Updated schedule EOD · Standard',
    before: 'Starts at: 18:30 WAT',
    after: 'Runs: Every business day · Starts at: 19:00 WAT · SLA: 30 min',
    reason: 'No reason required',
    version: '—',
    approvedBy: 'Not required',
    publishedIn: '—',
  },
];

/* ---------- store ---------- */

let state = {
  role: 'admin',
  processors: SEED_PROCESSORS,
  pipelines: SEED_PIPELINES,
  schedules: SEED_SCHEDULES,
  checks: SEED_CHECKS,
  session: SEED_SESSION,
  history: SEED_HISTORY,
};

const listeners = new Set();
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const set = (patch) => {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  listeners.forEach((l) => l());
};

export const useEod = () => useSyncExternalStore(subscribe, () => state);
export const getEod = () => state;

let seq = 100;
const nextId = (prefix) => `${prefix}${++seq}`;
const now = () => new Date().toISOString();
export const actor = () => PEOPLE[state.role];
export const canDevelop = (role = state.role) => role === 'admin' || role === 'developer';
export const canApproveIT = (role = state.role) => role === 'admin' || role === 'approver';

const log = (entry) => {
  const e = {
    id: nextId('H'),
    at: now(),
    user: who(actor()),
    reason: 'No reason required',
    version: '—',
    approvedBy: 'Not required',
    publishedIn: '—',
    before: '—',
    after: '—',
    ...entry,
  };
  set((s) => ({ history: [e, ...s.history] }));
};


/* ---------- derived helpers ---------- */

export const stageNumber = (i) => String(i + 1).padStart(2, '0');
export const getPipeline = (id) => state.pipelines.find((p) => p.id === id);
export const getProcessor = (id) => state.processors.find((p) => p.id === id);
export const depFor = (p, stageId) => p.dependencies.find((d) => d.targetStageId === stageId);

// where a processor is used: [{ pipelineId, stageId, stageNo, stageName }]
export function usedIn(procId, pipelines = state.pipelines) {
  const out = [];
  pipelines.forEach((p) =>
    p.stages.forEach((s, i) => {
      if (s.processorIds.includes(procId)) out.push({ pipelineId: p.id, stageId: s.id, stageNo: stageNumber(i), stageName: s.name });
    })
  );
  return out;
}
export const usedInLabel = (procId, pipelines) => usedIn(procId, pipelines).map((u) => `${u.pipelineId} · Stage ${u.stageNo} ${u.stageName}`);

// a stage sits at or above one of its prerequisites
export function conflictsOf(stages, dependencies) {
  const idx = Object.fromEntries(stages.map((s, i) => [s.id, i]));
  const out = [];
  dependencies.forEach((d) => {
    d.dependsOnStageIds.forEach((pre) => {
      if (idx[pre] == null || idx[d.targetStageId] == null) return;
      if (idx[pre] >= idx[d.targetStageId]) {
        out.push({ targetId: d.targetStageId, preId: pre, target: stages[idx[d.targetStageId]], pre: stages[idx[pre]], targetNo: stageNumber(idx[d.targetStageId]), preNo: stageNumber(idx[pre]) });
      }
    });
  });
  return out;
}

// readiness of a pipeline: empty stages and order conflicts
export function issuesOf(p) {
  const empty = p.stages.map((s, i) => ({ s, i })).filter(({ s }) => s.processorIds.length === 0);
  const conflicts = conflictsOf(p.stages, p.dependencies);
  return {
    empty,
    conflicts,
    list: [
      ...empty.map(({ s, i }) => `Stage ${stageNumber(i)} (${s.name}) has no processors.`),
      ...conflicts.map((c) => `Stage ${c.targetNo} (${c.target.name}) is sequenced before prerequisite Stage ${c.preNo} (${c.pre.name}).`),
    ],
  };
}

const shape = (stages, dependencies) =>
  JSON.stringify({
    // processor order and per-processor settings count too, so they can be published
    s: stages.map((s) => [s.id, s.name, s.processorIds, s.executionMode, s.status, s.processorIds.map((id) => s.processorConfigs?.[id] ?? null)]),
    d: [...dependencies].sort((a, b) => a.targetStageId.localeCompare(b.targetStageId)).map((d) => [d.targetStageId, [...d.dependsOnStageIds].sort(), d.executionCondition]),
  });

// Draft (never published) · Published · UnpublishedChanges (edited since the last publish)
export function publicationStatus(p) {
  if (!p.publishedAt) return 'Draft';
  return shape(p.stages, p.dependencies) === shape(p.lastPublished.stages, p.lastPublished.dependencies) ? 'Published' : 'UnpublishedChanges';
}

// stages "simultaneous" in a flow column: depth = longest chain of prerequisites
export function depthOf(p) {
  const memo = {};
  const d = (id, seen = new Set()) => {
    if (memo[id] != null) return memo[id];
    if (seen.has(id)) return 0;
    seen.add(id);
    const dep = depFor(p, id);
    const v = dep && dep.dependsOnStageIds.length ? 1 + Math.max(...dep.dependsOnStageIds.map((x) => d(x, seen))) : 0;
    memo[id] = v;
    return v;
  };
  return Object.fromEntries(p.stages.map((s) => [s.id, d(s.id)]));
}

export const bumpMinor = (v) => {
  const [a = 1, b = 0] = String(v).split('.').map(Number);
  return `${a}.${b + 1}.0`;
};

// a schedule whose suspension date has passed is active again
export function scheduleStatus(s) {
  if (s.status === 'Suspended' && s.suspendedUntil && s.suspendedUntil < todayIso()) return 'Active';
  return s.status;
}

/* ---------- processors ---------- */

const updateProcessor = (id, patch) => set((s) => ({ processors: s.processors.map((p) => (p.id === id ? { ...p, ...(typeof patch === 'function' ? patch(p) : patch) } : p)) }));

// JAR drafts: new classes become new processors; a known technical name updates that processor and resets it to Draft
export function saveJarDrafts({ fileName, version, releaseNotes, picks, replaceId }) {
  const me = actor();
  const at = now();
  const source = `JAR · ${fileName.replace(/\.jar$/i, '')} ${version}`;
  const created = [];
  const beforeCount = state.processors.length;
  let processors = [...state.processors];
  picks.forEach((c) => {
    const existing = replaceId ? processors.find((p) => p.id === replaceId) : processors.find((p) => p.technicalName.toLowerCase() === c.technicalName.toLowerCase());
    const entry = { version, updatedAt: at, updatedBy: me.name, reason: releaseNotes || 'Saved as draft from JAR', status: 'Draft' };
    if (existing) {
      processors = processors.map((p) =>
        p.id === existing.id
          ? { ...p, displayName: c.displayName, description: c.description, version, source, status: 'Draft', isCustom: true, lastUpdated: at, lastUpdatedBy: me.name, releaseNotes, scanResult: '4 checks passed · Clean', rejectionReason: '', versionHistory: [entry, ...(p.versionHistory ?? [])] }
          : p
      );
    } else {
      const p = {
        id: nextId('P'),
        technicalName: c.technicalName,
        displayName: c.displayName,
        description: c.description,
        source,
        sourceType: 'jar',
        version,
        activeVersion: null,
        status: 'Draft',
        isCustom: true,
        lastUpdated: at,
        lastUpdatedBy: me.name,
        detectedType: 'JavaBatchProcessor',
        scanResult: '4 checks passed · Clean',
        releaseNotes,
        versionHistory: [entry],
      };
      processors = [...processors, p];
    }
    created.push(c.displayName);
  });
  set({ processors });
  log({
    pipeline: 'EOD',
    area: 'Processor',
    change: `Saved ${created.length} processor${created.length === 1 ? '' : 's'} as draft from ${fileName}`,
    before: `${beforeCount} processors`,
    after: `${state.processors.length} processors · ${created.join(', ')}`,
    reason: releaseNotes || 'No reason required',
    version: 'Draft',
    publishedIn: 'Draft · not yet live',
  });
  return created.length;
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

// Python drafts: a new processor, or a new draft version of an existing one (the active version keeps running)
export function savePythonDraft({ id, displayName, description, permissionType, timeoutMinutes, codeSnippet, testResult }) {
  const me = actor();
  const at = now();
  if (id) {
    const p = getProcessor(id);
    const wasLive = p.status === 'Active' || p.status === 'Inactive';
    const version = wasLive ? bumpMinor(p.version) : p.version;
    updateProcessor(id, {
      displayName,
      description,
      permissionType,
      timeoutMinutes,
      codeSnippet,
      testResult,
      version,
      status: 'Draft',
      rejectionReason: '',
      lastUpdated: at,
      lastUpdatedBy: me.name,
      versionHistory: [{ version, updatedAt: at, updatedBy: me.name, reason: 'Tested and saved as draft', status: 'Draft', codeSnippet }, ...(p.versionHistory ?? []).filter((v) => !(v.version === version && v.status === 'Draft'))],
    });
    log({ pipeline: 'EOD', area: 'Processor', change: `Saved '${displayName}' as draft`, before: `v${p.version} ${p.status}`, after: `v${version} Draft`, reason: 'Tested and saved as draft', version: `v${version} Draft`, publishedIn: 'Draft · not yet live' });
    return id;
  }
  const newId = nextId('P');
  set((s) => ({
    processors: [
      ...s.processors,
      {
        id: newId,
        technicalName: `com.egora.eod.python.${slug(displayName)}`,
        displayName,
        description,
        source: 'Python',
        sourceType: 'python',
        version: '1.0.0',
        activeVersion: null,
        status: 'Draft',
        isCustom: true,
        lastUpdated: at,
        lastUpdatedBy: me.name,
        detectedType: 'PythonScriptProcessor',
        codeSnippet,
        activeVersionCode: '',
        permissionType,
        timeoutMinutes,
        runtime: 'Python 3.11',
        testResult,
        versionHistory: [{ version: '1.0.0', updatedAt: at, updatedBy: me.name, reason: 'Tested and saved as draft', status: 'Draft', codeSnippet }],
      },
    ],
  }));
  log({ pipeline: 'EOD', area: 'Processor', change: `Saved '${displayName}' as draft`, before: '—', after: 'v1.0.0 Draft', reason: 'Tested and saved as draft', version: 'v1.0.0 Draft', publishedIn: 'Draft · not yet live' });
  return newId;
}

export function submitProcessor(id, reason) {
  const me = actor();
  const p = getProcessor(id);
  updateProcessor(id, (x) => ({
    status: 'Pending approval',
    submittedBy: me.name,
    submittedAt: now(),
    submissionReason: reason,
    versionHistory: (x.versionHistory ?? []).map((v, i) => (i === 0 ? { ...v, status: 'Pending approval', reason } : v)),
  }));
  log({ pipeline: 'EOD', area: 'Processor', change: `Submitted '${p.displayName}' for approval`, before: 'Draft', after: 'Pending approval', reason, version: `v${p.version} Draft`, publishedIn: 'Draft · not yet live' });
}

export function withdrawProcessor(id) {
  const p = getProcessor(id);
  updateProcessor(id, (x) => ({ status: 'Draft', versionHistory: (x.versionHistory ?? []).map((v, i) => (i === 0 ? { ...v, status: 'Draft' } : v)) }));
  log({ pipeline: 'EOD', area: 'Processor', change: `Withdrew '${p.displayName}' from approval`, before: 'Pending approval', after: 'Draft', reason: 'Author recalled submission for further edits', version: `v${p.version} Draft`, publishedIn: 'Draft · not yet live' });
}

// the approver must be a different person from the author or submitter (always on)
export const isAuthor = (p, person = actor()) => [p.submittedBy, p.lastUpdatedBy].includes(person.name);

export function approveProcessor(id) {
  const me = actor();
  const p = getProcessor(id);
  if (isAuthor(p, me)) return false;
  updateProcessor(id, (x) => ({
    status: 'Active',
    activeVersion: x.version,
    activeVersionCode: x.codeSnippet ?? x.activeVersionCode,
    rejectionReason: '',
    versionHistory: (x.versionHistory ?? []).map((v, i) => (i === 0 ? { ...v, status: 'Active', approvedBy: me.name } : v.status === 'Active' ? { ...v, status: 'Superseded' } : v)),
  }));
  log({ pipeline: 'EOD', area: 'Processor', change: `Approved ${p.displayName} (v${p.version}) for production use`, before: 'Pending approval', after: 'Active', version: `v${p.version} Active`, approvedBy: me.name });
  return true;
}

export function rejectProcessor(id, reason) {
  const p = getProcessor(id);
  updateProcessor(id, (x) => ({ status: 'Draft', rejectionReason: reason, versionHistory: (x.versionHistory ?? []).map((v, i) => (i === 0 ? { ...v, status: 'Rejected', reason } : v)) }));
  log({ pipeline: 'EOD', area: 'Processor', change: `Rejected '${p.displayName}'`, before: 'Pending approval', after: 'Draft', reason, version: `v${p.version} Draft`, publishedIn: 'Draft · not yet live' });
}

export function setProcessorActive(id, active) {
  const p = getProcessor(id);
  updateProcessor(id, { status: active ? 'Active' : 'Inactive', lastUpdated: now(), lastUpdatedBy: actor().name });
  log({ pipeline: 'EOD', area: 'Processor', change: `Marked '${p.displayName}' as ${active ? 'Active' : 'Inactive'}`, before: p.status, after: active ? 'Active' : 'Inactive', version: `v${p.version}` });
}

export function deleteProcessor(id) {
  const p = getProcessor(id);
  set((s) => ({
    processors: s.processors.filter((x) => x.id !== id),
    pipelines: s.pipelines.map((pl) => ({ ...pl, stages: pl.stages.map((st) => ({ ...st, processorIds: st.processorIds.filter((x) => x !== id) })) })),
  }));
  log({ pipeline: 'EOD', area: 'Processor', change: `Deleted processor '${p.displayName}'`, before: p.status, after: 'Deleted', version: `v${p.version}` });
}

/* ---------- pipelines & stages ---------- */

const updatePipeline = (pid, fn) => set((s) => ({ pipelines: s.pipelines.map((p) => (p.id === pid ? { ...p, ...fn(p) } : p)) }));
const updateStage = (pid, sid, patch) => updatePipeline(pid, (p) => ({ stages: p.stages.map((s) => (s.id === sid ? { ...s, ...(typeof patch === 'function' ? patch(s) : patch) } : s)) }));
const stageLabel = (p, sid) => {
  const i = p.stages.findIndex((s) => s.id === sid);
  return `Stage ${stageNumber(i)} (${p.stages[i]?.name})`;
};
const draftVersion = { version: 'Draft', publishedIn: 'Draft · not yet live' };

export function addStage(pid, name, description) {
  const s = { ...stage(nextId('ST'), name.trim(), 'Sequential', []), description: description.trim() };
  updatePipeline(pid, (p) => ({ stages: [...p.stages, s] }));
  const p = getPipeline(pid);
  log({ pipeline: pid, area: 'Stage', change: `Added ${stageLabel(p, s.id)}`, after: `${s.name} · Linear`, ...draftVersion });
  return s.id;
}

export function editStage(pid, sid, { name, description, active }) {
  const p = getPipeline(pid);
  const before = p.stages.find((s) => s.id === sid);
  updateStage(pid, sid, { name: name.trim(), description: description.trim(), status: active ? (before.status === 'Inactive' ? 'Configured' : before.status) : 'Inactive' });
  log({ pipeline: pid, area: 'Stage', change: `Edited ${stageLabel(p, sid)}`, before: `${before.name} · ${before.status}`, after: `${name.trim()} · ${active ? 'Active' : 'Inactive'}`, ...draftVersion });
}

export function setStageActive(pid, sid, active) {
  const p = getPipeline(pid);
  updateStage(pid, sid, { status: active ? 'Configured' : 'Inactive' });
  log({ pipeline: pid, area: 'Stage', change: `${active ? 'Reactivated' : 'Deactivated'} ${stageLabel(p, sid)}`, before: active ? 'Inactive' : 'Configured', after: active ? 'Configured' : 'Inactive', ...draftVersion });
}

export function setStageMode(pid, sid, mode) {
  const p = getPipeline(pid);
  updateStage(pid, sid, { executionMode: mode });
  log({ pipeline: pid, area: 'Stage', change: `Set ${stageLabel(p, sid)} execution mode`, after: MODE_LABEL[mode], ...draftVersion });
}

export function duplicateStage(pid, sid) {
  const p = getPipeline(pid);
  const i = p.stages.findIndex((s) => s.id === sid);
  const copy = { ...clone(p.stages[i]), id: nextId('ST'), name: `${p.stages[i].name} (Copy)`, status: 'Draft' };
  updatePipeline(pid, (x) => ({ stages: [...x.stages.slice(0, i + 1), copy, ...x.stages.slice(i + 1)] }));
  log({ pipeline: pid, area: 'Stage', change: `Duplicated Stage ${stageNumber(i)} (${p.stages[i].name})`, after: copy.name, ...draftVersion });
  return copy;
}

export function removeStage(pid, sid) {
  const p = getPipeline(pid);
  const label = stageLabel(p, sid);
  updatePipeline(pid, (x) => ({
    stages: x.stages.filter((s) => s.id !== sid),
    dependencies: x.dependencies
      .filter((d) => d.targetStageId !== sid)
      .map((d) => ({ ...d, dependsOnStageIds: d.dependsOnStageIds.filter((y) => y !== sid) }))
      .filter((d) => d.dependsOnStageIds.length > 0),
  }));
  log({ pipeline: pid, area: 'Stage', change: `Removed ${label}`, before: label, after: 'Removed', ...draftVersion });
}

// moving a stage is refused when it would put a stage above something it waits for
export function moveConflicts(p, from, to) {
  const order = [...p.stages];
  const [m] = order.splice(from, 1);
  order.splice(to, 0, m);
  return conflictsOf(order, p.dependencies);
}

export function moveStage(pid, from, to) {
  const p = getPipeline(pid);
  if (from === to) return { ok: true };
  const conflicts = moveConflicts(p, from, to);
  if (conflicts.length) return { ok: false, conflicts };
  const order = [...p.stages];
  const [m] = order.splice(from, 1);
  order.splice(to, 0, m);
  updatePipeline(pid, () => ({ stages: order }));
  log({ pipeline: pid, area: 'Stage', change: `Moved ${m.name} from Stage ${stageNumber(from)} to Stage ${stageNumber(to)}`, before: `Stage ${stageNumber(from)}`, after: `Stage ${stageNumber(to)}`, ...draftVersion });
  return { ok: true };
}

export function assignProcessors(pid, sid, ids) {
  const p = getPipeline(pid);
  updateStage(pid, sid, (s) => ({
    processorIds: [...s.processorIds, ...ids],
    processorConfigs: { ...s.processorConfigs, ...Object.fromEntries(ids.map((x) => [x, { failPolicy: 'stop', retryCount: 2 }])) },
  }));
  log({ pipeline: pid, area: 'Stage', change: `Assigned ${ids.length} processor${ids.length === 1 ? '' : 's'} to ${stageLabel(p, sid)}`, after: ids.map((x) => getProcessor(x)?.displayName).join(', '), ...draftVersion });
}

// add or edit one processor's settings inside a stage: position (0-based), failure policy, retries; mode is the stage's
export function saveProcessorInStage(pid, sid, { processorId, position, mode, failPolicy, retryCount, editing }) {
  const p = getPipeline(pid);
  updateStage(pid, sid, (s) => {
    const ids = s.processorIds.filter((x) => x !== processorId);
    ids.splice(Math.min(position, ids.length), 0, processorId);
    return { processorIds: ids, executionMode: mode, processorConfigs: { ...s.processorConfigs, [processorId]: { failPolicy, retryCount: Math.max(0, Math.min(MAX_RETRIES, retryCount)) } } };
  });
  log({
    pipeline: pid,
    area: 'Stage',
    change: `${editing ? 'Updated' : 'Added'} '${getProcessor(processorId)?.displayName}' in ${stageLabel(p, sid)}`,
    after: `Step ${position + 1} · ${failPolicy === 'stop' ? 'Stop stage' : 'Flag & continue'} · ${retryCount} retries`,
    ...draftVersion,
  });
}

export function unlinkProcessor(pid, sid, processorId) {
  const p = getPipeline(pid);
  updateStage(pid, sid, (s) => ({ processorIds: s.processorIds.filter((x) => x !== processorId) }));
  log({ pipeline: pid, area: 'Stage', change: `Unlinked '${getProcessor(processorId)?.displayName}' from ${stageLabel(p, sid)}`, before: getProcessor(processorId)?.displayName, after: 'Removed', ...draftVersion });
}

// one dependency record per target stage; no prerequisites removes it
export function saveDependencies(pid, sid, prereqIds, condition) {
  const p = getPipeline(pid);
  const before = depFor(p, sid);
  const names = (ids) => ids.map((x) => p.stages.find((s) => s.id === x)?.name).join(' + ') || 'None';
  updatePipeline(pid, (x) => ({
    dependencies: [
      ...x.dependencies.filter((d) => d.targetStageId !== sid),
      ...(prereqIds.length ? [{ ...(before ?? dep(nextId('D'), sid, [])), dependsOnStageIds: prereqIds, executionCondition: condition }] : []),
    ],
  }));
  log({
    pipeline: pid,
    area: 'Dependency',
    change: `Updated dependencies for ${stageLabel(p, sid)}`,
    before: before ? `${names(before.dependsOnStageIds)} · ${CONDITIONS[before.executionCondition].short}` : 'None',
    after: prereqIds.length ? `${names(prereqIds)} · ${CONDITIONS[condition].short}` : 'None',
    ...draftVersion,
  });
}

export function publishPipeline(pid) {
  const me = actor();
  const p = getPipeline(pid);
  const [major, minor = 0] = p.version.split('.').map(Number);
  const version = p.publishedAt ? `${major}.${minor + 1}` : p.version;
  const at = now();
  updatePipeline(pid, (x) => ({ version, publishedAt: at, publishedBy: me.name, lastPublished: { stages: clone(x.stages), dependencies: clone(x.dependencies), version } }));
  const procCount = p.stages.reduce((n, s) => n + s.processorIds.length, 0);
  log({
    pipeline: pid,
    area: 'Release',
    change: `Published Release v${version} to Live EOD Engine`,
    before: p.publishedAt ? `${pid} v${p.version}` : 'Draft',
    after: `${pid} v${version}`,
    reason: `${p.stages.length} stages · ${procCount} processors · ${p.dependencies.length} dependency rules validated`,
    version: `${pid} v${version}`,
    approvedBy: me.name,
    publishedIn: `${pid} v${version}`,
  });
}

export function discardChanges(pid) {
  const p = getPipeline(pid);
  updatePipeline(pid, (x) => ({ stages: clone(x.lastPublished.stages), dependencies: clone(x.lastPublished.dependencies) }));
  log({ pipeline: pid, area: 'Release', change: `Discarded unpublished changes to ${pid}`, before: 'Unpublished changes', after: `${pid} v${p.version}`, version: `${pid} v${p.version}`, publishedIn: `${pid} v${p.version}` });
}

/* ---------- schedules ---------- */

export const startLabel = (s) => (s.startOption === 'after_eod' ? "After today's EOD completes" : s.startOption === 'after_eom' ? "After today's EOM completes" : `${s.startTime} WAT`);

export function saveSchedule(data) {
  const existing = state.schedules.find((s) => s.id === data.id);
  const next = { ...existing, ...data, status: existing?.status === 'Suspended' ? existing.status : 'Active' };
  if (existing) set((s) => ({ schedules: s.schedules.map((x) => (x.id === data.id ? next : x)) }));
  else set((s) => ({ schedules: [...s.schedules, { ...next, id: nextId('SCH-'), status: 'Active', suspendedUntil: null, suspendedReason: '' }] }));
  log({
    pipeline: data.pipelineId,
    area: 'Schedule',
    change: `${existing ? 'Updated' : 'Added'} schedule ${data.name}`,
    before: existing ? `Starts at: ${startLabel(existing)} · SLA: ${existing.cycle} min` : '—',
    after: `Runs: ${data.runsOn} · Starts at: ${startLabel(data)} · SLA: ${data.cycle} min`,
  });
}

// removing a schedule leaves the pipeline manual-only (it can still be started from Processing Cycle)
export function removeSchedule(id) {
  const s = state.schedules.find((x) => x.id === id);
  set((st) => ({ schedules: st.schedules.filter((x) => x.id !== id) }));
  log({ pipeline: s.pipelineId, area: 'Schedule', change: `Removed schedule ${s.name}`, before: `Runs: ${s.runsOn} · Starts at: ${startLabel(s)} · SLA: ${s.cycle} min`, after: 'Manual only' });
}

export function suspendSchedule(id, until, reason) {
  const s = state.schedules.find((x) => x.id === id);
  set((st) => ({ schedules: st.schedules.map((x) => (x.id === id ? { ...x, status: 'Suspended', suspendedUntil: until, suspendedReason: reason } : x)) }));
  log({ pipeline: s.pipelineId, area: 'Schedule', change: `Suspended automatic start of ${s.name}`, before: 'Active', after: `Suspended until ${until}`, reason });
}

export function resumeSchedule(id) {
  const s = state.schedules.find((x) => x.id === id);
  set((st) => ({ schedules: st.schedules.map((x) => (x.id === id ? { ...x, status: 'Active', suspendedUntil: null, suspendedReason: '' } : x)) }));
  log({ pipeline: s.pipelineId, area: 'Schedule', change: `Resumed automatic start of ${s.name}`, before: 'Suspended', after: 'Active (auto-start enabled)' });
}

/* ---------- pre-run checks & session policies ---------- */

export const severityFor = (c, pid) => c.pipelineSeverity?.[pid] ?? c.severity;

// patch: { isEnabled?, settings? }; enabling sets the check to Blocking
export function updateCheck(id, patch, { summary, reason }) {
  const c = state.checks.find((x) => x.id === id);
  const next = { ...c, ...patch, settings: { ...c.settings, ...(patch.settings ?? {}) } };
  if (patch.isEnabled === true && !c.isEnabled) next.severity = 'Blocking';
  set((s) => ({ checks: s.checks.map((x) => (x.id === id ? next : x)) }));
  log({
    pipeline: 'Shared',
    area: 'Pre-run check',
    change: summary,
    before: `${c.severity} · ${c.isEnabled ? 'Enabled' : 'Disabled'}`,
    after: `${next.severity} · ${next.isEnabled ? 'Enabled' : 'Disabled'}`,
    reason: reason || 'No reason required',
  });
}

const SESSION_LABEL = { warnUsers: 'Warn signed-in users', warnLead: 'Warning lead time', message: 'Broadcast message', signOut: 'Sign out users when EOD starts', blockSignIns: 'Block sign-ins and transactions', exceptions: 'Sign-in block exceptions' };
const show = (v) => (typeof v === 'boolean' ? (v ? 'On' : 'Off') : Array.isArray(v) ? v.join(', ') : typeof v === 'number' ? `${v} min` : v);

export function updateSession(patch) {
  const before = state.session;
  set((s) => ({ session: { ...s.session, ...patch } }));
  const key = Object.keys(patch)[0];
  log({ pipeline: 'Shared', area: 'Pre-run check', change: `Changed session policy: ${SESSION_LABEL[key]}`, before: show(before[key]), after: show(patch[key]) });
}
