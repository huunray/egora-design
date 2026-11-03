import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CircleDollarSign, MoreVertical, Plus, SearchX, ShieldAlert } from 'lucide-react';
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
import { CURRENCY_TYPES, DAY_COUNTS, currencyFlagCode, spotLabel, useCurrencies } from '../data/currencies.js';
import { useCountries } from '../data/countries.js';
import useCurrencyActions, { CURRENCY_BASE } from '../hooks/useCurrencyActions.jsx';
import { downloadCsv } from '../utils/csv.js';
import './CurrenciesTable.css';

const STATUSES = ['Active', 'Inactive', 'Pending approval', 'Rejected'];

// "Exotic" tag, plus a shield when it's a risk (NDF / restricted) currency
export function CurrencyType({ type, risk }) {
  return (
    <span className="ccy-type">
      <span className={`ccy-type__tag ccy-type__tag--${type.toLowerCase()}`}>{type}</span>
      {risk && (
        <span className="ccy-type__risk" title="Risk currency (NDF / restricted)">
          <ShieldAlert size={14} />
        </span>
      )}
    </span>
  );
}

export default function CurrenciesTable() {
  const navigate = useNavigate();
  const toast = useToast();
  const currencies = useCurrencies();
  const countries = useCountries();
  const { itemsFor, dialogs } = useCurrencyActions();
  const [query, setQuery] = useState('');
  const [type, setType] = useState(ALL);
  const [country, setCountry] = useState(ALL);
  const [dayCount, setDayCount] = useState(ALL);
  const [status, setStatus] = useState(ALL);

  const countryName = (iso2) => countries.find((c) => c.iso2 === iso2)?.name ?? iso2;
  const countryOptions = useMemo(() => {
    const nameOf = (iso2) => countries.find((c) => c.iso2 === iso2)?.name ?? iso2;
    return [...new Set(currencies.map((c) => c.country))]
      .map((iso2) => ({ value: iso2, label: nameOf(iso2) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [currencies, countries]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return currencies.filter(
      (c) =>
        (type === ALL || c.type === type) &&
        (country === ALL || c.country === country) &&
        (dayCount === ALL || c.dayCount === dayCount) &&
        (status === ALL || c.status === status) &&
        (!q || [c.code, c.isoNumeric, c.name].some((v) => v.toLowerCase().includes(q)))
    );
  }, [currencies, query, type, country, dayCount, status]);

  const exportCsv = () => {
    downloadCsv(
      'currencies.csv',
      [
        { header: 'ISO code', value: (c) => c.code },
        { header: 'ISO numeric code', value: (c) => c.isoNumeric },
        { header: 'Name', value: (c) => c.name },
        { header: 'Country', value: (c) => countryName(c.country) },
        { header: 'Spot days', value: (c) => spotLabel(c.spotDays) },
        { header: 'Decimals', value: (c) => c.decimals },
        { header: 'Day count', value: (c) => c.dayCount },
      { header: 'Holiday', value: (c) => c.holiday || '' },
        { header: 'Reference index', value: (c) => `${c.refIndex} ${c.tenor}` },
        { header: 'Type', value: (c) => c.type },
        { header: 'Risk currency', value: (c) => (c.riskCurrency ? 'Yes' : 'No') },
        { header: 'Status', value: (c) => c.status },
      ],
      rows
    );
    toast(`Exported ${rows.length} currencies`);
  };

  const columns = [
    {
      key: 'code',
      header: 'ISO Code',
      sortable: true,
      render: (c) => (
        <Link to={`${CURRENCY_BASE}/${c.id}`} className="ccy-code" onClick={(e) => e.stopPropagation()}>
          <Flag code={currencyFlagCode(c)} size={20} />
          {c.code}
        </Link>
      ),
    },
    { key: 'isoNumeric', header: 'ISO Numeric', headerWrap: true, sortable: true, render: (c) => <span className="muted num">{c.isoNumeric}</span> },
    { key: 'name', header: 'Name', sortable: true, wrap: true },
    { key: 'spotDays', header: 'Spot Days', headerWrap: true, sortable: true, render: (c) => <span className="num">{spotLabel(c.spotDays)}</span> },
    { key: 'decimals', header: 'Decimals', sortable: true, align: 'center', render: (c) => <span className="num">{c.decimals}</span> },
    { key: 'dayCount', header: 'Day Count', headerWrap: true, sortable: true },
    { key: 'holiday', header: 'Holiday', sortable: true, render: (c) => (c.holiday ? <span className="num">{c.holiday}</span> : <span className="muted">—</span>) },
    { key: 'refIndex', header: 'Ref. Index · Tenor', headerWrap: true, sortable: true, render: (c) => `${c.refIndex} · ${c.tenor}` },
    { key: 'type', header: 'Type', sortable: true, render: (c) => <CurrencyType type={c.type} risk={c.riskCurrency} /> },
    { key: 'status', header: 'Status', sortable: true, render: (c) => <StatusPill status={c.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (c) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${c.code}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(c)} />
        </span>
      ),
    },
  ];

  return (
    <Panel>
      <TableToolbar
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Search by ISO code, numeric code or name…"
        filters={[
          { key: 'type', label: 'Type', allLabel: 'All', value: type, options: CURRENCY_TYPES, onChange: setType },
          { key: 'country', label: 'Country', allLabel: 'All', value: country, options: countryOptions, onChange: setCountry },
          { key: 'dayCount', label: 'Day count', allLabel: 'All', value: dayCount, options: DAY_COUNTS, onChange: setDayCount },
          { key: 'status', label: 'Status', allLabel: 'All statuses', value: status, options: STATUSES, onChange: setStatus },
        ]}
        onExport={exportCsv}
      />
      <DataTable
        columns={columns}
        rows={rows}
        pageSize={10}
        onRowClick={(c) => navigate(`${CURRENCY_BASE}/${c.id}`)}
        empty={
          currencies.length === 0 ? (
            <EmptyState
              icon={CircleDollarSign}
              title="No currencies yet"
              description="Add the first currency to start defining settlement conventions."
              action={
                <Button block={false} onClick={() => navigate(`${CURRENCY_BASE}/new`)}>
                  <Plus size={16} />
                  New currency
                </Button>
              }
            />
          ) : (
            <EmptyState icon={SearchX} title="No matching currencies" description="Try a different search term or clear the filters." />
          )
        }
      />
      {dialogs}
    </Panel>
  );
}
