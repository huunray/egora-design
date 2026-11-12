import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CalendarClock, Eye, Gauge, MoreVertical, Pencil, Plus, SearchX, Trash2, User, Wallet } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import Menu from '../components/Menu.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SearchField from '../components/SearchField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { LIMIT_MODULES, LIMIT_STATUS_FILTER, fmtAmount, optionsOf } from '../data/limits.js';
import { LIMIT_SECTIONS } from '../config/marketRisk.js';
import { downloadCsv } from '../utils/csv.js';
import { formatDateTime } from '../utils/format.js';
import './CountryPages.css';
import './AccountingPages.css';
import './LimitPages.css';

/*
 * Configuration › Limits: one page with a tab per sub-module, and the same three screens for every sub-module —
 * the table, New, and the record's view (Edit swaps the details for the form in place; Delete sits at the bottom).
 * Everything a sub-module needs is described once in data/limits.js.
 */

const PENDING_REASON = 'A change is waiting for approval';

/* ---------- small pieces ---------- */

// "62%" — amber from the warning level, red at or over the limit
function UsedPct({ mod, r }) {
  const p = mod.pct(r);
  const tone = p >= 100 ? ' is-over' : p >= Number(r.warningLevel || 101) ? ' is-warn' : '';
  return <span className={`limit-used${tone}`}>{p}%</span>;
}

// a sub-module's own value in a table cell
const cellOf = (mod, col, r) => {
  const f = mod.field(col.key);
  const text = f.money ? fmtAmount(r.currency, r[col.key]) : mod.textOf(f, r[col.key]);
  return col.bold ? <b>{text}</b> : text || '—';
};

// The form fields of a sub-module (New page and the view's in-place Edit)
function LimitFields({ mod, form, set, err }) {
  return mod.fields.map((f) => {
    const common = { label: f.label, required: f.required, error: err(f.key) };
    if (f.type === 'select') return <SelectField key={f.key} {...common} value={form[f.key]} options={optionsOf(f)} onChange={(e) => set({ [f.key]: e.target.value })} />;
    if (f.type === 'textarea')
      return (
        <div key={f.key} className="form-section__full">
          <TextAreaField label={f.label} required={f.required} error={err(f.key)} rows={3} maxLength={f.maxLength} value={form[f.key]} onChange={(e) => set({ [f.key]: e.target.value })} />
        </div>
      );
    if (f.type === 'number')
      return <TextField key={f.key} {...common} inputMode="numeric" value={form[f.key]} placeholder={f.placeholder} onChange={(e) => set({ [f.key]: e.target.value.replace(/\D/g, '') })} />;
    if (f.type === 'date') return <TextField key={f.key} {...common} type="date" value={form[f.key]} onChange={(e) => set({ [f.key]: e.target.value })} />;
    return <TextField key={f.key} {...common} maxLength={f.maxLength} value={form[f.key]} placeholder={f.placeholder} onChange={(e) => set({ [f.key]: e.target.value })} />;
  });
}

// Row and page actions: View, Edit (on the view, in edit mode), Delete (direct, no approval)
function useLimitActions(mod, { onDeleted } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [deleting, setDeleting] = useState(null);
  const itemsFor = (r) => [
    { label: 'View', icon: Eye, onClick: () => navigate(mod.recordPath(r.id)) },
    { label: 'Edit', icon: Pencil, disabled: Boolean(r.pending), disabledReason: PENDING_REASON, onClick: () => navigate(`${mod.recordPath(r.id)}?edit=1`) },
    { label: 'Delete', icon: Trash2, danger: true, divider: true, onClick: () => setDeleting(r) },
  ];
  const dialogs = (
    <ConfirmDialog
      open={Boolean(deleting)}
      title={`Delete ${mod.singular}?`}
      message={deleting && `“${mod.nameOf(deleting)}” will be removed. This can’t be undone.`}
      confirmLabel="Delete"
      onCancel={() => setDeleting(null)}
      onConfirm={() => {
        const name = mod.nameOf(deleting);
        mod.store.remove(deleting.id);
        setDeleting(null);
        toast(`“${name}” deleted`);
        onDeleted?.();
      }}
    />
  );
  return { itemsFor, askDelete: setDeleting, dialogs };
}

/* ---------- the table of one sub-module ---------- */

function LimitListTab({ mod }) {
  const rows = mod.use();
  const navigate = useNavigate();
  const toast = useToast();
  const { itemsFor, dialogs } = useLimitActions(mod);
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const filterField = mod.field(mod.filter.key);

  const needle = q.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (!needle || mod.searchText(r).toLowerCase().includes(needle)) &&
      (subject === ALL || mod.textOf(filterField, r[mod.filter.key]) === subject) &&
      (status === ALL || r.status === status)
  );

  const columns = [
    {
      key: 'id',
      header: mod.idLabel,
      sortable: true,
      render: (r) => (
        <Link to={mod.recordPath(r.id)} className="limit-id" onClick={(e) => e.stopPropagation()}>
          {r.id}
        </Link>
      ),
    },
    ...mod.columns.map((c) => ({
      key: c.key,
      header: c.header,
      align: c.align,
      wrap: c.wrap,
      sortable: c.sortable,
      sortValue: (r) => (mod.field(c.key).type === 'number' ? Number(r[c.key]) : mod.field(c.key).type === 'date' ? r[c.key] : mod.textOf(mod.field(c.key), r[c.key])),
      render: (r) => cellOf(mod, c, r),
    })),
    ...(mod.monetary
      ? [
          { key: 'amount', header: 'Limit', align: 'right', sortable: true, sortValue: (r) => Number(r.amount), render: (r) => <span className="limit-amount">{fmtAmount(r.currency, r.amount)}</span> },
          { key: 'utilised', header: 'Utilised', align: 'right', sortable: true, sortValue: (r) => mod.pct(r), render: (r) => <UsedPct mod={mod} r={r} /> },
        ]
      : []),
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${mod.nameOf(r)}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={itemsFor(r)} />
        </span>
      ),
    },
  ];

  const exportCsv = () => {
    downloadCsv(`${mod.slug}-limits.csv`, [{ header: 'ID', value: (r) => r.id }, { header: 'Name', value: mod.nameOf }, { header: 'Status', value: (r) => r.status }], shown);
    toast(`Exported ${shown.length} ${shown.length === 1 ? mod.singular : mod.plural}`);
  };

  return (
    <Panel
      title={mod.label}
      count={shown.length}
      actions={
        <Button block={false} className="btn--sm" onClick={() => navigate(mod.newPath)}>
          <Plus size={14} />
          {mod.newLabel}
        </Button>
      }
    >
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder={mod.searchPlaceholder}
        filters={[
          { key: 'subject', label: mod.filter.label, allLabel: 'All', value: subject, options: optionsOf(filterField).map((o) => o.label), onChange: setSubject },
          { key: 'status', label: 'Status', allLabel: 'All', value: status, options: LIMIT_STATUS_FILTER, onChange: setStatus },
        ]}
        onExport={exportCsv}
      />
      <DataTable
        compact
        pageSize={10}
        rows={shown}
        columns={columns}
        rowClass={(r) => (r.status === 'Suspended' ? 'row-muted' : '')}
        onRowClick={(r) => navigate(mod.recordPath(r.id))}
        empty={
          rows.length ? (
            <EmptyState icon={SearchX} title={`No matching ${mod.plural}`} description="Try a different search term, or clear the filters." />
          ) : (
            <EmptyState icon={mod.icon} title={`No ${mod.plural} yet`} description={`Set up the first ${mod.singular}.`} />
          )
        }
      />
      {dialogs}
    </Panel>
  );
}

/* ---------- Configuration › Limits (the sub-module picked in the sidebar, by ?tab=) ---------- */

export function LimitPage() {
  const [params] = useSearchParams();
  const tab = LIMIT_SECTIONS.find((s) => s.slug === params.get('tab'))?.slug ?? LIMIT_SECTIONS[0].slug;
  const mod = LIMIT_MODULES.find((m) => m.slug === tab);
  return (
    <div className="acc-page limit-page">
      <PageHeader title="Limits" />
      <LimitListTab key={tab} mod={mod} />
    </div>
  );
}

/* ---------- New ---------- */

export function LimitNewPage({ mod }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const initial = useMemo(() => mod.blank(), [mod]);
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const saveDraft = useFormDraft(form, setForm);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const { missing, errors } = mod.validate(form, null);
  const err = (k) => (tried ? errors[k] : undefined);
  const back = mod.listPath;
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const { leave, dialog } = useUnsavedChanges(dirty, { title: 'Discard this record?', description: `Your new ${mod.singular} hasn’t been submitted.` });

  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) {
      toast('Complete the highlighted fields');
      return;
    }
    const created = mod.store.submitCreate(mod.toValues(form), { utilised: 0 });
    success(`${mod.nameOf(created)} was submitted for approval. A second user must approve it before it takes effect.`, mod.recordPath(created.id), { secondary: { label: 'Back to list', to: back } });
  };

  return (
    <div className="acc-page limit-page">
      <PageHeader backTo={back} title={mod.newLabel} />
      <FormLayout
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <FormButtons
            ready={missing.length === 0}
            submitLabel="Submit for approval"
            onCancel={() => leave(back)}
            onDraft={() => {
              saveDraft();
              navigate(back);
            }}
          />
        }
      >
        <FormSection row={1} title={mod.label} fold={false}>
          <LimitFields mod={mod} form={form} set={set} err={err} />
        </FormSection>
      </FormLayout>
      {dialog}
    </div>
  );
}

/* ---------- View (master / detail), with Edit in place ---------- */

// the four fact cards under the hero
function factsOf(mod, r) {
  if (!mod.monetary) {
    return mod.fields.slice(0, 4).map((f, i) => ({ label: f.label, value: mod.textOf(f, r[f.key]) || '—', icon: [Gauge, CalendarClock, User, CalendarClock][i], tone: ['purple', 'blue', 'green', 'amber'][i] }));
  }
  return [
    { label: mod.subjectField.label, value: mod.nameOf(r), icon: mod.icon, tone: 'purple' },
    { label: 'Limit', value: fmtAmount(r.currency, r.amount), icon: Wallet, tone: 'blue' },
    { label: 'Utilised', value: `${mod.pct(r)}%`, icon: Gauge, tone: 'green' },
    { label: 'Warning at', value: `${r.warningLevel}%`, icon: AlertTriangle, tone: 'amber' },
  ];
}

function detailsOf(mod, r) {
  const out = [[mod.idLabel, r.id]];
  mod.fields.forEach((f) => {
    const v = f.money ? fmtAmount(r.currency, r[f.key]) : mod.textOf(f, r[f.key]);
    out.push([f.label, v || '—', f.full ? { wide: true } : undefined]);
  });
  if (mod.monetary) out.push(['Utilised', `${fmtAmount(r.currency, r.utilised)} (${mod.pct(r)}%)`]);
  return out;
}

export function LimitViewPage({ mod }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const rows = mod.use();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const back = mod.listPath;
  const record = rows.find((r) => r.id === id);
  const { askDelete, dialogs } = useLimitActions(mod, { onDeleted: () => navigate(back) });
  const [form, setForm] = useState(null);
  const [tried, setTried] = useState(false);
  const editing = Boolean(form);

  const startEdit = () => {
    setForm(mod.formOf(record));
    setTried(false);
  };
  useEffect(() => {
    setForm(null);
    if (params.get('edit') === '1') {
      if (record && !record.pending) startEdit();
      setParams({}, { replace: true });
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => !s || mod.searchText(r).toLowerCase().includes(s));
  }, [rows, q, mod]);

  if (!record) {
    return (
      <div className="acc-page country-page limit-page">
        <PageHeader backTo={back} title={mod.label} />
        <Panel>
          <EmptyState icon={SearchX} title={`${mod.label} limit not found`} description={`It may have been deleted. Go back to ${mod.label} to pick another.`} />
        </Panel>
      </div>
    );
  }

  const name = mod.nameOf(record);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const { errors } = editing ? mod.validate(form, record) : { errors: {} };
  const err = (k) => (tried ? errors[k] : undefined);
  const save = () => {
    setTried(true);
    if (Object.keys(errors).length) {
      toast('Complete the highlighted fields');
      return;
    }
    const values = mod.toValues(form);
    if (!mod.store.diff(record, values).length) {
      toast('No changes to submit');
      return;
    }
    mod.store.submitEdit(record.id, values);
    setForm(null);
    toast(`Changes to “${mod.nameOf({ ...record, ...values })}” submitted for approval`);
  };

  return (
    <div className="acc-page country-page limit-page">
      <PageHeader
        backTo={back}
        title={
          <span className="page-header__title-combo">
            {mod.label}
            {!editing && (
              <IconButton label={mod.newLabel} variant="ghost" className="page-header__title-add" onClick={() => navigate(mod.newPath)}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={
          editing ? (
            <div className="country-actions">
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setForm(null)}>
                Cancel
              </Button>
              <Button block={false} className="btn--sm" onClick={save}>
                Save
              </Button>
            </div>
          ) : (
            <div className="country-actions">
              <Button block={false} className="btn--sm" disabled={Boolean(record.pending)} title={record.pending ? PENDING_REASON : undefined} onClick={startEdit}>
                <Pencil size={14} />
                Edit
              </Button>
            </div>
          )
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label={mod.plural}>
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder={mod.searchPlaceholder} className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((r) => {
              const current = r.id === record.id;
              return (
                <li key={r.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(mod.recordPath(r.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{mod.nameOf(r)}</span>
                    </span>
                    <span className="picker__subtitle">{r.id}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={record.id}>
          {!editing && <ApprovalBanner record={record} name={name} subject={mod.singular} store={mod.store} editTo={record.status === 'Rejected'} onEdit={startEdit} />}
          <RecordHero visual={<mod.icon size={26} strokeWidth={1.7} />} tag={record.id} title={name} subtitle={mod.subtitle(record)} status={record.status} />
          {editing ? (
            <DetailSection title={`${mod.label} Details`}>
              <div className="country-edit limit-edit">
                <LimitFields mod={mod} form={form} set={set} err={err} />
              </div>
            </DetailSection>
          ) : (
            <>
              <FactCards facts={factsOf(mod, record)} />
              <DetailSection title={`${mod.label} Details`} fields={detailsOf(mod, record)} />
              <section className="country-danger">
                <div>
                  <b>Delete this {mod.singular}</b>
                  <small>This can’t be undone.</small>
                </div>
                <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => askDelete(record)}>
                  <Trash2 size={14} />
                  Delete {mod.singular}
                </Button>
              </section>
            </>
          )}
          <RecordActivity items={toTimelineItems(record.activity, formatDateTime)} />
        </div>
      </div>
      {dialogs}
    </div>
  );
}
