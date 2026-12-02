import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  CalendarClock,
  CandlestickChart,
  Coins,
  Copy,
  Download,
  FileStack,
  GitBranch,
  Hash,
  History,
  Info,
  Landmark,
  LayoutGrid,
  List,
  Minimize2,
  MoreHorizontal,
  MoreVertical,
  PiggyBank,
  Plus,
  Rocket,
  SearchX,
  Sigma,
  Upload,
  UserCog,
  Workflow as WorkflowIcon,
  Zap,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Callout from '../components/Callout.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import SelectField from '../components/SelectField.jsx';
import SearchSelectField from '../components/SearchSelectField.jsx';
import MultiSelectField from '../components/MultiSelectField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import { useToast } from '../components/Toast.jsx';
import { Canvas, ListView, Palette, PropsPanel } from '../components/BpBuilder.jsx';
import { EditCodeDialog, SaveTemplateDialog, useWorkflowActions } from './BpWorkflowPages.jsx';
import { RECORD_TYPES, START_MESSAGES, START_TRIGGERS, WIDE_EVENT_TARGETS, WORKFLOW_CATEGORIES, WORKFLOW_PRODUCTS, findRecordType, findStepType, findWorkflowProduct } from '../config/businessProcess.js';
import { findBpItem, noteTemplateUsed, useBpItems } from '../data/bpLibrary.js';
import { approvalRange, cloneBlocks, countChanges, countSteps, findBlock, workflowIssues } from '../data/bpBlocks.js';
import {
  WORKFLOWS_BASE,
  designPath,
  isPublished,
  isSetUp,
  publishedDef,
  stepCount,
  subjectPath,
  useWorkflows,
  workflowFor,
  workflowName,
  workflowPath,
  workflowRows,
  workflowStatus,
  workflowsStore,
  workingDef,
} from '../data/bpWorkflows.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import { downloadExcel } from '../utils/csv.js';
import './CountryPages.css';
import './BpFlowSteps.css';
import './BrScreens.css';
import './BrUseCases.css';
import './BpWorkflowScreens.css';

const day = (iso) => (iso ? ddmmyyyy(iso.slice(0, 10)) : '—');
const noEvent = { on: false, name: '', target: 'Exceptions queue' };
const STATUSES = ['Published', 'Unpublished changes', 'Draft', 'Not set up', 'Not used'];
const CATEGORY_ICONS = { fx: ArrowLeftRight, fi: Landmark, mm: Coins, deriv: Sigma, funds: PiggyBank, equity: CandlestickChart };
// setup changes: the record types grouped by the area of the system they belong to
const AREAS = [
  { id: 'End of day', name: 'End of day', tone: 3, Icon: CalendarClock },
  { id: 'Business Process', name: 'Business Process', tone: 1, Icon: WorkflowIcon },
  { id: 'Administration', name: 'Administration', tone: 4, Icon: UserCog },
];
const lastPublished = (wf) => (wf.scheduled ? `Live ${day(wf.scheduled.liveOn)}` : wf.live ? day(wf.live.publishedAt) : '—');

// "2 of 8 set up · 1 draft" for a product's card and page
function subjectStats(kind, subjectId, all) {
  const rows = workflowRows(kind, all).filter((w) => w.subjectId === subjectId && !w.notUsed);
  const drafts = rows.filter((w) => workflowStatus(w) === 'Draft').length;
  return { total: rows.length, live: rows.filter(isPublished).length, drafts };
}
const statsLine = (s) => [`${s.live} of ${s.total} set up`, s.drafts && `${s.drafts} draft${s.drafts > 1 ? 's' : ''}`].filter(Boolean).join(' · ');

// the Approval column: how many people approve on the way through
function approvalText(blocks = []) {
  const [lo, hi] = approvalRange(blocks);
  if (!hi) return 'None';
  if (lo === hi) return `${hi} ${hi === 1 ? 'approver' : 'approvers'}, not the maker`;
  return `${lo || 0}–${hi} approvers, not the maker`;
}

const stepName = (b) => b.name || findStepType(b.type)?.label || 'Step';

// The step chips of a row: the first two, …, the last one, then "+N more"
function StepChips({ blocks = [] }) {
  if (!blocks.length) return <span className="muted">No steps</span>;
  const names = blocks.map(stepName);
  const shown = names.length <= 4 ? names : [names[0], names[1], '…', names[names.length - 1]];
  const extra = countSteps(blocks) - shown.filter((n) => n !== '…').length;
  return (
    <span className="bpw-chips">
      {shown.map((n, i) => (
        <span key={`${n}-${i}`} className="bpw-chips__item">
          {i > 0 && <ArrowRight size={11} className="bpw-chips__arrow" />}
          {n === '…' ? <span className="bpw-chips__gap">…</span> : <span className="bpw-chip">{n}</span>}
        </span>
      ))}
      {extra > 0 && <span className="bpw-chip bpw-chip--more">+{extra} more</span>}
    </span>
  );
}

/* ======================================================================
 * Workflows: every product as a card, grouped by category
 * ==================================================================== */

export function WorkflowsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const tab = params.get('tab') === 'setup' ? 'setup' : 'product';
  const all = useWorkflows();
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  useEffect(() => setCat('all'), [tab]);

  const setup = tab === 'setup';
  const cats = setup ? AREAS : WORKFLOW_CATEGORIES.map((c) => ({ ...c, Icon: CATEGORY_ICONS[c.id] ?? LayoutGrid }));
  const subjects = setup
    ? RECORD_TYPES.map((r) => ({ id: r.id, name: r.name, cat: r.area, about: r.about, code: '' }))
    : WORKFLOW_PRODUCTS.map((p) => ({ id: p.id, name: p.name, cat: p.category, about: p.about, code: p.prefix }));
  const catName = (id) => cats.find((c) => c.id === id)?.name ?? '';
  const q = query.trim().toLowerCase();
  const base = subjects.filter((s) => !q || [s.name, s.about, s.code, catName(s.cat)].some((x) => String(x ?? '').toLowerCase().includes(q)));
  const shown = cat === 'all' ? base : base.filter((s) => s.cat === cat);
  const groups = cats.map((c) => ({ c, items: shown.filter((s) => s.cat === c.id) })).filter((g) => g.items.length);
  const kind = setup ? 'setup' : 'product';

  return (
    <div className="bp-page country-page">
      <PageHeader title="Workflows" />
      <Panel className="ucp bpw-grid-panel">
        <div className="ucl">
          <nav className="ucl__cats" aria-label="Categories">
            <button type="button" className={`ucl__cat${cat === 'all' ? ' is-on' : ''}`} onClick={() => setCat('all')}>
              <span className="ucl__cat-icon brs-tone-0">
                <LayoutGrid size={13} />
              </span>
              <span className="ucl__cat-name">{setup ? 'All record types' : 'All products'}</span>
              <span className="ucl__cat-n">{base.length}</span>
            </button>
            <span className="ucl__cats-rule" />
            {cats.map((c) => {
              const n = base.filter((s) => s.cat === c.id).length;
              return (
                <button key={c.id} type="button" className={`ucl__cat${cat === c.id ? ' is-on' : ''}${n ? '' : ' is-empty'}`} onClick={() => setCat(c.id)}>
                  <span className={`ucl__cat-icon brs-tone-${c.tone}`}>
                    <c.Icon size={13} />
                  </span>
                  <span className="ucl__cat-name">{c.name}</span>
                  <span className="ucl__cat-n">{n}</span>
                </button>
              );
            })}
          </nav>

          <div className="ucl__main">
            <TableToolbar search={query} onSearch={setQuery} searchPlaceholder={setup ? 'Search record types…' : 'Search products, categories or codes…'} filters={[]} />
            {groups.length === 0 ? (
              <div className="ucl__empty">
                <EmptyState icon={SearchX} title="Nothing matches" description="Try other words, or pick All." />
              </div>
            ) : (
              groups.map(({ c, items }) => (
                <section key={c.id} className="ucl__group" aria-label={c.name}>
                  <header className="ucl__group-head">
                    <span className={`ucl__cat-icon brs-tone-${c.tone}`}>
                      <c.Icon size={13} />
                    </span>
                    <h3>{c.name}</h3>
                    <span className="ucl__group-n">{items.length}</span>
                  </header>
                  <div className="ucl__grid">
                    {items.map((s) => {
                      const stats = subjectStats(kind, s.id, all);
                      return (
                        <button key={s.id} type="button" className={`ucl-card bpw-card brs-tone-${c.tone}`} onClick={() => navigate(subjectPath(kind, s.id))}>
                          <span className="ucl-card__top">
                            <span className="ucl__cat-icon">
                              <c.Icon size={13} />
                            </span>
                            <span className="ucl-card__meta">
                              <span className="ucl-card__n">{statsLine(stats)}</span>
                            </span>
                          </span>
                          <b className="ucl-card__title">{s.name}</b>
                          <span className="ucl-card__sum">{s.about}</span>
                          <span className="ucl-card__foot">
                            <span className="ucl-card__target">
                              View workflows <ArrowRight size={12} />
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}

/* ======================================================================
 * One product (or record type): a workflow per action
 * ==================================================================== */

export function WorkflowSubjectPage({ kind = 'product' }) {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const all = useWorkflows();
  useBpItems('template');
  const { itemsFor, dialogs } = useWorkflowActions({ includeView: false });
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(ALL);
  const [creating, setCreating] = useState(null); // { actionId }
  const setup = kind === 'setup';
  const subject = setup ? findRecordType(subjectId) : findWorkflowProduct(subjectId);
  const back = `${WORKFLOWS_BASE}${setup ? '?tab=setup' : ''}`;

  // ?create=<action> opens the pop-up on that action (from a row menu elsewhere)
  const createParam = params.get('create');
  useEffect(() => {
    if (!createParam) return;
    setCreating({ actionId: createParam });
    const next = new URLSearchParams(params);
    next.delete('create');
    setParams(next, { replace: true });
  }, [createParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => workflowRows(kind, all).filter((w) => w.subjectId === subjectId), [all, kind, subjectId]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((w) => (status === ALL || workflowStatus(w) === status) && (!q || [w.action, w.code, ...(workingDef(w)?.blocks ?? []).map(stepName)].some((x) => String(x ?? '').toLowerCase().includes(q))));
  }, [rows, query, status]);

  if (!subject) {
    return (
      <div className="bp-page country-page">
        <PageHeader backTo={back} title="Workflows" />
        <Panel>
          <EmptyState icon={SearchX} title="Not found" description="There is no such product. Go back and pick another." />
        </Panel>
      </div>
    );
  }

  const stats = subjectStats(kind, subjectId, all);
  const free = rows.filter((w) => !isSetUp(w));
  const open = (w) => {
    if (w.notUsed) return;
    if (isSetUp(w)) navigate(designPath(w.id));
    else setCreating({ actionId: w.actionId });
  };
  const exportExcel = () => {
    downloadExcel(
      `${subject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-workflows.xls`,
      [
        { header: 'Action', value: (w) => w.action },
        { header: 'Code', value: (w) => w.code || '' },
        { header: 'Steps', value: (w) => (workingDef(w)?.blocks ?? []).map(stepName).join(' → ') },
        { header: 'Approval', value: (w) => (isSetUp(w) ? approvalText(workingDef(w)?.blocks) : '') },
        { header: 'Status', value: workflowStatus },
        { header: 'Last Published', value: lastPublished },
      ],
      rows
    );
    toast(`Exported ${rows.length} workflows to Excel`);
  };

  const columns = [
    {
      key: 'action',
      header: 'Action',
      sortable: true,
      render: (w) => (
        <span className="bpw-action">
          <b>{w.action}</b>
          {w.code && <span className="bpw-code">{w.code}</span>}
        </span>
      ),
    },
    {
      key: 'steps',
      header: 'Steps',
      render: (w) =>
        w.notUsed ? (
          <span className="muted">Not used</span>
        ) : isSetUp(w) ? (
          <StepChips blocks={workingDef(w)?.blocks} />
        ) : (
          <span className="bpw-none">
            <span className="muted">No workflow</span>
            <button
              type="button"
              className="bpw-create-sm"
              onClick={(e) => {
                e.stopPropagation();
                setCreating({ actionId: w.actionId });
              }}
            >
              <Plus size={13} /> Create workflow
            </button>
          </span>
        ),
    },
    { key: 'approval', header: 'Approval', render: (w) => (isSetUp(w) && !w.notUsed ? approvalText(workingDef(w)?.blocks) : <span className="muted">—</span>) },
    { key: 'status', header: 'Status', sortable: true, sortValue: workflowStatus, render: (w) => <StatusPill status={workflowStatus(w)} /> },
    { key: 'published', header: 'Last Published', sortable: true, sortValue: (w) => publishedDef(w)?.publishedAt ?? '', render: (w) => <span className={w.scheduled ? 'bpw-live' : 'muted'}>{lastPublished(w)}</span> },
    {
      key: 'menu',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (w) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${workflowName(w)}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(w).map((i) => (i.label === 'Create workflow' ? { ...i, onClick: () => setCreating({ actionId: w.actionId }) } : i))} />
        </span>
      ),
    },
  ];

  return (
    <div className="bp-page country-page">
      <PageHeader
        backTo={back}
        title={subject.name}
        actions={
          <div className="country-actions bpw-subject-actions">
            <span className="bpw-stats">{statsLine(stats)}</span>
            <Button block={false} disabled={!free.length} title={free.length ? undefined : 'Every action already has a workflow'} onClick={() => setCreating({ actionId: free[0]?.actionId })}>
              <Plus size={16} />
              Create workflow
            </Button>
            <Menu label="More" triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={[{ label: 'Export to Excel', icon: Download, onClick: exportExcel }]} />
          </div>
        }
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search actions by name or step (e.g. Create, Limit check, Authorise)…"
          filters={[{ key: 'status', label: 'Status', allLabel: 'All statuses', value: status, options: STATUSES, onChange: setStatus }]}
        />
        <DataTable
          columns={columns}
          rows={shown}
          pageSize={10}
          rowClass={(w) => (w.notUsed ? 'row-muted' : '')}
          onRowClick={open}
          empty={<EmptyState icon={SearchX} title="No matching actions" description="Try another action or step, or clear the filter." />}
        />
      </Panel>
      {creating && <CreateWorkflowModal kind={kind} subject={subject} rows={rows} initialAction={creating.actionId} onClose={() => setCreating(null)} />}
      {dialogs}
    </div>
  );
}

/* ---------- Create workflow ---------- */

function CreateWorkflowModal({ kind, subject, rows, initialAction, onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const all = useWorkflows();
  const templates = useBpItems('template').filter((t) => t.type === 'Starting point' && t.status === 'Active');
  const free = rows.filter((w) => !isSetUp(w));
  const sources = all.filter((w) => w.kind === kind && isSetUp(w)).sort((a, b) => (b.subjectId === subject.id) - (a.subjectId === subject.id));
  const [actionId, setActionId] = useState(free.some((w) => w.actionId === initialAction) ? initialAction : (free[0]?.actionId ?? ''));
  const [start, setStart] = useState('template');
  const [tplId, setTplId] = useState(templates.find((t) => t.code === 'MCQ')?.id ?? templates[0]?.id ?? '');
  const [srcId, setSrcId] = useState(sources[0]?.id ?? '');
  const ready = Boolean(actionId) && (start !== 'template' || tplId) && (start !== 'copy' || srcId);
  const action = rows.find((w) => w.actionId === actionId)?.action;

  const create = () => {
    if (!ready) return;
    const tpl = start === 'template' ? findBpItem('template', tplId) : null;
    const src = start === 'copy' ? workingDef(workflowFor(srcId, all)) : null;
    const id = workflowsStore.create({
      kind,
      subjectId: subject.id,
      actionId,
      trigger: src?.trigger ?? (kind === 'setup' ? 'change' : 'manual'),
      messages: src?.messages ?? [],
      wideEvent: src?.wideEvent ?? noEvent,
      start,
      sourceId: srcId,
      blocks: tpl?.blocks,
    });
    if (tpl) noteTemplateUsed(tpl.id);
    toast(`Draft of ${subject.name} › ${action} created. Nothing is live until it is published.`);
    onClose();
    navigate(designPath(id));
  };

  const options = [
    {
      value: 'template',
      title: 'A starting point',
      tag: 'recommended',
      about: 'A ready-made shape from Templates, such as maker-checker.',
      field: (
        <SearchSelectField
          label="Which one"
          value={tplId}
          onChange={setTplId}
          searchPlaceholder="Search by code or name…"
          options={templates.map((t) => ({ value: t.id, label: `${t.code || t.id} · ${t.name} (${countSteps(t.blocks ?? [])} steps)` }))}
        />
      ),
    },
    {
      value: 'copy',
      title: 'Copy another workflow',
      about: 'Start from a workflow that already exists, for example Create.',
      field: (
        <SearchSelectField
          label="Which workflow"
          value={srcId}
          onChange={setSrcId}
          placeholder={sources.length ? 'Select…' : 'No workflow to copy yet'}
          searchPlaceholder="Search workflows…"
          options={sources.map((w) => ({ value: w.id, label: `${w.subject} · ${w.action} (${stepCount(w)} steps)` }))}
        />
      ),
    },
    { value: 'blank', title: 'Blank', about: 'Starts with one capture step. You add the rest.' },
  ];

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Create workflow"
      description={`For ${subject.name}. You can change every step after it’s created.`}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!ready} onClick={create}>
            <Plus size={16} />
            Create
          </Button>
        </>
      }
    >
      <div className="bpw-create">
        {free.length ? (
          <SelectField label="Action" required value={actionId} options={free.map((w) => ({ value: w.actionId, label: w.notUsed ? `${w.action} (not used)` : w.action }))} onChange={(e) => setActionId(e.target.value)} />
        ) : (
          <Callout tone="info">Every action of {subject.name} already has a workflow.</Callout>
        )}
        <div className="bpw-create__start">
          <span className="field__label">Start from</span>
          <div className="bpw-opts" role="radiogroup" aria-label="Start from">
            {options.map((o) => {
              const on = start === o.value;
              return (
                <div key={o.value} className={`bpw-opt${on ? ' is-on' : ''}`} role="radio" aria-checked={on} tabIndex={0} onClick={() => setStart(o.value)} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && e.target === e.currentTarget && (e.preventDefault(), setStart(o.value))}>
                  <span className="bpw-opt__radio" />
                  <span className="bpw-opt__text">
                    <b>
                      {o.title}
                      {o.tag && <em> ({o.tag})</em>}
                    </b>
                    <small>{o.about}</small>
                    {on && o.field && (
                      <span className="bpw-opt__field" onClick={(e) => e.stopPropagation()}>
                        {o.field}
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ======================================================================
 * The builder
 * ==================================================================== */

export function WorkflowBuilderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const all = useWorkflows();
  useBpItems('queue');
  const wf = workflowFor(id, all);
  const start = workingDef(wf);
  const [def, setDef] = useState(() => (start ? { blocks: start.blocks, trigger: start.trigger, messages: start.messages ?? [], wideEvent: start.wideEvent ?? noEvent } : null));
  const [view, setView] = useState('flow');
  const [sel, setSel] = useState(null);
  const [placing, setPlacing] = useState(null);
  const [full, setFull] = useState(false);
  const [rail, setRail] = useState(false); // the palette as an icon rail (full screen starts with it)
  const [dialog, setDialog] = useState(null); // review · publish · discard · start · wide · copy · template · code
  const savedRef = useRef(JSON.stringify(def));

  // every change is kept as the draft straight away; the published version keeps running until Publish
  useEffect(() => {
    if (!def || !wf) return;
    const now = JSON.stringify(def);
    if (now === savedRef.current) return;
    savedRef.current = now;
    workflowsStore.saveDraft(wf.id, def);
  }, [def]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc: stop placing, then close the panel, then leave full screen
  useEffect(() => {
    const esc = (e) => {
      if (e.key !== 'Escape' || dialog || document.querySelector('.modal, .ms__pop')) return;
      if (placing) return setPlacing(null);
      if (full) return setFull(false), setRail(false);
      if (sel) return setSel(null);
      return undefined;
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [placing, full, sel, dialog]);

  if (!wf || !def || wf.notUsed) return <Navigate to={wf ? subjectPath(wf.kind, wf.subjectId) : WORKFLOWS_BASE} replace />;

  const pub = publishedDef(wf);
  const goFull = (on) => {
    setFull(on);
    setRail(on);
  };
  const back = subjectPath(wf.kind, wf.subjectId);
  const blocks = def.blocks;
  const setBlocks = (next) => setDef((d) => ({ ...d, blocks: next }));
  const selBlock = sel ? findBlock(blocks, sel) : null;
  const issues = [
    ...workflowIssues(blocks),
    ...(def.trigger === 'message' && !def.messages.length ? [{ blockId: null, step: 'How it starts', text: 'No message chosen' }] : []),
    ...(def.wideEvent?.on && !def.wideEvent.name.trim() ? [{ blockId: null, step: 'If something happens at any point', text: 'Missing event' }] : []),
  ];
  const hasDraft = Boolean(wf.draft);
  const n = countSteps(blocks);
  const short = wf.kind === 'product' ? (findWorkflowProduct(wf.subjectId)?.name ?? wf.subject) : wf.subject;
  const title = `${short} · ${wf.action}`;
  // the panel's option lists depend on the product (form sections, rules, checklist, skills) and the action (rules, Wait events)
  const panelContext = wf.kind === 'product' ? { productId: wf.subjectId, product: short, actionId: wf.actionId, action: wf.action } : { actionId: wf.actionId, action: wf.action };
  const state = !pub ? { chip: 'New draft · never published', foot: 'Not published yet', meta: 'Never published' } : hasDraft ? { chip: 'Unpublished changes', foot: 'Unpublished changes', meta: `v${pub.version} published ${day(pub.publishedAt)}` } : { chip: `Published v${pub.version}`, foot: 'All changes published', meta: `v${pub.version} published ${day(pub.publishedAt)}`, live: true };

  const publish = ({ reason, liveOn }) => {
    workflowsStore.saveDraft(wf.id, def);
    savedRef.current = JSON.stringify(def);
    const res = workflowsStore.publish(wf.id, { reason, liveOn });
    setDialog(null);
    if (!res.ok) return toast('Fix the issues before publishing', { tone: 'warning' });
    toast(res.future ? `Version ${res.version} published. It goes live on ${day(liveOn)}; the previous version runs until then.` : `Version ${res.version} published. New deals use it; deals already started keep their steps.`);
    return undefined;
  };
  const discard = () => {
    workflowsStore.discardDraft(wf.id);
    setDialog(null);
    setSel(null);
    if (!pub) {
      toast('Draft discarded');
      return navigate(back);
    }
    const reset = { blocks: pub.blocks, trigger: pub.trigger, messages: pub.messages ?? [], wideEvent: pub.wideEvent ?? noEvent };
    savedRef.current = JSON.stringify(reset);
    setDef(reset);
    toast(`Changes discarded. Version ${pub.version} is what runs.`);
    return undefined;
  };

  const moreItems = [
    { label: 'Copy from another action', icon: Copy, onClick: () => setDialog('copy') },
    { label: 'Save as template', icon: FileStack, onClick: () => setDialog('template') },
    { label: 'If something happens at any point', icon: Zap, onClick: () => setDialog('wide') },
    { label: 'How it starts', icon: GitBranch, onClick: () => setDialog('start') },
    { label: 'Edit code', icon: Hash, onClick: () => setDialog('code') },
    { label: 'View history', icon: History, divider: true, onClick: () => navigate(workflowPath(wf.id)) },
  ];
  const viewSwitch = (
    <SegmentedControl
      size="sm"
      label="View"
      value={view}
      onChange={setView}
      options={[
        { value: 'flow', label: 'Flow', icon: WorkflowIcon },
        { value: 'list', label: 'List', icon: List },
      ]}
    />
  );
  const publishBtn = (
    <Button block={false} disabled={!hasDraft} title={hasDraft ? undefined : 'Nothing new to publish'} onClick={() => setDialog('publish')}>
      <Upload size={15} />
      Publish
    </Button>
  );

  return (
    <div className={`bpb${full ? ' is-full' : ''}`}>
      {full ? (
        <div className="bpb-fullbar">
          <b>{title}</b>
          <small>{n} blocks</small>
          {viewSwitch}
          <Button variant="neutral" block={false} className="btn--sm" onClick={() => goFull(false)}>
            <Minimize2 size={14} /> Exit full screen <kbd>Esc</kbd>
          </Button>
          {publishBtn}
        </div>
      ) : (
        <div className="bpb-head">
          <div>
            <button type="button" className="bpb-back" onClick={() => navigate(back)}>
              <ArrowLeft size={14} /> Back
            </button>
            <h1 className="bpb-title">
              {title}
              <span className={`bpb-state${state.live ? ' bpb-state--green' : ''}`}>{state.chip}</span>
              {wf.code && <span className="bpw-code">{wf.code}</span>}
            </h1>
            <p className="bpb-meta">
              {n} blocks · {state.meta}
            </p>
          </div>
          <div className="bpb-head__actions">
            {viewSwitch}
            <Menu label="More actions" triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={moreItems} />
          </div>
        </div>
      )}

      <div className={`bpb-body${rail ? ' bpb-body--rail' : ''}${selBlock ? ' bpb-body--panel' : ''}`}>
        <Palette compact={rail} placing={placing} onPlace={setPlacing} onToggle={() => setRail((r) => !r)} />
        {view === 'flow' ? (
          <Canvas def={def} onChange={setBlocks} sel={sel} onSelect={setSel} placing={placing} onPlaced={() => setPlacing(null)} full={full} onFull={goFull} onStart={() => setDialog('start')} />
        ) : (
          <ListView def={def} onChange={setBlocks} sel={sel} onSelect={setSel} placing={placing} onPlaced={() => setPlacing(null)} full={full} onFull={goFull} onStart={() => setDialog('start')} />
        )}
        {selBlock && <PropsPanel block={selBlock} blocks={blocks} onChange={setBlocks} onClose={() => setSel(null)} context={panelContext} />}
      </div>

      {!full && (
        <footer className="bpb-foot">
          <span className={`bpb-foot__state${state.live ? ' is-live' : ''}`}>{state.foot}</span>
          <button type="button" className="bpb-review" onClick={() => setDialog('review')}>
            Review changes{issues.length > 0 && <b>{issues.length}</b>}
          </button>
          <Button variant="neutral" block={false} disabled={!hasDraft} onClick={() => setDialog('discard')}>
            Discard
          </Button>
          {publishBtn}
        </footer>
      )}

      {dialog === 'review' && (
        <ReviewDialog
          issues={issues}
          changes={countChanges(pub?.blocks ?? [], blocks)}
          published={Boolean(pub)}
          onPick={(i) => {
            setDialog(i.blockId ? null : i.step === 'How it starts' ? 'start' : 'wide');
            if (i.blockId) setSel(i.blockId);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'publish' && <PublishChangesDialog wf={wf} pub={pub} blocks={blocks} issues={issues} onReview={() => setDialog('review')} onClose={() => setDialog(null)} onPublish={publish} />}
      <ConfirmDialog
        open={dialog === 'discard'}
        title="Discard the unpublished changes?"
        message={pub ? `Your changes to ${title} are removed. Version ${pub.version} keeps running.` : `The draft of ${title} is removed and the action goes back to Not set up. This can’t be undone.`}
        confirmLabel="Discard"
        onCancel={() => setDialog(null)}
        onConfirm={discard}
      />
      {dialog === 'start' && <StartDialog kind={wf.kind} def={def} onClose={() => setDialog(null)} onSave={(p) => (setDef((d) => ({ ...d, ...p })), setDialog(null))} />}
      {dialog === 'wide' && <WideEventDialog kind={wf.kind} value={def.wideEvent ?? noEvent} onClose={() => setDialog(null)} onSave={(wideEvent) => (setDef((d) => ({ ...d, wideEvent })), setDialog(null))} />}
      {dialog === 'copy' && (
        <CopyActionDialog
          wf={wf}
          onClose={() => setDialog(null)}
          onCopy={(from) => {
            setBlocks(cloneBlocks(from.blocks));
            setSel(null);
            setDialog(null);
            toast('Steps copied into this draft. The published version keeps running.');
          }}
        />
      )}
      {dialog === 'template' && <SaveTemplateDialog wf={{ ...wf, draft: { ...(wf.draft ?? {}), ...def } }} onClose={() => setDialog(null)} />}
      {dialog === 'code' && <EditCodeDialog wf={wf} onClose={() => setDialog(null)} />}
    </div>
  );
}

/* ---------- builder dialogs ---------- */

function ReviewDialog({ issues, changes, published, onPick, onClose }) {
  return (
    <Modal open onClose={onClose} size="md" title="Review changes" icon={Info} actions={<Button block={false} onClick={onClose}>Close</Button>}>
      <div className="bpw-review">
        <p className="bpw-review__sum">{published ? `${changes} step${changes === 1 ? '' : 's'} changed since the published version.` : 'This workflow has never been published.'}</p>
        {issues.length ? (
          <>
            <h4>
              {issues.length} problem{issues.length > 1 ? 's' : ''} to fix before publishing
            </h4>
            <ul className="bpw-review__list">
              {issues.map((i, k) => (
                <li key={k}>
                  <button type="button" onClick={() => onPick(i)}>
                    <b>{i.step}</b>
                    <span>{i.text}</span>
                    <ArrowRight size={13} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <Callout tone="success">Nothing to fix. It is ready to publish.</Callout>
        )}
      </div>
    </Modal>
  );
}

function PublishChangesDialog({ wf, pub, blocks, issues, onReview, onClose, onPublish }) {
  const [reason, setReason] = useState('');
  const [when, setWhen] = useState('now');
  const [date, setDate] = useState('');
  const [tried, setTried] = useState(false);
  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const next = (pub?.version ?? 0) + 1;
  const ok = !issues.length && reason.trim() && (when === 'now' || date);
  const go = () => {
    setTried(true);
    if (ok) onPublish({ reason: reason.trim(), liveOn: when === 'date' ? date : null });
  };
  const chain = (list) => (list?.length ? <StepChips blocks={list} /> : <span className="muted">Nothing published yet</span>);
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Publish workflow changes"
      description={`${workflowName(wf)} · version ${next}`}
      icon={Rocket}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!ok} onClick={go}>
            <Upload size={15} />
            Publish
          </Button>
        </>
      }
    >
      <div className="bpw-publish">
        {issues.length > 0 && (
          <Callout tone="warning" title={`${issues.length} problem${issues.length > 1 ? 's' : ''} to fix first`}>
            <button type="button" className="bpb-review" onClick={onReview}>
              Review changes
            </button>
          </Callout>
        )}
        <div className="bpw-chain">
          <span>{pub ? `Published v${pub.version}` : 'Published'}</span>
          {chain(pub?.blocks)}
          <span>New v{next}</span>
          {chain(blocks)}
        </div>
        <div className="field">
          <span className="field__label">Goes live</span>
          <SegmentedControl
            size="sm"
            label="Goes live"
            value={when}
            onChange={setWhen}
            options={[
              { value: 'now', label: 'As soon as published' },
              { value: 'date', label: 'On a date' },
            ]}
          />
        </div>
        {when === 'date' && (
          <>
            <TextField label="Date it goes live" required type="date" min={tomorrow} value={date} error={tried && !date ? 'Choose a date' : undefined} onChange={(e) => setDate(e.target.value)} />
            {date && <p className="bpw-publish__note">{pub ? `v${next} goes live on ${day(date)}. Deals started before then keep using v${pub.version}.` : `v${next} goes live on ${day(date)}. Until then, no new deals use it.`}</p>}
          </>
        )}
        <TextAreaField label="Reason for these changes" required rows={3} maxLength={255} value={reason} error={tried && !reason.trim() ? 'Enter a reason' : undefined} onChange={(e) => setReason(e.target.value)} />
      </div>
    </Modal>
  );
}

function StartDialog({ kind, def, onClose, onSave }) {
  const [trigger, setTrigger] = useState(def.trigger);
  const [messages, setMessages] = useState(def.messages ?? []);
  const triggers = START_TRIGGERS.filter((t) => t.kinds.includes(kind));
  const ok = trigger !== 'message' || messages.length > 0;
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="How it starts"
      icon={GitBranch}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!ok} onClick={() => onSave({ trigger, messages: trigger === 'message' ? messages : [] })}>
            Save
          </Button>
        </>
      }
    >
      <div className="bpw-dialog-grid">
        <div className="bpw-span">
          <SelectField label="The workflow starts when" required value={trigger} options={triggers.map((t) => ({ value: t.value, label: t.label }))} onChange={(e) => setTrigger(e.target.value)} />
        </div>
        {trigger === 'message' && (
          <div className="bpw-span">
            <MultiSelectField label="Messages that start it" required options={START_MESSAGES} value={messages} error={!messages.length ? 'Choose at least one message' : undefined} onChange={setMessages} />
          </div>
        )}
      </div>
    </Modal>
  );
}

function WideEventDialog({ kind, value, onClose, onSave }) {
  const events = useBpItems('event');
  const [v, setV] = useState(value);
  const up = (p) => setV((s) => ({ ...s, ...p }));
  const ok = !v.on || v.name.trim();
  const names = [...new Set([...events.map((e) => e.name), ...(v.name ? [v.name] : [])])];
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="If something happens at any point"
      icon={Zap}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!ok} onClick={() => onSave({ ...v, name: v.name.trim() })}>
            Save
          </Button>
        </>
      }
    >
      <div className="bpw-dialog-grid">
        <div className="bpw-span">
          <ToggleField label="Stop the workflow when an event happens" checked={v.on} onChange={(on) => up({ on })} />
        </div>
        {v.on && (
          <>
            <SearchSelectField label="Event" required value={v.name} onChange={(name) => up({ name })} searchPlaceholder="Search events…" options={names} error={!v.name.trim() ? 'Choose the event' : undefined} />
            <SelectField label="Then route it to" required value={v.target} options={WIDE_EVENT_TARGETS.filter((t) => kind === 'product' || t !== 'Cancel deal workflow')} onChange={(e) => up({ target: e.target.value })} />
          </>
        )}
      </div>
    </Modal>
  );
}

function CopyActionDialog({ wf, onClose, onCopy }) {
  const all = useWorkflows();
  const sources = all.filter((w) => w.id !== wf.id && w.kind === wf.kind && isSetUp(w)).sort((a, b) => (b.subjectId === wf.subjectId) - (a.subjectId === wf.subjectId));
  const [from, setFrom] = useState(sources[0]?.id ?? '');
  const def = from ? workingDef(workflowFor(from, all)) : null;
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Copy from another action"
      description="Replaces the steps of this draft with the steps of an existing workflow."
      icon={Copy}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!def} onClick={() => onCopy(def)}>
            Copy steps
          </Button>
        </>
      }
    >
      <div className="bpw-dialog-grid">
        <div className="bpw-span">
          <SearchSelectField label="Workflow" required value={from} onChange={setFrom} searchPlaceholder="Search workflows…" options={sources.map((w) => ({ value: w.id, label: `${w.subject} · ${w.action} (${stepCount(w)} steps)` }))} />
        </div>
        {def && (
          <div className="bpw-span bpw-chain">
            <span>Its steps</span>
            <StepChips blocks={def.blocks} />
          </div>
        )}
      </div>
    </Modal>
  );
}
