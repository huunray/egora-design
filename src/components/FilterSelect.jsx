import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { unzoom } from '../utils/pageZoom.js';
import './FilterSelect.css';

export const ALL = '__all__';

/**
 * Compact dropdown filter for table toolbars: "Status: All statuses ▾".
 * options: strings or { value, label }. The first entry is always "All" (value ALL).
 */
export default function FilterSelect({ label, value = ALL, options, allLabel = 'All', hideLabel = false, onChange }) {
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const open = pos !== null;

  // allLabel={null} drops the "All" entry for pickers that always have a value (e.g. rows per page)
  const items = [...(allLabel === null ? [] : [{ value: ALL, label: allLabel }]), ...options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))];
  const selected = items.find((o) => o.value === value) ?? items[0];
  const active = allLabel !== null && value !== ALL;

  const close = () => setPos(null);
  const toggle = () => {
    if (open) return close();
    const r = btnRef.current.getBoundingClientRect();
    // near the bottom of the screen (pagination bars) the list opens upward
    const listHeight = Math.min(280, window.innerHeight * 0.6);
    setPos(
      unzoom(
        r.bottom + 6 + listHeight > window.innerHeight
          ? { bottom: window.innerHeight - r.top + 6, left: r.left, minWidth: r.width }
          : { top: r.bottom + 6, left: r.left, minWidth: r.width }
      )
    );
  };

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector('[aria-selected="true"]')?.focus();
    const onPointer = (e) => {
      if (!btnRef.current.contains(e.target) && !listRef.current?.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        close();
        btnRef.current.focus();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const opts = [...listRef.current.querySelectorAll('[role="option"]')];
        const i = opts.indexOf(document.activeElement);
        opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length]?.focus();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    // the page scrolling closes the list, but scrolling the list itself (long ones like Role or Country) must not
    const onScroll = (e) => {
      if (!listRef.current?.contains(e.target)) close();
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const pick = (v) => {
    onChange(v);
    close();
    btnRef.current.focus();
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`filter-select${active ? ' is-active' : ''}${open ? ' is-open' : ''}`}
        aria-label={hideLabel ? label : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
      >
        {!hideLabel && <span className="filter-select__label">{label}:</span>}
        <span className="filter-select__value">{selected.label}</span>
        <ChevronDown size={15} className="filter-select__chevron" />
      </button>
      {open && (
        <div ref={listRef} className="filter-select__list" role="listbox" aria-label={label} style={pos}>
          {items.map((o) => {
            const isSel = o.value === selected.value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={isSel}
                className={`filter-select__option${isSel ? ' is-selected' : ''}`}
                onClick={() => pick(o.value)}
              >
                <span>{o.label}</span>
                {isSel && <Check size={14} />}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
