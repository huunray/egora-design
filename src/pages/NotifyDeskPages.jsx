import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCheck, ChevronRight, Clock, Eye, Hourglass, Mail, Moon, Phone, Plus, RefreshCw, RotateCcw, SearchX, Send, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Tabs from '../components/Tabs.jsx';
import Modal from '../components/Modal.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import FilterSelect, { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import DetailSection from '../components/DetailSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import RichTextEditor from '../components/RichTextEditor.jsx';
import { ChannelChip, CH_PASTEL, MessagePreview } from '../components/NotifyShared.jsx';
import { Chip, FormFoot, LivePreview, MessageDrawer, StateTag, Tiles, Two, fDay, fStamp, fTime, methodOptions, nameOf, rowMenu, sn, subjectOf, useResult } from '../components/NotifyFlowBits.jsx';
import { CHANNELS, channelLabel } from '../data/notifications/config.js';
import { daysBetween } from '../data/notifications/engine.js';
import { isBlank, textToHtml } from '../data/notifications/richtext.js';
import { findAdvice } from '../data/notifications/types.js';
import { CHANNELS_TODAY, EVENT_FILTER, RETRY_TEXT, addressFor, allReminders, contactOf, dealOf, dealsFor, failureClass, grouped, isOverdue, notifyActions, notifyPath, plain, useNotify, wordingFor } from '../data/notifications/store.js';
import './NotifyFlow.css';

/* Notifications › Overview, Message Log (All · Failed · Acknowledgements) and Adhoc Messages (NOTIFICATIONS.md §5–§7). */

const none = (title) => <EmptyState icon={SearchX} title={title} />;
const has = (q, ...vals) => !q.trim() || vals.some((v) => String(v ?? '').toLowerCase().includes(q.trim().toLowerCase()));
const chipState = (m) => (m.status === 'Failed' ? 'bad' : m.status === 'Waiting' ? 'wait' : 'ok');

/* ---------- overview ---------- */
export function NotifyOverviewPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const [event, setEvent] = useState(ALL);
  const ev = EVENT_FILTER.find((e) => e.value === event);
  const latest = grouped(s.log)
    .filter((n) => !ev || ev.types.includes(n.first.type))
    .slice(0, 8);
  const reminders = allReminders(s).filter((r) => ['Due today', 'Scheduled'].includes(r.state));
  const showRem = !ev || ev.value === 'REMIND' ? reminders.slice(0, 6) : null;
  const failed = s.log.filter((m) => m.status === 'Failed').length;
  const pending = s.acks.filter((a) => a.status === 'Pending').length;
  const overdue = s.acks.filter(isOverdue).length;
  const reported = CHANNELS_TODAY.reduce((n, c) => n + c.failed, 0);
  const attention = [
    [XCircle, 'Failed or undeliverable', failed, notifyPath.logTab('failed')],
    [RefreshCw, 'Retrying', Math.max(0, reported - failed), notifyPath.logTab('failed')],
    [Moon, 'Held for quiet hours', 0, notifyPath.log],
    [Hourglass, 'Awaiting acknowledgement', pending, notifyPath.logTab('acks')],
    [AlertTriangle, 'Acknowledgement overdue', overdue, notifyPath.logTab('acks')],
  ];
  return (
    <div className="nfl-page">
      <PageHeader title="Overview" subtitle="What Egora tells counterparties and staff, tracked to delivery and acknowledgement." actions={<FilterSelect label="Event" allLabel="All events" value={event} options={EVENT_FILTER.map(({ value, label }) => ({ value, label }))} onChange={setEvent} />} />
      <div className="nfl-cards">
        {CHANNELS_TODAY.map((c) => {
          const Icon = CHANNELS[c.channel].icon;
          const ok = c.sent - c.failed;
          return (
            <button key={c.channel} type="button" className="nfl-card" onClick={() => navigate(notifyPath.log)}>
              <span className={`nfl-card__ico pastel-${CH_PASTEL[c.channel]}`}>
                <Icon size={17} strokeWidth={1.8} />
              </span>
              <span className="nfl-card__top">
                {channelLabel(c.channel)}
                {c.status !== 'Working' && <StatusPill tone={c.status === 'Down' ? 'red' : 'amber'} label={c.status} />}
              </span>
              <b>
                {ok.toLocaleString('en-US')} <small>/ {c.sent.toLocaleString('en-US')}</small>
              </b>
              <span className="nfl-card__sub">
                {`${Math.round((ok / c.sent) * 1000) / 10}% delivered`}
                <em className={c.failed ? 'is-bad' : undefined}>{`${c.failed} failed`}</em>
              </span>
            </button>
          );
        })}
      </div>
      <div className="nfl-cols">
        <Panel title="Next Reminders" actions={<Link className="nfl-link" to={notifyPath.schedules}>All schedules</Link>}>
          {!showRem ? (
            <p className="nfl-none">Reminders are for expiry and maturity dates, not this event.</p>
          ) : showRem.length ? (
            <ul className="nfl-list">
              {showRem.map((r) => {
                const n = daysBetween(s.today, r.due);
                return (
                  <li key={r.key}>
                    <button type="button" onClick={() => navigate(`${notifyPath.schedules}?open=${r.deal.id}`)}>
                      <Clock size={16} />
                      <Two main={r.deal.ref} sub={`${r.deal.kind} T−${r.n}${r.moved ? ' · moved to business day' : ''}`} />
                      <span className="nfl-right">
                        <b>{`${fDay(r.due)}, ${fTime(r.at)}`}</b>
                        <small>{n === 0 ? 'today' : `in ${n} d`}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="nfl-none">None scheduled.</p>
          )}
        </Panel>
        <Panel title="Needs Attention">
          <ul className="nfl-list">
            {attention.map(([Icon, label, n, to]) => (
              <li key={label}>
                <button type="button" onClick={() => navigate(to)}>
                  <Icon size={16} />
                  <span className="nfl-grow">{label}</span>
                  <b className={`nfl-count${n ? ' is-on' : ''}`}>{n}</b>
                  <ChevronRight size={15} />
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="Latest">
        <DataTable
          rows={latest}
          pageSize={8}
          onRowClick={(n) => navigate(`${notifyPath.log}?open=${n.id}`)}
          empty={none(ev ? 'Nothing sent for this event yet.' : 'Nothing sent yet.')}
          columns={[
            { key: 'id', header: 'Notification', render: (n) => <Two mono main={n.id} sub={fStamp(n.at)} /> },
            { key: 'subject', header: 'Template / Subject', wrap: true, render: (n) => <Two main={subjectOf(s, n.first)} sub={n.first.ref} /> },
            { key: 'to', header: 'Recipient', render: (n) => <Two main={n.first.who} sub={n.first.org} /> },
            { key: 'ch', header: 'Channels', render: (n) => <span className="ntf-chs">{n.ms.map((m) => <ChannelChip key={m.id} channel={m.method} small />)}</span> },
            { key: 'state', header: 'State', render: (n) => <StateTag state={n.state} /> },
          ]}
        />
      </Panel>
    </div>
  );
}

/* ---------- message log ---------- */
function AllTab({ s, q, setQ, onOpen }) {
  const [state, setState] = useState(ALL);
  const rows = useMemo(() => grouped(s.log).filter((n) => (state === ALL || n.state === state) && has(q, n.id, n.first.ref, n.first.who, n.first.org, ...n.ms.map((m) => m.to), subjectOf(s, n.first), nameOf(s, n.first))), [s, q, state]);
  const columns = [
    sn,
    { key: 'n', header: 'Notification', wrap: true, render: (n) => <Two main={subjectOf(s, n.first)} sub={`${n.first.ref} · ${fStamp(n.at)}`} /> },
    { key: 'r', header: 'Recipients', render: (n) => <Two main={n.first.who} sub={n.ms.length > 1 ? `${n.first.org} · +${n.ms.length - 1} more` : n.first.org} /> },
    { key: 'c', header: 'Channels', render: (n) => <span className="nfl-chips" onClick={(e) => e.stopPropagation()}>{n.ms.map((m) => <Chip key={m.id} method={m.method} ok={chipState(m)} onClick={() => onOpen(n.id, m.id)} />)}</span> },
    { key: 's', header: 'State', render: (n) => <StateTag state={n.state} /> },
    rowMenu((n) => n.id, (n) => [{ label: 'View', icon: Eye, onClick: () => onOpen(n.id) }, ...n.ms.filter((m) => m.status === 'Failed').map((m) => ({ label: `View failed ${channelLabel(m.method)}`, icon: XCircle, onClick: () => onOpen(n.id, m.id) }))]),
  ];
  return (
    <>
      <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search reference, recipient or subject" filters={[{ key: 'state', label: 'State', allLabel: 'Any', value: state, options: ['Delivered', 'Partly failed', 'Failed', 'Waiting'], onChange: setState }]} />
      <DataTable pageSize={10} rows={rows} columns={columns} onRowClick={(n) => onOpen(n.id)} empty={none('No messages match')} />
    </>
  );
}
function FailedTab({ s, onOpen }) {
  const result = useResult();
  const rows = s.log.filter((m) => m.status === 'Failed');
  const waiting = s.approvals.some((a) => a.kind === 'BULK_RESEND' && a.status === 'PENDING');
  const next = (m) => {
    const ok = s.log.filter((x) => x.nid === m.nid && ['Delivered', 'Printed'].includes(x.status));
    return ok.length ? `delivered on ${ok.map((x) => channelLabel(x.method)).join(', ')}` : <b>not delivered on any channel</b>;
  };
  const columns = [
    sn,
    { key: 'n', header: 'Notification', wrap: true, render: (m) => <Two main={subjectOf(s, m)} sub={`${m.ref} · ${fStamp(m.sentAt)}`} /> },
    { key: 'r', header: 'Recipient', render: (m) => <Two main={m.who} sub={m.to} /> },
    { key: 'c', header: 'Channel', render: (m) => <ChannelChip channel={m.method} /> },
    { key: 'k', header: 'Class', render: (m) => <StatusPill {...failureClass(m)} /> },
    { key: 'x', header: 'Reason', wrap: true, render: (m) => <Two main={m.reason} sub={`Retries: ${RETRY_TEXT[m.method].toLowerCase()}`} /> },
    { key: 'h', header: 'What happened next', wrap: true, render: next },
    rowMenu((m) => m.id, (m) => [{ label: 'Open', icon: Eye, onClick: () => onOpen(m.nid, m.id) }, { label: 'Resend', icon: RotateCcw, onClick: () => result(notifyActions.resendMessage(m.id), 'Resent') }]),
  ];
  return (
    <>
      <div className="nfl-top">
        <p>{waiting && <StatusPill tone="amber" label="A bulk resend is waiting for approval" />}</p>
        <Button block={false} variant="outline" disabled={!rows.length || waiting} onClick={() => result(notifyActions.bulkResend(), 'Sent to a supervisor. The approval is in Home › My Work.')}>
          <RotateCcw size={15} />
          Bulk Resend
        </Button>
      </div>
      <DataTable pageSize={10} rows={rows} columns={columns} onRowClick={(m) => onOpen(m.nid, m.id)} empty={none('Nothing has failed.')} />
    </>
  );
}
function AcksTab({ s }) {
  const result = useResult();
  const [ask, setAsk] = useState(null); // { a, kind: 'record' | 'outcome' | 'email' }
  const [text, setText] = useState('');
  const [mail, setMail] = useState({ to: '', subject: '', body: '' });
  const act = (a, kind, ok) => result(notifyActions.ack(a.id, kind), ok);
  const open = (a, kind) => {
    const c = contactOf(a.org);
    setText(kind === 'record' ? `Called ${a.who} on ${c.phone}; they confirmed receipt` : kind === 'outcome' ? `Spoke to ${a.who}; resolved with the dealer` : '');
    setMail({ to: c.email, subject: `Please confirm: ${a.notice} — ${a.ref}`, body: `Dear ${a.who.split(' ')[0]},\n\nPlease confirm you received “${a.notice}” for ${a.ref}.\n\nRegards,\nTreasury Operations` });
    setAsk({ a, kind });
  };
  const n = (f) => s.acks.filter(f).length;
  const cards = [
    [Hourglass, 'Pending', n((a) => a.status === 'Pending'), 5],
    [AlertTriangle, 'Overdue', n(isOverdue), 4],
    [CheckCheck, 'Acknowledged', n((a) => a.status === 'Acknowledged'), 2],
  ];
  const columns = [
    sn,
    { key: 'n', header: 'Notification', wrap: true, render: (a) => <Two main={a.notice} sub={a.ref} /> },
    { key: 'r', header: 'Recipient', render: (a) => <Two main={a.who} sub={a.org} /> },
    { key: 'd', header: 'Delivered on', render: (a) => <span className="ntf-chs">{a.channels.map((c) => <ChannelChip key={c} channel={c} small />)}</span> },
    { key: 'l', header: 'Deadline', render: (a) => fStamp(a.dueAt) },
    { key: 'k', header: 'Acknowledged', wrap: true, render: (a) => (a.confirmedAt ? <Two main={fStamp(a.confirmedAt)} sub={a.via} /> : a.status === 'Closed' ? a.outcome : a.escalatedTo ? `${a.escalatedTo} told` : <span className="muted">—</span>) },
    { key: 's', header: 'State', render: (a) => <StateTag state={a.status} label={isOverdue(a) ? 'Overdue' : undefined} /> },
    rowMenu((a) => a.ref, (a) => [
      a.status === 'Pending' && { label: 'Counterparty Confirms (Demo)', icon: CheckCheck, onClick: () => act(a, 'confirm', 'Acknowledged') },
      a.status === 'Pending' && { label: 'Time Runs Out (Demo)', icon: Clock, onClick: () => act(a, 'timeout', 'The dealer has been told') },
      (a.status === 'Pending' || isOverdue(a)) && { label: 'Record Confirmation', icon: Phone, onClick: () => open(a, 'record') },
      isOverdue(a) && { label: 'Record Outcome', icon: XCircle, onClick: () => open(a, 'outcome') },
      !['Acknowledged', 'Closed'].includes(a.status) && { label: 'Email the Counterparty', icon: Mail, onClick: () => open(a, 'email') },
      ['Acknowledged', 'Closed'].includes(a.status) && { label: 'Nothing to do', disabled: true },
    ]),
  ];
  const stopped = ask && contactOf(ask.a.org).stopped;
  const save = () => {
    const r = ask.kind === 'email' ? notifyActions.emailCounterparty(ask.a.id, mail) : notifyActions.ack(ask.a.id, ask.kind, text);
    if (result(r, ask.kind === 'email' ? 'Email sent' : 'Recorded')) setAsk(null);
  };
  return (
    <>
      <div className="nfl-stats">
        {cards.map(([Icon, label, v, tone]) => (
          <div key={label}>
            <span className={`nfl-card__ico pastel-${tone}`}>
              <Icon size={16} />
            </span>
            <span className="nfl-two">
              <small>{label}</small>
              <b>{v}</b>
            </span>
          </div>
        ))}
      </div>
      <DataTable pageSize={10} rows={s.acks} columns={columns} empty={none('Nothing to acknowledge.')} />
      <Modal
        open={Boolean(ask)}
        size={ask?.kind === 'email' ? 'lg' : 'md'}
        title={{ record: 'Record Confirmation', outcome: 'Record Outcome', email: 'Email the Counterparty' }[ask?.kind]}
        onClose={() => setAsk(null)}
        actions={
          <>
            <Button block={false} variant="neutral" onClick={() => setAsk(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={save}>
              {ask?.kind === 'email' ? 'Send' : 'Save'}
            </Button>
          </>
        }
      >
        {ask?.kind === 'email' ? (
          <div className="nfl-stack">
            {stopped && <p className="nfl-warn">{`This address is stopped. ${stopped}.`}</p>}
            <TextField label="To" required value={mail.to} onChange={(e) => setMail({ ...mail, to: e.target.value })} />
            <TextField label="Subject" required value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} />
            <TextAreaField label="Message" required rows={7} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} />
          </div>
        ) : (
          <TextAreaField label={ask?.kind === 'record' ? 'How They Confirmed' : 'What Happened'} required rows={4} value={text} onChange={(e) => setText(e.target.value)} />
        )}
      </Modal>
    </>
  );
}
export function NotifyLogPage() {
  const s = useNotify();
  const [params, setParams] = useSearchParams();
  const tab = ['failed', 'acks'].includes(params.get('tab')) ? params.get('tab') : 'all';
  const [q, setQ] = useState(params.get('q') ?? '');
  const [open, setOpen] = useState(() => (params.get('open') ? { nid: params.get('open') } : null));
  const failed = s.log.filter((m) => m.status === 'Failed').length;
  const due = s.acks.filter((a) => a.status === 'Pending' || isOverdue(a)).length;
  const show = (nid, start) => setOpen({ nid, start });
  return (
    <div className="nfl-page">
      <PageHeader title="Message Log" subtitle="Every notification, who it went to on each channel, and how each channel went." />
      <Panel className="deal-tabs tabs-hug">
        <Tabs
          label="Message Log"
          value={tab}
          onChange={(t) => setParams(t === 'all' ? {} : { tab: t }, { replace: true })}
          tabs={[
            { value: 'all', label: 'All', count: grouped(s.log).length },
            { value: 'failed', label: 'Failed', count: failed, error: failed > 0 },
            { value: 'acks', label: 'Acknowledgements', count: due, error: s.acks.some(isOverdue) },
          ]}
        />
      </Panel>
      <Panel>
        {tab === 'all' && <AllTab s={s} q={q} setQ={setQ} onOpen={show} />}
        {tab === 'failed' && <FailedTab s={s} onOpen={show} />}
        {tab === 'acks' && <AcksTab s={s} />}
      </Panel>
      {open && <MessageDrawer key={`${open.nid}${open.start ?? ''}`} nid={open.nid} start={open.start} onClose={() => setOpen(null)} />}
    </div>
  );
}

/* ---------- adhoc messages ---------- */
export function NotifyAdhocPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const rows = useMemo(() => s.log.filter((m) => m.adhoc && has(q, m.ref, m.to, m.who, subjectOf(s, m))), [s, q]);
  return (
    <div className="nfl-page">
      <PageHeader
        title="Adhoc Messages"
        actions={
          <Button block={false} onClick={() => navigate(notifyPath.newAdhoc)}>
            <Plus size={16} />
            New adhoc message
          </Button>
        }
      />
      <Panel>
        <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search reference, who it went to or subject" />
        <DataTable
          pageSize={10}
          rows={rows}
          onRowClick={(m) => setOpen(m)}
          empty={none('No adhoc messages')}
          columns={[
            sn,
            { key: 'ref', header: 'Reference', render: (m) => <b className="nfl-mono">{m.ref}</b> },
            { key: 'n', header: 'Notification', wrap: true, render: (m) => <Two main={nameOf(s, m)} sub={subjectOf(s, m)} /> },
            { key: 'm', header: 'Delivery Method', render: (m) => <ChannelChip channel={m.method} /> },
            { key: 'to', header: 'Sent To', render: (m) => <Two main={m.who} sub={m.to} /> },
            { key: 'at', header: 'Sent', render: (m) => <Two main={fStamp(m.sentAt)} sub={m.sentBy} /> },
            { key: 'tries', header: 'Tries', align: 'center' },
            { key: 's', header: 'Status', render: (m) => <StateTag state={m.status} /> },
            rowMenu((m) => m.ref, (m) => [{ label: 'View', icon: Eye, onClick: () => setOpen(m) }]),
          ]}
        />
      </Panel>
      {open && <MessageDrawer key={open.id} nid={open.nid} start={open.id} adhoc onClose={() => setOpen(null)} />}
    </div>
  );
}

export function NotifyNewAdhocPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const result = useResult();
  const typesList = s.types.filter((t) => t.status === 'ACTIVE' && !t.isNew && t.adhoc);
  const methodsOf = (code) => {
    const t = s.templates.find((x) => x.code === code && !x.isNew);
    return t ? Object.keys(t.variants).filter((ch) => t.on?.[ch] !== false && CHANNELS[ch]) : [];
  };
  const fill = (code, ref, method) => {
    const t = s.templates.find((x) => x.code === code);
    const deal = dealOf(ref);
    const w = method && t ? wordingFor(t, method, deal) : null;
    const rich = ['EMAIL', 'PRINT'].includes(method);
    return { subject: w?.subject ?? '', body: w ? (rich ? w.body : textToHtml(plain(w.body))) : '', to: deal && method ? addressFor(contactOf(deal.org), method) : '', dispatch: w?.dispatch };
  };
  const [f, setF] = useState(() => ({ type: 'DEALCONF', ref: 'MMP2026/0000091', method: 'EMAIL', advices: s.types.find((t) => t.code === 'DEALCONF')?.advices ?? [], ...fill('DEALCONF', 'MMP2026/0000091', 'EMAIL') }));
  const [tried, setTried] = useState(false);
  const type = typesList.find((t) => t.code === f.type);
  const deals = type ? (dealsFor(type.product).length ? dealsFor(type.product) : []) : [];
  const methods = methodsOf(f.type);
  const needSubject = ['EMAIL', 'INAPP', 'PRINT'].includes(f.method);
  const pickType = (code) => {
    const t = typesList.find((x) => x.code === code);
    const ref = dealsFor(t.product)[0]?.ref ?? '';
    const method = methodsOf(code)[0] ?? '';
    setF({ type: code, ref, method, advices: t.advices, ...fill(code, ref, method) });
  };
  const errors = {
    type: f.type ? (methods.length ? null : 'This type has no active template. Add one in Templates first.') : 'Choose the notification type.',
    ref: f.ref ? null : 'Choose the deal.',
    method: f.method || !methods.length ? null : 'Choose how to send it.',
    to: f.to.trim() ? null : 'Enter who it goes to.',
    subject: needSubject && !f.subject.trim() ? 'Enter the subject.' : null,
    body: isBlank(f.body) ? 'Write the message.' : null,
  };
  const err = (k) => (tried ? errors[k] : undefined);
  const deal = dealOf(f.ref);
  const t = s.templates.find((x) => x.code === f.type);
  const shown = { name: type?.description, trigger: t?.trigger, variants: { [f.method]: { subject: f.subject, title: f.subject, body: f.body, delivery: f.dispatch } } };
  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    const c = contactOf(deal.org);
    const spec = { ref: f.ref, type: f.type, method: f.method, org: deal.org, who: f.method === 'INAPP' ? c.dealer : c.name, to: f.to.trim(), subject: needSubject ? f.subject.trim() : null, body: f.body, dispatch: f.dispatch, attachments: ['EMAIL', 'PRINT'].includes(f.method) ? f.advices : [] };
    if (result(notifyActions.sendAdhoc(spec), `Message sent by ${channelLabel(f.method)} to ${spec.to}`)) navigate(notifyPath.adhoc);
  };
  return (
    <div className="nfl-page">
      <PageHeader backTo={notifyPath.adhoc} title="New Adhoc Message" />
      <div className="ntt-split">
        <form className="ntt-split__main" onSubmit={submit} noValidate>
          <DetailSection title="Who and What">
            <div className="ntt-grid">
              <SelectField label="Notification Type" required options={typesList.map((x) => ({ value: x.code, label: `${x.code} · ${x.description}` }))} value={f.type} error={err('type')} onChange={(e) => pickType(e.target.value)} />
              <SelectField label="Deal" required options={deals.map((d) => ({ value: d.ref, label: `${d.ref} · ${d.org}` }))} placeholder={deals.length ? 'Select…' : 'No deals for this product'} value={f.ref} error={err('ref')} onChange={(e) => setF({ ...f, ref: e.target.value, ...fill(f.type, e.target.value, f.method) })} />
              <Tiles single label="Delivery Method" required options={methodOptions(methods)} value={f.method} error={err('method')} onChange={(m) => setF({ ...f, method: m, ...fill(f.type, f.ref, m) })} />
              <div className="nfl-full">
                <TextField label="Send To" required value={f.to} error={err('to')} onChange={(e) => setF({ ...f, to: e.target.value })} />
              </div>
              {['EMAIL', 'PRINT'].includes(f.method) && type?.advices.length > 0 && <Tiles label="Attachment Advices" options={type.advices.map((c) => ({ value: c, label: findAdvice(c)?.name ?? c }))} value={f.advices} onChange={(advices) => setF({ ...f, advices })} />}
            </div>
          </DetailSection>
          <DetailSection title="Message">
            <div className="nfl-stack">
              {needSubject && <TextField label={f.method === 'INAPP' ? 'Alert Title' : 'Subject'} required value={f.subject} error={err('subject')} onChange={(e) => setF({ ...f, subject: e.target.value })} />}
              <RichTextEditor key={f.method} id="nfl-adhoc" label="Message" required tools={['EMAIL', 'PRINT'].includes(f.method) ? 'full' : 'plain'} value={f.body} error={err('body')} minRows={['EMAIL', 'PRINT'].includes(f.method) ? 9 : 4} onChange={(body) => setF((x) => ({ ...x, body }))} />
            </div>
          </DetailSection>
          <FormFoot back={notifyPath.adhoc} submitLabel="Send" />
        </form>
        <LivePreview>{f.method ? <MessagePreview template={shown} channel={f.method} data={{ 'counterparty.name': deal?.org }} brand={s.brand} attachments={['EMAIL', 'PRINT'].includes(f.method) ? f.advices.map((c) => `${c}.pdf`) : []} /> : <EmptyState icon={Send} title="Choose how to send it" />}</LivePreview>
      </div>
    </div>
  );
}
