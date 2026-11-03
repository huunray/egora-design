import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, FileSpreadsheet, MoreVertical, Pencil, Plus, Power, Trash2, Zap } from 'lucide-react';
import Panel from './Panel.jsx';
import Menu from './Menu.jsx';
import Button from './Button.jsx';
import DataTable from './DataTable.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL as ANY } from './FilterSelect.jsx';
import EmptyState from './EmptyState.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useToast } from './Toast.jsx';
import { AccStatus } from './AccShared.jsx';
import { downloadExcel } from '../utils/csv.js';
import { ALL, EVENT_CATEGORIES, EVENT_NEW, PRODUCTS, PROMPTS, canConfigure, deleteEvent, eventEditPath, eventHasPostings, eventLabel, eventPath, retroText, setEventStatus, useAccounting } from '../data/accounting.js';
import '../pages/AccRules.css';

const EXPORT = [
  { header: 'Event ID', value: (e) => e.id },
  { header: 'Event', value: (e) => e.eventType },
  { header: 'Product', value: (e) => e.product },
  { header: 'Category', value: (e) => e.category },
  { header: 'Booking Method', value: (e) => e.bookingMethod },
  { header: 'Retroactivity', value: (e) => retroText(e) },
  { header: 'Prompt', value: (e) => e.prompt },
  { header: 'Fee', value: (e) => (e.fee ? 'Yes' : 'No') },
  { header: 'Property', value: (e) => e.property },
  { header: 'Trigger Events', value: (e) => e.triggers.join(', ') },
  { header: 'Description', value: (e) => e.description },
  { header: 'Status', value: (e) => (e.approval === 'Approved' ? e.status : `${e.status} · ${e.approval}`) },
];

// Hook for the row actions shared by the Events grid and the event view (Delete is blocked once postings exist)
export function useEventActions({ onDeleted } = {}) {
  const toast = useToast();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(null);
  const askDelete = (e) => {
    if (eventHasPostings(e)) return setConfirm({ type: 'blocked', event: e });
    setConfirm({ type: 'delete', event: e });
  };
  const toggle = (e) => {
    setEventStatus(e.id, e.status === 'Active' ? 'Inactive' : 'Active');
    toast(`${eventLabel(e)} ${e.status === 'Active' ? 'deactivated' : 'activated'}.`);
  };
  const itemsFor = (e, { includeView = true } = {}) => {
    const admin = canConfigure();
    return [
      ...(includeView ? [{ label: 'View', icon: Eye, onClick: () => navigate(eventPath(e.id)) }] : []),
      { label: 'Edit', icon: Pencil, disabled: !admin || Boolean(e.pending), disabledReason: !admin ? 'Only the Accounting Admin configures events.' : 'A change is waiting for approval.', onClick: () => navigate(eventEditPath(e.id)) },
      { label: e.status === 'Active' ? 'Deactivate' : 'Activate', icon: Power, disabled: !admin || e.approval !== 'Approved', disabledReason: !admin ? 'Only the Accounting Admin configures events.' : 'Approve the event first.', onClick: () => toggle(e) },
      { label: 'Delete', icon: Trash2, danger: true, divider: true, disabled: !admin, disabledReason: 'Only the Accounting Admin configures events.', onClick: () => askDelete(e) },
    ];
  };
  const dialogs = (
    <>
      <ConfirmDialog
        open={confirm?.type === 'delete'}
        title={`Delete ${eventLabel(confirm?.event)}?`}
        message="The event is removed. Rules that use its event type will no longer find it for this product."
        confirmLabel="Delete"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const r = deleteEvent(confirm.event.id);
          setConfirm(null);
          if (!r.ok) return toast(r.error, { tone: 'warning' });
          toast(`${eventLabel(confirm.event)} deleted.`);
          onDeleted?.();
        }}
      />
      <ConfirmDialog
        open={confirm?.type === 'blocked'}
        title="Cannot delete: postings exist"
        message={`ACC-004 · ${eventLabel(confirm?.event)} has postings, so it can’t be deleted. Deactivate it instead: it stops firing and its postings stay.`}
        confirmLabel={confirm?.event?.status === 'Active' ? 'Deactivate' : 'Close'}
        tone="primary"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm.event.status === 'Active') toggle(confirm.event);
          setConfirm(null);
        }}
      />
    </>
  );
  return { itemsFor, dialogs };
}

// Configuration › Accounting › Events (SCR-02): an event browser by product, and the events of the chosen node
export default function AccEventsTab() {
  const { events, role } = useAccounting();
  const navigate = useNavigate();
  const [node, setNode] = useState(ALL);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState(ANY);
  const [prompt, setPrompt] = useState(ANY);
  const { itemsFor, dialogs } = useEventActions();
  const admin = canConfigure(role);

  const counts = useMemo(() => Object.fromEntries([ALL, ...PRODUCTS].map((p) => [p, events.filter((e) => e.product === p).length])), [events]);
  const needle = q.trim().toLowerCase();
  const rows = events.filter(
    (e) =>
      e.product === node &&
      (category === ANY || e.category === category) &&
      (prompt === ANY || e.prompt === prompt) &&
      (!needle || [e.id, e.eventType, e.description, e.retroactivity, e.bookingMethod, ...e.triggers].some((t) => t?.toLowerCase().includes(needle)))
  );
  const nodeLabel = node === ALL ? 'All' : node;

  const columns = [
    {
      key: 'eventType',
      header: 'Event',
      sortable: true,
      render: (e) => (
        <span className="acc-ev-name">
          <b>{e.eventType}</b>
          <small>{e.id}</small>
        </span>
      ),
    },
    { key: 'product', header: 'Product', sortable: true, render: (e) => (e.product === ALL ? 'All' : e.product) },
    {
      key: 'category',
      header: 'Category · Booking Method',
      sortable: true,
      render: (e) => (
        <span className="acc-ev-name">
          <span className="acc-ev-cat">{e.category}</span>
          <small>{e.bookingMethod}</small>
        </span>
      ),
    },
    { key: 'retroactivity', header: 'Retroactivity', sortable: true, render: (e) => retroText(e) },
    {
      key: 'prompt',
      header: 'Prompt · Fee',
      sortable: true,
      render: (e) => (
        <span className="acc-ev-name">
          {e.prompt}
          <small>Fee: {e.fee ? 'Yes' : 'No'}</small>
        </span>
      ),
    },
    { key: 'description', header: 'Description', wrap: true, render: (e) => <span className="acc-ev-desc">{e.description || '—'}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (e) => <AccStatus status={e.status} approval={e.approval} /> },
    {
      key: 'actions',
      header: '',
      width: 48,
      render: (e) => (
        <span onClick={(ev) => ev.stopPropagation()}>
          <Menu label={`Actions for ${eventLabel(e)}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={itemsFor(e)} />
        </span>
      ),
    },
  ];

  return (
    <div className="acc-tab acc-ev">
      <aside className="acc-ev-browser" aria-label="Event Browser">
        <h3>Event Browser</h3>
        <ul>
          {[ALL, ...PRODUCTS].map((p) => (
            <li key={p}>
              <button type="button" className={node === p ? 'is-current' : undefined} aria-current={node === p ? 'true' : undefined} onClick={() => setNode(p)}>
                <span>{p === ALL ? 'All' : p}</span>
                <small>{counts[p]}</small>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <Panel title={`Events in ‘${nodeLabel}’`} count={rows.length} className="acc-ev-panel">
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search event, trigger or description…"
          filters={[
            { key: 'category', label: 'Category', value: category, options: EVENT_CATEGORIES, onChange: setCategory },
            { key: 'prompt', label: 'Prompt', value: prompt, options: PROMPTS, onChange: setPrompt },
          ]}
          actions={
            <>
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => downloadExcel(`accounting-events-${nodeLabel.toLowerCase().replace(/\s+/g, '-')}.xls`, EXPORT, rows)}>
                <FileSpreadsheet size={14} />
                Export to Excel
              </Button>
              {admin && (
                <Button block={false} className="btn--sm" onClick={() => navigate(node === ALL ? EVENT_NEW : `${EVENT_NEW}?product=${encodeURIComponent(node)}`)}>
                  <Plus size={14} />
                  New event
                </Button>
              )}
            </>
          }
        />
        <DataTable
          compact
          pageSize={8}
          rows={rows}
          columns={columns}
          onRowClick={(e) => navigate(eventPath(e.id))}
          empty={<EmptyState icon={Zap} title={`No events in ‘${nodeLabel}’`} description={needle || category !== ANY || prompt !== ANY ? 'Try a different search or filter.' : 'Events valid for every product sit under “All”.'} />}
        />
      </Panel>
      {dialogs}
    </div>
  );
}
