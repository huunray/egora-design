import { useMemo, useState } from 'react';
import { Eye, ListTree, Lock, MoreVertical, Pencil, Plus, Power } from 'lucide-react';
import GroupSection from '../components/GroupSection.jsx';
import DataTable from '../components/DataTable.jsx';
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
import MultiSelectField from '../components/MultiSelectField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import { useToast } from '../components/Toast.jsx';
import { domainNameError, domainStore, metadataError, useDomainState, valueError } from '../data/domains.js';
import { formatDate, formatDateTime } from '../utils/format.js';
import './DomainPages.css';

/*
 * Static Data › Domain Data, matching the Optimus Code List flow (Administration › Code List):
 * - a table of domains (code list types): Name, Description, the random Key the system makes, Last Modified;
 * - each row's menu: Edit Domain, View Items (a pop-up with the items), Add Item;
 * - an item has a Value, a Display text, a Description and Metadata (key/value pairs, e.g. FX → SPOT: FX Spot).
 * Egora adds Activate (3 Dec 2026 review): a new item is Inactive until it is activated; domains and items are
 * deactivated, not deleted.
 */
const STATUSES = ['Active', 'Inactive'];
const LOCKED = 'System value · can’t be edited';
const META_SHOWN = 2;

const activeCount = (d) => d.values.filter((v) => v.status === 'Active').length;
const matchesItem = (v, needle) =>
  v.value.toLowerCase().includes(needle) || (v.name ?? '').toLowerCase().includes(needle) || (v.metadata ?? []).some((m) => `${m.key} ${m.value}`.toLowerCase().includes(needle));

// metadata in a cell: the first two pairs, then "+N more"
function MetadataCell({ list = [] }) {
  if (!list.length) return <span className="muted">—</span>;
  const rest = list.length - META_SHOWN;
  return (
    <span className="dm-meta" title={list.map((m) => `${m.key}: ${m.value}`).join('\n')}>
      {list.slice(0, rest === 1 ? list.length : META_SHOWN).map((m) => (
        <span key={m.key} className="dm-meta__pair">
          <b>{m.key}</b> {m.value}
        </span>
      ))}
      {rest > 1 && <span className="dm-meta__more">+{rest} more</span>}
    </span>
  );
}

export default function DomainsValuesPage() {
  const toast = useToast();
  const { domains: all } = useDomainState();
  // domainName was the old registry list; domains are created from this page now
  const domains = useMemo(() => all.filter((d) => d.id !== 'domainName'), [all]);

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(ALL);
  const [itemsFor, setItemsFor] = useState(null); // id of the domain whose items pop-up is open
  const [itemQuery, setItemQuery] = useState('');
  const [itemModal, setItemModal] = useState(null); // plain domains: { domainId, id?, value, name, description, metadata }
  const [recordModal, setRecordModal] = useState(null); // structured domains: { domainId, id?, values }
  const [domainModal, setDomainModal] = useState(null); // { id?, key?, name, description }
  const [statusChange, setStatusChange] = useState(null); // { kind: 'item' | 'domain', domainId, row?, to }
  const [submitted, setSubmitted] = useState(false);

  const byId = (id) => domains.find((d) => d.id === id);
  const viewing = itemsFor ? byId(itemsFor) : null;

  /* ---------- domains table ---------- */
  const needle = query.trim().toLowerCase();
  const rows = domains.filter(
    (d) =>
      (status === ALL || d.status === status) &&
      (!needle || d.name.toLowerCase().includes(needle) || d.key.toLowerCase().includes(needle) || (d.description ?? '').toLowerCase().includes(needle) || d.values.some((v) => matchesItem(v, needle)))
  );

  const openItems = (d) => {
    setItemQuery('');
    setItemsFor(d.id);
  };
  const openNewItem = (d) => {
    setSubmitted(false);
    if (d.columns) setRecordModal({ domainId: d.id, values: { ...Object.fromEntries(d.columns.map((c) => [c.key, c.type === 'switch' ? 'No' : ''])), ...(d.sample?.() ?? {}) } });
    else setItemModal({ domainId: d.id, value: '', name: '', description: '', metadata: [] });
  };
  const openEditItem = (d, r) => {
    setSubmitted(false);
    if (d.columns) setRecordModal({ domainId: d.id, id: r.id, values: { ...r.fields } });
    else setItemModal({ domainId: d.id, id: r.id, value: r.value, name: r.name ?? '', description: r.description ?? '', metadata: r.metadata ?? [] });
  };
  const openDomain = (d) => {
    setSubmitted(false);
    setDomainModal(d ? { id: d.id, key: d.key, name: d.name, description: d.description ?? '' } : { name: '', description: '' });
  };

  const domainColumns = [
    { key: 'sn', header: 'S/N', width: 48, render: (_, i) => <span className="muted">{i + 1}</span> },
    { key: 'name', header: 'Name', sortable: true, render: (d) => <b>{d.name}</b> },
    { key: 'description', header: 'Description', wrap: true, render: (d) => <span className="muted">{d.description || '—'}</span> },
    { key: 'key', header: 'Key', sortable: true, render: (d) => <code className="dm-key">{d.key}</code> },
    { key: 'items', header: 'Items', align: 'right', sortable: true, sortValue: (d) => d.values.length, render: (d) => <span title={`${activeCount(d)} active`}>{d.values.length.toLocaleString('en-US')}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (d) => <StatusPill status={d.status} /> },
    { key: 'updatedAt', header: 'Last Modified', headerWrap: true, sortable: true, render: (d) => <span className="muted">{formatDateTime(d.updatedAt)}</span> },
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
              { label: 'Edit Domain', icon: Pencil, onClick: () => openDomain(d) },
              { label: 'View Items', icon: Eye, onClick: () => openItems(d) },
              { label: 'Add Item', icon: Plus, disabled: d.status !== 'Active', disabledReason: 'Activate the domain first', onClick: () => openNewItem(d) },
              d.status === 'Active'
                ? { label: 'Deactivate', icon: Power, danger: true, divider: true, onClick: () => setStatusChange({ kind: 'domain', domainId: d.id, to: 'Inactive' }) }
                : { label: 'Activate', icon: Power, divider: true, onClick: () => setStatusChange({ kind: 'domain', domainId: d.id, to: 'Active' }) },
            ]}
          />
        </span>
      ),
    },
  ];

  /* ---------- items pop-up ---------- */
  const inUseLock = (d, r) => Boolean(d.lockWhenUsed && r.usage > 0);
  const itemColumns = (d) => {
    const statusCol = { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> };
    const modifiedCol = { key: 'updatedAt', header: 'Last Modified', headerWrap: true, sortable: true, render: (r) => <span className="muted">{formatDateTime(r.updatedAt)}</span> };
    const actionsCol = {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${r.value}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'Edit', icon: Pencil, disabled: r.locked, disabledReason: LOCKED, onClick: () => openEditItem(d, r) },
              r.status === 'Active'
                ? {
                    label: 'Deactivate',
                    icon: Power,
                    disabled: inUseLock(d, r) && !d.deactivateWhenUsed,
                    disabledReason: `Used by ${r.usage} ${d.usageLabel}; it can’t be deactivated`,
                    onClick: () => setStatusChange({ kind: 'item', domainId: d.id, row: r, to: 'Inactive' }),
                  }
                : { label: 'Activate', icon: Power, onClick: () => setStatusChange({ kind: 'item', domainId: d.id, row: r, to: 'Active' }) },
            ]}
          />
        </span>
      ),
    };
    if (d.columns)
      return [
        ...d.columns
          .filter((c) => c.table !== false)
          .map((c) => ({
            key: c.key,
            header: c.label,
            sortable: true,
            align: c.type === 'number' ? 'right' : undefined,
            render: (r) => (c.type === 'date' ? formatDate(r.fields[c.key]) : r.fields[c.key] || c.empty || '—'),
          })),
        statusCol,
        actionsCol,
      ];
    return [
      {
        key: 'value',
        header: 'Value',
        sortable: true,
        render: (r) => (
          <span className="dm-value">
            {r.locked && (
              <span className="dm-lock" title={LOCKED} aria-label={LOCKED}>
                <Lock size={12} />
              </span>
            )}
            <b>{r.value}</b>
          </span>
        ),
      },
      { key: 'name', header: 'Display Text', sortable: true, render: (r) => r.name || '—' },
      { key: 'description', header: 'Description', wrap: true, render: (r) => <span className="muted">{r.description || '—'}</span> },
      { key: 'metadata', header: 'Metadata', render: (r) => <MetadataCell list={r.metadata} /> },
      statusCol,
      modifiedCol,
      actionsCol,
    ];
  };
  const itemNeedle = itemQuery.trim().toLowerCase();
  const itemRows = viewing ? viewing.values.filter((v) => !itemNeedle || matchesItem(v, itemNeedle)) : [];
  const itemWord = (d) => (d?.columns ? d.recordLabel.toLowerCase() : 'item');

  /* ---------- add / edit item ---------- */
  const itemDomain = itemModal ? byId(itemModal.domainId) : null;
  const itemErrors = itemModal
    ? Object.fromEntries(
        Object.entries({
          value: valueError(itemDomain, itemModal.value, { ignoreId: itemModal.id }),
          name: itemModal.name.trim() ? null : 'Enter the display text.',
          metadata: metadataError(itemModal.metadata),
        }).filter(([, e]) => e)
      )
    : {};
  const saveItem = () => {
    setSubmitted(true);
    if (Object.keys(itemErrors).length) return;
    const item = { value: itemModal.value.trim(), name: itemModal.name, description: itemModal.description, metadata: itemModal.metadata };
    if (itemModal.id) {
      domainStore.editValue(itemDomain.id, itemModal.id, item);
      toast(`${item.value} updated`);
    } else {
      domainStore.addValues(itemDomain.id, [item]);
      toast(`${item.value} added to ${itemDomain.name}. Activate it to use it.`);
    }
    setItemModal(null);
  };

  // structured domains: one record (a row of its declared columns) at a time
  const recordDomain = recordModal ? byId(recordModal.domainId) : null;
  const recordErrors = recordModal
    ? {
        ...recordDomain.validate?.(recordModal.values, { id: recordModal.id }),
        ...Object.fromEntries(recordDomain.columns.filter((c) => !c.optional && c.type !== 'switch' && c.type !== 'multi' && !String(recordModal.values[c.key] ?? '').trim()).map((c) => [c.key, `Enter ${c.label.toLowerCase()}.`])),
      }
    : {};
  const editedRecord = recordModal?.id ? recordDomain.values.find((v) => v.id === recordModal.id) : null;
  const lockedColumn = (key) => Boolean(editedRecord && inUseLock(recordDomain, editedRecord) && recordDomain.lockWhenUsed.includes(key));
  const saveRecord = () => {
    setSubmitted(true);
    if (Object.keys(recordErrors).length) return;
    const d = recordDomain;
    const fields = recordModal.values;
    const value = String(fields[d.columns[0].key]);
    const extra = { name: fields.name ?? fields.description ?? '', description: fields.description ?? '' };
    if (recordModal.id) {
      domainStore.editValue(d.id, recordModal.id, { value, ...extra, fields });
      toast(`${d.recordLabel} updated`);
    } else {
      domainStore.addValues(d.id, [{ value, ...extra, fields }]);
      toast(`${d.recordLabel} added. Activate it to use it.`);
    }
    setRecordModal(null);
  };

  /* ---------- new / edit domain ---------- */
  const domainErrors = domainModal
    ? Object.fromEntries(
        Object.entries({
          name: domainNameError(domainModal.name, domainModal.id),
          description: domainModal.description.trim() ? null : 'Enter a description.',
        }).filter(([, e]) => e)
      )
    : {};
  const saveDomain = () => {
    setSubmitted(true);
    if (Object.keys(domainErrors).length) return;
    if (domainModal.id) {
      domainStore.editDomain(domainModal.id, domainModal);
      toast(`${domainModal.name.trim()} updated`);
    } else {
      const d = domainStore.createDomain(domainModal);
      toast(`${d.name} created with key ${d.key}. Add its items.`);
    }
    setDomainModal(null);
  };

  const changing = statusChange ? byId(statusChange.domainId) : null;
  // Escape closes only the top dialog
  const childOpen = Boolean(itemModal || recordModal || statusChange || domainModal);

  return (
    <GroupSection
      group="domain-manager"
      table="domains-values"
      actions={
        <Button block={false} onClick={() => openDomain(null)}>
          <Plus size={16} />
          New Domain
        </Button>
      }
    >
      <TableToolbar
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Search name, key or item…"
        filters={[{ key: 'status', label: 'Status', allLabel: 'All', value: status, options: STATUSES, onChange: setStatus }]}
      />
      <DataTable
        columns={domainColumns}
        rows={rows}
        pageSize={10}
        onRowClick={openItems}
        rowClass={(d) => (d.status !== 'Active' ? 'row-muted' : '')}
        empty={<EmptyState icon={ListTree} title="No domains match" description="Try another name, key or item." />}
      />

      {/* View Items */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => !childOpen && setItemsFor(null)}
        size="xl"
        icon={Eye}
        title={viewing ? `${viewing.name} items` : ''}
        description={viewing ? `Key ${viewing.key} · ${activeCount(viewing)} of ${viewing.values.length} active` : undefined}
        actions={
          <Button variant="neutral" block={false} onClick={() => setItemsFor(null)}>
            Close
          </Button>
        }
      >
        {viewing && (
          <div className="dm-items">
            <TableToolbar
              search={itemQuery}
              onSearch={setItemQuery}
              searchPlaceholder={`Search ${itemWord(viewing)}s…`}
              actions={
                <Button block={false} onClick={() => openNewItem(viewing)} disabled={viewing.status !== 'Active'}>
                  <Plus size={16} />
                  Add {viewing.columns ? viewing.recordLabel : 'Item'}
                </Button>
              }
            />
            <DataTable
              columns={itemColumns(viewing)}
              rows={itemRows}
              pageSize={8}
              compact
              rowClass={(r) => (r.status !== 'Active' ? 'row-muted' : '')}
              empty={<EmptyState icon={ListTree} title={itemNeedle ? `No ${itemWord(viewing)}s match` : `No ${itemWord(viewing)}s yet`} description={itemNeedle ? 'Try another search.' : `Add the first one with Add ${viewing.columns ? viewing.recordLabel : 'Item'}.`} />}
            />
          </div>
        )}
      </Modal>

      {/* Add / Edit Item */}
      <Modal
        open={Boolean(itemModal)}
        onClose={() => !statusChange && setItemModal(null)}
        size="md"
        icon={itemModal?.id ? Pencil : Plus}
        title={itemModal ? (itemModal.id ? `Edit ${itemModal.value}` : `Add Item to ${itemDomain?.name}`) : ''}
        description={itemModal && !itemModal.id ? 'A new item is Inactive until it is activated.' : undefined}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setItemModal(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={saveItem}>
              Save
            </Button>
          </>
        }
      >
        {itemModal && (
          <div className="modal-form">
            <TextField
              label="Value"
              required
              info="What is saved on records. No spaces."
              value={itemModal.value}
              readOnly={Boolean(itemModal.id && itemDomain.values.find((v) => v.id === itemModal.id)?.usage)}
              onChange={(e) => setItemModal((m) => ({ ...m, value: e.target.value.toUpperCase().replace(/\s/g, '_') }))}
              error={submitted ? itemErrors.value : undefined}
              placeholder="e.g. FX"
            />
            <TextField label="Display text" required info="What dropdowns show." value={itemModal.name} onChange={(e) => setItemModal((m) => ({ ...m, name: e.target.value }))} error={submitted ? itemErrors.name : undefined} placeholder="e.g. Foreign Exchange" />
            <TextField label="Description" value={itemModal.description} onChange={(e) => setItemModal((m) => ({ ...m, description: e.target.value }))} placeholder="Optional" />
            <div className="field dm-meta-field">
              <span className="field__label">Metadata</span>
              <p className="muted dm-meta-field__hint">Extra key/value pairs, e.g. SPOT → FX Spot.</p>
              <KeyValueEditor rows={itemModal.metadata} onChange={(metadata) => setItemModal((m) => ({ ...m, metadata }))} addLabel="Add metadata" keyPlaceholder="Key" valuePlaceholder="Value" />
              {submitted && itemErrors.metadata && <p className="field__error">{itemErrors.metadata}</p>}
            </div>
          </div>
        )}
      </Modal>

      {/* structured domains: add / edit one record */}
      <Modal
        open={Boolean(recordModal)}
        onClose={() => setRecordModal(null)}
        size="md"
        icon={recordModal?.id ? Pencil : Plus}
        title={recordModal ? `${recordModal.id ? 'Edit' : 'Add'} ${recordDomain.recordLabel}` : ''}
        description={recordModal && !recordModal.id ? 'A new record is Inactive until it is activated.' : undefined}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setRecordModal(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={saveRecord}>
              Save
            </Button>
          </>
        }
      >
        {recordModal && (
          <div className="dm-record-form">
            {recordDomain.columns.map((c) => {
              const v = recordModal.values[c.key] ?? '';
              const err = submitted ? recordErrors[c.key] : undefined;
              const set = (val) => setRecordModal((m) => ({ ...m, values: { ...m.values, [c.key]: val } }));
              const locked = lockedColumn(c.key);
              if (c.type === 'switch')
                return (
                  <div key={c.key} className="dm-record-switch">
                    <ToggleField label={c.label} checked={v === 'Yes'} disabled={locked} onChange={(on) => set(on ? 'Yes' : 'No')} />
                    {err && <p className="field__error">{err}</p>}
                  </div>
                );
              if (c.type === 'multi') return <MultiSelectField key={c.key} label={c.label} value={v ? String(v).split(', ') : []} options={c.options} placeholder={c.empty ?? 'Select…'} error={err} onChange={(list) => set(list.join(', '))} />;
              return c.type === 'select' ? (
                <SelectField key={c.key} label={c.label} required={!c.optional} disabled={locked} value={v} onChange={(e) => set(e.target.value)} options={c.options} error={err} placeholder={`Select ${c.label.toLowerCase()}`} />
              ) : (
                <TextField
                  key={c.key}
                  label={c.label}
                  required={!c.optional}
                  readOnly={locked}
                  type={c.type === 'date' ? 'date' : 'text'}
                  inputMode={c.type === 'number' ? 'decimal' : undefined}
                  value={v}
                  onChange={(e) => set(c.type === 'number' ? e.target.value.replace(/[^\d.]/g, '') : e.target.value)}
                  error={err}
                  placeholder={c.placeholder}
                />
              );
            })}
          </div>
        )}
      </Modal>

      {/* New / Edit Domain */}
      <Modal
        open={Boolean(domainModal)}
        onClose={() => setDomainModal(null)}
        size="md"
        icon={domainModal?.id ? Pencil : Plus}
        title={domainModal?.id ? 'Edit Domain' : 'New Domain'}
        description={domainModal && !domainModal.id ? 'The system makes the key when you save.' : undefined}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setDomainModal(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={saveDomain}>
              Save
            </Button>
          </>
        }
      >
        {domainModal && (
          <div className="modal-form">
            <TextField label="Name" required value={domainModal.name} onChange={(e) => setDomainModal((m) => ({ ...m, name: e.target.value }))} error={submitted ? domainErrors.name : undefined} placeholder="e.g. Product" />
            <TextField label="Description" required value={domainModal.description} onChange={(e) => setDomainModal((m) => ({ ...m, description: e.target.value }))} error={submitted ? domainErrors.description : undefined} placeholder="e.g. Egora’s products" />
            {domainModal.id && <TextField label="Key" value={domainModal.key} readOnly info="Made by the system. Screens link this domain by it." />}
          </div>
        )}
      </Modal>

      {/* activate / deactivate */}
      <ConfirmDialog
        open={Boolean(statusChange)}
        tone={statusChange?.to === 'Inactive' ? 'danger' : 'primary'}
        title={statusChange ? `${statusChange.to === 'Active' ? 'Activate' : 'Deactivate'} ${statusChange.kind === 'domain' ? changing.name : statusChange.row.value}?` : ''}
        message={
          statusChange &&
          (statusChange.to === 'Active'
            ? statusChange.kind === 'domain'
              ? 'Its active items become available again.'
              : 'Dropdowns will offer it from now on.'
            : statusChange.kind === 'domain'
              ? 'None of its items will be offered in dropdowns. Existing records keep theirs.'
              : 'It won’t be offered for new records. Existing records keep it.')
        }
        confirmLabel={statusChange?.to === 'Active' ? 'Activate' : 'Deactivate'}
        onCancel={() => setStatusChange(null)}
        onConfirm={() => {
          const word = statusChange.to === 'Active' ? 'activated' : 'deactivated';
          if (statusChange.kind === 'domain') {
            domainStore.setDomainStatus(changing.id, statusChange.to);
            toast(`${changing.name} ${word}`);
          } else {
            domainStore.setValueStatus(changing.id, statusChange.row.id, statusChange.to);
            toast(`${statusChange.row.value} ${word}`);
          }
          setStatusChange(null);
        }}
      />
    </GroupSection>
  );
}
