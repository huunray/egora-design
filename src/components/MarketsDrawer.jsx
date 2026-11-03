import { useMemo, useState } from 'react';
import { LineChart, Percent, SearchX } from 'lucide-react';
import Drawer from './Drawer.jsx';
import Tabs from './Tabs.jsx';
import SearchField from './SearchField.jsx';
import DataTable from './DataTable.jsx';
import EmptyState from './EmptyState.jsx';
import ChangeIndicator from './ChangeIndicator.jsx';
import { INSTRUMENT_RATES, MARKET_RATES } from '../data/mockData.js';
import { formatDate } from '../utils/format.js';
import './MarketsDrawer.css';

const direction = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : 'flat');
const signed = (n, digits) => `${n > 0 ? '+' : ''}${n.toFixed(digits)}`;

const MARKET_COLUMNS = [
  {
    key: 'symbol',
    header: 'Instrument',
    render: (r) => (
      <span className="instrument">
        <b>{r.symbol}</b>
        <span>{r.name}</span>
      </span>
    ),
  },
  { key: 'last', header: 'Last', align: 'right', render: (r) => <span className="num">{r.last}</span> },
  {
    key: 'change',
    header: 'Change',
    align: 'right',
    width: 110,
    render: (r) => <ChangeIndicator value={`${signed(r.change, 2)}%`} direction={direction(r.change)} />,
  },
];

const RATE_COLUMNS = [
  { key: 'label', header: 'Instrument', render: (r) => <b className="instrument__label">{r.label}</b> },
  {
    key: 'maturity',
    header: 'Maturity',
    render: (r) => <span className="muted">{r.maturity ? formatDate(r.maturity) : 'Overnight'}</span>,
  },
  { key: 'rate', header: 'Yield', align: 'right', render: (r) => <b className="num">{r.rate}</b> },
  {
    key: 'change',
    header: 'Chg (bps)',
    align: 'right',
    width: 110,
    render: (r) => <ChangeIndicator value={signed(r.change, 0)} direction={direction(r.change)} />,
  },
];

const TABS = [
  { value: 'markets', label: 'Markets', icon: LineChart, data: MARKET_RATES, columns: MARKET_COLUMNS, fields: ['symbol', 'name'] },
  { value: 'rates', label: 'Rates', icon: Percent, data: INSTRUMENT_RATES, columns: RATE_COLUMNS, fields: ['label'] },
];

export default function MarketsDrawer({ open, onClose }) {
  const [tab, setTab] = useState('markets');
  const [query, setQuery] = useState('');
  const active = TABS.find((t) => t.value === tab);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return active.data
      .map((s) => ({
        ...s,
        items: s.items.filter((row) => !q || active.fields.some((f) => row[f].toLowerCase().includes(q))),
      }))
      .filter((s) => s.items.length > 0);
  }, [active, query]);

  const updatedAt = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Markets & rates"
      subtitle={
        <>
          <span className="live-dot" />
          Indicative · updated {updatedAt}
        </>
      }
      footer="Indicative rates for reference only. Deals are booked at the rate agreed with the counterparty."
    >
      <Tabs
        label="Market data"
        value={tab}
        onChange={(v) => {
          setTab(v);
          setQuery('');
        }}
        tabs={TABS.map((t) => ({ value: t.value, label: t.label, icon: t.icon, count: t.data.reduce((n, s) => n + s.items.length, 0) }))}
      />

      <div className="markets__search">
        <SearchField value={query} onChange={setQuery} placeholder={`Search ${active.label.toLowerCase()}…`} />
      </div>

      {sections.length === 0 ? (
        <EmptyState icon={SearchX} title="Nothing matches" description="Try a different instrument name or symbol." />
      ) : (
        sections.map((s) => (
          <section key={s.group} className="markets__section">
            <h3 className="markets__section-title">
              {s.group}
              <span>{s.items.length}</span>
            </h3>
            <DataTable columns={active.columns} rows={s.items} pageSize={50} />
          </section>
        ))
      )}
    </Drawer>
  );
}
