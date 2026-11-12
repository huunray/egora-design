import { findStepType } from '../config/businessProcess.js';

/*
 * Block tree of a workflow (and of a Template's steps). Shared by the designer, the workflow store, the run engine
 * and part A's Template form.
 *
 * A block: { id, type, name, label, settings: {…}, rules: { late, fail, event }, paths?, blocks? }
 *   type      one of STEP_TYPES (participant · system · api · transform · decision · parallel · wait · repeat ·
 *             reusable · message · agent)
 *   paths     Decision and Parallel only: [{ id, name, blocks: [...], condition?: { field, op, value } }]
 *   blocks    Repeat for each only: the inner steps
 * Library references (ids from data/bpLibrary.js) live in settings: participant.queue / checklist / escalateTo,
 * api.api / event / requestTransform / responseTransform, transform.rule, decision.rule, wait.event,
 * reusable.template, agent.agent / skills, system.failQueue, and rules.late.escalateTo / rules.fail.queue.
 *
 * NOTE for part A: the template seeds TPL-001 / TPL-002 can take their blocks from TEMPLATE_BLOCKS below.
 */

let seq = 0;
export const uid = (p = 'b') => `${p}${Date.now().toString(36).slice(-4)}${(++seq).toString(36)}`;

const DEFAULTS = {
  participant: () => ({ queue: '', taskKind: 'Input', roles: [], approvals: 1, order: 'Any order', outcomes: ['Approve', 'Reject', 'Return to maker'], customOutcomes: [], reasonRequired: true, checklist: [], sla: 4, slaUnit: 'hours', escalateTo: '', notify: ['In-app'], formDefault: 'Editable', fieldAccess: [] }),
  system: () => ({ action: '', waitForResponse: true, onFailure: 'Exceptions queue', failQueue: '', retry: false, retries: 3, notifyRoles: [] }),
  api: () => ({ api: '', inputs: [], outputs: [], reply: 'Now', event: '', timeLimit: '', timeUnit: 'hours', requestTransform: '', responseTransform: '', retries: 2, failures: ['5XX', 'Timeout'], onFailure: 'Exceptions queue', failQueue: '' }),
  transform: () => ({ rule: '', saveAs: '', from: 'Workflow data', to: 'SWIFT message' }),
  decision: () => ({ using: 'rule', rule: '', fallback: '' }),
  parallel: () => ({ continueWhen: 'All paths finish' }),
  wait: () => ({ for: 'event', event: '', timeLimit: '', unit: 'hours', ifNothing: 'Exceptions queue', dateField: 'valueDate', days: 1, direction: 'after', length: '', lengthUnit: 'hours' }),
  repeat: () => ({ list: '', run: 'One after another', continueWhen: 'All finish', count: '' }),
  reusable: () => ({ template: '', version: 'Linked', fixedVersion: '', inputs: [], outputs: [] }),
  message: () => ({ mode: 'message', template: '', channels: ['Email'], to: [], cc: [], eventName: '', payload: [] }),
  agent: () => ({ agent: '', autonomy: 'Advise', instructions: '', skills: [], readsFrom: [], checksAgainst: [] }),
};

export const emptyRules = () => ({
  late: { on: false, remind: true, escalateTo: '' },
  fail: { on: false, goTo: 'Exceptions queue', queue: '' },
  event: { on: false, name: '', then: 'Stop the run', step: '', queue: '' },
});

export const newPath = (name, blocks = [], condition) => ({ id: uid('p'), name, blocks, ...(condition ? { condition } : {}) });

// A fresh block of a type, with default settings
export function newBlock(type, name = '', settings = {}, extra = {}) {
  const b = { id: uid(), type, name, label: '', settings: { ...DEFAULTS[type](), ...settings }, rules: emptyRules(), ...extra };
  if ((type === 'decision' || type === 'parallel') && !b.paths) b.paths = type === 'decision' ? [newPath('Path 1'), newPath('Path 2')] : [newPath('Path 1'), newPath('Path 2')];
  if (type === 'repeat' && !b.blocks) b.blocks = [];
  return b;
}

// A blank workflow: one Input step, you add the rest
export const blankBlocks = () => [newBlock('participant', 'Capture deal', { taskKind: 'Input' })];

/* ---------- walking the tree ---------- */

// every block, depth first, with its depth: [{ block, depth }]
export function flatBlocks(blocks = [], depth = 0, out = []) {
  for (const b of blocks) {
    out.push({ block: b, depth });
    b.paths?.forEach((p) => flatBlocks(p.blocks, depth + 1, out));
    if (b.blocks) flatBlocks(b.blocks, depth + 1, out);
  }
  return out;
}
export const countSteps = (blocks) => flatBlocks(blocks).length;
export const findBlock = (blocks, id) => flatBlocks(blocks).find((x) => x.block.id === id)?.block ?? null;
export const findPath = (blocks, pathId) => {
  for (const { block } of flatBlocks(blocks)) {
    const p = block.paths?.find((x) => x.id === pathId);
    if (p) return p;
  }
  return null;
};

// apply fn to every list of blocks in the tree (root, each path, each repeat), returning a new tree
function mapLists(blocks, fn) {
  return fn(blocks).map((b) => ({
    ...b,
    ...(b.paths ? { paths: b.paths.map((p) => ({ ...p, blocks: mapLists(p.blocks, fn) })) } : {}),
    ...(b.blocks ? { blocks: mapLists(b.blocks, fn) } : {}),
  }));
}

export const updateBlock = (blocks, id, patch) => mapLists(blocks, (list) => list.map((b) => (b.id === id ? (typeof patch === 'function' ? patch(b) : { ...b, ...patch }) : b)));
export const removeBlock = (blocks, id) => mapLists(blocks, (list) => list.filter((b) => b.id !== id));
export function moveBlock(blocks, id, dir) {
  return mapLists(blocks, (list) => {
    const i = list.findIndex((b) => b.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
}
// where = null (the main flow) | { path: pathId } | { inner: repeatBlockId }
export function insertBlock(blocks, where, block) {
  if (!where) return [...blocks, block];
  const tree = mapLists(blocks, (list) => list);
  return mapLists(tree, (list) =>
    list.map((b) => {
      if (where.inner === b.id) return { ...b, blocks: [...(b.blocks ?? []), block] };
      if (where.path && b.paths?.some((p) => p.id === where.path)) return { ...b, paths: b.paths.map((p) => (p.id === where.path ? { ...p, blocks: [...p.blocks, block] } : p)) };
      return b;
    })
  );
}
// position of a block among its siblings: { index, count }
export function siblingInfo(blocks, id) {
  let info = null;
  mapLists(blocks, (list) => {
    const i = list.findIndex((b) => b.id === id);
    if (i >= 0) info = { index: i, count: list.length };
    return list;
  });
  return info ?? { index: 0, count: 1 };
}

// a deep copy with fresh ids (copying steps from another workflow or a template)
export function cloneBlocks(blocks = []) {
  return blocks.map((b) => {
    const pathIds = {};
    const paths = b.paths?.map((p) => {
      const np = { ...p, id: uid('p'), blocks: cloneBlocks(p.blocks) };
      pathIds[p.id] = np.id;
      return np;
    });
    const settings = { ...b.settings };
    if (settings.fallback && pathIds[settings.fallback]) settings.fallback = pathIds[settings.fallback];
    return { ...b, id: uid(), settings, rules: { ...emptyRules(), ...b.rules }, ...(paths ? { paths } : {}), ...(b.blocks ? { blocks: cloneBlocks(b.blocks) } : {}) };
  });
}

/* ---------- checks before publishing (§5.3) ---------- */

export function blockIssues(b) {
  const s = b.settings ?? {};
  const out = [];
  if (!b.name?.trim()) out.push('Missing step name');
  switch (b.type) {
    case 'participant':
      if (!s.queue) out.push('Missing queue');
      if (!s.roles?.length) out.push('No role assigned');
      break;
    case 'api':
      if (!s.api) out.push('No API chosen');
      break;
    case 'system':
      if (!s.action) out.push('Missing action');
      break;
    case 'parallel':
      if (!b.paths?.length) out.push('No paths');
      break;
    case 'repeat':
      if (!s.list) out.push('No list chosen');
      break;
    case 'wait':
      if (s.for === 'event') {
        if (!s.event) out.push('Missing event');
        if (!String(s.timeLimit ?? '').trim()) out.push('No time limit');
      }
      break;
    case 'reusable':
      if (!s.template) out.push('No reusable step chosen');
      break;
    case 'agent':
      if (!s.agent) out.push('Missing agent');
      break;
    case 'message':
      if (s.mode === 'message' && !s.template) out.push('Missing message template');
      break;
    default:
  }
  return out;
}

// every issue in the tree: [{ blockId, step, text }]
export const workflowIssues = (blocks) =>
  flatBlocks(blocks).flatMap(({ block }) => blockIssues(block).map((text) => ({ blockId: block.id, step: block.name?.trim() || findStepType(block.type)?.label, text })));

/* ---------- library items a tree uses ---------- */

// [{ kind, id, blockId, step }] — kinds as in data/bpLibrary.js
export function libraryRefs(blocks) {
  const out = [];
  const add = (kind, id, b) => id && out.push({ kind, id, blockId: b.id, step: b.name || findStepType(b.type)?.label });
  for (const { block: b } of flatBlocks(blocks)) {
    const s = b.settings ?? {};
    if (b.type === 'participant') {
      add('queue', s.queue, b);
      add('queue', s.escalateTo, b);
      (s.checklist ?? []).forEach((c) => add('checklistItem', c, b));
    }
    if (b.type === 'system' && s.onFailure === 'A queue') add('queue', s.failQueue, b);
    if (b.type === 'api') {
      add('api', s.api, b);
      if (s.reply === 'Later') add('event', s.event, b);
      add('transformationRule', s.requestTransform, b);
      add('transformationRule', s.responseTransform, b);
      if (s.onFailure === 'A queue') add('queue', s.failQueue, b);
    }
    if (b.type === 'transform') add('transformationRule', s.rule, b);
    if (b.type === 'decision' && s.using === 'rule') add('decisionRule', s.rule, b);
    if (b.type === 'wait' && s.for === 'event') add('event', s.event, b);
    if (b.type === 'reusable') add('template', s.template, b);
    if (b.type === 'agent') {
      add('aiAgent', s.agent, b);
      (s.skills ?? []).forEach((k) => add('aiSkill', k, b));
    }
    if (b.rules?.late?.on) add('queue', b.rules.late.escalateTo, b);
    if (b.rules?.fail?.on && b.rules.fail.goTo === 'A queue') add('queue', b.rules.fail.queue, b);
    if (b.rules?.event?.on && b.rules.event.then === 'Go to a queue') add('queue', b.rules.event.queue, b);
  }
  // one row per (kind, id, step)
  const seen = new Set();
  return out.filter((r) => {
    const k = `${r.kind}:${r.id}:${r.blockId}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
export const usesItem = (blocks, kind, id) => libraryRefs(blocks).some((r) => r.kind === kind && r.id === id);

// "7 steps: Capture deal → Review deal → …" (top level only)
export const stepsLine = (blocks = []) => blocks.map((b) => b.name || findStepType(b.type)?.label).join(' → ');

// how many steps differ between two trees (by id, type, name and settings), for publish history
export function countChanges(before = [], after = []) {
  const a = new Map(flatBlocks(before).map(({ block }) => [block.id, JSON.stringify({ ...block, paths: undefined, blocks: undefined })]));
  const b = new Map(flatBlocks(after).map(({ block }) => [block.id, JSON.stringify({ ...block, paths: undefined, blocks: undefined })]));
  let n = 0;
  for (const [id, v] of b) if (a.get(id) !== v) n += 1;
  for (const id of a.keys()) if (!b.has(id)) n += 1;
  return n;
}

/* ---------- seed builders (seeded workflows and the two seeded templates) ---------- */

export const S = {
  input: (name, queue, roles, extra = {}) => newBlock('participant', name, { queue, taskKind: 'Input', roles, outcomes: ['Approve', 'Reject'], ...extra }),
  review: (name, queue, roles, extra = {}) => newBlock('participant', name, { queue, taskKind: 'Review', roles, ...extra }),
  authorise: (name, queue, roles, extra = {}) => newBlock('participant', name, { queue, taskKind: 'Authorise', roles, sla: 2, ...extra }),
  system: (name, action, extra = {}) => newBlock('system', name, { action, ...extra }),
  api: (name, api, extra = {}) => newBlock('api', name, { api, ...extra }),
  transform: (name, rule, extra = {}) => newBlock('transform', name, { rule, saveAs: 'dealData.swiftMessage', ...extra }),
  decision: (name, rule, paths, extra = {}) => {
    const b = newBlock('decision', name, { using: 'rule', rule, ...extra }, { paths });
    return b;
  },
  parallel: (name, paths) => newBlock('parallel', name, {}, { paths }),
  waitEvent: (name, event, timeLimit = 4) => newBlock('wait', name, { for: 'event', event, timeLimit, unit: 'hours' }),
  reusable: (name, template) => newBlock('reusable', name, { template }),
  message: (name, template, to = ['Counterparty contact'], extra = {}) => newBlock('message', name, { mode: 'message', template, to, ...extra }),
  agent: (name, agent, extra = {}) => newBlock('agent', name, { agent, ...extra }),
  repeat: (name, list, blocks) => newBlock('repeat', name, { list }, { blocks }),
};

// Blocks for the two seeded templates (part A's TPL-001 Reusable step and TPL-002 Starting point)
export const TEMPLATE_BLOCKS = {
  'TPL-001': [
    S.system('Reserve counterparty limit', 'Reserve counterparty limit'),
    S.decision('Within the limit?', 'DR-002', [newPath('Within limit'), newPath('Over limit', [S.review('Risk review of the limit', 'RSK08', ['Risk officer'])])]),
  ],
  'TPL-002': [
    S.input('Capture deal', 'TIQ01', ['Treasury dealer']),
    S.review('Review deal', 'BOR02', ['Back office officer']),
    S.authorise('Authorise deal', 'BOA03', ['Back office authoriser']),
    S.api('Post to core banking', 'API-001'),
    S.message('Send confirmation', 'Deal confirmation'),
  ],
};
