import { useLocation } from 'react-router-dom';
import { CAL_BASE, calPath, calSectionAt } from '../data/calendars/config.js';

// Home › Configuration › Calendars › <sub-menu> › <page>. Returns null outside Calendars.
export default function useFoCalendarCrumbs() {
  const { pathname, search } = useLocation();
  if (pathname !== CAL_BASE && !pathname.startsWith(`${CAL_BASE}/`)) return null;
  const home = { label: 'Home', to: '/home' };
  const [a, b, c, d] = pathname.slice(CAL_BASE.length + 1).split('/').filter(Boolean).map(decodeURIComponent);
  if (a === 'approvals') return [home, { label: 'My Work', to: '/home' }, { label: b }];
  const base = [home, { label: 'Configuration' }, { label: 'Calendars', to: CAL_BASE }];
  const section = calSectionAt(pathname);
  if (!section) return [...base, { label: 'Not found' }];
  if (!a || (a === section.seg && !b)) return [...base, { label: section.label }];
  const list = [...base, { label: section.label, to: section.to }];
  if (a === 'add') return [...list, { label: 'Add Calendar' }];
  if (a === 'view') {
    if (!c) return [...list, { label: b }];
    const rec = [...list, { label: b, to: calPath.view(b) }];
    if (c === 'rules') return [...rec, { label: d === 'add' ? 'Add Rule' : search.includes('end=1') ? 'End Rule' : 'Edit Rule' }];
    return [...rec, { label: { edit: 'Edit', retire: 'Retire', load: 'Load Holidays' }[c] ?? 'Not found' }];
  }
  const last = {
    holidays: { name: { declare: 'Declare', import: 'Import from Feed', confirm: 'Confirm', withdraw: 'Withdraw' }[c ?? b] },
    'cut-offs': { name: { add: 'Add Cut-off', change: 'Change Time', override: 'One-day Override' }[c ?? b] },
    places: { name: { add: 'Add Place', change: 'Change Calendar' }[c ?? b] },
    periods: { name: 'Lock Period' },
    policies: { name: 'Change Policy' },
  }[a];
  return [...list, { label: last?.name ?? 'Not found' }];
}
