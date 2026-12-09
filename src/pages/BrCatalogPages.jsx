import { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  GitBranch,
  Inbox,
  Layers,
  LayoutTemplate,
  Library,
  ListChecks,
  MoreVertical,
  Plus,
  SearchX,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FactCards from '../components/FactCard.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import BrAlert from '../components/BrAlert.jsx';
import BrUserSwitch from '../components/BrUserSwitch.jsx';
import BrDecisionEditor from '../components/BrDecisionEditor.jsx';
import { BR_APPROVALS, BR_BASE, BR_USE_CASES, approvalPath, decisionViewPath, rulePath, ruleSummaryPath } from '../config/businessRules.js';
import {
  APPROVAL_KINDS,
  APPROVAL_STATUSES,
  DOMAINS,
  MODULES,
  OWNERS,
  REJECT_REASON_PREFILL,
  TIERS,
  TIER_NOTE,
  VERSION_TONES,
  approve,
  markSeen,
  BUSINESS_DATE,
  isLocked,
  ruleStatus,
  RULE_STATUSES,
  brDate,
  brStamp,
  brStats,
  changesOf,
  createRule,
  decisionCount,
  decisionTags,
  defaultVersionNo,
  deleteTemplate,
  exprOf,
  findBrRule,
  formOf,
  inProgressVersion,
  liveVersion,
  monitoringOf,
  newRulePrefill,
  ruleKeyFor,
  moduleSample,
  outputsText,
  plainOf,
  productOf,
  reject,
  ruleHealth,
  rulesByDomain,
  templateInstancePrefill,
  templateUsage,
  applyTemplate,
  termsForRule,
  testsSummary,
  useBrApprovals,
  useBrGovernance,
  useBrRule,
  useBrRules,
  useBrTemplates,
  useBrUser,
  useBrVocabulary,
  versionLabel,
  versionOf,
  waitingCount,
  whereUsed,
  brAlert,
  findTemplate,
  ruleInfoOf,
  updateRuleInfo,
} from '../data/businessRules.js';
import './BusinessRules.css';
import { BrChangeList, reviewData } from '../components/BrChanges.jsx';
import { UseCasePicker } from './BrUseCasesPage.jsx';
import { chooseInto, targetForChange } from '../components/BrWhereDialog.jsx';
import './BrScreens.css';

/*
 * Configuration › Business Rules: the Rules catalog (§4), Rule summary (§6.1), Decision view (§6.2),
 * Templates (§8.1) and Approvals + Review (§8.2). The rule workspace lives in BrWorkspacePage.jsx.
 */

/* ---------- shared bits ---------- */

export function Shell({ title, backTo, actions, children, className = '' }) {
  return (
    <div className={`br-page ${className}`}>
      <BrAlert />
      <PageHeader
        title={title}
        backTo={backTo}
        actions={
          <>
            {actions}
            <BrUserSwitch />
          </>
        }
      />
      {children}
    </div>
  );
}

const TIER_TONE = { 1: 'grey', 2: 'blue', 3: 'amber' };
const TierPill = ({ tier }) => <span className={`br-pill br-pill--${TIER_TONE[tier] ?? 'grey'}`}>T{tier}</span>;
const VersionPill = ({ v }) => (v ? <span className={`br-pill br-pill--${VERSION_TONES[v.state] ?? 'grey'}`}>{versionLabel(v)}</span> : null);
const Chips = ({ chips }) => (
  <span className="br-chips">
    {chips.map((c) => (
      <span key={c.label} className={`br-pill br-pill--${c.tone}`}>
        {c.label}
      </span>
    ))}
  </span>
);
// the rule's place in the approval process; a rejected rule shows who rejected it and why
function RuleStatus({ rule }) {
  const st = ruleStatus(rule);
  const [open, setOpen] = useState(false);
  return (
    <span className="brs-status" onClick={(e) => e.stopPropagation()}>
      <span className={`br-pill br-pill--${st.tone}`} title={st.reason ? `Rejected by ${st.by}: ${st.reason}` : undefined}>
        {st.label}
      </span>
      {st.reason && (
        <>
          <button type="button" className="brs-status__link" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            Reason
          </button>
          {open && (
            <span className="brs-status__pop" role="dialog" aria-label="Reason for rejection">
              <b>
                Rejected by {st.by} · {brStamp(st.at)}
              </b>
              {st.reason}
            </span>
          )}
        </>
      )}
    </span>
  );
}

const STATUS_TONE = { Waiting: 'amber', Approved: 'green', Rejected: 'red', Withdrawn: 'grey', Superseded: 'grey' };
const StatusText = ({ status }) => <span className={`br-pill br-pill--${STATUS_TONE[status] ?? 'grey'}`}>{status}</span>;

// the red box at the top of a modal's body (§2.2)
export const ModalError = ({ error }) =>
  error ? (
    <div className="brs-modal-error" role="alert">
      <XCircle size={15} />
      <span>{error}</span>
    </div>
  ) : null;

const RowMenu = ({ label, items }) => (
  <span onClick={(e) => e.stopPropagation()}>
    <Menu label={label} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={items} />
  </span>
);

// a definition list of facts: [[label, value]]
const Facts = ({ rows }) => (
  <dl className="brs-facts">
    {rows.map(([k, v]) => (
      <div key={k} className="brs-facts__row">
        <dt>{k}</dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
);

function NotFound({ what, backTo }) {
  return (
    <Shell title={what} backTo={backTo}>
      <Panel>
        <EmptyState icon={SearchX} title={`${what} not found`} description="It may have been removed. Go back and pick another." />
      </Panel>
    </Shell>
  );
}

/* ======================================================================
 * Rules catalog (§4)
 * ==================================================================== */

export function BrCatalogPage() {
  const navigate = useNavigate();
  const rules = useBrRules();
  useBrApprovals();
  useBrGovernance();
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState(ALL);
  const [tier, setTier] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [creating, setCreating] = useState(false);
  const [picking, setPicking] = useState(false); // the use case pop-up
  const stats = brStats();

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const shown = rules.filter(
      (r) => (domain === ALL || r.domain === domain) && (tier === ALL || String(r.tier) === tier) && (status === ALL || ruleStatus(r).label === status) && (!q || r.name.toLowerCase().includes(q) || r.key.includes(q))
    );
    return rulesByDomain(shown);
  }, [rules, query, domain, tier, status]);
  const shownCount = groups.reduce((n, g) => n + g.rules.length, 0);

  return (
    <Shell
      title={
        <>
          Business Rules <span className="brs-count">{rules.length} rules</span>
        </>
      }
      actions={
        <>
          <Button variant="outline" block={false} className="brs-uc-btn" onClick={() => setPicking(true)}>
            <Library size={15} /> Start from a use case
          </Button>
          <Button block={false} onClick={() => setCreating(true)}>
            <Plus size={16} /> New rule
          </Button>
        </>
      }
    >
      <FactCards
        facts={[
          { label: 'Rules', value: stats.rules, icon: ListChecks, tone: 'purple' },
          { label: 'Waiting for approval', value: stats.waiting, icon: ClipboardCheck, tone: 'blue' },
          { label: 'Need attention', value: stats.attention, icon: AlertTriangle, tone: 'amber' },
          { label: 'AI-eligible', value: stats.aiEligible, icon: Sparkles, tone: 'green' },
        ]}
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by rule name or key…"
          filters={[
            { key: 'domain', label: 'Domain', allLabel: 'All', value: domain, options: DOMAINS, onChange: setDomain },
            { key: 'tier', label: 'Tier', allLabel: 'All', value: tier, options: TIERS.map((t) => ({ value: String(t.value), label: t.label })), onChange: setTier },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: RULE_STATUSES, onChange: setStatus },
          ]}
        />
        <div className="table-wrap">
          <table className="table table--compact brs-catalog">
            <thead>
              <tr>
                <th>Rule</th>
                <th>Module</th>
                <th>Tier</th>
                <th className="align-right">Decisions</th>
                <th>Live version</th>
                <th>Status</th>
                <th className="align-right">Evaluations (30d)</th>
                <th>Health</th>
                <th>Owner</th>
                <th className="align-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shownCount === 0 && (
                <tr>
                  <td colSpan={10} className="table__empty">
                    <EmptyState icon={SearchX} title="No matching rules" description="Try a different name or key, or clear the filters." />
                  </td>
                </tr>
              )}
              {groups.map((g) => [
                <tr key={`g-${g.domain}`} className="brs-group-row">
                  <td colSpan={10}>
                    {g.domain} <span>· {g.rules.length}</span>
                  </td>
                </tr>,
                ...g.rules.map((r) => {
                  const live = liveVersion(r);
                  const shown = inProgressVersion(r) ?? live;
                  return (
                    <tr key={r.key} className="is-clickable" onClick={() => navigate(rulePath(r.key))}>
                      <td>
                        <Link to={rulePath(r.key)} className="brs-rule-cell" onClick={(e) => e.stopPropagation()}>
                          <b>{r.name}</b>
                          <span className="br-mono">{r.key}</span>
                        </Link>
                      </td>
                      <td className="wrap brs-muted-cell">{r.module}</td>
                      <td>
                        <TierPill tier={r.tier} />
                      </td>
                      <td className="align-right num">{decisionCount(shown)}</td>
                      <td>
                        {live ? (
                          <span className="brs-two-line">
                            <b>v{live.no}</b>
                            <small>{live.effective > BUSINESS_DATE ? 'from' : 'since'} {brDate(live.effective)}</small>
                          </span>
                        ) : (
                          <span className="muted">Not live yet</span>
                        )}
                      </td>
                      <td>
                        <RuleStatus rule={r} />
                      </td>
                      <td className="align-right num">{(r.evaluations30d ?? 0).toLocaleString('en-US')}</td>
                      <td className="wrap">
                        <Chips chips={ruleHealth(r)} />
                      </td>
                      <td className="wrap brs-muted-cell">{r.owner}</td>
                      <td className="align-right">
                        <RowMenu
                          label={`Actions for ${r.name}`}
                          items={[
                            { label: 'View rule', icon: GitBranch, onClick: () => navigate(rulePath(r.key)) },
                            ...(isLocked(r) ? [] : [{ label: 'Add decision', icon: Plus, onClick: () => navigate(`${rulePath(r.key)}?add=1`) }]),
                            { label: 'Rule summary', icon: BookOpen, onClick: () => navigate(ruleSummaryPath(r.key)) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                }),
              ])}
            </tbody>
          </table>
        </div>
      </Panel>
      {creating && <NewRuleModal onClose={() => setCreating(false)} />}
      <UseCasePicker open={picking} onClose={() => setPicking(false)} />
    </Shell>
  );
}

// `initial`: a prefilled form (e.g. from a use case); `onCreate(form)` → { ok, error } replaces the plain createRule.
// `rule`: edit that rule's basic information instead (the rule workspace's Basic information button) — the key stays
// fixed, Save writes it back, and `readOnly` shows it without Save while the rule is locked or for a non-author.
export function NewRuleModal({ onClose, initial, onCreate, title = 'New rule', lead = null, rule = null, readOnly = false }) {
  const navigate = useNavigate();
  const editing = Boolean(rule);
  const [form, setForm] = useState(() => (editing ? ruleInfoOf(rule) : initial ? { ...initial, outputs: typeof initial.outputs === 'string' ? initial.outputs : outputsText(initial.outputs) } : newRulePrefill()));
  const [error, setError] = useState(null);
  // the rule key follows the name (and the calling module) and can't be typed
  const put = (k) => (e) =>
    setForm((f) => {
      const next = { ...f, [k]: e.target.value };
      // a new calling module brings its own sample, as long as the sample text hasn't been changed by hand
      if (k === 'module' && !editing) {
        const was = moduleSample(f.module);
        const now = moduleSample(next.module);
        const untouched = !was || ['domain', 'question', 'outputs'].every((x) => f[x] === was[x]);
        if (now && untouched) Object.assign(next, { name: now.name, domain: now.domain, question: now.question, outputs: now.outputs });
      }
      if (!editing && (k === 'name' || k === 'module')) next.key = ruleKeyFor(next.name, next.module);
      return next;
    });
  const create = () => {
    if (editing) {
      const res = updateRuleInfo(rule.key, form);
      if (!res.ok) return setError(res.error);
      return onClose();
    }
    if (onCreate) {
      const res = onCreate(form);
      if (res && !res.ok) setError(res.error);
      return;
    }
    const res = createRule(form);
    if (!res.ok) return setError(res.error);
    onClose();
    // straight to Decisions: Tier 3 hands the build to the AI, the others open on a first decision ready to fill
    navigate(`${rulePath(res.key)}?tab=decisions&${Number(form.tier) === 3 ? 'auto=1' : 'add=1'}`);
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={editing ? 'Basic information' : title}
      actions={
        readOnly ? (
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            <Button variant="neutral" block={false} onClick={onClose}>
              Cancel
            </Button>
            <Button block={false} onClick={create}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </>
        )
      }
    >
      <ModalError error={error} />
      {lead}
      <fieldset className="brs-form-grid brs-fieldset" disabled={readOnly}>
        <TextField label="Rule name" required value={form.name} onChange={put('name')} />
        <TextField label="Rule key" required value={form.key} disabled readOnly tabIndex={-1} />
        <SelectField label="Domain (category)" required options={DOMAINS} value={form.domain} onChange={put('domain')} />
        <SelectField label="Calling module" required options={MODULES} value={form.module} onChange={put('module')} />
        <div className="brs-form-grid__wide">
          <TextAreaField label="The question it answers" required rows={2} value={form.question} onChange={put('question')} />
        </div>
        <div className="brs-form-grid__wide">
          <TextField label="Outputs" required value={form.outputs} onChange={put('outputs')} />
        </div>
        <SelectField label="Default tier" required options={TIERS.map((t) => ({ value: String(t.value), label: `${t.label} · ${t.help}` }))} value={String(form.tier)} onChange={(e) => setForm((f) => ({ ...f, tier: Number(e.target.value) }))} />
        <SelectField label="Business owner" required options={OWNERS} value={form.owner} onChange={put('owner')} />
        {Number(form.tier) > 1 && (
          <div className="brs-form-grid__wide brs-note">
            <Sparkles size={14} />
            {TIER_NOTE}
          </div>
        )}
      </fieldset>
    </Modal>
  );
}

/* ======================================================================
 * Rule summary (§6.1)
 * ==================================================================== */

export function BrRuleSummaryPage() {
  const { key } = useParams();
  const navigate = useNavigate();
  const rule = useBrRule(key);
  useBrApprovals();
  if (!rule) return <NotFound what="Rule" backTo={BR_BASE} />;
  const live = liveVersion(rule);
  const shown = versionOf(rule, defaultVersionNo(rule));
  const used = whereUsed(rule);
  const terms = termsForRule(rule);
  const health = ruleHealth(rule);
  const tests = shown?.tests.length ? testsSummary(rule, shown) : null;
  const decisionRows = [
    ...(shown?.decisions ?? []).map((d) => ({ id: d.id, d })),
    ...(shown?.table ? [{ id: '__table', table: shown.table }] : []),
  ];

  return (
    <Shell
      title={rule.name}
      backTo={BR_BASE}
      actions={
        <>
          <Button variant="outline" block={false} onClick={() => navigate(`${rulePath(key)}?add=1`)}>
            <Plus size={16} /> New decision
          </Button>
          <Button block={false} onClick={() => navigate(rulePath(key))}>
            Open decision workspace
          </Button>
        </>
      }
    >
      <div className="brs-hero">
        <TierPill tier={rule.tier} />
        <span className="brs-keychip br-mono">{rule.key}</span>
        <span className="brs-hero__q">{rule.question}</span>
      </div>
      <FactCards
        facts={[
          { label: 'Decisions', value: decisionCount(shown), icon: Layers, tone: 'purple' },
          { label: 'Live version', value: live ? `v${live.no}` : '—', icon: CheckCircle2, tone: 'green' },
          { label: 'Evaluations (30d)', value: (rule.evaluations30d ?? 0).toLocaleString('en-US'), icon: Activity, tone: 'blue' },
          { label: 'Tests', value: tests ? `${tests.passing}/${tests.total}` : '—', icon: FileCheck2, tone: 'amber' },
        ]}
      />
      <div className="brs-cols">
        <div className="brs-cols__main">
          <Panel title="About this rule">
            <Facts
              rows={[
                ['Key', <span className="br-mono">{rule.key}</span>],
                ['Domain', rule.domain],
                ['Calling module', rule.module],
                ['The question it answers', rule.question],
                ['Outputs', outputsText(rule.outputs)],
                ['Default tier', TIERS.find((t) => t.value === rule.tier)?.label ?? `Tier ${rule.tier}`],
                ['Business owner', rule.owner],
                ['Health', <Chips chips={health} />],
              ]}
            />
          </Panel>
          <Panel
            title="Decisions in this rule"
            count={decisionRows.length}
            actions={
              <button type="button" className="kv__add" onClick={() => navigate(`${rulePath(key)}?add=1`)}>
                <Plus size={14} /> Add decision
              </button>
            }
          >
            <DataTable
              compact
              rows={decisionRows}
              onRowClick={(r) => (r.d ? navigate(decisionViewPath(key, r.d.id)) : navigate(`${rulePath(key)}?tab=table`))}
              empty={<EmptyState icon={Inbox} title="No decisions yet" description="No decisions in this rule yet. Press + Add decision to add the first one." />}
              columns={[
                { key: 'sn', header: 'S/N', width: 48, render: (_r, i) => <span className="muted num">{i + 1}</span> },
                {
                  key: 'name',
                  header: 'Decision',
                  wrap: true,
                  render: (r) =>
                    r.d ? (
                      <span className="brs-dec-cell">
                        <Link to={decisionViewPath(key, r.d.id)} className="cell-link" onClick={(e) => e.stopPropagation()}>
                          <b>{r.d.name}</b>
                        </Link>
                        <span className="brs-dec-cell__desc">{r.d.description}</span>
                        <span className="br-mono brs-dec-cell__expr">{exprOf(r.d)}</span>
                      </span>
                    ) : (
                      <span className="brs-dec-cell">
                        <b>{r.table.name} (decision table)</b>
                        <span className="brs-dec-cell__desc">
                          {r.table.rows.length} rows · hit policy {r.table.hitPolicy}
                        </span>
                      </span>
                    ),
                },
                { key: 'product', header: 'Product', render: (r) => (r.d ? productOf(r.d) : '—') },
                { key: 'form', header: 'Form', render: (r) => (r.d ? formOf(r.d) : 'Decision table') },
                { key: 'effective', header: 'Effective', render: (r) => (r.d ? brDate(r.d.effective) : brDate(shown?.effective)) },
                { key: 'status', header: 'Status', render: (r) => <DecisionStatus rule={rule} version={shown} decision={r.d} /> },
                {
                  key: 'actions',
                  header: <span className="sr-only">Actions</span>,
                  width: 36,
                  align: 'right',
                  render: (r) =>
                    r.d && (
                      <RowMenu
                        label={`Actions for ${r.d.name}`}
                        items={[
                          { label: 'View', icon: BookOpen, onClick: () => navigate(decisionViewPath(key, r.d.id)) },
                          { label: 'Edit', icon: GitBranch, onClick: () => editDecision(navigate, key, r.d.id) },
                        ]}
                      />
                    ),
                },
              ]}
            />
          </Panel>
        </div>
        <aside className="brs-cols__side">
          <Panel title="Versions">
            <ul className="brs-vlist">
              {[...rule.versions]
                .sort((a, b) => b.no - a.no)
                .map((v) => (
                  <li key={v.no}>
                    <Link to={`${rulePath(key)}?v=${v.no}`} className="brs-vlist__row">
                      <VersionPill v={v} />
                      <span className="brs-vlist__meta">
                        {v.state === 'Live' || v.state === 'Retired' ? `Effective ${brDate(v.effective)}` : `By ${v.author}`}
                        {v.note ? ` · ${v.note}` : ''}
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
          </Panel>
          <Panel title="Where it’s used">
            <p className="brs-side-text">{used.text || `Called by ${rule.module}.`}</p>
            {used.books.some((b) => b.books.length) && (
              <ul className="brs-books">
                {used.books
                  .filter((b) => b.books.length)
                  .map((b) => (
                    <li key={b.decisionId}>
                      <b className="br-mono">{b.decisionName}</b>
                      <span>{b.books.map((x) => x.name).join(', ')}</span>
                    </li>
                  ))}
              </ul>
            )}
          </Panel>
          <Panel title="Fields its decisions can use" count={terms.length}>
            <ul className="brs-terms">
              {terms.map((t) => (
                <li key={t.id}>
                  <span>{t.label}</span>
                  <small>{t.type === 'list' ? 'List' : t.type[0].toUpperCase() + t.type.slice(1)}</small>
                </li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>
    </Shell>
  );
}

function DecisionStatus({ rule, version, decision }) {
  if (!version) return null;
  const tags = decision ? decisionTags(rule, version, decision) : [];
  if (tags.includes('new')) return <span className="br-pill br-pill--purple">New in v{version.no}</span>;
  if (tags.includes('edited')) return <span className="br-pill br-pill--amber">Edited in v{version.no}</span>;
  if (decision && decision.enabled === false) return <span className="br-pill br-pill--grey">Off</span>;
  const live = liveVersion(rule);
  return live ? <span className="br-pill br-pill--green">Live</span> : <VersionPill v={version} />;
}

// Edit: opens (or starts) the rule's draft with the decision selected
async function editDecision(navigate, key, decisionId) {
  const res = await targetForChange(key, null);
  if (!res.ok) return res.cancelled ? null : brAlert('error', res.error);
  navigate(`${rulePath(key)}?v=${res.no}&d=${decisionId}`);
}

/* ======================================================================
 * Decision view (§6.2)
 * ==================================================================== */

export function BrDecisionViewPage() {
  const { key, id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const rule = useBrRule(key);
  const vocabulary = useBrVocabulary();
  if (!rule) return <NotFound what="Rule" backTo={BR_BASE} />;
  // the asked version, else the one the workspace shows by default, else any version holding it (newest first)
  const order = [versionOf(rule, params.get('v')), versionOf(rule, defaultVersionNo(rule)), liveVersion(rule), ...[...rule.versions].sort((a, b) => b.no - a.no)].filter(Boolean);
  const version = order.find((v) => v.decisions.some((d) => d.id === id));
  const decision = version?.decisions.find((d) => d.id === id);
  if (!decision) return <NotFound what="Decision" backTo={ruleSummaryPath(key)} />;
  const holding = [...rule.versions].sort((a, b) => b.no - a.no).filter((v) => v.decisions.some((d) => d.id === id));
  const used = whereUsed(rule);
  const books = used.books.find((b) => b.decisionId === id)?.books ?? [];

  return (
    <Shell
      title={decision.name}
      backTo={ruleSummaryPath(key)}
      className="brs-dv"
      actions={
        <>
          {version.state !== 'Retired' && (
            <Button variant="outline" block={false} onClick={() => editDecision(navigate, key, id)}>
              Edit decision
            </Button>
          )}
          <Button block={false} onClick={() => navigate(`${rulePath(key)}?v=${version.no}&d=${id}`)}>
            View rule
          </Button>
        </>
      }
    >
      <div className="brs-hero">
        <VersionPill v={version} />
        <span className="brs-hero__q">
          In <Link to={rulePath(key)}>{rule.name}</Link> · {decision.description}
        </span>
      </div>
      <div className="brs-cols">
        <div className="brs-cols__main">
          <Panel title="Decision logic" className="brs-dv__logic">
            <BrDecisionEditor decision={decision} rule={rule} vocabulary={vocabulary} readOnly />
            <div className="brs-expr">
              <span className="brs-expr__label">Decision expression</span>
              <code className="br-mono">{exprOf(decision)}</code>
            </div>
          </Panel>
        </div>
        <aside className="brs-cols__side">
          <Panel title="Details">
            <Facts
              rows={[
                ['Rule', <Link to={rulePath(key)}>{rule.name}</Link>],
                ['Version', versionLabel(version)],
                ['Effective from', brDate(decision.effective)],
                ['Priority', decision.priority ?? '—'],
                ['Form', formOf(decision)],
                ['Product', productOf(decision)],
              ]}
            />
          </Panel>
          <Panel title="Where it’s used">
            <p className="brs-side-text">{books.length ? `Attached on ${books.map((b) => b.name).join(', ')}.` : used.text || `Called by ${rule.module}.`}</p>
          </Panel>
          <Panel title="History">
            <ul className="brs-vlist">
              {holding.map((v) => (
                <li key={v.no}>
                  <Link to={`${decisionViewPath(key, id)}?v=${v.no}`} className={`brs-vlist__row${v.no === version.no ? ' is-current' : ''}`}>
                    <VersionPill v={v} />
                    <span className="brs-vlist__meta">
                      {v.author ? `By ${v.author}` : ''}
                      {v.approver ? ` · approved by ${v.approver}` : ''}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>
    </Shell>
  );
}

/* ======================================================================
 * Templates (§8.1)
 * ==================================================================== */

export function BrTemplatesTab({ choosing, setChoosing }) {
  const navigate = useNavigate();
  const templates = useBrTemplates();
  const rules = useBrRules();
  const [query, setQuery] = useState('');
  const [using, setUsing] = useState(null);
  const rows = templates.filter((t) => !query.trim() || [t.name, t.description, findBrRule(t.ruleKey)?.name].some((x) => String(x ?? '').toLowerCase().includes(query.trim().toLowerCase())));

  return (
    <>
      <div className="brs-tpl">
        <TableToolbar search={query} onSearch={setQuery} searchPlaceholder="Search templates…" />
        <DataTable
          compact
          rows={rows}
          onRowClick={(t) => setUsing(t.id)}
          empty={<EmptyState icon={LayoutTemplate} title="No templates" description="Save a decision as a template from the rule workspace." />}
          columns={[
            {
              key: 'name',
              header: 'Template',
              wrap: true,
              render: (t) => (
                <span className="brs-dec-cell">
                  <b>{t.name}</b>
                  <span className="brs-dec-cell__desc">{t.description}</span>
                </span>
              ),
            },
            { key: 'rule', header: 'For rule', render: (t) => <Link to={rulePath(t.ruleKey)} className="cell-link" onClick={(e) => e.stopPropagation()}>{findBrRule(t.ruleKey)?.name ?? t.ruleKey}</Link> },
            {
              key: 'blanks',
              header: 'Blanks you fill in',
              wrap: true,
              render: (t) => (
                <span className="br-chips">
                  {t.blanks.map((b) => (
                    <span key={b.key} className="brs-blank">
                      {b.label}
                    </span>
                  ))}
                </span>
              ),
            },
            { key: 'used', header: 'Used by', align: 'right', render: (t) => <span className="num">{templateUsage(t.id)} decisions</span> },
            { key: 'createdAt', header: 'Created', render: (t) => brDate(t.createdAt) },
            {
              key: 'actions',
              header: <span className="sr-only">Actions</span>,
              width: 36,
              align: 'right',
              render: (t) => (
                <RowMenu
                  label={`Actions for ${t.name}`}
                  items={[
                    { label: 'Use', icon: Plus, onClick: () => setUsing(t.id) },
                    { label: 'Delete', icon: XCircle, danger: true, onClick: () => deleteTemplate(t.id) },
                  ]}
                />
              ),
            },
          ]}
        />
      </div>
      {using && <UseTemplateModal templateId={using} onClose={() => setUsing(null)} />}
      {choosing && (
        <NewTemplateModal
          rules={rules}
          onClose={() => setChoosing(false)}
          onPick={async (key) => {
            setChoosing(false);
            const res = await targetForChange(key, null);
            if (!res.ok) return res.cancelled ? null : brAlert('error', res.error);
            brAlert('info', 'A filled-in decision is open in the editor. Shape it, then press Save as template.');
            navigate(`${rulePath(key)}?v=${res.no}&add=1`);
          }}
        />
      )}
    </>
  );
}

function NewTemplateModal({ rules, onClose, onPick }) {
  const [key, setKey] = useState('fx.deal-validation');
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="New template"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={() => onPick(key)}>
            Open in the rule
          </Button>
        </>
      }
    >
      <SelectField label="For rule" required options={rules.map((r) => ({ value: r.key, label: r.name }))} value={key} onChange={(e) => setKey(e.target.value)} />
    </Modal>
  );
}

const setAt = (obj, path, value) => {
  const keys = path.split('.');
  let o = obj;
  for (const k of keys.slice(0, -1)) o = o[k];
  o[keys.at(-1)] = value;
};

function UseTemplateModal({ templateId, onClose }) {
  const navigate = useNavigate();
  const t = findTemplate(templateId);
  const [draft, setDraft] = useState(() => templateInstancePrefill(templateId));
  const [error, setError] = useState(null);
  const rule = findBrRule(t?.ruleKey);
  if (!t || !draft) return null;
  // the live "Reads" line: the template body with the blanks filled in
  const preview = (() => {
    const body = structuredClone(t.body);
    for (const b of t.blanks) setAt(body, b.path, b.type === 'number' ? Number(draft.values[b.key]) : draft.values[b.key]);
    return plainOf(body, rule);
  })();
  const put = (k, v) => setDraft((d) => ({ ...d, values: { ...d.values, [k]: v } }));
  const create = async () => {
    const into = await chooseInto(t.ruleKey);
    if (!into) return;
    if (into.error) return setError(into.error);
    const res = applyTemplate(templateId, { ...draft, into });
    if (!res.ok) return setError(res.error);
    onClose();
    navigate(`${rulePath(res.key)}?v=${res.versionNo}&d=${res.decisionId}`);
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="New decision from template"
      description={`${t.name} · ${rule?.name ?? t.ruleKey}`}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={create}>
            Create decision
          </Button>
        </>
      }
    >
      <ModalError error={error} />
      <TextField label="Decision name" required value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
      <div className="brs-form-grid brs-form-grid--tight">
        {t.blanks.map((b) =>
          b.type === 'list' ? (
            <SelectField key={b.key} label={b.label} required options={b.values ?? []} value={String(draft.values[b.key] ?? '')} onChange={(e) => put(b.key, e.target.value)} />
          ) : (
            <TextField
              key={b.key}
              label={b.label}
              required
              inputMode={b.type === 'number' ? 'decimal' : undefined}
              value={String(draft.values[b.key] ?? '')}
              onChange={(e) => put(b.key, b.type === 'code' ? e.target.value.toUpperCase() : e.target.value)}
            />
          )
        )}
      </div>
      <div className="brs-reads">
        <span>Reads</span>
        <p>{preview}</p>
      </div>
    </Modal>
  );
}

/* ======================================================================
 * Approvals (§8.2)
 * ==================================================================== */

export function BrApprovalsPage() {
  const navigate = useNavigate();
  const approvals = useBrApprovals();
  useBrRules();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...approvals]
      .sort((x, y) => (y.status === 'Waiting') - (x.status === 'Waiting') || String(y.at).localeCompare(String(x.at)))
      .filter((a) => (kind === ALL || a.kind === kind) && (status === ALL || a.status === status) && (!q || [a.title, a.submittedBy, findBrRule(a.ruleKey)?.name].some((x) => String(x ?? '').toLowerCase().includes(q))));
  }, [approvals, query, kind, status]);
  const waiting = waitingCount(approvals);

  return (
    <Shell
      title={
        <>
          Approvals <span className="brs-count">{waiting} waiting</span>
        </>
      }
    >
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by change, rule or person…"
          filters={[
            { key: 'kind', label: 'Kind', allLabel: 'All', value: kind, options: APPROVAL_KINDS, onChange: setKind },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: APPROVAL_STATUSES, onChange: setStatus },
          ]}
        />
        <DataTable
          compact
          rows={rows}
          pageSize={10}
          onRowClick={(a) => navigate(approvalPath(a.id))}
          empty={<EmptyState icon={ClipboardCheck} title="Nothing here" description="Changes sent for approval appear here." />}
          columns={[
            {
              key: 'title',
              header: 'Change',
              wrap: true,
              render: (a) => (
                <span className="brs-two-line">
                  <b>{a.title}</b>
                  <small>{brStamp(a.at)}</small>
                </span>
              ),
            },
            { key: 'kind', header: 'Kind', render: (a) => <span className="brs-kind">{a.kind}</span> },
            { key: 'rule', header: 'Rule', wrap: true, render: (a) => findBrRule(a.ruleKey)?.name ?? a.ruleKey },
            { key: 'submittedBy', header: 'Submitted by' },
            { key: 'needs', header: 'Needs approval from', render: (a) => a.needsRole },
            { key: 'status', header: 'Status', render: (a) => <StatusText status={a.status} /> },
            {
              key: 'review',
              header: <span className="sr-only">Review</span>,
              align: 'right',
              render: (a) => (
                <Link to={approvalPath(a.id)} className="brs-review-link" onClick={(e) => e.stopPropagation()}>
                  Review
                </Link>
              ),
            },
          ]}
        />
      </Panel>
    </Shell>
  );
}

/* ---------- Review (§8.2) ---------- */

const CHANGE_TONE = { Added: 'green', Changed: 'amber', Removed: 'red', Tests: 'blue' };

export function BrReviewPage() {
  const { id } = useParams();
  const approvals = useBrApprovals();
  const rules = useBrRules();
  const gov = useBrGovernance();
  const user = useBrUser();
  const [rejecting, setRejecting] = useState(false);
  const a = approvals.find((x) => x.id === id);
  useEffect(() => {
    if (['Rule set version', 'Live version change'].includes(a?.kind) && a.status === 'Waiting') markSeen(a.ruleKey, a.versionNo);
  }, [a?.id, a?.status, user.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!a) return <NotFound what="Approval" backTo={BR_APPROVALS} />;
  const rule = rules.find((r) => r.key === a.ruleKey);
  const version = rule && a.versionNo ? versionOf(rule, a.versionNo) : null;

  // what changed and the evidence (shared with the workspace's Review changes drawer)
  const { changes, evidence } = reviewData(a, rule, version, gov);
  const mon = rule ? monitoringOf(rule) : null;

  const can = a.status === 'Waiting';
  const who =
    a.status !== 'Waiting'
      ? `This change is ${a.status.toLowerCase()}${a.decidedBy ? ` by ${a.decidedBy}` : ''}${a.decidedAt ? ` on ${brStamp(a.decidedAt)}` : ''}.${a.reason ? ` Reason: ${a.reason}` : ''}`
      : a.submittedBy === user.name
        ? `You are ${user.name} (${user.roleLabel}). You sent this change, so you can't approve it. Switch user at the top right to ${a.needsRole === 'Compliance' ? 'Ngozi Bello' : 'Femi Adeyemi'}.`
        : user.role === a.needsRole
          ? `You are ${user.name} (${user.roleLabel}). ${a.submittedBy} sent this change; you can approve or reject it.`
          : `You are ${user.name} (${user.roleLabel}). This needs ${a.needsRole}.`;

  const doApprove = () => {
    const res = approve(a.id);
    if (!res.ok) brAlert('error', res.error);
  };

  return (
    <Shell
      title={a.title}
      backTo={BR_APPROVALS}
      actions={
        can && (
          <>
            <Button variant="outline" block={false} onClick={() => setRejecting(true)}>
              Reject
            </Button>
            <Button block={false} onClick={doApprove}>
              Approve
            </Button>
          </>
        )
      }
    >
      <div className="brs-hero">
        <StatusText status={a.status} />
        <span className="brs-kind">{a.kind}</span>
        <span className="brs-hero__q">
          {rule ? <Link to={rule && version ? `${rulePath(rule.key)}?v=${version.no}` : rulePath(a.ruleKey)}>{rule.name}</Link> : a.ruleKey} · sent by {a.submittedBy} on {brStamp(a.at)} · needs {a.needsRole}
        </span>
      </div>
      <div className={`brs-who brs-who--${a.status === 'Waiting' ? (a.submittedBy === user.name || user.role !== a.needsRole ? 'amber' : 'green') : 'grey'}`}>
        <ShieldCheck size={15} />
        {who}
      </div>
      <div className="brs-cols">
        <div className="brs-cols__main">
          <Panel title="What changed" count={changes.length}>
            {changes.length === 0 ? (
              <EmptyState icon={Inbox} title="No changes" description="This version has the same decisions as the one it replaces." />
            ) : (
              <BrChangeList changes={changes} padded />
            )}
          </Panel>
        </div>
        <aside className="brs-cols__side">
          <Panel title="Evidence">
            <Facts
              rows={[
                ['Sample deals', evidence.tests ? `${evidence.tests} gave the expected answer` : 'None set up (optional)'],
                ['Decisions with a sample', evidence.decisionsWithSample != null ? String(evidence.decisionsWithSample) : '—'],
                ['Simulation', evidence.simulation || '—'],
                ['Source reference', evidence.sourceRef || '—'],
              ]}
            />
          </Panel>
          {rule && (
            <Panel title="The rule">
              <Facts
                rows={[
                  ['Rule', <Link to={rulePath(rule.key)}>{rule.name}</Link>],
                  ['Live version', liveVersion(rule) ? `v${liveVersion(rule).no} since ${brDate(liveVersion(rule).effective)}` : 'Not live yet'],
                  ['Evaluations (30d)', (mon?.evaluations ?? rule.evaluations30d ?? 0).toLocaleString('en-US')],
                  ['Business owner', rule.owner],
                ]}
              />
            </Panel>
          )}
        </aside>
      </div>
      {rejecting && <RejectModal approval={a} onClose={() => setRejecting(false)} />}
    </Shell>
  );
}

function RejectModal({ approval, onClose }) {
  const [reason, setReason] = useState(REJECT_REASON_PREFILL);
  const [error, setError] = useState(null);
  const send = () => {
    const res = reject(approval.id, null, reason);
    if (!res.ok) return setError(res.error);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      icon={XCircle}
      tone="danger"
      title="Reject this change?"
      description={approval.title}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" block={false} onClick={send}>
            Reject
          </Button>
        </>
      }
    >
      <ModalError error={error} />
      <TextAreaField label="Reason" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

