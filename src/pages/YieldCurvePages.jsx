import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCheck, CircleCheck, CircleX, Database, Download, Eye, GitBranch, Hash, History, Loader2, Percent, RefreshCw, TriangleAlert } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Drawer from '../components/Drawer.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import Tabs from '../components/Tabs.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Callout from '../components/Callout.jsx';
import Modal from '../components/Modal.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import { PlainTable } from '../components/RecordTabs.jsx';
import KvTable from '../components/KvTable.jsx';
import FactCards from '../components/FactCard.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useToast } from '../components/Toast.jsx';
import { downloadCsv } from '../utils/csv.js';
import { ProductList } from './ProductPages.jsx';
import { YC_TABS } from '../config/marketRisk.js';
import { debtProductStore } from '../data/products/debt.js';
import { curveByCode, curveDef, curveStore, linkedIn, pricingDef } from '../data/yieldCurves/defs.js';
import { FAILED, USED_BY, acceptPrevious, itemActive, pillarCheck, rebuild, resultsFor, testBuild, useYc, versionById, versionsOf } from '../data/yieldCurves/ops.js';
import { zeroAt } from '../data/yieldCurves/math.js';
import { BUSINESS_DATE, dmy, mdEntityName, useMd } from '../data/marketData/ops.js';
import './CountryPages.css';
import './Products.css';
import './MarketData.css';
import './Revaluation.css';

/*
 * Configuration › Market Risks › Yield Curves and Pricing (EGORA-BRD-YCP-001 v0.2): three small tabs —
 * Curves Definition (SCR-01 A General, B Instruments, C Points and Graph, D Overview), Pricing Setup (SCR-02 A Curves
 * and Rates, B Valuation Methods) and Curve Build Monitor (SCR-03, with SCR-03A Rebuild Curve).
 */

const TONE = { Built: 'green', 'Built with warning': 'amber', 'Failed: previous used': 'red', 'Failed: held': 'red', 'Previous accepted': 'blue' };
const Pill = ({ s }) => <StatusPill tone={TONE[s] ?? 'slate'} label={s} />;
const pct = (x, dp = 4) => (x == null ? '—' : (x * 100).toFixed(dp));

/* ---------- the curve view's own tabs: Points and Graph (SCR-01C), Overview readiness (SCR-01D) ---------- */
curveDef.extraTabs = (r) => [{ id: 'points', label: 'Points and Graph', sections: [{ title: 'Points and Graph', node: <PointsView code={r.v.code} /> }] }];
// the Instruments tab (17 Dec 2026): only Curve Points folds; FX Forward Curves Only and Build Checks sit side by side
// in one plain box with no fold
const PAIRED = ['FX Forward Curves Only', 'Build Checks'];
const shownValue = (x) => (x == null || x === '' || x === '—' ? <span className="rt-none">Not set</span> : x);
curveDef.viewTabs = (r, tabs) =>
  tabs.map((t) => {
    const pair = t.sections.filter((x) => PAIRED.includes(x.title) && x.fields);
    if (pair.length < 2) return t;
    const node = (
      <div className="ycv-pair">
        {pair.map((x) => (
          <section key={x.title}>
            <h4>{x.title}</h4>
            <KvTable rows={x.fields.map(([label, value]) => [label, shownValue(value)])} />
          </section>
        ))}
      </div>
    );
    return { ...t, sections: [...t.sections.filter((x) => !PAIRED.includes(x.title)), { title: 'FX forward and build checks', box: true, node }] };
  });
curveDef.readinessOf = (v) => {
  const rec = curveStore.getAll().find((r) => r.v.code === v.code) ?? { v, version: 1 };
  const items = (v.pillars ?? []).map((p) => p.item);
  const test = v.code ? testBuild(rec) : { ok: false };
  return [
    { ok: items.length > 0 && items.every(itemActive), text: items.length ? `All ${new Set(items).size} market data items Active` : 'No pillars yet' },
    { ok: Boolean(v.calendar), text: `Calendar ${v.calendar || '—'} loaded to 2037` },
    { ok: test.ok, text: test.ok ? 'Test build passed' : 'Test build failed' },
    { ok: linkedIn(v.code), text: linkedIn(v.code) ? 'Linked in Pricing Setup (Curves and Rates)' : 'Not linked in Pricing Setup yet' },
  ];
};
curveDef.actions = (r, toast) => [{ label: 'Test Build', onClick: () => toast(testBuild(r).ok ? testBuild(r).message : testBuild(r).error) }];
// the debt rows are read from each debt product, never edited here (FR-YC-07)
const isGovernment = (v) => /tbill|treasury|fgn|government|sovereign/i.test(`${v.code} ${v.name} ${v.type}`);
pricingDef.extraTabs = () => [
  {
    id: 'debt',
    label: 'Debt Instruments',
    sections: [
      {
        title: 'Debt Instruments (read-only, from each debt product)',
        columns: ['Debt Product', 'Revaluation Price Source', 'Curve if Used', 'No Price'],
        rows: debtProductStore
          .getAll()
          .filter((d) => d.status === 'Active')
          .map((d) => (isGovernment(d.v) ? [`${d.v.code} (government)`, 'Market price, then curve', 'NGN.GOVT.YIELD', 'Curve'] : [`${d.v.code} (${d.v.type?.toLowerCase() ?? 'non-government'})`, 'Market price', '—', 'Stale on Workbench'])),
      },
    ],
  },
];

export function YcPage() {
  const [params, setParams] = useSearchParams();
  const tab = YC_TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'curves';
  return (
    <div className="prd-page mdg-page">
      <PageHeader title="Yield Curves and Pricing" />
      <Panel className="tabs-track mdg-track">
        <Tabs label="Yield Curves and Pricing" value={tab} onChange={(t) => setParams(t === 'curves' ? {} : { tab: t }, { replace: true })} tabs={YC_TABS} />
      </Panel>
      {tab === 'curves' && (
        <Panel>
          <ProductList key="curves" def={curveDef} newButton />
        </Panel>
      )}
      {tab === 'pricing' && (
        <Panel>
          <ProductList key="pricing" def={pricingDef} newButton />
        </Panel>
      )}
      {tab === 'monitor' && <Monitor />}
    </div>
  );
}

/* ---------- SCR-01C Points and Graph (17 Dec 2026): the curve on top, full width and interactive, the points table
 * under it; the date and version pickers and the build facts sit inside the card, clear of its edges ---------- */
export function PointsView({ code, date: given }) {
  useYc();
  const all = versionsOf(code);
  const dates = [...new Set(all.map((v) => v.date))].sort().reverse();
  const [date, setDate] = useState(given ?? dates[0] ?? BUSINESS_DATE);
  const forDate = all.filter((v) => v.date === date);
  const [vid, setVid] = useState(forDate.at(-1)?.id ?? '');
  const v = versionById(forDate.some((x) => x.id === vid) ? vid : forDate.at(-1)?.id);
  // the version of the business day before, to compare with
  const prev = v ? all.filter((x) => x.date < v.date).at(-1) ?? null : null;
  const curve = curveByCode(code)?.v;
  if (!all.length) return <p className="prd-none">No version built yet. A version is stored after the first build.</p>;
  const day = (d, i) => `${dmy(d)}${i === 0 ? ' (latest)' : ''}`;
  return (
    <div className="ycp-points">
      <div className="ycp-bar">
        <div className="ycp-bar__pick">
          <SelectField label="Curve Date" required value={date} options={dates.map((d, i) => ({ value: d, label: day(d, i), short: dmy(d) }))} onChange={(e) => (setDate(e.target.value), setVid(''))} />
        </div>
        <div className="ycp-bar__pick ycp-bar__pick--wide">
          <SelectField label="Curve Version" required value={v?.id ?? ''} options={forDate.map((x) => ({ value: x.id, label: `${x.id} · ${x.cls}` }))} onChange={(e) => setVid(e.target.value)} />
        </div>
      </div>
      {v && (
        <div className="ycp-facts">
          <FactCards
            facts={[
              { label: 'Built From', value: `Market data ${v.md}`, icon: Database, tone: 'blue' },
              {
                label: 'Build Result',
                icon: /fail/i.test(v.status) ? CircleX : /warning/i.test(v.status) ? TriangleAlert : CircleCheck,
                tone: /fail/i.test(v.status) ? 'red' : /warning/i.test(v.status) ? 'amber' : 'green',
                value: (
                  <>
                    {v.status}
                    <span className="ycp-err">max reprice error {(v.maxErr ?? 0).toFixed(4)}%</span>
                  </>
                ),
              },
              ...(prev ? [{ label: 'Compared With', value: `${prev.id} (${dmy(prev.date)})`, icon: History, tone: 'purple' }] : []),
            ]}
          />
        </div>
      )}
      {v && (
        <>
          <CurveGraph key={v.id} v={v} prev={prev} curve={curve} />
          <PlainTable
            columns={v.fx ? ['Tenor', 'Date', 'Days', 'Points', 'Forward Rate'] : curve?.method === 'From yields' ? ['Tenor', 'Date', 'Days', 'Yield %', 'Discount Factor', 'Zero %'] : ['Tenor', 'Date', 'Days', 'Input %', 'Discount Factor', 'Zero %', 'Forward %']}
            rows={v.points.map((p) => (v.fx ? [p.tenor, dmy(p.date), p.days, p.input.toFixed(2), p.fwdRate.toFixed(4)] : curve?.method === 'From yields' ? [p.tenor, dmy(p.date), p.days, pct(p.input), p.df.toFixed(10), pct(p.zero)] : [p.tenor, dmy(p.date), p.days, pct(p.input), p.df.toFixed(10), pct(p.zero), pct(p.fwd)]))}
          />
        </>
      )}
    </div>
  );
}

// the chart's width follows its card
function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(900);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
const addDaysTo = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const bp = (x) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)} bp`;

/*
 * The curve (17 Dec 2026): full width, pillars evenly spaced along the bottom so the short end is readable.
 * - Show: Zero rate (or Yield) / Discount factor; FX curves: Forward rate / Forward points.
 * - Overlays: the forward rate steps and the previous business day's curve, each switched on and off.
 * - Hover or arrow keys: a crosshair reads the curve at any date, not only at the pillars, with the change on the day.
 * - A summary line explains the shape: the short and long end, the slope and the move since the day before.
 */
function CurveGraph({ v, prev, curve }) {
  const [box, W] = useWidth();
  const fx = Boolean(v.fx);
  const yields = curve?.method === 'From yields';
  const [mode, setMode] = useState('rate');
  const [show, setShow] = useState({ fwd: !fx && !yields, prev: Boolean(prev) });
  const [hover, setHover] = useState(null); // days to maturity under the cursor
  const H = 360;
  const pad = { l: 64, r: 24, t: 20, b: 44 };
  const pts = v.points;
  const n = pts.length;
  const first = pts[0].days;
  const last = pts.at(-1).days;

  // x: the pillars evenly spaced; between two pillars, time runs evenly
  const px = (i) => pad.l + (n === 1 ? 0.5 : i / (n - 1)) * (W - pad.l - pad.r);
  const x = (d) => {
    if (d <= first) return px(0);
    if (d >= last) return px(n - 1);
    const i = pts.findIndex((p) => p.days >= d);
    const a = pts[i - 1];
    const b = pts[i];
    return px(i - 1) + ((d - a.days) / (b.days - a.days)) * (px(i) - px(i - 1));
  };
  const daysAt = (cx) => {
    if (cx <= px(0)) return first;
    if (cx >= px(n - 1)) return last;
    const i = pts.findIndex((_, k) => px(k) >= cx);
    const a = pts[i - 1];
    const b = pts[i];
    return Math.round(a.days + ((cx - px(i - 1)) / (px(i) - px(i - 1))) * (b.days - a.days));
  };

  // the values at any date
  const zeroPct = (ps, d) => (zeroAt(curve, ps, d).z ?? 0) * 100;
  const fxAt = (ps, d, key) => {
    if (d <= ps[0].days) return ps[0][key];
    if (d >= ps.at(-1).days) return ps.at(-1)[key];
    const i = ps.findIndex((p) => p.days >= d);
    const a = ps[i - 1];
    const b = ps[i];
    return a[key] + ((d - a.days) / (b.days - a.days)) * (b[key] - a[key]);
  };
  const main = (ps, d) => (fx ? fxAt(ps, d, mode === 'rate' ? 'fwdRate' : 'input') : mode === 'rate' ? zeroPct(ps, d) : Math.exp(-((zeroPct(ps, d) / 100) * d) / 365));
  const fwdAt = (d) => (pts.find((p) => p.days >= d) ?? pts.at(-1)).fwd * 100;

  const samples = pts.flatMap((p, i) => (i === 0 ? [p.days] : Array.from({ length: 16 }, (_, k) => Math.round(pts[i - 1].days + ((k + 1) * (p.days - pts[i - 1].days)) / 16))));
  const line = samples.map((d) => ({ d, y: main(pts, d) }));
  const prevOn = show.prev && prev && prev.points?.length;
  const prevLine = prevOn ? samples.map((d) => ({ d, y: main(prev.points, d) })) : [];
  const steps = show.fwd && mode === 'rate' && !fx && !yields ? pts.map((p, i) => ({ from: i ? pts[i - 1].days : p.days, to: p.days, y: p.fwd * 100 })) : [];

  const ys = [...line, ...prevLine].map((p) => p.y).concat(steps.map((s) => s.y));
  const raw = Math.max(...ys) - Math.min(...ys) || Math.abs(ys[0]) * 0.01 || 1;
  const lo = Math.min(...ys) - raw * 0.12;
  const hi = Math.max(...ys) + raw * 0.12;
  const y = (val) => pad.t + (1 - (val - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const ticks = Array.from({ length: 6 }, (_, i) => lo + ((hi - lo) * i) / 5);
  const fmt = (val) => (mode === 'df' ? val.toFixed(6) : fx ? (mode === 'rate' ? val.toFixed(4) : val.toFixed(2)) : `${val.toFixed(3)}%`);
  const tick = (val) => (mode === 'df' ? val.toFixed(3) : fx ? val.toFixed(mode === 'rate' ? 1 : 0) : `${val.toFixed(2)}%`);
  const path = (ln) => ln.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ');

  // the explanation: what is drawn, and the shape in plain words
  const label = fx ? (mode === 'rate' ? 'Forward rate' : 'Forward points') : mode === 'df' ? 'Discount factor' : yields ? 'Yield' : 'Zero rate';
  const short = main(pts, first);
  const long = main(pts, last);
  const slope = long - short;
  const shape = mode === 'df' ? 'falls with time, as money further away is worth less today' : Math.abs(slope) < (fx ? 0.01 : 0.05) ? 'is flat' : slope > 0 ? 'slopes upward' : 'slopes downward (inverted)';
  const moved = prev && prev.points?.length ? samples.reduce((s, d) => s + main(pts, d) - main(prev.points, d), 0) / samples.length : null;
  const what = {
    rate: fx ? 'The forward rate is the spot rate plus the forward points for each date.' : yields ? 'The yield the market pays for each maturity, read from bill and bond yields.' : `The zero rate is the continuously compounded rate for each maturity; between pillars it is filled in ${String(curve?.interpolation ?? 'by interpolation').toLowerCase()}.`,
    df: 'What 1 unit paid on each date is worth today; deals are valued by multiplying their cash flows by it.',
    pts: 'The forward points the market quotes for each tenor, added to the spot rate.',
  }[fx && mode === 'df' ? 'pts' : mode];

  const h = hover != null ? hover : null;
  const near = h != null ? pts.find((p) => Math.abs(x(p.days) - x(h)) < 6) : null;
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const cx = ((e.clientX - r.left) / r.width) * W;
    if (cx < pad.l - 8 || cx > W - pad.r + 8) return setHover(null);
    const d = daysAt(cx);
    // snap to a pillar when close to it
    const p = pts.find((q) => Math.abs(x(q.days) - cx) < 8);
    return setHover(p ? p.days : d);
  };
  const key = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const i = h == null ? -1 : pts.findIndex((p) => p.days >= h);
    const next = e.key === 'ArrowRight' ? Math.min(n - 1, i + 1) : Math.max(0, (i < 0 ? n : i) - 1);
    setHover(pts[next].days);
  };
  const modes = fx
    ? [
        { value: 'rate', label: 'Forward rate' },
        { value: 'df', label: 'Forward points' },
      ]
    : [
        { value: 'rate', label: yields ? 'Yield' : 'Zero rate' },
        { value: 'df', label: 'Discount factor' },
      ];
  const tipLeft = h != null ? Math.min(Math.max(x(h) + 14, 8), W - 230) : 0;

  return (
    <figure className="ycg" ref={box} aria-label={`${label} of ${curve?.code ?? 'the curve'}`}>
      <header className="ycg__head">
        <div className="ycg__title">
          <b>{label}</b>
          <span>{what}</span>
        </div>
        <div className="ycg__tools">
          <span className="ycg__modes" role="group" aria-label="Show">
            {modes.map((m) => (
              <button key={m.value} type="button" className={mode === m.value ? 'is-on' : undefined} aria-pressed={mode === m.value} onClick={() => setMode(m.value)}>
                {m.label}
              </button>
            ))}
          </span>
          {!fx && !yields && mode === 'rate' && (
            <button type="button" className={`ycg__chip ycg__chip--fwd${show.fwd ? ' is-on' : ''}`} aria-pressed={show.fwd} onClick={() => setShow((s) => ({ ...s, fwd: !s.fwd }))}>
              <i />
              Forward rate
            </button>
          )}
          {prev && (
            <button type="button" className={`ycg__chip ycg__chip--prev${show.prev ? ' is-on' : ''}`} aria-pressed={show.prev} onClick={() => setShow((s) => ({ ...s, prev: !s.prev }))}>
              <i />
              {`Previous day (${dmy(prev.date)})`}
            </button>
          )}
        </div>
      </header>
      <dl className="ycg__facts">
        <div>
          <dt>Short end</dt>
          <dd>{`${pts[0].tenor} ${fmt(short)}`}</dd>
        </div>
        <div>
          <dt>Long end</dt>
          <dd>{`${pts.at(-1).tenor} ${fmt(long)}`}</dd>
        </div>
        <div>
          <dt>Shape</dt>
          <dd>{mode === 'df' || fx ? shape.replace(/^is /, '').replace(/^./, (c) => c.toUpperCase()) : `${shape.replace(/^is /, '').replace(/^./, (c) => c.toUpperCase())} (${bp(slope)})`}</dd>
        </div>
        {moved != null && (
          <div>
            <dt>Since the day before</dt>
            <dd className={moved > 0 ? 'is-up' : moved < 0 ? 'is-down' : undefined}>{mode === 'df' ? `${moved >= 0 ? '+' : ''}${moved.toFixed(6)} on average` : fx ? `${moved >= 0 ? '+' : ''}${moved.toFixed(mode === 'rate' ? 4 : 2)} on average` : `${bp(moved)} on average`}</dd>
          </div>
        )}
      </dl>
      <div className="ycg__plot">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0} onMouseMove={move} onMouseLeave={() => setHover(null)} onKeyDown={key} onBlur={() => setHover(null)}>
          <defs>
            <linearGradient id="ycgFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" className="ycp-fill-top" />
              <stop offset="1" className="ycp-fill-bottom" />
            </linearGradient>
          </defs>
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className={i ? 'ycp-grid' : 'ycp-base'} />
              <text x={pad.l - 10} y={y(t) + 4} textAnchor="end" className="ycg__tick">
                {tick(t)}
              </text>
            </g>
          ))}
          {pts.map((p, i) => (
            <line key={p.tenor} x1={px(i)} x2={px(i)} y1={pad.t} y2={H - pad.b} className="ycg__col" />
          ))}
          <path d={`${path(line)} L${x(last).toFixed(1)},${y(lo)} L${x(first).toFixed(1)},${y(lo)} Z`} fill="url(#ycgFill)" />
          {prevLine.length > 0 && <path d={path(prevLine)} className="ycg__prev" />}
          {steps.map((s) => (
            <path key={s.to} d={`M${x(s.from)},${y(s.y)} H${x(s.to)}`} className="ycp-step" />
          ))}
          <path d={path(line)} className="ycg__line" />
          {h != null && <line x1={x(h)} x2={x(h)} y1={pad.t} y2={H - pad.b} className="ycg__cross" />}
          {pts.map((p, i) => (
            <g key={p.tenor}>
              <circle cx={px(i)} cy={y(main(pts, p.days))} r={near?.tenor === p.tenor ? 6 : 4} className="ycg__dot" />
              <text x={px(i)} y={H - pad.b + 20} textAnchor="middle" className={`ycg__tick ycg__tenor${near?.tenor === p.tenor ? ' is-on' : ''}`}>
                {p.tenor}
              </text>
            </g>
          ))}
          {h != null && <circle cx={x(h)} cy={y(main(pts, h))} r="4" className="ycg__probe" />}
          {h != null && prevLine.length > 0 && <circle cx={x(h)} cy={y(main(prev.points, h))} r="3.5" className="ycg__probe ycg__probe--prev" />}
          <text x={pad.l} y={H - 6} className="ycg__axis">
            Maturity (pillars evenly spaced)
          </text>
        </svg>
        {h != null && (
          <div className="ycg__tip" style={{ left: tipLeft }}>
            <b>{near ? `${near.tenor} pillar · ${dmy(near.date)}` : `${dmy(addDaysTo(v.date, h))} · ${h} days`}</b>
            <span>
              {label} <em>{fmt(main(pts, h))}</em>
            </span>
            {!fx && mode === 'rate' && !yields && (
              <span>
                Forward rate <em>{`${fwdAt(h).toFixed(3)}%`}</em>
              </span>
            )}
            {!fx && mode === 'rate' && (
              <span>
                Discount factor <em>{Math.exp(-((zeroPct(pts, h) / 100) * h) / 365).toFixed(6)}</em>
              </span>
            )}
            {prevLine.length > 0 && (
              <span className="ycg__tip-move">
                Change on the day <em>{mode === 'df' ? (main(pts, h) - main(prev.points, h)).toFixed(6) : fx ? (main(pts, h) - main(prev.points, h)).toFixed(4) : bp(main(pts, h) - main(prev.points, h))}</em>
              </span>
            )}
            {!near && <small>Between pillars: interpolated</small>}
          </div>
        )}
      </div>
    </figure>
  );
}

/* ---------- SCR-03 Curve Build Monitor ---------- */
/* ---------- SCR-03 Curve Build Monitor (17 Dec 2026, laid out as the Revaluation run): the day's figures as fact
 * cards, then one panel with two tabs (All curves | Needs action), search and Filter on the left, small actions on the
 * right; a rebuild shows its progress, and a curve opens in a slide-in on the right ---------- */
const MON_STATUSES = ['Built', 'Built with warning', 'Failed: previous used', 'Failed: held', 'Previous accepted'];
const STATUS_LOOK = { Built: [CircleCheck, 'green'], 'Built with warning': [TriangleAlert, 'amber'], 'Failed: previous used': [History, 'red'], 'Failed: held': [CircleX, 'red'], 'Previous accepted': [CheckCheck, 'blue'] };
const skel = (i, w) => <span key={i} className="rv-skel" style={{ width: w }} />;
const timeOf = (iso) => (iso ? iso.slice(11, 16) : '—');
const mdShort = (v) => (v?.md ? String(v.md).split(',')[0] : 'V1');

function Monitor() {
  useYc();
  const md = useMd();
  const toast = useToast();
  const [sub, setSub] = useState('attention');
  const [f, setF] = useState({ date: BUSINESS_DATE, entity: md.entity, cls: 'Official EOD', purpose: ALL, status: ALL });
  const [search, setSearch] = useState('');
  const [ticked, setTicked] = useState([]);
  const [view, setView] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState(null);
  // a rebuild in progress: { code, reason, pct }
  const [running, setRunning] = useState(null);
  const [flash, setFlash] = useState(false);
  const today = f.date === BUSINESS_DATE;
  const results = resultsFor(f.date);
  const active = curveStore.getAll().filter((r) => r.status === 'Active');
  const all = active.map((r) => {
    const res = results[r.v.code] ?? { status: '—', version: '—' };
    const v = versionById(res.version);
    return { id: r.v.code, curve: r.v.code, desc: r.v.desc, purpose: r.v.purpose === 'Index projection' ? 'Projection' : r.v.purpose, v, ...res };
  });
  const q = search.trim().toLowerCase();
  const matched = useMemo(() => all.filter((r) => (f.purpose === ALL || r.purpose === f.purpose) && (f.status === ALL || r.status === f.status) && (!q || `${r.curve} ${r.desc ?? ''}`.toLowerCase().includes(q))), [all, f.purpose, f.status, q]);
  const rows = sub === 'attention' ? matched.filter((r) => r.status !== 'Built') : matched;
  const attention = all.filter((r) => r.status !== 'Built').length;
  const count = (s) => all.filter((r) => r.status === s).length;
  const can = (r) => Boolean(r) && today && !running && (FAILED.includes(r.status) || r.status === 'Built with warning');
  const tickedRows = all.filter((r) => ticked.includes(r.id));
  // the actions read the ticked curve; with none ticked, the only curve the table shows
  const one = tickedRows.length === 1 ? tickedRows[0] : !tickedRows.length && rows.length === 1 ? rows[0] : null;
  const put = (k) => (value) => {
    setF((x) => ({ ...x, [k]: value }));
    if (k === 'date') setTicked([]);
  };
  const done = (res, after) => {
    if (!res.ok) return setError(res.error);
    setError(null);
    toast(res.message);
    setTicked([]);
    return after?.();
  };

  // a rebuild loads for a moment, its progress over the table, then shows its result
  const startRebuild = (code, reason) => {
    setDialog(null);
    setView(null);
    setError(null);
    setRunning({ code, reason, pct: 0 });
  };
  const busyNow = Boolean(running);
  useEffect(() => {
    if (!busyNow) return undefined;
    const t = setInterval(() => setRunning((x) => x && { ...x, pct: Math.min(100, x.pct + 8 + Math.random() * 10) }), 140);
    return () => clearInterval(t);
  }, [busyNow]);
  useEffect(() => {
    if (!running || running.pct < 100) return undefined;
    const res = rebuild(running.code, running.reason);
    setRunning(null);
    done(res);
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  // the day's builds as the standard fact cards; a status card opens Needs action filtered to that status
  const card = (Icon, label, value, status, tone) => {
    const text = (
      <>
        <span className={`fact-card__icon fact-card__icon--${tone}`}>
          <Icon size={15} strokeWidth={1.6} />
        </span>
        <span className="fact-card__text">
          <span className="fact-card__label">{label}</span>
          <span className="fact-card__value">{value}</span>
        </span>
      </>
    );
    if (!status) return <div key={label} className="fact-card fact-card--icon">{text}</div>;
    const on = f.status === status;
    return (
      <button
        key={label}
        type="button"
        className={`fact-card fact-card--icon rv-card${on ? ' is-on' : ''}`}
        aria-pressed={on}
        onClick={() => {
          setF((x) => ({ ...x, status: on ? ALL : status }));
          setSub(status === 'Built' ? 'all' : 'attention');
        }}
      >
        {text}
      </button>
    );
  };

  const exportIt = () =>
    downloadCsv(
      `curve-builds-${f.date}.csv`,
      [
        ['Curve', (r) => r.curve],
        ['Purpose', (r) => r.purpose],
        ['Version in Use', (r) => r.version],
        ['Data Version', (r) => mdShort(r.v)],
        ['Max Reprice Error %', (r) => (r.v?.maxErr ?? '')],
        ['Problem', (r) => r.problem || (r.accepted ? `Accepted: ${r.accepted.reason}` : '')],
        ['Fix', (r) => r.fix || ''],
        ['Status', (r) => r.status],
      ].map(([header, value]) => ({ header, value })),
      rows
    );

  const tick = {
    key: 'tick',
    header: <span className="sr-only">Tick</span>,
    width: 36,
    render: (r) => (
      <input
        type="checkbox"
        className="mdg-tick"
        aria-label={`Tick ${r.curve}`}
        checked={ticked.includes(r.id)}
        disabled={!today || Boolean(running)}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setTicked((t) => (e.target.checked ? [...t, r.id] : t.filter((x) => x !== r.id)))}
      />
    ),
  };
  const statusCell = (r) =>
    running?.code === r.curve ? (
      <span className="rv-busy">
        <Loader2 size={13} className="rv-spin" />
        Rebuilding
      </span>
    ) : (
      <Pill s={r.status} />
    );
  const curveCell = { key: 'curve', header: 'Curve', sortable: true, sortValue: (r) => r.curve, render: (r) => <b className="prd-strong">{r.curve}</b> };
  const purposeCell = { key: 'purpose', header: 'Purpose', sortable: true, sortValue: (r) => r.purpose, render: (r) => r.purpose };
  const versionCell = { key: 'version', header: 'Version in Use', render: (r) => <span className="prd-mono">{r.version}</span> };
  const dataCell = { key: 'data', header: 'Data Version', render: (r) => mdShort(r.v) };
  const statusCol = { key: 'status', header: 'Status', sortable: true, sortValue: (r) => r.status, render: statusCell };
  const columns =
    sub === 'all'
      ? [
          tick,
          curveCell,
          purposeCell,
          versionCell,
          dataCell,
          { key: 'points', header: 'Points', align: 'right', render: (r) => (r.v?.points?.length ? r.v.points.length : '—') },
          { key: 'err', header: 'Max Reprice Error', align: 'right', render: (r) => (r.v?.maxErr != null && !r.previous ? `${r.v.maxErr.toFixed(4)}%` : '—') },
          { key: 'at', header: 'Built At', render: (r) => (r.previous ? '—' : timeOf(r.v?.builtAt)) },
          statusCol,
        ]
      : [
          tick,
          curveCell,
          purposeCell,
          versionCell,
          dataCell,
          { key: 'problem', header: 'Problem', wrap: true, width: '24%', render: (r) => <span className="ycp-wrap">{r.problem || (r.accepted ? `Accepted: ${r.accepted.reason}` : '—')}</span> },
          { key: 'fix', header: 'Fix', wrap: true, width: '26%', render: (r) => <span className="ycp-wrap">{r.fix || '—'}</span> },
          statusCol,
        ];

  const act = (Icon, label, disabled, onClick) => (
    <button type="button" className="rv-act" disabled={disabled} onClick={onClick}>
      <Icon size={14} />
      {label}
    </button>
  );
  const purposes = [...new Set(all.map((r) => r.purpose))];
  const toolbar = (
    <TableToolbar
      search={search}
      onSearch={setSearch}
      searchPlaceholder="Curve code or name"
      filters={[
        { key: 'purpose', label: 'Purpose', value: f.purpose, options: purposes, allLabel: 'All purposes', onChange: put('purpose') },
        { key: 'status', label: 'Status', value: f.status, options: sub === 'attention' ? MON_STATUSES.filter((s) => s !== 'Built') : MON_STATUSES, allLabel: 'All statuses', onChange: put('status') },
        { key: 'entity', label: 'Legal Entity', value: f.entity, allLabel: null, options: [{ value: md.entity, label: mdEntityName(md.entity) }], onChange: put('entity') },
        { key: 'cls', label: 'Data Class', value: f.cls, allLabel: null, options: ['Official EOD', 'Intraday'], onChange: put('cls') },
      ]}
      extra={<TextField label="Curve Date" type="date" required value={f.date} max={BUSINESS_DATE} disabled={Boolean(running)} onChange={(e) => put('date')(e.target.value)} />}
      extraActive={!today}
      onClearExtra={() => put('date')(BUSINESS_DATE)}
      actions={
        <span className="rv-acts" role="group" aria-label="Monitor actions">
          {act(RefreshCw, 'Rebuild', !can(one), () => setDialog({ kind: 'rebuild', row: one }))}
          {act(CheckCheck, 'Accept Previous', !can(one), () => setDialog({ kind: 'accept', row: one }))}
          {act(Eye, 'View Points', !one || one.version === '—', () => setDialog({ kind: 'points', row: one }))}
          {act(Download, 'Export', Boolean(running), exportIt)}
        </span>
      }
    />
  );
  const progress = running && (
    <div className="rv-progress" role="status">
      <Loader2 size={16} className="rv-spin" />
      <b>{`Rebuilding ${running.code}`}</b>
      <span className="rv-bar-line">
        <span style={{ width: `${running.pct}%` }} />
      </span>
      <small>{running.pct < 35 ? 'Reading the latest published market data' : running.pct < 75 ? 'Bootstrapping the pillars' : 'Repricing the inputs and storing the version'}</small>
      <em>{Math.floor(running.pct)}%</em>
    </div>
  );
  const noBuilds = !all.some((r) => r.status !== '—');
  const filtered = Boolean(q) || f.purpose !== ALL || f.status !== ALL;

  return (
    <>
      <div className="fact-cards rv-cards ycm-cards">
        {card(Hash, 'Curves', all.length, null, 'purple')}
        {card(CircleCheck, 'Built', count('Built'), 'Built', 'green')}
        {card(TriangleAlert, 'Built with warning', count('Built with warning'), 'Built with warning', 'amber')}
        {card(History, 'Failed: previous used', count('Failed: previous used'), 'Failed: previous used', 'red')}
        {card(CircleX, 'Failed: held', count('Failed: held'), 'Failed: held', 'red')}
        {card(CheckCheck, 'Previous accepted', count('Previous accepted'), 'Previous accepted', 'blue')}
      </div>
      <Panel className={`rv-run${flash ? ' rv-flash' : ''}`}>
        <div className="rv-subbar">
          <Tabs
            label="Curve builds"
            value={sub}
            onChange={(t) => (setSub(t), setF((x) => ({ ...x, status: t === 'attention' && x.status === 'Built' ? ALL : x.status })))}
            tabs={[
              { value: 'all', label: 'All curves' },
              { value: 'attention', label: 'Needs action', count: attention },
            ]}
          />
          <span className="rv-steps">
            <span className="rv-steps__run">{`${mdEntityName(f.entity)} · ${f.cls}`}</span>
            <span>
              <CircleCheck size={13} />
              {`Market data ${mdShort(all.find((r) => r.v)?.v)} · ${dmy(f.date)}`}
            </span>
          </span>
        </div>
        {error && (
          <div className="rv-notes">
            <Callout tone="danger" title="Not done">
              {error}
            </Callout>
          </div>
        )}
        {toolbar}
        {progress}
        {noBuilds ? (
          <EmptyState title={`No curve builds for ${dmy(f.date)}`} description="The monitor keeps today's builds and the business days before it." />
        ) : (
          <DataTable
            rows={rows}
            pageSize={10}
            pageSizes={[10, 20, 50, 100]}
            onRowClick={(r) => setView(r.id)}
            empty={<EmptyState icon={CheckCheck} title={filtered ? 'No curves match' : 'Every curve built'} description={filtered ? undefined : 'Nothing needs action today.'} />}
            columns={columns}
          />
        )}
      </Panel>
      <CurveDrawer
        row={all.find((r) => r.id === view) ?? null}
        date={f.date}
        can={can}
        onClose={() => setView(null)}
        onRebuild={(r) => setDialog({ kind: 'rebuild', row: r })}
        onAccept={(r) => setDialog({ kind: 'accept', row: r })}
        onPoints={(r) => setDialog({ kind: 'points', row: r })}
      />
      {dialog?.kind === 'rebuild' && <RebuildDialog row={dialog.row} close={() => setDialog(null)} start={(reason) => startRebuild(dialog.row.curve, reason)} />}
      {dialog?.kind === 'accept' && <AcceptDialog row={dialog.row} close={() => setDialog(null)} run={(res, after) => done(res, () => (setView(null), after?.()))} />}
      {dialog?.kind === 'points' && (
        <Modal open size="lg" title={`Points and Graph · ${dialog.row.curve}`} onClose={() => setDialog(null)} actions={<Button block={false} variant="neutral" onClick={() => setDialog(null)}>Close</Button>}>
          <PointsView code={dialog.row.curve} date={f.date} />
        </Modal>
      )}
    </>
  );
}

/* the selected curve in a slide-in: its build as fact cards, then what it read, what it feeds, and the fix */
function CurveDrawer({ row, date, can, onClose, onRebuild, onAccept, onPoints }) {
  const [Icon, tone] = STATUS_LOOK[row?.status] ?? [CircleCheck, 'purple'];
  return (
    <Drawer
      open={Boolean(row)}
      onClose={onClose}
      className="rv-drawer ycm-drawer"
      title={row?.curve ?? ''}
      subtitle={row ? `${row.purpose} · ${dmy(date)}` : ''}
      footer={
        row ? (
          <>
            <Button block={false} variant="neutral" disabled={row.version === '—'} onClick={() => onPoints(row)}>
              <Eye size={14} />
              View Points
            </Button>
            {can(row) && (
              <>
                <Button block={false} variant="neutral" onClick={() => onAccept(row)}>
                  <CheckCheck size={14} />
                  Accept Previous
                </Button>
                <Button block={false} onClick={() => onRebuild(row)}>
                  <RefreshCw size={14} />
                  Rebuild
                </Button>
              </>
            )}
          </>
        ) : undefined
      }
    >
      {row && (
        <div className="rv-item">
          <div className="rv-facts rv-facts--3">
            <FactCards
              facts={[
                { label: 'Status', value: row.status, icon: Icon, tone },
                { label: 'Version in use', value: row.version, icon: GitBranch, tone: 'purple' },
                { label: 'Max reprice error', value: row.v?.maxErr != null && !row.previous ? `${row.v.maxErr.toFixed(4)}%` : '—', icon: Percent, tone: 'blue' },
              ]}
            />
          </div>
          <KvTable
            rows={[
              ['Status', <Pill key="s" s={row.status} />],
              ['Description', row.desc || '—'],
              ['Data version', `Market data ${row.v?.md ?? mdShort(row.v)}`],
              ['Built at', row.previous ? 'Not built today; the previous version is in use' : timeOf(row.v?.builtAt)],
              ['Problem', row.problem || '—'],
              ['Fix', row.fix || '—'],
              ...(row.accepted ? [['Accepted', `${row.accepted.by}: ${row.accepted.reason}`]] : []),
              ['Inputs read', (row.read ?? []).join('; ') || '—'],
              ['Used by today', `${USED_BY[row.curve] ?? '—'}${row.previous ? ' (values flagged)' : ''}`],
            ]}
          />
        </div>
      )}
    </Drawer>
  );
}

/* ---------- SCR-03A Rebuild Curve ---------- */
function RebuildDialog({ row, close, start }) {
  useMd();
  const chk = pillarCheck(row.curve);
  const [reason, setReason] = useState(row.missingItem ? `${row.missingItem.split('.').slice(-1)[0]} value provided in market data` : 'Pillar corrected and approved');
  return (
    <Modal
      open
      size="md"
      title="Rebuild Curve"
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button block={false} disabled={!chk.ok} title={chk.ok ? undefined : 'A mandatory pillar still has no value (YCP-021)'} onClick={() => start(reason)}>
            <RefreshCw size={14} />
            Rebuild
          </Button>
        </>
      }
    >
      <div className="mdg-form">
        <TextField label="Curve / Date" value={`${row.curve} / ${dmy(BUSINESS_DATE)}`} disabled readOnly />
        <TextField label="Version in Use" value={`${row.version}${row.previous ? ' (previous day, flagged)' : ''}`} disabled readOnly />
        <TextField label="Last Problem" value={row.problem || '—'} disabled readOnly />
        <TextField label="Market Data Version" value="V1 (latest)" disabled readOnly />
        <div className="field">
          <span className="field__label">Pillar Check</span>
          <span className="mdg-checkres">{chk.ok ? <StatusPill tone="green" label="All mandatory pillars now have values" /> : <StatusPill tone="red" label={`Still missing: ${chk.missing.join(', ')}`} />}</span>
        </div>
        <TextField label="Reason" required value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </Modal>
  );
}
function AcceptDialog({ row, close, run }) {
  const [reason, setReason] = useState('Publisher did not publish today; previous curve confirmed by Middle Office');
  return (
    <Modal
      open
      size="md"
      title={`Accept the previous curve for ${row.curve}?`}
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button block={false} onClick={() => run(acceptPrevious(row.curve, reason), close)}>
            Accept Previous
          </Button>
        </>
      }
    >
      <TextAreaField label="Reason" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}
