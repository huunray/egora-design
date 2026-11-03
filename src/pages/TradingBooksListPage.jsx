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
import { ACCOUNTING_BOOKS, BUSINESS_ACTIVITIES, bookOwnerName, findAccountingBook, findLedgerBook, useTradingBooks } from '../data/tradingBooks.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import useBookActions, { BOOKS_BASE, CAN_MAINTAIN_BOOKS, NO_PERMISSION } from '../hooks/useBookActions.jsx';
import { downloadExcel } from '../utils/csv.js';
import './TradingBookPages.css';

const day = (iso) => ddmmyyyy(iso.slice(0, 10));
const bookTypeName = (id) => findAccountingBook(id)?.name ?? id;

export default function TradingBooksListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const books = useTradingBooks();
  const { itemsFor, dialogs } = useBookActions();
  const [query, setQuery] = useState('');
  const [bookType, setBookType] = useState(ALL);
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
        (bookType === ALL || b.accountingBook === bookType) &&
        (activity === ALL || b.businessActivity === activity) &&
        (owner === ALL || bookOwnerName(b) === owner) &&
        (currency === ALL || b.baseCurrency === currency) &&
        (status === ALL || b.status === status) &&
        (!q || [b.id, b.name].some((v) => v.toLowerCase().includes(q)))
    );
  }, [books, query, bookType, activity, owner, currency, status]);

  const exportExcel = () => {
    downloadExcel(
      'trading-books.xls',
      [
        { header: 'Book ID', value: (b) => b.id },
        { header: 'Name', value: (b) => b.name },
        { header: 'Business Activity', value: (b) => b.businessActivity },
        { header: 'Book Type', value: (b) => bookTypeName(b.accountingBook) },
        { header: 'Accounting Book', value: (b) => findLedgerBook(b.ledgerBookId)?.name ?? '' },
        { header: 'Legal Entity', value: bookOwnerName },
        { header: 'Base Currency', value: (b) => b.baseCurrency },
        { header: 'Time Zone', value: (b) => b.timeZone },
        { header: 'EOD', value: (b) => b.eod },
        { header: 'Status', value: (b) => b.status },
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
    { key: 'accountingBook', header: 'Book Type', sortable: true, sortValue: (b) => bookTypeName(b.accountingBook), render: (b) => bookTypeName(b.accountingBook) },
    { key: 'legalEntityId', header: 'Legal Entity', sortable: true, sortValue: bookOwnerName, render: bookOwnerName },
    { key: 'baseCurrency', header: 'Base Ccy', sortable: true, render: (b) => <span className="code-link">{b.baseCurrency}</span> },
    { key: 'createdAt', header: 'Created Date', sortable: true, render: (b) => day(b.createdAt) },
    { key: 'status', header: 'Status', sortable: true, render: (b) => <StatusPill status={b.status} /> },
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
        subtitle="Configured Trading Books — create, view, update and deactivate the books that own every deal."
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
            { key: 'activity', label: 'Business Activity', allLabel: 'All', value: activity, options: BUSINESS_ACTIVITIES, onChange: setActivity },
            { key: 'owner', label: 'Legal Entity', allLabel: 'All', value: owner, options: owners, onChange: setOwner },
            { key: 'currency', label: 'Base Ccy', allLabel: 'All', value: currency, options: currencies, onChange: setCurrency },
            { key: 'bookType', label: 'Book Type', allLabel: 'All', value: bookType, options: ACCOUNTING_BOOKS.map((a) => ({ value: a.id, label: a.name })), onChange: setBookType },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: ['Active', 'Inactive'], onChange: setStatus },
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
