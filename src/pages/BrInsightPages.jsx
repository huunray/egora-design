import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  CircleDot,
  FileSearch,
  Gauge,
  Lightbulb,
  OctagonX,
  Plus,
  Power,
  SearchX,
  ShieldCheck,
  Sparkles,
  TableProperties,
  Workflow,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import SearchField from '../components/SearchField.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import BrAlert from '../components/BrAlert.jsx';
import { chooseInto } from '../components/BrWhereDialog.jsx';
import BrUserSwitch from '../components/BrUserSwitch.jsx';
import { rulePath } from '../config/businessRules.js';
import {
  AUTONOMY_LEVELS,
  EXPLAIN_PREFILL,
  GUARDRAIL_EFFECTS,
  KILL_SCOPES,
  VERSION_TONES,
  activeKillSwitches,
  addGuardrail,
  aiEligibleRules,
  autonomyPrefill,
  brAlert,
  brDate,
  brStamp,
  dismissSuggestion,
  effectiveAutonomy,
  findResult,
  guardrailPrefill,
  isKilled,
  killSwitchPrefill,
  liftKillSwitch,
  openSuggestion,
  requestAutonomyChange,
  requestTerm,
  ruleName,
  setKillSwitch,
  termImpact,
  termUsageCount,
  useBrGovernance,
  useBrResults,
  useBrRules,
  useBrVocabulary,
  visibleSuggestions,
} from '../data/businessRules.js';
import './BusinessRules.css';
import './CountryPages.css';
import '../components/RecordPicker.css';
import './BrInsights.css';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// a red box at the top of a modal's body (spec §2.2)
function ModalError({ text }) {
  if (!text) return null;
  return (
    <div className="br-modal-error" role="alert">
      <XCircle size={15} />
      <span>{text}</span>
    </div>
  );
}

/* ======================================================================
 * Explain a result (§8.3)
 * ==================================================================== */

const STEP_META = {
  decision: { label: 'Decision', icon: Workflow },
  row: { label: 'Table row', icon: TableProperties },
  default: { label: 'Default row', icon: CircleDot },
  result: { label: 'Result', icon: CheckCircle2 },
};

export function BrExplainPage() {
  const [params, setParams] = useSearchParams();
  const results = useBrResults();
  const asked = params.get('q') ?? EXPLAIN_PREFILL;
  const [query, setQuery] = useState('');
  const result = useMemo(() => findResult(asked), [asked, results]); // eslint-disable-line react-hooks/exhaustive-deps
  const explain = (q) => setParams(q ? { q } : {}, { replace: true });
  // the list on the left: deal, rule and outcome only; the search narrows it (Enter on an exact ref or ID opens it)
  const needle = query.trim().toLowerCase();
  const rows = needle ? results.filter((r) => `${r.ref} ${r.id} ${r.ruleName}`.toLowerCase().includes(needle)) : results;

  return (
    <div className="br-page">
      <BrAlert />
      <PageHeader title="Explain a result" actions={<BrUserSwitch />} />
      <div className="country-split br-explain">
        <aside className="country-mini br-explain__side" aria-label="Results">
          <form
            className="country-mini__search"
            onSubmit={(e) => {
              e.preventDefault();
              const hit = findResult(query) ?? (rows.length === 1 ? rows[0] : null);
              if (hit) explain(hit.ref);
            }}
          >
            <SearchField value={query} onChange={setQuery} placeholder="Deal reference or result ID" label="Deal reference or result ID" className="picker__search" />
          </form>
          <ul className="country-mini__list">
            {rows.map((r) => {
              const current = result?.id === r.id;
              return (
                <li key={r.id}>
                  <button type="button" className={`picker__item br-explain__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => explain(r.ref)}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{r.ref}</span>
                      <span className={`br-explain__dot br-explain__dot--${r.outcome.tone}`} title={r.outcome.label} />
                    </span>
                    <span className="picker__subtitle">{r.ruleName}</span>
                  </button>
                </li>
              );
            })}
            {!rows.length && <li className="country-mini__none">No results match.</li>}
          </ul>
        </aside>
        <div className="country-main" key={result?.id ?? 'none'}>
          {result ? (
            <Explanation result={result} />
          ) : (
            <Panel>
              <EmptyState icon={SearchX} title={asked ? `No result found for "${asked}".` : 'No result picked'} description="Pick a result on the left, or search by deal reference or result ID." />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

function Explanation({ result: r }) {
  const final = r.steps.filter((s) => s.kind === 'result');
  const steps = r.steps.filter((s) => s.kind !== 'result');
  return (
    <article className="br-trace">
      <header className="br-trace__head">
        <span className={`br-trace__badge pastel-${r.outcome.tone === 'red' ? 4 : r.outcome.tone === 'amber' ? 3 : 2}`}>
          <FileSearch size={18} />
        </span>
        <div className="br-trace__title">
          <h2>
            {r.ref} <span className="br-trace__sep">·</span> <Link to={`${rulePath(r.ruleKey)}?v=${r.versionNo}`}>{r.ruleName}</Link>
          </h2>
          <p className="br-trace__meta">
            <span className="br-mono">{r.id}</span>
            <span>{r.module}</span>
            <span>Business date {brDate(r.businessDate)}</span>
            <span>Version v{r.versionNo}</span>
            <span>{r.latencyMs} ms</span>
          </p>
        </div>
        <span className={`br-pill br-pill--${r.outcome.tone} br-trace__outcome`}>{r.outcome.label}</span>
      </header>

      <div className="br-trace__body">
        <section className="br-trace__inputs" aria-label="Inputs">
          <h3 className="br-eyebrow">Inputs</h3>
          <dl className="br-kv">
            {r.inputs.map(([k, v]) => (
              <div key={k} className="br-kv__row">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="br-trace__steps" aria-label="What happened, in order">
          <h3 className="br-eyebrow">What happened, in order</h3>
          <ol className="br-steps">
            {steps.map((s, i) => {
              const meta = STEP_META[s.kind] ?? STEP_META.decision;
              const Icon = meta.icon;
              return (
                <li key={i} className={`br-step br-step--${s.kind}`}>
                  <span className="br-step__num">{i + 1}</span>
                  <div className="br-step__card">
                    <div className="br-step__top">
                      <span className="br-step__kind">
                        <Icon size={12} />
                        {meta.label}
                      </span>
                      <b>{s.name}</b>
                    </div>
                    <p>{s.text}</p>
                  </div>
                </li>
              );
            })}
            {final.map((s, i) => (
              <li key={`res-${i}`} className={`br-step br-step--result br-step--${r.outcome.tone}`}>
                <span className="br-step__num">
                  <CheckCircle2 size={14} />
                </span>
                <div className="br-step__card">
                  <div className="br-step__top">
                    <span className="br-step__kind">Result</span>
                    <b>{r.outcome.label}</b>
                  </div>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          {r.agentRun && <AgentRun run={r.agentRun} />}
        </section>
      </div>
    </article>
  );
}

function AgentRun({ run }) {
  const pct = Math.round((run.confidence ?? 0) * 100);
  const passed = /^passed/i.test(run.guardrail ?? '');
  return (
    <section className="br-agentrun" aria-label="Agent run">
      <header className="br-agentrun__head">
        <span className="br-agentrun__icon">
          <Sparkles size={14} />
        </span>
        <b>Agent run</b>
        <span className="br-agentrun__who">
          {run.agent} <span className="br-mono">{run.version}</span>
        </span>
      </header>
      <div className="br-agentrun__proposal">
        <span className="br-eyebrow">Proposal</span>
        <p>{run.proposal}</p>
        <div className="br-meter" title={`Confidence ${pct}%`}>
          <span className="br-meter__label">Confidence</span>
          <span className="br-meter__track">
            <span style={{ width: `${pct}%` }} />
          </span>
          <b>{run.confidence?.toFixed(2)}</b>
        </div>
      </div>
      <dl className="br-agentrun__facts">
        <div>
          <dt>Guardrail</dt>
          <dd className={passed ? 'br-ok' : 'br-bad'}>
            {passed ? <ShieldCheck size={13} /> : <OctagonX size={13} />}
            {run.guardrail}
          </dd>
        </div>
        <div>
          <dt>Autonomy applied</dt>
          <dd>{run.autonomy}</dd>
        </div>
        <div>
          <dt>Final outcome</dt>
          <dd>
            <b>{run.final}</b>
          </dd>
        </div>
      </dl>
      <div className="br-agentrun__why">
        <span className="br-eyebrow">Rationale</span>
        <p>{run.rationale}</p>
      </div>
      {run.evidence?.length > 0 && (
        <div className="br-agentrun__why">
          <span className="br-eyebrow">Evidence</span>
          <ul className="br-evidence">
            {run.evidence.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/* ======================================================================
 * Vocabulary (§8.4)
 * ==================================================================== */

const TYPE_LABEL = { list: 'List', number: 'Number', amount: 'Amount', date: 'Date' };
const REQUEST_PREFILL = { label: 'Counterparty country risk', type: 'list', values: 'Low, Medium, High', source: 'Static Data › Country', why: 'FX deal validation needs to warn on deals with counterparties in high-risk countries.' };

export function BrVocabularyPage() {
  const vocabulary = useBrVocabulary();
  useBrRules(); // usage counts follow the rules
  const [query, setQuery] = useState('');
  const [type, setType] = useState(ALL);
  const [impactOf, setImpactOf] = useState(null);
  const [requesting, setRequesting] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vocabulary.filter((t) => (type === ALL || TYPE_LABEL[t.type] === type) && (!q || [t.label, t.source, ...(t.values ?? [])].some((x) => String(x).toLowerCase().includes(q))));
  }, [vocabulary, query, type]);

  const columns = [
    { key: 'label', header: 'Term', sortable: true, render: (t) => <b className="br-term">{t.label}</b> },
    { key: 'type', header: 'Type', sortable: true, render: (t) => <span className={`br-type br-type--${t.type}`}>{TYPE_LABEL[t.type]}</span> },
    {
      key: 'values',
      header: 'Allowed values',
      wrap: true,
      render: (t) =>
        t.values?.length ? (
          <span className="br-chips">
            {t.values.slice(0, 5).map((v) => (
              <span key={v} className="br-valchip">
                {v}
              </span>
            ))}
            {t.values.length > 5 && <span className="br-valchip br-valchip--more">+{t.values.length - 5}</span>}
          </span>
        ) : (
          <span className="muted">Any {t.type === 'date' ? 'date' : t.type === 'amount' ? 'amount' : 'number'}</span>
        ),
    },
    { key: 'source', header: 'Supplied by', sortable: true },
    { key: 'used', header: 'Used in', sortable: true, sortValue: (t) => termUsageCount(t.id), render: (t) => <span className="num">{plural(termUsageCount(t.id), 'decision')}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (t) => <span className={`br-status br-status--${t.status === 'Active' ? 'green' : 'grey'}`}>{t.status}</span> },
    {
      key: 'impact',
      header: 'Impact',
      align: 'right',
      render: (t) => (
        <button type="button" className="br-textbtn" onClick={(e) => (e.stopPropagation(), setImpactOf(t))}>
          Impact
        </button>
      ),
    },
  ];

  return (
    <div className="br-page">
      <BrAlert />
      <PageHeader
        title="Vocabulary"
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => setRequesting(true)}>
              <Plus size={15} />
              Request a new term
            </Button>
            <BrUserSwitch />
          </>
        }
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search terms, values or source…"
          filters={[{ key: 'type', label: 'Type', allLabel: 'All', value: type, options: Object.values(TYPE_LABEL), onChange: setType }]}
        />
        <DataTable columns={columns} rows={rows} compact pageSize={16} onRowClick={setImpactOf} empty={<EmptyState icon={BookOpen} title="No matching terms" description="Try a different word, or clear the filter." />} />
      </Panel>
      <ImpactModal term={impactOf} onClose={() => setImpactOf(null)} />
      <RequestTermModal open={requesting} onClose={() => setRequesting(false)} />
    </div>
  );
}

function ImpactModal({ term, onClose }) {
  const items = term ? termImpact(term.id) : [];
  const byRule = items.reduce((acc, x) => {
    const key = `${x.ruleKey}|${x.versionNo}`;
    (acc[key] ??= { ruleKey: x.ruleKey, ruleName: x.ruleName, versionNo: x.versionNo, state: x.state, decisions: [] }).decisions.push(x.decision);
    return acc;
  }, {});
  const groups = Object.values(byRule);
  return (
    <Modal
      open={Boolean(term)}
      onClose={onClose}
      size="md"
      title={term ? `Impact of "${term.label}"` : ''}
      actions={
        <Button type="button" variant="neutral" block={false} onClick={onClose}>
          Close
        </Button>
      }
    >
      {groups.length ? (
        <>
          <div className="br-impact-note">
            <ShieldCheck size={15} />
            <span>Engineering can’t change or remove the term until these decisions are updated; publishing is blocked until then.</span>
          </div>
          <ul className="br-impact">
            {groups.map((g) => (
              <li key={`${g.ruleKey}-${g.versionNo}`} className="br-impact__rule">
                <div className="br-impact__head">
                  <Link to={`${rulePath(g.ruleKey)}?v=${g.versionNo}`} onClick={onClose}>
                    {g.ruleName}
                  </Link>
                  <span className={`br-pill br-pill--${VERSION_TONES[g.state] ?? 'grey'}`}>
                    {g.state} v{g.versionNo}
                  </span>
                  <span className="br-impact__count">{plural(g.decisions.length, 'decision')}</span>
                </div>
                <ul className="br-impact__list">
                  {g.decisions.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="br-impact-empty">No decision uses this term yet, so Engineering can change or remove it.</p>
      )}
    </Modal>
  );
}

function RequestTermModal({ open, onClose }) {
  const [draft, setDraft] = useState(REQUEST_PREFILL);
  const [error, setError] = useState('');
  const put = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const close = () => {
    setDraft(REQUEST_PREFILL);
    setError('');
    onClose();
  };
  const send = () => {
    if (!draft.label.trim()) return setError('Term is required.');
    if (!draft.source.trim()) return setError('Supplied by is required.');
    if (!draft.why.trim()) return setError('Why it’s needed is required.');
    requestTerm(draft.label.trim());
    close();
  };
  return (
    <Modal
      open={open}
      onClose={close}
      size="md"
      title="Request a new term"
      actions={
        <>
          <Button type="button" variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button type="button" block={false} onClick={send}>
            Send request
          </Button>
        </>
      }
    >
      <ModalError text={error} />
      <div className="br-form-grid">
        <TextField label="Term" required value={draft.label} onChange={put('label')} />
        <SelectField label="Type" required value={draft.type} options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))} onChange={put('type')} />
      </div>
      {draft.type === 'list' && <TextField label="Allowed values" value={draft.values} onChange={put('values')} />}
      <TextField label="Supplied by" required value={draft.source} onChange={put('source')} />
      <TextAreaField label="Why it’s needed" required rows={3} value={draft.why} onChange={put('why')} />
    </Modal>
  );
}

/* ======================================================================
 * AI governance (§8.5)
 * ==================================================================== */

const GOV_TABS = [
  { value: 'autonomy', label: 'Autonomy table', icon: Gauge },
  { value: 'guardrails', label: 'Guardrails', icon: ShieldCheck },
  { value: 'agents', label: 'Agents & kill switch', icon: Bot },
  { value: 'suggestions', label: 'Suggested decisions', icon: Lightbulb },
];
const AGENT_STATUS_TONE = { New: 'grey', 'Golden set passed': 'blue', Promoted: 'green' };
const EFFECT_TONE = { Veto: 'red', Cap: 'amber', 'Force approval': 'blue' };
const GUARD_TONE = { Approved: 'green', 'Waiting for Compliance': 'amber', Rejected: 'red' };
const killScopeText = (k) => (k.scope === 'all' ? 'All agents' : k.scope === 'rule' ? `Every agent on ${ruleName(k.target)}` : k.target);
const untilText = (ms) => {
  const d = new Date(ms);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return brStamp(iso);
};

export function BrAiGovernancePage() {
  const [params, setParams] = useSearchParams();
  const gov = useBrGovernance();
  useBrRules();
  const tab = GOV_TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'autonomy';
  const [kill, setKill] = useState(null); // the kill-switch modal's starting values
  const kills = activeKillSwitches(gov);
  const suggestions = visibleSuggestions(gov);
  const counts = { autonomy: gov.autonomy.length, guardrails: gov.guardrails.length, agents: gov.agents.length, suggestions: suggestions.length };

  const lift = (id) => {
    const res = liftKillSwitch(id);
    if (!res.ok) brAlert('error', res.error);
  };

  return (
    <div className="br-page">
      <BrAlert />
      <PageHeader
        title="AI governance"
        actions={
          <>
            <Button type="button" variant="danger" block={false} onClick={() => setKill({ ...killSwitchPrefill(), scope: 'all', target: '' })}>
              <Power size={15} />
              Drop all agents to Advise
            </Button>
            <BrUserSwitch />
          </>
        }
      />

      {kills.length > 0 && (
        <section className="br-kill" role="status" aria-label="Kill switch active">
          <span className="br-kill__icon">
            <OctagonX size={18} />
          </span>
          <div className="br-kill__body">
            <b>Kill switch active</b>
            <ul>
              {kills.map((k) => (
                <li key={k.id}>
                  <span>
                    <b>{killScopeText(k)}</b> at Advise until {untilText(k.until)} · set by {k.setBy} · {k.reason}
                  </span>
                  <button type="button" className="br-kill__lift" onClick={() => lift(k.id)}>
                    Lift
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <Panel>
        <Tabs label="AI governance" tabs={GOV_TABS.map((t) => ({ ...t, count: counts[t.value] }))} value={tab} onChange={(v) => setParams(v === 'autonomy' ? {} : { tab: v }, { replace: true })} />
        {tab === 'autonomy' && <AutonomyTab gov={gov} />}
        {tab === 'guardrails' && <GuardrailsTab gov={gov} />}
        {tab === 'agents' && <AgentsTab gov={gov} onKill={setKill} onLift={lift} />}
        {tab === 'suggestions' && <SuggestionsTab suggestions={suggestions} />}
      </Panel>

      <KillSwitchModal start={kill} gov={gov} onClose={() => setKill(null)} />
    </div>
  );
}

function AutonomyTab({ gov }) {
  const [editing, setEditing] = useState(null);
  const columns = [
    { key: 'rule', header: 'Rule', sortable: true, wrap: true, sortValue: (r) => ruleName(r.ruleKey), render: (r) => <Link className="cell-link br-rulecell" to={rulePath(r.ruleKey)}>{ruleName(r.ruleKey)}</Link> },
    { key: 'context', header: 'When', wrap: true, render: (r) => <span className="br-when">{r.context}</span> },
    {
      key: 'agent',
      header: 'Agent status',
      render: (r) => (
        <span className="br-agentcell">
          <span className={`br-pill br-pill--${AGENT_STATUS_TONE[r.agentStatus] ?? 'grey'}`}>{r.agentStatus}</span>
          <small>{r.agent}</small>
        </span>
      ),
    },
    {
      key: 'autonomy',
      header: 'Autonomy',
      sortable: true,
      render: (r) => {
        const a = effectiveAutonomy(r, gov);
        return <span className={`br-level${a.includes('kill switch') ? ' br-level--killed' : ''}`}><LevelDots value={a} />{a}</span>;
      },
    },
    { key: 'bounds', header: 'Bounds', wrap: true, render: (r) => (r.bounds ? <span className="br-bounds">{r.bounds}</span> : <span className="muted">—</span>) },
    {
      key: 'state',
      header: 'State',
      render: (r) =>
        r.pending ? (
          <span className="br-pending">
            <span className="br-pill br-pill--amber">Change pending</span>
            <small>
              <ArrowRight size={11} />
              {r.pending.autonomy}
            </small>
          </span>
        ) : (
          <span className="br-pill br-pill--green">Approved</span>
        ),
    },
    {
      key: 'edit',
      header: <span className="sr-only">Edit</span>,
      align: 'right',
      render: (r) => (
        <button type="button" className="br-textbtn" disabled={Boolean(r.pending)} onClick={() => setEditing(r)}>
          Edit
        </button>
      ),
    },
  ];
  return (
    <>
      <DataTable columns={columns} rows={gov.autonomy} compact pageSize={10} />
      <AutonomyModal row={editing} onClose={() => setEditing(null)} />
    </>
  );
}

// a tiny three-step meter for the autonomy level
function LevelDots({ value }) {
  const n = value.includes('kill switch') ? 0 : Math.max(0, AUTONOMY_LEVELS.findIndex((l) => l.value === value));
  return (
    <span className="br-dots" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <i key={i} className={i <= n ? 'on' : ''} />
      ))}
    </span>
  );
}

function AutonomyModal({ row, onClose }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [shownFor, setShownFor] = useState(null);
  if ((row?.id ?? null) !== shownFor) {
    setShownFor(row?.id ?? null);
    if (row) {
      setDraft(autonomyPrefill(row));
      setError('');
    }
  }
  const send = () => {
    const res = requestAutonomyChange(row.id, draft);
    if (!res.ok) return setError(res.error);
    onClose();
  };
  return (
    <Modal
      open={Boolean(row && draft)}
      onClose={onClose}
      size="md"
      title="Change autonomy"
      description={row ? `${ruleName(row.ruleKey)} · ${row.context} · now ${row.autonomy}` : ''}
      actions={
        <>
          <Button type="button" variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" block={false} onClick={send}>
            Send for approval
          </Button>
        </>
      }
    >
      <ModalError text={error} />
      {draft && (
        <>
          <div className="br-radios" role="radiogroup" aria-label="Autonomy">
            {AUTONOMY_LEVELS.map((l, i) => (
              <label key={l.value} className={`br-radio${draft.autonomy === l.value ? ' is-on' : ''}`}>
                <input type="radio" name="autonomy" checked={draft.autonomy === l.value} onChange={() => setDraft((d) => ({ autonomy: l.value, bounds: l.value === 'Act within bounds' ? d.bounds || autonomyPrefill({ ...row, autonomy: 'Act with approval' }).bounds : '' }))} />
                <span className="br-radio__dots">
                  <LevelDots value={AUTONOMY_LEVELS[i].value} />
                </span>
                <span className="br-radio__text">
                  <b>{l.value}</b>
                  <small>{l.help}</small>
                </span>
              </label>
            ))}
          </div>
          {draft.autonomy === 'Act within bounds' && <TextField label="Bounds" required value={draft.bounds} onChange={(e) => setDraft((d) => ({ ...d, bounds: e.target.value }))} />}
        </>
      )}
    </Modal>
  );
}

function GuardrailsTab({ gov }) {
  const [adding, setAdding] = useState(false);
  const columns = [
    { key: 'rule', header: 'Rule', sortable: true, sortValue: (g) => ruleName(g.ruleKey), render: (g) => <Link className="cell-link" to={rulePath(g.ruleKey)}>{ruleName(g.ruleKey)}</Link> },
    { key: 'text', header: 'Guardrail', wrap: true, render: (g) => <span className="br-guard">{g.text}</span> },
    { key: 'effect', header: 'Effect', sortable: true, render: (g) => <span className={`br-pill br-pill--${EFFECT_TONE[g.effect] ?? 'grey'}`}>{g.effect}</span> },
    { key: 'state', header: 'State', sortable: true, render: (g) => <span className={`br-status br-status--${GUARD_TONE[g.state] ?? 'grey'}`}>{g.state}</span> },
  ];
  return (
    <>
      <div className="br-tabbar">
        <button type="button" className="kv__add" onClick={() => setAdding(true)}>
          <Plus size={14} />
          Guardrail
        </button>
      </div>
      <DataTable columns={columns} rows={gov.guardrails} compact pageSize={10} />
      <GuardrailModal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

function GuardrailModal({ open, onClose }) {
  const [draft, setDraft] = useState(guardrailPrefill);
  const [error, setError] = useState('');
  const close = () => {
    setDraft(guardrailPrefill());
    setError('');
    onClose();
  };
  const send = () => {
    const res = addGuardrail(draft);
    if (!res.ok) return setError(res.error);
    close();
  };
  const put = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  return (
    <Modal
      open={open}
      onClose={close}
      size="md"
      icon={ShieldCheck}
      title="New guardrail"
      actions={
        <>
          <Button type="button" variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button type="button" block={false} onClick={send}>
            Send to Compliance
          </Button>
        </>
      }
    >
      <ModalError text={error} />
      <div className="br-form-grid">
        <SelectField label="Rule" required value={draft.ruleKey} options={aiEligibleRules().map((r) => ({ value: r.key, label: r.name }))} onChange={put('ruleKey')} />
        <SelectField label="Effect" required value={draft.effect} options={GUARDRAIL_EFFECTS} onChange={put('effect')} />
      </div>
      <TextAreaField label="Guardrail" required rows={3} value={draft.text} onChange={put('text')} />
    </Modal>
  );
}

function AgentsTab({ gov, onKill, onLift }) {
  const kills = activeKillSwitches(gov);
  const columns = [
    {
      key: 'name',
      header: 'Agent',
      sortable: true,
      render: (a) => (
        <span className="br-agentname">
          <span className="br-agentname__icon">
            <Bot size={14} />
          </span>
          <b>{a.name}</b>
        </span>
      ),
    },
    {
      key: 'rules',
      header: 'Rules',
      wrap: true,
      render: (a) => (
        <span className="br-chips">
          {a.rules.map((k) => (
            <Link key={k} to={rulePath(k)} className="br-valchip br-valchip--link">
              {ruleName(k)}
            </Link>
          ))}
        </span>
      ),
    },
    { key: 'version', header: 'Version', render: (a) => <span className="br-mono br-mono--ink">{a.version}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (a) => <span className={`br-status br-status--${a.status === 'Active' ? 'green' : 'blue'}`}>{a.status}</span> },
    { key: 'acceptedPct', header: 'Accepted', sortable: true, render: (a) => <PctBar value={a.acceptedPct} tone="green" /> },
    { key: 'overriddenPct', header: 'Overridden', sortable: true, render: (a) => <PctBar value={a.overriddenPct} tone="amber" /> },
    {
      key: 'actingAs',
      header: 'Acting as',
      render: (a) => {
        const killed = a.rules.some((k) => isKilled(k, a.name, gov));
        return killed ? <span className="br-level br-level--killed">Advise (kill switch)</span> : <span className="br-level">{a.actingAs}</span>;
      },
    },
    {
      key: 'kill',
      header: 'Kill switch',
      align: 'right',
      render: (a) => {
        const own = kills.find((k) => k.scope === 'agent' && k.target === a.name);
        return own ? (
          <span className="br-killcell">
            <span className="br-pill br-pill--red">Active</span>
            <button type="button" className="br-textbtn" onClick={() => onLift(own.id)}>
              Lift
            </button>
          </span>
        ) : (
          <button type="button" className="br-killbtn" onClick={() => onKill({ ...killSwitchPrefill(), scope: 'agent', target: a.name })}>
            <Power size={12} />
            Kill switch
          </button>
        );
      },
    },
  ];
  return <DataTable columns={columns} rows={gov.agents} compact pageSize={10} />;
}

function PctBar({ value, tone }) {
  return (
    <span className={`br-pct br-pct--${tone}`}>
      <span className="br-pct__track">
        <span style={{ width: `${value}%` }} />
      </span>
      <b className="num">{value}%</b>
    </span>
  );
}

function KillSwitchModal({ start, gov, onClose }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [shownFor, setShownFor] = useState(null);
  if (start !== shownFor) {
    setShownFor(start);
    if (start) {
      setDraft({ ...start, hours: String(start.hours) });
      setError('');
    }
  }
  const put = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const setScope = (e) => {
    const scope = e.target.value;
    setDraft((d) => ({ ...d, scope, target: scope === 'all' ? '' : scope === 'rule' ? aiEligibleRules()[0]?.key ?? '' : gov.agents[0]?.name ?? '' }));
  };
  const send = () => {
    const res = setKillSwitch({ ...draft, hours: Number(String(draft.hours).trim() === '' ? NaN : draft.hours) });
    if (!res.ok) return setError(res.error);
    onClose();
  };
  return (
    <Modal
      open={Boolean(start && draft)}
      onClose={onClose}
      size="md"
      icon={Power}
      title="Use the kill switch"
      actions={
        <>
          <Button type="button" variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" variant="danger" block={false} onClick={send}>
            Drop to Advise
          </Button>
        </>
      }
    >
      <ModalError text={error} />
      {draft && (
        <>
          <div className="br-form-grid">
            <SelectField label="Scope" required value={draft.scope} options={KILL_SCOPES} onChange={setScope} />
            {draft.scope === 'agent' && <SelectField label="Agent" required value={draft.target} options={gov.agents.map((a) => a.name)} onChange={put('target')} />}
            {draft.scope === 'rule' && <SelectField label="Rule" required value={draft.target} options={aiEligibleRules().map((r) => ({ value: r.key, label: r.name }))} onChange={put('target')} />}
          </div>
          <TextField label="Hours" required type="number" min={1} max={72} inputMode="numeric" value={draft.hours} onChange={put('hours')} />
          <TextAreaField label="Reason" required rows={3} value={draft.reason} onChange={put('reason')} />
        </>
      )}
    </Modal>
  );
}

function SuggestionsTab({ suggestions }) {
  const navigate = useNavigate();
  const open = async (s) => {
    const into = await chooseInto(s.ruleKey);
    if (!into) return;
    if (into.error) return brAlert('error', into.error);
    const res = openSuggestion(s.id, null, { into });
    if (!res.ok) return brAlert('error', res.error);
    navigate(`${rulePath(res.key)}?v=${res.versionNo}&d=${res.decisionId}`);
  };
  if (!suggestions.length) return <EmptyState icon={Lightbulb} title="No suggestions right now" description="Agents suggest decisions when they see the same correction made again and again." />;
  return (
    <div className="br-suggest">
      {suggestions.map((s, i) => (
        <article key={s.id} className="br-suggest__card">
          <header>
            <span className={`br-suggest__icon pastel-${(i % 5) + 1}`}>
              <Lightbulb size={15} />
            </span>
            <div>
              <h3>{s.title}</h3>
              <Link to={rulePath(s.ruleKey)} className="br-suggest__rule">
                {ruleName(s.ruleKey)}
              </Link>
            </div>
          </header>
          <div className="br-suggest__plain">
            <span className="br-eyebrow">Proposed decision</span>
            <p>{s.plain}</p>
          </div>
          <p className="br-suggest__evidence">
            <Sparkles size={13} />
            {s.evidence}
          </p>
          <footer>
            <button type="button" className="br-textbtn br-textbtn--muted" onClick={() => dismissSuggestion(s.id)}>
              Dismiss
            </button>
            <Button type="button" block={false} className="br-btn-sm" onClick={() => open(s)}>
              Open as draft decision
            </Button>
          </footer>
        </article>
      ))}
    </div>
  );
}
