/*
 * The designed Dropdown and DatePicker keep a hidden native <select> / <input type="date"> (class dd-native) under the
 * field's id, so forms and the quick fill keep working. A <label> points at that id (htmlFor, or by wrapping it), so a
 * click on the label would open the browser's own list or calendar. This one listener, installed once by whichever
 * of the two loads first, cancels that and opens the designed one beside it instead.
 */
let installed = false;

export function installLabelFix() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener(
    'click',
    (e) => {
      const label = e.target instanceof Element ? e.target.closest('label') : null;
      const ctl = label?.control;
      if (!ctl?.classList?.contains('dd-native')) return;
      // a click on a real control inside the label (the designed trigger itself, a link…) goes on as normal
      if (e.target.closest('button, a, input, select, textarea')) return;
      e.preventDefault();
      const trigger = ctl.nextElementSibling;
      if (!trigger?.classList.contains('dd-trigger') || trigger.disabled) return;
      trigger.focus();
      trigger.click();
    },
    true
  );
}
