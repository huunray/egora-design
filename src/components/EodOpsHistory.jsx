import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, Copy, Download, FileSpreadsheet, FileText, GanttChart, Lock, SearchX, ShieldCheck, ZoomIn, ZoomOut } from 'lucide-react';
import Panel from './Panel.jsx';
import Tabs from './Tabs.jsx';
import Menu from './Menu.jsx';
import Drawer from './Drawer.jsx';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import IconButton from './IconButton.jsx';
import DataTable from './DataTable.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL } from './FilterSelect.jsx';
import EmptyState from './EmptyState.jsx';
import { useToast } from './Toast.jsx';
import { ExceptionDrawer, Tone } from './EodOpsShared.jsx';
import { BUSINESS_DATE, RUN_TYPE_LABEL, dur, fmtDate, hhmm, hhmmss, previewStages, scheduleFor, useOps } from '../data/eodOps.js';
import { downloadCsv } from '../utils/csv.js';

const RECOVERY_TONE = { 'Straight-through': 'green', 'Scoped retry': 'blue', 'Recovery required': 'amber', 'Waiver / override': 'purple' };
const OUTCOME_TONE = { Success: 'green', 'Partial Success': 'blue', 'Partial Failure': 'amber', Overridden: 'purple', Failed: 'red', Blocked: 'red' };
const daysAgo = (iso) => Math.round((new Date(`${BUSINESS_DATE}T00:00:00`) - new Date(`${iso}T00:00:00`)) / 86400000);
const monthKey = (iso) => iso.slice(0, 7);
const monthLabel = (k) => new Date(`${k}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const inRange = (iso, range) => range === ALL || (range === '7' ? daysAgo(iso) <= 7 : range === '30' ? daysAgo(iso) <= 30 : monthKey(iso) === range);

function printTable(title, columns, rows) {
  const w = window.open('', '_blank');
  if (!w) return false;
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>body{font:12px system-ui,sans-serif;margin:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #dcdae2;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f3f2f6}</style></head><body><h1>${title}</h1><table><tr>${columns.map((c) => `<th>${c.header}</th>`).join('')}</tr>${rows.map((r) => `<tr>${columns.map((c) => `<td>${esc(c.value(r))}</td>`).join('')}</tr>`).join('')}</table></body></html>`);
  w.document.close();
  w.print();
  return true;
}

const RUN_EXPORT = [
  { header: 'Run ID', value: (r) => r.runId },
  { header: 'Business date', value: (r) => r.businessDate },
  { header: 'Run type', value: (r) => RUN_TYPE_LABEL[r.runType] },
  { header: 'Status', value: (r) => r.status },
  { header: 'Duration', value: (r) => dur(r.duration) },
  { header: 'Jobs', value: (r) => `${r.jobs.successful} successful · ${r.jobs.failed} failed · ${r.jobs.blocked} blocked` },
  { header: 'Executed by', value: (r) => r.executedBy },
  { header: 'Recovery', value: (r) => r.recovery.type },
  { header: 'Signed off by', value: (r) => r.signedOffBy },
];
const AUDIT_EXPORT = [
  { header: 'Audit ID', value: (a) => a.id },
  { header: 'Title', value: (a) => a.title },
  { header: 'Action type', value: (a) => a.actionType },
  { header: 'Outcome', value: (a) => a.outcome },
  { header: 'Timestamp', value: (a) => a.timestamp },
  { header: 'Initiated by', value: (a) => a.initiatedBy },
  { header: 'Role', value: (a) => a.role },
  { header: 'Scope', value: (a) => a.scope },
  { header: 'Execution ID', value: (a) => a.executionId },
  { header: 'SHA-256', value: (a) => a.signature.sha256 },
];

export default function EodOpsHistory() {
  const { history, audit } = useOps();
  const toast = useToast();
  const [tab, setTab] = useState('runs');
  const [auditSearch, setAuditSearch] = useState('');
  const [excId, setExcId] = useState(null);
  const runsRef = useRef([]);
  const auditRef = useRef([]);

  const exportCsv = () => {
    if (tab === 'runs') {
      downloadCsv('eod-execution-history.csv', RUN_EXPORT, runsRef.current);
      toast(`Exported ${runsRef.current.length} runs to CSV.`);
    } else {
      downloadCsv('eod-audit-history.csv', AUDIT_EXPORT, auditRef.current);
      toast(`Exported ${auditRef.current.length} audit records to CSV.`);
    }
  };
  const exportPdf = () => {
    const ok = tab === 'runs' ? printTable('EOD Execution History', RUN_EXPORT, runsRef.current) : printTable('EOD Audit History', AUDIT_EXPORT, auditRef.current);
    if (!ok) toast('Allow pop-ups to export a PDF.', { tone: 'warning' });
  };

  return (
    <Panel
      title="History & Audit"
      actions={
        <Menu
          label="Export"
          triggerClassName="icon-btn icon-btn--outline"
          trigger={<Download size={17} />}
          items={[
            { label: 'Export CSV', icon: FileSpreadsheet, onClick: exportCsv },
            { label: tab === 'runs' ? 'Export PDF' : 'Audit PDF', icon: FileText, onClick: exportPdf },
          ]}
        />
      }
    >
      <div className="ops-panel-tabs">
        <Tabs
          label="History"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'runs', label: 'Execution History', count: history.length },
            { value: 'audit', label: 'Audit History', count: audit.length },
          ]}
        />
      </div>
      {tab === 'runs' ? (
        <RunsTab
          rowsRef={runsRef}
          onAudit={(ref) => {
            setAuditSearch(ref);
            setTab('audit');
          }}
          onException={setExcId}
        />
      ) : (
        <AuditTab rowsRef={auditRef} initialSearch={auditSearch} onException={setExcId} />
      )}
      <ExceptionDrawer excId={excId} onClose={() => setExcId(null)} onRerun={() => {}} />
    </Panel>
  );
}

/* ---------- execution history ---------- */

function RunsTab({ rowsRef, onAudit, onException }) {
  const { history } = useOps();
  const [q, setQ] = useState('');
  const [range, setRange] = useState(ALL);
  const [type, setType] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [recovery, setRecovery] = useState(ALL);
  const [openId, setOpenId] = useState(null);
  const [timelineOf, setTimelineOf] = useState(null);
  const months = [...new Set(history.map((h) => monthKey(h.businessDate)))];
  const needle = q.trim().toLowerCase();
  const rows = history.filter(
    (h) =>
      inRange(h.businessDate, range) &&
      (type === ALL || h.runType === type) &&
      (status === ALL || h.status === status) &&
      (recovery === ALL || h.recovery.type === recovery) &&
      (!needle || [h.runId, h.businessDate, fmtDate(h.businessDate), RUN_TYPE_LABEL[h.runType], h.executedBy, h.signedOffBy, h.recovery.reason, h.recovery.linkedException].some((v) => v?.toLowerCase().includes(needle)))
  );
  rowsRef.current = rows;
  const run = history.find((h) => h.runId === openId);
  const last = useRef(null);
  if (run) last.current = run;
  const r = run ?? last.current;

  const columns = [
    { key: 'businessDate', header: 'Business date', sortable: true, render: (h) => <span className="num">{fmtDate(h.businessDate)}</span> },
    { key: 'runType', header: 'Run type', sortable: true, render: (h) => RUN_TYPE_LABEL[h.runType] },
    { key: 'status', header: 'Status', sortable: true, render: (h) => <Tone tone={h.status === 'Completed' ? 'green' : h.status === 'Failed' ? 'red' : 'amber'}>{h.status}</Tone> },
    { key: 'duration', header: 'Duration', sortable: true, render: (h) => <span className="num">{dur(h.duration)}</span> },
    { key: 'jobs', header: 'Jobs outcome', render: (h) => `${h.jobs.successful} successful${h.jobs.failed ? ` · ${h.jobs.failed} failed` : ''}${h.jobs.blocked ? ` · ${h.jobs.blocked} blocked` : ''}` },
    { key: 'executedBy', header: 'Executed by', sortable: true },
    { key: 'recovery', header: 'Recovery', sortValue: (h) => h.recovery.type, sortable: true, render: (h) => <Tone tone={RECOVERY_TONE[h.recovery.type]}>{h.recovery.type}</Tone> },
    {
      key: 'actions',
      header: '',
      render: (h) => (
        <span onClick={(e) => e.stopPropagation()}>
          <button type="button" className="eod-link" onClick={() => setOpenId(h.runId)}>
            View Run <ArrowRight size={13} />
          </button>
        </span>
      ),
    },
  ];

  return (
    <>
      <p className="ops-tab-intro">Review historical batch execution outcomes, run durations, job pipeline completion rates, and recovery interventions across EOD, EOM, and EOY runs.</p>
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search execution ID, date, run type, executed by, notes…"
        filters={[
          { key: 'range', label: 'Date', value: range, options: [{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, ...months.map((m) => ({ value: m, label: monthLabel(m) }))], onChange: setRange },
          { key: 'type', label: 'Run type', value: type, options: [{ value: 'EOD', label: 'Standard EOD' }, { value: 'EOM', label: 'EOM Close' }, { value: 'EOY', label: 'EOY Close' }], onChange: setType },
          { key: 'status', label: 'Status', value: status, options: ['Completed', 'Partially Completed', 'Failed'], onChange: setStatus },
          { key: 'recovery', label: 'Recovery', value: recovery, options: ['Straight-through', 'Scoped retry', 'Recovery required', 'Waiver / override'], onChange: setRecovery },
        ]}
      />
      <p className="eod-count-line">
        Showing <b>{rows.length}</b> of <b>{history.length}</b> runs
      </p>
      <DataTable compact columns={columns} rows={rows} rowKey="runId" pageSize={10} onRowClick={(h) => setOpenId(h.runId)} rowClass={(h) => (h.runId === openId ? 'eod-row-open' : undefined)} empty={<EmptyState icon={SearchX} title="No runs match" description="Try a different search, or reset all filters." />} />

      <Drawer open={Boolean(run)} onClose={() => setOpenId(null)} title="Historical Run Detail" subtitle={r ? `${RUN_TYPE_LABEL[r.runType]} · ${fmtDate(r.businessDate)} · ${r.runId}` : ''}>
        {r && (
          <div className="ops-drawer">
            <section>
              <h3>Execution summary</h3>
              <dl className="eod-dl">
                <dt>Start</dt>
                <dd className="num">{hhmmss(r.start)}</dd>
                <dt>End</dt>
                <dd className="num">{r.end ? hhmmss(r.end) : 'Halted'}</dd>
                <dt>Duration</dt>
                <dd className="num">{dur(r.duration)}</dd>
                <dt>Jobs in pipeline</dt>
                <dd>{r.jobs.successful + r.jobs.failed + r.jobs.blocked}</dd>
              </dl>
            </section>
            <section>
              <h3>Pipeline outcome</h3>
              <div className="ops-outcome">
                <span className="is-ok">{r.jobs.successful} successful</span>
                <span className={r.jobs.failed ? 'is-bad' : undefined}>{r.jobs.failed} failed</span>
                <span className={r.jobs.blocked ? 'is-warn' : undefined}>{r.jobs.blocked} blocked</span>
              </div>
              <p className="ops-plain">{r.recovery.type === 'Straight-through' ? 'Every job completed in order with no failed deals.' : `Every job completed after ${r.recovery.type === 'Scoped retry' ? 'a scoped retry' : 'an authorised waiver / override'}.`}</p>
            </section>
            <section>
              <h3>Recovery</h3>
              {r.recovery.type === 'Straight-through' ? (
                <p className="ops-plain">Straight-through execution without manual intervention or recovery</p>
              ) : (
                <dl className="eod-dl">
                  <dt>Target</dt>
                  <dd>{r.recovery.target}</dd>
                  <dt>Action</dt>
                  <dd>{r.recovery.action}</dd>
                  <dt>Handled by</dt>
                  <dd>{r.recovery.handledBy}</dd>
                  <dt>Reason</dt>
                  <dd>{r.recovery.reason}</dd>
                  {r.recovery.linkedException && (
                    <>
                      <dt>Linked exception</dt>
                      <dd>
                        {r.recovery.linkedException}
                        <button type="button" className="eod-link" onClick={() => onException(r.recovery.linkedException)}>
                          Inspect Exception <ArrowRight size={13} />
                        </button>
                      </dd>
                    </>
                  )}
                </dl>
              )}
            </section>
            <section>
              <h3>Ownership & audit</h3>
              <dl className="eod-dl">
                <dt>Executed by</dt>
                <dd>{r.executedBy}</dd>
                <dt>Signed off by</dt>
                <dd>{r.signedOffBy}</dd>
                <dt>Audit reference</dt>
                <dd>
                  {r.auditReference}
                  <button
                    type="button"
                    className="eod-link"
                    onClick={() => {
                      setOpenId(null);
                      onAudit(r.runId);
                    }}
                  >
                    View Audit Ledger <ArrowRight size={13} />
                  </button>
                </dd>
              </dl>
            </section>
            <Button variant="outline" block={false} className="btn--sm" onClick={() => setTimelineOf(r)}>
              <GanttChart size={14} />
              View Execution Timeline
            </Button>
          </div>
        )}
      </Drawer>
      {timelineOf && <TimelineSnapshot run={timelineOf} onClose={() => setTimelineOf(null)} />}
    </>
  );
}

const ZOOMS = [0.75, 1, 1.25, 1.5, 1.75];

function TimelineSnapshot({ run, onClose }) {
  const [zoom, setZoom] = useState(1);
  const [pick, setPick] = useState(null);
  const jobs = useMemo(() => {
    if (run.jobTimeline) return run.jobTimeline.map((j) => ({ ...j, records: 1000 }));
    // earlier runs: the stages of the pipeline laid out by their expected durations, scaled to the run's duration
    const stages = previewStages(run.runType);
    const plan = {};
    const byId = Object.fromEntries(stages.map((s) => [s.id, s]));
    const f = (s) => plan[s.id] ?? (plan[s.id] = Math.max(30, ...s.deps.map((d) => (byId[d] ? f(byId[d]) : 0))) + s.expected);
    stages.forEach(f);
    const total = Math.max(...Object.values(plan));
    const k = run.duration / total;
    return stages.map((s) => ({ no: s.no, name: s.name, mode: s.mode, start: (plan[s.id] - s.expected) * k, end: plan[s.id] * k, records: 1000 }));
  }, [run]);
  const sla = scheduleFor(run.runType).cycle * 60;
  const span = Math.max(sla * 1.1, run.duration * 1.05);
  const pct = (s) => `${(s / span) * 100}%`;
  return (
    <Modal
      open
      onClose={onClose}
      title="Execution timeline"
      description={`${run.runId} · ${fmtDate(run.businessDate)} · ${RUN_TYPE_LABEL[run.runType]} · read-only snapshot`}
      icon={GanttChart}
      size="xl"
      actions={
        <Button variant="neutral" block={false} onClick={onClose}>
          Close Snapshot
        </Button>
      }
    >
      <div className="ops-snap__tools">
        <span>
          SLA benchmark {hhmm(run.start)} → {hhmm(run.start + sla)}
        </span>
        <div className="eod-zoom">
          <IconButton label="Zoom out" className="icon-btn--sm" disabled={zoom === ZOOMS[0]} onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) - 1])}>
            <ZoomOut size={16} />
          </IconButton>
          <span className="eod-zoom__value">{Math.round(zoom * 100)}%</span>
          <IconButton label="Zoom in" className="icon-btn--sm" disabled={zoom === ZOOMS.at(-1)} onClick={() => setZoom(ZOOMS[ZOOMS.indexOf(zoom) + 1])}>
            <ZoomIn size={16} />
          </IconButton>
        </div>
      </div>
      <div className="ops-snap">
        <div className="ops-snap__inner" style={{ width: `${zoom * 100}%` }}>
          <span className="ops-tl__sla" style={{ left: pct(sla) }}>
            <em>SLA</em>
          </span>
          {jobs.map((j) => (
            <div key={j.no} className="ops-snap__row">
              <span className="ops-snap__label">
                {j.no} {j.name}
              </span>
              <button type="button" className={`ops-tl__seg is-done${pick?.no === j.no ? ' is-picked' : ''}`} style={{ left: pct(j.start), width: pct(Math.max(5, j.end - j.start)) }} onClick={() => setPick(j)} title={`${j.no} ${j.name}`} />
            </div>
          ))}
        </div>
      </div>
      {pick && (
        <p className="ops-snap__pick">
          <b>
            {pick.no} {pick.name}
          </b>{' '}
          · {pick.mode === 'Parallel' ? 'Parallel group' : 'Linear group'} · {dur(pick.end - pick.start)} · {pick.records.toLocaleString()} records · started {hhmmss(run.start + pick.start)}
        </p>
      )}
    </Modal>
  );
}

/* ---------- audit history (immutable ledger) ---------- */

function AuditTab({ rowsRef, initialSearch, onException }) {
  const { audit } = useOps();
  const toast = useToast();
  const [q, setQ] = useState(initialSearch ?? '');
  const [range, setRange] = useState(ALL);
  const [type, setType] = useState(ALL);
  const [outcome, setOutcome] = useState(ALL);
  const [actor, setActor] = useState(ALL);
  const [openId, setOpenId] = useState(null);
  const [limit, setLimit] = useState(12);
  const months = [...new Set(audit.map((a) => monthKey(a.businessDate)))];
  const needle = q.trim().toLowerCase();
  const rows = audit.filter(
    (a) =>
      inRange(a.businessDate, range) &&
      (type === ALL || a.actionType === type) &&
      (outcome === ALL || a.outcome === outcome) &&
      (actor === ALL || a.role === actor) &&
      (!needle || [a.id, a.executionId, a.action, a.title, a.initiatedBy, a.role, a.scope, ...a.relatedRecords.map((x) => x.ref)].some((v) => v?.toLowerCase().includes(needle)))
  );
  rowsRef.current = rows;
  const rec = audit.find((a) => a.id === openId);
  const last = useRef(null);
  if (rec) last.current = rec;
  const a = rec ?? last.current;
  const copy = (text, what) => navigator.clipboard?.writeText(text).then(() => toast(`${what} copied`));

  return (
    <>
      <p className="ops-tab-intro">
        <Lock size={13} /> <b>Immutable · WORM compliant</b> — Review immutable records of operational actions, executions, recovery activity and approvals.
      </p>
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search audit ID, execution ID, action, actor, scope…"
        filters={[
          { key: 'range', label: 'Date', value: range, options: [{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, ...months.map((m) => ({ value: m, label: monthLabel(m) }))], onChange: setRange },
          { key: 'type', label: 'Action type', value: type, options: ['Execution', 'Recovery', 'Corrective Reprocessing', 'Approval', 'Override', 'Sign-off'], onChange: setType },
          { key: 'outcome', label: 'Outcome', value: outcome, options: ['Success', 'Partial Success', 'Partial Failure', 'Overridden', 'Failed', 'Blocked'], onChange: setOutcome },
          { key: 'actor', label: 'Actor / role', value: actor, options: ['Scheduler Daemon', 'Treasury Operations', 'Approver / Supervisor', 'Treasury Tech / Admin', 'Financial Control'], onChange: setActor },
        ]}
      />
      <p className="eod-count-line">
        Showing <b>{Math.min(limit, rows.length)}</b> of <b>{rows.length}</b> records
      </p>
      {rows.length === 0 ? (
        <EmptyState icon={SearchX} title="No audit records match" description="Try a different search, or reset the filters." />
      ) : (
        <ol className="ops-ledger">
          {rows.slice(0, limit).map((r) => (
            <li key={r.id}>
              <button type="button" className={`ops-ledger__card${r.id === openId ? ' is-open' : ''}`} onClick={() => setOpenId(r.id)}>
                <span className="ops-ledger__top">
                  <b>
                    {r.id} · {r.title}
                  </b>
                  <span className="ops-tag">{r.actionType}</span>
                  <Tone tone={OUTCOME_TONE[r.outcome] ?? 'slate'}>{r.outcome}</Tone>
                  <small className="num">{r.timestamp}</small>
                </span>
                <span className="ops-ledger__meta">
                  {r.initiatedBy} · {r.role} · {r.scope} · {r.executionId}
                </span>
                {r.parameters.summary.length > 0 && (
                  <span className="ops-ledger__params">
                    {r.parameters.summary.slice(0, 3).map(([k, v]) => (
                      <span key={k}>
                        {k}: <b>{v}</b>
                      </span>
                    ))}
                    {r.parameters.summary.length > 3 && <em>+{r.parameters.summary.length - 3} more</em>}
                  </span>
                )}
                {r.lineage.length > 0 && <span className="ops-ledger__lineage">{r.lineage.join('  ↓  ')}</span>}
              </button>
            </li>
          ))}
        </ol>
      )}
      {rows.length > limit && (
        <div className="ops-more">
          <Button variant="neutral" block={false} className="btn--sm" onClick={() => setLimit((l) => l + 12)}>
            Show more
          </Button>
        </div>
      )}

      <Drawer open={Boolean(rec)} onClose={() => setOpenId(null)} title={a ? a.title : ''} subtitle={a ? `${a.id} · Immutable Audit Record · WORM Certified` : ''}>
        {a && (
          <div className="ops-drawer">
            <div className="ops-drawer__status">
              <span className="ops-tag">{a.actionType}</span>
              <Tone tone={OUTCOME_TONE[a.outcome] ?? 'slate'}>{a.outcome}</Tone>
              <span className="num ops-muted-line">{a.timestamp}</span>
            </div>
            <section>
              <h3>Metadata</h3>
              <dl className="eod-dl">
                <dt>Initiated by</dt>
                <dd>{a.initiatedBy}</dd>
                <dt>Role</dt>
                <dd>{a.role}</dd>
                <dt>Scope</dt>
                <dd>{a.scope}</dd>
                <dt>Execution ID</dt>
                <dd className="num">{a.executionId}</dd>
                <dt>Authorised / co-signed by</dt>
                <dd>{a.approver ?? '—'}</dd>
                <dt>Override reason</dt>
                <dd>{a.overrideReason ?? '—'}</dd>
              </dl>
            </section>
            <section>
              <h3>Execution parameters</h3>
              <dl className="eod-dl">
                {a.parameters.summary.map(([k, v]) => (
                  <div key={k} className="ops-dl-row">
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="ops-json">
                <button type="button" className="eod-copy" aria-label="Copy JSON" onClick={() => copy(JSON.stringify(a.parameters.raw, null, 2), 'JSON')}>
                  <Copy size={13} />
                </button>
                <pre>{JSON.stringify(a.parameters.raw, null, 2)}</pre>
              </div>
            </section>
            {a.lineage.length > 0 && (
              <section>
                <h3>Lineage</h3>
                <ol className="ops-lineage">
                  {a.lineage.map((l, i) => (
                    <li key={l}>
                      <small>{['Root', 'Reprocessed', 'Certified'][i] ?? 'Step'}</small>
                      {l}
                      {i < a.lineage.length - 1 && <ArrowDown size={13} className="ops-lineage__arrow" />}
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {a.relatedRecords.length > 0 && (
              <section>
                <h3>Related records</h3>
                <ul className="ops-related">
                  {a.relatedRecords.map((x) => (
                    <li key={`${x.kind}-${x.ref}`}>
                      <span className="ops-tag">{x.kind}</span>
                      <span className="num">{x.ref}</span>
                      {x.kind === 'Exception' && (
                        <button type="button" className="eod-link" onClick={() => onException(x.ref)}>
                          Inspect Exception <ArrowRight size={13} />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section>
              <h3>Cryptographic evidence</h3>
              <dl className="eod-dl">
                <dt>Tamper-proof status</dt>
                <dd>
                  <ShieldCheck size={14} className="ops-ok-icon" />
                  {a.signature.algorithm} verified
                </dd>
                <dt>WORM block</dt>
                <dd className="num">{a.signature.wormBlock}</dd>
                <dt>SHA-256</dt>
                <dd>
                  <code className="ops-sha">{a.signature.sha256}</code>
                  <button type="button" className="eod-copy" aria-label="Copy fingerprint" onClick={() => copy(a.signature.sha256, 'Fingerprint')}>
                    <Copy size={13} />
                  </button>
                </dd>
              </dl>
            </section>
            <p className="ops-muted-line">
              <Lock size={12} /> Audit records can never be edited or deleted.
            </p>
          </div>
        )}
      </Drawer>
    </>
  );
}
