// Audit: the 32 sample events (3 to 7 Nov 2026) and the one finding (AUDIT.md §24, in Egora terms)
export const DEAL = 'FXF2026/0000014';
export const RUN = 'EOD-2026-11-03-01';

const P = (name, role) => ({ name, role, kind: 'person' });
const WHO = {
  adaeze: P('Adaeze Okafor', 'Treasury Dealer'),
  bola: P('Bola Adeyemi', 'Back Office'),
  ngozi: P('Ngozi Eze', 'Treasury Head'),
  chinedu: P('Chinedu Eze', 'Product Controller'),
  funmi: P('Funmi Kalu', 'Operations'),
  folake: P('Folake Adeyemi', 'Compliance Officer'),
  tunde: P('Tunde Balogun', 'Credit Officer'),
  uche: P('Uche Nnamdi', 'Static Data Maintainer'),
  flow: { name: 'Workflow Engine', role: 'Business Process', kind: 'system' },
  rules: { name: 'Rules Engine', role: 'Business Rules', kind: 'system' },
  eod: { name: 'End of Day', role: 'Processing Cycle', kind: 'system' },
  swift: { name: 'SWIFT', role: 'Outside system', kind: 'outside' },
  core: { name: 'Core Banking', role: 'Outside system', kind: 'outside' },
  ai: { name: 'Confirmation Matching', role: 'AI agent', kind: 'ai' },
};
const REC = {
  deal: { type: 'Deal', ref: DEAL, name: 'Lafarge Africa Plc' },
  lafarge: { type: 'Counterparty', ref: '100311', name: 'Lafarge Africa Plc' },
  nestle: { type: 'Counterparty', ref: '100388', name: 'Nestle Nigeria Plc' },
  eod: { type: 'End of Day run', ref: RUN },
  chinedu: { type: 'User', ref: 'Chinedu Eze' },
  adaeze: { type: 'User', ref: 'Adaeze Okafor' },
  charge: { type: 'Charge', ref: 'FX_COMM', name: 'FX commission' },
  rules: { type: 'Rule package', ref: 'Deal validation' },
  ai: { type: 'AI setting', ref: 'Screening decisions' },
};
const LAGOS = 'Lagos head office';
const IP = { adaeze: '10.20.4.31', bola: '10.20.6.18', ngozi: '10.20.2.7', chinedu: '10.20.5.44', funmi: '10.20.6.52', folake: '10.20.9.12', tunde: '10.20.7.23', uche: '10.30.1.15' };

let n = 0;
const E = (at, who, action, kind, module, rec, text, rest = {}) => {
  n += 1;
  const { corr, session, ip, ...more } = rest;
  const person = WHO[who].kind === 'person';
  return {
    id: `AE-${String(n).padStart(4, '0')}`,
    at: `2026-11-${at}`,
    who: WHO[who],
    text,
    kind,
    module,
    record: REC[rec],
    result: 'Done',
    ...(person ? { place: LAGOS } : {}),
    ...more,
    technical: { action, session: session ?? (person ? `S-${at.slice(0, 2)}-${who.slice(0, 3).toUpperCase()}` : null), ip: ip ?? (person ? IP[who] : null), correlation: corr ?? { deal: 'c0014-0014', lafarge: 'c0311-0311', eod: 'c1103-0001', chinedu: 'c0044-0044' }[rec] ?? `c${String(n).padStart(4, '0')}` },
  };
};

export const SEED_EVENTS = [
  /* ---------- Tue 3 Nov ---------- */
  E('03T08:52:11', 'adaeze', 'user.login', 'access', 'Users', 'adaeze', 'Signed in', { authority: 'Role: Treasury Dealer', context: 'Bank network, usual hours. Not flagged.' }),
  E('03T09:41:06', 'adaeze', 'deal.capture', 'transaction', 'Outright Forwards', 'deal', `Captured ${DEAL} for Lafarge Africa Plc`, {
    authority: 'Role: Treasury Dealer',
    changes: [{ field: 'Status', after: 'Captured' }, { field: 'Counterparty', after: 'Lafarge Africa Plc' }, { field: 'Amount', after: 'USD 1,800,000.00', hidden: true }, { field: 'Forward rate', after: '1,512.4000' }, { field: 'Value date', after: '05 May 2027' }],
    evidence: ['Client dealing request.pdf'],
  }),
  E('03T09:58:20', 'rules', 'rules.evaluate', 'rule', 'Outright Forwards', 'deal', `Checked ${DEAL} against the deal rules: all passed`, { authority: 'Rule: Deal validation v14', authKind: 'Rule', register: true, reason: '12 rules checked, 12 passed', changes: [{ field: 'Rule result', after: 'Passed' }] }),
  E('03T10:05:00', 'adaeze', 'deal.submit', 'transaction', 'Outright Forwards', 'deal', `Submitted ${DEAL} for approval`, { authority: 'Role: Treasury Dealer', changes: [{ field: 'Status', before: 'Captured', after: 'Submitted' }] }),
  E('03T10:05:02', 'flow', 'workflow.task.create', 'approval', 'Outright Forwards', 'deal', `Created an approval task for ${DEAL}`, { authority: 'Workflow: Outright Forwards › Create v4', next: 'Went to the Back office review queue' }),
  E('03T12:30:00', 'bola', 'approval.grant', 'approval', 'Outright Forwards', 'deal', `Gave first approval on ${DEAL}`, {
    authority: 'Approval: TASK-77401',
    authKind: 'Approval',
    reason: 'Dealing request and limit agree with the deal',
    control: { what: 'First approval', maker: 'Adaeze Okafor', checker: 'Bola Adeyemi', fourEyes: 'Kept', group: 'Approvals' },
    waitedSince: '2026-11-03T10:05:00',
    targetMins: 240,
  }),
  E('03T13:20:00', 'ngozi', 'approval.grant', 'approval', 'Outright Forwards', 'deal', `Gave final approval on ${DEAL}`, {
    authority: 'Approval: TASK-77402',
    authKind: 'Approval',
    reason: 'Within the Treasury Head’s approval limit',
    control: { what: 'Final approval', maker: 'Adaeze Okafor', checker: 'Ngozi Eze', fourEyes: 'Kept', group: 'Approvals' },
    waitedSince: '2026-11-03T12:30:00',
    targetMins: 480,
    changes: [{ field: 'Status', before: 'Submitted', after: 'Approved' }],
  }),
  E('03T13:44:30', 'chinedu', 'customer.pii.view', 'access', 'Legal Entity', 'lafarge', 'Viewed the BVN of Lafarge Africa Plc’s directors', { authority: 'Role: Product Controller', reason: 'Limit change task TASK-77410', context: 'Not flagged: there was an open limit change task for this counterparty.', session: 'S-03-CHI' }),
  E('03T14:02:10', 'bola', 'deal.book', 'transaction', 'Outright Forwards', 'deal', `Booked ${DEAL}`, { authority: 'Role: Back Office', authKind: 'Role', register: true, changes: [{ field: 'Status', before: 'Approved', after: 'Booked' }], evidence: ['Deal ticket FXF2026-0000014.pdf'] }),
  E('03T14:02:55', 'flow', 'posting.dispatch', 'transaction', 'Outright Forwards', 'deal', `Sent the booking commission of ${DEAL} to core banking`, { authority: 'Workflow: Outright Forwards › Create v4', changes: [{ field: 'Booking commission', after: 'NGN 2,722,320.00', hidden: true }] }),
  E('03T14:03:00', 'core', 'corebanking.post-transaction', 'integration', 'Outright Forwards', 'deal', `Core banking did not confirm the booking commission of ${DEAL}`, {
    result: 'Not confirmed',
    authority: 'Interface: Core banking postings',
    flag: 'Unknown outcome',
    resolvedBy: 'AE-0015',
    context: 'No reply within 60 seconds. Exception EXC-2026-00431 raised.',
    next: 'Exception EXC-2026-00431 was raised',
  }),
  E('03T14:05:00', 'flow', 'exception.raise', 'approval', 'Outright Forwards', 'deal', `Raised exception EXC-2026-00431 on ${DEAL}`, { authority: 'Rule: Unknown posting outcome', changes: [{ field: 'Exception', after: 'EXC-2026-00431 open' }] }),
  E('03T14:06:12', 'swift', 'swift.send', 'integration', 'Outright Forwards', 'deal', `Sent the MT300 confirmation of ${DEAL}`, { authority: 'Workflow: Outright Forwards › Create v4', context: 'To CITIUS33 · UMR FXF260001401', evidence: ['MT300 FXF260001401.txt'] }),
  E('03T14:09:41', 'swift', 'swift.ack', 'integration', 'Outright Forwards', 'deal', `SWIFT acknowledged the MT300 of ${DEAL}`, { authority: 'Interface: SWIFT', context: 'ACK · UMR FXF260001401' }),
  E('03T15:48:00', 'funmi', 'exception.resolve', 'approval', 'Outright Forwards', 'deal', `Confirmed the booking commission of ${DEAL} in core banking and resolved EXC-2026-00431`, {
    authority: 'Approval: EXC-2026-00431',
    authKind: 'Approval',
    reason: 'Posting found in core banking, reference CB-5521908',
    control: { what: 'Exception resolved', maker: 'Workflow Engine', checker: 'Funmi Kalu', fourEyes: 'Kept', group: 'Approvals' },
    changes: [{ field: 'Exception', before: 'EXC-2026-00431 open', after: 'EXC-2026-00431 resolved' }],
    evidence: ['Core banking statement 03-11-2026.pdf'],
  }),
  E('03T18:30:00', 'eod', 'eod.gate', 'eod', 'Processing Cycle', 'eod', 'End of Day could start: every blocking check passed', { authority: 'Schedule: Standard EOD, 06:30 PM', changes: [{ field: 'Gate', after: 'Passed' }] }),
  E('03T18:41:20', 'eod', 'accrual.run.complete', 'eod', 'Processing Cycle', 'eod', 'Accruals counted and checked', { authority: 'Schedule: Standard EOD, 06:30 PM', changes: [{ field: 'Accrual checksum', after: 'Matches' }] }),
  E('03T19:05:48', 'eod', 'calendar.date.roll', 'eod', 'Processing Cycle', 'eod', 'Rolled the business date from 03 Nov 2026 to 04 Nov 2026', { authority: 'Schedule: Standard EOD, 06:30 PM', changes: [{ field: 'Business date', before: '03 Nov 2026', after: '04 Nov 2026' }] }),

  /* ---------- Wed 4 Nov ---------- */
  E('04T08:31:40', 'chinedu', 'user.login', 'access', 'Users', 'chinedu', 'Signed in', { authority: 'Role: Product Controller', context: 'Bank VPN, usual hours. Not flagged.', place: 'Remote through the bank VPN', ip: '10.250.3.77' }),
  E('04T10:15:00', 'tunde', 'customer.limit.update', 'setup', 'Limits', 'lafarge', 'Renewed the counterparty limit of Lafarge Africa Plc', {
    authority: 'Approval: LIM-REQ-0192',
    authKind: 'Approval',
    reason: 'Annual review approved by Credit',
    control: { what: 'Limit renewal', maker: 'Tunde Balogun', checker: 'Ngozi Eze', fourEyes: 'Kept', group: 'Setup changes' },
    changes: [{ field: 'Counterparty limit', before: 'NGN 4,000,000,000.00', after: 'NGN 5,500,000,000.00', hidden: true }, { field: 'Next review', before: '04 Nov 2026', after: '04 Nov 2027' }],
    evidence: ['Credit committee paper.pdf'],
  }),
  E('04T11:02:15', 'ai', 'agent.run', 'rule', 'Outright Forwards', 'deal', `Found a mismatch between the counterparty’s MT300 and ${DEAL}`, { authority: 'Rule: Confirmation Matching may propose, not decide', reason: 'Value date on the MT300 is 06 May 2027; the deal says 05 May 2027', changes: [{ field: 'Confirmation', after: 'Mismatch found' }], evidence: ['Counterparty MT300.txt'] }),
  E('04T11:03:00', 'rules', 'rules.evaluate', 'rule', 'Outright Forwards', 'deal', `Checked the mismatch on ${DEAL}: a person must decide`, { authority: 'Rule: Confirmation tolerance v3', authKind: 'Rule', register: true, reason: 'Value date differs by one day, outside tolerance' }),
  E('04T11:40:00', 'bola', 'proposal.accept', 'approval', 'Outright Forwards', 'deal', `Accepted the mismatch AI found on ${DEAL}`, {
    authority: 'Approval: TASK-77455',
    authKind: 'Approval',
    reason: 'Agreed with the counterparty: 05 May 2027 is right, they will send a corrected MT300',
    control: { what: 'AI finding accepted', maker: 'Confirmation Matching', checker: 'Bola Adeyemi', fourEyes: 'Kept', group: 'AI accepted by a person' },
    changes: [{ field: 'Confirmation', before: 'Mismatch found', after: 'Correction requested' }],
    waitedSince: '2026-11-04T11:03:00',
    targetMins: 240,
  }),

  /* ---------- Thu 5 Nov ---------- */
  E('05T07:30:00', 'rules', 'rules.release.load', 'system', 'Business Rules', 'rules', 'Loaded Deal validation v15', { authority: 'Approval: REL-2026-31', changes: [{ field: 'Version', before: 'v14', after: 'v15' }] }),
  E('05T12:18:00', 'ngozi', 'charge.waive', 'approval', 'Outright Forwards', 'deal', `Waived the full amendment fee on ${DEAL}`, {
    authority: 'Approval: WVR-CHG-0488',
    authKind: 'Approval',
    reason: 'Relationship request',
    flag: 'Full waiver',
    context: 'Flagged: the fee was waived to zero.',
    control: { what: 'Fee waiver', maker: 'Ngozi Eze', checker: 'Ngozi Eze', fourEyes: 'Broken', group: 'Waivers' },
    changes: [{ field: 'Amendment fee', before: 'NGN 25,000.00', after: 'NGN 0.00', hidden: true }],
  }),

  /* ---------- Fri 6 Nov ---------- */
  E('06T20:47:33', 'chinedu', 'user.login', 'access', 'Users', 'chinedu', 'Signed in from outside the bank network, without the VPN', { authority: 'Role: Product Controller', flag: 'Outside the bank network', context: 'Flagged: Egora may only be used inside the bank network or through the bank VPN.', place: 'Outside the bank', ip: '102.89.34.7' }),
  E('06T21:14:00', 'chinedu', 'charge.rate.update', 'setup', 'Charges', 'charge', 'Lowered the FX commission rate at 9:14 PM', {
    authority: 'Approval: CHG-2026-114',
    authKind: 'Approval',
    reason: 'Corporate pricing review',
    flag: 'After hours',
    context: 'Flagged: a sensitive change outside working hours, from outside the bank network.',
    control: { what: 'Charge rate change', maker: 'Chinedu Eze', checker: 'Bola Adeyemi', fourEyes: 'Kept', group: 'Setup changes' },
    changes: [{ field: 'Rate', before: '0.15%', after: '0.10%' }],
    place: 'Outside the bank',
    ip: '102.89.34.7',
  }),

  /* ---------- Sat 7 Nov ---------- */
  E('07T16:40:20', 'folake', 'audit.view', 'access', 'Outright Forwards', 'deal', `Viewed the audit history of ${DEAL}`, { authority: 'Role: Compliance Officer', reason: 'Weekly review of waivers' }),
  E('07T18:05:00', 'folake', 'kill-switch.activate', 'approval', 'AI Skills', 'ai', 'Set the screening AI to advise only', {
    authority: 'Override: Compliance kill switch',
    authKind: 'Override',
    reason: 'Two wrong clearances in the weekly sample',
    flag: 'Privileged',
    context: 'Flagged: a kill switch was used.',
    control: { what: 'Kill switch', maker: 'Folake Adeyemi', checker: null, fourEyes: 'Override', group: 'Overrides and kill switches' },
    changes: [{ field: 'Screening AI', before: 'May clear low-risk matches', after: 'Advise only' }],
  }),

  /* ---------- recorded late: these reached the trail after the events above ---------- */
  E('06T10:26:00', 'core', 'corebanking.post-transaction', 'integration', 'Outright Forwards', 'deal', `Core banking did not confirm the November commission of ${DEAL}`, { result: 'Not confirmed', authority: 'Interface: Core banking postings', flag: 'Unknown outcome', context: 'No reply within 60 seconds. Nobody has confirmed it.' }),
  E('05T15:22:00', 'adaeze', 'customer.pii.view', 'access', 'Legal Entity', 'nestle', 'Viewed the BVN of Nestle Nigeria Plc’s directors', { authority: 'Role: Treasury Dealer', flag: 'Sensitive data viewed', context: 'Flagged: there was no open task for this counterparty.' }),
  E('04T14:20:00', 'uche', 'customer.mandate.update', 'setup', 'Legal Entity', 'lafarge', 'Changed the signing mandate of Lafarge Africa Plc', {
    authority: 'Approval: MND-2026-058',
    authKind: 'Approval',
    reason: 'Board resolution of 30 Oct 2026',
    control: { what: 'Mandate change', maker: 'Uche Nnamdi', checker: 'Bola Adeyemi', fourEyes: 'Kept', group: 'Setup changes' },
    changes: [{ field: 'Signing mandate', before: 'Any two directors', after: 'Any two directors, one must be the MD' }],
    evidence: ['Board resolution.pdf'],
  }),
];

// where each flag stands
export const SEED_FLAGS = {
  'AE-0011': { status: 'Resolved', by: 'Funmi Kalu' },
  'AE-0025': { status: 'Not reviewed' },
  'AE-0026': { status: 'Not reviewed' },
  'AE-0027': { status: 'Finding raised', findingId: 'AUD-F-0007' },
  'AE-0029': { status: 'Not reviewed' },
  'AE-0030': { status: 'Not reviewed' },
  'AE-0031': { status: 'Not reviewed' },
};

export const SEED_FINDINGS = [
  {
    id: 'AUD-F-0007',
    title: 'FX commission lowered after hours from outside the bank network',
    severity: 'High',
    owner: 'Treasury Operations',
    due: '2026-11-21',
    status: 'Waiting for explanation',
    raisedBy: 'Grace Williams',
    raisedAt: '2026-11-07T10:32:00',
    eventId: 'AE-0027',
    found: 'Chinedu Eze lowered the FX commission rate on 06 Nov 2026 at 09:14 PM, from outside the bank network. Maker Chinedu Eze, checker Bola Adeyemi. Reason given: Corporate pricing review.',
    explainFrom: 'Chinedu Eze',
    steps: [{ at: '2026-11-07T10:32:00', by: 'Grace Williams', text: 'Raised the finding and asked Chinedu Eze to explain' }],
  },
];

// what the demo tamper does: someone edits the stored value directly
export const TAMPER = { id: 'AE-0032', field: 'Signing mandate', value: 'Any one director' };
