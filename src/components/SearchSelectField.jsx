import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import SearchField from './SearchField.jsx';
import './TextField.css';
import './MultiSelectField.css';

/**
 * Single-select dropdown with a search box (the same look as MultiSelectField): closed it shows the chosen label;
 * open, a search and the options; picking one closes it.
 * options: [{ value, label, meta? }] (or strings). value: the chosen option's value.
 */
export default function SearchSelectField({ label, options, value = '', onChange, placeholder = 'Select…', searchPlaceholder = 'Search…', required, error, disabled }) {
  const id = useId();
  const ref = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = useMemo(() => options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)), [options]);
  const chosen = list.find((o) => o.value === value);
  const needle = q.trim().toLowerCase();
  const shown = list.filter((o) => !needle || `${o.label} ${o.meta ?? ''}`.toLowerCase().includes(needle));

  useEffect(() => {
    if (!open) return undefined;
    searchRef.current?.focus();
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && (e.stopPropagation(), setOpen(false));
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc, true);
    return () => (document.removeEventListener('mousedown', away), document.removeEventListener('keydown', esc, true));
  }, [open]);

  return (
    <div ref={ref} className={`field ms ss${error ? ' field--error' : ''}`}>
      {label && (
        <label className="field__label" htmlFor={id}>
          {label}
          {required && <span className="field__req">*</span>}
        </label>
      )}
      <div className="field__control">
        <button id={id} type="button" className={`field__input ms__trigger${chosen ? '' : ' is-empty'}`} aria-haspopup="listbox" aria-expanded={open} disabled={disabled} onClick={() => (setOpen((o) => !o), setQ(''))}>
          {chosen ? chosen.label : placeholder}
        </button>
        <ChevronDown className="field__chevron" size={16} />
        {open && (
          <div className="ms__pop" role="listbox">
            <div className="ms__search">
              <SearchField value={q} onChange={setQ} placeholder={searchPlaceholder} inputRef={searchRef} />
            </div>
            <ul className="ms__list">
              {shown.map((o) => {
                const on = o.value === value;
                return (
                  <li key={o.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={on}
                      className={`ms__option ss__option${on ? ' is-on' : ''}`}
                      onClick={() => {
                        onChange(o.value);
                        setOpen(false);
                      }}
                    >
                      <span className="ms__text">{o.label}</span>
                      {o.meta && <small className="ms__meta">{o.meta}</small>}
                      {on && <Check size={14} className="ss__tick" />}
                    </button>
                  </li>
                );
              })}
              {shown.length === 0 && <li className="ms__none">Nothing matches “{q}”.</li>}
            </ul>
          </div>
        )}
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}
