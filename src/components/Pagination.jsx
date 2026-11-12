import { ChevronLeft, ChevronRight } from 'lucide-react';
import FilterSelect from './FilterSelect.jsx';
import { useAppVersion } from '../state/appVersion.js';
import './Pagination.css';

// 1 … 4 5 6 … 20 — first, last and the pages around the current one
function pageItems(page, count) {
  if (count <= 5) return Array.from({ length: count }, (_, i) => i + 1);
  const keep = new Set([1, count, page - 1, page, page + 1]);
  const out = [];
  let last = 0;
  for (let p = 1; p <= count; p += 1) {
    if (!keep.has(p)) continue;
    if (p - last > 1) out.push(p - last === 2 ? last + 1 : `gap${p}`);
    out.push(p);
    last = p;
  }
  return out;
}

export const PAGE_SIZES = [10, 20, 30, 50, 100];

// `pageSizes` replaces the standard rows-per-page choices (e.g. Deals: 8 / 16 / 32)
export default function Pagination({ page, pageCount, pageSize, total, onChange, onPageSizeChange, pageSizes = PAGE_SIZES }) {
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  // a table's own default (5, 8…) stays selectable
  const compact = useAppVersion() === 'v1';
  const sizes = [...new Set([...pageSizes, pageSize])].sort((a, b) => a - b);

  return (
    <div className="pagination">
      <span>
        Showing <b>{start}–{end}</b> of <b>{total}</b>
      </span>
      <div className="pagination__controls">
        <FilterSelect
          label="Rows per page"
          allLabel={null}
          hideLabel
          value={pageSize}
          options={sizes.map((n) => ({ value: n, label: String(n) }))}
          onChange={onPageSizeChange}
        />
        <div className="pagination__pages">
          <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => onChange(page - 1)}>
            <ChevronLeft size={16} />
          </button>
          {(compact ? pageItems(page, pageCount) : Array.from({ length: pageCount }, (_, i) => i + 1)).map((p) =>
            typeof p === 'string' ? (
              <span key={p} className="pagination__gap" aria-hidden="true">
                …
              </span>
            ) : (
            <button
              key={p}
              type="button"
              className={p === page ? 'is-active' : undefined}
              aria-current={p === page ? 'page' : undefined}
              onClick={() => onChange(p)}
            >
              {p}
            </button>
            )
          )}
          <button type="button" aria-label="Next page" disabled={page === pageCount} onClick={() => onChange(page + 1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
