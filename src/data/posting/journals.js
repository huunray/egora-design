/*
 * Posting › Journals (22 Dec 2026, from the user's screenshots): every journal, one per accounting book an event
 * posted in, plus manual journals and reversals. A journal is posted once and never edited: a mistake is fixed by a
 * reversal (the same lines, sides swapped). Manual journals and reversals wait for a second person (Home › My Work).
 * Built from the event log (eventLog.js → simulate.js) so the event, its journals and the balances agree.
 * Mock data in the browser until the posting service exists.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { CURRENT_USER } from '../mockData.js';
import { formatDay, todayIso } from '../../utils/format.js';
import { getAccounting } from '../accounting.js';
import { findAccEvent, glName, tradingBookName } from '../accEvents.js';
import { allTradingBooks } from '../tradingBooks.js';
import { eventLogSnapshot } from './eventLog.js';
import { POSTING_BASE } from './reference.js';

export const JOURNALS_PATH = `${POSTING_BASE}/journals`;
export const JOURNAL_NEW_PATH = `${JOURNALS_PATH}/new`;
export const jnlPath = (id) => `${JOURNALS_PATH}/${encodeURIComponent(id)}`;
// Posted = waiting for a hand-off batch; In a batch = in a batch not yet answered; In the GL = the ledger acknowledged it
export const JNL_STATUSES = ['Posted', 'Pending approval', 'In a batch', 'In the GL', 'Rejected'];
export const JNL_TONE = { Posted: 'green', 'Pending approval': 'amber', 'In a batch': 'blue', 'In the GL': 'green', Rejected: 'red' };
const OTHER = 'Femi Adeyemi'; // the second person who raised the seeded manual journal

const round2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const nowStamp = () => {
  const d = new Date();
  return `${todayIso()}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
};
export const jnlWhen = (j) => `${formatDay(j.at.slice(0, 10))} ${j.at.slice(11, 16)}`;
export const debitsOf = (j) => round2(j.lines.filter((l) => l.side === 'Dr').reduce((t, l) => t + Number(l.amount || 0), 0));
export const creditsOf = (j) => round2(j.lines.filter((l) => l.side === 'Cr').reduce((t, l) => t + Number(l.amount || 0), 0));

/* ---------- names ---------- */
export const accBookOf = (id) => getAccounting().books.find((b) => b.id === id) ?? null;
export const accBookName = (id) => accBookOf(id)?.name ?? id ?? '—';
export const tbName = (id) => (id ? tradingBookName(id) : '—');
export const tbDesk = (id) => (allTradingBooks() ?? []).find((b) => b.id === id)?.businessActivity ?? '';
// what the Source column shows: the event's name over "event · deal", or the manual journal / reversal
export const sourceTitle = (j) => (j.kind === 'event' ? findAccEvent(j.event)?.name ?? j.event : j.kind === 'reversal' ? `Reversal of ${j.of}` : 'Manual journal');
export const sourceSub = (j) => [j.kind === 'event' ? findAccEvent(j.event)?.name ?? j.event : j.narration, j.deal].filter(Boolean).join(' · ');

/* ---------- seed: the event log's built books, oldest first ---------- */
// statuses by age: the oldest have reached the general ledger, the next sit in hand-off batches, the newest are
// posted and waiting for a batch
function seed() {
  const out = [];
  let n = 4100;
  const events = [...eventLogSnapshot()].reverse();
  events.forEach((e, i) => out.push(...fromEvent(e, () => `JNL-${String(++n).padStart(6, '0')}`, i < 4 ? 'In the GL' : i < 7 ? 'In a batch' : 'Posted')));
  // one manual journal keyed by someone else, waiting for the signed-in user
  out.push({
    id: `JNL-${String(++n).padStart(6, '0')}`,
    kind: 'manual',
    at: `${todayIso()}T10:42:00`,
    book: out.find((j) => accBookName(j.book) === 'Bond_OCI')?.book ?? out[0]?.book,
    tradingBook: out.find((j) => accBookName(j.book) === 'Bond_OCI')?.tradingBook ?? out[0]?.tradingBook,
    deal: 'FI2026/0000020',
    narration: 'Correct accrued interest on FI2026/0000020',
    lines: [
      { side: 'Dr', gl: '16100', amount: 125000 },
      { side: 'Cr', gl: '40100', amount: 125000 },
    ],
    status: 'Pending approval',
    by: OTHER,
  });
  return out.reverse();
}

// an event's journals: one per accounting book where the engine built one (held ones wait for approval)
function fromEvent(e, nextId, status = 'Posted') {
  return e.sim.books
    .filter((b) => b.result === 'Journal built' || b.result === 'Held for approval')
    .map((b) => ({
      id: nextId(),
      kind: 'event',
      at: e.at,
      book: b.book.id,
      tradingBook: e.tradingBook,
      deal: e.deal,
      event: e.event,
      eventId: e.id,
      source: e.source,
      rule: b.rule?.id ?? '',
      lines: b.lines.map((l) => ({ side: l.side, gl: l.code, amount: l.amount })),
      status: b.result === 'Held for approval' ? 'Pending approval' : status,
      by: 'Egora',
    }));
}

/* ---------- store ---------- */
let state = null;
const get = () => (state ??= seed());
const subs = new Set();
const subscribe = (fn) => (subs.add(fn), () => subs.delete(fn));
const set = (next) => {
  state = next;
  subs.forEach((fn) => fn());
};
const notify = () => subs.forEach((fn) => fn());
export const useJournals = () => useSyncExternalStore(subscribe, get);
export const journalsSnapshot = get;
export const findJnl = (id) => get().find((j) => j.id === id) ?? null;
const nextId = () => `JNL-${String(Math.max(...get().map((j) => Number(j.id.slice(4)))) + 1).padStart(6, '0')}`;
const patch = (id, fn) => set(get().map((j) => (j.id === id ? fn(j) : j)));
const me = () => CURRENT_USER.name;

export const canReverse = (j) => j.status !== 'Pending approval' && j.status !== 'Rejected' && j.kind !== 'reversal' && !j.reversedBy;
export const canDecide = (j) => j.status === 'Pending approval' && j.by !== me();

export const jnlActions = {
  // the journals of an event posted by hand (Post an event)
  fromEvent(e) {
    let n = Math.max(...get().map((j) => Number(j.id.slice(4))));
    const out = fromEvent(e, () => `JNL-${String(++n).padStart(6, '0')}`);
    set([...[...out].reverse(), ...get()]);
    return out;
  },
  createManual(v) {
    const j = {
      id: nextId(),
      kind: 'manual',
      at: nowStamp(),
      book: v.book,
      tradingBook: v.tradingBook,
      deal: v.deal.trim(),
      narration: v.narration.trim(),
      lines: v.lines.map((l) => ({ side: l.side, gl: l.gl, amount: round2(l.amount) })),
      status: 'Pending approval',
      by: me(),
    };
    set([j, ...get()]);
    return j;
  },
  // a reversal: the same lines with the sides swapped, waiting for approval
  reverse(id, reason) {
    const o = findJnl(id);
    if (!o || !canReverse(o)) return { error: 'This journal cannot be reversed.' };
    if (!reason.trim()) return { error: 'Say why the journal is reversed.' };
    const j = {
      id: nextId(),
      kind: 'reversal',
      at: nowStamp(),
      book: o.book,
      tradingBook: o.tradingBook,
      deal: o.deal,
      narration: reason.trim(),
      of: o.id,
      lines: o.lines.map((l) => ({ ...l, side: l.side === 'Dr' ? 'Cr' : 'Dr' })),
      status: 'Pending approval',
      by: me(),
    };
    set([j, ...get().map((x) => (x.id === o.id ? { ...x, reversedBy: j.id } : x))]);
    return { id: j.id };
  },
  approve(id) {
    patch(id, (j) => ({ ...j, status: 'Posted', approvedBy: me() }));
  },
  reject(id, why) {
    const j = findJnl(id);
    patch(id, (x) => ({ ...x, status: 'Rejected', rejected: why.trim(), approvedBy: me() }));
    // a rejected reversal frees the original to be reversed again
    if (j?.kind === 'reversal') patch(j.of, (x) => ({ ...x, reversedBy: '' }));
  },
};

/* ---------- manual journal form ---------- */
export const blankEntry = (side = 'Dr') => ({ side, gl: '', amount: '' });
export function manualProblems(v) {
  const e = {};
  if (!v.book) e.book = 'Pick the accounting book.';
  if (!v.narration.trim()) e.narration = 'Say what the journal corrects.';
  v.lines.forEach((l, i) => {
    if (!l.gl) e[`gl-${i}`] = 'Pick a GL account.';
    if (!(Number(l.amount) > 0)) e[`amt-${i}`] = 'Enter an amount above zero.';
  });
  const d = round2(v.lines.filter((l) => l.side === 'Dr').reduce((t, l) => t + Number(l.amount || 0), 0));
  const c = round2(v.lines.filter((l) => l.side === 'Cr').reduce((t, l) => t + Number(l.amount || 0), 0));
  if (!v.lines.some((l) => l.side === 'Dr') || !v.lines.some((l) => l.side === 'Cr')) e.entries = 'A journal needs at least one debit and one credit.';
  else if (Math.abs(d - c) > 0.004) e.entries = 'Debits and credits must be equal.';
  return e;
}

/* ---------- read-only views ---------- */
// what counts in balances and results: posted journals (a pending or rejected one has not posted)
const counts = (j) => j.status === 'Posted' || j.status === 'In a batch' || j.status === 'In the GL';

// Balances by accounting book: the book's posted journals added up by GL account
export function balancesOf(journals, book) {
  const mine = journals.filter((j) => j.book === book && counts(j));
  const by = new Map();
  mine.forEach((j) =>
    j.lines.forEach((l) => {
      const r = by.get(l.gl) ?? { id: l.gl, gl: l.gl, name: glName(l.gl), dr: 0, cr: 0 };
      r[l.side === 'Dr' ? 'dr' : 'cr'] = round2(r[l.side === 'Dr' ? 'dr' : 'cr'] + Number(l.amount));
      by.set(l.gl, r);
    })
  );
  const rows = [...by.values()].sort((a, b) => a.gl.localeCompare(b.gl)).map((r) => ({ ...r, net: round2(r.dr - r.cr) }));
  return { rows, journals: mine.length, dr: round2(rows.reduce((t, r) => t + r.dr, 0)), cr: round2(rows.reduce((t, r) => t + r.cr, 0)) };
}

// Results by trading book: one line per trading book and accounting book, each standard measuring the result its way
// assets = 1xxxx except the nostro (cash); profit or loss = income less expense (4xxxx, 5xxxx); OCI reserve = 3xxxx
const isAsset = (gl) => gl.startsWith('1') && gl !== '10100';
const signed = (l) => (l.side === 'Dr' ? 1 : -1) * Number(l.amount);
export function resultsByTradingBook(journals) {
  const by = new Map();
  journals.filter(counts).forEach((j) => {
    const key = `${j.tradingBook}|${j.book}`;
    const r = by.get(key) ?? { id: key, tradingBook: j.tradingBook, book: j.book, journals: 0, asset: 0, pl: 0, oci: 0 };
    r.journals += 1;
    j.lines.forEach((l) => {
      if (isAsset(l.gl)) r.asset += signed(l);
      else if (l.gl.startsWith('4') || l.gl.startsWith('5')) r.pl -= signed(l);
      else if (l.gl.startsWith('3')) r.oci -= signed(l);
    });
    by.set(key, r);
  });
  return [...by.values()].map((r) => ({ ...r, asset: round2(r.asset), pl: round2(r.pl), oci: round2(r.oci) }));
}

/* ---------- Home › My Work: journals waiting for a second person ---------- */
export function useJournalTasks() {
  const js = useJournals();
  return useMemo(
    () =>
      js
        .filter((j) => j.status === 'Pending approval' && j.by !== me() && j.kind !== 'event')
        .map((j) => ({
          id: `jnl-${j.id}`,
          category: 'posting',
          ref: j.id,
          product: `${j.kind === 'reversal' ? 'Reversal' : 'Manual journal'} · ${accBookName(j.book)}`,
          from: 'Posting',
          to: 'Financial control',
          user: j.by,
          submitted: j.at,
          status: 'Submitted',
          path: jnlPath(j.id),
        })),
    [js]
  );
}
export const usePendingJnlCount = () => useJournals().filter((j) => j.status === 'Pending approval').length;

/* ---------- GL hand-off (22 Dec 2026): posted journals leave in batches, one batch per ledger ----------
 * A batch = { id, ledger (the accounting book's GAAP), journals (ids), at, by, status: Ready | Sent | Acknowledged,
 * sentAt, ref (the GL's acknowledgement) }. Sending marks it Sent; the GL's answer makes it Acknowledged and its
 * journals In the GL. A journal leaves a Ready batch back to Posted. */
export const HANDOFF_PATH = `${POSTING_BASE}/handoff`;
export const batchPath = (id) => `${HANDOFF_PATH}/${encodeURIComponent(id)}`;
export const BATCH_STATUSES = ['Ready', 'Sent', 'Acknowledged'];
export const BATCH_TONE = { Ready: 'amber', Sent: 'blue', Acknowledged: 'green' };
export const ledgerOf = (j) => accBookOf(j.book)?.gaap ?? 'Unknown';
export const batchFile = (b) => `EGORA_GL_${b.id}.csv`;
const pad = (n, w = 6) => String(n).padStart(w, '0');
const plusMin = (iso, m) => {
  const t = Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) + m;
  return `${iso.slice(0, 11)}${pad(Math.floor(t / 60) % 24, 2)}:${pad(t % 60, 2)}:00`;
};
// journal ids by ledger, in the order given
const byLedger = (list) => {
  const m = new Map();
  list.forEach((j) => m.set(ledgerOf(j), [...(m.get(ledgerOf(j)) ?? []), j]));
  return [...m.entries()];
};

let batches = null;
function seedBatches() {
  const oldest = [...get()].reverse();
  const out = [];
  let n = 40;
  let ack = 816;
  const make = (status) =>
    byLedger(oldest.filter((j) => j.status === (status === 'Ready' ? 'In a batch' : 'In the GL'))).forEach(([ledger, js]) => {
      const at = plusMin(js.reduce((m, j) => (j.at > m ? j.at : m), js[0].at), 2);
      out.push({ id: `GLB-${pad(++n)}`, ledger, journals: js.map((j) => j.id), at, by: me(), status, sentAt: status === 'Ready' ? '' : plusMin(at, 1), ref: status === 'Ready' ? '' : `GL-ACK-${pad(++ack, 5)}` });
    });
  make('Acknowledged');
  make('Ready');
  return out.reverse();
}
const getBatches = () => {
  get();
  return (batches ??= seedBatches());
};
export const useBatches = () => useSyncExternalStore(subscribe, getBatches);
export const findBatch = (id) => getBatches().find((b) => b.id === id) ?? null;
export const batchOfJnl = (id) => getBatches().find((b) => b.journals.includes(id)) ?? null;
export const batchJournals = (b, js = get()) => (b?.journals ?? []).map((id) => js.find((j) => j.id === id)).filter(Boolean);
export const batchTotals = (b, js = get()) => {
  const list = batchJournals(b, js);
  const dr = round2(list.reduce((t, j) => t + debitsOf(j), 0));
  const cr = round2(list.reduce((t, j) => t + creditsOf(j), 0));
  return { n: list.length, dr, cr, diff: round2(dr - cr) };
};
// posted journals not yet in a batch
export const waitingJournals = (js = get()) => js.filter((j) => j.status === 'Posted');
const setJ = (ids, status) => (state = get().map((j) => (ids.includes(j.id) ? { ...j, status } : j)));

export const batchActions = {
  // one Ready batch per ledger from the chosen waiting journals
  create(ids) {
    const chosen = get().filter((j) => ids.includes(j.id) && j.status === 'Posted');
    if (!chosen.length) return { error: 'Pick at least one posted journal.' };
    let n = Math.max(40, ...getBatches().map((b) => Number(b.id.slice(4))));
    const made = byLedger([...chosen].reverse()).map(([ledger, js]) => ({ id: `GLB-${pad(++n)}`, ledger, journals: js.map((j) => j.id), at: nowStamp(), by: me(), status: 'Ready', sentAt: '', ref: '' }));
    batches = [...[...made].reverse(), ...getBatches()];
    setJ(chosen.map((j) => j.id), 'In a batch');
    notify();
    return { made };
  },
  send(id) {
    batches = getBatches().map((b) => (b.id === id && b.status === 'Ready' ? { ...b, status: 'Sent', sentAt: nowStamp() } : b));
    notify();
  },
  // the general ledger's answer
  acknowledge(id) {
    const last = Math.max(816, ...getBatches().map((b) => Number(b.ref.slice(7)) || 0));
    const b = findBatch(id);
    if (!b || b.status !== 'Sent') return;
    batches = getBatches().map((x) => (x.id === id ? { ...x, status: 'Acknowledged', ref: `GL-ACK-${pad(last + 1, 5)}` } : x));
    setJ(b.journals, 'In the GL');
    notify();
  },
  // take a journal out of a Ready batch; an emptied batch goes away
  remove(id, jid) {
    const b = findBatch(id);
    if (!b || b.status !== 'Ready') return;
    const left = b.journals.filter((x) => x !== jid);
    batches = left.length ? getBatches().map((x) => (x.id === id ? { ...x, journals: left } : x)) : getBatches().filter((x) => x.id !== id);
    setJ([jid], 'Posted');
    notify();
  },
};
