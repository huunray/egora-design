import { useMemo, useState } from 'react';
import { SearchX } from 'lucide-react';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Callout from '../components/Callout.jsx';
import { allTradingBooks } from '../data/tradingBooks.js';
import { bookChanges } from '../data/bookAuthorities.js';
import '../components/ToggleField.css';
import './RolePages.css';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// working copy (Map bookId → access) → the record's book list, in trading-book order
export const draftToBooks = (draft) =>
  allTradingBooks()
    .filter((b) => draft.has(b.id))
    .map((b) => ({ bookId: b.id, access: draft.get(b.id) }));

/**
 * Configure › Books, shown in place on a role's view page (the page owns Save / Cancel in its header).
 * One On/Off switch per trading book. It edits the role's Book Authority record: a book already granted keeps its
 * access (View, or View + Trade); a book newly switched on is View + Trade; switching off removes it.
 * `draft` is the working copy (Map bookId → 'VIEW' | 'TRADE'), `saved` the approved book list.
 */
export default function RoleBooksConfig({ draft, saved, onChange }) {
  const [query, setQuery] = useState('');
  const [access, setAccess] = useState(ALL);
  const books = allTradingBooks();
  const savedAccess = useMemo(() => new Map(saved.map((b) => [b.bookId, b.access])), [saved]);

  // the list depends on the switches only while the Access filter is on, so paging survives a toggle
  const draftForFilter = access === ALL ? null : draft;
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => (access === ALL || (access === 'On') === draftForFilter.has(b.id)) && (!q || `${b.id} ${b.name}`.toLowerCase().includes(q)));
  }, [books, query, access, draftForFilter]);

  const changed = bookChanges(saved, draftToBooks(draft)).length;

  const toggle = (id) => {
    const next = new Map(draft);
    if (next.has(id)) next.delete(id);
    else next.set(id, savedAccess.get(id) ?? 'TRADE');
    onChange(next);
  };

  const columns = [
    { key: 'id', header: 'Book ID', sortable: true, render: (b) => <b className="ref">{b.id}</b> },
    { key: 'name', header: 'Book Name', sortable: true, wrap: true },
    { key: 'baseCurrency', header: 'Currency', sortable: true },
    {
      key: 'activate',
      header: 'Activate',
      render: (b) => {
        const on = draft.has(b.id);
        return (
          <span className="role-book-switch">
            <button type="button" role="switch" aria-checked={on} aria-label={`Activate ${b.name}`} className={`toggle${on ? ' is-on' : ''}`} onClick={() => toggle(b.id)}>
              <span className="toggle__knob" />
            </button>
            <span className={on ? 'is-on' : undefined}>{on ? 'On' : 'Off'}</span>
          </span>
        );
      },
    },
  ];

  return (
    <>
      {changed > 0 && <Callout tone="warning" title={`Not saved yet — ${plural(changed, 'book')} changed`} />}

      <Panel title="Configure Trading Books">
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by book ID or name…"
          filters={[{ key: 'access', label: 'Access', allLabel: 'All', value: access, options: ['On', 'Off'], onChange: setAccess }]}
        />
        <p className="role-count">
          <b>{rows.length}</b> {rows.length === 1 ? 'book' : 'books'} · <b>{draft.size}</b> on
        </p>
        <DataTable columns={columns} rows={rows} pageSize={25} compact empty={<EmptyState icon={SearchX} title="No matching books" description="Try a different book ID or name, or clear the filter." />} />
      </Panel>
    </>
  );
}
