// Configuration › Products: what every product shares — how a field is described and shown, bank policy, and the store
// with the product lifecycle (save → simulate → sign off → submit → approve; a live product's change is held until approved).
import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from '../mockData.js';
import { formatDay, todayIso } from '../../utils/format.js';
import { valuesOf } from '../domains.js';

export const PRODUCTS_BASE = '/configuration/products';
export const CHARGES_BASE = '/configuration/charges'; // Charges sits directly under Configuration (2 Dec 2026)
// All Products: every product type in one table, filtered by ?type=<def key>
export const allProductsPath = (key) => `${PRODUCTS_BASE}/all${key ? `?type=${key}` : ''}`;
// Product Category (3 Dec 2026 review): the read-only first field of every product form (the New Product form puts its dropdown
// there). Categories come from Static Data › Domain Data › Product Category (FX, MM, REPO, DEBT).
export const productTypeField = (label) => ({ type: 'ro', key: 'productType', label: 'Product Category', value: () => label });
export const categoryItem = (code) => valuesOf('productCategory', { all: true }).find((c) => c.value === code) ?? null;
// Product Type: the category's metadata (FX → FX_SPOT: Spot, FX_FORWARD: Outright…). `valueAs: 'label'` keeps a
// product type that still saves the display text (Debt: 'Treasury bill'); the value the record already has stays offered.
export const categoryTypeOptions = (code, { valueAs = 'key' } = {}) => (v) => {
  const list = (categoryItem(code)?.metadata ?? []).map((m) => ({ value: valueAs === 'label' ? m.value : m.key, label: m.value || m.key }));
  return v?.type && !list.some((o) => o.value === v.type) ? [...list, { value: v.type, label: v.type }] : list;
};
export const TYPE_INFO = 'From Static Data › Domain Data › Product Category (the category’s metadata)';

/* ---------- settlement fields every product shares (3 Dec 2026 review) ---------- */
// Whose SSI: the counterparty's or the dealer's; Counterparty is the default
export const whoseSsiField = (key = 'ssi') => ({ type: 'radio', key, label: 'Whose SSI', options: ['Counterparty', 'Dealer'], info: 'Whose standing settlement instructions a deal uses. Counterparty is the default.' });
// Confirmation Method: Static Data › Domain Data › Confirmation Method, the methods whose Categories metadata lists this category
export const confirmOptions = (category) => (v) => {
  const list = valuesOf('confirmationMethod')
    .filter((x) => (x.metadata?.find((m) => m.key === 'Categories')?.value ?? '').split(',').map((c) => c.trim()).includes(category))
    .map((x) => ({ value: x.value, label: x.name }));
  const all = valuesOf('confirmationMethod', { all: true });
  // a value no longer offered still shows, so it can be seen and removed
  const extra = [].concat(v?.confirm ?? []).filter((c) => c && !list.some((o) => o.value === c));
  return [...list, ...extra.map((c) => ({ value: c, label: all.find((x) => x.value === c)?.name ?? c }))];
};
// SWIFT, Email, or both (16 Dec 2026)
export const confirmField = (category, o = {}) => ({ type: 'multi', key: 'confirm', label: 'Confirmation Method', options: confirmOptions(category), info: 'SWIFT, Email, or both. From Static Data › Domain Data › Confirmation Method', ...o });

/* ---------- describing fields ---------- */
// key, label and: req, info (ⓘ tooltip), when(v) → shown, na(v) → "n/a: …" text (greyed), disabled(v), policy handled by the product
const make = (type) => (key, label, o = {}) => ({ type, key, label, ...o });
const opt = (type) => (key, label, options, o = {}) => ({ type, key, label, options, ...o });
export const f = {
  text: make('text'),
  num: make('num'),
  date: make('date'),
  time: make('time'),
  area: make('area'),
  tick: make('tick'),
  switch: make('switch'),
  sel: opt('sel'),
  multi: opt('multi'),
  radio: opt('radio'),
  look: (key, label, lookup, o = {}) => ({ type: 'look', key, label, lookup, ...o }),
  looks: (key, label, lookup, o = {}) => ({ type: 'looks', key, label, lookup, ...o }),
  rows: (key, label, columns, o = {}) => ({ type: 'rows', key, label, columns, full: true, ...o }),
  ro: (key, label, value, o = {}) => ({ type: 'ro', key, label, value, ...o }),
  // Additional Information: attribute / value pairs, as on every other create screen
  kv: (key, label, o = {}) => ({ type: 'kv', key, label, span: 2, ...o }), // half the row: Attribute and Value line up with the columns above
  // a number and a unit (Days, Weeks, Months, Years), kept as text like "18 months" (16 Dec 2026)
  period: make('period'),
};

/* ---------- periods: "1 day", "2 weeks", "18 months", "3 years" ---------- */
export const PERIOD_UNITS = ['Days', 'Weeks', 'Months', 'Years'];
const UNIT_DAYS = { day: 1, week: 7, month: 30, year: 365 };
export const parsePeriod = (s) => {
  const m = String(s ?? '').trim().match(/^(\d+)\s*(day|week|month|year)s?$/i);
  return m ? { n: m[1], unit: `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}s` } : { n: '', unit: 'Days' };
};
export const periodText = (n, unit) => (n === '' || n == null ? '' : `${n} ${unit.toLowerCase().replace(/s$/, '')}${Number(n) === 1 ? '' : 's'}`);
// in days, for comparing (a month counts as 30 days, a year as 365)
export const periodDays = (s) => {
  const m = String(s ?? '').trim().match(/^(\d+)\s*(day|week|month|year)/i);
  return m ? Number(m[1]) * UNIT_DAYS[m[2].toLowerCase()] : 0;
};
// a lookup over any list of records
export const lk = (title, items, { id = 'id', label = (r) => r[id], columns, describe = (r) => r.name ?? '', search = (r) => Object.values(r).filter((x) => typeof x === 'string').join(' '), filters, flags } = {}) => ({
  title,
  searchPlaceholder: 'Search…',
  items,
  get: (x) => items().find((r) => r[id] === x),
  id: (r) => r[id],
  label: (r) => (r ? label(r) : ''),
  describe,
  searchText: search,
  columns: columns ?? [{ key: id, header: 'Code' }, { key: 'name', header: 'Name' }, { key: 'status', header: 'Status' }],
  filters,
  flags, // (record) → currency codes (USD, EUR…) whose flags lead the record in the lookup pop-up
});

export const isBlank = (v) => v === '' || v == null || (Array.isArray(v) && v.length === 0);
export const num = (v) => {
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isNaN(n) ? null : n;
};
export const money = (n, dp = 2) => (n == null || Number.isNaN(n) ? '—' : n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }));
export const round = (n, dp = 2) => Math.round((n + Number.EPSILON) * 10 ** dp) / 10 ** dp;
export const day = (iso) => (iso ? formatDay(iso.slice(0, 10)) : '—');
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export const optsOf = (field, v, row) => {
  const list = typeof field.options === 'function' ? field.options(v, row) : (field.options ?? []);
  return list.map((o) => (typeof o === 'string' || typeof o === 'number' ? { value: String(o), label: String(o) } : o));
};
const call = (x, v) => (typeof x === 'function' ? x(v) : x);
export const visible = (field, v) => !field.when || field.when(v);
export const naText = (field, v) => field.na?.(v) || null;
export const required = (field, v) => Boolean(call(field.req, v)) && visible(field, v) && !naText(field, v) && !call(field.disabled, v);
export const lookupOf = (field, v) => (typeof field.lookup === 'function' ? field.lookup(v) : field.lookup);

// the rows of a rows field: the record’s own, or worked out
export const rowsOf = (field, v) => (field.value ? field.value(v) : (v[field.key] ?? []));
// how a value reads
export function show(field, v, value = v[field.key], row) {
  if (field.type === 'ro') return (field.value ? call(field.value, v) : value) || '—';
  if (naText(field, v)) return 'Not required';
  if (field.type === 'tick') return value ? 'Yes' : 'No';
  if (field.type === 'switch') return value ? 'On' : 'Off';
  if (field.type === 'kv') return (value ?? []).filter((a) => a.key?.trim()).map((a) => `${a.key}: ${a.value}`).join('; ') || '—';
  if (isBlank(value)) return '—';
  if (field.type === 'date') return day(value);
  if (field.type === 'sel' || field.type === 'radio') return optsOf(field, v, row).find((o) => o.value === String(value))?.label ?? String(value);
  if (field.type === 'multi') return value.map((x) => optsOf(field, v).find((o) => o.value === x)?.label ?? x).join(', ');
  if (field.type === 'look') return lookupOf(field, v).label(lookupOf(field, v).get(value)) || value;
  if (field.type === 'looks') return value.map((x) => lookupOf(field, v).label(lookupOf(field, v).get(x)) || x).join(', ');
  if (field.type === 'rows') return value.map((r) => field.columns.map((c) => show(c, v, r[c.key], r)).filter((x) => x !== '—').join(' ')).join('; ');
  return String(value);
}

/* ---------- bank policy ---------- */
export const policyValue = (def, key, v) => call(def.policy?.[key], v);
export const policyText = (def, field, v) => {
  const p = policyValue(def, field.key, v);
  return isBlank(p) ? '' : show(field, v, p);
};
// the policy value is filled in where the field is blank; `keys` limits it (a new record skips type-dependent ones)
export function fillPolicy(def, v, keys = Object.keys(def.policy ?? {})) {
  const out = { ...v };
  const fields = allFields(def, v);
  keys.forEach((k) => {
    const field = fields.find((x) => x.key === k);
    if (!field || !visible(field, out) || naText(field, out) || !isBlank(out[k])) return;
    const p = policyValue(def, k, out);
    if (!isBlank(p)) out[k] = p;
  });
  return out;
}

/* ---------- a product's areas ---------- */
export const tabsOf = (def, v) => def.tabs.filter((t) => !t.when || t.when(v));
export const sectionsOf = (tab, v) => tab.sections.map((s) => ({ ...s, fields: s.fields.filter((x) => visible(x, v)) })).filter((s) => s.fields.length);
export const allFields = (def, v) => tabsOf(def, v).flatMap((t) => t.sections.flatMap((s) => s.fields));

// required fields blank → their message; then the product's own rules
export function errorsOf(def, v, rec, { draft = false } = {}) {
  const e = {};
  tabsOf(def, v).forEach((t) => {
    if (t.off?.(v)) return;
    sectionsOf(t, v).forEach((s) =>
      s.fields.forEach((x) => {
        if (!required(x, v)) return;
        if (x.type === 'rows' ? isBlank(v[x.key]) : isBlank(v[x.key])) e[x.key] = x.message ?? `${['sel', 'multi', 'look', 'looks', 'radio'].includes(x.type) ? 'Choose' : x.type === 'rows' ? 'Add' : 'Enter'} the ${x.label.split(' ').map((w) => (w === w.toUpperCase() ? w : w.toLowerCase())).join(' ')}.`;
      })
    );
  });
  const more = def.validate?.(v, rec, { draft }) ?? {};
  Object.entries(more).forEach(([k, m]) => m && !e[k] && (e[k] = m));
  return e;
}
export function progressOf(def, v) {
  const out = {};
  let done = 0;
  let total = 0;
  tabsOf(def, v).forEach((t) => {
    const req = t.off?.(v) ? [] : sectionsOf(t, v).flatMap((s) => s.fields.filter((x) => required(x, v)));
    const d = req.filter((x) => !isBlank(v[x.key])).length;
    out[t.id] = { done: d, total: req.length };
    done += d;
    total += req.length;
  });
  return { ...out, overall: { done, total } };
}
export const tabOfField = (def, v, key) => tabsOf(def, v).find((t) => t.sections.some((s) => s.fields.some((x) => x.key === key)))?.id ?? tabsOf(def, v)[0].id;

// the whole record, area by area: feeds the view page and Export PDF
export function overviewOf(def, v) {
  return tabsOf(def, v)
    .filter((t) => !t.off?.(v))
    .map((t) => ({
      id: t.id,
      label: t.label,
      sections: sectionsOf(t, v)
        .flatMap((s) => {
          const plain = s.fields.filter((x) => x.type !== 'rows' && x.type !== 'kv');
          const tables = s.fields.filter((x) => x.type === 'rows');
          const pairs = s.fields.filter((x) => x.type === 'kv');
          return [
            plain.length && { title: s.title, fields: plain.map((x) => [x.label, show(x, v), x.type === 'area' ? { wide: true } : undefined]) },
            ...tables.map((x) => ({ title: x.label, columns: x.columns.map((c) => c.label), rows: rowsOf(x, v).map((r) => x.columns.map((c) => show(c, v, r[c.key], r))) })),
            ...pairs.map((x) => ({ title: x.label, columns: ['Attribute', 'Value'], rows: (v[x.key] ?? []).filter((a) => a.key?.trim()).map((a) => [a.key, a.value || '—']) })),
          ];
        })
        .filter(Boolean),
    }));
}

// what a change changes: [{ field, from, to }]
export function diffOf(def, before, after) {
  const fields = [...new Map([...allFields(def, before), ...allFields(def, after)].map((x) => [x.key, x])).values()];
  return fields.filter((x) => x.type !== 'ro' && JSON.stringify(before[x.key] ?? null) !== JSON.stringify(after[x.key] ?? null)).map((x) => ({ field: x.label, from: show(x, before), to: show(x, after) }));
}

/* ---------- the store ---------- */
export const configOf = (r) => r.change?.v ?? r.v;
export const configKey = (v) => JSON.stringify(v);
const now = () => new Date().toISOString();
let seq = 0;
const log = (action, extra = {}) => ({ id: `pa${++seq}`, action, by: CURRENT_USER.name, at: now(), ...extra });

// live: Active, or live with a change or a retirement waiting for approval
export const isLive = (r) => r.status === 'Active' || (r.status === 'Pending approval' && r.pending?.type !== 'create' && r.pending?.previousStatus === 'Active');
export const listStatus = (r) => (r.status === 'Active' && r.change ? 'Unsubmitted changes' : r.status);
export const stampsOf = (r) => (r.change ? r.change : r);
export const simPassed = (r) => stampsOf(r).sim?.key === configKey(configOf(r));
export const signedOff = (r, fn) => stampsOf(r).signoffs?.[fn]?.key === configKey(configOf(r));

// one seeded record: created by Sarah Ojomo, approved by Omotoyosi Iodeyeyiwa
export function seeded(id, status, v, { version = 1, at = '2026-10-12T09:20:00.000Z', signs = [], ...more } = {}) {
  const key = configKey(v);
  const approved = { id: `${id}-a1`, action: 'Approved', by: 'Omotoyosi Iodeyeyiwa', at: '2026-10-14T11:05:00.000Z' };
  const submitted = { id: `${id}-a0`, action: 'Created and submitted for approval', by: 'Sarah Ojomo', at };
  const stamps = status === 'Draft' ? { sim: null, signoffs: {} } : { sim: { key, at, by: 'Sarah Ojomo' }, signoffs: Object.fromEntries(signs.map((s) => [s, { key, at, by: 'Sarah Ojomo' }])) };
  return {
    id,
    status,
    version,
    v,
    change: null,
    pending: status === 'Pending approval' ? { type: 'create', by: 'Sarah Ojomo', at } : null,
    ...stamps,
    createdBy: 'Sarah Ojomo',
    createdAt: at,
    updatedAt: status === 'Active' ? approved.at : at,
    activity: status === 'Draft' ? [{ id: `${id}-d`, action: 'Saved as a draft', by: 'Sarah Ojomo', at }] : status === 'Pending approval' ? [submitted] : [approved, submitted],
    ...more,
  };
}

export function createProductStore({ seed, newId, def }) {
  let state = seed();
  const listeners = new Set();
  const set = (next) => {
    state = next;
    listeners.forEach((l) => l());
  };
  const patch = (id, fn) => set(state.map((r) => (r.id === id ? fn(r) : r)));
  const subscribe = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const at = (r, extra, action, more) => ({ ...r, ...extra, updatedAt: now(), activity: [log(action, more), ...r.activity] });
  return {
    getAll: () => state,
    get: (id) => state.find((r) => r.id === id) ?? null,
    use: () => useSyncExternalStore(subscribe, () => state),

    // Save (a draft), or save and submit in one go for the classic flow
    create(v, { submit = false } = {}) {
      const rec = {
        id: newId(v, state),
        v,
        version: 1,
        status: submit ? 'Pending approval' : 'Draft',
        pending: submit ? { type: 'create', by: CURRENT_USER.name, at: now() } : null,
        change: null,
        sim: null,
        signoffs: {},
        createdBy: CURRENT_USER.name,
        createdAt: now(),
        updatedAt: now(),
        activity: [log(submit ? 'Created and submitted for approval' : 'Saved as a draft')],
      };
      set([rec, ...state]);
      return rec;
    },
    // Save an edit: a draft or a rejected record changes in place; a live one holds the change
    save(id, v, { submit = false } = {}) {
      patch(id, (r) => {
        const changes = diffOf(def(), configOf(r), v);
        if (['Draft', 'Rejected'].includes(r.status)) {
          const next = at(r, { v }, submit ? (r.status === 'Rejected' ? 'Edited and resubmitted for approval' : 'Submitted for approval') : 'Edited', { changes });
          return submit ? { ...next, status: 'Pending approval', pending: { type: 'create', by: CURRENT_USER.name, at: now() } } : next;
        }
        if (submit) return at(r, { status: 'Pending approval', change: null, pending: { type: 'edit', by: CURRENT_USER.name, at: now(), values: v, changes: diffOf(def(), r.v, v), previousStatus: r.status } }, 'Edited and submitted for approval', { changes });
        return at(r, { change: { v, by: CURRENT_USER.name, at: now(), sim: r.change?.sim ?? null, signoffs: r.change?.signoffs ?? {} } }, 'Changes saved, not yet submitted', { changes });
      });
    },
    discard(id) {
      patch(id, (r) => at(r, { change: null }, 'Unsubmitted changes discarded'));
    },
    stampSim(id) {
      const s = { key: configKey(configOf(state.find((r) => r.id === id))), at: now(), by: CURRENT_USER.name };
      patch(id, (r) => at(r, r.change ? { change: { ...r.change, sim: s } } : { sim: s }, 'Simulation passed'));
    },
    signOff(id, fn) {
      patch(id, (r) => {
        const s = { ...stampsOf(r).signoffs, [fn]: { key: configKey(configOf(r)), at: now(), by: CURRENT_USER.name } };
        return at(r, r.change ? { change: { ...r.change, signoffs: s } } : { signoffs: s }, `${fn} sign-off recorded`);
      });
    },
    submit(id) {
      patch(id, (r) => {
        if (r.change) return at(r, { status: 'Pending approval', pending: { type: 'edit', by: CURRENT_USER.name, at: now(), values: r.change.v, stamps: { sim: r.change.sim, signoffs: r.change.signoffs }, changes: diffOf(def(), r.v, r.change.v), previousStatus: r.status } }, 'Changes submitted for approval');
        return at(r, { status: 'Pending approval', pending: { type: 'create', by: CURRENT_USER.name, at: now() } }, 'Submitted for approval');
      });
    },
    retire(id, values = {}) {
      patch(id, (r) => at(r, { status: 'Pending approval', pending: { type: 'deactivate', by: CURRENT_USER.name, at: now(), values, previousStatus: r.status } }, `${def().retire} submitted for approval`));
    },
    approve(id) {
      patch(id, (r) => {
        const p = r.pending;
        if (p.type === 'deactivate') return at(r, { pending: null, status: 'Inactive', v: { ...r.v, ...p.values } }, 'Approved');
        if (p.type === 'edit') return at(r, { pending: null, change: null, status: p.previousStatus, version: r.version + 1, v: p.values, ...(p.stamps ?? {}) }, 'Approved');
        return at(r, { pending: null, status: 'Active' }, 'Approved');
      });
    },
    reject(id, reason) {
      patch(id, (r) => at(r, { pending: null, status: r.pending.type === 'create' ? 'Rejected' : r.pending.previousStatus }, 'Rejected', { note: reason }));
    },
    recycle(id) {
      set(state.filter((r) => r.id !== id));
    },
  };
}

export const nextId = (prefix, width, all, start) => `${prefix}${String(Math.max(start - 1, ...all.map((r) => (r.id.startsWith(prefix) ? Number(r.id.slice(prefix.length)) || 0 : 0))) + 1).padStart(width, '0')}`;
export const today = () => todayIso();
export const CODE_RE = /^[A-Z0-9_]+$/;

// shared rules
export const tierClash = (rows, keyOf) => {
  const groups = new Map();
  rows.forEach((r) => groups.set(keyOf(r), [...(groups.get(keyOf(r)) ?? []), r]));
  for (const g of groups.values()) {
    const list = g.map((r) => [num(r.from) ?? 0, isBlank(r.to) ? Infinity : num(r.to)]).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < list.length; i += 1) if (list[i][0] !== list[i - 1][1]) return true;
  }
  return false;
};
export const refStatus = (list, id) => (id ? (list.find((x) => x.id === id)?.status ?? 'Missing') : null);
