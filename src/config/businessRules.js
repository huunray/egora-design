import { BookOpen, ClipboardCheck, Library, ListChecks, SearchCode, ShieldAlert } from 'lucide-react';

// Configuration › Business Rules (replaces "Rules Engine", 13 Nov 2026): six sub-menu items, each its own page.
export const BR_BASE = '/configuration/business-rules';

export const BR_SECTIONS = [
  { seg: '', tab: 'catalog', label: 'Rules catalog', icon: ListChecks },
  // Use cases: the library of ready-made scenarios, plus the saved templates (?tab=templates) — was "Templates"
  { seg: 'use-cases', tab: 'use-cases', label: 'Use cases', navLabel: 'Templates', icon: Library },
  { seg: 'approvals', tab: 'approvals', label: 'Approvals', icon: ClipboardCheck },
  { seg: 'explain', tab: 'explain', label: 'Explain a result', icon: SearchCode },
  { seg: 'vocabulary', tab: 'vocabulary', label: 'Vocabulary', icon: BookOpen },
  { seg: 'ai-governance', tab: 'ai', label: 'AI governance', icon: ShieldAlert },
].map((s) => ({ ...s, to: s.seg ? `${BR_BASE}/${s.seg}` : BR_BASE }));

// the sub-menu item showing at this address (a rule's pages belong to the catalog), or null outside Business Rules
export const brSectionAt = (pathname) => {
  if (pathname !== BR_BASE && !pathname.startsWith(`${BR_BASE}/`)) return null;
  return BR_SECTIONS.find((s) => s.seg && (pathname === s.to || pathname.startsWith(`${s.to}/`))) ?? BR_SECTIONS[0];
};

export const rulePath = (key) => `${BR_BASE}/rules/${key}`;
export const ruleSummaryPath = (key) => `${BR_BASE}/rules/${key}/summary`;
export const decisionViewPath = (key, id) => `${BR_BASE}/rules/${key}/decisions/${id}`;
export const approvalPath = (id) => `${BR_BASE}/approvals/${id}`;
export const BR_USE_CASES = `${BR_BASE}/use-cases`;
export const BR_TEMPLATES = `${BR_USE_CASES}?tab=templates`;
// the library, narrowed to the use cases that add to one rule
export const useCasesForRule = (key) => `${BR_USE_CASES}?rule=${encodeURIComponent(key)}`;
export const BR_APPROVALS = `${BR_BASE}/approvals`;
export const BR_EXPLAIN = `${BR_BASE}/explain`;
export const BR_VOCABULARY = `${BR_BASE}/vocabulary`;
export const BR_AI = `${BR_BASE}/ai-governance`;
