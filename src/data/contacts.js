import { entitiesStore, findEntity } from './legalEntities.js';
import { activeValues, domainByName } from './domains.js';
import { findCountry } from './countries.js';
import { ALL } from './additionalInfo.js';
import { CURRENT_USER } from './mockData.js';
import { todayIso } from '../utils/format.js';

/*
 * Contacts: the people and teams to reach at a legal entity. The records live on each legal entity
 * (`sections.contact`), so this module and the Legal Entity page show the same data. No approval step.
 * Status is never stored: a contact is Active while today falls inside its effective period.
 */

export { ALL };

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Contact types come from Domain Data (domain "contactType")
export const contactTypes = () => (domainByName('contactType') ? activeValues(domainByName('contactType')).map((v) => v.value) : ['Payment', 'Settlement', 'Confirmation', 'Default', 'Legal', 'Operations', 'Credit', 'Compliance']);

// Stand-ins until the real configuration exists
export const PRODUCTS = ['FX', 'Money Market', 'Bonds', 'Repo', 'Derivatives', 'Securities Lending'].map((name) => ({ name }));
export const STATIC_FILTERS = [
  { name: 'CROSS_BORDER', description: 'Payments that cross a border' },
  { name: 'DOMESTIC_NGN', description: 'Domestic payments in naira' },
  { name: 'HIGH_VALUE', description: 'High-value payments needing extra checks' },
  { name: 'FX_DESK', description: 'Contacts used by the FX desk' },
];
export const contactName = (c) => [c.firstName, c.lastName].filter(Boolean).join(' ') || '—';
export const contactStatus = (c) => {
  const today = todayIso();
  const open = (!c.effectiveFrom || c.effectiveFrom <= today) && (!c.effectiveTo || c.effectiveTo >= today);
  return open ? 'Active' : 'Inactive';
};

export const allContacts = () => entitiesStore.getAll().flatMap((e) => e.sections.contact.map((c) => ({ ...c, entityId: e.id })));
export const contactsOf = (entityId) => (findEntity(entityId)?.sections.contact ?? []).map((c) => ({ ...c, entityId }));
export const findContact = (id) => allContacts().find((c) => c.id === id);
export const nextContactId = () => `C${String(1 + Math.max(1000, ...allContacts().map((c) => Number(c.id.slice(1)) || 0))).padStart(6, '0')}`;

export const FIELD_LABELS = {
  product: 'Product',
  contactType: 'Contact Type',
  staticFilter: 'Static Data Filter',
  firstName: 'First Name',
  lastName: 'Last Name',
  title: 'Title',
  address: 'Address',
  city: 'City',
  state: 'State',
  zip: 'Zip Code',
  country: 'Country',
  phone: 'Phone',
  email: 'E-Mail',
  comment: 'Comment',
  effectiveFrom: 'Effective From',
  effectiveTo: 'Effective To',
};
const KEYS = Object.keys(FIELD_LABELS);

export const blankContact = (entityId = '') => ({
  entityId,
  product: '',
  contactType: '',
  staticFilter: '',
  firstName: '',
  lastName: '',
  title: '',
  address: '',
  city: '',
  state: '',
  zip: '',
  country: '',
  phone: '',
  email: '',
  comment: '',
  effectiveFrom: '',
  effectiveTo: '',
});

const digits = (s) => String(s).replace(/\D/g, '');

export function validateContact(v, existing) {
  const e = {};
  const entity = v.entityId && findEntity(v.entityId);
  if (!entity) e.entityId = 'Choose a saved legal entity.';
  if (!v.product) e.product = 'Choose a product (or ALL).';
  if (!v.contactType) e.contactType = 'Choose a contact type.';
  if (!v.firstName.trim() && !v.lastName.trim()) e.lastName = 'Enter a first or last name — a team can be entered as a last name only.';
  if (v.phone.trim() && (!/^\+?[\d\s().-]+$/.test(v.phone.trim()) || digits(v.phone).length < 6 || digits(v.phone).length > 15)) e.phone = 'Use international format, 6–15 digits.';
  if (v.email.trim() && !EMAIL.test(v.email.trim())) e.email = 'Enter a valid e-mail address.';
  if (v.effectiveFrom && v.effectiveTo && v.effectiveTo < v.effectiveFrom) e.effectiveTo = 'Effective To can’t be before Effective From.';
  else if (v.effectiveTo && v.effectiveTo < todayIso() && v.effectiveTo !== existing?.effectiveTo) e.effectiveTo = 'A new end date can’t be in the past.';
  return e;
}

const shown = (k, v) => {
  if (k === 'country' && v) return findCountry(v)?.name ?? v;
  return v || '—';
};
const clean = (v) => Object.fromEntries(KEYS.map((k) => [k, typeof v[k] === 'string' ? v[k].trim() : v[k]]));
const label = (c) => `${c.id} ${contactName(c)}`;

// Save (create, edit or "save as new" — which is just a create). Returns the saved row.
export function saveContact(v, existingId) {
  const entity = findEntity(v.entityId);
  const rows = entity.sections.contact;
  const now = new Date().toISOString();
  const by = CURRENT_USER.name;
  const data = clean(v);
  const before = existingId ? rows.find((r) => r.id === existingId) : null;
  if (before) {
    const changes = KEYS.filter((k) => (before[k] ?? '') !== data[k]).map((k) => ({ field: FIELD_LABELS[k], from: shown(k, before[k]), to: shown(k, data[k]) }));
    const row = { ...before, ...data, activity: [{ id: `ra${Date.now()}`, action: 'Edited record', by, at: now, changes }, ...(before.activity ?? [])] };
    entitiesStore.saveSection(entity.id, 'contact', rows.map((r) => (r.id === existingId ? row : r)), `Edited contact (${label(row)})`, changes.length ? changes : [{ field: 'Contact', from: label(before), to: label(row) }]);
    return { ...row, entityId: entity.id };
  }
  const row = { id: nextContactId(), ...data, createdBy: by, createdAt: now, approval: null, activity: [{ id: `ra${Date.now()}`, action: 'Created record', by, at: now }] };
  entitiesStore.saveSection(entity.id, 'contact', [...rows, row], `Added contact (${label(row)})`, [{ field: 'Contact', from: `${rows.length} record${rows.length === 1 ? '' : 's'}`, to: `${rows.length + 1} records` }]);
  return { ...row, entityId: entity.id };
}

export function removeContact(id) {
  const rec = findContact(id);
  if (!rec) return;
  const rows = findEntity(rec.entityId).sections.contact;
  entitiesStore.saveSection(rec.entityId, 'contact', rows.filter((r) => r.id !== id), `Removed contact (${label(rec)})`, [{ field: 'Contact', from: `${rows.length} records`, to: `${rows.length - 1} records` }]);
}

export const contactCsvColumns = [
  { header: 'Contact ID', value: (c) => c.id },
  { header: 'Legal Entity', value: (c) => findEntity(c.entityId)?.shortName ?? '' },
  { header: 'Product', value: (c) => c.product },
  { header: 'Contact Type', value: (c) => c.contactType },
  { header: 'Last Name', value: (c) => c.lastName },
  { header: 'First Name', value: (c) => c.firstName },
  { header: 'Title', value: (c) => c.title },
  { header: 'City', value: (c) => c.city },
  { header: 'Country', value: (c) => c.country },
  { header: 'Phone', value: (c) => c.phone },
  { header: 'E-Mail', value: (c) => c.email },
  { header: 'Status', value: contactStatus },
];
