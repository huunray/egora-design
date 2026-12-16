import { useLocation } from 'react-router-dom';
import { accrualSectionAt } from '../config/accruals.js';
import { ACCRUALS_BASE } from '../data/accruals/config.js';
import { findApproval, findComponent, useAccruals } from '../data/accruals/store.js';

// Home › Operation › Accruals › <screen> › <record>. Returns null outside the module.
export default function useAccrualCrumbs() {
  const { pathname } = useLocation();
  useAccruals();
  const section = accrualSectionAt(pathname);
  if (!section) return null;
  const home = { label: 'Home', to: '/home' };
  const engine = { label: 'Accruals', to: `${ACCRUALS_BASE}/run` };
  const operation = { label: 'Operation' };
  const rest = pathname.slice(`${ACCRUALS_BASE}/${section.seg}`.length + 1).split('/').filter(Boolean);
  if (!rest.length) return [home, operation, engine, { label: section.label }];
  const list = { label: section.label, to: section.to };
  if (section.seg === 'components') return [home, operation, engine, list, { label: rest[0] === 'new' ? 'New Component' : findComponent(rest[0])?.instrument ?? 'Not found' }];
  if (section.seg === 'approvals') return [home, { label: 'My Work', to: '/home' }, { label: findApproval(rest[0]) ? `Request ${rest[0]}` : 'Not found' }];
  return [home, operation, engine, list, { label: rest[0] }];
}
