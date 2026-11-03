import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BookLock, Eye, History, Library, SearchX, Settings2, TrendingUp } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import Checkbox from '../components/Checkbox.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import RoleMiniList from '../components/RoleMiniList.jsx';
import { useToast } from '../components/Toast.jsx';
import { CAN_MODIFY_AUTHORITIES, NO_MODIFY, ROLES_BASE, WAITING_APPROVAL } from '../data/adminAccess.js';
import { liveRoles, useSystemRoles } from '../data/systemRoles.js';
import { allTradingBooks, bookOwnerName, useTradingBooks } from '../data/tradingBooks.js';
import { ACCESS_LABEL, BOOK_AUTHORITY_BASE, bookAuthorityApproval, bookAuthorityFor, bookChanges, roleBooks, submitBookAuthority, useBookAuthorities } from '../data/bookAuthorities.js';
import { BOOKS_BASE } from '../hooks/useBookActions.jsx';
import { roleDay } from '../hooks/useSystemRoleActions.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { formatDateTime } from '../utils/format.js';
import './CountryPages.css';
import './RolePages.css';
import './AdminViewPages.css';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/**
 * Book Authority for one role (standard master/detail). Configure Books opens in place (`mode="configure"`
 * opens straight into it); Submit sends the whole new book list for approval.
 */
export default function BookAuthorityDetailsPage({ mode }) {
  const { id } = useParams();
  useSystemRoles();
  useBookAuthorities();
  useTradingBooks();
  const role = liveRoles().find((r) => r.id === id);
  if (!role) {
    return (
      <div className="country-page role-page">
        <PageHeader backTo={BOOK_AUTHORITY_BASE} title="Book Authority" />
        <Panel>
          <EmptyState icon={SearchX} title="Role not found" description="It may have been recycled or never saved. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }
  return <BookAuthorityView key={`${id}:${mode ?? ''}`} role={role} mode={mode} />;
}

function BookAuthorityView({ role, mode }) {
  const navigate = useNavigate();
  const toast = useToast();
  const rec = bookAuthorityFor(role.id);
  const block = !CAN_MODIFY_AUTHORITIES ? NO_MODIFY : rec?.pending ? WAITING_APPROVAL : null;
  const [configuring, setConfiguring] = useState(mode === 'configure' && !block);
  const [draft, setDraft] = useState(() => new Map(roleBooks(role.id).map((b) => [b.bookId, b.access])));
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [query, setQuery] = useState('');
  const [access, setAccess] = useState(ALL);

  const books = allTradingBooks();
  const saved = roleBooks(role.id);
  const draftList = books.filter((b) => draft.has(b.id)).map((b) => ({ bookId: b.id, access: draft.get(b.id) }));
  const changes = configuring ? bookChanges(saved, draftList) : [];
  const dirty = changes.length > 0;
  const { leave, dialog: leaveDialog } = useUnsavedChanges(dirty, { title: 'Discard changes?', description: 'Your book access changes haven’t been submitted. Discard them and leave?' });

  const startConfigure = () => {
    setDraft(new Map(roleBooks(role.id).map((b) => [b.bookId, b.access])));
    setConfiguring(true);
  };
  const exit = () => {
    setConfirmCancel(false);
    setConfiguring(false);
    if (mode) navigate(`${BOOK_AUTHORITY_BASE}/${role.id}`, { replace: true });
  };
  const submit = () => {
    const n = submitBookAuthority(role.id, draftList);
    toast(n ? `Book access for “${role.name}” submitted for approval` : 'No changes to submit');
    exit();
  };

  // View alone, or View + Trade; Trade always includes View
  const setBook = (ids, value) =>
    setDraft((d) => {
      const next = new Map(d);
      ids.forEach((bid) => (value ? next.set(bid, value) : next.delete(bid)));
      return next;
    });

  /* ---------- record ---------- */
  const rows = saved.map((g) => ({ ...books.find((b) => b.id === g.bookId), access: g.access })).filter((b) => b.id);
  const tradeCount = rows.filter((r) => r.access === 'TRADE').length;

  const bookCols = [
    {
      key: 'id',
      header: 'Book ID',
      sortable: true,
      render: (b) => (
        <Link to={`${BOOKS_BASE}/${b.id}`} className="cell-link">
          <b className="ref">{b.id}</b>
        </Link>
      ),
    },
    { key: 'name', header: 'Book Name', sortable: true },
    { key: 'owner', header: 'Legal Entity', sortable: true, sortValue: bookOwnerName, render: bookOwnerName },
    { key: 'baseCurrency', header: 'Currency', sortable: true },
    { key: 'status', header: 'Book Status', sortable: true, render: (b) => <StatusPill status={b.status} /> },
  ];

  /* ---------- configure ---------- */
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => (access === ALL || (access === 'Granted') === draft.has(b.id)) && (!q || `${b.id} ${b.name} ${bookOwnerName(b)}`.toLowerCase().includes(q)));
    // `draft` only matters while the Access filter is on, so paging survives a tick
  }, [books, query, access, access === ALL ? null : draft]);
  const shownIds = shown.map((b) => b.id);
  const allView = shown.length > 0 && shown.every((b) => draft.has(b.id));
  const allTrade = shown.length > 0 && shown.every((b) => draft.get(b.id) === 'TRADE');

  const configCols = [
    ...bookCols.map((c) => (c.key === 'id' ? { ...c, render: (b) => <b className="ref">{b.id}</b> } : c)),
    {
      key: 'view',
      header: <Checkbox label="View" aria-label="View on every book shown" checked={allView} onChange={() => setBook(shownIds, allView ? null : 'VIEW')} />,
      render: (b) => <Checkbox label={null} aria-label={`View ${b.name}`} checked={draft.has(b.id)} onChange={() => setBook([b.id], draft.has(b.id) ? null : 'VIEW')} />,
    },
    {
      key: 'trade',
      header: <Checkbox label="Trade" aria-label="Trade on every book shown" checked={allTrade} onChange={() => setBook(shownIds, allTrade ? 'VIEW' : 'TRADE')} />,
      render: (b) => <Checkbox label={null} aria-label={`Trade in ${b.name}`} checked={draft.get(b.id) === 'TRADE'} onChange={() => setBook([b.id], draft.get(b.id) === 'TRADE' ? 'VIEW' : 'TRADE')} />,
    },
  ];

  const activity = rec ? toTimelineItems(rec.activity, formatDateTime) : [];

  return (
    <div className="country-page role-page">
      <PageHeader
        backTo={BOOK_AUTHORITY_BASE}
        title="Book Authority"
        actions={
          configuring ? (
            <div className="country-actions">
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => (dirty ? setConfirmCancel(true) : exit())}>
                Cancel
              </Button>
              <Button block={false} className="btn--sm" onClick={submit}>
                Submit for approval
              </Button>
            </div>
          ) : (
            <div className="country-actions">
              <Button block={false} className="btn--sm" disabled={Boolean(block)} title={block ?? undefined} onClick={startConfigure}>
                <Settings2 size={14} />
                Configure Books
              </Button>
            </div>
          )
        }
      />
      <AdminStagedBar />

      <div className="country-split">
        <RoleMiniList roles={liveRoles()} currentId={role.id} subtitle={(r) => plural(roleBooks(r.id).length, 'book')} onPick={(r) => leave(`${BOOK_AUTHORITY_BASE}/${r.id}`)} />

        <div className="country-main">
          {!configuring && (
            <>
              {rec && <ApprovalBanner record={rec} name={role.name} subject="book authority" label="Book access changes" store={bookAuthorityApproval} editTo={!block} onEdit={startConfigure} />}

              <RecordHero
                visual={<BookLock size={24} strokeWidth={1.7} />}
                tag={role.id}
                title={role.name}
                subtitle={
                  <>
                    Trading book access for this <Link to={`${ROLES_BASE}/${role.id}`} className="code-link">system role</Link>
                  </>
                }
                status={rec?.status ?? 'Active'}
              />

              <FactCards
                facts={[
                  { label: 'Books', value: rows.length, icon: Library, tone: 'purple' },
                  { label: 'View + Trade', value: tradeCount, icon: TrendingUp, tone: 'green' },
                  { label: 'View only', value: rows.length - tradeCount, icon: Eye, tone: 'blue' },
                  { label: 'Last updated', value: roleDay(rec?.updatedAt ?? role.updatedAt), icon: History, tone: 'amber' },
                ]}
              />

              <DetailSection title={`Trading Books (${rows.length})`}>
                <DataTable
                  columns={[...bookCols, { key: 'access', header: 'Access', sortable: true, render: (b) => <span className={`authz-access${b.access === 'TRADE' ? ' is-trade' : ''}`}>{ACCESS_LABEL[b.access]}</span> }]}
                  rows={rows}
                  pageSize={10}
                  compact
                  empty={<EmptyState icon={BookLock} title="No books yet" description={block ? 'Users with only this role can’t see any trading book.' : 'Use Configure Books to let this role view or trade in books.'} />}
                />
              </DetailSection>

              <RecordActivity items={activity} />
            </>
          )}

          {configuring && (
            <>
              <Callout tone={dirty ? 'warning' : 'info'} title={dirty ? `Not submitted yet: ${plural(changes.length, 'book')} changed` : 'Tick the books this role can use'}>
                View lets users see a book and its deals. Trade also lets them book deals in it. Changes need a second administrator’s approval.
              </Callout>
              <Panel title="Configure Books">
                <TableToolbar
                  search={query}
                  onSearch={setQuery}
                  searchPlaceholder="Search by book ID, name or legal entity…"
                  filters={[{ key: 'access', label: 'Access', allLabel: 'All', value: access, options: ['Granted', 'Not granted'], onChange: setAccess }]}
                />
                <p className="role-count">
                  <b>{draft.size}</b> of {books.length} books · <b>{[...draft.values()].filter((a) => a === 'TRADE').length}</b> with Trade
                </p>
                <DataTable columns={configCols} rows={shown} pageSize={25} compact empty={<EmptyState icon={SearchX} title="No matching books" description="Try a different search, or clear the filter." />} />
              </Panel>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog open={confirmCancel} title="Discard changes?" message="Your book access changes haven’t been submitted. They’ll be thrown away." confirmLabel="Discard" onCancel={() => setConfirmCancel(false)} onConfirm={exit} />
      {leaveDialog}
    </div>
  );
}
