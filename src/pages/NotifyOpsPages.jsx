import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  CheckCheck,
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  Inbox,
  KeyRound,
  ListChecks,
  Megaphone,
  MoreVertical,
  PhoneCall,
  RotateCcw,
  SearchX,
  X,
  ShieldAlert,
  TriangleAlert,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import DataTable from '../components/DataTable.jsx';
import Drawer from '../components/Drawer.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import Tabs from '../components/Tabs.jsx';
import Menu from '../components/Menu.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import FilterSelect, { ALL } from '../components/FilterSelect.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useToast } from '../components/Toast.jsx';
import { CategoryPill, ChannelChip, CH_PASTEL, MessagePreview, MessageStatePill, NotifyStatePill, PriorityPill } from '../components/NotifyShared.jsx';
import { TitleInfo } from './ProductMapPages.jsx';
import { CATEGORIES, CHANNELS, CHANNEL_KEYS, FAILURES, NOTIFICATION_STATES, channelLabel, triggerLabel } from '../data/notifications/config.js';
import { renderText, sampleData } from '../data/notifications/engine.js';
import { notifyActions, notifyPath, remindersOf, stateOf, useMyNotifications, useNotify } from '../data/notifications/store.js';
import { MESSAGING_BASE } from '../config/messaging.js';
import { LIMIT_BASE } from '../config/limits.js';
import { ACCRUALS_BASE } from '../data/accruals/config.js';
import './NotifyOps.css';

/*
 * Notifications — operations: Overview (monitoring, §A14 / §B12), Message Log (the resend workbench, §A10, §A11,
 * §B6) and My Notifications (the notification centre, §A13). Approvals (bulk resend, acknowledgement on behalf) go to
 * Home › My Work.
 */

/* ---------- helpers ---------- */
const OK = ['DELIVERED', 'READ'];
const BAD = ['UNDELIVERABLE', 'EXPIRED'];
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const num = (n) => Number(n ?? 0).toLocaleString('en-US');
function when(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  const h = d.getHours();
  const time = `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  return d.toDateString() === new Date().toDateString() ? time : `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })}, ${time}`;
}
const dayKey = (iso) => new Date(iso).toDateString();
function dayLabel(iso) {
  const d = new Date(iso);
  if (d.toDateString() === new Date().toDateString()) return 'Today';
  if (d.toDateString() === new Date(Date.now() - 864e5).toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
}
const tmplName = (s, key) => s.templates.find((t) => t.key === key)?.name ?? key;
const failedMsg = (m) => BAD.includes(m.state) || m.state === 'FAILED';
// a notification is "failed" for the workbench when a channel could not deliver and nothing else did
const needsAction = (st) => st === 'FAILED' || st === 'PARTIALLY_DELIVERED';
const isResent = (n) => Boolean(n.refreshOf || n.refreshedAs || n.messages.some((m) => m.resendOf));

// the data a notification was rendered from: the data model's samples with this notification's own facts
function dataFor(n) {
  const d = sampleData(n.trigger);
  if (n.recipient?.kind === 'Counterparty') {
    d['counterparty.name'] = n.recipient.org;
    d['contact.firstName'] = n.recipient.name.split(' ')[0];
  }
  if (n.subject && 'deal.reference' in d && /\d{4}\/\d+/.test(n.subject)) d['deal.reference'] = n.subject;
  if (n.trigger === 'task.assigned') d['task.title'] = n.subject;
  if (n.trigger === 'limit.breached') d['limit.name'] = n.subject;
  if (n.trigger === 'accrual.run-incomplete') d['run.id'] = n.subject;
  if (n.trigger === 'message.nack') d['message.reference'] = n.subject;
  if (n.trigger === 'signin.new-device') d['device.name'] = n.subject;
  if (n.recipient?.kind === 'Staff' && 'user.firstName' in d) d['user.firstName'] = n.recipient.name.split(' ')[0];
  return d;
}

const CAT_ICON = { TRANSACTIONAL: FileCheck2, MILESTONE: CalendarClock, ACTION: ListChecks, REGULATORY: ShieldAlert, OPERATIONAL: TriangleAlert, SECURITY: KeyRound, SERVICE: BellRing, CAMPAIGN_SERVICE: Megaphone, CAMPAIGN_PROMO: Megaphone };
const CAT_PASTEL = { TRANSACTIONAL: 1, MILESTONE: 0, ACTION: 5, REGULATORY: 2, OPERATIONAL: 4, SECURITY: 4, SERVICE: 2, CAMPAIGN_SERVICE: 3, CAMPAIGN_PROMO: 3 };
const STATE_TONE_HERO = { green: 'green', red: 'red', amber: 'amber', purple: 'purple', blue: 'blue', slate: 'slate' };

/* =====================================================================================================
 * Overview — four plain blocks: deliveries by channel, the next reminders, what needs attention, and the latest
 * notifications.
 * ===================================================================================================== */
const offLabel = (o) => (o === 0 ? 'on the day' : o < 0 ? `T${o}` : `T+${o}`);
function dueLabel(due, at) {
  const d = new Date(`${due}T${at || '09:00'}:00`);
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const days = Math.round((new Date(`${due}T00:00:00`) - new Date(new Date().toDateString())) / 864e5);
  const inWhen = days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} d`;
  return `${day} ${at || '09:00'} · ${inWhen}`;
}

export function NotifyOverviewPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const data = useMemo(() => {
    const msgs = s.notifications.flatMap((n) => n.messages);
    const channels = CHANNEL_KEYS.map((ch) => {
      const ms = msgs.filter((m) => m.channel === ch);
      const ok = ms.filter((m) => OK.includes(m.state)).length;
      const bad = ms.filter((m) => BAD.includes(m.state)).length;
      return { ch, total: ms.length, ok, bad };
    });
    const states = s.notifications.map((n) => stateOf(s, n));
    const count = (...st) => states.filter((x) => st.includes(x)).length;
    const attention = [
      { label: 'Failed or undeliverable', value: count('FAILED', 'PARTIALLY_DELIVERED'), tone: 'red', to: `${notifyPath.log}?view=failed` },
      { label: 'Retrying', value: msgs.filter((m) => m.state === 'FAILED').length, tone: 'amber', to: `${notifyPath.log}?view=failed` },
      { label: 'Held for quiet hours', value: count('DEFERRED'), tone: 'blue', to: `${notifyPath.log}?view=held` },
      { label: 'Awaiting acknowledgement', value: count('ACK_PENDING'), tone: 'purple', to: `${notifyPath.log}?view=ack` },
      { label: 'Acknowledgement overdue', value: count('ACK_OVERDUE'), tone: 'red', to: `${notifyPath.log}?view=overdue` },
      { label: 'Suppressed addresses', value: s.suppressions.length, tone: 'slate', to: notifyPath.audiences },
    ];
    const reminders = s.milestones
      .flatMap((mi) => remindersOf(s, mi).map((r) => ({ ...r, mi })))
      .filter((r) => r.state === 'SCHEDULED')
      // one line per deal and day: several offsets can land on the same business day
      .filter((r, i, all) => all.findIndex((x) => x.mi.id === r.mi.id && x.due === r.due) === i)
      .sort((a, b) => (a.due === b.due ? a.mi.subject.localeCompare(b.mi.subject) : a.due < b.due ? -1 : 1))
      .slice(0, 6);
    const latest = [...s.notifications].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 6);
    return { channels, attention, reminders, latest };
  }, [s]);

  return (
    <div className="ntf-page">
      <PageHeader title="Notifications Overview" />

      <div className="ntf-tiles">
        {data.channels.map((c) => {
          const Icon = CHANNELS[c.ch].icon;
          return (
            <Link key={c.ch} className="ntf-chtile" to={`${notifyPath.log}?channel=${c.ch}`}>
              <span className={`ntf-chtile__ico pastel-${CH_PASTEL[c.ch]}`}>
                <Icon size={16} strokeWidth={1.9} />
              </span>
              <small>{channelLabel(c.ch)}</small>
              <b>
                {num(c.ok)}
                <em> / {num(c.total)}</em>
              </b>
              <span>
                {c.total ? pct(c.ok, c.total) : 0}% delivered · <i className={c.bad ? 'ntf-bad' : ''}>{c.bad} failed</i>
              </span>
            </Link>
          );
        })}
      </div>

      <div className="ntf-grid ntf-grid--ov">
        <Panel title="Next reminders" className="ntf-ov" actions={<Link className="ntf-more" to={notifyPath.schedules}>All schedules <ArrowRight size={13} /></Link>}>
          <ul className="ntf-next">
            {data.reminders.map((r) => (
              <li key={r.key}>
                <Link to={notifyPath.schedule(r.mi.scheduleId)}>
                  <b>{r.mi.subject}</b>
                  <span>
                    {triggerLabel(s.schedules.find((x) => x.id === r.mi.scheduleId)?.milestone)} {offLabel(r.offset)}
                  </span>
                  {r.adjusted && <em className="ntf-moved">moved to business day</em>}
                </Link>
                <small>{dueLabel(r.due, r.at)}</small>
              </li>
            ))}
            {!data.reminders.length && <li className="ntf-dim">No reminders scheduled</li>}
          </ul>
        </Panel>

        <Panel title="Needs attention" className="ntf-ov">
          <ul className="ntf-attn">
            {data.attention.map((a) => (
              <li key={a.label}>
                <Link to={a.to} className={a.value ? `is-on is-${a.tone}` : ''}>
                  <span>{a.label}</span>
                  <b>{a.value}</b>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="Latest" className="ntf-ov ntf-ov--flush" actions={<Link className="ntf-more" to={notifyPath.log}>Message Log <ArrowRight size={13} /></Link>}>
        <table className="ntf-table ntf-latest">
          <thead>
            <tr>
              <th>Notification</th>
              <th>Template / subject</th>
              <th>Recipient</th>
              <th>Channels</th>
              <th>State</th>
            </tr>
          </thead>
          <tbody>
            {data.latest.map((n) => {
              const st = stateOf(s, n);
              const ack = ['ACK_PENDING', 'ACK_OVERDUE'].includes(st) && n.ackDue;
              return (
                <tr key={n.id} onClick={() => navigate(`${notifyPath.log}?open=${n.id}`)}>
                  <td>
                    <span className="ntf-two">
                      <b>{n.id}</b>
                      <small>{when(n.createdAt)}</small>
                    </span>
                  </td>
                  <td>
                    <span className="ntf-two">
                      <b>{tmplName(s, n.templateKey)}</b>
                      <small>{n.subject}</small>
                    </span>
                  </td>
                  <td>
                    <b className="ntf-latest__who">{n.recipient.name}</b> <span className="ntf-dim">· {n.recipient.org}</span>
                  </td>
                  <td>
                    {n.messages.length ? (
                      <span className="ntf-chs">
                        {n.messages.map((m, i) => (
                          <ChannelChip key={`${m.channel}${i}`} channel={m.channel} state={m.state} />
                        ))}
                      </span>
                    ) : (
                      <span className="ntf-dim">—</span>
                    )}
                  </td>
                  <td>
                    <span className="ntf-two">
                      <NotifyStatePill state={st} />
                      {ack && <small className={st === 'ACK_OVERDUE' ? 'ntf-bad' : ''}>Acknowledge by {when(n.ackDue)}</small>}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}

/* =====================================================================================================
 * Message Log (27 Nov 2026): one row per message sent (or per notification still waiting), a State filter
 * in place of the old tabs; a row opens the notification from the right, as before
 * ===================================================================================================== */
const VIEWS = [
  { value: 'failed', label: 'Failed' },
  { value: 'ack', label: 'Awaiting acknowledgement' },
  { value: 'overdue', label: 'Acknowledgement overdue' },
  { value: 'held', label: 'Held · suppressed · skipped' },
  { value: 'resent', label: 'Resent' },
];
const inView = (view, n, st, m) =>
  view === ALL ||
  (view === 'failed' && (m ? failedMsg(m) : needsAction(st))) ||
  (view === 'ack' && st === 'ACK_PENDING') ||
  (view === 'overdue' && st === 'ACK_OVERDUE') ||
  (view === 'held' && ['DEFERRED', 'SUPPRESSED', 'SKIPPED', 'CANCELLED'].includes(st)) ||
  (view === 'resent' && (m ? Boolean(m.resendOf) : isResent(n)));

// phone numbers show their first and last digits only
const maskAddress = (ch, a = '') => (['SMS', 'WHATSAPP'].includes(ch) && a.replace(/\s/g, '').length > 8 ? `${a.slice(0, 8).trim()} *** ${a.slice(-4)}` : a);
// the line the recipient saw first on that channel: the email / letter subject or pop-up title; texts read "From the template"
function subjectFor(s, n, ch) {
  const v = s.templates.find((t) => t.key === n.templateKey)?.variants?.[ch];
  const line = ch === 'EMAIL' || ch === 'PRINT' ? v?.subject : ch === 'INAPP' || ch === 'WEB' ? v?.title : null;
  return line ? renderText(line, dataFor(n)).text : null;
}
const stamp = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).replace(',', ' ·').replace(/ (am|pm)$/i, (x) => x.toUpperCase()) : '—');

export function NotifyLogPage() {
  const s = useNotify();
  const [params, setParams] = useSearchParams();
  const view = VIEWS.some((v) => v.value === params.get('view')) ? params.get('view') : ALL;
  const channel = CHANNELS[params.get('channel')] ? params.get('channel') : null;
  const setParam = (k, v) => {
    const p = new URLSearchParams(params);
    if (v == null || v === ALL) p.delete(k);
    else p.set(k, v);
    setParams(p, { replace: true });
  };
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(() => params.get('open'));

  // a row per message; a notification with no message yet (held, suppressed, skipped…) is a row of its own
  const rows = useMemo(
    () =>
      s.notifications.flatMap((n) => {
        const st = stateOf(s, n);
        const tName = tmplName(s, n.templateKey);
        if (!n.messages.length) return [{ key: n.id, n, st, tName, m: null }];
        return n.messages.map((m) => ({ key: m.id, n, st, tName, m }));
      }),
    [s]
  );
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        inView(view, r.n, r.st, r.m) &&
        (!channel || r.m?.channel === channel) &&
        (!k || [r.m?.id, r.n.id, r.tName, r.n.subject, r.n.recipient.name, r.n.recipient.org, r.m?.address].some((v) => String(v ?? '').toLowerCase().includes(k)))
    );
  }, [rows, view, channel, q]);

  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_r, i) => <span className="muted num">{i + 1}</span> },
    {
      key: 'id',
      header: 'Notification',
      render: (r) => (
        <span className="ntf-two">
          <b className="ntf-mono">{r.m?.id ?? r.n.id}</b>
          <small>{r.m ? stamp(r.m.events?.[0]?.at ?? r.n.createdAt) : '—'}</small>
        </span>
      ),
    },
    {
      key: 'subject',
      header: 'Template / Subject',
      wrap: true,
      render: (r) => {
        const line = r.m ? subjectFor(s, r.n, r.m.channel) : null;
        return (
          <span className="ntf-two">
            {line ? <span className="ntf-line">{line}</span> : <span className="ntf-dim">{r.m ? 'From the template' : r.tName}</span>}
            <small className="ntf-mono">{r.n.subject}</small>
          </span>
        );
      },
    },
    {
      key: 'recipient',
      header: 'Recipient',
      wrap: true,
      render: (r) => (r.m && r.m.channel !== 'INAPP' ? maskAddress(r.m.channel, r.m.address) : <span>{r.n.recipient.name}</span>),
    },
    { key: 'channel', header: 'Channels', render: (r) => (r.m ? <ChannelChip channel={r.m.channel} /> : <span className="ntf-dim">—</span>) },
    {
      key: 'state',
      header: 'State',
      render: (r) => (
        <span className="ntf-two ntf-state">
          {r.m ? <MessageStatePill state={r.m.state} /> : <NotifyStatePill state={r.st} />}
          {(r.m?.failure?.reason || (!r.m && r.n.note)) && <small>{r.m?.failure?.reason ?? r.n.note}</small>}
        </span>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${r.m?.id ?? r.n.id}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'View', icon: Eye, onClick: () => setOpenId(r.n.id) }]} />
        </span>
      ),
    },
  ];

  return (
    <div className="ntf-page">
      <PageHeader title="Message Log" subtitle="Every notification, its channels and its state. Open one for the content exactly as sent, the delivery timeline and proof." />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Reference, recipient, template…"
          filters={[{ key: 'state', label: 'State', allLabel: 'Any state', value: view, options: VIEWS, onChange: (v) => setParam('view', v) }]}
          extra={
            channel && (
              <span className="ntf-filterchip">
                <ChannelChip channel={channel} />
                <button type="button" aria-label="Show every channel" onClick={() => setParam('channel', null)}>
                  <X size={12} />
                </button>
              </span>
            )
          }
          extraActive={Boolean(channel)}
          onClearExtra={() => setParam('channel', null)}
        />
        <DataTable pageSize={10} rowKey="key" rows={shown} columns={columns} onRowClick={(r) => setOpenId(r.n.id)} rowClass={(r) => (r.m ? (failedMsg(r.m) ? 'ntf-row--bad' : '') : needsAction(r.st) ? 'ntf-row--bad' : '')} empty={<EmptyState icon={SearchX} title="No messages match" description="Try a different word or state, or clear them." />} />
      </Panel>

      <NotificationDrawer id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

/* ---------- one notification, from the right ---------- */
function NotificationDrawer({ id, onClose }) {
  const s = useNotify();
  const toast = useToast();
  const n = id ? s.notifications.find((x) => x.id === id) : null;
  const [tab, setTab] = useState(null);
  const [modal, setModal] = useState(null);
  const t = n ? s.templates.find((x) => x.key === n.templateKey) : null;
  const st = n ? stateOf(s, n) : null;
  const tone = st ? STATE_TONE_HERO[NOTIFICATION_STATES[st]?.tone] ?? 'slate' : 'slate';
  const sentChannels = n ? [...new Set(n.messages.map((m) => m.channel))].filter((c) => t?.variants?.[c]) : [];
  const variantChannels = t ? CHANNEL_KEYS.filter((c) => t.variants?.[c]) : [];
  const pvChannels = sentChannels.length ? sentChannels : variantChannels;
  const pv = pvChannels.includes(tab) ? tab : pvChannels[0];
  const rule = n ? s.rules.find((r) => r.id === n.ruleId) ?? s.schedules.find((x) => x.id === n.ruleId) : null;
  const canCancel = n && (n.state === 'DEFERRED' || n.messages.some((m) => ['QUEUED', 'FAILED'].includes(m.state))) && st !== 'CANCELLED';
  const canAckBehalf = n && n.ackRequired && !n.ack;
  const pendingBehalf = n && s.approvals.some((a) => a.kind === 'ACK_ON_BEHALF' && a.subjectId === n.id && a.status === 'PENDING');

  const close = () => {
    setTab(null);
    setModal(null);
    onClose();
  };
  const done = (r, msg) => {
    if (r?.error) return toast(r.error, { tone: 'warning' });
    toast(msg);
    setModal(null);
  };

  const exportProof = () => {
    const rec = {
      record: 'Proof of notification',
      generatedAt: new Date().toISOString(),
      generatedBy: s.user,
      notification: n.id,
      template: { key: n.templateKey, name: t?.name, version: n.templateVersion },
      rule: n.ruleId,
      category: CATEGORIES[n.category]?.label,
      priority: n.priority,
      trigger: triggerLabel(n.trigger),
      subject: n.subject,
      contentHash: n.contentHash,
      recipient: n.recipient,
      createdAt: n.createdAt,
      state: NOTIFICATION_STATES[st]?.label,
      messages: n.messages.map((m) => ({ id: m.id, channel: channelLabel(m.channel), address: m.address, provider: m.provider, providerRef: m.providerRef, state: m.state, failure: m.failure, resendOf: m.resendOf, by: m.by, reason: m.reason, events: m.events })),
      acknowledgement: n.ackRequired ? { required: true, deadline: n.ackDue, ...(n.ack ?? { given: false }) } : { required: false },
      escalations: n.escalations,
    };
    const blob = new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proof-${n.id}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Proof of ${n.id} exported.`);
  };

  return (
    <Drawer
      open={Boolean(n)}
      onClose={close}
      className="ntf-ndrawer"
      title={n ? n.id : ''}
      subtitle={n ? `${t?.name ?? n.templateKey} · v${n.templateVersion}` : ''}
      footer={
        n ? (
          <div className="ntf-nd__foot">
            <Button variant="neutral" block={false} onClick={exportProof}>
              <Download size={15} />
              Export proof
            </Button>
            <span className="ntf-nd__grow" />
            {canCancel && (
              <Button variant="neutral" block={false} onClick={() => setModal('cancel')}>
                <XCircle size={15} />
                Cancel
              </Button>
            )}
            {canAckBehalf && (
              <Button variant="neutral" block={false} disabled={pendingBehalf} onClick={() => setModal('behalf')}>
                <PhoneCall size={15} />
                {pendingBehalf ? 'Acknowledgement waiting for approval' : 'Record acknowledgement'}
              </Button>
            )}
            {variantChannels.length > 0 && (
              <Button block={false} onClick={() => setModal('resend')}>
                <RotateCcw size={15} />
                Resend
              </Button>
            )}
          </div>
        ) : null
      }
    >
      {n && (
        <div className="ntf-nd">
          <section className={`ntf-nd__hero ntf-nd__hero--${tone}`}>
            <div>
              <small>{when(n.createdAt)} · {triggerLabel(n.trigger)}</small>
              <b>{n.recipient.name}</b>
              <span>{n.recipient.kind === 'Staff' ? 'Staff · Meristem Securities' : `${n.recipient.org} · ${n.recipient.purpose} contact`}</span>
            </div>
            <div className="ntf-nd__pills">
              <NotifyStatePill state={st} />
              <PriorityPill priority={n.priority} />
              <CategoryPill category={n.category} />
            </div>
          </section>

          {n.note && <p className={`ntf-banner ntf-banner--${st === 'DEFERRED' ? 'blue' : 'slate'}`}>{n.note}</p>}
          {n.refreshOf && <p className="ntf-banner ntf-banner--blue">Refreshed resend of {n.refreshOf}: re-rendered from current data with template v{n.templateVersion}.</p>}
          {n.refreshedAs && <p className="ntf-banner ntf-banner--blue">Resent refreshed as {n.refreshedAs}.</p>}

          <dl className="ntf-facts">
            <div>
              <dt>Template</dt>
              <dd>
                {t ? <Link to={notifyPath.template(t.key)}>{t.name}</Link> : n.templateKey} · v{n.templateVersion}
              </dd>
            </div>
            <div>
              <dt>Rule</dt>
              <dd>{rule ? `${n.ruleId} · ${rule.name ?? triggerLabel(rule.milestone)}` : n.ruleId}</dd>
            </div>
            <div>
              <dt>About</dt>
              <dd>{n.subject}</dd>
            </div>
            <div>
              <dt>Language</dt>
              <dd>{n.language}</dd>
            </div>
          </dl>

          {pvChannels.length > 0 && (
            <section className="ntf-nd__card">
              <div className="ntf-nd__cardhead">
                <h3>{n.messages.length ? 'Content as sent' : 'Content (not sent)'}</h3>
                {pvChannels.length > 1 && <SegmentedControl size="sm" label="Channel" options={pvChannels.map((c) => ({ value: c, label: channelLabel(c), icon: CHANNELS[c].icon }))} value={pv} onChange={setTab} />}
              </div>
              <div className="ntf-nd__pv">
                <MessagePreview template={t} channel={pv} data={dataFor(n)} brand={s.brand} device="mobile" />
              </div>
              <p className="ntf-hash">
                Stored content · <span className="ntf-mono">{n.contentHash}</span>
              </p>
            </section>
          )}

          <section className="ntf-nd__card">
            <h3>Messages</h3>
            {n.messages.length === 0 && <p className="ntf-dim">No message was created.</p>}
            <ol className="ntf-msgs">
              {n.messages.map((m) => (
                <li key={m.id} className={`ntf-msg ntf-msg--${m.state.toLowerCase()}`}>
                  <div className="ntf-msg__head">
                    <ChannelChip channel={m.channel} />
                    <span className="ntf-two">
                      <b>{m.address}</b>
                      <small>
                        {m.provider} · <span className="ntf-mono">{m.providerRef}</span>
                      </small>
                    </span>
                    <MessageStatePill state={m.state} />
                  </div>
                  {(m.fallbackOf || m.resendOf) && (
                    <p className="ntf-msg__why">
                      {m.fallbackOf ? `Fallback after ${m.fallbackOf} could not deliver` : `Resend of ${m.resendOf}${m.mode ? ` (${m.mode === 'REFRESHED' ? 'refreshed' : m.mode === 'CORRECTED' ? 'corrected address' : 'as sent'})` : ''}${m.by ? ` by ${m.by}` : ''}${m.reason ? ` — ${m.reason}` : ''}`}
                    </p>
                  )}
                  {m.failure && (
                    <p className="ntf-msg__fail">
                      <b>{FAILURES[m.failure.cls]?.label ?? m.failure.cls}</b> — {m.failure.reason}
                      <small>{FAILURES[m.failure.cls]?.handling}</small>
                    </p>
                  )}
                  <ul className="ntf-events">
                    {m.events.map((e, i) => (
                      <li key={i} className={`is-${e.state.toLowerCase()}`}>
                        <i />
                        <span className="ntf-events__time">{when(e.at)}</span>
                        <b>{e.state.charAt(0) + e.state.slice(1).toLowerCase()}</b>
                        <span>{e.note}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>

          <section className="ntf-nd__card">
            <h3>Acknowledgement</h3>
            {!n.ackRequired ? (
              <p className="ntf-dim">Not required for this notification.</p>
            ) : (
              <>
                <dl className="ntf-facts ntf-facts--tight">
                  <div>
                    <dt>Deadline</dt>
                    <dd className={st === 'ACK_OVERDUE' ? 'ntf-bad' : ''}>{when(n.ackDue)}</dd>
                  </div>
                  <div>
                    <dt>From</dt>
                    <dd>Any one recipient</dd>
                  </div>
                  {n.ack ? (
                    <>
                      <div>
                        <dt>Acknowledged by</dt>
                        <dd>
                          {n.ack.by} · {when(n.ack.at)}
                        </dd>
                      </div>
                      <div>
                        <dt>How</dt>
                        <dd>{n.ack.mechanism}</dd>
                      </div>
                      <div className="is-wide">
                        <dt>Evidence</dt>
                        <dd>
                          {n.ack.from}
                          {n.ack.checkedBy ? ` · checked by ${n.ack.checkedBy}` : ''}
                        </dd>
                      </div>
                    </>
                  ) : (
                    <div className="is-wide">
                      <dt>Status</dt>
                      <dd className={st === 'ACK_OVERDUE' ? 'ntf-bad' : ''}>{st === 'ACK_OVERDUE' ? 'Overdue — escalation has run' : pendingBehalf ? 'Recorded on behalf; waiting for approval' : 'Waiting for the recipient'}</dd>
                    </div>
                  )}
                </dl>
                {n.escalations.length > 0 && (
                  <ul className="ntf-escal">
                    {n.escalations.map((e, i) => (
                      <li key={i}>
                        <TriangleAlert size={14} />
                        <span>
                          <b>{e.to}</b> · {when(e.at)}
                          <small>{e.note}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {n && modal === 'resend' && (
        <ResendModal
          n={n}
          channels={variantChannels}
          onClose={() => setModal(null)}
          onSubmit={(o) => done(notifyActions.resend(n.id, o), o.mode === 'REFRESHED' ? `${n.id} resent refreshed as a new notification.` : `${n.id} resent on ${channelLabel(o.channel)}.`)}
        />
      )}
      {n && modal === 'cancel' && <ReasonModal title="Cancel notification" lead={`Queued or held messages of ${n.id} stop.`} initial="Duplicate after a deal amendment" action="Cancel notification" danger onClose={() => setModal(null)} onSubmit={(reason) => done(notifyActions.cancel(n.id, reason), `${n.id} cancelled.`)} />}
      {n && modal === 'behalf' && <BehalfModal n={n} onClose={() => setModal(null)} onSubmit={(o) => done(notifyActions.requestAckOnBehalf(n.id, o), 'Acknowledgement sent for approval in Home › My Work.')} />}
    </Drawer>
  );
}

const MODES = [
  { value: 'AS_SENT', label: 'As sent', hint: 'The stored content, exactly as sent, to the same recipient' },
  { value: 'REFRESHED', label: 'Refreshed', hint: 'Re-rendered from current data with the current template version, as a new notification linked to this one' },
  { value: 'CORRECTED', label: 'Corrected address', hint: 'The stored content to an address corrected on the counterparty record' },
];
function ResendModal({ n, channels, onClose, onSubmit }) {
  const last = n.messages[n.messages.length - 1];
  const firstOk = channels.find((c) => !n.messages.some((m) => m.channel === c && BAD.includes(m.state))) ?? channels[0];
  const [mode, setMode] = useState('AS_SENT');
  const [channel, setChannel] = useState(last && channels.includes(last.channel) && !BAD.includes(last.state) ? last.channel : firstOk);
  const prev = [...n.messages].reverse().find((m) => m.channel === channel);
  const [address, setAddress] = useState(prev?.address ?? '');
  const [reason, setReason] = useState('Counterparty asked for a copy');
  const [tried, setTried] = useState(false);
  const submit = () => {
    setTried(true);
    if (!reason.trim() || (mode === 'CORRECTED' && !address.trim())) return;
    onSubmit({ mode, channel, address: mode === 'CORRECTED' ? address.trim() : undefined, reason: reason.trim() });
  };
  return (
    <Modal
      open
      size="md"
      title="Resend notification"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button block={false} onClick={submit}>
            Resend
          </Button>
        </>
      }
    >
      <SegmentedControl label="Resend" size="sm" options={MODES} value={mode} onChange={setMode} />
      <SelectField
        label="Channel"
        required
        options={channels.map((c) => ({ value: c, label: channelLabel(c) }))}
        value={channel}
        onChange={(e) => {
          setChannel(e.target.value);
          setAddress([...n.messages].reverse().find((m) => m.channel === e.target.value)?.address ?? '');
        }}
      />
      {mode === 'CORRECTED' && <TextField label="Corrected address" required value={address} error={tried && !address.trim() ? 'Enter the corrected address.' : undefined} onChange={(e) => setAddress(e.target.value)} />}
      <TextAreaField label="Reason" required rows={3} maxLength={250} value={reason} error={tried && !reason.trim() ? 'Give a reason.' : undefined} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

function ReasonModal({ title, lead, initial = '', action, danger = false, onClose, onSubmit }) {
  const [reason, setReason] = useState(initial);
  const [tried, setTried] = useState(false);
  return (
    <Modal
      open
      size="md"
      title={title}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} block={false} onClick={() => (setTried(true), reason.trim() && onSubmit(reason.trim()))}>
            {action}
          </Button>
        </>
      }
    >
      {lead && <p className="ntf-modal-note">{lead}</p>}
      <TextAreaField label="Reason" required rows={3} maxLength={250} value={reason} error={tried && !reason.trim() ? 'Give a reason.' : undefined} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

function BehalfModal({ n, onClose, onSubmit }) {
  const [how, setHow] = useState('Phone');
  const [evidence, setEvidence] = useState(`Call recording REC-${n.id.slice(4, 10)}-${String(n.id.slice(-4))}`);
  const [tried, setTried] = useState(false);
  return (
    <Modal
      open
      size="md"
      title="Record acknowledgement on behalf"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button block={false} onClick={() => (setTried(true), evidence.trim() && onSubmit({ how, evidence: evidence.trim() }))}>
            Send for approval
          </Button>
        </>
      }
    >
      <dl className="deal-info">
        <div>
          <dt>Recipient</dt>
          <dd>{n.recipient.name}</dd>
        </div>
        <div>
          <dt>About</dt>
          <dd>{n.subject}</dd>
        </div>
      </dl>
      <SelectField label="Received by" required options={['Phone', 'Letter', 'In person']} value={how} onChange={(e) => setHow(e.target.value)} />
      <TextField label="Evidence" required value={evidence} error={tried && !evidence.trim() ? 'Attach the evidence.' : undefined} onChange={(e) => setEvidence(e.target.value)} />
    </Modal>
  );
}

/* =====================================================================================================
 * My Notifications (the notification centre)
 * ===================================================================================================== */
const OPEN_PATH = {
  'task.assigned': '/home',
  'limit.breach-alert': LIMIT_BASE,
  'accrual.run-incomplete': `${ACCRUALS_BASE}/run`,
  'message.nack': `${MESSAGING_BASE}/outgoing`,
  'security.new-device': '/home',
};

export function NotifyCentrePage() {
  const s = useNotify();
  const items = useMyNotifications();
  const navigate = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState('all');
  const [category, setCategory] = useState(ALL);
  const withState = useMemo(() => items.map((n) => ({ ...n, st: stateOf(s, n), t: s.templates.find((x) => x.key === n.templateKey) })), [items, s]);
  const unread = withState.filter((n) => !n.read);
  const toAck = withState.filter((n) => n.ackRequired && !n.ack);
  const base = tab === 'unread' ? unread : tab === 'ack' ? toAck : withState;
  const list = base.filter((n) => category === ALL || n.category === category).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const groups = [];
  for (const n of list) {
    const key = dayKey(n.createdAt);
    if (groups.at(-1)?.key !== key) groups.push({ key, label: dayLabel(n.createdAt), items: [] });
    groups.at(-1).items.push(n);
  }
  const cats = [...new Set(withState.map((n) => n.category))].map((c) => ({ value: c, label: CATEGORIES[c]?.label ?? c }));

  const open = (n) => {
    notifyActions.markRead(n.id, true);
    navigate(OPEN_PATH[n.templateKey] ?? '/home');
  };
  const ack = (n) => {
    const r = notifyActions.acknowledge(n.id);
    if (r?.error) return toast(r.error, { tone: 'warning' });
    toast('Acknowledged.');
  };

  return (
    <div className="inbox ntf-centre">
      <PageHeader
        title={<TitleInfo info="Everything Egora told you in the app: tasks, alerts and security notices. Items that need it carry an Acknowledge button; your acknowledgement is the evidence.">My Notifications</TitleInfo>}
        actions={
          unread.length > 0 ? (
            <Button variant="neutral" block={false} className="btn--sm" onClick={() => notifyActions.markAllRead()}>
              <CheckCheck size={14} />
              Mark all read
            </Button>
          ) : null
        }
      />
      <div className="ntf-centre__bar">
        <Tabs
          label="My notifications"
          tabs={[
            { value: 'all', label: 'All', count: withState.length },
            { value: 'unread', label: 'Unread', count: unread.length },
            { value: 'ack', label: 'To acknowledge', count: toAck.length },
          ]}
          value={tab}
          onChange={setTab}
        />
        <FilterSelect label="Category" value={category} allLabel="All categories" options={cats} onChange={setCategory} />
      </div>

      <section className="inbox__panel">
        {list.length === 0 ? (
          <EmptyState icon={Inbox} title={tab === 'ack' ? 'Nothing to acknowledge' : tab === 'unread' ? 'You’re all caught up' : 'No notifications'} />
        ) : (
          groups.map((g) => (
            <div key={g.key}>
              <h2 className="inbox__day">{g.label}</h2>
              <ul className="inbox__list">
                {g.items.map((n) => {
                  const Icon = CAT_ICON[n.category] ?? BellRing;
                  const v = n.t?.variants?.INAPP ?? n.t?.variants?.WEB;
                  const d = dataFor(n);
                  const title = v ? renderText(v.title, d).text : n.t?.name ?? n.templateKey;
                  const body = v ? renderText(v.body, d, { trigger: n.trigger, maskSensitive: true }).text : n.subject;
                  const overdue = n.st === 'ACK_OVERDUE';
                  return (
                    <li key={n.id} className={`inbox-item ntf-ci${n.read ? '' : ' is-unread'}${overdue ? ' is-overdue' : ''}`}>
                      <button type="button" className="inbox-item__main ntf-ci__main" onClick={() => open(n)}>
                        <span className="inbox-item__dot" aria-label={n.read ? undefined : 'Unread'} />
                        <span className={`ntf-ci__ico pastel-${CAT_PASTEL[n.category] ?? 0}`} aria-hidden="true">
                          <Icon size={13} strokeWidth={1.9} />
                        </span>
                        <span className="inbox-item__text">
                          <span className="inbox-item__line">
                            <b>{title}</b>
                          </span>
                          <span className="inbox-item__snippet">{body}</span>
                        </span>
                        <span className="ntf-ci__pri">{['CRITICAL', 'HIGH'].includes(n.priority) && <PriorityPill priority={n.priority} />}</span>
                        <span className="inbox-item__where">{CATEGORIES[n.category]?.label}</span>
                        <time className="inbox-item__time" dateTime={n.createdAt}>
                          {when(n.createdAt)}
                        </time>
                      </button>
                      <span className="ntf-ci__ack">
                        {n.ackRequired && n.ack && (
                          <span className="ntf-ci__done" title={`Acknowledged ${when(n.ack.at)}`}>
                            <CheckCircle2 size={13} />
                            Acknowledged
                          </span>
                        )}
                        {n.ackRequired && !n.ack && (
                          <button type="button" className={`ntf-ci__ackbtn${overdue ? ' is-overdue' : ''}`} onClick={() => ack(n)} title={overdue ? `Overdue since ${when(n.ackDue)}` : `Due ${when(n.ackDue)}`}>
                            <Check size={13} />
                            Acknowledge
                          </button>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
