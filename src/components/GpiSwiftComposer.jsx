import { useMemo, useState } from 'react';
import { Copy, Eye, Maximize2, Send, Sparkles } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import { useToast } from './Toast.jsx';
import { QUERY_TYPES } from '../data/messaging/common.js';
import { SHOW_FIELD_HELP, SHOW_QUICK_PHRASES, buildQuery, defaultQueryType, defaultTarget, gpiActions, prefillText, queryTargets } from '../data/messaging/gpi.js';
import './GpiSwiftComposer.css';
import { Select } from './Dropdown.jsx';

// switched off (spec §17): the quick phrases above the message
const QUICK_PHRASES = ['Please advise status', 'Please confirm credit date', 'Please return the funds', 'Please confirm receipt of cover'];

/**
 * The Activity panel's SWIFT tab on a gpi payment (spec §5.6 item 7): To (any bank on the route except us),
 * Send as (camt.110 / MT 199 / MT 999), the message with Pre-fill and Expand, Preview (Readable / Raw with Copy)
 * and Send. No approval: queries move no money. The sent message also goes into Outgoing Messages.
 */
export default function GpiSwiftComposer({ payment: p }) {
  const toast = useToast();
  const [bic, setBic] = useState(() => defaultTarget(p));
  const [type, setType] = useState(() => defaultQueryType(p));
  const [text, setText] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [preview, setPreview] = useState(false);
  const [view, setView] = useState('readable');
  const q = useMemo(() => buildQuery(p, { bic, type, text: text || '…' }), [p, bic, type, text]);
  const targets = queryTargets(p);

  const send = () => {
    if (!text.trim()) return;
    gpiActions.sendQuery(p.uetr, { toBic: q.to.bic, toBank: q.to.bank, type, text: text.trim(), raw: buildQuery(p, { bic, type, text: text.trim() }).raw, through: q.through ? `${q.through.bank} (${q.through.bic})` : '' });
    toast(`Sent to ${q.to.bank}. It is also in Outgoing Messages.`, { title: 'SWIFT sent' });
    setText('');
    setPreview(false);
  };

  return (
    <div className="act-compose__box gpi-swift">
      <label className="gpi-swift__row">
        <span>To</span>
        <Select value={bic} onChange={(e) => setBic(e.target.value)} aria-label="To">
          {targets.map((h) => (
            <option key={h.bic} value={h.bic}>
              {h.bank} ({h.bic})
            </option>
          ))}
        </Select>
      </label>
      {SHOW_FIELD_HELP && <small className="gpi-swift__help">Default is the bank that has the payment now.</small>}
      <label className="gpi-swift__row">
        <span>Send as</span>
        <Select value={type} onChange={(e) => setType(e.target.value)} aria-label="Send as">
          {QUERY_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </Select>
      </label>
      {SHOW_FIELD_HELP && <small className="gpi-swift__help">camt.110 goes through Swift Case Management.</small>}
      {q.through && <p className="gpi-swift__note">We are not next to {q.to.bank}: this MT goes through {q.through.bank} (“PLEASE PASS TO …”).</p>}
      {SHOW_QUICK_PHRASES && (
        <div className="gpi-swift__phrases">
          {QUICK_PHRASES.map((ph) => (
            <button key={ph} type="button" onClick={() => setText((t) => `${t}${t ? ' ' : ''}${ph}.`)}>
              {ph}
            </button>
          ))}
        </div>
      )}
      <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write the query" aria-label="Message" />
      <div className="gpi-swift__bar">
        <button type="button" className="gpi-swift__tool" onClick={() => setText(prefillText(p, bic))} title="Pre-fill a message for this payment and bank">
          <Sparkles size={13} />
          Pre-fill
        </button>
        <button type="button" className="gpi-swift__tool" onClick={() => setExpanded(true)} title="Write in a larger box">
          <Maximize2 size={13} />
          Expand
        </button>
        <button type="button" className="gpi-swift__tool" disabled={!text.trim()} onClick={() => setPreview((v) => !v)}>
          <Eye size={13} />
          Preview
        </button>
        <button type="button" className="act-mail-send" disabled={!text.trim()} onClick={send}>
          <Send size={13} />
          Send
        </button>
      </div>
      {preview && text.trim() && (
        <div className="gpi-swift__preview">
          <SegmentedControl label="Preview view" size="sm" options={[{ value: 'readable', label: 'Readable' }, { value: 'raw', label: 'Raw' }]} value={view} onChange={setView} />
          {view === 'readable' ? (
            <dl>
              {q.readable.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <>
              <pre>{q.raw}</pre>
              <button type="button" className="gpi-swift__tool" onClick={() => (navigator.clipboard?.writeText(q.raw), toast('Raw message copied'))}>
                <Copy size={13} />
                Copy
              </button>
            </>
          )}
          {q.problems.map((x) => (
            <p key={x} className="gpi-swift__note">
              {x}
            </p>
          ))}
        </div>
      )}
      <Modal
        open={expanded}
        size="lg"
        title={`SWIFT to ${q.to.bank}`}
        onClose={() => setExpanded(false)}
        actions={
          <>
            <span className="gpi-swift__count">{text.length} characters</span>
            <Button block={false} onClick={() => setExpanded(false)}>
              Done
            </Button>
          </>
        }
      >
        <textarea className="gpi-swift__big" rows={16} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write the query" aria-label="Message" autoFocus />
      </Modal>
    </div>
  );
}
