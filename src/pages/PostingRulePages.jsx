import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, Check, ChevronLeft, ChevronRight, CircleAlert, Loader2, Copy, Eye, GitBranch, Layers, MoreVertical, Pencil, Play, Plus, Scale, SearchX, Workflow, X, Zap } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import Callout from '../components/Callout.jsx';
import Dropdown from '../components/Dropdown.jsx';
import Drawer from '../components/Drawer.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import FormSection from '../components/FormSection.jsx';
import InfoTip from '../components/InfoTip.jsx';
import StatusPill from '../components/StatusPill.jsx';
import FactCards from '../components/FactCard.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import SetupLayout from '../components/SetupLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { useToast } from '../components/Toast.jsx';
import { activeRuleFor, businessDate, findRule, ruleActions, ruleUid, sampleOf, usePosting, usePostingUser } from '../data/posting/store.js';
import { addPairTo, addSingleTo, balanceAll, ensureRelease, entriesProblems, entriesText, findings, generate, groupsUsed, newRuleDraft, releaseText } from '../data/posting/engine.js';
import { ACCOUNTS, CUTOFF, DUP_ACTIONS, DUP_MATCH, FUNDS, GROUPS, MAPPING, MAPPING_KEYS, MODES, NOTIFY, NOTIFY_LABELS, ON_FAIL, ORDERS, POSTING_BASE, RESOLVERS, RULE_STATES, accountName, fmtDate, fmtNum, modeWords, servicesOf } from '../data/posting/reference.js';
import { Facts, GroupBlock, Mono, Num, PstStatus, ReviewPanel, Two, activityOf, useSentForApproval } from './PostingBits.jsx';
import './PostingRules.css';
import './AccEvents.css'; // the stepper on top, as in Configuration › Accounting › Posting Rules

/* Operation › Posting › Posting rules (spec §8): the list, the rule view, and New posting rule in seven steps. */

const BASE = `${POSTING_BASE}/rules`;
const rulePath = (r) => `${BASE}/${r.id}?v=${r.version}`;
const editPath = (r, step) => `${BASE}/${r.id}/edit?v=${r.version}${step ? `&step=${step}` : ''}`;
const HELP =
  'A posting rule says how an event is booked. It maps the amounts the event carries to debit and credit entries, grouped into transactions that must each balance, and each group has its own release mode. Every rule is approved before it is used. Open a rule to see its entries built for a sample event.';
const STATE_LABEL = { DRAFT: 'Draft', PENDING: 'Pending approval', ACTIVE: 'Active', RETIRED: 'Retired' };

/* =====================================================================================================
 * List (§8.1)
 * ===================================================================================================== */
export function PostingRulesPage() {
  const s = usePosting();
  const navigate = useNavigate();
  const toast = useToast();
  const user = usePostingUser();
  const [q, setQ] = useState('');
  const [state, setState] = useState(ALL);
  const eventOf = (key) => s.events.find((e) => e.key === key);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return s.rules.filter((r) => {
      if (state !== ALL && r.state !== state) return false;
      const ev = eventOf(r.event);
      return !needle || `${r.name} ${r.id} ${r.event} ${ev?.label ?? ''}`.toLowerCase().includes(needle);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.rules, s.events, q, state]);

  const newVersion = (r) => {
    const res = ruleActions.newVersion(ruleUid(r), user);
    if (res.error) return toast(res.error, { tone: 'warning' });
    navigate(editPath(res.rule, 2));
  };
  const items = (r) =>
    [
      { label: 'View', icon: Eye, onClick: () => navigate(rulePath(r)) },
      r.state === 'ACTIVE' && { label: 'New version', icon: Copy, onClick: () => newVersion(r) },
      r.state === 'DRAFT' && { label: 'Continue editing', icon: Pencil, onClick: () => navigate(editPath(r)) },
    ].filter(Boolean);

  const columns = [
    { key: 'name', header: 'Rule', sortable: true, sortValue: (r) => r.name, render: (r) => <Two top={r.name} sub={r.id} /> },
    { key: 'event', header: 'Event', sortable: true, sortValue: (r) => eventOf(r.event)?.label ?? r.event, render: (r) => <Two top={eventOf(r.event)?.label ?? r.event} sub={r.event} bold={false} /> },
    { key: 'entries', header: 'Entries', render: (r) => entriesText(r) },
    { key: 'release', header: 'Release', render: (r) => <Mono>{releaseText(r)}</Mono> },
    { key: 'version', header: 'Version', sortable: true, sortValue: (r) => Number(r.version), render: (r) => <Two top={`v${r.version}`} sub={`from ${fmtDate(r.effective)}`} bold={false} /> },
    { key: 'state', header: 'Status', sortable: true, sortValue: (r) => r.state, render: (r) => <PstStatus status={r.state} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${r.id}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={items(r)} />
        </span>
      ),
    },
  ];

  return (
    <div className="pst-page">
      <PageHeader title="Posting rules" />
      <Panel
        title="All posting rules"
        help={HELP}
      >
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search rule, ID or event…"
          actions={
            <Button block={false} className="btn--sm" onClick={() => navigate(`${BASE}/new`)}>
              <Plus size={14} />
              New posting rule
            </Button>
          }
          filters={[{ key: 'state', label: 'Status', allLabel: 'All', value: state, options: RULE_STATES.map((x) => ({ value: x, label: STATE_LABEL[x] })), onChange: setState }]}
        />
        <DataTable
          compact
          pageSize={10}
          rowKey="uid"
          rows={rows.map((r) => ({ ...r, uid: ruleUid(r) }))}
          columns={columns}
          rowClass={(r) => (r.state === 'RETIRED' ? 'row-muted' : '')}
          onRowClick={(r) => navigate(rulePath(r))}
          empty={<EmptyState icon={SearchX} title={s.rules.length ? 'No matching posting rules' : 'No posting rules yet'} description={s.rules.length ? 'Try a different search term, or clear the filter.' : 'Write the first rule for an event.'} />}
        />
      </Panel>
    </div>
  );
}

/* =====================================================================================================
 * Rule view (§8.2): laid out like the Business Rule summary — key line, top cards, the rule on the left, versions,
 * release and duplicates on the right; history behind the header's activity icon.
 * ===================================================================================================== */
const grouped = (v) => {
  const [i, d] = String(v ?? '').replace(/[^\d.]/g, '').split('.');
  return `${(i ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${d !== undefined ? `.${d}` : ''}`;
};
const sampleText = (event, sample) => (event?.amounts ?? []).map((a) => `${a.label.toLowerCase()} ${fmtNum(sample.amounts?.[a.name])}`).join(' · ');
const simOf = (rule, event) => (rule.simulation ? { ref: rule.simulation.ref, ccy: event?.ccy ?? 'NGN', amounts: rule.simulation.amounts } : sampleOf(event));
const groupBits = (c) => [c.mode === 'SYNC' ? `wait ${c.wait} s` : null, `${c.retries} ${Number(c.retries) === 1 ? 'retry' : 'retries'}`, `funds ${c.funds}`, c.after ? `after group ${c.after}` : null].filter(Boolean).join(' · ');
const modeShort = (m) => modeWords(m).split(': ')[1] ?? m;

export function PostingRuleViewPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const s = usePosting();
  const navigate = useNavigate();
  const toast = useToast();
  const user = usePostingUser();
  const rule = findRule(id, params.get('v'), s);

  if (!rule)
    return (
      <div className="pst-page">
        <PageHeader backTo={BASE} title="Posting rule" />
        <EmptyState icon={Workflow} title="Posting rule not found" description="Go back to Posting rules to pick another." />
      </div>
    );

  const event = s.events.find((e) => e.key === rule.event);
  const sample = simOf(rule, event);
  const groups = generate(rule.entries, sample);
  const journals = s.journals.filter((j) => j.rule === rule.id);
  const active = activeRuleFor(rule.event, s);
  const uid = ruleUid(rule);
  const versions = s.rules.filter((r) => r.id === rule.id).sort((a, b) => Number(b.version) - Number(a.version));
  const approvedBy = [...(rule.log ?? [])].reverse().find((h) => /approved/i.test(h.what))?.who;
  const release = rule.release ?? {};

  const newVersion = () => {
    const res = ruleActions.newVersion(uid, user);
    if (res.error) return toast(res.error, { tone: 'warning' });
    navigate(editPath(res.rule, 2));
  };
  const approve = () => {
    const res = ruleActions.approve(uid, user);
    if (res.error) return toast(res.error, { tone: 'warning' });
    toast(res.message);
  };
  const ret = (reason) => {
    const res = ruleActions.return(uid, reason, user);
    if (!res.error) toast(`${rule.id} v${rule.version} returned to draft`);
    return res;
  };

  return (
    <div className="pst-page">
      <PageHeader
        backTo={BASE}
        title={rule.name}
        status={<PstStatus status={rule.state} />}
        actions={
          rule.state === 'ACTIVE' ? (
            <Button block={false} className="btn--sm" onClick={newVersion}>
              <Copy size={14} />
              New version
            </Button>
          ) : rule.state === 'DRAFT' ? (
            <Button block={false} className="btn--sm" onClick={() => navigate(editPath(rule))}>
              <Pencil size={14} />
              Continue editing
            </Button>
          ) : null
        }
      />
      <div className="pst-rv-hero">
        <span className="pst-keychip pst-mono">{rule.id}</span>
        <span className="pst-keychip">v{rule.version}</span>
        <span>
          Writes the entries for{' '}
          {event ? <Link to={`${POSTING_BASE}/events/${encodeURIComponent(event.key)}`}>{event.label}</Link> : rule.event}
        </span>
      </div>

      {rule.state === 'PENDING' && (
        <ReviewPanel title="Posting rule pending approval" maker={rule.author} user={user} onApprove={approve} onReturn={ret}>
          Version {rule.version} for {event?.label ?? rule.event}, active from {fmtDate(rule.effective)} once approved.
          {active && active !== rule && ` It retires ${active.id} v${active.version}.`}
        </ReviewPanel>
      )}
      {rule.state === 'DRAFT' && rule.returnReason && (
        <Callout tone="danger" title="Returned by the approver">
          {rule.returnReason}
        </Callout>
      )}

      <FactCards
        facts={[
          { label: 'Event', value: event?.label ?? rule.event, icon: Zap, tone: 'purple' },
          { label: 'Version', value: `v${rule.version} · from ${fmtDate(rule.effective)}`, icon: GitBranch, tone: 'blue' },
          { label: 'Entries', value: entriesText(rule), icon: Layers, tone: 'green' },
          { label: 'Journals raised', value: journals.length, icon: BookOpen, tone: 'amber' },
        ]}
      />

      <div className="pst-rv-cols">
        <div className="pst-rv-main">
          <DetailSection
              title="About this rule"
              fields={[
                ['Rule ID', <Mono key="id">{rule.id}</Mono>],
                ['Rule name', rule.name],
                ['Event', event ? <Two key="ev" top={event.label} sub={event.key} bold={false} /> : rule.event],
                ['Effective from', fmtDate(rule.effective)],
                ['Source reference', rule.source || '—'],
                ['Written by', rule.author],
                ['Approved by', approvedBy ?? '—'],
                ['Status', <PstStatus key="st" status={rule.state} />],
              ]}
            />
          <Panel title="Entries" count={rule.entries.length}>
            <p className="pst-rv-sample">
              Generated for the sample event <Mono>{sample.ref}</Mono>: {sampleText(event, sample)}
            </p>
            <div className="pst-canvas pst-canvas--ro">
              {groups.length ? groups.map((g) => <GroupBlock key={g.g} group={g} mode={modeWords(release.groups?.[g.g]?.mode)} />) : <p className="pst-muted">The sample amounts generate no entries.</p>}
            </div>
          </Panel>
          <Panel title="Journals raised by this rule" count={journals.length}>
            <DataTable
              compact
              pageSize={5}
              rows={journals}
              columns={[
                {
                  key: 'id',
                  header: 'Journal ID',
                  sortable: true,
                  render: (j) => (
                    <Link className="cell-link" to={`${POSTING_BASE}/journals/${j.id}`} onClick={(e) => e.stopPropagation()}>
                      <Mono>{j.id}</Mono>
                    </Link>
                  ),
                },
                { key: 'date', header: 'Value date', sortable: true, render: (j) => fmtDate(j.date) },
                { key: 'deal', header: 'Deal', render: (j) => <Mono>{j.deal}</Mono> },
                { key: 'total', header: 'Debit total', align: 'right', render: (j) => <Num v={j.lines.filter((l) => l.side === 'Debit').reduce((t, l) => t + l.amount, 0)} /> },
                { key: 'status', header: 'Status', render: (j) => <PstStatus status={j.status} /> },
              ]}
              onRowClick={(j) => navigate(`${POSTING_BASE}/journals/${j.id}`)}
              empty={<EmptyState icon={Workflow} title="No journals yet" description="Journals appear here once this rule generates them." />}
            />
          </Panel>
        </div>

        <aside className="pst-rv-side">
          <Panel title="Versions" count={versions.length}>
            <ul className="pst-vlist">
              {versions.map((v) => (
                <li key={v.version}>
                  <Link to={rulePath(v)} className={`pst-vlist__row${v.version === rule.version ? ' is-current' : ''}`}>
                    <b>v{v.version}</b>
                    <PstStatus status={v.state} />
                    <span className="pst-vlist__meta">{v.state === 'ACTIVE' || v.state === 'RETIRED' ? `From ${fmtDate(v.effective)}` : `By ${v.author}`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Release">
            <ul className="pst-rv-rel">
              {groupsUsed(rule.entries).map((g) => {
                const c = release.groups?.[g];
                return (
                  <li key={g}>
                    <div className="pst-rv-rel__head">
                      <b>Group {g}</b>
                      {c && <span className={`pst-modepill pst-modepill--${c.mode.toLowerCase()}`}>{c.mode}</span>}
                    </div>
                    <span>{c ? modeShort(c.mode) : 'No release configuration'}</span>
                    {c && <small>{groupBits(c)}</small>}
                  </li>
                );
              })}
            </ul>
            <Facts
              panel
              rows={[
                ['Order across groups', release.order],
                ['If a group does not post', release.onFail],
                ['After the cut-off', release.cutoff],
              ]}
            />
          </Panel>
          <Panel title="Duplicates and notifications">
            <Facts
              panel
              rows={[
                ['Duplicate action', rule.dup?.action],
                ['Window', rule.dup?.action === 'Allow' ? '—' : `${rule.dup?.window} minutes`],
                ['Match on', DUP_MATCH],
                ...Object.keys(NOTIFY).map((k) => [NOTIFY_LABELS[k], rule.notify?.[k]?.length ? rule.notify[k].join(', ') : 'No one']),
              ]}
            />
          </Panel>
        </aside>
      </div>
      <RecordActivity items={activityOf(rule.log)} />
    </div>
  );
}

/* =====================================================================================================
 * New posting rule: six steps (§8.3; the spec's Event and Details are one step). Since 22 Dec 2026 the steps run as a stepper across the top of the
 * card (as in Configuration › Accounting › Posting Rules), no Form sections panel; Back · Next under the card; Cancel · Save as draft · Submit for approval bottom right.
 * ===================================================================================================== */
// 22 Dec 2026: no Simulate step (Simulate is a button in the action bar, opening a side panel); the last step is Summary
const STEPS = ['Event and details', 'Entries', 'Release', 'Duplicates and notifications', 'Summary'];
const LAST = STEPS.length;
const seg = (list) => list.map((x) => ({ value: x, label: x }));
const toSim = (sample) => ({ ref: sample.ref, amounts: Object.fromEntries(Object.entries(sample.amounts ?? {}).map(([k, v]) => [k, String(v)])) });
const fromSim = (sim, event) => ({ ref: sim.ref, ccy: event?.ccy ?? 'NGN', amounts: Object.fromEntries(Object.entries(sim.amounts).map(([k, v]) => [k, Number(String(v).replace(/,/g, '')) || 0])) });
// what a simulation was run on: the amounts and everything in the rule that changes the result
const simKey = (sim, d) => JSON.stringify([sim.ref, sim.amounts, d.entries, d.release, d.dup]);

function RuleStepper({ step, bad, onStep }) {
  return (
    <ol className="ace-stepper" aria-label="Steps">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const cls = bad.includes(n) ? 'is-error' : n === step ? 'is-now' : n < step ? 'is-done' : '';
        return (
          <li key={label} className={cls}>
            <button type="button" aria-current={n === step ? 'step' : undefined} onClick={() => onStep(n)}>
              <span className="ace-stepper__dot" aria-hidden="true">{cls === 'is-done' && <Check size={9} strokeWidth={3.4} />}</span>
              <span className="ace-stepper__label">{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function StepNav({ step, onStep }) {
  return (
    <div className="ace-stepnav">
      {step > 1 ? (
        <button type="button" className="ace-stepnav__btn" onClick={() => onStep(step - 1)}>
          <ChevronLeft size={15} />
          Back
        </button>
      ) : (
        <span />
      )}
      {step < LAST && (
        <button type="button" className="ace-stepnav__btn is-next" onClick={() => onStep(step + 1)}>
          Next
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
}

export function PostingRuleWizardPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const s = usePosting();
  const navigate = useNavigate();
  const toast = useToast();
  const user = usePostingUser();
  const sent = useSentForApproval();
  const { wide, toggle } = useWideLayout();
  const activeEvents = s.events.filter((e) => e.status === 'Active');
  const stored = id ? findRule(id, params.get('v'), s) : null;

  const [draft, setDraft] = useState(() => {
    if (stored) return structuredClone(stored);
    const ev = activeEvents.find((e) => e.suggest && !activeRuleFor(e.key, s)) ?? activeEvents.find((e) => !activeRuleFor(e.key, s)) ?? activeEvents[0];
    return newRuleDraft(ev, businessDate());
  });
  // a saved draft opens at ?step= (New version opens at Entries); a new rule always starts at Event
  const startStep = id ? Math.min(Math.max(Number(params.get('step')) || 1, 1), LAST) : 1;
  const [step, setStep] = useState(startStep);
  const [problems, setProblems] = useState([]);
  const [tried, setTried] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const event = s.events.find((e) => e.key === draft.event);
  const [sim, setSim] = useState(() => toSim(draft.simulation ? { ref: draft.simulation.ref, amounts: draft.simulation.amounts } : sampleOf(event)));
  const [ran, setRan] = useState(() => (draft.simulation ? simKey(toSim(draft.simulation), draft) : null));
  // a new version keeps its event
  const lockedEvent = Boolean(draft.id) && s.rules.some((r) => r.id === draft.id && r.version !== draft.version);

  if (id && !stored)
    return (
      <div className="pst-page">
        <PageHeader backTo={BASE} title="Posting rule" />
        <EmptyState icon={Workflow} title="Posting rule not found" description="Go back to Posting rules to pick another." />
      </div>
    );
  if (stored && stored.state !== 'DRAFT' && !submitted)
    return (
      <div className="pst-page">
        <PageHeader backTo={rulePath(stored)} title={stored.name} />
        <Callout tone="info" title="Only a draft can be edited">
          {stored.id} v{stored.version} is {STATE_LABEL[stored.state].toLowerCase()}. <Link to={rulePath(stored)}>Open the rule</Link>
        </Callout>
      </div>
    );

  const set = (patch) => (setDraft((d) => ({ ...d, ...patch })), setProblems([]));
  const setEntries = (entries) => set({ entries });
  const setEntry = (i, patch) => setEntries(draft.entries.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const setGroupRel = (g, patch) => set({ release: { ...draft.release, groups: { ...draft.release.groups, [g]: { ...draft.release.groups[g], ...patch } } } });
  const sample = sampleOf(event);
  const simSample = fromSim(sim, event);
  const simNow = simKey(sim, draft);
  const other = s.rules.find((r) => r.event === draft.event && r.state === 'ACTIVE' && ruleUid(r) !== ruleUid(draft));
  const result = findings(draft, event, simSample, other);

  const pickEvent = (ev) => {
    if (!ev || ev.key === draft.event) return;
    const fresh = newRuleDraft(ev, businessDate());
    // a name still equal to the old event's label follows the new event; a typed name, source and date stay
    setDraft((d) => ({ ...fresh, id: d.id, version: d.version, author: d.author, log: d.log, name: !d.name.trim() || d.name === event?.label ? fresh.name : d.name, source: d.source, effective: d.effective || fresh.effective }));
    setSim(toSim(sampleOf(ev)));
    setRan(null);
    setProblems([]);
  };

  const validate = (n) => {
    if (n === 1) return [!(event && event.status === 'Active') && 'Choose an active event.', !draft.name.trim() && 'Rule needs a name.', !draft.effective && 'Choose the date the rule applies from.'].filter(Boolean);
    if (n === 2) return entriesProblems(draft.entries, event, sample);
    if (n === 4) return draft.dup.action !== 'Allow' && !(Number(draft.dup.window) > 0) ? ['Window must be above zero unless the action is Allow.'] : [];
    return [];
  };
  const showProblems = (p) => {
    setTried(true);
    setProblems(p);
    document.querySelector('.pst-rl-problems')?.scrollIntoView({ block: 'nearest' });
  };
  const go = (n, d = draft) => {
    setStep(n);
    setProblems([]);
    setTried(false);
    if (d.id) setParams({ v: d.version, step: String(n) }, { replace: true });
  };
  // Back is always free; going forward checks every step on the way, saves the draft, then moves
  const goTo = (target) => {
    if (target === step) return;
    if (target < step) return go(target);
    for (let n = step; n < target; n += 1) {
      const p = validate(n);
      if (p.length) {
        if (n !== step) go(n);
        return showProblems(p);
      }
    }
    let d = ensureRelease(draft);
    if (target === LAST) d = { ...d, simulation: { ref: simSample.ref, amounts: simSample.amounts } };
    d = ruleActions.saveDraft(d, user).rule;
    setDraft(d);
    if (target === LAST) setRan(simKey(sim, d));
    if (id) return go(target, d);
    // the first save of a new rule moves it to its own address (the same page stays on screen)
    navigate(editPath(d, target), { replace: true });
    setStep(target);
    setProblems([]);
    setTried(false);
  };
  const saveDraft = () => {
    const p = validate(1).filter((x) => x.startsWith('Choose an active'));
    if (p.length) return showProblems(p);
    const d = ruleActions.saveDraft(ensureRelease(draft), user).rule;
    setDraft(d);
    toast(`${d.id} v${d.version} saved as a draft`);
    if (!id) navigate(editPath(d, step), { replace: true });
  };
  const submit = () => {
    const res = ruleActions.submit(draft, simSample, user);
    if (res.error) return showProblems([res.error]);
    setSubmitted(true);
    sent(`${draft.name} (${res.rule.id} v${res.rule.version}) was sent for approval. It generates nothing until the financial controller approves it.`, rulePath(res.rule));
  };
  const runSim = () => {
    setRan(simNow);
    setProblems([]);
  };

  const used = groupsUsed(draft.entries);
  const before = STEPS.slice(0, -1).map((_, i) => i + 1);
  const ok = before.map((n) => validate(n).length === 0);
  const progress = {
    1: { done: (event ? 1 : 0) + (draft.name.trim() ? 1 : 0) + (draft.effective ? 1 : 0), total: 3 },
    2: { done: ok[1] ? 1 : 0, total: 1 },
    3: { done: used.filter((g) => draft.release.groups?.[g]).length, total: Math.max(used.length, 1) },
    4: { done: ok[3] ? 1 : 0, total: 1 },
    5: { done: ok.every(Boolean) ? 1 : 0, total: 1 },
  };
  progress.overall = before.reduce((t, n) => ({ done: t.done + progress[n].done, total: t.total + progress[n].total }), { done: 0, total: 0 });

  return (
    <div className={`pst-page prd-form${wide ? ' country-page--wide' : ''}`}>
      <PageHeader
        backTo={BASE}
        title={draft.id ? draft.name || draft.id : 'New posting rule'}
        status={
          <span className="pst-head-meta">
            <StatusPill tone="slate" label="Draft" />
            {draft.id && (
              <>
                <Mono>{draft.id}</Mono>
                <span>v{draft.version}</span>
              </>
            )}
          </span>
        }
        actions={toggle}
      />
      {problems.length > 0 && (
        <div className="pst-rl-problems">
          <Callout tone="danger" title={problems.length === 1 ? `${STEPS[step - 1]}: fix this before you continue` : `${STEPS[step - 1]}: fix these ${problems.length} before you continue`}>
            <ul>
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </Callout>
        </div>
      )}
      <SetupLayout
        plain
        areas={[{ id: 'rule', label: 'Rule' }]}
        area="rule"
        onArea={() => {}}
        progress={progress}
        wide={wide}
        onSubmit={(e) => (e.preventDefault(), step === LAST && submit())}
        below={<StepNav step={step} onStep={goTo} />}
        actions={
          <>
            <Button type="button" block={false} variant="outline" onClick={() => navigate(draft.id ? rulePath(draft) : BASE)}>
              Cancel
            </Button>
            <Button type="button" block={false} variant="neutral" onClick={saveDraft}>
              Save as draft
            </Button>
            <Button type="button" block={false} variant="outline" onClick={() => setSimOpen(true)}>
              <Play size={14} />
              Simulate
            </Button>
            <Button type="submit" block={false} disabled={step !== LAST}>
              Submit for approval
            </Button>
          </>
        }
      >
        <RuleStepper step={step} bad={problems.length ? [step] : []} onStep={goTo} />
        {step === 1 && <StepEvent draft={draft} event={event} events={activeEvents} other={other} locked={lockedEvent} tried={tried} pickEvent={pickEvent} set={set} />}
        {step === 2 && (
          <FormSection title="Entries" stacked fold={false} header={false}>
            <div className="form-section__full">
              <EntriesCanvas draft={draft} event={event} sample={sample} setEntry={setEntry} setEntries={setEntries} />
            </div>
          </FormSection>
        )}
        {step === 3 && <StepRelease draft={draft} set={set} setGroupRel={setGroupRel} />}
        {step === 4 && <StepDuplicates draft={draft} set={set} />}
        {step === LAST && <RuleSummary draft={draft} event={event} sample={simSample} result={result} other={other} onEdit={goTo} />}
      </SetupLayout>
      <Drawer open={simOpen} onClose={() => setSimOpen(false)} title="Simulate" className="pst-sim-drawer">
        {simOpen && <StepSimulate draft={draft} event={event} sim={sim} setSim={(x) => (setSim(x), setProblems([]))} run={runSim} ran={ran} simNow={simNow} result={result} />}
      </Drawer>
    </div>
  );
}

/* ---------- 1 Event and details: the rule's details on top, then the active events as cards to pick from ---------- */
const SOURCE_KINDS = ['Policy', 'Circular'];
// rules saved before the source was a choice carry a free-text reference: read the kind from it
const sourceKind = (src) => (!src ? '' : /circular/i.test(src) && !/policy/i.test(src) ? 'Circular' : SOURCE_KINDS.includes(src) ? src : 'Policy');
function StepEvent({ draft, event, events, other, locked, tried, pickEvent, set }) {
  return (
    <>
      <FormSection title="Rule details" stacked fold={false}>
        <div className="form-section__full pst-rl-row3">
          <TextField label="Rule name" required value={draft.name} onChange={(e) => set({ name: e.target.value })} error={tried && !draft.name.trim() ? 'Rule needs a name.' : undefined} />
          <SelectField label="Source reference" placeholder="Select" value={sourceKind(draft.source)} options={seg(SOURCE_KINDS)} onChange={(e) => set({ source: e.target.value })} />
          <TextField label="Effective from" type="date" required value={draft.effective} onChange={(e) => set({ effective: e.target.value })} error={tried && !draft.effective ? 'Choose the date the rule applies from.' : undefined} />
        </div>
      </FormSection>
      <FormSection title="Event" stacked fold={false}>
        <div className="form-section__full">
          {tried && !event && (
            <p className="pst-rl-warn">
              <CircleAlert size={14} />
              Choose an active event.
            </p>
          )}
          <div className="pst-evpick fl-solo" role="radiogroup" aria-label="Event">
            {events.map((e) => {
              const on = e.key === draft.event;
              return (
                <button key={e.key} type="button" role="radio" aria-checked={on} disabled={locked && !on} className={`pst-evcard${on ? ' is-on' : ''}`} onClick={() => pickEvent(e)}>
                  <span className="pst-evcard__top">
                    <span className="pst-evcard__product">{e.product}</span>
                    {servicesOf(e).map((x) => (
                      <span key={x} className="pst-evcard__chip">
                        {x}
                      </span>
                    ))}
                    {on && (
                      <span className="pst-evcard__on">
                        <Check size={12} />
                        Selected
                      </span>
                    )}
                  </span>
                  <b className="pst-evcard__name">{e.label}</b>
                  <span className="pst-evcard__desc">{e.description || `Raised by ${e.module.toLowerCase()} for ${e.product}.`}</span>
                </button>
              );
            })}
          </div>
          {other && (
            <p className="pst-rl-warn">
              <CircleAlert size={14} />
              {other.id} v{other.version} is active for this event. Once this rule is approved, it replaces it from its effective date.
            </p>
          )}
        </div>
      </FormSection>
    </>
  );
}

/* ---------- 2 Entries: one table per transaction group on the dotted board; the balance check beside it ---------- */
const DC_OPTIONS = [
  { value: 'D', label: 'D' },
  { value: 'C', label: 'C' },
];
function EntriesCanvas({ draft, event, sample, setEntry, setEntries }) {
  const gen = generate(draft.entries, sample);
  const used = groupsUsed(draft.entries);
  const anyOut = gen.some((g) => !g.balanced);
  const nextGroup = GROUPS.find((g) => !used.includes(g));
  // the amounts this event carries, by their labels (Principal, Interest of the day …)
  const amountOptions = (event?.amounts ?? []).map((a) => ({ value: a.name, label: a.label }));
  const setRes = (i, res) => setEntry(i, { res, acct: res === 'PRODUCT_GL' ? MAPPING_KEYS[0] : '' });
  const [checkOpen, setCheckOpen] = useState(false);
  const outCount = gen.filter((g) => !g.balanced).length;
  return (
    <>
      <div className="pst-rl-bar form-section__head">
        <h2>
          Entries
          {gen.length ? (outCount ? <span className="pst-tag pst-tag--bad">{outCount === 1 ? '1 group out of balance' : `${outCount} groups out of balance`}</span> : <span className="pst-tag pst-tag--ok">{gen.length === 1 ? 'balanced' : 'all groups balanced'}</span>) : null}
        </h2>
        <Button variant="soft" block={false} className="btn--sm" disabled={!gen.length} onClick={() => setCheckOpen(true)}>
          <Scale size={14} />
          View balance check
        </Button>
      </div>
      <div className="pst-canvas pst-canvas--edit">
        {used.map((g) => {
          const sum = gen.find((x) => x.g === g);
          const rows = draft.entries.map((e, i) => ({ e, i })).filter((x) => x.e.g === g);
          return (
            <section key={g} className="pst-egroup">
              <header className="pst-egroup__head">
                <span className="pst-egroup__tag">Group {g}</span>
                <span className="pst-egroup__count">
                  {rows.length} entr{rows.length === 1 ? 'y' : 'ies'}
                </span>
                {sum && (sum.balanced ? <span className="pst-tag pst-tag--ok">balanced</span> : <span className="pst-tag pst-tag--bad">out of balance</span>)}
              </header>
              <div className="pst-etable" role="table" aria-label={`Transaction group ${g} entries`}>
                <div className="pst-etable__row pst-etable__row--head" role="row">
                  <span role="columnheader">D/C</span>
                  <span role="columnheader">Resolved by</span>
                  <span role="columnheader">Account / mapping</span>
                  <span role="columnheader">Amount</span>
                  <span role="columnheader" className="is-num">%</span>
                  <span role="columnheader">Narration</span>
                  <span role="columnheader" aria-label="Remove" />
                </div>
                {rows.map(({ e, i }) => (
                  <div key={i} className="pst-etable__row" role="row">
                    <span role="cell">
                      <Dropdown className={`field__input pst-in pst-in--dc pst-in--${e.dc === 'D' ? 'd' : 'c'}`} ariaLabel={`Entry ${i + 1} debit or credit`} value={e.dc} options={DC_OPTIONS} onChange={(v) => setEntry(i, { dc: v })} />
                    </span>
                    <span role="cell">
                      <Dropdown className="field__input pst-in" ariaLabel={`Entry ${i + 1} resolved by`} value={e.res} options={RESOLVERS} onChange={(v) => setRes(i, v)} />
                    </span>
                    <span role="cell">
                      {e.res === 'FIXED_GL' ? (
                        <Dropdown className="field__input pst-in" ariaLabel={`Entry ${i + 1} account`} value={e.acct} placeholder="Choose an account" searchable options={ACCOUNTS.map((a) => ({ value: a.code, label: `${a.code} · ${a.name}${a.status === 'Active' ? '' : ' (closed)'}` }))} onChange={(v) => setEntry(i, { acct: v })} />
                      ) : e.res === 'PRODUCT_GL' ? (
                        <Dropdown className="field__input pst-in" ariaLabel={`Entry ${i + 1} mapping`} value={e.acct} placeholder="Choose a mapping" searchable options={MAPPING_KEYS.map((k) => ({ value: k, label: `${k} → ${accountName(MAPPING[k])}` }))} onChange={(v) => setEntry(i, { acct: v })} />
                      ) : (
                        <span className="pst-ro" title={e.res === 'NOSTRO' ? 'Nostro of the deal currency' : 'Suspense account'}>
                          {e.res === 'NOSTRO' ? 'Deal currency nostro' : 'Suspense account'}
                        </span>
                      )}
                    </span>
                    <span role="cell">
                      <Dropdown className="field__input pst-in" ariaLabel={`Entry ${i + 1} amount`} value={e.amt} options={amountOptions} onChange={(v) => setEntry(i, { amt: v })} />
                    </span>
                    <span role="cell">
                      <input className="field__input pst-in pst-in--num" aria-label={`Entry ${i + 1} percentage`} inputMode="decimal" value={e.pct} onChange={(x) => setEntry(i, { pct: x.target.value.replace(/[^\d.]/g, '') })} />
                    </span>
                    <span role="cell">
                      <input className="field__input pst-in" aria-label={`Entry ${i + 1} narration`} placeholder="Narration" title={e.narr} value={e.narr} onChange={(x) => setEntry(i, { narr: x.target.value })} />
                    </span>
                    <span role="cell">
                      <IconButton label={`Remove entry ${i + 1}`} className="pst-etable__x" onClick={() => setEntries(draft.entries.filter((_, j) => j !== i))}>
                        <X size={15} />
                      </IconButton>
                    </span>
                  </div>
                ))}
              </div>
              <div className="pst-egroup__adds">
                <button type="button" className="pst-dashed" onClick={() => setEntries(addPairTo(draft.entries, event, g))}>
                  <Plus size={13} />
                  Debit / credit pair
                </button>
                <button type="button" className="pst-dashed" onClick={() => setEntries(addSingleTo(draft.entries, event, g))}>
                  <Plus size={13} />
                  Single entry
                </button>
              </div>
            </section>
          );
        })}
        {nextGroup && (
          <button type="button" className="pst-dashed pst-dashed--wide" onClick={() => setEntries(addPairTo(draft.entries, event, nextGroup))}>
            <Plus size={14} />
            Transaction group {nextGroup}
          </button>
        )}
      </div>

      <Drawer
        open={checkOpen}
        onClose={() => setCheckOpen(false)}
        className="pst-bc-drawer"
        title="Balance check"
        subtitle={`Against the sample event ${sample.ref}.`}
        footer={
          <>
            <Button variant="outline" block={false} onClick={() => setCheckOpen(false)}>
              Close
            </Button>
            <Button block={false} disabled={!outCount} onClick={() => setEntries(balanceAll(draft.entries, event))}>
              Balance it for me
            </Button>
          </>
        }
      >
        <div className="pst-bc-body">
          <div className="table-wrap pst-bc-table">
            <table className="table table--compact">
              <thead>
                <tr>
                  <th>Group</th>
                  <th className="align-right">Debits</th>
                  <th className="align-right">Credits</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {gen.map((g) => (
                  <tr key={g.g}>
                    <td>{g.g}</td>
                    <td className="align-right">
                      <Num v={g.debit} />
                    </td>
                    <td className="align-right">
                      <Num v={g.credit} />
                    </td>
                    <td>{g.balanced ? <span className="pst-tag pst-tag--ok">balanced</span> : <span className="pst-tag pst-tag--bad">out of balance by {fmtNum(Math.abs(g.debit - g.credit))}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Drawer>
    </>
  );
}

/* ---------- 3 Release: the transaction groups as compact grey boxes, two to a row (there can be many), then across groups ---------- */
function StepRelease({ draft, set, setGroupRel }) {
  const used = groupsUsed(draft.entries);
  const shownGroups = used.filter((g) => draft.release.groups[g]);
  return (
    <>
      <FormSection title="Transaction groups" stacked fold={false}>
        <div className="form-section__full pst-rlg-list fl-solo">
          {shownGroups.map((g, i) => {
            const c = draft.release.groups[g];
            // one group, or the last of an odd number, spreads to the end with its fields on one row
            const wide = shownGroups.length % 2 === 1 && i === shownGroups.length - 1;
            const cash = draft.entries.some((e) => e.g === g && e.res === 'NOSTRO');
            const n = draft.entries.filter((e) => e.g === g).length;
            const afterOptions = used.filter((x) => x !== g).map((x) => ({ value: x, label: `Group ${x}` }));
            return (
              <div key={g} className={`pst-rlg${wide ? ' pst-rlg--wide' : ''}`} role="group" aria-label={`Transaction group ${g}`}>
                <b className="pst-rlg__head">
                  Group {g} <span>· {n} entr{n === 1 ? 'y' : 'ies'}</span>
                </b>
                <div className="pst-rlg__row fl-own">
                  <SelectField label="Release mode" options={MODES.map((m) => ({ value: m.value, label: `${m.label} · ${modeShort(m.value)}`, short: m.label }))} value={c.mode} onChange={(e) => setGroupRel(g, { mode: e.target.value })} />
                  <TextField label="Wait time (s)" inputMode="numeric" disabled={c.mode !== 'SYNC'} value={c.mode === 'SYNC' ? c.wait : ''} placeholder={c.mode === 'SYNC' ? '' : 'SYNC only'} onChange={(e) => setGroupRel(g, { wait: e.target.value.replace(/\D/g, '') })} />
                  <TextField label="Auto-retries" inputMode="numeric" value={c.retries} onChange={(e) => setGroupRel(g, { retries: e.target.value.replace(/\D/g, '') })} />
                  <SelectField label="Release only after" placeholder="None" clearable disabled={!afterOptions.length} value={c.after || ''} options={afterOptions} onChange={(e) => setGroupRel(g, { after: e.target.value })} />
                  <SelectField label="Funds check" options={seg(FUNDS)} value={c.funds} onChange={(e) => setGroupRel(g, { funds: e.target.value })} />
                </div>
                {cash && c.mode !== 'SYNC' && (
                  <p className="pst-rl-warn">
                    <CircleAlert size={14} />
                    Cash entries are normally SYNC so the deal step cannot complete without the money.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </FormSection>
      <FormSection title="Across groups" stacked fold={false}>
        <div className="form-section__full pst-rl-row3">
          <SelectField label="Order across groups" options={seg(ORDERS)} value={draft.release.order} onChange={(e) => set({ release: { ...draft.release, order: e.target.value } })} />
          <SelectField label="If a group does not post" options={seg(ON_FAIL)} value={draft.release.onFail} onChange={(e) => set({ release: { ...draft.release, onFail: e.target.value } })} />
          <SelectField label="After the general ledger cut-off" options={seg(CUTOFF)} value={draft.release.cutoff} onChange={(e) => set({ release: { ...draft.release, cutoff: e.target.value } })} />
        </div>
      </FormSection>
    </>
  );
}

/* ---------- 4 Duplicates and notifications ---------- */
function StepDuplicates({ draft, set }) {
  const toggle = (k, who) => {
    const now = draft.notify[k] ?? [];
    set({ notify: { ...draft.notify, [k]: now.includes(who) ? now.filter((x) => x !== who) : [...now, who] } });
  };
  const allow = draft.dup.action === 'Allow';
  const badWindow = !allow && !(Number(draft.dup.window) > 0);
  return (
    <>
      <FormSection title="Business duplicates" stacked fold={false}>
        <div className="form-section__full pst-rl-row3 pst-rl-row3--dup fl-solo">
          <SelectField label="Business-duplicate action" options={seg(DUP_ACTIONS)} value={draft.dup.action} onChange={(e) => set({ dup: { ...draft.dup, action: e.target.value } })} />
          <TextField label="Window (minutes)" inputMode="numeric" disabled={allow} value={allow ? '' : draft.dup.window} onChange={(e) => set({ dup: { ...draft.dup, window: e.target.value.replace(/\D/g, '') } })} error={badWindow ? 'Window must be above zero unless the action is Allow.' : undefined} />
          <TextField label="Match on" value={DUP_MATCH} readOnly />
        </div>
      </FormSection>
      <FormSection title="Notifications" stacked fold={false}>
        <div className="form-section__full pst-notify fl-solo">
          {Object.keys(NOTIFY).map((k) => (
            <div key={k} className="pst-notify__row">
              <span className="pst-notify__when">
                {NOTIFY_LABELS[k]}
                {k === 'posted' && <InfoTip label="When posted" text="Advices are sent only on a confirmed POSTED, never on dispatch." />}
              </span>
              <div className="pst-notify__who">
                {NOTIFY[k].map((who) => {
                  const on = (draft.notify[k] ?? []).includes(who);
                  return (
                    <button key={who} type="button" aria-pressed={on} className={`pst-chip${on ? ' is-on' : ''}`} onClick={() => toggle(k, who)}>
                      {on ? <Check size={13} strokeWidth={2.5} /> : <Plus size={13} />}
                      {who}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </FormSection>
    </>
  );
}

/* ---------- 5 Summary (22 Dec 2026): fact cards, then What it posts on the left (the entries for the sample, as the last
   Simulate left it) and Checks · How it runs on the right; Edit opens the step ---------- */
const CHECKS = [
  ['Every group balances', /does not balance/],
  ['Every account resolves', /does not resolve|closed in the general ledger|choose an account/],
  ['Every amount comes from the event', /is not carried/],
  ['The rule has a name', /needs a name/],
  ['There is a debit and a credit', /at least one debit/],
  ['Every group has a release setup', /no release configuration/],
];
const modeName = (m) => modeWords(m).split(':')[0];
function RuleSummary({ draft, event, sample, result, other, onEdit }) {
  const used = groupsUsed(draft.entries);
  const rel = draft.release ?? {};
  const checks = CHECKS.map(([label, re]) => {
    const hits = result.list.filter((x) => re.test(x.text));
    return { label, tone: !hits.length ? 'ok' : hits.some((x) => x.block) ? 'bad' : 'warn', notes: hits.map((x) => x.text) };
  });
  if (other) checks.push({ label: 'Replaces an active rule', tone: 'warn', notes: [`${other.name} (${other.id} v${other.version}) is retired on approval.`] });
  const edit = (n) => (
    <button type="button" className="pst-sum__edit" onClick={() => onEdit(n)}>
      Edit
    </button>
  );
  return (
    <div className="pst-sum">
      <FactCards
        facts={[
          { label: 'Event', value: event?.label ?? draft.event, icon: Zap, tone: 'purple' },
          { label: 'Rule', value: draft.name || '—', icon: Workflow, tone: 'blue' },
          { label: 'Entries', value: entriesText(draft), icon: Layers, tone: 'green' },
          { label: 'Effective from', value: fmtDate(draft.effective), icon: GitBranch, tone: 'amber' },
        ]}
      />
      <div className="pst-sum__cols">
        <section className="pst-sum__box">
          <header className="pst-sum__head">
            <span>
              <b>What it posts</b>
              <small>
                On the sample <Mono>{sample.ref}</Mono>
              </small>
            </span>
            {edit(2)}
          </header>
          <div className="pst-canvas pst-canvas--ro">
            {result.groups.length ? result.groups.map((g) => <GroupBlock key={g.g} group={g} mode={modeWords(rel.groups?.[g.g]?.mode)} />) : <p className="pst-muted">The sample amounts generate no entries.</p>}
          </div>
        </section>
        <div className="pst-sum__side">
          <section className="pst-sum__box">
            <header className="pst-sum__head">
              <b>Checks</b>
            </header>
            <ul className="pst-checks">
              {checks.map((c) => (
                <li key={c.label} className={`is-${c.tone}`}>
                  {c.tone === 'ok' ? <Check size={14} strokeWidth={2.5} /> : <CircleAlert size={14} />}
                  <span>
                    {c.label}
                    {c.notes.map((n) => (
                      <small key={n}>{n}</small>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="pst-sum__box">
            <header className="pst-sum__head">
              <b>How it runs</b>
              {edit(3)}
            </header>
            <div className="pst-runs">
              {used.map((g, i) => (
                <span key={g} className="pst-runs__step">
                  {i > 0 && <ChevronRight size={13} className="pst-runs__arrow" />}
                  <span className="pst-runs__chip">
                    {g} · {rel.groups?.[g] ? modeName(rel.groups[g].mode) : 'Not set'}
                  </span>
                </span>
              ))}
            </div>
            <Facts
              panel
              rows={[
                ['Order across groups', rel.order],
                ['If a group does not post', rel.onFail],
                ['Duplicates', draft.dup?.action === 'Allow' ? 'Allow' : `${draft.dup?.action} within ${draft.dup?.window} min`],
              ]}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

/* ---------- Simulate (a side panel from the Simulate button since 22 Dec 2026): amounts in, press Simulate (or Enter), entries out ---------- */
const SIM_ROWS = [0, 1, 2, 3];
function StepSimulate({ draft, event, sim, setSim, run: done, ran, simNow, result }) {
  const fresh = ran === simNow;
  // Simulate shows the result table loading for a moment, then the entries
  const [busy, setBusy] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = () => {
    clearTimeout(timer.current);
    setBusy(true);
    timer.current = setTimeout(() => {
      setBusy(false);
      done();
    }, 900);
  };
  return (
    <>
      <FormSection title="Sample event" stacked fold={false}>
        <div className="form-section__full pst-sim" onKeyDown={(x) => x.key === 'Enter' && (x.preventDefault(), run())}>
          <TextField label="Reference" value={sim.ref} onChange={(e) => setSim({ ...sim, ref: e.target.value })} />
          {(event?.amounts ?? []).map((a) => (
            <TextField key={a.name} label={`${a.label} (NGN)`} inputMode="decimal" value={grouped(sim.amounts[a.name])} onChange={(e) => setSim({ ...sim, amounts: { ...sim.amounts, [a.name]: e.target.value.replace(/[^\d.]/g, '') } })} />
          ))}
          <Button type="button" block={false} className="pst-sim__run" onClick={run} disabled={busy}>
            {busy ? <Loader2 size={14} className="pst-spin" /> : <Play size={14} />}
            {busy ? 'Simulating…' : 'Simulate'}
          </Button>
        </div>
      </FormSection>
      <FormSection title="Result" stacked fold={false}>
        <div className="form-section__full">
          {busy ? (
            <div className="pst-canvas pst-canvas--ro" aria-busy="true" aria-live="polite">
              <div className="pst-simload">
                <div className="pst-simload__head">
                  <Loader2 size={15} className="pst-spin" />
                  Generating the entries for {sim.ref || 'the sample'}…
                </div>
                <div className="pst-simload__cols">
                  <span>D/C</span>
                  <span>Account</span>
                  <span>Resolved by</span>
                  <span className="is-num">Debit</span>
                  <span className="is-num">Credit</span>
                  <span>Narration</span>
                </div>
                {SIM_ROWS.map((r) => (
                  <div key={r} className="pst-simload__row">
                    {[0, 1, 2, 3, 4, 5].map((c) => (
                      <i key={c} className="pst-skel" />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ) : !fresh ? (
            <div className={`pst-sim__empty${ran ? ' is-stale' : ''}`}>
              <span className="pst-sim__empty-icon">
                <Play size={18} />
              </span>
              <b>{ran ? 'Something changed since the last run' : 'Nothing simulated yet'}</b>
              <span>Press Simulate to generate the entries for these amounts. Nothing is sent to the general ledger.</span>
            </div>
          ) : (
            <>
              <div className="pst-canvas pst-canvas--ro">
                {result.groups.length ? result.groups.map((g) => <GroupBlock key={g.g} group={g} mode={modeWords(draft.release.groups?.[g.g]?.mode)} />) : <p className="pst-muted">These amounts generate no entries.</p>}
              </div>
              {result.list.length ? (
                <ul className="pst-findings">
                  {result.list.map((x) => (
                    <li key={x.text} className={x.block ? 'is-block' : 'is-warn'}>
                      <CircleAlert size={14} />
                      {x.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="pst-valid">
                  <Check size={15} strokeWidth={2.5} />
                  Valid. Every group balances, every account resolves, release is configured.
                </p>
              )}
            </>
          )}
        </div>
      </FormSection>
    </>
  );
}
