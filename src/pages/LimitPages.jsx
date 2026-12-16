import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Ban, CalendarClock, Check, CircleAlert, CornerDownRight, Eye, Gauge, Landmark, List, MoreVertical, Pencil, PieChart, Plus, Scale, SearchX, ShieldCheck, Trash2, Wallet } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SearchField from '../components/SearchField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import SelectField from '../components/SelectField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Callout from '../components/Callout.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { LimitIdLink, UsageBar } from '../components/LimitBits.jsx';
import { limitFieldGroups, memberRows, useLimitForm } from '../components/LimitFields.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { LIMIT_BASE, LIMIT_MONITORING, LIMIT_NEW, limitPath } from '../config/limits.js';
import {
  BANK_POLICY,
  CAPITAL_BASE,
  LIMIT_ENTITIES,
  LIMIT_STATUS_FILTER,
  amountText,
  blankLimit,
  ccyOf,
  daysUntil,
  displayValue,
  fmtM,
  fmtMoney,
  findLimitType,
  fmtPct,
  formOf,
  isTenor,
  limitStore,
  limitsSummary,
  lineOf,
  memberKindOf,
  membersOf,
  ownerText,
  panelFields,
  panelKeyOf,
  panelOf,
  readiness,
  refName,
  subtitleOf,
  typeName,
  useHierarchy,
  useLimitTypes,
  useLimits,
  usagePct,
  usageStatus,
  validateLimit,
  valuesOf,
} from '../data/limits.js';
import { downloadCsv } from '../utils/csv.js';
import { formatDateTime, formatDay } from '../utils/format.js';
import './CountryPages.css';
import './AccountingPages.css';
import './LimitPages.css';
import LimitTypesView from './LimitTypesPage.jsx';

/*
 * Configuration › Limits › Limit Definitions (SCR-02, with the view-only summary SCR-12): the table of limits, New,
 * and a limit's view page — Edit swaps the details for the same fields in place, approval sits on the page, and
 * Recycle is at the bottom.
 */

const PENDING_REASON = 'A change is waiting for approval';

/* ---------- list ---------- */

function useLimitRowActions() {
  const navigate = useNavigate();
  const [recycling, setRecycling] = useState(null);
  const itemsFor = (r) => [
    { label: 'View', icon: Eye, onClick: () => navigate(limitPath(r.id)) },
    { label: 'Edit', icon: Pencil, disabled: Boolean(r.pending), disabledReason: PENDING_REASON, onClick: () => navigate(`${limitPath(r.id)}?edit=1`) },
    { label: 'Recycle', icon: Trash2, danger: true, divider: true, disabled: Boolean(r.pending), disabledReason: PENDING_REASON, onClick: () => setRecycling(r) },
  ];
  return { itemsFor, recycling, setRecycling };
}

// Recycle: refused while deals still use the limit (LMT-023)
function RecycleDialog({ limit, onClose, onDone }) {
  const toast = useToast();
  if (!limit) return null;
  if (Number(limit.used) > 0) {
    return (
      <Modal
        open
        onClose={onClose}
        icon={Ban}
        tone="danger"
        title={`${limit.id} can’t be recycled`}
        description={`Limit has live deals and cannot be closed (LMT-023). ${fmtMoney(ccyOf(limit), limit.used)} is still in use.`}
        actions={
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
        }
      />
    );
  }
  return (
    <ConfirmDialog
      open
      title={`Recycle ${limit.id}?`}
      message={`“${limit.name}” will be removed. This can’t be undone.`}
      onCancel={onClose}
      onConfirm={() => {
        limitStore.remove(limit.id);
        toast(`${limit.id} recycled`);
        onClose();
        onDone?.();
      }}
    />
  );
}

function LimitsTable() {
  const rows = useLimits();
  const types = useLimitTypes();
  const navigate = useNavigate();
  const toast = useToast();
  const { itemsFor, recycling, setRecycling } = useLimitRowActions();
  const [q, setQ] = useState('');
  const [type, setType] = useState(ALL);
  const [entity, setEntity] = useState(ALL);
  const [status, setStatus] = useState(ALL);

  const needle = q.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (!needle || `${r.id} ${r.name} ${subtitleOf(r)}`.toLowerCase().includes(needle)) &&
      (type === ALL || r.typeCode === type) &&
      (entity === ALL || r.entity === entity) &&
      (status === ALL || r.status === status)
  );

  const columns = [
    { key: 'id', header: 'Limit ID', sortable: true, render: (r) => <LimitIdLink id={r.id} /> },
    { key: 'name', header: 'Limit Name', sortable: true, wrap: true, render: (r) => <b>{r.name}</b> },
    { key: 'type', header: 'Type', sortable: true, sortValue: (r) => typeName(r.typeCode), render: (r) => typeName(r.typeCode) },
    { key: 'entity', header: 'Entity', sortable: true },
    { key: 'amount', header: 'Limit', align: 'right', sortable: true, sortValue: (r) => lineOf(r) ?? 0, render: (r) => <span className="limit-num">{amountText(r)}</span> },
    { key: 'usage', header: 'Usage', sortable: true, sortValue: (r) => usagePct(r) ?? -1, render: (r) => <UsageBar limit={r} /> },
    { key: 'expiryDate', header: 'Expiry', sortable: true, render: (r) => formatDay(r.expiryDate) },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${r.id}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={itemsFor(r)} />
        </span>
      ),
    },
  ];

  const exportCsv = () => {
    downloadCsv(
      'limit-definitions.csv',
      [
        { header: 'Limit ID', value: (r) => r.id },
        { header: 'Limit Name', value: (r) => r.name },
        { header: 'Limit Type', value: (r) => r.typeCode },
        { header: 'Legal Entity', value: (r) => r.entity },
        { header: 'Limit', value: amountText },
        { header: 'Usage %', value: (r) => (usagePct(r) == null ? '' : usagePct(r).toFixed(2)) },
        { header: 'Expiry', value: (r) => r.expiryDate },
        { header: 'Status', value: (r) => r.status },
      ],
      shown
    );
    toast(`Exported ${shown.length} limit${shown.length === 1 ? '' : 's'}`);
  };

  return (
    <Panel title="Limits" count={shown.length}>
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search limit ID, name or object…"
        filters={[
          { key: 'type', label: 'Type', allLabel: 'All', value: type, options: types.map((t) => ({ value: t.code, label: t.name })), onChange: setType },
          { key: 'entity', label: 'Entity', allLabel: 'All', value: entity, options: LIMIT_ENTITIES.map((e) => e.id), onChange: setEntity },
          { key: 'status', label: 'Status', allLabel: 'All', value: status, options: LIMIT_STATUS_FILTER, onChange: setStatus },
        ]}
        onExport={exportCsv}
      />
      <DataTable
        compact
        pageSize={10}
        rows={shown}
        columns={columns}
        rowClass={(r) => (['Suspended', 'Expired', 'Closed'].includes(r.status) ? 'row-muted' : '')}
        onRowClick={(r) => navigate(limitPath(r.id))}
        empty={
          rows.length ? (
            <EmptyState icon={SearchX} title="No matching limits" description="Try a different search term, or clear the filters." />
          ) : (
            <EmptyState icon={Gauge} title="No limits yet" description="Set up the first limit." />
          )
        }
      />
      <RecycleDialog limit={recycling} onClose={() => setRecycling(null)} />
    </Panel>
  );
}

/* ---------- summary (SCR-12, view-only) ---------- */

function LimitsSummary() {
  const limits = useLimits();
  const { nodes } = useHierarchy();
  useLimitTypes();
  const [entity, setEntity] = useState('LE_001');
  const rows = limitsSummary(limits, entity);
  const checks = readiness(limits, nodes.filter((n) => n.hier.includes(entity)), entity);
  const open = checks.filter((c) => !c.ok).length;
  const total = (k) => rows.reduce((t, r) => t + r[k], 0);
  const n = (v) => (v ? <b>{v}</b> : <span className="muted">0</span>);

  return (
    <>
      <div className="limit-summary-bar">
        <SelectField label="Legal Entity" value={entity} options={LIMIT_ENTITIES.map((e) => ({ value: e.id, label: `${e.id} · ${e.name}` }))} onChange={(e) => setEntity(e.target.value)} />
      </div>
      <FactCards
        facts={[
          { label: 'Bank policy', value: `${BANK_POLICY.version.split(' ').pop()} · ${formatDay(BANK_POLICY.approvedOn)}`, icon: ShieldCheck, tone: 'purple' },
          { label: 'Capital base', value: fmtMoney(CAPITAL_BASE.ccy, CAPITAL_BASE.amount), icon: Landmark, tone: 'blue' },
          { label: 'Active limits', value: total('active'), icon: Gauge, tone: 'green' },
          { label: 'Due for review', value: total('review'), icon: CalendarClock, tone: 'amber' },
        ]}
      />
      <Panel title="Limits by Type and Status">
        <DataTable
          compact
          pageSize={20}
          rowKey="code"
          rows={rows}
          columns={[
            { key: 'name', header: 'Limit Type', render: (r) => <b>{r.name}</b> },
            { key: 'active', header: 'Active', align: 'right', render: (r) => n(r.active) },
            { key: 'pending', header: 'Pending', align: 'right', render: (r) => n(r.pending) },
            { key: 'suspended', header: 'Suspended', align: 'right', render: (r) => n(r.suspended) },
            { key: 'expired', header: 'Expired', align: 'right', render: (r) => n(r.expired) },
            { key: 'review', header: 'Due for review', align: 'right', render: (r) => n(r.review) },
          ]}
          empty={<EmptyState icon={Gauge} title="No limits for this entity" description="Limits set up for it appear here." />}
        />
      </Panel>
      <Panel title="Readiness" count={open ? `${open} open` : undefined}>
        <ul className="limit-checks">
          {checks.map((c) => (
            <li key={c.text} className={c.ok ? 'is-ok' : 'is-open'}>
              {c.ok ? <Check size={14} /> : <CircleAlert size={14} />}
              {c.text}
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}

export function LimitDefinitionsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'summary' ? 'summary' : 'list';
  return (
    <div className="acc-page limit-page">
      <PageHeader
        title="Limit Definitions"
        actions={
          <div className="country-actions">
            <SegmentedControl
              label="Limit Definitions view"
              size="sm"
              options={[
                { value: 'list', label: 'Limits', icon: List },
                { value: 'summary', label: 'Summary', icon: PieChart },
              ]}
              value={view}
              onChange={(v) => setParams(v === 'summary' ? { view: 'summary' } : {}, { replace: true })}
            />
            <Button block={false} className="btn--sm" onClick={() => navigate(LIMIT_NEW)}>
              <Plus size={14} />
              New limit
            </Button>
          </div>
        }
      />
      {view === 'summary' ? <LimitsSummary /> : <LimitsTable />}
    </div>
  );
}

/* ---------- New ---------- */

// Save lists every failure with its code (FR-LM-10)
function Failures({ errors }) {
  const list = Object.values(errors);
  if (!list.length) return null;
  return (
    <Callout tone="danger" title={`Fix ${list.length === 1 ? 'this' : `these ${list.length}`} before saving`}>
      <ul className="limit-failures">
        {list.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </Callout>
  );
}

export function LimitNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const limits = useLimits();
  useLimitTypes();
  const initial = useMemo(() => blankLimit(), []);
  const { form, set, setForm } = useLimitForm(initial);
  const [tried, setTried] = useState(false);
  const saveDraft = useFormDraft(form, setForm);
  const { missing, errors } = validateLimit(form, null, limits);
  const err = (k) => (tried ? errors[k] : undefined);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const { leave, dialog } = useUnsavedChanges(dirty, { title: 'Discard this limit?', description: 'Your new limit hasn’t been submitted.' });

  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) {
      toast('Fix the highlighted fields');
      return;
    }
    const created = limitStore.submitCreate(valuesOf(form));
    success(`${created.id} ${created.name} was submitted for approval. The Risk Officer must approve it before it takes effect.`, limitPath(created.id), { secondary: { label: 'Back to limits', to: LIMIT_BASE } });
  };

  const { wide, toggle } = useWideLayout();
  const groups = limitFieldGroups({ form, set, err, limits });
  // the two-column layout (the default for create pages), four fields a side, two rows each:
  //   left  Limit Name | Limit Type · Warning % | Allow temporary excess, max %
  //   right Effective Date | Next Review Date · Expiry Date | On Expiry
  // then the type's Limit Details and (for a group type) its members, full width underneath
  const COLS = [
    ['name', 'typeCode', 'warningPct', 'excess'],
    ['effectiveDate', 'reviewDate', 'expiryDate', 'onExpiry'],
  ];
  const PLACE = { details: 2, members: 3 };
  const pick = (fields, keys) => keys.map((k) => fields.find((f) => f.key === k)).filter(Boolean);
  const sections = groups.flatMap((g) =>
    g.key === 'general' && wide
      ? COLS.map((keys, c) => ({ ...g, key: `general-${c + 1}`, fields: pick(g.fields, keys), row: 1, col: c + 1 }))
      : [{ ...g, row: PLACE[g.key] ?? 1 }]
  );

  return (
    <div className="acc-page limit-page">
      <PageHeader backTo={LIMIT_BASE} title="New limit" actions={toggle} />
      {tried && <Failures errors={errors} />}
      <FormLayout
        wide={wide}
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
            onCancel={() => leave(LIMIT_BASE)}
            onDraft={() => {
              saveDraft();
              navigate(LIMIT_BASE);
            }}
          />
        }
      >
        {sections.map((g) => (
          <FormSection key={g.key} id={`limit-${g.key}`} title={g.title} fold={false} row={g.row} col={g.col}>
            {/* the form opens filled with a sample limit, so quick-fill leaves these alone */}
            <div data-no-autofill className="limit-contents">
              {g.fields}
            </div>
          </FormSection>
        ))}
      </FormLayout>
      {dialog}
    </div>
  );
}

/* ---------- View (list on the left, details on the right), with Edit in place ---------- */

function factsOf(r) {
  if (isTenor(r)) {
    return [
      { label: 'Max tenor', value: `${Number(r.maxTenor).toLocaleString('en-US')} days`, icon: CalendarClock, tone: 'purple' },
      { label: 'Expiry', value: formatDay(r.expiryDate), icon: CalendarClock, tone: 'blue' },
      { label: 'Effective', value: formatDay(r.effectiveDate), icon: CalendarClock, tone: 'green' },
      { label: 'Next review', value: formatDay(r.reviewDate), icon: CalendarClock, tone: 'amber' },
    ];
  }
  const line = lineOf(r);
  return [
    { label: 'Limit', value: `${ccyOf(r)} ${fmtM(line)}m`, icon: Wallet, tone: 'purple' },
    { label: 'Usage', value: `${fmtPct(usagePct(r))} · ${usageStatus(r)}`, icon: Gauge, tone: 'blue' },
    { label: 'Available', value: `${ccyOf(r)} ${fmtM(line - Number(r.used || 0))}m`, icon: Scale, tone: 'green' },
    { label: 'Next review', value: `${formatDay(r.reviewDate)}${daysUntil(r.reviewDate) <= 30 ? ' · due soon' : ''}`, icon: CalendarClock, tone: 'amber' },
  ];
}

const detailRows = (r, keys) => keys.map((k) => [k[1], k[2] ? k[2](r) : displayValue(k[0], r[k[0]], r)]);

// a group limit's members as a read-only tree: who, and how much of the limit each is allocated
function MembersView({ r, kind }) {
  const rows = memberRows(membersOf(r));
  return (
    <DetailSection title="Group Members">
      {rows.length ? (
        <ul className="limit-members__tree">
          {rows.map(({ m, depth }) => (
            <li key={m.id} style={{ '--depth': depth }}>
              <span className="limit-members__name">
                {depth > 0 && <CornerDownRight size={13} aria-hidden="true" />}
                <b>{refName(m.ref) || m.ref}</b>
              </span>
              {kind.allocation && <span className="limit-num">{m.amount ? fmtMoney(r.currency || 'NGN', m.amount) : 'Shares the group limit'}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="limit-members__empty">No members yet.</p>
      )}
    </DetailSection>
  );
}

function LimitDetails({ r }) {
  const panel = panelOf(r);
  return (
    <>
      <DetailSection
        title="General"
        fields={detailRows(r, [
          ['id', 'Limit ID', (x) => x.id],
          ['name', 'Limit Name'],
          ['typeCode', 'Limit Type'],
          ['entity', 'Legal Entity', (x) => LIMIT_ENTITIES.find((e) => e.id === x.entity)?.name ?? x.entity],
          ['owner', 'Limit Owner', (x) => ownerText(x.owner)],
        ])}
      />
      <DetailSection
        title="Controls"
        fields={detailRows(r, [
          ['warningPct', 'Warning %'],
          ['allowExcess', 'Allow temporary excess'],
          ...(r.allowExcess ? [['maxExcessPct', 'Max Excess %']] : []),
        ])}
      />
      <DetailSection
        title="Dates and Status"
        fields={detailRows(r, [
          ['effectiveDate', 'Effective Date'],
          ['expiryDate', 'Expiry Date'],
          ['reviewDate', 'Next Review Date'],
          ['onExpiry', 'On Expiry'],
          ['status', 'Status', (x) => x.status],
          ['version', 'Version', (x) => (x.version ? `${x.version}${x.approvedOn ? ` (approved ${formatDay(x.approvedOn)})` : ''}` : 'Not approved yet')],
        ])}
      />
      {panel && (
        <DetailSection
          title={`Limit Details: ${panel.label}`}
          actions={
            lineOf(r) ? (
              <Link to={`${LIMIT_MONITORING}?limit=${encodeURIComponent(r.id)}`} className="limit-link">
                Monitor usage
              </Link>
            ) : null
          }
          fields={panelFields(panel, r)
            .filter((x) => x.type !== 'members')
            .map((x) => [x.label, x.type === 'read' ? x.value(r) : displayValue(x.key, r[x.key], r)])}
        />
      )}
      {memberKindOf(panelKeyOf(findLimitType(r.typeCode))) && <MembersView r={r} kind={memberKindOf(panelKeyOf(findLimitType(r.typeCode)))} />}
    </>
  );
}

export function LimitViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const rows = useLimits();
  useLimitTypes();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [recycling, setRecycling] = useState(null);
  const record = rows.find((r) => r.id === id);
  const [editing, setEditing] = useState(false);
  const { form, set, setForm } = useLimitForm(null);
  const [tried, setTried] = useState(false);

  const startEdit = () => {
    setForm(formOf(record));
    setTried(false);
    setEditing(true);
  };
  useEffect(() => {
    setEditing(false);
    if (params.get('edit') === '1') {
      if (record && !record.pending) startEdit();
      setParams({}, { replace: true });
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => !s || `${r.id} ${r.name}`.toLowerCase().includes(s));
  }, [rows, q]);

  if (!record) {
    return (
      <div className="acc-page country-page limit-page">
        <PageHeader backTo={LIMIT_BASE} title="Limit Definitions" />
        <Panel>
          <EmptyState icon={SearchX} title="Limit not found" description="It may have been recycled. Go back to Limit Definitions to pick another." />
        </Panel>
      </div>
    );
  }

  const { errors } = editing && form ? validateLimit(form, record, rows) : { errors: {} };
  const err = (k) => (tried ? errors[k] : undefined);
  const save = () => {
    setTried(true);
    if (Object.keys(errors).length) {
      toast('Fix the highlighted fields');
      return;
    }
    const values = valuesOf(form);
    if (!limitStore.diff(record, values).length) {
      toast('No changes to submit');
      return;
    }
    limitStore.submitEdit(record.id, values);
    setEditing(false);
    toast(record.status === 'Rejected' ? `${record.id} resubmitted for approval` : `Changes to ${record.id} submitted for approval; version ${record.version || 1} stays in force until approved`);
  };
  const Icon = panelOf(record)?.icon ?? Gauge;

  return (
    <div className="acc-page country-page limit-page">
      <PageHeader
        backTo={LIMIT_BASE}
        title={
          <span className="page-header__title-combo">
            Limit Definitions
            {!editing && (
              <IconButton label="New limit" variant="ghost" className="page-header__title-add" onClick={() => navigate(LIMIT_NEW)}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={
          editing ? (
            <div className="country-actions">
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setEditing(false)}>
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
        <aside className="country-mini" aria-label="Limits">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search limit ID or name…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((r) => {
              const current = r.id === record.id;
              return (
                <li key={r.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(limitPath(r.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{r.name}</span>
                    </span>
                    <span className="picker__subtitle">
                      {r.id} · {typeName(r.typeCode)}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={record.id}>
          {!editing && <ApprovalBanner record={record} name={record.id} subject="limit" store={limitStore} editTo={record.status === 'Rejected'} onEdit={startEdit} />}
          <RecordHero visual={<Icon size={26} strokeWidth={1.7} />} tag={record.id} title={record.name} subtitle={subtitleOf(record)} status={record.status} />
          {editing && form ? (
            <>
              {tried && <Failures errors={errors} />}
              {limitFieldGroups({ form, set, err, editing: true, limits: rows }).map((g) => (
                <DetailSection key={g.key} title={g.title}>
                  <div className="country-edit limit-edit">{g.fields}</div>
                </DetailSection>
              ))}
            </>
          ) : (
            <>
              <FactCards facts={factsOf(record)} />
              <LimitDetails r={record} />
            </>
          )}
          <RecordActivity items={toTimelineItems(record.activity, formatDateTime)} />
          {!editing && (
            <section className="country-danger">
              <div>
                <b>Recycle this limit</b>
                <small>This can’t be undone.</small>
              </div>
              <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" disabled={Boolean(record.pending)} title={record.pending ? PENDING_REASON : undefined} onClick={() => setRecycling(record)}>
                <Trash2 size={14} />
                Recycle
              </Button>
            </section>
          )}
        </div>
      </div>
      <RecycleDialog limit={recycling} onClose={() => setRecycling(null)} onDone={() => navigate(LIMIT_BASE)} />
    </div>
  );
}

/* Limit Types (7 Dec 2026; its own page since 8 Dec 2026, as it was in Domain Data: table + New / Edit pop-up) */
export function LimitTypesPage() {
  return <LimitTypesView />;
}
