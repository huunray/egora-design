/*
 * Exception Workbench (BRD §8, EXC-01..06, MAT-01..06; CMP-01/02/07/10; SND-08/09): every message that failed
 * validation, matching or delivery, or is held, with its cause, age, owner and audit trail. Operations repair,
 * re-send, reject or escalate; Compliance releases or blocks holds and places legal holds; a high-value payment is
 * released by a second authorised user (four-eyes) from a Home › My Work task.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { PEOPLE, ROLE_OF, ago, createStore, uetrFrom } from './common.js';
import { messageRef } from './framework.js';

export const EXC_BASE = '/messaging/exceptions';
export const exceptionPath = (id) => `${EXC_BASE}/${id}`;

// people who own items besides PEOPLE (Compliance and Finance desks)
export const COMPLIANCE_OFFICER = 'Halima Bello';
export const FINANCE_DESK = 'Tunde Bakare';
export const DEALING_DESK = 'Ifeanyi Obi';
export const ESCALATION = { Operations: PEOPLE.supervisor, 'Dealing desk': 'Adaeze Nwosu', Compliance: COMPLIANCE_OFFICER, Finance: FINANCE_DESK, IT: PEOPLE.it };
export const OWNERS = [PEOPLE.settlements, PEOPLE.maker, DEALING_DESK, PEOPLE.it, PEOPLE.supervisor, COMPLIANCE_OFFICER, FINANCE_DESK, PEOPLE.me];
const roleOf = (name) => ROLE_OF[name] ?? { [COMPLIANCE_OFFICER]: 'Compliance Officer', [FINANCE_DESK]: 'Finance', [DEALING_DESK]: 'Dealer', 'Adaeze Nwosu': 'Senior Dealer' }[name] ?? 'Operations User';
// the signed-in user works the queue (Operations User) and, in this demo, also holds Compliance Officer
export const ME = PEOPLE.me;
export const MY_ROLES = ['Operations User', 'Compliance Officer'];
export const canCompliance = () => MY_ROLES.includes('Compliance Officer');

// ---------- the queues (tabs) and kinds of exception (§8.5) ----------
export const QUEUES = ['Validation', 'Delivery', 'Matching', 'Held', 'Duplicates', 'Nostro breaks'];
export const KINDS = {
  validation: { queue: 'Validation', label: 'Validation failure', sla: 5, slaText: 'Notify within 5 min' },
  duplicate: { queue: 'Duplicates', label: 'Duplicate detected', sla: null, slaText: 'Auto-rejected' },
  partial: { queue: 'Matching', label: 'Partial match break', sla: 1440, slaText: 'Clear within 24 h' },
  'delivery-swift': { queue: 'Delivery', label: 'Delivery failure, SWIFT', sla: 60, slaText: 'Resolve within 1 h' },
  'delivery-doc': { queue: 'Delivery', label: 'Delivery failure, document', sla: 60, slaText: 'Re-send within 1 h' },
  'value-date': { queue: 'Matching', label: 'Value date break', sla: 1440, slaText: 'Clear within 24 h' },
  allegement: { queue: 'Matching', label: 'Unmatched allegement', aging: true, slaText: 'Aged T+1, escalate T+2' },
  unmatched: { queue: 'Matching', label: 'Unmatched confirmation', aging: true, slaText: 'Escalate T+2, legal hold T+3' },
  nacked: { queue: 'Matching', label: 'NACKED document', sla: 1440, slaText: 'Clear within 24 h' },
  mismatch: { queue: 'Matching', label: 'Document mismatch', sla: 1440, slaText: 'Clear within 24 h' },
  disputed: { queue: 'Matching', label: 'Disputed match', sla: 240, slaText: 'Escalate within 4 h' },
  sanctions: { queue: 'Held', label: 'Regulatory hold (sanctions)', sla: null, slaText: 'Compliance sign-off' },
  aml: { queue: 'Held', label: 'AML review', sla: null, slaText: 'Compliance sign-off' },
  release: { queue: 'Held', label: 'High-value payment release', sla: null, slaText: 'Four-eyes release' },
  cancellation: { queue: 'Matching', label: 'Cancellation break', sla: 1440, slaText: 'Finance within 24 h' },
  nostro: { queue: 'Nostro breaks', label: 'Nostro break', sla: 1440, slaText: 'Clear within 24 h' },
};
export const kindOf = (e) => KINDS[e.kind];
export const queueOf = (e) => KINDS[e.kind].queue;
// breaks counted for "cleared within 24 h" (EXC-03: 90 % target)
const isBreak = (e) => ['Matching', 'Nostro breaks'].includes(queueOf(e));

// status pill tone (framework statuses plus the workbench's own)
const TONES = {
  'FAILED VALIDATION': 'red', DUPLICATE_REJECTED: 'red', 'PARTIAL MATCH': 'amber', FAILED: 'red', ALLEGED: 'purple', UNMATCHED: 'red', NACKED: 'red', MISMATCH: 'amber', DISPUTED: 'red', HELD: 'amber', 'AWAITING RELEASE': 'amber', BREAK: 'amber', PENDING: 'slate',
  MATCHED: 'green', REPAIRED: 'green', ACKED: 'green', DELIVERED: 'green', SENT: 'blue', READY_TO_SEND: 'blue', REJECTED: 'red', BLOCKED: 'red', CANCELLED: 'slate', RESOLVED: 'green', 'AMENDMENT SENT': 'blue', 'WITH FINANCE': 'blue',
};
export const toneOf = (status) => TONES[status] ?? 'slate';

// ---------- match keys and tolerances (§8.1) ----------
export const TOLERANCE = {
  amount: { text: '±0.01', within: (a, b) => Math.abs(a - b) <= 0.01 + 1e-9 },
  rate: { text: '±0.000001', within: (a, b) => Math.abs(a - b) <= 0.000001 + 1e-12 },
  mmRate: { text: '±0.0001%', within: (a, b) => Math.abs(a - b) <= 0.0001 + 1e-12 },
  unit: { text: '±1 unit', within: (a, b) => Math.abs(a - b) <= 1 },
  day: { text: '±24 h', within: (a, b) => Math.abs(new Date(a) - new Date(b)) <= 864e5 },
  exact: { text: 'Exact', within: (a, b) => String(a) === String(b) },
};
export const keyAgrees = (k) => (TOLERANCE[k.tol] ?? TOLERANCE.exact).within(k.ours, k.theirs);
export const MATCH_KEYS_BY_INSTRUMENT = {
  'FX spot and forward': 'Trade date, currency pair, buy and sell amounts, rate, value date, counterparty BIC, settlement accounts',
  'Money market': 'Trade date, maturity, currency, principal, rate, counterparty BIC, settlement account',
  'Payments (MT 103, pacs.008)': 'Payment reference, amount, currency, value date, ordering BIC, beneficiary account',
  'Nostro statement': 'MT 940 / camt.053 transaction reference, amount, value date, debit or credit',
  'Document acknowledgement': 'Configuration ID, document reference, recipient BIC or e-mail, dispatch time',
};

// the SHA-256 fingerprint on arrival (MAT-03): message type + sender BIC + reference + amount + value date
export const fingerprintFields = (m) => [m.type, m.senderBic, m.reference, m.amount, m.valueDate];
const pseudoSha = (s) => {
  let h1 = 0x811c9dc5;
  let out = '';
  for (let r = 0; r < 8; r += 1) {
    for (let i = 0; i < s.length; i += 1) h1 = Math.imul(h1 ^ (s.charCodeAt(i) + r * 31), 16777619) >>> 0;
    out += h1.toString(16).padStart(8, '0');
  }
  return out;
};
export const fingerprint = (m) => pseudoSha(fingerprintFields(m).join('|'));

// ---------- message bodies ----------
const mt = (type, sender, receiver, lines) => [`{1:F01${sender}XXXX0000000000}`, `{2:I${type.replace('MT', '')}${receiver}XXXXN}`, '{4:', ...lines, '-}'].join('\n');
const xml = (lines) => lines.join('\n');
const day = (offset = 0) => {
  const d = new Date(Date.now() + offset * 864e5);
  return d.toISOString().slice(0, 10);
};
const yymmdd = (iso) => iso.replaceAll('-', '').slice(2);

// ---------- seeds ----------
let seq = 100;
const audit = (minutesAgo, user, action, more = {}) => ({ at: ago(minutesAgo), user, action, ...more });

function seed() {
  const today = day(0);
  const tomorrow = day(1);
  const items = [
    {
      kind: 'validation', status: 'FAILED VALIDATION', minutes: 3, owner: PEOPLE.settlements,
      cause: 'Field 58A (beneficiary institution) holds CITIUS3, which is not a valid BIC.',
      dealRef: 'FXS2026/0000122', counterparty: 'Citibank N.A.', bic: 'CITIUS33', currency: 'USD', amount: 1500000, valueDate: tomorrow,
      message: { type: 'MT202', kind: 'PAYMENTMSG', direction: 'Outbound', gateway: 'SWIFT', senderBic: 'MERINGLA', body: mt('MT202', 'MERINGLA', 'CITIUS33', [':20:EGRPAY2611250417', ':21:FXS20260000122', `:32A:${yymmdd(tomorrow)}USD1500000,00`, ':52A:MERINGLA', ':58A:CITIUS3', ':72:/BNF/FX SETTLEMENT']) },
      repairFields: [{ field: 'Field 58A (beneficiary institution)', from: 'CITIUS3', to: 'CITIUS33' }],
      notified: true,
    },
    {
      kind: 'validation', status: 'FAILED VALIDATION', minutes: 14, owner: PEOPLE.maker,
      cause: 'The beneficiary has no town name or country (structured address, CMP-03 / CMP-04). The payment cannot leave without full beneficiary data.',
      dealRef: 'MMP2026/0000087', counterparty: 'Access Bank Plc', bic: 'ABNGNGLA', currency: 'NGN', amount: 250000000, valueDate: today,
      message: { type: 'pacs.008', kind: 'PAYMENTMSG', direction: 'Outbound', gateway: 'SWIFT', senderBic: 'MERINGLA', body: xml(['<CdtTrfTxInf>', '  <PmtId><EndToEndId>MMP20260000087</EndToEndId></PmtId>', '  <IntrBkSttlmAmt Ccy="NGN">250000000.00</IntrBkSttlmAmt>', '  <Cdtr>', '    <Nm>ACCESS BANK PLC</Nm>', '    <PstlAdr>', '      <StrtNm>Oniru Road</StrtNm>', '    </PstlAdr>', '  </Cdtr>', '</CdtTrfTxInf>']) },
      repairFields: [{ field: 'Creditor town name', from: '—', to: 'Lagos' }, { field: 'Creditor country', from: '—', to: 'NG' }],
      notified: true,
    },
    {
      kind: 'duplicate', status: 'DUPLICATE_REJECTED', minutes: 40, owner: PEOPLE.settlements,
      cause: 'Same fingerprint as a message received 10 days ago (inside the 90-day window). Rejected and the sender told.',
      dealRef: 'MMP2026/0000087', counterparty: 'Zenith Bank Plc', bic: 'ZEIBNGLA', currency: 'NGN', amount: 125000000, valueDate: day(-10),
      message: { type: 'MT910', kind: 'RECEIPTMSG', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'ZEIBNGLA', reference: 'ZEN2611150912', body: mt('MT910', 'ZEIBNGLA', 'MERINGLA', [':20:ZEN2611150912', ':21:MMP20260000087', ':25:0001234567', `:32A:${yymmdd(day(-10))}NGN125000000,00`, ':52A:ZEIBNGLA']) },
      duplicateOf: { ref: 'ZEN2611150912', at: ago(10 * 1440), status: 'MATCHED' },
    },
    {
      kind: 'duplicate', status: 'DUPLICATE_REJECTED', minutes: 190, owner: PEOPLE.settlements,
      cause: 'Same fingerprint as a payment received 2 days ago. Rejected as DUPLICATE_REJECTED; the sender was sent a rejection notice.',
      dealRef: 'FXS2026/0000125', counterparty: 'Barclays Bank plc', bic: 'BARCGB22', currency: 'GBP', amount: 420000, valueDate: day(-2),
      message: { type: 'pacs.008', kind: 'PAYMENTMSG', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'BARCGB22', reference: 'BARC26112309921', body: xml(['<GrpHdr><MsgId>BARC26112309921</MsgId></GrpHdr>', '<CdtTrfTxInf>', '  <IntrBkSttlmAmt Ccy="GBP">420000.00</IntrBkSttlmAmt>', `  <IntrBkSttlmDt>${day(-2)}</IntrBkSttlmDt>`, '  <InstgAgt><FinInstnId><BICFI>BARCGB22</BICFI></FinInstnId></InstgAgt>', '</CdtTrfTxInf>']) },
      duplicateOf: { ref: 'BARC26112309921', at: ago(2 * 1440 + 30), status: 'MATCHED' },
    },
    {
      kind: 'partial', status: 'PARTIAL MATCH', minutes: 95, owner: DEALING_DESK,
      cause: 'Reference and counterparty agree. The rate differs by 0.0200, beyond the ±0.000001 tolerance.',
      dealRef: 'FXS2026/0000123', counterparty: 'Zenith Bank Plc', bic: 'ZEIBNGLA', currency: 'USD', amount: 2000000, valueDate: tomorrow,
      message: { type: 'MT300', kind: 'CONFIRM', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'ZEIBNGLA', reference: 'ZEN26112486950', body: mt('MT300', 'ZEIBNGLA', 'MERINGLA', [':20:ZEN26112486950', ':22A:NEWT', ':82A:ZEIBNGLA', ':87A:MERINGLA', `:30T:${today.replaceAll('-', '')}`, `:30V:${tomorrow.replaceAll('-', '')}`, ':36:1452,7700', ':32B:USD2000000,00', ':33B:NGN2905540000,00']) },
      instrument: 'FX spot and forward',
      keys: [
        { key: 'Trade date', ours: today, theirs: today, tol: 'exact' },
        { key: 'Currency pair', ours: 'USD/NGN', theirs: 'USD/NGN', tol: 'exact' },
        { key: 'Buy amount (USD)', ours: 2000000, theirs: 2000000, tol: 'amount', num: true },
        { key: 'Sell amount (NGN)', ours: 2905500000, theirs: 2905540000, tol: 'amount', num: true },
        { key: 'Rate', ours: 1452.75, theirs: 1452.77, tol: 'rate', num: true, dp: 4 },
        { key: 'Value date', ours: tomorrow, theirs: tomorrow, tol: 'exact' },
        { key: 'Counterparty BIC', ours: 'ZEIBNGLA', theirs: 'ZEIBNGLA', tol: 'exact' },
        { key: 'Settlement account', ours: '0092573695', theirs: '0092573695', tol: 'exact' },
      ],
    },
    {
      kind: 'partial', status: 'PARTIAL MATCH', minutes: 26 * 60, owner: DEALING_DESK,
      cause: 'Principal differs by NGN 1,000,000.00. Money market principal must agree exactly.',
      dealRef: 'MMP2026/0000087', counterparty: 'Access Bank Plc', bic: 'ABNGNGLA', currency: 'NGN', amount: 500000000, valueDate: today,
      message: { type: 'MT320', kind: 'CONFIRM', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'ABNGNGLA', reference: 'ACC26112400871', body: mt('MT320', 'ABNGNGLA', 'MERINGLA', [':20:ACC26112400871', ':22A:NEWT', ':22B:CONF', ':17R:B', `:30V:${today.replaceAll('-', '')}`, ':32B:NGN501000000,00', ':37G:18,5000', ':14D:ACT/365']) },
      instrument: 'Money market',
      keys: [
        { key: 'Trade date', ours: day(-1), theirs: day(-1), tol: 'exact' },
        { key: 'Maturity', ours: day(30), theirs: day(30), tol: 'exact' },
        { key: 'Currency', ours: 'NGN', theirs: 'NGN', tol: 'exact' },
        { key: 'Principal', ours: 500000000, theirs: 501000000, tol: 'exact', num: true },
        { key: 'Rate (%)', ours: 18.5, theirs: 18.5, tol: 'mmRate', num: true, dp: 4 },
        { key: 'Counterparty BIC', ours: 'ABNGNGLA', theirs: 'ABNGNGLA', tol: 'exact' },
        { key: 'Settlement account', ours: '0045889201', theirs: '0045889201', tol: 'exact' },
      ],
    },
    {
      kind: 'delivery-swift', status: 'FAILED', minutes: 38, owner: PEOPLE.it,
      cause: 'SWIFT refused the message (NAK H50: the receiving bank is not set up in RMA for this message type). Three retries, 5 minutes apart, all refused. Moved to the Failed queue; Operations and IT were alerted.',
      dealRef: 'FXS2026/0000125', counterparty: 'Guaranty Trust Bank Ltd', bic: 'GTBINGLA', currency: 'USD', amount: 750000, valueDate: tomorrow,
      message: { type: 'MT300', kind: 'CONFIRM', direction: 'Outbound', gateway: 'SWIFT', senderBic: 'MERINGLA', body: mt('MT300', 'MERINGLA', 'GTBINGLA', [':20:EGRCNF2611250311', ':22A:NEWT', ':82A:MERINGLA', ':87A:GTBINGLA', ':36:1453,1000', ':32B:USD750000,00']) },
      nak: 'H50',
      retries: [
        { attempt: 'Original', min: 38, result: 'NAK H50' },
        { attempt: 'Retry 1 of 3', min: 33, result: 'NAK H50' },
        { attempt: 'Retry 2 of 3', min: 28, result: 'NAK H50' },
        { attempt: 'Retry 3 of 3', min: 23, result: 'NAK H50 · moved to the Failed queue · alert sent in 41 s' },
      ],
    },
    {
      kind: 'delivery-swift', status: 'FAILED', minutes: 95, owner: PEOPLE.it,
      cause: 'Time-out: no ACK from SWIFT after three retries 5 minutes apart. Past the 1-hour target.',
      dealRef: 'FXS2026/0000122', counterparty: 'Citibank N.A.', bic: 'CITIUS33', currency: 'USD', amount: 3200000, valueDate: today,
      message: { type: 'pacs.009', kind: 'PAYMENTMSG', direction: 'Outbound', gateway: 'SWIFT', senderBic: 'MERINGLA', body: xml(['<FICdtTrf>', '  <GrpHdr><MsgId>EGRPAY2611250288</MsgId></GrpHdr>', '  <CdtTrfTxInf>', '    <IntrBkSttlmAmt Ccy="USD">3200000.00</IntrBkSttlmAmt>', '    <InstdAgt><FinInstnId><BICFI>CITIUS33</BICFI></FinInstnId></InstdAgt>', '  </CdtTrfTxInf>', '</FICdtTrf>']) },
      retries: [
        { attempt: 'Original', min: 95, result: 'Time-out (no ACK in 5 min)' },
        { attempt: 'Retry 1 of 3', min: 90, result: 'Time-out' },
        { attempt: 'Retry 2 of 3', min: 85, result: 'Time-out' },
        { attempt: 'Retry 3 of 3', min: 80, result: 'Time-out · moved to the Failed queue · alert sent in 38 s' },
      ],
    },
    {
      kind: 'delivery-doc', status: 'FAILED', minutes: 52, owner: PEOPLE.settlements,
      cause: 'E-mail bounced: 550 mailbox not found (treasury.ops@dangotecement.com). Three retries failed.',
      dealRef: 'FXS2026/0000122', counterparty: 'Dangote Cement Plc', bic: '', currency: 'USD', amount: 1500000, valueDate: tomorrow,
      message: { type: 'CONFIRM · PDF', kind: 'CONFIRM', direction: 'Outbound', gateway: 'EMAIL', senderBic: 'MERINGLA', recipient: 'treasury.ops@dangotecement.com', body: 'To: treasury.ops@dangotecement.com\nSubject: Deal confirmation FXS2026/0000122 — Dangote Cement Plc\nAttachment: FXS2026-0000122_confirmation.pdf (182 KB, PDF/A-1b)\n\nDelivery status: 550 5.1.1 Recipient address rejected: mailbox not found' },
      retries: [
        { attempt: 'Original', min: 52, result: '550 mailbox not found' },
        { attempt: 'Retry 1 of 3', min: 47, result: '550 mailbox not found' },
        { attempt: 'Retry 2 of 3', min: 42, result: '550 mailbox not found' },
        { attempt: 'Retry 3 of 3', min: 37, result: 'Bounced · Operations alerted · manual re-send available' },
      ],
      repairFields: [{ field: 'Recipient e-mail', from: 'treasury.ops@dangotecement.com', to: 'treasury@dangote.com' }],
    },
    {
      kind: 'value-date', status: 'PARTIAL MATCH', minutes: 6 * 60, owner: PEOPLE.settlements,
      cause: 'Our value date is a day earlier than the counterparty’s. Agree the date, then send an amendment request (camt.087).',
      dealRef: 'MMP2026/0000087', counterparty: 'Access Bank Plc', bic: 'ABNGNGLA', currency: 'NGN', amount: 300000000, valueDate: today,
      message: { type: 'MT320', kind: 'CONFIRM', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'ABNGNGLA', reference: 'ACC26112500914', body: mt('MT320', 'ABNGNGLA', 'MERINGLA', [':20:ACC26112500914', ':22A:NEWT', `:30V:${tomorrow.replaceAll('-', '')}`, ':32B:NGN300000000,00', ':37G:18,2500']) },
      instrument: 'Money market',
      keys: [
        { key: 'Principal', ours: 300000000, theirs: 300000000, tol: 'exact', num: true },
        { key: 'Rate (%)', ours: 18.25, theirs: 18.25, tol: 'mmRate', num: true, dp: 4 },
        { key: 'Value date', ours: today, theirs: tomorrow, tol: 'exact' },
        { key: 'Counterparty BIC', ours: 'ABNGNGLA', theirs: 'ABNGNGLA', tol: 'exact' },
      ],
    },
    {
      kind: 'allegement', status: 'ALLEGED', minutes: 27 * 60, owner: DEALING_DESK,
      cause: 'United Bank for Africa confirmed an FX trade that Egora has no outbound record of. Check trade capture, then confirm or dispute.',
      dealRef: '', counterparty: 'United Bank for Africa Plc', bic: 'UNAFNGLA', currency: 'USD', amount: 500000, valueDate: tomorrow,
      message: { type: 'MT300', kind: 'CONFIRM', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'UNAFNGLA', reference: 'UBA26112401177', body: mt('MT300', 'UNAFNGLA', 'MERINGLA', [':20:UBA26112401177', ':22A:NEWT', ':82A:UNAFNGLA', ':87A:MERINGLA', ':36:1451,9000', ':32B:USD500000,00', ':33B:NGN725950000,00']) },
      candidates: ['FXS2026/0000125 · Zenith Bank Plc · USD 500,000.00', 'FXS2026/0000219 · Access Bank Plc · USD 2,400,000.00'],
    },
    {
      kind: 'unmatched', status: 'UNMATCHED', minutes: 2 * 1440 + 300, owner: 'Adaeze Nwosu', escalated: true,
      cause: 'Confirmation received from First Bank, with no outbound instruction after T+2. Escalated to a senior dealer; funds frozen. Legal hold after T+3.',
      dealRef: '', counterparty: 'First Bank of Nigeria Ltd', bic: 'FBNINGLA', currency: 'NGN', amount: 750000000, valueDate: day(-1),
      message: { type: 'MT320', kind: 'CONFIRM', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'FBNINGLA', reference: 'FBN26112200455', body: mt('MT320', 'FBNINGLA', 'MERINGLA', [':20:FBN26112200455', ':22A:NEWT', ':22B:CONF', ':32B:NGN750000000,00', ':37G:19,0000']) },
      candidates: ['MMP2026/0000087 · Access Bank Plc · NGN 500,000,000.00', 'SDF2026/0000057 · Central Bank of Nigeria · NGN 1,000,000,000.00'],
    },
    {
      kind: 'nacked', status: 'NACKED', minutes: 3 * 60, owner: PEOPLE.settlements,
      cause: 'Stanbic IBTC NACKed our confirmation: the rate is printed as 1452.75 where they booked 1452.7500 with the forward points shown separately.',
      dealRef: 'FXS2026/0000219', counterparty: 'Stanbic IBTC Bank Plc', bic: 'SBICNGLX', currency: 'USD', amount: 2400000, valueDate: tomorrow,
      message: { type: 'CONFIRM · PDF', kind: 'CONFIRM', direction: 'Outbound', gateway: 'EMAIL', senderBic: 'MERINGLA', reference: messageRef('CONFIRM', today, 142), body: `Document: ${messageRef('CONFIRM', today, 142)} (version 1)\nTo: Stanbic IBTC — Treasury Operations\nNACK received: "Rate and forward points do not agree with our booking."` },
      repairFields: [{ field: 'Rate line', from: '1452.75', to: '1452.7500 (spot 1450.2500 + points 2.5000)' }],
    },
    {
      kind: 'mismatch', status: 'MISMATCH', minutes: 4 * 60, owner: PEOPLE.settlements,
      cause: 'The CSCS trade confirmation shows 499,000 units; our record has 500,000.',
      dealRef: 'BND2026/0000045', counterparty: 'Central Securities Clearing System (CSCS)', bic: 'CSDNNGLA', currency: 'NGN', amount: 489250000, valueDate: tomorrow,
      message: { type: 'Contract note · PDF', kind: 'SEC_RECEIPTMSG', direction: 'Inbound', gateway: 'SFTP', senderBic: 'CSDNNGLA', reference: 'CSCS-TC-2611250019', body: 'CSCS Trade Confirmation CSCS-TC-2611250019\nISIN NGFGN2034S11 · FGN 14.55% APR 2034\nQuantity 499,000 · Price 98.05 · Consideration NGN 489,269,500.00\nSettlement T+1 · Account MERISTEM-CSCS-0041' },
      instrument: 'Document acknowledgement',
      keys: [
        { key: 'ISIN', ours: 'NGFGN2034S11', theirs: 'NGFGN2034S11', tol: 'exact' },
        { key: 'Quantity', ours: 500000, theirs: 499000, tol: 'exact', num: true, dp: 0 },
        { key: 'Price', ours: 97.85, theirs: 98.05, tol: 'exact', num: true, dp: 2 },
        { key: 'Settlement date', ours: tomorrow, theirs: tomorrow, tol: 'exact' },
        { key: 'CSD account', ours: 'MERISTEM-CSCS-0041', theirs: 'MERISTEM-CSCS-0041', tol: 'exact' },
      ],
    },
    {
      kind: 'disputed', status: 'DISPUTED', minutes: 150, owner: DEALING_DESK,
      cause: 'Zenith Bank disputes the match on FXS2026/0000125 (they say the trade was a forward, not a spot). Settlement suspended; Legal and Compliance alerted.',
      dealRef: 'FXS2026/0000125', counterparty: 'Zenith Bank Plc', bic: 'ZEIBNGLA', currency: 'USD', amount: 500000, valueDate: tomorrow,
      message: { type: 'MT396', kind: 'CONFIRM', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'ZEIBNGLA', reference: 'ZEN26112500301', body: mt('MT396', 'ZEIBNGLA', 'MERINGLA', [':20:ZEN26112500301', ':21:EGRCNF2611250219', ':76:/DISP/TRADE BOOKED AS FORWARD 1M', ':11R:300']) },
    },
    {
      kind: 'sanctions', status: 'HELD', minutes: 70, owner: COMPLIANCE_OFFICER,
      cause: 'Possible sanctions hit: the beneficiary name is a 92% match to an entry on the OFAC SDN list. Frozen; no release without Compliance sign-off.',
      dealRef: 'FXS2026/0000219', counterparty: 'Access Bank Plc', bic: 'ABNGNGLA', currency: 'USD', amount: 185000, valueDate: today,
      message: { type: 'pacs.008', kind: 'PAYMENTMSG', direction: 'Outbound', gateway: 'SWIFT', senderBic: 'MERINGLA', body: xml(['<CdtTrfTxInf>', '  <IntrBkSttlmAmt Ccy="USD">185000.00</IntrBkSttlmAmt>', '  <Cdtr><Nm>AL NOOR GENERAL TRADING LLC</Nm><PstlAdr><TwnNm>Dubai</TwnNm><Ctry>AE</Ctry></PstlAdr></Cdtr>', '</CdtTrfTxInf>']) },
      screening: { list: 'OFAC SDN', matched: 'AL-NOOR GENERAL TRADING L.L.C.', score: 92, checked: 'Beneficiary name, address, BIC', refreshed: ago(9 * 60) },
    },
    {
      kind: 'aml', status: 'HELD', minutes: 35, owner: COMPLIANCE_OFFICER,
      cause: 'Above the AML review threshold (USD 10,000 equivalent for this processing org). Held for review before dispatch.',
      dealRef: 'FXS2026/0000123', counterparty: 'Zenith Bank Plc', bic: 'ZEIBNGLA', currency: 'USD', amount: 250000, valueDate: today,
      message: { type: 'pacs.008', kind: 'PAYMENTMSG', direction: 'Outbound', gateway: 'SWIFT', senderBic: 'MERINGLA', body: xml(['<CdtTrfTxInf>', '  <IntrBkSttlmAmt Ccy="USD">250000.00</IntrBkSttlmAmt>', '  <Dbtr><Nm>MTN NIGERIA COMMUNICATIONS PLC</Nm></Dbtr>', '  <Cdtr><Nm>ERICSSON AB</Nm><PstlAdr><TwnNm>Stockholm</TwnNm><Ctry>SE</Ctry></PstlAdr></Cdtr>', '</CdtTrfTxInf>']) },
      screening: { list: 'AML threshold', matched: 'USD 250,000.00 ≥ USD 10,000.00', score: null, checked: 'Amount, per currency and processing org', refreshed: ago(35) },
    },
    {
      kind: 'release', status: 'AWAITING RELEASE', minutes: 45, owner: PEOPLE.checker,
      cause: 'USD 5,000,000.00 is above the USD 1,000,000.00 release limit. A second authorised user who did not book or approve it must release it.',
      dealRef: 'FXS2026/0000122', counterparty: 'JPMorgan Chase Bank, N.A.', bic: 'CHASUS33', currency: 'USD', amount: 5000000, valueDate: today,
      message: { type: 'MT202', kind: 'PAYMENTMSG', direction: 'Outbound', gateway: 'SWIFT', senderBic: 'MERINGLA', body: mt('MT202', 'MERINGLA', 'CHASUS33', [':20:EGRPAY2611250501', ':21:FXS20260000122', `:32A:${yymmdd(today)}USD5000000,00`, ':52A:MERINGLA', ':58A:CHASUS33']) },
      release: { bookedBy: PEOPLE.maker, approvedBy: 'Femi Adewale', limit: 1000000, requestedAt: ago(45) },
    },
    {
      kind: 'release', status: 'AWAITING RELEASE', minutes: 20, owner: PEOPLE.checker2,
      cause: 'EUR 3,000,000.00 is above the EUR 1,000,000.00 release limit. A second authorised user who did not book or approve it must release it.',
      dealRef: 'FXS2026/0000219', counterparty: 'Deutsche Bank AG', bic: 'DEUTDEFF', currency: 'EUR', amount: 3000000, valueDate: today,
      message: { type: 'pacs.009', kind: 'PAYMENTMSG', direction: 'Outbound', gateway: 'SWIFT', senderBic: 'MERINGLA', body: xml(['<FICdtTrf>', '  <CdtTrfTxInf>', '    <IntrBkSttlmAmt Ccy="EUR">3000000.00</IntrBkSttlmAmt>', '    <InstdAgt><FinInstnId><BICFI>DEUTDEFF</BICFI></FinInstnId></InstdAgt>', '  </CdtTrfTxInf>', '</FICdtTrf>']) },
      release: { bookedBy: PEOPLE.me, approvedBy: 'Femi Adewale', limit: 1000000, requestedAt: ago(20) },
    },
    {
      kind: 'cancellation', status: 'BREAK', minutes: 5 * 60, owner: FINANCE_DESK,
      cause: 'Barclays sent a cancellation request (camt.056) after the payment had settled. Raised to Finance: reversal or recall follows the settlement-finality rules.',
      dealRef: 'FXS2026/0000125', counterparty: 'Barclays Bank plc', bic: 'BARCGB22', currency: 'GBP', amount: 420000, valueDate: day(-1),
      message: { type: 'camt.056', kind: 'PAYMENTMSG', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'BARCGB22', reference: 'BARCCXL2611250004', body: xml(['<FIToFIPmtCxlReq>', '  <Undrlyg><TxInf>', '    <OrgnlEndToEndId>FXS20260000125</OrgnlEndToEndId>', '    <OrgnlIntrBkSttlmAmt Ccy="GBP">420000.00</OrgnlIntrBkSttlmAmt>', '    <CxlRsnInf><Rsn><Cd>DUPL</Cd></Rsn></CxlRsnInf>', '  </TxInf></Undrlyg>', '</FIToFIPmtCxlReq>']) },
    },
    {
      kind: 'nostro', status: 'BREAK', minutes: 3 * 60, owner: PEOPLE.settlements,
      cause: 'Timing difference: the item is in our ledger only. It should clear within 1 business day.',
      dealRef: 'FXS2026/0000123', counterparty: 'JPMorgan Chase Bank, N.A.', bic: 'CHASUS33', currency: 'USD', amount: 2000000, valueDate: today,
      message: { type: 'MT950', kind: 'ACCOUNT_STATEMENT', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'CHASUS33', reference: 'CHA9502611250001', body: mt('MT950', 'CHASUS33', 'MERINGLA', [':20:CHA9502611250001', ':25:36012345', ':28C:214/1', `:60F:C${yymmdd(day(-1))}USD18250000,00`, `:62F:C${yymmdd(today)}USD18250000,00`]) },
      nostro: { breakType: 'Timing difference', account: 'USD nostro · JPMorgan Chase NY · 36012345', statement: null, ledger: { ref: 'EGRPAY2611250417', amount: 2000000, valueDate: today, side: 'Debit' } },
    },
    {
      kind: 'nostro', status: 'BREAK', minutes: 9 * 60, owner: PEOPLE.settlements,
      cause: 'Amount difference: the reference matches but the statement shows EUR 25.00 less (correspondent charges).',
      dealRef: 'FXS2026/0000219', counterparty: 'Deutsche Bank AG', bic: 'DEUTDEFF', currency: 'EUR', amount: 1200000, valueDate: day(-1),
      message: { type: 'camt.053', kind: 'ACCOUNT_STATEMENT', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'DEUTDEFF', reference: 'DB053-2611240093', body: xml(['<Stmt>', '  <Acct><Id><Othr><Id>DE89370400440532013000</Id></Othr></Id></Acct>', '  <Ntry>', '    <Amt Ccy="EUR">1199975.00</Amt>', '    <CdtDbtInd>DBIT</CdtDbtInd>', '    <NtryDtls><TxDtls><Refs><EndToEndId>FXS20260000219</EndToEndId></Refs></TxDtls></NtryDtls>', '  </Ntry>', '</Stmt>']) },
      nostro: { breakType: 'Amount difference', account: 'EUR nostro · Deutsche Bank Frankfurt · DE89370400440532013000', statement: { ref: 'FXS20260000219', amount: 1199975, valueDate: day(-1), side: 'Debit' }, ledger: { ref: 'FXS20260000219', amount: 1200000, valueDate: day(-1), side: 'Debit' } },
      repairFields: [{ field: 'Ledger amount (EUR)', from: '1,200,000.00', to: '1,199,975.00 (book EUR 25.00 charges)' }],
    },
    {
      kind: 'nostro', status: 'BREAK', minutes: 40, owner: PEOPLE.settlements,
      cause: 'Missing item: on the statement, not in the Egora ledger. Operations alerted at once.',
      dealRef: '', counterparty: 'Standard Chartered Bank', bic: 'SCBLGB2L', currency: 'GBP', amount: 86500, valueDate: today,
      message: { type: 'MT950', kind: 'ACCOUNT_STATEMENT', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'SCBLGB2L', reference: 'SCB9502611250014', body: mt('MT950', 'SCBLGB2L', 'MERINGLA', [':20:SCB9502611250014', ':25:01234567', `:61:${yymmdd(today)}${yymmdd(today).slice(2)}C86500,00NTRFNONREF//SCB2611250881`, ':86:/INV/UNKNOWN REMITTER']) },
      nostro: { breakType: 'Missing item', account: 'GBP nostro · Standard Chartered London · 01234567', statement: { ref: 'SCB2611250881', amount: 86500, valueDate: today, side: 'Credit' }, ledger: null },
      candidates: ['TRF-2611250044 · Inflow from Dangote Cement Plc · GBP 86,500.00', 'TRF-2611240031 · Inflow from MTN Nigeria · GBP 86,000.00'],
    },
    {
      kind: 'nostro', status: 'BREAK', minutes: 28 * 60, owner: PEOPLE.settlements,
      cause: 'Unknown item: in the Egora ledger but on no received statement. Chase the bank.',
      dealRef: 'FXS2026/0000122', counterparty: 'JPMorgan Chase Bank, N.A.', bic: 'CHASUS33', currency: 'USD', amount: 640000, valueDate: day(-1),
      message: { type: 'MT950', kind: 'ACCOUNT_STATEMENT', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'CHASUS33', reference: 'CHA9502611240001', body: mt('MT950', 'CHASUS33', 'MERINGLA', [':20:CHA9502611240001', ':25:36012345', ':28C:213/1']) },
      nostro: { breakType: 'Unknown item', account: 'USD nostro · JPMorgan Chase NY · 36012345', statement: null, ledger: { ref: 'EGRRCV2611240210', amount: 640000, valueDate: day(-1), side: 'Credit' } },
    },
  ];

  // already worked (feed the "cleared within 24 h" tile and the Closed view)
  const closed = [
    { kind: 'partial', status: 'MATCHED', minutes: 30 * 60, closedAfter: 40, owner: PEOPLE.settlements, cause: 'The amount was 0.005 away from ours, inside the ±0.01 tolerance. Matched and released to settlement.', dealRef: 'FXS2026/0000123', counterparty: 'Zenith Bank Plc', bic: 'ZEIBNGLA', currency: 'USD', amount: 2000000, valueDate: day(-1), message: { type: 'MT300', kind: 'CONFIRM', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'ZEIBNGLA', reference: 'ZEN26112400111', body: mt('MT300', 'ZEIBNGLA', 'MERINGLA', [':20:ZEN26112400111', ':32B:USD2000000,005']) }, instrument: 'FX spot and forward', keys: [{ key: 'Buy amount (USD)', ours: 2000000, theirs: 2000000.005, tol: 'amount', num: true, dp: 3 }] },
    { kind: 'validation', status: 'REPAIRED', minutes: 26 * 60, closedAfter: 12, owner: PEOPLE.maker, cause: 'Field 20 had a character SWIFT does not allow. Repaired and re-sent with the same reference.', dealRef: 'MMP2026/0000087', counterparty: 'Access Bank Plc', bic: 'ABNGNGLA', currency: 'NGN', amount: 500000000, valueDate: day(-1), message: { type: 'MT320', kind: 'CONFIRM', direction: 'Outbound', gateway: 'SWIFT', senderBic: 'MERINGLA', body: mt('MT320', 'MERINGLA', 'ABNGNGLA', [':20:EGRCNF2611240099']) } },
    { kind: 'nostro', status: 'RESOLVED', minutes: 3 * 1440, closedAfter: 20 * 60, owner: PEOPLE.settlements, cause: 'Timing difference cleared on the next statement.', dealRef: 'FXS2026/0000125', counterparty: 'JPMorgan Chase Bank, N.A.', bic: 'CHASUS33', currency: 'USD', amount: 500000, valueDate: day(-3), message: { type: 'MT950', kind: 'ACCOUNT_STATEMENT', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'CHASUS33', reference: 'CHA9502611220001', body: mt('MT950', 'CHASUS33', 'MERINGLA', [':20:CHA9502611220001']) }, nostro: { breakType: 'Timing difference', account: 'USD nostro · JPMorgan Chase NY · 36012345', statement: { ref: 'EGRPAY2611220014', amount: 500000, valueDate: day(-2), side: 'Debit' }, ledger: { ref: 'EGRPAY2611220014', amount: 500000, valueDate: day(-3), side: 'Debit' } } },
    { kind: 'nacked', status: 'ACKED', minutes: 4 * 1440, closedAfter: 6 * 60, owner: PEOPLE.settlements, cause: 'Amended confirmation (version 2, SUPPLEMENT) acknowledged by the counterparty.', dealRef: 'BND2026/0000045', counterparty: 'Stanbic IBTC Bank Plc', bic: 'SBICNGLX', currency: 'NGN', amount: 489250000, valueDate: day(-3), message: { type: 'SUPPLEMENT · PDF', kind: 'SUPPLEMENT', direction: 'Outbound', gateway: 'EMAIL', senderBic: 'MERINGLA', body: 'SUPPLEMENT version 2 of EGR-CONFIRM-20261121-000088' } },
    { kind: 'partial', status: 'MATCHED', minutes: 5 * 1440, closedAfter: 30 * 60, owner: DEALING_DESK, cause: 'Rate corrected by the counterparty after a call. Matched.', dealRef: 'FXS2026/0000219', counterparty: 'Access Bank Plc', bic: 'ABNGNGLA', currency: 'USD', amount: 2400000, valueDate: day(-4), message: { type: 'MT300', kind: 'CONFIRM', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'ABNGNGLA', reference: 'ACC26112000777', body: mt('MT300', 'ABNGNGLA', 'MERINGLA', [':20:ACC26112000777']) } },
    { kind: 'duplicate', status: 'DUPLICATE_REJECTED', minutes: 6 * 1440, closedAfter: 0, owner: PEOPLE.settlements, cause: 'Duplicate MT910 auto-rejected; the sender did not dispute.', dealRef: 'MMP2026/0000087', counterparty: 'Zenith Bank Plc', bic: 'ZEIBNGLA', currency: 'NGN', amount: 50000000, valueDate: day(-6), message: { type: 'MT910', kind: 'RECEIPTMSG', direction: 'Inbound', gateway: 'SWIFT', senderBic: 'ZEIBNGLA', reference: 'ZEN2611190301', body: mt('MT910', 'ZEIBNGLA', 'MERINGLA', [':20:ZEN2611190301']) }, duplicateOf: { ref: 'ZEN2611190301', at: ago(20 * 1440), status: 'MATCHED' } },
  ];

  return [...items.map((x) => build(x, false)), ...closed.map((x) => build(x, true))].sort((a, b) => b.raisedAt.localeCompare(a.raisedAt));
}

function build(x, isClosed) {
  seq += 1;
  const id = `EXC-2026-${String(seq).padStart(4, '0')}`;
  const raisedAt = ago(x.minutes);
  const message = { reference: x.message.reference ?? (x.message.direction === 'Outbound' ? messageRef(x.message.kind, raisedAt.slice(0, 10), 400 + seq) : `IN-${seq}`), ...x.message };
  const fp = fingerprint({ type: message.type, senderBic: message.senderBic, reference: message.reference, amount: x.amount, valueDate: x.valueDate });
  const closedAt = isClosed ? new Date(new Date(raisedAt).getTime() + x.closedAfter * 60e3).toISOString() : null;
  const trail = [audit(x.minutes, 'System', `Exception raised: ${KINDS[x.kind].label}`, { field: 'Status', from: '—', to: isClosed ? '—' : x.status, note: x.cause })];
  if (x.notified) trail.push(audit(x.minutes - 1, 'System', 'Reject notice sent to the sender; Operations notified', { note: 'Inside the 5-minute target' }));
  if (x.retries) trail.push(...x.retries.map((r) => audit(r.min, 'Sender Engine', r.attempt, { note: r.result })));
  if (x.escalated) trail.push(audit(x.minutes - 2 * 1440, 'System', 'Escalated to a senior dealer at T+2', { field: 'Owner', from: DEALING_DESK, to: x.owner }));
  if (x.kind === 'release') trail.push(audit(x.minutes, x.release.approvedBy, 'Payment approved; release requested', { note: `Booked by ${x.release.bookedBy}` }));
  if (isClosed) trail.push({ at: closedAt, user: x.owner, action: `Closed as ${x.status}`, field: 'Status', from: 'Open', to: x.status, note: x.cause });
  return {
    ...x,
    id,
    raisedAt,
    closedAt,
    closed: isClosed,
    message,
    fingerprint: fp,
    uetr: /pacs|MT202|MT103/.test(message.type) ? uetrFrom(id) : null,
    legalHold: false,
    escalated: Boolean(x.escalated),
    audit: trail.reverse(),
  };
}

export const exceptionsStore = createStore(seed());
export const useExceptions = () => useSyncExternalStore(exceptionsStore.subscribe, exceptionsStore.get);
export const findException = (id) => exceptionsStore.get().find((e) => e.id === id) ?? null;

// ---------- age against the service levels (EXC-03, MAT-05) ----------
export function ageOf(e, now = Date.now()) {
  const end = e.closedAt ? new Date(e.closedAt).getTime() : now;
  const mins = Math.max(0, Math.round((end - new Date(e.raisedAt).getTime()) / 60e3));
  const text = mins < 60 ? `${mins} min` : mins < 1440 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${Math.floor(mins / 1440)} d ${Math.floor((mins % 1440) / 60)} h`;
  const k = KINDS[e.kind];
  if (e.closed) return { mins, text, tone: 'done', note: 'Closed' };
  if (k.aging) {
    const d = mins / 1440;
    if (d >= 3) return { mins, text, tone: 'late', note: 'T+3 · legal hold due' };
    if (d >= 2) return { mins, text, tone: 'late', note: 'T+2 · escalate' };
    if (d >= 1) return { mins, text, tone: 'warn', note: 'T+1 · aged' };
    return { mins, text, tone: 'ok', note: 'T+0' };
  }
  if (!k.sla) return { mins, text, tone: 'ok', note: k.slaText };
  if (e.kind === 'validation' && e.notified) return { mins, text, tone: 'ok', note: 'Notified in time' };
  if (mins >= k.sla) return { mins, text, tone: 'late', note: `Past ${k.slaText.toLowerCase()}` };
  if (mins >= k.sla * 0.75) return { mins, text, tone: 'warn', note: k.slaText };
  return { mins, text, tone: 'ok', note: k.slaText };
}
export const pastSla = (e) => !e.closed && ageOf(e).tone === 'late';

export function summary(list) {
  const open = list.filter((e) => !e.closed);
  const breaks = list.filter((e) => e.closed && isBreak(e));
  const fast = breaks.filter((e) => new Date(e.closedAt) - new Date(e.raisedAt) <= 864e5);
  return {
    open: open.length,
    late: open.filter(pastSla).length,
    held: open.filter((e) => queueOf(e) === 'Held' || e.legalHold).length,
    cleared: breaks.length ? Math.round((fast.length / breaks.length) * 100) : 100,
    clearedOf: `${fast.length} of ${breaks.length}`,
  };
}

// ---------- which actions an item offers (§8.5 action table) ----------
export function actionsFor(e) {
  if (e.closed) return [];
  const by = {
    validation: ['repair', 'reject', 'escalate'],
    duplicate: ['reject', 'dispute'],
    partial: ['repair', 'match', 'dispute', 'escalate'],
    'delivery-swift': ['resend', 'repair', 'reject', 'escalate'],
    'delivery-doc': ['resend', 'repair', 'reject', 'escalate'],
    'value-date': ['amend', 'match', 'escalate'],
    allegement: ['match', 'dispute', 'escalate'],
    unmatched: ['match', 'reject', 'escalate'],
    nacked: ['repair', 'escalate'],
    mismatch: ['ack', 'nack', 'repair', 'escalate'],
    disputed: ['match', 'escalate', 'reject'],
    sanctions: ['release', 'block'],
    aml: ['release', 'block'],
    release: ['releasePayment', 'reject'],
    cancellation: ['finance', 'reject'],
    nostro: e.nostro?.breakType === 'Unknown item' ? ['chase', 'resolve', 'escalate'] : e.nostro?.breakType === 'Timing difference' ? ['resolve', 'escalate'] : ['match', 'repair', 'escalate'],
  };
  return e.legalHold ? [] : by[e.kind] ?? [];
}

// four-eyes (CMP-07): the releaser is not the booker or the approver
export function releaseBlock(e, user = ME) {
  if (!e.release) return null;
  if (user === e.release.bookedBy) return 'You booked this payment. A second authorised user must release it.';
  if (user === e.release.approvedBy) return 'You approved this payment. A second authorised user must release it.';
  return null;
}

// ---------- actions: each writes the audit trail (user, UTC time, old / new) ----------
const now = () => new Date().toISOString();
function patch(id, fn) {
  exceptionsStore.set((list) => list.map((e) => (e.id === id ? fn(e) : e)));
}
const entry = (action, more = {}) => ({ at: now(), user: ME, action, ...more });
const close = (e, status, action, more = {}) => ({ ...e, status, closed: true, closedAt: now(), audit: [entry(action, { field: 'Status', from: e.status, to: status, ...more }), ...e.audit] });

export function runAction(id, action, { comment = '', values = [], record = '', contact = '', owner = '' } = {}) {
  patch(id, (e) => {
    switch (action) {
      case 'ack':
        return close(e, 'ACKED', 'ACKED: all fields agree with Egora’s records', { note: comment });
      case 'nack':
        return { ...e, status: 'NACKED', audit: [entry('NACKED: discrepancy found; counterparty told', { field: 'Status', from: e.status, to: 'NACKED', note: comment }), ...e.audit] };
      case 'match':
        return close(e, 'MATCHED', `MATCH: matched to ${record}; settlement release started`, { note: comment });
      case 'repair':
        return {
          ...close(e, 'REPAIRED', 'REPAIR: values corrected; the message re-enters matching', { note: comment }),
          audit: [...values.map((v) => entry('Field repaired', { field: v.field, from: v.from, to: v.to })), entry('REPAIR: values corrected; the message re-enters matching', { field: 'Status', from: e.status, to: 'REPAIRED', note: comment }), ...e.audit],
        };
      case 'resend':
        return {
          ...e,
          status: 'SENT',
          audit: [entry(`Re-sent with the same reference ${e.message.reference} (never sent twice)`, { field: 'Status', from: e.status, to: 'SENT', note: comment }), ...e.audit],
        };
      case 'reject':
        return close(e, 'REJECTED', 'REJECT: rejection notice sent to the originator', { note: comment });
      case 'escalate':
        return { ...e, escalated: true, owner: contact, audit: [entry('ESCALATE: moved to the escalation queue; contact alerted', { field: 'Owner', from: e.owner, to: contact, note: comment }), ...e.audit] };
      case 'dispute':
        return { ...e, status: 'DISPUTED', kind: 'disputed', audit: [entry('Dispute raised; settlement suspended; Legal and Compliance alerted', { field: 'Status', from: e.status, to: 'DISPUTED', note: comment }), ...e.audit] };
      case 'release':
        return close(e, 'READY_TO_SEND', 'Released by Compliance; back to the Sender Engine', { note: comment });
      case 'block':
        return close(e, 'BLOCKED', 'Blocked by Compliance; the payment will not be sent', { note: comment });
      case 'releasePayment':
        return close(e, 'READY_TO_SEND', 'Released (four-eyes); back to the Sender Engine', { note: comment });
      case 'amend':
        return { ...e, status: 'AMENDMENT SENT', audit: [entry('Amendment request sent (camt.087)', { field: 'Value date', from: e.valueDate, to: values[0]?.to ?? e.valueDate, note: comment }), ...e.audit] };
      case 'finance':
        return { ...e, status: 'WITH FINANCE', owner: FINANCE_DESK, audit: [entry('Raised to Finance for reversal or recall', { field: 'Owner', from: e.owner, to: FINANCE_DESK, note: comment }), ...e.audit] };
      case 'chase':
        return { ...e, audit: [entry(`Query sent to ${e.counterparty} (MT n95)`, { note: comment }), ...e.audit] };
      case 'resolve':
        return close(e, 'RESOLVED', 'Resolved', { note: comment });
      case 'assign':
        return { ...e, owner, audit: [entry('Assigned', { field: 'Owner', from: e.owner, to: owner, note: comment }), ...e.audit] };
      case 'holdOn':
        return { ...e, legalHold: true, audit: [entry('Legal hold placed', { field: 'Legal hold', from: 'No', to: 'Yes', note: comment }), ...e.audit] };
      case 'holdOff':
        return { ...e, legalHold: false, audit: [entry('Legal hold lifted', { field: 'Legal hold', from: 'Yes', to: 'No', note: comment }), ...e.audit] };
      default:
        return e;
    }
  });
  // the network answers a re-send
  if (action === 'resend') {
    setTimeout(() => patch(id, (e) => (e.status === 'SENT' ? { ...close(e, 'DELIVERED', 'Network ACK received'), audit: [{ at: now(), user: 'SWIFT', action: 'ACK received: delivered', field: 'Status', from: 'SENT', to: 'DELIVERED' }, ...e.audit] } : e)), 2500);
  }
}

// bulk (EXC-06): assign many; re-send the delivery failures among them
export function bulkAssign(ids, owner) {
  ids.forEach((id) => runAction(id, 'assign', { owner, comment: 'Bulk assign' }));
}
export function bulkResend(ids) {
  const list = exceptionsStore.get().filter((e) => ids.includes(e.id));
  const ok = list.filter((e) => actionsFor(e).includes('resend'));
  ok.forEach((e) => runAction(e.id, 'resend', { comment: 'Bulk re-send' }));
  return { sent: ok.length, skipped: list.length - ok.length };
}

// ---------- Home › My Work: high-value payment releases (CMP-07) ----------
export function useExceptionTasks() {
  const list = useExceptions();
  return useMemo(
    () =>
      list
        .filter((e) => e.kind === 'release' && !e.closed)
        .map((e) => ({
          id: `exc-${e.id}`,
          category: 'messaging',
          ref: e.message.reference,
          product: `Release ${e.message.type} · ${e.currency} ${Number(e.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })} to ${e.counterparty}`,
          from: roleOf(e.release.approvedBy),
          to: 'Payment releaser (four-eyes)',
          user: e.release.approvedBy,
          submitted: e.release.requestedAt,
          status: 'Submitted',
          path: exceptionPath(e.id),
        })),
    [list]
  );
}

export const ownerRole = roleOf;
export const utc = (iso) => (iso ? `${iso.slice(0, 16).replace('T', ' ')} UTC` : '—');
