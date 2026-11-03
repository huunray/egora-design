import { createApprovalStore, seedActivity } from './approvalStore.js';
import { ADMIN_BASE } from './adminAccess.js';
import { liveRoles, roleName } from './systemRoles.js';

/*
 * Workflow Authority: which workflow actions each system role may perform. One record per role
 * { roleId, grants: { [workflow key]: [actions] } }. Approving is always four-eyes: whoever started an item
 * can never approve it, whatever their roles allow. Every change is submitted for approval (maker-checker).
 */

export const WORKFLOW_AUTHORITY_BASE = `${ADMIN_BASE}/workflow-authority`;

export const ACTIONS = ['INITIATE', 'AMEND', 'APPROVE', 'REJECT', 'CANCEL'];
export const ACTION_LABEL = { INITIATE: 'Initiate', AMEND: 'Amend', APPROVE: 'Approve', REJECT: 'Reject', CANCEL: 'Cancel' };

// the maker-checker flows in Egora, each with the actions it offers
export const WORKFLOWS = [
  { key: 'deal', name: 'Deal Capture', module: 'Operation', actions: ['INITIATE', 'AMEND', 'APPROVE', 'REJECT', 'CANCEL'] },
  { key: 'staticdata', name: 'Static Data Changes', module: 'Static Data', actions: ['INITIATE', 'AMEND', 'APPROVE', 'REJECT'] },
  { key: 'admin', name: 'Administration Changes', module: 'Administration', actions: ['INITIATE', 'APPROVE', 'REJECT'] },
  { key: 'accconfig', name: 'Accounting Configuration', module: 'Accounting', actions: ['INITIATE', 'AMEND', 'APPROVE', 'REJECT'] },
  { key: 'posting', name: 'Manual Postings & Reversals', module: 'Accounting', actions: ['INITIATE', 'APPROVE', 'REJECT'] },
  { key: 'eodrerun', name: 'EOD Rerun', module: 'EOD', actions: ['INITIATE', 'APPROVE', 'REJECT'] },
  { key: 'eodwaiver', name: 'EOD Waiver', module: 'EOD', actions: ['INITIATE', 'APPROVE', 'REJECT'] },
];
export const findWorkflow = (key) => WORKFLOWS.find((w) => w.key === key);

const FULL = Object.fromEntries(WORKFLOWS.map((w) => [w.key, [...w.actions]]));
const MAKE = ['INITIATE', 'AMEND'];
const CHECK = ['APPROVE', 'REJECT'];

// role name → grants
const GRANTS = {
  Admin: FULL,
  'Treasury Head': { deal: CHECK, staticdata: CHECK },
  Trader: { deal: [...MAKE, 'CANCEL'] },
  'Treasury Dealer': { deal: MAKE },
  'Sales-Person': { deal: ['INITIATE'] },
  'Back Office': { deal: ['CANCEL'], eodrerun: ['INITIATE'] },
  'Middle Office': { deal: CHECK },
  'Risk Manager': { eodwaiver: CHECK },
  Operations: { eodrerun: ['INITIATE'], eodwaiver: ['INITIATE'] },
  Finance: { accconfig: MAKE, posting: ['INITIATE'], eodrerun: CHECK },
  'Static Data Maintainer': { staticdata: MAKE },
  'Credit Officer': { staticdata: CHECK },
  'Product Controller': { accconfig: MAKE },
  Approver: { deal: CHECK, staticdata: CHECK, admin: CHECK, accconfig: CHECK, posting: CHECK, eodrerun: CHECK, eodwaiver: CHECK },
};

const copy = (g) => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, [...v]]));
export const actionCount = (grants = {}) => Object.values(grants).reduce((n, a) => n + a.length, 0);

const SEED = liveRoles().map((role) => ({
  id: `WA-${role.id}`,
  roleId: role.id,
  grants: copy(GRANTS[role.name] ?? {}),
  status: 'Active',
  pending: null,
  createdAt: role.createdAt,
  updatedAt: role.updatedAt,
  activity: seedActivity({ createdBy: 'Sarah Ojomo', createdAt: role.createdAt, approvedBy: 'Omotoyosi Iodeyeyiwa', approvedAt: role.createdAt.replace(/T\d\d/, 'T16') }),
}));

const text = (actions) => (actions?.length ? ACTIONS.filter((a) => actions.includes(a)).map((a) => ACTION_LABEL[a]).join(', ') : '—');

// [{ field: workflow name, from, to }] for every workflow whose actions differ
export function workflowChanges(before = {}, after = {}) {
  return WORKFLOWS.filter((w) => text(before[w.key]) !== text(after[w.key])).map((w) => ({ field: w.name, from: text(before[w.key]), to: text(after[w.key]) }));
}

// a change another administrator submitted, so approvals can be tried
const fiIdx = SEED.findIndex((r) => r.roleId === 'SR-0013');
if (fiIdx >= 0) {
  const r = SEED[fiIdx];
  const next = { ...copy(r.grants), posting: ['INITIATE', 'APPROVE', 'REJECT'] };
  const changes = workflowChanges(r.grants, next);
  SEED[fiIdx] = {
    ...r,
    status: 'Pending approval',
    pending: { type: 'edit', by: 'Sarah Ojomo', at: '2026-10-23T09:45:00', values: { grants: next }, changes, previousStatus: 'Active' },
    activity: [{ id: 'p1', action: 'Edited and submitted for approval', by: 'Sarah Ojomo', at: '2026-10-23T09:45:00', changes }, ...r.activity],
  };
}

export const workflowAuthorityStore = createApprovalStore({
  seed: SEED,
  fields: { grants: 'Workflow actions' },
  display: (_, v) => `${actionCount(v)} actions`,
  audit: { object: 'Workflow Authority', id: (r) => r.roleId, name: (r) => roleName(r.roleId) },
});

export const useWorkflowAuthorities = workflowAuthorityStore.use;
export const workflowAuthorityFor = (roleId) => workflowAuthorityStore.find((r) => r.roleId === roleId);
export const roleWorkflows = (roleId) => workflowAuthorityFor(roleId)?.grants ?? {};

// Submit a role's new grants for approval (a role saved after start-up gets an empty record first). Returns the number of workflows changed.
export function submitWorkflowAuthority(roleId, next) {
  let rec = workflowAuthorityFor(roleId);
  if (!rec) rec = workflowAuthorityStore.insert({ roleId, grants: {} }, {}, 'Created');
  const clean = Object.fromEntries(Object.entries(next).filter(([, a]) => a.length));
  const changes = workflowChanges(rec.grants, clean);
  if (!changes.length) return 0;
  workflowAuthorityStore.submitEdit(rec.id, { grants: clean });
  workflowAuthorityStore.amend(rec.id, (r) => ({ ...r, pending: { ...r.pending, changes }, activity: [{ ...r.activity[0], changes }, ...r.activity.slice(1)] }));
  return changes.length;
}

export const workflowAuthorityApproval = { approve: (id) => workflowAuthorityStore.approve(id), reject: (id, reason) => workflowAuthorityStore.reject(id, reason) };

// may any of these roles perform `action` on `workflow`? (approving your own item is refused elsewhere)
export const mayPerform = (roleIds, workflow, action) => roleIds.some((id) => roleWorkflows(id)[workflow]?.includes(action));
