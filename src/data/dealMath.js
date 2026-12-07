import {
  BANK_HOLDINGS,
  CHARGES_SETUP,
  CUSTODIAN_INFO,
  DEBT_HOLDINGS,
  DEBT_INSTRUMENTS,
  DEBT_PRODUCT_CODE,
  DEBT_PRICE_TOLERANCE,
  ENTITY_DESK,
  FX_DESK,
  FX_MARGIN_TIER_MAX,
  FX_PRODUCTS,
  FX_TOLERANCE,
  MM_PRODUCTS,
  OUR_BIC,
  REPO_PRODUCTS,
  WHT_RATE,
  callProduct,
  cptyBic,
  cptyCode,
  cptyEmail,
  cptySecuritiesSsi,
  cptySsis,
  entityIdOf,
  familyOf,
  findInstrument,
  findSecurity,
  fxMarket,
  instrumentLabel,
  isCustomer,
  masterAgreement,
  ourSsis,
  OUR_SECURITIES_ACCOUNTS,
} from '../config/dealFamilies.js';
import { findEntity } from './legalEntities.js';
import { pairLabel, pairsStore } from './currencyPairs.js';
import { PRODUCT_LINK, TRADING_BOOKS, findSubProduct } from '../config/dealProducts.js';
import { USD_NGN_RATE } from '../config/dealAreas.js';
import { formatDay, todayIso } from '../utils/format.js';

/*
 * The money behind the deal screens of the four deal families (config/dealFamilies.js): sample values (forms open
 * prefilled), the figures worked out from the captured values, cash flows, collateral cover, charges, the messages
 * a deal generates and what each one says, the checks run at Save (errors and FX warnings) and the amendable
 * fields. Formulas follow the specifications' worked examples.
 */

/* ---------- small helpers ---------- */

export const num = (v) => {
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isNaN(n) ? null : n;
};
export const fmt = (n, dp = 2) => (n == null || Number.isNaN(n) ? '' : n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }));
const round = (n, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const D = (s) => new Date(`${s}T00:00:00`);
export const addDays = (s, n) => {
  const d = D(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const addMonths = (s, n) => {
  const d = D(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
};
export const daysBetween = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const weekend = (s) => [0, 6].includes(D(s).getDay());
// Modified following: a weekend moves to Monday, or back to Friday when that would cross into the next month
export const rollDate = (s) => {
  if (!s || !weekend(s)) return s;
  let f = s;
  while (weekend(f)) f = addDays(f, 1);
  if (f.slice(5, 7) === s.slice(5, 7)) return f;
  let b = s;
  while (weekend(b)) b = addDays(b, -1);
  return b;
};
export const addBusinessDays = (s, n) => {
  let d = s;
  let left = n;
  while (left > 0) {
    d = addDays(d, 1);
    if (!weekend(d)) left -= 1;
  }
  return d;
};
export const tenorDays = (t) => Number(String(t ?? '').match(/\d+/)?.[0] ?? 0);
const day = (s) => (s ? formatDay(s) : '');
const ymd = (s) => (s ? s.replace(/-/g, '') : '');
const isBlank = (v) => v === '' || v == null || (Array.isArray(v) && v.length === 0);

/* ---------- product set-ups ---------- */

// from Configuration › Products (data/products/link.js); the fixed set-ups are the fallback
export function mmProduct(productId, subId) {
  if (PRODUCT_LINK.mm) return PRODUCT_LINK.mm(productId, subId);
  if (productId === 'call-trade' || productId === 'call-deposit') return callProduct(productId, (subId ?? 'ccy-NGN').replace(/^ccy-/, '') || 'NGN');
  const list = MM_PRODUCTS[productId] ?? [];
  return list.find((p) => p.id === subId) ?? list[0];
}
export const repoProduct = (subId) => PRODUCT_LINK.repo?.(subId) ?? REPO_PRODUCTS.find((p) => p.id === subId) ?? REPO_PRODUCTS[0];
export const fxProduct = (productId) => PRODUCT_LINK.fx?.(productId) ?? FX_PRODUCTS[productId] ?? FX_PRODUCTS['fx-spot'];
export const instrumentOf = (productId, v) => findInstrument(productId, v.instrument) ?? (DEBT_INSTRUMENTS[productId] ?? [])[0];

/* ---------- money market ---------- */

function mmFigures(v) {
  const principal = num(v.principal);
  const rate = num(v.rate);
  const basis = v.dayCount === 'ACT/360' ? 360 : 365;
  const maturityDate = v.call ? '' : v.startDate && tenorDays(v.tenor) ? rollDate(addDays(v.startDate, tenorDays(v.tenor))) : '';
  const days = maturityDate && v.startDate ? daysBetween(v.startDate, maturityDate) : null;
  const gross = principal != null && rate != null && days ? round((principal * (rate / 100) * days) / basis) : null;
  const wht = gross == null ? null : v.whtExempt ? 0 : round(gross * WHT_RATE);
  const net = gross == null ? null : round(gross - wht);
  return { principal, rate, basis, maturityDate, days, gross, wht, net, maturityAmount: principal != null && net != null ? round(principal + net) : null, requiredCover: principal, amount: principal, ccy: v.currency };
}

/* ---------- repo ---------- */

function repoFigures(v) {
  const cash = num(v.cashAmount);
  const rate = num(v.rate);
  const open = v.term === 'open';
  const maturityDate = open ? '' : v.startDate && tenorDays(v.tenor) ? rollDate(addDays(v.startDate, tenorDays(v.tenor))) : '';
  const days = maturityDate ? daysBetween(v.startDate, maturityDate) : null;
  const interest = cash != null && rate != null && days ? round((cash * (rate / 100) * days) / 365) : null;
  return { cash, rate, maturityDate, days, interest, repurchase: cash != null && interest != null ? round(cash + interest) : null, requiredCover: cash, amount: cash, ccy: v.currency, open, reverse: v.direction === 'Reverse repo' };
}

/* ---------- FX ---------- */

const FX_MONTHS = { '1W': 0.25, '1M': 1, '2M': 2, '3M': 3, '6M': 6, '9M': 9, '1Y': 12 };
export const fxValueDate = (spotDate, tenor, broken) => {
  if (tenor === 'SPOT') return spotDate;
  if (tenor === 'Broken') return broken || '';
  if (tenor === '1W') return rollDate(addDays(spotDate, 7));
  return FX_MONTHS[tenor] ? rollDate(addMonths(spotDate, FX_MONTHS[tenor])) : '';
};
export const pairsOf = () => pairsStore.getAll().filter((p) => p.status === 'Active').map(pairLabel);
function fxFigures(v) {
  const [base = 'USD', quote = 'NGN'] = String(v.pair ?? '').split('/');
  const spotDate = v.tradeDate ? addBusinessDays(v.tradeDate, 2) : '';
  const valueDate = fxValueDate(spotDate, v.tenor, v.valueDate);
  const spot = num(v.spotRate);
  const points = v.tenor === 'SPOT' ? 0 : (num(v.forwardPoints) ?? 0);
  const margin = num(v.margin) ?? 0;
  const dp = quote === 'NGN' ? 2 : 4;
  const dealerRate = spot == null ? null : round(spot + points, 6);
  const sells = v.bankDirection === 'sells';
  const customerRate = dealerRate == null ? null : round(dealerRate + (sells ? margin : -margin), 6);
  const entered = num(v.dealAmount);
  const baseAmount = entered == null || !customerRate ? null : v.amountIn === 'Quote' ? round(entered / customerRate) : entered;
  const counterAmount = baseAmount == null ? null : v.amountIn === 'Quote' ? entered : round(baseAmount * customerRate);
  const marginIncome = baseAmount == null ? null : round(baseAmount * margin);
  const market = fxMarket(v.pair);
  const deviation = spot == null ? null : round(((spot - market.spot) / market.spot) * 100, 4);
  const ngnEquivalent = quote === 'NGN' || counterAmount == null ? null : round(counterAmount * (quote === 'USD' ? USD_NGN_RATE : USD_NGN_RATE));
  const nop = baseAmount == null ? null : round(((FX_DESK.position + (sells ? -baseAmount : baseAmount)) / FX_DESK.limit) * 100, 1);
  // FX swap: near and far legs
  const swap = v.dealType === 'FX swap';
  const nearRate = num(v.nearRate);
  const swapPoints = num(v.swapPoints) ?? 0;
  const farRate = nearRate == null ? null : round(nearRate + swapPoints, 6);
  const farDate = swap ? fxValueDate(spotDate, v.farTenor, v.farDate) : '';
  const farBase = v.evenAmounts === false ? (num(v.farAmount) ?? baseAmount) : baseAmount;
  const legs = swap && baseAmount != null && nearRate != null
    ? [
        { leg: 'Near', date: spotDate, sells, base: baseAmount, rate: nearRate, quote: round(baseAmount * nearRate) },
        { leg: 'Far', date: farDate, sells: !sells, base: farBase, rate: farRate, quote: farRate == null ? null : round(farBase * farRate) },
      ]
    : [];
  const sign = (l, ccy) => (ccy === 'base' ? (l.sells ? -l.base : l.base) : l.sells ? l.quote : -l.quote);
  const net = legs.length ? { base: round(legs.reduce((s, l) => s + sign(l, 'base'), 0)), quote: round(legs.reduce((s, l) => s + sign(l, 'quote'), 0)) } : null;
  return { base, quote, dp, spotDate, valueDate: swap ? farDate || valueDate : valueDate, nearDate: spotDate, spot, points, dealerRate, margin, customerRate, sells, baseAmount, counterAmount, marginIncome, market: market.spot, deviation, ngnEquivalent, nop, swap, nearRate, swapPoints, farRate, farDate, legs, net, amount: baseAmount, ccy: base };
}
export const directionLabel = (sells, base, quote) => (sells ? `Bank sells ${base} / buys ${quote}` : `Bank buys ${base} / sells ${quote}`);

/* ---------- debt instruments ---------- */

// 30E/360 day count
const days30E = (a, b) => {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return 360 * (y2 - y1) + 30 * (m2 - m1) + (Math.min(d2, 30) - Math.min(d1, 30));
};
const accrualDays = (i, a, b) => (i.dayCount === '30E/360' ? days30E(a, b) : daysBetween(a, b));
const accrualBasis = (i) => (i.dayCount === '30E/360' ? 360 : 365);
export function couponDates(i) {
  if (i.kind !== 'bond') return [];
  const out = [];
  const y0 = Number(i.issueDate.slice(0, 4));
  const y1 = Number(i.maturityDate.slice(0, 4));
  for (let y = y0; y <= y1; y += 1) i.couponDates.forEach((md) => out.push(`${y}-${md}`));
  return out.filter((d) => d > i.issueDate && d <= i.maturityDate).sort();
}
// dirty price per 100 at yield y (decimal) for settlement s; also Macaulay duration in years
function bondPriceAt(i, s, y) {
  const dates = couponDates(i).filter((d) => d > s);
  if (!dates.length) return { dirty: 100, mac: 0 };
  const f = i.frequency;
  const prev = couponDates(i).filter((d) => d <= s).pop() ?? i.issueDate;
  const period = accrualDays(i, prev, dates[0]) || 180;
  const w = accrualDays(i, s, dates[0]) / period;
  const c = i.coupon / f;
  let pv = 0;
  let tw = 0;
  dates.forEach((d, k) => {
    const cf = c + (k === dates.length - 1 ? 100 : 0);
    const df = (1 + y / f) ** -(w + k);
    pv += cf * df;
    tw += ((w + k) / f) * cf * df;
  });
  return { dirty: pv, mac: pv ? tw / pv : 0 };
}
function bondYield(i, s, dirty) {
  let lo = -0.5;
  let hi = 2;
  for (let n = 0; n < 100; n += 1) {
    const mid = (lo + hi) / 2;
    if (bondPriceAt(i, s, mid).dirty > dirty) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export const holdingsOf = (instrumentId) => DEBT_HOLDINGS[instrumentId] ?? [];

function debtFigures(v, productId) {
  const i = instrumentOf(productId, v);
  if (!i) return {};
  const nominal = num(v.nominal);
  const q = num(v.quote);
  const s = v.settlementDate;
  const sell = v.direction === 'Sell';
  const out = { instrument: i, nominal, ccy: i.currency, sell, quantity: nominal == null ? null : round(nominal / i.denomination, 2) };
  if (i.kind === 'bill') {
    const t = s ? daysBetween(s, i.maturityDate) : null;
    let price = null;
    let discountRate = null;
    if (q != null && t > 0) {
      if (v.quoteBy === 'yield') price = round(100 / (1 + (q / 100) * (t / 365)), 6);
      else price = round(100 * (1 - (q / 100) * (t / 365)), 6);
      discountRate = round(((100 - price) / 100) * (365 / t) * 100, 6);
    }
    const yld = price && t > 0 ? round(((100 - price) / price) * (365 / t) * 100, 4) : null;
    const discountedNominal = nominal != null && price != null ? round((nominal * price) / 100) : null;
    const discount = discountedNominal == null ? null : round(nominal - discountedNominal);
    Object.assign(out, { t, price, discountRate, yld, dirty: price, discountedNominal, discount, principal: discountedNominal, accrued: 0, accruedDays: null, settlement: discountedNominal, dailyDiscount: discount != null && t > 0 ? round(discount / t) : null, consideration: discountedNominal });
  } else {
    const prev = couponDates(i).filter((d) => d <= s).pop() ?? i.issueDate;
    const next = couponDates(i).find((d) => d > s) ?? i.maturityDate;
    const aDays = s ? accrualDays(i, prev, s) : null;
    const accrued = nominal != null && aDays != null ? round((nominal * (i.coupon / 100) * aDays) / accrualBasis(i)) : null;
    const accruedPer100 = aDays != null ? ((i.coupon * aDays) / accrualBasis(i)) : null;
    let clean = null;
    let yld = null;
    if (q != null && s) {
      if (v.quoteBy === 'yield') {
        yld = q;
        clean = round(bondPriceAt(i, s, q / 100).dirty - accruedPer100, 6);
      } else {
        clean = q;
        yld = round(bondYield(i, s, q + accruedPer100) * 100, 4);
      }
    }
    const dirty = clean == null ? null : round(clean + accruedPer100, 6);
    const principal = nominal != null && clean != null ? round((nominal * clean) / 100) : null;
    const settlement = principal != null && accrued != null ? round(principal + accrued) : null;
    Object.assign(out, { prev, next, accruedDays: aDays, accrued, clean, yld, dirty, principal, settlement, consideration: principal, price: clean });
  }
  // Sell: relieve the holding, weighted average cost
  if (sell) {
    const lots = holdingsOf(i.id);
    const held = lots.reduce((n, l) => n + l.nominal, 0);
    const relieve = nominal == null ? null : Math.min(nominal, held);
    const cost = lots.reduce((n, l) => n + l.amortisedCost, 0);
    const oci = lots.reduce((n, l) => n + l.oci, 0);
    const purchase = lots.reduce((n, l) => n + (l.purchaseCost ?? 0), 0);
    const share = held ? (relieve ?? 0) / held : 0;
    out.held = held;
    out.costRelieved = round(cost * share);
    out.ociRecycled = round(oci * share);
    out.purchaseShare = round(purchase * share);
    out.pl = out.consideration == null ? null : round(out.consideration - out.costRelieved);
  }
  // Implied terms
  if (i.kind === 'bond' && out.clean != null && nominal != null) {
    const prem = round((nominal * (out.clean - 100)) / 100);
    const yearsLeft = s ? daysBetween(s, i.maturityDate) : 1;
    if (sell) {
      const premiumOnPart = round(out.purchaseShare - (nominal ?? 0));
      const unamortised = round(out.costRelieved - (nominal ?? 0));
      out.implied = { atDisc: premiumOnPart >= 0 ? 'Premium' : 'Discount', discPrem: Math.abs(premiumOnPart), opt: 'Sold', profitBought: out.accrued, amortRate: out.yld, accruedAdj: 0, amortized: round(premiumOnPart - unamortised), unamortized: unamortised, dailyProfit: 0, dailyAmort: 0, unearnedType: unamortised > 0 ? 'Loss' : 'Profit', unearned: -unamortised, accountProfit: 0, tradeType: out.pl > 0 ? 'Profit' : out.pl < 0 ? 'Loss' : 'Nil', tradeProfit: out.pl, eir: round(((1 + (out.yld ?? 0) / 100 / 2) ** 2 - 1) * 100, 4) };
    } else {
      out.implied = { atDisc: prem > 0 ? 'Premium' : prem < 0 ? 'Discount' : 'Par', discPrem: Math.abs(prem), opt: 'Bought', profitBought: out.accrued, amortRate: out.yld, accruedAdj: 0, amortized: 0, unamortized: Math.abs(prem), dailyProfit: round((nominal * (i.coupon / 100)) / accrualBasis(i)), dailyAmort: yearsLeft > 0 ? round(Math.abs(prem) / yearsLeft) : 0, unearnedType: prem > 0 ? 'Loss' : 'Profit', unearned: -prem, accountProfit: 0, tradeType: '', tradeProfit: 0, eir: out.yld == null ? null : round(((1 + out.yld / 100 / 2) ** 2 - 1) * 100, 4) };
    }
  }
  if (i.kind === 'bill' && out.discount != null) {
    out.implied = sell
      ? { discountAmount: out.discount, discountAmortized: round(out.costRelieved - out.purchaseShare), adjustment: 0, dailyDiscount: 0, unearnedType: 'Profit', unearned: round(nominal - out.costRelieved), accountProfit: 0, tradeType: out.pl > 0 ? 'Profit' : out.pl < 0 ? 'Loss' : 'Nil', tradeProfit: out.pl }
      : { discountAmount: out.discount, discountAmortized: 0, adjustment: 0, dailyDiscount: out.dailyDiscount, unearnedType: 'Profit', unearned: out.discount, accountProfit: 0, tradeType: '', tradeProfit: 0 };
  }
  // currency reporting
  const amount = out.settlement;
  out.reporting = amount == null ? null : i.currency === 'USD' ? { usd: amount, usdRate: 1, ngn: round(amount * USD_NGN_RATE), ngnRate: USD_NGN_RATE } : { usd: round(amount / USD_NGN_RATE), usdRate: USD_NGN_RATE, ngn: amount, ngnRate: 1 };
  out.amount = nominal;
  return out;
}

/* ---------- one entry point ---------- */

export function familyFigures(v, productId) {
  const fam = familyOf(productId);
  const f = fam === 'mm' ? mmFigures(v) : fam === 'repo' ? repoFigures(v) : fam === 'fx' ? fxFigures(v) : fam === 'debt' ? debtFigures(v, productId) : {};
  if (fam === 'mm' || fam === 'repo') f.coverage = coverage(v, fam === 'mm' ? !v.secured : false, f.requiredCover);
  f.fam = fam;
  return f;
}

/* ---------- collateral ---------- */

// "record" when the counterparty pledges or delivers (placement / reverse repo); "holdings" when the bank does
export const collateralMode = (v) => (v.direction === 'Placement' || v.direction === 'Reverse repo' ? 'record' : 'holdings');
export const freeHolding = (id) => BANK_HOLDINGS.find((h) => h.id === id)?.free ?? 0;
export function collateralRows(v) {
  return (v.collateral ?? []).map((r) => {
    const s = findSecurity(r.security);
    const nominal = num(r.nominal);
    const mv = s && nominal != null ? round((nominal * s.price) / 100) : null;
    const after = mv == null ? null : round(mv * (1 - s.haircut / 100));
    return { ...r, sec: s, nominalN: nominal, price: s?.price, haircut: s?.haircut, mv, after, eligible: Boolean(s?.eligible), overFree: collateralMode(v) === 'holdings' && nominal != null && nominal > freeHolding(r.security) };
  });
}
function coverage(v, none, required) {
  if (none) return null;
  const rows = collateralRows(v);
  const pledged = round(rows.reduce((n, r) => n + (r.eligible ? (r.after ?? 0) : 0), 0));
  const diff = required == null ? null : round(pledged - required);
  return { required, pledged, diff, covered: required != null && rows.length > 0 && diff >= 0 };
}

/* ---------- cash flows (read-only schedule, version 1 on approval) ---------- */

const flow = (id, date, label, direction, ccy, amount, ssi, extra = {}) => ({ id, date, label, direction, ccy, amount, ssi, status: 'Projected', ...extra });
export function familyCashflows(v, f, productId) {
  const fam = familyOf(productId);
  if (fam === 'mm') {
    if (f.principal == null) return [];
    const plc = v.direction === 'Placement';
    const pay = plc ? 'Bank pays' : 'Bank receives';
    const back = plc ? 'Bank receives' : 'Bank pays';
    const roll = /^Roll/.test(v.maturityInstruction ?? '');
    const rollAll = v.maturityInstruction === 'Roll principal and interest';
    const end = f.maturityDate || 'On call';
    const rows = [flow('start', v.startDate, 'Principal', pay, v.currency, f.principal, plc ? v.bankPays : v.bankReceives)];
    const periods = v.interestPayment === 'Monthly' ? 'Monthly' : v.interestPayment === 'Quarterly' ? 'Quarterly' : null;
    if (f.gross != null) {
      if (periods && f.maturityDate) {
        const step = periods === 'Monthly' ? 1 : 3;
        const dates = [];
        for (let d = addMonths(v.startDate, step); d < f.maturityDate; d = addMonths(d, step)) dates.push(rollDate(d));
        dates.push(f.maturityDate);
        let prev = v.startDate;
        dates.forEach((d, k) => {
          const g = round((f.principal * (f.rate / 100) * daysBetween(prev, d)) / f.basis);
          rows.push(flow(`int${k}`, d, `Interest ${k + 1} of ${dates.length} (gross)`, back, v.currency, g, plc ? v.bankReceives : v.bankPays));
          prev = d;
        });
      } else rows.push(flow('int', end, 'Interest (gross)', rollAll ? `${back}: rolled, no cash` : back, v.currency, f.gross, rollAll ? '' : plc ? v.bankReceives : v.bankPays));
      if (f.wht) rows.push(flow('wht', end, plc ? 'WHT deducted by counterparty' : 'WHT deducted by the bank', plc ? 'Tax credit' : 'Tax payable', v.currency, f.wht, ''));
    }
    rows.push(flow('end', end, 'Principal', roll ? `${back}: rolled, no cash` : back, v.currency, f.principal, roll ? '' : plc ? v.bankReceives : v.bankPays));
    return rows;
  }
  if (fam === 'repo') {
    if (f.cash == null) return [];
    const rev = f.reverse;
    const end = f.maturityDate || 'On notice';
    const roll = /^Roll/.test(v.maturityInstruction ?? '');
    const rows = [flow('cash', v.startDate, 'Cash', rev ? 'Bank pays' : 'Bank receives', v.currency, f.cash, rev ? v.cptyCashSsi : v.ourCashSsi)];
    (v.collateral ?? []).forEach((r, k) => rows.push(flow(`sec${k}`, v.startDate, `Securities: ${r.security}`, rev ? 'Bank receives' : 'Bank delivers', v.currency, num(r.nominal), v.ourSecAccount, { nominal: true })));
    // coupons on the collateral inside the term: the holder passes a manufactured coupon back (classic repo)
    if (v.kind === 'Classic') {
      (v.collateral ?? []).forEach((r, k) => {
        const s = findSecurity(r.security);
        if (!s?.couponDates) return;
        const hits = [];
        const lastDay = f.maturityDate || addDays(v.startDate, 90);
        for (let y = Number(v.startDate.slice(0, 4)); y <= Number(lastDay.slice(0, 4)); y += 1) s.couponDates.forEach((md) => hits.push(`${y}-${md}`));
        hits.filter((d) => d > v.startDate && d <= lastDay).forEach((d, j) => {
          const c = round(((num(r.nominal) ?? 0) * s.coupon) / 100 / 2);
          rows.push(flow(`cpn${k}${j}`, d, `Coupon on ${r.security}`, rev ? 'Bank receives' : 'Bank pays', v.currency, c, v.ourSecAccount));
          rows.push(flow(`mcp${k}${j}`, d, 'Manufactured coupon', rev ? 'Bank pays' : 'Bank receives', v.currency, c, rev ? v.cptyCashSsi : v.ourCashSsi));
        });
      });
    }
    rows.push(flow('rep', end, 'Cash: repurchase', roll ? 'Rolled, no cash' : rev ? 'Bank receives' : 'Bank pays', v.currency, f.repurchase ?? f.cash, rev ? v.ourCashSsi : v.cptyCashSsi, f.open ? { note: '+ interest to end' } : {}));
    (v.collateral ?? []).forEach((r, k) => rows.push(flow(`ret${k}`, end, `Securities: ${r.security}`, roll ? 'Kept for new deal' : rev ? 'Bank delivers' : 'Bank receives', v.currency, num(r.nominal), v.ourSecAccount, { nominal: true })));
    return rows;
  }
  if (fam === 'fx') {
    if (f.baseAmount == null) return [];
    if (f.swap) {
      return f.legs.flatMap((l, k) => [
        flow(`l${k}b`, l.date, l.leg, l.sells ? 'Bank pays' : 'Bank receives', f.base, l.base, l.sells ? v.bankPaysSsi : v.bankReceivesSsi),
        flow(`l${k}q`, l.date, l.leg, l.sells ? 'Bank receives' : 'Bank pays', f.quote, l.quote, l.sells ? v.bankReceivesSsi : v.bankPaysSsi),
      ]);
    }
    return [
      flow('b', f.valueDate, '-', f.sells ? 'Bank pays' : 'Bank receives', f.base, f.baseAmount, f.sells ? v.bankPaysSsi : v.bankReceivesSsi),
      flow('q', f.valueDate, '-', f.sells ? 'Bank receives' : 'Bank pays', f.quote, f.counterAmount, f.sells ? v.bankReceivesSsi : v.bankPaysSsi),
    ];
  }
  if (fam === 'debt') {
    const i = f.instrument;
    if (!i || f.settlement == null) return [];
    const ccy = i.currency;
    const wht = !f.sell && !/Federal Government/.test(i.issuer);
    if (f.sell) return [flow('sale', v.settlementDate, i.kind === 'bond' ? `Sale: principal ${fmt(f.principal)} + accrued ${fmt(f.accrued)}` : 'Sale: discounted nominal', 'Bank receives', ccy, f.settlement, v.cptySsi, { gross: f.settlement, wht: null, net: f.settlement })];
    if (i.kind === 'bill') {
      const whtAmt = round((f.discount ?? 0) * WHT_RATE);
      return [
        flow('buy', v.settlementDate, 'Purchase: discounted nominal', 'Bank pays', ccy, f.settlement, v.cptySsi, { gross: f.settlement, wht: null, net: f.settlement }),
        flow('mat', i.maturityDate, 'Maturity: face value', 'Bank receives', ccy, f.nominal, '', { gross: f.nominal, wht: whtAmt, net: round(f.nominal - whtAmt) }),
      ];
    }
    const dates = couponDates(i).filter((d) => d > v.settlementDate);
    const c = round((f.nominal * i.coupon) / 100 / i.frequency);
    const cw = wht ? round(c * WHT_RATE) : 0;
    return [
      flow('buy', v.settlementDate, `Purchase: principal ${fmt(f.principal)} + accrued ${fmt(f.accrued)}`, 'Bank pays', ccy, f.settlement, v.cptySsi, { gross: f.settlement, wht: null, net: f.settlement }),
      ...dates.map((d, k) => flow(`c${k}`, d, `Coupon ${k + 1} of ${dates.length}`, 'Bank receives', ccy, c, '', { gross: c, wht: wht ? cw : null, net: round(c - cw) })),
      flow('red', i.maturityDate, 'Redemption at par', 'Bank receives', ccy, f.nominal, '', { gross: f.nominal, wht: null, net: f.nominal }),
    ];
  }
  return [];
}
export const CASHFLOW_TEMPLATE = { mm: 'CFT_MM_TERM_01', repo: 'CFT_REPO_01', fx: 'CFT_FX_FWD_01', debt: 'CFT_DI_01' };
export const cashflowTemplate = (productId, v) => {
  const fam = familyOf(productId);
  if (fam === 'debt') return productId === 'bond' ? 'CFT_DI_BOND_01' : 'CFT_DI_TBILL_01';
  if (fam === 'fx') return v.dealType === 'FX swap' ? 'CFT_FX_SWAP_01' : v.dealType === 'Spot' ? 'CFT_FX_SPOT_01' : 'CFT_FX_FWD_01';
  if (fam === 'mm') return v.call ? 'CFT_MM_CALL_01' : 'CFT_MM_TERM_01';
  return CASHFLOW_TEMPLATE[fam];
};

/* ---------- charges and tax (from the Charges set-up; a fee can be waived on the deal, tax cannot) ---------- */

export function familyCharges(v, f, productId) {
  const fam = familyOf(productId);
  const setup = CHARGES_SETUP[fam] ?? [];
  const waived = v.waived ?? {};
  const customer = isCustomer(v.counterparty);
  return setup
    .filter((c) => (fam !== 'mm' || c.kind !== 'wht' || !v.whtExempt) && (!c.bondBuy || (productId === 'bond' && !f.sell && !/Federal Government/.test(f.instrument?.issuer ?? ''))) && (!c.billBuy || (productId !== 'bond' && !f.sell)))
    .map((c) => {
      let amount = null;
      let ccy = fam === 'fx' ? f.quote : f.ccy ?? v.currency;
      if (c.kind === 'wht') amount = f.wht;
      else if (c.kind === 'flat') amount = fam === 'debt' && f.ccy === 'NGN' && c.ngnAmount ? c.ngnAmount : c.amount;
      else if (c.kind === 'pct') {
        const base = c.of === 'cash' ? f.cash : c.of === 'deal' ? f.baseAmount : f.settlement;
        amount = base == null ? null : round(base * c.rate);
      } else if (c.kind === 'whtDiscount') amount = f.discount == null ? null : round(f.discount * WHT_RATE);
      if (c.ccy === 'base') ccy = f.base;
      else if (c.ccy) ccy = c.ccy;
      const tax = c.type === 'Tax';
      const dflt = !tax && Boolean(c.waivedByDefault?.({ ...v, customer }));
      const isWaived = !tax && (c.code in waived ? waived[c.code] : dflt);
      return { ...c, amount, ccy, tax, waived: isWaived, atCoupon: c.kind === 'whtCoupon' };
    });
}
export function chargesPayable(rows) {
  const by = {};
  rows.filter((r) => !r.tax && r.amount != null).forEach((r) => (by[r.ccy] = (by[r.ccy] ?? 0) + (r.waived ? 0 : r.amount)));
  const fees = Object.entries(by).map(([c, n]) => `${c} ${fmt(n)}`).join('; ') || 'None';
  const tax = rows.some((r) => r.tax) ? (rows.some((r) => r.atCoupon) ? ' (WHT at each coupon)' : ' (WHT at maturity)') : '';
  const anyWaived = rows.some((r) => r.waived);
  return `${fees}${tax}${anyWaived && !tax ? ' (fee waived)' : ''}`;
}

/* ---------- messages (the product's message set-up for this deal) ---------- */

// id, event, message, channel, recipient, generated, config (on in the set-up)
export function familyMessages(v, f, productId) {
  const fam = familyOf(productId);
  const cust = isCustomer(v.counterparty);
  const bic = cptyBic(v.counterparty);
  const mail = cptyEmail(v.counterparty);
  const ccy = f.ccy ?? v.currency;
  const out = [];
  const m = (id, event, message, channel, recipient, generated, config, kind) => out.push({ id, event, message, channel, recipient, generated, config, kind });
  if (fam === 'mm') {
    const plc = v.direction === 'Placement';
    if (cust) m('confirm', 'Deal create', 'Deal confirmation (PDF)', 'E-mail', mail, 'On approval', true, 'email-confirm');
    else m('confirm', 'Deal create', 'MT320 confirmation (NEWT)', 'SWIFT', bic, 'On approval', true, 'mt320');
    const pay = cust ? 'pacs.008' : 'pacs.009';
    if (plc) m('start', 'Start settlement', `${pay}: principal ${ccy} ${fmt(f.principal ?? 0)}`, 'SWIFT', bic, 'Start date', true, 'pacs');
    else if (!v.call) m('mature', 'Maturity', `${pay}: principal and interest ${ccy} ${fmt(f.maturityAmount ?? 0)}`, 'SWIFT', bic, 'Maturity date', true, 'pacs');
    if (!v.call) m('advice', 'Maturity', 'Maturity advice', 'E-mail', mail, 'Maturity - 2 days', cust, 'email-maturity');
    m('amend', 'Lifecycle event', cust ? 'Amended confirmation' : 'MT320 amendment (AMND)', cust ? 'E-mail' : 'SWIFT', cust ? mail : bic, 'On each event', true, cust ? 'email-confirm' : 'mt320');
  } else if (fam === 'repo') {
    const rev = f.reverse;
    const sec = (v.collateral ?? [])[0]?.security ?? 'collateral';
    m('confirm', 'Deal create', 'MT320 with collateral (NEWT)', 'SWIFT', bic, 'On approval', true, 'mt320');
    m('advice', 'Deal create', 'Deal advice', 'E-mail', mail, 'On approval', true, 'email-confirm');
    m('cash', 'Start DVP', `pacs.009: cash ${ccy} ${fmt(f.cash ?? 0)}`, 'SWIFT', rev ? bic : 'CBN RTGS', 'Start date', rev, 'pacs');
    m('sec-start', 'Start DVP', `sese.023: ${rev ? 'receive' : 'deliver'} ${sec}`, 'SWIFT', `CSD_01 via ${v.custodian || 'CUST_NGN_01'}`, 'Start date', true, 'sese');
    if (familyCashflows(v, f, productId).some((r) => r.label === 'Manufactured coupon')) m('coupon', 'Coupon', 'pacs.009: manufactured coupon', 'SWIFT', bic, 'Coupon date', true, 'pacs');
    m('sec-end', 'Maturity DVP', `sese.023: ${rev ? 'deliver' : 'receive'} ${sec}`, 'SWIFT', `CSD_01 via ${v.custodian || 'CUST_NGN_01'}`, f.open ? 'On notice' : 'Maturity', true, 'sese');
    m('amend', 'Lifecycle event', 'MT320 amendment (AMND)', 'SWIFT', bic, 'On each event', true, 'mt320');
  } else if (fam === 'fx') {
    const payCcy = f.sells ? f.base : f.quote;
    const payAmt = f.sells ? f.baseAmount : f.counterAmount;
    if (cust) m('confirm', 'Deal create', 'Deal confirmation (PDF)', 'E-mail', mail, 'On approval', true, 'email-confirm');
    else m('confirm', 'Deal create', 'MT300 confirmation (NEWT)', 'SWIFT', bic, 'On approval', true, 'mt300');
    m('pay', 'Value date', `${cust ? 'pacs.008 / MT103' : 'pacs.009 / MT202'}: pay ${payCcy} ${fmt(payAmt ?? 0)}`, 'SWIFT', cust ? `Customer ${payCcy} bank` : bic, 'Value date', true, 'pacs');
    if (f.swap) m('pay-far', 'Far value date', `${cust ? 'pacs.008 / MT103' : 'pacs.009 / MT202'}: far leg payment`, 'SWIFT', bic, 'Far value date', true, 'pacs');
    if (cust) m('debit', 'Value date', `Debit advice ${f.quote} ${fmt(f.counterAmount ?? 0)}`, 'E-mail', mail, 'Value date', true, 'email-advice');
    m('amend', 'Lifecycle event', cust ? 'Amended confirmation' : 'MT300 amendment (AMND)', cust ? 'E-mail' : 'SWIFT', cust ? mail : bic, 'On each event', true, cust ? 'email-confirm' : 'mt300');
  } else if (fam === 'debt') {
    const cust = CUSTODIAN_INFO[v.custodian] ?? CUSTODIAN_INFO.CUST_LOCAL_01;
    const sell = v.direction === 'Sell';
    const issuerBuy = !sell && productId !== 'bond';
    m('sese', 'Deal create', `sese.023: ${sell ? 'deliver' : 'receive'} against payment`, 'SWIFT', `${cust.csd} / ${v.custodian}`, 'After CIO Approve', true, 'sese');
    if (issuerBuy) m('confirm', 'Deal create', 'Purchase confirmation', 'E-mail', mail, 'After CIO Approve', true, 'email-confirm');
    else m('confirm', 'Deal create', 'MT518 trade confirmation', 'SWIFT', bic, 'After CIO Approve', true, 'mt518');
    m('ticket', 'Deal create', 'Deal ticket to custodian', 'E-mail', cust.email, 'After CIO Approve', issuerBuy, 'email-ticket');
    if (!sell) m('amend', 'Lifecycle event', 'sese.023 cancellation / amendment', 'SWIFT', `${cust.csd} / ${v.custodian}`, 'On each event', true, 'sese');
  }
  const send = v.msgSend ?? {};
  const reason = v.msgReason ?? {};
  return out.map((r) => {
    const on = r.id in send ? send[r.id] : r.config;
    return { ...r, send: on, changed: on !== r.config, reason: reason[r.id] ?? '' };
  });
}
export const msgCode = (productId) => ({ mm: 'MMD-031', repo: 'RPD-031', fx: 'FXD-031', debt: 'DID-031' })[familyOf(productId)];

/* ---------- a message as it will be sent (View Message) ---------- */

const MESSAGE_NAMES = {
  mt320: 'MT320 Fixed Loan / Deposit Confirmation',
  mt300: 'MT300 Foreign Exchange Confirmation',
  mt518: 'MT518 Market-Side Securities Trade Confirmation',
  sese: 'sese.023 Securities Settlement Transaction Instruction',
  pacs: 'pacs.009 Financial Institution Credit Transfer',
};
export function messageView(msg, v, f, productId, ref) {
  const fam = familyOf(productId);
  const cpty = cptyCode(v.counterparty);
  const name = findEntity(v.counterparty)?.fullName ?? cpty;
  const ccy = f.ccy ?? v.currency;
  const reference = `${ref}/${msg.event === 'Lifecycle event' ? 'AMD-0001' : msg.kind === 'pacs' || msg.kind === 'sese' ? 'STL-01' : 'CRE-0001'}`;
  const status = msg.send ? 'Will generate' : 'Switched off on deal';
  if (msg.channel === 'E-mail') {
    const from = fam === 'fx' ? 'fx.sales@meristem-bank.example' : fam === 'debt' ? 'treasury.ops@meristem-bank.example' : 'mm.desk@meristem-bank.example';
    const cc = fam === 'debt' ? 'dealer01@meristem-bank.example' : 'treasury.ops@meristem-bank.example';
    const base = { layout: 'email', from, to: msg.recipient, cc, sendOn: msg.generated, status };
    if (msg.kind === 'email-maturity') {
      const end = f.maturityDate;
      return { ...base, title: 'Maturity Advice', subject: `Maturity advice: ${ref} matures ${day(end)}`, attachment: `${ref}_maturity_advice.pdf`, greeting: `Dear ${name} Money Market Operations,`, intro: `Our placement with you matures on ${day(end)}. Please pay the maturity amount to our account below.`, rows: [['Deal reference', ref], ['Principal', `${ccy} ${fmt(f.principal)}`], [`Interest at ${fmt(f.rate, 2)}% (${f.days} days)`, `${ccy} ${fmt(f.gross)}`], ['WHT deducted by you', `${ccy} ${fmt(f.wht)}`], ['Amount due', `${ccy} ${fmt(f.maturityAmount)}`], ['Pay to', v.bankReceives]], sign: 'Money Market Desk, Meristem Securities' };
    }
    if (msg.kind === 'email-ticket') {
      const i = f.instrument;
      const c = CUSTODIAN_INFO[v.custodian] ?? {};
      return { ...base, title: 'Deal Ticket to Custodian', subject: `Deal ticket ${ref}: ${v.direction === 'Sell' ? 'deliver' : 'receive'} ${i?.isin} on ${day(v.settlementDate)}`, attachment: `${ref}_deal_ticket.pdf`, greeting: `Dear ${v.custodian} Operations,`, intro: `Please expect the following ${v.direction === 'Sell' ? 'delivery' : 'receipt'} against payment for our account ${c.account}.`, rows: [['Deal reference', ref], ['Security', instrumentLabel(i)], ['Nominal', `${ccy} ${fmt(f.nominal)}`], ['Settlement amount', `${ccy} ${fmt(f.settlement)} (${v.direction === 'Sell' ? 'we receive' : 'we pay'})`], ['Settlement date', day(v.settlementDate)], [v.direction === 'Sell' ? 'Receiving party' : 'Delivering party', `${cpty} (${cptyBic(v.counterparty)})`]], outro: 'The sese.023 instruction follows by SWIFT.', sign: 'Treasury Operations, Meristem Securities' };
    }
    if (msg.kind === 'email-advice') return { ...base, title: 'Debit Advice', subject: `Debit advice: ${ref}`, attachment: `${ref}_debit_advice.pdf`, greeting: `Dear ${name} Treasury,`, intro: `We will debit your account on ${day(f.valueDate)} for the deal below.`, rows: [['Deal reference', ref], ['Amount', `${f.quote} ${fmt(f.counterAmount)}`], ['Account', v.customerAccount]], sign: 'FX Sales, Meristem Securities' };
    // confirmations
    if (fam === 'fx')
      return { ...base, title: 'Deal Confirmation', subject: `FX deal confirmation: ${ref}`, attachment: `${ref}_confirmation.pdf (sign and return on the portal)`, greeting: `Dear ${name} Treasury,`, intro: `We confirm the following ${String(v.dealType).toLowerCase()} contract agreed with you on ${day(v.tradeDate)} at ${v.tradeTime}.`, rows: [['Deal reference', ref], ['Type', `${v.dealType}, ${v.pair}`], ['You buy', `${f.sells ? f.base : f.quote} ${fmt(f.sells ? f.baseAmount : f.counterAmount)}`], ['You sell', `${f.sells ? f.quote : f.base} ${fmt(f.sells ? f.counterAmount : f.baseAmount)}`], ['Rate', fmt(f.customerRate, f.dp)], ['Value date', day(f.valueDate)], ...(v.customerAccount ? [['We debit', v.customerAccount]] : [])], outro: 'Please sign and return the attached confirmation through the portal within one business day.', sign: 'FX Sales, Meristem Securities' };
    if (fam === 'debt')
      return { ...base, title: 'Purchase Confirmation', subject: `Purchase confirmation: ${ref}`, attachment: `${ref}_confirmation.pdf`, greeting: `Dear ${name},`, intro: 'We confirm our purchase below.', rows: [['Deal reference', ref], ['Security', instrumentLabel(f.instrument)], ['Face value', `${ccy} ${fmt(f.nominal)}`], ['Settlement amount', `${ccy} ${fmt(f.settlement)}`], ['Settlement date', day(v.settlementDate)]], sign: 'Treasury Operations, Meristem Securities' };
    return { ...base, title: msg.message, subject: `${msg.message}: ${ref}`, attachment: `${ref}_confirmation.pdf`, greeting: `Dear ${name},`, intro: `We confirm the ${fam === 'repo' ? 'repo' : 'money market deal'} below.`, rows: [['Deal reference', ref], [fam === 'repo' ? 'Cash amount' : 'Principal', `${ccy} ${fmt(f.amount)}`], ['Rate', `${fmt(num(v.rate), 4)}%`], ['Start date', day(v.startDate)], ['Maturity date', f.maturityDate ? day(f.maturityDate) : 'On notice']], sign: 'Money Market Desk, Meristem Securities' };
  }

  // SWIFT / ISO 20022
  const header = [
    ['Message Type', MESSAGE_NAMES[msg.kind] ?? msg.message],
    ['Reference', reference],
    ['Send To', msg.kind === 'sese' ? msg.recipient : `${cpty} (${cptyBic(v.counterparty)})`],
    [msg.kind === 'sese' ? 'Via Custodian' : 'Channel', msg.kind === 'sese' ? (v.custodian || 'CUST_NGN_01') : 'SWIFT'],
    ['Generated', msg.generated],
    [msg.kind === 'sese' ? 'Release Point' : 'Status', msg.kind === 'sese' ? `${msg.generated} ${day(v.startDate || v.settlementDate)}` : status],
  ];
  let keys = [];
  let text = '';
  if (msg.kind === 'mt320') {
    const lender = fam === 'repo' ? f.reverse : v.direction === 'Placement';
    keys = [['Function', msg.event === 'Lifecycle event' ? 'AMND (amendment)' : 'NEWT (new deal)'], ['Bank Role', lender ? 'Lender (placement)' : 'Borrower (taking)'], ['Trade / Value Date', `${day(v.tradeDate)} / ${day(v.startDate)}`], ['Maturity Date', f.maturityDate ? day(f.maturityDate) : 'On notice'], ['Principal', `${ccy} ${fmt(f.amount)}`], ['Interest', `${ccy} ${fmt(fam === 'repo' ? f.interest : f.gross)}`], ['Rate / Day Count', `${fmt(num(v.rate), 2)}% / ACT/365`], ...(fam === 'repo' ? [['Collateral', (v.collateral ?? []).map((r) => `${r.security} ${fmt(num(r.nominal), 0)}`).join(', ')]] : []), ['Sender / Receiver', `${OUR_BIC} / ${cptyBic(v.counterparty)}`]];
    text = [`{1:F01${OUR_BIC}0000000000}`, `{2:I320${cptyBic(v.counterparty)}N}`, '{4:', ':15A:', `:20:${ref.replace(/[^A-Z0-9]/g, '')}`, `:22A:${msg.event === 'Lifecycle event' ? 'AMND' : 'NEWT'}`, ':94A:BILA', ':22B:CONF', `:22C:${cptyBic(v.counterparty).slice(0, 4)}${fmt(num(v.rate), 2).replace('.', '')}${OUR_BIC.slice(0, 4)}`, `:82A:${OUR_BIC}`, `:87A:${cptyBic(v.counterparty)}`, ':15B:', `:17R:${lender ? 'L' : 'B'}`, `:30T:${ymd(v.tradeDate)}`, `:30V:${ymd(v.startDate)}`, `:30P:${ymd(f.maturityDate) || 'NOTICE'}`, `:32B:${ccy}${fmt(f.amount).replace(/,/g, '').replace('.', ',')}`, `:30X:${ymd(f.maturityDate) || 'NOTICE'}`, `:34E:${ccy}${fmt(fam === 'repo' ? f.interest : f.gross).replace(/,/g, '').replace('.', ',')}`, `:37G:${fmt(num(v.rate), 2).replace('.', ',')}`, ':14D:ACT/365', ':15C:', `:57A:${cptyBic(v.counterparty)}`, ':15D:', `:57A:${OUR_BIC}`, '-}'].join('\n');
  } else if (msg.kind === 'mt300') {
    keys = [['Function', msg.event === 'Lifecycle event' ? 'AMND (amendment)' : 'NEWT (new deal)'], ['Trade / Value Date', `${day(v.tradeDate)} / ${day(f.valueDate)}`], ['We buy', `${f.sells ? f.quote : f.base} ${fmt(f.sells ? f.counterAmount : f.baseAmount)}`], ['We sell', `${f.sells ? f.base : f.quote} ${fmt(f.sells ? f.baseAmount : f.counterAmount)}`], ['Rate', fmt(f.customerRate, f.dp)], ['Sender / Receiver', `${OUR_BIC} / ${cptyBic(v.counterparty)}`]];
    text = [`{1:F01${OUR_BIC}0000000000}`, `{2:I300${cptyBic(v.counterparty)}N}`, '{4:', ':15A:', `:20:${ref.replace(/[^A-Z0-9]/g, '')}`, `:22A:${msg.event === 'Lifecycle event' ? 'AMND' : 'NEWT'}`, ':94A:BILA', `:82A:${OUR_BIC}`, `:87A:${cptyBic(v.counterparty)}`, ':15B:', `:30T:${ymd(v.tradeDate)}`, `:30V:${ymd(f.valueDate)}`, `:36:${fmt(f.customerRate, f.dp).replace(/,/g, '').replace('.', ',')}`, `:32B:${f.sells ? f.quote : f.base}${fmt(f.sells ? f.counterAmount : f.baseAmount).replace(/,/g, '').replace('.', ',')}`, `:33B:${f.sells ? f.base : f.quote}${fmt(f.sells ? f.baseAmount : f.counterAmount).replace(/,/g, '').replace('.', ',')}`, `:57A:${OUR_BIC}`, '-}'].join('\n');
  } else if (msg.kind === 'mt518') {
    const i = f.instrument;
    keys = [['Function', 'NEWM (new)'], ['Trade Date', day(v.tradeDate)], ['Settlement Date', day(v.settlementDate)], ['Security', instrumentLabel(i)], ['Quantity (face)', `${ccy} ${fmt(f.nominal)}`], ['Deal Price', i?.kind === 'bond' ? fmt(f.clean, 6) : `${fmt(num(v.quote), 6)}% discount`], ['Settlement Amount', `${ccy} ${fmt(f.settlement)}`], ['Buy / Sell', v.direction]];
    text = [`{1:F01${OUR_BIC}0000000000}`, `{2:I518${cptyBic(v.counterparty)}N}`, '{4:', ':16R:GENL', `:20C::SEME//${ref.replace(/[^A-Z0-9]/g, '')}`, ':23G:NEWM', `:22F::TRTR//TRAD`, ':16R:CONFPRTY', `:95P::BUYR//${v.direction === 'Buy' ? OUR_BIC : cptyBic(v.counterparty)}`, ':16S:CONFPRTY', ':16S:GENL', ':16R:CONFDET', `:98A::TRAD//${ymd(v.tradeDate)}`, `:98A::SETT//${ymd(v.settlementDate)}`, `:90A::DEAL//PRCT/${fmt(f.price, 6).replace('.', ',')}`, `:22H::BUSE//${v.direction === 'Buy' ? 'BUYI' : 'SELL'}`, `:36B::CONF//FAMT/${fmt(f.nominal).replace(/,/g, '').replace('.', ',')}`, `:35B:ISIN ${i?.isin}`, `:19A::SETT//${ccy}${fmt(f.settlement).replace(/,/g, '').replace('.', ',')}`, ':16S:CONFDET', '-}'].join('\n');
  } else if (msg.kind === 'sese') {
    const debt = fam === 'debt';
    const receive = /receive/.test(msg.message);
    const sec = debt ? f.instrument?.isin : (v.collateral ?? [])[0]?.security;
    const qty = debt ? f.nominal : num((v.collateral ?? [])[0]?.nominal);
    const amount = debt ? f.settlement : f.cash;
    const date = debt ? v.settlementDate : /Maturity/.test(msg.event) ? f.maturityDate : v.startDate;
    const acct = debt ? (CUSTODIAN_INFO[v.custodian]?.account ?? '') : v.ourSecAccount;
    keys = [['Instruction Type', receive ? 'RECE (receive)' : 'DELI (deliver)'], ['Payment', 'APMT (against payment)'], ['Financial Instrument', debt ? `ISIN ${sec}` : sec], ['Quantity (face)', `${ccy} ${fmt(qty, debt ? 2 : 0)}`], ['Settlement Amount', `${ccy} ${fmt(amount)} (${receive ? 'we pay' : 'we receive'})`], ['Trade / Settlement Date', `${day(v.tradeDate)} / ${day(date)}`], ['Safekeeping Account', acct], [receive ? 'Delivering Party' : 'Receiving Party', `${cpty} (${cptyBic(v.counterparty)})`], ['Sender / Receiver', `${OUR_BIC} / ${(CUSTODIAN_INFO[v.custodian]?.bic) ?? 'CSDNGLAXXXX'}`]];
    text = ['<Document xmlns="urn:iso:std:iso:20022:tech:xsd:sese.023.001.09">', '  <SctiesSttlmTxInstr>', `    <TxId>${reference}</TxId>`, '    <SttlmTpAndAddtlParams>', `      <SctiesMvmntTp>${receive ? 'RECE' : 'DELI'}</SctiesMvmntTp><Pmt>APMT</Pmt>`, '    </SttlmTpAndAddtlParams>', '    <TradDtls>', `      <TradDt>${v.tradeDate}</TradDt>`, `      <SttlmDt>${date}</SttlmDt>`, '    </TradDtls>', `    <FinInstrmId><ISIN>${sec}</ISIN></FinInstrmId>`, '    <QtyAndAcctDtls>', `      <SttlmQty><FaceAmt>${(qty ?? 0).toFixed(2)}</FaceAmt></SttlmQty>`, `      <SfkpgAcct><Id>${acct}</Id></SfkpgAcct>`, '    </QtyAndAcctDtls>', `    <${receive ? 'Dlvrg' : 'Rcvg'}SttlmPties>`, `      <Pty1><AnyBIC>${cptyBic(v.counterparty)}</AnyBIC></Pty1>`, `    </${receive ? 'Dlvrg' : 'Rcvg'}SttlmPties>`, '    <AmtDtls>', `      <SttlmAmt Ccy="${ccy}">${(amount ?? 0).toFixed(2)}</SttlmAmt><CdtDbtInd>${receive ? 'DBIT' : 'CRDT'}</CdtDbtInd>`, '    </AmtDtls>', '  </SctiesSttlmTxInstr>', '</Document>'].join('\n');
  } else {
    // payment (pacs.009 / pacs.008)
    const fx = fam === 'fx';
    const amount = fx ? (f.sells ? f.baseAmount : f.counterAmount) : fam === 'repo' ? (/coupon/.test(msg.message) ? null : f.cash) : msg.event === 'Maturity' ? f.maturityAmount : f.principal;
    const pccy = fx ? (f.sells ? f.base : f.quote) : ccy;
    const cust = isCustomer(v.counterparty);
    header[0][1] = cust ? 'pacs.008 FI to FI Customer Credit Transfer' : MESSAGE_NAMES.pacs;
    keys = [['Instructed Amount', `${pccy} ${fmt(amount)}`], ['Settlement Date', day(fx ? f.valueDate : msg.event === 'Maturity' ? f.maturityDate : v.startDate)], ['Debtor Agent', OUR_BIC], ['Creditor', `${cpty} (${cptyBic(v.counterparty)})`], ['Credit Account', fx ? (f.sells ? v.bankPaysSsi : v.bankReceivesSsi) : fam === 'repo' ? v.cptyCashSsi : v.bankPays], ['Remittance', reference]];
    text = [`<Document xmlns="urn:iso:std:iso:20022:tech:xsd:${cust ? 'pacs.008.001.08' : 'pacs.009.001.08'}">`, `  <${cust ? 'FIToFICstmrCdtTrf' : 'FICdtTrf'}>`, `    <GrpHdr><MsgId>${reference}</MsgId><NbOfTxs>1</NbOfTxs></GrpHdr>`, '    <CdtTrfTxInf>', `      <PmtId><EndToEndId>${ref}</EndToEndId></PmtId>`, `      <IntrBkSttlmAmt Ccy="${pccy}">${(amount ?? 0).toFixed(2)}</IntrBkSttlmAmt>`, `      <IntrBkSttlmDt>${fx ? f.valueDate : v.startDate}</IntrBkSttlmDt>`, `      <DbtrAgt><FinInstnId><BICFI>${OUR_BIC}</BICFI></FinInstnId></DbtrAgt>`, `      <CdtrAgt><FinInstnId><BICFI>${cptyBic(v.counterparty)}</BICFI></FinInstnId></CdtrAgt>`, '    </CdtTrfTxInf>', `  </${cust ? 'FIToFICstmrCdtTrf' : 'FICdtTrf'}>`, '</Document>'].join('\n');
  }
  return { layout: 'swift', title: msg.message.split(':')[0].replace(/ \(.*\)$/, ''), header, keys, text };
}

/* ---------- FX warnings at Save (they don't block; a reason is needed and the approver sees it) ---------- */

export function fxWarnings(v, f, productId) {
  const out = [];
  if (f.deviation != null && Math.abs(f.deviation) > FX_TOLERANCE) out.push({ code: 'FXD-020', check: 'Rate deviation vs market', result: `${fmt(Math.abs(f.deviation), 2)}% above ${fmt(FX_TOLERANCE, 2)}% tolerance` });
  // the product's margin tier for the counterparty type, pair and amount
  // a product with no tier for the deal leaves the margin to the Rules Engine: no tier check here
  const tier = PRODUCT_LINK.tier?.(productId, v.counterparty, v.pair, f.baseAmount);
  const max = tier?.none ? Infinity : tier ? (num(tier.max) ?? num(tier.margin)) : FX_MARGIN_TIER_MAX;
  if (f.margin > max) out.push({ code: 'FXD-005', check: 'Margin within tier', result: `${fmt(f.margin, v.pair?.endsWith('NGN') ? 2 : 4)} above tier ${fmt(max, v.pair?.endsWith('NGN') ? 2 : 4)}` });
  if (f.nop != null && f.nop >= 90) out.push({ code: 'FXD-021', check: `${f.base} net open position`, result: `${fmt(f.nop, 0)}% of desk limit` });
  return out;
}

/* ---------- Price Check (debt) ---------- */

export function priceCheck(v, f) {
  const i = f.instrument;
  if (!i?.quote) return { found: false, instrument: i };
  const s = v.settlementDate;
  const q = i.quote;
  if (i.kind === 'bill') {
    const t = f.t;
    const mktPrice = round(100 * (1 - (q.mid / 100) * (t / 365)), 6);
    const mktYield = round(((100 - mktPrice) / mktPrice) * (365 / t) * 100, 4);
    const mktCash = round((f.nominal * mktPrice) / 100);
    const npv = f.sell ? round(f.settlement - mktCash) : round(mktCash - f.settlement);
    const mod = round((t / 365) / (1 + (mktYield / 100) * (t / 365)), 4);
    const rows = [
      ['Discount rate', `${fmt(f.discountRate, 4)}%`, `${fmt(q.mid, 4)}%`, `${f.discountRate - q.mid >= 0 ? '+' : ''}${fmt(f.discountRate - q.mid, 4)}%`],
      ['Price', fmt(f.price, 6), fmt(mktPrice, 6), `${f.price - mktPrice >= 0 ? '+' : ''}${fmt(f.price - mktPrice, 6)}`],
      ['Yield (true yield, Actual/365)', `${fmt(f.yld, 4)}%`, `${fmt(mktYield, 4)}%`, `${f.yld - mktYield >= 0 ? '+' : ''}${fmt(f.yld - mktYield, 4)}%`],
      [`Cash for ${i.currency} ${fmt(f.nominal)} face value`, fmt(f.settlement), fmt(mktCash), `${f.settlement - mktCash >= 0 ? '+' : ''}${fmt(f.settlement - mktCash)}`],
    ];
    return { found: true, instrument: i, quote: q, basis: 'Bid / Offer (rate)', bidAsk: `${fmt(q.bid, 2)}% / ${fmt(q.ask, 2)}%`, mid: `${fmt(q.mid, 2)}%`, rows, npv, marketValue: mktCash, modDuration: mod, dv01: round(mod * mktCash * 0.0001), within: Math.abs(f.price - mktPrice) <= DEBT_PRICE_TOLERANCE, diff: round(f.price - mktPrice, 6) };
  }
  const accruedPer100 = (f.accrued / f.nominal) * 100;
  const mktDirty = round(q.mid + accruedPer100, 6);
  const mktYield = round(bondYield(i, s, mktDirty) * 100, 4);
  const mktCash = round((f.nominal * mktDirty) / 100);
  const { mac } = bondPriceAt(i, s, mktYield / 100);
  const mod = round(mac / (1 + mktYield / 100 / i.frequency), 4);
  const npv = f.sell ? round(f.settlement - mktCash) : round(mktCash - f.settlement);
  const rows = [
    ['Clean price', fmt(f.clean, 6), fmt(q.mid, 6), `${f.clean - q.mid >= 0 ? '+' : ''}${fmt(f.clean - q.mid, 6)}`],
    ['Dirty price', fmt(f.dirty, 6), fmt(mktDirty, 6), `${f.dirty - mktDirty >= 0 ? '+' : ''}${fmt(f.dirty - mktDirty, 6)}`],
    [`Yield (${i.dayCount}, semi-annual)`, `${fmt(f.yld, 4)}%`, `${fmt(mktYield, 4)}%`, `${f.yld - mktYield >= 0 ? '+' : ''}${fmt(f.yld - mktYield, 4)}%`],
    [`Cash for ${i.currency} ${fmt(f.nominal)} nominal`, fmt(f.settlement), fmt(mktCash), `${f.settlement - mktCash >= 0 ? '+' : ''}${fmt(f.settlement - mktCash)}`],
  ];
  return { found: true, instrument: i, quote: q, basis: 'Bid / Ask (clean)', bidAsk: `${fmt(q.bid, 6)} / ${fmt(q.ask, 6)}`, mid: fmt(q.mid, 6), rows, npv, marketValue: mktCash, modDuration: mod, dv01: round(mod * mktCash * 0.0001), within: Math.abs(f.clean - q.mid) <= DEBT_PRICE_TOLERANCE, diff: round(f.clean - q.mid, 6) };
}

/* ---------- checks at Save ---------- */

// which tab an error sits on
export const errorTab = (key) => {
  if (/^(collateral|coll:)/.test(key)) return 'collateral';
  if (/^msg:/.test(key)) return 'messages';
  if (/^(farTenor|nearRate|swapPoints|farAmount|farDate)$/.test(key)) return 'swap';
  if (/^(maturityInstruction|settlementMethod|bankPays|bankReceives|confirmationMethod|custodian|ourCashSsi|cptyCashSsi|ourSecAccount|cptySecSsi|bankPaysSsi|bankReceivesSsi|purpose|regulatoryRef|customerAccount|dealingMethod|cptySsi)$/.test(key)) return 'settlement';
  if (/^doc:/.test(key)) return 'documents';
  return 'terms';
};

const allowedTypes = (fam, v) => {
  if (fam === 'mm') {
    if (/CBN/.test(v.productCode)) return ['0001'];
    if (/CORP|CALL_DEP|LND/.test(v.productCode)) return ['CORP', 'IND'];
    return ['BANK', '0001'];
  }
  if (fam === 'repo') return ['BANK', '0001'];
  return null;
};

export function familyValidate(v, productId) {
  const fam = familyOf(productId);
  const f = familyFigures(v, productId);
  const e = {};
  const need = (k, msg) => isBlank(v[k]) && (e[k] = msg);
  const C = { mm: 'MMD', repo: 'RPD', fx: 'FXD' }[fam] ?? 'DID';
  need('counterparty', 'Choose counterparty.');
  const types = allowedTypes(fam, v);
  if (!PRODUCT_LINK.rules && !e.counterparty && types && !types.includes(findEntity(v.counterparty)?.typeCode)) e.counterparty = `Counterparty type is not allowed for this product. (${C}-016)`;
  need('tradeDate', 'Enter trade date.');
  if (fam === 'mm' || fam === 'repo') {
    need('startDate', 'Enter start date.');
    if (!e.startDate && v.tradeDate && v.startDate < v.tradeDate) e.startDate = 'Start date can’t be before the trade date.';
    need('currency', 'Choose currency.');
    const amtKey = fam === 'mm' ? 'principal' : 'cashAmount';
    const amt = num(v[amtKey]);
    if (amt == null || amt <= 0) e[amtKey] = `Enter ${fam === 'mm' ? 'the principal' : 'the cash amount'}.`;
    else if (!PRODUCT_LINK.rules && (amt < 1_000_000 || amt > 50_000_000_000)) e[amtKey] = `${fam === 'mm' ? 'Amount' : 'Cash amount'} is outside the product's limits for this currency. (${C}-003)`;
    if (!v.call && v.term !== 'open' && !tenorDays(v.tenor)) e.tenor = `Tenor is outside the product's range. (${C}-002)`;
    const rate = num(v.rate);
    const band = (fam === 'mm' ? mmProduct(productId, v.subProduct) : repoProduct(v.subProduct))?.band ?? [0, 100];
    if (rate == null) e.rate = 'Enter the rate.';
    else if (!PRODUCT_LINK.rules && (rate < band[0] || rate > band[1])) e.rate = `Rate is outside the product's rate band. (${C}-${fam === 'mm' ? '005' : '021'})`;
    need('maturityInstruction', `Maturity instruction is required. (${C}-014)`);
    if (fam === 'mm') {
      need('interestPayment', 'Choose interest payment.');
      need('bankPays', `No SSI found for this counterparty and currency. (MMD-007)`);
      need('bankReceives', `No SSI found for this counterparty and currency. (MMD-007)`);
    } else {
      if (!masterAgreement(v.counterparty) && !e.counterparty) e.counterparty = 'No master agreement on file for this counterparty. (RPD-018)';
      ['ourCashSsi', 'cptyCashSsi', 'ourSecAccount', 'cptySecSsi'].forEach((k) => need(k, 'No cash SSI or securities account found. (RPD-007)'));
      need('custodian', 'Choose custodian.');
    }
    const secured = fam === 'repo' || v.secured;
    if (secured) {
      const rows = collateralRows(v);
      rows.forEach((r, k) => {
        if (!r.security) e[`coll:${k}`] = 'Choose a security.';
        else if (!r.eligible) e[`coll:${k}`] = `Security is not eligible on the product's eligibility and haircut schedule. (${fam === 'mm' ? 'MMD-020' : 'RPD-004'})`;
        else if (r.overFree) e[`coll:${k}`] = `Nominal is more than the unencumbered holding. (${fam === 'mm' ? 'MMD-021' : 'RPD-022'})`;
      });
      if (!f.coverage?.covered) e.collateral = fam === 'mm' ? 'Pledged collateral after haircut is below the cover required. (MMD-019)' : 'Collateral value after haircut is below the cash amount. (RPD-005)';
    }
  }
  if (fam === 'fx') {
    need('pair', 'Choose currency pair.');
    need('bankDirection', 'Choose bank direction.');
    const amt = num(v.dealAmount);
    if (amt == null || amt <= 0) e.dealAmount = 'Enter the deal amount.';
    else if (!PRODUCT_LINK.rules && (f.baseAmount ?? 0) > 50_000_000) e.dealAmount = "Amount is outside the product's limits. (FXD-003)";
    if (v.dealType === 'Spot' && v.tenor !== 'SPOT') e.tenor = 'Tenor is not allowed on this product. (FXD-002)';
    if (v.dealType === 'Outright forward' && v.tenor === 'SPOT') e.tenor = 'Tenor is not allowed on this product. (FXD-002)';
    if (v.tenor === 'Broken' && (!v.valueDate || v.valueDate <= f.spotDate)) e.valueDate = 'Enter a value date after the spot date.';
    if (num(v.spotRate) == null) e.spotRate = 'Enter the spot rate.';
    if (num(v.margin) == null) e.margin = 'Enter the margin.';
    need('bankPaysSsi', 'No SSI found for this counterparty and currency. (FXD-007)');
    need('bankReceivesSsi', 'No SSI found for this counterparty and currency. (FXD-007)');
    if (isCustomer(v.counterparty)) ['purpose', 'regulatoryRef', 'customerAccount'].forEach((k) => need(k, 'Customer compliance details are required for this deal. (FXD-022)'));
    if (v.dealType === 'FX swap') {
      need('farTenor', 'Choose far tenor.');
      if (num(v.nearRate) == null) e.nearRate = 'Enter the near rate.';
      if (num(v.swapPoints) == null) e.swapPoints = 'Enter the swap points.';
    }
  }
  if (fam === 'debt') {
    const i = f.instrument;
    need('instrument', 'Choose instrument.');
    need('direction', 'Choose direction.');
    need('tradingBook', 'Choose trading book.');
    need('settlementDate', 'Enter settlement date.');
    if (!e.settlementDate && v.tradeDate && v.settlementDate < v.tradeDate) e.settlementDate = 'Settlement date can’t be before the trade date.';
    else if (!e.settlementDate && i && v.settlementDate >= i.maturityDate) e.settlementDate = `Settles on or after maturity (${day(i.maturityDate)}).`;
    const n = num(v.nominal);
    if (n == null || n <= 0) e.nominal = i?.kind === 'bill' ? 'Enter tentative face value.' : 'Enter nominal.';
    else if (i && n % i.denomination) e.nominal = `Enter a multiple of the denomination (${fmt(i.denomination)}).`;
    else if (f.sell && n > (f.held ?? 0)) e.nominal = 'Nominal is more than the holding.';
    if (num(v.quote) == null) e.quote = 'Enter the quote.';
    need('dealingMethod', 'Choose dealing method.');
    need('custodian', 'Choose custodian.');
    need('cptySsi', 'Choose counterparty SSI.');
  }
  // the product's own rules
  Object.entries(PRODUCT_LINK.rules?.(productId, v, f) ?? {}).forEach(([k, msg]) => (e[k] ??= msg));
  // a message switched from its set-up needs a reason
  familyMessages(v, f, productId).forEach((m) => m.changed && !String(m.reason).trim() && (e[`msg:${m.id}`] = `A reason is required to change this message from its set-up. (${msgCode(productId)})`));
  return e;
}

/* ---------- amend: the product's amendable fields ---------- */

export const AMENDABLE = {
  mm: ['maturityInstruction', 'bankPays', 'bankReceives', 'settlementMethod', 'confirmationMethod', 'dealNotes'],
  repo: ['maturityInstruction', 'ourCashSsi', 'cptyCashSsi', 'ourSecAccount', 'cptySecSsi', 'confirmationMethod', 'dealNotes'],
  fx: ['bankPaysSsi', 'bankReceivesSsi', 'settlementMethod', 'confirmationMethod', 'purpose', 'regulatoryRef', 'customerAccount', 'dealNotes'],
  debt: ['dealingMethod', 'custodian', 'cptySsi', 'confirmationMethod', 'dealNotes'],
};

/* ---------- sample values: a new deal opens filled in (house rule) ---------- */

export function familySample(productId, subId) {
  const fam = familyOf(productId);
  const today = todayIso();
  const trade = rollDate(today);
  const common = { waived: {}, msgSend: {}, msgReason: {}, externalDocs: [], documents: {}, documentMeta: {}, amendReason: '', amendComment: '', overrideReason: '', subProduct: subId ?? '' };
  if (fam === 'mm') {
    const p = mmProduct(productId, subId);
    const cpty = entityIdOf(p.cpty);
    const usual = p.call ? 250_000_000 : p.secured ? (p.direction === 'Taking' ? 200_000_000 : 300_000_000) : p.direction === 'Taking' ? 200_000_000 : 500_000_000;
    const principal = p.max ? Math.min(usual, p.max) : usual;
    const collateral = !p.secured ? [] : p.direction === 'Placement' ? [{ security: 'SEC-TB-0627', nominal: fmt(principal * 1.07, 0) }] : [{ security: 'SEC-TB-0627', nominal: fmt(Math.round((principal * 1.075) / 1e6) * 1e6, 0) }];
    return {
      ...common,
      productCode: p.code, direction: p.direction, secured: Boolean(p.secured), call: Boolean(p.call), rateType: p.rateType, dayCount: p.dayCount, whtExempt: Boolean(p.whtExempt), subProduct: p.id,
      counterparty: cpty, tradeDate: trade, startDate: trade, currency: p.currency, principal: fmt(principal), tenor: p.call ? '' : p.tenor, investmentType: p.investmentType,
      rate: fmt(p.rate, 4), interestPayment: p.interestPayments[0], dealNotes: p.direction === 'Placement' ? 'Surplus naira from morning cash position; rate agreed on recorded line 3.' : 'Customer deposit agreed with relationship manager on recorded line 2.',
      maturityInstruction: 'Repay principal and interest', settlementMethod: 'Gross RTGS (from product)',
      bankPays: cptySsis(cpty, p.currency)[0] ?? '', bankReceives: ourSsis(p.currency)[0], confirmationMethod: isCustomer(cpty) ? 'E-mail' : 'MT320 (SWIFT)', collateral, lienRef: p.secured ? 'LIEN-CPC-88102' : '',
    };
  }
  if (fam === 'repo') {
    const p = repoProduct(subId);
    const cpty = entityIdOf(p.cpty);
    const cash = p.id === 'rr-classic-interbank' ? 1_000_000_000 : p.id === 'rr-bsb-interbank' ? 250_000_000 : p.id === 'cbn-slf' ? 200_000_000 : 500_000_000;
    const collateral =
      p.direction !== 'Repo'
        ? [{ security: 'SEC-GB-2031', nominal: fmt(p.id === 'rr-classic-interbank' ? 1_150_000_000 : Math.round((cash * 1.2) / 1e6) * 1e6, 0) }]
        : [{ security: p.id === 'cbn-slf' ? 'SEC-TB-0327' : 'SEC-TB-0627', nominal: fmt(Math.round((cash * 1.05) / 1e6) * 1e6, 0) }];
    return {
      ...common,
      productCode: p.code, kind: p.kind, term: p.term, direction: p.direction === 'Both' ? 'Reverse repo' : p.direction, dayCount: p.dayCount, subProduct: p.id,
      counterparty: cpty, tradeDate: trade, startDate: trade, currency: p.currency, cashAmount: fmt(cash), tenor: p.term === 'open' ? '' : p.tenor, investmentType: p.investmentType,
      rate: fmt(p.rate, 4), dealNotes: 'Surplus naira placed against government bond; terms agreed on recorded line 3.',
      maturityInstruction: 'Repurchase and return collateral', settlementMethod: 'DVP (from product)', custodian: 'CUST_NGN_01',
      ourCashSsi: ourSsis(p.currency)[1] ?? ourSsis(p.currency)[0], cptyCashSsi: cptySsis(cpty, p.currency)[0] ?? '', ourSecAccount: OUR_SECURITIES_ACCOUNTS[0], cptySecSsi: cptySecuritiesSsi(cpty), confirmationMethod: 'MT320 (SWIFT)', collateral,
    };
  }
  if (fam === 'fx') {
    const p = fxProduct(productId);
    const pair = findSubProduct(productId, subId)?.name ?? 'USD/NGN';
    const [base, quote] = pair.split('/');
    const mkt = fxMarket(pair);
    const cpty = entityIdOf(p.cpty);
    const cust = isCustomer(cpty);
    const months = { '1W': 0.25, '1M': 1, '3M': 3, '6M': 6 }[p.tenor] ?? 0;
    const dp = quote === 'NGN' ? 2 : 4;
    const spot = round(mkt.spot + (quote === 'NGN' ? 0.5 : 0.0002), dp);
    const swap = p.dealType === 'FX swap';
    const sells = !swap;
    const tier = PRODUCT_LINK.tier?.(productId, cpty, pair, swap ? 2_000_000 : 1_000_000);
    return {
      ...common,
      productCode: p.code, dealType: p.dealType, counterparty: cpty, tradeDate: trade, tradeTime: '10:42', channel: 'Voice', broker: 'None', pair,
      bankDirection: sells ? 'sells' : 'buys', dealAmount: fmt(swap ? 2_000_000 : 1_000_000), amountIn: 'Base', tenor: p.tenor, valueDate: '', externalRef: cust ? `${cptyCode(cpty)}-HEDGE-0412` : '',
      spotRate: fmt(spot, dp), forwardPoints: fmt(months * mkt.pointsPerMonth, dp), margin: fmt(tier ? (num(tier.margin) ?? 0) : cust ? (quote === 'NGN' ? 5 : 0.001) : 0, dp), dealNotes: cust ? 'Hedge for import payment due on the value date.' : 'Interbank swap to fund the USD position.',
      bankPaysSsi: ourSsis(sells ? base : quote)[0], bankReceivesSsi: ourSsis(sells ? quote : base)[0], settlementMethod: 'Gross', confirmationMethod: cust ? 'E-mail / portal (customer)' : 'MT300 (SWIFT)',
      purpose: cust ? 'Import: goods' : '', regulatoryRef: cust ? 'FORM-M/2026/004512' : '', customerAccount: cust ? `1002003004: ${cptyCode(cpty)} ${quote}` : '',
      farTenor: p.farTenor ?? '', farDate: '', nearRate: swap ? fmt(quote === 'NGN' ? 1500 : spot, dp) : '', swapPoints: swap ? fmt((p.farTenor === '3M' ? 3 : 1) * mkt.pointsPerMonth * 3, dp) : '', evenAmounts: true, farAmount: '',
    };
  }
  if (fam === 'debt') {
    const list = DEBT_INSTRUMENTS[productId] ?? [];
    const i = list.find((x) => x.id === subId) ?? list[0];
    const bond = i.kind === 'bond';
    const cpty = entityIdOf(productId === 'zcb' ? 'CBN' : bond ? 'ZENITH' : 'DANGOTE');
    const nominal = bond ? (i.currency === 'USD' ? 2_000_000 : 500_000_000) : productId === 'zcb' ? 5_000_000_000 : 1_000_000_000;
    const settle = bond ? addBusinessDays(trade, 2) : trade;
    return {
      ...common,
      productCode: DEBT_PRODUCT_CODE[productId], instrument: i.id, subProduct: i.id, direction: 'Buy', counterparty: cpty, legalEntity: 'MERISTEM', tradingBook: TRADING_BOOKS[0], tradeDate: trade, settlementDate: settle,
      billType: 'Upfront', nominal: fmt(nominal), quoteBy: bond ? 'price' : 'discount', quote: bond ? fmt(i.price, 6) : fmt(i.rate, 6), dealNotes: bond ? 'Purchase for the investment book; price agreed on recorded line 4.' : 'Primary auction allocation; allocation notice to follow.',
      dealingMethod: bond ? 'Phone' : 'Broker', custodian: i.custodian, cptySsi: `SSI-000${productId === 'zcb' ? 620 : 512}: ${cptyCode(cpty)} / ${i.csd}`, confirmationMethod: 'SWIFT',
    };
  }
  return common;
}

// seeds and batch deals carry only the list's columns: lay them over the sample values
export function withListFacts(productId, values, { counterparty, trade, settlement, currency, amount }) {
  const fam = familyOf(productId);
  const v = { ...values };
  if (counterparty) v.counterparty = counterparty;
  if (trade) v.tradeDate = trade;
  const a = amount == null ? null : fmt(amount);
  if (fam === 'mm') Object.assign(v, { startDate: settlement || v.startDate, currency: currency || v.currency, principal: a ?? v.principal, bankPays: cptySsis(v.counterparty, currency || v.currency)[0] ?? v.bankPays });
  if (fam === 'repo') Object.assign(v, { startDate: settlement || v.startDate, currency: currency || v.currency, cashAmount: a ?? v.cashAmount, cptyCashSsi: cptySsis(v.counterparty, currency || v.currency)[0] ?? v.cptyCashSsi, cptySecSsi: cptySecuritiesSsi(v.counterparty) || v.cptySecSsi });
  if (fam === 'fx') Object.assign(v, { dealAmount: a ?? v.dealAmount });
  if (fam === 'debt') Object.assign(v, { settlementDate: settlement || v.settlementDate, nominal: a ?? v.nominal });
  return v;
}

/* ---------- what the list and the view page show ---------- */

export function listFacts(values, productId) {
  const f = familyFigures(values, productId);
  const fam = f.fam;
  if (fam === 'mm' || fam === 'repo') return { start: f.amount ?? 0, currency: values.currency, settlement: values.startDate, maturity: f.maturityDate };
  if (fam === 'fx') return { start: f.baseAmount ?? 0, currency: f.base, settlement: f.valueDate };
  if (fam === 'debt') return { start: f.nominal ?? 0, currency: f.ccy, settlement: values.settlementDate, maturity: f.instrument?.maturityDate };
  return null;
}

// the key terms strip on tabs 2 onwards
export function keyTerms(values, productId, ref) {
  const f = familyFigures(values, productId);
  const cp = cptyCode(values.counterparty);
  const ccy = f.ccy ?? values.currency;
  if (f.fam === 'mm') return [ref, values.productCode, `${values.direction} with ${cp}`, `${ccy} ${fmt(f.principal)} at ${fmt(num(values.rate), 2)}%`, f.maturityDate ? `${day(values.startDate)} to ${day(f.maturityDate)}` : `From ${day(values.startDate)}, on call`, f.maturityAmount != null ? `Maturity amount ${fmt(f.maturityAmount)}` : ''];
  if (f.fam === 'repo') return [ref, values.productCode, `${values.direction} with ${cp}`, `Cash ${ccy} ${fmt(f.cash)} at ${fmt(num(values.rate), 2)}%`, f.maturityDate ? `${day(values.startDate)} to ${day(f.maturityDate)}` : `From ${day(values.startDate)}, open`, f.repurchase != null ? `Repurchase ${fmt(f.repurchase)}` : ''];
  if (f.fam === 'fx') return [ref, values.productCode, `${values.dealType} with ${cp}`, `${directionLabel(f.sells, f.base, f.quote)}, ${f.base} ${fmt(f.baseAmount)}`, `Rate ${fmt(f.customerRate, f.dp)}`, `Value ${day(f.valueDate)}`];
  if (f.fam === 'debt') return [ref, values.productCode, `${values.direction} ${instrumentLabel(f.instrument)}`, cp, `${f.instrument?.kind === 'bill' ? 'Face' : 'Nominal'} ${ccy} ${fmt(f.nominal)}${f.instrument?.kind === 'bill' ? ` at ${fmt(num(values.quote), 2)}%` : ` at ${fmt(f.clean, 2)}`}`, `Settles ${day(values.settlementDate)}`];
  return [];
}
export { day as dayText };
