import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Eye, Layers, MinusCircle, MoreVertical, Send, SearchX, Sigma } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import DataTable from '../components/DataTable.jsx';
import Drawer from '../components/Drawer.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FactCards from '../components/FactCard.jsx';
import Menu from '../components/Menu.jsx';
import SearchField from '../components/SearchField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDay } from '../utils/format.js';
import { fmtNum } from '../data/posting/reference.js';
import {
  BATCH_STATUSES, BATCH_TONE, HANDOFF_PATH, accBookName, batchActions, batchFile, batchJournals, batchPath, batchTotals, debitsOf, findBatch, jnlWhen, ledgerOf, sourceTitle, useBatches,
  useJournals, waitingJournals,
} from '../data/posting/journals.js';
import { JournalPanel, ReverseDialog, jnlColumns } from './PostingJnlPages.jsx';
import './Posting.css';
import './PostingOverview.css';
import './CountryPages.css';
import './AccEvents.css';
import './PostingEventLog.css';
import './PostingJnl.css';

/* Posting › GL hand-off (22 Dec 2026, from the user's screenshots): posted journals leave in batches, one per ledger.
   The list with four cards and Create batches; a batch opens list-left / record-right with its journals in the
   Journals table, and a journal slides in from the right. Data: journals.js (batches sit beside the journals). */

const when = (iso) => `${formatDay(iso.slice(0, 10))} ${iso.slice(11, 16)}`;
const created = (b) => `created ${when(b.at)} by ${b.by}`;
const BatchStatus = ({ b }) => <StatusPill tone={BATCH_TONE[b.status]} label={b.status} />;

// what a batch can do next, for the row menu and the record's header
const nextStep = (b, toast) =>
  b.status === 'Ready'
    ? { label: 'Send to the GL', icon: Send, run: () => (batchActions.send(b.id), toast(`${b.id} was sent to the general ledger`)) }
    : b.status === 'Sent'
      ? { label: "Record the GL's answer", icon: CheckCircle2, run: () => (batchActions.acknowledge(b.id), toast(`${b.id} acknowledged; its journals are in the GL`)) }
      : null;

/* ---------- the list ---------- */
export function GlHandoffPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const batches = useBatches();
  const js = useJournals();
  const [q, setQ] = useState('');
  const [ledger, setLedger] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [creating, setCreating] = useState(false);
  const waiting = waitingJournals(js);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return batches.filter((b) => (ledger === ALL || b.ledger === ledger) && (status === ALL || b.status === status) && (!t || [b.id, b.ledger, b.ref, ...b.journals].some((x) => String(x).toLowerCase().includes(t))));
  }, [batches, q, ledger, status]);

  const columns = [
    {
      key: 'id',
      header: 'Batch',
      sortable: true,
      render: (b) => (
        <span className="pjn-two">
          <b>{b.id}</b>
          <small>{created(b)}</small>
        </span>
      ),
    },
    { key: 'ledger', header: 'Ledger', sortable: true },
    { key: 'n', header: 'Journals', align: 'center', sortable: true, sortValue: (b) => b.journals.length, render: (b) => b.journals.length },
    { key: 'dr', header: 'Total debits (NGN)', align: 'right', sortable: true, sortValue: (b) => batchTotals(b, js).dr, render: (b) => <span className="pst-num">{fmtNum(batchTotals(b, js).dr)}</span> },
    { key: 'ref', header: 'GL reference', sortable: true, render: (b) => b.ref || '—' },
    { key: 'status', header: 'Status', sortable: true, render: (b) => <BatchStatus b={b} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (b) => {
        const step = nextStep(b, toast);
        return (
          <span onClick={(e) => e.stopPropagation()}>
            <Menu
              label={`Actions for ${b.id}`}
              triggerClassName="row-action"
              trigger={<MoreVertical size={16} />}
              items={[{ label: 'View', icon: Eye, onClick: () => navigate(batchPath(b.id)) }, step && { label: step.label, icon: step.icon, onClick: step.run }].filter(Boolean)}
            />
          </span>
        );
      },
    },
  ];

  return (
    <div className="pst-page pso-page pjn-page">
      <PageHeader
        title="GL hand-off"
        subtitle="Posted journals leave Egora in batches, one batch per ledger. The general ledger answers each batch, and only then are its journals counted as in the GL."
        actions={
          <Button block={false} onClick={() => setCreating(true)}>
            <Layers size={15} /> Create batches
          </Button>
        }
      />
      <FactCards
        facts={[
          { label: 'Journals waiting', value: waiting.length, icon: Clock, tone: 'amber' },
          { label: 'Batches ready to send', value: batches.filter((b) => b.status === 'Ready').length, icon: Layers, tone: 'purple' },
          { label: 'Sent, no answer yet', value: batches.filter((b) => b.status === 'Sent').length, icon: Send, tone: 'blue' },
          { label: 'Acknowledged by the GL', value: batches.filter((b) => b.status === 'Acknowledged').length, icon: CheckCircle2, tone: 'green' },
        ]}
      />
      <Callout title={waiting.length ? `${waiting.length} posted journal${waiting.length === 1 ? ' is' : 's are'} waiting for a batch.` : 'Every posted journal is in a batch.'} />
      <Panel title="Batches" count={rows.length} className="pso-latest">
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search batch, ledger, journal"
          filters={[
            { key: 'ledger', label: 'Ledger', allLabel: 'All', value: ledger, options: [...new Set(batches.map((b) => b.ledger))], onChange: setLedger },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: BATCH_STATUSES, onChange: setStatus },
          ]}
        />
        <DataTable columns={columns} rows={rows} pageSize={10} onRowClick={(b) => navigate(batchPath(b.id))} empty={<EmptyState icon={Layers} title="No batches" description="Create batches from the posted journals." />} />
      </Panel>
      <CreateBatches open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

/* Create batches: the posted journals waiting, all ticked; one batch is made per ledger */
function CreateBatches({ open, onClose }) {
  const toast = useToast();
  const navigate = useNavigate();
  const js = useJournals();
  const waiting = waitingJournals(js);
  const [off, setOff] = useState([]); // the ones unticked
  const picked = waiting.filter((j) => !off.includes(j.id));
  const ledgers = [...new Set(picked.map(ledgerOf))];
  const toggle = (id) => setOff((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const close = () => (setOff([]), onClose());
  const create = () => {
    const r = batchActions.create(picked.map((j) => j.id));
    if (r.error) return toast(r.error, { tone: 'warning' });
    close();
    toast(`${r.made.length} batch${r.made.length === 1 ? '' : 'es'} created: ${r.made.map((b) => b.id).join(', ')}`);
    if (r.made.length === 1) navigate(batchPath(r.made[0].id));
  };
  return (
    <Drawer
      open={open}
      onClose={close}
      className="pjn-drawer"
      title="Create batches"
      subtitle="The posted journals waiting for the GL. One batch is made for each ledger."
      footer={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button block={false} disabled={!picked.length} onClick={create}>
            Create {ledgers.length || ''} batch{ledgers.length === 1 ? '' : 'es'}
          </Button>
        </>
      }
    >
      <div className="pjn-view">
        {waiting.length ? (
          <>
            <p className="pgl-summary">
              {picked.length} of {waiting.length} journal{waiting.length === 1 ? '' : 's'} picked
              {ledgers.length > 0 && <> · {ledgers.map((l) => `${l} (${picked.filter((j) => ledgerOf(j) === l).length})`).join(' · ')}</>}
            </p>
            <ul className="pgl-pick">
              {waiting.map((j) => (
                <li key={j.id}>
                  <label>
                    <input type="checkbox" checked={!off.includes(j.id)} onChange={() => toggle(j.id)} />
                    <span className="pjn-two">
                      <b>{j.id}</b>
                      <small>
                        {sourceTitle(j)} · {jnlWhen(j)}
                      </small>
                    </span>
                    <span className="pjn-two">
                      <span>{accBookName(j.book)}</span>
                      <small>{ledgerOf(j)}</small>
                    </span>
                    <span className="pst-num">{fmtNum(debitsOf(j))}</span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <EmptyState icon={CheckCircle2} title="Every posted journal is in a batch" description="New posted journals show here." />
        )}
      </div>
    </Drawer>
  );
}

/* ---------- a batch: batches on the left, the batch on the right ---------- */
export function GlBatchPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const batches = useBatches();
  const js = useJournals();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [reversing, setReversing] = useState(null);
  const b = batches.find((x) => x.id === id) ?? findBatch(id);
  const list = batches.filter((x) => !q.trim() || `${x.id} ${x.ledger} ${x.status}`.toLowerCase().includes(q.trim().toLowerCase()));

  if (!b)
    return (
      <div className="pst-page">
        <PageHeader backTo={HANDOFF_PATH} title="Batch not found" />
        <Panel>
          <EmptyState icon={SearchX} title="Batch not found" description="Go back to GL hand-off to pick another." />
        </Panel>
      </div>
    );

  const t = batchTotals(b, js);
  const step = nextStep(b, toast);
  const rows = batchJournals(b, js);
  const columns = jnlColumns({
    onView: (j) => setOpen(j.id),
    onReverse: setReversing,
    more: (j) => (b.status !== 'Ready' ? [] : [{ label: 'Remove from batch', icon: MinusCircle, danger: true, onClick: () => (batchActions.remove(b.id, j.id), toast(`${j.id} left ${b.id}; it waits for a batch again`)) }]),
  });

  return (
    <div className="pst-page pse-view">
      <PageHeader
        backTo={HANDOFF_PATH}
        title={
          <span className="ace-drawer__title">
            {b.id}
            <BatchStatus b={b} />
          </span>
        }
        subtitle={`${b.ledger} ledger · file ${batchFile(b)} · ${created(b)}${b.ref ? ` · ${b.ref}` : ''}`}
        actions={
          step && (
            <Button block={false} onClick={step.run}>
              <step.icon size={15} /> {step.label}
            </Button>
          )
        }
      />
      <div className="country-split">
        <aside className="country-mini" aria-label="Batches">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search batches…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => {
              const current = x.id === b.id;
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(batchPath(x.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{x.id}</span>
                    </span>
                    <span className="picker__subtitle">
                      {x.ledger} · {x.status}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No batches match “{q}”.</li>}
          </ul>
        </aside>
        <div className="country-main pse-main" key={b.id}>
          <FactCards
            facts={[
              { label: 'Journals', value: t.n, icon: Layers, tone: 'purple' },
              { label: 'Total debits (NGN)', value: fmtNum(t.dr), icon: Sigma, tone: 'blue' },
              { label: 'Total credits (NGN)', value: fmtNum(t.cr), icon: Sigma, tone: 'green' },
              { label: 'Difference (NGN)', value: fmtNum(t.diff), icon: CheckCircle2, tone: 'amber' },
            ]}
          />
          <Panel title="Journals in this batch" count={rows.length} className="pso-latest pjn-batch-jnl">
            <DataTable columns={columns} rows={rows} pageSize={15} onRowClick={(j) => setOpen(j.id)} empty={<EmptyState icon={Layers} title="No journals in this batch" />} />
          </Panel>
        </div>
      </div>
      <JournalPanel id={open} onClose={() => setOpen(null)} onReverse={setReversing} />
      <ReverseDialog id={reversing} onClose={() => setReversing(null)} onDone={(rid) => setOpen(rid)} />
    </div>
  );
}
