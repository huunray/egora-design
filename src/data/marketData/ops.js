// Configuration › Market Risks › Market Data Governance: daily operation (EGORA-BRD-MDG-001 Part 3 and Part 4).
// One in-memory store for the day sets, the values on the Workbench, requests (override, link code, correction,
// history load), published versions, the time series and the audit trail. The governance engine (mapping, source
// selection, validation, publication) runs here. Values are illustrative.
import { useMemo, useSyncExternalStore } from 'react';
import { CURRENT_USER } from '../mockData.js';
import { todayIso } from '../../utils/format.js';
import { bankEntities } from '../products/refs.js';
import { isBlank, num } from '../products/core.js';
import { MDG_BASE } from '../../config/marketRisk.js';
import { defaultEntity, itemByCode, itemStore, setHistoryReader, settingsFor, sourceStore, syncPriceItems } from './defs.js';

export const ME = () => CURRENT_USER.name;
const OTHER = 'Sarah Ojomo'; // the other market data officer in the seed
const CHECKER = 'Omotoyosi Iodeyeyiwa';

/* ---------- dates ---------- */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (s, n) => {
  const d = new Date(`${s}T00:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const isWeekend = (s) => [0, 6].includes(new Date(`${s}T00:00:00`).getDay());
export const prevBusinessDay = (s) => {
  let d = addDays(s, -1);
  while (isWeekend(d)) d = addDays(d, -1);
  return d;
};
export const BUSINESS_DATE = (() => {
  let d = todayIso();
  while (isWeekend(d)) d = addDays(d, -1);
  return d;
})();
const pastDays = (n) => {
  const out = [];
  let d = BUSINESS_DATE;
  for (let i = 0; i < n; i += 1) {
    d = prevBusinessDay(d);
    out.unshift(d);
  }
  return out;
};
export const dmy = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');
const stamp = (date, time) => `${date}T${time}:00`;
export const hhmm = (at) => (at ? at.slice(11, 16) : '—');
const nowStamp = () => {
  const d = new Date();
  return `${BUSINESS_DATE}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
};
const entityName = (id) => bankEntities().find((e) => e.id === id)?.shortName ?? id;
export const fmtVal = (v, code) => {
  if (v == null || v === '') return '—';
  const dp = num(itemByCode(code)?.v.decimals) ?? 4;
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
};
export const movePct = (today, prev) => (today != null && prev ? ((today - prev) / prev) * 100 : null);
export const pctText = (m) => (m == null ? '—' : `${m >= 0 ? '+' : ''}${m.toFixed(2)}%`);

/* ---------- the governance engine: validation (10.3) ---------- */
/**
 * Checks one value of an item against the item's Validation tab. → { status, rule, message, limit, actual }
 * status: Validated | Warning | Exception | Rejected. `check` is the cross-check source's value, if any.
 */
export function validateValue(code, value, prev, { check, bid, ask, sameDays = 0 } = {}) {
  const it = itemByCode(code)?.v;
  if (!it) return { status: 'Rejected', rule: 'VAL-FMT-01', message: 'No such item' };
  const n = num(value);
  if (n == null) return { status: 'Rejected', rule: 'VAL-FMT-01', message: 'Format or unit not valid (MDG-028)' };
  if (n <= 0 && it.zeroNeg !== 'Allowed') return { status: 'Rejected', rule: 'VAL-ZER-01', message: `${value} is outside the allowed range for ${code} (MDG-020)` };
  if ((!isBlank(it.min) && n < num(it.min)) || (!isBlank(it.max) && n > num(it.max))) return { status: 'Rejected', rule: 'VAL-RNG-01', message: `${fmtVal(n, code)} is outside the allowed range ${it.min} to ${it.max} (MDG-020)` };
  if (bid != null && ask != null && bid > ask) return { status: 'Rejected', rule: 'VAL-BAS-01', message: `Bid is above ask for ${code} (MDG-023)` };
  const m = movePct(n, prev);
  const pctLimit = num(it.tolLimit);
  const absLimit = num(it.absLimit);
  const pctOut = it.tolMethod !== 'Absolute vs previous approved' && pctLimit != null && m != null && Math.abs(m) > pctLimit;
  const absOut = it.tolMethod !== 'Percentage vs previous approved' && absLimit != null && prev != null && Math.abs(n - prev) > absLimit;
  if (pctOut || absOut) {
    const limit = pctOut ? `${pctLimit.toFixed(2)}%` : fmtVal(absLimit, code);
    const actual = pctOut ? `${Math.abs(m).toFixed(2)}%` : fmtVal(Math.abs(n - prev), code);
    return { status: it.severity === 'Hard error' ? 'Rejected' : 'Exception', rule: 'VAL-TOL-01', message: `${code} moved ${m.toFixed(2)}% against a limit of ${limit} (MDG-021)`, limit, actual, check: `Tolerance ${limit}` };
  }
  const diff = num(it.xsrcDiff);
  if (check != null && it.xsrcSource && it.xsrcSource !== 'None' && diff != null && Math.abs(n - check) > diff) return { status: 'Exception', rule: 'VAL-XSR-01', message: `${code} differs from ${it.xsrcSource} by ${fmtVal(Math.abs(n - check), code)}, above ${it.xsrcDiff} (MDG-025)`, limit: it.xsrcDiff, actual: fmtVal(Math.abs(n - check), code) };
  const stale = num(it.staleAfter);
  if (stale != null && sameDays > stale) return { status: 'Warning', rule: 'VAL-STL-01', message: `${code} has not changed for ${sameDays} business days (MDG-022)`, limit: `${stale} BD`, actual: `${sameDays} BD`, check: `Stale: ${sameDays} business days` };
  if (bid != null && ask != null && !isBlank(it.maxSpread)) {
    const sp = ((ask - bid) / ((ask + bid) / 2)) * 100;
    if (sp > num(it.maxSpread)) return { status: 'Warning', rule: 'VAL-SPR-01', message: `Bid-ask spread ${sp.toFixed(2)}% is above ${it.maxSpread}% (MDG-024)` };
  }
  return { status: 'Validated', rule: '', message: 'Passed every check', check: check != null ? `${it.xsrcSource} ${fmtVal(check, code)} agrees` : 'All checks passed' };
}

/* ---------- seed ---------- */
// item → [previous approved, today, rank-1 source, received, cross-check]
const DAY = [
  ['USDNGN.OFFICIAL.CLOSE', 1498.1, 1512.3, 'MARKET_FILE', '17:09', 1511.9, { others: [['VENDOR_A', 2, 1512.25, '17:04', 'Not needed']] }],
  ['USDNGN.FIXING', 1497.5, 1510.8, 'VENDOR_A', '17:02'],
  ['EURNGN.OFFICIAL.CLOSE', 1735.2, 1748.6, 'MARKET_FILE', '17:09'],
  ['GBPNGN.OFFICIAL.CLOSE', 2012.4, 2025.1, 'MARKET_FILE', '17:09'],
  ['NGFGN2034035.PRICE', 91.2, 88.45, 'VENDOR_A', '17:04', 88.4, { others: [['MARKET_FILE', 2, 88.5, '17:09', 'Not needed']] }],
  ['NGFGN2033078.PRICE', 93.1, 93.18, 'VENDOR_A', '17:04', 93.15],
  ['XS2703150412.PRICE', 97.4, 94.85, 'VENDOR_A', '17:05', 94.9],
  ['NGTB27070902.DISC', 18.1, 18.25, 'MARKET_FILE', '17:09'],
  ['NGN.NIBOR.3M', 19.75, 19.75, 'MARKET_FILE', '17:06', null, { sameDays: 2, received: 'prev 17:06' }],
];
const FWD = [
  ['1M', 21.2, 21.5],
  ['3M', 63.4, 63.8],
  ['6M', 127.9, 128.4],
  ['1Y', 259.8, 261.5],
];
let seq = 0;
const rid = () => `V${String((seq += 1)).padStart(4, '0')}`;
let rseq = 1;
const reqId = () => `MDR-${String((rseq += 1)).padStart(6, '0')}`;

function seedRows(daySet) {
  const rows = [];
  for (const [code, prev, today, source, received, check, more = {}] of DAY) {
    const res = validateValue(code, today, prev, { check, sameDays: more.sameDays ?? 0 });
    const sources = [{ source, rank: '1', value: today, time: received, result: 'Selected' }, ...(more.others ?? []).map(([s, r, v, t, why]) => ({ source: s, rank: String(r), value: v, time: t, result: why })), ...(check != null ? [{ source: 'VENDOR_B', rank: 'check', value: check, time: '17:12', result: Math.abs(today - check) <= (num(itemByCode(code)?.v.xsrcDiff) ?? Infinity) ? 'Agrees' : 'Differs' }] : [])];
    rows.push({ id: rid(), daySet, item: code, tenor: '', side: 'Mid', prev, value: today, source, rank: 1, received: more.received ?? received, status: res.status, rule: res.rule, message: res.message, limit: res.limit, actual: res.actual, check: res.check ?? res.message, sources });
  }
  for (const [tenor, prev, today] of FWD) {
    const fallback = tenor === '1Y';
    rows.push({
      id: rid(),
      daySet,
      item: 'USDNGN.FWD.POINTS',
      tenor,
      side: 'Mid',
      prev,
      value: today,
      source: fallback ? 'VENDOR_B' : 'VENDOR_A',
      rank: fallback ? 2 : 1,
      received: fallback ? '17:12' : '17:04',
      status: fallback ? 'Fallback' : 'Validated',
      rule: fallback ? 'SRC-FBK' : '',
      message: fallback ? 'VENDOR_A late for USDNGN.FWD.POINTS 1Y: expected 17:00 + 10 min. Took rank 2 (MDG-009)' : 'Passed every check',
      check: fallback ? 'Rank 1 did not send 1Y' : 'All checks passed',
      sources: fallback ? [{ source: 'VENDOR_A', rank: '1', value: null, time: '—', result: 'Not delivered by 17:10 (dropped)' }, { source: 'VENDOR_B', rank: '2', value: today, time: '17:12', result: 'Selected (fallback)' }] : [{ source: 'VENDOR_A', rank: '1', value: today, time: '17:04', result: 'Selected' }],
    });
  }
  // the override another officer asked for (a checker approves it in Home › My Work)
  const xs = rows.find((r) => r.item === 'XS2703150412.PRICE');
  Object.assign(xs, { status: 'Override pending', override: 'MDR-000001', overrideBy: OTHER });
  // NIBOR 6M: the market file renamed its code, so the value sits under Unmapped and the item waits
  rows.push({ id: rid(), daySet, item: 'NGN.NIBOR.6M', tenor: '', side: 'Mid', prev: 20.05, value: null, source: '', rank: null, received: '—', status: 'Missing', rule: '', message: 'Expected from MARKET_FILE (code NGN_NIB_6M) at 17:00; nothing arrived. Waiting for the next ranked source', check: 'No source has sent it', sources: [{ source: 'MARKET_FILE', rank: '1', value: null, time: '—', result: 'No value under NGN_NIB_6M since the last business day' }] });
  rows.push({ id: rid(), daySet, item: null, code: 'NGN_NIBOR_6M', tenor: '', side: '—', prev: null, value: 20.1, source: 'MARKET_FILE', rank: null, received: '17:09', status: 'Unmapped', rule: '', message: 'No item is mapped to code NGN_NIBOR_6M from MARKET_FILE. Value held as Unmapped (MDG-010)', check: 'No item is linked to this code', sources: [{ source: 'MARKET_FILE', rank: '—', value: 20.1, time: '17:09', result: 'Parked (unmapped)' }] });
  // intraday: the dealers' live interbank rate
  rows.push({ id: rid(), daySet: `${daySet}-I`, item: 'USDNGN.INTERBANK', tenor: '', side: 'Bid / Ask', prev: null, value: 1512.5, bid: 1511.8, ask: 1513.2, source: 'VENDOR_A', rank: 1, received: '16:30', status: 'Validated', rule: '', message: 'Spread 0.09% of mid 1,512.50 (max 0.50%)', check: 'Spread 0.09% within 0.50%', sources: [{ source: 'VENDOR_A', rank: '1', value: 1512.5, time: '16:30', result: 'Selected' }] });
  return rows;
}

// one official value per item, side, tenor and day (the time series, BR-MD-07)
function seedHistory(days) {
  const h = {};
  const walk = (code, end, vol, tenor = '') => {
    const out = [];
    let v = end;
    for (let i = days.length - 1; i >= 0; i -= 1) {
      const date = days[i];
      const holiday = i === days.length - 4 && code.startsWith('NGFGN');
      out.unshift({ date, tenor, version: 'V1', value: Math.round(v * 10000) / 10000, source: code.includes('NIBOR') || code.includes('CLOSE') || code.includes('DISC') ? 'MARKET_FILE' : 'VENDOR_A', captured: '17:08', approved: '17:44', published: '17:49', status: 'Official', flag: holiday ? 'Carried forward' : 'Observed' });
      if (!holiday) v -= vol * Math.sin(i * 1.7 + code.length);
    }
    return out;
  };
  for (const [code, prev] of DAY) h[code] = walk(code, prev, prev * (code.includes('NIBOR.3M') ? 0 : 0.0025));
  h['USDNGN.FWD.POINTS'] = FWD.flatMap(([t, prev]) => walk('USDNGN.FWD.POINTS', prev, prev * 0.004, t));
  h['NGN.NIBOR.6M'] = walk('NGN.NIBOR.6M', 20.05, 0.02);
  // a restated official close two days ago: V1 superseded, V2 official (SCR-05)
  const usd = h['USDNGN.OFFICIAL.CLOSE'];
  const i = usd.length - 2;
  usd.splice(i, 1, { ...usd[i], status: 'Superseded' }, { ...usd[i], version: 'V2', value: Math.round((usd[i].value + 0.5) * 10000) / 10000, source: 'MANUAL (republished)', captured: '09:15 next day', approved: '09:40 next day', published: '09:41 next day', status: 'Official', flag: 'Observed' });
  return h;
}

function seed() {
  const entity = defaultEntity();
  const short = entityName(entity);
  const days = pastDays(15);
  const dsId = (d, cls = 'EOD') => `DS-${d.replace(/-/g, '')}-${short}-${cls}`;
  const daySets = [
    ...days.map((d) => ({ id: dsId(d), entity, date: d, cls: 'Official EOD', status: 'Published', maker: OTHER, submittedAt: stamp(d, '17:40'), checker: CHECKER, approvedAt: stamp(d, '17:50'), comment: '', late: false })),
    { id: dsId(BUSINESS_DATE), entity, date: BUSINESS_DATE, cls: 'Official EOD', status: 'Open', maker: null, submittedAt: null, checker: null, approvedAt: null, comment: '', late: false },
  ];
  const versions = [...days.map((d) => ({ id: `${dsId(d)}-V1`, daySet: dsId(d), date: d, cls: 'Official EOD', no: 'V1', at: stamp(d, '17:52'), by: CHECKER, reason: 'Daily sign-off', status: 'Published' })), { id: `${dsId(BUSINESS_DATE)}-I14`, daySet: dsId(BUSINESS_DATE, 'I'), date: BUSINESS_DATE, cls: 'Intraday', no: 'I-14', at: stamp(BUSINESS_DATE, '16:30'), by: 'System', reason: 'Automatic, checks passed', status: 'Published' }];
  const rows = seedRows(dsId(BUSINESS_DATE));
  // the second entity's day set, submitted by another officer: the checker can Approve and Publish it (SCR-04)
  const e2 = bankEntities()[1];
  if (e2) {
    const id2 = `DS-${BUSINESS_DATE.replace(/-/g, '')}-${e2.shortName}-EOD`;
    daySets.push({ id: id2, entity: e2.id, date: BUSINESS_DATE, cls: 'Official EOD', status: 'Pending Approval', maker: OTHER, submittedAt: stamp(BUSINESS_DATE, '17:22'), checker: null, approvedAt: null, comment: '', late: false });
    seedRows(id2)
      .filter((x) => x.item && !x.daySet.endsWith('-I') && x.status !== 'Missing')
      .forEach((x) => rows.push({ ...x, id: rid(), status: x.status === 'Fallback' ? 'Fallback' : 'Validated', override: null, ...(x.status === 'Exception' || x.status === 'Override pending' ? { overridden: { by: CHECKER, reason: 'Genuine market move' }, check: 'Overridden: Genuine market move' } : {}), ...(x.status === 'Warning' ? { confirmed: 'Publisher did not publish', check: 'Confirmed: publisher did not publish' } : {}) }));
  }
  const xs = rows.find((r) => r.item === 'XS2703150412.PRICE');
  const m = movePct(xs.value, xs.prev);
  const requests = [
    { id: 'MDR-000001', kind: 'override', status: 'Waiting', by: OTHER, at: stamp(BUSINESS_DATE, '17:21'), date: BUSINESS_DATE, item: xs.item, row: xs.id, value: xs.value, move: m, limit: '2.00%', action: 'Accept value as received', replacement: '', reasonCode: 'Genuine market move', evidence: 'Eurobond sell-off after the rating outlook change; VENDOR_B 94.900 confirms', route: Math.abs(m) > 5 ? 'Checker and Risk (move above 5.00%)' : 'Checker (move below 5.00%)' },
  ];
  const audit = [
    au(stamp(BUSINESS_DATE, '17:04:12'), 'E01 Value received', 'Market data value', 'NGFGN2034035.PRICE', 'System', '-', '88.450 (VENDOR_A)', '-'),
    au(stamp(BUSINESS_DATE, '17:04:12'), 'E05 Exception raised', 'Market data value', 'NGFGN2034035.PRICE', 'System', 'Captured', 'Exception', 'VAL-TOL-01 -3.02%'),
    au(stamp(BUSINESS_DATE, '17:05:02'), 'E05 Exception raised', 'Market data value', 'XS2703150412.PRICE', 'System', 'Captured', 'Exception', 'VAL-TOL-01 -2.62%'),
    au(stamp(BUSINESS_DATE, '17:09:30'), 'E02 Unmapped value', 'Market data value', 'NGN_NIBOR_6M', 'System', '-', 'Unmapped (MARKET_FILE)', 'MDG-010'),
    au(stamp(BUSINESS_DATE, '17:10:00'), 'E03 Source late', 'Market data value', 'USDNGN.FWD.POINTS', 'System', 'VENDOR_A rank 1', 'Dropped for 1Y', 'MDG-009'),
    au(stamp(BUSINESS_DATE, '17:12:20'), 'E04 Fallback applied', 'Market data value', 'USDNGN.FWD.POINTS', 'System', '-', 'VENDOR_B 261.50 (rank 2)', 'Rank 1 late'),
    au(stamp(BUSINESS_DATE, '17:21:40'), 'E06 Override requested', 'Market data value', 'XS2703150412.PRICE', OTHER, 'Exception', 'Override pending', 'Genuine market move'),
    ...days.slice(-3).map((d) => au(stamp(d, '17:52:30'), 'E11 Published', 'Day set', dsId(d), 'System', 'Approved', 'Published V1', 'Daily sign-off')),
  ];
  return { entity, daySets, versions, rows, requests, history: seedHistory(days), audit, uploads: [], refreshes: 0 };
}
function au(at, event, object, item, user, before, after, reason) {
  return { id: `A${(seq += 1)}`, at, event, object, item, user, before, after, reason };
}

/* ---------- store ---------- */
let state = null;
const listeners = new Set();
const get = () => {
  if (!state) state = seed();
  return state;
};
const set = (next) => {
  state = { ...get(), ...next };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useMd = () => useSyncExternalStore(subscribe, get);
export const mdState = get;
const audit = (event, object, item, before, after, reason, user = ME()) => [au(nowStamp(), event, object, item, user, before, after, reason), ...get().audit];
const fail = (error) => ({ ok: false, error });
const patchRow = (id, p) => get().rows.map((r) => (r.id === id ? { ...r, ...p } : r));

setHistoryReader((code) => (get().history[code] ?? []).filter((h) => h.status === 'Official' && !h.tenor));
// 10.8: price items for every approved issue, now and whenever an issue changes (E16)
syncPriceItems();

/* ---------- the day set being worked ---------- */
export const daySetOf = (entity, date, cls = 'Official EOD') => get().daySets.find((d) => d.entity === entity && d.date === date && d.cls === cls) ?? null;
export const todaysSet = (entity = get().entity) => daySetOf(entity, BUSINESS_DATE);
export const rowsOf = (daySetId, cls = 'Official EOD') => get().rows.filter((r) => (cls === 'Intraday' ? r.daySet === `${daySetId}-I` : r.daySet === daySetId));
export const isLocked = (ds) => ds && ['Pending Approval', 'Approved', 'Published'].includes(ds.status);
export const STATUSES = ['Missing', 'Validated', 'Warning', 'Exception', 'Override pending', 'Fallback', 'Rejected', 'Unmapped'];
// Table 36: which buttons work for the selected row
export function canDo(action, row, ds) {
  if (isLocked(ds)) return false;
  const s = row?.status;
  switch (action) {
    case 'enter':
      return !row || ['Missing', 'Validated', 'Warning', 'Exception', 'Fallback', 'Rejected'].includes(s);
    case 'confirm':
      return s === 'Warning';
    case 'override':
      return s === 'Exception';
    case 'cancel':
      return s === 'Override pending' && row.overrideBy === ME();
    case 'link':
    case 'ignore':
      return s === 'Unmapped';
    default:
      return true;
  }
}
export function tilesOf(rows) {
  const count = (s) => rows.filter((r) => r.status === s).length;
  return {
    expected: rows.filter((r) => r.status !== 'Unmapped').length,
    validated: count('Validated'),
    warnings: count('Warning'),
    exceptions: count('Exception') + count('Override pending'),
    fallback: count('Fallback'),
    missing: count('Missing') + count('Rejected'),
    unmapped: count('Unmapped'),
  };
}
export function cutoffLeft(entity) {
  const s = settingsFor(entity);
  const [h, m] = (s.cutoff || '17:30').split(':').map(Number);
  const now = new Date();
  const left = h * 60 + m - (now.getHours() * 60 + now.getMinutes());
  return left > 0 ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : 'Passed';
}

/* ---------- Workbench actions (SCR-03) ---------- */
export function refreshFeeds() {
  const st = get();
  if (st.refreshes > 0) return { ok: true, message: 'Feeds refreshed: no new values' };
  // rank 1 later sends the 1Y forward point: shown, but the selected value stays (10.2)
  const row = st.rows.find((r) => r.item === 'USDNGN.FWD.POINTS' && r.tenor === '1Y');
  set({ refreshes: 1, rows: patchRow(row.id, { sources: [...row.sources.filter((x) => x.source !== 'VENDOR_A'), { source: 'VENDOR_A', rank: '1', value: 262, time: '17:20', result: 'Late: 0.50 from selected; stays VENDOR_B' }] }), audit: audit('E01 Value received', 'Market data value', 'USDNGN.FWD.POINTS 1Y', '-', '262.00 (VENDOR_A, late)', 'After fallback', 'System') });
  return { ok: true, message: 'Feeds refreshed: 1 new value arrived (VENDOR_A 1Y after fallback)' };
}

export function confirmWarnings(ids, comment) {
  if (!comment?.trim()) return fail('A comment is required');
  let rows = get().rows;
  let log = get().audit;
  ids.forEach((id) => {
    const r = rows.find((x) => x.id === id);
    rows = rows.map((x) => (x.id === id ? { ...x, status: 'Validated', confirmed: comment.trim(), check: `Confirmed: ${comment.trim()}` } : x));
    log = [au(nowStamp(), 'E05 Warning confirmed', 'Market data value', label(r), ME(), 'Warning', 'Validated (confirmed)', comment.trim()), ...log];
  });
  set({ rows, audit: log });
  return { ok: true, message: `${ids.length} warning${ids.length === 1 ? '' : 's'} confirmed (MDG-017)` };
}
export const label = (r) => (r.item ? `${r.item}${r.tenor ? ` ${r.tenor}` : ''}` : r.code);

export const OVERRIDE_REASONS = ['Genuine market move', 'Corporate or issuer event', 'Source error confirmed', 'Thin market'];
export function overrideRoute(entity, move) {
  const s = settingsFor(entity);
  if (s.overrideRoute === 'Checker') return 'Checker';
  const t = num(s.riskAbove) ?? 5;
  return Math.abs(move ?? 0) > t ? `Checker and Risk (move above ${t.toFixed(2)}%, MDG-031)` : `Checker (move below ${t.toFixed(2)}%)`;
}
export function requestOverride(rowId, { action, replacement, reasonCode, evidence }) {
  const r = get().rows.find((x) => x.id === rowId);
  if (!r || r.status !== 'Exception') return fail('Pick an Exception row');
  if (!reasonCode || !evidence?.trim()) return fail('Reason and evidence are required for an override (MDG-030)');
  if (action === 'Replace value') {
    const res = validateValue(r.item, replacement, r.prev);
    if (num(replacement) == null || res.status === 'Rejected') return fail(res.message || 'The replacement value must pass the hard checks');
  }
  const m = movePct(r.value, r.prev);
  const req = { id: reqId(), kind: 'override', status: 'Waiting', by: ME(), at: nowStamp(), date: BUSINESS_DATE, item: r.item, row: r.id, value: r.value, move: m, limit: r.limit, action, replacement: action === 'Replace value' ? num(replacement) : '', reasonCode, evidence: evidence.trim(), route: overrideRoute(get().entity, m) };
  set({ requests: [req, ...get().requests], rows: patchRow(r.id, { status: 'Override pending', override: req.id, overrideBy: ME() }), audit: audit('E06 Override requested', 'Market data value', r.item, 'Exception', 'Override pending', reasonCode) });
  return { ok: true, message: `Override for ${r.item} sent to the checker`, id: req.id };
}
export function cancelOverride(rowId) {
  const r = get().rows.find((x) => x.id === rowId);
  if (!r || r.status !== 'Override pending') return fail('Pick an Override pending row');
  if (r.overrideBy !== ME()) return fail('Only the user who asked for the override can cancel it (MDG-018)');
  set({ requests: get().requests.map((q) => (q.id === r.override ? { ...q, status: 'Cancelled', decidedBy: ME(), decidedAt: nowStamp() } : q)), rows: patchRow(r.id, { status: 'Exception', override: null, overrideBy: null }), audit: audit('E07 Override cancelled', 'Market data value', r.item, 'Override pending', 'Exception', 'Withdrawn by the maker') });
  return { ok: true, message: `Override request cancelled. ${r.item} is back to Exception (MDG-018)` };
}

export function linkCode(rowId, { item, field, side, reason }) {
  const r = get().rows.find((x) => x.id === rowId);
  if (!r || r.status !== 'Unmapped') return fail('Pick an Unmapped row');
  if (!item || !field || !side || !reason?.trim()) return fail('Complete the required fields (MDG-012)');
  const target = itemByCode(item);
  if (!target || target.status !== 'Active') return fail(`Item ${item} is not active`);
  const taken = itemStore.getAll().find((x) => x.v.code !== item && (x.v.sources ?? []).some((s) => s.source === r.source && s.code === r.code));
  if (taken) return fail(`Vendor code ${r.code} from ${r.source} is already mapped to ${taken.v.code} (MDG-002)`);
  const old = (target.v.sources ?? []).find((s) => s.source === r.source)?.code ?? '';
  const req = { id: reqId(), kind: 'link', status: 'Waiting', by: ME(), at: nowStamp(), date: BUSINESS_DATE, item, row: r.id, source: r.source, code: r.code, value: r.value, field, side, replaces: old, reason: reason.trim() };
  set({ requests: [req, ...get().requests], rows: patchRow(r.id, { linkRequest: req.id }), audit: audit('E15 Link code requested', 'Item definition', item, old || '-', `${r.source} / ${r.code}`, reason.trim()) });
  return { ok: true, message: `Link of ${r.code} to ${item} sent to the checker` };
}
export function ignoreRows(ids, reason) {
  if (!reason?.trim()) return fail('A reason is required');
  let log = get().audit;
  ids.forEach((id) => {
    const r = get().rows.find((x) => x.id === id);
    log = [au(nowStamp(), 'E02 Unmapped value ignored', 'Market data value', r.code, ME(), 'Unmapped', 'Ignored (kept 30 days in the upload record)', reason.trim()), ...log];
  });
  set({ rows: get().rows.filter((r) => !ids.includes(r.id)), audit: log });
  return { ok: true, message: `${ids.length} unmapped line${ids.length === 1 ? '' : 's'} ignored; kept in the upload record for 30 days` };
}

export const ENTER_REASONS = ['Primary and fallback sources missing', 'Source value wrong', 'Item has no feed'];
// items that can be keyed: Active, Official EOD, MANUAL among their sources (MDG-016)
export const keyableItems = () => itemStore.getAll().filter((r) => r.status === 'Active' && r.v.dataClass === 'Official EOD' && (r.v.sources ?? []).some((s) => s.source === 'MANUAL'));
export function previousOf(code, tenor = '') {
  const row = get().rows.find((r) => r.item === code && (r.tenor ?? '') === tenor && r.daySet === todaysSet()?.id);
  if (row?.prev != null) return row.prev;
  return (get().history[code] ?? []).filter((h) => h.status === 'Official' && (h.tenor ?? '') === tenor).at(-1)?.value ?? null;
}
/** SCR-03D Enter Value. → { ok, status, row } ; an Exception asks for an override next */
export function enterValue({ item, tenor = '', value, ref, reason }) {
  const it = itemByCode(item);
  if (!it || it.status !== 'Active') return fail(`Item ${item} is not active (MDG-013)`);
  if (!(it.v.sources ?? []).some((s) => s.source === 'MANUAL')) return fail(`${item} cannot be keyed: MANUAL is not one of its sources (MDG-016)`);
  if (!ref?.trim() || !reason) return fail('Source reference and reason are required');
  if (num(value) == null) return fail('Key the value');
  const prev = previousOf(item, tenor);
  const res = validateValue(item, value, prev);
  if (res.status === 'Rejected') return fail(res.message);
  const ds = todaysSet();
  const rank = (it.v.sources ?? []).find((s) => s.source === 'MANUAL')?.rank ?? '3';
  const existing = get().rows.find((r) => r.daySet === ds.id && r.item === item && (r.tenor ?? '') === tenor);
  const p = { value: num(value), source: 'MANUAL', rank: Number(rank) || 3, received: nowStamp().slice(11, 16), status: res.status, rule: res.rule, message: res.message, limit: res.limit, actual: res.actual, check: res.check ?? res.message, manual: { ref: ref.trim(), reason }, sources: [...(existing?.sources ?? []).map((s) => ({ ...s, result: s.result === 'Selected' ? 'Replaced by MANUAL' : s.result })), { source: 'MANUAL', rank, value: num(value), time: nowStamp().slice(11, 16), result: 'Selected' }] };
  let rows;
  let id;
  if (existing) {
    rows = patchRow(existing.id, p);
    id = existing.id;
  } else {
    id = rid();
    rows = [...get().rows, { id, daySet: ds.id, item, tenor, side: it.v.sides?.[0] ?? 'Mid', prev, ...p }];
  }
  set({ rows, audit: audit('E01 Value received', 'Market data value', item, existing ? fmtVal(existing.value, item) : '-', `${fmtVal(num(value), item)} (MANUAL)`, reason) });
  return { ok: true, status: res.status, row: id, message: res.status === 'Exception' ? res.message : `${item} saved as MANUAL: ${res.status}` };
}

/** SCR-03C Upload File → SCR-03B result. Daily: lines land in their items; Historical: a history batch for approval. */
export function uploadFile({ loadType, source, date, from, to, file, mode }) {
  if (!source || !file) return fail('Complete the required fields (MDG-012)');
  if (loadType === 'Historical load') {
    if (!from || !to || from > to) return fail('Give a date range');
    const clash = get().daySets.find((d) => d.status === 'Published' && d.date >= from && d.date <= to);
    if (clash) return fail(`${dmy(clash.date)} already has an official version. Use a correction instead (MDG-044)`);
    const req = { id: reqId(), kind: 'history', status: 'Waiting', by: ME(), at: nowStamp(), source, from, to, file, lines: 2480 };
    set({ requests: [req, ...get().requests], audit: audit('History batch submitted', 'Day set', `${dmy(from)} – ${dmy(to)}`, '-', `${file} (2,480 lines)`, 'Go-live history load') });
    return { ok: true, history: true, message: `History batch ${req.id} sent to the checker: 2,480 lines, hard checks passed; tolerance between days run as warnings` };
  }
  const ds = todaysSet();
  if (isLocked(ds)) return fail('The day set is with the checker; changes go through a correction (MDG-036)');
  const items = itemStore.getAll().filter((r) => r.status === 'Active' && r.v.dataClass === 'Official EOD' && (r.v.sources ?? []).some((s) => s.source === source && s.code));
  const lines = [];
  let rows = get().rows;
  items.forEach((it, i) => {
    const s = it.v.sources.find((x) => x.source === source);
    const row = rows.find((r) => r.daySet === ds.id && r.item === it.v.code && !r.tenor);
    const value = row?.value ?? previousOf(it.v.code);
    lines.push({ line: i + 1, code: s.code, value, item: it.v.code, problem: '', status: 'Loaded' });
    if (row && row.status === 'Missing' && value != null) {
      const res = validateValue(it.v.code, value, row.prev);
      rows = rows.map((r) => (r.id === row.id ? { ...r, value, source, rank: Number(s.rank) || 1, received: nowStamp().slice(11, 16), status: res.status, rule: res.rule, message: res.message, check: res.check ?? res.message } : r));
    } else if (row) rows = rows.map((r) => (r.id === row.id ? { ...r, sources: r.sources.some((x) => x.source === source) ? r.sources : [...r.sources, { source, rank: s.rank, value, time: nowStamp().slice(11, 16), result: 'Not needed' }] } : r));
  });
  if (source === 'MARKET_FILE') lines.push({ line: lines.length + 1, code: 'NGN_NIBOR_6M', value: 20.1, item: '', problem: 'No item mapped (MDG-010)', status: 'Unmapped' });
  const result = { file, source, mode, date: date || BUSINESS_DATE, read: lines.length, loaded: lines.filter((l) => l.status === 'Loaded').length, rejected: 0, unmapped: lines.filter((l) => l.status === 'Unmapped').length, by: ME(), at: nowStamp(), lines };
  set({ rows, uploads: [result, ...get().uploads], audit: audit('E01 File uploaded', 'Market data value', file, '-', `${result.read} read: ${result.loaded} loaded, ${result.unmapped} unmapped`, `${source} · ${mode}`) });
  return { ok: true, result };
}

/** Submit Day Set: refused while any Exception, Missing value or Override pending remains (MDG-032). */
export function submitDaySet() {
  const ds = todaysSet();
  if (!ds || ds.status !== 'Open') return fail(`The day set is ${ds?.status.toLowerCase() ?? 'missing'}`);
  const block = rowsOf(ds.id).filter((r) => ['Exception', 'Missing', 'Override pending', 'Rejected'].includes(r.status));
  if (block.length) return { ok: false, error: `Day set cannot be submitted. Rows still to resolve: ${block.map(label).join(', ')} (MDG-032)`, blockers: block.map((r) => r.status) };
  const s = settingsFor(ds.entity);
  const at = nowStamp();
  const late = at.slice(11, 16) > (s.cutoff || '17:30');
  set({ daySets: get().daySets.map((d) => (d.id === ds.id ? { ...d, status: 'Pending Approval', maker: ME(), submittedAt: at, late } : d)), audit: audit('E08 Day set submitted', 'Day set', ds.id, 'Open', 'Pending Approval', late ? `Submitted after cut-off ${s.cutoff} (MDG-034)` : 'Before cut-off') });
  return { ok: true, message: `Day set submitted for sign-off${late ? `. Submitted after cut-off ${s.cutoff} (MDG-034)` : ''}`, id: ds.id };
}

/* ---------- MarketDataPublished: other modules (Yield Curves) rebuild from a new version ---------- */
const published = new Set();
export const onMarketDataPublished = (fn) => (published.add(fn), () => published.delete(fn));
const announce = (info) => setTimeout(() => published.forEach((fn) => fn(info)), 0);

/* ---------- SCR-04 sign-off and publish ---------- */
export function signOffChecks(ds) {
  const rows = rowsOf(ds.id);
  const inSet = rows.filter((r) => r.status !== 'Unmapped');
  const t = tilesOf(rows);
  const s = settingsFor(ds.entity);
  const fallbacks = rows.filter((r) => r.status === 'Fallback');
  const overridden = rows.filter((r) => r.overridden);
  const confirmed = rows.filter((r) => r.confirmed);
  const now = nowStamp().slice(11, 16);
  return [
    { state: t.missing ? 'bad' : 'ok', text: `${inSet.length - t.missing} of ${inSet.length} expected values present` },
    { state: rows.some((r) => r.status === 'Rejected') ? 'bad' : 'ok', text: 'No hard errors' },
    { state: rows.some((r) => ['Exception', 'Override pending'].includes(r.status)) ? 'bad' : 'ok', text: overridden.length ? `${overridden.length} override${overridden.length === 1 ? '' : 's'} approved (${overridden.map(label).join(', ')})` : 'No overrides waiting' },
    { state: t.warnings ? 'bad' : 'ok', text: confirmed.length ? `${confirmed.length} warning${confirmed.length === 1 ? '' : 's'} confirmed (${confirmed.map(label).join(', ')})` : 'No warnings left' },
    { state: fallbacks.length ? 'approve' : 'ok', text: fallbacks.length ? `${fallbacks.length} fallback${fallbacks.length === 1 ? '' : 's'} to approve (${fallbacks.map((r) => `${label(r)}, ${r.source}`).join('; ')})` : rows.some((r) => r.fallbackApproved) ? `Fallback approved (${rows.filter((r) => r.fallbackApproved).map((r) => `${label(r)}, ${r.source}`).join('; ')})` : 'No fallbacks used' },
    { state: 'ok', text: t.unmapped ? `${t.unmapped} unmapped line${t.unmapped === 1 ? '' : 's'} left out of the set` : 'Unmapped lines handled' },
    { state: ds.maker === ME() ? 'bad' : 'ok', text: ds.maker === ME() ? `You captured this set and can’t approve it (MDG-007)` : `Checker ${ME()} is not the maker` },
    { state: now > (s.deadline || '18:00') ? 'late' : 'ok', text: now > (s.deadline || '18:00') ? `After publish deadline ${s.deadline} (MDG-035)` : `Before publish deadline ${s.deadline}` },
  ];
}
export function summaryByGroup(ds) {
  const rows = rowsOf(ds.id).filter((r) => r.item);
  const groups = new Map();
  rows.forEach((r) => {
    const g = itemByCode(r.item)?.v.group ?? 'Other';
    const x = groups.get(g) ?? { group: g, values: 0, overrides: 0, fallbacks: 0, warnings: 0 };
    x.values += 1;
    if (r.overridden) x.overrides += 1;
    if (r.status === 'Fallback') x.fallbacks += 1;
    if (r.confirmed) x.warnings += 1;
    groups.set(g, x);
  });
  return [...groups.values()];
}
export function approveDaySet(id, comment) {
  const ds = get().daySets.find((d) => d.id === id);
  if (!ds || ds.status !== 'Pending Approval') return fail('Nothing to approve');
  if (ds.maker === ME()) return fail('You made this change and cannot approve it (MDG-007)');
  const bad = signOffChecks(ds).find((c) => c.state === 'bad');
  if (bad) return fail(`Day set cannot be approved: ${bad.text} not met (MDG-033)`);
  const at = nowStamp();
  const no = 'V1';
  const rows = rowsOf(ds.id).filter((r) => r.item && r.value != null);
  const history = { ...get().history };
  rows.forEach((r) => {
    history[r.item] = [...(history[r.item] ?? []), { date: ds.date, tenor: r.tenor ?? '', version: no, value: r.value, source: r.source, captured: r.received, approved: at.slice(11, 16), published: at.slice(11, 16), status: 'Official', flag: r.overridden ? 'Observed (overridden)' : r.status === 'Fallback' ? 'Fallback' : r.source === 'MANUAL' ? 'Manual' : 'Observed' }];
  });
  set({
    history,
    rows: get().rows.map((r) => (r.daySet === ds.id && r.status === 'Fallback' ? { ...r, status: 'Validated', fallbackApproved: true } : r)),
    daySets: get().daySets.map((d) => (d.id === id ? { ...d, status: 'Published', checker: ME(), approvedAt: at, comment: comment?.trim() ?? '' } : d)),
    versions: [...get().versions.map((v) => (v.date === ds.date && v.cls === 'Intraday' ? { ...v, status: 'Superseded' } : v)), { id: `${id}-${no}`, daySet: id, date: ds.date, cls: ds.cls, no, at, by: ME(), reason: 'Daily sign-off', status: 'Published' }],
    audit: [au(at, 'E11 Published', 'Day set', id, 'System', 'Approved', `Published ${no}`, 'Daily sign-off'), au(at, 'E09 Day set approved', 'Day set', id, ME(), 'Pending Approval', 'Approved', comment?.trim() || 'Checks green'), ...get().audit],
  });
  announce({ date: ds.date, version: no });
  return { ok: true, message: `Version ${no} published for ${dmy(ds.date)}. 9 consumers notified (MDG-041)` };
}
export function rejectDaySet(id, comment) {
  const ds = get().daySets.find((d) => d.id === id);
  if (!ds || ds.status !== 'Pending Approval') return fail('Nothing to reject');
  if (!comment?.trim()) return fail('A comment is required to reject');
  if (ds.maker === ME()) return fail('You made this change and cannot approve it (MDG-007)');
  set({ daySets: get().daySets.map((d) => (d.id === id ? { ...d, status: 'Open', comment: comment.trim(), rejectedBy: ME() } : d)), audit: audit('E09 Day set rejected', 'Day set', id, 'Pending Approval', 'Open', comment.trim()) });
  return { ok: true, message: 'Day set returned to the maker' };
}

/* ---------- SCR-05 history and correction ---------- */
export const CORRECTION_REASONS = ['Publisher restated the rate', 'Approved in error', 'Wrong mapping', 'Late official value'];
// who read the old version, roughly by how much (the consumer reads)
export function impactOf(code, date, oldV, newV) {
  const d = (newV ?? 0) - (oldV ?? 0);
  if (code.startsWith('USDNGN.OFFICIAL')) return [['Revaluation', `REV-${date.replace(/-/g, '')}-LE001`, `USD positions: about NGN ${Math.abs(d * 2e6).toLocaleString('en-US', { minimumFractionDigits: 2 })} on USD 2,000,000.00 net long`], ['Accounting', `Revaluation postings ${dmy(date).slice(0, 5)}`, 'Posted; corrected in the open period'], ['Yield Curves and Pricing', 'None', 'Not used by any curve']];
  if (code.endsWith('.PRICE')) return [['Revaluation', `REV-${date.replace(/-/g, '')}-LE001`, `Bond position: about NGN ${Math.abs(d * 5e5).toLocaleString('en-US', { minimumFractionDigits: 2 })} on NGN 50,000,000.00 face`], ['Collateral Management', 'Margin call run', 'Collateral values change']];
  return [['Accruals, Amortisation and Accretion Engine', `ACR-${date.replace(/-/g, '')}`, 'Floating rows fixed from this value']];
}
export function requestCorrection({ item, date, tenor = '', value, reasonCode, evidence, action }) {
  const list = get().history[item] ?? [];
  const cur = list.find((h) => h.date === date && (h.tenor ?? '') === tenor && h.status === 'Official');
  if (!cur) return fail('Pick an official value');
  if (!reasonCode || !evidence?.trim()) return fail('Reason and evidence are required for a correction (MDG-040)');
  const res = validateValue(item, value, cur.value);
  if (num(value) == null || (res.status === 'Rejected' && res.rule !== 'VAL-TOL-01')) return fail(res.message || 'Corrected Value must pass the hard checks');
  const req = { id: reqId(), kind: 'correction', status: 'Waiting', by: ME(), at: nowStamp(), item, date, tenor, version: cur.version, value: cur.value, corrected: num(value), reasonCode, evidence: evidence.trim(), action, impact: impactOf(item, date, cur.value, num(value)) };
  set({ requests: [req, ...get().requests], audit: audit('Correction requested', 'Market data value', item, `${cur.version} ${fmtVal(cur.value, item)}`, fmtVal(num(value), item), reasonCode) });
  return { ok: true, message: `Correction ${req.id} sent to the checker` };
}

/* ---------- approvals (checker; never the requester, MDG-007) ---------- */
export function decideRequest(id, approve, note = '') {
  const q = get().requests.find((r) => r.id === id);
  if (!q || q.status !== 'Waiting') return fail('Nothing to decide');
  if (q.by === ME()) return fail('You made this change and cannot approve it (MDG-007)');
  if (!approve && !note.trim()) return fail('A reason is required to reject');
  const at = nowStamp();
  const done = { status: approve ? 'Approved' : 'Rejected', decidedBy: ME(), decidedAt: at, note: note.trim() };
  const requests = get().requests.map((r) => (r.id === id ? { ...r, ...done } : r));
  if (q.kind === 'override') {
    const p = approve ? { status: 'Validated', overridden: { by: ME(), reason: q.reasonCode, evidence: q.evidence, original: q.value }, ...(q.action === 'Replace value' ? { value: q.replacement, check: `Replaced (override); original ${fmtVal(q.value, q.item)} kept` } : { check: `Overridden: ${q.reasonCode}` }), override: null } : { status: 'Exception', override: null, overrideBy: null };
    set({ requests, rows: patchRow(q.row, p), audit: audit(approve ? 'E07 Override approved' : 'E07 Override rejected', 'Market data value', q.item, 'Override pending', approve ? 'Validated (overridden)' : 'Exception', approve ? q.evidence : note.trim()) });
    return { ok: true, message: approve ? `Override approved: ${q.item} is Validated (overridden); the original value stays on file` : `Override rejected: ${q.item} is back to Exception` };
  }
  if (q.kind === 'link') {
    if (!approve) {
      set({ requests, rows: patchRow(q.row, { linkRequest: null }), audit: audit('Link code rejected', 'Item definition', q.item, `${q.source} / ${q.code}`, '-', note.trim()) });
      return { ok: true, message: 'Link rejected; the line stays Unmapped' };
    }
    // the code goes on the item's sources (SCR-01B), replacing the old one; the parked value loads and is validated
    const it = itemByCode(q.item);
    const sources = (it.v.sources ?? []).map((s) => (s.source === q.source ? { ...s, code: q.code, field: q.field, side: q.side } : s));
    if (!sources.some((s) => s.source === q.source)) sources.push({ rank: String((sources.filter((s) => s.rank !== 'Check').length || 0) + 1), source: q.source, code: q.code, field: q.field, side: q.side, wait: '15', use: 'Fallback' });
    itemStore.save(it.id, { ...it.v, sources }, { submit: true });
    itemStore.approve(it.id);
    const ds = todaysSet();
    const target = get().rows.find((r) => r.daySet === ds.id && r.item === q.item);
    const res = validateValue(q.item, q.value, target?.prev ?? previousOf(q.item));
    const p = { value: q.value, source: q.source, rank: 1, received: '17:09', status: res.status, rule: res.rule, message: res.message, check: res.check ?? res.message, sources: [{ source: q.source, rank: '1', value: q.value, time: '17:09', result: 'Selected (code linked)' }] };
    const rows = (target ? patchRow(target.id, p) : get().rows).filter((r) => r.id !== q.row);
    set({ requests, rows, audit: audit('E15 Configuration approved', 'Item definition', q.item, q.replaces || '-', `${q.source} / ${q.code}`, 'Link code approved') });
    return { ok: true, message: `${q.code} linked to ${q.item}; the parked value ${fmtVal(q.value, q.item)} loaded and is ${res.status}` };
  }
  if (q.kind === 'correction') {
    if (!approve) {
      set({ requests, audit: audit('Correction rejected', 'Market data value', q.item, '-', '-', note.trim()) });
      return { ok: true, message: 'Correction rejected; nothing changed' };
    }
    const list = get().history[q.item] ?? [];
    const n = Number(q.version.slice(1)) + 1;
    const next = list.flatMap((h) => (h.date === q.date && (h.tenor ?? '') === (q.tenor ?? '') && h.status === 'Official' ? [{ ...h, status: 'Superseded' }, { ...h, version: `V${n}`, value: q.corrected, source: 'MANUAL (republished)', captured: hhmm(q.at), approved: hhmm(at), published: hhmm(at), status: 'Official' }] : [h]));
    set({ requests, history: { ...get().history, [q.item]: next }, versions: [...get().versions, { id: `${q.id}-V${n}`, date: q.date, cls: 'Official EOD', no: `V${n}`, at, by: ME(), reason: `Correction: ${q.reasonCode}`, status: 'Published' }], audit: audit('E14 Correction published', 'Market data value', q.item, `${q.version} ${fmtVal(q.value, q.item)}`, `V${n} ${fmtVal(q.corrected, q.item)}`, q.reasonCode) });
    announce({ date: q.date, version: `V${n}` });
    return { ok: true, message: `Version V${n} published for ${dmy(q.date)}. ${q.impact.length} consumers notified: ${q.action} (MDG-041)` };
  }
  if (q.kind === 'history') {
    set({ requests, audit: audit(approve ? 'E18 History batch approved' : 'History batch rejected', 'Day set', `${dmy(q.from)} – ${dmy(q.to)}`, '-', approve ? 'One Official EOD version per date (Historical load)' : '-', note.trim() || q.file) });
    return { ok: true, message: approve ? `History ${dmy(q.from)} – ${dmy(q.to)} published: one Official EOD version per date, flagged Historical load` : 'History batch rejected' };
  }
  return fail('Unknown request');
}

/* ---------- Home › My Work ---------- */
export const requestPath = (id) => `${MDG_BASE}/requests/${id}`;
export const signOffPath = (id) => `${MDG_BASE}/sign-off/${id}`;
const KIND = { override: 'Override', link: 'Link code', correction: 'Correction', history: 'History load' };
export function useMdTasks() {
  const s = useMd();
  return useMemo(
    () => [
      ...s.daySets
        .filter((d) => d.status === 'Pending Approval')
        .map((d) => ({ id: `mdg-${d.id}`, category: 'market-data', ref: d.id, product: `Day set sign-off · ${entityName(d.entity)} ${dmy(d.date)} ${d.cls}`, from: 'Market Data Governance', to: 'Market Data Checker', user: d.maker, submitted: d.submittedAt, status: 'Submitted', path: signOffPath(d.id) })),
      ...s.requests
        .filter((r) => r.status === 'Waiting')
        .map((r) => ({ id: `mdg-${r.id}`, category: 'market-data', ref: r.id, product: `${KIND[r.kind]} · ${r.item ?? r.file}`, from: 'Market Data Governance', to: r.route?.includes('Risk') ? 'Checker and Risk' : 'Market Data Checker', user: r.by, submitted: r.at, status: 'Submitted', path: requestPath(r.id) })),
    ],
    [s.daySets, s.requests]
  );
}
export { KIND as REQUEST_KIND, entityName as mdEntityName, sourceStore };
