import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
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
import './RateEngine.css';

/* Static Data › Rate Engine › Rate Types — the list (Blueprint §12.1) and one rate type: view, create, change (§12.2). */

const HELP =
  'It is the rulebook for a rate. Values are fixings made under it. Changing a rule — a tolerance, a source, a fixing time — creates a new version that a second person approves, so a tolerance cannot be quietly widened to let a rate through.';
const LIST = RATE_SECTIONS[1].to;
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
        <TextField label="Key" required value={d.key} disabled={!isNew} onChange={(e) => set({ ...d, key: e.target.value.toUpperCase() })} info="Capitals, digits and dots, such as IR.NIBOR. Permanent: it cannot change after the rate type is created, because fixings and the modules that read them refer to it." />
        <TextField label="Name" required value={d.name} onChange={(e) => set({ ...d, name: e.target.value })} />
        <SelectField label="Family" value={d.family} options={isNew ? FAMILIES.filter((f) => f !== 'Derived') : FAMILIES} disabled={derived} onChange={(e) => set({ ...d, family: e.target.value })} />
        <TextField label="Owner" value={d.owner} onChange={(e) => set({ ...d, owner: e.target.value })} />
        <TextField label="Unit" value={d.unit} onChange={(e) => set({ ...d, unit: e.target.value })} />
        <TextField label="Decimal places" type="number" value={d.dp} onChange={num('dp')} info="Every value of this rate — quotes, fixings and derived values — is rounded to this many decimal places." />
        {!derived && <TextField label="Tenors (comma-separated)" value={d.tenors.filter(Boolean).join(', ')} onChange={(e) => set({ ...d, tenors: e.target.value.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean) })} info="Each tenor is its own instrument, such as IR.NIBOR:3M. Leave empty for a rate with no tenors." />}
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
            <SelectField label="Frequency" value={d.freq} options={FREQ} onChange={(e) => set({ ...d, freq: e.target.value, time: e.target.value === 'ON_ANNOUNCEMENT' ? null : d.time ?? 720 })} />
            <TextField label="Fixing time" value={d.timeText ?? (d.time == null ? '' : fHm(d.time))} disabled={d.freq === 'ON_ANNOUNCEMENT'} placeholder="HH:MM" onChange={(e) => set({ ...d, time: toMin(e.target.value) ?? d.time, timeText: e.target.value })} info="Local time (WAT). At this time the service collects a quote from every permitted source." />
            <TextField label="Oldest acceptable quote (min)" type="number" value={d.maxAge} onChange={num('maxAge')} info="A quote older than this when collected is discarded as stale." />
            <TextField label="Publication calendar" value="Nigeria (NG) — Configuration › Calendars" disabled info="Business days come from the Business Calendar; shown here, not edited." />
          </FormSection>
          <FormSection title="3 · Where it comes from" row={2} col={1} fold={false}>
            <div className="form-section__full">
              <p className="rte-label rte-titled">
                Permitted sources
                <InfoTip label="Permitted sources" text="Click to add or remove. The order shown is the priority: with Primary with fallback the first source with a valid quote supplies the value, and the others are still compared with it." />
              </p>
              <SourcePicker value={d.sources} onChange={(sources) => set({ ...d, sources })} />
            </div>
            <SelectField label="How the value is chosen" value={d.method} options={Object.entries(METHODS).map(([value, m]) => ({ value, label: m.label }))} onChange={(e) => set({ ...d, method: e.target.value })} info={Object.values(METHODS).map((m) => `${m.label}: ${m.note}`).join(' ')} />
            <TextField label="Minimum valid sources" type="number" value={d.minSources} onChange={num('minSources')} info="Valid quotes needed. Median and average need at least this many sources selected." />
          </FormSection>
          <FormSection title="4 · Checks and governance" row={2} col={2} fold={false}>
            <TextField label="Move tolerance %" type="number" step="any" value={d.moveTol} onChange={num('moveTol')} info="The largest acceptable change against the previous fixing. Beyond it, the fixing waits for a second person." />
            <TextField label="Source agreement %" type="number" step="any" value={d.crossTol} onChange={num('crossTol')} info="The largest acceptable spread between sources. Beyond it, publication stops for review." />
            <SelectField label="Publication" value={d.approval} options={APPROVAL} onChange={(e) => set({ ...d, approval: e.target.value })} />
            <SelectField label="If no fixing" value={d.fallback} options={FALLBACK} onChange={(e) => set({ ...d, fallback: e.target.value })} info="Block is right for a benchmark that loans reset on. Carry uses the previous fixing, flagged as carried." />
            {d.fallback === 'CARRY' && <TextField label="Carry for at most (days)" type="number" value={d.carryDays} onChange={num('carryDays')} />}
          </FormSection>
        </>
      )}
    </>
  );
}

/* ---------- view: the same four sections as facts ---------- */
function TypeFacts({ t }) {
  const derived = isDerived(t);
  return (
    <>
      <DetailSection
        title="1 · What the rate is"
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
      {derived ? (
        <DetailSection
          title="How it is derived"
          fields={[
            ['Formula', <span className="rte-mono">{formulaText(t)}</span>, { span: 2 }],
            ['Inputs', t.derived.inputs.join(', ')],
            ...(t.derived.arg != null ? [['Spread', t.derived.arg]] : []),
            ['Publication', 'Published automatically when its inputs are published, and recomputed if any of them is corrected.', { wide: true }],
          ]}
        />
      ) : (
        <>
          <DetailSection
            title="2 · When it fixes"
            fields={[
              ['Frequency', FREQ.find((x) => x.value === t.freq)?.label],
              ['Fixing time', isAnnounced(t) ? 'On announcement' : `${fHm(t.time)} WAT`],
              ['Oldest acceptable quote', `${t.maxAge} min`],
              ['Publication calendar', 'Nigeria (NG)'],
            ]}
          />
          <DetailSection
            title="3 · Where it comes from"
            fields={[
              ['Permitted sources, in order', t.sources.map((k, i) => `${i + 1} · ${sourceName(k)}`).join('   '), { span: 2 }],
              ['How the value is chosen', METHODS[t.method]?.label],
              ['Minimum valid sources', t.minSources],
            ]}
          />
          <DetailSection
            title="4 · Checks and governance"
            fields={[
              ['Move tolerance', `${t.moveTol}%`],
              ['Source agreement', `${t.crossTol}%`],
              ['Publication', APPROVAL.find((x) => x.value === t.approval)?.label],
              ['If no fixing', t.fallback === 'CARRY' ? `Carry the previous fixing, for at most ${t.carryDays} day${t.carryDays === 1 ? '' : 's'}` : 'Block — modules must not proceed'],
            ]}
          />
        </>
      )}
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
              <table className="rte-mini">
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>Now (v{t.version})</th>
                    <th>Proposed (v{next})</th>
                  </tr>
                </thead>
                <tbody>
                  {diff.map((x) => (
                    <tr key={x.key}>
                      <td>{x.label}</td>
                      <td>{x.from}</td>
                      <td><b>{x.to}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {tolChange && <Callout tone="warning">A tolerance is being changed. Check it is justified by the rate’s history, not by one awkward day.</Callout>}
            </>
          ) : (
            <table className="rte-mini">
              <tbody>
                {[
                  ['Key', t.key],
                  ['Family', t.family],
                  ['Unit', t.unit],
                  ['Sources', t.sources.map(sourceName).join(' → ')],
                  ['Method', METHODS[t.method]?.label],
                ].map(([a, b]) => (
                  <tr key={a}>
                    <td>{a}</td>
                    <td><b>{b}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </ReviewPanel>
      )}
      {pending && <Callout tone="info">This version is awaiting approval.</Callout>}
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
