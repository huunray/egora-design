import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Activity, Banknote, CheckCircle2, PlayCircle, CalendarClock, Clock, Eye, FastForward, Inbox, ListChecks, MoreHorizontal, MoreVertical, RotateCcw, SearchX, StopCircle, User, Workflow as WorkflowIcon, XCircle, Zap } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DateRangeFilter from '../components/DateRangeFilter.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import Callout from '../components/Callout.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import { useToast } from '../components/Toast.jsx';
import { RunProgress } from '../components/BpViewers.jsx';
import { useBpItems } from '../data/bpLibrary.js';
import { workflowPath } from '../data/bpWorkflows.js';
import { batchTotals, useBatches } from '../data/batchDeals.js';
import {
  HISTORY_BASE,
  RUN_STATUSES,
  batchedPath,
  fmtAmount,
  resumeWait,
  retryStep,
  roleOf,
  runEvent,
  runPath,
  runSubject,
  sendToExceptions,
  stopRun,
  useRuns,
  waitKind,
  whereNow,
} from '../data/bpRuns.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import { downloadExcel } from '../utils/csv.js';
import { formatDateTime } from '../utils/format.js';
import './CountryPages.css';
import './BpFlowSteps.css';

const day = (iso) => (iso ? ddmmyyyy(iso.slice(0, 10)) : '—');
// 12/11/2026 08:55 (compact, so wide tables stay narrow)
const stamp = (iso) => { const d = new Date(iso); return `${ddmmyyyy(iso.slice(0, 10))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const inRange = (iso, { from, to }) => (!from || iso.slice(0, 10) >= from) && (!to || iso.slice(0, 10) <= to);
const STATUS_ICONS = { Running: PlayCircle, Waiting: Clock, Completed: CheckCircle2, Stopped: StopCircle };
const BATCH_EVENT = 'Batch Deal Approval';
const openQueues = (r) => r.tasks.filter((k) => k.status === 'Open').map((k) => k.queue);

function Originator({ name, role }) {
  return (
    <span className="bpw-person">
      {name}
      <small>{role}</small>
    </span>
  );
}

/* ======================================================================
 * Workflow History (§13.1, §13.2)
 * ==================================================================== */

// Mode: Single (one item through a workflow) or Batch (pulled in as a batch, e.g. uploaded deals)
const MODES = ['Single', 'Batch'];
// a batch sits in the status tabs by where it is: in the queues (Waiting), Activated (Completed) or Rejected (Stopped)
const BATCH_RUN_STATUS = { Submitted: 'Waiting', Pending: 'Waiting', Activated: 'Completed', Rejected: 'Stopped' };

// one row shape for runs and batches
const runRow = (r) => ({ id: r.id, mode: 'Single', ref: r.ref, product: r.subject, event: runEvent(r), customer: runSubject(r), originator: r.originator, amount: r.amount, currency: r.currency, where: whereNow(r), failure: r.failure, startedAt: r.startedAt, lastAt: r.lastAt, status: r.status, path: runPath(r.id), run: r });
const batchRow = (b) => ({
  id: `batch-${b.ref}`,
  mode: 'Batch',
  ref: b.ref,
  product: b.product,
  event: BATCH_EVENT,
  customer: `${b.dealCount} deals`,
  originator: { name: b.uploadedBy, role: roleOf(b.uploadedBy) },
  amount: batchTotals(b).start,
  currency: b.currency,
  where: b.queue || (b.status === 'Activated' ? 'Activated in Deals' : '—'),
  startedAt: b.submittedAt,
  lastAt: b.updatedAt ?? b.submittedAt,
  status: BATCH_RUN_STATUS[b.status] ?? 'Waiting',
  path: batchedPath(b.ref),
  batch: b,
});

export function WorkflowHistoryPage() {
  const [params, setParams] = useSearchParams();
  const runs = useRuns();
  const batches = useBatches();
  const tab = ['running', 'waiting', 'completed', 'stopped'].includes(params.get('tab')) ? params.get('tab') : 'all';
  // ?mode=batch (or the old ?tab=batch) opens with Mode set to Batch
  const startMode = params.get('mode') === 'batch' || params.get('tab') === 'batch' ? 'Batch' : ALL;
  const all = useMemo(() => [...runs.map(runRow), ...batches.map(batchRow)].sort((x, y) => (y.startedAt ?? '').localeCompare(x.startedAt ?? '')), [runs, batches]);
  const count = (s) => all.filter((r) => r.status === s).length;
  return (
    <div className="bp-page country-page">
      <PageHeader title="Workflow History" subtitle="Every transaction that has passed through a workflow, and everything that happened to it." />
      <Panel>
        <Tabs
          label="Workflow History"
          value={tab}
          onChange={(t) => setParams(t === 'all' ? {} : { tab: t }, { replace: true })}
          tabs={[
            { value: 'all', label: 'All', icon: Activity, count: all.length },
            ...RUN_STATUSES.map((s) => ({ value: s.toLowerCase(), label: s, icon: STATUS_ICONS[s], count: count(s) })),
          ]}
        />
        <RunsTab key={tab} startMode={startMode} rows={tab === 'all' ? all : all.filter((r) => r.status.toLowerCase() === tab)} />
      </Panel>
    </div>
  );
}

function RunsTab({ rows: list, startMode }) {
  const navigate = useNavigate();
  const toast = useToast();
  const queues = useBpItems('queue');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState(startMode);
  const [product, setProduct] = useState(ALL);
  const [event, setEvent] = useState(ALL);
  const [queue, setQueue] = useState(ALL);
  const [range, setRange] = useState({ from: '', to: '' });
  const qName = (id) => queues.find((q) => q.id === id)?.name ?? id;
  const queuesOf = (r) => (r.run ? openQueues(r.run).map(qName) : r.batch?.queue ? [r.batch.queue] : []);

  const products = useMemo(() => [...new Set(list.map((r) => r.product))].sort(), [list]);
  const events = useMemo(() => [...new Set(list.map((r) => r.event))].sort(), [list]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter(
      (r) =>
        (mode === ALL || r.mode === mode) &&
        (product === ALL || r.product === product) &&
        (event === ALL || r.event === event) &&
        (queue === ALL || queuesOf(r).includes(queue)) &&
        inRange(r.startedAt, range) &&
        (!q || [r.ref, r.customer, r.originator.name, r.product, r.event].some((x) => String(x).toLowerCase().includes(q)))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, query, mode, product, event, queue, range, queues]);

  const exportExcel = () => {
    downloadExcel(
      'workflow-history.xls',
      [
        { header: 'Reference', value: (r) => r.ref },
        { header: 'Mode', value: (r) => r.mode },
        { header: 'Product', value: (r) => r.product },
        { header: 'Event', value: (r) => r.event },
        { header: 'Customer/Item', value: (r) => r.customer },
        { header: 'Originator', value: (r) => `${r.originator.name} (${r.originator.role})` },
        { header: 'Amount', value: (r) => (r.amount == null ? '' : fmtAmount(r.amount, r.currency)) },
        { header: 'Where It Is Now', value: (r) => r.where },
        { header: 'Started', value: (r) => formatDateTime(r.startedAt) },
        { header: 'Last Activity', value: (r) => formatDateTime(r.lastAt) },
        { header: 'Status', value: (r) => r.status },
      ],
      rows
    );
    toast(`Exported ${rows.length} items to Excel`);
  };

  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_r, i) => <span className="muted num">{i + 1}</span> },
    {
      key: 'ref',
      header: 'Reference',
      sortable: true,
      render: (r) => (
        <Link to={r.path} className="cell-link" onClick={(e) => e.stopPropagation()}>
          <b className="ref">{r.ref}</b>
        </Link>
      ),
    },
    { key: 'product', header: 'Product', sortable: true },
    { key: 'event', header: 'Event', sortable: true },
    { key: 'customer', header: 'Customer/Item', sortable: true },
    { key: 'originator', header: 'Originator', sortable: true, sortValue: (r) => r.originator.name, render: (r) => <Originator {...r.originator} /> },
    { key: 'amount', header: 'Amount', align: 'right', sortable: true, sortValue: (r) => r.amount ?? -1, render: (r) => <span className="num">{r.amount == null ? '—' : fmtAmount(r.amount, r.currency)}</span> },
    { key: 'where', header: 'Where It Is Now', sortable: true, render: (r) => <span className={r.failure ? 'bpw-failed' : undefined}>{r.where}</span> },
    { key: 'lastAt', header: 'Last Activity', sortable: true, render: (r) => stamp(r.lastAt) },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${r.ref}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: r.batch ? 'View Details' : 'View run', icon: Eye, onClick: () => navigate(r.path) }]} />
        </span>
      ),
    },
  ];

  return (
    <>
      <TableToolbar
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Search by reference, customer, originator, product or event…"
        filters={[
          { key: 'mode', label: 'Mode', allLabel: 'All', value: mode, options: MODES, onChange: setMode },
          { key: 'product', label: 'Product', allLabel: 'All', value: product, options: products, onChange: setProduct },
          { key: 'event', label: 'Event', allLabel: 'All', value: event, options: events, onChange: setEvent },
          { key: 'queue', label: 'Queue', allLabel: 'All', value: queue, options: [...new Set([...queues.map((q) => q.name), ...list.map((r) => r.batch?.queue).filter(Boolean)])], onChange: setQueue },
        ]}
        extra={<DateRangeFilter label="Started" from={range.from} to={range.to} onChange={setRange} />}
        extraActive={Boolean(range.from || range.to)}
        onClearExtra={() => setRange({ from: '', to: '' })}
        onExport={exportExcel}
      />
      <DataTable
        columns={columns}
        rows={rows}
        pageSize={10}
        compact
        onRowClick={(r) => navigate(r.path)}
        empty={list.length ? <EmptyState icon={SearchX} title="No matching items" description="Try a different reference or customer, or clear the filters." /> : <EmptyState icon={WorkflowIcon} title="Nothing here" description="Items appear when a published workflow is started or a batch is uploaded." />}
      />
    </>
  );
}

/* ======================================================================
 * Workflow run page (§13.3)
 * ==================================================================== */

const REASONS = {
  retry: { title: 'Retry step', confirm: 'Retry step', icon: RotateCcw, tone: 'neutral', text: (r) => `“${r.failure?.step}” runs again.` },
  exceptions: { title: 'Send to Exceptions queue', confirm: 'Send to Exceptions queue', icon: Inbox, tone: 'warning', text: () => 'Someone fixes it there; the run resumes from the failed step.' },
  stop: { title: 'Stop the workflow', confirm: 'Stop the workflow', icon: StopCircle, tone: 'danger', text: () => "The run ends and its open tasks close. This can't be undone." },
};

function ReasonDialog({ kind, run, onClose }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const cfg = REASONS[kind];
  const confirm = () => {
    setTried(true);
    if (!reason.trim()) return;
    if (kind === 'retry') retryStep(run.id, reason.trim());
    if (kind === 'exceptions') sendToExceptions(run.id, reason.trim());
    if (kind === 'stop') stopRun(run.id, reason.trim());
    toast(kind === 'retry' ? 'Step retried' : kind === 'exceptions' ? 'Sent to the Exceptions queue' : `${run.ref} stopped`);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`${cfg.title} · ${run.ref}`}
      description={cfg.text(run)}
      icon={cfg.icon}
      tone={cfg.tone}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button variant={kind === 'stop' ? 'danger' : 'primary'} block={false} disabled={!reason.trim()} onClick={confirm}>
            {cfg.confirm}
          </Button>
        </>
      }
    >
      <TextAreaField label="Reason" required rows={3} maxLength={255} value={reason} error={tried && !reason.trim() ? 'Enter a reason' : undefined} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

export function RunPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const runs = useRuns();
  useBpItems('queue');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('overview');
  const [asking, setAsking] = useState(null);
  const run = runs.find((r) => r.id === id);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return runs.filter((r) => !s || `${r.ref} ${r.workflowName} ${runSubject(r)}`.toLowerCase().includes(s));
  }, [runs, q]);

  if (!run) {
    return (
      <div className="bp-page country-page">
        <PageHeader backTo={HISTORY_BASE} title="Workflow run" />
        <Panel>
          <EmptyState icon={SearchX} title="Run not found" description="Runs are kept in this browser session only. Go back to Workflow History to pick another." />
        </Panel>
      </div>
    );
  }

  const setup = run.kind === 'setup';
  const finished = run.status === 'Completed' || run.status === 'Stopped';
  const waiting = waitKind(run);
  const t = run.terms ?? {};
  const activity = [...run.activity].reverse().map((a) => ({ key: a.id, title: a.text, by: a.by, at: a.at, time: formatDateTime(a.at), note: a.note }));

  return (
    <div className="bp-page country-page">
      <PageHeader
        backTo={HISTORY_BASE}
        title="Workflow run"
        actions={
          <div className="country-actions">
            {run.failure && (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => setAsking('exceptions')}>
                  <Inbox size={14} />
                  Send to Exceptions queue
                </Button>
                <Button block={false} className="btn--sm" onClick={() => setAsking('retry')}>
                  <RotateCcw size={14} />
                  Retry step
                </Button>
              </>
            )}
            {waiting === 'event' && (
              <Button block={false} className="btn--sm" onClick={() => (resumeWait(run.id, 'event'), toast('The event arrived. The run moved on.'))}>
                <Zap size={14} />
                The event arrives (demo)
              </Button>
            )}
            {waiting === 'time' && (
              <Button block={false} className="btn--sm" onClick={() => (resumeWait(run.id, 'skip'), toast('Wait skipped. The run moved on.'))}>
                <FastForward size={14} />
                Skip the wait (demo)
              </Button>
            )}
            {!finished && <Menu label={`Actions for ${run.ref}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={[{ label: 'Stop the workflow', icon: StopCircle, danger: true, onClick: () => setAsking('stop') }]} />}
          </div>
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Runs">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search runs…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((r) => {
              const current = r.id === run.id;
              return (
                <li key={r.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(runPath(r.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{r.ref}</span>
                    </span>
                    <span className="picker__subtitle">
                      {r.workflowName} · {r.status}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No runs match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={run.id}>
          {run.failure && (
            <Callout
              tone="danger"
              icon={XCircle}
              title={`${run.failure.step} failed`}
              actions={
                <>
                  <Button block={false} variant="neutral" className="btn--sm" onClick={() => setAsking('exceptions')}>
                    Send to Exceptions queue
                  </Button>
                  <Button block={false} className="btn--sm" onClick={() => setAsking('retry')}>
                    Retry step
                  </Button>
                </>
              }
            >
              {run.failure.reason} · {formatDateTime(run.failure.at)}
            </Callout>
          )}

          <RecordHero
            visual={<WorkflowIcon size={26} strokeWidth={1.7} />}
            tag={<span className="bpw-tag">{run.ref}</span>}
            title={
              <Link to={workflowPath(run.workflowId)} className="bpw-hero-link">
                {run.workflowName}
              </Link>
            }
            subtitle={`Version ${run.version} · ${whereNow(run)}`}
            status={run.status}
            highlights={[
              { icon: CalendarClock, text: `Started ${formatDateTime(run.startedAt)}` },
              { icon: Clock, text: `Last activity ${formatDateTime(run.lastAt)}` },
            ]}
          />

          <div className="bpw-facts3">
          <FactCards
            facts={[
              { label: setup ? 'Item' : 'Customer', value: runSubject(run), icon: setup ? ListChecks : User, tone: 'purple' },
              { label: 'Amount', value: setup ? '—' : fmtAmount(run.amount, run.currency), icon: Banknote, tone: 'green' },
              { label: 'Originator', value: `${run.originator.name} · ${run.originator.role}`, icon: User, tone: 'blue' },
            ]}
          />
          </div>

          <Panel className="bpw-tabbar">
            <Tabs
              label="Run"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'overview', label: 'Overview' },
                { value: 'progress', label: 'Progress', count: run.trace.length },
              ]}
            />
          </Panel>
          {tab === 'overview' ? (
                setup ? (
                  <>
                    <DetailSection
                      title="Overview"
                      fields={[
                        ['Reference', run.ref],
                        ['Record type', run.subject],
                        ['Event', runEvent(run)],
                        ['Item', run.item],
                        ['Where It Is Now', whereNow(run)],
                        ['Status', <StatusPill key="s" status={run.status} />],
                      ]}
                    />
                    <DetailSection
                      title="The change"
                      fields={[
                        ['Item', run.item],
                        ['Change', run.change],
                        ['Submitted by', `${run.originator.name} · ${run.originator.role}`],
                        ['Submitted', formatDateTime(run.startedAt)],
                      ]}
                    />
                  </>
                ) : (
                  <>
                    <DetailSection
                      title="Deal overview"
                      fields={[
                        ['Reference', run.ref],
                        ['Product', run.subject],
                        ['Event', runEvent(run)],
                        ['Customer', run.customer],
                        ['Amount', fmtAmount(run.amount, run.currency)],
                        ['Where It Is Now', whereNow(run)],
                      ]}
                    />
                    <DetailSection
                      title="Deal terms"
                      fields={[
                        ['Trade date', day(t.tradeDate)],
                        ['Value date', day(t.valueDate)],
                        ['Maturity date', day(t.maturityDate)],
                        ['Rate or price', t.rate ?? '—'],
                        ['Trading book', t.book ?? '—'],
                        ['Confirmed', t.confirmed ? 'Yes' : 'No'],
                        ['Currency', run.currency],
                        ['Settlement instructions', t.ssi ?? '—'],
                        ['Route', t.route ?? '—'],
                      ]}
                    />
                  </>
                )
              ) : (
            <Panel>
              <div className="bpw-tab-body">
                <RunProgress run={run} />
              </div>
            </Panel>
          )}

          <RecordActivity items={activity} seeded={false} />
        </div>
      </div>

      {asking && <ReasonDialog kind={asking} run={run} onClose={() => setAsking(null)} />}
    </div>
  );
}
