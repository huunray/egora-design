import { useSyncExternalStore } from 'react';
import { ADMIN_ROLE_ID, FOUR_EYES_ENABLED } from './adminAccess.js';
import { commentError, findRole, liveRoles, roleNameError, rolesApproval, rolesStore } from './systemRoles.js';
import { findUser, liveUsers, usersApproval, usersStore, usersWithRole } from './users.js';
import { authorityRecordFor, grantChanges, roleAuthoritiesApproval, roleAuthoritiesStore } from './roleAuthorities.js';
import { POLICY_ID, policiesApproval, policiesStore, validatePolicies } from './policies.js';
import { approvedPolicies } from './policies.js';

/*
 * The two-step save used across Administration. Every form's own Save only STAGES a change here; nothing takes
 * effect. "Save all" then (1) validates every staged change together, (2) conflict-checks each one against the
 * saved record's version, (3) applies all of them or none — in the order roles → users → role authorities →
 * policies, so a copied role exists before its authorities are written. With four-eyes on, applying means
 * submitting for approval (records show Pending approval until a different administrator approves).
 *
 * A change: { id: 'STG-n', kind: role|user|roleAuthorities|policies, action, targetId, data, baseVersion, at }
 *   role:            create | edit | recycle
 *   user:            create | edit | activate | deactivate | block | reset | recycle
 *   roleAuthorities: configure (targetId = role id, or a staged role's id)
 *   policies:        edit
 * There is at most one staged change per record; staging again merges into it. A record that is itself a staged
 * create (id STG-n) is edited by updating that create.
 */

const ORDER = ['role', 'user', 'roleAuthorities', 'policies'];

let changes = [];
let seq = 0;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const set = (next) => {
  changes = next;
  emit();
};
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));

export const useStaged = () => useSyncExternalStore(subscribe, () => changes);
export const stagedChanges = () => changes;
export const isStagedId = (id) => String(id).startsWith('STG-');
export const stagedFor = (kind, targetId) => changes.find((c) => c.kind === kind && c.targetId === targetId);
const stagedCreate = (id) => changes.find((c) => c.id === id && c.action === 'create');

/* ---------- views: saved records with staged changes laid over them ---------- */

const virtualRole = (c) => ({
  id: c.id,
  name: c.data.name,
  comment: c.data.comment ?? '',
  assign: c.data.assign ?? false,
  builtIn: false,
  retired: false,
  version: 0,
  status: 'Staged',
  pending: null,
  createdAt: c.at,
  updatedAt: c.at,
  activity: [],
  staged: true,
  copyOf: c.data.copyOf ?? null,
});

const virtualUser = (c) => ({ ...c.data, id: c.id, status: 'Staged', pending: null, createdAt: c.at, updatedAt: c.at, activity: [], staged: true });

const overlay = (rec, kind) => {
  const c = stagedFor(kind, rec.id);
  if (!c || c.action === 'recycle') return rec;
  const { resetPassword, ...data } = c.data;
  return { ...rec, ...data };
};

export const rolesView = () => [...changes.filter((c) => c.kind === 'role' && c.action === 'create').map(virtualRole), ...liveRoles().map((r) => overlay(r, 'role'))];
export const findRoleView = (id) => rolesView().find((r) => r.id === id);
export const usersView = () => [...changes.filter((c) => c.kind === 'user' && c.action === 'create').map(virtualUser), ...liveUsers().map((u) => overlay(u, 'user'))];
export const findUserView = (id) => usersView().find((u) => u.id === id);

// grants as staged (or approved when nothing is staged) — for Configure Authorities
export const stagedGrantsFor = (roleId) => stagedFor('roleAuthorities', roleId)?.data.grants ?? authorityRecordFor(roleId)?.grants ?? [];

/* ---------- statuses shown in tables and on records ---------- */

export function roleStatus(role) {
  if (role.staged) return 'Staged';
  const c = stagedFor('role', role.id);
  if (c?.action === 'recycle') return 'Staged for removal';
  if (c || stagedFor('roleAuthorities', role.id)) return 'Staged';
  if (role.status === 'Pending approval' || authorityRecordFor(role.id)?.status === 'Pending approval') return 'Pending approval';
  if (role.status === 'Rejected') return 'Rejected';
  if (role.retired) return 'Retired';
  return 'Active';
}

export function userStatus(user) {
  if (user.staged) return 'Staged';
  const c = stagedFor('user', user.id);
  if (c?.action === 'recycle') return 'Staged for retirement';
  if (c) return 'Staged';
  if (user.status === 'Pending approval') return 'Pending approval';
  if (user.status === 'Rejected') return 'Rejected';
  if (user.retired) return 'Retired';
  return user.state;
}

/* ---------- labels shown in the staged bar ---------- */

const roleNameOf = (id) => (isStagedId(id) ? stagedCreate(id)?.data.name : findRole(id)?.name) ?? id;
const usernameOf = (id) => (isStagedId(id) ? stagedCreate(id)?.data.username : findUser(id)?.username) ?? id;

export function labelOf(c) {
  if (c.kind === 'role') {
    const name = c.data.name ?? roleNameOf(c.targetId);
    if (c.action === 'create') return c.data.copyOf ? `Create role “${name}” (copy of “${roleNameOf(c.data.copyOf)}”)` : `Create role “${name}”`;
    if (c.action === 'recycle') return `Recycle role “${roleNameOf(c.targetId)}”`;
    return `Edit role “${name}”`;
  }
  if (c.kind === 'user') {
    const u = c.action === 'create' ? c.data.username : usernameOf(c.targetId);
    return {
      create: `Add user ${u}`,
      edit: `Edit user ${u}`,
      activate: `Activate user ${u}`,
      deactivate: `Deactivate user ${u}`,
      block: `Block user ${u}`,
      reset: `Reset user account ${u}${c.data.resetPassword ? ' (new password)' : ''}`,
      recycle: `Recycle user ${u}`,
    }[c.action];
  }
  if (c.kind === 'roleAuthorities') return `Configure authorities for “${roleNameOf(c.targetId)}”`;
  return 'Change the policies';
}

/* ---------- staging ---------- */

const baseVersionOf = (kind, targetId) => {
  if (!targetId || isStagedId(targetId)) return null;
  if (kind === 'role') return findRole(targetId)?.version ?? null;
  if (kind === 'user') return findUser(targetId)?.version ?? null;
  if (kind === 'roleAuthorities') return authorityRecordFor(targetId)?.version ?? 0;
  return policiesStore.get(POLICY_ID).version;
};

/** Stages a change (or merges it into the record's existing staged change). Returns the staged change. */
export function stage({ kind, action, targetId = null, data = {} }) {
  const at = new Date().toISOString();
  // editing a record that is itself a staged create just updates the create
  if (targetId && isStagedId(targetId) && (kind === 'role' || kind === 'user')) {
    const create = stagedCreate(targetId);
    if (action === 'recycle') {
      unstage(targetId);
      return create;
    }
    const next = { ...create, data: { ...create.data, ...data }, at };
    set(changes.map((c) => (c.id === targetId ? next : c)));
    return next;
  }
  const existing = targetId ? stagedFor(kind, targetId) : null;
  if (existing) {
    const next = { ...existing, action: action === 'edit' && existing.action !== 'recycle' ? (existing.action === 'reset' || existing.action === 'block' ? existing.action : action) : action, data: { ...existing.data, ...data }, at };
    set(changes.map((c) => (c.id === existing.id ? next : c)));
    return next;
  }
  const next = { id: `STG-${++seq}`, kind, action, targetId, data, baseVersion: baseVersionOf(kind, targetId), at };
  set([...changes, next]);
  return next;
}

// Undo one staged change (a staged role takes its staged authorities with it)
export function unstage(id) {
  set(changes.filter((c) => c.id !== id && !(c.kind === 'roleAuthorities' && c.targetId === id)));
}

export const discardAll = () => set([]);

/* ---------- Save all ---------- */

const recordNameOf = (c) => (c.kind === 'role' || c.kind === 'roleAuthorities' ? `“${roleNameOf(c.targetId)}”` : c.kind === 'user' ? usernameOf(c.targetId) : 'The policies');
const conflictMessage = (c) => `${recordNameOf(c)} ${c.kind === 'policies' ? 'were' : 'was'} changed by another administrator after you started editing ${c.kind === 'policies' ? 'them' : 'it'}. Your changes were not saved. Reload and try again.`;

function problemsOf(c) {
  const out = [];
  const others = changes.filter((x) => x.id !== c.id);
  if (c.kind === 'role') {
    if (c.action === 'recycle') {
      const role = findRole(c.targetId);
      if (role?.builtIn) out.push(`The built-in Admin role can’t be recycled.`);
      const holders = usersWithRole(c.targetId);
      if (holders.length) out.push(`“${role?.name}” can’t be recycled while users hold it (${holders.map((u) => u.username).join(', ')}). Move them first in Users.`);
    } else {
      const stagedNames = others.filter((x) => x.kind === 'role' && x.action !== 'recycle' && x.data.name).map((x) => x.data.name);
      const err = roleNameError(c.data.name ?? findRole(c.targetId)?.name ?? '', { exceptId: c.targetId, otherNames: stagedNames, max: c.data.copyOf ? 60 : 50 }) || commentError(c.data.comment ?? '');
      if (err) out.push(`${labelOf(c)}: ${err}`);
    }
  }
  if (c.kind === 'user') {
    const u = c.action === 'create' ? c.data : { ...findUser(c.targetId), ...c.data };
    const clash = (field) =>
      liveUsers().some((x) => x.id !== c.targetId && String(x[field]).toLowerCase() === String(u[field]).toLowerCase()) ||
      others.some((x) => x.kind === 'user' && String(x.data[field] ?? '').toLowerCase() === String(u[field]).toLowerCase());
    if (c.action === 'create' && (clash('username') || usersStore.getAll().some((x) => x.retired && x.username === u.username))) out.push(`${labelOf(c)}: the username is taken.`);
    if (u.email && clash('email')) out.push(`${labelOf(c)}: another user already has this email address.`);
    if (u.roleIds?.some((id) => !findRole(id) || findRole(id).retired)) out.push(`${labelOf(c)}: one of the roles no longer exists.`);
    if (approvedPolicies().enforceIpByUser && (c.action === 'create' || c.action === 'edit') && !u.ipAddress) out.push(`${labelOf(c)}: an IP address is required (Enforce IP address by user is on).`);
  }
  if (c.kind === 'roleAuthorities') {
    const ok = isStagedId(c.targetId) ? Boolean(stagedCreate(c.targetId)) : Boolean(findRole(c.targetId) && !findRole(c.targetId).retired);
    if (!ok) out.push(`${labelOf(c)}: the role no longer exists.`);
  }
  if (c.kind === 'policies') {
    const errors = validatePolicies(c.data);
    if (Object.keys(errors).length) out.push(`Policies: ${Object.values(errors)[0]}`);
  }
  // conflict check against the version the change was based on
  if (c.targetId && !isStagedId(c.targetId)) {
    const rec = c.kind === 'role' ? findRole(c.targetId) : c.kind === 'user' ? findUser(c.targetId) : c.kind === 'roleAuthorities' ? authorityRecordFor(c.targetId) : policiesStore.get(POLICY_ID);
    if (c.kind !== 'roleAuthorities' && !rec) out.push(`${labelOf(c)}: the record no longer exists.`);
    else if (rec?.pending || (rec?.version ?? 0) !== (c.baseVersion ?? 0)) out.push(conflictMessage(c));
  }
  return out;
}

// A staged create keeps its STG id only until Save all; pages use this to follow the record to its saved id
const savedIds = new Map();
export const savedIdOf = (stagedId) => savedIds.get(stagedId) ?? null;

/** Validates everything, conflict-checks, then applies all or none. → { ok, count?, errors? } */
export function saveAll() {
  const errors = changes.flatMap(problemsOf);
  if (errors.length) return { ok: false, errors };

  const ids = {}; // staged id → saved id
  const submitted = [];
  const sorted = [...changes].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  for (const c of sorted) {
    const { resetPassword, ...data } = c.data;
    if (c.kind === 'role') {
      if (c.action === 'create') {
        const rec = rolesStore.submitCreate({ name: data.name.trim(), comment: (data.comment ?? '').trim(), assign: data.assign ?? false, builtIn: false, retired: false, version: 1 });
        ids[c.id] = rec.id;
        savedIds.set(c.id, rec.id);
        submitted.push([rolesApproval, rec.id]);
      } else if (c.action === 'recycle') {
        rolesStore.submitDeactivate(c.targetId, { retired: true });
        submitted.push([rolesApproval, c.targetId]);
      } else {
        rolesStore.submitEdit(c.targetId, { name: data.name.trim(), comment: (data.comment ?? '').trim() });
        submitted.push([rolesApproval, c.targetId]);
      }
    }
    if (c.kind === 'user') {
      if (c.action === 'create') {
        const rec = usersStore.submitCreate(data);
        ids[c.id] = rec.id;
        savedIds.set(c.id, rec.id);
        submitted.push([usersApproval, rec.id]);
      } else if (c.action === 'recycle') {
        usersStore.submitDeactivate(c.targetId, { retired: true });
        submitted.push([usersApproval, c.targetId]);
      } else {
        usersStore.submitEdit(c.targetId, c.action === 'reset' ? { ...data, resetPassword: Boolean(resetPassword) } : data);
        submitted.push([usersApproval, c.targetId]);
      }
    }
    if (c.kind === 'roleAuthorities') {
      const roleId = ids[c.targetId] ?? c.targetId;
      const rec = authorityRecordFor(roleId);
      if (rec) {
        roleAuthoritiesStore.submitEdit(rec.id, { grants: data.grants });
        roleAuthoritiesStore.amend(rec.id, (r) => ({ ...r, pending: { ...r.pending, changes: grantChanges(rec.grants, data.grants) } }));
        submitted.push([roleAuthoritiesApproval, rec.id]);
      } else {
        const created = roleAuthoritiesStore.submitCreate({ roleId, grants: data.grants, wildcards: data.wildcards ?? [], functions: data.functions ?? [], version: 1 });
        submitted.push([roleAuthoritiesApproval, created.id]);
      }
    }
    if (c.kind === 'policies') {
      policiesStore.submitEdit(POLICY_ID, data);
      submitted.push([policiesApproval, POLICY_ID]);
    }
  }
  // without four-eyes the changes take effect straight away
  if (!FOUR_EYES_ENABLED) submitted.forEach(([approval, id]) => approval.approve(id));
  const count = changes.length;
  set([]);
  return { ok: true, count };
}

// Recycle / Save-as-New guards shared by pages
export const roleRecycleBlock = (role) => {
  if (role.builtIn || role.id === ADMIN_ROLE_ID) return 'The built-in Admin role can’t be recycled.';
  const holders = usersWithRole(role.id);
  if (holders.length) return `Users hold this role (${holders.map((u) => u.username).join(', ')}). Move them first in Users.`;
  return null;
};
