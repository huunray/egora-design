import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Briefcase, Eye, Gauge, HandCoins, Inbox, LayoutDashboard, MoreVertical, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import HomeDashboards from '../components/HomeDashboards.jsx';
import MyWork from '../components/MyWork.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import MyDealsTable from '../components/MyDealsTable.jsx';
import NewDealMenu from '../components/NewDealMenu.jsx';
import { useToast } from '../components/Toast.jsx';
import { IN_WORKFLOW, batchReviewPath, dealReviewPath } from '../config/dealProducts.js';
import { dealWorkflowTasks, useDeals } from '../data/deals.js';
import { batchWorkflowTasks, useBatches } from '../data/batchDeals.js';
import { CURRENT_USER, WORKFLOW_TASKS } from '../data/mockData.js';
import { downloadCsv } from '../utils/csv.js';
import { formatDateTime } from '../utils/format.js';
import './HomePage.css';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

const HOME_TABS = [
  { value: 'work', label: 'My Work', icon: Briefcase },
  { value: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
];

/* ---------- Workflow card: Deal (live stores, single and batch) · Settlement · Limit (placeholder tasks) ---------- */

const WORKFLOW_TABS = [
  { value: 'deal', label: 'Deal', icon: Briefcase },
  { value: 'settlement', label: 'Settlement', icon: HandCoins },
  { value: 'limit', label: 'Limit', icon: Gauge },
];

// placeholder limit tasks until Configuration › Limits feeds the workflow
const LIMIT_TASKS = [
  { id: 'limit-LMT2026/000214', category: 'limit', ref: 'LMT2026/000214', product: 'Counterparty limit increase', from: 'Risk Review', to: 'CIO Approve', user: 'Femi Adewale', submitted: '2026-11-11T10:20:00', status: 'Submitted' },
  { id: 'limit-LMT2026/000213', category: 'limit', ref: 'LMT2026/000213', product: 'Dealer limit breach', from: '—', to: 'Risk Review', user: 'System', submitted: '2026-11-10T15:05:00', status: 'Pending' },
];
const PLACEHOLDER_TASKS = [...WORKFLOW_TASKS.map((t) => ({ ...t, product: t.type })), ...LIMIT_TASKS].filter((t) => IN_WORKFLOW.includes(t.status));

const reviewPath = (t) => (t.category === 'deal' ? dealReviewPath(t.ref) : t.category === 'batch' ? batchReviewPath(t.ref) : null);
const PAGE_SIZES = [8, 16, 32];
// Mode: Single, or Batch for items pulled in as a batch (an uploaded batch of deals sits under Deal)
const MODES = ['Single', 'Batch'];
const modeOf = (t) => t.mode ?? (t.category === 'batch' ? 'Batch' : 'Single');
const tabOf = (t) => (t.category === 'batch' ? 'deal' : t.category);

function WorkflowCard() {
  const navigate = useNavigate();
  const toast = useToast();
  const deals = useDeals();
  const batches = useBatches();
  const all = useMemo(() => [...dealWorkflowTasks(deals), ...batchWorkflowTasks(batches), ...PLACEHOLDER_TASKS], [deals, batches]);
  const [tab, setTab] = useState('deal');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(ALL);
  const [mode, setMode] = useState(ALL);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((t) => tabOf(t) === tab && (mode === ALL || modeOf(t) === mode) && (status === ALL || t.status === status) && (!q || [t.ref, t.product, t.user, t.from, t.to].some((v) => String(v).toLowerCase().includes(q))));
  }, [all, tab, query, status, mode]);

  const open = (t) => {
    const path = reviewPath(t);
    if (path) navigate(path);
    else toast(`${t.ref} opens from the ${t.category === 'limit' ? 'limit' : 'settlement'} desk`);
  };

  const exportCsv = () => {
    downloadCsv(
      `workflow-${tab}.csv`,
      [
        { header: 'Reference', value: (t) => t.ref },
        { header: 'Mode', value: modeOf },
        { header: 'Product', value: (t) => t.product },
        { header: 'Previous Queue', value: (t) => t.from },
        { header: 'Current Queue', value: (t) => t.to },
        { header: 'Originating User', value: (t) => t.user },
        { header: 'Submitted', value: (t) => t.submitted },
        { header: 'Status', value: (t) => t.status },
      ],
      rows
    );
    toast(`Exported ${rows.length} workflow items`);
  };

  const columns = [
    { key: 'ref', header: 'Reference', sortable: true, render: (t) => <b className="ref num">{t.ref}</b> },
    { key: 'product', header: 'Product', sortable: true, wrap: true },
    {
      key: 'queue',
      header: 'Queue',
      render: (t) => (
        <span className="queue">
          <span>{t.from}</span>
          <ArrowRight size={13} />
          <span className="queue__to">{t.to}</span>
        </span>
      ),
    },
    { key: 'user', header: 'Originating User', sortable: true },
    { key: 'submitted', header: 'Submitted', sortable: true, render: (t) => <span className="muted">{formatDateTime(t.submitted)}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (t) => <StatusPill status={t.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (t) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${t.ref}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'View details', icon: Eye, onClick: () => open(t) }]} />
        </span>
      ),
    },
  ];

  return (
    <Panel title="Workflow" count={all.length}>
      <Tabs label="Workflow type" tabs={WORKFLOW_TABS.map((t) => ({ ...t, count: all.filter((w) => tabOf(w) === t.value).length }))} value={tab} onChange={(v) => (setTab(v), setStatus(ALL), setMode(ALL))} />
      <TableToolbar
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Search reference, product or user…"
        filters={[
          { key: 'mode', label: 'Mode', allLabel: 'All', value: mode, options: MODES, onChange: setMode },
          { key: 'status', label: 'Status', allLabel: 'All', value: status, options: IN_WORKFLOW, onChange: setStatus },
        ]}
        onExport={exportCsv}
      />
      <DataTable
        columns={columns}
        rows={rows}
        pageSize={PAGE_SIZES[0]}
        pageSizes={PAGE_SIZES}
        compact
        onRowClick={open}
        empty={
          query || status !== ALL || mode !== ALL ? (
            <EmptyState icon={SearchX} title="No matching items" description="Try a different search term or clear the filters." />
          ) : (
            <EmptyState icon={Inbox} title="Nothing waiting" description="Items appear here while they move through the approval queues." />
          )
        }
      />
    </Panel>
  );
}

export default function HomePage() {
  const [params, setParams] = useSearchParams();
  const homeTab = params.get('tab') === 'dashboard' ? 'dashboard' : 'work';
  const deals = useDeals();

  return (
    <div className="home">
      <PageHeader
        title={`${greeting()}, ${CURRENT_USER.firstName}`}
        subtitle="Here’s what’s happening across your treasury today."
        actions={
          <SegmentedControl label="Home view" size="sm" options={HOME_TABS} value={homeTab} onChange={(v) => setParams(v === 'dashboard' ? { tab: 'dashboard' } : {}, { replace: true })} />
        }
      />

      {homeTab === 'dashboard' ? (
        <HomeDashboards />
      ) : (
        <>
          <MyWork />
          <WorkflowCard />
          <MyDealsTable deals={deals} title="My Deals" count={deals.length} actions={<NewDealMenu />} />
        </>
      )}
    </div>
  );
}
