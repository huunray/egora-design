// Messaging › GPI Tracker store (spec §5, §9 F5, §10, §11 R12–R16 and R20, §12, §16).
// CONTRACT (used by routes, breadcrumbs and Home › My Work): useGpiPayments() · findGpiPayment(uetr) · useGpiTasks() · gpiStore.
// Everything else here: the limits, the alerts and "Action due" worked out from them, the recalls (both ways), what we
// do with an incoming payment that is with us, and the SWIFT messages behind each payment. Demo times follow the real
// clock, so waiting times and alerts are always live.
import { useMemo, useSyncExternalStore } from 'react';
import { OUR_BANK, PEOPLE, GPI_REASONS, REJECT_REASONS, RECALL_REASONS, NOSTROS, bankName, createStore, ago, daysAgo, elapsed, fmtDay, fmtMoney, fmtStamp, minutesSince, uetrFrom } from './common.js';
import { outgoingStore } from './outgoing.js';
import { MESSAGING_BASE } from '../../config/messaging.js';

export const GPI_BASE = `${MESSAGING_BASE}/gpi-tracker`;
export const paymentPath = (uetr) => `${GPI_BASE}/${uetr}`;

/* ---------- switches (spec §17): turned off, not deleted ---------- */

export const SHOW_OVERVIEW_CHARTS = false; // Overview ends with Needs Attention Now; the two charts are hidden
export const SHOW_LINKED_CARD = false; // the "Linked in Egora" card is hidden; a possible duplicate shows as an amber banner
export const SHOW_QUICK_PHRASES = false; // the SWIFT composer's quick phrases are hidden; Pre-fill replaces them
export const SHOW_FIELD_HELP = false; // the help lines under To and Send as are hidden

/* ---------- limits (spec §5.2 Change Limits) ---------- */

export const DEFAULT_LIMITS = { hopHours: 4, e2eHours: 24, inboundMin: 120, nonGpiHours: 24 };
export const LIMIT_FIELDS = [
  { key: 'hopHours', label: 'Held at one bank', unit: 'hours', tip: 'Alert when one bank has held our payment this long without passing it on.' },
  { key: 'e2eHours', label: 'End to end', unit: 'hours', tip: 'Alert when a payment has taken this long from sending and the beneficiary is still not credited.' },
  { key: 'inboundMin', label: 'Time to confirm an incoming payment', unit: 'minutes', tip: 'Once money for our customer is with us, we must tell the network within this time.' },
  { key: 'nonGpiHours', label: 'No update after a bank not on gpi', unit: 'hours', tip: 'Alert when a bank that does not report to the Tracker has been silent this long.' },
];
export const limitsSentence = (l) =>
  `Alerts when a bank holds a payment over ${l.hopHours} h, ${l.e2eHours} h end to end, confirm incoming within ${l.inboundMin} min, no update after a bank not on gpi over ${l.nonGpiHours} h`;

/* ---------- references, SWIFT text ---------- */

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const yymmdd = (iso) => {
  const d = new Date(iso);
  return `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
};
const ourRef = (iso, n) => `MER-PAY-${yymmdd(iso)}${String(n).padStart(5, '0')}`;
// MT references are at most 16 characters: MER-PAY-26112400004 → MER26112400004
export const shortRef = (ref) => ref.replace('-PAY-', '').replace(/[^A-Z0-9]/gi, '').slice(0, 16);
const swiftAmount = (n) => `${Number(n).toFixed(2).replace('.', ',')}`;
const ddMon = (iso) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}${MON[d.getMonth()]}${String(d.getFullYear()).slice(2)}`;
};

function paymentDoc(p) {
  const first = p.hops[0];
  const next = p.hops[1];
  const benBank = p.hops[p.hops.length - 1];
  if (p.messageType.startsWith('pacs')) {
    const raw = [
      `<AppHdr><Fr>${first.bic}</Fr><To>${next?.bic ?? ''}</To><MsgDefIdr>${p.messageType === 'pacs.009' ? 'pacs.009.001.08' : 'pacs.008.001.08'}</MsgDefIdr></AppHdr>`,
      `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:${p.messageType === 'pacs.009' ? 'pacs.009.001.08' : 'pacs.008.001.08'}">`,
      `  <${p.messageType === 'pacs.009' ? 'FICdtTrf' : 'FIToFICstmrCdtTrf'}>`,
      `    <GrpHdr><MsgId>${p.ourReference}</MsgId><CreDtTm>${p.startedAt.slice(0, 19)}</CreDtTm><NbOfTxs>1</NbOfTxs></GrpHdr>`,
      '    <CdtTrfTxInf>',
      `      <PmtId><InstrId>${p.ourReference}</InstrId><EndToEndId>${p.invoice ?? p.ourReference}</EndToEndId><UETR>${p.uetr}</UETR></PmtId>`,
      `      <IntrBkSttlmAmt Ccy="${p.currency}">${Number(p.instructedAmount).toFixed(2)}</IntrBkSttlmAmt>`,
      `      <ChrgBr>${p.chargeBearer === 'SHA' ? 'SHAR' : p.chargeBearer === 'OUR' ? 'DEBT' : 'CRED'}</ChrgBr>`,
      `      <Dbtr><Nm>${p.direction === 'Outward' ? p.customer : p.counterparty}</Nm></Dbtr>`,
      `      <DbtrAgt><FinInstnId><BICFI>${first.bic}</BICFI></FinInstnId></DbtrAgt>`,
      `      <CdtrAgt><FinInstnId><BICFI>${benBank.bic}</BICFI></FinInstnId></CdtrAgt>`,
      `      <Cdtr><Nm>${p.direction === 'Outward' ? p.counterparty : p.customer}</Nm></Cdtr>`,
      `      <RmtInf><Ustrd>${p.invoice ? `INVOICE ${p.invoice}` : 'TRADE PAYMENT'}</Ustrd></RmtInf>`,
      '    </CdtTrfTxInf>',
      `  </${p.messageType === 'pacs.009' ? 'FICdtTrf' : 'FIToFICstmrCdtTrf'}>`,
      '</Document>',
    ].join('\n');
    return {
      id: `${p.uetr}-pay`,
      type: p.messageType,
      name: p.messageType === 'pacs.009' ? 'FI to FI credit transfer' : 'FI to FI customer credit transfer',
      direction: p.direction === 'Outward' ? 'Sent' : 'Received',
      at: p.startedAt,
      summary: `${fmtMoney(p.currency, p.instructedAmount)} ${p.direction === 'Outward' ? 'to' : 'from'} ${p.counterparty}`,
      mx: true,
      readable: [
        ['Message ID', p.ourReference],
        ['UETR', p.uetr],
        ['Settlement amount', fmtMoney(p.currency, p.instructedAmount)],
        ['Charges', p.chargeBearer],
        ['Debtor', p.direction === 'Outward' ? p.customer : p.counterparty],
        ['Debtor agent', `${bankName(first.bic)} (${first.bic})`],
        ['Creditor agent', `${benBank.bank} (${benBank.bic})`],
        ['Creditor', p.direction === 'Outward' ? p.counterparty : p.customer],
        ['Remittance', p.invoice ? `Invoice ${p.invoice}` : 'Trade payment'],
      ],
      raw,
    };
  }
  const raw = [
    `{1:F01${first.bic.padEnd(8, 'X').slice(0, 8)}AXXX0000000000}{2:I${p.messageType.slice(2)}${(next?.bic ?? '').padEnd(8, 'X').slice(0, 8)}XXXXN}{3:{108:${shortRef(p.ourReference)}}{121:${p.uetr}}}{4:`,
    `:20:${shortRef(p.ourReference)}`,
    ':23B:CRED',
    `:32A:${yymmdd(p.startedAt)}${p.currency}${swiftAmount(p.instructedAmount)}`,
    `:50K:/0012345678`,
    (p.direction === 'Outward' ? p.customer : p.counterparty).toUpperCase().slice(0, 35),
    `:57A:${benBank.bic}`,
    `:59:/${p.beneficiaryAccount ?? 'GB29NWBK60161331926819'}`,
    (p.direction === 'Outward' ? p.counterparty : p.customer).toUpperCase().slice(0, 35),
    `:70:${p.invoice ? `INV ${p.invoice}` : 'TRADE PAYMENT'}`,
    `:71A:${p.chargeBearer}`,
    '-}',
  ].join('\n');
  return {
    id: `${p.uetr}-pay`,
    type: p.messageType,
    name: 'Single customer credit transfer',
    direction: p.direction === 'Outward' ? 'Sent' : 'Received',
    at: p.startedAt,
    summary: `${fmtMoney(p.currency, p.instructedAmount)} ${p.direction === 'Outward' ? 'to' : 'from'} ${p.counterparty}`,
    readable: [
      ['Transaction reference (:20:)', shortRef(p.ourReference)],
      ['UETR (121)', p.uetr],
      ['Value date, currency, amount (:32A:)', `${fmtDay(p.startedAt)} · ${fmtMoney(p.currency, p.instructedAmount)}`],
      ['Ordering customer (:50K:)', p.direction === 'Outward' ? p.customer : p.counterparty],
      ['Account with institution (:57A:)', `${benBank.bank} (${benBank.bic})`],
      ['Beneficiary (:59:)', p.direction === 'Outward' ? p.counterparty : p.customer],
      ['Remittance information (:70:)', p.invoice ? `INV ${p.invoice}` : 'Trade payment'],
      ['Details of charges (:71A:)', p.chargeBearer],
    ],
    raw,
  };
}

const returnDoc = (p, { by, bic, reason, amount, charges, note, at, ours = false }) => ({
  id: `${p.uetr}-ret${ours ? '-ours' : ''}`,
  type: p.messageType.startsWith('pacs') || ours ? 'pacs.004' : 'MT103 RETN',
  name: 'Payment return',
  direction: ours ? 'Sent' : 'Received',
  at,
  summary: `${fmtMoney(p.currency, amount)} back · ${reason} ${REJECT_REASONS[reason] ?? ''}`.trim(),
  mx: p.messageType.startsWith('pacs') || ours,
  readable: [
    ['Returned by', `${by} (${bic})`],
    ['Original UETR', p.uetr],
    ['Original reference', p.ourReference],
    ['Return reason', `${reason} — ${REJECT_REASONS[reason] ?? reason}`],
    ['Returned amount', fmtMoney(p.currency, amount)],
    ['Charges taken', fmtMoney(p.currency, charges)],
    ['Note', note || '—'],
  ],
  raw: [
    `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.004.001.09">`,
    '  <PmtRtr>',
    `    <GrpHdr><MsgId>RTN${shortRef(p.ourReference)}</MsgId><NbOfTxs>1</NbOfTxs></GrpHdr>`,
    '    <TxInf>',
    `      <OrgnlUETR>${p.uetr}</OrgnlUETR>`,
    `      <RtrdIntrBkSttlmAmt Ccy="${p.currency}">${Number(amount).toFixed(2)}</RtrdIntrBkSttlmAmt>`,
    `      <ChrgsInf><Amt Ccy="${p.currency}">${Number(charges).toFixed(2)}</Amt><Agt><FinInstnId><BICFI>${bic}</BICFI></FinInstnId></Agt></ChrgsInf>`,
    `      <RtrRsnInf><Rsn><Cd>${reason}</Cd></Rsn>${note ? `<AddtlInf>${note}</AddtlInf>` : ''}</RtrRsnInf>`,
    '    </TxInf>',
    '  </PmtRtr>',
    '</Document>',
  ].join('\n'),
});

const recallDoc = (p, r, { answer = null, at } = {}) => {
  const mx = p.messageType.startsWith('pacs');
  if (answer) {
    return {
      id: `${r.id}-ans`,
      type: mx ? 'camt.029' : 'MT196',
      name: mx ? 'Resolution of investigation' : 'Answers',
      direction: r.direction === 'Outward' ? 'Received' : 'Sent',
      at,
      summary: `${answer === 'Accepted' ? 'Recall accepted' : 'Recall rejected'}${r.answerNote ? ` · ${r.answerNote}` : ''}`,
      mx,
      readable: [
        ['Answer to', r.reference],
        ['Status', answer === 'Accepted' ? 'CNCL — cancelled as requested' : 'RJCR — rejected'],
        ['Note', r.answerNote || '—'],
      ],
      raw: mx
        ? `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.029.001.11">\n  <RsltnOfInvstgtn>\n    <Sts><Conf>${answer === 'Accepted' ? 'CNCL' : 'RJCR'}</Conf></Sts>\n    <CxlDtls><TxInfAndSts><OrgnlUETR>${p.uetr}</OrgnlUETR></TxInfAndSts></CxlDtls>\n  </RsltnOfInvstgtn>\n</Document>`
        : `{1:F01MERINGLAXXX0000000000}{2:O196${r.counterpartyBic}XXXXN}{4:\n:20:ANS${shortRef(p.ourReference).slice(3)}\n:21:${shortRef(p.ourReference)}\n:76:/${answer === 'Accepted' ? 'CNCL' : 'RJCR'}/\n-}`,
    };
  }
  return {
    id: `${r.id}-req`,
    type: mx ? 'camt.056' : 'MT192',
    name: mx ? 'Payment cancellation request' : 'Request for cancellation',
    direction: r.direction === 'Outward' ? 'Sent' : 'Received',
    at,
    summary: `Recall · ${r.reason} ${RECALL_REASONS[r.reason] ?? ''}`.trim(),
    mx,
    readable: [
      ['From', r.direction === 'Outward' ? `${OUR_BANK.name} (${OUR_BANK.bic})` : `${r.counterpartyBank} (${r.counterpartyBic})`],
      ['To', r.direction === 'Outward' ? `${r.counterpartyBank} (${r.counterpartyBic})` : `${OUR_BANK.name} (${OUR_BANK.bic})`],
      ['Original reference', r.reference],
      ['Original UETR', p.uetr],
      ['Amount', fmtMoney(r.currency, r.amount)],
      ['Reason', `${r.reason} — ${RECALL_REASONS[r.reason] ?? r.reason}`],
      ['Note', r.note || '—'],
    ],
    raw: mx
      ? `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.056.001.10">\n  <FIToFIPmtCxlReq>\n    <Undrlyg><TxInf>\n      <OrgnlInstrId>${r.reference}</OrgnlInstrId>\n      <OrgnlUETR>${p.uetr}</OrgnlUETR>\n      <OrgnlIntrBkSttlmAmt Ccy="${r.currency}">${Number(r.amount).toFixed(2)}</OrgnlIntrBkSttlmAmt>\n      <CxlRsnInf><Rsn><Cd>${r.reason === 'NARR' ? 'NARR' : r.reason}</Cd></Rsn>${r.note ? `<AddtlInf>${r.note}</AddtlInf>` : ''}</CxlRsnInf>\n    </TxInf></Undrlyg>\n  </FIToFIPmtCxlReq>\n</Document>`
      : `{1:F01MERINGLAXXX0000000000}{2:I192${r.counterpartyBic}XXXXN}{3:{121:${p.uetr}}}{4:\n:20:RCL${shortRef(p.ourReference).slice(3)}\n:21:${shortRef(p.ourReference)}\n:11S:103\n${ddMon(p.startedAt).slice(0, 6)}\n:79:/${r.reason}/${(r.note || RECALL_REASONS[r.reason] || '').toUpperCase().slice(0, 40)}\n-}`,
  };
};

/* ---------- demo payments (spec §16, our customers and banks) ---------- */

const hop = (bic, bank, role, onGpi, status, reason, at, extra = {}) => ({ bic, bank, role, onGpi, status, reason, at, ...extra });
const OUR = (status, reason, at, extra) => hop(OUR_BANK.bic, OUR_BANK.name, 'Our bank', true, status, reason, at, extra);
const JPM = (status, reason, at, extra) => hop('CHASUS33', 'JPMorgan Chase Bank, N.A.', 'Correspondent', true, status, reason, at, extra);

function seed() {
  const P = [];
  const add = (p) => {
    const full = { chargeBearer: 'SHA', messages: [], activity: [], inward: {}, ...p };
    full.uetr = full.uetr ?? uetrFrom(full.ourReference);
    full.messages = [paymentDoc(full), ...full.messages];
    P.push(full);
    return full;
  };

  // A · credited (MT103)
  const tA = daysAgo(1, 9, 30);
  add({
    direction: 'Outward',
    ourReference: ourRef(tA, 10001),
    customer: 'MTN Nigeria Communications Plc',
    counterparty: 'Ericsson AB',
    messageType: 'MT103',
    instructedAmount: 45230,
    creditedAmount: 45205,
    currency: 'USD',
    startedAt: tA,
    invoice: 'ERI-2026-0911',
    transferRef: 'TRF-000412',
    hops: [
      OUR('ACSP', 'G000', tA),
      JPM('ACSP', 'G000', new Date(new Date(tA).getTime() + 40 * 60e3).toISOString(), { deducted: 15 }),
      hop('HANDSESS', 'Svenska Handelsbanken AB', 'Beneficiary bank', true, 'ACCC', null, new Date(new Date(tA).getTime() + 125 * 60e3).toISOString(), { deducted: 10 }),
    ],
  });

  // H · the earlier payment the Dangote one may duplicate (credited)
  const tH = daysAgo(3, 11, 5);
  const original = add({
    direction: 'Outward',
    ourReference: ourRef(tH, 31),
    customer: 'Dangote Cement Plc',
    counterparty: 'HeidelbergCement AG',
    messageType: 'pacs.008',
    instructedAmount: 1200000,
    creditedAmount: 1199955,
    currency: 'EUR',
    startedAt: tH,
    invoice: 'HC-2026-0412',
    dealRef: 'FXS2026/0000122',
    hops: [
      OUR('ACSP', 'G000', tH),
      hop('DEUTDEFF', 'Deutsche Bank AG', 'Correspondent', true, 'ACSP', 'G000', new Date(new Date(tH).getTime() + 70 * 60e3).toISOString(), { deducted: 25 }),
      hop('COBADEFF', 'Commerzbank AG', 'Beneficiary bank', true, 'ACCC', null, new Date(new Date(tH).getTime() + 180 * 60e3).toISOString(), { deducted: 20 }),
    ],
  });

  // B · still with Deutsche Bank, beyond the hop limit (and end to end); a possible duplicate of H
  const tB = ago(30 * 60);
  add({
    direction: 'Outward',
    ourReference: ourRef(tB, 4),
    customer: 'Dangote Cement Plc',
    counterparty: 'HeidelbergCement AG',
    messageType: 'pacs.008',
    instructedAmount: 1200000,
    currency: 'EUR',
    startedAt: tB,
    invoice: 'HC-2026-0412',
    dealRef: 'FXS2026/0000122',
    transferRef: 'TRF-000437',
    duplicateOf: { ref: original.ourReference, uetr: original.uetr, why: 'same invoice HC-2026-0412, same amount and beneficiary' },
    hops: [
      OUR('ACSP', 'G000', tB),
      hop('DEUTDEFF', 'Deutsche Bank AG', 'Correspondent', true, 'ACSP', 'G000', ago(26 * 60), { deducted: 25 }),
      hop('COBADEFF', 'Commerzbank AG', 'Beneficiary bank', true),
    ],
  });

  // C · returned, AC04 account closed (pacs.008)
  const tC = daysAgo(2, 10, 0);
  const at = (mins) => new Date(new Date(tC).getTime() + mins * 60e3).toISOString();
  const pC = add({
    direction: 'Outward',
    ourReference: ourRef(tC, 19),
    customer: 'BUA Foods Plc',
    counterparty: 'Pacific Grain Corp',
    messageType: 'pacs.008',
    instructedAmount: 1750000,
    currency: 'USD',
    startedAt: tC,
    invoice: 'PGC-88120',
    transferRef: 'TRF-000398',
    hops: [
      OUR('ACSP', 'G000', tC),
      JPM('ACSP', 'G000', at(35), { deducted: 0 }),
      hop('WFBIUS6S', 'Wells Fargo Bank, N.A.', 'Beneficiary bank', true, 'RJCT', 'AC04', at(190), { note: 'Beneficiary account closed in June.' }),
    ],
    returnHops: [
      { bic: 'WFBIUS6S', bank: 'Wells Fargo Bank, N.A.', step: 'Sent it back', at: at(300), deducted: 50, reason: 'AC04', note: 'Beneficiary account closed in June; please confirm new details with the customer.' },
      { bic: 'CHASUS33', bank: 'JPMorgan Chase Bank, N.A.', step: 'Passed it back', at: at(360), deducted: 25 },
      { bic: OUR_BANK.bic, bank: OUR_BANK.name, step: 'Money back with us', at: at(410), amount: 1749925 },
    ],
    returnedAmount: 1749925,
    returnNote: 'Beneficiary account closed in June; please confirm new details with the customer.',
  });
  pC.messages.push(returnDoc(pC, { by: 'Wells Fargo Bank, N.A.', bic: 'WFBIUS6S', reason: 'AC04', amount: 1749925, charges: 75, note: pC.returnNote, at: at(300) }));

  // D · passed to a bank not on gpi, silent too long (and end to end)
  const tD = ago(34 * 60);
  add({
    direction: 'Outward',
    ourReference: ourRef(tD, 11),
    customer: 'Nestle Nigeria Plc',
    counterparty: 'Swiss Packaging AG',
    messageType: 'MT103',
    instructedAmount: 310000,
    currency: 'USD',
    startedAt: tD,
    invoice: 'SPA-4471',
    hops: [OUR('ACSP', 'G000', tD), JPM('ACSP', 'G001', ago(28 * 60), { deducted: 20 }), hop('BCVLCH2L', 'Banque Cantonale Vaudoise', 'Beneficiary bank', false)],
  });

  // E · recall requested (sent, waiting for their answer)
  const tE = ago(6 * 60);
  const pE = add({
    direction: 'Outward',
    ourReference: ourRef(tE, 9),
    customer: 'Lafarge Africa Plc',
    counterparty: 'Maquinaria Iberica SA',
    messageType: 'MT103',
    instructedAmount: 95000,
    currency: 'USD',
    startedAt: tE,
    invoice: 'MI-2026-0412',
    hops: [OUR('ACSP', 'G000', tE), JPM('ACSP', 'G000', ago(5 * 60), { deducted: 15 }), hop('CAIXESBB', 'CaixaBank SA', 'Beneficiary bank', true)],
  });

  // F · a recall waiting for the payments supervisor (four-eyes, in My Work)
  const tF = ago(90);
  const pF = add({
    direction: 'Outward',
    ourReference: ourRef(tF, 27),
    customer: 'Paystack Payments Limited',
    counterparty: 'Stripe Payments Europe Ltd',
    messageType: 'pacs.008',
    instructedAmount: 18400,
    currency: 'EUR',
    startedAt: tF,
    invoice: 'STR-INV-20931',
    hops: [OUR('ACSP', 'G000', tF), hop('DEUTDEFF', 'Deutsche Bank AG', 'Correspondent', true, 'ACSP', 'G000', ago(60), { deducted: 10 }), hop('CITIIE2X', 'Citibank Europe plc', 'Beneficiary bank', true)],
  });

  // G · our own FX settlement (pacs.009), moving normally
  const tG = ago(120);
  add({
    direction: 'Outward',
    ourReference: ourRef(tG, 33),
    customer: 'Meristem Securities (own account)',
    counterparty: 'Zenith Bank Plc',
    messageType: 'pacs.009',
    instructedAmount: 2000000,
    currency: 'USD',
    startedAt: tG,
    dealRef: 'FXS2026/0000123',
    transferRef: 'TRF-000441',
    hops: [OUR('ACSP', 'G000', tG), JPM('ACSP', 'G000', ago(108)), hop('CITIUS33', 'Citibank N.A.', 'Intermediary', true, 'ACSP', 'G000', ago(60)), hop('ZEIBNGLA', 'Zenith Bank Plc', 'Beneficiary bank', true)],
  });

  /* incoming (built from the settlement transfers we receive) */

  // I1 · with us, matched, our confirmation overdue; Barclays asks us to recall it
  const tI1 = ago(3 * 60);
  const pI1 = add({
    direction: 'Inward',
    ourReference: 'BARC26112409921',
    customer: 'Paystack Payments Limited',
    counterparty: 'Hartwell Cocoa Trading Ltd, London',
    messageType: 'MT103',
    instructedAmount: 120000,
    currency: 'USD',
    startedAt: tI1,
    inflowPaymentId: 'TRF-000445',
    hops: [
      hop('BARCGB22', 'Barclays Bank plc', 'Ordering bank', true, 'ACSP', 'G000', tI1),
      JPM('ACSP', 'G000', ago(150), { deducted: 15 }),
      OUR('ACSP', 'G002', ago(144), { explicit: true, role: 'Beneficiary bank' }),
    ],
  });
  pI1.hops[2].role = 'Our bank';

  // I2 · with us 4 d 19 h, funds not matched in our nostro
  const tI2 = ago((4 * 24 + 19) * 60 + 40);
  add({
    direction: 'Inward',
    ourReference: 'BKCH2611190044',
    customer: 'Dangote Cement Plc',
    counterparty: 'Sinoma International Engineering Co., Shanghai',
    messageType: 'pacs.008',
    instructedAmount: 480000,
    currency: 'USD',
    startedAt: tI2,
    inflowPaymentId: 'TRF-000417',
    hops: [hop('BKCHCNBJ', 'Bank of China Ltd', 'Ordering bank', true, 'ACSP', 'G000', tI2), JPM('ACSP', 'G000', ago((4 * 24 + 19) * 60 + 5), { deducted: 20 }), OUR('ACSP', 'G004', ago((4 * 24 + 19) * 60), { explicit: true })],
  });

  // I3 · with us, matched, confirmation due within the limit
  const tI3 = ago(75);
  add({
    direction: 'Inward',
    ourReference: 'INGB2611240173',
    customer: 'Nigerian Breweries Plc',
    counterparty: 'Heineken International BV, Amsterdam',
    messageType: 'pacs.008',
    instructedAmount: 250000,
    currency: 'EUR',
    startedAt: tI3,
    inflowPaymentId: 'TRF-000446',
    hops: [hop('INGBNL2A', 'ING Bank N.V.', 'Ordering bank', true, 'ACSP', 'G000', tI3), hop('DEUTDEFF', 'Deutsche Bank AG', 'Correspondent', true, 'ACSP', 'G000', ago(55), { deducted: 10 }), OUR('ACSP', 'G002', ago(50), { explicit: true })],
  });

  // I4 · credited (final)
  const tI4 = daysAgo(1, 14, 10);
  add({
    direction: 'Inward',
    ourReference: 'MIDL2611231188',
    customer: 'MTN Nigeria Communications Plc',
    counterparty: 'Vodafone Group Plc, London',
    messageType: 'MT103',
    instructedAmount: 75000,
    creditedAmount: 74980,
    currency: 'GBP',
    startedAt: tI4,
    inflowPaymentId: 'TRF-000429',
    hops: [hop('MIDLGB22', 'HSBC Bank plc', 'Ordering bank', true, 'ACSP', 'G000', tI4), hop('SCBLGB2L', 'Standard Chartered Bank', 'Correspondent', true, 'ACSP', 'G000', new Date(new Date(tI4).getTime() + 30 * 60e3).toISOString(), { deducted: 20 }), OUR('ACCC', null, new Date(new Date(tI4).getTime() + 95 * 60e3).toISOString(), { explicit: true })],
  });

  // I5 · with us, we told the sender it is pending (documents)
  const tI5 = ago(26 * 60);
  const pI5 = add({
    direction: 'Inward',
    ourReference: 'HAND2611230512',
    customer: 'MTN Nigeria Communications Plc',
    counterparty: 'Ericsson AB, Stockholm',
    messageType: 'pacs.008',
    instructedAmount: 60000,
    currency: 'EUR',
    startedAt: tI5,
    inflowPaymentId: 'TRF-000431',
    hops: [hop('HANDSESS', 'Svenska Handelsbanken AB', 'Ordering bank', true, 'ACSP', 'G000', tI5), hop('DEUTDEFF', 'Deutsche Bank AG', 'Correspondent', true, 'ACSP', 'G000', ago(25 * 60), { deducted: 10 }), OUR('ACSP', 'G003', ago(23 * 60), { explicit: true })],
  });
  pI5.inward.pending = { reason: 'G003', note: 'Waiting for the beneficiary’s Form A documents before we credit.', by: PEOPLE.settlements, at: ago(23 * 60) };

  /* recalls (spec §5.5) */
  const recalls = [
    { id: 'RCL-000118', uetr: pE.uetr, direction: 'Outward', reference: pE.ourReference, customer: pE.customer, counterpartyBank: 'CaixaBank SA', counterpartyBic: 'CAIXESBB', amount: pE.instructedAmount, currency: pE.currency, reason: 'CUST', note: 'Customer asked to cancel: order withdrawn by the supplier.', requestedAt: ago(140), requestedBy: PEOPLE.maker, taskReference: 'RCL-000118', status: 'Waiting for answer', approvedBy: PEOPLE.supervisor, approvedAt: ago(120) },
    { id: 'RCL-000121', uetr: pF.uetr, direction: 'Outward', reference: pF.ourReference, customer: pF.customer, counterpartyBank: 'Citibank Europe plc', counterpartyBic: 'CITIIE2X', amount: pF.instructedAmount, currency: pF.currency, reason: 'AM09', note: 'Customer keyed 18,400 instead of 14,800.', requestedAt: ago(20), requestedBy: PEOPLE.maker, taskReference: 'RCL-000121', status: 'Awaiting approval' },
    { id: 'RCL-IN-0042', uetr: pI1.uetr, direction: 'Inward', reference: pI1.ourReference, customer: pI1.customer, counterpartyBank: 'Barclays Bank plc', counterpartyBic: 'BARCGB22', amount: pI1.instructedAmount, currency: pI1.currency, reason: 'CUST', note: 'Customer asked to cancel: paid to the wrong supplier account.', requestedAt: ago(30), requestedBy: 'Barclays Bank plc', status: 'Waiting for answer' },
    { id: 'RCL-000097', uetr: P[0].uetr, direction: 'Outward', reference: P[0].ourReference, customer: P[0].customer, counterpartyBank: 'Svenska Handelsbanken AB', counterpartyBic: 'HANDSESS', amount: P[0].instructedAmount, currency: P[0].currency, reason: 'CUST', note: 'Customer wanted the funds back after shipment delay.', requestedAt: ago(20 * 60), requestedBy: PEOPLE.maker, taskReference: 'RCL-000097', status: 'Declined', answeredAt: ago(19 * 60), answerNote: 'Already credited; the customer should settle it with the supplier.', approvedBy: PEOPLE.supervisor },
  ];
  // their SWIFT messages
  pE.messages.push(recallDoc(pE, recalls[0], { at: recalls[0].approvedAt }));
  pI1.messages.push(recallDoc(pI1, recalls[2], { at: recalls[2].requestedAt }));

  // the activity behind each payment: tracker updates, then the steps we took
  P.forEach((p) => {
    p.activity = p.hops
      .filter((h) => h.status)
      .map((h, i) => ({ key: `${p.uetr}-h${i}`, title: `${h.bank} reported ${h.status}${h.reason ? ` ${h.reason}` : ''}`, by: undefined, at: h.at, note: h.status === 'ACSP' ? GPI_REASONS[h.reason] : h.status === 'RJCT' ? REJECT_REASONS[h.reason] : 'Credited to the beneficiary' }));
    (p.returnHops ?? []).forEach((h, i) => p.activity.push({ key: `${p.uetr}-r${i}`, title: `${h.bank}: ${h.step.toLowerCase()}`, at: h.at, note: h.note }));
  });
  pI5.activity.push({ key: `${pI5.uetr}-pend`, title: 'Marked pending: reported ACSP G003 to the Tracker', by: PEOPLE.settlements, at: pI5.inward.pending.at, note: pI5.inward.pending.note });
  recalls.forEach((r) => {
    const p = P.find((x) => x.uetr === r.uetr);
    p.activity.push({ key: `${r.id}-a`, title: r.direction === 'Outward' ? `Asked to ${p.creditedAmount ? 'request return of funds' : 'stop and recall'} (${r.reason})` : `${r.counterpartyBank} asked us to recall it (${r.reason})`, by: r.direction === 'Outward' ? r.requestedBy : undefined, at: r.requestedAt, note: r.note });
    if (r.status === 'Waiting for answer' && r.direction === 'Outward') p.activity.push({ key: `${r.id}-s`, title: `Recall approved and sent (${p.messageType.startsWith('pacs') ? 'camt.056' : 'MT192'})`, by: r.approvedBy, at: r.approvedAt });
    if (r.status === 'Declined') p.activity.push({ key: `${r.id}-d`, title: 'Recall declined by the payments supervisor', by: r.approvedBy, at: r.answeredAt, note: r.answerNote });
  });

  return { payments: P, recalls, limits: { ...DEFAULT_LIMITS } };
}

const store = createStore(seed());
export const gpiStore = store;
const useGpi = () => useSyncExternalStore(store.subscribe, store.get);

/* ---------- reading a payment (spec §5.8, §10, §11 R12–R15) ---------- */

export const FINAL = ['Credited', 'Rejected', 'Returned'];
const OPEN_RECALL = ['Awaiting approval', 'Waiting for answer'];
export const recallsOf = (uetr, recalls = store.get().recalls) => recalls.filter((r) => r.uetr === uetr);
export const openRecallOf = (uetr, recalls) => recallsOf(uetr, recalls).find((r) => OPEN_RECALL.includes(r.status)) ?? null;
// the recall stage shown on screen ("Awaiting response" for one sent and waiting)
export const recallLabel = (r) => (r.status === 'Waiting for answer' ? 'Awaiting response' : r.status === 'Declined' ? 'Declined by supervisor' : r.status);

// the payment's own status from its banks (before any recall shows over it)
export function baseStatus(p) {
  if (p.returnHops?.length) return 'Returned';
  if (p.hops.some((h) => h.status === 'RJCT')) return 'Rejected';
  if (p.hops[p.hops.length - 1].status === 'ACCC') return 'Credited';
  return 'In progress';
}
export function paymentStatus(p, recalls) {
  const s = baseStatus(p);
  return !FINAL.includes(s) && openRecallOf(p.uetr, recalls) ? 'Recall requested' : s;
}

// the bank holding it now: the last one that reported ACSP (nothing after it has reported)
export function holderIndex(p) {
  if (FINAL.includes(baseStatus(p))) return -1;
  let last = -1;
  p.hops.forEach((h, i) => {
    if (h.status) last = i;
  });
  return last >= 0 && p.hops[last].status === 'ACSP' ? last : -1;
}
export const isWithUs = (p) => p.direction === 'Inward' && holderIndex(p) >= 0 && p.hops[holderIndex(p)].role === 'Our bank';
// when it reached us: when the bank before us passed it on
const arrivedAt = (p, i) => p.hops[i - 1]?.at ?? p.hops[i].at;

// hop status in words (spec §10)
export function hopState(p, i) {
  const h = p.hops[i];
  const holder = holderIndex(p);
  if (h.status === 'ACCC') return 'Credited';
  if (h.status === 'RJCT') return 'Rejected';
  if (i === holder) return 'With this bank now';
  if (h.status === 'ACSP') return 'Passed on';
  // nothing reported: after a bank not on gpi (or a G001) we cannot see
  const blindBefore = p.hops.slice(0, i).some((x, k) => !x.onGpi || (x.reason === 'G001' && k < i));
  if (blindBefore || !h.onGpi) return "Can't track";
  return 'Not reached yet';
}

const span = (mins) => elapsed(new Date(Date.now() - mins * 60e3).toISOString());

// the alerts (spec §5.8): { kind, label, fix, breach }
export function flagsOf(p, limits = store.get().limits, now = new Date().toISOString()) {
  const status = baseStatus(p);
  if (FINAL.includes(status)) return [];
  const out = [];
  const holder = holderIndex(p);
  const h = holder >= 0 ? p.hops[holder] : null;
  if (p.direction === 'Inward' && h?.role === 'Our bank') {
    const withUs = minutesSince(arrivedAt(p, holder), now);
    if (p.inward?.reject && p.inward.reject.state === 'Awaiting approval') {
      // our return is waiting for approval; the countdown carries on
    }
    if (p.inward?.pending) {
      out.push({ kind: 'PENDING', label: `Pending: ${p.inward.pending.note}`, fix: 'The sender sees why; confirm once resolved.', breach: false });
    } else if (h.reason === 'G004') {
      out.push({ kind: 'NOSTRO', label: `With us ${span(withUs)}: funds not matched in our nostro`, fix: 'Match the nostro entry in My Work, then confirm, or mark pending (G004).', breach: withUs > limits.inboundMin });
    } else if (withUs <= limits.inboundMin) {
      out.push({ kind: 'OUR_DUE', label: `Confirm credit within ${span(limits.inboundMin - withUs)}`, fix: 'Post the credit in My Work.', breach: false });
    } else {
      out.push({ kind: 'OUR_SLA', label: `Our confirmation overdue by ${span(withUs - limits.inboundMin)}`, fix: 'Post the credit in My Work, or mark it pending with a reason.', breach: true });
    }
  } else if (h) {
    const held = minutesSince(h.at, now);
    if (['G002', 'G003', 'G004'].includes(h.reason)) {
      out.push({ kind: 'PENDING', label: `Pending at ${h.bank}: ${GPI_REASONS[h.reason]}`, fix: 'Tell the customer why it is waiting.', breach: false });
    } else if (h.reason === 'G001') {
      const next = p.hops[holder + 1];
      if (held > limits.nonGpiHours * 60) out.push({ kind: 'BLIND', label: `No word from ${next?.bank ?? 'the next bank'} for ${span(held)}`, fix: 'Ask the customer to confirm with the beneficiary, or claim non-receipt with the last gpi bank.', breach: true });
    } else if (h.onGpi && h.role !== 'Our bank' && held > limits.hopHours * 60) {
      out.push({ kind: 'STUCK', label: `With ${h.bank} for ${span(held)}`, fix: `Chase ${h.bank}.`, breach: true });
    }
  }
  const total = minutesSince(p.startedAt, now);
  if (total > limits.e2eHours * 60) out.push({ kind: 'E2E', label: `${span(total)} end to end`, fix: isWithUs(p) ? 'Clear it in My Work.' : 'Chase the bank holding it and tell the customer.', breach: true });
  return out;
}

// what operations must do (spec §5.8 order)
export function actionDue(p, recalls) {
  const r = openRecallOf(p.uetr, recalls);
  if (r && r.direction === 'Inward' && r.status === 'Waiting for answer') return 'Answer recall';
  const s = baseStatus(p);
  if (p.direction === 'Outward' && (s === 'Returned' || s === 'Rejected')) return 'Contact customer';
  if (isWithUs(p) && !p.inward?.pending) {
    const h = p.hops[holderIndex(p)];
    if (h.reason === 'G004') return 'Match in My Work';
    if (h.reason === 'G002') return 'Post in My Work';
  }
  return '';
}

// money: what the banks took on the way, what reached the beneficiary, how long it took
export const takenOnTheWay = (p) => p.hops.reduce((t, h) => t + (h.deducted ?? 0), 0) + (p.returnHops ?? []).reduce((t, h) => t + (h.deducted ?? 0), 0);
export function totalTime(p) {
  const s = baseStatus(p);
  if (s === 'Credited') return elapsed(p.startedAt, p.hops[p.hops.length - 1].at);
  if (s === 'Returned') return elapsed(p.startedAt, p.returnHops?.[p.returnHops.length - 1]?.at);
  if (s === 'Rejected') return elapsed(p.startedAt, p.hops.find((h) => h.status === 'RJCT')?.at);
  return '';
}
export const lastUpdate = (p) => [...p.hops.map((h) => h.at), ...(p.returnHops ?? []).map((h) => h.at)].filter(Boolean).sort().pop() ?? p.startedAt;
export const reportedCount = (p) => p.hops.filter((h) => h.status).length;

// a row for the tables
export function view(p, recalls, limits) {
  const flags = flagsOf(p, limits);
  const holder = holderIndex(p);
  return {
    ...p,
    status: paymentStatus(p, recalls),
    flags,
    breach: flags.some((f) => f.breach),
    actionDue: actionDue(p, recalls),
    holder: holder >= 0 ? p.hops[holder] : null,
    heldFor: holder >= 0 ? elapsed(holder > 0 && p.hops[holder].role === 'Our bank' ? arrivedAt(p, holder) : p.hops[holder].at) : '',
    totalTime: totalTime(p),
    lastUpdate: lastUpdate(p),
  };
}

export function useGpiPayments() {
  return useGpi().payments;
}
export const findGpiPayment = (uetr) => store.get().payments.find((p) => p.uetr === uetr) ?? null;
// the payments as table rows, with status, alerts and Action due worked out
export function useGpiRows() {
  const s = useGpi();
  return useMemo(() => s.payments.map((p) => view(p, s.recalls, s.limits)), [s]);
}
export const useGpiRecalls = () => useGpi().recalls;
export const useGpiLimits = () => useGpi().limits;

/* ---------- Needs Attention Now (spec §5.2) ---------- */

export function needsAttention(rows, recalls) {
  const out = [];
  rows.forEach((p) => {
    const r = openRecallOf(p.uetr, recalls);
    if (r && r.direction === 'Inward' && r.status === 'Waiting for answer') {
      out.push({ p, rank: 0, text: `${r.counterpartyBank} asks us to return it (${RECALL_REASONS[r.reason].toLowerCase()}): accept or reject` });
      return;
    }
    const breach = p.flags.find((f) => f.breach);
    if (breach) return out.push({ p, rank: 1, text: breach.label });
    const due = p.flags.find((f) => f.kind === 'OUR_DUE');
    if (due) return out.push({ p, rank: 2, text: due.label });
    if (p.direction === 'Outward' && (p.status === 'Returned' || p.status === 'Rejected')) {
      const back = p.returnHops?.[0];
      out.push({ p, rank: 3, text: back ? `Returned by ${back.bank}: ${back.reason} ${REJECT_REASONS[back.reason] ?? ''} — contact the customer`.trim() : 'Rejected — contact the customer' });
    }
    return undefined;
  });
  return out.sort((a, b) => a.rank - b.rank);
}

/* ---------- actions (spec §5.6–5.7, §9 F5) ---------- */

let seq = 130;
const me = () => PEOPLE.me;
const patchPayment = (uetr, fn) => store.set((s) => ({ ...s, payments: s.payments.map((p) => (p.uetr === uetr ? fn(p) : p)) }));
const log = (p, title, extra = {}) => ({ ...p, activity: [...p.activity, { key: `${p.uetr}-x${++seq}`, title, by: me(), at: new Date().toISOString(), fresh: true, ...extra }] });
const setRecall = (id, fn) => store.set((s) => ({ ...s, recalls: s.recalls.map((r) => (r.id === id ? fn(r) : r)) }));

export const gpiActions = {
  setLimits(limits) {
    store.set((s) => ({ ...s, limits: { ...limits } }));
  },

  // R15: outgoing only, no existing recall, not Rejected or Returned; four-eyes
  canRecall(p, recalls = store.get().recalls) {
    return p.direction === 'Outward' && !recallsOf(p.uetr, recalls).some((r) => r.status !== 'Declined') && !['Rejected', 'Returned'].includes(baseStatus(p));
  },
  recallTitle: (p) => (baseStatus(p) === 'Credited' ? 'Request return of funds' : 'Stop and recall'),
  requestRecall(uetr, { reason, note }) {
    const p = findGpiPayment(uetr);
    const id = `RCL-${String(++seq).padStart(6, '0')}`;
    const next = p.hops[holderIndex(p) + 1] ?? p.hops[p.hops.length - 1];
    const r = { id, uetr, direction: 'Outward', reference: p.ourReference, customer: p.customer, counterpartyBank: next.bank, counterpartyBic: next.bic, amount: p.instructedAmount, currency: p.currency, reason, note, requestedAt: new Date().toISOString(), requestedBy: me(), taskReference: id, status: 'Awaiting approval' };
    store.set((s) => ({ ...s, recalls: [...s.recalls, r] }));
    patchPayment(uetr, (x) => log(x, `Asked to ${gpiActions.recallTitle(x).toLowerCase()} (${reason}) — submitted for approval`, { note }));
    return r;
  },
  // the payments supervisor decides in My Work (on the payment page); nobody approves their own request
  decideRecall(id, approve, note) {
    const r = store.get().recalls.find((x) => x.id === id);
    const p = findGpiPayment(r.uetr);
    if (!approve) {
      setRecall(id, (x) => ({ ...x, status: 'Declined', answeredAt: new Date().toISOString(), answerNote: note, approvedBy: me() }));
      patchPayment(r.uetr, (x) => log(x, 'Recall declined by the payments supervisor', { note }));
      return;
    }
    const at = new Date().toISOString();
    setRecall(id, (x) => ({ ...x, status: 'Waiting for answer', approvedBy: me(), approvedAt: at }));
    const sent = { ...r, status: 'Waiting for answer' };
    const doc = recallDoc(p, sent, { at });
    patchPayment(r.uetr, (x) => log({ ...x, messages: [...x.messages, doc] }, `Recall approved and sent (${doc.type})`));
    outgoingStore.add({ reference: `RCL${shortRef(p.ourReference).slice(3)}`, messageType: doc.type, messageName: doc.name, counterpartyBank: r.counterpartyBank, counterpartyBic: r.counterpartyBic, instrumentReference: p.ourReference, amount: String(r.amount), currency: r.currency, status: 'Sent', source: 'Workflow', date: at.slice(0, 10), time: at.slice(11, 16), fields: {}, rawContent: doc.raw, history: [{ step: 'Released', actor: me(), timestamp: at, status: 'Sent' }] });
  },
  // demo only: the other bank answers an outgoing recall (before credit it is stopped; after credit it is refused)
  simulateAnswer(id) {
    const r = store.get().recalls.find((x) => x.id === id);
    const p = findGpiPayment(r.uetr);
    const at = new Date().toISOString();
    const accept = baseStatus(p) !== 'Credited';
    const answerNote = accept ? 'Payment stopped; funds returned to the sender.' : 'Already credited to the beneficiary: raise a case.';
    setRecall(id, (x) => ({ ...x, status: accept ? 'Accepted' : 'Rejected', answeredAt: at, answerNote }));
    patchPayment(r.uetr, (x) => {
      let next = { ...x, messages: [...x.messages, recallDoc(x, { ...r, answerNote }, { answer: accept ? 'Accepted' : 'Rejected', at })] };
      if (accept) {
        const holder = holderIndex(x);
        const h = x.hops[holder] ?? x.hops[0];
        const back = x.instructedAmount - 25;
        next = { ...next, returnHops: [{ bic: h.bic, bank: h.bank, step: 'Stopped it and sent it back', at, deducted: 25, reason: 'CUST', note: answerNote }, { bic: OUR_BANK.bic, bank: OUR_BANK.name, step: 'Money back with us', at, amount: back }], returnedAmount: back, returnNote: answerNote };
      }
      return { ...log(next, `${r.counterpartyBank} ${accept ? 'accepted' : 'rejected'} the recall`, { note: answerNote }), activity: next.activity.concat([]) };
    });
  },
  // an incoming recall: accept (funds go back by pacs.004) or reject (a note is required)
  answerIncomingRecall(id, accept, note) {
    const r = store.get().recalls.find((x) => x.id === id);
    const at = new Date().toISOString();
    setRecall(id, (x) => ({ ...x, status: accept ? 'Accepted' : 'Rejected', answeredAt: at, answerNote: note, approvedBy: me() }));
    patchPayment(r.uetr, (x) => {
      let next = { ...x, messages: [...x.messages, recallDoc(x, { ...r, answerNote: note }, { answer: accept ? 'Accepted' : 'Rejected', at })] };
      if (accept) {
        const back = x.instructedAmount - 25;
        next = {
          ...next,
          hops: x.hops.map((h) => (h.role === 'Our bank' ? { ...h, status: 'RJCT', reason: 'MS03', at, explicit: true } : h)),
          returnHops: [{ bic: OUR_BANK.bic, bank: OUR_BANK.name, step: 'Sent it back (recall accepted)', at, deducted: 25, reason: 'CUST', note }, { bic: r.counterpartyBic, bank: r.counterpartyBank, step: 'Funds back with the sender', at, amount: back }],
          returnedAmount: back,
          returnNote: `Recall accepted: funds go back to ${r.counterpartyBank} by pacs.004.`,
        };
        next.messages.push(returnDoc(next, { by: OUR_BANK.name, bic: OUR_BANK.bic, reason: 'MS03', amount: back, charges: 25, note: 'Returned at the sender’s request (recall accepted).', at, ours: true }));
      }
      return log(next, accept ? 'Accepted the recall: funds go back by pacs.004' : 'Rejected the recall', { note });
    });
  },

  // incoming with us (R16)
  matchNostro(uetr) {
    patchPayment(uetr, (p) => log({ ...p, hops: p.hops.map((h) => (h.role === 'Our bank' ? { ...h, reason: 'G002', at: new Date().toISOString(), explicit: true } : h)) }, 'Matched the nostro entry: reported ACSP G002 to the Tracker'));
  },
  confirmCredit(uetr) {
    patchPayment(uetr, (p) => {
      const charges = 0;
      return log({ ...p, creditedAmount: p.instructedAmount - charges, inward: { ...p.inward, pending: undefined }, hops: p.hops.map((h) => (h.role === 'Our bank' ? { ...h, status: 'ACCC', reason: null, at: new Date().toISOString(), explicit: true } : h)) }, `Posted the credit to ${p.customer}: reported ACCC to the Tracker`);
    });
  },
  markPending(uetr, { reason, note }) {
    const at = new Date().toISOString();
    patchPayment(uetr, (p) => log({ ...p, inward: { ...p.inward, pending: { reason, note, by: me(), at } }, hops: p.hops.map((h) => (h.role === 'Our bank' ? { ...h, reason, at, explicit: true } : h)) }, `Marked pending: reported ACSP ${reason} to the Tracker`, { note }));
  },
  requestReturn(uetr, { reason, note }) {
    const at = new Date().toISOString();
    const taskReference = `RTN-${String(++seq).padStart(6, '0')}`;
    patchPayment(uetr, (p) => log({ ...p, inward: { ...p.inward, reject: { reason, note, by: me(), at, taskReference, state: 'Awaiting approval' } } }, `Asked to reject and return it (${reason}) — submitted for approval`, { note }));
    return taskReference;
  },
  decideReturn(uetr, approve, note) {
    const at = new Date().toISOString();
    patchPayment(uetr, (p) => {
      const reject = { ...p.inward.reject, state: approve ? 'Approved' : 'Declined', decidedBy: me(), decidedAt: at, decisionNote: note };
      if (!approve) return log({ ...p, inward: { ...p.inward, reject } }, 'Return declined by the payments supervisor', { note });
      const charges = 25;
      const back = p.instructedAmount - charges;
      const sender = p.hops[0];
      const next = {
        ...p,
        inward: { ...p.inward, reject, pending: undefined },
        hops: p.hops.map((h) => (h.role === 'Our bank' ? { ...h, status: 'RJCT', reason: p.inward.reject.reason, at, explicit: true } : h)),
        returnHops: [{ bic: OUR_BANK.bic, bank: OUR_BANK.name, step: 'Rejected and sent it back', at, deducted: charges, reason: p.inward.reject.reason, note: p.inward.reject.note }, { bic: sender.bic, bank: sender.bank, step: 'Funds back with the sender', at, amount: back }],
        returnedAmount: back,
        returnNote: `${p.inward.reject.reason} — ${REJECT_REASONS[p.inward.reject.reason]}: returned less our charges; the inflow task is closed.`,
      };
      next.messages = [...p.messages, returnDoc(next, { by: OUR_BANK.name, bic: OUR_BANK.bic, reason: p.inward.reject.reason, amount: back, charges, note: p.inward.reject.note, at, ours: true })];
      return log(next, `Return approved: reported RJCT ${p.inward.reject.reason}, returned less our charges`, { note });
    });
  },

  // operations
  chase(uetr, bank) {
    patchPayment(uetr, (p) => log(p, `Chased ${bank}`, { note: `Asked ${bank} for an update on ${p.ourReference}.` }));
  },
  // a SWIFT query from the Activity panel (no approval: queries move no money); the bank answers after 4 s (demo)
  sendQuery(uetr, { toBic, toBank, type, text, raw, through }) {
    const p = findGpiPayment(uetr);
    const at = new Date().toISOString();
    const doc = { id: `${uetr}-q${++seq}`, type, name: type === 'camt.110' ? 'Investigation request' : type === 'MT199' ? 'Free format message' : 'General free format', direction: 'Sent', at, summary: `Query to ${toBank}`, mx: type === 'camt.110', readable: [['To', `${toBank} (${toBic})`], ...(through ? [['Through', through]] : []), ['Message', text]], raw };
    patchPayment(uetr, (x) => log({ ...x, messages: [...x.messages, doc] }, `SWIFT sent to ${toBank} (${type})`, { note: text }));
    outgoingStore.add({ reference: `QRY${shortRef(p.ourReference).slice(3)}`, messageType: type, messageName: doc.name, counterpartyBank: toBank, counterpartyBic: toBic, instrumentReference: p.ourReference, amount: String(p.instructedAmount), currency: p.currency, status: 'Sent', source: 'Manual', date: at.slice(0, 10), time: at.slice(11, 16), fields: { 79: text }, rawContent: raw, history: [{ step: 'Sent from the GPI Tracker', actor: me(), timestamp: at, status: 'Sent' }] });
    setTimeout(() => {
      const replyType = type === 'camt.110' ? 'camt.111' : type === 'MT199' ? 'MT199' : 'MT999';
      const reply = `We have checked ${p.ourReference}: ${baseStatus(p) === 'Credited' ? 'credited to the beneficiary' : 'processed and passed on; we will update the Tracker'}.`;
      patchPayment(uetr, (x) => ({
        ...x,
        messages: [...x.messages, { id: `${uetr}-qr${++seq}`, type: replyType, name: replyType === 'camt.111' ? 'Investigation response' : 'Free format message', direction: 'Received', at: new Date().toISOString(), summary: `Reply from ${toBank}`, mx: replyType === 'camt.111', readable: [['From', `${toBank} (${toBic})`], ['Message', reply]], raw: replyType === 'camt.111' ? `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.111.001.01">\n  <InvstgtnRspn><Rspn>${reply}</Rspn></InvstgtnRspn>\n</Document>` : `{1:F01MERINGLAXXX0000000000}{2:O${replyType.slice(2)}${toBic}N}{4:\n:20:REPLY${shortRef(x.ourReference).slice(3)}\n:21:${shortRef(x.ourReference)}\n:79:${reply.toUpperCase().slice(0, 50)}\n-}` }],
        activity: [...x.activity, { key: `${uetr}-qa${++seq}`, title: `Reply received from ${toBank} (${replyType})`, at: new Date().toISOString(), note: reply, fresh: true }],
      }));
    }, 4000);
  },
};

/* ---------- Home › My Work (no approval pages inside the module) ---------- */

export function useGpiTasks() {
  const s = useGpi();
  return useMemo(() => {
    const out = [];
    s.recalls
      .filter((r) => r.status === 'Awaiting approval')
      .forEach((r) => {
        const p = s.payments.find((x) => x.uetr === r.uetr);
        out.push({ id: `gpi-recall-${r.id}`, category: 'messaging', ref: p.ourReference, product: `GPI · ${gpiActions.recallTitle(p)} (${r.reason})`, from: 'Payments Operations', to: 'Payments Supervisor', user: r.requestedBy, submitted: r.requestedAt, status: 'Submitted', path: paymentPath(p.uetr) });
      });
    s.payments.forEach((p) => {
      const rej = p.inward?.reject;
      if (rej?.state === 'Awaiting approval') out.push({ id: `gpi-return-${p.uetr}`, category: 'messaging', ref: p.ourReference, product: `GPI · Reject and Return (${rej.reason})`, from: 'Payments Operations', to: 'Payments Supervisor', user: rej.by, submitted: rej.at, status: 'Submitted', path: paymentPath(p.uetr) });
      else if (isWithUs(p) && !p.inward?.pending) {
        const h = p.hops[holderIndex(p)];
        out.push({ id: `gpi-post-${p.uetr}`, category: 'messaging', ref: p.ourReference, product: h.reason === 'G004' ? `Incoming payment · Match nostro (${p.currency})` : `Incoming payment · Post credit to ${p.customer}`, from: 'Nostro reconciliation', to: 'Payments Operations', user: PEOPLE.settlements, submitted: arrivedAt(p, holderIndex(p)), status: 'Submitted', path: paymentPath(p.uetr) });
      }
    });
    return out;
  }, [s]);
}

/* ---------- the SWIFT query (spec §5.6 item 7) ---------- */

// MT rules: field 79 in capitals, at most 50 characters a line and 35 lines, SWIFT characters only
const SWIFT_CHARS = /[^A-Z0-9/\-?:().,'+ ]/g;
export function wrap79(text) {
  const words = String(text).toUpperCase().replace(/\r?\n/g, ' ').replace(SWIFT_CHARS, ' ').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  words.forEach((w) => {
    const piece = w.slice(0, 50);
    if (`${line} ${piece}`.trim().length > 50) {
      lines.push(line);
      line = piece;
    } else line = `${line} ${piece}`.trim();
  });
  if (line) lines.push(line);
  return lines.slice(0, 35);
}
// the banks we may query: every bank on the route except us; default = the bank that has it now (or the one next to us)
export function queryTargets(p) {
  return p.hops.filter((h) => h.role !== 'Our bank');
}
export function defaultTarget(p) {
  const holder = holderIndex(p);
  const h = holder >= 0 ? p.hops[holder] : null;
  if (h && h.role !== 'Our bank') return h.bic;
  const ourIdx = p.hops.findIndex((x) => x.role === 'Our bank');
  return (p.hops[ourIdx + 1] ?? p.hops[ourIdx - 1] ?? p.hops[0]).bic;
}
export const neighbourOfUs = (p) => {
  const ourIdx = p.hops.findIndex((x) => x.role === 'Our bank');
  return p.direction === 'Outward' ? p.hops[ourIdx + 1] : p.hops[ourIdx - 1];
};
export const defaultQueryType = (p) => (p.messageType.startsWith('pacs') ? 'camt.110' : 'MT199');

// one suggested message for this payment and bank
export function prefillText(p, bic) {
  const s = baseStatus(p);
  const bank = p.hops.find((h) => h.bic === bic)?.bank ?? bankName(bic);
  const holder = holderIndex(p);
  if (s === 'Returned') return `Our payment was returned. Please confirm the reason and whether it can be resent to the corrected account.`;
  if (s === 'Credited' && p.direction === 'Outward') return `Our customer reports the beneficiary has not received the funds. Please confirm the credit date and account credited.`;
  if (p.direction === 'Inward') return `We hold the MT103 for our customer but have not received the cover in our ${p.currency} nostro. Please confirm when the cover was sent and its reference.`;
  if (holder >= 0 && p.hops[holder].bic === bic) return `Our payment has been with ${bank} since ${fmtStamp(p.hops[holder].at)} without further update. Please process it urgently or tell us why it is held.`;
  return `Please confirm whether you have received our payment and when it will be passed on.`;
}

// the message as it would go: readable lines and the raw text
export function buildQuery(p, { bic, type, text }) {
  const to = p.hops.find((h) => h.bic === bic) ?? { bic, bank: bankName(bic) };
  const next = neighbourOfUs(p);
  const through = type !== 'camt.110' && next && next.bic !== bic ? next : null;
  const ref = shortRef(p.ourReference);
  const intro = [
    `RE ${p.messageType} REF ${ref} DD ${ddMon(p.startedAt)}`,
    `UETR ${p.uetr}`,
    `${p.currency} ${Number(p.instructedAmount).toFixed(2).replace('.', ',')} BEN ${(p.direction === 'Outward' ? p.counterparty : p.customer).toUpperCase().replace(SWIFT_CHARS, ' ').slice(0, 30)}`,
    ...(through ? [`PLEASE PASS TO ${to.bank.toUpperCase().replace(SWIFT_CHARS, ' ').slice(0, 30)} ${to.bic}`] : []),
  ];
  const body = wrap79(text);
  const lines79 = [...intro.map((l) => l.slice(0, 50)), ...body].slice(0, 35);
  const readable = [
    ['To', `${to.bank} (${to.bic})`],
    ['Through', through ? `${through.bank} (${through.bic})` : '—'],
    ['Message', type === 'camt.110' ? 'camt.110 · Investigation request (via Swift Case Management)' : type === 'MT199' ? 'MT 199 · Free format' : 'MT 999 · General'],
    ['Our reference', ref],
    ['About payment', `${p.messageType} ${p.ourReference} of ${fmtDay(p.startedAt)}`],
    ['UETR', p.uetr],
    ['Amount', fmtMoney(p.currency, p.instructedAmount)],
    ['Text', text],
  ];
  const receiver = (through ?? to).bic;
  const raw =
    type === 'camt.110'
      ? [`<AppHdr><Fr>${OUR_BANK.bic}</Fr><To>${to.bic}</To><MsgDefIdr>camt.110.001.01</MsgDefIdr></AppHdr>`, '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.110.001.01">', '  <InvstgtnReq>', `    <MsgId>QRY${ref.slice(3)}</MsgId>`, '    <InvstgtnTp>RQUP</InvstgtnTp>', `    <Undrlyg><IntrBk><OrgnlUETR>${p.uetr}</OrgnlUETR><OrgnlInstrId>${p.ourReference}</OrgnlInstrId><OrgnlIntrBkSttlmAmt Ccy="${p.currency}">${Number(p.instructedAmount).toFixed(2)}</OrgnlIntrBkSttlmAmt></IntrBk></Undrlyg>`, `    <AddtlInf>${text.replace(/[<>&]/g, ' ')}</AddtlInf>`, '  </InvstgtnReq>', '</Document>'].join('\n')
      : [`{1:F01${OUR_BANK.bic}0000000000}{2:I${type.slice(2)}${receiver.padEnd(8, 'X').slice(0, 8)}XXXXN}${type === 'MT199' ? `{3:{111:001}{121:${p.uetr}}}` : ''}{4:`, `:20:QRY${ref.slice(3)}`, `:21:${ref}`, `:79:${lines79[0]}`, ...lines79.slice(1), '-}'].join('\n');
  return { to, through, readable, raw, lines: lines79.length, problems: lines79.length >= 35 ? ['The message is cut at 35 lines.'] : [] };
}

/* ---------- PDF of the journey (spec §5.6 header) ---------- */

export function journeyText(p) {
  const v = view(p, store.get().recalls, store.get().limits);
  return [
    `${p.direction === 'Outward' ? 'Outward' : 'Inward'} ${p.messageType} · ${fmtMoney(p.currency, p.instructedAmount)} ${p.direction === 'Outward' ? 'to' : 'for'} ${p.direction === 'Outward' ? p.counterparty : p.customer}`,
    `Reference ${p.ourReference} · UETR ${p.uetr} · status ${v.status}`,
    '',
    ...p.hops.map((h, i) => `${i + 1}. ${h.bank} (${h.bic}) · ${h.role} · ${hopState(p, i)}${h.at ? ` · ${fmtStamp(h.at)}` : ''}${h.deducted ? ` · charges ${fmtMoney(p.currency, h.deducted)}` : ''}`),
    ...(p.returnHops?.length ? ['', 'Return journey', ...p.returnHops.map((h) => `${h.bank} (${h.bic}) · ${h.step} · ${fmtStamp(h.at)}`)] : []),
  ].join('\n');
}

export { NOSTROS };
