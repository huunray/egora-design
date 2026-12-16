/*
 * Static Data › Rate Engine — the engine (Rate Engine Build Blueprint §5–§7, §15). Pure: every action takes the state,
 * changes it in place and returns { error } or { ok }. The store (store.js) clones before calling.
 * Egora terms: the rates desk prepares, a Treasury approver reviews (Home › My Work), modules (Accrual Engine,
 * Revaluation, Charges, Board Rates) consume. The demonstration clock and source conditions stand in for the
 * scheduler and the real connectors.
 */
import { IMPACT, METHODS, fDay, fHm, fVal, impactOf } from './config.js';

/* ---------- reference data §6 ---------- */
export const SOURCES = [
  { key: 'FMDQ', name: 'FMDQ', provides: 'Naira market close and Nigerian benchmarks. The authority for NIBOR and the Naira close.', offset: 0 },
  { key: 'REFINITIV', name: 'Refinitiv (Reuters)', provides: 'Global FX and benchmarks; a second source for Naira rates.', offset: 0.0003 },
  { key: 'BLOOMBERG', name: 'Bloomberg', provides: 'Global FX and benchmarks; an independent cross-check.', offset: -0.0002 },
  { key: 'CBN', name: 'Central Bank of Nigeria', provides: 'Policy and regulatory rates, entered from the official publication.', offset: 0 },
  { key: 'MANUAL', name: 'Manual entry', provides: 'Any rate, as contingency.', offset: 0 },
];
export const sourceName = (k) => SOURCES.find((x) => x.key === k)?.name ?? k;
export const MAPPING = {
  'FX.USDNGN.CLOSE': { FMDQ: 'NAFEM-CLOSE', REFINITIV: 'NGN=', BLOOMBERG: 'USDNGN Curncy' },
  'FX.EURUSD.CLOSE': { REFINITIV: 'EUR=', BLOOMBERG: 'EURUSD Curncy' },
  'FX.GBPUSD.CLOSE': { REFINITIV: 'GBP=', BLOOMBERG: 'GBPUSD Curncy' },
  'IR.NIBOR:ON': { FMDQ: 'NIBOR-ON', REFINITIV: 'NGNIBORON=' },
  'IR.NIBOR:1M': { FMDQ: 'NIBOR-1M', REFINITIV: 'NGNIBOR1M=' },
  'IR.NIBOR:3M': { FMDQ: 'NIBOR-3M', REFINITIV: 'NGNIBOR3M=' },
  'IR.NIBOR:6M': { FMDQ: 'NIBOR-6M', REFINITIV: 'NGNIBOR6M=' },
  'IR.TSOFR:1M': { REFINITIV: 'TSFR1M=', BLOOMBERG: 'TSFR1M Index' },
  'IR.TSOFR:3M': { REFINITIV: 'TSFR3M=', BLOOMBERG: 'TSFR3M Index' },
  'IR.MPR': { CBN: 'MPR' },
  'REG.CUSTOMS.USDNGN': { CBN: 'Customs FX rate' },
};
// demonstration only: how each source is behaving (§12.3)
export const CONDITIONS = [
  { value: 'healthy', label: 'Healthy' },
  { value: 'down', label: 'Down' },
  { value: 'stale', label: 'Sending stale quotes' },
  { value: 'wrong', label: 'Sending a wrong value' },
];
export const sourceState = (cond) => (cond === 'down' ? 'DOWN' : cond === 'healthy' ? 'UP' : 'DEGRADED');
export const SEGMENTS = ['Corporate', 'SME', 'Retail'];
export const PEOPLE = { RATES: 'Chinedu Okafor', HEAD: 'Femi Adewale' };

/* ---------- rate types §15.1 ---------- */
const T = (o) => ({ version: '1.0', state: 'ACTIVE', owner: 'Treasury', tenors: [''], freq: 'DAILY', maxAge: 60, approval: 'AUTO', fallback: 'BLOCK', carryDays: 0, minSources: 1, ...o });
export const SEED_TYPES = [
  T({ key: 'IR.NIBOR', name: 'Nigerian Interbank Offered Rate', family: 'Interest benchmark', unit: '% p.a.', dp: 2, tenors: ['ON', '1M', '3M', '6M'], time: 720, sources: ['FMDQ', 'REFINITIV'], method: 'PRIMARY', moveTol: 5, crossTol: 1, base: { ON: 24.1, '1M': 25.2, '3M': 25.65, '6M': 26.3 } }),
  T({ key: 'IR.TSOFR', name: 'Term SOFR', family: 'Interest benchmark', unit: '% p.a.', dp: 4, tenors: ['1M', '3M'], time: 660, sources: ['REFINITIV', 'BLOOMBERG'], method: 'MEDIAN', minSources: 2, moveTol: 3, crossTol: 0.5, base: { '1M': 4.02, '3M': 3.98 } }),
  T({ key: 'FX.USDNGN.CLOSE', name: 'USD/NGN market close', family: 'FX fixing', unit: 'NGN per USD', dp: 2, time: 990, sources: ['FMDQ', 'REFINITIV', 'BLOOMBERG'], method: 'PRIMARY', moveTol: 2, crossTol: 0.5, fallback: 'CARRY', carryDays: 1, base: { '': 1592 } }),
  T({ key: 'FX.EURUSD.CLOSE', name: 'EUR/USD closing rate', family: 'FX fixing', unit: 'USD per EUR', dp: 4, time: 1020, sources: ['REFINITIV', 'BLOOMBERG'], method: 'MEDIAN', minSources: 2, moveTol: 1.5, crossTol: 0.2, fallback: 'CARRY', carryDays: 1, base: { '': 1.0835 } }),
  T({ key: 'FX.GBPUSD.CLOSE', name: 'GBP/USD closing rate', family: 'FX fixing', unit: 'USD per GBP', dp: 4, time: 1020, sources: ['REFINITIV', 'BLOOMBERG'], method: 'MEDIAN', minSources: 2, moveTol: 1.5, crossTol: 0.2, fallback: 'CARRY', carryDays: 1, base: { '': 1.2625 } }),
  T({ key: 'IR.MPR', name: 'Monetary policy rate', family: 'Policy rate', unit: '% p.a.', dp: 2, freq: 'ON_ANNOUNCEMENT', time: null, sources: ['CBN', 'MANUAL'], method: 'MANUAL', moveTol: 3, crossTol: 0.5, approval: 'ALWAYS', fallback: 'CARRY', carryDays: 400, base: { '': 27.5 } }),
  T({ key: 'REG.CUSTOMS.USDNGN', name: 'Customs exchange rate USD/NGN', family: 'Regulatory rate', owner: 'Compliance', unit: 'NGN per USD', dp: 2, freq: 'ON_ANNOUNCEMENT', time: null, sources: ['CBN', 'MANUAL'], method: 'MANUAL', moveTol: 3, crossTol: 0.5, approval: 'ALWAYS', fallback: 'CARRY', carryDays: 30, base: { '': 1585 } }),
  T({ key: 'FX.EURNGN.CROSS', name: 'EUR/NGN cross rate', family: 'Derived', unit: 'NGN per EUR', dp: 2, time: null, sources: [], method: null, derived: { fn: 'CROSS', inputs: ['FX.EURUSD.CLOSE', 'FX.USDNGN.CLOSE'] } }),
  T({ key: 'FX.GBPNGN.CROSS', name: 'GBP/NGN cross rate', family: 'Derived', unit: 'NGN per GBP', dp: 2, time: null, sources: [], method: null, derived: { fn: 'CROSS', inputs: ['FX.GBPUSD.CLOSE', 'FX.USDNGN.CLOSE'] } }),
  T({ key: 'IR.PENALTY.NGN', name: 'Naira penalty rate', family: 'Derived', unit: '% p.a.', dp: 2, time: null, sources: [], method: null, derived: { fn: 'ADD_SPREAD', inputs: ['IR.NIBOR:3M'], arg: 5 } }),
];
// a new rate type starts with these (§12.2)
export const NEW_TYPE = { key: 'IR.NEW', name: '', family: 'Interest benchmark', owner: 'Treasury', unit: '% p.a.', dp: 2, tenors: ['3M'], freq: 'DAILY', time: 720, maxAge: 60, sources: ['FMDQ', 'REFINITIV'], method: 'PRIMARY', minSources: 1, moveTol: 3, crossTol: 0.5, approval: 'AUTO', fallback: 'BLOCK', carryDays: 1 };

/* ---------- small helpers ---------- */
export const round = (x, dp) => Number(`${Math.round(Number(`${x}e${dp}`))}e-${dp}`);
const DAY = 864e5;
const utc = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d, n) => iso(utc(d) + n * DAY);
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / DAY);
export const isBusinessDay = (d) => ![0, 6].includes(new Date(utc(d)).getUTCDay());
export const nextBusinessDay = (d) => {
  let x = addDays(d, 1);
  while (!isBusinessDay(x)) x = addDays(x, 1);
  return x;
};
export const prevBusinessDay = (d) => {
  let x = addDays(d, -1);
  while (!isBusinessDay(x)) x = addDays(x, -1);
  return x;
};
export const stamp = (date, min) => `${date}T${fHm(min)}`;
export const absMin = (s) => utc(s.slice(0, 10)) / 6e4 + +s.slice(11, 13) * 60 + +s.slice(14, 16);
export const nowStamp = (s) => stamp(s.date, s.min);
const nextVersion = (v) => (Number(v) + 0.1).toFixed(1);

/* ---------- types and instruments ---------- */
export const typeKeyOf = (inst) => inst.split(':')[0];
export const tenorOf = (inst) => inst.split(':')[1] ?? '';
export const typeOf = (s, inst) => s.types.find((t) => t.key === typeKeyOf(inst));
export const instrumentsOf = (t) => t.tenors.map((x) => (x ? `${t.key}:${x}` : t.key));
export const instName = (s, inst) => {
  const t = typeOf(s, inst);
  const tenor = tenorOf(inst);
  return `${t?.name ?? inst}${tenor ? ` · ${tenor}` : ''}`;
};
export const isDerived = (t) => Boolean(t?.derived);
export const isAnnounced = (t) => t?.freq === 'ON_ANNOUNCEMENT';
export const formulaText = (t) => (t.derived ? `${t.derived.fn}(${[...t.derived.inputs, ...(t.derived.arg != null ? [t.derived.arg] : [])].join(', ')})` : '');
export const allInstruments = (s, pred = () => true) => s.types.filter((t) => t.state === 'ACTIVE' || t.state === 'RETIRED').filter(pred).flatMap(instrumentsOf);

/* ---------- §15.2 the simulated market ---------- */
export const hashKey = (key) => [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1000, 0);
const dayIndex = (d) => daysBetween('2026-01-01', d);
export function trueValue(s, inst, date) {
  const t = typeOf(s, inst);
  const base = t.base?.[tenorOf(inst)] ?? t.base?.[''] ?? 1;
  if (isAnnounced(t)) return base;
  return round(base * (1 + 0.004 * Math.sin(dayIndex(date) * 1.3 + hashKey(inst))), t.dp);
}

/* ---------- fixings ---------- */
export const current = (s, inst, date) => s.fixings.find((f) => f.inst === inst && f.date === date && f.status !== 'SUPERSEDED') ?? null;
export const fixingById = (s, id) => s.fixings.find((f) => f.id === id) ?? null;
export const previousFixing = (s, inst, date) =>
  s.fixings.filter((f) => f.inst === inst && f.date < date && ['PUBLISHED', 'CARRIED'].includes(f.status)).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
const newFixing = (s, o) => {
  s.seq.fix += 1;
  const f = { id: `F${s.seq.fix}`, version: 1, status: 'EXPECTED', value: null, src: null, method: null, quotes: [], checks: [], at: null, publishedAt: null, by: null, ...o };
  s.fixings.push(f);
  return f;
};

/* ---------- §7.1 expect ---------- */
export function expect(s, date = s.date) {
  s.types
    .filter((t) => t.state === 'ACTIVE' && !isDerived(t) && t.freq === 'DAILY')
    .forEach((t) => instrumentsOf(t).forEach((inst) => current(s, inst, date) || newFixing(s, { inst, date, tver: t.version })));
}

/* ---------- §7.2 fetch one quote ---------- */
// exact: the seeded history, where the first source quotes the market value itself
function fetchQuote(s, t, inst, date, src, now, exact = false) {
  const code = MAPPING[inst]?.[src] ?? null;
  const cond = s.cond[src] ?? 'healthy';
  if (cond === 'down') return { src, code, value: null, ts: null, ok: false, issues: ['source unavailable'] };
  const off = exact ? 0 : SOURCES.find((x) => x.key === src)?.offset ?? 0;
  const value = round(trueValue(s, inst, date) * (1 + off) * (cond === 'wrong' ? 1.04 : 1), t.dp);
  const tsMin = now - (cond === 'stale' ? 180 : 2);
  const age = now - tsMin;
  const issues = [];
  if (age > t.maxAge) issues.push(`stale — quote is ${age} min old (limit ${t.maxAge})`);
  if (!(value > 0)) issues.push('invalid value');
  return { src, code, value, ts: fHm(tsMin), ok: issues.length === 0, issues };
}

/* ---------- §7.3 choose and check ---------- */
const median = (xs) => {
  const v = [...xs].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
function choose(t, valid) {
  if (t.method === 'MEDIAN') return { value: round(median(valid.map((q) => q.value)), t.dp), src: valid.map((q) => sourceName(q.src)).join(' + ') };
  if (t.method === 'AVERAGE') return { value: round(valid.reduce((a, q) => a + q.value, 0) / valid.length, t.dp), src: valid.map((q) => sourceName(q.src)).join(' + ') };
  return { value: valid[0].value, src: sourceName(valid[0].src) };
}
export function runChecks(t, quotes, valid, value, prev) {
  const checks = [];
  checks.push({ n: 1, name: 'A valid quote is available', ok: valid.length >= 1, detail: `${valid.length} of ${quotes.length} sources returned a valid quote` });
  if (t.method === 'PRIMARY' && valid.length) {
    const first = quotes[0];
    const fell = valid[0].src !== first.src;
    checks.push({ n: 2, name: 'Primary source supplied the value', ok: true, warn: fell, detail: fell ? `Fell back to ${sourceName(valid[0].src)} — ${sourceName(first.src)} had no valid quote` : sourceName(first.src) });
  }
  checks.push({ n: 3, name: 'Enough sources', ok: valid.length >= t.minSources, detail: `${valid.length} valid; ${t.minSources} required` });
  if (prev && value != null) {
    const move = (Math.abs(value - prev.value) / prev.value) * 100;
    checks.push({ n: 4, name: 'Move against the previous fixing', ok: move <= t.moveTol, detail: `${move.toFixed(2)}% vs ${fVal(prev.value, t.dp)} on ${fDay(prev.date)} (tolerance ${t.moveTol}%)` });
  }
  if (valid.length >= 2) {
    const vs = valid.map((q) => q.value);
    const spread = ((Math.max(...vs) - Math.min(...vs)) / Math.min(...vs)) * 100;
    checks.push({ n: 5, name: 'Sources agree', ok: spread <= t.crossTol, detail: `spread ${spread.toFixed(3)}% (tolerance ${t.crossTol}%)` });
  }
  return checks;
}
const EXC_OF_CHECK = { 5: 'RATE_SOURCE_DISCREPANCY', 4: 'RATE_TOLERANCE_BREACH' };

// hold: a person pressed Collect now — when every check passes the value waits as COLLECTED (Ready to publish) for
// them to publish from the fixing's panel, instead of going live at once. The service's own run (collectDue) publishes.
export function collect(s, f, { now = s.min, seeding = false, hold = false } = {}) {
  const t = typeOf(s, f.inst);
  if (!t || isDerived(t) || isAnnounced(t)) return { error: 'This rate is not collected from sources.' };
  const quotes = t.sources.filter((x) => x !== 'MANUAL').map((src, i) => fetchQuote(s, t, f.inst, f.date, src, now, seeding && i === 0));
  const valid = quotes.filter((q) => q.ok);
  if (!seeding) s.log.unshift({ at: stamp(s.date, now), inst: f.inst, got: valid.length, expected: quotes.length });
  const prev = previousFixing(s, f.inst, f.date);
  Object.assign(f, { quotes, at: stamp(seeding ? f.date : s.date, now), tver: t.version, method: t.method, kind: undefined, reason: undefined, evidence: undefined, requestedBy: undefined });
  if (!valid.length) {
    f.checks = runChecks(t, quotes, valid, null, prev);
    return missing(s, f, t, prev);
  }
  const picked = seeding ? { value: valid[0].value, src: sourceName(valid[0].src) } : choose(t, valid);
  f.value = picked.value;
  f.src = picked.src;
  f.checks = runChecks(t, quotes, valid, f.value, prev);
  if (seeding) return publish(s, f, 'auto');
  const failed = f.checks.find((c) => !c.ok);
  if (failed || t.approval === 'ALWAYS') {
    f.status = 'PENDING_APPROVAL';
    f.requestedBy = 'the service';
    if (failed) {
      const type = EXC_OF_CHECK[failed.n] ?? 'RATE_CHECK_FAILED';
      raise(s, { type, cls: 'WARNING', subject: f.inst, date: f.date, fixingId: f.id, message: `${instName(s, f.inst)}: ${failed.name} — ${failed.detail}. Waiting for an approver.`, blocks: 'Publication of this fixing' });
    }
    return { ok: true };
  }
  if (hold) {
    f.status = 'COLLECTED';
    f.by = s.user;
    return { ok: true };
  }
  return publish(s, f, 'auto');
}

/* a collected fixing whose checks all passed, published by the person who collected it */
export function publishCollected(s, f) {
  if (f?.status !== 'COLLECTED') return { error: 'This fixing is not ready to publish.' };
  return publish(s, f, s.user);
}

/* ---------- §7.4 missing ---------- */
const carriedRun = (s, inst, date) => {
  let n = 0;
  let d = prevBusinessDay(date);
  for (;;) {
    const c = current(s, inst, d);
    if (c?.status !== 'CARRIED') return n;
    n += 1;
    d = prevBusinessDay(d);
  }
};
function missing(s, f, t, prev) {
  const at = f.at.slice(11, 16);
  const why = f.quotes.map((q) => `${sourceName(q.src)}: ${q.issues.join(', ')}.`).join(' ');
  f.value = null;
  if (t.fallback === 'CARRY' && prev && carriedRun(s, f.inst, f.date) < t.carryDays) {
    Object.assign(f, { status: 'CARRIED', value: prev.value, src: `carried from ${fDay(prev.date)}`, carriedFrom: prev.date, publishedAt: f.at, by: 'the service' });
    raise(s, { type: 'RATE_FIXING_MISSED', cls: 'WARNING', subject: f.inst, date: f.date, fixingId: f.id, message: `${instName(s, f.inst)}: no valid quote at ${at}. Previous fixing carried by policy; a real fixing is still required.`, detail: why, blocks: 'Nothing — modules see CARRIED', carried: true });
    derive(s, f.date);
    return { ok: true };
  }
  f.status = 'MISSING';
  f.src = null;
  raise(s, { type: 'RATE_FIXING_MISSED', cls: 'BLOCKING', subject: f.inst, date: f.date, fixingId: f.id, message: `${instName(s, f.inst)}: no valid quote at ${at}. This rate blocks: modules that reset on it will not proceed (the Accruals run will not roll the date).`, detail: why, blocks: 'Modules that reset on this rate will not proceed; the Accruals run will not roll the date.' });
  return { ok: true };
}

/* ---------- §7.5 publish ---------- */
export function publish(s, f, by) {
  f.status = 'PUBLISHED';
  f.publishedAt = f.at && by === 'auto' ? f.at : nowStamp(s);
  f.by = by;
  resolveFor(s, f.inst, f.date, `Resolved by the service: fixing published at ${f.publishedAt.slice(11, 16)} by ${by}.`);
  derive(s, f.date);
  return { ok: true };
}

/* ---------- §7.7 derived ---------- */
const FORMULAS = { CROSS: (a, b) => a * b, ADD_SPREAD: (a, x) => a + x, INVERSE: (a) => 1 / a };
export function derive(s, date) {
  s.types
    .filter((t) => t.state === 'ACTIVE' && isDerived(t))
    .forEach((t) => {
      const ins = t.derived.inputs.map((k) => current(s, k, date));
      if (ins.some((x) => !x || !['PUBLISHED', 'CARRIED'].includes(x.status))) return;
      const args = ins.map((x) => x.value);
      const value = round(FORMULAS[t.derived.fn](...args, ...(t.derived.arg != null ? [t.derived.arg] : [])), t.dp);
      const was = current(s, t.key, date);
      if (was && was.value === value) return;
      if (was) was.status = 'SUPERSEDED';
      const at = ins.map((x) => x.publishedAt ?? x.at).sort().pop();
      newFixing(s, { inst: t.key, date, version: was ? was.version + 1 : 1, status: 'PUBLISHED', value, src: 'derived', method: t.derived.fn, used: ins.map((x) => `${x.inst} v${x.version} = ${fVal(x.value, typeOf(s, x.inst).dp)}`), at, publishedAt: at, by: 'auto', tver: t.version, supersedes: was?.id });
    });
}

/* ---------- §7.6 people's actions ---------- */
export const collectDue = (s) => {
  const due = s.fixings.filter((f) => f.date === s.date && f.status === 'EXPECTED' && typeOf(s, f.inst)?.time <= s.min);
  due.forEach((f) => collect(s, f));
  return { ok: true, count: due.length };
};
export function approveFixing(s, f) {
  if (f.status !== 'PENDING_APPROVAL') return { error: 'This fixing is not waiting for approval.' };
  if (f.requestedBy === s.user) return { error: 'You entered this value, so you cannot approve it.' };
  if (f.kind === 'announce') {
    const was = s.fixings.find((x) => x.inst === f.inst && x.date === f.date && x.id !== f.id && x.status !== 'SUPERSEDED');
    if (was) {
      was.status = 'SUPERSEDED';
      f.version = was.version + 1;
      f.supersedes = was.id;
    }
  }
  if (f.kind === 'carry') {
    Object.assign(f, { status: 'CARRIED', publishedAt: nowStamp(s), by: s.user });
    resolveFor(s, f.inst, f.date, `Resolved by the service: carry approved at ${fHm(s.min)} by ${s.user}.`, ['RATE_CHECK_FAILED']);
    derive(s, f.date);
    return { ok: true };
  }
  return publish(s, f, s.user);
}
export function rejectFixing(s, f) {
  if (f.status !== 'PENDING_APPROVAL') return { error: 'This fixing is not waiting for approval.' };
  if (f.requestedBy === s.user) return { error: 'You entered this value, so you cannot approve it.' };
  if (f.kind === 'announce') {
    f.status = 'SUPERSEDED';
    f.reason = `Rejected: ${f.reason}`;
    return { ok: true };
  }
  Object.assign(f, { status: 'EXPECTED', value: null, src: null });
  return collect(s, f);
}
export function manualFixing(s, f, { value, evidence, reason }) {
  if (!(Number(value) > 0) || !String(evidence ?? '').trim()) return { error: 'A value and evidence are both required.' };
  const t = typeOf(s, f.inst);
  Object.assign(f, { status: 'PENDING_APPROVAL', value: round(Number(value), t.dp), src: 'MANUAL', method: 'MANUAL', kind: 'manual', evidence, reason, requestedBy: s.user, at: nowStamp(s), tver: t.version });
  return { ok: true };
}
export function carryPrevious(s, f) {
  const prev = previousFixing(s, f.inst, f.date);
  if (f.status !== 'MISSING' || !prev) return { error: 'There is no previous fixing to carry.' };
  Object.assign(f, { status: 'PENDING_APPROVAL', value: prev.value, src: `carried from ${fDay(prev.date)}`, carriedFrom: prev.date, kind: 'carry', reason: 'Carry the previous fixing', requestedBy: s.user, at: nowStamp(s) });
  return { ok: true };
}
export function enterNewRate(s, key, { value, evidence, reason }) {
  if (!(Number(value) > 0) || !String(evidence ?? '').trim()) return { error: 'A value and evidence are both required.' };
  const t = s.types.find((x) => x.key === key);
  if (s.fixings.some((x) => x.inst === key && x.status === 'PENDING_APPROVAL')) return { error: 'A new rate is already waiting for approval.' };
  const f = newFixing(s, { inst: key, date: s.date, status: 'PENDING_APPROVAL', value: round(Number(value), t.dp), src: 'MANUAL', method: 'MANUAL', kind: 'announce', evidence, reason, requestedBy: s.user, at: nowStamp(s), tver: t.version });
  return { ok: true, id: f.id };
}

/* ---------- §7.8 correction ---------- */
export const proposedCorrection = (s, f) => round(f.value * 1.002, typeOf(s, f.inst).dp);
export function requestCorrection(s, f, { value, reason }) {
  if (f.status !== 'PUBLISHED' || isDerived(typeOf(s, f.inst))) return { error: 'Only a published, non-derived fixing can be corrected.' };
  if (!(Number(value) > 0) || !String(reason ?? '').trim()) return { error: 'A corrected value and a reason are both required.' };
  if (f.correction) return { error: 'A correction is already waiting for approval.' };
  f.correction = { value: round(Number(value), typeOf(s, f.inst).dp), reason, requestedBy: s.user, at: nowStamp(s) };
  return { ok: true };
}
export function approveCorrection(s, f) {
  const c = f.correction;
  if (!c) return { error: 'No correction is waiting.' };
  if (c.requestedBy === s.user) return { error: 'You requested this, so you cannot approve it.' };
  f.status = 'SUPERSEDED';
  delete f.correction;
  const nf = newFixing(s, { ...structuredClone({ inst: f.inst, date: f.date, quotes: f.quotes, checks: f.checks, tver: f.tver }), version: f.version + 1, status: 'PUBLISHED', value: c.value, src: f.src, method: 'CORRECTION', reason: `Correction: ${c.reason}`, requestedBy: c.requestedBy, at: c.at, publishedAt: nowStamp(s), by: s.user, supersedes: f.id });
  derive(s, f.date);
  const dp = typeOf(s, f.inst).dp;
  raise(s, { type: 'RATE_CORRECTED', cls: 'INFO', subject: f.inst, date: f.date, fixingId: nf.id, message: `${instName(s, f.inst)} for ${fDay(f.date)} corrected from ${fVal(f.value, dp)} to ${fVal(c.value, dp)}. Modules notified: ${impactOf(f.inst).join('; ')}.`, blocks: 'Nothing' });
  return { ok: true, id: nf.id };
}
export function declineCorrection(s, f) {
  if (!f.correction) return { error: 'No correction is waiting.' };
  if (f.correction.requestedBy === s.user) return { error: 'You requested this, so you cannot approve it.' };
  delete f.correction;
  return { ok: true };
}

/* ---------- §7.9 serving ---------- */
export function getRate(s, inst, date) {
  const t = typeOf(s, inst);
  const c = current(s, inst, date);
  if (c?.status === 'PUBLISHED') return { status: 'FINAL', value: c.value, fixing: c, date, text: 'Today’s published fixing' };
  if (c?.status === 'CARRIED') return { status: 'CARRIED', value: c.value, fixing: c, date, text: 'Carried forward by policy — flagged' };
  if (c?.status === 'PENDING_APPROVAL' && !isAnnounced(t)) return { status: 'PROVISIONAL', value: c.value, fixing: c, date, text: 'Not yet approved — most modules will not accept it' };
  const p = previousFixing(s, inst, date);
  if (p && isAnnounced(t)) return { status: 'FINAL', value: p.value, fixing: p, date: p.date, text: `In force since ${fDay(p.date)}, until the next announcement` };
  if (p) {
    const age = daysBetween(p.date, date);
    return { status: 'PREVIOUS', value: p.value, fixing: p, date: p.date, age, text: `Latest earlier fixing, ${age} day${age === 1 ? '' : 's'} old — from ${fDay(p.date)}` };
  }
  return { status: 'MISSING', value: null, text: 'No value' };
}

/* ---------- §7.10 board rates and quotes ---------- */
export const USD_CLOSE = 'FX.USDNGN.CLOSE';
export function boardPreview(s) {
  const r = getRate(s, USD_CLOSE, s.date);
  const mid = r.value;
  return { mid, basis: { status: r.status, date: r.date }, rows: SEGMENTS.map((segment) => ({ segment, margin: s.margins[segment], buy: round(mid * (1 - s.margins[segment] / 100), 2), sell: round(mid * (1 + s.margins[segment] / 100), 2) })) };
}
export const boardInForce = (s) => s.board.find((b) => b.status === 'In force') ?? null;
export function proposeBoard(s) {
  if (s.board.some((b) => b.status === 'Pending approval')) return { error: 'A board rate is already waiting for approval.' };
  const p = boardPreview(s);
  if (p.mid == null) return { error: 'There is no market rate to base it on.' };
  s.seq.board += 1;
  s.board.unshift({ id: `BR-${s.seq.board}`, effective: nowStamp(s), ...p, proposedBy: s.user, status: 'Pending approval' });
  return { ok: true, id: `BR-${s.seq.board}` };
}
export function decideBoard(s, b, approve) {
  if (b.status !== 'Pending approval') return { error: 'This version is not waiting for approval.' };
  if (b.proposedBy === s.user) return { error: 'You proposed this, so you cannot approve it.' };
  if (approve) {
    const was = boardInForce(s);
    if (was) was.status = 'Superseded';
    Object.assign(b, { status: 'In force', effective: nowStamp(s), approvedBy: s.user });
  } else Object.assign(b, { status: 'Declined', decidedBy: s.user });
  return { ok: true };
}
// the foreign currencies a quote can be in: USD (the board rate itself) and every currency with an active close against
// USD (FX.EURUSD.CLOSE, FX.GBPUSD.CLOSE…), quoted through the USD board rate (8 Dec 2026)
export const quoteCurrencies = (s) => ['USD', ...s.types.filter((t) => t.state === 'ACTIVE').map((t) => /^FX\.([A-Z]{3})USD\.CLOSE$/.exec(t.key)?.[1]).filter(Boolean)];
export function quoteRate(s, side, segment, ccy = 'USD') {
  const row = boardInForce(s)?.rows.find((r) => r.segment === segment);
  if (!row) return null;
  const usd = side === 'BUY' ? row.sell : row.buy;
  if (ccy === 'USD') return usd;
  const cross = getRate(s, `FX.${ccy}USD.CLOSE`, s.date).value;
  return cross == null ? null : round(usd * cross, 2);
}
export function issueQuote(s, { side, segment, amount, ccy = 'USD' }) {
  const rate = quoteRate(s, side, segment, ccy);
  if (rate == null) return { error: `There is no rate to quote ${ccy} at.` };
  if (!(Number(amount) > 0)) return { error: 'Enter an amount above zero.' };
  s.seq.quote += 1;
  const q = { ref: `Q${String(s.seq.quote).padStart(4, '0')}`, side, ccy, segment, amount: Number(amount), rate, ngn: round(Number(amount) * rate, 2), issued: nowStamp(s), day: s.date, expires: stamp(s.date, s.min + 5), status: 'VALID' };
  s.quotes.unshift(q);
  return { ok: true, ref: q.ref };
}
export function useQuote(s, ref) {
  const q = s.quotes.find((x) => x.ref === ref);
  if (q?.status !== 'VALID') return { error: 'This quote can no longer be used.' };
  q.status = 'CONSUMED';
  q.usedAt = nowStamp(s);
  return { ok: true };
}
const expireQuotes = (s) => s.quotes.forEach((q) => q.status === 'VALID' && (q.day !== s.date || absMin(q.expires) <= absMin(nowStamp(s))) && (q.status = 'EXPIRED'));

/* ---------- rate types: create, change, review ---------- */
export const typeStatus = (t) => (t.state === 'ACTIVE' ? (t.pending ? 'Active · change pending' : 'Active') : t.state === 'PENDING' ? 'Pending approval' : t.state === 'DRAFT' ? 'Draft' : 'Retired');
export function validateType(s, d, isNew) {
  const out = [];
  if (!/^[A-Z0-9.]+$/.test(d.key ?? '')) out.push('The key may hold capitals, digits and dots only.');
  else if (isNew && s.types.some((t) => t.key === d.key)) out.push('That key already exists');
  if (!String(d.name ?? '').trim()) out.push('A name is required.');
  if (!d.derived) {
    if (!d.sources?.length) out.push('Choose at least one source.');
    if (['MEDIAN', 'AVERAGE'].includes(d.method) && d.sources.length < Math.max(2, d.minSources)) out.push(`The method needs at least ${Math.max(2, d.minSources)} sources`);
    if (!(d.moveTol > 0) || !(d.crossTol > 0)) out.push('Both tolerances must be above zero.');
    if (d.freq === 'DAILY' && d.time == null) out.push('A fixing time is required.');
    if (d.fallback === 'CARRY' && !(d.carryDays >= 1)) out.push('Carry for at least one day.');
  }
  return out;
}
export const REVIEW_FIELDS = [
  ['moveTol', 'Move tolerance %'],
  ['crossTol', 'Source agreement %'],
  ['method', 'How the value is chosen', (v) => METHODS[v]?.label ?? v],
  ['approval', 'Publication', (v) => (v === 'ALWAYS' ? 'Always needs a second person' : 'Automatic when every check passes')],
  ['fallback', 'If no fixing', (v) => (v === 'CARRY' ? 'Carry the previous fixing' : 'Block')],
  ['carryDays', 'Carry for at most (days)'],
  ['time', 'Fixing time', (v) => (v == null ? 'On announcement' : fHm(v))],
  ['maxAge', 'Oldest acceptable quote (min)'],
  ['minSources', 'Minimum valid sources'],
  ['sources', 'Sources, in order', (v) => v.map(sourceName).join(' → ')],
];
export function typeDiff(a, b) {
  return REVIEW_FIELDS.filter(([k]) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map(([k, label, f = (v) => String(v ?? '—')]) => ({ key: k, label, from: f(a[k]), to: f(b[k]) }));
}
const META = ['pending', 'version', 'state', 'requestedBy', 'requestedAt', 'approvedBy'];
const strip = (x) => Object.fromEntries(Object.entries(x).filter(([k]) => !META.includes(k)));
export function submitType(s, d, isNew) {
  const errors = validateType(s, d, isNew);
  if (errors.length) return { errors };
  const clean = strip({ ...d, tenors: d.tenors?.length ? d.tenors : [''] });
  if (isNew) {
    s.types.push({ ...clean, version: '1.0', state: 'PENDING', requestedBy: s.user, requestedAt: nowStamp(s) });
    return { ok: true };
  }
  const t = s.types.find((x) => x.key === d.key);
  if (t.state === 'DRAFT') {
    Object.assign(t, clean, { state: 'PENDING', requestedBy: s.user, requestedAt: nowStamp(s) });
    return { ok: true };
  }
  if (t.pending) return { errors: ['A change is already waiting for approval.'] };
  if (JSON.stringify(strip(t)) === JSON.stringify(strip({ ...t, ...clean }))) return { errors: ['Nothing has changed.'] };
  t.pending = { draft: clean, requestedBy: s.user, at: nowStamp(s) };
  return { ok: true };
}
export function decideType(s, key, approve) {
  const t = s.types.find((x) => x.key === key);
  const who = t.state === 'PENDING' ? t.requestedBy : t.pending?.requestedBy;
  if (!who) return { error: 'Nothing is waiting for approval.' };
  if (who === s.user) return { error: 'You requested this, so you cannot approve it.' };
  if (t.state === 'PENDING') {
    if (!approve) {
      t.state = 'DRAFT';
      return { ok: true };
    }
    Object.assign(t, { state: 'ACTIVE', version: '1.0', approvedBy: s.user });
    expect(s);
    return { ok: true };
  }
  if (approve) {
    const { draft } = t.pending;
    Object.assign(t, draft, { version: nextVersion(t.version), approvedBy: s.user });
  }
  delete t.pending;
  return { ok: true };
}

/* ---------- §13 exceptions ---------- */
const SERVICE_RESOLVED = ['RATE_FIXING_MISSED', 'RATE_SOURCE_DISCREPANCY', 'RATE_TOLERANCE_BREACH', 'RATE_CHECK_FAILED'];
export const isOpen = (e) => e.status !== 'RESOLVED';
export function raise(s, o) {
  const was = s.exceptions.find((e) => isOpen(e) && e.type === o.type && e.subject === o.subject && e.date === o.date);
  if (was) return was;
  s.seq.exc += 1;
  const at = nowStamp(s);
  const e = { id: `EXC-${s.seq.exc}`, ...o, at, status: 'OPEN', owner: null, history: [{ at, by: 'the service', what: 'Raised' }] };
  s.exceptions.unshift(e);
  return e;
}
export function resolveFor(s, subject, date, note, also = []) {
  s.exceptions
    .filter((e) => isOpen(e) && e.subject === subject && (date == null || e.date === date) && [...SERVICE_RESOLVED, ...also].includes(e.type))
    .forEach((e) => {
      e.status = 'RESOLVED';
      e.resolution = note;
      e.history.push({ at: nowStamp(s), by: 'the service', what: note });
    });
}
export const serviceResolves = (e) => e.type !== 'RATE_CORRECTED';
export function acknowledge(s, e) {
  if (e.status !== 'OPEN') return { error: 'Only an open exception can be acknowledged.' };
  e.history.push({ at: nowStamp(s), by: s.user, what: 'Acknowledged' });
  if (e.type === 'RATE_CORRECTED') {
    e.status = 'RESOLVED';
    e.resolution = `Acknowledged by ${s.user}.`;
  } else e.status = 'ACKNOWLEDGED';
  return { ok: true };
}
export function takeOwnership(s, e) {
  e.owner = s.user;
  e.history.push({ at: nowStamp(s), by: s.user, what: 'Took ownership' });
  return { ok: true };
}
export function addNote(s, e, note) {
  if (!String(note ?? '').trim()) return { error: 'Write a note first.' };
  e.history.push({ at: nowStamp(s), by: s.user, what: `Note: ${note.trim()}` });
  return { ok: true };
}

/* ---------- sources ---------- */
export function setCondition(s, src, cond) {
  const was = s.cond[src];
  s.cond[src] = cond;
  if (cond === 'down' && was !== 'down') raise(s, { type: 'RATE_SOURCE_DOWN', cls: 'WARNING', subject: src, date: s.date, message: `${sourceName(src)} is unavailable`, blocks: 'Nothing by itself; fixings fall back' });
  if (cond === 'healthy') resolveFor(s, src, null, `Resolved by the service: ${sourceName(src)} healthy again at ${fHm(s.min)}.`, ['RATE_SOURCE_DOWN']);
  return { ok: true };
}

/* ---------- §7.11 the scheduler (demonstration clock) ---------- */
export function advance(s, minutes) {
  s.min = Math.min(s.min + minutes, 23 * 60 + 59);
  collectDue(s);
  expireQuotes(s);
  return { ok: true };
}
export function nextDay(s) {
  s.date = nextBusinessDay(s.date);
  s.min = 8 * 60 + 30;
  expect(s);
  expireQuotes(s);
  return { ok: true };
}

/* ---------- §15 seed ---------- */
// a morning's worth of exceptions, so the Exceptions page opens with work on it: open, acknowledged, corrected and resolved
function seedExceptions(s, today, days) {
  const y = days.at(-1);
  const y2 = days.at(-2);
  const add = (o, raisedMin, more = []) => {
    s.seq.exc += 1;
    const at = stamp(o.date, raisedMin);
    s.exceptions.unshift({ id: `EXC-${s.seq.exc}`, owner: null, status: 'OPEN', ...o, at, history: [{ at, by: 'the service', what: 'Raised' }, ...more] });
  };
  add({ type: 'RATE_SOURCE_DOWN', cls: 'WARNING', subject: 'REFINITIV', date: y2, status: 'RESOLVED', message: 'Refinitiv (Reuters) is unavailable', blocks: 'Nothing by itself; fixings fall back', resolution: 'Resolved by the service: Refinitiv (Reuters) healthy again at 11:42.' }, 10 * 60 + 58, [{ at: stamp(y2, 11 * 60 + 42), by: 'the service', what: 'Resolved by the service: Refinitiv (Reuters) healthy again at 11:42.' }]);
  add({ type: 'RATE_FIXING_MISSED', cls: 'BLOCKING', subject: 'IR.NIBOR:6M', date: y2, status: 'RESOLVED', message: 'Nigerian Interbank Offered Rate · 6M: no valid quote at 12:00. This rate blocks: modules that reset on it will not proceed (the Accruals run will not roll the date).', blocks: 'Modules that reset on this rate will not proceed; the Accruals run will not roll the date.', owner: PEOPLE.RATES, resolution: 'Resolved by the service: fixing published at 12:25 from FMDQ.' }, 12 * 60, [
    { at: stamp(y2, 12 * 60 + 6), by: PEOPLE.RATES, what: 'Took ownership' },
    { at: stamp(y2, 12 * 60 + 25), by: 'the service', what: 'Resolved by the service: fixing published at 12:25 from FMDQ.' },
  ]);
  add({ type: 'RATE_TOLERANCE_BREACH', cls: 'WARNING', subject: 'FX.USDNGN.CLOSE', date: y, status: 'RESOLVED', message: 'USD/NGN market close: moved 2.4% from the previous close, beyond the 2% day-on-day tolerance. Waiting for an approver.', blocks: 'Publication of this fixing', owner: PEOPLE.HEAD, resolution: `Approved by ${PEOPLE.HEAD} against the FMDQ closing bulletin.` }, 16 * 60 + 32, [
    { at: stamp(y, 16 * 60 + 40), by: PEOPLE.HEAD, what: 'Took ownership' },
    { at: stamp(y, 16 * 60 + 51), by: PEOPLE.HEAD, what: 'Note: Checked against the FMDQ closing bulletin; the move is real.' },
    { at: stamp(y, 16 * 60 + 52), by: 'the service', what: `Approved by ${PEOPLE.HEAD} against the FMDQ closing bulletin.` },
  ]);
  add({ type: 'RATE_CORRECTED', cls: 'INFO', subject: 'IR.NIBOR:1M', date: y, message: `Nigerian Interbank Offered Rate · 1M for ${fDay(y)} corrected from 25.35 to 25.20. Modules notified: ${impactOf('IR.NIBOR:1M').join('; ')}.`, blocks: 'Nothing' }, 17 * 60 + 15);
  add({ type: 'RATE_SOURCE_DOWN', cls: 'WARNING', subject: 'BLOOMBERG', date: today, status: 'RESOLVED', message: 'Bloomberg is unavailable', blocks: 'Nothing by itself; fixings fall back', resolution: 'Resolved by the service: Bloomberg healthy again at 09:20.' }, 8 * 60 + 52, [{ at: stamp(today, 9 * 60 + 20), by: 'the service', what: 'Resolved by the service: Bloomberg healthy again at 09:20.' }]);
  add({ type: 'RATE_MAPPING_MISSING', cls: 'WARNING', subject: 'FX.GBPUSD.CLOSE', date: today, message: 'GBP/USD closing rate: Bloomberg no longer recognises the mapped code GBPUSD Curncy, so its quotes are ignored. A new code must be mapped.', blocks: 'Nothing yet; at 17:00 the fixing would have one source, below the two-source minimum.' }, 9 * 60 + 24);
  add({ type: 'RATE_STALE', cls: 'WARNING', subject: 'FX.USDNGN.CLOSE', date: today, status: 'ACKNOWLEDGED', owner: PEOPLE.RATES, message: `USD/NGN market close: the board rate in force rests on the close of ${fDay(y)}; today's close does not fix until 16:30.`, blocks: 'Nothing; customer quotes keep using the board rate in force.' }, 9 * 60 + 40, [
    { at: stamp(today, 9 * 60 + 48), by: PEOPLE.RATES, what: 'Acknowledged' },
    { at: stamp(today, 9 * 60 + 49), by: PEOPLE.RATES, what: 'Took ownership' },
    { at: stamp(today, 9 * 60 + 55), by: PEOPLE.RATES, what: 'Note: Will propose a new board rate once the 16:30 close is published.' },
  ]);
  add({ type: 'RATE_SOURCE_DISCREPANCY', cls: 'WARNING', subject: 'IR.NIBOR:3M', date: today, message: 'Nigerian Interbank Offered Rate · 3M: FMDQ shows 25.65 and Refinitiv 25.92, 1.05% apart, beyond the 1% cross-source tolerance.', blocks: 'Nothing yet; if it persists the 12:00 fixing will need an approver.' }, 10 * 60 + 5);
}
export function seedState(start, user) {
  const s = { date: start, min: 10 * 60 + 30, user, types: structuredClone(SEED_TYPES), cond: Object.fromEntries(SOURCES.map((x) => [x.key, 'healthy'])), fixings: [], log: [], exceptions: [], quotes: [], board: [], margins: { Corporate: 0.4, SME: 0.8, Retail: 1.2 }, seq: { fix: 0, exc: 100, quote: 0, board: 0 } };
  const days = [];
  for (let d = prevBusinessDay(start); days.length < 10; d = prevBusinessDay(d)) days.unshift(d);
  days.forEach((d, i) => {
    if (i === 0)
      s.types.filter(isAnnounced).forEach((t) => newFixing(s, { inst: t.key, date: d, status: 'PUBLISHED', value: t.base[''], src: 'CBN', method: 'MANUAL', at: stamp(d, 600), publishedAt: stamp(d, 600), by: 'auto', tver: '1.0', evidence: t.key === 'IR.MPR' ? 'CBN MPC communiqué' : 'CBN customs rate circular' }));
    s.types
      .filter((t) => !isDerived(t) && t.freq === 'DAILY')
      .forEach((t) =>
        instrumentsOf(t).forEach((inst) => {
          const f = newFixing(s, { inst, date: d, tver: '1.0' });
          collect(s, f, { now: t.time, seeding: true });
        })
      );
  });
  expect(s);
  // the board rate in force at the start: today's close has not fixed yet, so it rests on the previous one
  const p = boardPreview(s);
  s.seq.board = 1;
  s.board.push({ id: 'BR-1', effective: nowStamp(s), ...p, proposedBy: PEOPLE.RATES, approvedBy: PEOPLE.HEAD, status: 'In force' });
  // one change prepared by a colleague, so a reviewer has something to decide
  const sofr = s.types.find((t) => t.key === 'IR.TSOFR');
  sofr.pending = { draft: { ...strip(structuredClone(sofr)), crossTol: 0.75 }, requestedBy: PEOPLE.RATES, at: stamp(start, 9 * 60 + 5) };
  seedExceptions(s, start, days);
  return s;
}
export { IMPACT };
