import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCheck, CircleCheck, Download, Eye, RefreshCw } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Callout from '../components/Callout.jsx';
import Modal from '../components/Modal.jsx';
import Drawer from '../components/Drawer.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { RadioGroup } from '../components/ProductFields.jsx';
import { FieldGrid } from '../components/DetailSection.jsx';
import { PlainTable } from '../components/RecordTabs.jsx';
import ValuationView, { RvPill, money } from '../components/ValuationView.jsx';
import { FxLevelsHistory, RunFlow } from '../components/RevalSettingsView.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useToast } from '../components/Toast.jsx';
import { downloadExcel } from '../utils/csv.js';
import { dealPath } from '../config/dealProducts.js';
import { RV_TABS } from '../config/marketRisk.js';
import { BUSINESS_DATE, dmy, mdEntityName, useMd } from '../data/marketData/ops.js';
import { useYc } from '../data/yieldCurves/ops.js';
import { rvSettingsDef } from '../data/revaluation/defs.js';
import { FLAGGED, ST } from '../data/revaluation/engine.js';
import { accept, daysOnLastValue, escalated, fixOf, foreignIds, inputCheck, inputsNow, postedOf, postedText, rerun, rowsOn, runOn, rvState, summaryOn, tilesOn, useRv } from '../data/revaluation/ops.js';
import { ProductList } from './ProductPages.jsx';
import './CountryPages.css';
import './Products.css';
import './MarketData.css';
import './Revaluation.css';

/*
 * Configuration › Market Risks › Revaluation (EGORA-BRD-REV-001 v0.3): the Revaluation Monitor with two small tabs —
 * Run (SCR-01A, with SCR-01B Rerun Revaluation and Accept) and Settings (SCR-01C). SCR-02 Valuation is the Revaluation
 * tab of every deal's page (components/ValuationView.jsx).
 */

// the settings view: the run as a flow and FX, levels and history as tiles, instead of the usual boxes (the form is unchanged)
rvSettingsDef.viewTabs = (r, tabs) =>
  tabs.map((t) =>
    t.id === 'settings'
      ? {
          ...t,
          sections: [
            { title: 'Run', meta: `${r.v.trigger} · latest ${r.v.latestStart}`, node: <RunFlow v={r.v} /> },
            { title: 'FX Revaluation, Levels and History', meta: `${r.v.fxReval} · ${r.v.fxRate} · ${r.v.manualLevel} · ${r.v.history} years`, node: <FxLevelsHistory v={r.v} /> },
          ],
        }
      : t
  );

export function RvPage() {
  const [params, setParams] = useSearchParams();
  const tab = RV_TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'run';
  return (
    <div className="prd-page mdg-page">
      <PageHeader title="Revaluation Monitor" />
      <Panel className="tabs-track mdg-track">
        <Tabs label="Revaluation Monitor" value={tab} onChange={(t) => setParams(t === 'run' ? {} : { tab: t }, { replace: true })} tabs={RV_TABS} />
      </Panel>
      {tab === 'run' && <RunTab />}
      {tab === 'settings' && (
        <Panel>
          <ProductList key="rv-settings" def={rvSettingsDef} newButton />
        </Panel>
      )}
    </div>
  );
}

const matches = (r, q) => {
  if (!q) return true;
  const i = r.item;
  return `${i.label} ${i.ref} ${i.isin ?? ''} ${i.book} ${i.product} ${i.deals.map((d) => d.ref).join(' ')}`.toLowerCase().includes(q);
};
const levelCell = (snap) => snap.level;
const ifrsCell = (snap) => {
  const p = postedOf(snap, 'IFRS');
  return `${money(p.amount)} (${p.where})`;
};

/* ---------- SCR-01A Run ---------- */
function RunTab() {
  useRv();
  useYc();
  const md = useMd();
  const toast = useToast();
  const navigate = useNavigate();
  const [f, setF] = useState({ date: BUSINESS_DATE, entity: md.entity, show: 'Needs action', q: '', status: ALL });
  const [sel, setSel] = useState(null);
  const [ticked, setTicked] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState(null);
  const run = runOn(f.date);
  const today = f.date === BUSINESS_DATE;
  const all = rowsOn(f.date);
  const q = f.q.trim().toLowerCase();
  const rows = useMemo(() => all.filter((r) => (f.status !== ALL ? r.status === f.status : f.show === 'All' || FLAGGED.includes(r.status) || r.status === ST.rejected) && matches(r, q)), [all, f.status, f.show, q]);
  const row = all.find((r) => r.id === sel) ?? null;
  const tickedRows = all.filter((r) => ticked.includes(r.id));
  const targets = tickedRows.length ? tickedRows : row ? [row] : [];
  const canRerun = today && targets.every((r) => r.status !== ST.valued);
  const canAccept = today && targets.length > 0 && targets.every((r) => FLAGGED.includes(r.status));
  const tiles = tilesOn(f.date);
  const summary = summaryOn(f.date);
  const correction = today ? rvState().correction : null;
  const allMode = f.show === 'All' || f.status === ST.valued || f.status === ST.accepted;
  const put = (k) => (e) => {
    setF((x) => ({ ...x, [k]: e.target.value, ...(k === 'show' ? { status: ALL } : {}) }));
    if (k === 'date') (setSel(null), setTicked([]));
  };
  const done = (res, after) => {
    if (!res.ok) return setError(res.error);
    setError(null);
    toast(res.message);
    setTicked([]);
    return after?.();
  };
  const tile = (label, value, status, tone) => (
    <button type="button" className={`mdg-tile${tone ? ` is-${tone}` : ''}${f.status === status && status ? ' is-on' : ''}`} onClick={() => status && setF((x) => ({ ...x, status: x.status === status ? ALL : status }))}>
      <small>{label}</small>
      <b>{value.toLocaleString('en-US')}</b>
    </button>
  );
  const viewDeal = (r) => {
    if (r.item.app) return navigate(`${dealPath(r.item.app)}?tab=Revaluation`);
    if (r.item.kind === 'sec') return setDialog({ kind: 'pick', row: r });
    return setDialog({ kind: 'view', itemId: r.id });
  };
  const exportIt = () =>
    downloadExcel(
      `revaluation-${f.date}.xls`,
      [
        ['Item', (r) => r.item.label],
        ['Type', (r) => r.item.product],
        ['Book / Measurement', (r) => `${r.item.book} / ${r.item.kind === 'fx' ? 'FVTPL' : r.item.measurement}`],
        ['Fair Value (NGN)', (r) => r.snap.fvBase],
        ['Level', (r) => r.snap.level],
        ['IFRS Posted (NGN)', (r) => ifrsCell(r.snap)],
        ['Management Posted (NGN)', (r) => postedOf(r.snap, 'Management').amount],
        ['Journal', (r) => r.snap.journal],
        ['Problem', (r) => r.snap.problem],
        ['Fix', (r) => fixOf(r)],
        ['Status', (r) => r.status],
      ].map(([header, value]) => ({ header, value })),
      rows,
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
        disabled={!today || r.status === ST.valued}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setTicked((t) => (e.target.checked ? [...t, r.id] : t.filter((x) => x !== r.id)))}
      />
    ),
  };
  const itemCol = { key: 'item', header: 'Item', sortable: true, sortValue: (r) => r.item.label, render: (r) => <b className="prd-strong">{r.item.label}</b> };
  const statusCol = { key: 'status', header: 'Status', sortable: true, sortValue: (r) => r.status, render: (r) => <RvPill s={r.status} /> };
  const actionColumns = [
    tick,
    itemCol,
    { key: 'book', header: 'Product / Book', render: (r) => `${r.item.product} / ${r.item.book}` },
    { key: 'value', header: 'Value (NGN)', align: 'right', sortable: true, sortValue: (r) => r.snap.fvBase, render: (r) => <span className="num">{money(r.snap.fvBase)}</span> },
    { key: 'level', header: 'Level', render: (r) => levelCell(r.snap) },
    { key: 'problem', header: 'Problem', wrap: true, width: '26%', render: (r) => <span className="ycp-wrap">{r.snap.problem || '—'}</span> },
    { key: 'fix', header: 'Fix', wrap: true, width: '24%', render: (r) => <span className="ycp-wrap">{fixOf(r)}</span> },
    statusCol,
  ];
  const allColumns = [
    tick,
    itemCol,
    { key: 'type', header: 'Type', render: (r) => r.item.product },
    { key: 'book', header: 'Book / Measurement', render: (r) => `${r.item.book} / ${r.item.kind === 'fx' ? 'FVTPL' : r.item.measurement}` },
    { key: 'fv', header: 'Fair Value (NGN)', align: 'right', sortable: true, sortValue: (r) => r.snap.fvBase, render: (r) => <span className="num">{money(r.snap.fvBase)}</span> },
    { key: 'level', header: 'Level', render: (r) => levelCell(r.snap) },
    { key: 'ifrs', header: 'IFRS Posted (NGN)', align: 'right', sortable: true, sortValue: (r) => postedOf(r.snap, 'IFRS').amount, render: (r) => <span className="num">{ifrsCell(r.snap)}</span> },
    { key: 'mgmt', header: 'Management Posted (NGN)', align: 'right', sortable: true, sortValue: (r) => postedOf(r.snap, 'Management').amount, render: (r) => <span className="num">{money(postedOf(r.snap, 'Management').amount)}</span> },
    { key: 'journal', header: 'Journal', render: (r) => <span className="prd-mono">{r.snap.journal}</span> },
    statusCol,
  ];

  return (
    <>
      <Panel className="mdg-wb">
        <div className="mdg-toolbar" role="toolbar" aria-label="Revaluation actions">
          <Button variant="neutral" block={false} className="btn--sm mdg-tool" disabled={!canRerun} onClick={() => setDialog({ kind: 'rerun', ids: targets.map((r) => r.id) })}>
            <RefreshCw size={14} />
            Rerun
          </Button>
          <Button variant="neutral" block={false} className="btn--sm mdg-tool" disabled={!canAccept} onClick={() => setDialog({ kind: 'accept', rows: targets })}>
            <CheckCheck size={14} />
            Accept
          </Button>
          <Button variant="neutral" block={false} className="btn--sm mdg-tool" disabled={!row} onClick={() => viewDeal(row)}>
            <Eye size={14} />
            View Deal
          </Button>
          <Button variant="neutral" block={false} className="btn--sm mdg-tool" onClick={exportIt}>
            <Download size={14} />
            Export
          </Button>
        </div>
        <div className="mdg-filters">
          <TextField label="Run Date" type="date" required value={f.date} max={BUSINESS_DATE} onChange={put('date')} />
          <SelectField label="Legal Entity" required value={f.entity} options={[{ value: md.entity, label: mdEntityName(md.entity) }]} onChange={put('entity')} />
          <SelectField label="Show" required value={f.show} options={['Needs action', 'All']} onChange={put('show')} />
          <TextField label="Search" placeholder="Deal, ISIN or book" maxLength={40} value={f.q} onChange={put('q')} />
        </div>
        {error && (
          <Callout tone="danger" title="Not done">
            {error}
          </Callout>
        )}
        {correction && (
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
        {run && (
          <div className="mdg-tiles rv-tiles">
            <div className="mdg-tile rv-tile--run">
              <small>Run {run.id}</small>
              <b>
                {run.status} {run.completedAt}
              </b>
            </div>
            {tile('Items', tiles.items)}
            {tile('Valued', tiles.valued, ST.valued, 'green')}
            {tile('Last value kept', tiles.last, ST.last, tiles.last ? 'amber' : '')}
            {tile('Previous curve', tiles.prev, ST.prev, tiles.prev ? 'amber' : '')}
            {tile('Posting rejected', tiles.rejected, ST.rejected, tiles.rejected ? 'red' : '')}
            {tile('Accepted', tiles.accepted, ST.accepted, 'blue')}
          </div>
        )}
      </Panel>
      {!run ? (
        <Panel>
          <EmptyState title={`No revaluation run for ${dmy(f.date)}`} description="The monitor keeps today's run and the four business days before it." />
        </Panel>
      ) : (
        <>
          <Panel
            title="Run Summary"
            actions={
              <span className="rv-steps">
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
            }
          >
            <div className="rv-summary">
              <PlainTable
                numeric={[2, 3, 4, 5, 6, 7, 8]}
                columns={['Revaluation Type', 'Revalued Per', 'Items', 'Valued', 'Flagged', 'Postings', 'IFRS P&L (NGN)', 'IFRS OCI (NGN)', 'Management P&L (NGN)', 'Status']}
                rows={summary.map((s) => [s.label, s.per, s.items.toLocaleString('en-US'), s.valued.toLocaleString('en-US'), s.flagged, s.postings.toLocaleString('en-US'), money(s.ifrsPl), money(s.ifrsOci), money(s.mgmtPl), <StatusPill key="s" tone={s.flagged || s.rejected ? 'amber' : 'green'} label={s.status} />])}
              />
            </div>
          </Panel>
          <Panel title={allMode ? 'All Items' : 'Items Needing Action'} count={rows.length}>
            <DataTable
              rows={rows}
              pageSize={100}
              pageSizes={[100]}
              onRowClick={(r) => setSel(r.id)}
              rowClass={(r) => (r.id === sel ? 'is-selected' : undefined)}
              empty={<EmptyState icon={CheckCheck} title={allMode || f.q ? 'No items match' : 'Nothing needs action'} description={allMode || f.q ? undefined : 'Every item was valued and posted. Set Show to All to see them.'} />}
              columns={allMode ? allColumns : actionColumns}
            />
          </Panel>
          <Panel title="Selected Item: Detail">
            <div className="mdg-pad mdg-pad--b">
              {row ? (
                <FieldGrid
                  columns={2}
                  fields={[
                    ['Valued With', row.snap.inputs],
                    ['Posted', postedText(row.item, row.snap)],
                    ...(row.snap.flags.lastValue ? [['On Last Value', `${daysOnLastValue(row.snap)} business days since ${dmy(row.snap.flags.lastValue)}; ${escalated(row.snap) ? 'escalated to the Market Data Owner and Finance (REV-012)' : `escalates after ${rvState().settings.escalate}`}`]] : []),
                    ...(row.accepted ? [['Accepted', `${row.accepted.by} at ${row.accepted.at.slice(11, 16)}: ${row.accepted.reason}`]] : []),
                  ]}
                />
              ) : (
                <p className="mdg-none">Pick an item to see the inputs it was valued with and what it posted.</p>
              )}
            </div>
          </Panel>
        </>
      )}
      {dialog?.kind === 'rerun' && <RerunDialog ids={dialog.ids} reason={dialog.reason} run={run} close={() => setDialog(null)} done={done} />}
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
              else setDialog({ kind: 'view', itemId: dialog.row.id, dealRef: d.ref });
            }}
          />
        </Modal>
      )}
      <Drawer open={dialog?.kind === 'view'} onClose={() => setDialog(null)} className="rv-drawer" title={dialog?.kind === 'view' ? (dialog.dealRef ?? rvState().items.find((i) => i.id === dialog.itemId)?.label) : ''} subtitle="Valuation">
        {dialog?.kind === 'view' && <ValuationView key={`${dialog.itemId}-${dialog.dealRef ?? ''}`} itemId={dialog.itemId} dealRef={dialog.dealRef} />}
      </Drawer>
    </>
  );
}

/* ---------- SCR-01B Rerun Revaluation ---------- */
function RerunDialog({ ids, reason: given, run, close, done }) {
  useYc();
  useMd();
  const [scope, setScope] = useState(ids.length ? 'selected' : 'whole');
  const chosen = scope === 'selected' ? ids : null;
  const nibor = ids.some((id) => rvState().items.find((i) => i.id === id)?.curves.includes('NGN.NIBOR.3M.PROJ'));
  const [reason, setReason] = useState(given ?? (nibor ? 'NIBOR curve rebuilt after 6M rate was linked' : 'Market data corrected and approved'));
  const check = useMemo(() => inputCheck(chosen), [chosen]);
  const inputs = useMemo(() => inputsNow(chosen), [chosen]);
  return (
    <Modal
      open
      size="md"
      title="Rerun Revaluation"
      onClose={close}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button block={false} onClick={() => done(rerun(chosen, reason), close)}>
            <RefreshCw size={14} />
            Rerun
          </Button>
        </>
      }
    >
      <div className="mdg-form">
        <TextField label="Run / Date" value={`${run.id} / ${dmy(run.date)}`} disabled readOnly />
        <RadioGroup
          label="Scope"
          required
          value={scope}
          onChange={setScope}
          options={[
            ...(ids.length ? [{ value: 'selected', label: `Selected deals (${ids.length})` }] : []),
            { value: 'whole', label: 'Whole run' },
          ]}
        />
        <div className="rv-wide">
          <TextField label="Inputs Now Available" value={inputs} disabled readOnly />
        </div>
        <div className="field rv-wide">
          <span className="field__label">Input Check</span>
          <span className="mdg-checkres">
            <StatusPill tone={check.ok ? 'green' : 'amber'} label={check.text} />
          </span>
        </div>
        <TextField label="Postings" value="Reverse the earlier adjustments and post the new ones" disabled readOnly />
        <TextField label="Reason" required maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <Callout tone="warning">A rerun creates a new snapshot version for each deal; earlier snapshots are kept. Closed accounting periods are not reopened: differences post in the open period.</Callout>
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
                ),
                close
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
