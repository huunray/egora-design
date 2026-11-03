import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookLock, Eye, MoreVertical, SearchX, Settings2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import { CAN_MODIFY_AUTHORITIES, NO_MODIFY, WAITING_APPROVAL } from '../data/adminAccess.js';
import { liveRoles, useSystemRoles } from '../data/systemRoles.js';
import { findBook, useTradingBooks } from '../data/tradingBooks.js';
import { BOOK_AUTHORITY_BASE, bookAuthorityFor, useBookAuthorities } from '../data/bookAuthorities.js';
import { roleDay } from '../hooks/useSystemRoleActions.jsx';
import './CountryPages.css';
import './RolePages.css';
import './AdminViewPages.css';

const STATUSES = ['Active', 'Pending approval'];

// Book Authority: one row per system role — the trading books it may use
export default function BookAuthorityListPage() {
  const navigate = useNavigate();
  const roles = useSystemRoles();
  const records = useBookAuthorities();
  const books = useTradingBooks();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(ALL);

  const all = useMemo(
    () =>
      liveRoles().map((role) => {
        const rec = bookAuthorityFor(role.id);
        const list = rec?.books ?? [];
        return {
          id: role.id,
          name: role.name,
          rec,
          count: list.length,
          trade: list.filter((b) => b.access === 'TRADE').length,
          bookNames: list.map((b) => findBook(b.bookId)?.name ?? b.bookId),
          updatedAt: rec?.updatedAt ?? role.updatedAt,
          statusText: rec?.status ?? 'Active',
        };
      }),
    // the stores are read through the helpers; their snapshots are the dependencies
    [roles, records, books]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((r) => (status === ALL || r.statusText === status) && (!q || r.name.toLowerCase().includes(q) || r.bookNames.some((n) => n.toLowerCase().includes(q))));
  }, [all, query, status]);

  const columns = [
    {
      key: 'name',
      header: 'Role Name',
      sortable: true,
      sortValue: (r) => r.name.toLowerCase(),
      render: (r) => (
        <Link to={`${BOOK_AUTHORITY_BASE}/${r.id}`} className="cell-link" onClick={(e) => e.stopPropagation()}>
          {r.name}
        </Link>
      ),
    },
    { key: 'count', header: 'Books', sortable: true, render: (r) => <span className="num">{r.count}</span> },
    {
      key: 'bookNames',
      header: 'Trading Books',
      render: (r) =>
        r.count ? (
          <span className="authz-names" title={r.bookNames.join(', ')}>
            {r.bookNames.join(', ')}
          </span>
        ) : (
          <span className="muted">No books</span>
        ),
    },
    { key: 'updatedAt', header: 'Last Updated', sortable: true, render: (r) => roleDay(r.updatedAt) },
    { key: 'statusText', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.statusText} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (r) => {
        const block = !CAN_MODIFY_AUTHORITIES ? NO_MODIFY : r.rec?.pending ? WAITING_APPROVAL : null;
        return (
          <span onClick={(e) => e.stopPropagation()}>
            <Menu
              label={`Actions for ${r.name}`}
              triggerClassName="row-action"
              trigger={<MoreVertical size={16} />}
              items={[
                { label: 'View', icon: Eye, onClick: () => navigate(`${BOOK_AUTHORITY_BASE}/${r.id}`) },
                { label: 'Configure Books', icon: Settings2, disabled: Boolean(block), disabledReason: block, onClick: () => navigate(`${BOOK_AUTHORITY_BASE}/${r.id}/configure`) },
              ]}
            />
          </span>
        );
      },
    },
  ];

  return (
    <div className="country-page role-page">
      <PageHeader title="Book Authority" subtitle="Choose which trading books each system role can view or trade in." />
      <AdminStagedBar />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by role or book name…"
          filters={[{ key: 'status', label: 'Status', allLabel: 'All', value: status, options: STATUSES, onChange: setStatus }]}
        />
        <p className="role-count">
          {rows.length === all.length ? <><b>{all.length}</b> roles</> : <><b>{rows.length}</b> of {all.length} roles</>}
        </p>
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(r) => navigate(`${BOOK_AUTHORITY_BASE}/${r.id}`)}
          empty={
            all.length === 0 ? (
              <EmptyState icon={BookLock} title="No system roles yet" description="Create a role in Roles first, then give it books here." />
            ) : (
              <EmptyState icon={SearchX} title="No matching roles" description="Try a different name, or clear the filters." />
            )
          }
        />
      </Panel>
    </div>
  );
}
