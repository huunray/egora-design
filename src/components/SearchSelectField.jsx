import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import SearchField from './SearchField.jsx';
import { unzoom } from '../utils/pageZoom.js';
import './TextField.css';
import './MultiSelectField.css';
import { expandAcronyms } from '../utils/fieldText.js';
import { flagFor } from '../utils/flagFor.js';
import Flag from './Flag.jsx';

/**
 * Single-select dropdown with a search box (the same look as MultiSelectField): closed it shows the chosen label;
 * open, a search and the options; picking one closes it.
 * options: [{ value, label, meta? }] (or strings). value: the chosen option's value.
 * The list floats over the page (portal, fixed), so a panel or card around the field never cuts it off.
 */
export default function SearchSelectField({ label, options, value = '', onChange, placeholder = 'Select…', searchPlaceholder = 'Search…', required, error, disabled }) {
  const id = useId();
  const ref = useRef(null);
  const searchRef = useRef(null);
  const popRef = useRef(null);
  const [pos, setPos] = useState(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = useMemo(() => options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)), [options]);
  const chosen = list.find((o) => o.value === value);
  const needle = q.trim().toLowerCase();
  const shown = list.filter((o) => !needle || `${o.label} ${o.meta ?? ''}`.toLowerCase().includes(needle));

  // under the field (or over it, near the bottom of the screen), at least as wide as it
  const place = () => {
    const r = ref.current?.querySelector('.ms__trigger')?.getBoundingClientRect();
    if (!r) return;
    const want = 60 + Math.min(220, shown.length * 40);
    const below = window.innerHeight - r.bottom - 8;
    const up = below < Math.min(want, 200) && r.top > below;
    const width = Math.max(r.width, 240);
    setPos(unzoom({ left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width, ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) }));
  };
  useLayoutEffect(() => {
    if (open) place();
    else setPos(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, shown.length]);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !ref.current?.contains(e.target) && !popRef.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && (e.stopPropagation(), setOpen(false));
    const move = (e) => (popRef.current?.contains(e.target) ? null : place());
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', move, true);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc, true);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', move, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (pos) searchRef.current?.focus({ preventScroll: true });
  }, [Boolean(pos)]);

  return (
    <div ref={ref} className={`field ms ss${error ? ' field--error' : ''}`}>
      {label && (
        <label className="field__label" htmlFor={id}>
          {expandAcronyms(label)}
          {required && <span className="field__req">*</span>}
        </label>
      )}
      <div className="field__control">
        <button id={id} type="button" className={`field__input ms__trigger${chosen ? '' : ' is-empty'}`} aria-haspopup="listbox" aria-expanded={open} disabled={disabled} onClick={() => (setOpen((o) => !o), setQ(''))}>
          {chosen ? chosen.label : placeholder}
        </button>
        <ChevronDown className="field__chevron" size={16} />
        {open &&
          pos &&
          createPortal(
            <div ref={popRef} className="ms__pop ms__pop--float" style={pos} role="listbox">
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
                      <span className="ms__text">
                        {flagFor(o) && <Flag code={flagFor(o)} size={18} className="dd-flag" />}
                        {expandAcronyms(o.label)}
                      </span>
                      {o.meta && <small className="ms__meta">{o.meta}</small>}
                      {on && <Check size={14} className="ss__tick" />}
                    </button>
                  </li>
                );
              })}
              {shown.length === 0 && <li className="ms__none">Nothing matches “{q}”.</li>}
            </ul>
            </div>,
            document.body
          )}
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}
