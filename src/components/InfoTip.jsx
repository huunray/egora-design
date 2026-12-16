import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';
import { unzoom } from '../utils/pageZoom.js';
import './InfoTip.css';

/*
 * The info icon beside a field label. Hover or focus opens a designed tooltip (not the browser's title box): the field
 * name, then what it is for and where it is used. Rendered in a portal with fixed position, so cards, drawers and tables
 * never clip it; it flips below the icon when there is no room above and stays inside the window.
 */
export default function InfoTip({ text, label, className = 'field__info', icon: Icon = Info, size = 13 }) {
  const id = useId();
  const ref = useRef(null);
  const tipRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);

  useLayoutEffect(() => {
    if (!open || !ref.current || !tipRef.current) return;
    const a = ref.current.getBoundingClientRect();
    const t = tipRef.current.getBoundingClientRect();
    const gap = 8;
    const below = a.top - t.height - gap < 8;
    const left = Math.min(Math.max(8, a.left + a.width / 2 - t.width / 2), window.innerWidth - t.width - 8);
    setPos(unzoom({ top: below ? a.bottom + gap : a.top - t.height - gap, left, below, arrow: a.left + a.width / 2 - left }));
  }, [open]);

  if (!text) return null;
  const show = () => (setPos(null), setOpen(true));
  const hide = () => setOpen(false);
  return (
    <>
      <span
        ref={ref}
        className={className}
        tabIndex={0}
        role="button"
        aria-label={label ? `About ${label}` : 'More information'}
        aria-describedby={open ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => (e.preventDefault(), e.stopPropagation())}
        onKeyDown={(e) => e.key === 'Escape' && hide()}
      >
        <Icon size={size} />
      </span>
      {open &&
        createPortal(
          <div
            ref={tipRef}
            id={id}
            role="tooltip"
            className={`infotip${pos?.below ? ' is-below' : ''}`}
            style={pos ? { top: pos.top, left: pos.left, '--arrow': `${pos.arrow}px` } : { top: -9999, left: -9999 }}
          >
            {label && <b className="infotip__title">{label}</b>}
            <span className="infotip__text">{text}</span>
          </div>,
          document.body
        )}
    </>
  );
}
