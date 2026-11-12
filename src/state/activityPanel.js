import { useSyncExternalStore } from 'react';

/*
 * The Activity side panel on view pages: whether it's open (one setting for the whole app, so it stays open
 * while moving between records), and the comments and emails added from it, kept per record (by page path)
 * for the current page load.
 */

let open = false;
let entries = {}; // path → [{ id, kind: 'comment' | 'email', by, at, text?, to?, subject?, body? }]
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useActivityOpen = () => useSyncExternalStore(subscribe, () => open);
export function setActivityOpen(v) {
  if (open === v) return;
  open = v;
  emit();
}

// how many records on screen have an activity (the page header shows the activity icon while there's one)
let mounted = 0;
export const useHasActivity = () => useSyncExternalStore(subscribe, () => mounted > 0);
export const hasActivity = () => mounted > 0;
export function registerActivity() {
  mounted += 1;
  emit();
  return () => {
    mounted -= 1;
    emit();
    // left the record (or swapped it for a form in place): once nothing on screen has an activity, close the panel
    setTimeout(() => mounted === 0 && setActivityOpen(false), 0);
  };
}

// new entries waiting on a feed (a red count on the activity icon), cleared once its panel has been opened
let badge = 0;
const seen = new Set();
export const useActivityBadge = () => useSyncExternalStore(subscribe, () => badge);
export const isActivitySeen = (path) => seen.has(path);
export function setActivityBadge(path, count) {
  const next = path && !seen.has(path) ? count : 0;
  if (badge === next) return;
  badge = next;
  emit();
}
export function markActivitySeen(path) {
  seen.add(path);
  setActivityBadge(path, 0);
}

const NONE = [];
export const useActivityEntries = (path) => useSyncExternalStore(subscribe, () => entries[path] ?? NONE);
export function addActivityEntry(path, entry) {
  entries = { ...entries, [path]: [...(entries[path] ?? []), { id: `u${Date.now()}`, at: new Date().toISOString(), ...entry }] };
  emit();
}
