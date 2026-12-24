import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCheck, CircleCheck, CircleDot, CircleX, Coins, Download, Eye, FileText, Flag, Hash, History, Layers, Loader2, Play, RefreshCw, SlidersHorizontal, TrendingUp } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Callout from '../components/Callout.jsx';
import Modal from '../components/Modal.jsx';
import Drawer from '../components/Drawer.jsx';
import NewProductMenu from '../components/NewProductMenu.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import StatusPill from '../components/StatusPill.jsx';
import FactCards from '../components/FactCard.jsx';
import KvTable, { KvChips, KvCode } from '../components/KvTable.jsx';
import { PlainTable } from '../components/RecordTabs.jsx';
import ValuationView, { RvPill, levelText, money } from '../components/ValuationView.jsx';
import { RunFlow } from '../components/RevalSettingsView.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useToast } from '../components/Toast.jsx';
import { downloadExcel } from '../utils/csv.js';
import { dealPath } from '../config/dealProducts.js';
import { RV_BASE } from '../config/marketRisk.js';
import { CURRENT_USER } from '../data/mockData.js';
import { BUSINESS_DATE, dmy, useMd } from '../data/marketData/ops.js';
import { useYc } from '../data/yieldCurves/ops.js';
import { RV_FAMILIES, familyLabel, familyOfItem, productOfItem, rvSettingsDef, rvSettingsDefFor, typeLabel } from '../data/revaluation/defs.js';
import { FLAGGED, ST, TYPES, summarise } from '../data/revaluation/engine.js';
import { accept, daysOnLastValue, escalated, fixOf, foreignIds, inputCheck, inputsNow, itemById, postedOf, postedText, rerun, rowsOn, runOn, rvState, summaryOn, tilesOn, useRv } from '../data/revaluation/ops.js';
import { RUN_FIELDS, RUN_GROUPS, approve as approveSettings, changesOf, reject as rejectSettings, saveDraft as saveSettings, submit as submitSettings, useRunSettings, validate } from '../data/revaluation/runSettings.js';
import { ProductForm } from './ProductPages.jsx';
import './CountryPages.css';
import './Products.css';
import './MarketData.css';
import './Revaluation.css';

const ME_NAME = () => CURRENT_USER.name;

/*
 * Configuration › Market Risks › Revaluation (EGORA-BRD-REV-001 v0.3): the Revaluation Monitor. Since 17 Dec 2026 there are
 * no Run / Settings tabs: the page is the run (SCR-01A, two tabs Run summary and Needs attention, with SCR-01B Rerun and
 * Accept), and the Settings button opens the bank-wide settings (SCR-01C) in a slide-in with Save and Submit for approval.
 * A line of the Run summary and every revalued item open in a slide-in from the right (the item: its details and the
 * SCR-02 valuation, components/ValuationView.jsx, also the Revaluation tab of every deal's page).
 */

// the settings view: the run as a flow; the product's own settings as a two-column table (the form is unchanged)
rvSettingsDef.viewTabs = (r, tabs) => tabs.map((t) => (t.id === 'settings' ? { ...t, sections: t.sections.map((s) => (s.title === 'Run' ? { title: 'Run', meta: `${r.v.trigger} · latest ${r.v.latestStart}`, node: <RunFlow v={r.v} /> } : s)) } : t));

// New settings (16 Dec 2026): a menu of the product categories first, like New Product; the + beside a record's title too
const SETTINGS_NEW = `${rvSettingsDef.base}/new`;
rvSettingsDef.newMenu = ({ compact = false }) => <NewProductMenu newLabel="New settings" compact={compact} to={(key) => `${SETTINGS_NEW}?family=${key}`} />;

/* ---------- New Revaluation settings: the category picked from the New menu; without one, back to the Settings tab ---------- */
export function RvSettingsNewPage() {
  const [params] = useSearchParams();
  const family = RV_FAMILIES.find((p) => p.key === params.get('family'));
  if (!family) return <Navigate to={`${RV_BASE}?tab=settings`} replace />;
  const def = rvSettingsDefFor(family.key);
  return (
    <ProductForm
      key={family.key}
      def={def}
      title="New Revaluation settings"
      badge={
        <span className="prd-category">
          <family.def.icon size={14} strokeWidth={2} aria-hidden="true" />
          {familyLabel(family.key)}
        </span>
      }
    />
  );
}

// the revaluation types an item went through on a run: its own, and FX revaluation when it is in a foreign currency
const typesOf = (r) => [r.item.kind, ...(r.snap.fxGain != null ? ['fxr'] : [])];
const short = (key) => ({ sec: 'Securities price', fx: 'FX mark to market', mm: 'MM and repo fair value', fxr: 'FX revaluation' })[key] ?? key;

export function RvPage() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const rs = useRunSettings();
  // the old Settings tab address opens the settings slide-in
  const [setOpen, setSetOpen] = useState(params.get('tab') === 'settings');
  useEffect(() => {
    if (params.get('tab')) setParams({}, { replace: true });
  }, [params, setParams]);
  const p = rs.pending;
  return (
    <div className="prd-page mdg-page">
      <PageHeader
        title="Revaluation Monitor"
        actions={
          <Button variant="outline" block={false} onClick={() => setSetOpen(true)}>
            <SlidersHorizontal size={15} />
            Settings
          </Button>
        }
      />
      {p && (
        <Callout
          tone="warning"
          title="Revaluation settings changed and need approval"
          actions={
            <>
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => setSetOpen(true)}>
                Review
              </Button>
              <Button block={false} className="btn--sm" onClick={() => toast(approveSettings(ME_NAME()).message)}>
                <CheckCheck size={14} />
                Approve
              </Button>
            </>
          }
        >
          {`${p.by} changed ${p.changes.map(([k, a, b]) => `${k} (${a} to ${b})`).join(', ')}. They apply from the next business day once approved.`}
        </Callout>
      )}
      <RunTab />
      <SettingsDrawer open={setOpen} onClose={() => setSetOpen(false)} />
    </div>
  );
}

/* ---------- Settings (17 Dec 2026): the bank-wide revaluation settings in a slide-in from the right, opened from the
 * Settings button. Save settings keeps a draft; Submit for approval locks it until it is approved (the signed-in user
 * may approve for the demo) or rejected. ---------- */
const optionsOf = (o) => o.map((x) => (typeof x === 'string' ? { value: x, label: x } : x));
function SettingsDrawer({ open, onClose }) {
  const rs = useRunSettings();
  const toast = useToast();
  const [v, setV] = useState(rs.current);
  const [errors, setErrors] = useState({});
  const [note, setNote] = useState(null);
  useEffect(() => {
    if (!open) return;
    setV({ ...rs.current, ...(rs.pending?.values ?? rs.draft?.values ?? {}) });
    setErrors({});
    setNote(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const locked = Boolean(rs.pending);
  const changed = new Set(changesOf(v).map(([k]) => k));
  const put = (k) => (e) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };
  const save = () => {
    const e = validate(v);
    setErrors(e);
    if (Object.keys(e).length) return;
    toast(saveSettings(v, ME_NAME()).message);
    onClose();
  };
  const send = () => {
    const e = validate(v);
    setErrors(e);
    if (Object.keys(e).length) return;
    const res = submitSettings(v, ME_NAME());
    if (!res.ok) return setNote(res.error);
    toast(res.message);
    return onClose();
  };
  const decide = (fn) => {
    toast(fn(ME_NAME()).message);
    onClose();
  };
  const field = (f) => {
    const common = { label: f.label, info: f.info, required: f.type !== 'ro', error: errors[f.key], disabled: locked || f.type === 'ro', value: v[f.key] ?? '' };
    const node =
      f.type === 'select' ? (
        <SelectField {...common} options={optionsOf(f.options)} onChange={put(f.key)} />
      ) : (
        <TextField {...common} inputMode={f.type === 'num' ? 'numeric' : undefined} placeholder={f.type === 'time' ? 'HH:MM' : undefined} maxLength={f.type === 'time' ? 5 : 3} onChange={put(f.key)} />
      );
    return (
      <div key={f.key} className={`rv-set__f${changed.has(f.label) ? ' is-changed' : ''}${f.type === 'ro' ? ' rv-set__f--wide' : ''}`}>
        {node}
      </div>
    );
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      className="rv-drawer rv-drawer--set"
      title="Revaluation settings"
      subtitle={`Version ${rs.version} · approved by ${rs.approved.by} on ${dmy(rs.approved.at.slice(0, 10))}`}
      footer={
        locked ? (
          <>
            <Button variant="neutral" block={false} onClick={() => decide(rejectSettings)}>
              Reject
            </Button>
            <Button block={false} onClick={() => decide(approveSettings)}>
              <CheckCheck size={14} />
              Approve
            </Button>
          </>
        ) : (
          <>
            <Button variant="neutral" block={false} onClick={save}>
              Save settings
            </Button>
            <Button block={false} onClick={send}>
              Submit for approval
            </Button>
          </>
        )
      }
    >
      <div className="rv-set">
        {locked && (
          <Callout tone="warning" title="Waiting for approval">
            {`${rs.pending.by} sent ${rs.pending.changes.length} change${rs.pending.changes.length === 1 ? '' : 's'} at ${rs.pending.at.slice(11, 16)}. The settings stay locked until the change is approved or rejected.`}
          </Callout>
        )}
        {!locked && rs.draft && <span className="rv-set__draft">{`Draft saved at ${rs.draft.at.slice(11, 16)}, not yet sent for approval`}</span>}
        {note && (
          <Callout tone="info" title="Nothing to send">
            {note}
          </Callout>
        )}
        {RUN_GROUPS.map((g) => (
          <section key={g.title} className="rv-set__group">
            <h4>{g.title}</h4>
            <div className="rv-set__grid">{g.keys.map((k) => field(RUN_FIELDS.find((f) => f.key === k)))}</div>
          </section>
        ))}
      </div>
    </Drawer>
  );
}

const matches = (r, q) => {
  if (!q) return true;
  const i = r.item;
  return `${i.label} ${i.ref} ${i.isin ?? ''} ${i.book} ${i.product} ${i.deals.map((d) => d.ref).join(' ')}`.toLowerCase().includes(q);
};
const ifrsCell = (snap) => {
  const p = postedOf(snap, 'IFRS');
  return `${money(p.amount)} (${p.where})`;
};
const typeChips = (r) => (
  <span className="rv-types">
    {typesOf(r).map((k) => (
      <span key={k}>{short(k)}</span>
    ))}
  </span>
);

/* ---------- SCR-01A Run (17 Dec 2026): two tabs, Run summary and Needs attention. Today's run opens empty until it
 * is run; a run or rerun loads with a skeleton table. Each table has search and one Filter (run date, revaluation
 * type, show) on the left and small actions on the right: Rerun, Accept, View Deal, Export. ---------- */
// today's run shows once Run is pressed, and stays shown while the app is open
let ranToday = false;
const RUN_SUBTABS = ['summary', 'attention'];
const SUMMARY_COLS = ['Revaluation Type', 'Revalued Per', 'Items', 'Valued', 'Flagged', 'Postings', 'IFRS P&L (NGN)', 'IFRS OCI (NGN)', 'Management P&L (NGN)', 'Status'];
const SUMMARY_NUM = [2, 3, 4, 5, 6, 7, 8];
const RUN_STEPS = ['Read market data and curves', 'Value every open item', 'Post the adjustments', 'Share with Risk and Finance'];
const needsAction = (r) => FLAGGED.includes(r.status) || r.status === ST.rejected;
const bar = (i, w) => <span key={i} className="rv-skel" style={{ width: w }} />;

function RunTab() {
  useRv();
  useYc();
  useMd();
  const toast = useToast();
  const navigate = useNavigate();
  const [sub, setSub] = useState('summary');
  const [f, setF] = useState({ date: BUSINESS_DATE, type: ALL, show: 'Needs action', status: ALL });
  const [search, setSearch] = useState('');
  const [ticked, setTicked] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState(null);
  const [started, setStarted] = useState(ranToday);
  // a run in progress: { first (the day's run) or ids (null = whole run) and reason for a rerun, pct }
  const [running, setRunning] = useState(null);
  const [flash, setFlash] = useState(false);
  // the item open in the slide-in on the right, and the Run summary line open in the slim one
  const [view, setView] = useState(null);
  const [typeView, setTypeView] = useState(null);
  const run = runOn(f.date);
  const today = f.date === BUSINESS_DATE;
  const shown = Boolean(run) && (!today || started);
  const first = Boolean(running?.first);
  const all = rowsOn(f.date);
  const q = search.trim().toLowerCase();
  const matched = useMemo(() => all.filter((r) => (f.type === ALL || typesOf(r).includes(f.type)) && matches(r, q)), [all, f.type, q]);
  const rows = useMemo(() => matched.filter((r) => (f.status !== ALL ? r.status === f.status : f.show === 'All' || needsAction(r))), [matched, f.status, f.show]);
  const summary = useMemo(() => summarise(matched).filter((s) => (f.type === ALL || s.key === f.type) && (!q || s.items > 0)), [matched, f.type, q]);
  const inView = sub === 'summary' ? matched : rows;
  const tickedRows = all.filter((r) => ticked.includes(r.id));
  const idle = shown && today && !running;
  // the actions read the ticked items; with none ticked, what the table shows
  const acceptable = (tickedRows.length ? tickedRows : inView).filter((r) => FLAGGED.includes(r.status));
  const canRerun = idle && tickedRows.every((r) => r.status !== ST.valued);
  const canAccept = idle && acceptable.length > 0 && (!tickedRows.length || acceptable.length === tickedRows.length);
  const oneDeal = !shown || running ? null : tickedRows.length === 1 ? tickedRows[0] : !tickedRows.length && inView.length === 1 ? inView[0] : null;
  const tiles = tilesOn(f.date);
  const attention = shown ? all.filter(needsAction).length : null;
  const correction = today && shown ? rvState().correction : null;
  const busy = (r) => running && !first && (!running.ids || running.ids.includes(r.id));
  const put = (k) => (value) => {
    setF((x) => ({ ...x, [k]: value, ...(k === 'show' ? { status: ALL } : {}) }));
    if (k === 'date') setTicked([]);
  };

  // the day's run and a rerun load for a moment, with their progress over a skeleton table, then show their result
  const startRun = () => {
    setError(null);
    setRunning({ first: true, ids: null, pct: 0 });
  };
  const startRerun = (ids, reason) => {
    setDialog(null);
    setError(null);
    setRunning({ ids, reason, pct: 0 });
  };
  const active = Boolean(running);
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setRunning((x) => x && { ...x, pct: Math.min(100, x.pct + 5 + Math.random() * 8) }), 160);
    return () => clearInterval(t);
  }, [active]);
  useEffect(() => {
    if (!running || running.pct < 100) return undefined;
    if (running.first) {
      ranToday = true;
      setStarted(true);
      setRunning(null);
      toast(`Revaluation run ${run.id} completed`);
    } else {
      const res = rerun(running.ids, running.reason);
      setRunning(null);
      setTicked([]);
      if (!res.ok) return setError(res.error), undefined;
      toast(res.message);
    }
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 1800);
    return () => clearTimeout(t);
  }, [running, toast, run]);

  const done = (res) => {
    if (!res.ok) return setError(res.error);
    setError(null);
    toast(res.message);
    setTicked([]);
    return setDialog(null);
  };
  // the run's figures as the standard fact cards (tinted icon tile, small capital label, bold value); a status card
  // opens Needs attention filtered to that status
  const card = (Icon, label, value, status, tone) => {
    const text = (
      <>
        <span className={`fact-card__icon fact-card__icon--${tone}`}>{running && label === 'Run' ? <Loader2 size={15} className="rv-spin" /> : <Icon size={15} strokeWidth={1.6} />}</span>
        <span className="fact-card__text">
          <span className="fact-card__label">{label}</span>
          <span className="fact-card__value">{value}</span>
        </span>
      </>
    );
    if (!status) return <div key={label} className="fact-card fact-card--icon">{text}</div>;
    return (
      <button
        key={label}
        type="button"
        className={`fact-card fact-card--icon rv-card${f.status === status && sub === 'attention' ? ' is-on' : ''}`}
        disabled={Boolean(running)}
        aria-pressed={f.status === status && sub === 'attention'}
        onClick={() => {
          setF((x) => ({ ...x, status: x.status === status && sub === 'attention' ? ALL : status }));
          setSub('attention');
        }}
      >
        {text}
      </button>
    );
  };
  const viewDeal = (r) => {
    if (r.item.app) return navigate(`${dealPath(r.item.app)}?tab=Revaluation`);
    if (r.item.kind === 'sec') return setDialog({ kind: 'pick', row: r });
    return setView(r.id);
  };
  const exportIt = () =>
    sub === 'summary'
      ? downloadExcel(
          `revaluation-summary-${f.date}.xls`,
          [
            ['Revaluation Type', (s) => s.label],
            ['Revalued Per', (s) => s.per],
            ['Items', (s) => s.items],
            ['Valued', (s) => s.valued],
            ['Flagged', (s) => s.flagged],
            ['Postings', (s) => s.postings],
            ['IFRS P&L (NGN)', (s) => s.ifrsPl],
            ['IFRS OCI (NGN)', (s) => s.ifrsOci],
            ['Management P&L (NGN)', (s) => s.mgmtPl],
            ['Status', (s) => s.status],
          ].map(([header, value]) => ({ header, value })),
          summary
        )
      : downloadExcel(
          `revaluation-${f.date}.xls`,
          [
            ['Item', (r) => r.item.label],
            ['Product', (r) => productOfItem(r.item)],
            ['Book', (r) => r.item.book],
            ['Revaluation Type', (r) => typesOf(r).map(typeLabel).join('; ')],
            ['Value (NGN)', (r) => r.snap.fvBase],
            ['Level', (r) => `Level ${r.snap.level}`],
            ['IFRS Posted (NGN)', (r) => ifrsCell(r.snap)],
            ['Management Posted (NGN)', (r) => postedOf(r.snap, 'Management').amount],
            ['Journal', (r) => r.snap.journal],
            ['Problem', (r) => r.snap.problem],
            ['Fix', (r) => fixOf(r)],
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
        aria-label={`Tick ${r.item.label}`}
        checked={ticked.includes(r.id)}
        disabled={!today || Boolean(running) || r.status === ST.valued}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setTicked((t) => (e.target.checked ? [...t, r.id] : t.filter((x) => x !== r.id)))}
      />
    ),
  };
  const columns = [
    tick,
    { key: 'item', header: 'Item', sortable: true, sortValue: (r) => r.item.label, render: (r) => <b className="prd-strong">{r.item.label}</b> },
    { key: 'product', header: 'Product / Book', render: (r) => <span className="rv-two"><span>{productOfItem(r.item)}</span><small>{r.item.book}</small></span> },
    { key: 'value', header: 'Value (NGN)', align: 'right', sortable: true, sortValue: (r) => r.snap.fvBase, render: (r) => <span className="num">{money(r.snap.fvBase)}</span> },
    { key: 'level', header: 'Level', sortable: true, sortValue: (r) => r.snap.level, render: (r) => `Level ${r.snap.level}` },
    { key: 'problem', header: 'Problem', wrap: true, width: '22%', render: (r) => <span className="ycp-wrap">{r.snap.problem || '—'}</span> },
    { key: 'fix', header: 'Fix', wrap: true, width: '20%', render: (r) => <span className="ycp-wrap">{fixOf(r)}</span> },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) =>
        busy(r) ? (
          <span className="rv-busy">
            <Loader2 size={13} className="rv-spin" />
            Revaluing
          </span>
        ) : (
          <RvPill s={r.status} />
        ),
    },
  ];
  const skelColumns = [
    { key: 'sn', header: 'S/N', width: 56, render: () => bar(0, 14) },
    ...columns.slice(1).map((c, j) => ({ ...c, sortable: false, render: () => bar(j, ['70%', '80%', '60%', '50%', '90%', '85%', '70%'][j]) })),
  ];
  const skelRows = Array.from({ length: 6 }, (_, i) => ({ id: `skel-${i}` }));

  const scopeCount = running ? (running.ids?.length ?? all.length) : 0;
  const progress = running && (
    <div className="rv-progress" role="status">
      <Loader2 size={16} className="rv-spin" />
      <b>{`${first ? 'Running' : 'Rerunning'} the revaluation · ${scopeCount.toLocaleString('en-US')} item${scopeCount === 1 ? '' : 's'}`}</b>
      <span className="rv-bar-line">
        <span style={{ width: `${running.pct}%` }} />
      </span>
      <small>{running.pct < 35 ? 'Reading the latest market data and curves' : running.pct < 75 ? 'Valuing and reversing the earlier adjustments' : 'Posting the new adjustments'}</small>
      <em>{Math.floor(running.pct)}%</em>
    </div>
  );

  const typeOptions = TYPES.map((t) => ({ value: t.key, label: t.label }));
  const filters = [
    { key: 'type', label: 'Revaluation Type', value: f.type, options: typeOptions, allLabel: 'All revaluation types', onChange: put('type') },
    ...(sub === 'attention'
      ? [
          {
            key: 'show',
            label: 'Show',
            value: f.show,
            allLabel: null,
            options: [
              { value: 'Needs action', label: 'Items needing action' },
              { value: 'All', label: 'All revalued items' },
            ],
            onChange: put('show'),
          },
          { key: 'status', label: 'Status', value: f.status, options: Object.values(ST), allLabel: 'All statuses', onChange: put('status') },
        ]
      : []),
  ];
  const act = (Icon, label, disabled, onClick) => (
    <button type="button" className="rv-act" disabled={disabled} onClick={onClick}>
      <Icon size={14} />
      {label}
    </button>
  );
  const toolbar = (
    <TableToolbar
      search={search}
      onSearch={setSearch}
      searchPlaceholder="Deal, ISIN or book"
      filters={filters}
      extra={<TextField label="Run Date" type="date" required value={f.date} max={BUSINESS_DATE} disabled={Boolean(running)} onChange={(e) => put('date')(e.target.value)} />}
      extraActive={!today}
      onClearExtra={() => put('date')(BUSINESS_DATE)}
      actions={
        <span className="rv-acts" role="group" aria-label="Revaluation actions">
          {act(RefreshCw, 'Rerun', !canRerun, () => setDialog({ kind: 'rerun', ids: tickedRows.map((r) => r.id) }))}
          {act(CheckCheck, 'Accept', !canAccept, () => setDialog({ kind: 'accept', rows: acceptable }))}
          {act(Eye, 'View Deal', !oneDeal, () => viewDeal(oneDeal))}
          {act(Download, 'Export', !shown || Boolean(running), exportIt)}
        </span>
      }
    />
  );

  // before the day's run: what the run does, and the button that starts it
  const empty =
    run && today ? (
      <div className="rv-empty">
        <span className="rv-empty__icon" aria-hidden="true">
          <Play size={20} />
        </span>
        <h3>{`Revaluation not yet run for ${dmy(f.date)}`}</h3>
        <p>{`Values ${all.length.toLocaleString('en-US')} open items at today's prices and curves, then posts the adjustments.`}</p>
        <ol className="rv-empty__steps">
          {RUN_STEPS.map((s, i) => (
            <li key={s}>
              <b>{i + 1}</b>
              {s}
            </li>
          ))}
        </ol>
        <Button block={false} onClick={startRun}>
          <Play size={14} />
          Run revaluation
        </Button>
      </div>
    ) : (
      <EmptyState title={`No revaluation run for ${dmy(f.date)}`} description="The monitor keeps today's run and the four business days before it." />
    );

  return (
    <>
      {(shown || first) && (
        <div className="fact-cards rv-cards">
          {first ? (
            Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="fact-card fact-card--icon rv-card--skel" aria-hidden="true">
                <span className="fact-card__icon rv-skel-tile" />
                <span className="fact-card__text">
                  {bar(0, 64)}
                  {bar(1, 40)}
                </span>
              </div>
            ))
          ) : (
            <>
              {card(Play, 'Run', running ? `Rerunning ${Math.floor(running.pct)}%` : `${run.status} ${run.completedAt}`, null, 'purple')}
              {card(Hash, 'Items', tiles.items.toLocaleString('en-US'), null, 'purple')}
              {card(CircleCheck, 'Valued', tiles.valued.toLocaleString('en-US'), ST.valued, 'green')}
              {card(History, 'Last value kept', tiles.last, ST.last, 'amber')}
              {card(TrendingUp, 'Previous curve', tiles.prev, ST.prev, 'amber')}
              {card(CircleX, 'Posting rejected', tiles.rejected, ST.rejected, 'red')}
              {card(CheckCheck, 'Accepted', tiles.accepted, ST.accepted, 'blue')}
            </>
          )}
        </div>
      )}
      <Panel className={`rv-run${flash ? ' rv-flash' : ''}`}>
        <div className="rv-subbar">
          <Tabs
            label="Run"
            value={sub}
            onChange={setSub}
            tabs={[
              { value: 'summary', label: 'Run summary' },
              { value: 'attention', label: 'Needs attention', count: attention ?? undefined },
            ]}
          />
          {shown && !running && (
            <span className="rv-steps">
              <span className="rv-steps__run">{run.id}</span>
              {[
                ['Inputs ready', run.steps.inputs],
                ['Valued', run.steps.valued],
                ['Posted', run.steps.posted],
                ['Shared', run.steps.shared],
              ].map(([k, t]) => (
                <span key={k}>
                  <CircleCheck size={13} />
                  {k} {t}
                </span>
              ))}
            </span>
          )}
        </div>
        {(error || correction) && (
          <div className="rv-notes">
            {error && (
              <Callout tone="danger" title="Not done">
                {error}
              </Callout>
            )}
            {correction && !running && (
              <Callout
                tone="warning"
                title="Official USD/NGN close restated after the run"
                actions={
                  <Button block={false} variant="neutral" className="btn--sm" onClick={() => setDialog({ kind: 'rerun', ids: foreignIds(), reason: `Official USD/NGN close restated from ${money(correction.from)} to ${money(correction.to)}` })}>
                    Rerun FX revaluation
                  </Button>
                }
              >
                {`${money(correction.from)} to ${money(correction.to)}. ${foreignIds().length} foreign-currency items were translated at the old rate.`}
              </Callout>
            )}
          </div>
        )}
        {toolbar}
        {progress}
        {!shown && !first ? (
          empty
        ) : sub === 'summary' ? (
          <div className="rv-summary">
            {running ? (
              <PlainTable numeric={SUMMARY_NUM} columns={SUMMARY_COLS} rows={TYPES.map(() => SUMMARY_COLS.map((_, j) => bar(j, j === 0 ? '80%' : j === 9 ? '70%' : '60%')))} />
            ) : summary.length ? (
              <PlainTable
                numeric={SUMMARY_NUM}
                onRow={(i) => setTypeView(summary[i].key)}
                columns={SUMMARY_COLS}
                rows={summary.map((s) => [<b key="t" className="prd-strong">{s.label}</b>, s.per, s.items.toLocaleString('en-US'), s.valued.toLocaleString('en-US'), s.flagged, s.postings.toLocaleString('en-US'), money(s.ifrsPl), money(s.ifrsOci), money(s.mgmtPl), <StatusPill key="s" tone={s.flagged || s.rejected ? 'amber' : 'green'} label={s.status} />])}
              />
            ) : (
              <EmptyState title="No items match" />
            )}
          </div>
        ) : first ? (
          <DataTable rows={skelRows} columns={skelColumns} pageSize={10} pageSizes={[10, 20, 50, 100]} serial={false} />
        ) : (
          <DataTable
            rows={rows}
            pageSize={10}
            pageSizes={[10, 20, 50, 100]}
            onRowClick={(r) => setView(r.id)}
            empty={
              <EmptyState
                icon={CheckCheck}
                title={f.show === 'All' || q || f.type !== ALL || f.status !== ALL ? 'No items match' : 'Nothing needs attention'}
                description={f.show === 'All' || q || f.type !== ALL || f.status !== ALL ? undefined : 'Every item was valued and posted.'}
              />
            }
            columns={columns}
          />
        )}
      </Panel>
      <ItemDrawer id={view} date={f.date} onClose={() => setView(null)} />
      <TypeDrawer
        type={typeView}
        date={f.date}
        onClose={() => setTypeView(null)}
        onShow={(t) => {
          setTypeView(null);
          setF((x) => ({ ...x, type: t, show: 'All', status: ALL }));
          setSearch('');
          setSub('attention');
        }}
      />
      {dialog?.kind === 'rerun' && <RerunDialog ids={dialog.ids} reason={dialog.reason} run={run} close={() => setDialog(null)} start={startRerun} />}
      {dialog?.kind === 'accept' && <AcceptDialog rows={dialog.rows} close={() => setDialog(null)} done={done} />}
      {dialog?.kind === 'pick' && (
        <Modal open size="md" title={`Deals in ${dialog.row.item.label}`} onClose={() => setDialog(null)} actions={<Button block={false} variant="neutral" onClick={() => setDialog(null)}>Close</Button>}>
          <PlainTable
            numeric={[1]}
            columns={['Deal', 'Nominal Held']}
            rows={dialog.row.item.deals.map((d) => [<b key="d" className="prd-strong">{d.ref}</b>, money(d.nominal)])}
            onRow={(i) => {
              const d = dialog.row.item.deals[i];
              if (d.app) navigate(`${dealPath(d.app)}?tab=Revaluation`);
              else (setDialog(null), setView(dialog.row.id));
            }}
          />
        </Modal>
      )}
    </>
  );
}

/* ---------- SCR-01B Rerun Revaluation: what reruns, with what, and why ---------- */
function RerunDialog({ ids, reason: given, run, close, start }) {
  useYc();
  useMd();
  const [scope, setScope] = useState(ids.length ? 'selected' : 'whole');
  const chosen = scope === 'selected' ? ids : null;
  const nibor = ids.some((id) => rvState().items.find((i) => i.id === id)?.curves.includes('NGN.NIBOR.3M.PROJ'));
  const [reason, setReason] = useState(given ?? (nibor ? 'NIBOR curve rebuilt after 6M rate was linked' : 'Market data corrected and approved'));
  const [tried, setTried] = useState(false);
  const check = useMemo(() => inputCheck(chosen), [chosen]);
  const inputs = useMemo(() => inputsNow(chosen).split('; '), [chosen]);
  const count = chosen ? chosen.length : rvState().items.length;
  const go = () => {
    setTried(true);
    if (reason.trim()) start(chosen, reason.trim());
  };
  return (
    <Modal
      open
      size="lg"
      icon={RefreshCw}
      title="Rerun revaluation"
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button block={false} onClick={go}>
            <RefreshCw size={14} />
            {`Rerun ${count.toLocaleString('en-US')} item${count === 1 ? '' : 's'}`}
          </Button>
        </>
      }
    >
      <div className="rv-rerun">
        {ids.length > 0 && (
          <div className="field">
            <span className="field__label">Scope</span>
            <SegmentedControl
              fill
              label="Scope"
              value={scope}
              onChange={setScope}
              options={[
                { value: 'selected', label: `Selected items (${ids.length})` },
                { value: 'whole', label: 'Whole run' },
              ]}
            />
          </div>
        )}
        <KvTable
          wide
          rows={[
            ['Run', <KvCode key="r">{run.id}</KvCode>],
            ['Run date', dmy(run.date)],
            ['Items', `${count.toLocaleString('en-US')}${chosen ? ' selected' : ', the whole run'}`],
            ['Inputs now available', <KvChips key="i" items={inputs} />],
            ['Postings', 'The earlier adjustments are reversed and the new ones posted'],
            ['Snapshots', 'A new version for each item; the earlier ones are kept'],
            ['Closed periods', 'Not reopened; differences post in the open period'],
          ]}
        />
        <Callout tone={check.ok ? 'success' : 'warning'} title={check.ok ? 'Inputs check passed' : 'Some items will still be flagged'}>
          {check.text}
        </Callout>
        <TextAreaField label="Reason" required rows={2} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} error={tried && !reason.trim() ? 'Enter why you are rerunning.' : undefined} />
      </div>
    </Modal>
  );
}

function AcceptDialog({ rows, close, done }) {
  const last = rows.some((r) => r.status === ST.last);
  const [reason, setReason] = useState(last ? 'No trade in the market; last price confirmed by Middle Office' : 'Previous curve confirmed by Middle Office for today');
  return (
    <Modal
      open
      size="md"
      title={rows.length === 1 ? `Accept the flagged value of ${rows[0].item.label}?` : `Accept ${rows.length} flagged values?`}
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button
            block={false}
            onClick={() =>
              done(
                accept(
                  rows.map((r) => r.id),
                  reason
                )
              )
            }
          >
            Accept
          </Button>
        </>
      }
    >
      <TextAreaField label="Reason" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

// the products a revaluation type covers (17 Dec 2026: settings are one bank-wide set, so no links to per-product records)
const settingsLinks = (families) => families.map((k) => <span key={k}>{familyLabel(k)}</span>);

/* ---------- a Run Summary line, in a slim slide-in from the right (16 Dec 2026): the type's totals on this run; Show
 * these items opens Needs attention set to it ---------- */
function TypeDrawer({ type, date, onClose, onShow }) {
  useRv();
  const run = runOn(date);
  const s = type && run ? summaryOn(date).find((x) => x.key === type) : null;
  const products = s ? [...new Set(rowsOn(date).filter((r) => typesOf(r).includes(type)).map((r) => familyOfItem(r.item)))] : [];
  return (
    <Drawer
      open={Boolean(s)}
      onClose={onClose}
      className="rv-drawer rv-drawer--slim"
      title={s?.label ?? ''}
      subtitle={s ? `${run.id} · ${dmy(date)}` : ''}
      footer={
        s ? (
          <Button block={false} onClick={() => onShow(type)}>
            <Eye size={14} />
            Show these items
          </Button>
        ) : undefined
      }
    >
      {s && (
        <div className="rv-item">
          <div className="rv-facts rv-facts--2">
            <FactCards
              facts={[
                { label: 'Items', value: s.items.toLocaleString('en-US'), icon: Hash, tone: 'purple' },
                { label: 'Valued', value: s.valued.toLocaleString('en-US'), icon: CircleCheck, tone: 'green' },
                { label: 'Flagged', value: s.flagged.toLocaleString('en-US'), icon: Flag, tone: 'amber' },
                { label: 'Postings', value: s.postings.toLocaleString('en-US'), icon: FileText, tone: 'blue' },
              ]}
            />
          </div>
          <KvTable
            rows={[
              ['Status', <StatusPill key="s" tone={s.flagged || s.rejected ? 'amber' : 'green'} label={s.status} />],
              ['Revalued per', s.per],
              ['Products', <span key="p" className="rv-links">{settingsLinks(products)}</span>],
              ['IFRS P&L (NGN)', money(s.ifrsPl)],
              ['IFRS OCI (NGN)', money(s.ifrsOci)],
              ['Management P&L (NGN)', money(s.mgmtPl)],
              ['Rejected postings', String(s.rejected)],
            ]}
          />
        </div>
      )}
    </Drawer>
  );
}

/* ---------- a revalued item, in a slide-in from the right (16 Dec 2026): what it is, what it was valued with and what it
 * posted, then its valuation ---------- */
function ItemDrawer({ id, date, onClose }) {
  useRv();
  const navigate = useNavigate();
  const item = id ? itemById(id) : null;
  const row = item ? rowsOn(date).find((r) => r.id === id) : null;
  return (
    <Drawer
      open={Boolean(row)}
      onClose={onClose}
      className="rv-drawer"
      title={item?.label ?? ''}
      subtitle={row ? `${productOfItem(item)} · ${item.product} · ${dmy(date)}` : ''}
      footer={
        item?.app ? (
          <Button block={false} onClick={() => navigate(`${dealPath(item.app)}?tab=Revaluation`)}>
            <Eye size={14} />
            Open deal
          </Button>
        ) : undefined
      }
    >
      {row && <ItemDetail item={item} row={row} />}
    </Drawer>
  );
}

// the item's status as a fact card: its icon and tint follow the status colours
const STATUS_ICON = { [ST.valued]: CircleCheck, [ST.last]: History, [ST.prev]: TrendingUp, [ST.rejected]: CircleX, [ST.accepted]: CheckCheck };
const STATUS_TONE = { [ST.valued]: 'green', [ST.last]: 'amber', [ST.prev]: 'amber', [ST.rejected]: 'red', [ST.accepted]: 'blue' };
function ItemDetail({ item, row }) {
  const { snap } = row;
  return (
    <div className="rv-item">
      <div className="rv-facts rv-facts--3">
        <FactCards
          facts={[
            { label: 'Status', value: row.status, icon: STATUS_ICON[row.status] ?? CircleDot, tone: STATUS_TONE[row.status] ?? 'purple' },
            { label: 'Fair value (NGN)', value: money(snap.fvBase), icon: Coins, tone: 'purple' },
            { label: 'Level', value: levelText(snap.level, snap.source), icon: Layers, tone: 'blue' },
          ]}
        />
      </div>
      <KvTable
        wide
        rows={[
          ['Product', productOfItem(item)],
          ['Product type', item.product],
          ['Revaluation types', <KvChips key="t" items={typesOf(row).map(typeLabel)} />],
          ['Book / measurement', `${item.book} / ${item.kind === 'fx' ? 'FVTPL' : item.measurement}`],
          ['Currency', item.ccy],
          item.deals.length > 0 && ['Deals', <KvChips key="d" items={item.deals.map((d) => d.ref)} code />],
          ['Valued with', snap.inputs],
          ['Posted', postedText(item, snap)],
          ['Journal', snap.journal ? <KvCode key="j">{snap.journal}</KvCode> : '—'],
          Boolean(snap.problem) && ['Problem', snap.problem],
          FLAGGED.includes(row.status) && ['Fix', fixOf(row)],
          Boolean(snap.flags.lastValue) && ['On last value', `${daysOnLastValue(snap)} business days since ${dmy(snap.flags.lastValue)}; ${escalated(snap) ? 'escalated to the Market Data Owner and Finance' : `escalates after ${rvState().settings.escalate}`}`],
          Boolean(row.accepted) && ['Accepted', `${row.accepted.by} at ${row.accepted.at.slice(11, 16)}: ${row.accepted.reason}`],
        ]}
      />
      <ValuationView key={item.id} itemId={item.id} />
    </div>
  );
}
