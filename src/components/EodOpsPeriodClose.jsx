import { useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, FileSignature, Loader2, Lock, Play, ShieldCheck } from 'lucide-react';
import Panel from './Panel.jsx';
import Tabs from './Tabs.jsx';
import Button from './Button.jsx';
import Modal from './Modal.jsx';
import Callout from './Callout.jsx';
import TextAreaField from './TextAreaField.jsx';
import { useToast } from './Toast.jsx';
import { RerunModal, Tone, shortBook } from './EodOpsShared.jsx';
import { BUSINESS_DATE, ROLES, approveWaiver, canApproveWaiver, canSignOff, closeState, requestWaiver, runProcessing, signOff, useOps } from '../data/eodOps.js';

const money = (n) => `NGN ${n.toLocaleString('en-GB', { minimumFractionDigits: 2 })}`;
const STEP_NAMES = {
  EOM: ['EOD Completion', 'Prerequisites', 'EOM Processing', 'GL Posting', 'Reconciliation', 'Sign-Off'],
  EOY: ['EOD Completion', 'Prerequisites', 'Year-End Adjustments', 'GL Posting', 'Reconciliation', 'Sign-Off'],
};

export default function EodOpsPeriodClose({ onExceptions, onLive }) {
  const ops = useOps();
  const toast = useToast();
  const [type, setType] = useState('EOM');
  const [waiverOpen, setWaiverOpen] = useState(false);
  const [rerunId, setRerunId] = useState(null);
  const [signing, setSigning] = useState(false);
  const st = closeState(type);
  const c = st.close;
  const role = ops.role;
  const year = BUSINESS_DATE.slice(0, 4);
  const periodLabel = type === 'EOM' ? `${new Date(`${BUSINESS_DATE}T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })} Close` : `FY${year} Fiscal Year Close`;
  const blocker = st.attention.find((p) => p.exception);
  const notRun = st.attention.find((p) => p.notRun);
  const notDue = st.pre.filter((p) => p.notDue).length;
  // a recorded waiver covers every open prerequisite
  const waivedDay = (p) => st.waived && !p.complete;
  const covered = (p) => p.complete || waivedDay(p);
  const eodDone = type === 'EOM' ? st.pre.at(-1).complete || Boolean(blocker) : st.pre.filter((p) => !p.notDue).every((p) => p.complete) || Boolean(blocker);
  const processed = c.processing === 'Completed';
  const posted = c.gl === 'Posted';
  const readyToSign = st.satisfied && processed && posted && c.reconciled;
  const doneSteps = [eodDone, st.satisfied, processed, posted, c.reconciled, Boolean(c.signOff)];

  const reasonLine = c.signOff
    ? `Signed off ${c.signOff.at}`
    : !st.satisfied
      ? `${st.attention.length} prerequisite${st.attention.length === 1 ? '' : 's'} ${st.attention.length === 1 ? 'requires' : 'require'} attention`
      : readyToSign
        ? 'Processing and reconciliation complete'
        : 'All prerequisites satisfied';

  const process = async () => {
    if (!st.satisfied) {
      toast('Processing is blocked until every prerequisite is satisfied or a waiver is recorded.', { tone: 'warning' });
      return;
    }
    await runProcessing(type);
    toast(`${type} processing completed and posted to the GL.`);
  };
  const sign = async () => {
    setSigning(true);
    await new Promise((r) => setTimeout(r, 900));
    signOff(type);
    setSigning(false);
    toast(type === 'EOM' ? 'Signed Off by Financial Controller ✓' : 'Signed Off by CFO / Financial Control ✓');
  };

  return (
    <>
      <Panel className="ops-close">
        <div className="ops-panel-tabs">
          <Tabs
            label="Period"
            value={type}
            onChange={setType}
            tabs={[
              { value: 'EOM', label: 'EOM (Monthly Close)' },
              { value: 'EOY', label: 'EOY (Annual Close)' },
            ]}
          />
        </div>

        <div className="ops-close__head">
          <div>
            <small>
              {type} close status · {periodLabel}
            </small>
            <h2>{st.label}</h2>
            <p>{reasonLine}</p>
          </div>
          <Tone tone={c.signOff ? 'green' : st.satisfied ? 'blue' : 'amber'}>{c.signOff ? 'Signed off' : st.satisfied ? 'In progress' : 'Blocked'}</Tone>
        </div>

        <ol className="ops-steps">
          {STEP_NAMES[type].map((name, i) => {
            const done = doneSteps[i];
            const warn = i === 1 && !st.satisfied;
            return (
              <li key={name} className={done ? 'is-done' : warn ? 'is-warn' : undefined}>
                <span>{done ? <Check size={13} strokeWidth={3} /> : warn ? <AlertTriangle size={13} /> : String(i + 1).padStart(2, '0')}</span>
                <b>{name}</b>
              </li>
            );
          })}
        </ol>
      </Panel>

      <div className="ops-close-grid">
        <Panel
          title="Prerequisites"
          description={type === 'EOM' ? `${st.pre.filter(covered).length} / ${st.pre.length} business days complete` : `${st.pre.filter(covered).length} / 12 monthly periods complete`}
        >
          <div className={`ops-days${type === 'EOY' ? ' ops-days--months' : ''}`}>
            {st.pre.map((p) => (
              <span
                key={p.key}
                className={p.complete ? 'is-done' : waivedDay(p) ? 'is-waived' : p.notDue ? 'is-future' : 'is-warn'}
                title={`${p.label} · ${p.complete ? 'Completed' : waivedDay(p) ? 'Waived' : p.notDue ? 'Not due yet' : p.exception ? `Requires attention · ${p.exception.id}` : p.notRun ? 'Requires attention · EOD not run yet' : 'Requires attention'}`}
              >
                {type === 'EOM' ? p.label.slice(0, 2) : p.label.slice(0, 3)}
              </span>
            ))}
          </div>
          <p className="ops-legend">
            <span className="is-done">Completed ({st.pre.filter((p) => p.complete).length})</span>
            {st.waived ? <span className="is-waived">Waived ({st.pre.filter(waivedDay).length})</span> : <span className="is-warn">Requires attention ({st.attention.filter((p) => !p.notDue).length})</span>}
            {notDue > 0 && !st.waived && <span className="is-future">Not due yet ({notDue})</span>}
          </p>

          {st.satisfied && !c.signOff && (
            <Callout tone="success" title={type === 'EOM' ? 'All daily EOD runs & prerequisites satisfied' : 'All monthly periods & prerequisites satisfied'}>
              {type === 'EOM' ? `${st.pre.length} of ${st.pre.length} business days complete` : '12 of 12 monthly periods complete'}
              {st.waived && ` · Waiver Recorded ✓ — Waived by ${c.waiver.role} (${c.waiver.at}) — ${c.waiver.reason}`}
            </Callout>
          )}

          {!st.satisfied && blocker && (
            <div className="ops-blocker">
              <span className="ops-blocker__icon">
                <AlertTriangle size={16} />
              </span>
              <div className="ops-blocker__main">
                <b>
                  {blocker.label} · {blocker.exception.product} Accruals · {shortBook(blocker.exception.book)} · {blocker.exception.deals.length} deals affected
                </b>
                <p>
                  {blocker.exception.description}
                  {blocker.exception.downstreamRange ? ` Stages ${blocker.exception.downstreamRange} are waiting.` : ''}
                </p>
                {c.waiver.status === 'Pending Approval' && (
                  <p className="ops-waiver is-pending">
                    Waiver Pending Approval · submitted by {c.waiver.by} ({c.waiver.role}) at {c.waiver.at} — {c.waiver.reason}
                  </p>
                )}
                <div className="ops-blocker__actions">
                  <Button block={false} className="btn--sm" disabled={role === 'audit' || blocker.exception.status !== 'Ready for Rerun'} title={blocker.exception.status !== 'Ready for Rerun' ? 'Record and validate the correction first (View Exception).' : undefined} onClick={() => setRerunId(blocker.exception.id)}>
                    Resolve Exception
                  </Button>
                  <Button variant="outline" block={false} className="btn--sm" onClick={() => onExceptions(blocker.exception.book)}>
                    View Exception
                  </Button>
                  {c.waiver.status === 'None' && role !== 'audit' && (
                    <Button variant="neutral" block={false} className="btn--sm" onClick={() => setWaiverOpen(true)}>
                      Request Waiver
                    </Button>
                  )}
                  {c.waiver.status === 'Pending Approval' && canApproveWaiver(role) && (
                    <Button
                      variant="neutral"
                      block={false}
                      className="btn--sm"
                      onClick={() => {
                        approveWaiver(type);
                        toast('Waiver Recorded ✓');
                      }}
                    >
                      <ShieldCheck size={14} />
                      Approve & Record Waiver
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
          {!st.satisfied && !blocker && notRun && (
            <div className="ops-blocker">
              <span className="ops-blocker__icon">
                <AlertTriangle size={16} />
              </span>
              <div className="ops-blocker__main">
                <b>{notRun.label} · Tonight’s EOD hasn’t completed</b>
                <p>Every business day of the month must complete its EOD before EOM can run.</p>
                <div className="ops-blocker__actions">
                  <Button variant="outline" block={false} className="btn--sm" onClick={onLive}>
                    Go to Live Operation
                  </Button>
                </div>
              </div>
            </div>
          )}
          {!st.satisfied && !blocker && !notRun && type === 'EOY' && (
            <Callout tone="warning" title={`${st.attention.length} monthly period${st.attention.length === 1 ? '' : 's'} not complete`}>
              {notDue > 0 ? `${notDue} month${notDue === 1 ? ' is' : 's are'} not due yet. ` : ''}Each month must be closed and signed off before the year-end close.
            </Callout>
          )}
        </Panel>

        <div className="ops-close-side">
          <Panel title={type === 'EOM' ? 'Period-End Adjustments & GL Posting' : 'Year-End Adjustments & GL Posting'}>
            <div className="ops-process">
              <div className="ops-process__row">
                <span className="eod-num">03</span>
                <span>
                  <b>{type === 'EOM' ? 'EOM Adjustments & True-Up' : 'EOY Year-End Adjustments'}</b>
                  <small>{type === 'EOM' ? 'Amortisations, interest true-ups' : 'Tax provisions, FX translation, balance sheet roll-forward'}</small>
                </span>
                <Tone tone={processed ? 'green' : c.processing === 'In Progress' ? 'blue' : st.satisfied ? 'purple' : 'slate'}>
                  {processed ? 'Completed' : c.processing === 'In Progress' ? 'In Progress' : st.satisfied ? 'Ready to Run' : 'Blocked by Stage 02'}
                </Tone>
              </div>
              <div className="ops-process__row">
                <span className="eod-num">04</span>
                <span>
                  <b>GL Posting</b>
                  <small>{type === 'EOM' ? 'Period balances and carry-forwards' : 'Annual P&L to Retained Earnings, roll GL to the next financial year'}</small>
                </span>
                <Tone tone={posted ? 'green' : c.gl === 'In Progress' ? 'blue' : 'slate'}>{posted ? 'Posted' : c.gl === 'In Progress' ? 'In Progress' : 'Waiting for Stage 03'}</Tone>
              </div>
              <Button block={false} className="btn--sm" disabled={role === 'audit' || c.processing !== 'Blocked' || !st.satisfied} title={!st.satisfied ? 'Prerequisites must be satisfied first.' : undefined} onClick={process}>
                {c.processing === 'In Progress' || c.gl === 'In Progress' ? <Loader2 size={14} className="ops-spin" /> : <Play size={14} />}
                Run {type} Processing
              </Button>
            </div>
          </Panel>

          <Panel title="GL Reconciliation" description={posted && c.reconciled ? `${c.recon.length} / ${c.recon.length} Books Reconciled` : 'Available after GL Posting is complete'}>
            {posted && c.reconciled ? (
              <table className="attr-table ops-table ops-recon">
                <thead>
                  <tr>
                    <th>Book / Subledger</th>
                    <th>Subledger balance</th>
                    <th>GL control balance</th>
                    <th>Variance</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {c.recon.map((r) => (
                    <tr key={r.book}>
                      <td>{r.book}</td>
                      <td className="num">{money(r.subledger)}</td>
                      <td className="num">{money(r.gl)}</td>
                      <td className="num">{money(r.variance)}</td>
                      <td>
                        <Tone tone="green">Reconciled</Tone>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="ops-empty-line">{c.recon.length} books will be reconciled here.</p>
            )}
          </Panel>

          <Panel title="Sign-off">
            <div className="ops-sign">
              {c.signOff ? (
                <>
                  <p className="ops-sign__done">
                    <CheckCircle2 size={16} />
                    Signed Off by {c.signOff.role} ✓ · {c.signOff.by}
                  </p>
                  <p className="ops-sign__lock">
                    <Lock size={13} />
                    Books locked · immutable · {c.signOff.at}
                  </p>
                  <code className="ops-sha">SHA-256 {c.signOff.sha256}</code>
                </>
              ) : (
                <>
                  <p className="ops-plain">
                    {readyToSign ? 'Ready for sign-off.' : 'Blocked · processing and reconciliation must be complete first.'} {type === 'EOM' ? 'Signed by the Financial Controller.' : 'Signed by the CFO / Financial Control.'}
                  </p>
                  <Button block={false} className="btn--sm" disabled={!readyToSign || !canSignOff(role) || signing} title={!canSignOff(role) ? `Only ${ROLES.fc.label} can sign off.` : !readyToSign ? 'Processing and reconciliation must be complete first.' : undefined} onClick={sign}>
                    {signing ? <Loader2 size={14} className="ops-spin" /> : <FileSignature size={14} />}
                    {signing ? 'Authorizing lock…' : `Execute ${type} Sign-Off`}
                  </Button>
                </>
              )}
            </div>
          </Panel>
        </div>
      </div>

      {waiverOpen && blocker && <WaiverModal type={type} exc={blocker.exception} role={role} onClose={() => setWaiverOpen(false)} />}
      {rerunId && <RerunModal excId={rerunId} onClose={() => setRerunId(null)} />}
    </>
  );
}

function WaiverModal({ type, exc, role, onClose }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const authorised = canApproveWaiver(role);
  const submit = () => {
    setTried(true);
    if (!reason.trim()) return;
    const recorded = requestWaiver(type, reason.trim());
    toast(recorded ? 'Waiver Recorded ✓' : 'Waiver submitted for approval.');
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Request ${type} waiver`}
      description={`${exc.id} · ${exc.book} · ${exc.deals.length} deals affected`}
      icon={ShieldCheck}
      tone="warning"
      size="md"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={submit}>
            {authorised ? 'Approve & Record Waiver' : 'Submit Waiver for Approval'}
          </Button>
        </>
      }
    >
      <ul className="ops-rerun">
        <li>
          <span>Affected deals</span>
          <b>
            {exc.deals.length} · {exc.financialImpact}
          </b>
        </li>
        <li>
          <span>Exception</span>
          <b>Unresolved</b>
        </li>
        <li>
          <span>{type} initiation</span>
          <b>Blocked</b>
        </li>
      </ul>
      <TextAreaField
        label="Waiver Reason"
        required
        rows={3}
        value={reason}
        placeholder={`Explain why ${type} should proceed with this exception outstanding`}
        error={tried && !reason.trim() ? `Explain why ${type} should proceed with this exception outstanding` : undefined}
        onChange={(e) => setReason(e.target.value)}
      />
      <Callout tone={authorised ? 'success' : 'info'} icon={ShieldCheck}>
        {authorised ? `Authorization verified · ${ROLES[role].label}` : `Authorization required … route for approval to Financial Control or an Approver / Supervisor.`}
      </Callout>
    </Modal>
  );
}

