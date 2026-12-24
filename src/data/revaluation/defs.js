// Configuration › Market Risks › Revaluation: SCR-01C Settings (EGORA-BRD-REV-001 v0.3). Since 16 Dec 2026 one record
// per product (not per legal entity): New opens a menu of the product categories (like New Product); the form then
// names the category on its title line and asks for the product of that category, its revaluation types and only the
// settings that category's revaluation needs. On the Products engine (one-page form, list, view, four-eyes approval in
// Home › My Work, FR-RV-04).
import { SlidersHorizontal } from 'lucide-react';
import { createProductStore, f, isBlank, nextId, num, seeded } from '../products/core.js';
import { RATE_SETS, defaultEntity, settingsFor as mdSettingsFor } from '../marketData/defs.js';
import { RV_BASE, rvTab } from '../../config/marketRisk.js';
import { TYPES } from './engine.js';
import { PRODUCT_FAMILIES, familyOf } from '../products/catalog.js';

const RATE_ITEM = { OFFICIAL: 'USDNGN.OFFICIAL.CLOSE', INTERBANK: 'USDNGN.INTERBANK', MARKET: 'USDNGN.MARKET', FIXING: 'USDNGN.FIXING', INTERNAL: 'USDNGN.INTERNAL' };
export const rateSetLabel = (s) => `${s} (${RATE_ITEM[s] ?? `USDNGN.${s}`})`;
const rateOptions = RATE_SETS.map((s) => ({ value: s, label: rateSetLabel(s) }));

// the product categories that are revalued (Products' families), and the revaluation types each goes through (Table 25)
export const RV_TYPES = { debtProduct: ['sec', 'fxr'], fx: ['fx'], mm: ['mm', 'fxr'], repo: ['mm', 'fxr'] };
export const RV_METHOD = {
  debtProduct: 'Market price (Level 1), else curve price (Level 2)',
  fx: 'Forward curve, discounted (Level 2)',
  mm: 'Discounted cash flow on the official curves (Level 2)',
  repo: 'Discounted cash flow on the official curves (Level 2)',
};
export const RV_FAMILIES = PRODUCT_FAMILIES.filter((p) => RV_TYPES[p.key]);
export const familyLabel = (key) => familyOf(key)?.label ?? key ?? '—';
export const typeLabel = (key) => TYPES.find((t) => t.key === key)?.label ?? key;
// the active products of a category (Configuration › Products), for the Product drop-down
const productsOf = (family) => (familyOf(family)?.def.store.getAll() ?? []).filter((r) => r.status === 'Active');
export const productName = (v) => familyOf(v.family)?.def.store.get(v.product)?.v.name ?? v.product ?? '—';
// the category of a revalued item
export const familyOfItem = (item) => (item.kind === 'sec' ? 'debtProduct' : item.kind === 'fx' ? 'fx' : /repo/i.test(item.product) ? 'repo' : 'mm');
export const productOfItem = (item) => familyLabel(familyOfItem(item));
const typesText = (v) => (v.types ?? []).map(typeLabel).join(' · ') || '—';
const has = (v, t) => (v.types ?? []).includes(t);
const on = (v) => Boolean(v.family);

export const rvSettingsDef = {
  key: 'rvSettings',
  base: `${RV_BASE}/settings`,
  listTo: rvTab('settings'),
  title: 'Revaluation Settings',
  one: 'Revaluation settings',
  icon: SlidersHorizontal,
  flow: 'classic',
  // one page: no step panel on the left (16 Dec 2026)
  plain: true,
  retire: 'Deactivate',
  tabs: [
    {
      id: 'settings',
      label: 'Revaluation Settings',
      sections: [
        {
          title: 'Product',
          fields: [
            f.sel('product', 'Product', (v) => productsOf(v.family).map((r) => ({ value: r.id, label: r.v.name })), { req: true, disabled: (v) => v._approved, info: 'The product in Configuration › Products these settings are for. Each product has its own revaluation settings.' }),
            f.multi('types', 'Revaluation Types', (v) => (RV_TYPES[v.family] ?? []).map((k) => ({ value: k, label: typeLabel(k) })), { req: true, info: 'The kinds of revaluation the evening run does for this product. Each one is a line of the Run Summary on the Run tab.' }),
            f.ro('method', 'Valuation Method', (v) => RV_METHOD[v.family] ?? '—'),
          ],
        },
        {
          title: 'Run',
          fields: [
            f.sel('trigger', 'Run Trigger', ['After official curves are built', 'At a set time'], { req: true, when: on, info: 'What starts this product’s daily revaluation: as soon as the official curves are built, or at a fixed time. Changes need checker approval and take effect from the next business day, so the current run is not affected.' }),
            f.time('latestStart', 'Latest Start Time', { req: true, when: on, info: 'The latest time at which the revaluation of this product begins. If curves are late or one failed, it still starts at this time and applies the rule for deals that cannot be valued, so end-of-day is not held up.' }),
            f.sel('cannotValue', 'Deal Cannot Be Valued', ['Keep last value, flag it', 'Leave unvalued and raise exception'], { req: true, when: on }),
            f.num('escalate', 'Escalate After (BD)', { req: true, when: on, info: 'How many business days a deal may stay on a kept, last-known value before the Market Data Owner and Finance are alerted. Set 1 to 10 business days.' }),
          ],
        },
        {
          title: 'Prices and Levels',
          fields: [
            f.sel('manualLevel', 'Level for Manual Prices', ['Level 3', 'Level 2'], { req: true, when: (v) => v.family === 'debtProduct', info: 'The fair value level given to a security valued from a manually entered price. It shows on the valuation and in the IFRS 13 disclosure.' }),
            f.sel('noPrice', 'No Price Today', ['Use the curve price', 'Keep the last price, flag it'], { req: true, when: (v) => v.family === 'debtProduct', info: 'What the run does when a security has no market price today: value it from the curve (Level 2), or keep yesterday’s price and flag it for Middle Office.' }),
          ],
        },
        {
          title: 'Mark to Market',
          fields: [
            f.sel('mtmFreq', 'Mark-to-Market Frequency', ['Daily', 'Month-end'], { req: true, when: (v) => v.family === 'fx' && has(v, 'fx'), info: 'How often open FX forwards and swaps are marked to market and the change posted to P&L.' }),
            f.sel('spotRate', 'Spot Rate Set', rateOptions, { req: true, when: (v) => v.family === 'fx' && has(v, 'fx'), info: 'The rate set that gives the spot rate the forward curve is built on. Usually the OFFICIAL closing rate.' }),
          ],
        },
        {
          title: 'FX Revaluation of Currency Balances',
          fields: [
            f.sel('fxReval', 'FX Revaluation', ['On, daily', 'On, month-end', 'Off'], { req: true, when: (v) => has(v, 'fxr'), info: 'Whether deals and positions in a foreign currency are translated into naira, and how often. The difference is posted as an FX gain or loss.' }),
            f.sel('fxRate', 'FX Revaluation Rate', rateOptions, { req: true, when: (v) => has(v, 'fxr'), info: 'Which rate set converts foreign currency balances into naira during revaluation; usually the OFFICIAL closing rates. It directly changes the FX gains or losses posted.' }),
          ],
        },
        {
          title: 'History and Postings',
          fields: [
            f.num('history', 'Snapshot History (years)', { req: true, when: on, info: 'How many years of revaluation snapshots are kept: each run’s values, inputs and results per deal. Set 5 to 30 years.' }),
            f.ro('onCorrection', 'On Market Data Correction', (v) => `From Market Data Governance: ${(mdSettingsFor(v.entity)?.correction ?? 'Notify and owner decides').replace(/^./, (c) => c.toLowerCase())}`, { when: on }),
            f.ro('postingRules', 'Posting Rules', () => 'Per accounting book (Accounting and Posting)', { when: on }),
          ],
        },
      ],
    },
  ],
  // no Legal Entity on screen: a record takes the bank's entity
  blank: () => ({ entity: defaultEntity(), family: '', product: '', types: [], trigger: 'After official curves are built', latestStart: '19:00', cannotValue: 'Keep last value, flag it', escalate: '3', manualLevel: 'Level 3', noPrice: 'Use the curve price', mtmFreq: 'Daily', spotRate: 'OFFICIAL', fxReval: 'On, daily', fxRate: 'OFFICIAL', history: '10' }),
  sample: () => ({}),
  onChange: () => ({}),
  validate(v, rec) {
    const e = {};
    if (!isBlank(v.escalate) && !(num(v.escalate) >= 1 && num(v.escalate) <= 10)) e.escalate = '1 to 10 business days';
    if (!isBlank(v.history) && !(num(v.history) >= 5 && num(v.history) <= 30)) e.history = '5 to 30 years';
    if (v.product && rvSettingsStore.getAll().some((r) => r.id !== rec?.id && r.v.family === v.family && r.v.product === v.product && r.status !== 'Inactive')) e.product = `${productName(v)} already has revaluation settings; edit those instead.`;
    return e;
  },
  list: {
    search: (r) => `${r.id} ${productName(r.v)} ${familyLabel(r.v.family)} ${typesText(r.v)}`,
    columns: [
      { header: 'Product', get: (r) => productName(r.v), strong: true },
      { header: 'Category', get: (r) => familyLabel(r.v.family) },
      { header: 'Revaluation Types', get: (r) => typesText(r.v) },
      { header: 'Run Trigger', get: (r) => (r.v.trigger === 'At a set time' ? `At ${r.v.latestStart}` : `After curves, latest ${r.v.latestStart}`) },
      { header: 'Deal Cannot Be Valued', get: (r) => r.v.cannotValue },
      { header: 'Version', get: (r) => `v${r.version}` },
    ],
    filters: [],
  },
  nameOf: (r) => productName(r.v),
  hero: (r) => ({ tag: r.id, title: productName(r.v), subtitle: `${familyLabel(r.v.family)} · ${typesText(r.v)}` }),
  facts: (r) => [['Category', familyLabel(r.v.family)], ['Starts', r.v.trigger === 'At a set time' ? `At ${r.v.latestStart}` : 'After curves'], ['Latest start', r.v.latestStart], ['Settings version', `v${r.version}`]],
  retireMsg: () => 'This product stops being revalued.',
  task: { subject: 'Revaluation settings', from: 'Revaluation', category: 'market-data' },
};
export const rvSettingsStore = createProductStore({
  // one product of each category starts with its settings
  seed: () => RV_FAMILIES.map((p, i) => seeded(`RVS-00000${i + 1}`, 'Active', { ...rvSettingsDef.blank(), family: p.key, product: productsOf(p.key)[0]?.id ?? '', types: [...RV_TYPES[p.key]] }, { version: 1 })),
  newId: (_v, all) => nextId('RVS-', 6, all, 1),
  def: () => rvSettingsDef,
});
rvSettingsDef.store = rvSettingsStore;
// a new record for a category: the form opens on that category with all of its revaluation types ticked
// opens prefilled: the first product of the category that has no settings yet
const freeProduct = (family) => {
  const taken = new Set(rvSettingsStore.getAll().filter((r) => r.v.family === family).map((r) => r.v.product));
  return productsOf(family).find((p) => !taken.has(p.id))?.id ?? '';
};
export const rvSettingsDefFor = (family) => ({ ...rvSettingsDef, blank: () => ({ ...rvSettingsDef.blank(), family, product: freeProduct(family), types: [...(RV_TYPES[family] ?? [])] }) });
export const rvSettingsOf = (family) => rvSettingsStore.getAll().find((r) => r.v.family === family && r.status === 'Active') ?? null;
// what the evening run reads: the bank-wide values from the products' settings (manual level from Debt Instruments,
// FX revaluation from the products that translate foreign balances)
export const rvSettingsFor = () => {
  const of = (p) => rvSettingsOf(p)?.v ?? {};
  const base = rvSettingsDef.blank();
  const fxr = ['debtProduct', 'mm', 'repo'].map(of).find((v) => (v.types ?? []).includes('fxr')) ?? {};
  return { ...base, ...of('mm'), manualLevel: of('debtProduct').manualLevel ?? base.manualLevel, fxReval: fxr.fxReval ?? base.fxReval, fxRate: fxr.fxRate ?? base.fxRate };
};
