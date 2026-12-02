import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { ArrowRight, Bell, Check, ChevronDown, ChevronUp, History, Search, Send, X } from 'lucide-react';
import { CURRENT_USER } from '../data/mockData.js';
import { fullName, useUsers } from '../data/users.js';
import {
  addActivityEntry,
  isActivitySeen,
  markActivitySeen,
  registerActivity,
  setActivityBadge,
  setActivityOpen,
  useActivityBadge,
  useActivityEntries,
  useActivityOpen,
} from '../state/activityPanel.js';
import { addInboxItem } from '../state/inbox.js';
import PersonLink from './PersonLink.jsx';
import './ActivityPanel.css';

// how many of the latest entries show before "Show earlier"
const RECENT = 8;

// people and wording for the seeded follow-ups that make every record's feed read like real use
const PEOPLE = ['Sarah Ojomo', 'Omotoyosi Iodeyeyiwa', 'Chinedu Okafor', 'John Doe', 'Femi Adewale', 'Ngozi Okafor', 'Grace Williams'];
const COMMENTS = [
  'Checked against the source documents — all good from my side.',
  'Please confirm the settlement details with Operations before this goes live.',
  'Approved in principle. Let’s review again at month-end.',
  'Can we double-check the effective date? Treasury expects it from next week.',
  'Looks right. Flagging @Omotoyosi Iodeyeyiwa for the final sign-off.',
  'Updated after the call with the counterparty this morning.',
];
const SUBJECTS = ['Review request', 'Change for your approval', 'Details confirmed', 'Question on this record'];

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// "Sep 23 at 3:37 pm" (with the year when it isn't this year)
export function when(iso) {
  const d = new Date(iso);
  const month = d.toLocaleString('en-US', { month: 'short' });
  const year = d.getFullYear() === new Date().getFullYear() ? '' : `, ${d.getFullYear()}`;
  const h = d.getHours();
  return `${month} ${d.getDate()}${year} at ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

// "Created and submitted…" → "created and submitted…", but leave "OCI…" or "Authorities — …" alone
// …and leave a name alone ("Barclays Bank plc reported…", "Deutsche Bank AG passed it on"): two capitalised words in a row
const sentence = (t) => (/^[A-Z][a-z]/.test(t) && !/^[A-Z][a-z]+ [A-Z]/.test(t) && !t.includes(' — ') ? t[0].toLowerCase() + t.slice(1) : t);

function seededFollowUps(path, start) {
  const h = hash(path);
  const p = (n) => PEOPLE[(h + n) % PEOPLE.length];
  const latest = Date.now() - 3600e3;
  const at = (ms) => new Date(Math.min(start + ms, latest)).toISOString();
  const out = [
    { key: 's-follow', kind: 'event', by: p(0), at: at(14 * 60e3), text: `added follower: ${p(1)}` },
    { key: 's-comment', kind: 'comment', by: p(1), at: at(3 * 3600e3), text: COMMENTS[h % COMMENTS.length] },
    { key: 's-follow2', kind: 'event', by: p(1), at: at(3.2 * 3600e3), text: `added follower: ${p(2)}` },
  ];
  if (h % 2 === 0) {
    out.push({ key: 's-email', kind: 'email', by: p(2), at: at(26 * 3600e3), to: [p(0)], subject: SUBJECTS[h % SUBJECTS.length], body: 'Sharing the latest on this record — please take a look when you can.' });
  }
  if (h % 3 !== 1) out.push({ key: 's-export', kind: 'event', by: p(3), at: at(2 * 864e5), text: 'exported this record to CSV' });
  return out;
}

// @Name in a comment reads as a mention
function withMentions(text, names) {
  if (!names.length) return text;
  const re = new RegExp(`(@(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}))`, 'g');
  return text.split(re).map((part, i) => (part.startsWith('@') && names.includes(part.slice(1)) ? <b key={i} className="act__mention">{part}</b> : part));
}

/**
 * The Activity of a record on a view page. In place it renders nothing: the page header shows an activity icon
 * after its action buttons (ActivityButton), and that opens the Activity panel, which slides in from the right
 * and pushes the page over (folding the sidebar) to show who did what and when, with search, comments and
 * emails. Drop it where the page used to show its Activity card.
 * seeded: false leaves out the sample follow-ups (a personal feed, not a record's).
 * items: the same timeline items the page builds for its history ({ key, title, by, at?, time, note?, changes?, fresh? }).
 * Items marked fresh put a red count on the activity icon until the panel is first opened, and are highlighted then.
 */
// `step`: show that many entries, then "Load N earlier" adds that many more (a person's long feed)
// `extraTab` (optional): a third composer tab, { key, label, render(path) } — e.g. the SWIFT query on a gpi payment
export default function RecordActivity({ items, seeded = true, step, extraTab }) {
  const open = useActivityOpen();
  const { pathname } = useLocation();
  const fresh = items.filter((i) => i.fresh).length;
  useEffect(() => registerActivity(), []);
  useEffect(() => {
    setActivityBadge(pathname, fresh);
    return () => setActivityBadge(null, 0);
  }, [pathname, fresh]);
  return open ? createPortal(<ActivityPanel items={items} seeded={seeded} step={step} extraTab={extraTab} />, document.body) : null;
}

// The icon in a view page's header, right after its action buttons; it opens and closes the panel
export function ActivityButton() {
  const open = useActivityOpen();
  const badge = useActivityBadge();
  return (
    <button
      type="button"
      className={`act-btn${open ? ' is-open' : ''}`}
      title={open ? 'Hide activity' : 'Activity'}
      aria-label={open ? 'Hide activity' : badge ? `Show activity, ${badge} new` : 'Show activity'}
      aria-pressed={open}
      onClick={() => setActivityOpen(!open)}
    >
      <History size={17} />
      {badge > 0 && <span className="act-btn__badge">{badge}</span>}
    </button>
  );
}

function ActivityPanel({ items, seeded, step, extraTab }) {
  const { pathname } = useLocation();
  const added = useActivityEntries(pathname);
  const users = useUsers();
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [count, setCount] = useState(step ?? RECENT);
  const listRef = useRef(null);
  // the first time this feed is opened its fresh entries stand out (and the icon's count clears)
  const [highlight] = useState(() => !isActivitySeen(pathname));
  useEffect(() => markActivitySeen(pathname), [pathname]);

  const names = useMemo(() => [...new Set([...PEOPLE, ...users.map(fullName)])], [users]);

  const feed = useMemo(() => {
    const times = items.map((i) => (i.at ? new Date(i.at).getTime() : NaN)).filter((t) => !Number.isNaN(t));
    const start = times.length ? Math.min(...times) : Date.now() - 6 * 864e5;
    // the page's history is newest-first; entries without a timestamp keep their place at the start
    const own = [...items].reverse().map((i, n) => ({ key: `r-${i.key}`, kind: 'event', by: i.by, at: i.at, time: i.time, text: sentence(i.title), note: i.note, changes: i.changes, fresh: i.fresh, order: n }));
    const all = [...own, ...(seeded ? seededFollowUps(pathname, start) : []), ...added.map((e) => ({ ...e, key: e.id }))];
    return all.sort((a, b) => (a.at ? new Date(a.at).getTime() : start - 1 + (a.order ?? 0)) - (b.at ? new Date(b.at).getTime() : start - 1 + (b.order ?? 0)));
  }, [items, added, pathname, seeded]);

  const needle = q.trim().toLowerCase();
  const matches = needle
    ? feed.filter((e) => [e.by, e.text, e.note, e.subject, e.body, ...(e.to ?? []), ...(e.changes ?? []).flatMap((c) => [c.field, c.from, c.to])].join(' ').toLowerCase().includes(needle))
    : feed;
  const hidden = !needle && !showAll ? Math.max(0, matches.length - (step ? count : RECENT)) : 0;
  const shown = matches.slice(hidden);

  // open on the latest entries, and follow new ones
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [added.length]);

  return (
    <aside className="act-panel" aria-label="Activity">
      <header className="act-panel__head">
        <h2>Activity</h2>
        <div className="act-panel__tools">
          <button type="button" className={`act-icon${searching ? ' is-on' : ''}`} title="Search activity" aria-label="Search activity" onClick={() => (setSearching((s) => !s), setQ(''))}>
            <Search size={16} />
          </button>
          <span className="act-icon act-icon--bell" title="Following">
            <Bell size={16} />
            <b>{2 + (hash(pathname) % 3)}</b>
          </span>
          <button type="button" className="act-icon" title="Close" aria-label="Close activity" onClick={() => setActivityOpen(false)}>
            <X size={17} />
          </button>
        </div>
      </header>

      {searching && (
        <div className="act-panel__search">
          <Search size={14} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search comments, people or changes…" aria-label="Search activity" />
          {q && (
            <button type="button" aria-label="Clear search" onClick={() => setQ('')}>
              <X size={13} />
            </button>
          )}
        </div>
      )}

      <div className="act-panel__list" ref={listRef}>
        {hidden > 0 && (
          <button type="button" className="act-toggle" onClick={() => (step ? setCount((c) => c + step) : setShowAll(true))}>
            <ChevronDown size={14} />
            {step ? `Load ${Math.min(step, hidden)} more` : `Show ${hidden} earlier`}
          </button>
        )}
        {!step && showAll && !needle && matches.length > RECENT && (
          <button type="button" className="act-toggle" onClick={() => setShowAll(false)}>
            <ChevronUp size={14} />
            Hide
          </button>
        )}
        {shown.length === 0 && <p className="act-empty">{needle ? `Nothing matches “${q}”.` : 'No activity yet.'}</p>}
        <ul className="act-list">
          {shown.map((e) => (
            <li key={e.key} className={`act-item act-item--${e.kind}${highlight && e.fresh ? ' is-new' : ''}`}>
              <div className="act-item__line">
                <p>
                  {e.by ? <PersonLink name={e.by} className="act-item__who" /> : <span className="act-item__who">System</span>} {e.kind === 'comment' ? 'commented' : e.kind === 'email' ? `sent an email to ${e.to.join(', ')}` : e.text}
                </p>
                <time>{e.at ? when(e.at) : e.time}</time>
              </div>
              {e.note && <p className="act-item__note">“{e.note}”</p>}
              {e.changes?.length > 0 && (
                <ul className="act-item__changes">
                  {e.changes.map((c) => (
                    <li key={c.field}>
                      <span>{c.field}</span> {c.from || '—'} <ArrowRight size={11} /> <b>{c.to || '—'}</b>
                    </li>
                  ))}
                </ul>
              )}
              {e.kind === 'comment' && <div className="act-item__bubble">{withMentions(e.text, names)}</div>}
              {e.kind === 'email' && (
                <div className="act-item__email">
                  <b>{e.subject || '(no subject)'}</b>
                  {e.body && <p>{e.body}</p>}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      <Composer path={pathname} users={users} names={names} extraTab={extraTab} />
    </aside>
  );
}

// "@" followed by letters at the end of the text: the name being typed
const mentionQuery = (text) => /(?:^|\s)@([\w ]{0,30})$/.exec(text)?.[1];

function Suggestions({ options, onPick }) {
  if (!options.length) return null;
  return (
    <ul className="act-suggest" role="listbox">
      {options.map((o) => (
        <li key={o.name}>
          <button type="button" onMouseDown={(e) => (e.preventDefault(), onPick(o))}>
            <span className="act-suggest__avatar">{o.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
            <span>
              {o.name}
              {o.email && <small>{o.email}</small>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Composer({ path, users, names, extraTab }) {
  const [tab, setTab] = useState('comment');
  const [comment, setComment] = useState('');
  const [to, setTo] = useState([]);
  const [toQuery, setToQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const people = useMemo(() => {
    const byName = new Map(users.map((u) => [fullName(u), u.email]));
    return names.map((name) => ({ name, email: byName.get(name) ?? `${name.toLowerCase().replace(/\s+/g, '.')}@meristem.com` }));
  }, [users, names]);
  const me = people.find((p) => p.name === CURRENT_USER.name);
  const find = (query, exclude = []) => {
    const s = query.trim().toLowerCase();
    return people.filter((p) => !exclude.includes(p.name) && (!s || p.name.toLowerCase().includes(s) || p.email.toLowerCase().includes(s))).slice(0, 6);
  };

  const mention = mentionQuery(comment);
  const mentionOptions = mention === undefined ? [] : find(mention);
  const pickMention = (p) => setComment((c) => c.replace(/@([\w ]{0,30})$/, `@${p.name} `));

  const sendComment = () => {
    if (!comment.trim()) return;
    addActivityEntry(path, { kind: 'comment', by: CURRENT_USER.name, text: comment.trim() });
    if (comment.includes(`@${CURRENT_USER.name}`)) addInboxItem({ kind: 'mention', by: CURRENT_USER.name, what: document.querySelector('.page-header__title, h1')?.textContent?.trim() || path, where: 'Activity', text: comment.trim(), to: path + window.location.search, path });
    setComment('');
  };
  // sending an email: a short "Sending…" state, then "Email sent", then a fresh form
  const [mail, setMail] = useState({ state: 'idle', to: [] });
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms, fn) => timers.current.push(setTimeout(fn, ms));

  const canEmail = to.length > 0 && (subject.trim() || body.trim()) && mail.state === 'idle';
  const sendEmail = () => {
    if (!canEmail) return;
    const email = { kind: 'email', by: CURRENT_USER.name, to, subject: subject.trim(), body: body.trim() };
    setMail({ state: 'sending', to });
    later(1300, () => {
      addActivityEntry(path, email);
      setTo([]);
      setToQuery('');
      setSubject('');
      setBody('');
      setMail({ state: 'sent', to: email.to });
    });
    later(3100, () => setMail({ state: 'idle', to: [] }));
  };

  return (
    <div className="act-compose">
      <div className="act-compose__tabs" role="tablist">
        {['comment', 'email', ...(extraTab ? [extraTab.key] : [])].map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'is-active' : undefined} onClick={() => setTab(t)}>
            {t === 'comment' ? 'Comment' : t === 'email' ? 'Email' : extraTab.label}
          </button>
        ))}
      </div>

      {extraTab && tab === extraTab.key ? (
        extraTab.render(path)
      ) : tab === 'comment' ? (
        <div className="act-compose__box">
          <textarea
            rows={2}
            value={comment}
            placeholder="Write a comment — type @ to mention someone"
            onChange={(e) => setComment(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && mention === undefined) {
                e.preventDefault();
                sendComment();
              }
            }}
          />
          <Suggestions options={mentionOptions} onPick={pickMention} />
          <div className="act-compose__bar">
            <button type="button" className="act-icon" title="Mention someone" onClick={() => setComment((c) => `${c}${c && !c.endsWith(' ') ? ' ' : ''}@`)}>
              @
            </button>
            <button type="button" className="act-send" disabled={!comment.trim()} onClick={sendComment} aria-label="Post comment">
              <Send size={14} />
            </button>
          </div>
        </div>
      ) : (
        <div className={`act-compose__box act-compose__box--email${mail.state !== 'idle' ? ' is-busy' : ''}`}>
          {mail.state !== 'idle' && (
            <div className={`act-mail-status act-mail-status--${mail.state}`} role="status" aria-live="polite">
              {mail.state === 'sending' ? <span className="act-mail-status__spinner" /> : (
                <span className="act-mail-status__check">
                  <Check size={20} strokeWidth={2.6} />
                </span>
              )}
              <b>{mail.state === 'sending' ? 'Sending email…' : 'Email sent'}</b>
              <small>to {mail.to.join(', ')}</small>
            </div>
          )}
          <div className="act-mail-row">
            <span>From</span>
            <span className="act-mail-from">
              <span className="act-suggest__avatar">{CURRENT_USER.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
              <b>{CURRENT_USER.name}</b>
              <small title={me?.email}>{me?.email}</small>
            </span>
          </div>
          <div className="act-mail-row act-mail-row--to">
            <span>To</span>
            <div className="act-chips">
              {to.map((n) => (
                <span key={n} className="act-chip">
                  {n}
                  <button type="button" aria-label={`Remove ${n}`} onClick={() => setTo((t) => t.filter((x) => x !== n))}>
                    <X size={11} />
                  </button>
                </span>
              ))}
              <input
                value={toQuery}
                placeholder={to.length ? '' : 'Tag people'}
                onChange={(e) => setToQuery(e.target.value)}
                onKeyDown={(e) => {
                  const first = find(toQuery, to)[0];
                  if (e.key === 'Enter' && toQuery && first) {
                    e.preventDefault();
                    setTo((t) => [...t, first.name]);
                    setToQuery('');
                  } else if (e.key === 'Backspace' && !toQuery && to.length) setTo((t) => t.slice(0, -1));
                }}
              />
            </div>
            {toQuery && <Suggestions options={find(toQuery, to)} onPick={(p) => (setTo((t) => [...t, p.name]), setToQuery(''))} />}
          </div>
          <div className="act-mail-row">
            <span>Subject</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="What it’s about" />
          </div>
          <textarea className="act-mail-body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your email…" />
          <div className="act-mail-foot">
            <button type="button" className="act-mail-send" disabled={!canEmail} onClick={sendEmail}>
              <Send size={13} />
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
