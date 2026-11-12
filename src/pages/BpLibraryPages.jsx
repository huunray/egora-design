import { useEffect, useMemo, useState } from 'react';
import { Navigate, Route, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FlaskConical, MoreVertical, Pencil, Plus, Power, RotateCcw, SearchX, Send, Trash2 } from 'lucide-react';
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
import SearchField from '../components/SearchField.jsx';
import FactCards from '../components/FactCard.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import FormButtons from '../components/FormButtons.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import BpApprovalBanner from '../components/BpApprovalBanner.jsx';
import BpDesigner from '../components/BpDesigner.jsx';
import { TEMPLATE_BLOCKS } from '../data/bpBlocks.js';
import { BpTable, RecordInfoCard, UsedInCard, useBpActions } from '../components/BpRows.jsx';
import { TestResult, TestSummary, bpBlank, bpFormSections, bpToData, bpValidate, runFormSkillTests, skillSubmitBlock } from '../components/BpEditors.jsx';
import {
  BP_KIND_INFO,
  bpBlocked,
  bpDiff,
  bpEditValues,
  bpItemPath,
  bpKindBase,
  bpListPath,
  createBpItem,
  findBpItem,
  runApiTest,
  runSkillTests,
  saveBpEdit,
  skillTestsKey,
  useBpItems,
} from '../data/bpLibrary.js';
import { BP_BASE, BP_MODULES, BP_TABBED, mappingsTable } from '../data/bpLibraryData.jsx';
import { useRuns } from '../data/bpRuns.js';
import { useWorkflows } from '../data/bpWorkflows.js';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { downloadCsv } from '../utils/csv.js';
import { formatDateTime } from '../utils/format.js';
import './CountryPages.css';
import './BpLibrary.css';

/*
 * Business Process library pages (spec §6–§12, §14): one list, create page and view page for every kind of item,
 * driven by BP_MODULES (data/bpLibraryData.jsx) and the forms in components/BpEditors.jsx.
 */

const thingOf = (kind) => BP_KIND_INFO[kind].thing;

/* ---------- list ---------- */

function BpItemTable({ kind, templateType }) {
  const navigate = useNavigate();
  const toast = useToast();
  const all = useBpItems(kind);
  useRuns();
  useWorkflows();
  const mod = BP_MODULES[kind];
  const { itemsFor, dialogs } = useBpActions(kind);
  const items = useMemo(() => (templateType ? all.filter((t) => t.type === templateType) : all), [all, templateType]);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState({});
  const filters = mod.filters(items);
  useEffect(() => {
    setQuery('');
    setPicked({});
  }, [kind, templateType]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((r) => {
      if (q && !mod.search(r).toLowerCase().includes(q)) return false;
      return filters.every((f) => {
        const want = picked[f.key] ?? ALL;
        if (want === ALL) return true;
        const got = f.get(r);
        if (f.key === 'status' && want === 'Pending approval') return Boolean(r.pending);
        return Array.isArray(got) ? got.includes(want) : got === want;
      });
    });
  }, [items, query, picked, filters, mod]);

  const base = mod.columns();
  const columns = [
    ...base,
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => (
        <span className="bp-status">
          <StatusPill status={r.status} />
          {r.pending && r.status !== 'Pending approval' && <span className="bp-flag">Change pending</span>}
        </span>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${r.name}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(r)} />
        </span>
      ),
    },
  ];

  const exportCsv = () => {
    downloadCsv(
      `${(templateType ?? mod.title).toLowerCase().replace(/\W+/g, '-')}.csv`,
      [...base.map((c) => ({ header: c.header, value: (r) => c.text(r) })), { header: 'Status', value: (r) => r.status }],
      rows
    );
    toast(`Exported ${rows.length} ${rows.length === 1 ? thingOf(kind) : mod.title.toLowerCase()} to CSV`);
  };

  return (
    <>
      <TableToolbar
        search={query}
        onSearch={setQuery}
        searchPlaceholder={mod.searchPlaceholder}
        filters={filters.map((f) => ({ key: f.key, label: f.label, allLabel: 'All', value: picked[f.key] ?? ALL, options: f.options, onChange: (val) => setPicked((p) => ({ ...p, [f.key]: val })) }))}
        onExport={exportCsv}
      />
      <DataTable
        columns={columns}
        rows={rows}
        pageSize={10}
        compact
        rowClass={(r) => (r.status === 'Deactivated' ? 'row-muted' : '')}
        onRowClick={(r) => navigate(bpItemPath(kind, r.id))}
        empty={
          items.length === 0 ? (
            <EmptyState icon={mod.icon} title={`No ${templateType ? templateType.toLowerCase() + 's' : mod.title.toLowerCase()} yet`} description={kind === 'aiAgent' ? 'The agents ship with the product.' : `Create the first one with ${mod.newLabel}.`} />
          ) : (
            <EmptyState icon={SearchX} title="Nothing matches" description="Try a different search, or clear the filters." />
          )
        }
      />
      {dialogs}
    </>
  );
}

/** Queues, Decision Rules, Transformation Rules, Checklist Items */
export function BpLibraryListPage({ kind }) {
  const navigate = useNavigate();
  const mod = BP_MODULES[kind];
  return (
    <div className="bp-page">
      <PageHeader
        title={mod.title}
        subtitle={mod.subtitle}
        actions={
          <Button block={false} onClick={() => navigate(`${bpKindBase(kind)}/new`)}>
            <Plus size={16} />
            {mod.newLabel}
          </Button>
        }
      />
      <Panel>
        <BpItemTable kind={kind} />
      </Panel>
    </div>
  );
}

/** Integrations (APIs · Events · Connections), AI Skills (skills · agents), Templates (starting points · reusable steps) */
export function BpTabbedPage({ which }) {
  const navigate = useNavigate();
  const cfg = BP_TABBED[which];
  const [params, setParams] = useSearchParams();
  const tab = cfg.tabs.find((t) => t.value === params.get('tab')) ?? cfg.tabs[0];
  const kinds = [...new Set(cfg.tabs.map((t) => t.kind))];
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const lists = Object.fromEntries(kinds.map((k) => [k, useBpItems(k)]));
  const count = (t) => lists[t.kind].filter((r) => !t.type || r.type === t.type).length;
  const mod = BP_MODULES[tab.kind];
  const newTo = `${bpKindBase(tab.kind)}/new${tab.type ? `?type=${tab.value}` : ''}`;

  return (
    <div className="bp-page">
      <PageHeader
        title={cfg.title}
        subtitle={cfg.subtitle}
        actions={
          tab.kind !== 'aiAgent' && (
            <Button block={false} onClick={() => navigate(newTo)}>
              <Plus size={16} />
              {mod.newLabel}
            </Button>
          )
        }
      />
      <Panel>
        <div className="bp-tabs">
          <Tabs label={cfg.title} tabs={cfg.tabs.map((t) => ({ value: t.value, label: t.label, count: count(t) }))} value={tab.value} onChange={(v) => setParams({ tab: v }, { replace: true })} />
        </div>
        <BpItemTable key={tab.value} kind={tab.kind} templateType={tab.type} />
      </Panel>
    </div>
  );
}

/* ---------- form state (create page and in-place edit) ---------- */

const EDITOR_KEYS = ['rows', 'mappings', 'inputs', 'outputs', 'fields', 'tests', 'answers', 'blocks'];

function useBpForm(kind, initial, item) {
  const toast = useToast();
  const [v, setV] = useState(initial);
  const [touched, setTouched] = useState({});
  const [tried, setTried] = useState(false);
  const errors = bpValidate(kind, v, item);
  const err = (f) => ((touched[f] || tried) && errors[f]) || undefined;
  const set = (patch) => {
    setV((s) => ({ ...s, ...patch }));
    // editors (tables, the designer) show their errors once the form has been tried
    setTouched((t) => ({ ...t, ...Object.fromEntries(Object.keys(patch).filter((k) => !EDITOR_KEYS.includes(k)).map((k) => [k, true])) }));
  };
  const blur = (f) => () => setTouched((t) => ({ ...t, [f]: true }));
  const onRunTests = () => {
    const next = runFormSkillTests(v);
    setV((s) => ({ ...s, ...next }));
    const failed = next.tests.filter((t) => t.result !== 'Passed').length;
    toast(failed ? `${failed} of ${next.tests.length} tests failed` : `All ${next.tests.length} test${next.tests.length === 1 ? '' : 's'} passed`, failed ? { tone: 'warning' } : undefined);
  };
  const ready = Object.keys(errors).length === 0;
  const sections = bpFormSections(kind, { v, set, err, blur, item, onRunTests });
  // AI skills: every test must pass on the current text before submitting
  const canSubmit = () => {
    setTried(true);
    if (!ready) return false;
    const block = kind === 'aiSkill' ? skillSubmitBlock(v) : null;
    if (block) {
      toast(block, { tone: 'warning' });
      return false;
    }
    return true;
  };
  return { v, setV, ready, sections, canSubmit, setTried };
}

/* ---------- create page ---------- */

export function BpLibraryNewPage({ kind }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const [params] = useSearchParams();
  const { wide, toggle } = useWideLayout();
  const preset = kind === 'template' ? { type: params.get('type') === 'reusable' ? 'Reusable step' : params.get('type') === 'starting' ? 'Starting point' : '' } : {};
  const [initial] = useState(() => bpBlank(kind, preset));
  const form = useBpForm(kind, initial, null);
  const [saved, setSaved] = useState(false);

  // a create page opens prefilled: the editors (decision table, mappings, steps) get the rows of a seeded item
  const { setV } = form;
  useEffect(() => {
    const onFill = () =>
      setV((s) => {
        const copy = (x) => JSON.parse(JSON.stringify(x ?? null));
        if (kind === 'decisionRule' && !s.rows?.length) {
          const seed = findBpItem('decisionRule', s.answerKind === 'Yes / no' ? 'DR-002' : 'DR-001');
          return seed ? { ...s, answerKind: seed.answerKind, answerName: s.answerName || seed.answerName, answers: copy(seed.answers), inputs: copy(seed.inputs), rows: copy(seed.rows) } : s;
        }
        if (kind === 'transformationRule' && s.mode !== 'FreeMarker template' && !s.mappings?.length) return { ...s, mappings: copy(findBpItem('transformationRule', 'TR-001')?.mappings) ?? [] };
        if (kind === 'template' && !s.blocks?.length) return { ...s, blocks: copy(TEMPLATE_BLOCKS[s.type === 'Reusable step' ? 'TPL-001' : 'TPL-002']) ?? [] };
        return s;
      });
    window.addEventListener('egora:quickfill', onFill);
    return () => window.removeEventListener('egora:quickfill', onFill);
  }, [kind, setV]);
  const thing = thingOf(kind);
  const back = bpListPath(kind, { type: form.v.type || preset.type });
  const dirty = !saved && JSON.stringify(form.v) !== JSON.stringify(initial);
  const { leave, dialog } = useUnsavedChanges(dirty, { title: 'Discard unsaved changes?', description: `Your new ${thing} hasn’t been saved.` });

  if (kind === 'aiAgent') return <Navigate to={bpListPath(kind)} replace />;

  const save = (submit) => {
    if (submit ? !form.canSubmit() : !form.ready) return;
    setSaved(true);
    const created = createBpItem(kind, bpToData(kind, form.v), { submit });
    const to = bpItemPath(kind, created.id);
    if (submit) success(`${created.name} was submitted for approval. A second person must approve it before it can be used.`, to, { primaryLabel: 'View', secondary: { label: 'Back to list', to: bpListPath(kind, created) } });
    else {
      toast(`${created.name} saved as a draft`);
      navigate(to);
    }
  };

  return (
    <div className="bp-page">
      <PageHeader backTo={back} title={`New ${thing}`} subtitle={`The ${thing} starts as a draft and needs a second person’s approval before it can be used.`} actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={(e) => {
          e.preventDefault();
          save(true);
        }}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required.
          </>
        }
        actions={<FormButtons ready={form.ready} onCancel={() => leave(back)} onDraft={() => save(false)} submitLabel="Submit for approval" />}
      >
        {form.sections.map((s) => (
          <FormSection key={s.key} row={s.row} col={s.col} title={s.title} stacked={!s.col}>
            {s.content}
          </FormSection>
        ))}
      </FormLayout>
      {dialog}
    </div>
  );
}

/** …/:id/edit opens the item's own page in edit mode */
export function BpEditRedirect({ kind }) {
  const { id } = useParams();
  return <Navigate to={`${bpItemPath(kind, id)}?edit=1`} replace />;
}

/* ---------- view page ---------- */

// the searchable list of the module's items on the left of a view page
function MiniList({ kind, item, items }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const same = kind === 'template' ? items.filter((t) => t.type === item.type) : items;
    return same.filter((r) => !s || `${r.id} ${r.code ?? ''} ${r.name}`.toLowerCase().includes(s));
  }, [items, q, kind, item]);
  return (
    <aside className="country-mini" aria-label={BP_MODULES[kind].title}>
      <div className="country-mini__search">
        <SearchField value={q} onChange={setQ} placeholder="Search…" className="picker__search" />
      </div>
      <ul className="country-mini__list">
        {list.map((r) => {
          const current = r.id === item.id;
          return (
            <li key={r.id}>
              <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(bpItemPath(kind, r.id))}>
                <span className="picker__title country-mini__name">
                  <span className="country-mini__name-text">{r.name}</span>
                </span>
                <span className="picker__subtitle">
                  {kind === 'queue' || kind === 'template' ? r.code || r.id : r.id} · {r.status}
                </span>
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
      </ul>
    </aside>
  );
}

// Edit in place: the form replaces the details; the header shows Cancel · Save as draft · Submit for approval
function EditInPlace({ kind, item, items, back, onDone }) {
  const toast = useToast();
  const [initial] = useState(() => {
    const v = bpEditValues(kind, item);
    // stored test results belong to the stored text
    return kind === 'aiSkill' && v.tests?.length && v.tests.every((t) => t.result) ? { ...v, _testedKey: skillTestsKey(v.instructions, v.tests) } : v;
  });
  const form = useBpForm(kind, initial, item);
  const dirty = JSON.stringify(form.v) !== JSON.stringify(initial);
  const { dialog } = useUnsavedChanges(dirty, { title: 'Discard unsaved changes?', description: `Your changes to ${item.name} haven’t been saved.` });

  const save = (submit) => {
    if (submit ? !form.canSubmit() : !form.ready) return;
    const data = bpToData(kind, form.v);
    if (item.status !== 'Draft' && !bpDiff(kind, item, data).length) {
      toast('No changes to save', { tone: 'warning' });
      return;
    }
    saveBpEdit(kind, item.id, data, { submit });
    const next = item.status === 'Draft' ? '' : ` (version ${item.version + 1})`;
    toast(submit ? `${item.name}${next} submitted for approval` : `${item.name}${next} saved as a draft`);
    onDone();
  };

  return (
    <div className="bp-page country-page">
      <PageHeader
        backTo={back}
        title={BP_KIND_INFO[kind].label}
        actions={
          <div className="country-actions">
            <Button block={false} variant="outline" className="btn--sm" onClick={onDone}>
              Cancel
            </Button>
            <Button block={false} variant="neutral" className="btn--sm" disabled={!form.ready} onClick={() => save(false)}>
              Save as draft
            </Button>
            <Button block={false} className="btn--sm" disabled={!form.ready} onClick={() => save(true)}>
              Submit for approval
            </Button>
          </div>
        }
      />
      <div className="country-split">
        <MiniList kind={kind} item={item} items={items} />
        <div className="country-main">
          {form.sections.map((s) => (
            <DetailSection key={s.key} title={s.title}>
              <div className="country-edit bp-edit">{s.content}</div>
            </DetailSection>
          ))}
        </div>
      </div>
      {dialog}
    </div>
  );
}

export function BpLibraryViewPage({ kind }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const items = useBpItems(kind);
  useRuns();
  useWorkflows();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(false);
  const mod = BP_MODULES[kind];
  const item = items.find((r) => r.id === id);
  const back = bpListPath(kind, item);
  const { askDeactivate, askReactivate, askDelete, dialogs } = useBpActions(kind, { onDeleted: () => navigate(back) });
  const thing = thingOf(kind);
  const readOnly = kind === 'aiAgent';

  const startEdit = () => {
    const why = bpBlocked(kind, item, 'edit');
    if (why) return toast(why, { tone: 'warning' });
    setEditing(true);
  };
  useEffect(() => {
    setEditing(false);
    if (params.get('edit') === '1') {
      if (item && !readOnly) {
        const why = bpBlocked(kind, item, 'edit');
        if (why) toast(why, { tone: 'warning' });
        else setEditing(true);
      }
      setParams({}, { replace: true });
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!item) {
    return (
      <div className="bp-page country-page">
        <PageHeader backTo={back} title={BP_KIND_INFO[kind].label} />
        <Panel>
          <EmptyState icon={SearchX} title={`${BP_KIND_INFO[kind].label} not found`} description="It may have been deleted. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  if (editing) return <EditInPlace key={item.id} kind={kind} item={item} items={items} back={back} onDone={() => setEditing(false)} />;

  const view = mod.view(item);
  const Icon = mod.icon;
  const activity = item.history.map((h, i) => ({ key: `h${item.history.length - i}`, title: `${h.action} · v${h.version}`, by: h.by, at: h.at, time: formatDateTime(h.at), note: h.summary }));

  const submitDraft = () => {
    if (kind === 'aiSkill' && (!item.tests?.length || item.tests.some((t) => t.result !== 'Passed'))) return toast('Run the tests first: all of them must pass on the current text', { tone: 'warning' });
    saveBpEdit(kind, item.id, {}, { submit: true });
    toast(`${item.name} submitted for approval`);
  };

  const headerActions = readOnly ? null : (
    <div className="country-actions">
      {item.status === 'Draft' && !item.pending && (
        <Button block={false} className="btn--sm" onClick={submitDraft}>
          <Send size={14} />
          Submit for approval
        </Button>
      )}
      <Button block={false} variant={item.status === 'Draft' ? 'neutral' : undefined} className="btn--sm" onClick={startEdit}>
        <Pencil size={14} />
        Edit
      </Button>
      {item.status === 'Deactivated' ? (
        <Button block={false} variant="neutral" className="btn--sm" onClick={() => askReactivate(item)}>
          <RotateCcw size={14} />
          Reactivate
        </Button>
      ) : (
        item.status !== 'Draft' && (
          <Button block={false} variant="neutral" className="btn--sm" onClick={() => askDeactivate(item)}>
            <Power size={14} />
            Deactivate
          </Button>
        )
      )}
    </div>
  );

  return (
    <div className="bp-page country-page">
      <PageHeader backTo={back} title={BP_KIND_INFO[kind].label} actions={headerActions} />

      <div className="country-split">
        <MiniList kind={kind} item={item} items={items} />
        <div className="country-main" key={item.id}>
          {!readOnly && <BpApprovalBanner kind={kind} item={item} onEdit={startEdit} />}
          <RecordHero visual={<Icon size={26} strokeWidth={1.7} />} tag={view.tag ?? item.id} title={item.name} subtitle={view.subtitle} status={item.status} highlights={view.highlights} />
          <FactCards facts={view.facts} />
          {view.cards.map((c) => (
            <ViewCard key={c.title} kind={kind} item={item} card={c} />
          ))}
          <UsedInCard kind={kind} item={item} />
          <RecordInfoCard item={item} />
          <RecordActivity items={activity} />
          {!readOnly && (
            <section className="country-danger">
              <div>
                <b>Delete this {thing}</b>
                <small>Removes the {thing}. This can’t be undone.</small>
              </div>
              <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => askDelete(item)}>
                <Trash2 size={14} />
                Delete {thing}
              </Button>
            </section>
          )}
        </div>
      </div>
      {dialogs}
    </div>
  );
}

function ViewCard({ kind, item, card }) {
  if (card.fields) return <DetailSection title={card.title} fields={card.fields} />;
  if (card.table) return <DetailSection title={card.title}>{<BpTable {...withPills(card.table)} />}</DetailSection>;
  if (card.content) return <DetailSection title={card.title}>{card.content}</DetailSection>;
  if (card.apiTest) return <ApiTestCard item={item} />;
  if (card.skillTests) return <SkillTestsCard item={item} title={card.title} />;
  if (card.designer)
    return (
      <DetailSection title={card.title}>
        <BpDesigner blocks={item.blocks ?? []} readOnly />
      </DetailSection>
    );
  if (card.compare) return <CompareCard kind={kind} item={item} title={card.title} />;
  return null;
}

const withPills = (t) => ({ ...t, columns: t.columns.map((c) => (c.pill ? { ...c, render: (r) => <StatusPill status={r[c.key]} /> } : c)) });

function ApiTestCard({ item }) {
  const toast = useToast();
  const t = item.lastTest;
  const waiting = Boolean(item.pending);
  return (
    <DetailSection
      title="Test"
      actions={
        <Button
          block={false}
          variant="neutral"
          className="btn--sm"
          disabled={waiting}
          title={waiting ? 'A change is waiting for approval' : undefined}
          onClick={() => {
            const r = runApiTest(item.id);
            toast(r.result === 'Passed' ? `Test passed · HTTP ${r.code} in ${r.ms} ms` : `Test failed · ${r.code ? `HTTP ${r.code}` : r.response}`, r.result === 'Passed' ? undefined : { tone: 'warning' });
          }}
        >
          <FlaskConical size={14} />
          Run test
        </Button>
      }
    >
      {t ? (
        <div className="bp-testcard">
          <div className="bp-testcard__line">
            <TestResult result={t.result} />
            <span>{t.code ? `HTTP ${t.code}` : 'No response'}</span>
            <span>{t.ms} ms</span>
            <span className="muted">{formatDateTime(t.at)}</span>
          </div>
          <pre className="bp-code">{t.response}</pre>
        </div>
      ) : (
        <p className="bp-empty">Not tested yet.</p>
      )}
    </DetailSection>
  );
}

function SkillTestsCard({ item, title }) {
  const toast = useToast();
  return (
    <DetailSection
      title={title}
      actions={
        <Button
          block={false}
          variant="neutral"
          className="btn--sm"
          disabled={!item.tests.length}
          onClick={() => {
            const summary = runSkillTests(item.id);
            toast(summary, summary.startsWith('All') ? undefined : { tone: 'warning' });
          }}
        >
          <FlaskConical size={14} />
          Run all tests
        </Button>
      }
    >
      <BpTable
        empty="No tests yet."
        columns={[
          { key: 'n', label: 'Test', render: (_t, i) => <span className="muted num">{i + 1}</span> },
          { key: 'sample', label: 'Sample deal' },
          { key: 'expected', label: 'A correct result contains' },
          { key: 'result', label: 'Result', render: (t) => (t.result ? <TestResult result={t.result} /> : <span className="muted">Not run</span>) },
        ]}
        rows={item.tests}
      />
      {item.lastRun && (
        <p className="bp-testline">
          {item.tests.every((t) => t.result) && <TestSummary tests={item.tests} />}
          <span className="muted">Last run {formatDateTime(item.lastRun.at)}</span>
        </p>
      )}
    </DetailSection>
  );
}

function CompareCard({ kind, item, title }) {
  const prev = item.previous;
  const changes = bpDiff(kind, { ...item, ...prev.values }, item).filter((c) => c.field !== 'Mappings');
  const mappingsChanged = prev.values.mappings && JSON.stringify(prev.values.mappings) !== JSON.stringify(item.mappings);
  return (
    <DetailSection title={title}>
      {changes.length > 0 && (
        <ul className="approval__changes bp-compare__list">
          {changes.map((c) => (
            <li key={c.field}>
              <b>{c.field}:</b>
              <span className="approval__from">{c.from}</span>
              <ArrowRight size={12} />
              <span className="approval__to">{c.to}</span>
            </li>
          ))}
        </ul>
      )}
      {mappingsChanged && (
        <div className="bp-compare">
          <div>
            <h3>Version {prev.version}</h3>
            <BpTable {...mappingsTable(prev.values.mappings)} />
          </div>
          <div>
            <h3>
              Version {item.version} <CheckCircle2 size={13} className="bp-compare__live" />
            </h3>
            <BpTable {...mappingsTable(item.mappings)} />
          </div>
        </div>
      )}
      {!changes.length && !mappingsChanged && <p className="bp-empty">No differences.</p>}
    </DetailSection>
  );
}

/* ---------- routes (relative to /business-process) ---------- */

const ITEM_ROUTES = [
  ['queue', 'queues'],
  ['decisionRule', 'decision-rules'],
  ['transformationRule', 'transformation-rules'],
  ['checklistItem', 'checklist-items'],
  ['api', 'integrations/apis', 'integrations?tab=apis'],
  ['event', 'integrations/events', 'integrations?tab=events'],
  ['connection', 'integrations/connections', 'integrations?tab=connections'],
  ['aiSkill', 'ai-skills/skills', 'ai-skills?tab=skills'],
  ['template', 'templates/items', 'templates'],
];

/** The library's routes, for <Routes> in BusinessProcessRoutes.jsx */
export function bpLibraryRoutes() {
  return [
    ...ITEM_ROUTES.flatMap(([kind, path, listTo]) => [
      listTo ? <Route key={`${kind}-list`} path={path} element={<Navigate to={`${BP_BASE}/${listTo}`} replace />} /> : <Route key={`${kind}-list`} path={path} element={<BpLibraryListPage kind={kind} />} />,
      <Route key={`${kind}-new`} path={`${path}/new`} element={<BpLibraryNewPage key={kind} kind={kind} />} />,
      <Route key={`${kind}-view`} path={`${path}/:id`} element={<BpLibraryViewPage key={kind} kind={kind} />} />,
      <Route key={`${kind}-edit`} path={`${path}/:id/edit`} element={<BpEditRedirect kind={kind} />} />,
    ]),
    <Route key="integrations" path="integrations" element={<BpTabbedPage key="integrations" which="integrations" />} />,
    <Route key="ai-skills" path="ai-skills" element={<BpTabbedPage key="ai-skills" which="aiSkills" />} />,
    <Route key="ai-agents" path="ai-skills/agents" element={<Navigate to={`${BP_BASE}/ai-skills?tab=agents`} replace />} />,
    <Route key="ai-agent" path="ai-skills/agents/:id" element={<BpLibraryViewPage key="aiAgent" kind="aiAgent" />} />,
    <Route key="templates" path="templates" element={<BpTabbedPage key="templates" which="templates" />} />,
  ];
}
