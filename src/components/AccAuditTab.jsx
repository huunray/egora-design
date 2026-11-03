import { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Lock, ScrollText } from 'lucide-react';
import Panel from './Panel.jsx';
import Menu from './Menu.jsx';
import DataTable from './DataTable.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL } from './FilterSelect.jsx';
import DateRangeFilter from './DateRangeFilter.jsx';
import EmptyState from './EmptyState.jsx';
import Drawer from './Drawer.jsx';
import { useToast } from './Toast.jsx';
import { AUDIT_ENTITIES, ddmmyyyy, useAccounting, utcTime } from '../data/accounting.js';
import { downloadCsv } from '../utils/csv.js';
import '../pages/AccOps.css';

const firstChange = (a) => (a.changes.length ? `${a.changes[0].field}: ${a.changes[0].before} → ${a.changes[0].after}` : '—');
const EXPORT = [
  { header: 'Time (UTC)', value: (a) => a.at },
  { header: 'Entity', value: (a) => a.entity },
  { header: 'ID', value: (a) => a.entityId },
  { header: 'Name', value: (a) => a.name },
  { header: 'Action', value: (a) => a.action },
  { header: 'Changed fields', value: (a) => a.changes.map((c) => `${c.field}: ${c.before} → ${c.after}`).join('; ') },
  { header: 'User', value: (a) => a.user },
  { header: 'IP address', value: (a) => a.ip },
];

// Immutable, write-only audit log of every change to a book, account, event, rule, mapping or posting
export default function AccAuditTab() {
  const { audit } = useAccounting();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [entity, setEntity] = useState(ALL);
  const [user, setUser] = useState(ALL);
  const [action, setAction] = useState(ALL);
  const [range, setRange] = useState({ from: '', to: '' });
  const [openId, setOpenId] = useState(null);

  const needle = q.trim().toLowerCase();
  const rows = audit.filter(
    (a) =>
      (entity === ALL || a.entity === entity) &&
      (user === ALL || a.user === user) &&
      (action === ALL || a.action === action) &&
      (!range.from || a.at.slice(0, 10) >= range.from) &&
      (!range.to || a.at.slice(0, 10) <= range.to) &&
      (!needle || [a.id, a.entityId, a.name, a.user, a.action, ...a.changes.flatMap((c) => [c.field, c.before, c.after])].some((v) => String(v ?? '').toLowerCase().includes(needle)))
  );
  const users = [...new Set(audit.map((a) => a.user))].sort();
  const actions = [...new Set(audit.map((a) => a.action))].sort();
  const open = audit.find((a) => a.id === openId);

  const printPdf = () => {
    const w = window.open('', '_blank');
    if (!w) return toast('Allow pop-ups to export a PDF.', { tone: 'warning' });
    const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    w.document.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>Accounting audit trail</title><style>body{font:12px system-ui,sans-serif;margin:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #dcdae2;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f3f2f6}</style></head><body><h1>Accounting · Audit trail</h1><table><tr>${EXPORT.map((c) => `<th>${c.header}</th>`).join('')}</tr>${rows.map((r) => `<tr>${EXPORT.map((c) => `<td>${esc(c.value(r))}</td>`).join('')}</tr>`).join('')}</table></body></html>`
    );
    w.document.close();
    w.print();
    toast(`Exported ${rows.length} audit record${rows.length === 1 ? '' : 's'} to PDF.`);
  };

  return (
    <div className="acc-tab">
      <Panel title="Audit Trail" count={rows.length}>
        <p className="acc-au-notice">
          <Lock size={13} />
          <span>
            <b>Immutable, write-only.</b> No update or delete is possible, even by a database administrator. Retained 7 years.
          </span>
        </p>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search ID, name, user or field…"
          filters={[
            { key: 'entity', label: 'Entity', value: entity, options: AUDIT_ENTITIES, onChange: setEntity },
            { key: 'user', label: 'User', value: user, options: users, onChange: setUser },
            { key: 'action', label: 'Action', value: action, options: actions, onChange: setAction },
          ]}
          extra={<DateRangeFilter label="Date" from={range.from} to={range.to} onChange={setRange} />}
          extraActive={Boolean(range.from || range.to)}
          onClearExtra={() => setRange({ from: '', to: '' })}
          actions={
            <Menu
              label="Export"
              triggerClassName="icon-btn icon-btn--outline"
              trigger={<Download size={17} />}
              items={[
                {
                  label: 'CSV',
                  icon: FileSpreadsheet,
                  onClick: () => {
                    downloadCsv('accounting-audit-trail.csv', EXPORT, rows);
                    toast(`Exported ${rows.length} audit record${rows.length === 1 ? '' : 's'} to CSV.`);
                  },
                },
                { label: 'PDF', icon: FileText, onClick: printPdf },
              ]}
            />
          }
        />
        <DataTable
          compact
          pageSize={10}
          rows={rows}
          onRowClick={(a) => setOpenId(a.id)}
          columns={[
            { key: 'at', header: 'Time (UTC)', sortable: true, render: (a) => <span className="acc-num">{utcTime(a.at)}</span> },
            { key: 'entity', header: 'Entity', sortable: true },
            { key: 'entityId', header: 'ID', render: (a) => <span className="acc-code">{a.entityId}</span> },
            { key: 'name', header: 'Name', wrap: true },
            { key: 'action', header: 'Action', sortable: true, render: (a) => <span className="acc-au-action">{a.action}</span> },
            {
              key: 'changes',
              header: 'Changed fields',
              render: (a) => (
                <span className="acc-au-change" title={a.changes.map((c) => `${c.field}: ${c.before} → ${c.after}`).join('\n')}>
                  {firstChange(a)}
                  {a.changes.length > 1 && <small>+{a.changes.length - 1}</small>}
                </span>
              ),
            },
            { key: 'user', header: 'User', sortable: true },
            { key: 'ip', header: 'IP', render: (a) => <span className="acc-num">{a.ip}</span> },
          ]}
          empty={<EmptyState icon={ScrollText} title="No audit records match" description="Try a different search, or clear the filters." />}
        />
      </Panel>

      <Drawer open={Boolean(open)} onClose={() => setOpenId(null)} title={open ? `${open.action} · ${open.name}` : ''} subtitle={open ? `${open.id} · ${open.entity} · ${open.entityId}` : ''}>
        {open && (
          <div className="acc-au-drawer">
            <section>
              <h3>Record</h3>
              <dl className="acc-dl">
                <dt>Entity</dt>
                <dd>{open.entity}</dd>
                <dt>ID</dt>
                <dd className="acc-num">{open.entityId}</dd>
                <dt>Action</dt>
                <dd>{open.action}</dd>
                <dt>User</dt>
                <dd>{open.user}</dd>
                <dt>Time (UTC)</dt>
                <dd className="acc-num">{ddmmyyyy(open.at.slice(0, 10))} {open.at.slice(11, 19)} UTC</dd>
                <dt>IP address</dt>
                <dd className="acc-num">{open.ip}</dd>
                {open.note && (
                  <>
                    <dt>Note</dt>
                    <dd>{open.note}</dd>
                  </>
                )}
              </dl>
            </section>
            <section>
              <h3>Changed fields</h3>
              {open.changes.length ? (
                <table className="attr-table">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Before</th>
                      <th>After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {open.changes.map((c) => (
                      <tr key={c.field}>
                        <td>{c.field}</td>
                        <td>{c.before}</td>
                        <td>
                          <b>{c.after}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="muted">No field changes recorded for this action.</p>
              )}
            </section>
            <p className="acc-au-notice">
              <Lock size={13} />
              <span>This record can’t be edited or deleted.</span>
            </p>
          </div>
        )}
      </Drawer>
    </div>
  );
}
