import { useMemo, useState } from 'react';
import { Link, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarDays, Columns3, Eye, FileText, History, Layers, ListChecks, Lock, MoreVertical, Package, Pencil, Plus, Power, SearchX, Trash2, Waves, Workflow } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import AccordionCard from '../components/AccordionCard.jsx';
import KvTable, { KvChips, KvCode } from '../components/KvTable.jsx';
import { PlainTable } from '../components/RecordTabs.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FactCards from '../components/FactCard.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import InfoTip from '../components/InfoTip.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import Menu from '../components/Menu.jsx';
import MultiSelectField from '../components/MultiSelectField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import SearchField from '../components/SearchField.jsx';
import SelectField from '../components/SelectField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import TextField from '../components/TextField.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useToast } from '../components/Toast.jsx';
import { PRODUCT_FAMILIES } from '../data/products/catalog.js';
import { recordPath } from '../data/products/index.js';
import {
  ACCRUAL_DATES,
  BDCS,
  CASH_FLOW_BASE,
  CF_TYPES,
  FIXED_COLUMNS,
  FLOWS,
  INSTALMENTS,
  LAYOUTS,
  REPAYMENTS,
  VIEWS,
  cfType,
  cftPath,
  cftStore,
  defaultsFor,
  findTemplate,
  flowsOf,
  has,
  layoutName,
  previewOf,
  requiredFlow,
  sampleTemplate,
  useTemplates,
  validateTemplate,
} from '../data/cashflowTemplates.js';
import { formatDateTime } from '../utils/format.js';
import './CountryPages.css';
import './Products.css';
import './CashFlow.css';

/*
 * Configuration › Cash Flow (10 Dec 2026): the cash flow templates deals use. Table → New page (two columns, opens
 * prefilled) → view (list left, template right, Edit in place, Recycle at the bottom). A template picks its Cash Flow
 * Product (subtype) first; the flow types, settings and columns that follow depend on it. Fields the product, debt issue or deal already
 * hold are not asked again. Data: data/cashflowTemplates.js.
 */

/* ---------- products, from the four product stores ---------- */
function useProducts() {
  const lists = PRODUCT_FAMILIES.map((p) => p.def.store.use());
  return useMemo(() => PRODUCT_FAMILIES.flatMap((p, i) => lists[i].map((r) => ({ id: r.id, family: p.key, def: p.def, code: r.v.code, name: r.v.name || r.v.code, status: r.status }))), lists); // eslint-disable-line react-hooks/exhaustive-deps
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- info texts ---------- */
const INFO = {
  code: 'The template’s permanent code, such as CFT_MM_TERM_01. Each deal shows it on its Cashflows tab, so it is clear which template built the schedule. It cannot be changed once the template exists.',
  type: 'The product subtype the template is for, such as FX Swap, Money Market Term, Repo or Bond (the subtypes in Domain Data › Product Category). It decides the layout of the deal’s Cashflows tab, which products can be attached, and which flow types, settings and columns follow.',
  products: 'The sub products (the actual products of the chosen Product) whose deals use this template. Each sub product uses one template, so one already on another template must be taken off it first. Deals of a sub product with no template have no schedule.',
  flows: 'The flow types a deal’s schedule carries, such as Settlement, Coupon or Maturity; they follow from the product. Flow types with a lock are always there, because the schedule cannot tie out to the deal without them. Switching Tax or Fee off hides those rows from the schedule, but the Charges engine still works out the amounts.',
  repayment: 'How the principal comes back. Bullet: in one amount at maturity, with interest as the product’s payment options allow. Amortising: in equal instalments, each with the interest on the principal still outstanding, so interest falls as the loan runs down.',
  instalments: 'How often an amortising deal pays an instalment. A 12-month loan pays 12 monthly, 4 quarterly or 2 half-yearly instalments; each row carries its share of principal and the interest for its period.',
  bdc: 'Where a payment date that falls on a holiday or weekend moves to. Following: the next business day. Modified following: the next business day unless that is in the next month, then the one before. Preceding: the business day before. The product’s calendar decides which days are holidays.',
  accrualDates: 'Whether interest periods follow the moved payment dates. Unadjusted: interest is worked to the scheduled date, so a moved payment pays the same amount. Adjusted: the period stretches or shrinks with the moved date, so the interest changes by those days.',
  netRow: 'Whether a swap’s schedule ends with the net amount per currency across its near and far legs. On a swap the base currency nets to zero and the counter currency shows the swap points earned or paid.',
  columns: 'The columns the deal’s Cashflows tab shows. Columns with a lock are always shown. A hidden column is still on the cash flow record, so accruals, accounting and settlement read it as before.',
  view: 'The rows the deal’s Cashflows tab shows when it opens: all rows, only interest rows, only principal rows, or the next 12 months. The user can still change it on the deal.',
};

/* ---------- small pieces ---------- */
// a section's fields, four to a row like the Product forms (two on the narrow layout)
const Grid = ({ wide, children }) => <div className={`form-section__full cft-grid${wide ? '' : ' cft-grid--two'}`}>{children}</div>;
const Titled = ({ title, info }) => (
  <>
    {title}
    {info && <InfoTip text={info} label={title} />}
  </>
);
// toggle chips on the form; without onChange the same chips read-only (the view page)
function Chips({ options, value, locked, onChange, disabled }) {
  return (
    <div className={`cft-chips${onChange ? '' : ' is-read'}`}>
      {options.map(([key, label]) => {
        const lock = locked(key);
        const on = lock || value.includes(key);
        const cls = `cft-chip${on ? ' is-on' : ' is-off'}${lock ? ' is-locked' : ''}`;
        if (!onChange)
          return (
            <span key={key} className={cls} title={lock ? `${label}: always on` : on ? `${label}: included` : `${label}: left out`}>
              {lock && <Lock size={10} />}
              {label}
            </span>
          );
        return (
          <button type="button" key={key} disabled={disabled || lock} className={cls} aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== key) : [...value, key])}>
            {lock && <Lock size={10} />}
            {label}
          </button>
        );
      })}
    </div>
  );
}
// the key under read-only chips
const ChipKey = () => (
  <span className="cft-key">
    <span>
      <Lock size={10} /> Always on
    </span>
    <span>
      <i className="is-on" /> Included
    </span>
    <span>
      <i /> Left out
    </span>
  </span>
);
// a flow or column on the view: always there (lock), switched on, or left out
const OnOff = ({ state, on = 'Included', off = 'Left out' }) =>
  state === 'always' ? (
    <span className="cft-on is-always">
      <Lock size={11} /> Always
    </span>
  ) : (
    <span className={`cft-on${state === 'on' ? ' is-on' : ''}`}>{state === 'on' ? on : off}</span>
  );
// "Opens showing" as the deal tab's own row filters: pickable on the form, read-only on the view
function OpensShowing({ value, onChange }) {
  return (
    <div className="cft-opens">
      <span className="cft-opens__label">
        Opens showing
        <InfoTip text={INFO.view} label="Opens showing" />
      </span>
      {onChange ? (
        <SegmentedControl size="sm" label="Opens showing" value={value} options={VIEWS.map((x) => ({ value: x, label: x }))} onChange={onChange} />
      ) : (
        <span className="cft-tabs" role="list" aria-label="Opens showing">
          {VIEWS.map((x) => (
            <span key={x} role="listitem" className={x === value ? 'is-active' : undefined} aria-current={x === value ? 'true' : undefined}>
              {x}
            </span>
          ))}
        </span>
      )}
    </div>
  );
}

export function PreviewTable({ t, control }) {
  const p = previewOf(t);
  if (!p) return null;
  return (
    <div className="cft-preview">
      <div className="cft-preview__bar">
        <p className="cft-preview__deal">
          <Workflow size={13} /> Sample deal · {p.deal}
        </p>
        {control}
      </div>
      <div className="cft-preview__scroll">
        <table className="cft-table">
          <thead>
            <tr>
              {p.columns.map((c) => (
                <th key={c} className={p.money(c) ? 'is-num' : undefined}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {p.rows.map((r) => (
              <tr key={r.key} className={r.more ? 'is-more' : undefined}>
                {r.cells.map((v, i) => (
                  <td key={p.columns[i]} className={p.money(p.columns[i]) ? 'is-num' : undefined}>
                    {p.columns[i] === 'Status' && v ? <span className={`cft-status cft-status--${v.toLowerCase()}`}>{v}</span> : v}
                  </td>
                ))}
              </tr>
            ))}
            {p.net.map((r) => (
              <tr key={r.key} className="is-net">
                {r.cells.map((v, i) => (
                  <td key={p.columns[i]} className={p.money(p.columns[i]) ? 'is-num' : undefined}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {p.totals && (
            <tfoot>
              <tr>
                {p.totals.cells.map((v, i) => (
                  <td key={p.columns[i]} className={p.money(p.columns[i]) ? 'is-num' : undefined}>
                    {v}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

/* ---------- the form (New page and Edit in place) ---------- */
function TemplateForm({ v, set, errors, products, isNew, wide }) {
  const type = cfType(v.type);
  const choices = products.filter((p) => type && p.family === type.family);
  const flows = flowsOf(v.type, v.repayment);
  const columns = type ? LAYOUTS[type.layout].columns : [];
  const pick = (k) => (e) => set({ ...v, [k]: e.target.value });
  const changeType = (e) => set({ ...v, type: e.target.value, products: [], ...defaultsFor(e.target.value) });
  const changeRepayment = (e) => {
    const repayment = e.target.value;
    set({ ...v, repayment, instalments: repayment === 'Amortising' ? v.instalments || 'Quarterly' : '', flows: flowsOf(v.type, repayment) });
  };
  const settings = [
    has.repayment(v.type) && <SelectField key="repayment" label="Principal Repayment" value={v.repayment} options={REPAYMENTS} onChange={changeRepayment} info={INFO.repayment} />,
    v.repayment === 'Amortising' && <SelectField key="instalments" label="Instalments" required value={v.instalments} error={errors.instalments} options={INSTALMENTS} onChange={pick('instalments')} info={INFO.instalments} />,
    has.bdc(v.type) && <SelectField key="bdc" label="Business Day Convention" value={v.bdc} options={BDCS} onChange={pick('bdc')} info={INFO.bdc} />,
    has.accrualDates(v.type) && <SelectField key="accrual" label="Accrual Dates" value={v.accrualDates} options={ACCRUAL_DATES} onChange={pick('accrualDates')} info={INFO.accrualDates} />,
    has.netRow(v.type) && <SelectField key="net" label="Net by Currency Row" value={v.netRow} options={['Show', 'Hide']} onChange={pick('netRow')} info={INFO.netRow} />,
  ].filter(Boolean);
  return (
    <>
      <FormSection title="Basic Information" stacked fold={false}>
        <Grid wide={wide}>
          {/* product first (left), then the template's own code and name (right); layout and description below */}
          <SelectField label="Product" required value={v.type} error={errors.type} options={CF_TYPES.map((t) => ({ value: t.key, label: t.label }))} onChange={changeType} info={INFO.type} />
          <div>
            <MultiSelectField
              label="Sub Products"
              required
              value={v.products}
              error={errors.products}
              options={choices.map((p) => ({ value: p.id, label: `${p.name} · ${p.code}` }))}
              placeholder={type ? 'Select sub products' : 'Choose a product first'}
              disabled={!type}
              onChange={(products) => set({ ...v, products })}
              info={INFO.products}
            />
          </div>
          <TextField label="Template Code" required value={v.code} disabled={!isNew} error={errors.code} onChange={(e) => set({ ...v, code: e.target.value.toUpperCase() })} info={INFO.code} />
          <TextField label="Template Name" required value={v.name} error={errors.name} onChange={pick('name')} />
          <TextField label="Layout" value={layoutName(v.type)} disabled />
          <div className="cft-span3">
            <TextField label="Description" value={v.description} onChange={pick('description')} />
          </div>
        </Grid>
      </FormSection>
      {type && (
        <>
          <FormSection title="Schedule, Flow Type and Columns" stacked fold={false}>
            <div className={`form-section__full cft-row cft-row--${settings.length + 2}${wide ? '' : ' cft-row--narrow'}`} style={{ '--n': settings.length + 2 }}>
              {settings}
              <MultiSelectField
                label="Flow Type"
                info={INFO.flows}
                chips={false}
                summary={`${flows.filter((x) => requiredFlow(v.type, x, v.repayment) || v.flows.includes(x)).length} of ${flows.length} flows`}
                searchPlaceholder="Search flows…"
                options={flows.map((x) => ({ value: x, label: FLOWS[x], locked: requiredFlow(v.type, x, v.repayment) }))}
                value={v.flows}
                onChange={(next) => set({ ...v, flows: next })}
              />
              <MultiSelectField
                label="Columns Shown"
                info={INFO.columns}
                chips={false}
                summary={`${columns.filter((c) => FIXED_COLUMNS.includes(c) || v.columns.includes(c)).length} of ${columns.length} columns`}
                searchPlaceholder="Search columns…"
                options={columns.map((c) => ({ value: c, label: c, locked: FIXED_COLUMNS.includes(c) }))}
                value={v.columns}
                onChange={(next) => set({ ...v, columns: next })}
              />
            </div>
          </FormSection>
          <FormSection title="Preview" stacked fold={false}>
            <div className="form-section__full">
              <PreviewTable t={v} control={has.view(v.type) && <OpensShowing value={v.view} onChange={(view) => set({ ...v, view })} />} />
            </div>
          </FormSection>
        </>
      )}
    </>
  );
}

const editable = (t) => ({ code: t.code, name: t.name, type: t.type, description: t.description, products: [...t.products], flows: [...t.flows], repayment: t.repayment, instalments: t.instalments, bdc: t.bdc, accrualDates: t.accrualDates, netRow: t.netRow, view: t.view, columns: [...t.columns] });

/* ---------- list ---------- */
function TemplatesPage() {
  const navigate = useNavigate();
  const templates = useTemplates();
  const products = useProducts();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [type, setType] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [asking, setAsking] = useState(null); // { kind: 'recycle' | 'status', t }
  const nameOf = (id) => products.find((p) => p.id === id)?.name ?? id;

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return templates.filter(
      (t) =>
        (type === ALL || cfType(t.type)?.label === type) &&
        (status === ALL || t.status === status) &&
        (!s || [t.code, t.name, cfType(t.type)?.label, ...t.products.map(nameOf)].some((x) => String(x ?? '').toLowerCase().includes(s)))
    );
  }, [templates, q, type, status, products]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = (t) => [
    { label: 'View', icon: Waves, onClick: () => navigate(cftPath(t.id)) },
    { label: 'Edit', icon: Pencil, onClick: () => navigate(`${cftPath(t.id)}?edit=1`) },
    { label: t.status === 'Active' ? 'Deactivate' : 'Activate', icon: Power, onClick: () => setAsking({ kind: 'status', t }) },
    { label: 'Recycle', icon: Trash2, danger: true, onClick: () => setAsking({ kind: 'recycle', t }) },
  ];
  const columns = [
    {
      key: 'code',
      header: 'Template Code',
      sortable: true,
      render: (t) => (
        <Link to={cftPath(t.id)} className="cell-link" onClick={(e) => e.stopPropagation()}>
          <span className="ref">{t.code}</span>
        </Link>
      ),
    },
    { key: 'name', header: 'Name', sortable: true, wrap: true },
    { key: 'type', header: 'Product', sortable: true, sortValue: (t) => cfType(t.type)?.label, render: (t) => cfType(t.type)?.label },
    { key: 'layout', header: 'Layout', render: (t) => <span className="muted">{layoutName(t.type)}</span> },
    { key: 'products', header: 'Sub Products', wrap: true, sortable: true, sortValue: (t) => t.products.length, render: (t) => (t.products.length > 2 ? `${nameOf(t.products[0])} +${t.products.length - 1}` : t.products.map(nameOf).join(', ')) },
    { key: 'flows', header: 'Flow Types', align: 'right', render: (t) => <span className="num">{t.flows.length}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (t) => <StatusPill status={t.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (t) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${t.code}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={items(t)} />
        </span>
      ),
    },
  ];

  return (
    <div className="cft-page">
      <PageHeader title="Cash Flow Templates" />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search by code, name or product…"
          filters={[
            { key: 'type', label: 'Product', allLabel: 'All', value: type, options: CF_TYPES.map((t) => t.label), onChange: setType },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: ['Active', 'Inactive'], onChange: setStatus },
          ]}
          actions={
            <Button block={false} className="btn--sm" onClick={() => navigate(`${CASH_FLOW_BASE}/new`)}>
              <Plus size={15} /> New Template
            </Button>
          }
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(t) => navigate(cftPath(t.id))}
          empty={
            templates.length ? (
              <EmptyState icon={SearchX} title="No matching templates" description="Try a different search or clear the filters." />
            ) : (
              <EmptyState icon={Waves} title="No cash flow templates yet" description="Add a template so deals of its products get a schedule." />
            )
          }
        />
      </Panel>
      <Asks asking={asking} setAsking={setAsking} toast={toast} />
    </div>
  );
}

// the Deactivate / Activate and Recycle confirmations, shared by the list and the view
function Asks({ asking, setAsking, toast, onRecycled }) {
  if (!asking) return null;
  const { kind, t } = asking;
  if (kind === 'recycle')
    return (
      <ConfirmDialog
        open
        title={`Recycle ${t.code}?`}
        message={t.products.length ? `${plural(t.products.length, 'sub product')} will have no cash flow template, and their new deals no schedule, until they are attached to another one.` : 'The template is removed.'}
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          cftStore.recycle(t.id);
          setAsking(null);
          toast(`${t.code} recycled`);
          onRecycled?.();
        }}
      />
    );
  const off = t.status === 'Active';
  return (
    <ConfirmDialog
      open
      tone={off ? 'danger' : 'primary'}
      title={`${off ? 'Deactivate' : 'Activate'} ${t.code}?`}
      message={off ? 'New deals of its products won’t get a schedule from it until it is activated again. Deals already booked keep theirs.' : 'New deals of its products get their schedule from it again.'}
      confirmLabel={off ? 'Deactivate' : 'Activate'}
      onCancel={() => setAsking(null)}
      onConfirm={() => {
        cftStore.setStatus(t.id, off ? 'Inactive' : 'Active');
        setAsking(null);
        toast(`${t.code} ${off ? 'deactivated' : 'activated'}`);
      }}
    />
  );
}

/* ---------- New ---------- */
function NewTemplatePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const products = useProducts();
  const { wide, toggle } = useWideLayout();
  const [v, setV] = useState(sampleTemplate);
  const [submitted, setSubmitted] = useState(false);
  const errors = submitted ? validateTemplate(v) : {};
  const submit = (e) => {
    e?.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateTemplate(v)).length) return;
    const id = cftStore.create(v);
    toast(`${v.code} created`);
    navigate(cftPath(id));
  };
  return (
    <div className="cft-page">
      <PageHeader backTo={CASH_FLOW_BASE} title="New Cash Flow Template" actions={toggle} />
      <FormLayout
        onSubmit={submit}
        autoFill={false}
        wide={wide}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <>
            <Button type="button" variant="neutral" block={false} onClick={() => navigate(CASH_FLOW_BASE)}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Create Template
            </Button>
          </>
        }
      >
        {TemplateForm({ v, set: setV, errors, products, isNew: true, wide })}
      </FormLayout>
    </div>
  );
}

/* ---------- view: list left, template right ---------- */
function TemplateView() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const templates = useTemplates();
  const products = useProducts();
  const t = findTemplate(id);
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState(() => (params.get('edit') && t ? editable(t) : null));
  const [submitted, setSubmitted] = useState(false);
  const [asking, setAsking] = useState(null);
  const { wide } = useWideLayout();

  if (!t)
    return (
      <div className="cft-page">
        <PageHeader backTo={CASH_FLOW_BASE} title="Cash Flow Template" />
        <EmptyState icon={SearchX} title="Template not found" description="It may have been recycled. Go back to the list and pick another." action={<Link to={CASH_FLOW_BASE}>Cash Flow Templates</Link>} />
      </div>
    );

  const type = cfType(t.type);
  const editing = Boolean(draft);
  const errors = submitted && draft ? validateTemplate(draft, t.id) : {};
  const startEdit = () => {
    setDraft(editable(t));
    setSubmitted(false);
  };
  const cancel = () => {
    setDraft(null);
    if (params.get('edit')) setParams({}, { replace: true });
  };
  const save = () => {
    setSubmitted(true);
    if (Object.keys(validateTemplate(draft, t.id)).length) return;
    cftStore.update(t.id, draft);
    toast(`${t.code} updated`);
    cancel();
  };
  const s = q.trim().toLowerCase();
  const list = templates.filter((x) => !s || `${x.code} ${x.name}`.toLowerCase().includes(s));
  const attached = t.products.map((pid) => products.find((p) => p.id === pid) ?? { id: pid, name: pid, code: '' });
  // the type's own settings, as Setting | Choice rows
  const settings = [
    has.repayment(t.type) && ['Principal repayment', t.repayment],
    t.repayment === 'Amortising' && ['Instalments', t.instalments],
    has.bdc(t.type) && ['Business day convention', t.bdc || '—'],
    has.accrualDates(t.type) && ['Accrual dates', t.accrualDates || '—'],
    has.netRow(t.type) && ['Net by currency row', t.netRow || '—'],
  ].filter(Boolean);
  const allFlows = flowsOf(t.type, t.repayment);
  const flowState = (f) => (requiredFlow(t.type, f, t.repayment) ? 'always' : t.flows.includes(f) ? 'on' : 'off');
  const allColumns = type ? LAYOUTS[type.layout].columns : [];
  const colState = (c) => (FIXED_COLUMNS.includes(c) ? 'always' : t.columns.includes(c) ? 'on' : 'off');
  const shownCols = allColumns.filter((c) => colState(c) !== 'off').length;
  const onFlows = allFlows.filter((f) => flowState(f) !== 'off').length;

  return (
    <div className="cft-page">
      <PageHeader
        backTo={CASH_FLOW_BASE}
        title={t.name}
        actions={
          <div className="country-actions">
            {editing ? (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={cancel}>
                  Cancel
                </Button>
                <Button block={false} className="btn--sm" onClick={save}>
                  Save
                </Button>
              </>
            ) : (
              <>
                <Button block={false} className="btn--sm" onClick={startEdit}>
                  <Pencil size={14} />
                  Edit
                </Button>
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => setAsking({ kind: 'status', t })}>
                  <Power size={14} />
                  {t.status === 'Active' ? 'Deactivate' : 'Activate'}
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Cash flow templates">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search templates…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => {
              const current = x.id === t.id;
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => (setDraft(null), navigate(cftPath(x.id)))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{x.name}</span>
                    </span>
                    <span className="picker__subtitle">{x.code}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No templates match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={t.id}>
          {editing ? (
            <div className="cft-edit">
              <FormLayout onSubmit={(e) => (e.preventDefault(), save())} autoFill={false} wide={wide} note={null} actions={null}>
                {TemplateForm({ v: draft, set: setDraft, errors, products, isNew: false, wide })}
              </FormLayout>
            </div>
          ) : (
            <>
              <RecordHero visual={<Waves size={22} strokeWidth={1.7} />} title={t.name} subtitle={`${t.code} · ${type?.label}`} status={t.status} />
              <FactCards
                facts={[
                  { label: 'Product', value: type?.label, icon: Workflow, tone: 'purple' },
                  { label: 'Layout', value: layoutName(t.type), icon: Layers, tone: 'blue' },
                  { label: 'Sub products', value: plural(t.products.length, 'sub product'), icon: Package, tone: 'green' },
                  { label: 'Last updated', value: formatDateTime(t.updatedAt), icon: History, tone: 'amber' },
                ]}
              />
              <AccordionCard icon={FileText} tone="purple" title="Basic Details" meta={`${t.code} · ${plural(t.products.length, 'sub product')}`} defaultOpen>
                <div className="acc-section">
                  <KvTable
                    wide
                    rows={[
                      ['Template code', <KvCode>{t.code}</KvCode>],
                      ['Template name', t.name],
                      ['Product', type?.label],
                      ['Layout', layoutName(t.type)],
                      ['Description', t.description || '—'],
                      [
                        'Sub products',
                        attached.length ? (
                          <span className="cft-plist">
                            {attached.map((p) => (
                              <Link key={p.id} to={p.def ? recordPath(p.def, p.id) : '#'}>
                                <b>{p.name}</b>
                                {p.code && <small>{p.code}</small>}
                              </Link>
                            ))}
                          </span>
                        ) : (
                          '—'
                        ),
                      ],
                      ['Status', <StatusPill status={t.status} />],
                      ['Created', `${t.createdBy} · ${formatDateTime(t.createdAt)}`],
                    ]}
                  />
                </div>
              </AccordionCard>
              {settings.length > 0 && (
                <AccordionCard icon={CalendarDays} tone="amber" title="Schedule" meta={settings.length === 1 ? `${settings[0][0]}: ${settings[0][1]}` : settings.map(([, x]) => x).join(' · ')}>
                  <PlainTable columns={['Setting', 'Choice']} rows={settings} />
                </AccordionCard>
              )}
              <AccordionCard icon={ListChecks} tone="green" title="Flow Type" meta={`${onFlows} of ${allFlows.length} flows on the schedule`}>
                <div className="cft-chiprow">
                  <Chips options={allFlows.map((x) => [x, FLOWS[x]])} value={t.flows} locked={(x) => requiredFlow(t.type, x, t.repayment)} />
                  <ChipKey />
                </div>
              </AccordionCard>
              <AccordionCard icon={Columns3} tone="blue" title="Deal Cash Flow Tab" meta={[has.view(t.type) && `Opens on ${t.view}`, `${shownCols} of ${allColumns.length} columns shown`].filter(Boolean).join(' · ')}>
                {has.view(t.type) && (
                  <div className="cft-tabbar">
                    <OpensShowing value={t.view} />
                  </div>
                )}
                <PlainTable columns={['On the tab', 'Columns']} rows={['always', 'on', 'off'].map((s) => [allColumns.filter((c) => colState(c) === s), s]).filter(([cols]) => cols.length).map(([cols, s]) => [<OnOff state={s} on="Shown" off="Hidden" />, <KvChips items={cols} />])} />
              </AccordionCard>
              <AccordionCard icon={Eye} tone="purple" title="Preview" meta="The deal’s Cashflows tab on a sample deal" defaultOpen>
                <div className="cft-flush">
                  <PreviewTable t={t} />
                </div>
              </AccordionCard>
              <RecordActivity items={toTimelineItems(t.activity, formatDateTime)} />
              <section className="country-danger">
                <div>
                  <b>Recycle this template</b>
                  <small>Removes the template; its products are left without one. This can’t be undone.</small>
                </div>
                <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => setAsking({ kind: 'recycle', t })}>
                  <Trash2 size={14} />
                  Recycle template
                </Button>
              </section>
            </>
          )}
        </div>
      </div>
      <Asks asking={asking} setAsking={setAsking} toast={toast} onRecycled={() => navigate(CASH_FLOW_BASE)} />
    </div>
  );
}

export default function CashFlowRoutes() {
  return (
    <Routes>
      <Route index element={<TemplatesPage />} />
      <Route path="new" element={<NewTemplatePage />} />
      <Route path=":id" element={<TemplateView />} />
    </Routes>
  );
}
