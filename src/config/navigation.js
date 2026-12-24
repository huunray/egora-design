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
  Landmark,
  Package,
  Receipt,
  Waves,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
  UsersRound,
  Workflow,
  Inbox,
  Shuffle,
  Plug,
  ClipboardCheck,
  Sparkles,
  LayoutTemplate,
  ScanEye,
  TrendingUp,
  RefreshCw,
  MessagesSquare,
  Hourglass,
  BellRing,
  AlertOctagon,
  Settings2,
  SendToBack,
  FileStack,
  Library,
  Radar,
  Route,
  MailOpen,
  Send,
  LayoutGrid,
  CalendarRange,
  Percent,
  RadioTower,
} from 'lucide-react';
import { BP_SECTIONS } from './businessProcess.js';
import { DEALING_SECTIONS, dealingSectionAt } from './dealingTools.js';
import { MARKET_RISK_SECTIONS } from './marketRisk.js';
import { LIMIT_BASE, LIMIT_SECTIONS, limitSectionAt } from './limits.js';
import { POSTING_SECTIONS } from './posting.js';
import { useOpenExceptions, usePendingEvents, usePendingRules } from '../data/posting/store.js';
import { usePendingJnlCount } from '../data/posting/journals.js';
import { STATIC_DATA_GROUPS } from './staticData.js';
import { RATE_SECTIONS, RATE_SOURCES_PATH } from '../data/rates/config.js';
import { useExceptionBadge, useFixingBadge } from '../data/rates/store.js';
import { MESSAGING_SHOWN } from './messaging.js';
import { ACCRUAL_SECTIONS, accrualSectionAt } from './accruals.js';
import { NOTIFY_SECTIONS } from './notifications.js';
import { AUDIT_SECTIONS } from './audit.js';
import { ACCOUNTING_ENABLED, ACCOUNTING_EVENTS_ENABLED } from './features.js';
import { BR_BASE, BR_SECTIONS, brSectionAt } from './businessRules.js';
import { CAL_BASE, CAL_SECTIONS, calSectionAt } from '../data/calendars/config.js';
import { useBrApprovals, waitingCount } from '../data/businessRules.js';

// the Approvals sub-menu item's badge: how many changes are waiting
const useBrWaiting = () => waitingCount(useBrApprovals());

// Configuration › Accounting's sections: each is a `?tab=` of the Accounting page, listed under Accounting in the sub-menu.
// `seg` is the path segment its records open under (/configuration/accounting/<seg>/:id), so the section stays highlighted there.
export const ACCOUNTING_BASE = '/configuration/accounting'; // back under Configuration since 21 Dec 2026 (its own sidebar module 20–21 Dec)
export const ACCOUNTING_SECTIONS = [
  { tab: 'books', label: 'Accounting Books', seg: 'books' },
  { tab: 'events', label: 'Events', seg: 'events' },
  { tab: 'rules', label: 'Posting Rules', seg: 'rules' },
  { tab: 'roles', label: 'Account Roles', seg: 'roles' }, // 21 Dec 2026
  // Audit Trail taken off 21 Dec 2026: the Audit module covers it (AccAuditTab kept, unused)
];
// the sections switched on (config/features.js): all of them, or Accounting Events alone
export const ACCOUNTING_SHOWN = ACCOUNTING_ENABLED ? ACCOUNTING_SECTIONS : ACCOUNTING_SECTIONS.filter((s) => ACCOUNTING_EVENTS_ENABLED && s.tab === 'events');
// the section showing at this address, or null when it is outside Accounting
export const accountingSectionAt = (pathname, search) => {
  if (pathname === ACCOUNTING_BASE) {
    const tab = new URLSearchParams(search).get('tab');
    return ACCOUNTING_SHOWN.find((s) => s.tab === tab) ?? ACCOUNTING_SHOWN[0] ?? null;
  }
  return ACCOUNTING_SHOWN.find((s) => s.seg && pathname.startsWith(`${ACCOUNTING_BASE}/${s.seg}/`)) ?? null;
};

// Configuration › Settlement's sections (EGR-BRD-SET-001), the same way: a `?tab=` each, records under /configuration/settlement/<seg>/:id.
// Agents (Legal Entity framework) and Settlement Methods (Domain Data) were taken off on 16 Nov 2026; Message Config was parked then and came back on 24 Nov 2026.
export const SETTLEMENT_BASE = '/configuration/settlement';
export const SETTLEMENT_SECTIONS = [
  { tab: 'ssi', label: 'SSI', seg: 'ssi' },
  // back from parking (24 Nov 2026): Message Config lives in Settlement again
  { tab: 'messages', label: 'Message Config', seg: 'messages' },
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

// Configuration › Products (2 Dec 2026): All Products (every product type in one table, one New Product form). Each product
// type keeps its own address for its records (`under: 'all'`). Collateral Management and Debt Instruments left Products on
// 3 Dec 2026 and are their own entries under Configuration.
export const PRODUCTS_BASE = '/configuration/products';
export const PRODUCTS_SECTIONS = [
  { seg: 'all', label: 'All Products' },
  { seg: 'fx', label: 'Foreign Exchange', hidden: true, under: 'all' },
  { seg: 'repo', label: 'Repurchase', hidden: true, under: 'all' },
  { seg: 'debt-products', label: 'Debt Products', hidden: true, under: 'all' },
  { seg: 'money-market-placement', label: 'Money Market', hidden: true, under: 'all' },
].map((s) => ({ ...s, tab: s.seg, to: `${PRODUCTS_BASE}/${s.seg}` })); // `short`: the sidebar's one-line name; pages keep `label`
export const productsSectionAt = (pathname) => {
  const s = PRODUCTS_SECTIONS.find((x) => pathname === x.to || pathname.startsWith(`${x.to}/`)) ?? null;
  return s?.under ? PRODUCTS_SECTIONS.find((x) => x.seg === s.under) : s;
};
// Charges and Cash Flow sit directly under Configuration (2 Dec 2026), no longer under Products
export const CHARGES_BASE = '/configuration/charges';
export const CASH_FLOW_BASE = '/configuration/cash-flow';
// Collateral Management and Debt Instruments sit directly under Configuration (3 Dec 2026)
export const COLLATERAL_BASE = '/configuration/collateral-management';
export const DEBT_BASE = '/configuration/debt-instruments';

const BP_ICONS = {
  workflows: Workflow,
  queues: Inbox,
  'transformation-rules': Shuffle,
  integrations: Plug,
  'checklist-items': ClipboardCheck,
  'ai-skills': Sparkles,
  templates: LayoutTemplate,
  'workflow-history': History,
};
export const marketRiskSectionAt = (pathname) => MARKET_RISK_SECTIONS.find((s) => pathname === s.to || pathname.startsWith(`${s.to}/`)) ?? null;
const MR_ICONS = {
  'market-data-governance': ShieldCheck,
  'yield-curves-and-pricing': TrendingUp,
  revaluation: RefreshCw,
};

const MESSAGING_ICONS = { 'gpi-tracker': Radar, 'product-map': Route, incoming: MailOpen, outgoing: Send, exceptions: AlertOctagon, setup: Settings2, senders: SendToBack, templates: FileStack, catalogue: Library };

const RATE_BADGES = { fixings: useFixingBadge, exceptions: useExceptionBadge };
const POSTING_BADGES = { events: { useBadge: usePendingEvents }, rules: { useBadge: usePendingRules }, journals: { useBadge: usePendingJnlCount }, exceptions: { useBadge: useOpenExceptions, badgeTone: 'red' } };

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
      { label: 'Desks', to: '/administration/desks', icon: UsersRound },
      { label: 'Security Policy', to: '/administration/policies', icon: ScrollText },
      { label: 'Audits', to: '/administration/manage-audit-trail', icon: History },
    ],
  },
  { id: 'static-data', label: 'Static Data', icon: Database, to: '/static-data' },
  // Rates (Rate Engine Build Blueprint, 3 Dec 2026): its own module since 7 Dec 2026 (was Static Data › Rate Engine).
  // Fixings and Exceptions carry the counts waiting for review and still open
  {
    id: 'rates',
    label: 'Rates',
    icon: Percent,
    children: RATE_SECTIONS.map((s) => ({ label: s.label, to: s.to, tab: s.tab, ...(RATE_BADGES[s.tab] ? { useBadge: RATE_BADGES[s.tab] } : {}) })),
  },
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
      // Market Risks (1 Dec 2026): three sub-modules, before Products
      {
        label: 'Market Risks',
        to: MARKET_RISK_SECTIONS[0].to,
        icon: ShieldAlert,
        sectionAt: marketRiskSectionAt,
        children: MARKET_RISK_SECTIONS.map((s) => ({ label: s.short ?? s.label, to: s.to, tab: s.tab, icon: MR_ICONS[s.seg] })),
      },
      // Rate Sources (8 Dec 2026): the Rates module's source page, moved here unchanged
      { label: 'Rate Sources', to: RATE_SOURCES_PATH, icon: RadioTower },
      // Products holds one page now (All Products), so it is a plain link: no fold-out for one entry
      { label: 'Products', to: PRODUCTS_BASE, icon: Package },
      { label: 'Collateral Mgt', to: COLLATERAL_BASE, icon: ShieldCheck, title: 'Collateral Management' },
      { label: 'Debt Instruments', to: DEBT_BASE, icon: Landmark },
      { label: 'Charges', to: CHARGES_BASE, icon: Receipt },
      { label: 'Cash Flow', to: CASH_FLOW_BASE, icon: Waves },
      // Trading Books: moved here from Static Data on 20 Dec 2026
      { label: 'Trading Books', to: '/configuration/trading-books', icon: Library },
      // Processes is off the menu (18 Nov 2026); its page and route are kept at /configuration/processes
      // Limits folds out into its pages, Limit Types first
      {
        label: 'Limits',
        to: LIMIT_BASE,
        icon: Gauge,
        sectionAt: limitSectionAt,
        children: LIMIT_SECTIONS.filter((s) => !s.hidden).map((s) => ({ label: s.label, to: s.to, tab: s.tab })),
      },
      // Accounting (back under Configuration 21 Dec 2026): Accounting Books · Events · Posting Rules · Account Roles, each a ?tab= page
      ...(ACCOUNTING_SHOWN.length
        ? [
            {
              label: 'Accounting',
              to: `${ACCOUNTING_BASE}?tab=${ACCOUNTING_SHOWN[0].tab}`,
              icon: BookOpen,
              sectionAt: accountingSectionAt,
              children: ACCOUNTING_SHOWN.map((s) => ({ label: s.label, to: `${ACCOUNTING_BASE}?tab=${s.tab}`, tab: s.tab })),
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
      // Calendars folds out into its seven pages (Front Office Tools was taken off the menu on 30 Nov 2026)
      { label: 'Calendars', to: CAL_BASE, icon: CalendarRange, sectionAt: calSectionAt, children: CAL_SECTIONS.map(({ label, to, tab }) => ({ label, to, tab })) },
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
      // Dealing Tools folds out into the front office tools (EGORA-BRD-FOT-001)
      {
        label: 'Dealing Tools',
        to: DEALING_SECTIONS[0].to,
        icon: LayoutGrid,
        sectionAt: dealingSectionAt,
        children: DEALING_SECTIONS.map((s) => ({ label: s.label, to: s.to, tab: s.tab })),
      },
      { label: 'Processing Cycle', to: '/operation/eod-operations', icon: Activity },
      // Accruals (Kachasi Accrual Engine spec + Build Blueprint, 25 Nov 2026; a sidebar module of its own until 7 Dec 2026)
      // folds out into its six pages; approvals go to Home › My Work
      { label: 'Accruals', to: ACCRUAL_SECTIONS[0].to, icon: Hourglass, sectionAt: accrualSectionAt, children: ACCRUAL_SECTIONS.map((s) => ({ label: s.label, to: s.to, tab: s.tab })) },
    ],
  },
  // Posting (Posting Module Build Spec, 14 Dec 2026): its own sidebar module since 15 Dec 2026 (was Operation › Posting);
  // its five pages are the sub-menu
  {
    id: 'posting',
    label: 'Posting',
    icon: FileStack,
    // Events off this menu since 21 Dec 2026 (Configuration › Accounting has them); Posting rules off again 24 Dec 2026 (Configuration › Accounting has Posting Rules)
    children: POSTING_SECTIONS.filter((s) => !s.hidden).map((s) => ({ label: s.label, to: s.to, tab: s.tab, ...(POSTING_BADGES[s.seg] ?? {}) })),
  },
  // Messaging: Financial Messages (Kachasi spec v103) — the landing page, then its four screens
  {
    id: 'messaging',
    label: 'Messaging',
    icon: MessagesSquare,
    children: [
      // Overview, GPI Tracker and Incoming Product Map parked 24 Nov 2026 (hidden; code kept)
      ...MESSAGING_SHOWN.map((s) => ({ label: s.navLabel ?? s.label, to: s.to, icon: MESSAGING_ICONS[s.seg] })),
    ],
  },
  // Notifications (Kachasi Notification Engine design KCH-DES-NTF-001 v1.1, in Egora terms, 26 Nov 2026); approvals go to Home › My Work
  {
    id: 'notifications',
    label: 'Notifications',
    icon: BellRing,
    children: NOTIFY_SECTIONS.map((s) => ({ label: s.label, to: s.to, icon: s.icon })),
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
  // Audit (AUDIT.md, 30 Nov 2026): one page per entry
  {
    id: 'audit',
    label: 'Audit',
    icon: ScanEye,
    children: AUDIT_SECTIONS.map((s) => ({ label: s.label, to: s.to, icon: s.icon })),
  },
];


// Static Data is a submenu whose entries are the data categories (each opens straight into its
// first table, or — for a category with several tables — the tabbed list page for that category).
// does the page on screen belong to this menu entry? Its own address, a fold-out's resolver, or any of its pages
const bare = (to) => (to ?? '').split('?')[0];
export const entryHolds = (c, pathname, search = '') =>
  pathname.startsWith(bare(c.match ?? c.to)) || Boolean(c.sectionAt?.(pathname, search)) || Boolean(c.children?.some((g) => (g.match ?? g.to) && pathname.startsWith(bare(g.match ?? g.to))));
// the entry of a sidebar group that holds the page (Configuration › Limits…), or null
export const entryAt = (group, pathname, search = '') => group?.children?.find((c) => entryHolds(c, pathname, search)) ?? null;
export const groupHolds = (group, pathname, search = '') => Boolean(entryAt(group, pathname, search));

export const navigationFor = () =>
  NAVIGATION.map((item) =>
    item.id === 'static-data'
      ? { ...item, to: undefined, children: STATIC_DATA_GROUPS.map((g) => ({ label: g.label, icon: g.icon, to: g.tables[0].to, match: `/static-data/${g.slug}/` })).sort((a, b) => a.label.localeCompare(b.label)) }
      : item
  );

// Flat list of every routable link, with its parent group label (if any).
export const NAV_ROUTES = [
  ...NAVIGATION.flatMap((item) =>
    item.children
      ? item.children.filter((child) => child.to !== PRODUCTS_BASE && child.label !== 'Dealing Tools').map((child) => ({ ...child, icon: child.icon ?? item.icon, group: item.label }))
      : [{ label: item.label, to: item.to, icon: item.icon }]
  ),
  // Configuration › Products' pages
  ...PRODUCTS_SECTIONS.filter((s) => !s.hidden).map(({ label, to }) => ({ label, to, icon: Package, group: 'Configuration', parent: { label: 'Products', to: PRODUCTS_SECTIONS[0].to } })),
  // Operation › Dealing Tools' pages
  ...DEALING_SECTIONS.map(({ label, to }) => ({ label, to, icon: LayoutGrid, group: 'Operation', parent: { label: 'Dealing Tools', to: DEALING_SECTIONS[0].to } })),
  // Static Data tables are opened from cards on the Static Data page, not the sidebar.
  ...STATIC_DATA_GROUPS.flatMap((g) =>
    g.tables.map(({ label, to }) => ({ label, to, icon: g.icon, group: `Static Data · ${g.label}` }))
  ),
];
