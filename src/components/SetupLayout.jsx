import { useEffect, useRef } from 'react';
import FormLayout from './FormLayout.jsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import '../pages/DealPages.css';
import '../pages/Products.css';

const open = (areas) => areas.filter((a) => !a.off);
/** true on the last open area of a stepper form (Submit becomes active there). areas: [{ id, off? }]. */
export const isLastStep = (areas, area) => open(areas).at(-1)?.id === area;

/** Back · Next: small text buttons on the left of a stepper form's footer; they skip greyed-out areas. */
export function StepButtons({ areas, area, onArea }) {
  const list = open(areas);
  const at = list.findIndex((a) => a.id === area);
  const go = (to) => {
    if (!to) return;
    onArea(to.id);
    document.querySelector('.deal-form')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  return (
    <span className="step-btns">
      <button type="button" className="step-btn" disabled={at <= 0} onClick={() => go(list[at - 1])}>
        <ChevronLeft size={15} />
        Back
      </button>
      <button type="button" className="step-btn" disabled={at === -1 || at >= list.length - 1} onClick={() => go(list[at + 1])}>
        Next
        <ChevronRight size={15} />
      </button>
    </span>
  );
}

/**
 * A set-up form laid out like the deal form: a Setup menu on the left (one line per area with its required fields
 * filled of all, and a gauge underneath) and the area's fields on the right.
 * areas: [{ id, label, off? }] · progress: { [id]: { done, total }, overall } · errors: ids of the areas with an error.
 * onQuickFill: pressing Tab once before typing anything fills the fields still blank with the page's sample.
 */
export default function SetupLayout({ areas, area, onArea, progress, errorAreas = [], wide, onSubmit, note, actions, onQuickFill, children }) {
  const fill = useRef(onQuickFill);
  fill.current = onQuickFill;
  const typed = useRef(false);
  const box = useRef(null);
  useEffect(() => {
    if (!fill.current) return undefined;
    const onKey = (e) => {
      if (document.querySelector('.modal, .lookup, .gs')) return;
      if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) {
        if (e.key.length === 1 && box.current?.contains(e.target)) typed.current = true;
        return;
      }
      if (typed.current) return;
      typed.current = true;
      e.preventDefault();
      fill.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const all = progress.overall;
  return (
    <div ref={box} className={`deal-form${wide ? ' deal-form--wide' : ''}`} onInput={() => (typed.current = true)}>
      <aside className="deal-setup" aria-label="Setup">
        <h2>Setup</h2>
        <ul>
          {areas.map((a) => {
            const p = progress[a.id] ?? { done: 0, total: 0 };
            return (
              <li key={a.id}>
                <button type="button" className={`deal-setup__item${a.id === area ? ' is-current' : ''}${a.off ? ' is-off' : ''}`} aria-current={a.id === area ? 'true' : undefined} aria-disabled={a.off ? true : undefined} title={a.off || undefined} onClick={() => !a.off && onArea(a.id)}>
                  <span>{a.label}</span>
                  {p.total > 0 ? <span className={`deal-setup__count${errorAreas.includes(a.id) ? ' is-error' : p.done === p.total ? ' is-done' : ''}`}>{`${p.done}/${p.total}`}</span> : errorAreas.includes(a.id) ? <span className="deal-setup__count is-error">!</span> : <small className="prd-optional">{a.off ? '' : 'Optional'}</small>}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="deal-setup__gauge">
          <div className="deal-setup__bar" role="progressbar" aria-valuemin={0} aria-valuemax={all.total} aria-valuenow={all.done}>
            <span style={{ width: `${all.total ? (all.done / all.total) * 100 : 100}%` }} />
          </div>
          <small>{`${all.done} of ${all.total} required filled in`}</small>
        </div>
      </aside>
      <div className="deal-form__main">
        <FormLayout wide={wide} autoFill={false} onSubmit={onSubmit} note={note} actions={actions}>
          {children}
        </FormLayout>
      </div>
    </div>
  );
}
