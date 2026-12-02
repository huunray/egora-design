import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  Eye,
  FilePen,
  FlaskConical,
  Play,
  Lock,
  MoreHorizontal,
  Plus,
  Power,
  RotateCcw,
  SearchX,
  Send,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Undo2,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import Modal from '../components/Modal.jsx';
import Drawer from '../components/Drawer.jsx';
import Callout from '../components/Callout.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { PEOPLE, fmtDay, fmtStamp } from '../data/messaging/common.js';
import {
  ADDRESS_TYPES,
  AUDIT_FILTERS,
  AUDIT_MODES,
  CONTACT_TYPES,
  EVENT_GROUPS,
  EVENT_TYPES,
  GENERATION_MODES,
  LANGUAGES,
  MESSAGE_KIND_CODES,
  PROCESSING_ORGS,
  PRODUCT_TYPES,
  RECEIVERS,
  RECEIVER_ROLES,
  SD_FILTERS,
  UNIVERSAL_SENDER_BIC,
  VALIDATION,
  formatsFor,
  gatewaysFor,
  liveGateways,
  messageKind,
  productLabel,
  regenerates,
} from '../data/messaging/framework.js';
import { findTemplate, templatesFor, useTemplates } from '../data/messaging/templates.js';
import {
  FIELD_LABELS,
  addPending,
  diff,
  displayValue,
  duplicateOf,
  findSetup,
  nextSetupId,
  orgLabel,
  pick,
  resolveDefinition,
  setupPath,
  setupTitle,
  templateText,
  useSetups,
} from '../data/messaging/setups.js';
import {
  ageHours,
  ageText,
  approveRequest,
  findRequest,
  kindLabel,
  rejectRequest,
  requestPath,
  resubmitRequest,
  returnRequest,
  submitRequest,
  targetIdLabel,
  targetPathOf,
  useAuditTrail,
  useChangeRequests,
} from '../data/messaging/changeRequests.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './MessagingPages.css';
import './MessageSetup.css';

const BASE = '/messaging/setup';
const STATUS_TONE = { ACTIVE: 'green', INACTIVE: 'slate', 'PENDING APPROVAL': 'amber' };
const REQ_TONE = { PENDING: 'amber', APPROVED: 'green', REJECTED: 'red', RETURNED: 'blue' };
const SetupStatus = ({ status }) => <StatusPill tone={STATUS_TONE[status] ?? 'slate'} label={status} />;

/* ---------- contacts on file (MSG-31): who has which contact type, and who inherits from whom ---------- */
const ORG_BY = Object.fromEntries(PROCESSING_ORGS.map((o) => [o.value, o]));
const RECEIVER_CONTACTS = {
  'Central Bank of Nigeria': ['SWIFT', 'SETTLEMENT', 'PAYMENT', 'DEFAULT'],
  'Central Securities Clearing System': ['SETTLEMENT', 'DEFAULT'],
  'Stanbic IBTC Bank': ['SWIFT', 'SETTLEMENT', 'PAYMENT', 'DEFAULT'],
};
const RECEIVER_PARENT = { 'Stanbic IBTC Bank': 'Standard Bank Group' };
const PARENT_CONTACTS = { 'Standard Bank Group': ['CONFIRMATION', 'COLLATERAL', 'STATEMENT', 'RATES'] };
const ALL_CONTACTS = CONTACT_TYPES;
const receiverHas = (rec, type, inherit) => {
  if (rec === 'ALL') return true;
  const own = RECEIVER_CONTACTS[rec] ?? ALL_CONTACTS;
  if (own.includes(type)) return true;
  const parent = RECEIVER_PARENT[rec];
  return Boolean(inherit && parent && (PARENT_CONTACTS[parent] ?? []).includes(type));
};
const orgHas = (org, type, inherit) => {
  if (org === 'ALL') return true;
  const o = ORG_BY[org];
  if (o?.contacts?.includes(type)) return true;
  return Boolean(inherit && o?.parent && ORG_BY[o.parent]?.contacts?.includes(type));
};

/* ---------- options that depend on each other (UXR-03) ---------- */
const liveIds = new Set(liveGateways().map((g) => g.id));
const addressOptions = () => ADDRESS_TYPES.filter((a) => gatewaysFor(a).some((g) => liveIds.has(g)));
const gatewayOptions = (address) => gatewaysFor(address).filter((g) => liveIds.has(g));
const formatOptions = (v) => formatsFor(v.address, v.gateway).filter((f) => !/leg$/.test(f) || v.product === 'fx-swap');
const templateOptions = (v, list) => templatesFor({ product: v.product, kind: v.kind, format: v.format }, list);
const langName = (code) => LANGUAGES.find((l) => l.value === code)?.label.split('– ')[1] ?? code;

// keep the dependent fields valid after a change (address → gateway → format → template → language)
function normalize(v, list) {
  const n = { ...v };
  const gws = gatewayOptions(n.address);
  if (!gws.includes(n.gateway)) n.gateway = gws[0] ?? '';
  const fmts = formatOptions(n);
  if (!fmts.includes(n.format)) n.format = fmts[0] ?? '';
  const tpls = templateOptions(n, list);
  if (!tpls.some((t) => t.id === n.templateId)) {
    const t = tpls[0];
    n.templateId = t?.id ?? '';
    n.templateVersion = t?.version ?? 1;
  }
  const t = findTemplate(n.templateId);
  if (t && !t.languages.includes(n.language)) n.language = t.languages[0];
  if (!n.sdFilter) n.genMode = '';
  if (!n.auditFilter) n.auditMode = '';
  else if (!n.auditMode) n.auditMode = 'A';
  return n;
}

/* ---------- validation (§6.11, word for word) ---------- */
const REQUIRED = ['product', 'event', 'kind', 'org', 'orgContact', 'receiver', 'role', 'recContact', 'language', 'address', 'gateway', 'format'];
export function validate(v, exceptId) {
  const e = {};
  REQUIRED.forEach((k) => {
    if (!v[k]) e[k] = VALIDATION.required(FIELD_LABELS[k]);
  });
  if (!v.templateId) e.template = VALIDATION.required('Template');
  if (v.address && v.gateway && !gatewaysFor(v.address).includes(v.gateway)) e.gateway = VALIDATION.addressGateway(v.address);
  if (v.gateway && v.format && !formatsFor(v.address, v.gateway).includes(v.format)) e.format = VALIDATION.formatGateway(v.format, v.gateway);
  const t = findTemplate(v.templateId);
  if (t && v.language && !t.languages.includes(v.language)) e.language = VALIDATION.templateLanguage(`${t.id} v${v.templateVersion}`, v.language, langName(v.language));
  if (v.org && v.orgContact && !orgHas(v.org, v.orgContact, v.inheritOrgContact)) e.orgContact = VALIDATION.contactMissing(v.org, v.orgContact);
  if (v.receiver && v.recContact && !receiverHas(v.receiver, v.recContact, v.inheritRecContact)) e.recContact = `Receiver ${v.receiver} has no ${v.recContact} contact. Add one, or tick Inherit parent contact.`;
  if (v.kind === 'TICKET' && v.gateway && !['FILE', 'EMAIL'].includes(v.gateway)) e.gateway = 'TICKET documents go to internal gateways only: FILE or internal e-mail.';
  if (v.genMode && !v.sdFilter) e.genMode = VALIDATION.generationNoFilter;
  if (v.auditMode && !v.auditFilter) e.auditMode = VALIDATION.auditModeNoFilter;
  if (!v.inactive) {
    const dup = duplicateOf(v, exceptId);
    if (dup) e.key = VALIDATION.duplicateKey(dup.id);
  }
  return e;
}

/* ---------- a sample of the chosen template with test data (MSG-17) — nothing is saved or sent ---------- */
const TEST = { ref: 'FXS2026/0000123', cp: 'Zenith Bank Plc', bic: 'ZEIBNGLA', amount: 'USD 2,000,000.00', rate: '1452.7500', counter: 'NGN 2,905,500,000.00', trade: '2026-11-24', value: '2026-11-26' };
function previewBody(v) {
  const k = v.kind;
  const mm = v.product === 'deposit' || v.product === 'group:mm';
  if (/^SWIFT/.test(v.format)) {
    const mt = { CONFIRM: mm ? '320' : '300', PAYMENTMSG: '202', RECEIPTMSG: '210', SEC_DELIVERYMSG: '543', SEC_RECEIPTMSG: '541', RATE_RESET: '362', ACCOUNT_STATEMENT: '950', MC_STATEMENT: '503' }[k] ?? '199';
    const leg = /Near/.test(v.format) ? ' (near leg)' : /Far/.test(v.format) ? ' (far leg)' : '';
    const body = {
      300: [':15A:', ':20:EGR26112400142', ':22A:NEWT', ':94A:BILA', ':22C:MERILA1453ZEIBLA', ':82A:MERINGLA', `:87A:${TEST.bic}`, ':15B:', ':30T:20261124', `:30V:${/Far/.test(v.format) ? '20261224' : '20261126'}`, ':36:1452,75', ':32B:USD2000000,00', `:57A:${TEST.bic}`, ':33B:NGN2905500000,00', ':57A:CBNINGLA'],
      320: [':15A:', ':20:EGR26112400151', ':22A:NEWT', ':94A:BILA', ':22B:CONF', ':82A:MERINGLA', `:87A:${TEST.bic}`, ':17R:L', ':15B:', ':30T:20261124', ':30V:20261126', ':30P:20270224', ':32B:NGN500000000,00', ':37G:18,5', ':14D:ACT/365'],
      202: [':20:EGR26112400163', ':21:FXS20260000123', ':32A:261126USD2000000,00', ':52A:MERINGLA', ':57A:CITIUS33', `:58A:${TEST.bic}`, ':72:/BNF/TREASURY SETTLEMENT'],
    }[mt] ?? [':20:EGR26112400170', `:21:${TEST.ref.replace('/', '')}`, ':79:SAMPLE MESSAGE BUILT FROM TEST DATA'];
    return { kind: 'code', title: `MT ${mt}${leg}`, text: [`{1:F01MERINGLAXXX0000000000}{2:I${mt}${TEST.bic}XXXXN}{4:`, ...body, '-}'].join('\n') };
  }
  if (v.format === 'XML') {
    const msg = { CONFIRM: 'fxtr.014.001.05', PAYMENTMSG: 'pacs.008.001.08', RECEIPTMSG: 'camt.057.001.06', SEC_DELIVERYMSG: 'sese.023.001.09', SEC_RECEIPTMSG: 'sese.023.001.09', ACCOUNT_STATEMENT: 'camt.053.001.08' }[k] ?? 'admi.024.001.01';
    return {
      kind: 'code',
      title: msg,
      text: [
        `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:${msg}">`,
        '  <GrpHdr>',
        '    <MsgId>EGR-' + k + '-20261125-000142</MsgId>',
        '    <CreDtTm>2026-11-25T09:41:07Z</CreDtTm>',
        '  </GrpHdr>',
        '  <Tx>',
        `    <Ref>${TEST.ref}</Ref>`,
        `    <Amt Ccy="USD">2000000.00</Amt>`,
        `    <Dt>${TEST.value}</Dt>`,
        '    <Dbtr><Nm>Meristem Securities Limited</Nm><PstlAdr><TwnNm>Lagos</TwnNm><Ctry>NG</Ctry></PstlAdr></Dbtr>',
        `    <Cdtr><Nm>${TEST.cp}</Nm><PstlAdr><TwnNm>Lagos</TwnNm><Ctry>NG</Ctry></PstlAdr></Cdtr>`,
        `    <CdtrAgt><FinInstnId><BICFI>${TEST.bic}</BICFI></FinInstnId></CdtrAgt>`,
        '  </Tx>',
        '</Document>',
      ].join('\n'),
    };
  }
  return { kind: 'doc' };
}
function PreviewModal({ v, onClose }) {
  const t = findTemplate(v.templateId);
  return (
    <Modal open onClose={onClose} size="lg" icon={Eye} title={`Preview · ${t ? `${t.id} · v${v.templateVersion} · ${v.language}` : 'No template'}`} actions={<Button block={false} onClick={onClose}>Close</Button>}>
      <PreviewContent v={v} />
    </Modal>
  );
}
function PreviewContent({ v }) {
  const p = previewBody(v);
  const km = messageKind(v.kind);
  return (
      <div className="ms-preview">
        <div className="ms-preview__meta">
          <span>{v.format}</span>
          <span>Test data</span>
          <span>Not saved or sent</span>
        </div>
        {p.kind === 'code' ? (
          <>
            <b className="ms-preview__title">{p.title}</b>
            <pre className="ms-preview__code">{p.text}</pre>
          </>
        ) : (
          <article className="ms-doc" dir={v.language === 'AR' ? 'rtl' : undefined}>
            <header>
              <div>
                <b>MERISTEM SECURITIES LIMITED</b>
                <span>20A Gerrard Road, Ikoyi, Lagos · LEI 0292004W3VJY8TQQ1R67</span>
              </div>
              <div className="ms-doc__ref">
                <span>EGR-{v.kind}-20261125-000142</span>
                <span>2026-11-25T09:41:07Z</span>
              </div>
            </header>
            <h4>{v.kind.replaceAll('_', ' ')}</h4>
            <p className="ms-doc__lead">{km?.what}</p>
            <dl>
              <div><dt>To</dt><dd>{TEST.cp} · 87 Ajose Adeogun Street, Victoria Island, Lagos · LEI 029200098C3K8BI2D551</dd></div>
              <div><dt>Trade reference</dt><dd>{TEST.ref}</dd></div>
              <div><dt>Amount</dt><dd>{TEST.amount}</dd></div>
              <div><dt>Rate</dt><dd>{TEST.rate}</dd></div>
              <div><dt>Trade date</dt><dd>24 November 2026</dd></div>
              <div><dt>Value date</dt><dd>26 November 2026</dd></div>
              <div><dt>Version</dt><dd>1 (original)</dd></div>
            </dl>
            <p className="ms-doc__notice">Confidential. This document is intended only for the addressee. If you have received it in error, notify the sender and delete it.</p>
            <footer>
              <span>Treasury Operations, Authorised Signatory</span>
              <span>Page 1 of 1</span>
            </footer>
          </article>
        )}
      </div>
  );
}

/* ---------- a reason for every request (§6.10 rule 2) ---------- */
function ReasonModal({ open, title, verb = 'Submit for approval', changes = [], onClose, onSubmit, initial = '' }) {
  const [reason, setReason] = useState(initial);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (open) {
      setReason(initial);
      setTried(false);
    }
  }, [open, initial]);
  const missing = !reason.trim();
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      icon={Send}
      title={title}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={() => (setTried(true), !missing && onSubmit(reason.trim()))}>
            {verb}
          </Button>
        </>
      }
    >
      {changes.length > 0 && <ChangeTable changes={changes} compact />}
      <TextAreaField label="Reason" required rows={3} maxLength={300} value={reason} error={tried && missing ? VALIDATION.required('Reason') : undefined} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

function ChangeTable({ changes, compact = false }) {
  return (
    <table className={`ms-change${compact ? ' ms-change--compact' : ''}`}>
      <thead>
        <tr>
          <th>Field</th>
          <th>Current value</th>
          <th>Proposed value</th>
        </tr>
      </thead>
      <tbody>
        {changes.map((c) => (
          <tr key={c.field} className={c.from !== c.to ? 'is-changed' : undefined}>
            <td>{c.field}</td>
            <td>{c.from}</td>
            <td>{c.to}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------- the definition's fields (fields 1–18), shared by New and inline Edit ----------
   Returned as plain sections (not wrapped in a component) so <FormLayout> can place them by row / col: the same
   two-column arrangement as Sender Set-up — rows 1–3, column 1 | column 2, no folding. */
const NA = ({ children, full = false }) => (
  <div data-no-autofill className={full ? 'form-section__full' : undefined}>
    {children}
  </div>
);
const opts = (list) => list.map((x) => (typeof x === 'string' ? { value: x, label: x } : x));
const eventOptions = EVENT_GROUPS.flatMap((g) => g.events.map((e) => ({ value: e, label: e })));

function setupSections({ v, set, errors, show, templates, onPreview, savedVersion }) {
  const err = (k) => (show(k) ? errors[k] : undefined);
  const t = findTemplate(v.templateId);
  const tpls = templateOptions(v, templates);
  const compatible = v.address && v.gateway && v.format && !errors.gateway && !errors.format;
  const latest = t && savedVersion != null && t.version > v.templateVersion;
  return (
    <>
      <FormSection row={1} col={1} title="What triggers the message" fold={false}>
        <NA>
          <SelectField label="Product Type" required options={opts(PRODUCT_TYPES)} value={v.product} error={err('product')} onChange={(e) => set({ product: e.target.value })} onBlur={() => set({}, 'product')} />
        </NA>
        <NA>
          <SelectField label="Event Type" required options={eventOptions} value={v.event} error={err('event')} onChange={(e) => set({ event: e.target.value })} onBlur={() => set({}, 'event')} />
        </NA>
        <NA full>
          <SelectField label="Message Type" required options={MESSAGE_KIND_CODES} value={v.kind} error={err('kind') ?? (show('kind') ? errors.key : undefined)} onChange={(e) => set({ kind: e.target.value })} onBlur={() => set({}, 'kind')} />
        </NA>
      </FormSection>
      <FormSection row={1} col={2} title="From (sender)" fold={false}>
        <NA>
          <SelectField label="Processing Org" required options={opts(PROCESSING_ORGS)} value={v.org} error={err('org')} onChange={(e) => set({ org: e.target.value })} onBlur={() => set({}, 'org')} />
        </NA>
        <NA>
          <SelectField label="Proc. Org Contact Type" required options={CONTACT_TYPES} value={v.orgContact} error={err('orgContact')} onChange={(e) => set({ orgContact: e.target.value })} onBlur={() => set({}, 'orgContact')} />
        </NA>
        <NA full>
          <div className="ms-checks">
            <Checkbox label="Inherit parent org contact" checked={v.inheritOrgContact} onChange={(e) => set({ inheritOrgContact: e.target.checked }, 'orgContact')} />
            <Checkbox label={`Use universal sender BIC (${UNIVERSAL_SENDER_BIC})`} checked={v.universalBic} onChange={(e) => set({ universalBic: e.target.checked })} />
          </div>
        </NA>
      </FormSection>
      <FormSection row={2} col={1} title="To (receiver)" fold={false}>
        <NA>
          <SelectField label="Receiver" required options={RECEIVERS} value={v.receiver} error={err('receiver')} onChange={(e) => set({ receiver: e.target.value })} onBlur={() => set({}, 'receiver')} />
        </NA>
        <NA>
          <SelectField label="Receiver Role" required options={RECEIVER_ROLES} value={v.role} error={err('role')} onChange={(e) => set({ role: e.target.value })} onBlur={() => set({}, 'role')} />
        </NA>
        <NA>
          <SelectField label="Rec. Contact Type" required options={CONTACT_TYPES} value={v.recContact} error={err('recContact')} onChange={(e) => set({ recContact: e.target.value })} onBlur={() => set({}, 'recContact')} />
        </NA>
        <NA>
          <div className="ms-checks ms-checks--field">
            <Checkbox label="Inherit parent contact" checked={v.inheritRecContact} onChange={(e) => set({ inheritRecContact: e.target.checked }, 'recContact')} />
          </div>
        </NA>
      </FormSection>
      <FormSection row={2} col={2} title="How it is sent" fold={false}>
        <NA>
          <SelectField label="Language" required options={(t ? LANGUAGES.filter((l) => t.languages.includes(l.value)) : LANGUAGES).concat(t && v.language && !t.languages.includes(v.language) ? [LANGUAGES.find((l) => l.value === v.language)] : [])} value={v.language} error={err('language')} onChange={(e) => set({ language: e.target.value })} onBlur={() => set({}, 'language')} />
        </NA>
        <NA>
          <SelectField label="Address Type" required options={addressOptions()} value={v.address} error={err('address')} onChange={(e) => set({ address: e.target.value }, 'address')} />
        </NA>
        <NA>
          <SelectField label="Gateway" required options={gatewayOptions(v.address)} value={v.gateway} error={err('gateway')} onChange={(e) => set({ gateway: e.target.value }, 'gateway')} />
        </NA>
        <NA>
          <SelectField label="Format Type" required options={formatOptions(v)} value={v.format} error={err('format')} onChange={(e) => set({ format: e.target.value }, 'format')} />
        </NA>
        <NA full>
          <div className="ms-template">
            <SelectField
              label="Template"
              required
              placeholder={tpls.length ? 'Select…' : 'No template fits'}
              options={tpls.map((x) => ({ value: x.id, label: `${x.id} · v${x.id === v.templateId ? v.templateVersion : x.version} · ${x.languages.join(', ')}` }))}
              value={v.templateId}
              error={err('template')}
              onChange={(e) => set({ templateId: e.target.value, templateVersion: findTemplate(e.target.value)?.version ?? 1 }, 'template')}
            />
            <Button variant="neutral" block={false} type="button" className="btn--sm ms-template__preview" disabled={!v.templateId} onClick={onPreview}>
              <Eye size={15} />
              Preview
            </Button>
          </div>
          {compatible && (
            <p className="ms-ok">
              <CheckCircle2 size={14} strokeWidth={2} />
              Address type, gateway and format are compatible
            </p>
          )}
          {t && t.languages.includes(v.language) && (
            <p className="ms-ok">
              <CheckCircle2 size={14} strokeWidth={2} />
              Template v{v.templateVersion} has an {v.language} version
              {latest && (
                <button type="button" className="ms-link" onClick={() => set({ templateVersion: t.version }, 'template')}>
                  Re-point to v{t.version}
                </button>
              )}
            </p>
          )}
        </NA>
      </FormSection>
      <FormSection row={3} col={1} title="Rules & filters" fold={false}>
        <NA>
          <SelectField label="SD Filter" placeholder="None" options={[{ value: '', label: 'None' }, ...SD_FILTERS.map((f) => ({ value: f.value, label: `${f.label} · ${f.rule}` }))]} value={v.sdFilter} onChange={(e) => set({ sdFilter: e.target.value }, 'genMode')} />
        </NA>
        <NA>
          <SelectField label="Generation Mode" placeholder="—" options={[{ value: '', label: '—' }, ...GENERATION_MODES]} value={v.genMode} error={err('genMode')} onChange={(e) => set({ genMode: e.target.value }, 'genMode')} disabled={!v.sdFilter && !v.genMode} />
        </NA>
        <NA full>
          <div className="ms-checks">
            <Checkbox label="Matching" checked={v.matching} onChange={(e) => set({ matching: e.target.checked })} />
            <Checkbox label="Do Not Send Message" checked={v.doNotSend} onChange={(e) => set({ doNotSend: e.target.checked })} />
            <Checkbox label="Inactive" checked={v.inactive} onChange={(e) => set({ inactive: e.target.checked }, 'kind')} />
          </div>
        </NA>
      </FormSection>
      <FormSection row={3} col={2} title="Audit filter" fold={false}>
        <NA>
          <SelectField label="Audit Filter" placeholder="None" options={[{ value: '', label: 'None' }, ...AUDIT_FILTERS.map((f) => ({ value: f.value, label: `${f.label} · ${f.fields.join(', ')}` }))]} value={v.auditFilter} onChange={(e) => set({ auditFilter: e.target.value }, 'auditMode')} />
        </NA>
        <NA>
          <SelectField label="Audit Filter Mode" placeholder="—" options={[{ value: '', label: '—' }, ...AUDIT_MODES.map((m) => ({ value: m.value, label: m.label }))]} value={v.auditMode} error={err('auditMode')} onChange={(e) => set({ auditMode: e.target.value }, 'auditMode')} disabled={!v.auditFilter && !v.auditMode} />
        </NA>
      </FormSection>
    </>
  );
}

// the form state: values, which fields were left (errors show on blur), and the try flag (all errors on Save)
function useSetupForm(initial, exceptId) {
  const templates = useTemplates();
  const [v, setV] = useState(() => normalize(initial, templates));
  const [touched, setTouched] = useState(() => new Set());
  const [tried, setTried] = useState(false);
  const errors = useMemo(() => validate(v, exceptId), [v, exceptId]);
  const set = (patchObj, touch) => {
    setV((prev) => normalize({ ...prev, ...patchObj }, templates));
    if (touch) setTouched((s) => new Set(s).add(touch));
  };
  const show = (k) => tried || touched.has(k);
  const list = Object.entries(errors);
  return { v, set, errors, show, tried, setTried, list, templates, reset: (x) => (setV(normalize(x, templates)), setTouched(new Set()), setTried(false)) };
}

function ErrorList({ list }) {
  if (!list.length) return null;
  return (
    <Callout tone="danger" title={`${list.length} thing${list.length === 1 ? '' : 's'} to fix before this can be submitted`}>
      <ul className="ms-errors">
        {list.map(([k, m]) => (
          <li key={k}>{m}</li>
        ))}
      </ul>
    </Callout>
  );
}

/* ---------- 1. the list: find definitions (Screen 1, left) ---------- */
const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'PENDING APPROVAL', label: 'Pending approval' },
];
/* "Filters ▾": the less-used filters in one small popover, a field per row, with Reset and Done (as on Front Office) */
function FiltersPopover({ count = 0, onReset, children, width = 320 }) {
  const btn = useRef(null);
  const pop = useRef(null);
  const [pos, setPos] = useState(null);
  const close = () => setPos(null);
  const toggle = () => {
    if (pos) return close();
    const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const r = btn.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.right - width * z, window.innerWidth - width * z - 8));
    return setPos({ left: left / z, top: (r.bottom + 6) / z });
  };
  useEffect(() => {
    if (!pos) return undefined;
    const away = (e) => !pop.current?.contains(e.target) && !btn.current?.contains(e.target) && !e.target.closest?.('.filter-select__list') && close();
    const esc = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => (document.removeEventListener('mousedown', away), document.removeEventListener('keydown', esc));
  }, [pos]);
  return (
    <>
      <button ref={btn} type="button" className={`filter-select ms-filters-btn${count ? ' is-active' : ''}${pos ? ' is-open' : ''}`} aria-expanded={Boolean(pos)} onClick={toggle}>
        <SlidersHorizontal size={14} />
        <span className="filter-select__value">Filters</span>
        {count > 0 && <span className="ms-filters-btn__count">{count}</span>}
        <ChevronDown size={14} className="filter-select__chevron" />
      </button>
      {pos &&
        createPortal(
          <div ref={pop} className="ms-pop" role="dialog" aria-label="Filters" style={{ left: pos.left, top: pos.top, width }}>
            <div className="ms-pop__body">{children}</div>
            <div className="ms-pop__foot">
              <button type="button" className="ms-link" onClick={onReset}>
                Reset
              </button>
              <Button block={false} className="btn--sm" onClick={close}>
                Done
              </Button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export function MessageSetupListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const setups = useSetups();
  const [q, setQ] = useState('');
  const [product, setProduct] = useState(ALL);
  const [event, setEvent] = useState(ALL);
  const [kind, setKind] = useState(ALL);
  const [org, setOrg] = useState(ALL);
  const [gateway, setGateway] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [testing, setTesting] = useState(false);
  // Message Type stays on the bar; the rest sit behind Filters
  const moreCount = [product, event, org, gateway, status].filter((x) => x !== ALL).length;
  const resetMore = () => (setProduct(ALL), setEvent(ALL), setOrg(ALL), setGateway(ALL), setStatus(ALL));

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return setups
      .filter((x) => product === ALL || x.product === product)
      .filter((x) => event === ALL || x.event === event)
      .filter((x) => kind === ALL || x.kind === kind)
      .filter((x) => org === ALL || x.org === org)
      .filter((x) => gateway === ALL || x.gateway === gateway)
      .filter((x) => status === ALL || x.status === status)
      .filter((x) => !s || `${x.id} ${productLabel(x.product)} ${x.event} ${x.kind} ${x.receiver} ${x.role} ${x.gateway} ${x.format} ${x.templateId}`.toLowerCase().includes(s))
      .sort((a, b) => a.id - b.id);
  }, [setups, q, product, event, kind, org, gateway, status]);

  const columns = [
    { key: 'id', header: 'Set-up Id', render: (x) => <span className="code-link">{x.id}</span> },
    { key: 'product', header: 'Product', render: (x) => productLabel(x.product) },
    { key: 'event', header: 'Event Type', render: (x) => <span className="ms-mono">{x.event}</span> },
    { key: 'kind', header: 'Message Type', render: (x) => <span className="ms-mono">{x.kind}</span> },
    { key: 'receiver', header: 'Receiver & Role', render: (x) => <span className="ms-two"><span>{x.receiver}</span><small>{x.role}</small></span> },
    { key: 'gateway', header: 'Gateway / Format', render: (x) => <span className="ms-two"><span>{x.gateway}</span><small>{x.format}</small></span> },
    { key: 'template', header: 'Template', render: (x) => <span className="ms-two"><span className="ms-mono">{x.templateId || '—'}</span><small>v{x.templateVersion} · {x.language}</small></span> },
    {
      key: 'status',
      header: 'Status',
      render: (x) => (
        <span className="ms-status-cell">
          <SetupStatus status={x.status} />
          {x.doNotSend && <span className="ms-flag">Do Not Send</span>}
        </span>
      ),
    },
  ];

  return (
    <div className="msg-page ms-page">
      <PageHeader
        title="Message Set-up"
        actions={
          <div className="country-actions">
            <Button variant="neutral" block={false} onClick={() => setTesting(true)}>
              <FlaskConical size={16} />
              Test a Definition
            </Button>
            <Button block={false} onClick={() => navigate(`${BASE}/new`)}>
              <Plus size={16} />
              New Message Set-up
            </Button>
          </div>
        }
      />
      <Panel title="Find Configurations" count={rows.length}>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search Set-up Id, product, event, receiver or template…"
          filters={[{ key: 'kind', label: 'Message Type', value: kind, options: MESSAGE_KIND_CODES, allLabel: 'All Message Types', onChange: setKind }]}
          extra={
            <FiltersPopover count={moreCount} onReset={resetMore}>
              <SelectField label="Product Type" options={[{ value: ALL, label: 'All Product Types' }, ...opts(PRODUCT_TYPES)]} value={product} onChange={(e) => setProduct(e.target.value)} />
              <SelectField label="Event Type" options={[{ value: ALL, label: 'All Event Types' }, ...opts(EVENT_TYPES)]} value={event} onChange={(e) => setEvent(e.target.value)} />
              <SelectField label="Processing Org" options={[{ value: ALL, label: 'All Processing Orgs' }, ...opts(PROCESSING_ORGS)]} value={org} onChange={(e) => setOrg(e.target.value)} />
              <SelectField label="Gateway" options={[{ value: ALL, label: 'All Gateways' }, ...liveGateways().filter((g) => ADDRESS_TYPES.includes(g.id)).map((g) => ({ value: g.id, label: g.id }))]} value={gateway} onChange={(e) => setGateway(e.target.value)} />
              <SelectField label="Status" options={[{ value: ALL, label: 'Active + Inactive' }, ...opts(STATUS_OPTIONS)]} value={status} onChange={(e) => setStatus(e.target.value)} />
            </FiltersPopover>
          }
          extraActive={moreCount > 0}
          onClearExtra={resetMore}
          onExport={() => toast('Export ready')}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(x) => navigate(setupPath(x.id))}
          rowClass={(x) => (x.inactive && !x.pendingNew ? 'ms-row--inactive' : undefined)}
          empty={<EmptyState icon={SearchX} title="No definitions found" description="Try a different search or clear the filters." />}
        />
      </Panel>
      {testing && <TestDefinitionModal onClose={() => setTesting(false)} />}
    </div>
  );
}

/* ---------- 2. New (Screen 1, NEW mode): opens prefilled with the BRD's worked example ---------- */
const WORKED_EXAMPLE = {
  product: 'fx-swap', event: 'ACTIVATED_TRADE', kind: 'CONFIRM', org: 'ALL', orgContact: 'SWIFT', inheritOrgContact: true, universalBic: false,
  receiver: 'ALL', role: 'CounterParty', recContact: 'SWIFT', inheritRecContact: true, language: 'EN', address: 'SWIFT', gateway: 'SWIFT', format: 'SWIFT – Near leg',
  templateId: 'MT300_FXSWAP_NEAR_FAR', templateVersion: 3, sdFilter: 'CP_NOT_INTERNAL', genMode: 'Specific only', auditFilter: 'FX_ECON_FIELDS', auditMode: 'A', matching: false, doNotSend: false, inactive: false,
};
export function MessageSetupFormPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { wide, toggle } = useWideLayout();
  const f = useSetupForm(WORKED_EXAMPLE, null);
  const [previewing, setPreviewing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState(false);
  const dirty = !done && JSON.stringify(f.v) !== JSON.stringify(normalize(WORKED_EXAMPLE, f.templates));
  const trySave = () => {
    f.setTried(true);
    if (!f.list.length) setAsking(true);
  };
  const { leave, dialog } = useUnsavedChanges(dirty, { onSave: trySave, description: VALIDATION.unsaved });

  const submit = (reason) => {
    const id = nextSetupId();
    const record = { id, ...f.v };
    addPending(record);
    const changes = ['product', 'event', 'kind', 'org', 'receiver', 'role', 'address', 'gateway', 'format', 'template'].map((k) => ({ field: FIELD_LABELS[k], from: '—', to: displayValue(record, k) }));
    const r = submitRequest({ kind: 'setup', type: 'New', targetId: id, targetLabel: setupTitle(record), reason, changes, payload: { inactive: f.v.inactive } });
    if (r?.error) return toast(r.error, { tone: 'warning' });
    setDone(true);
    setAsking(false);
    toast(`Set-up ${id} waits for a Checker (Request ${r.id}). It applies only after approval.`, { title: 'Sent for Approval' });
    setTimeout(() => navigate(setupPath(id)), 0);
    return undefined;
  };

  return (
    <div className="msg-page ms-page">
      <PageHeader backTo={BASE} onBack={dirty ? () => leave(BASE) : undefined} title="New Message Set-up" actions={toggle} />
      {f.tried && <ErrorList list={f.list} />}
      <FormLayout
        wide={wide}
        onSubmit={(e) => {
          e.preventDefault();
          trySave();
        }}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required · Changes apply only after a Checker approves them
          </>
        }
        actions={
          <>
            <Button variant="neutral" block={false} type="button" onClick={() => leave(BASE)}>
              Cancel
            </Button>
            <Button block={false} type="submit">
              <Send size={15} />
              Submit for Approval
            </Button>
          </>
        }
      >
        {setupSections({ v: f.v, set: f.set, errors: f.errors, show: f.show, templates: f.templates, onPreview: () => setPreviewing(true) })}
      </FormLayout>
      {previewing && <PreviewModal v={f.v} onClose={() => setPreviewing(false)} />}
      <ReasonModal open={asking} title="Submit the new set-up for approval" onClose={() => setAsking(false)} onSubmit={submit} />
      {dialog}
    </div>
  );
}

/* ---------- Screen 3: Copy ---------- */
function CopyModal({ s, onClose }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [to, setTo] = useState('org');
  const [org, setOrg] = useState(PROCESSING_ORGS.find((o) => o.value !== s.org && o.value !== 'ALL')?.value ?? '');
  const [product, setProduct] = useState('');
  const [inactive, setInactive] = useState(true);
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const copy = { ...pick(s), org: to === 'org' ? org : s.org, product: to === 'product' ? product : s.product, inactive };
  const dup = !inactive ? duplicateOf(copy, null) : duplicateOf({ ...copy, inactive: false }, null);
  const target = to === 'org' ? org : product;
  const err = !target ? VALIDATION.required(to === 'org' ? 'Another Processing Org' : 'Another Product Type') : dup ? VALIDATION.duplicateKey(dup.id) : !reason.trim() ? VALIDATION.required('Reason') : null;
  const go = () => {
    setTried(true);
    if (err) return;
    const id = nextSetupId();
    addPending({ id, ...copy, copiedFrom: s.id });
    const changes = [to === 'org' ? { field: 'Processing Org', from: orgLabel(s.org), to: orgLabel(org) } : { field: 'Product Type', from: productLabel(s.product), to: productLabel(product) }, { field: 'Inactive', from: s.inactive ? 'Yes' : 'No', to: inactive ? 'Yes' : 'No' }];
    const r = submitRequest({ kind: 'setup', type: 'Copy', targetId: id, targetLabel: `Copy of ${s.id} → ${to === 'org' ? orgLabel(org) : productLabel(product)}`, reason, changes, payload: { inactive } });
    if (r?.error) return toast(r.error, { tone: 'warning' });
    toast(`Copy ${id} waits for a Checker (Request ${r.id}).`, { title: 'Sent for Approval' });
    onClose();
    navigate(setupPath(id));
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      icon={Copy}
      title="Copy Message Set-up"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={go}>
            <Copy size={15} />
            Copy
          </Button>
        </>
      }
    >
      <div className="ms-source">
        <small>Source configuration</small>
        <span>
          Set-up Id <b>{s.id}</b> · {productLabel(s.product)} · {s.event} · {s.kind} · Processing Org {orgLabel(s.org)} → {s.role} · {s.address} / {s.gateway}
        </span>
      </div>
      <fieldset className="ms-radio">
        <legend>Copy to (choose one)</legend>
        <label className={to === 'org' ? 'is-on' : undefined}>
          <input type="radio" name="copy-to" checked={to === 'org'} onChange={() => setTo('org')} />
          <span>Another Processing Org</span>
          <SelectField label="Another Processing Org" options={opts(PROCESSING_ORGS.filter((o) => o.value !== s.org))} value={org} disabled={to !== 'org'} onChange={(e) => setOrg(e.target.value)} />
        </label>
        <label className={to === 'product' ? 'is-on' : undefined}>
          <input type="radio" name="copy-to" checked={to === 'product'} onChange={() => setTo('product')} />
          <span>Another Product Type</span>
          <SelectField label="Another Product Type" placeholder="— select —" options={opts(PRODUCT_TYPES.filter((p) => p.value !== s.product))} value={product} disabled={to !== 'product'} onChange={(e) => setProduct(e.target.value)} />
        </label>
      </fieldset>
      <Checkbox label="Create the copy as Inactive (recommended)" checked={inactive} onChange={(e) => setInactive(e.target.checked)} />
      <TextAreaField label="Reason" required rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} error={tried && !reason.trim() ? VALIDATION.required('Reason') : undefined} />
      {tried && err && reason.trim() && <p className="ms-error">{err}</p>}
    </Modal>
  );
}

/* ---------- Screen 4: Delete ---------- */
function DeleteModal({ s, onClose }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const usedIt = s.usage?.generated > 0;
  const send = (type) => {
    setTried(true);
    if (!reason.trim()) return;
    const r = submitRequest({
      kind: 'setup',
      type,
      targetId: s.id,
      targetLabel: setupTitle(s),
      reason,
      changes: type === 'Delete' ? [{ field: 'Set-up', from: s.inactive ? 'Inactive' : 'Active', to: 'Deleted' }] : [{ field: 'Inactive', from: 'No', to: 'Yes' }],
      payload: type === 'Delete' ? null : { inactive: true },
    });
    if (r?.error) return toast(r.error, { tone: 'warning' });
    toast(`${type === 'Delete' ? 'Delete' : 'Deactivate'} request ${r.id} waits for a Checker.`, { title: 'Sent for Approval' });
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={Trash2}
      tone="danger"
      title="Delete Message Set-up"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          {!s.inactive && (
            <Button variant={usedIt ? 'primary' : 'neutral'} block={false} onClick={() => send('Deactivate')}>
              <Power size={15} />
              Deactivate instead
            </Button>
          )}
          <Button variant={usedIt ? 'outline' : 'danger'} className="ms-btn-danger" block={false} disabled={!reason.trim()} onClick={() => send('Delete')}>
            <Trash2 size={15} />
            Delete (needs approval)
          </Button>
        </>
      }
    >
      {usedIt && (
        <Callout tone="warning" title="This configuration has already generated messages">
          Deleting cannot be undone. Use Delete only for configurations created in error. To stop new messages, deactivate the configuration instead.
        </Callout>
      )}
      <dl className="ms-usage">
        <div><dt>Set-up Id</dt><dd>{s.id}</dd></div>
        <div><dt>Messages generated</dt><dd>{(s.usage?.generated ?? 0).toLocaleString('en-US')}</dd></div>
        <div><dt>First used</dt><dd>{s.usage?.first ? fmtDay(s.usage.first) : '—'}</dd></div>
        <div><dt>Last used</dt><dd>{s.usage?.last ? fmtDay(s.usage.last) : '—'}</dd></div>
      </dl>
      <TextAreaField label="Reason for deletion" required rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} error={tried && !reason.trim() ? VALIDATION.deleteReason : undefined} />
    </Modal>
  );
}

/* ---------- Test this definition (MSG-32): which definition and which receivers a sample trade would use ----------
   A wide slide-out: the result on the left (outcome, winning set-up and precedence row, who receives it, the steps,
   and the message that would be created), the sample trade on the right with Run Test. Nothing is sent. */
const OUTCOME = {
  create: ['green', 'Message created'],
  'do-not-send': ['amber', 'Nothing created · Do Not Send'],
  filtered: ['amber', 'Nothing created · SD Filter not met'],
  none: ['slate', 'Nothing created · no definition'],
};
function TestDefinitionModal({ start, onClose }) {
  const [t, setT] = useState({ product: start?.product?.startsWith('group:') || start?.product === 'ALL' || !start ? 'fx-swap' : start.product, org: 'MERISTEM-LAGOS-TREASURY', receiver: start?.receiver && start.receiver !== 'ALL' ? start.receiver : 'Zenith Bank Plc', role: start?.role ?? 'CounterParty', event: start?.event ?? 'CONFIRMED_TRADE', kind: start?.kind ?? 'CONFIRM', meetsFilter: true });
  const [run, setRun] = useState(null); // the sample trade the last Run Test used, and its result
  const set = (p) => setT((x) => ({ ...x, ...p }));
  const runTest = () => setRun({ input: t, res: resolveDefinition(t) });
  const res = run?.res;
  const w = res?.winner;
  const [tone, label] = res ? OUTCOME[res.outcome] : [];
  const receivers = w ? (w.receiver === 'ALL' ? `Every ${w.role} on the trade · here ${run.input.receiver}` : w.receiver) : '—';
  return (
    <Drawer open onClose={onClose} className="ms-test-drawer" title="Test this definition" footer={<Button variant="neutral" block={false} onClick={onClose}>Close</Button>}>
      <div className="ms-test">
        <section className="ms-test__result" aria-live="polite">
          {!res ? (
            <EmptyState icon={FlaskConical} title="No test run yet" description="Choose a sample trade, then Run Test." />
          ) : (
            <>
              <header className="ms-test__head">
                <StatusPill tone={tone} label={label} />
                {w && (
                  <Link className="ms-test__winner" to={setupPath(w.id)} onClick={onClose}>
                    Set-up {w.id}
                  </Link>
                )}
              </header>
              <dl className="ms-test__facts">
                <div><dt>Winning definition</dt><dd>{w ? setupTitle(w) : 'None'}</dd></div>
                <div><dt>Precedence row</dt><dd>{res.row ? `Row ${res.row} of 8` : '—'}</dd></div>
                <div><dt>Sent to</dt><dd>{res.outcome === 'create' ? receivers : 'No one'}</dd></div>
                <div><dt>How</dt><dd>{w && res.outcome === 'create' ? `${w.format} · ${w.gateway} · ${w.templateId} v${w.templateVersion}` : '—'}</dd></div>
              </dl>
              <ol className="ms-test__steps">
                {res.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
              {res.candidates.length > 1 && <p className="ms-test__also">Also matched, lower in the table: {res.candidates.slice(1).map((c) => `${c.s.id} (row ${c.row})`).join(', ')}</p>}
              {w && res.outcome === 'create' && (
                <div className="ms-test__msg">
                  <h4>The message that would be created</h4>
                  <PreviewContent v={w} />
                </div>
              )}
            </>
          )}
        </section>
        <aside className="ms-test__form">
          <h4>Sample trade</h4>
          <SelectField label="Product" options={opts(PRODUCT_TYPES.filter((p) => p.level === 'product'))} value={t.product} onChange={(e) => set({ product: e.target.value })} />
          <SelectField label="Processing Org (book owner)" options={opts(PROCESSING_ORGS.filter((o) => o.value !== 'ALL'))} value={t.org} onChange={(e) => set({ org: e.target.value })} />
          <SelectField label="Receiver" options={RECEIVERS.filter((r) => r !== 'ALL')} value={t.receiver} onChange={(e) => set({ receiver: e.target.value })} />
          <SelectField label="Receiver Role" options={RECEIVER_ROLES} value={t.role} onChange={(e) => set({ role: e.target.value })} />
          <SelectField label="Event Type" options={eventOptions} value={t.event} onChange={(e) => set({ event: e.target.value })} />
          <SelectField label="Message Type" options={MESSAGE_KIND_CODES} value={t.kind} onChange={(e) => set({ kind: e.target.value })} />
          <Checkbox label="The trade meets the SD Filter" checked={t.meetsFilter} onChange={(e) => set({ meetsFilter: e.target.checked })} />
          <Button block onClick={runTest}>
            <Play size={15} />
            Run Test
          </Button>
        </aside>
      </div>
    </Drawer>
  );
}

/* ---------- §6.7: would a change to the trade create a new message? ---------- */
const EXTRA_FIELDS = ['Counterparty Reference', 'Trader', 'Book'];
function AuditFilterCheck({ s }) {
  const f = AUDIT_FILTERS.find((x) => x.value === s.auditFilter);
  const fields = [...(f?.fields ?? []), ...EXTRA_FIELDS];
  const [changed, setChanged] = useState(() => [f?.fields[f.fields.length - 1]].filter(Boolean));
  if (!f) return null;
  const toggleField = (x) => setChanged((c) => (c.includes(x) ? c.filter((y) => y !== x) : [...c, x]));
  return (
    <DetailSection title="Audit Filter check">
      <div className="ms-afc">
        <div className="ms-afc__fields">
          <small>Fields changed in one update of the trade</small>
          <div className="ms-afc__chips">
            {fields.map((x) => (
              <button key={x} type="button" className={`ms-chip${changed.includes(x) ? ' is-on' : ''}${f.fields.includes(x) ? ' is-listed' : ''}`} onClick={() => toggleField(x)}>
                {x}
              </button>
            ))}
          </div>
        </div>
        <table className="ms-afc__table">
          <thead>
            <tr>
              <th>Mode</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {AUDIT_MODES.map((m) => {
              const yes = changed.length > 0 && regenerates(m.value, f.fields, changed);
              return (
                <tr key={m.value} className={m.value === s.auditMode ? 'is-current' : undefined}>
                  <td>
                    {m.value}. {m.label}
                    {m.value === s.auditMode && <span className="ms-flag ms-flag--purple">This set-up</span>}
                  </td>
                  <td>{changed.length === 0 ? '—' : yes ? <StatusPill tone="green" label="New message (SUPPLEMENT)" /> : <StatusPill tone="slate" label="No message" />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </DetailSection>
  );
}

function AuditTrail({ kind, id }) {
  const rows = useAuditTrail(kind, id);
  return (
    <Panel title="Audit Trail" count={rows.length} className="ms-audit">
      {rows.length ? (
        <table className="ms-audit__table">
          <thead>
            <tr>
              <th>Date / time (UTC)</th>
              <th>User</th>
              <th>Action</th>
              <th>Field</th>
              <th>Old value</th>
              <th>New value</th>
              <th>Request</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e, i) => (
              <tr key={i}>
                <td className="ms-mono">{e.at.slice(0, 16).replace('T', ' ')}</td>
                <td>{e.user}</td>
                <td>
                  <span className={`ms-act ms-act--${e.action.toLowerCase()}`}>{e.action}</span>
                </td>
                <td>{e.field}</td>
                <td>{e.from}</td>
                <td>{e.to}</td>
                <td className="ms-mono">{e.request}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <EmptyState icon={Clock3} title="No changes recorded yet" />
      )}
    </Panel>
  );
}

/* ---------- 3. a definition's page (Screen 1, EDIT mode): definitions on the left, the definition on the right ---------- */
export function MessageSetupPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const setups = useSetups();
  const requests = useChangeRequests();
  const s = setups.find((x) => String(x.id) === String(id));
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState(null); // 'copy' | 'delete' | 'preview' | 'test' | 'toggle'
  const mini = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...setups].sort((a, b) => a.id - b.id).filter((x) => !t || `${x.id} ${x.kind} ${productLabel(x.product)} ${x.event}`.toLowerCase().includes(t));
  }, [setups, q]);
  useEffect(() => setEditing(false), [id]);

  if (!s) {
    return (
      <div className="msg-page ms-page">
        <PageHeader backTo={BASE} title="Message Set-up" />
        <Panel>
          <EmptyState icon={SearchX} title="Set-up not found" description="It may have been deleted. Go back to Message Set-up to pick another." />
        </Panel>
      </div>
    );
  }

  const mine = requests.filter((r) => r.kind === 'setup' && String(r.targetId) === String(s.id));
  const pending = mine.find((r) => r.status === 'PENDING');
  const returned = !pending ? mine.find((r) => r.status === 'RETURNED' && r.maker === PEOPLE.me) : null;
  const locked = Boolean(pending);
  const lockReason = locked ? `Locked: Request ${pending.id} is waiting for a Checker.` : undefined;
  const km = messageKind(s.kind);
  const t = findTemplate(s.templateId);

  const items = [
    { label: 'Edit', icon: FilePen, disabled: locked, disabledReason: lockReason, onClick: () => setEditing(true) },
    { label: 'Copy', icon: Copy, onClick: () => setDialog('copy') },
    { label: s.inactive ? 'Activate' : 'Deactivate', icon: Power, disabled: locked, disabledReason: lockReason, onClick: () => setDialog('toggle') },
    { label: 'Preview', icon: Eye, onClick: () => setDialog('preview') },
    { label: 'Test this Definition', icon: FlaskConical, onClick: () => setDialog('test') },
    { label: 'Delete', icon: Trash2, danger: true, disabled: locked, disabledReason: lockReason, onClick: () => setDialog('delete') },
  ];

  return (
    <div className="msg-page ms-page">
      <PageHeader
        backTo={BASE}
        title="Message Set-up"
        actions={
          <div className="country-actions">
            <Menu label={`Actions for Set-up ${s.id}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={items} />
          </div>
        }
      />
      <div className="country-split">
        <aside className="country-mini" aria-label="Message set-ups">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search Set-up Id, type or event…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {mini.map((x) => {
              const current = String(x.id) === String(s.id);
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}${x.inactive && !x.pendingNew ? ' ms-mini--inactive' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(setupPath(x.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">
                        {x.id} · {x.kind}
                      </span>
                    </span>
                    <span className="picker__subtitle">
                      {productLabel(x.product)} · {x.event}
                    </span>
                  </button>
                </li>
              );
            })}
            {mini.length === 0 && <li className="country-mini__none">No set-ups match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={s.id}>
          <RecordHero
            visual={<Settings2 size={24} strokeWidth={1.7} />}
            tag={`Set-up ${s.id}`}
            title={`${s.kind} · ${productLabel(s.product)}`}
            subtitle={`${s.event} · to ${s.receiver === 'ALL' ? 'every' : s.receiver} ${s.role} · ${s.address} / ${s.gateway} / ${s.format}`}
            badge={
              <span className="ms-hero-badge">
                <SetupStatus status={s.status} />
                {s.doNotSend && <span className="ms-flag">Do Not Send</span>}
              </span>
            }
          />
          <FactCards
            facts={[
              { label: 'Event Type', value: s.event, icon: Clock3, tone: 'purple' },
              { label: 'Gateway · Format', value: `${s.gateway} · ${s.format}`, icon: Send, tone: 'blue' },
              { label: 'Template', value: templateText(s), icon: FilePen, tone: 'amber' },
              { label: 'Messages generated', value: (s.usage?.generated ?? 0).toLocaleString('en-US'), icon: CheckCircle2, tone: 'green' },
            ]}
          />

          {pending && (
            <Callout
              tone="info"
              icon={Lock}
              title={`${pending.type} request ${pending.id} is waiting for a Checker`}
              actions={
                <Button variant="neutral" block={false} className="btn--sm" onClick={() => navigate(requestPath(pending.id))}>
                  Open Request
                </Button>
              }
            >
              Made by {pending.maker} · {fmtStamp(pending.at)}. This set-up is locked until the request is decided.
            </Callout>
          )}
          {returned && (
            <Callout
              tone="warning"
              icon={Undo2}
              title={`Request ${returned.id} returned by ${returned.decidedBy} · ${fmtStamp(returned.decidedAt)}`}
              actions={
                <Button
                  block={false}
                  className="btn--sm"
                  onClick={() => {
                    if (returned.type === 'Update' || returned.type === 'New' || returned.type === 'Copy') setEditing(returned.id);
                    else {
                      const r = resubmitRequest(returned.id, {});
                      if (r?.error) toast(r.error, { tone: 'warning' });
                      else toast(`Request ${returned.id} sent again.`, { title: 'Resubmitted' });
                    }
                  }}
                >
                  <RotateCcw size={15} />
                  {returned.type === 'Update' || returned.type === 'New' || returned.type === 'Copy' ? 'Fix and Resubmit' : 'Resubmit'}
                </Button>
              }
            >
              {returned.comment}
            </Callout>
          )}

          {editing ? (
            <InlineEdit s={s} resubmit={typeof editing === 'string' ? findRequest(editing) : null} onDone={() => setEditing(false)} />
          ) : (
            <>
              <DetailSection
                title="What triggers the message"
                fields={[
                  ['Product Type', productLabel(s.product)],
                  ['Event Type', s.event],
                  ['Message Type', s.kind],
                  ['Message family', km?.family ?? '—'],
                ]}
              />
              <DetailSection
                title="From (sender)"
                fields={[
                  ['Processing Org', orgLabel(s.org)],
                  ['Proc. Org Contact Type', s.orgContact],
                  ['Inherit parent org contact', s.inheritOrgContact ? 'Yes' : 'No'],
                  ['Use universal sender BIC', s.universalBic ? `Yes · ${UNIVERSAL_SENDER_BIC}` : 'No'],
                ]}
              />
              <DetailSection
                title="To (receiver)"
                fields={[
                  ['Receiver', s.receiver],
                  ['Receiver Role', s.role],
                  ['Rec. Contact Type', s.recContact],
                  ['Inherit parent contact', s.inheritRecContact ? 'Yes' : 'No'],
                ]}
              />
              <DetailSection
                title="How it is sent"
                actions={
                  <Button variant="neutral" block={false} className="btn--sm" onClick={() => setDialog('preview')}>
                    <Eye size={15} />
                    Preview
                  </Button>
                }
                fields={[
                  ['Language', LANGUAGES.find((l) => l.value === s.language)?.label ?? s.language],
                  ['Address Type', s.address],
                  ['Gateway', s.gateway],
                  ['Format Type', s.format],
                  ['Template', t && t.version > s.templateVersion ? `${templateText(s)} (v${t.version} available)` : templateText(s), { span: 2 }],
                ]}
              />
              <DetailSection
                title="Rules & filters"
                fields={[
                  ['SD Filter', s.sdFilter || 'None'],
                  ['Generation Mode', s.genMode || '—'],
                  ['Audit Filter', s.auditFilter || 'None'],
                  ['Audit Filter Mode', displayValue(s, 'auditMode')],
                  ['Matching', s.matching ? 'Yes' : 'No'],
                  ['Do Not Send Message', s.doNotSend ? 'Yes' : 'No'],
                  ['Inactive', s.inactive ? 'Yes' : 'No'],
                  ['Set-up Id', String(s.id)],
                ]}
              />
              {s.lastApproved && (
                <p className="ms-approved">
                  <ShieldCheck size={15} strokeWidth={1.8} />
                  Last change approved by <b>{s.lastApproved.by}</b> on {fmtStamp(s.lastApproved.at)} (Request {s.lastApproved.request}).
                </p>
              )}
              {s.auditFilter && <AuditFilterCheck s={s} />}
            </>
          )}

          <AuditTrail kind="setup" id={s.id} />
        </div>
      </div>

      {dialog === 'copy' && <CopyModal s={s} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && <DeleteModal s={s} onClose={() => setDialog(null)} />}
      {dialog === 'preview' && <PreviewModal v={s} onClose={() => setDialog(null)} />}
      {dialog === 'test' && <TestDefinitionModal start={s} onClose={() => setDialog(null)} />}
      <ReasonModal
        open={dialog === 'toggle'}
        title={s.inactive ? `Activate Set-up ${s.id}` : `Deactivate Set-up ${s.id}`}
        changes={[{ field: 'Inactive', from: s.inactive ? 'Yes' : 'No', to: s.inactive ? 'No' : 'Yes' }]}
        onClose={() => setDialog(null)}
        onSubmit={(reason) => {
          if (!s.inactive) {
            const r = submitRequest({ kind: 'setup', type: 'Deactivate', targetId: s.id, targetLabel: setupTitle(s), reason, changes: [{ field: 'Inactive', from: 'No', to: 'Yes' }], payload: { inactive: true } });
            if (r?.error) return toast(r.error, { tone: 'warning' });
            toast(`Deactivate request ${r.id} waits for a Checker.`, { title: 'Sent for Approval' });
          } else {
            const dup = duplicateOf({ ...s, inactive: false }, s.id);
            if (dup) return toast(VALIDATION.duplicateKey(dup.id), { tone: 'warning' });
            const r = submitRequest({ kind: 'setup', type: 'Update', targetId: s.id, targetLabel: setupTitle(s), reason, changes: [{ field: 'Inactive', from: 'Yes', to: 'No' }], payload: { inactive: false } });
            if (r?.error) return toast(r.error, { tone: 'warning' });
            toast(`Activate request ${r.id} waits for a Checker.`, { title: 'Sent for Approval' });
          }
          setDialog(null);
          return undefined;
        }}
      />
    </div>
  );
}

// Edit swaps the details for the form, in place (UPDATE: a change request with field-by-field changes)
function InlineEdit({ s, resubmit, onDone }) {
  const toast = useToast();
  const start = resubmit?.payload && resubmit.type === 'Update' ? { ...pick(s), ...resubmit.payload } : pick(s);
  const f = useSetupForm(start, s.id);
  const [asking, setAsking] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const changes = diff(s, f.v);
  const dirty = changes.length > 0;
  const trySave = () => {
    f.setTried(true);
    if (!f.list.length && (dirty || resubmit)) setAsking(true);
  };
  const { dialog } = useUnsavedChanges(dirty, { onSave: trySave, description: VALIDATION.unsaved });
  const submit = (reason) => {
    const payload = Object.fromEntries(Object.entries(f.v).filter(([k, val]) => s[k] !== val));
    const r = resubmit ? resubmitRequest(resubmit.id, { reason, changes, payload }) : submitRequest({ kind: 'setup', type: 'Update', targetId: s.id, targetLabel: setupTitle(s), reason, changes, payload });
    if (r?.error) return toast(r.error, { tone: 'warning' });
    toast(`Request ${r.id} waits for a Checker. Set-up ${s.id} is locked until then.`, { title: resubmit ? 'Resubmitted' : 'Sent for Approval' });
    setAsking(false);
    onDone();
    return undefined;
  };
  return (
    <div className="ms-inline">
      {f.tried && <ErrorList list={f.list} />}
      <FormLayout
        wide
        onSubmit={(e) => {
          e.preventDefault();
          trySave();
        }}
        note={dirty ? `${changes.length} field${changes.length === 1 ? '' : 's'} changed` : ''}
        actions={
          <>
            <Button variant="neutral" block={false} type="button" onClick={onDone}>
              Cancel
            </Button>
            <Button block={false} type="submit" disabled={!dirty && !resubmit}>
              <Send size={15} />
              {resubmit ? 'Resubmit' : 'Update'}
            </Button>
          </>
        }
      >
        {setupSections({ v: f.v, set: f.set, errors: f.errors, show: f.show, templates: f.templates, onPreview: () => setPreviewing(true), savedVersion: s.templateVersion })}
      </FormLayout>
      <ReasonModal open={asking} title={resubmit ? `Resubmit request ${resubmit.id}` : `Update Set-up ${s.id}`} verb={resubmit ? 'Resubmit' : 'Submit for approval'} changes={changes} initial={resubmit?.reason ?? ''} onClose={() => setAsking(false)} onSubmit={submit} />
      {previewing && <PreviewModal v={f.v} onClose={() => setPreviewing(false)} />}
      {dialog}
    </div>
  );
}

/* ---------- 4. Screen 5: Change Approvals (the Checker's review, opened from Home › My Work) ---------- */
export function SetupRequestPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const requests = useChangeRequests();
  const r = requests.find((x) => x.id === id);
  const [comment, setComment] = useState('');
  const [tried, setTried] = useState(null);
  useEffect(() => {
    setComment('');
    setTried(null);
  }, [id]);
  // a Checker sees requests made by others (and this one), oldest first
  const waiting = useMemo(() => requests.filter((x) => x.status === 'PENDING' && (x.maker !== PEOPLE.me || x.id === id)).sort((a, b) => (a.at < b.at ? -1 : 1)), [requests, id]);

  if (!r) {
    return (
      <div className="msg-page ms-page">
        <PageHeader backTo="/home" title="Change Approvals" />
        <Panel>
          <EmptyState icon={SearchX} title="Request not found" description="Go back to My Work to pick another." />
        </Panel>
      </div>
    );
  }
  const own = r.maker === PEOPLE.me;
  const open = r.status === 'PENDING';
  const target = r.kind === 'setup' ? findSetup(r.targetId) : null;
  const act = (fn, verb) => {
    const needs = verb !== 'Approved';
    if (needs && !comment.trim()) return setTried(verb);
    const res = fn(r.id, comment);
    if (res?.error) return toast(res.error, { tone: 'warning' });
    toast(`Request ${r.id} ${verb.toLowerCase()}.`, { title: verb === 'Approved' ? 'Change Applied' : verb });
    return undefined;
  };
  const h = ageHours(r);

  return (
    <div className="msg-page ms-page">
      <PageHeader backTo="/home" title="Change Approvals" />
      <div className="country-split">
        <aside className="country-mini" aria-label="Pending approvals">
          <div className="ms-mini-head">
            Pending approvals <span className="panel__count">{waiting.length}</span>
          </div>
          <ul className="country-mini__list">
            {waiting.map((x) => {
              const current = x.id === r.id;
              const age = ageHours(x);
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(requestPath(x.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">
                        {x.id} · {x.type}
                      </span>
                      <span className={`ms-age${age > 48 ? ' is-escalated' : age > 24 ? ' is-old' : ''}`}>{ageText(x)}</span>
                    </span>
                    <span className="picker__subtitle">
                      {targetIdLabel(x.kind)} {x.targetId} · {x.maker}
                    </span>
                  </button>
                </li>
              );
            })}
            {waiting.length === 0 && <li className="country-mini__none">Nothing is waiting.</li>}
          </ul>
        </aside>

        <div className="country-main" key={r.id}>
          <RecordHero
            visual={<ShieldCheck size={24} strokeWidth={1.7} />}
            tag={`Request ${r.id}`}
            title={`${r.type} · ${kindLabel(r.kind)} ${r.targetId}`}
            subtitle={r.targetLabel}
            badge={<StatusPill tone={REQ_TONE[r.status]} label={r.status} />}
          />
          {open && h > 24 && (
            <Callout tone={h > 48 ? 'danger' : 'warning'} icon={AlertTriangle} title={h > 48 ? `Waiting ${ageText(r)} · escalated to the Head of Operations` : `Waiting ${ageText(r)}`}>
              {h > 48 ? 'Requests older than 48 hours are escalated to the Head of Operations.' : 'Requests older than 24 hours turn amber.'}
            </Callout>
          )}
          <DetailSection
            title="Change details"
            fields={[
              ['Request', r.id],
              ['Type', r.type],
              [targetIdLabel(r.kind), <Link key="t" className="code-link" to={targetPathOf(r.kind, r.targetId)}>{r.targetId}</Link>],
              ['Status', <StatusPill key="s" tone={REQ_TONE[r.status]} label={r.status} />],
              ['Maker', r.maker],
              ['Submitted', fmtStamp(r.at)],
              ['Reason', r.reason, { span: 2 }],
              ...(r.decidedBy ? [['Decided by', `${r.decidedBy} · ${fmtStamp(r.decidedAt)}`], ['Checker comment', r.comment || '—', { span: 2 }]] : []),
            ]}
          />
          <Panel title="What will change" count={r.changes.length} className="ms-will">
            <ChangeTable changes={r.changes} />
            {target && r.type === 'New' && <p className="ms-note-line">Nothing changes in production until the request is approved.</p>}
          </Panel>
          {open && (
            <Panel title="Checker decision" className="ms-decide">
              <div className="ms-decide__body">
              <TextAreaField label="Checker comment" rows={3} maxLength={500} value={comment} onChange={(e) => (setComment(e.target.value), setTried(null))} error={tried && !comment.trim() ? VALIDATION.commentNeeded : undefined} />
              {own && (
                <p className="ms-error">
                  <XCircle size={15} strokeWidth={2} />
                  {VALIDATION.ownApproval}
                </p>
              )}
              <div className="ms-decide__actions">
                <Button variant="neutral" block={false} className="btn--sm" disabled={own} onClick={() => act(returnRequest, 'Returned')}>
                  <Undo2 size={15} />
                  Return to Maker
                </Button>
                <Button variant="outline" block={false} className="btn--sm ms-btn-danger" disabled={own} onClick={() => act(rejectRequest, 'Rejected')}>
                  <Ban size={15} />
                  Reject
                </Button>
                <Button block={false} className="btn--sm" disabled={own} title={own ? VALIDATION.ownApproval : undefined} onClick={() => act(approveRequest, 'Approved')}>
                  <CheckCircle2 size={15} />
                  Approve
                </Button>
              </div>
              </div>
            </Panel>
          )}
          <AuditTrail kind={r.kind} id={r.targetId} />
        </div>
      </div>
    </div>
  );
}

// re-exported so the Sender Set-up screens can reuse the review building blocks if they want
export { ChangeTable, AuditTrail, ReasonModal };
