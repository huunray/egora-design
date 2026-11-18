import { useLocation } from 'react-router-dom';
import { BR_BASE, BR_SECTIONS } from '../config/businessRules.js';
import { findApproval, findBrRule, useBrApprovals, useBrRules } from '../data/businessRules.js';

/**
 * Breadcrumbs for Configuration › Business Rules: [{ label, to? }] (last = current page) or null outside the module.
 * Home › Configuration › Business Rules › FX deal validation (› Summary | › <decision>), › Use cases, › Approvals › <change> …
 */
export default function useBrCrumbs() {
  const { pathname } = useLocation();
  useBrRules();
  useBrApprovals();
  if (pathname !== BR_BASE && !pathname.startsWith(`${BR_BASE}/`)) return null;

  const trail = [{ label: 'Home', to: '/home' }, { label: 'Configuration' }];
  const parts = pathname.slice(BR_BASE.length + 1).split('/').filter(Boolean).map(decodeURIComponent);
  if (!parts.length) return [...trail, { label: 'Business Rules' }];
  const BR = { label: 'Business Rules', to: BR_BASE };

  if (parts[0] === 'rules') {
    const rule = findBrRule(parts[1]);
    const name = rule?.name ?? 'Not found';
    if (!parts[2]) return [...trail, BR, { label: name }];
    const ruleCrumb = { label: name, to: `${BR_BASE}/rules/${parts[1]}` };
    if (parts[2] === 'summary') return [...trail, BR, ruleCrumb, { label: 'Summary' }];
    if (parts[2] === 'decisions') {
      const d = rule?.versions.flatMap((v) => v.decisions).find((x) => x.id === parts[3]);
      return [...trail, BR, ruleCrumb, { label: d?.name ?? 'Not found' }];
    }
    return [...trail, BR, ruleCrumb];
  }

  const section = BR_SECTIONS.find((s) => s.seg === parts[0]);
  if (!section) return [...trail, BR, { label: 'Not found' }];
  if (parts[0] === 'approvals' && parts[1]) return [...trail, BR, { label: section.label, to: section.to }, { label: findApproval(parts[1])?.title ?? 'Not found' }];
  return [...trail, BR, { label: section.label }];
}
