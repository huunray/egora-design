import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, MoreVertical, SearchX } from 'lucide-react';
import Panel from './Panel.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL } from './FilterSelect.jsx';
import DateRangeFilter from './DateRangeFilter.jsx';
import DataTable from './DataTable.jsx';
import ColumnPicker from './ColumnPicker.jsx';
import StatusPill from './StatusPill.jsx';
import EmptyState from './EmptyState.jsx';
import Menu from './Menu.jsx';
import { useToast } from './Toast.jsx';
import { dealPath } from '../config/dealProducts.js';
import { DEAL_STATUSES, productName } from '../data/deals.js';
import useDealActions from '../hooks/useDealActions.jsx';
import { downloadCsv } from '../utils/csv.js';
import { formatDate, formatMoney } from '../utils/format.js';

// The My Deals table: search (reference or counterparty), Product / Status / Currency, a Settlement Date range, CSV export
export default function MyDealsTable({ deals }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { itemsFor, dialogs } = useDealActions();
  const [query, setQuery] = useState('');
  const [product, setProduct] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [currency, setCurrency] = useState(ALL);
  const [range, setRange] = useState({ from: '', to: '' });
  const [hidden, setHidden] = useState(() => new Set());

  const productOptions = useMemo(() => [...new Set(deals.map(productName))].sort(), [deals]);
  const currencyOptions = useMemo(() => [...new Set(deals.map((d) => d.currency))].sort(), [deals]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return deals.filter(
      (d) =>
        (!q || d.ref.toLowerCase().includes(q) || d.counterpartyName.toLowerCase().includes(q)) &&
        (product === ALL || productName(d) === product) &&
        (status === ALL || d.status === status) &&
        (currency === ALL || d.currency === currency) &&
        (!range.from || d.settlement >= range.from) &&
        (!range.to || d.settlement <= range.to)
    );
  }, [deals, query, product, status, currency, range]);

  const exportCsv = () => {
    downloadCsv(
      'my-deals.csv',
      [
        { header: 'Reference', value: (d) => d.ref },
        { header: 'Counterparty', value: (d) => d.counterpartyName },
        { header: 'Product', value: productName },
        { header: 'Currency', value: (d) => d.currency },
        { header: 'Start Amount', value: (d) => d.start },
        { header: 'Balance Amount', value: (d) => d.balance },
        { header: 'Settlement Date', value: (d) => d.settlement },
        { header: 'Trade Date', value: (d) => d.trade },
        { header: 'Status', value: (d) => d.status },
      ],
      rows
    );
    toast(`Exported ${rows.length} deals`);
  };

  const all = [
    { key: 'sn', header: 'S/N', width: 56, render: (_d, i) => <span className="muted num">{i + 1}</span> },
    { key: 'ref', header: 'Reference', sortable: true, render: (d) => <b className="ref num">{d.ref}</b> },
    { key: 'counterparty', header: 'Counterparty', sortable: true, wrap: true, sortValue: (d) => d.counterpartyName, render: (d) => d.counterpartyName },
    { key: 'product', header: 'Product', sortable: true, wrap: true, sortValue: productName, render: productName },
    { key: 'start', header: 'Start Amount', align: 'right', sortable: true, render: (d) => <span className="num">{formatMoney(d.start, d.currency)}</span> },
    { key: 'balance', header: 'Balance Amount', align: 'right', sortable: true, render: (d) => <span className="num">{formatMoney(d.balance, d.currency)}</span> },
    { key: 'settlement', header: 'Settlement Date', sortable: true, render: (d) => formatDate(d.settlement) },
    { key: 'trade', header: 'Trade Date', sortable: true, render: (d) => formatDate(d.trade) },
    { key: 'status', header: 'Status', sortable: true, render: (d) => <StatusPill status={d.status} /> },
  ];
  const pickable = all.filter((c) => c.key !== 'sn' && c.key !== 'ref').map((c) => ({ key: c.key, label: c.header }));
  const columns = [
    ...all.filter((c) => !hidden.has(c.key)),
    {
      key: 'actions',
      header: <ColumnPicker columns={pickable} hidden={hidden} onToggle={(k) => setHidden((h) => { const n = new Set(h); n.has(k) ? n.delete(k) : n.add(k); return n; })} />,
      width: 36,
      align: 'right',
      render: (d) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${d.ref}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(d)} />
        </span>
      ),
    },
  ];

  return (
    <Panel>
      <TableToolbar
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Search reference or counterparty…"
        filters={[
          { key: 'product', label: 'Product', allLabel: 'All', value: product, options: productOptions, onChange: setProduct },
          { key: 'status', label: 'Status', allLabel: 'All', value: status, options: DEAL_STATUSES, onChange: setStatus },
          { key: 'ccy', label: 'Currency', allLabel: 'All', value: currency, options: currencyOptions, onChange: setCurrency },
        ]}
        extra={<DateRangeFilter label="Settlement Date" from={range.from} to={range.to} onChange={setRange} />}
        extraActive={Boolean(range.from || range.to)}
        onClearExtra={() => setRange({ from: '', to: '' })}
        onExport={exportCsv}
      />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey="ref"
        pageSize={10}
        compact
        onRowClick={(d) => navigate(dealPath(d.ref))}
        empty={
          deals.length === 0 ? (
            <EmptyState icon={Briefcase} title="No deals yet" description="Create the first deal with New Deal." />
          ) : (
            <EmptyState icon={SearchX} title="No matching deals" description="Try a different search term or clear the filters." />
          )
        }
      />
      {dialogs}
    </Panel>
  );
}
