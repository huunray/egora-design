import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CalendarCheck2, CalendarRange, Download, Eye, History, Info, ListChecks, Lock, MoreVertical, Pencil, Plus, Repeat, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import Tabs from '../components/Tabs.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import RecordHero from '../components/RecordHero.jsx';
import SearchField from '../components/SearchField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import StatusPill from '../components/StatusPill.jsx';
import KvTable, { KvChips, KvCode } from '../components/KvTable.jsx';
import { CalFlag, CalStatus, ClassTag, ViewPanel, Waiting, changesFor, rowMenu, sn, useGo } from '../components/CalendarBits.jsx';
import { KINDS, MONTHS, OBSERVANCE, RULE_TYPES, calPath, fDay, fTime, fWeek } from '../data/calendars/config.js';
import { dayInfo, dependsOn, describeRule, dow, hasRules, isThin, loadedTo, monthsAhead, ownsLoading, partOf, yearOf } from '../data/calendars/engine.js';
import { fixFor, useCal, waiting, waitingLike } from '../data/calendars/store.js';
import { ChangeTable, HolidayPanel, holidayActions } from './FoCalendarsPage.jsx';
import './CountryPages.css';

/* Calendars › one calendar: the calendars on the left, the calendar on the right with its five areas. */

const pad = (n) => String(n).padStart(2, '0');

/* ---------- year view ---------- */
function YearView({ s, c, year, years, onYear, day, onDay }) {
  const go = useGo();
  const codes = dependsOn(s, c.code);
  const info = day && dayInfo(s, c.code, day);
  const days = useMemo(() => {
    const out = {};
    for (let m = 1; m <= 12; m += 1) {
      const n = new Date(Date.UTC(year, m, 0)).getUTCDate();
      out[m] = Array.from({ length: n }, (_, i) => {
        const d = `${year}-${pad(m)}-${pad(i + 1)}`;
        const x = dayInfo(s, c.code, d);
        const tone = x.holiday ? (x.cls === 'Force majeure' ? 'fm' : 'hol') : x.provisional.length ? 'prov' : x.half.length ? 'half' : x.open ? '' : 'wkd';
        return { d, tone, label: `${fWeek(d)}: ${x.open ? 'open' : 'closed'}, ${x.why}` };
      });
    }
    return out;
  }, [s, c.code, year]);
  const parts = codes.filter((x) => s.calendars.find((k) => k.code === x)?.kind !== 'Joint');
  return (
    <div className="fcl-area">
      <div className="fcl-yearbar">
        <SegmentedControl label="Year" options={years.map((y) => ({ value: y, label: String(y) }))} value={year} onChange={onYear} />
        <ul className="fcl-legend">
          {[['hol', 'Holiday'], ['prov', 'Provisional'], ['half', 'Half-day'], ['fm', 'Force majeure'], ['wkd', 'Weekend']].map(([k, l]) => (
            <li key={k}>
              <i className={`is-${k}`} />
              {l}
            </li>
          ))}
        </ul>
      </div>
      {c.weekend === 'None' && parts.length === 1 && <p className="fcl-note">Open every day: a 24×7 channel has no holidays of its own.</p>}
      {day && (
        <div className={`fcl-day${info.open ? '' : ' is-closed'}`}>
          <b>{fWeek(day)}</b>
          <StatusPill tone={info.open ? 'green' : 'red'} label={info.open ? 'Open' : 'Closed'} />
          <span>{info.why}</span>
          {info.open && c.status === 'Active' && (
            <Button block={false} variant="outline" className="btn--sm" onClick={() => go(calPath.declare(c.code, day))}>
              Declare a holiday on this day
            </Button>
          )}
        </div>
      )}
      <div className="fcl-year">
        {MONTHS.map((name, i) => (
          <div key={name} className="fcl-month">
            <b>{name}</b>
            <div className="fcl-month__grid">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, k) => (
                <small key={k}>{w}</small>
              ))}
              {Array.from({ length: dow(`${year}-${pad(i + 1)}-01`) }, (_, k) => (
                <span key={`b${k}`} />
              ))}
              {days[i + 1].map((x) => (
                <button key={x.d} type="button" title={x.label} aria-label={x.label} aria-pressed={x.d === day} className={`${x.tone ? `is-${x.tone}` : ''}${x.d === s.businessDate ? ' is-today' : ''}${x.d === day ? ' is-picked' : ''}`} onClick={() => onDay(x.d === day ? null : x.d)}>
                  {Number(x.d.slice(8))}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- rules ---------- */
export const ruleFacts = (r) => [
  ['Calendar', r.calendar],
  ['How the date is found', RULE_TYPES.find((t) => t.value === r.gen.type)?.label],
  ['Date', describeRule(r)],
  ['If it falls on a weekend', OBSERVANCE.find((o) => o.value === r.observance)?.label],
  ['Applies', `${r.from} – ${r.to ?? 'now'}`],
  ['Half-day', r.halfDay ? 'Yes' : 'No'],
  ['Version', `v${r.version}`],
];
function Rules({ s, c }) {
  const go = useGo();
  const [open, setOpen] = useState(null);
  const codes = dependsOn(s, c.code);
  const rows = useMemo(() => s.rules.filter((r) => codes.includes(r.calendar)).sort((a, b) => Number(b.calendar === c.code) - Number(a.calendar === c.code)), [s.rules, c.code]);
  const r0 = s.rules.find((r) => r.id === open);
  const can = (r) => r.calendar === c.code && c.status === 'Active' && !waiting(s, `rule:${r.id}`);
  const columns = [
    sn,
    { key: 'name', header: 'Holiday', render: (r) => <span className="fcl-tags"><b className="fcl-strong">{r.name}</b>{r.halfDay && <StatusPill tone="blue" label="Half-day" />}{waiting(s, `rule:${r.id}`) && <Waiting />}</span> },
    { key: 'calendar', header: 'Calendar', render: (r) => <span className="fcl-mono">{r.calendar}{r.calendar !== c.code && <small className="muted"> inherited</small>}</span> },
    { key: 'date', header: 'Date', render: (r) => describeRule(r) },
    { key: 'observance', header: 'Weekend', render: (r) => OBSERVANCE.find((o) => o.value === r.observance)?.label },
    { key: 'from', header: 'Applies', render: (r) => `${r.from} – ${r.to ?? 'now'}` },
    { key: 'version', header: 'Version', align: 'center', render: (r) => `v${r.version}` },
    rowMenu((r) => r.name, (r) => [
      { label: 'View', icon: Eye, onClick: () => setOpen(r.id) },
      can(r) && { label: 'Edit rule', icon: Pencil, onClick: () => go(calPath.rule(c.code, r.id)) },
      can(r) && { label: 'End rule', icon: Lock, danger: true, onClick: () => go(calPath.rule(c.code, r.id, true)) },
    ]),
  ];
  return (
    <>
      {c.kind !== 'Joint' && c.status === 'Active' && (
        <div className="fcl-top">
          <p>{waitingLike(s, `rulenew:${c.code}:`).length > 0 && <Waiting label="A new rule is waiting for approval" />}</p>
          <Button block={false} variant="outline" onClick={() => go(calPath.ruleAdd(c.code))}>
            <Plus size={15} />
            Add rule
          </Button>
        </div>
      )}
      <DataTable pageSize={15} pageSizes={[15, 30]} rows={rows} columns={columns} onRowClick={(r) => setOpen(r.id)} empty={<EmptyState icon={Repeat} title="No holiday rules" />} />
      {r0 && (
        <ViewPanel
          title={r0.name}
          subtitle={r0.calendar}
          onClose={() => setOpen(null)}
          facts={ruleFacts(r0)}
          changes={changesFor(s, `rule:${r0.id}`)}
          footer={
            can(r0) && (
              <div className="fcl-foot">
                <Button block={false} variant="outline" onClick={() => go(calPath.rule(c.code, r0.id, true))}>
                  End rule
                </Button>
                <Button block={false} onClick={() => go(calPath.rule(c.code, r0.id))}>
                  Edit rule
                </Button>
              </div>
            )
          }
        />
      )}
    </>
  );
}

/* ---------- the page ---------- */
const AREAS = [
  { value: 'details', label: 'Calendar Details', icon: Info },
  { value: 'year', label: 'Year View', icon: CalendarRange },
  { value: 'holidays', label: 'Holidays', icon: CalendarCheck2 },
  { value: 'rules', label: 'Holiday Rules', icon: ListChecks },
  { value: 'history', label: 'Change History', icon: History },
];
export default function FoCalendarPage() {
  const s = useCal();
  const { code: raw } = useParams();
  const code = decodeURIComponent(raw ?? '');
  const c = s.calendars.find((x) => x.code === code);
  const go = useGo();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [holiday, setHoliday] = useState(null);
  const area = AREAS.some((a) => a.value === params.get('area')) ? params.get('area') : 'details';
  const set = (patch) => {
    const p = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v == null ? p.delete(k) : p.set(k, v)));
    setParams(p, { replace: true });
  };
  const codes = c ? dependsOn(s, c.code) : [];
  const years = useMemo(() => [...new Set([2026, 2027, ...s.holidays.filter((h) => codes.includes(h.calendar)).map((h) => yearOf(h.date)), Number(params.get('year')) || 2026])].filter((y) => y >= 2026 || y === Number(params.get('year'))).sort(), [s.holidays, code, params]);
  if (!c) {
    return (
      <div className="fcl-page">
        <PageHeader backTo={calPath.home()} title="Calendar" />
        <Panel>
          <EmptyState icon={SearchX} title="Calendar not found" />
        </Panel>
      </div>
    );
  }
  const year = years.includes(Number(params.get('year'))) ? Number(params.get('year')) : 2026;
  const list = s.calendars.filter((x) => !q.trim() || `${x.code} ${x.name} ${KINDS[x.kind]}`.toLowerCase().includes(q.trim().toLowerCase()));
  const w = waiting(s, `cal:${c.code}`);
  const active = c.status === 'Active';
  const to = loadedTo(s, c);
  const thin = isThin(s, c) && ownsLoading(s, c);
  const fix = thin && !w ? fixFor(s, c) : null;
  const nextYear = c.loadedTo ? yearOf(c.loadedTo) + 1 : null;
  const loadable = active && c.kind !== 'Joint' && hasRules(s, c.code);
  const rows = s.holidays.filter((h) => codes.includes(h.calendar) && yearOf(h.date) === year).sort((a, b) => a.date.localeCompare(b.date));
  const h0 = s.holidays.find((h) => h.id === holiday);
  const locked = Boolean(w);
  const declareOn = c.kind === 'Joint' ? c.constituents[0] : c.code;

  return (
    <div className="fcl-page country-page">
      <PageHeader
        backTo={calPath.home()}
        title="Calendar"
        actions={
          active && (
            <div className="fcl-foot">
              {loadable && (
                <Button block={false} variant="neutral" className="btn--sm" disabled={locked} onClick={() => go(calPath.load(c.code))}>
                  <Download size={14} />
                  Load {nextYear}
                </Button>
              )}
              <Button block={false} className="btn--sm" onClick={() => go(calPath.declare(declareOn))}>
                <Plus size={14} />
                Declare holiday
              </Button>
              <Menu
                label="More actions"
                triggerClassName="row-action"
                trigger={<MoreVertical size={16} />}
                items={[
                  { label: 'Edit calendar', icon: Pencil, disabled: locked, disabledReason: 'Waiting for approval', onClick: () => go(calPath.edit(c.code)) },
                  ...(c.kind !== 'Joint' ? [{ label: 'Load holidays for a year', icon: Download, disabled: locked, disabledReason: 'Waiting for approval', onClick: () => go(calPath.load(c.code)) }] : []),
                  { label: 'Retire calendar', icon: Lock, danger: true, disabled: locked, disabledReason: 'Waiting for approval', onClick: () => go(calPath.retire(c.code)) },
                ]}
              />
            </div>
          )
        }
      />
      <div className="country-split">
        <aside className="country-mini" aria-label="Calendars">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search calendars…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => (
              <li key={x.code}>
                <button type="button" className={`picker__item${x.code === c.code ? ' is-current' : ''}`} aria-current={x.code === c.code ? 'true' : undefined} onClick={() => navigate(calPath.view(x.code, area === 'details' ? null : area))}>
                  <span className="picker__title country-mini__name">
                    <CalFlag cal={x} all={s.calendars} size={18} />
                    <span className="country-mini__name-text">{x.code}</span>
                  </span>
                  <span className="picker__subtitle">{x.name}</span>
                </button>
              </li>
            ))}
            {!list.length && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>
        <div className="country-main" key={c.code}>
          <RecordHero
            visual={<CalFlag cal={c} all={s.calendars} size={34} />}
            tag={c.code}
            title={c.name}
            subtitle={`${KINDS[c.kind]} · v${c.version} · ${c.shared ? 'Shared by every bank' : 'This bank only'}`}
            badge={
              <span className="fcl-tags">
                <CalStatus status={c.status} />
                {w && <Waiting label="Waiting for approval" />}
              </span>
            }
          />
          {thin && (
            <div className="fcl-banner">
              <AlertTriangle size={16} />
              <span>{`Holidays are loaded only to ${fDay(to)}, below 18 months.`}</span>
              <Button block={false} variant="outline" className="btn--sm" onClick={() => go(fix ? fix.to : calPath.approval(w.reference))}>
                {fix ? fix.label : 'Open in My Work'}
              </Button>
            </div>
          )}
          <Panel>
            <Tabs label="Calendar areas" tabs={AREAS} value={area} onChange={(a) => set({ area: a === 'details' ? null : a })} />
            <div className="fcl-tab" key={area}>
              {area === 'details' && (
                <div className="fcl-area fcl-grid">
                  <KvTable
                    wide
                    groups={[
                      {
                        title: 'Calendar',
                        rows: [
                          ['Calendar ID', <KvCode>{c.id}</KvCode>],
                          ['Type', KINDS[c.kind]],
                          ['Weekend', c.kind === 'Joint' ? 'From its parts' : c.weekend === 'None' ? 'None (24×7)' : c.weekend],
                          ['Time zone', c.timezone],
                          c.hours && ['Banking hours', `${fTime(c.hours[0])} – ${fTime(c.hours[1])}`],
                        ],
                      },
                      {
                        title: 'Holidays',
                        rows: [
                          ['Holidays loaded to', to ? <>{fDay(to)} <span className="kvt__muted">· {monthsAhead(to)} {monthsAhead(to) === 1 ? 'month' : 'months'} ahead</span></> : '—'],
                          c.kind === 'Joint' ? ['Made of', <KvChips code items={c.constituents} />] : ['Includes', <KvChips code items={c.includes ?? []} />],
                        ],
                      },
                      {
                        title: 'Where it is used',
                        rows: [
                          ['Used by', <KvChips items={c.usedBy} />],
                          ['Part of', <KvChips code items={partOf(s, c.code).map((x) => x.code)} />],
                        ],
                      },
                    ]}
                  />
                </div>
              )}
              {area === 'year' && <YearView s={s} c={c} year={year} years={years} onYear={(y) => set({ year: y, day: null })} day={params.get('day')} onDay={(d) => set({ day: d })} />}
              {area === 'holidays' && (
                <>
                  <div className="fcl-top">
                    <SegmentedControl label="Year" options={years.map((y) => ({ value: y, label: String(y) }))} value={year} onChange={(y) => set({ year: y })} />
                  </div>
                  <DataTable
                    pageSize={15}
                    pageSizes={[15, 30]}
                    rows={rows}
                    onRowClick={(h) => setHoliday(h.id)}
                    empty={<EmptyState icon={SearchX} title={`No holidays in ${year}`} />}
                    columns={[
                      sn,
                      { key: 'date', header: 'Date', render: (h) => fWeek(h.date) },
                      { key: 'name', header: 'Holiday', render: (h) => <span className="fcl-tags"><b className="fcl-strong">{h.name}</b>{h.halfDay && <StatusPill tone="blue" label="Half-day" />}</span> },
                      { key: 'calendar', header: 'Calendar', render: (h) => <span className="fcl-mono">{h.calendar}</span> },
                      { key: 'cls', header: 'Class', render: (h) => <ClassTag cls={h.cls} /> },
                      { key: 'status', header: 'Status', render: (h) => <span className="fcl-tags"><CalStatus status={h.status} />{waiting(s, `hol:${h.id}`) && <Waiting />}</span> },
                      rowMenu((h) => h.name, (h) => [{ label: 'View', icon: Eye, onClick: () => setHoliday(h.id) }, ...holidayActions(s, h, go)]),
                    ]}
                  />
                </>
              )}
              {area === 'rules' && <Rules s={s} c={c} />}
              {area === 'history' && <ChangeTable filters={false} rows={s.changes.filter((x) => x.calendars.some((k) => codes.includes(k)))} />}
            </div>
          </Panel>
        </div>
      </div>
      {h0 && <HolidayPanel s={s} h={h0} onClose={() => setHoliday(null)} />}
    </div>
  );
}
