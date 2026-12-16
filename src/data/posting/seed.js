/*
 * Posting — demonstration seed (spec §7.4, §8.6, §17): 14 active posting events, 10 active posting rules, the journals
 * of three earlier hand-off batches, six Ready journals, one Failed, one Held in suspense and two manual journals.
 * The automatic journals are built by the engine from the seeded events and rules, so every seeded figure balances.
 * The three earlier batches hold 42 journals, so the automatic journals run from JNL-000470 (not 481) to JNL-000517.
 */
import { BOOK_OF, PEOPLE, SUSPENSE } from './reference.js';
import { generate } from './engine.js';

const { MAKER, APPROVER } = PEOPLE;
const A = (name, label, sample) => ({ name, label, sample });
// the accounting attributes of a seeded event, read from what it is (accrual, revaluation, cash step)
const attrsOf = (key, module) => {
  const accrual = /accrual/.test(key);
  const reval = /reval/.test(key);
  const end = /maturity|end|sell|receipt/.test(key);
  return {
    eventType: accrual ? 'Accrual' : reval ? 'MTM' : /interest/.test(key) ? 'Interest' : 'Nominal',
    description: '',
    category: accrual || reval ? 'INVENTORY' : end ? 'REALIZED' : 'BALANCE',
    property: accrual || reval ? 'NONE' : 'PAYMENT',
    retroactivity: accrual || reval ? 'Closing Period' : 'None',
    bookingMethod: reval ? 'Incremental' : accrual ? 'Reversal' : 'N/A',
    prompt: module === 'EOD Operations' ? 'EOD (batch)' : 'Real time',
    fee: false,
    triggers: accrual ? ['POSITION_VALUATION'] : reval ? ['FX_REVALUATION'] : /maturity|end/.test(key) ? ['MATURITY', 'SETTLEMENT'] : /receipt/.test(key) ? ['PAYMENT'] : ['TRADE_CREATION', 'SETTLEMENT'],
  };
};
const EV = (key, label, module, product, amounts, ref, extra = {}) => ({
  key,
  label,
  module,
  product,
  amounts,
  ref,
  ...attrsOf(key, module),
  ccy: 'NGN',
  status: 'Active',
  pend: null,
  by: MAKER,
  log: [
    { when: '2026-01-12T10:15:00', who: MAKER, what: 'Defined and sent for approval' },
    { when: '2026-01-12T15:40:00', who: APPROVER, what: 'Approved' },
  ],
  ...extra,
});

// what each seeded event is for, and the deal services that raise it (shown on the rule wizard's event cards)
const ABOUT = {
  'mm.placement.start': [['New deal'], 'Posts the principal when a money market placement is paid out to the counterparty.'],
  'mm.accrual.daily': [['Revaluate'], 'Books the day\'s interest earned on running placements at end of day.'],
  'mm.interest.receipt': [['Interest payment'], 'Posts interest received on a placement and the withholding tax deducted.'],
  'mm.maturity': [['Maturity'], 'Posts the principal returned when a placement is repaid at maturity.'],
  'repo.reverse.start': [['New deal'], 'Posts the cash paid out when a reverse repo starts.'],
  'repo.reverse.end': [['Maturity'], 'Posts the cash and repo interest received when a reverse repo ends.'],
  'fx.spot.buy': [['New deal', 'Settlement'], 'Posts the naira paid when the bank buys foreign currency on a spot deal.'],
  'fx.spot.sell': [['New deal', 'Settlement'], 'Posts the naira received when the bank sells foreign currency on a spot deal.'],
  'fx.reval.daily': [['Revaluate'], 'Books the daily fair value change on open FX positions.'],
  'bond.buy': [['New deal'], 'Posts the principal and accrued interest paid when a bond is bought.'],
  'bond.sell': [['Liquidate'], 'Posts the principal and accrued interest received when a bond is sold.'],
  'bond.coupon': [['Coupon payment'], 'Posts the coupon received on a bond holding.'],
  'bond.reval.daily': [['Revaluate'], 'Books the daily fair value change on bonds held at fair value.'],
  'tbill.buy': [['New deal'], 'Posts the purchase cost paid when a treasury bill is bought.'],
};
const withAbout = (e) => (ABOUT[e.key] ? { ...e, services: ABOUT[e.key][0], description: ABOUT[e.key][1] } : e);

export const seedEvents = () => [
  EV('mm.placement.start', 'Placement paid out', 'Deals', 'Money Market', [A('principal', 'Principal', 500000000)], 'MM2026/0000021'),
  EV('mm.accrual.daily', 'Daily interest accrual', 'EOD Operations', 'Money Market', [A('interest', 'Interest', 2935616.44)], 'MM2026/0000018'),
  EV('mm.interest.receipt', 'Interest received', 'Deals', 'Money Market', [A('interest', 'Interest', 13130137), A('wht', 'Withholding tax', 1313013.7)], 'MM2026/0000019'),
  EV('mm.maturity', 'Placement repaid at maturity', 'Deals', 'Money Market', [A('principal', 'Principal', 500000000)], 'MM2026/0000012'),
  EV('repo.reverse.start', 'Reverse repo started', 'Deals', 'Reverse repo', [A('cashAmount', 'Cash amount', 1000000000)], 'RP2026/0000017'),
  EV('repo.reverse.end', 'Reverse repo ended', 'Deals', 'Reverse repo', [A('cashAmount', 'Cash amount', 1000000000), A('repoInterest', 'Repo interest', 4520547.95)], 'RP2026/0000011'),
  EV('fx.spot.buy', 'FX spot settled: bank buys', 'Deals', 'FX Spot', [A('nairaAmount', 'Naira amount', 1520000000)], 'FX2026/0000022'),
  EV('fx.spot.sell', 'FX spot settled: bank sells', 'Deals', 'FX Spot', [A('nairaAmount', 'Naira amount', 760000000)], 'FX2026/0000020'),
  EV('fx.reval.daily', 'FX revaluation', 'EOD Operations', 'FX Spot', [A('fairValueChange', 'Fair value change', 8400000)], 'FX2026/0000015'),
  EV('bond.buy', 'Bond purchased', 'Deals', 'Bonds', [A('principal', 'Principal', 2000000000), A('accruedInterest', 'Accrued interest', 35000000)], 'FI2026/0000018'),
  EV('bond.sell', 'Bond sold', 'Deals', 'Bonds', [A('principal', 'Principal', 1000000000), A('accruedInterest', 'Accrued interest', 12500000)], 'FI2026/0000021', {
    // the suggested rule a new posting rule starts from (§8.3.2)
    suggest: [
      { g: 'A', dc: 'D', res: 'NOSTRO', amt: 'principal', narr: '{ref} principal' },
      { g: 'A', dc: 'C', res: 'PRODUCT_GL', acct: 'securities-fvoci', amt: 'principal', narr: '{ref} principal' },
      { g: 'A', dc: 'D', res: 'NOSTRO', amt: 'accruedInterest', narr: '{ref} accrued interest' },
      { g: 'A', dc: 'C', res: 'PRODUCT_GL', acct: 'interest-receivable', amt: 'accruedInterest', narr: '{ref} accrued interest' },
    ],
  }),
  EV('bond.coupon', 'Bond coupon received', 'Deals', 'Bonds', [A('coupon', 'Coupon', 75000000)], 'FI2026/0000009'),
  EV('bond.reval.daily', 'Bond revaluation', 'EOD Operations', 'Bonds', [A('fairValueChange', 'Fair value change', 12000000)], 'FI2026/0000018'),
  EV('tbill.buy', 'Treasury bill purchased', 'Deals', 'Treasury Bills', [A('purchaseCost', 'Purchase cost', 450000000)], 'TB2026/0000014'),
].map(withAbout);

const E = (g, dc, res, acct, amt, narr) => ({ g, dc, res, acct, amt, pct: 100, narr });
const SYNC = { mode: 'SYNC', wait: 30, retries: 0, funds: 'Enquiry', after: '' };
const DEFERRED = { mode: 'DEFERRED', wait: 30, retries: 3, funds: 'None', after: '' };
const NOTIFY = { posted: ['Dealer (originating user)'], rejected: ['Originating user', 'Finance operations queue'], unknown: ['Finance operations queue'], held: ['Releaser role'] };
const R = (id, version, name, source, event, entries, groups, { dup = { action: 'Hold', window: 10 }, effective = '2026-01-15' } = {}) => ({
  id,
  version,
  name,
  source,
  event,
  state: 'ACTIVE',
  effective,
  author: MAKER,
  entries,
  release: { groups, order: 'Sequential', onFail: 'Stop and hold', cutoff: 'Queue' },
  dup,
  notify: NOTIFY,
  simulation: null,
  log: [
    { when: `${effective}T09:30:00`, who: MAKER, what: `Version ${version} submitted for approval` },
    { when: `${effective}T14:05:00`, who: APPROVER, what: `Approved; active from ${effective.slice(8, 10)}/${effective.slice(5, 7)}/${effective.slice(0, 4)}` },
  ],
});
const ALLOW = { action: 'Allow', window: 0 };

export const seedRules = () => [
  R('RULE-MM-PLACEMENT', '2.0', 'Money market placement paid out', 'Treasury accounting policy TAP-04 §3.1', 'mm.placement.start', [E('A', 'D', 'PRODUCT_GL', 'placement-asset', 'principal', '{ref} placement principal'), E('A', 'C', 'NOSTRO', '', 'principal', '{ref} placement principal')], { A: SYNC }, { effective: '2026-06-01' }),
  R('RULE-MM-ACCRUAL', '1.0', 'Money market daily interest accrual', 'Treasury accounting policy TAP-04 §3.4', 'mm.accrual.daily', [E('A', 'D', 'PRODUCT_GL', 'interest-receivable', 'interest', '{ref} interest accrued'), E('A', 'C', 'PRODUCT_GL', 'interest-income-placements', 'interest', '{ref} interest accrued')], { A: DEFERRED }, { dup: ALLOW }),
  R('RULE-MM-INTEREST', '1.0', 'Money market interest received', 'Treasury accounting policy TAP-04 §3.5; FIRS WHT circular 2024/03', 'mm.interest.receipt', [
    E('A', 'D', 'NOSTRO', '', 'interest', '{ref} interest received'),
    E('A', 'C', 'PRODUCT_GL', 'interest-receivable', 'interest', '{ref} interest received'),
    E('B', 'D', 'FIXED_GL', '10450021', 'wht', '{ref} withholding tax'),
    E('B', 'C', 'NOSTRO', '', 'wht', '{ref} withholding tax'),
  ], { A: SYNC, B: { mode: 'ASYNC', wait: 30, retries: 3, funds: 'None', after: 'A' } }),
  R('RULE-MM-MATURITY', '1.0', 'Money market placement repaid', 'Treasury accounting policy TAP-04 §3.6', 'mm.maturity', [E('A', 'D', 'NOSTRO', '', 'principal', '{ref} principal repaid'), E('A', 'C', 'PRODUCT_GL', 'placement-asset', 'principal', '{ref} principal repaid')], { A: SYNC }),
  R('RULE-REPO-REV-START', '1.0', 'Reverse repo cash paid', 'Treasury accounting policy TAP-06 §2.1', 'repo.reverse.start', [E('A', 'D', 'PRODUCT_GL', 'repo-receivable', 'cashAmount', '{ref} reverse repo cash'), E('A', 'C', 'NOSTRO', '', 'cashAmount', '{ref} reverse repo cash')], { A: SYNC }),
  R('RULE-FX-SPOT-BUY', '1.0', 'FX spot bought: naira paid', 'Treasury accounting policy TAP-07 §1.2', 'fx.spot.buy', [E('A', 'D', 'FIXED_GL', '10110002', 'nairaAmount', '{ref} FX bought'), E('A', 'C', 'FIXED_GL', '10110001', 'nairaAmount', '{ref} FX bought')], { A: SYNC }),
  R('RULE-FX-SPOT-SELL', '1.0', 'FX spot sold: naira received', 'Treasury accounting policy TAP-07 §1.3', 'fx.spot.sell', [E('A', 'D', 'FIXED_GL', '10110001', 'nairaAmount', '{ref} FX sold'), E('A', 'C', 'FIXED_GL', '10110002', 'nairaAmount', '{ref} FX sold')], { A: SYNC }),
  R('RULE-BOND-BUY-FVOCI', '3.0', 'Bond purchased at FVOCI', 'Treasury accounting policy TAP-05 §2.2; IFRS 9 classification memo 2025', 'bond.buy', [
    E('A', 'D', 'PRODUCT_GL', 'securities-fvoci', 'principal', '{ref} bond principal'),
    E('A', 'C', 'NOSTRO', '', 'principal', '{ref} bond principal'),
    E('A', 'D', 'PRODUCT_GL', 'interest-receivable', 'accruedInterest', '{ref} accrued interest bought'),
    E('A', 'C', 'NOSTRO', '', 'accruedInterest', '{ref} accrued interest bought'),
  ], { A: SYNC }, { effective: '2026-09-01' }),
  R('RULE-BOND-REVAL-OCI', '1.0', 'Bond fair value change to OCI', 'Treasury accounting policy TAP-05 §4.1', 'bond.reval.daily', [E('A', 'D', 'PRODUCT_GL', 'securities-fvoci', 'fairValueChange', '{ref} fair value change'), E('A', 'C', 'PRODUCT_GL', 'oci-reserve', 'fairValueChange', '{ref} fair value change')], { A: DEFERRED }, { dup: ALLOW }),
  R('RULE-TBILL-BUY', '1.0', 'Treasury bill purchased', 'Treasury accounting policy TAP-05 §3.1', 'tbill.buy', [E('A', 'D', 'PRODUCT_GL', 'securities-amortised', 'purchaseCost', '{ref} T-bill purchase'), E('A', 'C', 'NOSTRO', '', 'purchaseCost', '{ref} T-bill purchase')], { A: SYNC }),
];

/* ---------- journals ---------- */
// one happening per row: [journal id(s), value date, event key, deal ref, amounts, cashflow row]
const H = (ids, date, key, ref, amounts) => ({ ids: [].concat(ids), date, key, ref, amounts });
const BATCHES = [
  {
    id: 'GLB-20261130',
    at: '2026-11-30T19:00:00',
    ack: '2026-11-30T19:04:00',
    rows: [
      H(470, '2026-11-30', 'mm.placement.start', 'MM2026/0000014', { principal: 300000000 }),
      H(471, '2026-11-30', 'mm.accrual.daily', 'MM2026/0000014', { interest: 1150684.93 }),
      H(472, '2026-11-30', 'mm.accrual.daily', 'MM2026/0000012', { interest: 2054794.52 }),
      H(473, '2026-11-30', 'repo.reverse.start', 'RP2026/0000013', { cashAmount: 800000000 }),
      H(474, '2026-11-30', 'fx.spot.buy', 'FX2026/0000016', { nairaAmount: 1140000000 }),
      H(475, '2026-11-30', 'fx.spot.sell', 'FX2026/0000017', { nairaAmount: 456000000 }),
      H(476, '2026-11-30', 'bond.buy', 'FI2026/0000015', { principal: 1500000000, accruedInterest: 21250000 }),
      H(477, '2026-11-30', 'bond.reval.daily', 'FI2026/0000015', { fairValueChange: 6300000 }),
      H(478, '2026-11-30', 'tbill.buy', 'TB2026/0000011', { purchaseCost: 980000000 }),
      H([479, 480], '2026-11-30', 'mm.interest.receipt', 'MM2026/0000009', { interest: 8219178.08, wht: 821917.81 }),
      H(481, '2026-11-30', 'mm.maturity', 'MM2026/0000009', { principal: 400000000 }),
      H(482, '2026-11-30', 'tbill.buy', 'TB2026/0000012', { purchaseCost: 245000000 }),
      H(483, '2026-11-30', 'mm.placement.start', 'MM2026/0000015', { principal: 650000000 }),
      H(484, '2026-11-30', 'fx.spot.buy', 'FX2026/0000018', { nairaAmount: 760000000 }),
      H(485, '2026-11-30', 'mm.accrual.daily', 'MM2026/0000015', { interest: 1602739.73 }),
      H(486, '2026-11-30', 'repo.reverse.start', 'RP2026/0000014', { cashAmount: 500000000 }),
    ],
  },
  {
    id: 'GLB-20261201',
    at: '2026-12-01T19:00:00',
    ack: '2026-12-01T19:03:00',
    manual: ['MJ-000031'],
    rows: [
      H(487, '2026-12-01', 'mm.accrual.daily', 'MM2026/0000014', { interest: 1150684.93 }),
      H(488, '2026-12-01', 'mm.accrual.daily', 'MM2026/0000015', { interest: 1602739.73 }),
      H(489, '2026-12-01', 'mm.placement.start', 'MM2026/0000016', { principal: 1200000000 }),
      H(490, '2026-12-01', 'fx.spot.sell', 'FX2026/0000019', { nairaAmount: 1064000000 }),
      H(491, '2026-12-01', 'bond.reval.daily', 'FI2026/0000015', { fairValueChange: 4150000 }),
      H(492, '2026-12-01', 'bond.buy', 'FI2026/0000017', { principal: 800000000, accruedInterest: 9600000 }),
      H(493, '2026-12-01', 'tbill.buy', 'TB2026/0000013', { purchaseCost: 615000000 }),
      H(494, '2026-12-01', 'mm.maturity', 'MM2026/0000010', { principal: 250000000 }),
      H(495, '2026-12-01', 'repo.reverse.start', 'RP2026/0000015', { cashAmount: 1250000000 }),
      H(496, '2026-12-01', 'mm.accrual.daily', 'MM2026/0000016', { interest: 3287671.23 }),
    ],
  },
  {
    id: 'GLB-20261202',
    at: '2026-12-02T19:00:00',
    ack: '2026-12-02T19:05:00',
    rows: [
      H(497, '2026-12-02', 'mm.accrual.daily', 'MM2026/0000014', { interest: 1150684.93 }),
      H(498, '2026-12-02', 'mm.accrual.daily', 'MM2026/0000015', { interest: 1602739.73 }),
      H(499, '2026-12-02', 'mm.accrual.daily', 'MM2026/0000016', { interest: 3287671.23 }),
      H(500, '2026-12-02', 'mm.placement.start', 'MM2026/0000017', { principal: 900000000 }),
      H(501, '2026-12-02', 'fx.spot.buy', 'FX2026/0000021', { nairaAmount: 2280000000 }),
      H(502, '2026-12-02', 'bond.reval.daily', 'FI2026/0000017', { fairValueChange: 2750000 }),
      H(503, '2026-12-02', 'tbill.buy', 'TB2026/0000013', { purchaseCost: 380000000 }),
      H(504, '2026-12-02', 'repo.reverse.start', 'RP2026/0000016', { cashAmount: 700000000 }),
      H(505, '2026-12-02', 'mm.maturity', 'MM2026/0000011', { principal: 350000000 }),
      H(506, '2026-12-02', 'bond.buy', 'FI2026/0000019', { principal: 1000000000, accruedInterest: 14800000 }),
      H(507, '2026-12-02', 'fx.spot.sell', 'FX2026/0000020', { nairaAmount: 760000000 }),
      H(508, '2026-12-02', 'mm.accrual.daily', 'MM2026/0000017', { interest: 2465753.42 }),
      // group A posted; group B (the withholding tax leg) refused: 10450021 is closed
      H([509, 515], '2026-12-02', 'mm.interest.receipt', 'MM2026/0000019', { interest: 13130137, wht: 1313013.7 }),
    ],
  },
];
const READY = [
  H(510, '2026-12-03', 'tbill.buy', 'TB2026/0000014', { purchaseCost: 450000000 }),
  H(511, '2026-12-03', 'bond.reval.daily', 'FI2026/0000018', { fairValueChange: 12000000 }),
  H(512, '2026-12-03', 'mm.placement.start', 'MM2026/0000021', { principal: 750000000 }),
  H(513, '2026-12-03', 'mm.accrual.daily', 'MM2026/0000018', { interest: 2935616.44 }),
  H(514, '2026-12-03', 'fx.spot.buy', 'FX2026/0000022', { nairaAmount: 1520000000 }),
  H(517, '2026-12-03', 'repo.reverse.start', 'RP2026/0000017', { cashAmount: 1000000000 }),
];

const jid = (n) => `JNL-${String(n).padStart(6, '0')}`;
let glSeq = 26418;
const glRef = () => `CB${String(++glSeq).padStart(8, '0')}`;

// the automatic journals of one happening: one journal per transaction group
function build(h, events, rules, status) {
  const ev = events.find((e) => e.key === h.key);
  const rule = rules.find((r) => r.event === h.key && r.state === 'ACTIVE');
  const groups = generate(rule.entries, { ref: h.ref, amounts: h.amounts, ccy: 'NGN' });
  return groups.map((g, i) => ({
    id: jid(h.ids[i]),
    kind: 'Automatic',
    date: h.date,
    deal: h.ref,
    event: ev.label,
    eventKey: h.key,
    rule: rule.id,
    ruleVersion: rule.version,
    group: g.g,
    book: BOOK_OF[ev.product],
    lines: g.lines.map((l) => ({ side: l.dc === 'D' ? 'Debit' : 'Credit', account: l.code, amount: l.amount, narr: l.narr })),
    amounts: h.amounts,
    status,
    batch: '',
    glref: '',
    by: 'Egora',
    why: null,
    err: '',
    of: '',
    src: `${h.ref} cash flow v1 · row ${(h.ids[i] % 6) + 1}`,
    hist: [{ when: `${h.date}T${ev.module === 'EOD Operations' ? '18:30' : '11:20'}:00`, who: 'Egora', what: `Generated by ${rule.id} v${rule.version} from ${h.key}${groups.length > 1 ? `, group ${g.g}` : ''}` }],
  }));
}

export function seedJournals(events, rules) {
  const journals = [];
  const batches = [];
  BATCHES.forEach((b) => {
    const mine = b.rows.flatMap((h) => build(h, events, rules, 'Posted'));
    const manual = (b.manual ?? []).map((id) => manualSeed(id));
    const all = [...mine, ...manual];
    let refused = 0;
    all.forEach((j) => {
      j.batch = b.id;
      j.hist.push({ when: b.at, who: 'Egora', what: `Added to ${b.id}` }, { when: b.at, who: 'Egora', what: `Sent in ${b.id}` });
      if (j.id === 'JNL-000515') {
        refused += 1;
        j.status = 'Failed';
        j.err = 'GL account 10450021 is closed in the general ledger. (PST-006)';
        j.hist.push({ when: b.ack, who: 'General ledger', what: `Refused in batch ${b.id}` });
      } else {
        j.glref = glRef();
        j.hist.push({ when: b.ack, who: 'General ledger', what: `Posted, ledger reference ${j.glref}` });
      }
    });
    journals.push(...all);
    batches.push({
      id: b.id,
      createdBy: 'End-of-day run',
      createdAt: b.at,
      journals: all.map((j) => j.id),
      n: all.length,
      total: all.reduce((t, j) => t + j.lines.filter((l) => l.side === 'Debit').reduce((s, l) => s + l.amount, 0), 0),
      status: refused ? `Acknowledged with ${refused} refusal${refused === 1 ? '' : 's'}` : 'Acknowledged',
      sentBy: 'End-of-day run',
      sentAt: b.at,
      ack: all.length - refused,
      refused,
    });
  });
  journals.push(...READY.flatMap((h) => build(h, events, rules, 'Ready')));
  // bond sale: no rule for bond.sell, so the cash received sits in suspense (PST-003)
  journals.push({
    id: 'JNL-000516',
    kind: 'Automatic',
    date: '2026-12-03',
    deal: 'FI2026/0000021',
    event: 'Bond sold',
    eventKey: 'bond.sell',
    rule: '—',
    ruleVersion: '',
    group: 'A',
    book: 'TB_FI_TRADING',
    lines: [
      { side: 'Debit', account: '10110001', amount: 1012500000, narr: 'FI2026/0000021 bond sale' },
      { side: 'Credit', account: SUSPENSE, amount: 1012500000, narr: 'FI2026/0000021 bond sale' },
    ],
    amounts: { principal: 1000000000, accruedInterest: 12500000 },
    status: 'Held in suspense',
    batch: '',
    glref: '',
    by: 'Egora',
    why: null,
    err: 'No posting rule matched bond.sell; the amount is held in suspense. (PST-003)',
    of: '',
    src: 'FI2026/0000021 cash flow v1 · row 2',
    hist: [{ when: '2026-12-03T11:42:00', who: 'Egora', what: 'No posting rule matched bond.sell; held in suspense (PST-003)' }],
  });
  journals.push(manualSeed('MJ-000032'));
  journals.sort((a, b) => b.id.localeCompare(a.id));
  return { journals, batches: batches.reverse() };
}

function manualSeed(id) {
  if (id === 'MJ-000031')
    return {
      id,
      kind: 'Manual',
      date: '2026-12-01',
      deal: '—',
      event: 'Manual journal',
      eventKey: '',
      rule: '—',
      ruleVersion: '',
      group: '',
      book: 'TB_FI_TRADING',
      lines: [
        { side: 'Debit', account: '40120001', amount: 845000, narr: 'Reclassify interest booked to securities' },
        { side: 'Credit', account: '40110001', amount: 845000, narr: 'Reclassify interest booked to securities' },
      ],
      amounts: null,
      status: 'Posted',
      batch: '',
      glref: '',
      by: MAKER,
      why: { reason: 'Reclassification', ref: 'FIN/ADJ/2026/118', narrative: 'MM2026/0000014 interest was booked to securities income; moved to placements income.' },
      err: '',
      of: '',
      src: '—',
      hist: [
        { when: '2026-12-01T10:05:00', who: MAKER, what: 'Raised and sent for approval' },
        { when: '2026-12-01T12:30:00', who: APPROVER, what: 'Approved; Ready' },
      ],
    };
  return {
    id,
    kind: 'Manual',
    date: '2026-12-03',
    deal: '—',
    event: 'Manual journal',
    eventKey: '',
    rule: '—',
    ruleVersion: '',
    group: '',
    book: 'TB_FI_TRADING',
    lines: [
      { side: 'Debit', account: '10410001', amount: 1250000, narr: 'Coupon accrual, FGN bond held at FVOCI' },
      { side: 'Credit', account: '40120001', amount: 1250000, narr: 'Coupon accrual, FGN bond held at FVOCI' },
    ],
    amounts: null,
    status: 'Pending approval',
    batch: '',
    glref: '',
    by: MAKER,
    why: { reason: 'Period-end adjustment', ref: 'FIN/ADJ/2026/124', narrative: 'Coupon accrued on the FGN bond not yet picked up by the accrual run.' },
    err: '',
    of: '',
    src: '—',
    hist: [{ when: '2026-12-03T09:50:00', who: MAKER, what: 'Raised and sent for approval' }],
  };
}
