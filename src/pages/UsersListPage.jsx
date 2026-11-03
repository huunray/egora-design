import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MoreVertical, Plus, SearchX, Users } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import { LOOKUPS } from '../data/lookups.jsx';
import { fullName, roleSummary, useUsers } from '../data/users.js';
import { roleName, liveRoles, useSystemRoles } from '../data/systemRoles.js';
import { useStaged, userStatus, usersView } from '../data/adminStaging.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import { CAN_MODIFY_AUTHORITIES, NO_MODIFY, USERS_BASE } from '../data/adminAccess.js';
import useUserActions from '../hooks/useUserActions.jsx';
import './CountryPages.css';
import './UserPages.css';

const STATUSES = ['Active', 'Inactive', 'Blocked', 'Staged', 'Staged for retirement', 'Pending approval', 'Rejected'];
const day = (iso) => (iso ? ddmmyyyy(iso.slice(0, 10)) : '—');

export default function UsersListPage() {
  const navigate = useNavigate();
  const saved = useUsers();
  const staged = useStaged();
  const roles = useSystemRoles();
  const { itemsFor, dialogs } = useUserActions();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [branch, setBranch] = useState(ALL);

  // saved users (recycled ones are not listed) plus staged new users, with staged changes laid over.
  // Rebuilt only when the data changes, so the table keeps its page while a dialog opens and closes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const all = useMemo(() => usersView().map((u) => ({ ...u, listStatus: userStatus(u) })), [saved, staged]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const roleOptions = useMemo(() => liveRoles().map((r) => ({ value: r.id, label: r.name })), [roles]);
  const branchOptions = useMemo(() => [...new Set([...LOOKUPS.branch.items().map((b) => b.name), ...all.map((u) => u.branch).filter(Boolean)])], [all]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter(
      (u) =>
        (role === ALL || u.roleIds.includes(role)) &&
        (status === ALL || u.listStatus === status) &&
        (branch === ALL || u.branch === branch) &&
        (!q || `${u.username} ${fullName(u)} ${u.email}`.toLowerCase().includes(q))
    );
  }, [all, query, role, status, branch]);

  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_u, i) => <span className="muted num">{i + 1}</span> },
    {
      key: 'username',
      header: 'Username',
      sortable: true,
      render: (u) => (
        <Link to={`${USERS_BASE}/${u.id}`} className="cell-link" onClick={(e) => e.stopPropagation()}>
          <b className="ref">{u.username}</b>
        </Link>
      ),
    },
    { key: 'name', header: 'Full Name', sortable: true, sortValue: fullName, render: fullName },
    { key: 'email', header: 'Email Address', sortable: true },
    {
      key: 'role',
      header: 'Role',
      sortable: true,
      sortValue: (u) => roleSummary(u.roleIds),
      render: (u) => <span title={u.roleIds.map(roleName).join(', ')}>{roleSummary(u.roleIds)}</span>,
    },
    { key: 'lastLoginAt', header: 'Last Login', sortable: true, sortValue: (u) => u.lastLoginAt ?? '', render: (u) => (u.lastLoginAt ? day(u.lastLoginAt) : <span className="muted">Never</span>) },
    { key: 'createdAt', header: 'Created Date', sortable: true, sortValue: (u) => u.createdAt, render: (u) => day(u.createdAt) },
    { key: 'status', header: 'Status', sortable: true, sortValue: (u) => u.listStatus, render: (u) => <StatusPill status={u.listStatus} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (u) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${u.username}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(u)} />
        </span>
      ),
    },
  ];

  return (
    <div className="country-page user-page">
      <PageHeader
        title={
          <span className="page-header__title-combo">
            Manage Users
            <span className="panel__count">{all.length}</span>
          </span>
        }
        actions={
          <Button block={false} disabled={!CAN_MODIFY_AUTHORITIES} title={CAN_MODIFY_AUTHORITIES ? undefined : NO_MODIFY} onClick={() => navigate(`${USERS_BASE}/new`)}>
            <Plus size={16} />
            New User
          </Button>
        }
      />
      <AdminStagedBar />

      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by username, name or email…"
          filters={[
            { key: 'role', label: 'System role', allLabel: 'All', value: role, options: roleOptions, onChange: setRole },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: STATUSES, onChange: setStatus },
            { key: 'branch', label: 'Branch', allLabel: 'All', value: branch, options: branchOptions, onChange: setBranch },
          ]}
        />
        <p className="user-count">
          {rows.length === all.length ? (
            <>
              <b>{all.length}</b> user{all.length === 1 ? '' : 's'}
            </>
          ) : (
            <>
              <b>{rows.length}</b> of {all.length} users
            </>
          )}
        </p>
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          rowClass={(u) => (u.listStatus === 'Inactive' ? 'row-muted' : '')}
          onRowClick={(u) => navigate(`${USERS_BASE}/${u.id}`)}
          empty={
            all.length === 0 ? (
              <EmptyState icon={Users} title="No users yet" description="Add the first user with New User." />
            ) : (
              <EmptyState icon={SearchX} title="No matching users" description="Try a different username, name or email, or clear the filters." />
            )
          }
        />
      </Panel>
      {dialogs}
    </div>
  );
}
