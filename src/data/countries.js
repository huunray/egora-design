import { createApprovalStore, isLive, seedActivity } from './approvalStore.js';
import { CURRENT_USER } from './mockData.js';
import { todayIso } from '../utils/format.js';

/*
 * Countries (mock data until the API is wired up). Countries are pulled in from the ISO 3166
 * reference and arrive live; a hand-made create, and every edit and deactivation, goes through
 * maker-checker approval — see approvalStore.js.
 */

export const TIME_ZONES = [
  { id: 'Africa/Lagos', label: '(UTC+01:00) West Africa Time', city: 'Lagos' },
  { id: 'America/New_York', label: '(UTC-05:00) Eastern Time', city: 'New York' },
  { id: 'America/Toronto', label: '(UTC-05:00) Eastern Time', city: 'Toronto' },
  { id: 'Europe/London', label: '(UTC+00:00) Greenwich Mean Time', city: 'London' },
  { id: 'Europe/Berlin', label: '(UTC+01:00) Central European Time', city: 'Frankfurt' },
  { id: 'Europe/Paris', label: '(UTC+01:00) Central European Time', city: 'Paris' },
  { id: 'Europe/Zurich', label: '(UTC+01:00) Central European Time', city: 'Zurich' },
  { id: 'Asia/Dubai', label: '(UTC+04:00) Gulf Standard Time', city: 'Dubai' },
  { id: 'Asia/Singapore', label: '(UTC+08:00) Singapore Time', city: 'Singapore' },
  { id: 'Africa/Johannesburg', label: '(UTC+02:00) South Africa Standard Time', city: 'Johannesburg' },
  { id: 'Asia/Kolkata', label: '(UTC+05:30) India Standard Time', city: 'Mumbai' },
  { id: 'Asia/Shanghai', label: '(UTC+08:00) China Standard Time', city: 'Beijing' },
  { id: 'Asia/Tokyo', label: '(UTC+09:00) Japan Standard Time', city: 'Tokyo' },
  { id: 'Australia/Sydney', label: '(UTC+10:00) Australian Eastern Time', city: 'Sydney' },
  { id: 'Africa/Nairobi', label: '(UTC+03:00) East Africa Time', city: 'Nairobi' },
  { id: 'Africa/Accra', label: '(UTC+00:00) Greenwich Mean Time', city: 'Accra' },
  { id: 'Africa/Cairo', label: '(UTC+02:00) Eastern European Time', city: 'Cairo' },
  { id: 'Asia/Hong_Kong', label: '(UTC+08:00) Hong Kong Time', city: 'Hong Kong' },
];

export const tzLabel = (id) => TIME_ZONES.find((t) => t.id === id)?.label ?? id;
export const tzCity = (id) => TIME_ZONES.find((t) => t.id === id)?.city;
// "(UTC-05:00)" part of a zone label
export const tzOffset = (id) => tzLabel(id).match(/^\(([^)]+)\)/)?.[1] ?? '';

export const ADDRESS_TOKENS = ['Street', 'City', 'Postcode', 'Country'];
export const DEFAULT_ADDRESS_FORMAT = '{Street}\n{City} {Postcode}\n{Country}';

// Human labels for fields, used in change diffs
export const COUNTRY_FIELDS = {
  iso2: 'ISO code',
  name: 'Name',
  timeZone: 'Time zone',
  currency: 'Default currency',
  effectiveFrom: 'Effective from',
  effectiveTo: 'Effective to',
  addressFormat: 'Address format',
  attributes: 'Attributes',
};

const SUBMITTER = 'Sarah Ojomo';
const APPROVER = 'Omotoyosi Iodeyeyiwa';

let seq = 0;
const seed = ({ iso2, name, timeZone, currency, region, rating, usage, addressFormat = DEFAULT_ADDRESS_FORMAT }) => ({
  id: String(++seq),
  iso2,
  name,
  timeZone,
  currency,
  effectiveFrom: '2020-01-01',
  effectiveTo: '2099-12-31',
  addressFormat,
  attributes: [
    { key: 'Region', value: region },
    { key: 'Sovereign rating', value: rating },
  ],
  status: 'Active',
  pending: null,
  usage,
  createdAt: '2019-12-12T10:20:00',
  updatedAt: '2019-12-13T09:05:00',
  activity: seedActivity({ createdBy: SUBMITTER, createdAt: '2019-12-12T10:20:00', approvedBy: APPROVER, approvedAt: '2019-12-13T09:05:00' }),
});

const SEED = [
  seed({ iso2: 'NG', name: 'Nigeria', timeZone: 'Africa/Lagos', currency: 'NGN', region: 'West Africa', rating: 'B-', usage: { legalEntities: 24, accounts: 112 } }),
  seed({ iso2: 'US', name: 'United States', timeZone: 'America/New_York', currency: 'USD', region: 'North America', rating: 'AA+', usage: { legalEntities: 9, accounts: 31 }, addressFormat: '{Street}\n{City}, {Postcode}\n{Country}' }),
  seed({ iso2: 'GB', name: 'United Kingdom', timeZone: 'Europe/London', currency: 'GBP', region: 'Western Europe', rating: 'AA', usage: { legalEntities: 7, accounts: 18 }, addressFormat: '{Street}\n{City}\n{Postcode}\n{Country}' }),
  seed({ iso2: 'DE', name: 'Germany', timeZone: 'Europe/Berlin', currency: 'EUR', region: 'Western Europe', rating: 'AAA', usage: { legalEntities: 3, accounts: 6 }, addressFormat: '{Street}\n{Postcode} {City}\n{Country}' }),
  seed({ iso2: 'FR', name: 'France', timeZone: 'Europe/Paris', currency: 'EUR', region: 'Western Europe', rating: 'AA-', usage: { legalEntities: 2, accounts: 4 }, addressFormat: '{Street}\n{Postcode} {City}\n{Country}' }),
  seed({ iso2: 'AE', name: 'United Arab Emirates', timeZone: 'Asia/Dubai', currency: 'AED', region: 'Middle East', rating: 'AA', usage: { legalEntities: 2, accounts: 5 } }),
  seed({ iso2: 'SG', name: 'Singapore', timeZone: 'Asia/Singapore', currency: 'SGD', region: 'South-East Asia', rating: 'AAA', usage: { legalEntities: 1, accounts: 3 } }),
  seed({ iso2: 'ZA', name: 'South Africa', timeZone: 'Africa/Johannesburg', currency: 'ZAR', region: 'Southern Africa', rating: 'BB-', usage: { legalEntities: 4, accounts: 9 } }),
  seed({ iso2: 'IN', name: 'India', timeZone: 'Asia/Kolkata', currency: 'INR', region: 'South Asia', rating: 'BBB-', usage: { legalEntities: 1, accounts: 2 } }),
  seed({ iso2: 'CN', name: 'China', timeZone: 'Asia/Shanghai', currency: 'CNY', region: 'East Asia', rating: 'A+', usage: { legalEntities: 0, accounts: 0 } }),
  seed({ iso2: 'JP', name: 'Japan', timeZone: 'Asia/Tokyo', currency: 'JPY', region: 'East Asia', rating: 'A+', usage: { legalEntities: 2, accounts: 4 } }),
  seed({ iso2: 'CH', name: 'Switzerland', timeZone: 'Europe/Zurich', currency: 'CHF', region: 'Western Europe', rating: 'AAA', usage: { legalEntities: 1, accounts: 2 }, addressFormat: '{Street}\n{Postcode} {City}\n{Country}' }),
  seed({ iso2: 'AU', name: 'Australia', timeZone: 'Australia/Sydney', currency: 'AUD', region: 'Oceania', rating: 'AAA', usage: { legalEntities: 1, accounts: 1 } }),
  seed({ iso2: 'CA', name: 'Canada', timeZone: 'America/Toronto', currency: 'CAD', region: 'North America', rating: 'AAA', usage: { legalEntities: 1, accounts: 2 } }),
];

// Nigeria: an approved past edit, to show the change history
SEED[0].activity = [
  { id: 'h3', action: 'Approved', by: SUBMITTER, at: '2024-03-05T11:42:00' },
  {
    id: 'h2',
    action: 'Edited and submitted for approval',
    by: CURRENT_USER.name,
    at: '2024-03-04T16:18:00',
    changes: [{ field: 'Time zone', from: '(UTC+00:00) Greenwich Mean Time', to: '(UTC+01:00) West Africa Time' }],
  },
  ...SEED[0].activity,
];
SEED[0].updatedAt = '2024-03-05T11:42:00';

// China: a brand-new country waiting for someone else's approval
Object.assign(SEED[9], {
  status: 'Pending approval',
  pending: { type: 'create', by: SUBMITTER, at: '2026-10-09T15:20:00' },
  createdAt: '2026-10-09T15:20:00',
  updatedAt: '2026-10-09T15:20:00',
  activity: [{ id: 'h0', action: 'Created and submitted for approval', by: SUBMITTER, at: '2026-10-09T15:20:00' }],
});

const display = (field, value) => {
  if (field === 'timeZone') return tzLabel(value);
  if (field === 'attributes') return value.map((a) => `${a.key}: ${a.value}`).join(', ');
  if (field === 'addressFormat') return value.replace(/\n/g, ' / ');
  return value;
};

const store = createApprovalStore({ seed: SEED, fields: COUNTRY_FIELDS, display, audit: { object: 'Country', id: (c) => c.iso2 } });

export const diff = store.diff;

export const countriesStore = {
  ...store,
  isIsoTaken: (iso2, exceptId) => store.find((c) => c.id !== exceptId && c.iso2 === iso2.trim().toUpperCase()),
  submitCreate: (data) => store.submitCreate(data, { usage: { legalEntities: 0, accounts: 0 } }),
  submitDeactivate: (id, effectiveTo) => store.submitDeactivate(id, { effectiveTo }),
  // Pull one country from the ISO 3166 reference: it arrives Active (no approval) and is logged as pulled.
  // Already in Egora: only its ISO short name is refreshed, and only when it has changed (never mid-approval).
  pull(ref) {
    const existing = store.find((c) => c.iso2 === ref.iso2);
    if (existing) {
      if (existing.name === ref.name || existing.pending) return { added: false, refreshed: false };
      store.amend(existing.id, (r) => ({ ...r, name: ref.name }), { action: 'Refreshed from ISO 3166', changes: store.diff(existing, { name: ref.name }) });
      return { added: false, refreshed: true };
    }
    const today = todayIso();
    store.insert(
      { iso2: ref.iso2, name: ref.name, timeZone: ref.timeZone, currency: ref.currency, effectiveFrom: today, effectiveTo: '2099-12-31', addressFormat: DEFAULT_ADDRESS_FORMAT, attributes: [{ key: 'Region', value: ref.region }] },
      { usage: { legalEntities: 0, accounts: 0 } },
      'Pulled from ISO 3166'
    );
    return { added: true, refreshed: false };
  },
};

export const useCountries = store.use;
export const findCountry = (iso2) => store.find((c) => c.iso2 === iso2);
export const activeCountries = () => store.getAll().filter(isLive);

// ISO 3166-1 reference the Pull button reads (mock): alpha-2 code and short name, plus the time zone,
// default currency and region Egora gives a pulled country.
export const ISO_3166 = [
  ['NG', 'Nigeria', 'Africa/Lagos', 'NGN', 'West Africa'],
  ['US', 'United States', 'America/New_York', 'USD', 'North America'],
  ['GB', 'United Kingdom', 'Europe/London', 'GBP', 'Western Europe'],
  ['DE', 'Germany', 'Europe/Berlin', 'EUR', 'Western Europe'],
  ['FR', 'France', 'Europe/Paris', 'EUR', 'Western Europe'],
  ['AE', 'United Arab Emirates', 'Asia/Dubai', 'AED', 'Middle East'],
  ['SG', 'Singapore', 'Asia/Singapore', 'SGD', 'South-East Asia'],
  ['ZA', 'South Africa', 'Africa/Johannesburg', 'ZAR', 'Southern Africa'],
  ['IN', 'India', 'Asia/Kolkata', 'INR', 'South Asia'],
  ['CN', 'China', 'Asia/Shanghai', 'CNY', 'East Asia'],
  ['JP', 'Japan', 'Asia/Tokyo', 'JPY', 'East Asia'],
  ['CH', 'Switzerland', 'Europe/Zurich', 'CHF', 'Western Europe'],
  ['AU', 'Australia', 'Australia/Sydney', 'AUD', 'Oceania'],
  ['CA', 'Canada', 'America/Toronto', 'CAD', 'North America'],
  ['KE', 'Kenya', 'Africa/Nairobi', 'KES', 'East Africa'],
  ['GH', 'Ghana', 'Africa/Accra', 'GHS', 'West Africa'],
  ['EG', 'Egypt', 'Africa/Cairo', 'EGP', 'North Africa'],
  ['HK', 'Hong Kong', 'Asia/Hong_Kong', 'HKD', 'East Asia'],
].map(([iso2, name, timeZone, currency, region]) => ({ iso2, name, timeZone, currency, region }));

// Sample records that reference a country (shown when recycling is blocked)
const ENTITIES = ['Dangote Cement Plc', 'Access Bank Plc', 'MTN Nigeria Plc', 'Zenith Bank Plc', 'Nigerian Breweries Plc', 'Stanbic IBTC', 'BUA Foods Plc'];
const accountPrefix = (iso2) => String(iso2.charCodeAt(0) * 7 + iso2.charCodeAt(1)).padStart(5, '0');
export const referencesFor = (country) => ({
  legalEntities: ENTITIES.slice(0, Math.min(country.usage.legalEntities, 5)),
  accounts: Array.from({ length: Math.min(country.usage.accounts, 5) }, (_, i) => `${accountPrefix(country.iso2)}${String(4471 + i * 37).padStart(5, '0')}`),
});

// SWIFT address lines are at most 35 characters
export const SWIFT_LINE_LIMIT = 35;

// Renders an address template with sample values, as it would print on a SWIFT message.
export function renderAddress(template, { city, country }) {
  const values = { Street: '12 Marina Road', City: city || 'City', Postcode: '101241', Country: country || 'Country' };
  return (template || '')
    .replace(/\{(\w+)\}/g, (token, key) => values[key] ?? token)
    .split('\n')
    .map((line) => line.trim().toUpperCase())
    .filter(Boolean);
}
