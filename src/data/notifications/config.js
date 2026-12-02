/*
 * Notifications — reference data (configuration, not code), in Egora terms. From the Kachasi Notification Engine
 * design (KCH-DES-NTF-001 v1.1): product modules → Egora's Deals, Settlement, Accrual Engine, Messaging, Limits,
 * Business Process, Business Rules, Processing Cycle and Sign-in; customer → counterparty; relationship manager →
 * dealer; workflow-service → Business Process (approvals in Home › My Work); Calendar Service → Business Calendar.
 */
import { Bell, Globe, Mail, MessageCircle, MessageSquareText, Printer, Webhook } from 'lucide-react';

export const NOTIFY_BASE = '/notifications';

/* ---------- channels (§A6) ---------- */
export const CHANNELS = {
  EMAIL: { key: 'EMAIL', label: 'Email', icon: Mail, hue: 'lavender', evidence: 'Accepted → delivered → opened (where tracked) → link clicked', failure: 'Hard bounce, soft bounce, blocked' },
  SMS: { key: 'SMS', label: 'SMS', icon: MessageSquareText, hue: 'sky', evidence: 'Accepted → network delivery receipt', failure: 'Invalid number, do-not-disturb, network failure, expired' },
  WHATSAPP: { key: 'WHATSAPP', label: 'WhatsApp', icon: MessageCircle, hue: 'mint', evidence: 'Sent → delivered → read', failure: 'Not opted in, template not approved, not on WhatsApp' },
  INAPP: { key: 'INAPP', label: 'In-app', icon: Bell, hue: 'peach', evidence: 'Created → seen → opened → acknowledged', failure: 'None in transit; simply unread' },
  WEB: { key: 'WEB', label: 'Web', icon: Globe, hue: 'rose', evidence: 'Shown → clicked', failure: 'Permission not granted; offline' },
  PRINT: { key: 'PRINT', label: 'Print', icon: Printer, hue: 'butter', evidence: 'Printed → dispatched or handed over → signed for', failure: 'Address incomplete, returned to sender' },
  WEBHOOK: { key: 'WEBHOOK', label: 'Webhook', icon: Webhook, hue: 'butter', evidence: 'HTTP acknowledgement', failure: 'Endpoint down', extension: true },
};
export const CHANNEL_KEYS = ['EMAIL', 'SMS', 'WHATSAPP', 'INAPP', 'WEB'];
// the delivery methods a template is written for (27 Nov 2026): Pop-up is the in-app alert; Print goes by dispatch or by hand
export const TEMPLATE_CHANNELS = ['EMAIL', 'SMS', 'WHATSAPP', 'INAPP', 'PRINT'];
export const PRINT_DELIVERY = { DISPATCH: 'Post', HAND: 'Hand' };
export const channelLabel = (k) => CHANNELS[k]?.label ?? k;

/* ---------- categories (§A4) ---------- */
export const CATEGORIES = {
  TRANSACTIONAL: { key: 'TRANSACTIONAL', label: 'Transactional advice', examples: 'Deal confirmation, settlement debit / credit advice, liquidation advice', optOut: 'No — we must advise', priority: 'HIGH', tone: 'blue' },
  MILESTONE: { key: 'MILESTONE', label: 'Milestone reminder', examples: 'Placement maturity, FX value date, coupon date, CP maturity, limit review', optOut: 'Channel choice only', priority: 'NORMAL', tone: 'purple' },
  ACTION: { key: 'ACTION', label: 'Action required', examples: 'Task in My Work, approval pending, rollover instruction requested', optOut: 'No for staff; channel choice for counterparties', priority: 'HIGH', tone: 'amber' },
  REGULATORY: { key: 'REGULATORY', label: 'Regulatory notice', examples: 'Withholding tax deduction, SEC / CBN circular, NDIC notice', optOut: 'No', priority: 'HIGH', tone: 'slate' },
  OPERATIONAL: { key: 'OPERATIONAL', label: 'Operational alert', examples: 'Limit breach, accrual run incomplete, SWIFT NACK, Processing Cycle failed', optOut: 'Staff by role', priority: 'CRITICAL', tone: 'red' },
  SECURITY: { key: 'SECURITY', label: 'Security', examples: 'Sign-in from a new device, password changed, one-time code', optOut: 'No', priority: 'CRITICAL', tone: 'red' },
  SERVICE: { key: 'SERVICE', label: 'Service information', examples: 'Planned maintenance, tariff change', optOut: 'Yes', priority: 'LOW', tone: 'slate' },
  CAMPAIGN_SERVICE: { key: 'CAMPAIGN_SERVICE', label: 'Campaign — service and awareness', examples: 'New settlement cut-off times, portal migration, holiday processing', optOut: 'Yes, unless we must inform', priority: 'LOW', tone: 'green', campaign: true },
  CAMPAIGN_PROMO: { key: 'CAMPAIGN_PROMO', label: 'Campaign — promotional', examples: 'T-Bill auction invitation, CP programme launch, treasury seminar, survey', optOut: 'Opt-in required; one-click unsubscribe', priority: 'LOW', tone: 'green', campaign: true },
};
export const MANDATORY = ['TRANSACTIONAL', 'REGULATORY', 'SECURITY', 'ACTION'];
export const categoryLabel = (k) => CATEGORIES[k]?.label ?? k;

export const PRIORITIES = {
  CRITICAL: { label: 'Critical', tone: 'red', send: 'Within 5 seconds; bypasses quiet hours and digests' },
  HIGH: { label: 'High', tone: 'amber', send: 'Within 30 seconds' },
  NORMAL: { label: 'Normal', tone: 'blue', send: 'Within 5 minutes' },
  LOW: { label: 'Low', tone: 'slate', send: 'Waits; may be bundled into a digest' },
};

/* ---------- where notifications come from: Egora modules and their events (template data models) ---------- */
export const SOURCES = ['Deals', 'Settlement', 'Accounting', 'Accrual Engine', 'Messaging', 'Limits', 'Business Process', 'Processing Cycle', 'Sign-in', 'Campaigns'];

const f = (key, label, sample, kind = 'text', sensitive = false) => ({ key, label, sample, kind, sensitive });
const COMMON = [f('counterparty.name', 'Counterparty name', 'Zenith Bank Plc'), f('contact.firstName', 'Contact first name', 'Ngozi'), f('dealer.name', 'Dealer', 'Adeola Odeku')];
const DEAL = [f('deal.reference', 'Deal reference', 'MMP2026/0000087'), f('deal.product', 'Product', 'Money Market Placement'), f('deal.amount', 'Principal', 'NGN 500,000,000.00', 'amount'), f('deal.rate', 'Rate', '24.50% p.a.'), f('deal.valueDate', 'Value date', '27 Nov 2026', 'date'), f('deal.maturityDate', 'Maturity date', '26 Feb 2027', 'date')];

// each event (or milestone) publishes its data model: the template's placeholder picker reads it
export const EVENTS = {
  'deal.booked': { label: 'Deal booked', source: 'Deals', fields: [...COMMON, ...DEAL, f('deal.tradeDate', 'Trade date', '25 Nov 2026', 'date')] },
  'settlement.completed': { label: 'Settlement completed', source: 'Settlement', fields: [...COMMON, ...DEAL, f('settlement.direction', 'Debit or credit', 'credited'), f('settlement.account', 'Account', '0012345678', 'account', true), f('settlement.amount', 'Amount settled', 'NGN 500,000,000.00', 'amount'), f('settlement.reference', 'Payment reference', 'PAY2611278695')] },
  'deal.liquidated': { label: 'Deal liquidated', source: 'Deals', fields: [...COMMON, ...DEAL, f('liquidation.amount', 'Amount liquidated', 'NGN 125,000,000.00', 'amount'), f('liquidation.balance', 'Balance after', 'NGN 375,000,000.00', 'amount')] },
  'posting.posted': { label: 'Posting posted', source: 'Accounting', fields: [...COMMON, f('posting.batch', 'Batch', 'GL-26112-0412'), f('posting.account', 'Account', '0012345678', 'account', true), f('posting.amount', 'Amount', 'NGN 2,450,000.00', 'amount'), f('posting.narration', 'Narration', 'Interest on MMP2026/0000087')] },
  'task.assigned': { label: 'Task assigned (My Work)', source: 'Business Process', fields: [f('task.title', 'Task', 'Approve deal FXS2026/0000123'), f('task.queue', 'Queue', 'BO Authorizer'), f('task.from', 'Sent by', 'Folorunso Isaac'), f('task.link', 'Link', '/home'), f('task.dueBy', 'Due by', '26 Nov 2026 · 14:00', 'date')] },
  'limit.breached': { label: 'Limit breached', source: 'Limits', fields: [f('limit.name', 'Limit', 'Counterparty — Zenith Bank Plc'), f('limit.utilisation', 'Utilisation', '104.2%'), f('limit.amount', 'Limit amount', 'NGN 5,000,000,000.00', 'amount'), f('limit.excess', 'Excess', 'NGN 210,000,000.00', 'amount'), f('deal.reference', 'Deal reference', 'MMP2026/0000087')] },
  'accrual.run-incomplete': { label: 'Accrual run incomplete', source: 'Accrual Engine', fields: [f('run.id', 'Run', 'ACC-2026-11-20-01'), f('run.date', 'Business date', '20 Nov 2026', 'date'), f('run.reason', 'Reason', 'NIBOR-3M fixing for 20 Nov 2026 not published'), f('run.failed', 'Components failed', '2', 'number')] },
  'message.nack': { label: 'SWIFT message rejected (NACK)', source: 'Messaging', fields: [f('message.type', 'Message type', 'MT320'), f('message.reference', 'Reference', 'EG261125869500'), f('message.reason', 'NACK reason', 'T27 — Invalid BIC in field 87A'), f('deal.reference', 'Deal reference', 'MMP2026/0000087')] },
  'cycle.failed': { label: 'Processing Cycle step failed', source: 'Processing Cycle', fields: [f('cycle.step', 'Step', 'Revaluation'), f('cycle.date', 'Business date', '25 Nov 2026', 'date'), f('cycle.error', 'Error', 'FX closing rate missing for GBP')] },
  'signin.new-device': { label: 'Sign-in from a new device', source: 'Sign-in', fields: [f('user.firstName', 'First name', 'Pamela'), f('device.name', 'Device', 'Chrome on Windows'), f('device.location', 'Location', 'Lagos, NG'), f('device.time', 'Time', '26 Nov 2026 · 08:14', 'date')] },
  'tax.wht-deducted': { label: 'Withholding tax deducted', source: 'Accounting', fields: [...COMMON, ...DEAL, f('tax.amount', 'WHT amount', 'NGN 1,225,000.00', 'amount'), f('tax.rate', 'WHT rate', '10%'), f('tax.certificate', 'Certificate number', 'WHT-2026-004512')] },
  'service.maintenance': { label: 'Planned maintenance', source: 'Business Process', fields: [f('maintenance.window', 'Window', 'Sat 29 Nov 2026, 22:00 – 02:00'), f('maintenance.impact', 'Impact', 'Egora and SWIFT messaging unavailable'), f('contact.firstName', 'Contact first name', 'Ngozi')] },
  'campaign.send': { label: 'Campaign send', source: 'Campaigns', fields: [...COMMON, f('campaign.name', 'Campaign', 'Q1 T-Bill auction calendar'), f('auction.date', 'Next auction', '3 Dec 2026', 'date'), f('auction.tenors', 'Tenors', '91, 182 and 364 days'), f('unsubscribe.link', 'Unsubscribe link', 'https://egora.ng/u/…'), f('preferences.link', 'Preference centre', 'https://egora.ng/p/…')] },
};

/* ---------- milestones (§A8.3, in Egora terms) ---------- */
export const MILESTONES = {
  'mm.maturity': { label: 'Placement / deposit maturity', product: 'Money Market', fields: [...COMMON, ...DEAL, f('daysToMaturity', 'Days to maturity', '7', 'number'), f('maturity.proceeds', 'Maturity proceeds', 'NGN 530,547,945.21', 'amount')] },
  'mm.rollover-deadline': { label: 'Rollover instruction deadline', product: 'Money Market', fields: [...COMMON, ...DEAL, f('instruction.deadline', 'Instruction deadline', '24 Feb 2027 · 12:00', 'date')] },
  'fx.value-date': { label: 'FX value date', product: 'FX', fields: [...COMMON, f('deal.reference', 'Deal reference', 'FXS2026/0000123'), f('fx.buy', 'We buy', 'USD 2,000,000.00', 'amount'), f('fx.sell', 'We sell', 'NGN 2,905,500,000.00', 'amount'), f('fx.rate', 'Rate', '1,452.7500'), f('deal.valueDate', 'Value date', '27 Nov 2026', 'date')] },
  'bond.coupon': { label: 'Bond coupon date', product: 'Bonds', fields: [...COMMON, f('deal.reference', 'Deal reference', 'BND2026/0000045'), f('bond.name', 'Bond', 'FGN 14.55% APR 2029'), f('coupon.amount', 'Coupon', 'NGN 72,750,000.00', 'amount'), f('coupon.date', 'Coupon date', '26 Apr 2027', 'date')] },
  'tbill.maturity': { label: 'T-Bill maturity', product: 'T-Bills', fields: [...COMMON, f('deal.reference', 'Deal reference', 'TBL2026/0000210'), f('deal.amount', 'Face value', 'NGN 1,000,000,000.00', 'amount'), f('deal.maturityDate', 'Maturity date', '11 Dec 2026', 'date')] },
  'cp.maturity': { label: 'Promissory note / CP maturity', product: 'Promissory Notes', fields: [...COMMON, ...DEAL, f('daysToMaturity', 'Days to maturity', '14', 'number')] },
  'repo.repurchase': { label: 'Repo repurchase date', product: 'Repo', fields: [...COMMON, ...DEAL, f('repo.collateral', 'Collateral', 'FGN 13.98% FEB 2028')] },
  'limit.review': { label: 'Limit expiry / review date', product: 'Limits', fields: [f('limit.name', 'Limit', 'Counterparty — Access Bank Plc'), f('limit.reviewDate', 'Review date', '31 Jan 2027', 'date'), f('dealer.name', 'Dealer', 'Adeola Odeku')] },
  'kyc.review': { label: 'Counterparty KYC review', product: 'Counterparties', fields: [...COMMON, f('kyc.dueDate', 'KYC review due', '15 Jan 2027', 'date')] },
  'rate.reset': { label: 'Floating rate reset', product: 'Money Market', fields: [...COMMON, ...DEAL, f('reset.benchmark', 'Benchmark', 'NIBOR-3M'), f('reset.date', 'Reset date', '1 Dec 2026', 'date')] },
};

/* ---------- the email image library (banners in public/email; photos from Unsplash, free to use) ---------- */
const img = (name) => `${import.meta.env.BASE_URL}email/${name}.jpg`;
export const EMAIL_IMAGES = [
  { value: img('towers'), label: 'Office towers', alt: 'Office towers in the business district' },
  { value: img('city'), label: 'City skyline', alt: 'City skyline by the water' },
  { value: img('signing'), label: 'Signing a document', alt: 'A hand signing a document' },
  { value: img('tax'), label: 'Tax papers', alt: 'Tax forms, a calculator and a pen on a desk' },
  { value: img('analytics'), label: 'Analytics on a laptop', alt: 'Charts and figures on a laptop screen' },
  { value: img('markets'), label: 'Markets page', alt: 'The markets page of a business newspaper' },
  { value: img('currency'), label: 'Bank notes', alt: 'Bank notes spread on a table' },
];
// the banner a template's email opens with, by what it is about
export function imageFor(category, trigger = '') {
  const pick = (label) => EMAIL_IMAGES.find((x) => x.label === label);
  if (trigger.startsWith('fx.')) return pick('Bank notes');
  if (trigger.startsWith('tax.')) return pick('Tax papers');
  if (trigger === 'kyc.review' || trigger === 'limit.review') return pick('Signing a document');
  return pick(
    {
      TRANSACTIONAL: 'Office towers',
      MILESTONE: 'City skyline',
      ACTION: 'Signing a document',
      REGULATORY: 'Tax papers',
      OPERATIONAL: 'Analytics on a laptop',
      SECURITY: 'Analytics on a laptop',
      SERVICE: 'Analytics on a laptop',
      CAMPAIGN_SERVICE: 'Markets page',
      CAMPAIGN_PROMO: 'Markets page',
    }[category] ?? 'Office towers'
  );
}

export const dataModel = (key) => EVENTS[key] ?? MILESTONES[key] ?? { label: key, fields: [] };
export const triggerLabel = (key) => (EVENTS[key] ?? MILESTONES[key])?.label ?? key;
// the product (or module) a trigger belongs to: a milestone's product, else the event's source module
export const productOf = (key) => MILESTONES[key]?.product ?? EVENTS[key]?.source ?? '—';

/* ---------- notification type codes (the Templates table's first column) ---------- */
const TEMPLATE_CODES = {
  'deal.confirmation-advice': 'DEALCONF',
  'settlement.advice': 'STLADVICE',
  'mm.maturity-reminder': 'MMMATREM',
  'mm.rollover-instruction': 'MMROLLREQ',
  'fx.value-date-reminder': 'FXVALREM',
  'bond.coupon-notice': 'BNDCOUPON',
  'limit.breach-alert': 'LIMBREACH',
  'task.assigned': 'TASKASSIGN',
  'accrual.run-incomplete': 'ACRINCOMP',
  'message.nack': 'SWIFTNACK',
  'security.new-device': 'NEWDEVICE',
  'regulatory.wht-notice': 'WHTNOTICE',
  'cp.maturity-final-notice': 'CPMATFINAL',
  'service.maintenance': 'MAINTNOTICE',
  'campaign.tbill-auction': 'TBILLAUCT',
  'campaign.cutoff-change': 'CUTOFFCHG',
  'campaign.survey': 'CPSURVEY',
};
// seeded templates have a set code; a new one takes its key in capitals without punctuation
export const codeFor = (key = '') => TEMPLATE_CODES[key] ?? key.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 14);

/* ---------- people, teams and distribution lists (staff recipients) ---------- */
export const PEOPLE = { OPS: 'Pamela Ogochukwu', HEAD: 'Femi Adewale', RATES: 'Chinedu Okafor', DEALER: 'Adeola Odeku', BO: 'Folorunso Isaac', COMPLIANCE: 'Grace Williams', MARKETING: 'Tolu Bankole' };
export const RECIPIENT_KINDS = [
  'Counterparty — treasury contact',
  'Counterparty — settlements contact',
  'Counterparty — finance contact',
  'Counterparty — authorised signatory',
  'Dealer on the deal',
  'Task assignee',
  'Team: Treasury Operations',
  'Team: BO Authorizer',
  'Team: Risk Management',
  'Team: Finance',
  'Team: Compliance',
  'Team: IT Support',
  'List: Treasury management',
];

/* ---------- template lifecycle (§A5.3) and blocks (§A5.6) ---------- */
export const TEMPLATE_STATES = {
  DRAFT: { label: 'Draft', tone: 'slate' },
  PREVIEWED: { label: 'Previewed', tone: 'blue' },
  TEST_SENT: { label: 'Test sent', tone: 'blue' },
  SUBMITTED: { label: 'Submitted', tone: 'amber' },
  APPROVED: { label: 'Approved', tone: 'purple' },
  ACTIVE: { label: 'Active', tone: 'green' },
  RETIRED: { label: 'Retired', tone: 'slate' },
};
export const TEMPLATE_FLOW = ['DRAFT', 'PREVIEWED', 'TEST_SENT', 'SUBMITTED', 'APPROVED', 'ACTIVE'];

export const BLOCKS = {
  header: { label: 'Header', locked: true, what: 'Logo and title bar from the brand kit' },
  hero: { label: 'Hero', what: 'Image with headline and short text' },
  heading: { label: 'Heading', what: 'A section heading' },
  text: { label: 'Rich text', what: 'Prose with placeholders' },
  button: { label: 'Button', what: 'One clear action' },
  image: { label: 'Image', what: 'Illustration or banner; alternative text required' },
  details: { label: 'Details table', what: 'The facts as label – value pairs' },
  table: { label: 'Data table', what: 'A repeating list with a totals row' },
  callout: { label: 'Callout', what: 'Information, warning, success or action required' },
  timeline: { label: 'Progress', what: 'Where the deal is in its lifecycle' },
  columns: { label: 'Columns', what: 'Two side by side, stacking on mobile' },
  divider: { label: 'Divider', what: 'A thin rule' },
  conditional: { label: 'Conditional section', what: 'Shown only when a condition holds' },
  signature: { label: 'Signature', what: 'Named sender or team' },
  legal: { label: 'Legal footer', locked: true, what: 'Address, regulator line, confidentiality' },
  unsubscribe: { label: 'Unsubscribe and preferences', locked: true, what: 'One-click unsubscribe; required in campaigns' },
};
export const PROMO_BLOCKS = ['hero', 'unsubscribe'];

/* ---------- notification and message states (§B6) ---------- */
export const MESSAGE_STATES = {
  QUEUED: { label: 'Queued', tone: 'slate' },
  SENT: { label: 'Sent', tone: 'blue' },
  DELIVERED: { label: 'Delivered', tone: 'green' },
  READ: { label: 'Read', tone: 'green' },
  FAILED: { label: 'Failed — retrying', tone: 'amber' },
  UNDELIVERABLE: { label: 'Undeliverable', tone: 'red' },
  EXPIRED: { label: 'Expired', tone: 'slate' },
  CANCELLED: { label: 'Cancelled', tone: 'slate' },
};
export const NOTIFICATION_STATES = {
  PENDING: { label: 'Pending', tone: 'slate' },
  PARTIALLY_DELIVERED: { label: 'Partly delivered', tone: 'amber' },
  DELIVERED: { label: 'Delivered', tone: 'green' },
  ACK_PENDING: { label: 'Awaiting acknowledgement', tone: 'purple' },
  ACKNOWLEDGED: { label: 'Acknowledged', tone: 'green' },
  ACK_OVERDUE: { label: 'Acknowledgement overdue', tone: 'red' },
  FAILED: { label: 'Failed', tone: 'red' },
  CANCELLED: { label: 'Cancelled', tone: 'slate' },
  SKIPPED: { label: 'Skipped', tone: 'slate' },
  SUPPRESSED: { label: 'Suppressed', tone: 'slate' },
  DEFERRED: { label: 'Held — quiet hours', tone: 'blue' },
};

/* ---------- failure classes (§A11.1) ---------- */
export const FAILURES = {
  TRANSIENT: { label: 'Transient', handling: 'Retry with backoff' },
  ADDRESS: { label: 'Permanent — address', handling: 'No retry; address suppressed; next channel; contact exception raised' },
  POLICY: { label: 'Permanent — policy', handling: 'No retry on that channel; next channel' },
  CONTENT: { label: 'Content', handling: 'Not sent; exception to the template owner' },
  OUTAGE: { label: 'Provider outage', handling: 'Queued; switched to the secondary provider; resumed' },
  EXPIRED: { label: 'Expired', handling: 'Stopped; recorded as expired' },
};

/* ---------- retry policy (§B7) ---------- */
export const RETRY = {
  EMAIL: { steps: ['1 min', '5 min', '30 min', '2 h', '6 h'], ttl: '24 h (advices); until the milestone for reminders' },
  SMS: { steps: ['30 s', '2 min', '10 min'], ttl: '4 h; one-time code 5 min' },
  WHATSAPP: { steps: ['1 min', '10 min', '1 h'], ttl: '24 h' },
  WEB: { steps: [], ttl: '1 h (best effort)' },
  INAPP: { steps: [], ttl: '—' },
};

/* ---------- campaigns (§A15) ---------- */
export const CAMPAIGN_KINDS = {
  SERVICE: { label: 'Service and awareness', category: 'CAMPAIGN_SERVICE', basis: 'Service communication; opt-out honoured unless we must inform' },
  PROMOTIONAL: { label: 'Promotional', category: 'CAMPAIGN_PROMO', basis: 'Marketing consent (opt-in) required; unsubscribe in every message' },
  LIFECYCLE: { label: 'Lifecycle', category: 'CAMPAIGN_PROMO', basis: 'As promotional, unless purely about servicing an existing deal' },
  SURVEY: { label: 'Survey and feedback', category: 'CAMPAIGN_PROMO', basis: 'Consent or legitimate interest; opt-out honoured' },
  INTERNAL: { label: 'Internal', category: 'SERVICE', basis: 'Staff by team; acknowledgement where required' },
};
export const CAMPAIGN_STATES = {
  DRAFT: { label: 'Draft', tone: 'slate' },
  IN_REVIEW: { label: 'In review', tone: 'amber' },
  APPROVED: { label: 'Approved', tone: 'purple' },
  SCHEDULED: { label: 'Scheduled', tone: 'blue' },
  RUNNING: { label: 'Running', tone: 'green' },
  PAUSED: { label: 'Paused', tone: 'amber' },
  COMPLETED: { label: 'Completed', tone: 'slate' },
  CANCELLED: { label: 'Cancelled', tone: 'red' },
};
export const CAMPAIGN_FLOW = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'RUNNING', 'COMPLETED'];
export const TOPICS = ['Product news', 'Auctions and market updates', 'Events and seminars', 'Regulatory updates', 'Surveys'];
export const POLICY_EXCLUSIONS = ['Accounts in recovery or litigation', 'Sanctions or compliance hold', 'Open complaint', 'Dormant counterparty', 'Do-not-contact list'];
export const JOURNEY_STEPS = { SEND: 'Send', WAIT: 'Wait', BRANCH: 'Branch', TASK: 'Task', EXIT: 'Exit' };

/* ---------- approvals (Home › My Work) ---------- */
export const APPROVAL_KINDS = {
  TEMPLATE: 'Template',
  NONPRODUCT: 'Non-product template',
  TYPE: 'Notification type',
  RULE: 'Notification rule',
  SCHEDULE: 'Schedule',
  CAMPAIGN: 'Campaign',
  BULK_RESEND: 'Bulk resend',
  BRAND_KIT: 'Branding',
  ACK_ON_BEHALF: 'Acknowledgement on behalf',
};
