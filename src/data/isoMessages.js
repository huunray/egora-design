/*
 * ISO 20022 (CBPR+) messages that go out for a deal's payment, built from the deal. The message viewer shows one pill
 * chip per message: pacs.008 (customer credit transfer), pacs.009 COV (the cover through the correspondent) and
 * pacs.002 (status report). isoExtras adds pacs.009, head.001 (header) and camt.054 (debit advice), not shown now.
 * isoRaws(p) → [{ label, body }]
 */

// a tiny XML writer: el(tag, text | children[], attrs?) → indented text
const el = (tag, body, attrs = '') => ({ tag, body, attrs });
function xml(node, d = 0) {
  if (Array.isArray(node)) return node.filter(Boolean).map((n) => xml(n, d)).join('\n');
  const pad = '  '.repeat(d);
  const a = node.attrs ? ` ${node.attrs}` : '';
  if (node.body == null) return `${pad}<${node.tag}${a}/>`;
  if (!Array.isArray(node.body)) return `${pad}<${node.tag}${a}>${node.body}</${node.tag}>`;
  return `${pad}<${node.tag}${a}>\n${xml(node.body, d + 1)}\n${pad}</${node.tag}>`;
}
const doc = (ns, root, children) => xml(el('Document', [el(root, children)], `xmlns="urn:iso:std:iso:20022:tech:xsd:${ns}"`));

const amt = (n) => Number(n).toFixed(2);
const bic8 = (b = '') => b.slice(0, 8);

const agent = (b) =>
  el('FinInstnId', [
    el('BICFI', bic8(b.bic)),
    b.clr && el('ClrSysMmbId', [el('ClrSysId', [el('Cd', b.clr[0])]), el('MmbId', b.clr[1])]),
    el('Nm', b.name),
    el('PstlAdr', [el('TwnNm', b.town ?? 'Lagos'), el('Ctry', b.ctry ?? 'NG')]),
  ]);

const address = (p) =>
  el('PstlAdr', [
    p.dept && el('Dept', p.dept),
    el('StrtNm', p.street),
    el('BldgNb', p.bldg),
    el('PstCd', p.pc),
    el('TwnNm', p.town),
    el('CtrySubDvsn', p.state),
    el('Ctry', p.ctry),
  ]);

const party = (tag, p) =>
  el(tag, [
    el('Nm', p.name),
    address(p),
    el('Id', [el('OrgId', [p.lei ? el('LEI', p.lei) : el('AnyBIC', bic8(p.bic))])]),
    el('CtryOfRes', p.ctry),
    el('CtctDtls', [el('Nm', p.contact ?? 'Treasury Operations'), el('EmailAdr', p.email ?? 'treasury.ops@egora.ng')]),
  ]);

const account = (tag, acct, ccy, name) =>
  el(tag, [el('Id', [acct.iban ? el('IBAN', acct.iban) : el('Othr', [el('Id', acct.id), el('SchmeNm', [el('Cd', 'BBAN')])])]), el('Tp', [el('Cd', 'CACC')]), el('Ccy', ccy), el('Nm', name)]);

function pacs008(p) {
  return doc('pacs.008.001.08', 'FIToFICstmrCdtTrf', [
    el('GrpHdr', [
      el('MsgId', p.msgId),
      el('CreDtTm', `${p.date}T09:00:00+01:00`),
      el('NbOfTxs', 1),
      el('SttlmInf', [el('SttlmMtd', 'INDA'), el('SttlmAcct', [el('Id', [el('Othr', [el('Id', p.nostro)])]), el('Ccy', p.ccy)])]),
    ]),
    el('CdtTrfTxInf', [
      el('PmtId', [el('InstrId', p.msgId), el('EndToEndId', p.dealRef.replace('/', '')), el('TxId', `${p.msgId}T`), el('UETR', p.uetr)]),
      el('PmtTpInf', [el('InstrPrty', 'NORM'), el('ClrChanl', 'RTGS'), el('SvcLvl', [el('Cd', 'G001')]), el('LclInstrm', [el('Prtry', 'TREASURY')]), el('CtgyPurp', [el('Cd', 'TREA')])]),
      el('IntrBkSttlmAmt', amt(p.amount), `Ccy="${p.ccy}"`),
      el('IntrBkSttlmDt', p.date),
      el('SttlmPrty', 'NORM'),
      el('SttlmTmIndctn', [el('DbtDtTm', `${p.date}T10:00:00+01:00`), el('CdtDtTm', `${p.date}T10:30:00+01:00`)]),
      el('InstdAmt', amt(p.amount), `Ccy="${p.ccy}"`),
      p.fx && el('XchgRate', p.fx.rate),
      el('ChrgBr', 'SHAR'),
      el('ChrgsInf', [el('Amt', amt(p.fee), `Ccy="${p.ccy}"`), el('Agt', [agent(p.from)]), el('Tp', [el('Cd', 'COMM')])]),
      el('ChrgsInf', [el('Amt', amt(p.fee * 0.075), `Ccy="${p.ccy}"`), el('Agt', [agent(p.from)]), el('Tp', [el('Cd', 'TAXS')])]),
      el('InstgAgt', [el('FinInstnId', [el('BICFI', bic8(p.from.bic))])]),
      el('InstdAgt', [el('FinInstnId', [el('BICFI', bic8(p.to.bic))])]),
      el('IntrmyAgt1', [agent(p.corr)]),
      el('IntrmyAgt1Acct', [el('Id', [el('Othr', [el('Id', p.corrAcct)])])]),
      party('UltmtDbtr', p.debtor),
      party('Dbtr', p.debtor),
      account('DbtrAcct', { id: p.debtor.acct }, p.ccy, p.debtor.name),
      el('DbtrAgt', [agent(p.from)]),
      el('CdtrAgt', [agent(p.to)]),
      party('Cdtr', p.creditor),
      account('CdtrAcct', { id: p.creditor.acct }, p.ccy, p.creditor.name),
      party('UltmtCdtr', p.creditor),
      el('InstrForCdtrAgt', [el('Cd', 'PHOB'), el('InstrInf', 'CALL BENEFICIARY ON RECEIPT')]),
      el('InstrForNxtAgt', [el('InstrInf', `/SETTLEMENT/${p.dealRef}`)]),
      el('Purp', [el('Cd', 'TREA')]),
      el('RgltryRptg', [
        el('DbtCdtRptgInd', 'BOTH'),
        el('Authrty', [el('Nm', 'Central Bank of Nigeria'), el('Ctry', 'NG')]),
        el('Dtls', [el('Tp', 'TREASURY'), el('Dt', p.date), el('Ctry', 'NG'), el('Cd', 'FX01'), el('Amt', amt(p.amount), `Ccy="${p.ccy}"`), el('Inf', `DEAL ${p.dealRef}`)]),
      ]),
      el('RltdRmtInf', [el('RmtId', p.dealRef), el('RmtLctnDtls', [el('Mtd', 'EMAL'), el('ElctrncAdr', 'treasury.ops@egora.ng')])]),
      el('RmtInf', [
        el('Ustrd', `SETTLEMENT OF ${p.dealRef} VALUE ${p.date}`),
        el('Strd', [
          el('RfrdDocInf', [el('Tp', [el('CdOrPrtry', [el('Cd', 'CINV')])]), el('Nb', p.dealRef), el('RltdDt', p.trade)]),
          el('RfrdDocAmt', [el('DuePyblAmt', amt(p.amount), `Ccy="${p.ccy}"`), el('RmtdAmt', amt(p.amount), `Ccy="${p.ccy}"`)]),
          el('CdtrRefInf', [el('Tp', [el('CdOrPrtry', [el('Cd', 'SCOR')])]), el('Ref', p.dealRef.replace('/', ''))]),
          el('AddtlRmtInf', p.note),
        ]),
      ]),
    ]),
  ]);
}

function pacs009(p, cov) {
  return doc('pacs.009.001.08', 'FICdtTrf', [
    el('GrpHdr', [el('MsgId', `${p.msgId}${cov ? 'C' : 'B'}`), el('CreDtTm', `${p.date}T09:01:00+01:00`), el('NbOfTxs', 1), el('SttlmInf', [el('SttlmMtd', 'INDA')])]),
    el('CdtTrfTxInf', [
      el('PmtId', [el('InstrId', `${p.msgId}${cov ? 'C' : 'B'}`), el('EndToEndId', p.dealRef.replace('/', '')), el('TxId', `${p.msgId}T`), el('UETR', p.uetr)]),
      el('PmtTpInf', [el('InstrPrty', 'NORM'), el('SvcLvl', [el('Cd', 'G001')]), el('CtgyPurp', [el('Cd', cov ? 'CORT' : 'INTC')])]),
      el('IntrBkSttlmAmt', amt(p.amount), `Ccy="${p.ccy}"`),
      el('IntrBkSttlmDt', p.date),
      el('SttlmPrty', 'NORM'),
      el('InstgAgt', [el('FinInstnId', [el('BICFI', bic8(p.from.bic))])]),
      el('InstdAgt', [el('FinInstnId', [el('BICFI', bic8(p.corr.bic))])]),
      el('Dbtr', [agent(p.from)]),
      el('DbtrAcct', [el('Id', [el('Othr', [el('Id', p.nostro)])])]),
      el('DbtrAgt', [agent(p.from)]),
      el('IntrmyAgt1', [agent(p.corr)]),
      el('CdtrAgt', [agent(p.to)]),
      el('Cdtr', [agent(p.to)]),
      el('CdtrAcct', [el('Id', [el('Othr', [el('Id', p.corrAcct)])])]),
      el('InstrForCdtrAgt', [el('InstrInf', `/REC/${p.dealRef}`)]),
      el('InstrForNxtAgt', [el('InstrInf', 'COVER FOR CUSTOMER CREDIT TRANSFER')]),
      el('Purp', [el('Cd', 'TREA')]),
      el('RmtInf', [el('Ustrd', `COVER ${p.dealRef} UETR ${p.uetr}`)]),
      cov &&
        el('UndrlygCstmrCdtTrf', [
          party('UltmtDbtr', p.debtor),
          party('Dbtr', p.debtor),
          account('DbtrAcct', { id: p.debtor.acct }, p.ccy, p.debtor.name),
          el('DbtrAgt', [agent(p.from)]),
          el('IntrmyAgt1', [agent(p.corr)]),
          el('CdtrAgt', [agent(p.to)]),
          party('Cdtr', p.creditor),
          account('CdtrAcct', { id: p.creditor.acct }, p.ccy, p.creditor.name),
          el('InstrForCdtrAgt', [el('InstrInf', 'CALL BENEFICIARY ON RECEIPT')]),
          el('RmtInf', [el('Ustrd', `SETTLEMENT OF ${p.dealRef} VALUE ${p.date}`)]),
          el('InstdAmt', amt(p.amount), `Ccy="${p.ccy}"`),
        ]),
    ]),
  ]);
}

function pacs002(p) {
  return doc('pacs.002.001.10', 'FIToFIPmtStsRpt', [
    el('GrpHdr', [el('MsgId', `${p.msgId}S`), el('CreDtTm', `${p.date}T10:42:00+01:00`), el('InstgAgt', [el('FinInstnId', [el('BICFI', bic8(p.to.bic))])]), el('InstdAgt', [el('FinInstnId', [el('BICFI', bic8(p.from.bic))])])]),
    el('OrgnlGrpInfAndSts', [el('OrgnlMsgId', p.msgId), el('OrgnlMsgNmId', 'pacs.008.001.08'), el('OrgnlCreDtTm', `${p.date}T09:00:00+01:00`), el('OrgnlNbOfTxs', 1), el('GrpSts', 'ACCC')]),
    el('TxInfAndSts', [
      el('StsId', `${p.msgId}S1`),
      el('OrgnlInstrId', p.msgId),
      el('OrgnlEndToEndId', p.dealRef.replace('/', '')),
      el('OrgnlTxId', `${p.msgId}T`),
      el('OrgnlUETR', p.uetr),
      el('TxSts', 'ACCC'),
      el('StsRsnInf', [el('Orgtr', [el('Id', [el('OrgId', [el('AnyBIC', bic8(p.to.bic))])])]), el('Rsn', [el('Prtry', 'G000')]), el('AddtlInf', 'CREDITED TO BENEFICIARY ACCOUNT')]),
      el('AccptncDtTm', `${p.date}T10:41:00+01:00`),
      el('FctvIntrBkSttlmDt', [el('Dt', p.date)]),
      el('ClrSysRef', `${p.msgId}CLR`),
      el('InstgAgt', [el('FinInstnId', [el('BICFI', bic8(p.to.bic))])]),
      el('InstdAgt', [el('FinInstnId', [el('BICFI', bic8(p.from.bic))])]),
      el('OrgnlTxRef', [
        el('IntrBkSttlmAmt', amt(p.amount), `Ccy="${p.ccy}"`),
        el('IntrBkSttlmDt', p.date),
        el('PmtTpInf', [el('SvcLvl', [el('Cd', 'G001')])]),
        el('Dbtr', [el('Pty', [el('Nm', p.debtor.name)])]),
        el('DbtrAgt', [el('FinInstnId', [el('BICFI', bic8(p.from.bic))])]),
        el('CdtrAgt', [el('FinInstnId', [el('BICFI', bic8(p.to.bic))])]),
        el('Cdtr', [el('Pty', [el('Nm', p.creditor.name)])]),
      ]),
    ]),
  ]);
}

function head001(p, def) {
  return xml(
    el(
      'AppHdr',
      [
        el('Fr', [el('FIId', [el('FinInstnId', [el('BICFI', bic8(p.from.bic))])])]),
        el('To', [el('FIId', [el('FinInstnId', [el('BICFI', bic8(p.to.bic))])])]),
        el('BizMsgIdr', p.msgId),
        el('MsgDefIdr', def),
        el('BizSvc', 'swift.cbprplus.02'),
        el('MktPrctc', [el('Regy', 'www2.swift.com/mystandards/#/group/Cross_Border_Payments_and_Reporting_plus'), el('Id', 'CBPRPlus-1.0')]),
        el('CreDt', `${p.date}T09:00:00+01:00`),
        el('CpyDplct', 'CODU'),
        el('PssblDplct', 'false'),
        el('Prty', 'NORM'),
        el('Rltd', [el('Fr', [el('FIId', [el('FinInstnId', [el('BICFI', bic8(p.from.bic))])])]), el('To', [el('FIId', [el('FinInstnId', [el('BICFI', bic8(p.corr.bic))])])]), el('BizMsgIdr', `${p.msgId}C`), el('MsgDefIdr', 'pacs.009.001.08'), el('CreDt', `${p.date}T09:01:00+01:00`)]),
      ],
      'xmlns="urn:iso:std:iso:20022:tech:xsd:head.001.001.02"',
    ),
  );
}

function camt054(p) {
  return doc('camt.054.001.08', 'BkToCstmrDbtCdtNtfctn', [
    el('GrpHdr', [el('MsgId', `${p.msgId}A`), el('CreDtTm', `${p.date}T10:45:00+01:00`), el('MsgRcpt', [el('Nm', p.debtor.name)])]),
    el('Ntfctn', [
      el('Id', `${p.msgId}N`),
      el('CreDtTm', `${p.date}T10:45:00+01:00`),
      el('Acct', [el('Id', [el('Othr', [el('Id', p.debtor.acct)])]), el('Ccy', p.ccy), el('Ownr', [el('Nm', p.debtor.name)]), el('Svcr', [agent(p.from)])]),
      el('Ntry', [
        el('NtryRef', `${p.msgId}E`),
        el('Amt', amt(p.amount), `Ccy="${p.ccy}"`),
        el('CdtDbtInd', 'DBIT'),
        el('Sts', [el('Cd', 'BOOK')]),
        el('BookgDt', [el('Dt', p.date)]),
        el('ValDt', [el('Dt', p.date)]),
        el('AcctSvcrRef', p.dealRef),
        el('BkTxCd', [el('Domn', [el('Cd', 'PMNT'), el('Fmly', [el('Cd', 'ICDT'), el('SubFmlyCd', 'XBCT')])])]),
        el('NtryDtls', [
          el('TxDtls', [
            el('Refs', [el('MsgId', p.msgId), el('EndToEndId', p.dealRef.replace('/', '')), el('UETR', p.uetr)]),
            el('Amt', amt(p.amount), `Ccy="${p.ccy}"`),
            el('CdtDbtInd', 'DBIT'),
            el('RltdPties', [el('Cdtr', [el('Pty', [el('Nm', p.creditor.name)])]), el('CdtrAcct', [el('Id', [el('Othr', [el('Id', p.creditor.acct)])])])]),
            el('RltdAgts', [el('CdtrAgt', [el('FinInstnId', [el('BICFI', bic8(p.to.bic))])]), el('IntrmyAgt1', [el('FinInstnId', [el('BICFI', bic8(p.corr.bic))])])]),
            el('Chrgs', [el('TtlChrgsAndTaxAmt', amt(p.fee * 1.075), `Ccy="${p.ccy}"`), el('Rcrd', [el('Amt', amt(p.fee), `Ccy="${p.ccy}"`), el('CdtDbtInd', 'DBIT'), el('Tp', [el('Cd', 'COMM')])])]),
            el('RmtInf', [el('Ustrd', `SETTLEMENT OF ${p.dealRef}`)]),
          ]),
        ]),
      ]),
    ]),
  ]);
}

// every message that goes out for one payment, in the order the viewer shows them
export function isoRaws(p) {
  return [
    { label: 'pacs.008.001.08', body: pacs008(p) },
    { label: 'pacs.009.001.08 (COV)', body: pacs009(p, true) },
    { label: 'pacs.002.001.10 (Status)', body: pacs002(p) },
  ];
}

// kept for when the header and the advice are shown again
export const isoExtras = (p) => [
  { label: 'pacs.009.001.08', body: pacs009(p, false) },
  { label: 'head.001.001.02 (Header)', body: head001(p, 'pacs.008.001.08') },
  { label: 'camt.054.001.08 (Debit advice)', body: camt054(p) },
];
