import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, CalendarClock, ChevronDown, CircleCheck, CircleDashed, Loader2, Mail, MessageSquare, X } from 'lucide-react';
import { connectCalendar, openPerson, personActivity, personAgenda, personComments, personTasks, useCalendar, usePersonOpen, userByName } from '../data/people.js';
import { roleSummary, useUsers } from '../data/users.js';
import { useTeams } from '../data/teams.js';
import { USERS_BASE } from '../data/adminAccess.js';
import { useActivityOpen } from '../state/activityPanel.js';
import { when } from './ActivityPanel.jsx';
import { initials } from '../utils/format.js';
import './PersonPanel.css';

/*
 * A person's profile, sliding in from the right and pushing the page over (like the Activity panel): photo or
 * initials, name, roles, email and teams; tabs Activity (everything they did, 50 at a time), Tasks (next up, overdue,
 * due dates), Comments (what they wrote) and Calendar (connect Google Calendar or Microsoft Outlook, then the week).
 */

const STEP = 50;
const TONES = 6;
const toneOf = (name) => ([...String(name)].reduce((h, c) => h + c.charCodeAt(0), 0) % TONES) + 1;
const dueText = (t) => (t.done ? 'Done' : t.dueIn < 0 ? `Overdue · ${-t.dueIn} day${t.dueIn === -1 ? '' : 's'}` : t.dueIn === 0 ? 'Due today' : t.dueIn === 1 ? 'Due tomorrow' : `Due in ${t.dueIn} days`);
const dueTone = (t) => (t.done ? 'done' : t.dueIn < 0 ? 'over' : t.dueIn === 0 ? 'today' : 'later');
const dayLabel = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  const today = new Date().toISOString().slice(0, 10);
  return iso === today ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
};

export function PersonAvatar({ name, photo, size = 52 }) {
  return photo ? (
    <img className="person-av person-av--img" src={photo} alt="" style={{ width: size, height: size }} />
  ) : (
    <span className={`person-av person-av--t${toneOf(name)}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export default function PersonPanel() {
  const person = usePersonOpen();
  const activityOpen = useActivityOpen();
  // the Activity panel and a profile don't stack: opening Activity closes the profile
  useEffect(() => {
    if (activityOpen && person) openPerson(null);
  }, [activityOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!person) return undefined;
    const esc = (e) => e.key === 'Escape' && openPerson(null);
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [person]);
  if (!person) return null;
  return createPortal(<Profile key={person.name} name={person.name} />, document.body);
}

function Profile({ name }) {
  const navigate = useNavigate();
  useUsers();
  const teams = useTeams();
  const user = userByName(name);
  const [tab, setTab] = useState('activity');
  const activity = useMemo(() => personActivity(name), [name]);
  const tasks = useMemo(() => personTasks(name), [name]);
  const comments = useMemo(() => personComments(name), [name]);
  const myTeams = user ? teams.filter((t) => t.memberIds.includes(user.id)) : [];
  const go = (to) => to && navigate(to);
  const openTasks = tasks.list.filter((t) => !t.done).length;

  const TABS = [
    { value: 'activity', label: 'Activity' },
    { value: 'tasks', label: 'Tasks', count: openTasks },
    { value: 'comments', label: 'Comments' },
    { value: 'calendar', label: 'Calendar' },
  ];

  return (
    <aside className="person-panel" aria-label={`${name}, profile`}>
      <header className="person-panel__head">
        <PersonAvatar name={name} photo={user?.photo} />
        <div className="person-panel__who">
          <h2>{name}</h2>
          <p>{user ? roleSummary(user.roleIds) : 'Egora user'}</p>
          {user?.email && (
            <a className="person-panel__mail" href={`mailto:${user.email}`}>
              <Mail size={12} />
              {user.email}
            </a>
          )}
          {myTeams.length > 0 && (
            <div className="person-panel__teams">
              {myTeams.map((t) => (
                <button key={t.id} type="button" className="person-chip" onClick={() => go(`/administration/desks/${t.id}`)}>
                  {t.alias}
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" className="person-panel__close" aria-label="Close profile" onClick={() => openPerson(null)}>
          <X size={17} />
        </button>
      </header>
      {user && (
        <button type="button" className="person-panel__record" onClick={() => go(`${USERS_BASE}/${user.id}`)}>
          Open user record
        </button>
      )}

      <div className="person-tabs" role="tablist" aria-label="Profile">
        {TABS.map((t) => (
          <button key={t.value} type="button" role="tab" aria-selected={tab === t.value} className={`person-tabs__tab${tab === t.value ? ' is-active' : ''}`} onClick={() => setTab(t.value)}>
            {t.label}
            {t.count > 0 && <span className="person-tabs__count">{t.count}</span>}
          </button>
        ))}
      </div>

      <div className="person-panel__body">
        {tab === 'activity' && <ActivityTab items={activity} go={go} />}
        {tab === 'tasks' && <TasksTab tasks={tasks} go={go} />}
        {tab === 'comments' && <CommentsTab items={comments} go={go} />}
        {tab === 'calendar' && <CalendarTab name={name} />}
      </div>
    </aside>
  );
}

function ActivityTab({ items, go }) {
  const [count, setCount] = useState(STEP);
  const shown = items.slice(0, count);
  const left = items.length - shown.length;
  return (
    <>
      <ul className="person-feed">
        {shown.map((a) => (
          <li key={a.id}>
            <button type="button" className="person-feed__item" disabled={!a.to} onClick={() => go(a.to)}>
              <span className="person-feed__text">
                <b>{a.action}</b> {a.what}
              </span>
              <span className="person-feed__meta">
                {a.module} · {when(a.at)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {left > 0 && (
        <button type="button" className="person-more" onClick={() => setCount((c) => c + STEP)}>
          <ChevronDown size={14} />
          Load {Math.min(STEP, left)} more
        </button>
      )}
    </>
  );
}

function TasksTab({ tasks, go }) {
  return (
    <>
      {tasks.next && (
        <button type="button" className={`person-next person-next--${dueTone(tasks.next)}`} onClick={() => go(tasks.next.to)}>
          <span className="person-next__label">
            <CalendarClock size={13} />
            Next up
          </span>
          <b>{tasks.next.title}</b>
          <span>
            {dueText(tasks.next)} · {tasks.next.module} · from {tasks.next.by}
          </span>
        </button>
      )}
      <ul className="person-tasks">
        {tasks.list.map((t) => (
          <li key={t.id}>
            <button type="button" className={`person-task${t.done ? ' is-done' : ''}`} onClick={() => go(t.to)}>
              {t.done ? <CircleCheck size={15} className="person-task__icon is-done" /> : <CircleDashed size={15} className="person-task__icon" />}
              <span className="person-task__title">{t.title}</span>
              <span className={`person-due person-due--${dueTone(t)}`}>{dueText(t)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function CommentsTab({ items, go }) {
  return (
    <ul className="person-comments">
      {items.map((c) => (
        <li key={c.id}>
          <button type="button" className="person-comment" onClick={() => go(c.to)}>
            <span className="person-comment__on">
              <MessageSquare size={12} />
              {c.what}
            </span>
            <span className="person-comment__bubble">{c.text}</span>
            <span className="person-feed__meta">
              {c.module} · {when(c.at)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function CalendarTab({ name }) {
  const provider = useCalendar(name);
  const [connecting, setConnecting] = useState(null);
  const agenda = useMemo(() => personAgenda(name), [name]);
  const connect = (p) => {
    setConnecting(p);
    setTimeout(() => {
      connectCalendar(name, p);
      setConnecting(null);
    }, 900);
  };
  if (!provider)
    return (
      <div className="person-cal-connect">
        <CalendarDays size={28} strokeWidth={1.6} />
        <b>Connect a calendar</b>
        <p>See {name.split(' ')[0]}’s meetings and what’s coming up this week.</p>
        {['Google Calendar', 'Microsoft Outlook'].map((p) => (
          <button key={p} type="button" className={`person-cal-btn person-cal-btn--${p.startsWith('Google') ? 'google' : 'outlook'}`} disabled={Boolean(connecting)} onClick={() => connect(p)}>
            {connecting === p ? <Loader2 size={14} className="person-spin" /> : <span className="person-cal-btn__logo">{p.startsWith('Google') ? 'G' : 'O'}</span>}
            {connecting === p ? 'Connecting…' : `Connect ${p}`}
          </button>
        ))}
      </div>
    );
  return (
    <div className="person-cal">
      <p className="person-cal__src">
        Connected to <b>{provider}</b>
        <button type="button" className="person-cal__off" onClick={() => connectCalendar(name, null)}>
          Disconnect
        </button>
      </p>
      {agenda.map((d) => (
        <section key={d.day} className="person-cal__day">
          <h4>{dayLabel(d.day)}</h4>
          <ul>
            {d.events.map((e) => (
              <li key={e.id}>
                <span className="person-cal__time">
                  {e.start}–{e.end}
                </span>
                <span className="person-cal__title">{e.title}</span>
                <span className="person-cal__place">{e.place}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
