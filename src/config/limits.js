import { CalendarClock, Gauge, GitFork, ListChecks, SearchCheck } from 'lucide-react';

// Configuration › Limits (EGORA-BRD-LIM-002, rebuilt 16 Nov 2026): Limit Definitions and Limit Monitoring on the menu.
// Breach & Alerts now lives inside Limit Monitoring (a breached limit shows its alert and resolution there), and Limit
// Hierarchy is off the menu for now (hidden: true; its page still opens at /hierarchy). Each item is its own page. There is no
// Approval Queue: limit and hierarchy requests reach the approver through Home › My Work, and are approved on the record.
// Limit types live in Static Data › Domain Data (the `limitType` domain); the deal-time screens (pre-deal check,
// override), the checkLimit rules (Business Rules), change requests and reports are not part of this module.
export const LIMIT_BASE = '/configuration/limits';
// the old Market Risk › Limit addresses open Configuration › Limits
export const OLD_LIMIT_BASE = '/market-risk/limit';

export const LIMIT_SECTIONS = [
  { seg: '', tab: 'definitions', label: 'Limit Definitions', icon: ListChecks },
  { seg: 'hierarchy', tab: 'hierarchy', label: 'Limit Hierarchy', icon: GitFork, hidden: true },
  { seg: 'monitoring', tab: 'monitoring', label: 'Limit Monitoring', icon: Gauge },
  // 3 Dec 2026: what the deal screen asks before saving, and what the service does at each business-date roll
  { seg: 'check-transaction', tab: 'check', label: 'Check Transaction', icon: SearchCheck },
  { seg: 'day-end', tab: 'dayEnd', label: 'Day End', icon: CalendarClock },
].map((s) => ({ ...s, to: s.seg ? `${LIMIT_BASE}/${s.seg}` : LIMIT_BASE }));

// the sub-menu item showing at this address (a limit's own pages belong to Limit Definitions), or null outside Limits
export const limitSectionAt = (pathname) => {
  if (pathname !== LIMIT_BASE && !pathname.startsWith(`${LIMIT_BASE}/`)) return null;
  return LIMIT_SECTIONS.find((s) => s.seg && (pathname === s.to || pathname.startsWith(`${s.to}/`))) ?? LIMIT_SECTIONS[0];
};

export const LIMIT_NEW = `${LIMIT_BASE}/new`;
export const LIMIT_HIERARCHY = `${LIMIT_BASE}/hierarchy`;
export const LIMIT_MONITORING = `${LIMIT_BASE}/monitoring`;
export const limitPath = (id) => `${LIMIT_BASE}/${encodeURIComponent(id)}`;
// Limit Types are maintained in Domain Data
export const LIMIT_TYPES_PATH = '/static-data/domain-manager/domains-values?domain=limitType';
