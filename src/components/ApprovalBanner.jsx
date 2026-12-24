import { useCallback, useState } from 'react';
import { ArrowRight, Check, Pencil, Send, XCircle } from 'lucide-react';
import Callout from './Callout.jsx';
import Button from './Button.jsx';
import Modal from './Modal.jsx';
import TextAreaField from './TextAreaField.jsx';
import { useToast } from './Toast.jsx';
import { CURRENT_USER } from '../data/mockData.js';
import { formatDateTime } from '../utils/format.js';
import './ApprovalBanner.css';

/**
 * Maker-checker banner for a record from an approval store.
 * - Pending: what's waiting, who submitted it, and Approve / Reject (reject needs a reason).
 *   The maker can't approve their own change.
 * - Rejected: the reason, with "Edit and resubmit".
 * `subject` names the record type ("country", "currency"); `deactivateNote` explains a deactivation;
 * `label` replaces "Changes" for an edit (e.g. "Authority changes"). A deactivation that retires the record reads "Recycle".
 */
export default function ApprovalBanner({ record, name, subject, store, editTo, onEdit, deactivateNote, label }) {
  const toast = useToast();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const closeReject = useCallback(() => {
    setRejecting(false);
    setReason('');
  }, []);

  const { pending } = record;
  const rejection = record.status === 'Rejected' && record.activity.find((a) => a.action === 'Rejected');
  if (!pending && !rejection) return null;

  if (rejection) {
    return (
      <Callout
        tone="danger"
        title="Rejected"
        actions={
          editTo && (
            <Button variant="neutral" block={false} onClick={onEdit}>
              <Pencil size={15} />
              Edit and resubmit
            </Button>
          )
        }
      >
        {rejection.by} rejected this on {formatDateTime(rejection.at)}: “{rejection.note}”
      </Callout>
    );
  }

  const recycle = pending.type === 'deactivate' && pending.values?.retired === true;
  const what = { create: `New ${subject}`, edit: label ?? 'Changes', deactivate: recycle ? 'Recycle' : 'Deactivation', activate: 'Activation' }[pending.type];
  const own = pending.by === CURRENT_USER.name;

  const approve = () => {
    store.approve(record.id);
    toast(
      pending.type === 'deactivate' ? `“${name}” ${recycle ? 'recycled' : 'deactivated'}` : pending.type === 'activate' ? `“${name}” activated` : pending.type === 'edit' ? `Changes to “${name}” approved` : `“${name}” approved`
    );
  };

  const reject = () => {
    store.reject(record.id, reason.trim());
    toast(`${what} for “${name}” rejected`);
    closeReject();
  };

  return (
    <>
      <Callout
        tone="warning"
        icon={Send}
        title={`${what} pending approval`}
        actions={
          own ? (
            <span className="approval__own">You can’t approve your own change</span>
          ) : (
            <>
              <Button variant="neutral" block={false} onClick={() => setRejecting(true)}>
                <XCircle size={15} />
                Reject
              </Button>
              <Button block={false} onClick={approve}>
                <Check size={15} />
                Approve
              </Button>
            </>
          )
        }
      >
        Submitted by {pending.by} on {formatDateTime(pending.at)}.
        {pending.type === 'deactivate' && deactivateNote && ` ${deactivateNote}`}
        {pending.type === 'create' && ` It can’t be used until a second user approves it.`}
        {own && ' Waiting for another user to approve.'}
        {pending.changes?.length > 0 && pending.type === 'edit' && (
          <ul className="approval__changes">
            {pending.changes.map((c) => (
              <li key={c.field}>
                <b>{c.field}:</b>
                <span className="approval__from">{c.from}</span>
                <ArrowRight size={12} />
                <span className="approval__to">{c.to}</span>
              </li>
            ))}
          </ul>
        )}
      </Callout>

      <Modal
        open={rejecting}
        onClose={closeReject}
        icon={XCircle}
        tone="danger"
        title={`Reject ${what.toLowerCase()} for ${name}?`}
        description="Tell the maker why, so they can fix it and resubmit."
        actions={
          <>
            <Button variant="neutral" block={false} onClick={closeReject}>
              Cancel
            </Button>
            <Button variant="danger" block={false} disabled={!reason.trim()} onClick={reject}>
              Reject
            </Button>
          </>
        }
      >
        <TextAreaField label="Reason" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What needs to change?" />
      </Modal>
    </>
  );
}
