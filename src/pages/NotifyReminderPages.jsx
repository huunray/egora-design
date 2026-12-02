import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarClock, Eye, Lock, Pencil, Plus, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Drawer from '../components/Drawer.jsx';
import Tabs from '../components/Tabs.jsx';
import Modal from '../components/Modal.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { ChannelChip } from '../components/NotifyShared.jsx';
import { Choice, StateTag, Tiles, Two, dayName, fDay, fStamp, fTime, fWeek, methodOptions, rowMenu, sn, useResult } from '../components/NotifyFlowBits.jsx';
import { channelLabel } from '../data/notifications/config.js';
import { addDays, daysBetween } from '../data/notifications/engine.js';
import { MILESTONE_KINDS, OFFSETS, SEND_TIMES, addressFor, allReminders, notifyActions, notifyPath, remindersFor, useNotify } from '../data/notifications/store.js';
import './NotifyFlow.css';

/* Notifications › Schedules and Reminders (NOTIFICATIONS.md §9). */

const off = (n) => (n === 0 ? 'On the day' : `T−${n}`);
const join = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0] ?? '');
const shownState = (r) => (r.state === 'Due today' ? 'Scheduled' : r.state);

function Reminder({ r }) {
  const c = r.contact;
  const verb = r.state === 'Sent' ? 'Sent to' : r.state === 'Cancelled' ? 'Would have gone to' : 'Goes to';
  return (
    <>
      <b>{`${off(r.n)} · ${fWeek(r.due)}`}</b>
      <span className="ntf-chs">{r.channels.map((x) => <ChannelChip key={x} channel={x} small />)}</span>
      <small>{`${verb} ${c.name}, ${join(r.channels.map((x) => addressFor(c, x)))}`}</small>
      <small>{`Prefers ${join(c.channels.map(channelLabel))} · ${c.time}`}</small>
    </>
  );
}

/* ---------- the deal, from the right ---------- */
function DealDrawer({ s, deal, onClose, onAsk }) {
  const navigate = useNavigate();
  const list = remindersFor(s, deal);
  return (
    <Drawer
      open
      onClose={onClose}
      title={deal.ref}
      subtitle={`${deal.org} · ${deal.amount}`}
      className="nfl-drawer"
      footer={
        deal.open && (
          <div className="nfl-foot">
            <Button block={false} variant="outline" onClick={() => onAsk('close')}>
              Close Deal
            </Button>
            <Button block={false} onClick={() => onAsk('date')}>
              Change Date
            </Button>
          </div>
        )
      }
    >
      <div className="nfl-body">
        <dl className="nfl-facts">
          <div>
            <dt>{deal.kind}</dt>
            <dd>{fWeek(deal.date)}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <StatusPill tone={deal.open ? 'green' : 'slate'} label={deal.open ? 'Open' : 'Closed'} />
            </dd>
          </div>
          {deal.was && (
            <div>
              <dt>Previous date</dt>
              <dd>{fDay(deal.was)}</dd>
            </div>
          )}
        </dl>
        <section className="nfl-block">
          <h3>Reminders</h3>
          <ol className="nfl-line">
            {list.map((r) => (
              <li key={r.key} className={r.state === 'Sent' ? 'is-ok' : r.state === 'Cancelled' ? 'is-off' : undefined}>
                <div className="nfl-rem">
                  <Reminder r={r} />
                </div>
                <span className="nfl-rem__end">
                  <StateTag state={shownState(r)} />
                  {r.moved && <small>{`moved from ${dayName(r.raw)}`}</small>}
                  {r.state === 'Sent' && (
                    <button type="button" className="nfl-link" onClick={() => navigate(notifyPath.logTab(null, deal.ref))}>
                      View in Message Log
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ol>
          {!list.length && <p className="muted">No reminders for this deal.</p>}
        </section>
        {deal.log.length > 0 && (
          <section className="nfl-block">
            <h3>Activity</h3>
            <ol className="nfl-line">
              {deal.log.map((l, i) => (
                <li key={i}>
                  <b>{l.text}</b>
                  <small>{`${fStamp(l.at)} · ${l.by}`}</small>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </Drawer>
  );
}
function DateDialog({ s, deal, onClose }) {
  const result = useResult();
  const [date, setDate] = useState(addDays(deal.date, 14));
  const sent = new Set(deal.sent.map((x) => x.n));
  const next = date ? remindersFor(s, deal, date).filter((r) => !sent.has(r.n)) : [];
  return (
    <Modal
      open
      size="md"
      title={`Change Date of ${deal.ref}`}
      onClose={onClose}
      actions={
        <>
          <Button block={false} variant="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!date || date === deal.date} onClick={() => result(notifyActions.changeDealDate(deal.id, date), 'Date changed. Unsent reminders were worked out again.') && onClose()}>
            Save
          </Button>
        </>
      }
    >
      <div className="nfl-stack">
        <TextField label={`New ${deal.kind} Date`} type="date" required min={s.today} value={date} onChange={(e) => setDate(e.target.value)} />
        <section className="nfl-block">
          <h3>New Reminders</h3>
          <ul className="nfl-plain">
            {next.map((r) => (
              <li key={r.key}>
                <b>{off(r.n)}</b>
                {`${fWeek(r.due)}, ${fTime(r.at)}`}
                {r.moved && <small>{`moved from ${dayName(r.raw)}`}</small>}
              </li>
            ))}
            {!next.length && <li className="muted">None left to send.</li>}
          </ul>
        </section>
      </div>
    </Modal>
  );
}
function CloseDialog({ deal, onClose }) {
  const result = useResult();
  const [why, setWhy] = useState('Paid early');
  return (
    <Modal
      open
      size="md"
      tone="danger"
      title={`Close ${deal.ref}?`}
      onClose={onClose}
      actions={
        <>
          <Button block={false} variant="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} variant="danger" onClick={() => result(notifyActions.closeDeal(deal.id, why), 'Closed. Unsent reminders are cancelled.') && onClose()}>
            Close Deal
          </Button>
        </>
      }
    >
      <TextAreaField label="Reason" rows={3} value={why} onChange={(e) => setWhy(e.target.value)} />
    </Modal>
  );
}

/* ---------- reminders tab ---------- */
function RemindersTab({ s, onOpen, onAsk }) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState(ALL);
  const [state, setState] = useState(ALL);
  const [when, setWhen] = useState(ALL);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return allReminders(s).filter((r) => {
      const d = daysBetween(s.today, r.due);
      return (
        (!n || `${r.deal.ref} ${r.deal.org}`.toLowerCase().includes(n)) &&
        (kind === ALL || r.deal.kind === kind) &&
        (state === ALL || shownState(r) === state) &&
        (when === ALL || (when === 'today' ? d === 0 : when === 'week' ? d >= 0 && d < 7 : r.due.slice(0, 7) === s.today.slice(0, 7)))
      );
    });
  }, [s, q, kind, state, when]);
  const resultOf = (r) => {
    const d = daysBetween(s.today, r.due);
    if (r.state === 'Sent') return `sent by ${join(r.channels.map(channelLabel))}`;
    if (r.state === 'Cancelled') return 'deal closed';
    return d === 0 ? `goes today at ${fTime(r.at)}` : `in ${d} days`;
  };
  const columns = [
    sn,
    { key: 'ref', header: 'Reference', render: (r) => <Two mono main={r.deal.ref} sub={r.deal.org} /> },
    { key: 'kind', header: 'Milestone', render: (r) => <Two main={r.deal.kind} sub={fWeek(r.deal.date)} /> },
    { key: 'n', header: 'Offset', render: (r) => off(r.n) },
    { key: 'due', header: 'Send Day', sortable: true, render: (r) => <Two main={`${fWeek(r.due)}, ${fTime(r.at)}`} sub={r.moved ? `moved from ${dayName(r.raw)}` : null} /> },
    { key: 's', header: 'State', render: (r) => <StateTag state={shownState(r)} /> },
    { key: 'res', header: 'Result', render: resultOf },
    rowMenu((r) => r.deal.ref, (r) => [
      { label: 'View Deal', icon: Eye, onClick: () => onOpen(r.deal.id) },
      r.deal.open && { label: 'Change Date', icon: CalendarClock, onClick: () => onAsk(r.deal.id, 'date') },
      r.deal.open && { label: 'Close Deal', icon: Lock, danger: true, onClick: () => onAsk(r.deal.id, 'close') },
    ]),
  ];
  return (
    <>
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search reference or counterparty"
        filters={[
          { key: 'k', label: 'Milestone', value: kind, options: [...new Set(s.remDeals.map((d) => d.kind))], onChange: setKind },
          { key: 's', label: 'State', value: state, options: ['Scheduled', 'Sent', 'Cancelled'], onChange: setState },
          { key: 'w', label: 'When', allLabel: 'Any time', value: when, options: [{ value: 'today', label: 'Today' }, { value: 'week', label: 'This week' }, { value: 'month', label: 'This month' }], onChange: setWhen },
        ]}
      />
      <DataTable pageSize={15} pageSizes={[15, 30]} rowKey="key" rows={rows} columns={columns} onRowClick={(r) => onOpen(r.deal.id)} empty={<EmptyState icon={SearchX} title="No reminders match" />} />
    </>
  );
}

/* ---------- schedules tab ---------- */
function EditSchedule({ rule, onClose }) {
  const result = useResult();
  const [f, setF] = useState({ daysBefore: rule.daysBefore, channels: rule.channels, on: rule.on });
  return (
    <Drawer
      open
      onClose={onClose}
      title={rule.name}
      subtitle="Edit schedule"
      className="nfl-drawer"
      footer={
        <div className="nfl-foot">
          <Button block={false} variant="outline" onClick={onClose}>
            Back
          </Button>
          <Button block={false} onClick={() => result(notifyActions.submitSchedule({ ...rule, ...f }), 'Submitted. The approval is in Home › My Work.') && onClose()}>
            Submit for Approval
          </Button>
        </div>
      }
    >
      <div className="nfl-body">
        <Tiles label="Days Before" required options={OFFSETS.map((n) => ({ value: n, label: n ? String(n) : 'On the day' }))} value={f.daysBefore} onChange={(daysBefore) => setF({ ...f, daysBefore })} />
        <Tiles label="Sent By" required options={methodOptions(['EMAIL', 'SMS', 'WHATSAPP', 'INAPP'])} value={f.channels} onChange={(channels) => setF({ ...f, channels })} />
        <Choice label="Status" value={f.on ? 'ON' : 'OFF'} onChange={(v) => setF({ ...f, on: v === 'ON' })} options={[{ value: 'ON', label: 'Active' }, { value: 'OFF', label: 'Inactive' }]} />
      </div>
    </Drawer>
  );
}
function SchedulesTab({ s, onEdit }) {
  const columns = [
    sn,
    { key: 'kind', header: 'Milestone', render: (r) => <b className="nfl-strong">{r.kind}</b> },
    { key: 'd', header: 'Offsets (Days)', render: (r) => r.daysBefore.map((n) => `−${n}`).join(', ') },
    { key: 'at', header: 'Send At', wrap: true, render: (r) => <Two main="Contact’s preferred time" sub={`${fTime(r.sendAt)} if none set`} /> },
    { key: 'adj', header: 'Non-Business Day', render: (r) => (r.adjust === 'NEXT' ? 'Next business day' : 'Previous business day') },
    { key: 'ch', header: 'Channels', render: (r) => <span className="ntf-chs">{r.channels.map((x) => <ChannelChip key={x} channel={x} />)}</span> },
    { key: 't', header: 'Template', render: (r) => s.types.find((t) => t.code === r.template)?.description ?? `${r.kind} reminder` },
    { key: 's', header: 'Status', render: (r) => (r.waiting ? <StateTag state="Waiting for approval" /> : <StateTag state={r.on ? 'Active' : 'Inactive'} />) },
    rowMenu((r) => r.kind, (r) => [{ label: 'Edit', icon: Pencil, disabled: Boolean(r.waiting), disabledReason: 'Waiting for approval', onClick: () => onEdit(r) }]),
  ];
  const pending = s.approvals.filter((a) => a.kind === 'SCHEDULE' && a.status === 'PENDING' && a.subjectId === 'new');
  return (
    <>
      {pending.map((a) => (
        <p key={a.id} className="nfl-pending">
          {a.summary}
          <StateTag state="Waiting for approval" />
        </p>
      ))}
      <DataTable rows={s.remRules} columns={columns} onRowClick={(r) => !r.waiting && onEdit(r)} empty={<EmptyState icon={SearchX} title="No schedules" />} />
    </>
  );
}

export function NotifySchedulesPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'schedules' ? 'schedules' : 'reminders';
  const [open, setOpen] = useState(params.get('open'));
  const [ask, setAsk] = useState(null);
  const [edit, setEdit] = useState(null);
  const deal = s.remDeals.find((d) => d.id === open);
  const asked = ask && s.remDeals.find((d) => d.id === ask.id);
  return (
    <div className="nfl-page">
      <PageHeader
        title="Schedules and Reminders"
        actions={
          <Button block={false} onClick={() => navigate(notifyPath.newSchedule)}>
            <Plus size={16} />
            New Schedule
          </Button>
        }
      />
      <Panel className="deal-tabs tabs-hug">
        <Tabs
          label="Schedules and Reminders"
          value={tab}
          onChange={(t) => setParams(t === 'reminders' ? {} : { tab: t }, { replace: true })}
          tabs={[
            { value: 'reminders', label: 'Reminders', count: allReminders(s).length },
            { value: 'schedules', label: 'Schedules', count: s.remRules.length },
          ]}
        />
      </Panel>
      <Panel>{tab === 'reminders' ? <RemindersTab s={s} onOpen={setOpen} onAsk={(id, kind) => setAsk({ id, kind })} /> : <SchedulesTab s={s} onEdit={setEdit} />}</Panel>
      {deal && !asked && <DealDrawer s={s} deal={deal} onClose={() => setOpen(null)} onAsk={(kind) => setAsk({ id: deal.id, kind })} />}
      {asked && ask.kind === 'date' && <DateDialog s={s} deal={asked} onClose={() => setAsk(null)} />}
      {asked && ask.kind === 'close' && <CloseDialog deal={asked} onClose={() => setAsk(null)} />}
      {edit && <EditSchedule rule={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

/* ---------- new schedule ---------- */
export function NotifyNewSchedulePage() {
  const navigate = useNavigate();
  const result = useResult();
  const { wide, toggle } = useWideLayout();
  const [f, setF] = useState({ kind: 'T-Bill maturity', daysBefore: [30, 14, 7], sendAt: '09:00', adjust: 'PREVIOUS', channels: ['EMAIL', 'WHATSAPP'] });
  const [tried, setTried] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const bad = !f.kind || !f.daysBefore.length || !f.channels.length;
  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (bad) return;
    if (result(notifyActions.submitSchedule({ ...f, name: f.kind }), 'Submitted. The approval is in Home › My Work.')) navigate(`${notifyPath.schedules}?tab=schedules`);
  };
  const days = f.daysBefore.filter(Boolean);
  return (
    <div className="nfl-page" data-no-autofill>
      <PageHeader backTo={notifyPath.schedules} title="New Schedule" actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={submit}
        note={tried && bad ? <span className="nfl-bad">Add the milestone, at least one offset, at least one channel.</span> : null}
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => navigate(notifyPath.schedules)}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Submit for Approval
            </Button>
          </>
        }
      >
        <FormSection row={1} col={1} title="Schedule" fold={false}>
          <div className="form-section__full">
            <SelectField label="Milestone" required options={MILESTONE_KINDS} value={f.kind} onChange={(e) => set({ kind: e.target.value })} />
          </div>
          <div className="form-section__full">
            <Tiles label="Offsets (Days Before)" required options={OFFSETS.map((n) => ({ value: n, label: n ? String(n) : 'On the day' }))} value={f.daysBefore} onChange={(daysBefore) => set({ daysBefore })} />
          </div>
          <SelectField label="Send At" options={SEND_TIMES.map((value) => ({ value, label: fTime(value) }))} value={f.sendAt} onChange={(e) => set({ sendAt: e.target.value })} />
          <SelectField label="Non-Business Day" options={[{ value: 'PREVIOUS', label: 'Previous business day' }, { value: 'NEXT', label: 'Next business day' }]} value={f.adjust} onChange={(e) => set({ adjust: e.target.value })} />
          <div className="form-section__full">
            <Tiles label="Channels" required options={methodOptions(['EMAIL', 'SMS', 'WHATSAPP', 'INAPP'])} value={f.channels} onChange={(channels) => set({ channels })} />
          </div>
        </FormSection>
        <FormSection row={1} col={2} title="What This Schedule Does" fold={false}>
          <div className="form-section__full nfl-does">
            <h4>What This Schedule Does</h4>
            <ul>
              <li>{`Before each ${f.kind}, a reminder goes ${days.length ? `${join(days.map(String))} days before` : ''}${f.daysBefore.includes(0) ? `${days.length ? ', and ' : ''}on the day` : ''}${f.daysBefore.length ? '' : 'on no day yet'}.`}</li>
              <li>{`It is sent at ${fTime(f.sendAt)}, in the recipient’s time. Quiet hours still apply.`}</li>
              <li>{`If that day is a weekend or holiday, it goes on the ${f.adjust === 'NEXT' ? 'next' : 'previous'} business day.`}</li>
              <li>{f.channels.length ? `It is sent by ${join(f.channels.map(channelLabel))}, or the contact’s preferred channels.` : 'Pick at least one channel.'}</li>
              <li>If the date changes, unsent reminders are worked out again. If the deal closes, they are cancelled.</li>
            </ul>
          </div>
        </FormSection>
      </FormLayout>
    </div>
  );
}
