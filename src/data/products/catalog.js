// Configuration › Products › All Products: the product types one table and one New Product form bring together
// (2 Dec 2026). Each type keeps its own record kind (fields, steps, rules, simulation, approval); this only lists them.
import { show } from './core.js';
import { fxDef } from './fx.js';
import { repoDef } from './repo.js';
import { debtProductDef } from './debt.js';
import { mmDef } from './mm.js';

export const PRODUCT_FAMILIES = [
  { key: 'fx', label: 'Foreign Exchange', def: fxDef },
  { key: 'repo', label: 'Repurchase', def: repoDef },
  { key: 'debtProduct', label: 'Debt Products', def: debtProductDef },
  { key: 'mm', label: 'Money Market', def: mmDef },
];
export const familyOf = (key) => PRODUCT_FAMILIES.find((p) => p.key === key) ?? null;

// the record's subtype as its form shows it (FX: the FX Type's name; Money Market: Term, Call…; Repurchase: Classic repo…)
export function subtypeOf(def, v) {
  const field = def.tabs[0].sections[0].fields.find((x) => x.key === 'type');
  return field ? show(field, v) : '—';
}
