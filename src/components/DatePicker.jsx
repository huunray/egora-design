import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { unzoom } from '../utils/pageZoom.js';
import { installLabelFix } from './labelOpensDesigned.js';
import './Dropdown.css';

installLabelFix();

/*
 * The app's date picker (replaces the browser's own date box, Dec 2026). A button that looks like the field and shows
 * dd/mm/yyyy, and a calendar that opens under it: month and year at the top with ‹ ›, a click on the title switches to
 * months then years, Mon–Sun weeks, today ringed, the picked day filled, days outside min / max greyed, and Today /
 * Clear at the bottom. Keys: arrows move a day / week, Page Up / Down a month, Enter picks, Esc closes.
 * A hidden native <input type="date"> stays underneath with the same id and value for labels and the quick fill.
 * value / min / max: 'yyyy-mm-dd' · onChange(value)
 */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const parts = (s) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? { y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)) - 1, d: Number(s.slice(8, 10)) } : null);
const shift = (s, days) => {
  const p = parts(s);
  const dt = new Date(p.y, p.m, p.d + days);
  return iso(dt.getFullYear(), dt.getMonth(), dt.getDate());
};
const today = () => {
  const n = new Date();
  return iso(n.getFullYear(), n.getMonth(), n.getDate());
};
export const showDate = (s) => (parts(s) ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');

export default function DatePicker({ id, name, value, onChange, min, max, disabled = false, readOnly = false, required, invalid, placeholder = 'dd/mm/yyyy', className = 'field__input', ariaLabel }) {
  const autoId = useId();
  const nativeId = id ?? autoId;
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const [view, setView] = useState('days'); // days | months | years
  const start = parts(value) ?? parts(today());
  const [month, setMonth] = useState({ y: start.y, m: start.m });
  const [focus, setFocus] = useState(value || today());
  const out = (s) => (min && s < min) || (max && s > max);

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const h = 340;
    const up = window.innerHeight - r.bottom < h + 8 && r.top > h;
    setPos(unzoom({ left: Math.min(r.left, window.innerWidth - 300), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) }));
  };
  const show = () => {
    if (disabled || readOnly) return;
    const p = parts(value) ?? parts(today());
    setMonth({ y: p.y, m: p.m });
    setFocus(value || today());
    setView('days');
    setOpen(true);
  };
  const close = (f = true) => {
    setOpen(false);
    if (f) btnRef.current?.focus();
  };
  const pick = (s) => {
    if (out(s)) return;
    onChange?.(s);
    close();
  };
  useLayoutEffect(() => {
    if (open) place();
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !btnRef.current?.contains(e.target) && !popRef.current?.contains(e.target) && close(false);
    const move = (e) => (popRef.current?.contains(e.target) ? null : place());
    document.addEventListener('mousedown', away);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', move, true);
    return () => {
      document.removeEventListener('mousedown', away);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', move, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  // the focused day follows the keys and keeps its month on screen
  const go = (s) => {
    const p = parts(s);
    setFocus(s);
    setMonth({ y: p.y, m: p.m });
  };
  const onKey = (e) => {
    if (!open) {
      if (['ArrowDown', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    const keys = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') close(false);
    else if (view === 'days' && keys[e.key]) {
      e.preventDefault();
      go(shift(focus, keys[e.key]));
    } else if (view === 'days' && (e.key === 'PageUp' || e.key === 'PageDown')) {
      e.preventDefault();
      const p = parts(focus);
      const dt = new Date(p.y, p.m + (e.key === 'PageUp' ? -1 : 1), 1);
      go(iso(dt.getFullYear(), dt.getMonth(), Math.min(p.d, new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate())));
    } else if (view === 'days' && e.key === 'Enter') {
      e.preventDefault();
      pick(focus);
    }
  };
  const moveMonth = (n) => setMonth(({ y, m }) => ({ y: y + Math.floor((m + n) / 12), m: (((m + n) % 12) + 12) % 12 }));

  // the grid: Monday-first weeks covering the month
  const first = new Date(month.y, month.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => {
    const dt = new Date(month.y, month.m, i - lead + 1);
    return { s: iso(dt.getFullYear(), dt.getMonth(), dt.getDate()), d: dt.getDate(), other: dt.getMonth() !== month.m };
  });
  const weeks = cells.slice(35).every((c) => c.other) ? 5 : 6;
  const now = today();
  const yearStart = month.y - (month.y % 12);

  return (
    <>
      <input id={nativeId} name={name} type="date" className="dd-native" tabIndex={-1} aria-hidden="true" value={value ?? ''} min={min} max={max} disabled={disabled} readOnly={readOnly} required={required} onChange={(e) => onChange?.(e.target.value)} onFocus={() => btnRef.current?.focus()} />
      <button
        ref={btnRef}
        type="button"
        className={`${className} dd-trigger dp-trigger${open ? ' is-open' : ''}${value ? '' : ' is-placeholder'}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel ? `${ariaLabel}${value ? `, ${showDate(value)}` : ''}` : undefined}
        aria-labelledby={ariaLabel ? undefined : `${nativeId}-label`}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        aria-readonly={readOnly || undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={onKey}
      >
        <span className="dd-trigger__text">{value ? showDate(value) : placeholder}</span>
        <CalendarDays className="dd-trigger__chev dp-trigger__icon" size={16} aria-hidden="true" />
      </button>
      {open &&
        pos &&
        createPortal(
          <div ref={popRef} className="dp-pop" style={pos} role="dialog" aria-label="Choose a date" onKeyDown={onKey}>
            <div className="dp-head">
              <button type="button" className="dp-nav" aria-label={view === 'years' ? 'Earlier years' : view === 'months' ? 'Previous year' : 'Previous month'} onClick={() => (view === 'days' ? moveMonth(-1) : view === 'months' ? moveMonth(-12) : moveMonth(-144))}>
                <ChevronLeft size={16} />
              </button>
              <button type="button" className="dp-title" onClick={() => setView((v) => (v === 'days' ? 'months' : v === 'months' ? 'years' : 'days'))}>
                {view === 'days' ? `${MONTHS[month.m]} ${month.y}` : view === 'months' ? month.y : `${yearStart} – ${yearStart + 11}`}
              </button>
              <button type="button" className="dp-nav" aria-label={view === 'years' ? 'Later years' : view === 'months' ? 'Next year' : 'Next month'} onClick={() => (view === 'days' ? moveMonth(1) : view === 'months' ? moveMonth(12) : moveMonth(144))}>
                <ChevronRight size={16} />
              </button>
            </div>
            {view === 'days' && (
              <div className="dp-grid" role="grid">
                {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((w) => (
                  <span key={w} className="dp-wd" aria-hidden="true">
                    {w}
                  </span>
                ))}
                {cells.slice(0, weeks * 7).map((c) => (
                  <button
                    key={c.s}
                    type="button"
                    role="gridcell"
                    tabIndex={-1}
                    aria-selected={c.s === value}
                    aria-label={showDate(c.s)}
                    disabled={Boolean(out(c.s))}
                    className={`dp-day${c.other ? ' is-other' : ''}${c.s === value ? ' is-on' : ''}${c.s === now ? ' is-today' : ''}${c.s === focus ? ' is-focus' : ''}`}
                    onClick={() => pick(c.s)}
                  >
                    {c.d}
                  </button>
                ))}
              </div>
            )}
            {view === 'months' && (
              <div className="dp-months">
                {MONTHS.map((mn, i) => (
                  <button key={mn} type="button" className={`dp-cell${i === month.m ? ' is-on' : ''}`} onClick={() => (setMonth((x) => ({ ...x, m: i })), setView('days'))}>
                    {mn.slice(0, 3)}
                  </button>
                ))}
              </div>
            )}
            {view === 'years' && (
              <div className="dp-months">
                {Array.from({ length: 12 }, (_, i) => yearStart + i).map((yy) => (
                  <button key={yy} type="button" className={`dp-cell${yy === month.y ? ' is-on' : ''}`} onClick={() => (setMonth((x) => ({ ...x, y: yy })), setView('months'))}>
                    {yy}
                  </button>
                ))}
              </div>
            )}
            <div className="dp-foot">
              <button type="button" className="dp-link" disabled={Boolean(out(now))} onClick={() => pick(now)}>
                Today
              </button>
              {!required && value && (
                <button type="button" className="dp-link dp-link--muted" onClick={() => (onChange?.(''), close())}>
                  Clear
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

/** A drop-in for <input type="date"> (same props): value, onChange(event), min, max, className, aria-label. */
export function DateInput({ value, onChange, className, 'aria-label': ariaLabel, ...props }) {
  return <DatePicker {...props} value={value} ariaLabel={ariaLabel} className={className ? `${className}${/field__input/.test(className) ? '' : ' field__input'}` : 'dd-bare'} onChange={(v) => onChange?.({ target: { value: v }, currentTarget: { value: v } })} />;
}

/** An <input> whose type may be 'date' (table cells, test inputs): the date picker for dates, the native input otherwise. */
export function Input(props) {
  return props.type === 'date' ? <DateInput {...props} /> : <input {...props} />;
}
