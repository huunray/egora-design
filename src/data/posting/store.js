/*
 * Posting — the store and every action (spec §7–§13). Mock data in the browser until the posting service exists.
 * Each action takes the acting user's name; a result with `error` changes nothing.
 * Maker and checker: whoever raised a record never approves it (PST-004).
 */
import { useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createStore } from '../messaging/common.js';
import { CURRENT_USER } from '../mockData.js';
import { todayIso } from '../../utils/format.js';
import { BOOK_OF, PEOPLE, SUSPENSE, accountOf, fmtAmt, fmtDate } from './reference.js';
import { attrsPick, debitTotal, ensureRelease, findings, generate, round2, ruleIdFor, validateEvent, validateManual } from './engine.js';
import { seedEvents, seedJournals, seedRules } from './seed.js';

const now = () => {
  const d = new Date();
  return `${todayIso()}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
};
export const businessDate = () => todayIso();

function seed() {
  const events = seedEvents();
  const rules = seedRules();
  const { journals, batches } = seedJournals(events, rules);
  return { events, rules, journals, batches, seq: { jnl: 517, mj: 32, gl: 30000 } };
}
export const postingStore = createStore(seed());
export const usePosting = () => useSyncExternalStore(postingStore.subscribe, postingStore.get);
const S = () => postingStore.get();
const put = (patch) => postingStore.set((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));

/* ---------- who is acting ---------- */
// the signed-in user (top bar). For the demonstration, `?as=approver` on a record's address acts as the financial controller.
export function usePostingUser() {
  const [params] = useSearchParams();
  return params.get('as') === 'approver' ? PEOPLE.APPROVER : CURRENT_USER.name;
}
export const ownMessage = 'You raised this, so you cannot approve it. (PST-004)';

/* ---------- lookups ---------- */
export const findEvent = (key) => S().events.find((e) => e.key === key) ?? null;
export const activeRuleFor = (key, s = S()) => s.rules.find((r) => r.event === key && r.state === 'ACTIVE') ?? null;
export const ruleUid = (r) => `${r.id}@${r.version}`;
export const findRule = (id, version, s = S()) => {
  const all = s.rules.filter((r) => r.id === id);
  if (version) return all.find((r) => r.version === version) ?? null;
  return all.find((r) => r.state === 'ACTIVE') ?? all.find((r) => r.state === 'PENDING') ?? all.find((r) => r.state === 'DRAFT') ?? all[0] ?? null;
};
export const rulesOf = (key, s = S()) => s.rules.filter((r) => r.event === key);
export const usedBy = (key, s = S()) => s.rules.filter((r) => r.event === key && r.state !== 'RETIRED').length;
export const findJournal = (id) => S().journals.find((j) => j.id === id) ?? null;
export const findBatch = (id) => S().batches.find((b) => b.id === id) ?? null;
export const sampleOf = (event) => ({ ref: event?.ref ?? '', ccy: event?.ccy ?? 'NGN', amounts: Object.fromEntries((event?.amounts ?? []).map((a) => [a.name, Number(a.sample)])) });
export const journalTotal = (j) => debitTotal(j.lines);
export const isException = (j) => j.status === 'Failed' || j.status === 'Held in suspense';

/* ---------- menu badges ---------- */
export const usePendingEvents = () => usePosting().events.filter((e) => e.status === 'Pending approval' || e.pend).length;
export const usePendingRules = () => usePosting().rules.filter((r) => r.state === 'PENDING').length;
export const usePendingJournals = () => usePosting().journals.filter((j) => j.status === 'Pending approval').length;
export const useOpenExceptions = () => usePosting().journals.filter(isException).length;

const log = (who, what) => ({ when: now(), who, what });
const patchEvent = (key, fn) => put((s) => ({ events: s.events.map((e) => (e.key === key ? fn(e) : e)) }));
const patchRule = (uid, fn) => put((s) => ({ rules: s.rules.map((r) => (ruleUid(r) === uid ? fn(r) : r)) }));
const patchJournal = (id, fn) => put((s) => ({ journals: s.journals.map((j) => (j.id === id ? fn(j) : j)) }));
const cleanAmounts = (amounts) => amounts.map((a) => ({ name: a.name.trim(), label: a.label.trim(), sample: Number(a.sample) }));

/* =====================================================================================================
 * Posting events (§7)
 * ===================================================================================================== */
export const eventActions = {
  create(v, user) {
    const errors = validateEvent(v, { events: S().events, rules: S().rules, editing: false });
    if (Object.keys(errors).length) return { errors };
    const ev = { key: v.key, label: v.label.trim(), module: v.module, product: v.product, ...attrsPick(v), amounts: cleanAmounts(v.amounts), ref: v.ref.trim(), ccy: 'NGN', status: 'Pending approval', pend: null, by: user, log: [log(user, 'Defined and sent for approval')] };
    put((s) => ({ events: [ev, ...s.events] }));
    return { ok: true, key: ev.key };
  },
  // a returned event is resubmitted as it stands; an active one holds the change as pending until approved
  edit(v, user) {
    const errors = validateEvent(v, { events: S().events, rules: S().rules, editing: true });
    if (Object.keys(errors).length) return { errors };
    const next = { label: v.label.trim(), module: v.module, product: v.product, ...attrsPick(v), amounts: cleanAmounts(v.amounts), ref: v.ref.trim() };
    patchEvent(v.key, (e) =>
      e.status === 'Active'
        ? { ...e, pend: { ...next, by: user, when: now() }, log: [log(user, 'Change proposed and sent for approval'), ...e.log] }
        : { ...e, ...next, status: 'Pending approval', by: user, returnReason: '', log: [log(user, 'Edited and sent for approval again'), ...e.log] }
    );
    return { ok: true };
  },
  approve(key, user) {
    const e = findEvent(key);
    const maker = e.pend ? e.pend.by : e.by;
    if (maker === user) return { error: ownMessage };
    patchEvent(key, (x) => (x.pend ? { ...x, ...x.pend, by: x.by, pend: null, log: [log(user, 'Change approved'), ...x.log] } : { ...x, status: 'Active', log: [log(user, 'Approved'), ...x.log] }));
    return { ok: true };
  },
  return(key, reason, user) {
    if (!reason.trim()) return { error: 'Reason is required. (PST-009)' };
    const e = findEvent(key);
    const maker = e.pend ? e.pend.by : e.by;
    if (maker === user) return { error: ownMessage };
    patchEvent(key, (x) => (x.pend ? { ...x, pend: null, log: [log(user, `Change returned: ${reason.trim()}`), ...x.log] } : { ...x, status: 'Returned', returnReason: reason.trim(), log: [log(user, `Returned: ${reason.trim()}`), ...x.log] }));
    return { ok: true };
  },
};

/* =====================================================================================================
 * Posting rules (§8)
 * ===================================================================================================== */
export const ruleActions = {
  // save the wizard's draft (each Continue); gives a new rule its id
  saveDraft(draft, user) {
    if (!draft.id) {
      const id = ruleIdFor(draft.event, S().rules.map((r) => r.id));
      const rec = { ...draft, id, state: 'DRAFT', author: user, log: [log(user, 'Draft started')] };
      put((s) => ({ rules: [rec, ...s.rules] }));
      return { ok: true, rule: rec };
    }
    patchRule(ruleUid(draft), (r) => ({ ...r, ...draft, state: 'DRAFT' }));
    return { ok: true, rule: draft };
  },
  submit(draft, sample, user) {
    const event = findEvent(draft.event);
    const other = S().rules.find((r) => r.event === draft.event && r.state === 'ACTIVE' && ruleUid(r) !== ruleUid(draft));
    const f = findings(draft, event, sample, other);
    if (f.blocking) return { error: 'Fix the blocking findings first.' };
    const saved = this.saveDraft(draft, user).rule;
    patchRule(ruleUid(saved), (r) => ({ ...r, state: 'PENDING', author: user, simulation: { ref: sample.ref, amounts: { ...sample.amounts } }, log: [log(user, `Version ${r.version} submitted for approval`), ...r.log] }));
    return { ok: true, rule: saved };
  },
  approve(uid, user) {
    const r = S().rules.find((x) => ruleUid(x) === uid);
    if (r.author === user) return { error: ownMessage };
    put((s) => ({
      rules: s.rules.map((x) => {
        if (ruleUid(x) === uid) return { ...x, state: 'ACTIVE', log: [log(user, `Approved; active from ${fmtDate(x.effective)}`), ...x.log] };
        if (x.event === r.event && x.state === 'ACTIVE') return { ...x, state: 'RETIRED', log: [log(user, `Retired by ${r.id} v${r.version}`), ...x.log] };
        return x;
      }),
    }));
    return { ok: true, message: `Rule approved and active from ${fmtDate(r.effective)}.` };
  },
  return(uid, reason, user) {
    if (!reason.trim()) return { error: 'Reason is required. (PST-009)' };
    const r = S().rules.find((x) => ruleUid(x) === uid);
    if (r.author === user) return { error: ownMessage };
    patchRule(uid, (x) => ({ ...x, state: 'DRAFT', returnReason: reason.trim(), log: [log(user, `Returned: ${reason.trim()}`), ...x.log] }));
    return { ok: true };
  },
  // copy, raise the version, draft; refused while another version is a draft or pending
  newVersion(uid, user) {
    const r = S().rules.find((x) => ruleUid(x) === uid);
    if (S().rules.some((x) => x.id === r.id && (x.state === 'DRAFT' || x.state === 'PENDING'))) return { error: `${r.id} already has a draft or pending version.` };
    const top = Math.max(...S().rules.filter((x) => x.id === r.id).map((x) => Math.floor(Number(x.version))));
    const copy = ensureRelease({ ...structuredClone(r), version: `${top + 1}.0`, state: 'DRAFT', effective: businessDate(), simulation: null, returnReason: '', author: user, log: [log(user, `Version ${top + 1}.0 started from v${r.version}`)] });
    put((s) => ({ rules: [copy, ...s.rules] }));
    return { ok: true, rule: copy };
  },
};

/* =====================================================================================================
 * Journals (§10)
 * ===================================================================================================== */
const nextJnl = () => {
  const n = S().seq.jnl + 1;
  put((s) => ({ seq: { ...s.seq, jnl: n } }));
  return `JNL-${String(n).padStart(6, '0')}`;
};
const nextMj = () => {
  const n = S().seq.mj + 1;
  put((s) => ({ seq: { ...s.seq, mj: n } }));
  return `MJ-${String(n).padStart(6, '0')}`;
};
const baseJournal = (extra) => ({ deal: '—', event: 'Manual journal', eventKey: '', rule: '—', ruleVersion: '', group: '', book: '', amounts: null, batch: '', glref: '', why: null, err: '', of: '', src: '—', ...extra });

export const journalActions = {
  createManual(v, user) {
    const errors = validateManual(v, businessDate());
    if (Object.keys(errors).length) return { errors };
    const id = nextMj();
    const j = baseJournal({
      id,
      kind: 'Manual',
      date: v.date,
      lines: v.lines.map((l) => ({ side: l.side, account: l.account, amount: round2(Number(l.amount)), narr: v.narrative.trim() })),
      status: 'Pending approval',
      by: user,
      why: { reason: v.reason, ref: v.ref.trim(), narrative: v.narrative.trim() },
      hist: [log(user, 'Raised and sent for approval')],
    });
    put((s) => ({ journals: [j, ...s.journals] }));
    return { ok: true, id };
  },
  approve(id, user) {
    const j = findJournal(id);
    if (j.by === user) return { error: ownMessage };
    patchJournal(id, (x) => ({ ...x, status: 'Ready', hist: [log(user, 'Approved; Ready'), ...x.hist] }));
    // a held entry is released with its approved correction, so the amount leaves suspense when both post
    if (j.kind === 'Correction' && j.of) patchJournal(j.of, (x) => (x.status === 'Held in suspense' ? { ...x, status: 'Ready', err: '', hist: [log(user, `Released with correction ${id}`), ...x.hist] } : x));
    return { ok: true };
  },
  reject(id, reason, user) {
    if (!reason.trim()) return { error: 'Reason is required. (PST-009)' };
    const j = findJournal(id);
    if (j.by === user) return { error: ownMessage };
    patchJournal(id, (x) => ({ ...x, status: 'Rejected', why: { ...(x.why ?? {}), rejected: reason.trim() }, hist: [log(user, `Rejected: ${reason.trim()}`), ...x.hist] }));
    return { ok: true };
  },
  withdraw(id, user) {
    patchJournal(id, (x) => ({ ...x, status: 'Rejected', hist: [log(user, 'Withdrawn by the maker'), ...x.hist] }));
    return { ok: true };
  },
  reverse(id, reason, user) {
    const j = findJournal(id);
    if (S().journals.some((x) => x.kind === 'Reversal' && x.of === id && x.status !== 'Rejected') || j.status === 'Reversed') return { error: 'This journal is already reversed or has a reversal waiting. (PST-007)' };
    if (!reason.trim()) return { error: 'Reason is required. (PST-009)' };
    const nid = nextJnl();
    const r = baseJournal({
      ...j,
      id: nid,
      kind: 'Reversal',
      date: businessDate(),
      lines: j.lines.map((l) => ({ ...l, side: l.side === 'Debit' ? 'Credit' : 'Debit', narr: `Reversal of ${id}` })),
      status: 'Pending approval',
      batch: '',
      glref: '',
      err: '',
      by: user,
      why: { reason: 'Reversal', ref: id, narrative: reason.trim() },
      of: id,
      hist: [log(user, `Reversal of ${id} raised and sent for approval`)],
    });
    put((s) => ({ journals: [r, ...s.journals] }));
    patchJournal(id, (x) => ({ ...x, hist: [log(user, `Reversal ${nid} raised`), ...x.hist] }));
    return { ok: true, id: nid };
  },
  // Failed → Ready once the cause is fixed; lines are rebuilt from the event's active rule when it has changed
  retry(id, user) {
    const j = findJournal(id);
    let lines = j.lines;
    const rule = j.eventKey ? activeRuleFor(j.eventKey) : null;
    if (rule && j.amounts) {
      const g = generate(rule.entries, { ref: j.deal, amounts: j.amounts, ccy: 'NGN' }).find((x) => x.g === j.group);
      if (g) lines = g.lines.map((l) => ({ side: l.dc === 'D' ? 'Debit' : 'Credit', account: l.code, amount: l.amount, narr: l.narr }));
    }
    const closed = lines.find((l) => accountOf(l.account)?.status !== 'Active');
    if (closed) return { error: `GL account ${closed.account} is closed in the general ledger. (PST-006)` };
    patchJournal(id, (x) => ({ ...x, lines, rule: rule?.id ?? x.rule, ruleVersion: rule?.version ?? x.ruleVersion, status: 'Ready', err: '', batch: '', hist: [log(user, 'Retried; Ready'), ...x.hist] }));
    return { ok: true };
  },
  // the correcting entry a held journal needs under a rule: debit Suspense, credit the rule's non-cash accounts
  correctionLines(id, ruleId) {
    const j = findJournal(id);
    const rule = findRule(ruleId);
    if (!rule) return [];
    const groups = generate(rule.entries, { ref: j.deal, amounts: j.amounts ?? {}, ccy: 'NGN' });
    const credits = groups.flatMap((g) => g.lines.filter((l) => l.dc === 'C' && l.res !== 'NOSTRO'));
    const total = round2(credits.reduce((t, l) => t + l.amount, 0));
    return [{ side: 'Debit', account: SUSPENSE, amount: total, narr: `${j.deal} out of suspense` }, ...credits.map((l) => ({ side: 'Credit', account: l.code, amount: l.amount, narr: l.narr }))];
  },
  resolve(id, ruleId, user) {
    const j = findJournal(id);
    if (!ruleId) return { error: 'Choose the posting rule that should have applied.' };
    if (S().journals.some((x) => x.kind === 'Correction' && x.of === id && x.status === 'Pending approval')) return { error: `A correction for ${id} is already waiting for approval.` };
    const rule = findRule(ruleId);
    const lines = this.correctionLines(id, ruleId);
    const nid = nextJnl();
    const c = baseJournal({
      id: nid,
      kind: 'Correction',
      date: businessDate(),
      deal: j.deal,
      event: j.event,
      eventKey: j.eventKey,
      rule: rule.id,
      ruleVersion: rule.version,
      book: j.book,
      lines,
      status: 'Pending approval',
      by: user,
      why: { reason: 'Correction', ref: id, narrative: `Moves ${j.deal} out of suspense under ${rule.id}` },
      of: id,
      src: j.src,
      hist: [log(user, `Correction of ${id} under ${rule.id} raised and sent for approval`)],
    });
    put((s) => ({ journals: [c, ...s.journals] }));
    patchJournal(id, (x) => ({ ...x, hist: [log(user, `Correction ${nid} raised under ${rule.id}`), ...x.hist] }));
    return { ok: true, id: nid };
  },
};

/* =====================================================================================================
 * GL hand-off (§11)
 * ===================================================================================================== */
const batchIdFor = (date) => {
  const base = `GLB-${date.replaceAll('-', '')}`;
  const taken = S().batches.map((b) => b.id);
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
};
export const handoffActions = {
  create(ids, user) {
    if (!ids.length) return { error: 'Select at least one journal.' };
    const picked = S().journals.filter((j) => ids.includes(j.id) && j.status === 'Ready');
    if (!picked.length) return { error: 'There are no Ready journals to send. (PST-010)' };
    const id = batchIdFor(businessDate());
    const total = round2(picked.reduce((t, j) => t + journalTotal(j), 0));
    const b = { id, createdBy: user, createdAt: now(), journals: picked.map((j) => j.id), n: picked.length, total, status: 'Created', sentBy: '', sentAt: '', ack: 0, refused: 0 };
    put((s) => ({
      batches: [b, ...s.batches],
      journals: s.journals.map((j) => (b.journals.includes(j.id) ? { ...j, status: 'In batch', batch: id, hist: [log(user, `Added to ${id}`), ...j.hist] } : j)),
    }));
    return { ok: true, id, message: `${id} created with ${b.n} journal${b.n === 1 ? '' : 's'}. Send it when you are ready.` };
  },
  cancel(id, user) {
    const b = findBatch(id);
    if (b.status !== 'Created') return { error: 'A batch that has been sent cannot be cancelled.' };
    put((s) => ({
      batches: s.batches.map((x) => (x.id === id ? { ...x, status: 'Cancelled' } : x)),
      journals: s.journals.map((j) => (b.journals.includes(j.id) && j.status === 'In batch' ? { ...j, status: 'Ready', batch: '', hist: [log(user, `${id} cancelled; Ready again`), ...j.hist] } : j)),
    }));
    return { ok: true };
  },
  // hand the batch to the general ledger; its answer comes back a moment later, journal by journal
  send(id, user) {
    const b = findBatch(id);
    if (b.status !== 'Created') return { error: 'This batch has already been sent.' };
    const at = now();
    put((s) => ({
      batches: s.batches.map((x) => (x.id === id ? { ...x, status: 'Sent', sentBy: user, sentAt: at } : x)),
      journals: s.journals.map((j) => (b.journals.includes(j.id) ? { ...j, hist: [log(user, `Sent in ${id}`), ...j.hist] } : j)),
    }));
    setTimeout(() => acknowledge(id), 1500);
    return { ok: true, message: `${id} sent: ${b.n} journal${b.n === 1 ? '' : 's'}, ${fmtAmt(b.total)} debit total.` };
  },
};
function acknowledge(id) {
  const b = findBatch(id);
  let seq = S().seq.gl;
  let refused = 0;
  const posted = [];
  const journals = S().journals.map((j) => {
    if (!b.journals.includes(j.id)) return j;
    const closed = j.lines.find((l) => accountOf(l.account)?.status !== 'Active');
    if (closed) {
      refused += 1;
      return { ...j, status: 'Failed', err: `GL account ${closed.account} is closed in the general ledger. (PST-006)`, hist: [log('General ledger', `Refused in batch ${id}`), ...j.hist] };
    }
    seq += 1;
    const glref = `CB${String(seq).padStart(8, '0')}`;
    posted.push(j);
    return { ...j, status: 'Posted', glref, hist: [log('General ledger', `Posted, ledger reference ${glref}`), ...j.hist] };
  });
  // an approved reversal that posts reverses its original
  const reversed = posted.filter((j) => j.kind === 'Reversal' && j.of).map((j) => j.of);
  put((s) => ({
    seq: { ...s.seq, gl: seq },
    journals: journals.map((j) => (reversed.includes(j.id) ? { ...j, status: 'Reversed', hist: [log('General ledger', 'Reversed by an approved reversal'), ...j.hist] } : j)),
    batches: s.batches.map((x) => (x.id === id ? { ...x, status: refused ? `Acknowledged with ${refused} refusal${refused === 1 ? '' : 's'}` : 'Acknowledged', ack: b.n - refused, refused } : x)),
  }));
}

export { BOOK_OF };
