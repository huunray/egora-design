import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import Button from './Button.jsx';
import Callout from './Callout.jsx';
import Drawer from './Drawer.jsx';
import InfoTip from './InfoTip.jsx';
import Menu from './Menu.jsx';
import Modal from './Modal.jsx';
import StatusPill from './StatusPill.jsx';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import { FieldGrid } from './DetailSection.jsx';
import { useToast } from './Toast.jsx';
import { FIXING_STATUS, METHODS, fDay, fHm, fVal, impactOf, ratePath } from '../data/rates/config.js';
import { fixingById, instName, isAnnounced, isDerived, previousFixing, proposedCorrection, sourceName, typeOf } from '../data/rates/engine.js';
import { rates, useRates } from '../data/rates/store.js';
import '../pages/RateEngine.css';

/* Static Data › Rate Engine — the pieces every rate page shares. */

// a status from one of the config maps ({ CODE: [label, tone] }) as a pill
export const RPill = ({ map, value }) => {
  const [label, tone] = map[value] ?? [value, 'slate'];
  return <StatusPill status={label} tone={tone} label={label} />;
};
export const FixingPill = ({ f }) => (f.correction ? <span className="rte-pillrow"><RPill map={FIXING_STATUS} value={f.status} /><StatusPill status="Correction pending" tone="amber" /></span> : <RPill map={FIXING_STATUS} value={f.status} />);

// a page or panel title with the plain-words help behind its ⓘ
export const Titled = ({ title, help }) => (
  <span className="rte-titled">
    {title}
    <InfoTip text={help} label={title} />
  </span>
);

// two lines in a cell: the name, then the key beneath
export const Two = ({ a, b }) => (
  <span className="rte-two">
    <b>{a}</b>
    {b && <small>{b}</small>}
  </span>
);

/* the rates clock — demonstration controls stand in for the scheduler */
export function RateClock() {
  const s = useRates();
  const toast = useToast();
  return (
    <Menu
      label="Rates clock"
      triggerClassName="rte-clock"
      trigger={
        <>
          <Clock size={14} />
          {fDay(s.date)} · {fHm(s.min)} WAT
        </>
      }
      items={[
        { label: '+30 min', onClick: () => rates.advance(30) },
        { label: 'Next business day', onClick: () => rates.nextDay() },
        { label: 'Reset', divider: true, onClick: () => (rates.reset(), toast?.('The rates demonstration was reset')) },
      ]}
    />
  );
}

/* the five checks: ✅ passed · ⚠️ warning · ❌ failed */
export function Checks({ checks }) {
  if (!checks?.length) return <p className="rte-muted">No checks were run.</p>;
  return (
    <ul className="rte-checks">
      {checks.map((c) => {
        const Icon = !c.ok ? XCircle : c.warn ? AlertTriangle : CheckCircle2;
        return (
          <li key={c.name} className={!c.ok ? 'is-fail' : c.warn ? 'is-warn' : 'is-ok'}>
            <Icon size={15} />
            <span>
              <b>{c.name}</b> — {c.detail}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function QuotesTable({ s, f }) {
  const dp = typeOf(s, f.inst).dp;
  if (!f.quotes?.length) return <p className="rte-muted">No quotes were collected.</p>;
  return (
    <table className="rte-mini">
      <thead>
        <tr>
          <th>Source</th>
          <th>Instrument code</th>
          <th className="num">Quote</th>
          <th>Time</th>
          <th>Result</th>
        </tr>
      </thead>
      <tbody>
        {f.quotes.map((q) => (
          <tr key={q.src}>
            <td>{sourceName(q.src)}</td>
            <td className="rte-mono">{q.code ?? <span className="rte-muted">(to be mapped)</span>}</td>
            <td className="num">{fVal(q.value, dp)}</td>
            <td>{q.ts ?? '—'}</td>
            <td>{q.ok ? <span className="rte-ok">Valid</span> : <span className="rte-bad">Discarded — {q.issues.join(', ')}</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* §11.3 manual fixing / enter a new rate */
const REASONS = [
  'Sources unavailable at the fixing time',
  'Announced by the Central Bank',
  'Every source quote was stale',
  'Sources disagree beyond tolerance',
  'Source quote rejected as wrong',
  'Not enough valid sources',
  'Administrator published after the fixing time',
  'Set by a regulatory circular',
  'Market closed or disrupted',
];
export function ManualModal({ open, onClose, s, inst, fixingId, announce }) {
  const t = typeOf(s, inst);
  const prev = previousFixing(s, inst, s.date + 'Z') ?? null;
  const [value, setValue] = useState('');
  const [evidence, setEvidence] = useState('');
  const [reason, setReason] = useState(announce ? REASONS[1] : REASONS[0]);
  const [error, setError] = useState(null);
  const toast = useToast();
  const submit = () => {
    const out = announce ? rates.announce(inst, { value, evidence, reason }) : rates.manual(fixingId, { value, evidence, reason });
    if (out.error) return setError(out.error);
    toast?.('Submitted for approval');
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={announce ? `Enter new rate — ${t.name}` : `Manual fixing — ${instName(s, inst)}`}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>Cancel</Button>
          <Button block={false} onClick={submit}>Submit for approval</Button>
        </>
      }
    >
      <div className="rte-form">
        <div className="rte-form__row">
          <TextField label={`Value (${t.unit})`} required type="number" step="any" value={value} placeholder={prev ? String(prev.value) : ''} onChange={(e) => setValue(e.target.value)} info={`The official value you are entering for this rate${announce ? ', as announced' : ' because no source gave a valid quote'}. It is not used by any module until a second person approves it; then it is published and replaces ${prev ? `the current ${fVal(prev.value, t.dp)} ${t.unit} (from ${fDay(prev.date)})` : 'the missing value'}.`} />
          <TextField label="Evidence" required value={evidence} placeholder="e.g. CBN communiqué No. 158, 25 Nov 2026" onChange={(e) => setEvidence(e.target.value)} info="Where the value comes from: the communiqué, circular, screen or email that shows it. The approver checks the value against it before publishing, and it stays on the fixing for audit." />
        </div>
        <SelectField label="Reason" value={reason} options={REASONS} onChange={(e) => setReason(e.target.value)} />
        {prev && <p className="rte-current">Current: <b>{fVal(prev.value, t.dp)}</b> {t.unit}</p>}
        <Callout tone="warning">A manual rate always needs a second person. It is not used by anything until approved.</Callout>
        {error && <Callout tone="danger">{error}</Callout>}
      </div>
    </Modal>
  );
}

/* §11.4 correct a published fixing */
export function CorrectionModal({ open, onClose, s, f }) {
  const t = typeOf(s, f.inst);
  const [value, setValue] = useState(String(proposedCorrection(s, f)));
  const [reason, setReason] = useState('Source republished the rate after an input error');
  const [error, setError] = useState(null);
  const toast = useToast();
  const submit = () => {
    const out = rates.requestCorrection(f.id, { value, reason });
    if (out.error) return setError(out.error);
    toast?.('Correction requested — the published value stays in force until it is approved');
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={`Correct a published fixing — ${instName(s, f.inst)}`}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>Cancel</Button>
          <Button block={false} onClick={submit}>Request correction</Button>
        </>
      }
    >
      <div className="rte-form">
        <Callout tone="info">A fixing is never edited. The published value stays in the record, marked superseded. A new version becomes the answer for that date; derived rates are recomputed; modules are told the old and new values.</Callout>
        <div className="rte-form__row">
          <TextField label="Published value" value={fVal(f.value, t.dp)} readOnly disabled />
          <TextField label="Corrected value" required type="number" step="any" value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
        <TextField label="Reason" required value={reason} onChange={(e) => setReason(e.target.value)} />
        <div>
          <p className="rte-label">What used this fixing</p>
          <ul className="rte-bullets">{impactOf(f.inst).map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        {error && <Callout tone="danger">{error}</Callout>}
      </div>
    </Modal>
  );
}

/* review panel: what is proposed, the evidence and — for someone who did not prepare it — the decision */
export function ReviewPanel({ s, by, text, ownText = 'You entered this value, so you cannot approve it.', children, onApprove, onReject, approveLabel = 'Approve', rejectLabel = 'Decline' }) {
  const mine = by === s.user;
  return (
    <section className="rte-review">
      {/* one slim line: what it is and who prepared it, the decision on the right */}
      <header>
        <span className="rte-review__title">
          <b>Waiting for approval</b>
          <span>Prepared by {by}</span>
        </span>
        {mine ? (
          <span className="rte-review__own">{ownText}</span>
        ) : (
          <span className="rte-review__actions">
            <Button variant="neutral" block={false} onClick={onReject}>{rejectLabel}</Button>
            <Button block={false} onClick={onApprove}>{approveLabel}</Button>
          </span>
        )}
      </header>
      {text && <p>{text}</p>}
      {children}
    </section>
  );
}

/* §11.2 the fixing view, as a slide-out from the right */
export function FixingDrawer({ id, onClose }) {
  const s = useRates();
  const navigate = useNavigate();
  const toast = useToast();
  const [modal, setModal] = useState(null);
  const f = id ? fixingById(s, id) : null;
  const t = f ? typeOf(s, f.inst) : null;
  const run = (out, ok) => (out?.error ? toast?.(out.error) : ok && toast?.(ok));
  const prev = f ? previousFixing(s, f.inst, f.date) : null;
  const derived = isDerived(t);
  const announced = isAnnounced(t);

  const footer = f && (
    <div className="rte-drawer__foot">
      <Button variant="neutral" block={false} onClick={() => navigate(ratePath.history(f.inst))}>History</Button>
      <span />
      {f.status === 'EXPECTED' && !derived && <Button block={false} onClick={() => run(rates.collect(f.id))}>Collect now</Button>}
      {f.status === 'COLLECTED' && <Button block={false} onClick={() => run(rates.publish(f.id), 'Published')}>Publish</Button>}
      {['MISSING', 'CARRIED'].includes(f.status) && (
        <>
          {f.status === 'MISSING' && prev && <Button variant="outline" block={false} onClick={() => run(rates.carry(f.id), 'Carry submitted for approval')}>Carry previous (needs approval)</Button>}
          <Button variant="outline" block={false} onClick={() => setModal('manual')}>Manual fixing</Button>
          <Button block={false} onClick={() => run(rates.collect(f.id))}>Collect again</Button>
        </>
      )}
      {f.status === 'PUBLISHED' && !derived && !announced && !f.correction && <Button variant="outline" block={false} onClick={() => setModal('correct')}>Correct this fixing</Button>}
      <Button variant="neutral" block={false} onClick={onClose}>Close</Button>
    </div>
  );

  return (
    <Drawer open={Boolean(f)} onClose={onClose} className="rte-drawer" title={f ? `${instName(s, f.inst)} — ${fDay(f.date)}` : ''} subtitle={f ? `${f.inst} · fixing ${f.id} · version ${f.version} · rate type v${f.tver}` : ''} footer={footer}>
      {f && (
        <div className="rte-view">
          <div className="rte-view__status">
            <FixingPill f={f} />
          </div>
          {f.status === 'MISSING' && (
            <Callout tone="danger">No valid quote was available. This rate type blocks when missing — it is not carried forward. Restore a source and collect again, or enter a manual fixing with evidence.</Callout>
          )}
          {f.status === 'COLLECTED' && <Callout tone="info">Every check passed. Nothing uses this value until you publish it.</Callout>}
          {f.status === 'CARRIED' && (
            <Callout tone="info">Carried from the previous fixing under the rate type’s policy. Modules see the status CARRIED. Collect again when a source recovers to replace it with a real fixing.</Callout>
          )}
          <FieldGrid
            columns={3}
            fields={[
              ['Value', f.value == null ? '—' : <span className="rte-big">{fVal(f.value, t.dp)} <small>{t.unit}</small></span>],
              ['How it was chosen', <span className="rte-two"><b>{derived ? f.method : METHODS[f.method]?.label ?? f.method ?? '—'}</b><small>{f.src ?? '—'}</small></span>],
              ['Previous fixing', prev ? <span className="rte-two"><b>{fVal(prev.value, t.dp)}</b><small>{fDay(prev.date)}</small></span> : '—'],
            ]}
          />
          {derived && f.used && (
            <p className="rte-derived">
              Derived from: {f.used.join(' · ')}
              {t.derived.arg != null && ` plus ${fVal(t.derived.arg, 2)}`}
            </p>
          )}
          {!derived && (
            <>
              <h3 className="rte-h">Quotes collected</h3>
              <QuotesTable s={s} f={f} />
              <h3 className="rte-h">Checks</h3>
              <Checks checks={f.checks} />
            </>
          )}
          {(f.kind || f.evidence) && (
            <p className="rte-note">
              <b>{f.kind === 'carry' ? 'Carry' : f.kind === 'announce' ? 'New rate' : f.method === 'CORRECTION' ? 'Correction' : 'Manual fixing'}</b> — {f.reason ?? '—'}
              {f.evidence && ` · Evidence: ${f.evidence}`}
            </p>
          )}
          {f.method === 'CORRECTION' && !f.kind && <p className="rte-note"><b>Correction</b> — {f.reason}</p>}
          {f.status === 'PENDING_APPROVAL' && (
            <ReviewPanel
              s={s}
              by={f.requestedBy}
              text="Review the quotes and checks. Approving publishes this value as the official fixing."
              approveLabel="Approve and publish"
              rejectLabel={f.kind === 'announce' ? 'Reject' : 'Reject and collect again'}
              onApprove={() => run(rates.approve(f.id), 'Published')}
              onReject={() => run(rates.reject(f.id))}
            />
          )}
          {f.correction && (
            <ReviewPanel s={s} by={f.correction.requestedBy} ownText="You requested this, so you cannot approve it." onApprove={() => run(rates.approveCorrection(f.id), 'Correction approved — a new version is published')} onReject={() => run(rates.declineCorrection(f.id), 'Correction declined')}>
              <FieldGrid
                columns={3}
                fields={[
                  ['Published → corrected', <b>{fVal(f.value, t.dp)} → {fVal(f.correction.value, t.dp)}</b>],
                  ['Reason', f.correction.reason, { span: 2 }],
                ]}
              />
              <p className="rte-label">What used this fixing</p>
              <ul className="rte-bullets">{impactOf(f.inst).map((x) => <li key={x}>{x}</li>)}</ul>
            </ReviewPanel>
          )}
          <FieldGrid
            columns={3}
            fields={[
              ['Collected', f.at ? `${fDay(f.at.slice(0, 10))} ${f.at.slice(11)}` : '—'],
              ['Published', f.publishedAt ? `${fDay(f.publishedAt.slice(0, 10))} ${f.publishedAt.slice(11)}` : '—'],
              ['By', f.by ?? '—'],
            ]}
          />
        </div>
      )}
      {f && modal === 'manual' && <ManualModal open onClose={() => setModal(null)} s={s} inst={f.inst} fixingId={f.id} />}
      {f && modal === 'correct' && <CorrectionModal open onClose={() => setModal(null)} s={s} f={f} />}
    </Drawer>
  );
}
