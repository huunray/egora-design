import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Bot, CheckCheck, Compass, Download, Eye, EyeOff, FileWarning, Fingerprint, Gavel, HelpCircle, KeyRound, Link2, ListChecks, Lock, LockOpen, Network, ScanSearch, SearchX, Server, ShieldAlert, ShieldCheck, SlidersHorizontal, TriangleAlert, User, Users } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Checkbox from '../components/Checkbox.jsx';
import DataTable from '../components/DataTable.jsx';
import Drawer from '../components/Drawer.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SearchField from '../components/SearchField.jsx';
import SearchSelectField from '../components/SearchSelectField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import SelectField from '../components/SelectField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useToast } from '../components/Toast.jsx';
import { ActivityFor, Actor, ActorIcon, AuditDesk, Cards, Chips, ClassTag, FlagTag, FourEyes, HoldTag, Outcome, Ref, Sod, Two, Wait, hasTrail, pageTitle, rowMenu, sn, useDesk } from '../components/AuditBits.jsx';
import { CLASSES, CLASS_OPTIONS, FLAG_STATUS_TONE, MENU_GROUP, auditPath, byMenu, fDay, fStamp, fTime, fWeekday, plural } from '../data/audit/config.js';
import { actors, asOf, connection, exportEvents, exportRows, flagOf, flagState, isAnomaly, isOpenUnknown, moduleOf, newestFirst, oldestFirst, outcomeOf, recordOf, records, register, shownValue, useAudit, eodBlockedByAudit } from '../data/audit/store.js';

/* Audit: Overview, Audit Explorer, Entity Trail, Actor Activity, Control Register (AUDIT.md §5–§11). */

const blank = (title, action) => <EmptyState icon={SearchX} title={title} action={action} />;
const has = (q, ...vals) => !q.trim() || vals.some((v) => String(v ?? '').toLowerCase().includes(q.trim().toLowerCase()));
const hits = (q, e) => has(q, e.record.ref, e.record.name, e.text, moduleOf(e), e.authority, e.reason, e.id, e.technical.action, e.who.name);

// Search, Type, Instruments and Date: the same filters on Overview and in the Explorer
function useFilters(s, start = {}) {
  const [f, setF] = useState({ q: '', type: ALL, module: ALL, date: ALL, who: ALL, result: ALL, flagged: false, ...start });
  const put = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const clear = () => setF({ q: '', type: ALL, module: ALL, date: ALL, who: ALL, result: ALL, flagged: false });
  const modules = [...new Set(s.events.map(moduleOf))].sort(byMenu).map((m) => ({ value: m, label: `${MENU_GROUP[m] === m ? m : `${MENU_GROUP[m]} › ${m}`} · ${s.events.filter((e) => moduleOf(e) === m).length}` }));
  const days = [...new Set(s.events.map((e) => e.at.slice(0, 10)))].sort().reverse().map((d) => ({ value: d, label: fDay(d) }));
  const rows = useMemo(() => s.events.filter((e) => hits(f.q, e) && (f.type === ALL || e.kind === f.type) && (f.module === ALL || moduleOf(e) === f.module) && (f.date === ALL || e.at.startsWith(f.date)) && (f.who === ALL || e.who.name === f.who) && (f.result === ALL || outcomeOf(e) === f.result) && (!f.flagged || flagOf(s, e))), [s, f]);
  const chips = [
    f.q.trim() && [`“${f.q.trim()}”`, () => put('q')('')],
    f.type !== ALL && [CLASSES[f.type], () => put('type')(ALL)],
    f.module !== ALL && [f.module, () => put('module')(ALL)],
    f.date !== ALL && [fDay(f.date), () => put('date')(ALL)],
    f.who !== ALL && [f.who, () => put('who')(ALL)],
    f.result !== ALL && [f.result, () => put('result')(ALL)],
    f.flagged && ['Only flagged', () => put('flagged')(false)],
  ].filter(Boolean);
  const filters = [
    { key: 'type', label: 'Type', value: f.type, options: CLASS_OPTIONS, onChange: put('type') },
    { key: 'module', label: 'Instruments', value: f.module, options: modules, onChange: put('module') },
    { key: 'date', label: 'Date', value: f.date, options: days, onChange: put('date') },
  ];
  return { f, put, clear, rows, chips, filters, on: chips.length > 0 };
}

/* ---------- overview ---------- */
function TrustLine({ s }) {
  const navigate = useNavigate();
  const { blocked } = eodBlockedByAudit();
  const n = s.check.badIds.length;
  return (
    <section className={`adt-trust${s.check.ok ? '' : ' is-bad'}`} role="status">
      {s.check.ok ? <ShieldCheck size={19} /> : <ShieldAlert size={19} />}
      <p>
        {s.check.ok ? (
          <>
            <b>The audit trail can be trusted.</b> Nothing was changed after it was recorded. Checked {fStamp(s.check.at)}.
          </>
        ) : (
          <>
            <b>{`${plural(n, 'recorded event')} ${n === 1 ? 'was' : 'were'} changed after recording.`}</b> {blocked ? 'End of Day cannot start until Internal Audit clears it.' : 'Cleared for End of Day while it is investigated.'}
          </>
        )}
      </p>
      <button type="button" className="adt-link" onClick={() => navigate(auditPath.integrity)}>
        Open Integrity
        <ArrowRight size={14} />
      </button>
    </section>
  );
}
export function flagMenu(s, e, desk, navigate) {
  const st = flagState(s, e.id);
  return [
    { label: 'View', icon: Eye, onClick: () => desk.open(e.id) },
    st.status === 'Not reviewed' && { label: 'Mark Reviewed', icon: CheckCheck, onClick: () => desk.review(e.id) },
    ['Not reviewed', 'Reviewed'].includes(st.status) && { label: 'Raise Finding', icon: TriangleAlert, onClick: () => desk.raise(e.id) },
    st.findingId && { label: 'Open Finding', icon: FileWarning, onClick: () => navigate(auditPath.finding(st.findingId)) },
  ];
}
function Overview() {
  const s = useAudit();
  const desk = useDesk();
  const navigate = useNavigate();
  const x = useFilters(s);
  const [show, setShow] = useState('open');
  const flags = newestFirst(x.rows.filter((e) => flagOf(s, e) && flagOf(s, e) !== 'Changed after recording'));
  const open = flags.filter((e) => flagState(s, e.id).status === 'Not reviewed');
  const rows = show === 'open' ? open : flags;
  const findings = s.findings.filter((f) => f.status !== 'Closed' && (!x.on || x.rows.some((e) => e.id === f.eventId)));
  const matching = newestFirst(x.rows);
  const toFlags = () => {
    setShow('open');
    document.getElementById('needs-attention')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const seeAll = () => {
    const p = new URLSearchParams();
    if (x.f.q.trim()) p.set('q', x.f.q.trim());
    for (const k of ['type', 'module', 'date']) if (x.f[k] !== ALL) p.set(k, x.f[k]);
    navigate(`${auditPath.explorer}?${p}`);
  };
  return (
    <>
      <PageHeader
        title={pageTitle('overview')}
        actions={
          <Button block={false} variant="outline" onClick={() => exportEvents('audit-flags', 'the flags', rows)}>
            <Download size={15} />
            Export
          </Button>
        }
      />
      <Panel className="adt-filters">
        <TableToolbar search={x.f.q} onSearch={x.put('q')} searchPlaceholder="Search reference, name, what happened or event id" filters={x.filters} />
        <Chips items={x.chips} onClear={x.clear} />
      </Panel>
      <TrustLine s={s} />
      <Cards
        items={[
          { icon: TriangleAlert, tone: 3, label: 'Flags to review', value: open.length, onClick: toFlags },
          { icon: FileWarning, tone: 4, label: 'Open findings', value: findings.length, onClick: () => navigate(auditPath.findings) },
          { icon: KeyRound, tone: 0, label: 'Overrides and waivers', value: x.rows.filter((e) => ['Waivers', 'Overrides and kill switches'].includes(e.control?.group)).length, onClick: () => navigate(`${auditPath.controls}?show=overrides`) },
          { icon: HelpCircle, tone: 1, label: 'Unconfirmed results still open', value: x.rows.filter(isOpenUnknown).length, onClick: () => navigate(`${auditPath.explorer}?type=integration&result=Unknown`) },
        ]}
      />
      <Panel
        id="needs-attention"
        title="Needs Attention"
        actions={<SegmentedControl size="sm" label="Show" value={show} onChange={setShow} options={[{ value: 'open', label: `Not reviewed · ${open.length}` }, { value: 'all', label: `All · ${flags.length}` }]} />}
      >
        <DataTable
          pageSize={10}
          rows={rows}
          onRowClick={(e) => desk.open(e.id)}
          empty={blank(x.on ? 'No flags match your filters' : 'Nothing left to review')}
          columns={[
            sn,
            { key: 'ref', header: 'Reference', render: (e) => <Ref rec={e.record} /> },
            { key: 'flag', header: 'Flag', render: (e) => <FlagTag flag={flagOf(s, e)} /> },
            {
              key: 'text',
              header: 'What happened',
              wrap: true,
              render: (e) => (
                <span className="adt-two adt-what">
                  <b>{e.text}</b>
                  {e.reason && <small>{e.reason}</small>}
                  {e.context && <small>{e.context}</small>}
                  <Wait s={s} e={e} />
                </span>
              ),
            },
            { key: 'at', header: 'When', render: (e) => <Two main={fDay(e.at)} sub={fTime(e.at)} /> },
            { key: 'status', header: 'Status', render: (e) => <StatusPill tone={FLAG_STATUS_TONE[flagState(s, e.id).status]} label={flagState(s, e.id).status} /> },
            rowMenu((e) => e.id, (e) => flagMenu(s, e, desk, navigate)),
          ]}
        />
      </Panel>
      {x.on && (
        <Panel
          title="Matching Events"
          count={matching.length}
          actions={
            <button type="button" className="adt-link" onClick={seeAll}>
              See All in Audit Explorer
            </button>
          }
        >
          <DataTable pageSize={10} rows={matching.slice(0, 10)} onRowClick={(e) => desk.open(e.id)} empty={blank('No events match your filters')} columns={EVENT_COLS(s).slice(0, 6)} />
        </Panel>
      )}
    </>
  );
}
export const AuditOverviewPage = () => (
  <AuditDesk page="Overview">
    <Overview />
  </AuditDesk>
);

/* ---------- explorer ---------- */
const EVENT_COLS = (s) => [
  { key: 'at', header: 'When', render: (e) => <Two main={`${fDay(e.at)}, ${fTime(e.at)}`} sub={e.id} /> },
  {
    key: 'action',
    header: 'Action',
    wrap: true,
    render: (e) => (
      <span className="adt-two adt-what">
        <b>{e.text}</b>
        <small className="adt-mono">{e.technical.action}</small>
        {flagOf(s, e) && (
          <span>
            <FlagTag flag={flagOf(s, e)} />
          </span>
        )}
        <Wait s={s} e={e} />
      </span>
    ),
  },
  { key: 'entity', header: 'Entity', render: (e) => <Ref rec={e.record} /> },
  { key: 'actor', header: 'Actor', render: (e) => <Actor who={e.who} /> },
  { key: 'auth', header: 'Authority', wrap: true, render: (e) => e.authority },
  { key: 'out', header: 'Outcome', render: (e) => <Outcome e={e} /> },
  { key: 'kind', header: 'Class', render: (e) => <ClassTag kind={e.kind} /> },
];
export function eventMenu(s, e, desk, navigate) {
  return [
    { label: 'View', icon: Eye, onClick: () => desk.open(e.id) },
    hasTrail(e) && { label: 'Open Entity Trail', icon: ScanSearch, onClick: () => navigate(auditPath.entity(e.record.ref)) },
    e.who.kind !== 'outside' && { label: 'Actor Activity', icon: User, onClick: () => navigate(auditPath.actor(e.who.name)) },
    { label: 'Raise Finding', icon: TriangleAlert, onClick: () => desk.raise(e.id) },
  ];
}
function Explorer() {
  const s = useAudit();
  const desk = useDesk();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const start = Object.fromEntries(['q', 'type', 'module', 'date', 'result'].filter((k) => params.get(k)).map((k) => [k, params.get(k)]));
  const x = useFilters(s, start);
  const [adv, setAdv] = useState(false);
  const rows = useMemo(() => newestFirst(x.rows), [x.rows]);
  const advOn = (x.f.who !== ALL) + (x.f.result !== ALL);
  const deal = records(s).find((r) => r.type === 'Deal');
  const people = actors(s).map((a) => ({ value: a.name, label: a.name, meta: a.role }));
  return (
    <>
      <PageHeader
        title={pageTitle('explorer')}
        actions={
          <>
            {!s.shown && (
              <Button block={false} variant="outline" onClick={desk.hidden}>
                <EyeOff size={15} />
                Show Hidden Values
              </Button>
            )}
            <Button block={false} variant="outline" onClick={() => exportEvents('audit-trail', 'the audit trail', rows)}>
              <Download size={15} />
              Export
            </Button>
          </>
        }
      />
      <Cards
        items={[
          { icon: Compass, tone: 0, label: 'Events (your scope)', value: s.events.length, sub: `of ${s.events.length}` },
          { icon: Link2, tone: 2, label: 'Chain', value: s.check.ok ? 'Intact' : 'Broken', bad: !s.check.ok, onClick: () => navigate(auditPath.integrity) },
          { icon: AlertTriangle, tone: 3, label: 'Anomalies', value: s.events.filter((e) => isAnomaly(s, e)).length },
          { icon: HelpCircle, tone: 1, label: 'Unknown outcomes', value: s.events.filter(isOpenUnknown).length, onClick: () => navigate(auditPath.ledger) },
        ]}
      />
      <div className="adt-pivots">
        <button type="button" onClick={() => navigate(auditPath.entity(deal.ref))}>{`${deal.ref} trail`}</button>
        <button type="button" onClick={() => navigate(`${auditPath.trace}?id=${deal.events[0].technical.correlation}`)}>{`Trace ${deal.ref}`}</button>
        <button type="button" onClick={() => navigate(auditPath.actor('Chinedu Eze'))}>Chinedu Eze activity</button>
        <button type="button" onClick={() => navigate(auditPath.controls)}>Control register</button>
      </div>
      <Panel>
        <TableToolbar
          search={x.f.q}
          onSearch={x.put('q')}
          searchPlaceholder="Search reference, name, what happened or event id"
          filters={x.filters}
          extra={<Checkbox label="Only flagged" checked={x.f.flagged} onChange={(e) => x.put('flagged')(e.target.checked)} />}
          extraActive={Boolean(x.f.flagged)}
          onClearExtra={() => x.put('flagged')(false)}
          aside={
            <button type="button" className={`adt-adv${advOn ? ' is-on' : ''}`} onClick={() => setAdv(true)}>
              <SlidersHorizontal size={14} />
              Advanced Filters
              {advOn > 0 && <b>{advOn}</b>}
            </button>
          }
        />
        <Chips items={x.chips} onClear={x.clear} />
        <p className="adt-count">{`${plural(rows.length, 'event')} · newest first · your role sees: all modules · amounts, limits and fees are ${s.shown ? 'shown' : 'hidden'}`}</p>
        <DataTable
          pageSize={10}
          rows={rows}
          onRowClick={(e) => desk.open(e.id)}
          empty={blank('No events match your filters', <Button block={false} variant="outline" onClick={x.clear}>Clear filters</Button>)}
          columns={[...EVENT_COLS(s), rowMenu((e) => e.id, (e) => eventMenu(s, e, desk, navigate))]}
        />
      </Panel>
      {adv && <AdvancedFilters x={x} people={people} onClose={() => setAdv(false)} />}
    </>
  );
}
function AdvancedFilters({ x, people, onClose }) {
  const { f, put } = x;
  const reset = () => {
    put('who')(ALL);
    put('result')(ALL);
    onClose();
  };
  return (
    <Drawer
      open
      className="adt-drawer"
      title="Advanced Filters"
      onClose={onClose}
      footer={
        <div className="adt-foot">
          <Button block={false} variant="outline" onClick={reset}>
            Reset
          </Button>
          <Button block={false} onClick={onClose}>
            Apply Filters
          </Button>
        </div>
      }
    >
      <div className="adt-body">
        <SearchSelectField label="Person or System" placeholder="Anyone" value={f.who === ALL ? '' : f.who} options={[{ value: '', label: 'Anyone' }, ...people]} onChange={(v) => put('who')(v || ALL)} />
        <SelectField label="Result" value={f.result} options={[{ value: ALL, label: 'Any' }, { value: 'Success', label: 'Success' }, { value: 'Unknown', label: 'Unknown' }]} onChange={(e) => put('result')(e.target.value)} />
      </div>
    </Drawer>
  );
}
export function AuditExplorerPage() {
  const [params] = useSearchParams();
  return (
    <AuditDesk page="Audit Explorer">
      <Explorer key={params.toString()} />
    </AuditDesk>
  );
}

/* ---------- entity trail ---------- */
function Entities() {
  const s = useAudit();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [module, setModule] = useState(ALL);
  const [hold, setHold] = useState(ALL);
  const all = useMemo(() => records(s), [s]);
  const modules = [...new Set(all.map((r) => r.module))].sort(byMenu).map((m) => ({ value: m, label: `${MENU_GROUP[m]} › ${m} · ${all.filter((r) => r.module === m).length}` }));
  const rows = useMemo(() => all.filter((r) => has(q, r.ref, r.type, r.name) && (module === ALL || r.module === module) && (hold === ALL || r.hold)), [all, q, module, hold]);
  return (
    <>
      <PageHeader title={pageTitle('entity-trail')} />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search reference, type or name"
          filters={[
            { key: 'm', label: 'Instruments', value: module, options: modules, onChange: setModule },
            { key: 'h', label: 'Legal hold', allLabel: 'All records', value: hold, options: ['On legal hold'], onChange: setHold },
          ]}
        />
        <DataTable
          pageSize={10}
          rows={rows}
          onRowClick={(r) => navigate(auditPath.entity(r.ref))}
          empty={blank('No records match your filters')}
          columns={[
            sn,
            {
              key: 'ref',
              header: 'Reference',
              render: (r) => (
                <span className="adt-tags">
                  <Two main={r.ref} sub={r.name} />
                  {r.hold && <HoldTag />}
                </span>
              ),
            },
            { key: 'type', header: 'Type' },
            { key: 'events', header: 'Events', align: 'right', render: (r) => r.events.length },
            { key: 'flags', header: 'Flags', align: 'right', render: (r) => (r.flags ? <b className="adt-bad">{r.flags}</b> : <span className="muted">0</span>) },
            { key: 'last', header: 'Last activity', render: (r) => fStamp(r.last) },
            rowMenu((r) => r.ref, (r) => [{ label: 'View', icon: Eye, onClick: () => navigate(auditPath.entity(r.ref)) }]),
          ]}
        />
      </Panel>
    </>
  );
}
export const AuditEntitiesPage = () => (
  <AuditDesk page="Entity Trail">
    <Entities />
  </AuditDesk>
);

const SHOW = [
  { value: 'all', label: 'All' },
  { value: 'approval', label: 'Approvals' },
  { value: 'integration', label: 'Interface Events' },
];
function Entity({ r }) {
  const s = useAudit();
  const desk = useDesk();
  const navigate = useNavigate();
  const toast = useToast();
  const [show, setShow] = useState('all');
  const events = oldestFirst(r.events);
  const changing = events.filter((e) => e.changes?.length);
  const [k, setK] = useState(changing.length);
  const line = events.filter((e) => show === 'all' || (show === 'approval' ? e.kind === 'approval' : e.kind === 'integration'));
  const days = [...new Set(line.map((e) => e.at.slice(0, 10)))];
  const fields = asOf(events, k);
  const controls = newestFirst(events.filter((e) => e.control));
  const at = changing[k - 1];
  const facts = [['Events', r.events.length], ['People and systems', new Set(r.events.map((e) => e.who.name)).size], ['Flags', r.flags], ['Activity dates', `${fDay(events[0].at)} – ${fDay(r.last)}`]];
  return (
    <>
      <PageHeader
        backTo={auditPath.entities}
        title={r.ref}
        actions={
          <>
            <Button
              block={false}
              variant="outline"
              onClick={() => {
                exportEvents(`record-history-${r.ref}`, `the history of ${r.ref}`, events);
                toast('Exported');
              }}
            >
              <Download size={15} />
              Signed Export
            </Button>
            {r.hold ? (
              <Button block={false} variant="outline" onClick={() => desk.release(r.ref)}>
                <LockOpen size={15} />
                Release Legal Hold
              </Button>
            ) : (
              <Button block={false} onClick={() => desk.hold(r.ref)}>
                <Lock size={15} />
                Place Legal Hold
              </Button>
            )}
          </>
        }
      />
      {r.hold && (
        <section className="adt-banner">
          <Lock size={17} />
          <p>
            <b>{`On legal hold since ${fStamp(r.hold.at)}`}</b>
            {`Placed by ${r.hold.by} · ${r.hold.reason}${r.hold.caseRef ? ` · ${r.hold.caseRef}` : ''}. The transaction carries on.`}
          </p>
        </section>
      )}
      <section className="adt-sum">
        <div className="adt-sum__who">
          <span>
            <ScanSearch size={19} strokeWidth={1.8} />
          </span>
          <Two main={r.name ?? r.ref} sub={`${r.type} · ${r.ref}`} />
        </div>
        <dl>
          {facts.map(([a, b]) => (
            <div key={a}>
              <dt>{a}</dt>
              <dd>{b}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="adt-cols">
        <Panel title="Timeline" actions={<SegmentedControl size="sm" label="Show" options={SHOW} value={show} onChange={setShow} />}>
          {days.length ? (
            <div className="adt-line">
              {days.map((d) => (
                <section key={d}>
                  <h3>{fWeekday(d)}</h3>
                  <ul>
                    {line
                      .filter((e) => e.at.startsWith(d))
                      .map((e) => (
                        <li key={e.id}>
                          <button type="button" onClick={() => desk.open(e.id)}>
                            <time>{fTime(e.at)}</time>
                            <ActorIcon kind={e.who.kind} bad={Boolean(flagOf(s, e))} />
                            <span className="adt-two">
                              <span className="adt-tags">
                                <small>{e.who.name}</small>
                                <ClassTag kind={e.kind} />
                                {flagOf(s, e) && <FlagTag flag={flagOf(s, e)} />}
                              </span>
                              <b>{e.text}</b>
                              <Wait s={s} e={e} />
                            </span>
                          </button>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            blank('Nothing of this kind')
          )}
        </Panel>
        <div className="adt-side">
          {changing.length > 0 && (
            <Panel title={`Record as of Event ${k} of ${changing.length}`}>
              <div className="adt-pad">
                <SelectField label="Event" value={k} options={changing.map((e, i) => ({ value: i + 1, label: `${i + 1} · ${fStamp(e.at)} · ${e.text}` }))} onChange={(e) => setK(Number(e.target.value))} />
                <dl className="adt-asof">
                  {fields.map((c) => (
                    <div key={c.field} className={at?.changes.some((x) => x.field === c.field) ? 'is-new' : undefined}>
                      <dt>{c.field}</dt>
                      <dd>{shownValue(s, c, c.after)}</dd>
                    </div>
                  ))}
                </dl>
                {fields.some((c) => c.hidden) && !s.shown && (
                  <button type="button" className="adt-link" onClick={desk.hidden}>
                    <EyeOff size={13} /> Show hidden values
                  </button>
                )}
              </div>
            </Panel>
          )}
          <Panel
            title="Approvals on This Entity"
            actions={
              <button type="button" className="adt-link" onClick={() => navigate(auditPath.controls)}>
                Open Control Register
              </button>
            }
          >
            {controls.length ? (
              <ul className="adt-ctl">
                {controls.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => desk.open(e.id)}>
                      <Two main={e.control.what} sub={`${e.control.maker} → ${e.control.checker ?? 'no checker'}`} />
                      <FourEyes value={e.control.fourEyes} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="adt-none">No approvals recorded.</p>
            )}
          </Panel>
        </div>
      </div>
      <ActivityFor events={r.events} />
    </>
  );
}
export function AuditEntityPage() {
  const { ref } = useParams();
  const s = useAudit();
  const r = recordOf(s, ref);
  return (
    <AuditDesk key={ref} page={`Entity Trail › ${ref}`}>
      {r ? (
        <Entity r={r} />
      ) : (
        <>
          <PageHeader backTo={auditPath.entities} title="Entity Trail" />
          <Panel>{blank(`Nothing is recorded about ${ref}`)}</Panel>
        </>
      )}
    </AuditDesk>
  );
}

/* ---------- actor activity ---------- */
const ACTOR_TABS = [
  { value: 'person', label: 'People', icon: Users },
  { value: 'system', label: 'Systems', icon: Server },
  { value: 'ai', label: 'AI agents', icon: Bot },
];
const tabOf = (a) => (a.kind === 'outside' ? 'system' : a.kind);
function Actors() {
  const s = useAudit();
  const desk = useDesk();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const all = useMemo(() => actors(s), [s]);
  const asked = all.find((a) => a.name === params.get('actor'));
  const [tab, setTab] = useState(asked ? tabOf(asked) : 'person');
  const [q, setQ] = useState('');
  const list = all.filter((a) => tabOf(a) === tab && has(q, a.name, a.role));
  const a = asked && tabOf(asked) === tab ? asked : all.find((x) => tabOf(x) === tab);
  const events = a ? newestFirst(a.events) : [];
  const sessions = new Set(events.map((e) => e.technical.session).filter(Boolean)).size;
  const ips = [...new Map(events.filter((e) => e.technical.ip).map((e) => [e.technical.ip, connection(e)])).entries()];
  const flagged = events.filter((e) => flagOf(s, e));
  return (
    <>
      <PageHeader
        title={pageTitle('actors')}
        actions={
          a && (
            <Button block={false} variant="outline" onClick={() => exportEvents(`activity-${a.name}`, `the activity of ${a.name}`, events)}>
              <Download size={15} />
              Export
            </Button>
          )
        }
      />
      <div className="adt-md">
        <Panel className="adt-md__list">
          <SegmentedControl
            size="sm"
            label="Kind"
            value={tab}
            options={ACTOR_TABS}
            onChange={(v) => {
              setTab(v);
              setQ('');
              setParams({}, { replace: true });
            }}
          />
          <SearchField value={q} onChange={setQ} placeholder="Search name or role" />
          <ul>
            {list.map((x) => (
              <li key={x.name}>
                <button type="button" aria-current={x.name === a?.name ? 'true' : undefined} className={x.name === a?.name ? 'is-on' : undefined} onClick={() => setParams({ actor: x.name }, { replace: true })}>
                  <ActorIcon kind={x.kind} bad={x.flags > 0} />
                  <Two main={x.name} sub={x.role} />
                  <span className="adt-md__n">
                    {x.flags > 0 && <em>{plural(x.flags, 'flag')}</em>}
                    <small>{plural(x.events.length, 'event')}</small>
                  </span>
                </button>
              </li>
            ))}
            {!list.length && <li className="adt-none">No one matches.</li>}
          </ul>
        </Panel>
        {a && (
          <div className="adt-md__main">
            <section className="adt-sum">
              <div className="adt-sum__who">
                <ActorIcon kind={a.kind} size={20} />
                <Two main={a.name} sub={`${a.role} · ${fDay(oldestFirst(events)[0].at)} – ${fDay(events[0].at)}`} />
              </div>
            </section>
            <Cards
              items={[
                { icon: ListChecks, tone: 0, label: 'Events', value: events.length },
                { icon: Fingerprint, tone: 1, label: 'Sessions', value: sessions },
                { icon: Network, tone: 2, label: 'Source IPs', value: ips.length, bad: ips.some(([, c]) => c?.tone === 'red'), sub: ips.some(([, c]) => c?.tone === 'red') ? 'external' : null },
                { icon: AlertTriangle, tone: 3, label: 'Anomalies', value: events.filter((e) => isAnomaly(s, e)).length },
              ]}
            />
            {flagged.length > 0 && (
              <div className="adt-warns">
                {flagged.map((e) => {
                  const st = flagState(s, e.id);
                  return (
                    <section key={e.id}>
                      <FlagTag flag={flagOf(s, e)} />
                      <button type="button" className="adt-warns__text" onClick={() => desk.open(e.id)}>
                        <Two main={e.text} sub={`${fStamp(e.at)}${e.context ? ` · ${e.context}` : ''}`} />
                      </button>
                      <span className="adt-acts">
                        {st.findingId ? (
                          <Button block={false} className="btn--sm" variant="outline" onClick={() => navigate(auditPath.finding(st.findingId))}>
                            View Finding
                          </Button>
                        ) : st.status !== 'Not reviewed' ? (
                          <StatusPill tone="green" label={st.status} />
                        ) : (
                          <>
                            <Button block={false} className="btn--sm" variant="outline" onClick={() => desk.review(e.id)}>
                              Mark Reviewed
                            </Button>
                            <Button block={false} className="btn--sm" variant="outline" onClick={() => desk.raise(e.id)}>
                              Raise Finding
                            </Button>
                          </>
                        )}
                      </span>
                    </section>
                  );
                })}
              </div>
            )}
            <Panel title="Activity">
              <DataTable
                pageSize={10}
                rows={events}
                rowClass={(e) => (flagOf(s, e) ? 'adt-row-flag' : undefined)}
                onRowClick={(e) => desk.open(e.id)}
                columns={[
                  sn,
                  { key: 'ref', header: 'Entity', render: (e) => <Ref rec={e.record} /> },
                  { key: 'at', header: 'When', render: (e) => <Two main={fDay(e.at)} sub={fTime(e.at)} /> },
                  { key: 'text', header: 'Action', wrap: true, render: (e) => <span className="adt-two adt-what"><b>{e.text}</b><small className="adt-mono">{e.technical.action}</small></span> },
                  { key: 'src', header: 'Source', render: (e) => (connection(e) ? <Two main={connection(e).label} sub={e.technical.ip} /> : <span className="muted">—</span>) },
                  { key: 'auth', header: 'Authority', wrap: true, render: (e) => e.authority },
                  rowMenu((e) => e.id, (e) => [{ label: 'View', icon: Eye, onClick: () => desk.open(e.id) }, hasTrail(e) && { label: 'Open Entity Trail', icon: ScanSearch, onClick: () => navigate(auditPath.entity(e.record.ref)) }]),
                ]}
              />
            </Panel>
            <Panel title="Audit of the Audit">
              <DataTable
                pageSize={8}
                rows={s.views.slice(0, 8)}
                columns={[
                  { key: 'at', header: 'When', render: (v) => fStamp(v.at) },
                  { key: 'by', header: 'Who' },
                  { key: 'role', header: 'Role' },
                  { key: 'page', header: 'Page', wrap: true },
                ]}
              />
            </Panel>
            <ActivityFor events={events} />
          </div>
        )}
      </div>
    </>
  );
}
export const AuditActorsPage = () => (
  <AuditDesk page="Actor Activity">
    <Actors />
  </AuditDesk>
);

/* ---------- control register ---------- */
const AUTHORITY = [
  ['Approval', 'Approvals', ShieldCheck, 2],
  ['Override', 'Overrides and break-glass', KeyRound, 4],
  ['Rule', 'Automated authority', Gavel, 1],
  ['Role', 'Role authority', User, 0],
];
function Controls() {
  const s = useAudit();
  const desk = useDesk();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const only = params.get('show') === 'overrides'; // from Overview: overrides and waivers
  const [special, setSpecial] = useState(only);
  const [q, setQ] = useState('');
  const [auth, setAuth] = useState(ALL);
  const [sod, setSod] = useState(ALL);
  const all = useMemo(() => register(s), [s]);
  const rows = useMemo(
    () => all.filter((r) => (auth === ALL || r.authority === auth) && (sod === ALL || (r.sod ?? 'na') === sod) && (!special || ['Waivers', 'Overrides and kill switches'].includes(r.e.control?.group)) && has(q, r.e.text, r.e.record.ref, r.e.who.name, r.ref, r.approvers, r.e.reason)),
    [all, auth, sod, special, q]
  );
  const menu = (r) => [
    { label: 'View', icon: Eye, onClick: () => desk.open(r.id) },
    hasTrail(r.e) && { label: 'Open Entity Trail', icon: ScanSearch, onClick: () => navigate(auditPath.entity(r.e.record.ref)) },
  ];
  return (
    <>
      <PageHeader
        title={pageTitle('controls')}
        actions={
          <Button
            block={false}
            variant="outline"
            onClick={() => exportRows('control-register', 'the control register', [['When', (r) => fStamp(r.e.at)], ['Action', (r) => r.e.technical.action], ['Entity', (r) => r.e.record.ref], ['Actor', (r) => r.e.who.name], ['Authority', (r) => r.ref], ['Approvers', (r) => r.approvers], ['Reason', (r) => r.e.reason], ['SoD', (r) => r.sod ?? '']], rows)}
          >
            <Download size={15} />
            Export
          </Button>
        }
      />
      <Cards items={AUTHORITY.map(([value, label, icon, tone]) => ({ icon, tone, label, value: all.filter((r) => r.authority === value).length, on: auth === value, onClick: () => setAuth(auth === value ? ALL : value) }))} />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search action, entity, actor or reason"
          filters={[
            { key: 'a', label: 'Authority', value: auth, options: AUTHORITY.map(([value]) => value), onChange: setAuth },
            { key: 's', label: 'SoD', value: sod, options: [{ value: 'held', label: 'Held' }, { value: 'violated', label: 'Violated' }, { value: 'privileged', label: 'Privileged' }, { value: 'na', label: 'Not applicable' }], onChange: setSod },
          ]}
        />
        <Chips items={special ? [['Overrides and waivers', () => setSpecial(false)]] : []} onClear={() => setSpecial(false)} />
        <DataTable
          pageSize={10}
          rows={rows}
          rowClass={(r) => (r.sod === 'violated' ? 'adt-row-flag' : undefined)}
          onRowClick={(r) => desk.open(r.id)}
          empty={blank('No use of authority matches')}
          columns={[
            sn,
            { key: 'at', header: 'When', render: (r) => <Two main={fDay(r.e.at)} sub={fTime(r.e.at)} /> },
            { key: 'text', header: 'Action', wrap: true, render: (r) => <span className="adt-two adt-what"><b>{r.e.text}</b><small className="adt-mono">{r.e.technical.action}</small></span> },
            { key: 'ref', header: 'Entity', render: (r) => <Ref rec={r.e.record} /> },
            { key: 'who', header: 'Actor', render: (r) => <Actor who={r.e.who} /> },
            { key: 'auth', header: 'Authority', wrap: true, render: (r) => r.ref },
            { key: 'app', header: 'Approvers', render: (r) => r.approvers },
            { key: 'why', header: 'Reason', wrap: true, render: (r) => r.e.reason ?? '—' },
            { key: 'sod', header: 'SoD', render: (r) => <Sod value={r.sod} /> },
            rowMenu((r) => r.id, menu),
          ]}
        />
      </Panel>
    </>
  );
}
export const AuditControlsPage = () => (
  <AuditDesk page="Control Register">
    <Controls />
  </AuditDesk>
);

