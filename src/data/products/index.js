// Configuration › Products: every kind of record, and the tasks they put in Home › My Work
import { useMemo } from 'react';
import { fxDef } from './fx.js';
import { mmDef } from './mm.js';
import { repoDef } from './repo.js';
import { chargeDef } from './charges.js';
import { agreementDef, haircutDef } from './collateral.js';
import { debtProductDef, instrumentDef } from './debt.js';
import { itemDef, settingsDef, sourceDef, templateDef } from '../marketData/defs.js';
import { curveDef, pricingDef } from '../yieldCurves/defs.js';
import { rvSettingsDef } from '../revaluation/defs.js';

export const DEFS = { fx: fxDef, mm: mmDef, repo: repoDef, charge: chargeDef, agreement: agreementDef, haircut: haircutDef, debtProduct: debtProductDef, instrument: instrumentDef, mdItem: itemDef, mdSource: sourceDef, mdSettings: settingsDef, mdTemplate: templateDef, ycCurve: curveDef, ycPricing: pricingDef, rvSettings: rvSettingsDef };
export const DEF_LIST = Object.values(DEFS);
export const listPath = (def) => def.listTo ?? def.base;
export const recordPath = (def, id) => `${def.base}/${encodeURIComponent(id)}`;

const APPROVER = 'Omotoyosi Iodeyeyiwa';
const taskName = (def, r) => r.v.name || r.v.code || r.id;
export function productTasks(def, all) {
  return all
    .filter((r) => r.status === 'Pending approval' && r.pending)
    .map((r) => {
      const from = typeof def.task.from === 'function' ? def.task.from(r.v) : def.task.from;
      return { id: `prd-${r.id}`, category: def.task.category ?? 'products', ref: r.id, product: `${def.task.subject} · ${taskName(def, r)}`, from, to: APPROVER, user: r.pending.by, submitted: r.pending.at, status: 'Submitted', path: recordPath(def, r.id) };
    });
}
export function useProductTasks() {
  const lists = DEF_LIST.map((d) => d.store.use());
  return useMemo(() => DEF_LIST.flatMap((d, i) => productTasks(d, lists[i])), lists);
}
