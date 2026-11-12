import { Briefcase, CalendarCheck, Coins, Globe, Handshake, Layers, Library, Shapes, UserCheck, UserCog } from 'lucide-react';
import { createApprovalStore } from './approvalStore.js';
import { allTradingBooks } from './tradingBooks.js';
import { DEAL_CATEGORIES } from '../config/dealProducts.js';
import { LIMIT_BASE, LIMIT_SECTIONS } from '../config/marketRisk.js';
import { formatDay } from '../utils/format.js';

/*
 * Configuration › Limits: the ten sub-modules, each described once as a `limitModule({...})` — its fields, table
 * columns, filter, validation, uniqueness, ID prefix and seeds. Each gets its own maker–checker store
 * (createApprovalStore): creates and edits wait for a second user; approved changes go to Administration › Audits
 * as "Limit {Sub-module}". Delete is direct (no approval). Utilisation is sample data held on each record.
 */

/* ---------- reference lists (fixed samples until they come from Static Data / Administration) ---------- */

export const LIMIT_CURRENCIES = ['NGN', 'USD', 'EUR', 'GBP'];
export const LIMIT_STATUSES = ['Active', 'Suspended'];
export const RATINGS = ['AAA', 'AA', 'A', 'BBB', 'BB', 'B'];
export const COUNTRIES = ['Nigeria', 'Ghana', 'South Africa', 'Kenya', 'United Kingdom', 'United States', 'Germany'];
export const DESKS = ['FX Desk', 'Fixed Income Desk', 'Money Market Desk', 'Derivatives Desk', 'Equity Desk'];
export const COUNTERPARTIES = ['Access Bank Plc', 'Zenith Bank Plc', 'Stanbic IBTC', 'First Bank of Nigeria', 'Guaranty Trust Bank', 'Standard Chartered', 'Citibank Nigeria'];
export const BUSINESS_ROLES = ['Treasury Head', 'Treasury Dealer', 'Middle Office', 'Risk Manager', 'Market Risk Analyst'];
export const STAFF = ['Adaeze Nwosu', 'Tunde Bakare', 'Chinedu Okafor', 'Femi Adewale', 'Ngozi Okafor', 'Grace Williams', 'Ibrahim Musa'];
export const LIMIT_STATUS_FILTER = ['Active', 'Suspended', 'Pending approval', 'Rejected'];

const SUBMITTER = 'Sarah Ojomo';
const APPROVER = 'Omotoyosi Iodeyeyiwa';
const ANALYST = 'Ngozi Okafor';

const bookOptions = () => allTradingBooks().map((b) => ({ value: b.id, label: `${b.id} · ${b.name}` }));
const bookName = (id) => allTradingBooks().find((b) => b.id === id)?.name ?? id;

/* ---------- formatting ---------- */

const toNum = (v) => (v === '' || v == null ? 0 : Number(v));
export const fmtAmount = (ccy, amount) => `${ccy} ${toNum(amount).toLocaleString('en-US')}`;
export const pctOf = (used, total) => (toNum(total) > 0 ? Math.round((toNum(used) / toNum(total)) * 100) : 0);

// the options of a select field as [{ value, label }]
export const optionsOf = (f) => (typeof f.options === 'function' ? f.options() : f.options ?? []).map((o) => (typeof o === 'string' ? { value: o, label: o } : o));

/* ---------- the amount block every monetary limit ends with (§3.4) ---------- */

const amountBlock = (amountLabel) => [
  { key: 'currency', label: 'Limit Currency', type: 'select', options: LIMIT_CURRENCIES, required: true, default: 'NGN' },
  { key: 'amount', label: amountLabel, type: 'number', required: true, positive: true, money: true },
  { key: 'warningLevel', label: 'Warning Level (%)', type: 'number', required: true, default: '80', range: [1, 100] },
  { key: 'effectiveDate', label: 'Effective Date', type: 'date', required: true },
  { key: 'limitStatus', label: 'Status', type: 'select', options: LIMIT_STATUSES, required: true, default: 'Active' },
];

/* ---------- one sub-module ---------- */

const stamp = (day, time = '10:00:00') => `${day}T${time}`;

function limitModule(def) {
  const section = LIMIT_SECTIONS.find((s) => s.slug === def.slug);
  const monetary = def.amountLabel !== null;
  const amountLabel = def.amountLabel ?? 'Limit Amount';
  const fields = [...def.fields, ...(monetary ? amountBlock(amountLabel) : [])];
  const field = (k) => fields.find((f) => f.key === k);
  const subjectField = field(def.subject);
  const labels = Object.fromEntries(fields.map((f) => [f.key, f.label]));

  // a stored value as text (option labels, amounts with their currency, dates)
  const textOf = (f, v, r) => {
    if (v === '' || v == null) return '';
    if (f.type === 'select') return optionsOf(f).find((o) => o.value === v)?.label ?? v;
    if (f.type === 'date') return formatDay(v);
    if (f.money) return r ? fmtAmount(r.currency, v) : toNum(v).toLocaleString('en-US');
    if (f.type === 'number') return toNum(v).toLocaleString('en-US');
    return String(v);
  };
  const display = (k, v) => (field(k) ? textOf(field(k), v) : v);
  const nameOf = (r) => (def.name ? def.name(r) : textOf(subjectField, r[def.subject]));

  const nextId = (rows) => `${def.prefix}-${String(Math.max(0, ...rows.map((r) => Number(String(r.id).split('-')[1]) || 0)) + 1).padStart(3, '0')}`;

  // seeds → records with status, sample activity (§7) and, for some, a change waiting for someone else's approval
  const seed = def.seeds.map((s, i) => {
    const { pending, created = '2026-02-02', ...data } = s;
    const id = `${def.prefix}-${String(i + 1).padStart(3, '0')}`;
    const rec = { utilised: 0, ...data, id, pending: null, createdAt: stamp(created), updatedAt: stamp(created, '15:20:00') };
    const pct = monetary ? pctOf(rec.utilised, rec.amount) : 0;
    if (pending === 'create') {
      return {
        ...rec,
        status: 'Pending approval',
        pending: { type: 'create', by: SUBMITTER, at: stamp('2026-11-10', '14:05:00') },
        createdAt: stamp('2026-11-10', '14:05:00'),
        updatedAt: stamp('2026-11-10', '14:05:00'),
        activity: [{ id: 's0', action: 'Created and submitted for approval', by: SUBMITTER, at: stamp('2026-11-10', '14:05:00') }],
      };
    }
    const prev = monetary ? Math.round(toNum(rec.amount) * 0.8) : 0;
    const activity = monetary
      ? [
          { id: 's4', action: 'Checked utilisation', by: ANALYST, at: stamp('2026-11-06', '09:30:00'), note: `${pct}% of the limit used` },
          { id: 's3', action: 'Approved', by: APPROVER, at: stamp('2026-06-12', '11:10:00') },
          { id: 's2', action: 'Changed the limit amount', by: SUBMITTER, at: stamp('2026-06-11', '16:40:00'), changes: [{ field: amountLabel, from: fmtAmount(rec.currency, prev), to: fmtAmount(rec.currency, rec.amount) }] },
          { id: 's1', action: 'Approved', by: APPROVER, at: stamp(created, '15:20:00') },
          { id: 's0', action: 'Set up the limit', by: SUBMITTER, at: stamp(created) },
        ]
      : [
          { id: 's1', action: 'Approved', by: APPROVER, at: stamp(created, '15:20:00') },
          { id: 's0', action: 'Set up the review', by: SUBMITTER, at: stamp(created) },
        ];
    const out = { ...rec, status: rec.limitStatus ?? 'Active', activity };
    if (pending) {
      // an edit someone else submitted: the live values keep applying until it's approved
      const values = { ...valuesOf(out), ...pending };
      const changes = Object.keys(pending).map((k) => ({ field: labels[k], from: display(k, out[k]) || '—', to: display(k, values[k]) || '—' }));
      const at = stamp('2026-11-11', '10:25:00');
      return {
        ...out,
        status: 'Pending approval',
        pending: { type: 'edit', by: SUBMITTER, at, values, changes, previousStatus: out.status },
        activity: [{ id: 's9', action: 'Edited and submitted for approval', by: SUBMITTER, at, changes }, ...activity],
      };
    }
    return out;
  });

  // just the form fields of a record (stored types)
  function valuesOf(r) {
    return Object.fromEntries(fields.map((f) => [f.key, r[f.key] ?? '']));
  }

  const store = createApprovalStore({
    seed,
    fields: labels,
    display,
    resolveStatus: (r) => r.limitStatus || 'Active',
    audit: { object: `Limit ${section.label}`, id: (r) => r.id, name: nameOf },
    newId: nextId,
  });

  const thing = def.singular;
  const plural = def.plural ?? `${thing}s`;

  return {
    ...def,
    section,
    label: section.label,
    singular: thing,
    plural,
    newLabel: `New ${thing}`,
    monetary,
    amountLabel,
    fields,
    field,
    subjectField,
    idLabel: def.idLabel ?? 'Limit ID',
    store,
    use: store.use,
    listPath: section.to,
    newPath: `${LIMIT_BASE}/${def.slug}/new`,
    recordPath: (id) => `${LIMIT_BASE}/${def.slug}/${encodeURIComponent(id)}`,
    nameOf,
    textOf,
    pct: (r) => pctOf(r.utilised, r.amount),
    subtitle: (r) => (monetary ? `${fmtAmount(r.currency, r.amount)} · ${pctOf(r.utilised, r.amount)}% used` : textOf(field('period'), r.period)),
    searchText: (r) => [r.id, ...fields.map((f) => textOf(f, r[f.key])), r.status].join(' '),

    // form values are strings; blank() gives the defaults
    blank: () => Object.fromEntries(fields.map((f) => [f.key, f.default ?? ''])),
    formOf: (r) => Object.fromEntries(fields.map((f) => [f.key, r[f.key] == null ? '' : String(r[f.key])])),
    toValues: (form) => Object.fromEntries(fields.map((f) => [f.key, f.type === 'number' ? toNum(form[f.key]) : String(form[f.key] ?? '').trim()])),

    // { missing, errors }: missing = required fields still empty (greys out Submit); errors = everything, shown on Submit
    validate(form, existing) {
      const errors = {};
      const missing = [];
      fields.forEach((f) => {
        const v = String(form[f.key] ?? '').trim();
        const name = f.label.replace(/\s*\((%|days)\)$/, '').toLowerCase();
        if (!v) {
          if (f.required) {
            missing.push(f.key);
            errors[f.key] = f.type === 'select' ? `Choose the ${name}.` : `Enter the ${name}.`;
          }
          return;
        }
        if (f.positive && !(toNum(v) > 0)) errors[f.key] = 'Enter an amount greater than zero.';
        if (f.range && (toNum(v) < f.range[0] || toNum(v) > f.range[1])) errors[f.key] = `Enter a level from ${f.range[0]} to ${f.range[1]}.`;
      });
      if (def.unique && !errors[def.subject]) {
        const v = textOf(subjectField, form[def.subject]).toLowerCase();
        const taken = store.getAll().some((r) => r.id !== existing?.id && textOf(subjectField, r[def.subject]).toLowerCase() === v);
        if (taken) errors[def.subject] = `“${textOf(subjectField, form[def.subject])}” already exists.`;
      }
      return { missing, errors };
    },
  };
}

/* ---------- the ten sub-modules (§5) ---------- */

const amt = (currency, amount, utilised, effectiveDate, limitStatus = 'Active', warningLevel = 80) => ({ currency, amount, utilised, warningLevel, effectiveDate, limitStatus });

export const LIMIT_MODULES = [
  limitModule({
    slug: 'country',
    singular: 'country limit',
    icon: Globe,
    prefix: 'CLM',
    subject: 'country',
    unique: true,
    fields: [
      { key: 'country', label: 'Country', type: 'select', options: COUNTRIES, required: true },
      { key: 'riskRating', label: 'Risk Rating', type: 'select', options: RATINGS, required: true },
    ],
    columns: [
      { key: 'country', header: 'Country', bold: true, sortable: true },
      { key: 'riskRating', header: 'Risk Rating', sortable: true },
    ],
    filter: { key: 'riskRating', label: 'Rating' },
    searchPlaceholder: 'Search country, rating or limit ID…',
    seeds: [
      { country: 'Nigeria', riskRating: 'BB', ...amt('NGN', 50_000_000_000, 31_000_000_000, '2026-01-01'), created: '2025-12-15' },
      { country: 'Ghana', riskRating: 'B', ...amt('USD', 25_000_000, 9_250_000, '2026-01-01', 'Active', 75), created: '2025-12-16' },
      { country: 'South Africa', riskRating: 'BB', ...amt('USD', 40_000_000, 34_400_000, '2026-02-01'), created: '2026-01-20', pending: { amount: 50_000_000 } },
      { country: 'United Kingdom', riskRating: 'AA', ...amt('GBP', 30_000_000, 6_600_000, '2026-03-01'), created: '2026-02-10' },
      { country: 'United States', riskRating: 'AAA', ...amt('USD', 60_000_000, 0, '2026-12-01'), pending: 'create' },
    ],
  }),

  limitModule({
    slug: 'global-position',
    singular: 'global position limit',
    icon: Layers,
    prefix: 'GPL',
    subject: 'limitName',
    unique: true,
    fields: [
      { key: 'limitName', label: 'Limit Name', type: 'text', maxLength: 100, required: true, placeholder: 'e.g. Overnight Net Open Position' },
      { key: 'positionType', label: 'Position Type', type: 'select', options: ['Net Open Position', 'Gross Position', 'Intraday Position', 'Overnight Position'], required: true },
    ],
    columns: [
      { key: 'limitName', header: 'Limit', bold: true, sortable: true, wrap: true },
      { key: 'positionType', header: 'Position Type', sortable: true },
    ],
    filter: { key: 'positionType', label: 'Position type' },
    searchPlaceholder: 'Search limit, position type or limit ID…',
    seeds: [
      { limitName: 'Overnight Net Open Position', positionType: 'Overnight Position', ...amt('USD', 20_000_000, 12_800_000, '2026-01-01'), created: '2025-12-12' },
      { limitName: 'Intraday Gross Position', positionType: 'Intraday Position', ...amt('USD', 75_000_000, 41_250_000, '2026-01-01', 'Active', 85), created: '2025-12-12' },
      { limitName: 'Total Daily Transactions', positionType: 'Gross Position', ...amt('NGN', 250_000_000_000, 172_500_000_000, '2026-02-01'), created: '2026-01-18' },
      { limitName: 'Net Open Position', positionType: 'Net Open Position', ...amt('USD', 35_000_000, 30_100_000, '2026-03-01'), created: '2026-02-20', pending: { warningLevel: 90 } },
    ],
  }),

  limitModule({
    slug: 'desk-limit',
    singular: 'desk limit',
    icon: Briefcase,
    prefix: 'DSK',
    subject: 'desk',
    unique: true,
    fields: [
      { key: 'desk', label: 'Desk', type: 'select', options: DESKS, required: true },
      { key: 'deskHead', label: 'Desk Head', type: 'select', options: STAFF, required: true },
      { key: 'traders', label: 'Traders Under Desk', type: 'number', required: true },
    ],
    columns: [
      { key: 'desk', header: 'Desk', bold: true, sortable: true },
      { key: 'deskHead', header: 'Desk Head', sortable: true },
      { key: 'traders', header: 'Traders', align: 'right', sortable: true },
    ],
    filter: { key: 'desk', label: 'Desk' },
    searchPlaceholder: 'Search desk, desk head or limit ID…',
    seeds: [
      { desk: 'FX Desk', deskHead: 'Tunde Bakare', traders: 8, ...amt('USD', 50_000_000, 27_500_000, '2026-01-01'), created: '2025-12-10' },
      { desk: 'Fixed Income Desk', deskHead: 'Adaeze Nwosu', traders: 6, ...amt('NGN', 120_000_000_000, 66_000_000_000, '2026-01-01'), created: '2025-12-10' },
      { desk: 'Money Market Desk', deskHead: 'Femi Adewale', traders: 5, ...amt('NGN', 80_000_000_000, 70_400_000_000, '2026-01-15', 'Active', 85), created: '2026-01-05' },
      { desk: 'Derivatives Desk', deskHead: 'Grace Williams', traders: 3, ...amt('USD', 15_000_000, 4_200_000, '2026-04-01'), created: '2026-03-12', pending: { traders: 4 } },
      { desk: 'Equity Desk', deskHead: 'Ibrahim Musa', traders: 2, ...amt('NGN', 5_000_000_000, 0, '2026-05-01', 'Suspended'), created: '2026-04-08' },
    ],
  }),

  limitModule({
    slug: 'counterparty',
    singular: 'counterparty limit',
    icon: Handshake,
    prefix: 'CPL',
    subject: 'counterparty',
    unique: true,
    fields: [
      { key: 'counterparty', label: 'Counterparty', type: 'select', options: COUNTERPARTIES, required: true },
      { key: 'creditRating', label: 'Credit Rating', type: 'select', options: RATINGS, required: true },
      { key: 'maxTenor', label: 'Maximum Tenor (days)', type: 'number', required: true, placeholder: 'e.g. 364' },
    ],
    columns: [
      { key: 'counterparty', header: 'Counterparty', bold: true, sortable: true },
      { key: 'creditRating', header: 'Credit Rating', sortable: true },
      { key: 'maxTenor', header: 'Max Tenor (days)', align: 'right', sortable: true },
    ],
    filter: { key: 'creditRating', label: 'Rating' },
    searchPlaceholder: 'Search counterparty, rating or limit ID…',
    seeds: [
      { counterparty: 'Access Bank Plc', creditRating: 'A', maxTenor: 364, ...amt('NGN', 30_000_000_000, 18_600_000_000, '2026-01-01'), created: '2025-12-08' },
      { counterparty: 'Zenith Bank Plc', creditRating: 'A', maxTenor: 364, ...amt('NGN', 35_000_000_000, 14_000_000_000, '2026-01-01'), created: '2025-12-08' },
      { counterparty: 'Stanbic IBTC', creditRating: 'AA', maxTenor: 180, ...amt('NGN', 20_000_000_000, 17_200_000_000, '2026-02-01'), created: '2026-01-22' },
      { counterparty: 'Standard Chartered', creditRating: 'AAA', maxTenor: 730, ...amt('USD', 40_000_000, 11_600_000, '2026-03-01'), created: '2026-02-14' },
      { counterparty: 'Citibank Nigeria', creditRating: 'AA', maxTenor: 364, ...amt('USD', 25_000_000, 0, '2026-12-01'), pending: 'create' },
    ],
  }),

  limitModule({
    slug: 'currency',
    singular: 'currency limit',
    icon: Coins,
    prefix: 'CCL',
    subject: 'currencyCode',
    name: (r) => `${r.currencyCode} · ${r.limitType}`,
    fields: [
      { key: 'currencyCode', label: 'Currency', type: 'select', options: LIMIT_CURRENCIES, required: true },
      { key: 'limitType', label: 'Limit Type', type: 'select', options: ['Net Open Position', 'Gross Exposure', 'Intraday Exposure'], required: true },
    ],
    columns: [
      { key: 'currencyCode', header: 'Currency', bold: true, sortable: true },
      { key: 'limitType', header: 'Limit Type', sortable: true },
    ],
    filter: { key: 'limitType', label: 'Limit type' },
    searchPlaceholder: 'Search currency, limit type or limit ID…',
    seeds: [
      { currencyCode: 'USD', limitType: 'Net Open Position', ...amt('USD', 30_000_000, 19_500_000, '2026-01-01'), created: '2025-12-11' },
      { currencyCode: 'USD', limitType: 'Intraday Exposure', ...amt('USD', 80_000_000, 36_000_000, '2026-01-01'), created: '2025-12-11' },
      { currencyCode: 'EUR', limitType: 'Net Open Position', ...amt('EUR', 10_000_000, 2_300_000, '2026-02-01'), created: '2026-01-26' },
      { currencyCode: 'GBP', limitType: 'Gross Exposure', ...amt('GBP', 15_000_000, 12_900_000, '2026-02-01'), created: '2026-01-26', pending: { limitStatus: 'Suspended' } },
      { currencyCode: 'NGN', limitType: 'Gross Exposure', ...amt('NGN', 400_000_000_000, 212_000_000_000, '2026-03-01'), created: '2026-02-18' },
    ],
  }),

  limitModule({
    slug: 'business-role',
    singular: 'business role limit',
    icon: UserCog,
    prefix: 'BRL',
    subject: 'businessRole',
    unique: true,
    amountLabel: 'Daily Limit',
    fields: [
      { key: 'businessRole', label: 'Business Role', type: 'select', options: BUSINESS_ROLES, required: true },
      { key: 'perDeal', label: 'Per-Deal Limit', type: 'number', required: true, positive: true, money: true },
    ],
    columns: [
      { key: 'businessRole', header: 'Business Role', bold: true, sortable: true },
      { key: 'perDeal', header: 'Per-Deal Limit', align: 'right', money: true, sortable: true },
    ],
    filter: { key: 'businessRole', label: 'Role' },
    searchPlaceholder: 'Search role or limit ID…',
    seeds: [
      { businessRole: 'Treasury Head', perDeal: 10_000_000_000, ...amt('NGN', 50_000_000_000, 21_000_000_000, '2026-01-01'), created: '2025-12-09' },
      { businessRole: 'Treasury Dealer', perDeal: 2_000_000_000, ...amt('NGN', 10_000_000_000, 7_800_000_000, '2026-01-01'), created: '2025-12-09' },
      { businessRole: 'Middle Office', perDeal: 500_000_000, ...amt('NGN', 2_000_000_000, 300_000_000, '2026-02-01'), created: '2026-01-14' },
      { businessRole: 'Risk Manager', perDeal: 1_000_000_000, ...amt('NGN', 5_000_000_000, 1_250_000_000, '2026-02-01'), created: '2026-01-14', pending: { perDeal: 1_500_000_000 } },
    ],
  }),

  limitModule({
    slug: 'product-category',
    singular: 'product category limit',
    icon: Shapes,
    prefix: 'PCL',
    subject: 'productCategory',
    unique: true,
    fields: [
      { key: 'productCategory', label: 'Product Category', type: 'select', options: DEAL_CATEGORIES.map((c) => c.name), required: true },
      { key: 'measure', label: 'Limit Measure', type: 'select', options: ['Notional', 'Face Value', 'Market Value'], required: true },
    ],
    columns: [
      { key: 'productCategory', header: 'Product Category', bold: true, sortable: true },
      { key: 'measure', header: 'Measure', sortable: true },
    ],
    filter: { key: 'measure', label: 'Measure' },
    searchPlaceholder: 'Search product category, measure or limit ID…',
    seeds: [
      { productCategory: 'Foreign Exchange', measure: 'Notional', ...amt('USD', 150_000_000, 93_000_000, '2026-01-01'), created: '2025-12-05' },
      { productCategory: 'Fixed Income', measure: 'Face Value', ...amt('NGN', 300_000_000_000, 171_000_000_000, '2026-01-01'), created: '2025-12-05' },
      { productCategory: 'Money Market', measure: 'Notional', ...amt('NGN', 200_000_000_000, 138_000_000_000, '2026-01-01'), created: '2025-12-05' },
      { productCategory: 'Derivatives', measure: 'Market Value', ...amt('USD', 20_000_000, 3_400_000, '2026-03-01'), created: '2026-02-25', pending: { amount: 25_000_000 } },
      { productCategory: 'Equity', measure: 'Market Value', ...amt('NGN', 8_000_000_000, 0, '2026-12-01'), pending: 'create' },
    ],
  }),

  limitModule({
    slug: 'trading-book',
    singular: 'trading book limit',
    icon: Library,
    prefix: 'TBL',
    subject: 'tradingBook',
    name: (r) => bookName(r.tradingBook),
    unique: true,
    fields: [
      { key: 'tradingBook', label: 'Trading Book', type: 'select', options: bookOptions, required: true },
      { key: 'positionType', label: 'Position Type', type: 'select', options: ['Long', 'Short', 'Net'], required: true },
    ],
    columns: [
      { key: 'tradingBook', header: 'Trading Book', bold: true, sortable: true, wrap: true },
      { key: 'positionType', header: 'Position Type', sortable: true },
    ],
    filter: { key: 'positionType', label: 'Position type' },
    searchPlaceholder: 'Search trading book, position type or limit ID…',
    seeds: [
      { tradingBook: 'TBK000124', positionType: 'Net', ...amt('USD', 40_000_000, 24_800_000, '2026-01-01'), created: '2025-12-18' },
      { tradingBook: 'TBK000125', positionType: 'Long', ...amt('USD', 60_000_000, 22_200_000, '2026-01-01'), created: '2025-12-18' },
      { tradingBook: 'TBK000123', positionType: 'Net', ...amt('USD', 25_000_000, 21_500_000, '2026-02-01'), created: '2026-01-21' },
      { tradingBook: 'TBK000121', positionType: 'Short', ...amt('USD', 10_000_000, 1_900_000, '2026-03-01'), created: '2026-02-17', pending: { positionType: 'Net' } },
    ],
  }),

  limitModule({
    slug: 'limit-review',
    singular: 'limit review',
    icon: CalendarCheck,
    prefix: 'LRV',
    idLabel: 'Review ID',
    subject: 'limitReviewed',
    amountLabel: null,
    fields: [
      { key: 'limitReviewed', label: 'Limit Reviewed', type: 'text', maxLength: 100, required: true, placeholder: 'e.g. Country · Nigeria' },
      { key: 'period', label: 'Review Period', type: 'select', options: ['Monthly', 'Quarterly', 'Semi-Annual', 'Annual'], required: true },
      { key: 'reviewer', label: 'Reviewer', type: 'select', options: STAFF, required: true },
      { key: 'nextReview', label: 'Next Review Date', type: 'date', required: true },
      { key: 'outcome', label: 'Last Outcome', type: 'select', options: ['Pending', 'Maintained', 'Increased', 'Reduced'], required: true },
      { key: 'comment', label: 'Comment', type: 'textarea', maxLength: 255, full: true },
    ],
    columns: [
      { key: 'limitReviewed', header: 'Limit', bold: true, sortable: true, wrap: true },
      { key: 'period', header: 'Period', sortable: true },
      { key: 'reviewer', header: 'Reviewer', sortable: true },
      { key: 'nextReview', header: 'Next Review', sortable: true },
      { key: 'outcome', header: 'Last Outcome', sortable: true },
    ],
    filter: { key: 'outcome', label: 'Outcome' },
    searchPlaceholder: 'Search limit, reviewer or review ID…',
    seeds: [
      { limitReviewed: 'Country · Nigeria', period: 'Quarterly', reviewer: 'Ngozi Okafor', nextReview: '2027-01-15', outcome: 'Maintained', comment: 'Exposure within appetite; rating unchanged.', created: '2025-12-20' },
      { limitReviewed: 'Counterparty · Stanbic IBTC', period: 'Monthly', reviewer: 'Chinedu Okafor', nextReview: '2026-12-01', outcome: 'Increased', comment: 'Raised after the annual credit review.', created: '2026-01-10' },
      { limitReviewed: 'Desk Limit · Money Market Desk', period: 'Quarterly', reviewer: 'Grace Williams', nextReview: '2026-12-31', outcome: 'Pending', comment: '', created: '2026-02-03' },
      { limitReviewed: 'Global Position · Net Open Position', period: 'Semi-Annual', reviewer: 'Ngozi Okafor', nextReview: '2027-03-31', outcome: 'Reduced', comment: 'Reduced in line with the new risk appetite statement.', created: '2026-03-02', pending: { outcome: 'Maintained' } },
      { limitReviewed: 'Product Category · Foreign Exchange', period: 'Annual', reviewer: 'Femi Adewale', nextReview: '2027-06-30', outcome: 'Pending', comment: '', created: '2026-04-14' },
    ],
  }),

  limitModule({
    slug: 'traders-limit',
    singular: 'trader limit',
    icon: UserCheck,
    prefix: 'TRL',
    subject: 'trader',
    name: (r) => `${r.trader} · ${r.desk}`,
    amountLabel: 'Daily Limit',
    fields: [
      { key: 'trader', label: 'Trader', type: 'select', options: STAFF, required: true },
      { key: 'desk', label: 'Desk', type: 'select', options: DESKS, required: true },
      { key: 'perDeal', label: 'Per-Deal Limit', type: 'number', required: true, positive: true, money: true },
    ],
    columns: [
      { key: 'trader', header: 'Trader', bold: true, sortable: true },
      { key: 'desk', header: 'Desk', sortable: true },
      { key: 'perDeal', header: 'Per-Deal Limit', align: 'right', money: true, sortable: true },
    ],
    filter: { key: 'desk', label: 'Desk' },
    searchPlaceholder: 'Search trader, desk or limit ID…',
    seeds: [
      { trader: 'Chinedu Okafor', desk: 'FX Desk', perDeal: 2_000_000, ...amt('USD', 10_000_000, 6_400_000, '2026-01-01'), created: '2025-12-19' },
      { trader: 'Grace Williams', desk: 'FX Desk', perDeal: 1_500_000, ...amt('USD', 7_500_000, 6_900_000, '2026-01-01', 'Active', 85), created: '2025-12-19' },
      { trader: 'Femi Adewale', desk: 'Money Market Desk', perDeal: 5_000_000_000, ...amt('NGN', 20_000_000_000, 8_000_000_000, '2026-02-01'), created: '2026-01-23' },
      { trader: 'Adaeze Nwosu', desk: 'Fixed Income Desk', perDeal: 3_000_000_000, ...amt('NGN', 15_000_000_000, 4_350_000_000, '2026-02-01'), created: '2026-01-23', pending: { amount: 18_000_000_000 } },
      { trader: 'Ibrahim Musa', desk: 'Equity Desk', perDeal: 250_000_000, ...amt('NGN', 1_000_000_000, 0, '2026-12-01'), pending: 'create' },
    ],
  }),
];

export const limitModuleOf = (slug) => LIMIT_MODULES.find((m) => m.slug === slug) ?? null;
// every record of every sub-module, kept current (breadcrumbs need the record's name)
export const useAllLimits = () => LIMIT_MODULES.map((m) => m.use());
