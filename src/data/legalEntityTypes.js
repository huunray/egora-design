import { domainByName } from './domains.js';

/*
 * Legal Entity Types are maintained in Domain Data (domain "legalEntityType"): each value is a type code and
 * its comment reads "Description · Category › Sub-category". This module just reads them for the lookups.
 */

const parse = (v) => {
  const [description = v.value, rest = ''] = (v.comment ?? '').split(' · ');
  const [category = '', subCategory = ''] = rest.split(' › ');
  return { id: v.value, code: v.value, description, category, subCategory, status: v.status === 'Active' ? 'Active' : 'Inactive' };
};

const values = () => domainByName('legalEntityType')?.values ?? [];

export const findType = (code) => {
  const v = values().find((x) => x.value === code);
  return v ? parse(v) : undefined;
};
// Deprecated values drop out of the Legal Entity Type lookup
export const activeTypes = () => values().filter((v) => v.status === 'Active').map(parse);
export const typeLabel = (code) => {
  const t = findType(code);
  return t ? `${t.code} — ${t.description}` : code;
};
