// Configuration › Calendars (from CALENDARS.md / KCH-DES-CAL-001, 30 Nov 2026): constants, wording, paths.
export const CAL_BASE = '/configuration/calendars';
// its sub-menu: one page each. `title` is the page's heading when it differs from the menu
export const CAL_SECTIONS = [
  { tab: 'calendars', seg: 'all', label: 'All Calendars' },
  { tab: 'holidays', seg: 'holidays', label: 'Holidays' },
  { tab: 'cutoffs', seg: 'cut-offs', label: 'Cut-offs' },
  { tab: 'places', seg: 'places', label: 'Places' },
  { tab: 'periods', seg: 'dates-and-periods', label: 'Dates and Periods', title: 'Business Date & Periods' },
  { tab: 'checker', seg: 'date-checker', label: 'Date Checker' },
  { tab: 'history', seg: 'change-history', label: 'Change History' },
].map((x) => ({ ...x, to: `${CAL_BASE}/${x.seg}` }));
// the section a page sits under; a calendar's own pages are under All Calendars
export function calSectionAt(pathname) {
  if (pathname === CAL_BASE) return CAL_SECTIONS[0];
  if (!pathname.startsWith(`${CAL_BASE}/`)) return null;
  const seg = pathname.slice(CAL_BASE.length + 1).split('/')[0];
  if (['add', 'view'].includes(seg)) return CAL_SECTIONS[0];
  if (['periods', 'policies'].includes(seg)) return CAL_SECTIONS[4];
  return CAL_SECTIONS.find((x) => x.seg === seg) ?? null;
}
// the calendars' ledger day; only the EOD date roll moves it
export const BUSINESS_DATE = '2026-11-10';

export const KINDS = {
  Jurisdiction: 'Country or state',
  'Currency settlement': 'Currency settlement',
  Market: 'Market',
  Channel: 'Channel',
  'Bank / branch': 'Bank or branch',
  Counterparty: 'Correspondent',
  Joint: 'Joint',
};
export const WEEKENDS = { 'Sat–Sun': [0, 6], 'Fri–Sat': [5, 6], None: [] };
export const WEEKEND_OPTIONS = [
  { value: 'Sat–Sun', label: 'Sat–Sun' },
  { value: 'Fri–Sat', label: 'Fri–Sat' },
  { value: 'None', label: 'None (24×7)' },
];
export const CLASSES = ['Public', 'Bank', 'Market', 'Declared', 'Force majeure'];
export const CLASS_TONE = { Public: 'slate', Bank: 'slate', Market: 'blue', Declared: 'purple', 'Force majeure': 'red' };
export const STATUS_TONE = { Confirmed: 'green', Provisional: 'amber', Withdrawn: 'slate', Active: 'green', Retired: 'slate', Open: 'green', Closing: 'amber', Closed: 'blue', Locked: 'slate', Approved: 'green', Rejected: 'slate', 'Waiting for approval': 'amber' };
export const HOLIDAY_NOTE = {
  Provisional: 'Expected, not yet official. The day is treated as open and flagged.',
  Confirmed: 'Official. The day is closed.',
  Withdrawn: 'Not a holiday after all. Kept for the record; the day is open.',
};
export const SCOPES = ['Currency', 'Channel', 'Customer', 'Market window', 'Operational'];
export const CLOCKS = [
  ['Africa/Lagos', 'Lagos'],
  ['America/New_York', 'New York'],
  ['Europe/London', 'London'],
  ['Europe/Berlin', 'Frankfurt'],
  ['Asia/Shanghai', 'Shanghai'],
  ['Asia/Tokyo', 'Tokyo'],
].map(([value, label]) => ({ value, label }));
export const clockName = (tz) => CLOCKS.find((c) => c.value === tz)?.label ?? tz.split('/').pop().replace(/_/g, ' ');
export const TIMEZONES = ['Africa/Lagos', 'Africa/Accra', 'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Nairobi', 'America/New_York', 'America/Chicago', 'America/Toronto', 'America/Sao_Paulo', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Amsterdam', 'Europe/Zurich', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Hong_Kong', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Sydney'];
export const CONVENTIONS = ['Following', 'Modified following', 'Preceding', 'Modified preceding', 'None'];
export const RULE_TYPES = [
  { value: 'fixed', label: 'Fixed date' },
  { value: 'nth', label: 'Nth weekday' },
  { value: 'easter', label: 'Easter-relative' },
  { value: 'lunar', label: 'Lunar (declared)' },
];
export const OBSERVANCE = [
  { value: 'Next Monday', label: 'Moved to Monday' },
  { value: 'None', label: 'Not moved' },
  { value: 'Sunday to Monday', label: 'Sunday moves to Monday; Saturday not moved' },
];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const NTH = [
  { value: '1', label: 'First' },
  { value: '2', label: 'Second' },
  { value: '3', label: 'Third' },
  { value: '4', label: 'Fourth' },
  { value: '-1', label: 'Last' },
];
// estimates; each one is confirmed only by declaration
export const LUNAR = {
  'Eid-el-Fitr': { 2026: '03-20', 2027: '03-10', 2028: '02-27', 2029: '02-15', 2030: '02-05', 2031: '01-25' },
  'Eid-el-Kabir': { 2026: '05-27', 2027: '05-17', 2028: '05-05', 2029: '04-24', 2030: '04-14', 2031: '04-03' },
  'Eid-el-Maulud': { 2026: '08-25', 2027: '08-15', 2028: '08-03', 2029: '07-24', 2030: '07-13', 2031: '07-03' },
};
export const RULE_SETS = ['UCP 600', 'ISP98', 'URDG 758', 'URC 522'];

/* ---------- what a new calendar can be made for ---------- */
export const COUNTRIES = [
  ['NG', 'Nigeria', 'Africa/Lagos'],
  ['US', 'United States', 'America/New_York'],
  ['GB', 'United Kingdom', 'Europe/London'],
  ['GH', 'Ghana', 'Africa/Accra'],
  ['KE', 'Kenya', 'Africa/Nairobi'],
  ['ZA', 'South Africa', 'Africa/Johannesburg'],
  ['EG', 'Egypt', 'Africa/Cairo'],
  ['AE', 'United Arab Emirates', 'Asia/Dubai'],
  ['DE', 'Germany', 'Europe/Berlin'],
  ['FR', 'France', 'Europe/Paris'],
  ['NL', 'Netherlands', 'Europe/Amsterdam'],
  ['CH', 'Switzerland', 'Europe/Zurich'],
  ['CN', 'China', 'Asia/Shanghai'],
  ['JP', 'Japan', 'Asia/Tokyo'],
  ['IN', 'India', 'Asia/Kolkata'],
  ['SG', 'Singapore', 'Asia/Singapore'],
].map(([code, name, tz]) => ({ code, name, tz }));
export const STATES = [['LA', 'Lagos'], ['RI', 'Rivers'], ['FC', 'FCT Abuja'], ['KN', 'Kano'], ['OY', 'Oyo'], ['OG', 'Ogun'], ['EN', 'Enugu'], ['KD', 'Kaduna'], ['ED', 'Edo'], ['DE', 'Delta'], ['AN', 'Anambra']].map(([code, name]) => ({ code: `NG-${code}`, name: code === 'FC' ? name : `${name} State` }));
export const CURRENCIES = [
  ['USD', 'US dollar (Fedwire, New York)', 'America/New_York', 'US'],
  ['EUR', 'Euro (TARGET2)', 'Europe/Berlin', ''],
  ['GBP', 'Pound sterling (London)', 'Europe/London', 'GB'],
  ['NGN', 'Naira (CBN RTGS)', 'Africa/Lagos', 'NG'],
  ['CNY', 'Chinese yuan (CNAPS)', 'Asia/Shanghai', ''],
  ['JPY', 'Japanese Yen (BOJ-NET)', 'Asia/Tokyo', 'JP'],
  ['CHF', 'Swiss Franc (SIC)', 'Europe/Zurich', 'CH'],
  ['ZAR', 'South African Rand (SAMOS)', 'Africa/Johannesburg', 'ZA'],
  ['GHS', 'Ghana Cedi (GIS)', 'Africa/Accra', 'GH'],
  ['AED', 'UAE Dirham (UAEFTS)', 'Asia/Dubai', 'AE'],
  ['INR', 'Indian Rupee (RTGS)', 'Asia/Kolkata', 'IN'],
].map(([code, name, tz, inc]) => ({ code, name, tz, inc }));
export const MARKETS = [
  ['FMDQ', 'FMDQ (NGN rate fixings)', 'Africa/Lagos', 'NG'],
  ['CBN-FX-WINDOW', 'CBN FX window', 'Africa/Lagos', 'NG'],
  ['NAFEM', 'NAFEM', 'Africa/Lagos', 'NG'],
  ['NGX', 'Nigerian Exchange (NGX)', 'Africa/Lagos', 'NG'],
  ['TERM-SOFR', 'Term SOFR', 'America/New_York', 'US'],
  ['EURIBOR', 'EURIBOR', 'Europe/Berlin', ''],
].map(([code, name, tz, inc]) => ({ code, name, tz, inc }));
export const CHANNELS = [
  ['SWIFT-FIN', 'SWIFT FIN', 'Africa/Lagos', '', 'None'],
  ['NIBSS-NIP', 'NIBSS NIP', 'Africa/Lagos', '', 'None'],
  ['NIBSS-NEFT', 'NIBSS NEFT (sessions)', 'Africa/Lagos', 'NG', 'Sat–Sun'],
  ['CBN-RTGS', 'CBN RTGS', 'Africa/Lagos', 'NG', 'Sat–Sun'],
  ['CHAPS', 'CHAPS', 'Europe/London', 'GB', 'Sat–Sun'],
  ['FEDWIRE', 'Fedwire', 'America/New_York', 'US', 'Sat–Sun'],
].map(([code, name, tz, inc, weekend]) => ({ code, name, tz, inc, weekend }));
export const BRANCHES = [
  ['PTB', 'Premier Trust Bank (head office)', ''],
  ['PTB-VI', 'Victoria Island branch', 'NG-LA'],
  ['PTB-PH', 'Port Harcourt branch', 'NG-RI'],
  ['PTB-IK', 'Ikeja branch', 'NG-LA'],
  ['PTB-AB', 'Abuja branch', 'NG-FC'],
  ['PTB-KN', 'Kano branch', 'NG-KN'],
  ['PTB-IB', 'Ibadan branch', 'NG-OY'],
].map(([code, name, state]) => ({ code, name, state, inc: state, tz: 'Africa/Lagos' }));
export const COUNTRY_TZ = { ...Object.fromEntries(COUNTRIES.map((c) => [c.code, c.tz])), ES: 'Europe/Paris' };
export const CURRENCIES_IN_USE = ['USD', 'EUR', 'GBP', 'NGN'];

/* ---------- formats: 10 Nov 2026 · Tue 10 Nov 2026 · 3:00 PM ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fDay = (iso) => (iso ? `${iso.slice(8, 10)} ${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : '—');
export const fWeek = (iso) => (iso ? `${DAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()].slice(0, 3)} ${fDay(iso)}` : '—');
export const fShort = (iso) => fDay(iso).slice(0, 6);
export const fTime = (t) => {
  if (!t) return '—';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
export const fStamp = (iso) => (iso ? `${fDay(iso.slice(0, 10))}, ${fTime(iso.slice(11, 16))}` : '—');

/* ---------- paths ---------- */
const enc = encodeURIComponent;
export const calPath = {
  home: (tab = 'calendars', area) => `${CAL_SECTIONS.find((x) => x.tab === tab).to}${area ? `?area=${area}` : ''}`,
  add: `${CAL_BASE}/add`,
  view: (code, area) => `${CAL_BASE}/view/${enc(code)}${area ? `?area=${area}` : ''}`,
  edit: (code) => `${CAL_BASE}/view/${enc(code)}/edit`,
  retire: (code) => `${CAL_BASE}/view/${enc(code)}/retire`,
  load: (code) => `${CAL_BASE}/view/${enc(code)}/load`,
  ruleAdd: (code) => `${CAL_BASE}/view/${enc(code)}/rules/add`,
  rule: (code, id, end) => `${CAL_BASE}/view/${enc(code)}/rules/${id}${end ? '?end=1' : ''}`,
  declare: (calendar, date) => `${CAL_BASE}/holidays/declare${calendar ? `?calendar=${enc(calendar)}${date ? `&date=${date}` : ''}` : ''}`,
  confirm: (id) => `${CAL_BASE}/holidays/${id}/confirm`,
  withdraw: (id) => `${CAL_BASE}/holidays/${id}/withdraw`,
  feed: `${CAL_BASE}/holidays/import`,
  cutAdd: (code) => `${CAL_BASE}/cut-offs/add${code ? `?code=${code}` : ''}`,
  cutChange: (id) => `${CAL_BASE}/cut-offs/${id}/change`,
  cutOverride: (id) => `${CAL_BASE}/cut-offs/${id}/override`,
  placeAdd: `${CAL_BASE}/places/add`,
  placeEdit: (id) => `${CAL_BASE}/places/${enc(id)}/change`,
  lock: (id) => `${CAL_BASE}/periods/${id}/lock`,
  policy: (id) => `${CAL_BASE}/policies/${id}/change`,
  approval: (ref) => `${CAL_BASE}/approvals/${ref}`,
};
