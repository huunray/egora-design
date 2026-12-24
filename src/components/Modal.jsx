import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import './Modal.css';

// the page behind stays still while any dialog is open; counted so a dialog opened over another doesn't unlock it early
let openCount = 0;
let savedOverflow = '';
const lockPage = () => {
  if (openCount++ === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  return () => {
    if (--openCount === 0) document.body.style.overflow = savedOverflow;
  };
};

/**
 * Centred dialog. tone colours the icon tile: neutral | danger | warning.
 * `actions` renders in the footer; focus moves into the dialog when it opens.
 */
export default function Modal({ open, onClose, title, description, icon: Icon, tone = 'neutral', size = 'sm', children, actions }) {
  const titleId = useId();
  const cardRef = useRef(null);

  // the latest onClose, so a parent re-rendering (e.g. on every keystroke) doesn't re-run the focus below
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // focus moves into the dialog once, when it opens
  useEffect(() => {
    if (!open) return;
    const first = cardRef.current?.querySelector('textarea, input, button, [href]');
    first?.focus({ preventScroll: true }); // a long dialog still opens at its top
    const onKey = (e) => e.key === 'Escape' && closeRef.current?.();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => (open ? lockPage() : undefined), [open]);

  if (!open) return null;

  return createPortal(
    <div className="modal">
      <div className="modal__scrim" onClick={onClose} />
      <div ref={cardRef} className={`modal__card modal__card--${size}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        {Icon && (
          <span className={`modal__icon modal__icon--${tone}`}>
            <Icon size={20} />
          </span>
        )}
        <h2 id={titleId} className="modal__title">
          {title}
        </h2>
        {description && <p className="modal__desc">{description}</p>}
        {children && <div className="modal__body">{children}</div>}
        {actions && <div className="modal__actions">{actions}</div>}
      </div>
    </div>,
    document.body
  );
}
