/*
 * Field label helpers (16 Dec 2026).
 * - expandAcronyms: short codes on a form carry their meaning in brackets — "TOD" reads "TOD (Today)" (17 Dec 2026: only
 *   the short day and currency codes, not FX, IFRS and other well-known acronyms).
 * - describeField: a short, plain-words explanation for any field label, used by the ⓘ that every form field
 *   now has (AutoFieldInfo). A field's own `info` text always wins; this only fills the gaps.
 */

// Only the short codes people may not read at once carry their meaning in brackets (17 Dec 2026, the user: "not
// everything"): the value-date and day-boundary codes (TOD reads "TOD (Today)") and the currency shorthands. Well-known
// acronyms (FX, MM, IFRS, FVOCI, NIBOR, SWIFT…) stay as they are, with no long meaning after them.
export const ACRONYMS = {
  TOD: 'Today',
  TOM: 'Tomorrow',
  SOD: 'Start of Day',
  BOD: 'Beginning of Day',
  EOD: 'End of Day',
  COB: 'Close of Business',
  EOM: 'End of Month',
  EOY: 'End of Year',
  CCY: 'Currency',
  FCY: 'Foreign Currency',
  LCY: 'Local Currency',
};

const ACR_RE = new RegExp(`(?<![\\w/.\\-&])(${Object.keys(ACRONYMS).join('|')})(?![\\w/\\-&]|\\.\\w)(?!\\s*\\()`, 'g');

// "EOD Run Date" → "EOD (End of Day) Run Date". Each acronym once per text; skipped when the meaning is already there.
export function expandAcronyms(text) {
  if (typeof text !== 'string' || !text) return text;
  const seen = new Set();
  const lower = text.toLowerCase();
  return text.replace(ACR_RE, (m, _g, at) => {
    const full = ACRONYMS[m];
    // never inside brackets already ("IFRS (IFRS 9)", "(UTC+01:00)") or glued to a sign ("UTC+1")
    const open = (text.slice(0, at).match(/\(/g) || []).length - (text.slice(0, at).match(/\)/g) || []).length;
    if (seen.has(m) || open > 0 || /^[+:]/.test(text.slice(at + m.length)) || lower.includes(full.toLowerCase())) return m;
    seen.add(m);
    return `${m} (${full})`;
  });
}

// A dropdown's options with their acronyms spelled out (only the shown text; values stay as they are)
export const expandOptions = (options) => (Array.isArray(options) ? options.map((o) => (o && typeof o === 'object' && typeof o.label === 'string' ? { ...o, label: expandAcronyms(o.label) } : o)) : options);

/* ---------------- plain-words field explanations ---------------- */

const norm = (label) =>
  String(label ?? '')
    .replace(/\*/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/\s*\((optional|auto|[A-Z][^)]*)\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

// exact labels (normalised) → what the field means, in a sentence or two
const EXACT = {
  name: 'The name people see for this record in lists, searches and reports.',
  'full name': 'The person’s full name as it should appear on records and messages.',
  'first name': 'The person’s first (given) name.',
  'last name': 'The person’s last (family) name.',
  'short name': 'A shorter name used where space is tight, such as tables and tickets.',
  'display name': 'The name shown on screen for this record.',
  code: 'A short unique code for this record. Egora uses it to find and link the record, so it cannot repeat.',
  description: 'A plain-words summary of what this is and what it is for.',
  title: 'The heading people see for this item.',
  status: 'Whether this record is in use. Only active records can be picked elsewhere in Egora.',
  active: 'Turn on to keep this in use; turn off to stop it being picked or applied.',
  type: 'The kind of record this is. It decides which rules and fields apply.',
  kind: 'The kind of item this is. It decides how Egora treats it.',
  category: 'The group this belongs to, used to sort and filter.',
  classification: 'The class this belongs to, used for reporting and rules.',
  reason: 'Why this is being done. It is kept in the history so others can see the reason.',
  why: 'Why this is being done, in a short sentence. It is kept in the history.',
  comment: 'Any remark you want to keep with this record.',
  comments: 'Any remark you want to keep with this record.',
  note: 'A short note kept with this record for others to read.',
  notes: 'Short notes kept with this record for others to read.',
  narrative: 'Free text that travels with the transaction or message.',
  currency: 'The currency this applies to, chosen from the currencies set up in Static Data.',
  'base currency': 'The main currency the figures are kept and reported in.',
  'quote currency': 'The second currency of a pair — the one the price is quoted in.',
  'reporting currency': 'The currency used when results are reported to management and regulators.',
  'functional currency': 'The currency of the main economy the entity works in; its books are kept in it.',
  'risk currency': 'The currency whose price moves create the risk being measured.',
  'default currency': 'The currency picked for you when you start a new record.',
  'account currency': 'The currency the account holds money in.',
  country: 'The country this belongs to or is based in.',
  'country / nationality': 'The country the person or company comes from.',
  city: 'The city of the address.',
  state: 'The state or region of the address.',
  address: 'The street address.',
  'zip code': 'The postal code of the address.',
  phone: 'The phone number to reach them.',
  email: 'The email address Egora uses to reach them.',
  'e-mail': 'The email address Egora uses to reach them.',
  'legal entity': 'The company or bank this record belongs to.',
  'processing org': 'The bank entity that owns and processes the deal in its books.',
  counterparty: 'The customer or bank on the other side of the deal.',
  'trade counterparty': 'The customer or bank on the other side of the trade.',
  customer: 'The customer this applies to.',
  product: 'The treasury product this applies to, such as a placement, a bond or an FX deal.',
  products: 'The treasury products this applies to.',
  'product type': 'The family of products this belongs to.',
  'effective date': 'The date this starts to apply. Before it, the old values are used.',
  'effective from': 'The first day this applies. Before it, the old values are used.',
  'effective to': 'The last day this applies. After it, Egora stops using it.',
  'valid from': 'The first day this is valid.',
  'valid to': 'The last day this is valid.',
  'active from': 'The first day this is in use.',
  'active to': 'The last day this is in use.',
  'value date': 'The date the money actually changes hands.',
  'trade date': 'The date the deal was agreed.',
  'maturity date': 'The date the deal ends and the final payment is made.',
  'business date': 'The bank’s working date in Egora. Deals and postings are dated with it.',
  'run date': 'The business date this run is for.',
  tenor: 'How long the deal runs, such as 1 week or 3 months.',
  term: 'How long the deal runs.',
  'spot days': 'How many business days after the trade date a spot deal settles — usually 2.',
  'day count': 'How days are counted when interest is worked out, such as ACT/360 or ACT/365.',
  'business day convention': 'What happens when a date falls on a weekend or holiday — move it forward, back, or keep it.',
  'holiday calendar': 'The calendar of non-working days. Egora skips these days when it works out dates.',
  'holiday calendars': 'The calendars of non-working days. Egora skips these days when it works out dates.',
  calendar: 'The calendar of working and non-working days used to work out dates.',
  'time zone': 'The local time zone used for cut-off times and schedules.',
  'settlement method': 'How the money moves when the deal settles, such as SWIFT, local transfer or internal account.',
  'settlement cut-off': 'The latest time in the day a payment can be sent for same-day settlement.',
  'trading cut-off': 'The latest time in the day new deals can be booked for today.',
  'cut-off time': 'The latest time in the day this can be done; after it, it moves to the next business day.',
  rounding: 'How amounts are rounded — up, down or to the nearest.',
  decimals: 'How many digits are kept after the decimal point.',
  'decimal places': 'How many digits are kept after the decimal point.',
  'rate decimals': 'How many digits after the decimal point a rate keeps.',
  'pay/rec': 'Whether the bank pays or receives this leg.',
  side: 'Whether the bank buys or sells.',
  'booking method': 'How the deal is booked — by hand, from a file or from another system.',
  'basis point': 'One hundredth of one percent (0.01%). Used to state small rate changes.',
  'point value': 'How much one point of price movement is worth in money.',
  benchmark: 'The reference rate this one follows, such as SOFR or NIBOR.',
  spread: 'The extra margin added on top of the base rate.',
  'spread (%)': 'The extra margin, in percent, added on top of the base rate.',
  rate: 'The interest or exchange rate used for this.',
  'rate (%)': 'The interest rate, in percent per year.',
  'rate type': 'The kind of rate, such as fixed or floating.',
  amount: 'The amount of money, in the record’s currency.',
  'limit amount': 'The most exposure allowed under this limit.',
  'threshold amount': 'The amount above which this rule takes effect.',
  frequency: 'How often this happens, such as monthly or quarterly.',
  priority: 'Which one wins when more than one applies — the higher priority is used first.',
  owner: 'The person responsible for this record.',
  role: 'The job role that decides what a user can see and do.',
  'role(s)': 'The job roles that decide what a user can see and do.',
  user: 'The person this applies to.',
  username: 'The name the person uses to sign in.',
  dealer: 'The dealer who booked the deal.',
  branch: 'The bank branch this belongs to.',
  'home branch': 'The branch where the customer’s main relationship sits.',
  'servicing branch': 'The branch that serves this customer day to day.',
  'relationship manager': 'The bank officer who looks after this customer.',
  account: 'The account money is taken from or paid into.',
  'account type': 'The kind of account, such as current, nostro or settlement.',
  'account name': 'The name the account is held in.',
  'account number': 'The number that identifies the account.',
  'gl account': 'The general ledger account the amounts are posted to.',
  'core banking acct. no.': 'The account number in the bank’s core banking system.',
  template: 'The saved pattern this is built from.',
  'message type': 'The kind of SWIFT message, such as MT300 for an FX confirmation.',
  source: 'Where this value comes from.',
  version: 'Which version of the record this is. A new version is made each time it changes.',
  reference: 'The reference that identifies this item and links it to other records.',
  'external reference': 'The reference used by the outside party or system.',
  'iso code': 'The international standard code for this item.',
  'unique id': 'A number that identifies this record and never repeats.',
  id: 'A number that identifies this record and never repeats.',
  parent: 'The record this one sits under.',
  search: 'Type a name or code to find a record.',
  language: 'The language messages are written in.',
  channel: 'How the message is sent, such as email, SMS or in-app.',
  channels: 'The ways the message can be sent, such as email, SMS or in-app.',
  subject: 'The subject line of the message.',
  recipients: 'Who receives the message.',
  event: 'The business event that triggers this.',
  'event type': 'The kind of business event, such as a new deal or a payment.',
  trigger: 'What starts this off.',
  rule: 'The rule this follows.',
  'limit type': 'The kind of limit, such as a counterparty or a dealer limit.',
  unit: 'The unit the value is measured in.',
  value: 'The value to use.',
  period: 'The span of time this covers.',
  day: 'The day this falls on.',
  month: 'The month this falls in.',
  hours: 'A number of hours.',
  gateway: 'The connection the message travels through.',
  evidence: 'A document that backs up the change.',
  holiday: 'A day the market or bank is closed.',
  'holiday name': 'The name of the holiday, such as Christmas Day.',
  'legal entity type': 'The kind of company, such as bank, corporate or fund.',
  'data class': 'How sensitive the data is, which decides who may see it.',
  'static data filter': 'A saved filter that picks which records this applies to.',
  'transfer type': 'The kind of money transfer, such as principal or interest.',
  'financial center': 'The city whose market hours and holidays apply.',
  'last closing date': 'The last business date that was closed.',
  'audit filter': 'A saved filter that picks which changes are recorded in the audit trail.',
  netting: 'Whether payments in the same currency on the same day are combined into one.',
  'netting type': 'How payments are combined into one before they are sent.',
  'confirmation method': 'How the deal is confirmed with the counterparty — by email or SWIFT.',
};

const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const stem = (l, word) => l.replace(new RegExp(`\\s*\\b${word}\\b\\s*`, 'i'), ' ').trim();

// patterns, tried in order when there is no exact match; l is the normalised label, raw the label as shown
const PATTERNS = [
  [/(^|\s)(reason|why)\b/, () => 'Why this is being done, in a short sentence. It is kept in the history so others can see why.'],
  [/comment|remark|\bnote\b/, () => 'Any remark you want to keep with this record.'],
  [/description/, () => 'A plain-words summary of what this is and what it is for.'],
  [/e-?mail/, () => 'The email address used for this.'],
  [/phone|mobile/, () => 'The phone number used for this.'],
  [/password/, () => 'A secret word used to sign in. Keep it private.'],
  [/effective|valid from|active from|takes effect|go-?live|goes live|start/, () => 'When this starts to apply.'],
  [/expir|valid to|active to|\bend\b|until/, () => 'When this stops applying.'],
  [/cut-?off/, () => 'The latest time in the day this can be done; after it, it moves to the next business day.'],
  [/date\/time|date & time/, () => 'The date and time this happened.'],
  [/\bdates?\b/, (l) => {
    const s = stem(l, 'dates?');
    if (/^(from|start)$/.test(s)) return 'The first date of the range.';
    if (/^(to|end)$/.test(s)) return 'The last date of the range.';
    return s ? `The date of the ${s}.` : 'The date this applies to.';
  }],
  [/\btime\b|\bat\b$|clock/, () => 'The time of day for this, in the bank’s time zone.'],
  [/currency|\bccy\b/, () => 'The currency this applies to.'],
  [/%|percent|tolerance|share/, () => 'A percentage used for this. Enter it as a number, for example 5 for 5%.'],
  [/\brate\b|spread|yield|fixing/, () => 'The rate used for this, in percent.'],
  [/amount|\bcap\b|budget|threshold|\blimit\b|balance|value\b/, () => 'An amount of money or a value used for this.'],
  [/\b(days?|weeks?|months?|years?|hours?|minutes?|min|tenors?|window|wait)\b|\(s\)/, () => 'A length of time used for this.'],
  [/count|number of|attempts|retries|size|length|batches|minimum|maximum|max\b|min\b/, () => 'A number that sets how many or how much.'],
  [/\bcode\b/, (l) => `A short code that identifies the ${stem(l, 'code') || 'record'}. It is used to find and link it.`],
  [/\bname\b/, (l) => `The name of the ${stem(l, 'name') || 'record'}, as people will see it.`],
  [/\bid\b|identifier|reference|\bref\b|\bno\.?$|number/, () => 'The reference that identifies this and links it to other records.'],
  [/status|state\b/, () => 'The stage this record is at.'],
  [/^(is|allow|enable|include|show|send|track|require|use|auto|can|mark|stop|hold|apply|business days only|controlled|sandbox|acknowledg)/, (l) => (/^(allow|enable|include|show|send|track|require|use|stop|hold|apply|mark)\b/.test(l) ? `Turn this on to ${l}.` : 'Turn this on to use it; turn it off to leave it out.')],
  [/\b(type|kind|class|category|family|group|segment)\b/, (l) => `The kind of ${stem(l, '(type|kind|class|category|family|group|segment)') || 'item'}. It decides which rules apply.`],
  [/method|mode|convention|basis|policy|how\b/, () => 'How this is done. Egora follows the choice when it processes the record.'],
  [/frequency|how often|schedule/, () => 'How often this happens.'],
  [/account|\bgl\b|ledger/, () => 'The account used for this.'],
  [/branch/, () => 'The bank branch this belongs to.'],
  [/country|nationality/, () => 'The country this belongs to.'],
  [/address|city|zip|postal/, () => 'Part of the postal address.'],
  [/calendar|holiday/, () => 'The calendar of non-working days used to work out dates.'],
  [/counterparty|customer|client|beneficiary/, () => 'The customer or bank on the other side.'],
  [/legal entity|processing org|entity|bank\b/, () => 'The company or bank this applies to.'],
  [/product/, () => 'The treasury product this applies to.'],
  [/book/, () => 'The book (portfolio) the deals are kept in.'],
  [/approver|owner|user|dealer|trader|by$|assign|person|manager|escalat|recipient|send to|members|audience|role/, () => 'The person or role this involves.'],
  [/template/, () => 'The saved pattern this is built from.'],
  [/channel/, () => 'How the message is sent.'],
  [/message|subject|prompt|text|title|heading/, () => 'The words people will see.'],
  [/event|trigger/, () => 'The business event that starts this.'],
  [/rule|condition|filter|formula|operator|match/, () => 'The rule that decides when this applies.'],
  [/priority|order|sort|level|tier|sequence/, () => 'Its place in the order; lower comes first.'],
  [/source|supplied|feed|vendor|system/, () => 'Where this comes from.'],
  [/version/, () => 'Which version is used.'],
  [/action/, () => 'What Egora does.'],
];

export function describeField(label) {
  const l = norm(label);
  if (!l || l.length > 80) return '';
  if (EXACT[l]) return EXACT[l];
  for (const [re, fn] of PATTERNS) if (re.test(l)) return fn(l);
  return `The ${lc(l)} for this record.`;
}
