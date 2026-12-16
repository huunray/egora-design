import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import IconButton from './IconButton.jsx';
import { ICON } from '../config/icons.js';
import './Drawer.css';

// Slide-over panel (right by default, or side="left"). Stays mounted so it can animate in and out.
// className goes on the outer element so a page can size or restyle its panel (e.g. a wide record viewer).
export default function Drawer({ open, onClose, title, subtitle, children, footer, side = 'right', className = '' }) {
  const titleId = useId();
  const closeRef = useRef(null);
  // pages pass a new onClose each render; keep the latest in a ref so typing in the panel never re-runs the
  // open effect (which would pull focus to the close button after every key)
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onCloseRef.current();
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return createPortal(
    <div className={`drawer drawer--${side}${open ? ' is-open' : ''}${className ? ` ${className}` : ''}`} aria-hidden={!open}>
      <div className="drawer__scrim" onClick={onClose} />
      <aside className="drawer__panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="drawer__head">
          <div>
            <h2 id={titleId} className="drawer__title">
              {title}
            </h2>
            {subtitle && <p className="drawer__subtitle">{subtitle}</p>}
          </div>
          <IconButton ref={closeRef} label="Close" onClick={onClose}>
            <X {...ICON} />
          </IconButton>
        </header>
        <div className="drawer__body">{children}</div>
        {footer && <footer className="drawer__foot">{footer}</footer>}
      </aside>
    </div>,
    document.body
  );
}
