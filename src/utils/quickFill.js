import { generateTempPassword } from '../data/passwords.js';
import { approvedPolicies } from '../data/policies.js';
import { isoDay, todayIso } from './format.js';

/*
 * Quick-fill for "create new" forms, so a form can be filled in seconds:
 *   Tab (once, from anywhere in the form) → fills every empty field with a sample value, then focuses Submit;
 *   once nothing is left to fill, Tab moves between fields as usual
 * It works on the rendered form (setting values the way a user typing would), so every form gets it
 * without knowing about it. Lookup fields are filled by opening their pop-up and picking the first row.
 * Values are realistic and agree with each other: one fill uses one sample person (name, email, username),
 * a Lagos address, real amounts, a password that meets the policy, and — on a new country — one real
 * country with its own currency and time zone.
 */

const SKIP = '.cal-add, .cal-popover, .tb-grid, .lookup, [data-no-autofill]';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const digits = (n) => Array.from({ length: n }, (_, i) => Math.floor(Math.random() * 9) + (i === 0 ? 1 : 0)).join('');
// a YYYY-MM-DD day plus n days, on the same local calendar as the app's todayIso()
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
const plusDays = (n) => addDays(todayIso(), n);

// dates that close what another date opens: settlement after trade, to after from, maturity after settlement
const END_DATE = /settle|value date|maturity|(^|\s)to\b|end|expir|termination|renewal|until/i;
function sampleDate(el, form, label) {
  if (!END_DATE.test(label)) return todayIso();
  // never before any date already on the form (the trade date, the from date…)
  const latest = [...form.querySelectorAll('input[type="date"]')].filter((d) => d !== el && d.value).map((d) => d.value).sort().pop();
  const base = latest && latest > todayIso() ? latest : todayIso();
  return addDays(base, /maturity/i.test(label) ? 91 : /settle|value date/i.test(label) ? 0 : 30);
}

const FIRST_NAMES = ['Adaeze', 'Tunde', 'Chiamaka', 'Ifeanyi', 'Folake', 'Emeka', 'Ngozi', 'Bolaji', 'Kemi', 'Segun'];
const LAST_NAMES = ['Okafor', 'Adeyemi', 'Balogun', 'Eze', 'Nwosu', 'Lawal', 'Okonkwo', 'Bello'];
const COMPANIES = ['Lekki Capital Partners', 'Harbour Point Holdings', 'Marina Trade Finance', 'Ikoyi Asset Managers', 'Eko Pension Trustees', 'Unity Commodities'];
// countries a new Country record can be (none is in the seed, and the app has each one's time zone):
// ISO, name, currency (USD where the local currency isn't set up), time zone
const NEW_COUNTRIES = [
  ['KE', 'Kenya', 'USD', /Nairobi/i],
  ['GH', 'Ghana', 'USD', /Accra/i],
  ['EG', 'Egypt', 'USD', /Cairo/i],
  ['HK', 'Hong Kong', 'USD', /Hong Kong/i],
  ['IT', 'Italy', 'EUR', /Paris|Frankfurt|Zurich/i],
  ['NL', 'Netherlands', 'EUR', /Paris|Frankfurt/i],
];

// the sample this fill uses, so every field agrees with the others
let ctx = null;
const newContext = () => {
  const [iso, name, ccy, tz] = pick(NEW_COUNTRIES);
  const company = pick(COMPANIES);
  return { first: pick(FIRST_NAMES), last: pick(LAST_NAMES), company, country: { iso, name, ccy, tz }, n: digits(3) };
};
const context = () => (ctx ??= newContext());

export const labelOf = (el) => (document.querySelector(`label[for="${el.id}"]`)?.textContent ?? el.getAttribute('aria-label') ?? '').replace('*', '').trim();

export function isFillable(el) {
  if (!el?.matches?.('input, select, textarea') || el.disabled || el.closest(SKIP)) return false;
  if (['hidden', 'checkbox', 'radio', 'file', 'button', 'submit', 'reset'].includes(el.type)) return false;
  return !el.readOnly || Boolean(el.closest('.lookup-field'));
}

export const isEmpty = (el) => el.value === '' || el.value == null;
const isRequired = (el) => Boolean(document.querySelector(`label[for="${el.id}"] .field__req`));

// All fillable fields of a form, in page order
export const fieldsOf = (form) => [...form.querySelectorAll('input, select, textarea')].filter(isFillable);

// the current value of another field on the form, by its label ("ISO Code", "Name"…)
const valueOf = (form, re) => {
  const el = [...form.querySelectorAll('input, select, textarea')].find((f) => re.test(labelOf(f)));
  if (!el) return '';
  return el.tagName === 'SELECT' ? (el.selectedOptions[0]?.textContent ?? '') : el.value;
};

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

// Makes a name or code unique the way it's written: "Senior Dealer 482", "Bond_OCI_482", "GLOBEX482"
function tagged(text, maxLength) {
  const { n } = context();
  text = text.replace(/[\s_]*\d+$/, '') || text;
  const sep = /_/.test(text) ? '_' : /\s/.test(text) ? ' ' : '';
  const room = maxLength > 0 ? maxLength - n.length - sep.length : Infinity;
  return `${text.slice(0, Math.max(1, room)).trim()}${sep}${n}`;
}

// A believable value for a text-like field: from rules for well-known fields, else its placeholder, else its label
// sample names for Business Process items, by the page they're created on
const BP_NAMES = {
  queues: 'FX deals input queue',
  'transformation-rules': 'SWIFT MT320 confirmation',
  'checklist-items': 'Counterparty limit confirmed',
  apis: 'Fetch FX reference rates',
  events: 'Settlement payment confirmed',
  connections: 'Treasury market data feed',
  'ai-skills': 'Confirmation wording check',
  templates: 'FX deal capture',
};

// a valid LEI: 18 characters, then the two ISO 17442 (mod 97) check digits
function sampleLei() {
  const base = `5493${digits(4)}OGTR${digits(6)}`;
  const num = BigInt([...`${base}00`].map((ch) => (/\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55))).join(''));
  return `${base}${String(98n - (num % 97n)).padStart(2, '0')}`;
}

function sampleText(el, form) {
  const c = context();
  const label = labelOf(el);
  const page = window.location.pathname.replace(/^\/egora-design(?=\/)/, '');
  const hint = exampleOf(el);

  if (el.type === 'password') return generateTempPassword(approvedPolicies());
  // a rule must start after today
  if (el.type === 'date' && /effective from/i.test(label) && (page.includes('/configuration/rules') || page.includes('/configuration/business-rules'))) return plusDays(1);
  if (el.type === 'date') return sampleDate(el, form, label);
  // rates and percentages (e.g. a deal's Discount Rate (%)) need a number in range
  if (/\brate\b|\(%\)|percent|yield/i.test(label) && !/date|type|source|basis/i.test(label)) return '12.5';
  if (el.type === 'time') return '17:00';
  if (/max(imum)? length/i.test(label)) return '60';
  if (el.type === 'number') {
    const num = hint?.replace(/,/g, '');
    if (num && !Number.isNaN(Number(num))) return num;
    return String(Math.max(Number(el.min || 0) + 9, 10));
  }

  // identifiers that must pass their own checks
  if (/^lei$/i.test(label)) return sampleLei();
  if (/\burl\b/i.test(label)) return 'https://api.meristem.com/treasury/v1';
  // Business Process items: a name that says what the item is
  const bp = page.match(/^\/business-process\/(?:integrations\/)?([a-z-]+)/)?.[1];
  if (bp && /^(queue |rule |item |skill |template |api |event |connection )?name$/i.test(label) && BP_NAMES[bp]) return `${BP_NAMES[bp]} ${c.n}`;

  // digits-only boxes (limits, counts, tenors)
  if (el.inputMode === 'numeric' || el.inputMode === 'decimal') {
    if (/per[- ]deal/i.test(label)) return '100000000';
    if (/limit|amount|value|commission|nominal|notional/i.test(label)) return '500000000';
    if (/tenor|days/i.test(label)) return '364';
    return '12';
  }

  // people
  if (/first name|given name/i.test(label)) return c.first;
  if (/last name|surname/i.test(label)) return c.last;
  if (el.type === 'email' || /e-?mail/i.test(label)) return `${c.first}.${c.last}@meristem.com`.toLowerCase();
  if (/user ?name|login/i.test(label)) return `${c.first}.${c.last}${c.n}`.toLowerCase().slice(0, 30);
  if (/workspace/i.test(label)) return `WS-LAG-${c.n}`;
  if (/phone/i.test(label)) return '+234 801 234 5678';
  if (/mobile/i.test(label)) return `803${digits(7)}`;
  if (/host ?name/i.test(label)) return `ws-lagos-${c.n}`;

  // places
  if (/^address|street/i.test(label) && !/\bip\b|e-?mail/i.test(label)) return '14 Marina Road, Lagos Island';
  if (/^city|town/i.test(label)) return 'Lagos';
  if (/^state|province/i.test(label)) return 'Lagos';
  if (/zip|post ?code/i.test(label)) return '101001';
  if (page.includes('/countries/') && /iso/i.test(label)) return c.country.iso;
  if (page.includes('/countries/') && /^name$/i.test(label)) return c.country.name;

  // organisations
  if (page.includes('/legal-entity/legal-entity') && /full name/i.test(label)) return c.company;
  if (page.includes('/legal-entity/legal-entity') && /short name/i.test(label)) return `${c.company.split(/\s+/).map((w) => w[0]).join('').toUpperCase()}${c.n}`.slice(0, el.maxLength > 0 ? el.maxLength : 20);

  // money and references
  if (/face value|amount|nominal|notional|principal|consideration/i.test(label)) return '250000000';
  if (/reference/i.test(label)) return `MER-${new Date().getFullYear()}-${c.n}${digits(2)}`;
  if (/external system code/i.test(label)) return `T24-${(valueOf(form, /^iso code$/i) || 'NGN').slice(0, 3).toUpperCase()}`;
  if (/^values$/i.test(label)) return 'ACTIVE\nSUSPENDED\nCLOSED';

  // descriptions that should follow the record (a calendar describes its own centre)
  if (/description/i.test(label) && page.includes('/holiday-calendar/')) {
    const name = valueOf(form, /^name$/i).replace(/\s*holiday calendar$/i, '');
    return `${name || 'Financial centre'} public and bank holidays`;
  }
  if (/description|comment|note/i.test(label)) return 'Created with quick-fill for testing';

  // very short codes (NG, 566) must stay valid, so make a fresh one of the same shape
  if (hint && /^[A-Z0-9]+$/.test(hint) && (hint.length <= 4 || /^\d+$/.test(hint))) return randomLike(hint);
  // an UPPER-CASE person name example ("OGUNSANWO ANJOLA") → the sample person, same style
  if (hint && /^[A-Z]+( [A-Z]+)+$/.test(hint)) return `${c.last} ${c.first}`.toUpperCase();

  const text = hint ?? `${label || 'Sample'}`;
  // names and codes must be unique, so give them a short number in the same style
  if (/(^|\s)(code|name|id)\b/i.test(label) && !/description/i.test(label)) return tagged(text, el.maxLength);
  return text;
}

// options that suit what's already on the form (time zone and currency for the new country, the
// currency's own country…); null when any option will do
function preferredOptions(el, options, form) {
  const c = context();
  const label = labelOf(el);
  const page = window.location.pathname.replace(/^\/egora-design(?=\/)/, '');
  const text = (o) => o.textContent;
  if (/time ?zone/i.test(label) && page.includes('/countries/')) return options.filter((o) => c.country.tz.test(text(o)));
  if (page.includes('/countries/') && /currency/i.test(label)) return options.filter((o) => text(o).startsWith(c.country.ccy));
  if (/time ?zone/i.test(label)) return options.filter((o) => /Lagos|West Africa/i.test(text(o)));
  // a sample deal is a purchase, so its unearned buy income shows
  if (page.includes('/my-deals/') && /^direction$/i.test(label)) return options.filter((o) => text(o) === 'Buy');
  if (page.includes('/currency-definition') && /^country$/i.test(label)) {
    const ccy = valueOf(form, /^iso code$/i) || valueOf(form, /^currency$/i);
    return options.filter((o) => text(o).startsWith(ccy.slice(0, 2)));
  }
  if (page.includes('/legal-entity/legal-entity') && /classification/i.test(label)) return options.filter((o) => !/individual/i.test(text(o)));
  // a trading book whose standard, category and activity have active posting rules to attach
  if (page.includes('/trading-books/') && /financial standard/i.test(label)) return options.filter((o) => o.value === 'IFRS');
  if (page.includes('/trading-books/') && /^category$/i.test(label)) return options.filter((o) => /amortised|oci/i.test(text(o)));
  if (page.includes('/trading-books/') && /business activity/i.test(label)) return options.filter((o) => /investment/i.test(text(o)));
  // a pair's quote is never its base
  if (/quote currency/i.test(label)) {
    const base = valueOf(form, /base currency/i);
    return options.filter((o) => text(o) !== base);
  }
  return null;
}

// Prefers an option that suits the form; else a later one, so codes that already exist (the first ones) are less likely
function pickOption(el, form) {
  // skip the placeholder, "— None —", and anything marked as already in use
  const options = [...el.options].filter((o) => !o.disabled && o.value !== '' && o.value !== '__none' && !/· in use/.test(o.textContent));
  if (!options.length) return null;
  const preferred = preferredOptions(el, options, form);
  if (preferred?.length) return pick(preferred).value;
  if (preferred && !isRequired(el)) return null;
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
async function fillLookup(wrap, el) {
  wrap.querySelector('.lookup-field__plus')?.click();
  const sheet = await waitFor(() => document.querySelector('.lookup__sheet'));
  if (!sheet) return;
  const options = [...sheet.querySelectorAll('.lookup__option input')];
  if (options.length) {
    options.slice(0, 2).forEach((i) => i.click());
    await sleep(30);
    [...sheet.querySelectorAll('.lookup__buttons button')].pop()?.click();
  } else {
    // a single pick: the pop-up lists one card per record and a click picks it (15 Dec 2026)
    const rows = [...sheet.querySelectorAll('button.lookup__option')];
    const row = (/classification/i.test(labelOf(el)) && (rows.find((r) => /corporate|company/i.test(r.textContent)) ?? rows.find((r) => !/individual|central bank/i.test(r.textContent)))) || rows[0];
    if (row) row.click();
    else sheet.querySelector('.lookup__close')?.click();
  }
  await waitFor(() => !document.querySelector('.lookup__sheet'));
  await sleep(40);
}

export async function fillField(el, form = el.form) {
  const wrap = el.closest('.lookup-field');
  if (wrap) return fillLookup(wrap, el);
  if (el.tagName === 'SELECT') {
    const value = pickOption(el, form);
    if (value != null) setValue(el, value);
    return undefined;
  }
  setValue(el, sampleText(el, form));
  return undefined;
}

const SAMPLE_DEALS_CSV = () => {
  const today = plusDays(0);
  return [
    'Deal Reference,Counterparty,Product,Currency,Start Amount,Balance Amount,Settlement Date,Trade Date',
    `ZCB${today.slice(0, 4)}/${digits(7)},Access Bank Plc,Zero Coupon Bonds,NGN,100000000,98500000,${today},${today}`,
    `ZCB${today.slice(0, 4)}/${digits(7)},Zenith Bank Plc,Zero Coupon Bonds,NGN,250000000,246100000,${today},${today}`,
    `ZCB${today.slice(0, 4)}/${digits(7)},Stanbic IBTC Holdings,Zero Coupon Bonds,NGN,75000000,73900000,${today},${today}`,
  ].join('\n');
};

function fillFiles(form) {
  form.querySelectorAll('input[type="file"]').forEach((input) => {
    if (input.files?.length || input.closest(SKIP)) return;
    const holder = input.closest('tr, .field');
    if (!holder?.querySelector('.field__req')) return;
    const csv = /\.csv/i.test(input.accept);
    const name = csv ? 'batch-deals.csv' : `${(holder.querySelector('td')?.textContent ?? 'Document').replace('*', '').trim()}.pdf`;
    const dt = new DataTransfer();
    dt.items.add(new File([csv ? SAMPLE_DEALS_CSV() : 'Sample document'], name, { type: csv ? 'text/csv' : 'application/pdf' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

// Required multi-select dropdowns (Products, Traders, Holiday Calendars…) with nothing picked: open, tick a sensible
// option or two, Done
const emptyMultiSelects = (form) => [...form.querySelectorAll('.ms')].filter((ms) => !ms.closest(SKIP) && ms.querySelector('.field__req') && !ms.querySelector('.ms__chip') && !ms.querySelector('.ms__trigger')?.disabled);
const MULTI_PREFERRED = [
  [/^products?$/i, /^(FGN Bonds|Treasury Bills)$/],
  [/holiday/i, /^NGLAG\b/],
];
async function fillMultiSelects(form) {
  for (const ms of emptyMultiSelects(form)) {
    ms.querySelector('.ms__trigger').click();
    const list = await waitFor(() => ms.querySelector('.ms__list'));
    if (!list) continue;
    const label = (ms.querySelector('.field__label')?.textContent ?? '').replace('*', '').trim();
    const opts = [...list.querySelectorAll('.ms__option')];
    const want = MULTI_PREFERRED.find(([re]) => re.test(label))?.[1];
    const picks = (want && opts.filter((o) => want.test(o.querySelector('.ms__text')?.textContent ?? ''))) || [];
    for (const o of picks.length ? picks : opts.slice(0, 2)) {
      o.click();
      await sleep(40);
    }
    ms.querySelector('.ms__done')?.click();
    await sleep(40);
  }
}

// Required chip groups (e.g. Trigger Events) with nothing picked: pick the first chip
function fillChipGroups(form) {
  form.querySelectorAll('[role="group"]').forEach((group) => {
    const chips = [...group.querySelectorAll('button[aria-pressed]')];
    const required = group.parentElement?.querySelector('.field__req');
    if (required && chips.length && !chips.some((b) => b.getAttribute('aria-pressed') === 'true')) chips[0].click();
  });
}

// Fills every empty field in order. Fields that appear or unlock as others fill (sub-category…) are caught on later passes.
export async function fillForm(form) {
  ctx = newContext();
  for (let pass = 0; pass < 3; pass += 1) {
    let changed = false;
    for (const el of fieldsOf(form)) {
      if (!isEmpty(el)) continue;
      // optional reference fields (e.g. Parent) are left for the user
      if (el.closest('.lookup-field') && !isRequired(el)) continue;
      await fillField(el, form);
      changed = true;
      await sleep(50);
    }
    if (emptyMultiSelects(form).length) {
      await fillMultiSelects(form);
      changed = true;
    }
    fillChipGroups(form);
    fillFiles(form);
    if (!changed) break;
  }
  ctx = null;
  // pages with required parts off-screen (e.g. a deal's documents) fill those themselves
  window.dispatchEvent(new CustomEvent('egora:quickfill', { detail: { form } }));
  // Submit stays greyed out until the form is complete: wait for it to turn on, then focus it
  const submit = await waitFor(() => {
    const b = form.querySelector('button[type="submit"]') ?? document.querySelector('.page-header__slot button[type="submit"]');
    return b && !b.disabled ? b : null;
  }, 800);
  submit?.focus();
}

// Empty fields one Tab would fill (optional reference fields are left for the user), plus empty required multi-selects
const pendingOf = (form, skip) => [
  ...fieldsOf(form).filter((el) => isEmpty(el) && !skip.has(el) && !(el.closest('.lookup-field') && !isRequired(el))),
  ...emptyMultiSelects(form),
];

/** Wires Tab behaviour onto a form element; returns a cleanup function. */
export function attachQuickFill(form) {
  let busy = false;
  // fields a fill couldn't complete (e.g. a select with no options): Tab moves past them as usual
  let leftover = new Set();

  const onKey = async (e) => {
    if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    if (busy) return e.preventDefault();
    // nothing left to fill: Tab moves focus as usual
    if (!pendingOf(form, leftover).length) return;
    e.preventDefault();
    busy = true;
    try {
      await fillForm(form);
      leftover = new Set(fieldsOf(form).filter(isEmpty));
    } finally {
      busy = false;
    }
  };

  form.addEventListener('keydown', onKey);
  return () => form.removeEventListener('keydown', onKey);
}
