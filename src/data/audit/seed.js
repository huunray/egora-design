// Audit: the 87 sample events (3 to 7 Nov 2026) and the one finding (AUDIT.md §24, in Egora terms)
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
  grace: P('Grace Williams', 'Internal Audit'),
  flow: { name: 'Workflow Engine', role: 'Business Process', kind: 'system' },
  rules: { name: 'Rules Engine', role: 'Business Rules', kind: 'system' },
  eod: { name: 'End of Day', role: 'Processing Cycle', kind: 'system' },
  swift: { name: 'SWIFT', role: 'Outside system', kind: 'outside' },
  core: { name: 'Core Banking', role: 'Outside system', kind: 'outside' },
  ai: { name: 'Confirmation Matching', role: 'AI agent', kind: 'ai' },
  screen: { name: 'Sanctions Screening', role: 'AI agent', kind: 'ai' },
  lists: { name: 'Sanctions List Service', role: 'Outside system', kind: 'outside' },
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
const IP = { adaeze: '10.20.4.31', bola: '10.20.6.18', ngozi: '10.20.2.7', chinedu: '10.20.5.44', funmi: '10.20.6.52', folake: '10.20.9.12', tunde: '10.20.7.23', uche: '10.30.1.15', grace: '10.20.9.40' };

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
    technical: { action, session: session ?? (person ? `S-${at.slice(0, 2)}-${who.slice(0, 3).toUpperCase()}` : null), ip: ip ?? (person ? IP[who] : null), correlation: corr ?? { deal: 'c0014-0014', lafarge: 'c0311-0311', eod: 'c1103-0001', chinedu: 'c0044-0044', ai: 'c0907-0907', nestle: 'c0388-0388', charge: 'c0114-0114', rules: 'c0015-0015', adaeze: 'c0031-0031' }[rec] ?? `c${String(n).padStart(4, '0')}` },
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

  /* ---------- the screening AI's week (Screening decisions), recorded after the events above ---------- */
  E('03T08:10:00', 'folake', 'autonomy.change', 'setup', 'AI Skills', 'ai', 'Asked to let the screening AI clear low-risk matches', {
    authority: 'Role: Compliance Officer',
    reason: 'Most matches are false positives on common names',
    evidence: ['Screening sample, October.xlsx'],
  }),
  E('03T08:10:02', 'flow', 'workflow.task.create', 'approval', 'AI Skills', 'ai', 'Created an approval task for the screening AI change', {
    authority: 'Workflow: AI Skills › Change v2',
    next: 'Went to the Treasury Head',
  }),
  E('03T09:30:00', 'ngozi', 'approval.grant', 'approval', 'AI Skills', 'ai', 'Approved letting the screening AI clear low-risk matches', {
    authority: 'Approval: AIS-2026-021',
    authKind: 'Approval',
    reason: 'Clearing only matches that score under 20, with a weekly sample by Compliance',
    control: {
      what: 'AI autonomy change',
      maker: 'Folake Adeyemi',
      checker: 'Ngozi Eze',
      fourEyes: 'Kept',
      group: 'Setup changes',
    },
    waitedSince: '2026-11-03T08:10:02',
    targetMins: 240,
    changes: [
      {
        field: 'Screening AI',
        before: 'Advise only',
        after: 'May clear low-risk matches',
      },
    ],
  }),
  E('03T09:31:10', 'rules', 'rules.publish', 'system', 'AI Skills', 'ai', 'Published the clearing threshold of the screening AI', {
    authority: 'Approval: AIS-2026-021',
    changes: [
      {
        field: 'Clearing threshold',
        before: 'None',
        after: 'Match score under 20',
      },
    ],
  }),
  E('04T07:00:00', 'lists', 'sanctions.list.load', 'integration', 'AI Skills', 'ai', 'Received the overnight sanctions list update', {
    authority: 'Interface: Sanctions lists',
    context: 'UN, OFAC and EU lists · 112 names added, 9 removed',
    changes: [{ field: 'Names on the lists', before: '14,806', after: '14,909' }],
  }),
  E('04T09:12:00', 'screen', 'agent.run', 'rule', 'AI Skills', 'ai', 'Cleared 46 low-risk screening matches', {
    authority: 'Rule: Screening AI may clear scores under 20',
    reason: 'Every cleared match scored under 20',
    changes: [{ field: 'Matches cleared', after: '46' }],
  }),
  E('04T09:40:00', 'screen', 'agent.run', 'rule', 'AI Skills', 'ai', 'Sent 3 screening matches to a person: they scored 20 or more', {
    authority: 'Rule: Screening AI may clear scores under 20',
    reason: 'Scores 24, 31 and 58',
    changes: [{ field: 'Matches for a person', after: '3' }],
  }),
  E('04T10:05:00', 'folake', 'proposal.accept', 'approval', 'AI Skills', 'ai', 'Confirmed the 3 screening matches the AI sent for a decision', {
    authority: 'Approval: SCR-TASK-1182',
    authKind: 'Approval',
    reason: 'Two false positives cleared; one held for enhanced due diligence',
    control: {
      what: 'AI finding accepted',
      maker: 'Sanctions Screening',
      checker: 'Folake Adeyemi',
      fourEyes: 'Kept',
      group: 'AI accepted by a person',
    },
    waitedSince: '2026-11-04T09:40:00',
    targetMins: 120,
    changes: [{ field: 'Held for due diligence', after: '1' }],
  }),
  E('05T07:00:00', 'lists', 'sanctions.list.load', 'integration', 'AI Skills', 'ai', 'Received the overnight sanctions list update', {
    authority: 'Interface: Sanctions lists',
    context: 'UN, OFAC and EU lists · 18 names added',
    changes: [{ field: 'Names on the lists', before: '14,909', after: '14,927' }],
  }),
  E('05T09:05:00', 'screen', 'agent.run', 'rule', 'AI Skills', 'ai', 'Cleared 52 low-risk screening matches', {
    authority: 'Rule: Screening AI may clear scores under 20',
    reason: 'Every cleared match scored under 20',
    changes: [{ field: 'Matches cleared', after: '52' }],
  }),
  E('06T07:00:00', 'lists', 'sanctions.list.load', 'integration', 'AI Skills', 'ai', 'Received the overnight sanctions list update', {
    authority: 'Interface: Sanctions lists',
    context: 'OFAC list · 6 names added',
    changes: [{ field: 'Names on the lists', before: '14,927', after: '14,933' }],
  }),
  E('06T09:20:00', 'screen', 'agent.run', 'rule', 'AI Skills', 'ai', 'Cleared 39 low-risk screening matches', {
    authority: 'Rule: Screening AI may clear scores under 20',
    reason: 'Every cleared match scored under 20',
    changes: [{ field: 'Matches cleared', after: '39' }],
  }),
  E('07T10:00:00', 'folake', 'audit.view', 'access', 'AI Skills', 'ai', 'Sampled 25 of the matches the screening AI cleared this week', {
    authority: 'Role: Compliance Officer',
    reason: 'Weekly sample agreed in AIS-2026-021',
  }),
  E('07T17:30:00', 'folake', 'exception.raise', 'approval', 'AI Skills', 'ai', 'Raised exception EXC-2026-00447: two wrong clearances by the screening AI', {
    authority: 'Role: Compliance Officer',
    reason: 'Two cleared matches were true partial matches on the OFAC list',
    changes: [{ field: 'Exception', after: 'EXC-2026-00447 open' }],
    evidence: ['Weekly screening sample 07-11-2026.xlsx'],
  }),
  E('07T18:20:00', 'rules', 'rules.publish', 'system', 'AI Skills', 'ai', 'Withdrew the clearing threshold of the screening AI', {
    authority: 'Override: Compliance kill switch',
    changes: [
      {
        field: 'Clearing threshold',
        before: 'Match score under 20',
        after: 'None: a person decides every match',
      },
    ],
  }),
  E('07T18:30:00', 'screen', 'agent.run', 'rule', 'AI Skills', 'ai', 'Sent 14 open screening matches to a person: advise only', {
    authority: 'Rule: Screening AI may advise, not decide',
    changes: [{ field: 'Matches for a person', after: '14' }],
  }),

  /* ---------- the rest of the week on every other record, recorded after the events above ---------- */
  // Adaeze Okafor (user)
  E('03T17:45:00', 'adaeze', 'user.logout', 'access', 'Users', 'adaeze', 'Signed out', { authority: 'Role: Treasury Dealer' }),
  E('04T08:39:10', 'adaeze', 'user.login.failed', 'access', 'Users', 'adaeze', 'A sign-in failed: wrong password', {
    result: 'Done',
    authority: 'Role: Treasury Dealer',
    context: 'One failed try, then signed in. Not flagged.',
  }),
  E('04T08:40:02', 'adaeze', 'user.login', 'access', 'Users', 'adaeze', 'Signed in', {
    authority: 'Role: Treasury Dealer',
    context: 'Bank network, usual hours. Not flagged.',
  }),
  E('04T18:02:00', 'adaeze', 'user.logout', 'access', 'Users', 'adaeze', 'Signed out', { authority: 'Role: Treasury Dealer' }),
  E('05T08:47:30', 'adaeze', 'user.login', 'access', 'Users', 'adaeze', 'Signed in', {
    authority: 'Role: Treasury Dealer',
    context: 'Bank network, usual hours. Not flagged.',
  }),
  E('05T09:15:00', 'uche', 'role.change', 'setup', 'Users', 'adaeze', 'Added the Money Market Dealer role to Adaeze Okafor', {
    authority: 'Approval: USR-2026-077',
    authKind: 'Approval',
    reason: 'Covering the money market desk in November',
    control: {
      what: 'Role change',
      maker: 'Uche Nnamdi',
      checker: 'Ngozi Eze',
      fourEyes: 'Kept',
      group: 'Setup changes',
    },
    changes: [
      {
        field: 'Roles',
        before: 'Treasury Dealer',
        after: 'Treasury Dealer, Money Market Dealer',
      },
    ],
  }),
  E('05T17:58:00', 'adaeze', 'user.logout', 'access', 'Users', 'adaeze', 'Signed out', { authority: 'Role: Treasury Dealer' }),

  // Chinedu Eze (user)
  E('03T08:45:12', 'chinedu', 'user.login', 'access', 'Users', 'chinedu', 'Signed in', {
    authority: 'Role: Product Controller',
    context: 'Bank network, usual hours. Not flagged.',
  }),
  E('03T17:30:00', 'chinedu', 'user.logout', 'access', 'Users', 'chinedu', 'Signed out', { authority: 'Role: Product Controller' }),
  E('04T17:50:00', 'chinedu', 'user.logout', 'access', 'Users', 'chinedu', 'Signed out', {
    authority: 'Role: Product Controller',
    place: 'Remote through the bank VPN',
    ip: '10.250.3.77',
  }),
  E('05T08:55:40', 'chinedu', 'user.login', 'access', 'Users', 'chinedu', 'Signed in', {
    authority: 'Role: Product Controller',
    context: 'Bank network, usual hours. Not flagged.',
  }),
  E('05T18:10:00', 'chinedu', 'user.logout', 'access', 'Users', 'chinedu', 'Signed out', { authority: 'Role: Product Controller' }),
  E('06T22:02:00', 'chinedu', 'user.logout', 'access', 'Users', 'chinedu', 'Signed out', {
    authority: 'Role: Product Controller',
    place: 'Outside the bank',
    ip: '102.89.34.7',
  }),

  // Lafarge Africa Plc (counterparty)
  E('04T09:35:00', 'tunde', 'classification.change', 'setup', 'Limits', 'lafarge', 'Reviewed the credit classification of Lafarge Africa Plc: stays Performing', {
    authority: 'Approval: LIM-REQ-0192',
    authKind: 'Approval',
    reason: 'Annual credit review',
    control: {
      what: 'Classification review',
      maker: 'Tunde Balogun',
      checker: 'Ngozi Eze',
      fourEyes: 'Kept',
      group: 'Setup changes',
    },
    changes: [
      {
        field: 'Last credit review',
        before: '04 Nov 2025',
        after: '04 Nov 2026',
      },
    ],
  }),
  E('04T09:36:02', 'flow', 'workflow.task.create', 'approval', 'Limits', 'lafarge', 'Created an approval task for the limit renewal of Lafarge Africa Plc', {
    authority: 'Workflow: Limits › Change v3',
    next: 'Went to the Treasury Head',
  }),
  E('04T14:21:02', 'flow', 'workflow.task.create', 'approval', 'Legal Entity', 'lafarge', 'Created an approval task for the mandate change of Lafarge Africa Plc', {
    authority: 'Workflow: Legal Entity › Change v5',
    next: 'Went to the Back office review queue',
  }),
  E('05T10:30:00', 'rules', 'rules.evaluate', 'rule', 'Limits', 'lafarge', 'Checked the renewed limit of Lafarge Africa Plc against its open deals: within limit', {
    authority: 'Rule: Counterparty limit check v6',
    authKind: 'Rule',
    register: true,
    reason: '1 open deal, 33% of the limit used',
    changes: [{ field: 'Limit used', after: '33%' }],
  }),
  E('07T09:05:00', 'bola', 'customer.mandate.view', 'access', 'Legal Entity', 'lafarge', 'Viewed the signing mandate of Lafarge Africa Plc', {
    authority: 'Role: Back Office',
    reason: 'Checking the signatories on a payment instruction',
  }),

  // Nestle Nigeria Plc (counterparty)
  E('03T10:40:02', 'flow', 'workflow.task.create', 'approval', 'Limits', 'nestle', 'Created an approval task for the limit change of Nestle Nigeria Plc', {
    authority: 'Workflow: Limits › Change v3',
    next: 'Went to the Treasury Head',
  }),
  E('03T11:20:00', 'tunde', 'customer.limit.update', 'setup', 'Limits', 'nestle', 'Raised the counterparty limit of Nestle Nigeria Plc', {
    authority: 'Approval: LIM-REQ-0188',
    authKind: 'Approval',
    reason: 'Higher import volumes this quarter',
    control: {
      what: 'Limit increase',
      maker: 'Tunde Balogun',
      checker: 'Ngozi Eze',
      fourEyes: 'Kept',
      group: 'Setup changes',
    },
    changes: [
      {
        field: 'Counterparty limit',
        before: 'NGN 2,500,000,000.00',
        after: 'NGN 3,200,000,000.00',
        hidden: true,
      },
    ],
    evidence: ['Credit memo Nestle Q4.pdf'],
  }),
  E('05T14:38:00', 'uche', 'customer.update', 'setup', 'Legal Entity', 'nestle', 'Asked to change the settlement account of Nestle Nigeria Plc', {
    authority: 'Role: Static Data Maintainer',
    reason: 'Letter from Nestle Nigeria Plc of 04 Nov 2026',
    evidence: ['Nestle account change letter.pdf'],
  }),
  E('05T14:38:02', 'flow', 'workflow.task.create', 'approval', 'Legal Entity', 'nestle', 'Created an approval task for the settlement account of Nestle Nigeria Plc', {
    authority: 'Workflow: Legal Entity › Change v5',
    next: 'Went to the Back office review queue',
  }),
  E('05T16:05:00', 'bola', 'approval.grant', 'approval', 'Legal Entity', 'nestle', 'Approved the new settlement account of Nestle Nigeria Plc', {
    authority: 'Approval: LE-CHG-0341',
    authKind: 'Approval',
    reason: 'Call-back to the treasurer of Nestle Nigeria Plc confirmed the change',
    control: {
      what: 'Settlement account change',
      maker: 'Uche Nnamdi',
      checker: 'Bola Adeyemi',
      fourEyes: 'Kept',
      group: 'Setup changes',
    },
    waitedSince: '2026-11-05T14:38:02',
    targetMins: 240,
    changes: [
      {
        field: 'Settlement account',
        before: '0123456789 · Zenith Bank',
        after: '2034567781 · Access Bank',
      },
    ],
  }),
  E('06T09:10:00', 'rules', 'rules.evaluate', 'rule', 'Legal Entity', 'nestle', 'Checked Nestle Nigeria Plc against the sanctions lists: no match', {
    authority: 'Rule: Counterparty screening v2',
    authKind: 'Rule',
    register: true,
    changes: [{ field: 'Screening', after: 'No match' }],
  }),
  E('07T11:30:00', 'folake', 'audit.view', 'access', 'Legal Entity', 'nestle', 'Viewed the audit history of Nestle Nigeria Plc', {
    authority: 'Role: Compliance Officer',
    reason: 'Following up the BVN view of 05 Nov 2026',
  }),

  // End of Day run of 03 Nov (same run, so Batch Audit still reads it)
  E('03T18:20:00', 'funmi', 'eod.start', 'eod', 'Processing Cycle', 'eod', 'Started End of Day for 03 Nov 2026', { authority: 'Role: Operations' }),
  E('03T18:34:00', 'eod', 'eod.maturity.check', 'eod', 'Processing Cycle', 'eod', 'Checked deals maturing today: none', {
    authority: 'Schedule: Standard EOD, 06:30 PM',
    changes: [{ field: 'Maturing deals', after: '0' }],
  }),
  E('03T18:50:10', 'eod', 'revaluation.run', 'eod', 'Processing Cycle', 'eod', 'Revalued open FX deals at the closing rates', {
    authority: 'Schedule: Standard EOD, 06:30 PM',
    changes: [{ field: 'Deals revalued', after: '42' }],
  }),
  E('03T18:58:30', 'core', 'posting.outcome', 'integration', 'Processing Cycle', 'eod', 'Core banking confirmed the End of Day postings', {
    authority: 'Interface: Core banking postings',
    changes: [{ field: 'Postings confirmed', after: '86 of 86' }],
  }),
  E('03T19:06:20', 'eod', 'eod.complete', 'eod', 'Processing Cycle', 'eod', 'End of Day finished for 03 Nov 2026', {
    authority: 'Schedule: Standard EOD, 06:30 PM',
    changes: [{ field: 'Run', after: 'Finished' }],
  }),

  // FX commission (charge)
  E('03T14:02:40', 'flow', 'charge.apply', 'transaction', 'Charges', 'charge', `Applied the FX commission to ${DEAL}`, {
    authority: 'Workflow: Outright Forwards › Create v4',
    changes: [
      {
        field: 'Commission charged',
        after: 'NGN 2,722,320.00',
        hidden: true,
      },
    ],
  }),
  E('06T21:06:02', 'flow', 'workflow.task.create', 'approval', 'Charges', 'charge', 'Created an approval task for the FX commission rate change', {
    authority: 'Workflow: Charges › Change v2',
    next: 'Went to Bola Adeyemi',
  }),
  E('06T21:12:00', 'bola', 'approval.grant', 'approval', 'Charges', 'charge', 'Approved lowering the FX commission rate', {
    authority: 'Approval: CHG-2026-114',
    authKind: 'Approval',
    reason: 'Corporate pricing review',
    waitedSince: '2026-11-06T21:06:02',
    targetMins: 240,
  }),
  E('07T09:00:00', 'rules', 'rules.evaluate', 'rule', 'Charges', 'charge', 'Checked the new FX commission rate against the pricing policy: below the 0.12% floor', {
    authority: 'Rule: Charge pricing policy v4',
    authKind: 'Rule',
    register: true,
    reason: 'New rate 0.10% is under the floor of 0.12%',
    changes: [{ field: 'Pricing check', after: 'Below floor' }],
  }),
  E('07T10:25:00', 'grace', 'audit.view', 'access', 'Charges', 'charge', 'Viewed the audit history of FX_COMM', {
    authority: 'Role: Internal Audit',
    reason: 'Reviewing the after-hours rate change',
  }),

  // Deal validation (rule package)
  E('04T14:48:00', 'chinedu', 'rules.edit', 'setup', 'Business Rules', 'rules', 'Changed the forward tenor check in Deal validation (draft v15)', {
    authority: 'Role: Product Controller',
    reason: 'Treasury asked for forwards up to 18 months',
    place: 'Remote through the bank VPN',
    ip: '10.250.3.77',
  }),
  E('04T14:48:02', 'flow', 'workflow.task.create', 'approval', 'Business Rules', 'rules', 'Created an approval task for Deal validation v15', {
    authority: 'Workflow: Business Rules › Publish v2',
    next: 'Went to the Treasury Head',
  }),
  E('04T15:30:00', 'ngozi', 'rules.publish', 'setup', 'Business Rules', 'rules', 'Approved and published Deal validation v15', {
    authority: 'Approval: REL-2026-31',
    authKind: 'Approval',
    reason: 'Tested on last month’s deals: no change in results apart from tenor',
    control: {
      what: 'Rule release',
      maker: 'Chinedu Eze',
      checker: 'Ngozi Eze',
      fourEyes: 'Kept',
      group: 'Setup changes',
    },
    waitedSince: '2026-11-04T14:48:02',
    targetMins: 480,
    changes: [
      {
        field: 'Forward tenor limit',
        before: '12 months',
        after: '18 months',
      },
    ],
  }),
  E('06T10:00:00', 'rules', 'rules.evaluate', 'rule', 'Business Rules', 'rules', 'Checked 31 deals against Deal validation v15: all passed', {
    authority: 'Rule: Deal validation v15',
    authKind: 'Rule',
    register: true,
    changes: [{ field: 'Deals checked', after: '31 passed' }],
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
