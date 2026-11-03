import { createApprovalStore, seedActivity } from './approvalStore.js';
import { ADMIN_ROLE_ID } from './adminAccess.js';

/*
 * System roles: groups of users who share the same authorities. Users and authorities refer to a role by its
 * internal id (SR-0001 …), never by name, so renaming keeps every relationship. Roles are never deleted: they
 * are recycled (retired and kept for audit). Every change is staged, then submitted for approval with Save all.
 */

export const ROLE_FIELDS = { name: 'Name', comment: 'Comment', assign: 'Assign', retired: 'Recycled' };
const display = (key, value) => (key === 'assign' || key === 'retired' ? (value ? 'Yes' : 'No') : value);

// [name, comment, assign, createdAt]
const LIST = [
  ['Admin', 'Built-in administrators: full access to Egora, including Administration.', true, '2025-11-03T09:00:00'],
  ['Treasury Head', 'Head of treasury — oversight of every desk and approval of limits.', true, '2025-11-04T10:15:00'],
  ['Trader', 'Front-office traders who book and amend deals.', true, '2025-11-04T10:40:00'],
  ['Treasury Dealer', 'Dealers on the FX and money-market desks.', true, '2025-11-05T08:30:00'],
  ['Sales-Person', 'Sales desk — captures client deals and quotes.', true, '2025-11-05T09:05:00'],
  ['Back Office', 'Confirmations, settlements and reconciliations.', true, '2025-11-06T11:20:00'],
  ['Middle Office', 'Trade validation, P&L and limit monitoring.', true, '2025-11-06T11:45:00'],
  ['Risk Manager', 'Market and credit risk oversight.', true, '2025-11-07T09:10:00'],
  ['Auditor', 'Internal audit team, read-only.', false, '2025-11-07T13:00:00'],
  ['Compliance Officer', 'Regulatory reporting and conduct reviews.', true, '2025-11-08T08:50:00'],
  ['Operations', 'Day-to-day operations and batch jobs.', true, '2025-11-10T10:00:00'],
  ['Settlements', 'Payment and securities settlement.', true, '2025-11-10T10:30:00'],
  ['Finance', 'General ledger, accruals and month-end.', true, '2025-11-11T09:25:00'],
  ['Static Data Maintainer', 'Maintains reference data: accounts, entities, calendars, currencies.', true, '2025-11-12T14:05:00'],
  ['Report Viewer', 'Can open and download reports only.', false, '2025-11-13T09:40:00'],
  ['Credit Officer', 'Counterparty credit approvals and limits.', true, '2025-11-14T10:10:00'],
  ['IT Support', 'First-line support — read access to help users.', false, '2025-11-17T08:00:00'],
  ['Product Controller', 'Product set-up and valuation control.', true, '2025-11-18T09:30:00'],
  ['Relationship Manager', 'Client relationships and client-level reporting.', true, '2025-11-19T11:15:00'],
  ['Approver', 'Second pair of eyes for maker–checker approvals.', true, '2025-11-20T10:45:00'],
  ['Market Risk Analyst', 'Market risk measures and limit breaches.', true, '2025-11-21T09:00:00'],
  ['Read Only', 'View-only access across the application.', false, '2026-01-09T12:00:00'],
];

const SEED = LIST.map(([name, comment, assign, createdAt], i) => {
  const id = `SR-${String(i + 1).padStart(4, '0')}`;
  const updatedAt = i % 4 === 0 ? '2026-09-14T15:22:00' : createdAt;
  return {
    id,
    name,
    comment,
    assign,
    builtIn: id === ADMIN_ROLE_ID,
    retired: false,
    version: i % 4 === 0 ? 2 : 1,
    status: 'Active',
    pending: null,
    createdAt,
    updatedAt,
    activity: seedActivity({ createdBy: 'Sarah Ojomo', createdAt, approvedBy: 'Omotoyosi Iodeyeyiwa', approvedAt: createdAt.replace(/T\d\d/, 'T16') }),
  };
});

// a change another administrator submitted, so approvals can be tried in the prototype
SEED[14] = {
  ...SEED[14],
  status: 'Pending approval',
  pending: {
    type: 'edit',
    by: 'Sarah Ojomo',
    at: '2026-10-20T14:10:00',
    values: { name: 'Report Viewer', comment: 'Can open, schedule and download reports.' },
    changes: [{ field: 'Comment', from: 'Can open and download reports only.', to: 'Can open, schedule and download reports.' }],
    previousStatus: 'Active',
  },
  activity: [{ id: 'p1', action: 'Edited and submitted for approval', by: 'Sarah Ojomo', at: '2026-10-20T14:10:00', changes: [{ field: 'Comment', from: 'Can open and download reports only.', to: 'Can open, schedule and download reports.' }] }, ...SEED[14].activity],
};

export const rolesStore = createApprovalStore({ seed: SEED, fields: ROLE_FIELDS, display, newId: (all) => `SR-${String(Math.max(0, ...all.map((r) => Number(String(r.id).split('-')[1]) || 0)) + 1).padStart(4, '0')}`, audit: { object: 'Role' } });

export const useSystemRoles = rolesStore.use;
export const findRole = (id) => rolesStore.get(id);
// saved roles that are still in use (recycled ones are kept for audit but hidden)
export const liveRoles = () => rolesStore.getAll().filter((r) => !r.retired);
export const roleName = (id) => findRole(id)?.name ?? id;

// Approve / reject from the banner: an approved change moves the version on
export const rolesApproval = {
  approve(id) {
    rolesStore.approve(id);
    rolesStore.amend(id, (r) => ({ ...r, version: (r.version ?? 1) + 1 }));
  },
  reject: (id, reason) => rolesStore.reject(id, reason),
};

const NAME_RE = /^[A-Za-z0-9 _-]+$/;

/**
 * Role name rule: 3–`max` characters; letters, numbers, spaces, hyphens, underscores; unique (case-insensitive)
 * among live roles and `otherNames` (e.g. roles staged but not saved yet). `exceptId` is the role being edited.
 */
export function roleNameError(name, { exceptId, otherNames = [], max = 50 } = {}) {
  const n = name.trim();
  if (!n) return 'Enter a role name.';
  if (n.length < 3 || n.length > max) return `Use 3 to ${max} characters.`;
  if (!NAME_RE.test(n)) return 'Use letters, numbers, spaces, hyphens and underscores only.';
  const taken = liveRoles().some((r) => r.id !== exceptId && r.name.trim().toLowerCase() === n.toLowerCase()) || otherNames.some((o) => o.trim().toLowerCase() === n.toLowerCase());
  if (taken) return `A role named “${n}” already exists.`;
  return null;
}

export const commentError = (comment) => (comment.length > 255 ? 'Keep the comment to 255 characters or fewer.' : null);
