import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Contact, MoreVertical, Plus, SearchX } from 'lucide-react';
import LegalEntitySection from '../components/LegalEntitySection.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL as ANY } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import Flag from '../components/Flag.jsx';
import { useToast } from '../components/Toast.jsx';
import { allContacts, contactCsvColumns, contactStatus } from '../data/contacts.js';
import { findCountry } from '../data/countries.js';
import { findEntity, useLegalEntities } from '../data/legalEntities.js';
import useContactActions, { contactPath, newContactPath } from '../hooks/useContactActions.jsx';
import { CAN_MANAGE_ENTITIES, LE_BASE, NO_PERMISSION } from '../hooks/useEntityActions.jsx';
import { downloadCsv } from '../utils/csv.js';
import './LegalEntityPages.css';
import './ContactPages.css';

export default function ContactListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const entities = useLegalEntities(); // re-render when records change
  const { itemsFor, dialogs } = useContactActions();
  const [query, setQuery] = useState('');
  const [f, setF] = useState({ entity: ANY, product: ANY, type: ANY, status: ANY });
  const setFilter = (key) => (v) => setF((s) => ({ ...s, [key]: v }));

  const records = useMemo(() => allContacts(), [entities]); // eslint-disable-line react-hooks/exhaustive-deps
  const uniq = (get) => [...new Set(records.map(get))].filter(Boolean).sort();
  const entityOptions = useMemo(
    () => [...new Set(records.map((c) => c.entityId))].map((id) => ({ value: id, label: findEntity(id)?.shortName ?? id })).sort((a, b) => a.label.localeCompare(b.label)),
    [records]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter(
      (c) =>
        (f.entity === ANY || c.entityId === f.entity) &&
        (f.product === ANY || c.product === f.product) &&
        (f.type === ANY || c.contactType === f.type) &&
        (f.status === ANY || contactStatus(c) === f.status) &&
        (!q || `${c.id} ${c.firstName} ${c.lastName} ${c.email}`.toLowerCase().includes(q))
    );
  }, [records, query, f]);

  const exportCsv = () => {
    downloadCsv('contacts.csv', contactCsvColumns, rows);
    toast(`Exported ${rows.length} contacts`);
  };

  const columns = [
    {
      key: 'id',
      header: 'Contact ID',
      sticky: 'left',
      sortable: true,
      render: (c) => (
        <Link to={contactPath(c.id)} className="cell-link" onClick={(ev) => ev.stopPropagation()}>
          <b className="ref">{c.id}</b>
        </Link>
      ),
    },
    {
      key: 'entity',
      header: 'Legal Entity',
      sortable: true,
      sortValue: (c) => findEntity(c.entityId)?.shortName ?? '',
      render: (c) => (
        <Link to={`${LE_BASE}/${c.entityId}`} className="cell-link" onClick={(ev) => ev.stopPropagation()}>
          {findEntity(c.entityId)?.shortName ?? '—'}
        </Link>
      ),
    },
    { key: 'product', header: 'Product', sortable: true },
    { key: 'contactType', header: 'Contact Type', headerWrap: true, sortable: true, render: (c) => <span className="code-link">{c.contactType}</span> },
    { key: 'lastName', header: 'Last Name', headerWrap: true, wrap: true, sortable: true },
    { key: 'firstName', header: 'First Name', headerWrap: true, wrap: true, sortable: true },
    { key: 'title', header: 'Title', wrap: true, render: (c) => c.title || <span className="muted">—</span> },
    { key: 'city', header: 'City', render: (c) => c.city || <span className="muted">—</span> },
    {
      key: 'country',
      header: 'Country',
      render: (c) =>
        c.country ? (
          <span className="le-country" title={findCountry(c.country)?.name}>
            <Flag code={c.country} size={16} />
            {c.country}
          </span>
        ) : (
          <span className="muted">—</span>
        ),
    },
    { key: 'phone', header: 'Phone', render: (c) => c.phone || <span className="muted">—</span> },
    { key: 'email', header: 'E-Mail', render: (c) => c.email || <span className="muted">—</span> },
    { key: 'status', header: 'Status', sortable: true, sortValue: contactStatus, render: (c) => <StatusPill status={contactStatus(c)} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      sticky: 'right',
      render: (c) => (
        <span onClick={(ev) => ev.stopPropagation()}>
          <Menu label={`Actions for ${c.id}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(c)} />
        </span>
      ),
    },
  ];

  return (
    <LegalEntitySection
      table="contact"
      title="Contact Information"
      subtitle="Manage contact persons, departments, and communication details associated with legal entities."
      actions={
        <span title={CAN_MANAGE_ENTITIES ? undefined : NO_PERMISSION}>
          <Button block={false} disabled={!CAN_MANAGE_ENTITIES} onClick={() => navigate(newContactPath())}>
            <Plus size={16} />
            New Contact
          </Button>
        </span>
      }
    >
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search contact ID, name or email…"
          filters={[
            { key: 'entity', label: 'Legal Entity', allLabel: 'All', value: f.entity, options: entityOptions, onChange: setFilter('entity') },
            { key: 'product', label: 'Product', allLabel: 'Any', value: f.product, options: uniq((c) => c.product), onChange: setFilter('product') },
            { key: 'type', label: 'Contact Type', allLabel: 'All', value: f.type, options: uniq((c) => c.contactType), onChange: setFilter('type') },
            { key: 'status', label: 'Status', allLabel: 'All', value: f.status, options: ['Active', 'Inactive'], onChange: setFilter('status') },
          ]}
          onExport={exportCsv}
        />
        <div className="contact-table">
          <DataTable
            columns={columns}
            rows={rows}
            pageSize={10}
            compact
            onRowClick={(c) => navigate(contactPath(c.id))}
            empty={
              records.length === 0 ? (
                <EmptyState
                  icon={Contact}
                  title="No contacts yet"
                  description="Add the people and teams to reach at each legal entity."
                  action={
                    <Button block={false} onClick={() => navigate(newContactPath())}>
                      <Plus size={16} />
                      New Contact
                    </Button>
                  }
                />
              ) : (
                <EmptyState icon={SearchX} title="No matching contacts" description="Try a different search, or clear the filters." />
              )
            }
          />
        </div>
        {dialogs}
      </Panel>
    </LegalEntitySection>
  );
}

