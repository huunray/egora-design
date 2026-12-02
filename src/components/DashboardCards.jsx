import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDownRight, ArrowUpRight, Briefcase, ChevronRight, GripVertical, Layers, LayoutGrid, Maximize2, Plus, X } from 'lucide-react';
import StatusPill from './StatusPill.jsx';
import Button from './Button.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { DetailTable, useCardDetails } from './DashboardDetails.jsx';
import { findCardType } from '../config/dashboardCards.js';
import { BATCH_QUEUES } from '../config/dealProducts.js';
import { DEALS, TRANSACTION_VOLUME, UNSETTLED_DEALS } from '../data/mockData.js';
import { isInWorkflow, useBatches } from '../data/batchDeals.js';
import { STATE_LABEL, useTransfers } from '../data/settlement.js';
import {
  BALANCE_SHEET,
  DESK_PNL,
  DV01_LADDER,
  LCR,
  REPRICING_GAP,
  SECURITIES,
  VAR,
  lcrFigures,
  varTotal,
  CCY_NAME,
  COUNTERPARTY_TYPES,
  FX_POSITIONS,
  HEATMAP,
  HOURS,
  limitRows,
  LIQUIDITY_GAP,
  MATURING,
  MATURITY,
  MONEY_RATES,
  PNL,
  SETTLEMENTS_TODAY,
  TENOR,
  USDNGN,
  VOLUME_SERIES,
  countBy,
  limitUse,
  ngn,
  pct,
  fxRates,
  portfolioYield,
  series,
  useWorkflowTasks,
  yieldPoints,
} from '../data/dashboardData.js';
import { formatCompactMoney, initials, timeAgo } from '../utils/format.js';
import { liveVersion, pendingVersions, useBrRules } from '../data/businessRules.js';
import { useAlerts, useLimits } from '../data/limits.js';
import { useRuns } from '../data/bpRuns.js';
import { grouped, isOverdue, useNotify } from '../data/notifications/store.js';
import { channelLabel } from '../data/notifications/config.js';
import { BUSINESS_DATE } from '../data/marketData/ops.js';
import { rowsOn, tilesOn, useRv } from '../data/revaluation/ops.js';
import './DashboardCards.css';

/* ---------- data the cards read ---------- */

// soft pastel tints (lavender, sky, mint, peach, rose, butter) — .pastel-0 … .pastel-5 in the CSS
const STATUS_PASTEL = { Activated: 2, Pending: 3, Submitted: 0, Matured: 1, Liquidated: 5, Rejected: 4 };
const statusTint = (status) => `pastel-${STATUS_PASTEL[status] ?? 5}`;
const nameTint = (text) => `pastel-${[...String(text)].reduce((h, c) => h + c.charCodeAt(0), 0) % 6}`;

/* ---------- building blocks ---------- */

// a smooth curve through the points (Catmull-Rom as cubic Béziers)
const smooth = (pts) =>
  pts
    .map(([x, y], i) => {
      if (!i) return `M${x.toFixed(1)},${y.toFixed(1)}`;
      const [x0, y0] = pts[i - 2] ?? pts[i - 1];
      const [x1, y1] = pts[i - 1];
      const [x3, y3] = pts[i + 1] ?? [x, y];
      const c = (n) => n.toFixed(1);
      return `C${c(x1 + (x - x0) / 6)},${c(y1 + (y - y0) / 6)} ${c(x - (x3 - x1) / 6)},${c(y - (y3 - y1) / 6)} ${c(x)},${c(y)}`;
    })
    .join(' ');

function Spark({ values, tint = 'pastel-0', height = 34 }) {
  const id = useId();
  const W = 100;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, height - 4 - ((v - min) / (max - min || 1)) * (height - 8)]);
  const d = smooth(pts);
  return (
    <svg className={`dc-spark ${tint}`} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" className="dc-stop-top" />
          <stop offset="100%" className="dc-stop-bottom" />
        </linearGradient>
      </defs>
      <path d={`${d} L${W},${height} L0,${height} Z`} fill={`url(#${id})`} />
      <path d={d} className="dc-spark__line" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// mini columns: one per day, today's in full colour
function MiniBars({ values, tint = 'pastel-0' }) {
  const max = Math.max(...values);
  return (
    <span className={`dc-minibars ${tint}`} aria-hidden="true">
      {values.map((v, i) => (
        <span key={i} className={i === values.length - 1 ? 'is-today' : undefined} style={{ height: `${Math.max(12, (v / max) * 100)}%` }} />
      ))}
    </span>
  );
}

// a progress ring with the share in the middle
function Ring({ value, total, caption, tint = 'pastel-2' }) {
  const share = Math.round((value / (total || 1)) * 100);
  return (
    <span className={`dc-ring ${tint}`}>
      <svg viewBox="0 0 42 42" aria-hidden="true">
        <circle cx="21" cy="21" r="15.915" className="dc-ring__track" />
        <circle cx="21" cy="21" r="15.915" className="dc-ring__fill" strokeDasharray={`${share} ${100 - share}`} strokeDashoffset="25" />
      </svg>
      <b>{share}%</b>
      <small>{caption}</small>
    </span>
  );
}

function Trend({ value, good }) {
  const up = value.startsWith('+');
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`dc-trend${good ? ' is-good' : ' is-bad'}`}>
      <Icon size={12} strokeWidth={2.4} />
      {value}
    </span>
  );
}

// a key figure: the value and its trend, then a visual — `kind` spark | bars | ring
function Figure({ value, trend, good = true, note = 'vs last week', seed, values, kind = 'spark', ring, tint = 'pastel-0' }) {
  return (
    <div className={`dc-figure dc-figure--${kind}`}>
      <div className="dc-figure__main">
        <b className="dc-figure__value">{value}</b>
        <span className="dc-figure__foot">
          {trend && <Trend value={trend} good={good} />}
          <span>{note}</span>
        </span>
      </div>
      {kind === 'spark' && <Spark values={values ?? series(seed, 12, 50, 12)} tint={tint} />}
      {kind === 'bars' && <MiniBars values={series(seed, 12, 50, 14).map((v) => Math.max(8, v))} tint={tint} />}
      {kind === 'ring' && <Ring {...ring} tint={tint} />}
    </div>
  );
}

// daily volume as soft columns, with a flowing 3-day trend line and the peak tagged
function VolumeChart({ data }) {
  const id = useId();
  const W = 400;
  const H = 150;
  const values = data.map((d) => d.value);
  // scaled from a floor below the lowest day, so day-to-day differences show
  const floor = Math.min(...values) * 0.55;
  const max = Math.max(...values) * 1.08;
  const scale = (v) => (v - floor) / (max - floor);
  const peak = values.indexOf(Math.max(...values));
  const avg = values.map((_, i) => {
    const w = values.slice(Math.max(0, i - 1), i + 2);
    return w.reduce((t, v) => t + v, 0) / w.length;
  });
  const pts = avg.map((v, i) => [((i + 0.5) / values.length) * W, H - scale(v) * H]);
  const line = smooth(pts);
  const last = data[data.length - 1];
  const first = data[0];
  const change = ((last.value - first.value) / first.value) * 100;
  return (
    <div className="dc-vol pastel-0">
      <div className="dc-area__head">
        <b>{formatCompactMoney(last.value, 'NGN')}</b>
        <Trend value={`${change >= 0 ? '+' : ''}${change.toFixed(1)}%`} good={change >= 0} />
        <span>since {first.label}</span>
      </div>
      <div className="dc-vol__plot">
        <div className="dc-vol__bars">
          {data.map((d, i) => (
            <span key={d.label} className={`dc-vol__bar${i === values.length - 1 ? ' is-today' : ''}${i === peak ? ' is-peak' : ''}`} style={{ height: `${scale(d.value) * 100}%` }} title={`${d.label}: ${formatCompactMoney(d.value, 'NGN')}`}>
              {i === peak && <em>Peak {formatCompactMoney(d.value, 'NGN')}</em>}
            </span>
          ))}
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" className="dc-stop-fade" />
              <stop offset="100%" className="dc-stop-solid" />
            </linearGradient>
          </defs>
          <path d={line} stroke={`url(#${id})`} className="dc-vol__line" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <div className="dc-axis">
        <span>{first.label}</span>
        <span>{data[Math.floor(data.length / 2)].label}</span>
        <span>Today</span>
      </div>
    </div>
  );
}
// a pastel half-donut with the total in the middle, and a key underneath
function HalfDonut({ data, format = (v) => v, caption }) {
  const [on, setOn] = useState(null);
  const total = data.reduce((t, d) => t + d.value, 0) || 1;
  let start = 0;
  return (
    <div className="dc-half">
      <div className="dc-half__arc">
        <svg viewBox="0 0 200 108" aria-hidden="true">
          <path d="M18 100 A82 82 0 0 1 182 100" pathLength="100" className="dc-half__track" />
          {data.map((d, i) => {
            const share = (d.value / total) * 100;
            const el = (
              <path
                key={d.label}
                d="M18 100 A82 82 0 0 1 182 100"
                pathLength="100"
                className={`dc-half__seg pastel-${i % 6}${on != null && on !== i ? ' is-dim' : ''}`}
                strokeDasharray={`${Math.max(0.5, share - 1.2)} 100`}
                strokeDashoffset={-start}
              />
            );
            start += share;
            return el;
          })}
        </svg>
        <span className="dc-half__total">
          <b>{format(total)}</b>
          {caption ?? `deals · ${data.length} products`}
        </span>
      </div>
      <ul className="dc-half__keys">
        {data.map((d, i) => (
          <li key={d.label} className={`pastel-${i % 6}`} onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)}>
            <span className="dc-sq" />
            <span className="dc-keys__label">{d.label}</span>
            <b>{format(d.value)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

// concentric rings, one per status, each filled to its share
function StatusRings({ data }) {
  const total = data.reduce((t, d) => t + d.value, 0) || 1;
  const rows = data.slice(0, 4);
  return (
    <div className="dc-rings">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        {rows.map((d, i) => {
          const r = 52 - i * 12;
          const c = 2 * Math.PI * r;
          return (
            <g key={d.label} className={statusTint(d.label)}>
              <circle cx="60" cy="60" r={r} className="dc-rings__track" />
              <circle cx="60" cy="60" r={r} className="dc-rings__fill" strokeDasharray={`${(d.value / total) * c} ${c}`} transform="rotate(-90 60 60)" />
            </g>
          );
        })}
      </svg>
      <ul className="dc-keys">
        {rows.map((d) => (
          <li key={d.label} className={statusTint(d.label)}>
            <span className="dc-dot" />
            <span className="dc-keys__label">{d.label}</span>
            <small>{pct(d.value, total)}</small>
            <b>{d.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

// a timeline of bubbles: each bucket's balance as a circle on one line, the largest in colour
function Bubbles({ data }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="dc-bubbles">
      {data.map((d, i) => (
        <div key={d.label} className={`dc-bubbles__col pastel-${i % 6}${d.value === max ? ' is-peak' : ''}`}>
          <b>{formatCompactMoney(d.value, 'NGN')}</b>
          <span className="dc-bubbles__slot">
            <span className="dc-bubbles__dot" style={{ '--s': `${20 + Math.sqrt(d.value / max) * 52}px` }} />
          </span>
          <small>{d.label}</small>
        </div>
      ))}
    </div>
  );
}

// the approval queues as soft pastel steps joined by arrows: count, name, and its share of what's waiting
function QueueSteps({ tasks }) {
  const counts = countBy(tasks, 'to');
  const steps = BATCH_QUEUES.map((q) => ({ label: q, value: counts.find((c) => c.label === q)?.value ?? 0 }));
  const others = counts.filter((c) => !BATCH_QUEUES.includes(c.label));
  const total = steps.reduce((t, q) => t + q.value, 0) || 1;
  const max = Math.max(...steps.map((q) => q.value));
  return (
    <div className="dc-qsteps">
      <div className="dc-qsteps__row">
        {steps.map((q, i) => (
          <Fragment key={q.label}>
            {i > 0 && <ChevronRight size={14} className="dc-qsteps__arrow" aria-hidden="true" />}
            <div className={`dc-qstep pastel-${i}${q.value === max && max > 0 ? ' is-busiest' : ''}`}>
              <span className="dc-qstep__top">
                <b>{q.value}</b>
                {q.value === max && max > 0 && <em>Busiest</em>}
              </span>
              <span className="dc-qstep__name">{q.label}</span>
              <span className="dc-qstep__bar">
                <i style={{ width: pct(q.value, total) }} />
              </span>
              <small>{pct(q.value, total)} of waiting</small>
            </div>
          </Fragment>
        ))}
      </div>
      <div className="dc-qsteps__foot">
        <span>
          <b>{tasks.length}</b> waiting across the queues
        </span>
        {others.slice(0, 2).map((o) => (
          <span key={o.label} className="dc-chip">
            {o.label} · {o.value}
          </span>
        ))}
      </div>
    </div>
  );
}

// the currency split: one bar, then each currency's share large, with its amount
function CurrencySplit() {
  const by = new Map();
  DEALS.forEach((d) => {
    const c = by.get(d.currency) ?? { value: 0, deals: 0 };
    by.set(d.currency, { value: c.value + d.balance, deals: c.deals + 1 });
  });
  const rows = [...by].map(([ccy, c]) => ({ ccy, ...c, ngn: ngn(c.value, ccy) })).sort((a, b) => b.ngn - a.ngn);
  const total = rows.reduce((t, r) => t + r.ngn, 0);
  return (
    <div className="dc-split">
      <div className="dc-bar">
        {rows.map((r, i) => (
          <span key={r.ccy} className={`pastel-${i}`} style={{ flexGrow: r.ngn }} />
        ))}
      </div>
      <div className="dc-split__cols">
        {rows.map((r, i) => (
          <div key={r.ccy} className={`dc-split__col pastel-${i}`}>
            <span className="dc-split__ccy">
              <span className="dc-sq" />
              {r.ccy} · {CCY_NAME[r.ccy] ?? r.ccy}
            </span>
            <b className="dc-split__pct">{pct(r.ngn, total)}</b>
            <span className="dc-split__amt">
              {formatCompactMoney(r.value, r.ccy)} · {r.deals} deals
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function RecentDeals() {
  const rows = [...DEALS].sort((a, b) => b.trade.localeCompare(a.trade)).slice(0, 5);
  return (
    <ul className="dc-list">
      {rows.map((d) => (
        <li key={d.ref}>
          <span className={`dc-avatar ${nameTint(d.counterparty)}`}>{initials(d.counterparty)}</span>
          <span className="dc-list__text">
            <b>{d.counterparty}</b>
            <small>
              {d.ref} · {d.product}
            </small>
          </span>
          <span className="dc-list__end">
            <b>{formatCompactMoney(d.start, d.currency)}</b>
            <StatusPill status={d.status} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function ApprovalList({ tasks }) {
  return (
    <ul className="dc-list">
      {tasks.slice(0, 5).map((t) => {
        const Icon = t.category === 'batch' ? Layers : Briefcase;
        return (
          <li key={`${t.category}-${t.ref}`}>
            <span className={`dc-icon ${t.category === 'batch' ? 'pastel-1' : 'pastel-0'}`}>
              <Icon size={14} />
            </span>
            <span className="dc-list__text">
              <b>{t.ref}</b>
              <small>{t.product}</small>
            </span>
            <span className="dc-list__end">
              <span className="dc-chip">{t.to}</span>
              <small>{timeAgo(t.submitted)}</small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// top counterparties: their share of all balances as one bar, then a clean ranked list
function TopCounterparties() {
  const by = new Map();
  DEALS.forEach((d) => by.set(d.counterparty, (by.get(d.counterparty) ?? 0) + ngn(d.balance, d.currency)));
  const all = [...by].sort((a, b) => b[1] - a[1]);
  const total = all.reduce((t, [, v]) => t + v, 0);
  const top = all.slice(0, 5);
  const rest = total - top.reduce((t, [, v]) => t + v, 0);
  return (
    <div className="dc-sharelist">
      <div className="dc-bar">
        {top.map(([name, v], i) => (
          <span key={name} className={`pastel-${i}`} style={{ flexGrow: v }} title={name} />
        ))}
        {rest > 0 && <span className="dc-others" style={{ flexGrow: rest }} title="Others" />}
      </div>
      <ol className="dc-keys dc-keys--rows">
        {top.map(([name, v], i) => (
          <li key={name} className={`pastel-${i}`}>
            <span className="dc-sq" />
            <span className="dc-keys__label">{name}</span>
            <small>{pct(v, total)}</small>
            <b>{formatCompactMoney(v, 'NGN')}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}

// small rate tiles on soft pastel tints: name, rate, change and a sparkline
function RateTiles({ items, unit = '%' }) {
  return (
    <div className="dc-tiles">
      {items.map((r, i) => {
        const up = r.change >= 0;
        return (
          <div key={r.id} className={`dc-tile pastel-${i % 6}`}>
            <span className="dc-tile__pair">{r.symbol}</span>
            <b className="dc-tile__rate">{r.last}</b>
            <span className={`dc-tile__change${r.change === 0 ? '' : up ? ' is-up' : ' is-down'}`}>
              {r.change === 0 ? 'Unchanged' : `${up ? '+' : ''}${r.change}${r.unit ?? unit}`}
            </span>
            <Spark values={series(i + 1, 10, 50, up ? 6 : -6).map((v, j) => v + (up ? j : -j) * 1.4)} tint={up ? 'pastel-2' : 'pastel-4'} height={22} />
          </div>
        );
      })}
    </div>
  );
}

function YieldCurve() {
  const id = useId();
  const pts = yieldPoints();
  const min = Math.min(...pts.map((p) => p.rate)) - 2;
  const max = Math.max(...pts.map((p) => p.rate)) + 2;
  const W = 400;
  const H = 120;
  const xy = pts.map((p, i) => [24 + (i / (pts.length - 1)) * (W - 48), H - ((p.rate - min) / (max - min)) * H]);
  // a smooth curve through the points
  const d = xy.map(([x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = xy[i - 1];
    const cx = (px + x) / 2;
    return `C${cx},${py} ${cx},${y} ${x},${y}`;
  }).join(' ');
  return (
    <div className="dc-curve pastel-1">
      <div className="dc-curve__plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" className="dc-stop-top" />
              <stop offset="100%" className="dc-stop-bottom" />
            </linearGradient>
          </defs>
          <path d={`${d} L${xy[xy.length - 1][0]},${H} L${xy[0][0]},${H} Z`} fill={`url(#${id})`} />
          <path d={d} className="dc-curve__line" vectorEffect="non-scaling-stroke" />
        </svg>
        {pts.map((p, i) => (
          <span key={p.name} className="dc-curve__pt" style={{ left: `${(xy[i][0] / W) * 100}%`, top: `${(xy[i][1] / H) * 100}%` }} title={p.name}>
            <b>{p.rate.toFixed(2)}%</b>
          </span>
        ))}
      </div>
      <div className="dc-curve__axis">
        {pts.map((p, i) => (
          <span key={p.name} style={{ left: `${(xy[i][0] / W) * 100}%` }}>
            {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- more visuals ---------- */

// horizontal pastel bars with a share
function PastelBars({ data, format = (v) => v }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  const total = data.reduce((t, d) => t + d.value, 0);
  return (
    <ul className="dc-pbars">
      {data.map((d, i) => (
        <li key={d.label} className={`pastel-${i % 6}`}>
          <span className="dc-pbars__label">{d.label}</span>
          <span className="dc-pbars__track">
            <span style={{ width: `${(d.value / max) * 100}%` }} />
          </span>
          <b>{format(d.value)}</b>
          <small>{pct(d.value, total)}</small>
        </li>
      ))}
    </ul>
  );
}

const signedMoney = (v) => `${v >= 0 ? '+' : '−'}${formatCompactMoney(Math.abs(v), 'NGN')}`;

// daily P&L, kept simple: the two-week total, one smooth area of how it built up day by day, and three quiet
// figures underneath (today, the best and the worst day)
function PnlChart({ data }) {
  const id = useId();
  const W = 400;
  const H = 120;
  let run = 0;
  const cum = data.map((d) => (run += d.value));
  const hi = Math.max(...cum, 0);
  const lo = Math.min(...cum, 0);
  const pad = (hi - lo) * 0.12 || 1;
  const y = (v) => H - ((v - lo + pad) / (hi - lo + pad * 2)) * H;
  const pts = cum.map((v, k) => [(k / (cum.length - 1)) * W, y(v)]);
  const line = smooth(pts);
  const [ex, ey] = pts[pts.length - 1];
  const total = cum[cum.length - 1];
  const best = data.reduce((a, b) => (b.value > a.value ? b : a));
  const worst = data.reduce((a, b) => (b.value < a.value ? b : a));
  const today = data[data.length - 1];
  return (
    <div className={`dc-pnl ${total >= 0 ? 'pastel-2' : 'pastel-4'}`}>
      <div className="dc-area__head">
        <b className={total >= 0 ? 'dc-pos' : 'dc-neg'}>{signedMoney(total)}</b>
        <span>over 14 days</span>
      </div>
      <div className="dc-pnl__plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" className="dc-stop-top" />
              <stop offset="100%" className="dc-stop-bottom" />
            </linearGradient>
          </defs>
          {lo < 0 && <line x1="0" x2={W} y1={y(0)} y2={y(0)} className="dc-pnl__zero" vectorEffect="non-scaling-stroke" />}
          <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />
          <path d={line} className="dc-pnl__line" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="dc-pnl__end" style={{ left: `${(ex / W) * 100}%`, top: `${(ey / H) * 100}%` }} />
      </div>
      <div className="dc-axis">
        <span>{data[0].label}</span>
        <span>Today</span>
      </div>
      <div className="dc-pnl__figs">
        <span>
          <small>Today</small>
          <b className={today.value >= 0 ? 'dc-pos' : 'dc-neg'}>{signedMoney(today.value)}</b>
        </span>
        <span>
          <small>Best · {best.label}</small>
          <b className="dc-pos">{signedMoney(best.value)}</b>
        </span>
        <span>
          <small>Worst · {worst.label}</small>
          <b className={worst.value >= 0 ? 'dc-pos' : 'dc-neg'}>{signedMoney(worst.value)}</b>
        </span>
      </div>
    </div>
  );
}

// deals booked by weekday × hour, darker pastel = busier
function Heatmap() {
  const max = Math.max(...HEATMAP.flatMap((r) => r.counts), 1);
  const busiest = HEATMAP.flatMap((r) => r.counts.map((n, c) => ({ day: r.day, hour: HOURS[c], n }))).sort((a, b) => b.n - a.n)[0];
  return (
    <div className="dc-heat pastel-0">
      <div className="dc-heat__grid" style={{ gridTemplateColumns: `34px repeat(${HOURS.length}, 1fr)` }}>
        <span />
        {HOURS.map((h) => (
          <span key={h} className="dc-heat__hour">
            {h}
          </span>
        ))}
        {HEATMAP.map((r) => (
          <Fragment key={r.day}>
            <span className="dc-heat__day">{r.day}</span>
            {r.counts.map((n, c) => (
              <span key={c} className="dc-heat__cell" style={{ '--a': `${8 + (n / max) * 72}%` }} title={`${r.day} ${HOURS[c]}:00 — ${n} deals`} />
            ))}
          </Fragment>
        ))}
      </div>
      <div className="dc-heat__foot">
        <span>
          Busiest <b>{busiest.day} {busiest.hour}:00</b> · {busiest.n} deals
        </span>
        <span className="dc-heat__scale">
          Fewer
          {[12, 30, 50, 70].map((a) => (
            <i key={a} style={{ '--a': `${a}%` }} />
          ))}
          More
        </span>
      </div>
    </div>
  );
}

// inflows (mint) and outflows (rose) side by side per bucket, with the net gap under each
function PairedBars({ data }) {
  const max = Math.max(...data.flatMap((d) => [d.inflow, d.outflow]), 1);
  return (
    <div className="dc-paired">
      <div className="dc-paired__plot">
        {data.map((d) => {
          const gap = d.inflow - d.outflow;
          return (
            <div key={d.label} className="dc-paired__group">
              <span className="dc-paired__bars">
                <i className="pastel-2" style={{ height: `${(d.inflow / max) * 100}%` }} title={`In ${formatCompactMoney(d.inflow, 'NGN')}`} />
                <i className="pastel-4" style={{ height: `${(d.outflow / max) * 100}%` }} title={`Out ${formatCompactMoney(d.outflow, 'NGN')}`} />
              </span>
              <small>{d.label}</small>
              <b className={gap >= 0 ? 'dc-pos' : 'dc-neg'}>{`${gap >= 0 ? '+' : '−'}${formatCompactMoney(Math.abs(gap), 'NGN')}`}</b>
            </div>
          );
        })}
      </div>
      <div className="dc-legend-row">
        <span className="pastel-2">
          <span className="dc-sq" /> Inflows
        </span>
        <span className="pastel-4">
          <span className="dc-sq" /> Outflows
        </span>
      </div>
    </div>
  );
}

// a 30-day area with the high and low marked
function TrendArea({ data, format = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2 }) }) {
  const id = useId();
  const W = 400;
  const H = 130;
  const values = data.map((d) => d.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = (hi - lo) * 0.18 || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - ((v - lo + pad) / (hi - lo + pad * 2)) * H]);
  const line = smooth(pts);
  const last = data[data.length - 1];
  const change = ((last.value - data[0].value) / data[0].value) * 100;
  const mark = (v) => {
    const i = values.indexOf(v);
    return { left: `${(pts[i][0] / W) * 100}%`, top: `${(pts[i][1] / H) * 100}%` };
  };
  return (
    <div className="dc-trend-area pastel-1">
      <div className="dc-area__head">
        <b>{format(last.value)}</b>
        <Trend value={`${change >= 0 ? '+' : ''}${change.toFixed(2)}%`} good={change <= 0} />
        <span>in 30 days</span>
      </div>
      <div className="dc-trend-area__plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" className="dc-stop-top" />
              <stop offset="100%" className="dc-stop-bottom" />
            </linearGradient>
          </defs>
          <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />
          <path d={line} className="dc-curve__line" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="dc-trend-area__mark is-hi" style={mark(hi)}>
          <b>High {format(hi)}</b>
        </span>
        <span className="dc-trend-area__mark is-lo" style={mark(lo)}>
          <b>Low {format(lo)}</b>
        </span>
      </div>
      <div className="dc-axis">
        <span>{data[0].label}</span>
        <span>{data[Math.floor(data.length / 2)].label}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

/* ---------- treasury analytics ---------- */

// two stacked bars, assets and what funds them, each split into its parts; the key underneath
function BalanceSheet() {
  const rows = [
    { label: 'Assets', parts: BALANCE_SHEET.assets, from: 0 },
    { label: 'Liabilities & equity', parts: BALANCE_SHEET.liabilities, from: 1 },
  ];
  return (
    <div className="dc-bs">
      {rows.map((r) => {
        const total = r.parts.reduce((t, p) => t + p.value, 0);
        return (
          <div key={r.label} className="dc-bs__row">
            <div className="dc-bs__head">
              <span>{r.label}</span>
              <b>{formatCompactMoney(total, 'NGN')}</b>
            </div>
            <div className="dc-bs__bar">
              {r.parts.map((p, i) => (
                <i key={p.label} className={`pastel-${(r.from + i) % 6}`} style={{ flexGrow: p.value }} title={`${p.label}: ${formatCompactMoney(p.value, 'NGN')} · ${pct(p.value, total)}`} />
              ))}
            </div>
            <ul className="dc-bs__keys">
              {r.parts.map((p, i) => (
                <li key={p.label} className={`pastel-${(r.from + i) % 6}`}>
                  <span className="dc-sq" />
                  <span className="dc-keys__label">{p.label}</span>
                  <b>{formatCompactMoney(p.value, 'NGN')}</b>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

// columns above (mint) or below (rose) a zero line, the figure under each bucket
function GapBars({ data, cumulative = false }) {
  // one scale for both sides; each side only as tall as its largest bar, so an all-negative ladder has no empty half
  const up = Math.max(0, ...data.map((d) => d.value));
  const down = Math.max(0, ...data.map((d) => -d.value));
  const scale = 140 / (up + down || 1);
  const amount = (v) => `${v >= 0 ? '+' : '−'}${formatCompactMoney(Math.abs(v), 'NGN')}`;
  let run = 0;
  return (
    <div className="dc-gap" style={{ '--up': `${Math.round(up * scale)}px`, '--down': `${Math.round(down * scale)}px` }}>
      {data.map((d) => {
        run += d.value;
        const h = Math.max(2, Math.abs(d.value) * scale);
        return (
          <div key={d.label} className="dc-gap__col" title={`${d.label}: ${amount(d.value)}${cumulative ? ` · cumulative ${amount(run)}` : ''}`}>
            <span className="dc-gap__up">{d.value >= 0 && <i className="pastel-2" style={{ height: h }} />}</span>
            <span className="dc-gap__down">{d.value < 0 && <i className="pastel-4" style={{ height: h }} />}</span>
            <small>{d.label}</small>
            <b className={d.value >= 0 ? 'dc-pos' : 'dc-neg'}>{amount(d.value)}</b>
          </div>
        );
      })}
    </div>
  );
}

// one row per desk: today's P&L as a bar either side of zero, month and year to date beside it
function DeskPnl() {
  const max = Math.max(...DESK_PNL.map((d) => Math.abs(d.today)), 1);
  const total = DESK_PNL.reduce((t, d) => t + d.today, 0);
  return (
    <div className="dc-desk">
      <div className="dc-area__head">
        <b className={total >= 0 ? 'dc-pos' : 'dc-neg'}>{signedMoney(total)}</b>
        <span>today, all desks</span>
      </div>
      <ul className="dc-desk__rows">
        <li className="dc-desk__cap">
          <span />
          <span />
          <small>Today</small>
          <small>MTD</small>
          <small>YTD</small>
        </li>
        {DESK_PNL.map((d) => (
          <li key={d.label}>
            <span className="dc-desk__label">{d.label}</span>
            <span className="dc-desk__track">
              <i className={d.today >= 0 ? 'pastel-2 is-up' : 'pastel-4 is-down'} style={{ width: `${(Math.abs(d.today) / max) * 50}%` }} />
            </span>
            <b className={d.today >= 0 ? 'dc-pos' : 'dc-neg'}>{signedMoney(d.today)}</b>
            <small className={d.mtd >= 0 ? 'dc-pos' : 'dc-neg'}>{signedMoney(d.mtd)}</small>
            <small className={d.ytd >= 0 ? 'dc-pos' : 'dc-neg'}>{signedMoney(d.ytd)}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

const daysTo = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(new Date().toDateString())) / 864e5);

function MaturingList() {
  return (
    <ul className="dc-list">
      {MATURING.slice(0, 5).map((m) => {
        const d = new Date(`${m.date}T00:00:00`);
        const n = daysTo(m.date);
        return (
          <li key={m.ref}>
            <span className={`dc-date ${nameTint(m.counterparty)}`}>
              <b>{d.getDate()}</b>
              {d.toLocaleDateString('en-GB', { month: 'short' })}
            </span>
            <span className="dc-list__text">
              <b>{m.counterparty}</b>
              <small>
                {m.ref} · {m.product}
              </small>
            </span>
            <span className="dc-list__end">
              <b>{formatCompactMoney(m.amount, m.currency)}</b>
              <small>{n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`}</small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function LimitList() {
  const rows = [...limitRows(useLimits())].sort((a, b) => b.used / b.limit - a.used / a.limit).slice(0, 5);
  return (
    <ul className="dc-limits">
      {rows.map((l) => {
        const share = l.used / l.limit;
        const tint = share >= 0.9 ? 'pastel-4' : share >= 0.75 ? 'pastel-3' : 'pastel-2';
        return (
          <li key={l.id} className={tint}>
            <span className="dc-limits__line">
              <b>{l.name}</b>
              <span className="dc-limits__pct">{pct(l.used, l.limit)}</span>
            </span>
            <span className="dc-limits__track">
              <span style={{ width: `${Math.min(100, share * 100)}%` }} />
            </span>
            <small>
              {formatCompactMoney(l.used, 'NGN')} of {formatCompactMoney(l.limit, 'NGN')}
            </small>
          </li>
        );
      })}
    </ul>
  );
}

function BatchList() {
  const batches = useBatches();
  return (
    <ul className="dc-list">
      {batches.slice(0, 5).map((b) => (
        <li key={b.ref}>
          <span className="dc-icon pastel-1">
            <Layers size={14} />
          </span>
          <span className="dc-list__text">
            <b>{b.ref}</b>
            <small>
              {b.product} · {b.subType} · {b.dealCount} deals
            </small>
          </span>
          <span className="dc-list__end">
            <StatusPill status={b.status} />
            <small>{timeAgo(b.submittedAt)}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- one card's content ---------- */

// live batch figures
function BatchFigure() {
  const waiting = useBatches().filter(isInWorkflow);
  return <Figure value={waiting.length} note={`${waiting.reduce((t, b) => t + b.dealCount, 0)} deals awaiting approval`} seed={10} kind="bars" tint="pastel-3" />;
}

// Notifications: delivered on at least one channel, and acknowledgements awaited
function NotifyFigure() {
  const s = useNotify();
  const sent = grouped(s.log);
  const ok = sent.filter((n) => n.ms.some((m) => ['Delivered', 'Printed'].includes(m.status))).length;
  const waiting = s.acks.filter((a) => a.status === 'Pending' || isOverdue(a)).length;
  return <Figure value={`${sent.length ? Math.round((ok / sent.length) * 1000) / 10 : 0}%`} note={`delivered · ${waiting} acknowledgement${waiting === 1 ? '' : 's'} awaited`} seed={11} kind="ring" tint="pastel-2" ring={{ value: ok, total: sent.length || 1, caption: 'delivered' }} />;
}

function NotifyChannels() {
  const s = useNotify();
  const by = {};
  s.log.forEach((m) => (by[m.method] = (by[m.method] ?? 0) + 1));
  return <PastelBars data={Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: channelLabel(k), value: v }))} />;
}

// Configuration › Market Risks › Revaluation: today's run, valued against flagged
function RevalFigure() {
  useRv();
  const t = tilesOn(BUSINESS_DATE);
  const flagged = t.last + t.prev + t.rejected;
  return <Figure value={`${t.items ? Math.round((t.valued / t.items) * 1000) / 10 : 0}%`} note={`valued · ${flagged} flagged · ${t.accepted} accepted`} seed={12} kind="ring" tint="pastel-0" ring={{ value: t.valued, total: t.items || 1, caption: 'valued' }} />;
}

// today's fair values by IFRS 13 level (absolute values, so liabilities count too)
function FairValueLevels() {
  useRv();
  const by = [0, 0, 0];
  rowsOn(BUSINESS_DATE).forEach((r) => (by[r.snap.level - 1] += Math.abs(r.snap.fvBase)));
  return <HalfDonut data={['Level 1 · market price', 'Level 2 · from curves', 'Level 3 · manual'].map((label, i) => ({ label, value: by[i] }))} format={(v) => formatCompactMoney(v, 'NGN')} caption="fair value · today" />;
}

function BatchStatus() {
  return <StatusRings data={countBy(useBatches(), 'status')} />;
}

// live settlement figures (Configuration › Settlement › Transfer Workbench)
function TransferExceptions() {
  const transfers = useTransfers();
  const held = transfers.filter((t) => t.exception);
  return <Figure value={held.length} note={`${transfers.filter((t) => t.state === 'PENDING_SETTLEMENT').length} transfers pending settlement`} seed={11} kind="bars" tint="pastel-4" />;
}

// Configuration › Limits: every limit, by status
function LimitStates() {
  return <StatusRings data={countBy(useLimits(), 'status')} />;
}

// Configuration › Limits › Breach & Alerts: the alerts still open, worst first
function LimitAlertList() {
  const rows = useAlerts()
    .filter((a) => a.status !== 'Resolved')
    .sort((a, b) => b.usage - a.usage)
    .slice(0, 5);
  if (!rows.length) return <p className="dc-empty">No open limit alerts</p>;
  return (
    <ul className="dc-limits">
      {rows.map((a) => {
        const tint = a.usage > 100 ? 'pastel-4' : a.usage >= 80 ? 'pastel-3' : 'pastel-2';
        return (
          <li key={a.id} className={tint}>
            <span className="dc-limits__line">
              <b>{a.type}</b>
              <span className="dc-limits__pct">{a.usage.toFixed(2)}%</span>
            </span>
            <span className="dc-limits__track">
              <span style={{ width: `${Math.min(100, a.usage)}%` }} />
            </span>
            <small>
              {a.id} · {a.limitId} · {a.status}
            </small>
          </li>
        );
      })}
    </ul>
  );
}

// Business Process › Workflow History: every run
function RunStates() {
  return <StatusRings data={countBy(useRuns(), 'status')} />;
}

// Configuration › Business Rules: each rule by where it stands (waiting for approval, live, or not live yet)
const brRuleStatus = (r) => (pendingVersions(r).length ? 'Pending approval' : liveVersion(r) ? 'Live' : 'Draft');
function RuleStates() {
  return <StatusRings data={countBy(useBrRules().map((r) => ({ status: brRuleStatus(r) })), 'status')} />;
}

function TransferStates() {
  return <StatusRings data={countBy(useTransfers().map((t) => ({ state: STATE_LABEL[t.state] })), 'state')} />;
}

export function CardBody({ type }) {
  const tasks = useWorkflowTasks();
  const waiting = tasks.filter((t) => ['Submitted', 'Pending'].includes(t.status));
  switch (type) {
    case 'kpi-volume':
      return <Figure value={formatCompactMoney(TRANSACTION_VOLUME.NGN, 'NGN')} trend="+12%" seed={1} tint="pastel-0" />;
    case 'kpi-pending':
      return <Figure value={waiting.length} trend="+14%" good={false} seed={2} kind="bars" tint="pastel-3" />;
    case 'kpi-unsettled':
      return <Figure value={UNSETTLED_DEALS} trend="-8%" seed={3} tint="pastel-4" />;
    case 'kpi-activated': {
      const active = DEALS.filter((d) => d.status === 'Activated').length;
      return <Figure value={active} trend="+6%" seed={4} kind="ring" tint="pastel-2" ring={{ value: active, total: DEALS.length, caption: `of ${DEALS.length} deals` }} />;
    }
    case 'chart-volume':
      return <VolumeChart data={VOLUME_SERIES} />;
    case 'chart-product':
      return <HalfDonut data={countBy(DEALS, 'product').slice(0, 6)} />;
    case 'chart-status':
      return <StatusRings data={countBy(DEALS, 'status')} />;
    case 'chart-currency':
      return <CurrencySplit />;
    case 'chart-maturity':
      return <Bubbles data={MATURITY} />;
    case 'chart-queue':
      return <QueueSteps tasks={waiting} />;
    case 'table-recent':
      return <RecentDeals />;
    case 'table-workflow':
      return <ApprovalList tasks={waiting} />;
    case 'table-counterparties':
      return <TopCounterparties />;
    case 'market-fx':
      return <RateTiles items={fxRates()} />;
    case 'market-bills':
      return <YieldCurve />;
    case 'kpi-matured':
      return <Figure value={DEALS.filter((d) => d.status === 'Matured').length} trend="+3%" seed={5} tint="pastel-5" />;
    case 'kpi-settlements': {
      const value = SETTLEMENTS_TODAY.reduce((t, x) => t + ngn(x.amount, x.currency), 0);
      return <Figure value={SETTLEMENTS_TODAY.length} note={`${formatCompactMoney(value, 'NGN')} to settle today`} seed={6} kind="bars" tint="pastel-1" />;
    }
    case 'kpi-limit': {
      const use = limitUse();
      return <Figure value={pct(use.used, use.limit)} trend="+5%" good={false} seed={7} kind="ring" tint="pastel-4" ring={{ value: use.used, total: use.limit, caption: 'of approved limits' }} />;
    }
    case 'kpi-fxpos': {
      const net = FX_POSITIONS.reduce((t, p) => t + ngn(p.position, p.ccy) / ngn(1, 'USD'), 0);
      return <Figure value={`${net >= 0 ? '' : '−'}$${(Math.abs(net) / 1e6).toFixed(1)}M`} trend="+$0.4M" note={net >= 0 ? 'net long · USD equivalent' : 'net short · USD equivalent'} seed={8} tint="pastel-2" />;
    }
    case 'kpi-batches': {
      return <BatchFigure />;
    }
    case 'kpi-ntf-delivery':
      return <NotifyFigure />;
    case 'chart-ntf-channels':
      return <NotifyChannels />;
    case 'kpi-reval-run':
      return <RevalFigure />;
    case 'chart-fv-levels':
      return <FairValueLevels />;
    case 'kpi-yield':
      return <Figure value={`${portfolioYield().toFixed(1)}%`} trend="+0.3 pts" seed={9} tint="pastel-0" note="weighted, vs last month" />;
    case 'chart-tenor':
      return <PastelBars data={TENOR} />;
    case 'chart-cptype':
      return <HalfDonut data={COUNTERPARTY_TYPES} format={(v) => formatCompactMoney(v, 'NGN')} caption={`exposure · ${COUNTERPARTY_TYPES.length} types`} />;
    case 'chart-pnl':
      return <PnlChart data={PNL} />;
    case 'chart-heatmap':
      return <Heatmap />;
    case 'chart-batch-status':
      return <BatchStatus />;
    case 'chart-liquidity':
      return <PairedBars data={LIQUIDITY_GAP} />;
    case 'list-maturing':
      return <MaturingList />;
    case 'list-limits':
      return <LimitList />;
    case 'list-batches':
      return <BatchList />;
    case 'market-money':
      return <RateTiles items={MONEY_RATES} />;
    case 'market-usdngn':
      return <TrendArea data={USDNGN} />;
    case 'kpi-transfer-exceptions':
      return <TransferExceptions />;
    case 'chart-transfer-states':
      return <TransferStates />;
    case 'chart-rule-status':
      return <RuleStates />;
    case 'chart-limit-status':
      return <LimitStates />;
    case 'list-limit-alerts':
      return <LimitAlertList />;
    case 'chart-run-status':
      return <RunStates />;
    case 'chart-balance-sheet':
      return <BalanceSheet />;
    case 'kpi-lcr': {
      const { ratio } = lcrFigures();
      const prev = LCR.history[LCR.history.length - 2];
      return <Figure value={`${ratio.toFixed(0)}%`} trend={`${ratio >= prev ? '+' : '-'}${Math.abs(ratio - prev).toFixed(0)} pts`} good={ratio >= prev} note={`minimum ${LCR.minimum}%`} values={LCR.history} tint="pastel-2" />;
    }
    case 'chart-repricing':
      return <GapBars data={REPRICING_GAP.map((r) => ({ label: r.label, value: r.rsa - r.rsl }))} cumulative />;
    case 'kpi-var': {
      const total = varTotal();
      return <Figure value={formatCompactMoney(total, 'NGN')} note={`${VAR.horizon}, ${VAR.confidence}`} kind="ring" tint="pastel-4" ring={{ value: total, total: VAR.limit, caption: 'of limit' }} />;
    }
    case 'chart-desk-pnl':
      return <DeskPnl />;
    case 'chart-securities':
      return <HalfDonut data={SECURITIES} format={(v) => formatCompactMoney(v, 'NGN')} caption={`market value · ${SECURITIES.length} instruments`} />;
    case 'chart-dv01':
      return <GapBars data={DV01_LADDER} />;
    default:
      return null;
  }
}

/* ---------- the illustrations in the Add Card dialog: soft shapes in the card's hue ---------- */

export function CardPreview({ kind, hue = 'violet' }) {
  return (
    <svg className={`dc-preview hue-${hue}`} viewBox="0 0 160 72" aria-hidden="true">
      {kind === 'figure' && (
        <>
          <rect x="18" y="20" width="44" height="14" rx="4" className="dc-p-accent" />
          <rect x="18" y="42" width="30" height="7" rx="3.5" className="dc-p-mid" />
          <path d="M84 50 C96 40 104 46 114 36 S132 30 142 22" className="dc-p-stroke" />
        </>
      )}
      {kind === 'line' && (
        <>
          <path d="M12 56 C30 44 42 52 60 38 S94 36 110 26 S134 28 148 16 L148 64 L12 64 Z" className="dc-p-area" />
          <path d="M12 56 C30 44 42 52 60 38 S94 36 110 26 S134 28 148 16" className="dc-p-stroke" />
          <circle cx="148" cy="16" r="3.5" className="dc-p-accent" />
        </>
      )}
      {kind === 'half' && (
        <>
          <path d="M40 60 A40 40 0 0 1 120 60" className="dc-p-arc" />
          <path d="M40 60 A40 40 0 0 1 120 60" pathLength="100" strokeDasharray="38 100" className="dc-p-arc-accent" />
          <rect x="62" y="44" width="36" height="8" rx="4" className="dc-p-mid" />
        </>
      )}
      {kind === 'rings' &&
        [26, 19, 12].map((r, i) => (
          <g key={r}>
            <circle cx="50" cy="36" r={r} className="dc-p-ringthin" />
            <circle cx="50" cy="36" r={r} className="dc-p-ringthin-accent" strokeDasharray={`${[110, 70, 30][i]} 200`} transform="rotate(-90 50 36)" />
          </g>
        ))}
      {kind === 'rings' && [26, 38, 50].map((y, i) => <rect key={y} x="92" y={y - 3} width={[44, 34, 40][i]} height="6" rx="3" className="dc-p-soft" />)}
      {kind === 'bubbles' && (
        <>
          <line x1="12" y1="36" x2="148" y2="36" className="dc-p-line" />
          {[[26, 9], [56, 15], [86, 8], [112, 6], [138, 12]].map(([x, r], i) => (
            <circle key={x} cx={x} cy="36" r={r} className={i === 1 ? 'dc-p-accent' : 'dc-p-mid'} />
          ))}
        </>
      )}
      {kind === 'steps' &&
        [0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect x={12 + i * 36} y="18" width="30" height="36" rx="6" className={i === 1 ? 'dc-p-mid' : 'dc-p-soft'} />
            <rect x={17 + i * 36} y="24" width="12" height="7" rx="2" className={i === 1 ? 'dc-p-accent' : 'dc-p-mid'} />
            <rect x={17 + i * 36} y="44" width="20" height="3" rx="1.5" className="dc-p-accent" />
          </g>
        ))}
      {kind === 'diverging' &&
        [18, 30, 12, 24, 8, 34, 20].map((h, i) => <rect key={i} x={18 + i * 18} y={i % 3 === 2 ? 36 : 36 - h} width="11" height={h} rx="3" className={i % 3 === 2 ? 'dc-p-soft' : i === 5 ? 'dc-p-accent' : 'dc-p-mid'} />)}
      {kind === 'heat' &&
        Array.from({ length: 24 }, (_, k) => <rect key={k} x={18 + (k % 8) * 16} y={14 + Math.floor(k / 8) * 16} width="13" height="13" rx="3" className={[2, 5, 9, 13, 18, 21].includes(k) ? 'dc-p-accent' : k % 3 === 0 ? 'dc-p-mid' : 'dc-p-soft'} />)}
      {kind === 'paired' &&
        [[30, 22], [20, 34], [38, 26], [16, 22], [30, 18]].map(([a, b], i) => (
          <g key={i}>
            <rect x={20 + i * 26} y={60 - a} width="8" height={a} rx="2.5" className="dc-p-accent" />
            <rect x={30 + i * 26} y={60 - b} width="8" height={b} rx="2.5" className="dc-p-mid" />
          </g>
        ))}
      {kind === 'limits' &&
        [14, 32, 50].map((y, i) => (
          <g key={y}>
            <rect x="16" y={y} width="54" height="5" rx="2.5" className="dc-p-mid" />
            <rect x="16" y={y + 9} width="128" height="5" rx="2.5" className="dc-p-soft" />
            <rect x="16" y={y + 9} width={[116, 92, 64][i]} height="5" rx="2.5" className={i ? 'dc-p-mid' : 'dc-p-accent'} />
          </g>
        ))}
      {kind === 'split' && (
        <>
          <rect x="14" y="16" width="84" height="8" rx="4" className="dc-p-accent" />
          <rect x="101" y="16" width="45" height="8" rx="4" className="dc-p-mid" />
          <rect x="14" y="36" width="34" height="14" rx="4" className="dc-p-accent" />
          <rect x="88" y="36" width="26" height="14" rx="4" className="dc-p-mid" />
          <rect x="14" y="56" width="46" height="5" rx="2.5" className="dc-p-soft" />
          <rect x="88" y="56" width="40" height="5" rx="2.5" className="dc-p-soft" />
        </>
      )}
      {kind === 'share' && (
        <>
          {[[14, 48], [64, 36], [102, 24], [128, 18]].map(([x, w], i) => (
            <rect key={x} x={x} y="12" width={w - 2} height="7" rx="3.5" className={i ? (i === 3 ? 'dc-p-soft' : 'dc-p-mid') : 'dc-p-accent'} />
          ))}
          {[30, 44, 58].map((y, i) => (
            <g key={y}>
              <rect x="14" y={y} width="7" height="7" rx="2" className={i ? 'dc-p-mid' : 'dc-p-accent'} />
              <rect x="28" y={y + 1} width={[64, 52, 58][i]} height="5" rx="2.5" className="dc-p-soft" />
              <rect x="122" y={y + 1} width="24" height="5" rx="2.5" className="dc-p-mid" />
            </g>
          ))}
        </>
      )}
      {kind === 'list' &&
        [14, 32, 50].map((y, i) => (
          <g key={y}>
            <circle cx="22" cy={y + 4} r="6" className="dc-p-mid" />
            <rect x="36" y={y} width={[58, 48, 52][i]} height="5" rx="2.5" className="dc-p-accent" />
            <rect x="36" y={y + 8} width="38" height="4" rx="2" className="dc-p-soft" />
            <rect x="116" y={y + 2} width="28" height="8" rx="4" className="dc-p-mid" />
          </g>
        ))}
      {kind === 'stack' &&
        [
          [16, [30, 22, 34, 46]],
          [44, [62, 24, 16, 26]],
        ].map(([y, widths], r) => {
          let x = 14;
          return (
            <g key={y}>
              <rect x="14" y={y - 9} width="38" height="4" rx="2" className="dc-p-mid" />
              {widths.map((w, i) => {
                const el = <rect key={i} x={x} y={y} width={w} height="12" rx="3" className={i === r ? 'dc-p-accent' : i % 2 ? 'dc-p-mid' : 'dc-p-soft'} />;
                x += w + 2;
                return el;
              })}
            </g>
          );
        })}
      {kind === 'hdiverge' && (
        <>
          <line x1="80" y1="8" x2="80" y2="64" className="dc-p-line" />
          {[
            [34, 1],
            [18, -1],
            [24, 1],
            [12, -1],
            [28, 1],
          ].map(([w, dir], i) => (
            <rect key={i} x={dir > 0 ? 80 : 80 - w} y={11 + i * 11} width={w} height="7" rx="3" className={dir > 0 ? (i ? 'dc-p-mid' : 'dc-p-accent') : 'dc-p-soft'} />
          ))}
        </>
      )}
      {kind === 'tiles' &&
        [0, 1, 2].map((i) => (
          <g key={i}>
            <rect x={14 + i * 46} y="14" width="40" height="44" rx="7" className="dc-p-soft" />
            <rect x={20 + i * 46} y="22" width="22" height="5" rx="2.5" className="dc-p-mid" />
            <path d={`M${20 + i * 46} 48 l8 -6 l8 3 l12 -9`} className="dc-p-stroke" />
          </g>
        ))}
    </svg>
  );
}

/* ---------- the dashboard: a 4-column grid; while editing, drag to reorder, pull the right edge to resize, × to remove ---------- */

const COLS = 4;
// narrowest a card may be: key figures 1 column, everything else 2
const minSpan = (t) => (t.span === 1 ? 1 : 2);
const spanOf = (card, t) => Math.min(COLS, Math.max(minSpan(t), card.span ?? t.span));

// Packs the cards into rows of 4 columns in order; a row with room left over grows its cards (widest first)
// so every row fills the width
export function balance(cards) {
  const rows = [];
  let row = [];
  let used = 0;
  cards.forEach((card) => {
    const t = findCardType(card.type);
    if (!t) return;
    const span = spanOf(card, t);
    if (used + span > COLS) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push({ card, t, span });
    used += span;
  });
  if (row.length) rows.push(row);
  rows.forEach((r) => {
    let left = COLS - r.reduce((n, x) => n + x.span, 0);
    const order = [...r].sort((a, b) => b.span - a.span);
    for (let k = 0; left > 0; k = (k + 1) % order.length, left--) order[k].span++;
  });
  return rows.flat();
}

export default function DashboardCanvas({ cards, editing = false, onChange, onAdd }) {
  const [dragId, setDragId] = useState(null);
  const [expanded, setExpanded] = useState(null); // the card type open in the expanded view
  const [removing, setRemoving] = useState(null); // the card waiting for "Remove card?"
  const [resize, setResize] = useState(null); // { id, span } while the edge is being pulled
  const gridRef = useRef(null);

  const moveTo = (overId) => {
    if (!dragId || dragId === overId) return;
    const from = cards.findIndex((c) => c.id === dragId);
    const to = cards.findIndex((c) => c.id === overId);
    const next = [...cards];
    next.splice(to, 0, next.splice(from, 1)[0]);
    onChange(next);
  };

  const setSpan = (id, span) => onChange(cards.map((c) => (c.id === id ? { ...c, span } : c)));

  // pull the right edge: the card snaps to 1–4 columns
  const startResize = (e, card, t) => {
    e.preventDefault();
    e.stopPropagation();
    const grid = gridRef.current.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(gridRef.current).columnGap) || 14;
    const col = (grid.width - gap * (COLS - 1)) / COLS;
    const left = e.currentTarget.closest('.dash-card').getBoundingClientRect().left;
    let span = spanOf(card, t);
    setResize({ id: card.id, span });
    const move = (ev) => {
      span = Math.min(COLS, Math.max(minSpan(t), Math.round((ev.clientX - left + gap) / (col + gap))));
      setResize({ id: card.id, span });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setResize(null);
      setSpan(card.id, span);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // keyboard: ← / → on the edge narrows / widens by a column
  const keyResize = (e, card, t) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    setSpan(card.id, Math.min(COLS, Math.max(minSpan(t), spanOf(card, t) + step)));
  };

  if (cards.length === 0) {
    return (
      <div className="dash-empty">
        <span className="dash-empty__icon">
          <LayoutGrid size={20} />
        </span>
        <b>{editing ? 'Add your first card' : 'This dashboard has no cards'}</b>
        {editing && (
          <Button block={false} onClick={onAdd}>
            <Plus size={16} />
            Add card
          </Button>
        )}
      </div>
    );
  }

  const laidOut = balance(resize ? cards.map((c) => (c.id === resize.id ? { ...c, span: resize.span } : c)) : cards);

  return (
    <div ref={gridRef} className={`dash-grid${editing ? ' is-editing' : ''}${resize ? ' is-resizing' : ''}`}>
      {laidOut.map(({ card: c, t, span }) => {
        const Icon = t.icon;
        return (
          <article
            key={c.id}
            className={`dash-card dash-card--span-${span}${t.span === 1 ? ' dash-card--figure' : ''}${dragId === c.id ? ' is-dragging' : ''}${resize?.id === c.id ? ' is-resized' : ''}`}
            draggable={editing && !resize}
            onDragStart={(e) => {
              setDragId(c.id);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              moveTo(c.id);
            }}
            onDragEnd={() => setDragId(null)}
            onDrop={(e) => e.preventDefault()}
          >
            <header className="dash-card__head">
              {editing && <GripVertical size={14} className="dash-card__grip" aria-hidden="true" />}
              <span className={`dash-card__icon hue-${t.hue}`}>
                <Icon size={13} strokeWidth={2.2} />
              </span>
              <h3>{t.name}</h3>
              {t.meta && !editing && <span className="dash-card__meta">{t.meta}</span>}
              <button type="button" className="dash-card__tool" aria-label={`Expand ${t.name}`} title="Expand" onClick={() => setExpanded(c.type)}>
                <Maximize2 size={13} />
              </button>
              {editing && (
                <button type="button" className="dash-card__remove" aria-label={`Remove ${t.name}`} title="Remove card" onClick={() => setRemoving(c)}>
                  <X size={14} />
                </button>
              )}
            </header>
            <div className="dash-card__body">
              <CardBody type={c.type} />
            </div>
            {editing && (
              <span
                role="slider"
                tabIndex={0}
                aria-label={`Width of ${t.name}`}
                aria-valuemin={minSpan(t)}
                aria-valuemax={COLS}
                aria-valuenow={span}
                aria-valuetext={`${span} of ${COLS} columns`}
                className="dash-card__resize"
                title="Drag to resize"
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={(e) => startResize(e, c, t)}
                onKeyDown={(e) => keyResize(e, c, t)}
              >
                {resize?.id === c.id && <span className="dash-card__width">{span}/4</span>}
              </span>
            )}
          </article>
        );
      })}
      {expanded && <CardExpanded type={expanded} onClose={() => setExpanded(null)} />}
      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove card?"
        message={removing ? `${findCardType(removing.type)?.name} will be removed from this dashboard. You can add it again from Add card.` : ''}
        confirmLabel="Remove card"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          onChange(cards.filter((x) => x.id !== removing.id));
          setRemoving(null);
        }}
      />
    </div>
  );
}

// the expanded view: a pastel header band, the chart beside its headline figures, then a searchable breakdown
function CardExpanded({ type, onClose }) {
  const t = findCardType(type);
  const Icon = t.icon;
  const d = useCardDetails(type);
  const titleId = useId();
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const updated = new Date().toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
  return createPortal(
    <div className="dx">
      <div className="dx__scrim" onClick={onClose} />
      <div className={`dx__card hue-${t.hue}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="dx__hero">
          <span className="dx__icon">
            <Icon size={20} strokeWidth={2} />
          </span>
          <span className="dx__title">
            <h2 id={titleId}>{t.name}</h2>
            <p>{t.description}</p>
          </span>
          <span className="dx__meta">
            {t.meta && <span className="dx__chip">{t.meta}</span>}
            <span className="dx__updated">Updated {updated}</span>
            <button ref={closeRef} type="button" className="dx__close" aria-label="Close" title="Close" onClick={onClose}>
              <X size={16} />
            </button>
          </span>
        </header>
        <div className="dx__body">
          <div className={`dx__top${t.span === 1 ? ' is-figure' : ''}`}>
            <section className="dx__panel dx__chart">
              <span className="dx__label">Overview</span>
              <CardBody type={type} />
            </section>
            {d?.stats?.length > 0 && (
              <aside className="dx__stats">
                {d.stats.map(([label, value], i) => (
                  <div key={label} className={`dx__stat pastel-${i % 6}`}>
                    <small>{label}</small>
                    <b>{value}</b>
                  </div>
                ))}
              </aside>
            )}
          </div>
          {d && <DetailTable d={d} name={t.name} />}
        </div>
      </div>
    </div>,
    document.body
  );
}
