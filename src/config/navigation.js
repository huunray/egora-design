import {
  Activity,
  BookOpen,
  ArrowLeftRight,
  Briefcase,
  CalendarClock,
  ChartLine,
  ChartPie,
  Database,
  FileText,
  Gauge,
  History,
  Home,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  Package,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
  UsersRound,
  Workflow,
  Inbox,
  GitBranch,
  Shuffle,
  Plug,
  ClipboardCheck,
  Sparkles,
  LayoutTemplate,
  Scale,
  CandlestickChart,
  TrendingUp,
  RefreshCw,
} from 'lucide-react';
import { BP_SECTIONS } from './businessProcess.js';
import { MARKET_RISK_SECTIONS } from './marketRisk.js';
import { LIMIT_BASE, LIMIT_SECTIONS, limitSectionAt } from './limits.js';
import { STATIC_DATA_GROUPS } from './staticData.js';
import { ACCOUNTING_ENABLED } from './features.js';
import { BR_BASE, BR_SECTIONS, brSectionAt } from './businessRules.js';
import { useBrApprovals, waitingCount } from '../data/businessRules.js';

// the Approvals sub-menu item's badge: how many changes are waiting
const useBrWaiting = () => waitingCount(useBrApprovals());

// Configuration › Accounting's sections: each is a `?tab=` of the Accounting page, listed under Accounting in the sub-menu.
// `seg` is the path segment its records open under (/configuration/accounting/<seg>/:id), so the section stays highlighted there.
export const ACCOUNTING_BASE = '/configuration/accounting';
export const ACCOUNTING_SECTIONS = [
  { tab: 'books', label: 'Accounting Books', seg: 'books' },
  { tab: 'events', label: 'Accounting Events', seg: 'events' },
  { tab: 'rules', label: 'Accounting Rules', seg: 'rules' },
  { tab: 'audit', label: 'Audit Trail' },
];
// the section showing at this address, or null when it is outside Accounting
export const accountingSectionAt = (pathname, search) => {
  if (pathname === ACCOUNTING_BASE) {
    const tab = new URLSearchParams(search).get('tab');
    return ACCOUNTING_SECTIONS.find((s) => s.tab === tab) ?? ACCOUNTING_SECTIONS[0];
  }
  return ACCOUNTING_SECTIONS.find((s) => s.seg && pathname.startsWith(`${ACCOUNTING_BASE}/${s.seg}/`)) ?? null;
};

// Configuration › Settlement's sections (EGR-BRD-SET-001), the same way: a `?tab=` each, records under /configuration/settlement/<seg>/:id.
// Agents (Legal Entity framework), Settlement Methods (Domain Data) and Message Config (SWIFT message module, later) were taken off on 16 Nov 2026.
export const SETTLEMENT_BASE = '/configuration/settlement';
export const SETTLEMENT_SECTIONS = [
  { tab: 'ssi', label: 'SSI', seg: 'ssi' },
  { tab: 'transfers', label: 'Transfer Workbench', seg: 'transfers' },
  { tab: 'netting', label: 'Netting Rules', seg: 'netting' },
  { tab: 'controls', label: 'Settlement Controls', seg: 'controls' },
];
export const settlementSectionAt = (pathname, search) => {
  if (pathname === SETTLEMENT_BASE) {
    const tab = new URLSearchParams(search).get('tab');
    return SETTLEMENT_SECTIONS.find((s) => s.tab === tab) ?? SETTLEMENT_SECTIONS[0];
  }
  return SETTLEMENT_SECTIONS.find((s) => pathname.startsWith(`${SETTLEMENT_BASE}/${s.seg}/`)) ?? null;
};

// Configuration › Products: one page per product family (empty for now), each at /configuration/products/<seg>
export const PRODUCTS_BASE = '/configuration/products';
export const PRODUCTS_SECTIONS = [
  { seg: 'fx', label: 'FX Products' },
  { seg: 'repo', label: 'Repo and Reverse Repo', short: 'Repurchase' },
  { seg: 'cashflow-engine', label: 'Cashflow' },
  { seg: 'charges', label: 'Charges' },
  { seg: 'collateral-management', label: 'Collateral Management', short: 'Collateral MGT' },
  { seg: 'debt-instruments', label: 'Debts Instruments' },
  { seg: 'money-market-placement', label: 'Money Market Placement', short: 'Money Market' },
].map((s) => ({ ...s, tab: s.seg, to: `${PRODUCTS_BASE}/${s.seg}` })); // `short`: the sidebar's one-line name; pages keep `label`
export const productsSectionAt = (pathname) =>
  PRODUCTS_SECTIONS.find((s) => pathname === s.to || pathname.startsWith(`${s.to}/`)) ?? null;

const BP_ICONS = {
  workflows: Workflow,
  queues: Inbox,
  'decision-rules': GitBranch,
  'transformation-rules': Shuffle,
  integrations: Plug,
  'checklist-items': ClipboardCheck,
  'ai-skills': Sparkles,
  templates: LayoutTemplate,
  'workflow-history': History,
};
const MR_ICONS = {
  valuation: Scale,
  limit: Gauge,
  'market-quotes': CandlestickChart,
  'market-data-governance': ShieldCheck,
  'yield-curves-and-pricing': TrendingUp,
  revaluation: RefreshCw,
};

// Items with `children` render as collapsible groups; everything else is a direct link.
// Child icons aren't shown in the sidebar — they're used for page-level visuals (e.g. empty states).
export const NAVIGATION = [
  { id: 'home', label: 'Home', icon: Home, to: '/home' },
  {
    id: 'administration',
    label: 'Administration',
    icon: UserCog,
    children: [
      // Book Authority and Workflow Authority are still routed but not in the menu (book access is set from Roles › Configure › Books)
      { label: 'Authority', to: '/administration/authorities', icon: KeyRound },
      { label: 'Roles', to: '/administration/system-roles', icon: ShieldCheck },
      { label: 'Users', to: '/administration/users', icon: Users },
      { label: 'Teams', to: '/administration/teams', icon: UsersRound },
      { label: 'Security Policy', to: '/administration/policies', icon: ScrollText },
      { label: 'Audits', to: '/administration/manage-audit-trail', icon: History },
    ],
  },
  { id: 'static-data', label: 'Static Data', icon: Database, to: '/static-data' },
  {
    id: 'configuration',
    label: 'Configuration',
    icon: Settings,
    children: [
      // Business Rules folds out into its six pages (Rules catalog, Use cases, Approvals, Explain, Vocabulary, AI governance)
      {
        label: 'Business Rules',
        to: BR_BASE,
        icon: ListChecks,
        sectionAt: brSectionAt,
        children: BR_SECTIONS.map((s) => ({ label: s.navLabel ?? s.label, to: s.to, tab: s.tab, ...(s.tab === 'approvals' ? { useBadge: useBrWaiting } : {}) })),
      },
      {
        label: 'Products',
        to: PRODUCTS_BASE,
        icon: Package,
        sectionAt: productsSectionAt,
        children: PRODUCTS_SECTIONS.map((s) => ({ label: s.short ?? s.label, to: s.to, tab: s.tab })),
      },
      // Processes is off the menu (18 Nov 2026); its page and route are kept at /configuration/processes
      // Limits folds out into its five pages; Limit Types are kept in Static Data › Domain Data
      {
        label: 'Limits',
        to: LIMIT_BASE,
        icon: Gauge,
        sectionAt: limitSectionAt,
        children: LIMIT_SECTIONS.filter((s) => !s.hidden).map((s) => ({ label: s.label, to: s.to, tab: s.tab })),
      },
      // hidden for now (config/features.js); its pages are kept
      ...(ACCOUNTING_ENABLED
        ? [
            {
              label: 'Accounting',
              to: ACCOUNTING_BASE,
              icon: BookOpen,
              sectionAt: accountingSectionAt,
              children: ACCOUNTING_SECTIONS.map((s) => ({ label: s.label, to: `${ACCOUNTING_BASE}?tab=${s.tab}`, tab: s.tab })),
            },
          ]
        : []),
      {
        label: 'Settlement',
        to: SETTLEMENT_BASE,
        icon: ArrowLeftRight,
        sectionAt: settlementSectionAt,
        children: SETTLEMENT_SECTIONS.map((s) => ({ label: s.label, to: `${SETTLEMENT_BASE}?tab=${s.tab}`, tab: s.tab })),
      },
      { label: 'Processing Cycle Setup', to: '/configuration/eod-setup', icon: CalendarClock },
      { label: 'Dashboards', to: '/configuration/dashboards', icon: LayoutDashboard },
    ],
  },
  {
    id: 'business-process',
    label: 'Business Process',
    icon: Workflow,
    children: BP_SECTIONS.map((s) => ({ label: s.label, to: s.to, icon: BP_ICONS[s.seg] })),
  },
  {
    id: 'operation',
    label: 'Operation',
    icon: Briefcase,
    children: [
      // the Deals entry also owns the batch upload under /operation/batch-deals
      { label: 'Deals', to: '/operation/my-deals', icon: Briefcase },
      { label: 'Processing Cycle', to: '/operation/eod-operations', icon: Activity },
    ],
  },
  {
    id: 'market-risk',
    label: 'Market Risk',
    icon: ShieldAlert,
    children: MARKET_RISK_SECTIONS.map((s) => ({ label: s.label, to: s.to, icon: MR_ICONS[s.seg] })),
  },
  {
    id: 'insights',
    label: 'Insights',
    icon: ChartPie,
    children: [
      { label: 'Reports', to: '/insights/reports', icon: FileText },
      { label: 'Analysis', to: '/insights/analysis', icon: ChartLine },
    ],
  },
];

// Static Data is a submenu whose entries are the data categories (each opens straight into its
// first table, or — for a category with several tables — the tabbed list page for that category).
export const navigationFor = () =>
  NAVIGATION.map((item) =>
    item.id === 'static-data'
      ? { ...item, to: undefined, children: STATIC_DATA_GROUPS.map((g) => ({ label: g.label, icon: g.icon, to: g.tables[0].to, match: `/static-data/${g.slug}/` })) }
      : item
  );

// Flat list of every routable link, with its parent group label (if any).
export const NAV_ROUTES = [
  ...NAVIGATION.flatMap((item) =>
    item.children
      ? item.children.filter((child) => child.to !== PRODUCTS_BASE).map((child) => ({ ...child, icon: child.icon ?? item.icon, group: item.label }))
      : [{ label: item.label, to: item.to, icon: item.icon }]
  ),
  // Configuration › Products' pages (each an empty state for now)
  ...PRODUCTS_SECTIONS.map(({ label, to }) => ({ label, to, icon: Package, group: 'Configuration', parent: { label: 'Products', to: PRODUCTS_SECTIONS[0].to } })),
  // Static Data tables are opened from cards on the Static Data page, not the sidebar.
  ...STATIC_DATA_GROUPS.flatMap((g) =>
    g.tables.map(({ label, to }) => ({ label, to, icon: g.icon, group: `Static Data · ${g.label}` }))
  ),
];
