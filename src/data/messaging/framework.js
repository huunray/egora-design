/*
 * Messaging Framework (BRD EGR-BRD-MSG-001 v1.0, 29 Oct 2026): the domain data every set-up screen reads.
 * Drop-downs come from here (configuration, not code): events, the 14 message types, receiver roles, contact types,
 * address types, gateways, formats and which ones fit together, SD and audit filters, languages, processing orgs,
 * product types, the validation texts (§6.11, used word for word) and the MT / MX catalogue (Appendix A).
 */
import { DEAL_CATEGORIES, DEAL_PRODUCTS } from '../../config/dealProducts.js';

// ---------- product types (field 1): ALL, a product group (Egora's deal categories) or one product ----------
export const PRODUCT_TYPES = [
  { value: 'ALL', label: 'ALL', level: 'all' },
  ...DEAL_CATEGORIES.map((c) => ({ value: `group:${c.id}`, label: `${c.name} (group)`, level: 'group', group: c.id })),
  ...DEAL_PRODUCTS.map((p) => ({ value: p.id, label: p.name, level: 'product', group: p.category })),
];
export const productLabel = (v) => PRODUCT_TYPES.find((p) => p.value === v)?.label ?? v;
export const productLevel = (v) => PRODUCT_TYPES.find((p) => p.value === v)?.level ?? 'product';

// ---------- events (field 2): trade status, transfer status, exception and the others (MSG-04) ----------
export const EVENT_GROUPS = [
  { group: 'Trade status', events: ['ACTIVATED_TRADE', 'CONFIRMED_TRADE', 'AMENDED_TRADE', 'CANCELLED_TRADE', 'EXERCISED_TRADE', 'MATURED_TRADE'] },
  { group: 'Transfer status', events: ['AUTHORISED_PAYMENT', 'AUTHORISED_RECEIPT', 'VERIFIED_PAYMENT', 'VERIFIED_RECEIPT', 'SETTLED_TRANSFER'] },
  { group: 'Rates and securities', events: ['AUTHORISED_RATE_RESET', 'AUTHORISED_PRICE_FIXING', 'AUTHORISED_SEC_DELIVERY', 'AUTHORISED_SEC_RECEIPT'] },
  { group: 'Exception status', events: ['EX_MARGIN_CALL', 'EX_FAILED_SETTLEMENT'] },
  { group: 'Others', events: ['FX_VALUATION', 'LIQUIDATED_POSITION', 'ACCOUNT_STATEMENT'] },
];
export const EVENT_TYPES = EVENT_GROUPS.flatMap((g) => g.events);

// ---------- the 14 message types (field 3, §7.1) ----------
export const MESSAGE_KINDS = [
  { code: 'CONFIRM', family: 'Confirmations', what: 'The legal confirmation of a trade’s economic terms: parties, amounts, rates, dates, settlement accounts, governing law and signatory.', starts: 'ACTIVATED_TRADE', to: 'Counterparty confirmation contact. Trade date for FX and money market; T+1 at most for other products.', swift: 'MT 300, 305, 320, 360, 361; fxtr.014' },
  { code: 'SUPPLEMENT', family: 'Confirmations', what: 'Amended confirmation, sent when an audit-filter field changes after confirmation. Quotes the original reference and highlights the changed fields.', starts: 'Audit filter (§6.7)', to: 'Same recipients as the original CONFIRM.', swift: 'Amended version of the original' },
  { code: 'EXERCISE_NOTICE', family: 'Confirmations', what: 'Tells the option counterparty that an option was exercised: reference, exercise date, notional, strike, settlement instructions and amount.', starts: 'EXERCISED_TRADE', to: 'Counterparty legal or operations contact, inside the exercise window.', swift: 'Document' },
  { code: 'TICKET', family: 'Confirmations', what: 'Internal trade ticket: full economics, booking references, book, trader and system trade ID. Never sent outside.', starts: 'Any trade status with internal visibility', to: 'Internal FILE gateway or internal e-mail only.', swift: 'Internal document', internalOnly: true },
  { code: 'PAYMENTMSG', family: 'Payments and settlements', what: 'Instruction to the settlement agent to pay: reference, value date, currency, amount, ordering party, beneficiary, purpose code, correspondent instructions.', starts: 'AUTHORISED_PAYMENT', to: 'The agent, by FILE, e-mail or SWIFT.', swift: 'MT 103, 202, 202 COV; pacs.008, pacs.009' },
  { code: 'RECEIPTMSG', family: 'Payments and settlements', what: 'Instruction to the agent to receive an amount. Mirror of PAYMENTMSG for the receiving side.', starts: 'AUTHORISED_RECEIPT', to: 'The agent.', swift: 'MT 210; camt.057' },
  { code: 'RECEIPT_ADVICE', family: 'Payments and settlements', what: 'Pre-advice to the counterparty that a payment is due: expected date, currency, amount, remitting party, agent account to credit.', starts: 'VERIFIED_RECEIPT, or a schedule such as T-1', to: 'Counterparty operations contact, before value date.', swift: 'Document' },
  { code: 'PAYMENT_ADVICE', family: 'Payments and settlements', what: 'Mirror of RECEIPT_ADVICE from the payer’s side: reminds the counterparty of an outgoing payment.', starts: 'VERIFIED_PAYMENT, or a schedule such as T-1', to: 'Counterparty operations contact.', swift: 'Document' },
  { code: 'SEC_DELIVERYMSG', family: 'Payments and settlements', what: 'Instruction to the custodian or CSD to deliver securities: ISIN, quantity, settlement date, accounts, DvP or FoP flag, amount if DvP.', starts: 'AUTHORISED_SEC_DELIVERY', to: 'Custodian, by FILE, SWIFT or e-mail.', swift: 'MT 542, 543; sese.023' },
  { code: 'SEC_RECEIPTMSG', family: 'Payments and settlements', what: 'Instruction to the custodian or CSD to receive securities. Mirror of SEC_DELIVERYMSG.', starts: 'AUTHORISED_SEC_RECEIPT', to: 'Custodian.', swift: 'MT 540, 541; sese.023' },
  { code: 'RATE_RESET', family: 'Rates and fixings', what: 'New floating rate and payment for the next period: reference, reset date, index, tenor, spread, all-in rate, day-count, period, amount.', starts: 'AUTHORISED_RATE_RESET', to: 'Counterparty rates contact, at least 2 business days before payment.', swift: 'MT 362' },
  { code: 'PRICE_FIXING_ADVICE', family: 'Rates and fixings', what: 'Price fixing on a commodity-, inflation- or index-linked trade: fixing date, index, value, payment amount and direction.', starts: 'AUTHORISED_PRICE_FIXING', to: 'Counterparty operations contact, as the trade documents say.', swift: 'Document' },
  { code: 'ACCOUNT_STATEMENT', family: 'Accounts and margin', what: 'Periodic statement of debits and credits with opening and closing balances, value dates and references.', starts: 'Scheduled job', to: 'Client statement contact, by e-mail or FILE.', swift: 'MT 940, 950; camt.053' },
  { code: 'MC_STATEMENT', family: 'Accounts and margin', what: 'Margin call under a credit support annex: valuation date, portfolio value, threshold, minimum transfer, collateral held, call amount, eligible collateral, deadline.', starts: 'Margin call calculation, or EX_MARGIN_CALL', to: 'Counterparty collateral contact, by the agreed call time (often 10:00 local).', swift: 'MT 503' },
];
export const MESSAGE_KIND_CODES = MESSAGE_KINDS.map((k) => k.code);
export const messageKind = (code) => MESSAGE_KINDS.find((k) => k.code === code);

// ---------- who sends and who receives (fields 4 to 8, §6.5) ----------
export const PROCESSING_ORGS = [
  { value: 'ALL', label: 'ALL', parent: null },
  { value: 'MERISTEM-GROUP', label: 'Meristem Group (parent)', parent: null, contacts: ['SWIFT', 'SETTLEMENT', 'PAYMENT', 'CONFIRMATION', 'DEFAULT'] },
  { value: 'MERISTEM-LAGOS-TREASURY', label: 'Meristem Lagos Treasury', parent: 'MERISTEM-GROUP', contacts: ['SWIFT', 'SETTLEMENT', 'PAYMENT', 'CONFIRMATION', 'DEFAULT'] },
  { value: 'MERISTEM-ABUJA-TREASURY', label: 'Meristem Abuja Treasury', parent: 'MERISTEM-GROUP', contacts: ['SWIFT', 'DEFAULT'] },
  { value: 'MERISTEM-ASSET-MGMT', label: 'Meristem Asset Management', parent: 'MERISTEM-GROUP', contacts: ['SETTLEMENT', 'DEFAULT'] },
];
export const RECEIVERS = ['ALL', 'Zenith Bank Plc', 'Access Bank Plc', 'Guaranty Trust Bank', 'First Bank of Nigeria', 'United Bank for Africa', 'Stanbic IBTC Bank', 'Citibank N.A.', 'Standard Chartered Bank', 'Central Bank of Nigeria', 'Central Securities Clearing System'];
export const RECEIVER_ROLES = ['CounterParty', 'Processing Organization', 'Agent', 'ConfirmReceiver'];
export const CONTACT_TYPES = ['SWIFT', 'SETTLEMENT', 'PAYMENT', 'CONFIRMATION', 'COLLATERAL', 'STATEMENT', 'RATES', 'DEFAULT'];
export const UNIVERSAL_SENDER_BIC = 'MERINGLAXXX';

// ---------- how it is sent (fields 9 to 13, §6.6) ----------
export const LANGUAGES = [
  { value: 'EN', label: 'EN – English' },
  { value: 'FR', label: 'FR – French' },
  { value: 'DE', label: 'DE – German' },
  { value: 'ES', label: 'ES – Spanish' },
  { value: 'AR', label: 'AR – Arabic (right to left)' },
];
export const ADDRESS_TYPES = ['SWIFT', 'EMAIL', 'FAX', 'SFTP', 'FILE', 'DTCC'];
export const FORMAT_TYPES = ['CSV', 'DTCC', 'HTML', 'PDF', 'TEXT', 'SWIFT', 'XML', 'SWIFT – Near leg', 'SWIFT – Far leg'];
// Address Type → Gateway → formats allowed, and what the contact must have (MSG-13). Only these rows are allowed.
export const COMPATIBILITY = [
  { address: 'SWIFT', gateway: 'SWIFT', formats: ['SWIFT', 'XML', 'SWIFT – Near leg', 'SWIFT – Far leg'], contact: 'A valid BIC' },
  { address: 'EMAIL', gateway: 'EMAIL', formats: ['PDF', 'HTML', 'TEXT', 'CSV', 'XML'], contact: 'A valid e-mail address' },
  { address: 'FAX', gateway: 'FAX', formats: ['PDF', 'TEXT'], contact: 'A fax number' },
  { address: 'SFTP', gateway: 'SFTP', formats: ['PDF', 'XML', 'CSV', 'TEXT'], contact: 'Host, folder and key reference' },
  { address: 'FILE', gateway: 'FILE', formats: ['PDF', 'HTML', 'TEXT', 'CSV', 'XML'], contact: 'A folder or share path' },
  { address: 'DTCC', gateway: 'DTCC', formats: ['DTCC', 'XML'], contact: 'A DTCC participant ID' },
];
export const gatewaysFor = (address) => COMPATIBILITY.filter((r) => r.address === address).map((r) => r.gateway);
export const formatsFor = (address, gateway) => COMPATIBILITY.find((r) => r.address === address && r.gateway === gateway)?.formats ?? [];

// ---------- gateways and networks (§5.2): one plug-in adapter each (CAT-08); health for the status page (GWY-04) ----------
export const GATEWAYS = [
  { id: 'SWIFT', name: 'SWIFT FIN (Alliance Access or Gateway)', region: 'Global', use: 'All MT categories. Legacy backbone of interbank messaging.', phase: 1, adapter: 'GatewaySWIFTSender', health: 'Connected', primary: 'SAA-LOS-01', secondary: 'SAA-ABJ-02' },
  { id: 'SWIFT-MX', name: 'SWIFT MX / ISO 20022 (FINplus, CBPR+, HVPS+)', region: 'Global', use: 'pacs, pain, camt, fxtr and admi messages. Master format for payments.', phase: 1, adapter: 'GatewaySWIFTSender', health: 'Connected', primary: 'SAG-LOS-01', secondary: 'SAG-ABJ-02' },
  { id: 'GPI', name: 'SWIFT gpi', region: 'Global', use: 'End-to-end payment tracking (UETR), stop and recall.', phase: 1, adapter: 'GatewayGPISender', health: 'Connected' },
  { id: 'FILE', name: 'FILE', region: 'Internal', use: 'PDF, XML and CSV saved to a file system or shared storage.', phase: 1, adapter: 'GatewayFILESender', health: 'Connected' },
  { id: 'SFTP', name: 'SFTP', region: 'Global', use: 'Secure file delivery to agents and counterparties.', phase: 1, adapter: 'GatewaySFTPSender', health: 'Degraded', note: 'Custodian host slow to answer since 08:40 (retrying)' },
  { id: 'EMAIL', name: 'EMAIL (SMTP with TLS)', region: 'Global', use: 'PDF and HTML documents to counterparty and client contacts.', phase: 1, adapter: 'EMAILSender', health: 'Connected' },
  { id: 'REST', name: 'REST API and JMS (ERP, core banking)', region: 'Internal', use: 'GL postings, position and cash-flow feeds, camt messages.', phase: 1, adapter: 'GatewayJMSSender', health: 'Connected' },
  { id: 'DTCC', name: 'DTCC format and gateway registration', region: 'USA', use: 'DTCC format type and adapter registered and tested. Production link is in Phase 3.', phase: 1, adapter: 'GatewayDTCCSender', health: 'Connected' },
  { id: 'FEDWIRE', name: 'Fedwire Funds Service', region: 'USA', use: 'USD high-value transfers. ISO 20022 live since 14 July 2025.', phase: 2 },
  { id: 'CHIPS', name: 'CHIPS', region: 'USA', use: 'USD clearing for international payments. ISO 20022 since April 2024.', phase: 2 },
  { id: 'SEPA', name: 'SEPA (EPC)', region: 'Europe', use: 'SCT, SCT Inst, SDD Core and B2B. ISO 20022 XML.', phase: 2 },
  { id: 'T2', name: 'T2 (formerly TARGET2)', region: 'Europe', use: 'EUR high-value RTGS. ISO 20022 native since 20 March 2023.', phase: 2 },
  { id: 'CHAPS', name: 'CHAPS', region: 'UK', use: 'GBP high-value payments. ISO 20022 since 19 June 2023.', phase: 2 },
  { id: 'EUROCLEAR', name: 'Euroclear Bank', region: 'Europe, Global', use: 'International CSD. MT 5xx and sese/semt messages.', phase: 2 },
  { id: 'CLEARSTREAM', name: 'Clearstream', region: 'Europe, Global', use: 'CSD. MT 5xx and ISO 20022 securities messages.', phase: 2 },
  { id: 'BLOOMBERG', name: 'Bloomberg (TOMS) by FIX', region: 'Global', use: 'Inbound trade capture. FIX 4.4 and 5.0 SP2.', phase: 2 },
  { id: 'FXALL', name: 'LSEG (Refinitiv) FXall and matching by FIX', region: 'Global', use: 'Inbound FX trade feed.', phase: 2 },
  { id: 'CLS', name: 'CLS Bank', region: 'Global', use: 'FX netting and payment-versus-payment settlement.', phase: 2 },
  { id: 'FAX', name: 'FAX', region: 'Legacy', use: 'PDF documents to legacy counterparties.', phase: 2 },
  { id: 'DTC', name: 'DTCC / DTC settlement (production)', region: 'USA', use: 'US securities settlement.', phase: 3 },
  { id: 'MARKITSERV', name: 'MarkitSERV (FpML)', region: 'Global', use: 'OTC derivative confirmation and matching.', phase: 3 },
  { id: 'CREST', name: 'CREST (Euroclear UK)', region: 'UK, Ireland', use: 'UK and Irish securities settlement.', phase: 3 },
  { id: 'REGIONAL', name: 'Regional rails: NIBSS, PAPSS, SADC-RTGS', region: 'Africa', use: 'Local payment systems, added as plug-in adapters with their rule packs.', phase: 3 },
  { id: 'LITE2', name: 'SWIFT Alliance Lite2 and Cloud (certification)', region: 'Global', use: 'Alternative SWIFT connectivity, certified in Phase 3.', phase: 3 },
];
// Phase 1 is what is delivered now: only those gateways are offered in set-up drop-downs
export const DELIVERED_PHASE = 1;
export const liveGateways = () => GATEWAYS.filter((g) => g.phase <= DELIVERED_PHASE);
// the sender adapter (Screen 2 fields 9 to 11): Method → <AddressType>Sender; Gateway → Gateway<Gateway>Sender; both → <AddressType>Gateway<Gateway>Sender; JMS → GatewayJMSSender
export const REGISTERED_ADAPTERS = ['EMAILSender', 'SWIFTSender', 'FILESender', 'SFTPSender', 'GatewayFILESender', 'GatewaySWIFTSender', 'GatewaySFTPSender', 'GatewayDTCCSender', 'GatewayEMAILSender', 'SWIFTGatewaySWIFTSender', 'EMAILGatewayEMAILSender', 'GatewayJMSSender'];
export function resolveAdapter({ byMethod, byGateway, byJms, address, gateway }) {
  if (byJms) return 'GatewayJMSSender';
  if (byMethod && byGateway) return `${address}Gateway${gateway}Sender`;
  if (byGateway) return `Gateway${gateway}Sender`;
  if (byMethod) return `${address}Sender`;
  return '';
}
export const JMS_QUEUES = ['EGR.ERP.GL.POSTINGS', 'EGR.CORE.CASHFLOW', 'EGR.CAMT.OUTBOUND'];

// ---------- rules and filters (fields 14 to 18, §6.7) ----------
export const SD_FILTERS = [
  { value: 'CP_NOT_INTERNAL', label: 'CP_NOT_INTERNAL', rule: 'Skip internal counterparties' },
  { value: 'CP_BANKS_ONLY', label: 'CP_BANKS_ONLY', rule: 'Counterparty type is Bank' },
  { value: 'CP_CORPORATES', label: 'CP_CORPORATES', rule: 'Counterparty type is Corporate' },
  { value: 'NGN_ONLY', label: 'NGN_ONLY', rule: 'Trade currency is NGN' },
  { value: 'HIGH_VALUE', label: 'HIGH_VALUE', rule: 'Amount ≥ USD 1,000,000 equivalent' },
  { value: 'AGENT_HAS_MSG_FLAG', label: 'AGENT_HAS_MSG_FLAG', rule: 'Message box ticked for the agent on the SSI' },
];
export const GENERATION_MODES = ['Specific only', 'Specific and general'];
export const AUDIT_FILTERS = [
  { value: 'FX_ECON_FIELDS', label: 'FX_ECON_FIELDS', fields: ['Buy amount', 'Sell amount', 'Rate', 'Value date', 'Settlement account'] },
  { value: 'MM_ECON_FIELDS', label: 'MM_ECON_FIELDS', fields: ['Principal', 'Rate', 'Maturity date', 'Settlement account'] },
  { value: 'SETTLEMENT_FIELDS', label: 'SETTLEMENT_FIELDS', fields: ['Settlement account', 'Maturity date', 'Notional'] },
  { value: 'PAYMENT_FIELDS', label: 'PAYMENT_FIELDS', fields: ['Amount', 'Value date', 'Beneficiary account', 'Beneficiary BIC'] },
];
export const AUDIT_MODES = [
  { value: 'A', label: 'Regenerate on listed fields', rule: 'A new message when at least one changed field is in the filter (default).' },
  { value: 'B', label: 'Regenerate unless only listed fields change', rule: 'A new message when at least one changed field is not in the filter.' },
  { value: 'C', label: 'Do not regenerate if a listed field changes', rule: 'A new message only when no changed field is in the filter.' },
];
// §6.7: does a trade update (changed fields M) create a new message under filter F and mode?
export function regenerates(mode, filterFields, changed) {
  const inF = changed.filter((f) => filterFields.includes(f));
  if (mode === 'A') return inF.length > 0;
  if (mode === 'B') return changed.some((f) => !filterFields.includes(f));
  if (mode === 'C') return inF.length === 0;
  return false;
}

// ---------- which definition wins (§6.4): first row that has a definition ----------
export const PRECEDENCE = [
  ['One product', 'One org', 'One receiver', 'One product, one book, one counterparty.'],
  ['One product', 'ALL', 'One receiver', 'One product, all books, one counterparty.'],
  ['One product', 'One org', 'ALL', 'One product, one book, all counterparties.'],
  ['One product', 'ALL', 'ALL', 'One product, all books, all counterparties.'],
  ['Product group', 'One org', 'One receiver', 'A group, one book, one counterparty.'],
  ['Product group', 'ALL', 'One receiver', 'A group, all books, one counterparty.'],
  ['Product group', 'One org', 'ALL', 'A group, one book, all counterparties.'],
  ['Product group or ALL', 'ALL', 'ALL', 'Catch-all. Always define one for every message type.'],
];

// ---------- the message lifecycle (§4.2) and matching statuses (§8.2) with their pill tones ----------
export const LIFECYCLE = [
  { status: 'PREVIEW', tone: 'slate', meaning: 'Built by the Message Engine. Not saved.' },
  { status: 'READY_TO_SEND', tone: 'blue', meaning: 'Saved. Passed validation and compliance. Waiting for the Sender Engine.' },
  { status: 'HELD', tone: 'amber', meaning: 'Stopped for a decision: sanctions or AML hit, payment release, legal hold.' },
  { status: 'SENT', tone: 'blue', meaning: 'Handed to the gateway.' },
  { status: 'DELIVERED', tone: 'green', meaning: 'Network ACK or gateway receipt received.' },
  { status: 'FAILED', tone: 'red', meaning: 'NAK or gateway error after every retry. Sits in the Failed queue.' },
  { status: 'REJECTED', tone: 'red', meaning: 'Stopped for good: failed validation, duplicate, or rejected by a person.' },
  { status: 'CANCELLED', tone: 'slate', meaning: 'Cancelled by agreement (MT n92, camt.056).' },
  { status: 'ARCHIVED', tone: 'slate', meaning: 'Closed. Cannot be changed. Kept at least 7 years.' },
];
export const MATCH_STATUSES = [
  { status: 'PENDING', tone: 'slate', meaning: 'Outbound instruction sent. No confirmation received yet.', next: 'No action. Flagged as aged at T+1.' },
  { status: 'MATCHED', tone: 'green', meaning: 'All keys agree within tolerance.', next: 'Released to settlement automatically.' },
  { status: 'PARTIAL MATCH', tone: 'amber', meaning: 'Reference and counterparty agree. A numeric field differs beyond tolerance.', next: 'To the Exception Workbench, assigned to the dealing desk.' },
  { status: 'ALLEGED', tone: 'purple', meaning: 'The counterparty confirmed a trade or payment that Egora has no outbound record of.', next: 'Allegement queue. The dealer checks trade capture, then confirms or disputes.' },
  { status: 'UNMATCHED', tone: 'red', meaning: 'Confirmation received, but no outbound instruction after T+2.', next: 'Escalate to a senior dealer. Freeze funds or securities. Legal hold after T+3.' },
  { status: 'ACKED', tone: 'green', meaning: 'Incoming document acknowledged by the counterparty or Operations.', next: 'Document status updated. No further action.' },
  { status: 'NACKED', tone: 'red', meaning: 'Incoming document rejected: discrepancy or unrecognised content.', next: 'Exception raised. Counterparty told. Document repaired and sent again.' },
  { status: 'MISMATCH', tone: 'amber', meaning: 'Incoming document compared with Egora’s record and a field disagrees.', next: 'To the Exception Workbench for investigation.' },
  { status: 'CANCELLED', tone: 'slate', meaning: 'Both parties agreed to cancel (MT n92, camt.056 or camt.055).', next: 'Reserved funds or securities released. Archived as CANCELLED.' },
  { status: 'REPAIRED', tone: 'green', meaning: 'Exception fixed by hand. All fields now agree.', next: 'Released to settlement. Audit entry with old and new value, user and time.' },
  { status: 'DISPUTED', tone: 'red', meaning: 'The counterparty disputes the match. A formal break is raised.', next: 'Settlement suspended. Legal and Compliance alerted. Escalate within 4 hours.' },
];
export const statusTone = (s) => [...LIFECYCLE, ...MATCH_STATUSES].find((x) => x.status === s)?.tone ?? 'slate';

// ---------- maker-checker (§6.10) ----------
export const REQUEST_TYPES = ['New', 'Update', 'Copy', 'Deactivate', 'Delete'];
export const REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'RETURNED'];
// a reference in the form [ORG]-[TYPE]-[YYYYMMDD]-[SEQ] (GEN-08)
export const messageRef = (type, isoDate, seq) => `EGR-${type}-${isoDate.replaceAll('-', '')}-${String(seq).padStart(6, '0')}`;

// ---------- validation texts (§6.11): used exactly, so help desks and testers can search for them ----------
export const VALIDATION = {
  required: (field) => `${field} is required.`,
  addressGateway: (address) => `Address Type ${address} needs Gateway ${address}. Choose a matching Gateway.`,
  formatGateway: (format, gateway) => `Format ${format} cannot be sent through Gateway ${gateway}. Choose ${COMPATIBILITY.filter((r) => r.formats.includes(format)).map((r) => r.gateway).join(', ').replace(/, ([^,]*)$/, ' or $1')}.`,
  templateLanguage: (template, langCode, langName) => `Template ${template} has no ${langName} (${langCode}) version. Choose another language or template.`,
  contactMissing: (org, contactType) => `Processing Org ${org} has no ${contactType} contact. Add one, or tick Inherit parent org contact.`,
  duplicateKey: (setupId) => `An active definition with the same key already exists (Set-up Id ${setupId}).`,
  auditModeNoFilter: 'Choose at least one field in the Audit Filter, or clear the mode.',
  generationNoFilter: 'Generation Mode needs an SD Filter.',
  noAdapter: (adapter) => `No sender adapter named ${adapter} is registered. Ask Technology to register it.`,
  noSendBy: 'Choose at least one Send By option.',
  ownApproval: 'You cannot approve your own change.',
  commentNeeded: 'Enter a comment to reject or return this request.',
  deleteReason: 'Enter a reason for the deletion.',
  unsaved: 'You have unsaved changes. Save, discard or cancel?',
};

// ---------- catalogue (Appendix A): 114 MT and 59 MX types with their phase ----------
const mt = (group, rows) => rows.map(([id, name, phase]) => ({ id: `MT ${id}`, name, phase, group, std: 'MT' }));
const mx = (group, rows) => rows.map(([id, name, phase]) => ({ id, name, phase, group, std: 'MX' }));
export const CATALOGUE = [
  ...mt('Category 1: Customer Payments and Cheques', [['101', 'Request for Transfer', 1], ['102', 'Multiple Customer Credit Transfer', 1], ['103', 'Single Customer Credit Transfer', 1], ['103 STP', 'Single Customer Credit Transfer (STP)', 1], ['104', 'Direct Debit and Request for Debit Transfer', 2], ['107', 'General Direct Debit Message', 2], ['110', 'Advice of Cheque(s)', 3], ['111', 'Request for Stop Payment of a Cheque', 3], ['112', 'Status of a Request for Stop Payment of a Cheque', 3]]),
  ...mt('Category 2: Financial Institution Transfers', [['200', 'FI Transfer for Own Account', 1], ['201', 'Multiple FI Transfer for Own Account', 1], ['202', 'General FI Transfer', 1], ['202 COV', 'General FI Transfer (Cover Payment)', 1], ['203', 'Multiple General FI Transfer', 2], ['204', 'Financial Markets Direct Debit', 2], ['205', 'FI Transfer Execution', 2], ['210', 'Notice to Receive', 1]]),
  ...mt('Category 3: Treasury Markets', [['300', 'Foreign Exchange Confirmation', 1], ['303', 'FX/Currency Option Allocation Instruction', 2], ['304', 'Advice/Instruction of a Third Party Deal', 2], ['305', 'Foreign Currency Option Confirmation', 2], ['306', 'Foreign Currency Option Confirmation (exotic)', 3], ['320', 'Fixed Loan/Deposit Confirmation', 1], ['321', 'Instruction to Settle a Third Party Loan/Deposit', 2], ['330', 'Call/Notice Loan/Deposit Confirmation', 2], ['340', 'Forward Rate Agreement Confirmation', 2], ['341', 'Forward Rate Agreement Settlement Confirmation', 2], ['350', 'Advice of Loan/Deposit Interest Payment', 1], ['360', 'Single Currency Interest Rate Derivative Confirmation', 2], ['361', 'Cross Currency Interest Rate Swap Confirmation', 2], ['362', 'Interest Rate Reset / Advice of Payment', 2], ['364', 'Single Currency IR Derivative Termination/Recouponing', 3], ['365', 'Cross Currency IR Swap Termination/Recouponing', 3]]),
  ...mt('Category 5: Securities Markets', [['502', 'Order to Buy or Sell', 2], ['503', 'Collateral Claim', 2], ['504', 'Collateral Proposal', 2], ['505', 'Collateral Substitution', 3], ['506', 'Collateral and Exposure Statement', 2], ['507', 'Collateral Status and Processing Advice', 3], ['509', 'Trade Status Message', 2], ['514', 'Trade Allocation Instruction', 2], ['515', 'Client Confirmation of Purchase or Sale', 2], ['518', 'Market-Side Securities Trade Confirmation', 2], ['526', 'General Securities Lending/Borrowing Message', 2], ['527', 'Triparty Collateral Instruction', 3], ['535', 'Statement of Holdings', 2], ['536', 'Statement of Transactions', 2], ['537', 'Statement of Pending Transactions', 2], ['540', 'Receive Free', 2], ['541', 'Receive Against Payment', 1], ['542', 'Deliver Free', 2], ['543', 'Deliver Against Payment', 1], ['544', 'Receive Free Confirmation', 2], ['545', 'Receive Against Payment Confirmation', 1], ['546', 'Deliver Free Confirmation', 2], ['547', 'Deliver Against Payment Confirmation', 1], ['548', 'Settlement Status and Processing Advice', 2], ['549', 'Request for Statement/Status Advice', 2], ['558', 'Triparty Collateral Status and Processing Advice', 3], ['564', 'Corporate Action Notification', 2], ['565', 'Corporate Action Instruction', 2], ['566', 'Corporate Action Confirmation', 2], ['567', 'Corporate Action Status and Processing Advice', 3], ['568', 'Corporate Action Narrative', 3], ['569', 'Triparty Collateral and Exposure Statement', 3], ['575', 'Report of Combined Activity', 3], ['578', 'Settlement Allegement', 2], ['586', 'Statement of Settlement Allegements', 2]]),
  ...mt('Category 6: Commodities', [['600', 'Commodity Trade Confirmation', 2], ['601', 'Commodity Option Confirmation', 3], ['604', 'Commodity Transfer/Delivery Order', 2], ['605', 'Commodity Notice to Receive', 2], ['606', 'Commodity Debit Advice', 2], ['607', 'Commodity Credit Advice', 2], ['608', 'Statement of a Commodity Account', 2], ['609', 'Statement of Commodity Contracts', 2], ['620', 'Commodity Fixed Loan/Deposit Confirmation', 3]]),
  ...mt('Category 7: Documentary Credits and Guarantees', [['700', 'Issue of a Documentary Credit', 2], ['707', 'Amendment to a Documentary Credit', 2], ['710', 'Advice of a Third Bank’s Documentary Credit', 3], ['720', 'Transfer of a Documentary Credit', 3], ['730', 'Acknowledgement', 2], ['740', 'Authorisation to Reimburse', 2], ['742', 'Reimbursement Claim', 2], ['747', 'Amendment to an Authorisation to Reimburse', 3], ['750', 'Advice of Discrepancy', 2], ['752', 'Authorisation to Pay, Accept or Negotiate', 2], ['754', 'Advice of Payment/Acceptance/Negotiation', 2], ['756', 'Advice of Reimbursement or Payment', 2], ['760', 'Guarantee / Standby Letter of Credit', 2], ['767', 'Guarantee / Standby LC Amendment', 3], ['768', 'Acknowledgement of a Guarantee / Standby LC Message', 3], ['769', 'Advice of Reduction or Release', 3]]),
  ...mt('Category 9: Cash Management and Customer Status', [['900', 'Confirmation of Debit', 1], ['910', 'Confirmation of Credit', 1], ['920', 'Request Message', 1], ['935', 'Rate Change Advice', 2], ['940', 'Customer Statement Message', 1], ['941', 'Balance Report', 1], ['942', 'Interim Transaction Report', 1], ['950', 'Statement Message', 1], ['970', 'Netting Statement', 2], ['971', 'Netting Balance Report', 2], ['972', 'Netting Interim Statement', 2], ['973', 'Netting Request Message', 2], ['985', 'Status Enquiry', 2], ['986', 'Status Report', 2]]),
  ...mt('System and Administrative Messages', [['n90', 'Advice of Charges, Interest and Other Adjustments', 2], ['n91', 'Request for Payment of Charges, Interest and Other Expenses', 2], ['n92', 'Request for Cancellation', 1], ['n95', 'Queries', 1], ['n96', 'Answers', 1], ['n98', 'Proprietary Message', 2], ['n99', 'Free Format Message', 2]]),
  ...mx('pacs: Payments Clearing and Settlement', [['pacs.002', 'FI to FI Payment Status Report', 1], ['pacs.003', 'FI to FI Customer Direct Debit', 2], ['pacs.004', 'Payment Return', 1], ['pacs.007', 'FI to FI Payment Reversal', 2], ['pacs.008', 'FI to FI Customer Credit Transfer', 1], ['pacs.009', 'FI to FI Financial Institution Credit Transfer (core and COV)', 1], ['pacs.010', 'FI to FI Financial Institution Direct Debit', 2], ['pacs.028', 'FI to FI Payment Status Request', 2]]),
  ...mx('pain: Payments Initiation', [['pain.001', 'Customer Credit Transfer Initiation', 1], ['pain.002', 'Customer Payment Status Report', 1], ['pain.007', 'Customer Payment Reversal', 2], ['pain.008', 'Customer Direct Debit Initiation', 2]]),
  ...mx('camt: Cash Management, Cancellations and Investigations', [['camt.025', 'Receipt', 2], ['camt.026', 'Unable to Apply', 2], ['camt.027', 'Claim Non-Receipt', 2], ['camt.028', 'Additional Payment Information', 2], ['camt.029', 'Resolution of Investigation', 1], ['camt.031', 'Reject Investigation Request', 2], ['camt.052', 'Bank to Customer Account Report', 1], ['camt.053', 'Bank to Customer Statement', 1], ['camt.054', 'Bank to Customer Debit Credit Notification', 1], ['camt.055', 'Customer Payment Cancellation Request', 1], ['camt.056', 'FI to FI Payment Cancellation Request', 1], ['camt.057', 'Notification to Receive', 1], ['camt.058', 'Notification to Receive Cancellation Advice', 2], ['camt.060', 'Account Reporting Request', 2], ['camt.087', 'Request to Modify Payment', 2], ['camt.105', 'Charges Payment Notification', 2], ['camt.106', 'Charges Payment Request', 2], ['camt.110', 'Investigation Request', 2], ['camt.111', 'Investigation Response', 2]]),
  ...mx('fxtr: Foreign Exchange Trade', [['fxtr.008', 'FX Trade Status Notification', 1], ['fxtr.013', 'FX Trade Withdrawal Notification', 1], ['fxtr.014', 'FX Trade Instruction', 1], ['fxtr.015', 'FX Trade Instruction Amendment', 2], ['fxtr.016', 'FX Trade Instruction Cancellation', 2], ['fxtr.017', 'FX Trade Status and Details Notification', 1], ['fxtr.030', 'FX Trade Bulk Status Notification', 2], ['fxtr.031', 'FX Trade Capture Report', 2], ['fxtr.032', 'FX Trade Capture Report Request', 2], ['fxtr.033', 'FX Trade Capture Report Acknowledgement', 2], ['fxtr.034', 'FX Trade Confirmation Request', 2], ['fxtr.035', 'FX Trade Confirmation Request Amendment Request', 2], ['fxtr.036', 'FX Trade Confirmation Request Cancellation Request', 2], ['fxtr.037', 'FX Trade Confirmation Status Advice', 2], ['fxtr.038', 'FX Trade Confirmation Status Advice Acknowledgement', 2]]),
  ...mx('sese, semt: Securities Settlement and Management', [['sese.020', 'Securities Transaction Cancellation Request', 2], ['sese.023', 'Securities Settlement Transaction Instruction (DVP/RVP/DFP/RFP)', 2], ['sese.024', 'Securities Settlement Transaction Status Advice', 2], ['sese.025', 'Securities Settlement Transaction Confirmation', 2], ['sese.027', 'Securities Transaction Cancellation Request Status Advice', 2], ['sese.034', 'Securities Settlement Transaction Allegement Notification', 2], ['semt.002', 'Securities Balance Custody Report', 2], ['semt.003', 'Securities Balance Accounting Report', 2], ['semt.017', 'Securities Transaction Posting Report', 2], ['semt.018', 'Securities Transaction Pending Report', 2], ['semt.021', 'Securities Statement Query', 2]]),
  ...mx('admi: Administration', [['admi.002', 'Message Reject', 1], ['admi.007', 'Receipt Acknowledgement', 1]]),
];
// MT ↔ MX pairs the translation layer follows (CAT-05, Phase 2)
export const TRANSLATIONS = [
  ['MT 103', 'pacs.008'],
  ['MT 202', 'pacs.009'],
  ['MT 202 COV', 'pacs.009 (COV)'],
  ['MT 300', 'fxtr.014'],
  ['MT 940', 'camt.053'],
  ['MT n92', 'camt.056'],
  ['MT 210', 'camt.057'],
  ['MT 900 / 910', 'camt.054'],
];
