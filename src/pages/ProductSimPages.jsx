import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, CheckCheck, FileDown, Pencil, Play, SearchX, Send, TriangleAlert, Wand2, Wrench, X } from 'lucide-react';
import AccordionCard from '../components/AccordionCard.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import DetailSection from '../components/DetailSection.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import LookupField from '../components/LookupField.jsx';
import Modal from '../components/Modal.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import ProductField from '../components/ProductFields.jsx';
import ReadinessPanel from '../components/ReadinessPanel.jsx';
import RunProgress from '../components/RunProgress.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { PlainTable } from '../components/RecordTabs.jsx';
import { useToast } from '../components/Toast.jsx';
import { ProductStatus, exportRecord } from './ProductPages.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { configOf, day, isBlank, optsOf, stampsOf } from '../data/products/core.js';
import { DEFS, listPath, recordPath } from '../data/products/index.js';
import { readinessOf, submitBlock } from '../data/products/readiness.js';
import { LK_CPTY } from '../data/products/refs.js';
import './Products.css';

/* Configuration › Products: the simulation and the Configuration Summary (Products-Module.md §12–§13). */

const STAGES = ['Product', 'Deal event', 'Counterparty', 'Dates', 'Amount', 'Pricing', 'Collateral', 'Tax', 'Accounting', 'Other'];
const count = (list, r) => list.filter((c) => c.result === r).length;
const groupsOf = (checks) => STAGES.map((label) => ({ label, checks: checks.filter((c) => (STAGES.includes(c.stage) ? c.stage : 'Other') === label) })).filter((g) => g.checks.length);
const stateOf = (g) => (count(g.checks, 'fail') ? 'fail' : count(g.checks, 'warn') ? 'warn' : 'done');
const noteOf = (g) => {
  const f = count(g.checks, 'fail');
  const w = count(g.checks, 'warn');
  return f ? `${f} failed` : w ? `${w} ${w === 1 ? 'warning' : 'warnings'}` : `${g.checks.length} ${g.checks.length === 1 ? 'check' : 'checks'}`;
};
// 5 → 3 + 2, 6 → 3 + 3, 7 → 4 + 3, 8 → 4 + 4
const perRow = (n) => (n <= 4 ? n : n <= 6 ? 3 : n <= 8 ? 4 : 5);
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function NotFound({ def }) {
  return (
    <div className="prd-page">
      <PageHeader backTo={listPath(def)} title={def.one} />
      <Panel>
        <EmptyState icon={SearchX} title={`${def.one} not found`} />
      </Panel>
    </div>
  );
}

// the modal that plays the run: one stage about every 0.3 s, then it closes itself
function Running({ result, deal, onDone }) {
  const groups = useMemo(() => groupsOf(result.checks), [result]);
  const [at, setAt] = useState(() => (calm() ? groups.length : 0));
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (at >= groups.length) {
      const t = setTimeout(() => done.current(), calm() ? 0 : 650);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setAt((x) => x + 1), 300);
    return () => clearTimeout(t);
  }, [at, groups.length]);
  const failed = count(result.checks, 'fail');
  const status = at < groups.length ? `Checking ${groups[at].label.toLowerCase()}… (${at + 1} of ${groups.length})` : failed ? `Sample deal failed: ${failed} ${failed === 1 ? 'check' : 'checks'}` : 'Sample deal passed';
  return (
    <Modal open size="lg" title="Running simulation" onClose={onDone}>
      <p className="prd-running" role="status">
        {at < groups.length && <span className="prd-spin" aria-hidden="true" />}
        {status}
      </p>
      <RunProgress pct={Math.round((Math.min(at, groups.length) / groups.length) * 100)} columns={perRow(groups.length)} stages={groups.map((g, i) => ({ label: g.label, state: i < at ? stateOf(g) : i === at ? 'now' : 'todo', note: i < at ? noteOf(g) : i === at ? 'Checking…' : 'Waiting' }))} />
      <p className="prd-running__deal">{deal}</p>
    </Modal>
  );
}

function ResultCard({ result, deal, fix, onFix, onEdit }) {
  const failed = count(result.checks, 'fail');
  const warned = count(result.checks, 'warn');
  const passed = count(result.checks, 'pass');
  const groups = groupsOf(result.checks);
  const todo = [...result.checks.filter((c) => c.result === 'fail'), ...result.checks.filter((c) => c.result === 'warn')];
  const ICON = { done: Check, warn: TriangleAlert, fail: X };
  return (
    <div className={`prd-result${failed ? ' is-bad' : ''}`}>
      <header>
        <i>{failed ? <X size={18} strokeWidth={2.6} /> : <Check size={18} strokeWidth={2.6} />}</i>
        <span>
          <b>{failed ? 'Sample deal failed' : 'Sample deal passed'}</b>
          <small>{deal}</small>
        </span>
        <span className="prd-pills">
          {failed > 0 && <StatusPill tone="red" label={`${failed} failed`} />}
          {warned > 0 && <StatusPill tone="amber" label={`${warned} ${warned === 1 ? 'warning' : 'warnings'}`} />}
          <StatusPill tone="green" label={`${passed} passed`} />
        </span>
      </header>
      <ol className="prd-stepper">
        {groups.map((g) => {
          const st = stateOf(g);
          const Icon = ICON[st];
          return (
            <li key={g.label} className={`is-${st}`}>
              <i>
                <Icon size={12} strokeWidth={3} />
              </i>
              <b>{g.label}</b>
              <small>{noteOf(g)}</small>
            </li>
          );
        })}
      </ol>
      {todo.length ? (
        <div className="prd-fixes">
          <h4>{failed ? 'What to fix' : 'To note'}</h4>
          <ul>
            {todo.map((c, i) => (
              <li key={i} className={`is-${c.result}`}>
                <b>
                  {c.text}
                  {c.code && <code>{c.code}</code>}
                </b>
                <span>
                  <Wrench size={13} />
                  {c.advice ?? 'Fix the product setting or the sample-deal value it names, then run the simulation again.'}
                </span>
              </li>
            ))}
          </ul>
          {failed > 0 && fix && (
            <div className="prd-fix">
              <p>{fix.keys.length ? `Fix changes the sample deal’s ${fix.names.join(' and ')} and runs it again.${fix.left ? ` ${fix.left} ${fix.left === 1 ? 'check' : 'checks'} would still fail.` : ''}` : 'Changing the sample deal won’t clear this: it needs a change to the product’s set-up.'}</p>
              {fix.keys.length > 0 && (
                <Button type="button" block={false} className="btn--sm" onClick={onFix}>
                  <Wand2 size={14} />
                  Fix
                </Button>
              )}
              {(fix.left > 0 || !fix.keys.length) && (
                <Button type="button" block={false} className="btn--sm" variant="outline" onClick={onEdit}>
                  <Pencil size={14} />
                  Edit product
                </Button>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="prd-clean">
          Nothing to fix. This deal can be booked on the product as it is set up.
          <br />
          The run is recorded on the product for its Configuration Summary.
        </p>
      )}
      <AccordionCard icon={CheckCheck} tone="blue" title="All checks" meta={`${result.checks.length} checks`}>
        <PlainTable columns={['Stage', 'Check', 'Code', 'Result']} rows={result.checks.map((c) => [c.stage, c.text, c.code ?? '—', <StatusPill key="r" tone={{ pass: 'green', warn: 'amber', fail: 'red' }[c.result]} label={{ pass: 'Passed', warn: 'Warning', fail: 'Failed' }[c.result]} />])} />
      </AccordionCard>
    </div>
  );
}

/* Which sample-deal fields, put back to the sample, clear failures: the product's own run is the judge. */
function findFix(def, v, rec, deal, result) {
  const sample = def.sim.sample(v);
  const bad = (r) => [count(r.checks, 'fail'), count(r.checks, 'warn')];
  let best = { ...deal };
  let score = bad(result);
  const keys = [];
  const fields = def.sim.sections.flatMap((s) => s.fields).filter((x) => x.type !== 'ro');
  for (let pass = 0; pass < 2; pass += 1)
    fields.forEach((x) => {
      if (keys.includes(x.key) || best[x.key] === sample[x.key] || sample[x.key] === undefined) return;
      const next = { ...best, [x.key]: sample[x.key] };
      const s = bad(def.sim.run(v, next, rec));
      if (s[0] < score[0] || (s[0] === score[0] && s[1] < score[1])) {
        best = next;
        score = s;
        keys.push(x.key);
      }
    });
  return { deal: best, keys, names: keys.map((k) => (fields.find((x) => x.key === k).labelFn?.(v) ?? fields.find((x) => x.key === k).label).replace(/ \(.*\)$/, '').toLowerCase()), left: score[0] };
}

export function ProductSimulationPage({ family }) {
  const { id } = useParams();
  return <Simulation key={`${family}-${id}`} def={DEFS[family]} id={id} />;
}
function Simulation({ def, id }) {
  const all = def.store.use();
  const navigate = useNavigate();
  const toast = useToast();
  const { wide, toggle } = useWideLayout();
  const first = all.find((x) => x.id === id);
  const [pid, setPid] = useState(id);
  const rec = all.find((x) => x.id === pid) ?? first;
  const [d, setD] = useState(() => (first ? def.sim.sample(configOf(first)) : {}));
  const [run, setRun] = useState(null); // playing
  const [result, setResult] = useState(null);
  if (!first) return <NotFound def={def} />;
  const v = configOf(rec);
  // fields of the sample deal that fit this product
  const fieldsOf = (s) => s.fields.filter((x) => (!x.when || x.when(d)) && (!x.whenP || x.whenP(v)));
  const ready = def.sim.sections.every((s) => fieldsOf(s).every((x) => !x.req || !isBlank(d[x.key])));
  const label = def.sim.describe(d, v);
  const set = (k, x) => {
    setD((s) => ({ ...s, [k]: x }));
    setResult(null);
  };
  const go = (deal) => {
    const r = def.sim.run(v, deal, rec);
    setResult(null);
    setRun({ r, deal });
  };
  const finish = () => {
    if (!run) return;
    const { r, deal } = run;
    setRun(null);
    setResult({ ...r, deal, label: def.sim.describe(deal, v), fix: count(r.checks, 'fail') ? findFix(def, v, rec, deal, r) : null });
    if (count(r.checks, 'fail')) toast('Simulation failed', { tone: 'warning' });
    else {
      def.store.stampSim(rec.id);
      toast('Simulation passed');
    }
  };
  const lookups = { cpty: LK_CPTY, ...(def.sim.lookups ?? {}) };
  const field = (x) => {
    if (x.lookupName) return <LookupField key={x.key} label={x.label} required={x.req} lookup={lookups[x.lookupName]} value={d[x.key]} onChange={(val) => set(x.key, val)} />;
    const shaped = { ...x, label: x.labelFn ? x.labelFn(v) : x.label, labelFn: undefined, options: typeof x.options === 'function' ? () => optsOf({ options: () => x.options(d, v) }, d) : x.options, value: x.type === 'ro' ? () => x.value(d, v) : undefined, when: undefined };
    return <ProductField key={x.key} def={{}} field={shaped} v={d} onChange={set} />;
  };
  return (
    <div className="prd-page">
      <PageHeader
        backTo={recordPath(def, id)}
        title={`${def.one} simulation`}
        actions={
          <>
            {toggle}
            <Button block={false} variant="outline" onClick={() => navigate(`${recordPath(def, rec.id)}/summary`)}>
              Configuration summary
            </Button>
          </>
        }
      />
      <FormLayout
        wide={wide}
        autoFill={false}
        note="Nothing is booked."
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) go(d);
        }}
        actions={
          <>
            <Button type="button" block={false} variant="outline" onClick={() => navigate(recordPath(def, id))}>
              Cancel
            </Button>
            <Button type="submit" block={false} disabled={!ready} title={ready ? undefined : 'Fill in the sample deal first'}>
              <Play size={15} />
              Run simulation
            </Button>
          </>
        }
      >
        {def.sim.sections.map((s, i) => (
          <FormSection key={s.title} title={s.title} stacked={!wide} row={1} col={i + 1} fold={false}>
            {i === 0 && <ProductPicker def={def} all={all} value={rec.id} onPick={(x) => (setPid(x), setD(def.sim.sample(configOf(all.find((r) => r.id === x)))), setResult(null))} />}
            {fieldsOf(s).map(field)}
          </FormSection>
        ))}
        {result && (
          <FormSection key="result" title="Result" stacked fold={false}>
            <div className="form-section__full">
              <ResultCard
                result={result}
                deal={result.label}
                fix={result.fix}
                onFix={() => {
                  setD(result.fix.deal);
                  toast(`Sample deal changed: ${result.fix.names.join(', ')}. Running it again…`);
                  go(result.fix.deal);
                }}
                onEdit={() => navigate(`${recordPath(def, rec.id)}?edit=1`)}
              />
            </div>
          </FormSection>
        )}
      </FormLayout>
      {result?.previews.map((p) => (
        <Panel key={p.title} title={p.title}>
          {p.rows.length ? <PlainTable columns={p.columns} rows={p.rows} /> : <p className="prd-none">None on this deal.</p>}
        </Panel>
      ))}
      {run && <Running result={run.r} deal={label} onDone={finish} />}
    </div>
  );
}
// any product and version of this page
function ProductPicker({ def, all, value, onPick }) {
  return <LookupField label={def.key === 'charge' ? 'Definition' : 'Product'} required lookup={{ title: def.one, searchPlaceholder: 'Search…', items: () => all.map((r) => ({ id: r.id, code: r.v.code ?? r.v.chargeType, name: r.v.name, version: `v${r.version}` })), get: (x) => all.map((r) => ({ id: r.id, code: r.v.code ?? r.v.chargeType, version: `v${r.version}` })).find((r) => r.id === x), id: (r) => r.id, label: (r) => (r ? `${r.code} ${r.version}` : ''), searchText: (r) => `${r.id} ${r.code} ${r.name}`, columns: [{ key: 'id', header: 'ID' }, { key: 'code', header: 'Code' }, { key: 'name', header: 'Name' }, { key: 'version', header: 'Version' }] }} value={value} onChange={(x) => x && onPick(x)} />;
}

/* ---------- configuration summary ---------- */
export function ProductSummaryPage({ family }) {
  const { id } = useParams();
  return <Summary key={`${family}-${id}`} def={DEFS[family]} id={id} />;
}
function Summary({ def, id }) {
  const all = def.store.use();
  const navigate = useNavigate();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const r = all.find((x) => x.id === id);
  if (!r) return <NotFound def={def} />;
  const v = configOf(r);
  const refs = def.refs(v);
  const items = readinessOf(def, r);
  const why = submitBlock(def, r);
  const st = stampsOf(r);
  const open = items.filter((x) => x.state !== 'done').length;
  const shown = items.map((x) => ({ ...x, action: x.sign && !r.pending ? { label: 'Sign off', onClick: () => (def.store.signOff(id, x.sign), toast(`${x.sign} sign-off recorded`)) } : undefined }));
  const h = def.hero({ ...r, v });
  return (
    <div className="prd-page">
      <PageHeader
        backTo={recordPath(def, id)}
        title="Configuration Summary"
        status={<ProductStatus def={def} r={r} />}
        actions={
          <>
            <Button block={false} variant="outline" onClick={() => exportRecord(def, { ...r, v }, toast, [{ title: 'Readiness', items }, { title: 'Reference records used', columns: ['Record', 'Status'], rows: refs.map((x) => [x.name, x.status]) }])}>
              <FileDown size={15} />
              Export PDF
            </Button>
            <Button block={false} variant="outline" onClick={() => navigate(`${recordPath(def, id)}/simulation`)}>
              Simulate
            </Button>
            <Button block={false} disabled={Boolean(why)} title={why ?? undefined} onClick={() => setAsking(true)}>
              <Send size={15} />
              Submit for approval
            </Button>
          </>
        }
      />
      {r.pending && <Callout tone="warning" title="Waiting for approval">{`Submitted by ${r.pending.by}.`}</Callout>}
      <DetailSection
        title={`${h.tag} ${h.title}`}
        fields={[
          ['Product', `${r.id} ${v.code ?? v.chargeType}`],
          ['Status', <ProductStatus key="s" def={def} r={r} />],
          [def.typeLabel ?? 'Product Type', def.engine(v)],
          ['Last Simulated', st.sim ? `${day(st.sim.at)}, ${st.sim.by}` : 'Not run'],
        ]}
      />
      <ReadinessPanel items={shown} status={open ? `${open} ${open === 1 ? 'item' : 'items'} before it can be submitted` : 'Ready to submit'} />
      <Panel title="Reference records used" count={refs.length}>
        <PlainTable columns={['Record', 'Status']} rows={refs.map((x) => [x.name, <StatusPill key="p" tone={x.status === 'Active' ? 'green' : 'red'} label={x.status} />])} />
      </Panel>
      <ConfirmDialog
        open={asking}
        tone="primary"
        title="Submit for approval?"
        message="A second user must approve it."
        confirmLabel="Submit for approval"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          def.store.submit(id);
          toast(`${id} submitted for approval`);
          navigate(recordPath(def, id));
        }}
      />
    </div>
  );
}
