import { Fragment, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock3, Code2, FileText, Mail, Send, Workflow } from 'lucide-react';
import Drawer from './Drawer.jsx';
import StatusPill from './StatusPill.jsx';
import { Sec } from './ServiceDrawer.jsx';
import { formatAmount } from '../data/deals.js';
import { formatDate, formatDateTime, timeAgo } from '../utils/format.js';
import { dealMessages } from '../data/dealTabs.js';
import './ServiceDrawer.css';

// Operation › Deals › a deal › Messaging › View: one SWIFT message or e-mail in a wide slide-out from the right.
// SWIFT shows the message in plain language beside exactly what is sent; an e-mail shows as an e-mail.
// two letters for a party's badge
const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

// ---------- the e-mail, as a good mail client shows it ----------

// dates read as the app shows them; deal references and amounts stand out
const dated = (t) => t.replace(/\d{4}-\d{2}-\d{2}/g, (d) => formatDate(d));
const TOKEN = /([A-Z]{2,5}\d{4}\/\d{7})|((?:USD|NGN|EUR|GBP) [\d,]+\.\d{2})/g;
function rich(text) {
  const out = [];
  let last = 0;
  dated(text).replace(TOKEN, (hit, ref, money, at) => {
    if (at > last) out.push(dated(text).slice(last, at));
    out.push(ref ? <span key={at} className="mail__ref">{ref}</span> : <b key={at} className="mail__money">{money}</b>);
    last = at + hit.length;
    return hit;
  });
  const all = dated(text);
  if (last < all.length) out.push(all.slice(last));
  return out;
}

// paragraphs; a block of "Label: value" lines as a small facts table; the last block as the signature
function mailBody(text = '') {
  const blocks = text.split(/\n{2,}/);
  return blocks.map((block, i) => {
    const lines = block.split('\n');
    const pairs = lines.map((l) => l.match(/^([A-Za-z][\w /()-]{1,40}):\s+(.+)$/));
    if (lines.length > 1 && pairs.every(Boolean)) {
      return (
        <dl key={i} className="mail__facts">
          {pairs.map(([, k, val]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{rich(val)}</dd>
            </div>
          ))}
        </dl>
      );
    }
    if (i === blocks.length - 1 && blocks.length > 1) {
      // sign-off line (if any) stays plain; the name lines read as a signature
      const signOff = /^(regards|kind regards|best regards|thank you|thanks)\b/i.test(lines[0]) && lines.length > 1 ? lines[0] : null;
      const names = signOff ? lines.slice(1) : lines;
      return (
        <div key={i} className="mail__sign">
          {signOff && <p>{signOff}</p>}
          <div className="mail__sign-card">
            <b>{names[0]}</b>
            {names.slice(1).map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        </div>
      );
    }
    return (
      <p key={i}>
        {lines.map((l, k) => (
          <Fragment key={k}>
            {k > 0 && <br />}
            {rich(l)}
          </Fragment>
        ))}
      </p>
    );
  });
}

const ours = (addr = '') => addr.endsWith('@egora.ng');
const baseSubject = (s = '') => s.replace(/^(re|fwd?):\s*/i, '');
const snippet = (t = '') => t.replace(/\s+/g, ' ').trim().slice(0, 110);

// one message in the thread: collapsed (sender, snippet, time) or open (header, body, attachments)
function MailItem({ msg, open, onToggle }) {
  const mine = ours(msg.from);
  if (!open) {
    return (
      <button type="button" className="mail__fold" onClick={onToggle} aria-expanded="false">
        <span className={`mail__avatar mail__avatar--sm${mine ? '' : ' is-them'}`}>{initials(msg.fromName)}</span>
        <b>{msg.fromName}</b>
        <span className="mail__snip">{snippet(dated(msg.text))}</span>
        <time>{msg.at ? formatDateTime(msg.at) : msg.sendOn}</time>
      </button>
    );
  }
  return (
    <div className="mail__msg">
      <div className="mail__from">
        <span className={`mail__avatar${mine ? '' : ' is-them'}`}>{initials(msg.fromName)}</span>
        <div className="mail__who">
          <span>
            <b>{msg.fromName}</b> <i>{msg.from}</i>
          </span>
          <span className="mail__rcpts">
            <em>to</em>
            <span className="mail__chip">{msg.toName}</span>
            {msg.cc && msg.cc !== '—' && (
              <>
                <em>cc</em>
                <span className="mail__chip">{msg.cc}</span>
              </>
            )}
          </span>
        </div>
        <div className="mail__when">
          <time>{msg.at ? formatDateTime(msg.at) : msg.sendOn}</time>
          <small>{msg.at ? timeAgo(msg.at) : 'Not sent yet'}</small>
        </div>
      </div>
      <div className="mail__body">{mailBody(msg.text)}</div>
      {msg.attachments.length > 0 && (
        <div className="mail__files">
          {msg.attachments.map((a) => {
            const ext = (a.name.split('.').pop() || 'file').toUpperCase();
            return (
              <div key={a.name} className="mail__file">
                <span className={`mail__thumb mail__thumb--${ext.toLowerCase()}`} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <em>{ext}</em>
                </span>
                <span className="mail__file-name">
                  <b title={a.name}>{a.name}</b>
                  <small>
                    {ext} document · {a.size}
                  </small>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// the e-mail with its thread: earlier messages on the same subject fold above it
function MailView({ m, deal }) {
  const thread = m.standalone
    ? [m]
    : dealMessages(deal)
    .filter((x) => x.channel === 'Mail' && baseSubject(x.subject) === baseSubject(m.subject) && x.at <= m.at)
    .sort((a, b) => (a.at < b.at ? -1 : 1));
  const [open, setOpen] = useState(() => new Set([m.id]));
  const toggle = (id) => setOpen((s) => new Set(s.has(id) ? [...s].filter((x) => x !== id) : [...s, id]));
  // direction and topic, e.g. "Incoming" · "Confirmation"
  const topic = /confirm/i.test(m.description) ? 'Confirmation' : /settlement/i.test(m.description) ? 'Settlement' : /ticket/i.test(m.description) ? 'Deal ticket' : m.description.split(' ')[0];
  const tags = [m.direction, topic];
  return (
    <article className="mail">
      <header className="mail__head">
        <h4>{m.subject}</h4>
        <div className="mail__tags">
          {tags.map((t) => (
            <span key={t} className="mail__tag">
              {t}
            </span>
          ))}
          {thread.length > 1 && <span className="mail__tag is-count">{thread.length} messages</span>}
        </div>
      </header>
      <div className="mail__thread">
        {thread.map((msg) => (
          <MailItem key={msg.id} msg={msg} open={open.has(msg.id)} onToggle={() => toggle(msg.id)} />
        ))}
      </div>
    </article>
  );
}

// ---------- a SWIFT message: the payment in plain language beside exactly what is sent ----------

const isoDay = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? formatDate(v) : v);

// an MT field value read in plain language: 20261124 → a date, USD2000000,00 → USD 2,000,000.00, 1452,7500 → 1452.7500
function plainValue(value = '') {
  const v = String(value);
  if (/^\d{8}$/.test(v)) return formatDate(`${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6)}`);
  // an MT amount always has its decimal comma, so a reference such as MER260006 stays as it is
  const m = v.match(/^(?:(\d{6}))?([A-Z]{3})(\d+,\d*)$/);
  if (m) {
    const n = Number(m[3].replace(',', '.'));
    const day = m[1] ? `${formatDate(`20${m[1].slice(0, 2)}-${m[1].slice(2, 4)}-${m[1].slice(4)}`)} · ` : '';
    return `${day}${m[2]} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  }
  if (/^\d+,\d+$/.test(v)) return v.replace(',', '.');
  return v;
}

// rows [label, value, sub?, look?] — look 'big' (the amount) or 'mono' (references, accounts)
function plainOf(m) {
  if (m.plain) return m.plain;
  const tags = new Set(m.fields.map((f) => f.tag));
  return [
    ...(m.amount != null && m.currency ? [['Amount', `${m.currency} ${formatAmount(m.amount)}`, null, 'big']] : []),
    ...(m.valueDate && !tags.has('30V') ? [['Value date', m.valueDate]] : []),
    ...(m.trn && !tags.has('20') ? [['Reference', m.trn, null, 'mono']] : []),
    ...m.fields.filter((f) => !['16R', '16S'].includes(f.tag)).map((f) => [f.name, plainValue(f.value), null, /^(20|21|22C|20C)$/.test(f.tag ?? '') ? 'mono' : undefined]),
    ...(m.uetr ? [['UETR', m.uetr, null, 'mono']] : []),
  ];
}

// the sent text as code: line numbers, and colour for XML tags / attributes / values or MT field tags and blocks
const XML_TOKEN = /(<\/?)([\w:.-]+)((?:\s+[\w:.-]+="[^"]*")*)(\s*\/?>)|([^<]+)/g;
function codeLine(line, iso) {
  if (!iso) {
    const m = line.match(/^(:[0-9A-Z]+:)(.*)$/);
    if (m) return [<span key="t" className="msg-code__tag">{m[1]}</span>, <span key="v">{m[2]}</span>];
    if (/^[{}-]|^\{/.test(line)) return <span className="msg-code__punct">{line}</span>;
    return line;
  }
  const out = [];
  let k = 0;
  line.replace(XML_TOKEN, (hit, open, name, attrs, close, text) => {
    if (text !== undefined) {
      out.push(/^\s+$/.test(text) ? text : <span key={k++} className="msg-code__text">{text}</span>);
      return hit;
    }
    out.push(<span key={k++} className="msg-code__punct">{open}</span>, <span key={k++} className="msg-code__tag">{name}</span>);
    attrs.replace(/(\s+)([\w:.-]+)(=)("[^"]*")/g, (_, sp, an, eq, av) => {
      out.push(sp, <span key={k++} className="msg-code__attr">{an}</span>, <span key={k++} className="msg-code__punct">{eq}</span>, <span key={k++} className="msg-code__val">{av}</span>);
      return _;
    });
    out.push(<span key={k++} className="msg-code__punct">{close}</span>);
    return hit;
  });
  return out;
}

export function Code({ text, iso }) {
  const lines = String(text ?? '').split('\n');
  return (
    <div className="msg-code" role="region" aria-label="Message text" tabIndex={0}>
      <pre>
        {lines.map((l, i) => (
          <span key={i} className="msg-code__line">
            <span className="msg-code__ln" aria-hidden="true">
              {i + 1}
            </span>
            <span className="msg-code__src">{codeLine(l, iso)}</span>
            {'\n'}
          </span>
        ))}
      </pre>
    </div>
  );
}

// also used by Messaging › Outgoing / Incoming (compact: a shorter code box); m: { type, plain? | fields, raws? | body, amount?, currency?, trn?, uetr? }
export function SwiftView({ m, compact = false }) {
  const raws = m.raws ?? [{ label: m.type, body: m.body }];
  const [pick, setPick] = useState(0);
  const raw = raws[pick] ?? raws[0];
  const iso = /^(pacs|camt|pain|sese|setr|head)\./.test(raw.label);
  return (
    <div className={`msg-split${compact ? ' msg-split--compact' : ''}`}>
      <Sec icon={FileText} tone="blue" title="In plain language">
        <dl className="msg-plain">
          {plainOf(m).map(([label, value, sub, look], i) => (
            <div key={`${label}-${i}`}>
              <dt>{label}</dt>
              <dd>
                <span className={look ? `is-${look}` : undefined}>{isoDay(value)}</span>
                {sub && <small>{sub}</small>}
              </dd>
            </div>
          ))}
        </dl>
      </Sec>
      <Sec icon={Code2} tone="purple" title={`What will be sent — ${iso ? 'ISO 20022' : 'SWIFT FIN'}`}>
        {/* one pill per message sent (pacs.008, its pacs.009 COV cover, the header, the advice…); pick one to read it */}
        {raws.length > 0 && (
          <div className="msg-rawtabs" role="tablist" aria-label="Messages sent">
            {raws.map((r, i) => (
              <button key={r.label} type="button" role="tab" aria-selected={i === pick} className={i === pick ? 'is-on' : undefined} onClick={() => setPick(i)}>
                {r.label}
              </button>
            ))}
          </div>
        )}
        <Code text={raw.body} iso={iso} />
      </Sec>
    </div>
  );
}

// footer goes under the panel (e.g. Export on the New Deal form)
export default function MessageDrawer({ message: m, deal, onClose, footer }) {
  const mail = m?.channel === 'Mail';

  // who sent it and who received it, as the route's two stops
  const stops = !m
    ? []
    : mail
      ? [
          { role: 'From', name: m.fromName, code: m.from },
          { role: 'To', name: m.toName, code: m.to, note: m.cc && m.cc !== '—' ? `Cc ${m.cc}` : '' },
        ]
      : [
          { role: 'Sender', name: m.senderName, code: m.sender },
          { role: 'Receiver', name: m.receiverName, code: m.receiver },
        ];

  return (
    <Drawer
      open={Boolean(m)}
      onClose={onClose}
      className="svc-drawer msg-drawer"
      footer={footer}
      title={m ? (mail ? m.subject : `${m.type} · ${m.description}`) : ''}
      subtitle={
        m && (
          <>
            <span className={`deal-channel deal-channel--${m.channel.toLowerCase()}`}>
              {mail ? <Mail size={13} strokeWidth={1.8} /> : <Send size={13} strokeWidth={1.8} />}
              {mail ? 'E-mail' : m.type}
            </span>
            <span>
              {m.category} · {m.direction} · {deal.ref}
            </span>
            <StatusPill status={m.status} />
          </>
        )
      }
    >
      {m && (
        <div className="svc">
          {/* who sent it to whom: one compact strip, sender → receiver, the channel on the link */}
          <section className="msg-route" aria-label="Route">
            {stops.map((s, k) => (
              <Fragment key={s.role}>
                {k === 1 && (
                  <span className="msg-route__link" aria-hidden="true">
                    <span className="msg-route__pill">
                      {mail ? <Mail size={12} strokeWidth={2} /> : <Send size={12} strokeWidth={2} />}
                      {mail ? 'E-mail' : `${m.type} · ${m.network}`}
                    </span>
                    <ArrowRight className="msg-route__arrow" size={14} strokeWidth={2.2} />
                  </span>
                )}
                <div className={`msg-party${k === 1 ? ' msg-party--to' : ''}`}>
                  <span className={`msg-party__badge msg-party__badge--${k === 0 ? 'from' : 'to'}`}>{initials(s.name)}</span>
                  <div>
                    <small>{s.role}</small>
                    <b title={s.name}>{s.name}</b>
                    <span title={s.code}>{s.code}</span>
                    {s.note && <em>{s.note}</em>}
                  </div>
                </div>
              </Fragment>
            ))}
          </section>

          {mail ? (
            <Sec icon={Mail} tone="purple" title="E-mail" aside={<span className="svc-chip">{m.attachments.length} attachment{m.attachments.length === 1 ? '' : 's'}</span>}>
              <MailView key={m.id} m={m} deal={deal} />
            </Sec>
          ) : (
            <SwiftView key={m.id} m={m} />
          )}

          {m.steps?.length > 0 && (
          <Sec icon={Workflow} tone="green" title="Delivery" aside={<span className="svc-chip">{m.steps.length} steps</span>}>
            <ol className="msg-steps">
              {m.steps.map((s) => (
                <li key={s.label} className={s.done ? 'is-done' : 'is-wait'}>
                  {s.done ? <CheckCircle2 size={18} strokeWidth={1.8} /> : <Clock3 size={18} strokeWidth={1.8} />}
                  <div>
                    <b>{s.label}</b>
                    <span>{s.detail}</span>
                  </div>
                  <small>{s.done ? `${formatDateTime(s.at)} · ${s.by}` : s.when ?? 'Not yet'}</small>
                </li>
              ))}
            </ol>
          </Sec>
          )}
        </div>
      )}
    </Drawer>
  );
}
