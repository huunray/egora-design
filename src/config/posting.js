// Posting (Posting Module Build Spec, 14 Dec 2026): its own sidebar module since 15 Dec 2026, five pages.
// Overview opens first since 22 Dec 2026 (Overview · Event log before Journals). Badges: what waits for approval; Exceptions in red, what is open.
import { POSTING_BASE } from '../data/posting/reference.js';

export const POSTING_SECTIONS = [
  { seg: 'overview', label: 'Overview', singular: 'Overview' }, // 22 Dec 2026
  { seg: 'log', label: 'Event log', singular: 'Event' }, // 22 Dec 2026: events received; Post an event lives here
  { seg: 'events', label: 'Events', singular: 'Event', hidden: true }, // off the Posting menu 21 Dec 2026
  { seg: 'rules', label: 'Posting rules', singular: 'Posting rule', hidden: true }, // off the Posting menu 24 Dec 2026: Configuration › Accounting has Posting Rules (pages kept for journal/exception links)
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
