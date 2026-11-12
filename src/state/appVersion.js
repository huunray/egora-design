import { useSyncExternalStore } from 'react';

/*
 * The app runs on Version 1 only; there is no version switch (the avatar menu's Versions entry was removed).
 * The Version 1.1 / Version 2 code paths stay behind this store but are never selected.
 */
export const VERSIONS = [
  { id: 'v1', label: 'Version 1' },
  { id: 'v11', label: 'Version 1.1' },
  { id: 'v2', label: 'Version 2' },
];

// earlier builds remembered the choice; clear it so nothing stale is left behind
try {
  window.localStorage.removeItem('egora.appVersion');
} catch {
  /* storage unavailable — nothing to clear */
}

let current = 'v1';
const listeners = new Set();

export function setAppVersion(id) {
  current = id;
  listeners.forEach((l) => l());
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useAppVersion = () => useSyncExternalStore(subscribe, () => current);
