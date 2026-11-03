import { Download, X } from 'lucide-react';
import SearchField from './SearchField.jsx';
import FilterSelect, { ALL } from './FilterSelect.jsx';
import Button from './Button.jsx';
import IconButton from './IconButton.jsx';
import './TableToolbar.css';

/**
 * Standard bar above every data table: search, dropdown filters, and export.
 * filters: [{ key, label, value, options, allLabel, onChange }]
 * exportAsIcon: Export is an icon button by default (pass false for a labelled button); actions: extra buttons (e.g. "New …") placed after export, on the right
 * extra: another control after the filters (e.g. a date range); extraActive / onClearExtra tie it into Clear
 */
export default function TableToolbar({ search, onSearch, searchPlaceholder, filters = [], onExport, exportAsIcon = true, actions, extra, extraActive = false, onClearExtra }) {
  const anyActive = Boolean(search) || filters.some((f) => f.value !== ALL) || extraActive;

  const clearAll = () => {
    onSearch('');
    filters.forEach((f) => f.onChange(ALL));
    onClearExtra?.();
  };

  return (
    <div className="table-toolbar">
      <SearchField className="table-toolbar__search" value={search} onChange={onSearch} placeholder={searchPlaceholder} />
      {filters.map(({ key, ...f }) => (
        <FilterSelect key={key} {...f} />
      ))}
      {extra}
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
