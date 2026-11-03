import { useMemo, useState } from 'react';
import { SearchX } from 'lucide-react';
import Drawer from './Drawer.jsx';
import SearchField from './SearchField.jsx';
import FilterSelect, { ALL } from './FilterSelect.jsx';
import StatusPill from './StatusPill.jsx';
import EmptyState from './EmptyState.jsx';
import './RecordPicker.css';

/**
 * Slide-over list for jumping between records on a details page.
 * items: [{ id, title, subtitle, meta, status, search }] — `search` is the text matched by the search box.
 */
export default function RecordPicker({ open, onClose, title, items, currentId, onSelect, searchPlaceholder = 'Search…', statuses = [], side = 'left' }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(ALL);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => (status === ALL || it.status === status) && (!q || it.search.toLowerCase().includes(q)));
  }, [items, query, status]);

  return (
    <Drawer open={open} onClose={onClose} title={title} subtitle={`${items.length} records`} side={side}>
      <div className="picker__filters">
        <SearchField className="picker__search" value={query} onChange={setQuery} placeholder={searchPlaceholder} />
        {statuses.length > 0 && (
          <FilterSelect label="Status" allLabel="All statuses" value={status} options={statuses} onChange={setStatus} />
        )}
      </div>

      {filtered.length > 0 ? (
        <ul className="picker__list">
          {filtered.map((it) => {
            const isCurrent = it.id === currentId;
            return (
              <li key={it.id}>
                <button
                  type="button"
                  className={`picker__item${isCurrent ? ' is-current' : ''}`}
                  aria-current={isCurrent ? 'true' : undefined}
                  onClick={() => onSelect(it.id)}
                >
                  <span className="picker__row">
                    <span className="picker__title">{it.title}</span>
                    {isCurrent && <span className="picker__current">Current</span>}
                  </span>
                  <span className="picker__subtitle">{it.subtitle}</span>
                  <span className="picker__row picker__row--bottom">
                    <span className="picker__meta">{it.meta}</span>
                    {it.status && <StatusPill status={it.status} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState icon={SearchX} title="Nothing matches" description="Try a different search term or status." />
      )}
    </Drawer>
  );
}
