import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Copy,
  FileCheck2,
  Gauge,
  History,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Timer,
  Wallet,
  XCircle,
} from 'lucide-react';
import Panel from './Panel.jsx';
import Button from './Button.jsx';
import IconButton from './IconButton.jsx';
import Modal from './Modal.jsx';
import Drawer from './Drawer.jsx';
import Tabs from './Tabs.jsx';
import { Link } from 'react-router-dom';
import Callout from './Callout.jsx';
import TextAreaField from './TextAreaField.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import { useToast } from './Toast.jsx';
import { DealsTable, ExceptionDrawer, LogList, RerunModal, StageStatus, Tone, shortBook } from './EodOpsShared.jsx';
import {
  BOOKS,
  BUSINESS_DATE,
  CHECKS_SECONDS,
  FIX_LABEL,
  RUN_TYPES,
  RUN_TYPE_LABEL,
  ROLES,
  TOTAL_DEALS,
  canRecover,
  checkOutcome,
  checksStale,
  dur,
  fmtDate,
  forecast,
  hhmm,
  hhmmss,
  isIT,
  isOpen,
  pendingCount,
  pendingDeals,
  plannedTotal,
  previewStages,
  refreshOps,
  reloadFxRates,
  runChecks,
  scheduleFor,
  setRunType,
  startRun,
  useOps,
} from '../data/eodOps.js';
import { getEod } from '../data/eodSetup.js';
import { eodBlockedByAudit } from '../data/audit/store.js';
import { auditPath, plural as countOf } from '../data/audit/config.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const CHECK_TONE = { QUEUED: 'slate', VALIDATING: 'blue', PASSED: 'green', WARNING: 'amber', BLOCKED: 'red' };

export default function EodOpsLive({ onExceptions, onHistory, onDiagnostics }) {
  const ops = useOps();
  const toast = useToast();
  const { run, checks, runType, role, starting } = ops;
  const phase = run?.phase ?? 'PRE_RUN';
  const stages = useMemo(() => run?.stages ?? previewStages(runType), [run, runType]);
  const sched = run ? { start: run.startSec, deadline: run.deadlineSec, cycle: run.cycle } : scheduleFor(runType);
  const planned = plannedTotal(stages);
  const fc = run ? forecast(run) : { projected: sched.start + planned, headroom: sched.deadline - (sched.start + planned) };
  const outcome = checkOutcome(checks.results);
  const openExc = ops.exceptions.find((e) => run && e.runId === run.id && isOpen(e));
  const recoveredExc = ops.exceptions.find((e) => run && e.runId === run.id && !isOpen(e));
  const [showChecklist, setShowChecklist] = useState(true);
  const [dialog, setDialog] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [excId, setExcId] = useState(null);
  const [rerunId, setRerunId] = useState(null);
  const checklistRef = useRef(null);
  const total = checks.results.length;
  const readOnly = role === 'audit';
  const audit = eodBlockedByAudit(); // looked at each time the page draws, so the dialog is right when it opens

  /* ----- header text ----- */
  let status;
  let tone;
  if (phase === 'PRE_RUN') {
    if (starting === 'signout') [status, tone] = ['Signing out users…', 'blue'];
    else if (checks.state === 'checking') [status, tone] = ['Checking', 'blue'];
    else if (checks.state !== 'done') [status, tone] = ['Ready · not checked', 'slate'];
    else if (outcome.blocking) [status, tone] = [`Can't start · ${plural(outcome.blocking, 'issue')}`, 'red'];
    else if (outcome.warnings) [status, tone] = ['Ready with warnings', 'amber'];
    else [status, tone] = ['Ready', 'green'];
  } else [status, tone] = [{ RUNNING: 'Running', ATTENTION: 'Attention', RECOVERING: 'Recovering', COMPLETED: 'Completed' }[phase], { RUNNING: 'blue', ATTENTION: 'amber', RECOVERING: 'blue', COMPLETED: 'green' }[phase]];

  const summary =
    phase === 'PRE_RUN'
      ? checks.state === 'checking'
        ? `Checking pre-run readiness (${checks.index} of ${total})…`
        : checks.state !== 'done'
          ? 'Not checked yet'
          : outcome.blocking
            ? `Can't start · ${plural(outcome.blocking, 'blocking issue')}`
            : outcome.warnings
              ? `${total - outcome.warnings} of ${total} passed · ${plural(outcome.warnings, 'warning')}`
              : `${total} of ${total} checks passed`
      : `${plural(total, 'check')}${run.ack ? ` · ${plural(run.ack.warnings.length, 'warning')} acknowledged` : ''} · ${openExc ? '1 runtime exception' : phase === 'COMPLETED' ? 'No exceptions' : 'Run in progress'}`;

  /* ----- actions ----- */
  const openChecklist = () => {
    setShowChecklist(true);
    setTimeout(() => checklistRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };
  const onStart = async () => {
    let o = outcome;
    if (checksStale()) o = await runChecks();
    if (o.blocking) {
      openChecklist();
      return;
    }
    setDialog(o.warnings ? 'override' : 'confirm');
  };
  const begin = async (ack) => {
    setDialog(null);
    const r = await startRun(ack);
    if (!r.ok && r.outcome?.blocking) openChecklist();
    else if (!r.ok && r.needsOverride) setDialog('override');
    else if (!r.ok && r.auditBlocked) setDialog('confirm');
    else setShowChecklist(false);
  };
  const fix = async (kind) => {
    if (kind === 'pending') setDialog('pending');
    if (kind === 'fx') {
      await reloadFxRates();
      toast('FX fixing rates reloaded and checks re-run.');
    }
  };

  const doneCount = stages.filter((s) => s.status === 'done' || s.status === 'skipped').length;
  const counts = { running: stages.filter((s) => s.status === 'running').length, waiting: stages.filter((s) => s.status === 'waiting').length, attention: stages.filter((s) => s.status === 'attention' || s.status === 'failed').length };
  const progress = run ? Math.round((stages.reduce((n, s) => n + (s.status === 'skipped' ? 0 : s.progress * s.expected), 0) / Math.max(1, stages.reduce((n, s) => n + (s.status === 'skipped' ? 0 : s.expected), 0))) * 100) : 0;
  const dealsProcessed = !run ? 0 : Math.round((progress / 100) * TOTAL_DEALS) - (openExc ? openExc.deals.length : 0);
  const job = jobId ? stages.find((s) => s.id === jobId) : null;

  return (
    <div className="ops-live">
      {/* run header */}
      <section className="ops-head">
        <div className="ops-head__main">
          <div className="ops-head__title">
            <h2>
              {RUN_TYPE_LABEL[run?.type ?? runType]} · {fmtDate(BUSINESS_DATE)}
            </h2>
            <Tone tone={tone}>{status}</Tone>
          </div>
          <p className="ops-head__summary">
            {summary}
            {phase === 'PRE_RUN' && ` · Scheduled start ${hhmm(sched.start)}`}
            {' · '}
            <button type="button" className="eod-link" onClick={() => (showChecklist ? setShowChecklist(false) : openChecklist())}>
              {showChecklist ? 'Hide checklist' : 'View checklist'}
            </button>
          </p>
        </div>
        <div className="ops-head__side">
          <SegmentedControl label="Run type" options={RUN_TYPES} value={run?.type ?? runType} onChange={setRunType} disabled={phase !== 'PRE_RUN' || Boolean(starting)} />
          <span className="ops-updated">
            <IconButton label="Refresh" className="icon-btn--sm" onClick={refreshOps}>
              <RefreshCw size={15} />
            </IconButton>
            Updated {new Date(ops.updatedAt).toLocaleTimeString('en-GB')}
          </span>
          {phase === 'PRE_RUN' && (
            <div className="ops-head__actions">
              <Button variant="outline" block={false} className="btn--sm" disabled={checks.state === 'checking' || Boolean(starting)} onClick={runChecks}>
                <ShieldCheck size={14} />
                {checks.state === 'checking' ? `Checking ${checks.index}/${total}` : 'Run checks now'}
              </Button>
              {outcome.blocking && checks.state === 'done' && !starting ? (
                <Button variant="danger" block={false} className="btn--sm" onClick={openChecklist}>
                  <AlertTriangle size={14} />
                  Fix blocking checks
                </Button>
              ) : (
                <Button block={false} className="btn--sm" disabled={readOnly || checks.state === 'checking' || Boolean(starting)} title={readOnly ? 'Internal Audit is read-only.' : undefined} onClick={onStart}>
                  {starting ? <Loader2 size={14} className="ops-spin" /> : <Play size={14} />}
                  {starting === 'signout' ? 'Signing out users…' : starting ? `Checking ${checks.index}/${total}` : `Start ${run?.type ?? runType} run`}
                </Button>
              )}
            </div>
          )}
          {phase === 'COMPLETED' && (
            <div className="ops-head__actions">
              <Button variant="outline" block={false} className="btn--sm" onClick={() => setDialog('report')}>
                <FileCheck2 size={14} />
                Completion Report
              </Button>
              <Button variant="neutral" block={false} className="btn--sm" onClick={onHistory}>
                <History size={14} />
                Audit Trail
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* summary cards */}
      <div className="ops-cards">
        <article className="ops-card">
          <span className="ops-card__icon is-purple">
            <CalendarClock size={16} />
          </span>
          <div>
            <small>Schedule</small>
            <b className="num">
              {hhmm(sched.start)} → {hhmm(sched.deadline)}
            </b>
            <p>Business date {fmtDate(BUSINESS_DATE)}</p>
            <p className="is-ok">
              <CheckCircle2 size={12} /> Previous day completed
            </p>
          </div>
        </article>
        <article className={`ops-card${fc.headroom < 0 ? ' is-risk' : ''}`}>
          <span className={`ops-card__icon ${fc.headroom < 0 ? 'is-red' : 'is-green'}`}>
            <Timer size={16} />
          </span>
          <div>
            <small>Forecast</small>
            <b className="num">{phase === 'COMPLETED' ? `Finished ${hhmm(run.endSec)}` : `Projected finish ${hhmm(fc.projected)}`}</b>
            <p className={fc.headroom < 0 ? 'is-bad' : 'is-ok'}>{fc.headroom < 0 ? `SLA at risk (−${dur(fc.headroom)})` : `${dur(fc.headroom)} headroom`}</p>
            <p>Target SLA {hhmm(sched.deadline)} WAT</p>
          </div>
        </article>
        <article className="ops-card">
          <span className="ops-card__icon is-blue">
            <Layers size={16} />
          </span>
          <div>
            <small>Progress</small>
            <b className="num">
              {doneCount} of {stages.length} stages done
            </b>
            <p>
              {counts.running} running · {counts.waiting} waiting · {counts.attention} need attention
            </p>
            <div className="ops-bar" aria-label={`${progress}% complete`}>
              <span style={{ width: `${progress}%` }} />
            </div>
            <p>Planned duration {dur(planned)}</p>
          </div>
        </article>
        <article className="ops-card">
          <span className="ops-card__icon is-amber">
            <Wallet size={16} />
          </span>
          <div>
            <small>Deal scope</small>
            <b className="num">
              {Math.max(0, dealsProcessed).toLocaleString()} / {TOTAL_DEALS.toLocaleString()} deals
            </b>
            <p>
              {BOOKS.length} trading books · {plural(ops.exceptions.filter((e) => run && e.runId === run.id && isOpen(e)).length, 'exception')}
            </p>
            <p className={openExc ? 'is-warn' : undefined}>{openExc ? `${shortBook(openExc.book)} isolated` : 'No books isolated'}</p>
          </div>
        </article>
      </div>

      {/* pre-run checklist */}
      <div ref={checklistRef}>
        {phase !== 'PRE_RUN' && !showChecklist ? (
          <button type="button" className="ops-checks-line" onClick={() => setShowChecklist(true)}>
            {run.ack ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
            {run.ack ? `${plural(total, 'check')} · ${plural(run.ack.warnings.length, 'warning')} acknowledged by ${run.ack.by}` : `Pre-run checks: ${total} of ${total} passed at ${run.checksAt}`}
            <span className="eod-link">View</span>
          </button>
        ) : (
          showChecklist && (
            <Panel
              title="Pre-run checklist"
              description={phase === 'PRE_RUN' ? `Enabled ${RUN_TYPE_LABEL[runType]} checks from Processing Cycle Setup · Pre-run checks.` : undefined}
              actions={
                <>
                  {checks.lastCheckedAt && (
                    <span className="ops-muted-line">
                      Last checked {new Date(checks.lastCheckedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      {checksStale(ops) && checks.state === 'done' ? ' · older than 15 min' : ''}
                    </span>
                  )}
                  {phase === 'PRE_RUN' && (
                    <Button variant="neutral" block={false} className="btn--sm" disabled={checks.state === 'checking' || Boolean(starting)} onClick={runChecks}>
                      <RefreshCw size={14} />
                      Recheck
                    </Button>
                  )}
                  <Button variant="neutral" block={false} className="btn--sm" onClick={() => setShowChecklist(false)}>
                    Hide
                  </Button>
                </>
              }
            >
              {run?.ack && (
                <Callout tone="warning" title={`${plural(run.ack.warnings.length, 'warning')} acknowledged by ${run.ack.by} at ${run.ack.at}`}>
                  Reason: {run.ack.reason}
                </Callout>
              )}
              {checks.results.length === 0 ? (
                <p className="ops-empty-line">Not checked yet · Run checks now to see whether {RUN_TYPE_LABEL[runType]} can start.</p>
              ) : (
                <ul className="ops-checks">
                  {checks.results.map((c) => (
                    <li key={c.id} className={`is-${c.status.toLowerCase()}`}>
                      <span className="ops-checks__name">
                        <b>{c.name}</b>
                        <small>{c.severity === 'Blocking' ? 'Stops the run' : 'Warning'}</small>
                      </span>
                      <span className="ops-checks__text">{c.status === 'QUEUED' || c.status === 'VALIDATING' ? '—' : c.text}</span>
                      {c.fix && (c.status === 'WARNING' || c.status === 'BLOCKED') && phase === 'PRE_RUN' ? (
                        <button type="button" className="eod-link ops-checks__fix" onClick={() => fix(c.fix)}>
                          {FIX_LABEL[c.fix]}
                        </button>
                      ) : (
                        <span />
                      )}
                      <Tone tone={CHECK_TONE[c.status]}>{c.status === 'VALIDATING' ? 'VALIDATING…' : c.status}</Tone>
                    </li>
                  ))}
                </ul>
              )}
              {checks.state === 'done' && !outcome.blocking && !outcome.warnings && phase === 'PRE_RUN' && (
                <p className="ops-ready-line">
                  <CheckCircle2 size={15} />
                  {total} of {total} checks passed · Ready to go
                </p>
              )}
            </Panel>
          )
        )}
      </div>

      {/* attention / recovering */}
      {phase === 'ATTENTION' && openExc && (
        <AttentionPanel exc={openExc} canAct={canRecover(role)} needsApproval={ops.demo.needsApproval} onDetails={() => setExcId(openExc.id)} onRerun={() => setRerunId(openExc.id)} />
      )}
      {phase === 'RECOVERING' && openExc && (
        <Callout tone="info" icon={Loader2} title="Recovery in progress · scoped re-execution">
          <ul className="ops-recover">
            <li>
              Scope: {shortBook(openExc.book)} FX Accruals ({openExc.deals.length} deals isolated & reprocessed)
            </li>
            <li>Unaffected books protected</li>
            {openExc.downstreamRange && <li>Resuming Stage {openExc.downstreamRange.replace('–', ' → ')}</li>}
          </ul>
        </Callout>
      )}
      {recoveredExc && phase !== 'ATTENTION' && phase !== 'RECOVERING' && (
        <Callout tone="success" title={recoveredExc.rerunOutcome}>
          Downstream Stage {recoveredExc.downstreamRange?.split('–')[0]} resumed automatically.{' '}
          <button type="button" className="eod-link" onClick={() => setExcId(recoveredExc.id)}>
            View details
          </button>
        </Callout>
      )}

      {/* timeline */}
      <Panel title={`Run timeline ${hhmm(sched.start)} → ${hhmm(sched.deadline)}`}>
        <Timeline run={run} stages={stages} sched={sched} planned={planned} fc={fc} onPick={setJobId} />
      </Panel>

      {/* stages */}
      <Panel title="Pipeline stages" count={stages.length} description={`Published ${RUN_TYPE_LABEL[run?.type ?? runType]} pipeline from Processing Cycle Setup.`}>
        <StagesList stages={stages} run={run} onOpen={setJobId} onException={() => openExc && setExcId(openExc.id)} />
      </Panel>

      <footer className="ops-foot">
        <span className="ops-health">
          <span className="ops-health__dot" />
          System · 8/16 threads · 4 ms latency · Healthy
        </span>
        {isIT(role) && (
          <button type="button" className="eod-link" onClick={onDiagnostics}>
            System diagnostics <ArrowRight size={13} />
          </button>
        )}
      </footer>

      {/* dialogs */}
      <Modal
        open={dialog === 'confirm'}
        onClose={() => setDialog(null)}
        title={`Start ${runType}?`}
        description={`Pre-run checks run first, then the ${stages.length} stages (about ${Math.round(planned / 60)} min).`}
        icon={Play}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button block={false} disabled={audit.blocked} onClick={() => begin()}>
              Continue
            </Button>
          </>
        }
      >
        {audit.blocked && <AuditBlock count={audit.count} />}
      </Modal>
      {dialog === 'override' && <OverrideModal warnings={checks.results.filter((c) => c.status === 'WARNING')} onClose={() => setDialog(null)} onStart={begin} />}
      {dialog === 'pending' && <PendingModal onClose={() => setDialog(null)} />}
      {dialog === 'report' && run && <CompletionReport run={run} recovered={recoveredExc} onClose={() => setDialog(null)} onException={(id) => setExcId(id)} />}
      <JobDrawer job={job} run={run} stages={stages} exc={openExc ?? recoveredExc} onClose={() => setJobId(null)} onException={(id) => setExcId(id)} onRerun={(id) => setRerunId(id)} onCockpit={onExceptions} />
      <ExceptionDrawer excId={excId} onClose={() => setExcId(null)} onRerun={(id) => setRerunId(id)} />
      {rerunId && <RerunModal excId={rerunId} onClose={() => setRerunId(null)} />}
    </div>
  );
}

/* ---------- attention panel ---------- */

function AttentionPanel({ exc, canAct, needsApproval, onDetails, onRerun }) {
  const [showDeals, setShowDeals] = useState(false);
  const pending = exc.approval?.status === 'Pending';
  const ready = exc.status === 'Ready for Rerun';
  const others = BOOKS.filter((b) => b.name !== exc.book).map((b) => b.id);
  return (
    <section className="ops-attention">
      <div className="ops-attention__head">
        <span className="ops-attention__icon">
          <AlertTriangle size={18} />
        </span>
        <div>
          <h3>
            Stage {exc.stage} failed for {exc.deals.length} deals in {shortBook(exc.book)}
          </h3>
          <p>
            {exc.description} Other books finished normally.{exc.downstreamRange ? ` Stages ${exc.downstreamRange} are waiting.` : ''}
          </p>
          <p className={`ops-attention__ready${ready ? ' is-ok' : ''}`}>
            {ready ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
            {ready ? 'A corrected rate is loaded.' : pending ? 'Rerun approval requested from a second person.' : 'The corrected rate isn’t loaded yet · Investigate and record the correction first.'}
          </p>
        </div>
        <div className="ops-attention__actions">
          {canAct && !pending && (
            <Button block={false} className="btn--sm" disabled={!ready} title={!ready ? 'Record and validate the correction first.' : undefined} onClick={onRerun}>
              {needsApproval ? <Send size={14} /> : <RotateCcw size={14} />}
              {needsApproval ? 'Request approval' : `Rerun ${exc.deals.length} deals`}
            </Button>
          )}
          <Button variant="outline" block={false} className="btn--sm" onClick={onDetails}>
            View details
          </Button>
          <Button variant="neutral" block={false} className="btn--sm" onClick={() => setShowDeals((v) => !v)}>
            {showDeals ? 'Hide deals' : 'Show deals'}
          </Button>
        </div>
      </div>
      {showDeals && (
        <div className="ops-attention__deals">
          <DealsTable deals={exc.deals} />
          <p className="ops-iso">
            <CheckCircle2 size={14} />
            Books {others.slice(0, -1).join(', ')} and {others.at(-1)} finished normally ✓
          </p>
        </div>
      )}
    </section>
  );
}

/* ---------- run timeline ---------- */

function Timeline({ run, stages, sched, planned, fc, onPick }) {
  const span = Math.max(sched.cycle * 60 * 1.15, (run ? fc.projected - sched.start : planned) + 120);
  const x = (sec) => `${Math.max(0, Math.min(100, (sec / span) * 100))}%`;
  const w = (a, b) => `${Math.max(0.6, ((b - a) / span) * 100)}%`;
  const ends = run ? fc.ends : null;
  const plannedEnds = useMemo(() => {
    const end = {};
    const byId = Object.fromEntries(stages.map((s) => [s.id, s]));
    const f = (s) => end[s.id] ?? (end[s.id] = Math.max(CHECKS_SECONDS, ...s.deps.map((d) => (byId[d] ? f(byId[d]) : 0))) + (s.status === 'skipped' ? 0 : s.expected));
    stages.forEach(f);
    return end;
  }, [stages]);
  const deadline = sched.deadline - sched.start;
  const now = run ? (run.phase === 'COMPLETED' ? run.endSec - run.startSec : run.sim) : null;
  const finish = run ? (run.phase === 'COMPLETED' ? run.endSec - run.startSec : fc.projected - sched.start) : planned;
  const overrun = finish > deadline;
  const ticks = [];
  for (let t = 0; t <= span; t += 300) ticks.push(t);

  const seg = (s) => {
    const end = ends ? ends[s.id] : plannedEnds[s.id];
    const start = s.startAt ?? end - s.expected;
    const blocked = run && s.status === 'waiting' && stages.some((o) => o.status === 'attention' && s.deps.length && dependsOn(stages, s, o.id));
    const cls = !run ? 'forecast' : s.status === 'done' ? 'done' : s.status === 'running' ? 'running' : s.status === 'attention' ? 'attention' : s.status === 'skipped' ? 'skipped' : blocked ? 'blocked' : 'forecast';
    return { start, end, cls };
  };

  return (
    <div className="ops-tl">
      <div className="ops-tl__grid">
        <div className="ops-tl__labels">
          <span>Pre-run checks</span>
          {stages.map((s) => (
            <button key={s.id} type="button" onClick={() => onPick(s.id)}>
              {s.no} {s.name}
            </button>
          ))}
        </div>
        <div className="ops-tl__plot">
          <div className="ops-tl__buffer" style={{ left: x(Math.min(finish, deadline)), width: overrun ? 0 : w(finish, deadline) }} />
          <div className="ops-tl__overrun" style={{ left: x(deadline), width: w(deadline, span) }} />
          <div className="ops-tl__row">
            <span className={`ops-tl__seg is-${run ? 'done' : 'forecast'}`} style={{ left: 0, width: w(0, CHECKS_SECONDS) }} title="Pre-run checks · ~30s" />
          </div>
          {stages.map((s) => {
            const g = seg(s);
            return (
              <div key={s.id} className="ops-tl__row">
                <button type="button" className={`ops-tl__seg is-${g.cls}`} style={{ left: x(g.start), width: w(g.start, g.end) }} title={`${s.no} ${s.name} · ${dur(s.expected)}`} onClick={() => onPick(s.id)} />
              </div>
            );
          })}
          <span className="ops-tl__sla" style={{ left: x(deadline) }}>
            <em>SLA {hhmm(sched.deadline)}</em>
          </span>
          {now != null && run.phase !== 'COMPLETED' && (
            <span className="ops-tl__now" style={{ left: x(now) }}>
              <em>Now {hhmm(sched.start + now)}</em>
            </span>
          )}
          <span className={`ops-tl__finish${overrun ? ' is-over' : ''}`} style={{ left: x(finish) }}>
            <em>{run?.phase === 'COMPLETED' ? 'Actual Finish' : overrun ? 'Projected Finish (Overrun)' : 'Projected Finish (Forecast)'}</em>
          </span>
          <div className="ops-tl__axis">
            {ticks.map((t) => (
              <span key={t} style={{ left: x(t) }}>
                {hhmm(sched.start + t)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="ops-tl__legend">
        {!overrun && <span className="lg-buffer">+{dur(deadline - finish)} SLA buffer</span>}
        {overrun && <span className="lg-overrun">Overrun {dur(finish - deadline)}</span>}
        {run ? (
          <>
            <span className="lg-done">Completed</span>
            <span className="lg-running">Running</span>
            <span className="lg-attention">Attention / Partial</span>
            <span className="lg-blocked">Blocked / Delayed</span>
            <span className="lg-forecast">Forecast</span>
          </>
        ) : (
          <span className="lg-forecast">Forecast</span>
        )}
      </div>
    </div>
  );
}

function dependsOn(stages, s, targetId) {
  const byId = Object.fromEntries(stages.map((x) => [x.id, x]));
  const seen = new Set();
  const walk = (st) => st.deps.some((d) => d === targetId || (!seen.has(d) && seen.add(d) && byId[d] && walk(byId[d])));
  return walk(s);
}

/* ---------- stages list ---------- */

function StagesList({ stages, run, onOpen, onException }) {
  const [open, setOpen] = useState(() => new Set());
  const toggle = (id) =>
    setOpen((o) => {
      const n = new Set(o);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  return (
    <ol className="ops-stages">
      {stages.map((s) => {
        const isOpen = open.has(s.id);
        const problem = s.status === 'attention' || s.status === 'failed';
        const duration = s.status === 'waiting' || !run ? `${dur(s.expected)} est.` : s.endAt != null ? dur(s.endAt - s.startAt) : dur((run?.sim ?? 0) - s.startAt);
        return (
          <li key={s.id} className={`ops-stage is-${s.status}${isOpen ? ' is-open' : ''}`}>
            <button type="button" className="ops-stage__row" aria-expanded={isOpen} onClick={() => toggle(s.id)}>
              {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              <span className="eod-num">{s.no}</span>
              <span className="ops-stage__name">
                <b>{s.name}</b>
                <small>
                  {s.mode === 'Parallel' ? 'processors run simultaneously' : 'processors run in order'} · {s.engine}
                </small>
              </span>
              <StageStatus status={s.status} />
              <span className="ops-stage__pct">
                <span className="ops-bar ops-bar--thin">
                  <span style={{ width: `${Math.round(s.progress * 100)}%` }} />
                </span>
                <span className="num">{Math.round(s.progress * 100)}%</span>
              </span>
              <span className="ops-stage__dur num">{duration}</span>
            </button>
            {isOpen && (
              <div className="ops-stage__body">
                {s.description && <p>{s.description}</p>}
                <div className="ops-break">
                  <h4>
                    {s.mode === 'Parallel' ? 'Parallel' : 'Linear'} · {plural(s.processors.length, 'processor')}
                  </h4>
                  {s.processors.map((p) => (
                    <button key={p.id} type="button" className={`ops-break__row${p.status === 'attention' ? ' is-problem' : ''}`} disabled={p.status !== 'attention'} onClick={onException}>
                      <span>{p.name}</span>
                      <StageStatus status={p.status} />
                      <span className="num">
                        {p.processed} of {p.total} deals
                      </span>
                    </button>
                  ))}
                </div>
                {problem && (
                  <div className="ops-break">
                    <h4>Books</h4>
                    {s.books.map((b) => (
                      <div key={b.id} className={`ops-break__row${b.failed ? ' is-problem' : ''}`}>
                        <span>
                          {b.name} · {b.desk} · {b.product}
                        </span>
                        <span className="num">
                          {b.processed} of {b.deals} deals
                        </span>
                        <span className={b.failed ? 'is-bad' : 'muted'}>{b.failed ? `${b.failed} failed` : 'Clean'}</span>
                      </div>
                    ))}
                  </div>
                )}
                <button type="button" className="eod-link" onClick={() => onOpen(s.id)}>
                  View details <ArrowRight size={13} />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- job detail drawer ---------- */

function JobDrawer({ job, run, stages, exc, onClose, onException, onRerun, onCockpit }) {
  const { role, demo } = useOps();
  const [tab, setTab] = useState('impact');
  const last = useRef(null);
  if (job) last.current = job;
  const s = job ?? last.current;
  const lines = s && run ? run.logs.filter((l) => l.worker.includes(s.no)) : [];
  const relatedExc = s && exc && exc.stage === s.no ? exc : null;
  const problem = s && (s.status === 'attention' || s.status === 'failed');
  const failed = s ? s.books.reduce((n, b) => n + (b.failed ?? 0), 0) : 0;
  const total = TOTAL_DEALS;
  const byId = s ? Object.fromEntries(stages.map((x) => [x.id, x])) : {};
  const alongside = s ? stages.filter((o) => o.id !== s.id && o.deps.join() === s.deps.join()) : [];
  const downstream = s ? stages.filter((o) => dependsOn(stages, o, s.id)) : [];
  const start = s?.startAt != null && run ? run.startSec + s.startAt : null;
  const end = s?.endAt != null && run ? run.startSec + s.endAt : null;

  return (
    <Drawer
      open={Boolean(job)}
      onClose={onClose}
      title={s ? `${s.no} ${s.name}` : ''}
      subtitle={s ? `JOB-${s.no} · ${s.mode === 'Parallel' ? 'Parallel group' : 'Linear group'} · ${run ? `${run.id}-J${s.no}` : 'Not started'}` : ''}
    >
      {s && (
        <div className="ops-drawer">
          <div className="ops-drawer__status">
            <StageStatus status={s.status} />
            <span className="ops-tag">{s.engine}</span>
          </div>
          <Tabs
            label="Job detail"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'impact', label: 'Operational Status & Impact' },
              { value: 'metrics', label: 'Execution Metrics' },
              { value: 'deps', label: 'Dependencies & Parallelism' },
              { value: 'logs', label: 'Diagnostics & Logs', count: lines.length },
            ]}
          />
          {tab === 'impact' && (
            <div className="ops-drawer__tab">
              {relatedExc ? (
                <Callout tone={problem ? 'danger' : 'success'} title={problem ? 'Incident' : 'Incident resolved'}>
                  {relatedExc.description} Isolation boundary: {shortBook(relatedExc.book)} only · other books clean.{' '}
                  <button type="button" className="eod-link" onClick={() => onException(relatedExc.id)}>
                    Investigate Exception ({relatedExc.id})
                  </button>
                </Callout>
              ) : (
                <p className="ops-plain">{s.status === 'done' ? 'Completed without incidents.' : s.status === 'waiting' ? 'Waiting for its prerequisites.' : s.status === 'running' ? 'Running.' : 'Skipped (deactivated in Processing Cycle Setup).'}</p>
              )}
              <dl className="eod-dl">
                <dt>Target</dt>
                <dd>{relatedExc ? `${relatedExc.book} · ${relatedExc.entity}` : `${BOOKS.length} trading books`}</dd>
                <dt>Affected deals</dt>
                <dd>{failed ? `${total - failed} clean + ${failed} failed = ${total} (${(((total - failed) / total) * 100).toFixed(1)}% pass rate)` : `${total} clean`}</dd>
                <dt>Downstream impact</dt>
                <dd>{problem && downstream.length ? `Stages ${downstream[0].no}–${downstream.at(-1).no} are waiting` : 'None'}</dd>
                <dt>Record progress</dt>
                <dd className="num">
                  {s.books.reduce((n, b) => n + b.processed, 0)} processed · {failed} failed · {total} total
                </dd>
              </dl>
              {problem && relatedExc && (
                <>
                  <h3 className="ops-h3">Isolated deals</h3>
                  <ul className="ops-iso-list">
                    {relatedExc.deals.map((d) => (
                      <li key={d.ref}>
                        <b className="num">{d.ref}</b>
                        <span>EUR/USD</span>
                        <span className="num">{d.ccy} {d.notional.toLocaleString('en-GB')}</span>
                        <span>{d.reason}</span>
                      </li>
                    ))}
                  </ul>
                  {canRecover(role) && (
                    <div className="ops-recommend">
                      <h3 className="ops-h3">Recommended recovery</h3>
                      <div>
                        <Button variant="outline" block={false} className="btn--sm" onClick={onCockpit}>
                          Open Recovery Cockpit
                        </Button>
                        <Button block={false} className="btn--sm" disabled={relatedExc.status !== 'Ready for Rerun'} title={relatedExc.status !== 'Ready for Rerun' ? 'Record and validate the correction first.' : undefined} onClick={() => onRerun(relatedExc.id)}>
                          {demo.needsApproval ? 'Request approval' : 'Trigger Scoped Rerun'}
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          {tab === 'metrics' && (
            <dl className="eod-dl ops-drawer__tab">
              <dt>Start</dt>
              <dd className="num">{start != null ? hhmmss(start) : '—'}</dd>
              <dt>End</dt>
              <dd className="num">{end != null ? (problem ? `Halted ${hhmmss(end)}` : hhmmss(end)) : '—'}</dd>
              <dt>Duration</dt>
              <dd className="num">{s.endAt != null ? dur(s.endAt - s.startAt) : `${dur(s.expected)} expected`}</dd>
              <dt>Target SLA</dt>
              <dd className="num">{dur(s.expected)}</dd>
              <dt>Throughput</dt>
              <dd className="num">{Math.round(total / Math.max(1, s.expected))} deals/s</dd>
              <dt>Peak rate</dt>
              <dd className="num">{Math.round((total / Math.max(1, s.expected)) * 1.6)} deals/s</dd>
              <dt>Memory</dt>
              <dd className="num">{(0.6 + s.processors.length * 0.35).toFixed(1)} GB</dd>
              <dt>Threads</dt>
              <dd className="num">{s.mode === 'Parallel' ? s.processors.length * 2 : 2}</dd>
              <dt>Retries</dt>
              <dd className="num">{problem ? 2 : 0}</dd>
            </dl>
          )}
          {tab === 'deps' && (
            <dl className="eod-dl ops-drawer__tab">
              <dt>Waits for</dt>
              <dd>{s.deps.length ? s.deps.map((d) => `${byId[d]?.no} ${byId[d]?.name}`).join(', ') : 'None (runs at pipeline start)'}</dd>
              <dt>Runs alongside</dt>
              <dd>{alongside.length ? alongside.map((o) => `${o.no} ${o.name}`).join(', ') : 'Nothing'}</dd>
              <dt>Processors</dt>
              <dd>
                {s.mode === 'Parallel' ? 'Simultaneously' : 'In order'}: {s.processors.map((p) => p.name).join(', ')}
              </dd>
              <dt>Waiting on this job</dt>
              <dd>{downstream.length ? downstream.map((o) => o.no).join(', ') : 'None'}</dd>
            </dl>
          )}
          {tab === 'logs' && (
            <div className="ops-drawer__tab">
              {lines.length ? <JobLogs lines={lines} /> : <p className="ops-empty-line">No log lines yet.</p>}
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
}

function JobLogs({ lines }) {
  const toast = useToast();
  const [lvl, setLvl] = useState('All');
  const counts = { All: lines.length, Errors: lines.filter((l) => l.level === 'ERROR' || l.level === 'FATAL').length, Warn: lines.filter((l) => l.level === 'WARN').length, Info: lines.filter((l) => l.level === 'INFO').length };
  const shown = lines.filter((l) => lvl === 'All' || (lvl === 'Errors' ? l.level === 'ERROR' || l.level === 'FATAL' : l.level === lvl.toUpperCase()));
  return (
    <>
      <div className="ops-logs__tools">
        <SegmentedControl size="sm" label="Level" value={lvl} onChange={setLvl} options={Object.keys(counts).map((k) => ({ value: k, label: `${k} (${counts[k]})` }))} />
        <Button
          variant="neutral"
          block={false}
          className="btn--sm"
          onClick={() => navigator.clipboard?.writeText(shown.map((l) => `${l.at} ${l.level} ${l.worker} ${l.message}`).join('\n')).then(() => toast('Logs copied'))}
        >
          <Copy size={14} />
          Copy logs
        </Button>
      </div>
      <ol className="ops-logs__list">
        {shown.map((l, i) => (
          <li key={i} className={`lvl-${l.level.toLowerCase()}`}>
            <span className="num">{l.at}</span>
            <b>{l.level}</b>
            <span className="ops-logs__deal">{l.worker}</span>
            <span>{l.message}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

/* ---------- override, pending queue, completion report ---------- */

// End of Day waits while the audit trail has a changed event nobody has cleared
function AuditBlock({ count }) {
  return (
    <Callout tone="danger" title="End of Day can’t start yet">
      {`${countOf(count, 'recorded event')} ${count === 1 ? 'was' : 'were'} changed after recording. Internal Audit must clear it in `}
      <Link to={auditPath.integrity}>Audit › Integrity</Link>.
    </Callout>
  );
}

function OverrideModal({ warnings, onClose, onStart }) {
  const audit = eodBlockedByAudit();
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const me = ROLES[useOps().role];
  const submit = () => {
    setTried(true);
    if (!reason.trim()) return;
    onStart({ by: me.name, at: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), reason: reason.trim(), warnings: warnings.map((w) => `${w.name}: ${w.text}`) });
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Start EOD with Active Warnings?"
      description={`Operational override sign-off for ${fmtDate(BUSINESS_DATE)}`}
      icon={AlertTriangle}
      tone="warning"
      size="md"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={audit.blocked} onClick={submit}>
            Authorize & Start EOD
          </Button>
        </>
      }
    >
      {audit.blocked && <AuditBlock count={audit.count} />}
      <ul className="ops-warn-list">
        {warnings.map((w) => (
          <li key={w.id}>
            <AlertTriangle size={14} />
            <span>
              <b>{w.name}</b> · {w.text}
            </span>
          </li>
        ))}
      </ul>
      <p className="ops-plain">Proceeding will initiate the EOD batch run despite these open conditions.</p>
      <TextAreaField label="Reason" required rows={3} value={reason} error={tried && !reason.trim() ? 'Reason is required to start EOD run with active warnings.' : undefined} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

function PendingModal({ onClose }) {
  const limit = getEod().checks.find((c) => c.id === 'C05')?.settings.pendingThreshold ?? 20;
  const n = pendingCount(limit);
  const rows = pendingDeals();
  return (
    <Modal
      open
      onClose={onClose}
      title={`${n} deals pending cutoff`}
      description={`Exceeds pre-run warning threshold (${limit})`}
      icon={ClipboardList}
      tone="warning"
      size="lg"
      actions={
        <Button variant="neutral" block={false} onClick={onClose}>
          Close
        </Button>
      }
    >
      <Callout tone="warning">Starting EOD will roll open deals into the next business date.</Callout>
      <table className="attr-table ops-table">
        <thead>
          <tr>
            <th>Reference</th>
            <th>Book</th>
            <th>Counterparty</th>
            <th>Amount</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.ref}>
              <td className="num">{r.ref}</td>
              <td>{r.book}</td>
              <td>{r.counterparty}</td>
              <td className="num">{r.amount}</td>
              <td>{r.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ops-muted-line">
        Showing first {rows.length} of {n}
      </p>
    </Modal>
  );
}

function CompletionReport({ run, recovered, onClose, onException }) {
  const products = BOOKS.map((b) => ({ product: b.product, eligible: b.deals, processed: b.deals, failed: 0, exc: recovered && recovered.book === b.name ? recovered : null }));
  const exportCert = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const rows = products.map((p) => `<tr><td>${p.product}</td><td>${p.eligible}</td><td>${p.processed}</td><td>${p.failed}</td><td>100%</td></tr>`).join('');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Completeness Certificate</title><style>body{font:12px system-ui,sans-serif;margin:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #dcdae2;padding:6px 8px;text-align:left}th{background:#f3f2f6}</style></head><body><h1>Completeness Certificate</h1><p>${RUN_TYPE_LABEL[run.type]} · value date ${fmtDate(BUSINESS_DATE)} · ${run.id}</p><table><tr><th>Product</th><th>Eligible</th><th>Processed</th><th>Failed</th><th>Coverage</th></tr>${rows}</table></body></html>`);
    w.document.close();
    w.print();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Completion report"
      description={`Completeness verification for value date ${fmtDate(BUSINESS_DATE)}`}
      icon={FileCheck2}
      tone="success"
      size="lg"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button block={false} onClick={exportCert}>
            Export Completeness Certificate
          </Button>
        </>
      }
    >
      <div className="ops-totals">
        <div>
          <small>Eligible</small>
          <b>{TOTAL_DEALS.toLocaleString()}</b>
        </div>
        <div>
          <small>Processed straight-through</small>
          <b>{(TOTAL_DEALS - (recovered?.deals.length ?? 0)).toLocaleString()}</b>
        </div>
        <div>
          <small>Variance / failed</small>
          <b>0</b>
        </div>
        <div>
          <small>Coverage</small>
          <b>100%</b>
        </div>
      </div>
      <table className="attr-table ops-table">
        <thead>
          <tr>
            <th>Product type</th>
            <th>Eligible</th>
            <th>Processed</th>
            <th>Failed</th>
            <th>Coverage</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.product}>
              <td>{p.product}</td>
              <td className="num">{p.eligible}</td>
              <td className="num">{p.processed}</td>
              <td className="num">{p.failed}</td>
              <td className="num">100%</td>
              <td>
                {p.exc ? (
                  <button type="button" className="eod-link" onClick={() => onException(p.exc.id)}>
                    Investigate {p.exc.id}
                  </button>
                ) : (
                  <span className="ops-ok">
                    <Gauge size={13} /> 100% Reconciled
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Modal>
  );
}
