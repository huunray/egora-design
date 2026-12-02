// Messaging › Incoming Messages store (spec §7, §9 F2–F3, §10, §11 R10 R11 R18 R19, §12, §13, §16). CONTRACT:
//   useIncoming() → records · findIncoming(id) · incomingStore
// Raw is the truth (R18): every record keeps the exact message (rawContent); its readable fields are parsed from it.
import { useSyncExternalStore } from 'react';
import { OUR_BANK, PEOPLE, bankName, createStore, daysAgo, hoursAgo, messageName, ago } from './common.js';
import { ROUTING_RULES, routeFor } from './productMap.js';

/* ---------- reading a raw message (MT blocks or MX XML) ---------- */

// MT: ":TAG:value" lines; a line without a tag continues the previous field. Repeated tags join with a new line.
// MX: each leaf element <Name>value</Name> becomes a field named after the element.
export function parseRaw(raw = '') {
  const fields = {};
  if (raw.trim().startsWith('<')) {
    const re = /<([A-Za-z][\w]*)(?:\s[^>]*)?>([^<]+)<\/\1>/g;
    let m;
    while ((m = re.exec(raw))) fields[m[1]] = fields[m[1]] ? `${fields[m[1]]}\n${m[2]}` : m[2];
    return fields;
  }
  const body = raw.includes('{4:') ? raw.slice(raw.indexOf('{4:') + 3) : raw;
  let last = null;
  body.split(/\r?\n/).forEach((line) => {
    const m = line.match(/^:(\d{2}[A-Z]?):(.*)$/);
    if (m) {
      last = m[1];
      fields[last] = fields[last] !== undefined ? `${fields[last]}\n${m[2]}` : m[2];
    } else if (last && line && !line.startsWith('-}')) fields[last] = `${fields[last]}\n${line}`;
  });
  return fields;
}

// the SWIFT names of the fields, grouped for the Readable view
const GROUPS = ['Message', 'Parties', 'Terms', 'Amounts and dates', 'Settlement', 'Statement', 'Narrative'];
export const TAG_INFO = {
  20: ['Message', 'Transaction reference'],
  '20C': ['Message', 'Reference'],
  21: ['Message', 'Related reference'],
  '22A': ['Message', 'Type of operation'],
  '22B': ['Message', 'Type of event'],
  '22C': ['Message', 'Common reference'],
  '23B': ['Message', 'Bank operation code'],
  '23G': ['Message', 'Function of the message'],
  '94A': ['Message', 'Scope of operation'],
  '16R': ['Message', 'Start of block'],
  '16S': ['Message', 'End of block'],
  '82A': ['Parties', 'Party A'],
  '87A': ['Parties', 'Party B'],
  '50K': ['Parties', 'Ordering customer'],
  '52A': ['Parties', 'Ordering institution'],
  '53A': ['Parties', 'Sender’s correspondent'],
  '56A': ['Parties', 'Intermediary'],
  '57A': ['Parties', 'Account with institution'],
  '58A': ['Parties', 'Beneficiary institution'],
  59: ['Parties', 'Beneficiary customer'],
  '95P': ['Parties', 'Party'],
  '17R': ['Terms', 'Party A’s role'],
  '30T': ['Terms', 'Trade date'],
  '30V': ['Terms', 'Value date'],
  '30P': ['Terms', 'Maturity date'],
  36: ['Terms', 'Exchange rate'],
  '37G': ['Terms', 'Interest rate'],
  '14D': ['Terms', 'Day count fraction'],
  '35B': ['Terms', 'Security'],
  '98A': ['Terms', 'Date'],
  '90A': ['Terms', 'Deal price'],
  '22H': ['Terms', 'Indicator'],
  '32A': ['Amounts and dates', 'Value date, currency, amount'],
  '32B': ['Amounts and dates', 'Currency, amount'],
  '33B': ['Amounts and dates', 'Counter currency, amount'],
  '34E': ['Amounts and dates', 'Interest currency, amount'],
  '36B': ['Amounts and dates', 'Quantity of security'],
  '19A': ['Amounts and dates', 'Settlement amount'],
  71: ['Amounts and dates', 'Details of charges'],
  '71A': ['Amounts and dates', 'Details of charges'],
  25: ['Statement', 'Account identification'],
  '28C': ['Statement', 'Statement / sequence number'],
  '60F': ['Statement', 'Opening balance'],
  61: ['Statement', 'Statement line'],
  '62F': ['Statement', 'Closing balance'],
  70: ['Narrative', 'Remittance information'],
  72: ['Narrative', 'Sender to receiver information'],
  79: ['Narrative', 'Narrative'],
  // MX elements
  MsgId: ['Message', 'Message ID'],
  EndToEndId: ['Message', 'End-to-end ID'],
  UETR: ['Message', 'UETR'],
  NtryRef: ['Message', 'Entry reference'],
  IntrBkSttlmAmt: ['Amounts and dates', 'Settlement amount'],
  Amt: ['Amounts and dates', 'Amount'],
  IntrBkSttlmDt: ['Amounts and dates', 'Settlement date'],
  BookgDt: ['Amounts and dates', 'Booking date'],
  BICFI: ['Parties', 'Bank (BIC)'],
  Nm: ['Parties', 'Name'],
  Ustrd: ['Narrative', 'Remittance information'],
  CdtDbtInd: ['Amounts and dates', 'Credit or debit'],
};
// [{ group, fields: [{ tag, name, value }] }] — the Readable view
export function readable(fields) {
  const by = new Map(GROUPS.map((g) => [g, []]));
  Object.entries(fields).forEach(([tag, value]) => {
    const [group, name] = TAG_INFO[tag] ?? ['Message', 'Field'];
    by.get(group).push({ tag, name, value });
  });
  return [...by].filter(([, list]) => list.length).map(([group, list]) => ({ group, fields: list }));
}

/* ---------- raw builders for the demo ---------- */

const ymd = (iso) => iso.slice(0, 10).replaceAll('-', '');
const yymmdd = (iso) => ymd(iso).slice(2);
const amt = (n) => n.toFixed(2).replace('.', ',');
const mt = (type, senderBic, lines) => [`{1:F01${OUR_BANK.bic}0000000000}`, `{2:O${type.slice(2)}1030${yymmdd(new Date().toISOString())}${senderBic}XXX00000000002611241030N}`, '{4:', ...lines, '-}'].join('\n');
const mx = (doc, lines) => [`<Document xmlns="urn:iso:std:iso:20022:tech:xsd:${doc}">`, ...lines.map((l) => `  ${l}`), '</Document>'].join('\n');

/* ---------- the demo messages ---------- */

let n = 0;
/**
 * One incoming message. route: the rule the router chose (worked out from the raw fields, R10).
 * status (stored): Linked · Needs action · Done · Not matched · Failed at intake (spec §10).
 */
function msg({ type, bic, ref, raw, status, at, instrument, customer, amount, currency, discrepancies, deadline, docRef, intakeIssue, intakeDetail, matchedBy }) {
  n += 1;
  const fields = raw ? parseRaw(raw) : {};
  const route = intakeIssue ? null : routeFor(type, fields);
  const history = [
    { step: 'Received from SWIFT Alliance', actor: 'SWIFT Alliance', timestamp: at, status: 'Received' },
    intakeIssue
      ? { step: `Stopped at intake: ${intakeIssue}`, actor: 'Messaging engine', timestamp: ago(Math.max(1, (Date.now() - new Date(at)) / 60e3 - 1)), status: 'Failed at intake', note: intakeDetail }
      : { step: 'Intake checks passed (valid, not a duplicate, RMA in place, from SWIFT)', actor: 'Messaging engine', timestamp: at, status: 'Received' },
    ...(route && !intakeIssue ? [{ step: `Routed by product map rule ${route.id}: ${route.messageType} → ${route.findBy}`, actor: 'Messaging engine', timestamp: at, status: route.id }] : []),
    ...(instrument && status !== 'Not matched' ? [{ step: `Linked to ${instrument.ref}`, actor: matchedBy ?? 'Messaging engine', timestamp: at, status: 'Linked', note: matchedBy ? 'Matched by hand' : undefined }] : []),
    ...(status === 'Not matched' ? [{ step: `Not matched: no ${route ? 'deal' : 'rule'} found`, actor: 'Messaging engine', timestamp: at, status: 'Not matched' }] : []),
    ...(status === 'Done' ? [{ step: 'Marked done (information only)', actor: PEOPLE.maker, timestamp: ago(Math.max(1, (Date.now() - new Date(at)) / 60e3 - 20)), status: 'Done' }] : []),
  ];
  return {
    id: `IN-${String(26000 + n).padStart(6, '0')}`,
    direction: 'incoming',
    reference: ref,
    messageType: type,
    messageName: messageName(type),
    counterpartyBank: bankName(bic),
    counterpartyBic: `${bic}XXX`.slice(0, 11),
    instrumentReference: instrument?.ref,
    instrumentKind: instrument?.kind,
    instrumentCustomer: customer,
    amount: amount != null ? amount : undefined,
    currency,
    status,
    date: at,
    fields,
    rawContent: raw,
    ruleId: route?.id,
    discrepancies,
    actionDeadline: deadline,
    shippingDocumentRef: docRef,
    intakeIssue,
    intakeDetail,
    history,
  };
}

const SEED = [
  // ---- Matched: linked to a deal or a transfer and gone on to its workflow
  msg({
    type: 'MT300', bic: 'ZEIBNGLA', ref: 'ZEN26112400412', status: 'Linked', at: hoursAgo(1.2), instrument: { ref: 'FXS2026/0000123', kind: 'deal' }, customer: 'Zenith Bank Plc', amount: 2000000, currency: 'USD',
    raw: mt('MT300', 'ZEIBNGLA', [':20:ZEN26112400412', ':22A:NEWT', ':94A:BILA', ':22C:MERILA1452ZEIBLA', ':82A:ZEIBNGLA', ':87A:MERINGLA', ':30T:20261124', ':30V:20261126', ':36:1452,75', ':32B:USD2000000,00', ':33B:NGN2905500000,00', ':57A:CHASUS33', ':72:/FXCONF/SPOT']),
  }),
  msg({
    type: 'MT320', bic: 'ABNGNGLA', ref: 'ACC26112400087', status: 'Linked', at: hoursAgo(2.4), instrument: { ref: 'MMP2026/0000087', kind: 'deal' }, customer: 'Access Bank Plc', amount: 5000000000, currency: 'NGN',
    raw: mt('MT320', 'ABNGNGLA', [':20:ACC26112400087', ':21:MMP20260000087', ':22A:NEWT', ':94A:BILA', ':22B:CONF', ':82A:ABNGNGLA', ':87A:MERINGLA', ':17R:B', ':30T:20261124', ':30V:20261124', ':30P:20261224', ':32B:NGN5000000000,00', ':34E:NGN113013698,63', ':37G:27,50', ':14D:ACT/365', ':57A:CBNINGLA']),
  }),
  msg({
    type: 'MT330', bic: 'ABNGNGLA', ref: 'ACC26112300154', status: 'Linked', at: daysAgo(1, 11, 5), instrument: { ref: 'IBC2026/0000154', kind: 'deal' }, customer: 'Fidelity Bank', amount: 300000000, currency: 'NGN',
    raw: mt('MT330', 'ABNGNGLA', [':20:ACC26112300154', ':21:IBC20260000154', ':22A:NEWT', ':94A:BILA', ':22B:CONF', ':82A:ABNGNGLA', ':87A:MERINGLA', ':17R:L', ':30T:20261123', ':30V:20261123', ':38A:2', ':32B:NGN300000000,00', ':37G:24,00', ':14D:ACT/365']),
  }),
  msg({
    type: 'MT545', bic: 'CSDNNGLA', ref: 'CSCS26112200045', status: 'Done', at: daysAgo(2, 14, 20), instrument: { ref: 'BND2026/0000045', kind: 'deal' }, customer: 'Access Bank Plc', amount: 750000000, currency: 'NGN',
    raw: mt('MT545', 'CSDNNGLA', [':16R:GENL', ':20C::SEME//CSCS26112200045', ':23G:NEWM', ':16S:GENL', ':16R:TRADDET', ':98A::ESET//20261122', ':35B:ISIN NGFGN2034A12', ':16S:TRADDET', ':36B::ESTT//FAMT/750000000,', ':19A::ESTT//NGN741562500,00']),
  }),
  msg({
    type: 'MT910', bic: 'CHASUS33', ref: 'JPM2611240019A', status: 'Linked', at: hoursAgo(3.1), instrument: { ref: 'TRF-100219', kind: 'transfer' }, customer: 'Barclays Bank plc', amount: 3000000, currency: 'USD',
    raw: mt('MT910', 'CHASUS33', [':20:JPM2611240019A', ':21:TRF100219', ':25:0001234567', `:32A:${yymmdd(hoursAgo(3.1))}USD3000000,00`, ':52A:BARCGB22']),
  }),
  msg({
    type: 'MT950', bic: 'DEUTDEFF', ref: 'DB26112300950', status: 'Done', at: daysAgo(1, 18, 0), instrument: { ref: 'TRF-100236', kind: 'transfer' }, customer: 'Deutsche Bank AG', amount: 2300000, currency: 'EUR',
    raw: mt('MT950', 'DEUTDEFF', [':20:DB26112300950', ':25:0009876543', ':28C:214/1', ':60F:C261123EUR4120000,00', ':61:2611231123C2300000,00NTRFTRF100236', ':62F:C261123EUR6420000,00']),
  }),
  msg({
    type: 'MT103', bic: 'DEUTDEFF', ref: 'DB2611240077', status: 'Linked', at: hoursAgo(4.5), instrument: { ref: 'TRF-100244', kind: 'transfer' }, customer: 'Deutsche Bank AG', amount: 186250, currency: 'EUR',
    raw: mt('MT103', 'DEUTDEFF', [':20:DB2611240077', ':23B:CRED', `:32A:${yymmdd(hoursAgo(4.5))}EUR186250,00`, ':50K:/DE89370400440532013000', 'HEIDELBERG MATERIALS AG', ':52A:DEUTDEFF', ':57A:MERINGLA', ':59:/0123456789', 'MERISTEM SECURITIES LIMITED', ':70:COUPON TRF-100244', ':71A:SHA']),
  }),
  msg({
    type: 'MT199', bic: 'BARCGB22', ref: 'BARC2611230033', status: 'Done', at: daysAgo(1, 9, 40), instrument: { ref: 'FXS2026/0000219', kind: 'deal' }, customer: 'Access Bank Plc',
    raw: mt('MT199', 'BARCGB22', [':20:BARC2611230033', ':21:FXS20260000219', ':79:RE YOUR FX SPOT FXS2026/0000219', 'WE CONFIRM OUR SSI FOR USD REMAINS', 'BARCGB22 ACCOUNT 55012009 UNCHANGED.', 'REGARDS']),
  }),
  msg({
    type: 'MT518', bic: 'SBICNGLX', ref: 'SBIC26112201034', status: 'Linked', at: daysAgo(2, 10, 15), instrument: { ref: 'FGN2026/0001034', kind: 'deal' }, customer: 'Debt Management Office', amount: 1200000000, currency: 'NGN',
    raw: mt('MT518', 'SBICNGLX', [':16R:GENL', ':20C::SEME//SBIC26112201034', ':23G:NEWM', ':16S:GENL', ':16R:CONFDET', ':98A::TRAD//20261122', ':98A::SETT//20261124', ':90A::DEAL//PRCT/98,25', ':22H::BUSE//BUYI', ':36B::CONF//FAMT/1200000000,', ':35B:ISIN NGFGN2031B07', ':16S:CONFDET']),
  }),
  msg({
    type: 'pacs.009', bic: 'DEUTDEFF', ref: 'DB-FI-26112400311', status: 'Linked', at: hoursAgo(6), instrument: { ref: 'TRF-100236', kind: 'transfer' }, customer: 'Deutsche Bank AG', amount: 2300000, currency: 'EUR',
    raw: mx('pacs.009.001.08', ['<FICdtTrf>', '  <GrpHdr><MsgId>DB-FI-26112400311</MsgId></GrpHdr>', '  <CdtTrfTxInf>', '    <PmtId><EndToEndId>TRF-100236</EndToEndId><UETR>3f9b1c2e-7d41-4a8e-9b0c-55e1a2d4c9f1</UETR></PmtId>', `    <IntrBkSttlmAmt Ccy="EUR">2300000.00</IntrBkSttlmAmt>`, `    <IntrBkSttlmDt>${hoursAgo(6).slice(0, 10)}</IntrBkSttlmDt>`, '    <InstgAgt><FinInstnId><BICFI>DEUTDEFFXXX</BICFI></FinInstnId></InstgAgt>', '  </CdtTrfTxInf>', '</FICdtTrf>']),
  }),

  // ---- Needs action: the counterparty's confirmation does not match our deal
  msg({
    type: 'MT300', bic: 'ZEIBNGLA', ref: 'ZEN26112400125', status: 'Needs action', at: ago(52), instrument: { ref: 'FXS2026/0000125', kind: 'deal' }, customer: 'Zenith Bank Plc', amount: 1000000, currency: 'USD',
    discrepancies: ['Rate: 1,456.00 in their confirmation, 1,451.20 on our deal', 'Value date: 27 Nov 2026 in their confirmation, 26 Nov 2026 on our deal'],
    deadline: (() => { const d = new Date(); d.setHours(16, 0, 0, 0); return d.toISOString(); })(),
    docRef: 'FXS2026/0000125',
    raw: mt('MT300', 'ZEIBNGLA', [':20:ZEN26112400125', ':22A:NEWT', ':94A:BILA', ':22C:MERILA1456ZEIBLA', ':82A:ZEIBNGLA', ':87A:MERINGLA', ':30T:20261124', ':30V:20261127', ':36:1456,00', ':32B:USD1000000,00', ':33B:NGN1456000000,00', ':57A:CITIUS33']),
  }),
  msg({
    type: 'MT320', bic: 'FBNINGLA', ref: 'FBN26112400412', status: 'Needs action', at: hoursAgo(3.6), instrument: { ref: 'MMP2026/0000412', kind: 'deal' }, customer: 'GTBank', amount: 3100000000, currency: 'NGN',
    discrepancies: ['Interest: NGN 63,698,630.14 in their confirmation, NGN 63,698,000.00 on our deal'],
    deadline: (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(12, 0, 0, 0); return d.toISOString(); })(),
    docRef: 'MMP2026/0000412',
    raw: mt('MT320', 'FBNINGLA', [':20:FBN26112400412', ':21:MMP20260000412', ':22A:NEWT', ':94A:BILA', ':22B:CONF', ':82A:FBNINGLA', ':87A:MERINGLA', ':17R:B', ':30T:20261124', ':30V:20261124', ':30P:20261224', ':32B:NGN3100000000,00', ':34E:NGN63698630,14', ':37G:25,00', ':14D:ACT/365']),
  }),
  msg({
    type: 'MT547', bic: 'CSDNNGLA', ref: 'CSCS26112400781', status: 'Needs action', at: hoursAgo(5.2), instrument: { ref: 'NTB2026/0000781', kind: 'deal' }, customer: 'Stanbic IBTC', amount: 850000000, currency: 'NGN',
    discrepancies: ['Settlement amount: NGN 827,797,500.00 settled, NGN 827,800,000.00 on our deal (NGN 2,500.00 short)'],
    deadline: (() => { const d = new Date(); d.setHours(17, 30, 0, 0); return d.toISOString(); })(),
    docRef: 'NTB2026/0000781',
    raw: mt('MT547', 'CSDNNGLA', [':16R:GENL', ':20C::SEME//CSCS26112400781', ':23G:NEWM', ':16S:GENL', ':16R:TRADDET', ':98A::ESET//20261124', ':35B:ISIN NGTB20270225', ':16S:TRADDET', ':36B::ESTT//FAMT/850000000,', ':19A::ESTT//NGN827797500,00']),
  }),

  // ---- Not matched: someone links it by hand
  msg({
    type: 'MT300', bic: 'UNAFNGLA', ref: 'UBA26112400088', status: 'Not matched', at: ago(35), customer: 'United Bank for Africa Plc', amount: 750000, currency: 'USD',
    raw: mt('MT300', 'UNAFNGLA', [':20:UBA26112400088', ':22A:NEWT', ':94A:BILA', ':22C:MERILA1531UNAFLA', ':82A:UNAFNGLA', ':87A:MERINGLA', ':30T:20261124', ':30V:20261126', ':36:1531,00', ':32B:USD750000,00', ':33B:NGN1148250000,00', ':57A:CITIUS33']),
  }),
  msg({
    type: 'MT320', bic: 'ECOCNGLA', ref: 'ECO26112400310', status: 'Not matched', at: hoursAgo(1.7), customer: 'Ecobank Nigeria Ltd', amount: 1500000000, currency: 'NGN',
    raw: mt('MT320', 'ECOCNGLA', [':20:ECO26112400310', ':21:NONREF', ':22A:NEWT', ':94A:BILA', ':22B:CONF', ':82A:ECOCNGLA', ':87A:MERINGLA', ':17R:L', ':30T:20261124', ':30V:20261124', ':30P:20261208', ':32B:NGN1500000000,00', ':34E:NGN14958904,11', ':37G:26,00', ':14D:ACT/365']),
  }),
  msg({
    type: 'MT299', bic: 'SCBLGB2L', ref: 'SCB2611240045', status: 'Not matched', at: hoursAgo(2.9), customer: 'Standard Chartered Bank',
    raw: mt('MT299', 'SCBLGB2L', [':20:SCB2611240045', ':21:YOUR PAYMENT 24NOV', ':79:WE HAVE RECEIVED USD 1,200,000.00', 'VALUE TODAY WITHOUT A DEAL REFERENCE.', 'PLEASE ADVISE WHICH DEAL IT SETTLES.']),
  }),
  msg({
    type: 'MT518', bic: 'FBNINGLA', ref: 'FBN26112300518', status: 'Not matched', at: daysAgo(1, 16, 45), customer: 'First Bank of Nigeria Ltd', amount: 900000000, currency: 'NGN',
    raw: mt('MT518', 'FBNINGLA', [':16R:GENL', ':20C::SEME//FBN26112300518', ':23G:NEWM', ':16S:GENL', ':16R:CONFDET', ':98A::TRAD//20261123', ':98A::SETT//20261125', ':90A::DEAL//PRCT/101,10', ':22H::BUSE//SELL', ':36B::CONF//FAMT/900000000,', ':35B:ISIN NGFGN2029C03', ':16S:CONFDET']),
  }),

  // ---- Technical issue: the engine stopped it at intake (for IT)
  msg({
    type: 'MT300', bic: 'ZEIBNGLA', ref: 'ZEN26112400415', status: 'Failed at intake', at: ago(20), customer: 'Zenith Bank Plc', intakeIssue: 'Invalid SWIFT message', intakeDetail: 'Mandatory field 22A (type of operation) is missing in sequence A.',
    raw: mt('MT300', 'ZEIBNGLA', [':20:ZEN26112400415', ':94A:BILA', ':22C:MERILA1455ZEIBLA', ':82A:ZEIBNGLA', ':87A:MERINGLA', ':30T:20261124', ':30V:20261126', ':36:1455,00', ':32B:USD500000,00']),
  }),
  msg({
    type: 'MT320', bic: 'ABNGNGLA', ref: 'ACC26112400091', status: 'Failed at intake', at: hoursAgo(1.4), customer: 'Access Bank Plc', intakeIssue: 'Invalid SWIFT message', intakeDetail: 'Field 30T has an invalid date: 20261332 (month 13).',
    raw: mt('MT320', 'ABNGNGLA', [':20:ACC26112400091', ':22A:NEWT', ':94A:BILA', ':22B:CONF', ':82A:ABNGNGLA', ':87A:MERINGLA', ':17R:B', ':30T:20261332', ':30V:20261124', ':32B:NGN800000000,00']),
  }),
  msg({
    type: 'MT910', bic: 'CHASUS33', ref: 'JPM2611240031B', status: 'Failed at intake', at: hoursAgo(2.2), customer: 'JPMorgan Chase Bank, N.A.', intakeIssue: 'Invalid SWIFT message', intakeDetail: 'Field 32A amount "1.250.000,00" uses a full stop as a thousands separator, which SWIFT does not allow.',
    raw: mt('MT910', 'CHASUS33', [':20:JPM2611240031B', ':21:TRF100231', ':25:0001234567', ':32A:261124USD1.250.000,00']),
  }),
  msg({
    type: 'MT300', bic: 'ZEIBNGLA', ref: 'ZEN26112400412', status: 'Failed at intake', at: ago(68), customer: 'Zenith Bank Plc', intakeIssue: 'Duplicate message', intakeDetail: 'Same MUR and sender reference ZEN26112400412 as a message already received (PDE: possible duplicate emission).',
    raw: mt('MT300', 'ZEIBNGLA', [':20:ZEN26112400412', ':22A:NEWT', ':94A:BILA', ':22C:MERILA1452ZEIBLA', ':82A:ZEIBNGLA', ':87A:MERINGLA', ':30T:20261124', ':30V:20261126', ':36:1452,75', ':32B:USD2000000,00']),
  }),
  msg({
    type: 'MT950', bic: 'DEUTDEFF', ref: 'DB26112300950', status: 'Failed at intake', at: daysAgo(1, 18, 4), customer: 'Deutsche Bank AG', intakeIssue: 'Duplicate message', intakeDetail: 'Statement 214/1 for account 0009876543 was already received at 18:00.',
    raw: mt('MT950', 'DEUTDEFF', [':20:DB26112300950', ':25:0009876543', ':28C:214/1', ':60F:C261123EUR4120000,00', ':62F:C261123EUR6420000,00']),
  }),
  msg({
    type: 'MT199', bic: 'BSCHESMM', ref: 'SAN2611240012', status: 'Failed at intake', at: hoursAgo(3.3), customer: 'Banco Santander SA', intakeIssue: 'Denied by RMA', intakeDetail: 'No RMA authorisation with BSCHESMM for category 1 messages.',
    raw: mt('MT199', 'BSCHESMM', [':20:SAN2611240012', ':79:PLEASE CONFIRM YOUR USD SSI']),
  }),
  msg({
    type: 'MT299', bic: 'COBADEFF', ref: 'COBA2611230207', status: 'Failed at intake', at: daysAgo(1, 13, 25), customer: 'Commerzbank AG', intakeIssue: 'Denied by RMA', intakeDetail: 'RMA with COBADEFF does not cover category 2 messages.',
    raw: mt('MT299', 'COBADEFF', [':20:COBA2611230207', ':79:REQUEST FOR COVER CONFIRMATION']),
  }),
  msg({
    type: 'MT940', bic: 'CSDNNGLA', ref: 'GW-SFTP-0411', status: 'Failed at intake', at: hoursAgo(7), customer: 'Central Securities Clearing System (CSCS)', intakeIssue: 'Not a SWIFT message', intakeDetail: 'File holdings_20261124.csv arrived on the SWIFT channel from the SFTP gateway; it has no SWIFT header.',
    raw: 'ISIN,Description,Nominal,Account\nNGFGN2034A12,FGN 2034,750000000,MERI-0041\nNGTB20270225,NTB 25 FEB 2027,450000000,MERI-0041',
  }),
  msg({
    type: 'MT999', bic: 'ECOCNGLA', ref: 'MAILER-DAEMON', status: 'Failed at intake', at: daysAgo(2, 8, 50), customer: 'Ecobank Nigeria Ltd', intakeIssue: 'Not a SWIFT message', intakeDetail: 'An e-mail delivery failure notice was forwarded to the SWIFT queue.',
    raw: 'Delivery has failed to these recipients or groups:\ntreasury.ops@ecobank.example\nThe recipient’s mailbox is full.',
  }),
];

const store = createStore(SEED);
export const incomingStore = store;
export const useIncoming = () => useSyncExternalStore(store.subscribe, store.get);
export const findIncoming = (id) => store.get().find((m) => m.id === id) ?? null;

/* ---------- stages (spec §10) ---------- */

// stored status → the stage people see
export const stageOf = (m) => (m.status === 'Failed at intake' ? 'Technical issue' : m.status === 'Not matched' ? 'Not matched' : 'Matched');
export const STAGES = ['Matched', 'Not matched', 'Technical issue'];
export const STAGE_TONE = { Matched: 'green', 'Not matched': 'amber', 'Technical issue': 'red' };
export const ruleOf = (m) => ROUTING_RULES.find((r) => r.id === m.ruleId) ?? null;

/* ---------- actions ---------- */

const patch = (id, fn) => store.set((list) => list.map((m) => (m.id === id ? fn(m) : m)));

// F3 — Match by hand: the message is Linked to the chosen deal and goes on to its workflow
export function matchByHand(id, { ref, kind = 'deal', customer, note }) {
  patch(id, (m) => ({
    ...m,
    status: 'Linked',
    instrumentReference: ref,
    instrumentKind: kind,
    instrumentCustomer: customer ?? m.instrumentCustomer,
    matchedByHand: true,
    matchedBy: PEOPLE.me,
    matchNote: note || '',
    history: [...m.history, { step: `${PEOPLE.me} matched this by hand to ${ref}${note ? `: ${note}` : ''}`, actor: PEOPLE.me, timestamp: new Date().toISOString(), status: 'Linked', note: note || undefined }],
  }));
}
// information-only messages can be marked done (spec §7.3 — the logic exists; there is no button yet, §19)
export function handleMarkDone(id) {
  patch(id, (m) => (m.status === 'Linked' ? { ...m, status: 'Done', history: [...m.history, { step: 'Marked done (information only)', actor: PEOPLE.me, timestamp: new Date().toISOString(), status: 'Done' }] } : m));
}

// the answer types that fit a message (the Reply dialog); a default list otherwise
const REPLY_TYPES = {
  MT300: ['MT399', 'MT299', 'MT999'],
  MT320: ['MT399', 'MT299', 'MT999'],
  MT330: ['MT399', 'MT299'],
  MT518: ['MT599', 'MT999'],
  MT545: ['MT599', 'MT999'],
  MT547: ['MT599', 'MT999'],
  MT103: ['MT199', 'MT999'],
  'pacs.008': ['camt.110', 'MT199'],
  MT202: ['MT299', 'MT999'],
  'pacs.009': ['camt.110', 'MT299'],
  MT910: ['MT299', 'MT999'],
  MT950: ['MT299', 'MT999'],
  MT199: ['MT199', 'MT999'],
  MT299: ['MT299', 'MT296', 'MT999'],
};
export const replyTypesFor = (code) => (REPLY_TYPES[code] ?? ['MT299', 'MT399', 'MT999']).map((c) => ({ code: c, name: c === 'MT599' ? 'Free format message (securities)' : messageName(c) }));

// the phrases the Match by hand dialog highlights in the message: references and amounts
export const PHRASE_RE = /\b([A-Z]{2,4}\d{4}\/?\d{7}|TRF-?\d{6}|[A-Z]{3}\d[\d.,]*,\d{2}|\d{1,3}(?:,\d{3})+(?:\.\d{2})?)\b/g;
