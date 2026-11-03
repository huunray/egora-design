import { useState } from 'react';
import { AlertOctagon, CircleDot, Download, FileSpreadsheet, FileText, OctagonX, RotateCcw, SearchX, ShieldAlert } from 'lucide-react';
import Panel from './Panel.jsx';
import Menu from './Menu.jsx';
import DataTable from './DataTable.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL } from './FilterSelect.jsx';
import EmptyState from './EmptyState.jsx';
import FactCards from './FactCard.jsx';
import Button from './Button.jsx';
import { useToast } from './Toast.jsx';
import { ExceptionDrawer, LifeStatus, RerunModal, Severity } from './EodOpsShared.jsx';
import { BOOKS, BUSINESS_DATE, canRecover, fmtDate, isOpen, useOps } from '../data/eodOps.js';
import { downloadCsv } from '../utils/csv.js';

const STATUSES = ['New', 'Under Investigation', 'Pending Correction', 'Ready for Rerun', 'Reprocessed', 'Resolved/Closed'];
const OPEN = '__open';
const ACTION = {
  New: 'Investigate',
  'Under Investigation': 'Continue Investigation',
  'Pending Correction': 'Complete Correction',
  'Ready for Rerun': 'Review Scoped Rerun',
  Reprocessed: 'View Rerun Result',
  'Resolved/Closed': 'View Resolution',
};
const EXPORT = [
  { header: 'Exception', value: (e) => e.id },
  { header: 'Business date', value: (e) => e.businessDate },
  { header: 'Stage', value: (e) => e.stage },
  { header: 'Processor', value: (e) => e.processor },
  { header: 'Book', value: (e) => e.book },
  { header: 'Deals', value: (e) => e.deals.length },
  { header: 'Category', value: (e) => e.category },
  { header: 'Description', value: (e) => e.description },
  { header: 'Severity', value: (e) => e.severity },
  { header: 'Status', value: (e) => e.status },
  { header: 'Owner', value: (e) => e.owner?.name ?? 'Unassigned' },
];

const age = (e) => {
  const days = Math.round((new Date(`${BUSINESS_DATE}T00:00:00`) - new Date(`${e.businessDate}T00:00:00`)) / 86400000);
  return days === 0 ? 'today' : `${days}d`;
};

export default function EodOpsExceptions({ book: presetBook }) {
  const { exceptions, role } = useOps();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(OPEN);
  const [severity, setSeverity] = useState(ALL);
  const [book, setBook] = useState(presetBook ?? ALL);
  const [product, setProduct] = useState(ALL);
  const [stage, setStage] = useState(ALL);
  const [excId, setExcId] = useState(null);
  const [rerunId, setRerunId] = useState(null);

  const open = exceptions.filter(isOpen);
  const needle = q.trim().toLowerCase();
  const rows = exceptions.filter(
    (e) =>
      (status === ALL || (status === OPEN ? isOpen(e) : e.status === status)) &&
      (severity === ALL || e.severity === severity) &&
      (book === ALL || e.book === book) &&
      (product === ALL || e.product === product) &&
      (stage === ALL || e.stage === stage) &&
      (!needle || [e.id, e.book, e.processor, e.owner?.name, e.description, ...e.deals.map((d) => d.ref)].some((t) => t?.toLowerCase().includes(needle)))
  );

  const printPdf = () => {
    const w = window.open('', '_blank');
    if (!w) return toast('Allow pop-ups to export a PDF.', { tone: 'warning' });
    const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Exceptions</title><style>body{font:12px system-ui,sans-serif;margin:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #dcdae2;padding:6px 8px;text-align:left}th{background:#f3f2f6}</style></head><body><h1>Exceptions & Recovery · EOD Run: ${fmtDate(BUSINESS_DATE)}</h1><table><tr>${EXPORT.map((c) => `<th>${c.header}</th>`).join('')}</tr>${rows.map((r) => `<tr>${EXPORT.map((c) => `<td>${esc(c.value(r))}</td>`).join('')}</tr>`).join('')}</table></body></html>`);
    w.document.close();
    w.print();
    toast(`Exported ${rows.length} exception${rows.length === 1 ? '' : 's'} to PDF.`);
  };

  const act = (e) => {
    if (e.status === 'Ready for Rerun' && canRecover(role) && !e.approval) setRerunId(e.id);
    else setExcId(e.id);
  };

  const columns = [
    {
      key: 'id',
      header: 'Exception',
      sortable: true,
      render: (e) => (
        <span className="eod-two-line">
          <b className="num">{e.id}</b>
          <small>
            {fmtDate(e.businessDate)} · {age(e)}
            {e.blocking && isOpen(e) && <span className="ops-tag ops-tag--red">Blocking EOD</span>}
          </small>
        </span>
      ),
    },
    { key: 'stage', header: 'Stage / Processor', sortable: true, wrap: true, render: (e) => <span className="eod-two-line">Stage {e.stage}<small>{e.processor}</small></span> },
    { key: 'book', header: 'Affected scope', sortable: true, render: (e) => <span className="eod-two-line">{e.book}<small>{e.deals.length} deals</small></span> },
    { key: 'category', header: 'Issue', wrap: true, render: (e) => <span className="eod-two-line ops-issue">{e.category}<small>{e.description}</small></span> },
    { key: 'severity', header: 'Severity', sortable: true, sortValue: (e) => ['Critical', 'High', 'Medium', 'Low'].indexOf(e.severity), render: (e) => <Severity value={e.severity} /> },
    { key: 'status', header: 'Status', sortable: true, render: (e) => <LifeStatus status={e.rerunning ? 'Reprocessed' : e.status} /> },
    { key: 'owner', header: 'Owner', render: (e) => (e.owner ? <span className="eod-two-line">{e.owner.name}<small>{e.owner.team}</small></span> : <span className="muted">Unassigned</span>) },
    {
      key: 'actions',
      header: 'Action',
      render: (e) => (
        <span onClick={(ev) => ev.stopPropagation()}>
          <Button variant={isOpen(e) ? 'soft' : 'neutral'} block={false} className="btn--sm" onClick={() => act(e)}>
            {canRecover(role) || !isOpen(e) ? ACTION[e.status] : 'View'}
          </Button>
        </span>
      ),
    },
  ];

  return (
    <>
      <FactCards
        facts={[
          { label: 'Open exceptions', value: `${open.length} active`, icon: CircleDot, tone: 'purple' },
          { label: 'Critical', value: `${open.filter((e) => e.severity === 'Critical').length} priority triage`, icon: ShieldAlert, tone: 'amber' },
          { label: 'Blocking EOD', value: `${open.filter((e) => e.blocking).length} halting downstream`, icon: OctagonX, tone: 'blue' },
          { label: 'Ready for rerun', value: `${open.filter((e) => e.status === 'Ready for Rerun').length} validated & staged`, icon: RotateCcw, tone: 'green' },
        ]}
      />
      <Panel title={`Exceptions & Recovery · EOD Run: ${fmtDate(BUSINESS_DATE)}`} description="Investigate, resolve and safely recover EOD processing exceptions.">
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search exception ID, deal ref, book, processor, owner…"
          filters={[
            { key: 'status', label: 'Status', value: status, allLabel: 'All', options: [{ value: OPEN, label: 'Open' }, ...STATUSES], onChange: setStatus },
            { key: 'severity', label: 'Severity', value: severity, options: ['Critical', 'High', 'Medium', 'Low'], onChange: setSeverity },
            { key: 'book', label: 'Book', value: book, options: BOOKS.map((b) => b.name), onChange: setBook },
            { key: 'product', label: 'Product', value: product, options: BOOKS.map((b) => b.product), onChange: setProduct },
            { key: 'stage', label: 'Stage', value: stage, options: ['01', '02', '03', '04', '05', '06', '07', '08'].map((s) => ({ value: s, label: `Stage ${s}` })), onChange: setStage },
          ]}
          actions={
            <Menu
              label="Export Exceptions"
              triggerClassName="icon-btn icon-btn--outline"
              trigger={<Download size={17} />}
              items={[
                {
                  label: 'Export CSV',
                  icon: FileSpreadsheet,
                  disabled: rows.length === 0,
                  disabledReason: 'Nothing to export',
                  onClick: () => {
                    downloadCsv('eod-exceptions.csv', EXPORT, rows);
                    toast(`Exported ${rows.length} exception${rows.length === 1 ? '' : 's'} to CSV.`);
                  },
                },
                { label: 'Export PDF', icon: FileText, disabled: rows.length === 0, disabledReason: 'Nothing to export', onClick: printPdf },
              ]}
            />
          }
        />
        <DataTable
          compact
          columns={columns}
          rows={rows}
          pageSize={10}
          onRowClick={(e) => setExcId(e.id)}
          rowClass={(e) => (isOpen(e) ? undefined : 'row-muted')}
          empty={
            <EmptyState
              icon={status === OPEN && !needle ? AlertOctagon : SearchX}
              title={status === OPEN && !needle ? 'No open exceptions' : 'No exceptions match'}
              description={status === OPEN && !needle ? 'Exceptions raised by tonight’s run appear here.' : 'Try a different search, or reset the filters.'}
            />
          }
        />
      </Panel>
      <ExceptionDrawer excId={excId} onClose={() => setExcId(null)} onRerun={(id) => setRerunId(id)} />
      {rerunId && <RerunModal excId={rerunId} onClose={() => setRerunId(null)} />}
    </>
  );
}
