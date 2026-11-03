import { useSyncExternalStore } from 'react';

/*
 * Which version of the app is showing. Version 1 is the original layout; Version 1.1 is the same layout
 * with less text, tighter spacing and a clearer hierarchy (the landing-page review notes); Version 2 puts the Static Data
 * categories in the sidebar as a dropdown, shows each category's tables as top tabs, and tightens every
 * screen. Switched from the avatar menu → Versions. It lasts for the current page load only: a reload
 * always starts on Version 1.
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
