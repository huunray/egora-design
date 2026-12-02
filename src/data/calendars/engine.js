/*
 * Calendars — all date arithmetic. Every answer is { result, reason } (the page adds the calendar version and the business
 * date). A day is closed by a weekend, or by a CONFIRMED full-day holiday on the calendar or on one it includes; a joint
 * calendar is open only when every part is open. Provisional, withdrawn and half-day holidays never close a day.
 */
import { BUSINESS_DATE, DAYS, LUNAR, MONTHS, NTH, WEEKENDS, clockName, fDay, fShort, fTime, fWeek } from './config.js';

const DAY = 86400000;
const utc = (d) => Date.parse(`${d}T00:00:00Z`);
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (d, n) => iso(utc(d) + n * DAY);
export const dow = (d) => new Date(utc(d)).getUTCDay();
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / DAY);
export const isWeekendDay = (d) => [0, 6].includes(dow(d));
export const yearOf = (d) => Number(d.slice(0, 4));
export const validDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? '') && !Number.isNaN(utc(d));
const pad = (n) => String(n).padStart(2, '0');

export const calOf = (s, code) => s.calendars.find((c) => c.code === code) ?? null;
// the calendar and everything that can close it
export function dependsOn(s, code) {
  const c = calOf(s, code);
  if (!c) return [code];
  if (c.kind === 'Joint') return [...new Set([code, ...(c.constituents ?? []).flatMap((x) => dependsOn(s, x))])];
  return [code, ...(c.includes ?? [])];
}
export const partOf = (s, code) => s.calendars.filter((c) => c.status === 'Active' && c.code !== code && ((c.constituents ?? []).includes(code) || (c.includes ?? []).includes(code)));
export const hasRules = (s, code) => s.rules.some((r) => r.calendar === code);

/* ---------- is a day open ---------- */
export function dayInfo(s, code, date) {
  const c = calOf(s, code);
  if (!c) return { open: true, why: 'No such calendar', half: [], provisional: [] };
  if (c.kind === 'Joint') {
    const parts = c.constituents.map((x) => ({ code: x, ...dayInfo(s, x, date) }));
    const shut = parts.find((p) => !p.open && p.holiday) ?? parts.find((p) => !p.open);
    const half = parts.flatMap((p) => p.half);
    const provisional = parts.flatMap((p) => p.provisional);
    if (shut) return { ...shut, open: false, why: shut.holiday ? `${shut.code} is closed: ${shut.why}` : shut.why, half, provisional };
    return { open: true, why: `${c.constituents.join(' and ')} are all open`, half, provisional };
  }
  const codes = [code, ...(c.includes ?? [])];
  const on = s.holidays.filter((h) => h.date === date && codes.includes(h.calendar));
  const half = on.filter((h) => h.status === 'Confirmed' && h.halfDay);
  const provisional = on.filter((h) => h.status === 'Provisional');
  const full = on.filter((h) => h.status === 'Confirmed' && !h.halfDay);
  // force majeure is reported first: it changes the rule, not just the date
  const hol = full.find((h) => h.cls === 'Force majeure') ?? full[0];
  const weekend = WEEKENDS[c.weekend].includes(dow(date));
  if (hol) return { open: false, weekend, holiday: hol, cls: hol.cls, name: hol.name, why: `${hol.name}${hol.calendar !== code ? ` on ${hol.calendar}` : ''}`, half, provisional };
  if (weekend) return { open: false, weekend: true, name: 'Weekend', why: 'Weekend', half, provisional };
  return { open: true, why: half.length ? `${half[0].name} is a half-day; still a business day` : provisional.length ? `${provisional[0].name} is provisional, so the day is treated as open` : 'A normal business day', half, provisional };
}
export const isOpen = (s, code, date) => dayInfo(s, code, date).open;

function step(s, code, date, dir) {
  let d = date;
  for (let i = 0; i < 30; i += 1) {
    d = addDays(d, dir);
    if (isOpen(s, code, d)) return d;
  }
  return null;
}
export const nextOpen = (s, code, date) => step(s, code, date, 1);
export const prevOpen = (s, code, date) => step(s, code, date, -1);

export function adjust(s, code, date, convention) {
  if (convention === 'None' || isOpen(s, code, date)) return date;
  const next = nextOpen(s, code, date);
  const prev = prevOpen(s, code, date);
  if (convention === 'Preceding') return prev;
  if (convention === 'Modified following') return next && next.slice(0, 7) === date.slice(0, 7) ? next : prev;
  if (convention === 'Modified preceding') return prev && prev.slice(0, 7) === date.slice(0, 7) ? prev : next;
  return next;
}
// the holidays strictly between two dates, in words: "11 Nov skipped (Veterans Day)"
function skipped(s, code, from, to) {
  const out = [];
  for (let d = addDays(from, 1); d < to && out.length < 4; d = addDays(d, 1)) {
    const i = dayInfo(s, code, d);
    if (i.holiday) out.push(`${fShort(d)} skipped (${i.name})`);
  }
  return out;
}
const noDay = (code) => ({ result: 'Cannot work out', ok: false, reason: `No open day within 30 days on ${code}.` });

/* ---------- the Date Checker's questions ---------- */
export function askBusinessDay(s, code, date) {
  const i = dayInfo(s, code, date);
  return { result: i.open ? 'Open' : 'Closed', ok: i.open, reason: `${fWeek(date)} on ${code}: ${i.why}.` };
}
export function askMove(s, code, date, convention) {
  const i = dayInfo(s, code, date);
  if (i.open) return { result: fWeek(date), to: date, ok: true, reason: `${fDay(date)} is open on ${code}, so it does not move.` };
  const to = adjust(s, code, date, convention);
  if (!to) return noDay(code);
  return { result: fWeek(to), to, ok: true, reason: `${i.why}. ${convention === 'None' ? 'No change' : `${convention} business day on ${code}`}.` };
}
export function askAdd(s, code, date, n) {
  if (!(n >= 0 && n <= 1000)) return { result: 'Cannot work out', ok: false, reason: 'Enter 0 to 1,000 business days.' };
  let d = date;
  for (let i = 0; i < n; i += 1) {
    d = nextOpen(s, code, d);
    if (!d) return noDay(code);
  }
  const sk = skipped(s, code, date, d);
  return { result: fWeek(d), to: d, ok: true, reason: `${n} business ${n === 1 ? 'day' : 'days'} after ${fDay(date)} on ${code}; the start date is not counted${sk.length ? `; ${sk.join(', ')}` : ''}.` };
}
export function askCount(s, code, from, to) {
  if (to < from) return { result: 'Cannot work out', ok: false, reason: 'The second date must be on or after the first.' };
  if (daysBetween(from, to) > 3700) return { result: 'Cannot work out', ok: false, reason: 'Choose dates up to ten years apart.' };
  let n = 0;
  for (let d = addDays(from, 1); d <= to; d = addDays(d, 1)) if (isOpen(s, code, d)) n += 1;
  return { result: `${n} business ${n === 1 ? 'day' : 'days'}`, ok: true, reason: `From ${fDay(from)} (not counted) to ${fDay(to)} (counted) on ${code}.` };
}

/* ---------- cut-offs: dated times; one with an end date beats the standing one; a one-day override replaces the time ---------- */
const byFrom = (c) => [...c.times].sort((a, b) => a.from.localeCompare(b.from));
export const timeOn = (c, date) => byFrom(c).filter((t) => t.from <= date).pop() ?? null;
export const nextTime = (c, date) => byFrom(c).find((t) => t.from > date) ?? null;
export function cutoffFor(s, scope, code, date) {
  const live = s.cutoffs.filter((c) => c.scope === scope && c.appliesTo === code && timeOn(c, date) && (!c.effectiveTo || date <= c.effectiveTo));
  const c = live.find((x) => x.effectiveTo) ?? live[0];
  if (!c) return null;
  const override = live.map((x) => x.override).find((o) => o?.date === date);
  return { cutoff: c, time: override?.time ?? timeOn(c, date).time, override };
}
// minutes a time zone is ahead of UTC on a date
function offset(tz, date) {
  const at = new Date(`${date}T12:00:00Z`);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(at).map((x) => [x.type, x.value]));
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at.getTime()) / 60000;
}
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export function askValueDate(s, ccy, date, time) {
  const joint = calOf(s, `${ccy}+NGN`);
  const code = joint?.status === 'Active' ? joint.code : ccy;
  const k = cutoffFor(s, 'Currency', ccy, date);
  if (!k) return { result: 'Cannot work out', ok: false, code: 'CUTOFF_MISSING', reason: `No cut-off is set for ${ccy}.` };
  const tz = k.cutoff.timezone;
  // the time is Lagos time; the cut-off is read on its own clock
  const late = mins(time) - offset('Africa/Lagos', date) > mins(k.time) - offset(tz, date);
  const today = dayInfo(s, code, date);
  const label = `the ${fTime(k.time)} cut-off${tz === 'Africa/Lagos' ? '' : ` (${clockName(tz)})`}${k.override ? ` (${k.override.reason})` : ''}`;
  if (!late && today.open) return { result: fWeek(date), to: date, cal: code, ok: true, reason: `Before ${label}; ${code} is open.` };
  const d = nextOpen(s, code, date);
  if (!d) return noDay(code);
  const why = [late ? `After ${label}` : null, today.open ? null : `${fShort(date)} closed on ${code} (${today.name})`, ...skipped(s, code, date, d)].filter(Boolean);
  return { result: fWeek(d), to: d, cal: code, ok: true, reason: `${why.join('; ')}. Next business day on ${code}.` };
}

/* ---------- expiry and regulatory window ---------- */
// rules → [on an ordinary closed day, on a force majeure closure]
const EXPIRY = {
  'UCP 600': ['Next banking day at the place of presentation, Art. 29(a). The latest shipment date is not extended, Art. 29(c)', 'Not extended, Art. 36; reported'],
  ISP98: ['Next banking day, Rule 3.13', 'Not extended, Rule 3.14'],
  'URDG 758': ['Next banking day, Art. 25(c)', '30 calendar days, Art. 26'],
  'URC 522': ['No automatic extension', 'No automatic extension'],
};
export function expiryOn(s, code, date, rules) {
  const i = dayInfo(s, code, date);
  if (i.open) return { date, extended: false, ok: true, result: 'Expiry stands', reason: `${fWeek(date)} is open on ${code}: ${i.why}.` };
  const fm = i.cls === 'Force majeure';
  const text = EXPIRY[rules][fm ? 1 : 0];
  const why = `${i.why}${fm ? ' (force majeure)' : ''}. ${text}.`;
  if (rules === 'URC 522' || (fm && rules !== 'URDG 758')) return { date, extended: false, ok: false, result: 'Not extended', reason: why };
  const to = fm ? addDays(date, 30) : nextOpen(s, code, date);
  if (!to) return { ...noDay(code), date, extended: false };
  return { date: to, extended: true, ok: true, result: fWeek(to), reason: why };
}
export function askWindow(s, date, n, move) {
  const end = addDays(date, n);
  const i = dayInfo(s, 'NG', end);
  if (i.open) return { result: fWeek(end), to: end, ok: true, reason: `${n} calendar days from ${fDay(date)}: a business day on NG.` };
  const to = move ? nextOpen(s, 'NG', end) : end;
  return { result: fWeek(to), to, ok: true, reason: `${n} calendar days from ${fDay(date)} is ${fWeek(end)}, closed on NG (${i.name}). ${move ? 'Moved to the next business day' : 'Kept as it is'}.` };
}

/* ---------- rules: the dates a rule makes ---------- */
function easter(y) {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const g = Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const l = (32 + 2 * e + 2 * i - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${y}-${pad(Math.floor(n / 31))}-${pad((n % 31) + 1)}`;
}
export function rawDate(gen, y) {
  if (gen.type === 'easter') return addDays(easter(y), Number(gen.off) || 0);
  if (gen.type === 'lunar') return LUNAR[gen.event]?.[y] ? `${y}-${LUNAR[gen.event][y]}` : null;
  const m = pad(gen.m);
  if (gen.type === 'fixed') {
    const d = `${y}-${m}-${pad(gen.d)}`;
    return validDate(d) && iso(utc(d)) === d ? d : null;
  }
  const n = Number(gen.n);
  if (n > 0) {
    const first = `${y}-${m}-01`;
    return addDays(first, ((Number(gen.wd) - dow(first) + 7) % 7) + (n - 1) * 7);
  }
  const last = iso(Date.UTC(y, Number(gen.m), 0));
  return addDays(last, -((dow(last) - Number(gen.wd) + 7) % 7));
}
function observe(d, rule) {
  const w = dow(d);
  if (rule === 'Next Monday') return w === 6 ? addDays(d, 2) : w === 0 ? addDays(d, 1) : d;
  return rule === 'Sunday to Monday' && w === 0 ? addDays(d, 1) : d;
}
// every holiday a set of rules makes in a year; two on one day → the second moves on a day
export function ruleDates(rules, y) {
  const taken = new Set();
  return rules
    .filter((r) => r.from <= y && (!r.to || y <= r.to))
    .map((r) => ({ r, raw: rawDate(r.gen, y) }))
    .filter((x) => x.raw && !(x.r.halfDay && isWeekendDay(x.raw)))
    .sort((a, b) => a.raw.localeCompare(b.raw))
    .map(({ r, raw }) => {
      let date = observe(raw, r.observance);
      while (taken.has(date) || (date !== raw && isWeekendDay(date))) date = addDays(date, 1);
      taken.add(date);
      const lunar = r.gen.type === 'lunar';
      return { date, name: `${r.name}${date !== raw ? ' (observed)' : ''}`, status: lunar ? 'Provisional' : 'Confirmed', cls: r.cls ?? 'Public', halfDay: r.halfDay || undefined, ruleId: r.id, why: lunar ? 'Lunar estimate; confirmed only by declaration' : date !== raw ? `Moved from ${fWeek(raw)}` : describeRule(r) };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
export function describeRule({ gen }) {
  if (gen.type === 'fixed') return `${gen.d} ${MONTHS[gen.m - 1]} every year`;
  if (gen.type === 'nth') return `${NTH.find((n) => n.value === String(gen.n)).label} ${DAYS[gen.wd]} of ${MONTHS[gen.m - 1]}`;
  if (gen.type === 'easter') {
    const n = Number(gen.off) || 0;
    return n === 0 ? 'Easter Sunday' : `${Math.abs(n)} ${Math.abs(n) === 1 ? 'day' : 'days'} ${n < 0 ? 'before' : 'after'} Easter Sunday`;
  }
  return `${gen.event}, declared each year`;
}

/* ---------- loaded to: joint → its thinnest part; no rules of its own → what it includes ---------- */
const thinnest = (s, codes) => codes.map((x) => calOf(s, x)).filter(Boolean).map((x) => loadedTo(s, x)).filter(Boolean).sort()[0] ?? null;
export function loadedTo(s, c) {
  if (c.kind === 'Joint') return thinnest(s, c.constituents);
  if (c.weekend === 'None' && !(c.includes ?? []).length) return null;
  if ((c.includes ?? []).length && !hasRules(s, c.code)) return thinnest(s, c.includes) ?? c.loadedTo;
  return c.loadedTo;
}
export const monthsAhead = (d, from = BUSINESS_DATE) => (yearOf(d) - yearOf(from)) * 12 + Number(d.slice(5, 7)) - Number(from.slice(5, 7)) + (d.slice(8) >= from.slice(8) ? 0 : -1);
// its holidays are loaded on it, not taken from what it includes
export const ownsLoading = (s, c) => c.status === 'Active' && c.kind !== 'Joint' && Boolean(loadedTo(s, c)) && !((c.includes ?? []).length && !hasRules(s, c.code));
export const isThin = (s, c) => c.status === 'Active' && Boolean(loadedTo(s, c)) && monthsAhead(loadedTo(s, c)) < 18;

export function upcoming(s, code, n = 2) {
  const codes = dependsOn(s, code);
  const seen = new Set();
  return s.holidays
    .filter((h) => codes.includes(h.calendar) && h.status === 'Confirmed' && !h.halfDay && h.date > s.businessDate)
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((h) => !seen.has(h.date) && seen.add(h.date))
    .slice(0, n);
}

/* ---------- impact preview: what falls on the day, and what each item becomes ---------- */
export function impactOf(s, { codes, date, cls = 'Public', halfDay = false, withdraw = false }) {
  if (!codes.length || !validDate(date)) return [];
  const after = { ...s, holidays: [...s.holidays.filter((h) => !(h.date === date && codes.includes(h.calendar))), ...codes.map((c) => ({ id: `x-${c}`, calendar: c, date, name: 'This holiday', status: 'Confirmed', cls, halfDay }))] };
  return s.obligations
    .filter((o) => o.date === date && dependsOn(s, o.calendar).some((c) => codes.includes(c)))
    .map((o) => {
      if (withdraw) return { ...o, becomes: 'Stays on this day' };
      if (halfDay) return { ...o, becomes: 'No change: still a business day' };
      if (o.kind === 'Scheduled run') return { ...o, becomes: 'Still runs, marked non-business' };
      if (o.kind === 'Repatriation due') return { ...o, becomes: 'No change: calendar days' };
      if (o.convention) {
        const d = adjust(after, o.calendar, date, o.convention);
        return { ...o, to: d, becomes: `${o.convention} on ${o.calendar}` };
      }
      const e = expiryOn(after, o.calendar, date, o.rules);
      return { ...o, to: e.extended ? e.date : undefined, becomes: EXPIRY[o.rules][cls === 'Force majeure' ? 1 : 0] };
    });
}
