/*
 * Option lists of the workflow builder's properties panel (Business Process › Workflows › builder).
 * Built from "Kachasi Workflow Builder: Right-Hand Configuration Panel" (22 Nov 2026), with Egora's treasury
 * equivalents of the trade-finance lists. Library lists (queues, APIs, rules, events, checklist items, templates,
 * agents, skills) still come from the Business Process library (data/bpLibrary.js).
 */

import { DEAL_PRODUCTS } from './dealProducts.js';
import { FAMILY_TABS, familyOf } from './dealFamilies.js';
import { FAMILY_FIELDS, labelOf } from './dealFamilyFields.js';
import { WORKFLOW_PRODUCTS } from './businessProcess.js';

/* ---------- panel defaults (library ids) ---------- */

export const PANEL_DEFAULTS = {
  queue: 'TIQ01', // Treasury input queue
  role: 'Treasury dealer',
  escalateQueue: 'BOA03', // the authorisation queue
  failQueue: 'EXC07', // Exceptions queue
  api: 'API-001',
  transformRule: 'TR-001',
  decisionRule: 'DR-001',
  meanwhileEvent: 'EVT-004',
  template: 'TPL-001',
  agent: 'AGT-003', // Drafting assistant
};

/* ---------- §1.4 the step families (hover on the panel's icon tile) ---------- */

export const STEP_FAMILY = {
  participant: 'People',
  system: 'Systems',
  api: 'Systems',
  transform: 'Data',
  decision: 'Flow',
  parallel: 'Flow',
  wait: 'Timing',
  repeat: 'Flow',
  reusable: 'Templates',
  message: 'Messages',
  agent: 'AI',
};

/* ---------- §2.1 roles by department ("Who in the queue can do it") ---------- */

export const ROLE_DEPARTMENTS = [
  { name: 'Treasury Dealing', roles: ['Treasury dealer', 'Treasury officer', 'Senior dealer', 'Chief dealer', 'FX dealer', 'Money market dealer', 'Fixed income dealer', 'Derivatives dealer', 'Corporate sales dealer', 'Head of treasury', 'Deputy head of treasury'] },
  { name: 'Treasury Back Office', roles: ['Back office officer', 'Back office authoriser', 'Back office supervisor', 'Deal confirmation officer', 'Settlements officer', 'Settlements supervisor', 'Reconciliation officer', 'Nostro reconciliation officer', 'Head of treasury operations', 'Treasury operations analyst', 'Custody officer'] },
  { name: 'Market & Credit Risk', roles: ['Risk officer', 'Market risk analyst', 'Market risk manager', 'Credit risk officer', 'Credit risk manager', 'Limits officer', 'Counterparty risk analyst', 'Liquidity risk analyst', 'Chief risk officer', 'Model validation analyst'] },
  { name: 'Treasury Middle Office', roles: ['Middle office analyst', 'Middle office supervisor', 'Product control analyst', 'P&L analyst', 'Valuation analyst', 'Rate setter', 'Market data officer', 'Treasury performance analyst', 'Head of middle office', 'Independent price verification analyst'] },
  { name: 'Compliance & Financial Crime', roles: ['Compliance officer', 'AML analyst', 'Sanctions screening officer', 'KYC analyst', 'Chief compliance officer', 'Regulatory reporting officer', 'Financial crime investigator', 'Conduct risk officer', 'Trade surveillance analyst', 'Compliance supervisor'] },
  { name: 'Finance & Accounting', roles: ['Financial controller', 'Accountant', 'GL reconciliation officer', 'Treasury accountant', 'Tax officer', 'Finance manager', 'Chief financial officer', 'IFRS 9 analyst', 'Management accountant', 'Payables officer'] },
  { name: 'Corporate & Institutional Banking', roles: ['Relationship manager', 'Senior relationship manager', 'Head of corporate banking', 'Institutional sales officer', 'Client service officer', 'Transaction banking officer', 'Credit analyst', 'Portfolio manager', 'Head of institutional banking', 'Customer onboarding officer'] },
  { name: 'Branch Operations & Front Office', roles: ['Branch operations officer', 'Branch manager', 'Customer service officer', 'Cash officer', 'Teller supervisor', 'Branch authoriser', 'Front office officer', 'Regional operations manager', 'Service manager', 'Branch compliance officer'] },
  { name: 'Internal Control & Audit', roles: ['Internal control', 'Internal control officer', 'Internal auditor', 'IT auditor', 'Head of internal audit', 'Operational risk officer', 'Fraud analyst', 'Control testing analyst', 'Audit supervisor', 'Quality assurance officer'] },
  { name: 'IT Systems & Architecture', roles: ['Administrator', 'System administrator', 'Application support analyst', 'Integration engineer', 'Database administrator', 'Security administrator', 'Solution architect', 'Treasury systems analyst', 'IT service manager', 'Release manager'] },
];
export const ALL_ROLES = ROLE_DEPARTMENTS.flatMap((d) => d.roles);

/* ---------- §14.6 workflow data fields ("comes from", Decision fields) ---------- */

export const WORKFLOW_DATA_FIELDS = [
  'Deal.reference',
  'Deal.amount',
  'Deal.amountUsdEquivalent',
  'Deal.currency',
  'Deal.tradeDate',
  'Deal.valueDate',
  'Deal.maturityDate',
  'Deal.rate',
  'Deal.book',
  'Counterparty.id',
  'Counterparty.name',
  'Counterparty.bic',
  'Counterparty.country',
  'Limit.facilityNumber',
  'System.limitThreshold',
  'Settlement.account',
  'Settlement.nostroAccount',
  'Transaction.chargeTotal',
  'Transaction.narration',
  'SWIFT.messageType',
  'SWIFT.formattedPayload',
  'SWIFT.messageUserReference',
  'Dealer.name',
];

// an API input's "comes from" by its library mapping (the deal field labels of data/bpLibrarySeeds.js)
const FROM_LABEL = {
  'Deal reference': 'Deal.reference',
  'Deal amount': 'Deal.amount',
  Currency: 'Deal.currency',
  'Value date': 'Deal.valueDate',
  'Trade date': 'Deal.tradeDate',
  'Maturity date': 'Deal.maturityDate',
  Counterparty: 'Counterparty.bic',
  'Rate or price': 'Deal.rate',
  'Transformation result': 'SWIFT.formattedPayload',
};
export const dataFieldFor = (from) => FROM_LABEL[from] ?? WORKFLOW_DATA_FIELDS[0];

/* ---------- §5.2b Decision: a simple condition ---------- */

export const CONDITION_OPERATORS = ['is above', 'is below', 'is', 'is not'];
export const FIRST_CONDITION = { field: 'Deal.amountUsdEquivalent', op: 'is above', value: '1,000,000', path: 'Two levels' };
export const NEW_CONDITION = { field: 'Deal.amount', op: 'is above', value: '1,000,000' };
export const OTHERWISE_PATH = 'One level';

/* ---------- §7 Wait ---------- */

// Wait › Incoming event, by the workflow's action
export const WAIT_EVENTS = {
  settle: ['Counterparty confirms settlement', 'Funds received from counterparty', 'SWIFT MT910 credit advice received', 'Payment instruction released', 'Court injunction issued'],
  amendCreate: ['Counterparty confirms the deal', 'Counterparty responds to amendment', 'Signed deal ticket received'],
  other: ['Counterparty responds to query', 'Counterparty confirms the deal', 'Counterparty responds to amendment', 'Signed deal ticket received'],
};
export const waitEventsFor = (actionId) => (['settle', 'close', 'manual-posting'].includes(actionId) ? WAIT_EVENTS.settle : ['amend', 'create'].includes(actionId) ? WAIT_EVENTS.amendCreate : WAIT_EVENTS.other);
export const WAIT_DATES = ['Value date', 'Maturity date', 'Settlement due date'];
export const WAIT_UNITS = [
  { value: 'minutes', label: 'Minutes' },
  { value: 'hours', label: 'Hours' },
  { value: 'business days', label: 'Business days' },
];
export const NO_RESPONSE_TARGET = 'Send counterparty chaser (MT399)';

/* ---------- §2.5 Target time, §3.5 Wait up to ---------- */

export const SLA_UNITS = [
  { value: 'minutes', label: 'Minutes' },
  { value: 'hours', label: 'Hours' },
  { value: 'days', label: 'Days' },
];
export const REPLY_UNITS = [
  { value: 'minutes', label: 'Minutes' },
  { value: 'hours', label: 'Hours' },
];

/* ---------- §8 Repeat for each ---------- */

export const REPEAT_OVER = ['Settlement legs', 'Cash flows', 'Coupon dates'];

/* ---------- §10 Send message ---------- */

export const MESSAGE_TEMPLATES = ['Deal confirmation', 'Settlement advice', 'Amendment notification', 'Payment confirmation advice', 'Payment received advice'];
export const RECIPIENT_GROUPS = [
  { group: 'From the deal', party: true, items: ['Counterparty contact', 'Counterparty back office', 'Broker', 'Custodian', 'Correspondent bank', 'Settlement bank', 'Relationship manager'] },
  { group: 'People in the bank', items: ['Tunde Bakare (Treasury dealer)', 'Ifeanyi Okafor (Back office officer)', 'Aisha Bello (Risk officer)', 'Ngozi Eze (Head of treasury)', 'Pamela Ogochukwu (Back office supervisor)'] },
  { group: 'Teams', items: ['Treasury desk', 'Back office team', 'Settlements team', 'Risk team', 'Relationship management'] },
];
export const DEAL_PARTIES = RECIPIENT_GROUPS[0].items;

/* ---------- §11 AI agent: the three abilities (§14.8) ---------- */

export const AGENT_ABILITIES = {
  'AGT-001': {
    ability: 'Check documents',
    reads: ['Attached documents', 'Signed deal ticket', 'Incoming SWIFT message'],
    checks: ['Deal terms on this deal', 'Counterparty master agreement (ISDA / GMRA)', 'Counterparty instructions', 'The SSI directory', 'Internal dealing mandate'],
    gives: 'Findings, each with the document, the field, what each side says and the rule',
    wont: ['Decide to accept or refuse', 'Approve anything', 'Send or post anything', 'Change deal data'],
  },
  'AGT-002': {
    ability: 'Read & fill fields',
    reads: ['Attached documents', 'Signed deal ticket', 'Incoming SWIFT message'],
    checks: ['Deal fields to fill', 'Counterparty master data'],
    gives: 'Filled-in fields, each with where it was found and how sure it is',
    wont: ['Make up missing values', 'Approve anything', 'Send or post anything', 'Save fields without a person confirming'],
  },
  'AGT-003': {
    ability: 'Draft messages',
    reads: ['Captured deal data', 'Findings from an earlier step'],
    checks: ['Deal data', 'Message templates', 'SWIFT standards (MT)'],
    gives: 'A draft for a person to edit and approve',
    wont: ['Send the draft', 'Approve anything', 'Invent terms not in the deal'],
  },
};
// words in an instruction that ask for something no agent may do
export const AGENT_FORBIDDEN = [
  { words: ['approve', 'authorise', 'authorize', 'sign off'], text: 'approve' },
  { words: ['send', 'email', 'dispatch', 'publish'], text: 'send or publish anything' },
  { words: ['post', 'book the entries'], text: 'post anything' },
];
export const AUTONOMY_LEVELS = [
  { value: 'Advise', label: 'Advise only — a person decides', short: 'Advise only' },
  { value: 'Suggest', label: 'Suggest — a person accepts or changes it', short: 'Suggest' },
  { value: 'Autonomous', label: 'Act on its own within limits', short: 'Act on its own', locked: true },
];

/* ---------- §12 If things go wrong ---------- */

export const FAIL_TARGETS = [
  { value: 'EXC07', label: 'Exceptions queue' },
  { value: 'BOA03', label: 'Authorisation queue' },
  { value: 'TIQ01', label: 'Treasury input queue' },
];
export const FLAG_FOR_RESEND = 'resend';

/* ---------- §2.3 What they can change: the form sections of the workflow's product ---------- */

const GENERIC_SECTIONS = [
  { id: 'transaction', label: 'Transaction details', fields: ['Deal reference', 'Product', 'Trade date', 'Value date', 'Amount', 'Currency'] },
  { id: 'parties', label: 'Parties', fields: ['Counterparty', 'Broker', 'Dealer'] },
  { id: 'terms', label: 'Terms and conditions', fields: ['Rate', 'Tenor', 'Maturity date'] },
  { id: 'documents', label: 'Documents', fields: ['External documents'] },
  { id: 'charges', label: 'Charges', fields: ['Charge code', 'Charge amount'] },
  { id: 'settlement', label: 'Settlement', fields: ['Settlement account', 'Settlement method', 'SSI'] },
];

const safeLabel = (d) => {
  try {
    return labelOf(d, {}, {});
  } catch {
    return d.key;
  }
};

// [{ id, label, fields: [label] }] — the deal form's sections (groups of fields, then field-less tabs)
export function formSectionsFor(productId) {
  const product = WORKFLOW_PRODUCTS.find((p) => p.id === productId);
  const dealId = DEAL_PRODUCTS.find((p) => p.name === product?.name)?.id;
  const family = dealId ? familyOf(dealId) : 'legacy';
  const fields = FAMILY_FIELDS[family];
  if (!fields) return GENERIC_SECTIONS;
  const tabs = FAMILY_TABS[family] ?? [];
  const out = [];
  for (const d of fields) {
    const id = `${d.tab}:${d.group ?? 'Other'}`;
    let sec = out.find((x) => x.id === id);
    if (!sec) out.push((sec = { id, label: d.group ?? tabs.find((t) => t.id === d.tab)?.label ?? 'Other', fields: [] }));
    const label = safeLabel(d);
    if (label && !sec.fields.includes(label)) sec.fields.push(label);
  }
  for (const t of tabs) if (!fields.some((d) => d.tab === t.id)) out.push({ id: `${t.id}:`, label: t.label, fields: [] });
  // the same group name on two tabs reads as "Tab · Group"
  return out.map((s) => (out.filter((x) => x.label === s.label).length > 1 ? { ...s, label: `${tabs.find((t) => `${t.id}:` === s.id.split(':')[0] + ':')?.label ?? ''} · ${s.label}` } : s));
}
