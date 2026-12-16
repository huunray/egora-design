import { useMemo, useState } from 'react';
import { Ban, ListTree, MoreVertical, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import DataTable from '../components/DataTable.jsx';
import Drawer from '../components/Drawer.jsx';
import KvTable, { KvCode, KvTag } from '../components/KvTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import { useToast } from '../components/Toast.jsx';
import { LIMIT_CATEGORIES, LIMIT_OBJECTS, domainStore, itemForRecord, useDomainState } from '../data/domains.js';
import { formatDateTime } from '../utils/format.js';
import './DomainPages.css';

/* Configuration › Limits › Limit Types — its own page (8 Dec 2026), as it was when limit types lived in Domain Data:
   the limit-type table (Code · Name · Group · Limit Object · Measure · Status) and the New / Edit Limit Type pop-up with
   every field of the type (Code, Name, Group, Category, Limit Object, Measure, Default Control, Default Warning %,
   Default Limit Level %, Temporary Excess, Review Cycle). Code, Group, Category, Limit Object and Measure lock once a
   limit uses the type (LMT-010); a type in use can't be deactivated or recycled (LMT-011). Data: the `limitType` record
   set in data/domains.js. Search and filters above the table; a row opens the type's view as a slide-out from the right
   (8 Dec 2026). */
// the view's two-column table, in three groups: what the type is, the defaults a new limit copies, the record
const viewGroups = (r) => {
  const f = r.fields ?? {};
  const v = (x) => x || '—';
  return [
    {
      title: 'Limit type',
      rows: [
        ['Code', <KvCode>{v(f.code)}</KvCode>],
        ['Name', v(f.name)],
        ['Type', f.isGroup === 'Yes' ? 'Group' : 'Single'],
        ['Category', v(f.category)],
        ['Limit Object', v(f.object)],
        ['Measure', v(f.measure)],
      ],
    },
    {
      title: 'Defaults for a new limit',
      rows: [
        ['Control', <KvTag tone={f.control === 'Hard limit' ? 'hard' : undefined}>{v(f.control)}</KvTag>],
        ['Warning at', f.warning ? `${f.warning}%` : '—'],
        ['Limit level', f.level ? `${f.level}%` : '—'],
        ['Temporary excess', v(f.excess)],
        ['Review cycle', f.review ? `Every ${f.review} month${f.review === '1' ? '' : 's'}` : '—'],
      ],
    },
    {
      title: 'Record',
      rows: [
        ['Created', `${r.createdBy} · ${formatDateTime(r.createdAt)}`],
        ['Last modified', formatDateTime(r.updatedAt)],
      ],
    },
  ];
};

export default function LimitTypesPage() {
  const toast = useToast();
  const { domains } = useDomainState();
  const domain = domains.find((d) => d.id === 'limitType');
  const cols = domain.extras; // Code, Name, Group, Category, Limit Object, Measure, defaults
  const [modal, setModal] = useState(null); // { id?, values } — null when closed
  const [submitted, setSubmitted] = useState(false);
  const [deactivating, setDeactivating] = useState(null);
  const [recycling, setRecycling] = useState(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState(ALL);
  const [kind, setKind] = useState(ALL);
  const [object, setObject] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [viewId, setViewId] = useState(null);
  const viewing = viewId ? domain.values.find((v) => v.id === viewId) : null;

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return domain.values.filter((r) => {
      const f = r.fields ?? {};
      if (category !== ALL && f.category !== category) return false;
      if (kind !== ALL && (f.isGroup === 'Yes' ? 'Group' : 'Single') !== kind) return false;
      if (object !== ALL && f.object !== object) return false;
      if (status !== ALL && r.status !== status) return false;
      return !s || `${f.code} ${f.name} ${f.object} ${f.measure} ${f.category}`.toLowerCase().includes(s);
    });
  }, [domain.values, q, category, kind, object, status]);

  const inUse = (r) => r.usage > 0;
  const openNew = () => {
    setModal({ values: { ...Object.fromEntries(cols.map((c) => [c.key, c.type === 'switch' ? 'No' : ''])), ...(domain.sample?.() ?? {}) } });
    setSubmitted(false);
  };
  const openEdit = (r) => {
    setModal({ id: r.id, values: { ...r.fields } });
    setSubmitted(false);
  };

  const pending = (r) => r.status === 'Pending approval';
  const rowActions = (r) =>
    [
      { label: 'Edit', icon: Pencil, disabled: pending(r), disabledReason: 'A change is waiting for approval', onClick: () => openEdit(r) },
      r.status === 'Active' && { label: 'Deactivate', icon: Power, disabled: inUse(r), disabledReason: `Used by ${r.usage} limits; it can’t be deactivated (LMT-011)`, onClick: () => setDeactivating(r) },
      { label: 'Recycle', icon: Trash2, danger: true, disabled: pending(r), disabledReason: 'A change is waiting for approval', onClick: () => setRecycling(r) },
    ].filter(Boolean);

  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_r, i) => <span className="muted num">{i + 1}</span> },
    ...cols
      .filter((c) => c.table !== false)
      .map((c) => ({ key: c.key, header: c.label, sortable: true, sortValue: (r) => r.fields[c.key] ?? '', render: (r) => r.fields[c.key] || '—' })),
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${r.value}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={rowActions(r)} />
        </span>
      ),
    },
  ];

  // the pop-up's checks: the type's own rules plus every required field filled
  const errors = modal
    ? {
        ...domain.validate?.(modal.values, { id: modal.id }),
        ...Object.fromEntries(cols.filter((c) => !c.optional && c.type !== 'switch' && !String(modal.values[c.key] ?? '').trim()).map((c) => [c.key, `Enter ${c.label.toLowerCase()}.`])),
      }
    : {};
  const edited = modal?.id ? domain.values.find((v) => v.id === modal.id) : null;
  const lockedField = (key) => Boolean(edited && inUse(edited) && domain.lockWhenUsed.includes(key));
  const save = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    if (modal.id) {
      const r = domainStore.editValue(domain.id, modal.id, itemForRecord(domain.id, modal.values));
      toast(r.pending ? 'Change to this limit type submitted for approval' : 'Limit type updated');
    } else {
      const r = domainStore.addValues(domain.id, [itemForRecord(domain.id, modal.values)], { status: 'Active' });
      toast(r.pending ? 'Limit type submitted for approval' : 'Limit type added');
    }
    setModal(null);
  };

  return (
    <div className="dm-page">
      <PageHeader title="Limit Types" />
      <Panel
        title="All limit types"
        count={rows.length}
        actions={
          <Button block={false} onClick={openNew}>
            <Plus size={16} />
            New Limit Type
          </Button>
        }
      >
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search code, name, object or measure"
          filters={[
            { key: 'category', label: 'Category', value: category, options: LIMIT_CATEGORIES, onChange: setCategory },
            { key: 'kind', label: 'Type', value: kind, options: ['Single', 'Group'], onChange: setKind },
            { key: 'object', label: 'Limit Object', value: object, options: LIMIT_OBJECTS, onChange: setObject },
            { key: 'status', label: 'Status', value: status, options: ['Active', 'Inactive', 'Pending approval'], onChange: setStatus },
          ]}
        />
        <DataTable
          columns={columns}
          rows={rows}
          onRowClick={(r) => setViewId(r.id)}
          pageSize={10}
          compact
          rowClass={(r) => (r.status === 'Inactive' ? 'row-muted' : '')}
          empty={<EmptyState icon={ListTree} title={domain.values.length ? 'No limit types match' : 'No limit types yet'} />}
        />
      </Panel>

      {/* the type's view: a slide-out from the right */}
      <Drawer
        open={Boolean(viewing)}
        onClose={() => setViewId(null)}
        className="lt-drawer"
        title={viewing ? viewing.fields?.name || viewing.value : ''}
        subtitle={viewing ? viewing.value : ''}
        footer={
          viewing && (
            <div className="lt-drawer__foot">
              {viewing.status === 'Active' && (
                <Button variant="neutral" block={false} disabled={inUse(viewing)} title={inUse(viewing) ? `Used by ${viewing.usage} limits; it can’t be deactivated (LMT-011)` : undefined} onClick={() => setDeactivating(viewing)}>
                  <Power size={15} />
                  Deactivate
                </Button>
              )}
              <Button block={false} disabled={pending(viewing)} onClick={() => (openEdit(viewing), setViewId(null))}>
                <Pencil size={15} />
                Edit
              </Button>
            </div>
          )
        }
      >
        {viewing && (
          <div className="lt-view">
            <div className="lt-view__status">
              <StatusPill status={viewing.status} />
              <span>{inUse(viewing) ? `Used by ${viewing.usage} limit${viewing.usage === 1 ? '' : 's'}` : 'Not used by any limit yet'}</span>
            </div>
            <KvTable groups={viewGroups(viewing)} />
          </div>
        )}
      </Drawer>

      {/* add / edit one limit type */}
      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        size="md"
        icon={modal?.id ? Pencil : Plus}
        title={modal ? `${modal.id ? 'Edit' : 'New'} Limit Type` : ''}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setModal(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={save}>
              Save
            </Button>
          </>
        }
      >
        {modal && (
          <div className="dm-record-form">
            {cols.map((c) => {
              const v = modal.values[c.key] ?? '';
              const err = submitted ? errors[c.key] : undefined;
              const set = (val) => setModal((m) => ({ ...m, values: { ...m.values, [c.key]: val } }));
              const locked = lockedField(c.key);
              if (c.type === 'switch')
                return (
                  <div key={c.key} className="dm-record-switch">
                    <ToggleField label={c.label} checked={v === 'Yes'} disabled={locked} onChange={(on) => set(on ? 'Yes' : 'No')} />
                    {err && <p className="field__error">{err}</p>}
                  </div>
                );
              return c.type === 'select' ? (
                <SelectField key={c.key} label={c.label} required={!c.optional} disabled={locked} value={v} onChange={(e) => set(e.target.value)} options={c.options} error={err} placeholder={`Select ${c.label.toLowerCase()}`} />
              ) : (
                <TextField
                  key={c.key}
                  label={c.label}
                  required={!c.optional}
                  readOnly={locked}
                  inputMode={c.type === 'number' ? 'decimal' : undefined}
                  value={v}
                  onChange={(e) => set(c.type === 'number' ? e.target.value.replace(/[^\d.]/g, '') : c.key === 'code' ? e.target.value.toUpperCase() : e.target.value)}
                  error={err}
                  placeholder={c.placeholder}
                />
              );
            })}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deactivating)}
        tone="primary"
        title="Deactivate Limit Type?"
        message="This limit type will be hidden from new limits but still show on existing limits."
        confirmLabel="Deactivate"
        onCancel={() => setDeactivating(null)}
        onConfirm={() => {
          domainStore.deprecateValue(domain.id, deactivating.id, 'Inactive');
          toast('Limit type deactivated');
          setDeactivating(null);
        }}
      />

      {/* recycle: blocked while limits use it */}
      {recycling && inUse(recycling) ? (
        <Modal
          open
          onClose={() => setRecycling(null)}
          icon={Ban}
          tone="danger"
          title={`${recycling.value} can’t be recycled`}
          description={`${recycling.value} is used by ${recycling.usage} limit${recycling.usage === 1 ? '' : 's'}.`}
          actions={
            <Button variant="neutral" block={false} onClick={() => setRecycling(null)}>
              Close
            </Button>
          }
        />
      ) : (
        <ConfirmDialog
          open={Boolean(recycling)}
          title="Recycle limit type?"
          message={recycling && `${recycling.value} will be recycled and removed from the limit types. This can’t be undone.`}
          onCancel={() => setRecycling(null)}
          onConfirm={() => {
            domainStore.removeValue(domain.id, recycling.id);
            toast(`${recycling.value} recycled`);
            setRecycling(null);
          }}
        />
      )}
    </div>
  );
}
