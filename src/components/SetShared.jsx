import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Eye, MoreVertical, Pencil, Plus, Power, RotateCcw, SearchX, Trash2 } from 'lucide-react';
import PageHeader from './PageHeader.jsx';
import Panel from './Panel.jsx';
import Button from './Button.jsx';
import IconButton from './IconButton.jsx';
import Menu from './Menu.jsx';
import DataTable from './DataTable.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL } from './FilterSelect.jsx';
import EmptyState from './EmptyState.jsx';
import SearchField from './SearchField.jsx';
import RecordHero from './RecordHero.jsx';
import FactCards from './FactCard.jsx';
import DetailSection from './DetailSection.jsx';
import AttributeGrid from './AttributeGrid.jsx';
import KeyValueEditor from './KeyValueEditor.jsx';
import ApprovalBanner from './ApprovalBanner.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import StatusPill from './StatusPill.jsx';
import FormLayout from './FormLayout.jsx';
import FormButtons, { useFormDraft } from './FormButtons.jsx';
import FormSection from './FormSection.jsx';
import { useWideLayout } from './LayoutToggle.jsx';
import { toTimelineItems } from './ActivityTimeline.jsx';
import RecordActivity from './ActivityPanel.jsx';
import { useToast } from './Toast.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { downloadExcel } from '../utils/csv.js';
import { formatDateTime } from '../utils/format.js';
import { SETTLEMENT_BASE } from '../data/settlement.js';
import '../pages/CountryPages.css';
import '../pages/AccountingPages.css';
import '../pages/SettlementPages.css';

/*
 * Shared pages of Configuration › Settlement. Each section (SSI, Agents, Methods, …) is described once in
 * config/settlementEntities.jsx and gets the same three screens: the table, New, and the record's view — where
 * Edit swaps the details for the form in place and Recycle sits at the bottom. Every save goes for approval (4.4).
 */

export const listPathOf = (e) => e.listPath ?? `${SETTLEMENT_BASE}?tab=${e.tab}`;
export const recordPathOf = (e, id) => `${SETTLEMENT_BASE}/${e.seg}/${encodeURIComponent(id)}`;
export const newPathOf = (e) => `${SETTLEMENT_BASE}/${e.seg}/new`;
const statusOf = (e, r) => (e.status ? e.status(r) : r.status);

export const SetStatus = ({ entity, record }) => <StatusPill status={statusOf(entity, record)} />;

// "Additional information": name / value pairs on every create screen (stored as attributes [{ key, value }])
export function AdditionalInfoEditor({ rows, onChange }) {
  return <KeyValueEditor rows={rows} onChange={onChange} addLabel="Add information" keyPlaceholder="Attribute" valuePlaceholder="Value" />;
}
const cleanAttributes = (rows) => rows.filter((a) => a.key.trim()).map((a) => ({ key: a.key.trim(), value: a.value.trim() }));
const withClean = (values) => ({ ...values, attributes: cleanAttributes(values.attributes ?? []) });

// Row and page actions: View, Edit, Activate / Deactivate, Recycle (a record in use is never deleted: M06)
export function useSetActions(entity, { onDeleted } = {}) {
  const toast = useToast();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(null);
  const { store } = entity;
  const label = (r) => entity.name(r);
  const toggle = (r) => {
    if (r.active === false) store.submitEdit(r.id, { active: true });
    else store.submitDeactivate(r.id, { active: false });
    toast(`Sent for approval. ID: ${label(r)}`);
  };
  const askDelete = (r) => setConfirm({ type: (entity.usage?.(r) ?? 0) > 0 ? 'blocked' : 'delete', record: r });
  const itemsFor = (r, { includeView = true } = {}) => [
    ...(includeView ? [{ label: 'View', icon: Eye, onClick: () => navigate(recordPathOf(entity, r.id)) }] : []),
    { label: 'Edit', icon: Pencil, disabled: Boolean(r.pending), disabledReason: 'A change is waiting for approval.', onClick: () => navigate(`${recordPathOf(entity, r.id)}?edit=1`) },
    ...(entity.noToggle
      ? []
      : [{ label: r.active === false ? 'Activate' : 'Deactivate', icon: r.active === false ? RotateCcw : Power, disabled: Boolean(r.pending), disabledReason: 'A change is waiting for approval.', onClick: () => toggle(r) }]),
    { label: 'Recycle', icon: Trash2, danger: true, divider: true, disabled: Boolean(r.pending), disabledReason: 'A change is waiting for approval.', onClick: () => askDelete(r) },
  ];
  const r = confirm?.record;
  const used = r ? entity.usage?.(r) ?? 0 : 0;
  const dialogs = (
    <>
      <ConfirmDialog
        open={confirm?.type === 'delete'}
        title={`Delete ${entity.singular} “${r ? label(r) : ''}”?`}
        message="This cannot be undone."
        confirmLabel="Recycle"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          store.remove(r.id);
          setConfirm(null);
          toast(`${entity.Singular} ${label(r)} recycled.`);
          onDeleted?.();
        }}
      />
      <ConfirmDialog
        open={confirm?.type === 'blocked'}
        tone="primary"
        title="Cannot delete"
        message={`${entity.Singular} ${r ? label(r) : ''} is used by ${used} record(s). ${entity.endInstead ? 'End it with an Effective To date instead.' : 'Set it Inactive instead.'}`}
        confirmLabel={entity.endInstead ? 'End it today' : r?.active === false ? 'Close' : 'Set Inactive'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (entity.endInstead) {
            entity.endInstead(r);
            toast(`Sent for approval. ID: ${label(r)}`);
          } else if (r.active !== false) toggle(r);
          setConfirm(null);
        }}
      />
    </>
  );
  return { itemsFor, dialogs };
}

// The table of one section, with search, filters, Export to Excel and New
export function SetListTab({ entity, toolbarExtra }) {
  const rows = entity.use();
  const navigate = useNavigate();
  const toast = useToast();
  const { itemsFor, dialogs } = useSetActions(entity);
  const [q, setQ] = useState('');
  const filterDefs = entity.filters ?? [];
  const [picked, setPicked] = useState(() => Object.fromEntries(filterDefs.map((f) => [f.key, ALL])));
  const needle = q.trim().toLowerCase();
  const shown = rows.filter((r) => (!needle || entity.searchText(r).toLowerCase().includes(needle)) && filterDefs.every((f) => picked[f.key] === ALL || f.get(r) === picked[f.key]));

  const columns = [
    ...entity.columns,
    { key: 'status', header: 'Status', sortable: true, sortValue: (r) => statusOf(entity, r), render: (r) => <SetStatus entity={entity} record={r} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (r) => (
        <span onClick={(ev) => ev.stopPropagation()}>
          <Menu label={`Actions for ${entity.name(r)}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={itemsFor(r)} />
        </span>
      ),
    },
  ];

  const exportExcel = () => {
    downloadExcel(`${entity.file}.xls`, [...entity.exportCols, { header: 'Status', value: (r) => statusOf(entity, r) }], shown);
    toast(`Exported ${shown.length} ${shown.length === 1 ? entity.singular : entity.plural} to Excel`);
  };

  return (
    <Panel
      title={entity.title}
      count={shown.length}
      className="set-panel"
      actions={
        <Button block={false} className="btn--sm" onClick={() => navigate(newPathOf(entity))}>
          <Plus size={14} />
          New {entity.singular}
        </Button>
      }
    >
      {toolbarExtra}
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder={entity.searchPlaceholder}
        filters={filterDefs.map((f) => ({
          key: f.key,
          label: f.label,
          allLabel: 'All',
          value: picked[f.key],
          options: f.options ?? [...new Set(rows.map(f.get).filter(Boolean))].sort(),
          onChange: (v) => setPicked((p) => ({ ...p, [f.key]: v })),
        }))}
        onExport={exportExcel}
      />
      <DataTable
        compact
        pageSize={10}
        rows={shown}
        columns={columns}
        rowClass={(r) => (statusOf(entity, r) === 'Inactive' || statusOf(entity, r) === 'Expired' ? 'row-muted' : '')}
        onRowClick={(r) => navigate(recordPathOf(entity, r.id))}
        empty={
          rows.length ? (
            <EmptyState icon={SearchX} title={`No matching ${entity.plural}`} description="Try a different search, or clear the filters." />
          ) : (
            <EmptyState icon={entity.icon} title={`No ${entity.plural} yet`} description={`Create the first ${entity.singular}.`} />
          )
        }
      />
      {dialogs}
    </Panel>
  );
}

// Save, with the section's confirmations first (e.g. the SSI overlap and SSI-in-use prompts)
function useGuardedSave(entity, existing, onSaved) {
  const toast = useToast();
  const [guard, setGuard] = useState(null);
  const finish = (values, choices) => {
    setGuard(null);
    const clean = withClean(values);
    const out = entity.persist ? entity.persist({ values: clean, existing, choices }) : existing ? (entity.store.submitEdit(existing.id, clean), existing) : entity.store.submitCreate(clean);
    toast(out?.toast ?? `Sent for approval. ID: ${entity.name(out?.record ?? out)}`);
    onSaved(out?.record ?? out);
  };
  const step = (values, choices, from = 0) => {
    const guards = entity.guards?.({ values, existing }) ?? [];
    const next = guards.slice(from).find(Boolean);
    if (!next) return finish(values, choices);
    setGuard({ ...next, values, choices, index: guards.indexOf(next) });
  };
  const save = (values) => step(values, {});
  const Dialog = entity.GuardDialog;
  const dialog = guard && Dialog && (
    <Dialog
      guard={guard}
      existing={existing}
      onCancel={() => setGuard(null)}
      onConfirm={(choice) => step(guard.values, { ...guard.choices, [guard.kind]: choice ?? true }, guard.index + 1)}
    />
  );
  return { save, dialog };
}

// The section's form fields as blocks: [{ title, body }]
const formBlocks = (entity, props) => entity.form(props).filter(Boolean);

// Configuration › Settlement › <section› › New
export function SetNewPage({ entity }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { wide, toggle } = useWideLayout();
  const initial = useMemo(() => ({ attributes: [], ...entity.blank(params) }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const saveDraft = useFormDraft(form, setForm);
  const set = (patch) => setForm((f) => ({ ...f, ...(typeof patch === 'function' ? patch(f) : patch) }));
  const errors = entity.validate(form, null);
  const ready = Object.keys(errors).length === 0;
  const err = (k) => (tried ? errors[k] : undefined);
  const back = listPathOf(entity);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const { leave, dialog: unsaved } = useUnsavedChanges(dirty, { title: 'Unsaved changes will be lost. Continue?', description: `Your new ${entity.singular} hasn’t been saved.` });
  const { save, dialog } = useGuardedSave(entity, null, (rec) => navigate(recordPathOf(entity, rec.id), { replace: true }));

  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    save(form);
  };

  return (
    <div className="acc-page set-page">
      <PageHeader backTo={back} title={`New ${entity.singular}`} actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required · Submit sends it for approval
          </>
        }
        actions={
          <FormButtons
            ready={ready}
            onCancel={() => leave(back)}
            onDraft={() => {
              saveDraft();
              navigate(back);
            }}
          />
        }
      >
        {formBlocks(entity, { form, set, err, existing: null }).map((b) => (
          <FormSection key={b.title} row={b.row ?? 1} col={b.col} title={b.title} fold={false}>
            {b.body}
          </FormSection>
        ))}
        <FormSection row={99} title="Additional information" optional fold={false}>
          <div className="form-section__full">
            <AdditionalInfoEditor rows={form.attributes} onChange={(attributes) => set({ attributes })} />
          </div>
        </FormSection>
      </FormLayout>
      {dialog}
      {unsaved}
    </div>
  );
}

// Configuration › Settlement › <section› › <record>: the list on the left, the record on the right
export function SetViewPage({ entity }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const rows = entity.use();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const back = listPathOf(entity);
  const record = rows.find((r) => r.id === id);
  const { itemsFor, dialogs } = useSetActions(entity, { onDeleted: () => navigate(back) });
  const [form, setForm] = useState(null);
  const [tried, setTried] = useState(false);
  const editing = Boolean(form);
  const startEdit = () => {
    setForm({ attributes: [], ...entity.formOf(record), attributes: (record.attributes ?? []).map((a) => ({ ...a })) });
    setTried(false);
  };
  useEffect(() => {
    setForm(null);
    if (params.get('edit') === '1' && record && !record.pending) {
      startEdit();
      setParams({}, { replace: true });
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const { save, dialog } = useGuardedSave(entity, record, (rec) => {
    setForm(null);
    if (rec?.id && rec.id !== id) navigate(recordPathOf(entity, rec.id));
  });

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => !s || entity.searchText(r).toLowerCase().includes(s));
  }, [rows, q, entity]);

  if (!record) {
    return (
      <div className="acc-page country-page set-page">
        <PageHeader backTo={back} title={entity.Singular} />
        <Panel>
          <EmptyState icon={SearchX} title={`${entity.Singular} not found`} description={`It may have been recycled. Go back to ${entity.title} to pick another.`} />
        </Panel>
      </div>
    );
  }

  const actions = itemsFor(record, { includeView: false });
  const toggleItem = entity.noToggle ? null : actions[1];
  const deleteItem = actions[actions.length - 1];
  const set = (patch) => setForm((f) => ({ ...f, ...(typeof patch === 'function' ? patch(f) : patch) }));
  const errors = editing ? entity.validate(form, record) : {};
  const err = (k) => (tried ? errors[k] : undefined);
  const saveEdit = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    save(form);
  };
  const status = statusOf(entity, record);

  return (
    <div className="acc-page country-page set-page">
      <PageHeader
        backTo={back}
        title={
          <span className="page-header__title-combo">
            {entity.Singular}
            <IconButton label={`New ${entity.singular}`} variant="ghost" className="page-header__title-add" onClick={() => navigate(newPathOf(entity))}>
              <Plus size={16} />
            </IconButton>
          </span>
        }
        actions={
          editing ? (
            <div className="country-actions">
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setForm(null)}>
                Cancel
              </Button>
              <Button block={false} className="btn--sm" onClick={saveEdit}>
                Save
              </Button>
            </div>
          ) : (
            <div className="country-actions">
              {entity.viewActions?.(record)}
              <Button block={false} className="btn--sm" disabled={Boolean(record.pending)} title={record.pending ? 'A change is waiting for approval.' : undefined} onClick={startEdit}>
                <Pencil size={14} />
                Edit
              </Button>
              {toggleItem && (
                <Button block={false} variant="neutral" className="btn--sm" disabled={toggleItem.disabled} title={toggleItem.disabled ? toggleItem.disabledReason : undefined} onClick={toggleItem.onClick}>
                  {record.active === false ? <RotateCcw size={14} /> : <Power size={14} />}
                  {toggleItem.label}
                </Button>
              )}
            </div>
          )
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label={entity.title}>
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder={entity.searchPlaceholder} className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((r) => {
              const current = r.id === record.id;
              return (
                <li key={r.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(recordPathOf(entity, r.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{entity.name(r)}</span>
                    </span>
                    <span className="picker__subtitle">{entity.mini(r)}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={record.id}>
          {editing ? (
            <>
              {formBlocks(entity, { form, set, err, existing: record }).map((b) => (
                <DetailSection key={b.title} title={b.title}>
                  <div className="country-edit set-edit">{b.body}</div>
                </DetailSection>
              ))}
              <DetailSection title="Additional information">
                <div className="country-edit-extra set-edit-extra">
                  <AdditionalInfoEditor rows={form.attributes} onChange={(attributes) => set({ attributes })} />
                </div>
              </DetailSection>
            </>
          ) : (
            <>
              <RecordHero visual={<entity.icon size={26} strokeWidth={1.7} />} tag={entity.tag?.(record)} title={entity.heroTitle?.(record) ?? entity.name(record)} subtitle={entity.subtitle(record) || undefined} status={status} />
              <ApprovalBanner record={record} name={entity.name(record)} subject={entity.singular} store={entity.store} editTo={record.status === 'Rejected'} onEdit={startEdit} deactivateNote={`It stops being used for new ${entity.usedFor ?? 'transfers'}.`} />
              {entity.facts && <FactCards facts={entity.facts(record)} />}
              {entity.details(record).map((s) => (s.body ? <DetailSection key={s.title} title={s.title}>{s.body}</DetailSection> : <DetailSection key={s.title} title={s.title} fields={s.fields} />))}
              <DetailSection title="Additional information">
                <AttributeGrid items={(record.attributes ?? []).map((a) => ({ label: a.key, value: a.value }))} empty="No additional information." />
              </DetailSection>
              <RecordActivity items={toTimelineItems(record.activity, formatDateTime)} />
              <section className="country-danger">
                <div>
                  <b>Recycle this {entity.singular}</b>
                  <small>{(entity.usage?.(record) ?? 0) > 0 ? `In use by ${entity.usage(record)} record(s), so it can only be ${entity.endInstead ? 'ended' : 'set Inactive'}.` : 'This can’t be undone.'}</small>
                </div>
                <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" disabled={deleteItem.disabled} title={deleteItem.disabled ? deleteItem.disabledReason : undefined} onClick={deleteItem.onClick}>
                  <Trash2 size={14} />
                  Recycle {entity.singular}
                </Button>
              </section>
            </>
          )}
        </div>
      </div>
      {dialogs}
      {dialog}
    </div>
  );
}
