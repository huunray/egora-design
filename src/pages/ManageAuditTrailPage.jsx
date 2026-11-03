import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Eye, FileClock, MoreVertical, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DateRangeFilter from '../components/DateRangeFilter.jsx';
import TextFilter from '../components/TextFilter.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import { AdminLock } from '../components/AdminLayout.jsx';
import { useToast } from '../components/Toast.jsx';
import { exportObjectHistory, useAuditTrail, utcDay, utcStamp } from '../data/auditTrail.js';
import { AUDIT_BASE, CAN_VIEW_AUDIT_TRAIL } from '../data/adminAccess.js';
import './AdminViewPages.css';

const auditPath = (id) => `${AUDIT_BASE}/${encodeURIComponent(id)}`;
const value = (v) => (v ? <span className="audit-value">{v}</span> : <span className="muted">—</span>);
const uniqueSorted = (list) => [...new Set(list)].sort((a, b) => a.localeCompare(b));

// Read-only log of the changes made in Egora, one row per field changed. All times are UTC.
export default function ManageAuditTrailPage() {
  if (!CAN_VIEW_AUDIT_TRAIL) return <AdminLock title="Manage Audit" />;
  return <AuditTable />;
}

function AuditTable() {
  const navigate = useNavigate();
  const toast = useToast();
  const all = useAuditTrail();
  const [query, setQuery] = useState('');
  const [object, setObject] = useState(ALL);
  const [idValue, setIdValue] = useState('');
  const [user, setUser] = useState(ALL);
  const [range, setRange] = useState({ from: '', to: '' });

  const objectTypes = useMemo(() => uniqueSorted(all.map((r) => r.objectType)), [all]);
  const users = useMemo(() => uniqueSorted(all.map((r) => r.user)), [all]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const idq = idValue.trim().toLowerCase();
    return all.filter((r) => {
      const day = utcDay(r.at); // UTC day; the end date counts for the whole day
      return (
        (object === ALL || r.objectType === object) &&
        (!idq || String(r.objectId).toLowerCase().includes(idq)) &&
        (user === ALL || r.user === user) &&
        (!range.from || day >= range.from) &&
        (!range.to || day <= range.to) &&
        (!q || [r.objectType, r.objectId, r.id, r.name, r.field, r.user, r.oldValue, r.newValue].some((v) => String(v).toLowerCase().includes(q)))
      );
    });
  }, [all, query, object, idValue, user, range]);

  const exportHistory = (r) => {
    const count = exportObjectHistory(r.objectType, r.objectId);
    toast(`Exported the history of ${r.objectType} ${r.objectId} — ${count} change${count === 1 ? '' : 's'}`);
  };

  const columns = [
    {
      key: 'id',
      header: 'Id',
      sortable: true,
      render: (r) => (
        <Link to={auditPath(r.id)} className="cell-link" onClick={(e) => e.stopPropagation()}>
          <b className="admin-code">{r.id}</b>
        </Link>
      ),
    },
    {
      key: 'name',
      header: 'Name',
      sortable: true,
      wrap: true,
      render: (r) => (
        <span className="audit-name">
          {r.name}
          <small>
            {r.objectId}
          </small>
        </span>
      ),
    },
    { key: 'objectType', header: 'Object Name', headerWrap: true, sortable: true, wrap: true },
    { key: 'field', header: 'Field Name', sortable: true, wrap: true },
    { key: 'user', header: 'User', sortable: true, wrap: true },
    { key: 'oldValue', header: 'Old Value', sortable: true, wrap: true, render: (r) => value(r.oldValue) },
    { key: 'newValue', header: 'New Value', sortable: true, wrap: true, render: (r) => value(r.newValue) },
    { key: 'at', header: 'Date/Time', sortable: true, render: (r) => <span className="num">{utcStamp(r.at)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${r.id}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View', icon: Eye, onClick: () => navigate(auditPath(r.id)) },
              { label: 'Export', icon: Download, hint: 'This object’s whole history (CSV)', onClick: () => exportHistory(r) },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="admin-page">
      <PageHeader title="Manage Audit" subtitle="Review the changes made in Egora. Records here are read-only." />
      <AdminStagedBar />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search object, id, name, field, user or value…"
          filters={[
            { key: 'object', label: 'Object Name', allLabel: 'All', value: object, options: objectTypes, onChange: setObject },
            { key: 'user', label: 'User Name', allLabel: 'All', value: user, options: users, onChange: setUser },
          ]}
          extra={
            <>
              <TextFilter label="Id Value" value={idValue} onChange={setIdValue} placeholder="e.g. USR-0007" />
              <DateRangeFilter label="Date" from={range.from} to={range.to} onChange={setRange} />
            </>
          }
          extraActive={Boolean(idValue || range.from || range.to)}
          onClearExtra={() => {
            setIdValue('');
            setRange({ from: '', to: '' });
          }}
        />
        <p className="admin-count">
          <b>{rows.length}</b> record{rows.length === 1 ? '' : 's'} · Times shown in UTC
        </p>
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={12}
          compact
          initialSort={{ key: 'at', dir: 'desc' }}
          onRowClick={(r) => navigate(auditPath(r.id))}
          empty={
            all.length === 0 ? (
              <EmptyState icon={FileClock} title="No audit records found." />
            ) : (
              <EmptyState icon={SearchX} title="No records match your search or selected date range." description="Try a different search, or clear the filters." />
            )
          }
        />
      </Panel>
    </div>
  );
}
