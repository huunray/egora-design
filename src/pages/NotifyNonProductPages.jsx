import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pencil, Plus, Power, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import DetailSection from '../components/DetailSection.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import RichTextEditor from '../components/RichTextEditor.jsx';
import { ChannelChip, MessagePreview } from '../components/NotifyShared.jsx';
import { Choice, FormFoot, LivePreview, StateTag, Tiles, methodOptions, rowMenu, sn, useResult } from '../components/NotifyFlowBits.jsx';
import { CHANNELS, TEMPLATE_CHANNELS, channelLabel } from '../data/notifications/config.js';
import { addDays, placeholdersIn } from '../data/notifications/engine.js';
import { isBlank } from '../data/notifications/richtext.js';
import { NP_FIELDS, NP_TYPES, notifyActions, notifyPath, npData, plain, useNotify } from '../data/notifications/store.js';
import { formatDate } from '../utils/format.js';
import './NotifyFlow.css';

/* Notifications › Non-Product Templates (NOTIFICATIONS.md §13): messages about users, not deals. */

const readable = (t) => String(t ?? '').replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => `\${${NP_FIELDS.find((f) => f.key === k)?.label ?? k}}`);
const statusOf = (t) => (t.pending ? 'Waiting for approval' : t.status === 'ACTIVE' ? 'Active' : 'Inactive');

export function NotifyNonProductPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const result = useResult();
  const [q, setQ] = useState('');
  const [method, setMethod] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [ask, setAsk] = useState(null);
  const rows = useMemo(() => s.nonProduct.filter((t) => (method === ALL || t.method === method) && (status === ALL || statusOf(t) === status) && (!q.trim() || `${t.templateType} ${t.description} ${t.subject} ${plain(t.body)}`.toLowerCase().includes(q.trim().toLowerCase()))), [s.nonProduct, q, method, status]);
  const off = ask?.status === 'ACTIVE';
  return (
    <div className="nfl-page">
      <PageHeader
        title="Non-Product Templates"
        actions={
          <Button block={false} onClick={() => navigate(notifyPath.newNonProduct)}>
            <Plus size={16} />
            New Template
          </Button>
        }
      />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search template type, subject or message"
          filters={[
            { key: 'm', label: 'Delivery', value: method, options: methodOptions().map(({ value, label }) => ({ value, label })), onChange: setMethod },
            { key: 's', label: 'Status', value: status, options: ['Active', 'Inactive', 'Waiting for approval'], onChange: setStatus },
          ]}
        />
        <DataTable
          pageSize={10}
          rows={rows}
          onRowClick={(t) => !t.pending && navigate(notifyPath.editNonProduct(t.id))}
          empty={<EmptyState icon={SearchX} title="No templates match" />}
          columns={[
            sn,
            { key: 'templateType', header: 'Template Type', sortable: true, render: (t) => <b className="nfl-strong">{t.templateType}</b> },
            { key: 'method', header: 'Delivery Method', render: (t) => <ChannelChip channel={t.method} /> },
            { key: 'subject', header: 'Subject or Message', wrap: true, render: (t) => readable(t.subject || plain(t.body)) },
            { key: 'effective', header: 'Effective Date', sortable: true, render: (t) => formatDate(t.effective) },
            { key: 'status', header: 'Status', render: (t) => <StateTag state={statusOf(t)} /> },
            rowMenu((t) => t.templateType, (t) => [
              { label: 'Edit', icon: Pencil, disabled: Boolean(t.pending), disabledReason: 'Waiting for approval', onClick: () => navigate(notifyPath.editNonProduct(t.id)) },
              { label: t.status === 'ACTIVE' ? 'Deactivate' : 'Activate', icon: Power, danger: t.status === 'ACTIVE', disabled: Boolean(t.pending), disabledReason: 'Waiting for approval', onClick: () => setAsk(t) },
            ]),
          ]}
        />
      </Panel>
      <Modal
        open={Boolean(ask)}
        size="sm"
        tone={off ? 'danger' : undefined}
        title={`${off ? 'Deactivate' : 'Activate'} ${ask?.templateType} by ${ask ? channelLabel(ask.method) : ''}?`}
        onClose={() => setAsk(null)}
        actions={
          <>
            <Button block={false} variant="neutral" onClick={() => setAsk(null)}>
              Cancel
            </Button>
            <Button block={false} variant={off ? 'danger' : undefined} onClick={() => result(notifyActions.submitNonProduct({ id: ask.id, status: off ? 'INACTIVE' : 'ACTIVE' }, 'STATUS'), 'Submitted. The approval is in Home › My Work.') && setAsk(null)}>
              Submit for Approval
            </Button>
          </>
        }
      />
    </div>
  );
}

export function NotifyNonProductFormPage() {
  const s = useNotify();
  const { id } = useParams();
  const old = id ? s.nonProduct.find((t) => t.id === id) : null;
  if (id && (!old || old.pending)) {
    return (
      <div className="nfl-page">
        <PageHeader backTo={notifyPath.nonProduct} title="Non-Product Template" />
        <Panel>
          <EmptyState icon={SearchX} title={old ? 'A change to this is waiting for approval' : 'Template not found'} />
        </Panel>
      </div>
    );
  }
  return <Form key={id ?? 'new'} s={s} old={old} />;
}
function Form({ s, old }) {
  const navigate = useNavigate();
  const result = useResult();
  const [f, setF] = useState(() => old ?? { templateType: 'Rates uploaded', description: 'Sent when the day’s rates are uploaded', method: 'INAPP', subject: 'Rates for {{today}} are uploaded', body: '<p>The rates for {{branch.name}} are ready.</p>', effective: addDays(s.today, 1), status: 'ACTIVE' });
  const [tried, setTried] = useState(false);
  const [device, setDevice] = useState('desktop');
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const needSubject = ['EMAIL', 'PRINT', 'INAPP'].includes(f.method);
  const unknown = placeholdersIn(`${f.subject} ${f.body}`).some((k) => !NP_FIELDS.some((x) => x.key === k));
  const errors = {
    templateType: !f.templateType ? 'Choose the template type.' : !old && s.nonProduct.some((t) => t.templateType === f.templateType && t.method === f.method) ? `${f.templateType} already has a ${channelLabel(f.method)} template.` : null,
    subject: needSubject && !f.subject.trim() ? (f.method === 'INAPP' ? 'Enter the alert title.' : 'Enter the subject.') : null,
    body: isBlank(f.body) ? 'Write the message.' : unknown ? 'Some fields are not available here.' : f.method === 'INAPP' && plain(f.body).length > 250 ? 'Keep the alert to 250 characters.' : null,
    effective: f.effective ? null : 'Enter the effective date.',
  };
  const err = (k) => (tried ? errors[k] : undefined);
  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    const { pending: _p, isNew: _n, ...spec } = f;
    if (result(notifyActions.submitNonProduct(spec), 'Submitted. The approval is in Home › My Work.')) navigate(notifyPath.nonProduct);
  };
  const rich = ['EMAIL', 'PRINT'].includes(f.method);
  return (
    <div className="nfl-page">
      <PageHeader backTo={notifyPath.nonProduct} title={old ? 'Edit Non-Product Template' : 'New Non-Product Template'} />
      <div className="ntt-split">
        <form className="ntt-split__main" onSubmit={submit} noValidate>
          <DetailSection title="Template Details">
            <div className="ntt-grid">
              <SelectField label="Template Type" required disabled={Boolean(old)} options={NP_TYPES} value={f.templateType} error={err('templateType')} onChange={(e) => set({ templateType: e.target.value })} />
              <TextField label="Description" value={f.description} onChange={(e) => set({ description: e.target.value })} />
              <Tiles single label="Delivery Method" required options={methodOptions(old ? [f.method] : TEMPLATE_CHANNELS)} value={f.method} onChange={(method) => set({ method })} />
            </div>
          </DetailSection>
          <DetailSection title={CHANNELS[f.method].label}>
            <div className="nfl-stack">
              {needSubject && <RichTextEditor key={`s${f.method}`} id="nfl-np-s" singleLine label={f.method === 'INAPP' ? 'Alert Title' : 'Subject'} required fields={NP_FIELDS} value={f.subject} error={err('subject')} onChange={(subject) => setF((x) => ({ ...x, subject }))} />}
              <RichTextEditor key={`b${f.method}`} id="nfl-np-b" label="Message" required fields={NP_FIELDS} tools={rich ? 'full' : 'plain'} value={f.body} error={err('body')} minRows={rich ? 8 : 4} onChange={(body) => setF((x) => ({ ...x, body }))} />
            </div>
          </DetailSection>
          <DetailSection title="Control Information">
            <div className="ntt-grid">
              <TextField label="Effective Date" type="date" required value={f.effective} error={err('effective')} onChange={(e) => set({ effective: e.target.value })} />
              <Choice label="Status" value={f.status} onChange={(status) => set({ status })} options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} />
            </div>
          </DetailSection>
          <FormFoot back={notifyPath.nonProduct} />
        </form>
        <LivePreview device={device} setDevice={f.method === 'EMAIL' ? setDevice : undefined}>
          <MessagePreview channel={f.method} device={device} brand={s.brand} data={{ ...npData(), 'counterparty.name': 'Pamela Ogochukwu' }} template={{ name: f.templateType, variants: { [f.method]: { subject: f.subject, title: f.subject, body: f.body, delivery: 'DISPATCH' } } }} />
        </LivePreview>
      </div>
    </div>
  );
}
