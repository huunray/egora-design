import { Hash, X } from 'lucide-react';
import './DateRangeFilter.css';
import './TextFilter.css';

/**
 * Compact "Label: value" text filter for table toolbars, styled like DateRangeFilter.
 * Pass it through TableToolbar's `extra` (with extraActive / onClearExtra so Clear empties it).
 */
export default function TextFilter({ label, value, onChange, placeholder = 'Any', icon: Icon = Hash }) {
  return (
    <label className={`date-range text-filter${value ? ' is-active' : ''}`}>
      <Icon size={15} className="date-range__icon" />
      <span className="date-range__label">{label}:</span>
      <input type="text" value={value} placeholder={placeholder} aria-label={label} onChange={(e) => onChange(e.target.value)} />
      {value && (
        <button type="button" className="text-filter__clear" aria-label={`Clear ${label}`} onClick={() => onChange('')}>
          <X size={13} />
        </button>
      )}
    </label>
  );
}
