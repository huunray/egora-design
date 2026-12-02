import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, BookText, CalendarRange, CheckCircle2, Coins, FileText, Gavel, Hourglass, Info, LayoutDashboard, Layers3, Lock, PauseCircle, Pencil, Percent, PlayCircle, Plus, Receipt, SearchX, ShieldCheck, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import Tabs from '../components/Tabs.jsx';
import StatusPill from '../components/StatusPill.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormButtons from '../components/FormButtons.jsx';
import FormSection from '../components/FormSection.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import { AccrualHeaderActions, AccStatus, EntryTypePill, ExplainDrawer } from '../components/AccrualShared.jsx';
import { actions, approvalPath, componentPath, kindLabel, useAccruals } from '../data/accruals/store.js';
import { rateLabel } from '../data/accruals/state.js';
import { addDays, balances, basisOn, compute, days, fmt, isAmortised, isTimeBased, money, previewAmendment, projection, rateOn, settlementQuote } from '../data/accruals/engine.js';
import { ACCRUALS_BASE, BACKDATE_WINDOW_DAYS, BENCHMARKS, COLLECTIONS, CURRENCIES, DAY_COUNTS, MEMO_PAIR, MINOR_UNITS, TYPES } from '../data/accruals/config.js';
import { formatDate, formatDateTime } from '../utils/format.js';
import './CountryPages.css';
import './AccrualComponents.css';

/*
 * Accrual Engine › Accruing Components (list, record with Amend / Suspend / Explain), New Component, Rate Fixings and
 * the approval review page reached from Home › My Work. The engine (data/accruals) does every calculation; these
 * pages only read it and call its actions. A refused action returns { error }, shown as a toast.
 */
const COMPONENTS_BASE = `${ACCRUALS_BASE}/components`;
const TYPE_LOOK = {
  INTEREST_RECEIVABLE: { icon: Percent, tone: 'purple' },
  INCOME_ACCRUED: { icon: Coins, tone: 'blue' },
  CHARGE_PERIODIC: { icon: Receipt, tone: 'amber' },
  PENALTY_INTEREST: { icon: Gavel, tone: 'red' },
  INCOME_DEFERRED: { icon: Hourglass, tone: 'green' },
  CHARGE_AMORTISED: { icon: CalendarRange, tone: 'teal' },
};
const day = (iso) => (iso ? formatDate(iso) : '—');
const signed = (ccy, n) => `${n < 0 ? '−' : n > 0 ? '+' : ''} ${money(ccy, Math.abs(n))}`.trim();
const isLockedIn = (s) => (m) => s.periods[m] === 'LOCKED';
const Sub = ({ main, sub }) => (
  <span className="acc-fact">
    <span>{main}</span>
    {sub && <small>{sub}</small>}
  </span>
);

function useResult() {
  const toast = useToast();
  return (res, ok) => {
    if (res?.error) toast(res.error, { tone: 'warning' });
    else if (ok) toast(typeof ok === 'function' ? ok(res) : ok);
    return !res?.error;
  };
}

/* ---------- list ---------- */
export function AccrualComponentsPage() {
  const s = useAccruals();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const rows = s.components.filter((c) => !needle || `${c.instrument} ${c.name} ${c.customer} ${c.type} ${c.ccy}`.toLowerCase().includes(needle));

  const columns = [
    {
      key: 'instrument',
      header: 'Instrument / Component',
      sortable: true,
      sortValue: (c) => c.instrument,
      render: (c) => (
        <span className="acc-two">
          <b>{c.instrument}</b>
          <small>
            {c.name} · {c.customer}
          </small>
        </span>
      ),
    },
    { key: 'type', header: 'Type', render: (c) => <span className="acc-code">{c.type}</span> },
    { key: 'basis', header: 'Basis / Total', align: 'right', render: (c) => money(c.ccy, isAmortised(c) ? c.total : basisOn(c, s.businessDate)) },
    { key: 'rate', header: 'Rate', render: (c) => rateLabel(c) },
    { key: 'dc', header: 'Convention', render: (c) => c.dayCount },
    { key: 'accrued', header: 'Accrued / Recognised', align: 'right', render: (c) => money(c.ccy, balances(c, s.ledger).accrued) },
    {
      key: 'deferred',
      header: 'Deferred / Memo',
      align: 'right',
      render: (c) => {
        const b = balances(c, s.ledger);
        if (isAmortised(c)) return money(c.ccy, b.deferred);
        return b.memo ? <span className="acc-memo">{money(c.ccy, b.memo)}</span> : <span className="muted">—</span>;
      },
    },
    { key: 'to', header: 'Accrued To', sortable: true, sortValue: (c) => c.lastAccrued ?? '', render: (c) => day(c.lastAccrued) },
    { key: 'status', header: 'Status', render: (c) => <AccStatus status={c.status} /> },
  ];

  return (
    <div className="acc-page">
      <PageHeader
        title="Accruing Components"
        actions={
          <AccrualHeaderActions>
            <Button block={false} onClick={() => navigate(`${COMPONENTS_BASE}/new`)}>
              <Plus size={16} />
              New Component
            </Button>
          </AccrualHeaderActions>
        }
      />
      <Panel title="Components" count={rows.length}>
        <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search instrument, component, customer or type…" />
        <DataTable
          compact
          pageSize={10}
          rows={rows}
          columns={columns}
          rowClass={(c) => (c.status === 'CLOSED' ? 'row-muted' : '')}
          onRowClick={(c) => navigate(componentPath(c.id))}
          empty={<EmptyState icon={SearchX} title="No matching components" description="Try a different search." />}
        />
      </Panel>
    </div>
  );
}

/* ---------- daily amounts chart (last 45 days): accrued, memo and amended days, with a hover card per bar ---------- */
const compact = (n) => {
  const a = Math.abs(n);
  const one = (v) => String(Number(v.toFixed(1)));
  if (a >= 1e9) return `${one(n / 1e9)}bn`;
  if (a >= 1e6) return `${one(n / 1e6)}m`;
  if (a >= 1e3) return `${one(n / 1e3)}k`;
  return fmt(n, 0);
};
// a tidy axis top (1, 2, 2.5 or 5 × 10ⁿ) and its three gridlines
const niceTop = (max) => {
  const p = 10 ** Math.floor(Math.log10(max || 1));
  return ([1, 2, 2.5, 5, 10].find((m) => m * p >= max) ?? 10) * p;
};

function DailyChart({ c, ledger }) {
  const [hover, setHover] = useState(null);
  const end = c.lastAccrued;
  if (!end) return <p className="acc-empty-line">No days accrued yet.</p>;
  const from = addDays(end, -44) < c.start ? c.start : addDays(end, -44);
  const bars = [];
  for (let d = from; d <= end; d = addDays(d, 1)) {
    const active = ledger.find((e) => e.cid === c.id && e.date === d && e.status === 'ACTIVE' && e.type !== 'REVERSAL');
    const old = ledger.filter((e) => e.cid === c.id && e.date === d && e.status === 'REVERSED');
    const kind = old.length ? 'amended' : active?.type === 'MEMO' ? 'memo' : 'accrual';
    bars.push({ d, amount: active?.amount ?? 0, kind, ppa: active?.ppa, entry: active, was: old.at(-1)?.amount });
  }
  const count = (k) => bars.filter((b) => b.kind === k).length;
  const max = Math.max(...bars.map((b) => b.amount), 1);
  const top = niceTop(max);
  const avg = bars.reduce((sum, b) => sum + b.amount, 0) / bars.length;
  const W = 900;
  const H = 160;
  const PAD_L = 46;
  const plotW = W - PAD_L;
  const slot = plotW / bars.length;
  const bw = Math.min(18, Math.max(4, slot - 4));
  const y = (v) => H - (v / top) * (H - 10);
  const LABEL = { accrual: isAmortised(c) ? 'Recognised' : 'Accrued', memo: 'Memo (suspended)', amended: 'Amended day' };
  const h = hover != null ? bars[hover] : null;
  const cx = (i) => PAD_L + i * slot + slot / 2;
  // a column with a 4 px rounded top and a square base
  const barPath = (x, yTop, w) => {
    const r = Math.min(4, w / 2, H - yTop);
    return `M${x},${H} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + w - r} Q${x + w},${yTop} ${x + w},${yTop + r} V${H} Z`;
  };
  const onKey = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const step = e.key === 'ArrowRight' ? 1 : -1;
      setHover((i) => Math.min(bars.length - 1, Math.max(0, (i ?? (step > 0 ? -1 : bars.length)) + step)));
    } else if (e.key === 'Escape') setHover(null);
  };

  return (
    <div className="acc-chart">
      <div className="acc-chart__plot" tabIndex={0} role="group" aria-label={`Daily amounts from ${formatDate(from)} to ${formatDate(end)}; use the arrow keys to read each day`} onKeyDown={onKey} onBlur={() => setHover(null)} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-hidden="true" className={hover != null ? 'is-hovering' : undefined}>
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={PAD_L} x2={W} y1={y(top * t)} y2={y(top * t)} className={t === 0 ? 'acc-chart__axis' : 'acc-chart__grid'} />
              <text x={PAD_L - 8} y={y(top * t) + 4} textAnchor="end" className="acc-chart__tick">
                {compact(top * t)}
              </text>
            </g>
          ))}
          {bars.map((b, i) => {
            const yTop = b.amount > 0 ? Math.min(H - 1.5, y(b.amount)) : H - 1.5;
            const x = PAD_L + i * slot + (slot - bw) / 2;
            return (
              <g key={b.d} className={`acc-chart__col${hover === i ? ' is-on' : ''}`}>
                <path d={barPath(x, yTop, bw)} className={`acc-chart__bar is-${b.kind}`} />
                {b.kind === 'amended' && <circle cx={x + bw / 2} cy={yTop - 7} r="2.6" className="acc-chart__rev" />}
                {/* the hit target is the whole column, taller and wider than the bar */}
                <rect x={PAD_L + i * slot} y="0" width={slot} height={H} className="acc-chart__hit" onMouseEnter={() => setHover(i)} />
              </g>
            );
          })}
          <line x1={PAD_L} x2={W} y1={y(avg)} y2={y(avg)} className="acc-chart__avg" />
          <text x={W} y={y(avg) - 6} textAnchor="end" className="acc-chart__avglabel">
            Average {compact(avg)}
          </text>
          <text x={PAD_L} y={H + 18} className="acc-chart__label">
            {formatDate(from)}
          </text>
          <text x={W} y={H + 18} textAnchor="end" className="acc-chart__label">
            {formatDate(end)}
          </text>
        </svg>
        {h && (
          <div className={`acc-tip${hover > bars.length * 0.55 ? ' is-left' : ''}`} style={{ left: `${(cx(hover) / W) * 100}%` }} role="status">
            <b className="acc-tip__value">{money(c.ccy, h.amount)}</b>
            <span className="acc-tip__row">
              <i className={`acc-tip__key is-${h.kind}`} />
              {LABEL[h.kind]} · {formatDate(h.d)}
            </span>
            {h.entry?.rate != null && (
              <span className="acc-tip__meta">
                Rate {Number(h.entry.rate).toFixed(4)}% on {money(c.ccy, h.entry.basis ?? 0)}
              </span>
            )}
            {h.was != null && <span className="acc-tip__meta">Was {money(c.ccy, h.was)} before the amendment</span>}
            {h.ppa && <span className="acc-tip__meta">Prior-period adjustment</span>}
            {h.entry && (
              <span className="acc-tip__meta acc-tip__id">
                {h.entry.id} · v{h.entry.version} · {h.entry.runId}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="acc-chart__legend">
        <span className="acc-chart__key">
          <i className="is-accrual" />
          {LABEL.accrual} <b>{count('accrual')}</b>
        </span>
        <span className="acc-chart__key">
          <i className="is-memo" />
          Memo (suspended) <b>{count('memo')}</b>
        </span>
        <span className="acc-chart__key">
          <i className="is-amended" />
          Amended day <b>{count('amended')}</b>
        </span>
        <span className="acc-chart__max">
          Total {money(c.ccy, bars.reduce((sum, b) => sum + b.amount, 0))} · highest {money(c.ccy, max)}
        </span>
      </div>
    </div>
  );
}

/* ---------- record ---------- */
export function AccrualComponentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const s = useAccruals();
  const [q, setQ] = useState('');
  const [explain, setExplain] = useState(null);
  const [dialog, setDialog] = useState(null); // 'amend' | 'status'
  const [tab, setTab] = useState('basic');
  const c = s.components.find((x) => x.id === id);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return s.components.filter((x) => !n || `${x.instrument} ${x.name} ${x.customer}`.toLowerCase().includes(n));
  }, [s.components, q]);

  if (!c) {
    return (
      <div className="acc-page country-page">
        <PageHeader backTo={COMPONENTS_BASE} title="Component" actions={<AccrualHeaderActions />} />
        <Panel>
          <EmptyState icon={SearchX} title="Component not found" description="Go back to Accruing Components to pick another." />
        </Panel>
      </div>
    );
  }

  const b = balances(c, s.ledger);
  const p = projection(c, s.ledger, s.fixings);
  const pending = s.approvals.find((a) => a.cid === c.id && a.status === 'PENDING');
  const blockedWhy = pending ? `Request ${pending.id} is waiting for approval.` : c.status === 'CLOSED' ? 'This component is closed.' : undefined;
  const suspended = c.status === 'SUSPENDED';
  const pair = TYPES[c.type];
  const rateNow = isTimeBased(c) ? rateOn(c, s.businessDate, s.fixings, { assumeLatest: true }) : null;
  const entries = s.ledger.filter((e) => e.cid === c.id).sort((x, y) => (x.date === y.date ? (x.id < y.id ? 1 : -1) : x.date < y.date ? 1 : -1));
  const siblings = s.components.filter((x) => x.instrument === c.instrument && x.id !== c.id);

  const accruedTile = { label: isAmortised(c) ? 'Recognised to date' : 'Accrued to date', value: <Sub main={money(c.ccy, b.accrued)} sub={`to ${day(c.lastAccrued)}`} /> };
  const projTile = { label: isAmortised(c) ? 'Projected to end of tenor' : 'Projected to maturity', value: <Sub main={money(c.ccy, p.amount)} sub={suspended && isTimeBased(c) ? 'memo days not counted' : `${p.days} days remaining`} /> };
  const pairTile = { label: 'Posting', value: <Sub main={`${pair.debit.split(' · ')[0]} → ${pair.credit.split(' · ')[0]}`} sub={`${pair.debit.split(' · ')[1]} → ${pair.credit.split(' · ')[1]}`} /> };
  let tiles;
  if (isAmortised(c)) {
    tiles = [accruedTile, { label: 'Deferred remaining', value: <Sub main={money(c.ccy, b.deferred)} sub={`of ${money(c.ccy, c.total)}`} /> }, projTile, pairTile];
  } else if (suspended) {
    tiles = [accruedTile, { label: 'Memo (in suspense)', value: <Sub main={money(c.ccy, b.memo)} sub={`since ${day(c.suspendedFrom)}`} /> }, projTile, { label: 'Memo posting', value: <Sub main={`${MEMO_PAIR.debit.split(' · ')[0]} → ${MEMO_PAIR.credit.split(' · ')[0]}`} sub="interest in suspense, not P&L" /> }];
  } else {
    const quote = settlementQuote(c, s.components, s.ledger, s.businessDate);
    tiles = [
      accruedTile,
      { label: 'Basis today', value: <Sub main={money(c.ccy, basisOn(c, s.businessDate))} sub={`${rateNow?.ok ? `${rateNow.rate.toFixed(2)}%` : 'fixing missing'} · ${c.dayCount}`} /> },
      projTile,
      quote != null ? { label: 'Early-settlement quote', value: <Sub main={money(c.ccy, quote)} sub="principal + accrued on the instrument" /> } : pairTile,
    ];
  }

  const dp = MINOR_UNITS[c.ccy] ?? 2;
  const terms = isTimeBased(c)
    ? [
        ['Rate', rateLabel(c)],
        ['Rate today', rateNow?.ok ? `${rateNow.rate.toFixed(2)}%` : 'Fixing missing'],
        ['Basis today', money(c.ccy, basisOn(c, s.businessDate))],
        ['Day count', c.dayCount],
        ['Start', day(c.start)],
        ['Maturity', day(c.end)],
        ['Collection', c.collect],
        ['Rounding', `Half-even, ${dp} decimals`],
      ]
    : [
        ['Collected upfront', money(c.ccy, c.total)],
        ['Method', c.reamort ? 'Straight-line, re-amortised' : 'Straight-line'],
        ['Tenor', `${days(c.start, c.end)} days`],
        ['Day count', c.dayCount],
        ['Start', day(c.start)],
        ['End', day(c.end)],
        ['Collection', c.collect],
        ['Rounding', `Half-even, ${dp} decimals · last day takes the residual`],
      ];
  if (c.reamort) terms.push(['Re-amortised from', `${day(c.reamort.from)} · ${money(c.ccy, c.reamort.remaining)} over ${c.reamort.days} days`]);
  if (c.suspendedFrom) terms.push(['Suspended from', `${day(c.suspendedFrom)}${c.suspendedBy ? ` · ${c.suspendedBy}` : ''}`]);
  if (c.reinstatedFrom) terms.push(['Reinstated from', day(c.reinstatedFrom)]);

  // schedules: how the basis and the rate move over the tenor
  const basisRows = isTimeBased(c) ? c.basisHistory.map((x, i) => ({ id: x.from, from: x.from, amount: x.amount, change: i ? x.amount - c.basisHistory[i - 1].amount : null })) : [];
  const spreadOn = (d) => (c.rate?.spreadSteps ?? []).filter((x) => x.from <= d).at(-1)?.value ?? c.rate?.spread;
  const resetRows =
    c.rate?.kind === 'FLOAT'
      ? c.rate.resets.map((r) => {
          const fx = s.fixings.find((f) => f.benchmark === c.rate.benchmark && f.resetDate === r);
          const state = fx ? 'Published' : r <= s.businessDate ? 'Missing' : days(s.businessDate, r) <= 14 ? 'Due soon' : 'Upcoming';
          return { id: r, reset: r, fixing: fx?.value, spread: spreadOn(r), state };
        })
      : [];
  const rateRows = c.rate?.kind === 'FIXED' ? [{ id: c.start, from: c.start, value: c.rate.value, note: 'At booking' }, ...(c.rate.steps ?? []).map((x) => ({ id: x.from, from: x.from, value: x.value, note: 'Amended' }))] : [];
  const RESET_TONE = { Published: 'green', Missing: 'red', 'Due soon': 'blue', Upcoming: 'slate' };
  const small = (rows) => ({ rows, pageSize: Math.max(rows.length, 1), pageSizes: [Math.max(rows.length, 1)], compact: true });

  return (
    <div className="acc-page country-page">
      <PageHeader
        backTo={COMPONENTS_BASE}
        title="Component"
        actions={
          <AccrualHeaderActions>
            <Button block={false} className="btn--sm" disabled={Boolean(blockedWhy)} title={blockedWhy} onClick={() => setDialog('amend')}>
              <Pencil size={14} />
              Amend
            </Button>
            {isTimeBased(c) && (
              <Button block={false} variant="neutral" className="btn--sm" disabled={Boolean(blockedWhy)} title={blockedWhy} onClick={() => setDialog('status')}>
                {suspended ? <PlayCircle size={14} /> : <PauseCircle size={14} />}
                {suspended ? 'Reinstate' : 'Suspend (non-accrual)'}
              </Button>
            )}
          </AccrualHeaderActions>
        }
      />
      <div className="country-split">
        <aside className="country-mini" aria-label="Components">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search instrument or component…" className="picker__search" />
          </div>
          <ul className="country-mini__list acc-rail">
            {list.map((x) => {
              const current = x.id === c.id;
              const look = TYPE_LOOK[x.type] ?? TYPE_LOOK.INTEREST_RECEIVABLE;
              const Icon = look.icon;
              return (
                <li key={x.id}>
                  <button type="button" className={`acc-rail__item${current ? ' is-current' : ''}${x.status === 'CLOSED' ? ' is-muted' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(componentPath(x.id))}>
                    <span className={`acc-rail__ico is-${look.tone}`}>
                      <Icon size={15} strokeWidth={1.9} />
                    </span>
                    <span className="acc-rail__text">
                      <span className="acc-rail__top">
                        <b>{x.instrument}</b>
                        <em>{x.ccy}</em>
                      </span>
                      <small>{x.name}</small>
                      <span className="acc-rail__meta">
                        <i className={`acc-rail__dot is-${x.status.toLowerCase()}`} />
                        {x.status === 'SUSPENDED' ? 'Suspended' : x.status === 'CLOSED' ? 'Closed' : 'Active'}
                        <span>{money(x.ccy, balances(x, s.ledger).accrued)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={c.id}>
          <RecordHero
            visual={<Layers3 size={26} strokeWidth={1.7} />}
            tag={c.instrument}
            title={c.name}
            subtitle={`${c.customer} · ${TYPES[c.type].label} · ${day(c.start)} → ${day(c.end)} · collected ${c.collect}`}
            badge={
              <span className="acc-badges">
                <AccStatus status={c.status} />
                <StatusPill tone="slate" label={`v${c.version}`} />
              </span>
            }
          />
          {pending && (
            <div className="acc-strip">
              <Lock size={15} />
              <span>
                {kindLabel(pending.kind)} request <b>{pending.id}</b> by {pending.requestedBy} is waiting for approval in Home › My Work.
              </span>
              <Link to={approvalPath(pending.id)}>Open request</Link>
            </div>
          )}
          <Panel className="tabs-track acc-tabs">
            <Tabs
              label="Component"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'basic', label: 'Basic Details', icon: LayoutDashboard },
                { value: 'terms', label: 'Terms', icon: FileText },
                { value: 'others', label: 'Other Components', icon: Layers3, count: siblings.length },
                { value: 'ledger', label: 'Ledger', icon: BookText, count: entries.length },
              ]}
            />
          </Panel>

          {tab === 'basic' && (
            <>
              <FactCards facts={tiles} />
              <DetailSection title="Daily amounts — last 45 days">
                <DailyChart c={c} ledger={s.ledger} />
              </DetailSection>
            </>
          )}

          {tab === 'terms' && (
            <>
              <DetailSection title="Terms" fields={terms} />
              {isTimeBased(c) && (
                <DetailSection title="Schedules">
                  <div className="acc-sched">
                    <section>
                      <h4>Basis history</h4>
                      <DataTable
                        {...small(basisRows)}
                        columns={[
                          { key: 'from', header: 'From', render: (x) => day(x.from) },
                          { key: 'amount', header: `Basis (${c.ccy})`, align: 'right', render: (x) => <b>{fmt(x.amount, dp)}</b> },
                          { key: 'change', header: 'Change', align: 'right', render: (x) => (x.change == null ? <span className="muted">Booked</span> : <span className={x.change < 0 ? 'acc-neg' : 'acc-pos'}>{signed(c.ccy, x.change)}</span>) },
                        ]}
                      />
                    </section>
                    {c.rate.kind === 'FLOAT' ? (
                      <section>
                        <h4>Resets and fixings · {c.rate.benchmark}</h4>
                        <DataTable
                          {...small(resetRows)}
                          columns={[
                            { key: 'reset', header: 'Reset', render: (x) => day(x.reset) },
                            { key: 'fixing', header: 'Fixing', align: 'right', render: (x) => (x.fixing != null ? `${x.fixing}%` : <span className="muted">—</span>) },
                            { key: 'spread', header: 'Spread', align: 'right', render: (x) => `${x.spread}%` },
                            { key: 'allin', header: 'All-in', align: 'right', render: (x) => (x.fixing != null ? <b>{(x.fixing + x.spread).toFixed(2)}%</b> : <span className="muted">—</span>) },
                            { key: 'state', header: 'Status', render: (x) => <StatusPill tone={RESET_TONE[x.state]} label={x.state} /> },
                          ]}
                        />
                      </section>
                    ) : (
                      <section>
                        <h4>Rate history</h4>
                        <DataTable
                          {...small(rateRows)}
                          columns={[
                            { key: 'from', header: 'From', render: (x) => day(x.from) },
                            { key: 'value', header: 'Rate', align: 'right', render: (x) => <b>{x.value.toFixed(2)}%</b> },
                            { key: 'note', header: 'Source', render: (x) => <span className="muted">{x.note}</span> },
                          ]}
                        />
                      </section>
                    )}
                  </div>
                </DetailSection>
              )}
            </>
          )}

          {tab === 'others' && (
            <DetailSection title={`Other components on ${c.instrument}`}>
              <DataTable
                compact
                pageSize={10}
                rows={siblings}
                onRowClick={(x) => navigate(componentPath(x.id))}
                empty={<EmptyState icon={Layers3} title="No other components" description="This is the only component on the instrument." />}
                columns={[
                  {
                    key: 'name',
                    header: 'Component',
                    render: (x) => (
                      <span className="acc-two">
                        <b>{x.name}</b>
                        <small>{TYPES[x.type].label}</small>
                      </span>
                    ),
                  },
                  { key: 'rate', header: 'Rate / Total', render: (x) => (isAmortised(x) ? money(x.ccy, x.total) : rateLabel(x)) },
                  { key: 'accrued', header: 'Accrued / Recognised', align: 'right', render: (x) => <b>{money(x.ccy, balances(x, s.ledger).accrued)}</b> },
                  { key: 'to', header: 'Accrued To', render: (x) => day(x.lastAccrued) },
                  { key: 'status', header: 'Status', render: (x) => <AccStatus status={x.status} /> },
                ]}
              />
            </DetailSection>
          )}

          {tab === 'ledger' && (
            <DetailSection title="Ledger" actions={<span className="acc-readonly">Append-only · {entries.length} entries</span>}>
              <DataTable
                compact
                pageSize={10}
                rows={entries}
                onRowClick={setExplain}
                rowClass={(e) => (e.status === 'REVERSED' ? 'row-muted' : '')}
                columns={[
                  { key: 'date', header: 'Date', render: (e) => day(e.date) },
                  { key: 'id', header: 'Entry', render: (e) => <span className="acc-code">{e.id}</span> },
                  { key: 'type', header: 'Type', render: (e) => <EntryTypePill type={e.type} ppa={e.ppa} /> },
                  { key: 'basis', header: `Basis (${c.ccy})`, align: 'right', render: (e) => fmt(e.basis ?? 0) },
                  { key: 'rate', header: 'Rate', align: 'right', render: (e) => (e.rate != null ? `${Number(e.rate).toFixed(4)}%` : <span className="muted">—</span>) },
                  { key: 'amount', header: `Amount (${c.ccy})`, align: 'right', render: (e) => <span className={e.amount < 0 ? 'acc-neg' : e.type === 'MEMO' ? 'acc-memo' : undefined}>{fmt(e.amount)}</span> },
                  { key: 'v', header: 'v', render: (e) => e.version },
                  { key: 'status', header: 'Status', render: (e) => <AccStatus status={e.status} /> },
                ]}
                empty={<EmptyState icon={SearchX} title="No entries yet" />}
              />
            </DetailSection>
          )}
        </div>
      </div>
      <ExplainDrawer entry={explain} onClose={() => setExplain(null)} />
      {dialog === 'amend' && <AmendModal c={c} onClose={() => setDialog(null)} />}
      {dialog === 'status' && <StatusModal c={c} onClose={() => setDialog(null)} />}
    </div>
  );
}

/* ---------- amend (recompute-and-diff preview, then a request for approval) ---------- */
function AmendModal({ c, onClose }) {
  const s = useAccruals();
  const result = useResult();
  const amort = isAmortised(c);
  const nextDay = c.lastAccrued ? addDays(c.lastAccrued, 1) : c.start;
  const currentRate = !amort ? (c.rate.kind === 'FIXED' ? c.rate.steps?.at(-1)?.value ?? c.rate.value : c.rate.spreadSteps?.at(-1)?.value ?? c.rate.spread) : null;
  const defaultEff = (() => {
    const e = addDays(s.businessDate, -23);
    return e < c.start ? c.start : e;
  })();
  const [kind, setKind] = useState(amort ? 'TENOR' : 'RATE');
  const [value, setValue] = useState(amort ? addDays(c.end, 30) : String(+(currentRate - 1).toFixed(2)));
  const [eff, setEff] = useState(defaultEff);
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState(null);
  const [tried, setTried] = useState(false);
  const change = { kind, value: kind === 'TENOR' ? value : +value, eff: kind === 'TENOR' ? nextDay : eff };
  const reset = () => setPreview(null);

  const valueError =
    kind === 'TENOR'
      ? !value
        ? 'New end date is required.'
        : value <= nextDay
          ? `The new end must be after ${day(nextDay)}.`
          : undefined
      : value === '' || Number.isNaN(+value) || (kind === 'BASIS' && +value < 0)
        ? 'Enter a number.'
        : undefined;
  const effError = kind === 'TENOR' ? undefined : !eff ? 'Effective date is required.' : eff < c.start ? `It can't be before the start, ${day(c.start)}.` : eff > s.businessDate ? `It can't be after the business date, ${day(s.businessDate)}.` : undefined;
  const beyond = kind !== 'TENOR' && eff && days(eff, s.businessDate) > BACKDATE_WINDOW_DAYS;

  const run = () => {
    if (valueError || effError) return;
    setPreview(previewAmendment(c, change, s.ledger, s.fixings, isLockedIn(s)));
  };
  const submit = () => {
    setTried(true);
    if (!preview || !reason.trim()) return;
    if (result(actions.requestAmendment(c.id, change, reason.trim()), (r) => `Amendment ${r.id} sent for approval in Home › My Work.`)) onClose();
  };
  const lockedDays = preview?.rows.filter((r) => r.locked).length ?? 0;

  return (
    <Modal
      open
      size="xl"
      title={`Amend ${c.instrument} · ${c.name}`}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!preview} onClick={submit}>
            Submit for Approval
          </Button>
        </>
      }
    >
      <div className="acc-amend">
        <div className="acc-amend__fields">
          <SelectField
            label="Change"
            required
            options={amort ? [{ value: 'TENOR', label: 'Tenor (end date)' }] : [{ value: 'RATE', label: c.rate.kind === 'FIXED' ? 'Rate (%)' : 'Spread over the benchmark (%)' }, { value: 'BASIS', label: 'Basis (amount)' }]}
            value={kind}
            onChange={(e) => {
              const k = e.target.value;
              setKind(k);
              setValue(k === 'BASIS' ? String(basisOn(c, s.businessDate)) : k === 'TENOR' ? addDays(c.end, 30) : String(currentRate));
              reset();
            }}
          />
          {kind === 'TENOR' ? (
            <TextField label="New end date" type="date" required value={value} error={valueError} onChange={(e) => (setValue(e.target.value), reset())} />
          ) : (
            <TextField label={kind === 'BASIS' ? `New basis (${c.ccy})` : 'New rate (%)'} required inputMode="decimal" value={value} error={valueError} onChange={(e) => (setValue(e.target.value), reset())} />
          )}
          {kind === 'TENOR' ? (
            <TextField label="Effective from" readOnly value={`${day(nextDay)} (next accrual date)`} />
          ) : (
            <TextField label="Effective date" type="date" required value={eff} error={effError} onChange={(e) => (setEff(e.target.value), reset())} />
          )}
          <Button block={false} variant="neutral" className="acc-amend__run" disabled={Boolean(valueError || effError)} onClick={run}>
            Recompute and Preview
          </Button>
        </div>
        {beyond && (
          <p className="acc-banner acc-banner--amber">
            <AlertTriangle size={15} /> More than {BACKDATE_WINDOW_DAYS} days back (BACKDATE_BEYOND_WINDOW): the request needs Finance approval.
          </p>
        )}
        {preview && (
          <>
            <div className="acc-tiles">
              <div className="acc-tile">
                <small>Days affected</small>
                <b>{preview.rows.length}</b>
                <span>{preview.rows.length ? `${day(preview.rows[0].date)} → ${day(preview.rows.at(-1).date)}` : 'none: prospective'}</span>
              </div>
              <div className="acc-tile">
                <small>Net P&L effect</small>
                <b className={preview.delta < 0 ? 'acc-neg' : undefined}>{signed(c.ccy, preview.delta)}</b>
                <span>posted per instrument</span>
              </div>
              <div className={`acc-tile${preview.ppa ? ' is-amber' : ''}`}>
                <small>Period</small>
                <b>{preview.ppa ? 'Prior-period adjustment' : 'Current period'}</b>
                <span>{preview.ppa ? `${lockedDays} days in a locked month` : 'no locked month touched'}</span>
              </div>
            </div>
            {preview.rows.length > 0 ? (
              <DataTable
                compact
                pageSize={8}
                rows={preview.rows.map((r) => ({ ...r, id: r.date }))}
                columns={[
                  { key: 'date', header: 'Date', render: (r) => day(r.date) },
                  { key: 'old', header: 'Actual (to reverse)', align: 'right', render: (r) => fmt(r.old) },
                  { key: 'new', header: 'Recomputed (new)', align: 'right', render: (r) => fmt(r.new) },
                  { key: 'diff', header: 'Difference', align: 'right', render: (r) => <span className={r.new - r.old < 0 ? 'acc-neg' : undefined}>{fmt(r.new - r.old)}</span> },
                  { key: 'locked', header: 'Period', render: (r) => (r.locked ? <StatusPill tone="amber" label="Locked → PPA" /> : <span className="muted">Open</span>) },
                ]}
              />
            ) : (
              <p className="acc-banner acc-banner--slate">{preview.summary}</p>
            )}
          </>
        )}
        <TextAreaField label="Reason" required rows={3} value={reason} error={tried && !reason.trim() ? 'Enter a reason for the amendment.' : undefined} onChange={(e) => setReason(e.target.value)} />
      </div>
    </Modal>
  );
}

function StatusModal({ c, onClose }) {
  const s = useAccruals();
  const result = useResult();
  const suspend = c.status !== 'SUSPENDED';
  const [reason, setReason] = useState(suspend ? 'Classified non-performing (Stage 3) by Credit Risk' : 'Classification improved; account performing again');
  const [tried, setTried] = useState(false);
  const submit = () => {
    setTried(true);
    if (!reason.trim()) return;
    const res = suspend ? actions.requestSuspend(c.id, reason.trim()) : actions.requestReinstate(c.id, reason.trim());
    if (result(res, (r) => `${suspend ? 'Suspension' : 'Reinstatement'} ${r.id} sent for approval in Home › My Work.`)) onClose();
  };
  return (
    <Modal
      open
      size="md"
      title={suspend ? 'Suspend (non-accrual)' : 'Reinstate'}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={submit}>
            Submit for Approval
          </Button>
        </>
      }
    >
      <div className="acc-amend">
        <dl className="acc-facts">
          <div>
            <dt>Component</dt>
            <dd>
              {c.instrument} · {c.name}
            </dd>
          </div>
          <div>
            <dt>Effective</dt>
            <dd>{day(s.businessDate)}</dd>
          </div>
          <div className="acc-facts__wide">
            <dt>What changes</dt>
            <dd>{suspend ? 'P&L accrual stops; memo accrual continues into interest in suspense.' : 'P&L accrual resumes; memo accrual stops.'}</dd>
          </div>
        </dl>
        <TextAreaField label="Reason" required rows={3} value={reason} error={tried && !reason.trim() ? 'Enter a reason.' : undefined} onChange={(e) => setReason(e.target.value)} />
      </div>
    </Modal>
  );
}

/* ---------- new component ---------- */
function draftOf(f) {
  const base = { id: 'DRAFT', instrument: f.instrument, customer: f.customer, name: f.name, type: f.type, ccy: f.ccy, dayCount: f.dayCount, start: f.start, end: f.end, collect: f.collect, version: 1, status: 'ACTIVE', lastAccrued: null };
  if (TYPES[f.type].kind === 'amort') return { ...base, total: +f.amount };
  const rate = f.rateKind === 'FIXED' ? { kind: 'FIXED', value: +f.rate } : { kind: 'FLOAT', benchmark: f.benchmark, spread: +f.spread, resets: f.resets.split(',').map((x) => x.trim()).filter(Boolean).sort() };
  return { ...base, basisHistory: [{ from: f.start, amount: +f.amount }], rate };
}

function scheduleOf(c, fixings) {
  const out = [];
  if (!c.start || !c.end || c.end <= c.start) return { rows: out, total: 0, tenor: 0 };
  const tenor = days(c.start, c.end);
  if (tenor > 3700) return { rows: out, total: 0, tenor };
  let sum = 0;
  for (let d = c.start; d < c.end; d = addDays(d, 1)) {
    const r = compute(c, d, fixings, { activeSumBefore: sum, assumeLatest: true });
    if (!r.ok) {
      out.push({ d, failed: r.why });
      continue;
    }
    sum += r.amount;
    out.push({ d, ...r });
  }
  return { rows: out, total: sum, tenor };
}

export function AccrualNewComponentPage() {
  const s = useAccruals();
  const navigate = useNavigate();
  const result = useResult();
  const { wide, toggle } = useWideLayout();
  const [f, setF] = useState(() => ({
    type: 'INTEREST_RECEIVABLE',
    instrument: 'LND2026/0000175',
    customer: 'Seplat Energy Plc',
    name: 'Trade finance loan — interest',
    ccy: 'NGN',
    amount: '440000000',
    rateKind: 'FIXED',
    rate: '22.5',
    benchmark: 'NIBOR-3M',
    spread: '4',
    resets: '2026-11-05, 2027-02-05',
    dayCount: 'ACT/365F',
    start: s.businessDate,
    end: addDays(s.businessDate, 90),
    collect: 'Monthly',
  }));
  const [tried, setTried] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const amort = TYPES[f.type].kind === 'amort';

  const errors = {};
  for (const [k, label] of [['instrument', 'Instrument'], ['customer', 'Customer'], ['name', 'Name'], ['start', 'Start'], ['end', 'End / maturity']]) if (!String(f[k]).trim()) errors[k] = `${label} is required.`;
  if (!(+f.amount > 0)) errors.amount = 'Enter an amount above zero.';
  if (!amort && f.rateKind === 'FIXED' && (f.rate === '' || Number.isNaN(+f.rate))) errors.rate = 'Enter a rate.';
  if (!amort && f.rateKind === 'FLOAT' && (f.spread === '' || Number.isNaN(+f.spread))) errors.spread = 'Enter a spread.';
  if (!amort && f.rateKind === 'FLOAT' && !f.resets.split(',').some((x) => x.trim() && x.trim() <= f.start)) errors.resets = 'Include a reset on or before the start.';
  if (f.start && f.end && f.end <= f.start) errors.end = 'The end must be after the start.';
  const err = (k) => (tried ? errors[k] : undefined);

  const draft = draftOf(f);
  const sched = Object.keys(errors).length ? { rows: [], total: 0, tenor: 0 } : scheduleOf(draft, s.fixings);
  const pair = TYPES[f.type];
  // running total per day, then the first four days, a gap and the last day
  const withCum = sched.rows.reduce((acc, r) => [...acc, { ...r, cum: (acc.at(-1)?.cum ?? 0) + (r.failed ? 0 : r.amount) }], []);
  const shown = withCum.length > 5 ? [...withCum.slice(0, 4), { gap: true, d: 'gap', n: withCum.length - 5 }, withCum.at(-1)] : withCum;
  const firstOk = sched.rows.find((r) => !r.failed);
  const [rule, result1] = firstOk ? firstOk.formula.split(' = ') : [];
  const failedCount = sched.rows.filter((r) => r.failed).length;

  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    const spec = { ...draft };
    delete spec.id;
    delete spec.version;
    delete spec.status;
    delete spec.lastAccrued;
    const res = actions.createComponent(spec);
    if (result(res, (r) => `Component ${r.id} created${r.caught ? ` · caught up ${r.caught} days to yesterday` : ''}.`)) navigate(componentPath(res.id));
  };

  return (
    <div className="acc-page">
      <PageHeader
        backTo={COMPONENTS_BASE}
        title="New Component"
        actions={
          <div className="acc-head-actions">
            <AccrualHeaderActions />
            {toggle}
          </div>
        }
      />
      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={<FormButtons ready={Object.keys(errors).length === 0} submitLabel="Create Component" onCancel={() => navigate(COMPONENTS_BASE)} />}
      >
        <FormSection row={1} col={1} title="Component" fold={false}>
          <SelectField label="Component type" required options={Object.entries(TYPES).map(([value, t]) => ({ value, label: t.label }))} value={f.type} onChange={(e) => set({ type: e.target.value, collect: TYPES[e.target.value].kind === 'amort' ? 'Upfront' : f.collect === 'Upfront' ? 'Monthly' : f.collect })} />
          <TextField label="Instrument" required value={f.instrument} error={err('instrument')} onChange={(e) => set({ instrument: e.target.value })} />
          <TextField label="Customer" required value={f.customer} error={err('customer')} onChange={(e) => set({ customer: e.target.value })} />
          <TextField label="Name" required value={f.name} error={err('name')} onChange={(e) => set({ name: e.target.value })} />
        </FormSection>
        <FormSection row={1} col={2} title="Amount and rate" fold={false}>
          <SelectField label="Currency" required options={CURRENCIES} value={f.ccy} onChange={(e) => set({ ccy: e.target.value })} />
          <TextField label={amort ? `Amount collected upfront (${f.ccy})` : `Basis (${f.ccy})`} required inputMode="decimal" value={f.amount} error={err('amount')} onChange={(e) => set({ amount: e.target.value })} />
          {!amort && (
            <SelectField
              label="Rate type"
              required
              options={[
                { value: 'FIXED', label: 'Fixed' },
                { value: 'FLOAT', label: 'Floating (benchmark + spread)' },
              ]}
              value={f.rateKind}
              onChange={(e) => set({ rateKind: e.target.value })}
            />
          )}
          {!amort && f.rateKind === 'FIXED' && <TextField label="Rate (%)" required inputMode="decimal" value={f.rate} error={err('rate')} onChange={(e) => set({ rate: e.target.value })} />}
          {!amort && f.rateKind === 'FLOAT' && (
            <>
              <SelectField label="Benchmark" required options={BENCHMARKS} value={f.benchmark} onChange={(e) => set({ benchmark: e.target.value })} />
              <TextField label="Spread (%)" required inputMode="decimal" value={f.spread} error={err('spread')} onChange={(e) => set({ spread: e.target.value })} />
              <TextField label="Reset dates (comma-separated)" required value={f.resets} error={err('resets')} onChange={(e) => set({ resets: e.target.value })} />
            </>
          )}
          <SelectField label="Day count" required options={DAY_COUNTS} value={f.dayCount} onChange={(e) => set({ dayCount: e.target.value })} />
        </FormSection>
        <FormSection row={2} col={1} title="Dates" fold={false}>
          <TextField label="Start" type="date" required value={f.start} error={err('start')} onChange={(e) => set({ start: e.target.value })} />
          <TextField label="End / maturity" type="date" required value={f.end} error={err('end')} onChange={(e) => set({ end: e.target.value })} />
          <SelectField label="Collection" required options={COLLECTIONS} value={f.collect} onChange={(e) => set({ collect: e.target.value })} />
        </FormSection>
        <FormSection row={2} col={2} title="Preview" fold={false}>
          <div className="form-section__full acc-new-preview">
            <div className="acc-tiles">
              <div className="acc-tile">
                <small>Tenor</small>
                <b>{sched.tenor ? `${sched.tenor} days` : '—'}</b>
              </div>
              <div className="acc-tile">
                <small>Total projected</small>
                <b>{sched.rows.length ? money(f.ccy, sched.total) : '—'}</b>
              </div>
              <div className="acc-tile">
                <small>Posting, daily</small>
                <b className="acc-small-b">
                  {pair.debit.split(' · ')[0]} → {pair.credit.split(' · ')[0]}
                </b>
              </div>
            </div>
            <h4 className="acc-sub-h">Schedule preview</h4>
            {shown.length ? (
              <>
                {rule && (
                  <div className="acc-prev-rule">
                    <small>Each day</small>
                    <code className="acc-mono">{rule}</code>
                    <span>
                      = <b>{Number(result1?.split(' → ')[0]).toLocaleString('en-US', { minimumFractionDigits: 6, maximumFractionDigits: 6 })}</b>, rounded to <b>{fmt(firstOk.amount)}</b>
                    </span>
                  </div>
                )}
                {failedCount > 0 && <p className="acc-prev-warn">{failedCount} day{failedCount === 1 ? '' : 's'} can't be computed yet: {sched.rows.find((r) => r.failed).failed}</p>}
                <div className="acc-prev-wrap">
                  <table className="acc-prev">
                    <thead>
                      <tr>
                        <th>Day</th>
                        <th>Date</th>
                        {!amort && <th className="num">Rate</th>}
                        <th className="num">Amount</th>
                        <th className="num">Running total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((r) =>
                        r.gap ? (
                          <tr key="gap" className="is-gap">
                            <td colSpan={amort ? 4 : 5}>
                              <span>{r.n} more days</span>
                            </td>
                          </tr>
                        ) : (
                          <tr key={r.d} title={r.failed ?? r.formula} className={r.failed ? 'is-failed' : undefined}>
                            <td className="acc-prev-n">{withCum.indexOf(r) + 1}</td>
                            <td>{day(r.d)}</td>
                            {!amort && <td className="num">{r.failed ? '—' : `${r.rate.toFixed(4)}%`}</td>}
                            <td className="num">{r.failed ? '—' : fmt(r.amount)}</td>
                            <td className="num acc-prev-cum">{fmt(r.cum)}</td>
                          </tr>
                        )
                      )}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={amort ? 3 : 4}>Total over {sched.tenor} days</td>
                        <td className="num">{money(f.ccy, sched.total)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            ) : (
              <p className="acc-empty-line">Complete the fields to see the schedule.</p>
            )}
          </div>
        </FormSection>
      </FormLayout>
    </div>
  );
}

/* ---------- rate fixings ---------- */
export function AccrualFixingsPage() {
  const s = useAccruals();
  const result = useResult();
  const floats = s.components.filter((c) => isTimeBased(c) && c.rate.kind === 'FLOAT' && c.status !== 'CLOSED');
  const has = (b, r) => s.fixings.some((f) => f.benchmark === b && f.resetDate === r);
  const scheduled = floats.flatMap((c) => c.rate.resets.filter((r) => r >= c.start && r < c.end).map((r) => ({ benchmark: c.rate.benchmark, reset: r, c })));
  const missing = scheduled.filter((x) => x.reset <= s.businessDate && !has(x.benchmark, x.reset));
  const soon = scheduled.filter((x) => x.reset > s.businessDate && x.reset <= addDays(s.businessDate, 20) && !has(x.benchmark, x.reset));
  const firstMissing = missing[0] ?? soon[0];
  const [form, setForm] = useState({ benchmark: firstMissing?.benchmark ?? 'NIBOR-3M', resetDate: firstMissing?.reset ?? s.businessDate, value: '25.65' });
  const [confirm, setConfirm] = useState(null);
  const existing = s.fixings.find((f) => f.benchmark === form.benchmark && f.resetDate === form.resetDate);
  const valid = form.resetDate && form.value !== '' && !Number.isNaN(+form.value);

  const publish = () => {
    if (result(actions.publishFixing({ ...form, value: +form.value }), (r) => (r.correction ? `Fixing corrected: ${form.benchmark} ${form.resetDate} = ${form.value}%. Components that used the old value need an amendment.` : `Fixing published: ${form.benchmark} ${form.resetDate} = ${form.value}%. Run the daily accrual to catch up.`))) setConfirm(null);
  };

  const group = (list, key) =>
    Object.entries(
      list.reduce((acc, x) => {
        const k = `${x.benchmark}|${x.reset}`;
        (acc[k] ??= []).push(x.c);
        return acc;
      }, {})
    ).map(([k, cs]) => ({ benchmark: k.split('|')[0], reset: k.split('|')[1], cs: [...new Map(cs.map((c) => [c.id, c])).values()], key }));

  return (
    <div className="acc-page">
      <PageHeader title="Rate Fixings" actions={<AccrualHeaderActions />} />
      {group(missing, 'm').map((m) => (
        <p key={`m-${m.benchmark}-${m.reset}`} className="acc-alert acc-alert--red">
          <XCircle size={16} />
          <span>
            <b>
              No {m.benchmark} fixing for reset {day(m.reset)}.
            </b>{' '}
            {m.cs.map((c) => `${c.instrument} · ${c.name}`).join(', ')} cannot accrue from that day until the fixing is published.
          </span>
        </p>
      ))}
      {group(soon, 's').map((m) => (
        <p key={`s-${m.benchmark}-${m.reset}`} className="acc-alert acc-alert--amber">
          <AlertTriangle size={16} />
          <span>
            <b>
              {m.benchmark} fixing due for reset {day(m.reset)}
            </b>{' '}
            · used by {m.cs.map((c) => c.instrument).join(', ')}
          </span>
        </p>
      ))}
      <Panel title="Publish a Fixing">
        <div className="acc-publish">
          <SelectField label="Benchmark" required options={BENCHMARKS} value={form.benchmark} onChange={(e) => setForm((x) => ({ ...x, benchmark: e.target.value }))} />
          <TextField label="Reset date" type="date" required value={form.resetDate} onChange={(e) => setForm((x) => ({ ...x, resetDate: e.target.value }))} />
          <TextField label="Fixing (%)" required inputMode="decimal" value={form.value} onChange={(e) => setForm((x) => ({ ...x, value: e.target.value }))} />
          <Button block={false} disabled={!valid} onClick={() => (existing ? setConfirm(existing) : publish())}>
            Publish
          </Button>
        </div>
      </Panel>
      {BENCHMARKS.map((b) => {
        const published = s.fixings.filter((f) => f.benchmark === b).map((f) => ({ ...f, id: `${b}|${f.resetDate}` }));
        const unpublished = [...new Set(scheduled.filter((x) => x.benchmark === b && !has(b, x.reset)).map((x) => x.reset))].map((r) => ({ id: `${b}|${r}`, benchmark: b, resetDate: r, value: null }));
        const rows = [...published, ...unpublished].sort((x, y) => (x.resetDate < y.resetDate ? 1 : -1));
        const usedBy = (r) => floats.filter((c) => c.rate.benchmark === b && c.rate.resets.includes(r));
        return (
          <Panel key={b} title={b} count={published.length}>
            <DataTable
              compact
              pageSize={8}
              rows={rows}
              columns={[
                { key: 'reset', header: 'Reset date', render: (f) => day(f.resetDate) },
                {
                  key: 'value',
                  header: 'Fixing',
                  align: 'right',
                  render: (f) => (f.value != null ? <b>{f.value.toFixed(2)}%</b> : <StatusPill tone={f.resetDate <= s.businessDate ? 'red' : 'amber'} label={f.resetDate <= s.businessDate ? 'Missing' : 'Due'} />),
                },
                { key: 'by', header: 'Published by / at', render: (f) => (f.value != null ? <span className="acc-two"><span>{f.publishedBy}</span><small>{f.publishedAt ? formatDateTime(f.publishedAt) : '—'} · {f.source}</small></span> : <span className="muted">Not published</span>) },
                {
                  key: 'used',
                  header: 'Used by',
                  render: (f) => {
                    const cs = usedBy(f.resetDate);
                    return cs.length ? (
                      <span className="acc-links">
                        {cs.map((c) => (
                          <Link key={c.id} to={componentPath(c.id)}>
                            {c.instrument}
                          </Link>
                        ))}
                      </span>
                    ) : (
                      <span className="muted">—</span>
                    );
                  },
                },
                { key: 'sup', header: 'Supersedes', render: (f) => (f.supersedes != null ? `${f.supersedes}%` : <span className="muted">—</span>) },
              ]}
              empty={<EmptyState icon={SearchX} title="No fixings yet" />}
            />
          </Panel>
        );
      })}
      {confirm && (
        <Modal
          open
          size="sm"
          title="Correct a published fixing?"
          onClose={() => setConfirm(null)}
          actions={
            <>
              <Button variant="neutral" block={false} onClick={() => setConfirm(null)}>
                Cancel
              </Button>
              <Button block={false} onClick={publish}>
                Publish Correction
              </Button>
            </>
          }
        >
          <p className="acc-modal-text">
            {confirm.benchmark} {day(confirm.resetDate)} is already {confirm.value}%. Publishing {form.value}% supersedes it; components that accrued with {confirm.value}% are corrected by amendment (recompute-and-diff).
          </p>
        </Modal>
      )}
    </div>
  );
}

/* ---------- approval review (opened from Home › My Work) ---------- */
export function AccrualApprovalPage() {
  const { id } = useParams();
  const s = useAccruals();
  const result = useResult();
  const [note, setNote] = useState('');
  const a = s.approvals.find((x) => x.id === id);

  if (!a) {
    return (
      <div className="acc-page">
        <PageHeader backTo="/home" title="Request" actions={<AccrualHeaderActions />} />
        <Panel>
          <EmptyState icon={SearchX} title="Request not found" description="Go back to Home › My Work to pick another." />
        </Panel>
      </div>
    );
  }
  const c = s.components.find((x) => x.id === a.cid);
  const pending = a.status === 'PENDING';
  const me = s.user;
  const preview = a.kind === 'AMEND' && pending && c ? previewAmendment(c, a.change, s.ledger, s.fixings, isLockedIn(s)) : null;
  const may = a.requestedBy !== me;
  const why = a.requestedBy === me ? 'You requested this, so you cannot approve it.' : null;
  const changeText =
    a.kind !== 'AMEND'
      ? `Effective ${day(a.change.eff)}`
      : a.change.kind === 'TENOR'
        ? `Tenor: end ${day(c?.end)} → ${day(a.change.value)}`
        : `${a.change.kind === 'RATE' ? 'Rate' : 'Basis'} → ${a.change.kind === 'RATE' ? `${a.change.value}%` : money(c?.ccy ?? '', a.change.value)} from ${day(a.change.eff)}`;

  return (
    <div className="acc-page">
      <PageHeader
        backTo="/home"
        title={`Request ${a.id}`}
        actions={
          <AccrualHeaderActions>
            {pending && (
              <>
                <Button block={false} variant="neutral" className="btn--sm" disabled={!may} title={why ?? undefined} onClick={() => result(actions.decline(a.id, note.trim()), `Request ${a.id} declined. Nothing changes.`)}>
                  Decline
                </Button>
                <Button block={false} className="btn--sm" disabled={!may} title={why ?? undefined} onClick={() => result(actions.approve(a.id, note.trim()), `Request ${a.id} approved and applied.`)}>
                  Approve and Apply
                </Button>
              </>
            )}
          </AccrualHeaderActions>
        }
      />
      <RecordHero visual={<ShieldCheck size={26} strokeWidth={1.7} />} tag={a.id} title={kindLabel(a.kind)} subtitle={c ? `${c.instrument} · ${c.name} · ${c.customer}` : a.cid} badge={<AccStatus status={a.status} />} />
      {pending &&
        (why ? (
          <p className="acc-alert acc-alert--amber">
            <Info size={16} />
            <span>{why}</span>
          </p>
        ) : (
          <p className="acc-alert acc-alert--green">
            <CheckCircle2 size={16} />
            <span>You may approve or decline this request. Approving applies it at once.</span>
          </p>
        ))}
      <DetailSection
        title="Request"
        fields={[
          ['Component', c ? <Link to={componentPath(c.id)}>{c.instrument} · {c.name}</Link> : a.cid, { span: 2 }],
          ['Requested by', a.requestedBy],
          ['Business date', day(a.businessDate)],
          ['Change', changeText, { span: 2 }],
          ['Requested at', formatDateTime(a.requestedAt)],
          ['Status', <AccStatus status={a.status} />],
          ['Summary', a.summary, { wide: true }],
          ['Reason', a.reason, { wide: true }],
          ...(a.decidedBy ? [['Decided by', `${a.decidedBy} · ${formatDateTime(a.decidedAt)}`, { span: 2 }], ['Note', a.note || '—', { span: 2 }]] : []),
        ]}
      />
      {a.beyondWindow && (
        <p className="acc-alert acc-alert--amber">
          <AlertTriangle size={16} />
          <span>The effective date is more than {BACKDATE_WINDOW_DAYS} days back (BACKDATE_BEYOND_WINDOW).</span>
        </p>
      )}
      {preview && c && (
        <DetailSection title="Recomputed now" actions={<span className="acc-readonly">Preview · nothing applied yet</span>}>
          <div className="acc-tiles">
            <div className="acc-tile">
              <small>Days affected</small>
              <b>{preview.rows.length}</b>
              <span>{preview.rows.length ? `${day(preview.rows[0].date)} → ${day(preview.rows.at(-1).date)}` : 'prospective'}</span>
            </div>
            <div className="acc-tile">
              <small>Net P&L effect</small>
              <b className={preview.delta < 0 ? 'acc-neg' : undefined}>{signed(c.ccy, preview.delta)}</b>
              <span>posted per instrument</span>
            </div>
            <div className={`acc-tile${preview.ppa ? ' is-amber' : ''}`}>
              <small>Period</small>
              <b>{preview.ppa ? 'Prior-period adjustment' : 'Current period'}</b>
              <span>{preview.ppa ? `${preview.rows.filter((r) => r.locked).length} days in a locked month` : 'no locked month touched'}</span>
            </div>
          </div>
          {preview.rows.length > 0 ? (
            <DataTable
              compact
              pageSize={8}
              rows={preview.rows.map((r) => ({ ...r, id: r.date }))}
              columns={[
                { key: 'date', header: 'Date', render: (r) => day(r.date) },
                { key: 'old', header: 'Actual (to reverse)', align: 'right', render: (r) => fmt(r.old) },
                { key: 'new', header: 'Recomputed (new)', align: 'right', render: (r) => fmt(r.new) },
                { key: 'diff', header: 'Difference', align: 'right', render: (r) => <span className={r.new - r.old < 0 ? 'acc-neg' : undefined}>{fmt(r.new - r.old)}</span> },
                { key: 'locked', header: 'Period', render: (r) => (r.locked ? <StatusPill tone="amber" label="Locked → PPA" /> : <span className="muted">Open</span>) },
              ]}
            />
          ) : (
            <p className="acc-banner acc-banner--slate">{preview.summary}</p>
          )}
        </DetailSection>
      )}
      {a.applied && c && (
        <DetailSection
          title="Applied"
          fields={[
            ['Entries appended', String(a.applied.entries)],
            ['Schedule version', `v${a.applied.version}`],
            ['Net P&L effect', signed(c.ccy, a.applied.delta)],
            ['Postings', a.applied.postings.length ? a.applied.postings.map((p) => `${p.debit} → ${p.credit}: ${money(p.ccy, p.amount)}`).join(' · ') : 'None (prospective)', { wide: true }],
          ]}
        />
      )}
      {pending && (
        <Panel title="Note">
          <div className="acc-note">
            <TextAreaField label="Note (optional)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </Panel>
      )}
    </div>
  );
}
