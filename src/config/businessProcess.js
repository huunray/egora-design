// Business Process: its own sidebar entry, between Configuration and Operation.
// (The Business Process build extends this file with step types, actions, record types, start triggers and deal fields.)
export const BP_BASE = '/business-process';
export const BP_SECTIONS = [
  { seg: 'workflows', label: 'Workflows' },
  { seg: 'queues', label: 'Queues' },
  { seg: 'transformation-rules', label: 'Transformation Rules' },
  { seg: 'integrations', label: 'Integrations' },
  { seg: 'checklist-items', label: 'Checklist Items' },
  { seg: 'ai-skills', label: 'AI Skills' },
  { seg: 'templates', label: 'Templates' },
  { seg: 'workflow-history', label: 'Workflow History' },
].map((s) => ({ ...s, to: `${BP_BASE}/${s.seg}` }));

/* ---------- Workflows: products, actions, record types, start triggers, step types, deal fields ---------- */

// The deal catalogue's categories (config/dealProducts.js), each with a soft tone for the Workflows grid
export const WORKFLOW_CATEGORIES = [
  { id: 'fx', name: 'Foreign Exchange', tone: 1 },
  { id: 'fi', name: 'Fixed Income', tone: 2 },
  { id: 'mm', name: 'Money Market', tone: 3 },
  { id: 'deriv', name: 'Derivatives', tone: 4 },
  { id: 'funds', name: 'Funds & Fees', tone: 0 },
  { id: 'equity', name: 'Equity', tone: 2 },
];
export const findWorkflowCategory = (id) => WORKFLOW_CATEGORIES.find((c) => c.id === id);

// Every deal-catalogue product carries workflows (one per action). The first eight ids are the ones the seeded
// workflows and runs use; `prefix` makes demo deal references; `about` is the one line on its card.
export const WORKFLOW_PRODUCTS = [
  { id: 'spot', name: 'Spot', category: 'fx', prefix: 'FXS', about: 'Buy or sell one currency for another, settled within two business days.' },
  { id: 'outright-forwards', name: 'Outright Forwards', category: 'fx', prefix: 'FXF', about: 'Fix an exchange rate today for a currency exchange on a future date.' },
  { id: 'fx-swap', name: 'Swap', category: 'fx', prefix: 'FXW', about: 'Exchange currencies now and reverse the exchange on a later date.' },
  { id: 'ndf', name: 'Non Deliverables Forwards', category: 'fx', prefix: 'NDF', about: 'Forward on a restricted currency, settled as the difference in a hard currency.' },
  { id: 'nds', name: 'Non Deliverables Swap', category: 'fx', prefix: 'NDS', about: 'Swap on a restricted currency with both legs cash-settled.' },
  { id: 'zero-coupon-bonds', name: 'Zero Coupon Bonds', category: 'fi', prefix: 'ZCB', about: 'Treasury bills and other discount instruments bought below face value.' },
  { id: 'bonds', name: 'Bonds', category: 'fi', prefix: 'FGN', about: 'FGN and corporate bonds paying coupons until maturity.' },
  { id: 'promissory-note', name: 'Promissory Notes', category: 'fi', prefix: 'PMN', about: 'Short-term notes issued by the government or corporates.' },
  { id: 'collateral', name: 'Collateral Management', category: 'fi', prefix: 'CLM', about: 'Securities pledged or received against exposures.' },
  { id: 'deposit', name: 'Deposit / Placement / Taking', category: 'mm', prefix: 'MMP', about: 'Place funds with, or take funds from, a counterparty for a fixed term.' },
  { id: 'lending', name: 'Lending', category: 'mm', prefix: 'LND', about: 'Interbank and customer loans for a fixed term and rate.' },
  { id: 'call-trade', name: 'Call Account Trade', category: 'mm', prefix: 'CAT', about: 'Funds lent or borrowed on call, repayable on demand.' },
  { id: 'call-deposit', name: 'Call Deposit', category: 'mm', prefix: 'CLD', about: 'Deposits that can be withdrawn on short notice.' },
  { id: 'repo', name: 'Repurchase Agreement', category: 'mm', prefix: 'RP', about: 'Sell securities and buy them back later, including CBN standing facilities.' },
  { id: 'fra', name: 'Forward Rate Agreement', category: 'deriv', prefix: 'FRA', about: 'Lock in an interest rate for a future period, settled in cash.' },
  { id: 'irs', name: 'Interest Rate Swap', category: 'deriv', prefix: 'IRS', about: 'Exchange fixed for floating interest payments on a notional amount.' },
  { id: 'ccs', name: 'Cross Currency Swap', category: 'deriv', prefix: 'CCS', about: 'Exchange principal and interest in two currencies.' },
  { id: 'trs', name: 'Total Return Swap', category: 'deriv', prefix: 'TRS', about: 'Exchange the total return of an asset for a funding rate.' },
  { id: 'fx-option', name: 'Currency Options', category: 'deriv', prefix: 'CCO', about: 'The right, not the obligation, to exchange currencies at a set rate.' },
  { id: 'future', name: 'Future', category: 'deriv', prefix: 'FUT', about: 'Exchange-traded contracts to buy or sell at a set price on a set date.' },
  { id: 'cfd', name: 'Contract for Difference', category: 'deriv', prefix: 'CFD', about: 'Settle the change in an underlying price without owning it.' },
  { id: 'fund', name: 'Funds', category: 'funds', prefix: 'FND', about: 'Subscriptions to and redemptions from mutual funds.' },
  { id: 'fee', name: 'Fee', category: 'funds', prefix: 'FEE', about: 'Arrangement, brokerage and management fees.' },
  { id: 'portfolio', name: 'Portfolio', category: 'funds', prefix: 'PTF', about: 'Discretionary and advisory portfolio movements.' },
  { id: 'optimal', name: 'Optimal', category: 'funds', prefix: 'OPT', about: 'Optimal Income and Optimal Growth plan transactions.' },
  { id: 'etf', name: 'Exchange Traded Funds', category: 'funds', prefix: 'ETF', about: 'Buy and sell exchange traded fund units.' },
  { id: 'equity', name: 'Equity', category: 'equity', prefix: 'EQT', about: 'Ordinary and preference shares and rights issues.' },
];
export const findWorkflowProduct = (id) => WORKFLOW_PRODUCTS.find((p) => p.id === id);

// The ten blocks of the designer's "Add to workflow" palette, in order. An 'api' block (older drafts) still opens:
// it is a System step that calls an API.
export const PALETTE_TYPES = ['participant', 'system', 'transform', 'decision', 'parallel', 'wait', 'repeat', 'reusable', 'message', 'agent'];
export const PALETTE_ABOUT = {
  participant: 'Someone captures, checks or approves.',
  system: 'The system does something: checks a limit, sends a message, asks another system.',
  transform: 'Reshape data using a transformation rule.',
  decision: 'Choose a path using a rule.',
  parallel: 'Do several things at the same time.',
  wait: 'Pause for a time, a date or an event.',
  repeat: 'Do the same steps for every item.',
  reusable: 'Add a step sequence from Templates.',
  message: 'Email, in-app message or an event.',
  agent: 'An AI assistant reviews or drafts.',
};

// Eight actions, for every product
export const WORKFLOW_ACTIONS = [
  { id: 'create', name: 'Create' },
  { id: 'amend', name: 'Amend' },
  { id: 'authorise', name: 'Authorise' },
  { id: 'cancel', name: 'Cancel' },
  { id: 'inquiry', name: 'Inquiry' },
  { id: 'manual-posting', name: 'Manual posting' },
  { id: 'settle', name: 'Settle' },
  { id: 'close', name: 'Close' },
];

// Setup changes: record types that are not deals, and the actions that start a workflow for them
export const RECORD_TYPES = [
  {
    id: 'eod-processor',
    name: 'EOD processor',
    area: 'End of day',
    about: 'Upload, retire or change the settings of a processor in the night run.',
    actions: [
      { id: 'upload-new-version', name: 'Upload new version' },
      { id: 'retire-version', name: 'Retire version' },
      { id: 'change-settings', name: 'Change settings' },
    ],
    describedBy: 'Processor name and version',
    systemSteps: ['Activate EOD processor version', 'Retire EOD processor version', 'Apply processor settings'],
    events: ['EOD processor version activated'],
  },
  {
    id: 'queue',
    name: 'Queue',
    area: 'Business Process',
    about: 'Changes to who works a queue, its SLAs and escalation.',
    actions: [{ id: 'change-a-queue', name: 'Change a queue' }],
    describedBy: 'Queue code and name',
    systemSteps: ['Apply queue change'],
    events: ['Queue changed'],
  },
  {
    id: 'user-role',
    name: 'User role',
    area: 'Administration',
    about: 'Creating a role or changing what it may do.',
    actions: [
      { id: 'change-a-role', name: 'Change a role' },
      { id: 'create-a-role', name: 'Create a role' },
    ],
    describedBy: 'Role name',
    systemSteps: ['Apply role change', 'Create role'],
    events: ['Role changed'],
  },
];
export const findRecordType = (id) => RECORD_TYPES.find((r) => r.id === id);

// How a workflow starts: deal workflows get the first two, set-up workflows the last
export const START_TRIGGERS = [
  { value: 'manual', label: 'Someone starts it', kinds: ['product'] },
  { value: 'message', label: 'A message arrives', kinds: ['product'] },
  { value: 'change', label: 'A change is submitted', kinds: ['setup'] },
];
export const triggerLabel = (v) => START_TRIGGERS.find((t) => t.value === v)?.label ?? '—';
export const START_MESSAGES = ['MT300', 'MT320', 'MT103', 'MT202', 'pacs.008', 'pacs.009', 'FIX trade capture'];

// Where a run goes when the workflow-wide event happens
export const WIDE_EVENT_TARGETS = ['Stop and exit', 'Exceptions queue', 'Cancel deal workflow'];

// The eleven step types (§5.1). `tone` picks the soft accent of the step's icon tile.
export const STEP_TYPES = [
  { type: 'participant', label: 'Participant', tone: 'purple', purpose: 'A task for a person, created in a queue' },
  { type: 'system', label: 'System step', tone: 'blue', purpose: 'Something the system does' },
  { type: 'api', label: 'Call an API', tone: 'green', purpose: 'Calls an integration from the library' },
  { type: 'transform', label: 'Transform data', tone: 'blue', purpose: 'Runs a transformation rule on the deal data' },
  { type: 'decision', label: 'Decision', tone: 'amber', purpose: 'Chooses a path' },
  { type: 'parallel', label: 'Parallel', tone: 'amber', purpose: 'Runs several paths at once' },
  { type: 'wait', label: 'Wait', tone: 'slate', purpose: 'Pauses the run' },
  { type: 'repeat', label: 'Repeat for each', tone: 'slate', purpose: 'Runs the inner steps once per item' },
  { type: 'reusable', label: 'Reusable step', tone: 'purple', purpose: 'Runs a reusable step from Templates' },
  { type: 'message', label: 'Send message', tone: 'green', purpose: 'Sends a message or raises an event' },
  { type: 'agent', label: 'AI agent', tone: 'purple', purpose: 'A provided AI agent does part of the work' },
];
export const findStepType = (type) => STEP_TYPES.find((s) => s.type === type);

export const TASK_KINDS = [
  { value: 'Input', label: 'Input', hint: 'Captures' },
  { value: 'Review', label: 'Review', hint: 'Checks and passes on' },
  { value: 'Authorise', label: 'Authorise', hint: 'Approves' },
];
export const STEP_OUTCOMES = ['Approve', 'Reject', 'Return to maker', 'Request info'];
export const STEP_ROLES = ['Treasury dealer', 'Treasury officer', 'Back office officer', 'Back office authoriser', 'Internal control', 'Head of treasury', 'Risk officer', 'Settlements officer', 'Administrator'];
export const SYSTEM_ACTIONS = ['Post accounting entries', 'Update trading position', 'Reserve counterparty limit', 'Release counterparty limit', 'Generate deal ticket', 'Activate EOD processor version', 'Retire EOD processor version', 'Apply processor settings', 'Apply queue change', 'Apply role change', 'Create role'];
export const MESSAGE_TEMPLATES = ['Deal confirmation', 'Approval request', 'Rejection notice', 'Settlement advice', 'Exception alert', 'Setup change notice'];
export const MESSAGE_RECIPIENTS = ['Counterparty contact', 'Deal originator', 'Approvers of this run', 'Treasury desk', 'Back office team', 'Settlements team', 'Risk team'];
export const REPEAT_LISTS = ['Settlement legs', 'Cash flows', 'Coupon dates', 'Deals in the batch', 'Attached documents'];
export const SAVE_AS_OPTIONS = ['dealData.confirmation', 'dealData.swiftMessage', 'dealData.apiRequest', 'dealData.enriched'];
export const DATA_SHAPES = ['Workflow data', 'API request', 'SWIFT message', 'Sample JSON'];
export const AI_SOURCES = ['Attached documents', 'The deal form', 'Incoming message', 'Counterparty master data'];
export const AI_CHECKS = ['Counterparty master agreement terms', 'Internal dealing mandate', 'Approved counterparty list', "The deal form's field definitions", 'The SSI directory', "The bank's approved message wording"];
export const AI_OUTPUTS = { 'AGT-001': 'Findings', 'AGT-002': 'Filled fields', 'AGT-003': 'A draft' };
export const AI_AUTONOMY = [
  { value: 'Advise', label: 'Advise', hint: 'Findings only' },
  { value: 'Suggest', label: 'Suggest', hint: 'Fills in or drafts, a person confirms' },
  { value: 'Autonomous', label: 'Autonomous', hint: 'Within what the agent may do' },
];
export const FAILURE_KINDS = ['4XX', '5XX', 'Timeout'];
export const TIME_UNITS = ['minutes', 'hours', 'business days'];

// Fields a rule or condition can read from the deal (§5.2)
export const DEAL_FIELDS = [
  { key: 'amount', label: 'Deal amount', type: 'Amount' },
  { key: 'currency', label: 'Currency', type: 'Currency' },
  { key: 'tradeDate', label: 'Trade date', type: 'Date' },
  { key: 'valueDate', label: 'Value date', type: 'Date' },
  { key: 'maturityDate', label: 'Maturity date', type: 'Date' },
  { key: 'counterparty', label: 'Counterparty', type: 'Customer' },
  { key: 'product', label: 'Product', type: 'List' },
  { key: 'rate', label: 'Rate or price', type: 'Number' },
  { key: 'book', label: 'Trading book', type: 'List' },
  { key: 'confirmed', label: 'Confirmed', type: 'Boolean' },
  { key: 'ref', label: 'Deal reference', type: 'String' },
];
export const findDealField = (key) => DEAL_FIELDS.find((f) => f.key === key);
export const FIELD_OPERATORS = {
  Number: ['is', 'is not', 'is above', 'is at least', 'is below', 'is between'],
  Amount: ['is', 'is not', 'is above', 'is at least', 'is below', 'is between'],
  Currency: ['is', 'is not', 'is one of'],
  Date: ['is', 'is after', 'is before', 'is between'],
  List: ['is', 'is not', 'is one of'],
  Customer: ['is', 'is not', 'is one of'],
  String: ['is', 'is not'],
  Boolean: ['is'],
};
