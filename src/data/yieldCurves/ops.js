// Configuration › Market Risks › Yield Curves and Pricing: daily curve builds, versions, the Curve Build Monitor and its
// actions (EGORA-BRD-YCP-001 Part 3 and 10.1 to 10.4). Inputs are read from Market Data Governance: the day's values on
// the Workbench, else the last published (illustrative) value of the item.
import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from '../mockData.js';
import { num } from '../products/core.js';
import { BUSINESS_DATE, mdState, onMarketDataPublished, prevBusinessDay, todaysSet } from '../marketData/ops.js';
import { itemByCode } from '../marketData/defs.js';
import { curveByCode, curveStore, methodKey, pricingFor } from './defs.js';
import { buildCurve, daysBetween, pillarDate, tenorOrder } from './math.js';

const ME = () => CURRENT_USER.name;
// the published values of the curve inputs the Workbench doesn't carry (illustrative, BRD dataset)
const PUBLISHED = {
  'NGN.DEP.ON': 16.5,
  'NGN.DEP.1M': 17.0,
  'NGN.DEP.3M': 17.6,
  'NGN.DEP.6M': 18.4,
  'NGN.DEP.1Y': 19.3,
  'USD.SOFR.1M': 4.32,
  'USD.SOFR.3M': 4.3,
  'USD.SOFR.6M': 4.25,
  'USD.SOFR.OIS.1Y': 4.15,
  'USD.SOFR.OIS.2Y': 3.95,
  'USD.SOFR.OIS.3Y': 3.85,
  'NGN.GOVT.YLD.3M': 19.1,
  'NGN.GOVT.YLD.6M': 19.4,
  'NGN.GOVT.YLD.1Y': 19.6,
  'NGN.GOVT.YLD.2Y': 18.9,
  'NGN.GOVT.YLD.5Y': 17.7,
  'NGN.GOVT.YLD.10Y': 18.3,
  'NGN.NIBOR.ON': 18.9,
  'NGN.NIBOR.1Y': 20.6,
  // 17 Dec 2026: inputs of the added curves
  'NGN.NIBOR.1M': 19.2,
  'GBP.SONIA.1M': 4.7, 'GBP.SONIA.3M': 4.62, 'GBP.SONIA.6M': 4.5, 'GBP.SONIA.OIS.1Y': 4.3, 'GBP.SONIA.OIS.2Y': 4.05,
  'EUR.ESTR.1M': 2.9, 'EUR.ESTR.3M': 2.82, 'EUR.ESTR.6M': 2.7, 'EUR.ESTR.OIS.1Y': 2.55, 'EUR.ESTR.OIS.2Y': 2.4,
  'NGN.TBILL.1M': 17.2, 'NGN.TBILL.3M': 17.8, 'NGN.TBILL.6M': 18.3, 'NGN.TBILL.1Y': 18.9,
  'NGN.REPO.ON': 16.2, 'NGN.REPO.1M': 16.8, 'NGN.REPO.3M': 17.3, 'NGN.REPO.6M': 17.9,
  'USD.DEP.ON': 4.35, 'USD.DEP.1M': 4.4, 'USD.DEP.3M': 4.45, 'USD.DEP.6M': 4.5, 'USD.DEP.1Y': 4.55,
  'NGN.NITTY.1M': 17.4, 'NGN.NITTY.3M': 18.0, 'NGN.NITTY.6M': 18.6, 'NGN.NITTY.1Y': 19.1,
  'EUR.EURIBOR.1M': 2.95, 'EUR.EURIBOR.3M': 3.0, 'EUR.EURIBOR.6M': 3.05, 'EUR.EURIBOR.1Y': 3.1,
  'NGN.TBILL.YLD.1M': 17.9, 'NGN.TBILL.YLD.3M': 18.6, 'NGN.TBILL.YLD.6M': 19.2, 'NGN.TBILL.YLD.9M': 19.6, 'NGN.TBILL.YLD.1Y': 20.1,
  'USD.UST.YLD.3M': 4.35, 'USD.UST.YLD.1Y': 4.2, 'USD.UST.YLD.2Y': 4.05, 'USD.UST.YLD.5Y': 4.1, 'USD.UST.YLD.10Y': 4.3,
  'FGN.EURO.YLD.2Y': 7.9, 'FGN.EURO.YLD.5Y': 9.1, 'FGN.EURO.YLD.10Y': 10.2,
  'EURNGN.OFFICIAL.CLOSE': 1755.4, 'EURNGN.FWD.1M': 21.5, 'EURNGN.FWD.3M': 66.2, 'EURNGN.FWD.6M': 135.8, 'EURNGN.FWD.1Y': 280.4,
  'GBPNGN.OFFICIAL.CLOSE': 2026.9, 'GBPNGN.FWD.1M': 24.1, 'GBPNGN.FWD.3M': 74.6, 'GBPNGN.FWD.6M': 152.3, 'GBPNGN.FWD.1Y': 314.7,
};
const PREVIOUS = { 'NGN.NIBOR.6M': 20.05, 'NGN.NIBOR.3M': 19.75 };

/**
 * One market data value for a curve input on a date. Today: the Workbench row (if it holds a usable value), else the
 * item's published value. The previous day: the item's official history, else its published value moved slightly.
 */
export function inputValue(code, date, tenor = '') {
  const md = mdState();
  if (date === BUSINESS_DATE) {
    const ds = todaysSet();
    const row = md.rows.find((r) => r.daySet === ds?.id && r.item === code && (r.tenor ?? '') === (code === 'USDNGN.FWD.POINTS' ? tenor : ''));
    if (row) return ['Missing', 'Rejected', 'Unmapped'].includes(row.status) || row.value == null ? null : row.value;
    return PUBLISHED[code] ?? null;
  }
  const h = (md.history[code] ?? []).filter((x) => x.status === 'Official' && x.date === date && (x.tenor ?? '') === (code === 'USDNGN.FWD.POINTS' ? tenor : ''));
  if (h.length) return h.at(-1).value;
  const base = PREVIOUS[code] ?? (PUBLISHED[code] != null ? PUBLISHED[code] * 0.996 : null);
  if (base == null) return null;
  // 17 Dec 2026: days before the previous one (the curve history) drift a little, so each day's curve differs
  const back = Math.round((Date.parse(prevBusinessDay(BUSINESS_DATE)) - Date.parse(date)) / 864e5);
  if (back <= 0) return Math.round(base * 10000) / 10000;
  return Math.round(base * (1 - back * 0.0011 + Math.sin(back * 1.3 + code.length) * 0.004) * 10000) / 10000;
}
const mdVersionOf = (date) => {
  const v = mdState().versions.filter((x) => x.date === date && x.cls === 'Official EOD' && x.status === 'Published').at(-1);
  return v ? `${v.no}, published ${v.at.slice(11, 16)}` : 'V1, published 17:52';
};

/* ---------- the build (10.1, 10.3) ---------- */
/** Builds one curve for a date from the latest published data. Never stores anything. */
export function buildFor(rec, date) {
  const c = rec.v;
  const read = [];
  const pillars = [];
  let skipped = 0;
  for (const p of [...(c.pillars ?? [])].sort((a, b) => tenorOrder(a.tenor) - tenorOrder(b.tenor))) {
    const value = inputValue(p.item, date, p.tenor);
    read.push(`${p.tenor} ${value == null ? 'missing' : value.toFixed(c.method === 'FX spot plus points' ? 2 : 2)}`);
    if (value == null) {
      if (p.mandatory === 'Yes') return { status: 'Failed', problem: `Mandatory pillar ${p.tenor} has no approved value (YCP-021)`, fix: `Provide ${p.item} in market data; the curve rebuilds itself when it is published`, read, missingItem: p.item, check: 'CHK-01' };
      skipped += 1;
      continue;
    }
    const pdate = pillarDate(date, p.tenor, c.bdc);
    pillars.push({ ...p, date: pdate, days: daysBetween(date, pdate), rate: c.method === 'FX spot plus points' ? value : value / 100 });
  }
  if (pillars.some((p, i) => i > 0 && p.days <= pillars[i - 1].days)) return { status: 'Failed', problem: 'Pillars must have unique tenors in increasing order (YCP-003)', fix: 'Load the calendar in static data, then Rebuild', read, check: 'CHK-04' };
  const spot = c.method === 'FX spot plus points' ? inputValue(c.spotItem, date) : undefined;
  if (c.method === 'FX spot plus points' && spot == null) return { status: 'Failed', problem: `Mandatory spot ${c.spotItem} has no approved value (YCP-021)`, fix: `Provide ${c.spotItem} in market data`, read, check: 'CHK-01' };
  const built = buildCurve({ method: methodKey(c.method) }, pillars, { spot, factor: num(c.pointFactor) || 1 });
  if (!built.fx) {
    const bad = built.points.find((p, i) => p.df <= 0 || (!c.allowNegative && (p.df > 1 || (i > 0 && p.df >= built.points[i - 1].df))));
    if (bad) return { status: 'Failed', problem: `${c.code} has a discount factor that is not positive or not falling at ${bad.tenor} (YCP-023)`, fix: 'Correct the value in market data; the curve rebuilds itself', read, check: 'CHK-03' };
    const tol = num(c.repriceTol) ?? 0.0001;
    if (built.maxErr > tol) return { status: 'Failed', problem: `${c.code} does not reprice: error ${built.maxErr.toFixed(6)}% above ${tol}% (YCP-022)`, fix: 'Correct the value in market data, or the pillar’s day count or compounding, then Rebuild', read, check: 'CHK-02' };
  }
  const points = built.points.map((p) => ({ ...p, date: pillars.find((x) => x.tenor === p.tenor)?.date }));
  return { status: skipped ? 'Built with warning' : 'Built', problem: skipped ? `${skipped} optional pillar skipped; the gap is interpolated (YCP-032)` : '', fix: skipped ? 'View Points; the curve is usable' : '', read, points, spot, maxErr: built.maxErr, fx: built.fx };
}

/* ---------- store: versions and the day's build results ---------- */
const CODE_NO = (code) => String(curveByCode(code)?.id.slice(-3) ?? '000');
const versionId = (code, date, n) => `CV-${date.replace(/-/g, '')}-${CODE_NO(code)}-${n}`;
let state = null;
const listeners = new Set();
function runBuilds(date, versions, results, { trigger = 'MarketDataPublished', only } = {}) {
  const entity = mdState().entity;
  const rule = pricingFor(entity).failRule;
  curveStore
    .getAll()
    .filter((r) => r.status === 'Active' && (!only || only.includes(r.v.code)))
    // the FX forward after its discount curves (10.1 step 2)
    .sort((a, b) => (a.v.purpose === 'FX forward') - (b.v.purpose === 'FX forward'))
    .forEach((r) => {
      const res = buildFor(r, date);
      const n = versions.filter((v) => v.curve === r.v.code && v.date === date).length + 1;
      if (res.status !== 'Failed') {
        const v = { id: versionId(r.v.code, date, n), curve: r.v.code, date, n, cls: 'Official EOD', status: res.status, md: mdVersionOf(date), builtAt: `${date}T${new Date().toTimeString().slice(0, 5)}`, points: res.points, spot: res.spot, maxErr: res.maxErr, fx: res.fx, read: res.read, trigger, defVersion: r.version };
        versions.push(v);
        results[r.v.code] = { status: res.status === 'Built' ? 'Built' : 'Built with warning', version: v.id, problem: res.problem, fix: res.fix, read: res.read };
      } else {
        const prev = [...versions].reverse().find((v) => v.curve === r.v.code && v.date < date);
        results[r.v.code] = { status: rule === 'Hold dependent pricing' ? 'Failed: held' : 'Failed: previous used', version: prev?.id ?? '—', previous: true, problem: res.problem, fix: res.fix, read: res.read, missingItem: res.missingItem };
      }
    });
}
// how many business days of curve versions the seed keeps (17 Dec 2026: ten, so Points and Graph has a history to pick from)
const HISTORY_DAYS = 10;
function seed() {
  const versions = [];
  const days = [];
  for (let d = BUSINESS_DATE, i = 1; i < HISTORY_DAYS; i += 1) days.unshift((d = prevBusinessDay(d)));
  days.forEach((d) => runBuilds(d, versions, {}));
  const results = {};
  runBuilds(BUSINESS_DATE, versions, results);
  return { versions, results, audit: [] };
}
const get = () => {
  if (!state) state = seed();
  return state;
};
const set = (next) => {
  state = { ...get(), ...next };
  listeners.forEach((l) => l());
};
export const useYc = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    get
  );
export const ycState = get;
const fail = (error) => ({ ok: false, error });

export const FAILED = ['Failed: previous used', 'Failed: held'];
// a curve's status on the date (only today's builds are kept as results; other dates show their stored versions)
export function resultsFor(date) {
  const s = get();
  if (date === BUSINESS_DATE) return s.results;
  const out = {};
  s.versions.filter((v) => v.date === date).forEach((v) => (out[v.curve] = { status: v.status, version: v.id, problem: '', fix: '', read: v.read }));
  return out;
}
export const versionsOf = (code) => get().versions.filter((v) => v.curve === code);
export const versionById = (id) => get().versions.find((v) => v.id === id) ?? null;
// SCR-03A pillar check: every mandatory pillar has a value now
export function pillarCheck(code) {
  const rec = curveByCode(code);
  const missing = (rec?.v.pillars ?? []).filter((p) => p.mandatory === 'Yes' && inputValue(p.item, BUSINESS_DATE, p.tenor) == null);
  return { ok: !missing.length, missing: missing.map((p) => `${p.tenor} (${p.item})`) };
}
/** Rebuild (SCR-03A): a new version from the latest published data; the earlier one is kept (YCP-025). */
export function rebuild(code, reason, { auto = false } = {}) {
  if (!auto && !reason?.trim()) return fail('A reason is required');
  const chk = pillarCheck(code);
  if (!chk.ok) return fail(`Mandatory pillar ${chk.missing.join(', ')} of ${code} has no approved value (YCP-021)`);
  const versions = [...get().versions];
  const results = { ...get().results };
  runBuilds(BUSINESS_DATE, versions, results, { trigger: auto ? 'Market data corrected (E07)' : 'Rebuild', only: [code] });
  const r = results[code];
  set({ versions, results, audit: [{ at: new Date().toISOString(), event: auto ? 'E07 Market data corrected' : 'E06 Rebuild', curve: code, user: auto ? 'System' : ME(), reason: reason || 'Corrected market data published', result: r.status }, ...get().audit] });
  if (FAILED.includes(r.status)) return fail(r.problem);
  return { ok: true, message: `Rebuild of ${code} created version ${r.version}; consumers notified (YCP-025)` };
}
/** Accept Previous: a reason, audited, no second approver (FR-YC-13). */
export function acceptPrevious(code, reason) {
  if (!reason?.trim()) return fail('A reason is required');
  const r = get().results[code];
  if (!r || !(FAILED.includes(r.status) || r.status === 'Built with warning')) return fail('Only a failed or warned curve can be accepted');
  set({ results: { ...get().results, [code]: { ...r, status: 'Previous accepted', accepted: { by: ME(), reason: reason.trim() } } }, audit: [{ at: new Date().toISOString(), event: 'E10 Previous curve accepted', curve: code, user: ME(), reason: reason.trim(), result: 'Previous accepted' }, ...get().audit] });
  return { ok: true, message: `Previous curve accepted for ${code} on ${BUSINESS_DATE.split('-').reverse().join('/')}: ${reason.trim()} (YCP-027)` };
}
/** Test Build (SCR-01): builds for today from the latest published data without storing it. */
export function testBuild(rec) {
  const res = buildFor(rec, BUSINESS_DATE);
  return res.status === 'Failed' ? { ok: false, error: `Test build failed: ${res.problem}` } : { ok: true, message: `Test build: ${res.status}, max reprice error ${(res.maxErr ?? 0).toFixed(4)}% (nothing stored)` };
}

// E07: a corrected market data version rebuilds every failed curve that reads a changed item
onMarketDataPublished(() => {
  Object.entries(get().results)
    .filter(([, r]) => FAILED.includes(r.status))
    .forEach(([code]) => pillarCheck(code).ok && rebuild(code, '', { auto: true }));
});

// what each curve feeds today (Selected Curve: Detail)
export const USED_BY = {
  'NGN.MM.DISC': 'NGN money market, repo and FX legs (18 open deals)',
  'USD.SOFR.OIS': 'USD money market and FX legs (6 open deals)',
  'NGN.NIBOR.3M.PROJ': '12 floating deals on NGN.NIBOR.3M',
  'USDNGN.FWD': 'FX forwards and swaps (9 open deals)',
  'NGN.GOVT.YIELD': 'Government bills and bonds with no market price',
};
export const itemActive = (code) => itemByCode(code)?.status === 'Active';
