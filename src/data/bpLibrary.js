import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from './mockData.js';
import { recordChange } from './auditTrail.js';
import { BP_BASE } from '../config/businessProcess.js';
import { BP_SEEDS, dealField } from './bpLibrarySeeds.js';
import { workflowsUsing } from './bpWorkflows.js';
import { countSteps, usesItem } from './bpBlocks.js';

export { countSteps };

/*
 * Business Process library items (queues, decision rules, transformation rules, APIs, events, connections,
 * checklist items, AI skills, AI agents, templates) and the one set of rules they all follow (spec §3):
 *
 *   Draft ──Submit──► Pending approval ──Approve──► Active ──Deactivate (approved)──► Deactivated
 *     ▲                    │                          │                                  │
 *     └────── Reject ──────┘                          └──── Reactivate (approved) ◄──────┘
 *
 * - Maker–checker: the person who submitted a change can't approve it. Reject needs a reason.
 * - Editing an Active item makes a draft of the next version; the active version keeps running (status stays
 *   Active with `pending`) until approved. The previous version is kept (`previous`).
 * - Approving a change can set a future go-live date (`scheduled`); the previous version runs until then.
 * - Every item keeps `history` [{ version, at, by, action, summary }], shown only in the Activity side panel.
 * - Approved changes are written to Administration › Audits ("Business Process Queue" …).
 *
 * Item shape: { id, name, status, version, pending, draft, rejection, scheduled, previous, history,
 *               createdBy, createdAt, updatedBy, updatedAt, ...the kind's own fields }
 *   pending   { type: 'create' | 'edit' | 'deactivate' | 'reactivate', by, at, values?, changes? }
 *   draft     { values, version, by, at }            a saved, unsubmitted draft of the next version
 *   rejection { type, by, at, reason }               the last change that was turned down
 *   scheduled { values, changes, version, goLive, by, at }   approved, waiting for its go-live date
 * Kind extras: queue { code, type, sla (number), slaUnit ('hours' | 'business days'), roles … } ·
 *   decisionRule { answers: string[] … } · template { type ('Starting point' | 'Reusable step'), blocks … }.
 */

export const BP_KINDS = ['queue', 'decisionRule', 'transformationRule', 'api', 'event', 'connection', 'checklistItem', 'aiSkill', 'aiAgent', 'template'];

export const BP_KIND_INFO = {
  queue: { label: 'Queue', thing: 'queue', prefix: 'Q', audit: 'Business Process Queue' },
  decisionRule: { label: 'Decision rule', thing: 'decision rule', prefix: 'DR', audit: 'Business Process Decision Rule' },
  transformationRule: { label: 'Transformation rule', thing: 'transformation rule', prefix: 'TR', audit: 'Business Process Transformation Rule' },
  api: { label: 'API', thing: 'API', prefix: 'API', audit: 'Business Process API' },
  event: { label: 'Event', thing: 'event', prefix: 'EVT', audit: 'Business Process Event' },
  connection: { label: 'Connection', thing: 'connection', prefix: 'CON', audit: 'Business Process Connection' },
  checklistItem: { label: 'Checklist item', thing: 'checklist item', prefix: 'CHK', audit: 'Business Process Checklist Item' },
  aiSkill: { label: 'AI skill', thing: 'AI skill', prefix: 'SKL', audit: 'Business Process AI Skill' },
  aiAgent: { label: 'AI agent', thing: 'AI agent', prefix: 'AGT', audit: 'Business Process AI Agent' },
  template: { label: 'Template', thing: 'template', prefix: 'TPL', audit: 'Business Process Template' },
};

const KIND_PATH = {
  queue: 'queues',
  decisionRule: 'decision-rules',
  transformationRule: 'transformation-rules',
  api: 'integrations/apis',
  event: 'integrations/events',
  connection: 'integrations/connections',
  checklistItem: 'checklist-items',
  aiSkill: 'ai-skills/skills',
  aiAgent: 'ai-skills/agents',
  template: 'templates/items',
};
export const bpKindBase = (kind) => `${BP_BASE}/${KIND_PATH[kind]}`;
export const bpItemPath = (kind, id) => `${bpKindBase(kind)}/${encodeURIComponent(id)}`;
// the list page (with its tab) an item lives on
export const bpListPath = (kind, item) =>
  ({
    api: `${BP_BASE}/integrations?tab=apis`,
    event: `${BP_BASE}/integrations?tab=events`,
    connection: `${BP_BASE}/integrations?tab=connections`,
    aiSkill: `${BP_BASE}/ai-skills?tab=skills`,
    aiAgent: `${BP_BASE}/ai-skills?tab=agents`,
    template: `${BP_BASE}/templates?tab=${item?.type === 'Reusable step' ? 'reusable' : 'starting'}`,
  })[kind] ?? bpKindBase(kind);

/* ---------- the fields compared when describing a change (old → new, audit rows) ---------- */

export const BP_FIELDS = {
  queue: { name: 'Queue name', code: 'Code', type: 'Queue type', purpose: 'Purpose', roles: 'Roles', branches: 'Branches', handOut: 'How work is handed out', limitTasks: 'Limit tasks per person', tasksPerPerson: 'Tasks per person', sla: 'Default SLA', slaUnit: 'SLA unit', workingHours: 'Working hours', calendar: 'Holiday calendar', remindAfter: 'Remind after (hours)', escalateTo: 'Escalate to', supervisors: 'Supervisors', currencyMode: 'Currencies', currencies: 'Currency list', amountMode: 'Amount in USD equivalent', amountLimit: 'Amount limit', claimVisibility: 'Who sees a claimed task', takeOver: 'Who can take it over', takeOverHours: 'Take over after (hours)', autoRelease: 'Auto-release', autoReleaseHours: 'Release after (hours)' },
  decisionRule: { name: 'Name', service: 'Service', question: 'What it decides', appliesTo: 'Applies to', answerKind: 'Answer kind', answerName: 'Answer name', answers: 'Answers', matchPolicy: 'Match policy', inputs: 'Inputs', rows: 'Rows' },
  transformationRule: { name: 'Name', mode: 'Mode', description: 'Description', fromKind: 'From', source: 'Source', toKind: 'To', target: 'Target', mappings: 'Mappings', template: 'Template' },
  api: { name: 'Name', owner: 'Owner team', description: 'Description', connection: 'Connection', route: 'Route', method: 'Method', path: 'Endpoint path', inputs: 'Inputs', outputs: 'Outputs', reply: 'Reply', event: 'Event to wait for', timeLimit: 'Time limit', timeUnit: 'Time limit unit', failures: 'Failures that count', timeout: 'Timeout (seconds)', retries: 'Retries' },
  event: { name: 'Name', source: 'Comes from', matchedBy: 'Matched by', description: 'Description', fields: 'Fields' },
  connection: { name: 'Name', auth: 'Authentication', baseUrl: 'Base URL', description: 'Description' },
  checklistItem: { name: 'Item text', method: 'How it’s checked', evidence: 'Can attach evidence', rule: 'Decision rule', passValue: 'Passes when the answer is', api: 'API', passWhen: 'Passes when', appliesTo: 'Applies to', onFail: 'If it fails', overrideRoles: 'Roles who may override' },
  aiSkill: { name: 'Name', agent: 'Agent', owner: 'Owner', appliesTo: 'Applies to', instructions: 'Instructions', checksAgainst: 'Checks against', tests: 'Tests' },
  aiAgent: {},
  template: { name: 'Name', code: 'Code', type: 'Type', appliesTo: 'Applies to', description: 'Description', blocks: 'Steps' },
};

const REF_FIELDS = { escalateTo: 'queue', connection: 'connection', event: 'event', rule: 'decisionRule', api: 'api', agent: 'aiAgent' };
const COUNTED = { rows: 'row', mappings: 'mapping', inputs: 'input', outputs: 'output', fields: 'field', tests: 'test', blocks: 'step' };
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// human text for one field value
export function bpShow(kind, key, value) {
  if (value === '' || value == null) return '—';
  if (kind === 'decisionRule' && key === 'inputs') return value.map((k) => dealField(k)?.label ?? k).join(', ') || '—';
  if (COUNTED[key] && Array.isArray(value)) return plural(key === 'blocks' ? countSteps(value) : value.length, COUNTED[key]);
  if (REF_FIELDS[key]) return findBpItem(REF_FIELDS[key], value)?.name ?? value;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ') || '—';
  return String(value);
}

export function bpDiff(kind, before, after) {
  const fields = BP_FIELDS[kind];
  return Object.keys(fields)
    .filter((k) => k in after && JSON.stringify(before[k] ?? '') !== JSON.stringify(after[k] ?? ''))
    .map((k) => ({ field: fields[k], from: bpShow(kind, k, before[k]), to: bpShow(kind, k, after[k]) }));
}

const pick = (kind, item) => Object.fromEntries(Object.keys(BP_FIELDS[kind]).filter((k) => k in item).map((k) => [k, item[k]]));
// the values an edit form starts from: the saved draft if there is one, else the live item
export const bpEditValues = (kind, item) => ({ ...pick(kind, item), ...(item.draft?.values ?? {}) });

/* ---------- the store ---------- */

let state = Object.fromEntries(BP_KINDS.map((k) => [k, BP_SEEDS[k] ?? []]));
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
const nowIso = () => new Date().toISOString();
const today = () => nowIso().slice(0, 10);
const me = () => CURRENT_USER.name;

export const ME_USER = CURRENT_USER.name;

function setKind(kind, list) {
  state = { ...state, [kind]: list };
  emit();
}
function patch(kind, id, fn) {
  setKind(
    kind,
    state[kind].map((r) => (r.id === id ? fn(r) : r))
  );
}
const entry = (r, action, summary, version = r.version, by = me()) => ({ version, at: nowIso(), by, action, summary });

// go-live dates: approved changes whose date has come are swapped in (checked whenever the store is read)
function applyDue() {
  let changed = false;
  const next = {};
  for (const kind of BP_KINDS) {
    next[kind] = state[kind].map((r) => {
      if (!r.scheduled || r.scheduled.goLive > today()) return r;
      changed = true;
      return goLive(kind, r, r.scheduled, r.scheduled.by);
    });
  }
  if (changed) state = next;
}

function goLive(kind, r, change, by) {
  return {
    ...r,
    ...change.values,
    previous: { version: r.version, values: pick(kind, r) },
    version: change.version,
    scheduled: null,
    updatedAt: nowIso(),
    updatedBy: by,
    history: [entry(r, 'New version', `Version ${change.version} is live`, change.version, by), ...r.history],
  };
}

export const bpItems = (kind) => {
  applyDue();
  return state[kind] ?? [];
};
export const findBpItem = (kind, id) => bpItems(kind).find((r) => r.id === id || r.code === id);
export function useBpItems(kind) {
  return useSyncExternalStore(subscribe, () => {
    applyDue();
    return state[kind] ?? [];
  });
}
export const useBpItem = (kind, id) => useBpItems(kind).find((r) => r.id === id);
// usable in a workflow: Active (a pending change keeps the live version running)
export const isBpUsable = (r) => r?.status === 'Active';
export const activeBpItems = (kind) => bpItems(kind).filter(isBpUsable);

function nextId(kind, values) {
  if (kind === 'queue' && values.code) return values.code;
  const { prefix } = BP_KIND_INFO[kind];
  const n = Math.max(0, ...state[kind].map((r) => Number(String(r.id).match(/(\d+)$/)?.[1]) || 0)) + 1;
  return kind === 'queue' ? `Q${String(n).padStart(3, '0')}` : `${prefix}-${String(n).padStart(3, '0')}`;
}

const ITEM_DEFAULTS = { version: 1, pending: null, draft: null, rejection: null, scheduled: null, previous: null };

/** A new item: `submit` false saves it as a Draft, true sends it for approval. Returns the item. */
export function createBpItem(kind, values, { submit }) {
  const at = nowIso();
  const item = {
    ...values,
    ...ITEM_DEFAULTS,
    ...(kind === 'decisionRule' ? { answers: answersOf(values) } : {}),
    id: nextId(kind, values),
    status: submit ? 'Pending approval' : 'Draft',
    pending: submit ? { type: 'create', by: me(), at } : null,
    createdBy: me(),
    createdAt: at,
    updatedBy: me(),
    updatedAt: at,
    history: [
      ...(submit ? [{ version: 1, at, by: me(), action: 'Submitted', summary: 'Sent for approval' }] : []),
      { version: 1, at, by: me(), action: 'Created draft', summary: 'First draft' },
    ],
  };
  setKind(kind, [item, ...state[kind]]);
  return item;
}

const answersOf = (v) => (v.answerKind === 'Yes / no' ? ['Yes', 'No'] : (v.answers ?? []).filter(Boolean));

/**
 * Saves an edit made in place. A Draft (or rejected new item) is changed directly; an Active item keeps a
 * draft of the next version (`submit` false) or sends the change for approval (`submit` true).
 */
export function saveBpEdit(kind, id, rawValues, { submit }) {
  const values = kind === 'decisionRule' ? { ...rawValues, answers: answersOf(rawValues) } : rawValues;
  patch(kind, id, (r) => {
    const at = nowIso();
    const base = { ...r, rejection: null, updatedAt: at, updatedBy: me() };
    if (r.status === 'Draft') {
      const next = { ...base, ...values };
      return submit
        ? { ...next, status: 'Pending approval', pending: { type: 'create', by: me(), at }, history: [entry(r, 'Submitted', 'Sent for approval'), ...r.history] }
        : { ...next, history: [entry(r, 'Saved draft', summarize(bpDiff(kind, r, values))), ...r.history] };
    }
    const version = r.version + 1;
    const changes = bpDiff(kind, r, values);
    if (!submit) return { ...base, draft: { values, version, by: me(), at }, history: [entry(r, 'Saved draft', `Draft of version ${version}: ${summarize(changes)}`, version), ...r.history] };
    return { ...base, draft: null, pending: { type: 'edit', by: me(), at, values, changes, version }, history: [entry(r, 'Submitted', `Version ${version} sent for approval: ${summarize(changes)}`, version), ...r.history] };
  });
  return findBpItem(kind, id);
}

const summarize = (changes) => (changes.length ? changes.map((c) => c.field).join(', ') + ' changed' : 'No changes');

export function discardBpDraft(kind, id) {
  patch(kind, id, (r) => ({ ...r, draft: null, history: [entry(r, 'Discarded draft', `Draft of version ${r.draft?.version ?? r.version + 1} discarded`), ...r.history] }));
}

/* ---------- guards (spec §3.6) ---------- */

/** Where an item is used: workflows (part B's registry) and other library items. [{ id, name, to, kind, published }] */
export function bpUsage(kind, id) {
  const wf = (workflowsUsing?.(kind, id) ?? []).map((w) => ({ ...w, kind: 'Workflow' }));
  const items = [];
  const add = (k, r) => items.push({ id: r.id, name: r.name, to: bpItemPath(k, r.id), kind: BP_KIND_INFO[k].label, published: false });
  const refs = { connection: [['api', 'connection']], event: [['api', 'event']], decisionRule: [['checklistItem', 'rule']], api: [['checklistItem', 'api']], aiAgent: [['aiSkill', 'agent']], queue: [['queue', 'escalateTo']] }[kind] ?? [];
  for (const [k, field] of refs) state[k].filter((r) => r[field] === id && r.id !== id).forEach((r) => add(k, r));
  if (kind === 'api') state.transformationRule.filter((r) => r.toKind === 'API request' && r.target === id).forEach((r) => add('transformationRule', r));
  // templates whose steps mention the item
  state.template.filter((t) => t.id !== id && usesItem(t.blocks ?? [], kind, id)).forEach((t) => add('template', t));
  return [...wf, ...items];
}

const thingOf = (kind) => BP_KIND_INFO[kind].thing;

// why an action can't be taken right now (null when it can)
export function bpBlocked(kind, item, action) {
  if (!item) return 'Not found';
  if (kind === 'aiAgent') return 'AI agents are provided with the product and can’t be changed';
  const waiting = item.pending ? 'A change is waiting for approval' : null;
  if (action === 'edit') return waiting ?? (item.status === 'Deactivated' ? 'Reactivate it before editing' : null);
  if (action === 'deactivate') {
    if (waiting) return waiting;
    if (item.status === 'Draft') return 'A draft can’t be deactivated. Delete it instead';
    if (item.status !== 'Active') return null;
    const live = bpUsage(kind, item.id).filter((u) => u.published);
    const names = live.length > 2 ? `${live[0].name}, ${live[1].name} and ${live.length - 2} more` : live.map((u) => u.name).join(', ');
    return live.length ? `${item.name} is used by a published workflow (${names}) and can’t be deactivated` : null;
  }
  if (action === 'delete') {
    if (waiting) return waiting;
    const used = bpUsage(kind, item.id);
    return used.length ? `${item.name} is in use (${plural(used.length, 'place')}) and can’t be deleted` : null;
  }
  return null;
}

export function deactivateBpItem(kind, id) {
  patch(kind, id, (r) => ({ ...r, rejection: null, pending: { type: 'deactivate', by: me(), at: nowIso() }, history: [entry(r, 'Submitted', 'Deactivation sent for approval'), ...r.history] }));
}
export function reactivateBpItem(kind, id) {
  patch(kind, id, (r) => ({ ...r, rejection: null, pending: { type: 'reactivate', by: me(), at: nowIso() }, history: [entry(r, 'Submitted', 'Reactivation sent for approval'), ...r.history] }));
}
export function deleteBpItem(kind, id) {
  setKind(
    kind,
    state[kind].filter((r) => r.id !== id)
  );
}

/* ---------- approval ---------- */

export const isOwnChange = (item) => item?.pending?.by === me();

/**
 * A second person approves the waiting change. For a change to a live item `goLive` may be a future
 * yyyy-mm-dd: the previous version keeps running until then. `comment` is optional.
 */
export function approveBpItem(kind, id, { goLive: date, comment } = {}) {
  const r = findBpItem(kind, id);
  if (!r?.pending || isOwnChange(r)) return;
  const { pending } = r;
  const at = nowIso();
  const by = me();
  const note = comment?.trim() ? ` · “${comment.trim()}”` : '';
  const audit = (created, changes) => recordChange({ objectType: BP_KIND_INFO[kind].audit, objectId: r.id, name: r.name, user: pending.by, created, changes });

  let next;
  if (pending.type === 'create') {
    audit(true, []);
    next = { ...r, status: 'Active', pending: null, updatedAt: at, updatedBy: by, history: [{ version: r.version, at, by, action: 'Approved', summary: `Version ${r.version} is live${note}` }, ...r.history] };
  } else if (pending.type === 'edit') {
    audit(false, pending.changes ?? bpDiff(kind, r, pending.values));
    const version = pending.version ?? r.version + 1;
    const values = kind === 'decisionRule' ? { ...pending.values, answers: answersOf(pending.values) } : pending.values;
    if (date && date > today()) {
      next = { ...r, pending: null, scheduled: { values, changes: pending.changes, version, goLive: date, by, at }, updatedAt: at, updatedBy: by, history: [{ version, at, by, action: 'Approved', summary: `Version ${version} goes live on ${date.split('-').reverse().join('/')}${note}` }, ...r.history] };
    } else {
      const approved = { ...r, pending: null, history: [{ version, at, by, action: 'Approved', summary: `Version ${version} approved${note}` }, ...r.history] };
      next = goLive(kind, approved, { values, version }, by);
    }
  } else {
    const off = pending.type === 'deactivate';
    audit(false, [{ field: 'Status', from: r.status, to: off ? 'Deactivated' : 'Active' }]);
    next = { ...r, status: off ? 'Deactivated' : 'Active', pending: null, updatedAt: at, updatedBy: by, history: [{ version: r.version, at, by, action: off ? 'Deactivated' : 'Reactivated', summary: `${off ? 'Deactivation' : 'Reactivation'} approved${note}` }, ...r.history] };
  }
  patch(kind, id, () => next);
}

/** Reject needs a reason. A new item returns to Draft; a rejected change keeps its text as a draft of the next version. */
export function rejectBpItem(kind, id, reason) {
  patch(kind, id, (r) => {
    const { pending } = r;
    if (!pending) return r;
    const at = nowIso();
    const rejection = { type: pending.type, by: me(), at, reason };
    const hist = { version: pending.version ?? r.version, at, by: me(), action: 'Rejected', summary: reason };
    const base = { ...r, pending: null, rejection, updatedAt: at, history: [hist, ...r.history] };
    if (pending.type === 'create') return { ...base, status: 'Draft' };
    if (pending.type === 'edit') return { ...base, draft: { values: pending.values, version: pending.version ?? r.version + 1, by: pending.by, at } };
    return base;
  });
}

/* ---------- tests (simulated) ---------- */

/** Runs a simulated call of an API. It fails when the connection isn't active; the rate service (API-003) is "down" for the demo. */
export function runApiTest(id) {
  const api = findBpItem('api', id);
  if (!api) return null;
  const conn = findBpItem('connection', api.connection);
  const at = nowIso();
  let result;
  if (!conn || conn.status !== 'Active') result = { result: 'Failed', code: 0, ms: 0, at, response: `Connection ${conn?.name ?? api.connection ?? ''} is not active` };
  else if (api.id === 'API-003') result = { result: 'Failed', code: 503, ms: 5000, at, response: '{ "error": "Service unavailable" }' };
  else {
    const ms = 120 + Math.round(Math.random() * 200);
    const body = Object.fromEntries((api.outputs ?? []).map((o, i) => [o.field || `field${i + 1}`, o.field?.toLowerCase().includes('status') ? 'OK' : `${(o.field || 'value').toUpperCase()}-${1000 + i}`]));
    result = { result: 'Passed', code: api.method === 'POST' ? (api.reply === 'Later' ? 202 : 201) : 200, ms, at, response: JSON.stringify(body) };
  }
  patch('api', id, (r) => ({ ...r, lastTest: result, history: [entry(r, 'Tested', `${result.result} · ${result.code ? `HTTP ${result.code}` : 'no connection'} in ${result.ms} ms`), ...r.history] }));
  return result;
}

// a skill test passes when the instructions are at least 40 characters and the test has a sample and an expected result
export const skillTestPasses = (instructions, t) => (instructions ?? '').trim().length >= 40 && !!t.sample?.trim() && !!t.expected?.trim();
export const skillTestsKey = (instructions, tests) => JSON.stringify([instructions ?? '', (tests ?? []).map((t) => [t.sample, t.expected])]);

/** Runs every test of a saved skill and writes the outcome to its history. */
export function runSkillTests(id) {
  const s = findBpItem('aiSkill', id);
  if (!s) return null;
  const results = (s.tests ?? []).map((t) => ({ ...t, result: skillTestPasses(s.instructions, t) ? 'Passed' : 'Failed' }));
  const failed = results.filter((t) => t.result === 'Failed').length;
  const total = results.length;
  const summary = failed ? `${failed} of ${total} tests failed` : `All ${total} test${total === 1 ? '' : 's'} passed`;
  patch('aiSkill', id, (r) => ({ ...r, tests: results, lastRun: { passed: total - failed, total, at: nowIso() }, history: [entry(r, 'Tested', summary), ...r.history] }));
  return summary;
}

/** Counts a Starting point template being used to create a workflow (the Templates list's "Used" column). */
export function noteTemplateUsed(id) {
  patch('template', id, (r) => ({ ...r, usedCount: (r.usedCount ?? 0) + 1 }));
}

/** Saves a workflow's steps as a draft template (Workflows list › Save as template). Returns the new template. */
export function saveAsTemplate({ name, type, appliesTo = [], blocks = [], description = '', code = '' }) {
  return createBpItem('template', { name, code, type, appliesTo, description, blocks, usedCount: 0 }, { submit: false });
}

/** Fills in a seeded template's steps once the block format exists (used by the workflow seeds). */
export function setTemplateBlocks(id, blocks) {
  patch('template', id, (r) => ({ ...r, blocks }));
}

/* ---------- breadcrumbs ---------- */

// re-renders when any library item changes
export const useBpLibraryVersion = () => useSyncExternalStore(subscribe, () => state);

const SECTION_OF = {
  queue: ['Queues', 'queues'],
  decisionRule: ['Decision Rules', 'decision-rules'],
  transformationRule: ['Transformation Rules', 'transformation-rules'],
  api: ['Integrations', 'integrations?tab=apis'],
  event: ['Integrations', 'integrations?tab=events'],
  connection: ['Integrations', 'integrations?tab=connections'],
  checklistItem: ['Checklist Items', 'checklist-items'],
  aiSkill: ['AI Skills', 'ai-skills?tab=skills'],
  aiAgent: ['AI Skills', 'ai-skills?tab=agents'],
  template: ['Templates', 'templates'],
};

/** Home › Business Process › Queues › Treasury input queue (… › New queue) for a library item's page, else null. */
export function bpLibraryCrumbs(pathname) {
  for (const kind of BP_KINDS) {
    const base = bpKindBase(kind);
    if (!pathname.startsWith(`${base}/`)) continue;
    const id = decodeURIComponent(pathname.slice(base.length + 1).split('/')[0]);
    if (!id) return null;
    const [label, seg] = SECTION_OF[kind];
    const item = id === 'new' ? null : findBpItem(kind, id);
    const to = kind === 'template' && item ? bpListPath(kind, item) : `${BP_BASE}/${seg}`;
    return [{ label: 'Home', to: '/home' }, { label: 'Business Process' }, { label, to }, { label: id === 'new' ? `New ${thingOf(kind)}` : (item?.name ?? 'Not found') }];
  }
  return null;
}
