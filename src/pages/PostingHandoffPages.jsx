import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Ban, CircleAlert, Clock, Coins, Eye, Layers, MoreVertical, Plus, SearchX, Send, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import Drawer from '../components/Drawer.jsx';
import FactCards from '../components/FactCard.jsx';
import Menu from '../components/Menu.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import SelectField from '../components/SelectField.jsx';
import { useToast } from '../components/Toast.jsx';
import { KINDS, POSTING_BASE, fmtAmt, fmtDate, fmtWhen } from '../data/posting/reference.js';
import { findBatch, handoffActions, journalTotal, usePosting, usePostingUser } from '../data/posting/store.js';
import { Mono, Num, PstStatus } from './PostingBits.jsx';
import './PostingHandoff.css';

/* Operation › Deals › Posting › GL hand-off (spec §11): Ready journals go to the general ledger only in a batch. */

const HANDOFF = `${POSTING_BASE}/handoff`;
const batchPath = (id) => `${HANDOFF}/${encodeURIComponent(id)}`;
const journalPath = (id) => `${POSTING_BASE}/journals/${encodeURIComponent(id)}`;
const isAcked = (b) => b.status.startsWith('Acknowledged');

// Send / Cancel on a Created batch, shared by the list and the batch view
function useBatchActions() {
  const toast = useToast();
  const user = usePostingUser();
  const [cancelling, setCancelling] = useState(null);
  const send = (id) => {
    const r = handoffActions.send(id, user);
    toast(r.error ?? r.message);
  };
  const confirm = (
    <ConfirmDialog
      open={Boolean(cancelling)}
      tone="danger"
      title={`Cancel ${cancelling ?? ''}?`}
      message="The batch is abandoned before sending and its journals go back to Ready."
      confirmLabel="Cancel batch"
      onCancel={() => setCancelling(null)}
      onConfirm={() => {
        const r = handoffActions.cancel(cancelling, user);
        toast(r.error ?? `${cancelling} cancelled; its journals are Ready again.`);
        setCancelling(null);
      }}
    />
  );
  return { send, cancel: setCancelling, confirm };
}

/* ---------- Create batch: slide-in from the right (§11.3, §11.5) ---------- */
function CreateBatchDrawer({ open, onClose }) {
  const { journals } = usePosting();
  const toast = useToast();
  const user = usePostingUser();
  const ready = useMemo(() => journals.filter((j) => j.status === 'Ready'), [journals]);
  const [date, setDate] = useState('All');
  const [kind, setKind] = useState('All');
  const [picked, setPicked] = useState(() => new Set());
  const [err, setErr] = useState('');

  // every Ready journal ticked each time the panel opens
  useEffect(() => {
    if (open) {
      setPicked(new Set(ready.map((j) => j.id)));
      setDate('All');
      setKind('All');
      setErr('');
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const dates = [...new Set(ready.map((j) => j.date))].sort();
  const shown = ready.filter((j) => (date === 'All' || j.date === date) && (kind === 'All' || j.kind === kind));
  const chosen = shown.filter((j) => picked.has(j.id));
  const total = chosen.reduce((t, j) => t + journalTotal(j), 0);
  const allOn = shown.length > 0 && chosen.length === shown.length;
  const toggle = (id) => {
    setErr('');
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };
  const toggleAll = () => {
    setErr('');
    setPicked((p) => {
      const n = new Set(p);
      shown.forEach((j) => (allOn ? n.delete(j.id) : n.add(j.id)));
      return n;
    });
  };
  const create = () => {
    const r = handoffActions.create(chosen.map((j) => j.id), user);
    if (r.error) return setErr(r.error);
    toast(r.message);
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      className="pst-ho-drawer"
      title="Create hand-off batch"
      subtitle="Choose the Ready journals to send to the general ledger."
      footer={
        ready.length ? (
          <div className="pst-ho-foot">
            <span>
              Selected: <b>{chosen.length}</b> journal{chosen.length === 1 ? '' : 's'} · debit total <b>{fmtAmt(total)}</b>
            </span>
            <div className="pst-ho-foot__btns">
              <Button variant="neutral" block={false} onClick={onClose}>
                Cancel
              </Button>
              <Button block={false} onClick={create}>
                Create batch
              </Button>
            </div>
          </div>
        ) : (
          <div className="pst-ho-foot pst-ho-foot--end">
            <Button variant="neutral" block={false} onClick={onClose}>
              Close
            </Button>
          </div>
        )
      }
    >
      <div className="pst-ho-body">
        {ready.length ? (
          <>
            <div className="pst-ho-filters">
              <SelectField label="Value date" value={date} onChange={(e) => setDate(e.target.value)} options={[{ value: 'All', label: 'All' }, ...dates.map((d) => ({ value: d, label: fmtDate(d) }))]} />
              <SelectField label="Kind" value={kind} onChange={(e) => setKind(e.target.value)} options={['All', ...KINDS]} />
            </div>
            {err && (
              <p className="pst-ho-err">
                <CircleAlert size={14} />
                {err}
              </p>
            )}
            <ul className="pst-ho-list">
              <li className="pst-ho-list__all">
                <label>
                  <input type="checkbox" checked={allOn} onChange={toggleAll} disabled={!shown.length} />
                  <span>Select all ({shown.length})</span>
                </label>
              </li>
              {shown.map((j) => (
                <li key={j.id}>
                  <label>
                    <input type="checkbox" checked={picked.has(j.id)} onChange={() => toggle(j.id)} />
                    <Mono>{j.id}</Mono>
                    <span className="pst-ho-list__event">{j.event}</span>
                    <span className="pst-ho-list__deal pst-mono">{j.deal}</span>
                    <span className="pst-ho-list__amt pst-num">{fmtAmt(journalTotal(j))}</span>
                  </label>
                </li>
              ))}
              {!shown.length && <li className="pst-ho-list__none">No Ready journals for this value date and kind.</li>}
            </ul>
          </>
        ) : (
          <EmptyState
            icon={Layers}
            title="There are no Ready journals to send. (PST-010)"
            description="A journal becomes Ready when a posting rule generates it from a deal event, or when a manual journal is approved. Journals waiting for approval are under Journals; journals that failed are under Exceptions."
          />
        )}
      </div>
    </Drawer>
  );
}

/* ---------- the GL hand-off page (§11.2) ---------- */
export function HandoffPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { journals, batches } = usePosting();
  const { send, cancel, confirm } = useBatchActions();
  const creating = params.get('create') === '1';
  const setCreating = (on) => setParams(on ? { create: '1' } : {}, { replace: true });

  const ready = journals.filter((j) => j.status === 'Ready');
  const readyTotal = ready.reduce((t, j) => t + journalTotal(j), 0);
  const waiting = batches.filter((b) => b.status === 'Created').length;
  const last = batches.filter((b) => b.sentAt).sort((a, b) => b.sentAt.localeCompare(a.sentAt))[0];
  const refused = last?.refused ?? 0;

  const columns = [
    { key: 'id', header: 'Batch', sortable: true, render: (b) => <Link className="pst-ho-link" to={batchPath(b.id)} onClick={(e) => e.stopPropagation()}><Mono>{b.id}</Mono></Link> },
    { key: 'createdAt', header: 'Created', sortable: true, render: (b) => fmtWhen(b.createdAt) },
    { key: 'sentAt', header: 'Sent', sortable: true, render: (b) => (b.sentAt ? fmtWhen(b.sentAt) : '—') },
    { key: 'n', header: 'Journals', align: 'right', sortable: true },
    { key: 'total', header: 'Debit total', align: 'right', sortable: true, render: (b) => <Num v={b.total} /> },
    { key: 'ack', header: 'Acknowledged', align: 'right', render: (b) => (isAcked(b) ? `${b.ack} of ${b.n}` : '—') },
    { key: 'status', header: 'Status', sortable: true, render: (b) => <PstStatus status={b.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (b) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${b.id}`}
            trigger={<MoreVertical size={16} />}
            triggerClassName="row-action"
            items={[
              { label: 'View', icon: Eye, onClick: () => navigate(batchPath(b.id)) },
              ...(b.status === 'Created'
                ? [
                    { label: 'Send batch', icon: Send, onClick: () => send(b.id) },
                    { label: 'Cancel batch', icon: XCircle, danger: true, divider: true, onClick: () => cancel(b.id) },
                  ]
                : []),
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="pst-page">
      <PageHeader
        title="GL hand-off"
        actions={
          <Button block={false} className="btn--sm" onClick={() => setCreating(true)}>
            <Plus size={14} />
            Create batch
          </Button>
        }
      />
      <FactCards
        facts={[
          { label: 'Ready to send', value: `${ready.length} · ${fmtAmt(readyTotal)}`, icon: Coins, tone: 'blue' },
          { label: 'Batches not yet sent', value: waiting, icon: Layers, tone: 'purple' },
          { label: 'Last batch', value: last ? `${last.id} · ${last.sentAt.slice(11, 16)}` : '—', icon: Clock, tone: 'green' },
          {
            label: 'Refused in last batch',
            value: refused ? (
              <span className="pst-ho-refused">
                {refused} <Link to={`${POSTING_BASE}/exceptions`}>See Exceptions</Link>
              </span>
            ) : (
              0
            ),
            icon: Ban,
            tone: refused ? 'red' : 'amber',
          },
        ]}
      />
      <Panel title="Batches" count={batches.length} description="Ready journals are sent to the core banking general ledger in a batch, at end of day or on demand. Each journal comes back Posted with a ledger reference, or Failed with the reason.">
        <DataTable compact pageSize={10} rows={batches} columns={columns} onRowClick={(b) => navigate(batchPath(b.id))} empty={<EmptyState icon={Layers} title="No batches yet" description="Create a batch from the Ready journals." />} />
      </Panel>
      <CreateBatchDrawer open={creating} onClose={() => setCreating(false)} />
      {confirm}
    </div>
  );
}

/* ---------- a batch (§11.6) ---------- */
export function BatchViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { journals } = usePosting();
  const b = findBatch(decodeURIComponent(id));
  const { send, cancel, confirm } = useBatchActions();
  if (!b)
    return (
      <div className="pst-page">
        <PageHeader backTo={HANDOFF} title="Batch" />
        <EmptyState icon={SearchX} title="Batch not found" description="Go back to GL hand-off to pick another." />
      </div>
    );
  const rows = b.journals.map((jid) => journals.find((j) => j.id === jid)).filter(Boolean);
  const columns = [
    { key: 'id', header: 'Journal ID', sortable: true, render: (j) => <Link className="pst-ho-link" to={journalPath(j.id)} onClick={(e) => e.stopPropagation()}><Mono>{j.id}</Mono></Link> },
    { key: 'date', header: 'Value date', sortable: true, render: (j) => fmtDate(j.date) },
    { key: 'event', header: 'Event', sortable: true, wrap: true },
    { key: 'total', header: 'Debit total', align: 'right', sortable: true, sortValue: journalTotal, render: (j) => <Num v={journalTotal(j)} /> },
    { key: 'glref', header: 'Ledger reference', render: (j) => (j.glref ? <Mono>{j.glref}</Mono> : '—') },
    { key: 'status', header: 'Status', sortable: true, render: (j) => <PstStatus status={j.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (j) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${j.id}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={[{ label: 'View', icon: Eye, onClick: () => navigate(journalPath(j.id)) }]} />
        </span>
      ),
    },
  ];
  const created = b.status === 'Created';
  return (
    <div className="pst-page">
      <PageHeader
        backTo={HANDOFF}
        title={b.id}
        status={<PstStatus status={b.status} />}
        actions={
          created && (
            <div className="pst-ho-actions">
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => cancel(b.id)}>
                <XCircle size={14} />
                Cancel batch
              </Button>
              <Button block={false} className="btn--sm" onClick={() => send(b.id)}>
                <Send size={14} />
                Send batch
              </Button>
            </div>
          )
        }
      />
      <p className="pst-head-meta pst-ho-meta">
        <span>
          Created by <b>{b.createdBy}</b> · {fmtWhen(b.createdAt)}
        </span>
        {b.sentAt && (
          <span>
            Sent by <b>{b.sentBy}</b> · {fmtWhen(b.sentAt)}
          </span>
        )}
        {b.status === 'Sent' && <span>Waiting for the general ledger’s answer…</span>}
      </p>
      <FactCards
        facts={[
          { label: 'Journals', value: b.n, icon: Layers, tone: 'purple' },
          { label: 'Acknowledged', value: isAcked(b) ? b.ack : '—', icon: Clock, tone: 'green' },
          { label: 'Refused', value: isAcked(b) ? b.refused : '—', icon: Ban, tone: b.refused ? 'red' : 'amber' },
          { label: 'Debit total', value: fmtAmt(b.total), icon: Coins, tone: 'blue' },
        ]}
      />
      <Panel title="Journals in this batch" count={rows.length}>
        <DataTable compact pageSize={10} rows={rows} columns={columns} onRowClick={(j) => navigate(journalPath(j.id))} empty={<EmptyState icon={Layers} title="No journals in this batch" />} />
      </Panel>
      {confirm}
    </div>
  );
}
