import { useContext, useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useAppVersion } from '../state/appVersion.js';
import { WideSlot } from './FormLayout.jsx';
import './FormSection.css';

/**
 * One titled block of fields inside <FormLayout>. Fields lay out two per row;
 * wrap a field in <div className="form-section__full"> to span the full width.
 * Outside Version 2 a + / − button in the section's top-right corner folds it away, leaving just its name (unless
 * `fold={false}`, which drops the button and always shows the section); a section holding a validation error opens
 * itself. `description` is kept for the API but is no longer shown. `stacked` puts the title above the fields
 * instead of beside them, so the fields use the section's full width (only meaningful outside Version 2). `header`
 * set to false drops the title row entirely — fields fill the whole box, as if it had no section of its own; use
 * this for a single field that just needs to sit somewhere, not announce a section (implies `stacked`).
 * In Version 2 it becomes a compact card; `row` (1, 2, …) and `col` (1 | 2) tell <FormLayout> where it sits — sections with the same row line up
 * side by side, several in one cell stack. A section with a row but no col spans the whole row. Ignored in other versions.
 */
export default function FormSection({ id, title, description, optional = false, wide = false, cols, stacked = false, header: headerProp = true, fold: foldProp = true, children }) {
  const version = useAppVersion();
  // in <FormLayout wide>, sections in a column read as one block (no title), and nothing folds
  const slot = useContext(WideSlot);
  const header = slot === 'col' ? false : headerProp;
  const fold = slot ? false : foldProp;
  const { open, toggle, ref } = useCollapse();
  const isOpen = !fold || open;

  if (version === 'v2') {
    return (
      <section id={id} className={`form-section form-section--card${wide ? ' form-section--wide' : ''}${cols ? ` form-section--cols-${cols}` : ''}`}>
        <h2 className="form-section__toggle">
          {title}
          {optional && <span className="form-section__optional">Optional</span>}
        </h2>
        <div className="form-section__grid">{children}</div>
      </section>
    );
  }

  return (
    <section id={id} ref={fold ? ref : undefined} className={`form-section${stacked || !header ? ' form-section--stacked' : ''}${isOpen ? '' : ' is-collapsed'}`}>
      {header && (
        <div className="form-section__head">
          <h2>
            {title}
            {optional && <span className="form-section__optional">Optional</span>}
          </h2>
        </div>
      )}
      {fold && <CollapseButton open={open} onToggle={toggle} />}
      <div className="form-section__grid">{children}</div>
    </section>
  );
}

/**
 * Folding for a section that builds its own markup (e.g. the calendar's date panes): put `ref` on the
 * `.form-section` element, add `is-collapsed` while closed, and put a <CollapseButton> in its header.
 */
export function useCollapse() {
  const [open, setOpen] = useState(true);
  const ref = useRef(null);

  // a folded section holding an error opens itself, so an error is never hidden
  useEffect(() => {
    if (!open && ref.current?.querySelector('.field__error')) setOpen(true);
  });

  return { open, toggle: () => setOpen((o) => !o), ref };
}

export function CollapseButton({ open, onToggle }) {
  const label = open ? 'Collapse section' : 'Expand section';
  return (
    <button type="button" className="form-section__toggle-btn" aria-expanded={open} aria-label={label} title={label} onClick={onToggle}>
      {open ? <Minus size={16} strokeWidth={2.2} /> : <Plus size={16} strokeWidth={2.2} />}
    </button>
  );
}
