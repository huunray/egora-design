import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, Layers, MoreVertical, SearchX, Upload } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DateRangeFilter from '../components/DateRangeFilter.jsx';
import DataTable from '../components/DataTable.jsx';
import ColumnPicker from '../components/ColumnPicker.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import { useToast } from '../components/Toast.jsx';
import { BATCHES_BASE, batchPath } from '../config/dealProducts.js';
import { useBatches } from '../data/batchDeals.js';
import { downloadCsv } from '../utils/csv.js';
import { formatDateTime } from '../utils/format.js';
import './BatchDealPages.css';

const STATUSES = ['Submitted', 'Pending', 'Rejected', 'Activated'];

// local calendar day of an ISO time, for the date range
const localDay = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function BatchDealsListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const batches = useBatches();
  const [query, setQuery] = useState('');
  const [product, setProduct] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [range, setRange] = useState({ from: '', to: '' });
  const [hidden, setHidden] = useState(() => new Set(['uploadedBy']));

  const productOptions = useMemo(() => [...new Set(batches.map((b) => b.product))].sort(), [batches]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return batches.filter((b) => {
      const day = localDay(b.submittedAt);
      return (
        (product === ALL || b.product === product) &&
        (status === ALL || b.status === status) &&
        (!range.from || day >= range.from) &&
        (!range.to || day <= range.to) &&
        (!q || [b.ref, b.product, b.subType].some((v) => v.toLowerCase().includes(q)))
      );
    });
  }, [batches, query, product, status, range]);

  const exportCsv = () => {
    downloadCsv(
      'batch-deals.csv',
      [
        { header: 'Reference', value: (b) => b.ref },
        { header: 'Product', value: (b) => b.product },
        { header: 'Sub-Type', value: (b) => b.subType },
        { header: 'Deals', value: (b) => b.dealCount },
        { header: 'Submitted Date & Time', value: (b) => formatDateTime(b.submittedAt) },
        { header: 'Uploaded By', value: (b) => b.uploadedBy },
        { header: 'Status', value: (b) => b.status },
      ],
      rows
    );
    toast(`Exported ${rows.length} batches`);
  };

  const all = [
    { key: 'sn', header: 'S/N', width: 56, render: (_b, i) => <span className="muted num">{i + 1}</span> },
    {
      key: 'ref',
      header: 'Reference',
      sortable: true,
      render: (b) => (
        <Link to={batchPath(b.ref)} className="ref" onClick={(e) => e.stopPropagation()}>
          {b.ref}
        </Link>
      ),
    },
    { key: 'product', header: 'Product', sortable: true, wrap: true },
    { key: 'subType', header: 'Sub-Type', sortable: true, wrap: true },
    { key: 'dealCount', header: 'Deals', sortable: true, align: 'right', render: (b) => <span className="num">{b.dealCount}</span> },
    { key: 'submittedAt', header: 'Submitted Date & Time', headerWrap: true, sortable: true, render: (b) => <span className="muted">{formatDateTime(b.submittedAt)}</span> },
    { key: 'uploadedBy', header: 'Uploaded By', sortable: true, render: (b) => <span className="muted">{b.uploadedBy}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (b) => <StatusPill status={b.status} /> },
  ];
  const pickable = all.filter((c) => c.key !== 'sn' && c.key !== 'ref').map((c) => ({ key: c.key, label: c.header }));
  const toggleColumn = (k) =>
    setHidden((h) => {
      const n = new Set(h);
      n.has(k) ? n.delete(k) : n.add(k);
      return n;
    });
  const columns = [
    ...all.filter((c) => !hidden.has(c.key)),
    {
      key: 'actions',
      header: <ColumnPicker columns={pickable} hidden={hidden} onToggle={toggleColumn} />,
      width: 36,
      align: 'right',
      render: (b) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${b.ref}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'View Details', icon: Eye, onClick: () => navigate(batchPath(b.ref)) }]} />
        </span>
      ),
    },
  ];

  return (
    <div className="batch-page">
      <PageHeader
        title="Batch Deals"
        actions={
          <Button block={false} onClick={() => navigate(`${BATCHES_BASE}/new`)}>
            <Upload size={16} />
            Upload
          </Button>
        }
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search reference, product or sub-type…"
          filters={[
            { key: 'product', label: 'Product', allLabel: 'All', value: product, options: productOptions, onChange: setProduct },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: STATUSES, onChange: setStatus },
          ]}
          extra={<DateRangeFilter label="Submitted Date" from={range.from} to={range.to} onChange={setRange} />}
          extraActive={Boolean(range.from || range.to)}
          onClearExtra={() => setRange({ from: '', to: '' })}
          onExport={exportCsv}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(b) => navigate(batchPath(b.ref))}
          empty={
            batches.length === 0 ? (
              <EmptyState icon={Layers} title="No batches yet" />
            ) : (
              <EmptyState icon={SearchX} title="No matching batches" description="Try a different search term or clear the filters." />
            )
          }
        />
      </Panel>
    </div>
  );
}
