import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCheck, ChevronDown, FileDown, FlaskConical, MoreVertical, Pencil, Plus, Power, SearchX, Send, Trash2 } from 'lucide-react';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FactCards from '../components/FactCard.jsx';
import FormSection from '../components/FormSection.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import ProductField from '../components/ProductFields.jsx';
import ReadinessPanel from '../components/ReadinessPanel.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import RecordHero from '../components/RecordHero.jsx';
import RecordTabs, { PlainTable } from '../components/RecordTabs.jsx';
import SearchField from '../components/SearchField.jsx';
import SetupLayout, { StepButtons, isLastStep } from '../components/SetupLayout.jsx';
import StatusPill from '../components/StatusPill.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import TextField from '../components/TextField.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useToast } from '../components/Toast.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { useDeals } from '../data/deals.js';
import { configOf, day, errorsOf, fillPolicy, isBlank, listStatus, overviewOf, progressOf, sectionsOf, tabOfField, tabsOf } from '../data/products/core.js';
import { DEFS, listPath, recordPath } from '../data/products/index.js';
import { agreementsOn } from '../data/products/collateral.js';
import { couponSchedule, debtProductStore, instrumentStore, instrumentsOf, isHeld, yieldAt } from '../data/products/debt.js';
import { dealsOn } from '../data/products/link.js';
import { formatDateTime } from '../utils/format.js';
import { printOverview } from '../utils/overviewPdf.js';
import './CountryPages.css';
import '../components/RecordPicker.css';
import './DealPages.css';
import './Products.css';

/* Configuration › Products: the list, form and view page every kind of record shares (Products-Module.md §3–§5). */

const TONE = { Draft: 'slate', 'Pending approval': 'amber', Active: 'green', 'Unsubmitted changes': 'purple', Inactive: 'slate', Rejected: 'red', Expired: 'red' };
export const ProductStatus = ({ def, r }) => {
  const st = def.statusOf && r.status === 'Active' && !r.change ? def.statusOf(r) : listStatus(r);
  return <StatusPill tone={TONE[st] ?? 'slate'} label={st} />;
};
const statusText = (def, r) => (def.statusOf && r.status === 'Active' && !r.change ? def.statusOf(r) : listStatus(r));
const clean = (v) => Object.fromEntries(Object.entries(v).filter(([k]) => !k.startsWith('_')));
// what the form knows about the record, beside its values
function ctxOf(def, rec, v, deals) {
  const used = rec ? dealsOn(def, rec, deals).length > 0 : false;
  return { ...v, _version: rec?.version ?? 1, _approved: Boolean(rec) && !['Draft', 'Rejected'].includes(rec.status) && rec.pending?.type !== 'create', _used: used, _codeLocked: used, _held: def.key === 'instrument' && Boolean(rec) && isHeld(v), _draft: false };
}

/* ---------- list ---------- */
export function ProductList({ def, newButton = false }) {
  const all = def.store.use();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState('');
  const preset = params.get('status') ?? ALL;
  const [status, setStatus] = useState(preset);
  useEffect(() => setStatus(preset), [preset]);
  const presetProduct = params.get('product');
  const [picks, setPicks] = useState(() => (def.key === 'instrument' && presetProduct ? { product: debtProductStore.get(presetProduct)?.v.code ?? ALL } : {}));
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return all.filter((r) => (!s || def.list.search(r).toLowerCase().includes(s)) && (status === ALL || statusText(def, r) === status || (status === 'review' && isReviewSoon(r))) && def.list.filters.every((x) => !picks[x.key] || picks[x.key] === ALL || x.get(r) === picks[x.key]));
  }, [all, q, status, picks, def]);
  const filters = [
    ...def.list.filters.map((x) => ({ key: x.key, label: x.label, value: picks[x.key] ?? ALL, options: [...new Set(all.map(x.get))].filter(Boolean).sort(), onChange: (val) => setPicks((p) => ({ ...p, [x.key]: val })) })),
    ...(def.list.noStatusFilter ? [] : [{ key: 'status', label: 'Status', value: status, options: [...new Set([...all.map((r) => statusText(def, r)), ...(preset !== ALL && preset !== 'review' ? [preset] : [])]), ...(preset === 'review' ? [{ value: 'review', label: 'Review in 30 days' }] : [])], onChange: setStatus }]),
  ];
  const open = (r, more = '') => navigate(`${recordPath(def, r.id)}${more}`);
  return (
    <>
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search ID, code or name"
        filters={filters}
        actions={
          // def.newMenu: New opens a menu first (Revaluation settings: the product category, 16 Dec 2026)
          newButton && def.newMenu ? (
            def.newMenu({})
          ) : newButton && (
            <Button block={false} className="btn--sm" onClick={() => navigate(`${def.base}/new`)}>
              <Plus size={15} />
              {typeof newButton === 'string' ? newButton : `New ${def.one.toLowerCase()}`}
            </Button>
          )
        }
      />
      <DataTable
        pageSize={10}
        rows={rows}
        onRowClick={(r) => open(r)}
        empty={<EmptyState icon={SearchX} title={all.length ? 'Nothing matches your filters' : `No ${def.title.toLowerCase()} yet`} />}
        columns={[
          { key: 'sn', header: 'S/N', width: 56, render: (_r, i) => <span className="muted num">{i + 1}</span> },
          ...def.list.columns.map((c) => ({ key: c.header, header: c.header, wrap: c.wrap, sortable: true, sortValue: (r) => c.get(r) ?? '', render: (r) => (c.date ? day(c.get(r)) : c.strong ? <b className="prd-strong">{c.get(r)}</b> : c.mono ? <span className="prd-mono">{c.get(r) || '—'}</span> : c.get(r) || (c.get(r) === 0 ? 0 : <span className="muted">—</span>)) })),
          { key: 'status', header: 'Status', render: (r) => <ProductStatus def={def} r={r} /> },
          {
            key: 'actions',
            header: <span className="sr-only">Actions</span>,
            width: 36,
            align: 'right',
            render: (r) => (
              <span onClick={(e) => e.stopPropagation()}>
                <Menu label={`Actions for ${r.id}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'View', onClick: () => open(r) }, { label: 'Edit', disabled: Boolean(r.pending), disabledReason: 'A change is waiting for approval', onClick: () => open(r, '?edit=1') }]} />
              </span>
            ),
          },
        ]}
      />
    </>
  );
}
const isReviewSoon = (r) => r.status === 'Active' && r.v.review && r.v.review >= new Date().toISOString().slice(0, 10) && (new Date(r.v.review) - Date.now()) / 864e5 <= 30;

export function ProductListPage({ family }) {
  const def = DEFS[family];
  const navigate = useNavigate();
  return (
    <div className="prd-page">
      <PageHeader
        title={def.title}
        actions={
          <Button block={false} onClick={() => navigate(`${def.base}/new`)}>
            <Plus size={16} />
            New
          </Button>
        }
      />
      <Panel title={def.list.title}>
        <ProductList def={def} />
      </Panel>
    </div>
  );
}

const TILE_SECTIONS = /^(scope|dates and tenor|dates|tenor|settlement.*)$/i;
// Additional Information (attribute / value rows): a two-column table once it holds something
const asPairs = (x) => x.columns?.length === 2 && x.columns[0] === 'Attribute' && x.rows.length > 0;

/* ---------- form ---------- */
// lead: a control that takes the place of the read-only Product Type (the New Product form's Product Type dropdown)
// `badge`: shown after the status pill on the title line (New Product: the category in use)
// a plain (one-page) form shows every step's sections on the one page, in def.formOrder (section titles) when given
// (Curves, 17 Dec 2026: no step panel, the instruments last)
const oneForm = (def, tabs) => {
  if (!def.plain || tabs.length < 2) return tabs;
  const order = def.formOrder ?? [];
  const rank = (s) => (order.includes(s.title) ? order.indexOf(s.title) : order.length);
  return [{ id: tabs[0].id, label: tabs[0].label, sections: tabs.flatMap((t) => t.sections).sort((x, y) => rank(x) - rank(y)) }];
};
export function ProductForm({ def, rec, onDone, children, lead, title, subtitle, badge, actions }) {
  const navigate = useNavigate();
  const toast = useToast();
  const deals = useDeals();
  const { wide, toggle } = useWideLayout();
  // a new product starts with the bank's defaults selected as ordinary values (no "Bank policy" wording on product screens)
  const [start] = useState(() => (rec ? configOf(rec) : fillPolicy(def, def.blank())));
  const [v, setV] = useState(start);
  const [area, setArea] = useState(def.tabs[0].id);
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState(false);
  const classic = def.flow === 'classic';
  const ctx = ctxOf(def, rec, v, deals);
  const errors = errorsOf(def, ctx, rec);
  const tabs = oneForm(def, tabsOf(def, ctx));
  const progress = progressOf(def, ctx);
  const dirty = JSON.stringify(v) !== JSON.stringify(start);
  const leaveTo = rec ? null : listPath(def);
  const { leave, dialog } = useUnsavedChanges(dirty, { title: 'Discard unsaved changes?', description: 'You have unsaved changes on this page. Discard them and leave?' });
  // a new Product Type can change the defaults (FX tenors): blank fields take the new type's default
  const set = (k, x) =>
    setV((s) => {
      const next = { ...s, [k]: x, ...(def.onChange?.(k, x, s) ?? {}) };
      return k === 'type' ? fillPolicy(def, next) : next;
    });
  const current = tabs.find((t) => t.id === area) ?? tabs[0];
  const err = (k) => (tried ? errors[k] : undefined);
  const errorAreas = tried ? [...new Set(Object.keys(errors).map((k) => (k === 'dates' && def.key === 'instrument' ? 'couponSchedule' : tabOfField(def, ctx, k))))] : [];
  const goFirst = (e) => {
    const first = tabs.find((t) => Object.keys(e).some((k) => tabOfField(def, ctx, k) === t.id));
    if (first) setArea(first.id);
    setTimeout(() => document.querySelector('.deal-form .field--error')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  };
  const finish = (id) => {
    if (rec) onDone();
    else navigate(recordPath(def, id));
  };
  const save = (submit = false) => {
    const data = clean(v);
    if (rec) {
      def.store.save(rec.id, data, { submit });
      finish(rec.id);
      return rec.id;
    }
    const made = def.store.create(data, { submit });
    finish(made.id);
    return made.id;
  };
  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return goFirst(errors);
    if (rec && !dirty && !(classic && ['Draft', 'Rejected'].includes(rec.status))) return toast('No changes to save');
    if (classic) return setAsking(true);
    const id = save();
    return toast(rec && !['Draft', 'Rejected'].includes(rec.status) ? 'Changes saved, not yet submitted' : `${id} saved`);
  };
  const saveDraft = () => {
    const e = errorsOf(def, { ...ctx, _draft: true }, rec, { draft: true });
    // a draft needs only what names it; what is filled in must still be right
    const bad = Object.fromEntries(Object.entries(e).filter(([k]) => !isBlank(v[k]) || ['name', 'code'].includes(k)));
    if (Object.keys(bad).length) {
      setTried(true);
      return goFirst(bad);
    }
    const id = save();
    return toast(`${id} saved as a draft`);
  };
  const quickFill = rec
    ? undefined
    : () =>
        setV((s) => {
          const sample = def.sample();
          const blank = def.blank();
          const next = { ...s };
          Object.entries(sample).forEach(([k, x]) => JSON.stringify(s[k]) === JSON.stringify(blank[k]) && Object.assign(next, { [k]: x }));
          return next;
        });
  const steps = tabs.map((t) => ({ id: t.id, label: t.label, off: t.off?.(ctx) || null }));
  // every form can be saved part-way while creating (and while a draft or rejected record is edited), whatever its flow (7 Dec 2026)
  const canDraft = !rec || ['Draft', 'Rejected'].includes(rec.status);
  // `cols`: in a four-to-a-row section with fewer fields, a full-width field (Description) spans only the columns the
  // fields above it use, so its right edge lines up with theirs
  const field = (x, cols) => (
    <div key={x.key} className={x.full || x.type === 'area' ? 'form-section__full' : undefined} style={(x.full || x.type === 'area') && cols ? { gridColumn: `1 / span ${cols}` } : x.span ? { gridColumn: `span ${x.span}` } : undefined}>
      {lead && x.key === 'productType' ? lead : <ProductField def={def} field={x} v={ctx} onChange={set} error={err(x.key)} />}
    </div>
  );
  return (
    <div className={`deal-page prd-form${wide ? ' country-page--wide' : ''}`}>
      <PageHeader
        backTo={rec ? undefined : listPath(def)}
        onBack={rec ? () => leave(recordPath(def, rec.id)) : undefined}
        title={title ?? (rec ? `Edit ${rec.id}` : `New ${def.one}`)}
        subtitle={subtitle}
        status={
          <>
            {rec ? <ProductStatus def={def} r={rec} /> : <StatusPill tone="slate" label="Draft" />}
            {badge}
          </>
        }
        actions={
          <div className="deal-actions">
            {toggle}
            {actions?.(leave)}
          </div>
        }
      />
      {children}
      <SetupLayout
        areas={steps}
        area={current.id}
        onArea={setArea}
        progress={progress}
        errorAreas={errorAreas}
        wide={wide}
        onSubmit={onSubmit}
        onQuickFill={quickFill}
        plain={def.plain || steps.length < 2}
        note={def.plain || steps.length < 2 ? undefined : <StepButtons areas={steps} area={current.id} onArea={setArea} />}
        actions={
          <>
            <Button type="button" block={false} variant="outline" onClick={() => leave(rec ? recordPath(def, rec.id) : leaveTo)}>
              Cancel
            </Button>
            {canDraft && (
              <Button type="button" block={false} variant="neutral" onClick={saveDraft}>
                Save as draft
              </Button>
            )}
            <Button type="submit" block={false} disabled={!rec && !tried && !isLastStep(steps, current.id)}>
              {classic ? 'Submit for approval' : 'Submit'}
            </Button>
          </>
        }
      >
        {current.custom === 'couponSchedule' ? (
          <FormSection key="cs" title="Coupon Schedule" stacked fold={false}>
            <div className="form-section__full">
              <CouponSchedule v={v} error={err('dates')} onDates={(dates) => set('dates', dates)} />
            </div>
          </FormSection>
        ) : (
          sectionsOf(current, ctx).map((s, n) => {
            const plain = s.fields.filter((x) => !x.full && x.type !== 'area');
            const full = s.fields.filter((x) => x.full || x.type === 'area');
            const half = Math.ceil(plain.length / 2);
            // Additional information on the stacked layout (15 Dec 2026): the app's one look: title and Optional on the
            // left, + Add attribute top right, attribute | value rows across the full width
            if (!wide && s.fields.length === 1 && s.fields[0].type === 'kv')
              return (
                <FormSection key={s.title} title="Additional information" optional>
                  <div className="form-section__full">
                    <ProductField def={def} field={s.fields[0]} v={ctx} onChange={set} error={err(s.fields[0].key)} />
                  </div>
                </FormSection>
              );
            // a section marked `whole` keeps its fields together, four to a row like the rest of the form, under its title (not split into two halves)
            // so does a short section on the wide layout: its few fields sit evenly in one row instead of two halves with a gap
            if (s.whole || (wide && plain.length > 0 && plain.length <= 4))
              return (
                <FormSection key={s.title} title={s.title} stacked fold={false}>
                  <div className="form-section__full prd-whole">{s.fields.map((x) => field(x, plain.length > 0 && plain.length < 4 ? plain.length : null))}</div>
                </FormSection>
              );
            return wide && plain.length > 0 ? (
              [
                <FormSection key={`${s.title}-a`} title={s.title} row={n + 1} col={1} fold={false}>
                  {plain.slice(0, half).map((x) => field(x))}
                </FormSection>,
                plain.length > 1 && (
                  <FormSection key={`${s.title}-b`} title={s.title} row={n + 1} col={2} fold={false}>
                    {plain.slice(half).map((x) => field(x))}
                  </FormSection>
                ),
                full.length > 0 && (
                  <FormSection key={`${s.title}-c`} title={s.title} header={false} fold={false}>
                    {full.map((x) => field(x))}
                  </FormSection>
                ),
              ]
            ) : (
              <FormSection key={s.title} title={s.title} stacked header={plain.length > 0} fold={false}>
                {s.fields.map((x) => field(x))}
              </FormSection>
            );
          })
        )}
      </SetupLayout>
      {dialog}
      <ConfirmDialog
        open={asking}
        tone="primary"
        title="Submit for approval?"
        message="A second user must approve it."
        confirmLabel="Submit for approval"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          const id = save(true);
          toast(`${id} submitted for approval`);
        }}
      />
    </div>
  );
}
export function ProductNewPage({ family }) {
  return <ProductForm key={family} def={DEFS[family]} />;
}

/* ---------- the coupon schedule of an instrument ---------- */
export function CouponSchedule({ v, onDates, error }) {
  const [editing, setEditing] = useState(null);
  const rows = couponSchedule(v);
  const y = yieldAt(v);
  if (!rows.length) return <p className="prd-none">Fill in the interest start and maturity dates to see the schedule.</p>;
  return (
    <div className="prd-cs">
      <div className="prd-cs__facts">
        <span>
          <small>Periods</small>
          <b>{rows.length}</b>
        </span>
        <span>
          <small>Yield at the issue price</small>
          <b>{y ? `${y.yield.toFixed(4)}%` : '—'}</b>
        </span>
        <span>
          <small>Modified duration</small>
          <b>{y ? y.duration.toFixed(4) : '—'}</b>
        </span>
      </div>
      <div className="prd-cs__table">
        <PlainTable
          columns={['#', 'Start', 'End', 'Payment', 'Record date', 'Ex-date', 'Days', 'Rate', ...(onDates ? [''] : [])]}
          numeric={[6]}
          rows={rows.map((r) => [
            r.n,
            day(r.start),
            day(r.end),
            <span key="p" className={r.changed ? 'prd-changed' : undefined} title={r.comment || undefined}>
              {day(r.pay)}
            </span>,
            day(r.record),
            day(r.ex),
            r.days,
            r.rate,
            ...(onDates
              ? [
                  <button key="e" type="button" className="prd-link" onClick={() => setEditing({ end: r.end, date: r.pay, comment: r.comment })}>
                    Edit Dates
                  </button>,
                ]
              : []),
          ])}
        />
      </div>
      {error && <p className="field__error">{error}</p>}
      <Modal
        open={Boolean(editing)}
        size="md"
        title="Edit Dates"
        description={editing ? `Period ending ${day(editing.end)}` : undefined}
        onClose={() => setEditing(null)}
        actions={
          <>
            <Button type="button" block={false} variant="neutral" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              block={false}
              disabled={!editing?.comment?.trim() || !editing?.date}
              onClick={() => {
                onDates({ ...(v.dates ?? {}), [editing.end]: { date: editing.date, comment: editing.comment.trim() } });
                setEditing(null);
              }}
            >
              Save
            </Button>
          </>
        }
      >
        {editing && (
          <div className="prd-stack">
            <TextField label="Payment Date" type="date" required value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} />
            <TextAreaField label="Comment" required rows={3} info="Why this payment date is being moved from the date the schedule worked out, for example a public holiday declared after issue. The comment is kept with the changed period and shown on the coupon schedule. Every changed date must carry a comment so the change can be checked and audited." value={editing.comment} onChange={(e) => setEditing({ ...editing, comment: e.target.value })} />
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ---------- view ---------- */
function MiniList({ def, id }) {
  const all = def.store.use();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const list = all.filter((r) => def.list.search(r).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <aside className="country-mini" aria-label={def.title}>
      <div className="country-mini__search">
        <SearchField value={q} onChange={setQ} placeholder="Search…" className="picker__search" />
      </div>
      <ul className="country-mini__list">
        {list.map((r) => (
          <li key={r.id}>
            <button type="button" className={`picker__item${r.id === id ? ' is-current' : ''}`} aria-current={r.id === id ? 'true' : undefined} onClick={() => navigate(recordPath(def, r.id))}>
              <span className="picker__title country-mini__name">
                <span className="country-mini__name-text">{def.nameOf?.(r) ?? (r.v.name || r.v.code)}</span>
              </span>
              <span className="picker__subtitle">{`${r.id} · ${statusText(def, r)}`}</span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
      </ul>
    </aside>
  );
}
export function exportRecord(def, r, toast, blocks) {
  const h = def.hero(r);
  const ok = printOverview({ title: `${h.tag} ${h.title}`, subtitle: h.subtitle, status: statusText(def, r), tabs: overviewOf(def, r.v), blocks });
  if (!ok) toast('Allow pop-ups to export a PDF.', { tone: 'warning' });
}
export function ProductViewPage({ family }) {
  const { id } = useParams();
  return <ProductView key={`${family}-${id}`} def={DEFS[family]} id={id} />;
}
function ProductView({ def, id }) {
  const all = def.store.use();
  instrumentStore.use();
  const deals = useDeals();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [ask, setAsk] = useState(null); // 'retire' | 'recycle' | 'submit' | 'used'
  const r = all.find((x) => x.id === id);
  if (!r)
    return (
      <div className="country-page prd-page">
        <PageHeader backTo={listPath(def)} title={def.one} />
        <Panel>
          <EmptyState icon={SearchX} title={`${def.one} not found`} />
        </Panel>
      </div>
    );
  const editing = params.get('edit') === '1' && !r.pending;
  const edit = () => setParams({ edit: '1' }, { replace: true });
  const stop = () => setParams({}, { replace: true });
  if (editing) return <ProductForm def={def} rec={r} onDone={stop} />;

  const summary = def.flow === 'summary';
  const used = dealsOn(def, r, deals);
  const h = def.hero(r);
  const locked = r.pending ? 'A change is waiting for approval' : null;
  const block = def.retireBlock?.(r);
  const submitErrors = !summary && r.status === 'Draft' ? errorsOf(def, ctxOf(def, r, r.v, deals), r) : {};
  const firstError = Object.values(submitErrors)[0];
  const ready = def.readinessOf?.(r.v);
  const items = [
    summary && { label: 'Simulate', icon: FlaskConical, onClick: () => navigate(`${recordPath(def, id)}/simulation`) },
    summary && { label: 'Configuration summary', icon: CheckCheck, onClick: () => navigate(`${recordPath(def, id)}/summary`) },
    !summary && r.status === 'Draft' && { label: 'Submit for approval', icon: Send, disabled: Boolean(firstError), disabledReason: firstError, onClick: () => setAsk('submit') },
    ...(def.actions?.(r, toast) ?? []),
    !['agreement', 'haircut'].includes(def.key) && { label: 'Export PDF', icon: FileDown, onClick: () => exportRecord(def, r, toast, ready ? [{ title: 'Readiness', items: ready.map((x) => ({ state: x.ok ? 'done' : 'open', text: x.text })) }] : []) },
    ['Active', 'Pending approval'].includes(r.status) && r.pending?.type !== 'create' && { label: def.retire, icon: Power, danger: true, divider: true, disabled: Boolean(locked || block), disabledReason: locked ?? block, onClick: () => setAsk('retire') },
  ].filter(Boolean);
  const overview = overviewOf(def, { ...r.v, _version: r.version });
  // def.viewTabs(r, tabs): a record type may draw its own view of its tabs (the form is unchanged)
  const tabs = (def.viewTabs?.(r, overview) ?? overview).filter((t) => t.id !== 'couponSchedule');
  if (def.key === 'instrument') tabs.push({ id: 'cs', label: 'Coupon Schedule', sections: [{ title: 'Coupon Schedule', node: <CouponSchedule v={r.v} /> }] });
  if (def.key === 'debtProduct') {
    const list = instrumentsOf(r.id);
    tabs.push({ id: 'instruments', label: 'Instruments', count: list.length, sections: [{ title: 'Instruments', columns: ['Instrument', 'Name', 'ISIN', 'Maturity', 'Status'], rows: list.map((x) => [x.id, x.v.name, x.v.isin || '—', day(x.v.maturity), listStatus(x)]), onRow: (i) => navigate(recordPath(DEFS.instrument, list[i].id)) }] });
  }
  // Market Data Governance: the test view, where used, items created from a template
  if (def.extraTabs) tabs.push(...def.extraTabs(r));
  if (def.key === 'haircut') {
    const list = agreementsOn(r.id);
    tabs.push({ id: 'used', label: 'Used by Agreements', count: list.length, sections: [{ title: 'Used by Agreements', columns: ['Agreement', 'Name', 'Type', 'How', 'Status'], rows: list.map((x) => [x.id, x.v.name, x.v.type, x.how, listStatus(x)]), onRow: (i) => navigate(recordPath(DEFS.agreement, list[i].id)) }] });
  }
  // the product view's sections (14 Dec 2026): scope, dates and tenor, and settlement as designed boxes; every other
  // section of fields as a two-column table
  const shown = tabs.map((t) => ({ ...t, sections: t.sections.map((x) => (asPairs(x) ? { title: x.title, fields: x.rows, as: 'table' } : x.fields ? { ...x, as: TILE_SECTIONS.test(x.title) ? 'tiles' : 'table', split: Boolean(def.splitTables) } : x)) }));
  const name = r.v.code || r.v.name || r.id;
  const banner = { ...r, activity: r.activity };
  return (
    <div className="country-page prd-page">
      <PageHeader
        backTo={listPath(def)}
        title={
          <span className="page-header__title-combo">
            {def.one}
            {def.newMenu ? (
              def.newMenu({ compact: true })
            ) : (
            <button type="button" className="prd-plus" aria-label={`New ${def.one}`} title={`New ${def.one}`} onClick={() => navigate(`${def.base}/new`)}>
              <Plus size={16} />
            </button>
            )}
          </span>
        }
        actions={
          <div className="country-actions">
            <Button block={false} className="btn--sm" disabled={Boolean(locked) || r.status === 'Inactive'} title={locked ?? undefined} onClick={edit}>
              <Pencil size={14} />
              Edit
            </Button>
            {items.length > 0 && (
              <Menu
                label={`More for ${r.id}`}
                triggerClassName="btn btn--neutral btn--inline btn--sm"
                trigger={
                  <>
                    More
                    <ChevronDown size={14} />
                  </>
                }
                items={items}
              />
            )}
          </div>
        }
      />
      <div className="country-split">
        <MiniList def={def} id={id} />
        <div className="country-main">
          <ApprovalBanner record={banner} name={name} subject={def.one.toLowerCase()} store={def.store} editTo={r.status === 'Rejected' ? recordPath(def, id) : undefined} onEdit={edit} deactivateNote={def.retireMsg?.(r, day(new Date().toISOString()))} />
          {r.change && !r.pending && (
            <Callout
              tone="warning"
              title="Changes saved, not yet submitted"
              actions={
                <>
                  <Button block={false} variant="neutral" onClick={() => (def.store.discard(id), toast('Changes discarded'))}>
                    Discard
                  </Button>
                  <Button block={false} onClick={() => navigate(`${recordPath(def, id)}/summary`)}>
                    Open summary
                  </Button>
                </>
              }
            >
              This page shows the approved version.
            </Callout>
          )}
          <RecordHero visual={<def.icon size={26} strokeWidth={1.7} />} tag={h.tag} title={h.title} subtitle={h.subtitle} badge={<ProductStatus def={def} r={r} />} />
          <FactCards facts={def.facts(r, used.length).map(([label, value, kind]) => ({ label, value: kind === 'date' ? day(value) : value }))} />
          {ready && <ReadinessPanel items={ready.map((x) => ({ state: x.ok ? 'done' : 'open', text: x.text }))} status={ready.every((x) => x.ok) ? (def.readyText?.[0] ?? 'Deals can use this product') : (def.readyText?.[1] ?? 'Deals may be refused until these are done')} />}
          <RecordTabs label={def.title} tabs={shown} />
          <RecordActivity items={toTimelineItems(r.activity, formatDateTime)} />
          {r.status === 'Draft' && (
            <section className="country-danger">
              <div>
                <b>Recycle this draft</b>
                <small>Removes the draft.</small>
              </div>
              <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => setAsk(used.length ? 'used' : 'recycle')}>
                <Trash2 size={14} />
                Recycle
              </Button>
            </section>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={ask === 'retire'}
        title={`${def.retire} ${name}?`}
        message={def.retireMsg?.(r, day(new Date().toISOString()))}
        confirmLabel={def.retire}
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          setAsk(null);
          def.store.retire(id, def.retireValues?.(r) ?? {});
          toast('Sent for approval');
        }}
      />
      <ConfirmDialog
        open={ask === 'submit'}
        tone="primary"
        title="Submit for approval?"
        message="A second user must approve it."
        confirmLabel="Submit for approval"
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          setAsk(null);
          def.store.submit(id);
          toast(`${id} submitted for approval`);
        }}
      />
      <ConfirmDialog
        open={ask === 'recycle'}
        title="Recycle this draft?"
        message={`${name} will be removed. This can’t be undone.`}
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          navigate(listPath(def));
          def.store.recycle(id);
          toast(`${name} recycled`);
        }}
      />
      <Modal open={ask === 'used'} title={`${name} can’t be recycled`} description={`It’s used by ${used.length} ${def.title.replace(/ Products$/, '')} ${used.length === 1 ? 'deal' : 'deals'}. ${def.retire} it instead.`} onClose={() => setAsk(null)} actions={<Button block={false} variant="neutral" onClick={() => setAsk(null)}>Close</Button>} />
    </div>
  );
}
