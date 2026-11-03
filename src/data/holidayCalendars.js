import { createApprovalStore, isLive, seedActivity } from './approvalStore.js';

/*
 * Holiday calendars (mock data until the API is wired up). A calendar = a recurring weekly
 * non-business-day pattern + Generic Dates (repeat every year) + Specific Dates (one-offs: an extra
 * closure, or a reclaimed working day). Legal entities and trading books point to a calendar by code.
 * Every create/edit goes through maker-checker approval and bumps the version — see approvalStore.js.
 */

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const SHORT_DAYS = WEEKDAYS.map((d) => d.slice(0, 3));
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Financial centres a calendar can be created for: ISO country code + centre code
export const CENTRES = [
  ['NGLAG', 'NG', 'Nigeria', 'Lagos', 'NGN'],
  ['NGABJ', 'NG', 'Nigeria', 'Abuja', 'NGN'],
  ['USNYC', 'US', 'United States', 'New York', 'USD'],
  ['GBLON', 'GB', 'United Kingdom', 'London', 'GBP'],
  ['DEFRA', 'DE', 'Germany', 'Frankfurt', 'EUR'],
  ['FRPAR', 'FR', 'France', 'Paris', 'EUR'],
  ['AEDXB', 'AE', 'United Arab Emirates', 'Dubai', 'AED'],
  ['AEAUH', 'AE', 'United Arab Emirates', 'Abu Dhabi', 'AED'],
  ['SGSIN', 'SG', 'Singapore', 'Singapore', 'SGD'],
  ['ZAJHB', 'ZA', 'South Africa', 'Johannesburg', 'ZAR'],
  ['INMUM', 'IN', 'India', 'Mumbai', 'INR'],
  ['CNBEJ', 'CN', 'China', 'Beijing', 'CNY'],
  ['JPTYO', 'JP', 'Japan', 'Tokyo', 'JPY'],
  ['CHZRH', 'CH', 'Switzerland', 'Zurich', 'CHF'],
  ['AUSYD', 'AU', 'Australia', 'Sydney', 'AUD'],
  ['CATOR', 'CA', 'Canada', 'Toronto', 'CAD'],
  ['KENBO', 'KE', 'Kenya', 'Nairobi', 'KES'],
  ['GHACC', 'GH', 'Ghana', 'Accra', 'GHS'],
  ['EGCAI', 'EG', 'Egypt', 'Cairo', 'EGP'],
  ['HKHKG', 'HK', 'Hong Kong', 'Hong Kong', 'HKD'],
].map(([code, iso2, country, city, currency]) => ({ code, iso2, country, city, currency, label: `${country} (${city})` }));

export const centreFor = (code) => CENTRES.find((c) => c.code === code);

export const CALENDAR_FIELDS = {
  code: 'ISO code',
  name: 'Name',
  currency: 'Currency',
  description: 'Description',
  nonBusinessDays: 'Non-business days',
  generic: 'Generic dates',
  specific: 'Specific dates',
  version: 'Version',
};

const SUBMITTER = 'Sarah Ojomo';
const APPROVER = 'Omotoyosi Iodeyeyiwa';

let gid = 0;
const gen = (day, month, name) => ({ id: `g${++gid}`, day, month, name });
const spc = (date, comment, working = false) => ({ id: `s${++gid}`, date, comment, working });

const NY = gen(1, 1, 'New Year’s Day');
const XMAS = gen(25, 12, 'Christmas Day');
const BOX = gen(26, 12, 'Boxing Day');

// code → [generic dates, specific dates, extra seed fields]
const DATA = {
  NGLAG: [
    [gen(1, 1, 'New Year’s Day'), gen(1, 5, 'Labour Day'), gen(1, 10, 'National Day'), gen(25, 12, 'Christmas Day'), gen(26, 12, 'Boxing Day')],
    [spc('2024-03-29', 'Good Friday'), spc('2024-06-12', 'Democracy Day', true), spc('2024-08-15', 'Feast of the Assumption'), spc('2024-12-24', 'Christmas Eve (Observed)', true), spc('2024-12-31', 'New Year’s Eve (Observed)', true)],
    { description: 'Nigeria holiday calendar including public holidays and bank non-business days.', version: 1 },
  ],
  USNYC: [[gen(1, 1, 'New Year’s Day'), gen(4, 7, 'Independence Day'), gen(11, 11, 'Veterans Day'), gen(25, 12, 'Christmas Day')], [spc('2026-11-26', 'Thanksgiving'), spc('2026-10-12', 'Columbus Day')], { version: 4 }],
  GBLON: [[NY, XMAS, BOX], [spc('2026-12-28', 'Boxing Day (substitute)'), spc('2026-04-03', 'Good Friday')], { version: 4 }],
  DEFRA: [[NY, gen(1, 5, 'Labour Day'), gen(3, 10, 'German Unity Day'), XMAS, BOX], [spc('2026-12-24', 'Christmas Eve'), spc('2026-12-31', 'New Year’s Eve')], { version: 2 }],
  FRPAR: [[NY, gen(14, 7, 'Bastille Day'), gen(1, 11, 'All Saints’ Day'), gen(11, 11, 'Armistice Day'), XMAS], [spc('2026-04-06', 'Easter Monday')], { version: 2 }],
  AEDXB: [[NY, gen(2, 12, 'National Day'), gen(3, 12, 'National Day holiday')], [spc('2026-03-20', 'Eid al-Fitr'), spc('2026-05-27', 'Eid al-Adha')], { version: 1 }],
  SGSIN: [[NY, gen(1, 5, 'Labour Day'), gen(9, 8, 'National Day'), gen(8, 11, 'Deepavali'), XMAS], [spc('2026-02-17', 'Chinese New Year')], { version: 2 }],
  ZAJHB: [[NY, gen(27, 4, 'Freedom Day'), gen(1, 5, 'Workers’ Day'), gen(16, 12, 'Day of Reconciliation'), XMAS, BOX], [spc('2026-04-03', 'Good Friday')], { version: 2 }],
  INMUM: [[gen(26, 1, 'Republic Day'), gen(15, 8, 'Independence Day'), gen(2, 10, 'Gandhi Jayanti'), XMAS], [spc('2026-10-20', 'Dussehra'), spc('2026-11-08', 'Diwali')], { version: 3 }],
  CNBEJ: [[NY, gen(1, 5, 'Labour Day'), gen(1, 10, 'National Day')], [spc('2027-02-17', 'Spring Festival'), spc('2026-10-10', 'National Day make-up', true)], { version: 2 }],
  JPTYO: [[NY, gen(11, 2, 'National Foundation Day'), gen(3, 11, 'Culture Day'), gen(23, 11, 'Labour Thanksgiving Day')], [spc('2026-10-12', 'Sports Day')], { version: 3 }],
  CHZRH: [[NY, gen(1, 8, 'Swiss National Day'), XMAS, BOX], [spc('2026-04-06', 'Easter Monday')], { version: 2 }],
  AUSYD: [[NY, gen(26, 1, 'Australia Day'), gen(25, 4, 'ANZAC Day'), XMAS, BOX], [spc('2026-10-05', 'Labour Day (NSW)')], { version: 2 }],
  CATOR: [[NY, gen(1, 7, 'Canada Day'), gen(11, 11, 'Remembrance Day'), XMAS, BOX], [spc('2026-10-12', 'Thanksgiving')], { version: 2 }],
};

const PEOPLE = ['J. Doe', 'A. Smith', SUBMITTER, APPROVER];

// Activity for a record at version n: one submitted + approved pair per version step
function history(code, version, base) {
  const out = [];
  for (let v = version; v >= 2; v--) {
    const day = 28 - (version - v) * 6;
    const at = `2026-0${Math.max(1, 9 - (version - v) * 2)}-${String(Math.max(1, day)).padStart(2, '0')}T10:30:00`;
    out.push({ id: `${code}-a${v}`, action: 'Approved', by: PEOPLE[v % 4], at: at.replace('T10:30', 'T14:05'), changes: [{ field: 'Version', from: `v${v - 1}`, to: `v${v}` }] });
    out.push({ id: `${code}-e${v}`, action: 'Edited and submitted for approval', by: PEOPLE[(v + 1) % 4], at, changes: [{ field: 'Generic dates', from: `${Math.max(1, base - 1)} dates`, to: `${base} dates` }, { field: 'Version', from: `v${v - 1}`, to: `v${v}` }] });
  }
  return out;
}

const SEED = CENTRES.filter((c) => DATA[c.code]).map((c) => {
  const [generic, specific, extra] = DATA[c.code];
  const createdAt = '2025-11-10T09:00:00';
  return {
    id: c.code,
    code: c.code,
    city: c.city,
    name: `${c.country} Holiday Calendar`,
    currency: c.currency,
    description: extra.description ?? `${c.country} (${c.city}) public holidays and bank non-business days.`,
    nonBusinessDays: ['Sat', 'Sun'],
    generic,
    specific,
    version: extra.version,
    status: 'Active',
    pending: null,
    createdAt,
    updatedAt: extra.version > 1 ? '2026-09-28T14:05:00' : '2025-11-11T15:30:00',
    activity: [
      ...history(c.code, extra.version, generic.length),
      ...seedActivity({ createdBy: SUBMITTER, createdAt, approvedBy: APPROVER, approvedAt: '2025-11-11T15:30:00' }),
    ],
  };
});

// India: a change from someone else waiting for approval
{
  const r = SEED.find((x) => x.code === 'INMUM');
  const values = { generic: [...r.generic, gen(14, 11, 'Children’s Day')], version: r.version + 1 };
  const changes = [
    { field: 'Generic dates', from: `${r.generic.length} dates`, to: `${values.generic.length} dates` },
    { field: 'Version', from: `v${r.version}`, to: `v${values.version}` },
  ];
  const at = '2026-10-09T16:40:00';
  r.status = 'Pending approval';
  r.pending = { type: 'edit', by: SUBMITTER, at, values, changes, previousStatus: 'Active' };
  r.activity = [{ id: 'INMUM-p', action: 'Edited and submitted for approval', by: SUBMITTER, at, changes }, ...r.activity];
}

const display = (field, value) => {
  if (field === 'nonBusinessDays') return value.length ? value.join(', ') : 'None';
  if (field === 'generic' || field === 'specific') return `${value.length} date${value.length === 1 ? '' : 's'}`;
  if (field === 'version') return `v${value}`;
  return value;
};

const store = createApprovalStore({
  seed: SEED,
  fields: CALENDAR_FIELDS,
  audit: { object: 'Holiday Calendar', id: (c) => c.code },
  display,
  approvalChanges: (r) => r.pending?.type === 'edit' && r.pending.values.version != null ? [{ field: 'Version', from: `v${r.version}`, to: `v${r.pending.values.version}` }] : undefined,
});

export const diff = store.diff;

export const calendarsStore = {
  ...store,
  isCodeTaken: (code, exceptId) => store.find((c) => c.id !== exceptId && c.code === code),
  submitCreate: (data) => store.submitCreate({ ...data, version: 1, city: centreFor(data.code)?.city ?? '' }),
  // saving any change bumps the version; it applies when approved
  submitEdit: (id, values) => store.submitEdit(id, { ...values, version: store.get(id).version + 1 }),
};

export const useCalendars = store.use;
export const findCalendar = (code) => store.find((c) => c.code === code);
export const activeCalendars = () => store.getAll().filter(isLive);
// Calendars for one country: the calendar code starts with the ISO country code (NGLAG → NG)
export const calendarsForCountry = (iso2) => store.getAll().filter((c) => c.status !== 'Rejected' && (centreFor(c.code)?.iso2 ?? c.code.slice(0, 2)) === iso2);

/* ---------- date logic ---------- */

export const countDates = (c) => ({ generic: c.generic.length, specific: c.specific.length });

const pad = (n) => String(n).padStart(2, '0');
const localIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
// getDay(): 0 = Sunday → our Mon…Sun names
const dayName = (d) => SHORT_DAYS[(d.getDay() + 6) % 7];

// A generic date applies every year unless it is limited to a range of years
const inYears = (g, year) => (!g.fromYear || year >= g.fromYear) && (!g.toYear || year <= g.toYear);
export const yearsLabel = (g) => {
  if (g.fromYear && g.toYear) return g.fromYear === g.toYear ? String(g.fromYear) : `${g.fromYear}–${g.toYear}`;
  if (g.fromYear) return `From ${g.fromYear}`;
  if (g.toYear) return `Until ${g.toYear}`;
  return 'Every year';
};

/** A specific date overrides everything; otherwise the weekly pattern and generic dates close the day. */
export function isBusinessDay(calendar, d) {
  if (!calendar) return d.getDay() !== 0 && d.getDay() !== 6;
  const iso = localIso(d);
  const special = calendar.specific.find((s) => s.date === iso);
  if (special) return special.working;
  if (calendar.nonBusinessDays.includes(dayName(d))) return false;
  return !calendar.generic.some((g) => g.day === d.getDate() && g.month === d.getMonth() + 1 && inYears(g, d.getFullYear()));
}

// Next closure (generic or specific, not a weekend) on or after today, as a Date (or undefined)
export const nextHoliday = (calendar) => {
  const today = startOfDay(new Date());
  const year = today.getFullYear();
  const dates = [
    ...[year, year + 1].flatMap((y) => calendar.generic.filter((g) => inYears(g, y)).map((g) => new Date(y, g.month - 1, g.day))),
    ...calendar.specific.filter((s) => !s.working).map((s) => new Date(`${s.date}T00:00:00`)),
  ].filter((d) => d >= today);
  return dates.sort((a, b) => a - b)[0];
};

/**
 * Trade date (today, or the next business day) and the spot date `spotDays` business days later,
 * skipping the calendar's non-business days and holidays.
 */
export function spotDates(calendar, spotDays, from = new Date()) {
  let trade = startOfDay(from);
  while (!isBusinessDay(calendar, trade)) trade = addDays(trade, 1);
  let spot = trade;
  for (let left = spotDays; left > 0; ) {
    spot = addDays(spot, 1);
    if (isBusinessDay(calendar, spot)) left -= 1;
  }
  return { trade, spot };
}

// "01 Oct" from a generic date
export const genericLabel = (g) => `${pad(g.day)} ${MONTHS[g.month - 1]}`;
// "29/03/2024" from an ISO date
export const ddmmyyyy = (iso) => iso.split('-').reverse().join('/');
// "Sat, Sun", or "None" when every day is a business day
export const nbdText = (c) => (c.nonBusinessDays.length ? c.nonBusinessDays.join(', ') : 'None');
