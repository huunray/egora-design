import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import GroupSection from '../components/GroupSection.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useToast } from '../components/Toast.jsx';
import { useDomainState } from '../data/domains.js';
import { downloadCsv } from '../utils/csv.js';
import { CHANGE_BASE } from './ChangeDetailsPage.jsx';
import './DomainPages.css';
import { DateInput } from '../components/DatePicker.jsx';

const ACTIONS = ['Created', 'Edited', 'Activated', 'Deactivated', 'Deprecated', 'Recycled', 'Constraint changed', 'Imported'];
const APPROVAL = ['Applied', 'Pending approval', 'Rejected'];
const dash = (v) => (v && v !== '—' ? v : <span className="muted">—</span>);

// View only: every change to domains, values and constraints. Open a row for its full details; pending changes are approved or rejected there.
export default function ChangeHistoryPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { history } = useDomainState();
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState(ALL);
  const [action, setAction] = useState(ALL);
  const [user, setUser] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const domainNames = useMemo(() => [...new Set(history.map((h) => h.domain))].sort(), [history]);
  const users = useMemo(() => [...new Set(history.flatMap((h) => [h.madeBy, h.approvedBy]).filter((u) => u && u !== '—'))].sort(), [history]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((h) => {
      const day = h.at.slice(0, 10);
      return (
        (domain === ALL || h.domain === domain) &&
        (action === ALL || h.action === action) &&
        (user === ALL || h.madeBy === user || h.approvedBy === user) &&
        (status === ALL || h.status === status) &&
        (!from || day >= from) &&
        (!to || day <= to) &&
        (!q || [h.domain, h.value, h.before, h.after].some((v) => String(v).toLowerCase().includes(q)))
      );
    });
  }, [history, query, domain, action, user, status, from, to]);

  const columns = [
    { key: 'at', header: 'Date & Time', headerWrap: true, sortable: true, render: (h) => <span className="dm-who">{new Date(h.at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}<small>{new Date(h.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small></span> },
    { key: 'domain', header: 'Domain', sortable: true, render: (h) => <b className="ref">{h.domain}</b> },
    { key: 'value', header: 'Value', wrap: true, render: (h) => dash(h.value) },
    { key: 'action', header: 'Action', sortable: true, wrap: true },
    { key: 'before', header: 'Before', wrap: true, render: (h) => dash(h.before) },
    { key: 'after', header: 'After', wrap: true, render: (h) => dash(h.after) },
    { key: 'reason', header: 'Reason', wrap: true, render: (h) => dash(h.reason) },
    { key: 'madeBy', header: 'User', headerWrap: true, sortable: true, wrap: true },
    { key: 'approvedBy', header: 'Approved By', headerWrap: true, wrap: true, render: (h) => dash(h.approvedBy) },
    { key: 'status', header: 'Status', sortable: true, render: (h) => <StatusPill status={h.status} /> },
  ];

  const exportCsv = () => {
    downloadCsv(
      'domain-change-history.csv',
      [
        { header: 'Date & time', value: (h) => h.at },
        { header: 'Domain', value: (h) => h.domain },
        { header: 'Value', value: (h) => h.value },
        { header: 'Action', value: (h) => h.action },
        { header: 'Before', value: (h) => h.before },
        { header: 'After', value: (h) => h.after },
        { header: 'User', value: (h) => h.madeBy },
        { header: 'Approved by', value: (h) => h.approvedBy },
        { header: 'Status', value: (h) => h.status },
      ],
      rows
    );
    toast(`Exported ${rows.length} changes`);
  };

  return (
    <GroupSection
      group="domain-manager"
      table="change-history"
      subtitle="Every change to domains, values and constraints. View only — records can’t be edited or recycled."
      actions={
        <label className="biz-date">
          <span>From</span>
          <DateInput value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <span>To</span>
          <DateInput value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        </label>
      }
    >
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search domain, value or change…"
          filters={[
            { key: 'domain', label: 'Domain', allLabel: 'All', value: domain, options: domainNames, onChange: setDomain },
            { key: 'action', label: 'Action', allLabel: 'All', value: action, options: ACTIONS, onChange: setAction },
            { key: 'user', label: 'User', allLabel: 'All', value: user, options: users, onChange: setUser },
            { key: 'status', label: 'Approval', allLabel: 'All', value: status, options: APPROVAL, onChange: setStatus },
          ]}
          onExport={exportCsv}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(h) => navigate(`${CHANGE_BASE}/${h.id}`)}
          empty={<EmptyState icon={SearchX} title="No matching changes" description="Try a different search term or clear the filters." />}
        />
      </Panel>
    </GroupSection>
  );
}
