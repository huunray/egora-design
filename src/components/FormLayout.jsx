import { Children, createContext, Fragment, isValidElement, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
    // Additional information never shares a row with another section: it keeps its row but loses its column
    const own = isValidElement(c) && typeof c.props.title === 'string' && /^additional info/i.test(c.props.title);
    const r = isValidElement(c) ? (own ? `ai-${c.props.row ?? 'x'}` : c.props.row) : undefined;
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
    const solo = typeof o.row === 'string' && o.row.startsWith('ai-');
    const cols = [1, 2, 3].map((n) => (solo ? [] : cells.filter((c) => c.props.col === n)));
    const full = solo ? cells : cells.filter((c) => !c.props.col);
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

/* Balanced rows (16 Dec 2026), in both layouts. Rows are found by look, not by class: every grid that holds fields is
   laid out on six tracks — fields two to a row; when a run of fields would leave one alone on the last row, the last
   three share that row instead. Only a text area (a description, a comment), a table or a group runs the full width;
   a single field never sits alone on a row, even one a page wrapped as full-width. In the two-column layout the
   form's own sections also sit side by side, two by two, each with its heading; a section holding a table, or one
   left over at the end, runs the full width below. The form turns dense when it is taller than the window and back
   only once it is clearly short again, so the switch never flickers. */
const BAL = ['fl-grid', 'fl-half', 'fl-third', 'fl-whole', 'fl-secs', 'fl-sec-half'];
const fieldsIn = (c) => (c.matches('.field, .toggle-field') ? 1 : 0) + c.querySelectorAll('.field, .toggle-field').length;
const isWide = (c) =>
  c.matches('.field__textarea, textarea, .fl-own') ||
  Boolean(c.querySelector('textarea, table, .callout, .kv, .bp-rows')) ||
  fieldsIn(c) !== 1;

function balance(form, wide) {
  form.querySelectorAll(BAL.map((c) => `.${c}`).join(',')).forEach((el) => el.classList.remove(...BAL));
  form.querySelectorAll('[data-fl-order]').forEach((el) => (el.style.removeProperty('order'), delete el.dataset.flOrder));
  // the two-column layout: the form's top-level sections side by side, two by two
  if (wide) {
    const box = form.querySelector(':scope > .form-layout__sections');
    if (box) {
      const kids = [...box.children].filter((c) => getComputedStyle(c).display !== 'none');
      // Additional information (key/value rows) always has a row of its own, in both layouts (16 Dec 2026)
      const pairable = (c) => c.matches('.form-section') && Boolean(c.querySelector(':scope > .form-section__head')) && !c.querySelector('table, .kv, .bp-rows, .fl-solo') && !/additional info/i.test(c.querySelector(':scope > .form-section__head')?.textContent ?? '');
      let run = [];
      const flush = () => {
        const n = run.length - (run.length % 2);
        run.slice(0, n).forEach((c) => c.classList.add('fl-sec-half'));
        run = [];
      };
      kids.forEach((c) => (pairable(c) ? run.push(c) : flush()));
      flush();
      if (box.querySelector(':scope > .fl-sec-half')) box.classList.add('fl-secs');
    }
  }
  // every grid of fields: two to a row, a last odd one joins the two before it as a row of three
  const grids = new Set();
  form.querySelectorAll('.field, .toggle-field').forEach((f) => {
    if (f.parentElement) grids.add(f.parentElement);
    if (f.parentElement?.parentElement) grids.add(f.parentElement.parentElement);
  });
  // .fl-own: a compact row that sets its own columns (e.g. a posting rule's transaction groups, one row each)
  grids.forEach((el) => {
    if (el === form || el.matches('.form-section, .field, .toggle-field, .form-row, .form-col, .form-layout__sections, .fl-own') || el.closest('table, [role="dialog"], .lookup')) return;
    if (!getComputedStyle(el).display.includes('grid')) return;
    const shown = [...el.children].filter((c) => getComputedStyle(c).display !== 'none');
    // a grid that places its own controls between fields (base ⇄ quote with a swap button) keeps its own layout
    if (shown.some((c) => c.matches('button'))) return;
    if (shown.filter((c) => !isWide(c)).length < 2) return;
    el.classList.add('fl-grid');
    // a description (a lone text area) goes to the end of its group of fields; tables, callouts and groups stay put
    const isText = (c) => fieldsIn(c) === 1 && Boolean(c.matches('textarea, .field__textarea') || c.querySelector('textarea'));
    const segs = [{ fields: [], texts: [] }];
    shown.forEach((c) => {
      if (!isWide(c)) segs[segs.length - 1].fields.push(c);
      else if (isText(c)) segs[segs.length - 1].texts.push(c);
      else segs.push({ block: c }, { fields: [], texts: [] });
    });
    // a field left alone in its group joins the group before it (or else the one after it)
    const groups = segs.filter((g) => !g.block);
    groups.forEach((g, i) => {
      if (g.fields.length !== 1) return;
      const prev = groups.slice(0, i).reverse().find((x) => x.fields.length);
      const next = groups.slice(i + 1).find((x) => x.fields.length);
      if (prev) prev.fields.push(g.fields.pop());
      else if (next) next.fields.unshift(g.fields.pop());
    });
    let order = 0;
    const place = (c, cls) => {
      c.classList.add(cls);
      c.style.order = String(order++);
      c.dataset.flOrder = '';
    };
    segs.forEach((g) => {
      if (g.block) return place(g.block, 'fl-whole');
      const n = g.fields.length;
      g.fields.forEach((c, i) => place(c, n === 1 ? 'fl-whole' : n % 2 === 1 && i >= n - 3 ? 'fl-third' : 'fl-half'));
      g.texts.forEach((c) => place(c, 'fl-whole'));
    });
  });
}

function useBalancedRows(formRef, on, wide) {
  const [dense, setDense] = useState(false);
  useLayoutEffect(() => {
    const form = formRef.current;
    if (!form) return undefined;
    let frame = 0;
    let busy = false;
    const run = () => {
      frame = 0;
      busy = true;
      if (on) balance(form, wide);
      else form.querySelectorAll(BAL.map((c) => `.${c}`).join(',')).forEach((el) => el.classList.remove(...BAL));
      // the class changes above are ours: let them settle before listening again
      mo.takeRecords();
      busy = false;
      const h = form.scrollHeight;
      const room = window.innerHeight - 140;
      setDense((d) => (d ? h > room * 0.8 : h > room));
    };
    const later = () => {
      if (!busy && !frame) frame = requestAnimationFrame(run);
    };
    const mo = new MutationObserver(later);
    run();
    mo.observe(form, { childList: true, subtree: true });
    window.addEventListener('resize', later);
    return () => {
      mo.disconnect();
      window.removeEventListener('resize', later);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [formRef, on, wide]);
  return dense;
}

/* The action bar is pinned to the bottom of the window at all times (15 Dec 2026), on short and long forms alike.
   It is position: fixed, so it is lined up by hand: its left edge and width are the page's content area's (edge to edge),
   re-measured whenever the card or the page around it changes size (the sidebar folding, the window resizing). The
   page keeps room for it below the card (--fl-foot-h), so the last fields never sit under it. */
function usePinnedFoot(formRef, footRef, on) {
  useLayoutEffect(() => {
    const form = formRef.current;
    const foot = footRef.current;
    if (!on || !form || !foot) return undefined;
    let frame = 0;
    const place = () => {
      frame = 0;
      // the bar runs edge to edge across the page's content area, beside the sidebar (15 Dec 2026)
      const host = form.closest('.app__content') || form;
      const box = host.getBoundingClientRect();
      // the app is zoomed (CSS zoom on the shell): measured boxes are zoomed, the footer's left and width are not
      const zoom = host.offsetWidth ? box.width / host.offsetWidth : 1;
      foot.style.left = `${box.left / zoom}px`;
      foot.style.width = `${box.width / zoom}px`;
      form.parentElement?.style.setProperty('--fl-foot-h', `${foot.offsetHeight}px`);
    };
    const later = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    place();
    const ro = new ResizeObserver(later);
    ro.observe(form);
    ro.observe(foot);
    ro.observe(document.documentElement);
    if (form.parentElement?.parentElement) ro.observe(form.parentElement.parentElement);
    const content = form.closest('.app__content');
    if (content) ro.observe(content);
    window.addEventListener('resize', later);
    window.addEventListener('scroll', later, { passive: true });
    document.addEventListener('transitionend', later, true);
    document.addEventListener('animationend', later, true);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', later);
      window.removeEventListener('scroll', later);
      document.removeEventListener('animationend', later, true);
      document.removeEventListener('transitionend', later, true);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [formRef, footRef, on]);
}

/**
 * head: { title } — a heading at the top of the card in the stacked layout (a stepper form's step name).
 * below: shown under the card, above the pinned action bar (the posting rule stepper's Back · Next, 22 Dec 2026).
 * Not drawn in the two-column layout.
 * laidOut: the page arranges its own two columns (Country, Currency, Account, Calendar); FormLayout still gets
 * `wide` so the right layout's styles apply, but leaves the children as they are.
 */
export default function FormLayout({ onSubmit, children, note, actions, wide = false, autoFill = true, head, laidOut = false, below }) {
  const formRef = useRef(null);
  const { pathname, search } = useLocation();
  const isNew = /\/new(-[a-z]+)?$/.test(pathname);
  const cards = useAppVersion() === 'v2';
  // Version 2 keeps the action buttons in the page header (top right) instead of a footer
  const [slot, setSlot] = useState(null);
  useEffect(() => setSlot(cards ? document.querySelector('.page-header__slot') : null), [cards]);
  const inHeader = cards && slot;
  const dense = useBalancedRows(formRef, !cards, wide);
  // a form with no buttons and no note (an inline editor whose buttons live elsewhere) has no action bar
  const hasFoot = !inHeader && Boolean(actions || note);
  const footRef = useRef(null);
  usePinnedFoot(formRef, footRef, hasFoot);

  // On "create new" screens, one Tab fills the whole form
  useEffect(() => (isNew && autoFill && formRef.current ? attachQuickFill(formRef.current) : undefined), [isNew, autoFill]);
  // Every create page opens already filled with sample values (empty fields only), ready to review and submit
  useEffect(() => {
    if (!isNew || !autoFill) return undefined;
    const t = setTimeout(() => formRef.current && fillForm(formRef.current), 350);
    return () => clearTimeout(t);
  }, [isNew, autoFill, pathname, search]);

  return (
    <div className={`form-layout${hasFoot ? ' form-layout--pinned' : ''}${wide && !cards ? ' form-layout--wide' : ''}${dense && !wide && !cards ? ' form-layout--dense' : ''}${below ? ' form-layout--below' : ''}`}>
      <form ref={formRef} className="form-layout__card" onSubmit={onSubmit} noValidate>
        {head && !wide && !cards && (
          <header className="form-layout__head">
            <h2>{head.title}</h2>
          </header>
        )}
        <div className={cards ? 'form-layout__sections--cards' : 'form-layout__sections'}>{cards ? arrange(children) : wide && !laidOut ? arrange(children, true) : children}</div>
        {hasFoot && (
          <footer ref={footRef} className="form-layout__foot">
            <span className="form-layout__note">{note}</span>
            <div className="form-layout__buttons">{actions}</div>
          </footer>
        )}
      </form>
      {below}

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
