import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Check, Eye, Lock, MoreVertical, Paperclip, Pencil, Plus, Power, SearchX, Send, Tags, Trash2, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import SearchField from '../components/SearchField.jsx';
import EmptyState from '../components/EmptyState.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Modal from '../components/Modal.jsx';
import Drawer from '../components/Drawer.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import Checkbox from '../components/Checkbox.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { ChannelChip } from '../components/NotifyShared.jsx';
import { CHANNELS, TEMPLATE_CHANNELS, channelLabel } from '../data/notifications/config.js';
import { CONFIRM, DEDUPE, IF_NOT, QUIET, RECIPIENTS, TYPE_PRIORITIES, TYPE_PRODUCTS, TYPE_STATUS, advicesFor, findAdvice, objectsFor, planSentence, productName, validateType } from '../data/notifications/types.js';
import { addDays } from '../data/notifications/engine.js';
import { PEOPLE2, notifyActions, notifyPath, useNotify } from '../data/notifications/store.js';
import { formatDate, formatDateTime } from '../utils/format.js';
import './CountryPages.css';
import './NotifyTypes.css';

/*
 * Notifications › Types (27 Nov 2026): the list (search, Product and Status filters, ⋯ Edit / How It's Sent /
 * Deactivate), the New page (two-column form, opens filled in), and the view (list on the left, the type on the right,
 * Edit in place). How It's Sent opens on the right. Every change is submitted to Home › My Work and applies on approval.
 */

const PRIORITY_TONE = { HIGH: 'red', MEDIUM: 'amber', LOW: 'slate' };
const recipientLine = (t) => [`${TYPE_PRIORITIES[t.priority]} priority`, t.adhoc && 'Ad hoc'].filter(Boolean).join(' · ');

function useResult() {
  const toast = useToast();
  return (res, ok) => {
    if (res?.error) toast(res.error, { tone: 'warning' });
    else if (ok) toast(ok);
    return !res?.error;
  };
}

/* ---------- how it is sent, in a cell: together · then the fallbacks · and the confirmation ---------- */
function PlanCell({ plan }) {
  return (
    <span className="nty-plan">
      {plan.together.map((c) => (
        <ChannelChip key={c} channel={c} />
      ))}
      {plan.fallback.length > 0 && <em className="nty-then">then</em>}
      {plan.fallback.map((c) => (
        <ChannelChip key={c} channel={c} muted />
      ))}
      {plan.confirm > 0 && <b className="nty-confirm">Confirm in {plan.confirm} h</b>}
    </span>
  );
}

const StatusCell = ({ t }) => (
  <span className="nty-status">
    {t.isNew ? <StatusPill tone="amber" label="Pending approval" /> : <StatusPill tone={t.status === 'ACTIVE' ? 'green' : 'slate'} label={TYPE_STATUS[t.status]} />}
    {t.pending && !t.isNew && <Lock size={13} className="nty-lock" aria-label="A change is waiting for approval" />}
  </span>
);

/* ---------- How It's Sent: on the right, submitted for approval ---------- */
function HowItsSent({ t, onClose }) {
  const result = useResult();
  const [p, setP] = useState(() => structuredClone(t.plan));
  const set = (x) => setP((v) => ({ ...v, ...x }));
  const tick = (c, on) => set({ together: on ? TEMPLATE_CHANNELS.filter((x) => x === c || p.together.includes(x)) : p.together.filter((x) => x !== c), fallback: p.fallback.filter((x) => x !== c) });
  const spare = TEMPLATE_CHANNELS.filter((c) => !p.together.includes(c) && !p.fallback.includes(c));
  const who = t.recipient === 'DEALER' ? 'Dealer' : 'Counterparty';
  const submit = () => result(notifyActions.changeType(t.code, 'PLAN', { plan: p }), 'Submitted — the approval is in Home › My Work.') && onClose();
  return (
    <Drawer
      open
      onClose={onClose}
      title="How It’s Sent"
      subtitle={`${t.code} · ${t.description}`}
      className="nty-drawer"
      footer={
        <div className="nty-drawer__foot">
          <Button block={false} variant="outline" onClick={onClose}>
            Back
          </Button>
          <Button block={false} disabled={!p.together.length} onClick={submit}>
            Submit for Approval
          </Button>
        </div>
      }
    >
      <div className="nty-hs">
        <p className="nty-hs__say">{planSentence(p, channelLabel)}</p>
        <fieldset className="nty-hs__group">
          <legend>Send by</legend>
          <div className="nty-hs__ticks">
            {TEMPLATE_CHANNELS.map((c) => (
              <Checkbox key={c} label={channelLabel(c)} checked={p.together.includes(c)} onChange={(e) => tick(c, e.target.checked)} />
            ))}
          </div>
        </fieldset>
        <fieldset className="nty-hs__group">
          <legend>If they fail, try</legend>
          <div className="nty-hs__chain">
            {p.fallback.map((c, i) => (
              <span key={c} className="nty-hs__step">
                <small>{i + 1}</small>
                {channelLabel(c)}
                <button type="button" aria-label={`Remove ${channelLabel(c)}`} onClick={() => set({ fallback: p.fallback.filter((x) => x !== c) })}>
                  <X size={12} />
                </button>
              </span>
            ))}
            {spare.map((c) => (
              <button key={c} type="button" className="nty-hs__add" onClick={() => set({ fallback: [...p.fallback, c] })}>
                <Plus size={12} />
                {channelLabel(c)}
              </button>
            ))}
            {!p.fallback.length && !spare.length && <span className="nty-dim">Every method is already ticked.</span>}
          </div>
        </fieldset>
        <div className="nty-hs__grid">
          <SelectField label={`${who} Must Confirm`} options={CONFIRM.map((o) => ({ value: String(o.value), label: o.label }))} value={String(p.confirm)} onChange={(e) => set({ confirm: Number(e.target.value), ifNot: Number(e.target.value) ? p.ifNot || 'Dealer' : '' })} />
          <SelectField label="If Not, Tell" disabled={!p.confirm} options={[{ value: '', label: '—' }, ...IF_NOT.map((x) => ({ value: x, label: x }))]} value={p.ifNot} onChange={(e) => set({ ifNot: e.target.value })} />
          <SelectField label="Don’t Send the Same Notice Twice Within" options={DEDUPE.map((x) => ({ value: x, label: x }))} value={p.dedupe} onChange={(e) => set({ dedupe: e.target.value })} />
          <SelectField label="Quiet Hours (9 PM – 7 AM)" options={Object.entries(QUIET).map(([value, label]) => ({ value, label }))} value={p.quiet} onChange={(e) => set({ quiet: e.target.value })} />
        </div>
      </div>
    </Drawer>
  );
}

/* ---------- deactivate / activate: a reason, then approval ---------- */
function StatusDialog({ t, onClose }) {
  const result = useResult();
  const [why, setWhy] = useState(t.status === 'ACTIVE' ? 'No longer sent to counterparties' : 'Back in use');
  const off = t.status === 'ACTIVE';
  return (
    <Modal
      open
      size="md"
      tone={off ? 'danger' : undefined}
      title={`${off ? 'Deactivate' : 'Activate'} ${t.code}?`}
      icon={Power}
      onClose={onClose}
      actions={
        <>
          <Button block={false} variant="neutral" onClick={onClose}>
            Close
          </Button>
          <Button block={false} variant={off ? 'danger' : undefined} disabled={!why.trim()} onClick={() => result(notifyActions.changeType(t.code, 'STATUS', { status: off ? 'INACTIVE' : 'ACTIVE', statusNote: why.trim() }), 'Submitted — the approval is in Home › My Work.') && onClose()}>
            Submit for Approval
          </Button>
        </>
      }
    >
      <TextAreaField label="Reason" required rows={3} value={why} onChange={(e) => setWhy(e.target.value)} />
    </Modal>
  );
}

/* ---------- list ---------- */
export function NotifyTypesPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [product, setProduct] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [sending, setSending] = useState(null);
  const [toggling, setToggling] = useState(null);
  const products = useMemo(() => [...new Set(s.types.map((t) => t.product))].sort().map((c) => ({ value: c, label: `${c} · ${productName(c)}` })), [s.types]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return s.types.filter((t) => (product === ALL || t.product === product) && (status === ALL || (status === 'PENDING' ? t.isNew || t.pending : t.status === status && !t.isNew)) && (!q || [t.code, t.description, t.product, productName(t.product), RECIPIENTS[t.recipient]].some((v) => String(v).toLowerCase().includes(q))));
  }, [s.types, query, product, status]);

  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_t, i) => <span className="muted num">{i + 1}</span> },
    { key: 'code', header: 'Code', sortable: true, render: (t) => <b className="nty-code">{t.code}</b> },
    { key: 'description', header: 'Description', sortable: true, wrap: true },
    {
      key: 'product',
      header: 'Product',
      sortable: true,
      render: (t) => (
        <span className="nty-two">
          <b>{t.product}</b>
          <small>{productName(t.product)}</small>
        </span>
      ),
    },
    {
      key: 'recipient',
      header: 'Recipient',
      render: (t) => (
        <span className="nty-two">
          <b>{RECIPIENTS[t.recipient]}</b>
          <small>{recipientLine(t)}</small>
        </span>
      ),
    },
    { key: 'plan', header: 'How It’s Sent', render: (t) => <PlanCell plan={t.plan} /> },
    {
      key: 'advices',
      header: 'Advices',
      align: 'center',
      render: (t) =>
        t.advices.length ? (
          <span className="nty-clip" title={t.advices.join(', ')}>
            <Paperclip size={13} />
            {t.advices.length}
          </span>
        ) : (
          <span className="muted">—</span>
        ),
    },
    { key: 'status', header: 'Status', render: (t) => <StatusCell t={t} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (t) => {
        const why = t.pending ? 'Waiting for approval' : undefined;
        return (
          <span onClick={(e) => e.stopPropagation()}>
            <Menu
              label={`Actions for ${t.code}`}
              triggerClassName="row-action"
              trigger={<MoreVertical size={16} />}
              items={[
                { label: 'Edit', icon: Pencil, disabled: Boolean(why), disabledReason: why, onClick: () => navigate(`${notifyPath.type(t.code)}?edit=1`) },
                { label: 'How It’s Sent', icon: Send, disabled: Boolean(why), disabledReason: why, onClick: () => setSending(t) },
                { label: t.status === 'ACTIVE' ? 'Deactivate' : 'Activate', icon: Power, danger: t.status === 'ACTIVE', disabled: Boolean(why), disabledReason: why, onClick: () => setToggling(t) },
              ]}
            />
          </span>
        );
      },
    },
  ];

  return (
    <div className="nty-page">
      <PageHeader
        title="Notification Types"
        subtitle="Each notification the bank sends: its product, who gets it, its priority and the advices attached."
        actions={
          <Button block={false} onClick={() => navigate(notifyPath.newType)}>
            <Plus size={16} />
            New Type
          </Button>
        }
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by code, description, product or recipient"
          filters={[
            { key: 'product', label: 'Product', value: product, options: products, onChange: setProduct },
            { key: 'status', label: 'Status', value: status, options: [...Object.entries(TYPE_STATUS).map(([value, label]) => ({ value, label })), { value: 'PENDING', label: 'Pending approval' }], onChange: setStatus },
          ]}
        />
        <DataTable pageSize={10} rowKey="code" rows={rows} columns={columns} rowClass={(t) => (t.status === 'INACTIVE' ? 'row-muted' : '')} onRowClick={(t) => navigate(notifyPath.type(t.code))} empty={<EmptyState icon={SearchX} title="No types match" description="Try a different word or filter, or clear them." />} />
      </Panel>
      {sending && <HowItsSent t={sending} onClose={() => setSending(null)} />}
      {toggling && <StatusDialog t={toggling} onClose={() => setToggling(null)} />}
    </div>
  );
}

/* ---------- the type's fields: shared by New and the view's Edit ---------- */
function AdvicesEditor({ form, set }) {
  const [pick, setPick] = useState('');
  const options = advicesFor(form.product).filter((a) => !form.advices.includes(a.code));
  const add = () => {
    if (!pick) return;
    set({ advices: [...form.advices, pick] });
    setPick('');
  };
  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_a, i) => <span className="muted num">{i + 1}</span> },
    { key: 'code', header: 'Advice Code', render: (a) => <b className="nty-code">{a.code}</b> },
    { key: 'name', header: 'Advice Name', wrap: true },
    { key: 'description', header: 'Advice Description', wrap: true },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (a) => (
        <Menu label={`Actions for ${a.code}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'Remove', icon: Trash2, danger: true, onClick: () => set({ advices: form.advices.filter((x) => x !== a.code) }) }]} />
      ),
    },
  ];
  const rows = form.advices.map(findAdvice).filter(Boolean);
  return (
    <div className="nty-adv" data-no-autofill>
      <div className="nty-adv__pick">
        <SelectField label="Configured Advices" placeholder={form.product ? (options.length ? 'Select advice' : 'Every advice for this product is attached') : 'Choose the product first'} disabled={!options.length} options={options.map((a) => ({ value: a.code, label: `${a.code} · ${a.name}` }))} value={pick} onChange={(e) => setPick(e.target.value)} />
        <Button type="button" variant="outline" block={false} disabled={!pick} onClick={add}>
          <Plus size={15} />
          Add
        </Button>
      </div>
      <DataTable rowKey="code" rows={rows} columns={columns} pageSize={100} pageSizes={[100]} empty={<EmptyState icon={Paperclip} title="No advices" description="The message goes without attachments." />} />
    </div>
  );
}

// a segmented choice with a visible label above it, like every other field
function Choice({ label, required, ...props }) {
  return (
    <div className="field nty-choice">
      <span className="field__label">
        {label}
        {required && <span className="field__req">*</span>}
      </span>
      <SegmentedControl label={label} {...props} />
    </div>
  );
}

function typeFields({ form, set, err, editing = false }) {
  return {
    details: (
      <>
        <TextField label="Code" required readOnly={editing} maxLength={14} value={form.code} error={err('code')} placeholder="e.g. FORMADE" onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} />
        <TextField label="Description" required maxLength={80} value={form.description} error={err('description')} placeholder="e.g. Form A Debit Advice" onChange={(e) => set({ description: e.target.value })} />
        <SelectField
          label="Product"
          required
          placeholder="Select product"
          options={TYPE_PRODUCTS.map((p) => ({ value: p.code, label: `${p.code} · ${p.name}` }))}
          value={form.product}
          error={err('product')}
          onChange={(e) => set({ product: e.target.value, object: objectsFor(e.target.value).includes(form.object) ? form.object : objectsFor(e.target.value)[0] ?? '', advices: form.advices.filter((a) => findAdvice(a)?.product === e.target.value) })}
        />
        <SelectField label="Primary Object" required placeholder={form.product ? 'Select primary object' : 'Choose the product first'} disabled={!form.product} options={objectsFor(form.product).map((o) => ({ value: o, label: o }))} value={form.object} error={err('object')} onChange={(e) => set({ object: e.target.value })} />
      </>
    ),
    who: (
      <>
        <div className="form-section__full">
          <Choice label="Recipient Category" required value={form.recipient} onChange={(v) => set({ recipient: v })} options={Object.entries(RECIPIENTS).map(([value, label]) => ({ value, label }))} />
        </div>
        <Choice label="Priority" required value={form.priority} onChange={(v) => set({ priority: v })} options={Object.entries(TYPE_PRIORITIES).map(([value, label]) => ({ value, label }))} />
        <Choice
          label="Adhoc Generation"
          required
          value={form.adhoc ? 'YES' : 'NO'}
          onChange={(v) => set({ adhoc: v === 'YES' })}
          options={[
            { value: 'YES', label: 'Yes' },
            { value: 'NO', label: 'No' },
          ]}
        />
      </>
    ),
    advices: <AdvicesEditor form={form} set={set} />,
    control: (
      <>
        <TextField label="Effective Date" type="date" required value={form.effective} error={err('effective')} onChange={(e) => set({ effective: e.target.value })} />
        <Choice label="Status" value={form.status} onChange={(v) => set({ status: v })} options={Object.entries(TYPE_STATUS).map(([value, label]) => ({ value, label }))} />
      </>
    ),
  };
}

/* ---------- new type: opens filled in, ready to submit ---------- */
export function NotifyNewTypePage() {
  const s = useNotify();
  const navigate = useNavigate();
  const result = useResult();
  const { wide, toggle } = useWideLayout();
  const [form, setForm] = useState({
    code: 'MMPLIQADV',
    description: 'Placement liquidation advice',
    product: 'MMP',
    object: 'Deal',
    recipient: 'COUNTERPARTY',
    priority: 'MEDIUM',
    adhoc: true,
    advices: ['MMPCONF'],
    effective: addDays(s.today, 1),
    status: 'ACTIVE',
    plan: { together: ['EMAIL'], fallback: ['SMS'], confirm: 0, ifNot: '', dedupe: '5 minutes', quiet: 'ANY' },
  });
  const [tried, setTried] = useState(false);
  const set = (p) => setForm((f) => ({ ...f, ...p }));
  const errors = validateType(form, s.types);
  const err = (k) => (tried ? errors[k] : undefined);
  const f = typeFields({ form, set, err });
  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    if (result(notifyActions.createType(form), `${form.code} submitted — the approval is in Home › My Work.`)) navigate(notifyPath.type(form.code));
  };
  return (
    <div className="nty-page">
      <PageHeader backTo={notifyPath.types} title="New Notification Type" actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => navigate(notifyPath.types)}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              <Check size={15} />
              Submit for Approval
            </Button>
          </>
        }
      >
        <FormSection row={1} col={1} title="Notification Details" fold={false}>
          {f.details}
        </FormSection>
        <FormSection row={1} col={2} title="Recipient and Priority" fold={false}>
          {f.who}
        </FormSection>
        <FormSection row={2} title="Attachment Advices" fold={false} stacked>
          <div className="form-section__full">{f.advices}</div>
        </FormSection>
        <FormSection row={3} col={1} title="Control Information" fold={false}>
          {f.control}
        </FormSection>
      </FormLayout>
    </div>
  );
}

/* ---------- view: the types on the left, the type on the right; Edit turns the details into the form in place ---------- */
export function NotifyTypePage() {
  const { code: raw } = useParams();
  const code = decodeURIComponent(raw ?? '');
  const s = useNotify();
  const navigate = useNavigate();
  const result = useResult();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const [tried, setTried] = useState(false);
  const [dialog, setDialog] = useState(null); // 'send' | 'status'
  const t = s.types.find((x) => x.code === code);
  const editing = Boolean(form);
  const startEdit = () => {
    setForm(structuredClone(t));
    setTried(false);
  };
  useEffect(() => {
    if (params.get('edit') !== '1' || !t) return;
    if (!t.pending) startEdit();
    setParams({}, { replace: true });
  }, [params, t]);
  useEffect(() => setForm(null), [code]);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return s.types.filter((x) => !n || `${x.code} ${x.description} ${productName(x.product)}`.toLowerCase().includes(n));
  }, [s.types, q]);

  if (!t) {
    return (
      <div className="nty-page country-page">
        <PageHeader backTo={notifyPath.types} title="Notification Type" />
        <Panel>
          <EmptyState icon={SearchX} title="Type not found" description="It may have been rejected before approval. Go back to Types to pick another." />
        </Panel>
      </div>
    );
  }

  const set = (p) => setForm((f) => ({ ...f, ...p }));
  const errors = editing ? validateType(form, s.types, t.code) : {};
  const err = (k) => (tried ? errors[k] : undefined);
  const template = s.templates.find((x) => (x.code ?? '') === t.code);
  const activity = s.activity.filter((a) => a.detail?.includes(t.code)).map((a) => ({ id: a.id, action: a.action, by: a.by, at: a.at, note: a.detail }));
  const approval = t.pending && s.approvals.find((a) => a.id === t.pending.approvalId);
  const locked = Boolean(t.pending);
  const save = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    const patch = { description: form.description.trim(), product: form.product, object: form.object, recipient: form.recipient, priority: form.priority, adhoc: form.adhoc, advices: form.advices, effective: form.effective, status: form.status };
    if (result(notifyActions.changeType(t.code, 'EDIT', patch), 'Submitted — the approval is in Home › My Work.')) setForm(null);
  };
  const f = editing ? typeFields({ form, set, err, editing: true }) : null;
  const adviceRows = t.advices.map(findAdvice).filter(Boolean);

  return (
    <div className="nty-page country-page">
      <PageHeader
        backTo={notifyPath.types}
        title="Notification Type"
        actions={
          <div className="ntf-head-actions">
            {editing ? (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => setForm(null)}>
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
                <Button block={false} variant="neutral" className="btn--sm" disabled={locked} title={locked ? 'Waiting for approval' : undefined} onClick={startEdit}>
                  <Pencil size={14} />
                  Edit
                </Button>
                <Button block={false} variant="neutral" className="btn--sm" disabled={locked} title={locked ? 'Waiting for approval' : undefined} onClick={() => setDialog('send')}>
                  <Send size={14} />
                  How It’s Sent
                </Button>
              </>
            )}
          </div>
        }
      />
      <div className="country-split">
        <aside className="country-mini" aria-label="Notification types">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search code or description…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => {
              const current = x.code === t.code;
              return (
                <li key={x.code}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(notifyPath.type(x.code))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{x.code}</span>
                    </span>
                    <span className="picker__subtitle">
                      {x.description} · {x.isNew ? 'Pending approval' : TYPE_STATUS[x.status]}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={t.code}>
          <RecordHero
            visual={<Tags size={26} strokeWidth={1.7} />}
            tag={t.code}
            title={t.description}
            subtitle={`${t.product} · ${productName(t.product)} · ${t.object}`}
            badge={
              <span className="ntf-badges">
                <StatusCell t={t} />
                <StatusPill tone={PRIORITY_TONE[t.priority]} label={`${TYPE_PRIORITIES[t.priority]} priority`} />
              </span>
            }
          />
          {t.pending && (
            <div className="ntf-strip">
              <Lock size={15} />
              <span>
                {t.isNew ? 'This new type' : `A change (${t.pending.change === 'PLAN' ? 'how it is sent' : t.pending.change === 'STATUS' ? (t.pending.patch.status === 'ACTIVE' ? 'activate' : 'deactivate') : 'details'})`} by {t.pending.by} is waiting for approval in Home › My Work.
                {approval && (
                  <>
                    {' '}
                    <Link to={notifyPath.approval(approval.id)}>Open request {approval.id}</Link>
                  </>
                )}
              </span>
            </div>
          )}
          {t.rejected && !t.pending && (
            <div className="ntf-strip ntf-strip--red">
              <X size={15} />
              <span>Last change sent back: {t.rejected}</span>
            </div>
          )}

          {editing ? (
            <>
              <DetailSection title="Notification Details" actions={<StatusPill tone="purple" label="Editing" />}>
                <div className="country-edit nty-edit">
                  {f.details}
                  {f.who}
                </div>
              </DetailSection>
              <DetailSection title="Attachment Advices">{f.advices}</DetailSection>
              <DetailSection title="Control Information">
                <div className="country-edit nty-edit">
                  {f.control}
                </div>
              </DetailSection>
            </>
          ) : (
            <>
              <DetailSection
                title="Notification Details"
                fields={[
                  ['Code', <b className="nty-code">{t.code}</b>],
                  ['Description', t.description, { span: 2 }],
                  ['Product', `${t.product} · ${productName(t.product)}`],
                  ['Primary Object', t.object],
                  ['Recipient Category', RECIPIENTS[t.recipient]],
                  ['Priority', TYPE_PRIORITIES[t.priority]],
                  ['Adhoc Generation', t.adhoc ? 'Yes' : 'No'],
                  ['Effective Date', formatDate(t.effective)],
                  ['Status', TYPE_STATUS[t.status]],
                  ['Created', `${formatDateTime(t.createdAt)} · ${t.createdBy}`, { span: 2 }],
                ]}
              />
              <DetailSection title="Who Gets It">
                <ul className="nty-who">
                  {PEOPLE2.slice(0, 4).map((c) => (
                    <li key={c.id}>
                      <span className="nty-two">
                        <b>{t.recipient === 'DEALER' ? c.dealer : c.name}</b>
                        <small>{c.org}</small>
                      </span>
                      <span className="nty-plan">
                        {c.channels.map((ch) => (
                          <ChannelChip key={ch} channel={ch} />
                        ))}
                      </span>
                      <small>{c.time}</small>
                    </li>
                  ))}
                </ul>
              </DetailSection>
              <DetailSection
                title="How It’s Sent"
                actions={
                  <Button block={false} variant="neutral" className="btn--sm" disabled={locked} onClick={() => setDialog('send')}>
                    <Pencil size={13} />
                    Change
                  </Button>
                }
              >
                <div className="nty-howto">
                  <PlanCell plan={t.plan} />
                  <p>{planSentence(t.plan, channelLabel)}</p>
                </div>
              </DetailSection>
              <DetailSection title="Attachment Advices" actions={<span className="nty-dim">{adviceRows.length ? `${adviceRows.length} attached` : 'None'}</span>}>
                <DataTable
                  rowKey="code"
                  rows={adviceRows}
                  pageSize={100}
                  pageSizes={[100]}
                  columns={[
                    { key: 'sn', header: 'S/N', width: 56, render: (_a, i) => <span className="muted num">{i + 1}</span> },
                    { key: 'code', header: 'Advice Code', render: (a) => <b className="nty-code">{a.code}</b> },
                    { key: 'name', header: 'Advice Name', wrap: true },
                    { key: 'description', header: 'Advice Description', wrap: true },
                  ]}
                  empty={<EmptyState icon={Paperclip} title="No advices" description="The message goes without attachments." />}
                />
              </DetailSection>
              <DetailSection
                title="Wording"
                actions={
                  template && (
                    <Button block={false} variant="neutral" className="btn--sm" onClick={() => navigate(notifyPath.template(template.key))}>
                      <Eye size={13} />
                      Open Template
                    </Button>
                  )
                }
              >
                {template ? (
                  <div className="nty-howto">
                    <span className="nty-plan">
                      {TEMPLATE_CHANNELS.filter((c) => template.variants?.[c]).map((c) => (
                        <ChannelChip key={c} channel={c} />
                      ))}
                    </span>
                    <p>
                      {template.name} · v{template.version}
                      {t.plan.together.concat(t.plan.fallback).some((c) => !template.variants?.[c]) && <b className="nty-warn"> · No wording yet for {t.plan.together.concat(t.plan.fallback).filter((c) => !template.variants?.[c]).map((c) => CHANNELS[c]?.label ?? c).join(', ')}</b>}
                    </p>
                  </div>
                ) : (
                  <EmptyState
                    icon={Pencil}
                    title="No template yet"
                    description={`Write the wording in Templates; a template with the code ${t.code} becomes this type’s wording.`}
                  />
                )}
              </DetailSection>
              {activity.length > 0 && <RecordActivity items={toTimelineItems(activity, formatDateTime)} />}
              {!t.isNew && (
                <section className="country-danger">
                  <div>
                    <b>{t.status === 'ACTIVE' ? 'Deactivate this type' : 'Activate this type'}</b>
                    <small>{t.status === 'ACTIVE' ? 'Nothing more is sent under it; sent notifications keep their record.' : 'It is sent again from its effective date.'}</small>
                  </div>
                  <Button block={false} variant="neutral" className={`btn--sm${t.status === 'ACTIVE' ? ' btn--sm-danger' : ''}`} disabled={locked} onClick={() => setDialog('status')}>
                    <Power size={14} />
                    {t.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                  </Button>
                </section>
              )}
            </>
          )}
        </div>
      </div>
      {dialog === 'send' && <HowItsSent t={t} onClose={() => setDialog(null)} />}
      {dialog === 'status' && <StatusDialog t={t} onClose={() => setDialog(null)} />}
    </div>
  );
}
