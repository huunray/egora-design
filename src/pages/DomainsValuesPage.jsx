import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Ban, ChevronDown, ChevronRight, ChevronUp, Info, ListTree, Lock, MoreVertical, Pencil, Plus, Power, Save, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import GroupSection from '../components/GroupSection.jsx';
import Panel from '../components/Panel.jsx';
import DataTable from '../components/DataTable.jsx';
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
import { useToast } from '../components/Toast.jsx';
import { displayCount, domainById, domainStore, useDomainState, valueError } from '../data/domains.js';
import { formatDate, formatDateTime } from '../utils/format.js';
import './DomainPages.css';

const BASE = '/static-data/domain-manager';
const FILTERS = ['All', 'Controlled', 'Deprecated'];
const MAX_TREE_VALUES = 12;
const LOCKED = 'System value · can’t be edited or deleted';

// Highlights the matched part of a string
function Hl({ text, q }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

const Tag = ({ tone, children }) => <span className={`dm-tag dm-tag--${tone}`}>{children}</span>;

export default function DomainsValuesPage() {
  const toast = useToast();
  const { domains } = useDomainState();
  const [params, setParams] = useSearchParams();
  const selectedId = domains.some((d) => d.id === params.get('domain')) ? params.get('domain') : 'bondStatus';
  const domain = domains.find((d) => d.id === selectedId);
  // a structured domain (Basis, Position, Position Account…) keeps multi-field records instead of plain values
  const structured = Boolean(domain.columns);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [open, setOpen] = useState(() => new Set(['bondStatus']));
  const [staged, setStaged] = useState([]);
  const [valueText, setValueText] = useState('');
  const [commentText, setCommentText] = useState('');
  const [touched, setTouched] = useState(false);
  const [editing, setEditing] = useState(null);
  const [recordModal, setRecordModal] = useState(null); // structured domains: { id?, values } — null when closed
  const [recordSubmitted, setRecordSubmitted] = useState(false);
  const [deprecating, setDeprecating] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const valueRef = useRef(null);
  const listRef = useRef(null);

  const select = (id) => setParams({ domain: id }, { replace: true });

  /* ---------- left: domains ---------- */
  const q = query.trim();
  const matches = useMemo(
    () =>
      domains.filter((d) => {
        if (filter === 'Controlled' && !d.controlled) return false;
        if (filter === 'Deprecated' && d.status !== 'Deprecated') return false;
        if (!q) return true;
        const needle = q.toLowerCase();
        return d.name.toLowerCase().includes(needle) || d.values.some((v) => v.value.toLowerCase().includes(needle));
      }),
    [domains, filter, q]
  );
  const position = matches.findIndex((d) => d.id === selectedId);
  const step = (dir) => {
    if (!matches.length) return;
    const next = matches[(Math.max(position, 0) + dir + matches.length) % matches.length];
    select(next.id);
  };

  useEffect(() => {
    listRef.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  const isOpen = (d) => open.has(d.id) || (q && matches.some((m) => m.id === d.id));
  const toggle = (id) =>
    setOpen((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  /* ---------- right: add / stage ---------- */
  const stagedHere = staged.filter((s) => s.domainId === selectedId);
  const liveError = valueText.trim() || touched ? valueError(domain, valueText, { staged: stagedHere }) : null;
  const length = valueText.trim().length;
  const max = domain.constraint?.max;
  const locked = domain.type === 'System';
  const ctrl = domain.controlled && !locked;
  const stagedDomains = new Set(staged.map((s) => s.domainId)).size;

  const stage = () => {
    setTouched(true);
    if (valueError(domain, valueText, { staged: stagedHere })) return null;
    const item = { tempId: `t${Date.now()}${staged.length}`, domainId: selectedId, value: valueText.trim(), comment: commentText.trim() };
    setStaged((s) => [item, ...s]);
    setValueText('');
    setCommentText('');
    setTouched(false);
    valueRef.current?.focus();
    return item;
  };

  const commit = (items) => {
    const byDomain = {};
    items.forEach((i) => (byDomain[i.domainId] ??= []).push(i));
    let pending = 0;
    let saved = 0;
    for (const [id, list] of Object.entries(byDomain)) {
      const d = domainById(id);
      const clean = list.filter((l, i) => !valueError(d, l.value, { staged: list.slice(0, i) }));
      if (!clean.length) continue;
      const r = domainStore.addValues(id, clean);
      saved += r.count;
      if (r.pending) pending += r.count;
    }
    setStaged((s) => s.filter((x) => !items.includes(x)));
    toast(pending ? `${pending} value${pending === 1 ? '' : 's'} submitted for approval${saved > pending ? `, ${saved - pending} saved` : ''}` : `${saved} value${saved === 1 ? '' : 's'} saved`);
  };

  const addAndSave = () => {
    const item = stage();
    if (item) commit([item]);
  };

  /* ---------- table ---------- */
  // structured domains write straight away (no staging) — every row is just the domain's own records
  const rows = structured ? domain.values : [...stagedHere.map((s) => ({ id: s.tempId, staged: true, value: s.value, comment: s.comment, status: 'Unsaved' })), ...domain.values];

  const openEditRecord = (r) => {
    setRecordModal({ id: r.id, values: { ...r.fields } });
    setRecordSubmitted(false);
  };
  const openNewRecord = () => {
    // a domain with a sample opens its New form filled in, ready to save
    setRecordModal({ values: { ...Object.fromEntries(domain.columns.map((c) => [c.key, c.type === 'switch' ? 'No' : ''])), ...(domain.sample?.() ?? {}) } });
    setRecordSubmitted(false);
  };
  const closeRecordModal = () => setRecordModal(null);

  // a record in use whose key columns are locked (e.g. a limit type used by limits) can't be deactivated either
  const inUseLock = (r) => Boolean(domain.lockWhenUsed && r.usage > 0);
  const rowActions = (r) => {
    if (r.staged) return [{ label: 'Remove', icon: X, onClick: () => setStaged((s) => s.filter((x) => x.tempId !== r.id)) }];
    if (structured) {
      return [
        { label: 'Edit', icon: Pencil, disabled: r.status === 'Pending approval', disabledReason: 'A change is waiting for approval', onClick: () => openEditRecord(r) },
        r.status === 'Active' && {
          label: 'Deactivate',
          icon: Power,
          disabled: inUseLock(r) && !domain.deactivateWhenUsed,
          disabledReason: `Used by ${r.usage} ${domain.usageLabel}; it can’t be deactivated (LMT-011)`,
          onClick: () => setDeprecating(r),
        },
        { label: 'Recycle', icon: Trash2, danger: true, disabled: r.status === 'Pending approval', disabledReason: 'A change is waiting for approval', onClick: () => setDeleting(r) },
      ].filter(Boolean);
    }
    // values delivered with the system are locked: they can be deprecated, never edited or recycled
    if (r.locked)
      return [
        { label: 'Edit', icon: Pencil, disabled: true, disabledReason: LOCKED },
        r.status === 'Active' && { label: 'Deprecate', icon: Power, onClick: () => setDeprecating(r) },
        { label: 'Recycle', icon: Trash2, danger: true, disabled: true, disabledReason: LOCKED },
      ].filter(Boolean);
    return [
      { label: 'Edit', icon: Pencil, disabled: r.status === 'Pending approval', disabledReason: 'A change is waiting for approval', onClick: () => setEditing({ ...r, newValue: r.value, newComment: r.comment, error: null }) },
      r.status === 'Active' && { label: 'Deprecate', icon: Power, onClick: () => setDeprecating(r) },
      { label: 'Recycle', icon: Trash2, danger: true, disabled: r.status === 'Pending approval', disabledReason: 'A change is waiting for approval', onClick: () => setDeleting(r) },
    ].filter(Boolean);
  };

  const actionsColumn = {
    key: 'actions',
    header: <span className="sr-only">Actions</span>,
    width: 36,
    align: 'right',
    render: (r) => (
      <span onClick={(e) => e.stopPropagation()}>
        <Menu label={`Actions for ${r.value}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={rowActions(r)} />
      </span>
    ),
  };

  const columns = structured
    ? [
        { key: 'sn', header: 'S/N', width: 56, render: (_r, i) => <span className="muted num">{i + 1}</span> },
        ...domain.columns
          .filter((c) => c.table !== false)
          .map((c) => ({
            key: c.key,
            header: c.label,
            sortable: true,
            align: c.type === 'number' ? 'right' : undefined,
            render: (r) => (c.type === 'date' ? formatDate(r.fields[c.key]) : r.fields[c.key] || c.empty || '—'),
          })),
        { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> },
        actionsColumn,
      ]
    : [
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
              {r.staged && <Tag tone="purple">Unsaved</Tag>}
            </span>
          ),
        },
        { key: 'comment', header: 'Comment', wrap: true, render: (r) => <span className="muted">{r.comment || '—'}</span> },
        { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> },
        {
          key: 'created',
          header: 'Created by / date',
          headerWrap: true,
          render: (r) => (r.staged ? <span className="muted">Not saved yet</span> : <span className="dm-who">{r.createdBy}<small>{formatDateTime(r.createdAt)}</small></span>),
        },
        { key: 'updatedAt', header: 'Last modified', headerWrap: true, sortable: true, render: (r) => (r.staged ? '—' : <span className="muted">{formatDateTime(r.updatedAt)}</span>) },
        actionsColumn,
      ];

  /* ---------- value actions ---------- */
  const saveEdit = () => {
    const err = valueError(domain, editing.newValue, { ignoreId: editing.id });
    if (err) return setEditing((e) => ({ ...e, error: err }));
    const r = domainStore.editValue(domain.id, editing.id, { value: editing.newValue, comment: editing.newComment });
    toast(r.pending ? `Change to ${editing.value} submitted for approval` : `${editing.newValue.trim()} updated`);
    setEditing(null);
  };

  // structured domains: one record (a row of its declared columns) at a time, via a small pop-up form
  const recordErrors = recordModal
    ? {
        ...domain.validate?.(recordModal.values, { id: recordModal.id }),
        ...Object.fromEntries(domain.columns.filter((c) => !c.optional && c.type !== 'switch' && c.type !== 'multi' && !String(recordModal.values[c.key] ?? '').trim()).map((c) => [c.key, `Enter ${c.label.toLowerCase()}.`])),
      }
    : {};
  // columns that can't change on a record in use (e.g. a limit type's code, category, object and measure: LMT-010)
  const editedRecord = recordModal?.id ? domain.values.find((v) => v.id === recordModal.id) : null;
  const lockedColumn = (key) => Boolean(editedRecord && inUseLock(editedRecord) && domain.lockWhenUsed.includes(key));
  const saveRecord = () => {
    setRecordSubmitted(true);
    if (Object.keys(recordErrors).length) return;
    const label = domain.recordLabel;
    const firstKey = domain.columns[0].key;
    if (recordModal.id) {
      const r = domainStore.editValue(domain.id, recordModal.id, { value: String(recordModal.values[firstKey]), comment: '', fields: recordModal.values });
      toast(r.pending ? `Change to this ${label.toLowerCase()} submitted for approval` : `${label} updated`);
    } else {
      const r = domainStore.addValues(domain.id, [{ value: String(recordModal.values[firstKey]), fields: recordModal.values }]);
      toast(r.pending ? `${label} submitted for approval` : `${label} added`);
    }
    setRecordModal(null);
  };

  const pendingCount = domain.values.filter((v) => v.status === 'Pending approval').length;
  const activeCount = displayCount(domain);
  const recordWord = structured ? 'record' : 'value';

  return (
    <GroupSection group="domain-manager" table="domains-values">
      <div className="dm-workspace">
        {/* ---------- left: domains ---------- */}
        <aside className="dm-left" aria-label="Domains">
          <div className="dm-left__head">
            <div className="dm-search">
              <Search size={15} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search domain name or value…" aria-label="Search domains" />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery('')}>
                  <X size={14} />
                </button>
              )}
            </div>
            <div className="dm-counter">
              <span>
                <b>{position >= 0 ? position + 1 : 0}</b> of {matches.length}
              </span>
              <span className="dm-counter__arrows">
                <button type="button" aria-label="Previous match" onClick={() => step(-1)} disabled={!matches.length}>
                  <ChevronUp size={16} />
                </button>
                <button type="button" aria-label="Next match" onClick={() => step(1)} disabled={!matches.length}>
                  <ChevronDown size={16} />
                </button>
              </span>
            </div>
            <div className="dm-filters">
              {FILTERS.map((f) => (
                <button key={f} type="button" className={filter === f ? 'is-active' : undefined} onClick={() => setFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          <ul className="dm-tree" ref={listRef}>
            {matches.map((d) => {
              const expanded = isOpen(d);
              const vals = q ? d.values.filter((v) => v.value.toLowerCase().includes(q.toLowerCase())) : d.values;
              return (
                <li key={d.id}>
                  <div className={`dm-domain${d.id === selectedId ? ' is-active' : ''}`}>
                    <button type="button" className="dm-domain__chev" aria-label={expanded ? 'Collapse' : 'Expand'} aria-expanded={expanded} onClick={() => toggle(d.id)}>
                      <ChevronRight size={15} className={expanded ? 'is-open' : undefined} />
                    </button>
                    <button type="button" className="dm-domain__main" onClick={() => select(d.id)}>
                      <span className="dm-domain__name">
                        <Hl text={d.name} q={q} />
                      </span>
                      <span className="dm-domain__tags">
                        {d.type === 'System' && <Tag tone="slate">System — reserved</Tag>}
                        {d.controlled && d.type !== 'System' && <Tag tone="purple">Controlled</Tag>}
                        {d.status === 'Deprecated' && <Tag tone="amber">Deprecated</Tag>}
                        {d.status === 'Pending approval' && <Tag tone="amber">Pending</Tag>}
                      </span>
                      <span className="dm-domain__count">{displayCount(d).toLocaleString('en-US')}</span>
                    </button>
                  </div>
                  {expanded && (
                    <ul className="dm-values">
                      {vals.slice(0, MAX_TREE_VALUES).map((v) => (
                        <li key={v.id} className={v.status === 'Deprecated' || v.status === 'Inactive' ? 'is-deprecated' : undefined}>
                          <button type="button" onClick={() => select(d.id)}>
                            <Hl text={v.value} q={q} />
                          </button>
                        </li>
                      ))}
                      {vals.length > MAX_TREE_VALUES && <li className="dm-values__more">+ {vals.length - MAX_TREE_VALUES} more</li>}
                      {vals.length === 0 && <li className="dm-values__more">No values yet</li>}
                    </ul>
                  )}
                </li>
              );
            })}
            {matches.length === 0 && <li className="dm-none">No domains match “{query}”.</li>}
          </ul>
        </aside>

        {/* ---------- right: selected domain ---------- */}
        <div className="dm-right" key={domain.id}>
          <section className="dm-head">
            <div className="dm-head__top">
              <h2>{domain.name}</h2>
              <div className="dm-head__tags">
                {domain.type === 'System' ? <Tag tone="slate">System — reserved</Tag> : domain.controlled && <Tag tone="purple"><ShieldCheck size={12} /> Controlled</Tag>}
                <StatusPill status={domain.status} />
              </div>
            </div>
            <p>{domain.description}</p>
            <div className="dm-head__meta">
              {!structured && (
                <span>
                  {domain.constraint ? `Length ${domain.constraint.min}–${domain.constraint.max} characters` : 'No length rule'}
                </span>
              )}
              <span>
                <b>{activeCount.toLocaleString('en-US')}</b> {recordWord}{activeCount === 1 ? '' : 's'}
                {pendingCount > 0 && ` · ${pendingCount} pending`}
              </span>
              {!structured && (
                <Link to={`${BASE}/constraints`} className="dm-head__link">
                  {domain.constraint ? 'Edit rule' : 'Add a length rule'}
                </Link>
              )}
            </div>
          </section>

          {locked || structured ? (
            locked && (
              <div className="dm-note">
                <Info size={16} />
                <span>
                  <b>domainName</b> is reserved. Register new domains from the <Link to={`${BASE}/domain-registry`}>Domain Registry</Link> — they appear here automatically.
                </span>
              </div>
            )
          ) : (
            <section className="dm-add">
              <div className="dm-add__grid">
                <TextField label="Name" value={domain.name} readOnly />
                <div className="field-count">
                  <TextField
                    inputRef={valueRef}
                    label="Value"
                    required
                    value={valueText}
                    onChange={(e) => setValueText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), stage())}
                    error={liveError || undefined}
                    placeholder="e.g. PENDING"
                    disabled={domain.status === 'Deprecated'}
                  />
                  {max != null && (
                    <span className={`field-count__n${length > max ? ' is-over' : ''}`} aria-live="polite">
                      {length}/{max}
                    </span>
                  )}
                </div>
                <TextField label="Comment" value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Optional" />
              </div>
              <div className="dm-add__buttons">
                <Button variant="neutral" block={false} onClick={stage} disabled={domain.status === 'Deprecated'}>
                  <Plus size={15} />
                  Add
                </Button>
                <Button block={false} onClick={addAndSave} disabled={domain.status === 'Deprecated'}>
                  <Save size={15} />
                  {ctrl ? 'Add & submit' : 'Add & save'}
                </Button>
              </div>
            </section>
          )}

          <Panel
            title="Values"
            count={rows.length}
            actions={
              structured && (
                <Button block={false} onClick={openNewRecord}>
                  <Plus size={16} />
                  New {domain.recordLabel}
                </Button>
              )
            }
          >
            <DataTable
              columns={columns}
              rows={rows}
              pageSize={10}
              compact
              rowClass={(r) => (r.staged ? 'row-staged' : r.status === 'Deprecated' || r.status === 'Inactive' ? 'row-muted' : '')}
              empty={<EmptyState icon={ListTree} title={structured ? `No ${domain.recordLabel.toLowerCase()} records yet` : 'No values yet'} description={structured ? `Add the first ${domain.recordLabel.toLowerCase()} above.` : 'Add the first value above.'} />}
            />
          </Panel>

          <section className="dm-usedin">
            <span>Used in</span>
            {domain.usedIn.length ? domain.usedIn.map((u) => <b key={u}>{u}</b>) : <i>Not used on any screen yet</i>}
          </section>

          {staged.length > 0 && (
            <div className="dm-staged" role="status">
              <span>
                <b>{staged.length}</b> unsaved change{staged.length === 1 ? '' : 's'} across <b>{stagedDomains}</b> domain{stagedDomains === 1 ? '' : 's'}
              </span>
              <div>
                <Button variant="neutral" block={false} onClick={() => setStaged([])}>
                  Discard
                </Button>
                <Button variant="outline" block={false} disabled={!stagedHere.length} onClick={() => commit(stagedHere)}>
                  {ctrl ? 'Submit for approval' : 'Save domain'}
                </Button>
                <Button block={false} onClick={() => commit(staged)}>
                  Save all
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* edit */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        size="md"
        icon={Pencil}
        title={editing ? `Edit ${editing.value}` : ''}
        description={ctrl ? 'This domain is controlled — the change goes to a second approver.' : undefined}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={saveEdit}>
              {ctrl ? 'Submit for approval' : 'Save'}
            </Button>
          </>
        }
      >
        {editing && (
          <div className="modal-form">
            <TextField label="Value" required value={editing.newValue} error={editing.error ?? undefined} onChange={(e) => setEditing((x) => ({ ...x, newValue: e.target.value, error: null }))} />
            <TextField label="Comment" value={editing.newComment} onChange={(e) => setEditing((x) => ({ ...x, newComment: e.target.value }))} />
          </div>
        )}
      </Modal>

      {/* structured domains: add / edit one record */}
      {structured && (
        <Modal
          open={Boolean(recordModal)}
          onClose={closeRecordModal}
          size="md"
          icon={recordModal?.id ? Pencil : Plus}
          title={recordModal ? `${recordModal.id ? 'Edit' : 'New'} ${domain.recordLabel}` : ''}
          actions={
            <>
              <Button variant="neutral" block={false} onClick={closeRecordModal}>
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
              {domain.columns.map((c) => {
                const v = recordModal.values[c.key] ?? '';
                const err = recordSubmitted ? recordErrors[c.key] : undefined;
                const set = (val) => setRecordModal((m) => ({ ...m, values: { ...m.values, [c.key]: val } }));
                const locked = lockedColumn(c.key);
                if (c.type === 'switch')
                  return (
                    <div key={c.key} className="dm-record-switch">
                      <ToggleField label={c.label} checked={v === 'Yes'} disabled={locked} onChange={(on) => set(on ? 'Yes' : 'No')} />
                      {err && <p className="field__error">{err}</p>}
                    </div>
                  );
                if (c.type === 'multi')
                  return <MultiSelectField key={c.key} label={c.label} value={v ? String(v).split(', ') : []} options={c.options} placeholder={c.empty ?? 'Select…'} error={err} onChange={(list) => set(list.join(', '))} />;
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
      )}

      {/* deprecate */}
      <ConfirmDialog
        open={Boolean(deprecating)}
        tone="primary"
        title={deprecating ? `${structured ? 'Deactivate' : 'Deprecate'} ${structured ? domain.recordLabel : deprecating.value}?` : ''}
        message={
          deprecating &&
          (structured
            ? `This ${domain.recordLabel.toLowerCase()} will be hidden from new entries but still show on existing ${domain.usageLabel}.`
            : `${deprecating.value} will be hidden from new entries but still show on existing ${domain.usageLabel}.${ctrl ? ' A second user must approve this first.' : ''}`)
        }
        confirmLabel={structured ? 'Deactivate' : ctrl ? 'Submit for approval' : 'Deprecate'}
        onCancel={() => setDeprecating(null)}
        onConfirm={() => {
          const r = domainStore.deprecateValue(domain.id, deprecating.id, structured ? 'Inactive' : 'Deprecated');
          toast(r.pending ? `Deprecation of ${deprecating.value} submitted for approval` : structured ? `${domain.recordLabel} deactivated` : `${deprecating.value} deprecated`);
          setDeprecating(null);
        }}
      />

      {/* delete: blocked while in use */}
      {deleting && deleting.usage > 0 ? (
        <Modal
          open
          onClose={() => setDeleting(null)}
          icon={Ban}
          tone="danger"
          title={`${deleting.value} can’t be recycled`}
          description={domain.inUse?.recycle ? `${deleting.value} is used by ${deleting.usage.toLocaleString('en-US')} ${domain.usageLabel}. ${domain.inUse.recycle}` : `${deleting.value} is used by ${deleting.usage.toLocaleString('en-US')} ${domain.usageLabel}.${inUseLock(deleting) ? '' : ' Deprecate it instead.'}`}
          actions={
            <>
              <Button variant="neutral" block={false} onClick={() => setDeleting(null)}>
                Close
              </Button>
              {deleting.status === 'Active' && (!inUseLock(deleting) || domain.deactivateWhenUsed) && (
                <Button
                  block={false}
                  onClick={() => {
                    setDeprecating(deleting);
                    setDeleting(null);
                  }}
                >
                  <Power size={15} />
                  {structured ? 'Deactivate instead' : 'Deprecate instead'}
                </Button>
              )}
            </>
          }
        />
      ) : (
        <ConfirmDialog
          open={Boolean(deleting)}
          title="Recycle value?"
          message={deleting && `${deleting.value} will be recycled and removed from ${domain.name}. This can’t be undone.`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            domainStore.removeValue(domain.id, deleting.id);
            toast(`${deleting.value} recycled`);
            setDeleting(null);
          }}
        />
      )}
    </GroupSection>
  );
}
