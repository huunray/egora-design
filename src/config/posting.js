// Posting (Posting Module Build Spec, 14 Dec 2026): its own sidebar module since 15 Dec 2026, five pages.
// Events opens first. Badges: what waits for approval; Exceptions in red, what is open.
import { POSTING_BASE } from '../data/posting/reference.js';

export const POSTING_SECTIONS = [
  { seg: 'events', label: 'Events', singular: 'Event' },
  { seg: 'rules', label: 'Posting rules', singular: 'Posting rule' },
  { seg: 'journals', label: 'Journals', singular: 'Journal' },
  { seg: 'handoff', label: 'GL hand-off', singular: 'Batch' },
  { seg: 'exceptions', label: 'Exceptions', singular: 'Exception' },
].map((s) => ({ ...s, tab: `posting-${s.seg}`, to: `${POSTING_BASE}/${s.seg}` }));

export const postingSectionAt = (pathname) => {
  if (!pathname.startsWith(`${POSTING_BASE}/`)) return null;
  const seg = pathname.slice(POSTING_BASE.length + 1).split('/')[0];
  return POSTING_SECTIONS.find((s) => s.seg === seg) ?? null;
};

export { POSTING_BASE };
