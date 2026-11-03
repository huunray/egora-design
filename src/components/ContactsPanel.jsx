import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Contact, MoreVertical, Plus } from 'lucide-react';
import Panel from './Panel.jsx';
import DataTable from './DataTable.jsx';
import EmptyState from './EmptyState.jsx';
import Button from './Button.jsx';
import Menu from './Menu.jsx';
import TableToolbar from './TableToolbar.jsx';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import LookupField from './LookupField.jsx';
import { ALL as ANY } from './FilterSelect.jsx';
import { useToast } from './Toast.jsx';
import { blankContact, contactName, contactTypes, contactsOf, saveContact, validateContact } from '../data/contacts.js';
import useContactActions, { contactPath } from '../hooks/useContactActions.jsx';

/**
 * The Contact section on a legal entity's page. It reads the same records as the Contact module. New Contact
 * swaps the table for a compact form right here, then the table returns.
 */
export default function ContactsPanel({ entity, canEdit }) {
  const toast = useToast();
  const { itemsFor, dialogs } = useContactActions({ from: entity.id });
  const records = contactsOf(entity.id);
  const [query, setQuery] = useState('');
  const [type, setType] = useState(ANY);

  const [adding, setAdding] = useState(false);
  const [values, setValues] = useState(() => blankContact(entity.id));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((c) => (type === ANY || c.contactType === type) && (!q || `${c.id} ${contactName(c)} ${c.email}`.toLowerCase().includes(q)));
  }, [records, query, type]);

  const errors = validateContact(values, null);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (field, value) => setValues((v) => ({ ...v, [field]: value }));
  const change = (field) => (e) => set(field, e.target.value);
  const touch = (field) => () => setTouched((t) => ({ ...t, [field]: true }));
  const pickRef = (field) => (v) => {
    set(field, v);
    touch(field)();
  };

  const startAdd = () => {
    setValues(blankContact(entity.id));
    setTouched({});
    setSubmitted(false);
    setAdding(true);
  };
  const cancelAdd = () => setAdding(false);
  const save = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const saved = saveContact(values);
    toast(`${saved.id} saved for ${entity.shortName}`);
    setAdding(false);
  };

  const columns = [
    {
      key: 'id',
      header: 'Contact ID',
      render: (c) => (
        <Link to={contactPath(c.id, { from: entity.id })} className="cell-link">
          <b className="ref">{c.id}</b>
        </Link>
      ),
    },
    { key: 'name', header: 'Contact Name', wrap: true, render: (c) => <b>{contactName(c)}</b> },
    { key: 'contactType', header: 'Contact Type', headerWrap: true, render: (c) => <span className="code-link">{c.contactType}</span> },
    { key: 'product', header: 'Product' },
    { key: 'phone', header: 'Phone', render: (c) => c.phone || '—' },
    { key: 'email', header: 'E-Mail', wrap: true, render: (c) => c.email || '—' },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (c) => <Menu label={`Actions for ${c.id}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(c)} />,
    },
  ];

  return (
    <Panel
      id="contact"
      title="Contact"
      count={records.length}
      description="People and teams to reach at this entity."
      actions={
        canEdit &&
        !adding && (
          <Button variant="outline" block={false} onClick={startAdd}>
            <Plus size={15} />
            Add New
          </Button>
        )
      }
    >
      {adding ? (
        <div className="le-inline-form">
          <LookupField label="Product" required lookup="productAll" value={values.product} onChange={pickRef('product')} error={errorFor('product')} placeholder="Select Product" />
          <SelectField label="Contact Type" required value={values.contactType} onChange={change('contactType')} onBlur={touch('contactType')} error={errorFor('contactType')} options={contactTypes()} placeholder="Select type" />

          <TextField label="First Name" value={values.firstName} onChange={change('firstName')} onBlur={touch('lastName')} placeholder="e.g. John" />
          <TextField label="Last Name" value={values.lastName} onChange={change('lastName')} onBlur={touch('lastName')} error={errorFor('lastName')} placeholder="Or a team name" />
          <TextField label="Title" value={values.title} onChange={change('title')} placeholder="e.g. Treasury Manager" />
          <LookupField label="Static Data Filter" lookup="staticFilter" value={values.staticFilter} onChange={(v) => set('staticFilter', v)} placeholder="Optional" />

          <TextField label="Phone" type="tel" value={values.phone} onChange={change('phone')} onBlur={touch('phone')} error={errorFor('phone')} placeholder="+44 20 7946 0100" />
          <TextField label="E-Mail" type="email" value={values.email} onChange={change('email')} onBlur={touch('email')} error={errorFor('email')} placeholder="name@company.com" />

          <div className="span-2">
            <TextField label="Address" value={values.address} onChange={change('address')} />
          </div>
          <TextField label="City" value={values.city} onChange={change('city')} />
          <TextField label="State" value={values.state} onChange={change('state')} />

          <TextField label="Zip Code" value={values.zip} onChange={change('zip')} />
          <LookupField label="Country" lookup="country" value={values.country} onChange={(v) => set('country', v)} placeholder="Select Country" />
          <TextField label="Effective From" type="date" value={values.effectiveFrom} onChange={change('effectiveFrom')} />
          <TextField label="Effective To" type="date" value={values.effectiveTo} onChange={change('effectiveTo')} onBlur={touch('effectiveTo')} error={errorFor('effectiveTo')} />
          <div className="span-2">
            <TextField label="Comment" value={values.comment} onChange={change('comment')} />
          </div>

          <div className="le-inline-form__actions">
            <Button variant="neutral" block={false} onClick={cancelAdd}>
              Cancel
            </Button>
            <Button block={false} onClick={save}>
              Save Contact
            </Button>
          </div>
        </div>
      ) : (
        <>
          {records.length > 0 && (
            <TableToolbar
              search={query}
              onSearch={setQuery}
              searchPlaceholder="Search contact ID, name or email…"
              filters={[{ key: 'type', label: 'Contact Type', allLabel: 'All', value: type, options: [...new Set(records.map((c) => c.contactType))].sort(), onChange: setType }]}
            />
          )}
          <DataTable
            columns={columns}
            rows={rows}
            pageSize={5}
            compact
            empty={<EmptyState icon={Contact} title="No contacts yet" description={`Add the first contact for ${entity.shortName}.`} action={canEdit && records.length === 0 && <Button block={false} onClick={startAdd}><Plus size={16} />Add New</Button>} />}
          />
        </>
      )}
      {dialogs}
    </Panel>
  );
}
