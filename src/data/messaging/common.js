// Messaging › Financial Messages — shared pieces: our bank, the bank directory, people, the message-type catalogue,
// the code lists (spec §13, word for word), the character and BIC rules (§11 R1, R4) and the time / money wording (§3).
// Every area store (gpi.js, productMap.js, incoming.js, outgoing.js) builds on these. Demo times are worked out from
// the real clock, so waiting times and alerts always read as live.
import { OUR_BIC } from '../../config/dealFamilies.js';
import { CURRENT_USER } from '../mockData.js';

/* ---------- us ---------- */

export const OUR_BANK = { bic: OUR_BIC, name: 'Meristem Securities Limited', short: 'Meristem', city: 'Lagos', country: 'NG' };

/* ---------- the bank directory (BIC, name, city, on gpi, RMA in place) ---------- */

export const BANKS = [
  { bic: 'CBNINGLA', name: 'Central Bank of Nigeria', city: 'Abuja', country: 'NG', onGpi: false },
  { bic: 'ZEIBNGLA', name: 'Zenith Bank Plc', city: 'Lagos', country: 'NG', onGpi: true },
  { bic: 'ABNGNGLA', name: 'Access Bank Plc', city: 'Lagos', country: 'NG', onGpi: true },
  { bic: 'GTBINGLA', name: 'Guaranty Trust Bank Ltd', city: 'Lagos', country: 'NG', onGpi: true },
  { bic: 'FBNINGLA', name: 'First Bank of Nigeria Ltd', city: 'Lagos', country: 'NG', onGpi: true },
  { bic: 'UNAFNGLA', name: 'United Bank for Africa Plc', city: 'Lagos', country: 'NG', onGpi: true },
  { bic: 'SBICNGLX', name: 'Stanbic IBTC Bank Plc', city: 'Lagos', country: 'NG', onGpi: true },
  { bic: 'FIDTNGLA', name: 'Fidelity Bank Plc', city: 'Lagos', country: 'NG', onGpi: false },
  { bic: 'ECOCNGLA', name: 'Ecobank Nigeria Ltd', city: 'Lagos', country: 'NG', onGpi: true },
  { bic: 'CHASUS33', name: 'JPMorgan Chase Bank, N.A.', city: 'New York', country: 'US', onGpi: true, nostro: 'USD' },
  { bic: 'CITIUS33', name: 'Citibank N.A.', city: 'New York', country: 'US', onGpi: true },
  { bic: 'DEUTDEFF', name: 'Deutsche Bank AG', city: 'Frankfurt', country: 'DE', onGpi: true, nostro: 'EUR' },
  { bic: 'SCBLGB2L', name: 'Standard Chartered Bank', city: 'London', country: 'GB', onGpi: true, nostro: 'GBP' },
  { bic: 'BARCGB22', name: 'Barclays Bank plc', city: 'London', country: 'GB', onGpi: true },
  { bic: 'MIDLGB22', name: 'HSBC Bank plc', city: 'London', country: 'GB', onGpi: true },
  { bic: 'BNPAFRPP', name: 'BNP Paribas SA', city: 'Paris', country: 'FR', onGpi: true },
  { bic: 'COBADEFF', name: 'Commerzbank AG', city: 'Frankfurt', country: 'DE', onGpi: true },
  { bic: 'INGBNL2A', name: 'ING Bank N.V.', city: 'Amsterdam', country: 'NL', onGpi: true },
  { bic: 'BSCHESMM', name: 'Banco Santander SA', city: 'Madrid', country: 'ES', onGpi: false },
  { bic: 'SBZAZAJJ', name: 'The Standard Bank of South Africa', city: 'Johannesburg', country: 'ZA', onGpi: true },
  { bic: 'CSDNNGLA', name: 'Central Securities Clearing System (CSCS)', city: 'Lagos', country: 'NG', onGpi: false },
];

// "MERINGLAXXX" and "MERINGLA" are the same bank
const base8 = (bic = '') => String(bic).toUpperCase().slice(0, 8);
export const bankByBic = (bic) => (base8(bic) === base8(OUR_BANK.bic) ? { ...OUR_BANK, onGpi: true } : BANKS.find((b) => b.bic === base8(bic)) ?? null);
export const bankName = (bic) => bankByBic(bic)?.name ?? bic;
// the nostro correspondent for a currency (incoming funds arrive there first)
export const NOSTROS = { USD: 'CHASUS33', EUR: 'DEUTDEFF', GBP: 'SCBLGB2L' };

/* ---------- people (makers, checkers, supervisors) ---------- */

export const PEOPLE = {
  me: CURRENT_USER.name,
  maker: 'Ngozi Okafor', // Treasury Ops Maker
  checker: 'Femi Adewale', // Treasury Ops Checker
  checker2: 'Grace Williams', // second approver for dual control
  supervisor: 'Omotoyosi Iodeyeyiwa', // Payments Supervisor
  settlements: 'Sarah Ojomo', // Settlements Maker
  setupAdmin: 'Chinedu Okafor', // Messaging setup admin
  it: 'John Doe', // IT / messaging support
};
export const ROLE_OF = {
  'Ngozi Okafor': 'Treasury Ops Maker',
  'Femi Adewale': 'Treasury Ops Checker',
  'Grace Williams': 'Treasury Ops Checker',
  'Omotoyosi Iodeyeyiwa': 'Payments Supervisor',
  'Sarah Ojomo': 'Settlements Maker',
  'Chinedu Okafor': 'Messaging Setup Admin',
  'John Doe': 'IT Support',
};

/* ---------- message types (treasury) ---------- */

// group: the builder's groups (§13, with "Instrument messages" called "Deal messages" here)
export const BUILDER_GROUPS = ['Free format and queries', 'Answers to another bank', 'Deal messages', 'Payments (ISO 20022)'];

/**
 * code, name, group (builder), sentBy (who normally sends it, shown in the builder), mx (ISO 20022),
 * pair (the MT ⇄ MX twin), payment (gets a UETR), retired (only offered as the MT side of a pair).
 */
export const MESSAGE_TYPES = [
  { code: 'MT199', name: 'Free format message (customer)', group: 'Free format and queries', sentBy: 'Payments operations · Query' },
  { code: 'MT299', name: 'Free format message (bank transfer)', group: 'Free format and queries', sentBy: 'Treasury operations · Query' },
  { code: 'MT399', name: 'Free format message (treasury)', group: 'Free format and queries', sentBy: 'Treasury operations · Query' },
  { code: 'MT999', name: 'Free format message (general)', group: 'Free format and queries', sentBy: 'Any desk · General' },
  { code: 'camt.110', name: 'Investigation request', group: 'Free format and queries', sentBy: 'GPI Tracker · Query', mx: true },
  { code: 'MT192', name: 'Request for cancellation', group: 'Answers to another bank', sentBy: 'GPI Tracker · Recall', pair: 'camt.056', retired: true },
  { code: 'camt.056', name: 'Payment cancellation request', group: 'Answers to another bank', sentBy: 'GPI Tracker · Recall', mx: true, pair: 'MT192' },
  { code: 'MT196', name: 'Answers', group: 'Answers to another bank', sentBy: 'GPI Tracker · Recall answer', pair: 'camt.029', retired: true },
  { code: 'camt.029', name: 'Resolution of investigation', group: 'Answers to another bank', sentBy: 'GPI Tracker · Recall answer', mx: true, pair: 'MT196' },
  { code: 'MT296', name: 'Answers (treasury)', group: 'Answers to another bank', sentBy: 'Treasury operations · Answer' },
  { code: 'MT300', name: 'Foreign exchange confirmation', group: 'Deal messages', sentBy: 'FX deal workflow · Confirm' },
  { code: 'MT320', name: 'Fixed loan / deposit confirmation', group: 'Deal messages', sentBy: 'Money market workflow · Confirm' },
  { code: 'MT330', name: 'Call / notice loan / deposit confirmation', group: 'Deal messages', sentBy: 'Call deposit workflow · Confirm' },
  { code: 'MT210', name: 'Notice to receive', group: 'Deal messages', sentBy: 'Settlement workflow · Notice' },
  { code: 'MT518', name: 'Market-side securities trade confirmation', group: 'Deal messages', sentBy: 'Fixed income workflow · Confirm' },
  { code: 'MT541', name: 'Receive against payment', group: 'Deal messages', sentBy: 'Fixed income workflow · Settle' },
  { code: 'MT543', name: 'Deliver against payment', group: 'Deal messages', sentBy: 'Fixed income workflow · Settle' },
  { code: 'sese.023', name: 'Securities settlement transaction instruction', group: 'Deal messages', sentBy: 'Fixed income workflow · Settle', mx: true },
  { code: 'MT103', name: 'Single customer credit transfer', group: 'Payments (ISO 20022)', sentBy: 'FX deal workflow · Customer payment', pair: 'pacs.008', payment: true, retired: true },
  { code: 'pacs.008', name: 'FI to FI customer credit transfer', group: 'Payments (ISO 20022)', sentBy: 'FX deal workflow · Customer payment', mx: true, pair: 'MT103', payment: true },
  { code: 'MT202', name: 'General financial institution transfer', group: 'Payments (ISO 20022)', sentBy: 'Settlement workflow · Pay', pair: 'pacs.009', payment: true, retired: true },
  { code: 'pacs.009', name: 'FI to FI credit transfer', group: 'Payments (ISO 20022)', sentBy: 'Settlement workflow · Pay', mx: true, pair: 'MT202', payment: true },
  // received only (incoming)
  { code: 'MT910', name: 'Confirmation of credit', incoming: true, pair: 'camt.054' },
  { code: 'camt.054', name: 'Bank to customer debit / credit notification', incoming: true, mx: true, pair: 'MT910' },
  { code: 'MT900', name: 'Confirmation of debit', incoming: true },
  { code: 'MT940', name: 'Customer statement', incoming: true, pair: 'camt.053' },
  { code: 'MT950', name: 'Statement message', incoming: true },
  { code: 'camt.053', name: 'Bank to customer statement', incoming: true, mx: true, pair: 'MT940' },
  { code: 'MT545', name: 'Receive against payment confirmation', incoming: true },
  { code: 'MT547', name: 'Deliver against payment confirmation', incoming: true },
  { code: 'pacs.004', name: 'Payment return', incoming: true, mx: true },
];
export const messageType = (code) => MESSAGE_TYPES.find((t) => t.code === code) ?? { code, name: code };
export const messageName = (code) => messageType(code).name;
export const isMx = (code) => Boolean(messageType(code).mx);

/* ---------- code lists (spec §13) ---------- */

export const GPI_REASONS = {
  G000: 'Passed to the next bank, which is on gpi',
  G001: 'Passed to a bank not on gpi; no tracking after it',
  G002: 'Credit may not be the same day',
  G003: 'Waiting for documents from the beneficiary',
  G004: 'Waiting for funds to arrive',
};
export const REJECT_REASONS = {
  AC01: 'Incorrect account number',
  AC03: 'Invalid creditor account number',
  AC04: 'Account closed',
  AC06: 'Account blocked',
  AM04: 'Insufficient funds',
  BE01: 'Beneficiary name does not match the account',
  RR03: 'Missing creditor name or address',
  RR04: 'Regulatory reason',
  MS03: 'Reason not given',
};
export const RECALL_REASONS = {
  DUPL: 'Duplicate payment',
  CUST: 'Customer asked to cancel',
  AC03: 'Wrong beneficiary account',
  AM09: 'Wrong amount',
  CURR: 'Wrong currency',
  AGNT: 'Wrong bank',
  FRAD: 'Suspected fraud',
  TECH: 'Technical problem',
  UPAY: 'Payment not due',
  NARR: 'Other (explain below)',
};
export const NAK_CODES = {
  T47: 'Field 20 has a character or format SWIFT does not allow',
  T13: 'A field is too long for its format',
  T26: 'A field starts or ends with a slash, or has two slashes together',
  H50: 'The receiving bank is not set up in RMA for this message type',
};
export const INTAKE_ISSUES = {
  'Invalid SWIFT message': 'Ask the sender to correct and resend.',
  'Duplicate message': 'Usually safe to close; check the original if the content differs.',
  'Denied by RMA': 'Ask the RMA administrator whether to add this bank.',
  'Not a SWIFT message': 'Check with IT which system sent it.',
};
export const QUERY_TYPES = [
  { value: 'camt.110', label: 'Query · camt.110', name: 'Investigation request (MX, via Swift Case Management)' },
  { value: 'MT199', label: 'Query · MT 199', name: 'Free format' },
  { value: 'MT999', label: 'General · MT 999', name: 'General' },
];
// "G002 — Credit may not be the same day"
export const codeLabel = (list, code) => (list[code] ? `${code} — ${list[code]}` : code);
export const codeOptions = (list) => Object.entries(list).map(([value, label]) => ({ value, label: `${value} — ${label}` }));

/* ---------- rules (spec §11) ---------- */

// R1 character sets: X for most fields; Z (narratives 45A, 46A, 47A, 72, 77J, 79…) adds a few symbols
export const CHARSET_X = /^[a-zA-Z0-9/\-?:().,'+ \r\n]*$/;
export const CHARSET_Z = /^[a-zA-Z0-9/\-?:().,'+ \r\n!"#%&*;<=>_@{]*$/;
// R4 BIC
export const BIC_RE = /^[A-Z]{6}[A-Z2-9][A-NP-Z0-9]([A-Z0-9]{3})?$/;
export const isBic = (s) => BIC_RE.test(String(s ?? '').trim().toUpperCase());

/* ---------- time and money wording (spec §3: "07 Oct 2026 · 9:12 AM", "USD 1,200,000.00") ---------- */

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtStamp = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  const h = d.getHours();
  return `${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]} ${d.getFullYear()} · ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
export const fmtDay = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return `${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]} ${d.getFullYear()}`;
};
export const fmtMoney = (ccy, n) => (n == null ? '—' : `${ccy} ${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
// R14: "1 d 16 h 55 min" (none when either end is missing)
export function elapsed(fromIso, toIso = new Date().toISOString()) {
  if (!fromIso || !toIso) return '';
  let m = Math.max(0, Math.round((new Date(toIso) - new Date(fromIso)) / 60e3));
  const d = Math.floor(m / 1440);
  m -= d * 1440;
  const h = Math.floor(m / 60);
  m -= h * 60;
  return [d && `${d} d`, h && `${h} h`, (m || (!d && !h)) && `${m} min`].filter(Boolean).join(' ');
}
export const minutesSince = (iso, toIso = new Date().toISOString()) => (iso ? (new Date(toIso) - new Date(iso)) / 60e3 : 0);

// demo times: the real clock, so waiting times and alerts read as live
export const ago = (minutes) => new Date(Date.now() - minutes * 60e3).toISOString();
export const hoursAgo = (h) => ago(h * 60);
export const daysAgo = (d, atHour = 9, atMinute = 30) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  t.setHours(atHour, atMinute, 0, 0);
  return t.toISOString();
};

// a repeatable UETR (UUID v4 shape) from a seed
export function uetrFrom(seed) {
  let h = [...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 2166136261);
  const hex = () => {
    h = (h * 1103515245 + 12345) >>> 0;
    return (h >>> 8).toString(16).padStart(6, '0');
  };
  const s = `${hex()}${hex()}${hex()}${hex()}${hex()}${hex()}`.slice(0, 32);
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-4${s.slice(13, 16)}-a${s.slice(17, 20)}-${s.slice(20, 32)}`;
}

// a tiny store: get, set, subscribe — each area store uses one
export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    set: (next) => {
      state = typeof next === 'function' ? next(state) : next;
      listeners.forEach((l) => l());
    },
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}
