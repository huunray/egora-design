import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, MoreVertical, SearchX, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import { AUTHORITIES, MODULES } from '../data/authorityRegistry.js';
import { AUTHORITIES_BASE } from '../data/adminAccess.js';
import { liveRoles, useSystemRoles } from '../data/systemRoles.js';
import { approvedAuthorityRows, useRoleAuthorities } from '../data/roleAuthorities.js';
import './AdminViewPages.css';

const authorityPath = (code) => `${AUTHORITIES_BASE}/${encodeURIComponent(code)}`;
const NAMES = [...new Set(AUTHORITIES.map((a) => a.name))].sort((a, b) => a.localeCompare(b));

// Read-only: the central list of authorities a role can be given. No create, edit or delete.
export default function AuthoritiesListPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [module, setModule] = useState(ALL);
  const [name, setName] = useState(ALL);
  const [role, setRole] = useState(ALL);
  const roles = useSystemRoles();
  const grants = useRoleAuthorities();

  // authority code → names of the live roles that hold it (approved grants)
  const holders = useMemo(() => {
    const map = new Map();
    for (const r of liveRoles()) for (const g of approvedAuthorityRows(r.id)) map.set(g.code, [...(map.get(g.code) ?? []), r.name]);
    return map;
  }, [roles, grants]);
  const roleNames = useMemo(() => liveRoles().map((r) => r.name).sort((a, b) => a.localeCompare(b)), [roles]);

  // filtering keeps the registry order, which is the table's default order
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AUTHORITIES.filter(
      (a) =>
        (module === ALL || a.module === module) &&
        (name === ALL || a.name === name) &&
        (role === ALL || holders.get(a.code)?.includes(role)) &&
        (!q || [a.code, a.name, a.description, a.module].some((v) => v.toLowerCase().includes(q)))
    );
  }, [query, module, name, role, holders]);

  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_a, i) => <span className="muted num">{i + 1}</span> },
    {
      key: 'code',
      header: 'Code',
      sortable: true,
      sortValue: (a) => a.code,
      render: (a) => (
        <Link to={authorityPath(a.code)} className="cell-link" onClick={(e) => e.stopPropagation()}>
          <b className="admin-code">{a.code}</b>
        </Link>
      ),
    },
    { key: 'name', header: 'Name', sortable: true, wrap: true },
    { key: 'description', header: 'Description', sortable: true, wrap: true },
    { key: 'module', header: 'Module', sortable: true },
    {
      key: 'roles',
      header: 'System Roles',
      sortable: true,
      sortValue: (a) => holders.get(a.code)?.length ?? 0,
      render: (a) => {
        const list = holders.get(a.code) ?? [];
        if (!list.length) return <span className="muted">None</span>;
        return (
          <span className="authz-roles" title={list.join(', ')}>
            <span className="authz-names">{list.join(', ')}</span>
            {list.length > 1 && <span className="authz-count">{list.length}</span>}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (a) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${a.code}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[{ label: 'View', icon: Eye, onClick: () => navigate(authorityPath(a.code)) }]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="admin-page">
      <PageHeader title="Authorities" subtitle="View and manage system authorities across Egora modules." />
      <AdminStagedBar />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search code, name, description or module…"
          filters={[
            { key: 'module', label: 'Module', allLabel: 'All', value: module, options: MODULES, onChange: setModule },
            { key: 'name', label: 'Authority Name', allLabel: 'All', value: name, options: NAMES, onChange: setName },
            { key: 'role', label: 'System Role', allLabel: 'All', value: role, options: roleNames, onChange: setRole },
          ]}
        />
        <p className="admin-count">
          <b>{rows.length}</b> {rows.length === 1 ? 'authority' : 'authorities'}
        </p>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey="code"
          pageSize={12}
          compact
          onRowClick={(a) => navigate(authorityPath(a.code))}
          empty={
            AUTHORITIES.length === 0 ? (
              <EmptyState icon={ShieldCheck} title="No authorities found" description="The authority list is empty." />
            ) : (
              <EmptyState icon={SearchX} title="No matching authorities" description="Try a different code, name or module, or clear the filters." />
            )
          }
        />
      </Panel>
    </div>
  );
}
