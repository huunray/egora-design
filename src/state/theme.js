import { useSyncExternalStore } from 'react';

/*
 * Light or dark theme. Toggled from the avatar menu (Dark theme / Light theme), and remembered on this browser
 * so a reload opens in the same theme. The choice is written to <html data-theme>, which styles/dark.css keys off.
 */

const KEY = 'egora.theme';

let current = 'light';
try {
  if (window.localStorage.getItem(KEY) === 'dark') current = 'dark';
} catch {
  /* storage unavailable — start on light */
}

const apply = () => {
  document.documentElement.dataset.theme = current;
};
apply();

const listeners = new Set();

export function setTheme(id) {
  current = id;
  apply();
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

export const useTheme = () => useSyncExternalStore(subscribe, () => current);
