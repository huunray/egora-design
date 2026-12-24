import { useEffect, useRef } from 'react';
import FormLayout from './FormLayout.jsx';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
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
// plain: a one-page form with no step panel on the left (Revaluation Settings, 16 Dec 2026)
// below: shown under the form card (FormLayout below)
export default function SetupLayout({ areas, area, onArea, progress, errorAreas = [], wide, onSubmit, note, actions, onQuickFill, plain = false, below, children }) {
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
    <div ref={box} className={`deal-form${wide ? ' deal-form--wide' : ' deal-form--stacked'}${plain ? ' deal-form--plain' : ''}`} onInput={() => (typed.current = true)}>
      {plain ? null : wide ? (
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
      ) : (
        <FormSections areas={areas} area={area} onArea={onArea} progress={progress} errorAreas={errorAreas} />
      )}
      <div className="deal-form__main">
        <FormLayout wide={wide} autoFill={false} onSubmit={onSubmit} note={note} actions={actions} head={plain ? undefined : stepHead(areas, area)} below={below}>
          {children}
        </FormLayout>
      </div>
    </div>
  );
}

const pad2 = (n) => String(n).padStart(2, '0');

/** The card head a stepper form's FormLayout shows in the stacked layout: the step's name (no "Section 01 of 03" line, 15 Dec 2026). */
export function stepHead(areas, area) {
  const shown = open(areas);
  const at = shown.findIndex((a) => a.id === area);
  return at < 0 ? undefined : { title: shown[at].label };
}

/* The stacked layout's step panel (15 Dec 2026, from the Import Letter of Credit reference): "Form sections" with
   how many sections are complete and the share of required fields filled in, a bar, then one card line per step —
   its number and name, and a green tick when its required fields are all filled in, otherwise "done/total". The
   current step is tinted with a purple edge. A step with nothing required counts as complete. */
export function FormSections({ areas, area, onArea, progress, errorAreas = [], quietEmpty = false }) {
  const all = progress.overall;
  const shown = open(areas);
  const complete = (a) => {
    const p = progress[a.id] ?? { done: 0, total: 0 };
    return !errorAreas.includes(a.id) && p.done >= p.total;
  };
  const done = shown.filter(complete).length;
  const pct = all.total ? Math.round((all.done / all.total) * 100) : 100;
  let n = 0;
  return (
    <aside className="fs-panel" aria-label="Form sections">
      <div className="fs-panel__top">
        <h2>Form sections</h2>
        <div className="fs-panel__meta">
          <span>{`${done} of ${shown.length} sections completed`}</span>
          <b>{`${pct}%`}</b>
        </div>
        <div className="fs-panel__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ul className="fs-panel__list">
        {areas.map((a) => {
          const p = progress[a.id] ?? { done: 0, total: 0 };
          const err = errorAreas.includes(a.id);
          const no = a.off ? '' : pad2(++n);
          return (
            <li key={a.id}>
              <button type="button" className={`fs-step${a.id === area ? ' is-current' : ''}${a.off ? ' is-off' : ''}`} aria-current={a.id === area ? 'step' : undefined} aria-disabled={a.off ? true : undefined} title={a.off || undefined} onClick={() => !a.off && onArea(a.id)}>
                <span className="fs-step__no">{no}</span>
                <span className="fs-step__label">{a.label}</span>
                {err ? (
                  <span className="fs-step__count is-error">{p.total ? `${p.done}/${p.total}` : '!'}</span>
                ) : a.off ? null : complete(a) && p.total > 0 ? (
                  <span className="fs-step__tick" aria-label="Complete">
                    <Check size={13} strokeWidth={2.6} />
                  </span>
                ) : p.total > 0 ? (
                  <span className="fs-step__count">{`${p.done}/${p.total}`}</span>
                ) : quietEmpty ? null : (
                  <small className="fs-step__opt">Optional</small>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
