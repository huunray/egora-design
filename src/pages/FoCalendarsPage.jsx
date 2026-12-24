import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRightFromLine, Banknote, CalendarCheck2, CalendarClock, CalendarDays, CalendarPlus, CalendarRange, CheckCircle2, ChevronDown, ChevronRight, ChevronUp, Clock, Download, Eye, FileClock, Hash, History, Hourglass, Lock, Pencil, Plus, SearchX, Sunrise, Undo2, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Tabs from '../components/Tabs.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { KvChips, KvCode } from '../components/KvTable.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { CalFlag, CalStatus, ClassTag, DateTile, Two, ViewPanel, Waiting, changesFor, rowMenu, sn, useGo } from '../components/CalendarBits.jsx';
import { CAL_BASE, CONVENTIONS, CURRENCIES, HOLIDAY_NOTE, KINDS, RULE_SETS, SCOPES, calPath, clockName, fDay, fShort, fStamp, fTime, fWeek } from '../data/calendars/config.js';
import { addDays, askAdd, askBusinessDay, askCount, askMove, askValueDate, askWindow, cutoffFor, dayInfo, daysBetween, expiryOn, isThin, loadedTo, monthsAhead, nextTime, upcoming, validDate, yearOf } from '../data/calendars/engine.js';
import { attention, cutTimeText, missingCutoffs, useCal, waiting, waitingLike } from '../data/calendars/store.js';

/* Configuration › Calendars: its seven pages. All Calendars also holds the business date strip and Needs Attention. */

const none = (title) => <EmptyState icon={SearchX} title={title} />;
const has = (q, ...vals) => !q || vals.some((v) => String(v ?? '').toLowerCase().includes(q.trim().toLowerCase()));

/* ---------- business date strip ---------- */
function Strip({ s }) {
  const last = s.rolls[0];
  const eod = s.cutoffs.find((c) => c.appliesTo === 'EOD');
  const eodTime = cutoffFor(s, 'Operational', 'EOD', s.businessDate)?.time ?? eod?.times[0].time;
  const tomorrow = addDays(s.businessDate, 1);
  const closed = ['NG', 'PTB', 'USD', 'EUR', 'GBP', 'USD+NGN'].map((code) => ({ code, i: dayInfo(s, code, tomorrow) })).filter((x) => x.i.holiday);
  const over = s.cutoffs.filter((c) => c.override?.date === tomorrow);
  const cells = [
    [CalendarDays, 'Business date', fWeek(s.businessDate), 'Open: postings book to this date'],
    [History, 'Last date roll', `${fShort(last.from)} → ${fShort(last.to)} at ${fTime(last.rolledAt.slice(11))}`, `${last.runId}${last.note ? ` · Late: ${last.note}` : ' · On time'}`],
    [Clock, 'EOD starts', `${fTime(eodTime)} today`, null],
    [Sunrise, 'Tomorrow', closed.length ? closed.map((x) => `${x.code} closed`).join(', ') : over.length ? 'Earlier cut-off' : 'A normal business day', [...new Set(closed.map((x) => x.i.name)), ...over.map((c) => `${c.name} at ${fTime(c.override.time)}`)].join(' · ') || null],
  ];
  return (
    <section className="fcl-strip">
      {cells.map(([Icon, label, value, note]) => (
        <div key={label}>
          <Icon size={17} strokeWidth={1.8} />
          <span>
            <small>{label}</small>
            <b>{value}</b>
            {note && <em>{note}</em>}
          </span>
        </div>
      ))}
    </section>
  );
}

/* ---------- needs attention: one quiet line that opens ---------- */
let attentionOpen = false; // stays open when coming back from a row's page; closed again after leaving Calendars
const ICONS = { holiday: CalendarDays, calendar: CalendarRange, cutoff: Clock };
function Attention({ s, onHoliday }) {
  const go = useGo();
  const [open, setOpen] = useState(attentionOpen);
  const items = attention(s);
  useEffect(
    () => () => {
      setTimeout(() => {
        if (!window.location.pathname.replace(/^\/egora-design(?=\/)/, '').startsWith(CAL_BASE)) attentionOpen = false;
      }, 0);
    },
    []
  );
  if (!items.length) return null;
  const toggle = () => {
    attentionOpen = !open;
    setOpen(!open);
  };
  return (
    <section className="fcl-att">
      <button type="button" className="fcl-att__line" aria-expanded={open} aria-controls="fcl-att-list" onClick={toggle}>
        <AlertTriangle size={16} />
        <b>Needs Attention</b>
        <span className="fcl-att__count">{items.length}</span>
        <span className="fcl-att__short">{!open && items.map((i) => i.short).join(' · ')}</span>
        <em>
          {open ? 'Hide' : 'View'}
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </em>
      </button>
      {open && (
        <ul id="fcl-att-list">
          {items.map((i) => {
            const Icon = ICONS[i.icon];
            return (
              <li key={i.key}>
                <button type="button" onClick={() => (i.to ? go(i.to) : onHoliday(i.holiday))}>
                  <Icon size={16} />
                  <Two main={i.title} sub={i.detail} />
                  <StatusPill tone="amber" label={i.tag} />
                  <em>
                    {i.action}
                    <ChevronRight size={14} />
                  </em>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ---------- tab: calendars ---------- */
function CalendarsTab({ s }) {
  const go = useGo();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState(ALL);
  const rows = useMemo(() => s.calendars.filter((c) => (kind === ALL || c.kind === kind) && has(q, c.code, c.name, c.timezone)), [s.calendars, q, kind]);
  const pending = waitingLike(s, 'calnew:');
  const columns = [
    sn,
    { key: 'code', header: 'Calendar', sortable: true, render: (c) => <span className="fcl-cal"><CalFlag cal={c} all={s.calendars} /><Two mono main={c.code} sub={`${c.name}${c.shared ? '' : ' · this bank'}`} /></span> },
    { key: 'kind', header: 'Type', sortable: true, render: (c) => <Two main={KINDS[c.kind]} sub={c.kind === 'Joint' ? c.constituents.join(' + ') : null} /> },
    { key: 'weekend', header: 'Weekend', render: (c) => (c.kind === 'Joint' ? <span className="muted">—</span> : c.weekend === 'None' ? 'None (24×7)' : c.weekend) },
    { key: 'timezone', header: 'Time zone' },
    {
      key: 'loaded',
      header: 'Holidays loaded to',
      render: (c) => {
        const d = loadedTo(s, c);
        return d ? <span className={isThin(s, c) ? 'fcl-amber' : undefined}><Two main={fDay(d)} sub={`${monthsAhead(d)} ${monthsAhead(d) === 1 ? 'month' : 'months'} ahead`} /></span> : <span className="muted">—</span>;
      },
    },
    {
      key: 'up',
      header: 'Upcoming closures',
      render: (c) => {
        const u = upcoming(s, c.code);
        return u.length ? <Two main={u.map((h) => fShort(h.date)).join(', ')} sub={u[0].name} /> : <span className="muted">—</span>;
      },
    },
    { key: 'version', header: 'Version', align: 'center', render: (c) => `v${c.version}` },
    {
      key: 'status',
      header: 'Status',
      render: (c) => (
        <span className="fcl-tags">
          <CalStatus status={c.status} />
          {waiting(s, `cal:${c.code}`) && <Waiting />}
        </span>
      ),
    },
    rowMenu((c) => c.code, (c) => {
      const w = Boolean(waiting(s, `cal:${c.code}`)) || c.status !== 'Active';
      const why = c.status !== 'Active' ? 'This calendar is retired' : 'Waiting for approval';
      return [
        { label: 'View', icon: Eye, onClick: () => go(calPath.view(c.code)) },
        { label: 'Edit calendar', icon: Pencil, disabled: w, disabledReason: why, onClick: () => go(calPath.edit(c.code)) },
        { label: 'Retire calendar', icon: Lock, danger: true, disabled: w, disabledReason: why, onClick: () => go(calPath.retire(c.code)) },
      ];
    }),
  ];
  return (
    <>
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search code, name or time zone"
        filters={[{ key: 'kind', label: 'Type', value: kind, options: Object.entries(KINDS).map(([value, label]) => ({ value, label })), onChange: setKind }]}
      />
      {pending.map((r) => (
        <Link key={r.reference} to={calPath.approval(r.reference)} className="fcl-pending">
          <Clock size={14} />
          <span>{`${r.label} · ${r.reference}`}</span>
          <Waiting label="Waiting for approval" />
        </Link>
      ))}
      <DataTable pageSize={10} rowKey="code" rows={rows} columns={columns} rowClass={(c) => (c.status === 'Retired' ? 'row-muted' : '')} onRowClick={(c) => go(calPath.view(c.code))} empty={none('No calendars match these filters.')} />
    </>
  );
}

/* ---------- tab: holidays ---------- */
export function holidayActions(s, h, go) {
  const w = waiting(s, `hol:${h.id}`);
  return [
    { label: 'View on calendar', icon: CalendarRange, onClick: () => go(`${calPath.view(h.calendar, 'year')}&year=${yearOf(h.date)}&day=${h.date}`) },
    h.status === 'Provisional' && !w && { label: 'Confirm holiday', icon: CalendarCheck2, onClick: () => go(calPath.confirm(h.id)) },
    h.status !== 'Withdrawn' && h.date >= s.businessDate && !w && { label: 'Withdraw holiday', icon: Undo2, danger: true, onClick: () => go(calPath.withdraw(h.id)) },
  ].filter(Boolean);
}
export function HolidayPanel({ s, h, onClose }) {
  const go = useGo();
  const w = waiting(s, `hol:${h.id}`);
  const n = daysBetween(s.businessDate, h.date);
  const acts = holidayActions(s, h, go);
  return (
    <ViewPanel
      title={h.name}
      subtitle={`${h.calendar} · v${h.version}`}
      onClose={onClose}
      tags={
        <>
          <CalStatus status={h.status} />
          <ClassTag cls={h.cls} />
          {h.halfDay && <StatusPill tone="blue" label="Half-day" />}
          {w && <Waiting label="Waiting for approval" />}
        </>
      }
      hero={<DateTile date={h.date} note={n === 0 ? 'Today' : n > 0 ? `In ${n} ${n === 1 ? 'day' : 'days'}` : `${-n} ${n === -1 ? 'day' : 'days'} ago`} />}
      note={h.halfDay && h.status === 'Confirmed' ? 'A half-day. The day is still a business day.' : HOLIDAY_NOTE[h.status]}
      facts={[
        ['Calendar', h.calendar],
        ['Class', h.cls],
        ['Status', h.status],
        ['Declared', fStamp(h.declaredAt)],
        ['Version', `v${h.version}`],
        ['Source', h.source],
      ]}
      changes={s.changes.filter((c) => c.target === `hol:${h.id}` || (c.calendars.includes(h.calendar) && c.what.includes(h.name)))}
      footer={
        <div className="fcl-foot">
          {w && <Button block={false} variant="outline" onClick={() => go(calPath.approval(w.reference))}>Open in My Work</Button>}
          {acts.map((a) => (
            <Button key={a.label} block={false} variant={a.label === 'Confirm holiday' ? undefined : 'outline'} onClick={a.onClick}>
              {a.label}
            </Button>
          ))}
        </div>
      }
    />
  );
}
function HolidaysTab({ s, onOpen }) {
  const go = useGo();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(ALL);
  const [code, setCode] = useState(ALL);
  const [when, setWhen] = useState('today');
  const rows = useMemo(
    () =>
      s.holidays
        .filter((h) => (status === ALL || h.status === status) && (code === ALL || h.calendar === code) && (when === ALL || (when === 'today' ? h.date >= s.businessDate : h.date.startsWith(when))) && has(q, h.name, h.calendar, h.source))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [s.holidays, s.businessDate, q, status, code, when]
  );
  const prov = s.holidays.filter((h) => h.status === 'Provisional').length;
  const wait = waitingLike(s, 'hol').length;
  const columns = [
    sn,
    { key: 'date', header: 'Date', sortable: true, render: (h) => fWeek(h.date) },
    {
      key: 'name',
      header: 'Holiday',
      sortable: true,
      render: (h) => (
        <span className="fcl-tags">
          <b className="fcl-strong">{h.name}</b>
          {h.halfDay && <StatusPill tone="blue" label="Half-day" />}
        </span>
      ),
    },
    { key: 'calendar', header: 'Calendar', sortable: true, render: (h) => <span className="fcl-cal"><CalFlag cal={s.calendars.find((c) => c.code === h.calendar)} all={s.calendars} size={20} /><span className="fcl-mono">{h.calendar}</span></span> },
    { key: 'cls', header: 'Class', render: (h) => <ClassTag cls={h.cls} /> },
    {
      key: 'status',
      header: 'Status',
      render: (h) => (
        <span className="fcl-tags">
          <CalStatus status={h.status} />
          {waiting(s, `hol:${h.id}`) && <Waiting />}
        </span>
      ),
    },
    { key: 'source', header: 'Source', wrap: true, render: (h) => h.source || '—' },
    { key: 'declaredAt', header: 'Declared', render: (h) => fDay(h.declaredAt?.slice(0, 10)) },
    rowMenu((h) => h.name, (h) => [{ label: 'View', icon: Eye, onClick: () => onOpen(h.id) }, ...holidayActions(s, h, go)]),
  ];
  return (
    <>
      <div className="fcl-top">
        <p>
          <b>{prov}</b> provisional · <b>{wait}</b> waiting in My Work · Lunar holidays stay provisional until the Federal Government declares them.
        </p>
      </div>
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search holiday, calendar or source"
        filters={[
          { key: 'status', label: 'Status', value: status, options: ['Provisional', 'Confirmed', 'Withdrawn'], onChange: setStatus },
          { key: 'code', label: 'Calendar', value: code, options: s.calendars.filter((c) => c.kind !== 'Joint').map((c) => c.code), onChange: setCode },
          { key: 'when', label: 'When', value: when, options: [{ value: 'today', label: 'From today' }, '2026', '2027'], onChange: setWhen },
        ]}
      />
      <DataTable pageSize={10} rows={rows} columns={columns} onRowClick={(h) => onOpen(h.id)} empty={none('No holidays match these filters.')} />
    </>
  );
}

/* ---------- tab: cut-offs ---------- */
function CutoffPanel({ s, c, onClose }) {
  const go = useGo();
  const w = waiting(s, `cut:${c.id}`);
  const next = nextTime(c, s.businessDate);
  return (
    <ViewPanel
      title={c.name}
      subtitle={`${c.scope} · ${c.appliesTo} · v${c.version}`}
      onClose={onClose}
      tags={w && <Waiting label="Waiting for approval" />}
      hero={
        <div className="fcl-time">
          <b>{cutTimeText(c, s.businessDate)}</b>
          <span>
            {clockName(c.timezone)} time
            {c.override && <small>{`${fDay(c.override.date)}: ${fTime(c.override.time)}, ${c.override.reason}`}</small>}
          </span>
        </div>
      }
      note={c.effect}
      facts={[
        ['Applies to', c.appliesTo],
        ['In force', inForce(c)],
        ['Next time', next ? `${fTime(next.time)} from ${fDay(next.from)}` : '—'],
        ['Set by', `Set by ${c.setBy}`],
        ['Version', `v${c.version}`],
        ...(c.times.length > 1 ? [['Times on record', c.times.map((t) => `${fTime(t.time)} from ${fDay(t.from)}`).join('; ')]] : []),
      ]}
      changes={changesFor(s, `cut:${c.id}`)}
      footer={
        w ? (
          <Button block={false} variant="outline" onClick={() => go(calPath.approval(w.reference))}>
            Open in My Work
          </Button>
        ) : (
          <div className="fcl-foot">
            <Button block={false} variant="outline" onClick={() => go(calPath.cutOverride(c.id))}>
              Add one-day override
            </Button>
            <Button block={false} onClick={() => go(calPath.cutChange(c.id))}>
              Change time
            </Button>
          </div>
        )
      }
    />
  );
}
const inForce = (c) => (c.effectiveTo ? `${fDay(c.times[0].from)} – ${fDay(c.effectiveTo)}` : `From ${fDay([...c.times].sort((a, b) => a.from.localeCompare(b.from))[0].from)}`);
function CutoffsTab({ s }) {
  const go = useGo();
  const [scope, setScope] = useState(ALL);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const rows = useMemo(() => {
    const missing = missingCutoffs(s).map((code) => ({ id: `missing-${code}`, missing: true, name: `${code} payments`, scope: 'Currency', appliesTo: code, w: waiting(s, `cutnew:Currency:${code}`) }));
    const added = waitingLike(s, 'cutnew:')
      .filter((r) => !missing.some((m) => r.target === `cutnew:Currency:${m.appliesTo}`))
      .map((r) => ({ id: r.reference, missing: true, name: r.data.name, scope: r.data.scope, appliesTo: r.data.appliesTo, w: r }));
    return [...s.cutoffs, ...added, ...missing].filter((c) => (scope === ALL || c.scope === scope) && has(q, c.name, c.appliesTo));
  }, [s, scope, q]);
  const c0 = s.cutoffs.find((c) => c.id === open);
  const dash = <span className="muted">—</span>;
  const columns = [
    sn,
    { key: 'name', header: 'Cut-off', render: (c) => <Two main={c.name} sub={c.missing ? null : `Set by ${c.setBy} · v${c.version}`} /> },
    { key: 'scope', header: 'Type' },
    { key: 'appliesTo', header: 'Applies to', render: (c) => <span className="fcl-mono">{c.appliesTo}</span> },
    {
      key: 'time',
      header: 'Time',
      render: (c) => {
        if (c.missing) return c.w ? <Waiting /> : <StatusPill tone="amber" label="Not set" />;
        const next = nextTime(c, s.businessDate);
        return <Two main={cutTimeText(c, s.businessDate)} sub={`${clockName(c.timezone)}${next && next !== c.times[0] ? ` · ${fTime(next.time)} from ${fShort(next.from)}` : ''}`} />;
      },
    },
    { key: 'force', header: 'In force', render: (c) => (c.missing ? dash : inForce(c)) },
    { key: 'override', header: 'One-day override', render: (c) => (c.override ? <Two main={`${fDay(c.override.date)}, ${fTime(c.override.time)}`} sub={c.override.reason} /> : dash) },
    { key: 'effect', header: 'What it does', render: (c) => (c.effect ? <span className="fcl-wrap">{c.effect}</span> : dash) },
    rowMenu((c) => c.name, (c) => {
      if (c.missing) return [c.w ? { label: 'Open in My Work', icon: Eye, onClick: () => go(calPath.approval(c.w.reference)) } : { label: 'Set cut-off', icon: Clock, onClick: () => go(calPath.cutAdd(c.appliesTo)) }];
      const w = waiting(s, `cut:${c.id}`);
      return [{ label: 'View', icon: Eye, onClick: () => setOpen(c.id) }, !w && { label: 'Change time', icon: Clock, onClick: () => go(calPath.cutChange(c.id)) }, !w && { label: 'Add one-day override', icon: CalendarClock, onClick: () => go(calPath.cutOverride(c.id)) }];
    }),
  ];
  return (
    <>
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search cut-off or code"
        filters={[{ key: 'scope', label: 'Type', value: scope, options: SCOPES, onChange: setScope }]}
      />
      <DataTable pageSize={20} pageSizes={[20, 50]} rows={rows} columns={columns} rowClass={(c) => (c.missing ? 'fcl-row-amber' : '')} onRowClick={(c) => (c.missing ? go(c.w ? calPath.approval(c.w.reference) : calPath.cutAdd(c.appliesTo)) : setOpen(c.id))} empty={none('No cut-offs match these filters.')} />
      {c0 && <CutoffPanel s={s} c={c0} onClose={() => setOpen(null)} />}
    </>
  );
}

/* ---------- tab: places ---------- */
function PlacesTab({ s }) {
  const go = useGo();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const rows = useMemo(() => s.places.filter((p) => has(q, p.place, p.name, p.calendar, p.note)), [s.places, q]);
  const p0 = s.places.find((p) => p.place === open);
  const w0 = p0 && waiting(s, `place:${p0.place}`);
  const columns = [
    sn,
    { key: 'place', header: 'Place', sortable: true, render: (p) => <b className="fcl-mono">{p.place}</b> },
    { key: 'name', header: 'Bank or branch', sortable: true },
    {
      key: 'calendar',
      header: 'Calendar that governs it',
      render: (p) => (
        <span className="fcl-tags" onClick={(e) => e.stopPropagation()}>
          <Link to={calPath.view(p.calendar)} className="fcl-link">{p.calendar}</Link>
          {waiting(s, `place:${p.place}`) && <Waiting />}
        </span>
      ),
    },
    { key: 'note', header: 'Note', render: (p) => p.note || <span className="muted">—</span> },
    rowMenu((p) => p.place, (p) => [{ label: 'View', icon: Eye, onClick: () => setOpen(p.place) }, !waiting(s, `place:${p.place}`) && { label: 'Change calendar', icon: Pencil, onClick: () => go(calPath.placeEdit(p.place)) }]),
  ];
  return (
    <>
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search place, bank or calendar"
      />
      {waitingLike(s, 'place:')
        .filter((r) => !s.places.some((p) => r.target === `place:${p.place}`))
        .map((r) => (
          <Link key={r.reference} to={calPath.approval(r.reference)} className="fcl-pending">
            <Clock size={14} />
            <span>{`${r.label} · ${r.reference}`}</span>
            <Waiting label="Waiting for approval" />
          </Link>
        ))}
      <DataTable pageSize={10} rowKey="place" rows={rows} columns={columns} onRowClick={(p) => setOpen(p.place)} empty={none('No places match this search.')} />
      {p0 && (
        <ViewPanel
          title={p0.name}
          subtitle={p0.place}
          onClose={() => setOpen(null)}
          tags={w0 && <Waiting label="Waiting for approval" />}
          facts={[
            ['Place', p0.place],
            ['Bank or branch', p0.name],
            ['Calendar that governs it', p0.calendar],
            ['Note', p0.note],
          ]}
          changes={changesFor(s, `place:${p0.place}`)}
          footer={
            <div className="fcl-foot">
              <Button block={false} variant="outline" onClick={() => go(calPath.view(p0.calendar))}>
                Open calendar
              </Button>
              {!w0 && (
                <Button block={false} onClick={() => go(calPath.placeEdit(p0.place))}>
                  Change calendar
                </Button>
              )}
            </div>
          }
        />
      )}
    </>
  );
}

/* ---------- tab: business date & periods ---------- */
const AREAS = [
  { value: 'date', label: 'Business Date' },
  { value: 'rolls', label: 'Date Rolls' },
  { value: 'periods', label: 'Periods' },
  { value: 'policies', label: 'Bank Policies' },
];
const PERIOD_NOTE = { Open: 'Postings accepted.', Closing: 'Period-end running.', Closed: 'Closed by EOD; corrections go to the next open period.', Locked: 'Signed by Finance; nothing changes it.' };
function PeriodsTab({ s, area, onArea }) {
  const go = useGo();
  const [open, setOpen] = useState(null); // { kind: 'period' | 'policy', id }
  const eod = cutoffFor(s, 'Operational', 'EOD', s.businessDate);
  const lockable = (p) => p.status === 'Closed' && p.kind !== 'Day' && !waiting(s, `per:${p.id}`);
  const period = open?.kind === 'period' && s.periods.find((p) => p.id === open.id);
  const policy = open?.kind === 'policy' && s.policies.find((p) => p.id === open.id);
  const target = period ? `per:${period.id}` : policy ? `pol:${policy.id}` : null;
  const w = target && waiting(s, target);
  return (
    <>
      {/* the same tab track as the deal view page */}
      <Panel className="deal-tabs fcl-track">
        <Tabs label="Business date and periods" tabs={AREAS} value={area} onChange={onArea} />
      </Panel>
      {area === 'date' && (
        <DetailSection
          title="Business Date"
          fields={[
            ['Business date', fWeek(s.businessDate)],
            ['State', <CalStatus status="Open" />],
            ['Moved there by', `${s.rolls[0].runId}`],
            ['EOD starts', eod ? `${fTime(eod.time)} today` : '—'],
          ]}
        />
      )}
      {area === 'rolls' && (
        <Panel>
          <DataTable
            rowKey="from"
            rows={s.rolls}
            columns={[
              { key: 'from', header: 'From', render: (r) => fWeek(r.from) },
              { key: 'to', header: 'To', render: (r) => fWeek(r.to) },
              { key: 'runId', header: 'EOD run', render: (r) => <span className="fcl-mono">{r.runId}</span> },
              { key: 'rolledAt', header: 'Rolled at', render: (r) => fStamp(r.rolledAt) },
              {
                key: 'note',
                header: 'On time',
                wrap: true,
                render: (r) =>
                  r.note ? (
                    <span className="fcl-tags">
                      <StatusPill tone="amber" label="Late" />
                      {r.note}
                    </span>
                  ) : (
                    <StatusPill tone="green" label="On time" />
                  ),
              },
            ]}
          />
        </Panel>
      )}
      {area === 'periods' && (
        <Panel>
          <DataTable
            pageSize={10}
            rows={s.periods}
            onRowClick={(p) => setOpen({ kind: 'period', id: p.id })}
            columns={[
              { key: 'label', header: 'Period', render: (p) => <b className="fcl-strong">{p.label}</b> },
              { key: 'kind', header: 'Type' },
              { key: 'start', header: 'From', render: (p) => fDay(p.start) },
              { key: 'end', header: 'To', render: (p) => fDay(p.end) },
              {
                key: 'status',
                header: 'Status',
                render: (p) => (
                  <span className="fcl-tags">
                    <CalStatus status={p.status} />
                    {waiting(s, `per:${p.id}`) && <Waiting />}
                  </span>
                ),
              },
              { key: 'lockedBy', header: 'Locked by', render: (p) => (p.lockedBy ? <Two main={p.lockedBy} sub={fStamp(p.lockedAt)} /> : <span className="muted">—</span>) },
              rowMenu((p) => p.label, (p) => [{ label: 'View', icon: Eye, onClick: () => setOpen({ kind: 'period', id: p.id }) }, lockable(p) && { label: 'Lock period', icon: Lock, onClick: () => go(calPath.lock(p.id)) }]),
            ]}
          />
        </Panel>
      )}
      {area === 'policies' && (
        <Panel>
          <DataTable
            rows={s.policies}
            onRowClick={(p) => setOpen({ kind: 'policy', id: p.id })}
            columns={[
              { key: 'k', header: 'Question', render: (p) => <b className="fcl-strong">{p.k}</b> },
              {
                key: 'v',
                header: 'This bank',
                wrap: true,
                render: (p) => (
                  <span className="fcl-tags">
                    {p.v}
                    {waiting(s, `pol:${p.id}`) && <Waiting />}
                  </span>
                ),
              },
              { key: 'note', header: 'Note', wrap: true, render: (p) => p.note || <span className="muted">—</span> },
              rowMenu((p) => p.k, (p) => [{ label: 'View', icon: Eye, onClick: () => setOpen({ kind: 'policy', id: p.id }) }, !waiting(s, `pol:${p.id}`) && { label: 'Change policy', icon: Pencil, onClick: () => go(calPath.policy(p.id)) }]),
            ]}
          />
        </Panel>
      )}
      {period && (
        <ViewPanel
          title={period.label}
          subtitle={period.kind}
          onClose={() => setOpen(null)}
          tags={
            <>
              <CalStatus status={period.status} />
              {w && <Waiting label="Waiting for approval" />}
            </>
          }
          note={PERIOD_NOTE[period.status]}
          facts={[
            ['From', fDay(period.start)],
            ['To', fDay(period.end)],
            ['Locked by', period.lockedBy],
            ['Locked at', period.lockedAt && fStamp(period.lockedAt)],
          ]}
          changes={changesFor(s, target)}
          footer={lockable(period) && <Button block={false} onClick={() => go(calPath.lock(period.id))}>Lock period</Button>}
        />
      )}
      {policy && (
        <ViewPanel
          title={policy.k}
          subtitle="Bank policy"
          onClose={() => setOpen(null)}
          tags={w && <Waiting label="Waiting for approval" />}
          facts={[
            ['This bank', policy.v],
            ['Other choices', policy.options.filter((o) => o !== policy.v).join('; ')],
            ['Note', policy.note],
          ]}
          changes={changesFor(s, target)}
          footer={!w && <Button block={false} onClick={() => go(calPath.policy(policy.id))}>Change policy</Button>}
        />
      )}
    </>
  );
}

/* ---------- date checker: pick a question, fill the fields, read the answer ---------- */
const BLANK = { cal: 'USD+NGN', date: '2026-11-10', to: '2026-11-30', n: '2', convention: 'Following', ccy: 'USD', time: '16:00', place: 'PTB-VI', rules: 'UCP 600', days: '90', after: 'keep' };
// each question opens with its own example
const QUESTIONS = [
  { value: 'value', icon: Banknote, label: 'When will a payment settle?', start: {} },
  { value: 'open', icon: CalendarCheck2, label: 'Is it a business day?', start: { date: '2026-11-11' } },
  { value: 'move', icon: ArrowRightFromLine, label: 'Move a date off a closed day', start: { date: '2026-12-28' } },
  { value: 'add', icon: CalendarPlus, label: 'Add business days', start: {} },
  { value: 'count', icon: Hash, label: 'Count business days', start: {} },
  { value: 'expiry', icon: FileClock, label: 'Does an LC expiry move?', start: { date: '2026-12-25' } },
  { value: 'window', icon: Hourglass, label: 'When does a deadline end?', start: { date: '2026-09-05' } },
];

// the days between two dates, open or closed, with what happens on the first and the last
function DayStrip({ s, code, from, to, marks }) {
  const all = [];
  for (let d = from; d <= to; d = addDays(d, 1)) all.push(d);
  const days = all.length > 7 ? [...all.slice(0, 3), null, ...all.slice(-3)] : all;
  return (
    <ol className="fcl-days">
      {days.map((d, i) => {
        if (!d) return <li key={`gap${i}`} className="is-gap">{`${all.length - 6} more days`}</li>;
        const x = dayInfo(s, code, d);
        return (
          <li key={d} className={`${x.open ? '' : 'is-closed'}${marks[d] ? ' is-mark' : ''}`} title={x.why}>
            <small>{fWeek(d).slice(0, 3)}</small>
            <b>{fShort(d)}</b>
            <em>{marks[d] ?? (x.open ? 'Open' : x.name)}</em>
          </li>
        );
      })}
    </ol>
  );
}

function CheckerTab({ s }) {
  const [ask, setAsk] = useState('value');
  const [f, setF] = useState(BLANK);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));
  const pick = (q) => {
    setAsk(q.value);
    setF({ ...BLANK, ...q.start });
  };
  const opts = {
    cal: s.calendars.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` })),
    ccy: CURRENCIES.filter((c) => s.calendars.some((x) => x.code === c.code && x.status === 'Active')).map((c) => c.code),
    place: s.places.map((p) => ({ value: p.place, label: p.name })),
  };
  const sel = (k, label, options) => <SelectField key={k} label={label} options={options} value={f[k]} onChange={set(k)} />;
  const inp = (k, label, type) => <TextField key={k} label={label} type={type} min={type === 'number' ? 0 : undefined} value={f[k]} onChange={set(k)} />;
  const FIELDS = {
    value: [sel('ccy', 'Currency', opts.ccy), inp('date', 'Date Sent', 'date'), inp('time', 'Time Sent (Lagos)', 'time')],
    open: [inp('date', 'Date', 'date'), sel('cal', 'Calendar', opts.cal)],
    move: [inp('date', 'Date', 'date'), sel('cal', 'Calendar', opts.cal), sel('convention', 'Move To', CONVENTIONS.map((c) => ({ value: c, label: c === 'None' ? 'Do not move' : `${c} business day` })))],
    add: [inp('date', 'Start Date', 'date'), inp('n', 'Business Days to Add', 'number'), sel('cal', 'Calendar', opts.cal)],
    count: [inp('date', 'From', 'date'), inp('to', 'To', 'date'), sel('cal', 'Calendar', opts.cal)],
    expiry: [inp('date', 'Expiry Date', 'date'), sel('place', 'Documents Presented At', opts.place), sel('rules', 'Rules', RULE_SETS)],
    window: [inp('date', 'Start Date', 'date'), inp('days', 'Calendar Days', 'number'), sel('after', 'If That Day Is Closed', [{ value: 'keep', label: 'Keep the date' }, { value: 'move', label: 'Move to the next business day' }])],
  };

  const days = Math.floor(Number(f.days));
  const n = Math.floor(Number(f.n));
  const ready = validDate(f.date) && (ask !== 'count' || validDate(f.to)) && (ask !== 'value' || f.time) && (ask !== 'add' || f.n !== '') && (ask !== 'window' || (f.days !== '' && days >= 0 && days <= 3700));
  const around = (d) => ({ from: addDays(d, -3), to: addDays(d, 3) });
  const span = (a, b) => (a <= b ? { from: a, to: b } : { from: b, to: a });
  // a: the engine's answer · caption + headline: how it reads · strip: the days that explain it
  const work = () => {
    if (ask === 'value') {
      const a = askValueDate(s, f.ccy, f.date, f.time);
      return { a, caption: a.to ? 'The payment settles on' : 'The payment', strip: a.to && { code: a.cal, ...span(f.date, a.to), marks: a.to === f.date ? { [a.to]: 'Sent and settles' } : { [f.date]: 'Sent', [a.to]: 'Settles' } } };
    }
    if (ask === 'open') {
      const a = askBusinessDay(s, f.cal, f.date);
      return { a, caption: fWeek(f.date), headline: a.ok ? 'Yes, it is a business day' : 'No, it is closed', strip: { code: f.cal, ...around(f.date), marks: { [f.date]: a.ok ? 'Open' : dayInfo(s, f.cal, f.date).name } } };
    }
    if (ask === 'move') {
      const a = askMove(s, f.cal, f.date, f.convention);
      const stays = a.to === f.date;
      return { a, caption: !a.to ? 'The date' : stays ? 'The date stays on' : 'The date moves to', strip: a.to && { code: f.cal, ...(stays ? around(f.date) : span(f.date, a.to)), marks: stays ? { [f.date]: 'Stays' } : { [f.date]: 'From', [a.to]: 'Moves to' } } };
    }
    if (ask === 'add') {
      const a = askAdd(s, f.cal, f.date, n);
      return { a, caption: a.to ? `${n} business ${n === 1 ? 'day' : 'days'} later is` : 'The date', strip: a.to && { code: f.cal, ...span(f.date, a.to), marks: a.to === f.date ? { [a.to]: 'Start' } : { [f.date]: 'Start', [a.to]: 'Answer' } } };
    }
    if (ask === 'count') {
      const a = askCount(s, f.cal, f.date, f.to);
      return { a, caption: 'Between the two dates', strip: a.ok && { code: f.cal, from: f.date, to: f.to, marks: { [f.date]: 'From', [f.to]: 'To' } } };
    }
    if (ask === 'expiry') {
      const code = s.places.find((p) => p.place === f.place).calendar;
      const a = expiryOn(s, code, f.date, f.rules);
      return { a, caption: a.extended ? 'Yes, the expiry moves to' : a.ok ? 'The expiry stays on' : 'The expiry is', headline: a.extended ? a.result : a.ok ? fWeek(f.date) : a.result, strip: { code, ...(a.extended ? span(f.date, a.date) : around(f.date)), marks: a.extended ? { [f.date]: 'Expiry', [a.date]: 'New expiry' } : { [f.date]: 'Expiry' } } };
    }
    const a = askWindow(s, f.date, days, f.after === 'move');
    return { a, caption: 'The deadline ends on', strip: { code: 'NG', ...around(a.to), marks: { [a.to]: 'Deadline' } } };
  };
  const { a, caption, headline, strip } = ready ? work() : { a: { ok: false, reason: 'Fill in the fields to see the answer.' }, caption: 'Answer', headline: '—', strip: null };
  const Icon = a.ok ? CheckCircle2 : a.code || !ready ? AlertTriangle : XCircle;
  return (
    <>
      <div className="fcl-qs" role="radiogroup" aria-label="What do you want to know?">
        {QUESTIONS.map((q) => (
          <button key={q.value} type="button" role="radio" aria-checked={ask === q.value} className={ask === q.value ? 'is-on' : undefined} onClick={() => pick(q)}>
            <q.icon size={18} strokeWidth={1.8} />
            {q.label}
          </button>
        ))}
      </div>
      <div className="fcl-qa">
        <Panel title={QUESTIONS.find((q) => q.value === ask).label}>
          <div className="fcl-qa__fields" data-no-autofill>
            {FIELDS[ask]}
          </div>
        </Panel>
        <Panel className={`fcl-ans${a.ok ? '' : ready && !a.code ? ' is-no' : ' is-off'}`}>
          <div className="fcl-ans__body" aria-live="polite">
            <div className="fcl-ans__head">
              <Icon size={24} strokeWidth={1.9} />
              <span>
                <small>{caption}</small>
                <b>{headline ?? a.result}</b>
              </span>
            </div>
            {strip && <DayStrip s={s} {...strip} />}
            <p>
              <b>Why</b>
              <span>
                {a.reason}
                {a.code && <span className="fcl-mono"> {a.code}</span>}
              </span>
            </p>
            <footer>
              <span>Calendar version <b className="fcl-mono">{s.snapshot.version}</b></span>
              <span>Business date <b>{fWeek(s.businessDate)}</b></span>
            </footer>
          </div>
        </Panel>
      </div>
    </>
  );
}

/* ---------- tab (and calendar area): change history ---------- */
export function ChangeTable({ rows, filters = true }) {
  const go = useGo();
  const s = useCal();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(ALL);
  const [open, setOpen] = useState(null);
  const list = useMemo(() => rows.filter((c) => (status === ALL || c.status === status) && has(q, c.id, c.what, c.calendars.join(' '), c.requestedBy, c.approver, c.reason)), [rows, q, status]);
  const c0 = rows.find((c) => c.id === open);
  const isReq = c0 && s.requests.some((r) => r.reference === c0.id);
  const columns = [
    sn,
    { key: 'at', header: 'When', sortable: true, render: (c) => fStamp(c.at) },
    { key: 'what', header: 'Change', wrap: true, render: (c) => <Two main={c.what} sub={[c.id, c.impactRef].filter(Boolean).join(' · ')} /> },
    { key: 'calendar', header: 'Calendar', render: (c) => (c.calendars.length ? <span className="fcl-mono">{c.calendars.join(', ')}</span> : <span className="muted">—</span>) },
    { key: 'before', header: 'Before', wrap: true },
    { key: 'after', header: 'After', wrap: true },
    { key: 'reason', header: 'Reason', wrap: true },
    { key: 'requestedBy', header: 'Asked by' },
    { key: 'approver', header: 'Approved by', render: (c) => c.approver || <span className="muted">—</span> },
    { key: 'status', header: 'Status', render: (c) => <CalStatus status={c.status} /> },
    rowMenu((c) => c.id, (c) => [{ label: 'View', icon: Eye, onClick: () => setOpen(c.id) }]),
  ];
  return (
    <>
      {filters && <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search change, calendar, person or reason" filters={[{ key: 'status', label: 'Status', value: status, options: ['Waiting for approval', 'Approved', 'Rejected'], onChange: setStatus }]} />}
      <DataTable pageSize={10} rows={list} columns={columns} onRowClick={(c) => setOpen(c.id)} empty={none('No changes match these filters.')} />
      {c0 && (
        <ViewPanel
          title={c0.what}
          subtitle={c0.id}
          onClose={() => setOpen(null)}
          tags={<CalStatus status={c0.status} />}
          groups={[
            { title: 'The change', rows: [['Calendar', <KvChips code items={c0.calendars} />], ['Before', c0.before], ['After', c0.after]] },
            { title: 'Why', rows: [['Reason', c0.reason], ['Impact report', c0.impactRef && <KvCode>{c0.impactRef}</KvCode>]] },
            { title: 'Who and when', rows: [['Asked by', c0.requestedBy], [c0.status === 'Rejected' ? 'Rejected by' : 'Approved by', c0.approver], ['When', fStamp(c0.at)], c0.note && ['Note', c0.note]] },
          ]}
          footer={isReq && <Button block={false} variant="outline" onClick={() => go(calPath.approval(c0.id))}>Open in My Work</Button>}
        />
      )}
    </>
  );
}

/* ---------- the page: one per sub-menu entry ---------- */
export default function FoCalendarsPage({ section }) {
  const s = useCal();
  const go = useGo();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { tab } = section;
  const area = AREAS.some((a) => a.value === params.get('area')) ? params.get('area') : 'date';
  const [holiday, setHoliday] = useState(null);
  const h = s.holidays.find((x) => x.id === holiday);
  const add = (label, to) => (
    <Button block={false} onClick={() => go(to)}>
      <Plus size={16} />
      {label}
    </Button>
  );
  const actions = {
    calendars: (
      <div className="fcl-foot">
        <span className="fcl-version">
          <small>Calendar version</small>
          <b className="fcl-mono">{s.snapshot.version}</b>
          <small>{fStamp(s.snapshot.publishedAt)}</small>
        </span>
        {add('Add calendar', calPath.add)}
      </div>
    ),
    holidays: (
      <div className="fcl-foot">
        <Button block={false} variant="outline" onClick={() => go(calPath.feed)}>
          <Download size={15} />
          Import from feed
        </Button>
        {add('Declare holiday', calPath.declare())}
      </div>
    ),
    cutoffs: add('Add cut-off', calPath.cutAdd()),
    places: add('Add place', calPath.placeAdd),
  };
  return (
    <div className="fcl-page" key={tab}>
      <PageHeader title={section.title ?? section.label} actions={actions[tab]} />
      {tab === 'periods' && <PeriodsTab s={s} area={area} onArea={(a) => navigate(calPath.home('periods', a))} />}
      {tab === 'calendars' && (
        <>
          <Strip s={s} />
          <Attention s={s} onHoliday={setHoliday} />
        </>
      )}
      {tab === 'checker' && <CheckerTab s={s} />}
      {!['periods', 'checker'].includes(tab) && (
        <Panel>
          {tab === 'calendars' && <CalendarsTab s={s} />}
          {tab === 'holidays' && <HolidaysTab s={s} onOpen={setHoliday} />}
          {tab === 'cutoffs' && <CutoffsTab s={s} />}
          {tab === 'places' && <PlacesTab s={s} />}
          {tab === 'history' && <ChangeTable rows={s.changes} />}
        </Panel>
      )}
      {h && <HolidayPanel s={s} h={h} onClose={() => setHoliday(null)} />}
    </div>
  );
}
