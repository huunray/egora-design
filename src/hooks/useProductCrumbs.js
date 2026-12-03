import { useLocation } from 'react-router-dom';
import { CHARGES_BASE, COLLATERAL_BASE, DEBT_BASE, PRODUCTS_BASE, PRODUCTS_SECTIONS } from '../config/navigation.js';
import { MARKET_RISK_BASE, MARKET_RISK_SECTIONS, MDG_BASE, MDG_TABS, RV_TABS, YC_TABS } from '../config/marketRisk.js';
import { DEFS, DEF_LIST, listPath, recordPath } from '../data/products/index.js';
import { useMd } from '../data/marketData/ops.js';

// Market Data Governance: the tab each kind of record lives on
const MDG_PAGES = { mdItem: 'items', mdSource: 'sources', mdSettings: 'sources', mdTemplate: 'sources', ycCurve: 'curves', ycPricing: 'pricing', rvSettings: 'settings' };

// Home › Configuration › Products › <page> › <record>, and Home › Configuration › Market Risks › <sub-module> › <record>.
// Returns null outside those, or on a page of its own.
export default function useProductCrumbs() {
  const { pathname } = useLocation();
  DEF_LIST.forEach((d) => d.store.use());
  const md = useMd();
  if (pathname.startsWith(`${MARKET_RISK_BASE}/`)) {
    const section = MARKET_RISK_SECTIONS.find((s) => pathname === s.to || pathname.startsWith(`${s.to}/`));
    if (!section) return null;
    const trail = [{ label: 'Home', to: '/home' }, { label: 'Configuration' }, { label: 'Market Risks', to: MARKET_RISK_SECTIONS[0].to }];
    if (pathname === section.to) return [...trail, { label: section.label }];
    const sub = { label: section.label, to: section.to };
    const rest = pathname.slice(MDG_BASE.length + 1).split('/').map(decodeURIComponent);
    if (rest[0] === 'sign-off') return [...trail, sub, { label: 'Market Data Workbench', to: `${MDG_BASE}?tab=workbench` }, { label: `Sign-off ${rest[1]}` }];
    if (rest[0] === 'requests') return [...trail, sub, { label: md.requests.find((r) => r.id === rest[1])?.kind === 'correction' ? 'History and Correction' : 'Market Data Workbench', to: `${MDG_BASE}?tab=workbench` }, { label: rest[1] }];
    const def = Object.values(DEFS).find((d) => pathname.startsWith(`${d.base}/`));
    if (!def) return [...trail, { label: section.label }];
    const tab = [...MDG_TABS, ...YC_TABS, ...RV_TABS].find((t) => t.value === MDG_PAGES[def.key]);
    const list = [sub, { label: tab.label, to: listPath(def) }];
    const id = pathname.slice(def.base.length + 1).split('/')[0];
    if (id === 'new') return [...trail, ...list, { label: 'New' }];
    const rec = def.store.get(decodeURIComponent(id));
    return [...trail, ...list, { label: rec?.v.code || rec?.id || 'Not found' }];
  }
  // Configuration › Charges › <charge> (its own sub-module since 2 Dec 2026)
  if (pathname.startsWith(`${CHARGES_BASE}/`)) {
    const [id, sub] = pathname.slice(CHARGES_BASE.length + 1).split('/').map(decodeURIComponent);
    const trail = [{ label: 'Home', to: '/home' }, { label: 'Configuration' }, { label: 'Charges', to: CHARGES_BASE }];
    if (id === 'new') return [...trail, { label: 'New' }];
    const rec = DEFS.charge.store.get(id);
    const name = rec?.v.code || rec?.id || 'Not found';
    const label = { simulation: 'Simulation', summary: 'Configuration summary' }[sub];
    return label ? [...trail, { label: name, to: `${CHARGES_BASE}/${encodeURIComponent(id)}` }, { label }] : [...trail, { label: name }];
  }
  // Configuration › Collateral Management / Debt Instruments › <record> (their own entries since 3 Dec 2026)
  const own = [
    [COLLATERAL_BASE, 'Collateral Management'],
    [DEBT_BASE, 'Debt Instruments'],
  ].find(([base]) => pathname.startsWith(`${base}/`));
  if (own) {
    const [base, label] = own;
    const trail = [{ label: 'Home', to: '/home' }, { label: 'Configuration' }];
    const def = Object.values(DEFS).find((d) => pathname.startsWith(`${d.base}/`));
    if (!def) return [...trail, { label }];
    const list = { label, to: listPath(def) ?? base };
    const id = pathname.slice(def.base.length + 1).split('/').map(decodeURIComponent)[0];
    if (id === 'new') return [...trail, list, { label: 'New' }];
    const rec = def.store.get(id);
    return [...trail, list, { label: rec?.v.code || rec?.id || 'Not found' }];
  }
  if (!pathname.startsWith(`${PRODUCTS_BASE}/`)) return null;
  const found = PRODUCTS_SECTIONS.find((s) => pathname === s.to || pathname.startsWith(`${s.to}/`));
  if (!found) return null;
  // a product type's records sit under All Products
  const section = found.under ? PRODUCTS_SECTIONS.find((s) => s.seg === found.under) : found;
  const trail = [{ label: 'Home', to: '/home' }, { label: 'Configuration' }, { label: 'Products', to: PRODUCTS_SECTIONS[0].to }];
  if (pathname === section.to) return [...trail, { label: section.label }];
  if (pathname === `${section.to}/new`) return [...trail, { label: section.label, to: section.to }, { label: 'New Product' }];
  const def = [...Object.values(DEFS)].sort((a, b) => b.base.length - a.base.length).find((d) => pathname.startsWith(`${d.base}/`));
  if (!def) return [...trail, { label: section.label }];
  const list = { label: section.label, to: listPath(def) };
  const [id, sub] = pathname.slice(def.base.length + 1).split('/').map(decodeURIComponent);
  if (id === 'new') return [...trail, list, { label: 'New' }];
  const rec = def.store.get(id);
  const name = rec?.v.code || rec?.id || 'Not found';
  const label = { simulation: 'Simulation', summary: 'Configuration summary' }[sub];
  return label ? [...trail, list, { label: name, to: recordPath(def, id) }, { label }] : [...trail, list, { label: name }];
}
