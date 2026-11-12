import { useRef, useState } from 'react';
import { ArrowDown, CheckCircle2, ChevronLeft, ChevronRight, Download, FileSpreadsheet, FileText, GitBranch, History, Layers, Quote, Rocket, SearchX, Tag } from 'lucide-react';
import Panel from './Panel.jsx';
import Menu from './Menu.jsx';
import Drawer from './Drawer.jsx';
import DataTable from './DataTable.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL } from './FilterSelect.jsx';
import EmptyState from './EmptyState.jsx';
import Button from './Button.jsx';
import { useToast } from './Toast.jsx';
import { useEod } from '../data/eodSetup.js';
import { downloadCsv } from '../utils/csv.js';
import { formatDateTime } from '../utils/format.js';

const PIPELINES = ['EOD', 'EOM', 'EOY', 'Shared'];
const AREAS = ['Stage', 'Processor', 'Dependency', 'Schedule', 'Pre-run check'];
const DATES = [
  { value: '0', label: 'Today' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];

const EXPORT_COLUMNS = [
  { header: 'Date', value: (h) => formatDateTime(h.at) },
  { header: 'Changed by', value: (h) => h.user.name },
  { header: 'Role', value: (h) => h.user.role },
  { header: 'Pipeline', value: (h) => h.pipeline },
  { header: 'Area', value: (h) => h.area },
  { header: 'Change', value: (h) => h.change },
  { header: 'Before', value: (h) => h.before },
  { header: 'After', value: (h) => h.after },
  { header: 'Reason', value: (h) => h.reason },
  { header: 'Approved by', value: (h) => h.approvedBy },
  { header: 'Version', value: (h) => h.version },
  { header: 'Published in', value: (h) => h.publishedIn },
];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');

function printPdf(rows) {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Processing Cycle Setup · Configuration history</title>
<style>body{font:12px system-ui,sans-serif;color:#1b1b1f;margin:24px}h1{font-size:16px;margin:0 0 12px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #dcdae2;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f3f2f6}</style></head>
<body><h1>Processing Cycle Setup · Configuration history</h1><table><tr>${EXPORT_COLUMNS.map((c) => `<th>${esc(c.header)}</th>`).join('')}</tr>${rows
    .map((r) => `<tr>${EXPORT_COLUMNS.map((c) => `<td>${esc(c.value(r))}</td>`).join('')}</tr>`)
    .join('')}</table></body></html>`);
  w.document.close();
  w.focus();
  w.print();
  return true;
}

export default function EodHistoryTab() {
  const { history } = useEod();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [pipeline, setPipeline] = useState(ALL);
  const [area, setArea] = useState(ALL);
  const [date, setDate] = useState(ALL);
  const [openId, setOpenId] = useState(null);

  const needle = q.trim().toLowerCase();
  const since = date === ALL ? null : (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - Number(date));
    return d;
  })();
  const rows = history.filter(
    (h) =>
      (!needle || [h.change, h.user.name, h.user.role, h.pipeline, h.version, h.area, h.approvedBy].some((t) => t?.toLowerCase().includes(needle))) &&
      (pipeline === ALL || h.pipeline === pipeline) &&
      (area === ALL || h.area === area || (area === 'Stage' && h.area === 'Release')) &&
      (!since || new Date(h.at) >= since)
  );
  const n = (x) => `${x} record${x === 1 ? '' : 's'}`;

  const columns = [
    {
      key: 'at',
      header: 'Date',
      sortable: true,
      render: (h) => {
        const [day, time] = formatDateTime(h.at).split(' · ');
        return (
          <span className="eod-two-line num">
            {day}
            <small>{time}</small>
          </span>
        );
      },
    },
    {
      key: 'user',
      header: 'Changed by',
      sortable: true,
      sortValue: (h) => h.user.name,
      render: (h) => (
        <span className="eod-person">
          <span className="eod-avatar">{h.user.initials}</span>
          <span className="eod-two-line">
            {h.user.name}
            <small>{h.user.role}</small>
          </span>
        </span>
      ),
    },
    { key: 'pipeline', header: 'Pipeline', sortable: true, render: (h) => <span className="code-link">{h.pipeline}</span> },
    { key: 'area', header: 'Area', sortable: true },
    { key: 'change', header: 'Change', wrap: true, render: (h) => <b className="eod-change">{h.change}</b> },
    { key: 'approvedBy', header: 'Approved by', sortable: true, render: (h) => (h.approvedBy === 'Not required' ? <span className="muted">Not required</span> : h.approvedBy) },
    { key: 'version', header: 'Version', sortable: true, render: (h) => (h.version === '—' ? <span className="muted">—</span> : <span className="num">{h.version}</span>) },
  ];

  return (
    <>
      <Panel title="Configuration history" count={history.length} description="Every change to EOD setup: who made it, what changed, and why. These records can't be edited or deleted.">
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search change, user, role, pipeline, version, area or approver…"
          filters={[
            { key: 'pipeline', label: 'Pipeline', value: pipeline, options: PIPELINES, onChange: setPipeline },
            { key: 'area', label: 'Area', value: area, options: AREAS, onChange: setArea },
            { key: 'date', label: 'Date', value: date, options: DATES, onChange: setDate },
          ]}
          actions={
            <Menu
              label="Export"
              triggerClassName="icon-btn icon-btn--outline"
              trigger={<Download size={17} />}
              items={[
                {
                  label: 'Export CSV',
                  icon: FileSpreadsheet,
                  disabled: rows.length === 0,
                  disabledReason: 'Nothing to export',
                  onClick: () => {
                    downloadCsv('eod-configuration-history.csv', EXPORT_COLUMNS, rows);
                    toast(`Exported ${n(rows.length)} to CSV.`);
                  },
                },
                {
                  label: 'Export PDF',
                  icon: FileText,
                  hint: 'A printable table',
                  disabled: rows.length === 0,
                  disabledReason: 'Nothing to export',
                  onClick: () => (printPdf(rows) ? toast(`Exported ${n(rows.length)} to PDF.`) : toast('Allow pop-ups to export a PDF.', { tone: 'warning' })),
                },
              ]}
            />
          }
        />
        <p className="eod-count-line">
          Showing <b>{rows.length}</b> of <b>{history.length}</b> records · Click any row to view full details
        </p>
        <DataTable
          compact
          columns={columns}
          rows={rows}
          pageSize={10}
          initialSort={{ key: 'at', dir: 'desc' }}
          onRowClick={(h) => setOpenId(h.id)}
          rowClass={(h) => (h.id === openId ? 'eod-row-open' : undefined)}
          empty={
            <EmptyState
              icon={rows.length === history.length ? History : SearchX}
              title="No configuration history matches your filters."
              action={
                <Button
                  variant="soft"
                  block={false}
                  onClick={() => {
                    setQ('');
                    setPipeline(ALL);
                    setArea(ALL);
                    setDate(ALL);
                  }}
                >
                  Reset all filters
                </Button>
              }
            />
          }
        />
      </Panel>

      <HistoryDrawer rows={rows} openId={openId} onOpen={setOpenId} />
    </>
  );
}

/* ---------- one change, in a slide-out panel (Newer / Older step through the filtered list) ---------- */

function HistoryDrawer({ rows, openId, onOpen }) {
  const ordered = [...rows].sort((a, b) => b.at.localeCompare(a.at));
  const index = ordered.findIndex((h) => h.id === openId);
  const h = ordered[index];
  // keep the last record on screen while the panel slides away
  const last = useRef(null);
  if (h) last.current = h;
  const r = h ?? last.current;
  const approved = r && r.approvedBy !== 'Not required';
  const noReason = !r?.reason || r.reason === 'No reason required';

  return (
    <Drawer
      open={Boolean(h)}
      onClose={() => onOpen(null)}
      title={r?.change ?? ''}
      subtitle={r ? formatDateTime(r.at) : ''}
      footer={
        <div className="eod-hd-foot">
          <div className="eod-hd-nav">
            <Button variant="neutral" block={false} className="btn--sm" disabled={index <= 0} onClick={() => onOpen(ordered[index - 1].id)}>
              <ChevronLeft size={14} />
              Newer
            </Button>
            <span className="eod-hd-pos">
              {index + 1} of {ordered.length}
            </span>
            <Button variant="neutral" block={false} className="btn--sm" disabled={index < 0 || index >= ordered.length - 1} onClick={() => onOpen(ordered[index + 1].id)}>
              Older
              <ChevronRight size={14} />
            </Button>
          </div>
          <Button variant="outline" block={false} className="btn--sm" onClick={() => onOpen(null)}>
            Close
          </Button>
        </div>
      }
    >
      {r && (
        <div className="eod-hd">
          <div className="eod-hd-tags">
            <span className="eod-hd-tag">
              <Layers size={13} />
              {r.pipeline}
            </span>
            <span className="eod-hd-tag">
              <Tag size={13} />
              {r.area}
            </span>
            {r.version !== '—' && (
              <span className="eod-hd-tag">
                <GitBranch size={13} />
                {r.version}
              </span>
            )}
          </div>

          <div className="eod-hd-person">
            <span className="eod-avatar eod-avatar--lg">{r.user.initials}</span>
            <span className="eod-two-line">
              <b>{r.user.name}</b>
              <small>{r.user.role}</small>
            </span>
            <small className="eod-hd-person__label">Changed by</small>
          </div>

          <section className="eod-hd-section">
            <h3>Change comparison</h3>
            <div className="eod-hd-compare">
              <div className="eod-hd-value">
                <small>Before</small>
                <span>{r.before}</span>
              </div>
              <span className="eod-hd-arrow" aria-hidden="true">
                <ArrowDown size={14} />
              </span>
              <div className="eod-hd-value is-after">
                <small>After</small>
                <span>{r.after}</span>
              </div>
            </div>
          </section>

          <section className="eod-hd-section">
            <h3>Reason</h3>
            <p className={`eod-hd-reason${noReason ? ' is-none' : ''}`}>
              {!noReason && <Quote size={14} />}
              {noReason ? 'No reason required' : r.reason}
            </p>
          </section>

          <section className="eod-hd-section">
            <h3>Governance & publishing</h3>
            <ul className="eod-hd-gov">
              <li>
                <span className={`eod-hd-gov__icon${approved ? ' is-ok' : ''}`}>
                  <CheckCircle2 size={15} />
                </span>
                <span>Approval</span>
                <b>{approved ? `Approved by ${r.approvedBy}` : 'Not required'}</b>
              </li>
              <li>
                <span className="eod-hd-gov__icon">
                  <Rocket size={15} />
                </span>
                <span>Published in</span>
                <b>{r.publishedIn}</b>
              </li>
              <li>
                <span className="eod-hd-gov__icon">
                  <Layers size={15} />
                </span>
                <span>Pipeline & Area</span>
                <b>
                  {r.pipeline} · {r.area}
                </b>
              </li>
            </ul>
          </section>

          <p className="eod-hd-note">
            <History size={13} />
            History records can't be edited or deleted.
          </p>
        </div>
      )}
    </Drawer>
  );
}
