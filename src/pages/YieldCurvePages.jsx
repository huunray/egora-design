import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCheck, Download, Eye, RefreshCw } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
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
import { FieldGrid } from '../components/DetailSection.jsx';
import { PlainTable } from '../components/RecordTabs.jsx';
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

/* ---------- SCR-01C Points and Graph ---------- */
export function PointsView({ code, date: given }) {
  useYc();
  const all = versionsOf(code);
  const dates = [...new Set(all.map((v) => v.date))].sort().reverse();
  const [date, setDate] = useState(given ?? dates[0] ?? BUSINESS_DATE);
  const forDate = all.filter((v) => v.date === date);
  const [vid, setVid] = useState(forDate.at(-1)?.id ?? '');
  const v = versionById(forDate.some((x) => x.id === vid) ? vid : forDate.at(-1)?.id);
  const curve = curveByCode(code)?.v;
  if (!all.length) return <p className="prd-none">No version built yet. A version is stored after the first build.</p>;
  return (
    <div className="ycp-points">
      <div className="ycp-bar">
        <div className="ycp-bar__pick">
          <SelectField label="Curve Date" required value={date} options={dates.map((d) => ({ value: d, label: dmy(d) }))} onChange={(e) => (setDate(e.target.value), setVid(''))} />
        </div>
        <div className="ycp-bar__pick ycp-bar__pick--wide">
          <SelectField label="Curve Version" required value={v?.id ?? ''} options={forDate.map((x) => ({ value: x.id, label: `${x.id} · ${x.cls}` }))} onChange={(e) => setVid(e.target.value)} />
        </div>
        {v && (
          <dl className="ycp-bar__meta">
            <div>
              <dt>Built From</dt>
              <dd>Market data {v.md}</dd>
            </div>
            <div>
              <dt>Build Result</dt>
              <dd>
                <span className={`ycp-result ycp-result--${/fail/i.test(v.status) ? 'red' : /warning/i.test(v.status) ? 'amber' : 'green'}`}>{v.status}</span>
                <span className="ycp-err">max reprice error {(v.maxErr ?? 0).toFixed(4)}%</span>
              </dd>
            </div>
          </dl>
        )}
      </div>
      {v && (
        <div className="ycp-two">
          <PlainTable
            columns={v.fx ? ['Tenor', 'Date', 'Days', 'Points', 'Forward Rate'] : curve?.method === 'From yields' ? ['Tenor', 'Date', 'Days', 'Yield %', 'Discount Factor', 'Zero %'] : ['Tenor', 'Date', 'Days', 'Input %', 'Discount Factor', 'Zero %', 'Forward %']}
            rows={v.points.map((p) => (v.fx ? [p.tenor, dmy(p.date), p.days, p.input.toFixed(2), p.fwdRate.toFixed(4)] : curve?.method === 'From yields' ? [p.tenor, dmy(p.date), p.days, pct(p.input), p.df.toFixed(10), pct(p.zero)] : [p.tenor, dmy(p.date), p.days, pct(p.input), p.df.toFixed(10), pct(p.zero), pct(p.fwd)]))}
          />
          <CurveGraph v={v} curve={curve} />
        </div>
      )}
    </div>
  );
}

// zero rate line (soft area under it) and dashed forward rate steps (FX: forward rate line); hover a pillar for its values
function CurveGraph({ v, curve }) {
  const [hover, setHover] = useState(null);
  const W = 760;
  const H = 260;
  const pad = { l: 52, r: 18, t: 18, b: 30 };
  const pts = v.points;
  const maxD = pts.at(-1).days;
  const yields = curve?.method === 'From yields';
  const line = v.fx ? pts.map((p) => ({ d: p.days, y: p.fwdRate })) : Array.from({ length: 60 }, (_, i) => Math.max(1, Math.round((maxD * (i + 1)) / 60))).map((d) => ({ d, y: zeroAt(curve, pts, d).z * 100 }));
  const steps = v.fx ? [] : pts.map((p, i) => ({ from: i ? pts[i - 1].days : 0, to: p.days, y: (yields ? p.input : p.fwd) * 100 }));
  const ys = [...line.map((p) => p.y), ...steps.map((s) => s.y)];
  const raw = Math.max(...ys) - Math.min(...ys) || 1;
  const lo = Math.min(...ys) - raw * 0.08;
  const hi = Math.max(...ys) + raw * 0.08;
  const span = hi - lo;
  const x = (d) => pad.l + (d / maxD) * (W - pad.l - pad.r);
  const y = (val) => pad.t + (1 - (val - lo) / span) * (H - pad.t - pad.b);
  const ticks = Array.from({ length: 5 }, (_, i) => lo + (span * i) / 4);
  const dotY = (p) => (v.fx ? p.fwdRate : (yields ? p.input : p.zero) * 100);
  // tenor labels only where they clear the previous one
  let lastX = -99;
  const shown = new Set(pts.filter((p) => (x(p.days) - lastX >= 30 ? ((lastX = x(p.days)), true) : false)).map((p) => p.tenor));
  const path = line.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)},${y(p.y).toFixed(1)}`).join(' ');
  const h = hover && pts.find((p) => p.tenor === hover);
  const fmt = (n) => (v.fx ? n.toFixed(4) : `${n.toFixed(3)}%`);
  return (
    <figure className="ycp-graph" aria-label={v.fx ? 'Forward rate by date' : 'Zero rate line and forward rate steps'}>
      <figcaption>
        <b>{v.fx ? 'Forward rate' : yields ? 'Yield curve' : 'Zero curve'}</b>
        <span className="ycp-legend">
          <span className="ycp-key" />
          {v.fx ? 'Forward rate' : yields ? 'Yield' : 'Zero rate'}
          {!v.fx && (
            <>
              <span className="ycp-key ycp-key--step" />
              {yields ? 'Pillar yields' : 'Forward rate'}
            </>
          )}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="ycpFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" className="ycp-fill-top" />
            <stop offset="1" className="ycp-fill-bottom" />
          </linearGradient>
        </defs>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className={i ? 'ycp-grid' : 'ycp-base'} />
            <text x={pad.l - 8} y={y(t) + 3.5} textAnchor="end" className="ycp-tick">
              {v.fx ? t.toFixed(1) : `${t.toFixed(2)}%`}
            </text>
          </g>
        ))}
        <path d={`${path} L${x(line.at(-1).d).toFixed(1)},${y(lo)} L${x(line[0].d).toFixed(1)},${y(lo)} Z`} fill="url(#ycpFill)" />
        {steps.map((s) => (
          <path key={s.to} d={`M${x(s.from)},${y(s.y)} H${x(s.to)}`} className="ycp-step" />
        ))}
        <path d={path} className="ycp-line" />
        {h && <line x1={x(h.days)} x2={x(h.days)} y1={pad.t} y2={H - pad.b} className="ycp-cross" />}
        {pts.map((p) => (
          <g key={p.tenor} onMouseEnter={() => setHover(p.tenor)}>
            <rect x={x(p.days) - 10} y={pad.t} width="20" height={H - pad.t - pad.b} fill="transparent" />
            <circle cx={x(p.days)} cy={y(dotY(p))} r={hover === p.tenor ? 4.5 : 3} className="ycp-dot" />
            {(shown.has(p.tenor) || hover === p.tenor) && (
              <text x={x(p.days)} y={H - 10} textAnchor="middle" className={`ycp-tick${hover === p.tenor ? ' is-on' : ''}`}>
                {p.tenor}
              </text>
            )}
          </g>
        ))}
      </svg>
      {h && (
        <div className="ycp-tip" style={{ left: `${(x(h.days) / W) * 100}%` }}>
          <b>
            {h.tenor} · {dmy(h.date)}
          </b>
          {v.fx ? (
            <span>Forward rate {h.fwdRate.toFixed(4)}</span>
          ) : (
            <>
              <span>
                {yields ? 'Yield' : 'Zero'} {fmt(dotY(h))}
              </span>
              {!yields && <span>Forward {fmt(h.fwd * 100)}</span>}
              <span>DF {h.df.toFixed(6)}</span>
            </>
          )}
        </div>
      )}
    </figure>
  );
}

/* ---------- SCR-03 Curve Build Monitor ---------- */
function Monitor() {
  useYc();
  const md = useMd();
  const toast = useToast();
  const [f, setF] = useState({ date: BUSINESS_DATE, entity: md.entity, cls: 'Official EOD', show: 'Needs action', status: ALL });
  const [sel, setSel] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState(null);
  const results = resultsFor(f.date);
  const active = curveStore.getAll().filter((r) => r.status === 'Active');
  const all = active.map((r) => ({ id: r.v.code, curve: r.v.code, purpose: r.v.purpose === 'Index projection' ? 'Projection' : r.v.purpose, ...(results[r.v.code] ?? { status: '—', version: '—' }) }));
  const rows = useMemo(() => all.filter((r) => (f.show === 'All' || r.status !== 'Built') && (f.status === ALL || r.status === f.status)), [all, f]);
  const row = all.find((r) => r.id === sel) ?? null;
  const count = (s) => all.filter((r) => r.status === s).length;
  const can = (r) => Boolean(r) && f.date === BUSINESS_DATE && (FAILED.includes(r.status) || r.status === 'Built with warning');
  const put = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const run = (res, after) => {
    if (!res.ok) return setError(res.error);
    setError(null);
    toast(res.message);
    return after?.();
  };
  const tile = (label, value, status, tone) => (
    <button type="button" className={`mdg-tile${tone ? ` is-${tone}` : ''}${f.status === status && status ? ' is-on' : ''}`} onClick={() => status && setF((x) => ({ ...x, status: x.status === status ? ALL : status, show: status === 'Built' ? 'All' : x.show }))}>
      <small>{label}</small>
      <b>{value}</b>
    </button>
  );
  return (
    <>
      <Panel className="mdg-wb">
        <div className="mdg-toolbar" role="toolbar" aria-label="Monitor actions">
          <Button variant="neutral" block={false} className="btn--sm mdg-tool" disabled={!can(row)} onClick={() => setDialog({ kind: 'rebuild', row })}>
            <RefreshCw size={14} />
            Rebuild
          </Button>
          <Button variant="neutral" block={false} className="btn--sm mdg-tool" disabled={!can(row)} onClick={() => setDialog({ kind: 'accept', row })}>
            <CheckCheck size={14} />
            Accept Previous
          </Button>
          <Button variant="neutral" block={false} className="btn--sm mdg-tool" disabled={!row} onClick={() => setDialog({ kind: 'points', row })}>
            <Eye size={14} />
            View Points
          </Button>
          <Button variant="neutral" block={false} className="btn--sm mdg-tool" onClick={() => downloadCsv(`curve-builds-${f.date}.csv`, ['Curve', 'Purpose', 'Version in Use', 'Problem', 'Fix', 'Status'].map((h, i) => ({ header: h, value: (r) => [r.curve, r.purpose, r.version, r.problem, r.fix, r.status][i] })), rows)}>
            <Download size={14} />
            Export
          </Button>
        </div>
        <div className="mdg-filters">
          <TextField label="Curve Date" type="date" required value={f.date} max={BUSINESS_DATE} onChange={put('date')} />
          <SelectField label="Legal Entity" required value={f.entity} options={[{ value: md.entity, label: mdEntityName(md.entity) }]} onChange={put('entity')} />
          <SelectField label="Data Class" required value={f.cls} options={['Official EOD', 'Intraday']} onChange={put('cls')} />
          <SelectField label="Show" required value={f.show} options={['Needs action', 'All']} onChange={put('show')} />
        </div>
        {error && (
          <Callout tone="danger" title="Not done">
            {error}
          </Callout>
        )}
        <div className="mdg-tiles ycp-tiles">
          {tile('Curves', all.length)}
          {tile('Built', count('Built'), 'Built', 'green')}
          {tile('Built with warning', count('Built with warning'), 'Built with warning', 'amber')}
          {tile('Failed: previous used', count('Failed: previous used'), 'Failed: previous used', 'red')}
          {tile('Failed: held', count('Failed: held'), 'Failed: held', 'red')}
          {tile('Previous accepted', count('Previous accepted'), 'Previous accepted', 'blue')}
        </div>
      </Panel>
      <Panel title="Curves Needing Action" count={rows.length}>
        <DataTable
          rows={rows}
          pageSize={100}
          pageSizes={[100]}
          onRowClick={(r) => setSel(r.id)}
          rowClass={(r) => (r.id === sel ? 'is-selected' : undefined)}
          empty={<EmptyState icon={CheckCheck} title={f.show === 'Needs action' ? 'Every curve built' : 'No curves match'} description={f.show === 'Needs action' ? 'Set Show to All to see them.' : undefined} />}
          columns={[
            { key: 'curve', header: 'Curve', sortable: true, sortValue: (r) => r.curve, render: (r) => <b className="prd-strong">{r.curve}</b> },
            { key: 'purpose', header: 'Purpose', render: (r) => r.purpose },
            { key: 'version', header: 'Version in Use', render: (r) => <span className="prd-mono">{r.version}</span> },
            { key: 'data', header: 'Data Version', render: () => 'V1' },
            { key: 'problem', header: 'Problem', wrap: true, width: '26%', render: (r) => <span className="ycp-wrap">{r.problem || (r.accepted ? `Accepted: ${r.accepted.reason}` : '—')}</span> },
            { key: 'fix', header: 'Fix', wrap: true, width: '30%', render: (r) => <span className="ycp-wrap">{r.fix || '—'}</span> },
            { key: 'status', header: 'Status', sortable: true, sortValue: (r) => r.status, render: (r) => <Pill s={r.status} /> },
          ]}
        />
      </Panel>
      <Panel title="Selected Curve: Detail">
        <div className="mdg-pad mdg-pad--b">
          {row ? (
            <FieldGrid
              columns={2}
              fields={[
                ['Inputs read', (row.read ?? []).join('; ') || '—'],
                ['Used by today', `${USED_BY[row.curve] ?? '—'}${row.previous ? ' (values flagged)' : ''}`],
              ]}
            />
          ) : (
            <p className="mdg-none">Pick a curve to see what its build read and which deals it feeds.</p>
          )}
        </div>
      </Panel>
      {dialog?.kind === 'rebuild' && <RebuildDialog row={dialog.row} close={() => setDialog(null)} run={run} />}
      {dialog?.kind === 'accept' && <AcceptDialog row={dialog.row} close={() => setDialog(null)} run={run} />}
      {dialog?.kind === 'points' && (
        <Modal open size="lg" title={`Points and Graph · ${dialog.row.curve}`} onClose={() => setDialog(null)} actions={<Button block={false} variant="neutral" onClick={() => setDialog(null)}>Close</Button>}>
          <PointsView code={dialog.row.curve} date={f.date} />
        </Modal>
      )}
    </>
  );
}

/* ---------- SCR-03A Rebuild Curve ---------- */
function RebuildDialog({ row, close, run }) {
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
          <Button block={false} disabled={!chk.ok} title={chk.ok ? undefined : 'A mandatory pillar still has no value (YCP-021)'} onClick={() => run(rebuild(row.curve, reason), close)}>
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
