import { NAVIGATION } from '../config/navigation.js';
import { STATIC_DATA_GROUPS } from '../config/staticData.js';

/*
 * The central, read-only list of authorities a role can be given. The Authority page and a role's
 * Configure › Authority both read this list, so they can't disagree. A role's grants are matched to it by
 * `key` (the code), so renaming an authority never loses a grant. No create / edit / delete.
 *
 * Built in this order:
 *   1. the reference list, with its exact codes and spelling;
 *   2. every other page in the sidebar navigation (`sidebar.<page>`), read from config/navigation.js — a page
 *      added to the menu (a Business Process page, a Market Risk section, …) appears here automatically.
 *      A menu entry with its own sub-entries (Products, Settlement, Configuration › Limits) is ONE authority;
 *      its tabs are not separate authorities;
 *   3. every Static Data table (`staticdata.<table>`), read from config/staticData.js.
 * TODO(backend): served by an endpoint, with created / updated dates.
 */

export const PRIVILEGES = ['VIEW', 'CREATE', 'MODIFY', 'APPROVE', 'OPEN', 'DELETE', 'UPLOAD', 'UPDATE', 'PROCESS', 'DOWNLOAD', 'ACTIVATE', 'DEACTIVATE', 'START'];

export const MODULES = ['Sidebar', 'generalservice', 'Static Data'];

// [code, name, module, page] — the reference list first, with its exact codes and spelling
const REFERENCE = [
  ['sidebar.generalservice', 'General Service', 'Sidebar', '/configuration/general-service'],
  ['sidebar.workflow', 'Workflow', 'Sidebar', '/configuration/workflows'],
  ['sidebar.deal', 'Deal', 'Sidebar', '/operation/my-deals'],
  ['sidebar.marketrisk', 'Market Risk', 'Sidebar', '/configuration/market-risks'],
  ['sidebar.dashboard', 'Dashboard', 'Sidebar', '/dashboard'],
  ['sidebar.auxilliaryservice', 'Auxilliary Service', 'Sidebar', '/operation/auxiliary-services'],
  ['sidebar.message', 'Message', 'Sidebar', null],
  ['sidebar.utility', 'Utility', 'Sidebar', '/operation/utilities'],
  ['sidebar.report', 'Report', 'Sidebar', '/insights/reports'],
  ['sidebar.analytic', 'Analytic', 'Sidebar', '/insights/analysis'],
  ['generalservice.reference.reference', 'Reference Number Scheme', 'generalservice', null],
  ['generalservice.rate.marginrate', 'Margin Rate', 'generalservice', null],
  ['generalservice.rate.indexrate', 'Index Rate', 'generalservice', null],
  ['generalservice.rate.exchangerate', 'Exchange Rate', 'generalservice', null],
  ['sidebar.updates', 'Updates', 'Sidebar', null],
  ['sidebar.resources', 'Resources', 'Sidebar', null],
  ['sidebar.feedback', 'Feedback', 'Sidebar', null],
  ['sidebar.community', 'Community', 'Sidebar', null],
  ['sidebar.events', 'Events', 'Sidebar', null],
  ['sidebar.partners', 'Partners', 'Sidebar', null],
  ['sidebar.jobs', 'Jobs', 'Sidebar', null],
  ['sidebar.subscriptions', 'Subscriptions', 'Sidebar', null],
  ['sidebar.notifications', 'Notifications', 'Sidebar', null],
  ['sidebar.integrations', 'Integrations', 'Sidebar', null],
];

// pages that keep the code they were first given (so existing grants still match)
const PAGE_CODES = {
  '/administration/authorities': 'sidebar.authorities',
  '/administration/policies': 'sidebar.policies',
};
// Static Data tables whose card label is too generic to stand alone in this list
const TABLE_NAMES = { 'change-history': 'Domain Data Audit' };

const slug = (label) => label.toLowerCase().replace(/[^a-z0-9]/g, '');
const make = (code, name, module, page, group = null) => ({ code, key: code, name, description: name.toLowerCase(), module, page, group, privileges: PRIVILEGES });

function build() {
  const list = REFERENCE.map(([code, name, module, page]) => make(code, name, module, page));
  const byCode = new Map(list.map((a) => [a.code, a]));
  const pages = new Set(list.map((a) => a.page).filter(Boolean));

  const addPage = (label, to, group) => {
    if (!to || pages.has(to)) return; // already covered by the reference list (Deals, Reports, Analysis)
    pages.add(to);
    const code = PAGE_CODES[to] ?? `sidebar.${slug(label)}`;
    const existing = byCode.get(code);
    // a reference entry of the same name with no page yet (e.g. Integrations) becomes that page
    if (existing) {
      if (!existing.page) Object.assign(existing, { page: to, group });
      return;
    }
    const a = make(code, label, 'Sidebar', to, group);
    byCode.set(code, a);
    list.push(a);
  };

  for (const item of NAVIGATION) {
    if (item.id === 'static-data') continue; // its tables are listed one by one below
    if (item.children) item.children.forEach((c) => addPage(c.label, c.to, item.label));
    else addPage(item.label, item.to, null);
  }

  for (const g of STATIC_DATA_GROUPS) {
    for (const t of g.tables) {
      const code = `staticdata.${t.slug.replace(/-/g, '')}`;
      if (byCode.has(code)) continue;
      const a = make(code, TABLE_NAMES[t.slug] ?? t.label, 'Static Data', t.to, 'Static Data');
      byCode.set(code, a);
      list.push(a);
    }
  }
  return list;
}

export const AUTHORITIES = build();

export const findAuthority = (code) => AUTHORITIES.find((a) => a.code === code);
// the authority of the page at `path` (the longest matching page wins, so /configuration/limits/country is Limits, not Configuration)
export const authorityForPage = (path) =>
  AUTHORITIES.filter((a) => a.page && (path === a.page || path.startsWith(`${a.page}/`) || path.startsWith(`${a.page}?`))).sort((a, b) => b.page.length - a.page.length)[0];
// the authorities of one sidebar group, e.g. 'Market Risk' or 'Business Process'
export const authoritiesInGroup = (group) => AUTHORITIES.filter((a) => a.group === group);
