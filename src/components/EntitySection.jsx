import { useState } from 'react';
import { CheckCircle2, FileText, MoreVertical, Pencil, Plus, Replace, Trash2 } from 'lucide-react';
import Panel from './Panel.jsx';
import DataTable from './DataTable.jsx';
import EmptyState from './EmptyState.jsx';
import Button from './Button.jsx';
import Menu from './Menu.jsx';
import Modal from './Modal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import StatusPill from './StatusPill.jsx';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import SelectField from './SelectField.jsx';
import Checkbox from './Checkbox.jsx';
import LookupField from './LookupField.jsx';
import { useToast } from './Toast.jsx';
import { CURRENT_USER } from '../data/mockData.js';
import { entitiesStore } from '../data/legalEntities.js';
import { emptyValues } from '../pages/legalEntitySections.jsx';

const ME = CURRENT_USER.name;
const newId = () => `r${Date.now()}${Math.floor(Math.random() * 1000)}`;

/**
 * One sub-table on a legal entity page (Contacts, SSIs, Accounts…): a table with "+ Add", a row menu and
 * a form pop-up. Reference fields use lookups. Sections marked `approval` need a second approver.
 * `inherited` are read-only rows shown from the parent (SSIs), each with an Override action.
 */
export default function EntitySection({ entity, section, canEdit, inherited = [] }) {
  const toast = useToast();
  const own = entity.sections[section.key];
  const ctx = { entity };
  const [form, setForm] = useState(null); // { id|null, values, errors, overrideOf }
  const [deleting, setDeleting] = useState(null);

  const log = (rows, action, changes) => entitiesStore.saveSection(entity.id, section.key, rows, action, changes);

  const open = (row, overrideOf) => {
    const values = row
      ? Object.fromEntries(section.fields.map((f) => [f.key, f.type === 'auto' ? entity.shortName : (row[f.key] ?? (f.type === 'checkbox' ? false : ''))]))
      : emptyValues(section, entity);
    setForm({ id: row && !overrideOf ? row.id : null, values, errors: {}, overrideOf: overrideOf ?? null });
  };

  const check = (values) => {
    const errors = {};
    for (const f of section.fields) {
      if (f.required && f.type !== 'checkbox' && !String(values[f.key] ?? '').trim()) errors[f.key] = f.type === 'lookup' ? 'Choose one.' : 'This field is required.';
    }
    return { ...errors, ...(section.validate?.(values, entity) ?? {}) };
  };

  const submit = () => {
    const errors = check(form.values);
    if (Object.keys(errors).length) return setForm((f) => ({ ...f, errors }));
    const data = Object.fromEntries(
      section.fields.filter((f) => f.type !== 'auto').map((f) => [f.key, typeof form.values[f.key] === 'string' ? form.values[f.key].trim() : form.values[f.key]])
    );
    const row = { ...data, id: form.id ?? newId(), createdBy: ME, createdAt: new Date().toISOString(), approval: section.approval ? 'Pending approval' : null };
    const before = form.id ? own.find((r) => r.id === form.id) : null;
    const next = before ? own.map((r) => (r.id === form.id ? row : r)) : [...own, row];
    const verb = before ? 'Edited' : form.overrideOf ? 'Overrode' : 'Added';
    log(next, `${verb} ${section.noun} (${section.label(row)})${section.approval ? ' — submitted for approval' : ''}`, [
      {
        field: section.title,
        from: before ? section.label(before) : `${own.length} record${own.length === 1 ? '' : 's'}`,
        to: before ? section.label(row) : `${next.length} record${next.length === 1 ? '' : 's'}`,
      },
    ]);
    toast(section.approval ? `${section.noun} submitted for approval` : `${section.noun} ${before ? 'updated' : 'added'}`);
    setForm(null);
  };

  const approve = (row) => {
    log(
      own.map((r) => (r.id === row.id ? { ...r, approval: null } : r)),
      `Approved ${section.noun} (${section.label(row)})`,
      [{ field: section.title, from: 'Pending approval', to: 'Active' }]
    );
    toast(`${section.noun} approved`);
  };

  const remove = () => {
    const next = own.filter((r) => r.id !== deleting.id);
    log(next, `Removed ${section.noun} (${section.label(deleting)})`, [{ field: section.title, from: `${own.length} records`, to: `${next.length} records` }]);
    toast(`${section.noun} removed`);
    setDeleting(null);
  };

  const rowMenu = (r) => {
    if (!canEdit) return [];
    if (r.inheritedFrom) return [{ label: 'Override', icon: Replace, onClick: () => open(r, r) }];
    const items = [];
    if (r.approval && r.createdBy !== ME) items.push({ label: 'Approve', icon: CheckCircle2, onClick: () => approve(r) });
    items.push({ label: 'Edit', icon: Pencil, disabled: Boolean(r.approval), disabledReason: 'Waiting for approval', onClick: () => open(r) });
    items.push({ label: 'Remove', icon: Trash2, danger: true, onClick: () => setDeleting(r) });
    return items;
  };

  const rows = [...own, ...inherited];
  const columns = [
    ...section.columns(ctx),
    ...(section.key === 'ssis'
      ? [{ key: 'source', header: 'Source', headerWrap: true, wrap: true, render: (r) => (
              <span className="src-cell">
                {r.inheritedFrom ? <span className="src src--inherited">Inherited from {r.inheritedFrom}</span> : <span className="src">Own</span>}
                {r.approval && <StatusPill status={r.approval} />}
              </span>
            ) }]
      : []),
    ...(section.approval && section.key !== 'ssis' ? [{ key: 'approval', header: 'Status', render: (r) => <StatusPill status={r.approval ?? 'Active'} /> }] : []),
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: <span className="sr-only">Actions</span>,
            width: 36,
            align: 'right',
            render: (r) => <Menu label={`Actions for ${section.label(r)}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={rowMenu(r)} />,
          },
        ]
      : []),
  ];

  const setValue = (key, value) => setForm((f) => ({ ...f, values: { ...f.values, [key]: value }, errors: { ...f.errors, [key]: undefined } }));

  return (
    <Panel
      title={section.title}
      count={rows.length}
      description={section.description}
      actions={
        canEdit && (
          <Button variant="outline" block={false} onClick={() => open(null)}>
            <Plus size={15} />
            Add
          </Button>
        )
      }
    >
      <DataTable
        columns={columns}
        rows={rows}
        pageSize={5}
        compact
        empty={
          <EmptyState
            icon={FileText}
            title={`No ${section.title.toLowerCase()} yet`}
            description={`Add the first ${section.noun} for ${entity.shortName}.`}
            action={
              canEdit && (
                <Button block={false} onClick={() => open(null)}>
                  <Plus size={16} />
                  Add
                </Button>
              )
            }
          />
        }
      />

      <Modal
        open={Boolean(form)}
        onClose={() => setForm(null)}
        size="lg"
        title={form ? `${form.id ? 'Edit' : form.overrideOf ? 'Override' : 'Add'} ${section.noun}` : ''}
        description={
          form?.overrideOf
            ? `Creates ${entity.shortName}’s own copy of the instruction inherited from ${form.overrideOf.inheritedFrom}.`
            : section.approval
              ? 'A second user must approve this before it takes effect.'
              : undefined
        }
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setForm(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={submit}>
              {section.approval ? 'Submit for approval' : form?.id ? 'Save changes' : 'Add'}
            </Button>
          </>
        }
      >
        {form && (
          <div className="le-modal-grid" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && e.preventDefault()}>
            {section.fields.map((f) => {
              const err = form.errors[f.key];
              const common = { label: f.label, required: f.required, error: err, hint: f.hint };
              const wide = f.wide || f.type === 'textarea';
              let input;
              if (f.type === 'auto') input = <TextField label={f.label} value={form.values[f.key]} readOnly hint="Filled in automatically" />;
              else if (f.type === 'select') input = <SelectField {...common} value={form.values[f.key]} onChange={(e) => setValue(f.key, e.target.value)} options={f.options} placeholder="Select" />;
              else if (f.type === 'lookup') input = <LookupField {...common} lookup={f.lookup} value={form.values[f.key]} onChange={(v) => setValue(f.key, v)} filter={f.filter ? (item) => f.filter(item, ctx) : undefined} />;
              else if (f.type === 'textarea') input = <TextAreaField {...common} rows={3} value={form.values[f.key]} onChange={(e) => setValue(f.key, e.target.value)} />;
              else if (f.type === 'checkbox')
                input = (
                  <div className="field">
                    <span className="field__label">{f.label}</span>
                    <Checkbox label={f.checkLabel} checked={Boolean(form.values[f.key])} onChange={(e) => setValue(f.key, e.target.checked)} />
                  </div>
                );
              else input = <TextField {...common} type={f.type} value={form.values[f.key]} onChange={(e) => setValue(f.key, e.target.value)} placeholder={f.placeholder} />;
              return (
                <div key={f.key} className={wide ? 'is-wide' : undefined}>
                  {input}
                </div>
              );
            })}
            {section.extra && <div className="is-wide">{section.extra(form.values)}</div>}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Remove this ${section.noun}?`}
        message={deleting && `${section.label(deleting)} will be removed from ${entity.shortName}. This is logged in the activity.`}
        confirmLabel="Remove"
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </Panel>
  );
}
