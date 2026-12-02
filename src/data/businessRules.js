import { useSyncExternalStore } from 'react';
import { BUSINESS_DATE, NEXT_EFFECTIVE, chainsOf, condWords, conditionKey, expressionOf, isElse, outputValueDefault, plainLanguage, setOutputs, termOf, validateDecision } from '../utils/brLogic.js';
import { recordChange } from './auditTrail.js';
import {
  BOOK_NAMES,
  BR_USERS,
  DOMAINS,
  FX_CLEAN_DEAL,
  GL_ACCOUNTS,
  MODULES,
  NEXT_POSTINGS,
  OWNERS,
  SERVICES,
  VOCABULARY_SEED,
  cond,
  reason,
  seedApprovals,
  seedGovernance,
  seedHistory,
  seedResults,
  seedRules,
  seedTemplates,
  setOut,
} from './businessRulesSeeds.js';
import { findUseCase, useCaseTerms } from './brUseCases.js';
import { MODULE_SAMPLES, MODULE_TERMS, classesFor, vocabularyFor, withModuleClasses } from './brProductClasses.js';

/*
 * Configuration › Business Rules — the in-memory store (spec EGORA_BUSINESS_RULES_SPEC.md).
 * A Rule holds Versions; a Version holds Decisions (When / If / Then IR), at most one decision table, template
 * instances (decisions with a templateId) and tests. Maker–checker: Draft → Pending approval → Live → Retired.
 * The full exported API, with shapes, is documented in the scratchpad file br-api.md (and summarised here):
 *
 *   hooks       useBrRules, useBrRule(key), useBrApprovals, useBrTemplates, useBrVocabulary, useBrGovernance,
 *               useBrResults, useBrUser, useBrAlert
 *   getters     getBrRules, findBrRule, versionOf, liveVersion, draftVersion, pendingVersions, inProgressVersion,
 *               retiredVersions, defaultVersionNo, decisionCount, findApproval, approvalForVersion, waitingCount, …
 *   lifecycle   createRule, ensureDraft, saveDecision, removeDecision, submitVersion, approve, reject, withdraw, rollback
 *   table       createTable, saveRow, removeRow, setHitPolicy, analyseTable
 *   tests       saveTest, removeTest, runTests, testsSummary, coverageOf, simulate
 *   templates   saveTemplate, applyTemplate, deleteTemplate, templateBlankCandidates, templateInstancePrefill, templateUsage
 *   evaluation  evaluate, versionForDate, describeAnswer
 *   language    plainOf, exprOf, changesOf, decisionTags, whereUsed
 *   prefills    newRulePrefill, nextDecisionPrefill, tableRowPrefill, testPrefill, REJECT_REASON_PREFILL, …
 *   AI          requestAutonomyChange, addGuardrail, setKillSwitch, liftKillSwitch, dropAllToAdvise, openSuggestion,
 *               dismissSuggestion, effectiveAutonomy, activeKillSwitches, …
 *   explain     findResult
 *   vocabulary  termImpact, termUsageCount, requestTerm, termsForRule
 */

export { DOMAINS, MODULES, OWNERS, GL_ACCOUNTS, BR_USERS, FX_CLEAN_DEAL, BOOK_NAMES, BUSINESS_DATE, NEXT_EFFECTIVE };

/* ======================================================================
 * reference lists
 * ==================================================================== */

export const HIT_POLICIES = [
  { value: 'First', help: 'The first matching row answers.' },
  { value: 'Unique', help: 'At most one row may match; overlaps are errors.' },
  { value: 'Priority', help: 'The most severe matching row answers.' },
  { value: 'Collect', help: 'Every matching row adds its answer (right for validation).' },
];
export const TIERS = [
  { value: 1, label: 'Tier 1', short: 'T1', help: 'Rules only' },
  { value: 2, label: 'Tier 2', short: 'T2', help: 'AI-assisted: the agent proposes, a person decides' },
  { value: 3, label: 'Tier 3', short: 'T3', help: 'AI within bounds' },
];
export const VERSION_TONES = { Live: 'green', Draft: 'purple', 'Pending approval': 'amber', Retired: 'grey' };
export const APPROVAL_STATUSES = ['Waiting', 'Approved', 'Rejected', 'Withdrawn', 'Superseded'];
export const APPROVAL_KINDS = ['Rule set version', 'Live version change', 'Guardrail change', 'Autonomy change'];
// the kinds that are about a rule's decisions (a new version, or a change to the live version in place)
const VERSION_KINDS = ['Rule set version', 'Live version change'];
export const AUTONOMY_LEVELS = [
  { value: 'Advise', help: 'The agent proposes; a person decides every case.' },
  { value: 'Act with approval', help: 'The agent acts, and a person approves before it takes effect.' },
  { value: 'Act within bounds', help: 'The agent acts on its own inside the bounds; outside them a person decides.' },
];
export const GUARDRAIL_EFFECTS = ['Veto', 'Cap', 'Force approval'];
export const KILL_SCOPES = [
  { value: 'agent', label: 'This agent' },
  { value: 'rule', label: 'Every agent on this rule' },
  { value: 'all', label: 'All agents' },
];
export const REJECT_REASON_PREFILL = 'Please add the Treasury Committee reference before this goes live.';
export const ROLLBACK_REASON_PREFILL = 'Rolling back while the Treasury Committee reviews the latest change.';
export const KILL_REASON_PREFILL = 'Agent proposals are paused while a market disruption is reviewed.';
export const EXPLAIN_PREFILL = 'FXS-2026-0412';
export const BOUNDS_PREFILL = 'Up to USD 1,000,000 and confidence at least 0.90';
const SEV_RANK = { Error: 3, Warning: 2, Info: 1 };

/* ======================================================================
 * small helpers
 * ==================================================================== */

const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
const nowIso = () => {
  const d = new Date();
  // keep the demo's business date, with the real time of day
  return `${BUSINESS_DATE}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
};
// '2026-11-13' → '13/11/2026'
export const brDate = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso ?? '');
// '2026-11-12T10:44:00' → '12/11/2026 10:44'
export const brStamp = (iso) => (iso ? `${brDate(iso)} ${iso.slice(11, 16)}` : '');
let idSeq = 0;
const newId = (p) => `${p}${Date.now().toString(36).toUpperCase()}${(idSeq++).toString(36).toUpperCase()}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fail = (error) => ({ ok: false, error });

/* ======================================================================
 * the store
 * ==================================================================== */

let state = {
  rules: seedRules().map((r) => ({ ...r, activity: r.activity ?? seedActivity(r) })),
  approvals: seedApprovals(),
  templates: seedTemplates(),
  vocabulary: VOCABULARY_SEED,
  governance: seedGovernance(),
  results: seedResults(),
};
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

export const useBrRules = () => useSyncExternalStore(subscribe, () => state.rules);
export const useBrRule = (key) => useSyncExternalStore(subscribe, () => state.rules.find((r) => r.key === key) ?? null);
export const useBrApprovals = () => useSyncExternalStore(subscribe, () => state.approvals);
export const useBrTemplates = () => useSyncExternalStore(subscribe, () => state.templates);
export const useBrVocabulary = () => useSyncExternalStore(subscribe, () => state.vocabulary);
export const useBrGovernance = () => useSyncExternalStore(subscribe, () => state.governance);
export const useBrResults = () => useSyncExternalStore(subscribe, () => state.results);

export const getBrRules = () => state.rules;
export const getBrVocabulary = () => state.vocabulary;
export const findBrRule = (key) => state.rules.find((r) => r.key === key) ?? null;
export const findApproval = (id) => state.approvals.find((a) => a.id === id) ?? null;
export const findTemplate = (id) => state.templates.find((t) => t.id === id) ?? null;
export const termById = (id) => termOf(state.vocabulary, id) ?? null;

// replace one rule with fn(copy)
function updateRule(key, fn) {
  let out;
  const rules = state.rules.map((r) => {
    if (r.key !== key) return r;
    const copy = clone(r);
    out = fn(copy) ?? copy;
    return out;
  });
  set({ rules });
  return out;
}
const updateApproval = (id, patch) => set({ approvals: state.approvals.map((a) => (a.id === id ? { ...a, ...patch } : a)) });

/* ---------- demo users ---------- */

let userId = 'pamela';
const userListeners = new Set();
export const useBrUser = () =>
  useSyncExternalStore(
    (l) => {
      userListeners.add(l);
      return () => userListeners.delete(l);
    },
    () => BR_USERS.find((u) => u.id === userId)
  );
export const currentBrUser = () => BR_USERS.find((u) => u.id === userId);
export function setBrUser(id) {
  if (!BR_USERS.some((u) => u.id === id)) return;
  userId = id;
  userListeners.forEach((l) => l());
}
export const userWithRole = (role) => BR_USERS.find((u) => u.role === role);
const who = (user) => user ?? currentBrUser();
// the people who may change rules (create, add / edit decisions, tests, templates, submit, withdraw)
const canAuthor = (u) => ['Rule author', 'Approver'].includes(u.role);
export const canEditRules = (user) => canAuthor(who(user));

/* ---------- alerts (spec §2.2): one dismissible bar under the top bar ---------- */

let alert = null;
const alertListeners = new Set();
export const useBrAlert = () =>
  useSyncExternalStore(
    (l) => {
      alertListeners.add(l);
      return () => alertListeners.delete(l);
    },
    () => alert
  );
// tone: 'success' | 'error' | 'info'
export function brAlert(tone, text) {
  alert = text ? { id: newId('AL'), tone, text, at: Date.now() } : null;
  alertListeners.forEach((l) => l());
}
export const clearBrAlert = () => brAlert(null, null);

/* ---------- audit ---------- */

function audit(rule, user, field, from = '', to = '') {
  recordChange({ objectType: 'Business Rule', objectId: rule?.key ?? '', name: rule?.name ?? '', user: who(user).name, changes: [{ field, from, to }] });
}

/* ---------- the rule's activity log: { id, at, user, action, detail } (oldest first) ---------- */

function seedActivity(rule) {
  const out = [];
  const add = (at, user, action, detail = '') => at && out.push({ id: `AC-${rule.key}-${out.length}`, at: at.length === 10 ? `${at}T09:00:00` : at, user, action, detail });
  const vs = [...rule.versions].sort((a, b) => a.no - b.no);
  const first = vs[0];
  if (first) add(rule.createdAt ?? first.createdAt, first.author, 'Rule created', `${rule.name} (${rule.key}) with v${first.no} as a draft`);
  for (const v of vs) {
    if (v !== first) add(v.createdAt, v.author, `Version v${v.no} created`, v.basedOn ? `A new draft from v${v.basedOn}` : '');
    if (v.decisions.length) add(v.createdAt?.replace('T09:00', 'T09:20'), v.author, 'Decisions added', `${v.decisions.length === 1 ? '1 decision' : `${v.decisions.length} decisions`} in v${v.no}`);
    const submitted = v.submittedAt ?? (v.approvedAt && v.state !== 'Draft' ? new Date(new Date(v.approvedAt).getTime() - 2 * 864e5).toISOString().slice(0, 19) : null);
    if (submitted && v.state !== 'Draft') add(submitted, v.author, 'Submitted for approval', `v${v.no}${v.sourceRef ? ` · ${v.sourceRef}` : ''}`);
    if (v.rejection) add(v.rejection.at, v.rejection.by, 'Rejected', `v${v.no}: ${v.rejection.reason}`);
    if (v.approvedAt && ['Live', 'Retired'].includes(v.state)) {
      add(v.approvedAt, v.approver || 'Femi Adeyemi', 'Approved', `v${v.no}`);
      add(`${v.effective}T00:00:00`, 'System', 'Went live', `v${v.no} live from ${brDate(v.effective)}`);
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

function logActivity(key, user, action, detail = '') {
  const u = typeof user === 'string' ? { name: user } : who(user);
  updateRule(key, (r) => {
    r.activity = [...(r.activity ?? []), { id: newId('AC'), at: nowIso(), user: u.name, action, detail }];
  });
}
export const ruleActivity = (rule) => rule?.activity ?? [];

/* ======================================================================
 * versions
 * ==================================================================== */

export const versionOf = (rule, no) => rule?.versions.find((v) => v.no === Number(no)) ?? null;
export const liveVersion = (rule) => rule?.versions.find((v) => v.state === 'Live') ?? null;
export const draftVersion = (rule) => rule?.versions.find((v) => v.state === 'Draft') ?? null;
export const pendingVersions = (rule) => (rule?.versions ?? []).filter((v) => v.state === 'Pending approval').sort((a, b) => a.no - b.no);
export const retiredVersions = (rule) => (rule?.versions ?? []).filter((v) => v.state === 'Retired').sort((a, b) => b.no - a.no);
/* ---------- changing the live version in place ("a live version change") ----------
 * The live version can carry a waiting change as `pending`: a working copy of its decisions, table and tests, with
 * who and when (by, at), submittedAt + approvalId once submitted, rejection when sent back, seenBy for the approver.
 * The live version keeps answering with its approved decisions (evaluate, Explain and monitoring never read
 * `pending`). When the change is approved it merges in place: same version number, revision + 1. */
export const amendmentOf = (rule) => liveVersion(rule)?.pending ?? null;
export const isAmendmentSubmitted = (rule) => Boolean(amendmentOf(rule)?.submittedAt);
/** The version as the workspace shows it: a live version with a waiting change is shown as that change: editable
 *  like a draft while staged (state 'Draft'), locked like a pending version once submitted ('Pending approval'),
 *  with `amending: true`. Every other version is returned as it is. */
export function workingOf(rule, version) {
  const p = version?.state === 'Live' ? version.pending : null;
  if (!p) return version;
  return {
    ...version,
    decisions: p.decisions,
    table: p.table,
    tests: p.tests,
    testRun: p.testRun ?? null,
    simulation: p.simulation ?? null,
    state: p.submittedAt ? 'Pending approval' : 'Draft',
    amending: true,
    rejection: p.rejection ?? null,
    seenBy: p.seenBy ?? [],
    submittedAt: p.submittedAt ?? null,
  };
}
// "draft v10" / "the change to live v9", for messages
const whereOf = (v) => (v?.amending || (v?.state === 'Live' && v?.pending) ? `the change to live v${v.no}` : `draft v${v?.no}`);
export const changeWhere = (rule, no) => whereOf(versionOf(rule, no));

// the version being worked on: the draft, else the newest pending one
export const inProgressVersion = (rule) => draftVersion(rule) ?? pendingVersions(rule).at(-1) ?? null;
export const latestVersionNo = (rule) => Math.max(0, ...(rule?.versions ?? []).map((v) => v.no));
// the workspace opens on the in-progress version, else live, else the newest
export const defaultVersionNo = (rule) => (inProgressVersion(rule) ?? liveVersion(rule) ?? rule?.versions.at(-1))?.no ?? null;
// decisions plus the decision table (one item)
export const decisionCount = (version) => (version?.decisions.length ?? 0) + (version?.table ? 1 : 0);
export const versionLabel = (v) => (v ? `${v.state === 'Pending approval' ? 'Submitted' : v.state} v${v.no}` : '');
export const isWorked = (rule) => Boolean(rule?.worked);
export const isPosting = (rule) => Boolean(rule?.posting);
// the version that decides a deal on business date `date` (live or retired, latest effective on or before it)
export function versionForDate(rule, date) {
  return (rule?.versions ?? []).filter((v) => ['Live', 'Retired'].includes(v.state) && v.effective <= date).sort((a, b) => b.effective.localeCompare(a.effective) || b.no - a.no)[0] ?? null;
}

/* ---------- approvals ---------- */

export const waitingCount = (approvals = state.approvals) => approvals.filter((a) => a.status === 'Waiting').length;
export const approvalForVersion = (key, no) => [...state.approvals].reverse().find((a) => VERSION_KINDS.includes(a.kind) && a.ruleKey === key && a.versionNo === Number(no)) ?? null;
export const waitingApprovalForVersion = (key, no) => state.approvals.find((a) => VERSION_KINDS.includes(a.kind) && a.ruleKey === key && a.versionNo === Number(no) && a.status === 'Waiting') ?? null;
// "Femi Adeyemi" for 'Approver'
export const approverFor = (role) => userWithRole(role)?.name ?? role;

/* ======================================================================
 * language helpers (wrap brLogic with the vocabulary)
 * ==================================================================== */

export const plainOf = (decision, rule) => plainLanguage(decision, rule, state.vocabulary);
export const exprOf = (decision) => expressionOf(decision, state.vocabulary);
export const termLabel = (id) => termById(id)?.label ?? id;
// the vocabulary terms a rule's decisions can use
export const termsForRule = (rule) => (rule?.terms?.length ? withModuleClasses(rule.terms.map(termById).filter(Boolean), rule.module) : vocabularyFor(state.vocabulary, rule?.module));
// the decision's product (Product or Product class condition), for summary tables
export function productOf(decision) {
  const c = [...(decision?.when?.conds ?? []), ...(decision?.when?.groups ?? []).flatMap((g) => g.conds)].find((x) => ['product', 'productClass'].includes(x.term) && x.against !== 'TERM');
  return c ? [].concat(c.value).join(', ') : '—';
}
export const formOf = (decision) => (decision?.templateId ? 'Template' : 'Decision');
export const ruleOfTemplate = (t) => findBrRule(t.ruleKey);

// a row of the decision table as a sentence
export function rowPlain(row, table) {
  if (row.isDefault) return `Otherwise, ${Object.entries(row.outputs).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(', ') || 'no answer'}.`;
  const conds = table.condCols.filter((c) => row.cells[c] && row.cells[c] !== '-').map((c) => `${termLabel(c).replace(/^./, (x) => x.toLowerCase())} is ${row.cells[c]}`);
  const outs = Object.entries(row.outputs).filter(([k, v]) => v && k !== 'Severity').map(([k, v]) => (k === 'Reason' ? `add ${v} (${row.outputs.Severity || 'Warning'})` : `${k} ${v}`));
  return `If ${conds.join(' and ')}, then ${outs.join(', ')}.`;
}

/* ---------- what changed against live (§8.2) ---------- */

const sameDecision = (a, b) => JSON.stringify([a.name, a.when, a.then, a.priority, a.enabled, a.description]) === JSON.stringify([b.name, b.when, b.then, b.priority, b.enabled, b.description]);
const sameRow = (a, b) => JSON.stringify([a.name, a.cells, a.outputs]) === JSON.stringify([b.name, b.cells, b.outputs]);
// the version a version is compared with: live (when it isn't live itself), else what it was built on
function baseOf(rule, version) {
  if (version.amending) return versionOf(rule, version.no);
  const live = liveVersion(rule);
  if (live && live.no !== version.no) return live;
  return version.basedOn ? versionOf(rule, version.basedOn) : null;
}
// [{ kind: 'Added'|'Changed'|'Removed'|'Tests', name, text, was?, now? }]
export function changesOf(rule, version) {
  if (!rule || !version) return [];
  const base = baseOf(rule, version);
  const out = [];
  const baseDecisions = base?.decisions ?? [];
  for (const d of version.decisions) {
    const was = baseDecisions.find((x) => x.id === d.id);
    if (!was) out.push({ kind: 'Added', name: d.name, text: plainOf(d, rule), now: plainOf(d, rule) });
    else if (!sameDecision(was, d)) out.push({ kind: 'Changed', name: d.name, text: `was "${plainOf(was, rule)}" now "${plainOf(d, rule)}"`, was: plainOf(was, rule), now: plainOf(d, rule) });
  }
  for (const d of baseDecisions) if (!version.decisions.some((x) => x.id === d.id)) out.push({ kind: 'Removed', name: d.name, text: plainOf(d, rule), was: plainOf(d, rule) });
  const t = version.table;
  const bt = base?.table;
  if (t && !bt) out.push({ kind: 'Added', name: `${t.name} (decision table)`, text: `${plural(t.rows.length, 'row')}, hit policy ${t.hitPolicy}.` });
  if (!t && bt) out.push({ kind: 'Removed', name: `${bt.name} (decision table)`, text: `${plural(bt.rows.length, 'row')}.` });
  if (t && bt) {
    if (t.hitPolicy !== bt.hitPolicy) out.push({ kind: 'Changed', name: `${t.name} · hit policy`, text: `was ${bt.hitPolicy} now ${t.hitPolicy}`, was: bt.hitPolicy, now: t.hitPolicy });
    for (const r of t.rows) {
      const was = bt.rows.find((x) => x.id === r.id);
      if (!was) out.push({ kind: 'Added', name: `${t.name} · ${r.name}`, text: rowPlain(r, t), now: rowPlain(r, t) });
      else if (!sameRow(was, r)) out.push({ kind: 'Changed', name: `${t.name} · ${r.name}`, text: `was "${rowPlain(was, bt)}" now "${rowPlain(r, t)}"`, was: rowPlain(was, bt), now: rowPlain(r, t) });
    }
    for (const r of bt.rows) if (!t.rows.some((x) => x.id === r.id)) out.push({ kind: 'Removed', name: `${t.name} · ${r.name}`, text: rowPlain(r, bt), was: rowPlain(r, bt) });
  }
  const added = version.tests.filter((x) => !(base?.tests ?? []).some((y) => y.id === x.id)).length;
  const removed = (base?.tests ?? []).filter((x) => !version.tests.some((y) => y.id === x.id)).length;
  if (added || removed) out.push({ kind: 'Tests', name: 'Tests', text: [added && `${plural(added, 'test')} added`, removed && `${plural(removed, 'test')} removed`].filter(Boolean).join(', ') });
  return out;
}
export const decisionChangeCount = (rule, version) => changesOf(rule, version).filter((c) => c.kind !== 'Tests').length;

// the tags shown beside a decision in the workspace list: new | edited | no test | agent | template | pending
export function decisionTags(rule, version, decision) {
  const tags = [];
  const base = baseOf(rule, version);
  if (version.state !== 'Retired' && version.state !== 'Live') {
    const was = base?.decisions.find((x) => x.id === decision.id);
    if (!was) tags.push('new');
    else if (!sameDecision(was, decision)) tags.push('edited');
  }
  if (version.tests.length && coverageOf(rule, version).uncovered.some((u) => u.id === decision.id)) tags.push('no test');
  if (decision.then.some((a) => a.type === 'REFER')) tags.push('agent');
  if (decision.templateId) tags.push('template');
  if (decision.useCase) tags.push('use case');
  // a change to the live version: only the decisions it adds or changes are waiting
  if (version.amending) {
    if (tags.some((t) => t === 'new' || t === 'edited')) tags.push('awaiting approval');
  } else if (version.state === 'Pending approval') tags.push('pending');
  return tags;
}

// where a rule is used: { text, books: [{ decisionId, decisionName, books: [{ id, name }] }] }
export function whereUsed(rule) {
  if (!rule) return { text: '', books: [] };
  if (isPosting(rule)) {
    const v = liveVersion(rule) ?? inProgressVersion(rule);
    return {
      text: 'Trading books attach these posting decisions in Static Data › Trading Book › Posting rules.',
      books: (v?.decisions ?? []).map((d) => ({ decisionId: d.id, decisionName: d.name, books: (d.attachedOn ?? []).map((id) => ({ id, name: BOOK_NAMES[id] ?? id })) })),
    };
  }
  if (rule.key === 'fx.deal-validation')
    return { text: 'Checked by FX Deal Capture every time a deal is saved: errors block the save, warnings ask the dealer to confirm, and a referral makes the deal wait for the checker.', books: [] };
  return { text: `Called by ${rule.module}.`, books: [] };
}

/* ======================================================================
 * evaluation (§10.1 "How the answer is combined")
 * ==================================================================== */

function factOk(term, op, v, rhs) {
  if (v === undefined || v === null || v === '') return false;
  const t = termById(term);
  if (t?.type === 'number' || t?.type === 'amount') {
    const a = Number(String(v).replace(/,/g, ''));
    if (op === 'in') return [].concat(rhs).map(Number).includes(a);
    const b = Number(String(rhs).replace(/,/g, ''));
    if (Number.isNaN(a) || Number.isNaN(b)) return false;
    return { '=': a === b, '!=': a !== b, '>': a > b, '>=': a >= b, '<': a < b, '<=': a <= b }[op] ?? false;
  }
  if (t?.type === 'date') {
    if (!rhs) return false;
    return { '=': v === rhs, '!=': v !== rhs, '>': v > rhs, '>=': v >= rhs, '<': v < rhs, '<=': v <= rhs }[op] ?? false;
  }
  if (op === 'in') return [].concat(rhs).includes(v);
  if (op === '!=') return v !== rhs;
  return v === rhs;
}
const condOk = (c, facts) => factOk(c.term, c.op, facts[c.term], c.against === 'TERM' ? facts[c.term2] : c.value);
function whenOk(when, facts) {
  // the conditions with their AND / OR joins (AND before OR), then any older any-of / all-of groups
  const chains = chainsOf(when);
  const top = chains.length ? [chains.some((ch) => ch.every((c) => condOk(c, facts)))] : [];
  const groups = (when?.groups ?? []).filter((g) => g.conds?.length).map((g) => (g.mode === 'ALL' ? g.conds.every((c) => condOk(c, facts)) : g.conds.some((c) => condOk(c, facts))));
  const all = [...top, ...groups];
  if (!all.length) return true;
  return when.mode === 'ANY' ? all.some(Boolean) : all.every(Boolean);
}
const fmtFact = (term, v) => {
  const t = termById(term);
  if (t?.type === 'number' || t?.type === 'amount') return Number(v).toLocaleString('en-US', { maximumFractionDigits: 6 });
  if (t?.type === 'date') return brDate(v);
  return String(v);
};
const lowerLabel = (id) => {
  const l = termLabel(id);
  return /^[A-Z]{2}/.test(l) ? l : l.charAt(0).toLowerCase() + l.slice(1);
};
// "rate deviation from mid (%) is 0.9 and deal amount (USD eq.) is 2,500,000"
function whyOf(terms, facts) {
  const uniq = [...new Set(terms)];
  return uniq.map((t) => `${lowerLabel(t)} is ${fmtFact(t, facts[t])}`).join(' and ');
}
const termsOfWhen = (when) => [...(when?.conds ?? []), ...(when?.groups ?? []).flatMap((g) => g.conds ?? [])].flatMap((c) => (c.against === 'TERM' ? [c.term, c.term2] : [c.term]));
const rowOk = (row, table, facts) => table.condCols.every((c) => !row.cells[c] || row.cells[c] === '-' || facts[c] === row.cells[c]);
const rowSeverity = (row) => SEV_RANK[row.outputs.Severity] ?? 0;

/**
 * Evaluates a version against facts.
 * → { outputs: { [output]: value }, reasons: [{ code, severity, source }], referrals: [agent], exceptions: [{ excClass, excType, source }],
 *     fired: [{ kind: 'decision'|'row'|'default', id, name, why }], valid: 'Yes'|'No'|null }
 */
export function evaluate(rule, version, facts) {
  const res = { outputs: {}, reasons: [], referrals: [], exceptions: [], fired: [], valid: null };
  if (!version) return res;
  let validNo = false;
  const apply = (actions, source) => {
    for (const a of actions) {
      if (a.type === 'SET') {
        res.outputs[a.output] = a.value;
        if (a.output === 'Valid' && a.value === 'No') validNo = true;
      } else if (a.type === 'REASON') res.reasons.push({ code: a.code, severity: a.severity, source });
      else if (a.type === 'REFER') res.referrals.push(a.agent);
      else if (a.type === 'EXC') res.exceptions.push({ excClass: a.excClass, excType: a.excType, source });
    }
  };
  // the decision table
  const t = version.table;
  if (t) {
    const rows = t.rows.filter((r) => !r.isDefault && rowOk(r, t, facts));
    let hits = rows;
    if (t.hitPolicy === 'First' || t.hitPolicy === 'Unique') hits = rows.slice(0, 1);
    if (t.hitPolicy === 'Priority') hits = rows.length ? [[...rows].sort((a, b) => rowSeverity(b) - rowSeverity(a))[0]] : [];
    if (!hits.length) {
      const def = t.rows.find((r) => r.isDefault);
      if (def) hits = [def];
    }
    for (const r of hits) {
      const actions = [];
      for (const col of t.outCols) {
        const v = r.outputs[col];
        if (!v || col === 'Severity') continue;
        if (col === 'Reason') actions.push(reason(v, r.outputs.Severity || 'Warning'));
        else actions.push(setOut(col, v));
      }
      apply(actions, r.name);
      const usedCols = t.condCols.filter((c) => r.cells[c] && r.cells[c] !== '-');
      res.fired.push({ kind: r.isDefault ? 'default' : 'row', id: r.id, name: r.name, why: r.isDefault ? `no row of "${t.name}" matched` : whyOf(usedCols, facts) });
    }
  }
  // decisions, lowest priority number first
  const decisions = [...version.decisions].filter((d) => d.enabled !== false).sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50));
  for (const d of decisions) {
    // DO actions when the conditions hold, ELSE actions when they don't
    if (!whenOk(d.when, facts)) {
      const otherwise = (d.then ?? []).filter(isElse);
      if (otherwise.length) {
        apply(otherwise, d.name);
        res.fired.push({ kind: 'decision', id: d.id, name: `${d.name} (else)`, why: `its conditions did not hold: ${whyOf(termsOfWhen(d.when), facts)}` });
      }
      continue;
    }
    apply((d.then ?? []).filter((a) => !isElse(a)), d.name);
    res.fired.push({ kind: 'decision', id: d.id, name: d.name, why: whyOf(termsOfWhen(d.when), facts) });
  }
  if (rule?.outputs?.some((o) => o.name === 'Valid')) {
    res.valid = validNo || res.reasons.some((r) => r.severity === 'Error') ? 'No' : 'Yes';
    res.outputs.Valid = res.valid;
  }
  return res;
}

// "Valid", "Valid · TENOR_ABOVE_MAX (Warning)", "Not valid · SWAP_LEG_ORDER (Error)"
export function describeAnswer(res) {
  const reasons = res.reasons.map((r) => `${r.code} (${r.severity})`).join(', ');
  if (res.valid) return `${res.valid === 'Yes' ? 'Valid' : 'Not valid'}${reasons ? ` · ${reasons}` : ''}`;
  const outs = Object.entries(res.outputs).map(([k, v]) => `${k} ${v}`).join(', ');
  return [outs || 'No answer', reasons].filter(Boolean).join(' · ');
}

/* ======================================================================
 * tests, coverage, simulation (§5.4.3; the worked example)
 * ==================================================================== */

// the neutral deal every test starts from: the FX clean deal for the FX terms, a clean value for every other term
// a clean deal's value for terms whose first value or zero would look like a problem (e.g. a PEP, a cut-off already passed)
const CLEAN_VALUES = { productClass: 'Bonds', accCategory: 'AC', dealEvent: 'Trade booked', direction: 'Buy', pep: 'No', sameAsMaker: 'No', entriesBalanced: 'Yes', glPeriod: 'Open', nettingEligible: 'Yes', confStatus: 'Matched', cutoffMins: 240, coverage: 120, daysToMaturity: 180 };
export function baseFactsOf() {
  const out = {};
  for (const t of state.vocabulary) {
    if (t.id in FX_CLEAN_DEAL) continue;
    out[t.id] = t.type === 'list' ? (CLEAN_VALUES[t.id] ?? t.values?.[0] ?? '') : t.type === 'date' ? BUSINESS_DATE : (CLEAN_VALUES[t.id] ?? 0);
  }
  return { ...out, ...FX_CLEAN_DEAL };
}
export const factsOfTest = (test) => ({ ...baseFactsOf(), ...test.facts });
// the outputs a test compares besides Valid and the reasons (e.g. Eligible, Haircut %, Debit account)
export const comparedOutputs = (rule) => setOutputs(rule).map((o) => o.name).filter((n) => n !== 'Valid');
export const hasValidOutput = (rule) => (rule?.outputs ?? []).some((o) => o.name === 'Valid');
const sameSet = (a, b) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');
export function testResult(rule, version, test) {
  const res = evaluate(rule, version, factsOfTest(test));
  const outputs = Object.fromEntries(comparedOutputs(rule).filter((n) => res.outputs[n] != null).map((n) => [n, String(res.outputs[n])]));
  const actual = { valid: res.valid, reasons: [...new Set(res.reasons.map((r) => r.code))], outputs };
  const exp = test.expected ?? {};
  const validOk = exp.valid == null || actual.valid === exp.valid;
  const outsOk = !exp.outputs || Object.entries(exp.outputs).every(([k, v]) => String(outputs[k] ?? '') === String(v ?? ''));
  return { actual, pass: validOk && outsOk && sameSet(actual.reasons, exp.reasons ?? []), fired: res.fired.map((f) => f.id) };
}
// "Valid · KYC_EXPIRED" for validation rules, "Eligible Yes · Haircut % 2" for the others
export function testAnswerLine(rule, answer) {
  if (!answer) return '—';
  const reasons = answer.reasons ?? [];
  if (hasValidOutput(rule)) return `${answer.valid === 'No' ? 'Not valid' : 'Valid'}${reasons.length ? ` · ${reasons.join(', ')}` : ''}`;
  const outs = Object.entries(answer.outputs ?? {})
    .filter(([, v]) => v !== '' && v != null)
    .map(([k, v]) => `${k} ${v}`);
  return [...outs, ...reasons].join(' · ') || 'No answer';
}
/**
 * Why a test passes or fails, for the test's View panel (17 Nov 2026):
 * → { pass, checks: [{ label, expected, actual, ok }], fired: [{ id, kind, name, why }],
 *     fixes: [{ text, decisionId? }], fixed: the test with its expectation set to the rule's answer }
 */
export function testReview(rule, version, test) {
  const facts = factsOfTest(test);
  const res = evaluate(rule, version, facts);
  const r = testResult(rule, version, test);
  const exp = test.expected ?? {};
  const decisions = version?.decisions ?? [];
  const firedDecisions = res.fired.filter((f) => f.kind === 'decision').map((f) => ({ f, d: decisions.find((d) => d.id === f.id) })).filter((x) => x.d);
  const actionsOf = ({ f, d }) => (d.then ?? []).filter((a) => (/\(else\)$/.test(f.name) ? isElse(a) : !isElse(a)));
  // the decision that last set an output / added a reason (the answer's source)
  const setter = (out) => [...firedDecisions].reverse().find((x) => actionsOf(x).some((a) => a.type === 'SET' && a.output === out));
  const adder = (code) => firedDecisions.find((x) => actionsOf(x).some((a) => a.type === 'REASON' && a.code === code));
  // of the decisions that could give the answer, the one closest to applying (most conditions holding)
  const allConds = (d) => [...(d.when?.conds ?? []), ...(d.when?.groups ?? []).flatMap((g) => g.conds ?? [])];
  // an "is" condition that holds (e.g. product is FX Forward) says more about which decision was meant than a number one
  const score = (d) => allConds(d).reduce((n, c) => n + (condOk(c, facts) ? (c.op === '=' ? 2 : 1) : 0), 0);
  const closest = (list) => [...list].sort((a, b) => score(b) - score(a))[0];
  const owner = (code) => closest(decisions.filter((d) => (d.then ?? []).some((a) => a.type === 'REASON' && a.code === code && !isElse(a))));
  const outOwner = (out, value) => closest(decisions.filter((d) => (d.then ?? []).some((a) => a.type === 'SET' && a.output === out && String(a.value) === String(value) && !isElse(a))));
  // "tenor (days) is more than 540, but it is 400"
  const missedTerms = (d) => allConds(d).filter((c) => !condOk(c, facts)).map((c) => c.term);
  const missed = (d) =>
    allConds(d)
      .filter((c) => !condOk(c, facts))
      .map((c) => `${condWords(c, state.vocabulary)}, but it is ${fmtFact(c.term, facts[c.term])}`)
      .join('; ');
  const checks = [];
  const fixes = [];
  if (exp.valid != null) {
    const ok = r.actual.valid === exp.valid;
    checks.push({ label: 'Valid', expected: exp.valid, actual: r.actual.valid ?? '—', ok });
  }
  for (const [name, want] of Object.entries(exp.outputs ?? {})) {
    const got = r.actual.outputs[name] ?? '';
    const ok = String(got) === String(want ?? '');
    checks.push({ label: name, expected: want || '— (not set)', actual: got || '— (not set)', ok });
    if (ok) continue;
    const by = setter(name);
    const could = outOwner(name, want);
    if (by) fixes.push({ text: `“${by.d.name}” set ${name} to ${got}, because ${by.f.why}. To get ${want || 'no value'}, change that decision's ${name}, or its conditions so it doesn't apply to this deal.`, decisionId: by.d.id });
    else if (could) fixes.push({ text: `“${could.name}” sets ${name} to ${want}, but it didn't apply: ${missed(could) || 'its conditions did not hold'}. Change that condition, or the test's inputs.`, decisionId: could.id, terms: missedTerms(could) });
    else fixes.push({ text: `No decision sets ${name} to ${want}. Add a decision that does, or expect ${got || 'no value'} in the test.` });
  }
  const want = exp.reasons ?? [];
  const got = r.actual.reasons;
  for (const code of want.filter((c) => !got.includes(c))) {
    const d = owner(code);
    fixes.push(d ? { text: `${code} was expected but “${d.name}” didn't add it: ${missed(d) || 'its conditions did not hold'}. Change that condition, or the test's inputs.`, decisionId: d.id, terms: missedTerms(d) } : { text: `${code} was expected but no decision adds it. Add it to a decision, or take it off the test's expected reasons.` });
  }
  for (const code of got.filter((c) => !want.includes(c))) {
    const by = adder(code);
    fixes.push({ text: `${code} was added by “${by?.d.name ?? 'a table row'}”, because ${by?.f.why ?? 'a row matched'}, but the test doesn't expect it. Expect it in the test, or change that decision.`, decisionId: by?.d.id });
  }
  if (want.length || got.length) checks.push({ label: 'Reasons', expected: want.join(', ') || 'None', actual: got.join(', ') || 'None', ok: sameSet(want, got) });
  if (exp.valid != null && r.actual.valid !== exp.valid && !fixes.length) fixes.push({ text: `The rule answered ${r.actual.valid === 'No' ? 'Not valid' : 'Valid'}. Expect that in the test, or change the decisions that decide it.` });
  const fixed = { ...test, expected: { ...exp, ...(exp.valid != null ? { valid: r.actual.valid } : {}), ...(exp.outputs ? { outputs: Object.fromEntries(Object.keys(exp.outputs).map((k) => [k, r.actual.outputs[k] ?? ''])) } : {}), reasons: got } };
  return { pass: r.pass, checks, fired: res.fired, fixes, fixed };
}
// coverage items: every decision, every table row and the default row → { items: [{id,name,kind}], covered: id[], uncovered: item[] }
export function coverageOf(rule, version) {
  const items = [...(version?.decisions ?? []).map((d) => ({ id: d.id, name: d.name, kind: d.templateId ? 'template' : 'decision' })), ...(version?.table?.rows ?? []).map((r) => ({ id: r.id, name: r.isDefault ? `${version.table.name} · default row` : `${version.table.name} · ${r.name}`, kind: r.isDefault ? 'default' : 'row' }))];
  const covered = new Set();
  for (const t of version?.tests ?? []) testResult(rule, version, t).fired.forEach((id) => covered.add(id));
  return { items, covered: [...covered], uncovered: items.filter((i) => !covered.has(i.id)) };
}
// fresh numbers for the status chips: { total, passing, failing, failingNames, covered, uncovered, items, lastRun }
export function testsSummary(rule, version) {
  const tests = version?.tests ?? [];
  const results = tests.map((t) => ({ t, r: testResult(rule, version, t) }));
  const cov = coverageOf(rule, version);
  return {
    total: tests.length,
    passing: results.filter((x) => x.r.pass).length,
    failing: results.filter((x) => !x.r.pass).length,
    failingNames: results.filter((x) => !x.r.pass).map((x) => x.t.name),
    covered: cov.covered.length,
    uncovered: cov.uncovered,
    items: cov.items.length,
    lastRun: version?.testRun?.at ?? null,
  };
}

function editVersion(key, no, user, fn) {
  const rule = findBrRule(key);
  const v = versionOf(rule, no);
  if (!rule || !v) return fail('Rule or version not found.');
  if (!canAuthor(who(user))) return fail('This needs Rule author.');
  if (v.state === 'Pending approval') return fail(lockedMessage(v.no));
  if (isLocked(rule)) return fail(lockMessageOf(rule));
  const amend = v.state === 'Live' && Boolean(v.pending);
  if (v.state !== 'Draft' && !amend) return fail(`v${v.no} is ${v.state.toLowerCase()}, so it can't change. Press + Add decision to change it.`);
  let result = { ok: true };
  updateRule(key, (r) => {
    const stored = versionOf(r, no);
    const ver = amend ? workingOf(r, stored) : stored;
    const out = fn(ver, r);
    if (out?.ok === false) {
      result = out;
      return r;
    }
    if (amend) {
      Object.assign(stored.pending, { decisions: ver.decisions, table: ver.table, tests: ver.tests });
      if (!out?.keepEvidence) Object.assign(stored.pending, { testRun: null, simulation: null });
    } else if (!out?.keepEvidence) {
      ver.testRun = null;
      ver.simulation = null;
    }
    result = { ok: true, ...(out ?? {}) };
    return r;
  });
  if (result.ok === false) {
    // undo: the update above returned the unchanged copy, nothing else to do
  }
  return result;
}

// stores a run on the version: testRun = { at, results: { [testId]: { actual, pass } }, covered, uncovered, passed, total }
function runTestsRaw(key, no) {
  const rule = findBrRule(key);
  const v = workingOf(rule, versionOf(rule, no));
  if (!v) return fail('Version not found.');
  if (v.table && !v.table.rows.some((r) => r.isDefault)) return fail('The decision table has no default row, so some deals would get no answer. Add one, then submit.');
  const results = {};
  for (const t of v.tests) {
    const r = testResult(rule, v, t);
    results[t.id] = { actual: r.actual, pass: r.pass };
  }
  const cov = coverageOf(rule, v);
  const run = { at: nowIso(), results, covered: cov.covered, uncovered: cov.uncovered, passed: Object.values(results).filter((x) => x.pass).length, total: v.tests.length };
  updateRule(key, (r) => {
    const sv = versionOf(r, no);
    if (sv.state === 'Live' && sv.pending) sv.pending.testRun = run;
    else sv.testRun = run;
  });
  brAlert(run.passed === run.total ? 'success' : 'info', `Tests run on v${v.no}: ${run.passed} of ${run.total} pass.`);
  return { ok: true, run };
}

function saveTestRaw(key, no, test) {
  if (!String(test.name ?? '').trim()) return fail('Test case is required.');
  return editVersion(key, no, null, (v) => {
    if (v.tests.some((t) => t.id !== test.id && t.name.trim().toLowerCase() === test.name.trim().toLowerCase())) return fail(`"${test.name.trim()}" already exists in this version.`);
    const t = { ...clone(test), id: test.id || newId('T'), name: test.name.trim() };
    const i = v.tests.findIndex((x) => x.id === t.id);
    if (i >= 0) v.tests[i] = t;
    else v.tests.push(t);
    brAlert('success', `Test "${t.name}" saved in ${whereOf(v)}.`);
    return { test: t };
  });
}
function removeTestRaw(key, no, testId) {
  return editVersion(key, no, null, (v) => {
    const t = v.tests.find((x) => x.id === testId);
    v.tests = v.tests.filter((x) => x.id !== testId);
    brAlert('success', `Test "${t?.name ?? ''}" removed from ${whereOf(v)}.`);
  });
}

/**
 * Replays the last 30 days of recorded results through the version and live.
 * → simulation { window, replayed, same, differ, blocked, unblocked, loseWarning, gainWarning, summary, rows: [{ deal, date, live, draft }] }
 */
export function simulate(key, no, { silent = false } = {}) {
  const rule = findBrRule(key);
  const v = workingOf(rule, versionOf(rule, no));
  const live = liveVersion(rule);
  if (!v) return fail('Version not found.');
  const history = isWorked(rule) ? seedHistory() : syntheticHistory(rule, [live, v]);
  const rows = [];
  let blocked = 0;
  let unblocked = 0;
  let loseWarning = 0;
  let gainWarning = 0;
  for (const h of history) {
    const a = evaluate(rule, live, h.facts);
    const b = evaluate(rule, v, h.facts);
    const da = describeAnswer(a);
    const db = describeAnswer(b);
    if (da === db) continue;
    rows.push({ deal: h.ref, date: h.businessDate, live: da, draft: db });
    if (a.valid === 'Yes' && b.valid === 'No') blocked++;
    else if (a.valid === 'No' && b.valid === 'Yes') unblocked++;
    else {
      const wa = a.reasons.filter((r) => r.severity === 'Warning').length;
      const wb = b.reasons.filter((r) => r.severity === 'Warning').length;
      if (wb < wa) loseWarning++;
      else if (wb > wa) gainWarning++;
    }
  }
  const from = history[0].businessDate;
  const to = history.at(-1).businessDate;
  const differ = rows.length;
  const parts = [blocked && `${blocked} would now be blocked`, unblocked && `${unblocked} would now pass`, loseWarning && `${loseWarning} lose their warning`, gainWarning && `${gainWarning} gain a warning`].filter(Boolean);
  const summary = `Replayed ${history.length} recorded results (${brDate(from)} – ${brDate(to)}). ${history.length - differ} give the same answer; ${differ} differ${parts.length ? ` (${parts.join(', ')})` : ''}.`;
  const sim = { at: nowIso(), window: `${brDate(from)} – ${brDate(to)}`, replayed: history.length, same: history.length - differ, differ, blocked, unblocked, loseWarning, gainWarning, summary, rows, comparedTo: live?.no ?? null };
  updateRule(key, (r) => {
    const sv = versionOf(r, no);
    if (sv.state === 'Live' && sv.pending) sv.pending.simulation = sim;
    else sv.simulation = sim;
  });
  if (!silent) brAlert('success', summary);
  return { ok: true, simulation: sim };
}

// ~30 recent deals for rules other than the worked example: varied values for the terms the rule reads,
// every third one built to meet one decision or table row (deterministic per rule)
function syntheticHistory(rule, versions) {
  const vs = versions.filter(Boolean);
  const decisions = vs.flatMap((x) => x.decisions);
  const rows = vs.flatMap((x) => x.table?.rows.filter((r) => !r.isDefault).map((r) => ({ r, cols: x.table.condCols })) ?? []);
  const used = [...new Set([...decisions.flatMap((d) => termsOfWhen(d.when)), ...vs.flatMap((x) => x.table?.condCols ?? [])])];
  const limits = {};
  for (const d of decisions) for (const c of [...d.when.conds, ...(d.when.groups ?? []).flatMap((g) => g.conds)]) if (c.against !== 'TERM' && !Number.isNaN(Number(c.value))) (limits[c.term] ??= []).push(Number(c.value));
  const base = baseFactsOf();
  const h = hash(rule.key);
  const prefix = (rule.key.split('.')[0] || 'RUL').toUpperCase().slice(0, 3);
  const start = new Date('2026-10-13T00:00:00');
  const out = [];
  for (let i = 0; i < 30; i++) {
    const facts = { ...base };
    used.forEach((id, j) => {
      const t = termById(id);
      const k = (h + i * 7 + j * 3) % 5;
      if (k > 1) return;
      if (t?.type === 'list' && t.values?.length) facts[id] = t.values[(h + i + j) % t.values.length];
      else if ((t?.type === 'number' || t?.type === 'amount') && limits[id]?.length) facts[id] = limits[id][(i + j) % limits[id].length] * (k === 0 ? 1.25 : 0.75);
    });
    const picks = decisions.length + rows.length;
    if (i % 3 === 0 && picks) {
      const n = Math.floor(i / 3) % picks;
      if (n < decisions.length) {
        const d = decisions[n];
        d.when.conds.forEach((c) => satisfy(c, facts));
        d.when.groups?.forEach((g) => g.conds[0] && satisfy(g.conds[0], facts));
      } else {
        const { r, cols } = rows[n - decisions.length];
        for (const c of cols) if (r.cells[c] && r.cells[c] !== '-') facts[c] = r.cells[c];
      }
    }
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    out.push({ ref: `${prefix}-2026-${String(500 + i).padStart(4, '0')}`, businessDate: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, facts });
  }
  return out;
}

/* ======================================================================
 * health, monitoring, catalog numbers
 * ==================================================================== */

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const FX_FIRING = { R1: 312, R2: 148, R3: 905, R4: 61, R5: 433, R6: 702, RD: 15190, 'TM-SPOT': 22, 'TM-FWD': 187, 'TM-SWAP': 9, G1: 451 };

/**
 * Monitoring (§5.4.5) for the live version (else the in-progress one):
 * { evaluations, cleanPct, referredPct, overridePct, p95, firing: [{ id, name, count }], neverFired: [names], services: [{ service, version, state }] }
 */
export function monitoringOf(rule) {
  const v = liveVersion(rule) ?? inProgressVersion(rule);
  const h = hash(rule.key);
  const evaluations = rule.evaluations30d ?? 0;
  const items = [...(v?.decisions ?? []).map((d) => ({ id: d.id, name: d.name })), ...(v?.table?.rows ?? []).map((r) => ({ id: r.id, name: r.isDefault ? `${v.table.name} · default row` : r.name }))];
  const firing = items.map((it, i) => ({
    ...it,
    count: rule.flags?.neverFired === it.id ? 0 : FX_FIRING[it.id] ?? (rule.key === 'fx.deal-validation' ? 0 : Math.max(3, Math.round((evaluations / (items.length + 1)) * (((h >> i) % 7) + 3) / 7))),
  }));
  const services = (SERVICES[rule.key] ?? [[rule.module, `v${v?.no ?? 1}`, 'In step']]).map(([service, version, st]) => ({ service, version, state: st }));
  return {
    evaluations,
    cleanPct: rule.key === 'fx.deal-validation' ? 82.4 : 60 + (h % 35) + ((h >> 3) % 10) / 10,
    referredPct: rule.tier > 1 || rule.key === 'fx.deal-validation' ? (rule.key === 'fx.deal-validation' ? 2.4 : 3 + (h % 9)) : 0,
    overridePct: rule.tier > 1 || rule.key === 'fx.deal-validation' ? (rule.key === 'fx.deal-validation' ? 16 : 8 + (h % 20)) : 0,
    p95: rule.key === 'fx.deal-validation' ? 3.1 : 0.8 + (h % 35) / 10,
    firing,
    neverFired: firing.filter((f) => f.count === 0).map((f) => f.name),
    services,
  };
}

// health chips (§4): [{ label, tone: 'red'|'amber'|'purple'|'green' }]
export function ruleHealth(rule) {
  const chips = [];
  const prog = inProgressVersion(rule);
  const shownV = prog ?? liveVersion(rule);
  if (shownV?.tests.length) {
    const s = testsSummary(rule, shownV);
    if (s.failing) chips.push({ label: `${plural(s.failing, 'failing test')}`, tone: 'red' });
    if (s.uncovered.length) chips.push({ label: `${plural(s.uncovered.length, 'untested decision')}`, tone: 'amber' });
  }
  if (rule.flags?.neverFired) chips.push({ label: '1 decision never fired', tone: 'amber' });
  if (rule.flags?.defaultRising) chips.push({ label: 'Default-row hits rising', tone: 'amber' });
  if (state.approvals.some((a) => a.kind === 'Guardrail change' && a.ruleKey === rule.key && a.status === 'Waiting')) chips.push({ label: 'Guardrail change waiting', tone: 'amber' });
  return chips.length ? chips : [{ label: 'Healthy', tone: 'green' }];
}

/**
 * The rule's place in the approval process, for the catalog's Status column:
 * Draft · In progress · Submitted for approval · Pending approval · Approved · Rejected · Live
 * → { label, tone, reason?, by?, at? }
 */
export const RULE_STATUSES = ['Draft', 'In progress', 'Submitted for approval', 'Pending approval', 'Approved', 'Rejected', 'Live · awaiting approval', 'Live'];
export const RULE_STATUS_TONES = { Draft: 'purple', 'In progress': 'blue', 'Submitted for approval': 'amber', 'Pending approval': 'amber', Approved: 'teal', Rejected: 'red', 'Live · awaiting approval': 'livewait', Live: 'green' };
export function ruleStatus(rule) {
  const tone = (label) => RULE_STATUS_TONES[label];
  const pending = pendingVersions(rule).at(-1);
  if (pending) {
    const label = pending.seenBy?.length ? 'Pending approval' : 'Submitted for approval';
    return { label, tone: tone(label), version: pending.no };
  }
  const draft = draftVersion(rule);
  const live = liveVersion(rule);
  const change = live?.pending ?? null;
  if (change?.submittedAt) return { label: 'Live · awaiting approval', tone: tone('Live · awaiting approval'), version: live.no };
  if (draft?.rejection) return { label: 'Rejected', tone: 'red', version: draft.no, reason: draft.rejection.reason, by: draft.rejection.by, at: draft.rejection.at };
  if (change?.rejection) return { label: 'Rejected', tone: 'red', version: live.no, reason: change.rejection.reason, by: change.rejection.by, at: change.rejection.at };
  if (draft) {
    const label = live ? 'In progress' : 'Draft';
    return { label, tone: tone(label), version: draft.no };
  }
  if (change) return { label: 'In progress', tone: tone('In progress'), version: live.no };
  if (live && live.effective > BUSINESS_DATE) return { label: 'Approved', tone: 'teal', version: live.no, at: live.effective };
  return { label: 'Live', tone: 'green', version: live?.no ?? null };
}

/** An approver opened a pending version (or its review): "Submitted for approval" becomes "Pending approval". */
export function markSeen(key, no, user) {
  const u = who(user);
  const rule = findBrRule(key);
  const v = workingOf(rule, versionOf(rule, no));
  if (!v || v.state !== 'Pending approval' || u.role !== 'Approver' || v.seenBy?.includes(u.name)) return;
  updateRule(key, (r) => {
    const sv = versionOf(r, no);
    const ver = sv.state === 'Live' && sv.pending ? sv.pending : sv;
    ver.seenBy = [...(ver.seenBy ?? []), u.name];
  });
  logActivity(key, u, 'Opened for review', `v${no}`);
}

// catalog KPI numbers: { rules, domains, waiting, attention, aiEligible, killActive }
export function brStats() {
  const rules = state.rules;
  const attention = rules.filter((r) => ruleHealth(r).some((c) => /failing|untested|never fired|Default-row/.test(c.label))).length;
  return {
    rules: rules.length,
    domains: new Set(rules.map((r) => r.domain)).size,
    waiting: waitingCount(),
    attention,
    aiEligible: rules.filter((r) => r.tier > 1).length,
    killActive: activeKillSwitches().length > 0,
  };
}
// [{ domain, rules }] in the DOMAINS order (only domains that have rules)
export const rulesByDomain = (rules = state.rules) => DOMAINS.map((domain) => ({ domain, rules: rules.filter((r) => r.domain === domain) })).filter((g) => g.rules.length);

/* ======================================================================
 * lifecycle (§7)
 * ==================================================================== */

function parseOutputs(text) {
  return String(text ?? '')
    .split(/,(?![^(]*\))/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^(.+?)\s*\(([^)]*)\)$/);
      return m && m[2].includes('/') ? { name: m[1].trim(), values: m[2].split('/').map((x) => x.trim()).filter(Boolean) } : { name: s };
    });
}
export const outputsText = (outputs) => outputs.map((o) => (o.values ? `${o.name} (${o.values.join('/')})` : o.name)).join(', ');

// the rule key a name makes: the calling module's first word, a dot, the name in lower case with dashes
// ("Repo collateral eligibility" in Repo & Collateral → repo.repo-collateral-eligibility), made unique with -2, -3…
export function ruleKeyFor(name, module) {
  const prefix = String(module ?? '').toLowerCase().match(/[a-z]+/)?.[0] ?? 'rule';
  const slug = String(name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!slug) return '';
  let key = `${prefix}.${slug}`;
  for (let n = 2; findBrRule(key); n++) key = `${prefix}.${slug}-${n}`;
  return key;
}

export function newRulePrefill() {
  let n = 1;
  const suffix = () => (n === 1 ? '' : `-${n}`);
  while (findBrRule(`repo.collateral-eligibility${suffix()}`) || state.rules.some((r) => r.name.toLowerCase() === `repo collateral eligibility${n === 1 ? '' : ` (${n})`}`)) n++;
  return {
    name: `Repo collateral eligibility${n === 1 ? '' : ` (${n})`}`,
    key: `repo.collateral-eligibility${suffix()}`,
    domain: 'Eligibility',
    module: 'Repo & Collateral',
    question: 'Can this bond be accepted as repo collateral, and at what haircut?',
    outputs: 'Eligible (Yes/No), Haircut %, Reasons',
    tier: 1,
    owner: 'Head of Treasury',
  };
}
/** The New rule pop-up's sample for a calling module, with a rule name that isn't taken yet. */
export function moduleSample(module) {
  const s = MODULE_SAMPLES[module];
  if (!s) return null;
  let name = s.name;
  for (let n = 2; state.rules.some((r) => r.name.toLowerCase() === name.toLowerCase()); n++) name = `${s.name} (${n})`;
  return { ...s, name, key: ruleKeyFor(name, module) };
}
export const TIER_NOTE = 'AI-eligible rules start at Advise and can’t go live until Compliance approves a guardrail set.';

/**
 * New rule (§4.1): creates the rule with v1 Draft (no decisions yet: the workspace opens a prefilled first decision).
 * form: { name, key, domain, module, question, outputs (text), tier, owner } → { ok, key } | { ok:false, error, field }
 */
export function createRule(form, user) {
  const u = who(user);
  if (!canAuthor(u)) return fail('This needs Rule author.');
  const labels = { name: 'Rule name', key: 'Rule key', domain: 'Domain', module: 'Calling module', question: 'The question it answers', outputs: 'Outputs', tier: 'Default tier', owner: 'Business owner' };
  for (const [f, label] of Object.entries(labels)) if (!String(form[f] ?? '').trim()) return { ...fail(`${label} is required.`), field: f };
  const key = form.key.trim();
  if (!/^[a-z]+\.[a-z0-9-]+$/.test(key)) return { ...fail('Key format: domain.name, lower case.'), field: 'key' };
  if (findBrRule(key)) return { ...fail(`${key} already exists.`), field: 'key' };
  if (state.rules.some((r) => r.name.trim().toLowerCase() === form.name.trim().toLowerCase())) return { ...fail(`A rule called "${form.name.trim()}" already exists.`), field: 'name' };
  const outputs = parseOutputs(form.outputs);
  if (!outputs.length) return { ...fail('Outputs is required.'), field: 'outputs' };
  const tier = Number(form.tier);
  const eligibleLike = outputs.some((o) => /eligible|haircut/i.test(o.name));
  const rule = {
    key,
    name: form.name.trim(),
    domain: form.domain,
    module: form.module,
    question: form.question.trim(),
    outputs,
    tier,
    owner: form.owner,
    // the calling module's own fields (Limits → limit amount, exposure, headroom…)
    terms: MODULE_TERMS[form.module] ?? (eligibleLike ? ['productClass', 'rating', 'segment', 'amount', 'tenor'] : ['product', 'productClass', 'rating', 'segment', 'amount', 'tenor', 'kyc']),
    evaluations30d: 0,
    agentEligible: tier > 1,
    createdAt: nowIso(),
    versions: [
      { no: 1, state: 'Draft', effective: NEXT_EFFECTIVE, sourceRef: '', author: u.name, approver: '', note: '', basedOn: null, basedOnNote: '', createdAt: nowIso(), decisions: [], table: null, tests: [], testRun: null, simulation: null },
    ],
  };
  set({ rules: [...state.rules, rule] });
  audit(rule, u, 'Record created', '', 'v1 Draft');
  logActivity(key, u, 'Rule created', `${rule.name} (${key}) with v1 as a draft`);
  brAlert('success', tier === 3 ? `${rule.name} created with v1 as a draft. The AI is building it now.` : `${rule.name} created with v1 as a draft. Check the basic information, then press Next: a first decision is ready in the editor.`);
  return { ok: true, key };
}

/** The New rule pop-up's details, as the Basic Information tab edits them (the key stays fixed). */
export const ruleInfoOf = (rule) => ({ name: rule.name, key: rule.key, domain: rule.domain, module: rule.module, question: rule.question, outputs: outputsText(rule.outputs), tier: rule.tier, owner: rule.owner });

/**
 * Basic Information › Save: name, domain, calling module, question, outputs, tier and owner. A new calling module
 * brings its own fields to the builder (any field a decision already uses stays). → { ok } | { ok:false, error, field }
 */
export function updateRuleInfo(key, form, user) {
  const u = who(user);
  const rule = findBrRule(key);
  if (!rule) return fail('Rule not found.');
  if (!canAuthor(u)) return fail('This needs Rule author.');
  if (isLocked(rule)) return fail(lockMessageOf(rule));
  const labels = { name: 'Rule name', domain: 'Domain', module: 'Calling module', question: 'The question it answers', outputs: 'Outputs', tier: 'Default tier', owner: 'Business owner' };
  for (const [f, label] of Object.entries(labels)) if (!String(form[f] ?? '').trim()) return { ...fail(`${label} is required.`), field: f };
  if (state.rules.some((r) => r.key !== key && r.name.trim().toLowerCase() === form.name.trim().toLowerCase())) return { ...fail(`A rule called "${form.name.trim()}" already exists.`), field: 'name' };
  const outputs = parseOutputs(form.outputs);
  if (!outputs.length) return { ...fail('Outputs is required.'), field: 'outputs' };
  const before = ruleInfoOf(rule);
  const next = { name: form.name.trim(), domain: form.domain, module: form.module, question: form.question.trim(), outputs, tier: Number(form.tier), owner: form.owner };
  const changed = Object.keys(labels).filter((f) => String(before[f]) !== String(f === 'outputs' ? outputsText(outputs) : next[f]));
  if (!changed.length) return { ok: true, changed };
  // the fields the decisions already use stay in the rule's vocabulary
  const used = [...new Set(rule.versions.flatMap((v) => [...v.decisions.flatMap((d) => termsOfWhen(d.when)), ...(v.table?.condCols ?? [])]))];
  updateRule(key, (r) => {
    Object.assign(r, next, { agentEligible: next.tier > 1 });
    if (changed.includes('module')) r.terms = [...new Set([...(MODULE_TERMS[next.module] ?? r.terms ?? []), ...used])];
  });
  audit(findBrRule(key), u, 'Basic information changed', changed.map((f) => `${labels[f]}: ${before[f]}`).join(' · '), changed.map((f) => `${labels[f]}: ${f === 'outputs' ? outputsText(outputs) : next[f]}`).join(' · '));
  logActivity(key, u, 'Basic information changed', changed.map((f) => labels[f]).join(', '));
  brAlert('success', `Basic information saved: ${changed.map((f) => labels[f].toLowerCase()).join(', ')} updated.`);
  return { ok: true, changed };
}

// while a version is with the approver the rule is locked: no new draft, no edits
export const lockedMessage = (no) => `v${no} is with the approver, so the rule is locked. You can change it again if it is rejected or withdrawn.`;
export const isLocked = (rule) => pendingVersions(rule).length > 0 || isAmendmentSubmitted(rule);
// why the rule is locked, for messages
export function lockMessageOf(rule) {
  const p = pendingVersions(rule).at(-1);
  if (p) return lockedMessage(p.no);
  const live = liveVersion(rule);
  if (live?.pending?.submittedAt) return `The change to live v${live.no} is with the approver, so the rule is locked. You can change it again if it is rejected or withdrawn.`;
  return '';
}

// internal: the open draft, or a new one from live → { version, created, text } | { error }
function openDraft(key, user) {
  const rule = findBrRule(key);
  const draft = draftVersion(rule);
  if (draft) return { version: draft, created: false, text: null };
  const u = who(user);
  if (isLocked(rule)) return { error: lockMessageOf(rule) };
  const live = liveVersion(rule);
  const from = live ?? rule.versions.at(-1) ?? null;
  const no = latestVersionNo(rule) + 1;
  const v = {
    no,
    state: 'Draft',
    effective: NEXT_EFFECTIVE,
    sourceRef: '',
    author: u.name,
    approver: '',
    note: '',
    basedOn: from?.no ?? null,
    basedOnNote: '',
    createdAt: nowIso(),
    decisions: clone(from?.decisions ?? []),
    table: clone(from?.table ?? null),
    tests: clone(from?.tests ?? []),
    testRun: null,
    simulation: null,
  };
  updateRule(key, (r) => {
    r.versions.push(v);
  });
  audit(rule, u, 'Draft created', '', `v${no}${from ? ` from v${from.no}` : ''}`);
  logActivity(key, u, `Version v${no} created`, from ? `A new draft from ${from.state === 'Live' ? 'live ' : ''}v${from.no}` : '');
  const text = live ? `You are creating v${no}, a new version of this rule. Live v${live.no} keeps running until v${no} is approved.` : null;
  return { version: versionOf(findBrRule(key), no), created: true, text };
}

/**
 * + Add decision / Edit on a non-draft (§7): opens the draft or creates one; raises the alert when one is created.
 * → { ok, version, created } (never an error for a non-draft; Viewer/Compliance/Engineering get "This needs Rule author.")
 */
export function ensureDraft(key, user) {
  if (!findBrRule(key)) return fail('Rule not found.');
  if (!canAuthor(who(user))) return fail('This needs Rule author.');
  const out = openDraft(key, user);
  if (out.error) return fail(out.error);
  if (out.text) brAlert('info', out.text);
  return { ok: true, version: out.version, created: out.created };
}

/**
 * "This version": stage a change on the live version (or keep using the one already staged).
 * → { ok, version (the working view), created, text } | { ok:false, error }
 */
export function startAmendment(key, user, { silent = false } = {}) {
  const u = who(user);
  const rule = findBrRule(key);
  if (!rule) return fail('Rule not found.');
  if (!canAuthor(u)) return fail('This needs Rule author.');
  if (isLocked(rule)) return fail(lockMessageOf(rule));
  const live = liveVersion(rule);
  if (!live) return fail('This rule has no live version yet.');
  if (live.pending) return { ok: true, version: workingOf(rule, live), created: false, text: null };
  updateRule(key, (r) => {
    liveVersion(r).pending = { decisions: clone(live.decisions), table: clone(live.table), tests: clone(live.tests), testRun: null, simulation: null, by: u.name, at: nowIso(), submittedAt: null, approvalId: null, rejection: null, seenBy: [] };
  });
  audit(rule, u, 'Live version change started', `v${live.no}`, `v${live.no} · changes waiting`);
  logActivity(key, u, 'Change to the live version started', `v${live.no} keeps running with its approved decisions until the change is approved`);
  const text = `Your change goes into live v${live.no}. v${live.no} keeps running with its approved decisions; the change waits for approval and goes live in v${live.no} once it is approved.`;
  if (!silent) brAlert('info', text);
  const fresh = findBrRule(key);
  return { ok: true, version: workingOf(fresh, liveVersion(fresh)), created: true, text };
}

/** Drop a staged (not submitted) change to the live version. → { ok } */
export function discardAmendment(key, user) {
  const u = who(user);
  const rule = findBrRule(key);
  const live = liveVersion(rule);
  if (!live?.pending) return fail('There is no waiting change to discard.');
  if (live.pending.submittedAt) return fail(lockMessageOf(rule));
  if (!canAuthor(u)) return fail('This needs Rule author.');
  updateRule(key, (r) => {
    liveVersion(r).pending = null;
  });
  logActivity(key, u, 'Change to the live version discarded', `v${live.no}`);
  brAlert('success', `The waiting change to live v${live.no} was discarded. v${live.no} is unchanged.`);
  return { ok: true };
}

// where a change goes when nobody asked: the open draft, else a change already waiting on live, else a new version
export function defaultChangeTarget(rule) {
  if (draftVersion(rule)) return 'new';
  if (liveVersion(rule)?.pending) return 'live';
  return 'new';
}

/** Prepares the place a change goes: 'live' (this version, in place) or 'new' (the draft, or a new one). → { ok, no, text } */
export function prepareChange(key, into = 'new', user) {
  if (into === 'live') {
    const r = startAmendment(key, user, { silent: true });
    return r.ok ? { ok: true, no: r.version.no, text: r.created ? r.text : null } : r;
  }
  if (!canAuthor(who(user))) return fail('This needs Rule author.');
  const d = openDraft(key, user);
  if (d.error) return fail(d.error);
  return { ok: true, no: d.version.no, text: d.text };
}

/**
 * Saves a decision into a draft (adds it, or replaces the one with the same id).
 * → { ok, decision } | { ok:false, error } (the editor shows the error above its footer)
 */
export function saveDecision(key, no, decision, { silent = false } = {}) {
  const rule = findBrRule(key);
  const v = workingOf(rule, versionOf(rule, no));
  if (!v) return fail('Version not found.');
  const error = validateDecision(decision, rule, v, state.vocabulary);
  if (error) return fail(error);
  let added = false;
  const out = editVersion(key, no, null, (ver) => {
    const d = { ...clone(decision), id: decision.id || newId('D'), name: decision.name.trim() };
    const i = ver.decisions.findIndex((x) => x.id === d.id);
    added = i < 0;
    if (i >= 0) ver.decisions[i] = d;
    else ver.decisions.push(d);
    if (!silent) brAlert('success', `"${d.name}" saved in ${whereOf(ver)}.`);
    return { decision: d };
  });
  if (out.ok) logActivity(key, null, added ? 'Decision added' : 'Decision edited', `"${out.decision.name}" in v${no}`);
  return out;
}

export function removeDecision(key, no, decisionId) {
  let name = 'Decision';
  const out = editVersion(key, no, null, (v) => {
    const d = v.decisions.find((x) => x.id === decisionId);
    name = d?.name ?? name;
    v.decisions = v.decisions.filter((x) => x.id !== decisionId);
    brAlert('success', `"${name}" removed from ${whereOf(v)}.`);
  });
  if (out.ok) logActivity(key, null, 'Decision removed', `"${name}" from v${no}`);
  return out;
}

/**
 * Submit for approval (§7). Refused only without decisions, or with a table that has no default row.
 * → { ok, approvalId, title, message } — the caller shows the "Sent for approval" pop-up with `message`.
 */
export function submitVersion(key, no, user) {
  const u = who(user);
  const rule = findBrRule(key);
  const v = versionOf(rule, no);
  if (!v) return fail('Version not found.');
  if (!canAuthor(u)) return fail('This needs Rule author.');
  if (v.state === 'Live' && v.pending) return submitAmendment(rule, v, u);
  if (v.state !== 'Draft') return fail(`v${v.no} is ${v.state.toLowerCase()}.`);
  if (!v.decisions.length && !v.table) return fail('Add at least one decision before submitting.');
  if (v.table && !v.table.rows.some((r) => r.isDefault)) return fail('The decision table has no default row, so some deals would get no answer. Add one, then submit.');
  if (liveVersion(rule)) simulate(key, no, { silent: true });
  const fresh = versionOf(findBrRule(key), no);
  const changes = changesOf(rule, fresh);
  const k = changes.filter((c) => c.kind !== 'Tests').length;
  const title = `${rule.name} · v${no} (${plural(k, 'decision change')})`;
  const summary = fresh.tests.length ? testsSummary(rule, fresh) : null;
  const approval = {
    id: nextApprovalId(),
    kind: 'Rule set version',
    title,
    ruleKey: key,
    versionNo: no,
    submittedBy: u.name,
    needsRole: 'Approver',
    status: 'Waiting',
    at: nowIso(),
    sourceRef: fresh.sourceRef,
    diff: changes,
    evidence: {
      tests: summary ? `${summary.passing} of ${summary.total}` : null,
      decisionsWithSample: summary ? summary.covered : null,
      simulation: fresh.simulation?.summary ?? null,
      sourceRef: fresh.sourceRef || null,
    },
  };
  updateRule(key, (r) => {
    const ver = versionOf(r, no);
    ver.state = 'Pending approval';
    ver.submittedAt = approval.at;
    ver.note = '';
    ver.rejection = null;
    ver.seenBy = [];
  });
  set({ approvals: [approval, ...state.approvals] });
  audit(rule, u, 'Submitted for approval', 'Draft', `v${no} pending approval`);
  logActivity(key, u, 'Submitted for approval', `v${no} · ${plural(k, 'decision change')}${fresh.sourceRef ? ` · ${fresh.sourceRef}` : ''}`);
  const approver = approverFor('Approver');
  return { ok: true, approvalId: approval.id, title, message: `${rule.name} v${no} (${plural(k, 'decision change')}) is now pending approval. ${approver} (approver) reviews it; you can't approve your own change. The rule is locked until it is approved, rejected or withdrawn.` };
}

let approvalSeq = 33;
const nextApprovalId = () => `APR-${String(approvalSeq++).padStart(4, '0')}`;

// submit a waiting change to the live version: an approval of kind "Live version change"; the rule locks
function submitAmendment(rule, live, u) {
  const key = rule.key;
  const no = live.no;
  if (live.pending.submittedAt) return fail(lockMessageOf(rule));
  const w = workingOf(rule, live);
  if (!w.decisions.length && !w.table) return fail('Add at least one decision before submitting.');
  if (w.table && !w.table.rows.some((r) => r.isDefault)) return fail('The decision table has no default row, so some deals would get no answer. Add one, then submit.');
  const changes = changesOf(rule, w);
  if (!changes.length) return fail(`Nothing has changed in live v${no} yet. Add or change a decision, then submit.`);
  const k = changes.filter((c) => c.kind !== 'Tests').length;
  const title = `${rule.name} · v${no} change (${plural(k, 'decision change')})`;
  const summary = w.tests.length ? testsSummary(rule, w) : null;
  const approval = {
    id: nextApprovalId(),
    kind: 'Live version change',
    title,
    ruleKey: key,
    versionNo: no,
    submittedBy: u.name,
    needsRole: 'Approver',
    status: 'Waiting',
    at: nowIso(),
    sourceRef: live.sourceRef,
    diff: changes,
    evidence: {
      tests: summary ? `${summary.passing} of ${summary.total}` : null,
      decisionsWithSample: summary ? summary.covered : null,
      simulation: w.simulation?.summary ?? null,
      sourceRef: live.sourceRef || null,
    },
  };
  updateRule(key, (r) => {
    Object.assign(liveVersion(r).pending, { submittedAt: approval.at, approvalId: approval.id, rejection: null, seenBy: [] });
  });
  set({ approvals: [approval, ...state.approvals] });
  audit(rule, u, 'Submitted for approval', `v${no} · changes waiting`, `v${no} change pending approval`);
  logActivity(key, u, 'Submitted for approval', `Change to live v${no} · ${plural(k, 'decision change')}`);
  const approver = approverFor('Approver');
  return {
    ok: true,
    approvalId: approval.id,
    title,
    message: `${rule.name} v${no} change (${plural(k, 'decision change')}) is now pending approval. Live v${no} keeps running with its approved decisions until then. ${approver} (approver) reviews it; you can't approve your own change. The rule is locked until it is approved, rejected or withdrawn.`,
  };
}

function checkDecider(approval, u) {
  if (!approval) return 'Approval not found.';
  if (approval.status !== 'Waiting') return `This change is already ${approval.status.toLowerCase()}.`;
  if (approval.submittedBy === u.name) return `You sent this change, so you can't approve it. Switch user at the top right to ${approverFor(approval.needsRole)}.`;
  if (u.role !== approval.needsRole) return `This needs ${approval.needsRole}.`;
  return null;
}

/** Approve (approver for versions and autonomy, Compliance for guardrails). → { ok, message } | { ok:false, error } */
export function approve(approvalId, user) {
  const u = who(user);
  const a = findApproval(approvalId);
  const err = checkDecider(a, u);
  if (err) return fail(err);
  const decided = { status: 'Approved', decidedBy: u.name, decidedAt: nowIso() };
  if (a.kind === 'Guardrail change') {
    set({ governance: { ...state.governance, guardrails: state.governance.guardrails.map((g) => (g.id === a.guardrailId ? { ...g, state: 'Approved' } : g)) } });
    updateApproval(a.id, decided);
    audit(findBrRule(a.ruleKey), u, 'Guardrail approved', 'Waiting for Compliance', 'Approved');
    logActivity(a.ruleKey, u, 'Guardrail approved', a.title);
    const message = `${a.title} is approved by ${u.name}.`;
    brAlert('success', message);
    return { ok: true, message };
  }
  if (a.kind === 'Autonomy change') {
    const row = state.governance.autonomy.find((r) => r.pending?.approvalId === a.id);
    if (row) set({ governance: { ...state.governance, autonomy: state.governance.autonomy.map((r) => (r.id === row.id ? { ...r, autonomy: r.pending.autonomy, bounds: r.pending.bounds, pending: null } : r)) } });
    updateApproval(a.id, decided);
    audit(findBrRule(a.ruleKey), u, 'Autonomy changed', row?.autonomy ?? '', row?.pending?.autonomy ?? '');
    logActivity(a.ruleKey, u, 'Autonomy change approved', a.title);
    const message = `${a.title} is approved by ${u.name} and applies now.`;
    brAlert('success', message);
    return { ok: true, message };
  }
  if (a.kind === 'Live version change') {
    const rule = findBrRule(a.ruleKey);
    const no = a.versionNo;
    const n = (a.diff ?? []).filter((c) => c.kind !== 'Tests').length;
    let rev = 2;
    updateRule(a.ruleKey, (r) => {
      const v = versionOf(r, no);
      const p = v.pending;
      if (!p) return;
      rev = (v.revision ?? 1) + 1;
      Object.assign(v, { decisions: p.decisions, table: p.table, tests: p.tests, testRun: p.testRun ?? null, simulation: null, revision: rev, pending: null });
      v.revisions = [...(v.revisions ?? []), { rev, at: nowIso(), by: p.by, approver: u.name, changes: n }];
      v.note = `Changed on ${brDate(BUSINESS_DATE)}: ${plural(n, 'decision')}, approved by ${u.name}`;
    });
    updateApproval(a.id, decided);
    audit(rule, u, 'Approved · live version changed', `v${no} change pending approval`, `v${no} rev ${rev}`);
    logActivity(a.ruleKey, u, 'Approved', `Change to live v${no} · ${plural(n, 'decision change')}`);
    logActivity(a.ruleKey, 'System', 'Live version changed', `v${no} now answers with the approved change (revision ${rev})`);
    const message = `${a.title} is approved by ${u.name}. Live v${no} answers with the changed decisions now (revision ${rev}).`;
    brAlert('success', message);
    return { ok: true, message };
  }
  // a rule set version
  const rule = findBrRule(a.ruleKey);
  const no = a.versionNo;
  const superseded = [];
  let openNewer = null;
  updateRule(a.ruleKey, (r) => {
    const v = versionOf(r, no);
    const prevLive = liveVersion(r);
    if (prevLive && prevLive.no !== no) {
      prevLive.state = 'Retired';
      prevLive.note = `Used for deals before ${brDate(NEXT_EFFECTIVE)}`;
    }
    for (const p of r.versions.filter((x) => x.state === 'Pending approval' && x.no < no)) {
      p.state = 'Retired';
      p.note = `Replaced by v${no}, which includes its changes`;
      superseded.push(p.no);
    }
    v.state = 'Live';
    v.effective = NEXT_EFFECTIVE;
    v.approver = u.name;
    v.approvedAt = nowIso();
    v.note = '';
    for (const n of r.versions.filter((x) => x.no > no && ['Draft', 'Pending approval'].includes(x.state))) {
      if (n.basedOn === no) n.basedOnNote = `Built on v${no} (now live)`;
      if (n.state === 'Draft') openNewer = n.no;
    }
  });
  set({
    approvals: state.approvals.map((x) => {
      if (x.id === a.id) return { ...x, ...decided };
      if (x.kind === 'Rule set version' && x.ruleKey === a.ruleKey && superseded.includes(x.versionNo) && x.status === 'Waiting') return { ...x, status: 'Superseded', decidedAt: nowIso() };
      return x;
    }),
  });
  audit(rule, u, 'Approved · live', `v${no} pending approval`, `v${no} live from ${brDate(NEXT_EFFECTIVE)}`);
  logActivity(a.ruleKey, u, 'Approved', `v${no} · goes live on ${brDate(NEXT_EFFECTIVE)}`);
  logActivity(a.ruleKey, 'System', 'New live version', `v${no} replaces the previous live version from ${brDate(NEXT_EFFECTIVE)}`);
  const message = `${a.title} is approved by ${u.name} and goes live on ${brDate(NEXT_EFFECTIVE)}. Deals before then keep the previous decisions.${openNewer ? ` Draft v${openNewer} is still open for more decisions.` : ''}`;
  brAlert('success', message);
  return { ok: true, message };
}

// what happens to a version leaving "pending" without going live (reject / withdraw)
function settleVersion(r, no, notes) {
  const v = versionOf(r, no);
  const newer = r.versions.filter((x) => x.no > no && ['Draft', 'Pending approval'].includes(x.state)).sort((a, b) => a.no - b.no)[0];
  if (newer) {
    v.state = 'Retired';
    v.note = notes.carried(newer.no);
    if (newer.basedOn === no) newer.basedOnNote = '';
  } else {
    v.state = 'Draft';
    v.note = notes.back;
    v.rejection = notes.rejection ?? null;
    v.seenBy = [];
  }
  return newer?.no ?? null;
}

/** Reject with a reason (§7). → { ok, message } | { ok:false, error } */
export function reject(approvalId, user, reasonText) {
  const u = who(user);
  const a = findApproval(approvalId);
  const err = checkDecider(a, u);
  if (err) return fail(err);
  const why = String(reasonText ?? '').trim();
  if (!why) return fail('Reason is required.');
  const decided = { status: 'Rejected', decidedBy: u.name, decidedAt: nowIso(), reason: why };
  if (a.kind === 'Guardrail change') {
    set({ governance: { ...state.governance, guardrails: state.governance.guardrails.map((g) => (g.id === a.guardrailId ? { ...g, state: 'Rejected' } : g)) } });
  } else if (a.kind === 'Autonomy change') {
    set({ governance: { ...state.governance, autonomy: state.governance.autonomy.map((r) => (r.pending?.approvalId === a.id ? { ...r, pending: null } : r)) } });
  } else if (a.kind === 'Live version change') {
    updateRule(a.ruleKey, (r) => {
      const p = versionOf(r, a.versionNo)?.pending;
      if (p) Object.assign(p, { submittedAt: null, approvalId: null, seenBy: [], rejection: { by: u.name, at: nowIso(), reason: why } });
    });
  } else {
    updateRule(a.ruleKey, (r) => {
      settleVersion(r, a.versionNo, { carried: (n) => `Rejected: ${why} · draft v${n} still holds these changes`, back: `Rejected: ${why}`, rejection: { by: u.name, at: nowIso(), reason: why } });
    });
  }
  updateApproval(a.id, decided);
  audit(findBrRule(a.ruleKey), u, 'Rejected', a.title, why);
  if (a.kind === 'Rule set version') logActivity(a.ruleKey, u, 'Rejected · changes requested', `v${a.versionNo}: ${why}`);
  else if (a.kind === 'Live version change') logActivity(a.ruleKey, u, 'Rejected · changes requested', `Change to live v${a.versionNo}: ${why}`);
  else logActivity(a.ruleKey, u, `${a.kind} rejected`, why);
  const message =
    a.kind === 'Rule set version'
      ? `${a.title} was rejected by ${u.name}. It is back with the author as a draft, with the reason.`
      : a.kind === 'Live version change'
        ? `${a.title} was rejected by ${u.name}. The change stays waiting on live v${a.versionNo} with the reason, so the author can fix it; v${a.versionNo} keeps its approved decisions.`
        : `${a.title} was rejected by ${u.name}.`;
  brAlert('success', message);
  return { ok: true, message };
}

/** Withdraw a pending version (author or others). → { ok, message } */
export function withdraw(key, no, user) {
  const u = who(user);
  if (!canAuthor(u)) return fail('This needs Rule author.');
  const rule = findBrRule(key);
  const v = versionOf(rule, no);
  if (v?.state === 'Live' && v.pending?.submittedAt) {
    const a = waitingApprovalForVersion(key, no);
    updateRule(key, (r) => {
      Object.assign(versionOf(r, no).pending, { submittedAt: null, approvalId: null, seenBy: [] });
    });
    if (a) updateApproval(a.id, { status: 'Withdrawn', decidedBy: u.name, decidedAt: nowIso() });
    audit(rule, u, 'Withdrawn', `v${no} change pending approval`, `v${no} · changes waiting`);
    logActivity(key, u, 'Withdrawn', `The change to live v${no} can be changed again`);
    const message = `The change to live v${no} was withdrawn; you can change it again. v${no} keeps its approved decisions.`;
    brAlert('success', message);
    return { ok: true, message };
  }
  if (v?.state !== 'Pending approval') return fail(`v${no} is not pending approval.`);
  let newer = null;
  updateRule(key, (r) => {
    newer = settleVersion(r, no, { carried: (n) => `Withdrawn; its changes carry on in draft v${n}`, back: `Withdrawn by ${u.name}` });
  });
  const a = waitingApprovalForVersion(key, no);
  if (a) updateApproval(a.id, { status: 'Withdrawn', decidedBy: u.name, decidedAt: nowIso() });
  audit(rule, u, 'Withdrawn', `v${no} pending approval`, newer ? `v${no} retired` : `v${no} draft`);
  logActivity(key, u, 'Withdrawn', `v${no} is a draft again`);
  const message = newer ? `v${no} was withdrawn. Its changes carry on in draft v${newer}.` : `v${no} was withdrawn and is a draft again; you can change it now.`;
  brAlert('success', message);
  return { ok: true, message };
}

/** Roll back to a retired version (approver only, with a reason). → { ok, message } */
export function rollback(key, no, reasonText, user) {
  const u = who(user);
  if (u.role !== 'Approver') return fail('This needs Approver.');
  const why = String(reasonText ?? '').trim();
  if (!why) return fail('Reason is required.');
  const rule = findBrRule(key);
  const v = versionOf(rule, no);
  if (v?.state !== 'Retired') return fail('Only a retired version can be rolled back to.');
  const live = liveVersion(rule);
  updateRule(key, (r) => {
    const cur = liveVersion(r);
    if (cur) {
      cur.state = 'Retired';
      cur.note = `Rolled back to v${no} on ${brDate(BUSINESS_DATE)}: ${why}`;
    }
    const ver = versionOf(r, no);
    ver.state = 'Live';
    ver.effective = BUSINESS_DATE;
    ver.approver = u.name;
    ver.approvedAt = nowIso();
    ver.note = `Rolled back: ${why}`;
  });
  audit(rule, u, 'Rolled back', live ? `v${live.no} live` : '', `v${no} live`);
  logActivity(key, u, 'Rolled back', `v${no} is live again${live ? `; v${live.no} retired` : ''} · ${why}`);
  const message = `${rule.name} is back on v${no}${live ? `; v${live.no} is retired` : ''}.`;
  brAlert('success', message);
  return { ok: true, message };
}

/* ======================================================================
 * the decision table (§5.4.2)
 * ==================================================================== */

const defaultRowOutputs = (rule, outCols) =>
  Object.fromEntries(
    outCols.map((c) => {
      if (isPosting(rule)) return [c, /account/i.test(c) ? 'Suspense – unmatched entries' : ''];
      const o = rule.outputs.find((x) => x.name === c);
      if (o?.values?.includes('Yes')) return [c, 'Yes'];
      return [c, ''];
    })
  );
// the answer columns a table can have for a rule: its SET outputs, plus Reason and Severity
export const tableOutputColumns = (rule) => [...setOutputs(rule).map((o) => o.name), ...(isPosting(rule) ? [] : ['Reason', 'Severity'])];

/**
 * Create decision table (draft only): { name, hitPolicy, condCols: termId[], outCols: string[], convert: boolean }
 * `convert` turns the simple decisions (only "is" conditions on the table's columns; actions that fit its answers) into rows.
 */
function createTableRaw(key, no, form) {
  const rule = findBrRule(key);
  if (!String(form.name ?? '').trim()) return fail('Table name is required.');
  if (!form.condCols?.length) return fail('Condition columns is required.');
  if (!form.outCols?.length) return fail('Answer columns is required.');
  return editVersion(key, no, null, (v) => {
    if (v.table) return fail('This version already has a decision table.');
    const rows = [];
    const keep = [];
    for (const d of v.decisions) {
      const simple =
        form.convert &&
        !d.templateId &&
        !d.when.groups?.length &&
        d.when.mode === 'ALL' &&
        d.when.conds.length &&
        d.when.conds.every((c, i) => c.op === '=' && c.against === 'VALUE' && form.condCols.includes(c.term) && (i === 0 || c.join !== 'OR')) &&
        d.then.every((a) => !isElse(a)) &&
        d.then.every((a) => (a.type === 'SET' && form.outCols.includes(a.output)) || (a.type === 'REASON' && form.outCols.includes('Reason')));
      if (!simple) {
        keep.push(d);
        continue;
      }
      const cells = Object.fromEntries(form.condCols.map((c) => [c, d.when.conds.find((x) => x.term === c)?.value ?? '-']));
      const outputs = Object.fromEntries(form.outCols.map((c) => [c, '']));
      for (const a of d.then) {
        if (a.type === 'SET') outputs[a.output] = a.value;
        if (a.type === 'REASON') {
          outputs.Reason = a.code;
          if (form.outCols.includes('Severity')) outputs.Severity = a.severity;
        }
      }
      rows.push({ id: newId('R'), name: d.name, cells, outputs, isDefault: false, ...(d.attachedOn ? { attachedOn: d.attachedOn } : {}) });
    }
    rows.push({ id: newId('RD'), name: 'Otherwise', cells: Object.fromEntries(form.condCols.map((c) => [c, '-'])), outputs: defaultRowOutputs(rule, form.outCols), isDefault: true });
    v.decisions = keep;
    v.table = { name: form.name.trim(), hitPolicy: form.hitPolicy || 'Collect', condCols: [...form.condCols], outCols: [...form.outCols], rows };
    brAlert('success', `Decision table "${v.table.name}" created in ${whereOf(v)}${rows.length > 1 ? ` with ${plural(rows.length - 1, 'decision')} turned into rows` : ''}. A default row was added.`);
  });
}

/** Add or edit a row: { id?, name, cells, outputs, isDefault? }. Refuses dash-only rows, duplicate names and duplicate condition sets. */
function saveRowRaw(key, no, row) {
  if (!String(row.name ?? '').trim()) return fail('Row name is required.');
  return editVersion(key, no, null, (v) => {
    const t = v.table;
    if (!t) return fail('Create a decision table first.');
    const others = t.rows.filter((r) => r.id !== row.id);
    const cells = Object.fromEntries(t.condCols.map((c) => [c, row.cells?.[c] || '-']));
    if (!row.isDefault && Object.values(cells).every((x) => x === '-')) return fail('Set at least one condition. A row with only dashes is the default row.');
    if (others.some((r) => r.name.trim().toLowerCase() === row.name.trim().toLowerCase())) return fail(`"${row.name.trim()}" already exists in this version.`);
    if (!row.isDefault && others.some((r) => !r.isDefault && JSON.stringify(t.condCols.map((c) => r.cells[c] || '-')) === JSON.stringify(t.condCols.map((c) => cells[c])))) return fail('Another row already has exactly these conditions. Change one, or edit that row instead.');
    const r = { ...clone(row), id: row.id || newId('R'), name: row.name.trim(), cells, outputs: Object.fromEntries(t.outCols.map((c) => [c, row.outputs?.[c] ?? ''])), isDefault: Boolean(row.isDefault) };
    const i = t.rows.findIndex((x) => x.id === r.id);
    if (i >= 0) t.rows[i] = r;
    else {
      const d = t.rows.findIndex((x) => x.isDefault);
      if (r.isDefault || d < 0) t.rows.push(r);
      else t.rows.splice(d, 0, r);
    }
    brAlert('success', `Row "${r.name}" saved in ${whereOf(v)}.`);
    return { row: r };
  });
}
function removeRowRaw(key, no, rowId) {
  return editVersion(key, no, null, (v) => {
    const r = v.table?.rows.find((x) => x.id === rowId);
    v.table.rows = v.table.rows.filter((x) => x.id !== rowId);
    brAlert('success', `Row "${r?.name ?? ''}" removed from ${whereOf(v)}.`);
  });
}
function setHitPolicyRaw(key, no, hitPolicy) {
  return editVersion(key, no, null, (v) => {
    if (!v.table) return fail('Create a decision table first.');
    v.table.hitPolicy = hitPolicy;
    brAlert('success', `Hit policy set to ${hitPolicy}.`);
  });
}
function removeTableRaw(key, no) {
  return editVersion(key, no, null, (v) => {
    v.table = null;
    brAlert('success', `Decision table removed from ${whereOf(v)}.`);
  });
}

/**
 * Check table (§5.4.2) → { tone: 'green'|'amber'|'red', lines: [{ level: 'error'|'warning'|'info', text, rowIds }], flagged: rowId[] }
 * (the UI shows at most 5 lines, then "…and N more")
 */
export function analyseTable(table) {
  const lines = [];
  if (!table) return { tone: 'green', lines: [], flagged: [] };
  const rows = table.rows.filter((r) => !r.isDefault);
  const cell = (r, c) => r.cells[c] || '-';
  const canBoth = (a, b) => table.condCols.every((c) => cell(a, c) === '-' || cell(b, c) === '-' || cell(a, c) === cell(b, c));
  const sameConds = (a, b) => table.condCols.every((c) => cell(a, c) === cell(b, c));
  const covers = (a, b) => table.condCols.every((c) => cell(a, c) === '-' || cell(a, c) === cell(b, c));
  if (!table.rows.some((r) => r.isDefault)) lines.push({ level: 'error', text: 'Gap: there is no default row, so some deals would get no answer.', rowIds: [] });
  const overlapPairs = [];
  for (let i = 0; i < rows.length; i++)
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i];
      const b = rows[j];
      if (sameConds(a, b) && JSON.stringify(a.outputs) !== JSON.stringify(b.outputs)) lines.push({ level: 'error', text: `Contradiction: rows "${a.name}" and "${b.name}" have the same conditions but different answers.`, rowIds: [a.id, b.id] });
      else if (canBoth(a, b)) overlapPairs.push([a, b]);
    }
  if (table.hitPolicy === 'Unique') for (const [a, b] of overlapPairs) lines.push({ level: 'error', text: `Overlap: rows "${a.name}" and "${b.name}" can both match, and the hit policy is Unique.`, rowIds: [a.id, b.id] });
  if (table.hitPolicy === 'First') {
    for (const [a, b] of overlapPairs) {
      if (covers(a, b)) lines.push({ level: 'warning', text: `Never fires: row "${b.name}" is fully covered by row "${a.name}" above it.`, rowIds: [b.id] });
      else lines.push({ level: 'warning', text: `Overlap: rows "${a.name}" and "${b.name}" both match some deals; only row "${a.name}" answers.`, rowIds: [a.id, b.id] });
    }
  }
  if ((table.hitPolicy === 'Collect' || table.hitPolicy === 'Priority') && overlapPairs.length)
    lines.push({ level: 'info', text: `${plural(overlapPairs.length, 'pair')} of rows can match together; with ${table.hitPolicy} that is expected.`, rowIds: [] });
  const tone = lines.some((l) => l.level === 'error') ? 'red' : lines.some((l) => l.level === 'warning') ? 'amber' : 'green';
  if (tone === 'green' && !lines.length) lines.push({ level: 'info', text: 'No gaps, contradictions or overlaps.', rowIds: [] });
  return { tone, lines, flagged: [...new Set(lines.filter((l) => l.level !== 'info').flatMap((l) => l.rowIds))] };
}

/* ======================================================================
 * templates (§8.1)
 * ==================================================================== */

const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  for (const k of keys.slice(0, -1)) o = o[k];
  o[keys.at(-1)] = value;
}

// the values of a decision that can become blanks: [{ path, label, value, type, values? }]
export function templateBlankCandidates(decision) {
  const out = [];
  (decision?.when?.conds ?? []).forEach((c, i) => {
    if (c.against === 'TERM') return;
    const t = termById(c.term);
    out.push({ path: `when.conds.${i}.value`, key: `c${i}`, label: t?.label ?? c.term, value: c.value, type: t?.type === 'list' ? 'list' : t?.type ?? 'text', values: t?.values });
  });
  (decision?.when?.groups ?? []).forEach((g, gi) =>
    g.conds.forEach((c, i) => {
      if (c.against === 'TERM') return;
      const t = termById(c.term);
      out.push({ path: `when.groups.${gi}.conds.${i}.value`, key: `g${gi}c${i}`, label: t?.label ?? c.term, value: c.value, type: t?.type === 'list' ? 'list' : t?.type ?? 'text', values: t?.values });
    })
  );
  (decision?.then ?? []).forEach((a, i) => {
    if (a.type === 'SET') out.push({ path: `then.${i}.value`, key: `a${i}`, label: a.output, value: a.value, type: 'text' });
    if (a.type === 'REASON') {
      out.push({ path: `then.${i}.code`, key: `a${i}code`, label: 'Reason', value: a.code, type: 'code' });
      out.push({ path: `then.${i}.severity`, key: `a${i}sev`, label: 'Severity', value: a.severity, type: 'list', values: ['Error', 'Warning', 'Info'] });
    }
    if (a.type === 'REFER') out.push({ path: `then.${i}.agent`, key: `a${i}agent`, label: 'Agent', value: a.agent, type: 'text' });
    if (a.type === 'EXC') out.push({ path: `then.${i}.excType`, key: `a${i}exc`, label: 'Exception type', value: a.excType, type: 'text' });
  });
  return out;
}

/** Save as template (editor footer): { name, description, paths: string[] } → { ok, template } */
export function saveTemplate(key, decision, { name, description, paths }) {
  if (!canAuthor(who())) return fail('This needs Rule author.');
  if (!String(name ?? '').trim()) return fail('Template name is required.');
  if (!String(description ?? '').trim()) return fail('Description is required.');
  if (!paths?.length) return fail('Pick at least one value to become a blank.');
  if (state.templates.some((t) => t.name.trim().toLowerCase() === name.trim().toLowerCase())) return fail(`"${name.trim()}" already exists.`);
  const cands = templateBlankCandidates(decision);
  const template = {
    id: newId('TPL-'),
    ruleKey: key,
    name: name.trim(),
    description: description.trim(),
    createdAt: nowIso(),
    body: { ...clone(decision), id: '' },
    blanks: cands.filter((c) => paths.includes(c.path)).map((c) => ({ key: c.key, label: c.label, path: c.path, type: c.type, values: c.values })),
  };
  set({ templates: [...state.templates, template] });
  audit(findBrRule(key), null, 'Template saved', '', template.name);
  logActivity(key, null, 'Template saved', template.name);
  brAlert('success', `Template "${template.name}" saved.`);
  return { ok: true, template };
}
export function deleteTemplate(id) {
  const t = findTemplate(id);
  if (!t) return fail('Template not found.');
  set({ templates: state.templates.filter((x) => x.id !== id) });
  brAlert('success', `Template "${t.name}" deleted.`);
  return { ok: true };
}
// decisions (in progress or live versions of every rule) built from the template
export function templateUsage(id) {
  let n = 0;
  for (const r of state.rules) for (const v of r.versions.filter((x) => ['Draft', 'Pending approval', 'Live'].includes(x.state))) n += v.decisions.filter((d) => d.templateId === id).length;
  return n;
}
const fillName = (text, values, blanks) => blanks.reduce((s, b) => s.split(`{${b.key}}`).join(String(values[b.key] ?? '')), text);

function uniqueName(name, taken) {
  const lower = new Set(taken.map((x) => x.trim().toLowerCase()));
  if (!lower.has(name.toLowerCase())) return name;
  for (let i = 2; ; i++) if (!lower.has(`${name} (${i})`.toLowerCase())) return `${name} (${i})`;
}

/** The "New decision from template" prefill: { name, values: { [blankKey]: value } } */
export function templateInstancePrefill(templateId) {
  const t = findTemplate(templateId);
  if (!t) return null;
  const rule = findBrRule(t.ruleKey);
  const v = inProgressVersion(rule) ?? liveVersion(rule);
  const taken = (v?.decisions ?? []).map((d) => d.name);
  const values = Object.fromEntries(t.blanks.map((b) => [b.key, getPath(t.body, b.path)]));
  if (t.id === 'TPL-TENOR') {
    const has = new Set((v?.decisions ?? []).filter((d) => d.templateId === 'TPL-TENOR').map((d) => d.params?.product));
    const product = ['FX Spot', 'FX Forward', 'FX Swap', 'FX NDF'].find((p) => !has.has(p)) ?? 'FX NDF';
    Object.assign(values, { product, maxDays: 365, reason: 'TENOR_ABOVE_MAX', severity: 'Warning' });
    return { name: uniqueName(`Tenor maximum · ${product}`, taken), values };
  }
  if (t.id === 'TPL-POSTING') {
    const next = NEXT_POSTINGS.find((p) => !taken.includes(p.id)) ?? NEXT_POSTINGS[0];
    Object.assign(values, { cls: next.cls, cat: next.cat ?? 'AC', event: next.event, dir: next.dir ?? 'Buy', dr: next.dr, cr: next.cr });
    return { name: uniqueName(next.id, taken), values };
  }
  return { name: uniqueName(fillName(t.body.name, values, t.blanks), taken), values };
}

/**
 * Use a template: creates the decision in the rule's draft (opening or stacking one, §7).
 * → { ok, key, versionNo, decisionId } | { ok:false, error }
 */
export function applyTemplate(templateId, { name, values, into }, user) {
  const t = findTemplate(templateId);
  if (!t) return fail('Template not found.');
  if (!String(name ?? '').trim()) return fail('Decision name is required.');
  for (const b of t.blanks) if (!String(values?.[b.key] ?? '').trim()) return fail(`${b.label} is required.`);
  const rule = findBrRule(t.ruleKey);
  if (t.id === 'TPL-TENOR') {
    const v = draftVersion(rule) ?? pendingVersions(rule).at(-1) ?? liveVersion(rule);
    if (v?.decisions.some((d) => d.templateId === 'TPL-TENOR' && d.params?.product === values.product)) return fail(`${values.product} already has a tenor maximum.`);
  }
  if (!canAuthor(who(user))) return fail('This needs Rule author.');
  const body = clone(t.body);
  for (const b of t.blanks) setPath(body, b.path, b.type === 'number' ? Number(values[b.key]) : values[b.key]);
  const decision = {
    ...body,
    id: newId('D'),
    name: name.trim(),
    description: fillName(body.description, values, t.blanks),
    effective: NEXT_EFFECTIVE,
    templateId: t.id,
    params: { ...values },
  };
  const prep = prepareChange(t.ruleKey, into ?? defaultChangeTarget(rule), user);
  if (!prep.ok) return prep;
  const res = saveDecision(t.ruleKey, prep.no, decision, { silent: true });
  if (!res.ok) return res;
  brAlert('success', `${prep.text ? `${prep.text} ` : ''}"${decision.name}" was created from the template in ${changeWhere(findBrRule(t.ruleKey), prep.no)}.`);
  return { ok: true, key: t.ruleKey, versionNo: prep.no, decisionId: res.decision.id };
}

/* ======================================================================
 * prefills (§9)
 * ==================================================================== */

const decisionFrom = (rule, { name, description, priority = 50, conds, then }) => ({
  id: newId('D'),
  name,
  description,
  owner: rule.owner,
  priority,
  effective: NEXT_EFFECTIVE,
  enabled: true,
  when: { mode: 'ALL', conds, groups: [] },
  then,
});

/** A new decision, filled in and ready to save, with a name that's unique in the version. */
export function nextDecisionPrefill(rule, version) {
  const taken = (version?.decisions ?? []).map((d) => d.name);
  const outNames = rule.outputs.map((o) => o.name);
  let candidates;
  if (rule.key === 'fx.deal-validation' || (outNames.includes('Valid') && rule.domain === 'Validation' && rule.module === 'FX Deal Capture')) {
    candidates = [
      { name: 'Large deal, D-rated counterparty', description: 'Large deals with D-rated counterparties are blocked.', priority: 30, conds: [cond('rating', '=', 'D'), cond('amount', '>', 1000000)], then: [setOut('Valid', 'No'), reason('HIGH_RISK_COUNTERPARTY', 'Error')] },
      { name: 'Very large FX Spot deal', description: 'Very large spot deals get a warning.', priority: 40, conds: [cond('product', '=', 'FX Spot'), cond('amount', '>', 10000000)], then: [reason('LARGE_SPOT_DEAL', 'Warning')] },
      { name: 'Fund counterparty on FX Swap', description: 'Fund counterparties may not trade FX swaps.', priority: 30, conds: [cond('segment', '=', 'Fund'), cond('product', '=', 'FX Swap')], then: [setOut('Valid', 'No'), reason('PRODUCT_NOT_ALLOWED', 'Error')] },
    ];
  } else if (outNames.includes('Eligible') && outNames.some((n) => /haircut/i.test(n))) {
    const hc = outNames.find((n) => /haircut/i.test(n));
    // the classes come from the rule's calling module (Limits → limit types, Repo & Collateral → repo kinds…)
    const [c1, c2, c3] = classesFor(rule.module) ?? ['Treasury Bills', 'Bonds', 'Money Market'];
    candidates = [
      { name: `${c1} accepted at 2%`, description: `${c1} is accepted with a 2% haircut.`, conds: [cond('productClass', '=', c1)], then: [setOut('Eligible', 'Yes'), setOut(hc, '2')] },
      { name: `${c2} accepted at 5%`, description: `${c2} is accepted with a 5% haircut.`, conds: [cond('productClass', '=', c2)], then: [setOut('Eligible', 'Yes'), setOut(hc, '5')] },
      { name: `${c3} not accepted`, description: `${c3} is not accepted.`, conds: [cond('productClass', '=', c3)], then: [setOut('Eligible', 'No'), setOut(hc, '0'), reason('COLLATERAL_NOT_ELIGIBLE', 'Error')] },
    ];
  } else if (isPosting(rule)) {
    candidates = NEXT_POSTINGS.map((p) => {
      const conds = [cond('productClass', '=', p.cls)];
      if (p.cat) conds.push(cond('accCategory', '=', p.cat));
      conds.push(cond('dealEvent', '=', p.event));
      if (p.dir) conds.push(cond('direction', '=', p.dir));
      return { name: p.id, description: `${p.cls}${p.cat ? ` · ${p.cat}` : ''} · ${p.event}${p.dir ? ` · ${p.dir}` : ''}: Dr ${p.dr}, Cr ${p.cr}.`, conds, then: [setOut('Debit account', p.dr), setOut('Credit account', p.cr)] };
    });
    // a posting must differ from every existing one in its conditions too
    candidates = candidates.filter((c) => !(version?.decisions ?? []).some((d) => conditionKey(d) === conditionKey({ when: { mode: 'ALL', conds: c.conds, groups: [] } })));
    if (!candidates.length) candidates = [{ name: 'FXFWDMATURITY', description: 'FX Forward · Maturity: Dr Nostro – foreign currency, Cr Nostro – settlement (NGN).', conds: [cond('productClass', '=', 'FX Forward'), cond('dealEvent', '=', 'Maturity'), cond('direction', '=', 'Buy')], then: [setOut('Debit account', 'Nostro – foreign currency'), setOut('Credit account', 'Nostro – settlement (NGN)')] }];
  } else if (MODULE_TERMS[rule.module] && !MODULE_TERMS[rule.module].includes('rating')) {
    // a module without counterparty ratings starts from its own product classes
    const first = setOutputs(rule)[0];
    candidates = classesFor(rule.module).slice(0, 3).map((x) => ({
      name: `${x} review`,
      description: `${x} is flagged for review.`,
      conds: [cond('productClass', '=', x)],
      then: [...(first ? [setOut(first.name, outputValueDefault(first))] : []), reason('REVIEW', 'Warning')],
    }));
  } else {
    const first = setOutputs(rule)[0];
    candidates = ['D', 'C', 'B'].map((x) => ({
      name: `${x}-rated counterparty review`,
      description: `Deals with ${x}-rated counterparties are flagged for review.`,
      conds: [cond('rating', '=', x)],
      then: [...(first ? [setOut(first.name, outputValueDefault(first))] : []), reason(`RATING_${x}_REVIEW`, 'Warning')],
    }));
  }
  const free = candidates.find((c) => !taken.some((n) => n.trim().toLowerCase() === c.name.toLowerCase()));
  const pick = free ?? { ...candidates[0], name: uniqueName(candidates[0].name, taken) };
  return decisionFrom(rule, pick);
}

/** A new decision-table row (FX Forward + KYC Expiring → Valid No, FWD_KYC_EXPIRING, Error). */
export function tableRowPrefill(rule, version) {
  const t = version?.table;
  if (!t) return null;
  const taken = t.rows.map((r) => r.name);
  const cells = Object.fromEntries(t.condCols.map((c) => [c, '-']));
  let outputs = Object.fromEntries(t.outCols.map((c) => [c, '']));
  let name;
  if (t.condCols.includes('product') && t.condCols.includes('kyc')) {
    cells.product = 'FX Forward';
    cells.kyc = 'Expiring';
    outputs = { ...outputs, Valid: 'No', Reason: 'FWD_KYC_EXPIRING', Severity: 'Error' };
    name = 'Forward with expiring KYC';
  } else {
    const c0 = t.condCols[0];
    // the rule's own values (Product class follows the calling module)
    const vals = termsForRule(rule).find((x) => x.id === c0)?.values ?? termById(c0)?.values ?? [];
    const used = new Set(t.rows.map((r) => r.cells[c0]));
    cells[c0] = vals.find((v) => !used.has(v)) ?? vals[0] ?? '-';
    for (const col of t.outCols) {
      const o = rule.outputs.find((x) => x.name === col);
      outputs[col] = col === 'Reason' ? 'REVIEW_NEEDED' : col === 'Severity' ? 'Warning' : outputValueDefault(o ?? { name: col });
    }
    name = `${termLabel(c0)} ${cells[c0]}`;
  }
  return { id: '', name: uniqueName(name, taken), cells, outputs, isDefault: false };
}

const dayBefore = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// facts that make one condition true (on top of the clean deal)
function satisfy(c, facts) {
  const t = termById(c.term);
  if (c.against === 'TERM') {
    const other = facts[c.term2] || '2026-11-20';
    facts[c.term2] = other;
    facts[c.term] = c.op === '<' || c.op === '<=' ? dayBefore(other) : c.op === '=' ? other : (() => {
      const d = new Date(`${other}T00:00:00`);
      d.setDate(d.getDate() + 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })();
    return;
  }
  if (t?.type === 'number' || t?.type === 'amount') {
    const n = Number(c.value);
    const step = n >= 1000 ? 1000 : n >= 10 ? 1 : 0.1;
    facts[c.term] = { '>': n + step, '>=': n, '<': n - step, '<=': n, '=': n, '!=': n + step }[c.op] ?? n;
    return;
  }
  if (t?.type === 'date') {
    facts[c.term] = c.op === '<' ? dayBefore(c.value) : c.value;
    return;
  }
  if (c.op === 'in') facts[c.term] = [].concat(c.value)[0];
  else if (c.op === '!=') facts[c.term] = (t?.values ?? []).find((x) => x !== c.value) ?? '';
  else facts[c.term] = c.value;
}

/** A test that exercises one decision or table row (or a clean case when `item` is null), with the version's own answer as expected. */
function testForItem(rule, version, item, taken) {
  const base = baseFactsOf();
  let facts = {};
  let name = isWorked(rule) ? 'Clean FX forward (90 days)' : 'Clean case';
  if (item) {
    const all = { ...base };
    const d = version.decisions.find((x) => x.id === item.id);
    const r = version.table?.rows.find((x) => x.id === item.id);
    if (d) {
      d.when.conds.forEach((c) => satisfy(c, all));
      d.when.groups?.forEach((g) => g.conds[0] && satisfy(g.conds[0], all));
    } else if (r) for (const c of version.table.condCols) if (r.cells[c] && r.cells[c] !== '-') all[c] = r.cells[c];
    facts = Object.fromEntries(Object.entries(all).filter(([k, v]) => base[k] !== v));
    name = `Exercises ${item.name}`;
  } else if (isWorked(rule)) facts = { product: 'FX Forward', tenor: 90 };
  const res = evaluate(rule, version, { ...base, ...facts });
  const expected = { reasons: [...new Set(res.reasons.map((x) => x.code))] };
  if (hasValidOutput(rule)) expected.valid = res.valid ?? 'Yes';
  else expected.outputs = Object.fromEntries(comparedOutputs(rule).map((n) => [n, res.outputs[n] != null ? String(res.outputs[n]) : '']));
  return { id: '', name: uniqueName(name, taken), facts, expected };
}
/** A new test case for the first uncovered decision or row, expected answer taken from the version. → { id:'', name, facts, expected } */
export function testPrefill(rule, version) {
  const item = coverageOf(rule, version).uncovered.find((i) => i.kind !== 'default') ?? null;
  return testForItem(rule, version, item, version.tests.map((t) => t.name));
}
// seed: one passing test per decision and table row (up to 10), plus a clean case when there is a table
function withStarterTests(rule) {
  if (isWorked(rule)) return;
  for (const v of rule.versions) {
    if (v.state === 'Retired' || v.tests.length) continue;
    const items = coverageOf(rule, v).items.filter((i) => i.kind !== 'default').slice(0, 10);
    if (v.table) items.push(null);
    items.forEach((it, i) => v.tests.push({ ...testForItem(rule, v, it, v.tests.map((t) => t.name)), id: `T${i + 1}` }));
  }
}
// every reason code a version can produce (for the test modal's expected-reasons multi-select)
export function reasonCodesOf(version) {
  const codes = new Set();
  for (const d of version?.decisions ?? []) for (const a of d.then) if (a.type === 'REASON') codes.add(a.code);
  for (const r of version?.table?.rows ?? []) if (r.outputs.Reason) codes.add(r.outputs.Reason);
  return [...codes].sort();
}

/* ======================================================================
 * vocabulary (§8.4)
 * ==================================================================== */

/** Every decision using a term, by rule and version: [{ ruleKey, ruleName, versionNo, state, decision }] (non-retired versions). */
export function termImpact(termId) {
  const out = [];
  for (const r of state.rules)
    for (const v of r.versions.filter((x) => x.state !== 'Retired')) {
      for (const d of v.decisions) if (termsOfWhen(d.when).includes(termId)) out.push({ ruleKey: r.key, ruleName: r.name, versionNo: v.no, state: v.state, decision: d.name });
      if (v.table?.condCols.includes(termId)) out.push({ ruleKey: r.key, ruleName: r.name, versionNo: v.no, state: v.state, decision: `${v.table.name} (decision table)` });
    }
  return out;
}
// distinct decisions (by rule) using the term
export const termUsageCount = (termId) => new Set(termImpact(termId).map((x) => `${x.ruleKey}|${x.decision}`)).size;
export function requestTerm(text) {
  brAlert('success', text ? `Your request for "${text}" was sent to Engineering.` : 'Your request for a new term was sent to Engineering.');
  return { ok: true };
}

/* ======================================================================
 * AI governance (§8.5)
 * ==================================================================== */

const nowMs = () => Date.now();
// kill switches still in force: [{ id, scope:'agent'|'rule'|'all', target, until (ms), setBy, reason, at }]
export const activeKillSwitches = (gov = state.governance) => gov.killSwitches.filter((k) => k.until > nowMs());
export function isKilled(ruleKey, agent, gov = state.governance) {
  return activeKillSwitches(gov).some((k) => k.scope === 'all' || (k.scope === 'rule' && k.target === ruleKey) || (k.scope === 'agent' && k.target === agent));
}
// "Advise (kill switch)" while a kill switch covers the row
export const effectiveAutonomy = (row, gov = state.governance) => (isKilled(row.ruleKey, row.agent, gov) ? 'Advise (kill switch)' : row.autonomy);
export const aiEligibleRules = () => state.rules.filter((r) => r.tier > 1);
// "Off-market rate review" for a key
export const ruleName = (key) => findBrRule(key)?.name ?? key;

const LEVELS = AUTONOMY_LEVELS.map((l) => l.value);
// the edit prefill: next level up (bounds filled when it's Act within bounds)
export function autonomyPrefill(row) {
  const next = LEVELS[Math.min(LEVELS.indexOf(row.autonomy) + 1, LEVELS.length - 1)];
  return { autonomy: next, bounds: next === 'Act within bounds' ? row.bounds || BOUNDS_PREFILL : '' };
}

/** Send an autonomy change for approval (the current setting stays until approved). → { ok, approvalId, message } */
export function requestAutonomyChange(rowId, { autonomy, bounds }, user) {
  const u = who(user);
  if (!canAuthor(u)) return fail('This needs Rule author.');
  const row = state.governance.autonomy.find((r) => r.id === rowId);
  if (!row) return fail('Row not found.');
  if (row.pending) return fail('A change to this row is already waiting for approval.');
  if (autonomy === 'Act within bounds' && !String(bounds ?? '').trim()) return fail('Act within bounds needs bounds, e.g. an amount ceiling and a confidence floor.');
  if (autonomy === row.autonomy && (bounds ?? '') === (row.bounds ?? '')) return fail('Pick a different level or bounds.');
  const approval = { id: nextApprovalId(), kind: 'Autonomy change', title: `${ruleName(row.ruleKey)} · ${autonomy}`, ruleKey: row.ruleKey, submittedBy: u.name, needsRole: 'Approver', status: 'Waiting', at: nowIso(), diff: [{ kind: 'Changed', name: row.context, text: `was ${row.autonomy} now ${autonomy}${bounds ? ` (${bounds})` : ''}`, was: row.autonomy, now: autonomy }] };
  set({
    approvals: [approval, ...state.approvals],
    governance: { ...state.governance, autonomy: state.governance.autonomy.map((r) => (r.id === rowId ? { ...r, pending: { autonomy, bounds: autonomy === 'Act within bounds' ? bounds.trim() : '', approvalId: approval.id } } : r)) },
  });
  audit(findBrRule(row.ruleKey), u, 'Autonomy change sent', row.autonomy, autonomy);
  logActivity(row.ruleKey, u, 'Autonomy change sent for approval', `${row.autonomy} → ${autonomy}`);
  const message = `The change to ${autonomy} is waiting for ${approverFor('Approver')}. The current setting stays until it is approved.`;
  brAlert('success', message);
  return { ok: true, approvalId: approval.id, message };
}

export const guardrailPrefill = () => ({ ruleKey: 'risk.off-market-review', effect: 'Veto', text: 'No agent may clear an off-market flag when the deal rate is more than 3% from mid.' });

/** + Guardrail: { ruleKey, effect, text } → waits for Compliance. → { ok, approvalId } */
export function addGuardrail(form, user) {
  const u = who(user);
  if (!canAuthor(u) && u.role !== 'Compliance') return fail('This needs Rule author.');
  if (!form.ruleKey) return fail('Rule is required.');
  if (!form.effect) return fail('Effect is required.');
  if (!String(form.text ?? '').trim()) return fail('Guardrail is required.');
  const g = { id: newId('GR-'), ruleKey: form.ruleKey, text: form.text.trim(), effect: form.effect, state: 'Waiting for Compliance' };
  const approval = { id: nextApprovalId(), kind: 'Guardrail change', title: `${ruleName(form.ruleKey)} · new guardrail`, ruleKey: form.ruleKey, guardrailId: g.id, submittedBy: u.name, needsRole: 'Compliance', status: 'Waiting', at: nowIso(), diff: [{ kind: 'Added', name: `${g.effect} guardrail`, text: g.text, now: g.text }] };
  set({ approvals: [approval, ...state.approvals], governance: { ...state.governance, guardrails: [...state.governance.guardrails, g] } });
  audit(findBrRule(form.ruleKey), u, 'Guardrail proposed', '', g.text);
  logActivity(form.ruleKey, u, 'Guardrail proposed', g.text);
  brAlert('success', `The guardrail is waiting for Compliance (${approverFor('Compliance')}).`);
  return { ok: true, approvalId: approval.id, guardrail: g };
}

export const killSwitchPrefill = () => ({ scope: 'agent', target: 'Off-market rate reviewer', hours: 24, reason: KILL_REASON_PREFILL });

/** Kill switch (approver or Compliance): { scope, target, hours (1–72), reason }. Immediate; audited. */
export function setKillSwitch({ scope, target, hours, reason: why }, user) {
  const u = who(user);
  if (!['Approver', 'Compliance'].includes(u.role)) return fail('Only approvers or Compliance can use the kill switch.');
  const h = Number(hours);
  if (!Number.isInteger(h) || h < 1 || h > 72) return fail('Hours must be a whole number from 1 to 72.');
  if (!String(why ?? '').trim()) return fail('Give a reason. Every use of the kill switch is reported.');
  if (scope !== 'all' && !target) return fail(scope === 'rule' ? 'Rule is required.' : 'Agent is required.');
  const k = { id: newId('KS-'), scope, target: scope === 'all' ? '' : target, until: nowMs() + h * 3600000, hours: h, setBy: u.name, reason: why.trim(), at: nowIso() };
  set({ governance: { ...state.governance, killSwitches: [...state.governance.killSwitches, k] } });
  recordChange({ objectType: 'Business Rules AI', objectId: k.id, name: 'Kill switch', user: u.name, changes: [{ field: 'Kill switch', from: '', to: `${scope}${k.target ? ` · ${k.target}` : ''} for ${h} h: ${k.reason}` }] });
  const label = scope === 'all' ? 'All agents are' : scope === 'rule' ? `Every agent on ${ruleName(target)} is` : `${target} is`;
  brAlert('success', `${label} back at Advise for ${plural(h, 'hour')}.`);
  return { ok: true, killSwitch: k };
}
export function liftKillSwitch(id, user) {
  const u = who(user);
  if (!['Approver', 'Compliance'].includes(u.role)) return fail('Only approvers or Compliance can use the kill switch.');
  const k = state.governance.killSwitches.find((x) => x.id === id);
  if (!k) return fail('Kill switch not found.');
  set({ governance: { ...state.governance, killSwitches: state.governance.killSwitches.filter((x) => x.id !== id) } });
  recordChange({ objectType: 'Business Rules AI', objectId: id, name: 'Kill switch', user: u.name, changes: [{ field: 'Kill switch lifted', from: k.reason, to: '' }] });
  brAlert('success', 'Kill switch lifted. Agents are back at their approved autonomy.');
  return { ok: true };
}
/** "Drop all agents to Advise": an all-agents kill switch. */
export const dropAllToAdvise = (hours = 24, why = KILL_REASON_PREFILL, user) => setKillSwitch({ scope: 'all', target: '', hours, reason: why }, user);

// suggestions not dismissed (for 90 days)
export const visibleSuggestions = (gov = state.governance) => gov.suggestions.filter((s) => !s.dismissedUntil || s.dismissedUntil < BUSINESS_DATE);

/** Open as draft decision: puts the suggestion into the rule's draft. → { ok, key, versionNo, decisionId } */
export function openSuggestion(id, user, { into } = {}) {
  const s = state.governance.suggestions.find((x) => x.id === id);
  if (!s) return fail('Suggestion not found.');
  if (!canAuthor(who(user))) return fail('This needs Rule author.');
  const prep = prepareChange(s.ruleKey, into ?? defaultChangeTarget(findBrRule(s.ruleKey)), user);
  if (!prep.ok) return prep;
  const target = workingOf(findBrRule(s.ruleKey), versionOf(findBrRule(s.ruleKey), prep.no));
  const taken = target.decisions.map((d) => d.name);
  const decision = { ...clone(s.decision), id: newId('D'), name: uniqueName(s.decision.name, taken), effective: NEXT_EFFECTIVE };
  const res = saveDecision(s.ruleKey, prep.no, decision, { silent: true });
  if (!res.ok) return res;
  set({ governance: { ...state.governance, suggestions: state.governance.suggestions.filter((x) => x.id !== id) } });
  brAlert('success', `${prep.text ? `${prep.text} ` : ''}"${decision.name}" is now a decision in ${changeWhere(findBrRule(s.ruleKey), prep.no)}.`);
  return { ok: true, key: s.ruleKey, versionNo: prep.no, decisionId: res.decision.id };
}
export function dismissSuggestion(id) {
  const until = new Date(`${BUSINESS_DATE}T00:00:00`);
  until.setDate(until.getDate() + 90);
  const iso = `${until.getFullYear()}-${String(until.getMonth() + 1).padStart(2, '0')}-${String(until.getDate()).padStart(2, '0')}`;
  set({ governance: { ...state.governance, suggestions: state.governance.suggestions.map((s) => (s.id === id ? { ...s, dismissedUntil: iso } : s)) } });
  brAlert('success', `Suggestion dismissed until ${brDate(iso)}.`);
  return { ok: true };
}

/* ======================================================================
 * Explain (§8.3)
 * ==================================================================== */

/** By deal reference or result ID (case-insensitive). → result | null */
export function findResult(q) {
  const s = String(q ?? '').trim().toLowerCase();
  if (!s) return null;
  return state.results.find((r) => r.ref.toLowerCase() === s || r.id.toLowerCase() === s) ?? null;
}

/* ---------- table and test changes are written to the rule's activity ---------- */
const logged = (fn, action, detail) => (...args) => {
  const out = fn(...args);
  if (out?.ok) logActivity(args[0], null, action(args, out), detail(args, out));
  return out;
};
export const saveTest = logged(saveTestRaw, (a) => (a[2].id ? 'Test edited' : 'Test added'), (a) => `"${a[2].name}" in v${a[1]}`);
export const removeTest = logged(removeTestRaw, () => 'Test removed', (a) => `v${a[1]}`);
export const runTests = logged(runTestsRaw, () => 'Tests run', (a, o) => `v${a[1]}: ${o.run.passed} of ${o.run.total} pass`);
export const createTable = logged(createTableRaw, () => 'Decision table created', (a) => `"${a[2].name}" in v${a[1]} (${a[2].hitPolicy})`);
export const saveRow = logged(saveRowRaw, (a) => (a[2].id ? 'Table row edited' : 'Table row added'), (a) => `"${a[2].name}" in v${a[1]}`);
export const removeRow = logged(removeRowRaw, () => 'Table row removed', (a) => `v${a[1]}`);
export const setHitPolicy = logged(setHitPolicyRaw, () => 'Hit policy changed', (a) => `${a[2]} in v${a[1]}`);
export const removeTable = logged(removeTableRaw, () => 'Decision table removed', (a) => `v${a[1]}`);

/* ======================================================================
 * use cases (Business Rules › Use cases): ready-made scenarios copied into a draft
 * ==================================================================== */

const slugOf = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
function uniqueRuleSettings(base) {
  let n = 1;
  const nameOf = () => (n === 1 ? base.name : `${base.name} (${n})`);
  const keyOf = () => (n === 1 ? base.key : `${base.key}-${n}`);
  while (findBrRule(keyOf()) || state.rules.some((r) => r.name.trim().toLowerCase() === nameOf().toLowerCase())) n++;
  return { ...base, name: nameOf(), key: keyOf() };
}

/** The rule a use case works on: { rule, isNew, settings } — `rule` is the existing rule, or a preview of the new one. */
export function useCaseTarget(useCaseOrId) {
  const u = typeof useCaseOrId === 'string' ? findUseCase(useCaseOrId) : useCaseOrId;
  if (!u) return null;
  if (u.target.ruleKey) return { rule: findBrRule(u.target.ruleKey), isNew: false, settings: null };
  const settings = u.target.newRule;
  return { rule: { key: settings.key, name: settings.name, owner: settings.owner, outputs: parseOutputs(settings.outputs), domain: settings.domain, module: settings.module, question: settings.question, tier: settings.tier, versions: [] }, isNew: true, settings };
}

/**
 * The New rule form for a use case (name and key made unique): its own new rule, or — when its rule is locked —
 * a new rule shaped like that rule, named after the use case.
 */
export function useCaseRulePrefill(useCaseOrId) {
  const u = typeof useCaseOrId === 'string' ? findUseCase(useCaseOrId) : useCaseOrId;
  if (!u) return newRulePrefill();
  if (u.target.newRule) return uniqueRuleSettings({ ...u.target.newRule });
  const r = findBrRule(u.target.ruleKey);
  return uniqueRuleSettings({
    name: u.title,
    key: `${r.key.split('.')[0]}.${slugOf(u.title)}`,
    domain: r.domain,
    module: r.module,
    question: r.question,
    outputs: outputsText(r.outputs),
    tier: r.tier,
    owner: r.owner,
  });
}

/**
 * "Use this use case": copies its decisions (and table rows / table) into a draft — the rule's open draft, a new one
 * from live, or v1 of a new rule (`asNewRule`, or a use case that creates its own rule; `form` = the New rule form).
 * Nothing is submitted. → { ok, key, no, firstId, tab, added, rows } | { ok:false, error, locked?, field? }
 */
export function applyUseCase(useCaseId, { asNewRule = false, form = null, into } = {}, user) {
  const uc = findUseCase(useCaseId);
  if (!uc) return fail('Use case not found.');
  const u = who(user);
  if (!canAuthor(u)) return fail('This needs Rule author.');
  const makeNew = asNewRule || Boolean(uc.target.newRule);
  let key;
  let created = false;
  if (makeNew) {
    const res = createRule(form ?? useCaseRulePrefill(uc), u);
    if (!res.ok) return res;
    key = res.key;
    created = true;
  } else {
    key = uc.target.ruleKey;
    const rule = findBrRule(key);
    if (!rule) return fail('Rule not found.');
    if (isLocked(rule)) return { ...fail(lockMessageOf(rule)), locked: true };
  }
  const dr = prepareChange(key, created ? 'new' : (into ?? defaultChangeTarget(findBrRule(key))), u);
  if (!dr.ok) return dr;
  const rule = findBrRule(key);
  const no = dr.no;
  const base = workingOf(rule, versionOf(rule, no));

  // decisions: unique names; any that would clash (e.g. a posting with the same conditions) are skipped
  const work = { ...base, decisions: [...base.decisions] };
  const added = [];
  const skipped = [];
  for (const raw of uc.decisions) {
    const d = { ...clone(raw), id: newId('D'), owner: rule.owner, effective: NEXT_EFFECTIVE, enabled: true, useCase: uc.id };
    d.name = uniqueName(d.name, work.decisions.map((x) => x.name));
    if (validateDecision(d, rule, work, state.vocabulary)) {
      skipped.push(d.name);
      continue;
    }
    work.decisions.push(d);
    added.push(d);
  }

  // table: create it from the preset, or add the preset's rows to a table with matching columns
  const t = uc.table;
  let rows = 0;
  let tableSkipped = false;
  let table = clone(base.table);
  if (t) {
    if (!table) {
      table = { name: t.name, hitPolicy: t.hitPolicy, condCols: [...t.condCols], outCols: [...t.outCols], rows: [] };
      table.rows.push({ id: newId('RD'), name: 'Otherwise', cells: Object.fromEntries(t.condCols.map((c) => [c, '-'])), outputs: defaultRowOutputs(rule, t.outCols), isDefault: true });
    }
    const fits = t.condCols.every((c) => table.condCols.includes(c)) && t.outCols.every((c) => table.outCols.includes(c));
    if (!fits) tableSkipped = true;
    else
      for (const r of t.rows) {
        const cells = Object.fromEntries(table.condCols.map((c) => [c, r.cells[c] ?? '-']));
        const sameCells = (x) => !x.isDefault && JSON.stringify(table.condCols.map((c) => x.cells[c] || '-')) === JSON.stringify(table.condCols.map((c) => cells[c]));
        if (table.rows.some(sameCells)) {
          skipped.push(r.name);
          continue;
        }
        const row = { id: newId('R'), name: uniqueName(r.name, table.rows.map((x) => x.name)), cells, outputs: Object.fromEntries(table.outCols.map((c) => [c, r.outputs[c] ?? ''])), isDefault: false, useCase: uc.id };
        const at = table.rows.findIndex((x) => x.isDefault);
        if (at < 0) table.rows.push(row);
        else table.rows.splice(at, 0, row);
        rows++;
      }
  }
  if (!added.length && !rows) {
    const why = tableSkipped ? 'its table doesn’t fit this rule’s decision table' : 'everything in it is already in the rule';
    return fail(`Nothing was added from "${uc.title}": ${why}.`);
  }

  const terms = useCaseTerms(uc);
  updateRule(key, (r) => {
    const sv = versionOf(r, no);
    const v = sv.state === 'Live' && sv.pending ? sv.pending : sv;
    v.decisions.push(...clone(added));
    if (rows || (t && !base.table && !tableSkipped)) v.table = table;
    v.testRun = null;
    v.simulation = null;
    r.terms = [...new Set([...(r.terms ?? []), ...terms])];
  });
  audit(rule, u, 'Use case applied', '', uc.title);
  const parts = [added.length && plural(added.length, 'decision'), rows && plural(rows, 'table row')].filter(Boolean).join(' and ');
  logActivity(key, u, 'Decisions added from use case', `"${uc.title}": ${parts} in v${no}`);
  const lead = created ? `${rule.name} created with v1 as a draft. ` : dr.text ? `${dr.text} ` : '';
  const verb = added.length + rows === 1 ? 'was' : 'were';
  const extra = skipped.length ? ` ${plural(skipped.length, 'item')} already in the rule ${skipped.length === 1 ? 'was' : 'were'} skipped.` : '';
  brAlert('success', `${lead}${parts} from "${uc.title}" ${verb} added to ${changeWhere(findBrRule(key), no)}. Check and change them, then Submit for approval.${extra}`);
  return { ok: true, key, no, firstId: added[0]?.id ?? null, tab: added.length ? null : 'table', added: added.length, rows };
}

// every rule except the worked example starts with one passing test per decision / table row (tests for every rule)
state.rules.forEach(withStarterTests);
