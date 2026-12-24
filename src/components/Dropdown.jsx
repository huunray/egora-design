import { Children, isValidElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import { unzoom } from '../utils/pageZoom.js';
import { installLabelFix } from './labelOpensDesigned.js';
import './Dropdown.css';
import { expandAcronyms } from '../utils/fieldText.js';
import { flagFor } from '../utils/flagFor.js';
import Flag from './Flag.jsx';

installLabelFix();

/*
 * The app's dropdown (replaces the browser's own <select> list, Dec 2026). A button that looks like the field, and a
 * list that opens under it (or above, near the bottom of the screen): the picked option ticked, a search box when the
 * list is long, full keyboard use (↑ ↓ Home End, Enter, Esc, type to jump). A hidden native <select> stays underneath
 * with the same id, value and options, so labels, forms and the create pages' quick fill keep working.
 * options: [{ value, label, short?, hint?, tag?, tagTone?, disabled? }]; tag is a small code chip at the right of the option (23 Dec 2026) · onChange(value); hint is a small line under the option (what it means); short is what the closed field shows when the list text is long
 */
export default function Dropdown({ id, name, value, options, onChange, placeholder = 'Select…', disabled = false, clearable = false, required, invalid, className = 'field__input', ariaLabel, title, searchable, onMouseDown }) {
  const autoId = useId();
  const nativeId = id ?? autoId;
  const listId = `${nativeId}-list`;
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(-1);
  const typed = useRef({ text: '', at: 0 });
  const str = (v) => (v == null ? '' : String(v));
  const items = useMemo(() => [...(clearable && options.length ? [{ value: '', label: placeholder, placeholder: true }] : []), ...options.map((o) => ({ ...o, value: str(o.value), label: expandAcronyms(o.label), flagCode: flagFor(o) }))], [options, placeholder, clearable, required]);
  const chosen = items.find((o) => o.value === str(value) && !o.placeholder);
  const long = searchable ?? options.length > 8;
  const shown = useMemo(() => (q.trim() ? items.filter((o) => !o.placeholder && `${o.label} ${o.hint ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())) : items), [items, q]);

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const want = Math.min(320, 44 + shown.length * 34 + (long ? 44 : 0));
    const below = window.innerHeight - r.bottom - 8;
    const up = below < Math.min(want, 220) && r.top > below;
    // directly under the field (or over it), exactly as wide as it — only a very narrow field gets a wider list
    const width = Math.max(r.width, 160);
    setPos(unzoom({ left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width, ...(up ? { bottom: window.innerHeight - r.top + 4, maxHeight: Math.min(320, r.top - 12) } : { top: r.bottom + 4, maxHeight: Math.min(320, below) }) }));
  };
  const show = () => {
    if (disabled) return;
    setQ('');
    setActive(Math.max(0, items.findIndex((o) => o.value === str(value))));
    setOpen(true);
  };
  const close = (focus = true) => {
    setOpen(false);
    if (focus) btnRef.current?.focus();
  };
  const pick = (o) => {
    if (!o || o.disabled) return;
    if (o.value !== str(value)) onChange?.(o.value);
    close();
  };
  useLayoutEffect(() => {
    if (open) place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, shown.length]);
  useEffect(() => {
    if (!open) return undefined;
    if (long) searchRef.current?.focus();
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
  // keep the highlighted option in view
  useEffect(() => {
    if (open) popRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const step = (from, dir) => {
    let i = from;
    for (let n = 0; n < shown.length; n += 1) {
      i = (i + dir + shown.length) % shown.length;
      if (!shown[i].disabled) return i;
    }
    return from;
  };
  const onKey = (e) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') close(false);
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => step(a, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => step(a, -1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(step(-1, 1));
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(step(shown.length, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(shown[active]);
    } else if (!long && e.key.length === 1) {
      // type to jump to the first option starting with what was typed
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const i = shown.findIndex((o) => !o.disabled && String(o.label).toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <>
      <select id={nativeId} name={name} className="dd-native" tabIndex={-1} aria-hidden="true" value={str(value)} disabled={disabled} required={required} onChange={(e) => onChange?.(e.target.value)} onFocus={() => btnRef.current?.focus()}>
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={str(o.value)} value={str(o.value)} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      <button
        ref={btnRef}
        type="button"
        className={`${className} dd-trigger${open ? ' is-open' : ''}${chosen && !(chosen.value === '' && /^select/i.test(String(chosen.label))) ? '' : ' is-placeholder'}`}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel ? undefined : `${nativeId}-label`}
        aria-invalid={invalid || undefined}
        title={title ?? (chosen ? String(chosen.label) : undefined)}
        disabled={disabled}
        onMouseDown={onMouseDown}
        onClick={() => (open ? close() : show())}
        onKeyDown={onKey}
      >
        <span className="dd-trigger__text">
          {chosen?.flagCode && <Flag code={chosen.flagCode} size={18} className="dd-flag" />}
          {chosen ? (chosen.short ?? chosen.label) : placeholder}
        </span>
        <ChevronDown className="dd-trigger__chev" size={16} aria-hidden="true" />
      </button>
      {open &&
        pos &&
        createPortal(
          <div ref={popRef} className="dd-pop" style={pos} onKeyDown={onKey}>
            {long && (
              <label className="dd-search">
                <Search size={14} aria-hidden="true" />
                <input ref={searchRef} value={q} placeholder="Search…" aria-label="Search the list" onChange={(e) => (setQ(e.target.value), setActive(0))} />
              </label>
            )}
            <ul id={listId} role="listbox" className="dd-list" aria-label={ariaLabel ?? placeholder}>
              {shown.length === 0 && <li className="dd-empty">{q.trim() ? 'Nothing matches' : 'Nothing to choose yet'}</li>}
              {shown.map((o, i) => {
                const on = o.value === str(value) && !o.placeholder;
                return (
                  <li
                    key={`${o.value}-${i}`}
                    data-i={i}
                    role="option"
                    aria-selected={on}
                    aria-disabled={o.disabled || undefined}
                    className={`dd-opt${on ? ' is-on' : ''}${i === active ? ' is-active' : ''}${o.disabled ? ' is-off' : ''}${o.placeholder ? ' is-placeholder' : ''}`}
                    onMouseEnter={() => !o.disabled && setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(o)}
                  >
                    <span className={o.flagCode ? 'dd-opt__text' : o.hint ? 'dd-opt__two' : undefined}>
                      {o.flagCode && <Flag code={o.flagCode} size={18} className="dd-flag" />}
                      {o.label}
                      {o.hint && <small className="dd-opt__hint">{o.hint}</small>}
                    </span>
                    {o.tag && <span className={`dd-opt__tag${o.tagTone ? ` dd-opt__tag--${o.tagTone}` : ''}`}>{o.tag}</span>}
                    {on && <Check size={14} aria-hidden="true" />}
                  </li>
                );
              })}
            </ul>
          </div>,
          document.body
        )}
    </>
  );
}

// the text of an <option>'s children
const textOf = (node) => (typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join('') : isValidElement(node) ? textOf(node.props.children) : '');
// every <option> among the children (through fragments and arrays)
function optionsOf(children, out = []) {
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return;
    if (c.type === 'option') out.push({ value: c.props.value ?? textOf(c.props.children), label: textOf(c.props.children), disabled: c.props.disabled });
    else if (c.props?.children) optionsOf(c.props.children, out);
  });
  return out;
}

/**
 * A drop-in for <select> with <option> children (same props): value, onChange(event), className, disabled, aria-label.
 * An empty-valued first option becomes the placeholder.
 */
export function Select({ children, value, onChange, className, disabled, id, name, required, title, onMouseDown, 'aria-label': ariaLabel, 'aria-invalid': invalid }) {
  const all = optionsOf(children);
  const blank = all.find((o) => String(o.value) === '');
  const options = all.filter((o) => o !== blank);
  return (
    <Dropdown
      id={id}
      name={name}
      value={value}
      options={options}
      placeholder={blank?.label || 'Select…'}
      clearable={Boolean(blank) && !blank.disabled}
      required={required || !blank}
      disabled={disabled}
      invalid={invalid}
      title={title}
      ariaLabel={ariaLabel}
      className={className ? className : 'dd-bare'}
      onMouseDown={onMouseDown}
      onChange={(v) => onChange?.({ target: { value: v, name }, currentTarget: { value: v, name } })}
    />
  );
}
