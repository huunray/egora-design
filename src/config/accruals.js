// Accruals (Operation › Accruals, a fold-out): its sub-menu. Approvals are not on the menu: they reach the Head of Finance
// through Home › My Work and open /accruals/approvals/:id.
import { BookText, CalendarCheck2, Layers3, LineChart, PlayCircle, TriangleAlert } from 'lucide-react';
import { ACCRUALS_BASE } from '../data/accruals/config.js';

export const ACCRUAL_SECTIONS = [
  { seg: 'run', label: 'Overview', icon: PlayCircle },
  { seg: 'components', label: 'Accruing Components', icon: Layers3, singular: 'Component' },
  { seg: 'ledger', label: 'Accrual Ledger', icon: BookText },
  { seg: 'fixings', label: 'Rate Fixings', icon: LineChart },
  { seg: 'period-end', label: 'Period End', icon: CalendarCheck2 },
  { seg: 'exceptions', label: 'Exceptions', icon: TriangleAlert },
].map((s) => ({ ...s, tab: s.seg, to: `${ACCRUALS_BASE}/${s.seg}` }));

export const accrualSectionAt = (pathname) => {
  if (!pathname.startsWith(`${ACCRUALS_BASE}/`)) return null;
  const seg = pathname.slice(ACCRUALS_BASE.length + 1).split('/')[0];
  return ACCRUAL_SECTIONS.find((s) => s.seg === seg) ?? (seg === 'approvals' ? { seg, tab: seg, label: 'Approvals', to: '/home' } : null);
};
