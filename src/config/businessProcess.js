// Business Process: its own sidebar entry, between Configuration and Operation.
// (The Business Process build extends this file with step types, actions, record types, start triggers and deal fields.)
export const BP_BASE = '/business-process';
export const BP_SECTIONS = [
  { seg: 'workflows', label: 'Workflows' },
  { seg: 'queues', label: 'Queues' },
  { seg: 'decision-rules', label: 'Decision Rules' },
  { seg: 'transformation-rules', label: 'Transformation Rules' },
  { seg: 'integrations', label: 'Integrations' },
  { seg: 'checklist-items', label: 'Checklist Items' },
  { seg: 'ai-skills', label: 'AI Skills' },
  { seg: 'templates', label: 'Templates' },
  { seg: 'workflow-history', label: 'Workflow History' },
].map((s) => ({ ...s, to: `${BP_BASE}/${s.seg}` }));

/* ---------- Workflows: products, actions, record types, start triggers, step types, deal fields ---------- */

// The eight deal-catalogue products that carry workflows (§4.1); `prefix` makes demo deal references
export const WORKFLOW_PRODUCTS = [
  { id: 'spot', name: 'Spot', prefix: 'FXS' },
  { id: 'outright-forwards', name: 'Outright Forwards', prefix: 'FXF' },
  { id: 'bonds', name: 'Bonds', prefix: 'FGN' },
  { id: 'zero-coupon-bonds', name: 'Zero Coupon Bonds', prefix: 'ZCB' },
  { id: 'deposit', name: 'Deposit / Placement / Taking', prefix: 'MMP' },
  { id: 'repo', name: 'Repurchasing Agreement', prefix: 'RP' },
  { id: 'irs', name: 'Interest Rate Swap', prefix: 'IRS' },
  { id: 'fra', name: 'Forward Rate Agreement', prefix: 'FRA' },
];
export const findWorkflowProduct = (id) => WORKFLOW_PRODUCTS.find((p) => p.id === id);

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
    id: 'decision-rule',
    name: 'Decision rule',
    area: 'Business Process',
    actions: [{ id: 'change-a-live-rule', name: 'Change a live rule' }],
    describedBy: 'Rule ID and name',
    systemSteps: ['Activate decision rule version'],
    events: ['Decision rule version activated'],
  },
  {
    id: 'queue',
    name: 'Queue',
    area: 'Business Process',
    actions: [{ id: 'change-a-queue', name: 'Change a queue' }],
    describedBy: 'Queue code and name',
    systemSteps: ['Apply queue change'],
    events: ['Queue changed'],
  },
  {
    id: 'user-role',
    name: 'User role',
    area: 'Administration',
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
export const SYSTEM_ACTIONS = ['Post accounting entries', 'Update trading position', 'Reserve counterparty limit', 'Release counterparty limit', 'Generate deal ticket', 'Activate EOD processor version', 'Retire EOD processor version', 'Apply processor settings', 'Activate decision rule version', 'Apply queue change', 'Apply role change', 'Create role'];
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
