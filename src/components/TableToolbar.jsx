import { Download, X } from 'lucide-react';
import SearchField from './SearchField.jsx';
import { ALL } from './FilterSelect.jsx';
import FilterPanel, { ActiveFilters, isOn } from './FilterPanel.jsx';
import Button from './Button.jsx';
import IconButton from './IconButton.jsx';
import './TableToolbar.css';

/**
 * Standard bar above every data table: search, one Filter button, and export.
 * filters: [{ key, label, value, options, allLabel, onChange }] — shown inside the Filter panel (8 Dec 2026: filters no
 * longer line up in the bar); the ones narrowing the table show as small chips beside the button.
 * extra: the table's other filter controls (a date range, a text filter…) — also inside the panel; extraActive /
 * onClearExtra tie them into the count and Clear. aside: controls that stay in the bar (a sort, an "Advanced filters" button).
 * exportAsIcon: Export is an icon button by default (pass false for a labelled button); actions: extra buttons (e.g. "New …") placed after export, on the right
 */
export default function TableToolbar({ search, onSearch, searchPlaceholder, filters = [], onExport, exportAsIcon = true, actions, extra, extraActive = false, onClearExtra, aside }) {
  const count = filters.filter(isOn).length + (extraActive ? 1 : 0);
  const anyActive = Boolean(search) || count > 0;
  const clearFilters = () => {
    filters.forEach((f) => isOn(f) && f.onChange(ALL));
    onClearExtra?.();
  };
  const clearAll = () => {
    onSearch('');
    clearFilters();
  };

  return (
    <div className="table-toolbar">
      <SearchField className="table-toolbar__search" value={search} onChange={onSearch} placeholder={searchPlaceholder} />
      {(filters.length > 0 || extra) && <FilterPanel filters={filters} more={extra} count={count} onClearAll={clearFilters} />}
      <ActiveFilters filters={filters} />
      {aside}
      {anyActive && (
        <button type="button" className="table-toolbar__clear" onClick={clearAll}>
          <X size={14} />
          Clear
        </button>
      )}
      {(onExport || actions) && (
        <div className="table-toolbar__end">
          {onExport &&
            (exportAsIcon ? (
              <IconButton label="Export" variant="outline" onClick={onExport}>
                <Download size={17} />
              </IconButton>
            ) : (
              <Button variant="neutral" block={false} onClick={onExport}>
                <Download size={15} />
                Export
              </Button>
            ))}
          {actions}
        </div>
      )}
    </div>
  );
}
