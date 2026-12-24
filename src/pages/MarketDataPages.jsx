import { useEffect, useMemo, useState } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, CheckCheck, CircleDot, Download, FileUp, Link2, MoreVertical, PenLine, RefreshCw, Send, Trash2, Undo2, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Callout from '../components/Callout.jsx';
import Modal from '../components/Modal.jsx';
import Menu from '../components/Menu.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import { FieldGrid } from '../components/DetailSection.jsx';
import { PlainTable } from '../components/RecordTabs.jsx';
import PlaceholderPage from './PlaceholderPage.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useToast } from '../components/Toast.jsx';
import { downloadCsv } from '../utils/csv.js';
import { ProductList, ProductNewPage, ProductViewPage } from './ProductPages.jsx';
import { MARKET_RISK_SECTIONS, MDG_BASE, MDG_TABS } from '../config/marketRisk.js';
import { ITEM_GROUPS, isTerm, itemByCode, itemDef, itemStore, settingsDef, settingsFor, sourceDef, sourceStore, syncPriceItems, templateDef } from '../data/marketData/defs.js';
import {
  BUSINESS_DATE,
  CORRECTION_REASONS,
  ENTER_REASONS,
  ME,
  OVERRIDE_REASONS,
  REQUEST_KIND,
  STATUSES,
  approveDaySet,
  canDo,
  cancelOverride,
  confirmWarnings,
  cutoffLeft,
  decideRequest,
  dmy,
  enterValue,
  fmtVal,
  ignoreRows,
  impactOf,
  isLocked,
  keyableItems,
  label,
  linkCode,
  mdState,
  mdEntityName,
  movePct,
  overrideRoute,
  pctText,
  previousOf,
  refreshFeeds,
  rejectDaySet,
  requestCorrection,
  requestOverride,
  rowsOf,
  signOffChecks,
  signOffPath,
  submitDaySet,
  summaryByGroup,
  tilesOf,
  todaysSet,
  uploadFile,
  useMd,
  validateValue,
} from '../data/marketData/ops.js';
import { YcPage } from './YieldCurvePages.jsx';
import { RvPage, RvSettingsNewPage } from './RevaluationPages.jsx';
import './CountryPages.css';
import './Products.css';
import './MarketData.css';
import { DateInput } from '../components/DatePicker.jsx';

/*
 * Configuration › Market Risks › Market Data Governance (EGORA-BRD-MDG-001 v0.3): four small tabs at the top —
 * Market Data Item Definition (SCR-01), Source and Settings (SCR-02 A–C), Market Data Workbench (SCR-03 with dialogs
 * A–E) and History and Correction (SCR-05 with A and B). Sign-off and Publish (SCR-04) opens from Home › My Work and
 * from the Workbench once the day set is submitted.
 */

const TONE = {
  Missing: 'slate',
  Validated: 'green',
  Warning: 'amber',
  Exception: 'red',
  'Override pending': 'amber',
  Fallback: 'blue',
  Rejected: 'red',
  Unmapped: 'red',
  Open: 'blue',
  'Pending Approval': 'amber',
  Published: 'green',
  Superseded: 'slate',
  Official: 'green',
  Waiting: 'amber',
  Approved: 'green',
  Cancelled: 'slate',
};
const Pill = ({ s }) => <StatusPill tone={TONE[s] ?? 'slate'} label={s} />;
const SUBS = [
  { value: 'sources', label: 'Sources', def: sourceDef },
  { value: 'settings', label: 'Governance Settings', def: settingsDef },
  { value: 'templates', label: 'Price Item Templates', def: templateDef },
];

export function MdgPage() {
  const [params, setParams] = useSearchParams();
  useEffect(() => syncPriceItems(), []);
  const tab = MDG_TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'items';
  const sub = SUBS.find((s) => s.value === params.get('sub')) ?? SUBS[0];
  return (
    <div className="prd-page mdg-page">
      <PageHeader title="Market Data Governance" />
      <Panel className="tabs-track mdg-track">
        <Tabs label="Market Data Governance" value={tab} onChange={(t) => setParams(t === 'items' ? {} : { tab: t }, { replace: true })} tabs={MDG_TABS} />
      </Panel>
      {tab === 'items' && (
        <Panel>
          <ProductList key="items" def={itemDef} newButton="New item" />
        </Panel>
      )}
      {tab === 'sources' && (
        <Panel>
          <div className="mdg-sub">
            <Tabs
              label="Source and Settings"
              value={sub.value}
              onChange={(s) => setParams(s === 'sources' ? { tab: 'sources' } : { tab: 'sources', sub: s }, { replace: true })}
              tabs={SUBS.map(({ value, label: l }) => ({ value, label: l }))}
            />
          </div>
          <ProductList key={sub.value} def={sub.def} newButton={`New ${sub.def.one.toLowerCase().replace('market data ', '')}`} />
        </Panel>
      )}
      {tab === 'workbench' && <Workbench />}
      {tab === 'history' && <History />}
    </div>
  );
}

/* ---------- SCR-03 Market Data Workbench ---------- */
function Workbench() {
  const s = useMd();
  const toast = useToast();
  const navigate = useNavigate();
  const [f, setF] = useState({
    date: BUSINESS_DATE,
    entity: s.entity,
    cls: 'Official EOD',
    show: 'Needs action',
    q: '',
    group: ALL,
    source: ALL,
    status: ALL,
  });
  const [sel, setSel] = useState(null);
  const [ticked, setTicked] = useState([]);
  const [dialog, setDialog] = useState(null); // { kind, ... }
  const [error, setError] = useState(null);
  const ds = todaysSet(f.entity);
  const all = ds ? rowsOf(ds.id, f.cls) : [];
  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return all.filter(
      (r) =>
        (f.show === 'All' || r.status !== 'Validated' || f.status === 'Validated') &&
        (!q || label(r).toLowerCase().includes(q) || (r.code ?? '').toLowerCase().includes(q)) &&
        (f.group === ALL || itemByCode(r.item)?.v.group === f.group) &&
        (f.source === ALL || r.source === f.source) &&
        (f.status === ALL || r.status === f.status),
    );
  }, [all, f]);
  const row = all.find((r) => r.id === sel) ?? null;
  const tiles = tilesOf(all);
  const locked = isLocked(ds);
  const put = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const run = (res, after) => {
    if (!res.ok) {
      setError(res.error);
      return false;
    }
    setError(null);
    if (res.message) toast(res.message);
    after?.(res);
    return true;
  };
  const tickedRows = all.filter((r) => ticked.includes(r.id));
  const warnIds = (tickedRows.length ? tickedRows : row ? [row] : []).filter((r) => r.status === 'Warning').map((r) => r.id);
  const unmappedIds = (tickedRows.length ? tickedRows : row ? [row] : []).filter((r) => r.status === 'Unmapped').map((r) => r.id);
  const tile = (key, labelText, value, status, tone) => (
    <button
      type="button"
      className={`mdg-tile${tone ? ` is-${tone}` : ''}${f.status === status && status ? ' is-on' : ''}`}
      onClick={() =>
        status &&
        setF((x) => ({
          ...x,
          status: x.status === status ? ALL : status,
          show: status === 'Validated' ? 'All' : x.show,
        }))
      }
    >
      <small>{labelText}</small>
      <b>{value}</b>
    </button>
  );
  const tool = (key, icon, text, enabled, onClick, primary) => {
    const Icon = icon;
    return (
      <Button key={key} variant={primary ? 'primary' : 'neutral'} block={false} className="btn--sm mdg-tool" disabled={!enabled} onClick={onClick}>
        <Icon size={14} />
        {text}
      </Button>
    );
  };
  if (f.date !== BUSINESS_DATE)
    return (
      <Panel>
        <WbFilters f={f} put={put} />
        <EmptyState
          title={`The day set for ${dmy(f.date)} is published`}
          description="Published values are locked. See them, or correct one, in History and Correction."
          action={
            <Button block={false} variant="neutral" onClick={() => navigate(`${MDG_BASE}?tab=history`)}>
              Open History and Correction
            </Button>
          }
        />
      </Panel>
    );
  return (
    <>
      <Panel className="mdg-wb">
        <div className="mdg-toolbar" role="toolbar" aria-label="Workbench actions">
          {tool('refresh', RefreshCw, 'Refresh Feeds', !locked, () => run(refreshFeeds()))}
          {tool('upload', FileUp, 'Upload File', true, () => setDialog({ kind: 'upload' }))}
          {tool('enter', PenLine, 'Enter Value', canDo('enter', row, ds), () => setDialog({ kind: 'enter', row }))}
          {tool('confirm', CheckCheck, 'Confirm Warning', !locked && warnIds.length > 0, () => setDialog({ kind: 'confirm', ids: warnIds }))}
          {tool('override', Send, 'Request Override', canDo('override', row, ds), () => setDialog({ kind: 'override', row }))}
          {tool('cancel', Undo2, 'Cancel Override', canDo('cancel', row, ds), () => setDialog({ kind: 'cancel', row }))}
          {tool('link', Link2, 'Link Code', canDo('link', row, ds) && !row?.linkRequest, () => setDialog({ kind: 'link', row }))}
          {tool('ignore', Trash2, 'Ignore', !locked && unmappedIds.length > 0, () => setDialog({ kind: 'ignore', ids: unmappedIds }))}
          {tool('export', Download, 'Export', true, () =>
            downloadCsv(
              `market-data-${f.date}.csv`,
              ['Item', 'Tenor', 'Side', 'Previous', 'Today', 'Move', 'Source', 'Received', 'Check', 'Status'].map((h, i) => ({
                header: h,
                value: (r) => [label(r), r.tenor, r.side, r.prev, r.value, pctText(movePct(r.value, r.prev)), r.source, r.received, r.check, r.status][i],
              })),
              rows,
            ),
          )}
          <span className="mdg-toolbar__end">
            {ds?.status === 'Pending Approval' ? (
              <Button block={false} className="btn--sm" onClick={() => navigate(signOffPath(ds.id))}>
                Open Sign-off
              </Button>
            ) : (
              tool(
                'submit',
                Send,
                'Submit Day Set',
                !locked && ds?.status === 'Open',
                () => {
                  const res = submitDaySet();
                  if (!res.ok && res.blockers) setF((x) => ({ ...x, show: 'Needs action', status: ALL }));
                  run(res);
                },
                true,
              )
            )}
          </span>
        </div>
        <WbFilters f={f} put={put} />
        {error && (
          <Callout tone="danger" title="Not done">
            {error}
          </Callout>
        )}
        {ds?.status === 'Pending Approval' && (
          <Callout tone="info" title={`Day set submitted by ${ds.maker} at ${ds.submittedAt.slice(11, 16)}`}>
            {`Locked for the maker until the checker approves or returns it${ds.late ? ` · submitted after cut-off ${settingsFor(ds.entity).cutoff} (MDG-034)` : ''}.`}
          </Callout>
        )}
        {ds?.status === 'Published' && (
          <Callout tone="success" title={`Official EOD V1 published for ${dmy(ds.date)}`}>
            {`Approved by ${ds.checker}. Published data is locked: changes go through History and Correction (MDG-036).`}
          </Callout>
        )}
        {ds?.status === 'Open' && ds.comment && (
          <Callout tone="warning" title={`Returned by ${ds.rejectedBy}`}>
            {ds.comment}
          </Callout>
        )}
        <div className="mdg-tiles">
          {tile('e', 'Expected', tiles.expected)}
          {tile('v', 'Validated', tiles.validated, 'Validated', 'green')}
          {tile('w', 'Warnings', tiles.warnings, 'Warning', 'amber')}
          {tile('x', 'Exceptions', tiles.exceptions, 'Exception', 'red')}
          {tile('f', 'Fallback used', tiles.fallback, 'Fallback', 'blue')}
          {tile('m', 'Missing', tiles.missing, 'Missing', tiles.missing ? 'red' : '')}
          {tile('u', 'Unmapped', tiles.unmapped, 'Unmapped', tiles.unmapped ? 'red' : '')}
          {tile('c', 'Cut-off in', cutoffLeft(f.entity), null, 'purple')}
        </div>
      </Panel>
      <Panel title="Values Needing Action" count={rows.length}>
        <DataTable
          rows={rows}
          pageSize={100}
          pageSizes={[100]}
          onRowClick={(r) => setSel(r.id)}
          rowClass={(r) => (r.id === sel ? 'is-selected' : undefined)}
          empty={
            <EmptyState icon={CheckCheck} title={f.show === 'Needs action' ? 'Nothing needs action' : 'No values match'} description={f.show === 'Needs action' ? 'Every value passed its checks. Set Show to All to see them.' : undefined} />
          }
          columns={[
            {
              key: 'tick',
              header: <span className="sr-only">Tick</span>,
              width: 36,
              render: (r) => (
                <input
                  type="checkbox"
                  className="mdg-tick"
                  aria-label={`Tick ${label(r)}`}
                  checked={ticked.includes(r.id)}
                  disabled={!['Warning', 'Unmapped'].includes(r.status) || locked}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setTicked((t) => (e.target.checked ? [...t, r.id] : t.filter((x) => x !== r.id)))}
                />
              ),
            },
            {
              key: 'item',
              header: 'Item',
              sortable: true,
              sortValue: (r) => label(r),
              render: (r) => (r.item ? <b className="prd-strong">{r.item}</b> : <i className="mdg-unmapped">Unmapped: {r.code}</i>),
            },
            { key: 'tenor', header: 'Tenor', render: (r) => r.tenor || '—' },
            { key: 'side', header: 'Side', render: (r) => r.side },
            {
              key: 'prev',
              header: 'Previous',
              align: 'right',
              sortable: true,
              sortValue: (r) => r.prev ?? 0,
              render: (r) => <span className="num">{fmtVal(r.prev, r.item)}</span>,
            },
            {
              key: 'today',
              header: 'Today',
              align: 'right',
              sortable: true,
              sortValue: (r) => r.value ?? 0,
              render: (r) => <span className="num">{r.bid != null ? `${fmtVal(r.bid, r.item)} / ${fmtVal(r.ask, r.item)}` : fmtVal(r.value, r.item)}</span>,
            },
            {
              key: 'move',
              header: 'Move',
              align: 'right',
              sortable: true,
              sortValue: (r) => movePct(r.value, r.prev) ?? 0,
              render: (r) => <span className={`num${Math.abs(movePct(r.value, r.prev) ?? 0) > 2 ? ' mdg-neg' : ''}`}>{pctText(movePct(r.value, r.prev))}</span>,
            },
            {
              key: 'source',
              header: 'Source (rank)',
              sortable: true,
              sortValue: (r) => r.source,
              render: (r) => (r.source ? `${r.source}${r.rank ? ` (${r.rank})` : ''}` : '—'),
            },
            { key: 'received', header: 'Received', render: (r) => r.received },
            {
              key: 'check',
              header: 'Check',
              wrap: true,
              render: (r) => <span className="mdg-check">{r.check}</span>,
            },
            {
              key: 'status',
              header: 'Status',
              sortable: true,
              sortValue: (r) => r.status,
              render: (r) => <Pill s={r.status} />,
            },
          ]}
        />
      </Panel>
      <div className="mdg-two">
        <Panel title="Selected Value: Detail">
          <div className="mdg-pad mdg-pad--b">
            {row ? (
              <FieldGrid
                columns={2}
                fields={[
                  ['Item', label(row)],
                  ['Rule', row.rule || '—'],
                  ['Limit / actual', row.limit ? `${row.limit} / ${row.actual}` : '—'],
                  [
                    'Cross-source',
                    row.sources.find((x) => x.rank === 'check')
                      ? `${row.sources.find((x) => x.rank === 'check').source} ${fmtVal(row.sources.find((x) => x.rank === 'check').value, row.item)}, diff ${fmtVal(Math.abs(row.value - row.sources.find((x) => x.rank === 'check').value), row.item)}`
                      : '—',
                  ],
                  ['Why', row.message, { wide: true }],
                ]}
              />
            ) : (
              <p className="mdg-none">Pick a row to see why it was held.</p>
            )}
          </div>
        </Panel>
        <Panel title="Sources Received for this Item">
          {row ? (
            <PlainTable columns={['Source', 'Value', 'Time', 'Result']} rows={row.sources.map((x) => [`${x.source}${x.rank && x.rank !== '—' ? ` (${x.rank})` : ''}`, x.value == null ? '—' : fmtVal(x.value, row.item), x.time, x.result])} />
          ) : (
            <p className="mdg-none mdg-pad mdg-pad--b">Every source’s value for the selected item shows here.</p>
          )}
        </Panel>
      </div>
      <WbDialogs dialog={dialog} setDialog={setDialog} run={run} entity={f.entity} clear={() => setTicked([])} />
    </>
  );
}

function WbFilters({ f, put }) {
  const s = useMd();
  return (
    <div className="mdg-filters">
      <TextField label="Business Date" type="date" required value={f.date} max={BUSINESS_DATE} onChange={put('date')} />
      <SelectField label="Legal Entity" required value={f.entity} options={s.daySets.filter((d) => d.date === BUSINESS_DATE).map((d) => ({ value: d.entity, label: mdEntityName(d.entity) }))} onChange={put('entity')} />
      <SelectField label="Data Class" required value={f.cls} options={['Official EOD', 'Intraday']} onChange={put('cls')} />
      <SelectField label="Show" required value={f.show} options={['Needs action', 'All']} onChange={put('show')} />
      <TextField label="Search" placeholder="Item code or ISIN" value={f.q} onChange={put('q')} />
      <SelectField label="Item Group" value={f.group} options={[{ value: ALL, label: 'All' }, ...ITEM_GROUPS]} onChange={put('group')} />
      <SelectField label="Source" value={f.source} options={[{ value: ALL, label: 'All' }, ...sourceStore.getAll().map((r) => r.v.code)]} onChange={put('source')} />
      <SelectField label="Status" value={f.status} options={[{ value: ALL, label: 'All' }, ...STATUSES]} onChange={put('status')} />
    </div>
  );
}

/* the Workbench's dialogs: SCR-03A Request Override, 03B Upload Result, 03C Upload File, 03D Enter Value, 03E Link Code */
function WbDialogs({ dialog, setDialog, run, entity, clear }) {
  const close = () => setDialog(null);
  if (!dialog) return null;
  if (dialog.kind === 'upload') return <UploadDialog close={close} run={run} onResult={(result) => setDialog({ kind: 'result', result })} />;
  if (dialog.kind === 'result')
    return (
      <ResultDialog
        result={dialog.result}
        close={close}
        onLink={() =>
          setDialog({
            kind: 'link',
            row: rowsOf(todaysSet().id).find((r) => r.status === 'Unmapped'),
          })
        }
      />
    );
  if (dialog.kind === 'enter') return <EnterDialog row={dialog.row} close={close} run={run} onOverride={(row) => setDialog({ kind: 'override', row })} />;
  if (dialog.kind === 'override') return <OverrideDialog row={dialog.row} entity={entity} close={close} run={run} />;
  if (dialog.kind === 'link') return <LinkDialog row={dialog.row} close={close} run={run} />;
  if (dialog.kind === 'confirm' || dialog.kind === 'ignore') return <ReasonDialog kind={dialog.kind} ids={dialog.ids} close={close} run={run} clear={clear} />;
  if (dialog.kind === 'cancel')
    return (
      <Modal
        open
        size="sm"
        title="Cancel this override request?"
        description={`${dialog.row.item} goes back to Exception and the request leaves the checker’s queue.`}
        onClose={close}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={close}>
              Keep it
            </Button>
            <Button block={false} onClick={() => run(cancelOverride(dialog.row.id), close)}>
              Cancel Override
            </Button>
          </>
        }
      />
    );
  return null;
}

function ReasonDialog({ kind, ids, close, run, clear }) {
  const confirm = kind === 'confirm';
  const [text, setText] = useState(confirm ? 'Publisher did not publish a new fixing today; previous value confirmed with FMDQ' : 'Test line sent by the vendor; not a bank rate');
  return (
    <Modal
      open
      size="md"
      title={confirm ? `Confirm ${ids.length} warning${ids.length === 1 ? '' : 's'}` : `Ignore ${ids.length} unmapped line${ids.length === 1 ? '' : 's'}`}
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button block={false} onClick={() => run(confirm ? confirmWarnings(ids, text) : ignoreRows(ids, text), () => (clear(), close()))}>
            {confirm ? 'Confirm Warning' : 'Ignore'}
          </Button>
        </>
      }
    >
      <TextAreaField label={confirm ? 'Comment' : 'Reason'} required rows={3} value={text} onChange={(e) => setText(e.target.value)} />
    </Modal>
  );
}

function OverrideDialog({ row, entity, close, run }) {
  const m = movePct(row.value, row.prev);
  const [v, setV] = useState({
    action: 'Accept value as received',
    replacement: '',
    reasonCode: 'Genuine market move',
    evidence:
      `Weak auction result today; ${row.sources.find((x) => x.rank === 'check')?.source ?? 'a second source'} ${row.sources.find((x) => x.rank === 'check') ? fmtVal(row.sources.find((x) => x.rank === 'check').value, row.item) : ''} confirms`.trim(),
  });
  const [err, setErr] = useState(null);
  const put = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  const send = () => {
    const res = requestOverride(row.id, v);
    if (!res.ok) return setErr(res.error);
    run(res, close);
  };
  return (
    <Modal
      open
      size="md"
      title="Request Override"
      description={`${row.item} · ${dmy(BUSINESS_DATE)}`}
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button block={false} onClick={send}>
            Send for Approval
          </Button>
        </>
      }
    >
      <div className="mdg-form">
        {err && <p className="mdg-err">{err}</p>}
        <TextField label="Item / Date" value={`${row.item} / ${dmy(BUSINESS_DATE)}`} disabled readOnly />
        <TextField label="Value / Move" value={`${fmtVal(row.value, row.item)} / ${pctText(m)}${row.limit ? ` (limit ${row.limit})` : ''}`} disabled readOnly />
        <SelectField label="Override Action" required value={v.action} options={['Accept value as received', 'Replace value']} onChange={put('action')} />
        <TextField
          label="Replacement Value"
          value={v.action === 'Replace value' ? v.replacement : ''}
          placeholder={v.action === 'Replace value' ? '' : 'Only for Replace value'}
          disabled={v.action !== 'Replace value'}
          inputMode="decimal"
          onChange={put('replacement')}
        />
        <SelectField label="Reason Code" required value={v.reasonCode} options={OVERRIDE_REASONS} onChange={put('reasonCode')} />
        <TextField label="Approver Route" value={overrideRoute(entity, m)} disabled readOnly />
        <div className="mdg-form__wide">
          <TextAreaField label="Evidence" required rows={2} value={v.evidence} onChange={put('evidence')} />
        </div>
      </div>
    </Modal>
  );
}

function LinkDialog({ row, close, run }) {
  const items = itemStore.getAll().filter((r) => r.status === 'Active');
  const [v, setV] = useState({
    item: items.find((r) => r.v.code === 'NGN.NIBOR.6M')?.v.code ?? '',
    field: 'Rate',
    side: 'Mid',
    reason: `Vendor renamed the code in its file from ${dmy(BUSINESS_DATE)}`,
  });
  const [err, setErr] = useState(null);
  if (!row) return null;
  const target = itemByCode(v.item);
  const old = target?.v.sources?.find((s) => s.source === row.source)?.code;
  const put = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Modal
      open
      size="md"
      title="Link Code to Item"
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button
            block={false}
            onClick={() => {
              const res = linkCode(row.id, v);
              if (!res.ok) return setErr(res.error);
              return run(res, close);
            }}
          >
            Send for Approval
          </Button>
        </>
      }
    >
      <div className="mdg-form">
        {err && <p className="mdg-err">{err}</p>}
        <TextField label="Source / Code" value={`${row.source} / ${row.code}`} disabled readOnly />
        <TextField label="Value / Received" value={`${fmtVal(row.value, v.item)} / ${dmy(BUSINESS_DATE)} ${row.received}`} disabled readOnly />
        <SelectField label="Link to Item" required value={v.item} options={items.map((r) => r.v.code)} onChange={put('item')} />
        <TextField label="Vendor Field" required value={v.field} onChange={put('field')} />
        <SelectField label="Side" required value={v.side} options={['Bid', 'Mid', 'Ask']} onChange={put('side')} />
        <TextField label="Replaces Old Code" value={old ? `${old} (no value since ${dmy(BUSINESS_DATE.slice(0, 8) + '27')})` : 'None'} disabled readOnly />
        <div className="mdg-form__wide">
          <TextField label="Reason" required value={v.reason} onChange={put('reason')} />
        </div>
      </div>
    </Modal>
  );
}

function EnterDialog({ row, close, run, onOverride }) {
  const items = keyableItems();
  const [v, setV] = useState({
    item: row?.item && items.some((r) => r.v.code === row.item) ? row.item : (items[0]?.v.code ?? ''),
    tenor: row?.tenor ?? '',
    value: row?.value != null ? String(row.value) : '',
    ref: 'Dealer quotes: CPTY_BANK_A 88.40 / 88.50',
    reason: ENTER_REASONS[0],
  });
  const [err, setErr] = useState(null);
  const it = itemByCode(v.item);
  const prev = previousOf(v.item, v.tenor);
  const check = v.value ? validateValue(v.item, v.value, prev) : null;
  const put = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  const save = (override) => {
    const res = enterValue(v);
    if (!res.ok) return setErr(res.error);
    if (override && res.status === 'Exception') return onOverride(rowsOf(todaysSet().id).find((r) => r.id === res.row));
    return run(res, close);
  };
  return (
    <Modal
      open
      size="md"
      title="Enter Value"
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button variant="neutral" block={false} onClick={() => save(true)}>
            Save and Request Override
          </Button>
          <Button block={false} onClick={() => save(false)}>
            Save
          </Button>
        </>
      }
    >
      <div className="mdg-form">
        {err && <p className="mdg-err">{err}</p>}
        <SelectField label="Item" required value={v.item} options={items.map((r) => r.v.code)} onChange={put('item')} />
        <TextField label="Business Date" required type="date" value={BUSINESS_DATE} disabled readOnly />
        <SelectField label="Tenor" value={v.tenor} options={it && isTerm(it.v) ? it.v.tenors : []} placeholder={it && isTerm(it.v) ? 'Select…' : 'Single value'} disabled={!it || !isTerm(it.v)} onChange={put('tenor')} />
        <TextField label={`Value (${it?.v.sides?.[0] ?? 'Mid'})`} required inputMode="decimal" value={v.value} onChange={put('value')} />
        <TextField label="Previous / Move" value={prev != null ? `${fmtVal(prev, v.item)} / ${pctText(movePct(Number(v.value), prev))}` : '—'} disabled readOnly />
        <div className="field">
          <span className="field__label">Check Result</span>
          <span className="mdg-checkres">
            {check ? <Pill s={check.status} /> : '—'} {check && check.status !== 'Validated' ? check.message : ''}
          </span>
        </div>
        <div className="mdg-form__wide">
          <TextField label="Source Reference" required value={v.ref} onChange={put('ref')} />
        </div>
        <SelectField label="Reason" required value={v.reason} options={ENTER_REASONS} onChange={put('reason')} />
      </div>
    </Modal>
  );
}

function UploadDialog({ close, run, onResult }) {
  const files = sourceStore.getAll().filter((r) => r.status === 'Active' && r.v.type === 'File');
  const [v, setV] = useState({
    loadType: 'Daily values',
    source: 'MARKET_FILE',
    date: BUSINESS_DATE,
    from: '2025-01-02',
    to: '2025-12-30',
    file: `mkt_eod_${BUSINESS_DATE.replace(/-/g, '')}.csv`,
    mode: 'Keep valid lines',
  });
  const [err, setErr] = useState(null);
  const [preview, setPreview] = useState(false);
  const src = files.find((r) => r.v.code === v.source);
  const put = (k) => (e) => setV((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const hist = v.loadType === 'Historical load';
  const lines = itemStore
    .getAll()
    .filter((r) => r.status === 'Active' && (r.v.sources ?? []).some((s) => s.source === v.source && s.code))
    .slice(0, 10);
  return (
    <Modal
      open
      size="md"
      title="Upload File"
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={() => setPreview((p) => !p)}>
            {preview ? 'Hide preview' : 'Preview 10 Lines'}
          </Button>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button
            block={false}
            onClick={() => {
              const res = uploadFile(v);
              if (!res.ok) return setErr(res.error);
              if (res.history) return run(res, close);
              return onResult(res.result);
            }}
          >
            Upload
          </Button>
        </>
      }
    >
      <div className="mdg-form">
        {err && <p className="mdg-err">{err}</p>}
        <div className="mdg-form__wide">
          <span className="field__label">Load Type *</span>
          <SegmentedControl
            label="Load Type"
            fill
            options={['Daily values', 'Historical load'].map((x) => ({
              value: x,
              label: x,
            }))}
            value={v.loadType}
            onChange={put('loadType')}
          />
        </div>
        <SelectField label="Source" required value={v.source} options={files.map((r) => r.v.code)} onChange={put('source')} />
        <TextField label="File Template" value={`${src?.v.template ?? '—'} (from source)`} disabled readOnly />
        {hist ? (
          <>
            <TextField label="Date From" type="date" required value={v.from} onChange={put('from')} />
            <TextField label="Date To" type="date" required value={v.to} onChange={put('to')} />
          </>
        ) : (
          <TextField label="Business Date" type="date" required value={v.date} onChange={put('date')} />
        )}
        <TextField label="File" required value={v.file} info="The file holding the values to load, in CSV or XLSX up to 50 MB and laid out as the chosen source’s file template. Egora reads each line, matches its vendor code to a market data item and checks the value; Preview shows the first lines before upload. Lines that fail are handled as the Processing Mode says." onChange={put('file')} />
        <SelectField label="Processing Mode" required value={v.mode} options={['Keep valid lines', 'Reject whole file on any error']} onChange={put('mode')} />
        {preview && (
          <div className="mdg-form__wide">
            <PlainTable columns={['Line', 'Instrument', 'Value']} rows={lines.map((r, i) => [i + 1, r.v.sources.find((s) => s.source === v.source).code, fmtVal(previousOf(r.v.code), r.v.code)])} />
          </div>
        )}
      </div>
    </Modal>
  );
}

function ResultDialog({ result, close, onLink }) {
  const need = result.lines.filter((l) => l.status !== 'Loaded');
  return (
    <Modal
      open
      size="lg"
      title="Upload Result and Unmapped Data"
      onClose={close}
      actions={
        <>
          <Button
            variant="neutral"
            block={false}
            onClick={() =>
              downloadCsv(
                `${result.file}-errors.csv`,
                ['Line', 'Code', 'Value', 'Problem', 'Status'].map((h, i) => ({
                  header: h,
                  value: (l) => [l.line, l.code, l.value, l.problem, l.status][i],
                })),
                need,
              )
            }
          >
            Error Report
          </Button>
          {need.some((l) => l.status === 'Unmapped') && (
            <Button variant="neutral" block={false} onClick={onLink}>
              Link Code
            </Button>
          )}
          <Button block={false} onClick={close}>
            Close
          </Button>
        </>
      }
    >
      <FieldGrid
        columns={2}
        fields={[
          ['File / Source', `${result.file} / ${result.source}`],
          ['Processing Mode', result.mode],
          ['Lines', `${result.read} read: ${result.loaded} loaded, ${result.rejected} rejected, ${result.unmapped} unmapped`],
          ['Uploaded by', `${result.by}, ${result.at.slice(11, 16)}`],
        ]}
      />
      <h4 className="mdg-h">Lines Needing Action</h4>
      {need.length ? (
        <PlainTable columns={['Line', 'Code', 'Value', 'Problem', 'Status']} rows={need.map((l) => [l.line, l.code, fmtVal(l.value), l.problem, <Pill key="s" s={l.status} />])} />
      ) : (
        <p className="mdg-none">Every line loaded into its item.</p>
      )}
    </Modal>
  );
}

/* ---------- SCR-05 History and Correction ---------- */
function History() {
  const s = useMd();
  const [sub, setSub] = useState('history');
  return (
    <Panel>
      <div className="mdg-sub">
        <Tabs
          label="History and Correction"
          value={sub}
          onChange={setSub}
          tabs={[
            { value: 'history', label: 'History' },
            { value: 'audit', label: 'Audit Trail' },
          ]}
        />
      </div>
      {sub === 'history' ? <HistoryTab s={s} /> : <AuditTab s={s} />}
    </Panel>
  );
}
function HistoryTab({ s }) {
  const codes = Object.keys(s.history);
  const [f, setF] = useState({
    item: 'USDNGN.OFFICIAL.CLOSE',
    from: s.daySets[0]?.date ?? BUSINESS_DATE,
    to: BUSINESS_DATE,
    cls: 'Official EOD',
    versions: 'All versions',
  });
  const [fix, setFix] = useState(null);
  const toast = useToast();
  const put = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const rows = (s.history[f.item] ?? [])
    .filter((h) => h.date >= f.from && h.date <= f.to && (f.versions === 'All versions' || h.status === 'Official') && f.cls === 'Official EOD')
    .map((h, i) => ({ ...h, id: `${h.date}-${h.tenor}-${h.version}-${i}` }));
  const published = s.daySets.filter((d) => d.status === 'Published' && d.date >= f.from && d.date <= f.to).map((d) => d.date);
  const missing = published.filter((d) => !rows.some((h) => h.date === d && h.status === 'Official'));
  return (
    <>
      <div className="mdg-pad">
        <div className="mdg-filters mdg-filters--5">
          <SelectField label="Item" required value={f.item} options={codes} onChange={put('item')} />
          <TextField label="Date From" type="date" required value={f.from} onChange={put('from')} />
          <TextField label="Date To" type="date" required value={f.to} onChange={put('to')} />
          <SelectField label="Data Class" required value={f.cls} options={['Official EOD', 'Intraday']} onChange={put('cls')} />
          <SelectField label="Versions" value={f.versions} options={['Official only', 'All versions']} onChange={put('versions')} />
        </div>
        <div className="mdg-line">
          <span>{`${rows.filter((h) => h.status === 'Official').length} official values`}</span>
          <span className={missing.length ? 'is-bad' : 'is-ok'}>{missing.length ? `${missing.length} missing days: ${missing.map(dmy).join(', ')}` : 'No missing days'}</span>
          <button
            type="button"
            className="rows-add"
            onClick={() =>
              downloadCsv(
                `${f.item}-history.csv`,
                ['Effective Date', 'Tenor', 'Version', 'Value', 'Source', 'Captured', 'Approved', 'Published', 'Status', 'Flag'].map((h, i) => ({
                  header: h,
                  value: (r) => [r.date, r.tenor, r.version, r.value, r.source, r.captured, r.approved, r.published, r.status, r.flag][i],
                })),
                rows,
              )
            }
          >
            <Download size={13} />
            Export
          </button>
        </div>
      </div>
      <DataTable
        rows={rows}
        pageSize={100}
        pageSizes={[100]}
        empty={<EmptyState title="No values in this range" />}
        columns={[
          {
            key: 'date',
            header: 'Effective Date',
            sortable: true,
            sortValue: (r) => r.date,
            render: (r) => dmy(r.date),
          },
          { key: 'tenor', header: 'Tenor', render: (r) => r.tenor || '—' },
          { key: 'version', header: 'Version', render: (r) => r.version },
          {
            key: 'value',
            header: 'Value',
            align: 'right',
            render: (r) => <span className="num">{fmtVal(r.value, f.item)}</span>,
          },
          { key: 'source', header: 'Source', render: (r) => r.source },
          { key: 'captured', header: 'Captured', render: (r) => r.captured },
          { key: 'approved', header: 'Approved', render: (r) => r.approved },
          { key: 'published', header: 'Published', render: (r) => r.published },
          { key: 'flag', header: 'Flag', render: (r) => r.flag },
          {
            key: 'status',
            header: 'Status',
            render: (r) => <Pill s={r.status} />,
          },
          {
            key: 'act',
            header: <span className="sr-only">Actions</span>,
            width: 36,
            align: 'right',
            render: (r) => (
              <span onClick={(e) => e.stopPropagation()}>
                <Menu
                  label={`Actions for ${r.date}`}
                  triggerClassName="row-action"
                  trigger={<MoreVertical size={16} />}
                  items={[
                    {
                      label: 'Request Correction',
                      disabled: r.status !== 'Official',
                      disabledReason: 'Only the official version can be corrected',
                      onClick: () => setFix(r),
                    },
                  ]}
                />
              </span>
            ),
          },
        ]}
      />
      {fix && <CorrectionDialog h={fix} item={f.item} close={() => setFix(null)} toast={toast} />}
    </>
  );
}
function CorrectionDialog({ h, item, close, toast }) {
  const setting = settingsFor(mdState().entity).correction;
  const [v, setV] = useState({
    value: String(Math.round((h.value + (item.includes('USDNGN') ? 0.5 : 0.05)) * 10000) / 10000),
    reasonCode: CORRECTION_REASONS[0],
    evidence: `Restatement notice ${dmy(BUSINESS_DATE)} 09:30`,
    action: 'Rerun affected runs',
  });
  const [err, setErr] = useState(null);
  const put = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  const impact = impactOf(item, h.date, h.value, Number(v.value));
  return (
    <Modal
      open
      size="lg"
      title="Correction Request"
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button
            block={false}
            onClick={() => {
              const res = requestCorrection({
                item,
                date: h.date,
                tenor: h.tenor,
                value: v.value,
                reasonCode: v.reasonCode,
                evidence: v.evidence,
                action: setting === 'Notify and owner decides' ? v.action : setting,
              });
              if (!res.ok) return setErr(res.error);
              toast(res.message);
              return close();
            }}
          >
            Send for Approval
          </Button>
        </>
      }
    >
      <div className="mdg-form">
        {err && <p className="mdg-err">{err}</p>}
        <TextField label="Item / Date / Version" value={`${item} / ${dmy(h.date)} / ${h.version}`} disabled readOnly />
        <TextField label="Published Value" value={fmtVal(h.value, item)} disabled readOnly />
        <TextField label="Corrected Value" required inputMode="decimal" value={v.value} onChange={put('value')} />
        <SelectField label="Reason Code" required value={v.reasonCode} options={CORRECTION_REASONS} onChange={put('reasonCode')} />
        <div className="mdg-form__wide">
          <TextField label="Evidence" required value={v.evidence} onChange={put('evidence')} />
        </div>
        <div className="mdg-form__wide">
          <h4 className="mdg-h">Impact</h4>
          <PlainTable columns={['Consumer', 'Run or record', 'Effect']} rows={impact} />
        </div>
        {setting === 'Notify and owner decides' && <SelectField label="Downstream Action" required value={v.action} options={['Rerun affected runs', 'Notify only']} onChange={put('action')} />}
      </div>
    </Modal>
  );
}
function AuditTab({ s }) {
  const [f, setF] = useState({
    object: ALL,
    q: '',
    user: ALL,
    date: BUSINESS_DATE,
  });
  const objects = [...new Set(s.audit.map((a) => a.object))];
  const users = [...new Set(s.audit.map((a) => a.user))];
  const rows = s.audit.filter(
    (a) => (f.object === ALL || a.object === f.object) && (f.user === ALL || a.user === f.user) && (!f.date || a.at.slice(0, 10) === f.date) && (!f.q || `${a.item} ${a.event}`.toLowerCase().includes(f.q.toLowerCase())),
  );
  return (
    <>
      <TableToolbar
        search={f.q}
        onSearch={(q) => setF((x) => ({ ...x, q }))}
        searchPlaceholder="Search item or event"
        filters={[
          {
            key: 'object',
            label: 'Object',
            value: f.object,
            options: objects,
            onChange: (object) => setF((x) => ({ ...x, object })),
          },
          {
            key: 'user',
            label: 'User',
            value: f.user,
            options: users,
            onChange: (user) => setF((x) => ({ ...x, user })),
          },
        ]}
        extra={<DateInput className="field__input mdg-date" aria-label="Date" value={f.date} onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))} />}
        onExport={() =>
          downloadCsv(
            `audit-${f.date}.csv`,
            ['Time', 'Event', 'Object', 'Item', 'User', 'Before', 'After', 'Reason'].map((h, i) => ({
              header: h,
              value: (a) => [a.at, a.event, a.object, a.item, a.user, a.before, a.after, a.reason][i],
            })),
            rows,
          )
        }
      />
      <DataTable
        rows={rows}
        pageSize={100}
        pageSizes={[100]}
        empty={<EmptyState title="No audit records for these filters" />}
        columns={[
          {
            key: 'time',
            header: 'Time',
            sortable: true,
            sortValue: (a) => a.at,
            render: (a) => a.at.slice(11, 19),
          },
          {
            key: 'event',
            header: 'Event',
            render: (a) => <b className="prd-strong">{a.event}</b>,
          },
          { key: 'item', header: 'Item', render: (a) => a.item },
          { key: 'user', header: 'User', render: (a) => a.user },
          { key: 'before', header: 'Before', render: (a) => a.before },
          { key: 'after', header: 'After', render: (a) => a.after },
          {
            key: 'reason',
            header: 'Reason',
            wrap: true,
            render: (a) => a.reason,
          },
        ]}
      />
    </>
  );
}

/* ---------- SCR-04 Sign-off and Publish ---------- */
export function SignOffPage() {
  const { id } = useParams();
  const s = useMd();
  const navigate = useNavigate();
  const toast = useToast();
  const [comment, setComment] = useState('Checks reviewed; fallback and overrides confirmed by second sources');
  const [rejecting, setRejecting] = useState(false);
  const [err, setErr] = useState(null);
  const ds = s.daySets.find((d) => d.id === id);
  const back = `${MDG_BASE}?tab=workbench`;
  if (!ds)
    return (
      <div className="prd-page">
        <PageHeader backTo={back} title="Sign-off and Publish" />
        <Panel>
          <EmptyState title="Day set not found" />
        </Panel>
      </div>
    );
  const checks = signOffChecks(ds);
  const own = ds.maker === ME();
  const bad = checks.find((c) => c.state === 'bad');
  const pending = ds.status === 'Pending Approval';
  const versions = s.versions.filter((v) => v.date === ds.date);
  const ICON = {
    ok: Check,
    bad: XCircle,
    approve: CircleDot,
    late: AlertTriangle,
  };
  return (
    <div className="prd-page mdg-page">
      <PageHeader
        backTo={back}
        title={
          <span className="page-header__title-combo">
            Sign-off and Publish <Pill s={ds.status} />
          </span>
        }
        actions={
          <div className="country-actions">
            <Button variant="neutral" block={false} className="btn--sm" onClick={() => navigate(back)}>
              Open in Workbench
            </Button>
            <Button
              variant="neutral"
              block={false}
              className="btn--sm"
              onClick={() =>
                downloadCsv(
                  `${ds.id}-sign-off.csv`,
                  [
                    { header: 'Check', value: (c) => c.text },
                    { header: 'Result', value: (c) => c.state },
                  ],
                  checks,
                )
              }
            >
              <Download size={14} />
              Sign-off Report
            </Button>
            {pending && (
              <>
                <Button variant="neutral" block={false} className="btn--sm btn--sm-danger" disabled={own} title={own ? 'You made this change and cannot approve it (MDG-007)' : undefined} onClick={() => setRejecting(true)}>
                  Reject
                </Button>
                <Button
                  block={false}
                  className="btn--sm"
                  disabled={own || Boolean(bad)}
                  title={own ? 'You made this change and cannot approve it (MDG-007)' : bad ? `Day set cannot be approved: ${bad.text} not met (MDG-033)` : undefined}
                  onClick={() => {
                    const res = approveDaySet(ds.id, comment);
                    if (!res.ok) return setErr(res.error);
                    return toast(res.message);
                  }}
                >
                  <Check size={14} />
                  Approve and Publish
                </Button>
              </>
            )}
          </div>
        }
      />
      {err && (
        <Callout tone="danger" title="Not approved">
          {err}
        </Callout>
      )}
      {own && pending && (
        <Callout tone="info" title="Waiting for another user">
          You submitted this day set, so another Market Data Checker approves it (MDG-007).
        </Callout>
      )}
      <Panel title="Day Set">
        <div className="mdg-form mdg-form--4 mdg-pad mdg-pad--b">
          <TextField label="Day Set" value={`${mdEntityName(ds.entity)} / ${dmy(ds.date)} / ${ds.cls}`} disabled readOnly />
          <TextField label="Submitted by" value={ds.maker ? `${ds.maker} at ${ds.submittedAt.slice(11, 16)}` : '—'} disabled readOnly />
          <TextField label="Status" value={ds.status} disabled readOnly />
          <TextField label="Checker Comment" value={pending ? comment : ds.comment || '—'} disabled={!pending || own} onChange={(e) => setComment(e.target.value)} />
        </div>
      </Panel>
      <div className="mdg-two">
        <Panel title="Checks">
          <ul className="mdg-checks mdg-pad mdg-pad--b">
            {checks.map((c) => {
              const I = ICON[c.state];
              return (
                <li key={c.text} className={`is-${c.state}`}>
                  <I size={14} />
                  {c.text}
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Summary by Group">
          <PlainTable columns={['Group', 'Values', 'Overrides', 'Fallbacks', 'Warnings']} rows={summaryByGroup(ds).map((g) => [g.group, g.values, g.overrides, g.fallbacks, g.warnings])} />
        </Panel>
      </div>
      <Panel title={`Published Versions for ${dmy(ds.date)}`}>
        <PlainTable
          columns={['Version', 'Class', 'Published', 'By', 'Reason', 'Status']}
          rows={[...versions.map((v) => [v.no, v.cls, v.at.slice(11, 16), v.by, v.reason, <Pill key="s" s={v.status} />]), ...(pending ? [['V1', ds.cls, '—', '—', 'Daily sign-off', <Pill key="p" s="Pending Approval" />]] : [])]}
        />
      </Panel>
      <Modal
        open={rejecting}
        size="md"
        title="Return the day set to the maker?"
        onClose={() => setRejecting(false)}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setRejecting(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              block={false}
              onClick={() => {
                const res = rejectDaySet(ds.id, comment);
                setRejecting(false);
                if (!res.ok) return setErr(res.error);
                return toast(res.message);
              }}
            >
              Reject
            </Button>
          </>
        }
      >
        <TextAreaField label="Checker Comment" required rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
      </Modal>
    </div>
  );
}

/* ---------- a request waiting for the checker: override, link code, correction, history load ---------- */
export function RequestPage() {
  const { id } = useParams();
  const s = useMd();
  const toast = useToast();
  const [note, setNote] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [err, setErr] = useState(null);
  const q = s.requests.find((r) => r.id === id);
  const back = `${MDG_BASE}?tab=${q?.kind === 'correction' ? 'history' : 'workbench'}`;
  if (!q)
    return (
      <div className="prd-page">
        <PageHeader backTo={back} title="Request" />
        <Panel>
          <EmptyState title="Request not found" />
        </Panel>
      </div>
    );
  const own = q.by === ME();
  const waiting = q.status === 'Waiting';
  const decide = (yes) => {
    const res = decideRequest(q.id, yes, note);
    if (!res.ok) return setErr(res.error);
    setRejecting(false);
    return toast(res.message);
  };
  const facts = {
    override: () => [
      ['Item / Date', `${q.item} / ${dmy(q.date)}`],
      ['Value / Move', `${fmtVal(q.value, q.item)} / ${pctText(q.move)} (limit ${q.limit ?? '2.00%'})`],
      ['Override Action', q.action],
      ['Replacement Value', q.replacement === '' ? '—' : fmtVal(q.replacement, q.item)],
      ['Reason Code', q.reasonCode],
      ['Approver Route', q.route],
      ['Evidence', q.evidence, { wide: true }],
    ],
    link: () => [
      ['Source / Code', `${q.source} / ${q.code}`],
      ['Value / Received', `${fmtVal(q.value, q.item)} / ${dmy(q.date)} 17:09`],
      ['Link to Item', q.item],
      ['Vendor Field / Side', `${q.field} / ${q.side}`],
      ['Replaces Old Code', q.replaces || 'None'],
      ['Reason', q.reason, { wide: true }],
    ],
    correction: () => [
      ['Item / Date / Version', `${q.item} / ${dmy(q.date)} / ${q.version}`],
      ['Published Value', fmtVal(q.value, q.item)],
      ['Corrected Value', fmtVal(q.corrected, q.item)],
      ['Reason Code', q.reasonCode],
      ['Downstream Action', q.action],
      ['Evidence', q.evidence, { wide: true }],
    ],
    history: () => [
      ['Source', q.source],
      ['Date Range', `${dmy(q.from)} – ${dmy(q.to)}`],
      ['File', q.file],
      ['Lines', `${q.lines.toLocaleString('en-US')} (hard checks passed)`],
    ],
  }[q.kind]();
  return (
    <div className="prd-page mdg-page">
      <PageHeader
        backTo={back}
        title={
          <span className="page-header__title-combo">
            {`${REQUEST_KIND[q.kind]} request ${q.id}`} <Pill s={q.status} />
          </span>
        }
        actions={
          waiting && (
            <div className="country-actions">
              <Button variant="neutral" block={false} className="btn--sm btn--sm-danger" disabled={own} onClick={() => setRejecting(true)}>
                Reject
              </Button>
              <Button block={false} className="btn--sm" disabled={own} title={own ? 'You made this change and cannot approve it (MDG-007)' : undefined} onClick={() => decide(true)}>
                <Check size={14} />
                Approve
              </Button>
            </div>
          )
        }
      />
      {err && (
        <Callout tone="danger" title="Not done">
          {err}
        </Callout>
      )}
      {own && waiting && (
        <Callout tone="info" title="Waiting for another user">
          You asked for this, so another Market Data Checker approves it (MDG-007).
        </Callout>
      )}
      {!waiting && (
        <Callout tone={q.status === 'Approved' ? 'success' : 'warning'} title={`${q.status} by ${q.decidedBy}`}>
          {q.note || (q.status === 'Approved' ? 'Done.' : '')}
        </Callout>
      )}
      <Panel title={`Requested by ${q.by} at ${q.at.slice(11, 16)}`}>
        <FieldGrid fields={facts} />
      </Panel>
      {q.kind === 'correction' && (
        <Panel title="Impact">
          <PlainTable columns={['Consumer', 'Run or record', 'Effect']} rows={q.impact} />
        </Panel>
      )}
      <Modal
        open={rejecting}
        size="md"
        title={`Reject ${q.id}?`}
        onClose={() => setRejecting(false)}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setRejecting(false)}>
              Cancel
            </Button>
            <Button variant="danger" block={false} onClick={() => decide(false)}>
              Reject
            </Button>
          </>
        }
      >
        <TextAreaField label="Reason" required rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </Modal>
    </div>
  );
}

/* ---------- addresses under /configuration/market-risks/* ---------- */
const record = (path, family) => [<Route key={`${path}-new`} path={`${path}/new`} element={<ProductNewPage family={family} />} />, <Route key={`${path}-view`} path={`${path}/:id`} element={<ProductViewPage family={family} />} />];
export default function MarketRiskRoutes() {
  return (
    <Routes>
      <Route index element={<Navigate to={MARKET_RISK_SECTIONS[0].seg} replace />} />
      <Route path="market-data-governance" element={<MdgPage />} />
      {record('market-data-governance/items', 'mdItem')}
      {record('market-data-governance/sources', 'mdSource')}
      {record('market-data-governance/settings', 'mdSettings')}
      {record('market-data-governance/templates', 'mdTemplate')}
      <Route path="market-data-governance/sign-off/:id" element={<SignOffPage />} />
      <Route path="market-data-governance/requests/:id" element={<RequestPage />} />
      <Route path="yield-curves-and-pricing" element={<YcPage />} />
      {record('yield-curves-and-pricing/curves', 'ycCurve')}
      {record('yield-curves-and-pricing/pricing', 'ycPricing')}
      <Route path="revaluation" element={<RvPage />} />
      {/* New opens from a menu of the product categories (16 Dec 2026) */}
      <Route path="revaluation/settings/new" element={<RvSettingsNewPage />} />
      <Route path="revaluation/settings/:id" element={<ProductViewPage family="rvSettings" />} />
      <Route path="*" element={<PlaceholderPage />} />
    </Routes>
  );
}
