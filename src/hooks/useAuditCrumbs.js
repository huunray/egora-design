import { useLocation } from 'react-router-dom';
import { auditSectionAt } from '../config/audit.js';
import { AUDIT_BASE } from '../data/audit/config.js';

// Home › Audit › <page> › <record>. Returns null outside the module.
export default function useAuditCrumbs() {
  const { pathname } = useLocation();
  const section = auditSectionAt(pathname);
  if (!section) return null;
  const trail = [{ label: 'Home', to: '/home' }, { label: 'Audit', to: `${AUDIT_BASE}/overview` }];
  const [id] = pathname.slice(section.to.length + 1).split('/').filter(Boolean).map(decodeURIComponent);
  if (!id) return [...trail, { label: section.label }];
  return [...trail, { label: section.label, to: section.to }, { label: section.seg === 'findings' ? 'Raise Finding' : id }];
}
