import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, Eye, GitCompareArrows, HandHelping, LayoutTemplate, Lock, MoreHorizontal, MoreVertical, Pencil, Plus, SearchX, Send, Truck, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Modal from '../components/Modal.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { CH_PASTEL, ChannelChip, MessagePreview, PlaceholderText } from '../components/NotifyShared.jsx';
import { FormFoot, StateTag, Tiles, useResult } from '../components/NotifyFlowBits.jsx';
import RichTextEditor, { fieldChipsHtml } from '../components/RichTextEditor.jsx';
import { esc, fillHtml, htmlToText, isBlank, sanitizeHtml } from '../data/notifications/richtext.js';
import { ALL } from '../components/FilterSelect.jsx';
import { CHANNELS, PRINT_DELIVERY, TEMPLATE_CHANNELS, channelLabel, dataModel } from '../data/notifications/config.js';
import { addDays, placeholdersIn, sampleData, smsSegments } from '../data/notifications/engine.js';
import { METHOD_CHANGE, notifyActions, notifyPath, templateChanges, triggerForProduct, useNotify } from '../data/notifications/store.js';
import { RECIPIENTS, TYPE_PRIORITIES, findAdvice, productName } from '../data/notifications/types.js';
import { CURRENT_USER } from '../data/mockData.js';
import { formatDate, formatDateTime } from '../utils/format.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './NotifyTemplates.css';

/*
 * Notifications › Templates (NOTIFICATIONS.md §12): the wording of a type, one per delivery method, edited together.
 * The tick on a method is its Active switch: untick to stop it, its wording is kept. One submit carries every method
 * changed (Added, Changed, Turned off, Turned on) to Home › My Work. A live preview sits beside the form.
 */

const isOn = (t, ch) => Boolean(t.variants?.[ch]) && t.on?.[ch] !== false;
const methodsOf = (t) => TEMPLATE_CHANNELS.filter((ch) => t.variants?.[ch] || t.pending?.on?.[ch]);
const statusOf = (t) => (t.pending ? 'Waiting for approval' : TEMPLATE_CHANNELS.some((ch) => isOn(t, ch)) ? 'Active' : 'Inactive');
const typeOf = (s, t) => s.types.find((x) => x.code === t.code);

// chips: normal = active, struck through = off, amber = waiting
function MethodChips({ t }) {
  return (
    <span className="ntf-chs">
      {methodsOf(t).map((ch) => (
        <span key={ch} className={t.pending?.changes?.some((c) => c.ch === ch) ? 'ntt-chip is-wait' : isOn(t, ch) ? 'ntt-chip' : 'ntt-chip is-off'}>
          <ChannelChip channel={ch} />
        </span>
      ))}
    </span>
  );
}
// the line a reader sees first; placeholders read as ${Field label}
const subjectOf = (t) => {
  const v = { ...t.variants, ...(t.isNew ? t.pending?.variants : null) };
  const raw = v.EMAIL?.subject || htmlToText(v.WHATSAPP?.body ?? '') || htmlToText(v.SMS?.body ?? '') || v.INAPP?.title || v.PRINT?.subject || '';
  const fields = dataModel(t.trigger).fields ?? [];
  return raw.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => `\${${fields.find((f) => f.key === k)?.label ?? k}}`);
};

/* ---------- list: one row per type ---------- */
export function NotifyTemplatesPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [product, setProduct] = useState(ALL);
  const [delivery, setDelivery] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const list = useMemo(() => s.templates.map((t) => ({ ...t, product: typeOf(s, t)?.product ?? '—' })), [s.templates, s.types]);
  const products = useMemo(() => [...new Set(list.map((t) => t.product))].sort().map((value) => ({ value, label: productName(value) })), [list]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((t) => (product === ALL || t.product === product) && (delivery === ALL || methodsOf(t).includes(delivery)) && (status === ALL || statusOf(t) === status) && (!q || [t.code, t.name, subjectOf(t), ...methodsOf(t).map(channelLabel)].some((v) => String(v ?? '').toLowerCase().includes(q))));
  }, [list, query, product, delivery, status]);
  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_t, i) => <span className="muted num">{i + 1}</span> },
    {
      key: 'code',
      header: 'Notification Type',
      sortable: true,
      render: (t) => (
        <span className="ntt-two">
          <b>{t.code}</b>
          <small>{t.name}</small>
        </span>
      ),
    },
    { key: 'product', header: 'Product', sortable: true, sortValue: (t) => productName(t.product), render: (t) => productName(t.product) },
    { key: 'channels', header: 'Delivery Methods', render: (t) => <MethodChips t={t} /> },
    { key: 'subject', header: 'Subject or Message', render: (t) => <span className="ntt-subject" title={subjectOf(t)}>{subjectOf(t) || '—'}</span> },
    { key: 'effective', header: 'Effective Date', sortable: true, sortValue: (t) => t.effective ?? '', render: (t) => formatDate(t.effective ?? t.pending?.effective) },
    { key: 'state', header: 'Status', sortable: true, sortValue: statusOf, render: (t) => <StateTag state={statusOf(t)} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (t) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${t.name}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View', icon: Eye, onClick: () => navigate(notifyPath.template(t.key)) },
              { label: 'Edit', icon: Pencil, disabled: Boolean(t.pending), disabledReason: 'Waiting for approval', onClick: () => navigate(`${notifyPath.template(t.key)}?edit=1`) },
            ]}
          />
        </span>
      ),
    },
  ];
  return (
    <div className="ntt-page">
      <PageHeader
        title="Templates"
        actions={
          <Button block={false} onClick={() => navigate(notifyPath.newTemplate)}>
            <Plus size={16} />
            New Template
          </Button>
        }
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by notification type, method or subject"
          filters={[
            { key: 'product', label: 'Product', value: product, options: products, onChange: setProduct },
            { key: 'delivery', label: 'Delivery', value: delivery, options: TEMPLATE_CHANNELS.map((k) => ({ value: k, label: channelLabel(k) })), onChange: setDelivery },
            { key: 'status', label: 'Status', value: status, options: ['Active', 'Inactive', 'Waiting for approval'], onChange: setStatus },
          ]}
        />
        <DataTable pageSize={10} rowKey="key" rows={rows} columns={columns} onRowClick={(t) => navigate(notifyPath.template(t.key))} empty={<EmptyState icon={SearchX} title="No templates match" />} />
      </Panel>
    </div>
  );
}

/* ---------- the form: type, methods, a wording card per ticked method, control information ---------- */
const ref0 = (fields) => fields.find((x) => !x.sensitive && !['contact.firstName', 'counterparty.name', 'dealer.name'].includes(x.key))?.key ?? fields[0]?.key ?? 'deal.reference';
// what a method starts with, written from the product's fields
function starter(ch, name, fields) {
  const has = (k) => fields.some((x) => x.key === k);
  const ref = ref0(fields);
  const n = esc(name || 'Notification');
  const rows = fields
    .filter((x) => !x.sensitive && !['contact.firstName', 'counterparty.name', 'dealer.name'].includes(x.key))
    .slice(0, 4)
    .map((x) => `<tr><th>${esc(x.label)}</th><td>{{${x.key}}}</td></tr>`)
    .join('');
  const body = `<h2>${n}</h2>${has('contact.firstName') ? '<p>Dear {{contact.firstName}},</p>' : '<p>Hello,</p>'}<p>Please find the details below.</p>${rows ? `<table><tbody>${rows}</tbody></table>` : ''}<p>Regards,<br>Treasury Operations<br>Meristem Securities Limited</p>`;
  const subject = `${name || 'Notification'} — {{${ref}}}`;
  return {
    EMAIL: { subject, body },
    SMS: { body: `<p>Meristem: ${n} for {{${ref}}}. Full details by email.</p>` },
    WHATSAPP: { body: `<p>${has('contact.firstName') ? 'Hello {{contact.firstName}}, ' : ''}${n} for {{${ref}}}.</p><p>Reply to this message if anything is wrong.</p>`, buttons: [] },
    INAPP: { title: subject, body: '<p>Open the record to see the details.</p>', action: 'View' },
    PRINT: { delivery: 'DISPATCH', subject, body },
  }[ch];
}
// the form for a type: its saved wording, with a starter ready for every method it does not have
function formFor(s, code) {
  const type = s.types.find((x) => x.code === code);
  const t = s.templates.find((x) => x.code === code);
  const trigger = t?.trigger ?? triggerForProduct(type?.product);
  const fields = dataModel(trigger).fields;
  const name = type?.description ?? t?.name ?? '';
  return { code, name, trigger, category: t?.category ?? 'TRANSACTIONAL', effective: t?.effective ?? addDays(s.today, 1), channels: t ? TEMPLATE_CHANNELS.filter((c) => isOn(t, c)) : [], variants: Object.fromEntries(TEMPLATE_CHANNELS.map((c) => [c, structuredClone(t?.variants?.[c] ?? starter(c, name, fields))])) };
}
const asChange = (f, t) => ({ code: f.code, name: f.name, trigger: f.trigger, category: f.category, effective: f.effective, variants: Object.fromEntries(TEMPLATE_CHANNELS.filter((c) => t?.variants?.[c] || f.channels.includes(c)).map((c) => [c, f.variants[c]])), on: Object.fromEntries(TEMPLATE_CHANNELS.map((c) => [c, f.channels.includes(c)])) });
function validate(f, t) {
  const e = {};
  if (!f.code) e.code = 'Choose the notification type.';
  if (!f.channels.length && !t) e.channels = 'Tick at least one delivery method.';
  if (!f.effective) e.effective = 'Enter the effective date.';
  const keys = dataModel(f.trigger).fields.map((x) => x.key);
  f.channels.forEach((ch) => {
    const v = f.variants[ch] ?? {};
    if (['EMAIL', 'PRINT'].includes(ch) && !String(v.subject ?? '').trim()) e[`${ch}.subject`] = 'Enter the subject.';
    if (ch === 'INAPP' && !String(v.title ?? '').trim()) e['INAPP.title'] = 'Enter the alert title.';
    if (isBlank(v.body)) e[`${ch}.body`] = 'Write the message.';
    else if (ch === 'INAPP' && htmlToText(v.body).length > 250) e['INAPP.body'] = 'Keep the alert to 250 characters.';
    if (placeholdersIn(`${v.subject ?? ''} ${v.title ?? ''} ${v.body ?? ''}`).some((k) => !keys.includes(k))) e[`${ch}.body`] = 'Some fields are not on this product. Use Insert field to pick one.';
  });
  return e;
}
function MethodTitle({ ch }) {
  const c = CHANNELS[ch];
  const Icon = c.icon;
  return (
    <span className="ntt-mtitle">
      <span className={`ntt-mtitle__ico pastel-${CH_PASTEL[ch]}`}>
        <Icon size={16} strokeWidth={1.9} />
      </span>
      {c.label}
    </span>
  );
}
function SmsCount({ html, trigger }) {
  const seg = smsSegments(htmlToText(fillHtml(html, sampleData(trigger)).replace(/<mark[^>]*>|<\/mark>/g, '')));
  return (
    <>
      <span>{seg.chars} characters</span>
      <span className={seg.segments > 2 ? 'ntt-warn' : undefined}>{`${seg.segments} SMS`}</span>
    </>
  );
}
function TypeFacts({ s, code }) {
  const type = s.types.find((x) => x.code === code);
  if (!type) return null;
  return (
    <dl className="ntt-typefacts ntt-grid__full">
      {[
        ['Product', productName(type.product)],
        ['Recipient', RECIPIENTS[type.recipient]],
        ['Priority', TYPE_PRIORITIES[type.priority]],
        ['Advices', type.advices.map((c) => findAdvice(c)?.code ?? c).join(', ') || 'None'],
      ].map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
function TemplateForm({ s, f, setF, t, errors, tried, editing = false, onFocusChannel }) {
  const fields = dataModel(f.trigger).fields;
  const err = (k) => (tried ? errors[k] : undefined);
  const setV = (ch, p) => setF((x) => ({ ...x, variants: { ...x.variants, [ch]: { ...x.variants[ch], ...p } } }));
  const changes = templateChanges(t, asChange(f, t)).map((c) => c.ch);
  const editor = (ch, k, props) => <RichTextEditor key={`${f.code}-${ch}-${k}`} id={`ntt-${ch}-${k}`} value={f.variants[ch]?.[k] ?? ''} onChange={(v) => setV(ch, { [k]: v })} fields={fields} error={err(`${ch}.${k}`)} onFocus={() => onFocusChannel?.(ch)} {...props} />;
  const section = (ch, children) => (
    <div key={ch} id={`ntt-sec-${ch}`} className="ntt-sec" onFocusCapture={() => onFocusChannel?.(ch)}>
      <DetailSection title={<MethodTitle ch={ch} />}>
        <div className="ntt-sec__body">{children}</div>
      </DetailSection>
    </div>
  );
  const typesList = s.types.filter((x) => !x.isNew && x.status === 'ACTIVE');
  return (
    <>
      <DetailSection title="Notification Details" actions={editing ? <StatusPill tone="purple" label="Editing" /> : undefined}>
        <div className="ntt-grid">
          <div className="ntt-grid__full">
            <SelectField label="Notification Type" required disabled={editing} options={typesList.map((x) => ({ value: x.code, label: `${x.code} · ${x.description}` }))} value={f.code} error={err('code')} onChange={(e) => setF((x) => { const next = formFor(s, e.target.value); return { ...next, channels: next.channels.length ? next.channels : x.channels }; })} />
          </div>
          <TypeFacts s={s} code={f.code} />
          <Tiles label="Delivery Methods" required options={TEMPLATE_CHANNELS.map((ch) => ({ value: ch, label: CHANNELS[ch].label, icon: CHANNELS[ch].icon, dot: changes.includes(ch) }))} value={f.channels} error={err('channels')} onChange={(channels) => { const added = channels.find((c) => !f.channels.includes(c)); setF((x) => ({ ...x, channels })); if (added) onFocusChannel?.(added); }} />
        </div>
      </DetailSection>
      {f.channels.includes('EMAIL') &&
        section(
          'EMAIL',
          <>
            {editor('EMAIL', 'subject', { label: 'Subject', required: true, singleLine: true })}
            {editor('EMAIL', 'body', { label: 'Message', required: true, minRows: 9 })}
          </>
        )}
      {f.channels.includes('SMS') && section('SMS', editor('SMS', 'body', { label: 'Message', required: true, tools: 'plain', minRows: 3, footer: <SmsCount html={f.variants.SMS?.body ?? ''} trigger={f.trigger} /> }))}
      {f.channels.includes('WHATSAPP') && section('WHATSAPP', editor('WHATSAPP', 'body', { label: 'Message', required: true, tools: 'plain', minRows: 4, footer: <span>Must be approved by Meta</span> }))}
      {f.channels.includes('INAPP') &&
        section(
          'INAPP',
          <>
            {editor('INAPP', 'title', { label: 'Alert Title', required: true, singleLine: true })}
            {editor('INAPP', 'body', { label: 'Message', required: true, tools: 'plain', minRows: 3, footer: <span>{`${htmlToText(f.variants.INAPP?.body ?? '').length}/250`}</span> })}
          </>
        )}
      {f.channels.includes('PRINT') &&
        section(
          'PRINT',
          <>
            <SegmentedControl
              label="Dispatch"
              size="sm"
              value={f.variants.PRINT?.delivery ?? 'DISPATCH'}
              onChange={(v) => setV('PRINT', { delivery: v })}
              options={[
                { value: 'DISPATCH', label: PRINT_DELIVERY.DISPATCH, icon: Truck },
                { value: 'HAND', label: PRINT_DELIVERY.HAND, icon: HandHelping },
              ]}
            />
            {editor('PRINT', 'subject', { label: 'Subject', required: true, singleLine: true })}
            {editor('PRINT', 'body', { label: 'Message', required: true, minRows: 9 })}
          </>
        )}
      <DetailSection title="Control Information">
        <div className="ntt-grid">
          <TextField label="Effective Date" type="date" required value={f.effective} error={err('effective')} onChange={(e) => setF((x) => ({ ...x, effective: e.target.value }))} />
        </div>
      </DetailSection>
    </>
  );
}

/* ---------- the live preview: a tab for every method, ticked or not ---------- */
function PreviewPanel({ s, template, on, active, setActive, onTest }) {
  const [device, setDevice] = useState('desktop');
  const advices = s.types.find((x) => x.code === template.code)?.advices ?? [];
  const attachments = advices.map((c) => `${findAdvice(c)?.name ?? c}.pdf`);
  const go = (ch) => {
    setActive(ch);
    document.getElementById(`ntt-sec-${ch}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return (
    <aside className="ntt-pv" aria-label="Preview">
      <div className="ntt-pv__head">
        <b>
          <Eye size={15} />
          Preview
        </b>
        {active === 'EMAIL' && <SegmentedControl label="Device" size="sm" value={device} onChange={setDevice} options={[{ value: 'desktop', label: 'Desktop' }, { value: 'mobile', label: 'Mobile' }]} />}
      </div>
      <div className="ntt-pv__tabs" role="tablist" aria-label="Delivery method">
        {TEMPLATE_CHANNELS.map((ch) => (
          <button key={ch} type="button" role="tab" aria-selected={ch === active} className={`ntt-pv__tab${ch === active ? ' is-on' : ''}`} onClick={() => go(ch)}>
            {CHANNELS[ch].label}
          </button>
        ))}
      </div>
      {!on.includes(active) && <p className="ntt-notyet">{`Not sent by ${CHANNELS[active].label} yet`}</p>}
      <div className="ntt-pv__stage">
        <MessagePreview template={template} channel={active} device={device} brand={s.brand} attachments={attachments} />
      </div>
      <div className="ntt-pv__foot">
        <Link to={notifyPath.brand}>Branding</Link>
        <Button block={false} type="button" variant="outline" className="btn--sm" disabled={!on.length} onClick={onTest}>
          <Send size={14} />
          Send a test
        </Button>
      </div>
    </aside>
  );
}

/* ---------- version compare (text of each method, line by line) ---------- */
const flatten = (variants = {}) =>
  TEMPLATE_CHANNELS.flatMap((ch) => {
    const v = variants[ch];
    if (!v) return [];
    const out = [`[${channelLabel(ch)}]`];
    if (v.delivery) out.push(`Delivery: ${PRINT_DELIVERY[v.delivery] ?? v.delivery}`);
    if (v.subject) out.push(`Subject: ${v.subject}`);
    if (v.title) out.push(`Title: ${v.title}`);
    if (v.body) htmlToText(v.body).split('\n').filter(Boolean).forEach((l) => out.push(l));
    return out;
  });

function CompareModal({ t, onClose }) {
  const before = flatten(t.previous?.variants);
  const after = flatten(t.variants);
  return (
    <Modal open size="lg" title={`Compare v${t.previous?.version} with v${t.version}`} icon={GitCompareArrows} onClose={onClose} actions={<Button block={false} variant="neutral" onClick={onClose}>Close</Button>}>
      <div className="ntf-compare">
        <div>
          <h4>v{t.previous?.version}</h4>
          {before.map((l, i) => (
            <p key={i} className={after.includes(l) ? '' : 'is-del'}>
              <PlaceholderText text={l} />
            </p>
          ))}
        </div>
        <div>
          <h4>v{t.version}</h4>
          {after.map((l, i) => (
            <p key={i} className={before.includes(l) ? '' : 'is-add'}>
              <PlaceholderText text={l} />
            </p>
          ))}
        </div>
      </div>
    </Modal>
  );
}

const ME_AT = { EMAIL: 'pamela.ogochukwu@meristem.com.ng', SMS: '+234 803 555 0142', WHATSAPP: '+234 803 555 0142', INAPP: 'Egora › My Notifications', PRINT: 'Print queue · Treasury Operations' };
const SEED_LIST = { EMAIL: ['Gmail', 'Outlook desktop', 'Outlook web', 'Apple Mail (iPhone)', 'Gmail app (Android)'], SMS: ['iPhone 15', 'Samsung Galaxy A54', 'Tecno Spark 20'], WHATSAPP: ['iPhone 15', 'Samsung Galaxy A54'], INAPP: [], PRINT: [] };
const TEST_RECORDS = [
  { value: 'MMP2026/0000087', label: 'MMP2026/0000087 · Zenith Bank Plc', data: { 'deal.reference': 'MMP2026/0000087', 'counterparty.name': 'Zenith Bank Plc', 'contact.firstName': 'Ngozi' } },
  { value: 'MMP2026/0000079', label: 'MMP2026/0000079 · Access Bank Plc', data: { 'deal.reference': 'MMP2026/0000079', 'counterparty.name': 'Access Bank Plc', 'contact.firstName': 'Tunde', 'deal.amount': 'NGN 250,000,000.00', 'deal.rate': '23.75% p.a.' } },
  { value: 'MMP2026/0000102', label: 'MMP2026/0000102 · Stanbic IBTC Bank', data: { 'deal.reference': 'MMP2026/0000102', 'counterparty.name': 'Stanbic IBTC Bank', 'contact.firstName': 'Ifeoma', 'deal.amount': 'NGN 1,200,000,000.00', 'deal.rate': '25.10% p.a.' } },
];

function TestSendModal({ t, variants, editing, brand, onClose, onSend }) {
  const all = TEMPLATE_CHANNELS.filter((c) => variants?.[c]);
  const [chs, setChs] = useState(all);
  const [me, setMe] = useState(true);
  const [seed, setSeed] = useState(true);
  const [extra, setExtra] = useState('treasury.ops@meristem.com.ng');
  const [record, setRecord] = useState('sample');
  const [version, setVersion] = useState(editing ? 'draft' : 'saved');
  const [language, setLanguage] = useState((t.languages ?? ['English'])[0]);
  const [marked, setMarked] = useState(true);
  const [pv, setPv] = useState(all[0]);
  const hasDeal = dataModel(t.trigger).fields.some((f) => f.key === 'deal.product');
  const records = [{ value: 'sample', label: 'Sample values' }, ...(hasDeal ? TEST_RECORDS : [])];
  const data = { ...sampleData(t.trigger), ...(TEST_RECORDS.find((r) => r.value === record)?.data ?? {}) };
  const sendVariants = version === 'draft' ? variants : t.variants;
  const extras = extra.split(',').map((x) => x.trim()).filter(Boolean);
  const reachable = (c, who) => (c === 'EMAIL' ? /@/.test(who) : c === 'SMS' || c === 'WHATSAPP' ? /^\+?\d[\d\s]{6,}$/.test(who) : false);
  const count = chs.reduce((n, c) => n + (me ? 1 : 0) + (seed ? SEED_LIST[c].length : 0) + extras.filter((x) => reachable(c, x)).length, 0);
  const shown = chs.includes(pv) ? pv : chs[0];
  const pvT = { ...t, variants: { ...sendVariants, ...(marked && sendVariants.EMAIL ? { EMAIL: { ...sendVariants.EMAIL, subject: `[TEST] ${sendVariants.EMAIL.subject ?? ''}` } } : {}) } };
  const toggle = (c, on) => setChs(on ? TEMPLATE_CHANNELS.filter((x) => x === c || chs.includes(x)) : chs.filter((x) => x !== c));
  const who = [me && CURRENT_USER.name, seed && 'the seed list', extras.length && `${extras.length} more`].filter(Boolean);

  return (
    <Modal
      open
      size="xl"
      title={`Test Send — ${t.name}`}
      icon={Send}
      onClose={onClose}
      actions={
        <>
          <Button block={false} variant="neutral" onClick={onClose}>
            Close
          </Button>
          <Button block={false} disabled={!chs.length || !count} onClick={() => onSend(chs, { to: who, count, record, version: version === 'draft' ? `draft v${t.version + 1}` : `v${t.version}`, language, marked })}>
            <Send size={15} />
            Send {count} Test{count === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <div className="ntf-test">
        <div className="ntf-test__form">
          <section>
            <h4>Delivery Methods</h4>
            <ul className="ntf-test__chs">
              {all.map((c) => (
                <li key={c} className={chs.includes(c) ? 'is-on' : ''}>
                  <Checkbox label={channelLabel(c)} checked={chs.includes(c)} onChange={(e) => toggle(c, e.target.checked)} />
                  <span className="ntf-test__to">{ME_AT[c]}</span>
                  <span className="ntf-test__n">{(me ? 1 : 0) + (seed ? SEED_LIST[c].length : 0) + extras.filter((x) => reachable(c, x)).length}</span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h4>Recipients</h4>
            <Checkbox label={`Me — ${CURRENT_USER.name}`} checked={me} onChange={(e) => setMe(e.target.checked)} />
            <Checkbox label="Seed list — mail clients and handsets" checked={seed} onChange={(e) => setSeed(e.target.checked)} />
            {seed && (
              <span className="ntf-test__seed">
                {[...new Set(chs.flatMap((c) => SEED_LIST[c]))].map((x) => (
                  <em key={x}>{x}</em>
                ))}
              </span>
            )}
            <TextField label="Also send to" value={extra} placeholder="Email addresses or phone numbers, comma separated" onChange={(e) => setExtra(e.target.value)} />
          </section>
          <section>
            <h4>Content</h4>
            <div className="ntf-test__grid">
              <SelectField label="Data" options={records} value={record} onChange={(e) => setRecord(e.target.value)} />
              <SelectField label="Language" options={(t.languages ?? ['English']).map((l) => ({ value: l, label: l }))} value={language} onChange={(e) => setLanguage(e.target.value)} />
            </div>
            {editing && (
              <SegmentedControl
                label="Version"
                size="sm"
                value={version}
                onChange={setVersion}
                options={[
                  { value: 'draft', label: `Unsaved changes (v${t.version + 1})` },
                  { value: 'saved', label: `Saved v${t.version}` },
                ]}
              />
            )}
            <ToggleField label="Mark as a test — [TEST] in the subject" checked={marked} onChange={setMarked} />
          </section>
          {t.lastTest && (
            <p className="ntf-test__last">
              Last test {formatDateTime(t.lastTest.at)} by {t.lastTest.by} on {t.lastTest.channels.map(channelLabel).join(', ')}
            </p>
          )}
        </div>
        <div className="ntf-test__pv">
          <div className="ntf-chtabs" role="tablist" aria-label="Preview method">
            {chs.map((c) => (
              <button key={c} type="button" role="tab" aria-selected={c === shown} className={`ntf-chtab${c === shown ? ' is-on' : ''}`} onClick={() => setPv(c)}>
                <ChannelChip channel={c} />
              </button>
            ))}
          </div>
          <div className="ntf-design__pv ntf-test__frame">{shown ? <MessagePreview template={pvT} channel={shown} data={data} brand={brand} /> : <EmptyState icon={Send} title="Pick a method" />}</div>
        </div>
      </div>
    </Modal>
  );
}

/* ---------- what a saved method says, on the view: subject / title lines and the message, fields as chips ---------- */
function MethodReadout({ ch, v, fields, off, onPick }) {
  const line = (label, text) => (
    <div className="ntt-read__line">
      <span>{label}</span>
      <b dangerouslySetInnerHTML={{ __html: fieldChipsHtml(text ?? '', fields, { text: true }) || '—' }} />
    </div>
  );
  return (
    <div id={`ntt-sec-${ch}`} className="ntt-sec" onClick={onPick}>
      <DetailSection title={<MethodTitle ch={ch} />} actions={off ? <StatusPill tone="slate" label="Off" /> : ch === 'PRINT' ? <StatusPill tone="slate" label={PRINT_DELIVERY[v.delivery] ?? PRINT_DELIVERY.DISPATCH} /> : ch === 'SMS' ? <span className="ntt-dim">{smsSegments(htmlToText(v.body)).chars} characters</span> : undefined}>
        <div className="ntt-read">
          {(ch === 'EMAIL' || ch === 'PRINT') && line('Subject', v.subject)}
          {ch === 'INAPP' && line('Alert title', v.title)}
          {ch === 'EMAIL' && v.banner?.src && (
            <div className="ntt-read__line">
              <span>Banner</span>
              <b className="ntt-read__banner">
                <img src={v.banner.src} alt="" />
                {v.banner.alt}
              </b>
            </div>
          )}
          <div className="ntt-read__msg">
            <span>Message</span>
            <div className="ntf-rich ntt-read__body" dangerouslySetInnerHTML={{ __html: fieldChipsHtml(sanitizeHtml(v.body ?? ''), fields) }} />
          </div>
        </div>
      </DetailSection>
    </div>
  );
}

/* ---------- one template: the wording of each method, with the live preview; Edit works in place ---------- */
export function NotifyTemplatePage() {
  const { key: raw } = useParams();
  const key = decodeURIComponent(raw ?? '');
  const s = useNotify();
  const result = useResult();
  const [f, setF] = useState(null);
  const [tried, setTried] = useState(false);
  const [active, setActive] = useState('EMAIL');
  const [dialog, setDialog] = useState(null); // 'test' | 'compare'
  const t = s.templates.find((x) => x.key === key);
  const [params, setParams] = useSearchParams();
  const startEdit = () => {
    setF(formFor(s, t.code));
    setTried(false);
  };
  useEffect(() => {
    setF(null);
    setActive(TEMPLATE_CHANNELS.find((c) => t && methodsOf(t).includes(c)) ?? 'EMAIL');
  }, [key]);
  useEffect(() => {
    if (params.get('edit') !== '1' || !t) return;
    if (!t.pending) startEdit();
    setParams({}, { replace: true });
  }, [params, t]);
  if (!t) {
    return (
      <div className="ntt-page">
        <PageHeader backTo={notifyPath.templates} title="Template" />
        <Panel>
          <EmptyState icon={SearchX} title="Template not found" />
        </Panel>
      </div>
    );
  }
  const type = typeOf(s, t);
  const editing = Boolean(f);
  const errors = editing ? validate(f, t) : {};
  const base = formFor(s, t.code);
  const saved = t.isNew ? { ...t, variants: t.pending.variants, on: t.pending.on } : t;
  const shown = editing ? { ...t, variants: f.variants } : { ...t, variants: { ...base.variants, ...saved.variants } };
  const on = editing ? f.channels : TEMPLATE_CHANNELS.filter((c) => isOn(saved, c));
  const fields = dataModel(t.trigger).fields;
  const activity = s.activity.filter((a) => a.detail?.includes(t.code) || a.detail?.includes(t.name)).map((a) => ({ id: a.id, action: a.action, by: a.by, at: a.at, note: a.detail }));
  const save = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    if (result(notifyActions.submitTemplateChange(asChange(f, t)), 'Submitted. The approval is in Home › My Work.')) setF(null);
  };
  return (
    <div className="ntt-page">
      <PageHeader
        backTo={notifyPath.templates}
        title="Template"
        actions={
          <div className="ntf-head-actions">
            {editing ? (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => setF(null)}>
                  <X size={14} />
                  Cancel
                </Button>
                <Button block={false} className="btn--sm" onClick={save}>
                  <Check size={14} />
                  Submit for Approval
                </Button>
              </>
            ) : (
              <>
                <Button block={false} variant="neutral" className="btn--sm" disabled={Boolean(t.pending)} title={t.pending ? 'Waiting for approval' : undefined} onClick={startEdit}>
                  <Pencil size={14} />
                  Edit
                </Button>
                <Menu label="More" triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={[{ label: 'Compare versions', icon: GitCompareArrows, disabled: !t.previous, disabledReason: 'No earlier version kept', onClick: () => setDialog('compare') }]} />
              </>
            )}
          </div>
        }
      />
      <RecordHero visual={<LayoutTemplate size={26} strokeWidth={1.7} />} tag={t.code} title={t.name} subtitle={type ? productName(type.product) : undefined} badge={<StateTag state={statusOf(t)} />} />
      {t.pending && (
        <div className="ntf-strip">
          <Lock size={15} />
          <span>
            {t.pending.changes.map((c) => `${channelLabel(c.ch)}: ${METHOD_CHANGE[c.change]}`).join(' · ') || 'Effective date changed'}. Waiting for approval in Home › My Work. <Link to={notifyPath.approval(t.pending.id)}>Open request {t.pending.id}</Link>
          </span>
        </div>
      )}
      <div className="ntt-split" key={t.key}>
        <div className="ntt-split__main">
          {editing ? (
            <TemplateForm s={s} f={f} setF={setF} t={t} errors={errors} tried={tried} onFocusChannel={setActive} editing />
          ) : (
            <>
              <DetailSection
                columns={3}
                title="Notification Details"
                fields={[
                  ['Notification Type', t.code],
                  ['Product', type ? productName(type.product) : '—'],
                  ['Recipient', type ? RECIPIENTS[type.recipient] : '—'],
                  ['Priority', type ? TYPE_PRIORITIES[type.priority] : '—'],
                  ['Advices', type?.advices.join(', ') || 'None'],
                  ['Effective Date', formatDate(t.effective ?? t.pending?.effective)],
                  ['Delivery Methods', <MethodChips key="m" t={t} />, { wide: true }],
                ]}
              />
              {TEMPLATE_CHANNELS.filter((ch) => saved.variants[ch]).map((ch) => (
                <MethodReadout key={ch} ch={ch} v={saved.variants[ch]} fields={fields} off={!on.includes(ch)} onPick={() => setActive(ch)} />
              ))}
            </>
          )}
          {!editing && activity.length > 0 && <RecordActivity items={toTimelineItems(activity, formatDateTime)} />}
        </div>
        <PreviewPanel s={s} template={shown} on={on} active={active} setActive={setActive} onTest={() => setDialog('test')} />
      </div>
      {dialog === 'test' && <TestDialog t={shown} on={on} editing={editing} brand={s.brand} onClose={() => setDialog(null)} />}
      {dialog === 'compare' && t.previous && <CompareModal t={t} onClose={() => setDialog(null)} />}
    </div>
  );
}
function TestDialog({ t, on, editing, brand, onClose }) {
  const result = useResult();
  return <TestSendModal t={t} variants={Object.fromEntries(on.map((c) => [c, t.variants[c]]))} editing={editing} brand={brand} onClose={onClose} onSend={(_chs, opts) => result({ ok: true }, `${opts.count} test message${opts.count === 1 ? '' : 's'} sent to ${opts.to.join(', ')}.`) && onClose()} />;
}

/* ---------- new: choose the type; one that already has templates opens with them ---------- */
export function NotifyNewTemplatePage() {
  const s = useNotify();
  const navigate = useNavigate();
  const result = useResult();
  const [f, setF] = useState(() => {
    const code = ['FXSETADV', 'RPREPUR', 'LNDREPAY'].find((c) => !s.templates.some((t) => t.code === c)) ?? s.types[0].code;
    const x = formFor(s, code);
    return { ...x, channels: x.channels.length ? x.channels : ['EMAIL', 'SMS'] };
  });
  const [tried, setTried] = useState(false);
  const [active, setActive] = useState('EMAIL');
  const [test, setTest] = useState(false);
  const t = s.templates.find((x) => x.code === f.code);
  const errors = validate(f, t);
  const shown = { code: f.code, key: f.code, name: f.name, trigger: f.trigger, category: f.category, variants: f.variants };
  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    const res = notifyActions.submitTemplateChange(asChange(f, t));
    if (result(res, 'Submitted. The approval is in Home › My Work.')) navigate(notifyPath.template(res.key));
  };
  return (
    <div className="ntt-page">
      <PageHeader backTo={notifyPath.templates} title="New Template" />
      <div className="ntt-split">
        <form className="ntt-split__main" onSubmit={submit} noValidate>
          <TemplateForm s={s} f={f} setF={setF} t={t} errors={errors} tried={tried} onFocusChannel={setActive} />
          <FormFoot back={notifyPath.templates} />
        </form>
        <PreviewPanel s={s} template={shown} on={f.channels} active={active} setActive={setActive} onTest={() => setTest(true)} />
      </div>
      {test && <TestDialog t={shown} on={f.channels} editing brand={s.brand} onClose={() => setTest(false)} />}
    </div>
  );
}
