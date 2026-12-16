import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Check, Clock, Layers, Pencil, Plus, Send, ShieldCheck, Sigma } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import DataTable from '../components/DataTable.jsx';
import DetailSection from '../components/DetailSection.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import InfoTip from '../components/InfoTip.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useToast } from '../components/Toast.jsx';
import { RateClock, ReviewPanel, Titled, Two } from '../components/RateBits.jsx';
import { FAMILIES, METHODS, TYPE_STATUS, fHm, ratePath, RATE_SECTIONS } from '../data/rates/config.js';
import { NEW_TYPE, SOURCES, formulaText, isAnnounced, isDerived, sourceName, typeDiff, typeStatus } from '../data/rates/engine.js';
import { rates, useRates } from '../data/rates/store.js';
import { valuesOf } from '../data/domains.js';
import './RateEngine.css';

/* Static Data › Rate Engine › Rate Types — the list (Blueprint §12.1) and one rate type: view, create, change (§12.2). */

const HELP =
  'It is the rulebook for a rate. Values are fixings made under it. Changing a rule — a tolerance, a source, a fixing time — creates a new version that a second person approves, so a tolerance cannot be quietly widened to let a rate through.';
const LIST = RATE_SECTIONS[1].to;
// Owner: the active values of the rateType domain in Domain Data, by name; a retired owner still on the record stays selectable
const ownerOptions = (current) => {
  const names = valuesOf('rateType').map((x) => x.name);
  return current && !names.includes(current) ? [...names, current] : names;
};
const fixesAt = (t) => (isDerived(t) ? 'with inputs' : isAnnounced(t) ? 'on announcement' : fHm(t.time));
const sourcesText = (t) => (isDerived(t) ? <span className="rte-mono">{formulaText(t)}</span> : t.sources.map(sourceName).join(' → '));
const missingText = (t) => (isDerived(t) ? '—' : t.fallback === 'BLOCK' ? <span className="rte-bad">block</span> : `carry ${t.carryDays} d`);

export function RateTypesPage() {
  const s = useRates();
  const navigate = useNavigate();
  return (
    <div className="rte-page">
      <PageHeader
        title={<Titled title="Rate Types" help={`A rate type never holds a value. ${HELP}`} />}
        actions={
          <>
            <RateClock />
            <Button block={false} onClick={() => navigate(ratePath.newType())}>
              <Plus size={15} /> Define a new rate type
            </Button>
          </>
        }
      />
      <Panel title="Rate types" count={s.types.length}>
        <DataTable
          rowKey="key"
          pageSize={20}
          rows={s.types}
          onRowClick={(t) => navigate(ratePath.type(t.key))}
          columns={[
            { key: 'name', header: 'Rate type', render: (t) => <Two a={t.name || '—'} b={t.key} /> },
            { key: 'family', header: 'Family' },
            { key: 'unit', header: 'Unit' },
            { key: 'tenors', header: 'Tenors', render: (t) => t.tenors.filter(Boolean).join(', ') || '—' },
            { key: 'time', header: 'Fixes at', render: fixesAt },
            { key: 'sources', header: 'Sources, in order', render: sourcesText },
            { key: 'method', header: 'Method', render: (t) => (isDerived(t) ? '—' : METHODS[t.method]?.label) },
            { key: 'tol', header: 'Tolerances', render: (t) => (isDerived(t) ? '—' : `move ${t.moveTol}% · sources ${t.crossTol}%`) },
            { key: 'fallback', header: 'If missing', render: missingText },
            { key: 'version', header: 'Version', render: (t) => `v${t.version}` },
            { key: 'status', header: 'Status', render: (t) => <StatusPill status={typeStatus(t)} tone={TYPE_STATUS[typeStatus(t)]} /> },
          ]}
        />
      </Panel>
    </div>
  );
}

/* ---------- the form: four sections ---------- */
const FREQ = [
  { value: 'DAILY', label: 'Every publication day' },
  { value: 'ON_ANNOUNCEMENT', label: 'On announcement' },
];
const APPROVAL = [
  { value: 'AUTO', label: 'Automatic when every check passes' },
  { value: 'ALWAYS', label: 'Always needs a second person' },
];
const FALLBACK = [
  { value: 'BLOCK', label: 'Block — modules must not proceed' },
  { value: 'CARRY', label: 'Carry the previous fixing' },
];
const toMin = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? '');
  return m ? +m[1] * 60 + +m[2] : null;
};

function SourcePicker({ value, onChange, disabled }) {
  const toggle = (k) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div className="rte-sources">
      {SOURCES.map((x) => {
        const i = value.indexOf(x.key);
        return (
          <button type="button" key={x.key} disabled={disabled} className={`rte-chip${i >= 0 ? ' is-on' : ''}`} onClick={() => toggle(x.key)}>
            {i >= 0 && <b>{i + 1}</b>}
            {x.name}
          </button>
        );
      })}
    </div>
  );
}

function TypeForm({ d, set, isNew }) {
  const derived = isDerived(d);
  const num = (k) => (e) => set({ ...d, [k]: e.target.value === '' ? '' : Number(e.target.value) });
  return (
    <>
      <FormSection title="1 · What the rate is" row={1} col={1} fold={false}>
        <TextField label="Key" required value={d.key} disabled={!isNew} onChange={(e) => set({ ...d, key: e.target.value.toUpperCase() })} info="The rate’s permanent code, such as IR.NIBOR or FX.USDNGN.CLOSE. Every fixing, every tenor instrument (IR.NIBOR:3M) and every module that reads the rate (Accruals, Revaluation, Board Rates) refers to it by this code, so it cannot be changed once the rate type exists. Use capitals, digits and dots." />
        <TextField label="Name" required value={d.name} onChange={(e) => set({ ...d, name: e.target.value })} info="The rate’s full name, such as Nigerian Interbank Offered Rate. It is what users see on the Fixing Desk, in History & Lookup, on exceptions and in approvals; the tenor is added after it (· 3M)." />
        <SelectField label="Family" value={d.family} options={isNew ? FAMILIES.filter((f) => f !== 'Derived') : FAMILIES} disabled={derived} onChange={(e) => set({ ...d, family: e.target.value })} info="The kind of rate: an FX fixing (a closing exchange rate), an interest benchmark (NIBOR, Term SOFR), a policy rate set by the Central Bank, or a regulatory rate (such as the customs rate). It groups the rate in the lists and tells users what the rate is for; it does not change how the rate is fixed." />
        <SelectField label="Owner" value={d.owner ?? ''} placeholder="Select…" options={ownerOptions(d.owner)} onChange={(e) => set({ ...d, owner: e.target.value })} info="The department that owns the rate, such as Treasury, Trade, Credit or Online Banking. It answers for the rate’s rules and is who users turn to about its values. The list comes from Static Data › Domain Data › rateType." />
        <TextField label="Unit" value={d.unit} onChange={(e) => set({ ...d, unit: e.target.value })} info="What the number measures, such as % p.a. for an interest rate or NGN per USD for an exchange rate. It is shown beside every value of this rate, so users and modules read the number correctly." />
        <TextField label="Decimal places" type="number" value={d.dp} onChange={num('dp')} info="How precise the rate is: 2 for NIBOR (25.75), 4 for EUR/USD (1.0843). Every quote collected, every fixing published and every rate derived from it is rounded to this many decimal places, so all modules use exactly the same number." />
        {!derived && <TextField label="Tenors (comma-separated)" value={d.tenors.filter(Boolean).join(', ')} onChange={(e) => set({ ...d, tenors: e.target.value.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean) })} info="The periods the rate is published for, such as ON, 1M, 3M, 6M. Each tenor is fixed separately every day as its own instrument (IR.NIBOR:3M), with its own quotes, checks and value, and a deal or component resets on the tenor it names. Leave it empty for a rate with a single value, such as a closing FX rate." />}
      </FormSection>
      {derived ? (
        <FormSection title="How it is derived" row={1} col={2} fold={false}>
          <TextField label="Formula" value={formulaText(d)} disabled />
          {d.derived.arg != null && <TextField label="Spread" type="number" value={d.derived.arg} onChange={(e) => set({ ...d, derived: { ...d.derived, arg: Number(e.target.value) } })} />}
          <Callout tone="info">Published automatically when its inputs are published, and recomputed if any of them is corrected.</Callout>
        </FormSection>
      ) : (
        <>
          <FormSection title="2 · When it fixes" row={1} col={2} fold={false}>
            <SelectField label="Frequency" value={d.freq} options={FREQ} onChange={(e) => set({ ...d, freq: e.target.value, time: e.target.value === 'ON_ANNOUNCEMENT' ? null : d.time ?? 720 })} info="How often the rate gets a new value. Every publication day: the engine expects a fixing each business day and collects it at the fixing time. On announcement: there is no daily fixing; the rate changes only when someone enters a new value (for example after a Central Bank MPC decision) and it stands until the next one." />
            <TextField label="Fixing time" value={d.timeText ?? (d.time == null ? '' : fHm(d.time))} disabled={d.freq === 'ON_ANNOUNCEMENT'} placeholder="HH:MM" onChange={(e) => set({ ...d, time: toMin(e.target.value) ?? d.time, timeText: e.target.value })} info="The time of day (WAT) the rate fixes. When the clock reaches it, the engine collects a quote from every permitted source, checks them and publishes the value. Until then the fixing shows as Expected on the Fixing Desk; set it to when the source publishes, for example 12:00 for NIBOR." />
            <TextField label="Oldest acceptable quote (min)" type="number" value={d.maxAge} onChange={num('maxAge')} info="How old, in minutes, a source’s quote may be when it is collected. A quote stamped earlier than this is discarded as stale and not used, so a source that stopped updating cannot set today’s rate; the engine falls back to the next source instead." />
            <TextField label="Publication calendar" value="Nigeria (NG) — Configuration › Calendars" disabled info="The business calendar that decides which days the rate fixes. On a holiday or weekend no fixing is expected, and a lookup for that day returns the latest earlier fixing. It comes from Configuration › Calendars and is shown here for reference." />
          </FormSection>
          <FormSection title="3 · Where it comes from" row={2} col={1} fold={false}>
            <div className="form-section__full">
              <p className="rte-label rte-titled">
                Permitted sources
                <InfoTip label="Permitted sources" text="Click to add or remove. The order shown is the priority: with Primary with fallback the first source with a valid quote supplies the value, and the others are still compared with it." />
              </p>
              <SourcePicker value={d.sources} onChange={(sources) => set({ ...d, sources })} />
            </div>
            <SelectField label="How the value is chosen" value={d.method} options={Object.entries(METHODS).map(([value, m]) => ({ value, label: m.label }))} onChange={(e) => set({ ...d, method: e.target.value })} info="How one official value is chosen from the quotes collected. Primary with fallback takes the first source in order that has a valid quote and still compares the others with it. Median takes the middle quote, so no single source decides. Average takes the mean. Manual means a person enters it with evidence." />
            <TextField label="Minimum valid sources" type="number" value={d.minSources} onChange={num('minSources')} info="How many sources must return a valid quote for the fixing to publish by itself. If fewer arrive, the check Enough sources fails and the fixing waits for a second person. Median and Average need at least two sources selected." />
          </FormSection>
          <FormSection title="4 · Checks and governance" row={2} col={2} fold={false}>
            <TextField label="Move tolerance %" type="number" step="any" value={d.moveTol} onChange={num('moveTol')} info="The largest move, in %, allowed against the previous fixing. A bigger jump is treated as suspicious: the fixing is not published but waits for a second person, and a Tolerance breach exception is raised. Example: 5% lets NIBOR 3M move from 25.66 to at most 26.94." />
            <TextField label="Source agreement %" type="number" step="any" value={d.crossTol} onChange={num('crossTol')} info="How far apart, in %, the sources’ quotes may be. If they disagree by more, one of them may be wrong: the fixing is not published but waits for a second person, and a Source discrepancy exception is raised." />
            <SelectField label="Publication" value={d.approval} options={APPROVAL} onChange={(e) => set({ ...d, approval: e.target.value })} info="Whether a fixing can go live without a person. Automatic: when every check passes, the value is published at once and modules use it. Always needs a second person: every fixing waits as Pending approval until an approver publishes it, as for policy rates." />
            <SelectField label="If no fixing" value={d.fallback} options={FALLBACK} onChange={(e) => set({ ...d, fallback: e.target.value })} info="What happens when no source gives a valid quote. Block: the fixing is Missing and modules that need it stop (Accruals will not roll the date) until someone collects again or enters a manual fixing; right for benchmarks loans reset on. Carry: yesterday’s value is used, flagged as Carried, so work continues." />
            {d.fallback === 'CARRY' && <TextField label="Carry for at most (days)" type="number" value={d.carryDays} onChange={num('carryDays')} info="How many business days in a row the previous value may stand in for a missing fixing. After that the rate is Missing and blocks like a benchmark, so an old value cannot be used for long without anyone noticing." />}
          </FormSection>
        </>
      )}
    </>
  );
}

/* ---------- view: what the rate is (facts), then how a fixing is made (a step-by-step flow) ---------- */
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* One step: icon + title, a headline value with a short line under it, then its rules.
   A rule is [label, value] (stacked) or { check: text } (a ticked line, for the checks a fixing must pass). */
function Step({ n, tone, icon: Icon, title, lead, sub, rows }) {
  return (
    <li className={`rte-flow__step rte-tone-${tone}`}>
      <div className="rte-flow__head">
        <span className="rte-flow__icon"><Icon size={16} strokeWidth={1.9} /></span>
        <div>
          <span className="rte-flow__n">Step {n}</span>
          <h3>{title}</h3>
        </div>
      </div>
      <div className="rte-flow__lead">
        <strong>{lead}</strong>
        <span>{sub}</span>
      </div>
      <dl className="rte-flow__rows">
        {rows.map((r) =>
          r.check ? (
            <div key={r.check} className="rte-flow__check">
              <dt className="sr-only">Check</dt>
              <dd><Check size={12} strokeWidth={2.6} />{r.check}</dd>
            </div>
          ) : (
            <div key={r[0]}>
              <dt>{r[0]}</dt>
              <dd>{r[1]}</dd>
            </div>
          ),
        )}
      </dl>
    </li>
  );
}

const Ordered = ({ items, mono }) => (
  <span className="rte-flow__list">
    {items.map((x, i) => (
      <span key={x} className={mono ? 'rte-mono' : undefined}>
        <b>{i + 1}</b>
        {mono ? x : sourceName(x)}
      </span>
    ))}
  </span>
);

const noFixing = (t) => (t.fallback === 'CARRY' ? `Carry the previous fixing, for at most ${plural(t.carryDays, 'day')}` : <span className="rte-bad">Block — modules must not proceed</span>);

function flowSteps(t) {
  if (isDerived(t))
    return [
      {
        tone: 1,
        icon: Layers,
        title: 'Wait for the inputs',
        lead: plural(t.derived.inputs.length, 'input'),
        sub: 'each fixed on its own first',
        rows: [['Inputs', <Ordered items={t.derived.inputs} mono />]],
      },
      {
        tone: 0,
        icon: Sigma,
        title: 'Compute',
        lead: <span className="rte-mono">{t.derived.fn}</span>,
        sub: <span className="rte-mono">{formulaText(t)}</span>,
        rows: [...(t.derived.arg != null ? [['Spread', t.derived.arg]] : []), ['Rounded to', plural(t.dp, 'decimal place')]],
      },
      {
        tone: 3,
        icon: Send,
        title: 'Publish',
        lead: 'Automatic',
        sub: 'as soon as its inputs are published',
        rows: [['If an input is corrected', 'Recomputed and republished']],
      },
    ];
  const announced = isAnnounced(t);
  return [
    {
      tone: 1,
      icon: Clock,
      title: 'Collect',
      lead: announced ? 'On announcement' : `${fHm(t.time)} WAT`,
      sub: announced ? 'when a new value is entered' : 'every publication day',
      rows: [
        ['Sources, in order', <Ordered items={t.sources} />],
        ['Quotes no older than', `${t.maxAge} min`],
        ['Calendar', 'Nigeria (NG)'],
      ],
    },
    {
      tone: 2,
      icon: ShieldCheck,
      title: 'Check',
      lead: '3 checks',
      sub: 'all must pass to publish',
      rows: [
        { check: `Moves at most ${t.moveTol}% from the previous fixing` },
        { check: `Sources agree within ${t.crossTol}%` },
        { check: `At least ${plural(t.minSources, 'valid source')}` },
      ],
    },
    {
      tone: 0,
      icon: Sigma,
      title: 'Choose the value',
      lead: METHODS[t.method]?.label,
      sub: { PRIMARY: 'first valid quote, in source order', MANUAL: 'entered by a person, with evidence' }[t.method] ?? 'of the valid quotes',
      rows: [
        ['Rounded to', plural(t.dp, 'decimal place')],
        ['Quoted as', t.unit],
      ],
    },
    t.approval === 'AUTO'
      ? { tone: 3, icon: Send, title: 'Publish', lead: 'Automatic', sub: 'when every check passes', rows: [['If no fixing', noFixing(t)]] }
      : { tone: 3, icon: Send, title: 'Publish', lead: 'Second person', sub: 'approves every fixing', rows: [['If no fixing', noFixing(t)]] },
  ];
}

function TypeFacts({ t }) {
  const steps = flowSteps(t);
  return (
    <>
      <DetailSection
        title="What the rate is"
        fields={[
          ['Key', <span className="rte-mono">{t.key}</span>],
          ['Name', t.name || '—'],
          ['Family', t.family],
          ['Owner', t.owner],
          ['Unit', t.unit],
          ['Decimal places', t.dp],
          ['Tenors', t.tenors.filter(Boolean).join(', ') || '—'],
          ['Version', `v${t.version}`],
        ]}
      />
      <DetailSection title={isDerived(t) ? 'How it is derived' : 'How it fixes'}>
        <ol className={`rte-flow rte-flow--${steps.length}`}>
          {steps.map((x, i) => (
            <Step key={x.title} n={i + 1} {...x} />
          ))}
        </ol>
      </DetailSection>
    </>
  );
}

export function RateTypePage() {
  const { key } = useParams();
  const isNew = key === 'new';
  const s = useRates();
  const navigate = useNavigate();
  const toast = useToast();
  const t = isNew ? null : s.types.find((x) => x.key === key);
  const [draft, setDraft] = useState(() => (isNew ? { ...NEW_TYPE, name: 'New benchmark rate' } : null));
  const [errors, setErrors] = useState([]);
  const { wide, toggle } = useWideLayout();

  if (!isNew && !t) return <EmptyState title="Rate type not found" description="Go back to Rate Types and pick another." action={<Link to={LIST}>Rate Types</Link>} />;

  const pending = t && (t.state === 'PENDING' || t.pending);
  const editing = isNew || draft;
  const submit = (e) => {
    e?.preventDefault();
    const { timeText, ...clean } = draft;
    if (timeText != null && clean.freq === 'DAILY' && toMin(timeText) == null) return setErrors(['Enter the fixing time as HH:MM.']);
    const out = rates.submitType(clean, isNew);
    if (out.errors) return setErrors(out.errors);
    toast(isNew ? 'Submitted for approval' : `Submitted — version ${(Number(t.version) + 0.1).toFixed(1)} waits for a second person`);
    setErrors([]);
    setDraft(null);
    if (isNew) navigate(ratePath.type(draft.key));
  };
  const decide = (approve) => {
    const out = rates.decideType(t.key, approve);
    toast(out.error ?? (approve ? 'Approved' : 'Declined'));
  };
  const diff = t?.pending ? typeDiff(t, t.pending.draft) : [];
  const tolChange = diff.some((x) => ['moveTol', 'crossTol'].includes(x.key));
  const next = t ? (Number(t.version) + 0.1).toFixed(1) : '1.0';

  return (
    <div className="rte-page">
      <PageHeader
        backTo={LIST}
        title={isNew ? 'New Rate Type' : t.name || t.key}
        status={t && <StatusPill status={typeStatus(t)} tone={TYPE_STATUS[typeStatus(t)]} />}
        actions={
          <>
            <RateClock />
            {editing && toggle}
            {!editing && !pending && t.state !== 'RETIRED' && (
              <Button variant="outline" block={false} onClick={() => setDraft(structuredClone({ ...t }))}>
                <Pencil size={14} /> Edit
              </Button>
            )}
          </>
        }
      />
      {pending && (
        <ReviewPanel s={s} by={t.pending?.requestedBy ?? t.requestedBy} ownText="You requested this, so you cannot approve it." onApprove={() => decide(true)} onReject={() => decide(false)}>
          {t.pending ? (
            <>
              <ul className="rte-review__diff">
                {diff.map((x) => (
                  <li key={x.key}>
                    <span>{x.label}</span>
                    <s>{x.from}</s>
                    <span aria-hidden="true">→</span>
                    <b>{x.to}</b>
                    <small>v{t.version} → v{next}</small>
                  </li>
                ))}
              </ul>
              {tolChange && (
                <p className="rte-review__warn">
                  <AlertTriangle size={13} /> A tolerance is being changed. Check it is justified by the rate’s history, not by one awkward day.
                </p>
              )}
            </>
          ) : (
            <ul className="rte-review__diff">
              {[
                ['Key', t.key],
                ['Family', t.family],
                ['Unit', t.unit],
                ['Sources', t.sources.map(sourceName).join(' → ')],
                ['Method', METHODS[t.method]?.label],
              ].map(([a, b]) => (
                <li key={a}>
                  <span>{a}</span>
                  <b>{b}</b>
                </li>
              ))}
            </ul>
          )}
        </ReviewPanel>
      )}
      {editing ? (
        <>
          {!isNew && <Callout tone="info">Changes create version {next} and need a second person’s approval.</Callout>}
          {errors.length > 0 && (
            <Callout tone="danger">
              {errors.map((x) => (
                <div key={x}>{x}</div>
              ))}
            </Callout>
          )}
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
                <Button type="button" variant="neutral" block={false} onClick={() => (isNew ? navigate(LIST) : (setDraft(null), setErrors([])))}>
                  {isNew ? 'Back to the list' : 'Cancel'}
                </Button>
                <Button type="submit" block={false}>Submit for approval</Button>
              </>
            }
          >
            {/* called, not rendered, so FormLayout sees the sections and can place them in two columns */}
            {TypeForm({ d: draft, set: setDraft, isNew })}
          </FormLayout>
        </>
      ) : (
        <Panel>
          <TypeFacts t={t} />
        </Panel>
      )}
    </div>
  );
}
