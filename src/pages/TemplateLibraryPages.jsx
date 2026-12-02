import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Code2, FilePlus2, FileStack, FileText, GitCompare, Hash, Power, SearchX, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { Code } from '../components/MessageDrawer.jsx';
import { useToast } from '../components/Toast.jsx';
import { sectionOf } from '../config/messaging.js';
import { FORMAT_TYPES, LANGUAGES, MESSAGE_KIND_CODES, PRODUCT_TYPES, messageKind, messageRef, productLabel } from '../data/messaging/framework.js';
import { LEGAL_APPROVER, approveLegal, findTemplate, isDocFormat, latestVersion, legalStatus, newVersion, setActive, templatePath, templateSource, useTemplates } from '../data/messaging/templates.js';
import { useSetups } from '../data/messaging/setups.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './MessagingPages.css';
import './Templates.css';
import { Select } from '../components/Dropdown.jsx';

const SECTION = sectionOf('templates');
const BASE = SECTION.to;

// ---------- small helpers ----------
const fmtDate = (iso) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—');
const usedBy = (setups, t) => setups.filter((s) => s.templateId === t.id);
const legalPill = (t) => (legalStatus(t) === 'Approved' ? <StatusPill status="Approved" tone="green" /> : <StatusPill status="Pending Legal" tone="amber" />);
const activePill = (t) => (t.active ? <StatusPill status="Active" tone="green" /> : <StatusPill status="Inactive" tone="slate" />);

/* ---------- list (DOC-09) ---------- */

export function TemplateListPage() {
  const navigate = useNavigate();
  const templates = useTemplates();
  const setups = useSetups();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState(ALL);
  const [format, setFormat] = useState(ALL);
  const [lang, setLang] = useState(ALL);
  const [product, setProduct] = useState(ALL);
  const [active, setActiveF] = useState(ALL);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return templates.filter(
      (t) =>
        (kind === ALL || t.kind === kind) &&
        (format === ALL || t.format === format) &&
        (lang === ALL || t.languages.includes(lang)) &&
        (product === ALL || t.product === product) &&
        (active === ALL || (active === 'Active') === t.active) &&
        (!s || `${t.id} ${t.kind} ${t.format} ${productLabel(t.product)}`.toLowerCase().includes(s))
    );
  }, [templates, q, kind, format, lang, product, active]);

  const columns = [
    { key: 'id', header: 'Template ID', render: (t) => <span className="tpl-id">{t.id}</span>, sortValue: (t) => t.id },
    { key: 'version', header: 'Version', render: (t) => <span className="tpl-ver">v{t.version}</span>, sortValue: (t) => t.version },
    { key: 'product', header: 'Product', render: (t) => productLabel(t.product), sortValue: (t) => productLabel(t.product) },
    { key: 'kind', header: 'Message Type', render: (t) => <span className="tpl-kind">{t.kind}</span> },
    { key: 'format', header: 'Format', render: (t) => <span className={`tpl-fmt tpl-fmt--${isDocFormat(t.format) ? 'doc' : 'code'}`}>{t.format}</span> },
    {
      key: 'languages',
      header: 'Languages',
      render: (t) => (
        <span className="tpl-langs">
          {t.languages.map((l) => (
            <span key={l} className="tpl-lang">
              {l}
            </span>
          ))}
        </span>
      ),
    },
    { key: 'used', header: 'Used by', align: 'right', render: (t) => usedBy(setups, t).length || <span className="muted">—</span>, sortValue: (t) => usedBy(setups, t).length },
    { key: 'legal', header: 'Legal approval', render: legalPill, sortValue: legalStatus },
    { key: 'active', header: 'Active', render: activePill, sortValue: (t) => (t.active ? 0 : 1) },
  ];

  return (
    <div className="msg-page tpl-page">
      <PageHeader title={SECTION.label} />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search template ID, message type, format…"
          filters={[
            { key: 'kind', label: 'Message Type', value: kind, options: MESSAGE_KIND_CODES, allLabel: 'All message types', onChange: setKind },
            { key: 'format', label: 'Format', value: format, options: FORMAT_TYPES, allLabel: 'All formats', onChange: setFormat },
            { key: 'lang', label: 'Language', value: lang, options: LANGUAGES, allLabel: 'All languages', onChange: setLang },
            { key: 'product', label: 'Product', value: product, options: PRODUCT_TYPES.map((p) => ({ value: p.value, label: p.label })), allLabel: 'All products', onChange: setProduct },
            { key: 'active', label: 'Status', value: active, options: ['Active', 'Inactive'], allLabel: 'Active and inactive', onChange: setActiveF },
          ]}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={12}
          compact
          rowClass={(t) => (t.active ? '' : 'tpl-row--off')}
          onRowClick={(t) => navigate(templatePath(t.id))}
          empty={<EmptyState icon={SearchX} title="No templates match" description="Try a different search or clear the filters." />}
        />
      </Panel>
    </div>
  );
}

/* ---------- preview with test data (MSG-17, §7.2 nine fields, DOC-05) ---------- */

const MONTHS = {
  EN: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  FR: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  DE: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  ES: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  AR: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
};
const docDate = (iso, lang) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[lang][m - 1]} ${y}`;
};
const L = {
  EN: { ref: 'Document reference', at: 'Date and time (UTC)', from: 'Sender', to: 'Recipient', trade: 'Trade reference', terms: 'Terms', ssi: 'Settlement instructions', version: 'Version', original: 'Original', supplementOf: 'Supplement to', page: (x, y) => `Page ${x} of ${y}`, sign: 'Authorised signatory', notice: 'Confidential. This document is intended only for the named recipient and may contain information protected by law. If you received it in error, tell the sender and delete it.', lei: 'LEI' },
  FR: { ref: 'Référence du document', at: 'Date et heure (UTC)', from: 'Émetteur', to: 'Destinataire', trade: 'Référence de l’opération', terms: 'Conditions', ssi: 'Instructions de règlement', version: 'Version', original: 'Original', supplementOf: 'Avenant à', page: (x, y) => `Page ${x} sur ${y}`, sign: 'Signataire autorisé', notice: 'Confidentiel. Ce document est destiné uniquement au destinataire désigné. Si vous l’avez reçu par erreur, prévenez l’émetteur et supprimez-le.', lei: 'LEI' },
  DE: { ref: 'Dokumentreferenz', at: 'Datum und Uhrzeit (UTC)', from: 'Absender', to: 'Empfänger', trade: 'Geschäftsreferenz', terms: 'Konditionen', ssi: 'Abwicklungsanweisungen', version: 'Version', original: 'Original', supplementOf: 'Nachtrag zu', page: (x, y) => `Seite ${x} von ${y}`, sign: 'Zeichnungsberechtigter', notice: 'Vertraulich. Dieses Dokument ist nur für den genannten Empfänger bestimmt. Falls Sie es irrtümlich erhalten haben, informieren Sie den Absender und löschen Sie es.', lei: 'LEI' },
  ES: { ref: 'Referencia del documento', at: 'Fecha y hora (UTC)', from: 'Remitente', to: 'Destinatario', trade: 'Referencia de la operación', terms: 'Condiciones', ssi: 'Instrucciones de liquidación', version: 'Versión', original: 'Original', supplementOf: 'Suplemento a', page: (x, y) => `Página ${x} de ${y}`, sign: 'Firmante autorizado', notice: 'Confidencial. Este documento está destinado únicamente al destinatario indicado. Si lo recibió por error, avise al remitente y elimínelo.', lei: 'LEI' },
  AR: { ref: 'مرجع المستند', at: 'التاريخ والوقت (UTC)', from: 'المرسل', to: 'المستلم', trade: 'مرجع الصفقة', terms: 'الشروط', ssi: 'تعليمات التسوية', version: 'الإصدار', original: 'أصلي', supplementOf: 'ملحق للمستند', page: (x, y) => `الصفحة ${x} من ${y}`, sign: 'المفوض بالتوقيع', notice: 'سري. هذا المستند مخصص للمستلم المذكور فقط. إذا وصلك عن طريق الخطأ، يرجى إبلاغ المرسل وحذفه.', lei: 'LEI' },
};
const TITLES = {
  CONFIRM: { EN: 'Trade Confirmation', FR: 'Confirmation d’opération', DE: 'Geschäftsbestätigung', ES: 'Confirmación de operación', AR: 'تأكيد الصفقة' },
  SUPPLEMENT: { EN: 'Supplement to Confirmation' },
  EXERCISE_NOTICE: { EN: 'Option Exercise Notice' },
  TICKET: { EN: 'Internal Trade Ticket' },
  PAYMENTMSG: { EN: 'Payment Instruction' },
  RECEIPTMSG: { EN: 'Receipt Instruction' },
  RECEIPT_ADVICE: { EN: 'Receipt Advice', FR: 'Avis de réception' },
  PAYMENT_ADVICE: { EN: 'Payment Advice', FR: 'Avis de paiement' },
  SEC_DELIVERYMSG: { EN: 'Securities Delivery Instruction' },
  SEC_RECEIPTMSG: { EN: 'Securities Receipt Instruction' },
  RATE_RESET: { EN: 'Rate Reset Advice' },
  PRICE_FIXING_ADVICE: { EN: 'Price Fixing Advice' },
  ACCOUNT_STATEMENT: { EN: 'Account Statement', FR: 'Relevé de compte', AR: 'كشف حساب' },
  MC_STATEMENT: { EN: 'Margin Call Statement' },
};
const TERM_L = {
  FR: { Debits: 'Débits', Credits: 'Crédits', Period: 'Période', 'Trade date': 'Date d’opération', 'Value date': 'Date de valeur', 'We buy': 'Nous achetons', 'We sell': 'Nous vendons', Rate: 'Taux', Principal: 'Principal', 'Maturity date': 'Échéance', Interest: 'Intérêts', 'Opening balance': 'Solde d’ouverture', 'Closing balance': 'Solde de clôture', Amount: 'Montant', 'Expected date': 'Date prévue' },
  DE: { 'Trade date': 'Handelstag', 'Value date': 'Valuta', 'We buy': 'Wir kaufen', 'We sell': 'Wir verkaufen', Rate: 'Kurs' },
  ES: { 'Trade date': 'Fecha de operación', 'Value date': 'Fecha valor', 'We buy': 'Compramos', 'We sell': 'Vendemos', Rate: 'Tipo' },
  AR: { Debits: 'المدين', Credits: 'الدائن', Period: 'الفترة', 'Opening balance': 'الرصيد الافتتاحي', 'Closing balance': 'الرصيد الختامي', 'Value date': 'تاريخ الاستحقاق', Amount: 'المبلغ' },
};
const tl = (lang, label) => TERM_L[lang]?.[label] ?? label;

const SENDER = { name: 'Meristem Securities Limited', address: '20A Gerrard Road, Ikoyi, Lagos 106104, Nigeria', lei: '5493001KJTIIGC8Y1R12' };
const RECIPIENT = { name: 'Zenith Bank Plc', address: 'Plot 84 Ajose Adeogun Street, Victoria Island, Lagos, Nigeria', lei: '029200067A7K6CH0H586' };
const money = (ccy, n) => `${ccy} ${n.toLocaleString('en-US', { minimumFractionDigits: ccy === 'JPY' ? 0 : 2, maximumFractionDigits: ccy === 'JPY' ? 0 : 2 })}`;

// the test data each message type is drawn with: [label, value]; dates are ISO and shown as 29 October 2026
function sample(t) {
  const fx = t.product.includes('fx') || t.product === 'fx-swap' || t.product === 'fx-option';
  const base = { tradeRef: fx ? 'FXW2026/0000231' : t.product.includes('mm') ? 'MMP2026/0000087' : 'BND2026/0000045' };
  switch (t.kind) {
    case 'CONFIRM':
    case 'SUPPLEMENT':
      return fx || t.product === 'ALL'
        ? { ...base, terms: [['Trade date', '2026-10-29'], ['Value date', '2026-10-31'], ['We buy', money('USD', 1250000)], ['We sell', money('NGN', 1816250000)], ['Rate', '1,453.0000 NGN per USD'], ['Settlement', 'Gross, by SWIFT']], ssi: 'Ours: USD to Citibank N.A., New York (CITIUS33) a/c 36012345 · Theirs: NGN to Zenith Bank Plc (ZEIBNGLA) a/c 1012345678' }
        : { ...base, terms: [['Trade date', '2026-10-29'], ['Value date', '2026-10-30'], ['Principal', money('NGN', 500000000)], ['Rate', '24.5000% per annum (Actual/365)'], ['Maturity date', '2027-01-28'], ['Interest', money('NGN', 30205479.45)]], ssi: 'Ours: NGN at Central Bank of Nigeria a/c 0020150012 · Theirs: Zenith Bank Plc a/c 1012345678' };
    case 'EXERCISE_NOTICE':
      return { ...base, terms: [['Exercise date', '2026-10-29'], ['Notional', money('USD', 2000000)], ['Strike', '1,460.0000 NGN per USD'], ['Settlement amount', money('NGN', 14000000)]], ssi: 'Cash settled to Zenith Bank Plc a/c 1012345678' };
    case 'TICKET':
      return { ...base, terms: [['Book', 'FX_DESK_01'], ['Trader', 'Sarah Ojomo'], ['System trade ID', 'EGR-T-88213'], ['Notional', money('USD', 1250000)], ['Rate', '1,453.0000'], ['Value date', '2026-10-31']], ssi: 'Internal only' };
    case 'PAYMENTMSG':
    case 'PAYMENT_ADVICE':
      return { ...base, terms: [['Value date', '2026-10-31'], ['Amount', money('USD', 1250000)], ['Amount in words', 'One million two hundred and fifty thousand US dollars'], ['Ordering party', SENDER.name], ['Beneficiary', 'Zenith Bank Plc, a/c 1012345678 (ZEIBNGLA)'], ['Purpose code', 'TREA']], ssi: 'Through Citibank N.A., New York (CITIUS33)' };
    case 'RECEIPTMSG':
    case 'RECEIPT_ADVICE':
      return { ...base, terms: [['Expected date', '2026-10-31'], ['Amount', money('NGN', 1816250000)], ['Remitting party', RECIPIENT.name], ['Account to credit', '0020150012 at Central Bank of Nigeria']], ssi: 'Credit our CBN account' };
    case 'SEC_DELIVERYMSG':
    case 'SEC_RECEIPTMSG':
      return { ...base, terms: [['ISIN', 'NGFGN2031X01'], ['Quantity', '500,000,000 FAMT'], ['Settlement date', '2026-10-31'], ['DvP / FoP', 'DvP'], ['Amount', money('NGN', 487500000)]], ssi: 'CSCS account MERISTEM/0001 · Custodian Stanbic IBTC (SBICNGLX)' };
    case 'RATE_RESET':
    case 'PRICE_FIXING_ADVICE':
      return { ...base, terms: [['Reset date', '2026-10-29'], ['Index', 'NIBOR 3M'], ['Spread', '+1.2500%'], ['All-in rate', '25.7500%'], ['Day count', 'Actual/365'], ['Period amount', money('NGN', 32123287.67)]], ssi: 'Payment due 2026-11-02' };
    case 'ACCOUNT_STATEMENT':
      return { ...base, tradeRef: 'Account 0020150012', terms: [['Opening balance', money('NGN', 4250000000)], ['Debits', money('NGN', 1816250000)], ['Credits', money('NGN', 500000000)], ['Closing balance', money('NGN', 2933750000)], ['Period', '2026-10-01 to 2026-10-29']], ssi: '14 entries' };
    case 'MC_STATEMENT':
      return { ...base, tradeRef: 'CSA 2025/014', terms: [['Valuation date', '2026-10-29'], ['Portfolio value', money('USD', -3400000)], ['Threshold', money('USD', 1000000)], ['Minimum transfer', money('USD', 250000)], ['Collateral held', money('USD', 1800000)], ['Call amount', money('USD', 600000)], ['Deadline', '10:00 local, 2026-10-30']], ssi: 'Eligible collateral: USD cash, FGN bonds (haircut 5%)' };
    default:
      return { ...base, terms: [], ssi: '' };
  }
}
const showVal = (v, lang) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? docDate(v, lang) : v.replace(/\d{4}-\d{2}-\d{2}/g, (d) => docDate(d, lang)));

function TplDocument({ t, lang }) {
  const l = L[lang] ?? L.EN;
  const s = sample(t);
  const ref = messageRef(t.kind, '2026-10-29', 142);
  const supplement = t.kind === 'SUPPLEMENT';
  const title = TITLES[t.kind]?.[lang] ?? TITLES[t.kind]?.EN ?? t.kind;
  if (t.format === 'TEXT' || t.format === 'CSV') {
    const pad = (k) => `${k}:`.padEnd(28, ' ');
    const text =
      t.format === 'CSV'
        ? ['field,value', `"${l.ref}","${ref}"`, `"${l.at}","2026-10-29T09:41:07Z"`, `"${l.from}","${SENDER.name}"`, `"${l.to}","${RECIPIENT.name}"`, `"${l.trade}","${s.tradeRef}"`, ...s.terms.map(([k, v]) => `"${tl(lang, k)}","${showVal(v, lang)}"`), `"${l.version}","1 (${l.original})"`].join('\n')
        : [
            SENDER.name.toUpperCase(),
            SENDER.address,
            `${l.lei} ${SENDER.lei}`,
            '',
            title.toUpperCase(),
            '='.repeat(title.length),
            pad(l.ref) + ref,
            pad(l.at) + '2026-10-29T09:41:07Z',
            pad(l.to) + `${RECIPIENT.name}, ${RECIPIENT.address}`,
            pad(l.trade) + s.tradeRef,
            pad(l.version) + `1 (${l.original})`,
            '',
            ...s.terms.map(([k, v]) => pad(tl(lang, k)) + showVal(v, lang)),
            '',
            pad(l.ssi) + showVal(s.ssi, lang),
            '',
            l.notice,
            '',
            `${l.sign}: Femi Adewale, Head of Treasury Operations`,
            l.page(1, 1),
          ].join('\n');
    return (
      <pre className="tpl-text" dir={lang === 'AR' ? 'rtl' : 'ltr'}>
        {text}
      </pre>
    );
  }
  return (
    <article className={`tpl-doc tpl-doc--${t.format.toLowerCase()}`} dir={lang === 'AR' ? 'rtl' : 'ltr'} lang={lang.toLowerCase()}>
      <header className="tpl-doc__head">
        <div>
          <b>{SENDER.name.toUpperCase()}</b>
          <span>{SENDER.address}</span>
          <span>
            {l.lei} {SENDER.lei}
          </span>
        </div>
        <dl>
          <div>
            <dt>{l.ref}</dt>
            <dd>{ref}</dd>
          </div>
          <div>
            <dt>{l.at}</dt>
            <dd>2026-10-29T09:41:07Z</dd>
          </div>
        </dl>
      </header>
      <div className="tpl-doc__title">
        <h4>{title}</h4>
        <span className={`tpl-doc__flag${supplement ? ' is-supp' : ''}`}>
          {supplement ? `${l.version} 2 · ${l.supplementOf} EGR-CONFIRM-20261029-000131` : `${l.version} 1 · ${l.original}`}
        </span>
      </div>
      <div className="tpl-doc__parties">
        <div>
          <small>{l.from}</small>
          <b>{SENDER.name}</b>
          <span>{SENDER.address}</span>
          <span>
            {l.lei} {SENDER.lei}
          </span>
        </div>
        <div>
          <small>{l.to}</small>
          <b>{RECIPIENT.name}</b>
          <span>{RECIPIENT.address}</span>
          <span>
            {l.lei} {RECIPIENT.lei}
          </span>
        </div>
      </div>
      <div className="tpl-doc__box">
        <div className="tpl-doc__box-head">
          <b>{l.terms}</b>
          <span>
            {l.trade} <b>{s.tradeRef}</b>
          </span>
        </div>
        <dl>
          {s.terms.map(([k, v], i) => (
            <div key={k} className={supplement && i === 3 ? 'is-changed' : undefined}>
              <dt>{tl(lang, k)}</dt>
              <dd>{showVal(v, lang)}</dd>
            </div>
          ))}
        </dl>
        {s.ssi && (
          <p>
            <b>{l.ssi}:</b> {showVal(s.ssi, lang)}
          </p>
        )}
      </div>
      <p className="tpl-doc__notice">{l.notice}</p>
      <footer className="tpl-doc__foot">
        <span>{l.page(1, 2)}</span>
        <span className="tpl-doc__sign">
          <i aria-hidden="true">F. Adewale</i>
          {l.sign} · Femi Adewale, Head of Treasury Operations
        </span>
      </footer>
    </article>
  );
}

// SWIFT (MT) and XML (MX) templates: a sample message with test data, shown as code
function sampleCode(t) {
  const swiftType = { CONFIRM: t.product.includes('mm') ? '320' : '300', SUPPLEMENT: '300', PAYMENTMSG: '202', RECEIPTMSG: '210', SEC_DELIVERYMSG: '543', SEC_RECEIPTMSG: '541', RATE_RESET: '362', ACCOUNT_STATEMENT: '950', MC_STATEMENT: '503' }[t.kind] ?? '199';
  if (t.format === 'XML') {
    const mx = { CONFIRM: 'fxtr.014.001.05', PAYMENTMSG: 'pacs.008.001.08', SEC_DELIVERYMSG: 'sese.023.001.11', ACCOUNT_STATEMENT: 'camt.053.001.08' }[t.kind] ?? 'pacs.009.001.08';
    return [
      `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:${mx}">`,
      '  <GrpHdr>',
      '    <MsgId>EGR-' + t.kind + '-20261029-000142</MsgId>',
      '    <CreDtTm>2026-10-29T09:41:07Z</CreDtTm>',
      '    <NbOfTxs>1</NbOfTxs>',
      '  </GrpHdr>',
      '  <TxInf>',
      '    <PmtId>',
      '      <EndToEndId>FXW20260000231</EndToEndId>',
      '      <UETR>8a562c67-ca16-48ba-b074-65581be6f001</UETR>',
      '    </PmtId>',
      '    <IntrBkSttlmAmt Ccy="USD">1250000.00</IntrBkSttlmAmt>',
      '    <IntrBkSttlmDt>2026-10-31</IntrBkSttlmDt>',
      '    <Dbtr>',
      '      <Nm>Meristem Securities Limited</Nm>',
      '      <PstlAdr>',
      '        <StrtNm>Gerrard Road</StrtNm>',
      '        <BldgNb>20A</BldgNb>',
      '        <PstCd>106104</PstCd>',
      '        <TwnNm>Lagos</TwnNm>',
      '        <Ctry>NG</Ctry>',
      '      </PstlAdr>',
      '      <Id><OrgId><LEI>5493001KJTIIGC8Y1R12</LEI></OrgId></Id>',
      '    </Dbtr>',
      '    <DbtrAgt><FinInstnId><BICFI>MERINGLA</BICFI></FinInstnId></DbtrAgt>',
      '    <IntrmyAgt1><FinInstnId><BICFI>CITIUS33</BICFI></FinInstnId></IntrmyAgt1>',
      '    <CdtrAgt><FinInstnId><BICFI>ZEIBNGLA</BICFI></FinInstnId></CdtrAgt>',
      '    <Cdtr>',
      '      <Nm>Zenith Bank Plc</Nm>',
      '      <PstlAdr><TwnNm>Lagos</TwnNm><Ctry>NG</Ctry></PstlAdr>',
      '      <Id><OrgId><LEI>029200067A7K6CH0H586</LEI></OrgId></Id>',
      '    </Cdtr>',
      '    <CdtrAcct><Id><Othr><Id>1012345678</Id></Othr></Id></CdtrAcct>',
      '    <Purp><Cd>TREA</Cd></Purp>',
      '    <RmtInf><Ustrd>SETTLEMENT OF FXW2026/0000231</Ustrd></RmtInf>',
      '  </TxInf>',
      '</Document>',
    ].join('\n');
  }
  const leg = t.format.includes('Far') ? 'FAR' : t.format.includes('Near') ? 'NEAR' : null;
  const body = {
    '300': [':22A:NEWT', ':94A:BILA', ':22C:MERING8695ZEIBNG', ':82A:MERINGLA', ':87A:ZEIBNGLA', ':77H:ISDA', ':30T:20261029', `:30V:${leg === 'FAR' ? '20270129' : '20261031'}`, ':36:1453,', ':32B:USD1250000,', ':57A:CITIUS33', ':33B:NGN1816250000,', ':57A:ZEIBNGLA', ...(leg ? [`:72:/LEG/${leg}`] : [])],
    '320': [':22A:NEWT', ':94A:BILA', ':22B:CONF', ':82A:MERINGLA', ':87A:ZEIBNGLA', ':17R:L', ':30T:20261029', ':30V:20261030', ':30P:20270128', ':32B:NGN500000000,', ':34E:NGN30205479,45', ':37G:24,5', ':14D:ACT/365FIXED'],
    '202': [':21:FXW20260000231', ':32A:261031USD1250000,', ':52A:MERINGLA', ':56A:CITIUS33', ':58A:ZEIBNGLA', ':72:/BNF/TREASURY SETTLEMENT'],
    '210': [':25:0020150012', ':30:261031', ':21:FXW20260000231', ':32B:NGN1816250000,', ':52A:ZEIBNGLA'],
    '543': [':16R:GENL', ':20C::SEME//EGR543000142', ':23G:NEWM', ':16S:GENL', ':16R:TRADDET', ':98A::SETT//20261031', ':98A::TRAD//20261029', ':35B:ISIN NGFGN2031X01', ':16S:TRADDET', ':16R:FIAC', ':36B::SETT//FAMT/500000000,', ':97A::SAFE//MERISTEM0001', ':16S:FIAC', ':16R:SETDET', ':22F::SETR//TRAD', ':19A::SETT//NGN487500000,', ':16S:SETDET'],
    '541': [':16R:GENL', ':20C::SEME//EGR541000142', ':23G:NEWM', ':16S:GENL', ':16R:TRADDET', ':98A::SETT//20261031', ':35B:ISIN NGFGN2031X01', ':16S:TRADDET', ':16R:FIAC', ':36B::SETT//FAMT/500000000,', ':16S:FIAC', ':16R:SETDET', ':19A::SETT//NGN487500000,', ':16S:SETDET'],
    '362': [':22A:NEWT', ':22C:MERING2575ZEIBNG', ':23A:FIXEDFLOAT', ':21N:IRS20260000014', ':82A:MERINGLA', ':87A:ZEIBNGLA', ':30F:20261102', ':37J:25,75', ':37L:NIBOR3M', ':33E:NGN32123287,67'],
    '950': [':25:0020150012', ':28C:214/1', ':60F:C261028NGN4250000000,', ':61:2610291029D1816250000,NTRFFXW20260000231', ':61:2610291029C500000000,NTRFMMP20260000087', ':62F:C261029NGN2933750000,'],
    '503': [':16R:GENL', ':20C::SEME//EGR503000142', ':23G:NEWM', ':22H::CINT//INIT', ':98A::EXRQ//20261030', ':16S:GENL', ':16R:SUMM', ':19B::TEXA//USD3400000,', ':19B::COLA//USD1800000,', ':19B::MARG//USD600000,', ':16S:SUMM'],
    '199': [':21:NONREF', ':79:SEE ATTACHED'],
  }[swiftType];
  return ['{1:F01MERINGLAXXX0000000000}', `{2:I${swiftType}ZEIBNGLAXXXN}`, '{3:{108:EGR000142}}', '{4:', ':20:EGR' + swiftType + '000142', ...body, '-}', '{5:{CHK:4F2A91B07C3D}}'].join('\n');
}

/* ---------- a template: list on the left, the template on the right ---------- */

export function TemplatePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const templates = useTemplates();
  const setups = useSetups();
  const [q, setQ] = useState('');
  const t = findTemplate(id);
  const [lang, setLang] = useState(null);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const [cmp, setCmp] = useState(null);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return templates.filter((x) => !s || `${x.id} ${x.kind} ${x.format}`.toLowerCase().includes(s));
  }, [templates, q]);

  if (!t) {
    return (
      <div className="msg-page">
        <PageHeader backTo={BASE} title="Template" />
        <Panel>
          <EmptyState icon={SearchX} title="Template not found" description="Go back to the Template Library to pick another." />
        </Panel>
      </div>
    );
  }

  const language = lang && t.languages.includes(lang) ? lang : t.languages[0];
  const users = usedBy(setups, t);
  const last = latestVersion(t);
  const pending = last.legal !== 'Approved';
  const kindInfo = messageKind(t.kind);
  const doc = isDocFormat(t.format);
  const versions = [...t.versions].reverse();
  const compare = cmp ?? { a: Math.max(1, t.versions.length - 1), b: t.versions.length };
  const left = templateSource(t, compare.a);
  const right = templateSource(t, compare.b);

  const submitVersion = () => {
    setTried(true);
    if (!note.trim()) return;
    newVersion(t.id, note.trim());
    setAdding(false);
    setNote('');
    setTried(false);
    toast(`v${t.versions.length + 1} saved. It waits for Legal approval before production use.`);
  };

  return (
    <div className="msg-page tpl-page">
      <PageHeader
        backTo={BASE}
        title="Template"
        actions={
          <div className="country-actions">
            <Button variant="neutral" block={false} className="btn--sm" onClick={() => (setActive(t.id, !t.active), toast(t.active ? `${t.id} deactivated` : `${t.id} activated`))}>
              <Power size={15} />
              {t.active ? 'Deactivate' : 'Activate'}
            </Button>
            <Button block={false} className="btn--sm" disabled={pending} onClick={() => setAdding(true)}>
              <FilePlus2 size={15} />
              New Version
            </Button>
          </div>
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Templates">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search template, type or format…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => {
              const current = x.id === t.id;
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(templatePath(x.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{x.id}</span>
                    </span>
                    <span className="picker__subtitle">
                      {x.kind} · {x.format} · v{x.version}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No templates match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={t.id}>
          <RecordHero
            visual={doc ? <FileText size={26} strokeWidth={1.7} /> : <Code2 size={26} strokeWidth={1.7} />}
            tag={t.format}
            title={t.id}
            subtitle={`${t.kind} · ${productLabel(t.product)}`}
            badge={activePill(t)}
            highlights={[
              { icon: Hash, text: `In use: v${t.version}` },
              { icon: CalendarClock, text: `Last version ${fmtDate(last.date)}` },
            ]}
          />

          {pending && (
            <div className="tpl-banner">
              <ShieldCheck size={18} strokeWidth={1.8} />
              <span>
                <b>v{last.v} waits for Legal approval.</b> Set-ups keep using v{t.version} until Legal signs it off.
              </span>
              <Button block={false} className="btn--sm" onClick={() => (approveLegal(t.id), toast(`v${last.v} approved by Legal (${LEGAL_APPROVER})`))}>
                <CheckCircle2 size={15} />
                Record Legal Approval
              </Button>
            </div>
          )}

          <DetailSection
            title="Template"
            fields={[
              ['Template ID', t.id],
              ['Message Type', t.kind],
              ['Product Type', productLabel(t.product)],
              ['Format', t.format],
              ['Version in use', `v${t.version}`],
              ['Languages', t.languages.join(' · ')],
              ['Legal approval', legalPill(t)],
              ['Used by', users.length ? `${users.length} set-up${users.length === 1 ? '' : 's'}` : 'No set-ups'],
              ['Status', activePill(t)],
              ['Last changed', `${fmtDate(last.date)} · ${last.author}`],
              ['Typical output', kindInfo?.swift ?? '—'],
              ['Internal only', kindInfo?.internalOnly ? 'Yes (FILE or internal e-mail)' : 'No'],
            ]}
          />

          <Panel
            className="tpl-preview"
            title="Preview"
            actions={
              t.languages.length > 1 ? (
                <SegmentedControl label="Language" size="sm" options={t.languages.map((l) => ({ value: l, label: l }))} value={language} onChange={setLang} />
              ) : (
                <span className="tpl-lang">{language}</span>
              )
            }
          >
            <div className="tpl-preview__body">
              {doc ? (
                <TplDocument t={t} lang={language} />
              ) : (
                <div className="tpl-code">
                  <Code text={sampleCode(t)} iso={t.format === 'XML'} />
                </div>
              )}
            </div>
          </Panel>

          <Panel className="tpl-versions" title="Versions" count={t.versions.length}>
            <DataTable
              rowKey="v"
              columns={[
                { key: 'v', header: 'Version', render: (v) => <span className="tpl-ver">v{v.v}</span> },
                { key: 'date', header: 'Date', render: (v) => fmtDate(v.date) },
                { key: 'note', header: 'Change', wrap: true, render: (v) => v.note },
                { key: 'author', header: 'Author', render: (v) => v.author },
                { key: 'legal', header: 'Legal approval', render: (v) => (v.legal === 'Approved' ? <span className="tpl-legal"><span>{v.legalBy}</span><small>{fmtDate(v.legalAt)}</small></span> : <StatusPill status="Pending Legal" tone="amber" />) },
                {
                  key: 'used',
                  header: 'Used by',
                  wrap: true,
                  render: (v) => {
                    const on = users.filter((s) => Number(s.templateVersion ?? t.version) === v.v);
                    return on.length ? (
                      <span className="tpl-users">
                        {on.map((s) => (
                          <span key={s.id} className="tpl-user">
                            {s.id}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="muted">—</span>
                    );
                  },
                },
              ]}
              rows={versions}
              pageSize={10}
              compact
            />
          </Panel>

          {t.versions.length > 1 && (
            <Panel
              className="tpl-compare"
              title="Compare Versions"
              actions={
                <span className="tpl-compare__pick">
                  <GitCompare size={15} strokeWidth={1.8} />
                  <Select className="tpl-select" aria-label="Compare from" value={String(compare.a)} onChange={(e) => setCmp({ ...compare, a: Number(e.target.value) })}>{t.versions.map((v) => (<option key={v.v} value={v.v}>v{v.v}</option>))}</Select>
                  <span>→</span>
                  <Select className="tpl-select" aria-label="Compare to" value={String(compare.b)} onChange={(e) => setCmp({ ...compare, b: Number(e.target.value) })}>{t.versions.map((v) => (<option key={v.v} value={v.v}>v{v.v}</option>))}</Select>
                </span>
              }
            >
              <div className="tpl-diff">
                {[
                  [compare.a, left, right, 'is-removed'],
                  [compare.b, right, left, 'is-added'],
                ].map(([v, mine, other, cls]) => (
                  <div key={`${v}-${cls}`} className="tpl-diff__col">
                    <div className="tpl-diff__head">v{v}</div>
                    <pre>
                      {mine.map((line, i) => (
                        <span key={i} className={`tpl-diff__line${other.includes(line) ? '' : ` ${cls}`}`}>
                          {line || ' '}
                        </span>
                      ))}
                    </pre>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>

      {adding && (
        <Modal
          open
          size="md"
          title={`New Version · ${t.id}`}
          icon={FileStack}
          onClose={() => setAdding(false)}
          actions={
            <>
              <Button variant="neutral" block={false} onClick={() => setAdding(false)}>
                Close
              </Button>
              <Button block={false} onClick={submitVersion}>
                Save v{t.versions.length + 1}
              </Button>
            </>
          }
        >
          <TextAreaField label="Change note" required rows={3} maxLength={250} value={note} error={tried && !note.trim() ? 'Change note is required.' : undefined} onChange={(e) => setNote(e.target.value)} />
        </Modal>
      )}
    </div>
  );
}
