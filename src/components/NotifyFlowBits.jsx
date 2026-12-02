import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Download, FileText, MoreVertical, RotateCcw, X } from 'lucide-react';
import Button from './Button.jsx';
import Drawer from './Drawer.jsx';
import Menu from './Menu.jsx';
import Modal from './Modal.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import SelectField from './SelectField.jsx';
import StatusPill from './StatusPill.jsx';
import TextField from './TextField.jsx';
import { useToast } from './Toast.jsx';
import { CH_PASTEL, MessagePreview } from './NotifyShared.jsx';
import { CHANNELS, TEMPLATE_CHANNELS, channelLabel } from '../data/notifications/config.js';
import { findAdvice } from '../data/notifications/types.js';
import { fillText } from '../data/notifications/richtext.js';
import { REASONS, STATE_TONE, dealData, dealOf, grouped, notifyActions, plain, useNotify } from '../data/notifications/store.js';
import '../pages/NotifyTemplates.css';
import '../pages/NotifyFlow.css';

/* Notifications: the pieces its day-to-day screens share (message log, adhoc, reminders, campaigns). */

export const StateTag = ({ state, label }) => <StatusPill tone={STATE_TONE[state] ?? 'slate'} label={label ?? state} />;
export const Two = ({ main, sub, mono }) => (
  <span className="nfl-two">
    <b className={mono ? 'nfl-mono' : undefined}>{main}</b>
    {sub && <small>{sub}</small>}
  </span>
);
export const sn = { key: 'sn', header: 'S/N', width: 56, render: (_r, i) => <span className="muted num">{i + 1}</span> };
export const rowMenu = (labelOf, itemsOf) => ({
  key: 'actions',
  header: <span className="sr-only">Actions</span>,
  width: 36,
  align: 'right',
  render: (r) => (
    <span onClick={(e) => e.stopPropagation()}>
      <Menu label={`Actions for ${labelOf(r)}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsOf(r).filter(Boolean)} />
    </span>
  ),
});
export function useResult() {
  const toast = useToast();
  return (res, ok) => {
    if (res?.error) toast(res.error, { tone: 'warning' });
    else if (ok) toast(ok);
    return !res?.error;
  };
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const fDay = (d) => (d ? `${d.slice(8, 10)} ${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : '—');
export const fWeek = (d) => (d ? `${DOW[new Date(`${d}T00:00:00Z`).getUTCDay()]} ${fDay(d)}` : '—');
export const dayName = (d) => DOW[new Date(`${d}T00:00:00Z`).getUTCDay()];
export const fTime = (t) => `${Number(t.slice(0, 2)) % 12 || 12}:${t.slice(3, 5)} ${Number(t.slice(0, 2)) < 12 ? 'AM' : 'PM'}`;
export function fStamp(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()}, ${fTime(`${p(d.getHours())}:${p(d.getMinutes())}`)}`;
}

// a segmented choice with its label above it
export function Choice({ label, required, ...props }) {
  return (
    <div className="field nfl-choice">
      <span className="field__label">
        {label}
        {required && <span className="field__req">*</span>}
      </span>
      <SegmentedControl label={label} {...props} />
    </div>
  );
}
// tick tiles: delivery methods, offsets, attachments…
export function Tiles({ label, required, options, value, onChange, error, single = false }) {
  const toggle = (v) => onChange(single ? v : value.includes(v) ? value.filter((x) => x !== v) : options.map((o) => o.value).filter((x) => x === v || value.includes(x)));
  return (
    <div className={`field nfl-full${error ? ' field--error' : ''}`} role="group" aria-label={label}>
      {label && (
        <span className="field__label">
          {label}
          {required && <span className="field__req">*</span>}
        </span>
      )}
      <div className="nfl-tiles">
        {options.map((o) => {
          const on = single ? value === o.value : value.includes(o.value);
          const Icon = o.icon;
          return (
            <button key={o.value} type="button" role={single ? 'radio' : 'checkbox'} aria-checked={on} className={`nfl-tile${on ? ' is-on' : ''}`} onClick={() => toggle(o.value)}>
              <i className={single ? 'is-round' : undefined}>{on && <Check size={11} strokeWidth={3} />}</i>
              {Icon && <Icon size={15} strokeWidth={1.9} />}
              {o.label}
              {o.dot && <em title="Changes on approval" />}
            </button>
          );
        })}
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}
export const methodOptions = (list = TEMPLATE_CHANNELS) => list.map((value) => ({ value, label: channelLabel(value), icon: CHANNELS[value].icon }));

/* ---------- a logged message as it was sent ---------- */
export function messageTemplate(s, m) {
  const t = m.type ? s.templates.find((x) => x.code === m.type) : null;
  const type = m.type ? s.types.find((x) => x.code === m.type) : null;
  const name = type?.description ?? m.label ?? 'Message';
  const v = t?.variants?.[m.method];
  const data = dealData(t?.trigger, dealOf(m.ref));
  if (m.body || !v) {
    const body = m.body ?? `<p>${name} for ${m.ref}.</p>`;
    const subject = m.subject ?? name;
    return { t: { name, trigger: t?.trigger, category: t?.category, variants: { [m.method]: { subject, title: subject, body, delivery: m.dispatch } } }, data, subject, name };
  }
  return { t: { ...t, name }, data, subject: m.subject ?? (v.subject || v.title ? fillText(v.subject ?? v.title, data) : name), name };
}
export const subjectOf = (s, m) => messageTemplate(s, m).subject;
export const nameOf = (s, m) => messageTemplate(s, m).name;
export function attachmentsOf(s, m) {
  if (!['EMAIL', 'PRINT'].includes(m.method)) return [];
  const codes = m.attachments ?? s.types.find((x) => x.code === m.type)?.advices ?? [];
  return codes.map((c) => findAdvice(c)).filter(Boolean);
}

/* ---------- attachments: file cards; View opens the advice on the letterhead ---------- */
export function Attachments({ list, m }) {
  const s = useNotify();
  const [open, setOpen] = useState(null);
  if (!list.length) return null;
  const deal = dealOf(m.ref);
  const body = (a) => `<h2>${a.name}</h2><p>${a.description}.</p><table><tbody><tr><th>Reference</th><td>${m.ref}</td></tr><tr><th>Counterparty</th><td>${m.org}</td></tr>${deal ? `<tr><th>Amount</th><td>${deal.amount}</td></tr>` : ''}</tbody></table>`;
  const download = (a) => {
    const url = URL.createObjectURL(new Blob([`<!doctype html><meta charset="utf-8"><title>${a.code}</title><body style="font-family:sans-serif">${body(a)}</body>`], { type: 'text/html' }));
    Object.assign(document.createElement('a'), { href: url, download: `${a.code}.html` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className="nfl-block">
      <h3>Attachments</h3>
      <div className="nfl-files">
        {list.map((a, i) => (
          <button key={a.code} type="button" onClick={() => setOpen(a)}>
            <FileText size={18} />
            <span className="nfl-two">
              <b>{a.code}.pdf</b>
              <small>{`${a.name} · ${84 + i * 23} KB`}</small>
            </span>
            <em>View</em>
          </button>
        ))}
      </div>
      <Modal
        open={Boolean(open)}
        size="lg"
        title={open?.name}
        onClose={() => setOpen(null)}
        actions={
          <>
            <Button block={false} variant="neutral" onClick={() => setOpen(null)}>
              Close
            </Button>
            <Button block={false} onClick={() => download(open)}>
              <Download size={15} />
              Download
            </Button>
          </>
        }
      >
        {open && <MessagePreview channel="PRINT" brand={s.brand} data={{ 'counterparty.name': m.org }} template={{ name: open.name, variants: { PRINT: { subject: open.name, body: body(open), delivery: 'DISPATCH' } } }} />}
      </Modal>
    </section>
  );
}

/* ---------- one notification, from the right: a tab per channel. `adhoc`: the adhoc list's resend rules ---------- */
export function MessageDrawer({ nid, start, adhoc = false, onClose }) {
  const s = useNotify();
  const result = useResult();
  const n = useMemo(() => grouped(s.log).find((x) => x.id === nid), [s.log, nid]);
  const [tab, setTab] = useState(start);
  const [to, setTo] = useState('');
  const [ask, setAsk] = useState(null); // adhoc: 'recipient' | 'again'
  const [why, setWhy] = useState(REASONS[0]);
  if (!n) return null;
  const m = n.ms.find((x) => x.id === tab) ?? n.ms.find((x) => x.method === tab) ?? n.first;
  const { t, data, name } = messageTemplate(s, m);
  const files = attachmentsOf(s, m);
  const print = m.method === 'PRINT';
  const send = (opts, ok) => {
    if (!result(notifyActions.resendMessage(m.id, opts), ok)) return;
    setTo('');
    setAsk(null);
  };
  const footer = adhoc ? (
    <div className="nfl-foot">
      <Button block={false} variant="outline" onClick={onClose}>
        Close
      </Button>
      {m.status === 'Failed' && m.method !== 'INAPP' && (
        <Button block={false} variant="outline" onClick={() => setAsk('recipient')}>
          Change recipient and resend
        </Button>
      )}
      {m.status === 'Failed' && <Button block={false} onClick={() => send({}, 'Resent')}>Resend</Button>}
      {m.status === 'Delivered' && <Button block={false} onClick={() => setAsk('again')}>Send again</Button>}
      {m.status === 'Printed' && <Button block={false} onClick={() => send({}, 'Printed again')}>Print again</Button>}
    </div>
  ) : (
    <div className="nfl-foot">
      <Button block={false} variant="outline" onClick={onClose}>
        Close
      </Button>
      <Button block={false} onClick={() => send({ to }, 'Resent')}>
        <RotateCcw size={15} />
        Resend by {channelLabel(m.method)}
      </Button>
    </div>
  );
  return (
    <Drawer open onClose={onClose} title={name} subtitle={`${m.ref} · ${fStamp(m.sentAt)}`} className="nfl-drawer" footer={footer}>
      <div className="nfl-body">
        {n.ms.length > 1 && (
          <div className="nfl-chtabs" role="tablist" aria-label="Channel">
            {n.ms.map((x) => {
              const Icon = CHANNELS[x.method].icon;
              return (
                <button key={x.id} type="button" role="tab" aria-selected={x.id === m.id} className={x.id === m.id ? 'is-on' : undefined} onClick={() => (setTab(x.id), setTo(''))}>
                  <Icon size={14} />
                  {channelLabel(x.method)}
                  <i className={`is-${STATE_TONE[x.status]}`} title={x.status} />
                </button>
              );
            })}
          </div>
        )}
        <dl className="nfl-facts">
          <div>
            <dt>{print ? 'Printed at' : 'Sent to'}</dt>
            <dd>
              {m.to}
              <small>{m.who}</small>
            </dd>
          </div>
          <div>
            <dt>State</dt>
            <dd>
              <StateTag state={m.status} />
              {m.reason && m.status === 'Failed' && <small>{m.reason}</small>}
            </dd>
          </div>
          <div>
            <dt>Attempts</dt>
            <dd>{m.tries}</dd>
          </div>
          <div>
            <dt>Sent by</dt>
            <dd>{m.sentBy}</dd>
          </div>
        </dl>
        {adhoc && m.status === 'Waiting' && <p className="nfl-note">Still in the queue. It goes out when the step is done.</p>}
        <Attachments list={files} m={m} />
        <section className="nfl-block">
          <h3>The Message as Sent</h3>
          <div className="nfl-stage">
            <MessagePreview template={t} channel={m.method} data={data} brand={s.brand} attachments={files.map((a) => `${a.code}.pdf`)} />
          </div>
        </section>
        <section className="nfl-block">
          <h3>Timeline</h3>
          <ol className="nfl-line">
            <li>
              <b>{m.status === 'Waiting' ? 'Queued' : print ? 'Printed' : 'Sent'}</b>
              <small>{`${fStamp(m.sentAt)} · ${m.sentBy}`}</small>
            </li>
            {m.reason && (
              <li className="is-bad">
                <b>{m.tries > 1 ? `Retries used up after ${m.history.length ? m.tries - m.history.length : m.tries} attempts` : 'Failed'}</b>
                <small>{m.reason}</small>
              </li>
            )}
            {m.history.map((h, i) => (
              <li key={i}>
                <b>{h.action}</b>
                <small>{[fStamp(h.at), h.by, h.to && `to ${h.to}`, h.reason].filter(Boolean).join(' · ')}</small>
              </li>
            ))}
          </ol>
        </section>
        {!adhoc && m.method !== 'INAPP' && <TextField label={print ? 'Resend to a Different Printer' : `Resend to a Different ${m.method === 'EMAIL' ? 'Address' : 'Phone'}`} value={to} placeholder={m.to} onChange={(e) => setTo(e.target.value)} />}
      </div>
      <Modal
        open={Boolean(ask)}
        size="md"
        title={ask === 'again' ? 'Send this message again?' : 'Change recipient and resend'}
        onClose={() => setAsk(null)}
        actions={
          <>
            <Button block={false} variant="neutral" onClick={() => setAsk(null)}>
              Cancel
            </Button>
            <Button block={false} disabled={ask === 'again' ? !why.trim() : !to.trim()} onClick={() => send(ask === 'again' ? { reason: why.trim() } : { to }, 'Message sent')}>
              {ask === 'again' ? 'Send again' : 'Resend'}
            </Button>
          </>
        }
      >
        {ask === 'again' ? (
          <div className="nfl-stack">
            <SelectField label="Reason" required options={[...REASONS, { value: 'OTHER', label: 'Another reason' }]} value={REASONS.includes(why) ? why : 'OTHER'} onChange={(e) => setWhy(e.target.value === 'OTHER' ? '' : e.target.value)} />
            {!REASONS.includes(why) && <TextField label="Your Reason" required value={why} onChange={(e) => setWhy(e.target.value)} />}
          </div>
        ) : (
          <TextField label="New Recipient" required value={to} placeholder={m.to} onChange={(e) => setTo(e.target.value)} />
        )}
      </Modal>
    </Drawer>
  );
}

/* ---------- a live preview beside a form ---------- */
export function LivePreview({ title = 'Live Preview', tabs, active, setActive, device, setDevice, children, foot }) {
  return (
    <aside className="ntt-pv" aria-label={title}>
      <div className="ntt-pv__head">
        <b>{title}</b>
        {setDevice && <SegmentedControl label="Device" size="sm" value={device} onChange={setDevice} options={[{ value: 'desktop', label: 'Desktop' }, { value: 'mobile', label: 'Mobile' }]} />}
      </div>
      {tabs?.length > 1 && (
        <div className="ntt-pv__tabs" role="tablist" aria-label="Preview">
          {tabs.map((x) => (
            <button key={x.value} type="button" role="tab" aria-selected={x.value === active} className={`ntt-pv__tab${x.value === active ? ' is-on' : ''}`} onClick={() => setActive(x.value)}>
              {x.label}
            </button>
          ))}
        </div>
      )}
      <div className="ntt-pv__stage">{children}</div>
      {foot}
    </aside>
  );
}
// the head and foot of every full-page form here
export function FormFoot({ back, submitLabel = 'Submit for Approval', disabled }) {
  const navigate = useNavigate();
  return (
    <div className="ntt-foot">
      <Button type="button" variant="outline" block={false} onClick={() => navigate(back)}>
        Cancel
      </Button>
      <Button type="submit" block={false} disabled={disabled}>
        {submitLabel}
      </Button>
    </div>
  );
}
export const Chip = ({ method, ok, onClick }) => {
  const Icon = CHANNELS[method].icon;
  return (
    <button type="button" className={`nfl-chip pastel-${CH_PASTEL[method]} is-${ok}`} onClick={onClick}>
      {ok === 'bad' ? <X size={12} strokeWidth={2.6} /> : ok === 'wait' ? <Icon size={12} /> : <Check size={12} strokeWidth={2.6} />}
      {`${channelLabel(method)} ${ok === 'bad' ? 'failed' : ok === 'wait' ? 'waiting' : method === 'PRINT' ? 'printed' : 'delivered'}`}
    </button>
  );
};
export { plain };
