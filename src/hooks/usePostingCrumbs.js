import { useLocation } from 'react-router-dom';
import { postingSectionAt, POSTING_BASE } from '../config/posting.js';
import { usePosting } from '../data/posting/store.js';
import { findLogEvent } from '../data/posting/eventLog.js';
import { findBatch as findGlBatch, findJnl } from '../data/posting/journals.js';

// Home › Posting › <sub-module> › <record>. Returns null outside Posting.
export default function usePostingCrumbs() {
  const { pathname } = useLocation();
  const s = usePosting();
  const section = postingSectionAt(pathname);
  if (!section) return null;
  const trail = [{ label: 'Home', to: '/home' }, { label: 'Posting', to: `${POSTING_BASE}/overview` }];
  const rest = decodeURIComponent(pathname.slice(section.to.length + 1)).split('/').filter(Boolean);
  if (!rest.length) return [...trail, { label: section.label }];
  const list = { label: section.label, to: section.to };
  const id = rest[0];
  let label = id;
  if (id === 'new') label = { events: 'New event', rules: 'New posting rule', journals: 'New manual journal', log: 'Post an event' }[section.seg] ?? 'New';
  else if (section.seg === 'log') label = findLogEvent(id) ? id : 'Not found';
  else if (section.seg === 'events') label = s.events.find((e) => e.key === id)?.label ?? 'Not found';
  else if (section.seg === 'rules') label = s.rules.some((r) => r.id === id) ? id : 'Not found';
  else if (section.seg === 'journals') label = findJnl(id) || s.journals.some((j) => j.id === id) ? id : 'Not found';
  else if (section.seg === 'handoff') label = findGlBatch(id) ? id : 'Not found';
  return [...trail, list, { label }];
}
