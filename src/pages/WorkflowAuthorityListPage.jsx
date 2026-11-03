import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, GitPullRequestArrow, MoreVertical, SearchX, Settings2 } from 'lucide-react';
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
import { WORKFLOWS, WORKFLOW_AUTHORITY_BASE, actionCount, useWorkflowAuthorities, workflowAuthorityFor } from '../data/workflowAuthorities.js';
import { roleDay } from '../hooks/useSystemRoleActions.jsx';
import './CountryPages.css';
import './RolePages.css';
import './AdminViewPages.css';

const STATUSES = ['Active', 'Pending approval'];

// Workflow Authority: one row per system role — the workflow actions it may perform
export default function WorkflowAuthorityListPage() {
  const navigate = useNavigate();
  const roles = useSystemRoles();
  const records = useWorkflowAuthorities();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(ALL);
  const [workflow, setWorkflow] = useState(ALL);

  const all = useMemo(
    () =>
      liveRoles().map((role) => {
        const rec = workflowAuthorityFor(role.id);
        const grants = rec?.grants ?? {};
        return {
          id: role.id,
          name: role.name,
          rec,
          grants,
          workflows: WORKFLOWS.filter((w) => grants[w.key]?.length).length,
          actions: actionCount(grants),
          approves: WORKFLOWS.filter((w) => grants[w.key]?.includes('APPROVE')).map((w) => w.name),
          updatedAt: rec?.updatedAt ?? role.updatedAt,
          statusText: rec?.status ?? 'Active',
        };
      }),
    [roles, records]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const wf = WORKFLOWS.find((w) => w.name === workflow);
    return all.filter((r) => (status === ALL || r.statusText === status) && (!wf || r.grants[wf.key]?.length) && (!q || r.name.toLowerCase().includes(q)));
  }, [all, query, status, workflow]);

  const columns = [
    {
      key: 'name',
      header: 'Role Name',
      sortable: true,
      sortValue: (r) => r.name.toLowerCase(),
      render: (r) => (
        <Link to={`${WORKFLOW_AUTHORITY_BASE}/${r.id}`} className="cell-link" onClick={(e) => e.stopPropagation()}>
          {r.name}
        </Link>
      ),
    },
    { key: 'workflows', header: 'Workflows', sortable: true, render: (r) => <span className="num">{r.workflows}</span> },
    { key: 'actions', header: 'Actions', sortable: true, render: (r) => <span className="num">{r.actions}</span> },
    {
      key: 'approves',
      header: 'Can Approve',
      render: (r) =>
        r.approves.length ? (
          <span className="authz-names" title={r.approves.join(', ')}>
            {r.approves.join(', ')}
          </span>
        ) : (
          <span className="muted">—</span>
        ),
    },
    { key: 'updatedAt', header: 'Last Updated', sortable: true, render: (r) => roleDay(r.updatedAt) },
    { key: 'statusText', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.statusText} /> },
    {
      key: 'menu',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      sticky: 'right',
      render: (r) => {
        const block = !CAN_MODIFY_AUTHORITIES ? NO_MODIFY : r.rec?.pending ? WAITING_APPROVAL : null;
        return (
          <span onClick={(e) => e.stopPropagation()}>
            <Menu
              label={`Actions for ${r.name}`}
              triggerClassName="row-action"
              trigger={<MoreVertical size={16} />}
              items={[
                { label: 'View', icon: Eye, onClick: () => navigate(`${WORKFLOW_AUTHORITY_BASE}/${r.id}`) },
                { label: 'Configure Workflows', icon: Settings2, disabled: Boolean(block), disabledReason: block, onClick: () => navigate(`${WORKFLOW_AUTHORITY_BASE}/${r.id}/configure`) },
              ]}
            />
          </span>
        );
      },
    },
  ];

  return (
    <div className="country-page role-page">
      <PageHeader title="Workflow Authority" subtitle="Choose which workflow actions each system role can perform." />
      <AdminStagedBar />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by role name…"
          filters={[
            { key: 'workflow', label: 'Workflow', allLabel: 'All', value: workflow, options: WORKFLOWS.map((w) => w.name), onChange: setWorkflow },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: STATUSES, onChange: setStatus },
          ]}
        />
        <p className="role-count">
          {rows.length === all.length ? <><b>{all.length}</b> roles</> : <><b>{rows.length}</b> of {all.length} roles</>}
        </p>
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(r) => navigate(`${WORKFLOW_AUTHORITY_BASE}/${r.id}`)}
          empty={
            all.length === 0 ? (
              <EmptyState icon={GitPullRequestArrow} title="No system roles yet" description="Create a role in Roles first, then give it workflow actions here." />
            ) : (
              <EmptyState icon={SearchX} title="No matching roles" description="Try a different name, or clear the filters." />
            )
          }
        />
      </Panel>
    </div>
  );
}
