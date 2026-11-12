import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  ArrowRightLeft,
  BadgeCheck,
  Banknote,
  CalendarCheck,
  CalendarClock,
  Droplets,
  Grid3x3,
  Layers,
  Percent,
  TrendingUp,
  Users,
  BarChart3,
  Briefcase,
  Building2,
  CalendarRange,
  ChartLine,
  ChartPie,
  CheckCircle2,
  Clock,
  Coins,
  Gauge,
  Hourglass,
  Inbox,
  Landmark,
  LayoutGrid,
  ListChecks,
  Plus,
  ShieldAlert,
  Table2,
  Wallet,
  Workflow,
} from 'lucide-react';

/*
 * Configuration › Dashboards: the cards a dashboard can hold and the templates a new one can start from.
 * A card: { type, name, description, category, span, icon, hue, meta? } — `span` is its width in the dashboard's
 * 4-column grid, `hue` one of the soft dashboard hues (violet | sky | teal | amber | rose | slate), `meta` the
 * small note in its header, `preview` the illustration shown in the Add Card dialog.
 */

export const CARD_CATEGORIES = [
  { id: 'all', label: 'All cards', icon: LayoutGrid },
  { id: 'figures', label: 'Key Figures', icon: Gauge, hue: 'violet' },
  { id: 'charts', label: 'Charts', icon: ChartPie, hue: 'sky' },
  { id: 'lists', label: 'Lists', icon: Table2, hue: 'teal' },
  { id: 'markets', label: 'Markets', icon: ArrowLeftRight, hue: 'amber' },
];

export const CARD_TYPES = [
  { type: 'kpi-volume', name: 'Transaction Volume', description: 'Value of deals booked this week', category: 'figures', span: 1, preview: 'figure', icon: Wallet, hue: 'violet' },
  { type: 'kpi-pending', name: 'Pending Approvals', description: 'Deals and batches waiting in a queue', category: 'figures', span: 1, preview: 'figure', icon: Hourglass, hue: 'amber' },
  { type: 'kpi-unsettled', name: 'Unsettled Deals', description: 'Deals past trade date, not yet settled', category: 'figures', span: 1, preview: 'figure', icon: Clock, hue: 'rose' },
  { type: 'kpi-activated', name: 'Activated Deals', description: 'Deals live on the books', category: 'figures', span: 1, preview: 'figure', icon: CheckCircle2, hue: 'teal' },
  { type: 'chart-volume', name: 'Volume Trend', description: 'Daily transaction volume over two weeks', category: 'charts', span: 2, preview: 'line', icon: ChartLine, hue: 'violet', meta: 'Last 14 days' },
  { type: 'chart-product', name: 'Deals by Product', description: 'Share of deals per product', category: 'charts', span: 2, preview: 'half', icon: ChartPie, hue: 'sky' },
  { type: 'chart-status', name: 'Deals by Status', description: 'How many deals sit in each status', category: 'charts', span: 2, preview: 'rings', icon: ListChecks, hue: 'teal' },
  { type: 'chart-maturity', name: 'Maturity Profile', description: 'Balances falling due, by time bucket', category: 'charts', span: 2, preview: 'bubbles', icon: CalendarRange, hue: 'sky', meta: 'NGN' },
  { type: 'chart-queue', name: 'Workflow by Queue', description: 'Items waiting at each approval queue', category: 'charts', span: 2, preview: 'steps', icon: Workflow, hue: 'violet', meta: 'Live' },
  { type: 'chart-currency', name: 'Exposure by Currency', description: 'Outstanding balance per currency', category: 'lists', span: 2, preview: 'split', icon: Coins, hue: 'amber' },
  { type: 'table-recent', name: 'Recent Deals', description: 'The latest deals booked', category: 'lists', span: 2, preview: 'list', icon: Briefcase, hue: 'slate' },
  { type: 'table-workflow', name: 'Approval Queue', description: 'Items waiting for a decision', category: 'lists', span: 2, preview: 'list', icon: Inbox, hue: 'amber', meta: 'Live' },
  { type: 'table-counterparties', name: 'Top Counterparties', description: 'Largest outstanding balances by counterparty', category: 'lists', span: 2, preview: 'share', icon: Building2, hue: 'teal' },
  { type: 'market-fx', name: 'FX Rates', description: 'Latest foreign exchange rates', category: 'markets', span: 2, preview: 'tiles', icon: ArrowLeftRight, hue: 'sky', meta: 'Indicative' },
  { type: 'kpi-matured', name: 'Matured Deals', description: 'Deals that reached maturity this month', category: 'figures', span: 1, preview: 'figure', icon: BadgeCheck, hue: 'slate' },
  { type: 'kpi-settlements', name: 'Settlements Due Today', description: 'Deals settling today and their value', category: 'figures', span: 1, preview: 'figure', icon: CalendarCheck, hue: 'sky' },
  { type: 'kpi-limit', name: 'Limit Utilisation', description: 'Share of approved counterparty limits in use', category: 'figures', span: 1, preview: 'figure', icon: Gauge, hue: 'rose' },
  { type: 'kpi-fxpos', name: 'Net FX Position', description: 'Open foreign currency position against NGN', category: 'figures', span: 1, preview: 'figure', icon: ArrowLeftRight, hue: 'teal' },
  { type: 'kpi-batches', name: 'Batches in Workflow', description: 'Batch uploads waiting for approval', category: 'figures', span: 1, preview: 'figure', icon: Layers, hue: 'amber' },
  { type: 'kpi-yield', name: 'Portfolio Yield', description: 'Weighted yield across the investment book', category: 'figures', span: 1, preview: 'figure', icon: Percent, hue: 'violet' },
  { type: 'chart-tenor', name: 'Deals by Tenor', description: 'How long the book’s deals run', category: 'charts', span: 2, preview: 'bars', icon: BarChart3, hue: 'sky' },
  { type: 'chart-cptype', name: 'Exposure by Counterparty Type', description: 'Balances with banks, government, corporates and funds', category: 'charts', span: 2, preview: 'half', icon: Users, hue: 'teal' },
  { type: 'chart-pnl', name: 'Daily P&L', description: 'Profit and loss for each of the last two weeks', category: 'charts', span: 2, preview: 'diverging', icon: TrendingUp, hue: 'teal', meta: 'Last 14 days' },
  { type: 'chart-heatmap', name: 'Booking Activity', description: 'When deals are booked, by weekday and hour', category: 'charts', span: 2, preview: 'heat', icon: Grid3x3, hue: 'violet', meta: 'This week' },
  { type: 'chart-batch-status', name: 'Batch Deals by Status', description: 'Uploaded batches in each status', category: 'charts', span: 2, preview: 'rings', icon: Layers, hue: 'amber', meta: 'Live' },
  { type: 'chart-liquidity', name: 'Liquidity Gap', description: 'Expected inflows against outflows, by time bucket', category: 'charts', span: 2, preview: 'paired', icon: Droplets, hue: 'sky', meta: 'NGN' },
  { type: 'list-maturing', name: 'Upcoming Maturities', description: 'Deals falling due in the next 30 days', category: 'lists', span: 2, preview: 'list', icon: CalendarClock, hue: 'amber', meta: 'Next 30 days' },
  { type: 'list-limits', name: 'Limit Watch', description: 'Counterparties closest to their limits', category: 'lists', span: 2, preview: 'limits', icon: ShieldAlert, hue: 'rose' },
  { type: 'list-batches', name: 'Recent Batches', description: 'The latest batch uploads and their status', category: 'lists', span: 2, preview: 'list', icon: Layers, hue: 'sky', meta: 'Live' },
  { type: 'market-money', name: 'Money Market Rates', description: 'Policy rate, NIBOR and the CBN standing facilities', category: 'markets', span: 2, preview: 'tiles', icon: Banknote, hue: 'teal', meta: 'Indicative' },
  { type: 'market-usdngn', name: 'USD/NGN Trend', description: 'The naira against the dollar over 30 days', category: 'markets', span: 2, preview: 'line', icon: Activity, hue: 'sky', meta: 'Last 30 days' },
  { type: 'kpi-transfer-exceptions', name: 'Settlement Exceptions', description: 'Transfers held by an open exception', category: 'figures', span: 1, preview: 'figure', icon: AlertTriangle, hue: 'rose' },
  { type: 'chart-transfer-states', name: 'Transfers by State', description: 'Settlement transfers in each workflow state', category: 'charts', span: 2, preview: 'rings', icon: ArrowRightLeft, hue: 'teal', meta: 'Live' },
  { type: 'chart-rule-status', name: 'Business Rules by Status', description: 'Rules Engine rules in each status, and how many are attached', category: 'charts', span: 2, preview: 'rings', icon: ListChecks, hue: 'violet', meta: 'Live' },
  { type: 'chart-limit-status', name: 'Limits by Status', description: 'Limits across the ten Configuration › Limits sub-modules, by status', category: 'charts', span: 2, preview: 'rings', icon: ShieldAlert, hue: 'rose', meta: 'Live' },
  { type: 'chart-run-status', name: 'Workflow Runs by Status', description: 'Business Process runs running, waiting, completed or stopped', category: 'charts', span: 2, preview: 'rings', icon: Workflow, hue: 'violet', meta: 'Live' },
  { type: 'market-bills', name: 'Yield Curve', description: 'Treasury bill and bond yields by tenor', category: 'markets', span: 2, preview: 'line', icon: Landmark, hue: 'violet', meta: 'Indicative' },
];

export const findCardType = (type) => CARD_TYPES.find((c) => c.type === type);

export const TEMPLATES = [
  {
    id: 'treasury-desk',
    name: 'Treasury Desk',
    description: 'Dealing activity, volumes and live rates',
    icon: Coins,
    hue: 'violet',
    cards: ['kpi-volume', 'kpi-activated', 'kpi-settlements', 'kpi-pending', 'chart-volume', 'chart-product', 'chart-heatmap', 'chart-pnl', 'table-recent', 'market-fx'],
  },
  {
    id: 'liquidity',
    name: 'Liquidity & Funding',
    description: 'Maturities, currency balances and funding rates',
    icon: Landmark,
    hue: 'sky',
    cards: ['kpi-volume', 'kpi-settlements', 'kpi-fxpos', 'kpi-unsettled', 'chart-liquidity', 'chart-maturity', 'chart-currency', 'list-maturing', 'market-money', 'market-bills'],
  },
  {
    id: 'risk',
    name: 'Risk & Limits',
    description: 'Exposures, concentrations and maturity risk',
    icon: ShieldAlert,
    hue: 'rose',
    cards: ['kpi-limit', 'kpi-fxpos', 'kpi-unsettled', 'kpi-matured', 'list-limits', 'chart-cptype', 'chart-currency', 'chart-maturity', 'table-counterparties', 'chart-status'],
  },
  {
    id: 'approvals',
    name: 'Approvals & Workflow',
    description: 'What is waiting, where, and for whom',
    icon: Workflow,
    hue: 'amber',
    cards: ['kpi-pending', 'kpi-batches', 'kpi-unsettled', 'kpi-settlements', 'chart-queue', 'chart-batch-status', 'table-workflow', 'list-batches'],
  },
  {
    id: 'markets',
    name: 'Market Watch',
    description: 'FX and money market rates at a glance',
    icon: ChartLine,
    hue: 'teal',
    cards: ['market-usdngn', 'market-fx', 'market-money', 'market-bills'],
  },
  {
    id: 'management',
    name: 'Management Overview',
    // kept for the dashboards already built from it, but no longer offered as a starting point
    retired: true,
    description: 'Headline figures for the treasury as a whole',
    icon: BarChart3,
    hue: 'slate',
    cards: ['kpi-volume', 'kpi-yield', 'kpi-limit', 'kpi-pending', 'chart-pnl', 'chart-volume', 'chart-product', 'chart-cptype', 'table-counterparties', 'chart-queue'],
  },
];

export const SCRATCH = { id: 'scratch', name: 'Start from scratch', description: 'An empty dashboard you fill card by card', icon: Plus, cards: [] };
export const findTemplate = (id) => (id === SCRATCH.id ? SCRATCH : TEMPLATES.find((t) => t.id === id));
