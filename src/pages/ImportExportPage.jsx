import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, FileUp, Plus, SearchX } from 'lucide-react';
import GroupSection from '../components/GroupSection.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import { useToast } from '../components/Toast.jsx';
import { useDomainState } from '../data/domains.js';
import { formatDateTime } from '../utils/format.js';
import { downloadCsv } from '../utils/csv.js';
import { DM_BASE } from './DomainRegistryPage.jsx';
import './DomainPages.css';

const IMPORT_STATUS = ['Completed', 'Completed with errors'];
const FORMATS = ['CSV', 'Excel (.xls)'];

// Table first: every import and export, switched by tab. "New import" / "New export" open their own page.
export default function ImportExportPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'exports' ? 'exports' : 'imports';
  const isImports = tab === 'imports';
  const { imports, exports: exportLog } = useDomainState();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(ALL);

  const switchTab = (t) => {
    setParams({ tab: t }, { replace: true });
    setQuery('');
    setFilter(ALL);
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const source = isImports ? imports : exportLog;
    return source.filter((r) => (filter === ALL || (isImports ? r.status : r.format) === filter) && (!q || [r.file, r.domain ?? r.domains, r.by].some((v) => String(v).toLowerCase().includes(q))));
  }, [isImports, imports, exportLog, query, filter]);

  const who = { key: 'by', header: isImports ? 'Imported By' : 'Exported By', headerWrap: true, sortable: true, render: (r) => r.by };
  const when = { key: 'at', header: 'Date', sortable: true, render: (r) => <span className="muted">{formatDateTime(r.at)}</span> };
  const status = { key: 'status', header: 'Status', render: (r) => <StatusPill status={r.status} /> };

  const importCols = [
    { key: 'file', header: 'File', sortable: true, render: (r) => <b>{r.file}</b> },
    { key: 'domain', header: 'Domain', sortable: true, render: (r) => r.domain },
    { key: 'rows', header: 'Rows', align: 'right', render: (r) => <span className="num">{r.rows}</span> },
    { key: 'ok', header: 'Succeeded', align: 'right', render: (r) => <span className="num">{r.ok}</span> },
    { key: 'failed', header: 'Failed', align: 'right', render: (r) => <span className={`num${r.failed ? ' err-text' : ''}`}>{r.failed}</span> },
    who,
    when,
    status,
  ];
  const exportCols = [
    { key: 'file', header: 'File', sortable: true, render: (r) => <b>{r.file}</b> },
    { key: 'domains', header: 'Domains', sortable: true, render: (r) => r.domains },
    { key: 'format', header: 'Format', render: (r) => r.format },
    { key: 'values', header: 'Values', align: 'right', render: (r) => <span className="num">{r.values.toLocaleString('en-US')}</span> },
    { key: 'deprecated', header: 'Deprecated', headerWrap: true, render: (r) => (r.deprecated ? 'Included' : <span className="muted">Not included</span>) },
    who,
    when,
    status,
  ];

  const exportTable = () => {
    downloadCsv(
      isImports ? 'domain-imports.csv' : 'domain-exports.csv',
      isImports
        ? [
            { header: 'File', value: (r) => r.file },
            { header: 'Domain', value: (r) => r.domain },
            { header: 'Rows', value: (r) => r.rows },
            { header: 'Succeeded', value: (r) => r.ok },
            { header: 'Failed', value: (r) => r.failed },
            { header: 'Imported by', value: (r) => r.by },
            { header: 'Date', value: (r) => r.at },
            { header: 'Status', value: (r) => r.status },
          ]
        : [
            { header: 'File', value: (r) => r.file },
            { header: 'Domains', value: (r) => r.domains },
            { header: 'Format', value: (r) => r.format },
            { header: 'Values', value: (r) => r.values },
            { header: 'Includes deprecated', value: (r) => (r.deprecated ? 'Yes' : 'No') },
            { header: 'Exported by', value: (r) => r.by },
            { header: 'Date', value: (r) => r.at },
            { header: 'Status', value: (r) => r.status },
          ],
      rows
    );
    toast(`Exported ${rows.length} ${isImports ? 'imports' : 'exports'}`);
  };

  return (
    <GroupSection
      group="domain-manager"
      table="import-export"
      subtitle="Bulk-load domain values from a CSV file, or download them. Controlled-domain rows go to approval."
    >
      <Panel>
        <div className="ie-tabs">
          <Tabs
            label="Imports and exports"
            value={tab}
            onChange={switchTab}
            tabs={[
              { value: 'imports', label: 'Imports', icon: FileUp, count: imports.length },
              { value: 'exports', label: 'Exports', icon: Download, count: exportLog.length },
            ]}
          />
        </div>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder={isImports ? 'Search file, domain or user…' : 'Search file, domains or user…'}
          filters={[
            isImports
              ? { key: 'status', label: 'Status', allLabel: 'All', value: filter, options: IMPORT_STATUS, onChange: setFilter }
              : { key: 'format', label: 'Format', allLabel: 'All', value: filter, options: FORMATS, onChange: setFilter },
          ]}
          onExport={exportTable}
          exportAsIcon
          actions={
            <Button block={false} onClick={() => navigate(`${DM_BASE}/import-export/${isImports ? 'new-import' : 'new-export'}`)}>
              <Plus size={16} />
              {isImports ? 'New import' : 'New export'}
            </Button>
          }
        />
        <DataTable
          columns={isImports ? importCols : exportCols}
          rows={rows}
          pageSize={10}
          compact
          empty={
            <EmptyState
              icon={query || filter !== ALL ? SearchX : isImports ? FileUp : Download}
              title={query || filter !== ALL ? `No matching ${tab}` : `No ${tab} yet`}
              description={query || filter !== ALL ? 'Try a different search term or clear the filters.' : `Use “${isImports ? 'New import' : 'New export'}” to get started.`}
            />
          }
        />
      </Panel>
    </GroupSection>
  );
}
