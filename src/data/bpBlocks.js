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

// Defaults follow the Kachasi panel document (22 Nov 2026), with Egora's library ids (config/bpPanel.js PANEL_DEFAULTS)
const DEFAULTS = {
  participant: () => ({ queue: 'TIQ01', taskKind: 'Input', roles: ['Treasury dealer'], approvals: 1, order: 'Any order', outcomes: [], reasonRequired: true, checklist: [], checklistOptional: [], sla: 30, slaUnit: 'minutes', formDefault: '', sectionAccess: {}, fieldAccess: {}, customOutcomes: [], escalateToQueue: 'BOA03', notifyChannels: ['In-app', 'Email'] }),
  system: () => ({ action: '', waitForResponse: true, onFailure: 'Exceptions queue', failQueue: '', retry: false, retries: 3, notifyRoles: [] }),
  api: () => ({ api: 'API-001', inputMap: {}, reply: 'Later', event: 'EVT-001', timeLimit: 2, timeUnit: 'hours', requestTransform: '', responseTransform: '', onFailure: 'queue', failureQueue: 'EXC07' }),
  transform: () => ({ rule: 'TR-001', saveAs: 'mt300Payload' }),
  decision: () => ({ using: 'rule', rule: 'DR-001', fallback: '' }),
  parallel: () => ({ continueWhen: 'All paths finish' }),
  wait: () => ({ for: 'event', event: '', timeLimit: 3, unit: 'business days', dateField: 'Value date', offset: 0, length: 3, lengthUnit: 'business days', noResponseTarget: 'Send counterparty chaser (MT399)' }),
  repeat: () => ({ list: 'Settlement legs', run: 'All at once', continueWhen: 'All finish', count: 1 }),
  reusable: () => ({ template: 'TPL-001', inputs: {} }),
  message: () => ({ mode: 'message', template: 'Deal confirmation', channels: ['Email'], to: ['Counterparty contact'], cc: [], event: '' }),
  agent: () => ({ agent: 'AGT-003', autonomy: 'Suggest', instructions: '', skills: [], readsFrom: [], checksAgainst: [], applied: false }),
};

// If things go wrong (§12): late and fails always have a target; "meanwhile" is switched on per step
export const emptyRules = () => ({
  late: { remind: false, escalateTo: 'BOA03' },
  fail: { goTo: 'EXC07' },
  event: { on: false, event: 'EVT-004' },
});

export const newPath = (name, blocks = [], condition) => ({ id: uid('p'), name, blocks, ...(condition ? { condition } : {}) });

// A fresh block of a type, with default settings
// A new System step (no Egora action given) calls the first active API from Integrations
export function newBlock(type, name = '', settings = {}, extra = {}) {
  const kind = type === 'system' && !settings.action ? 'api' : type;
  const b = { id: uid(), type: kind, name, label: '', settings: { ...DEFAULTS[kind](), ...settings }, rules: emptyRules(), ...extra };
  // a new Decision uses the default rule (DR-001 Approval level): one path per answer
  if (kind === 'decision' && !b.paths) b.paths = ['Standard', 'Senior', 'Executive'].map((a) => newPath(a));
  if (kind === 'parallel' && !b.paths) b.paths = [newPath('Path 1'), newPath('Path 2')];
  if (kind === 'repeat' && !b.blocks) b.blocks = [];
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
// Insert at a position in a list (the canvas's drop points). where as above; index past the end appends.
const spliceIn = (list, index, block) => {
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, block);
  return next;
};
export function insertAt(blocks, where, index, block) {
  if (!where) return spliceIn(blocks, index, block);
  return mapLists(blocks, (list) =>
    list.map((b) => {
      if (where.inner === b.id) return { ...b, blocks: spliceIn(b.blocks ?? [], index, block) };
      if (where.path && b.paths?.some((p) => p.id === where.path)) return { ...b, paths: b.paths.map((p) => (p.id === where.path ? { ...p, blocks: spliceIn(p.blocks, index, block) } : p)) };
      return b;
    })
  );
}
// where a block sits: { where, index } or null
export function locateBlock(blocks, id, where = null) {
  for (let i = 0; i < blocks.length; i += 1) {
    const b = blocks[i];
    if (b.id === id) return { where, index: i };
    for (const p of b.paths ?? []) {
      const r = locateBlock(p.blocks, id, { path: p.id });
      if (r) return r;
    }
    if (b.blocks) {
      const r = locateBlock(b.blocks, id, { inner: b.id });
      if (r) return r;
    }
  }
  return null;
}
const sameWhere = (a, b) => (!a && !b) || Boolean(a && b && a.path === b.path && a.inner === b.inner);
// Move a block (with what it holds) to a drop point. Refused (returns the tree unchanged) into its own paths.
export function moveBlockTo(blocks, id, where, index) {
  const from = locateBlock(blocks, id);
  const block = findBlock(blocks, id);
  if (!from || !block) return blocks;
  if (where) {
    const inside = flatBlocks([block]).some(({ block: x }) => x.id === where.inner || x.paths?.some((p) => p.id === where.path));
    if (inside) return blocks;
  }
  const at = sameWhere(from.where, where) && from.index < index ? index - 1 : index;
  return insertAt(removeBlock(blocks, id), where, at, block);
}

// How many approvals a deal needs on its way through: [fewest, most] (Authorise steps; a Decision takes one path,
// a Parallel runs every path). Used for the Approval column of a product's workflows.
export function approvalRange(blocks = []) {
  let lo = 0;
  let hi = 0;
  for (const b of blocks) {
    if (b.type === 'participant' && b.settings?.taskKind === 'Authorise') {
      const n = Number(b.settings.approvals) || 1;
      lo += n;
      hi += n;
    }
    if (b.type === 'reusable' || b.type === 'repeat') {
      const [a, z] = approvalRange(b.blocks ?? []);
      lo += a;
      hi += z;
    }
    if (b.paths?.length) {
      const ranges = b.paths.map((p) => approvalRange(p.blocks));
      if (b.type === 'parallel') {
        lo += ranges.reduce((s, r) => s + r[0], 0);
        hi += ranges.reduce((s, r) => s + r[1], 0);
      } else {
        lo += Math.min(...ranges.map((r) => r[0]));
        hi += Math.max(...ranges.map((r) => r[1]));
      }
    }
  }
  return [lo, hi];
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
    case 'decision':
      if (s.using === 'rule' && !s.rule) out.push('No rule chosen');
      break;
    case 'agent':
      if (!s.agent) out.push('Missing agent');
      break;
    case 'message':
      if (s.mode === 'message' && !s.template) out.push('Missing message template');
      if (s.mode === 'message' && !s.to?.length) out.push('No one to send to');
      if (s.mode === 'event' && !s.event && !s.eventName) out.push('No event chosen');
      break;
    case 'transform':
      if (!s.rule) out.push('No rule chosen');
      if (!String(s.saveAs ?? '').trim()) out.push('Missing “Saves as”');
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
      add('queue', s.escalateToQueue, b);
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
    if (b.type === 'message' && s.mode === 'event') add('event', s.event, b);
    if (b.type === 'transform') add('transformationRule', s.rule, b);
    if (b.type === 'decision' && s.using === 'rule') add('decisionRule', s.rule, b);
    if (b.type === 'wait' && s.for === 'event' && /^EVT-/.test(s.event ?? '')) add('event', s.event, b);
    if (b.type === 'reusable') add('template', s.template, b);
    if (b.type === 'agent') {
      add('aiAgent', s.agent, b);
      (s.skills ?? []).forEach((k) => add('aiSkill', k, b));
    }
    if (['participant', 'api', 'system', 'reusable'].includes(b.type)) {
      add('queue', b.rules?.late?.escalateTo, b);
      if (/^[A-Z]{3}\d/.test(b.rules?.fail?.goTo ?? '')) add('queue', b.rules.fail.goTo, b);
      if (b.rules?.event?.on) add('event', b.rules.event.event, b);
    }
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
  // seeded people steps keep their targets in hours (a new step defaults to 30 minutes)
  input: (name, queue, roles, extra = {}) => newBlock('participant', name, { queue, taskKind: 'Input', roles, sla: 4, slaUnit: 'hours', ...extra }),
  review: (name, queue, roles, extra = {}) => newBlock('participant', name, { queue, taskKind: 'Review', roles, outcomes: ['Approve', 'Return to maker'], sla: 4, slaUnit: 'hours', ...extra }),
  authorise: (name, queue, roles, extra = {}) => newBlock('participant', name, { queue, taskKind: 'Authorise', roles, outcomes: ['Approve', 'Reject', 'Return to maker'], sla: 2, slaUnit: 'hours', ...extra }),
  system: (name, action, extra = {}) => newBlock('system', name, { action, ...extra }),
  api: (name, api, extra = {}) => newBlock('api', name, { api, ...extra }),
  transform: (name, rule, extra = {}) => newBlock('transform', name, { rule, saveAs: 'mt300Payload', ...extra }),
  decision: (name, rule, paths, extra = {}) => {
    const b = newBlock('decision', name, { using: 'rule', rule, ...extra }, { paths });
    return b;
  },
  parallel: (name, paths) => newBlock('parallel', name, {}, { paths }),
  waitEvent: (name, event, timeLimit = 4) => newBlock('wait', name, { for: 'event', event, timeLimit, unit: 'hours' }),
  reusable: (name, template) => newBlock('reusable', name, { template }),
  message: (name, template, to = ['Counterparty contact'], extra = {}) => newBlock('message', name, { mode: 'message', template, to, ...extra }),
  agent: (name, agent, extra = {}) => newBlock('agent', name, { agent, applied: true, ...extra }),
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
  // the starting points carried over from the old process template codes
  'TPL-003': [S.input('Capture request', 'TIQ01', ['Treasury dealer']), S.authorise('Authorise request', 'BOA03', ['Back office authoriser']), S.system('Post charges & accounting', 'Post accounting entries')],
  'TPL-004': [
    S.input('Capture request', 'TIQ01', ['Treasury dealer']),
    S.reusable('Counterparty limit check', 'TPL-001'),
    S.authorise('Authorise & release', 'BOA03', ['Back office authoriser']),
    S.api('Post to core banking', 'API-001'),
    S.message('Send confirmation', 'Deal confirmation'),
  ],
  'TPL-005': [S.input('Input', 'TIQ01', ['Treasury dealer']), S.system('Complete', 'Generate deal ticket'), S.api('Release', 'API-001')],
  'TPL-006': [S.authorise('Authorise', 'BOA03', ['Back office authoriser']), S.system('Complete', 'Update trading position')],
};
