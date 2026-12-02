import { Fragment, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Activity, AlertCircle, ArrowDownUp, Banknote, Briefcase, Clock, Coins, Gauge, Landmark, Scale, SlidersHorizontal, TrendingUp, Wallet, AlertTriangle, SearchX, ChevronDown, ChevronRight, Download, FolderOpen, ListChevronsDownUp, ListChevronsUpDown, Plus, RefreshCw, Save, Send, CheckCircle2, Upload, Undo2, XCircle, Pencil } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FilterSelect, { ALL } from '../components/FilterSelect.jsx';
import SearchField from '../components/SearchField.jsx';
import DateRangeFilter from '../components/DateRangeFilter.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Callout from '../components/Callout.jsx';
import Checkbox from '../components/Checkbox.jsx';
import Modal from '../components/Modal.jsx';
import Tabs from '../components/Tabs.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import MultiSelectField from '../components/MultiSelectField.jsx';
import NewDealMenu from '../components/NewDealMenu.jsx';
import FactCards from '../components/FactCard.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import Badge from '../components/Badge.jsx';
import { useToast } from '../components/Toast.jsx';
import { CURRENT_USER } from '../data/mockData.js';
import { useDeals } from '../data/deals.js';
import { addDays, daysBetween, fmt, num } from '../data/dealMath.js';
import { downloadCsv } from '../utils/csv.js';
import { formatDateTime, formatDay } from '../utils/format.js';
import {
  ALL_BOOKS,
  ALL_BUCKETS,
  ASSET_CLASSES,
  BD,
  BLOTTER_COLUMNS,
  BOARD,
  BOOKS,
  CHANNELS,
  CLOSE,
  CUSTOMER_GROUPS,
  CUT_OFF,
  DATE_RULES,
  DEAL_STATUSES,
  DEAL_TYPES,
  DESKS,
  ENTITY,
  ENTITY_TZ,
  FO_BASE,
  MM_DEALS,
  PERIODS,
  RATE_GROUPS,
  SETTING_DEFAULTS,
  SETTING_LABELS,
  SETTLEMENT_STATUSES,
  SNAPSHOT,
  SORTS,
  START,
  WARNING_PCT,
  blotterViewsStore,
  businessDayLabel,
  customerRates,
  cutOffOpen,
  foSettingsStore,
  fxPositionTree,
  isInactiveBook,
  isStale,
  lastFxEvent,
  mmLadder,
  money,
  pastBusinessDays,
  pct,
  pnlTree,
  rateSheetsStore,
  rateText,
  reconcile,
  remainingDays,
  savedBlotter,
  securitiesTree,
  sheetStatus,
  showSetting,
  spreadIssues,
  timeOf,
  useBlotterRows,
  useBlotterViews,
  useFoSettings,
  useFoSettingsState,
  useRateSheets,
  viewDates,
  visibleViews,
} from '../data/frontOffice.js';
import './FrontOfficePages.css';

/*
 * Operation › front office tools (EGORA-BRD-FOT-001): Dealer (SCR-01), Deal Blotter (SCR-02 / 02A), FX Position (SCR-03),
 * Securities Position (SCR-04), Money Market Position (SCR-05), Dealer P&L (SCR-06), Rate Board with the Customer Rate
 * Sheet (SCR-08 / 08A), and Configuration › Front Office Tools (SCR-09). The screens read and display; position, P&L
 * and cash figures come from data/frontOffice.js.
 */

const ME = CURRENT_USER.name;
export const FO_PATHS = {
  dealer: `${FO_BASE}/dealer`,
  blotter: `${FO_BASE}/deal-blotter`,
  fx: `${FO_BASE}/fx-position`,
  securities: `${FO_BASE}/securities-position`,
  mm: `${FO_BASE}/money-market-position`,
  pnl: `${FO_BASE}/dealer-pnl`,
  rates: `${FO_BASE}/rate-board`,
};

/* ---------- small shared pieces ---------- */

const SmallBtn = ({ icon: Icon, children, ...p }) => (
  <Button block={false} variant="neutral" className="btn--sm" {...p}>
    {Icon && <Icon size={14} />}
    {children}
  </Button>
);
const Facts = ({ items }) => (
  <div className="fo-facts">
    {items.filter(Boolean).map(([k, v]) => (
      <span key={k}>
        <small>{k}</small>
        <b>{v}</b>
      </span>
    ))}
  </div>
);
const Num = ({ n, dp = 2, tone = false }) => <span className={`num${tone && n < 0 ? ' fo-neg' : tone && n > 0 ? ' fo-pos' : ''}`}>{money(n, dp)}</span>;
const useTone = (use) => (use == null ? 'none' : use > 100 ? 'over' : use >= WARNING_PCT ? 'warn' : 'ok');
function Use({ use, book, keyName }) {
  const tone = useTone(use);
  if (use == null) return <span className="fo-use is-none">No limit</span>;
  const title = tone === 'over' ? `Position limit exceeded for ${book} ${keyName}. (FOT-007)` : tone === 'warn' ? `Position limit use for ${book} ${keyName} is ${fmt(use, 2)}%. (FOT-006)` : undefined;
  return (
    <span className={`fo-use is-${tone}`} title={title}>
      {pct(use)}
    </span>
  );
}
function Caret({ open, onClick, label }) {
  return (
    <button type="button" className="fo-caret" aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} ${label}`} onClick={onClick}>
      {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
    </button>
  );
}
function useOpen(initial) {
  const [open, setOpen] = useState(() => new Set(initial));
  return {
    has: (id) => open.has(id),
    toggle: (id) =>
      setOpen((s) => {
        const n = new Set(s);
        if (n.has(id)) n.delete(id);
        else n.add(id);
        return n;
      }),
    all: (ids) => setOpen(new Set(ids)),
    none: () => setOpen(new Set()),
  };
}
const Label = ({ depth, open, onToggle, children, strong }) => (
  <span className="fo-label" style={{ paddingLeft: depth * 18 }}>
    {onToggle ? <Caret open={open} onClick={onToggle} label={String(children)} /> : <span className="fo-caret-gap" />}
    {strong ? <b>{children}</b> : children}
  </span>
);
const StatusLine = ({ items }) => <p className="fo-statusline">{items.filter(Boolean).join(' · ')}</p>;
const DealRef = ({ refId }) => (
  <Link className="cell-link" to={`/operation/my-deals/${refId.replace('/', '-')}`}>
    {refId}
  </Link>
);
const startText = () => `${START.level} (${START.user})`;
const contextLine = (extra = []) => [ENTITY, `Start level: ${startText()}`, `${formatDay(BD)} intraday`, ...extra];

// "Filters ▾": the screen's less-used filters in one dropdown (a field per row), with Reset and Done
function FiltersPopover({ count = 0, onReset, children, width = 340 }) {
  const btn = useRef(null);
  const pop = useRef(null);
  const [pos, setPos] = useState(null);
  const close = () => setPos(null);
  const toggle = () => {
    if (pos) return close();
    const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const r = btn.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.right - width * z, window.innerWidth - width * z - 8));
    return setPos({ left: left / z, top: (r.bottom + 6) / z });
  };
  useEffect(() => {
    if (!pos) return undefined;
    const away = (e) => !pop.current?.contains(e.target) && !btn.current?.contains(e.target) && !e.target.closest?.('.ms__pop, .filter-select__list') && close();
    const esc = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => (document.removeEventListener('mousedown', away), document.removeEventListener('keydown', esc));
  }, [pos]);
  return (
    <>
      <button ref={btn} type="button" className={`filter-select fo-filters-btn${count ? ' is-active' : ''}${pos ? ' is-open' : ''}`} aria-expanded={Boolean(pos)} onClick={toggle}>
        <SlidersHorizontal size={14} />
        <span className="filter-select__value">Filters</span>
        {count > 0 && <span className="fo-filters-btn__count">{count}</span>}
        <ChevronDown size={14} className="filter-select__chevron" />
      </button>
      {pos &&
        createPortal(
          <div ref={pop} className="fo-pop" role="dialog" aria-label="Filters" style={{ left: pos.left, top: pos.top, width }}>
            <div className="fo-pop__body">{children}</div>
            <div className="fo-pop__foot">
              <button type="button" className="fo-link" onClick={onReset}>
                Reset
              </button>
              <Button block={false} className="btn--sm" onClick={close}>
                Done
              </Button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
function TreeTools({ filters, onExpand, onCollapse, onExport }) {
  return (
    <div className="fo-tools">
      {filters}
      {onExpand && (
        <button type="button" className="fo-icon-btn" title="Expand all" aria-label="Expand all" onClick={onExpand}>
          <ListChevronsUpDown size={15} />
        </button>
      )}
      {onCollapse && (
        <button type="button" className="fo-icon-btn" title="Collapse all" aria-label="Collapse all" onClick={onCollapse}>
          <ListChevronsDownUp size={15} />
        </button>
      )}
      <button type="button" className="fo-icon-btn" title="Export" aria-label="Export" onClick={onExport}>
        <Download size={15} />
      </button>
    </div>
  );
}
const issuesOf = (tree) => tree.flatMap((d) => d.books.flatMap((b) => b.issues));
const ALL_OPTION = (label = 'All') => ({ value: ALL, label });

/* =====================================================================================================
 * SCR-01 Dealer: the start page
 * ===================================================================================================== */

export function DealerPage() {
  const navigate = useNavigate();
  const deals = useDeals();
  const rows = useBlotterRows();
  const settings = useFoSettings();
  const sheets = useRateSheets();
  const [book, setBook] = useState(ALL);
  const books = book === ALL ? ALL_BOOKS : [book];
  const mine = rows.filter((r) => books.includes(r.book));
  const today = mine.filter((r) => r.trade === BD);
  const fx = fxPositionTree(deals, { provisional: settings.showProvisional });
  const fxBooks = fx.flatMap((c) => c.desks.flatMap((d) => d.books.map((b) => ({ book: b.book, key: c.ccy, position: b.amount, use: b.use, today: b.today }))));
  const sec = securitiesTree()[0]?.books.flatMap((b) => b.issues.map((i) => ({ book: b.id, key: i.name, position: i.nominal, use: b.id === 'DEBT_FVTPL_01' ? (i.nominal / 1_000_000_000) * 100 : null }))) ?? [];
  const mm = mmLadder('NGN', settings.buckets);
  const positions = [...fxBooks, { book: 'MM_DESK_01', key: 'NGN net placed', position: mm.net, use: null }, ...sec]
    .filter((p) => books.includes(p.book))
    .sort((a, b) => (b.use ?? -1) - (a.use ?? -1));
  const top = positions.find((p) => p.use != null);
  const pnl = fxBooks.filter((p) => books.includes(p.book)).reduce((n, p) => n + p.today, 0);
  const staleRates = BOARD.filter((r) => isStale(r, settings.staleMinutes));
  const alerts = [
    ...mine.filter((r) => r.status === 'Returned').map((r) => ({ id: `ret-${r.ref}`, icon: Undo2, tone: 'red', title: `${r.ref} returned for correction`, meta: `${r.product} · ${r.counterparty}`, time: timeOf(r.updatedAt), to: r.path })),
    ...positions.filter((p) => p.use != null && p.use >= WARNING_PCT).map((p) => ({ id: `lim-${p.book}${p.key}`, icon: Gauge, tone: p.use > 100 ? 'red' : 'amber', title: `${p.book} ${p.key} at ${pct(p.use)} of its limit`, meta: 'Position limit', to: FO_PATHS.fx })),
    ...staleRates.map((r) => ({ id: `st-${r.id}`, icon: Clock, tone: 'amber', title: `${r.instrument} rate is stale`, meta: `Last update ${timeOf(r.at)}`, to: FO_PATHS.rates })),
    ...sheets.filter((s) => s.status === 'Pending Approval').map((s) => ({ id: `rs-${s.id}`, icon: AlertCircle, tone: 'blue', title: `${s.id} waiting for approval`, meta: `Customer rate sheet · ${s.group}`, to: `${FO_PATHS.rates}?tab=sheet&sheet=${s.id}` })),
  ].slice(0, 20);
  const open = cutOffOpen();

  return (
    <div className="fo-page">
      <PageHeader
        title="Dealer"
        actions={
          <div className="fo-actions">
            <Badge>{open ? `Dealing open · cut-off ${CUT_OFF}` : `Closed · cut-off ${CUT_OFF}`}</Badge>
            <FilterSelect label="Books" value={book} allLabel={`All my books (${ALL_BOOKS.length})`} options={ALL_BOOKS} onChange={setBook} />
            <SmallBtn icon={FolderOpen} onClick={() => navigate(FO_PATHS.blotter)}>
              Open Blotter
            </SmallBtn>
            <NewDealMenu />
          </div>
        }
      />
      <FactCards
        facts={[
          { label: 'Deals today', value: today.length, icon: Briefcase, tone: 'purple' },
          { label: 'Provisional (Captured)', value: today.filter((r) => r.status === 'Captured').length, icon: Activity, tone: 'blue' },
          { label: 'Returned for correction', value: mine.filter((r) => r.status === 'Returned').length, icon: Undo2, tone: 'red' },
          { label: 'Highest limit use', value: top ? `${pct(top.use)} · ${top.book}` : '—', icon: Gauge, tone: top?.use >= WARNING_PCT ? 'amber' : 'green' },
          { label: 'Today P&L (NGN)', value: money(pnl), icon: TrendingUp, tone: 'green' },
        ]}
      />
      <div className="fo-ws-grid">
        <Panel title="My Positions" count={positions.length} actions={<Link className="fo-link" to={FO_PATHS.fx}>FX Position</Link>}>
          <table className="table table--compact fo-table">
            <thead>
              <tr>
                <th>Book</th>
                <th>Position</th>
                <th className="align-right">Amount</th>
                <th className="align-right">Limit use</th>
              </tr>
            </thead>
            <tbody>
              {positions.map((p) => (
                <tr key={`${p.book}${p.key}`}>
                  <td>{p.book}</td>
                  <td>{p.key}</td>
                  <td className="align-right">
                    <Num n={p.position} />
                  </td>
                  <td className="align-right">
                    <Use use={p.use} book={p.book} keyName={p.key} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <div className="fo-ws-side">
          <Panel title="Alerts" count={alerts.length}>
            {alerts.length ? (
              <ul className="fo-alerts">
                {alerts.map((a) => {
                  const Icon = a.icon;
                  return (
                    <li key={a.id}>
                      <button type="button" onClick={() => navigate(a.to)}>
                        <span className={`fact-card__icon fact-card__icon--${a.tone}`}>
                          <Icon size={14} strokeWidth={1.6} />
                        </span>
                        <span className="fo-alerts__text">
                          <b>{a.title}</b>
                          <small>{a.meta}</small>
                        </span>
                        {a.time && <span className="fo-alerts__time">{a.time}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="fo-empty">Nothing needs you right now.</p>
            )}
          </Panel>
          <Panel title="Rates" actions={<Link className="fo-link" to={FO_PATHS.rates}>Rate Board</Link>}>
            <table className="table table--compact fo-table">
              <thead>
                <tr>
                  <th>Pair</th>
                  <th className="align-right">Bid</th>
                  <th className="align-right">Ask</th>
                  <th className="align-right">Change</th>
                </tr>
              </thead>
              <tbody>
                {BOARD.filter((r) => r.group === 'FX').map((r) => (
                  <tr key={r.id}>
                    <td>{r.id}</td>
                    <td className="align-right num">{rateText(r.bid, r)}</td>
                    <td className="align-right num">{rateText(r.ask, r)}</td>
                    <td className={`align-right num${r.change > 0 ? ' fo-pos' : r.change < 0 ? ' fo-neg' : ''}`}>
                      {r.change > 0 ? '+' : ''}
                      {fmt(r.change, 4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================================================
 * SCR-02 Deal Blotter, SCR-02A Save Blotter View
 * ===================================================================================================== */

const DATE_KEY = { 'Trade date': 'trade', 'Value date': 'value', 'Maturity date': 'maturity' };
const SORT_FN = {
  'Trade date, then Deal ID': (a, b) => (b.trade ?? '').localeCompare(a.trade ?? '') || b.ref.localeCompare(a.ref),
  'Value date, then Deal ID': (a, b) => (a.value ?? '').localeCompare(b.value ?? '') || a.ref.localeCompare(b.ref),
  'Deal ID': (a, b) => a.ref.localeCompare(b.ref),
  'Amount, largest first': (a, b) => (b.amount ?? 0) - (a.amount ?? 0),
};
const COLUMN_DEFS = {
  'Deal ID': { key: 'ref', header: 'Deal ID', render: (r) => <span className="cell-link">{r.ref}</span> },
  'Trade Date': { key: 'trade', header: 'Trade Date', render: (r) => (r.trade ? formatDay(r.trade) : '—') },
  'Value Date': { key: 'value', header: 'Value Date', render: (r) => (r.value ? formatDay(r.value) : '—') },
  Product: { key: 'product', header: 'Product' },
  Book: { key: 'book', header: 'Book', render: (r) => (isInactiveBook(r.book) ? `${r.book} (Inactive)` : r.book) },
  Counterparty: { key: 'counterparty', header: 'Counterparty' },
  Dealer: { key: 'dealer', header: 'Dealer' },
  Side: { key: 'side', header: 'Side' },
  Ccy: { key: 'ccy', header: 'Ccy' },
  Amount: { key: 'amount', header: 'Amount', align: 'right', render: (r) => <Num n={r.amount} /> },
  'Rate / Price': { key: 'rate', header: 'Rate / Price', align: 'right', render: (r) => <span className="num">{r.rate || '—'}</span> },
  'Deal Status': { key: 'status', header: 'Deal Status', render: (r) => <span title={['Captured', 'Returned'].includes(r.status) ? 'Provisional: not yet verified by Middle Office' : undefined}><StatusPill status={r.status} /></span> },
  'Settlement Status': { key: 'settlement', header: 'Settlement Status', render: (r) => <StatusPill status={r.settlement} /> },
};
const DEFAULT_VIEW = 'default';

function SaveViewModal({ open, filtersText, current, onClose }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [rule, setRule] = useState('Rolling from business date');
  const [back, setBack] = useState('0');
  const [forward, setForward] = useState('5');
  const [columns, setColumns] = useState(BLOTTER_COLUMNS);
  const [sort, setSort] = useState(SORTS[1]);
  const [isDefault, setDefault] = useState(false);
  const [shared, setShared] = useState(true);
  const [error, setError] = useState('');
  if (!open) return null;
  const save = () => {
    if (!name.trim()) return setError('Enter the view name.');
    if (!columns.length) return setError('Pick at least one column.');
    const res = blotterViewsStore.save({ name: name.trim(), shared, isDefault, filters: current.filters, dateRule: rule === 'Fixed dates' ? { kind: rule, from: current.from, to: current.to } : rule === 'Rolling from business date' ? { kind: rule, back: Number(back) || 0, forward: Number(forward) || 0 } : { kind: rule }, columns, sort });
    if (!res.ok) return setError(res.error);
    toast(`View “${res.view.name}” saved`);
    current.onSaved(res.view.id);
    onClose();
    return undefined;
  };
  return (
    <Modal
      open
      size="md"
      icon={Save}
      title="Save Blotter View"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <TextField label="View Name" required maxLength={60} value={name} error={error || undefined} onChange={(e) => (setName(e.target.value), setError(''))} />
      <TextField label="Filters Saved" readOnly value={filtersText} />
      <SelectField label="Date Rule" required options={DATE_RULES} value={rule} onChange={(e) => setRule(e.target.value)} />
      {rule === 'Rolling from business date' && (
        <div className="fo-pair">
          <TextField label="Business days back" type="number" min={0} value={back} onChange={(e) => setBack(e.target.value)} />
          <TextField label="Business days forward" type="number" min={0} value={forward} onChange={(e) => setForward(e.target.value)} />
        </div>
      )}
      <MultiSelectField label="Columns" required options={BLOTTER_COLUMNS} value={columns} onChange={setColumns} />
      <SelectField label="Sort" options={SORTS} value={sort} onChange={(e) => setSort(e.target.value)} />
      <Checkbox label="Open this view when I open the blotter" checked={isDefault} onChange={(e) => setDefault(e.target.checked)} />
      <Checkbox label="DESK_FX can use this view" checked={shared} onChange={(e) => setShared(e.target.checked)} />
    </Modal>
  );
}

export function DealBlotterPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const settings = useFoSettings();
  const live = useBlotterRows();
  const views = visibleViews(useBlotterViews());
  const mineDefault = views.find((v) => v.owner === ME && v.isDefault);
  const initial = () => {
    const fromParams = params.get('book') ? { book: params.get('book'), dealType: params.get('type') ?? ALL } : {};
    const base = { view: DEFAULT_VIEW, book: ALL, dateType: settings.dateTypeByRole.Dealer, from: BD, to: BD, dealType: ALL, status: ALL, cpty: ALL, dealer: ALL, settlement: ALL, asOf: 'live', q: '' };
    if (mineDefault && !params.get('book')) return { ...base, ...mineDefault.filters, ...viewDates(mineDefault.dateRule), view: mineDefault.id };
    return { ...base, ...fromParams };
  };
  const [f, setF] = useState(initial);
  const [saving, setSaving] = useState(false);
  const set = (patch) => setF((s) => ({ ...s, ...patch }));
  const view = views.find((v) => v.id === f.view);
  const columns = (view?.columns ?? BLOTTER_COLUMNS).map((c) => COLUMN_DEFS[c]).filter(Boolean);
  const base = f.asOf === 'live' ? live : savedBlotter(live, f.asOf);
  const needle = f.q.trim().toLowerCase();
  const rangeDays = f.from && f.to ? daysBetween(f.from, f.to) : 0;
  const cptyAlone = f.cpty !== ALL && [f.book, f.dealType, f.status, f.dealer, f.settlement].every((x) => x === ALL);
  const error = needle && settings.idSearchIgnoresDates ? null : f.from > f.to ? "The 'from' date is after the 'to' date. (FOT-002)" : !cptyAlone && rangeDays > settings.maxRange ? `The date range is longer than the maximum of ${settings.maxRange} days. (FOT-001)` : null;
  const inactive = f.book !== ALL && isInactiveBook(f.book);
  let rows = [];
  if (needle) {
    // a deal ID search ignores every other filter (setting 5), so an older deal never looks missing
    rows = base.filter((r) => r.ref.toLowerCase().startsWith(needle) || r.ref.toLowerCase().includes(needle));
    if (!settings.idSearchIgnoresDates) rows = rows.filter((r) => r[DATE_KEY[f.dateType]] >= f.from && r[DATE_KEY[f.dateType]] <= f.to);
  } else if (!error) {
    const key = DATE_KEY[f.dateType];
    const from = cptyAlone ? addDays(f.to, -settings.maxRange) : f.from;
    rows = base.filter(
      (r) =>
        (f.book === ALL ? true : r.book === f.book) &&
        r[key] >= from &&
        r[key] <= f.to &&
        (f.dealType === ALL || r.dealType === f.dealType) &&
        (f.status === ALL ? r.status !== 'Cancelled' : r.status === f.status) &&
        (f.cpty === ALL || r.counterparty === f.cpty) &&
        (f.dealer === ALL || (f.dealer === 'me' ? r.dealer === ME : r.dealer === f.dealer)) &&
        (f.settlement === ALL || r.settlement === f.settlement)
    );
  }
  rows = [...rows].sort(SORT_FN[view?.sort ?? SORTS[0]]);
  const counterparties = [...new Set(live.map((r) => r.counterparty).filter(Boolean))].sort();
  const dealers = [...new Set(live.map((r) => r.dealer).filter(Boolean))].sort();
  const books = [...new Set([...Object.keys(BOOKS), ...live.map((r) => r.book)])].sort();
  const filtersText = [f.book === ALL ? 'All my books' : `Book ${f.book}`, f.dateType, f.dealType === ALL ? null : f.dealType, f.status === ALL ? null : f.status, f.cpty === ALL ? null : f.cpty].filter(Boolean).join('; ');
  const quick = f.to === BD && f.from === BD ? 'today' : f.to === BD && f.from === addDays(BD, -6) ? '7' : f.to === BD && f.from === addDays(BD, -29) ? '30' : '';
  const moreCount = [f.view !== DEFAULT_VIEW, f.dateType !== settings.dateTypeByRole.Dealer, f.dealType !== ALL, f.settlement !== ALL, f.cpty !== ALL, f.dealer !== ALL, f.asOf !== 'live'].filter(Boolean).length;
  const resetMore = () => set({ view: DEFAULT_VIEW, dateType: settings.dateTypeByRole.Dealer, dealType: ALL, settlement: ALL, cpty: ALL, dealer: ALL, asOf: 'live' });
  const applyView = (id) => {
    if (id === DEFAULT_VIEW) return setF({ ...initial(), view: DEFAULT_VIEW, ...(mineDefault ? { book: ALL, dateType: settings.dateTypeByRole.Dealer, from: BD, to: BD, dealType: ALL } : {}) });
    const v = views.find((x) => x.id === id);
    return set({ view: id, book: ALL, dealType: ALL, status: ALL, cpty: ALL, dealer: ALL, settlement: ALL, q: '', ...v.filters, ...viewDates(v.dateRule) });
  };
  const exportCsv = () => {
    if (rows.length > 100_000) return toast('Export limited to 100,000 rows; narrow the filters. (FOT-017)', { tone: 'warning' });
    downloadCsv(`deal-blotter-${f.asOf === 'live' ? BD : f.asOf}.csv`, [{ header: `Filters: ${filtersText}; ${f.from} to ${f.to}${f.asOf === 'live' ? '' : `; As-of ${f.asOf}`}`, value: () => '' }, ...columns.map((c) => ({ header: c.header, value: (r) => r[c.key] }))], rows);
    return toast(`Exported ${rows.length} ${rows.length === 1 ? 'deal' : 'deals'}`);
  };

  return (
    <div className="fo-page">
      <PageHeader
        title="Deal Blotter"
        actions={
          <div className="fo-actions">
            <SmallBtn icon={Save} onClick={() => setSaving(true)}>
              Save View
            </SmallBtn>
          </div>
        }
      />

      {f.asOf !== 'live' && (
        <Callout tone="info" title={`Saved blotter of ${formatDay(f.asOf)}`}>
          Read-only, as at that day&rsquo;s close. (FOT-022)
        </Callout>
      )}
      {inactive && (
        <Callout tone="warning" title={`Book ${f.book} is Inactive: view only. (FOT-018)`}>
          Its deals are shown; no trading actions.
        </Callout>
      )}
      {error && (
        <Callout tone="danger" title={error}>
          Change the dates to load the blotter.
        </Callout>
      )}

      <Panel>
        <TableToolbar
          search={f.q}
          onSearch={(q) => set({ q })}
          searchPlaceholder="Search deal ID"
          filters={[
            { key: 'book', label: 'Book', value: f.book, allLabel: 'All my books', options: books.map((b) => ({ value: b, label: isInactiveBook(b) ? `${b} (Inactive)` : b })), onChange: (v) => set({ book: v }) },
            { key: 'status', label: 'Status', value: f.status, allLabel: 'All except Cancelled', options: DEAL_STATUSES, onChange: (v) => set({ status: v }) },
          ]}
          extra={
            <>
              <DateRangeFilter label={f.dateType.replace(' date', '')} from={f.from} to={f.to} onChange={({ from, to }) => set({ from, to })} />
              <FiltersPopover count={moreCount} onReset={resetMore}>
                <SelectField label="View" options={[{ value: DEFAULT_VIEW, label: 'My books: today (default)' }, ...views.map((v) => ({ value: v.id, label: `${v.name}${v.owner !== ME ? ` (${v.owner.split(' ')[0]})` : ''}` }))]} value={f.view} onChange={(e) => applyView(e.target.value)} />
                <div className="field">
                  <span className="field__label">Quick range</span>
                  <SegmentedControl
                    size="sm"
                    label="Quick range"
                    value={quick}
                    onChange={(v) => set({ to: BD, from: v === 'today' ? BD : addDays(BD, v === '7' ? -6 : -29) })}
                    options={[
                      { value: 'today', label: 'Today' },
                      { value: '7', label: 'Last 7 days' },
                      { value: '30', label: 'Last 30 days' },
                    ]}
                  />
                </div>
                <SelectField label="Date type" options={Object.keys(DATE_KEY)} value={f.dateType} onChange={(e) => set({ dateType: e.target.value })} />
                <SelectField label="Deal type" options={[ALL_OPTION('All deal types'), ...DEAL_TYPES]} value={f.dealType} onChange={(e) => set({ dealType: e.target.value })} />
                <SelectField label="Settlement status" options={[ALL_OPTION('All settlement statuses'), ...SETTLEMENT_STATUSES]} value={f.settlement} onChange={(e) => set({ settlement: e.target.value })} />
                <SelectField label="Counterparty" options={[ALL_OPTION('All counterparties'), ...counterparties]} value={f.cpty} onChange={(e) => set({ cpty: e.target.value })} />
                <SelectField label="Dealer" options={[ALL_OPTION('All dealers on my books'), { value: 'me', label: 'Me' }, ...dealers]} value={f.dealer} onChange={(e) => set({ dealer: e.target.value })} />
                <SelectField label="As-of" options={[{ value: 'live', label: 'Live' }, ...pastBusinessDays(10).map((d) => ({ value: d, label: `${formatDay(d)} (saved at close)` }))]} value={f.asOf} onChange={(e) => set({ asOf: e.target.value })} />
              </FiltersPopover>
            </>
          }
          extraActive={moreCount > 0 || f.from !== BD || f.to !== BD}
          onClearExtra={() => (resetMore(), set({ from: BD, to: BD }))}
          onExport={exportCsv}
        />
        <DataTable columns={columns} rows={rows} pageSize={10} compact onRowClick={(r) => navigate(r.path)} empty={<EmptyState icon={SearchX} title="No deals match these filters. (FOT-003)" />} />
        <p className="fo-count">
          Showing {rows.length} {rows.length === 1 ? 'deal' : 'deals'} · Trading book: {f.book === ALL ? 'All my books' : f.book}
        </p>
      </Panel>
      <SaveViewModal open={saving} filtersText={filtersText} current={{ filters: { book: f.book, dateType: f.dateType, dealType: f.dealType, status: f.status, cpty: f.cpty, dealer: f.dealer, settlement: f.settlement }, from: f.from, to: f.to, onSaved: (id) => set({ view: id }) }} onClose={() => setSaving(false)} />
    </div>
  );
}

/* =====================================================================================================
 * SCR-03 FX Position: Bank ▸ Desk ▸ Book ▸ Deal
 * ===================================================================================================== */

const MAX_IN_PLACE = 20;

export function FxPositionPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const deals = useDeals();
  const settings = useFoSettings();
  const [ccy, setCcy] = useState(ALL);
  const [provisional, setProvisional] = useState(settings.showProvisional);
  const [stamp, setStamp] = useState(() => new Date().toISOString());
  const tree = fxPositionTree(deals, { provisional, currencies: ccy === ALL ? null : [ccy] });
  const all = fxPositionTree(deals);
  const ids = tree.flatMap((c) => [c.ccy, ...c.desks.flatMap((d) => [`${c.ccy}:${d.id}`, ...d.books.map((b) => `${c.ccy}:${d.id}:${b.book}`)])]);
  const open = useOpen(['USD', 'USD:DESK_FX', 'USD:DESK_FX:FX_DESK_01']);
  const usdStale = isStale(BOARD[0], settings.staleMinutes);

  const exportCsv = () => {
    const flat = tree.flatMap((c) => [{ level: 'Bank', name: ENTITY, ...c }, ...c.desks.flatMap((d) => [{ level: 'Desk', name: d.id, ccy: c.ccy, ...d }, ...d.books.map((b) => ({ level: 'Book', name: b.book, ccy: c.ccy, ...b }))])]);
    downloadCsv('fx-position.csv', [{ header: 'Level', value: (r) => r.level }, { header: 'Name', value: (r) => r.name }, { header: 'Ccy', value: (r) => r.ccy }, { header: 'Position', value: (r) => r.amount }, { header: 'Average rate', value: (r) => fmt(r.avg, 4) }, { header: 'Revaluation rate', value: (r) => CLOSE[r.ccy] }, { header: 'Unrealised (NGN)', value: (r) => r.unrealised }, { header: 'Today P&L (NGN)', value: (r) => r.today }, { header: 'Position limit', value: (r) => r.limit ?? '' }, { header: 'Use %', value: (r) => r.use ?? '' }], flat);
    toast('Exported the FX position');
  };

  return (
    <div className="fo-page">
      <PageHeader
        title="FX Position"
        actions={
          <SmallBtn icon={RefreshCw} onClick={() => setStamp(new Date().toISOString())}>
            Refresh
          </SmallBtn>
        }
      />
      <FactCards
        facts={[
          ...all.map((c) => ({ label: `${c.ccy} position`, value: `${c.amount < 0 ? 'Short' : 'Long'} ${money(Math.abs(c.amount))}`, icon: Coins, tone: c.amount < 0 ? 'red' : 'blue' })),
          { label: 'Unrealised (NGN)', value: money(all.reduce((n, c) => n + c.unrealised, 0)), icon: Scale, tone: 'purple' },
          { label: 'Today P&L (NGN)', value: money(all.reduce((n, c) => n + c.today, 0)), icon: TrendingUp, tone: 'green' },
        ]}
      />
      <Panel
        title="Positions by bank, desk, book and deal"
        actions={
          <TreeTools
            filters={
              <FiltersPopover count={(ccy !== ALL ? 1 : 0) + (provisional !== settings.showProvisional ? 1 : 0)} onReset={() => (setCcy(ALL), setProvisional(settings.showProvisional))}>
                <SelectField label="Currency" options={[ALL_OPTION('All currencies'), ...all.map((c) => c.ccy)]} value={ccy} onChange={(e) => setCcy(e.target.value)} />
                <Checkbox label="Include Captured deals (not yet verified)" checked={provisional} onChange={(e) => setProvisional(e.target.checked)} />
              </FiltersPopover>
            }
            onExpand={() => open.all(ids)}
            onCollapse={open.none}
            onExport={exportCsv}
          />
        }
      >
        <div className="table-wrap">
          <table className="table table--compact fo-tree">
            <thead>
              <tr>
                <th>Bank / Desk / Book / Deal</th>
                <th>Ccy</th>
                <th className="align-right">Position</th>
                <th className="align-right" title="The rate the position was built at, weighted by amount">Average rate</th>
                <th className="align-right" title="Today's closing (mid) rate">Revaluation rate</th>
                <th className="align-right" title="Position × (revaluation rate − average rate)">Unrealised (NGN)</th>
                <th className="align-right" title="What the position and today's deals made today">Today P&amp;L (NGN)</th>
                <th className="align-right">Position limit</th>
                <th className="align-right" title="Position as a share of its limit">Use</th>
              </tr>
            </thead>
            <tbody>
              {tree.map((c) => (
                <Fragment key={c.ccy}>
                  <tr className="fo-row--bank">
                    <td>
                      <Label depth={0} open={open.has(c.ccy)} onToggle={() => open.toggle(c.ccy)} strong>
                        {c.ccy} · {ENTITY} (Bank)
                      </Label>
                    </td>
                    <td>
                      <b>{c.ccy}</b>
                    </td>
                    <td className="align-right"><Num n={c.amount} /></td>
                    <td className="align-right num">{fmt(c.avg, 4)}</td>
                    <td className="align-right num" title={usdStale && c.ccy === 'USD' ? `Rate for USD/NGN is stale (FOT-005)` : undefined}>
                      {fmt(c.close, 4)}
                    </td>
                    <td className="align-right"><Num n={c.unrealised} tone /></td>
                    <td className="align-right"><Num n={c.today} tone /></td>
                    <td className="align-right"><Num n={c.limit} /></td>
                    <td className="align-right"><Use use={c.use} book={ENTITY} keyName={c.ccy} /></td>
                  </tr>
                  {open.has(c.ccy) &&
                    c.desks.map((d) => {
                      const dId = `${c.ccy}:${d.id}`;
                      return (
                        <Fragment key={dId}>
                          <tr className="fo-row--desk">
                            <td>
                              <Label depth={1} open={open.has(dId)} onToggle={() => open.toggle(dId)} strong>
                                {d.id}
                              </Label>
                            </td>
                            <td>{c.ccy}</td>
                            <td className="align-right"><Num n={d.amount} /></td>
                            <td className="align-right num">{fmt(d.avg, 4)}</td>
                            <td className="align-right num">{fmt(c.close, 4)}</td>
                            <td className="align-right"><Num n={d.unrealised} tone /></td>
                            <td className="align-right"><Num n={d.today} tone /></td>
                            <td className="align-right"><Num n={d.limit} /></td>
                            <td className="align-right"><Use use={d.use} book={d.id} keyName={c.ccy} /></td>
                          </tr>
                          {open.has(dId) &&
                            d.books.map((b) => {
                              const bId = `${dId}:${b.book}`;
                              const shown = b.deals.slice(-MAX_IN_PLACE);
                              return (
                                <Fragment key={bId}>
                                  <tr className="fo-row--book">
                                    <td>
                                      <Label depth={2} open={open.has(bId)} onToggle={() => open.toggle(bId)} strong>
                                        {b.book}
                                      </Label>
                                    </td>
                                    <td>{c.ccy}</td>
                                    <td className="align-right"><Num n={b.amount} /></td>
                                    <td className="align-right num">{fmt(b.avg, 4)}</td>
                                    <td className="align-right num">{fmt(c.close, 4)}</td>
                                    <td className="align-right"><Num n={b.unrealised} tone /></td>
                                    <td className="align-right"><Num n={b.today} tone /></td>
                                    <td className="align-right"><Num n={b.limit} /></td>
                                    <td className="align-right"><Use use={b.use} book={b.book} keyName={c.ccy} /></td>
                                  </tr>
                                  {open.has(bId) && (
                                    <>
                                      <tr className="fo-row--line">
                                        <td>
                                          <Label depth={3}>Opening, {SNAPSHOT}</Label>
                                        </td>
                                        <td>{c.ccy}</td>
                                        <td className="align-right"><Num n={b.opening.amount} /></td>
                                        <td className="align-right num">{fmt(b.opening.avg, 4)}</td>
                                        <td />
                                        <td />
                                        <td className="align-right"><Num n={b.opening.pnl} tone /></td>
                                        <td />
                                        <td />
                                      </tr>
                                      {shown.map((l) => (
                                        <tr key={l.ref} className="fo-row--line">
                                          <td>
                                            <Label depth={3}>
                                              <DealRef refId={l.ref} /> {l.side}, {l.dealer}
                                            </Label>
                                          </td>
                                          <td>{c.ccy}</td>
                                          <td className="align-right"><Num n={l.signed} /></td>
                                          <td className="align-right num">{fmt(l.rate, 4)}</td>
                                          <td />
                                          <td />
                                          <td className="align-right"><Num n={l.pnl} tone /></td>
                                          <td />
                                          <td className="align-right">
                                            <StatusPill status={l.status} />
                                          </td>
                                        </tr>
                                      ))}
                                      {b.deals.length > MAX_IN_PLACE && (
                                        <tr className="fo-row--line">
                                          <td colSpan={9}>
                                            <Label depth={3}>
                                              <button type="button" className="fo-link" onClick={() => navigate(`${FO_PATHS.blotter}?book=${b.book}&type=FX`)}>
                                                View all {b.deals.length} deals in the blotter
                                              </button>
                                            </Label>
                                          </td>
                                        </tr>
                                      )}
                                    </>
                                  )}
                                </Fragment>
                              );
                            })}
                        </Fragment>
                      );
                    })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <StatusLine items={[...contextLine([provisional ? 'Includes Captured deals' : 'Verified deals only']), `Rates ${timeOf(BOARD[0].at)} (mid)`, `Last deal ${lastFxEvent(deals)}`, `Refreshed ${timeOf(stamp)}`]} />
    </div>
  );
}

/* =====================================================================================================
 * SCR-04 Securities Position: Desk ▸ Book ▸ Issue ▸ purchases and encumbrance
 * ===================================================================================================== */

export function SecuritiesPositionPage() {
  const toast = useToast();
  const [cls, setCls] = useState(ALL);
  const [q, setQ] = useState('');
  const tree = securitiesTree({ classes: cls === ALL ? null : [cls], isin: q });
  const ids = tree.flatMap((d) => [d.id, ...d.books.flatMap((b) => [b.id, ...b.issues.map((i) => i.isin)])]);
  const open = useOpen(['DESK_FI', 'DEBT_FVTPL_01', 'NGFGN2031031']);
  const exportCsv = () => {
    const flat = tree.flatMap((d) => d.books.flatMap((b) => b.issues.map((i) => ({ desk: d.id, book: b.id, ...i }))));
    downloadCsv('securities-position.csv', [{ header: 'Desk', value: (r) => r.desk }, { header: 'Book', value: (r) => r.book }, { header: 'ISIN', value: (r) => r.isin }, { header: 'Issue', value: (r) => r.name }, { header: 'Class', value: (r) => r.cls }, { header: 'Nominal', value: (r) => r.nominal }, { header: 'Avg cost price', value: (r) => fmt(r.avgPrice, 4) }, { header: 'Holding cost', value: (r) => r.cost }, { header: 'Market price', value: (r) => r.market }, { header: 'Market value', value: (r) => r.mv }, { header: 'Unrealised', value: (r) => r.unrealised }, { header: 'Encumbered', value: (r) => r.encumbered }, { header: 'Available', value: (r) => r.available }], flat);
    toast('Exported the securities position');
  };
  return (
    <div className="fo-page">
      <PageHeader
        title="Securities Position"
      />
      <FactCards
        facts={[
          { label: 'Holding cost', value: money(tree[0]?.cost ?? 0), icon: Wallet, tone: 'purple' },
          { label: 'Market value', value: money(tree[0]?.mv ?? 0), icon: Landmark, tone: 'blue' },
          { label: 'Unrealised', value: money(tree[0]?.unrealised ?? 0), icon: TrendingUp, tone: (tree[0]?.unrealised ?? 0) < 0 ? 'red' : 'green' },
          { label: 'Encumbered nominal', value: money(issuesOf(tree).reduce((n, i) => n + i.encumbered, 0)), icon: Scale, tone: 'amber' },
          { label: 'Available nominal', value: money(issuesOf(tree).reduce((n, i) => n + i.available, 0)), icon: Coins, tone: 'green' },
        ]}
      />
      <Panel
        title="Holdings by desk, book and issue"
        actions={
          <TreeTools
            filters={
              <>
                <SearchField className="fo-idsearch" value={q} onChange={setQ} placeholder="Search ISIN or issue" />
                <FiltersPopover count={cls !== ALL ? 1 : 0} onReset={() => setCls(ALL)}>
                  <SelectField label="Classification" options={[ALL_OPTION('AC, FVOCI and FVTPL'), { value: 'AC', label: 'AC (amortised cost)' }, { value: 'FVOCI', label: 'FVOCI (fair value through OCI)' }, { value: 'FVTPL', label: 'FVTPL (trading)' }]} value={cls} onChange={(e) => setCls(e.target.value)} />
                </FiltersPopover>
              </>
            }
            onExpand={() => open.all(ids)}
            onCollapse={open.none}
            onExport={exportCsv}
          />
        }
      >
        {tree.length && tree[0].books.length ? (
          <div className="table-wrap">
            <table className="table table--compact fo-tree">
              <thead>
                <tr>
                  <th>Desk / Book / Issue</th>
                  <th>Class</th>
                  <th className="align-right">Nominal</th>
                  <th className="align-right">Avg cost price</th>
                  <th className="align-right">Holding cost</th>
                  <th className="align-right">Market price</th>
                  <th className="align-right">Market value</th>
                  <th className="align-right">Unrealised</th>
                  <th className="align-right" title="Sold under repo or pledged as collateral: held but cannot be sold">Encumbered</th>
                  <th className="align-right" title="Nominal − encumbered: what can still be sold">Available</th>
                </tr>
              </thead>
              <tbody>
                {tree.map((d) => (
                  <Fragment key={d.id}>
                    <tr className="fo-row--bank">
                      <td>
                        <Label depth={0} open={open.has(d.id)} onToggle={() => open.toggle(d.id)} strong>
                          {d.id}
                        </Label>
                      </td>
                      <td />
                      <td />
                      <td />
                      <td className="align-right"><Num n={d.cost} /></td>
                      <td />
                      <td className="align-right"><Num n={d.mv} /></td>
                      <td className="align-right"><Num n={d.unrealised} tone /></td>
                      <td />
                      <td />
                    </tr>
                    {open.has(d.id) &&
                      d.books.map((b) => (
                        <Fragment key={b.id}>
                          <tr className="fo-row--desk">
                            <td>
                              <Label depth={1} open={open.has(b.id)} onToggle={() => open.toggle(b.id)} strong>
                                {b.id}
                              </Label>
                            </td>
                            <td>{b.cls}</td>
                            <td />
                            <td />
                            <td className="align-right"><Num n={b.cost} /></td>
                            <td />
                            <td className="align-right"><Num n={b.mv} /></td>
                            <td className="align-right" title={b.cls === 'AC' ? 'Not recognised: IFRS does not book price moves on AC holdings.' : undefined}>
                              <Num n={b.unrealised} tone />
                            </td>
                            <td />
                            <td />
                          </tr>
                          {open.has(b.id) &&
                            b.issues.map((i) => (
                              <Fragment key={i.isin}>
                                <tr className="fo-row--book">
                                  <td>
                                    <Label depth={2} open={open.has(i.isin)} onToggle={() => open.toggle(i.isin)}>
                                      {i.name} ({i.isin})
                                    </Label>
                                  </td>
                                  <td>{i.cls}</td>
                                  <td className="align-right"><Num n={i.nominal} /></td>
                                  <td className="align-right num">{fmt(i.avgPrice, 4)}</td>
                                  <td className="align-right"><Num n={i.cost} /></td>
                                  <td className="align-right num">{fmt(i.market, 4)}</td>
                                  <td className="align-right"><Num n={i.mv} /></td>
                                  <td className="align-right" title={i.cls === 'AC' ? 'Not recognised: IFRS does not book price moves on AC holdings.' : undefined}>
                                    <Num n={i.unrealised} tone />
                                  </td>
                                  <td className="align-right"><Num n={i.encumbered} /></td>
                                  <td className="align-right">
                                    <span className={`fo-use is-${i.available < 0 ? 'over' : i.available === 0 ? 'warn' : 'ok'}`} title={i.available < 0 ? `Available nominal for ${i.isin} in ${b.id} is below zero. (FOT-015)` : undefined}>
                                      {money(i.available)}
                                    </span>
                                  </td>
                                </tr>
                                {open.has(i.isin) && (
                                  <>
                                    {i.purchases.map((p) => (
                                      <tr key={p.ref} className="fo-row--line">
                                        <td>
                                          <Label depth={3}>
                                            {p.ref} Buy {formatDay(p.date)}
                                          </Label>
                                        </td>
                                        <td />
                                        <td className="align-right"><Num n={p.nominal} /></td>
                                        <td className="align-right num">{fmt(p.price, 4)}</td>
                                        <td className="align-right"><Num n={(p.nominal * p.price) / 100} /></td>
                                        <td colSpan={5} />
                                      </tr>
                                    ))}
                                    {i.encumbrances.map((e) => (
                                      <tr key={e.ref} className="fo-row--line fo-row--enc">
                                        <td>
                                          <Label depth={3}>
                                            {e.ref} {e.type}, {e.cpty}, to {formatDay(e.end)}
                                          </Label>
                                        </td>
                                        <td colSpan={7} />
                                        <td className="align-right"><Num n={e.nominal} /></td>
                                        <td />
                                      </tr>
                                    ))}
                                  </>
                                )}
                              </Fragment>
                            ))}
                        </Fragment>
                      ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={SearchX} title="No holdings match these filters." />
        )}
      </Panel>
      <StatusLine items={[...contextLine(), 'Holding cost: weighted average cost of the book', `Prices ${timeOf(BOARD.at(-1).at)} (mid)`]} />
    </div>
  );
}

/* =====================================================================================================
 * SCR-05 Money Market Position: placements against takings by remaining tenor
 * ===================================================================================================== */

export function MoneyMarketPositionPage() {
  const toast = useToast();
  const settings = useFoSettings();
  const [level, setLevel] = useState('Bank');
  const [ccy, setCcy] = useState('NGN');
  const ladder = mmLadder(ccy, settings.buckets);
  const open = useOpen(['1M']);
  const exportCsv = () => {
    downloadCsv(`money-market-position-${ccy}.csv`, [{ header: 'Bucket', value: (r) => r.id }, { header: 'Placements', value: (r) => r.placements }, { header: 'Takings', value: (r) => r.takings }, { header: 'Gap', value: (r) => r.gap }, { header: 'Cumulative gap', value: (r) => r.cumulative }, { header: 'Avg rate placed', value: (r) => (r.avgPlaced == null ? '' : fmt(r.avgPlaced, 2)) }, { header: 'Avg rate taken', value: (r) => (r.avgTaken == null ? '' : fmt(r.avgTaken, 2)) }], ladder.rows);
    toast('Exported the ladder');
  };
  const rate = (n) => (n == null ? '—' : `${fmt(n, 2)}%`);
  return (
    <div className="fo-page">
      <PageHeader
        title="Money Market Position"
      />
      <FactCards
        facts={[
          { label: `Placed (${ccy})`, value: money(ladder.placements), icon: ArrowDownUp, tone: 'blue' },
          { label: `Taken (${ccy})`, value: money(ladder.takings), icon: Banknote, tone: 'purple' },
          { label: 'Net lent', value: money(ladder.net), icon: Scale, tone: ladder.net < 0 ? 'red' : 'green' },
          { label: 'Overnight gap', value: money(ladder.rows[0]?.gap ?? 0), icon: Clock, tone: (ladder.rows[0]?.gap ?? 0) < 0 ? 'amber' : 'green' },
          { label: 'Live deals', value: ladder.count, icon: Briefcase, tone: 'purple' },
        ]}
      />
      <Panel
        title="Placements and takings by time left to maturity"
        actions={
          <TreeTools
            filters={
              <FiltersPopover count={(level !== 'Bank' ? 1 : 0) + (ccy !== 'NGN' ? 1 : 0)} onReset={() => (setLevel('Bank'), setCcy('NGN'))}>
                <SelectField label="Level" options={[{ value: 'Bank', label: `Bank: ${ENTITY}` }, { value: 'DESK_MM', label: 'Desk: DESK_MM' }, { value: 'MM_DESK_01', label: 'Book: MM_DESK_01' }]} value={level} onChange={(e) => setLevel(e.target.value)} />
                <SelectField label="Currency" options={['NGN', 'USD']} value={ccy} onChange={(e) => setCcy(e.target.value)} />
              </FiltersPopover>
            }
            onExport={exportCsv}
          />
        }
      >
        <div className="table-wrap">
          <table className="table table--compact fo-tree">
            <thead>
              <tr>
                <th>Bucket / Deal</th>
                <th className="align-right">Placements</th>
                <th className="align-right">Takings</th>
                <th className="align-right" title="Placements − takings: negative means the desk must fund it">Gap</th>
                <th className="align-right" title="Running total of the gap from overnight onwards">Cumulative gap</th>
                <th className="align-right">Avg rate placed</th>
                <th className="align-right">Avg rate taken</th>
              </tr>
            </thead>
            <tbody>
              {ladder.rows.map((r) => (
                <Fragment key={r.id}>
                  <tr className="fo-row--book">
                    <td>
                      <Label depth={0} open={open.has(r.id)} onToggle={r.deals.length ? () => open.toggle(r.id) : null} strong>
                        {r.id}
                      </Label>
                    </td>
                    <td className="align-right"><Num n={r.placements} /></td>
                    <td className="align-right"><Num n={r.takings} /></td>
                    <td className="align-right"><Num n={r.gap} tone /></td>
                    <td className="align-right"><Num n={r.cumulative} tone /></td>
                    <td className="align-right num">{rate(r.avgPlaced)}</td>
                    <td className="align-right num">{rate(r.avgTaken)}</td>
                  </tr>
                  {open.has(r.id) &&
                    r.deals.slice(0, MAX_IN_PLACE).map((d) => {
                      const lend = d.type === 'Placement' || d.type === 'Reverse repo';
                      return (
                        <tr key={d.ref} className="fo-row--line">
                          <td>
                            <Label depth={1}>
                              {d.ref} {d.type}, {d.cpty}, to {d.call ? 'call' : formatDay(d.maturity)} <span className="muted">· {d.call ? 'on call' : `${remainingDays(d)} days left`}</span>
                            </Label>
                          </td>
                          <td className="align-right">{lend ? <Num n={d.principal} /> : null}</td>
                          <td className="align-right">{lend ? null : <Num n={d.principal} />}</td>
                          <td />
                          <td />
                          <td className="align-right num">{lend ? rate(d.rate) : ''}</td>
                          <td className="align-right num">{lend ? '' : rate(d.rate)}</td>
                        </tr>
                      );
                    })}
                </Fragment>
              ))}
              <tr className="fo-row--total">
                <td>
                  <Label depth={0} strong>
                    Total
                  </Label>
                </td>
                <td className="align-right"><b className="num">{money(ladder.placements)}</b></td>
                <td className="align-right"><b className="num">{money(ladder.takings)}</b></td>
                <td className="align-right"><b className="num">{money(ladder.net)}</b></td>
                <td colSpan={3} />
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>
      <StatusLine items={[...contextLine([`Buckets: ${settings.buckets.join(', ')}`]), 'Repo counts as taking, reverse repo as placement; call deals sit in O/N']} />
    </div>
  );
}

/* =====================================================================================================
 * SCR-06 Dealer P&L: Bank ▸ Desk ▸ Book ▸ Dealer ▸ Deal, with the reconciliation to accounting
 * ===================================================================================================== */

export function DealerPnlPage() {
  const deals = useDeals();
  const toast = useToast();
  const settings = useFoSettings();
  const [asset, setAsset] = useState('FX');
  const [period, setPeriod] = useState('today');
  const { bank, desks } = pnlTree(deals, { asset, period, provisional: settings.showProvisional });
  const [sel, setSel] = useState(ENTITY);
  const open = useOpen([ENTITY, 'DESK_FX', 'FX_DESK_01', 'FX_DESK_01-Sarah Ojomo']);
  const debt = asset === 'Debt' || asset === 'All';
  const rowsById = { [bank.id]: bank, ...Object.fromEntries(desks.flatMap((d) => [[d.id, d], ...d.books.map((b) => [b.id, b])])) };
  const selected = rowsById[sel] ?? bank;
  const rec = reconcile(selected);
  const ids = [bank.id, ...desks.flatMap((d) => [d.id, ...d.books.flatMap((b) => [b.id, ...b.lines.map((l) => l.id)])])];
  const comps = (r, full = true) => (
    <>
      <td className="align-right">{full ? <Num n={r.realised} tone /> : '—'}</td>
      <td className="align-right">{full ? <Num n={r.unrealised} tone /> : '—'}</td>
      <td className="align-right">{full ? <Num n={r.carry} tone /> : '—'}</td>
      {debt && <td className="align-right">{full ? <Num n={r.dayOne} tone /> : '—'}</td>}
      {debt && <td className="align-right">{full ? <Num n={r.price} tone /> : '—'}</td>}
      <td className="align-right">{full ? <Num n={r.fees} tone /> : '—'}</td>
      <td className="align-right">
        <b>
          <Num n={r.total} tone />
        </b>
      </td>
    </>
  );
  const pickRow = (id) => setSel(id);
  const exportCsv = () => {
    const flat = [bank, ...desks.flatMap((d) => [d, ...d.books])];
    downloadCsv(`dealer-pnl-${period}.csv`, [{ header: 'Level', value: (r) => r.kind }, { header: 'Name', value: (r) => r.label }, { header: 'Realised', value: (r) => r.realised }, { header: 'Change in unrealised', value: (r) => r.unrealised }, { header: 'Carry', value: (r) => r.carry }, { header: 'Day-one', value: (r) => r.dayOne }, { header: 'Price movement', value: (r) => r.price }, { header: 'Fees', value: (r) => r.fees }, { header: 'Dealer P&L', value: (r) => r.total }], flat);
    toast('Exported dealer P&L');
  };
  const width = debt ? 9 : 7;
  return (
    <div className="fo-page">
      <PageHeader
        title="Dealer P&L"
      />
      <FactCards
        facts={[
          { label: `Dealer P&L · ${selected.label}`, value: money(selected.total), icon: TrendingUp, tone: selected.total < 0 ? 'red' : 'green' },
          { label: 'Realised', value: money(selected.realised), icon: Coins, tone: 'blue' },
          { label: 'Change in unrealised', value: money(selected.unrealised), icon: Scale, tone: 'purple' },
          { label: 'Fees and charges', value: money(selected.fees), icon: Wallet, tone: 'amber' },
          { label: 'Accounting P&L (IFRS)', value: money(rec.accounting), icon: Landmark, tone: 'green' },
        ]}
      />
      <div className="fo-pnl">
        <Panel
          title="P&L by bank, desk, book, dealer and deal"
          actions={
            <TreeTools
              filters={
                <FiltersPopover count={(asset !== 'FX' ? 1 : 0) + (period !== 'today' ? 1 : 0)} onReset={() => (setAsset('FX'), setPeriod('today'), setSel(ENTITY))}>
                  <SelectField label="Asset class" options={ASSET_CLASSES} value={asset} onChange={(e) => (setAsset(e.target.value), setSel(ENTITY))} />
                  <SelectField label="Period" options={PERIODS} value={period} onChange={(e) => setPeriod(e.target.value)} />
                </FiltersPopover>
              }
              onExpand={() => open.all(ids)}
              onCollapse={open.none}
              onExport={exportCsv}
            />
          }
        >
          <div className="table-wrap">
            <table className="table table--compact fo-tree">
              <thead>
                <tr>
                  <th>Bank / Desk / Book / Dealer / Deal</th>
                  <th className="align-right">Realised</th>
                  <th className="align-right">Change in unrealised</th>
                  <th className="align-right">Carry</th>
                  {debt && <th className="align-right">Day-one</th>}
                  {debt && <th className="align-right">Price movement</th>}
                  <th className="align-right">Fees</th>
                  <th className="align-right">Dealer P&amp;L</th>
                </tr>
              </thead>
              <tbody>
                <tr className={`fo-row--bank is-pickable${sel === bank.id ? ' is-picked' : ''}`} onClick={() => pickRow(bank.id)}>
                  <td>
                    <Label depth={0} open={open.has(bank.id)} onToggle={() => open.toggle(bank.id)} strong>
                      {bank.label}
                    </Label>
                  </td>
                  {comps(bank)}
                </tr>
                {open.has(bank.id) &&
                  desks.map((d) => (
                    <Fragment key={d.id}>
                      <tr className={`fo-row--desk is-pickable${sel === d.id ? ' is-picked' : ''}`} onClick={() => pickRow(d.id)}>
                        <td>
                          <Label depth={1} open={open.has(d.id)} onToggle={() => open.toggle(d.id)} strong>
                            {d.label}
                          </Label>
                        </td>
                        {comps(d)}
                      </tr>
                      {open.has(d.id) &&
                        d.books.map((b) => (
                          <Fragment key={b.id}>
                            <tr className={`fo-row--book is-pickable${sel === b.id ? ' is-picked' : ''}`} onClick={() => pickRow(b.id)}>
                              <td>
                                <Label depth={2} open={open.has(b.id)} onToggle={() => open.toggle(b.id)} strong>
                                  {b.label}
                                </Label>
                              </td>
                              {comps(b)}
                            </tr>
                            {open.has(b.id) &&
                              b.lines.map((l) => (
                                <Fragment key={l.id}>
                                  <tr className="fo-row--line">
                                    <td>
                                      <Label depth={3} open={open.has(l.id)} onToggle={l.deals?.length ? () => open.toggle(l.id) : null}>
                                        {l.label}
                                      </Label>
                                    </td>
                                    {comps({ total: l.total }, false)}
                                  </tr>
                                  {open.has(l.id) &&
                                    (l.deals ?? []).slice(0, MAX_IN_PLACE).map((x) => (
                                      <tr key={x.id} className="fo-row--line fo-row--deal">
                                        <td>
                                          <Label depth={4}>{x.label}</Label>
                                        </td>
                                        {comps({ total: x.total }, false)}
                                      </tr>
                                    ))}
                                </Fragment>
                              ))}
                          </Fragment>
                        ))}
                    </Fragment>
                  ))}
                {!desks.length && (
                  <tr>
                    <td colSpan={width} className="deal-table-empty">
                      No P&amp;L for this asset class.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Reconciliation" className="fo-rec">
          <dl className="fo-rec__list">
            <div>
              <dt>Dealer P&amp;L</dt>
              <dd className="num">{money(rec.dealer)}</dd>
            </div>
            <div>
              <dt>Accounting P&amp;L</dt>
              <dd className="num">{money(rec.accounting)}</dd>
            </div>
            {selected.explained !== 0 && (
              <div>
                <dt>Explained (OCI, AC not recognised)</dt>
                <dd className="num">{money(selected.explained)}</dd>
              </div>
            )}
            <div className={rec.unexplained ? 'is-break' : 'is-zero'}>
              <dt>Unexplained</dt>
              <dd className="num" title={rec.unexplained ? `Unexplained P&L difference of ${money(rec.unexplained)} on ${selected.label}; Finance alerted. (FOT-012)` : undefined}>
                {money(rec.unexplained)}
              </dd>
            </div>
          </dl>
        </Panel>
      </div>
      <StatusLine items={[...contextLine([`${asset} · ${PERIODS.find((p) => p.value === period)?.label}`, settings.showProvisional ? 'Includes Captured deals' : 'Verified deals only']), `Prior close USD/NGN ${fmt(1449.5, 4)} (${SNAPSHOT})`]} />
    </div>
  );
}

/* =====================================================================================================
 * SCR-08 Rate Board and SCR-08A Customer Rate Sheet
 * ===================================================================================================== */

function RateBoardTab() {
  const settings = useFoSettings();
  const [group, setGroup] = useState(ALL);
  const rows = BOARD.filter((r) => group === ALL || r.group === group);
  return (
    <>
      <Panel
        title="Market rates"
        actions={
          <FiltersPopover count={group !== ALL ? 1 : 0} onReset={() => setGroup(ALL)}>
            <SelectField label="Group" options={[ALL_OPTION('FX, money market and securities'), ...RATE_GROUPS]} value={group} onChange={(e) => setGroup(e.target.value)} />
          </FiltersPopover>
        }
      >
        <table className="table table--compact fo-table">
          <thead>
            <tr>
              <th>Instrument</th>
              <th className="align-right">Bid</th>
              <th className="align-right">Ask</th>
              <th className="align-right">Mid</th>
              <th className="align-right">Change</th>
              <th className="align-right">Time</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const stale = isStale(r, settings.staleMinutes);
              return (
                <tr key={r.id}>
                  <td>{r.instrument}</td>
                  <td className="align-right num">{rateText(r.bid, r)}</td>
                  <td className="align-right num">{rateText(r.ask, r)}</td>
                  <td className="align-right num">{rateText(r.mid, r)}</td>
                  <td className={`align-right num${r.change > 0 ? ' fo-pos' : r.change < 0 ? ' fo-neg' : ''}`}>
                    {r.change > 0 ? '+' : ''}
                    {fmt(r.change, r.pct ? 2 : 4)}
                  </td>
                  <td className="align-right muted">{timeOf(r.at)}</td>
                  <td title={stale ? `Rate for ${r.instrument} is stale (last update ${timeOf(r.at)}). (FOT-005)` : undefined}>
                    <StatusPill status={stale ? 'Stale' : 'Live'} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>
      <StatusLine items={['Source: market data, latest approved quotes', `Stale after ${settings.staleMinutes} minutes`]} />
    </>
  );
}

const localDt = (s) => (s ? s.replace('T', ' ').slice(0, 16) : '');

function SheetEditor({ sheet, onSelect }) {
  const toast = useToast();
  const settings = useFoSettings();
  const status = sheetStatus(sheet);
  const editable = status === 'Draft' || status === 'Approved' || status === 'Pending Approval' ? status === 'Draft' : false;
  const [draft, setDraft] = useState({ group: sheet.group, validFrom: sheet.validFrom, validTo: sheet.validTo, channels: sheet.channels, rates: sheet.rates, reason: sheet.reason ?? '' });
  const [tried, setTried] = useState(false);
  const own = sheet.maker === ME;
  const issues = spreadIssues({ ...sheet, ...draft });
  const hours = (new Date(draft.validTo) - new Date(draft.validFrom)) / 36e5;
  const errs = {
    validTo: !draft.validTo || hours <= 0 ? 'Valid To must be after Valid From.' : hours > settings.maxValidity ? `Validity is longer than the maximum of ${settings.maxValidity} hours. (FOT-010)` : null,
    channels: draft.channels.length ? null : 'Choose at least one channel.',
    spread: issues.length && settings.spreadOutside === 'Block' ? issues.join(' ') : null,
    reason: issues.length && settings.spreadOutside === 'Warn and require reason' && !draft.reason.trim() ? 'Give a reason for the spreads outside the range.' : null,
  };
  const bad = Object.values(errs).some(Boolean);
  const setRate = (i, k, v) => setDraft((d) => ({ ...d, rates: d.rates.map((r, j) => (j === i ? { ...r, [k]: v } : r)) }));
  const act = (fn, ok) => {
    const res = fn();
    if (res && res.ok === false) return toast(res.error, { tone: 'warning' });
    return toast(ok);
  };
  const exportCsv = () => {
    downloadCsv(`${sheet.id}-v${sheet.version}.csv`, [{ header: 'Pair', value: (r) => r.pair }, { header: 'Board bid', value: (r) => r.bid }, { header: 'Board ask', value: (r) => r.ask }, { header: 'Spread: we buy', value: (r) => r.buy }, { header: 'Spread: we sell', value: (r) => r.sell }, { header: 'Customer sells to us', value: (r) => customerRates(r).sells }, { header: 'Customer buys from us', value: (r) => customerRates(r).buys }], draft.rates);
    toast(`Exported ${sheet.id}`);
  };
  return (
    <div className="fo-sheet">
      <div className="fo-sheet__actions">
        {editable && (
          <>
            <SmallBtn icon={Save} onClick={() => (rateSheetsStore.save(sheet.id, draft), toast(`${sheet.id} saved as version ${sheet.version + 1}`))}>
              Save
            </SmallBtn>
            <Button block={false} className="btn--sm" disabled={bad} title={bad ? 'Fix the problems first' : undefined} onClick={() => (setTried(true), !bad && (rateSheetsStore.submit(sheet.id, draft), toast(settings.approvalBeforePublish ? `${sheet.id} submitted for approval` : `${sheet.id} approved`)))}>
              <Send size={14} />
              Submit
            </Button>
          </>
        )}
        {status === 'Pending Approval' && (
          <>
            <SmallBtn icon={Undo2} disabled={own} title={own ? 'The approver cannot be the person who made the change. (FOT-014)' : undefined} onClick={() => act(() => rateSheetsStore.reject(sheet.id, 'Spreads to review'), `${sheet.id} returned to the maker`)}>
              Return
            </SmallBtn>
            <Button block={false} className="btn--sm" disabled={own} title={own ? 'The approver cannot be the person who made the change. (FOT-014)' : undefined} onClick={() => act(() => rateSheetsStore.approve(sheet.id), `${sheet.id} approved`)}>
              <CheckCircle2 size={14} />
              Approve
            </Button>
          </>
        )}
        {(status === 'Approved' || (status === 'Draft' && !settings.approvalBeforePublish)) && (
          <Button block={false} className="btn--sm" onClick={() => act(() => rateSheetsStore.publish(sheet.id), `${sheet.id} published to ${sheet.channels.join(', ')}`)}>
            <Upload size={14} />
            Publish
          </Button>
        )}
        {status === 'Published' && (
          <SmallBtn icon={XCircle} onClick={() => (rateSheetsStore.withdraw(sheet.id), toast(`${sheet.id} withdrawn from every channel`))}>
            Withdraw
          </SmallBtn>
        )}
        {status !== 'Draft' && status !== 'Pending Approval' && (
          <SmallBtn
            icon={Pencil}
            onClick={() => {
              const n = rateSheetsStore.create();
              rateSheetsStore.save(n.id, { group: sheet.group, channels: sheet.channels, rates: sheet.rates });
              onSelect(n.id);
              toast(`${n.id} started from ${sheet.id}`);
            }}
          >
            Copy to New
          </SmallBtn>
        )}
        <SmallBtn icon={Download} onClick={exportCsv}>
          Export
        </SmallBtn>
      </div>
      {status === 'Expired' && (
        <Callout tone="info" title={`Rate sheet ${sheet.id} expired and was withdrawn from all channels. (FOT-011)`}>
          Valid To was {localDt(sheet.validTo)}.
        </Callout>
      )}
      <div className="fo-sheet__grid">
        <TextField label="Sheet ID" readOnly value={`${sheet.id} (version ${sheet.version})`} />
        <SelectField label="Customer Group" required disabled={!editable} options={CUSTOMER_GROUPS.map((g) => ({ value: g.id, label: `${g.id} (spread ${fmt(g.range[0], 2)} to ${fmt(g.range[1], 2)})` }))} value={draft.group} onChange={(e) => setDraft((d) => ({ ...d, group: e.target.value }))} />
        <TextField label="Board Rates At" readOnly value={formatDateTime(sheet.boardAt)} />
        <div className="field">
          <span className="field__label">Status</span>
          <span className="fo-ro">
            <StatusPill status={status} />
          </span>
        </div>
        <TextField label="Valid From" required type="datetime-local" readOnly={!editable} value={draft.validFrom} onChange={(e) => setDraft((d) => ({ ...d, validFrom: e.target.value }))} />
        <TextField label="Valid To" required type="datetime-local" readOnly={!editable} value={draft.validTo} error={(tried || editable) && errs.validTo ? errs.validTo : undefined} onChange={(e) => setDraft((d) => ({ ...d, validTo: e.target.value }))} />
        <div className="form-section__full">
          <MultiSelectField label="Channels" required disabled={!editable} options={CHANNELS} value={draft.channels} error={tried ? errs.channels ?? undefined : undefined} onChange={(v) => setDraft((d) => ({ ...d, channels: v }))} />
        </div>
      </div>
      <h4 className="fo-subtitle">Customer Rates</h4>
      <table className="table table--compact fo-table">
        <thead>
          <tr>
            <th>Pair</th>
            <th className="align-right">Board bid</th>
            <th className="align-right">Board ask</th>
            <th className="align-right">Spread: we buy</th>
            <th className="align-right">Spread: we sell</th>
            <th className="align-right">Customer sells to us</th>
            <th className="align-right">Customer buys from us</th>
          </tr>
        </thead>
        <tbody>
          {draft.rates.map((r, i) => {
            const c = customerRates(r);
            return (
              <tr key={r.pair}>
                <td>{r.pair}</td>
                <td className="align-right num">{fmt(r.bid, 4)}</td>
                <td className="align-right num">{fmt(r.ask, 4)}</td>
                {['buy', 'sell'].map((k) => (
                  <td key={k} className="align-right">
                    {editable ? <input className="field__input num fo-cell" inputMode="decimal" aria-label={`${r.pair} spread ${k}`} value={r[k]} onChange={(e) => setRate(i, k, e.target.value)} onBlur={() => num(r[k]) != null && setRate(i, k, fmt(num(r[k]), 4))} /> : <span className="num">{fmt(num(r[k]), 4)}</span>}
                  </td>
                ))}
                <td className="align-right num">{fmt(c.sells, 4)}</td>
                <td className="align-right num">{fmt(c.buys, 4)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {issues.length > 0 && (
        <Callout tone={settings.spreadOutside === 'Block' ? 'danger' : 'warning'} title={issues[0]}>
          {settings.spreadOutside === 'Block' ? 'Bring the spread inside the range to submit.' : settings.spreadOutside === 'Warn' ? 'The approver will see it.' : 'Give a reason; the approver will see it.'}
        </Callout>
      )}
      {issues.length > 0 && settings.spreadOutside === 'Warn and require reason' && <TextField label="Reason for the spread" required readOnly={!editable} value={draft.reason} error={tried && errs.reason ? errs.reason : undefined} onChange={(e) => setDraft((d) => ({ ...d, reason: e.target.value }))} />}
      <p className="fo-note">
        Prepared by {sheet.maker}
        {sheet.approver ? `, approved by ${sheet.approver}` : settings.approvalBeforePublish ? '. A second person approves it before Publish.' : '.'}
      </p>
      <h4 className="fo-subtitle">Versions</h4>
      <table className="table table--compact fo-table">
        <thead>
          <tr>
            <th>Version</th>
            <th>What</th>
            <th>By</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {[...sheet.versions].reverse().map((v, i) => (
            <tr key={i}>
              <td>{v.version}</td>
              <td>{v.action}</td>
              <td>{v.by}</td>
              <td className="muted">{formatDateTime(v.at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CustomerRateSheetTab() {
  const sheets = useRateSheets();
  const [params, setParams] = useSearchParams();
  const selected = sheets.find((s) => s.id === params.get('sheet')) ?? sheets[0];
  const select = (id) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.set('tab', 'sheet');
        n.set('sheet', id);
        return n;
      },
      { replace: true }
    );
  return (
    <div className="country-split fo-split">
      <aside className="country-mini" aria-label="Customer rate sheets">
        <div className="country-mini__search fo-split__top">
          <Button block={false} className="btn--sm" onClick={() => select(rateSheetsStore.create().id)}>
            <Plus size={14} />
            New
          </Button>
        </div>
        <ul className="country-mini__list">
          {sheets.map((s) => (
            <li key={s.id}>
              <button type="button" className={`picker__item${s.id === selected?.id ? ' is-current' : ''}`} aria-current={s.id === selected?.id ? 'true' : undefined} onClick={() => select(s.id)}>
                <span className="picker__title">
                  {s.id} <span className="muted">v{s.version}</span>
                </span>
                <span className="picker__subtitle">
                  {s.group} · {sheetStatus(s)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <div className="country-main">
        <Panel>{selected ? <SheetEditor key={`${selected.id}-${selected.version}-${selected.status}`} sheet={selected} onSelect={select} /> : <EmptyState icon={SearchX} title="No rate sheets yet." />}</Panel>
      </div>
    </div>
  );
}

export function RateBoardPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'sheet' ? 'sheet' : 'board';
  const sheets = useRateSheets();
  const waiting = sheets.filter((s) => s.status === 'Pending Approval').length;
  return (
    <div className="fo-page">
      <PageHeader title="Rate Board" />
      <Tabs
        label="Rate board"
        value={tab}
        onChange={(v) => setParams(v === 'sheet' ? { tab: 'sheet' } : {}, { replace: true })}
        tabs={[
          { value: 'board', label: 'Rate Board' },
          { value: 'sheet', label: 'Customer Rate Sheet', count: waiting || undefined },
        ]}
      />
      {tab === 'board' ? <RateBoardTab /> : <CustomerRateSheetTab />}
    </div>
  );
}

/* =====================================================================================================
 * SCR-09 Configuration › Front Office Tools: settings per legal entity, maker-checker, from the next business date
 * ===================================================================================================== */

const SETTING_GROUPS = [
  { title: 'Blotters', keys: ['defaultDate', 'dateTypeByRole', 'defaultBooks', 'maxRange', 'idSearchIgnoresDates', 'showProvisional'] },
  { title: 'Rates', keys: ['staleMinutes', 'approvalBeforePublish', 'maxValidity', 'spreadOutside'] },
  { title: 'Liquidity Office', keys: ['unplannedApproval', 'approvalThreshold', 'cashRange'] },
  { title: 'Saved Blotters and Money Market', keys: ['retention', 'buckets'] },
];
const REQUIRED_SETTINGS = ['defaultDate', 'dateTypeByRole', 'defaultBooks', 'maxRange', 'staleMinutes', 'maxValidity', 'spreadOutside', 'unplannedApproval', 'cashRange', 'retention', 'buckets'];
const DATE_TYPES = ['Trade date', 'Value date', 'Maturity date'];

function SettingField({ k, value, set, error }) {
  const label = SETTING_LABELS[k];
  const req = REQUIRED_SETTINGS.includes(k);
  switch (k) {
    case 'defaultDate':
      return <SelectField label={label} required options={['Business date of the entity', 'Calendar date']} value={value} onChange={(e) => set(e.target.value)} />;
    case 'defaultBooks':
      return <SelectField label={label} required options={['My entitled books', 'All books of my desk']} value={value} onChange={(e) => set(e.target.value)} />;
    case 'spreadOutside':
      return <SelectField label={label} required options={['Warn', 'Warn and require reason', 'Block']} value={value} onChange={(e) => set(e.target.value)} />;
    case 'unplannedApproval':
      return <SelectField label={label} required options={['None', 'Always', 'Above threshold']} value={value} onChange={(e) => set(e.target.value)} />;
    case 'idSearchIgnoresDates':
    case 'showProvisional':
    case 'approvalBeforePublish':
      return (
        <div className="field">
          <span className="field__label">{label}</span>
          <span className="fo-ro">
            <Checkbox label={k === 'approvalBeforePublish' ? 'Required' : k === 'showProvisional' ? 'On by default' : 'Yes'} checked={value} onChange={(e) => set(e.target.checked)} />
          </span>
        </div>
      );
    case 'buckets':
      return (
        <div className="form-section__full">
          <MultiSelectField label={label} required options={ALL_BUCKETS.map((b) => b.id)} value={value} error={error} onChange={(v) => set(ALL_BUCKETS.map((b) => b.id).filter((id) => v.includes(id)))} />
        </div>
      );
    case 'dateTypeByRole':
      return (
        <div className="form-section__full fo-roles">
          <span className="field__label">
            {label}
            <span className="field__req">*</span>
          </span>
          <div className="fo-roles__grid">
            {Object.keys(SETTING_DEFAULTS.dateTypeByRole).map((role) => (
              <SelectField key={role} label={role} options={DATE_TYPES} value={value[role]} onChange={(e) => set({ ...value, [role]: e.target.value })} />
            ))}
          </div>
        </div>
      );
    default:
      return <TextField label={label} required={req} inputMode="decimal" className="field__input num" value={value} error={error} onChange={(e) => set(k === 'approvalThreshold' ? e.target.value : e.target.value === '' ? '' : Number(e.target.value))} onBlur={() => k === 'approvalThreshold' && num(value) != null && set(fmt(num(value)))} />;
  }
}

export function FrontOfficeSettingsPage() {
  const toast = useToast();
  const state = useFoSettingsState();
  const [editing, setEditing] = useState(null); // the values being edited
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const pending = state.pending;
  const own = pending?.by === ME;
  const v = editing ?? state.values;
  const errs = editing
    ? {
        maxRange: v.maxRange >= 1 && v.maxRange <= 3660 ? null : 'Enter 1 to 3,660 days.',
        retention: v.retention >= 1 && v.retention <= 20 ? null : 'Enter 1 to 20 years.',
        staleMinutes: v.staleMinutes >= 1 ? null : 'Enter at least 1 minute.',
        maxValidity: v.maxValidity >= 1 ? null : 'Enter at least 1 hour.',
        cashRange: v.cashRange >= 1 ? null : 'Enter at least 1 day.',
        approvalThreshold: v.unplannedApproval === 'Above threshold' && !(num(v.approvalThreshold) > 0) ? 'Enter the threshold.' : null,
        buckets: v.buckets.length ? null : 'Choose at least one bucket.',
      }
    : {};
  const bad = Object.values(errs).some(Boolean);
  const changes = editing ? Object.keys(SETTING_LABELS).filter((k) => JSON.stringify(editing[k]) !== JSON.stringify(state.values[k])) : [];
  const save = () => {
    if (!changes.length) return toast('No changes to save');
    const from = foSettingsStore.submit(editing);
    setEditing(null);
    return toast(`Settings change submitted; it applies from ${formatDay(from)} after approval. (FOT-013)`);
  };
  return (
    <div className="fo-page">
      <PageHeader
        title="Front Office Tools"
        actions={
          !editing && (
            <div className="fo-actions">
              <SmallBtn icon={Pencil} disabled={Boolean(pending)} title={pending ? 'A change is waiting for approval' : undefined} onClick={() => setEditing(state.values)}>
                Edit
              </SmallBtn>
            </div>
          )
        }
      />
      {pending && (
        <Callout
          tone="warning"
          title={`Change waiting for approval · applies from ${formatDay(pending.effectiveFrom)}`}
          actions={
            own ? (
              <SmallBtn icon={Undo2} onClick={() => (foSettingsStore.withdraw(), toast('Change withdrawn'))}>
                Withdraw
              </SmallBtn>
            ) : (
              <>
                <SmallBtn icon={XCircle} onClick={() => setRejecting(true)}>
                  Reject
                </SmallBtn>
                <Button block={false} className="btn--sm" onClick={() => (foSettingsStore.approve(), toast(`Settings approved; they apply from ${formatDay(pending.effectiveFrom)}`))}>
                  <CheckCircle2 size={14} />
                  Approve
                </Button>
              </>
            )
          }
        >
          Made by {pending.by}, {formatDateTime(pending.at)}: {Object.keys(SETTING_LABELS).filter((k) => JSON.stringify(pending.values[k]) !== JSON.stringify(state.values[k])).map((k) => `${SETTING_LABELS[k]} ${showSetting(k, state.values[k])} → ${showSetting(k, pending.values[k])}`).join('; ')}
          {own && '. Another user approves it. (FOT-014)'}
        </Callout>
      )}
      <section className="fo-card">
        <div className="fo-settings-head">
          <b>{ENTITY}</b>
          <StatusPill status={pending ? 'Pending approval' : 'Active'} />
        </div>
        <div className="fo-settings">
          {SETTING_GROUPS.map((g) => (
            <div key={g.title} className="fo-settings__group">
              <h3>{g.title}</h3>
              {editing ? (
                <div className="fo-settings__form">
                  {g.keys.map((k) => (
                    <SettingField key={k} k={k} value={editing[k]} error={errs[k] ?? undefined} set={(val) => setEditing((e) => ({ ...e, [k]: val }))} />
                  ))}
                </div>
              ) : (
                <dl className="fo-settings__view">
                  {g.keys.map((k) => (
                    <div key={k}>
                      <dt>{SETTING_LABELS[k]}</dt>
                      <dd>{showSetting(k, state.values[k])}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          ))}
        </div>
        {editing && (
          <div className="fo-settings__foot">
            <span className="fo-note">
              {changes.length ? `${changes.length} ${changes.length === 1 ? 'change' : 'changes'}; applies from the next business date after approval` : 'No changes yet'}
            </span>
            <Button variant="neutral" block={false} onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button block={false} disabled={bad || !changes.length} onClick={save}>
              <Send size={15} />
              Submit for approval
            </Button>
          </div>
        )}
      </section>
      <Panel title="History">
        <table className="table table--compact fo-table">
          <thead>
            <tr>
              <th>When</th>
              <th>What</th>
              <th>By</th>
              <th>Changes</th>
            </tr>
          </thead>
          <tbody>
            {state.history.map((h) => (
              <tr key={h.id}>
                <td className="muted">{formatDateTime(h.at)}</td>
                <td>{h.action}</td>
                <td>{h.by}</td>
                <td>{h.changes?.map((c) => `${c.field}: ${c.from} → ${c.to}`).join('; ') || h.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <Modal
        open={rejecting}
        size="md"
        icon={AlertTriangle}
        tone="warning"
        title="Reject the settings change?"
        onClose={() => setRejecting(false)}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setRejecting(false)}>
              Cancel
            </Button>
            <Button block={false} disabled={!reason.trim()} onClick={() => (foSettingsStore.reject(reason), setRejecting(false), toast('Settings change rejected'))}>
              Reject
            </Button>
          </>
        }
      >
        <TextField label="Reason" required value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </div>
  );
}

export const FO_ROUTE_LIST = [
  ['dealer', DealerPage],
  ['deal-blotter', DealBlotterPage],
  ['fx-position', FxPositionPage],
  ['securities-position', SecuritiesPositionPage],
  ['money-market-position', MoneyMarketPositionPage],
  ['dealer-pnl', DealerPnlPage],
  ['rate-board', RateBoardPage],
];
