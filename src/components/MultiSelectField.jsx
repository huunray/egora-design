import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Lock, X } from 'lucide-react';
import SearchField from './SearchField.jsx';
import './TextField.css';
import './MultiSelectField.css';
import InfoTip from './InfoTip.jsx';
import { expandAcronyms } from '../utils/fieldText.js';
import { flagFor } from '../utils/flagFor.js';
import Flag from './Flag.jsx';
import { unzoom } from '../utils/pageZoom.js';

const SHOWN = 5;

/**
 * Multi-select dropdown. Closed: "Select …" or "N selected". Open: search, a tick box per option (stays open while
 * you pick several), footer with Clear and Done. Under the field: small removable chips for the first 5 picks, then "+N".
 * options: [{ value, label, locked? }] (or strings); a locked option is always ticked and can't be cleared. value: array of option values.
 * summary: text for the closed field instead of "N selected"; chips={false} drops the chips under the field.
 */
export default function MultiSelectField({ label, options, value = [], onChange, placeholder = 'Select…', searchPlaceholder = 'Search…', required, error, disabled, info, summary, chips = true }) {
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

  // the list floats over the page (22 Dec 2026), so a dialog or panel never clips it: under the field, or over it near
  // the bottom of the screen, at least as wide as the field
  const popRef = useRef(null);
  const [pos, setPos] = useState(null);
  const place = () => {
    const r = ref.current?.querySelector('.ms__trigger')?.getBoundingClientRect();
    if (!r) return;
    const want = 110 + Math.min(240, shown.length * 36);
    const below = window.innerHeight - r.bottom - 8;
    const up = below < Math.min(want, 260) && r.top > below;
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

  const lockedVals = list.filter((o) => o.locked).map((o) => o.value);
  const toggle = (v) => !lockedVals.includes(v) && onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const extra = value.length - SHOWN;

  return (
    <div ref={ref} className={`field ms${error ? ' field--error' : ''}`}>
      <label className="field__label" htmlFor={id}>
        {expandAcronyms(label)}
        {required && <span className="field__req">*</span>}
        {info && (
          <InfoTip text={info} label={label} />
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
          {summary ?? (value.length ? `${value.length} selected` : placeholder)}
        </button>
        <ChevronDown className="field__chevron" size={16} />
        {open && pos && createPortal(
          <div ref={popRef} className="ms__pop ms__pop--float" style={pos} role="listbox" aria-multiselectable="true">
            <div className="ms__search">
              <SearchField value={q} onChange={setQ} placeholder={searchPlaceholder} inputRef={searchRef} />
            </div>
            <ul className="ms__list">
              {shown.map((o) => {
                const on = o.locked || value.includes(o.value);
                return (
                  <li key={o.value}>
                    <button type="button" role="option" aria-selected={on} aria-disabled={o.locked || undefined} className={`ms__option${on ? ' is-on' : ''}${o.locked ? ' is-locked' : ''}`} onClick={() => toggle(o.value)}>
                      <span className="ms__box">{on && <Check size={12} strokeWidth={3} />}</span>
                      <span className="ms__text">
                        {flagFor(o) && <Flag code={flagFor(o)} size={18} className="dd-flag" />}
                        {expandAcronyms(o.label)}
                      </span>
                      {o.meta && <small className="ms__meta">{o.meta}</small>}
                      {o.locked && <Lock className="ms__lock" size={12} aria-label="Always on" />}
                    </button>
                  </li>
                );
              })}
              {shown.length === 0 && <li className="ms__none">Nothing matches “{q}”.</li>}
            </ul>
            <div className="ms__foot">
              <button type="button" className="ms__clear" onClick={() => onChange(lockedVals)} disabled={!value.some((v) => !lockedVals.includes(v))}>
                Clear
              </button>
              <button type="button" className="ms__done" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
      </div>
      {chips && value.length > 0 && (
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
