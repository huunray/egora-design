import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Download, MoreVertical, Plus, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import Menu from '../components/Menu.jsx';
import Flag from '../components/Flag.jsx';
import PullEntityModal from '../components/PullEntityModal.jsx';
import { useToast } from '../components/Toast.jsx';
import { ROLES, entityStatus, findEntity, useLegalEntities } from '../data/legalEntities.js';
import { findType } from '../data/legalEntityTypes.js';
import { findCountry } from '../data/countries.js';
import useEntityActions, { CAN_MANAGE_ENTITIES, LE_BASE, NO_PERMISSION } from '../hooks/useEntityActions.jsx';
import { downloadCsv } from '../utils/csv.js';
import './LegalEntityPages.css';

const STATUSES = ['Enabled', 'Pending', 'Disabled'];
const ROLE_TONES = ['purple', 'amber', 'green', 'red', 'blue', 'slate'];
// deterministic colour per role name, just for visual variety in the chip list
const roleTone = (name) => ROLE_TONES[[...name].reduce((h, c) => h + c.charCodeAt(0), 0) % ROLE_TONES.length];

export function RoleChips({ roles, max = 3 }) {
  const shown = roles.slice(0, max);
  const rest = roles.length - shown.length;
  return (
    <span className="le-roles">
      {shown.map((r) => (
        <span key={r} className={`role-chip role-chip--${roleTone(r)}`}>
          {r}
        </span>
      ))}
      {rest > 0 && <span className="role-chip role-chip--more">+{rest}</span>}
    </span>
  );
}

// The entity type's category (e.g. "Customer", "Bank", "Optimal") rather than its raw code
const typeCategory = (typeCode) => findType(typeCode)?.category || typeCode;

export default function LegalEntityListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const entities = useLegalEntities();
  const { itemsFor, dialogs } = useEntityActions();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [country, setCountry] = useState(ALL);
  const [pulling, setPulling] = useState(false);

  const countryOptions = useMemo(
    () => [...new Set(entities.map((e) => e.countryOfResidence))].sort().map((iso) => ({ value: iso, label: `${iso} – ${findCountry(iso)?.name ?? iso}` })),
    [entities]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entities.filter(
      (e) =>
        (role === ALL || e.roles.includes(role)) &&
        (status === ALL || entityStatus(e) === status) &&
        (country === ALL || e.countryOfResidence === country) &&
        (!q || e.shortName.toLowerCase().startsWith(q) || e.fullName.toLowerCase().startsWith(q))
    );
  }, [entities, query, role, status, country]);

  const exportCsv = () => {
    downloadCsv(
      'legal-entities.csv',
      [
        { header: 'Unique ID', value: (e) => e.leId },
        { header: 'Name', value: (e) => e.fullName },
        { header: 'Short Name', value: (e) => e.shortName },
        { header: 'Classification', value: (e) => typeCategory(e.typeCode) },
        { header: 'Role', value: (e) => e.roles.join('; ') },
        { header: 'Country', value: (e) => e.countryOfResidence },
        { header: 'Status', value: entityStatus },
      ],
      rows
    );
    toast(`Exported ${rows.length} legal entities`);
  };

  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_e, i) => <span className="muted num">{i + 1}</span> },
    { key: 'leId', header: 'Unique ID', sortable: true, render: (e) => <span className="num">{e.leId}</span> },
    { key: 'name', header: 'Name', sortable: true, sortValue: (e) => e.fullName, wrap: true, render: (e) => <b className="ref">{e.fullName}</b> },
    { key: 'type', header: 'Classification', sortable: true, sortValue: (e) => typeCategory(e.typeCode), render: (e) => typeCategory(e.typeCode) },
    {
      key: 'country',
      header: 'Country',
      sortable: true,
      sortValue: (e) => e.countryOfResidence,
      render: (e) => (
        <span className="le-country">
          <Flag code={e.countryOfResidence} size={18} />
          {e.countryOfResidence}
        </span>
      ),
    },
    { key: 'status', header: 'Status', sortable: true, sortValue: entityStatus, render: (e) => <StatusPill status={entityStatus(e)} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (e) => (
        <span onClick={(ev) => ev.stopPropagation()}>
          <Menu label={`Actions for ${e.shortName}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(e)} />
        </span>
      ),
    },
  ];

  return (
    <div className="le-page">
      <PageHeader
        title="Legal Entity"
        subtitle="Every organisation Egora trades with: booking entities, counterparties, brokers, custodians and issuers."
        actions={
          <>
            <span title={CAN_MANAGE_ENTITIES ? undefined : NO_PERMISSION}>
              <IconButton label="New legal entity" variant="outline" disabled={!CAN_MANAGE_ENTITIES} onClick={() => navigate(`${LE_BASE}/new`)}>
                <Plus size={18} />
              </IconButton>
            </span>
            <Button block={false} onClick={() => setPulling(true)}>
              <Download size={16} />
              Pull Legal Entity
            </Button>
          </>
        }
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search short or full name…"
          filters={[
            { key: 'role', label: 'Role', allLabel: 'All', value: role, options: ROLES.map((r) => r.name), onChange: setRole },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: STATUSES, onChange: setStatus },
            { key: 'country', label: 'Country', allLabel: 'All', value: country, options: countryOptions, onChange: setCountry },
          ]}
          onExport={exportCsv}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(e) => navigate(`${LE_BASE}/${e.id}`)}
          empty={
            entities.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No legal entities yet"
                description="Add the first entity to start booking trades."
                action={
                  <Button block={false} onClick={() => navigate(`${LE_BASE}/new`)}>
                    <Plus size={16} />
                    New legal entity
                  </Button>
                }
              />
            ) : (
              <EmptyState icon={SearchX} title="No matching legal entities" description="Names are matched from the start — try the first letters, or clear the filters." />
            )
          }
        />
        {dialogs}
      </Panel>
      {pulling && <PullEntityModal onClose={() => setPulling(false)} />}
    </div>
  );
}
