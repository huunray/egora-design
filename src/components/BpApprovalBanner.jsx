import { useState } from 'react';
import { ArrowRight, CalendarClock, Check, FileClock, Pencil, Send, Trash2, XCircle } from 'lucide-react';
import Callout from './Callout.jsx';
import Button from './Button.jsx';
import Modal from './Modal.jsx';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import { useToast } from './Toast.jsx';
import { BP_KIND_INFO, approveBpItem, discardBpDraft, isOwnChange, rejectBpItem } from '../data/bpLibrary.js';
import { formatDateTime, todayIso } from '../utils/format.js';
import './ApprovalBanner.css';

const dmy = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');

/**
 * The banners of a Business Process library item (spec §3.7):
 * - Pending approval (amber): New {thing} · New version of the {thing} · Deactivation · Reactivation, with Approve
 *   (a change to a live item opens the go-live dialog) and Reject (reason required). The maker can't approve.
 * - Rejected (red): the reason, with Edit and resubmit.
 * - Approved and waiting for its date (blue).
 * - A draft of version N is saved (blue): Discard draft · Continue editing.
 */
export default function BpApprovalBanner({ kind, item, onEdit }) {
  const toast = useToast();
  const [dialog, setDialog] = useState(null); // 'approve' | 'reject'
  const [reason, setReason] = useState('');
  const [when, setWhen] = useState('now');
  const [date, setDate] = useState('');
  const [comment, setComment] = useState('');
  const thing = BP_KIND_INFO[kind].thing;
  const { pending, rejection, scheduled, draft } = item;
  const close = () => {
    setDialog(null);
    setReason('');
    setWhen('now');
    setDate('');
    setComment('');
  };

  const banners = [];

  if (pending) {
    const own = isOwnChange(item);
    const title = { create: `New ${thing}`, edit: `New version of the ${thing}`, deactivate: 'Deactivation', reactivate: 'Reactivation' }[pending.type];
    const approve = () => {
      if (pending.type === 'edit') return setDialog('approve');
      approveBpItem(kind, item.id);
      toast(pending.type === 'create' ? `${item.name} approved. It can now be used` : pending.type === 'deactivate' ? `${item.name} deactivated` : `${item.name} reactivated`);
    };
    banners.push(
      <Callout
        key="pending"
        tone="warning"
        icon={Send}
        title={`${title} pending approval`}
        actions={
          own ? (
            <span className="approval__own">You can’t approve your own change</span>
          ) : (
            <>
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => setDialog('reject')}>
                <XCircle size={14} />
                Reject
              </Button>
              <Button block={false} className="btn--sm" onClick={approve}>
                <Check size={14} />
                Approve
              </Button>
            </>
          )
        }
      >
        Submitted by {pending.by} on {formatDateTime(pending.at)}.
        {pending.type === 'edit' && ` Version ${item.version} keeps running until version ${pending.version ?? item.version + 1} is approved.`}
        {pending.type === 'create' && ' It can’t be used until a second person approves it.'}
        {pending.type === 'edit' && pending.changes?.length > 0 && (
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
    );
  }

  if (!pending && rejection) {
    const canResubmit = rejection.type === 'create' || rejection.type === 'edit';
    banners.push(
      <Callout
        key="rejected"
        tone="danger"
        title="Rejected"
        actions={
          canResubmit &&
          onEdit && (
            <Button variant="neutral" block={false} className="btn--sm" onClick={onEdit}>
              <Pencil size={14} />
              Edit and resubmit
            </Button>
          )
        }
      >
        {rejection.by} rejected {rejection.type === 'deactivate' ? 'the deactivation' : rejection.type === 'reactivate' ? 'the reactivation' : 'this'} on {formatDateTime(rejection.at)}: “{rejection.reason}”
      </Callout>
    );
  }

  if (scheduled) {
    banners.push(
      <Callout key="scheduled" tone="info" icon={CalendarClock} title="Approved and waiting for its date">
        Version {scheduled.version} goes live on {dmy(scheduled.goLive)}. Version {item.version} keeps running until then.
      </Callout>
    );
  }

  if (draft && !pending && !rejection) {
    banners.push(
      <Callout
        key="draft"
        tone="info"
        icon={FileClock}
        title={`A draft of version ${draft.version} is saved`}
        actions={
          <>
            <Button
              variant="neutral"
              block={false}
              className="btn--sm"
              onClick={() => {
                discardBpDraft(kind, item.id);
                toast(`Draft of version ${draft.version} discarded`);
              }}
            >
              <Trash2 size={14} />
              Discard draft
            </Button>
            {onEdit && (
              <Button block={false} className="btn--sm" onClick={onEdit}>
                <Pencil size={14} />
                Continue editing
              </Button>
            )}
          </>
        }
      >
        Saved by {draft.by} on {formatDateTime(draft.at)}. Version {item.version} is still the one in use.
      </Callout>
    );
  }

  const future = when === 'date';
  const dateOk = !future || (date && date > todayIso());

  return (
    <>
      {banners}

      <Modal
        open={dialog === 'approve'}
        onClose={close}
        icon={Check}
        title={`Approve version ${pending?.version ?? item.version + 1} of ${item.name}?`}
        description="Choose when the new version goes live. Until then the previous version keeps running."
        actions={
          <>
            <Button variant="neutral" block={false} onClick={close}>
              Cancel
            </Button>
            <Button
              block={false}
              disabled={!dateOk}
              onClick={() => {
                approveBpItem(kind, item.id, { goLive: future ? date : null, comment });
                toast(future ? `Approved. ${item.name} changes on ${dmy(date)}` : `Changes to ${item.name} approved`);
                close();
              }}
            >
              Approve
            </Button>
          </>
        }
      >
        <div className="bp-dialog-fields">
          <span className="field__label">When it goes live</span>
          <SegmentedControl
            size="sm"
            label="When it goes live"
            options={[
              { value: 'now', label: 'As soon as it is approved' },
              { value: 'date', label: 'On a date' },
            ]}
            value={when}
            onChange={setWhen}
          />
          {future && <TextField label="Go-live date" type="date" required min={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} error={date && date <= todayIso() ? 'Choose a date after today' : undefined} />}
          <TextAreaField label="Comment" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
        </div>
      </Modal>

      <Modal
        open={dialog === 'reject'}
        onClose={close}
        icon={XCircle}
        tone="danger"
        title={`Reject the change to ${item.name}?`}
        description="Tell the maker why, so they can fix it and resubmit."
        actions={
          <>
            <Button variant="neutral" block={false} onClick={close}>
              Cancel
            </Button>
            <Button
              variant="danger"
              block={false}
              disabled={!reason.trim()}
              onClick={() => {
                rejectBpItem(kind, item.id, reason.trim());
                toast(`Change to ${item.name} rejected`);
                close();
              }}
            >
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
