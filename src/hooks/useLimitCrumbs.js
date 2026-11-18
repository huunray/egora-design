import { useLocation } from 'react-router-dom';
import { LIMIT_BASE, LIMIT_SECTIONS, limitSectionAt } from '../config/limits.js';
import { useLimits } from '../data/limits.js';

/**
 * Breadcrumbs for Configuration › Limits pages: returns [{ label, to? }] (last item = current page) or null.
 * e.g. Home › Configuration › Limits › Limit Definitions › LIM-000311, and … › Limit Monitoring
 */
export default function useLimitCrumbs() {
  const { pathname } = useLocation();
  const limits = useLimits(); // a limit's name changes when an edit is approved
  const section = limitSectionAt(pathname);
  if (!section) return null;

  const trail = [{ label: 'Home', to: '/home' }, { label: 'Configuration' }, { label: 'Limits', to: LIMIT_BASE }];
  if (section.seg) return [...trail, { label: section.label }];
  const id = decodeURIComponent(pathname.slice(LIMIT_BASE.length + 1).split('/')[0] ?? '');
  if (!id) return [...trail, { label: LIMIT_SECTIONS[0].label }];
  const record = limits.find((r) => r.id === id);
  return [...trail, { label: LIMIT_SECTIONS[0].label, to: LIMIT_BASE }, { label: id === 'new' ? 'New' : record ? record.id : 'Not found' }];
}
