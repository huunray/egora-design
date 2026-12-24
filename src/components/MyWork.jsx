import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CalendarClock, Check, ChevronDown, Hourglass, Stamp, Undo2, UserPlus } from 'lucide-react';
import SegmentedControl from './SegmentedControl.jsx';
import { useToast } from './Toast.jsx';
import { useWorkflowTasks } from '../data/dashboardData.js';
import { useRateExceptions } from '../data/rates/store.js';
import {
  ASSIGNMENTS,
  DRAFTS,
  INCOME,
  INCOME_PARTS,
  PERIODS,
  SLA_TARGET,
  THROUGHPUT,
  attentionItems,
  comingUp,
  exposure,
  myWorkStore,
  nextEod,
  useMyWork,
} from '../data/myWork.js';
import { batchReviewPath, dealReviewPath } from '../config/dealProducts.js';
import { formatCompactMoney } from '../utils/format.js';
import './DashboardCards.css';
import './MyWork.css';

// a limit request is approved from the limit's own page (or the hierarchy)
const reviewPath = (t) => t?.path ?? (t?.category === 'deal' ? dealReviewPath(t.ref) : t?.category === 'batch' ? batchReviewPath(t.ref) : null);

const KINDS = {
  approval: { label: 'Waiting for approval', icon: Stamp, hue: 0 },
  sla: { label: 'SLA at risk', icon: Hourglass, hue: 4 },
  due: { label: 'Due today', icon: CalendarClock, hue: 3 },
  exception: { label: 'Rate exception', icon: AlertTriangle, hue: 4 },
  assigned: { label: 'Assigned to me', icon: UserPlus, hue: 1 },
  returned: { label: 'Returned to me', icon: Undo2, hue: 5 },
};
// the counts filter the list; "Waiting for approval" includes the ones whose SLA is at risk
const inFilter = (item, f) => !f || item.kind === f || (f === 'approval' && item.kind === 'sla');
const SHOWN = 6;

/* ---------- time wording ---------- */

const pad = (n) => String(n).padStart(2, '0');
const dayDiff = (d) => {
  const a = new Date();
  a.setHours(0, 0, 0, 0);
  const b = new Date(d);
  b.setHours(0, 0, 0, 0);
  return Math.round((b - a) / 864e5);
};
// "Today, 18:30" / "Tomorrow, 09:00" / "07 Nov, 12:00" (with the year when it isn't this year)
const whenLabel = (d) => {
  const n = dayDiff(d);
  const year = d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' };
  const day = n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', ...year });
  return `${day}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
// "in 40 min" / "in 2.5 hours" / "tomorrow" / "in 5 days"
const fromNow = (d) => {
  const ms = d - Date.now();
  if (ms < 60 * 60e3) return `in ${Math.max(1, Math.round(ms / 60e3))} min`;
  const n = dayDiff(d);
  if (n === 0) {
    const h = Math.round((ms / 36e5) * 2) / 2;
    return `in ${h} hour${h === 1 ? '' : 's'}`;
  }
  return n === 1 ? 'tomorrow' : `in ${n} days`;
};
// "just now" / "12 min ago" / "3 h ago" / "yesterday"
const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60e3);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 24 * 60 && dayDiff(new Date(iso)) === 0) return `${Math.round(m / 60)} h ago`;
  const n = -dayDiff(new Date(iso));
  return n <= 1 ? 'yesterday' : `${n} days ago`;
};
const span = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}`);
const cutOff = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};

/**
 * Home › My Work, kept quiet: a strip of counts, what the user left half-done, what needs them, what's
 * coming up, and how the business is doing. */
export default function MyWork() {
  const tasks = useWorkflowTasks();
  const work = useMyWork();
  const exceptions = useRateExceptions();
  const items = useMemo(() => attentionItems(tasks, work, exceptions), [tasks, work, exceptions]);
  const [filter, setFilter] = useState(null);

  const onFilter = (k) => {
    setFilter((f) => (f === k ? null : k));
    document.getElementById('mw-attention')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="mw">
      <ComingUp items={items} filter={filter} onFilter={onFilter} />
      <PickUp picked={work.picked} />
      <Attention items={items} filter={filter} onClear={() => setFilter(null)} />
      <BusinessPulse />
    </div>
  );
}

function Head({ title, count, children }) {
  return (
    <div className="mw-head">
      <h2>
        {title}
        {count != null && <span className="mw-head__count">{count}</span>}
      </h2>
      {children}
    </div>
  );
}

/* ---------- the counts: one compact tile in What's coming up ---------- */

const STAT_KINDS = ['approval', 'sla', 'due'];

function WorkStats({ items, filter, onFilter }) {
  const count = (k) => items.filter((i) => inFilter(i, k)).length;
  const breached = items.filter((i) => i.kind === 'sla' && i.left < 0).length;
  const nextDue = items.find((i) => i.kind === 'due');
  const notes = { sla: breached ? `${breached} breached` : null, due: nextDue ? `next ${nextDue.cutOff}` : null };
  return (
    <div className="mw-tile mw-stats" role="group" aria-label="My work at a glance">
      {STAT_KINDS.map((k) => {
        const c = KINDS[k];
        const Icon = c.icon;
        const on = filter === k;
        return (
          <button key={k} type="button" className={`mw-stat pastel-${c.hue}${on ? ' is-on' : ''}`} aria-pressed={on} title={notes[k] ?? undefined} onClick={() => onFilter(k)}>
            <Icon size={13} strokeWidth={1.9} />
            <span className="mw-stat__label">{c.label}</span>
            <b className={k === 'sla' && breached ? 'is-alert' : undefined}>{count(k)}</b>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- end of day: a single countdown ---------- */

function useNow(ms = 30e3) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function EodCountdown() {
  const navigate = useNavigate();
  useNow();
  const at = nextEod();
  return (
    <button type="button" className="mw-tile mw-eod" onClick={() => navigate('/operation/eod-operations')}>
      <small className="mw-tile__kicker">{whenLabel(at)}</small>
      <b className="mw-eod__count">EOD {fromNow(at)}</b>
      <small className="mw-tile__detail">End of day</small>
    </button>
  );
}

/* ---------- pick up where you left off ---------- */

function PickUp({ picked }) {
  const navigate = useNavigate();
  const toast = useToast();
  return (
    <section aria-label="Pick up where you left off">
      <Head title="Pick up where you left off" />
      <div className="mw-tiles">
        {DRAFTS.map((d) => (
          <div key={d.id} className="mw-tile">
            <small className="mw-tile__kicker">You started {d.kind === 'deal' ? 'creating' : 'a draft'}</small>
            <b className="mw-tile__title">{d.title}</b>
            <small className="mw-tile__detail">{d.detail}</small>
            <div className="mw-tile__foot">
              <span className="mw-tile__prog pastel-0" title={`${d.step} · ${Math.round(d.progress * 100)}% done`}>
                <span style={{ width: `${d.progress * 100}%` }} />
              </span>
              <button type="button" className="mw-link" onClick={() => navigate(d.to)}>
                Continue
              </button>
            </div>
          </div>
        ))}
        {ASSIGNMENTS.map((a) => {
          const done = picked.includes(a.id);
          return (
            <div key={a.id} className="mw-tile">
              <small className="mw-tile__kicker">{a.by} assigned you</small>
              <b className="mw-tile__title">{a.title}</b>
              <small className="mw-tile__detail">{a.detail}</small>
              <div className="mw-tile__foot">
                <small>{ago(a.at)}</small>
                {done ? (
                  <span className="mw-link is-done">
                    <Check size={13} />
                    Picked up
                  </span>
                ) : (
                  <button type="button" className="mw-link" onClick={() => (myWorkStore.pickUp(a.id), toast(`You picked up “${a.title}”`))}>
                    Pick up
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- needs your attention ---------- */

function Attention({ items, filter, onClear }) {
  const [all, setAll] = useState(false);
  const list = items.filter((i) => inFilter(i, filter));
  const shown = all ? list : list.slice(0, SHOWN);
  return (
    <section id="mw-attention" aria-label="Needs your attention">
      <Head title="Needs your attention" count={list.length}>
        <span className="mw-head__tools">
          {filter && (
            <button type="button" className="mw-chipbtn" onClick={onClear}>
              {KINDS[filter].label}
              <span aria-hidden="true">×</span>
            </button>
          )}
          {list.length > SHOWN && (
            <button type="button" className="mw-link" onClick={() => setAll((a) => !a)}>
              {all ? 'Show less' : `View all ${list.length}`}
              <ChevronDown size={13} className={all ? 'is-up' : undefined} />
            </button>
          )}
        </span>
      </Head>
      <div className="mw-card">
        {list.length === 0 ? (
          <p className="mw-empty">Nothing here — you’re all caught up.</p>
        ) : (
          <ul className="mw-list">
            {shown.map((i) => (
              <AttentionRow key={i.id} item={i} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function AttentionRow({ item: i }) {
  const navigate = useNavigate();
  const toast = useToast();
  const path = reviewPath(i.task);

  let tag;
  let action;
  if (i.kind === 'sla' || i.kind === 'approval') {
    tag = i.left < 0 ? { tone: 'red', text: `Breached ${span(-i.left)} ago` } : { tone: i.kind === 'sla' ? 'amber' : 'grey', text: `${span(i.left)} left` };
    action = { label: 'Review', run: () => (path ? navigate(path) : toast(`${i.ref} opens from the settlement desk`)) };
  } else if (i.kind === 'due') {
    const late = cutOff(i.cutOff) < new Date();
    tag = { tone: late ? 'red' : 'amber', text: late ? `Missed ${i.cutOff}` : `By ${i.cutOff}` };
    action = { label: 'Settle', run: () => (myWorkStore.settle(i.id), toast(`${i.ref} marked as settled`)) };
  } else if (i.kind === 'exception') {
    tag = { tone: i.cls === 'BLOCKING' ? 'red' : i.cls === 'WARNING' ? 'amber' : 'grey', text: i.clsLabel };
    action = { label: 'Open', run: () => navigate(i.path) };
  } else if (i.kind === 'returned') {
    tag = { tone: 'grey', text: 'Returned' };
    action = { label: 'Fix', run: () => navigate(path ?? '/operation/my-deals') };
  } else {
    tag = i.picked ? { tone: 'green', text: 'In progress' } : { tone: 'violet', text: 'New' };
    action = i.picked ? null : { label: 'Pick up', run: () => (myWorkStore.pickUp(i.id), toast(`You picked up “${i.title}”`)) };
  }

  return (
    <li className="mw-row">
      <span className={`mw-row__dot pastel-${KINDS[i.kind].hue}`} title={KINDS[i.kind].label} />
      <span className="mw-row__title">
        <b>{i.title}</b>
        {i.ref && <span>{i.ref}</span>}
      </span>
      <span className="mw-row__meta">{i.kind === 'due' ? formatCompactMoney(i.amount, i.currency) : i.by ? `${i.by} · ${i.meta}` : i.meta}</span>
      <span className={`mw-tag mw-tag--${tag.tone}`}>{tag.text}</span>
      {action ? (
        <button type="button" className="mw-link" onClick={action.run}>
          {action.label}
        </button>
      ) : (
        <span className="mw-link is-done">
          <Check size={13} />
        </span>
      )}
    </li>
  );
}

/* ---------- what's coming up ---------- */

function ComingUp({ items, filter, onFilter }) {
  const navigate = useNavigate();
  const list = useMemo(() => comingUp(), []);
  return (
    <section aria-label="What’s coming up">
      <Head title="What’s coming up" />
      <div className="mw-tiles mw-tiles--up">
        <WorkStats items={items} filter={filter} onFilter={onFilter} />
        <EodCountdown />
        {list.map((u) => (
          <button key={u.id} type="button" className={`mw-tile${u.tag === 'Critical' ? ' is-critical' : ''}`} onClick={() => navigate(u.to)}>
            <small className="mw-tile__kicker">
              {whenLabel(u.at)}
              {u.tag === 'Critical' && (
                <span className="mw-tag mw-tag--red mw-critical">
                  <span className="mw-beep" aria-hidden="true" />
                  Critical
                </span>
              )}
            </small>
            <b className="mw-tile__title">{u.title}</b>
            <small className="mw-tile__detail">{u.amount != null ? `${formatCompactMoney(u.amount, u.currency)} · ${u.party}` : u.detail}</small>
            <span className="mw-tile__when">{fromNow(u.at)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ---------- how the business is doing ---------- */

function BusinessPulse() {
  const [period, setPeriod] = useState('today');
  const vs = PERIODS.find((p) => p.value === period).vs;
  return (
    <section aria-label="How the business is doing">
      <Head title="How the business is doing">
        <SegmentedControl label="Period" size="sm" options={PERIODS} value={period} onChange={setPeriod} />
      </Head>
      <div className="mw-biz">
        <ExposureCard />
        <ThroughputCard d={THROUGHPUT[period]} vs={vs} />
        <IncomeCard d={INCOME[period]} vs={vs} />
      </div>
    </section>
  );
}

const HUES = [0, 1, 3];

function Donut({ groups, center }) {
  const R = 46;
  const C = 2 * Math.PI * R;
  const GAP = 3;
  let at = 0;
  return (
    <div className="mw-donut">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={R} className="mw-donut__track" />
        {groups.map((g, i) => {
          const len = Math.max(0, g.share * C - GAP);
          const el = <circle key={g.label} cx="60" cy="60" r={R} className={`mw-donut__seg pastel-${HUES[i]}`} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-at} />;
          at += g.share * C;
          return el;
        })}
      </svg>
      <span className="mw-donut__center">
        <b>{center}</b>
        <small>deals</small>
      </span>
    </div>
  );
}

function Legend({ rows }) {
  return (
    <ul className="mw-legend">
      {rows.map((r, i) => (
        <li key={r.label}>
          <span className={`mw-dot pastel-${HUES[i]}`} />
          <span className="mw-legend__label">{r.label}</span>
          <small>{Math.round(r.share * 100)}%</small>
          <b>{formatCompactMoney(r.value, 'NGN')}</b>
        </li>
      ))}
    </ul>
  );
}

function ExposureCard() {
  const e = useMemo(() => exposure(), []);
  return (
    <article className="mw-card mw-biz__card">
      <header className="mw-biz__head">
        <h3>Outstanding exposure</h3>
      </header>
      <b className="mw-biz__big">{formatCompactMoney(e.total, 'NGN')}</b>
      <div className="mw-exp">
        <Donut groups={e.groups} center={e.deals} />
        <Legend rows={e.groups} />
      </div>
    </article>
  );
}

const TICKS = 40;

function ThroughputCard({ d, vs }) {
  const filled = Math.round((d.onTime / 100) * TICKS);
  const target = Math.round((SLA_TARGET / 100) * TICKS);
  const diff = +(d.onTime - SLA_TARGET).toFixed(1);
  return (
    <article className="mw-card mw-biz__card">
      <header className="mw-biz__head">
        <h3>Throughput & SLA</h3>
        <span className={`mw-tag mw-tag--${diff >= 0 ? 'green' : 'amber'}`}>
          {diff >= 0 ? '+' : ''}
          {diff}% vs target
        </span>
      </header>
      <b className="mw-biz__big">
        {d.onTime}% <small>on time</small>
      </b>
      <div className="mw-ticks pastel-2" aria-label={`${d.onTime}% on time against a ${SLA_TARGET}% target`}>
        {Array.from({ length: TICKS }, (_, i) => (
          <span key={i} className={`${i < filled ? 'is-on' : ''}${i === target - 1 ? ' is-target' : ''}`} />
        ))}
      </div>
      <dl className="mw-facts">
        <div>
          <dt>Processed</dt>
          <dd>
            {d.processed.toLocaleString()} <em>+{d.delta} vs {vs}</em>
          </dd>
        </div>
        <div>
          <dt>Avg turnaround</dt>
          <dd>{d.turnaround} min</dd>
        </div>
        <div>
          <dt>SLA breaches</dt>
          <dd>{d.breaches}</dd>
        </div>
      </dl>
    </article>
  );
}

function IncomeCard({ d, vs }) {
  const total = d.parts.reduce((t, v) => t + v, 0);
  const up = d.delta >= 0;
  const rows = d.parts.map((value, i) => ({ label: INCOME_PARTS[i], value, share: value / total }));
  return (
    <article className="mw-card mw-biz__card">
      <header className="mw-biz__head">
        <h3>Income & yield</h3>
        <span className={`mw-tag mw-tag--${up ? 'green' : 'red'}`}>
          {up ? '+' : '−'}
          {formatCompactMoney(Math.abs(d.delta), 'NGN')} vs {vs}
        </span>
      </header>
      <b className="mw-biz__big">{formatCompactMoney(total, 'NGN')}</b>
      <div className="mw-stack">
        {rows.map((r, i) => (
          <span key={r.label} className={`pastel-${HUES[i]}`} style={{ flexGrow: r.value }} />
        ))}
      </div>
      <Legend rows={rows} />
      <div className="mw-target">
        <span>Monthly target</span>
        <span className="mw-target__bar pastel-0">
          <span style={{ width: `${Math.min(1, d.target) * 100}%` }} />
        </span>
        <b>{Math.round(d.target * 100)}%</b>
      </div>
    </article>
  );
}
