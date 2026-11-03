import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MoreVertical, Plus, SearchX, Tags } from 'lucide-react';
import LegalEntitySection from '../components/LegalEntitySection.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL as ANY } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import { useToast } from '../components/Toast.jsx';
import { attributeCsvColumns, allAttributes, processingOrgText } from '../data/additionalInfo.js';
import { findEntity, useLegalEntities } from '../data/legalEntities.js';
import useAdditionalInfoActions, { AI_BASE, aiPath } from '../hooks/useAdditionalInfoActions.jsx';
import { CAN_MANAGE_ENTITIES, LE_BASE, NO_PERMISSION } from '../hooks/useEntityActions.jsx';
import { downloadCsv } from '../utils/csv.js';
import './LegalEntityPages.css';

export default function AdditionalInfoListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const entities = useLegalEntities(); // re-render when records change
  const { itemsFor, dialogs } = useAdditionalInfoActions();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState(ANY);
  const [org, setOrg] = useState(ANY);
  const [type, setType] = useState(ANY);
  const [entity, setEntity] = useState(ANY);

  const records = useMemo(() => allAttributes(), [entities]); // eslint-disable-line react-hooks/exhaustive-deps

  // the "no filter" wording is "Any" so it can't be confused with the literal ALL value
  const options = useMemo(
    () => ({
      role: [...new Set(records.map((r) => r.role))].sort(),
      org: [...new Set(records.map((r) => r.processingOrg))].map((id) => ({ value: id, label: processingOrgText(id) })).sort((a, b) => a.label.localeCompare(b.label)),
      type: [...new Set(records.map((r) => r.attributeType))].sort(),
      entity: [...new Set(records.map((r) => r.entityId))].map((id) => ({ value: id, label: findEntity(id)?.shortName ?? id })).sort((a, b) => a.label.localeCompare(b.label)),
    }),
    [records]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter(
      (r) =>
        (role === ANY || r.role === role) &&
        (org === ANY || r.processingOrg === org) &&
        (type === ANY || r.attributeType === type) &&
        (entity === ANY || r.entityId === entity) &&
        (!q || `${r.id} ${findEntity(r.entityId)?.shortName ?? ''} ${findEntity(r.entityId)?.fullName ?? ''} ${r.attributeType} ${r.attributeValue}`.toLowerCase().includes(q))
    );
  }, [records, query, role, org, type, entity]);

  const exportCsv = () => {
    downloadCsv('additional-information.csv', attributeCsvColumns(), rows);
    toast(`Exported ${rows.length} additional information records`);
  };

  const columns = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      render: (r) => (
        <Link to={aiPath(r.id)} className="cell-link" onClick={(ev) => ev.stopPropagation()}>
          <b className="ref">{r.id}</b>
        </Link>
      ),
    },
    {
      key: 'entity',
      header: 'Legal Entity',
      sortable: true,
      sortValue: (r) => findEntity(r.entityId)?.shortName ?? '',
      render: (r) => (
        <Link to={`${LE_BASE}/${r.entityId}`} className="cell-link" onClick={(ev) => ev.stopPropagation()}>
          {findEntity(r.entityId)?.shortName ?? '—'}
        </Link>
      ),
    },
    { key: 'role', header: 'Role', sortable: true },
    { key: 'processingOrg', header: 'Processing Organization', headerWrap: true, sortable: true, sortValue: (r) => processingOrgText(r.processingOrg), render: (r) => processingOrgText(r.processingOrg) },
    { key: 'attributeType', header: 'Type', sortable: true, render: (r) => <span className="code-link">{r.attributeType}</span> },
    { key: 'attributeValue', header: 'Value', sortable: true, render: (r) => <b className="num">{r.attributeValue}</b> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (r) => (
        <span onClick={(ev) => ev.stopPropagation()}>
          <Menu label={`Actions for ${r.id}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(r)} />
        </span>
      ),
    },
  ];

  return (
    <LegalEntitySection
      table="additional-information"
      subtitle="Manage additional attributes and reference information associated with legal entities."
      actions={
        <span title={CAN_MANAGE_ENTITIES ? undefined : NO_PERMISSION}>
          <Button block={false} disabled={!CAN_MANAGE_ENTITIES} onClick={() => navigate(`${AI_BASE}/new`)}>
            <Plus size={16} />
            New Additional Information
          </Button>
        </span>
      }
    >
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search legal entity, type or value…"
          filters={[
            { key: 'role', label: 'Role', allLabel: 'Any', value: role, options: options.role, onChange: setRole },
            { key: 'org', label: 'Processing Org', allLabel: 'Any', value: org, options: options.org, onChange: setOrg },
            { key: 'type', label: 'Type', allLabel: 'All', value: type, options: options.type, onChange: setType },
            { key: 'entity', label: 'Legal Entity', allLabel: 'All', value: entity, options: options.entity, onChange: setEntity },
          ]}
          onExport={exportCsv}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(r) => navigate(aiPath(r.id))}
          empty={
            records.length === 0 ? (
              <EmptyState
                icon={Tags}
                title="No additional information yet"
                description="Add identifiers and reference values for a legal entity."
                action={
                  <Button block={false} onClick={() => navigate(`${AI_BASE}/new`)}>
                    <Plus size={16} />
                    New Additional Information
                  </Button>
                }
              />
            ) : (
              <EmptyState icon={SearchX} title="No matching records" description="Try a different search, or clear the filters." />
            )
          }
        />
        {dialogs}
      </Panel>
    </LegalEntitySection>
  );
}

