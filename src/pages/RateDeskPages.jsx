import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertOctagon, AlertTriangle, Ban, CheckCircle2, CircleDot, Handshake, Hourglass, Info, MoreVertical } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import DataTable from '../components/DataTable.jsx';
import Drawer from '../components/Drawer.jsx';
import Dropdown from '../components/Dropdown.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import DatePicker from '../components/DatePicker.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { FieldGrid } from '../components/DetailSection.jsx';
import { useToast } from '../components/Toast.jsx';
import { TickList } from '../components/CalendarBits.jsx';
import { FixingDrawer, FixingPill, RateClock, ReviewPanel, RPill, Titled, Two } from '../components/RateBits.jsx';
import { ANSWER, BOARD_STATUS, EXC_CLASS, EXC_STATUS, EXC_TYPES, QUOTE_STATUS, SOURCE_STATE, fDay, fDuration, fMoney, fStamp, fVal, ratePath } from '../data/rates/config.js';
import { CONDITIONS, MAPPING, SEGMENTS, SOURCES, USD_CLOSE, absMin, allInstruments, boardInForce, getRate, instName, isDerived, nowStamp, quoteCurrencies, quoteRate, sourceName, sourceState, typeOf } from '../data/rates/engine.js';
import { rates, useRates } from '../data/rates/store.js';
import { useFixingParam } from './RateFixingPages.jsx';
import './RateEngine.css';

/* Static Data › Rate Engine › Sources, Board Rates & Quotes, History & Lookup, Exceptions (Blueprint §12.3–§13). */

const SOURCE_CARDS = SOURCES.filter((x) => x.key !== 'MANUAL');

/* ---------- §12.3 sources ---------- */
export function SourcesPage() {
  const s = useRates();
  const active = s.types.filter((t) => t.state === 'ACTIVE' && !isDerived(t));
  const insts = allInstruments(s, (t) => !isDerived(t));
  return (
    <div className="rte-page">
      <PageHeader title={<Titled title="Rate Sources" help="Where quotes come from. Each source has its own connector, its own instrument codes, and its own health." />} actions={<RateClock />} />
      <div className="rte-cards">
        {SOURCE_CARDS.map((x) => {
          const st = sourceState(s.cond[x.key]);
          const primary = active.filter((t) => t.sources[0] === x.key);
          const backup = active.filter((t) => t.sources.indexOf(x.key) > 0);
          return (
            <article key={x.key} className="rte-card">
              <header>
                <b>{x.name}</b>
                <RPill map={SOURCE_STATE} value={st} />
              </header>
              <p>{x.provides}</p>
              <dl>
                <dt>Primary for</dt>
                <dd>{primary.map((t) => t.key).join(', ') || '—'}</dd>
                <dt>Fallback or cross-check for</dt>
                <dd>{backup.map((t) => t.key).join(', ') || '—'}</dd>
              </dl>
              <label className="rte-demo">
                <span>Condition (demonstration)</span>
                <Dropdown value={s.cond[x.key]} options={CONDITIONS} onChange={(v) => rates.setCondition(x.key, v)} ariaLabel={`${x.name} condition`} />
              </label>
            </article>
          );
        })}
      </div>
      <Panel title={<Titled title="Instrument mapping" help="The code each source uses for each instrument; changes need approval." />} count={insts.length}>
        <DataTable
          rowKey="inst"
          pageSize={20}
          rows={insts.map((inst) => ({ inst }))}
          columns={[
            { key: 'inst', header: 'Egora instrument', render: (r) => <Two a={instName(s, r.inst)} b={r.inst} /> },
            ...SOURCE_CARDS.map((x) => ({
              key: x.key,
              header: x.key === 'CBN' ? 'Central Bank' : x.name,
              render: (r) => {
                const permitted = typeOf(s, r.inst).sources.includes(x.key);
                const code = MAPPING[r.inst]?.[x.key];
                return !permitted ? <span className="rte-muted">—</span> : code ? <span className="rte-mono">{code}</span> : <span className="rte-warn">(to be mapped)</span>;
              },
            })),
          ]}
        />
      </Panel>
      <Panel title="Collection log" count={Math.min(12, s.log.length)}>
        <DataTable
          rowKey="key"
          pageSize={12}
          rows={s.log.slice(0, 12).map((l, i) => ({ ...l, key: `${l.at}-${l.inst}-${i}` }))}
          empty="Nothing collected yet today"
          columns={[
            { key: 'at', header: 'Time', render: (l) => fStamp(l.at) },
            { key: 'inst', header: 'Instrument', render: (l) => <Two a={instName(s, l.inst)} b={l.inst} /> },
            { key: 'got', header: 'Quotes received', render: (l) => <span className={l.got === l.expected ? 'rte-ok' : 'rte-warn'}>{l.got} of {l.expected}</span> },
          ]}
        />
      </Panel>
    </div>
  );
}

/* ---------- §12.4 board rates and quotes ---------- */
// "Counterparty wants to": the two choices for the currency picked above it — "Buy GBP from us" / "Sell GBP to us"
const sidesFor = (ccy) => [
  { value: 'BUY', label: `Buy ${ccy} from us` },
  { value: 'SELL', label: `Sell ${ccy} to us` },
];
export function BoardRatesPage() {
  const s = useRates();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [ccy, setCcy] = useState('USD');
  const [side, setSide] = useState('BUY');
  const [segment, setSegment] = useState('Corporate');
  const [amount, setAmount] = useState('250000');
  const inForce = boardInForce(s);
  const market = getRate(s, USD_CLOSE, s.date);
  const rate = quoteRate(s, side, segment, ccy);
  const openId = params.get('version');
  const open = s.board.find((b) => b.id === openId);
  const run = (out, ok) => toast(out.error ?? ok);
  const now = absMin(nowStamp(s));

  return (
    <div className="rte-page">
      <PageHeader title="Board Rates & Quotes" actions={<RateClock />} />
      <div className="rte-split">
        <Panel title="Current board rate" actions={inForce && <span className="rte-muted">published {fStamp(inForce.effective)}</span>}>
          {inForce ? (
            <div className="rte-board">
              <p className="rte-mid">
                Mid <b>{fVal(inForce.mid)}</b> · from the market close <RPill map={ANSWER} value={inForce.basis.status} /> {fDay(inForce.basis.date)}
              </p>
              <table className="rte-mini">
                <thead>
                  <tr>
                    <th>Segment</th>
                    <th className="num">Margin</th>
                    <th className="num">We buy USD at</th>
                    <th className="num">We sell USD at</th>
                  </tr>
                </thead>
                <tbody>
                  {inForce.rows.map((r) => (
                    <tr key={r.segment}>
                      <td>{r.segment}</td>
                      <td className="num">{r.margin}%</td>
                      <td className="num">{fVal(r.buy)}</td>
                      <td className="num">{fVal(r.sell)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rte-muted">No board rate is in force.</p>
          )}
          <div className="rte-margins">
            {SEGMENTS.map((g) => (
              <TextField key={g} label={`${g} margin %`} type="number" step="any" value={s.margins[g]} onChange={(e) => rates.setMargin(g, e.target.value)} />
            ))}
          </div>
          <div className="rte-board__foot">
            <span>
              Latest market rate: <b>{fVal(market.value)}</b> ({ANSWER[market.status][0].toLowerCase()})
            </span>
            <Button block={false} onClick={() => run(rates.proposeBoard(), 'Proposed — not in force until approved')}>Propose a new board rate</Button>
          </div>
        </Panel>
        <Panel title="Quote for a transaction" actions={<span className="rte-muted">valid 5 minutes · used once</span>}>
          <div className="rte-form">
            <TickList single label="Currency" options={quoteCurrencies(s).map((c) => ({ code: c, name: c }))} value={[ccy]} onChange={([c]) => setCcy(c)} />
            <SelectField label="Counterparty wants to" value={side} options={sidesFor(ccy)} onChange={(e) => setSide(e.target.value)} />
            <div className="rte-form__row">
              <SelectField label="Segment" value={segment} options={SEGMENTS} onChange={(e) => setSegment(e.target.value)} />
              <TextField label={`Amount (${ccy})`} type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="rte-quote">
              <span>
                <small>Rate</small>
                <b>{fVal(rate)}</b>
              </span>
              <span>
                <small>NGN</small>
                <b>{rate && Number(amount) > 0 ? fMoney(Number(amount) * rate) : '—'}</b>
              </span>
            </div>
            <div className="rte-board__foot">
              <span />
              <Button block={false} onClick={() => run(rates.issueQuote({ side, segment, amount, ccy }), 'Quote issued — valid for 5 minutes')}>Issue quote</Button>
            </div>
          </div>
        </Panel>
      </div>
      <Panel title="Quotes issued" count={s.quotes.length}>
        <DataTable
          rowKey="ref"
          rows={s.quotes}
          empty="No quotes issued"
          columns={[
            { key: 'ref', header: 'Reference', render: (q) => <b className="rte-mono">{q.ref}</b> },
            { key: 'side', header: 'Side', render: (q) => `Counterparty ${q.side === 'BUY' ? 'buys' : 'sells'} ${q.ccy ?? 'USD'} · ${q.segment}` },
            { key: 'amount', header: 'Amount', align: 'right', render: (q) => `${q.ccy ?? 'USD'} ${fMoney(q.amount)}` },
            { key: 'rate', header: 'Rate', align: 'right', render: (q) => fVal(q.rate) },
            { key: 'issued', header: 'Issued', render: (q) => fStamp(q.issued) },
            { key: 'expires', header: 'Expires', render: (q) => (q.status === 'VALID' ? `${q.expires.slice(11)} · in ${fDuration(absMin(q.expires) - now)}` : q.expires.slice(11)) },
            { key: 'status', header: 'Status', render: (q) => <RPill map={QUOTE_STATUS} value={q.status} /> },
            { key: 'actions', header: <span className="sr-only">Actions</span>, width: 36, align: 'right', render: (q) => q.status === 'VALID' && <Menu label={`Actions for ${q.ref}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'Use on a deal', icon: Handshake, onClick: () => run(rates.useQuote(q.ref), `${q.ref} used on a deal`) }]} /> },
          ]}
        />
      </Panel>
      <Panel title="Board-rate versions" count={s.board.length}>
        <DataTable
          rows={s.board}
          onRowClick={(b) => setParams({ version: b.id })}
          columns={[
            { key: 'effective', header: 'Effective', render: (b) => <Two a={fStamp(b.effective)} b={b.id} /> },
            { key: 'mid', header: 'Mid', align: 'right', render: (b) => fVal(b.mid) },
            { key: 'margins', header: 'Margins', render: (b) => b.rows.map((r) => `${r.segment} ${r.margin}%`).join(' · ') },
            { key: 'proposedBy', header: 'Proposed by' },
            { key: 'status', header: 'Status', render: (b) => <StatusPill status={b.status} tone={BOARD_STATUS[b.status]} /> },
          ]}
        />
      </Panel>
      <Drawer open={Boolean(open)} onClose={() => setParams({})} className="rte-drawer" title={open ? `Board rate ${open.id}` : ''} subtitle={open ? `USD/NGN · proposed by ${open.proposedBy}` : ''} footer={<div className="rte-drawer__foot"><span /><Button variant="neutral" block={false} onClick={() => setParams({})}>Close</Button></div>}>
        {open && (
          <div className="rte-view">
            <div className="rte-view__status">
              <StatusPill status={open.status} tone={BOARD_STATUS[open.status]} />
            </div>
            <FieldGrid
              columns={3}
              fields={[
                ['Mid', <b>{fVal(open.mid)}</b>],
                ['Basis', <span><RPill map={ANSWER} value={open.basis.status} /> {fDay(open.basis.date)}</span>],
                ['Effective', fStamp(open.effective)],
              ]}
            />
            <table className="rte-mini">
              <thead>
                <tr>
                  <th>Segment</th>
                  <th className="num">Margin</th>
                  <th className="num">We buy USD at</th>
                  <th className="num">We sell USD at</th>
                </tr>
              </thead>
              <tbody>
                {open.rows.map((r) => (
                  <tr key={r.segment}>
                    <td>{r.segment}</td>
                    <td className="num">{r.margin}%</td>
                    <td className="num">{fVal(r.buy)}</td>
                    <td className="num">{fVal(r.sell)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {open.status === 'Pending approval' && <ReviewPanel s={s} by={open.proposedBy} ownText="You proposed this, so you cannot approve it." text="Approving puts this board rate in force; the current one is superseded." onApprove={() => run(rates.decideBoard(open.id, true), 'In force')} onReject={() => run(rates.decideBoard(open.id, false), 'Declined')} />}
          </div>
        )}
      </Drawer>
    </div>
  );
}

/* ---------- §12.5 history and lookup ---------- */
function Spark({ s, inst }) {
  const t = typeOf(s, inst);
  const pts = s.fixings.filter((f) => f.inst === inst && ['PUBLISHED', 'CARRIED'].includes(f.status)).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  if (!pts.length) return <p className="rte-muted">No fixings yet.</p>;
  const vs = pts.map((p) => p.value);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const h = (v) => (hi === lo ? 50 : 12 + ((v - lo) / (hi - lo)) * 88);
  return (
    <div className="rte-spark">
      <div className="rte-spark__bars">
        {pts.map((p) => (
          <span key={p.id} className={p.status === 'CARRIED' ? 'is-carried' : ''} style={{ height: `${h(p.value)}%` }} title={`${fDay(p.date)} · ${fVal(p.value, t.dp)}${p.status === 'CARRIED' ? ' (carried)' : ''}`} />
        ))}
      </div>
      <div className="rte-spark__foot">
        <span>low {fVal(lo, t.dp)}</span>
        <span>high {fVal(hi, t.dp)}</span>
      </div>
    </div>
  );
}
export function HistoryPage() {
  const s = useRates();
  const [params, setParams] = useSearchParams();
  const insts = allInstruments(s);
  const inst = insts.includes(params.get('inst')) ? params.get('inst') : 'IR.NIBOR:3M';
  const [date, setDate] = useState(s.date);
  const [fixingId, openFixing, closeFixing] = useFixingParam();
  const t = typeOf(s, inst);
  const answer = getRate(s, inst, date || s.date);
  const rows = useMemo(() => s.fixings.filter((f) => f.inst === inst && f.status !== 'EXPECTED').sort((a, b) => b.date.localeCompare(a.date) || b.version - a.version).slice(0, 30), [s, inst]);
  return (
    <div className="rte-page">
      <PageHeader
        title={<Titled title="History & Lookup" help="Every fixing ever made, including superseded versions — and the answer a module would get for any date." />}
        actions={
          <>
            <RateClock />
            <div className="rte-inst">
              <Dropdown value={inst} searchable options={insts.map((i) => ({ value: i, label: `${instName(s, i)} (${i})` }))} onChange={(v) => setParams({ inst: v })} ariaLabel="Instrument" />
            </div>
          </>
        }
      />
      <div className="rte-split">
        <Panel title={`${instName(s, inst)} · ${t.unit} · last 14 fixings`}>
          <Spark s={s} inst={inst} />
        </Panel>
        <Panel title={<Titled title="What would a module get?" help="The service never answers with a bare number. Accruals accepts only FINAL on a reset date; a screen showing an indicative equivalent may accept PREVIOUS." />}>
          <div className="rte-lookup">
            <label className="rte-lookup__date">
              <span>Rate for</span>
              <DatePicker value={date} onChange={(e) => setDate(e?.target ? e.target.value : e)} ariaLabel="Date" />
            </label>
            <div className="rte-answer">
              <span className="rte-big">
                {fVal(answer.value, t.dp)} <small>{t.unit}</small>
              </span>
              <RPill map={ANSWER} value={answer.status} />
            </div>
            <p className="rte-muted">{answer.text}</p>
          </div>
        </Panel>
      </div>
      <Panel title={<Titled title="Fixings" help="Superseded versions are kept." />} count={rows.length}>
        <DataTable
          rows={rows}
          pageSize={15}
          onRowClick={(f) => openFixing(f.id)}
          rowClass={(f) => (f.status === 'SUPERSEDED' ? 'rte-struck' : '')}
          columns={[
            { key: 'date', header: 'Date', render: (f) => fDay(f.date) },
            { key: 'version', header: 'Version', render: (f) => `v${f.version}` },
            { key: 'status', header: 'Status', render: (f) => <FixingPill f={f} /> },
            { key: 'value', header: 'Value', align: 'right', render: (f) => <span className="rte-val">{fVal(f.value, t.dp)}</span> },
            { key: 'src', header: 'Source', render: (f) => f.src ?? '—' },
            { key: 'publishedAt', header: 'Published', render: (f) => (f.publishedAt ? fStamp(f.publishedAt) : '—') },
            { key: 'by', header: 'By', render: (f) => f.by ?? '—' },
          ]}
        />
      </Panel>
      <FixingDrawer id={fixingId} onClose={closeFixing} />
    </div>
  );
}

/* ---------- §13 exceptions ---------- */
const subjectName = (s, x) => (SOURCES.some((y) => y.key === x) ? sourceName(x) : instName(s, x));
const GUIDE = {
  RATE_FIXING_MISSED: ['Check the sources.', 'When one recovers, open the fixing and choose Collect again.', 'If none will recover in time, enter a manual fixing with evidence.'],
  MISSED_CARRIED: ['Collect again when a source recovers.', 'The carried value stands meanwhile.'],
  RATE_SOURCE_DISCREPANCY: ['Open the fixing and compare the quotes.', 'If a source is wrong, reject and collect again once it is corrected.', 'If the market moved, approve.'],
  RATE_TOLERANCE_BREACH: ['Confirm the move is real against a second source.', 'Approve, or reject and collect again.'],
  RATE_CHECK_FAILED: ['See which sources returned no valid quote.', 'Collect again, or approve on the evidence.'],
  RATE_SOURCE_DOWN: ['Check the connector.', 'Fixings will fall back meanwhile.'],
  RATE_CORRECTED: ['Read the old and new values and what was affected.', 'Acknowledge.'],
  RATE_STALE: ['Propose a new board rate, or collect the carried rate again.'],
  RATE_MAPPING_MISSING: ['Add the source’s code for the instrument.'],
};
const CLASS_ICON = { BLOCKING: AlertOctagon, WARNING: AlertTriangle, INFO: Info };
const ageOf = (s, e) => (e.status === 'RESOLVED' ? null : absMin(nowStamp(s)) - absMin(e.at));
const STATUS_FILTER = [
  { value: 'open', label: 'Open' },
  { value: 'ACKNOWLEDGED', label: 'Acknowledged' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'all', label: 'All' },
];

export function ExceptionsPage() {
  const s = useRates();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState('open');
  const [cls, setCls] = useState(ALL);
  const [type, setType] = useState(ALL);
  const [subject, setSubject] = useState(ALL);
  const [day, setDay] = useState('');
  const [q, setQ] = useState('');
  const [note, setNote] = useState('');
  const openId = params.get('exception');
  const e = s.exceptions.find((x) => x.id === openId);
  const pendingFix = (x) => x.fixingId && s.fixings.find((f) => f.id === x.fixingId)?.status === 'PENDING_APPROVAL';

  const tiles = [
    ['Open', s.exceptions.filter((x) => x.status !== 'RESOLVED').length, CircleDot, 'amber'],
    ['Blocking', s.exceptions.filter((x) => x.status !== 'RESOLVED' && x.cls === 'BLOCKING').length, AlertOctagon, 'red'],
    ['Waiting for review', s.exceptions.filter((x) => x.status !== 'RESOLVED' && pendingFix(x)).length, Hourglass, 'blue'],
    ['Resolved today', s.exceptions.filter((x) => x.status === 'RESOLVED' && x.history.at(-1)?.at.slice(0, 10) === s.date).length, CheckCircle2, 'green'],
  ];
  const rows = s.exceptions
    .filter((x) => (status === 'all' ? true : status === 'open' ? x.status !== 'RESOLVED' : x.status === status))
    .filter((x) => !q.trim() || [x.id, x.type, x.subject, subjectName(s, x.subject), x.message].some((v) => v.toLowerCase().includes(q.trim().toLowerCase())))
    .filter((x) => (cls === ALL || x.cls === cls) && (type === ALL || x.type === type) && (subject === ALL || x.subject === subject) && (!day || x.date === day))
    .sort((a, b) => (b.cls === 'BLOCKING') - (a.cls === 'BLOCKING') || a.at.localeCompare(b.at));
  const subjects = [...new Set(s.exceptions.map((x) => x.subject))];
  const run = (out, ok) => toast(out.error ?? ok);
  const guide = e ? GUIDE[e.type === 'RATE_FIXING_MISSED' && e.carried ? 'MISSED_CARRIED' : e.type] : [];
  const isSource = e && SOURCES.some((y) => y.key === e.subject);

  return (
    <div className="rte-page">
      <PageHeader title={<Titled title="Exceptions" help="What went wrong with a rate, and whether anything is blocked because of it." />} actions={<RateClock />} />
      <div className="rte-tiles rte-tiles--4">
        {tiles.map(([label, n, Icon, tone]) => (
          <div key={label} className={`rte-tile rte-tile--${tone}${label === 'Blocking' && n > 0 ? ' is-alert' : ''}`}>
            <span className="rte-tile__icon"><Icon size={16} /></span>
            <span>
              <small>{label}</small>
              <b>{n}</b>
            </span>
          </div>
        ))}
      </div>
      <Panel title="Exceptions" count={rows.length}>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search exceptions…"
          filters={[
            { key: 'status', label: 'Status', value: status, allLabel: null, options: STATUS_FILTER, onChange: setStatus },
            { key: 'cls', label: 'Class', value: cls, options: Object.entries(EXC_CLASS).map(([value, [label]]) => ({ value, label })), onChange: setCls },
            { key: 'type', label: 'Type', value: type, options: Object.keys(EXC_TYPES), onChange: setType },
            { key: 'subject', label: 'Rate or source', value: subject, options: subjects.map((x) => ({ value: x, label: subjectName(s, x) })), onChange: setSubject },
          ]}
          extra={<div className="rte-datefilter"><DatePicker value={day} onChange={(v) => setDay(v?.target ? v.target.value : v)} ariaLabel="Date" placeholder="Date" /></div>}
          extraActive={Boolean(day)}
          onClearExtra={() => setDay('')}
        />
        <DataTable
          rows={rows}
          pageSize={15}
          onRowClick={(x) => setParams({ exception: x.id })}
          empty={<EmptyState icon={CheckCircle2} title="No exceptions" description="Every rate fixed as its rate type expects." />}
          columns={[
            { key: 'type', header: 'Exception', render: (x) => <Two a={x.type} b={x.id} /> },
            { key: 'cls', header: 'Class', render: (x) => <RPill map={EXC_CLASS} value={x.cls} /> },
            { key: 'subject', header: 'Rate or source', render: (x) => <Two a={subjectName(s, x.subject)} b={x.subject} /> },
            { key: 'at', header: 'Raised', render: (x) => fStamp(x.at) },
            { key: 'message', header: 'What happened', wrap: true, render: (x) => <span className="rte-clip">{x.message}</span> },
            { key: 'blocks', header: 'What it blocks', wrap: true, render: (x) => <span className="rte-clip">{x.blocks}</span> },
            {
              key: 'age',
              header: 'Age',
              render: (x) => {
                const a = ageOf(s, x);
                const limit = EXC_TYPES[x.type]?.age;
                return a == null ? '—' : <span className={limit != null && a > limit ? 'rte-bad' : ''}>{fDuration(a)}</span>;
              },
            },
            { key: 'status', header: 'Status', render: (x) => <RPill map={EXC_STATUS} value={x.status} /> },
          ]}
        />
      </Panel>
      <Drawer
        open={Boolean(e)}
        onClose={() => setParams({})}
        className="rte-drawer"
        title={e ? EXC_TYPES[e.type]?.label ?? e.type : ''}
        subtitle={e ? `${e.type} · ${e.id}` : ''}
        footer={
          e && (
            <div className="rte-drawer__foot">
              <span />
              {e.status === 'OPEN' && <Button variant="outline" block={false} onClick={() => run(rates.acknowledge(e.id), 'Acknowledged')}>Acknowledge</Button>}
              {e.status !== 'RESOLVED' && e.owner !== s.user && <Button variant="outline" block={false} onClick={() => run(rates.own(e.id), 'You own this exception')}>Take ownership</Button>}
              <Button variant="neutral" block={false} onClick={() => setParams({})}>Close</Button>
            </div>
          )
        }
      >
        {e && (
          <div className="rte-view rte-xv">
            <section className={`rte-xv__hero rte-xv--${e.cls.toLowerCase()}`}>
              <span className="rte-xv__icon">{(() => { const I = CLASS_ICON[e.cls] ?? Info; return <I size={18} />; })()}</span>
              <div className="rte-xv__lead">
                <div className="rte-pillrow">
                  <RPill map={EXC_CLASS} value={e.cls} />
                  <RPill map={EXC_STATUS} value={e.status} />
                </div>
                <p>{e.message}</p>
                {e.detail && <small>{e.detail}</small>}
              </div>
            </section>

            <dl className="rte-xv__facts">
              <div><dt>Rate or source</dt><dd>{subjectName(s, e.subject)}<small>{e.subject}</small></dd></div>
              <div><dt>Raised</dt><dd>{fStamp(e.at)}<small>by the service</small></dd></div>
              <div>
                <dt>Age</dt>
                <dd className={(() => { const a = ageOf(s, e); const l = EXC_TYPES[e.type]?.age; return a != null && l != null && a > l ? 'rte-bad' : ''; })()}>
                  {ageOf(s, e) == null ? 'Closed' : fDuration(ageOf(s, e))}
                  <small>{e.status === 'RESOLVED' ? `resolved ${e.history.at(-1).at.slice(11, 16)}` : EXC_TYPES[e.type]?.age != null ? `limit ${fDuration(EXC_TYPES[e.type].age)}` : 'no limit'}</small>
                </dd>
              </div>
              <div><dt>Owner</dt><dd>{e.owner ?? 'Unassigned'}<small>{e.status === 'RESOLVED' ? (e.owner ? 'owned it' : 'nobody took it') : e.owner ? 'working on it' : 'nobody yet'}</small></dd></div>
            </dl>

            <section className="rte-xv__block">
              <span className="rte-xv__bicon"><Ban size={15} /></span>
              <div>
                <h4>What it blocks</h4>
                <p>{e.blocks}</p>
              </div>
            </section>

            {e.resolution && (
              <section className="rte-xv__block rte-xv__block--done">
                <span className="rte-xv__bicon"><CheckCircle2 size={15} /></span>
                <div>
                  <h4>Resolution</h4>
                  <p>{e.resolution}</p>
                </div>
              </section>
            )}

            {e.status !== 'RESOLVED' && (
              <section className="rte-xv__sec">
                <h4>What to do next</h4>
                <ol className="rte-xv__steps">
                  {guide?.map((g, i) => (
                    <li key={g}><span>{i + 1}</span>{g}</li>
                  ))}
                </ol>
                {(e.fixingId || isSource || e.type === 'RATE_FIXING_MISSED') && (
                  <div className="rte-pillrow">
                    {e.fixingId && <Button variant="outline" block={false} className="rte-btn-sm" onClick={() => navigate(ratePath.fixing(e.fixingId))}>Open the fixing</Button>}
                    {(isSource || e.type === 'RATE_FIXING_MISSED') && <Button variant="outline" block={false} className="rte-btn-sm" onClick={() => navigate(ratePath.sources())}>Open sources</Button>}
                  </div>
                )}
              </section>
            )}

            <section className="rte-xv__sec">
              <h4>History <span className="rte-xv__count">{e.history.length}</span></h4>
              <ol className="rte-xv__time">
                {[...e.history].reverse().map((h, i) => (
                  <li key={i}>
                    <span className="rte-xv__dot" />
                    <div>
                      <b>{h.what}</b>
                      <small>{h.by === 'the service' ? 'The service' : h.by} · {fStamp(h.at)}</small>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="rte-xv__note">
                <TextField value={note} placeholder="Write a note for the record…" aria-label="Note" onChange={(x) => setNote(x.target.value)} onKeyDown={(k) => { if (k.key === 'Enter' && note.trim()) { const out = rates.note(e.id, note); toast(out.error ?? 'Note added'); if (!out.error) setNote(''); } }} />
                <Button variant="outline" block={false} disabled={!note.trim()} onClick={() => { const out = rates.note(e.id, note); toast(out.error ?? 'Note added'); if (!out.error) setNote(''); }}>Add note</Button>
              </div>
            </section>
          </div>
        )}
      </Drawer>
    </div>
  );
}
