import { useCallback, useState } from 'react';
import { ArrowRight, Check, Send, XCircle } from 'lucide-react';
import Callout from './Callout.jsx';
import Button from './Button.jsx';
import Modal from './Modal.jsx';
import TextAreaField from './TextAreaField.jsx';
import SelectField from './SelectField.jsx';
import StatusPill from './StatusPill.jsx';
import { useToast } from './Toast.jsx';
import { ROLES, canApproveConfig, dateTime, isReadOnly, useAccounting } from '../data/accounting.js';

/* Shared pieces of the Accounting module (Configuration › Accounting). */


// One status only: while a change is waiting (or was turned down) that's what shows, otherwise the lifecycle status
export function AccStatus({ status, approval }) {
  const shown = approval && approval !== 'Approved' ? approval : status;
  return shown ? <StatusPill status={shown} /> : null;
}

// Polarity of an event amount: + positive, − negative
export const Polarity = ({ value }) => <span className={`acc-pol${value === '−' ? ' is-neg' : ''}`}>{value === '−' ? '− Negative' : '+ Positive'}</span>;

/**
 * Maker-checker banner for an accounting record waiting for a second person (four-eyes).
 * The Accounting Supervisor approves or rejects; the maker can't approve their own change (ACC-010).
 * pending: { type, by, at, changes? }   onApprove / onReject(reason) return { ok, error }
 */
export function AccApprovalBanner({ subject, name, pending, rejected, onApprove, onReject, note }) {
  const toast = useToast();
  const { role } = useAccounting();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const close = useCallback(() => {
    setRejecting(false);
    setReason('');
  }, []);
  if (rejected)
    return (
      <Callout tone="danger" title="Rejected">
        {rejected.by} rejected this on {dateTime(rejected.at)}: “{rejected.note}”. Edit it and save to resubmit.
      </Callout>
    );
  if (!pending) return null;
  const me = ROLES[role].name;
  const own = pending.by === me;
  const what = pending.type === 'create' ? `New ${subject}` : pending.type === 'submit' ? `${subject[0].toUpperCase()}${subject.slice(1)}` : 'Changes';
  const run = (fn, done) => {
    const r = fn();
    if (r?.ok === false) return toast(r.error, { tone: 'warning' });
    toast(done);
  };
  return (
    <>
      <Callout
        tone="warning"
        icon={Send}
        title={`${what} pending approval`}
        actions={
          canApproveConfig(role) && !own ? (
            <>
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => setRejecting(true)}>
                <XCircle size={14} />
                Reject
              </Button>
              <Button block={false} className="btn--sm" onClick={() => run(onApprove, `${name} approved.`)}>
                <Check size={14} />
                Approve
              </Button>
            </>
          ) : (
            <span className="acc-waiting">{own ? 'You can’t approve your own change (ACC-010)' : isReadOnly(role) ? 'Read-only' : 'Waiting for the Accounting Supervisor'}</span>
          )
        }
      >
        Submitted by {pending.by} on {dateTime(pending.at)}.{note ? ` ${note}` : ''}
        {pending.type === 'create' && ' It can’t be used until a different user approves it.'}
        {pending.changes?.length > 0 && (
          <ul className="acc-changes">
            {pending.changes.map((c) => (
              <li key={c.field}>
                <b>{c.field}:</b>
                <span className="acc-changes__from">{c.before ?? c.from}</span>
                <ArrowRight size={12} />
                <span className="acc-changes__to">{c.after ?? c.to}</span>
              </li>
            ))}
          </ul>
        )}
      </Callout>
      <ReasonModal
        open={rejecting}
        onClose={close}
        icon={XCircle}
        tone="danger"
        title={`Reject ${what.toLowerCase()} for ${name}?`}
        description="Tell the maker why, so they can fix it and resubmit."
        confirmLabel="Reject"
        value={reason}
        onChange={setReason}
        onConfirm={() => {
          run(() => onReject(reason.trim()), `${what} for ${name} rejected.`);
          close();
        }}
      />
    </>
  );
}

/**
 * Dialog that needs a reason before it can go ahead: free text, or a reason code when `codes` is given.
 */
export function ReasonModal({ open, onClose, title, description, icon, tone = 'warning', confirmLabel = 'Confirm', label = 'Reason', codes, value, onChange, onConfirm, children, confirmTone }) {
  const [tried, setTried] = useState(false);
  const empty = !String(value ?? '').trim();
  const shut = () => {
    setTried(false);
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={shut}
      icon={icon}
      tone={tone}
      title={title}
      description={description}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={shut}>
            Cancel
          </Button>
          <Button
            variant={confirmTone ?? (tone === 'danger' ? 'danger' : 'primary')}
            block={false}
            onClick={() => {
              setTried(true);
              if (empty) return;
              setTried(false);
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {codes ? (
        <SelectField label={label} required value={value} placeholder="Select a reason code" options={codes.map((c) => ({ value: c, label: c }))} onChange={(e) => onChange(e.target.value)} error={tried && empty ? `Choose a ${label.toLowerCase()}.` : undefined} />
      ) : (
        <TextAreaField label={label} required rows={3} value={value} onChange={(e) => onChange(e.target.value)} error={tried && empty ? `Enter a ${label.toLowerCase()}.` : undefined} />
      )}
    </Modal>
  );
}
