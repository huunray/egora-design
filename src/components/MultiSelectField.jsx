import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Info, X } from 'lucide-react';
import SearchField from './SearchField.jsx';
import './TextField.css';
import './MultiSelectField.css';

const SHOWN = 5;

/**
 * Multi-select dropdown. Closed: "Select …" or "N selected". Open: search, a tick box per option (stays open while
 * you pick several), footer with Clear and Done. Under the field: small removable chips for the first 5 picks, then "+N".
 * options: [{ value, label }] (or strings). value: array of option values.
 */
export default function MultiSelectField({ label, options, value = [], onChange, placeholder = 'Select…', searchPlaceholder = 'Search…', required, error, disabled, info }) {
  const id = useId();
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const searchRef = useRef(null);
  const chipsRef = useRef(null);
  // fade the right edge while more chips are hidden to the right
  const [overflow, setOverflow] = useState(false);
  const measure = () => {
    const el = chipsRef.current;
    const next = Boolean(el) && el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setOverflow((o) => (o === next ? o : next));
  };
  useEffect(measure, [value.length]);
  const list = useMemo(() => options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)), [options]);
  const labelOf = (v) => list.find((o) => o.value === v)?.label ?? v;
  const needle = q.trim().toLowerCase();
  const shown = list.filter((o) => !needle || o.label.toLowerCase().includes(needle));

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => (document.removeEventListener('mousedown', away), document.removeEventListener('keydown', esc));
  }, [open]);

  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const extra = value.length - SHOWN;

  return (
    <div ref={ref} className={`field ms${error ? ' field--error' : ''}`}>
      <label className="field__label" htmlFor={id}>
        {label}
        {required && <span className="field__req">*</span>}
        {info && (
          <span className="field__info" title={info} aria-label={info} tabIndex={0}>
            <Info size={13} />
          </span>
        )}
      </label>
      <div className="field__control">
        <button
          id={id}
          type="button"
          className={`field__input ms__trigger${value.length ? '' : ' is-empty'}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => (setOpen((o) => !o), setQ(''))}
        >
          {value.length ? `${value.length} selected` : placeholder}
        </button>
        <ChevronDown className="field__chevron" size={16} />
        {open && (
          <div className="ms__pop" role="listbox" aria-multiselectable="true">
            <div className="ms__search">
              <SearchField value={q} onChange={setQ} placeholder={searchPlaceholder} inputRef={searchRef} />
            </div>
            <ul className="ms__list">
              {shown.map((o) => {
                const on = value.includes(o.value);
                return (
                  <li key={o.value}>
                    <button type="button" role="option" aria-selected={on} className={`ms__option${on ? ' is-on' : ''}`} onClick={() => toggle(o.value)}>
                      <span className="ms__box">{on && <Check size={12} strokeWidth={3} />}</span>
                      <span className="ms__text">{o.label}</span>
                      {o.meta && <small className="ms__meta">{o.meta}</small>}
                    </button>
                  </li>
                );
              })}
              {shown.length === 0 && <li className="ms__none">Nothing matches “{q}”.</li>}
            </ul>
            <div className="ms__foot">
              <button type="button" className="ms__clear" onClick={() => onChange([])} disabled={!value.length}>
                Clear
              </button>
              <button type="button" className="ms__done" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          </div>
        )}
      </div>
      {value.length > 0 && (
        <div
          className={`ms__chips${overflow ? ' is-overflow' : ''}`}
          ref={chipsRef}
          onScroll={measure}
          onWheel={(e) => {
            // a mouse wheel scrolls the one-line chip row sideways
            const el = e.currentTarget;
            if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) el.scrollLeft += e.deltaY;
          }}
        >
          {value.slice(0, SHOWN).map((v) => (
            <span key={v} className="ms__chip">
              {labelOf(v)}
              {!disabled && (
                <button type="button" aria-label={`Remove ${labelOf(v)}`} onClick={() => toggle(v)}>
                  <X size={11} />
                </button>
              )}
            </span>
          ))}
          {extra > 0 && (
            <button type="button" className="ms__chip ms__more" onClick={() => setOpen(true)} disabled={disabled}>
              +{extra}
            </button>
          )}
        </div>
      )}
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}
