import { useEffect, useState } from 'react';
import { Copy, Info, Undo2 } from 'lucide-react';
import Modal from './Modal.jsx';
import Drawer from './Drawer.jsx';
import Button from './Button.jsx';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import TextAreaField from './TextAreaField.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import { useToast } from './Toast.jsx';
import { GPI_REASONS, RECALL_REASONS, REJECT_REASONS, codeOptions, fmtMoney, fmtStamp } from '../data/messaging/common.js';
import { DEFAULT_LIMITS, LIMIT_FIELDS, gpiActions } from '../data/messaging/gpi.js';
import './GpiDialogs.css';

// ⓘ beside a title or field: a tooltip, never text that pushes the layout
export const Tip = ({ text }) => (
  <span className="gpi-tip" title={text} aria-label={text} role="img">
    <Info size={14} strokeWidth={1.8} />
  </span>
);

const Facts = ({ rows }) => (
  <dl className="gpi-dlg__facts">
    {rows.map(([k, v]) => (
      <div key={k}>
        <dt>{k}</dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
);

/* ---------- Stop and recall / Request return of funds (spec §5.7) ---------- */

export function RecallModal({ payment: p, onClose, onSubmitted }) {
  const credited = gpiActions.recallTitle(p) === 'Request return of funds';
  const dup = Boolean(p.duplicateOf);
  const [reason, setReason] = useState(dup ? 'DUPL' : 'CUST');
  const [note, setNote] = useState(dup ? `Possible duplicate of ${p.duplicateOf.ref}: ${p.duplicateOf.why}.` : 'Customer asked to cancel the payment.');
  const [tried, setTried] = useState(false);
  const errors = { reason: !reason ? 'Choose a reason.' : '', note: reason === 'NARR' && !note.trim() ? 'Explain the reason for the other bank.' : '' };
  const submit = () => {
    setTried(true);
    if (errors.reason || errors.note) return;
    onSubmitted(gpiActions.requestRecall(p.uetr, { reason, note: note.trim() }));
  };
  const title = gpiActions.recallTitle(p);
  return (
    <Modal
      open
      size="md"
      icon={Undo2}
      tone="warning"
      title={
        <span className="gpi-dlg__title">
          {title}
          <Tip text={credited ? 'After credit this is a request: the other bank may need the beneficiary’s consent before it returns the funds.' : 'Before credit the Tracker can stop the payment on its way.'} />
        </span>
      }
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={submit}>
            Submit for Approval
          </Button>
        </>
      }
    >
      <Facts rows={[['Reference', p.ourReference], ['Amount', fmtMoney(p.currency, p.instructedAmount)], ['Beneficiary', p.counterparty]]} />
      <SelectField label="Reason" required options={codeOptions(RECALL_REASONS)} value={reason} error={tried ? errors.reason || undefined : undefined} onChange={(e) => setReason(e.target.value)} />
      <TextAreaField label="Note" required={reason === 'NARR'} rows={3} maxLength={210} value={note} error={tried ? errors.note || undefined : undefined} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

/* ---------- Mark Pending (incoming, with us) ---------- */

export function MarkPendingModal({ payment: p, onClose, onDone }) {
  const [reason, setReason] = useState('G002');
  const [note, setNote] = useState('Funds received; we will credit the customer on the next posting run.');
  const [tried, setTried] = useState(false);
  const send = () => {
    setTried(true);
    if (!note.trim()) return;
    gpiActions.markPending(p.uetr, { reason, note: note.trim() });
    onDone(reason);
  };
  return (
    <Modal
      open
      size="md"
      title={
        <span className="gpi-dlg__title">
          Mark Pending
          <Tip text="Tells the sender why we cannot credit yet. It stops our confirmation countdown. No approval needed." />
        </span>
      }
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={send}>
            Send
          </Button>
        </>
      }
    >
      <Facts rows={[['Reference', p.ourReference], ['Amount', fmtMoney(p.currency, p.instructedAmount)], ['For', p.customer]]} />
      <fieldset className="gpi-radio">
        <legend>Reason *</legend>
        {['G002', 'G003', 'G004'].map((g) => (
          <label key={g} className={reason === g ? 'is-on' : undefined}>
            <input type="radio" name="pending-reason" value={g} checked={reason === g} onChange={() => setReason(g)} />
            <b>{g}</b>
            <span>{GPI_REASONS[g]}</span>
          </label>
        ))}
      </fieldset>
      <TextAreaField label="Note to the sender" required rows={3} maxLength={210} value={note} error={tried && !note.trim() ? 'Write a note for the sender.' : undefined} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

/* ---------- Reject and Return (incoming, with us; approval in My Work) ---------- */

export function RejectReturnModal({ payment: p, onClose, onDone }) {
  const [reason, setReason] = useState('AC04');
  const [note, setNote] = useState('Beneficiary account closed; please confirm new details with the ordering customer.');
  const [tried, setTried] = useState(false);
  const submit = () => {
    setTried(true);
    if (!reason || !note.trim()) return;
    onDone(gpiActions.requestReturn(p.uetr, { reason, note: note.trim() }));
  };
  return (
    <Modal
      open
      size="md"
      tone="danger"
      icon={Undo2}
      title="Reject and Return"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={submit}>
            Submit for Approval
          </Button>
        </>
      }
    >
      <Facts rows={[['Reference', p.ourReference], ['Amount', fmtMoney(p.currency, p.instructedAmount)], ['From', p.counterparty]]} />
      <SelectField label="Reject reason" required options={codeOptions(REJECT_REASONS)} value={reason} error={tried && !reason ? 'Choose a reason.' : undefined} onChange={(e) => setReason(e.target.value)} />
      <TextAreaField label="Note" required rows={3} maxLength={210} value={note} error={tried && !note.trim() ? 'Write a note for the sender.' : undefined} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

/* ---------- an incoming recall: Accept (note optional) / Reject (note required) ---------- */

export function AnswerRecallModal({ recall: r, accept, onClose, onDone }) {
  const [note, setNote] = useState(accept ? 'Funds not yet credited; returning to the sender.' : 'Already credited to our customer; the sender should contact the beneficiary.');
  const [tried, setTried] = useState(false);
  const go = () => {
    setTried(true);
    if (!accept && !note.trim()) return;
    gpiActions.answerIncomingRecall(r.id, accept, note.trim());
    onDone();
  };
  return (
    <Modal
      open
      size="md"
      tone={accept ? 'neutral' : 'danger'}
      title={accept ? 'Accept recall' : 'Reject recall'}
      description={accept ? `The payment becomes Returned: funds go back to ${r.counterpartyBank} by pacs.004.` : undefined}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={go}>
            {accept ? 'Accept' : 'Reject'}
          </Button>
        </>
      }
    >
      <Facts rows={[['Asked by', `${r.counterpartyBank} (${r.counterpartyBic})`], ['Reason', `${r.reason} — ${RECALL_REASONS[r.reason]}`], ['Their note', r.note || '—']]} />
      <TextAreaField label="Note" required={!accept} rows={3} maxLength={210} value={note} error={tried && !accept && !note.trim() ? 'Write why you reject it.' : undefined} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

/* ---------- supervisor: decline with a note ---------- */

export function DeclineModal({ title, onClose, onDecline }) {
  const [note, setNote] = useState('Please check with the customer first.');
  const [tried, setTried] = useState(false);
  return (
    <Modal
      open
      size="md"
      tone="danger"
      title={title}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={() => (setTried(true), note.trim() && onDecline(note.trim()))}>
            Decline
          </Button>
        </>
      }
    >
      <TextAreaField label="Reason" required rows={3} maxLength={210} value={note} error={tried && !note.trim() ? 'Write the reason.' : undefined} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

/* ---------- Change Limits (right-side panel) ---------- */

export function LimitsDrawer({ open, limits, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState(limits);
  useEffect(() => setForm(limits), [limits, open]);
  const valid = LIMIT_FIELDS.every((f) => Number(form[f.key]) > 0);
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <span className="gpi-dlg__title">
          Change Limits
          <Tip text="In production these limits should be per corridor and currency, in business hours, with maker-checker in Administration." />
        </span>
      }
      footer={
        <div className="gpi-drawer-foot">
          <Button variant="neutral" block={false} onClick={() => setForm({ ...DEFAULT_LIMITS })}>
            Defaults
          </Button>
          <Button
            block={false}
            disabled={!valid}
            onClick={() => {
              gpiActions.setLimits(Object.fromEntries(LIMIT_FIELDS.map((f) => [f.key, Number(form[f.key])])));
              toast('The alerts now use the new limits.', { title: 'Limits saved' });
              onClose();
            }}
          >
            Save
          </Button>
        </div>
      }
    >
      <div className="gpi-limits">
        {LIMIT_FIELDS.map((f) => (
          <div key={f.key} className="gpi-limits__row">
            <TextField
              label={
                <span className="gpi-dlg__title">
                  {f.label}
                  <Tip text={f.tip} />
                </span>
              }
              type="number"
              min="1"
              required
              value={form[f.key]}
              error={Number(form[f.key]) > 0 ? undefined : 'Enter a number above 0.'}
              onChange={(e) => setForm((x) => ({ ...x, [f.key]: e.target.value }))}
            />
            <span className="gpi-limits__unit">{f.unit}</span>
          </div>
        ))}
      </div>
    </Drawer>
  );
}

/* ---------- a SWIFT message behind a payment: Readable / Raw (Copy) ---------- */

export function SwiftDocDrawer({ doc, onClose }) {
  const toast = useToast();
  const [view, setView] = useState('readable');
  useEffect(() => setView('readable'), [doc?.id]);
  return (
    <Drawer
      open={Boolean(doc)}
      onClose={onClose}
      title={doc ? `${doc.type} · ${doc.name}` : ''}
      subtitle={doc ? `${doc.direction} · ${fmtStamp(doc.at)}${doc.mx ? ' · simplified MX preview' : ''}` : ''}
      footer={
        doc && (
          <div className="gpi-drawer-foot">
            <Button variant="neutral" block={false} onClick={onClose}>
              Back
            </Button>
            <Button block={false} onClick={() => (navigator.clipboard?.writeText(doc.raw), toast('Raw message copied'))}>
              <Copy size={15} />
              Copy
            </Button>
          </div>
        )
      }
    >
      {doc && (
        <div className="gpi-doc">
          <SegmentedControl label="Message view" size="sm" options={[{ value: 'readable', label: 'Readable' }, { value: 'raw', label: 'Raw' }]} value={view} onChange={setView} />
          {view === 'readable' ? (
            <dl className="gpi-doc__fields">
              {doc.readable.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <pre className="gpi-doc__raw">{doc.raw}</pre>
          )}
        </div>
      )}
    </Drawer>
  );
}
