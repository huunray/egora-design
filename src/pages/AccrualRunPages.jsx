import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertOctagon, ArrowRight, CalendarCheck2, CheckCircle2, Circle, Coins, Eye, History, Layers3, LineChart, Loader2, Lock, MoreVertical, PauseCircle, Play, PlayCircle, RotateCcw, SearchX, ShieldCheck, TriangleAlert, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import DataTable from '../components/DataTable.jsx';
import Button from '../components/Button.jsx';
import Drawer from '../components/Drawer.jsx';
import Tabs from '../components/Tabs.jsx';
import Menu from '../components/Menu.jsx';
import SearchField from '../components/SearchField.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useToast } from '../components/Toast.jsx';
import { AccrualHeaderActions, AccStatus, EntryTypePill, ExplainDrawer } from '../components/AccrualShared.jsx';
import { TitleInfo } from './ProductMapPages.jsx';
import { actions, approvalPath, componentPath, kindLabel, useAccruals } from '../data/accruals/store.js';
import { activeCount, openExceptions, periodEnd, suspendedCount } from '../data/accruals/state.js';
import { addDays, days, expectedOn, fmt, money, monthOf } from '../data/accruals/engine.js';
import { ACCRUALS_BASE, EXCEPTION_TYPES, FX_PAIR } from '../data/accruals/config.js';
import { formatDate, formatDateTime } from '../utils/format.js';
import './AccrualRun.css';

/*
 * Accrual Engine › Overview (the daily run), Accrual Ledger, Period End, Exceptions (Kachasi Accrual Engine spec + Build Blueprint
 * §10–§12). The engine (data/accruals) does the work; these pages show it and call its actions. The run date is the
 * business date in the top bar.
 */

const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const byCcy = (obj) =>
  Object.entries(obj ?? {})
    .map(([ccy, n]) => money(ccy, n))
    .join(' · ') || '—';
const RESULT_TONE = { COMPLETE: 'green', INCOMPLETE: 'red', 'IDEMPOTENT RE-RUN': 'slate' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function Tile({ icon: Icon, tone, label, value, line, onClick }) {
  const Box = onClick ? 'button' : 'div';
  return (
    <Box {...(onClick ? { type: 'button', onClick } : {})} className={`acr-tile${onClick ? ' is-link' : ''}`}>
      <span className={`acr-tile__ico acr-tile__ico--${tone}`}>
        <Icon size={17} strokeWidth={1.8} />
      </span>
      <small>{label}</small>
      <b>{value}</b>
      <span>{line}</span>
    </Box>
  );
}

// the open blocking exceptions, one red banner each
function ExceptionBanners({ s }) {
  const open = openExceptions(s).filter((x) => x.cls === 'BLOCKING');
  if (!open.length) return null;
  return (
    <div className="acr-banners">
      {open.map((x) => {
        const c = s.components.find((k) => k.id === x.cid);
        return (
          <div key={x.id} className="acr-banner" role="alert">
            <AlertOctagon size={18} strokeWidth={1.9} />
            <div>
              <b>
                {x.type} · {x.cls}
              </b>
              <span>
                {c ? `${c.instrument} · ${c.name}: ` : ''}
                {x.message}. Publish the fixing in <Link to={`${ACCRUALS_BASE}/fixings`}>Rate Fixings</Link>, then run again — the missed days are accrued one by one.
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// one line per component of a run: what happened to it
function lineOutcome(l) {
  if (l.failed) return { tone: 'red', label: 'Failed' };
  if (!l.written) return { tone: 'slate', label: 'Skipped' };
  if (l.memo) return { tone: 'purple', label: 'Memo' };
  return { tone: 'green', label: 'Accrued' };
}

// ---------- results by component: the table the run fills in as it goes, and keeps as the last run's result ----------
const STAGES = ['Checking inputs', 'Accruing components', 'Aggregating postings', 'Checksum'];

function ComponentResults({ lines, done = lines.length, running = false }) {
  const s = useAccruals();
  return (
    <table className="acr-recon acr-results">
      <thead>
        <tr>
          <th className="acr-results__ico" aria-label="Progress" />
          <th>Component</th>
          <th>Outcome</th>
          <th className="num">Entries</th>
          <th className="num">Amount</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((l, i) => {
          const c = s.components.find((k) => k.id === l.cid);
          const state = i < done ? 'done' : i === done && running ? 'now' : 'todo';
          const o = lineOutcome(l);
          return (
            <tr key={l.cid} className={`is-${state}`}>
              <td className="acr-results__ico">
                {state === 'done' ? o.tone === 'red' ? <XCircle size={16} strokeWidth={2} className="acr-bad" /> : <CheckCircle2 size={16} strokeWidth={2} className="acr-good" /> : state === 'now' ? <Loader2 size={16} strokeWidth={2} className="acr-spin" /> : <Circle size={16} strokeWidth={1.6} />}
              </td>
              <td>
                <span className="acr-two">
                  <Link to={componentPath(l.cid)} className="acr-link">
                    {c?.instrument ?? l.cid}
                  </Link>
                  <small>{c?.name}</small>
                </span>
              </td>
              <td>{state === 'done' ? <span className="acr-results__out"><StatusPill tone={o.tone} label={o.label} />{l.failed && <small className="acr-bad">{l.failed.why}</small>}</span> : <small className="acr-dim">{state === 'now' ? 'Accruing…' : 'Waiting'}</small>}</td>
              <td className="num">{state === 'done' ? l.written : ''}</td>
              <td className="num">{state === 'done' ? (l.written ? <b className="acr-num">{money(l.ccy, l.amount)}</b> : '—') : ''}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// the run in progress, shown in the Last Run box; when it ends the run is saved and the box shows its result
function RunInProgress({ prepared, onDone }) {
  const { result } = prepared;
  const lines = result.lines ?? [];
  const [stage, setStage] = useState(0);
  const [done, setDone] = useState(0);
  const committed = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      await sleep(650);
      if (!alive) return;
      setStage(1);
      for (let i = 0; i < lines.length; i++) {
        await sleep(lines[i].written ? 420 : 180);
        if (!alive) return;
        setDone(i + 1);
      }
      await sleep(250);
      if (!alive) return;
      setStage(2);
      await sleep(600);
      if (!alive) return;
      setStage(3);
      await sleep(500);
      if (!alive || committed.current) return;
      committed.current = true;
      actions.commit(prepared.state);
      onDone(result);
    })();
    return () => {
      alive = false;
    };
  }, [prepared, lines, onDone, result]);

  const total = 1 + lines.length + 2;
  const progressed = Math.min(total, (stage >= 1 ? 1 : 0) + done + (stage >= 3 ? 1 : 0));
  const pct = Math.round((progressed / total) * 100);

  return (
    <Panel
      className="acr-last is-running"
      title={`Running — ${result.runId}`}
      actions={
        <div className="acr-pills">
          <span className="acr-for">for {formatDate(result.date)}</span>
          <StatusPill tone="purple" label="RUNNING" />
        </div>
      }
    >
      <div className="acr-run">
        <div className="acr-run__bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${pct}%` }} />
          <b>{pct}%</b>
        </div>
        <ol className="acr-run__stages">
          {STAGES.map((label, i) => {
            const state = stage > i ? 'done' : stage === i ? 'now' : 'todo';
            const note = i === 0 ? `${lines.length} live components · fixings checked` : i === 1 ? `${done} of ${lines.length}` : i === 2 ? (stage > 2 ? `${result.postings.length} postings` : '') : '';
            return (
              <li key={label} className={`is-${state}`}>
                {state === 'done' ? <CheckCircle2 size={16} strokeWidth={2} /> : state === 'now' ? <Loader2 size={16} strokeWidth={2} className="acr-spin" /> : <Circle size={16} strokeWidth={1.8} />}
                <span>{label}</span>
                {state !== 'todo' && note && <small>{note}</small>}
              </li>
            );
          })}
        </ol>
        <div className="acr-subhead">
          <b>Results by component</b>
          <span>
            {done} of {lines.length} done
          </span>
        </div>
        <ComponentResults lines={lines} done={done} running={stage === 1} />
      </div>
    </Panel>
  );
}

// ---------- one run, from the right ----------
function RunDrawer({ run, onClose }) {
  const s = useAccruals();
  const comp = (cid) => s.components.find((c) => c.id === cid);
  return (
    <Drawer open={Boolean(run)} onClose={onClose} className="acr-rundrawer" title={run ? run.runId : ''} subtitle={run ? `for ${formatDate(run.date)} · ${run.by} · ${formatDateTime(run.at)}` : ''}>
      {run && (
        <div className="acr-rd">
          <section className={`acr-rd__hero acr-rd__hero--${RESULT_TONE[run.result]}`}>
            <div>
              <small>Result</small>
              <b>{run.result === 'COMPLETE' ? 'Complete' : run.result === 'INCOMPLETE' ? 'Incomplete' : 'Idempotent re-run'}</b>
              <span>{byCcy(run.totals)}</span>
            </div>
            <span className="acr-pills">
              <StatusPill tone={RESULT_TONE[run.result]} label={run.result} />
              <StatusPill tone={run.checksum ? 'green' : 'red'} label={run.checksum ? 'Checksum matches' : 'Checksum break'} />
            </span>
          </section>

          <dl className="acr-counts">
            <div>
              <dt>Processed</dt>
              <dd>{run.processed}</dd>
            </div>
            <div>
              <dt>Written</dt>
              <dd>{run.written}</dd>
            </div>
            <div>
              <dt>Skipped</dt>
              <dd>{run.skipped}</dd>
            </div>
            <div className={run.failed.length ? 'is-bad' : undefined}>
              <dt>Failed</dt>
              <dd>{run.failed.length}</dd>
            </div>
          </dl>

          {run.failed.length > 0 && (
            <ul className="acr-fails">
              {run.failed.map((f) => {
                const c = comp(f.cid);
                return (
                  <li key={f.cid}>
                    <TriangleAlert size={15} strokeWidth={1.9} />
                    <Link to={componentPath(f.cid)}>{c ? `${c.instrument} · ${c.name}` : f.cid}</Link>
                    <span>
                      {formatDate(f.date)} — {f.why}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {run.lines?.length > 0 && (
            <section className="acr-rd__card">
              <h3>Results by component</h3>
              <table className="acr-recon acr-rd__table">
                <thead>
                  <tr>
                    <th>Component</th>
                    <th className="num">Entries</th>
                    <th className="num">Amount</th>
                    <th>Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {run.lines.map((l) => {
                    const c = comp(l.cid);
                    const o = lineOutcome(l);
                    return (
                      <tr key={l.cid}>
                        <td>
                          <span className="acr-two">
                            <Link to={componentPath(l.cid)} className="acr-link">
                              {c?.instrument ?? l.cid}
                            </Link>
                            <small>{c?.name}</small>
                          </span>
                        </td>
                        <td className="num">{l.written}</td>
                        <td className="num">{l.written ? money(l.ccy, l.amount) : '—'}</td>
                        <td>
                          <StatusPill tone={o.tone} label={o.label} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}

          <section className="acr-rd__card">
            <h3>Aggregated postings</h3>
            {run.postings.length ? (
              <ul className="acr-rd__posts">
                {run.postings.map((p) => (
                  <li key={`${p.debit}${p.credit}${p.ccy}`}>
                    <span>{p.debit}</span>
                    <ArrowRight size={14} strokeWidth={2} />
                    <span>{p.credit}</span>
                    <small>{p.count} entries</small>
                    <b className="acr-num">{money(p.ccy, p.amount)}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="acr-none">No postings: nothing was written.</p>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}

const postingColumns = [
  { key: 'debit', header: 'Debit', render: (p) => p.debit },
  { key: 'credit', header: 'Credit', render: (p) => p.credit },
  { key: 'count', header: 'Entries', align: 'right', render: (p) => p.count },
  { key: 'amount', header: 'Amount', align: 'right', render: (p) => <b className="acr-num">{money(p.ccy, p.amount)}</b> },
];

// ---------- needs attention: open exceptions, fixings due soon, requests waiting for approval, components on memo ----------
const SOON_DAYS = 14;
function needsAttention(s) {
  const comp = (cid) => s.components.find((c) => c.id === cid);
  const out = openExceptions(s).map((x) => {
    const c = comp(x.cid);
    return { id: x.id, kind: 'exception', ref: c?.instrument ?? x.id, sub: c?.name ?? x.type, what: x.message, status: x.cls === 'BLOCKING' ? 'Blocking' : 'Warning', tone: x.cls === 'BLOCKING' ? 'red' : 'amber', rates: x.type === 'RATE_FIXING_MISSED', c, x };
  });
  // floating components whose next reset is close and has no fixing yet
  for (const c of s.components) {
    if (c.status === 'CLOSED' || c.rate?.kind !== 'FLOAT') continue;
    const next = (c.rate.resets ?? []).filter((r) => r > s.businessDate).sort()[0];
    if (!next || days(s.businessDate, next) > SOON_DAYS) continue;
    if (s.fixings.some((f) => f.benchmark === c.rate.benchmark && f.resetDate === next)) continue;
    const inDays = days(s.businessDate, next);
    out.push({ id: `F-${c.id}-${next}`, kind: 'fixing', ref: c.instrument, sub: c.name, what: `${c.rate.benchmark} fixing for the ${formatDate(next)} reset is not published yet — due in ${inDays} day${inDays === 1 ? '' : 's'}`, status: 'Due soon', tone: 'blue', rates: true, c, reset: next, inDays });
  }
  // amendment, suspension and reinstatement requests waiting for a checker
  for (const a of s.approvals.filter((x) => x.status === 'PENDING')) {
    const c = comp(a.cid);
    out.push({ id: a.id, kind: 'approval', ref: c?.instrument ?? a.id, sub: c?.name ?? a.kind, what: `${kindLabel(a.kind)}: ${a.summary ?? 'request'}`, status: 'Awaiting approval', tone: 'purple', rates: false, c, a });
  }
  for (const c of s.components.filter((x) => x.status === 'SUSPENDED')) {
    out.push({ id: `S-${c.id}`, kind: 'suspended', ref: c.instrument, sub: c.name, what: `Suspended${c.suspendedFrom ? ` from ${formatDate(c.suspendedFrom)}` : ''} — accruing as memo, not to P&L`, status: 'Suspended', tone: 'amber', rates: false, c });
  }
  return out;
}

// a fixing due, a request waiting or a suspended component, from the right (exceptions use ExceptionDrawer)
function AttentionDrawer({ item, onClose }) {
  const navigate = useNavigate();
  const c = item?.c;
  const look = !item
    ? null
    : item.kind === 'fixing'
      ? { icon: LineChart, tone: 'info', title: `${c.rate.benchmark} fixing due ${formatDate(item.reset)}`, line: `In ${item.inDays} day${item.inDays === 1 ? '' : 's'} · ${c.rate.benchmark} + ${c.rate.spreadSteps?.at(-1)?.value ?? c.rate.spread}% spread`, means: `The component resets on ${formatDate(item.reset)}. Without a published fixing that day's run stops for this component (a blocking RATE_FIXING_MISSED) until the rate is published; the other components accrue as normal.`, go: { label: 'Open Rate Fixings', to: `${ACCRUALS_BASE}/fixings` } }
      : item.kind === 'approval'
        ? { icon: ShieldCheck, tone: 'purple', title: `${kindLabel(item.a.kind)} request ${item.a.id}`, line: `By ${item.a.requestedBy} · ${formatDateTime(item.a.requestedAt)}`, means: item.a.reason ?? 'A change waiting for a checker.', go: { label: 'Open Request', to: approvalPath(item.a.id) } }
        : { icon: PauseCircle, tone: 'warn', title: 'Suspended — accruing as memo', line: c.suspendedFrom ? `From ${formatDate(c.suspendedFrom)}${c.suspendedBy ? ` · by ${c.suspendedBy}` : ''}` : 'Suspended', means: 'The component still accrues every day, but as memo entries: nothing reaches P&L until it is reinstated. Reinstate it from the component once the cause is cleared.', go: { label: 'Open Component', to: componentPath(c.id) } };
  const Icon = look?.icon;
  return (
    <Drawer
      open={Boolean(item)}
      onClose={onClose}
      className="acr-xdrawer"
      title={c ? c.instrument : ''}
      subtitle={c ? c.name : ''}
      footer={
        look ? (
          <>
            {item.kind !== 'suspended' && (
              <Button block={false} variant="neutral" onClick={() => navigate(componentPath(c.id))}>
                Open Component
              </Button>
            )}
            <Button block={false} onClick={() => navigate(look.go.to)}>
              {look.go.label}
            </Button>
          </>
        ) : null
      }
    >
      {look && (
        <div className="acr-xd">
          <section className={`acr-xd__hero is-${look.tone}`}>
            <span className="acr-xd__ico">
              <Icon size={22} strokeWidth={1.9} />
            </span>
            <div>
              <b>{look.title}</b>
              <span>{look.line}</span>
            </div>
            <span className="acr-pills">
              <StatusPill tone={item.tone} label={item.status} />
            </span>
          </section>
          <section className="acr-rd__card">
            <h3>{item.kind === 'approval' ? 'Reason' : 'What it means'}</h3>
            <p className="acr-xd__text">{look.means}</p>
            {item.kind === 'approval' && item.a.summary && <p className="acr-xd__text">{item.a.summary}</p>}
          </section>
          <dl className="acr-counts">
            <div>
              <dt>Customer</dt>
              <dd>{c.customer ?? '—'}</dd>
            </div>
            <div>
              <dt>Currency</dt>
              <dd>{c.ccy ?? '—'}</dd>
            </div>
            <div>
              <dt>Accrued to</dt>
              <dd>{c.lastAccrued ? formatDate(c.lastAccrued) : '—'}</dd>
            </div>
            <div>
              <dt>Version</dt>
              <dd>v{c.version}</dd>
            </div>
          </dl>
        </div>
      )}
    </Drawer>
  );
}

// ---------- Overview (the daily run) ----------
export function AccrualRunPage() {
  const s = useAccruals();
  const toast = useToast();
  const [prepared, setPrepared] = useState(null);
  const [justRan, setJustRan] = useState(null);
  const finishRun = useCallback((r) => {
    setPrepared(null);
    setJustRan(r.runId);
  }, []);
  const [viewRun, setViewRun] = useState(null);
  const [tab, setTab] = useState('last');
  const [viewItem, setViewItem] = useState(null);
  const navigate = useNavigate();
  const last = s.runs[0];
  const attention = needsAttention(s);
  const blockingCount = attention.filter((a) => a.status === 'Blocking').length;
  const expected = useMemo(() => expectedOn(s.components, s.fixings, s.businessDate, s.ledger), [s.components, s.fixings, s.businessDate, s.ledger]);
  const accruedTo = s.components.filter((c) => c.status !== 'CLOSED' && c.lastAccrued).map((c) => c.lastAccrued).sort()[0];

  // Re-run the Last Date: its progress plays in the Last Run box, then the box shows its result
  const rerun = () => {
    const p = actions.prepareRerun();
    if (p.result?.error) return toast(p.result.error, { tone: 'warning' });
    setJustRan(null);
    setTab('last');
    setPrepared(p);
  };
  const doneToday = accruedTo && accruedTo >= s.businessDate;
  const statusLabel = !last ? 'No run yet' : last.result === 'COMPLETE' ? 'Complete' : last.result === 'INCOMPLETE' ? 'Incomplete' : 'Up to date';

  return (
    <div className="acr-page">
      <PageHeader
        title={<TitleInfo info="Accrues every live component for every calendar day up to the business date and writes one ledger entry per component per day.">Overview</TitleInfo>}
        actions={
          <AccrualHeaderActions>
            <Button variant="neutral" block={false} disabled={Boolean(prepared)} onClick={rerun}>
              <RotateCcw size={15} />
              Re-run the Last Date
            </Button>
          </AccrualHeaderActions>
        }
      />

      <ExceptionBanners s={s} />

      <div className="acr-tiles">
        <Tile icon={Layers3} tone="blue" label="Active components" value={activeCount(s)} line={`${suspendedCount(s)} suspended (memo)`} />
        <Tile icon={Coins} tone="green" label="Expected today" value={<span className="acr-tile__multi">{Object.entries(expected).map(([ccy, n]) => <span key={ccy}>{money(ccy, n)}</span>)}</span>} line="At today’s inputs, memo included" />
        <Tile icon={last?.result === 'INCOMPLETE' ? XCircle : CalendarCheck2} tone={last?.result === 'INCOMPLETE' ? 'red' : 'purple'} label="Status" value={statusLabel} line={accruedTo ? `Accrued to ${formatDate(accruedTo)}${doneToday ? ' · today is done' : ` · next run ${formatDate(s.businessDate)}`}` : `Next run: ${formatDate(s.businessDate)}`} />
        <Tile icon={TriangleAlert} tone={blockingCount ? 'red' : 'amber'} label="Needs attention" value={attention.length} line={attention.length ? `${blockingCount} blocking · ${attention.length - blockingCount} to review` : 'Nothing open'} onClick={() => setTab('attention')} />
      </div>

      <Panel className="tabs-track acr-tabs">
        <Tabs
          label="Overview"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'last', label: 'Last Run', icon: PlayCircle },
            { value: 'history', label: 'Run History', icon: History, count: s.runs.length },
            { value: 'attention', label: 'Needs Attention', icon: TriangleAlert, count: attention.length },
          ]}
        />
      </Panel>

      {tab === 'last' && (
        <>

      {prepared ? (
        <RunInProgress prepared={prepared} onDone={finishRun} />
      ) : last ? (
        <Panel
          className={`acr-last${justRan === last.runId ? ' is-fresh' : ''}`}
          title={`Last Run — ${last.runId}`}
          actions={
            <div className="acr-pills">
              <span className="acr-for">for {formatDate(last.date)}</span>
              <StatusPill tone={RESULT_TONE[last.result]} label={last.result} />
              <StatusPill tone={last.checksum ? 'green' : 'red'} label={last.checksum ? 'Checksum matches' : 'Checksum break'} />
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => setViewRun(last)}>
                View Details
              </Button>
            </div>
          }
        >
          <dl className="acr-counts">
            <div>
              <dt>Components processed</dt>
              <dd>{last.processed}</dd>
            </div>
            <div>
              <dt>Entries written</dt>
              <dd>{last.written}</dd>
            </div>
            <div>
              <dt>Skipped</dt>
              <dd>{last.skipped}</dd>
            </div>
            <div className={last.failed.length ? 'is-bad' : undefined}>
              <dt>Failed</dt>
              <dd>{last.failed.length}</dd>
            </div>
          </dl>
          {justRan === last.runId && (
            <p className={`acr-result acr-result--${RESULT_TONE[last.result]}`}>
              {last.result === 'COMPLETE' ? <CheckCircle2 size={16} strokeWidth={2} /> : last.result === 'INCOMPLETE' ? <XCircle size={16} strokeWidth={2} /> : <Circle size={16} strokeWidth={2} />}
              {last.result === 'COMPLETE'
                ? `Run complete — ${last.written} entries written for ${formatDate(last.date)} · ${byCcy(last.totals)}`
                : last.result === 'INCOMPLETE'
                  ? `Run incomplete — ${last.failed[0].why}. Publish it in Rate Fixings, then run again.`
                  : `Nothing to write — every component is already accrued to ${formatDate(last.date)}.`}
            </p>
          )}
          {last.lines?.length > 0 && (
            <>
              <div className="acr-subhead">
                <b>Results by component</b>
                <span>{last.lines.filter((l) => l.written).length} accrued · {last.lines.filter((l) => l.failed).length} failed</span>
              </div>
              <ComponentResults lines={last.lines} />
            </>
          )}
          <div className="acr-subhead">
            <b>Aggregated postings</b>
            <span>Totals {byCcy(last.totals)}</span>
          </div>
          {last.postings.length ? <DataTable columns={postingColumns} rows={last.postings.map((p, i) => ({ ...p, id: i }))} pageSize={10} compact /> : <p className="acr-none">No postings: nothing was written.</p>}
        </Panel>
      ) : (
        <Panel title="Last Run">
          <EmptyState icon={Play} title="No run yet" />
        </Panel>
      )}
        </>
      )}

      {tab === 'history' && (
      <Panel title="Run History" count={s.runs.length}>
        <DataTable
          rowKey="runId"
          rows={s.runs}
          pageSize={10}
          onRowClick={setViewRun}
          empty={<EmptyState icon={SearchX} title="No runs yet" />}
          columns={[
            { key: 'runId', header: 'Run', render: (r) => <span className="acr-mono">{r.runId}</span> },
            { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
            { key: 'written', header: 'Written', align: 'right' },
            { key: 'skipped', header: 'Skipped', align: 'right' },
            { key: 'failed', header: 'Failed', align: 'right', sortValue: (r) => r.failed.length, render: (r) => r.failed.length },
            { key: 'totals', header: 'Totals', render: (r) => byCcy(r.totals) },
            { key: 'result', header: 'Result', render: (r) => <StatusPill tone={RESULT_TONE[r.result]} label={r.result} /> },
            {
              key: 'by',
              header: 'By',
              render: (r) => (
                <span className="acr-two">
                  <span>{r.by}</span>
                  <small>{formatDateTime(r.at)}</small>
                </span>
              ),
            },
          ]}
        />
      </Panel>
      )}

      {tab === 'attention' && (
        <Panel title="Needs Attention" count={attention.length}>
          <DataTable
            rows={attention}
            pageSize={10}
            onRowClick={setViewItem}
            empty={<EmptyState icon={CheckCircle2} title="Nothing needs attention" />}
            columns={[
              { key: 'sn', header: 'S/N', render: (a, i) => i + 1 },
              {
                key: 'ref',
                header: 'Reference',
                render: (a) => (
                  <span className="acr-two">
                    <b className="acr-mono">{a.ref}</b>
                    <small>{a.sub}</small>
                  </span>
                ),
              },
              { key: 'what', header: 'What', wrap: true, render: (a) => a.what },
              { key: 'status', header: 'Status', render: (a) => <StatusPill tone={a.tone} label={a.status} /> },
              {
                key: 'actions',
                header: <span className="sr-only">Actions</span>,
                width: 36,
                align: 'right',
                render: (a) => (
                  <span onClick={(e) => e.stopPropagation()}>
                    <Menu
                      label={`Actions for ${a.ref}`}
                      triggerClassName="row-action"
                      trigger={<MoreVertical size={16} />}
                      items={[
                        { label: 'View', icon: Eye, onClick: () => setViewItem(a) },
                        ...(a.rates ? [{ label: 'Open Rate Fixings', icon: LineChart, onClick: () => navigate(`${ACCRUALS_BASE}/fixings`) }] : []),
                        ...(a.c ? [{ label: 'Open Component', icon: Layers3, onClick: () => navigate(componentPath(a.c.id)) }] : []),
                        ...(a.kind === 'approval' ? [{ label: 'Open Request', icon: ShieldCheck, onClick: () => navigate(approvalPath(a.a.id)) }] : []),
                      ]}
                    />
                  </span>
                ),
              },
            ]}
          />
        </Panel>
      )}

      <RunDrawer run={viewRun} onClose={() => setViewRun(null)} />
      <ExceptionDrawer x={viewItem?.kind === 'exception' ? viewItem.x : null} onClose={() => setViewItem(null)} />
      <AttentionDrawer item={viewItem && viewItem.kind !== 'exception' ? viewItem : null} onClose={() => setViewItem(null)} />
    </div>
  );
}

// ---------- Accrual Ledger ----------
const LEDGER_TYPES = ['All', 'ACCRUAL', 'RECOGNITION', 'MEMO', 'REVERSAL', 'PPA'];
const entryNo = (id) => Number(String(id).replace(/\D/g, '')) || 0;

export function AccrualLedgerPage() {
  const s = useAccruals();
  const [q, setQ] = useState('');
  const [type, setType] = useState('All');
  const [open, setOpen] = useState(null);
  const comp = useMemo(() => Object.fromEntries(s.components.map((c) => [c.id, c])), [s.components]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return s.ledger
      .filter((e) => (type === 'All' ? true : type === 'PPA' ? e.ppa : e.type === type))
      .filter((e) => {
        if (!t) return true;
        const c = comp[e.cid];
        return `${e.id} ${e.date} ${formatDate(e.date)} ${c?.instrument} ${c?.name} ${c?.customer} ${e.runId}`.toLowerCase().includes(t);
      })
      .sort((a, b) => (a.date === b.date ? entryNo(b.id) - entryNo(a.id) : a.date < b.date ? 1 : -1));
  }, [s.ledger, q, type, comp]);

  // net P&L in view: ACTIVE non-memo entries plus reversals
  const net = useMemo(() => {
    const out = {};
    for (const e of rows) if (e.type !== 'MEMO' && (e.status === 'ACTIVE' || e.type === 'REVERSAL')) out[e.ccy] = (out[e.ccy] ?? 0) + e.amount;
    return out;
  }, [rows]);

  const amountClass = (e) => (e.type === 'REVERSAL' ? 'is-rev' : e.type === 'MEMO' ? 'is-memo' : e.ppa ? 'is-ppa' : '');

  return (
    <div className="acr-page">
      <PageHeader title={<TitleInfo info="Every entry the engine wrote, newest first. Nothing is ever edited or deleted: a correction adds a reversal and a replacement.">Accrual Ledger</TitleInfo>} />
      <Panel className="acr-ledger">
        <div className="acr-toolbar">
          <SearchField value={q} onChange={setQ} placeholder="Search entry, date, instrument, run…" />
          <div className="acr-chips" role="group" aria-label="Entry type">
            {LEDGER_TYPES.map((t) => (
              <button key={t} type="button" className={t === type ? 'is-on' : undefined} onClick={() => setType(t)}>
                {t === 'All' ? 'All' : t === 'PPA' ? 'PPA' : t.charAt(0) + t.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
        <p className="acr-countline">
          <b>{rows.length.toLocaleString('en-US')}</b> entries · net P&amp;L in view: <b>{byCcy(Object.fromEntries(Object.entries(net).map(([k, v]) => [k, Math.round(v * 100) / 100])))}</b>
        </p>
        <DataTable
          rows={rows}
          pageSize={20}
          onRowClick={setOpen}
          rowClass={(e) => (e.status === 'REVERSED' ? 'acr-row--reversed' : undefined)}
          empty={<EmptyState icon={SearchX} title="No entries match" />}
          columns={[
            { key: 'date', header: 'Date', sortValue: (e) => e.date, render: (e) => formatDate(e.date) },
            { key: 'id', header: 'Entry', sortValue: (e) => entryNo(e.id), render: (e) => <span className="acr-mono">{e.id}</span> },
            {
              key: 'cid',
              header: 'Instrument / component',
              render: (e) => {
                const c = comp[e.cid];
                return (
                  <span className="acr-two">
                    <Link to={componentPath(e.cid)} onClick={(ev) => ev.stopPropagation()} className="acr-link">
                      {c?.instrument ?? e.cid}
                    </Link>
                    <small>{c?.name}</small>
                  </span>
                );
              },
            },
            { key: 'type', header: 'Type', render: (e) => <EntryTypePill type={e.type} ppa={e.ppa} /> },
            { key: 'amount', header: 'Amount', align: 'right', sortValue: (e) => e.amount, render: (e) => <b className={`acr-num ${amountClass(e)}`}>{money(e.ccy, e.amount)}</b> },
            { key: 'runId', header: 'Run', render: (e) => <span className="acr-mono acr-dim">{e.runId}</span> },
            { key: 'status', header: 'Status', render: (e) => <AccStatus status={e.status} /> },
          ]}
        />
      </Panel>
      <ExplainDrawer entry={open} onClose={() => setOpen(null)} />
    </div>
  );
}

// ---------- Period End ----------
const nextMonth = (m) => {
  const [y, mm] = m.split('-').map(Number);
  return mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, '0')}`;
};
const STEP_ICON = { done: CheckCircle2, now: Loader2, todo: Circle, warn: TriangleAlert };

function CloseStep({ no, state, title, line, children }) {
  const Icon = STEP_ICON[state] ?? Circle;
  return (
    <li className={`acr-cl is-${state}`}>
      <span className="acr-cl__mark">{state === 'done' ? <Icon size={18} strokeWidth={2.1} /> : state === 'warn' ? <Icon size={16} strokeWidth={2.1} /> : <b>{no}</b>}</span>
      <div className="acr-cl__body">
        <header>
          <b>{title}</b>
          <span>{line}</span>
        </header>
        {children}
      </div>
    </li>
  );
}

export function AccrualPeriodEndPage() {
  const s = useAccruals();
  const toast = useToast();
  const current = monthOf(s.businessDate);
  // months shown: the earliest locked or component month through the month after the business month
  const months = useMemo(() => {
    const first = [...Object.keys(s.periods), ...s.components.map((c) => monthOf(c.start))].sort()[0];
    const out = [];
    for (let m = first; m <= nextMonth(current); m = nextMonth(m)) out.push(m);
    return out;
  }, [s.periods, s.components, current]);
  const [month, setMonth] = useState(current);
  const pe = useMemo(() => periodEnd(s, month), [s, month]);
  const [closing, setClosing] = useState(String(s.fx.USD.closing));

  const isLocked = s.periods[month] === 'LOCKED';
  const future = month > current;
  const start = `${month}-01`;
  const monthDays = days(start, addDays(pe.end, 1));
  const accruedDays = future ? 0 : Math.max(0, Math.min(monthDays, days(start, addDays(pe.target, 1))));
  const blocking = openExceptions(s).filter((x) => x.cls === 'BLOCKING');
  const lockInfo = s.locks?.[month];
  const stateOf = (m) => (s.periods[m] === 'LOCKED' ? 'locked' : m === current ? 'open' : m > current ? 'future' : 'ready');
  const ST_LABEL = { locked: 'Locked', open: 'Open', future: 'Not started', ready: 'Ready to lock' };

  // the four checks
  const accrue = isLocked || (pe.ended && !pe.behind.length) ? 'done' : future ? 'todo' : pe.behind.length ? 'warn' : 'now';
  const fx = isLocked || pe.ended ? 'done' : future ? 'todo' : 'now';
  const recon = future ? 'todo' : pe.recon.length || isLocked ? 'done' : 'now';
  const canLock = !isLocked && pe.ended && !pe.behind.length && !blocking.length;
  const lock = isLocked ? 'done' : canLock ? 'now' : 'todo';
  const doneCount = [accrue, fx, recon, lock].filter((x) => x === 'done').length;

  const lockIt = () => {
    const r = actions.lockPeriod(month);
    if (r?.error) return toast(r.error, { tone: 'warning' });
    toast(`${monthName(month)} locked. Later corrections into it post as prior-period adjustments.`);
  };
  const applyClosing = () => {
    const v = Number(closing);
    if (!(v > 0)) return setClosing(String(s.fx.USD.closing));
    if (v !== s.fx.USD.closing) actions.setFxClosing(v);
  };
  const lockWhy = isLocked ? null : future ? `${monthName(month)} has not started.` : !pe.ended ? `Available from ${formatDate(addDays(pe.end, 1))}, once the month has ended.` : pe.behind.length ? `${pe.behind.length} component${pe.behind.length === 1 ? ' is' : 's are'} behind: run the daily accrual first.` : blocking.length ? `${blocking.length} blocking exception${blocking.length === 1 ? ' is' : 's are'} open.` : null;

  return (
    <div className="acr-page">
      <PageHeader title={<TitleInfo info="Close a month: every component accrued to month-end, foreign-currency accruals revalued, the ledger reconciled to the GL, then the month is locked.">Period End</TitleInfo>} />

      <div className="acr-mstrip" role="tablist" aria-label="Month">
        {months.map((m) => {
          const st = stateOf(m);
          return (
            <button key={m} type="button" role="tab" aria-selected={m === month} className={`acr-mchip is-${st}${m === month ? ' is-on' : ''}`} onClick={() => setMonth(m)}>
              <span className="acr-mchip__dot">{st === 'locked' ? <Lock size={12} strokeWidth={2.2} /> : null}</span>
              <span>
                <b>{monthName(m)}</b>
                <small>{ST_LABEL[st]}</small>
              </span>
            </button>
          );
        })}
      </div>

      <section className={`acr-pe-hero is-${stateOf(month)}`}>
        <div className="acr-pe-hero__main">
          <small>Closing</small>
          <b>{monthName(month)}</b>
          <span>
            {isLocked
              ? `Locked${lockInfo ? ` by ${lockInfo.by} on ${formatDate(lockInfo.at.slice(0, 10))}` : ''}. Its ledger is read-only; later corrections post as prior-period adjustments.`
              : future
                ? `Starts on ${formatDate(start)}.`
                : pe.ended
                  ? `Month ended on ${formatDate(pe.end)}. Finish the checks below, then lock it.`
                  : `Month-end is ${formatDate(pe.end)} — ${days(s.businessDate, pe.end) + 1} day${days(s.businessDate, pe.end) === 0 ? '' : 's'} to go.`}
          </span>
        </div>
        <div className="acr-pe-hero__score">
          <b>
            {doneCount}
            <small>/4</small>
          </b>
          <span>checks done</span>
          <span className="acr-pe-hero__dots">
            {[accrue, fx, recon, lock].map((x, i) => (
              <i key={i} className={`is-${x}`} />
            ))}
          </span>
        </div>
      </section>

      <ol className="acr-checklist">
        <CloseStep
          no={1}
          state={accrue}
          title="Accrue every component to month-end"
          line={future ? 'Not started' : isLocked || pe.ended ? (pe.behind.length ? `${pe.behind.length} behind` : `All accrued to ${formatDate(pe.end)}`) : `Accrued to ${formatDate(pe.target)}`}
        >
          {!future && (
            <div className="acr-meter">
              <span style={{ width: `${(accruedDays / monthDays) * 100}%` }} />
              <small>
                {accruedDays} of {monthDays} days
              </small>
            </div>
          )}
          {pe.behind.length > 0 && !isLocked && (
            <ul className="acr-list">
              {pe.behind.map((c) => (
                <li key={c.id}>
                  <Link to={componentPath(c.id)}>{c.instrument}</Link>
                  <span>
                    {c.name} · accrued to {c.lastAccrued ? formatDate(c.lastAccrued) : '—'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CloseStep>

        <CloseStep no={2} state={fx} title="Revalue foreign-currency accruals" line={future ? 'At month-end' : pe.ended || isLocked ? `Unrealised ${pe.fxGain >= 0 ? 'gain' : 'loss'} ${money('NGN', Math.abs(pe.fxGain))}` : 'Preview at today’s closing rate'}>
          {!future && (
            <div className="acr-fx">
              <span className="acr-fx__box">
                <small>USD accrued</small>
                <b>{money('USD', pe.usdAccrued)}</b>
              </span>
              <i>×</i>
              <span className="acr-fx__box">
                <small>Closing − booked</small>
                <b>
                  <input className="acr-rate" inputMode="decimal" value={closing} onChange={(e) => setClosing(e.target.value)} onBlur={applyClosing} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} aria-label="Closing rate (NGN/USD)" /> − {fmt(s.fx.USD.booked)}
                </b>
              </span>
              <i>=</i>
              <span className={`acr-fx__box ${pe.fxGain >= 0 ? 'is-gain' : 'is-loss'}`}>
                <small>{pe.fxGain >= 0 ? 'Gain' : 'Loss'}</small>
                <b>{money('NGN', Math.abs(pe.fxGain))}</b>
              </span>
              <small className="acr-fx__post">
                {FX_PAIR.debit} → {FX_PAIR.credit} · reversed on the 1st of the next month
              </small>
            </div>
          )}
        </CloseStep>

        <CloseStep no={3} state={recon} title="Reconcile the ledger to the GL" line={future ? 'At month-end' : pe.recon.length ? `${pe.recon.length} accounts · no breaks` : 'No entries yet'}>
          {pe.recon.length > 0 && (
            <table className="acr-recon">
              <thead>
                <tr>
                  <th>Account</th>
                  <th className="num">Ledger</th>
                  <th className="num">GL movement</th>
                  <th className="num">Difference</th>
                </tr>
              </thead>
              <tbody>
                {pe.recon.map((r) => (
                  <tr key={`${r.account}${r.ccy}`}>
                    <td>{r.account}</td>
                    <td className="num">{money(r.ccy, r.amount)}</td>
                    <td className="num">{money(r.ccy, r.amount)}</td>
                    <td className="num acr-good">{money(r.ccy, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CloseStep>

        <CloseStep no={4} state={lock} title="Lock the month" line={isLocked ? 'Locked' : canLock ? 'Ready' : 'Not yet'}>
          <div className="acr-lockrow">
            <span className={`acr-lockrow__msg${isLocked ? ' is-locked' : ''}`}>
              {isLocked ? <ShieldCheck size={16} strokeWidth={2} /> : <Lock size={15} strokeWidth={2} />}
              {isLocked ? `Locked${lockInfo ? ` by ${lockInfo.by} · ${formatDateTime(lockInfo.at)}` : ''}` : lockWhy ?? 'Every check is done. Locking makes the month read-only.'}
            </span>
            {!isLocked && (
              <Button block={false} disabled={!canLock} onClick={lockIt}>
                <Lock size={15} />
                Lock {monthName(month)}
              </Button>
            )}
          </div>
        </CloseStep>
      </ol>
    </div>
  );
}

// ---------- Exceptions ----------
const HOW_TO = {
  RATE_FIXING_MISSED: ['Publish the missing fixing in Rate Fixings.', 'Run the EOD accrual again.', 'The missed days are accrued one by one and the exception resolves itself.'],
};

function ExceptionDrawer({ x, onClose }) {
  const s = useAccruals();
  const navigate = useNavigate();
  const c = x ? s.components.find((k) => k.id === x.cid) : null;
  const meta = x ? EXCEPTION_TYPES[x.type] : null;
  const reset = x?.message.match(/reset (\d{4}-\d{2}-\d{2})/)?.[1];
  const fixing = c && reset && c.rate?.benchmark ? s.fixings.find((f) => f.benchmark === c.rate.benchmark && f.resetDate === reset) : null;
  const open = x?.status === 'OPEN';
  return (
    <Drawer
      open={Boolean(x)}
      onClose={onClose}
      className="acr-xdrawer"
      title={x ? x.id : ''}
      subtitle={x ? `${x.type} · raised ${formatDateTime(x.raisedAt)}` : ''}
      footer={
        x && open && x.type === 'RATE_FIXING_MISSED' ? (
          <Button block={false} onClick={() => navigate(`${ACCRUALS_BASE}/fixings`)}>
            Open Rate Fixings
          </Button>
        ) : null
      }
    >
      {x && (
        <div className="acr-xd">
          <section className={`acr-xd__hero is-${open ? 'open' : 'resolved'}`}>
            <span className="acr-xd__ico">{open ? <AlertOctagon size={22} strokeWidth={1.9} /> : <CheckCircle2 size={22} strokeWidth={1.9} />}</span>
            <div>
              <b>{x.message}</b>
              <span>{meta?.what}</span>
            </div>
            <span className="acr-pills">
              <StatusPill tone={x.cls === 'BLOCKING' ? 'red' : 'amber'} label={x.cls} />
              <AccStatus status={x.status} />
            </span>
          </section>

          <section className="acr-rd__card">
            <h3>What it means</h3>
            <p className="acr-xd__text">
              {x.cls === 'BLOCKING'
                ? `A blocking exception stops the component from accruing: the day ${formatDate(x.date)} and every day after it wait until the cause is fixed. The other components accrue as normal.`
                : 'A warning: accrual goes on, but the case needs a look.'}
            </p>
          </section>

          {c && (
            <section className="acr-rd__card">
              <h3>Component</h3>
              <Link to={componentPath(c.id)} className="acr-xd__comp">
                <span className="acr-two">
                  <b>{c.instrument}</b>
                  <small>
                    {c.name} · {c.customer}
                  </small>
                </span>
                <span className="acr-two acr-right">
                  <span>{c.rate?.benchmark ? `${c.rate.benchmark} + ${c.rate.spreadSteps?.at(-1)?.value ?? c.rate.spread}%` : c.ccy}</span>
                  <small>{c.dayCount}</small>
                </span>
              </Link>
            </section>
          )}

          <section className="acr-rd__card">
            <h3>Timeline</h3>
            <ol className="acr-tl">
              <li className="is-red">
                <b>Raised in {x.runId}</b>
                <span>
                  {formatDateTime(x.raisedAt)}
                  {x.raisedBy ? ` · ${x.raisedBy}` : ''}
                </span>
              </li>
              {fixing && (
                <li className="is-blue">
                  <b>
                    {fixing.benchmark} {formatDate(fixing.resetDate)} published at {fixing.value}%
                  </b>
                  <span>
                    {formatDateTime(fixing.publishedAt)} · {fixing.publishedBy}
                  </span>
                </li>
              )}
              {x.status === 'RESOLVED' ? (
                <li className="is-green">
                  <b>Resolved{x.resolvedRun ? ` in ${x.resolvedRun}` : ''}</b>
                  <span>
                    {x.resolvedAt ? formatDateTime(x.resolvedAt) : ''} · {x.resolution}
                  </span>
                </li>
              ) : (
                <li className="is-todo">
                  <b>Waiting to be resolved</b>
                  <span>The component accrues nothing from that day until it is resolved.</span>
                </li>
              )}
            </ol>
          </section>

          {HOW_TO[x.type] && (
            <section className="acr-rd__card">
              <h3>How it is resolved</h3>
              <ol className="acr-xd__steps">
                {HOW_TO[x.type].map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </Drawer>
  );
}

export function AccrualExceptionsPage() {
  const s = useAccruals();
  const [open, setOpen] = useState(null);
  const rows = useMemo(() => [...s.exceptions].sort((a, b) => (a.status === b.status ? (a.raisedAt < b.raisedAt ? 1 : -1) : a.status === 'OPEN' ? -1 : 1)), [s.exceptions]);
  const catalogue = Object.entries(EXCEPTION_TYPES)
    .map(([k, v]) => `${k} (${v.cls}): ${v.what}`)
    .join('\n');
  return (
    <div className="acr-page">
      <PageHeader title={<TitleInfo info="Anything that stops a component accruing. A blocking exception keeps the component from accruing until it is resolved.">Exceptions</TitleInfo>} />
      <ExceptionBanners s={s} />
      <Panel title={<TitleInfo info={catalogue}>Accrual Exceptions</TitleInfo>} count={rows.length}>
        <DataTable
          rows={rows}
          pageSize={10}
          onRowClick={setOpen}
          empty={<EmptyState icon={CheckCircle2} title="No exceptions" description="Every run so far completed cleanly." />}
          columns={[
            {
              key: 'type',
              header: 'Exception',
              render: (x) => (
                <span className="acr-two">
                  <b>{x.type}</b>
                  <small className="acr-mono">{x.id}</small>
                </span>
              ),
            },
            { key: 'cls', header: 'Class', render: (x) => <StatusPill tone={x.cls === 'BLOCKING' ? 'red' : 'amber'} label={x.cls} /> },
            {
              key: 'cid',
              header: 'Component',
              render: (x) => {
                const c = s.components.find((k) => k.id === x.cid);
                return (
                  <span className="acr-two">
                    <Link to={componentPath(x.cid)} onClick={(ev) => ev.stopPropagation()} className="acr-link">
                      {c?.instrument ?? x.cid}
                    </Link>
                    <small>{c?.name}</small>
                  </span>
                );
              },
            },
            { key: 'date', header: 'From', render: (x) => formatDate(x.date) },
            {
              key: 'message',
              header: 'Detail',
              wrap: true,
              render: (x) => (
                <span className="acr-two">
                  <span>{x.message}</span>
                  {x.resolution && <small className="acr-good">{x.resolution}</small>}
                </span>
              ),
            },
            { key: 'status', header: 'Status', render: (x) => <AccStatus status={x.status} /> },
          ]}
        />
      </Panel>
      <ExceptionDrawer x={open} onClose={() => setOpen(null)} />
    </div>
  );
}

