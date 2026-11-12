import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Library, MoreVertical, Plus, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import { useToast } from '../components/Toast.jsx';
import { BUSINESS_ACTIVITIES, FINANCIAL_STANDARDS, bookOwnerName, bookStatus, findCategory, standardShort, useTradingBooks } from '../data/tradingBooks.js';
import { tradingBookRules, useRules } from '../data/rulesEngine.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import useBookActions, { BOOKS_BASE, CAN_MAINTAIN_BOOKS, NO_PERMISSION } from '../hooks/useBookActions.jsx';
import { downloadExcel } from '../utils/csv.js';
import './TradingBookPages.css';

const day = (iso) => ddmmyyyy(iso.slice(0, 10));
const categoryName = (b) => findCategory(b.accountingCategory)?.label ?? '—';
const rulesCount = (b) => tradingBookRules(b.id).length;

export default function TradingBooksListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const books = useTradingBooks();
  useRules();
  const { itemsFor, dialogs } = useBookActions();
  const [query, setQuery] = useState('');
  const [standard, setStandard] = useState(ALL);
  const [activity, setActivity] = useState(ALL);
  const [owner, setOwner] = useState(ALL);
  const [currency, setCurrency] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const owners = useMemo(() => [...new Set(books.map(bookOwnerName))].sort(), [books]);
  const currencies = useMemo(() => [...new Set(books.map((b) => b.baseCurrency))].sort(), [books]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter(
      (b) =>
        (standard === ALL || b.financialStandard === standard) &&
        (activity === ALL || b.businessActivity === activity) &&
        (owner === ALL || bookOwnerName(b) === owner) &&
        (currency === ALL || b.baseCurrency === currency) &&
        (status === ALL || bookStatus(b) === status) &&
        (!q || [b.id, b.name].some((v) => v.toLowerCase().includes(q)))
    );
  }, [books, query, standard, activity, owner, currency, status]);

  const exportExcel = () => {
    downloadExcel(
      'trading-books.xls',
      [
        { header: 'Book ID', value: (b) => b.id },
        { header: 'Name', value: (b) => b.name },
        { header: 'Business Activity', value: (b) => b.businessActivity },
        { header: 'Financial Standard', value: (b) => standardShort(b.financialStandard) },
        { header: 'Category', value: categoryName },
        { header: 'Products', value: (b) => (b.products ?? []).join(', ') },
        { header: 'Posting Rules', value: rulesCount },
        { header: 'Legal Entity', value: bookOwnerName },
        { header: 'Base Currency', value: (b) => b.baseCurrency },
        { header: 'Time Zone', value: (b) => b.timeZone },
        { header: 'Trading Cut-off', value: (b) => b.eod },
        { header: 'Status', value: bookStatus },
        { header: 'Created By', value: (b) => b.createdBy },
        { header: 'Created Date', value: (b) => day(b.createdAt) },
        { header: 'Last Updated', value: (b) => day(b.updatedAt) },
      ],
      rows
    );
    toast(`Exported ${rows.length} trading books to Excel`);
  };

  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_b, i) => <span className="muted num">{i + 1}</span> },
    {
      key: 'id',
      header: 'Book ID',
      sortable: true,
      render: (b) => (
        <Link to={`${BOOKS_BASE}/${b.id}`} className="cell-link" onClick={(e) => e.stopPropagation()}>
          <b className="ref">{b.id}</b>
        </Link>
      ),
    },
    { key: 'name', header: 'Name', sortable: true, wrap: true },
    { key: 'businessActivity', header: 'Business Activity', sortable: true },
    {
      key: 'accounting',
      header: 'Standard · Category',
      sortable: true,
      sortValue: (b) => `${b.financialStandard} ${categoryName(b)}`,
      render: (b) => (
        <span className="tb-std">
          <b>{standardShort(b.financialStandard)}</b> · {categoryName(b)}
        </span>
      ),
    },
    { key: 'legalEntityId', header: 'Legal Entity', sortable: true, sortValue: bookOwnerName, render: bookOwnerName },
    { key: 'baseCurrency', header: 'Base Ccy', sortable: true, render: (b) => <span className="code-link">{b.baseCurrency}</span> },
    { key: 'rules', header: 'Rules', sortable: true, align: 'right', sortValue: rulesCount, render: (b) => <span className="num">{rulesCount(b)}</span> },
    { key: 'status', header: 'Status', sortable: true, sortValue: bookStatus, render: (b) => <StatusPill status={bookStatus(b)} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (b) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${b.name}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(b)} />
        </span>
      ),
    },
  ];

  return (
    <div className="tb-page">
      <PageHeader
        title="Trading Books"
        subtitle="Every deal is booked into one trading book, and every trading book reports to one accounting book."
        actions={
          CAN_MAINTAIN_BOOKS ? (
            <Button block={false} onClick={() => navigate(`${BOOKS_BASE}/new`)}>
              <Plus size={16} />
              New trading book
            </Button>
          ) : (
            <span title={NO_PERMISSION} className="muted">
              Read-only
            </span>
          )
        }
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by book ID or name…"
          filters={[
            { key: 'standard', label: 'Financial Standard', allLabel: 'All', value: standard, options: FINANCIAL_STANDARDS.map((s) => ({ value: s.value, label: s.short })), onChange: setStandard },
            { key: 'activity', label: 'Business Activity', allLabel: 'All', value: activity, options: BUSINESS_ACTIVITIES, onChange: setActivity },
            { key: 'owner', label: 'Legal Entity', allLabel: 'All', value: owner, options: owners, onChange: setOwner },
            { key: 'currency', label: 'Base Ccy', allLabel: 'All', value: currency, options: currencies, onChange: setCurrency },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: ['Active', 'Inactive', 'Pending approval'], onChange: setStatus },
          ]}
          onExport={exportExcel}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          rowClass={(b) => (b.status === 'Inactive' ? 'row-muted' : '')}
          onRowClick={(b) => navigate(`${BOOKS_BASE}/${b.id}`)}
          empty={
            books.length === 0 ? (
              <EmptyState icon={Library} title="No trading books yet" description="Every deal needs a book — create the first one." />
            ) : (
              <EmptyState icon={SearchX} title="No matching trading books" description="Try a different book ID or name, or clear the filters." />
            )
          }
        />
        {dialogs}
      </Panel>
    </div>
  );
}
