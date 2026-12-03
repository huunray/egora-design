import { useLocation } from 'react-router-dom';
import { RATE_BASE, rateSectionAt } from '../data/rates/config.js';

// Home › Static Data › Rate Engine › <sub-menu> › <record>. Returns null outside the Rate Engine.
export default function useRateCrumbs() {
  const { pathname } = useLocation();
  if (pathname !== RATE_BASE && !pathname.startsWith(`${RATE_BASE}/`)) return null;
  const base = [{ label: 'Home', to: '/home' }, { label: 'Static Data', to: '/static-data' }, { label: 'Rate Engine', to: `${RATE_BASE}/fixings` }];
  const section = rateSectionAt(pathname);
  if (!section) return [...base, { label: 'Not found' }];
  const rest = pathname.slice(section.to.length + 1).split('/').filter(Boolean).map(decodeURIComponent);
  if (!rest.length) return [...base, { label: section.title ?? section.label }];
  return [...base, { label: section.title ?? section.label, to: section.to }, { label: rest[0] === 'new' ? 'New Rate Type' : rest[0] }];
}
