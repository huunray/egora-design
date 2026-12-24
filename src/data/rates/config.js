// Rates — its own sidebar module (Rate Engine Build Blueprint, 3 Dec 2026; under Static Data › Rate Engine until 7 Dec 2026):
// addresses, sub-menu, wording and formatting.
export const RATE_BASE = '/rates';
// its address until 7 Dec 2026; App forwards it here
export const OLD_RATE_BASE = '/static-data/rate-engine';

// its sub-menu: one page each. `title` is the page heading when it differs from the menu label
export const RATE_SECTIONS = [
  { tab: 'fixings', seg: 'fixings', label: 'Fixings', title: 'Fixing Desk' },
  { tab: 'types', seg: 'rate-types', label: 'Rate Types' },
  { tab: 'board', seg: 'board-rates', label: 'Board Rates', title: 'Board Rates & Quotes' },
  { tab: 'history', seg: 'history', label: 'History & Lookup' },
  { tab: 'exceptions', seg: 'exceptions', label: 'Exceptions' },
].map((x) => ({ ...x, to: `${RATE_BASE}/${x.seg}` }));

// the sources page lives under Configuration › Rate Sources (8 Dec 2026; was Rates › Sources); App forwards the old address
export const RATE_SOURCES_PATH = '/configuration/rate-sources';
export const OLD_RATE_SOURCES_PATH = `${RATE_BASE}/sources`;

export function rateSectionAt(pathname) {
  if (pathname === RATE_BASE) return RATE_SECTIONS[0];
  if (!pathname.startsWith(`${RATE_BASE}/`)) return null;
  const seg = pathname.slice(RATE_BASE.length + 1).split('/')[0];
  return RATE_SECTIONS.find((x) => x.seg === seg) ?? null;
}

const at = (seg) => `${RATE_BASE}/${seg}`;
export const ratePath = {
  fixing: (id) => `${at('fixings')}?fixing=${encodeURIComponent(id)}`,
  type: (key) => `${at('rate-types')}/${encodeURIComponent(key)}`,
  newType: () => `${at('rate-types')}/new`,
  board: (id) => `${at('board-rates')}?version=${encodeURIComponent(id)}`,
  history: (inst) => `${at('history')}?inst=${encodeURIComponent(inst)}`,
  exception: (id) => `${at('exceptions')}?exception=${encodeURIComponent(id)}`,
  sources: () => RATE_SOURCES_PATH,
};

/* ---------- wording ---------- */
export const FAMILIES = ['FX fixing', 'Interest benchmark', 'Policy rate', 'Regulatory rate', 'Derived'];
export const METHODS = {
  PRIMARY: { label: 'Primary with fallback', note: 'The first source in order with a valid quote; the others are still compared with it.' },
  MEDIAN: { label: 'Median', note: 'The middle of the valid quotes; no single source is the authority.' },
  AVERAGE: { label: 'Average', note: 'The mean of the valid quotes.' },
  MANUAL: { label: 'Manual', note: 'Entered by a person with evidence, then approved.' },
};
export const FIXING_STATUS = {
  EXPECTED: ['Expected', 'slate'],
  COLLECTED: ['Ready to publish', 'blue'],
  PENDING_APPROVAL: ['Pending approval', 'amber'],
  PUBLISHED: ['Published', 'green'],
  MISSING: ['Missing', 'red'],
  CARRIED: ['Carried', 'purple'],
  SUPERSEDED: ['Superseded', 'slate'],
};
export const ANSWER = {
  FINAL: ['Final', 'green'],
  CARRIED: ['Carried', 'purple'],
  PROVISIONAL: ['Provisional', 'amber'],
  PREVIOUS: ['Previous', 'blue'],
  MISSING: ['Missing', 'red'],
};
// how each source is behaving (§12.3), one status per source
export const SOURCE_STATE = { healthy: ['Healthy', 'green'], down: ['Down', 'red'], stale: ['Stale quotes', 'amber'], wrong: ['Wrong values', 'amber'] };
export const QUOTE_STATUS = { VALID: ['Valid', 'green'], CONSUMED: ['Consumed', 'blue'], EXPIRED: ['Expired', 'slate'] };
export const BOARD_STATUS = { 'In force': 'green', 'Pending approval': 'amber', Superseded: 'slate', Declined: 'slate' };
export const TYPE_STATUS = { Active: 'green', 'Pending approval': 'amber', 'Active · change pending': 'amber', Draft: 'slate', Retired: 'slate' };
export const EXC_CLASS = { BLOCKING: ['Blocking', 'red'], WARNING: ['Warning', 'amber'], INFO: ['Info', 'blue'] };
export const EXC_STATUS = { OPEN: ['Open', 'red'], ACKNOWLEDGED: ['Acknowledged', 'amber'], RESOLVED: ['Resolved', 'green'] };

// §13.2 — the catalogue. `age` is how long (minutes) an exception may stay open before its age turns red
export const EXC_TYPES = {
  RATE_FIXING_MISSED: { label: 'Fixing missed', age: 30 },
  RATE_SOURCE_DISCREPANCY: { label: 'Source discrepancy', age: 60 },
  RATE_TOLERANCE_BREACH: { label: 'Tolerance breach', age: 60 },
  RATE_CHECK_FAILED: { label: 'Check failed', age: 60 },
  RATE_SOURCE_DOWN: { label: 'Source down', age: 120 },
  RATE_CORRECTED: { label: 'Corrected', age: null },
  RATE_STALE: { label: 'Stale', age: 60 },
  RATE_MAPPING_MISSING: { label: 'Mapping missing', age: 240 },
};

// §6.3 — what a correction affects, in Egora's modules
export const IMPACT = {
  'IR.NIBOR:3M': ['Accruals — floating-rate components that reset on this fixing: recompute and compare', 'Derived rate IR.PENALTY.NGN for the date'],
  'FX.USDNGN.CLOSE': ['Revaluation of USD balances for the date', 'Board-rate mid for the next version', 'Derived rates EUR/NGN and GBP/NGN for the date', 'Charges (export levy) computed at the date’s rate'],
  'FX.EURUSD.CLOSE': ['Derived rate EUR/NGN for the date', 'Revaluation of EUR balances'],
  'FX.GBPUSD.CLOSE': ['Derived rate GBP/NGN for the date'],
};
export const impactOf = (inst) => IMPACT[inst] ?? ['Modules that used this fixing, listed from their own records'];

/* ---------- formatting ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const parse = (iso) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
export const fDay = (iso) => (iso ? `${DOW[parse(iso).getUTCDay()]} ${+iso.slice(8, 10)} ${MON[+iso.slice(5, 7) - 1]}` : '—');
export const fDate = (iso) => (iso ? `${+iso.slice(8, 10)} ${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : '—');
export const fHm = (min) => (min == null ? '—' : `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);
// 'YYYY-MM-DDTHH:MM' → 'Thu 26 Nov 10:30'
export const fStamp = (s) => (s ? `${fDay(s.slice(0, 10))} ${s.slice(11, 16)}` : '—');
export const fVal = (v, dp = 2) => (v == null ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }));
export const fPct = (v, dp = 2) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(dp)}%`);
export const fMoney = (v) => Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fDuration = (min) => {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
  return `${Math.floor(m / 1440)} d`;
};
