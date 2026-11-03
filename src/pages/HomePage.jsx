import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Ban,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  Eye,
  Gauge,
  HandCoins,
  Hourglass,
  Landmark,
  Layers,
  LayoutGrid,
  MoreVertical,
  Pencil,
  Plus,
  SearchX,
  SlidersHorizontal,
  Wallet,
  Workflow,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import KpiCard from '../components/KpiCard.jsx';
import Panel from '../components/Panel.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useToast } from '../components/Toast.jsx';
import { downloadCsv } from '../utils/csv.js';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import Menu from '../components/Menu.jsx';
import { CURRENT_USER, DEALS, TRANSACTION_VOLUME as VOLUME, UNSETTLED_DEALS, WORKFLOW_TASKS } from '../data/mockData.js';
import { formatCompactMoney, formatDate, formatDateTime, formatMoney, initials } from '../utils/format.js';
import { batchReviewPath, dealReviewPath } from '../config/dealProducts.js';
import { dealWorkflowTasks, useDeals } from '../data/deals.js';
import { batchWorkflowTasks, useBatches } from '../data/batchDeals.js';
import './HomePage.css';

const DEAL_STATUSES = ['Activated', 'Pending', 'Matured', 'Liquidated'];
const DEAL_PRODUCTS = [...new Set(DEALS.map((d) => d.product))].sort();
// Deal and Batch Deal items come from the live stores; the other tabs are still sample data
const OTHER_TASKS = WORKFLOW_TASKS.map((t) => ({ ...t, product: t.type }));
const reviewPath = (t) => (t.category === 'deal' ? dealReviewPath(t.ref) : t.category === 'batch' ? batchReviewPath(t.ref) : null);

const WORKFLOW_TABS = [
  { value: 'deal', label: 'Deal', icon: Briefcase },
  { value: 'batch', label: 'Batch Deal', icon: Layers },
  { value: 'settlement', label: 'Settlement', icon: HandCoins },
  { value: 'limit', label: 'Limit', icon: Gauge },
];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

const matches = (row, query, fields) => {
  const q = query.trim().toLowerCase();
  return !q || fields.some((f) => String(row[f]).toLowerCase().includes(q));
};

const DEAL_COLUMNS = [
  { key: 'ref', header: 'Deal Ref.', sortable: true, render: (r) => <span className="ref">{r.ref}</span> },
  { key: 'counterparty', header: 'Counterparty', sortable: true, wrap: true },
  { key: 'product', header: 'Product', sortable: true, wrap: true },
  {
    key: 'start',
    header: 'Start Amount',
    align: 'right',
    sortable: true,
    render: (r) => <span className="num">{formatMoney(r.start, r.currency)}</span>,
  },
  {
    key: 'balance',
    header: 'Balance Amount',
    align: 'right',
    sortable: true,
    render: (r) => <span className="num">{formatMoney(r.balance, r.currency)}</span>,
  },
  { key: 'settlement', header: 'Settlement Date', sortable: true, render: (r) => formatDate(r.settlement) },
  { key: 'trade', header: 'Trade Date', sortable: true, render: (r) => formatDate(r.trade) },
  { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> },
  {
    key: 'actions',
    header: <span className="sr-only">Actions</span>,
    width: 40,
    align: 'right',
    render: (r) => (
      <Menu
        label={`Actions for ${r.ref}`}
        triggerClassName="row-action"
        trigger={<MoreVertical size={16} />}
        items={[
          { label: 'View deal', icon: Eye },
          { label: 'Edit deal', icon: Pencil },
          { label: 'Liquidate', icon: Ban, danger: true },
        ]}
      />
    ),
  },
];

const WORKFLOW_COLUMNS = [
  { key: 'ref', header: 'Reference', sortable: true, render: (r) => <span className="ref">{r.ref}</span> },
  { key: 'product', header: 'Product', sortable: true, wrap: true },
  {
    key: 'queue',
    header: 'Queue',
    render: (r) => (
      <span className="queue">
        <span className="queue__from">{r.from}</span>
        <ArrowRight size={14} />
        <span className="queue__to">{r.to}</span>
      </span>
    ),
  },
  {
    key: 'user',
    header: 'Originating User',
    sortable: true,
    render: (r) => (
      <span className="user-cell">
        <span className={`user-cell__avatar${r.user === 'System' ? ' user-cell__avatar--system' : ''}`}>
          {r.user === 'System' ? <Workflow size={12} /> : initials(r.user)}
        </span>
        {r.user}
      </span>
    ),
  },
  {
    key: 'submitted',
    header: 'Submitted',
    sortable: true,
    render: (r) => <span className="muted">{formatDateTime(r.submitted)}</span>,
  },
  { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> },
];

export default function HomePage() {
  const navigate = useNavigate();
  const liveDeals = useDeals();
  const liveBatches = useBatches();
  const allTasks = useMemo(() => [...dealWorkflowTasks(liveDeals), ...batchWorkflowTasks(liveBatches), ...OTHER_TASKS], [liveDeals, liveBatches]);
  const taskStatuses = useMemo(() => [...new Set(allTasks.map((t) => t.status))].sort(), [allTasks]);
  const [currency, setCurrency] = useState('NGN');
  const [dealQuery, setDealQuery] = useState('');
  const [dealStatus, setDealStatus] = useState(ALL);
  const [dealProduct, setDealProduct] = useState(ALL);
  const [workflowTab, setWorkflowTab] = useState('deal');
  const [workflowQuery, setWorkflowQuery] = useState('');
  const [taskStatus, setTaskStatus] = useState(ALL);
  const toast = useToast();

  const countByStatus = (status) => DEALS.filter((d) => d.status === status).length;

  const deals = useMemo(
    () =>
      DEALS.filter(
        (d) =>
          (dealStatus === ALL || d.status === dealStatus) &&
          (dealProduct === ALL || d.product === dealProduct) &&
          matches(d, dealQuery, ['ref', 'counterparty', 'product'])
      ),
    [dealQuery, dealStatus, dealProduct]
  );

  const tasks = useMemo(
    () =>
      allTasks.filter(
        (t) =>
          t.category === workflowTab &&
          (taskStatus === ALL || t.status === taskStatus) &&
          matches(t, workflowQuery, ['ref', 'product', 'user', 'from', 'to'])
      ),
    [allTasks, workflowTab, workflowQuery, taskStatus]
  );

  const workflowTabs = WORKFLOW_TABS.map((t) => ({
    ...t,
    count: allTasks.filter((w) => w.category === t.value).length,
  }));

  const activeTab = WORKFLOW_TABS.find((t) => t.value === workflowTab);
  const activeTabLabel = activeTab.label.toLowerCase();
  const workflowFiltered = Boolean(workflowQuery) || taskStatus !== ALL;

  const exportDeals = () => {
    downloadCsv(
      'my-deals.csv',
      [
        { header: 'Deal ref', value: (d) => d.ref },
        { header: 'Counterparty', value: (d) => d.counterparty },
        { header: 'Product', value: (d) => d.product },
        { header: 'Currency', value: (d) => d.currency },
        { header: 'Start amount', value: (d) => d.start },
        { header: 'Balance amount', value: (d) => d.balance },
        { header: 'Settlement date', value: (d) => d.settlement },
        { header: 'Trade date', value: (d) => d.trade },
        { header: 'Status', value: (d) => d.status },
      ],
      deals
    );
    toast(`Exported ${deals.length} deals`);
  };

  const exportTasks = () => {
    downloadCsv(
      `workflow-${workflowTab}.csv`,
      [
        { header: 'Reference', value: (t) => t.ref },
        { header: 'Product', value: (t) => t.product },
        { header: 'Previous queue', value: (t) => t.from },
        { header: 'Current queue', value: (t) => t.to },
        { header: 'Originating user', value: (t) => t.user },
        { header: 'Submitted', value: (t) => t.submitted },
        { header: 'Status', value: (t) => t.status },
      ],
      tasks
    );
    toast(`Exported ${tasks.length} workflow items`);
  };

  return (
    <div className="home">
      <PageHeader
        title={`${greeting()}, ${CURRENT_USER.firstName}`}
        subtitle="Here’s what’s happening across your treasury today."
        actions={
          <>
            <Button variant="outline" block={false}>
              <LayoutGrid size={16} />
              Manage widgets
            </Button>
            <IconButton label="Page settings" variant="outline">
              <SlidersHorizontal size={18} />
            </IconButton>
          </>
        }
      />

      <section className="home__kpis" aria-label="Key metrics">
        <KpiCard
          label="Unsettled Deals"
          value={UNSETTLED_DEALS}
          icon={Hourglass}
          tone="amber"
          trend={{ value: '8%', direction: 'down', good: true }}
          hint="vs last week"
        />
        <KpiCard
          label="Pending Deals"
          value={countByStatus('Pending')}
          icon={Clock}
          tone="blue"
          trend={{ value: '14%', direction: 'up', good: false }}
          hint="vs last week"
        />
        <KpiCard
          label="Activated Deals"
          value={countByStatus('Activated')}
          icon={CheckCircle2}
          tone="green"
          trend={{ value: '6%', direction: 'up', good: true }}
          hint="vs last week"
        />
        <KpiCard
          label="Vol. of Transaction"
          value={formatCompactMoney(VOLUME[currency], currency)}
          icon={Wallet}
          tone="purple"
          trend={{ value: '12%', direction: 'up', good: true }}
          hint="vs last week"
          action={
            <select
              className="kpi__select"
              value={currency}
              aria-label="Volume currency"
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="NGN">₦ NGN</option>
              <option value="USD">$ USD</option>
            </select>
          }
        />
        <KpiCard
          label="Matured Deals"
          value={countByStatus('Matured')}
          icon={BadgeCheck}
          tone="slate"
          trend={{ value: '3%', direction: 'up', good: true }}
          hint="vs last week"
        />
      </section>

      <Panel
        title="My Deals"
        count={`${DEALS.length} deals`}
        description="All deals you have booked, across every instrument."
        actions={
          <Button block={false}>
            <Plus size={16} />
            New deal
          </Button>
        }
      >
        <TableToolbar
          search={dealQuery}
          onSearch={setDealQuery}
          searchPlaceholder="Search by ref, counterparty or product…"
          filters={[
            { key: 'status', label: 'Status', allLabel: 'All statuses', value: dealStatus, options: DEAL_STATUSES, onChange: setDealStatus },
            { key: 'product', label: 'Product', allLabel: 'All products', value: dealProduct, options: DEAL_PRODUCTS, onChange: setDealProduct },
          ]}
          onExport={exportDeals}
        />
        <DataTable
          columns={DEAL_COLUMNS}
          rows={deals}
          empty={<EmptyState icon={SearchX} title="No matching deals" description="Try a different search term or clear the filters." />}
        />
      </Panel>

      <Panel
        title="Workflow"
        count={`${allTasks.length} items`}
        description="Items moving through approval queues."
      >
        <Tabs label="Workflow type" tabs={workflowTabs} value={workflowTab} onChange={setWorkflowTab} />
        <TableToolbar
          search={workflowQuery}
          onSearch={setWorkflowQuery}
          searchPlaceholder="Search by reference, product or user…"
          filters={[
            { key: 'status', label: 'Status', allLabel: 'All statuses', value: taskStatus, options: taskStatuses, onChange: setTaskStatus },
          ]}
          onExport={exportTasks}
        />
        <DataTable
          columns={[
            ...WORKFLOW_COLUMNS,
            {
              key: 'actions',
              header: <span className="sr-only">Actions</span>,
              width: 40,
              align: 'right',
              render: (r) =>
                reviewPath(r) && (
                  <span onClick={(e) => e.stopPropagation()}>
                    <Menu label={`Actions for ${r.ref}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'View details', icon: Eye, onClick: () => navigate(reviewPath(r)) }]} />
                  </span>
                ),
            },
          ]}
          rows={tasks}
          onRowClick={(r) => reviewPath(r) && navigate(reviewPath(r))}
          empty={
            <EmptyState
              icon={workflowFiltered ? SearchX : activeTab.icon}
              title={workflowFiltered ? 'No matching items' : `No ${activeTabLabel} items in the queue`}
              description={workflowFiltered ? 'Try a different search term or clear the filters.' : 'Items will appear here as soon as they are submitted for approval.'}
            />
          }
        />
      </Panel>

      <div className="home__split">
        <Panel title="Reconciliation">
          <EmptyState
            icon={ArrowLeftRight}
            title="No reconciliation found"
            description="Reconcile transactions to close gaps between your ledger and bank statements."
            action={
              <Button variant="soft" block={false}>
                <Plus size={16} />
                Start reconciliation
              </Button>
            }
          />
        </Panel>
        <Panel title="Fixed Income">
          <EmptyState
            icon={Landmark}
            title="No fixed income found"
            description="You don’t have any fixed-income instruments recorded yet."
            action={
              <Button variant="soft" block={false}>
                <Plus size={16} />
                Book fixed income
              </Button>
            }
          />
        </Panel>
      </div>
    </div>
  );
}
