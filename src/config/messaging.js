// Messaging: its own sidebar entry (after Operation). The landing page lists the message groups and their cards;
// Financial Messages has the four screens built from the Kachasi Financial Messages spec (prototype v103).
export const MESSAGING_BASE = '/messaging';
// the landing page (message groups and their cards); /messaging redirects here
export const MESSAGING_HOME = `${MESSAGING_BASE}/overview`;

// the four Financial Messages screens (each is also a submenu entry)
export const MESSAGING_SECTIONS = [
  {
    seg: 'gpi-tracker',
    hidden: true, // parked 24 Nov 2026: off the menu, routes redirect to Incoming; pages and data kept
    label: 'GPI Tracker',
    code: 'FIN-GPI-00',
    badge: 'gpi',
    description: 'Where each cross-border payment is in the chain of banks, recalls both ways, and what operations must act on.',
    keywords: 'gpi uetr tracker payment recall hop nostro correspondent pacs.008 mt103 pacs.009 mt202',
  },
  {
    seg: 'product-map',
    hidden: true, // parked 24 Nov 2026: products will carry their message type instead; pages and data kept
    label: 'Incoming Messages – Product Map',
    navLabel: 'Incoming Product Map',
    code: 'FIN-MAP-02',
    badge: 'Product Map',
    description: 'Which product each incoming SWIFT message (MT or MX) links to.',
    keywords: 'product map routing rule incoming message type deal product',
  },
  {
    seg: 'incoming',
    label: 'Incoming Messages',
    code: 'FIN-INC-04',
    badge: 'Inward Queue',
    description: 'Every SWIFT message received, the deal or transfer it links to, and the ones that need a person.',
    keywords: 'incoming inward received matched not matched technical issue mt300 mt320 mt910 mt950',
  },
  {
    seg: 'outgoing',
    label: 'Outgoing Messages',
    code: 'FIN-OUT-05',
    badge: 'Outward Queue',
    description: 'Every SWIFT message we send, from draft through approval to SWIFT’s answer (ACK or NAK).',
    keywords: 'outgoing outward builder draft approval release ack nak mt300 mt320 mt202 pacs.009',
  },
  // Messaging Framework (BRD EGR-BRD-MSG-001, 25 Nov 2026): operations queue, then the set-up screens and reference data
  {
    seg: 'exceptions',
    label: 'Exception Workbench',
    code: 'MSG-EXC-06',
    badge: 'Work queue',
    description: 'Every message that failed validation, matching or delivery, or is held: repair, re-send, reject or escalate it.',
    keywords: 'exception workbench failed held unmatched partial match alleged duplicate sanctions nostro break repair resend escalate',
    singular: 'Exception',
  },
  {
    seg: 'setup',
    label: 'Message Set-up',
    code: 'MSG-SET-01',
    badge: 'Screen 1',
    description: 'What is created, for which event, for whom, in which format and through which gateway.',
    keywords: 'message set-up definition event product receiver role contact template gateway format sd filter audit filter',
    singular: 'Message Set-up',
  },
  {
    seg: 'senders',
    label: 'Sender Set-up',
    code: 'MSG-SND-02',
    badge: 'Screen 2',
    description: 'When and how a created message is sent: status, advice type, adapter, real-time or batch, retries and cut-offs.',
    keywords: 'sender set-up dispatch real-time batch retry adapter jms cut-off',
    singular: 'Sender Set-up',
  },
  {
    seg: 'templates',
    label: 'Template Library',
    code: 'MSG-TPL-07',
    badge: 'Templates',
    description: 'Versioned templates for every message type, format and language, with a preview.',
    keywords: 'template library version language pdf html text swift preview',
    singular: 'Template',
  },
  {
    seg: 'catalogue',
    label: 'Catalogue & Gateways',
    code: 'MSG-CAT-05',
    badge: 'Reference',
    description: 'The 14 message types, the MT and MX catalogue by phase, and every gateway with its health.',
    keywords: 'catalogue mt mx iso 20022 gateway health phase translation',
  },
  // the Checker's review of a set-up change (opened from Home › My Work); not on the menu
  { seg: 'approvals', label: 'Change Approvals', code: 'MSG-APR-05', hidden: true, singular: 'Change Request' },
].map((s) => ({ ...s, to: `${MESSAGING_BASE}/${s.seg}` }));

// the sections on the menu now (Incoming and Outgoing); /messaging and the Overview open the first
export const MESSAGING_SHOWN = MESSAGING_SECTIONS.filter((s) => !s.hidden);
export const MESSAGING_START = MESSAGING_SHOWN[0].to;

export const sectionOf = (seg) => MESSAGING_SECTIONS.find((s) => s.seg === seg);

// the landing page's message groups; only Financial Messages has screens so far
export const MESSAGE_GROUPS = [
  {
    id: 'financial',
    label: 'Financial Messages',
    description: 'SWIFT MT and MX messages: tracking, product map, incoming and outgoing messages',
    cards: MESSAGING_SECTIONS,
  },
  {
    id: 'regulatory',
    label: 'Regulatory Messages',
    description: 'Returns and reports sent to regulators',
    cards: [
      { seg: 'cbn-returns', label: 'CBN FX Returns', code: 'REG-CBN-01', badge: 'CBN', description: 'Daily FX purchase and sale returns to the Central Bank of Nigeria.', keywords: 'cbn trms fx returns regulator', soon: true },
      { seg: 'nfiu-reports', label: 'NFIU Reports', code: 'REG-NFIU-02', badge: 'NFIU', description: 'Currency and suspicious transaction reports to the NFIU.', keywords: 'nfiu ctr str goaml regulator', soon: true },
    ],
  },
  {
    id: 'gateway',
    label: 'Gateway IO Message',
    description: 'What passes through the message gateway, in and out',
    cards: [{ seg: 'gateway-log', label: 'Gateway Message Log', code: 'GIO-LOG-01', badge: 'Gateway', description: 'Every file and message the gateway sent or received, with its delivery state.', keywords: 'gateway io log file sftp', soon: true }],
  },
];

// the submenu entry (and section) a path belongs to
export const messagingSectionAt = (pathname) => {
  if (!pathname.startsWith(MESSAGING_BASE)) return null;
  const seg = pathname.slice(MESSAGING_BASE.length + 1).split('/')[0];
  return sectionOf(seg) ?? null;
};
