import { CalendarDays } from 'lucide-react';
import './DateRangeFilter.css';
import { DateInput } from './DatePicker.jsx';

/**
 * Compact "Date: from – to" filter for table toolbars (ISO yyyy-mm-dd strings, either may be empty).
 * The caller decides what the days mean (Audits treats them as UTC days, end date included).
 */
export default function DateRangeFilter({ label = 'Date', from, to, onChange }) {
  const active = Boolean(from || to);
  return (
    <div className={`date-range${active ? ' is-active' : ''}`} role="group" aria-label={`${label} range`}>
      <CalendarDays size={15} className="date-range__icon" />
      <span className="date-range__label">{label}:</span>
      <DateInput aria-label={`${label} from`} value={from} max={to || undefined} onChange={(e) => onChange({ from: e.target.value, to })} />
      <span className="date-range__sep">–</span>
      <DateInput aria-label={`${label} to`} value={to} min={from || undefined} onChange={(e) => onChange({ from, to: e.target.value })} />
    </div>
  );
}
