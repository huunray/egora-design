import {
  Activity,
  AppWindow,
  BookLock,
  BookOpen,
  Briefcase,
  Calculator,
  CalendarClock,
  ChartLine,
  ChartPie,
  Database,
  FileText,
  GitPullRequestArrow,
  Gauge,
  History,
  Home,
  KeyRound,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Package,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
  Workflow,
} from 'lucide-react';
import { STATIC_DATA_GROUPS } from './staticData.js';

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

// Items with `children` render as collapsible groups; everything else is a direct link.
// Child icons aren't shown in the sidebar — they're used for page-level visuals (e.g. empty states).
export const NAVIGATION = [
  { id: 'home', label: 'Home', icon: Home, to: '/home' },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard' },
  {
    id: 'administration',
    label: 'Administration',
    icon: UserCog,
    children: [
      { label: 'Roles', to: '/administration/system-roles', icon: ShieldCheck },
      { label: 'Users', to: '/administration/users', icon: Users },
      { label: 'Applications', to: '/administration/applications', icon: AppWindow },
      { label: 'Authorities', to: '/administration/authorities', icon: KeyRound },
      { label: 'Book Authority', to: '/administration/book-authority', icon: BookLock },
      { label: 'Workflow Authority', to: '/administration/workflow-authority', icon: GitPullRequestArrow },
      { label: 'Policies', to: '/administration/policies', icon: ScrollText },
      { label: 'Audits', to: '/administration/manage-audit-trail', icon: History },
    ],
  },
  { id: 'static-data', label: 'Static Data', icon: Database, to: '/static-data' },
  {
    id: 'configuration',
    label: 'Configuration',
    icon: Settings,
    children: [
      { label: 'Products', to: '/configuration/products', icon: Package },
      { label: 'Processes', to: '/configuration/processes', icon: Workflow },
      { label: 'Limits', to: '/configuration/limits', icon: Gauge },
      {
        label: 'Accounting',
        to: ACCOUNTING_BASE,
        icon: BookOpen,
        children: ACCOUNTING_SECTIONS.map((s) => ({ label: s.label, to: `${ACCOUNTING_BASE}?tab=${s.tab}`, tab: s.tab })),
      },
      { label: 'EOD Setup', to: '/configuration/eod-setup', icon: CalendarClock },
    ],
  },
  {
    id: 'operation',
    label: 'Operation',
    icon: Briefcase,
    children: [
      { label: 'My Deals', to: '/operation/my-deals', icon: Briefcase },
      { label: 'Batch Deals', to: '/operation/batch-deals', icon: Layers },
      { label: 'Market Risks', to: '/operation/market-risks', icon: ShieldAlert },
      { label: 'Auxiliary Services', to: '/operation/auxiliary-services', icon: LifeBuoy },
      { label: 'Utilities', to: '/operation/utilities', icon: Calculator },
      { label: 'EOD Operations', to: '/operation/eod-operations', icon: Activity },
    ],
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
      ? item.children.map((child) => ({ ...child, icon: child.icon ?? item.icon, group: item.label }))
      : [{ label: item.label, to: item.to, icon: item.icon }]
  ),
  // Static Data tables are opened from cards on the Static Data page, not the sidebar.
  ...STATIC_DATA_GROUPS.flatMap((g) =>
    g.tables.map(({ label, to }) => ({ label, to, icon: g.icon, group: `Static Data · ${g.label}` }))
  ),
];
