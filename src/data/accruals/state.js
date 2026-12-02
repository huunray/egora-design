/*
 * Accrual Engine — state and actions (no React; store.js binds it). Each action takes the state and returns
 * { state, result }; a refusal returns { error } and changes nothing.
 *
 * The run date is the app's business date (the top bar). Whoever is signed in acts (state.user); the only control
 * kept is maker-checker: the person who requested a change can never approve it.
 *
 * Two seeds:
 *  - seedState({ blueprint: true }) — Blueprint §13 exactly (business date 17 Nov 2026, history to 16 Nov, the date
 *    rolls after a clean run); the acceptance numbers of Blueprint §14 hold on it.
 *  - seedState({ today, user }) — the app's seed: the same instruments replayed day by day up to the day before the
 *    business date, with real run history (two runs blocked by a late NIBOR fixing), approved amendments and
 *    suspension windows, so every component shows accrued, memo and amended days.
 */
import { BACKDATE_WINDOW_DAYS, PEOPLE, TYPES } from './config.js';
import { dayText, accrue, addDays, aggregate, applyAmendment, monthOf, previewAmendment, roundCcy, sumByCcy, isTimeBased, money } from './engine.js';

const clone = (x) => JSON.parse(JSON.stringify(x));

// ---------- seed components (Blueprint §13, Egora instruments) ----------
const SEED_COMPONENTS = [
  { id: 'C1', instrument: 'LND2026/0000142', customer: 'Dangote Cement Plc', name: 'Import finance — interest', type: 'INTEREST_RECEIVABLE', ccy: 'NGN', basisHistory: [{ from: '2026-10-05', amount: 300000000 }, { from: '2026-10-20', amount: 500000000 }], rate: { kind: 'FLOAT', benchmark: 'NIBOR-3M', spread: 4, resets: ['2026-10-05', '2026-10-20', '2026-11-05', '2026-11-20', '2026-12-05', '2026-12-20'] }, dayCount: 'ACT/365F', start: '2026-10-05', end: '2027-04-05', collect: 'Monthly' },
  { id: 'C2', instrument: 'LND2026/0000142', customer: 'Dangote Cement Plc', name: 'Management fee', type: 'CHARGE_AMORTISED', ccy: 'NGN', total: 5000000, dayCount: 'ACT/365F', start: '2026-10-05', end: '2027-04-05', collect: 'Upfront' },
  { id: 'C3', instrument: 'PMN2026/0004387', customer: 'BUA Foods Plc', name: 'Promissory note issuance commission', type: 'INCOME_DEFERRED', ccy: 'NGN', total: 1440000, dayCount: 'ACT/365F', start: '2026-11-03', end: '2027-01-15', collect: 'Upfront' },
  { id: 'C4', instrument: 'FEE2026/0000912', customer: 'Lafarge Africa Plc', name: 'Guarantee commission', type: 'INCOME_ACCRUED', ccy: 'NGN', basisHistory: [{ from: '2026-09-15', amount: 250000000 }], rate: { kind: 'FIXED', value: 1 }, dayCount: 'ACT/365F', start: '2026-09-15', end: '2027-09-15', collect: 'Quarterly in arrears' },
  { id: 'C5', instrument: 'LND2026/0000098', customer: 'MTN Nigeria Communications Plc', name: 'USD term loan — interest', type: 'INTEREST_RECEIVABLE', ccy: 'USD', basisHistory: [{ from: '2026-09-01', amount: 2000000 }], rate: { kind: 'FIXED', value: 9.5 }, dayCount: 'ACT/360', start: '2026-09-01', end: '2027-03-01', collect: 'Monthly' },
  { id: 'C6', instrument: 'LND2026/0000098', customer: 'MTN Nigeria Communications Plc', name: 'Penalty on overdue instalment', type: 'PENALTY_INTEREST', ccy: 'USD', basisHistory: [{ from: '2026-11-01', amount: 150000 }], rate: { kind: 'FIXED', value: 11.5 }, dayCount: 'ACT/360', start: '2026-11-01', end: '2027-03-01', collect: 'On settlement' },
  { id: 'C7', instrument: 'LND2026/0000031', customer: 'Nestle Nigeria Plc', name: 'Commitment fee on undrawn', type: 'CHARGE_PERIODIC', ccy: 'NGN', basisHistory: [{ from: '2026-10-01', amount: 1000000000 }, { from: '2026-11-10', amount: 750000000 }], rate: { kind: 'FIXED', value: 0.5 }, dayCount: 'ACT/365F', start: '2026-10-01', end: '2027-10-01', collect: 'Quarterly' },
  { id: 'C8', instrument: 'LND2026/0000061', customer: 'Paystack Payments Limited', name: 'Working-capital loan — interest', type: 'INTEREST_RECEIVABLE', ccy: 'NGN', basisHistory: [{ from: '2026-09-20', amount: 120000000 }], rate: { kind: 'FIXED', value: 24 }, dayCount: 'ACT/365F', start: '2026-09-20', end: '2027-03-20', collect: 'Monthly', suspendedFrom: '2026-11-10', suspendedBy: PEOPLE.HEAD },
  // a second component on each instrument that had only one, so every record has siblings
  { id: 'C9', instrument: 'PMN2026/0004387', customer: 'BUA Foods Plc', name: 'Dealer arrangement fee', type: 'CHARGE_AMORTISED', ccy: 'NGN', total: 600000, dayCount: 'ACT/365F', start: '2026-11-03', end: '2027-01-15', collect: 'Upfront' },
  { id: 'C10', instrument: 'FEE2026/0000912', customer: 'Lafarge Africa Plc', name: 'Guarantee issuance fee', type: 'INCOME_DEFERRED', ccy: 'NGN', total: 750000, dayCount: 'ACT/365F', start: '2026-09-15', end: '2027-09-15', collect: 'Upfront' },
  { id: 'C11', instrument: 'LND2026/0000031', customer: 'Nestle Nigeria Plc', name: 'Facility arrangement fee', type: 'CHARGE_AMORTISED', ccy: 'NGN', total: 2500000, dayCount: 'ACT/365F', start: '2026-10-01', end: '2027-10-01', collect: 'Upfront' },
  { id: 'C12', instrument: 'LND2026/0000061', customer: 'Paystack Payments Limited', name: 'Penalty on overdue interest', type: 'PENALTY_INTEREST', ccy: 'NGN', basisHistory: [{ from: '2026-10-15', amount: 7200000 }], rate: { kind: 'FIXED', value: 6 }, dayCount: 'ACT/365F', start: '2026-10-15', end: '2027-03-20', collect: 'On settlement', suspendedFrom: '2026-11-10', suspendedBy: PEOPLE.HEAD },
];
const SEED_FIXINGS = [
  { benchmark: 'NIBOR-3M', resetDate: '2026-10-05', value: 26.1, source: 'FMDQ NIBOR', publishedBy: PEOPLE.RATES, publishedAt: '2026-10-03T10:00:00Z' },
  { benchmark: 'NIBOR-3M', resetDate: '2026-10-20', value: 25.95, source: 'FMDQ NIBOR', publishedBy: PEOPLE.RATES, publishedAt: '2026-10-16T10:00:00Z' },
  { benchmark: 'NIBOR-3M', resetDate: '2026-11-05', value: 25.8, source: 'FMDQ NIBOR', publishedBy: PEOPLE.RATES, publishedAt: '2026-11-03T10:00:00Z' },
  { benchmark: 'TERM-SOFR-3M', resetDate: '2026-10-01', value: 4.12, source: 'CME Term SOFR', publishedBy: PEOPLE.RATES, publishedAt: '2026-09-29T15:00:00Z' },
  { benchmark: 'TERM-SOFR-3M', resetDate: '2026-11-01', value: 4.05, source: 'CME Term SOFR', publishedBy: PEOPLE.RATES, publishedAt: '2026-10-29T15:00:00Z' },
];

function baseState({ user, businessDate }) {
  return {
    businessDate,
    user,
    rolls: false,
    components: SEED_COMPONENTS.map((c) => ({ ...clone(c), status: c.suspendedFrom ? 'SUSPENDED' : 'ACTIVE', version: 1, lastAccrued: null })),
    ledger: [],
    fixings: clone(SEED_FIXINGS),
    runs: [],
    exceptions: [],
    approvals: [],
    periods: {},
    locks: {},
    fx: { USD: { booked: 1580, closing: 1592 } },
    seq: { entry: 0, run: 0, exc: 0, apr: 0 },
    audit: [],
  };
}

export function seedState({ blueprint = false, today = '2026-11-25', user = PEOPLE.OPS } = {}) {
  if (blueprint) {
    const s = baseState({ user, businessDate: '2026-11-17' });
    s.rolls = true;
    s.periods = { '2026-09': 'LOCKED', '2026-10': 'LOCKED' };
    const ctx = ctxOf(s);
    for (const c of s.components) accrue(c, '2026-11-16', 'SEED', ctx);
    return s;
  }
  return storySeed(today, user);
}

// ---------- the app's seed: history replayed day by day ----------
// suspension windows [from, reinstated from) — memo days; C8 keeps its open suspension from 10 Nov
const SUSPENSIONS = { C1: ['2026-10-27', '2026-11-02'], C2: ['2026-10-22', '2026-10-27'], C3: ['2026-11-06', '2026-11-09'], C4: ['2026-11-01', '2026-11-05'], C5: ['2026-10-12', '2026-10-16'], C6: ['2026-11-04', '2026-11-07'], C7: ['2026-10-18', '2026-10-22'] };
// back-dated amendments approved on `on` (before that day's run): days eff … on − 1 are reversed and replaced
const AMENDS = [
  { cid: 'C4', on: '2026-10-22', change: { kind: 'RATE', value: 1.1, eff: '2026-10-15' }, reason: 'Commission rate revised to 1.10% under the renewed guarantee facility letter.' },
  { cid: 'C8', on: '2026-10-27', change: { kind: 'RATE', value: 23, eff: '2026-10-20' }, reason: 'Rate reduced to 23% after the credit committee repricing.' },
  { cid: 'C5', on: '2026-11-05', change: { kind: 'RATE', value: 9.25, eff: '2026-10-28' }, reason: 'Margin step-down agreed in the October amendment letter.' },
  { cid: 'C7', on: '2026-11-09', change: { kind: 'RATE', value: 0.45, eff: '2026-11-03' }, reason: 'Commitment fee reduced to 0.45% on the facility review.' },
  { cid: 'C2', on: '2026-11-12', change: { kind: 'TOTAL', value: 5250000, eff: '2026-11-05' }, reason: 'Management fee raised to NGN 5.25m after the facility upsizing.' },
  { cid: 'C1', on: '2026-11-14', change: { kind: 'RATE', value: 4.25, eff: '2026-11-09' }, reason: 'Spread widened to 4.25% under the November pricing letter.' },
  { cid: 'C6', on: '2026-11-15', change: { kind: 'RATE', value: 12, eff: '2026-11-10' }, reason: 'Default rate set to 12% per the facility agreement.' },
  { cid: 'C3', on: '2026-11-17', change: { kind: 'TOTAL', value: 1500000, eff: '2026-11-12' }, reason: 'Issuance commission revised to NGN 1.5m on the final programme size.' },
];
// fixings published after the first run of the day: that run is blocked, a second run catches up
const LATE_FIXINGS = {
  '2026-11-05': { benchmark: 'NIBOR-3M', resetDate: '2026-11-05', value: 25.8, publishedAt: '2026-11-05T19:05:00Z' },
  '2026-11-20': { benchmark: 'NIBOR-3M', resetDate: '2026-11-20', value: 25.65, publishedAt: '2026-11-20T19:10:00Z' },
};
const LOCKS = { '2026-10-03': '2026-09', '2026-11-03': '2026-10' };
const at = (d, hhmm) => `${d}T${hhmm}:00Z`;

function storySeed(today, user) {
  const s = baseState({ user, businessDate: today });
  for (const c of s.components) {
    const w = SUSPENSIONS[c.id];
    if (w) Object.assign(c, { suspendedFrom: w[0], reinstatedFrom: w[1], suspendedBy: PEOPLE.HEAD });
  }
  s.fixings = s.fixings.filter((f) => !Object.values(LATE_FIXINGS).some((l) => l.benchmark === f.benchmark && l.resetDate === f.resetDate));
  const first = s.components.map((c) => c.start).sort()[0];
  for (let d = first; d < today; d = addDays(d, 1)) {
    if (LOCKS[d]) {
      s.periods[LOCKS[d]] = 'LOCKED';
      s.locks[LOCKS[d]] = { by: PEOPLE.HEAD, at: at(d, '11:30') };
    }
    for (const [cid, w] of Object.entries(SUSPENSIONS)) {
      if (w[0] === d) historicRequest(s, cid, 'SUSPEND', d, 'Customer missed two consecutive payments; interest moved to memo pending review.');
      if (w[1] === d) historicRequest(s, cid, 'REINSTATE', d, 'Arrears cleared in full; P&L accrual resumes.');
    }
    if (d === '2026-11-10') historicRequest(s, 'C8', 'SUSPEND', d, 'Classified non-performing after 90 days past due; interest to memo.');
    for (const a of AMENDS.filter((x) => x.on === d)) historicAmend(s, a, d);
    const late = LATE_FIXINGS[d];
    runInto(s, d, { at: at(d, '18:30'), by: PEOPLE.OPS });
    if (late) {
      s.fixings.push({ benchmark: late.benchmark, resetDate: late.resetDate, value: late.value, source: 'FMDQ NIBOR', publishedBy: PEOPLE.RATES, publishedAt: late.publishedAt });
      runInto(s, d, { at: at(d, '19:40'), by: PEOPLE.OPS });
    }
  }
  // one request waiting for approval in Home › My Work (raised by someone else, so the signed-in user may approve it)
  const c5 = s.components.find((c) => c.id === 'C5');
  const change = { kind: 'RATE', value: 8.5, eff: '2026-11-02' };
  const p = previewAmendment(c5, change, s.ledger, s.fixings, isLockedIn(s));
  s.approvals.unshift({ id: nextApr(s), kind: 'AMEND', cid: 'C5', change, requestedBy: PEOPLE.HEAD, requestedAt: at(today, '08:45'), businessDate: today, reason: 'Rate agreed retroactively in the November facility amendment.', summary: p.summary, delta: p.delta, days: p.rows.length, ppa: p.ppa, beyondWindow: false, status: 'PENDING' });
  // two warnings raised this morning: accrual goes on, but each needs a look (they show in Overview › Needs Attention)
  const exc = (type, cid, date, message, hhmm) => s.exceptions.unshift({ id: `EXC-${String(++s.seq.exc).padStart(4, '0')}`, type, cls: 'WARNING', cid, date, message, status: 'OPEN', raisedAt: at(today, hhmm), runId: s.runs[0]?.runId, raisedBy: 'Accrual Engine' });
  exc('ACCRUAL_RECON_BREAK', 'C7', addDays(today, -1), `Ledger total for ${dayText(addDays(today, -1))} is NGN 1,250.00 short of the GL movement on 4230 · Fee income`, '07:10');
  exc('BACKDATE_BEYOND_WINDOW', 'C4', addDays(today, -105), `An amendment effective ${dayText(addDays(today, -105))} is 105 days back — beyond the ${BACKDATE_WINDOW_DAYS}-day window`, '08:05');
  return s;
}

const nextApr = (s) => `APR-${String(++s.seq.apr).padStart(4, '0')}`;
const isLockedIn = (s) => (m) => s.periods[m] === 'LOCKED';

function historicAmend(s, a, d) {
  const i = s.components.findIndex((x) => x.id === a.cid);
  const c = s.components[i];
  const p = previewAmendment(c, a.change, s.ledger, s.fixings, isLockedIn(s));
  const id = nextApr(s);
  const { component, appended } = applyAmendment(c, p, s.ledger, `AMD-${id}`, () => `E${++s.seq.entry}`);
  s.components[i] = component;
  s.ledger.push(...appended);
  s.approvals.unshift({ id, kind: 'AMEND', cid: a.cid, change: a.change, requestedBy: PEOPLE.OPS, requestedAt: at(d, '09:10'), businessDate: d, reason: a.reason, summary: p.summary, delta: p.delta, days: p.rows.length, ppa: p.ppa, beyondWindow: false, status: 'APPROVED', decidedBy: PEOPLE.HEAD, decidedAt: at(d, '14:20'), applied: { entries: appended.length, version: component.version, delta: p.delta, postings: aggregate(appended, s.components) } });
}

function historicRequest(s, cid, kind, d, reason) {
  const c = s.components.find((x) => x.id === cid);
  const summary = kind === 'SUSPEND' ? `Stop P&L accrual from ${dayText(d)}; memo accrual continues (non-accrual).` : `Resume P&L accrual from ${dayText(d)}.`;
  s.approvals.unshift({ id: nextApr(s), kind, cid, change: { eff: d }, requestedBy: PEOPLE.OPS, requestedAt: at(addDays(d, -1), '10:05'), businessDate: d, reason, summary: `${c.name}: ${summary}`, status: 'APPROVED', decidedBy: PEOPLE.HEAD, decidedAt: at(addDays(d, -1), '16:30') });
}

const ctxOf = (s) => ({ ledger: s.ledger, fixings: s.fixings, nextId: () => `E${++s.seq.entry}`, locked: (m) => s.periods[m] === 'LOCKED' });
const log = (s, action, detail) => s.audit.unshift({ at: new Date().toISOString(), user: s.user, action, detail, businessDate: s.businessDate });

// ---------- §6.2 one run for a date (mutates s; returns the run record) ----------
function runInto(s, date, { at: when = new Date().toISOString(), by = s.user } = {}) {
  const nn = String(s.runs.filter((r) => r.date === date).length + 1).padStart(2, '0');
  const runId = `ACC-${date}-${nn}`;
  const ctx = ctxOf(s);
  const before = s.ledger.length;
  const failed = [];
  const lines = [];
  let processed = 0;
  let skipped = 0;
  for (const c of s.components) {
    if (c.start > date) continue;
    processed += 1;
    const from = s.ledger.length;
    const r = accrue(c, date, runId, ctx);
    const mine = s.ledger.slice(from);
    skipped += r.skipped;
    if (r.failed) failed.push(r.failed);
    lines.push({ cid: c.id, written: r.written, skipped: r.skipped, failed: r.failed, amount: roundCcy(mine.reduce((sum, e) => sum + e.amount, 0), c.ccy), ccy: c.ccy, memo: mine.some((e) => e.type === 'MEMO') });
  }
  const written = s.ledger.slice(before);
  for (const f of failed) {
    const open = s.exceptions.find((x) => x.type === 'RATE_FIXING_MISSED' && x.cid === f.cid && x.status === 'OPEN');
    if (!open) s.exceptions.unshift({ id: `EXC-${String(++s.seq.exc).padStart(4, '0')}`, type: 'RATE_FIXING_MISSED', cls: 'BLOCKING', cid: f.cid, date: f.date, message: f.why, status: 'OPEN', raisedAt: when, runId, raisedBy: by });
  }
  if (!failed.length) {
    for (const x of s.exceptions) if (x.type === 'RATE_FIXING_MISSED' && x.status === 'OPEN') Object.assign(x, { status: 'RESOLVED', resolution: `Fixing published; component caught up in ${runId}.`, resolvedAt: when, resolvedRun: runId });
  }
  const postings = aggregate(written, s.components);
  const totals = sumByCcy(written.map((e) => ({ ccy: e.ccy, amount: e.amount })));
  const postTotals = sumByCcy(postings);
  const checksum = Object.keys({ ...totals, ...postTotals }).every((k) => Math.abs((totals[k] ?? 0) - (postTotals[k] ?? 0)) < 0.005);
  const rerun = date < s.businessDate;
  const rolled = s.rolls && !failed.length && !rerun;
  const result = written.length === 0 && !failed.length ? 'IDEMPOTENT RE-RUN' : failed.length ? 'INCOMPLETE' : 'COMPLETE';
  const run = { runId, date, at: when, by, processed, written: written.length, skipped, failed, lines, totals: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, roundCcy(v, k)])), postings, checksum, rolled, result };
  s.runs.unshift(run);
  if (rolled) s.businessDate = addDays(date, 1);
  return run;
}

// the daily run for the business date (also "re-run the last date")
export function runEod(state, { date: forDate } = {}) {
  const s = clone(state);
  const date = forDate ?? s.businessDate;
  const run = runInto(s, date);
  log(s, `Ran EOD accrual for ${date}`, `${run.runId}: ${run.result.toLowerCase()} · ${run.written} written · ${run.failed.length} failed`);
  return { state: s, result: run };
}
export const rerunLastDate = (state) => runEod(state, { date: addDays(state.businessDate, -1) });

// ---------- fixings; an existing reset is a correction that supersedes ----------
export function publishFixing(state, { benchmark, resetDate, value }) {
  const s = clone(state);
  const prev = s.fixings.find((f) => f.benchmark === benchmark && f.resetDate === resetDate);
  const row = { benchmark, resetDate, value: +value, source: benchmark.startsWith('NIBOR') ? 'FMDQ NIBOR' : 'CME Term SOFR', publishedBy: s.user, publishedAt: new Date().toISOString() };
  if (prev) {
    s.fixings = s.fixings.map((f) => (f === prev ? { ...row, supersedes: prev.value } : f));
  } else s.fixings.push(row);
  log(s, prev ? 'Corrected a fixing' : 'Published a fixing', `${benchmark} ${resetDate} = ${value}%${prev ? ` (was ${prev.value}%)` : ''}`);
  return { state: s, result: { ok: true, correction: Boolean(prev) } };
}

// ---------- new component (catches up to yesterday at once when it starts in the past) ----------
export function createComponent(state, spec) {
  const s = clone(state);
  const id = `C${s.components.length + 1}`;
  const c = { ...clone(spec), id, status: 'ACTIVE', version: 1, lastAccrued: null };
  s.components.push(c);
  let caught = 0;
  if (c.start < s.businessDate) caught = accrue(c, addDays(s.businessDate, -1), `CREATE-${id}`, ctxOf(s)).written;
  log(s, 'Created a component', `${id} ${c.instrument} · ${c.name}${caught ? ` · caught up ${caught} days` : ''}`);
  return { state: s, result: { ok: true, id, caught } };
}

// ---------- approvals: amend / suspend / reinstate (the requester can never approve) ----------
export function requestAmendment(state, cid, change, reason) {
  if (!reason?.trim()) return { state, result: { error: 'Enter a reason for the amendment.' } };
  const s = clone(state);
  const c = s.components.find((x) => x.id === cid);
  const p = previewAmendment(c, change, s.ledger, s.fixings, isLockedIn(s));
  const beyond = change.eff && change.kind !== 'TENOR' && (new Date(s.businessDate) - new Date(change.eff)) / 86400000 > BACKDATE_WINDOW_DAYS;
  const id = nextApr(s);
  s.approvals.unshift({ id, kind: 'AMEND', cid, change, requestedBy: s.user, requestedAt: new Date().toISOString(), businessDate: s.businessDate, reason, summary: p.summary, delta: p.delta, days: p.rows.length, ppa: p.ppa, beyondWindow: beyond, status: 'PENDING' });
  log(s, 'Requested an amendment', `${id} ${cid}: ${p.summary}`);
  return { state: s, result: { ok: true, id } };
}
export function requestStatus(state, cid, kind, reason) {
  if (!reason?.trim()) return { state, result: { error: 'Enter a reason.' } };
  const s = clone(state);
  const id = nextApr(s);
  const c = s.components.find((x) => x.id === cid);
  const summary = kind === 'SUSPEND' ? `Stop P&L accrual from ${dayText(s.businessDate)}; memo accrual continues (non-accrual).` : `Resume P&L accrual from ${dayText(s.businessDate)}.`;
  s.approvals.unshift({ id, kind, cid, change: { eff: s.businessDate }, requestedBy: s.user, requestedAt: new Date().toISOString(), businessDate: s.businessDate, reason, summary: `${c.name}: ${summary}`, status: 'PENDING' });
  log(s, kind === 'SUSPEND' ? 'Requested suspension' : 'Requested reinstatement', `${id} ${cid}`);
  return { state: s, result: { ok: true, id } };
}
export function decide(state, id, approve, note = '') {
  const a = state.approvals.find((x) => x.id === id);
  if (!a || a.status !== 'PENDING') return { state, result: { error: 'This request is no longer pending.' } };
  if (a.requestedBy === state.user) return { state, result: { error: 'You requested this, so you cannot approve it.' } };
  const s = clone(state);
  const ap = s.approvals.find((x) => x.id === id);
  Object.assign(ap, { status: approve ? 'APPROVED' : 'DECLINED', decidedBy: s.user, decidedAt: new Date().toISOString(), note });
  if (approve) {
    const i = s.components.findIndex((x) => x.id === ap.cid);
    const c = s.components[i];
    if (ap.kind === 'AMEND') {
      const p = previewAmendment(c, ap.change, s.ledger, s.fixings, isLockedIn(s));
      const { component, appended } = applyAmendment(c, p, s.ledger, `AMD-${id}`, () => `E${++s.seq.entry}`);
      s.components[i] = component;
      s.ledger.push(...appended);
      ap.applied = { entries: appended.length, version: component.version, delta: p.delta, postings: aggregate(appended, s.components) };
    }
    if (ap.kind === 'SUSPEND') Object.assign(c, { status: 'SUSPENDED', suspendedFrom: s.businessDate, reinstatedFrom: undefined, suspendedBy: s.user });
    if (ap.kind === 'REINSTATE') Object.assign(c, { status: 'ACTIVE', reinstatedFrom: s.businessDate });
  }
  log(s, approve ? 'Approved a request' : 'Declined a request', `${id} (${ap.kind} ${ap.cid})`);
  return { state: s, result: { ok: true } };
}

// ---------- §6.7 period end ----------
export function periodEnd(state, month) {
  const end = addDays(`${nextMonth(month)}-01`, -1);
  const yesterday = addDays(state.businessDate, -1);
  const target = end < yesterday ? end : yesterday;
  // behind = not yet accrued to min(month-end, yesterday); a component already accrued past it is not behind
  const behind = state.components.filter((c) => c.status !== 'CLOSED' && c.start <= target && (c.lastAccrued ?? '') < minLast(c, target));
  // USD accrued receivable as at the month's end (or yesterday, for the open month)
  const usdAccrued = state.ledger.filter((e) => e.ccy === 'USD' && e.status === 'ACTIVE' && e.type === 'ACCRUAL' && e.date <= target).reduce((sum, e) => sum + e.amount, 0);
  const { booked, closing } = state.fx.USD;
  const fxGain = roundCcy(usdAccrued * (closing - booked), 'NGN');
  const recon = {};
  for (const e of state.ledger) {
    if (e.status !== 'ACTIVE' || e.type === 'MEMO' || monthOf(e.date) !== month) continue;
    const c = state.components.find((x) => x.id === e.cid);
    const credit = e.ppa ? '4990 · Prior-period adjustment' : TYPES[c.type].credit;
    const k = `${credit}|${e.ccy}`;
    recon[k] = roundCcy((recon[k] ?? 0) + e.amount, e.ccy);
  }
  return { month, end, target, ended: state.businessDate > end, behind, usdAccrued: roundCcy(usdAccrued, 'USD'), fxGain, recon: Object.entries(recon).map(([k, amount]) => ({ account: k.split('|')[0], ccy: k.split('|')[1], amount })) };
}
const nextMonth = (m) => {
  const [y, mm] = m.split('-').map(Number);
  return mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, '0')}`;
};
const minLast = (c, d) => (addDays(c.end, -1) < d ? addDays(c.end, -1) : d);
export function lockPeriod(state, month) {
  if (state.periods[month] === 'LOCKED') return { state, result: { error: `${month} is already locked.` } };
  const pe = periodEnd(state, month);
  if (!pe.ended) return { state, result: { error: `${month} has not ended yet: the business date must pass month-end first.` } };
  if (pe.behind.length) return { state, result: { error: `${pe.behind.length} component(s) are behind. Run the daily accrual first.` } };
  const blocking = state.exceptions.filter((x) => x.status === 'OPEN' && x.cls === 'BLOCKING');
  if (blocking.length) return { state, result: { error: `${blocking.length} blocking exception(s) are open. Resolve them and complete the daily run first.` } };
  const s = clone(state);
  s.periods[month] = 'LOCKED';
  s.locks[month] = { by: s.user, at: new Date().toISOString() };
  log(s, 'Locked a period', month);
  return { state: s, result: { ok: true } };
}
export function setFxClosing(state, closing) {
  const s = clone(state);
  s.fx.USD.closing = +closing;
  return { state: s, result: { ok: true } };
}
// who is acting (the signed-in user in the app; tests switch it)
export const setUser = (state, user) => ({ state: { ...state, user }, result: { ok: true } });
// keep the engine on the app's business date
export const setBusinessDate = (state, businessDate) => (state.businessDate === businessDate || state.rolls ? state : { ...state, businessDate });

// tiles helpers
export const activeCount = (s) => s.components.filter((c) => c.status !== 'CLOSED').length;
export const suspendedCount = (s) => s.components.filter((c) => c.status === 'SUSPENDED').length;
export const openExceptions = (s) => s.exceptions.filter((x) => x.status === 'OPEN');
export const pendingApprovals = (s) => s.approvals.filter((x) => x.status === 'PENDING');
export const rateLabel = (c) => (!isTimeBased(c) ? 'straight-line' : c.rate.kind === 'FIXED' ? `${(c.rate.steps?.at(-1)?.value ?? c.rate.value).toFixed(2)}% fixed` : `${c.rate.benchmark} + ${c.rate.spreadSteps?.at(-1)?.value ?? c.rate.spread}%`);
export { money };
