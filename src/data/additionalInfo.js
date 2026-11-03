import { useSyncExternalStore } from 'react';
import { entitiesStore, findEntity, hasRole, isValidLei } from './legalEntities.js';
import { findCountry } from './countries.js';
import { CURRENT_USER } from './mockData.js';

/*
 * Additional Information: extra identifiers kept for a legal entity, by role and processing organisation
 * (a BIC, a tax ID…). The records live on each legal entity (`sections.attributes`), so this module and the
 * Legal Entity page always show the same data. There is no approval step: saves apply straight away.
 * Role and Processing Organization hold the word ALL when the value applies everywhere.
 */

export const ALL = 'ALL';
export const ATTRIBUTE_GROUPS = ['Identification', 'Tax', 'Regulatory', 'Operational'];

/* ---------- value formats (checked per type, never one universal format) ---------- */

const BIC = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;
export const FORMATS = [
  { id: 'any', label: 'Any text', check: () => null },
  { id: 'alnum', label: 'Letters and digits only', check: (v) => (/^[A-Za-z0-9]+$/.test(v) ? null : 'Use letters and digits only.') },
  { id: 'ref', label: 'Reference', check: (v) => (/^[A-Za-z0-9 \-/.]+$/.test(v) ? null : 'Use letters, digits, spaces and - / . only.') },
  { id: 'country', label: 'ISO country code', upper: true, check: (v) => (/^[A-Z]{2}$/.test(v) && findCountry(v) ? null : 'Enter a valid two-letter ISO country code.') },
  { id: 'bic', label: 'BIC', upper: true, check: (v) => (BIC.test(v) ? null : 'A BIC is 8 or 11 characters, e.g. GLOBUS33XXX.') },
  { id: 'swift', label: 'SWIFT code', upper: true, check: (v) => (/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}$/.test(v) ? null : 'A SWIFT code is 8 characters, e.g. GLOBUS33.') },
  { id: 'lei', label: 'LEI (ISO 17442)', upper: true, check: (v) => (isValidLei(v) ? null : 'Not a valid LEI — 20 characters with a valid ISO 17442 checksum.') },
];
export const formatById = (id) => FORMATS.find((f) => f.id === id) ?? FORMATS[0];

// → { value, error } — the value is trimmed (and upper-cased for formats that need it)
export function checkValue(formatId, raw) {
  const f = formatById(formatId);
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return { value: '', error: 'Enter a value.' };
  const value = f.upper ? trimmed.toUpperCase() : trimmed;
  return { value, error: f.check(value) };
}

/* ---------- attribute types (small registry; new ones can be proposed from the form) ---------- */

let types = [
  { code: 'BIC_CODE', description: 'Bank Identifier Code', format: 'bic', example: 'GLOBUS33XXX' },
  { code: 'COUNTRY_CODE', description: 'ISO country of operation', format: 'country', example: 'NG' },
  { code: 'SWIFT_CODE', description: 'SWIFT routing code', format: 'swift', example: 'GLOBUS33' },
  { code: 'TAX_ID', description: 'Tax identification number', format: 'ref', example: 'US-12-3456789' },
  { code: 'REGISTRATION_NO', description: 'Company registration number', format: 'ref', example: 'RC 123456' },
  { code: 'LEI', description: 'Legal Entity Identifier', format: 'lei', example: '5493001KJTIIGC8Y1R12' },
  { code: 'LOCAL_CODE', description: 'Local market code', format: 'alnum', example: 'GLX01' },
  { code: 'ISIN_ISSUER_CODE', description: 'ISIN issuer prefix', format: 'alnum', example: 'NG0001' },
  // facts kept off the main Legal Entity screen (see MOVED_ATTRIBUTES in data/legalEntities.js)
  { code: 'ROUTING_NO', description: 'Bank routing number', format: 'alnum', example: '021000021' },
  { code: 'CUSTOMER_NO', description: 'Core banking customer number', format: 'alnum', example: '10005' },
  { code: 'BVN', description: 'Bank Verification Number', format: 'alnum', example: '22012345678' },
  { code: 'EXTERNAL_REF', description: 'External reference', format: 'ref', example: 'GC-10001' },
  { code: 'NATIONALITY', description: 'Nationality', format: 'country', example: 'NG' },
  { code: 'COUNTRY_OF_RISK', description: 'Country of risk', format: 'country', example: 'NG' },
  { code: 'CSCS_ACCOUNT_NO', description: 'CSCS account number', format: 'alnum', example: '54829364' },
  { code: 'BRANCH', description: 'Branch', format: 'any', example: 'Head Office - MWML' },
  { code: 'MAIL_DELIVERY_BRANCH', description: 'Mail delivery branch', format: 'any', example: 'Lagos Island Branch' },
  { code: 'PORTFOLIO_TYPE', description: 'Portfolio type', format: 'any', example: 'Discretionary' },
  { code: 'INDUSTRY', description: 'Industry', format: 'any', example: 'Banking' },
  { code: 'CORRESPONDENCE_LANGUAGE', description: 'Correspondence language', format: 'any', example: 'English' },
  { code: 'SALUTATION', description: 'Salutation used in correspondence', format: 'any', example: 'Dear Mr Okafor' },
  { code: 'EFFECTIVE_TO', description: 'Date the entity stops being effective', format: 'any', example: '2026-09-30' },
];
const listeners = new Set();
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
export const useAttributeTypes = () => useSyncExternalStore(subscribe, () => types);
export const attributeTypes = () => types;
export const findAttributeType = (code) => types.find((t) => t.code === code);
export const isTypeCodeTaken = (code) => types.some((t) => t.code === code.trim().toUpperCase());
export function addAttributeType({ code, description, format, example }) {
  const t = { code: code.trim().toUpperCase(), description: description.trim(), format, example: example.trim(), proposed: true };
  types = [...types, t];
  listeners.forEach((l) => l());
  return t;
}

/* ---------- records ---------- */

const FIELD_LABELS = { role: 'Role', processingOrg: 'Processing Organization', attributeGroup: 'Attribute Group', attributeType: 'Type', attributeValue: 'Value' };

export const allAttributes = () => entitiesStore.getAll().flatMap((e) => e.sections.attributes.map((a) => ({ ...a, entityId: e.id })));
export const attributesOf = (entityId) => (findEntity(entityId)?.sections.attributes ?? []).map((a) => ({ ...a, entityId }));
export const findAttribute = (id) => allAttributes().find((a) => a.id === id);
export const nextAttributeId = () => `A${String(1 + Math.max(12300, ...allAttributes().map((a) => Number(a.id.slice(1)) || 0))).padStart(8, '0')}`;

// The exact same entity + role + processing org + type + value can't be saved twice
export const findDuplicate = (rec, exceptId) =>
  allAttributes().find(
    (a) => a.id !== exceptId && a.entityId === rec.entityId && a.role === rec.role && a.processingOrg === rec.processingOrg && a.attributeType === rec.attributeType && a.attributeValue.toLowerCase() === rec.attributeValue.toLowerCase()
  );

// Role must be ALL or held by the entity; the processing org must be ALL or hold the Processing Org role
export function validateAttribute(v, exceptId) {
  const e = {};
  const entity = v.entityId && findEntity(v.entityId);
  if (!entity) e.entityId = 'Choose a saved legal entity.';
  if (!v.role) e.role = 'Choose a role (or ALL).';
  else if (entity && v.role !== ALL && !hasRole(entity, v.role)) e.role = `${entity.shortName} doesn’t hold the ${v.role} role.`;
  if (!v.processingOrg) e.processingOrg = 'Choose a processing organization (or ALL).';
  else if (v.processingOrg !== ALL && !(findEntity(v.processingOrg) && hasRole(findEntity(v.processingOrg), 'Processing Org'))) e.processingOrg = 'It must be an entity with the Processing Org role.';
  const type = findAttributeType(v.attributeType);
  if (!type) e.attributeType = 'Choose a type.';
  const { value, error } = type ? checkValue(type.format, v.attributeValue) : { value: String(v.attributeValue ?? '').trim(), error: String(v.attributeValue ?? '').trim() ? null : 'Enter a value.' };
  if (error) e.attributeValue = error;
  if (!Object.keys(e).length) {
    const dup = findDuplicate({ ...v, attributeValue: value }, exceptId);
    if (dup) e.attributeValue = `This exact attribute is already recorded as ${dup.id}.`;
  }
  return { errors: e, value };
}

const label = (a) => `${a.attributeType} ${a.attributeValue}`;
const shown = (k, v) => (k === 'processingOrg' && v !== ALL ? (findEntity(v)?.shortName ?? v) : v || '—');
const pick = (v) => ({ role: v.role, processingOrg: v.processingOrg, attributeGroup: v.attributeGroup ?? '', attributeType: v.attributeType, attributeValue: v.attributeValue });

// Save (create or edit). Returns the saved row.
export function saveAttribute(v, existingId) {
  const entity = findEntity(v.entityId);
  const rows = entity.sections.attributes;
  const now = new Date().toISOString();
  const by = CURRENT_USER.name;
  const before = existingId ? rows.find((r) => r.id === existingId) : null;
  if (before) {
    const changes = Object.keys(FIELD_LABELS)
      .filter((k) => before[k] !== pick(v)[k])
      .map((k) => ({ field: FIELD_LABELS[k], from: shown(k, before[k]), to: shown(k, pick(v)[k]) }));
    const row = { ...before, ...pick(v), activity: [{ id: `ra${Date.now()}`, action: 'Edited record', by, at: now, changes }, ...(before.activity ?? [])] };
    entitiesStore.saveSection(entity.id, 'attributes', rows.map((r) => (r.id === existingId ? row : r)), `Edited attribute (${label(row)})`, changes.length ? changes : [{ field: 'Attribute', from: label(before), to: label(row) }]);
    return { ...row, entityId: entity.id };
  }
  const row = { id: nextAttributeId(), ...pick(v), createdBy: by, createdAt: now, approval: null, activity: [{ id: `ra${Date.now()}`, action: 'Created record', by, at: now }] };
  entitiesStore.saveSection(entity.id, 'attributes', [...rows, row], `Added attribute (${label(row)})`, [{ field: 'Attributes', from: `${rows.length} record${rows.length === 1 ? '' : 's'}`, to: `${rows.length + 1} records` }]);
  return { ...row, entityId: entity.id };
}

export function removeAttribute(id) {
  const rec = findAttribute(id);
  if (!rec) return;
  const rows = findEntity(rec.entityId).sections.attributes;
  entitiesStore.saveSection(rec.entityId, 'attributes', rows.filter((r) => r.id !== id), `Removed attribute (${label(rec)})`, [{ field: 'Attributes', from: `${rows.length} records`, to: `${rows.length - 1} records` }]);
}

// The Legal Entity page shows and edits an entity's records as plain attribute / value pairs, like every other
// record's Additional information. On save, a pair matching an existing record (same type and value) keeps it,
// with its role, organisation and history; a new pair applies to ALL; a record left out is removed.
export const attributePairs = (entityId) => attributesOf(entityId).map((a) => ({ key: a.attributeType, value: a.attributeValue }));

export function saveEntityAttributes(entityId, pairs) {
  const before = findEntity(entityId).sections.attributes;
  const unused = [...before];
  const now = new Date().toISOString();
  const by = CURRENT_USER.name;
  let seq = Number(nextAttributeId().slice(1));
  const rows = pairs.map(({ key, value }) => {
    const i = unused.findIndex((r) => r.attributeType === key && r.attributeValue === value);
    if (i >= 0) return unused.splice(i, 1)[0];
    const id = `A${String(seq++).padStart(8, '0')}`;
    return { id, role: ALL, processingOrg: ALL, attributeGroup: '', attributeType: key, attributeValue: value, createdBy: by, createdAt: now, approval: null, activity: [{ id: `ra${Date.now()}${id}`, action: 'Created record', by, at: now }] };
  });
  const added = rows.filter((r) => !before.includes(r));
  if (!added.length && !unused.length) return false;
  // one line per attribute name: its old value(s) → its new value(s)
  const byName = new Map();
  const note = (name, side, value) => byName.set(name, { from: [], to: [], ...byName.get(name) }).get(name)[side].push(value);
  unused.forEach((r) => note(r.attributeType, 'from', r.attributeValue));
  added.forEach((r) => note(r.attributeType, 'to', r.attributeValue));
  const changes = [...byName].map(([field, { from, to }]) => ({ field, from: from.join(', ') || '—', to: to.join(', ') || '—' }));
  entitiesStore.saveSection(entityId, 'attributes', rows, 'Edited additional information', changes);
  return true;
}

export const processingOrgText = (id) => (id === ALL ? 'ALL' : (findEntity(id)?.shortName ?? id));
export const attributeCsvColumns = (withEntity = true) => [
  { header: 'ID', value: (a) => a.id },
  ...(withEntity ? [{ header: 'Legal Entity', value: (a) => findEntity(a.entityId)?.shortName ?? '' }] : []),
  { header: 'Role', value: (a) => a.role },
  { header: 'Processing Organization', value: (a) => processingOrgText(a.processingOrg) },
  { header: 'Attribute Group', value: (a) => a.attributeGroup },
  { header: 'Type', value: (a) => a.attributeType },
  { header: 'Value', value: (a) => a.attributeValue },
];
