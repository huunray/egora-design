import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, MoreVertical, Plus, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import Flag from '../components/Flag.jsx';
import { useToast } from '../components/Toast.jsx';
import { centreFor, useCalendars } from '../data/holidayCalendars.js';
import { useCountries } from '../data/countries.js';
import useCalendarActions, { CALENDAR_BASE, CAN_EDIT_CALENDARS, NO_PERMISSION } from '../hooks/useCalendarActions.jsx';
import { downloadCsv } from '../utils/csv.js';
import './HolidayPages.css';

export default function CalendarListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const calendars = useCalendars();
  const countries = useCountries();
  const { itemsFor, dialogs } = useCalendarActions();
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState(ALL);
  const [currency, setCurrency] = useState(ALL);

  // the country a calendar belongs to: its financial centre's country (NGLAG → Nigeria)
  const countryOf = useCallback(
    (c) => centreFor(c.code)?.country ?? countries.find((x) => x.iso2 === c.code.slice(0, 2))?.name ?? c.code.slice(0, 2),
    [countries]
  );
  const countryOptions = useMemo(() => [...new Set(calendars.map(countryOf))].sort(), [calendars, countryOf]);
  const currencyOptions = useMemo(() => [...new Set(calendars.map((c) => c.currency).filter(Boolean))].sort(), [calendars]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return calendars.filter(
      (c) =>
        (country === ALL || countryOf(c) === country) &&
        (currency === ALL || c.currency === currency) &&
        (!q || [c.code, c.name, countryOf(c)].some((v) => v.toLowerCase().includes(q)))
    );
  }, [calendars, countryOf, query, country, currency]);

  const exportCsv = () => {
    downloadCsv(
      'holiday-calendars.csv',
      [
        { header: 'Calendar ISO code', value: (c) => c.code },
        { header: 'Name', value: (c) => c.name },
        { header: 'Country', value: (c) => countryOf(c) },
        { header: 'Currency', value: (c) => c.currency },
        { header: 'Generic dates', value: (c) => c.generic.length },
        { header: 'Specific dates', value: (c) => c.specific.length },
        { header: 'Version', value: (c) => c.version },
        { header: 'Status', value: (c) => c.status },
      ],
      rows
    );
    toast(`Exported ${rows.length} calendars`);
  };

  const columns = [
    {
      key: 'code',
      header: 'Calendar ISO Code',
      headerWrap: true,
      sortable: true,
      render: (c) => (
        <Link to={`${CALENDAR_BASE}/${c.id}`} className="cell-link cal-cell" onClick={(e) => e.stopPropagation()}>
          <Flag code={centreFor(c.code)?.iso2 ?? c.code.slice(0, 2)} size={20} />
          <span className="ref">{c.code}</span>
        </Link>
      ),
    },
    { key: 'name', header: 'Name', sortable: true, wrap: true },
    { key: 'country', header: 'Country', sortable: true, wrap: true, sortValue: (c) => countryOf(c), render: (c) => countryOf(c) },
    { key: 'currency', header: 'Currency', sortable: true, render: (c) =>
        c.currency ? (
          <Link to="/static-data/currency/currency-definition" className="code-link" title={`Open ${c.currency} in Currency`} onClick={(e) => e.stopPropagation()}>
            {c.currency}
          </Link>
        ) : (
          <span className="muted">—</span>
        ) },
    { key: 'generic', header: 'Generic Dates', headerWrap: true, align: 'right', sortable: true, sortValue: (c) => c.generic.length, render: (c) => <span className="num">{c.generic.length}</span> },
    { key: 'specific', header: 'Specific Dates', headerWrap: true, align: 'right', sortable: true, sortValue: (c) => c.specific.length, render: (c) => <span className="num">{c.specific.length}</span> },
    { key: 'version', header: 'Version', sortable: true, render: (c) => <span className="muted num">v{c.version}</span> },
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
    <div className="holiday-page">
      <PageHeader
        title="Holiday Calendar"
        subtitle="Define and manage holiday calendars used in the Treasury application."
        actions={
          <span title={CAN_EDIT_CALENDARS ? undefined : NO_PERMISSION}>
            <Button block={false} disabled={!CAN_EDIT_CALENDARS} onClick={() => navigate(`${CALENDAR_BASE}/new`)}>
              <Plus size={16} />
              New calendar
            </Button>
          </span>
        }
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by calendar code, name or country…"
          filters={[
            { key: 'country', label: 'Country', allLabel: 'All', value: country, options: countryOptions, onChange: setCountry },
            { key: 'currency', label: 'Currency', allLabel: 'All', value: currency, options: currencyOptions, onChange: setCurrency },
          ]}
          onExport={exportCsv}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(c) => navigate(`${CALENDAR_BASE}/${c.id}`)}
          empty={
            calendars.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No calendars yet"
                description="Add the first calendar so settlement and maturity dates can skip holidays."
                action={
                  <Button block={false} disabled={!CAN_EDIT_CALENDARS} onClick={() => navigate(`${CALENDAR_BASE}/new`)}>
                    <Plus size={16} />
                    New calendar
                  </Button>
                }
              />
            ) : (
              <EmptyState icon={SearchX} title="No matching calendars" description="Try a different search term or clear the filters." />
            )
          }
        />
        {dialogs}
      </Panel>
    </div>
  );
}
