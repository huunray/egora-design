import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Copy, Info, Lock, Pencil, Plus, Power, RotateCcw, SearchX, SendToBack, Trash2, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormButtons from '../components/FormButtons.jsx';
import FormSection from '../components/FormSection.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { fmtStamp } from '../data/messaging/common.js';
import { ADDRESS_TYPES, COMPATIBILITY, JMS_QUEUES, LIFECYCLE, MESSAGE_KINDS, PRODUCT_TYPES, SD_FILTERS, VALIDATION, gatewaysFor, liveGateways, productLabel } from '../data/messaging/framework.js';
import { findRequest, pendingRequestFor, requestPath, submitRequest, useAuditTrail, useChangeRequests } from '../data/messaging/changeRequests.js';
import { useSetups } from '../data/messaging/setups.js';
import {
  DISPATCH_MODES,
  PAYMENT_KINDS,
  SENDERS_BASE,
  adapterOf,
  adapterRegistered,
  blankSender,
  diffSender,
  dispatchText,
  findSender,
  nextSenderId,
  retryText,
  senderPath,
  useSenders,
} from '../data/messaging/senders.js';
import './CountryPages.css';
import './MessagingPages.css';
import './SenderSetup.css';

/*
 * Messaging › Sender Set-up (BRD Screen 2): when and how a created message is sent. The list, New (opened with
 * the BRD's example 200101) and the record (list left, record right; Edit swaps the details for the form). Every
 * New, Update, Copy, Deactivate and Delete is a request a second person approves in Home › My Work (§6.10).
 */

const NEW_PATH = `${SENDERS_BASE}/new`;
const TONE = { ACTIVE: 'green', INACTIVE: 'slate', 'PENDING APPROVAL': 'amber' };
const liveIds = new Set(liveGateways().map((g) => g.id));
const yesNo = (v) => (v ? 'Yes' : 'No');
const utc = (iso) => (iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)}` : '—');
const kindOptions = MESSAGE_KINDS.map((k) => k.code);
const statusOptions = LIFECYCLE.filter((l) => ['READY_TO_SEND', 'HELD', 'FAILED'].includes(l.status)).map((l) => l.status);
const sdOptions = [{ value: '', label: 'None' }, ...SD_FILTERS.map((f) => ({ value: f.value, label: f.label }))];
const addressOptions = ADDRESS_TYPES.map((a) => ({ value: a, label: gatewaysFor(a).some((g) => liveIds.has(g)) ? a : `${a} (Phase 2)`, disabled: !gatewaysFor(a).some((g) => liveIds.has(g)) }));
const gatewayOptions = (address) => gatewaysFor(address).filter((g) => liveIds.has(g));

// ACTIVE, INACTIVE or PENDING APPROVAL (a request is waiting, so the set-up is locked)
const pendingOf = (s) => pendingRequestFor?.('sender', s.id) ?? null;
const statusOf = (s) => (pendingOf(s) ? 'PENDING APPROVAL' : s.inactive ? 'INACTIVE' : 'ACTIVE');
export const SndSetupStatus = ({ status }) => <StatusPill status={status} tone={TONE[status] ?? 'slate'} label={status} />;

const sendByText = (s) => (s.send ? [s.byMethod && 'Method', s.byGateway && 'Gateway', s.byJms && 'JMS'].filter(Boolean).join(' + ') || '—' : 'Not sent');

// the message definitions this sender works with (same message type, address type and gateway: SND-03)
const setupAddress = (d) => d.address ?? d.addressType;
const matchingSetups = (setups, s) => setups.filter((d) => (d.kind ?? d.messageType) === s.kind && setupAddress(d) === s.address && d.gateway === s.gateway && !d.inactive);

/* ---------- validation (§6.11 texts) ---------- */
function validate(form, setups) {
  const e = {};
  const req = (k, label) => {
    if (form[k] === '' || form[k] == null) e[k] = VALIDATION.required(label);
  };
  req('status', 'Message Status');
  req('kind', 'Advice Type');
  req('address', 'Address Type');
  req('gateway', 'Gateway');
  req('dispatch', 'Dispatch Mode');
  if (form.dispatch === 'Batch') req('batchTime', 'Batch Time (UTC)');
  if (!(Number(form.retries) >= 0) || form.retries === '') e.retries = VALIDATION.required('Retry Attempts');
  if (!(Number(form.interval) >= 1)) e.interval = VALIDATION.required('Retry Interval (min)');
  if (form.address && form.gateway && !gatewaysFor(form.address).includes(form.gateway)) e.gateway = VALIDATION.addressGateway(form.address);
  // SND-03: a message definition with the same message type, address type and gateway must exist
  if (!e.gateway && setups.length && form.kind && form.address && form.gateway && !matchingSetups(setups, form).length) {
    e.gateway = `No message definition sends ${form.kind} by ${form.address} / ${form.gateway}. Copy the definition in Message Set-up first.`;
  }
  if (form.send && !form.byMethod && !form.byGateway && !form.byJms) e.sendBy = VALIDATION.noSendBy;
  if (form.send && form.byJms && !form.jms) e.jms = VALIDATION.required('JMS Name');
  const adapter = adapterOf(form);
  if (form.send && !e.sendBy && adapter && !adapterRegistered(adapter)) e.adapter = VALIDATION.noAdapter(adapter);
  return e;
}

/* ---------- the form, as sections (used by New and by Edit) ---------- */
function senderBlocks({ form, set, err, configId }) {
  const adapter = adapterOf(form);
  const registered = adapter && adapterRegistered(adapter);
  const setAddress = (address) => set({ address, gateway: gatewayOptions(address)[0] ?? '' });
  const setKind = (kind) => set({ kind, cutoff: PAYMENT_KINDS.includes(kind) });
  return [
    {
      title: 'When to send',
      row: 1,
      col: 1,
      body: (
        <>
          <SelectField label="Message Status" required options={statusOptions} value={form.status} error={err('status')} onChange={(e) => set({ status: e.target.value })} />
          <SelectField label="Advice Type" required options={kindOptions} value={form.kind} error={err('kind')} onChange={(e) => setKind(e.target.value)} />
          <SelectField label="Product Type" options={PRODUCT_TYPES} value={form.product} onChange={(e) => set({ product: e.target.value })} />
          <SelectField label="Static Data Filter" options={sdOptions} value={form.sdFilter} onChange={(e) => set({ sdFilter: e.target.value })} />
        </>
      ),
    },
    {
      title: 'Where to send',
      row: 1,
      col: 2,
      body: (
        <>
          <SelectField label="Address Type" required options={addressOptions} value={form.address} error={err('address')} onChange={(e) => setAddress(e.target.value)} />
          <SelectField label="Gateway" required options={gatewayOptions(form.address)} value={form.gateway} error={err('gateway')} onChange={(e) => set({ gateway: e.target.value })} />
        </>
      ),
    },
    {
      title: 'What to do',
      row: 2,
      col: 1,
      body: (
        <>
          <div className="form-section__full snd-what">
          <div className="snd-checks">
            <Checkbox label="Save to database" checked={form.save} onChange={(e) => set({ save: e.target.checked })} />
            <Checkbox label="Send the message" checked={form.send} onChange={(e) => set({ send: e.target.checked })} />
          </div>
          <div className={`snd-checks snd-checks--by${form.send ? '' : ' is-off'}`}>
            <Checkbox label="Send By Method" disabled={!form.send} checked={form.send && form.byMethod} onChange={(e) => set({ byMethod: e.target.checked })} />
            <Checkbox label="Send By Gateway" disabled={!form.send} checked={form.send && form.byGateway} onChange={(e) => set({ byGateway: e.target.checked })} />
            <Checkbox label="Send By JMS" disabled={!form.send} checked={form.send && form.byJms} onChange={(e) => set({ byJms: e.target.checked, jms: e.target.checked ? form.jms || JMS_QUEUES[0] : '' })} />
          </div>
          {err('sendBy') && <p className="snd-error">{err('sendBy')}</p>}
          </div>
            <SelectField label="JMS Name" options={JMS_QUEUES} placeholder="Not used" disabled={!(form.send && form.byJms)} value={form.send && form.byJms ? form.jms : ''} error={err('jms')} onChange={(e) => set({ jms: e.target.value })} />
            <div className="snd-adapter">
              <span className="snd-adapter__label">
                Resolved sender adapter
                <AdapterRules />
              </span>
              <span className="snd-adapter__value">{form.send ? adapter || '—' : 'Not sent'}</span>
              {form.send && adapter && (registered ? (
                <span className="snd-ok"><CheckCircle2 size={14} /> Adapter found and registered</span>
              ) : (
                <span className="snd-bad"><XCircle size={14} /> {err('adapter') ?? VALIDATION.noAdapter(adapter)}</span>
              ))}
            </div>
        </>
      ),
    },
    {
      title: 'Delivery behaviour',
      row: 2,
      col: 2,
      body: (
        <>
          <SelectField label="Dispatch Mode" required options={DISPATCH_MODES} value={form.dispatch} error={err('dispatch')} onChange={(e) => set({ dispatch: e.target.value, batchTime: e.target.value === 'Batch' ? form.batchTime || '18:00' : '' })} />
          <TextField label="Batch Time (UTC)" type="time" required={form.dispatch === 'Batch'} disabled={form.dispatch !== 'Batch'} value={form.dispatch === 'Batch' ? form.batchTime : ''} error={err('batchTime')} onChange={(e) => set({ batchTime: e.target.value })} />
          <TextField label="Retry Attempts" type="number" min="0" required value={form.retries} error={err('retries')} onChange={(e) => set({ retries: e.target.value === '' ? '' : Number(e.target.value) })} />
          <TextField label="Retry Interval (min)" type="number" min="1" required value={form.interval} error={err('interval')} onChange={(e) => set({ interval: e.target.value === '' ? '' : Number(e.target.value) })} />
          <div className="form-section__full">
            <Checkbox label="Apply payment cut-off times (value-date to next business day if missed)" checked={form.cutoff} onChange={(e) => set({ cutoff: e.target.checked })} />
          </div>
          <TextField label="Config Id" readOnly value={configId ?? '—'} />
        </>
      ),
    },
  ];
}

// §6.8 "How the sender adapter is found", behind an ⓘ so it doesn't crowd the form
function AdapterRules() {
  return (
    <span className="snd-tip" tabIndex={0} aria-label="How the sender adapter is found">
      <Info size={13} />
      <span className="snd-tip__card" role="tooltip">
        <b>How the sender adapter is found</b>
        <table>
          <tbody>
            <tr><td>Method</td><td>&lt;AddressType&gt;Sender</td></tr>
            <tr><td>Gateway</td><td>Gateway&lt;Gateway&gt;Sender</td></tr>
            <tr><td>Method + Gateway</td><td>&lt;AddressType&gt;Gateway&lt;Gateway&gt;Sender</td></tr>
            <tr><td>JMS</td><td>GatewayJMSSender (queue from JMS Name)</td></tr>
          </tbody>
        </table>
      </span>
    </span>
  );
}

// what a request carries: only the fields the screen edits
const payloadOf = (f) => {
  const p = { ...blankSender(), ...f };
  if (!p.send) Object.assign(p, { byMethod: false, byGateway: false, byJms: false, jms: '' });
  if (!p.byJms) p.jms = '';
  if (p.dispatch !== 'Batch') p.batchTime = '';
  const keys = Object.keys(blankSender());
  return Object.fromEntries(keys.map((k) => [k, p[k]]));
};
const labelOf = (s) => `Config ${s.id} · ${s.kind} · ${s.address}/${s.gateway}`;

/* ---------- dialogs ---------- */
function ReasonModal({ open, title, confirmLabel = 'Submit for approval', children, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (open) {
      setReason('');
      setTried(false);
    }
  }, [open]);
  if (!open) return null;
  return (
    <Modal
      open
      size="md"
      title={title}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={() => (setTried(true), reason.trim() && onConfirm(reason.trim()))}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      <TextAreaField label="Reason" required rows={3} maxLength={250} value={reason} error={tried && !reason.trim() ? VALIDATION.required('Reason') : undefined} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

function CopyModal({ open, sender, onClose, onConfirm }) {
  const [product, setProduct] = useState('');
  const [inactive, setInactive] = useState(true);
  useEffect(() => {
    if (open && sender) {
      setProduct(PRODUCT_TYPES.find((p) => p.value !== sender.product && p.level === 'product')?.value ?? '');
      setInactive(true);
    }
  }, [open, sender]);
  if (!open || !sender) return null;
  return (
    <ReasonModal open title="Copy Sender Set-up" confirmLabel="Copy" onClose={onClose} onConfirm={(reason) => product && onConfirm({ product, inactive, reason })}>
      <dl className="snd-source">
        <dt>Source configuration</dt>
        <dd>
          Config Id <b>{sender.id}</b> · {sender.kind} · {productLabel(sender.product)} · {sender.address} / {sender.gateway}
        </dd>
      </dl>
      <SelectField label="Another Product Type" required options={PRODUCT_TYPES.filter((p) => p.value !== sender.product)} value={product} onChange={(e) => setProduct(e.target.value)} />
      <Checkbox label="Create the copy as Inactive (recommended)" checked={inactive} onChange={(e) => setInactive(e.target.checked)} />
    </ReasonModal>
  );
}

function DeleteModal({ open, sender, onClose, onDeactivate, onDelete }) {
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (open) {
      setReason('');
      setTried(false);
    }
  }, [open]);
  if (!open || !sender) return null;
  const used = (sender.usage?.sent ?? 0) > 0;
  const go = (fn) => {
    setTried(true);
    if (reason.trim()) fn(reason.trim());
  };
  return (
    <Modal
      open
      size="md"
      title="Delete Sender Set-up"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          {!sender.inactive && (
            <Button variant={used ? 'primary' : 'neutral'} block={false} onClick={() => go(onDeactivate)}>
              Deactivate instead
            </Button>
          )}
          <Button variant="neutral" block={false} className="snd-danger" disabled={!reason.trim()} onClick={() => go(onDelete)}>
            Delete (needs approval)
          </Button>
        </>
      }
    >
      {used && (
        <div className="snd-warn">
          <AlertTriangle size={16} />
          <div>
            <b>This configuration has already sent messages</b>
            <span>Deleting cannot be undone. To stop sending, deactivate it instead.</span>
          </div>
        </div>
      )}
      <dl className="snd-usage">
        <div><dt>Config Id</dt><dd>{sender.id}</dd></div>
        <div><dt>Messages sent</dt><dd>{(sender.usage?.sent ?? 0).toLocaleString('en-US')}</dd></div>
        <div><dt>First used</dt><dd>{sender.usage?.first ? fmtStamp(sender.usage.first).split(' · ')[0] : '—'}</dd></div>
        <div><dt>Last used</dt><dd>{sender.usage?.last ? fmtStamp(sender.usage.last).split(' · ')[0] : '—'}</dd></div>
      </dl>
      <TextAreaField label="Reason for deletion" required rows={3} maxLength={250} value={reason} error={tried && !reason.trim() ? VALIDATION.deleteReason : undefined} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

// send a request and say so (the stub of changeRequests.js may still return null)
function useSubmit() {
  const toast = useToast();
  return (req) => {
    const out = submitRequest({ kind: 'sender', ...req });
    if (out?.error) toast(out.error);
    else toast(out?.id ? `Request ${out.id} sent for approval. It applies after a Checker approves it.` : 'Sent for approval. It applies after a Checker approves it.');
    return out;
  };
}

// the next free Config Id, counting New and Copy requests still waiting
function useNextId() {
  const requests = useChangeRequests();
  return () => {
    const waiting = (requests ?? []).filter((r) => r.kind === 'sender' && ['New', 'Copy'].includes(r.type) && r.status === 'PENDING').map((r) => Number(r.targetId) || 0);
    return String(Math.max(Number(nextSenderId()) - 1, ...waiting) + 1);
  };
}

/* ---------- list ---------- */
export function SenderSetupListPage() {
  const senders = useSenders();
  const requests = useChangeRequests() ?? [];
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [f, setF] = useState({ status: ALL, kind: ALL, product: ALL, gateway: ALL });

  // New and Copy requests not yet approved show as greyed rows that open the request
  const waiting = requests
    .filter((r) => r.kind === 'sender' && ['New', 'Copy'].includes(r.type) && r.status === 'PENDING')
    .map((r) => ({ ...blankSender(), ...r.payload, id: String(r.targetId), request: r.id, waiting: true }));
  const rows = [...senders, ...waiting];
  const needle = q.trim().toLowerCase();
  const shown = rows.filter(
    (s) =>
      (!needle || `${s.id} ${s.kind} ${productLabel(s.product)} ${s.address} ${s.gateway} ${adapterOf(s)}`.toLowerCase().includes(needle)) &&
      (f.status === ALL || s.status === f.status) &&
      (f.kind === ALL || s.kind === f.kind) &&
      (f.product === ALL || s.product === f.product) &&
      (f.gateway === ALL || s.gateway === f.gateway)
  );
  const rowStatus = (s) => (s.waiting ? 'PENDING APPROVAL' : statusOf(s));

  const columns = [
    { key: 'id', header: 'Config Id', sortable: true, render: (s) => <b className="snd-id">{s.id}</b> },
    { key: 'status', header: 'Message Status', render: (s) => <span className="snd-mono">{s.status}</span> },
    { key: 'kind', header: 'Advice Type', sortable: true, render: (s) => <span className="snd-mono">{s.kind}</span> },
    { key: 'product', header: 'Product', render: (s) => productLabel(s.product) },
    { key: 'where', header: 'Address / Gateway', render: (s) => `${s.address} / ${s.gateway}` },
    { key: 'adapter', header: 'Sender adapter', render: (s) => <span className="snd-mono">{s.send ? adapterOf(s) || '—' : 'Not sent'}</span> },
    { key: 'dispatch', header: 'Dispatch', render: (s) => dispatchText(s) },
    { key: 'retry', header: 'Retry', render: (s) => retryText(s) },
    { key: 'state', header: 'Status', render: (s) => <SndSetupStatus status={rowStatus(s)} /> },
  ];

  return (
    <div className="msg-page snd-page">
      <PageHeader
        title="Sender Set-up"
        actions={
          <Button block={false} onClick={() => navigate(NEW_PATH)}>
            <Plus size={16} />
            New Sender Set-up
          </Button>
        }
      />
      <Panel title="Sender Configurations" count={shown.length}>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search Config Id, advice type, gateway or adapter…"
          filters={[
            { key: 'status', label: 'Message Status', value: f.status, options: [...new Set(rows.map((s) => s.status))], onChange: (v) => setF((x) => ({ ...x, status: v })) },
            { key: 'kind', label: 'Advice Type', value: f.kind, options: [...new Set(rows.map((s) => s.kind))].sort(), onChange: (v) => setF((x) => ({ ...x, kind: v })) },
            { key: 'product', label: 'Product Type', value: f.product, options: [...new Set(rows.map((s) => s.product))].map((v) => ({ value: v, label: productLabel(v) })), onChange: (v) => setF((x) => ({ ...x, product: v })) },
            { key: 'gateway', label: 'Gateway', value: f.gateway, options: [...new Set(rows.map((s) => s.gateway))].sort(), onChange: (v) => setF((x) => ({ ...x, gateway: v })) },
          ]}
        />
        <DataTable
          compact
          pageSize={10}
          rows={shown}
          columns={columns}
          rowClass={(s) => (s.waiting || s.inactive ? 'row-muted snd-row-muted' : '')}
          onRowClick={(s) => navigate(s.waiting ? requestPath(s.request) : senderPath(s.id))}
          empty={<EmptyState icon={SearchX} title="No matching sender configurations" description="Try a different search, or clear the filters." />}
        />
      </Panel>
    </div>
  );
}

/* ---------- new ---------- */
export function SenderSetupFormPage() {
  const navigate = useNavigate();
  const setups = useSetups() ?? [];
  const nextId = useNextId();
  const submit = useSubmit();
  const { wide, toggle } = useWideLayout();
  const initial = useMemo(() => ({ ...blankSender(), cutoff: true }), []);
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState(false);
  const set = (p) => setForm((x) => ({ ...x, ...p }));
  const errors = validate(form, setups);
  const err = (k) => (tried ? errors[k] : undefined);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const { leave, dialog: unsaved } = useUnsavedChanges(dirty && !asking, { title: VALIDATION.unsaved, description: 'Your new sender set-up hasn’t been sent for approval.' });

  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    setAsking(true);
  };
  const confirm = (reason) => {
    const id = nextId();
    const payload = payloadOf(form);
    submit({ type: 'New', targetId: id, targetLabel: labelOf({ id, ...payload }), reason, changes: diffSender(null, payload), payload });
    setAsking(false);
    navigate(SENDERS_BASE, { replace: true });
  };

  return (
    <div className="msg-page snd-page">
      <PageHeader backTo={SENDERS_BASE} title="New Sender Set-up" actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required · Changes apply only after a Checker approves them
          </>
        }
        actions={<FormButtons ready={Object.keys(errors).length === 0} submitLabel="Submit for approval" onCancel={() => leave(SENDERS_BASE)} />}
      >
        {senderBlocks({ form, set, err, configId: 'Created on first save' }).map((b) => (
          <FormSection key={b.title} row={b.row} col={b.col} title={b.title} fold={false}>
            {b.body}
          </FormSection>
        ))}
      </FormLayout>
      <ReasonModal open={asking} title="Submit for approval" onClose={() => setAsking(false)} onConfirm={confirm} />
      {unsaved}
    </div>
  );
}

/* ---------- record ---------- */
export function SenderSetupPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const senders = useSenders();
  useChangeRequests();
  const setups = useSetups() ?? [];
  const audit = useAuditTrail('sender', id) ?? [];
  const submit = useSubmit();
  const nextId = useNextId();
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);
  const [tried, setTried] = useState(false);
  const [dialog, setDialog] = useState(null); // 'update' | 'toggle' | 'copy' | 'delete'
  const sender = senders.find((s) => s.id === id);
  useEffect(() => setForm(null), [id]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return senders.filter((x) => !s || `${x.id} ${x.kind} ${x.address} ${x.gateway}`.toLowerCase().includes(s));
  }, [senders, q]);

  if (!sender) {
    return (
      <div className="msg-page country-page snd-page">
        <PageHeader backTo={SENDERS_BASE} title="Sender Set-up" />
        <Panel>
          <EmptyState icon={SearchX} title="Sender set-up not found" description="It may have been deleted. Go back to Sender Set-up to pick another." />
        </Panel>
      </div>
    );
  }

  const status = statusOf(sender);
  const pending = pendingOf(sender);
  const pendingReq = pending ? (typeof pending === 'object' ? pending : findRequest?.(pending)) : null;
  const locked = Boolean(pending);
  const editing = Boolean(form);
  const set = (p) => setForm((x) => ({ ...x, ...p }));
  const errors = editing ? validate(form, setups) : {};
  const err = (k) => (tried ? errors[k] : undefined);
  const adapter = adapterOf(sender);
  const defs = matchingSetups(setups, sender);
  const trail = [...(sender.history ?? []), ...audit].sort((a, b) => (a.at < b.at ? 1 : -1));

  const startEdit = () => {
    setForm(payloadOf(sender));
    setTried(false);
  };
  const saveEdit = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    if (!diffSender(sender, payloadOf(form)).length) {
      setForm(null);
      return;
    }
    setDialog('update');
  };
  const lockedTitle = locked ? 'A change is waiting for approval.' : undefined;

  const send = {
    update: (reason) => {
      const payload = payloadOf(form);
      submit({ type: 'Update', targetId: sender.id, targetLabel: labelOf(sender), reason, changes: diffSender(sender, payload), payload });
      setForm(null);
    },
    toggle: (reason) =>
      submit({ type: 'Deactivate', targetId: sender.id, targetLabel: labelOf(sender), reason, changes: [{ field: 'Inactive', from: yesNo(sender.inactive), to: yesNo(!sender.inactive) }], payload: { inactive: !sender.inactive } }),
    copy: ({ product, inactive, reason }) => {
      const newId = nextId();
      const payload = { ...payloadOf(sender), product, inactive, copiedFrom: sender.id };
      submit({ type: 'Copy', targetId: newId, targetLabel: labelOf({ ...payload, id: newId }), reason, changes: [{ field: 'Product Type', from: productLabel(sender.product), to: productLabel(product) }, { field: 'Inactive', from: '—', to: yesNo(inactive) }], payload });
    },
    deactivate: (reason) => submit({ type: 'Deactivate', targetId: sender.id, targetLabel: labelOf(sender), reason, changes: [{ field: 'Inactive', from: 'No', to: 'Yes' }], payload: { inactive: true } }),
    remove: (reason) => submit({ type: 'Delete', targetId: sender.id, targetLabel: labelOf(sender), reason, changes: [{ field: 'Set-up', from: labelOf(sender), to: 'Deleted' }], payload: {} }),
  };
  const close = () => setDialog(null);

  return (
    <div className="msg-page country-page snd-page">
      <PageHeader
        backTo={SENDERS_BASE}
        title={
          <span className="page-header__title-combo">
            Sender Set-up
            <IconButton label="New Sender Set-up" variant="ghost" className="page-header__title-add" onClick={() => navigate(NEW_PATH)}>
              <Plus size={16} />
            </IconButton>
          </span>
        }
        actions={
          editing ? (
            <div className="country-actions">
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setForm(null)}>
                Cancel
              </Button>
              <Button block={false} className="btn--sm" onClick={saveEdit}>
                Submit for approval
              </Button>
            </div>
          ) : (
            <div className="country-actions">
              <Button block={false} className="btn--sm" disabled={locked} title={lockedTitle} onClick={startEdit}>
                <Pencil size={14} />
                Edit
              </Button>
              <Button block={false} variant="neutral" className="btn--sm" disabled={locked} title={lockedTitle} onClick={() => setDialog('copy')}>
                <Copy size={14} />
                Copy
              </Button>
              <Button block={false} variant="neutral" className="btn--sm" disabled={locked} title={lockedTitle} onClick={() => setDialog('toggle')}>
                {sender.inactive ? <RotateCcw size={14} /> : <Power size={14} />}
                {sender.inactive ? 'Activate' : 'Deactivate'}
              </Button>
            </div>
          )
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Sender configurations">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search Config Id or advice type…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((s) => {
              const current = s.id === sender.id;
              return (
                <li key={s.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}${s.inactive ? ' is-muted' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(senderPath(s.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">
                        {s.id} · {s.kind}
                      </span>
                    </span>
                    <span className="picker__subtitle">
                      {s.address} / {s.gateway} · {dispatchText(s)}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={sender.id}>
          {editing ? (
            senderBlocks({ form, set, err, configId: sender.id }).map((b) => (
              <DetailSection key={b.title} title={b.title}>
                <div className="country-edit snd-edit">{b.body}</div>
              </DetailSection>
            ))
          ) : (
            <>
              <RecordHero
                visual={<SendToBack size={26} strokeWidth={1.7} />}
                tag={sender.id}
                title={sender.kind}
                subtitle={`${productLabel(sender.product)} · ${sender.address} / ${sender.gateway} · ${dispatchText(sender)}`}
                badge={<SndSetupStatus status={status} />}
              />
              {locked && (
                <div className="snd-locked">
                  <Lock size={15} />
                  <span>
                    {pendingReq?.id ? <>Request <b>{pendingReq.id}</b> ({pendingReq.type}) is waiting for a Checker. </> : 'A change is waiting for a Checker. '}
                    This set-up is locked until it is decided.
                  </span>
                  {pendingReq?.id && <Link to={requestPath(pendingReq.id)}>Open request</Link>}
                </div>
              )}
              <FactCards
                facts={[
                  { label: 'Sender adapter', value: sender.send ? adapter || '—' : 'Not sent' },
                  { label: 'Dispatch', value: dispatchText(sender) },
                  { label: 'Retry', value: retryText(sender) },
                  { label: 'Messages sent', value: (sender.usage?.sent ?? 0).toLocaleString('en-US') },
                ]}
              />
              <DetailSection
                title="When to send"
                fields={[
                  ['Message Status', sender.status],
                  ['Advice Type', sender.kind],
                  ['Product Type', productLabel(sender.product)],
                  ['Static Data Filter', sender.sdFilter ? `${sender.sdFilter} — ${SD_FILTERS.find((x) => x.value === sender.sdFilter)?.rule ?? ''}` : 'None'],
                ]}
              />
              <DetailSection
                title="Where to send"
                fields={[
                  ['Address Type', sender.address],
                  ['Gateway', sender.gateway],
                  ['Contact must have', COMPATIBILITY.find((r) => r.address === sender.address)?.contact ?? '—'],
                  ['Message definitions', setups.length ? (defs.length ? defs.map((d) => `Set-up ${d.id}`).join(', ') : 'None — copy the definition in Message Set-up') : '—'],
                ]}
              />
              <DetailSection
                title="What to do"
                fields={[
                  ['Save to database', yesNo(sender.save)],
                  ['Send the message', yesNo(sender.send)],
                  ['Send By', sendByText(sender)],
                  ['JMS Name', sender.byJms ? sender.jms : 'Not used'],
                  ['Resolved sender adapter', sender.send ? (
                    <span className="snd-adapter-cell">
                      <span className="snd-mono">{adapter || '—'}</span>
                      {adapter && (adapterRegistered(adapter) ? <span className="snd-ok"><CheckCircle2 size={13} /> Registered</span> : <span className="snd-bad"><XCircle size={13} /> Not registered</span>)}
                    </span>
                  ) : 'Not sent', { span: 2 }],
                ]}
              />
              <DetailSection
                title="Delivery behaviour"
                fields={[
                  ['Dispatch Mode', sender.dispatch],
                  ['Batch Time (UTC)', sender.dispatch === 'Batch' ? sender.batchTime : '—'],
                  ['Retry Attempts', String(sender.retries)],
                  ['Retry Interval', `${sender.interval} min`],
                  ['After the last failure', 'Failed queue · Operations alerted within 60 s', { span: 2 }],
                  ['Payment cut-off times', sender.cutoff ? 'Applied · value-dated to the next business day if the RTGS, CLS or CHIPS cut-off is missed' : 'Not applied', { span: 2 }],
                ]}
              />
              {sender.lastApproved && (
                <p className="snd-approved">
                  Last change approved by <b>{sender.lastApproved.by}</b> on {fmtStamp(sender.lastApproved.at)} (Request {sender.lastApproved.request}).
                </p>
              )}
              <DetailSection title="Audit trail" actions={<span className="snd-readonly">Read only</span>}>
                <DataTable
                  compact
                  pageSize={8}
                  rows={trail.map((t, i) => ({ ...t, id: `${t.request}-${t.action}-${t.field}-${i}` }))}
                  columns={[
                    { key: 'at', header: 'Date / time (UTC)', render: (t) => <span className="snd-mono">{utc(t.at)}</span> },
                    { key: 'user', header: 'User' },
                    { key: 'action', header: 'Action', render: (t) => <span className="snd-action">{t.action}</span> },
                    { key: 'field', header: 'Field' },
                    { key: 'from', header: 'Old value' },
                    { key: 'to', header: 'New value' },
                  ]}
                  empty={<EmptyState icon={SearchX} title="No changes recorded" />}
                />
              </DetailSection>
              <section className="country-danger">
                <div>
                  <b>Delete this sender set-up</b>
                  <small>{(sender.usage?.sent ?? 0) > 0 ? 'It has sent messages, so Deactivate is offered first.' : 'Needs a reason and a Checker’s approval.'}</small>
                </div>
                <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" disabled={locked} title={lockedTitle} onClick={() => setDialog('delete')}>
                  <Trash2 size={14} />
                  Delete
                </Button>
              </section>
            </>
          )}
        </div>
      </div>

      <ReasonModal open={dialog === 'update'} title="Submit for approval" onClose={close} onConfirm={(r) => (send.update(r), close())}>
        <ul className="snd-changes">
          {editing &&
            diffSender(sender, payloadOf(form)).map((c) => (
              <li key={c.field}>
                <span>{c.field}</span>
                <s>{c.from}</s>
                <b>{c.to}</b>
              </li>
            ))}
        </ul>
      </ReasonModal>
      <ReasonModal open={dialog === 'toggle'} title={sender.inactive ? 'Activate Sender Set-up' : 'Deactivate Sender Set-up'} onClose={close} onConfirm={(r) => (send.toggle(r), close())} />
      <CopyModal open={dialog === 'copy'} sender={sender} onClose={close} onConfirm={(c) => (send.copy(c), close())} />
      <DeleteModal open={dialog === 'delete'} sender={sender} onClose={close} onDeactivate={(r) => (send.deactivate(r), close())} onDelete={(r) => (send.remove(r), close())} />
    </div>
  );
}

