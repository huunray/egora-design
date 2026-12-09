import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ListFilter, X } from 'lucide-react';
import FilterSelect, { ALL } from './FilterSelect.jsx';
import { unzoom } from '../utils/pageZoom.js';
import './FilterPanel.css';

// a filter with this many choices or fewer shows them as chips; a longer list gets a compact dropdown
const CHIP_LIMIT = 8;
const WIDTH = 360;
const itemsOf = (f) => [...(f.allLabel === null ? [] : [{ value: ALL, label: 'All' }]), ...f.options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))];
export const isOn = (f) => f.allLabel !== null && f.value !== undefined && f.value !== ALL;

/**
 * The one way a table is filtered (8 Dec 2026): a "Filter" button beside the search opens a panel with every filter
 * the table has. Short lists are chips, long ones a compact dropdown; `more` holds the table's other controls (date
 * ranges, a text filter…). Filters apply as they are picked; Clear all resets them, Done closes.
 * filters: [{ key, label, value, options, allLabel, onChange }] as for FilterSelect. count: how many are narrowing.
 */
export default function FilterPanel({ filters = [], more, count = 0, onClearAll }) {
  const btn = useRef(null);
  const pop = useRef(null);
  const [pos, setPos] = useState(null);
  const titleId = useId();
  const open = pos !== null;

  const close = (focus = false) => {
    setPos(null);
    if (focus) btn.current?.focus();
  };
  const toggle = () => {
    if (open) return close();
    const r = btn.current.getBoundingClientRect();
    const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const w = WIDTH * z;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    return setPos(unzoom({ left, top: r.bottom + 8 }));
  };

  useEffect(() => {
    if (!open) return undefined;
    pop.current?.focus({ preventScroll: true });
    // a click on the page closes it; clicks in its own pop-ups (date pickers, dropdown lists, drawn outside the app) do not
    const root = document.getElementById('root');
    const away = (e) => {
      if (btn.current?.contains(e.target) || pop.current?.contains(e.target)) return;
      if (root?.contains(e.target)) close();
    };
    const esc = (e) => {
      if (e.key !== 'Escape' || document.querySelector('.dp-pop, .dd-pop')) return;
      close(true);
    };
    const scroll = (e) => (e.target === document || root?.contains(e.target)) && close();
    const resize = () => close();
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', resize);
    };
  }, [open]);

  return (
    <>
      <button ref={btn} type="button" className={`filter-btn${count ? ' is-active' : ''}${open ? ' is-open' : ''}`} aria-haspopup="dialog" aria-expanded={open} onClick={toggle}>
        <ListFilter size={15} />
        <span>Filter</span>
        {count > 0 && <b className="filter-btn__count">{count}</b>}
      </button>
      {open &&
        createPortal(
          <div ref={pop} className="filter-pop" role="dialog" aria-labelledby={titleId} tabIndex={-1} style={{ ...pos, width: WIDTH }}>
            <header className="filter-pop__head">
              <h3 id={titleId}>Filter</h3>
              {count > 0 && <span className="filter-pop__on">{count} on</span>}
              <button type="button" className="filter-pop__close" aria-label="Close filters" onClick={() => close(true)}>
                <X size={15} />
              </button>
            </header>
            <div className="filter-pop__body">
              {filters.map((f) => (
                <FilterGroup key={f.key} f={f} />
              ))}
              {more && <div className="filter-pop__more">{more}</div>}
            </div>
            <footer className="filter-pop__foot">
              <button type="button" className="filter-pop__clear" disabled={!count} onClick={onClearAll}>
                Clear all
              </button>
              <button type="button" className="filter-pop__done" onClick={() => close(true)}>
                Done
              </button>
            </footer>
          </div>,
          document.body
        )}
    </>
  );
}

function FilterGroup({ f }) {
  const id = useId();
  const items = itemsOf(f);
  const value = f.value ?? (f.allLabel === null ? items[0]?.value : ALL);
  return (
    <section className="filter-pop__group" aria-labelledby={id}>
      <h4 id={id}>{f.label}</h4>
      {items.length <= CHIP_LIMIT + (f.allLabel === null ? 0 : 1) ? (
        <div className="filter-pop__chips" role="radiogroup" aria-labelledby={id}>
          {items.map((o) => {
            const on = o.value === value;
            return (
              <button key={o.value} type="button" role="radio" aria-checked={on} className={`filter-chip${on ? ' is-on' : ''}`} onClick={() => f.onChange(o.value)}>
                {on && <Check size={12} strokeWidth={2.6} />}
                {o.value === ALL ? f.allLabel ?? 'All' : o.label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="filter-pop__select">
          <FilterSelect label={f.label} hideLabel value={f.value} options={f.options} allLabel={f.allLabel} onChange={f.onChange} />
        </div>
      )}
    </section>
  );
}

/** The filters that are narrowing the table, as small chips beside the Filter button; × clears one. */
export function ActiveFilters({ filters }) {
  const on = filters.filter(isOn);
  if (!on.length) return null;
  return on.map((f) => {
    const label = itemsOf(f).find((o) => o.value === f.value)?.label ?? f.value;
    return (
      <span key={f.key} className="filter-on">
        <span className="filter-on__label">{f.label}:</span>
        <b>{label}</b>
        <button type="button" aria-label={`Clear ${f.label}`} onClick={() => f.onChange(ALL)}>
          <X size={11} strokeWidth={2.4} />
        </button>
      </span>
    );
  });
}
