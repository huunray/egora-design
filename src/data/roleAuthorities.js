import { createApprovalStore, seedActivity } from './approvalStore.js';
import { AUTHORITIES, PRIVILEGES, authoritiesInGroup, findAuthority, authorityForPage } from './authorityRegistry.js';
import { ADMIN_ROLE_ID, ENFORCE_SIDEBAR_AUTHORITIES } from './adminAccess.js';
import { findRole, liveRoles, roleName } from './systemRoles.js';
import { recordChange } from './auditTrail.js';

/*
 * What each role holds: one record per role { roleId, grants: [{ key, privileges }] }. `key` is an authority code
 * from the registry, so renaming an authority's display name never loses a grant.
 * Hidden but still stored (not listed anywhere): `wildcards` (_ALL_ / _ANY_ page grants on sample roles) and
 * `functions` (deal permission rows) — kept as they are so existing checks behave as before.
 * Configure › Authority stages a whole new `grants` list; Save all submits it for approval.
 */

const ALL = PRIVILEGES;
const V = ['VIEW'];
const VD = ['VIEW', 'DOWNLOAD'];
const RW = ['VIEW', 'CREATE', 'MODIFY', 'UPDATE'];
const STATIC = AUTHORITIES.filter((a) => a.module === 'Static Data').map((a) => a.code);
// Market Risk: the group entry plus every Market Risk page in the menu (new sections are picked up automatically)
const MARKET_RISK = ['sidebar.marketrisk', ...authoritiesInGroup('Market Risk').map((a) => a.code), ...[authorityForPage('/configuration/limits')?.code].filter(Boolean)];
const mr = (privileges) => MARKET_RISK.map((c) => [c, privileges]);
const MR_EDIT = ['VIEW', 'CREATE', 'MODIFY', 'UPDATE'];

// role name → [[code, privileges]] (+ hidden rows)
// Treasury Head, Treasury Dealer, Middle Office and Risk Manager hold the Market Risk pages with edit access;
// Market Risk Analyst holds them view-only (plus Insights › Analysis); Auditor holds Audits view-only.
const GRANTS = {
  Admin: { grants: AUTHORITIES.map((a) => [a.code, ALL]), wildcards: [{ key: '_ALL_', privileges: ALL }], functions: ['createDeal', 'amendDeal', 'approveDeal', 'cancelDeal'] },
  'Treasury Head': { grants: [['sidebar.dashboard', V], ['sidebar.deal', ['VIEW', 'APPROVE']], ...mr([...MR_EDIT, 'APPROVE']), ['sidebar.report', VD], ['sidebar.analytic', V], ['staticdata.tradingbooks', ['VIEW', 'APPROVE']]], functions: ['approveDeal'] },
  Trader: { grants: [['sidebar.dashboard', V], ['sidebar.deal', [...RW, 'PROCESS']], ['generalservice.rate.exchangerate', V]], functions: ['createDeal', 'amendDeal'] },
  'Treasury Dealer': { grants: [['sidebar.dashboard', V], ['sidebar.deal', RW], ...mr(MR_EDIT), ['sidebar.report', VD]], functions: ['createDeal'] },
  'Sales-Person': { grants: [['sidebar.dashboard', V], ['sidebar.deal', ['VIEW', 'CREATE']]], functions: ['createDeal'] },
  'Back Office': { grants: [['sidebar.deal', ['VIEW', 'PROCESS']], ['sidebar.auxilliaryservice', V], ['sidebar.utility', V], ['sidebar.report', VD]] },
  'Middle Office': { grants: [['sidebar.deal', ['VIEW', 'APPROVE']], ...mr(MR_EDIT), ['sidebar.report', VD], ['sidebar.analytic', V]], functions: ['approveDeal'] },
  'Risk Manager': { grants: [['sidebar.dashboard', V], ...mr([...MR_EDIT, 'APPROVE']), ['sidebar.report', VD], ['sidebar.analytic', V]] },
  Auditor: { grants: [['sidebar.audits', V]] },
  'Compliance Officer': { grants: [['sidebar.report', VD], ['sidebar.audits', V], ['sidebar.analytic', V]] },
  Operations: { grants: [['sidebar.processingcycle', ['VIEW', 'PROCESS', 'START']], ['sidebar.utility', V], ['sidebar.auxilliaryservice', V]] },
  Settlements: { grants: [['sidebar.settlement', ['VIEW', 'PROCESS']], ['staticdata.accounts', V]] },
  Finance: { grants: [['sidebar.report', VD], ['staticdata.accounts', V], ['sidebar.analytic', V]] },
  'Static Data Maintainer': { grants: STATIC.map((c) => [c, RW]) },
  'Report Viewer': { grants: [['sidebar.report', VD]] },
  'Credit Officer': { grants: [['staticdata.legalentity', ['VIEW', 'APPROVE']], ['sidebar.report', V]] },
  'IT Support': { grants: [['sidebar.dashboard', V], ['sidebar.users', V], ['sidebar.roles', V]] },
  'Product Controller': { grants: [['sidebar.products', RW], ['generalservice.reference.reference', ['VIEW', 'MODIFY']], ['generalservice.rate.marginrate', ['VIEW', 'MODIFY']], ['generalservice.rate.indexrate', ['VIEW', 'MODIFY']]] },
  'Relationship Manager': { grants: [['staticdata.legalentity', V], ['staticdata.contact', RW], ['sidebar.report', V]] },
  Approver: { grants: [['sidebar.deal', ['VIEW', 'APPROVE']], ...STATIC.slice(0, 8).map((c) => [c, ['VIEW', 'APPROVE']])], functions: ['approveDeal'] },
  'Market Risk Analyst': { grants: [...mr(V), ['sidebar.analytic', V]] },
  'Read Only': { grants: [['sidebar.dashboard', V], ['sidebar.report', V], ['sidebar.analytic', V]], wildcards: [{ key: '_ANY_', privileges: V }] },
};

const SEED = liveRoles().map((role) => {
  const g = GRANTS[role.name] ?? { grants: [] };
  return {
    id: `RA-${role.id}`,
    roleId: role.id,
    grants: g.grants.map(([key, privileges]) => ({ key, privileges: [...privileges] })),
    wildcards: g.wildcards ?? [],
    functions: g.functions ?? [],
    version: 1,
    status: 'Active',
    pending: null,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
    activity: seedActivity({ createdBy: 'Sarah Ojomo', createdAt: role.createdAt, approvedBy: 'Omotoyosi Iodeyeyiwa', approvedAt: role.createdAt.replace(/T\d\d/, 'T16') }),
  };
});

export const roleAuthoritiesStore = createApprovalStore({
  seed: SEED,
  fields: { grants: 'Authorities' },
  display: (key, value) => (key === 'grants' ? `${value.length} authorit${value.length === 1 ? 'y' : 'ies'}` : value),
});

export const useRoleAuthorities = roleAuthoritiesStore.use;
export const authorityRecordFor = (roleId) => roleAuthoritiesStore.find((r) => r.roleId === roleId);

const privilegeText = (privileges) => (privileges?.length ? privileges.join(', ') : '');

// [{ field: code, from, to }] for every authority whose privileges differ
export function grantChanges(before = [], after = []) {
  const b = Object.fromEntries(before.map((g) => [g.key, privilegeText(g.privileges)]));
  const a = Object.fromEntries(after.map((g) => [g.key, privilegeText(g.privileges)]));
  return [...new Set([...Object.keys(b), ...Object.keys(a)])]
    .filter((k) => (b[k] ?? '') !== (a[k] ?? ''))
    .map((k) => ({ field: k, from: b[k] || '—', to: a[k] || '—' }));
}

// The authorities a role holds (approved), as rows matched to the registry. Wildcards are not listed.
export function approvedAuthorityRows(roleId) {
  const rec = authorityRecordFor(roleId);
  if (!rec) return [];
  return rec.grants
    .map((g) => ({ ...g, authority: findAuthority(g.key) }))
    .filter((g) => g.authority && g.privileges.length)
    .map((g) => ({ code: g.key, name: g.authority.name, category: g.authority.module, privileges: g.privileges }));
}

// Approve / reject from the banner. Writes the audit (one row per authority changed) and moves the version on.
export const roleAuthoritiesApproval = {
  approve(id) {
    const rec = roleAuthoritiesStore.get(id);
    if (rec?.pending) {
      const created = rec.pending.type === 'create';
      recordChange({
        objectType: 'Role Authorities',
        objectId: rec.roleId,
        name: roleName(rec.roleId),
        user: rec.pending.by,
        created,
        changes: created ? [] : (rec.pending.changes ?? grantChanges(rec.grants, rec.pending.values.grants)),
      });
    }
    roleAuthoritiesStore.approve(id);
    roleAuthoritiesStore.amend(id, (r) => ({ ...r, version: (r.version ?? 1) + 1 }));
  },
  reject: (id, reason) => roleAuthoritiesStore.reject(id, reason),
};

/* ---------- evaluation helpers for the rest of the app (nothing outside Administration uses them yet) ---------- */

// union of the approved privileges the given roles hold on an authority (wildcards grant everything)
export function privilegesFor(roleIds, key) {
  const out = new Set();
  for (const roleId of roleIds) {
    const role = findRole(roleId);
    if (!role || role.retired) continue;
    const rec = authorityRecordFor(roleId);
    if (!rec) continue;
    rec.grants.filter((g) => g.key === key).forEach((g) => g.privileges.forEach((p) => out.add(p)));
    rec.wildcards.forEach((w) => w.privileges.forEach((p) => out.add(p)));
  }
  return PRIVILEGES.filter((p) => out.has(p));
}
export const hasPrivilege = (roleIds, key, privilege) => privilegesFor(roleIds, key).includes(privilege);
export const isAuthorityEnabled = (roleIds, key) => privilegesFor(roleIds, key).length > 0;
// None | View | Modify
export function accessLevel(roleIds, key) {
  const p = privilegesFor(roleIds, key);
  if (p.some((x) => ['CREATE', 'MODIFY', 'UPDATE', 'DELETE'].includes(x))) return 'Modify';
  return p.length ? 'View' : 'None';
}
export const canUseFunction = (roleIds, fn) => roleIds.some((id) => id === ADMIN_ROLE_ID || authorityRecordFor(id)?.functions.includes(fn));
// approving needs APPROVE, and never on your own change
export const mayApprove = (roleIds, key, makerName, myName) => hasPrivilege(roleIds, key, 'APPROVE') && makerName !== myName;
export const bookAccess = (roleIds) => accessLevel(roleIds, 'staticdata.tradingbooks');
export const canModifyBookDefinition = (roleIds) => hasPrivilege(roleIds, 'staticdata.tradingbooks', 'MODIFY');

// Sidebar filtering — only when ENFORCE_SIDEBAR_AUTHORITIES is on (it is off)
export function useVisibleNavigation(nav, roleIds) {
  if (!ENFORCE_SIDEBAR_AUTHORITIES) return nav;
  const allowed = (to) => {
    const a = authorityForPage(to);
    return !a || isAuthorityEnabled(roleIds, a.code);
  };
  return nav
    .map((item) => (item.children ? { ...item, children: item.children.filter((c) => allowed(c.to)) } : item))
    .filter((item) => (item.children ? item.children.length > 0 : allowed(item.to)));
}
