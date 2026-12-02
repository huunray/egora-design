// Yield Curves and Pricing: the curve mathematics (EGORA-BRD-YCP-001 section 10.2, M-01 to M-11).
// Curve time basis: t = d / 365 (ACT/365F); zero rates continuously compounded: DF(t) = exp(-z t) (M-01).

/* ---------- dates: tenor from the curve date, moved off weekends by the business-day convention ---------- */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const asDate = (s) => new Date(`${s}T00:00:00`);
export const daysBetween = (a, b) => Math.round((asDate(b) - asDate(a)) / 864e5);
const weekend = (d) => [0, 6].includes(d.getDay());
export const TENORS = ['ON', '1W', '1M', '2M', '3M', '6M', '9M', '1Y', '2Y', '3Y', '5Y', '7Y', '10Y'];
export const tenorOrder = (t) => TENORS.indexOf(t);
export function pillarDate(curveDate, tenor, convention = 'Modified following') {
  const d = asDate(curveDate);
  const m = /^(\d+)([DWMY])$/.exec(tenor === 'ON' ? '1D' : tenor);
  if (!m) return curveDate;
  const n = Number(m[1]);
  if (m[2] === 'D') d.setDate(d.getDate() + n);
  if (m[2] === 'W') d.setDate(d.getDate() + 7 * n);
  if (m[2] === 'M' || m[2] === 'Y') {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + (m[2] === 'Y' ? 12 * n : n));
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
  }
  if (tenor === 'ON') return iso(d);
  const month = d.getMonth();
  const step = convention === 'Preceding' ? -1 : 1;
  const out = new Date(d);
  while (weekend(out)) out.setDate(out.getDate() + step);
  // modified following: never into the next month
  if (convention === 'Modified following' && out.getMonth() !== month) {
    out.setTime(d.getTime());
    while (weekend(out)) out.setDate(out.getDate() - 1);
  }
  return iso(out);
}
export const yearFraction = (days, dayCount) => (dayCount === 'ACT/360' ? days / 360 : days / 365);

/* ---------- M-01, M-02 ---------- */
export const zeroOf = (df, days) => -Math.log(df) / (days / 365);
export const dfOfZero = (z, days) => Math.exp(-z * (days / 365));
// a quoted rate to a discount factor by its compounding (M-02)
export function dfOfRate(r, days, { compounding = 'Simple', dayCount = 'ACT/365F' } = {}) {
  const tau = yearFraction(days, dayCount);
  const t = days / 365;
  switch (compounding) {
    case 'Annual':
      return (1 + r) ** -t;
    case 'Semi-annual':
      return (1 + r / 2) ** (-2 * t);
    case 'Continuous':
      return Math.exp(-r * t);
    case 'Discount':
      return 1 - r * tau;
    default:
      return 1 / (1 + r * tau);
  }
}

/* ---------- build: pillars → points (M-03 to M-07) ---------- */
/**
 * pillars: [{ tenor, type, days, prevDays, rate (decimal), dayCount, compounding }] in maturity order.
 * → points [{ tenor, days, input, df, zero, fwd }] and the largest reprice error (%).
 */
export function buildCurve(def, pillars, { spot, factor = 1 } = {}) {
  const points = [];
  let maxErr = 0;
  if (def.method === 'FX spot plus points') {
    pillars.forEach((p) => points.push({ tenor: p.tenor, days: p.days, input: p.rate, fwdRate: spot + p.rate / factor }));
    return { points, maxErr, fx: true };
  }
  const swaps = [];
  pillars.forEach((p) => {
    let df;
    if (def.method === 'From yields') df = (1 + p.rate) ** -(p.days / 365);
    else if (p.type === 'OIS or par swap (annual)') {
      // M-04: DF(n) = (1 - S x sum a(i) DF(i)) / (1 + S x a(n)), annual periods, ACT/360
      const a = yearFraction(p.days - (swaps.at(-1)?.days ?? 0), 'ACT/360');
      const annuity = swaps.reduce((s, x) => s + x.a * x.df, 0);
      df = (1 - p.rate * annuity) / (1 + p.rate * a);
      swaps.push({ days: p.days, a, df });
      const repriced = (1 - df) / swaps.reduce((s, x) => s + x.a * x.df, 0);
      maxErr = Math.max(maxErr, Math.abs(repriced - p.rate) * 100);
    } else if (p.type === 'Bill (discount rate)') df = dfOfRate(p.rate, p.days, { compounding: 'Discount', dayCount: p.dayCount });
    else if (p.type === 'Zero rate') df = dfOfRate(p.rate, p.days, { compounding: p.compounding, dayCount: p.dayCount });
    else df = dfOfRate(p.rate, p.days, { compounding: p.compounding || 'Simple', dayCount: p.dayCount });
    if (p.type === 'Deposit (simple rate)') {
      // M-03 reprices exactly: the rate given back by the DF
      const back = (1 / df - 1) / yearFraction(p.days, p.dayCount);
      maxErr = Math.max(maxErr, Math.abs(back - p.rate) * 100);
    }
    const prev = points.at(-1);
    const zero = zeroOf(df, p.days);
    const fwd = prev ? (prev.df / df - 1) / ((p.days - prev.days) / 365) : p.rate;
    points.push({ tenor: p.tenor, days: p.days, input: p.rate, df, zero, fwd });
  });
  return { points, maxErr };
}

/* ---------- read the curve on any day (M-05, M-07, M-08 to M-11) ---------- */
export function zeroAt(curve, points, days) {
  const ps = points;
  if (!ps.length) return { z: null };
  const key = curve.method === 'From yields' ? 'input' : 'zero';
  if (days <= ps[0].days) return { z: ps[0][key] };
  const last = ps.at(-1);
  if (days >= last.days) {
    if (days === last.days || curve.extrapolation !== 'Linear' || ps.length < 2) return { z: last[key], extrapolated: days > last.days };
    const prev = ps.at(-2);
    return { z: last[key] + ((days - last.days) * (last[key] - prev[key])) / (last.days - prev.days), extrapolated: true };
  }
  const i = ps.findIndex((p) => p.days >= days);
  const a = ps[i - 1];
  const b = ps[i];
  const w = (days - a.days) / (b.days - a.days);
  if (curve.interpolation === 'Flat') return { z: a[key] };
  if (curve.interpolation === 'Log-linear on discount factors') {
    const lnDf = Math.log(a.df) + w * (Math.log(b.df) - Math.log(a.df));
    return { z: -lnDf / (days / 365) };
  }
  return { z: a[key] + w * (b[key] - a[key]) };
}
// FX forward for any day: points linear in days (M-07)
export function forwardAt(points, days, spot, factor = 1) {
  if (!points.length) return null;
  if (days <= points[0].days) return spot + ((points[0].input * days) / points[0].days) / factor;
  const i = points.findIndex((p) => p.days >= days);
  if (i < 0) return spot + points.at(-1).input / factor;
  const a = points[i - 1];
  const b = points[i];
  return spot + (a.input + ((days - a.days) / (b.days - a.days)) * (b.input - a.input)) / factor;
}
