/*
 * Notifications — the demo data, worked out from the real clock so ages, deadlines and reminders always read as live.
 * Meristem Securities is the tenant; counterparties and deals are the ones elsewhere in Egora.
 */
import { PEOPLE, codeFor, imageFor } from './config.js';
import { addDays, hash } from './engine.js';
import { toRichVariants } from './richtext.js';

const P = PEOPLE;
const ago = (now, mins) => new Date(now.getTime() - mins * 60e3).toISOString();
const after = (iso, mins) => new Date(new Date(iso).getTime() + mins * 60e3).toISOString();

/* ---------- brand kit (§A5.5) ---------- */
export const brandKitSeed = (today) => ({
  id: 'BK-MERISTEM',
  name: 'Meristem Securities',
  version: 4,
  state: 'ACTIVE',
  approvedBy: P.COMPLIANCE,
  approvedAt: `${addDays(today, -38)}T10:12:00.000Z`,
  logos: { primary: 'Meristem — full colour', reversed: 'Meristem — white (dark backgrounds)', clearSpace: '16 px', minWidth: '96 px' },
  palette: { primary: '#1f5c3a', accent: '#c9a227', text: '#1b1b1f', muted: '#57575f', page: '#ffffff', panel: '#f4f7f5', success: '#157a43', warning: '#a35f00', danger: '#c62828', buttonText: '#ffffff', dark: { primary: '#6fcf97', accent: '#e3c45a', text: '#f2f2f4', muted: '#b4b4bd', page: '#121214', panel: '#1c1f1d' } },
  typography: { stack: 'Inter, Segoe UI, Arial, sans-serif', headline: '24 px / 700', heading: '18 px / 600', body: '15 px / 400', small: '12 px / 400' },
  button: { radius: '8 px', padding: '12 px 22 px', style: 'Filled primary, white text' },
  header: { logo: 'Left', titleBar: 'Thin green bar under the logo' },
  footer: { address: '20A Gerrard Road, Ikoyi, Lagos, Nigeria', contact: 'treasury.ops@meristem.com.ng · +234 1 280 9250', social: 'LinkedIn · X', regulator: 'Meristem Securities Limited is licensed by the Securities and Exchange Commission, Nigeria.' },
  legal: {
    confidentiality: 'This message is confidential and meant only for the addressee. If you received it in error, please tell us and delete it.',
    disclaimer: 'Rates and prices are indicative and subject to confirmation at dealing.',
    unsubscribe: 'You can stop these messages at any time.',
  },
  senders: [
    { category: 'Transactional advice', from: 'Meristem Treasury Operations <treasury.ops@meristem.com.ng>' },
    { category: 'Milestone reminder', from: 'Meristem Treasury <treasury@meristem.com.ng>' },
    { category: 'Operational alert', from: 'Egora Alerts <alerts@egora.ng>' },
    { category: 'Campaigns', from: 'Meristem Markets <markets@news.meristem.com.ng>' },
    { category: 'SMS sender id', from: 'MERISTEM' },
    { category: 'WhatsApp display name', from: 'Meristem Securities' },
  ],
  subBrands: [{ name: 'Meristem Markets', use: 'Campaigns — auctions, seminars', inherits: 'Main kit; accent gold leads' }],
  // Branding (27 Nov 2026): set separately for email, print and SMS; every email, letter and text reads these
  email: {
    layout: 'EGORA',
    ownHtml: null,
    name: 'Meristem Securities',
    department: 'Treasury Operations',
    logo: null,
    logoDark: null,
    colour: '#1f5c3a',
    senderName: 'Meristem Treasury Operations',
    senderEmail: 'treasury.ops@meristem.com.ng',
    replyTo: 'treasury@meristem.com.ng',
    address: '20A Gerrard Road, Ikoyi, Lagos',
    helpline: '+234 1 280 9250',
    website: 'meristem.com.ng',
    disclaimer: 'This is an automated message. Do not reply to this email. Meristem will never ask for your PIN, password or one-time code. This email and any attachments are confidential and meant only for the addressee.',
    social: [
      { platform: 'LINKEDIN', url: 'linkedin.com/company/meristem-securities' },
      { platform: 'X', url: 'x.com/meristemng' },
      { platform: 'FACEBOOK', url: 'facebook.com/meristemng' },
      { platform: 'INSTAGRAM', url: 'instagram.com/meristemng' },
    ],
    changedAt: `${addDays(today, -38)}T10:12:00.000Z`,
    changedBy: 'Tolu Bankole',
  },
  print: {
    layout: 'EGORA',
    name: 'Meristem Securities',
    logo: null,
    colour: '#1f5c3a',
    paper: 'A4',
    address: '20A Gerrard Road, Ikoyi, Lagos, Nigeria',
    helpline: '+234 1 280 9250',
    website: 'meristem.com.ng',
    regulator: 'Meristem Securities Limited is licensed by the Securities and Exchange Commission, Nigeria. RC 230736.',
    signatory: 'Treasury Operations',
    changedAt: `${addDays(today, -38)}T10:12:00.000Z`,
    changedBy: 'Tolu Bankole',
  },
  sms: { senderId: 'MERISTEM', changedAt: `${addDays(today, -120)}T09:00:00.000Z`, changedBy: 'Tolu Bankole' },
  history: [
    { version: 4, by: 'Tolu Bankole', at: `${addDays(today, -40)}T09:00:00.000Z`, note: 'Darker primary green for contrast; dark-mode pairs added' },
    { version: 3, by: 'Tolu Bankole', at: `${addDays(today, -120)}T09:00:00.000Z`, note: 'New regulator line' },
    { version: 2, by: 'Tolu Bankole', at: `${addDays(today, -260)}T09:00:00.000Z`, note: 'Campaign sub-brand' },
  ],
});

/* ---------- templates (§A5) ---------- */
const H = { type: 'header' };
const LEGAL = { type: 'legal' };
const SIG = (team = 'Treasury Operations') => ({ type: 'signature', text: `${team}\nMeristem Securities Limited` });
const UNSUB = { type: 'unsubscribe' };

// every email opens with a banner image under the header (a campaign's hero carries it instead)
const withBanner = (variants, category, trigger) => {
  const e = variants.EMAIL;
  if (!e?.blocks) return variants;
  const pic = imageFor(category, trigger);
  const hero = e.blocks.find((b) => b.type === 'hero');
  if (hero) return { ...variants, EMAIL: { ...e, blocks: e.blocks.map((b) => (b === hero ? { ...b, src: b.src ?? pic.value } : b)) } };
  if (e.blocks.some((b) => b.type === 'image')) return variants;
  const at = e.blocks[0]?.type === 'header' ? 1 : 0;
  return { ...variants, EMAIL: { ...e, blocks: [...e.blocks.slice(0, at), { type: 'image', src: pic.value, alt: pic.alt }, ...e.blocks.slice(at)] } };
};
// every template is stored as rich text (27 Nov 2026); three advices and notices also go out on paper
const PRINTED = { 'deal.confirmation-advice': 'DISPATCH', 'settlement.advice': 'DISPATCH', 'regulatory.wht-notice': 'HAND' };
const T = (key, name, category, trigger, owner, state, version, variants, extra = {}) => ({ key, name, category, trigger, owner, state, version, languages: ['English'], variants: toRichVariants(withBanner(variants, category, trigger), PRINTED[key]), effective: extra.effective, usedBy: extra.usedBy ?? 0, sends30: extra.sends30 ?? 0, failRate: extra.failRate ?? 0, ackRequired: extra.ackRequired ?? false, codeView: false, ...extra });

const templatesBase = (today) => [
  T('deal.confirmation-advice', 'Deal confirmation advice', 'TRANSACTIONAL', 'deal.booked', P.OPS, 'ACTIVE', 3, {
    EMAIL: { subject: 'Deal confirmation — {{deal.reference}}', blocks: [H, { type: 'heading', text: 'Your deal is confirmed' }, { type: 'text', text: 'Dear {{contact.firstName}},\n\nWe confirm the deal below, booked with {{counterparty.name}} on {{deal.tradeDate}}.' }, { type: 'details', rows: [['Reference', '{{deal.reference}}'], ['Product', '{{deal.product}}'], ['Principal', '{{deal.amount}}'], ['Rate', '{{deal.rate}}'], ['Value date', '{{deal.valueDate}}'], ['Maturity', '{{deal.maturityDate}}']] }, { type: 'callout', tone: 'info', text: 'Please check the details and tell us within 24 hours if anything is wrong.' }, { type: 'button', label: 'Confirm receipt', link: '/ack' }, SIG(), LEGAL] },
    INAPP: { title: 'Deal {{deal.reference}} confirmed', body: '{{deal.product}} · {{deal.amount}} at {{deal.rate}}', action: 'Open the deal' },
  }, { usedBy: 1, sends30: 412, failRate: 0.7, attachments: ['Deal confirmation (PDF, from Insights › Reports)'] }),
  T('settlement.advice', 'Settlement advice (debit / credit)', 'TRANSACTIONAL', 'settlement.completed', P.OPS, 'ACTIVE', 5, {
    EMAIL: { subject: 'Your account has been {{settlement.direction}} — {{deal.reference}}', blocks: [H, { type: 'heading', text: 'Settlement advice' }, { type: 'text', text: 'Dear {{contact.firstName}},\n\nYour account {{settlement.account}} has been {{settlement.direction}} with {{settlement.amount}} for deal {{deal.reference}}.' }, { type: 'details', rows: [['Deal', '{{deal.reference}}'], ['Amount', '{{settlement.amount}}'], ['Account', '{{settlement.account}}'], ['Value date', '{{deal.valueDate}}'], ['Payment reference', '{{settlement.reference}}']] }, SIG('Settlements'), LEGAL] },
    SMS: { text: 'Meristem: {{settlement.amount}} {{settlement.direction}} for {{deal.reference}}, value {{deal.valueDate}}. Ref {{settlement.reference}}.' },
    INAPP: { title: 'Settlement {{settlement.direction}} — {{deal.reference}}', body: '{{settlement.amount}} on {{deal.valueDate}}', action: 'Open Settlement' },
  }, { usedBy: 1, sends30: 1288, failRate: 1.9, sensitive: { SMS: 'Account number left out on SMS' } }),
  T('mm.maturity-reminder', 'Placement maturity reminder', 'MILESTONE', 'mm.maturity', P.OPS, 'ACTIVE', 2, {
    EMAIL: { subject: '{{deal.reference}} matures in {{daysToMaturity}} days', blocks: [H, { type: 'heading', text: 'Your placement matures soon' }, { type: 'text', text: 'Dear {{contact.firstName}},\n\nYour {{deal.product}} {{deal.reference}} of {{deal.amount}} matures on {{deal.maturityDate}}. Maturity proceeds: {{maturity.proceeds}}.' }, { type: 'timeline', steps: ['Booked', 'Settled', 'Accruing', 'Maturity', 'Repaid'], at: 2 }, { type: 'callout', tone: 'action', text: 'To roll over, send your instruction to your dealer, {{dealer.name}}.' }, SIG('Treasury'), LEGAL] },
    SMS: { text: 'Meristem: {{deal.reference}} ({{deal.amount}}) matures {{deal.maturityDate}}. To roll over, call your dealer {{dealer.name}}.' },
    WHATSAPP: { templateName: 'placement_maturity_v2', approval: 'APPROVED', category: 'Utility', body: 'Hello {{1}}, your placement *{{2}}* of {{3}} matures on *{{4}}*. Reply ROLL to roll it over.', map: { 1: 'contact.firstName', 2: 'deal.reference', 3: 'deal.amount', 4: 'deal.maturityDate' }, buttons: ['Roll over', 'Call my dealer'] },
  }, { usedBy: 1, sends30: 236, failRate: 2.4 }),
  T('mm.rollover-instruction', 'Rollover instruction request', 'ACTION', 'mm.rollover-deadline', P.OPS, 'ACTIVE', 1, {
    EMAIL: { subject: 'Action needed: rollover instruction for {{deal.reference}}', blocks: [H, { type: 'heading', text: 'Tell us what to do at maturity' }, { type: 'text', text: 'Dear {{contact.firstName}},\n\n{{deal.reference}} matures on {{deal.maturityDate}}. Please send your instruction by {{instruction.deadline}}.' }, { type: 'callout', tone: 'action', text: 'Without an instruction, principal and interest are paid to your settlement account.' }, { type: 'button', label: 'Acknowledge', link: '/ack' }, SIG('Treasury'), LEGAL] },
    WHATSAPP: { templateName: 'rollover_request_v1', approval: 'APPROVED', category: 'Utility', body: 'Hello {{1}}, {{2}} matures on {{3}}. Please send your rollover instruction by {{4}}.', map: { 1: 'contact.firstName', 2: 'deal.reference', 3: 'deal.maturityDate', 4: 'instruction.deadline' }, buttons: ['Acknowledge'] },
  }, { usedBy: 1, sends30: 58, failRate: 1.1, ackRequired: true }),
  T('fx.value-date-reminder', 'FX value-date reminder', 'MILESTONE', 'fx.value-date', P.OPS, 'ACTIVE', 2, {
    EMAIL: { subject: 'FX deal {{deal.reference}} settles on {{deal.valueDate}}', blocks: [H, { type: 'heading', text: 'Your FX deal settles soon' }, { type: 'details', rows: [['Deal', '{{deal.reference}}'], ['We buy', '{{fx.buy}}'], ['We sell', '{{fx.sell}}'], ['Rate', '{{fx.rate}}'], ['Value date', '{{deal.valueDate}}']] }, { type: 'callout', tone: 'warning', text: 'Please make sure your funds are in place by 12:00 on the value date.' }, SIG('Settlements'), LEGAL] },
    INAPP: { title: 'FX {{deal.reference}} settles {{deal.valueDate}}', body: '{{fx.buy}} against {{fx.sell}}', action: 'Open the deal' },
  }, { usedBy: 1, sends30: 174, failRate: 0.6 }),
  T('bond.coupon-notice', 'Coupon payment notice', 'MILESTONE', 'bond.coupon', P.OPS, 'ACTIVE', 1, {
    EMAIL: { subject: 'Coupon on {{bond.name}} due {{coupon.date}}', blocks: [H, { type: 'heading', text: 'Coupon payment notice' }, { type: 'text', text: 'Dear {{contact.firstName}},\n\nA coupon of {{coupon.amount}} on {{bond.name}} ({{deal.reference}}) is due on {{coupon.date}}.' }, SIG(), LEGAL] },
  }, { usedBy: 1, sends30: 21, failRate: 0 }),
  T('limit.breach-alert', 'Limit breach alert', 'OPERATIONAL', 'limit.breached', P.HEAD, 'ACTIVE', 3, {
    EMAIL: { subject: 'Limit breached: {{limit.name}} at {{limit.utilisation}}', blocks: [H, { type: 'callout', tone: 'danger', text: '{{limit.name}} is at {{limit.utilisation}} after {{deal.reference}}.' }, { type: 'details', rows: [['Limit', '{{limit.amount}}'], ['Excess', '{{limit.excess}}'], ['Deal', '{{deal.reference}}']] }, { type: 'button', label: 'Open Limits', link: '/limits' }, LEGAL] },
    SMS: { text: 'Egora: {{limit.name}} breached at {{limit.utilisation}} by {{deal.reference}}. Excess {{limit.excess}}.' },
    INAPP: { title: 'Limit breached — {{limit.utilisation}}', body: '{{limit.name}} · excess {{limit.excess}}', action: 'Open Limits' },
  }, { usedBy: 1, sends30: 17, failRate: 0 }),
  T('task.assigned', 'Task waiting for you', 'ACTION', 'task.assigned', P.HEAD, 'ACTIVE', 2, {
    INAPP: { title: '{{task.title}}', body: 'From {{task.from}} · {{task.queue}} · due {{task.dueBy}}', action: 'Open in My Work' },
    WEB: { title: 'Task waiting: {{task.title}}', body: 'From {{task.from}}', link: '{{task.link}}' },
    EMAIL: { subject: '{{task.title}}', blocks: [H, { type: 'text', text: '{{task.from}} sent you a task in {{task.queue}}, due {{task.dueBy}}.' }, { type: 'button', label: 'Open My Work', link: '/home' }, LEGAL] },
  }, { usedBy: 1, sends30: 2190, failRate: 0, digest: 'Morning digest at 08:00 for normal priority' }),
  T('accrual.run-incomplete', 'Accrual run incomplete', 'OPERATIONAL', 'accrual.run-incomplete', P.HEAD, 'ACTIVE', 1, {
    INAPP: { title: 'Accrual run {{run.id}} incomplete', body: '{{run.reason}} · {{run.failed}} components failed', action: 'Open Accrual Overview' },
    EMAIL: { subject: 'Accrual run {{run.id}} incomplete', blocks: [H, { type: 'callout', tone: 'danger', text: '{{run.reason}}. {{run.failed}} components were not accrued for {{run.date}}.' }, { type: 'button', label: 'Open Rate Fixings', link: '/operation/accruals/fixings' }, LEGAL] },
  }, { usedBy: 1, sends30: 4, failRate: 0 }),
  T('message.nack', 'SWIFT message rejected (NACK)', 'OPERATIONAL', 'message.nack', P.OPS, 'ACTIVE', 2, {
    INAPP: { title: '{{message.type}} rejected — {{message.reference}}', body: '{{message.reason}}', action: 'Open Outgoing Messages' },
    EMAIL: { subject: 'NACK on {{message.type}} {{message.reference}}', blocks: [H, { type: 'callout', tone: 'danger', text: '{{message.type}} for {{deal.reference}} was rejected: {{message.reason}}.' }, { type: 'button', label: 'Open the message', link: '/messaging/outgoing' }, LEGAL] },
  }, { usedBy: 1, sends30: 9, failRate: 0 }),
  T('security.new-device', 'Sign-in from a new device', 'SECURITY', 'signin.new-device', P.COMPLIANCE, 'ACTIVE', 2, {
    EMAIL: { subject: 'New sign-in to Egora', blocks: [H, { type: 'text', text: 'Hello {{user.firstName}},\n\nYou signed in from {{device.name}} in {{device.location}} at {{device.time}}.' }, { type: 'callout', tone: 'warning', text: 'If this was not you, change your password now and tell IT Support.' }, LEGAL] },
    SMS: { text: 'Egora: new sign-in from {{device.name}}, {{device.location}} at {{device.time}}. Not you? Call IT Support.' },
  }, { usedBy: 1, sends30: 66, failRate: 0 }),
  T('regulatory.wht-notice', 'Withholding tax deduction notice', 'REGULATORY', 'tax.wht-deducted', P.HEAD, 'SUBMITTED', 2, {
    EMAIL: { subject: 'Withholding tax deducted — {{deal.reference}}', blocks: [H, { type: 'heading', text: 'Withholding tax notice' }, { type: 'text', text: 'Dear {{contact.firstName}},\n\nWithholding tax of {{tax.amount}} ({{tax.rate}}) was deducted from the interest on {{deal.reference}}. Certificate {{tax.certificate}} follows.' }, { type: 'details', rows: [['Deal', '{{deal.reference}}'], ['Tax', '{{tax.amount}}'], ['Rate', '{{tax.rate}}'], ['Certificate', '{{tax.certificate}}']] }, SIG('Finance'), LEGAL] },
  }, { usedBy: 1, sends30: 0, previousVersion: 1, submittedBy: P.HEAD }),
  T('cp.maturity-final-notice', 'Promissory note final maturity notice', 'MILESTONE', 'cp.maturity', P.OPS, 'DRAFT', 1, {
    EMAIL: { subject: 'Final notice: {{deal.reference}} matures {{deal.maturityDate}}', blocks: [H, { type: 'heading', text: 'Final maturity notice' }, { type: 'text', text: 'Dear {{contact.firstName}},\n\n{{deal.reference}} for {{deal.amount}} matures on {{deal.maturityDate}}, in {{daysToMaturity}} days. Please make sure funds are available.' }, { type: 'button', label: 'Acknowledge', link: '/ack' }, SIG(), LEGAL] },
    SMS: { text: 'Meristem final notice: {{deal.reference}} for {{deal.amount}} matures {{deal.maturityDate}}. Please fund your account.' },
  }, { ackRequired: true }),
  T('service.maintenance', 'Planned maintenance notice', 'SERVICE', 'service.maintenance', P.OPS, 'APPROVED', 1, {
    EMAIL: { subject: 'Planned maintenance: {{maintenance.window}}', blocks: [H, { type: 'text', text: 'Dear {{contact.firstName}},\n\nEgora will be unavailable during {{maintenance.window}}. {{maintenance.impact}}.' }, SIG('IT Support'), LEGAL] },
    INAPP: { title: 'Planned maintenance', body: '{{maintenance.window}} — {{maintenance.impact}}', action: 'Details' },
  }, { effective: addDays(today, 2) }),
  T('campaign.tbill-auction', 'T-Bill auction invitation', 'CAMPAIGN_PROMO', 'campaign.send', P.MARKETING, 'ACTIVE', 2, {
    EMAIL: { subject: 'Next T-Bill auction: {{auction.date}}', blocks: [H, { type: 'hero', headline: 'Bid in the next T-Bill auction', text: '{{auction.tenors}} — through your Meristem dealer', image: 'Auction banner', alt: 'Treasury bills auction calendar' }, { type: 'text', text: 'Dear {{contact.firstName}},\n\nThe next CBN T-Bill auction is on {{auction.date}}. Send your bids to {{dealer.name}} by 12:00 the day before.' }, { type: 'button', label: 'Send a bid', link: 'https://egora.ng/bid' }, SIG('Meristem Markets'), LEGAL, UNSUB] },
    WHATSAPP: { templateName: 'tbill_auction_v2', approval: 'APPROVED', category: 'Marketing', body: 'Hello {{1}}, the next T-Bill auction is on *{{2}}* ({{3}}). Reply BID to speak to your dealer.', map: { 1: 'contact.firstName', 2: 'auction.date', 3: 'auction.tenors' }, buttons: ['Bid', 'Stop'] },
  }, { usedBy: 1, sends30: 1840, failRate: 3.1, campaignOnly: true }),
  T('campaign.cutoff-change', 'New settlement cut-off times', 'CAMPAIGN_SERVICE', 'campaign.send', P.MARKETING, 'ACTIVE', 1, {
    EMAIL: { subject: 'Our settlement cut-off times change on 1 December', blocks: [H, { type: 'heading', text: 'New cut-off times' }, { type: 'table', columns: ['Product', 'Old cut-off', 'New cut-off'], rows: [['Naira payments (RTGS)', '15:00', '14:00'], ['FX (USD)', '13:00', '12:00'], ['Bonds and T-Bills (CSCS)', '14:00', '14:00']] }, SIG('Treasury Operations'), LEGAL, UNSUB] },
    SMS: { text: 'Meristem: from 1 Dec our cut-offs change — RTGS 14:00, USD 12:00. Details by email. Reply STOP to opt out.' },
  }, { usedBy: 1, sends30: 640, failRate: 1.2, campaignOnly: true }),
  T('campaign.survey', 'Annual counterparty survey', 'CAMPAIGN_PROMO', 'campaign.send', P.MARKETING, 'ACTIVE', 1, {
    EMAIL: { subject: 'Two minutes to tell us how we did', blocks: [H, { type: 'text', text: 'Dear {{contact.firstName}},\n\nHow did Meristem Treasury serve {{counterparty.name}} this year? Five questions, two minutes.' }, { type: 'button', label: 'Start the survey', link: 'https://egora.ng/survey' }, SIG('Meristem Markets'), LEGAL, UNSUB] },
  }, { usedBy: 1, sends30: 0, campaignOnly: true }),
];
// each template carries its notification type code; one in force has an effective date (its last activation)
export const templatesSeed = (today) =>
  templatesBase(today).map((t, i) => ({ ...t, code: codeFor(t.key), effective: t.effective ?? (['ACTIVE', 'RETIRED'].includes(t.state) ? addDays(today, -(30 + ((i * 17) % 60) + t.version * 12)) : undefined) }));

/* ---------- rules (§A7) ---------- */
const R = (id, name, trigger, templateKey, recipients, plan, priority, extra = {}) => ({ id, name, trigger, templateKey, recipients, plan, priority, state: 'ACTIVE', version: 1, conditions: 'Every deal', ack: { required: false }, escalation: '—', dedupe: { key: 'event + recipient + template', window: '10 min' }, digest: 'No', killed: false, ...extra });
export const rulesSeed = () => [
  R('NR-001', 'Deal confirmation to the counterparty', 'deal.booked', 'deal.confirmation-advice', ['Counterparty — treasury contact'], { together: ['EMAIL', 'INAPP'], fallback: ['SMS'] }, 'HIGH', { conditions: 'Product is Money Market, FX, Bonds or T-Bills', version: 3 }),
  R('NR-002', 'Settlement advice', 'settlement.completed', 'settlement.advice', ['Counterparty — settlements contact', 'Counterparty — finance contact'], { together: ['EMAIL'], fallback: ['SMS'] }, 'HIGH', { version: 4 }),
  R('NR-003', 'Limit breach to Risk', 'limit.breached', 'limit.breach-alert', ['Team: Risk Management', 'Dealer on the deal'], { together: ['INAPP', 'EMAIL'], fallback: ['SMS'] }, 'CRITICAL', { conditions: 'Utilisation above 100% (Business Rules: Limit severity)', escalation: 'Not acknowledged in 30 min → Head of Treasury by SMS', ack: { required: true, hours: 0.5, from: 'any' }, version: 2 }),
  R('NR-004', 'Tasks in My Work', 'task.assigned', 'task.assigned', ['Task assignee'], { together: ['INAPP', 'WEB'], fallback: [] }, 'NORMAL', { digest: 'Morning digest at 08:00 (normal priority)', dedupe: { key: 'task id', window: '1 h' } }),
  R('NR-005', 'Accrual run incomplete to Finance', 'accrual.run-incomplete', 'accrual.run-incomplete', ['Team: Finance', 'Team: Treasury Operations'], { together: ['INAPP', 'EMAIL'], fallback: [] }, 'CRITICAL', { ack: { required: true, hours: 2, from: 'any' }, escalation: 'Not acknowledged in 2 h → Head of Finance' }),
  R('NR-006', 'SWIFT NACK to Operations', 'message.nack', 'message.nack', ['Team: Treasury Operations'], { together: ['INAPP', 'EMAIL'], fallback: [] }, 'HIGH'),
  R('NR-007', 'New-device sign-in', 'signin.new-device', 'security.new-device', ['The user signing in'], { together: ['EMAIL', 'SMS'], fallback: [] }, 'CRITICAL', { dedupe: { key: 'user + device', window: '24 h' } }),
  R('NR-008', 'Withholding tax notice', 'tax.wht-deducted', 'regulatory.wht-notice', ['Counterparty — finance contact'], { together: ['EMAIL'], fallback: ['INAPP'] }, 'HIGH', { state: 'PENDING', conditions: 'Interest-bearing deals with WHT above zero' }),
  R('NR-009', 'Processing Cycle failure', 'cycle.failed', 'accrual.run-incomplete', ['Team: IT Support', 'Team: Treasury Operations'], { together: ['INAPP', 'SMS'], fallback: [] }, 'CRITICAL', { killed: true, killedBy: P.HEAD, killedNote: 'Duplicating Processing Cycle alerts; paused while the step names are fixed' }),
];

/* ---------- milestone schedules (§A8.2, §A8.3 in Egora terms) ---------- */
const S = (id, milestone, templateKey, offsets, recipients, extra = {}) => ({ id, milestone, templateKey, offsets, sendTime: '09:00', adjust: 'PREVIOUS', condition: 'Deal still live', stops: ['Liquidated', 'Matured and repaid', 'Cancelled'], recipients, finalTemplateKey: null, finalExtra: null, state: 'ACTIVE', ...extra });
export const schedulesSeed = () => [
  S('MS-01', 'mm.maturity', 'mm.maturity-reminder', [-7, -3, -1, 0, 1], 'Counterparty treasury contact; dealer from T-3', { condition: 'Placement still live; at T+1 only if unpaid', finalExtra: 'From T-3 add the dealer and SMS' }),
  S('MS-02', 'mm.rollover-deadline', 'mm.rollover-instruction', [-5, -2], 'Counterparty treasury contact', { condition: 'No rollover instruction received yet', stops: ['Instruction received', 'Liquidated', 'Cancelled'] }),
  S('MS-03', 'fx.value-date', 'fx.value-date-reminder', [-2, -1], 'Counterparty settlements contact; Treasury Operations', { adjust: 'PREVIOUS', sendTime: '08:00', stops: ['Settled', 'Cancelled'] }),
  S('MS-04', 'bond.coupon', 'bond.coupon-notice', [-7, -1], 'Treasury Operations; investor', { stops: ['Sold', 'Redeemed'] }),
  S('MS-05', 'tbill.maturity', 'mm.maturity-reminder', [-14, -7, -1], 'Investor', { stops: ['Sold', 'Redeemed'] }),
  S('MS-06', 'cp.maturity', 'cp.maturity-final-notice', [-14, -7, -1, 0, 1, 3], 'Issuer; Treasury Operations on the day', { condition: 'Note still outstanding; after the date only if unpaid', finalTemplateKey: 'cp.maturity-final-notice', state: 'DRAFT' }),
  S('MS-07', 'repo.repurchase', 'mm.maturity-reminder', [-3, -1], 'Counterparty treasury contact', { stops: ['Repurchased', 'Cancelled'] }),
  S('MS-08', 'limit.review', 'limit.breach-alert', [-60, -30], 'Risk Management; dealer', { condition: 'Limit not yet reviewed', stops: ['Limit renewed', 'Limit closed'] }),
  S('MS-09', 'kyc.review', 'deal.confirmation-advice', [-30, -7], 'Compliance; dealer', { condition: 'KYC review still open', stops: ['KYC renewed'], state: 'ACTIVE' }),
  S('MS-10', 'rate.reset', 'mm.maturity-reminder', [-2], 'Treasury Operations; counterparty after fixing', { adjust: 'PREVIOUS', sendTime: '10:00', stops: ['Liquidated', 'Matured'] }),
];

// milestone instances on live deals: each reminder sent, scheduled, skipped or cancelled (§A8.4)
const M = (id, scheduleId, subject, counterparty, date, extra = {}) => ({ id, scheduleId, subject, counterparty, date, state: 'OPEN', history: [], ...extra });
export const milestonesSeed = (today) => [
  M('MI-101', 'MS-01', 'MMP2026/0000087', 'Access Bank Plc', addDays(today, 6)),
  M('MI-102', 'MS-01', 'MMP2026/0000091', 'Zenith Bank Plc', addDays(today, 2)),
  M('MI-103', 'MS-01', 'MMP2026/0000079', 'Dangote Cement Plc', addDays(today, -1), { unpaid: true }),
  M('MI-104', 'MS-02', 'MMP2026/0000087', 'Access Bank Plc', addDays(today, 4)),
  M('MI-105', 'MS-03', 'FXS2026/0000123', 'Zenith Bank Plc', addDays(today, 1)),
  M('MI-106', 'MS-03', 'FXS2026/0000219', 'Access Bank Plc', addDays(today, 5)),
  M('MI-107', 'MS-04', 'BND2026/0000045', 'Access Bank Plc', addDays(today, 12)),
  M('MI-108', 'MS-05', 'TBL2026/0000210', 'Fidelity Bank Plc', addDays(today, 15)),
  M('MI-109', 'MS-07', 'RP2026/0005736', 'Folorunso Isaac', addDays(today, 3)),
  M('MI-110', 'MS-01', 'MMP2026/0000066', 'Stanbic IBTC Bank Plc', addDays(today, 9), { state: 'STOPPED', stoppedBy: 'Deal liquidated', stoppedAt: `${addDays(today, -1)}T15:20:00.000Z` }),
  M('MI-111', 'MS-08', 'Counterparty — Access Bank Plc', 'Access Bank Plc', addDays(today, 40)),
  M('MI-112', 'MS-01', 'MMP2026/0000102', 'United Bank for Africa Plc', addDays(today, 3), { history: [{ at: `${addDays(today, -2)}T11:05:00.000Z`, by: P.DEALER, note: `Maturity moved from ${addDays(today, -4)} to ${addDays(today, 3)} (deal amended); pending reminders recalculated` }] }),
];

/* ---------- counterparty contacts, consent, preferences (§A9) ---------- */
const C = (id, name, org, purpose, extra = {}) => ({ id, name, org, purpose, email: extra.email ?? `${name.split(' ')[0].toLowerCase()}.${name.split(' ').slice(-1)[0].toLowerCase()}@${org.toLowerCase().replace(/\b(plc|limited|ltd|bank|of|the|for)\b/g, '').replace(/[^a-z]/g, '')}.com`, phone: extra.phone ?? `+234 80${String(hash(name) % 100000000).padStart(8, '0')}`, whatsapp: extra.whatsapp ?? true, consent: { EMAIL: true, SMS: true, WHATSAPP: extra.whatsapp !== false, INAPP: true, WEB: false, ...(extra.consent ?? {}) }, marketing: { EMAIL: false, SMS: false, WHATSAPP: false, ...(extra.marketing ?? {}) }, marketingSource: extra.marketingSource ?? null, prefs: { language: 'English', quiet: '21:00 – 07:00', digest: false, channels: extra.channels ?? 'Email first', ...(extra.prefs ?? {}) }, topics: extra.topics ?? [], tags: extra.tags ?? [], suppressed: extra.suppressed ?? [], unsubscribedAll: false, policyHold: extra.policyHold ?? null, verified: extra.verified ?? true, ...extra.more });
export const contactsSeed = () => [
  C('CT-01', 'Ngozi Eze', 'Zenith Bank Plc', 'Treasury', { tags: ['Bank', 'Interbank', 'T-Bills', 'Active 12m'], marketing: { EMAIL: true, WHATSAPP: true }, marketingSource: 'Onboarding form, wording v3, 14 Mar 2026', topics: ['Auctions and market updates', 'Regulatory updates', 'Surveys'] }),
  C('CT-02', 'Tunde Bakare', 'Zenith Bank Plc', 'Settlements', { tags: ['Bank', 'Interbank', 'Active 12m'] }),
  C('CT-03', 'Ifeoma Nwosu', 'Access Bank Plc', 'Treasury', { tags: ['Bank', 'Interbank', 'T-Bills', 'Bonds', 'Active 12m'], marketing: { EMAIL: true }, marketingSource: 'Treasury seminar sign-up, wording v3, 2 Jun 2026', topics: ['Auctions and market updates', 'Events and seminars'] }),
  C('CT-04', 'Bola Adeyemi', 'Access Bank Plc', 'Finance', { tags: ['Bank', 'Active 12m'], suppressed: ['EMAIL'], more: { bounce: 'Hard bounce — mailbox does not exist' } }),
  C('CT-05', 'Chika Obi', 'Dangote Cement Plc', 'Treasury', { tags: ['Corporate', 'Money Market', 'Promissory Notes', 'Active 12m'], marketing: { EMAIL: true, SMS: true }, marketingSource: 'Relationship review, wording v3, 9 Jan 2026', topics: ['Product news', 'Auctions and market updates', 'Events and seminars', 'Surveys'] }),
  C('CT-06', 'Musa Danjuma', 'Dangote Cement Plc', 'Authorised signatory', { tags: ['Corporate', 'Active 12m'], whatsapp: false }),
  C('CT-07', 'Yetunde Afolabi', 'Fidelity Bank Plc', 'Treasury', { tags: ['Bank', 'T-Bills', 'Active 12m'], marketing: { EMAIL: true }, marketingSource: 'Website preference centre, wording v3, 30 Aug 2026', topics: ['Auctions and market updates'] }),
  C('CT-08', 'Emeka Okonkwo', 'Stanbic IBTC Bank Plc', 'Treasury', { tags: ['Bank', 'Interbank', 'FX'], prefs: { digest: true } }),
  C('CT-09', 'Aisha Bello', 'United Bank for Africa Plc', 'Settlements', { tags: ['Bank', 'FX', 'Active 12m'], suppressed: ['SMS'], more: { bounce: 'SMS: number on the do-not-disturb register' } }),
  C('CT-10', 'Kemi Adebayo', 'Ecobank Nigeria Ltd', 'Treasury', { tags: ['Bank', 'Dormant'], policyHold: 'Dormant counterparty' }),
  C('CT-11', 'Femi Ogunleye', 'Debt Management Office', 'Finance', { tags: ['Government', 'Bonds'], whatsapp: false }),
  C('CT-12', 'Olumide Shittu', 'Lafarge Africa Plc', 'Treasury', { tags: ['Corporate', 'Money Market', 'New 90d'], marketing: { EMAIL: true, WHATSAPP: true }, marketingSource: 'Onboarding form, wording v3, 2 Oct 2026', topics: ['Product news', 'Events and seminars', 'Surveys'] }),
  C('CT-13', 'Halima Yusuf', 'Nestlé Nigeria Plc', 'Treasury', { tags: ['Corporate', 'Promissory Notes', 'New 90d'], marketing: { EMAIL: true }, marketingSource: 'Onboarding form, wording v3, 21 Oct 2026', topics: ['Product news', 'Auctions and market updates'] }),
  C('CT-14', 'Segun Alabi', 'MTN Nigeria Plc', 'Treasury', { tags: ['Corporate', 'Money Market', 'FX', 'Active 12m'], policyHold: 'Open complaint' }),
  C('CT-15', 'Grace Okoro', 'Guaranty Trust Bank Ltd', 'Treasury', { tags: ['Bank', 'Interbank', 'T-Bills', 'Active 12m'], marketing: { EMAIL: true, SMS: true, WHATSAPP: true }, marketingSource: 'Onboarding form, wording v2, 11 Nov 2025', topics: ['Auctions and market updates', 'Regulatory updates', 'Events and seminars'] }),
  C('CT-16', 'Adeola Odeku', 'Adeola Odeku', 'Individual investor', { tags: ['Individual', 'T-Bills', 'Active 12m'], marketing: { EMAIL: true, WHATSAPP: true }, marketingSource: 'Account opening, wording v3, 5 May 2026', topics: ['Auctions and market updates'] }),
];

export const suppressionsSeed = (now) => [
  { id: 'SP-01', contactId: 'CT-04', channel: 'EMAIL', address: 'bola.adeyemi@access.com', reason: 'Hard bounce — mailbox does not exist', at: ago(now, 60 * 30), source: 'Provider bounce webhook' },
  { id: 'SP-02', contactId: 'CT-09', channel: 'SMS', address: '+234 8033 210 554', reason: 'Do-not-disturb register', at: ago(now, 60 * 24 * 6), source: 'SMS gateway' },
  { id: 'SP-03', contactId: 'CT-10', channel: 'WHATSAPP', address: '+234 8090 112 731', reason: 'Not on WhatsApp', at: ago(now, 60 * 24 * 12), source: 'WhatsApp platform' },
  { id: 'SP-04', contactId: 'CT-14', channel: 'EMAIL', address: 'marketing-only', reason: 'Unsubscribed from all promotional messages', at: ago(now, 60 * 24 * 20), source: 'One-click unsubscribe' },
];

/* ---------- audiences (§A15.4): criteria over contact tags ---------- */
export const audiencesSeed = (today) => [
  { id: 'AU-01', name: 'T-Bill investors — banks and individuals', criteria: { any: ['T-Bills'], none: ['Dormant'] }, topic: 'Auctions and market updates', promotional: true, owner: 'Tolu Bankole', approvedBy: 'Femi Adewale', snapshotAt: `${addDays(today, -3)}T08:00:00.000Z`, kind: 'Segment' },
  { id: 'AU-02', name: 'All active counterparties', criteria: { any: ['Active 12m', 'New 90d'], none: [] }, topic: null, promotional: false, owner: 'Tolu Bankole', approvedBy: 'Femi Adewale', kind: 'Segment' },
  { id: 'AU-03', name: 'New corporate counterparties (90 days)', criteria: { all: ['Corporate', 'New 90d'], none: [] }, topic: 'Product news', promotional: true, owner: 'Tolu Bankole', approvedBy: 'Femi Adewale', kind: 'Segment' },
  { id: 'AU-04', name: 'Corporate treasurers — CP issuers and investors', criteria: { all: ['Corporate'], any: ['Promissory Notes', 'Money Market'] }, topic: 'Product news', promotional: true, owner: 'Tolu Bankole', approvedBy: null, kind: 'Segment' },
  { id: 'AU-05', name: 'Treasury seminar invitees', criteria: { ids: ['CT-01', 'CT-03', 'CT-05', 'CT-12', 'CT-15'] }, topic: 'Events and seminars', promotional: true, owner: 'Tolu Bankole', approvedBy: 'Femi Adewale', kind: 'Static list', attestation: 'Invitees gave consent at the 2026 seminar sign-up (wording v3)' },
];

/* ---------- campaigns (§A15) ---------- */
export const campaignsSeed = (today, now) => [
  {
    id: 'CMP-001', name: 'Q1 T-Bill auction calendar', kind: 'PROMOTIONAL', objective: 'More bids through Meristem in the Q1 auctions', owner: 'Tolu Bankole', source: 'CBN Q1 2027 auction calendar', audienceId: 'AU-01', templateKey: 'campaign.tbill-auction', channels: ['EMAIL', 'WHATSAPP'], secondChannel: false,
    schedule: { start: `${addDays(today, -2)}T09:00`, end: addDays(today, 5), window: '09:00 – 17:00 recipient time', businessDaysOnly: true, batch: 250, rate: '50 a minute' },
    cap: '2 promotional messages a week per contact', goal: { event: 'Auction bid submitted (Deals › T-Bills)', days: 14 }, budget: { estimate: 185000, cap: 250000, spent: 121400, ccy: 'NGN' }, tracking: { links: true, opens: false },
    approvals: { content: { by: P.COMPLIANCE, at: ago(now, 60 * 24 * 4) }, audience: { by: P.HEAD, at: ago(now, 60 * 24 * 4) }, launch: { by: P.HEAD, at: ago(now, 60 * 24 * 3) } },
    state: 'RUNNING', createdBy: 'Tolu Bankole', createdAt: ago(now, 60 * 24 * 7),
    variants: [{ key: 'A', label: 'Subject: "Next T-Bill auction: 3 Dec"', share: 10, sent: 120, clicked: 19, converted: 6 }, { key: 'B', label: 'Subject: "Bid by Tuesday — 364-day T-Bills"', share: 10, sent: 120, clicked: 27, converted: 9 }],
    winner: null, testEnds: ago(now, -60 * 5),
    snapshot: { targeted: 2480, excluded: 312, control: 124, reasons: { 'No marketing consent': 188, 'Unsubscribed': 41, 'Address suppressed': 29, 'Frequency cap reached': 32, 'Dormant counterparty': 22 } },
    stats: { sent: 1840, delivered: 1782, bounced: 21, opened: null, clicked: 214, converted: 61, unsubscribed: 9, complaints: 1, controlConvRate: 1.2 },
    batches: [{ n: 1, at: ago(now, 60 * 49), size: 240, state: 'Sent', note: 'Test share (variants A and B)' }, { n: 2, at: ago(now, 60 * 26), size: 800, state: 'Sent' }, { n: 3, at: ago(now, 60 * 3), size: 800, state: 'Sent' }, { n: 4, at: ago(now, -60 * 20), size: 516, state: 'Waiting' }],
    autoPause: { bounce: '5%', complaints: '0.3%', unsubscribes: '2% in a batch', errors: '10%', budget: 'NGN 250,000' },
  },
  {
    id: 'CMP-002', name: 'New settlement cut-off times', kind: 'SERVICE', objective: 'Every active counterparty knows the new cut-offs before 1 December', owner: 'Tolu Bankole', source: 'Treasury Operations circular TO-2026-14', audienceId: 'AU-02', templateKey: 'campaign.cutoff-change', channels: ['EMAIL', 'SMS'], secondChannel: true,
    schedule: { start: `${addDays(today, -9)}T10:00`, end: addDays(today, -7), window: '09:00 – 17:00', businessDaysOnly: true, batch: 500, rate: '100 a minute' },
    cap: 'Not counted (service)', goal: { event: 'Link clicked', days: 7 }, budget: { estimate: 64000, cap: 80000, spent: 58200, ccy: 'NGN' }, tracking: { links: true, opens: false },
    approvals: { content: { by: P.COMPLIANCE, at: ago(now, 60 * 24 * 11) }, audience: { by: P.HEAD, at: ago(now, 60 * 24 * 11) }, launch: { by: P.HEAD, at: ago(now, 60 * 24 * 10) } },
    state: 'COMPLETED', createdBy: 'Tolu Bankole', createdAt: ago(now, 60 * 24 * 14), variants: [], winner: null,
    snapshot: { targeted: 655, excluded: 15, control: 0, reasons: { 'Address suppressed': 9, 'Open complaint': 6 } },
    stats: { sent: 640, delivered: 628, bounced: 8, opened: null, clicked: 402, converted: 402, unsubscribed: 2, complaints: 0, controlConvRate: null },
    batches: [{ n: 1, at: ago(now, 60 * 24 * 9), size: 500, state: 'Sent' }, { n: 2, at: ago(now, 60 * 24 * 9 - 5), size: 140, state: 'Sent' }],
    autoPause: { bounce: '5%', complaints: '0.3%', unsubscribes: '2% in a batch', errors: '10%', budget: 'NGN 80,000' },
  },
  {
    id: 'CMP-003', name: 'Annual counterparty survey', kind: 'SURVEY', objective: 'Service score from at least 30% of active counterparties', owner: 'Tolu Bankole', source: 'Annual service review 2026', audienceId: 'AU-02', templateKey: 'campaign.survey', channels: ['EMAIL'], secondChannel: false,
    schedule: { start: `${addDays(today, 4)}T10:00`, end: addDays(today, 18), window: '10:00 – 16:00', businessDaysOnly: true, batch: 300, rate: '60 a minute' },
    cap: '2 promotional messages a week per contact', goal: { event: 'Survey completed', days: 14 }, budget: { estimate: 22000, cap: 30000, spent: 0, ccy: 'NGN' }, tracking: { links: true, opens: false },
    approvals: { content: { by: P.COMPLIANCE, at: ago(now, 60 * 24 * 1) }, audience: { by: P.HEAD, at: ago(now, 60 * 24 * 1) }, launch: { by: P.HEAD, at: ago(now, 60 * 20) } },
    state: 'SCHEDULED', createdBy: 'Tolu Bankole', createdAt: ago(now, 60 * 24 * 5), variants: [], winner: null,
    snapshot: null, stats: null, batches: [], autoPause: { bounce: '5%', complaints: '0.3%', unsubscribes: '2% in a batch', errors: '10%', budget: 'NGN 30,000' },
  },
  {
    id: 'CMP-004', name: 'Welcome — new corporate counterparties', kind: 'LIFECYCLE', objective: 'First deal within 30 days of onboarding', owner: 'Tolu Bankole', source: 'Corporate onboarding playbook', audienceId: 'AU-03', templateKey: 'campaign.tbill-auction', channels: ['EMAIL', 'WHATSAPP'], secondChannel: false,
    schedule: { start: `${addDays(today, -30)}T09:00`, end: addDays(today, 60), window: '09:00 – 17:00', businessDaysOnly: true, batch: 50, rate: '20 a minute' },
    cap: '2 promotional messages a week per contact', goal: { event: 'First deal booked (Deals)', days: 30 }, budget: { estimate: 15000, cap: 20000, spent: 6100, ccy: 'NGN' }, tracking: { links: true, opens: false },
    approvals: { content: { by: P.COMPLIANCE, at: ago(now, 60 * 24 * 33) }, audience: { by: P.HEAD, at: ago(now, 60 * 24 * 33) }, launch: { by: P.HEAD, at: ago(now, 60 * 24 * 31) } },
    state: 'RUNNING', createdBy: 'Tolu Bankole', createdAt: ago(now, 60 * 24 * 35), variants: [], winner: null,
    journey: [
      { kind: 'SEND', label: 'Day 0 — Welcome and Egora portal guide', channel: 'EMAIL', at: 12 },
      { kind: 'WAIT', label: 'Wait 3 days', at: 12 },
      { kind: 'SEND', label: 'Day 3 — How to book a placement with your dealer', channel: 'WHATSAPP', at: 9 },
      { kind: 'WAIT', label: 'Wait 7 days', at: 9 },
      { kind: 'BRANCH', label: 'Booked a deal?', yes: 'Exit — converted', no: 'Continue', at: 6 },
      { kind: 'TASK', label: 'Day 10 — Task for the dealer: call the counterparty', at: 4 },
      { kind: 'EXIT', label: 'Exit on the first deal, unsubscribe or day 30', at: 7 },
    ],
    snapshot: { targeted: 12, excluded: 0, control: 0, reasons: {} },
    stats: { sent: 21, delivered: 21, bounced: 0, opened: null, clicked: 11, converted: 5, unsubscribed: 0, complaints: 0, controlConvRate: null },
    batches: [], autoPause: { bounce: '5%', complaints: '0.3%', unsubscribes: '2% in a batch', errors: '10%', budget: 'NGN 20,000' },
  },
  {
    id: 'CMP-005', name: 'Commercial paper programme launch', kind: 'PROMOTIONAL', objective: 'Ten CP subscriptions from corporate treasurers', owner: 'Tolu Bankole', source: 'Product launch note PL-2026-07', audienceId: 'AU-04', templateKey: 'campaign.tbill-auction', channels: ['EMAIL'], secondChannel: false,
    schedule: { start: `${addDays(today, 6)}T10:00`, end: addDays(today, 20), window: '09:00 – 17:00', businessDaysOnly: true, batch: 200, rate: '40 a minute' },
    cap: '2 promotional messages a week per contact', goal: { event: 'CP subscription booked (Deals › Promissory Notes)', days: 21 }, budget: { estimate: 38000, cap: 50000, spent: 0, ccy: 'NGN' }, tracking: { links: true, opens: false },
    approvals: { content: null, audience: null, launch: null },
    state: 'IN_REVIEW', createdBy: 'Adeola Odeku', createdAt: ago(now, 60 * 26), variants: [{ key: 'A', label: 'Call to action: "Subscribe"', share: 15 }, { key: 'B', label: 'Call to action: "Talk to your dealer"', share: 15 }], winner: null,
    snapshot: null, stats: null, batches: [], autoPause: { bounce: '5%', complaints: '0.3%', unsubscribes: '2% in a batch', errors: '10%', budget: 'NGN 50,000' },
    checklist: { seedTest: true, guardrails: true, reach: true, consent: true, links: true, unsubscribe: true, budget: true },
  },
  {
    id: 'CMP-006', name: 'Year-end processing notice', kind: 'SERVICE', objective: 'Counterparties know the holiday cut-offs and last dealing day', owner: 'Tolu Bankole', source: 'Treasury Operations circular TO-2026-16', audienceId: 'AU-02', templateKey: 'campaign.cutoff-change', channels: ['EMAIL', 'SMS'], secondChannel: true,
    schedule: { start: `${addDays(today, 14)}T10:00`, end: addDays(today, 16), window: '09:00 – 17:00', businessDaysOnly: true, batch: 500, rate: '100 a minute' },
    cap: 'Not counted (service)', goal: { event: 'Link clicked', days: 7 }, budget: { estimate: 66000, cap: 80000, spent: 0, ccy: 'NGN' }, tracking: { links: true, opens: false },
    approvals: { content: null, audience: null, launch: null }, state: 'DRAFT', createdBy: 'Tolu Bankole', createdAt: ago(now, 60 * 5), variants: [], winner: null,
    snapshot: null, stats: null, batches: [], autoPause: { bounce: '5%', complaints: '0.3%', unsubscribes: '2% in a batch', errors: '10%', budget: 'NGN 80,000' },
  },
];

/* ---------- providers and controls (§A6, §A12, §B7) ---------- */
export const providersSeed = (now) => [
  { id: 'PR-E1', channel: 'EMAIL', name: 'MailRelay (primary)', role: 'Primary', circuit: 'CLOSED', p95: '2.1 s', delivery: 98.6, cost: 2.5, lastWebhook: ago(now, 1) },
  { id: 'PR-E2', channel: 'EMAIL', name: 'PostBridge (secondary)', role: 'Secondary', circuit: 'CLOSED', p95: '3.4 s', delivery: 98.1, cost: 3.1, lastWebhook: ago(now, 44) },
  { id: 'PR-S1', channel: 'SMS', name: 'TextHub NG (primary)', role: 'Primary', circuit: 'HALF_OPEN', p95: '6.8 s', delivery: 93.2, cost: 4.0, lastWebhook: ago(now, 6), note: 'Recovering from a 40-minute outage this morning; 14 messages failed over to the secondary' },
  { id: 'PR-S2', channel: 'SMS', name: 'RouteSMS Africa (secondary)', role: 'Secondary', circuit: 'CLOSED', p95: '4.9 s', delivery: 96.7, cost: 4.6, lastWebhook: ago(now, 3) },
  { id: 'PR-W1', channel: 'WHATSAPP', name: 'WhatsApp Business Platform', role: 'Primary', circuit: 'CLOSED', p95: '1.8 s', delivery: 97.4, cost: 6.5, lastWebhook: ago(now, 2) },
  { id: 'PR-I1', channel: 'INAPP', name: 'Egora In-App', role: 'Built in', circuit: 'CLOSED', p95: '0.2 s', delivery: 100, cost: 0, lastWebhook: ago(now, 0) },
  { id: 'PR-B1', channel: 'WEB', name: 'Browser push (Web Push)', role: 'Built in', circuit: 'CLOSED', p95: '0.6 s', delivery: 88.0, cost: 0, lastWebhook: ago(now, 9) },
];

export const settingsSeed = () => ({
  environment: 'Production',
  sandbox: false,
  sandboxRecipients: 'qa-notifications@egora.ng · +234 800 000 0000',
  quietHours: { from: '21:00', to: '07:00', channels: 'SMS and WhatsApp (non-critical)' },
  frequencyCap: { perDay: 6, channels: 'Per channel, non-critical' },
  promoCap: 2,
  digestTime: '08:00',
  dedupeWindow: '10 min',
  ackLinkHours: 72,
  killed: { channels: [], templates: [], rules: ['NR-009'] },
});

/* ---------- notifications and their messages (§A10, §B6) ---------- */
const ORGS = [
  ['Zenith Bank Plc', 'Ngozi Eze', 'CT-01'], ['Access Bank Plc', 'Ifeoma Nwosu', 'CT-03'], ['Dangote Cement Plc', 'Chika Obi', 'CT-05'], ['Fidelity Bank Plc', 'Yetunde Afolabi', 'CT-07'],
  ['Stanbic IBTC Bank Plc', 'Emeka Okonkwo', 'CT-08'], ['United Bank for Africa Plc', 'Aisha Bello', 'CT-09'], ['Lafarge Africa Plc', 'Olumide Shittu', 'CT-12'], ['Guaranty Trust Bank Ltd', 'Grace Okoro', 'CT-15'],
];
const DEALS = ['MMP2026/0000087', 'FXS2026/0000123', 'MMP2026/0000091', 'BND2026/0000045', 'FXS2026/0000219', 'MMP2026/0000079', 'SDF2026/0000057', 'MFD2026/0000234'];
const PROV = { EMAIL: 'MailRelay', SMS: 'TextHub NG', WHATSAPP: 'WhatsApp Business', INAPP: 'Egora In-App', WEB: 'Web Push' };
const addr = (ch, name, org) => (ch === 'EMAIL' ? `${name.split(' ')[0].toLowerCase()}.${name.split(' ')[1]?.toLowerCase()}@${org.toLowerCase().replace(/\b(plc|limited|ltd|bank|of|the|for)\b/g, '').replace(/[^a-z]/g, '')}.com` : ch === 'SMS' || ch === 'WHATSAPP' ? `+234 80${String(hash(name) % 100000000).padStart(8, '0')}` : name);

function msg(nid, i, ch, address, at, kind, extra = {}) {
  const id = `${nid}-M${i}`;
  const ref = ch === 'INAPP' ? id : `${ch.slice(0, 2)}${(hash(id) % 1e9).toString(36).toUpperCase()}`;
  const ev = [{ at, state: 'QUEUED', note: 'Created' }];
  let state = 'QUEUED';
  let failure = null;
  const t = (m) => after(at, m);
  if (kind === 'ok' || kind === 'read') {
    ev.push({ at: t(0.1), state: 'SENT', note: `Accepted by ${PROV[ch]}` }, { at: t(0.6), state: 'DELIVERED', note: ch === 'INAPP' ? 'Item created in the inbox' : 'Delivery receipt' });
    state = 'DELIVERED';
    if (kind === 'read') {
      ev.push({ at: t(14), state: 'READ', note: ch === 'WHATSAPP' ? 'Read receipt' : ch === 'INAPP' ? 'Opened' : 'Link clicked' });
      state = 'READ';
    }
  } else if (kind === 'bounce') {
    ev.push({ at: t(0.1), state: 'SENT', note: `Accepted by ${PROV[ch]}` }, { at: t(1.5), state: 'UNDELIVERABLE', note: ch === 'EMAIL' ? '550 5.1.1 Mailbox does not exist' : 'Invalid number' });
    state = 'UNDELIVERABLE';
    failure = { cls: 'ADDRESS', reason: ch === 'EMAIL' ? 'Hard bounce — mailbox does not exist' : 'Invalid number' };
  } else if (kind === 'dnd') {
    ev.push({ at: t(0.1), state: 'UNDELIVERABLE', note: 'Rejected: do-not-disturb register' });
    state = 'UNDELIVERABLE';
    failure = { cls: 'POLICY', reason: 'Number on the do-not-disturb register' };
  } else if (kind === 'retry') {
    ev.push({ at: t(0.1), state: 'FAILED', note: 'Provider timeout (TextHub NG)' }, { at: t(0.6), state: 'FAILED', note: 'Retry 1 of 3 — rate limited' });
    state = 'FAILED';
    failure = { cls: 'TRANSIENT', reason: 'Provider timeout; next retry in 10 min' };
  } else if (kind === 'outage') {
    ev.push({ at: t(0.1), state: 'FAILED', note: 'Circuit open on TextHub NG' }, { at: t(40), state: 'UNDELIVERABLE', note: 'Retries exhausted during the provider outage' });
    state = 'UNDELIVERABLE';
    failure = { cls: 'OUTAGE', reason: 'Provider outage — retries exhausted' };
  } else if (kind === 'expired') {
    ev.push({ at: t(0.1), state: 'SENT', note: `Accepted by ${PROV[ch]}` }, { at: t(240), state: 'EXPIRED', note: 'No delivery within 4 h' });
    state = 'EXPIRED';
    failure = { cls: 'EXPIRED', reason: 'Not delivered within its time-to-live' };
  } else if (kind === 'sent') {
    ev.push({ at: t(0.1), state: 'SENT', note: `Accepted by ${PROV[ch]}; no receipt yet` });
    state = 'SENT';
  }
  return { id, channel: ch, address, provider: PROV[ch], providerRef: ref, state, failure, events: ev, resendOf: null, ...extra };
}

const N = (o) => ({ language: 'English', ackRequired: false, ack: null, escalations: [], state: 'PENDING', ...o, contentHash: `sha256:${(hash(o.id + o.templateKey) >>> 0).toString(16).padStart(8, '0')}${(hash(o.templateKey + o.id) >>> 0).toString(16).padStart(8, '0')}` });

export function notificationsSeed(today, now) {
  const out = [];
  let k = 0;
  const id = () => `NTF-${today.slice(2, 4)}${today.slice(5, 7)}${today.slice(8, 10)}-${String(++k).padStart(4, '0')}`;
  const cp = (i) => ORGS[i % ORGS.length];
  // settlement advices and confirmations: the steady flow
  for (let i = 0; i < 26; i++) {
    const [org, name, cid] = cp(i);
    const nid = id();
    const at = ago(now, 20 + i * 47);
    const conf = i % 3 === 0;
    const templateKey = conf ? 'deal.confirmation-advice' : 'settlement.advice';
    const kind = i === 4 ? 'bounce' : i === 9 ? 'retry' : i % 5 === 1 ? 'read' : 'ok';
    const ms = [msg(nid, 1, 'EMAIL', addr('EMAIL', name, org), at, kind)];
    if (conf) ms.push(msg(nid, 2, 'INAPP', `${org} — Egora portal`, at, i % 2 ? 'read' : 'ok'));
    if (kind === 'bounce') ms.push(msg(nid, 2, 'SMS', addr('SMS', name, org), after(at, 2), 'ok', { fallbackOf: `${nid}-M1` }));
    out.push(N({ id: nid, templateKey, templateVersion: conf ? 3 : 5, ruleId: conf ? 'NR-001' : 'NR-002', category: 'TRANSACTIONAL', priority: 'HIGH', trigger: conf ? 'deal.booked' : 'settlement.completed', subject: DEALS[i % DEALS.length], recipient: { name, org, contactId: cid, kind: 'Counterparty', purpose: conf ? 'Treasury' : 'Settlements' }, createdAt: at, messages: ms }));
  }
  // milestone reminders: sent, read, failed over, acknowledgement awaited / overdue / given
  const rem = [
    ['mm.maturity-reminder', 'MS-01', 'MMP2026/0000087', 1, ['EMAIL', 'WHATSAPP'], ['ok', 'read'], 120],
    ['mm.maturity-reminder', 'MS-01', 'MMP2026/0000091', 0, ['EMAIL', 'SMS', 'WHATSAPP'], ['ok', 'outage', 'read'], 300],
    ['mm.maturity-reminder', 'MS-01', 'MMP2026/0000079', 2, ['EMAIL', 'SMS'], ['read', 'ok'], 60 * 26],
    ['fx.value-date-reminder', 'MS-03', 'FXS2026/0000123', 0, ['EMAIL', 'INAPP'], ['ok', 'read'], 90],
    ['fx.value-date-reminder', 'MS-03', 'FXS2026/0000219', 5, ['EMAIL', 'INAPP'], ['dnd', 'ok'], 60 * 5],
  ];
  rem.forEach(([templateKey, ruleId, subject, ci, chs, kinds, mins]) => {
    const [org, name, cid] = cp(ci);
    const nid = id();
    const at = ago(now, mins);
    out.push(N({ id: nid, templateKey, templateVersion: 2, ruleId, category: 'MILESTONE', priority: 'NORMAL', trigger: templateKey.startsWith('fx') ? 'fx.value-date' : 'mm.maturity', subject, recipient: { name, org, contactId: cid, kind: 'Counterparty', purpose: 'Treasury' }, createdAt: at, messages: chs.map((ch, j) => msg(nid, j + 1, ch, addr(ch, name, org), at, kinds[j])) }));
  });
  const acks = [
    [1, 'MMP2026/0000087', 60 * 20, null],
    [0, 'MMP2026/0000091', 60 * 30, null],
    [2, 'MMP2026/0000079', 60 * 50, { by: 'Chika Obi', mechanism: 'Email link', from: '102.89.34.17 · Lagos' }],
    [7, 'MMP2026/0000102', 60 * 3, null],
  ];
  acks.forEach(([ci, subject, mins, ack]) => {
    const [org, name, cid] = cp(ci);
    const nid = id();
    const at = ago(now, mins);
    const due = after(at, 60 * 24);
    out.push(N({ id: nid, templateKey: 'mm.rollover-instruction', templateVersion: 1, ruleId: 'MS-02', category: 'ACTION', priority: 'HIGH', trigger: 'mm.rollover-deadline', subject, recipient: { name, org, contactId: cid, kind: 'Counterparty', purpose: 'Treasury' }, createdAt: at, ackRequired: true, ackDue: due, ack: ack ? { ...ack, at: after(at, 95) } : null, escalations: !ack && due < now.toISOString() ? [{ at: due, to: 'Dealer on the deal (Adeola Odeku)', note: 'Acknowledgement overdue — call the counterparty' }] : [], messages: [msg(nid, 1, 'EMAIL', addr('EMAIL', name, org), at, 'read'), msg(nid, 2, 'WHATSAPP', addr('WHATSAPP', name, org), at, 'ok')] }));
  });
  // staff: tasks, alerts, security (in-app first) — some to the signed-in user (the notification centre)
  const staff = [
    ['task.assigned', 'NR-004', 'ACTION', 'NORMAL', 'task.assigned', 'Approve deal FXS2026/0000123', P.OPS, 12, false, 'unread'],
    ['limit.breach-alert', 'NR-003', 'OPERATIONAL', 'CRITICAL', 'limit.breached', 'Counterparty — Zenith Bank Plc', P.OPS, 35, true, 'unread'],
    ['accrual.run-incomplete', 'NR-005', 'OPERATIONAL', 'CRITICAL', 'accrual.run-incomplete', 'ACC-2026-11-20-01', P.OPS, 60 * 24 * 6, true, 'ack'],
    ['message.nack', 'NR-006', 'OPERATIONAL', 'HIGH', 'message.nack', 'EG261125869500', P.OPS, 160, false, 'read'],
    ['task.assigned', 'NR-004', 'ACTION', 'NORMAL', 'task.assigned', 'Review limit request LR-0042', P.OPS, 240, false, 'read'],
    ['security.new-device', 'NR-007', 'SECURITY', 'CRITICAL', 'signin.new-device', 'Chrome on Windows', P.OPS, 60 * 20, false, 'read'],
    ['task.assigned', 'NR-004', 'ACTION', 'NORMAL', 'task.assigned', 'Approve amendment on LND2026/0000098', P.HEAD, 50, false, 'unread'],
    ['limit.breach-alert', 'NR-003', 'OPERATIONAL', 'CRITICAL', 'limit.breached', 'Counterparty — Access Bank Plc', P.HEAD, 60 * 26, true, 'overdue'],
  ];
  staff.forEach(([templateKey, ruleId, category, priority, trigger, subject, person, mins, ackRequired, st]) => {
    const nid = id();
    const at = ago(now, mins);
    const ms = [msg(nid, 1, 'INAPP', person, at, st === 'unread' ? 'ok' : 'read')];
    if (category !== 'ACTION') ms.push(msg(nid, 2, category === 'SECURITY' ? 'SMS' : 'EMAIL', category === 'SECURITY' ? '+234 803 555 0142' : `${person.split(' ')[0].toLowerCase()}@meristem.com.ng`, at, 'ok'));
    const due = ackRequired ? after(at, templateKey === 'limit.breach-alert' ? 30 : 120) : null;
    out.push(N({ id: nid, templateKey, templateVersion: 2, ruleId, category, priority, trigger, subject, recipient: { name: person, org: 'Meristem Securities', kind: 'Staff', purpose: 'Staff' }, createdAt: at, ackRequired, ackDue: due, ack: st === 'ack' ? { by: person, at: after(at, 22), mechanism: 'In-App button', from: 'Egora · signed in' } : null, escalations: st === 'overdue' ? [{ at: due, to: 'Head of Treasury', note: 'Not acknowledged in 30 min — told by SMS' }] : [], messages: ms }));
  });
  // the morning SMS outage: failed and waiting for a bulk resend; suppressed, skipped, held, expired, cancelled
  for (let i = 0; i < 5; i++) {
    const [org, name, cid] = cp(i + 2);
    const nid = id();
    const at = ago(now, 60 * 5 + i * 3);
    out.push(N({ id: nid, templateKey: 'settlement.advice', templateVersion: 5, ruleId: 'NR-002', category: 'TRANSACTIONAL', priority: 'HIGH', trigger: 'settlement.completed', subject: DEALS[(i + 3) % DEALS.length], recipient: { name, org, contactId: cid, kind: 'Counterparty', purpose: 'Settlements' }, createdAt: at, outage: true, messages: [msg(nid, 1, 'SMS', addr('SMS', name, org), at, 'outage')] }));
  }
  const odd = [
    ['SUPPRESSED', 'Bola Adeyemi', 'Access Bank Plc', 'CT-04', 'Email address suppressed (hard bounce); no other channel allowed — contact exception raised'],
    ['SKIPPED', 'Emeka Okonkwo', 'Stanbic IBTC Bank Plc', 'CT-08', 'Re-checked at send time: MMP2026/0000066 was liquidated — reminder skipped'],
    ['DEFERRED', 'Aisha Bello', 'United Bank for Africa Plc', 'CT-09', 'Raised at 22:10; held for quiet hours, sends at 07:00'],
    ['CANCELLED', 'Grace Okoro', 'Guaranty Trust Bank Ltd', 'CT-15', 'Cancelled by Pamela Ogochukwu: duplicate after a deal amendment'],
  ];
  odd.forEach(([state, name, org, cid, note], i) => {
    const nid = id();
    out.push(N({ id: nid, templateKey: i === 1 ? 'mm.maturity-reminder' : 'settlement.advice', templateVersion: i === 1 ? 2 : 5, ruleId: i === 1 ? 'MS-01' : 'NR-002', category: i === 1 ? 'MILESTONE' : 'TRANSACTIONAL', priority: i === 1 ? 'NORMAL' : 'HIGH', trigger: i === 1 ? 'mm.maturity' : 'settlement.completed', subject: i === 1 ? 'MMP2026/0000066' : DEALS[i], recipient: { name, org, contactId: cid, kind: 'Counterparty', purpose: 'Settlements' }, createdAt: ago(now, 60 * (7 + i * 4)), state, note, messages: [] }));
  });
  {
    const [org, name, cid] = cp(3);
    const nid = id();
    const at = ago(now, 60 * 9);
    out.push(N({ id: nid, templateKey: 'settlement.advice', templateVersion: 5, ruleId: 'NR-002', category: 'TRANSACTIONAL', priority: 'HIGH', trigger: 'settlement.completed', subject: 'MMP2026/0000079', recipient: { name, org, contactId: cid, kind: 'Counterparty', purpose: 'Settlements' }, createdAt: at, messages: [msg(nid, 1, 'SMS', addr('SMS', name, org), at, 'expired'), msg(nid, 2, 'EMAIL', addr('EMAIL', name, org), at, 'sent')] }));
  }
  return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/* ---------- approvals waiting in Home › My Work ---------- */
export const approvalsSeed = (now) => [
  { id: 'NA-01', kind: 'TEMPLATE', subjectId: 'regulatory.wht-notice', summary: 'Withholding tax deduction notice v2 — certificate number and rate added', requestedBy: P.HEAD, requestedAt: ago(now, 60 * 3), status: 'PENDING', needs: 'Compliance approver' },
  { id: 'NA-02', kind: 'CAMPAIGN', subjectId: 'CMP-005', summary: 'Commercial paper programme launch — content, audience and launch', requestedBy: 'Adeola Odeku', requestedAt: ago(now, 60 * 20), status: 'PENDING', needs: 'Content (Compliance) · audience (data owner) · launch' },
  { id: 'NA-03', kind: 'BULK_RESEND', subjectId: 'outage', summary: 'Resend 5 settlement SMS that failed during the TextHub NG outage', requestedBy: P.RATES, requestedAt: ago(now, 60 * 2), status: 'PENDING', needs: 'Supervisor', filter: { outage: true } },
  { id: 'NA-04', kind: 'ACK_ON_BEHALF', subjectId: null, summary: 'Acknowledgement by phone for the rollover request on MMP2026/0000091 (Ngozi Eze, 10:42)', requestedBy: P.BO, requestedAt: ago(now, 45), status: 'PENDING', needs: 'Four-eyes', evidence: 'Call recording REC-26112-0418' },
  { id: 'NA-05', kind: 'RULE', subjectId: 'NR-008', summary: 'Withholding tax notice rule — new', requestedBy: P.HEAD, requestedAt: ago(now, 60 * 3), status: 'PENDING', needs: 'Second person' },
];
