import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, CheckCheck, Inbox, Mail, MailOpen, Undo2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Tabs from '../components/Tabs.jsx';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Pagination from '../components/Pagination.jsx';
import PersonLink from '../components/PersonLink.jsx';
import { INBOX_KINDS, clearItems, markRead, restoreItems, useInbox } from '../state/inbox.js';
import { setActivityOpen } from '../state/activityPanel.js';
import { initials } from '../utils/format.js';
import './InboxPage.css';

/*
 * Inbox: a compact list of everything addressed to you (mentions, assignments, approvals, messages), newest first,
 * grouped by day. Primary = not cleared; Unread; Cleared. Clicking an item marks it read and opens the record it is
 * about (a mention opens with the record's Activity showing, where the comment is).
 */

const TONES = 6;
const toneOf = (name) => ([...name].reduce((h, c) => h + c.charCodeAt(0), 0) % TONES) + 1;

const dayOf = (iso) => new Date(iso).toDateString();
function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 864e5);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
}
// "3:37 pm" today, "17 Nov, 3:37 pm" before
function stamp(iso) {
  const d = new Date(iso);
  const h = d.getHours();
  const time = `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  return d.toDateString() === new Date().toDateString() ? time : `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })}, ${time}`;
}

export default function InboxPage() {
  const navigate = useNavigate();
  const all = useInbox();
  const [tab, setTabState] = useState('primary');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const setTab = (t) => {
    setTabState(t);
    setPage(1);
  };
  const primary = all.filter((x) => !x.cleared);
  const unread = primary.filter((x) => !x.read);
  const cleared = all.filter((x) => x.cleared);
  const list = [...(tab === 'unread' ? unread : tab === 'cleared' ? cleared : primary)].sort((a, b) => new Date(b.at) - new Date(a.at));
  const tabs = [
    { value: 'primary', label: 'Primary', count: primary.length },
    { value: 'unread', label: 'Unread', count: unread.length },
    { value: 'cleared', label: 'Cleared', count: cleared.length },
  ];

  const open = (x) => {
    markRead(x.id);
    setActivityOpen(Boolean(x.path));
    navigate(x.to);
  };

  const pageCount = Math.max(1, Math.ceil(list.length / pageSize));
  const at = Math.min(page, pageCount);
  const shown = list.slice((at - 1) * pageSize, at * pageSize);
  const groups = [];
  for (const x of shown) {
    const key = dayOf(x.at);
    if (groups.at(-1)?.key !== key) groups.push({ key, label: dayLabel(x.at), items: [] });
    groups.at(-1).items.push(x);
  }

  return (
    <div className="inbox">
      <PageHeader
        title="Inbox"
        actions={
          tab !== 'cleared' && list.length > 0 ? (
            <div className="inbox__actions">
              {unread.length > 0 && (
                <Button variant="neutral" block={false} className="btn--sm" onClick={() => markRead(unread.map((x) => x.id))}>
                  <CheckCheck size={14} />
                  Mark all read
                </Button>
              )}
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => clearItems(shown.map((x) => x.id))}>
                <Check size={14} />
                Clear page
              </Button>
            </div>
          ) : null
        }
      />
      <Tabs label="Inbox" tabs={tabs} value={tab} onChange={setTab} />

      <section className="inbox__panel">
        {list.length === 0 ? (
          <EmptyState icon={Inbox} title={tab === 'cleared' ? 'Nothing cleared yet' : tab === 'unread' ? 'You’re all caught up' : 'Your inbox is empty'} description={tab === 'cleared' ? 'Items you clear move here.' : 'Mentions, tasks, approvals and messages for you show here.'} />
        ) : (
          groups.map((g) => (
            <div key={g.key} className="inbox__group">
              <h2 className="inbox__day">{g.label}</h2>
              <ul className="inbox__list">
                {g.items.map((x) => {
                  return (
                    <li key={x.id} className={`inbox-item${x.read ? '' : ' is-unread'}`}>
                      <button type="button" className="inbox-item__main" onClick={() => open(x)}>
                        <span className="inbox-item__dot" aria-label={x.read ? undefined : 'Unread'} />
                        <span className={`inbox-item__avatar pastel-${toneOf(x.by)}`} aria-hidden="true">
                          {initials(x.by)}
                        </span>
                        <span className="inbox-item__text">
                          <span className="inbox-item__line">
                            <b>
                              <PersonLink name={x.by} />
                            </b>{' '}
                            {INBOX_KINDS[x.kind]} <b className="inbox-item__what">{x.what}</b>
                          </span>
                          {x.text && <span className="inbox-item__snippet">{x.text}</span>}
                        </span>
                        <span className="inbox-item__where">{x.where}</span>
                        <time className="inbox-item__time" dateTime={x.at}>
                          {stamp(x.at)}
                        </time>
                      </button>
                      <span className="inbox-item__tools">
                        {tab === 'cleared' ? (
                          <button type="button" className="inbox-item__tool" title="Move back to Primary" aria-label="Move back to Primary" onClick={() => restoreItems(x.id)}>
                            <Undo2 size={14} />
                          </button>
                        ) : (
                          <>
                            <button type="button" className="inbox-item__tool" title={x.read ? 'Mark as unread' : 'Mark as read'} aria-label={x.read ? 'Mark as unread' : 'Mark as read'} onClick={() => markRead(x.id, !x.read)}>
                              {x.read ? <Mail size={14} /> : <MailOpen size={14} />}
                            </button>
                            <button type="button" className="inbox-item__tool" title="Clear" aria-label="Clear" onClick={() => clearItems(x.id)}>
                              <Check size={14} />
                            </button>
                          </>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
        {list.length > 0 && <Pagination page={at} pageCount={pageCount} pageSize={pageSize} total={list.length} onChange={setPage} onPageSizeChange={(n) => (setPageSize(Number(n)), setPage(1))} pageSizes={[25, 50, 100]} />}
      </section>
    </div>
  );
}
