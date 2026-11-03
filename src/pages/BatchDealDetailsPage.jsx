import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Banknote, CalendarClock, FileSpreadsheet, Layers, PauseCircle, SearchX, Send, Wallet, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SearchField from '../components/SearchField.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DateRangeFilter from '../components/DateRangeFilter.jsx';
import DataTable from '../components/DataTable.jsx';
import ColumnPicker from '../components/ColumnPicker.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import Callout from '../components/Callout.jsx';
import Badge from '../components/Badge.jsx';
import WorkflowDecision from '../components/WorkflowDecision.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { useToast } from '../components/Toast.jsx';
import { BATCHES_BASE, batchPath, slugToRef } from '../config/dealProducts.js';
import { batchTotals, batchesStore, dealsOf, isInWorkflow, nextQueue, useBatches } from '../data/batchDeals.js';
import { formatDateTime, formatDay, formatMoney } from '../utils/format.js';
import '../components/RecordPicker.css';
import './CountryPages.css'; // the Version 1 master/detail layout (mini list + main column)
import './BatchDealPages.css';

/* ---------- pieces shared by the view and the approver's review ---------- */

const BANNER = {
  Submitted: { tone: 'info', icon: Send },
  Pending: { tone: 'warning', icon: PauseCircle },
  Rejected: { tone: 'danger', icon: XCircle },
};

// Submitted / Pending / Rejected: status · queue, with the reason of the last pend or rejection
function WorkflowBanner({ batch }) {
  if (!isInWorkflow(batch)) return null;
  const { tone, icon } = BANNER[batch.status];
  const last = [...batch.history].reverse().find((h) => /^(Pended|Rejected)/.test(h.action));
  const reasoned = batch.status !== 'Submitted' && last;
  return (
    <Callout tone={tone} icon={icon} title={`${batch.status} · ${batch.queue} queue`}>
      {reasoned && (
        <>
          {last.by} {batch.status === 'Pending' ? 'pended' : 'rejected'} this on {formatDateTime(last.at)}: “{last.note}”
        </>
      )}
    </Callout>
  );
}

function BatchHero({ batch, withStatus }) {
  return (
    <RecordHero
      visual={<Layers size={26} strokeWidth={1.7} />}
      title={batch.product}
      subtitle={batch.subType}
      status={withStatus ? batch.status : undefined}
      highlights={[
        { icon: CalendarClock, text: `Submitted ${formatDateTime(batch.submittedAt)}` },
        { icon: FileSpreadsheet, text: `${batch.dealCount} deals` },
      ]}
    />
  );
}

function BatchInfo({ batch }) {
  return (
    <DetailSection
      title="Batch Info"
      fields={[
        ['Batch Reference', <span key="r" className="num">{batch.ref}</span>],
        ['Product', batch.product],
        ['Sub-Type', batch.subType],
        ['Submitted Date & Time', formatDateTime(batch.submittedAt)],
        ['Uploaded By', batch.uploadedBy],
      ]}
    />
  );
}

const DEAL_COLUMNS = [
  { key: 'sn', header: 'S/N', width: 56, render: (_d, i) => <span className="muted num">{i + 1}</span> },
  { key: 'ref', header: 'Deal Reference', sortable: true, render: (d) => <span className="ref">{d.ref}</span> },
  { key: 'counterparty', header: 'Counterparty', sortable: true, wrap: true },
  { key: 'product', header: 'Product', sortable: true },
  { key: 'startAmount', header: 'Start Amount', sortable: true, align: 'right', render: (d) => <span className="num">{formatMoney(d.startAmount, d.currency)}</span> },
  { key: 'balanceAmount', header: 'Balance Amount', sortable: true, align: 'right', render: (d) => <span className="num">{formatMoney(d.balanceAmount, d.currency)}</span> },
  { key: 'settlementDate', header: 'Settlement Date', sortable: true, render: (d) => <span className="muted">{formatDay(d.settlementDate)}</span> },
  { key: 'tradeDate', header: 'Trade Date', sortable: true, render: (d) => <span className="muted">{formatDay(d.tradeDate)}</span> },
];
const PICKABLE = DEAL_COLUMNS.filter((c) => c.key !== 'sn' && c.key !== 'ref').map((c) => ({ key: c.key, label: c.header }));

// The batch's deals: show / hide columns only, same filters as My Deals, no export, 10 rows a page
function DealsPanel({ batch, withCount }) {
  const deals = dealsOf(batch);
  const [query, setQuery] = useState('');
  const [product, setProduct] = useState(ALL);
  const [currency, setCurrency] = useState(ALL);
  const [range, setRange] = useState({ from: '', to: '' });
  const [hidden, setHidden] = useState(() => new Set());

  const productOptions = useMemo(() => [...new Set(deals.map((d) => d.product))].sort(), [deals]);
  const currencyOptions = useMemo(() => [...new Set(deals.map((d) => d.currency))].sort(), [deals]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return deals.filter(
      (d) =>
        (product === ALL || d.product === product) &&
        (currency === ALL || d.currency === currency) &&
        (!range.from || d.settlementDate >= range.from) &&
        (!range.to || d.settlementDate <= range.to) &&
        (!q || [d.ref, d.counterparty, d.product].some((v) => v.toLowerCase().includes(q)))
    );
  }, [deals, query, product, currency, range]);

  const toggleColumn = (k) =>
    setHidden((h) => {
      const n = new Set(h);
      n.has(k) ? n.delete(k) : n.add(k);
      return n;
    });
  const columns = [
    ...DEAL_COLUMNS.filter((c) => !hidden.has(c.key)),
    { key: 'actions', header: <ColumnPicker columns={PICKABLE} hidden={hidden} onToggle={toggleColumn} />, width: 36, align: 'right', render: () => null },
  ];

  return (
    <Panel title="Deals" count={withCount ? deals.length : undefined}>
      <TableToolbar
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Search deal reference, counterparty or product…"
        filters={[
          { key: 'product', label: 'Product', allLabel: 'All', value: product, options: productOptions, onChange: setProduct },
          { key: 'currency', label: 'Currency', allLabel: 'All', value: currency, options: currencyOptions, onChange: setCurrency },
        ]}
        extra={<DateRangeFilter label="Settlement Date" from={range.from} to={range.to} onChange={setRange} />}
        extraActive={Boolean(range.from || range.to)}
        onClearExtra={() => setRange({ from: '', to: '' })}
      />
      <DataTable columns={columns} rows={rows} pageSize={10} compact empty={<EmptyState icon={SearchX} title="No matching deals" description="Try a different search term or clear the filters." />} />
    </Panel>
  );
}

function NotFound({ backTo }) {
  return (
    <div className="batch-page">
      <PageHeader backTo={backTo} title="Batch Deals" />
      <Panel>
        <EmptyState icon={SearchX} title="Batch not found" description="Go back to the list to pick another." />
      </Panel>
    </div>
  );
}

/* ---------- view: mini list on the left, details on the right ---------- */

function BatchView() {
  const { ref: slug } = useParams();
  const navigate = useNavigate();
  const batches = useBatches();
  const [q, setQ] = useState('');
  const batch = batches.find((b) => b.ref === slugToRef(slug));

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return batches.filter((b) => !s || `${b.ref} ${b.product} ${b.subType}`.toLowerCase().includes(s));
  }, [batches, q]);

  if (!batch) return <NotFound backTo={BATCHES_BASE} />;

  const totals = batchTotals(batch);
  // oldest decision first, ending with the queue the batch is waiting in
  const activity = [...batch.history];
  if (isInWorkflow(batch)) activity.push({ id: 'current-queue', action: 'Is the current queue', by: batch.queue, at: new Date().toISOString() });
  const items = toTimelineItems(activity.reverse(), formatDateTime);

  return (
    <div className="batch-page">
      <PageHeader backTo={BATCHES_BASE} title="Batch Deals" />

      <div className="country-split">
        <aside className="country-mini" aria-label="Batches">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search batches…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((b) => {
              const current = b.ref === batch.ref;
              return (
                <li key={b.ref}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(batchPath(b.ref))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{b.ref}</span>
                    </span>
                    <span className="picker__subtitle">
                      {b.product} · {b.subType}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No batches match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={batch.ref}>
          <WorkflowBanner batch={batch} />
          <BatchHero batch={batch} withStatus />
          <FactCards
            facts={[
              { label: 'Deals in batch', value: batch.dealCount, icon: Layers, tone: 'purple' },
              { label: 'Start amount', value: formatMoney(totals.start, batch.currency), icon: Banknote, tone: 'blue' },
              { label: 'Balance amount', value: formatMoney(totals.balance, batch.currency), icon: Wallet, tone: 'green' },
            ]}
          />
          <BatchInfo batch={batch} />
          <DealsPanel batch={batch} withCount />
          <RecordActivity items={items} />
        </div>
      </div>
    </div>
  );
}

/* ---------- the approver's review (Home › Workflow › Batch Deal) ---------- */

function BatchReview() {
  const { ref: slug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const batch = useBatches().find((b) => b.ref === slugToRef(slug));

  if (!batch) return <NotFound backTo="/home" />;

  const next = nextQueue(batch);
  const closed = batch.status === 'Rejected' ? 'This batch was rejected.' : batch.status === 'Activated' ? 'This batch is already activated.' : null;
  const blocked = { approve: closed, reject: closed, pend: closed };

  const approve = () => {
    const r = batchesStore.approve(batch.ref);
    if (r?.activated) {
      toast(`${batch.ref} activated`);
      navigate(BATCHES_BASE);
    } else {
      toast(`${batch.ref} moved to the ${r?.queue} queue`);
      navigate('/home');
    }
  };
  const reject = (reason) => {
    batchesStore.reject(batch.ref, reason);
    toast(`${batch.ref} rejected`);
    navigate('/home');
  };
  const pend = (reason) => {
    batchesStore.pend(batch.ref, reason);
    toast(`${batch.ref} pended`);
    navigate('/home');
  };

  return (
    <div className="batch-page batch-review">
      <PageHeader backTo="/home" title={batch.ref} subtitle={`${batch.product} › ${batch.subType}`} actions={batch.queue && <Badge>{batch.queue} Queue</Badge>} />
      <WorkflowBanner batch={batch} />
      <BatchHero batch={batch} />
      <DealsPanel batch={batch} />
      <BatchInfo batch={batch} />
      <WorkflowDecision subject={batch.ref} nextQueue={next} blocked={blocked} onCancel={() => navigate('/home')} onApprove={approve} onReject={reject} onPend={pend} />
    </div>
  );
}

export default function BatchDealDetailsPage({ mode }) {
  return mode === 'review' ? <BatchReview /> : <BatchView />;
}
