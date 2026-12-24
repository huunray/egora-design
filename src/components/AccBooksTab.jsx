// PARKED 21 Dec 2026: Accounting Books were redone in src/pages/AccBookPages.jsx. Not routed; kept in case the user wants it back.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookCopy, Eye, FileSpreadsheet, MoreVertical, Pencil, Plus, SearchX, Trash2 } from 'lucide-react';
import Panel from './Panel.jsx';
import Button from './Button.jsx';
import Menu from './Menu.jsx';
import DataTable from './DataTable.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL } from './FilterSelect.jsx';
import EmptyState from './EmptyState.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useToast } from './Toast.jsx';
import { AccStatus } from './AccShared.jsx';
import { BOOK_NEW, BOOK_STATUSES, CLASSIFICATION_INFO, bookEditPath, bookHasPostings, bookPath, canConfigure, classifications, deleteBook, gaaps, linkedTradingBooks, msg, useAccounting } from '../data/accounting.js';
import { downloadExcel } from '../utils/csv.js';
import '../pages/AccSetup.css';

const EXPORT = [
  { header: 'Book ID', value: (b) => b.id },
  { header: 'Name', value: (b) => b.name },
  { header: 'Description', value: (b) => b.description },
  { header: 'Classification', value: (b) => b.classification },
  { header: 'Financial Standard', value: (b) => b.gaap },
  { header: 'Functional Currency', value: (b) => b.currency },
  { header: 'Linked trading books', value: (b) => linkedTradingBooks(b.id).length },
  { header: 'Status', value: (b) => b.status },
  { header: 'Approval', value: (b) => b.approval },
];

// SCR-01: the books that collect postings, one financial standard and classification each
export default function AccBooksTab() {
  const { books, role } = useAccounting();
  const navigate = useNavigate();
  const toast = useToast();
  const admin = canConfigure(role);
  const [q, setQ] = useState('');
  const [cls, setCls] = useState(ALL);
  const [gaap, setGaap] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [dialog, setDialog] = useState(null);

  const needle = q.trim().toLowerCase();
  const rows = books.filter(
    (b) =>
      (!needle || [b.id, b.name, b.description].some((t) => t?.toLowerCase().includes(needle))) &&
      (cls === ALL || b.classification === cls) &&
      (gaap === ALL || b.gaap === gaap) &&
      (status === ALL || b.status === status)
  );
  const subject = dialog ? books.find((b) => b.id === dialog.id) : null;
  const close = () => setDialog(null);

  const askDelete = (b) => {
    if (bookHasPostings(b.id)) {
      toast(msg('ACC-004'), { tone: 'warning' });
      return setDialog({ type: 'blocked', id: b.id });
    }
    setDialog({ type: 'delete', id: b.id });
  };

  const itemsFor = (b) => [
    { label: 'View', icon: Eye, onClick: () => navigate(bookPath(b.id)) },
    ...(admin
      ? [
          { label: 'Edit', icon: Pencil, disabled: b.pending?.type === 'edit', disabledReason: 'A change is waiting for approval.', onClick: () => navigate(bookEditPath(b.id)) },
          { label: 'Recycle', icon: Trash2, danger: true, divider: true, onClick: () => askDelete(b) },
        ]
      : []),
  ];

  const columns = [
    { key: 'id', header: 'Book ID', sortable: true, render: (b) => <span className="acc-code">{b.id}</span> },
    { key: 'name', header: 'Name', sortable: true, sortValue: (b) => b.name.toLowerCase(), render: (b) => <b>{b.name}</b> },
    { key: 'description', header: 'Description', render: (b) => <span className="acc-bk-desc" title={b.description}>{b.description || '—'}</span> },
    { key: 'classification', header: 'Classification', sortable: true, render: (b) => <span title={CLASSIFICATION_INFO[b.classification]?.aka}>{b.classification}</span> },
    { key: 'gaap', header: 'Financial Standard', sortable: true },
    { key: 'currency', header: 'Ccy', sortable: true },
    { key: 'status', header: 'Status', sortable: true, render: (b) => <AccStatus status={b.status} approval={b.approval} /> },
    {
      key: 'actions',
      header: '',
      width: 48,
      render: (b) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${b.name}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={itemsFor(b)} />
        </span>
      ),
    },
  ];

  return (
    <>
      <Panel
        title="Accounting Books"
        count={books.length}
        actions={
          admin && (
            <Button block={false} className="btn--sm" onClick={() => navigate(BOOK_NEW)}>
              <Plus size={14} />
              New book
            </Button>
          )
        }
      >
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search book ID, name or description…"
          filters={[
            { key: 'cls', label: 'Classification', value: cls, options: classifications(), onChange: setCls },
            { key: 'gaap', label: 'Financial Standard', value: gaap, options: gaaps(), onChange: setGaap },
            { key: 'status', label: 'Status', value: status, options: BOOK_STATUSES, onChange: setStatus },
          ]}
          actions={
            <Button
              variant="neutral"
              block={false}
              onClick={() => {
                downloadExcel('accounting-books.xls', EXPORT, rows);
                toast(`Exported ${rows.length} book${rows.length === 1 ? '' : 's'} to Excel.`);
              }}
            >
              <FileSpreadsheet size={15} />
              Export to Excel
            </Button>
          }
        />
        <DataTable
          compact
          columns={columns}
          rows={rows}
          pageSize={8}
          onRowClick={(b) => navigate(bookPath(b.id))}
          rowClass={(b) => (b.status === 'Closed' ? 'row-muted' : undefined)}
          empty={<EmptyState icon={rows.length === books.length ? BookCopy : SearchX} title="No books match" description="Try a different search or filter." />}
        />
      </Panel>

      <ConfirmDialog
        open={dialog?.type === 'delete' && Boolean(subject)}
        title={`Recycle ${subject?.name}?`}
        message="The book has no postings, so it can be removed. This can’t be undone."
        confirmLabel="Recycle book"
        onCancel={close}
        onConfirm={() => {
          const r = deleteBook(subject.id);
          toast(r.ok ? `${subject.name} recycled.` : r.error, r.ok ? undefined : { tone: 'warning' });
          close();
        }}
      />
      <ConfirmDialog
        open={dialog?.type === 'blocked' && Boolean(subject)}
        tone="primary"
        title={`${subject?.name} can’t be recycled`}
        message={`${msg('ACC-004')} Closing makes the book read-only: it keeps its postings and takes no new ones.`}
        confirmLabel="Close book instead"
        onCancel={close}
        onConfirm={() => {
          const id = subject.id;
          close();
          navigate(`${bookPath(id)}?close=1`);
        }}
      />
    </>
  );
}
