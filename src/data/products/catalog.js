// Configuration › Products › All Products: the product types one table and one New Product form bring together
// (2 Dec 2026). Each type keeps its own record kind (fields, steps, rules, simulation, approval); this only lists them.
import { categoryItem, show } from './core.js';
import { fxDef } from './fx.js';
import { repoDef } from './repo.js';
import { debtProductDef } from './debt.js';
import { mmDef } from './mm.js';

// `category`: the item in Static Data › Domain Data › Product Category each product form belongs to (3 Dec 2026 review)
export const PRODUCT_FAMILIES = [
  { key: 'fx', category: 'FX', label: 'Foreign Exchange', def: fxDef },
  { key: 'repo', category: 'REPO', label: 'Repurchase Agreements', def: repoDef },
  { key: 'debtProduct', category: 'DEBT', label: 'Debt Instruments', def: debtProductDef },
  { key: 'mm', category: 'MM', label: 'Money Market', def: mmDef },
];
// the Category dropdown: active Product Category items, in Domain Data's order, that have a product form
export const categoryOptions = (currentKey) =>
  PRODUCT_FAMILIES.map((p) => ({ p, item: categoryItem(p.category) }))
    .filter(({ p, item }) => (item ? item.status === 'Active' : false) || p.key === currentKey)
    .map(({ p, item }) => ({ value: p.key, label: item?.name ?? p.label }));
export const familyOf = (key) => PRODUCT_FAMILIES.find((p) => p.key === key) ?? null;

// the record's subtype as its form shows it (FX: the FX Type's name; Money Market: Term, Call…; Repurchase: Classic repo…)
export function subtypeOf(def, v) {
  const field = def.tabs[0].sections[0].fields.find((x) => x.key === 'type');
  return field ? show(field, v) : '—';
}
