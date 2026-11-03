import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRightLeft, MoreVertical, Plus, SearchX } from 'lucide-react';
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
import { currencyFlagCode, findCurrency, useCurrencies } from '../data/currencies.js';
import { pairLabel, pairsFor, usePairs } from '../data/currencyPairs.js';
import usePairActions, { PAIRS_BASE } from '../hooks/usePairActions.jsx';
import { downloadCsv } from '../utils/csv.js';
import './CurrenciesTable.css';

// Overlapping base/quote flags + "USD / EUR"
export function PairLabel({ pair, size = 18 }) {
  return (
    <span className="pair-cell">
      <span className="pair-cell__flags">
        <Flag code={currencyFlagCode(findCurrency(pair.base) ?? { code: pair.base })} size={size} />
        <Flag code={currencyFlagCode(findCurrency(pair.quote) ?? { code: pair.quote })} size={size} />
      </span>
      {pair.base} / {pair.quote}
    </span>
  );
}

// "CODE-Name" cell for a single side of the pair, e.g. "USD-US Dollar"
function CcyCell({ code }) {
  const c = findCurrency(code);
  return (
    <span className="pair-cell">
      <Flag code={currencyFlagCode(c ?? { code })} size={16} />
      {code}-{c?.name ?? code}
    </span>
  );
}

/**
 * Currency pairs. With `currency` (ISO code) it shows only pairs that include it, titled
 * "Currency pairs for USD", with "+ New currency pair" prefilled. On the full list, `?ccy=USD` pre-fills the search.
 */
export default function PairsTable({ currency }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const allPairs = usePairs();
  useCurrencies(); // re-render when currency names change
  const { itemsFor, dialogs } = usePairActions();
  const [query, setQuery] = useState(() => (currency ? '' : searchParams.get('ccy') ?? ''));
  const [base, setBase] = useState(ALL);
  const [quote, setQuote] = useState(ALL);

  const scoped = useMemo(() => (currency ? pairsFor(allPairs, currency) : allPairs), [allPairs, currency]);
  const codes = useMemo(() => [...new Set(scoped.flatMap((p) => [p.base, p.quote]))].sort(), [scoped]);

  const rows = useMemo(() => {
    const q = query.trim().toUpperCase().replace(/\s/g, '');
    return scoped.filter((p) => (base === ALL || p.base === base) && (quote === ALL || p.quote === quote) && (!q || pairLabel(p).includes(q)));
  }, [scoped, query, base, quote]);

  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_p, i) => <span className="muted num">{i + 1}</span> },
    { key: 'base', header: 'Base', sortable: true, sortValue: (p) => p.base, render: (p) => <CcyCell code={p.base} /> },
    { key: 'quote', header: 'Quote', sortable: true, sortValue: (p) => p.quote, render: (p) => <CcyCell code={p.quote} /> },
    { key: 'spotDays', header: 'Spot Days', align: 'center', sortable: true, render: (p) => <span className="num">{`T+${p.spotDays}`}</span> },
    { key: 'pointValue', header: 'Point Value', align: 'right', sortable: true, render: (p) => <span className="num">{p.pointValue}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (p) => <StatusPill status={p.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (p) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${pairLabel(p)}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(p)} />
        </span>
      ),
    },
  ];

  const newPair = () => navigate(`${PAIRS_BASE}/new${currency ? `?base=${currency}` : ''}`);

  const exportCsv = () => {
    downloadCsv(
      currency ? `${currency.toLowerCase()}-currency-pairs.csv` : 'currency-pairs.csv',
      [
        { header: 'Base', value: (p) => p.base },
        { header: 'Quote', value: (p) => p.quote },
        { header: 'Spot days', value: (p) => p.spotDays },
        { header: 'Point value', value: (p) => p.pointValue },
        { header: 'Rate type', value: (p) => p.rateType },
        { header: 'Basis point', value: (p) => p.basisPoint },
        { header: 'Rate reduction tolerance (%)', value: (p) => p.rateReductionTolerance },
        { header: 'Rate increase tolerance (%)', value: (p) => p.rateIncreaseTolerance },
        { header: 'Amount tolerance round-up', value: (p) => p.amountToleranceRoundUp },
        { header: 'Amount tolerance round-down', value: (p) => p.amountToleranceRoundDown },
        { header: 'Effective date', value: (p) => p.effectiveDate },
        { header: 'Status', value: (p) => p.status },
      ],
      rows
    );
    toast(`Exported ${rows.length} currency pairs`);
  };

  return (
    <Panel
      title={currency ? `Currency pairs for ${currency}` : undefined}
      count={currency ? scoped.length : undefined}
      description={currency ? `Every currency pair that includes ${currency}, in both directions.` : undefined}
      actions={
        currency && (
          <Button block={false} onClick={newPair}>
            <Plus size={16} />
            New currency pair
          </Button>
        )
      }
    >
      <TableToolbar
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Search currency pair, e.g. EUR/USD…"
        filters={[
          { key: 'base', label: 'Base', allLabel: 'All', value: base, options: codes, onChange: setBase },
          { key: 'quote', label: 'Quote', allLabel: 'All', value: quote, options: codes, onChange: setQuote },
        ]}
        onExport={exportCsv}
      />
      <DataTable
        columns={columns}
        rows={rows}
        pageSize={10}
        compact
        onRowClick={(p) => navigate(`${PAIRS_BASE}/${p.id}`)}
        empty={
          scoped.length === 0 ? (
            <EmptyState
              icon={ArrowRightLeft}
              title={currency ? `No currency pairs with ${currency} yet` : 'No currency pairs yet'}
              description="Set up a currency pair to start quoting and settling it."
              action={
                <Button block={false} onClick={newPair}>
                  <Plus size={16} />
                  New currency pair
                </Button>
              }
            />
          ) : (
            <EmptyState icon={SearchX} title="No matching currency pairs" description="Try a different search term or clear the filters." />
          )
        }
      />
      {dialogs}
    </Panel>
  );
}
