// Configuration › Market Risks › Revaluation: the end-of-day run (JOB-REVAL), valuation snapshots, postings, reruns and
// acceptances (EGORA-BRD-REV-001 v0.3, Part 3). One in-memory store per session.
//
// What is revalued: the open treasury deals of the bank's run. The book carries the BRD's example dataset (bill position
// NGTB27070902, MM-000208, MM-000215, FX-000412, the corporate bond NGCRP2029007 and twelve NIBOR deals), the open
// deals of Operation › Deals (their page shows the snapshot on its Revaluation tab), and enough other open items to make
// a bank's day (214 securities positions, 386 FX deals, 684 money market and repo deals; 31 in a foreign currency).
// Inputs are read from the other Market Risks modules: curve versions and their status from Yield Curves and Pricing,
// price item status and the official USD/NGN close from Market Data Governance. Values are illustrative.
import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from '../mockData.js';
import { BUSINESS_DATE, dmy, mdEntityName, mdState, onMarketDataPublished, prevBusinessDay, todaysSet } from '../marketData/ops.js';
import { settingsFor as mdSettingsFor } from '../marketData/defs.js';
import { FAILED as CURVE_FAILED, inputValue, resultsFor, versionsOf } from '../yieldCurves/ops.js';
import { curveByCode } from '../yieldCurves/defs.js';
import { dealsStore, productName, subProductName } from '../deals.js';
import { dealContext } from '../dealTabs.js';
import { rvSettingsFor } from './defs.js';
import { FLAGGED, ST, fxGain, levelOf, postingLines, r2, shareOut, summarise } from './engine.js';

const ME = () => CURRENT_USER.name;
const OTHER = 'Sarah Ojomo';
const ymd = (d) => d.replace(/-/g, '');
const addDays = (s, n) => {
  const d = new Date(`${s}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 864e5);
export const bdBack = (n, from = BUSINESS_DATE) => {
  let d = from;
  for (let i = 0; i < n; i += 1) d = prevBusinessDay(d);
  return d;
};
// business days after `from` up to and including `to`
const bdBetween = (from, to) => {
  let n = 0;
  for (let d = to; d > from; d = prevBusinessDay(d)) n += 1;
  return n;
};
const nowHm = () => new Date().toTimeString().slice(0, 5);
const fail = (error) => ({ ok: false, error });
const fmt = (n) => Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// a deterministic generator, so every session sees the same book
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const noise = (seed, k) => (((seed * 9301 + (k + 1) * 49297) % 233280) / 233280 - 0.5) * 2; // -1 … 1

export const CLOSE_ITEM = 'USDNGN.OFFICIAL.CLOSE';
export const closingOn = (date) => inputValue(CLOSE_ITEM, date) ?? 1512.3;
// a price item can price a security only once it is approved for the day (not missing, rejected, held or awaiting an override)
function priceUsable(code, date) {
  if (!code) return false;
  if (date !== BUSINESS_DATE) return true;
  const ds = todaysSet();
  const row = mdState().rows.find((r) => r.daySet === ds?.id && r.item === code);
  return Boolean(row) && !['Missing', 'Rejected', 'Unmapped', 'Exception', 'Override pending'].includes(row.status) && row.value != null;
}
const curveNo = (code) => String(curveByCode(code)?.id.slice(-3) ?? '000');
// the version of a curve the run reads on a date, and whether it is still on its previous version
function curveRef(code, date) {
  if (date === BUSINESS_DATE) {
    const r = resultsFor(BUSINESS_DATE)[code];
    if (r) return { code, version: r.version, previous: CURVE_FAILED.includes(r.status) || r.status === 'Previous accepted', status: r.status };
  }
  const v = versionsOf(code).filter((x) => x.date === date).at(-1);
  return { code, version: v?.id ?? `CV-${ymd(date)}-${curveNo(code)}-1`, previous: false, status: 'Built' };
}
const mdVersion = (date) => mdState().versions.filter((x) => x.date === date && x.cls === 'Official EOD' && x.status === 'Published').at(-1)?.no ?? 'V1';

/* ---------- the book: what JOB-REVAL selects (9.4 step 2) ---------- */
const TARGET = { sec: 214, fx: 386, mm: 684, foreign: 31 };
const NIBOR = 'NGN.NIBOR.3M.PROJ';

function buildBook(entity) {
  let no = 0;
  const items = [];
  const add = (x) => {
    no += 1;
    const item = { id: `RVI-${String(no).padStart(4, '0')}`, ccy: 'NGN', curves: [], source: 'curve', seed: no * 7919, booked: bdBack(20), deals: [], ...x };
    item.snapNo = item.snapNo ?? no;
    items.push(item);
    return item;
  };
  const back16 = addDays(BUSINESS_DATE, -16);

  // the BRD's example dataset (Tables 27, 34; Figures 3, 4 and 7)
  add({ kind: 'sec', ref: 'NGTB27070902', label: 'NGTB27070902 (position)', product: 'Treasury bill', book: 'TB_INV_FVOCI', measurement: 'FVOCI', isin: 'NGTB27070902', govt: true, source: 'price', priceItem: 'NGTB27070902.DISC', nominal: 5_000_000_000, price: 95, curvePrice: 95.02, carrying: 4_755_351_422.36, pv01: -1_213_698.63, deals: [{ ref: 'DL-DI-000102', nominal: 5_000_000_000 }], journal: 55087, snapNo: 102, booked: bdBack(30) });
  add({ kind: 'sec', ref: 'NGCRP2029007', label: 'NGCRP2029007 (position)', product: 'Corporate bond', book: 'TB_INV_FVOCI', measurement: 'FVOCI', isin: 'NGCRP2029007', govt: false, source: 'price', priceItem: 'NGCRP2029007.PRICE', nominal: 500_000_000, price: 97.25, lastPriced: bdBack(3), carrying: 488_912_500, pv01: -168_420.55, deals: [{ ref: 'DL-DI-000131', nominal: 300_000_000 }, { ref: 'DL-DI-000135', nominal: 200_000_000 }], journal: 55090, snapNo: 131, booked: bdBack(40) });
  add({ kind: 'sec', ref: 'NGFGN2034035', label: 'NGFGN2034035 (position)', product: 'FGN bond', book: 'TB_INV_FVOCI', measurement: 'FVOCI', isin: 'NGFGN2034035', govt: true, source: 'price', priceItem: 'NGFGN2034035.PRICE', nominal: 2_000_000_000, price: 88.45, curvePrice: 89.12, carrying: 1_781_640_000, pv01: -1_051_380.4, deals: [{ ref: 'DL-DI-000117', nominal: 1_200_000_000 }, { ref: 'DL-DI-000124', nominal: 800_000_000 }], snapNo: 117, booked: bdBack(35) });
  add({ kind: 'mm', ref: 'MM-000208', label: 'MM-000208', product: 'MM placement', book: 'TB_MM_AC', measurement: 'AC', fv: 5_043_592_818.64, carrying: 5_039_452_054.79, pv01: -105_016.18, method: 'Discounted cash flow', curves: ['NGN.MM.DISC'], journal: 55102, snapNo: 208, booked: back16 });
  add({ kind: 'mm', ref: 'MM-000215', label: 'MM-000215', product: 'MM placement (USD)', book: 'TB_MM_AC', measurement: 'AC', ccy: 'USD', fv: 2_000_000, carrying: 2_000_000, pv01: -41.1, method: 'Discounted cash flow', curves: ['USD.SOFR.OIS'], foreign: 2_000_000, dealRate: 1490, journal: 55131, snapNo: 215, booked: bdBack(8) });
  add({ kind: 'fx', ref: 'FX-000412', label: 'FX-000412', product: 'FX forward', book: 'TB_FX_FVTPL', measurement: 'FVTPL', fv: 34_582_537.22, carrying: 0, pv01: -9_871.44, method: 'Forward curve, discounted', curves: ['USDNGN.FWD', 'NGN.MM.DISC', 'USD.SOFR.OIS'], journal: 55118, snapNo: 412, booked: bdBack(12) });
  // twelve floating deals on the NIBOR 3M projection curve
  const nib = rng(233);
  for (let i = 0; i < 12; i += 1) {
    const p = i ? Math.round((0.4 + nib() * 3.2) * 1e9) : 2_000_000_000;
    const accrued = r2((p * 19.75 * (6 + i)) / 36500);
    const carrying = i ? r2(p + accrued) : 2_016_904_109.59;
    const fv = i ? r2(carrying + p * (nib() - 0.4) * 0.0012) : 2_018_330_410.96;
    add({ kind: 'mm', ref: `MM-000${233 + i}`, label: `MM-000${233 + i}`, product: 'MM floating', book: 'TB_MM_AC', measurement: 'AC', fv, carrying, pv01: r2(-(p * 0.25 * 1e-4)), method: 'Projected and discounted cash flow', curves: [NIBOR, 'NGN.MM.DISC'], snapNo: 233 + i, booked: bdBack(6 + i) });
  }

  // the open deals of Operation › Deals (securities by position)
  const positions = {};
  dealsStore
    .getAll()
    .filter((d) => d.status === 'Activated')
    .forEach((d) => {
      const c = dealContext(d);
      if (c.kind === 'fund') return;
      const left = daysBetween(BUSINESS_DATE, c.maturity);
      if (c.kind === 'fx' ? c.settle < BUSINESS_DATE : left <= 0) return;
      const booked = c.trade < BUSINESS_DATE ? c.trade : bdBack(1);
      if (c.kind === 'mm') {
        const p = d.balance || c.amount;
        const accrued = r2((p * c.rate * Math.max(daysBetween(c.settle, BUSINESS_DATE), 0)) / 36500);
        const carrying = r2(p + accrued);
        const mkt = c.rate + 0.25 + noise(c.seed, 1) * 0.3;
        add({ kind: 'mm', ref: d.ref, label: d.ref, product: productName(d) || 'Money market', book: 'TB_MM_AC', measurement: 'AC', ccy: c.ccy, fv: r2(carrying + (p * (c.rate - mkt) * left) / 36500), carrying, pv01: r2((-p * left * 1e-4) / 365), method: 'Discounted cash flow', curves: [c.ccy === 'USD' ? 'USD.SOFR.OIS' : 'NGN.MM.DISC'], app: d.ref, booked, ...(c.ccy !== 'NGN' ? { foreign: carrying, dealRate: 1480 + (c.seed % 25) } : {}) });
      } else if (c.kind === 'fx') {
        const usd = c.ccy === 'USD' ? c.amount : c.counterAmount;
        add({ kind: 'fx', ref: d.ref, label: d.ref, product: productName(d) || 'FX', book: 'TB_FX_FVTPL', measurement: 'FVTPL', fv: r2((1512.3 * (1 + 0.004) - c.fxRate) * usd), carrying: 0, pv01: r2(-usd * 0.02), method: 'Forward curve, discounted', curves: ['USDNGN.FWD', 'NGN.MM.DISC', 'USD.SOFR.OIS'], app: d.ref, booked });
      } else {
        const key = `${d.productId}|${d.subProductId}|${c.ccy}`;
        const isin = (d.subProductId || d.productId).toUpperCase().replace(/[^A-Z0-9]/g, '');
        const nominal = d.balance || c.amount;
        positions[key] = positions[key] ?? { isin, name: subProductName(d) || isin, product: productName(d) || 'Security', ccy: c.ccy, deals: [], seed: c.seed, rate: c.rate, left, govt: c.kind === 'bond' || d.productId === 'zcb', booked };
        positions[key].deals.push({ ref: d.ref, nominal, app: d.ref });
      }
    });
  Object.values(positions).forEach((p) => {
    const nominal = p.deals.reduce((n, x) => n + x.nominal, 0);
    const price = Math.round((p.govt && p.left < 400 ? 100 - (p.rate * p.left) / 365 : 97 + noise(p.seed, 2) * 3) * 1000) / 1000;
    const fv = r2((nominal * price) / 100);
    add({ kind: 'sec', ref: p.isin, label: `${p.name} (position)`, product: p.product, book: 'TB_INV_FVOCI', measurement: 'FVOCI', ccy: p.ccy, isin: p.isin, govt: p.govt, source: 'price', nominal, price, curvePrice: price, carrying: r2(fv * (1 + noise(p.seed, 3) * 0.004)), pv01: r2(-nominal * 3e-5), deals: p.deals, booked: p.booked, ...(p.ccy !== 'NGN' ? { foreign: fv, dealRate: 1465 } : {}) });
  });

  // the rest of the bank's open book
  const g = rng(20270331);
  const pick = (list) => list[Math.floor(g() * list.length)];
  const between = (a, b) => a + g() * (b - a);
  const count = (kind) => items.filter((i) => i.kind === kind).length;
  const foreign = () => items.filter((i) => i.kind !== 'fx' && i.ccy !== 'NGN').length;
  let dl = 600;
  const deals = (nominal) => {
    const n = 1 + Math.floor(g() * 3);
    const parts = Array.from({ length: n }, () => 0.2 + g());
    const sum = parts.reduce((a, b) => a + b, 0);
    let left = nominal;
    return parts.map((w, i) => {
      const x = i === n - 1 ? left : Math.round((nominal * w) / sum / 1e6) * 1e6;
      left -= x;
      dl += 1;
      return { ref: `DL-DI-000${dl}`, nominal: x };
    });
  };
  // every securities book revalues to fair value (FVOCI or FVTPL), so each position posts in all three books
  const secBook = () => (g() < 0.7 ? ['TB_INV_FVOCI', 'FVOCI'] : ['TB_TRD_FVTPL', 'FVTPL']);
  const usedIsins = new Set(items.map((i) => i.isin));
  while (count('sec') < TARGET.sec) {
    const x = g();
    const [book, measurement] = secBook();
    const needForeign = foreign() < TARGET.foreign - 8 && x > 0.9;
    let it;
    if (needForeign) {
      const nominal = Math.round(between(1, 10)) * 1e6;
      const price = Math.round(between(90, 100) * 1000) / 1000;
      it = { product: 'Eurobond (USD)', isin: `XS27${Math.floor(between(10000000, 99999999))}`, ccy: 'USD', govt: true, source: 'price', nominal, price, foreign: r2((nominal * price) / 100), dealRate: Math.round(between(1500, 1510) * 100) / 100 };
    } else if (x < 0.45) {
      const days = Math.floor(between(20, 364));
      const mat = addDays(BUSINESS_DATE, days);
      const price = Math.round((100 - (between(16, 20) * days) / 365) * 1000) / 1000;
      it = { product: 'Treasury bill', isin: `NGTB${mat.slice(2, 4)}${mat.slice(5, 7)}${mat.slice(8, 10)}`, govt: true, source: g() < 0.2 ? 'curve' : 'price', nominal: Math.round(between(0.2, 6)) * 1e9 || 5e8, price };
    } else if (x < 0.78) {
      it = { product: 'FGN bond', isin: `NGFGN20${Math.floor(between(27, 54))}${String(Math.floor(between(1, 999))).padStart(3, '0')}`, govt: true, source: g() < 0.15 ? 'curve' : 'price', nominal: Math.round(between(0.5, 5) * 10) * 1e8, price: Math.round(between(80, 103) * 1000) / 1000 };
    } else if (x < 0.92) {
      it = { product: 'Commercial paper', isin: `NGCP${Math.floor(between(100000, 999999))}`, govt: false, source: g() < 0.35 ? 'manual' : 'price', nominal: Math.round(between(1, 20)) * 5e7, price: Math.round(between(88, 99) * 1000) / 1000 };
    } else {
      it = { product: 'Promissory note', isin: `NGPN${Math.floor(between(100000, 999999))}`, govt: false, source: 'price', nominal: Math.round(between(1, 10)) * 1e8, price: Math.round(between(90, 99) * 1000) / 1000 };
    }
    if (usedIsins.has(it.isin)) continue;
    usedIsins.add(it.isin);
    const fv = r2((it.nominal * it.price) / 100);
    add({ kind: 'sec', ref: it.isin, label: `${it.isin} (position)`, book, measurement, curvePrice: it.price, carrying: r2(fv * (1 + (g() - 0.5) * 0.008)), pv01: r2((-it.nominal * between(0.2, 6) * 1e-4 * it.price) / 100), deals: deals(it.nominal), booked: bdBack(Math.floor(between(1, 40))), ...it });
  }
  let fxNo = 420;
  while (count('fx') < TARGET.fx) {
    fxNo += 1;
    const usd = Math.round(between(0.5, 5) * 1e5) * 10;
    const kind = g();
    add({ kind: 'fx', ref: `FX-000${fxNo}`, label: `FX-000${fxNo}`, product: kind < 0.7 ? 'FX forward' : kind < 0.95 ? 'FX swap' : 'FX spot (unsettled)', book: 'TB_FX_FVTPL', measurement: 'FVTPL', fv: r2(usd * between(-1.6, 1.75)), carrying: 0, pv01: r2(-usd * between(0.005, 0.05)), method: 'Forward curve, discounted', curves: ['USDNGN.FWD', 'NGN.MM.DISC', 'USD.SOFR.OIS'], booked: bdBack(Math.floor(between(1, 30))) });
  }
  let mmNo = 300;
  while (count('mm') < TARGET.mm) {
    mmNo += 1;
    const need = TARGET.foreign - foreign();
    const usd = need > 0 && (TARGET.mm - count('mm') <= need || mmNo % 25 === 0);
    const t = g();
    const product = usd ? 'MM placement (USD)' : t < 0.5 ? 'MM placement' : t < 0.7 ? 'MM taking' : t < 0.85 ? 'Repo' : 'Reverse repo';
    const sign = product === 'MM taking' || product === 'Repo' ? -1 : 1;
    const p = usd ? Math.round(between(0.5, 5) * 10) * 1e5 : Math.round(between(0.2, 10) * 10) * 1e8;
    const rate = usd ? between(4, 6) : between(15, 22);
    const el = Math.floor(between(1, 60));
    const left = Math.floor(between(5, 180));
    const accrued = (p * rate * el) / 36500;
    const carrying = r2(sign * (p + accrued));
    const fv = r2(carrying + (sign * p * (rate - (rate + (g() - 0.5) * 0.15)) * left) / 36500);
    const ref = product.includes('epo') ? `RP-000${mmNo}` : `MM-000${mmNo}`;
    add({ kind: 'mm', ref, label: ref, product, book: 'TB_MM_AC', measurement: 'AC', ccy: usd ? 'USD' : 'NGN', fv, carrying, pv01: r2((-sign * p * left * 1e-4) / 365), method: 'Discounted cash flow', curves: [usd ? 'USD.SOFR.OIS' : 'NGN.MM.DISC'], booked: addDays(BUSINESS_DATE, -el), ...(usd ? { foreign: Math.abs(carrying), dealRate: Math.round(between(1495, 1510) * 100) / 100 } : {}) });
  }
  // journal numbers (the BRD's keep theirs)
  let j = 55140;
  items.forEach((i) => (i.journal = i.journal ?? (j += 1)));
  return items;
}

/* ---------- valuing one item on one date (9.4 steps 3 to 6, RV-01 to RV-05) ---------- */
function valueOn(item, date, ctx) {
  const k = bdBetween(date, BUSINESS_DATE);
  const isSec = item.kind === 'sec';
  let fv;
  let carrying;
  let source = item.source;
  let curves = item.curves;
  let method = item.method;
  let problem = '';
  const flags = { lastValue: null, previous: null };
  if (isSec) {
    const priced = (p) => r2((item.nominal * p) / 100);
    carrying = r2(item.carrying * (1 - 0.00004 * k));
    method = item.source === 'manual' ? 'Manual price (Market Data Workbench)' : 'Market price';
    if (item.lastPriced && date > item.lastPriced) {
      fv = priced(item.price);
      flags.lastValue = item.lastPriced;
      problem = `No price today for ${item.isin}; last price ${item.price.toFixed(3)} from ${dmy(item.lastPriced)} kept`;
    } else if (item.source === 'curve' || (item.priceItem && !priceUsable(item.priceItem, date) && item.govt)) {
      source = 'curve';
      curves = ['NGN.GOVT.YIELD'];
      method = 'Discounted on the government curve (no usable price)';
      fv = priced((item.curvePrice ?? item.price) * (1 + 0.0003 * k * noise(item.seed, k)));
    } else {
      fv = priced(item.price * (1 + 0.0004 * k * noise(item.seed, k)));
    }
  } else {
    carrying = item.kind === 'fx' ? 0 : r2(item.carrying * (1 - 0.00045 * k));
    const diff = item.fv - item.carrying;
    fv = r2(carrying + diff * (1 + (k ? 0.18 * noise(item.seed, k) : 0)));
  }
  const refs = curves.map((c) => curveRef(c, date));
  const stale = refs.find((r) => r.previous);
  // the NIBOR deals were booked at their value on the previous curve (MM-000233: 2,018,330,410.96); the rebuilt curve moves them
  if (stale && !flags.lastValue) {
    flags.previous = stale.code;
    problem = `${stale.code} curve on its previous version (${stale.version})`;
  } else if (curves.includes(NIBOR) && date === BUSINESS_DATE) fv = r2(fv - Math.abs(item.carrying) * 0.00011);
  const level = levelOf(source, ctx.settings.manualLevel);
  const foreign = item.ccy !== 'NGN' && item.kind !== 'fx';
  const rate = foreign ? ctx.closing : 1;
  let gain = null;
  let move = null;
  if (foreign && ctx.settings.fxReval !== 'Off') {
    const bal = item.foreign ?? Math.abs(carrying);
    gain = fxGain(bal, ctx.closing, item.dealRate);
    move = fxGain(bal, ctx.closing, ctx.prevClosing);
  }
  const inputs = [...refs.map((r) => `${r.code} ${r.version}${r.previous ? ' (previous)' : ''}`), `market data ${ctx.md}`, ...(item.priceItem && source === 'price' ? [item.priceItem] : []), ...(foreign ? [`${CLOSE_ITEM} ${ctx.closing.toFixed(2)}`] : [])].join('; ');
  return { fv, carrying, fvBase: r2(fv * rate), carryingBase: r2(carrying * rate), pv01: r2(item.pv01 * rate), level, source, method: method ?? 'Discounted cash flow', inputs, refs, flags, flagged: Boolean(flags.lastValue || flags.previous), problem, fxGain: gain, fxMove: move, closing: foreign ? ctx.closing : null };
}

function makeSnap(item, date, ctx, { version = 1, journal = item.journal, reason = '', at } = {}) {
  const v = valueOn(item, date, ctx);
  const snap = { ...v, id: `SNP-${ymd(date)}-${String(item.snapNo).padStart(7, '0')}-${version}`, item: item.id, date, version, run: ctx.run, journal: `JB-${ymd(date)}-${journal}`, reason, at: at ?? `${date}T18:08` };
  snap.lines = postingLines(item, snap).map((l) => ({ ...l, journal: l.to ? snap.journal : null }));
  return snap;
}

/* ---------- store ---------- */
let state = null;
const listeners = new Set();
const ctxFor = (date, s = state) => ({ run: runRef(date, s.entity), settings: s.settings, closing: closingOn(date), prevClosing: closingOn(prevBusinessDay(date)), md: mdVersion(date) });
const runRef = (date, entity) => `REV-${ymd(date)}-${mdEntityName(entity)}`;

function seed() {
  const entity = mdState().entity;
  // today's run uses the settings in force today; an approved change takes effect from the next business day (REV-011)
  const settings = { ...rvSettingsFor(entity) };
  const items = buildBook(entity);
  const s = { entity, settings, items, snaps: {}, accepted: {}, rejected: {}, audit: [], seq: 56400, closing: closingOn(BUSINESS_DATE), correction: null, steps: { inputs: '18:05', valued: '18:08', posted: '18:09', shared: '18:09' } };
  const ctx = ctxFor(BUSINESS_DATE, s);
  items.forEach((i) => (s.snaps[i.id] = [makeSnap(i, BUSINESS_DATE, ctx)]));
  s.audit.push({ at: `${BUSINESS_DATE}T18:05`, event: 'E01 Run started', object: runRef(BUSINESS_DATE, entity), user: 'System', reason: 'All official curves built or on fallback', result: `${items.length} items selected` });
  s.audit.push({ at: `${BUSINESS_DATE}T18:09`, event: 'E08 Run completed', object: runRef(BUSINESS_DATE, entity), user: 'System', reason: '', result: 'RevaluationCompleted published' });
  return s;
}
const get = () => {
  if (!state) state = seed();
  return state;
};
const set = (next) => {
  state = { ...get(), ...next };
  memo = null;
  listeners.forEach((l) => l());
};
export const useRv = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    get
  );
export const rvState = get;
export const itemById = (id) => get().items.find((i) => i.id === id) ?? null;

/* ---------- reading the run ---------- */
export const RUN_DAYS = 5; // today's run and the four before it are kept on the monitor
export const runDates = () => Array.from({ length: RUN_DAYS }, (_, i) => bdBack(i));
const statusOf = (s, item, snap) => {
  if (s.rejected[item.id] === snap.id) return ST.rejected;
  if (s.accepted[item.id]?.snap === snap.id) return ST.accepted;
  if (snap.flags.lastValue) return ST.last;
  if (snap.flags.previous) return ST.prev;
  return ST.valued;
};
const rowOf = (item, snap, status, accepted) => ({ id: item.id, item, snap, status, accepted });

let memo = null;
const pastMemo = new Map();
/** Every item of the run on a date, with its latest snapshot and status. Past runs are read-only. */
export function rowsOn(date) {
  const s = get();
  if (date === BUSINESS_DATE) {
    if (!memo) memo = s.items.map((i) => rowOf(i, s.snaps[i.id].at(-1), statusOf(s, i, s.snaps[i.id].at(-1)), s.accepted[i.id]));
    return memo;
  }
  if (!runDates().includes(date)) return [];
  if (!pastMemo.has(date)) {
    const ctx = ctxFor(date);
    const rows = s.items
      .filter((i) => i.booked <= date)
      .map((i) => {
        const snap = { ...makeSnap(i, date, { ...ctx, closing: ctx.closing }), at: `${date}T18:08` };
        // earlier days: Middle Office accepted the kept bond value each evening
        const accepted = snap.flags.lastValue ? { snap: snap.id, reason: 'No trade in the market; last price confirmed', by: OTHER, at: `${date}T18:20` } : null;
        return rowOf(i, snap, accepted ? ST.accepted : snap.flagged ? (snap.flags.lastValue ? ST.last : ST.prev) : ST.valued, accepted);
      });
    pastMemo.set(date, rows);
  }
  return pastMemo.get(date);
}
export function runOn(date) {
  const s = get();
  if (!runDates().includes(date)) return null;
  const steps = date === BUSINESS_DATE ? s.steps : { inputs: '18:04', valued: '18:07', posted: '18:08', shared: '18:08' };
  return { id: runRef(date, s.entity), date, entity: s.entity, status: 'Completed', completedAt: steps.shared, steps, today: date === BUSINESS_DATE };
}
export const summaryOn = (date) => summarise(rowsOn(date));
export function tilesOn(date) {
  const rows = rowsOn(date);
  const n = (st) => rows.filter((r) => r.status === st).length;
  return { items: rows.length, valued: n(ST.valued), last: n(ST.last), prev: n(ST.prev), rejected: n(ST.rejected), accepted: n(ST.accepted) };
}
/** What the item posted in the IFRS and management books today (fields 9 and 10). */
export function postedOf(snap, book) {
  const lines = snap.lines.filter((l) => l.book === book);
  const posted = lines.filter((l) => l.to);
  if (!posted.length) return { amount: r2(lines.reduce((n, l) => n + (l.disclosure ?? 0), 0)), where: 'disclosure', posted: false };
  return { amount: r2(posted.reduce((n, l) => n + l.amount, 0)), where: posted.some((l) => l.to === 'OCI') ? 'OCI' : 'P&L', posted: true };
}
/** Selected Item: Detail — what was posted, in words. */
export function postedText(item, snap) {
  const flag = snap.flagged ? '; flag carried on the journal' : '';
  const books = [...new Set(snap.lines.filter((l) => l.to).map((l) => l.book))];
  if (!books.length) return `Nothing posted (disclosure only)${flag}`;
  const meas = item.kind === 'fx' ? 'FVTPL' : item.measurement;
  if (books.length === 1) return `${books[0]} book only (${meas})${flag}`;
  return `${books.join(', ')} books (${meas}); journal ${snap.journal}${flag}`;
}
/** The fix for a flagged item, read against today's inputs (so a rebuilt curve says so). */
export function fixOf(row) {
  const { item, snap, status } = row;
  if (status === ST.accepted) return `Accepted by ${row.accepted.by}: ${row.accepted.reason}`;
  if (status === ST.rejected) return 'Fix the accounting set-up (Accounting and Posting), then Rerun';
  if (snap.flags.lastValue) return 'Enter or confirm the price in market data, then Rerun; or Accept';
  if (snap.flags.previous) {
    const r = curveRef(snap.flags.previous, BUSINESS_DATE);
    if (snap.date === BUSINESS_DATE && !r.previous) return `Curve rebuilt (${r.version}): Rerun`;
    return 'Rerun once the curve is rebuilt, or Accept';
  }
  return item.kind === 'sec' && snap.source === 'curve' ? 'None: priced from the government curve' : '—';
}
export const daysOnLastValue = (snap) => (snap.flags.lastValue ? bdBetween(snap.flags.lastValue, snap.date) : 0);
export const escalated = (snap) => daysOnLastValue(snap) > Number(get().settings.escalate || 3);

/* ---------- SCR-02: one deal's valuation by date ---------- */
export const itemOfDeal = (ref) => get().items.find((i) => i.ref === ref || i.app === ref || i.deals.some((d) => d.ref === ref)) ?? null;
/** The snapshots of an item, newest first: today's versions, then one per business day since it was booked (up to ten). */
export function historyOf(itemId) {
  const s = get();
  const item = itemById(itemId);
  if (!item) return [];
  const today = [...s.snaps[item.id]].reverse();
  const past = runDates()
    .slice(1)
    .concat(Array.from({ length: 5 }, (_, i) => bdBack(RUN_DAYS + i)))
    .filter((d) => d >= item.booked)
    .map((d) => (runDates().includes(d) ? rowsOn(d).find((r) => r.id === item.id)?.snap : makeSnap(item, d, ctxFor(d))))
    .filter(Boolean);
  return [...today, ...past];
}
export function statusOn(itemId, snap) {
  const s = get();
  const item = itemById(itemId);
  if (snap.date !== BUSINESS_DATE) return rowsOn(snap.date).find((r) => r.id === itemId)?.status ?? ST.valued;
  return statusOf(s, item, snap);
}
export const acceptedOf = (itemId, snap) => (snap.date === BUSINESS_DATE ? (get().accepted[itemId]?.snap === snap.id ? get().accepted[itemId] : null) : (rowsOn(snap.date).find((r) => r.id === itemId)?.accepted ?? null));
/** 9.2 step 5: each buy deal's share of the position's fair value, adjustment and OCI reserve. */
export function sharesOf(item, snap) {
  if (item.kind !== 'sec') return [];
  const adj = r2(snap.fvBase - snap.carryingBase);
  const oci = snap.lines.filter((l) => l.book === 'IFRS' && l.to === 'OCI').reduce((n, l) => n + l.amount, 0);
  const fvs = shareOut(snap.fvBase, item.deals);
  const adjs = shareOut(adj, item.deals);
  const ocis = shareOut(r2(oci), item.deals);
  const total = item.deals.reduce((n, d) => n + d.nominal, 0);
  return item.deals.map((d, i) => ({ ...d, share: (d.nominal / total) * 100, fv: fvs[i], adjustment: adjs[i], oci: ocis[i] }));
}

/* ---------- SCR-01B Rerun and Accept ---------- */
const targetsOf = (ids) => (ids?.length ? ids : get().items.map((i) => i.id));
/** Inputs the rerun will read (field 3). */
export function inputsNow(ids) {
  const codes = [...new Set(targetsOf(ids).flatMap((id) => valueOn(itemById(id), BUSINESS_DATE, ctxFor(BUSINESS_DATE)).refs.map((r) => r.code)))];
  const shown = ids?.length ? codes : codes.filter((c) => c === NIBOR || c === 'NGN.MM.DISC');
  return [`Market data ${mdVersion(BUSINESS_DATE)}`, ...shown.map((c) => `${c} ${curveRef(c, BUSINESS_DATE).version}`)].join('; ');
}
/** Input check (field 4): whether the selected items can now be valued without a flag. A warning, not a block. */
export function inputCheck(ids) {
  const list = targetsOf(ids);
  const ctx = ctxFor(BUSINESS_DATE);
  const still = list.map((id) => valueOn(itemById(id), BUSINESS_DATE, ctx)).filter((v) => v.flagged);
  if (!still.length) return { ok: true, text: list.length === 1 ? 'The selected item can now be valued without a flag' : ids?.length ? 'All selected deals can now be valued without a flag' : 'Every item can now be valued without a flag' };
  return { ok: false, text: `${still.length} of ${list.length} would still be flagged: ${still[0].problem}` };
}
/** Rerun (E06): a new snapshot version per item; the earlier adjustments are reversed and the new ones posted. */
export function rerun(ids, reason, { auto = false } = {}) {
  if (!auto && !reason?.trim()) return fail('A reason is required');
  const s = get();
  const list = targetsOf(ids);
  const ctx = ctxFor(BUSINESS_DATE);
  const snaps = { ...s.snaps };
  const accepted = { ...s.accepted };
  const rejected = { ...s.rejected };
  let seq = s.seq;
  const at = `${BUSINESS_DATE}T${nowHm()}`;
  list.forEach((id) => {
    const item = itemById(id);
    const prev = snaps[id].at(-1);
    seq += 1;
    snaps[id] = [...snaps[id], makeSnap(item, BUSINESS_DATE, ctx, { version: prev.version + 1, journal: seq, reason: reason?.trim() || 'Market data corrected', at })];
    delete accepted[id];
    delete rejected[id];
  });
  const still = list.filter((id) => snaps[id].at(-1).flagged).length;
  set({
    snaps,
    accepted,
    rejected,
    seq,
    closing: ctx.closing,
    correction: auto ? null : s.correction,
    audit: [{ at, event: 'E06 Rerun', object: ids?.length ? `${list.length} item${list.length === 1 ? '' : 's'}` : runRef(BUSINESS_DATE, s.entity), user: auto ? 'System' : ME(), reason: reason?.trim() || 'Market data corrected', result: `${list.length} new snapshot version${list.length === 1 ? '' : 's'}${still ? `, ${still} still flagged` : ''}` }, ...s.audit],
  });
  return { ok: true, message: `Rerun of ${list.length.toLocaleString('en-US')} item${list.length === 1 ? '' : 's'}: new snapshot versions, earlier adjustments reversed and re-posted${still ? `; ${still} still flagged` : ''}` };
}
/** Accept (E07): one reason, audited, no second approver; the flag stays on the snapshot (FR-RV-03). */
export function accept(ids, reason) {
  if (!reason?.trim()) return fail('A reason is required');
  const s = get();
  const rows = rowsOn(BUSINESS_DATE).filter((r) => ids.includes(r.id));
  if (!rows.length || rows.some((r) => !FLAGGED.includes(r.status))) return fail('Only flagged items can be accepted');
  const at = `${BUSINESS_DATE}T${nowHm()}`;
  const accepted = { ...s.accepted };
  rows.forEach((r) => (accepted[r.id] = { snap: r.snap.id, reason: reason.trim(), by: ME(), at }));
  set({ accepted, audit: [{ at, event: 'E07 Value accepted', object: rows.map((r) => r.item.label).join(', '), user: ME(), reason: reason.trim(), result: 'Accepted; flag kept on the snapshot' }, ...s.audit] });
  return { ok: true, message: `${rows.length === 1 ? rows[0].item.label : `${rows.length} items`} accepted for ${dmy(BUSINESS_DATE)}; the flag stays on the snapshot` };
}
export const foreignIds = () => get().items.filter((i) => i.kind !== 'fx' && i.ccy !== 'NGN').map((i) => i.id);

// 9.9: a corrected official close reruns the FX revaluation items when Market Data Governance says Rerun; otherwise
// the monitor tells Middle Office, who decide
onMarketDataPublished(() => {
  if (!state) return;
  const c = closingOn(BUSINESS_DATE);
  if (c === state.closing) return;
  const rule = mdSettingsFor(state.entity)?.correction;
  if (rule === 'Rerun affected runs') rerun(foreignIds(), `Official USD/NGN close restated from ${fmt(state.closing)} to ${fmt(c)}`, { auto: true });
  else set({ correction: { from: state.closing, to: c } });
});
