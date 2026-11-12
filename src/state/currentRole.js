import { useSyncExternalStore } from 'react';
import { ADMIN_ROLE_ID } from '../data/adminAccess.js';

/*
 * The role the signed-in user is working as, picked from the avatar menu › Roles (the roles come from
 * Administration › Roles). Home › Dashboard shows the dashboards assigned to this role. Remembered in
 * localStorage (`egora.role`); starts on Admin.
 */
const KEY = 'egora.role';

let current = ADMIN_ROLE_ID;
try {
  current = window.localStorage.getItem(KEY) || ADMIN_ROLE_ID;
} catch {
  /* storage unavailable — start on Admin */
}

const listeners = new Set();

export function setCurrentRole(id) {
  current = id;
  try {
    window.localStorage.setItem(KEY, id);
  } catch {
    /* storage unavailable — the choice lasts for this page load */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useCurrentRole = () => useSyncExternalStore(subscribe, () => current);
export const currentRoleId = () => current;

// only Admin creates and edits dashboards (and sees every one of them)
export const useIsAdmin = () => useCurrentRole() === ADMIN_ROLE_ID;
