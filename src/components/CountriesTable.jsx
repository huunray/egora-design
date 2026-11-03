import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Globe, MoreVertical, SearchX } from 'lucide-react';
import Panel from './Panel.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL } from './FilterSelect.jsx';
import DataTable from './DataTable.jsx';
import StatusPill from './StatusPill.jsx';
import EmptyState from './EmptyState.jsx';
import Button from './Button.jsx';
import Menu from './Menu.jsx';
import Flag from './Flag.jsx';
import { useToast } from './Toast.jsx';
import { tzLabel, useCountries } from '../data/countries.js';
import useCountryActions, { COUNTRY_BASE } from '../hooks/useCountryActions.jsx';
import { formatDay } from '../utils/format.js';
import { downloadCsv } from '../utils/csv.js';
import './CountriesTable.css';
import '../pages/CountryPages.css';

const STATUSES = ['Active', 'Inactive', 'Pending approval', 'Rejected'];

// "(UTC+01:00) West Africa Time" → offset on top, zone name underneath
function TimeZoneCell({ id }) {
  const [, offset, name] = tzLabel(id).match(/^\((.+?)\)\s*(.*)$/) ?? [null, '', tzLabel(id)];
  return (
    <span className="tz-cell">
      <b>{offset}</b>
      <small>{name}</small>
    </span>
  );
}

// Clicking a code opens that record's category without also opening the row
const RefLink = ({ to, title, children }) => (
  <Link to={to} title={title} className="code-link" onClick={(e) => e.stopPropagation()}>
    {children}
  </Link>
);

export default function CountriesTable({ onPull }) {
  const navigate = useNavigate();
  const toast = useToast();
  const countries = useCountries();
  const { itemsFor, dialogs } = useCountryActions();
  const [query, setQuery] = useState('');
  const [currency, setCurrency] = useState(ALL);
  const [timeZone, setTimeZone] = useState(ALL);
  const [status, setStatus] = useState(ALL);

  const currencyOptions = useMemo(() => [...new Set(countries.map((c) => c.currency))].sort(), [countries]);
  const zoneOptions = useMemo(
    () => [...new Set(countries.map((c) => c.timeZone))].map((id) => ({ value: id, label: tzLabel(id) })).sort((a, b) => a.label.localeCompare(b.label)),
    [countries]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return countries.filter(
      (c) =>
        (currency === ALL || c.currency === currency) &&
        (timeZone === ALL || c.timeZone === timeZone) &&
        (status === ALL || c.status === status) &&
        (!q || [c.iso2, c.name].some((v) => v.toLowerCase().includes(q)))
    );
  }, [countries, query, currency, timeZone, status]);

  const exportCsv = () => {
    downloadCsv(
      'countries.csv',
      [
        { header: 'ISO code', value: (c) => c.iso2 },
        { header: 'Name', value: (c) => c.name },
        { header: 'Time zone', value: (c) => tzLabel(c.timeZone) },
        { header: 'Currency', value: (c) => c.currency },
        { header: 'Effective from', value: (c) => c.effectiveFrom },
        { header: 'Effective to', value: (c) => c.effectiveTo },
        { header: 'Status', value: (c) => c.status },
      ],
      rows
    );
    toast(`Exported ${rows.length} countries`);
  };

  const columns = [
    { key: 'iso2', header: 'ISO Code', sortable: true, render: (c) => <span className="ref">{c.iso2}</span> },
    {
      key: 'name',
      header: 'Name',
      sortable: true,
      wrap: true,
      render: (c) => (
        <Link to={`${COUNTRY_BASE}/${c.id}`} className="cell-link country-cell" onClick={(e) => e.stopPropagation()}>
          <Flag code={c.iso2} size={20} />
          {c.name}
        </Link>
      ),
    },
    { key: 'timeZone', header: 'Time Zone', sortable: true, wrap: true, sortValue: (c) => tzLabel(c.timeZone), render: (c) => <TimeZoneCell id={c.timeZone} /> },
    {
      key: 'currency',
      header: 'Currency',
      sortable: true,
      render: (c) => (
        <RefLink to="/static-data/currency/currency-definition" title={`Open ${c.currency} in Currency`}>
          {c.currency}
        </RefLink>
      ),
    },
    { key: 'effectiveFrom', header: 'Effective From', headerWrap: true, sortable: true, render: (c) => <span className="muted">{formatDay(c.effectiveFrom)}</span> },
    { key: 'effectiveTo', header: 'Effective To', headerWrap: true, sortable: true, render: (c) => <span className="muted">{formatDay(c.effectiveTo)}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (c) => <StatusPill status={c.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (c) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${c.name}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(c)} />
        </span>
      ),
    },
  ];

  return (
    <Panel>
      <TableToolbar
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Search by ISO code or name…"
        filters={[
          { key: 'currency', label: 'Currency', allLabel: 'All', value: currency, options: currencyOptions, onChange: setCurrency },
          { key: 'tz', label: 'Time zone', allLabel: 'All', value: timeZone, options: zoneOptions, onChange: setTimeZone },
          { key: 'status', label: 'Status', allLabel: 'All statuses', value: status, options: STATUSES, onChange: setStatus },
        ]}
        onExport={exportCsv}
      />
      <DataTable
        columns={columns}
        rows={rows}
        pageSize={10}
        onRowClick={(c) => navigate(`${COUNTRY_BASE}/${c.id}`)}
        empty={
          countries.length === 0 ? (
            <EmptyState
              icon={Globe}
              title="No countries yet"
              description="Pull countries from the ISO 3166 reference to start linking currencies."
              action={
                <Button block={false} onClick={onPull}>
                  <Download size={16} />
                  Pull
                </Button>
              }
            />
          ) : (
            <EmptyState icon={SearchX} title="No matching countries" description="Try a different search term or clear the filters." />
          )
        }
      />
      {dialogs}
    </Panel>
  );
}
