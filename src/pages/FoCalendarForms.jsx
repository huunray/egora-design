import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SearchSelectField from '../components/SearchSelectField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import StatusPill from '../components/StatusPill.jsx';
import DataTable from '../components/DataTable.jsx';
import { useToast } from '../components/Toast.jsx';
import { CalForm, CalStatus, Choice, ImpactList, Summary, TickList } from '../components/CalendarBits.jsx';
import { BRANCHES, CHANNELS, CLASSES, CLOCKS, COUNTRIES, COUNTRY_TZ, CURRENCIES, DAYS, KINDS, LUNAR, MARKETS, MONTHS, NTH, OBSERVANCE, RULE_TYPES, SCOPES, STATES, TIMEZONES, WEEKEND_OPTIONS, calPath, clockName, fDay, fTime, fWeek } from '../data/calendars/config.js';
import { calOf, describeRule, impactOf, partOf, ruleDates, timeOn, validDate, yearOf } from '../data/calendars/engine.js';
import { FEED, QUEUE, feedRows, impactRefNext, importFeed, useCal, waiting } from '../data/calendars/store.js';
import { BANKS } from '../data/messaging/common.js';

/*
 * Calendars: every form. Each opens filled in (the document's prefilled example), is checked on submit, and goes to
 * Home › My Work. Import from feed is the only one that takes effect at once.
 */

function useForm(initial, validate) {
  const [f, setF] = useState(initial);
  const [tried, setTried] = useState(false);
  const errors = validate(f);
  return {
    f,
    set: (p) => setF((v) => ({ ...v, ...p })),
    err: (k) => (tried ? errors[k] : undefined),
    // true when the form may be submitted
    check: () => {
      setTried(true);
      return Object.values(errors).every((e) => !e);
    },
  };
}
const need = (v, message) => (String(v ?? '').trim() ? null : message);
const Reason = ({ value, onChange, error }) => (
  <div className="form-section__full">
    <TextAreaField label="Reason" required rows={2} value={value} error={error} onChange={onChange} />
  </div>
);
const NotFound = ({ title, what }) => (
  <div className="fcl-page">
    <PageHeader backTo={calPath.home()} title={title} />
    <Panel>
      <EmptyState icon={SearchX} title={`${what} not found`} />
    </Panel>
  </div>
);
// a second record with a change waiting: nothing to fill in
const Blocked = ({ title, back }) => (
  <div className="fcl-page">
    <PageHeader backTo={back} title={title} />
    <Panel>
      <EmptyState icon={SearchX} title="A change to this is already waiting for approval" />
    </Panel>
  </div>
);
const Aside = ({ title, tag, children }) => (
  <div className="form-section__full fcl-aside">
    <h4>
      {title}
      {tag && <span className="fcl-mono">{tag}</span>}
    </h4>
    {children}
  </div>
);

/* ---------- holidays: declare, confirm, withdraw (with the Impact Preview) ---------- */
export function HolidayFormPage({ mode }) {
  const s = useCal();
  const { id } = useParams();
  const [params] = useSearchParams();
  const h = mode === 'declare' ? null : s.holidays.find((x) => x.id === id);
  if (mode !== 'declare' && !h) return <NotFound title="Holiday" what="Holiday" />;
  if (h && waiting(s, `hol:${h.id}`)) return <Blocked title="Holiday" back={calPath.home('holidays')} />;
  return <HolidayForm key={`${mode}-${id}`} s={s} mode={mode} h={h} start={{ calendar: params.get('calendar'), date: params.get('date') }} />;
}
function HolidayForm({ s, mode, h, start }) {
  const declare = mode === 'declare';
  const withdraw = mode === 'withdraw';
  const preset = declare
    ? { codes: start.calendar ? [start.calendar] : ['NG-LA'], date: start.date ?? '2027-08-20', name: start.calendar && start.calendar !== 'NG-LA' ? 'Public holiday' : 'Isese Day', cls: 'Declared', halfDay: false, source: start.calendar && start.calendar !== 'NG-LA' ? 'Federal Ministry of Interior press release' : 'Lagos State Government circular', reason: 'Declared by the Government' }
    : { codes: [h.calendar], date: h.date, name: h.name, cls: h.cls, halfDay: Boolean(h.halfDay), source: h.calendar === 'NG-LA' ? 'Lagos State Government final circular' : 'Federal Ministry of Interior press release', reason: withdraw ? 'The holiday will not take place' : 'Officially declared' };
  const { f, set, err, check } = useForm(preset, (x) => ({
    codes: x.codes.length ? null : 'Pick at least one calendar.',
    date: validDate(x.date) ? null : 'Enter the date.',
    name: declare ? need(x.name, 'Enter what the day is called.') : null,
    source: !withdraw && (!declare || ['Declared', 'Force majeure'].includes(x.cls)) ? need(x.source, 'Enter where this comes from: the gazette, circular or press release.') : null,
    reason: need(x.reason, 'Say why.'),
  }));
  const impact = { codes: f.codes, date: f.date, cls: f.cls, halfDay: f.halfDay, withdraw };
  const items = impactOf(s, impact);
  const retro = !withdraw && validDate(f.date) && f.date <= s.businessDate;
  const title = declare ? 'Declare Holiday' : withdraw ? 'Withdraw Holiday' : 'Confirm Holiday';
  const build = () => {
    if (!check()) return null;
    const name = f.name.trim() || h?.name;
    return {
      kind: mode,
      label: `${declare ? 'Declare' : withdraw ? 'Withdraw' : 'Confirm'} ${name}, ${fDay(f.date)}`,
      calendars: f.codes,
      target: declare ? `holnew:${f.codes.join('+')}:${f.date}` : `hol:${h.id}`,
      before: declare ? 'Not a holiday' : h.status,
      after: withdraw ? 'Withdrawn' : `Confirmed${f.halfDay ? ', half-day' : ''}`,
      reason: f.reason.trim(),
      impact,
      retroactive: retro,
      queue: retro ? QUEUE.retro : QUEUE.cal,
      lines: [
        ['Holiday', name, h && h.name !== name ? h.name : undefined],
        ['Calendar', f.codes.join(', ')],
        ['Date', fDay(f.date), h && h.date !== f.date ? fDay(h.date) : undefined],
        ['Class', f.cls],
        ['Half-day', f.halfDay ? 'Yes' : 'No'],
        ['Status', withdraw ? 'Withdrawn' : 'Confirmed', h?.status],
        ...(withdraw ? [] : [['Source', f.source.trim() || '—', h && h.source !== f.source ? h.source : undefined]]),
      ],
      data: declare ? { codes: f.codes, date: f.date, name, cls: f.cls, halfDay: f.halfDay, source: f.source.trim() } : { id: h.id, date: f.date, name, source: f.source.trim() },
    };
  };
  return (
    <CalForm title={title} fallback={calPath.home('holidays')} after={calPath.home('holidays')} build={build}>
      <FormSection row={1} col={1} title="Holiday" fold={false}>
        {declare ? (
          <TickList label="Calendars to Close" required options={s.calendars.filter((c) => c.status === 'Active' && c.kind !== 'Joint')} value={f.codes} onChange={(codes) => set({ codes })} error={err('codes')} />
        ) : (
          <Summary
            rows={[
              ['Calendar', h.calendar],
              ['Class', h.cls],
              ['Status', <CalStatus status={h.status} />],
              ['Half-day', h.halfDay ? 'Yes' : 'No'],
            ]}
          />
        )}
        <TextField label={mode === 'confirm' ? 'Declared Date' : 'Date'} type="date" required readOnly={withdraw} value={f.date} error={err('date')} onChange={(e) => set({ date: e.target.value })} />
        <TextField label="Holiday Name" required={declare} readOnly={withdraw} value={f.name} error={err('name')} onChange={(e) => set({ name: e.target.value })} />
        {declare && <SelectField label="Why the Day Is Closed" required options={CLASSES} value={f.cls} onChange={(e) => set({ cls: e.target.value })} />}
        {declare && (
          <div className="fcl-check-line">
            <Checkbox label="Half-day" checked={f.halfDay} onChange={(e) => set({ halfDay: e.target.checked })} />
          </div>
        )}
        {!withdraw && (
          <div className="form-section__full">
            <TextField label="Source" required={!declare || ['Declared', 'Force majeure'].includes(f.cls)} value={f.source} error={err('source')} onChange={(e) => set({ source: e.target.value })} />
          </div>
        )}
        <Reason value={f.reason} error={err('reason')} onChange={(e) => set({ reason: e.target.value })} />
      </FormSection>
      <FormSection row={1} col={2} title="Impact Preview" fold={false}>
        <Aside title="Impact Preview" tag={impactRefNext(s)}>
          {retro && (
            <p className="fcl-warn is-red">
              <AlertTriangle size={15} />
              <span>
                {`Work on ${fDay(f.date)} was processed as if it was open: ${items.filter((i) => i.processed).length} items already processed. This goes to Operations and Finance. `}
                <span className="fcl-mono">RETROACTIVE_HOLIDAY_IMPACT</span>
              </span>
            </p>
          )}
          {f.cls === 'Force majeure' && !withdraw && (
            <p className="fcl-warn is-red">
              <AlertTriangle size={15} />
              <span>Compliance is told on approval. LCs expiring that day are reported, not extended.</span>
            </p>
          )}
          <ImpactList items={items} empty={`Nothing falls on ${fDay(f.date)} on ${f.codes.join(', ') || 'these calendars'}: no expiries, maturities, instalments, fixings or runs.`} />
        </Aside>
      </FormSection>
    </CalForm>
  );
}

/* ---------- import from feed: no approval ---------- */
export function FeedPage() {
  const s = useCal();
  const toast = useToast();
  const navigate = useNavigate();
  const [release, setRelease] = useState(FEED.id);
  const rows = useMemo(() => feedRows(s), [s]);
  const fresh = rows.filter((r) => !r.exists).length;
  const run = (back) => {
    const res = importFeed();
    if (res.error) toast(res.error, { tone: 'warning' });
    else {
      toast(`${res.reference}: ${res.n} holidays imported as provisional.`);
      navigate(back);
    }
  };
  return (
    <CalForm title="Import from Feed" fallback={calPath.home('holidays')} onSubmit={run} submitLabel={`Import ${fresh} as provisional`} disabled={!fresh}>
      <FormSection row={1} title="Feed" fold={false} stacked>
        <div className="fcl-narrow">
          <SelectField label="Feed Release" required options={[{ value: FEED.id, label: FEED.label }]} value={release} onChange={(e) => setRelease(e.target.value)} />
        </div>
        <div className="form-section__full">
          <DataTable
            pageSize={100}
            pageSizes={[100]}
            rows={rows}
            columns={[
              { key: 'date', header: 'Date', render: (r) => fWeek(r.date) },
              { key: 'name', header: 'Holiday' },
              { key: 'calendar', header: 'Calendar', render: (r) => <span className="fcl-mono">{r.calendar}</span> },
              { key: 'exists', header: 'What Happens', render: (r) => (r.exists ? <StatusPill tone="slate" label="Already there: skipped" /> : <StatusPill tone="amber" label="New: comes in provisional" />) },
            ]}
          />
        </div>
      </FormSection>
    </CalForm>
  );
}

/* ---------- cut-offs: add / set ---------- */
export function CutoffAddPage() {
  const s = useCal();
  const [params] = useSearchParams();
  const fixed = params.get('code');
  if (fixed && waiting(s, `cutnew:Currency:${fixed}`)) return <Blocked title="Set Cut-off" back={calPath.home('cutoffs')} />;
  return <CutoffAdd key={fixed ?? 'new'} s={s} fixed={fixed} />;
}
function CutoffAdd({ s, fixed }) {
  const { f, set, err, check } = useForm(
    { scope: 'Currency', appliesTo: fixed ?? 'JPY', name: `${fixed ?? 'JPY'} payments`, timezone: 'Africa/Lagos', setBy: 'Treasury', effect: 'After this, the value date moves to the next business day', time: fixed ? '14:00' : '11:00', end: '', from: s.businessDate, reason: fixed ? `No cut-off is set for ${fixed}` : 'New currency' },
    (x) => {
      const code = x.appliesTo.trim().toUpperCase();
      return {
        appliesTo: !code ? 'Enter what it applies to.' : s.cutoffs.some((c) => c.scope === x.scope && c.appliesTo === code) ? `${code} already has a ${x.scope.toLowerCase()} cut-off. Change its time instead.` : null,
        time: need(x.time, 'Enter a time.'),
        end: x.scope === 'Market window' && !(x.end > x.time) ? 'Enter a closing time after the opening time.' : null,
        from: !validDate(x.from) ? 'Enter when it takes effect.' : x.from < s.businessDate ? 'Changes take effect from today or later.' : null,
        reason: need(x.reason, 'Say why.'),
      };
    }
  );
  const win = f.scope === 'Market window';
  const build = () => {
    if (!check()) return null;
    const code = f.appliesTo.trim().toUpperCase();
    const name = f.name.trim() || `${code} payments`;
    const time = win ? `${fTime(f.time)} – ${fTime(f.end)}` : fTime(f.time);
    return {
      kind: 'cutoff',
      label: `Set ${name} cut-off`,
      calendars: s.calendars.some((c) => c.code === code) ? [code] : [],
      target: `cutnew:${f.scope}:${code}`,
      before: 'Not set',
      after: time,
      reason: f.reason.trim(),
      lines: [['Cut-off', name], ['Type', f.scope], ['Applies to', code], ['Time', time, 'Not set'], ['Clock', clockName(f.timezone)], ['Takes effect from', fDay(f.from)], ['Set by', f.setBy], ['What it does', f.effect.trim() || 'After this, the work moves to the next business day']],
      data: { name, scope: f.scope, appliesTo: code, timezone: f.timezone, time: f.time, end: win ? f.end : undefined, from: f.from, setBy: f.setBy, effect: f.effect.trim() || 'After this, the work moves to the next business day' },
    };
  };
  return (
    <CalForm title={fixed ? 'Set Cut-off' : 'Add Cut-off'} fallback={calPath.home('cutoffs')} after={calPath.home('cutoffs')} build={build}>
      <FormSection row={1} col={1} title="Cut-off" fold={false}>
        <SelectField label="Type" required disabled={Boolean(fixed)} options={SCOPES} value={f.scope} onChange={(e) => set({ scope: e.target.value })} />
        <TextField label="Applies To" required readOnly={Boolean(fixed)} value={f.appliesTo} error={err('appliesTo')} onChange={(e) => set({ appliesTo: e.target.value.toUpperCase() })} />
        <TextField label="Name" value={f.name} onChange={(e) => set({ name: e.target.value })} />
        <SelectField label="Set By" options={['Treasury', 'Operations']} value={f.setBy} onChange={(e) => set({ setBy: e.target.value })} />
        <div className="form-section__full">
          <TextField label="What It Does" value={f.effect} onChange={(e) => set({ effect: e.target.value })} />
        </div>
      </FormSection>
      <FormSection row={1} col={2} title="Time" fold={false}>
        <TextField label={win ? 'Opens' : 'Time'} type="time" required value={f.time} error={err('time')} onChange={(e) => set({ time: e.target.value })} />
        {win && <TextField label="Closes" type="time" required value={f.end} error={err('end')} onChange={(e) => set({ end: e.target.value })} />}
        <SelectField label="Clock" options={CLOCKS} value={f.timezone} onChange={(e) => set({ timezone: e.target.value })} />
        <TextField label="Takes Effect From" type="date" required value={f.from} error={err('from')} onChange={(e) => set({ from: e.target.value })} />
        <Reason value={f.reason} error={err('reason')} onChange={(e) => set({ reason: e.target.value })} />
      </FormSection>
    </CalForm>
  );
}

/* ---------- cut-offs: change time, one-day override ---------- */
export function CutoffChangePage({ override = false }) {
  const s = useCal();
  const { id } = useParams();
  const c = s.cutoffs.find((x) => x.id === id);
  if (!c) return <NotFound title="Cut-off" what="Cut-off" />;
  if (waiting(s, `cut:${c.id}`)) return <Blocked title="Cut-off" back={calPath.home('cutoffs')} />;
  return <CutoffChange key={`${id}-${override}`} s={s} c={c} override={override} />;
}
function CutoffChange({ s, c, override }) {
  const now = timeOn(c, s.businessDate) ?? c.times[0];
  const win = Boolean(now.end) && !override;
  const { f, set, err, check } = useForm(override ? { time: '12:00', date: '2026-12-31', reason: 'New Year’s Eve early close' } : { time: win ? now.time : '14:30', end: now.end ?? '', date: '2026-11-16', reason: 'New time agreed' }, (x) => ({
    time: need(x.time, 'Enter a time.'),
    end: win && !(x.end > x.time) ? 'Enter a closing time after the opening time.' : null,
    date: !validDate(x.date) ? (override ? 'Enter the date.' : 'Enter when it takes effect.') : x.date < s.businessDate ? 'Changes take effect from today or later.' : null,
    reason: need(x.reason, 'Say why.'),
  }));
  const was = now.end ? `${fTime(now.time)} – ${fTime(now.end)}` : fTime(now.time);
  const build = () => {
    if (!check()) return null;
    const time = win ? `${fTime(f.time)} – ${fTime(f.end)}` : fTime(f.time);
    return {
      kind: override ? 'override' : 'cutoff',
      label: override ? `One-day override for ${c.name}, ${fDay(f.date)}` : `Change time of ${c.name}`,
      calendars: s.calendars.some((x) => x.code === c.appliesTo) ? [c.appliesTo] : [],
      target: `cut:${c.id}`,
      before: was,
      after: override ? `${time} on ${fDay(f.date)}` : `${time} from ${fDay(f.date)}`,
      reason: f.reason.trim(),
      lines: [['Cut-off', c.name], ['Applies to', c.appliesTo], ['Time', time, was], [override ? 'On' : 'Takes effect from', fDay(f.date)], ['Clock', clockName(c.timezone)]],
      data: override ? { id: c.id, date: f.date, time: f.time, reason: f.reason.trim() } : { id: c.id, time: f.time, end: win ? f.end : undefined, from: f.date },
    };
  };
  return (
    <CalForm title={override ? 'Add One-day Override' : 'Change Time'} fallback={calPath.home('cutoffs')} after={calPath.home('cutoffs')} build={build}>
      <FormSection row={1} col={1} title="Cut-off" fold={false}>
        <Summary
          rows={[
            ['Cut-off', c.name],
            ['Applies to', c.appliesTo],
            ['Time now', `${was}, ${clockName(c.timezone)}`],
            ['One-day override', c.override ? `${fDay(c.override.date)}, ${fTime(c.override.time)}` : '—'],
          ]}
        />
      </FormSection>
      <FormSection row={1} col={2} title="Time" fold={false}>
        <TextField label={override ? 'Time on That Date' : win ? 'Opens' : 'New Time'} type="time" required value={f.time} error={err('time')} onChange={(e) => set({ time: e.target.value })} />
        {win && <TextField label="Closes" type="time" required value={f.end} error={err('end')} onChange={(e) => set({ end: e.target.value })} />}
        <TextField label={override ? 'Date' : 'Takes Effect From'} type="date" required value={f.date} error={err('date')} onChange={(e) => set({ date: e.target.value })} />
        <Reason value={f.reason} error={err('reason')} onChange={(e) => set({ reason: e.target.value })} />
      </FormSection>
    </CalForm>
  );
}

/* ---------- calendars: add, edit ---------- */
const SUBJECT = { Jurisdiction: 'Country', 'Currency settlement': 'Currency', Market: 'Market', Channel: 'Payment Channel', 'Bank / branch': 'Branch', Counterparty: 'Bank' };
const SOURCES = { 'Currency settlement': CURRENCIES, Market: MARKETS, Channel: CHANNELS, 'Bank / branch': BRANCHES };
const EMPTY = { subject: '', state: '', code: '', name: '', timezone: 'Africa/Lagos', weekend: 'Sat–Sun', includes: [], constituents: [], open: '08:00', close: '16:00', shared: true, reason: '' };
export function CalendarFormPage() {
  const s = useCal();
  const { code } = useParams();
  const c = code ? calOf(s, decodeURIComponent(code)) : null;
  if (code && !c) return <NotFound title="Calendar" what="Calendar" />;
  if (c && waiting(s, `cal:${c.code}`)) return <Blocked title="Edit Calendar" back={calPath.view(c.code)} />;
  return <CalendarForm key={code ?? 'add'} s={s} c={c} />;
}
function CalendarForm({ s, c }) {
  const exists = (code) => s.calendars.some((x) => x.code === code);
  const known = (code) => (code && exists(code) ? [code] : []);
  // what choosing a subject fills in
  const fill = (kind, subject, state = '') => {
    if (kind === 'Jurisdiction') {
      const x = COUNTRIES.find((k) => k.code === subject);
      const st = subject === 'NG' ? STATES.find((k) => k.code === state) : null;
      return { subject, state: st ? state : '', code: st?.code ?? subject, name: st?.name ?? x?.name ?? '', timezone: x?.tz ?? 'Africa/Lagos', weekend: 'Sat–Sun', includes: st ? ['NG'] : [] };
    }
    if (kind === 'Counterparty') {
      const b = BANKS.find((k) => k.bic === subject);
      return { subject, code: subject.slice(0, 8), name: b ? `${b.name}, ${b.city}` : '', timezone: COUNTRY_TZ[b?.country] ?? 'Africa/Lagos', weekend: 'Sat–Sun', includes: known(b?.country) };
    }
    const x = SOURCES[kind].find((k) => k.code === subject);
    return { subject, code: subject, name: x?.name ?? '', timezone: x?.tz ?? 'Africa/Lagos', weekend: x?.weekend ?? 'Sat–Sun', includes: kind === 'Bank / branch' ? ['NG', ...known(x?.inc)] : known(x?.inc) };
  };
  const initial = c
    ? { ...EMPTY, kind: c.kind, subject: c.code, code: c.code, name: c.name, timezone: c.timezone, weekend: c.weekend, includes: c.includes ?? [], constituents: c.constituents ?? [], open: c.hours?.[0] ?? '08:00', close: c.hours?.[1] ?? '16:00', shared: c.shared, reason: 'Correct the calendar’s details' }
    : { ...EMPTY, kind: 'Currency settlement', ...fill('Currency settlement', 'JPY'), reason: 'New currency for payments' };
  const { f, set, err, check } = useForm(initial, (x) => ({
    subject: c || x.kind === 'Joint' ? null : !x.subject ? `Choose the ${SUBJECT[x.kind].toLowerCase()}.` : x.kind === 'Jurisdiction' && x.subject === 'NG' && !x.state && exists('NG') ? 'Nigeria already has a calendar. Pick a state to add a state calendar.' : exists(x.code) ? `${x.code} already exists.` : waiting(s, `calnew:${x.code}`) ? `${x.code} is already waiting for approval.` : null,
    constituents: x.kind === 'Joint' ? (x.constituents.length < 2 ? 'A joint calendar needs at least two calendars.' : !c && exists(x.code) ? `${x.code} already exists.` : null) : null,
    name: need(x.name, 'Enter the name.'),
    reason: need(x.reason, 'Say why.'),
  }));
  const joint = f.kind === 'Joint';
  const own = ['Bank / branch', 'Counterparty'].includes(f.kind);
  const free = (list) => list.filter((x) => !exists(x.code));
  const options =
    f.kind === 'Jurisdiction'
      ? COUNTRIES.filter((x) => x.code === 'NG' || !exists(x.code)).map((x) => ({ value: x.code, label: x.name }))
      : f.kind === 'Counterparty'
        ? BANKS.filter((b) => !exists(b.bic)).map((b) => ({ value: b.bic, label: b.name, meta: `${b.bic} · ${b.city}` }))
        : joint
          ? []
          : free(SOURCES[f.kind]).map((x) => ({ value: x.code, label: f.kind === 'Currency settlement' ? `${x.code} · ${x.name}` : x.name }));
  const setJoint = (constituents) => set(c ? { constituents } : { constituents, code: constituents.join('+'), name: constituents.length ? `${constituents.join(' and ')}` : '' });
  const build = () => {
    if (!check()) return null;
    const data = {
      code: f.code,
      name: f.name.trim(),
      kind: f.kind,
      timezone: f.timezone,
      weekend: joint ? 'Sat–Sun' : f.weekend,
      includes: joint ? [] : f.includes,
      constituents: joint ? f.constituents : undefined,
      hours: f.kind === 'Bank / branch' ? [f.open, f.close] : undefined,
      shared: own ? false : f.shared,
    };
    const list = (x) => (x ?? []).join(', ') || '—';
    const line = (label, value, was) => [label, value, c && was !== value ? was : undefined];
    return {
      kind: 'calendar',
      label: c ? `Edit ${c.code}` : `Add ${f.code} calendar`,
      calendars: [f.code],
      target: c ? `cal:${c.code}` : `calnew:${f.code}`,
      before: c ? `v${c.version}` : '—',
      after: c ? `v${c.version + 1}` : 'Active, v1',
      reason: f.reason.trim(),
      lines: [
        ['Calendar', f.code],
        ['Type', KINDS[f.kind]],
        line('Name', data.name, c?.name),
        line('Time zone', data.timezone, c?.timezone),
        ...(joint ? [line('Open only when all of these are open', list(data.constituents), list(c?.constituents))] : [line('Weekend', data.weekend, c?.weekend), line('Also closed on the holidays of', list(data.includes), list(c?.includes))]),
        ...(data.hours ? [line('Banking hours', data.hours.map(fTime).join(' – '), c?.hours?.map(fTime).join(' – '))] : []),
        line('Who uses it', data.shared ? 'Shared by every bank' : 'This bank only', c && (c.shared ? 'Shared by every bank' : 'This bank only')),
      ],
      data,
    };
  };
  return (
    <CalForm title={c ? 'Edit Calendar' : 'Add Calendar'} fallback={calPath.home()} after={calPath.home()} build={build}>
      <FormSection row={1} col={1} title="Calendar" fold={false}>
        <SelectField label="Calendar Type" required disabled={Boolean(c)} options={Object.entries(KINDS).map(([value, label]) => ({ value, label }))} value={f.kind} onChange={(e) => set({ ...EMPTY, kind: e.target.value, shared: !['Bank / branch', 'Counterparty'].includes(e.target.value), reason: f.reason })} />
        {c ? (
          <TextField label="Code" readOnly value={f.code} />
        ) : joint ? (
          <TextField label="Code" readOnly value={f.code} placeholder="Set from your choice" />
        ) : (
          <SearchSelectField label={SUBJECT[f.kind]} required options={options} value={f.subject} error={err('subject')} onChange={(v) => set(fill(f.kind, v))} />
        )}
        {!c && f.kind === 'Jurisdiction' && f.subject === 'NG' && <SelectField label="State" options={free(STATES).map((x) => ({ value: x.code, label: x.name }))} value={f.state} onChange={(e) => set(fill(f.kind, 'NG', e.target.value))} />}
        {!c && !joint && <TextField label="Code" readOnly value={f.code} placeholder="Set from your choice" />}
        <TextField label="Name" required value={f.name} error={err('name')} onChange={(e) => set({ name: e.target.value })} />
        <SelectField label="Time Zone" options={TIMEZONES} value={f.timezone} onChange={(e) => set({ timezone: e.target.value })} />
        {!joint && <SelectField label="Weekend" options={WEEKEND_OPTIONS} value={f.weekend} onChange={(e) => set({ weekend: e.target.value })} />}
        {f.kind === 'Bank / branch' && (
          <>
            <TextField label="Banking Hours From" type="time" value={f.open} onChange={(e) => set({ open: e.target.value })} />
            <TextField label="Banking Hours To" type="time" value={f.close} onChange={(e) => set({ close: e.target.value })} />
          </>
        )}
      </FormSection>
      <FormSection row={1} col={2} title="Holidays and use" fold={false}>
        {joint ? (
          <TickList label="Open Only When All of These Are Open" required options={s.calendars.filter((x) => x.status === 'Active' && x.kind !== 'Joint')} value={f.constituents} error={err('constituents')} onChange={setJoint} />
        ) : (
          <TickList label="Also Closed on the Holidays of" options={s.calendars.filter((x) => x.status === 'Active' && x.kind !== 'Joint' && x.code !== f.code)} value={f.includes} onChange={(includes) => set({ includes })} />
        )}
        {!own && (
          <div className="form-section__full">
            <Choice
              label="Who Uses It"
              value={f.shared ? 'ALL' : 'OWN'}
              onChange={(v) => set({ shared: v === 'ALL' })}
              options={[
                { value: 'ALL', label: 'Shared by every bank' },
                { value: 'OWN', label: 'This bank only' },
              ]}
            />
          </div>
        )}
        <Reason value={f.reason} error={err('reason')} onChange={(e) => set({ reason: e.target.value })} />
      </FormSection>
    </CalForm>
  );
}

/* ---------- calendars: retire ---------- */
export function RetirePage() {
  const s = useCal();
  const { code } = useParams();
  const c = calOf(s, decodeURIComponent(code));
  const { f, set, err, check } = useForm({ reason: 'No longer used' }, (x) => ({ reason: need(x.reason, 'Say why.') }));
  if (!c) return <NotFound title="Retire Calendar" what="Calendar" />;
  if (waiting(s, `cal:${c.code}`)) return <Blocked title="Retire Calendar" back={calPath.view(c.code)} />;
  const part = partOf(s, c.code);
  const build = () =>
    check() && { kind: 'retire', label: `Retire ${c.code}`, calendars: [c.code], target: `cal:${c.code}`, before: 'Active', after: 'Retired', reason: f.reason.trim(), lines: [['Calendar', `${c.code} · ${c.name}`], ['Status', 'Retired', 'Active'], ['Part of', part.map((x) => x.code).join(', ') || '—']], data: { code: c.code } };
  return (
    <CalForm title="Retire Calendar" fallback={calPath.view(c.code)} after={calPath.view(c.code)} build={build}>
      <FormSection row={1} col={1} title="Calendar" fold={false}>
        <Summary rows={[['Calendar', c.code], ['Name', c.name], ['Type', KINDS[c.kind]], ['Version', `v${c.version}`]]} />
        {part.length > 0 && (
          <p className="fcl-warn form-section__full">
            <AlertTriangle size={15} />
            <span>{`${c.code} is part of ${part.map((x) => x.code).join(', ')}.`}</span>
          </p>
        )}
      </FormSection>
      <FormSection row={1} col={2} title="Reason" fold={false}>
        <Reason value={f.reason} error={err('reason')} onChange={(e) => set({ reason: e.target.value })} />
      </FormSection>
    </CalForm>
  );
}

/* ---------- rules: add, edit, end ---------- */
export function RuleFormPage() {
  const s = useCal();
  const { code: raw, id } = useParams();
  const [params] = useSearchParams();
  const code = decodeURIComponent(raw);
  const c = calOf(s, code);
  const r = id ? s.rules.find((x) => x.id === id && x.calendar === code) : null;
  if (!c || (id && !r)) return <NotFound title="Holiday Rule" what={c ? 'Rule' : 'Calendar'} />;
  if (r && waiting(s, `rule:${r.id}`)) return <Blocked title="Holiday Rule" back={calPath.view(code, 'rules')} />;
  return <RuleForm key={id ?? 'add'} s={s} c={c} r={r} end={params.get('end') === '1'} />;
}
function RuleForm({ s, c, r, end }) {
  const g = r?.gen ?? { type: 'fixed', d: 20, m: 8 };
  const { f, set, err, check } = useForm(
    {
      name: r?.name ?? 'Isese Day',
      type: g.type,
      d: String(g.d ?? 1),
      m: String(g.m ?? 1),
      n: String(g.n ?? 1),
      wd: String(g.wd ?? 1),
      off: String(g.off ?? -2),
      event: g.event ?? 'Eid-el-Fitr',
      observance: r?.observance ?? 'None',
      from: String(r?.from ?? 2023),
      to: r?.to ? String(r.to) : end ? String(yearOf(s.businessDate)) : '',
      reason: r ? (end ? 'No longer a holiday' : 'Correct the rule') : 'Declared yearly since 2023',
    },
    (x) => ({
      name: need(x.name, 'Enter the holiday name.'),
      to: x.to && Number(x.to) < Number(x.from) ? 'The last year must be on or after the first.' : null,
      reason: need(x.reason, 'Say why.'),
    })
  );
  const gen = f.type === 'fixed' ? { type: 'fixed', d: Number(f.d), m: Number(f.m) } : f.type === 'nth' ? { type: 'nth', n: Number(f.n), wd: Number(f.wd), m: Number(f.m) } : f.type === 'easter' ? { type: 'easter', off: Number(f.off) || 0 } : { type: 'lunar', event: f.event };
  const rule = { ...(r ?? {}), id: r?.id ?? 'new', calendar: c.code, name: f.name.trim(), gen, observance: f.observance, from: Number(f.from) || 0, to: f.to ? Number(f.to) : undefined };
  const dates = [2027, 2028, 2029].map((y) => ({ y, d: ruleDates([rule], y)[0] }));
  const build = () => {
    if (!check()) return null;
    const what = describeRule(rule);
    const obs = (v) => OBSERVANCE.find((o) => o.value === v)?.label;
    const span = (x) => `${x.from} – ${x.to ?? 'now'}`;
    const line = (label, value, was) => [label, value, r && was !== value ? was : undefined];
    return {
      kind: 'rule',
      label: `${r ? (end ? 'End' : 'Edit') : 'Add'} rule ${rule.name} on ${c.code}`,
      calendars: [c.code],
      target: r ? `rule:${r.id}` : `rulenew:${c.code}:${rule.name}`,
      before: r ? `${describeRule(r)}, ${span(r)}` : '—',
      after: `${what}, ${span(rule)}`,
      reason: f.reason.trim(),
      lines: [['Calendar', c.code], line('Holiday', rule.name, r?.name), line('Date', what, r && describeRule(r)), line('If it falls on a weekend', obs(rule.observance), r && obs(r.observance)), line('Applies', span(rule), r && span(r))],
      data: rule,
    };
  };
  const months = MONTHS.map((label, i) => ({ value: String(i + 1), label }));
  return (
    <CalForm title={r ? (end ? 'End Rule' : 'Edit Rule') : 'Add Rule'} fallback={calPath.view(c.code, 'rules')} after={calPath.view(c.code, 'rules')} build={build}>
      <FormSection row={1} col={1} title="Rule" fold={false}>
        <TextField label="Calendar" readOnly value={c.code} />
        <TextField label="Holiday Name" required value={f.name} error={err('name')} onChange={(e) => set({ name: e.target.value })} />
        <SelectField label="How the Date Is Found" required options={RULE_TYPES} value={f.type} onChange={(e) => set({ type: e.target.value })} />
        {f.type === 'fixed' && <SelectField label="Day" options={Array.from({ length: 31 }, (_, i) => String(i + 1))} value={f.d} onChange={(e) => set({ d: e.target.value })} />}
        {f.type === 'nth' && (
          <>
            <SelectField label="Which" options={NTH} value={f.n} onChange={(e) => set({ n: e.target.value })} />
            <SelectField label="Weekday" options={DAYS.map((label, i) => ({ value: String(i), label }))} value={f.wd} onChange={(e) => set({ wd: e.target.value })} />
          </>
        )}
        {['fixed', 'nth'].includes(f.type) && <SelectField label="Month" options={months} value={f.m} onChange={(e) => set({ m: e.target.value })} />}
        {f.type === 'easter' && <TextField label="Days From Easter Sunday" type="number" value={f.off} onChange={(e) => set({ off: e.target.value })} />}
        {f.type === 'lunar' && <SelectField label="Event" options={Object.keys(LUNAR)} value={f.event} onChange={(e) => set({ event: e.target.value })} />}
        <SelectField label="If It Falls on a Weekend" options={OBSERVANCE} value={f.observance} onChange={(e) => set({ observance: e.target.value })} />
        <TextField label="From Year" type="number" value={f.from} onChange={(e) => set({ from: e.target.value })} />
        <TextField label="Until Year" type="number" value={f.to} error={err('to')} onChange={(e) => set({ to: e.target.value })} />
        <Reason value={f.reason} error={err('reason')} onChange={(e) => set({ reason: e.target.value })} />
      </FormSection>
      <FormSection row={1} col={2} title="What It Makes" fold={false}>
        <Aside title="What it makes">
          <ul className="fcl-makes">
            {dates.map(({ y, d }) => (
              <li key={y}>
                <b>{y}</b>
                <span>{d ? fWeek(d.date) : 'No date'}</span>
                {d && <CalStatus status={d.status} />}
                {d && <small>{d.why}</small>}
              </li>
            ))}
          </ul>
        </Aside>
      </FormSection>
    </CalForm>
  );
}

/* ---------- load holidays for a year ---------- */
export function LoadYearPage() {
  const s = useCal();
  const { code } = useParams();
  const c = calOf(s, decodeURIComponent(code));
  const year = yearOf(c?.loadedTo ?? '2026-12-31') + 1;
  const { f, set, err, check } = useForm({ year: String(year), reason: `Load holidays for ${year}` }, (x) => ({ reason: need(x.reason, 'Say why.') }));
  const rows = useMemo(() => (c ? ruleDates(s.rules.filter((r) => r.calendar === c.code), year).map((r) => ({ ...r, id: `${r.date}-${r.name}` })) : []), [s.rules, c, year]);
  if (!c) return <NotFound title="Load Holidays for a Year" what="Calendar" />;
  if (waiting(s, `cal:${c.code}`)) return <Blocked title="Load Holidays for a Year" back={calPath.view(c.code)} />;
  const build = () =>
    check() && { kind: 'load-year', label: `Load ${year} holidays on ${c.code}`, calendars: [c.code], target: `cal:${c.code}`, before: `Loaded to ${fDay(c.loadedTo)}`, after: `Loaded to 31 Dec ${year}, ${rows.length} holidays`, reason: f.reason.trim(), lines: [['Calendar', c.code], ['Year', String(year)], ['Loaded to', `31 Dec ${year}`, fDay(c.loadedTo)], ['Holidays', rows.map((r) => `${fDay(r.date)} ${r.name}${r.status === 'Provisional' ? ' (provisional)' : ''}`).join('; ')]], data: { code: c.code, year } };
  return (
    <CalForm title="Load Holidays for a Year" fallback={calPath.view(c.code)} after={calPath.view(c.code)} build={build} disabled={!rows.length}>
      <FormSection row={1} title="Year" fold={false} stacked>
        <TextField label="Calendar" readOnly value={`${c.code} · ${c.name}`} />
        <SelectField
          label="Year"
          required
          options={[
            { value: String(year), label: String(year) },
            { value: String(year + 1), label: `${year + 1} (load ${year} first)`, disabled: true },
          ]}
          value={f.year}
          onChange={(e) => set({ year: e.target.value })}
        />
        <Reason value={f.reason} error={err('reason')} onChange={(e) => set({ reason: e.target.value })} />
        <div className="form-section__full">
          <DataTable
            pageSize={100}
            pageSizes={[100]}
            rows={rows}
            empty={<EmptyState icon={SearchX} title="Nothing to make" description="Add holiday rules to this calendar, or import from the feed." />}
            columns={[
              { key: 'date', header: 'Date', render: (r) => fWeek(r.date) },
              { key: 'name', header: 'Holiday', render: (r) => <span className="fcl-tags">{r.name}{r.halfDay && <StatusPill tone="blue" label="Half-day" />}</span> },
              { key: 'status', header: 'Status', render: (r) => <CalStatus status={r.status} /> },
              { key: 'why', header: 'Why this date' },
            ]}
          />
        </div>
      </FormSection>
    </CalForm>
  );
}

/* ---------- places: add, change calendar ---------- */
const BY_COUNTRY = { US: 'US', GB: 'GB', DE: 'EUR', FR: 'EUR', NL: 'EUR', NG: 'NG', CN: 'CNY' };
const PLACE_OPTIONS = [...BRANCHES.map((b) => ({ value: b.code, label: b.name, meta: b.code })), ...BANKS.map((b) => ({ value: `${b.bic}XXX`, label: `${b.name}, ${b.city}`, meta: `${b.bic}XXX` }))];
export function PlaceFormPage() {
  const s = useCal();
  const { id } = useParams();
  const p = id ? s.places.find((x) => x.place === decodeURIComponent(id)) : null;
  if (id && !p) return <NotFound title="Place" what="Place" />;
  if (p && waiting(s, `place:${p.place}`)) return <Blocked title="Change Calendar" back={calPath.home('places')} />;
  return <PlaceForm key={id ?? 'add'} s={s} p={p} />;
}
function PlaceForm({ s, p }) {
  const governs = s.calendars.filter((c) => c.status === 'Active' && ['Bank / branch', 'Counterparty', 'Jurisdiction', 'Currency settlement'].includes(c.kind));
  // the bank's own calendar if there is one; otherwise by country
  const suggest = (place) => {
    const own = governs.find((c) => c.code === place || c.code === place.slice(0, 8));
    if (own) return own.code;
    const bank = BANKS.find((b) => place.startsWith(b.bic));
    const code = BRANCHES.some((b) => b.code === place) ? 'PTB' : BY_COUNTRY[bank?.country];
    return governs.some((c) => c.code === code) ? code : '';
  };
  const { f, set, err, check } = useForm(p ? { place: p.place, calendar: p.calendar, reason: 'Correct the governing calendar' } : { place: 'SCBLGB2LXXX', calendar: 'GB', reason: 'New nominated bank' }, (x) => ({
    place: p ? null : !x.place ? 'Choose the bank or branch.' : s.places.some((k) => k.place === x.place || (x.place.endsWith('XXX') && k.place === x.place.slice(0, 8))) ? 'That place is already set up.' : null,
    calendar: need(x.calendar, 'Choose the calendar.'),
    reason: need(x.reason, 'Say why.'),
  }));
  const name = p?.name ?? PLACE_OPTIONS.find((o) => o.value === f.place)?.label ?? f.place;
  const build = () =>
    check() && { kind: 'binding', label: p ? `Change calendar of ${p.place}` : `Add place ${f.place}`, calendars: [f.calendar], target: `place:${f.place}`, before: p?.calendar ?? '—', after: f.calendar, reason: f.reason.trim(), lines: [['Place', f.place], ['Bank or branch', name], ['Calendar that governs it', f.calendar, p && p.calendar !== f.calendar ? p.calendar : undefined]], data: { place: f.place, name, calendar: f.calendar } };
  return (
    <CalForm title={p ? 'Change Calendar' : 'Add Place'} fallback={calPath.home('places')} after={calPath.home('places')} build={build}>
      <FormSection row={1} col={1} title="Place" fold={false}>
        {p ? <Summary rows={[['Place', p.place], ['Bank or branch', p.name]]} /> : <SearchSelectField label="Bank or Branch" required searchPlaceholder="Name, BIC or branch" options={PLACE_OPTIONS} value={f.place} error={err('place')} onChange={(place) => set({ place, calendar: suggest(place) })} />}
        <SelectField label="Calendar That Governs It" required options={governs.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))} value={f.calendar} error={err('calendar')} onChange={(e) => set({ calendar: e.target.value })} />
      </FormSection>
      <FormSection row={1} col={2} title="Reason" fold={false}>
        <Reason value={f.reason} error={err('reason')} onChange={(e) => set({ reason: e.target.value })} />
      </FormSection>
    </CalForm>
  );
}

/* ---------- periods: lock ---------- */
export function LockPage() {
  const s = useCal();
  const { id } = useParams();
  const p = s.periods.find((x) => x.id === id);
  const { f, set, err, check } = useForm({ done: true, reason: 'Period-end review is complete' }, (x) => ({ done: x.done ? null : 'Tick that the period-end review is complete.', reason: need(x.reason, 'Say why.') }));
  const back = calPath.home('periods', 'periods');
  if (!p) return <NotFound title="Lock Period" what="Period" />;
  if (waiting(s, `per:${p.id}`) || p.status !== 'Closed' || p.kind === 'Day') return <Blocked title="Lock Period" back={back} />;
  const build = () =>
    check() && { kind: 'lock', label: `Lock ${p.label}`, calendars: [], target: `per:${p.id}`, before: p.status, after: 'Locked', queue: QUEUE.fin, reason: f.reason.trim(), lines: [['Period', p.label], ['Type', p.kind], ['From', fDay(p.start)], ['To', fDay(p.end)], ['Status', 'Locked', p.status], ['Period-end review', 'Complete: true-up, revaluation and prior-period adjustments reviewed']], data: { id: p.id } };
  return (
    <CalForm title="Lock Period" fallback={back} after={back} build={build}>
      <FormSection row={1} col={1} title="Period" fold={false}>
        <Summary rows={[['Period', p.label], ['Type', p.kind], ['From', fDay(p.start)], ['To', fDay(p.end)]]} />
        <div className="form-section__full">
          <Checkbox label="Period-end review is complete: true-up, revaluation and prior-period adjustments reviewed" checked={f.done} onChange={(e) => set({ done: e.target.checked })} />
          {err('done') && <p className="field__error">{err('done')}</p>}
        </div>
      </FormSection>
      <FormSection row={1} col={2} title="Reason" fold={false}>
        <Reason value={f.reason} error={err('reason')} onChange={(e) => set({ reason: e.target.value })} />
      </FormSection>
    </CalForm>
  );
}

/* ---------- bank policies: change ---------- */
export function PolicyPage() {
  const s = useCal();
  const { id } = useParams();
  const p = s.policies.find((x) => x.id === id);
  const { f, set, err, check } = useForm({ v: p?.options.find((o) => o !== p.v) ?? '', reason: 'Agreed with Finance' }, (x) => ({ v: x.v === p?.v ? 'Pick a different answer to change it.' : null, reason: need(x.reason, 'Say why.') }));
  const back = calPath.home('periods', 'policies');
  if (!p) return <NotFound title="Change Policy" what="Policy" />;
  if (waiting(s, `pol:${p.id}`)) return <Blocked title="Change Policy" back={back} />;
  const build = () => check() && { kind: 'policy', label: `Change policy: ${p.k}`, calendars: [], target: `pol:${p.id}`, before: p.v, after: f.v, queue: QUEUE.fin, reason: f.reason.trim(), lines: [['Question', p.k], ['This bank', f.v, p.v]], data: { id: p.id, v: f.v } };
  return (
    <CalForm title="Change Policy" fallback={back} after={back} build={build}>
      <FormSection row={1} col={1} title="Policy" fold={false}>
        <div className="form-section__full fcl-options" role="radiogroup" aria-label={p.k}>
          <b>{p.k}</b>
          {p.options.map((o, i) => (
            <button key={o} type="button" role="radio" aria-checked={f.v === o} className={f.v === o ? 'is-on' : undefined} onClick={() => set({ v: o })}>
              <i />
              <span>{o}</span>
              {o === p.v && <StatusPill tone="green" label="In use" />}
              {i === 0 && <StatusPill tone="purple" label="Design recommendation" />}
            </button>
          ))}
          {err('v') && <p className="field__error">{err('v')}</p>}
        </div>
      </FormSection>
      <FormSection row={1} col={2} title="Reason" fold={false}>
        <Reason value={f.reason} error={err('reason')} onChange={(e) => set({ reason: e.target.value })} />
      </FormSection>
    </CalForm>
  );
}
