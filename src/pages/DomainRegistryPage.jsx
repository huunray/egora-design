import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ListTree, MoreVertical, Pencil, Plus, Power, SearchX, ShieldCheck } from 'lucide-react';
import GroupSection from '../components/GroupSection.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { constraintText, displayCount, domainStore, domainType, useDomainState } from '../data/domains.js';
import { formatDay } from '../utils/format.js';
import { downloadCsv } from '../utils/csv.js';
import './DomainPages.css';

export const DM_BASE = '/static-data/domain-manager';

export default function DomainRegistryPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { domains } = useDomainState();
  const [query, setQuery] = useState('');
  const [type, setType] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [marking, setMarking] = useState(null);
  const [deprecating, setDeprecating] = useState(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return domains.filter((d) => !d.home && (type === ALL || domainType(d) === type) && (status === ALL || d.status === status) && (!q || d.name.toLowerCase().includes(q) || d.description.toLowerCase().includes(q)));
  }, [domains, query, type, status]);

  const itemsFor = (d) => {
    const system = d.type === 'System';
    return [
      { label: 'View values', icon: ListTree, onClick: () => navigate(`${DM_BASE}/domains-values?domain=${encodeURIComponent(d.id)}`) },
      { label: 'Edit', icon: Pencil, disabled: system, disabledReason: 'domainName is reserved', onClick: () => navigate(`${DM_BASE}/domain-registry/${encodeURIComponent(d.id)}/edit`) },
      !d.controlled && !system && { label: 'Mark controlled', icon: ShieldCheck, onClick: () => setMarking(d) },
      { label: 'Deprecate', icon: Power, disabled: system || d.status !== 'Active', disabledReason: system ? 'domainName can’t be deprecated' : 'Only active domains can be deprecated', onClick: () => setDeprecating(d) },
    ].filter(Boolean);
  };

  const columns = [
    { key: 'name', header: 'Domain Name', sortable: true, render: (d) => <b className="ref">{d.name}</b> },
    { key: 'description', header: 'Description', wrap: true, render: (d) => <span className="muted">{d.description}</span> },
    { key: 'values', header: 'Values', align: 'right', sortable: true, sortValue: displayCount, render: (d) => <span className="num">{displayCount(d).toLocaleString('en-US')}</span> },
    { key: 'controlled', header: 'Controlled', sortable: true, sortValue: (d) => (d.type === 'System' ? 'System' : d.controlled ? 'Yes' : 'No'), render: (d) => (d.type === 'System' ? <span className="dm-tag dm-tag--slate">System</span> : d.controlled ? 'Yes' : <span className="muted">No</span>) },
    { key: 'constraint', header: 'Constraint', render: (d) => <span className="dm-constraint">{constraintText(d.constraint)}</span> },
    { key: 'createdBy', header: 'Created By', headerWrap: true, sortable: true },
    { key: 'createdAt', header: 'Created', sortable: true, render: (d) => <span className="muted">{formatDay(d.createdAt.slice(0, 10))}</span> },
    { key: 'updatedAt', header: 'Last Modified', headerWrap: true, sortable: true, render: (d) => <span className="muted">{formatDay(d.updatedAt.slice(0, 10))}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (d) => <StatusPill status={d.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (d) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${d.name}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(d)} />
        </span>
      ),
    },
  ];

  const exportCsv = () => {
    downloadCsv(
      'domain-registry.csv',
      [
        { header: 'Domain', value: (d) => d.name },
        { header: 'Description', value: (d) => d.description },
        { header: 'Values', value: displayCount },
        { header: 'Type', value: domainType },
        { header: 'Constraint', value: (d) => constraintText(d.constraint) },
        { header: 'Created by', value: (d) => d.createdBy },
        { header: 'Status', value: (d) => d.status },
      ],
      rows
    );
    toast(`Exported ${rows.length} domains`);
  };

  return (
    <GroupSection
      group="domain-manager"
      table="domain-registry"
      subtitle="Register new domains and manage their status. A domain is registered by adding its name to the reserved domainName domain."
      actions={
        <Button block={false} onClick={() => navigate(`${DM_BASE}/domain-registry/new`)}>
          <Plus size={16} />
          Register domain
        </Button>
      }
    >
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search domain name or description…"
          filters={[
            { key: 'type', label: 'Type', allLabel: 'All', value: type, options: ['Controlled', 'Standard', 'System'], onChange: setType },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: ['Active', 'Deprecated', 'Pending approval'], onChange: setStatus },
          ]}
          onExport={exportCsv}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(d) => navigate(`${DM_BASE}/domains-values?domain=${encodeURIComponent(d.id)}`)}
          empty={<EmptyState icon={SearchX} title="No matching domains" description="Try a different search term or clear the filters." />}
        />
      </Panel>

      <ConfirmDialog
        open={Boolean(marking)}
        tone="primary"
        title={marking ? `Mark ${marking.name} as controlled?` : ''}
        message="Changes to this domain will need a second approver from now on."
        confirmLabel="Mark controlled"
        onCancel={() => setMarking(null)}
        onConfirm={() => {
          domainStore.markControlled(marking.id);
          toast(`${marking.name} is now controlled`);
          setMarking(null);
        }}
      />
      <ConfirmDialog
        open={Boolean(deprecating)}
        tone="primary"
        title={deprecating ? `Deprecate ${deprecating.name}?` : ''}
        message="The domain stays on existing records but can no longer be used on new ones."
        confirmLabel="Deprecate"
        onCancel={() => setDeprecating(null)}
        onConfirm={() => {
          domainStore.deprecateDomain(deprecating.id);
          toast(`${deprecating.name} deprecated`);
          setDeprecating(null);
        }}
      />
    </GroupSection>
  );
}
