import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from './mockData.js';
import { recordChange } from './auditTrail.js';

/*
 * In-memory record store with maker-checker approval, shared by every static-data module that
 * needs it. Creates, edits and deactivations are submitted as `pending`; a different user
 * approves (applies) or rejects (discards) them. Each record keeps an `activity` history.
 *
 * Options
 *   seed           initial records (each with id, status, pending, activity, createdAt, updatedAt)
 *   fields         { key: 'Human label' } — the fields compared when describing a change
 *   display        (key, value) → string, for showing values in change history
 *   resolveStatus  (record, previousStatus) → status after an approved create/edit
 *   approvalChanges (record) → [{ field, from, to }] shown on the "Approved" entry (e.g. a version bump)
 *   audit          { object: 'Country', id?(record), name?(record) } — approved changes are written to the audit log
 */
export function createApprovalStore({ seed, fields, display = (_, v) => v, resolveStatus = (_, prev) => prev ?? 'Active', approvalChanges, audit, newId }) {
  let state = seed;
  let seq = 1000;
  const nextId = () => (newId ? newId(state) : `n${++seq}`);
  let activitySeq = 1000;
  const listeners = new Set();

  const set = (next) => {
    state = next;
    listeners.forEach((l) => l());
  };
  const now = () => new Date().toISOString();
  const log = (action, extra = {}) => ({ id: `a${++activitySeq}`, action, by: CURRENT_USER.name, at: now(), ...extra });
  const patch = (id, fn) => set(state.map((r) => (r.id === id ? fn(r) : r)));
  const show = (key, value) => {
    const out = display(key, value);
    return out === '' || out == null ? '—' : String(out);
  };

  // [{ field, from, to }] for every tracked field that differs
  const diff = (before, after) =>
    Object.keys(fields)
      .filter((k) => k in after && JSON.stringify(before[k]) !== JSON.stringify(after[k]))
      .map((k) => ({ field: fields[k], from: show(k, before[k]), to: show(k, after[k]) }));

  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  return {
    diff,
    getAll: () => state,
    get: (id) => state.find((r) => r.id === id),
    find: (predicate) => state.find(predicate),
    use: () => useSyncExternalStore(subscribe, () => state),

    submitCreate(data, extra = {}) {
      const item = {
        ...data,
        ...extra,
        id: nextId(),
        status: 'Pending approval',
        pending: { type: 'create', by: CURRENT_USER.name, at: now() },
        createdAt: now(),
        updatedAt: now(),
        activity: [log('Created and submitted for approval')],
      };
      set([item, ...state]);
      return item;
    },

    // A record that arrives already live (e.g. pulled from core banking): no approval, still logged
    insert(data, extra = {}, action = 'Imported') {
      const item = { ...data, ...extra, id: nextId(), status: data.status ?? 'Active', pending: null, createdAt: now(), updatedAt: now(), activity: [log(action)] };
      set([item, ...state]);
      return item;
    },

    // Rejected new records are fixed and resubmitted in place; live records hold the change until approved.
    submitEdit(id, values) {
      patch(id, (r) => {
        const changes = diff(r, values);
        if (r.status === 'Rejected') {
          return {
            ...r,
            ...values,
            status: 'Pending approval',
            pending: { type: 'create', by: CURRENT_USER.name, at: now() },
            updatedAt: now(),
            activity: [log('Edited and resubmitted for approval', { changes }), ...r.activity],
          };
        }
        return {
          ...r,
          status: 'Pending approval',
          pending: { type: 'edit', by: CURRENT_USER.name, at: now(), values, changes, previousStatus: r.status },
          activity: [log('Edited and submitted for approval', { changes }), ...r.activity],
        };
      });
    },

    // `values` are applied when the deactivation is approved (e.g. { effectiveTo } or { active: false })
    submitDeactivate(id, values = {}, note) {
      patch(id, (r) => ({
        ...r,
        status: 'Pending approval',
        pending: { type: 'deactivate', by: CURRENT_USER.name, at: now(), values, previousStatus: r.status },
        activity: [log(values.retired === true ? 'Recycle submitted for approval' : 'Deactivation submitted for approval', { changes: diff(r, values), note }), ...r.activity],
      }));
    },

    approve(id) {
      const before = state.find((r) => r.id === id);
      if (audit && before?.pending) {
        const { pending } = before;
        recordChange({
          objectType: audit.object,
          objectId: audit.id ? audit.id(before) : before.id,
          name: audit.name ? audit.name(before) : (before.name ?? before.shortName ?? before.code ?? before.id),
          user: pending.by,
          created: pending.type === 'create',
          changes: pending.type === 'edit' ? (pending.changes ?? diff(before, pending.values)) : pending.type === 'deactivate' ? diff(before, pending.values) : [],
        });
      }
      patch(id, (r) => {
        const { pending } = r;
        const changes = approvalChanges?.(r);
        const base = { ...r, pending: null, updatedAt: now(), activity: [log('Approved', changes ? { changes } : {}), ...r.activity] };
        if (pending.type === 'deactivate') return { ...base, ...pending.values, status: 'Inactive' };
        if (pending.type === 'edit') {
          const next = { ...base, ...pending.values };
          return { ...next, status: resolveStatus(next, pending.previousStatus) };
        }
        return { ...base, status: resolveStatus(base) };
      });
    },

    reject(id, reason) {
      patch(id, (r) => ({
        ...r,
        status: r.pending.type === 'create' ? 'Rejected' : r.pending.previousStatus,
        pending: null,
        updatedAt: now(),
        activity: [log('Rejected', { note: reason }), ...r.activity],
      }));
    },

    remove(id) {
      set(state.filter((r) => r.id !== id));
    },

    // Direct change (no approval) that is still logged: patch(record) → record, plus an activity entry.
    amend(id, patch, { action, changes, note } = {}) {
      set(
        state.map((r) => {
          if (r.id !== id) return r;
          const next = patch(r);
          return action ? { ...next, updatedAt: now(), activity: [log(action, { changes, note }), ...r.activity] } : next;
        })
      );
    },
  };
}

// Builds the standard activity history for a seeded record.
export const seedActivity = ({ createdBy, createdAt, approvedBy, approvedAt }) => [
  { id: 's1', action: 'Approved', by: approvedBy, at: approvedAt },
  { id: 's0', action: 'Created and submitted for approval', by: createdBy, at: createdAt },
];

// A record is usable on new records if it's Active, or live with a change still waiting for approval.
export const isLive = (r) => r.status === 'Active' || (r.status === 'Pending approval' && r.pending?.type !== 'create' && r.pending?.previousStatus === 'Active');
