import { Children, createContext, Fragment, isValidElement, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { attachQuickFill, fillForm } from '../utils/quickFill.js';
import { useAppVersion } from '../state/appVersion.js';
import './FormLayout.css';

/**
 * Standard create/edit page body: a form card (sections + footer), centered on the page.
 * Put <FormSection>s inside. `actions` are the footer buttons.
 */
// Where a section sits in the compact two-column layout: 'col' (in a column — no title, no fold) | 'full' (a row of its own — no fold) | null
export const WideSlot = createContext(null);

// Version 2: arrange children by their `row` / `col` props into equal-height rows of stacked columns.
// `wide` (Version 1's compact layout): same rows and columns, but a row with no columns stays a plain full-width section.
function arrange(children, wide = false) {
  // a fragment's children count as the form's own children
  const flat = (list) => Children.toArray(list).flatMap((c) => (isValidElement(c) && c.type === Fragment ? flat(c.props.children) : [c]));
  const items = flat(children);
  const rows = new Map();
  const out = [];
  items.forEach((c) => {
    const r = isValidElement(c) ? c.props.row : undefined;
    if (r === undefined) return out.push(c);
    if (!rows.has(r)) {
      rows.set(r, []);
      out.push({ row: r });
    }
    rows.get(r).push(c);
  });
  return out.map((o) => {
    if (!o.row) return o;
    const cells = rows.get(o.row);
    const cols = [1, 2, 3].map((n) => cells.filter((c) => c.props.col === n));
    const full = cells.filter((c) => !c.props.col);
    if (wide) {
      const fullCells = full.map((c, i) => <WideSlot.Provider value="full" key={c.key ?? `full-${i}`}>{c}</WideSlot.Provider>);
      if (!cols.some((c) => c.length)) return fullCells;
      return (
        <Fragment key={`row-${o.row}`}>
          {fullCells}
          <div className="form-row">
            {cols.map((cells2, i) => cells2.length > 0 && <div className="form-col" key={i}><WideSlot.Provider value="col">{cells2}</WideSlot.Provider></div>)}
          </div>
        </Fragment>
      );
    }
    return (
      <div className={`form-row${cols[2].length ? ' form-row--3' : ''}`} key={`row-${o.row}`}>
        {full.length > 0 && <div className="form-col form-col--full">{full}</div>}
        {cols.map((cells2, i) => cells2.length > 0 && <div className="form-col" key={i}>{cells2}</div>)}
      </div>
    );
  });
}

// The compact layout's two columns, for forms whose sections live inside a shared fields component
export function WideColumns({ left, right }) {
  return (
    <div className="form-row">
      <div className="form-col"><WideSlot.Provider value="col">{left}</WideSlot.Provider></div>
      <div className="form-col"><WideSlot.Provider value="col">{right}</WideSlot.Provider></div>
    </div>
  );
}

export default function FormLayout({ onSubmit, children, note, actions, wide = false, autoFill = true }) {
  const formRef = useRef(null);
  const { pathname, search } = useLocation();
  const isNew = /\/new(-[a-z]+)?$/.test(pathname);
  const cards = useAppVersion() === 'v2';
  // Version 2 keeps the action buttons in the page header (top right) instead of a footer
  const [slot, setSlot] = useState(null);
  useEffect(() => setSlot(cards ? document.querySelector('.page-header__slot') : null), [cards]);
  const inHeader = cards && slot;

  // On "create new" screens, one Tab fills the whole form
  useEffect(() => (isNew && autoFill && formRef.current ? attachQuickFill(formRef.current) : undefined), [isNew, autoFill]);
  // Every create page opens already filled with sample values (empty fields only), ready to review and submit
  useEffect(() => {
    if (!isNew || !autoFill) return undefined;
    const t = setTimeout(() => formRef.current && fillForm(formRef.current), 350);
    return () => clearTimeout(t);
  }, [isNew, autoFill, pathname, search]);

  return (
    <div className={`form-layout${wide && !cards ? ' form-layout--wide' : ''}`}>
      <form ref={formRef} className="form-layout__card" onSubmit={onSubmit} noValidate>
        <div className={cards ? 'form-layout__sections--cards' : 'form-layout__sections'}>{cards ? arrange(children) : wide ? arrange(children, true) : children}</div>
        {!inHeader && (
          <footer className="form-layout__foot">
            <span className="form-layout__note">{note}</span>
            <div className="form-layout__buttons">{actions}</div>
          </footer>
        )}
      </form>

      {inHeader &&
        createPortal(
          // the buttons live outside the <form>, so a Submit click asks the form to submit
          <div className="form-layout__buttons" onClick={(e) => { const b = e.target.closest('button'); if (b && b.type === 'submit' && !b.disabled) formRef.current?.requestSubmit(); }}>
            {actions}
          </div>,
          slot
        )}
    </div>
  );
}
