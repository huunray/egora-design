import { useState } from 'react';
import { CheckCircle2, PauseCircle, XCircle } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import TextAreaField from './TextAreaField.jsx';
import './WorkflowDecision.css';

/**
 * The approver's sticky footer on a workflow review page (deals and batches): Cancel and Pend on the left,
 * Reject and Approve on the right. Approve asks for confirmation only (no note); Reject and Pend need a
 * Reason. Each button can be switched off with a reason shown on hover.
 *
 * subject: what's being decided, e.g. "ZCB2026/0000001"
 * nextQueue: the queue Approve moves it to, or null when Approve is the last step (it activates)
 * blocked: { approve?, reject?, pend? } → why that button is off (falsy = available)
 * onApprove() / onReject(reason) / onPend(reason)
 */
export default function WorkflowDecision({ subject, nextQueue, blocked = {}, onCancel, onApprove, onReject, onPend }) {
  const [asking, setAsking] = useState(null); // 'approve' | 'reject' | 'pend'
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);

  const open = (kind) => {
    setReason('');
    setTried(false);
    setAsking(kind);
  };
  const close = () => setAsking(null);
  const confirm = () => {
    if (asking !== 'approve' && !reason.trim()) return setTried(true);
    if (asking === 'approve') onApprove();
    if (asking === 'reject') onReject(reason.trim());
    if (asking === 'pend') onPend(reason.trim());
    close();
  };

  const COPY = {
    approve: {
      title: `Approve ${subject}?`,
      message: nextQueue ? `It will move to the ${nextQueue} queue. This can’t be undone.` : 'This is the last approval: it will be activated and leave the workflow. This can’t be undone.',
      icon: CheckCircle2,
      tone: 'neutral',
      label: 'Approve',
    },
    reject: { title: `Reject ${subject}?`, message: 'It goes back to the person who submitted it. This can’t be undone.', icon: XCircle, tone: 'danger', label: 'Reject' },
    pend: { title: `Pend ${subject}?`, message: 'It stays in this queue as Pending until it is approved or rejected.', icon: PauseCircle, tone: 'warning', label: 'Pend' },
  };
  const c = asking && COPY[asking];

  return (
    <>
      <div className="wf-bar">
        <div className="wf-bar__side">
          <Button variant="neutral" block={false} onClick={onCancel}>
            Cancel
          </Button>
          <span title={blocked.pend || undefined}>
            <Button variant="outline" block={false} disabled={Boolean(blocked.pend)} onClick={() => open('pend')}>
              Pend
            </Button>
          </span>
        </div>
        <div className="wf-bar__side">
          <span title={blocked.reject || undefined}>
            <Button variant="danger" block={false} disabled={Boolean(blocked.reject)} onClick={() => open('reject')}>
              Reject
            </Button>
          </span>
          <span title={blocked.approve || undefined}>
            <Button block={false} disabled={Boolean(blocked.approve)} onClick={() => open('approve')}>
              Approve
            </Button>
          </span>
        </div>
      </div>

      <Modal
        open={Boolean(asking)}
        onClose={close}
        title={c?.title}
        description={c?.message}
        icon={c?.icon}
        tone={c?.tone}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={close}>
              Back
            </Button>
            <Button variant={asking === 'reject' ? 'danger' : 'primary'} block={false} onClick={confirm}>
              {c?.label}
            </Button>
          </>
        }
      >
        {asking && asking !== 'approve' && (
          <TextAreaField
            label="Reason"
            required
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={tried && !reason.trim() ? 'Enter a reason.' : undefined}
          />
        )}
      </Modal>
    </>
  );
}
