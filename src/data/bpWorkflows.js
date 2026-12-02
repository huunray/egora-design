import { useSyncExternalStore } from 'react';
import { BP_BASE, RECORD_TYPES, WORKFLOW_ACTIONS, WORKFLOW_PRODUCTS, findRecordType, findWorkflowProduct, triggerLabel } from '../config/businessProcess.js';
import { CURRENT_USER } from './mockData.js';
import { recordChange } from './auditTrail.js';
import { S, blankBlocks, cloneBlocks, countChanges, countSteps, newPath, usesItem, workflowIssues } from './bpBlocks.js';

/*
 * Workflows (§4): one per product and action (kind 'product'), or per record type and action (kind 'setup').
 * The id of a workflow is its pair, e.g. 'spot-create' or 'eod-processor-upload-new-version'; a pair with no record
 * is "Not set up".
 * A record: { id, kind, subjectId, subject, actionId, action, code, notUsed,
 *   live:      { version, blocks, trigger, messages, wideEvent, publishedAt, publishedBy } | null   (what new runs use)
 *   scheduled: same + liveOn (published, waiting for its go-live date; the live version runs until then) | null
 *   draft:     { blocks, trigger, messages, wideEvent, savedAt, savedBy } | null
 *   history:   [{ id, version, at, by, reason, changes, summary, before, after, liveOn? }] (newest first)
 *   createdAt, createdBy }
 * wideEvent: { on, name, target }
 */

export const WORKFLOWS_BASE = `${BP_BASE}/workflows`;
export const workflowPath = (id) => `${WORKFLOWS_BASE}/${id}`;
// the designer of a workflow (the row click on a product's workflows)
export const designPath = (id) => `${workflowPath(id)}/design`;
// a product's (or a setup record type's) workflows: one row per action
export const subjectPath = (kind, subjectId) => `${WORKFLOWS_BASE}/${kind === 'setup' ? 'records' : 'products'}/${subjectId}`;
export const subjectName = (kind, subjectId) => (kind === 'setup' ? findRecordType(subjectId)?.name : findWorkflowProduct(subjectId)?.name) ?? subjectId;

/* ---------- pairs ---------- */

export const PRODUCT_PAIRS = WORKFLOW_PRODUCTS.flatMap((p) => WORKFLOW_ACTIONS.map((a) => ({ id: `${p.id}-${a.id}`, kind: 'product', subjectId: p.id, subject: p.name, actionId: a.id, action: a.name })));
export const SETUP_PAIRS = RECORD_TYPES.flatMap((r) => r.actions.map((a) => ({ id: `${r.id}-${a.id}`, kind: 'setup', subjectId: r.id, subject: r.name, actionId: a.id, action: a.name })));
const ALL_PAIRS = [...PRODUCT_PAIRS, ...SETUP_PAIRS];
export const findPair = (id) => ALL_PAIRS.find((p) => p.id === id);
export const pairFor = (kind, subjectId, actionId) => ALL_PAIRS.find((p) => p.kind === kind && p.subjectId === subjectId && p.actionId === actionId);

export const workflowName = (wf) => `${wf.subject} › ${wf.action}`;

/* ---------- seed ---------- */

const PEOPLE = ['Sarah Ojomo', 'Omotoyosi Iodeyeyiwa', 'Chinedu Okafor', 'John Doe', 'Femi Adewale', 'Grace Williams'];
const iso = (d, t = '10:00') => new Date(`${d}T${t}:00`).toISOString();
const noEvent = { on: false, name: '', target: 'Exceptions queue' };

/**
 * versions: [{ blocks, at, by, reason }] oldest first; each version's blocks may reuse the next one's block objects
 * (so the publish history counts real changes).
 */
function seed(pairId, { code, trigger = 'manual', messages = [], wideEvent = noEvent, versions = [], draft = null, notUsed = false, created }) {
  const pair = findPair(pairId);
  const def = (blocks) => ({ blocks, trigger, messages, wideEvent });
  const history = versions
    .map((v, i) => {
      const before = i ? versions[i - 1].blocks : [];
      return { id: `${pairId}-v${i + 1}`, version: i + 1, at: iso(v.at, v.time), by: v.by, reason: v.reason, changes: countChanges(before, v.blocks), summary: `${countSteps(before)} → ${countSteps(v.blocks)} steps`, before, after: v.blocks };
    })
    .reverse();
  const last = versions[versions.length - 1];
  return {
    ...pair,
    code,
    notUsed,
    live: last ? { ...def(last.blocks), version: versions.length, publishedAt: iso(last.at, last.time), publishedBy: last.by } : null,
    scheduled: null,
    draft: draft ? { ...def(draft.blocks), savedAt: iso(draft.at, '15:20'), savedBy: draft.by } : null,
    history,
    createdAt: iso(created ?? versions[0]?.at ?? draft?.at ?? '2026-09-01', '09:00'),
    createdBy: versions[0]?.by ?? draft?.by ?? PEOPLE[0],
  };
}

function seedAll() {
  // Spot › Create (v3): the demonstration workflow
  const capture = S.input('Capture deal', 'TIQ01', ['Treasury dealer']);
  const review = S.review('Review deal', 'BOR02', ['Back office officer'], { checklist: ['CHK-001'] });
  const limit = S.reusable('Counterparty limit check', 'TPL-001');
  const level = S.decision('Approval level', 'DR-001', [
    newPath('Standard', [S.authorise('Authorise deal', 'BOA03', ['Back office authoriser'])]),
    newPath('Senior', [S.authorise('Authorise deal', 'BOA03', ['Back office authoriser']), S.authorise('Internal control sign-off', 'ICQ04', ['Internal control'])]),
    newPath('Executive', [S.authorise('Management sign-off', 'MSQ05', ['Head of treasury'], { approvals: 2, order: 'One after another' })]),
  ]);
  level.settings.fallback = level.paths[1].id;
  const post = S.api('Post to core banking', 'API-001');
  const confirm = S.message('Send confirmation', 'Deal confirmation', ['Counterparty contact'], { cc: ['Treasury desk'] });
  const position = S.system('Update trading position', 'Update trading position');
  const spotV3 = [capture, review, limit, level, post, confirm, position];
  const spotV2 = [capture, review, level, post, position];
  const spotV1 = [capture, review, post];

  // Outright Forwards › Create: an AI agent and a SWIFT MT300 transform
  const fwdCapture = S.input('Capture forward', 'TIQ01', ['Treasury dealer']);
  const fwdDocs = S.agent('Check deal documents', 'AGT-001', { autonomy: 'Advise', instructions: 'Check the signed confirmation against the master agreement and flag any difference in amount, rate or value date.', readsFrom: ['Attached documents', 'The deal form'], checksAgainst: ['Counterparty master agreement terms'] });
  const fwdReview = S.review('Review forward', 'BOR02', ['Back office officer']);
  const fwdAuth = S.authorise('Authorise forward', 'BOA03', ['Back office authoriser']);
  const fwdMt300 = S.transform('Build MT300', 'TR-001');
  const fwdSwift = S.api('Send SWIFT confirmation', 'API-002', { reply: 'Later', event: 'EVT-002', timeLimit: 2, timeUnit: 'hours', requestTransform: 'TR-001' });
  const fwdPost = S.api('Post to core banking', 'API-001');
  const fwdV2 = [fwdCapture, fwdDocs, fwdReview, fwdAuth, fwdMt300, fwdSwift, fwdPost];
  const fwdV1 = [fwdCapture, fwdReview, fwdAuth, fwdPost];
  const fwdDraft = [...fwdV2.slice(0, 4), S.reusable('Counterparty limit check', 'TPL-001'), ...fwdV2.slice(4)];

  // Bonds › Create (message-started), with the rate service that is down in the demo
  const bondCapture = S.system('Read trade capture message', 'Generate deal ticket');
  const bondRate = S.api('Get clean price', 'API-003', { onFailure: 'Exceptions queue' });
  const bondReview = S.review('Review bond deal', 'BOR02', ['Back office officer']);
  const bondAuth = S.authorise('Authorise bond deal', 'BOA03', ['Back office authoriser']);
  const bondPost = S.api('Post to core banking', 'API-001');

  // Deposit › Create: post and confirm at the same time
  const depCapture = S.input('Capture placement', 'TIQ01', ['Treasury dealer']);
  const depAuth = S.authorise('Authorise placement', 'BOA03', ['Back office authoriser']);
  const depBoth = S.parallel('Post and confirm', [newPath('Post', [S.api('Post to core banking', 'API-001')]), newPath('Confirm', [S.message('Send confirmation', 'Deal confirmation')])]);
  const depPosition = S.system('Update trading position', 'Update trading position');

  // Repo › Create: one settlement per leg
  const repoCapture = S.input('Capture repo', 'TIQ01', ['Treasury dealer']);
  const repoAuth = S.authorise('Authorise repo', 'BOA03', ['Back office authoriser']);
  const repoLegs = S.repeat('Settle each leg', 'Settlement legs', [S.system('Post leg entries', 'Post accounting entries')]);

  // IRS › Create: a draft, never published
  const irsDraft = [S.input('Capture swap', 'TIQ01', ['Treasury dealer']), S.review('Risk review', 'RSK08', ['Risk officer']), S.authorise('Authorise swap', 'BOA03', [])];

  // FRA › Create
  const fra = [S.input('Capture FRA', 'TIQ01', ['Treasury dealer']), S.authorise('Authorise FRA', 'BOA03', ['Back office authoriser']), S.api('Post to core banking', 'API-001')];

  // Spot › Settle: wait for the SWIFT ACK
  const settle = [S.review('Check settlement', 'STQ06', ['Settlements officer']), S.api('Send SWIFT confirmation', 'API-002'), S.waitEvent('Wait for SWIFT ACK', 'EVT-002', 4), S.system('Post settlement entries', 'Post accounting entries')];

  // Setup changes
  const eod = [S.review('Review processor version', 'SUP09', ['Administrator']), S.authorise('Approve processor version', 'SUP09', ['Head of treasury']), S.system('Activate EOD processor version', 'Activate EOD processor version'), S.message('Tell the operations team', 'Setup change notice', ['Back office team'])];

  return [
    seed('spot-create', {
      code: 'SPTC',
      wideEvent: { on: true, name: 'Deal cancelled by counterparty', target: 'Cancel deal workflow' },
      versions: [
        { blocks: spotV1, at: '2026-08-04', by: 'Sarah Ojomo', reason: 'First version for go-live' },
        { blocks: spotV2, at: '2026-09-15', by: 'John Doe', reason: 'Approval levels from the new delegated authority matrix' },
        { blocks: spotV3, at: '2026-10-20', by: 'Sarah Ojomo', time: '14:35', reason: 'Add the counterparty limit check and the confirmation' },
      ],
    }),
    seed('spot-amend', { code: 'SPTA', versions: [{ blocks: [S.input('Amend deal', 'TIQ01', ['Treasury dealer']), S.authorise('Authorise amendment', 'BOA03', ['Back office authoriser']), S.api('Post to core banking', 'API-001')], at: '2026-09-02', by: 'John Doe', reason: 'Amendments go through Back office authorise' }] }),
    seed('spot-authorise', {
      code: 'SPTU',
      versions: [
        { blocks: [S.authorise('Authorise deal', 'BOA03', ['Back office authoriser'])], at: '2026-08-04', by: 'Sarah Ojomo', reason: 'First version for go-live' },
        { blocks: [S.authorise('Authorise deal', 'BOA03', ['Back office authoriser']), S.system('Update trading position', 'Update trading position')], at: '2026-10-02', by: 'Femi Adewale', reason: 'Update the position once authorised' },
      ],
    }),
    seed('spot-cancel', { code: 'SPTX', versions: [{ blocks: [S.input('Request cancellation', 'TIQ01', ['Treasury dealer']), S.authorise('Approve cancellation', 'BOA03', ['Back office authoriser']), S.system('Release counterparty limit', 'Release counterparty limit')], at: '2026-09-02', by: 'John Doe', reason: 'Cancellations release the limit' }] }),
    seed('spot-settle', { code: 'SPTS', versions: [{ blocks: settle, at: '2026-09-22', by: 'Grace Williams', reason: 'Settle on the SWIFT acknowledgement' }] }),
    seed('spot-inquiry', { notUsed: true, created: '2026-08-04' }),
    seed('outright-forwards-create', {
      code: 'FWDC',
      versions: [
        { blocks: fwdV1, at: '2026-08-18', by: 'Omotoyosi Iodeyeyiwa', reason: 'First version for go-live' },
        { blocks: fwdV2, at: '2026-10-08', by: 'Omotoyosi Iodeyeyiwa', reason: 'Document check by the AI agent, SWIFT MT300 confirmation' },
      ],
      draft: { blocks: fwdDraft, at: '2026-11-10', by: 'Sarah Ojomo' },
    }),
    seed('bonds-create', { code: 'BNDC', trigger: 'message', messages: ['FIX trade capture', 'MT320'], versions: [{ blocks: [bondCapture, bondRate, bondReview, bondAuth, bondPost], at: '2026-10-12', by: 'Femi Adewale', reason: 'Trades arrive from the FIX gateway' }] }),
    seed('zero-coupon-bonds-inquiry', { notUsed: true, created: '2026-08-04' }),
    seed('deposit-create', { code: 'DEPC', versions: [{ blocks: [depCapture, depAuth, depBoth, depPosition], at: '2026-09-29', by: 'Chinedu Okafor', reason: 'Post and confirm in parallel' }] }),
    seed('repo-create', { code: 'REPC', versions: [{ blocks: [repoCapture, repoAuth, repoLegs], at: '2026-10-05', by: 'John Doe', reason: 'One posting per settlement leg' }] }),
    seed('irs-create', { code: 'IRSC', draft: { blocks: irsDraft, at: '2026-11-06', by: 'Grace Williams' } }),
    seed('fra-create', { code: 'FRAC', versions: [{ blocks: fra, at: '2026-10-27', by: 'Femi Adewale', reason: 'First version for go-live' }] }),
    seed('fra-inquiry', { notUsed: true, created: '2026-10-27' }),
    seed('eod-processor-upload-new-version', { code: 'EODU', trigger: 'change', versions: [{ blocks: eod, at: '2026-09-08', by: 'Sarah Ojomo', reason: 'Processor versions need two people' }] }),
  ];
}

/* ---------- store ---------- */

const todayIso = () => new Date().toISOString().slice(0, 10);
// a scheduled version whose date has come becomes the live one
const promote = (list) => list.map((w) => (w.scheduled && w.scheduled.liveOn <= todayIso() ? { ...w, live: { ...w.scheduled, liveOn: undefined }, scheduled: null } : w));

let state = promote(seedAll());
const listeners = new Set();
const set = (next) => {
  state = promote(next);
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const now = () => new Date().toISOString();
const patch = (id, fn) => set(state.map((w) => (w.id === id ? fn(w) : w)));

export const useWorkflows = () => useSyncExternalStore(subscribe, () => state);
export const workflowsSnapshot = () => state;
export const findWorkflowRecord = (id) => state.find((w) => w.id === id) ?? null;

// The record for a pair, or a "Not set up" stand-in (so every pair has a row)
export function workflowFor(id, list = state) {
  const rec = list.find((w) => w.id === id);
  if (rec) return rec;
  const pair = findPair(id);
  return pair ? { ...pair, code: '', notUsed: false, live: null, scheduled: null, draft: null, history: [], virtual: true } : null;
}
export const workflowRows = (kind, list = state) => (kind === 'setup' ? SETUP_PAIRS : PRODUCT_PAIRS).map((p) => workflowFor(p.id, list));

/* ---------- reading a workflow ---------- */

export const isSetUp = (wf) => Boolean(wf && (wf.live || wf.scheduled || wf.draft));
export const isPublished = (wf) => Boolean(wf && (wf.live || wf.scheduled));
export function workflowStatus(wf) {
  if (!wf) return 'Not set up';
  if (wf.notUsed) return 'Not used';
  if (!isSetUp(wf)) return 'Not set up';
  if (!isPublished(wf)) return 'Draft';
  return wf.draft ? 'Unpublished changes' : 'Published';
}
// the newest published version (scheduled or live)
export const publishedDef = (wf) => wf?.scheduled ?? wf?.live ?? null;
// what the designer opens: the draft, else the newest published version
export const workingDef = (wf) => wf?.draft ?? publishedDef(wf);
export const publishedVersion = (wf) => publishedDef(wf)?.version ?? 0;
export const stepCount = (wf) => countSteps(workingDef(wf)?.blocks ?? []);
export function startsWhen(def) {
  if (!def) return '—';
  return def.trigger === 'message' && def.messages?.length ? `${triggerLabel(def.trigger)} (${def.messages.join(', ')})` : triggerLabel(def.trigger);
}
export const subjectLabel = (wf) => (wf.kind === 'setup' ? 'Record type' : 'Product');
export const recordTypeOf = (wf) => (wf.kind === 'setup' ? findRecordType(wf.subjectId) : null);
export const productOf = (wf) => (wf.kind === 'product' ? findWorkflowProduct(wf.subjectId) : null);

// Library usage: [{ id, name, to, published }] — part A's "Used in" sections call this
export function workflowsUsing(kind, id) {
  return state
    .filter((w) => isSetUp(w))
    .map((w) => {
      const pub = [w.live, w.scheduled].some((d) => d && usesItem(d.blocks, kind, id));
      const draft = Boolean(w.draft && usesItem(w.draft.blocks, kind, id));
      return pub || draft ? { id: w.id, name: workflowName(w), to: workflowPath(w.id), published: pub } : null;
    })
    .filter(Boolean);
}

/* ---------- changing a workflow ---------- */

const user = () => CURRENT_USER.name;

export const workflowsStore = {
  /**
   * New workflow (§4.4): creates a draft. start: 'blank' | 'copy' (sourceId: another workflow) | 'template' (blocks given)
   */
  create({ kind, subjectId, actionId, code = '', trigger, messages = [], wideEvent = noEvent, start = 'blank', sourceId, blocks }) {
    const pair = pairFor(kind, subjectId, actionId);
    if (!pair) return null;
    const source = start === 'copy' ? workingDef(findWorkflowRecord(sourceId))?.blocks : start === 'template' ? blocks : null;
    const draft = { blocks: source ? cloneBlocks(source) : blankBlocks(), trigger, messages, wideEvent, savedAt: now(), savedBy: user() };
    const existing = findWorkflowRecord(pair.id);
    if (existing) patch(pair.id, (w) => ({ ...w, code: code || w.code, notUsed: false, draft }));
    else set([...state, { ...pair, code, notUsed: false, live: null, scheduled: null, draft, history: [], createdAt: now(), createdBy: user() }]);
    return pair.id;
  },

  // Save draft: the published version keeps running
  saveDraft(id, { blocks, trigger, messages, wideEvent }) {
    patch(id, (w) => ({ ...w, draft: { blocks, trigger, messages, wideEvent, savedAt: now(), savedBy: user() } }));
  },

  discardDraft(id) {
    patch(id, (w) => ({ ...w, draft: null }));
  },

  /**
   * Publish the draft as the next version. liveOn (yyyy-mm-dd, in the future) keeps the previous version running until then.
   * Refused (returns the issues) while the designer finds any.
   */
  publish(id, { reason, liveOn = null }) {
    const w = findWorkflowRecord(id);
    const def = w?.draft;
    if (!def) return { ok: false, issues: [] };
    const issues = workflowIssues(def.blocks);
    if (issues.length) return { ok: false, issues };
    const prev = publishedDef(w);
    const version = (prev?.version ?? 0) + 1;
    const at = now();
    const next = { blocks: def.blocks, trigger: def.trigger, messages: def.messages, wideEvent: def.wideEvent, version, publishedAt: at, publishedBy: user() };
    const future = liveOn && liveOn > todayIso();
    const entry = { id: `${id}-v${version}-${Date.now()}`, version, at, by: user(), reason, changes: countChanges(prev?.blocks ?? [], def.blocks), summary: `${countSteps(prev?.blocks ?? [])} → ${countSteps(def.blocks)} steps`, before: prev?.blocks ?? [], after: def.blocks, ...(future ? { liveOn } : {}) };
    patch(id, (x) => ({ ...x, draft: null, ...(future ? { scheduled: { ...next, liveOn } } : { live: next, scheduled: null }), history: [entry, ...x.history] }));
    recordChange({
      objectType: 'Business Process Workflow',
      objectId: w.code || w.id,
      name: workflowName(w),
      user: user(),
      changes: [
        { field: 'Published version', from: prev ? `v${prev.version}` : '', to: `v${version}${future ? ` (live ${liveOn})` : ''}` },
        { field: 'Steps', from: prev ? String(countSteps(prev.blocks)) : '', to: String(countSteps(def.blocks)) },
        { field: 'Reason', from: '', to: reason },
      ],
    });
    return { ok: true, version, future };
  },

  // Not used hides the action; used restores it
  setNotUsed(id, notUsed) {
    if (findWorkflowRecord(id)) patch(id, (w) => ({ ...w, notUsed }));
    else {
      const pair = findPair(id);
      if (pair) set([...state, { ...pair, code: '', notUsed, live: null, scheduled: null, draft: null, history: [], createdAt: now(), createdBy: user() }]);
    }
  },

  setCode(id, code) {
    patch(id, (w) => ({ ...w, code: code.trim().toUpperCase().slice(0, 8) }));
  },

  // Copy steps from another product's workflow into this one's draft
  copySteps(id, fromId) {
    const from = workingDef(findWorkflowRecord(fromId));
    if (!from) return false;
    patch(id, (w) => {
      const base = workingDef(w) ?? { trigger: w.kind === 'setup' ? 'change' : 'manual', messages: [], wideEvent: noEvent };
      return { ...w, draft: { ...base, blocks: cloneBlocks(from.blocks), savedAt: now(), savedBy: user() } };
    });
    return true;
  },
};

// A code is unique among workflows
export const codeTaken = (code, exceptId) => Boolean(code) && state.some((w) => w.id !== exceptId && w.code && w.code.toUpperCase() === code.toUpperCase());
