import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import Pagination, { PAGE_SIZES } from './Pagination.jsx';
import './DataTable.css';

/**
 * columns: [{ key, header, align?, width?, sortable?, sortValue?(row), render?(row, index), wrap?, headerWrap? }]
 * Columns size to their content and the table scrolls sideways when it is too wide; the first column and the
 * row menu stay pinned. `sticky: 'left' | 'right'` sets that by hand.
 * wrap lets a cell's text wrap; headerWrap lets a long header wrap onto two lines.
 * totals: summary rows shown under the table (all pages); a column's `total(row)` renders its cell.
 * compact: tighter cells for wide tables (many numeric columns). rowClass(row) adds a class to a row.
 * Sorting and pagination are handled here so they work across the whole dataset.
 * Every table opens with an S/N column (8 Dec 2026): added here unless the table already has one (key sn / serial, or a
 * header S/N, SN, #, No.); serial={false} leaves it off.
 */
const SERIAL_HEAD = /^(s\/?n|s\.n\.?|s\/no|#|no\.?)$/i;
const hasSerial = (cols) => cols.some((c) => c.key === 'sn' || c.key === 'serial' || (typeof c.header === 'string' && SERIAL_HEAD.test(c.header.trim())));
const SERIAL = { key: '__sn', header: 'S/N', width: 56, render: (_r, i) => <span className="muted num">{i + 1}</span> };
// pageSizes: the rows-per-page choices when they differ from the standard ones
export default function DataTable({ columns: given, rows, rowKey = 'id', pageSize = 8, pageSizes = PAGE_SIZES, initialSort = null, empty, onRowClick, totals, compact = false, rowClass, serial = true }) {
  const [sort, setSort] = useState(initialSort);
  // the first column (the S/N) stays on the left and the row menu on the right while the rest scrolls past
  const columns = useMemo(
    () => (serial && !hasSerial(given) ? [SERIAL, ...given] : given).map((c, i) => (c.sticky || (i > 0 && c.key !== 'actions') ? c : { ...c, sticky: c.key === 'actions' ? 'right' : 'left' })),
    [given, serial]
  );
  // the lines beside the pinned columns only show when the table is wider than its box and scrolls sideways
  const wrapRef = useRef(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, []);
  const [page, setPage] = useState(1);
  // `pageSize` is the starting size; the rows-per-page dropdown overrides it
  const [size, setSize] = useState(pageSize);

  useEffect(() => setPage(1), [rows]);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    const get = col.sortValue ?? ((r) => r[col.key]);
    return [...rows].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      const cmp = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return sort.dir === 'asc' ? cmp : -cmp;
    });
  }, [rows, sort, columns]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / size));
  const offset = (page - 1) * size;
  const visible = sorted.slice(offset, offset + size);

  const changeSize = (n) => {
    setSize(n);
    setPage(1);
  };

  const cycleSort = (key) =>
    setSort((s) => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null));

  return (
    <>
      <div ref={wrapRef} className={`table-wrap${scrolls ? ' is-scrolling' : ''}`}>
        <table className={`table${compact ? ' table--compact' : ''}`}>
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key;
                const SortIcon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
                return (
                  <th
                    key={c.key}
                    className={`align-${c.align ?? 'left'}${c.headerWrap ? ' wrap-head' : ''}${c.sticky ? ` sticky-${c.sticky}` : ''}`}
                    style={{ width: c.width }}
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {c.sortable ? (
                      <button type="button" className={`table__sort${active ? ' is-active' : ''}`} onClick={() => cycleSort(c.key)}>
                        {c.header}
                        <SortIcon size={13} />
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length > 0 ? (
              visible.map((row, i) => (
                <tr
                  key={row[rowKey]}
                  className={[onRowClick && 'is-clickable', rowClass?.(row)].filter(Boolean).join(' ') || undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={`align-${c.align ?? 'left'}${c.wrap ? ' wrap' : ''}${c.sticky ? ` sticky-${c.sticky}` : ''}`}>
                      {c.render ? c.render(row, offset + i) : row[c.key]}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="table__empty">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
          {totals?.length > 0 && visible.length > 0 && (
            <tfoot>
              {totals.map((t, i) => (
                <tr key={t.key ?? i} className="table__total">
                  {columns.map((c) => (
                    <td key={c.key} className={`align-${c.align ?? 'left'}`}>
                      {c.total ? c.total(t) : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tfoot>
          )}
        </table>
      </div>
      {/* stays visible once there are more rows than the smallest size, so the size can always be changed back */}
      {sorted.length > Math.min(size, pageSizes[0]) && (
        <Pagination page={page} pageCount={pageCount} pageSize={size} total={sorted.length} onChange={setPage} onPageSizeChange={changeSize} pageSizes={pageSizes} />
      )}
    </>
  );
}
