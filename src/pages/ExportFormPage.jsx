import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Checkbox from '../components/Checkbox.jsx';
import SelectField from '../components/SelectField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import SearchField from '../components/SearchField.jsx';
import Callout from '../components/Callout.jsx';
import { useToast } from '../components/Toast.jsx';
import { domainStore, useDomainState } from '../data/domains.js';
import { downloadCsv, downloadExcel } from '../utils/csv.js';
import { DM_BASE } from './DomainRegistryPage.jsx';
import './DomainPages.css';

const BACK = `${DM_BASE}/import-export?tab=exports`;

// New export: pick domains, format and options, then download.
export default function ExportFormPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { domains } = useDomainState();
  const [pick, setPick] = useState(() => new Set());
  const [search, setSearch] = useState('');
  const [format, setFormat] = useState('CSV');
  const [withDeprecated, setWithDeprecated] = useState(false);

  const exportable = domains.filter((d) => d.type !== 'System');
  const shown = exportable.filter((d) => d.name.toLowerCase().includes(search.trim().toLowerCase()));
  const allSelected = pick.size === 0;
  const chosen = allSelected ? exportable : exportable.filter((d) => pick.has(d.id));
  const rows = chosen.flatMap((d) => d.values.filter((v) => withDeprecated || v.status !== 'Deprecated').map((v) => ({ d, v })));

  const toggle = (id) =>
    setPick((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const doExport = () => {
    const cols = [
      { header: 'Domain', value: (r) => r.d.name },
      { header: 'Value', value: (r) => r.v.value },
      { header: 'Comment', value: (r) => r.v.comment },
      { header: 'Status', value: (r) => r.v.status },
      { header: 'Created by', value: (r) => r.v.createdBy },
      { header: 'Created', value: (r) => r.v.createdAt },
    ];
    const ext = format === 'CSV' ? 'csv' : 'xls';
    const label = allSelected ? 'All domains' : chosen.length === 1 ? chosen[0].name : `${chosen.length} domains`;
    const file = allSelected || chosen.length !== 1 ? `domain-values.${ext}` : `${chosen[0].name}-values.${ext}`;
    format === 'CSV' ? downloadCsv(file, cols, rows) : downloadExcel(file, cols, rows);
    domainStore.addExport({ file, domains: label, format, values: rows.length, deprecated: withDeprecated });
    toast(`Exported ${rows.length} values from ${chosen.length} domain${chosen.length === 1 ? '' : 's'}`);
    navigate(BACK);
  };

  return (
    <div className="dm-page">
      <PageHeader backTo={BACK} title="New export" subtitle="Choose the domains, format and options, then download the values." />
      <div className="ie-grid">
        <Panel title="Domains">
          <div className="ie-body">
            <SearchField value={search} onChange={setSearch} placeholder="Find a domain…" />
            <div className="ie-domains ie-domains--tall" role="group" aria-label="Domains to export">
              <Checkbox label={`All domains (${exportable.length})`} checked={allSelected} onChange={() => setPick(new Set())} />
              {shown.map((d) => (
                <Checkbox key={d.id} label={d.name} checked={pick.has(d.id)} onChange={() => toggle(d.id)} />
              ))}
            </div>
          </div>
        </Panel>

        <Panel title="Options">
          <div className="ie-body">
            <SelectField label="Format" value={format} onChange={(e) => setFormat(e.target.value)} options={['CSV', 'Excel (.xls)']} />
            <ToggleField label="Include deprecated" hint="Deprecated values are hidden from new pick-lists." checked={withDeprecated} onChange={setWithDeprecated} />
            <Callout tone="info">
              <b>{rows.length.toLocaleString('en-US')}</b> value{rows.length === 1 ? '' : 's'} from <b>{chosen.length}</b> domain{chosen.length === 1 ? '' : 's'} will be exported.
            </Callout>
            <div className="ie-actions">
              <Button variant="outline" block={false} onClick={() => navigate(BACK)}>
                Cancel
              </Button>
              <Button block={false} disabled={!rows.length} onClick={doExport}>
                <Download size={16} />
                Export {allSelected ? 'all domains' : `${chosen.length} domain${chosen.length === 1 ? '' : 's'}`}
              </Button>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
