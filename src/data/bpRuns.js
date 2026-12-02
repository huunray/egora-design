import { useSyncExternalStore } from 'react';
import { matchPath } from 'react-router-dom';
import { BP_BASE, findDealField, findStepType, findWorkflowProduct } from '../config/businessProcess.js';
import { CURRENT_USER } from './mockData.js';
import { findBatch } from './batchDeals.js';
import { findBpItem } from './bpLibrary.js';
import { cloneBlocks } from './bpBlocks.js';
import { WORKFLOWS_BASE, findPair, subjectName, subjectPath, workflowFor, workflowName, workflowsSnapshot } from './bpWorkflows.js';

/*
 * Workflow History and the run engine (§13) — a browser simulation.
 * Starting a run copies the workflow's live steps (a run finishes on the version it started on) and walks them:
 *   Participant            creates a task in its queue; the run waits (there is no task screen, so it simply waits)
 *   System, API (now), Transform, Message, AI agent   done at once, one activity line each
 *   API (reply later), Wait   the run waits; a demo button stands in for the event
 *   Decision               evaluates the rule or conditions on the deal and takes the matching path
 *   Parallel, Repeat, Reusable step   their inner steps are added to the run
 *   End                    the run is Completed
 * A failing API or system step leaves the run Waiting with a failure; Retry step or Send to Exceptions queue (both with a reason).
 *
 * A run: { id, ref, workflowId, workflowName, kind, subject, action, version, blocks, customer, item, change, amount, currency,
 *   originator: { name, role }, startedAt, lastAt, status: Running | Waiting | Completed | Stopped,
 *   trace: [{ id, blockId, type, name, state, at, by, detail, queue?, parent?, path?, wait? }],
 *   pending: [{ block, parent, path }], failure: { traceId, step, reason, at } | null,
 *   tasks: [{ id, queue, traceId, step, kind, createdAt, due, status, claimedBy }], activity: [{ id, at, by, text, note? }], terms }
 * trace state: done · waiting · failed · running · exceptions · stopped
 */

export const HISTORY_BASE = `${BP_BASE}/workflow-history`;
export const runPath = (id) => `${HISTORY_BASE}/${id}`;
export const batchedPath = (ref) => `${HISTORY_BASE}/batched/${ref}`;
export const RUN_STATUSES = ['Running', 'Waiting', 'Completed', 'Stopped'];

// Originator roles: a fixed list written for the demo (not read from Administration)
const ROLES = {
  'Pamela Ogochukwu': 'Administrator',
  'Sarah Ojomo': 'Treasury dealer',
  'Chinedu Okafor': 'Treasury dealer',
  'Ngozi Okafor': 'Treasury officer',
  'Femi Adewale': 'Treasury dealer',
  'Grace Williams': 'Head of treasury',
  'John Doe': 'Back office officer',
  'Omotoyosi Iodeyeyiwa': 'Back office authoriser',
  'Tunde Bakare': 'Risk officer',
  'Aisha Bello': 'Internal control',
};
export const roleOf = (name) => ROLES[name] ?? 'Treasury officer';

/* ---------- small helpers ---------- */

let clock = null; // seeding runs at past times
const now = () => clock ?? new Date().toISOString();
const plus = (iso, minutes) => new Date(new Date(iso).getTime() + minutes * 60e3).toISOString();
let seq = 0;
const nid = (p) => `${p}${++seq}`;
const SYSTEM = 'System';
const itemName = (kind, id) => findBpItem(kind, id)?.name ?? id ?? '—';
const queueName = (id) => itemName('queue', id);
const stepLabel = (b) => b.name || findStepType(b.type)?.label;
const TO_NGN = { NGN: 1, USD: 1550, EUR: 1680, GBP: 1960 };
export const fmtAmount = (amount, currency = 'NGN') => (amount == null || amount === '' ? '—' : `${currency} ${Number(amount).toLocaleString('en-US')}`);
const unitMinutes = (unit) => (unit === 'minutes' ? 1 : unit === 'business days' || unit === 'days' ? 60 * 8 : 60);

/* ---------- decisions ---------- */

function testCondition(c, deal) {
  if (!c?.field) return false;
  const type = findDealField(c.field)?.type;
  const v = deal[c.field];
  const num = (x) => Number(String(x).replace(/,/g, ''));
  const list = String(c.value ?? '').split(',').map((s) => s.trim().toLowerCase());
  switch (c.op) {
    case 'is':
      return type === 'Boolean' ? String(Boolean(v)) === String(c.value).toLowerCase() : String(v).toLowerCase() === String(c.value).toLowerCase();
    case 'is not':
      return String(v).toLowerCase() !== String(c.value).toLowerCase();
    case 'is one of':
      return list.includes(String(v).toLowerCase());
    case 'is above':
      return num(v) > num(c.value);
    case 'is at least':
      return num(v) >= num(c.value);
    case 'is below':
      return num(v) < num(c.value);
    case 'is between':
      return type === 'Date' ? v >= c.value && v <= c.value2 : num(v) >= num(c.value) && num(v) <= num(c.value2);
    case 'is after':
      return v > c.value;
    case 'is before':
      return v < c.value;
    default:
      return false;
  }
}

// → { question, answer, why, path }
function decide(block, run) {
  const s = block.settings ?? {};
  const paths = block.paths ?? [];
  const fallback = paths.find((p) => p.id === s.fallback);
  const deal = dealOf(run);
  if (s.using === 'rule') {
    const rule = findBpItem('decisionRule', s.rule);
    const answers = rule?.answers?.length ? rule.answers : ['Yes', 'No'];
    const ngn = (Number(run.amount) || 0) * (TO_NGN[run.currency] ?? 1);
    const idx = answers.length >= 3 ? (ngn < 100e6 ? 0 : ngn < 1e9 ? 1 : 2) : answers.length === 2 ? (ngn <= 500e6 ? 0 : 1) : 0;
    const answer = answers[idx];
    const path = paths.find((p) => p.name.toLowerCase() === answer.toLowerCase()) ?? paths[idx] ?? fallback ?? paths[0];
    return { question: rule?.name ?? 'Decision rule', answer, why: `deal amount ${fmtAmount(run.amount, run.currency)}`, path };
  }
  const hit = paths.find((p) => testCondition(p.condition, deal));
  if (hit) {
    const f = findDealField(hit.condition.field);
    return { question: stepLabel(block), answer: hit.name, why: `${f?.label ?? hit.condition.field} ${hit.condition.op} ${hit.condition.value}`, path: hit };
  }
  return { question: stepLabel(block), answer: (fallback ?? paths[0])?.name ?? '—', why: 'nothing matched', path: fallback ?? paths[0] };
}

const dealOf = (run) => ({ amount: run.amount, currency: run.currency, counterparty: run.customer, product: run.subject, ref: run.ref, ...run.terms });

/* ---------- the engine ---------- */

function log(r, by, text, note) {
  r.activity.push({ id: nid('a'), at: now(), by, text, ...(note ? { note } : {}) });
  r.lastAt = now();
}
function addTrace(r, b, item, state, detail, extra = {}) {
  const t = { id: nid('t'), blockId: b.id, type: b.type, name: stepLabel(b), state, at: now(), by: SYSTEM, detail, parent: item.parent ?? null, path: item.path ?? null, ...extra };
  r.trace.push(t);
  return t;
}
const copyRun = (run) => ({ ...run, trace: run.trace.map((t) => ({ ...t })), pending: [...run.pending], tasks: run.tasks.map((t) => ({ ...t })), activity: [...run.activity] });
const isFirstMachineStep = (r) => !r.trace.some((t) => t.type === 'api' || t.type === 'system');

// Walk on from the next pending step until the run has to wait, fails or finishes
function advance(run) {
  const r = copyRun(run);
  r.status = 'Running';
  while (r.pending.length) {
    const item = r.pending.shift();
    const b = item.block;
    const s = b.settings ?? {};
    const label = stepLabel(b);
    const failNow = (b.type === 'api' || b.type === 'system') && r.failFirst && isFirstMachineStep(r);
    const holdNow = (b.type === 'api' || b.type === 'system') && r.hold;

    if (b.type === 'participant') {
      const due = plus(now(), (Number(s.sla) || 4) * unitMinutes(s.slaUnit));
      const t = addTrace(r, b, item, 'waiting', `${s.taskKind} task in ${queueName(s.queue)}`, { queue: s.queue, wait: 'task' });
      r.tasks.push({ id: nid('k'), queue: s.queue, traceId: t.id, step: label, kind: s.taskKind, createdAt: now(), due, status: 'Open', claimedBy: null, approvals: s.approvals ?? 1 });
      log(r, SYSTEM, `sent “${label}” to ${queueName(s.queue)} as ${s.taskKind === 'Input' ? 'an' : 'a'} ${s.taskKind} task · SLA ${s.sla} ${s.slaUnit}`);
      r.status = 'Waiting';
      return r;
    }

    if (holdNow) {
      delete r.hold;
      r.pending.unshift(item);
      addTrace(r, b, item, 'running', b.type === 'api' ? `Calling ${itemName('api', s.api)}` : `${s.action || label} in progress`);
      log(r, SYSTEM, `started “${label}”`);
      r.status = 'Running';
      return r;
    }

    if (b.type === 'system') {
      if (failNow) return fail(r, b, item, `${s.action || label} was refused: the target system did not respond`);
      addTrace(r, b, item, 'done', s.action || label);
      log(r, SYSTEM, `${(s.action || label).replace(/^./, (c) => c.toLowerCase())} · done`);
      continue;
    }

    if (b.type === 'api') {
      const api = findBpItem('api', s.api);
      const call = `${api?.method ?? 'POST'} ${api?.path ?? '/'}`;
      // the rate service is down in the demo
      if (failNow || (api?.id === 'API-003' && !item.retried)) return fail(r, b, item, `${api?.name ?? 'The API'} did not answer: ${call} · HTTP 503 · ${(Number(s.retries) || 0) + 1} tries`);
      if (s.reply === 'Later') {
        addTrace(r, b, item, 'waiting', `${call} · HTTP 202 · waiting for ${itemName('event', s.event)}`, { wait: 'event', event: s.event });
        log(r, SYSTEM, `called ${api?.name ?? label} (${call}) · HTTP 202 accepted · waiting for ${itemName('event', s.event)}`, `Request: { "reference": "${r.ref}", "amount": ${r.amount} }`);
        r.status = 'Waiting';
        return r;
      }
      addTrace(r, b, item, 'done', `${call} · HTTP 200 · 1 try`);
      log(r, SYSTEM, `called ${api?.name ?? label} (${call}) · HTTP 200 · 1 try`, `Request: { "reference": "${r.ref}", "amount": ${r.amount} } · Response: { "status": "OK" }`);
      continue;
    }

    if (b.type === 'transform') {
      addTrace(r, b, item, 'done', `${itemName('transformationRule', s.rule)}${s.saveAs ? ` → ${s.saveAs}` : ''}`);
      log(r, SYSTEM, `ran ${itemName('transformationRule', s.rule)} on the deal data${s.saveAs ? ` · saved as ${s.saveAs}` : ''}`);
      continue;
    }

    if (b.type === 'message') {
      const evName = s.event ? itemName('event', s.event) : s.eventName || '—';
      const text = s.mode === 'event' ? `raised the event ${evName}` : `sent “${s.template}” by ${(s.channels ?? []).join(' and ') || 'email'} to ${(s.to ?? []).join(', ') || 'the deal parties'}`;
      addTrace(r, b, item, 'done', s.mode === 'event' ? `Event ${evName}` : `${s.template} · ${(s.to ?? []).join(', ')}`);
      log(r, SYSTEM, text);
      continue;
    }

    if (b.type === 'agent') {
      const agent = findBpItem('aiAgent', s.agent);
      addTrace(r, b, item, 'done', `${agent?.name ?? 'AI agent'} (${s.autonomy}) · nothing unusual found`);
      log(r, agent?.name ?? 'AI agent', `checked the deal (${s.autonomy}) · nothing unusual found`);
      continue;
    }

    if (b.type === 'decision') {
      const d = decide(b, r);
      const t = addTrace(r, b, item, 'done', `${d.question}: ${d.answer} → ${d.path?.name ?? '—'}`);
      log(r, SYSTEM, `asked “${d.question}” · answer ${d.answer} because of ${d.why} · took the path ${d.path?.name ?? '—'}`);
      r.pending.unshift(...(d.path?.blocks ?? []).map((block) => ({ block, parent: t.id, path: d.path.name })));
      continue;
    }

    if (b.type === 'parallel') {
      const t = addTrace(r, b, item, 'done', `${b.paths?.length ?? 0} paths at once · ${s.continueWhen}`);
      log(r, SYSTEM, `started ${b.paths?.length ?? 0} paths at once (${(b.paths ?? []).map((p) => p.name).join(', ')})`);
      r.pending.unshift(...(b.paths ?? []).flatMap((p) => p.blocks.map((block) => ({ block, parent: t.id, path: p.name }))));
      continue;
    }

    if (b.type === 'repeat') {
      const t = addTrace(r, b, item, 'done', `${s.list} · 2 items · ${s.run}`);
      log(r, SYSTEM, `repeated “${label}” for 2 ${String(s.list).toLowerCase()}`);
      r.pending.unshift(...[1, 2].flatMap((n) => (b.blocks ?? []).map((block) => ({ block: { ...block, id: `${block.id}-${n}` }, parent: t.id, path: `Item ${n}` }))));
      continue;
    }

    if (b.type === 'reusable') {
      const tpl = findBpItem('template', s.template);
      const t = addTrace(r, b, item, 'done', `${tpl?.name ?? 'Reusable step'} v${tpl?.version ?? 1}`);
      log(r, SYSTEM, `ran the reusable step ${tpl?.name ?? '—'} (version ${tpl?.version ?? 1})`);
      r.pending.unshift(...cloneBlocks(tpl?.blocks ?? []).map((block) => ({ block, parent: t.id, path: tpl?.name ?? 'Reusable step' })));
      continue;
    }

    if (b.type === 'wait') {
      const what = s.for === 'event' ? `waiting for ${/^EVT-/.test(s.event ?? '') ? itemName('event', s.event) : s.event} (up to ${s.timeLimit} ${s.unit})` : s.for === 'date' ? `waiting until the ${String(s.dateField ?? 'value date').toLowerCase()}${Number(s.offset) ? ` ${Number(s.offset) > 0 ? '+' : '−'}${Math.abs(Number(s.offset))} business days` : ''}` : `waiting ${s.length} ${s.lengthUnit}`;
      addTrace(r, b, item, 'waiting', what.replace(/^./, (c) => c.toUpperCase()), { wait: s.for === 'event' ? 'event' : 'time', event: s.event });
      log(r, SYSTEM, what);
      r.status = 'Waiting';
      return r;
    }
  }
  r.status = 'Completed';
  log(r, SYSTEM, 'completed the run');
  return r;
}

function fail(r, b, item, reason) {
  const t = addTrace(r, b, item, 'failed', reason);
  r.pending.unshift({ ...item, retried: true });
  r.failure = { traceId: t.id, step: stepLabel(b), reason, at: now() };
  log(r, SYSTEM, `“${stepLabel(b)}” failed · ${reason}`);
  r.status = 'Waiting';
  return r;
}

/* ---------- store ---------- */

let state = [];
const listeners = new Set();
const set = (next) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const put = (run) => set(snapshot().some((r) => r.id === run.id) ? state.map((r) => (r.id === run.id ? run : r)) : [run, ...state]);

const snapshot = () => (ensureRunsSeeded(), state);
export const useRuns = () => useSyncExternalStore(subscribe, snapshot);
export const runsSnapshot = snapshot;
export const findRun = (id) => snapshot().find((r) => r.id === id) ?? null;
export const runsFor = (workflowId) => snapshot().filter((r) => r.workflowId === workflowId);

let runNo = 1000;
let refNo = 4210;

const isoDay = (iso) => iso.slice(0, 10);
const addDays = (day, n) => {
  const d = new Date(`${day}T00:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

function makeRun(wf, { ref, counterparty, amount, currency = 'NGN', failFirst = false, item, change, by = CURRENT_USER.name }) {
  const def = wf.live;
  const start = now();
  const product = findWorkflowProduct(wf.subjectId);
  const setup = wf.kind === 'setup';
  const year = start.slice(0, 4);
  const day = isoDay(start);
  const n = ++refNo;
  return {
    id: `RUN-${++runNo}`,
    ref: ref?.trim() || (setup ? `CHG${year}/${String(n).padStart(5, '0')}` : `${product?.prefix ?? 'DL'}${year}/${String(n * 37).padStart(7, '0')}`),
    workflowId: wf.id,
    workflowName: workflowName(wf),
    kind: wf.kind,
    subject: wf.subject,
    action: wf.action,
    version: def.version,
    blocks: def.blocks,
    customer: setup ? null : counterparty || 'Dangote Industries',
    item: setup ? item || `${wf.subject} change` : null,
    change: setup ? change || `${wf.action} submitted for approval` : null,
    amount: setup ? null : Number(amount) || 45000000,
    currency: setup ? null : currency,
    originator: { name: by, role: roleOf(by) },
    startedAt: start,
    lastAt: start,
    status: 'Running',
    failFirst,
    trace: [],
    pending: def.blocks.map((block) => ({ block, parent: null, path: null })),
    failure: null,
    tasks: [],
    activity: [{ id: nid('a'), at: start, by, text: `started ${workflowName(wf)} (version ${def.version}) for ${ref?.trim() || 'a new deal'}` }],
    terms: setup
      ? null
      : { tradeDate: day, valueDate: addDays(day, 2), maturityDate: wf.subjectId === 'spot' ? null : addDays(day, 92), rate: wf.subjectId === 'spot' || wf.subjectId === 'outright-forwards' ? '1,548.25' : '18.75%', book: 'HFT 1', confirmed: false, ssi: 'Standard SSI · Zenith Bank Plc', route: 'SWIFT' },
  };
}

/**
 * Start a run of a published workflow (demo). Returns the run id, or null when it has no live version.
 * opts: { ref, counterparty, amount, currency, failFirst } for deals, { item, change } for set-up changes.
 */
export function startRun(workflowId, opts = {}) {
  const wf = workflowFor(workflowId, workflowsSnapshot());
  if (!wf?.live) return null;
  let run = makeRun(wf, opts);
  run = { ...run, activity: run.activity.map((a, i) => (i === 0 ? { ...a, text: `started ${workflowName(wf)} (version ${wf.live.version}) for ${run.ref}` } : a)) };
  run = advance(run);
  put(run);
  return run.id;
}

const me = () => CURRENT_USER.name;
const update = (id, fn) => {
  const run = findRun(id);
  if (!run) return;
  put(fn(copyRun(run)));
};

// The event arrives (demo) / Skip the wait (demo): the waiting step finishes and the run moves on
export function resumeWait(id, how = 'event') {
  update(id, (r) => {
    const t = [...r.trace].reverse().find((x) => x.state === 'waiting' && x.wait !== 'task');
    if (!t) return r;
    t.state = 'done';
    t.detail = how === 'event' ? `${t.detail} · ${itemName('event', t.event)} arrived` : `${t.detail} · wait skipped`;
    log(r, how === 'event' ? SYSTEM : me(), how === 'event' ? `received ${itemName('event', t.event) || 'the event'} for “${t.name}” (demo)` : `skipped the wait at “${t.name}” (demo)`);
    return advance(r);
  });
}

// Retry step: the failed step runs again (and, in the demo, goes through)
export function retryStep(id, reason) {
  update(id, (r) => {
    if (!r.failure) return r;
    const t = r.trace.find((x) => x.id === r.failure.traceId);
    if (t) t.state = 'retried';
    log(r, me(), `retried “${r.failure.step}”`, reason);
    r.failure = null;
    r.failFirst = false;
    return advance(r);
  });
}

// Send to Exceptions queue: someone fixes it there; the run resumes from the failed step
export function sendToExceptions(id, reason) {
  update(id, (r) => {
    if (!r.failure) return r;
    const t = r.trace.find((x) => x.id === r.failure.traceId);
    if (t) {
      t.state = 'exceptions';
      t.queue = 'EXC07';
      t.wait = 'task';
    }
    r.tasks.push({ id: nid('k'), queue: 'EXC07', traceId: t?.id, step: r.failure.step, kind: 'Review', createdAt: now(), due: plus(now(), 240), status: 'Open', claimedBy: null, approvals: 1 });
    log(r, me(), `sent “${r.failure.step}” to ${queueName('EXC07')}`, reason);
    r.failure = null;
    r.status = 'Waiting';
    return r;
  });
}

// Stop the workflow: the run ends and open tasks close. This can't be undone.
export function stopRun(id, reason) {
  update(id, (r) => {
    r.trace.forEach((t) => {
      if (['waiting', 'failed', 'running', 'exceptions'].includes(t.state)) t.state = 'stopped';
    });
    r.tasks.forEach((k) => {
      if (k.status === 'Open') k.status = 'Closed';
    });
    r.pending = [];
    r.failure = null;
    log(r, me(), 'stopped the workflow', reason);
    r.status = 'Stopped';
    return r;
  });
}

/* ---------- reading a run ---------- */

export const currentStep = (run) => [...run.trace].reverse().find((t) => ['waiting', 'failed', 'running', 'exceptions'].includes(t.state)) ?? null;
export const isLate = (run) => run.tasks.some((k) => k.status === 'Open' && k.due < new Date().toISOString());
export function whereNow(run) {
  if (run.status === 'Completed') return 'Completed';
  if (run.status === 'Stopped') return 'Stopped';
  const t = currentStep(run);
  if (!t) return '—';
  if (t.state === 'failed') return `${t.name} failed`;
  if (t.state === 'exceptions') return queueName('EXC07');
  if (t.wait === 'task') return queueName(t.queue);
  if (t.wait === 'event') return `Waiting for ${itemName('event', t.event)}`;
  return t.name;
}
export const runEvent = (run) => `${run.action} v${run.version}`;
export const runSubject = (run) => run.customer ?? run.item ?? '—';
// what a run is waiting for, for the run page's demo buttons: 'event' | 'time' | null
export const waitKind = (run) => {
  const t = currentStep(run);
  return t?.state === 'waiting' && t.wait !== 'task' ? t.wait : null;
};

// Live counts for a queue (part A's Queues list): { waiting, late }
export function queueLoad(queueId, runs = snapshot()) {
  const nowIso = new Date().toISOString();
  const open = runs.filter((r) => r.status !== 'Stopped' && r.status !== 'Completed').flatMap((r) => r.tasks.filter((k) => k.status === 'Open' && k.queue === queueId));
  return { waiting: open.length, late: open.filter((k) => k.due < nowIso).length };
}

/* ---------- breadcrumbs (workflows, workflow history, runs, batches) ---------- */

const HOME = { label: 'Home', to: '/home' };
const BP = { label: 'Business Process', to: BP_BASE };
export function workflowCrumbs(pathname) {
  const at = (p) => matchPath(p, pathname);
  const WF = { label: 'Workflows', to: WORKFLOWS_BASE };
  const WH = { label: 'Workflow History', to: HISTORY_BASE };
  if (at(`${WORKFLOWS_BASE}/new`)) return [HOME, BP, WF, { label: 'New' }];
  const product = at(`${WORKFLOWS_BASE}/products/:sid`) ?? at(`${WORKFLOWS_BASE}/records/:sid`);
  if (product) return [HOME, BP, WF, { label: subjectName(pathname.includes('/records/') ? 'setup' : 'product', product.params.sid) }];
  const subjectCrumb = (p) => ({ label: p.subject, to: subjectPath(p.kind, p.subjectId) });
  const design = at(`${WORKFLOWS_BASE}/:id/design`);
  if (design) {
    const p = findPair(design.params.id);
    return p ? [HOME, BP, WF, subjectCrumb(p), { label: p.action }] : [HOME, BP, WF, { label: 'Not found' }];
  }
  const view = at(`${WORKFLOWS_BASE}/:id`);
  if (view) {
    const p = findPair(view.params.id);
    return p ? [HOME, BP, WF, subjectCrumb(p), { label: p.action, to: `${WORKFLOWS_BASE}/${view.params.id}/design` }, { label: 'History' }] : [HOME, BP, WF, { label: 'Not found' }];
  }
  const batched = at(`${HISTORY_BASE}/batched/:ref`);
  if (batched) return [HOME, BP, WH, { label: 'Batched Deal', to: `${HISTORY_BASE}?mode=batch` }, { label: findBatch(batched.params.ref)?.ref ?? batched.params.ref }];
  const run = at(`${HISTORY_BASE}/:id`);
  if (run) return [HOME, BP, WH, { label: findRun(run.params.id)?.ref ?? 'Not found' }];
  return null;
}

/* ---------- seeded runs ---------- */

// complete the task a run is waiting on (seeding only: there is no task screen)
function completeTask(run, by, outcome = 'Approved') {
  const r = copyRun(run);
  const t = [...r.trace].reverse().find((x) => x.state === 'waiting' && x.wait === 'task');
  if (!t) return r;
  const task = r.tasks.find((k) => k.traceId === t.id);
  if (task) {
    task.status = 'Closed';
    task.claimedBy = by;
  }
  t.state = 'done';
  t.by = by;
  t.at = now();
  t.detail = `${t.detail} · ${outcome} by ${by}`;
  log(r, by, `claimed and ${outcome.toLowerCase()} “${t.name}” in ${queueName(t.queue)}`);
  return advance(r);
}

function seedRuns() {
  const out = [];
  // [workflow, start time, opts, script: [[minutes later, action, who?]]]
  const S = (wfId, start, opts, script = []) => {
    const wf = workflowFor(wfId, workflowsSnapshot());
    if (!wf?.live) return;
    clock = new Date(start).toISOString();
    let run = advance(makeRun(wf, opts));
    run.activity[0].text = `started ${workflowName(wf)} (version ${wf.live.version}) for ${run.ref}`;
    for (const [mins, action, who, reason] of script) {
      clock = plus(clock, mins);
      if (action === 'task') run = completeTask(run, who);
      if (action === 'event') {
        const t = [...run.trace].reverse().find((x) => x.state === 'waiting' && x.wait !== 'task');
        if (t) {
          run = copyRun(run);
          const tt = run.trace.find((x) => x.id === t.id);
          tt.state = 'done';
          tt.detail = `${tt.detail} · ${itemName('event', tt.event)} arrived`;
          log(run, SYSTEM, `received ${itemName('event', tt.event)} for “${tt.name}”`);
          run = advance(run);
        }
      }
      if (action === 'hold') run = { ...run, hold: true };
      if (action === 'stop') {
        run = copyRun(run);
        run.trace.forEach((t) => t.state === 'waiting' && (t.state = 'stopped'));
        run.tasks.forEach((k) => (k.status = 'Closed'));
        run.pending = [];
        log(run, who, 'stopped the workflow', reason);
        run.status = 'Stopped';
      }
    }
    out.push(run);
  };

  S('spot-create', '2026-11-03T09:12:00', { counterparty: 'Dangote Industries', amount: 45000000, currency: 'NGN', by: 'Sarah Ojomo' }, [[40, 'task', 'Sarah Ojomo'], [55, 'task', 'John Doe'], [70, 'task', 'Omotoyosi Iodeyeyiwa']]);
  S('spot-create', '2026-11-10T10:05:00', { counterparty: 'MTN Nigeria Communications', amount: 250000000, by: 'Chinedu Okafor' }, [[25, 'task', 'Chinedu Okafor'], [60, 'task', 'John Doe'], [45, 'task', 'Omotoyosi Iodeyeyiwa']]);
  S('spot-create', '2026-11-11T14:20:00', { counterparty: 'Zenith Bank Plc', amount: 1200000000, by: 'Femi Adewale' }, [[20, 'task', 'Femi Adewale'], [35, 'task', 'John Doe']]);
  S('spot-create', '2026-11-12T08:40:00', { counterparty: 'Access Bank Plc', amount: 18500000, currency: 'USD', by: 'Sarah Ojomo' }, [[15, 'task', 'Sarah Ojomo']]);
  S('spot-amend', '2026-11-12T09:02:00', { counterparty: 'Nestlé Nigeria Plc', amount: 72000000, by: 'Chinedu Okafor' }, [[10, 'task', 'Chinedu Okafor'], [5, 'hold'], [12, 'task', 'Omotoyosi Iodeyeyiwa']]);
  S('bonds-create', '2026-11-11T11:30:00', { counterparty: 'Stanbic IBTC Asset Management', amount: 500000000, by: 'Ngozi Okafor' });
  S('outright-forwards-create', '2026-11-09T13:15:00', { counterparty: 'Flour Mills of Nigeria', amount: 2500000, currency: 'USD', by: 'Femi Adewale' }, [[20, 'task', 'Femi Adewale'], [50, 'task', 'John Doe'], [30, 'task', 'Omotoyosi Iodeyeyiwa']]);
  S('outright-forwards-create', '2026-11-12T07:55:00', { counterparty: 'Lafarge Africa Plc', amount: 1800000, currency: 'USD', by: 'Sarah Ojomo' });
  S('deposit-create', '2026-11-04T10:00:00', { counterparty: 'First Bank of Nigeria', amount: 3000000000, by: 'Ngozi Okafor' }, [[30, 'task', 'Ngozi Okafor'], [45, 'task', 'Omotoyosi Iodeyeyiwa']]);
  S('repo-create', '2026-11-05T15:10:00', { counterparty: 'Central Bank of Nigeria', amount: 5000000000, by: 'Chinedu Okafor' }, [[20, 'task', 'Chinedu Okafor'], [65, 'task', 'Omotoyosi Iodeyeyiwa']]);
  S('spot-settle', '2026-11-12T08:15:00', { counterparty: 'Dangote Industries', amount: 45000000, by: 'John Doe' }, [[30, 'task', 'Aisha Bello']]);
  S('spot-cancel', '2026-11-06T12:00:00', { counterparty: 'Guaranty Trust Bank', amount: 95000000, by: 'Femi Adewale' }, [[25, 'task', 'Femi Adewale'], [90, 'stop', 'Grace Williams', 'The counterparty withdrew the request before it was approved.']]);
  S('fra-create', '2026-11-07T09:45:00', { counterparty: 'Ecobank Nigeria', amount: 1500000000, by: 'Sarah Ojomo' }, [[30, 'task', 'Sarah Ojomo'], [40, 'task', 'Omotoyosi Iodeyeyiwa']]);
  S('eod-processor-upload-new-version', '2026-11-11T16:30:00', { item: 'Daily interest accrual processor v4', change: 'Upload new version 4 (rounding fix for 365-day bases)', by: 'Pamela Ogochukwu' }, [[45, 'task', 'Tunde Bakare']]);
  clock = null;
  return out.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

// Runs are seeded on first use (so the library items they read are ready by then)
let seeded = false;
export function ensureRunsSeeded() {
  if (seeded) return;
  seeded = true;
  state = seedRuns();
}
