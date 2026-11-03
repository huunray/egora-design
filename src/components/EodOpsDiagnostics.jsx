import { useMemo, useState } from 'react';
import { Cpu, Gauge, Network, RefreshCw, Server, Shield } from 'lucide-react';
import Panel from './Panel.jsx';
import Tabs from './Tabs.jsx';
import Button from './Button.jsx';
import DataTable from './DataTable.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL } from './FilterSelect.jsx';
import EmptyState from './EmptyState.jsx';
import { LogList, StageStatus } from './EodOpsShared.jsx';
import { TOTAL_DEALS, dur, fmtDate, isIT, previewStages, refreshOps, stageHistory, useOps } from '../data/eodOps.js';

export default function EodOpsDiagnostics({ onLive }) {
  const { run, runType, role } = useOps();
  const [tab, setTab] = useState('all');
  const stages = useMemo(() => run?.stages ?? previewStages(runType), [run, runType]);
  if (!isIT(role)) return <Panel><EmptyState icon={Shield} title="System Diagnostics is for IT & Support" description="Switch to Treasury Tech / Admin to view it." /></Panel>;
  const running = stages.filter((s) => s.status === 'running').length;
  const threads = 8 + running * 2;
  const pending = run ? Math.max(0, TOTAL_DEALS - Math.round((stages.filter((s) => s.status === 'done').length / stages.length) * TOTAL_DEALS)) : 0;

  return (
    <>
      <Panel
        title="System Diagnostics"
        description={`Healthy · ${threads}/16 threads · IT & Support Console`}
        actions={
          <>
            <Button variant="neutral" block={false} className="btn--sm" onClick={refreshOps}>
              <RefreshCw size={14} />
              Refresh
            </Button>
            <Button variant="outline" block={false} className="btn--sm" onClick={onLive}>
              Back to Live
            </Button>
          </>
        }
      >
        <div className="ops-health-grid">
          <article>
            <Cpu size={16} />
            <small>Worker threads</small>
            <b>{threads} / 16</b>
            <p>
              {Math.round((threads / 16) * 100)}% load · {16 - threads} idle
            </p>
          </article>
          <article>
            <Gauge size={16} />
            <small>Cluster latency</small>
            <b>4 ms</b>
            <p>RPC round-trip</p>
          </article>
          <article>
            <Server size={16} />
            <small>Ingestion queue</small>
            <b>{pending} backlog</b>
            <p>{pending} pending deals</p>
          </article>
          <article>
            <Network size={16} />
            <small>Gateways</small>
            <b>Core Banking · SWIFT Alliance</b>
            <p>Connected · 12 ms / 28 ms · TLS 1.3</p>
          </article>
        </div>
        <div className="ops-panel-tabs">
          <Tabs
            label="Diagnostics"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'all', label: 'All diagnostics' },
              { value: 'jobs', label: 'Jobs table', count: stages.length },
              { value: 'logs', label: 'Full run logs', count: run?.logs.length ?? 0 },
              { value: 'history', label: '30-run stage history' },
            ]}
          />
        </div>
        {(tab === 'all' || tab === 'jobs') && <JobsTable stages={stages} />}
        {(tab === 'all' || tab === 'logs') && (
          <div className="ops-pad">
            {run?.logs.length ? <LogList lines={run.logs} filename={`${run.id}.log`} /> : <p className="ops-empty-line">No run logs yet · tonight’s run hasn’t started.</p>}
          </div>
        )}
        {(tab === 'all' || tab === 'history') && <StageHistory stages={stages} />}
      </Panel>
    </>
  );
}

function JobsTable({ stages }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(ALL);
  const map = { Completed: 'done', Attention: 'attention', Waiting: 'waiting' };
  const rows = stages
    .flatMap((s) => s.processors.map((p, i) => ({ id: `${s.id}-${p.id}`, job: `JOB-${s.no}-${i + 1}`, processor: p.name, stage: `${s.no} ${s.name}`, status: p.status, processed: p.processed, total: p.total, worker: `worker-${s.no}-${i + 1}`, threads: s.mode === 'Parallel' ? 2 : 1 })))
    .filter((r) => (status === ALL || r.status === map[status]) && (!q.trim() || `${r.job} ${r.processor}`.toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <>
      <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search jobs or processors…" filters={[{ key: 'status', label: 'Status', value: status, options: ['Completed', 'Attention', 'Waiting'], onChange: setStatus }]} />
      <DataTable
        compact
        pageSize={10}
        rows={rows}
        columns={[
          { key: 'job', header: 'Job ID', sortable: true, render: (r) => <b className="num">{r.job}</b> },
          { key: 'processor', header: 'Processor', sortable: true },
          { key: 'stage', header: 'Stage', sortable: true },
          { key: 'status', header: 'Status', render: (r) => <StageStatus status={r.status} /> },
          { key: 'processed', header: 'Processed / Total', align: 'right', render: (r) => <span className="num">{r.processed} / {r.total}</span> },
          { key: 'worker', header: 'Worker & threads', render: (r) => <span className="num">{r.worker} · {r.threads} thread{r.threads === 1 ? '' : 's'}</span> },
        ]}
        empty={<EmptyState icon={Cpu} title="No jobs match" description="Try a different search or status." />}
      />
    </>
  );
}

function StageHistory({ stages }) {
  const rows = useMemo(() => stageHistory(stages), [stages]);
  return (
    <div className="ops-hist">
      <h3>30-run stage history</h3>
      {rows.map((s) => {
        const max = Math.max(...s.runs.map((r) => r.duration));
        return (
          <div key={s.id} className="ops-hist__row">
            <span className="ops-hist__name">
              <b>
                {s.no} {s.name}
              </b>
              <small>
                {s.processors.map((p) => p.name).join(', ') || '—'} · SLA {dur(s.expected)}
              </small>
            </span>
            <span className="ops-hist__bars">
              {[...s.runs].reverse().map((r) => (
                <i key={r.run} className={`is-${r.flag}`} style={{ height: `${Math.max(12, (r.duration / max) * 100)}%` }} title={`Run #${r.run} · ${fmtDate(r.date)} · ${dur(r.duration)}${r.flag !== 'normal' ? ` · ${r.flag}` : ''}`} />
              ))}
            </span>
          </div>
        );
      })}
      <p className="ops-legend">
        <span className="is-done">Normal</span>
        <span className="is-warn">Spike</span>
        <span className="is-fast">Fast</span>
      </p>
    </div>
  );
}

