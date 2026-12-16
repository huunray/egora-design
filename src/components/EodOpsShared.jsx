import { useMemo, useState } from 'react';
import { Check, CheckCircle2, Download, Loader2, RotateCcw, Search, Send, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import Drawer from './Drawer.jsx';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import Callout from './Callout.jsx';
import TextAreaField from './TextAreaField.jsx';
import SearchField from './SearchField.jsx';
import { useToast } from './Toast.jsx';
import {
  ROLES,
  TOTAL_DEALS,
  approveRerun,
  canApproveRerun,
  canRecover,
  excUiStatus,
  executeRerun,
  fmtDate,
  investigate,
  money,
  recordCorrection,
  requestRerunApproval,
  useOps,
} from '../data/eodOps.js';
import { chipText } from '../utils/chipCase.js';

// "Book X FX Trading" → "Book X"
export const shortBook = (b) => b.split(' ').slice(0, 2).join(' ');

export const PHASE_STATUS = { PRE_RUN: 'Not Started', RUNNING: 'In Progress', ATTENTION: 'Partially Completed', RECOVERING: 'In Progress', COMPLETED: 'Completed' };
export const STAGE_LABEL = { waiting: 'Waiting', running: 'Running', done: 'Done', attention: 'Attention', failed: 'Failed', skipped: 'Skipped' };
export const STAGE_TONE = { Waiting: 'slate', Running: 'blue', Done: 'green', Attention: 'amber', Failed: 'red', Skipped: 'slate' };

// a small status pill with its own tone (for states the shared StatusPill doesn't know)
export function Tone({ tone, children }) {
  children = chipText(children);
  return (
    <span className={`pill pill--${tone}`}>
      <span className="pill__dot" />
      {children}
    </span>
  );
}
export const StageStatus = ({ status }) => <Tone tone={STAGE_TONE[STAGE_LABEL[status]]}>{STAGE_LABEL[status]}</Tone>;

const EXC_TONE = { Open: 'red', Fixing: 'amber', Rerunning: 'blue', Resolved: 'green' };
export const ExcStatus = ({ exc }) => <Tone tone={EXC_TONE[excUiStatus(exc)]}>{excUiStatus(exc)}</Tone>;

const LIFE_TONE = { New: 'red', 'Under Investigation': 'amber', 'Pending Correction': 'amber', 'Ready for Rerun': 'purple', Reprocessed: 'blue', 'Resolved/Closed': 'green' };
export const LifeStatus = ({ status }) => <Tone tone={LIFE_TONE[status] ?? 'slate'}>{status}</Tone>;
const SEV_TONE = { Critical: 'red', High: 'amber', Medium: 'blue', Low: 'slate' };
export const Severity = ({ value }) => <Tone tone={SEV_TONE[value]}>{value}</Tone>;

/* ---------- affected deals ---------- */

export function DealsTable({ deals, onPick }) {
  const statuses = new Set(deals.map((d) => d.status));
  const showStatus = statuses.size > 1;
  return (
    <>
      <div className="ops-deals">
        <div className={`ops-deals__row ops-deals__row--head${showStatus ? '' : ' no-status'}`}>
          <span>Deal ref</span>
          <span>Counterparty</span>
          <span>Notional</span>
          <span>Matures</span>
          <span>Reason</span>
          {showStatus && <span>Status</span>}
        </div>
        {deals.map((d) => (
          <button key={d.ref} type="button" className={`ops-deals__row${showStatus ? '' : ' no-status'}`} onClick={() => onPick?.(d)} disabled={!onPick}>
            <b className="num">{d.ref}</b>
            <span>{d.counterparty}</span>
            <span className="num">{money(d.notional, d.ccy)}</span>
            <span className="num">
              {d.tenor} · {fmtDate(d.matures)}
            </span>
            <span title={d.technical}>{d.reason}</span>
            {showStatus && <span>{d.status}</span>}
          </button>
        ))}
      </div>
      {!showStatus && deals[0]?.status === 'Ready for rerun' && <p className="ops-muted-line">All {deals.length} deals ready for rerun</p>}
    </>
  );
}

/* ---------- log lines ---------- */

export function LogList({ lines, highlight, filename = 'eod-logs.log', explain }) {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [explained, setExplained] = useState(false);
  const shown = lines.filter((l) => (!errorsOnly || l.level === 'ERROR' || l.level === 'FATAL') && (!q.trim() || `${l.message} ${l.dealRef ?? ''} ${l.worker}`.toLowerCase().includes(q.trim().toLowerCase())));
  const download = () => {
    const url = URL.createObjectURL(new Blob([lines.map((l) => `${l.at} ${l.level.padEnd(5)} ${l.worker} ${l.message}`).join('\n')], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast(`Downloaded ${filename}`);
  };
  return (
    <div className="ops-logs">
      <div className="ops-logs__tools">
        <SearchField value={q} onChange={setQ} placeholder="Search logs…" className="ops-logs__search" />
        <label className="check">
          <input type="checkbox" checked={errorsOnly} onChange={(e) => setErrorsOnly(e.target.checked)} />
          <span>Show errors only</span>
        </label>
        <Button variant="neutral" block={false} className="btn--sm" onClick={download}>
          <Download size={14} />
          Download
        </Button>
        {explain && (
          <Button variant="soft" block={false} className="btn--sm" onClick={() => setExplained((v) => !v)}>
            <Sparkles size={14} />
            Explain these logs
          </Button>
        )}
      </div>
      {explained && explain && (
        <div className="ops-ai">
          <span className="ops-ai__tag">
            <Sparkles size={12} />
            AI-generated · check before acting
          </span>
          <p>{explain}</p>
        </div>
      )}
      <ol className="ops-logs__list">
        {shown.map((l, i) => (
          <li key={i} id={l.dealRef ? `log-${l.dealRef}` : undefined} className={`lvl-${l.level.toLowerCase()}${highlight && l.dealRef === highlight ? ' is-hit' : ''}`}>
            <span className="num">{l.at}</span>
            <b>{l.level}</b>
            {l.dealRef && <span className="ops-logs__deal">{l.dealRef}</span>}
            <span>{l.message}</span>
          </li>
        ))}
        {shown.length === 0 && <li className="ops-logs__none">No log lines match.</li>}
      </ol>
    </div>
  );
}

// the log lines that belong to an exception (tonight's from the run; earlier ones are summarised)
export function excLogs(exc, run) {
  if (run && exc.runId === run.id) return run.logs.filter((l) => l.worker.includes(exc.stage) || l.dealRef || l.worker === 'recovery');
  return [
    { at: `${exc.raisedAt}:02`, level: 'INFO', worker: `stage-${exc.stage}`, message: `Stage ${exc.stage} ${exc.stageName} started` },
    ...exc.deals.map((d, i) => ({ at: `${exc.raisedAt}:${String(10 + i).padStart(2, '0')}`, level: 'ERROR', worker: `worker-${exc.stage}-1`, message: `${d.ref}: ${exc.technicalError}`, dealRef: d.ref })),
    ...(exc.resolution ? [{ at: `${exc.resolution.at}:00`, level: 'INFO', worker: 'recovery', message: exc.rerunOutcome }] : []),
  ];
}

const explanation = (exc) =>
  `${exc.deals.length} deals in ${exc.book} failed in Stage ${exc.stage} because ${exc.rootCause.charAt(0).toLowerCase()}${exc.rootCause.slice(1)} when the stage ran. The other books processed normally. Loading the corrected rate and rerunning only these ${exc.deals.length} deals should clear the exception; completed deals are not touched.`;

/* ---------- exception detail drawer ---------- */

export function ExceptionDrawer({ excId, onClose, onRerun }) {
  const { exceptions, run, demo, role } = useOps();
  const toast = useToast();
  const exc = exceptions.find((e) => e.id === excId);
  const [hit, setHit] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const lines = useMemo(() => (exc ? excLogs(exc, run) : []), [exc, run]);
  const ui = exc ? excUiStatus(exc) : null;
  const resolved = ui === 'Resolved';
  const ready = exc?.status === 'Ready for Rerun';
  const pendingApproval = exc?.approval?.status === 'Pending';

  const pick = (d) => {
    setHit(d.ref);
    document.getElementById(`log-${d.ref}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <Drawer
      open={Boolean(exc)}
      onClose={onClose}
      title={exc ? `Stage ${exc.stage} · ${exc.processor}` : ''}
      subtitle={exc ? `${exc.id} · Raised ${exc.raisedAt} · ${exc.owner ? exc.owner.name : 'Unassigned'}` : ''}
      footer={
        exc && !resolved && canRecover(role) ? (
          <div className="ops-drawer-foot">
            <span className="ops-rule">
              <ShieldCheck size={14} />
              {demo.needsApproval ? 'Needs approval from a second person.' : 'No approval needed for this rerun.'}
            </span>
            {pendingApproval ? (
              canApproveRerun(role) && exc.approval.requestedBy !== ROLES[role].name ? (
                <Button
                  block={false}
                  className="btn--sm"
                  onClick={() => {
                    approveRerun(exc.id);
                    toast(`Rerun approved · ${exc.deals.length} deals in ${exc.book} rerunning.`);
                  }}
                >
                  <Check size={14} />
                  Approve rerun
                </Button>
              ) : (
                <span className="ops-waiting">Waiting for a second person to approve</span>
              )
            ) : (
              <Button block={false} className="btn--sm" disabled={!ready || Boolean(exc.rerunning)} title={!ready ? 'Record and validate the correction first.' : undefined} onClick={() => onRerun(exc.id)}>
                {demo.needsApproval ? <Send size={14} /> : <RotateCcw size={14} />}
                {demo.needsApproval ? 'Request approval' : `Rerun ${exc.deals.length} deals`}
              </Button>
            )}
          </div>
        ) : null
      }
    >
      {exc && (
        <div className="ops-drawer">
          <div className="ops-drawer__status">
            <ExcStatus exc={exc} />
            <LifeStatus status={exc.status} />
            <Severity value={exc.severity} />
            {exc.blocking && !resolved && <span className="ops-tag ops-tag--red">Blocking EOD</span>}
          </div>
          <p className="ops-plain">
            {exc.description} {exc.deals.length} deals in {exc.book} failed. Other books finished normally.
            {exc.downstreamRange && !resolved ? ` Stages ${exc.downstreamRange} are waiting.` : ''}
          </p>

          {exc.rerunning && (
            <Callout tone="info" icon={Loader2} title={`Rerunning ${exc.deals.length} deals · started ${exc.rerunning.startedAt} · In progress`}>
              {exc.downstreamRange ? `Stages ${exc.downstreamRange} will resume automatically` : 'Downstream stages will resume automatically'}
            </Callout>
          )}
          {resolved && (
            <Callout tone="success" title={exc.rerunOutcome}>
              {exc.resolution?.reason && `What's been done: ${exc.resolution.reason}`}
            </Callout>
          )}
          {pendingApproval && (
            <Callout tone="warning" icon={Send} title={`Approval requested from a second person for ${shortBook(exc.book)} rerun.`}>
              Requested by {exc.approval.requestedBy} at {exc.approval.at}. The rerun runs only after a different person approves.
            </Callout>
          )}

          {!resolved && canRecover(role) && !exc.rerunning && (
            <section className="ops-work">
              <h3>Investigation</h3>
              {exc.status === 'New' ? (
                <div className="ops-work__row">
                  <span>Start investigating to take ownership of this exception.</span>
                  <Button
                    variant="outline"
                    block={false}
                    className="btn--sm"
                    onClick={() => {
                      investigate(exc.id);
                      toast(`Investigating ${exc.id}.`);
                    }}
                  >
                    <Search size={14} />
                    Investigate
                  </Button>
                </div>
              ) : exc.status === 'Under Investigation' ? (
                <>
                  <TextAreaField
                    label="Investigation notes"
                    rows={2}
                    value={note}
                    placeholder="e.g. Corrected EUR/USD 17:00 fixing loaded"
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <div className="ops-work__row">
                    <span>Correct the root cause outside the run, then record it here.</span>
                    <Button
                      variant="outline"
                      block={false}
                      className="btn--sm"
                      disabled={busy || !note.trim()}
                      title={!note.trim() ? 'Describe the correction first.' : undefined}
                      onClick={async () => {
                        setBusy(true);
                        await recordCorrection(exc.id, note.trim());
                        setBusy(false);
                        toast(`Correction validated · ${exc.id} is ready for rerun.`);
                      }}
                    >
                      <Wrench size={14} />
                      {busy ? 'Validating…' : 'Record correction'}
                    </Button>
                  </div>
                </>
              ) : (
                <p className="ops-ready">
                  <CheckCircle2 size={15} />
                  {exc.status === 'Pending Correction' ? 'Validating the correction…' : `Correction recorded: ${exc.investigationNotes}`}
                </p>
              )}
            </section>
          )}

          <section>
            <h3>Logs</h3>
            <LogList lines={lines} highlight={hit} filename={`${exc.id}.log`} explain={explanation(exc)} />
          </section>

          <section>
            <h3>
              Affected deals ({exc.deals.length}, {exc.financialImpact})
            </h3>
            <DealsTable deals={exc.deals} onPick={pick} />
          </section>

          {exc.lineage?.replacement && (
            <section>
              <h3>Lineage</h3>
              <ol className="ops-lineage">
                <li>
                  <small>Original execution</small>
                  {exc.lineage.original}
                </li>
                <li>
                  <small>Corrective action</small>
                  {exc.lineage.reprocessing}
                </li>
                <li>
                  <small>Replacement execution</small>
                  {exc.lineage.replacement}
                </li>
              </ol>
            </section>
          )}

          <section>
            <h3>Activity</h3>
            <ol className="ops-activity">
              {[...exc.timeline].reverse().map((t, i) => (
                <li key={i}>
                  <span className="num">{t.time}</span>
                  <b>{t.action}</b>
                  <small>
                    {t.user}
                    {t.comment ? ` · ${t.comment}` : ''}
                  </small>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </Drawer>
  );
}

/* ---------- scoped rerun confirmation ---------- */

export function RerunModal({ excId, onClose }) {
  const { exceptions, demo, run } = useOps();
  const toast = useToast();
  const exc = exceptions.find((e) => e.id === excId);
  const [note, setNote] = useState(exc?.investigationNotes ?? '');
  const [tried, setTried] = useState(false);
  if (!exc) return null;
  const submit = () => {
    setTried(true);
    if (!note.trim()) return;
    if (demo.needsApproval) {
      requestRerunApproval(exc.id, note.trim());
      toast(`Approval requested from a second person for ${exc.book} rerun.`);
    } else {
      executeRerun(exc.id, note.trim());
      toast(`Rerunning ${exc.deals.length} deals${exc.downstreamRange ? ` · Stages ${exc.downstreamRange} will resume automatically` : ''}`);
    }
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Rerun ${exc.deals.length} deals?`}
      description="Scoped re-execution: only the failed deals are reprocessed."
      icon={RotateCcw}
      size="md"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!run || exc.runId !== run.id} onClick={submit}>
            {demo.needsApproval ? <Send size={15} /> : <RotateCcw size={15} />}
            {demo.needsApproval ? 'Request approval' : 'Rerun'}
          </Button>
        </>
      }
    >
      <ul className="ops-rerun">
        <li>
          <span>Rerun</span>
          <b>
            {exc.deals.length} deals in {shortBook(exc.book)} · {exc.financialImpact}
          </b>
        </li>
        <li>
          <span>Not touched</span>
          <b>{TOTAL_DEALS - exc.deals.length} completed deals</b>
        </li>
        <li>
          <span>Then</span>
          <b>{exc.downstreamRange ? `Stages ${exc.downstreamRange} continue automatically` : 'The run continues automatically'}</b>
        </li>
      </ul>
      <TextAreaField label="What's been done" required rows={3} value={note} error={tried && !note.trim() ? "What's been done is required." : undefined} onChange={(e) => setNote(e.target.value)} />
      <p className="ops-rule">
        <ShieldCheck size={14} />
        {demo.needsApproval ? 'Needs approval from a second person.' : 'No approval needed for this rerun.'}
      </p>
    </Modal>
  );
}

