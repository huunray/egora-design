// Audit: words, lists and small helpers (AUDIT.md, in Egora terms)
export const AUDIT_BASE = '/audit';
export const auditPath = {
  overview: `${AUDIT_BASE}/overview`,
  explorer: `${AUDIT_BASE}/explorer`,
  entities: `${AUDIT_BASE}/entity-trail`,
  entity: (ref) => `${AUDIT_BASE}/entity-trail/${encodeURIComponent(ref)}`,
  trace: `${AUDIT_BASE}/trace`,
  actors: `${AUDIT_BASE}/actors`,
  actor: (name) => `${AUDIT_BASE}/actors?actor=${encodeURIComponent(name)}`,
  controls: `${AUDIT_BASE}/controls`,
  ledger: `${AUDIT_BASE}/ledger`,
  batch: `${AUDIT_BASE}/batch`,
  integrity: `${AUDIT_BASE}/integrity`,
  changed: (id) => `${AUDIT_BASE}/integrity/${id}`,
  coverage: `${AUDIT_BASE}/coverage`,
  exports: `${AUDIT_BASE}/exports`,
  findings: `${AUDIT_BASE}/findings`,
  finding: (id) => `${AUDIT_BASE}/findings?open=${id}`,
  newFinding: (id) => `${AUDIT_BASE}/findings/new${id ? `?event=${id}` : ''}`,
};

// the 8 classes: stored value → what the screen says
export const CLASSES = { approval: 'Control', transaction: 'Transaction', rule: 'Decision', integration: 'Integration', eod: 'Batch', setup: 'Data change', access: 'Access', system: 'System' };
export const CLASS_OPTIONS = Object.entries(CLASSES).map(([value, label]) => ({ value, label }));

export const ANOMALIES = ['Self-approval', 'After hours', 'Outside the bank network', 'Privileged'];
export const FLAG_TONE = { 'Self-approval': 'red', 'After hours': 'amber', 'Outside the bank network': 'red', Privileged: 'blue', 'Sensitive data viewed': 'amber', 'Full waiver': 'amber', 'Unknown outcome': 'slate', 'Breached limit': 'red', 'Changed after recording': 'red' };
export const FLAG_STATUS_TONE = { 'Not reviewed': 'amber', Reviewed: 'green', 'Finding raised': 'blue', Resolved: 'green' };
export const FINDING_TONE = { 'Waiting for explanation': 'amber', 'Fix agreed': 'amber', Closed: 'green' };
export const SEVERITY_TONE = { High: 'red', Medium: 'amber', Low: 'slate' };
export const FOUR_EYES = { Kept: ['Kept', 'green'], Broken: ['Broken (same person)', 'red'], 'No approval': ['No approval', 'red'], Override: ['Override', 'blue'] };
export const SOD_TONE = { held: 'green', violated: 'red', privileged: 'amber' };

export const OWNERS = ['Head of Operations', 'Treasury Operations', 'Credit', 'Compliance', 'IT Operations', 'Finance'];
export const SEVERITIES = ['High', 'Medium', 'Low'];
export const HIDDEN_REASONS = ['Audit', 'Review', 'Investigation', 'Regulator request'];
export const HOLD_REASONS = ['Litigation', 'Regulatory investigation', 'Internal investigation', 'Fraud review', 'Audit request'];

export const UNKNOWN_LIMIT_MINS = 240;
export const MASK = '••••••';

// the side menu's groups, for the Instruments filter
export const MENU_GROUP = { 'Outright Forwards': 'Operation', 'Processing Cycle': 'Operation', Users: 'Administration', 'Legal Entity': 'Static Data', Limits: 'Configuration', Charges: 'Configuration', 'Business Rules': 'Configuration', 'AI Skills': 'Business Process', Audit: 'Audit' };
const GROUP_ORDER = ['Administration', 'Static Data', 'Configuration', 'Business Process', 'Operation', 'Audit'];
export const byMenu = (a, b) => GROUP_ORDER.indexOf(MENU_GROUP[a]) - GROUP_ORDER.indexOf(MENU_GROUP[b]) || a.localeCompare(b);

/* ---------- coverage: what each module declares it records ---------- */
export const DECLARED = [
  ['Deals', [['deal.capture', 'A deal was captured'], ['deal.submit', 'A deal was submitted for approval'], ['deal.book', 'A deal was booked'], ['deal.amend', 'A deal was amended'], ['deal.settle', 'A deal was settled'], ['deal.mature', 'A deal matured'], ['deal.cancel', 'A deal was cancelled']]],
  ['Posting', [['posting.dispatch', 'A posting was sent to core banking'], ['posting.outcome', 'Core banking answered a posting'], ['posting.reverse', 'A posting was reversed'], ['posting.manual', 'A posting was made by hand']]],
  ['Messaging', [['swift.send', 'A SWIFT message was sent'], ['swift.ack', 'SWIFT acknowledged a message'], ['swift.nack', 'SWIFT refused a message'], ['swift.receive', 'A SWIFT message was received'], ['swift.match', 'A received message was matched']]],
  ['Limits', [['customer.limit.update', 'A counterparty limit was changed'], ['limit.override', 'A limit was overridden'], ['classification.change', 'A credit classification was changed']]],
  ['Charges', [['charge.apply', 'A charge was applied'], ['charge.waive', 'A charge was waived'], ['charge.rate.update', 'A charge rate was changed']]],
  ['Business Process', [['workflow.task.create', 'A task was created'], ['approval.grant', 'An approval was given'], ['approval.reject', 'An approval was refused'], ['task.reassign', 'A task was moved to someone else'], ['proposal.accept', 'A proposal from AI was accepted by a person']]],
  ['Business Rules', [['rules.evaluate', 'A rule was checked'], ['rules.publish', 'A rule was published'], ['rules.release.load', 'A rule package was loaded'], ['kill-switch.activate', 'A kill switch was used'], ['autonomy.change', 'What AI may decide was changed']]],
  ['Exceptions', [['exception.raise', 'An exception was raised'], ['exception.resolve', 'An exception was resolved'], ['exception.defer', 'An exception was put off'], ['eod.override', 'End of Day was overridden']]],
  ['Calendars', [['calendar.date.roll', 'The business date was rolled'], ['holiday.declare', 'A holiday was declared'], ['cutoff.change', 'A cut-off was changed'], ['period.lock', 'A period was locked']]],
  ['Regulatory', [['return.submit', 'A CBN return was submitted'], ['trms.inbound', 'A TRMS message was received'], ['ness.levy.pay', 'The NESS levy was paid'], ['repatriation.record', 'A repatriation was recorded']]],
  ['Authentication', [['user.login', 'Someone signed in'], ['user.login.failed', 'A sign-in failed'], ['user.logout', 'Someone signed out'], ['role.change', 'A role was changed']]],
  ['Accrual Engine', [['accrual.run.complete', 'An accrual run finished'], ['accrual.amend', 'An accrual was amended'], ['accrual.suspend', 'An accrual was suspended']]],
];

export const SAVED_QUERIES = [
  ['Overrides and break-glass, monthly', 'Compliance', '1st of month → CBN return pack'],
  ['SoD violations, weekly', 'Internal Audit', 'Monday 08:00 AM'],
  ['Unknown integration outcomes older than 1 h', 'Operations', 'Hourly → Exceptions'],
  ['Privileged access report', 'IT Support', 'Daily'],
  ['EOD run audit', 'Finance', 'After each EOD'],
];

/* ---------- dates and times (local bank time) ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fDay = (d) => (d ? `${d.slice(8, 10)} ${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : '—');
export const fShort = (d) => `${Number(d.slice(8, 10))} ${MON[Number(d.slice(5, 7)) - 1]}`;
export const fTime = (iso) => {
  const h = Number(iso.slice(11, 13));
  return `${String(h % 12 || 12).padStart(2, '0')}:${iso.slice(14, 16)} ${h < 12 ? 'AM' : 'PM'}`;
};
export const fStamp = (iso) => (iso ? `${fDay(iso)}, ${fTime(iso)}` : '—');
export const fWeekday = (d) => `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${d}T12:00:00`).getDay()]} ${fDay(d)}`;
export function nowIso() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
export function plusDays(n) {
  const d = new Date(Date.now() + n * 864e5);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const minsBetween = (a, b) => Math.max(0, Math.floor((new Date(b) - new Date(a)) / 6e4));
// 24 days 3 h · 1 h 45 min · 12 min
export function fSpan(mins) {
  const days = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (days) return `${days} ${days === 1 ? 'day' : 'days'}${h ? ` ${h} h` : ''}`;
  if (h) return `${h} h${m ? ` ${m} min` : ''}`;
  return `${m} min`;
}
export const fHours = (mins) => `${Math.round(mins / 60)} h`;
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- SHA-256 (the seals) ---------- */
const K = [];
const H0 = [];
for (let n = 2; K.length < 64; n += 1) {
  let prime = true;
  for (let i = 2; i * i <= n; i += 1) if (n % i === 0) prime = false;
  if (!prime) continue;
  const frac = (x) => ((x - Math.floor(x)) * 2 ** 32) | 0;
  if (H0.length < 8) H0.push(frac(Math.sqrt(n)));
  K.push(frac(Math.cbrt(n)));
}
export function sha256(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const bits = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i -= 1) bytes.push(Math.floor(bits / 2 ** (8 * i)) & 0xff);
  const h = [...H0];
  const w = new Array(64);
  const r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < bytes.length; o += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
    for (let i = 16; i < 64; i += 1) {
      const a = w[i - 15];
      const b = w[i - 2];
      w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(b, 17) ^ r(b, 19) ^ (b >>> 10))) | 0;
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i += 1) {
      const t1 = (k + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [k, g, f, e, d, c, b, a] = [g, f, e, (d + t1) | 0, c, b, a, (t1 + t2) | 0];
    }
    [a, b, c, d, e, f, g, k].forEach((v, i) => (h[i] = (h[i] + v) | 0));
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
