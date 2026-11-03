import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MoreVertical, Pencil, Plus, Ruler, SearchX, Trash2 } from 'lucide-react';
import GroupSection from '../components/GroupSection.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { breaching, domainStore, domainType, useDomainState } from '../data/domains.js';
import { formatDateTime } from '../utils/format.js';
import { downloadCsv } from '../utils/csv.js';
import { DM_BASE } from './DomainRegistryPage.jsx';
import './DomainPages.css';

// Mock permission: users without "Create Domain Constraints" can't add or change rules.
export const CAN_CREATE_CONSTRAINTS = true;
const NO_PERMISSION = 'You need the “Create Domain Constraints” permission';

export default function ConstraintsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { domains } = useDomainState();
  const [query, setQuery] = useState('');
  const [type, setType] = useState(ALL);
  const [removing, setRemoving] = useState(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return domains.filter((d) => d.constraint && (type === ALL || domainType(d) === type) && (!q || d.name.toLowerCase().includes(q)));
  }, [domains, query, type]);

  const columns = [
    { key: 'name', header: 'Domain', sortable: true, render: (d) => <b className="ref">{d.name}</b> },
    { key: 'min', header: 'Minimum Length', headerWrap: true, align: 'right', sortable: true, sortValue: (d) => d.constraint.min, render: (d) => <span className="num">{d.constraint.min}</span> },
    { key: 'max', header: 'Maximum Length', headerWrap: true, align: 'right', sortable: true, sortValue: (d) => d.constraint.max, render: (d) => <span className="num">{d.constraint.max}</span> },
    {
      key: 'breach',
      header: 'Values Breaching',
      headerWrap: true,
      align: 'right',
      sortable: true,
      sortValue: (d) => breaching(d).length,
      render: (d) => {
        const n = breaching(d).length;
        return <span className={`num dm-breach${n ? ' dm-breach--bad' : ''}`}>{n}</span>;
      },
    },
    { key: 'by', header: 'Last Modified By', headerWrap: true, render: (d) => d.constraint.by },
    { key: 'at', header: 'Last Modified', headerWrap: true, render: (d) => <span className="muted">{formatDateTime(d.constraint.at)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (d) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${d.name}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'Edit', icon: Pencil, disabled: !CAN_CREATE_CONSTRAINTS || d.constraintPending, disabledReason: d.constraintPending ? 'A change is waiting for approval' : NO_PERMISSION, onClick: () => navigate(`${DM_BASE}/constraints/${encodeURIComponent(d.id)}/edit`) },
              { label: 'Remove', icon: Trash2, danger: true, disabled: !CAN_CREATE_CONSTRAINTS || d.constraintPending, disabledReason: d.constraintPending ? 'A change is waiting for approval' : NO_PERMISSION, onClick: () => setRemoving(d) },
            ]}
          />
        </span>
      ),
    },
  ];

  const exportCsv = () => {
    downloadCsv(
      'constraints.csv',
      [
        { header: 'Domain', value: (d) => d.name },
        { header: 'Minimum length', value: (d) => d.constraint.min },
        { header: 'Maximum length', value: (d) => d.constraint.max },
        { header: 'Values breaching', value: (d) => breaching(d).length },
      ],
      rows
    );
    toast(`Exported ${rows.length} constraints`);
  };

  return (
    <GroupSection
      group="domain-manager"
      table="constraints"
      subtitle="Minimum and maximum length rules per domain. Existing values that break a rule stay but can’t be edited until fixed."
      actions={
        <span title={CAN_CREATE_CONSTRAINTS ? undefined : NO_PERMISSION}>
          <Button block={false} disabled={!CAN_CREATE_CONSTRAINTS} onClick={() => navigate(`${DM_BASE}/constraints/new`)}>
            <Plus size={16} />
            New constraint
          </Button>
        </span>
      }
    >
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search domain…"
          filters={[{ key: 'type', label: 'Domain type', allLabel: 'All', value: type, options: ['Controlled', 'Standard', 'System'], onChange: setType }]}
          onExport={exportCsv}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          empty={
            <EmptyState
              icon={rows.length || query ? SearchX : Ruler}
              title={query ? 'No matching constraints' : 'No constraints yet'}
              description="Add a length rule to a domain to keep its values consistent."
            />
          }
        />
      </Panel>

      <ConfirmDialog
        open={Boolean(removing)}
        tone={removing?.controlled ? 'primary' : 'danger'}
        title={removing ? `Remove the rule on ${removing.name}?` : ''}
        message={removing && `Values in ${removing.name} will no longer be length-checked.${removing.controlled ? ' A second user must approve this first.' : ''}`}
        confirmLabel={removing?.controlled ? 'Submit for approval' : 'Remove'}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const r = domainStore.setConstraint(removing.id, null);
          toast(r.pending ? `Removal of the ${removing.name} rule submitted for approval` : `Rule removed from ${removing.name}`);
          setRemoving(null);
        }}
      />
    </GroupSection>
  );
}
