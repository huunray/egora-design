import { useLocation } from 'react-router-dom';
import { LIMIT_BASE } from '../config/marketRisk.js';
import { limitModuleOf, useAllLimits } from '../data/limits.js';

/**
 * Breadcrumbs for Configuration › Limits pages: returns [{ label, to? }] (last item = current page) or null.
 * e.g. Home › Configuration › Limits › Country › Nigeria, and … › Country › New
 */
export default function useLimitCrumbs() {
  const { pathname } = useLocation();
  useAllLimits(); // a record's name changes when an edit is approved
  if (pathname !== LIMIT_BASE && !pathname.startsWith(`${LIMIT_BASE}/`)) return null;

  const trail = [{ label: 'Home', to: '/home' }, { label: 'Configuration' }];
  const [slug, id] = pathname.slice(LIMIT_BASE.length + 1).split('/').map(decodeURIComponent);
  const mod = slug ? limitModuleOf(slug) : null;
  if (!mod) return [...trail, { label: 'Limits' }];

  const record = id && id !== 'new' ? mod.store.get(id) : null;
  return [
    ...trail,
    { label: 'Limits', to: LIMIT_BASE },
    { label: mod.label, to: mod.listPath },
    { label: id === 'new' ? 'New' : record ? mod.nameOf(record) : 'Not found' },
  ];
}
