// Messaging › Outgoing Messages — what each message type holds and how it is built (spec §8.2, §11 R1–R8):
// the fields per type (tag, Title Case label, required, character set, length / lines, option letters, system fields),
// the checks, the live preview (raw MT blocks 1–4, or MX XML built from the same fields), reading pasted FIN / XML
// back into fields, the receivers' format preferences, and sample values for the demo "Fill sample".
import { BANKS, CHARSET_X, CHARSET_Z, OUR_BANK, RECALL_REASONS, bankByBic, isBic, messageType } from './common.js';

/* ---------- field helpers ---------- */

const req = true;
// kinds: text (single line, max), lines (lines × per), select (choices), date8 (YYYYMMDD), date6 (YYMMDD), date10 (YYYY-MM-DD)
const f = (key, tag, label, o = {}) => ({ key, tag, label, kind: 'text', charset: 'X', ...o });
const AMOUNT_CCY = { pattern: /^[A-Z]{3}\d{1,15},\d{0,2}$/, example: 'USD1000000,00', max: 18 };
const DATE_CCY_AMOUNT = { pattern: /^\d{6}[A-Z]{3}\d{1,15},\d{0,2}$/, example: '261126USD1000000,00', max: 24 };
const RATE = { pattern: /^\d{1,12},\d{0,10}$/, example: '1525,0000', max: 12 };
const PARTY = (o = {}) => ({ options: ['A', 'J'], defaultOpt: 'A', ...o });
const AGENT = (o = {}) => ({ options: ['A', 'D'], defaultOpt: 'A', ...o });
const UETR = f('121', '121', 'Unique End-to-End Transaction Reference (UETR)', { system: true, block3: true });

const REF20 = (label = 'Transaction Reference') => f('20', '20', label, { required: req, max: 16 });
const REF21 = (required = false, label = 'Related Reference') => f('21', '21', label, { required, max: 16 });
const NARR79 = (required = true) => f('79', '79', 'Narrative', { kind: 'lines', lines: 35, per: 50, charset: 'Z', required });
const FREE = (rel21 = false) => [REF20(), REF21(rel21), NARR79()];

/* ---------- the fields of each type ---------- */

const PAY_CUSTOMER = [
  REF20(),
  f('23B', '23B', 'Bank Operation Code', { kind: 'select', choices: ['CRED', 'SPAY', 'SSTD'], required: req }),
  f('32A', '32A', 'Value Date, Currency Code, Amount', { required: req, ...DATE_CCY_AMOUNT }),
  f('33B', '33B', 'Currency, Instructed Amount', { ...AMOUNT_CCY }),
  f('50', '50', 'Ordering Customer', { required: req, options: ['K', 'A', 'F'], defaultOpt: 'F' }),
  f('52', '52', 'Ordering Institution', AGENT()),
  f('57', '57', 'Account With Institution', AGENT({ required: req })),
  f('59', '59', 'Beneficiary Customer', { required: req, options: ['', 'A', 'F'], defaultOpt: 'F' }),
  f('70', '70', 'Remittance Information', { kind: 'lines', lines: 4, per: 35 }),
  f('71A', '71A', 'Details of Charges', { kind: 'select', choices: ['OUR', 'SHA', 'BEN'], required: req }),
  f('72', '72', 'Sender to Receiver Information', { kind: 'lines', lines: 6, per: 35, charset: 'Z' }),
  UETR,
];
const PAY_BANK = [
  REF20(),
  REF21(true),
  f('32A', '32A', 'Value Date, Currency Code, Amount', { required: req, ...DATE_CCY_AMOUNT }),
  f('52', '52', 'Ordering Institution', AGENT()),
  f('53', '53', 'Sender’s Correspondent', AGENT()),
  f('56', '56', 'Intermediary', AGENT()),
  f('57', '57', 'Account With Institution', AGENT()),
  f('58', '58', 'Beneficiary Institution', AGENT({ required: req })),
  f('72', '72', 'Sender to Receiver Information', { kind: 'lines', lines: 6, per: 35, charset: 'Z' }),
  UETR,
];
const FX_MM_HEAD = (events) => [
  f('20', '20', 'Sender’s Reference', { required: req, max: 16, seq: 'A' }),
  f('21', '21', 'Related Reference', { max: 16, seq: 'A' }),
  f('22A', '22A', 'Type of Operation', { kind: 'select', choices: ['NEWT', 'AMND', 'CANC'], required: req, seq: 'A' }),
  f('94A', '94A', 'Scope of Operation', { kind: 'select', choices: ['BILA', 'BROK'], seq: 'A' }),
  ...(events ? [f('22B', '22B', 'Type of Event', { kind: 'select', choices: events, required: req, seq: 'A' })] : []),
  f('22C', '22C', 'Common Reference', { required: req, max: 16, seq: 'A' }),
  f('82', '82', 'Party A', PARTY({ required: req, seq: 'A' })),
  f('87', '87', 'Party B', PARTY({ required: req, seq: 'A' })),
];
const SEC_PRICE = { pattern: /^\d{1,12},\d{0,6}$/, example: '98,750000', max: 15 };
const QTY = { pattern: /^\d{1,15},\d{0,2}$/, example: '500000000,', max: 18 };
const ISIN = { pattern: /^[A-Z]{2}[A-Z0-9]{9}\d$/, example: 'NGFGB0000123', max: 12 };

export const TYPE_FIELDS = {
  MT199: FREE(),
  MT299: FREE(),
  MT399: FREE(),
  MT999: FREE(),
  MT192: [REF20(), REF21(true), f('11S', '11S', 'MT and Date of the Original Message', { kind: 'lines', lines: 2, per: 6, required: req, pattern: /^\d{3}\n\d{6}$/, example: '103⏎261124' }), NARR79(false)],
  MT196: [REF20(), REF21(true), f('76', '76', 'Answers', { kind: 'lines', lines: 6, per: 35, required: req }), f('77A', '77A', 'Narrative', { kind: 'lines', lines: 20, per: 35 }), f('11R', '11R', 'MT and Date of the Original Message', { kind: 'lines', lines: 2, per: 6, pattern: /^\d{3}\n\d{6}$/, example: '192⏎261124' })],
  MT296: [REF20(), REF21(true), f('76', '76', 'Answers', { kind: 'lines', lines: 6, per: 35, required: req }), f('77A', '77A', 'Narrative', { kind: 'lines', lines: 20, per: 35 })],
  'camt.110': [
    f('Id', 'Id', 'Case Identification', { required: req, max: 35 }),
    f('UndrlygUETR', 'UETR', 'Underlying UETR', { required: req, pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/, example: '6b2c…-4…-a…' }),
    f('UndrlygRef', 'InstrId', 'Underlying Reference', { required: req, max: 35 }),
    f('InvstgtnTp', 'InvstgtnTp', 'Investigation Type', { kind: 'select', required: req, choices: ['UTAP', 'RQFI', 'TRAC', 'CNCL'], choiceLabels: { UTAP: 'UTAP – Unable to apply', RQFI: 'RQFI – Request for information', TRAC: 'TRAC – Trace the payment', CNCL: 'CNCL – Status of a cancellation' } }),
    f('Narr', 'AddtlInf', 'Narrative', { kind: 'lines', lines: 6, per: 105, charset: 'Z', required: req }),
  ],
  'camt.056': [
    f('Id', 'Id', 'Case Identification', { required: req, max: 35 }),
    f('OrgnlUETR', 'OrgnlUETR', 'Original UETR', { required: req, pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/ }),
    f('OrgnlMsgNmId', 'OrgnlMsgNmId', 'Original Message', { kind: 'select', required: req, choices: ['pacs.008.001.08', 'pacs.009.001.08'] }),
    f('OrgnlInstrId', 'OrgnlInstrId', 'Original Reference', { required: req, max: 35 }),
    f('Rsn', 'Cd', 'Cancellation Reason', { kind: 'select', required: req, choices: Object.keys(RECALL_REASONS), choiceLabels: Object.fromEntries(Object.entries(RECALL_REASONS).map(([k, v]) => [k, `${k} – ${v}`])) }),
    f('AddtlInf', 'AddtlInf', 'Additional Information', { kind: 'lines', lines: 2, per: 105, charset: 'Z' }),
  ],
  'camt.029': [
    f('Id', 'Id', 'Case Identification', { required: req, max: 35 }),
    f('OrgnlUETR', 'OrgnlUETR', 'Original UETR', { required: req, pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/ }),
    f('Sts', 'Conf', 'Status', { kind: 'select', required: req, choices: ['ACCR', 'RJCR', 'PDCR'], choiceLabels: { ACCR: 'ACCR – Accepted', RJCR: 'RJCR – Rejected', PDCR: 'PDCR – Pending' } }),
    f('Rsn', 'AddtlInf', 'Reason', { kind: 'lines', lines: 2, per: 105, charset: 'Z' }),
  ],
  MT300: [
    ...FX_MM_HEAD(null),
    f('30T', '30T', 'Trade Date', { kind: 'date8', required: req, seq: 'B' }),
    f('30V', '30V', 'Value Date', { kind: 'date8', required: req, seq: 'B' }),
    f('36', '36', 'Exchange Rate', { required: req, seq: 'B', ...RATE }),
    f('32B', '32B', 'Currency, Amount Bought', { required: req, seq: 'B1', ...AMOUNT_CCY }),
    f('57b', '57', 'Receiving Agent (Amount Bought)', AGENT({ required: req, seq: 'B1' })),
    f('33B', '33B', 'Currency, Amount Sold', { required: req, seq: 'B2', ...AMOUNT_CCY }),
    f('57s', '57', 'Receiving Agent (Amount Sold)', AGENT({ required: req, seq: 'B2' })),
    f('72', '72', 'Sender to Receiver Information', { kind: 'lines', lines: 6, per: 35, charset: 'Z', seq: 'C' }),
  ],
  MT320: [
    ...FX_MM_HEAD(['CONF', 'MATU', 'ROLL']),
    f('17R', '17R', 'Party A’s Role', { kind: 'select', required: req, choices: ['L', 'B'], choiceLabels: { L: 'L – Lender', B: 'B – Borrower' }, seq: 'B' }),
    f('30T', '30T', 'Trade Date', { kind: 'date8', required: req, seq: 'B' }),
    f('30V', '30V', 'Value Date', { kind: 'date8', required: req, seq: 'B' }),
    f('30P', '30P', 'Maturity Date', { kind: 'date8', required: req, seq: 'B' }),
    f('32B', '32B', 'Currency and Principal Amount', { required: req, seq: 'B', ...AMOUNT_CCY }),
    f('30X', '30X', 'Next Interest Due Date', { kind: 'date8', seq: 'B' }),
    f('34E', '34E', 'Currency and Interest Amount', { required: req, seq: 'B', pattern: /^N?[A-Z]{3}\d{1,15},\d{0,2}$/, example: 'NGN113013698,63', max: 19 }),
    f('37G', '37G', 'Interest Rate', { required: req, seq: 'B', pattern: /^N?\d{1,12},\d{0,10}$/, example: '27,50', max: 13 }),
    f('14D', '14D', 'Day Count Fraction', { kind: 'select', required: req, choices: ['ACT/365', 'ACT/360', '30E/360'], seq: 'B' }),
    f('57', '57', 'Receiving Agent', AGENT({ seq: 'C' })),
  ],
  MT330: [
    ...FX_MM_HEAD(['CONF', 'CHNG', 'SETL']),
    f('17R', '17R', 'Party A’s Role', { kind: 'select', required: req, choices: ['L', 'B'], choiceLabels: { L: 'L – Lender', B: 'B – Borrower' }, seq: 'B' }),
    f('30T', '30T', 'Trade Date', { kind: 'date8', required: req, seq: 'B' }),
    f('30V', '30V', 'Value Date', { kind: 'date8', required: req, seq: 'B' }),
    f('38A', '38A', 'Period of Notice (days)', { required: req, seq: 'B', charset: 'n', max: 3 }),
    f('32B', '32B', 'Currency and Balance', { required: req, seq: 'B', ...AMOUNT_CCY }),
    f('37G', '37G', 'Interest Rate', { required: req, seq: 'B', pattern: /^N?\d{1,12},\d{0,10}$/, example: '24,00', max: 13 }),
    f('14D', '14D', 'Day Count Fraction', { kind: 'select', required: req, choices: ['ACT/365', 'ACT/360', '30E/360'], seq: 'B' }),
  ],
  MT210: [
    REF20(),
    f('25', '25', 'Account Identification', { max: 35 }),
    f('30', '30', 'Value Date', { kind: 'date6', required: req }),
    REF21(true),
    f('32B', '32B', 'Currency Code, Amount', { required: req, ...AMOUNT_CCY }),
    f('52', '52', 'Ordering Institution', AGENT()),
    f('56', '56', 'Intermediary', AGENT()),
  ],
  MT518: [
    f('20C', '20C', 'Sender’s Message Reference', { required: req, max: 16, prefix: ':SEME//', block: 'GENL' }),
    f('23G', '23G', 'Function of the Message', { kind: 'select', required: req, choices: ['NEWM', 'CANC'], block: 'GENL' }),
    f('98T', '98A', 'Trade Date', { kind: 'date8', required: req, prefix: ':TRAD//', block: 'CONFDET' }),
    f('98S', '98A', 'Settlement Date', { kind: 'date8', required: req, prefix: ':SETT//', block: 'CONFDET' }),
    f('90A', '90A', 'Deal Price (%)', { required: req, prefix: ':DEAL//PRCT/', block: 'CONFDET', ...SEC_PRICE }),
    f('22H', '22H', 'Buy / Sell Indicator', { kind: 'select', required: req, choices: ['BUYI', 'SELL'], prefix: ':BUSE//', block: 'CONFDET' }),
    f('36B', '36B', 'Quantity (Face Amount)', { required: req, prefix: ':CONF//FAMT/', block: 'CONFDET', ...QTY }),
    f('35B', '35B', 'Identification of the Financial Instrument (ISIN)', { required: req, prefix: 'ISIN ', block: 'CONFDET', ...ISIN }),
    f('19A', '19A', 'Settlement Amount', { required: req, prefix: ':SETT//', block: 'CONFDET', ...AMOUNT_CCY }),
    f('95P', '95P', 'Counterparty (Seller / Buyer BIC)', { required: req, prefix: ':SELL//', bic: true, block: 'CONFPRTY' }),
  ],
  MT541: [],
  MT543: [],
  'sese.023': [
    f('TxId', 'TxId', 'Transaction Identification', { required: req, max: 35 }),
    f('SctiesMvmntTp', 'SctiesMvmntTp', 'Securities Movement', { kind: 'select', required: req, choices: ['RECE', 'DELI'], choiceLabels: { RECE: 'RECE – Receive', DELI: 'DELI – Deliver' } }),
    f('Pmt', 'Pmt', 'Payment', { kind: 'select', required: req, choices: ['APMT', 'FREE'], choiceLabels: { APMT: 'APMT – Against payment', FREE: 'FREE – Free of payment' } }),
    f('TradDt', 'TradDt', 'Trade Date', { kind: 'date10', required: req }),
    f('SttlmDt', 'SttlmDt', 'Settlement Date', { kind: 'date10', required: req }),
    f('ISIN', 'ISIN', 'Financial Instrument (ISIN)', { required: req, ...ISIN }),
    f('FaceAmt', 'FaceAmt', 'Settlement Quantity (Face Amount)', { required: req, pattern: /^\d{1,15}(\.\d{1,2})?$/, example: '500000000.00', max: 18 }),
    f('SfkpgAcct', 'SfkpgAcct', 'Safekeeping Account', { required: req, max: 35 }),
    f('PtyBIC', 'AnyBIC', 'Counterparty (BIC)', { required: req, bic: true }),
    f('SttlmAmt', 'SttlmAmt', 'Settlement Amount', { required: req, pattern: /^\d{1,15}(\.\d{1,2})?$/, example: '493750000.00', max: 18 }),
    f('Ccy', 'Ccy', 'Currency', { required: req, pattern: /^[A-Z]{3}$/, example: 'NGN', max: 3 }),
  ],
  MT103: PAY_CUSTOMER,
  'pacs.008': PAY_CUSTOMER,
  MT202: PAY_BANK,
  'pacs.009': PAY_BANK,
};
const SETTLE_INSTR = (dir) => [
  f('20C', '20C', 'Sender’s Message Reference', { required: req, max: 16, prefix: ':SEME//', block: 'GENL' }),
  f('23G', '23G', 'Function of the Message', { kind: 'select', required: req, choices: ['NEWM', 'CANC'], block: 'GENL' }),
  f('98T', '98A', 'Trade Date', { kind: 'date8', required: req, prefix: ':TRAD//', block: 'TRADDET' }),
  f('98S', '98A', 'Settlement Date', { kind: 'date8', required: req, prefix: ':SETT//', block: 'TRADDET' }),
  f('35B', '35B', 'Identification of the Financial Instrument (ISIN)', { required: req, prefix: 'ISIN ', block: 'TRADDET', ...ISIN }),
  f('36B', '36B', 'Quantity (Face Amount)', { required: req, prefix: ':SETT//FAMT/', block: 'FIAC', ...QTY }),
  f('97A', '97A', 'Safekeeping Account', { required: req, max: 35, prefix: ':SAFE//', block: 'FIAC' }),
  f('95P', '95P', dir === 'RECE' ? 'Delivering Agent (BIC)' : 'Receiving Agent (BIC)', { required: req, prefix: dir === 'RECE' ? ':DEAG//' : ':REAG//', bic: true, block: 'SETPRTY' }),
  f('19A', '19A', 'Settlement Amount', { required: req, prefix: ':SETT//', block: 'AMT', ...AMOUNT_CCY }),
];
TYPE_FIELDS.MT541 = SETTLE_INSTR('RECE');
TYPE_FIELDS.MT543 = SETTLE_INSTR('DELI');

export const fieldsOf = (code) => TYPE_FIELDS[code] ?? [];
export const BUILDER_TYPES = Object.keys(TYPE_FIELDS);
export const isPaymentType = (code) => Boolean(messageType(code).payment);
// the MT ⇄ MX twin of a payment type
export const pairOf = (code) => messageType(code).pair ?? null;
export const mxCodeOf = (code) => (messageType(code).mx ? code : pairOf(code) ?? code);
export const mtCodeOf = (code) => (messageType(code).mx ? pairOf(code) ?? code : code);
// the tag as it appears in the message, e.g. "57A" for field 57 with option A
export const shownTag = (spec, values) => (spec.options ? `${spec.tag}${values[`${spec.key}__opt`] ?? spec.defaultOpt ?? ''}` : spec.tag);
export const optOf = (spec, values) => values[`${spec.key}__opt`] ?? spec.defaultOpt ?? '';

/* ---------- receivers' format preferences (R6) ---------- */

// banks whose middleware still expects MT for payments
export const FORMAT_PREFERENCES = { FIDTNGLA: 'MT', BSCHESMM: 'MT', CBNINGLA: 'MT' };
export const preferredFormat = (bic) => FORMAT_PREFERENCES[String(bic ?? '').toUpperCase().slice(0, 8)] ?? null;
// RMA: message types we cannot send to a bank (checked as the receiver is picked)
export const RMA_GAPS = { BSCHESMM: ['MT299', 'MT399', 'MT999'] };

/* ---------- checks (R1–R4) ---------- */

const validDate = (y, m, d) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};
const label = (spec, values) => `:${shownTag(spec, values)}: ${spec.label}`;

/** Every problem with the message, in field order: [{ key, message }] (key '' for the receiver / type). */
export function checkMessage({ code, receiverBic, values }) {
  const out = [];
  if (!code) return [{ key: 'type', message: 'No message type selected' }];
  const bic = String(receiverBic ?? '').trim().toUpperCase();
  if (!bic) out.push({ key: 'receiver', message: 'To (Receiver Bank) is required.' });
  else if (!isBic(bic)) out.push({ key: 'receiver', message: `${bic} is not a valid BIC (8 or 11 characters).` });
  else if (!bankByBic(bic)) out.push({ key: 'receiver', message: `${bic} is not in the bank directory.` });
  else if ((RMA_GAPS[bic.slice(0, 8)] ?? []).includes(mtCodeOf(code))) out.push({ key: 'receiver', message: `No RMA with ${bankByBic(bic).name} for ${mtCodeOf(code)} (H50).` });

  fieldsOf(code).forEach((spec) => {
    if (spec.system) return;
    const v = String(values[spec.key] ?? '');
    const name = label(spec, values);
    if (!v.trim()) {
      if (spec.required) out.push({ key: spec.key, message: `${name} is required.` });
      return;
    }
    const opt = optOf(spec, values);
    // option A (and BIC fields): a BIC
    if (spec.bic || (spec.options && opt === 'A')) {
      if (!isBic(v.trim().toUpperCase())) out.push({ key: spec.key, message: `${name}: ${v.trim()} is not a valid BIC.` });
      return;
    }
    const lines = spec.kind === 'lines' || (spec.options && opt !== 'A') ? v.split('\n') : [v];
    const maxLines = spec.options ? 4 : spec.lines;
    const per = spec.options ? 35 : spec.per;
    if (maxLines && lines.length > maxLines) out.push({ key: spec.key, message: `:${shownTag(spec, values)}: has ${lines.length} lines; the limit is ${maxLines}.` });
    if (per) {
      const long = lines.find((l) => l.length > per);
      if (long) out.push({ key: spec.key, message: `:${shownTag(spec, values)}: has a line of ${long.length} characters; the limit is ${per}.` });
    }
    if (spec.max && v.length > spec.max) out.push({ key: spec.key, message: `:${shownTag(spec, values)}: is ${v.length} characters; the limit is ${spec.max}.` });
    if (spec.charset === 'n' && !/^\d+$/.test(v)) out.push({ key: spec.key, message: `${name} takes digits only.` });
    else if (spec.charset === 'X' && !CHARSET_X.test(v)) out.push({ key: spec.key, message: `${name} has characters SWIFT does not allow (X set).` });
    else if (spec.charset === 'Z' && !CHARSET_Z.test(v)) out.push({ key: spec.key, message: `${name} has characters SWIFT does not allow (Z set).` });
    if ((spec.key === '20' || spec.key === '21' || spec.key === '20C') && (/^\/|\/$|\/\//.test(v))) out.push({ key: spec.key, message: `${name} must not start or end with a slash, or have two slashes together.` });
    if (spec.kind === 'date8') {
      const m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
      if (!m || !validDate(+m[1], +m[2], +m[3])) out.push({ key: spec.key, message: `${name} must be a date as YYYYMMDD (e.g. 20261126).` });
    } else if (spec.kind === 'date6') {
      const m = v.match(/^(\d{2})(\d{2})(\d{2})$/);
      if (!m || !validDate(2000 + +m[1], +m[2], +m[3])) out.push({ key: spec.key, message: `${name} must be a date as YYMMDD (e.g. 261126).` });
    } else if (spec.kind === 'date10') {
      const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m || !validDate(+m[1], +m[2], +m[3])) out.push({ key: spec.key, message: `${name} must be a date as YYYY-MM-DD.` });
    } else if (spec.pattern && !spec.pattern.test(v)) {
      out.push({ key: spec.key, message: `${name} is not in the right format${spec.example ? ` (e.g. ${spec.example})` : ''}.` });
    }
  });
  // camt.056: "Other" needs a note for the other bank (spec §5.7)
  if (code === 'camt.056' && values.Rsn === 'NARR' && !String(values.AddtlInf ?? '').trim()) out.push({ key: 'AddtlInf', message: 'Explain the reason for the other bank.' });
  return out;
}

/* ---------- the live preview (R5): raw MT or MX XML ---------- */

const lt = (bic) => {
  const b = String(bic ?? '').toUpperCase();
  return `${b.slice(0, 8).padEnd(8, 'X')}X${b.length === 11 ? b.slice(8) : 'XXX'}`;
};
const xmlEsc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const decimal = (swift) => String(swift ?? '').replace(/^N/, '').replace(',', '.').replace(/\.$/, '.00');
// "261126USD1000000,00" → { date: "2026-11-26", ccy: "USD", amount: "1000000.00" }
export function parse32A(v = '') {
  const m = String(v).match(/^(\d{2})(\d{2})(\d{2})([A-Z]{3})([\d,]+)$/);
  return m ? { date: `20${m[1]}-${m[2]}-${m[3]}`, ccy: m[4], amount: decimal(m[5]) } : { date: '', ccy: '', amount: '' };
}
export function parseCcyAmount(v = '') {
  const m = String(v).match(/^N?([A-Z]{3})([\d,]+)$/);
  return m ? { ccy: m[1], amount: decimal(m[2]) } : { ccy: '', amount: '' };
}

/** The raw message as it would travel: MT blocks 1–4 (with {108:MUR}, and {121:UETR} for payments) or the MX XML. */
export function buildMessage({ code, receiverBic, values, uetr, mur }) {
  if (!code) return '';
  const t = messageType(code);
  return t.mx ? buildMx({ code, receiverBic, values, uetr, mur }) : buildMt({ code, receiverBic, values, uetr, mur });
}

function buildMt({ code, receiverBic, values, uetr, mur }) {
  const n = code.replace(/^MT/, '');
  const payment = isPaymentType(code);
  const head = `{1:F01${lt(OUR_BANK.bic)}0000000000}{2:I${n}${lt(receiverBic)}N}{3:{108:${mur || 'MUR'}}${payment ? `{121:${uetr || ''}}` : ''}}{4:`;
  const lines = [];
  let seq = '';
  let block = '';
  const open = (b) => b && lines.push(`:16R:${b}`);
  const close = (b) => b && lines.push(`:16S:${b}`);
  fieldsOf(code).forEach((spec) => {
    if (spec.system) return;
    if (spec.seq && spec.seq !== seq) {
      seq = spec.seq;
      if (/^[ABC]$/.test(seq)) lines.push(`:15${seq}:`);
    }
    if (spec.block && spec.block !== block) {
      close(block);
      block = spec.block;
      open(block);
    }
    const v = String(values[spec.key] ?? '');
    if (!v.trim()) return;
    lines.push(`:${shownTag(spec, values)}:${spec.prefix ?? ''}${v}`);
  });
  close(block);
  return [head, ...lines, '-}'].join('\n');
}

const BAH = ({ code, receiverBic, ref, def }) =>
  [
    '<AppHdr xmlns="urn:iso:std:iso:20022:tech:xsd:head.001.001.02">',
    `  <Fr><FIId><FinInstnId><BICFI>${OUR_BANK.bic}</BICFI></FinInstnId></FIId></Fr>`,
    `  <To><FIId><FinInstnId><BICFI>${String(receiverBic ?? '').toUpperCase()}</BICFI></FinInstnId></FIId></To>`,
    `  <BizMsgIdr>${xmlEsc(ref)}</BizMsgIdr>`,
    `  <MsgDefIdr>${def}</MsgDefIdr>`,
    `  <CreDt>${new Date().toISOString().slice(0, 19)}Z</CreDt>`,
    '</AppHdr>',
  ].join('\n');
const agent = (values, key, tag) => {
  const v = String(values[key] ?? '').trim();
  if (!v) return '';
  return optOf({ key, defaultOpt: 'A' }, values) === 'A' ? `<${tag}><FinInstnId><BICFI>${xmlEsc(v.toUpperCase())}</BICFI></FinInstnId></${tag}>` : `<${tag}><FinInstnId><Nm>${xmlEsc(v.split('\n')[0])}</Nm></FinInstnId></${tag}>`;
};
const party = (values, key, tag) => {
  const v = String(values[key] ?? '').trim();
  if (!v) return '';
  const rows = v.split('\n');
  const acct = rows[0].startsWith('/') ? rows.shift().slice(1) : '';
  const name = (rows.find((r) => r.startsWith('1/')) ?? rows[0] ?? '').replace(/^1\//, '');
  const addr = rows.filter((r) => /^[2-3]\//.test(r)).map((r) => r.slice(2));
  return `<${tag}><Nm>${xmlEsc(name)}</Nm>${addr.length ? `<PstlAdr>${addr.map((a) => `<AdrLine>${xmlEsc(a)}</AdrLine>`).join('')}</PstlAdr>` : ''}</${tag}>${acct ? `<${tag}Acct><Id><Othr><Id>${xmlEsc(acct)}</Id></Othr></Id></${tag}Acct>` : ''}`;
};
const CHRG = { OUR: 'DEBT', SHA: 'SHAR', BEN: 'CRED' };

function buildMx({ code, receiverBic, values, uetr }) {
  const v = values;
  const def = { 'pacs.008': 'pacs.008.001.08', 'pacs.009': 'pacs.009.001.08', 'camt.110': 'camt.110.001.01', 'camt.056': 'camt.056.001.08', 'camt.029': 'camt.029.001.09', 'sese.023': 'sese.023.001.09' }[code] ?? code;
  const ref = v['20'] ?? v.Id ?? v.TxId ?? '';
  let doc = [];
  if (code === 'pacs.008' || code === 'pacs.009') {
    const a = parse32A(v['32A']);
    const root = code === 'pacs.008' ? 'FIToFICstmrCdtTrf' : 'FICdtTrf';
    doc = [
      `  <${root}>`,
      `    <GrpHdr><MsgId>${xmlEsc(ref)}</MsgId><CreDtTm>${new Date().toISOString().slice(0, 19)}</CreDtTm><NbOfTxs>1</NbOfTxs><SttlmInf><SttlmMtd>INDA</SttlmMtd></SttlmInf></GrpHdr>`,
      '    <CdtTrfTxInf>',
      `      <PmtId><InstrId>${xmlEsc(ref)}</InstrId><EndToEndId>${xmlEsc(v['21'] || ref)}</EndToEndId><UETR>${uetr ?? ''}</UETR></PmtId>`,
      `      <IntrBkSttlmAmt Ccy="${a.ccy}">${a.amount}</IntrBkSttlmAmt>`,
      `      <IntrBkSttlmDt>${a.date}</IntrBkSttlmDt>`,
      ...(code === 'pacs.008' ? [`      <ChrgBr>${CHRG[v['71A']] ?? 'SHAR'}</ChrgBr>`] : []),
      `      <InstgAgt><FinInstnId><BICFI>${OUR_BANK.bic}</BICFI></FinInstnId></InstgAgt>`,
      `      <InstdAgt><FinInstnId><BICFI>${String(receiverBic ?? '').toUpperCase()}</BICFI></FinInstnId></InstdAgt>`,
      ...(code === 'pacs.008'
        ? [`      ${party(v, '50', 'Dbtr')}`, `      <DbtrAgt><FinInstnId><BICFI>${OUR_BANK.bic}</BICFI></FinInstnId></DbtrAgt>`, `      ${agent(v, '57', 'CdtrAgt')}`, `      ${party(v, '59', 'Cdtr')}`, v['70'] ? `      <RmtInf><Ustrd>${xmlEsc(v['70'].replace(/\n/g, ' '))}</Ustrd></RmtInf>` : '']
        : [`      <Dbtr><FinInstnId><BICFI>${OUR_BANK.bic}</BICFI></FinInstnId></Dbtr>`, `      ${agent(v, '57', 'CdtrAgt')}`, `      ${agent(v, '58', 'Cdtr')}`, v['72'] ? `      <InstrForNxtAgt><InstrInf>${xmlEsc(v['72'].replace(/\n/g, ' '))}</InstrInf></InstrForNxtAgt>` : '']),
      '    </CdtTrfTxInf>',
      `  </${root}>`,
    ].filter((l) => l.trim());
  } else if (code === 'camt.110') {
    doc = ['  <InvstgtnReq>', `    <InvstgtnReq><MsgId>${xmlEsc(v.Id)}</MsgId><RqstngAgt><BICFI>${OUR_BANK.bic}</BICFI></RqstngAgt><RspndgAgt><BICFI>${String(receiverBic ?? '').toUpperCase()}</BICFI></RspndgAgt></InvstgtnReq>`, `    <InvstgtnData><InvstgtnTp><Cd>${xmlEsc(v.InvstgtnTp)}</Cd></InvstgtnTp><Undrlyg><IntrBk><UETR>${xmlEsc(v.UndrlygUETR)}</UETR><InstrId>${xmlEsc(v.UndrlygRef)}</InstrId></IntrBk></Undrlyg><AddtlInf>${xmlEsc(String(v.Narr ?? '').replace(/\n/g, ' '))}</AddtlInf></InvstgtnData>`, '  </InvstgtnReq>'];
  } else if (code === 'camt.056') {
    doc = ['  <FIToFIPmtCxlReq>', `    <Assgnmt><Id>${xmlEsc(v.Id)}</Id><Assgnr><Agt><FinInstnId><BICFI>${OUR_BANK.bic}</BICFI></FinInstnId></Agt></Assgnr><Assgne><Agt><FinInstnId><BICFI>${String(receiverBic ?? '').toUpperCase()}</BICFI></FinInstnId></Agt></Assgne></Assgnmt>`, '    <Undrlyg><TxInf>', `      <OrgnlGrpInf><OrgnlMsgId>${xmlEsc(v.OrgnlInstrId)}</OrgnlMsgId><OrgnlMsgNmId>${xmlEsc(v.OrgnlMsgNmId)}</OrgnlMsgNmId></OrgnlGrpInf>`, `      <OrgnlInstrId>${xmlEsc(v.OrgnlInstrId)}</OrgnlInstrId><OrgnlUETR>${xmlEsc(v.OrgnlUETR)}</OrgnlUETR>`, `      <CxlRsnInf><Rsn><Cd>${xmlEsc(v.Rsn)}</Cd></Rsn>${v.AddtlInf ? `<AddtlInf>${xmlEsc(v.AddtlInf.replace(/\n/g, ' '))}</AddtlInf>` : ''}</CxlRsnInf>`, '    </TxInf></Undrlyg>', '  </FIToFIPmtCxlReq>'];
  } else if (code === 'camt.029') {
    doc = ['  <RsltnOfInvstgtn>', `    <Assgnmt><Id>${xmlEsc(v.Id)}</Id></Assgnmt>`, `    <Sts><Conf>${xmlEsc(v.Sts)}</Conf></Sts>`, `    <CxlDtls><TxInfAndSts><OrgnlUETR>${xmlEsc(v.OrgnlUETR)}</OrgnlUETR>${v.Rsn ? `<CxlStsRsnInf><AddtlInf>${xmlEsc(v.Rsn.replace(/\n/g, ' '))}</AddtlInf></CxlStsRsnInf>` : ''}</TxInfAndSts></CxlDtls>`, '  </RsltnOfInvstgtn>'];
  } else if (code === 'sese.023') {
    doc = ['  <SctiesSttlmTxInstr>', `    <TxId>${xmlEsc(v.TxId)}</TxId>`, `    <SttlmTpAndAddtlParams><SctiesMvmntTp>${xmlEsc(v.SctiesMvmntTp)}</SctiesMvmntTp><Pmt>${xmlEsc(v.Pmt)}</Pmt></SttlmTpAndAddtlParams>`, `    <TradDtls><TradDt>${xmlEsc(v.TradDt)}</TradDt><SttlmDt>${xmlEsc(v.SttlmDt)}</SttlmDt></TradDtls>`, `    <FinInstrmId><ISIN>${xmlEsc(v.ISIN)}</ISIN></FinInstrmId>`, `    <QtyAndAcctDtls><SttlmQty><FaceAmt>${xmlEsc(v.FaceAmt)}</FaceAmt></SttlmQty><SfkpgAcct><Id>${xmlEsc(v.SfkpgAcct)}</Id></SfkpgAcct></QtyAndAcctDtls>`, `    <${v.SctiesMvmntTp === 'DELI' ? 'Rcvg' : 'Dlvrg'}SttlmPties><Pty1><AnyBIC>${xmlEsc(v.PtyBIC)}</AnyBIC></Pty1></${v.SctiesMvmntTp === 'DELI' ? 'Rcvg' : 'Dlvrg'}SttlmPties>`, `    <AmtDtls><SttlmAmt Ccy="${xmlEsc(v.Ccy)}">${xmlEsc(v.SttlmAmt)}</SttlmAmt></AmtDtls>`, '  </SctiesSttlmTxInstr>'];
  }
  return [BAH({ code, receiverBic, ref, def }), `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:${def}">`, ...doc, '</Document>'].join('\n');
}

/* ---------- reading pasted text back into fields (R7) ---------- */

/** FIN or MX text → { code, receiverBic, values, uetr } or { error }. */
export function parsePasted(text) {
  const s = String(text ?? '').trim();
  if (!s) return { error: 'Paste a SWIFT FIN message or an MX (ISO 20022) XML message.' };
  if (s.startsWith('<')) return parseMx(s);
  const t = s.match(/\{2:I(\d{3})([A-Z0-9]{12})/);
  if (!t) return { error: 'This text has no FIN header block 2, so it cannot be read.' };
  let code = `MT${t[1]}`;
  const info = messageType(code);
  if (!TYPE_FIELDS[code]) return { error: `${code} is not a message type we send.` };
  if (info.retired && !info.pair) return { error: `${code} is retired and has no MX replacement, so it cannot be sent.` };
  const receiverBic = `${t[2].slice(0, 8)}${t[2].slice(9, 12) === 'XXX' ? 'XXX' : t[2].slice(9, 12)}`;
  const uetr = s.match(/\{121:([0-9a-f-]{36})\}/)?.[1];
  const body = s.slice(s.indexOf('{4:') + 3, s.lastIndexOf('-}')).trim();
  const raw = [];
  body.split('\n').forEach((l) => {
    const m = l.match(/^:([0-9]{2}[A-Z]?):(.*)$/);
    if (m) raw.push({ tag: m[1], value: m[2] });
    else if (raw.length && l.trim()) raw[raw.length - 1].value += `\n${l}`;
  });
  const values = {};
  const used = new Set();
  raw.forEach(({ tag, value }) => {
    if (/^1[56][A-Z]$/.test(tag)) return;
    const base = tag.replace(/[A-Z]$/, '');
    const spec = fieldsOf(code).find((sp) => !used.has(sp.key) && !sp.system && (sp.tag === tag || (sp.options && sp.tag === base) || (sp.prefix && sp.tag === tag && value.startsWith(sp.prefix))));
    if (!spec) return;
    used.add(spec.key);
    if (spec.options) values[`${spec.key}__opt`] = tag.length > base.length ? tag.slice(-1) : '';
    values[spec.key] = spec.prefix && value.startsWith(spec.prefix) ? value.slice(spec.prefix.length) : value;
  });
  // a payment sent as MT keeps its MX twin available
  if (info.retired && info.pair) code = `MT${t[1]}`;
  return { code, receiverBic, values, uetr };
}

function parseMx(s) {
  const def = s.match(/xsd:([a-z]{4}\.\d{3})\.\d{3}\.\d{2}/g)?.map((d) => d.slice(4, 12)).find((d) => !d.startsWith('head'));
  if (!def) return { error: 'This XML has no ISO 20022 message definition, so it cannot be read.' };
  if (!TYPE_FIELDS[def]) return { error: `${def} is not a message type we send.` };
  const get = (tag) => s.match(new RegExp(`<${tag}(?: [^>]*)?>([^<]*)</${tag}>`))?.[1] ?? '';
  const toBic = s.match(/<To>[\s\S]*?<BICFI>([^<]+)<\/BICFI>/)?.[1] ?? '';
  const values = {};
  if (def === 'pacs.008' || def === 'pacs.009') {
    const amt = s.match(/<IntrBkSttlmAmt Ccy="([A-Z]{3})">([\d.]+)</);
    const dt = get('IntrBkSttlmDt');
    values['20'] = get('InstrId');
    values['21'] = get('EndToEndId');
    if (amt && dt) values['32A'] = `${dt.slice(2, 4)}${dt.slice(5, 7)}${dt.slice(8, 10)}${amt[1]}${amt[2].replace('.', ',')}`;
    const cdtrAgt = s.match(/<CdtrAgt>[\s\S]*?<BICFI>([^<]+)</)?.[1];
    if (cdtrAgt) values['57'] = cdtrAgt;
    if (def === 'pacs.008') {
      values['23B'] = 'CRED';
      values['71A'] = Object.entries(CHRG).find(([, x]) => x === get('ChrgBr'))?.[0] ?? 'SHA';
      const dbtr = s.match(/<Dbtr><Nm>([^<]+)</)?.[1];
      const cdtr = s.match(/<Cdtr><Nm>([^<]+)</)?.[1];
      if (dbtr) values['50'] = `1/${dbtr}`;
      if (cdtr) values['59'] = `1/${cdtr}`;
      values['70'] = get('Ustrd');
    } else {
      const cdtr = s.match(/<Cdtr><FinInstnId><BICFI>([^<]+)</)?.[1];
      if (cdtr) values['58'] = cdtr;
    }
  } else {
    fieldsOf(def).forEach((spec) => {
      const v = get(spec.tag);
      if (v) values[spec.key] = v;
    });
  }
  return { code: def, receiverBic: toBic, values, uetr: get('UETR') || undefined };
}

/* ---------- readable view: the raw message parsed back (R18: raw is the truth) ---------- */

const TAG_NAMES = {
  '11R': 'MT and Date of the Original Message', '11S': 'MT and Date of the Original Message', 14: 'Day Count Fraction', '14D': 'Day Count Fraction', '15A': 'New Sequence A', '15B': 'New Sequence B', '15C': 'New Sequence C', '16R': 'Start of Block', '16S': 'End of Block', '17R': 'Party A’s Role',
  20: 'Transaction Reference', '20C': 'Sender’s Message Reference', 21: 'Related Reference', '22A': 'Type of Operation', '22B': 'Type of Event', '22C': 'Common Reference', '22H': 'Indicator', '23B': 'Bank Operation Code', '23G': 'Function of the Message', 25: 'Account Identification',
  30: 'Value Date', '30P': 'Maturity Date', '30T': 'Trade Date', '30V': 'Value Date', '30X': 'Next Interest Due Date', '32A': 'Value Date, Currency Code, Amount', '32B': 'Currency, Amount', '33B': 'Currency, Amount', '34E': 'Currency and Interest Amount', '35B': 'Identification of the Financial Instrument', 36: 'Exchange Rate', '36B': 'Quantity of Financial Instrument', '37G': 'Interest Rate', '38A': 'Period of Notice',
  '50A': 'Ordering Customer', '50F': 'Ordering Customer', '50K': 'Ordering Customer', '52A': 'Ordering Institution', '52D': 'Ordering Institution', '53A': 'Sender’s Correspondent', '53D': 'Sender’s Correspondent', '56A': 'Intermediary', '56D': 'Intermediary', '57A': 'Account With Institution', '57D': 'Account With Institution', '58A': 'Beneficiary Institution', '58D': 'Beneficiary Institution', 59: 'Beneficiary Customer', '59A': 'Beneficiary Customer', '59F': 'Beneficiary Customer',
  70: 'Remittance Information', '71A': 'Details of Charges', 72: 'Sender to Receiver Information', 76: 'Answers', '77A': 'Narrative', 79: 'Narrative', '82A': 'Party A', '82J': 'Party A', '87A': 'Party B', '87J': 'Party B', '90A': 'Deal Price', '94A': 'Scope of Operation', '95P': 'Party', '97A': 'Safekeeping Account', '98A': 'Date', '19A': 'Amount',
};

/** [{ tag, name, value }] read from the raw message: MT block 4 fields, or the XML's leaf elements. */
export function readableFields(raw, code) {
  const s = String(raw ?? '');
  if (!s) return [];
  if (s.trim().startsWith('<')) {
    const doc = s.slice(s.indexOf('<Document'));
    const names = Object.fromEntries(fieldsOf(code).map((spec) => [spec.tag, spec.label]));
    const MX_NAMES = { MsgId: 'Message Identification', InstrId: 'Instruction Identification', EndToEndId: 'End to End Identification', UETR: 'UETR', IntrBkSttlmAmt: 'Interbank Settlement Amount', IntrBkSttlmDt: 'Interbank Settlement Date', ChrgBr: 'Charge Bearer', BICFI: 'BIC', Nm: 'Name', AdrLine: 'Address Line', Ustrd: 'Remittance Information', InstrInf: 'Instruction for Next Agent', NbOfTxs: 'Number of Transactions', SttlmMtd: 'Settlement Method', CreDtTm: 'Creation Date and Time' };
    const out = [];
    const re = /<([A-Za-z]+)((?: [^>]*)?)>([^<]+)<\/\1>/g;
    let m;
    while ((m = re.exec(doc))) {
      const attr = m[2].match(/Ccy="([A-Z]{3})"/)?.[1];
      out.push({ tag: m[1], name: names[m[1]] ?? MX_NAMES[m[1]] ?? m[1].replace(/([a-z])([A-Z])/g, '$1 $2'), value: attr ? `${attr} ${m[3]}` : m[3] });
    }
    return out;
  }
  const body = s.includes('{4:') ? s.slice(s.indexOf('{4:') + 3, s.lastIndexOf('-}') > 0 ? s.lastIndexOf('-}') : undefined) : s;
  const specs = fieldsOf(code);
  const used = new Set();
  const out = [];
  body.split('\n').forEach((l) => {
    const m = l.match(/^:([0-9]{2}[A-Z]?):(.*)$/);
    if (m) {
      const base = m[1].replace(/[A-Z]$/, '');
      const spec = specs.find((sp) => !used.has(sp.key) && (sp.tag === m[1] || (sp.options && sp.tag === base)) && (!sp.prefix || m[2].startsWith(sp.prefix)));
      if (spec) used.add(spec.key);
      out.push({ tag: m[1], name: spec?.label ?? TAG_NAMES[m[1]] ?? TAG_NAMES[base] ?? 'Field', value: m[2] });
    } else if (out.length && l.trim()) out[out.length - 1].value += `\n${l}`;
  });
  return out.filter((r) => !/^1[56][A-Z]$/.test(r.tag));
}

/* ---------- linking a deal or transfer: who to send to, and the fields it fills ---------- */

// the receiving bank for a counterparty name ("Zenith Bank Plc") or a settlement counterparty code ("BARCLAYS")
const CODE_BIC = { BARCLAYS: 'BARCGB22', DEUTSCHE: 'DEUTDEFF', CITIBANK: 'CITIUS33', STANCHART: 'SCBLGB2L', JPMORGAN: 'CHASUS33', HSBC: 'MIDLGB22' };
export function bicForCounterparty(name = '') {
  const s = String(name).trim();
  if (!s) return '';
  if (CODE_BIC[s.toUpperCase()]) return CODE_BIC[s.toUpperCase()];
  const first = s.toLowerCase().split(/[\s:,]+/).find((w) => w.length > 2 && !['the', 'plc', 'ltd'].includes(w));
  return BANKS.find((b) => b.name.toLowerCase().startsWith(first ?? '~'))?.bic ?? '';
}

const ymd = (iso) => String(iso ?? '').replace(/-/g, '').slice(0, 8);
const yymmdd = (iso) => ymd(iso).slice(2);
const swiftAmt = (n) => `${Math.round(Number(n ?? 0) * 100) / 100}`.replace('.', ',').replace(/^(\d+)$/, '$1,');
const shortRef = (ref) => String(ref ?? '').replace(/[^A-Za-z0-9]/g, '').slice(0, 16);

/**
 * Sample values for a type (demo "Fill sample", and the prefilled new message). `ctx`: { receiverBic, instrument }
 * where instrument is { ref, customer, ccy, amount, trade, value, maturity, rate, interest, isin } (any may be missing).
 */
export function sampleValues(code, ctx = {}) {
  const i = ctx.instrument ?? {};
  const rcv = String(ctx.receiverBic ?? 'ZEIBNGLA').toUpperCase();
  const ref = `MER${ymd(new Date().toISOString()).slice(2)}${String(Math.floor(Math.random() * 900) + 100)}`;
  const rel = shortRef(i.ref) || 'FXS20260000123';
  const ccy = i.ccy ?? 'USD';
  const amount = i.amount ?? 2000000;
  const trade = i.trade ?? new Date().toISOString().slice(0, 10);
  const value = i.value ?? trade;
  const maturity = i.maturity ?? value;
  const common = `${OUR_BANK.bic.slice(0, 4)}${rcv.slice(0, 4)}${ymd(value).slice(4)}`.slice(0, 16);
  const s = {
    MT199: { 20: ref, 21: rel, 79: `RE ${rel} VALUE ${yymmdd(value)}\nPLEASE CONFIRM RECEIPT OF FUNDS\nAND ADVISE CREDIT DATE.` },
    MT299: { 20: ref, 21: rel, 79: `RE ${rel}\nPLEASE CONFIRM YOUR SETTLEMENT\nINSTRUCTIONS FOR ${ccy} VALUE ${yymmdd(value)}.` },
    MT399: { 20: ref, 21: rel, 79: `RE ${rel}\nWE AWAIT YOUR CONFIRMATION OF THE\nDEAL AGREED ON ${yymmdd(trade)}.` },
    MT999: { 20: ref, 21: rel, 79: `RE ${rel}\nPLEASE CALL TREASURY OPERATIONS ON\n+234 1 280 0000 ON RECEIPT.` },
    MT192: { 20: ref, 21: rel, '11S': `103\n${yymmdd(value)}`, 79: '/CUST/\nCUSTOMER ASKED TO CANCEL.' },
    MT196: { 20: ref, 21: rel, 76: '/CNCL/\nPAYMENT CANCELLED AS REQUESTED.', '11R': `192\n${yymmdd(value)}` },
    MT296: { 20: ref, 21: rel, 76: '/ANSW/\nINSTRUCTIONS CONFIRMED AS PER SSI ON FILE.' },
    'camt.110': { Id: `CASE-${ref}`, UndrlygUETR: ctx.uetr ?? '6b2c90f4-3c1e-4a2d-a1f0-1d5e7c8b9a01', UndrlygRef: rel, InvstgtnTp: 'TRAC', Narr: `Please advise the status of our payment ${rel}, value ${value}.` },
    'camt.056': { Id: `CXL-${ref}`, OrgnlUETR: ctx.uetr ?? '6b2c90f4-3c1e-4a2d-a1f0-1d5e7c8b9a01', OrgnlMsgNmId: 'pacs.008.001.08', OrgnlInstrId: rel, Rsn: 'CUST', AddtlInf: 'Customer asked to cancel.' },
    'camt.029': { Id: `RSL-${ref}`, OrgnlUETR: ctx.uetr ?? '6b2c90f4-3c1e-4a2d-a1f0-1d5e7c8b9a01', Sts: 'ACCR', Rsn: 'Funds returned by pacs.004.' },
    MT300: { 20: ref, 21: '', '22A': 'NEWT', '94A': 'BILA', '22C': common, 82: OUR_BANK.bic, 87: rcv, '30T': ymd(trade), '30V': ymd(value), 36: swiftAmt(i.rate ?? 1525), '32B': `NGN${swiftAmt(amount * (i.rate ?? 1525))}`, '57b': OUR_BANK.bic, '33B': `${ccy}${swiftAmt(amount)}`, '57s': 'CHASUS33', 72: '' },
    MT320: { 20: ref, 21: '', '22A': 'NEWT', '94A': 'BILA', '22B': 'CONF', '22C': common, 82: OUR_BANK.bic, 87: rcv, '17R': 'L', '30T': ymd(trade), '30V': ymd(value), '30P': ymd(maturity), '32B': `${ccy}${swiftAmt(amount)}`, '34E': `${ccy}${swiftAmt(i.interest ?? amount * 0.0226)}`, '37G': swiftAmt(i.rate ?? 27.5), '14D': 'ACT/365', 57: rcv },
    MT330: { 20: ref, '22A': 'NEWT', '94A': 'BILA', '22B': 'CONF', '22C': common, 82: OUR_BANK.bic, 87: rcv, '17R': 'L', '30T': ymd(trade), '30V': ymd(value), '38A': '2', '32B': `${ccy}${swiftAmt(amount)}`, '37G': swiftAmt(i.rate ?? 24), '14D': 'ACT/365' },
    MT210: { 20: ref, 25: '0001234567', 30: yymmdd(value), 21: rel, '32B': `${ccy}${swiftAmt(amount)}`, 52: rcv },
    MT518: { '20C': ref, '23G': 'NEWM', '98T': ymd(trade), '98S': ymd(value), '90A': '98,750000', '22H': 'BUYI', '36B': `${swiftAmt(amount)}`, '35B': i.isin ?? 'NGFGB0000123', '19A': `${ccy}${swiftAmt(amount * 0.9875)}`, '95P': rcv },
    MT541: { '20C': ref, '23G': 'NEWM', '98T': ymd(trade), '98S': ymd(value), '35B': i.isin ?? 'NGFGB0000123', '36B': swiftAmt(amount), '97A': 'MER-CSCS-0001', '95P': rcv, '19A': `${ccy}${swiftAmt(amount * 0.9875)}` },
    MT543: { '20C': ref, '23G': 'NEWM', '98T': ymd(trade), '98S': ymd(value), '35B': i.isin ?? 'NGFGB0000123', '36B': swiftAmt(amount), '97A': 'MER-CSCS-0001', '95P': rcv, '19A': `${ccy}${swiftAmt(amount * 0.9875)}` },
    'sese.023': { TxId: ref, SctiesMvmntTp: 'RECE', Pmt: 'APMT', TradDt: trade, SttlmDt: value, ISIN: i.isin ?? 'NGFGB0000123', FaceAmt: Number(amount).toFixed(2), SfkpgAcct: 'MER-CSCS-0001', PtyBIC: rcv.length === 8 ? `${rcv}XXX` : rcv, SttlmAmt: (amount * 0.9875).toFixed(2), Ccy: ccy },
  };
  const payCustomer = { 20: ref, '23B': 'CRED', '32A': `${yymmdd(value)}${ccy}${swiftAmt(amount)}`, '50__opt': 'F', 50: `/0123456789\n1/${(i.customer ?? 'DANGOTE CEMENT PLC').toUpperCase().slice(0, 33)}\n2/1 ALFRED REWANE ROAD\n3/NG/LAGOS`, '52__opt': 'A', 52: '', '57__opt': 'A', 57: rcv, '59__opt': 'F', 59: '/DE89370400440532013000\n1/HEIDELBERG MATERIALS AG\n2/BERLINER STRASSE 6\n3/DE/HEIDELBERG', 70: `/INV/HM-2026-0412 ${rel}`, '71A': 'SHA', 72: '' };
  const payBank = { 20: ref, 21: rel, '32A': `${yymmdd(value)}${ccy}${swiftAmt(amount)}`, '52__opt': 'A', 52: '', '53__opt': 'A', 53: '', '56__opt': 'A', 56: '', '57__opt': 'A', 57: rcv, '58__opt': 'A', 58: rcv, 72: `/BNF/${rel}` };
  s.MT103 = payCustomer;
  s['pacs.008'] = payCustomer;
  s.MT202 = payBank;
  s['pacs.009'] = payBank;
  return Object.fromEntries(Object.entries(s[code] ?? {}).map(([k, v]) => [String(k), v]));
}

/** The amount and currency the list shows, read from the fields. */
export function amountOf(code, values = {}) {
  if (values['32A']) {
    const a = parse32A(values['32A']);
    return { currency: a.ccy, amount: Number(a.amount) || null };
  }
  for (const k of ['33B', '32B', '19A']) if (values[k]) {
    const a = parseCcyAmount(values[k]);
    if (a.ccy) return { currency: a.ccy, amount: Number(a.amount) || null };
  }
  if (values.SttlmAmt) return { currency: values.Ccy, amount: Number(values.SttlmAmt) || null };
  return { currency: '', amount: null };
}
