import { useSyncExternalStore } from 'react';
import { BATCH_QUEUES, IN_WORKFLOW, batchPath, findProduct, findSubProduct, subProductsFor } from '../config/dealProducts.js';
import { entitiesStore } from './legalEntities.js';
import { dealsStore } from './deals.js';
import { CURRENT_USER } from './mockData.js';

/*
 * FOR BUSINESS PROCESS › WORKFLOW HISTORY › BATCHED DEAL (read-only):
 *   useBatches()          → every batch, newest first (re-renders on change); batchesStore.getAll() outside React
 *   batchHistoryRow(b)    → one row for the tab: { ref, product, subType, event: 'Batch Deal Approval', originator,
 *                           deals, startAmount, currency, whereNow (the queue, or 'Finished' when Activated),
 *                           submittedAt (ISO date and time), status, path (the batch view page) }
 *   BATCH_STATUSES        → the Status filter: Submitted, Pending, Rejected, Activated
 *   The same fields on a batch itself: ref, product, subType, uploadedBy (originator), dealCount, batchTotals(b).start,
 *   queue (null when Activated), submittedAt, status. batchPath(ref) (config/dealProducts.js) opens the view page.
 *
 * Batch deals: one uploaded file of deals for one product and sub-type, approved through
 * BATCH_QUEUES (FO Input › BO Authorizer › Internal Control › Management Sign-off).
 * A batch: { id, ref, productId, product, subTypeId, subType, currency, dealCount, dealSeed, fileName,
 *   uploadedBy, submittedAt, status, queue, history: [{ id, action, by, at, note? }] (oldest first) }
 * Status is Submitted / Pending / Rejected while in the workflow (queue set), Activated once the last
 * queue approves it (queue cleared). An uploaded batch keeps the deals read from its file (and edited on the upload page)
 * in deals; a seeded batch's deals are generated, deterministically, from its seed.
 */

const LAST_QUEUE = BATCH_QUEUES[BATCH_QUEUES.length - 1];

/* ---------- generated deals ---------- */

// small deterministic PRNG (mulberry32)
const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const isoDay = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};

const counterparties = () => {
  const names = entitiesStore
    .getAll()
    .filter((e) => !e.anonymized && e.status !== 'Rejected')
    .map((e) => e.fullName);
  return names.length ? names : ['Meristem Securities Limited'];
};

const dealCache = new Map();

// The deals in a batch: [{ id, ref, counterparty, product, currency, startAmount, balanceAmount, settlementDate, tradeDate }]
export function dealsOf(batch) {
  if (batch.deals) return batch.deals;
  const key = `${batch.ref}:${batch.dealSeed}:${batch.dealCount}`;
  if (dealCache.has(key)) return dealCache.get(key);
  const rand = rng(batch.dealSeed);
  const names = counterparties();
  const prefix = findProduct(batch.productId)?.prefix ?? 'DL';
  const year = batch.submittedAt.slice(0, 4);
  const submittedDay = isoDay(batch.submittedAt);
  const first = 1000 + Math.floor(rand() * 8000);
  const deals = Array.from({ length: batch.dealCount }, (_, i) => {
    const startAmount = Math.round((5 + rand() * 495) * 10) * 100000; // ₦5m – ₦500m, to the nearest 100k
    const balanceAmount = Math.round((startAmount * (0.55 + rand() * 0.45)) / 1000) * 1000;
    const tradeDate = addDays(submittedDay, -Math.floor(rand() * 4));
    const settlementDate = addDays(tradeDate, Math.floor(rand() * 3));
    const ref = `${prefix}${year}/${String(first * 100 + i).padStart(7, '0')}`;
    return { id: ref, ref, counterparty: names[Math.floor(rand() * names.length)], product: batch.product, currency: batch.currency, startAmount, balanceAmount, settlementDate, tradeDate };
  });
  dealCache.set(key, deals);
  return deals;
}

/* ---------- seed ---------- */

const UPLOADERS = ['Chinedu Okafor', 'Ngozi Okafor', 'Femi Adewale', CURRENT_USER.name, 'Grace Williams'];
const APPROVERS = { 'FO Input': 'Sarah Ojomo', 'BO Authorizer': 'Omotoyosi Iodeyeyiwa', 'Internal Control': 'John Doe', 'Management Sign-off': 'Grace Williams' };

// [product, sub-product, submitted, deal count, status, queue the batch reached, reason (Pending / Rejected)]
const SEED_ROWS = [
  ['zcb', 'ntb-91', '2026-10-06T09:14:00', 24, 'Activated'],
  ['bond', 'fgn-2029', '2026-10-07T11:02:00', 12, 'Activated'],
  ['promissory-note', 'cp-dangote-270', '2026-10-09T10:40:00', 8, 'Activated'],
  ['deposit', 'term-30', '2026-10-12T14:25:00', 31, 'Activated'],
  ['lending', 'term-overnight', '2026-10-14T08:55:00', 17, 'Activated'],
  ['zcb', 'ntb-182', '2026-10-16T13:10:00', 22, 'Activated'],
  ['repo', 'cbn-slf', '2026-10-19T09:30:00', 6, 'Activated'],
  ['fund', 'fund-money-market', '2026-10-21T15:45:00', 14, 'Activated'],
  ['equity', 'eq-ordinary', '2026-10-23T10:05:00', 19, 'Activated'],
  ['bond', 'fgn-2034', '2026-10-26T12:20:00', 9, 'Activated'],
  ['deposit', 'cbn-sdf', '2026-10-27T09:48:00', 11, 'Rejected', 'BO Authorizer', 'Settlement dates fall on a public holiday. Correct the file and upload it again.'],
  ['deposit', 'term-90', '2026-10-28T16:12:00', 27, 'Pending', 'Internal Control', 'Waiting for the counterparty limits to be confirmed by Risk.'],
  ['promissory-note', 'cp-mtn-180', '2026-10-29T11:36:00', 15, 'Rejected', 'Management Sign-off', 'Exceeds the approved programme size for this issuer.'],
  ['zcb', 'ntb-364', '2026-10-30T10:18:00', 36, 'Pending', 'BO Authorizer', 'Two deals are missing the counterparty settlement account.'],
  ['fee', 'fee-brokerage', '2026-10-31T14:02:00', 5, 'Submitted', 'Management Sign-off'],
  ['lending', 'term-30', '2026-11-02T09:22:00', 13, 'Submitted', 'Internal Control'],
  ['zcb', 'ntb-91', '2026-11-02T15:40:00', 40, 'Submitted', 'BO Authorizer'],
  ['bond', 'fgn-2029', '2026-11-03T08:47:00', 21, 'Submitted', 'FO Input'],
];

const plusMinutes = (iso, m) => new Date(new Date(iso).getTime() + m * 60e3).toISOString();

let historySeq = 0;
const entry = (action, by, at, note) => ({ id: `h${++historySeq}`, action, by, at, ...(note ? { note } : {}) });

function seedHistory(uploadedBy, submittedAt, status, queue, reason) {
  const at = new Date(submittedAt).toISOString();
  const out = [entry(`Submitted to ${BATCH_QUEUES[0]}`, uploadedBy, at)];
  const reached = status === 'Activated' ? BATCH_QUEUES.length : BATCH_QUEUES.indexOf(queue);
  let t = at;
  for (let i = 0; i < reached; i++) {
    t = plusMinutes(t, 95 + i * 140);
    out.push(entry(`Approved at ${BATCH_QUEUES[i]}`, APPROVERS[BATCH_QUEUES[i]], t));
  }
  if (status === 'Activated') out.push(entry('Activated', APPROVERS[LAST_QUEUE], t));
  if (status === 'Pending') out.push(entry(`Pended at ${queue}`, APPROVERS[queue], plusMinutes(t, 70), reason));
  if (status === 'Rejected') out.push(entry(`Rejected at ${queue}`, APPROVERS[queue], plusMinutes(t, 70), reason));
  return out;
}

const make = ({ ref, productId, subTypeId, dealCount, dealSeed, deals, fileName, uploadedBy, submittedAt, status, queue, history }) => {
  const product = findProduct(productId);
  const sub = findSubProduct(productId, subTypeId);
  return {
    id: ref,
    ref,
    productId,
    product: product?.name ?? productId,
    subTypeId,
    subType: sub?.name ?? subTypeId,
    currency: sub?.currency ?? 'NGN',
    dealCount,
    dealSeed,
    ...(deals ? { deals } : {}),
    fileName,
    uploadedBy,
    submittedAt,
    status,
    queue,
    history,
  };
};

const FIRST_REF = 8375;
const SEED = SEED_ROWS.map(([productId, subTypeId, submitted, dealCount, status, queue = null, reason], i) => {
  const ref = `BTCH${FIRST_REF + i}`;
  const uploadedBy = UPLOADERS[i % UPLOADERS.length];
  const submittedAt = new Date(submitted).toISOString();
  return make({
    ref,
    productId,
    subTypeId,
    dealCount,
    dealSeed: (FIRST_REF + i) * 7919,
    fileName: `${ref.toLowerCase()}-${productId}.xlsx`,
    uploadedBy,
    submittedAt,
    status,
    queue: status === 'Activated' ? null : queue,
    history: seedHistory(uploadedBy, submitted, status, queue, reason),
  });
}).reverse(); // newest first

/* ---------- store ---------- */

let state = SEED;
const listeners = new Set();
const set = (next) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const now = () => new Date().toISOString();
const patch = (ref, fn) => set(state.map((b) => (b.ref === ref ? fn(b) : b)));

export const useBatches = () => useSyncExternalStore(subscribe, () => state);
export const findBatch = (ref) => state.find((b) => b.ref === ref);

// The reference the next upload gets (shown on the upload page before it's submitted)
export const nextBatchRef = () => `BTCH${Math.max(FIRST_REF - 1, ...state.map((b) => Number(b.ref.slice(4)) || 0)) + 1}`;

export const isInWorkflow = (b) => IN_WORKFLOW.includes(b.status);
export const previousQueue = (b) => {
  const i = BATCH_QUEUES.indexOf(b.queue);
  return i > 0 ? BATCH_QUEUES[i - 1] : null;
};
export const nextQueue = (b) => {
  const i = BATCH_QUEUES.indexOf(b.queue);
  return i >= 0 && i < BATCH_QUEUES.length - 1 ? BATCH_QUEUES[i + 1] : null;
};

// totals across the batch's deals (all deals in a batch share the sub-type's currency)
export const batchTotals = (b) => dealsOf(b).reduce((t, d) => ({ start: t.start + d.startAmount, balance: t.balance + d.balanceAmount }), { start: 0, balance: 0 });

// A file the browser can't read (.xlsx): its deal count (5–40) comes from the file size
const dealCountForFile = (size) => 5 + (Math.max(0, Math.floor(size)) % 36);

export const batchesStore = {
  getAll: () => state,
  get: findBatch,

  // Upload: saved as Submitted in the first queue, with the deals as checked on the upload page
  submit({ productId, subTypeId, file, deals }) {
    const ref = nextBatchRef();
    const at = now();
    const batch = make({
      ref,
      productId,
      subTypeId,
      dealCount: deals.length,
      dealSeed: 0,
      deals: deals.map((d, i) => ({ ...d, id: `${i + 1}-${d.ref}`, product: d.product || findProduct(productId)?.name || '' })),
      fileName: file.name,
      uploadedBy: CURRENT_USER.name,
      submittedAt: at,
      status: 'Submitted',
      queue: BATCH_QUEUES[0],
      history: [entry(`Submitted to ${BATCH_QUEUES[0]}`, CURRENT_USER.name, at)],
    });
    set([batch, ...state]);
    return batch;
  },

  // Moves to the next queue; at the last queue the batch is activated, leaves the workflow and its deals join
  // Deals as single, Activated deals (dealsStore.addFromBatch)
  approve(ref) {
    let result = null;
    patch(ref, (b) => {
      const next = nextQueue(b);
      const approved = entry(`Approved at ${b.queue}`, CURRENT_USER.name, now());
      result = next ? { activated: false, queue: next } : { activated: true, queue: null, batch: b };
      if (next) return { ...b, status: 'Submitted', queue: next, history: [...b.history, approved] };
      return { ...b, status: 'Activated', queue: null, history: [...b.history, approved, entry('Activated', CURRENT_USER.name, now())] };
    });
    if (result?.activated) result.added = dealsStore.addFromBatch(result.batch, dealsOf(result.batch));
    return result;
  },

  // Stays in its queue as Pending
  pend(ref, reason) {
    patch(ref, (b) => ({ ...b, status: 'Pending', history: [...b.history, entry(`Pended at ${b.queue}`, CURRENT_USER.name, now(), reason)] }));
  },

  // Final
  reject(ref, reason) {
    patch(ref, (b) => ({ ...b, status: 'Rejected', history: [...b.history, entry(`Rejected at ${b.queue}`, CURRENT_USER.name, now(), reason)] }));
  },
};

/* ---------- Home › Workflow ---------- */

// [{ id, category: 'batch', ref, product, from, to, user, submitted, status }] for batches still in the workflow
export const batchWorkflowTasks = (batches) =>
  batches.filter(isInWorkflow).map((b) => ({
    id: `batch-${b.ref}`,
    category: 'batch',
    ref: b.ref,
    product: `${b.product} · ${b.subType}`,
    from: previousQueue(b) ?? '—',
    to: b.queue,
    user: b.uploadedBy,
    submitted: b.submittedAt,
    status: b.status,
  }));

/* ---------- Business Process › Workflow History › Batched Deal ---------- */

export const BATCH_STATUSES = ['Submitted', 'Pending', 'Rejected', 'Activated'];
// where the batch is now: its queue, or Finished once Activated
export const whereNow = (b) => (b.status === 'Activated' ? 'Finished' : (b.queue ?? '—'));
export const batchHistoryRow = (b) => ({
  id: b.ref,
  ref: b.ref,
  product: b.product,
  subType: b.subType,
  event: 'Batch Deal Approval',
  originator: b.uploadedBy,
  deals: b.dealCount,
  startAmount: batchTotals(b).start,
  currency: b.currency,
  whereNow: whereNow(b),
  submittedAt: b.submittedAt,
  status: b.status,
  path: batchPath(b.ref),
});

// Rows for a file the browser can't read (.xlsx): generated from its size, like a seeded batch
export function sampleDealsForFile({ productId, subTypeId, name, size }) {
  const sub = findSubProduct(productId, subTypeId);
  const fake = { ref: name, dealSeed: (size * 7919) >>> 0, dealCount: dealCountForFile(size), productId, product: findProduct(productId)?.name ?? '', currency: sub?.currency ?? 'NGN', submittedAt: now() };
  return dealsOf(fake);
}

// sub-types offered on the upload page for a deal type
export const subTypeOptions = (productId) => subProductsFor(productId).map((s) => ({ value: s.id, label: s.name }));
