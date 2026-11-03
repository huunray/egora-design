import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MoreVertical, Plus, SearchX, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import { CAN_MODIFY_AUTHORITIES, NO_MODIFY, ROLES_BASE } from '../data/adminAccess.js';
import { roleStatus, rolesView, useStaged } from '../data/adminStaging.js';
import { useSystemRoles } from '../data/systemRoles.js';
import { approvedAuthorityRows, useRoleAuthorities } from '../data/roleAuthorities.js';
import { useUsers, usersWithRole } from '../data/users.js';
import useSystemRoleActions, { roleDay } from '../hooks/useSystemRoleActions.jsx';
import './CountryPages.css';
import './RolePages.css';

const ROLE_STATUSES = ['Active', 'Staged', 'Staged for removal', 'Pending approval', 'Rejected'];

export default function SystemRolesListPage() {
  const navigate = useNavigate();
  const staged = useStaged();
  const roles = useSystemRoles();
  const authorities = useRoleAuthorities();
  const users = useUsers();
  const { itemsFor, dialogs } = useSystemRoleActions();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(ALL);

  // saved roles + staged new ones, with what the table shows worked out once
  const all = useMemo(
    () =>
      rolesView().map((r) => ({
        ...r,
        statusText: roleStatus(r),
        userCount: usersWithRole(r.id).length,
        authorityCount: approvedAuthorityRows(r.id).length,
      })),
    // the stores are read through rolesView() & co.; their snapshots are the dependencies
    [staged, roles, authorities, users]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((r) => (status === ALL || r.statusText === status) && (!q || r.name.toLowerCase().includes(q)));
  }, [all, query, status]);

  const columns = [
    {
      key: 'name',
      header: 'Role Name',
      sortable: true,
      sortValue: (r) => r.name.toLowerCase(),
      render: (r) => (
        <span className="role-name-cell">
          <Link to={`${ROLES_BASE}/${r.id}`} className="cell-link" onClick={(e) => e.stopPropagation()}>
            {r.name}
          </Link>
          {r.builtIn && <span className="role-tag">Built-in</span>}
        </span>
      ),
    },
    { key: 'userCount', header: 'Users', sortable: true, render: (r) => <span className="num">{r.userCount}</span> },
    { key: 'authorityCount', header: 'Authorities', sortable: true, render: (r) => <span className="num">{r.authorityCount}</span> },
    { key: 'updatedAt', header: 'Last Updated', sortable: true, render: (r) => roleDay(r.updatedAt) },
    { key: 'createdAt', header: 'Created Date', sortable: true, render: (r) => roleDay(r.createdAt) },
    { key: 'statusText', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.statusText} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${r.name}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(r)} />
        </span>
      ),
    },
  ];

  return (
    <div className="country-page role-page">
      <PageHeader
        title="System Roles"
        actions={
          <Button block={false} disabled={!CAN_MODIFY_AUTHORITIES} title={CAN_MODIFY_AUTHORITIES ? undefined : NO_MODIFY} onClick={() => navigate(`${ROLES_BASE}/new`)}>
            <Plus size={16} />
            Create System Role
          </Button>
        }
      />
      <AdminStagedBar />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by role name…"
          filters={[{ key: 'status', label: 'Status', allLabel: 'All', value: status, options: ROLE_STATUSES, onChange: setStatus }]}
        />
        <p className="role-count">
          {rows.length === all.length ? <><b>{all.length}</b> role{all.length === 1 ? '' : 's'}</> : <><b>{rows.length}</b> of {all.length} roles</>}
        </p>
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(r) => navigate(`${ROLES_BASE}/${r.id}`)}
          empty={
            all.length === 0 ? (
              <EmptyState icon={ShieldCheck} title="No system roles yet" description="Create the first role, then configure its authorities." />
            ) : (
              <EmptyState icon={SearchX} title="No matching roles" description="Try a different name, or clear the filters." />
            )
          }
        />
        {dialogs}
      </Panel>
    </div>
  );
}
