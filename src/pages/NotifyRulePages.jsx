import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlarmClock, ArrowRight, BellRing, CalendarClock, CalendarDays, Clock3, FileText, Filter, Gauge, MoreHorizontal, Pencil, Plus, Power, Radio, Repeat, SearchX, ShieldAlert, Siren, Users, Workflow, X, Zap } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import SearchField from '../components/SearchField.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import FormButtons from '../components/FormButtons.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import MultiSelectField from '../components/MultiSelectField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useToast } from '../components/Toast.jsx';
import { CH_PASTEL, ChannelChip, ChannelChips, NotifyStatePill, PriorityPill } from '../components/NotifyShared.jsx';
import { CHANNELS, CHANNEL_KEYS, EVENTS, FAILURES, MILESTONES, PRIORITIES, RECIPIENT_KINDS, RETRY, channelLabel, triggerLabel } from '../data/notifications/config.js';
import { ADJUST_LABEL, offsetLabel, reminderDates } from '../data/notifications/engine.js';
import { notifyActions, notifyPath, remindersOf, stateOf, useNotify } from '../data/notifications/store.js';
import { formatDate, formatDateTime, timeAgo } from '../utils/format.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './NotifyRules.css';

/*
 * Notifications › Rules, Milestone Schedules and Channels & Controls (design §A6, §A7, §A8, §A12, §B5, §B7).
 * Rules map an event or milestone to a template, recipients and a channel plan; schedules hang reminders on a deal's
 * dates; Channels & Controls holds providers, retries, quiet hours, caps, sandbox mode and the kill switches.
 * Rule changes go to Home › My Work for a second person.
 */

const sourceOf = (key) => (EVENTS[key] ? EVENTS[key].source : MILESTONES[key] ? `${MILESTONES[key].product} milestone` : '—');
const isMilestone = (key) => Boolean(MILESTONES[key]);
const RULE_STATE = { ACTIVE: ['green', 'Active'], PENDING: ['amber', 'Pending approval'], REJECTED: ['red', 'Rejected'] };
const RuleStatePill = ({ rule }) => (rule.killed ? <StatusPill tone="red" label="Killed" /> : <StatusPill tone={RULE_STATE[rule.state]?.[0] ?? 'slate'} label={RULE_STATE[rule.state]?.[1] ?? rule.state} />);
const dayGap = (today, d) => {
  const n = Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
  return n === 0 ? 'Today' : n > 0 ? `In ${n} day${n === 1 ? '' : 's'}` : `${-n} day${n === -1 ? '' : 's'} ago`;
};
const REM_TONE = { SENT: 'green', SCHEDULED: 'blue', SKIPPED: 'slate', CANCELLED: 'red' };
const offsetsText = (o) => o.map(offsetLabel).join(' · ');
const hoursText = (h) => (h < 1 ? `${Math.round(h * 60)} min` : `${h} h`);
const TRIGGER_OPTIONS = [...Object.entries(EVENTS).map(([value, e]) => ({ value, label: `Event · ${e.label}` })), ...Object.entries(MILESTONES).map(([value, m]) => ({ value, label: `Milestone · ${m.label}` }))];
const PRIORITY_OPTIONS = Object.entries(PRIORITIES).map(([value, p]) => ({ value, label: p.label }));
const CH_OPTIONS = CHANNEL_KEYS.map((k) => ({ value: k, label: CHANNELS[k].label }));
const WINDOWS = ['5 min', '10 min', '30 min', '1 h', '24 h'];
const DIGESTS = ['No', 'Morning digest at 08:00 (normal priority)', 'Hourly digest (low priority)', 'End-of-day digest at 17:00'];

function useResult() {
  const toast = useToast();
  return (res, ok) => {
    if (res?.error) {
      toast(res.error, { tone: 'warning' });
      return false;
    }
    if (ok) toast(typeof ok === 'function' ? ok(res) : ok);
    return true;
  };
}

/* ---------- the rule form (New page and inline edit share it) ---------- */
const formOf = (r) => ({
  name: r.name,
  trigger: r.trigger,
  conditions: r.conditions ?? '',
  templateKey: r.templateKey,
  recipients: r.recipients ?? [],
  together: r.plan?.together ?? [],
  fallback: r.plan?.fallback ?? [],
  priority: r.priority,
  ackRequired: Boolean(r.ack?.required),
  ackHours: String(r.ack?.hours ?? 24),
  ackFrom: r.ack?.from ?? 'any',
  escalation: r.escalation === '—' ? '' : r.escalation ?? '',
  dedupeWindow: r.dedupe?.window ?? '10 min',
  digest: r.digest ?? 'No',
});
const specOf = (f) => ({
  name: f.name.trim(),
  trigger: f.trigger,
  conditions: f.conditions.trim() || 'Every deal',
  templateKey: f.templateKey,
  recipients: f.recipients,
  plan: { together: f.together, fallback: f.fallback.filter((c) => !f.together.includes(c)) },
  priority: f.priority,
  ack: f.ackRequired ? { required: true, hours: Number(f.ackHours), from: f.ackFrom } : { required: false },
  escalation: f.escalation.trim() || '—',
  dedupe: { key: 'event + recipient + template', window: f.dedupeWindow },
  digest: f.digest,
});
function ruleErrors(f, templates) {
  const e = {};
  if (!f.name.trim()) e.name = 'Name the rule.';
  if (!f.trigger) e.trigger = 'Choose a trigger.';
  if (!templates.some((t) => t.key === f.templateKey)) e.templateKey = 'Choose a template for this trigger.';
  if (!f.recipients.length) e.recipients = 'Add at least one recipient.';
  if (!f.together.length) e.together = 'Choose at least one channel.';
  if (f.ackRequired && !(Number(f.ackHours) > 0)) e.ackHours = 'Enter a deadline in hours.';
  return e;
}
const templatesFor = (s, trigger) => s.templates.filter((t) => t.trigger === trigger && t.state !== 'RETIRED');

function RuleFields({ f, set, err, s, part }) {
  const tpls = templatesFor(s, f.trigger);
  const recOptions = [...new Set([...RECIPIENT_KINDS, ...f.recipients])];
  const pickTrigger = (trigger) => set({ trigger, templateKey: templatesFor(s, trigger)[0]?.key ?? '' });
  const rule = (
    <>
      <TextField label="Rule name" required value={f.name} error={err('name')} onChange={(e) => set({ name: e.target.value })} />
      <SelectField label="Trigger" required options={TRIGGER_OPTIONS} value={f.trigger} error={err('trigger')} onChange={(e) => pickTrigger(e.target.value)} />
      <TextField label="Conditions" value={f.conditions} onChange={(e) => set({ conditions: e.target.value })} />
      <SelectField label="Template" required options={tpls.map((t) => ({ value: t.key, label: `${t.name} (v${t.version})` }))} placeholder={tpls.length ? 'Select…' : 'No template for this trigger'} value={f.templateKey} error={err('templateKey')} onChange={(e) => set({ templateKey: e.target.value })} />
    </>
  );
  const plan = (
    <>
      <MultiSelectField label="Recipients" required options={recOptions} value={f.recipients} error={err('recipients')} onChange={(recipients) => set({ recipients })} />
      <MultiSelectField label="Channels, together" required options={CH_OPTIONS} value={f.together} error={err('together')} onChange={(together) => set({ together, fallback: f.fallback.filter((c) => !together.includes(c)) })} />
      <MultiSelectField label="Fallback order" options={CH_OPTIONS.filter((o) => !f.together.includes(o.value))} value={f.fallback} onChange={(fallback) => set({ fallback })} />
      <SelectField label="Priority" required options={PRIORITY_OPTIONS} value={f.priority} onChange={(e) => set({ priority: e.target.value })} />
    </>
  );
  const ack = (
    <>
      <div className="ntr-toggle-cell">
        <ToggleField label="Acknowledgement required" checked={f.ackRequired} onChange={(ackRequired) => set({ ackRequired })} />
      </div>
      {f.ackRequired && (
        <>
          <TextField label="Deadline (hours)" required inputMode="decimal" value={f.ackHours} error={err('ackHours')} onChange={(e) => set({ ackHours: e.target.value })} />
          <SelectField
            label="From"
            options={[
              { value: 'any', label: 'Any one recipient' },
              { value: 'all', label: 'Every recipient' },
            ]}
            value={f.ackFrom}
            onChange={(e) => set({ ackFrom: e.target.value })}
          />
        </>
      )}
      <TextField label="Escalation" value={f.escalation} onChange={(e) => set({ escalation: e.target.value })} />
    </>
  );
  const controls = (
    <>
      <SelectField label="De-duplication window" options={WINDOWS} value={f.dedupeWindow} onChange={(e) => set({ dedupeWindow: e.target.value })} />
      <SelectField label="Digest" options={DIGESTS} value={f.digest} onChange={(e) => set({ digest: e.target.value })} />
    </>
  );
  if (part === 'rule') return rule;
  if (part === 'plan') return plan;
  if (part === 'ack') return ack;
  if (part === 'controls') return controls;
  return (
    <>
      {rule}
      {plan}
      {ack}
      {controls}
    </>
  );
}

/* ---------- the rule as a flow: trigger → conditions → template → recipients → channels → priority → ack → escalation ---------- */
function FlowStrip({ rule, s }) {
  const t = s.templates.find((x) => x.key === rule.templateKey);
  const steps = [
    { icon: Zap, hue: 0, label: isMilestone(rule.trigger) ? 'Milestone' : 'Event', value: triggerLabel(rule.trigger), sub: sourceOf(rule.trigger) },
    { icon: Filter, hue: 5, label: 'Conditions', value: rule.conditions || 'Every deal' },
    { icon: FileText, hue: 1, label: 'Template', value: t ? <Link className="ntr-link" to={notifyPath.template(t.key)}>{t.name}</Link> : rule.templateKey, sub: t ? `v${t.version}` : null },
    { icon: Users, hue: 2, label: 'Recipients', value: rule.recipients.join(' · ') },
    {
      icon: Radio,
      hue: 3,
      label: 'Channels',
      value: (
        <span className="ntr-plan">
          <ChannelChips channels={rule.plan.together} small={false} />
          {rule.plan.fallback?.length > 0 && (
            <>
              <small>if it fails permanently</small>
              <span className="ntr-plan__fb">
                {rule.plan.fallback.map((c, i) => (
                  <Fragment key={c}>
                    {i > 0 && <ArrowRight size={12} />}
                    <ChannelChip channel={c} />
                  </Fragment>
                ))}
              </span>
            </>
          )}
        </span>
      ),
    },
    { icon: Gauge, hue: 4, label: 'Priority', value: <PriorityPill priority={rule.priority} />, sub: PRIORITIES[rule.priority]?.send },
    { icon: BellRing, hue: 0, label: 'Acknowledgement', value: rule.ack?.required ? `Within ${hoursText(rule.ack.hours)}` : 'Not required', sub: rule.ack?.required ? (rule.ack.from === 'all' ? 'From every recipient' : 'From any one recipient') : null },
    { icon: Siren, hue: 4, label: 'Escalation', value: rule.escalation && rule.escalation !== '—' ? rule.escalation : 'None' },
  ];
  return (
    <div className="ntr-flowbox">
    <ol className="ntr-flow">
      {steps.map((x, i) => {
        const Icon = x.icon;
        return (
          <li key={x.label} className={`pastel-${x.hue}`}>
            <span className="ntr-flow__ico">
              <Icon size={15} strokeWidth={1.9} />
            </span>
            <span className="ntr-flow__body">
              <small>{x.label}</small>
              <b>{x.value}</b>
              {x.sub && <em>{x.sub}</em>}
            </span>
            {i < steps.length - 1 && <ArrowRight className="ntr-flow__arrow" size={14} />}
          </li>
        );
      })}
    </ol>
    </div>
  );
}

/* ---------- a note before a kill switch flips ---------- */
function KillModal({ open, title, on, onClose, onConfirm }) {
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  if (!open) return null;
  return (
    <Modal
      open
      size="sm"
      title={title}
      icon={Power}
      tone={on ? 'danger' : 'neutral'}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button variant={on ? 'danger' : 'primary'} block={false} onClick={() => (setTried(true), note.trim() && onConfirm(note.trim()))}>
            {on ? 'Stop it now' : 'Turn back on'}
          </Button>
        </>
      }
    >
      <TextAreaField label="Note" required rows={3} maxLength={200} value={note} error={tried && !note.trim() ? 'Say why.' : undefined} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

/* ---------- list-left / record-right shell ---------- */
function SplitView({ title, back, newTo, items, currentId, itemTitle, itemSubtitle, itemRight, pathOf, actions, children }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return items.filter((x) => !n || `${itemTitle(x)} ${itemSubtitle(x)}`.toLowerCase().includes(n));
  }, [items, q, itemTitle, itemSubtitle]);
  return (
    <div className="ntr-page country-page">
      <PageHeader
        backTo={back}
        title={
          <span className="page-header__title-combo">
            {title}
            {newTo && (
              <IconButton label={`New ${title.toLowerCase()}`} variant="ghost" className="page-header__title-add" onClick={() => navigate(newTo)}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={actions}
      />
      <div className="country-split">
        <aside className="country-mini" aria-label={title}>
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => {
              const on = x.id === currentId;
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${on ? ' is-current' : ''}`} aria-current={on ? 'true' : undefined} onClick={() => navigate(pathOf(x))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{itemTitle(x)}</span>
                      {itemRight?.(x)}
                    </span>
                    <span className="picker__subtitle">{itemSubtitle(x)}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>
        <div className="country-main" key={currentId}>
          {children}
        </div>
      </div>
    </div>
  );
}

const NotFound = ({ back, what }) => (
  <div className="ntr-page country-page">
    <PageHeader backTo={back} title={what} />
    <Panel>
      <EmptyState icon={SearchX} title={`${what} not found`} description="Go back to the list to pick another." />
    </Panel>
  </div>
);

/* ================= Rules ================= */
export function NotifyRulesPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return s.rules.filter((r) => !n || `${r.id} ${r.name} ${triggerLabel(r.trigger)} ${r.templateKey}`.toLowerCase().includes(n));
  }, [s.rules, q]);
  const tplName = (k) => s.templates.find((t) => t.key === k)?.name ?? k;
  const columns = [
    { key: 'name', header: 'Rule', sortValue: (r) => r.name, render: (r) => <span className="ntr-two"><b>{r.name}</b><small>{r.id}</small></span> },
    { key: 'trigger', header: 'Trigger', sortValue: (r) => triggerLabel(r.trigger), render: (r) => <span className="ntr-two"><span>{triggerLabel(r.trigger)}</span><small>{sourceOf(r.trigger)}</small></span> },
    { key: 'template', header: 'Template', render: (r) => tplName(r.templateKey), wrap: true },
    {
      key: 'plan',
      header: 'Channels',
      render: (r) => (
        <span className="ntr-planmini">
          <ChannelChips channels={r.plan.together} />
          {r.plan.fallback?.length > 0 && (
            <>
              <ArrowRight size={11} />
              <ChannelChips channels={r.plan.fallback} />
            </>
          )}
        </span>
      ),
    },
    { key: 'priority', header: 'Priority', sortValue: (r) => Object.keys(PRIORITIES).indexOf(r.priority), render: (r) => <PriorityPill priority={r.priority} /> },
    { key: 'ack', header: 'Acknowledgement', render: (r) => (r.ack?.required ? `Within ${hoursText(r.ack.hours)}` : <span className="muted">—</span>) },
    { key: 'state', header: 'Status', render: (r) => <RuleStatePill rule={r} /> },
  ];
  return (
    <div className="ntr-page">
      <PageHeader
        title="Notification Rules"
        actions={
          <Button block={false} onClick={() => navigate(notifyPath.newRule)}>
            <Plus size={16} />
            New Rule
          </Button>
        }
      />
      <Panel title="Rules" count={rows.length}>
        <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search rule, trigger or template…" />
        <DataTable compact pageSize={10} rows={rows} columns={columns} rowClass={(r) => (r.killed ? 'row-muted' : '')} onRowClick={(r) => navigate(notifyPath.rule(r.id))} empty={<EmptyState icon={SearchX} title="No matching rules" />} />
      </Panel>
    </div>
  );
}

export function NotifyRulePage() {
  const { id } = useParams();
  const s = useNotify();
  const result = useResult();
  const rule = s.rules.find((r) => r.id === id);
  const [form, setForm] = useState(null);
  const [tried, setTried] = useState(false);
  const [killing, setKilling] = useState(false);
  useEffect(() => {
    setForm(null);
    setTried(false);
  }, [id]);
  if (!rule) return <NotFound back={notifyPath.rules} what="Rule" />;

  const editing = Boolean(form);
  const errors = editing ? ruleErrors(form, templatesFor(s, form.trigger)) : {};
  const set = (p) => setForm((f) => ({ ...f, ...p }));
  const save = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    if (result(notifyActions.saveRule(rule.id, specOf(form)), `${rule.id} changed — sent for approval in My Work.`)) setForm(null);
  };
  const recent = s.notifications.filter((n) => n.ruleId === rule.id).slice(0, 8);
  const t = s.templates.find((x) => x.key === rule.templateKey);

  return (
    <SplitView
      title="Rule"
      back={notifyPath.rules}
      newTo={editing ? null : notifyPath.newRule}
      items={s.rules}
      currentId={rule.id}
      itemTitle={(r) => r.name}
      itemSubtitle={(r) => `${r.id} · ${triggerLabel(r.trigger)}`}
      itemRight={(r) => (r.killed ? <span className="ntr-dot is-red" title="Killed" /> : r.state === 'PENDING' ? <span className="ntr-dot is-amber" title="Pending approval" /> : null)}
      pathOf={(r) => notifyPath.rule(r.id)}
      actions={
        <div className="country-actions">
          {editing ? (
            <>
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setForm(null)}>
                Cancel
              </Button>
              <Button block={false} className="btn--sm" onClick={save}>
                Save
              </Button>
            </>
          ) : (
            <Button block={false} className="btn--sm" disabled={rule.state === 'PENDING'} title={rule.state === 'PENDING' ? 'Waiting for approval in My Work' : undefined} onClick={() => (setTried(false), setForm(formOf(rule)))}>
              <Pencil size={14} />
              Edit
            </Button>
          )}
        </div>
      }
    >
      {editing ? (
        <DetailSection title="Edit rule">
          <div className="country-edit">
            <RuleFields f={form} set={set} err={(k) => (tried ? errors[k] : undefined)} s={s} />
          </div>
        </DetailSection>
      ) : (
        <>
          <RecordHero
            visual={<Workflow size={24} strokeWidth={1.7} />}
            tag={rule.id}
            title={rule.name}
            subtitle={`${triggerLabel(rule.trigger)} · ${sourceOf(rule.trigger)}`}
            badge={<RuleStatePill rule={rule} />}
            highlights={[
              { icon: FileText, text: t ? `${t.name} v${t.version}` : rule.templateKey },
              { icon: Repeat, text: `Version ${rule.version}` },
              { icon: Gauge, text: `${PRIORITIES[rule.priority]?.label} priority` },
            ]}
          />
          {rule.killed && (
            <p className="ntr-banner is-red">
              <Power size={15} />
              <span>
                Kill switch on{rule.killedBy ? ` — ${rule.killedBy}` : ''}: {rule.killedNote}. Nothing is sent by this rule; queued messages hold.
              </span>
            </p>
          )}
          {rule.state === 'PENDING' && (
            <p className="ntr-banner is-amber">
              <AlarmClock size={15} />
              <span>Version {rule.version} is waiting for a second person in Home › My Work.</span>
            </p>
          )}
          <Panel className="ntr-panel" title="How it works">
            <div className="ntr-pad">
              <FlowStrip rule={rule} s={s} />
            </div>
          </Panel>
          <DetailSection
            title="Rule Details"
            fields={[
              ['De-duplication key', rule.dedupe?.key ?? '—'],
              ['Window', rule.dedupe?.window ?? '—'],
              ['Digest', rule.digest ?? 'No'],
              ['Version', `v${rule.version}`],
              ['Template status', t ? t.state.charAt(0) + t.state.slice(1).toLowerCase().replace('_', ' ') : '—'],
              ['Category', t ? t.category.charAt(0) + t.category.slice(1).toLowerCase().replace('_', ' ') : '—'],
              ['Created by', rule.createdBy ?? 'Femi Adewale'],
              ['Sent, last 30 days', t ? t.sends30.toLocaleString('en-US') : '0'],
            ]}
          />
          <Panel className="ntr-panel" title="Recent notifications" count={recent.length}>
            <DataTable
              compact
              pageSize={8}
              rows={recent}
              columns={[
                { key: 'id', header: 'Notification', render: (n) => <span className="ntr-two"><b className="ntr-mono">{n.id}</b><small>{n.subject}</small></span> },
                { key: 'to', header: 'Recipient', render: (n) => <span className="ntr-two"><span>{n.recipient.name}</span><small>{n.recipient.org}</small></span> },
                { key: 'at', header: 'Raised', render: (n) => timeAgo(n.createdAt) },
                { key: 'ch', header: 'Channels', render: (n) => <span className="ntf-chs">{n.messages.map((m) => <ChannelChip key={m.id} channel={m.channel} state={m.state} small />)}</span> },
                { key: 'state', header: 'Status', render: (n) => <NotifyStatePill state={stateOf(s, n)} /> },
              ]}
              empty={<EmptyState icon={SearchX} title="Nothing sent by this rule yet" />}
            />
          </Panel>
          <section className={`ntr-kill${rule.killed ? ' is-on' : ''}`}>
            <div>
              <b>Kill switch</b>
              <small>{rule.killed ? `On — ${rule.killedNote}` : 'Off'}</small>
            </div>
            <Button block={false} variant="neutral" className={`btn--sm${rule.killed ? '' : ' btn--sm-danger'}`} onClick={() => setKilling(true)}>
              <Power size={14} />
              {rule.killed ? 'Turn back on' : 'Stop this rule'}
            </Button>
          </section>
        </>
      )}
      <KillModal
        key={`${rule.id}-${rule.killed}`}
        open={killing}
        on={!rule.killed}
        title={rule.killed ? `Turn ${rule.id} back on` : `Stop ${rule.id}`}
        onClose={() => setKilling(false)}
        onConfirm={(note) => result(notifyActions.toggleKill('rules', rule.id, note), rule.killed ? `${rule.id} is back on.` : `${rule.id} stopped.`) && setKilling(false)}
      />
    </SplitView>
  );
}

export function NotifyNewRulePage() {
  const s = useNotify();
  const navigate = useNavigate();
  const result = useResult();
  const { wide, toggle } = useWideLayout();
  const [f, setF] = useState(() => ({
    name: 'FX deal confirmation to the settlements contact',
    trigger: 'deal.booked',
    conditions: 'Product is FX (spot or forward)',
    templateKey: 'deal.confirmation-advice',
    recipients: ['Counterparty — settlements contact', 'Dealer on the deal'],
    together: ['EMAIL', 'INAPP'],
    fallback: ['SMS'],
    priority: 'HIGH',
    ackRequired: true,
    ackHours: '24',
    ackFrom: 'any',
    escalation: 'Not acknowledged in 24 h → dealer calls the counterparty',
    dedupeWindow: '10 min',
    digest: 'No',
  }));
  const [tried, setTried] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const errors = ruleErrors(f, templatesFor(s, f.trigger));
  const err = (k) => (tried ? errors[k] : undefined);
  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    const res = notifyActions.createRule(specOf(f));
    if (result(res, (r) => `${r.id} created — sent for approval in My Work.`)) navigate(notifyPath.rule(res.id));
  };
  const preview = { ...specOf(f), id: 'new', state: 'PENDING', version: 1 };
  return (
    <div className="ntr-page">
      <PageHeader backTo={notifyPath.rules} title="New Rule" actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={<FormButtons ready={Object.keys(errors).length === 0} submitLabel="Submit for Approval" onCancel={() => navigate(notifyPath.rules)} />}
      >
        <FormSection row={1} col={1} title="Rule" fold={false}>
          <RuleFields part="rule" f={f} set={set} err={err} s={s} />
        </FormSection>
        <FormSection row={1} col={2} title="Recipients and channels" fold={false}>
          <RuleFields part="plan" f={f} set={set} err={err} s={s} />
        </FormSection>
        <FormSection row={2} col={1} title="Acknowledgement and escalation" fold={false}>
          <RuleFields part="ack" f={f} set={set} err={err} s={s} />
        </FormSection>
        <FormSection row={2} col={2} title="Controls" fold={false}>
          <RuleFields part="controls" f={f} set={set} err={err} s={s} />
        </FormSection>
        <FormSection row={3} title="How it works" fold={false}>
          <div className="form-section__full">
            <FlowStrip rule={preview} s={s} />
          </div>
        </FormSection>
      </FormLayout>
    </div>
  );
}

/* ================= Milestone Schedules ================= */
const OffsetChips = ({ offsets }) => (
  <span className="ntr-offs">
    {offsets.map((o) => (
      <span key={o} className={o === 0 ? 'is-zero' : o > 0 ? 'is-after' : ''}>
        {offsetLabel(o)}
      </span>
    ))}
  </span>
);
const SCH_STATE = { ACTIVE: ['green', 'Active'], DRAFT: ['slate', 'Draft'] };

export function NotifySchedulesPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return s.schedules.filter((x) => !n || `${x.id} ${MILESTONES[x.milestone]?.label} ${MILESTONES[x.milestone]?.product}`.toLowerCase().includes(n));
  }, [s.schedules, q]);
  const live = (x) => s.milestones.filter((m) => m.scheduleId === x.id && m.state !== 'STOPPED').length;
  const columns = [
    { key: 'milestone', header: 'Milestone', sortValue: (x) => MILESTONES[x.milestone]?.label, render: (x) => <span className="ntr-two"><b>{MILESTONES[x.milestone]?.label}</b><small>{x.id} · {MILESTONES[x.milestone]?.product}</small></span> },
    { key: 'offsets', header: 'Reminders', render: (x) => <OffsetChips offsets={x.offsets} /> },
    { key: 'time', header: 'Send time', render: (x) => x.sendTime },
    { key: 'adjust', header: 'Non-business day', render: (x) => ADJUST_LABEL[x.adjust] },
    { key: 'template', header: 'Template', wrap: true, render: (x) => s.templates.find((t) => t.key === x.templateKey)?.name ?? x.templateKey },
    { key: 'live', header: 'Live', align: 'right', sortValue: live, render: live },
    { key: 'state', header: 'Status', render: (x) => <StatusPill tone={SCH_STATE[x.state]?.[0]} label={SCH_STATE[x.state]?.[1] ?? x.state} /> },
  ];
  return (
    <div className="ntr-page">
      <PageHeader title="Milestone Schedules" />
      <Panel title="Schedules" count={rows.length}>
        <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search milestone or product…" />
        <DataTable compact pageSize={10} rows={rows} columns={columns} onRowClick={(x) => navigate(notifyPath.schedule(x.id))} empty={<EmptyState icon={SearchX} title="No matching schedules" />} />
      </Panel>
    </div>
  );
}

// a horizontal axis: the milestone day at 0, a dot per offset
function OffsetTimeline({ sch }) {
  const lo = Math.min(...sch.offsets, -1);
  const hi = Math.max(...sch.offsets, 1);
  const pos = (o) => `${((o - lo) / (hi - lo)) * 100}%`;
  return (
    <div className="ntr-tl">
      <div className="ntr-tl__axis">
        <span className="ntr-tl__line" />
        <span className="ntr-tl__zero" style={{ left: pos(0) }}>
          <i />
          <b>{MILESTONES[sch.milestone]?.label}</b>
        </span>
        {sch.offsets.map((o) => (
          <span key={o} className={`ntr-tl__dot${o > 0 ? ' is-after' : o === 0 ? ' is-on' : ''}`} style={{ left: pos(o) }}>
            <i />
            <small>{offsetLabel(o)}</small>
          </span>
        ))}
      </div>
      <div className="ntr-tl__legend">
        <span>
          <Clock3 size={13} />
          {sch.sendTime} recipient time
        </span>
        <span>
          <CalendarDays size={13} />
          Weekend or holiday: {ADJUST_LABEL[sch.adjust].toLowerCase()}
        </span>
        <span>
          <ShieldAlert size={13} />
          Re-checked at send time
        </span>
      </div>
    </div>
  );
}

const ReminderChips = ({ reminders }) => (
  <span className="ntr-rems">
    {reminders.map((r) => (
      <span key={r.key} className={`ntr-rem is-${r.state.toLowerCase()}`} title={`${offsetLabel(r.offset)} · ${formatDate(r.due)} · ${r.state.toLowerCase()}${r.note ? ` — ${r.note}` : ''}${r.adjusted ? ` (moved from ${formatDate(r.raw)})` : ''}`}>
        <b>{offsetLabel(r.offset)}</b>
        <small>
          {formatDate(r.due).replace(/, \d{4}$/, '')}
          {r.adjusted ? '*' : ''}
        </small>
      </span>
    ))}
  </span>
);

function ChangeDateModal({ mi, sch, s, onClose }) {
  const result = useResult();
  const [date, setDate] = useState(mi.date);
  const [why, setWhy] = useState('Deal amended — maturity extended');
  const preview = date ? reminderDates(date, sch, s.holidays).map((r) => ({ ...r, key: r.offset, state: r.due < s.today ? 'SKIPPED' : 'SCHEDULED', note: '' })) : [];
  const save = () => result(notifyActions.changeMilestoneDate(mi.id, date, why), `${mi.subject}: reminders recalculated from ${formatDate(date)}.`) && onClose();
  return (
    <Modal
      open
      size="md"
      title={`Change date — ${mi.subject}`}
      icon={CalendarClock}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button block={false} disabled={!date || date === mi.date} onClick={save}>
            Recalculate Reminders
          </Button>
        </>
      }
    >
      <div className="ntr-modal-grid">
        <TextField label="Current date" readOnly value={formatDate(mi.date)} />
        <TextField label="New date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <TextField label="Why" value={why} onChange={(e) => setWhy(e.target.value)} />
      <div className="ntr-recalc">
        <small>Reminders from the new date</small>
        <ReminderChips reminders={preview} />
      </div>
    </Modal>
  );
}

function StopModal({ mi, sch, onClose }) {
  const result = useResult();
  const [reason, setReason] = useState(sch.stops[0] ?? 'Cancelled');
  return (
    <Modal
      open
      size="sm"
      title={`Stop reminders — ${mi.subject}`}
      icon={Power}
      tone="danger"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button variant="danger" block={false} onClick={() => result(notifyActions.stopMilestone(mi.id, reason), `${mi.subject}: remaining reminders cancelled.`) && onClose()}>
            Stop Reminders
          </Button>
        </>
      }
    >
      <SelectField label="Stop condition" required options={sch.stops} value={reason} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

function OffsetEditor({ value, onChange }) {
  const [n, setN] = useState('');
  const add = () => {
    const v = parseInt(n, 10);
    if (Number.isNaN(v) || value.includes(v)) return;
    onChange([...value, v].sort((a, b) => a - b));
    setN('');
  };
  return (
    <div className="field ntr-offedit">
      <span className="field__label">
        Offsets (days) <span className="field__req">*</span>
      </span>
      <div className="ntr-offedit__row">
        {value.map((o) => (
          <span key={o} className="ntr-offedit__chip">
            {offsetLabel(o)}
            <button type="button" aria-label={`Remove ${offsetLabel(o)}`} onClick={() => onChange(value.filter((x) => x !== o))}>
              <X size={12} />
            </button>
          </span>
        ))}
        <input className="field__input ntr-offedit__input" inputMode="numeric" placeholder="−7" value={n} onChange={(e) => setN(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
        <Button type="button" variant="neutral" block={false} className="btn--sm" onClick={add}>
          Add
        </Button>
      </div>
    </div>
  );
}

export function NotifySchedulePage() {
  const { id } = useParams();
  const s = useNotify();
  const result = useResult();
  const sch = s.schedules.find((x) => x.id === id);
  const [form, setForm] = useState(null);
  const [changing, setChanging] = useState(null);
  const [stopping, setStopping] = useState(null);
  useEffect(() => setForm(null), [id]);
  if (!sch) return <NotFound back={notifyPath.schedules} what="Schedule" />;

  const ms = MILESTONES[sch.milestone];
  const editing = Boolean(form);
  const set = (p) => setForm((f) => ({ ...f, ...p }));
  const save = () => {
    const patch = { offsets: form.offsets, sendTime: form.sendTime, adjust: form.adjust, condition: form.condition, stops: form.stops.split(',').map((x) => x.trim()).filter(Boolean), recipients: form.recipients, templateKey: form.templateKey };
    if (result(notifyActions.saveSchedule(sch.id, patch), `${sch.id} saved.`)) setForm(null);
  };
  const tpl = (k) => s.templates.find((t) => t.key === k);
  const live = s.milestones.filter((m) => m.scheduleId === sch.id);
  const tplOptions = s.templates.filter((t) => t.trigger === sch.milestone || t.key === sch.templateKey || t.category === 'MILESTONE').map((t) => ({ value: t.key, label: t.name }));

  return (
    <SplitView
      title="Schedule"
      back={notifyPath.schedules}
      items={s.schedules}
      currentId={sch.id}
      itemTitle={(x) => MILESTONES[x.milestone]?.label}
      itemSubtitle={(x) => `${x.id} · ${offsetsText(x.offsets)}`}
      pathOf={(x) => notifyPath.schedule(x.id)}
      actions={
        <div className="country-actions">
          {editing ? (
            <>
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setForm(null)}>
                Cancel
              </Button>
              <Button block={false} className="btn--sm" disabled={!form.offsets.length} onClick={save}>
                Save
              </Button>
            </>
          ) : (
            <Button block={false} className="btn--sm" onClick={() => setForm({ offsets: sch.offsets, sendTime: sch.sendTime, adjust: sch.adjust, condition: sch.condition, stops: sch.stops.join(', '), recipients: sch.recipients, templateKey: sch.templateKey })}>
              <Pencil size={14} />
              Edit
            </Button>
          )}
        </div>
      }
    >
      {editing ? (
        <DetailSection title="Edit schedule">
          <div className="country-edit">
            <OffsetEditor value={form.offsets} onChange={(offsets) => set({ offsets })} />
            <TextField label="Send time" type="time" required value={form.sendTime} onChange={(e) => set({ sendTime: e.target.value })} />
            <SelectField label="Weekend or holiday" required options={Object.entries(ADJUST_LABEL).map(([value, label]) => ({ value, label }))} value={form.adjust} onChange={(e) => set({ adjust: e.target.value })} />
            <SelectField label="Template" required options={tplOptions} value={form.templateKey} onChange={(e) => set({ templateKey: e.target.value })} />
            <TextField label="Condition at send time" value={form.condition} onChange={(e) => set({ condition: e.target.value })} />
            <TextField label="Stop conditions (comma-separated)" value={form.stops} onChange={(e) => set({ stops: e.target.value })} />
            <TextField label="Recipients" value={form.recipients} onChange={(e) => set({ recipients: e.target.value })} />
          </div>
        </DetailSection>
      ) : (
        <>
          <RecordHero
            visual={<CalendarClock size={24} strokeWidth={1.7} />}
            tag={sch.id}
            title={ms?.label}
            subtitle={`${ms?.product} · ${offsetsText(sch.offsets)}`}
            badge={<StatusPill tone={SCH_STATE[sch.state]?.[0]} label={SCH_STATE[sch.state]?.[1] ?? sch.state} />}
            highlights={[
              { icon: Clock3, text: `Sends at ${sch.sendTime}` },
              { icon: BellRing, text: `${sch.offsets.length} reminder${sch.offsets.length === 1 ? '' : 's'}` },
              { icon: CalendarDays, text: `${live.filter((m) => m.state !== 'STOPPED').length} live on deals` },
            ]}
          />
          <Panel className="ntr-panel" title="Reminders">
            <div className="ntr-pad">
              <OffsetTimeline sch={sch} />
            </div>
          </Panel>
          <DetailSection
            title="Schedule Details"
            fields={[
              ['Template', tpl(sch.templateKey) ? <Link className="ntr-link" to={notifyPath.template(sch.templateKey)}>{tpl(sch.templateKey).name}</Link> : sch.templateKey],
              ['Final notice', sch.finalTemplateKey ? tpl(sch.finalTemplateKey)?.name ?? sch.finalTemplateKey : 'Same template'],
              ['Send time', sch.sendTime],
              ['Weekend or holiday', ADJUST_LABEL[sch.adjust]],
              ['Condition at send time', sch.condition, { span: 2 }],
              ['Stop conditions', sch.stops.join(' · '), { span: 2 }],
              ['Recipients', sch.recipients, { span: 2 }],
              ['Per offset', sch.finalExtra ?? 'Same recipients and channels', { span: 2 }],
            ]}
          />
          <Panel className="ntr-panel" title="Live milestones" count={live.length}>
            <div className="ntr-pad">
            {live.length ? (
              <ul className="ntr-mis">
                {live.map((mi) => {
                  const rems = remindersOf(s, mi);
                  const stopped = mi.state === 'STOPPED';
                  return (
                    <li key={mi.id} className={stopped ? 'is-stopped' : ''}>
                      <div className="ntr-mis__head">
                        <span className="ntr-two">
                          <b>{mi.subject}</b>
                          <small>{mi.counterparty}</small>
                        </span>
                        <span className="ntr-two ntr-mis__date">
                          <span>{formatDate(mi.date)}</span>
                          <small>{dayGap(s.today, mi.date)}</small>
                        </span>
                        <ReminderChips reminders={rems} />
                        <span className="ntr-mis__state">{stopped ? <StatusPill tone="slate" label="Stopped" /> : mi.unpaid ? <StatusPill tone="red" label="Unpaid" /> : <StatusPill tone="green" label="Open" />}</span>
                        <Menu
                          label={`Actions for ${mi.subject}`}
                          trigger={<MoreHorizontal size={16} />}
                          triggerClassName="ntr-more"
                          items={[
                            { label: 'Change date', icon: CalendarClock, disabled: stopped, onClick: () => setChanging(mi) },
                            { label: 'Stop reminders', icon: Power, disabled: stopped, onClick: () => setStopping(mi) },
                          ]}
                        />
                      </div>
                      {(mi.history?.length > 0 || stopped) && (
                        <ul className="ntr-mis__hist">
                          {(mi.history?.length ? mi.history : [{ at: mi.stoppedAt, by: 'Egora', note: `Stopped: ${mi.stoppedBy}; remaining reminders cancelled` }]).map((h, i) => (
                            <li key={i}>
                              <span>{formatDateTime(h.at)}</span>
                              <span>{h.by}</span>
                              <span>{h.note}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState icon={CalendarClock} title="No live milestones on this schedule" />
            )}
            <div className="ntr-rem-key">
              {Object.entries(REM_TONE).map(([k]) => (
                <span key={k} className={`ntr-rem is-${k.toLowerCase()}`}>
                  <b>{k.charAt(0) + k.slice(1).toLowerCase()}</b>
                </span>
              ))}
              <small>* moved for a weekend or holiday</small>
            </div>
            </div>
          </Panel>
        </>
      )}
      {changing && <ChangeDateModal key={changing.id} mi={changing} sch={sch} s={s} onClose={() => setChanging(null)} />}
      {stopping && <StopModal key={stopping.id} mi={stopping} sch={sch} onClose={() => setStopping(null)} />}
    </SplitView>
  );
}

/* ================= Channels & Controls ================= */
const minsAgo = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60e3));
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : timeAgo(iso);
};
const CIRCUIT = { CLOSED: ['green', 'Closed'], HALF_OPEN: ['amber', 'Half-open'], OPEN: ['red', 'Open'] };

export function NotifySettingsPage() {
  const s = useNotify();
  const result = useResult();
  const st = s.settings;
  const [form, setForm] = useState(null);
  const [kill, setKill] = useState(null); // { kind, id, label, on }
  const [addTpl, setAddTpl] = useState('');
  const set = (p) => setForm((f) => ({ ...f, ...p }));
  const lastNote = (kind, id) => s.activity.find((a) => a.action.startsWith('Kill switch on') && a.detail.startsWith(`${kind.slice(0, -1)} ${id}`))?.detail.split(': ').slice(1).join(': ');
  const startEdit = () => setForm({ quietFrom: st.quietHours.from, quietTo: st.quietHours.to, perDay: String(st.frequencyCap.perDay), promoCap: String(st.promoCap), digestTime: st.digestTime, dedupeWindow: st.dedupeWindow, ackLinkHours: String(st.ackLinkHours) });
  const save = () => {
    const patch = { quietHours: { ...st.quietHours, from: form.quietFrom, to: form.quietTo }, frequencyCap: { ...st.frequencyCap, perDay: Number(form.perDay) || st.frequencyCap.perDay }, promoCap: Number(form.promoCap) || st.promoCap, digestTime: form.digestTime, dedupeWindow: form.dedupeWindow, ackLinkHours: Number(form.ackLinkHours) || st.ackLinkHours };
    if (result(notifyActions.setSetting(patch), 'Controls saved.')) setForm(null);
  };
  const killedRules = s.rules.filter((r) => r.killed);
  const killedTpls = st.killed.templates.map((k) => s.templates.find((t) => t.key === k) ?? { key: k, name: k });

  return (
    <div className="ntr-page">
      <PageHeader title="Channels & Controls" />

      <section className={`ntr-env${st.sandbox ? ' is-sandbox' : ''}`}>
        <span className="ntr-env__ico">
          <Radio size={18} />
        </span>
        <span className="ntr-two">
          <b>{st.environment}</b>
          <small>{st.sandbox ? `Sandbox on — every external message goes to ${st.sandboxRecipients}, watermarked` : 'Sandbox off — messages go to real recipients'}</small>
        </span>
        <ToggleField label="Sandbox mode" checked={st.sandbox} onChange={(sandbox) => result(notifyActions.setSetting({ sandbox }), sandbox ? 'Sandbox mode on.' : 'Sandbox mode off.')} />
      </section>

      <Panel className="ntr-panel" title="Providers" count={s.providers.length}>
        <DataTable
          compact
          pageSize={10}
          rows={s.providers}
          columns={[
            { key: 'channel', header: 'Channel', render: (p) => <ChannelChip channel={p.channel} /> },
            { key: 'name', header: 'Provider', render: (p) => <span className="ntr-two"><b>{p.name}</b><small>{p.role}</small></span> },
            { key: 'circuit', header: 'Circuit', render: (p) => <StatusPill tone={CIRCUIT[p.circuit][0]} label={CIRCUIT[p.circuit][1]} /> },
            { key: 'p95', header: 'Time to send (p95)', align: 'right', render: (p) => p.p95 },
            { key: 'delivery', header: 'Delivered', align: 'right', sortValue: (p) => p.delivery, render: (p) => <span className={p.delivery < 95 ? 'ntr-warn' : undefined}>{p.delivery.toFixed(1)}%</span> },
            { key: 'cost', header: 'Cost (NGN)', align: 'right', sortValue: (p) => p.cost, render: (p) => (p.cost ? p.cost.toFixed(2) : '—') },
            { key: 'hook', header: 'Last webhook', render: (p) => minsAgo(p.lastWebhook) },
            { key: 'note', header: 'Note', wrap: true, width: 240, render: (p) => (p.note ? <span className="ntr-note">{p.note}</span> : <span className="muted">—</span>) },
          ]}
        />
      </Panel>

      <div className="ntr-cols">
        <Panel className="ntr-panel" title="Retries and time-to-live">
          <ul className="ntr-retry ntr-pad">
            {Object.entries(RETRY).map(([ch, r]) => (
              <li key={ch}>
                <ChannelChip channel={ch} />
                <span className="ntr-retry__steps">
                  {r.steps.length ? (
                    r.steps.map((x, i) => (
                      <Fragment key={i}>
                        {i > 0 && <ArrowRight size={11} />}
                        <span>{x}</span>
                      </Fragment>
                    ))
                  ) : (
                    <em>{ch === 'INAPP' ? 'Not needed' : 'Best effort'}</em>
                  )}
                </span>
                {r.ttl !== '—' && <small>{r.ttl}</small>}
              </li>
            ))}
          </ul>
        </Panel>

        <DetailSection
          title="Controls"
          columns={3}
          actions={
            form ? (
              <span className="country-actions">
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => setForm(null)}>
                  Cancel
                </Button>
                <Button block={false} className="btn--sm" onClick={save}>
                  Save
                </Button>
              </span>
            ) : (
              <Button block={false} className="btn--sm" onClick={startEdit}>
                <Pencil size={14} />
                Edit
              </Button>
            )
          }
          fields={
            form
              ? null
              : [
                  ['Quiet hours', `${st.quietHours.from} – ${st.quietHours.to}`],
                  ['Held in quiet hours', st.quietHours.channels],
                  ['Frequency cap', `${st.frequencyCap.perDay} a day per channel`],
                  ['Promotional cap', `${st.promoCap} a week per contact`],
                  ['Digest', `${st.digestTime} daily`],
                  ['De-duplication', st.dedupeWindow],
                  ['Acknowledgement links', `Valid ${st.ackLinkHours} h, single use`],
                ]
          }
        >
          {form && (
            <div className="country-edit">
              <TextField label="Quiet hours from" type="time" value={form.quietFrom} onChange={(e) => set({ quietFrom: e.target.value })} />
              <TextField label="Quiet hours to" type="time" value={form.quietTo} onChange={(e) => set({ quietTo: e.target.value })} />
              <TextField label="Frequency cap (a day)" inputMode="numeric" value={form.perDay} onChange={(e) => set({ perDay: e.target.value })} />
              <TextField label="Promotional cap (a week)" inputMode="numeric" value={form.promoCap} onChange={(e) => set({ promoCap: e.target.value })} />
              <TextField label="Digest time" type="time" value={form.digestTime} onChange={(e) => set({ digestTime: e.target.value })} />
              <SelectField label="De-duplication window" options={WINDOWS} value={form.dedupeWindow} onChange={(e) => set({ dedupeWindow: e.target.value })} />
              <TextField label="Acknowledgement link (hours)" inputMode="numeric" value={form.ackLinkHours} onChange={(e) => set({ ackLinkHours: e.target.value })} />
            </div>
          )}
        </DetailSection>
      </div>

      <Panel className="ntr-panel" title="Kill switches">
        <div className="ntr-kills ntr-pad">
          <div>
            <h3>Channels</h3>
            <ul className="ntr-killch">
              {CHANNEL_KEYS.map((ch) => {
                const on = st.killed.channels.includes(ch);
                return (
                  <li key={ch} className={`pastel-${CH_PASTEL[ch]}${on ? ' is-killed' : ''}`}>
                    <ChannelChip channel={ch} />
                    <small>{on ? lastNote('channels', ch) ?? 'Stopped' : 'Sending'}</small>
                    <button type="button" role="switch" aria-checked={!on} aria-label={`${channelLabel(ch)} sending`} className={`toggle${!on ? ' is-on' : ''}`} onClick={() => setKill({ kind: 'channels', id: ch, label: channelLabel(ch), on: !on })}>
                      <span className="toggle__knob" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <h3>Rules</h3>
            {killedRules.length ? (
              <ul className="ntr-killlist">
                {killedRules.map((r) => (
                  <li key={r.id}>
                    <span className="ntr-two">
                      <Link className="ntr-link" to={notifyPath.rule(r.id)}>
                        {r.id} · {r.name}
                      </Link>
                      <small>
                        {r.killedBy} — {r.killedNote}
                      </small>
                    </span>
                    <Button block={false} variant="neutral" className="btn--sm" onClick={() => setKill({ kind: 'rules', id: r.id, label: r.id, on: false })}>
                      Turn back on
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ntr-none">No rule is stopped</p>
            )}
          </div>
          <div>
            <h3>Templates</h3>
            {killedTpls.length > 0 && (
              <ul className="ntr-killlist">
                {killedTpls.map((t) => (
                  <li key={t.key}>
                    <span className="ntr-two">
                      <Link className="ntr-link" to={notifyPath.template(t.key)}>
                        {t.name}
                      </Link>
                      <small>{lastNote('templates', t.key) ?? 'Stopped'}</small>
                    </span>
                    <Button block={false} variant="neutral" className="btn--sm" onClick={() => setKill({ kind: 'templates', id: t.key, label: t.name, on: false })}>
                      Turn back on
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="ntr-killadd">
              <SelectField label="Stop a template" options={s.templates.filter((t) => t.state === 'ACTIVE' && !st.killed.templates.includes(t.key)).map((t) => ({ value: t.key, label: t.name }))} value={addTpl} onChange={(e) => setAddTpl(e.target.value)} />
              <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" disabled={!addTpl} onClick={() => setKill({ kind: 'templates', id: addTpl, label: s.templates.find((t) => t.key === addTpl)?.name, on: true })}>
                <Power size={14} />
                Stop
              </Button>
            </div>
          </div>
        </div>
      </Panel>

      <Panel className="ntr-panel" title="Failure handling">
        <ul className="ntr-fails ntr-pad">
          {Object.entries(FAILURES).map(([k, x], i) => (
            <li key={k} className={`pastel-${i % 6}`}>
              <b>{x.label}</b>
              <small>{x.handling}</small>
            </li>
          ))}
        </ul>
      </Panel>

      <KillModal
        key={kill ? `${kill.kind}-${kill.id}-${kill.on}` : 'none'}
        open={Boolean(kill)}
        on={kill?.on}
        title={kill ? `${kill.on ? 'Stop' : 'Turn back on'} — ${kill.label}` : ''}
        onClose={() => setKill(null)}
        onConfirm={(note) => {
          if (result(notifyActions.toggleKill(kill.kind, kill.id, note), `${kill.label} ${kill.on ? 'stopped' : 'back on'}.`)) {
            setKill(null);
            setAddTpl('');
          }
        }}
      />
    </div>
  );
}
