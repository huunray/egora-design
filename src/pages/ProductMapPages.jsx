import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Info, MoreVertical, Pencil, Plus, Power, PowerOff, Route, SearchX, Undo2, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import Drawer from '../components/Drawer.jsx';
import Callout from '../components/Callout.jsx';
import Checkbox from '../components/Checkbox.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import LookupField from '../components/LookupField.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import { MESSAGING_HOME, sectionOf } from '../config/messaging.js';
import { BRANCHES } from '../data/accounts.js';
import { activeEntities } from '../data/legalEntities.js';
import { PEOPLE, fmtDay, fmtStamp, messageName } from '../data/messaging/common.js';
import {
  ANY_DEAL,
  MAP_TYPE_OPTIONS,
  SWIFT_CUSTOMER,
  changeLines,
  decideMapChange,
  findMapChange,
  findProductMap,
  mapStatus,
  mapTitle,
  submitMapChange,
  targetCategory,
  targetName,
  useProductMapChanges,
  useProductMaps,
  validateMap,
} from '../data/messaging/productMap.js';
import '../data/messaging/productMapLookups.jsx';
import './MessagingPages.css';
import './ProductMap.css';

const SECTION = sectionOf('product-map');
const BASE = SECTION.to;
const STATUSES = ['Active', 'Inactive', 'Waiting for approval'];

// a title with its ⓘ explainer as a tooltip (never pushes the layout)
export const TitleInfo = ({ children, info }) => (
  <span className="page-header__title-combo msg-title">
    {children}
    <span className="msg-info" title={info} aria-label={info} tabIndex={0}>
      <Info size={15} strokeWidth={1.8} />
    </span>
  </span>
);

// a field label with an ⓘ whose tooltip explains it
export const FieldInfo = ({ label, info }) => (
  <span className="msg-label">
    {label}
    <span className="msg-info msg-info--sm" title={info} aria-label={info}>
      <Info size={13} strokeWidth={1.8} />
    </span>
  </span>
);

// "Submitted for approval … It is in My Work for approval."
const submittedToast = (toast, change) => toast(`${change.id} · ${change.action} · ${mapTitle(change.after)}. It is in My Work for approval.`, { title: 'Submitted for approval' });

/* ---------- list (spec §6.1) ---------- */

export function ProductMapListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const rows = useProductMaps();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(ALL);
  const [toggling, setToggling] = useState(null); // a row being activated or deactivated
  const reviewId = params.get('review');

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (status === ALL || mapStatus(r) === status) &&
        (!s || `${r.messageType} ${messageName(r.messageType)} ${targetName(r.product)} ${r.productCategory} ${r.customer} ${r.customerCode} ${r.homeBranch} ${r.servicingBranch}`.toLowerCase().includes(s))
    );
  }, [rows, q, status]);

  const waitingReason = 'Waiting for approval: wait for this change to be decided.';
  const columns = [
    { key: 'sn', header: 'S/N', width: 48, render: (_, i) => <span className="muted">{i + 1}</span>, sortable: false },
    {
      key: 'messageType',
      header: 'Message Type',
      wrap: true,
      render: (r) => (
        <span className="msg-two msg-two--narrow">
          <b>{r.messageType}</b>
          <small>{messageName(r.messageType)}</small>
        </span>
      ),
    },
    {
      key: 'product',
      header: 'Product',
      wrap: true,
      sortValue: (r) => targetName(r.product),
      render: (r) => (
        <span className="msg-two">
          <span>{targetName(r.product)}</span>
          <small>{r.productCategory}</small>
        </span>
      ),
    },
    { key: 'customer', header: 'Customer', render: (r) => <span className="msg-wrap">{r.customer}</span> },
    { key: 'servicingBranch', header: 'Servicing Branch', wrap: true },
    { key: 'effectiveDate', header: 'Effective Date', render: (r) => fmtDay(r.effectiveDate) },
    { key: 'status', header: 'Status', sortValue: mapStatus, render: (r) => <StatusPill status={mapStatus(r)} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Action</span>,
      width: 44,
      align: 'right',
      sortable: false,
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${mapTitle(r)}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'Edit', icon: Pencil, disabled: Boolean(r.pendingId), disabledReason: waitingReason, onClick: () => navigate(`${BASE}/${r.id}/edit`) },
              r.status === 'Active'
                ? { label: 'Deactivate', icon: PowerOff, danger: true, disabled: Boolean(r.pendingId), disabledReason: waitingReason, onClick: () => setToggling(r) }
                : { label: 'Activate', icon: Power, disabled: Boolean(r.pendingId), disabledReason: waitingReason, onClick: () => setToggling(r) },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="msg-page pmap-page">
      <PageHeader
        backTo={MESSAGING_HOME}
        title={<TitleInfo info="Product maps tell Egora which product an incoming SWIFT message belongs to, by message type and sender. When a message arrives, Egora uses its map to look for the matching deal or settlement transfer. Every new map or change goes to another person for approval in My Work before it takes effect.">{SECTION.label}</TitleInfo>}
        actions={
          <Button block={false} onClick={() => navigate(`${BASE}/new`)}>
            <Plus size={16} />
            New
          </Button>
        }
      />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search message type, product, customer, branch…"
          filters={[{ key: 'status', label: 'Status', value: status, options: STATUSES, allLabel: 'All', onChange: setStatus }]}
        />
        <DataTable
          columns={columns}
          rows={shown}
          pageSize={8}
          compact
          onRowClick={(r) => (r.pendingId ? setParams({ review: r.pendingId }) : navigate(`${BASE}/${r.id}/edit`))}
          empty={<EmptyState icon={SearchX} title="No results match your filters" description="Try a different search or status." />}
        />
      </Panel>

      <ToggleMapDialog
        row={toggling}
        onClose={() => setToggling(null)}
        onSubmitted={(c) => {
          setToggling(null);
          submittedToast(toast, c);
        }}
      />
      <ReviewDrawer id={reviewId} onClose={() => setParams({}, { replace: true })} />
    </div>
  );
}

/* ---------- Activate or Deactivate (spec §6.3) ---------- */

function ToggleMapDialog({ row, onClose, onSubmitted }) {
  if (!row) return null;
  const deactivate = row.status === 'Active';
  return (
    <Modal
      open
      onClose={onClose}
      icon={deactivate ? PowerOff : Power}
      tone={deactivate ? 'danger' : 'neutral'}
      title={deactivate ? 'Deactivate map' : 'Activate map'}
      description={`Incoming ${row.messageType} messages ${deactivate ? 'stop' : 'start'} linking to ${targetName(row.product)}.`}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={() => onSubmitted(submitMapChange({ action: deactivate ? 'Deactivate' : 'Activate', rowId: row.id }))}>
            Submit for Approval
          </Button>
        </>
      }
    />
  );
}

/* ---------- the approver's review, opened from Home › My Work (spec §6.4) ---------- */

function ReviewDrawer({ id, onClose }) {
  useProductMapChanges();
  const toast = useToast();
  const [correct, setCorrect] = useState(false);
  const [asking, setAsking] = useState(null); // 'Rejected' | 'Returned' — needs a reason
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const change = id ? findMapChange(id) : null;
  const close = () => {
    setCorrect(false);
    setAsking(null);
    setReason('');
    setError('');
    onClose();
  };
  const decide = (decision, why = '') => {
    const res = decideMapChange(change.id, decision, why);
    if (!res.ok) return setError(res.error);
    toast(`${change.id} · ${mapTitle(change.after)}`, { title: decision === 'Approved' ? 'Change approved' : decision === 'Rejected' ? 'Change rejected' : 'Change returned' });
    close();
  };
  const own = change?.maker === PEOPLE.me;
  const waiting = change?.status === 'Waiting';

  return (
    <Drawer
      open={Boolean(change)}
      onClose={close}
      className="pmap-review"
      title={change ? `Product map · ${change.action}` : ''}
      subtitle={
        change && (
          <>
            <span>{change.id}</span>
            <StatusPill status={waiting ? 'Waiting for approval' : change.status} />
          </>
        )
      }
      footer={
        change &&
        waiting &&
        !own && (
          <div className="pmap-review__foot">
            <Button variant="neutral" block={false} onClick={close}>
              Back
            </Button>
            <span className="pmap-review__decide">
              <Button variant="neutral" block={false} onClick={() => setAsking('Returned')}>
                <Undo2 size={15} />
                Return
              </Button>
              <Button variant="neutral" block={false} className="btn--sm-danger" onClick={() => setAsking('Rejected')}>
                <XCircle size={15} />
                Reject
              </Button>
              <Button block={false} disabled={!correct} onClick={() => decide('Approved')}>
                <CheckCircle2 size={15} />
                Approve
              </Button>
            </span>
          </div>
        )
      }
    >
      {change && (
        <div className="pmap-review__body">
          <dl className="detail-section__fields detail-section__fields--3">
            <div>
              <dt>Item</dt>
              <dd>Product map</dd>
            </div>
            <div>
              <dt>Map</dt>
              <dd>{mapTitle(change.after)}</dd>
            </div>
            <div>
              <dt>Action</dt>
              <dd>{change.action}</dd>
            </div>
            <div>
              <dt>Submitted By</dt>
              <dd>{change.maker}</dd>
            </div>
            <div>
              <dt>Submitted</dt>
              <dd>{fmtStamp(change.at)}</dd>
            </div>
            <div>
              <dt>Queue</dt>
              <dd>Messaging setup approval queue</dd>
            </div>
          </dl>

          <table className="pmap-lines">
            <thead>
              <tr>
                <th>Field</th>
                <th>Before</th>
                <th>After</th>
              </tr>
            </thead>
            <tbody>
              {changeLines(change).map((l) => (
                <tr key={l.label} className={l.before !== l.after && l.before !== '—' ? 'is-changed' : undefined}>
                  <td>{l.label}</td>
                  <td className="muted">{l.before}</td>
                  <td>
                    <b>{l.after}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {waiting && own && <Callout tone="info" title="You submitted this change">Another person must approve it in My Work.</Callout>}
          {waiting && !own && <Checkbox label="The details are correct" checked={correct} onChange={(e) => setCorrect(e.target.checked)} />}
          {!waiting && (
            <Callout tone={change.status === 'Approved' ? 'success' : 'warning'} title={`${change.status} by ${change.decidedBy} · ${fmtStamp(change.decidedAt)}`}>
              {change.reason || (change.status === 'Approved' ? 'The map changes from its effective date.' : 'The change was dropped; the map is as before.')}
            </Callout>
          )}
          {error && <Callout tone="danger" title={error} />}
        </div>
      )}

      <Modal
        open={Boolean(asking)}
        onClose={() => setAsking(null)}
        icon={asking === 'Rejected' ? XCircle : Undo2}
        tone={asking === 'Rejected' ? 'danger' : 'neutral'}
        title={asking === 'Rejected' ? 'Reject change' : 'Return change'}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setAsking(null)}>
              Cancel
            </Button>
            <Button block={false} disabled={!reason.trim()} onClick={() => decide(asking, reason.trim())}>
              {asking === 'Rejected' ? 'Reject' : 'Return'}
            </Button>
          </>
        }
      >
        <TextAreaField label="Reason" required rows={3} maxLength={250} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </Drawer>
  );
}

/* ---------- New or Edit Product Map (spec §6.2) ---------- */

const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};
const NEW_VALUES = () => ({
  messageType: 'MT299',
  customerCode: 'SCB-LON',
  customer: 'Standard Chartered Bank London',
  product: ANY_DEAL,
  sendToCustomerAfterAuthorisation: false,
  homeBranch: 'Head Office - MWML',
  servicingBranch: 'Head Office - MWML',
  relationshipManager: 'Sarah Ojomo',
  effectiveDate: tomorrow(),
  status: 'Active',
});

export function ProductMapFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  useProductMaps();
  const { wide, toggle } = useWideLayout();
  const editing = id ? findProductMap(id) : null;
  const [v, setV] = useState(() => (editing ? { ...editing } : NEW_VALUES()));
  const [tried, setTried] = useState(false);
  const errors = validateMap(v);
  const err = (k) => (tried ? errors[k] : undefined);
  const set = (k) => (val) => setV((x) => ({ ...x, [k]: val }));
  const blocked = editing?.pendingId;

  if (id && !editing) {
    return (
      <div className="msg-page">
        <PageHeader backTo={BASE} title="Edit Product Map" />
        <Panel>
          <EmptyState icon={SearchX} title="Map not found" description="Go back to the product map to pick another." />
        </Panel>
      </div>
    );
  }

  const submit = (e) => {
    e?.preventDefault();
    setTried(true);
    if (Object.keys(errors).length || blocked) return;
    const values = { ...v, customer: v.customerCode === SWIFT_CUSTOMER.code ? SWIFT_CUSTOMER.name : v.customer };
    const change = submitMapChange(editing ? { action: 'Change map', rowId: editing.id, values } : { action: 'Add map', values });
    submittedToast(toast, change);
    navigate(BASE);
  };

  const errorList = tried ? Object.values(errors) : [];
  const colOne = (
    <>
      <SelectField
        label={<FieldInfo label="Message Type" info="The SWIFT message this map is for: a classic MT message or its ISO 20022 (MX) equivalent, such as MT300 for an FX confirmation. When a message of this type arrives from the chosen customer, Egora links it to the product on this map. Messages of other types are not affected." />}
        required
        options={MAP_TYPE_OPTIONS}
        value={v.messageType}
        error={err('messageType')}
        onChange={(e) => set('messageType')(e.target.value)}
      />
      <LookupField
        label="Customer"
        lookup="msgCustomer"
        required
        info="The bank or customer that sends the message. Choose a named customer to map only their messages, or SWIFT CUSTOMER to apply the map to every sender. Incoming messages from the chosen sender are routed to the product on this map."
        placeholder="Select customer…"
        value={v.customerCode}
        error={err('customerCode')}
        onChange={(code) => setV((x) => ({ ...x, customerCode: code ?? '', customer: code === SWIFT_CUSTOMER.code ? SWIFT_CUSTOMER.name : activeEntities().find((e) => e.shortName === code)?.fullName ?? '' }))}
      />
      <LookupField label="Product" lookup="msgProduct" required placeholder="Select product…" value={v.product} error={err('product')} onChange={(p) => setV((x) => ({ ...x, product: p ?? '', productCategory: targetCategory(p) }))} />
      <TextField label={<FieldInfo label="Product Category" info="The product family the chosen product belongs to, such as Foreign Exchange or Money Market. Egora fills it in from the product, so it cannot be typed over. It shows at a glance which business area these messages are routed to." />} readOnly value={targetCategory(v.product)} />
      <div className="pmap-check">
        <Checkbox label="Send to customer after authorisation" checked={v.sendToCustomerAfterAuthorisation} onChange={(e) => set('sendToCustomerAfterAuthorisation')(e.target.checked)} />
      </div>
    </>
  );
  const colTwo = (
    <>
      <SelectField label="Home Branch" options={BRANCHES} value={v.homeBranch} onChange={(e) => set('homeBranch')(e.target.value)} />
      <SelectField label="Servicing Branch" required options={BRANCHES} value={v.servicingBranch} error={err('servicingBranch')} onChange={(e) => set('servicingBranch')(e.target.value)} />
      <TextField label="Relationship Manager" maxLength={60} value={v.relationshipManager} onChange={(e) => set('relationshipManager')(e.target.value)} />
      <TextField label="Effective Date" type="date" required value={v.effectiveDate} error={err('effectiveDate')} onChange={(e) => set('effectiveDate')(e.target.value)} />
      <div className="field">
        <span className="field__label">Status</span>
        <div className="pmap-radios" role="radiogroup" aria-label="Status">
          {['Active', 'Inactive'].map((s) => (
            <label key={s} className="pmap-radio">
              <input type="radio" name="pmap-status" value={s} checked={v.status === s || (v.status === 'Waiting for approval' && s === 'Active')} onChange={() => set('status')(s)} />
              {s}
            </label>
          ))}
        </div>
      </div>
    </>
  );

  return (
    <div className="msg-page pmap-page">
      <PageHeader
        backTo={BASE}
        title={<TitleInfo info="Links one SWIFT message type from a sender to the product its messages belong to. Once approved and effective, incoming messages of that type are matched to that product’s deals or to settlement transfers. Submitting sends the map to another person for approval in My Work.">{editing ? 'Edit Product Map' : 'New Product Map'}</TitleInfo>}
        actions={toggle}
      />
      {blocked && <Callout tone="warning" title="Waiting for approval">This map has a change in My Work. You can change it again once that is decided.</Callout>}
      {errorList.length > 0 && (
        <Callout tone="danger" title={`${errorList.length} field${errorList.length === 1 ? '' : 's'} to fix`}>
          {errorList.join(' ')}
        </Callout>
      )}
      <FormLayout
        wide={wide}
        onSubmit={submit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required · Submitting sends this to My Work for approval. The map changes once it is approved.
          </>
        }
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => navigate(BASE)}>
              Cancel
            </Button>
            <Button type="submit" block={false} disabled={Boolean(blocked)}>
              Submit for Approval
            </Button>
          </>
        }
      >
        <FormSection row={1} col={1} title="Basic Information" fold={false}>
          {colOne}
        </FormSection>
        <FormSection row={1} col={2} title="Basic Information" fold={false}>
          {colTwo}
        </FormSection>
      </FormLayout>
    </div>
  );
}

export { Route as ProductMapIcon };
