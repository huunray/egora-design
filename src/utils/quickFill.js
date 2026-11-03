/*
 * Quick-fill for "create new" forms, so a form can be filled in seconds:
 *   Tab on an empty field          → fills that field with a sample value, then moves on
 *   Tab twice quickly from field 1 → fills every remaining field
 * It works on the rendered form (setting values the way a user typing would), so every form gets it
 * without knowing about it. Lookup fields are filled by opening their pop-up and picking the first row.
 */

const SKIP = '.cal-add, .cal-popover, .tb-grid, .lookup, [data-no-autofill]';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const suffix = () => Math.random().toString(36).slice(2, 5).toUpperCase();
const plusDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const labelOf = (el) => (document.querySelector(`label[for="${el.id}"]`)?.textContent ?? el.getAttribute('aria-label') ?? '').replace('*', '').trim();

export function isFillable(el) {
  if (!el?.matches?.('input, select, textarea') || el.disabled || el.closest(SKIP)) return false;
  if (['hidden', 'checkbox', 'radio', 'file', 'button', 'submit', 'reset', 'password'].includes(el.type)) return false;
  return !el.readOnly || Boolean(el.closest('.lookup-field'));
}

export const isEmpty = (el) => el.value === '' || el.value == null;
const isRequired = (el) => Boolean(document.querySelector(`label[for="${el.id}"] .field__req`));

// All fillable fields of a form, in page order
export const fieldsOf = (form) => [...form.querySelectorAll('input, select, textarea')].filter(isFillable);

function setValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

// An example the field itself suggests: "e.g. BANK", or a bare placeholder like "NG" / "566"
function exampleOf(el) {
  const ph = (el.placeholder ?? '').trim();
  const eg = ph.match(/^e\.g\.?\s*(.+?)\.?$/i)?.[1];
  const bare = !eg && ph && ph.length <= 12 && !/\s|…|^(select|search|optional|enter|choose)/i.test(ph) ? ph : null;
  return (eg ?? bare)?.replace(/…$/, '').split(/\s+or\s+/i)[0] ?? null;
}

// Same shape as the example: digits stay digits, capitals stay capitals ("NG" → "QZ", "566" → "813")
const randomLike = (example) =>
  [...example]
    .map((c, i) => (/\d/.test(c) ? String(Math.floor(Math.random() * 9) + (i === 0 ? 1 : 0)) : /[A-Z]/.test(c) ? String.fromCharCode(65 + Math.floor(Math.random() * 26)) : c))
    .join('');

// A believable value for a text-like field, from its placeholder or its label
function sampleText(el) {
  const label = labelOf(el);
  const hint = exampleOf(el);
  if (el.type === 'date') return /(^|\s)(to|end|termination|expiry|renewal|value)\b/i.test(label) ? plusDays(30) : plusDays(0);
  if (el.type === 'time') return '17:00';
  if (el.type === 'number') {
    const n = hint?.replace(/,/g, '');
    if (n && !Number.isNaN(Number(n))) return n;
    return String(Math.max(Number(el.min || 0) + 9, 10));
  }
  if (el.type === 'email' || /e-?mail/i.test(label)) return 'name@company.com';
  if (/phone/i.test(label)) return '+234 801 234 5678';
  // very short codes (NG, 566) must stay valid, so make a fresh one of the same shape
  if (hint && /^[A-Z0-9]+$/.test(hint) && (hint.length <= 4 || /^\d+$/.test(hint))) return randomLike(hint);
  let text = hint;
  if (!text) text = /description|comment|note/i.test(label) ? 'Sample note added with quick-fill' : `Sample ${label || 'value'}`;
  // names and codes must be unique, so give them a short tag
  if (/(^|\s)(code|name|id|ref|reference)\b/i.test(label) && !/description/i.test(label)) {
    const tag = suffix();
    const room = el.maxLength > 0 ? el.maxLength - tag.length : Infinity;
    text = `${text.slice(0, Math.max(1, room))}${tag}`.slice(0, el.maxLength > 0 ? el.maxLength : undefined);
  }
  return text;
}

// Prefer a later option so codes that already exist (the first ones) are less likely to be picked
function pickOption(el) {
  // skip the placeholder, "— None —", and anything marked as already in use
  const options = [...el.options].filter((o) => !o.disabled && o.value !== '' && o.value !== '__none' && !/· in use/.test(o.textContent));
  if (!options.length) return null;
  const from = Math.floor(options.length * 0.4);
  return options[from + Math.floor(Math.random() * (options.length - from))].value;
}

async function waitFor(test, ms = 1200) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const v = test();
    if (v) return v;
    await sleep(30);
  }
  return null;
}

// Opens the lookup pop-up and takes the first row (or the first couple of options for multi-selects)
async function fillLookup(wrap) {
  wrap.querySelector('.lookup-field__plus')?.click();
  const sheet = await waitFor(() => document.querySelector('.lookup__sheet'));
  if (!sheet) return;
  const options = [...sheet.querySelectorAll('.lookup__option input')];
  if (options.length) {
    options.slice(0, 2).forEach((i) => i.click());
    await sleep(30);
    [...sheet.querySelectorAll('.lookup__buttons button')].pop()?.click();
  } else {
    sheet.querySelector('tbody tr')?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  }
  await waitFor(() => !document.querySelector('.lookup__sheet'));
  await sleep(40);
}

export async function fillField(el) {
  const wrap = el.closest('.lookup-field');
  if (wrap) return fillLookup(wrap);
  if (el.tagName === 'SELECT') {
    const value = pickOption(el);
    if (value != null) setValue(el, value);
    return undefined;
  }
  setValue(el, sampleText(el));
  return undefined;
}

// Fills every empty field in order. Fields that appear or unlock as others fill (sub-category…) are caught on later passes.
export async function fillForm(form) {
  for (let pass = 0; pass < 3; pass += 1) {
    let changed = false;
    for (const el of fieldsOf(form)) {
      if (!isEmpty(el)) continue;
      // optional reference fields (e.g. Parent) are left for the user
      if (el.closest('.lookup-field') && !isRequired(el)) continue;
      await fillField(el);
      changed = true;
      await sleep(50);
    }
    if (!changed) break;
  }
  form.querySelector('button[type="submit"]')?.focus();
}

const DOUBLE_TAP_MS = 700;

/** Wires Tab behaviour onto a form element; returns a cleanup function. */
export function attachQuickFill(form) {
  let firstTabAt = 0;
  let busy = false;

  let fillAllNext = false;

  const onKey = async (e) => {
    if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    // a lookup pop-up is still being filled: a quick second Tab means "fill the rest" once it's done
    if (busy) {
      if (firstTabAt && Date.now() - firstTabAt < 2500) fillAllNext = true;
      e.preventDefault();
      return;
    }
    const el = e.target;
    const fields = fieldsOf(form);
    const now = Date.now();

    // second quick Tab after leaving the first field → fill the whole form
    if (firstTabAt && now - firstTabAt < DOUBLE_TAP_MS) {
      firstTabAt = 0;
      e.preventDefault();
      busy = true;
      try {
        await fillForm(form);
      } finally {
        busy = false;
      }
      return;
    }
    firstTabAt = el === fields[0] ? now : 0;

    if (!isFillable(el) || !isEmpty(el)) return;
    if (el.closest('.lookup-field')) {
      e.preventDefault();
      busy = true;
      try {
        await fillField(el);
        if (fillAllNext) {
          fillAllNext = false;
          firstTabAt = 0;
          await fillForm(form);
          return;
        }
        const next = fieldsOf(form)[fieldsOf(form).indexOf(el) + 1];
        (next ?? form.querySelector('button[type="submit"]'))?.focus();
      } finally {
        busy = false;
      }
      return;
    }
    // plain inputs and selects: fill, then let Tab move on as usual
    await fillField(el);
  };

  form.addEventListener('keydown', onKey);
  return () => form.removeEventListener('keydown', onKey);
}
