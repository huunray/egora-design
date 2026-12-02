// Operation › Deals › a deal's view tabs: sample rows for Service History, Posting (on Summary), Charges, Messaging,
// Cashflow, Settlement (with Liquidation), Balance and Documents Everything is built from the deal itself
// (amount, dates, product, counterparty) and a seed from its reference, so a deal always shows the same rows.
import { isoDay, todayIso } from '../utils/format.js';
import { familyFigures } from './dealMath.js';
import { isNewFamily } from '../config/dealFamilies.js';
import { isoRaws } from './isoMessages.js';

const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
const daysBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 864e5);
const stamp = (iso, minutes) => new Date(new Date(`${iso}T09:00:00`).getTime() + minutes * 60e3).toISOString();
const r2 = (n) => Math.round(n * 100) / 100;
const compact = (iso) => iso.replaceAll('-', '');
const bicOf = (name = '') => `${(name.replace(/[^A-Za-z]/g, '').toUpperCase() + 'XXXX').slice(0, 4)}NGLA`;

const OPERATORS = ['Ngozi Okafor', 'Femi Adewale', 'Grace Williams', 'Sarah Ojomo', 'Chinedu Okafor'];

/** fx | security | bond | fund | mm (money market: placements, calls, repos, deposits) */
export const dealKind = (productId = '') => {
  if (productId.startsWith('fx')) return 'fx';
  if (productId === 'bond') return 'bond';
  if (productId === 'zcb' || productId === 'promissory-note') return 'security';
  if (productId === 'fund') return 'fund';
  return 'mm';
};

/** the shared facts every tab builds on */
export function dealContext(deal) {
  const v = deal.values ?? {};
  const seed = hash(deal.ref);
  const kind = dealKind(deal.productId);
  const trade = deal.trade || deal.settlement || todayIso();
  const settle = deal.settlement || trade;
  // the newer product families work their maturity and rates out from the captured terms; use those when present
  const fig = isNewFamily(deal.productId) ? familyFigures(v, deal.productId) : {};
  const ownMaturity = fig.maturityDate || v.maturityDate;
  const maturity = ownMaturity && ownMaturity > settle ? ownMaturity : addDays(settle, kind === 'fx' ? 0 : 91);
  const amount = deal.start || 250_000_000;
  const ownRate = Number(fig.rate ?? v.rate ?? v.discountRate);
  const rate = ownRate > 0 && kind !== 'fx' ? ownRate : 18.5 + (seed % 40) / 10;
  const fxRate = Number(fig.customerRate) > 0 ? Number(fig.customerRate) : 1530 + (seed % 60) + (seed % 100) / 100;
  const ccy = deal.currency || 'NGN';
  const counterCcy = ccy === 'NGN' ? 'USD' : 'NGN';
  // the other leg of an FX deal: naira deals buy/sell dollars at the rate, dollar deals the reverse
  const counterAmount = Math.round((ccy === 'NGN' ? amount / fxRate : amount * fxRate) * 100) / 100;
  const tenor = Math.max(daysBetween(settle, maturity), 1);
  const interest = r2((amount * rate * tenor) / 36500);
  // a deal still in the approval workflow has nothing posted, sent or settled yet: its 'as of' sits before the trade
  const now = todayIso();
  const live = !['Submitted', 'Pending', 'Rejected', 'Draft'].includes(deal.status);
  const today = live ? now : addDays(trade, -1);
  const operator = OPERATORS[seed % OPERATORS.length];
  const checker = OPERATORS[(seed + 2) % OPERATORS.length];
  return { v, seed, kind, trade, settle, maturity, amount, rate, fxRate, ccy, counterCcy, counterAmount, tenor, interest, today, now, live, operator, checker, cp: deal.counterpartyName || 'Counterparty', bic: bicOf(deal.counterpartyName) };
}

const done = (date, today) => (date <= today ? 'done' : 'due');

/* ---------- Service History: the services run on the deal, each with its full record ---------- */

const OUR = { name: 'Egora Treasury', legal: 'Meristem Securities Limited', bic: 'EGORNGLAXXX', address: '20A Gerrard Road, Ikoyi, Lagos, Nigeria', email: 'treasury.ops@egora.ng' };
const fmtN = (n) => Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const later = (iso, mins) => new Date(new Date(iso).getTime() + mins * 60e3).toISOString();
const domainOf = (name = '') => `${name.toLowerCase().replace(/\b(plc|limited|ltd|bank|of|the)\b/g, '').replace(/[^a-z]/g, '') || 'counterparty'}.com`;

// each service's workflow: [queue, stage title, what happened]
const STAGES = {
  booking: [
    ['FO Input', 'Deal captured', 'Deal entered and sent for approval.'],
    ['MO Authorizer', 'Limit and rate checks', 'Counterparty limit and rate tolerance verified.'],
    ['BO Input', 'Back-office review', 'Settlement instructions attached and checked.'],
    ['BO Authorizer', 'Deal activated', 'Deal approved and booked to the ledger.'],
  ],
  confirm: [
    ['Confirmations', 'Confirmation sent', 'Outgoing confirmation released to the counterparty.'],
    ['SWIFT Gateway', 'Acknowledged by the network', 'ACK received from SWIFT.'],
    ['Matching', 'Counterparty confirmation matched', 'Amount, rate and value date matched.'],
  ],
  settle: [
    ['Settlements', 'Payment prepared', 'Settlement entries and the payment message built.'],
    ['Treasury Ops', 'Funding checked', 'Account / nostro cover confirmed.'],
    ['Payments Authorizer', 'Payment released', 'Payment authorised and sent.'],
    ['Reconciliation', 'Settlement confirmed', 'Credit or statement confirmation received.'],
  ],
  maturity: [
    ['Settlements', 'Maturity proceeds expected', 'Principal and interest due from the counterparty.'],
    ['Treasury Ops', 'Funds received', 'Credit confirmation received.'],
    ['Reconciliation', 'Deal closed', 'Balances cleared and the deal matured.'],
  ],
};

/**
 * One record per service on the deal (booking, confirmation, settlement, accrual or revaluation, amendment,
 * liquidation, maturity). Each carries what its slide-out shows: parties, banks and routing, terms,
 * documents and settlement, and charges and valuation (its queue stages only set the current queue).
 */
export function dealServices(deal, c = dealContext(deal), ourAccount) {
  const ccy = c.ccy;
  const acct = ourAccount || '1001-001 · CBN Current Account';
  const cpAccount = `00${String((c.seed % 90000000) + 10000000)}`;
  const seq = String((c.seed % 9000) + 1000);
  const corr =
    c.kind === 'fx'
      ? { name: 'Citibank N.A., New York', bic: 'CITIUS33XXX', address: '388 Greenwich Street, New York, NY 10013, United States' }
      : { name: 'Central Bank of Nigeria', bic: 'CBNINGLAXXX', address: 'Plot 33, Abubakar Tafawa Balewa Way, Abuja, Nigeria' };
  const accrued = c.kind === 'fx' ? 0 : r2((c.interest / c.tenor) * Math.min(Math.max(daysBetween(c.settle, c.now), 0), c.tenor));
  const amended = (deal.activity ?? []).find((a) => /amend|edited/i.test(a.action));
  const swiftType = c.kind === 'fx' ? 'MT300' : c.kind === 'mm' ? 'MT320' : 'MT541';

  // a service on `date` at 09:00 + `at` minutes, taking `dur` minutes: done once its day has passed (and the deal is
  // live), running on its day, waiting before it. `ongoing` services (accruals) run until maturity.
  const svc = (key, kind, amount, date, at, dur, channel, msg, paying, more = {}) => {
    const start = stamp(date, at);
    const day = start.slice(0, 10);
    let end = null;
    if (key === 'booking') end = c.live ? later(start, dur) : null;
    else if (c.live && (more.ongoing ? c.maturity < c.now : day < c.now)) end = later(start, dur);
    return { key, kind, amount: r2(amount), start, end, channel, msg, paying, live: key !== 'booking', ...more };
  };
  const amendAt = amended ? amended.at.slice(0, 10) : addDays(c.trade, 1);
  const midway = addDays(c.settle, Math.max(1, Math.floor(c.tenor / 3)));
  const common = [
    svc('booking', 'New Deal Booking', c.amount, c.trade, 0, 160, 'Egora web', `TKT-${seq}`, false),
    svc('confirm', 'Deal Confirmation', c.amount, c.trade, 45, 165, `SWIFT ${swiftType}`, `EG${compact(c.trade).slice(2)}${seq}0`, false),
    svc('ssi', 'Settlement Instruction Update', c.amount, c.trade, 150, 40, 'Egora web', `SSI-${c.bic.slice(0, 4)}-${seq}`, false),
  ];
  const byKind = {
    fx: [
      svc('funding', 'Nostro Funding', c.counterCcy === 'USD' ? c.counterAmount : c.amount, c.settle, -60, 45, 'Treasury desk', `FND-${seq}`, true, { cur: c.counterCcy === 'USD' ? 'USD' : ccy }),
      svc('settle', 'Pay Leg Settlement', c.amount, c.settle, 0, 390, 'SWIFT MT202', `PAY${compact(c.settle).slice(2)}${seq}`, true),
      svc('receive', 'Receive Leg Settlement', c.counterAmount, c.settle, 60, 360, 'SWIFT MT910', `RCV${compact(c.settle).slice(2)}${seq}`, false, { cur: c.counterCcy }),
      svc('advice', 'Customer Advice', c.amount, c.settle, 420, 10, 'E-mail', `ADV-${seq}`, false),
      svc('reval', 'Revaluation', c.amount * 0.0042, addDays(c.settle, 1), 540, 20, 'EOD batch', `EOD-${compact(addDays(c.settle, 1)).slice(2)}`, false),
      svc('transfer', 'Position Transfer', c.amount, addDays(c.settle, 1), 560, 30, 'EOD batch', `PTR-${seq}`, false),
      svc('amend', 'Deal Amendment', c.amount, amendAt, amended ? 0 : 120, 95, 'Egora web', `AMD-${seq}`, false),
    ],
    mm: [
      svc('settle', 'Settlement', c.amount, c.settle, 0, 390, 'CBN RTGS', `PAY${compact(c.settle).slice(2)}${seq}`, true),
      svc('accrual', 'Interest Accrual', accrued > 0 ? accrued : c.interest, addDays(c.settle, 1), 540, 20, 'EOD batch', `EOD-${compact(addDays(c.settle, 1)).slice(2)}`, false, { ongoing: true }),
      svc('reval', 'Rate Revaluation', c.amount * 0.0011, addDays(c.settle, 7), 540, 20, 'EOD batch', `MTM-${seq}`, false),
      svc('amend', 'Deal Amendment', c.amount, amendAt, amended ? 0 : 120, 95, 'Egora web', `AMD-${seq}`, false),
      svc('quote', 'Liquidation Quote', c.amount * 0.5, midway, 120, 30, 'Egora web', `LQT-${seq}`, false),
      svc('wht', 'Withholding Tax Remittance', c.interest * 0.1, c.maturity, 240, 60, 'FIRS e-tax', `WHT-${seq}`, true),
      svc('maturity', 'Maturity Repayment', c.amount + c.interest, c.maturity, 0, 300, 'CBN RTGS', `MAT${compact(c.maturity).slice(2)}${seq}`, false),
    ],
    security: [
      svc('settle', 'DVP Settlement', c.amount, c.settle, 0, 390, 'CSCS DVP', `PAY${compact(c.settle).slice(2)}${seq}`, true),
      svc('custody', 'Custody Lodgement', c.amount, addDays(c.settle, 1), 60, 120, 'CSCS', `CUS-${seq}`, false),
      svc('accrual', c.kind === 'bond' ? 'Coupon Accrual' : 'Discount Accrual', accrued > 0 ? accrued : c.interest, addDays(c.settle, 1), 540, 20, 'EOD batch', `EOD-${compact(addDays(c.settle, 1)).slice(2)}`, false, { ongoing: true }),
      svc('reval', 'Mark-to-Market Revaluation', c.amount * 0.0017, addDays(c.settle, 7), 540, 20, 'EOD batch', `MTM-${seq}`, false),
      svc('amend', 'Deal Amendment', c.amount, amendAt, amended ? 0 : 120, 95, 'Egora web', `AMD-${seq}`, false),
      c.kind === 'bond'
        ? svc('coupon', 'Coupon Payment', (c.amount * c.rate) / 200, addDays(c.settle, 182) < c.maturity ? addDays(c.settle, 182) : midway, 240, 120, 'CSCS', `CPN-${seq}`, false)
        : svc('quote', 'Liquidation Quote', c.amount * 0.5, midway, 120, 30, 'Egora web', `LQT-${seq}`, false),
      svc('maturity', 'Redemption', c.amount + c.interest, c.maturity, 0, 300, 'CSCS', `MAT${compact(c.maturity).slice(2)}${seq}`, false),
    ],
  };
  const specs = [
    ...common,
    ...(byKind[c.kind] ?? byKind.security),
    ...(deal.liquidations ?? []).map((l, i) => svc(`liq${i}`, l.amount >= c.amount ? 'Full Liquidation' : 'Partial Liquidation', l.amount, l.date, 0, 180, 'Egora web', `LIQ-${seq}-${i + 1}`, false)),
    // Manage service › Revaluate / Confirm: done when raised
    ...(deal.services ?? []).map((m, i) => ({ ...svc(`man${i}`, m.kind, m.amount, m.at.slice(0, 10), 0, 5, m.channel, m.msg ?? `${m.kind === 'Revaluation' ? 'RVL' : 'CNF'}-${seq}-${i + 1}`, false, { cur: m.currency }), start: m.at, end: later(m.at, 5) })),
  ].sort((a, b) => (a.start < b.start ? -1 : 1));

  return specs.map((s, i) => {
    const ccy = s.cur ?? c.ccy;
    const started = (!s.live || c.live) && s.start.slice(0, 10) <= c.now;
    const status = s.end ? 'Completed' : started ? 'In progress' : 'Pending';
    const ref = `SRV-${seq}-${String(i + 1).padStart(2, '0')}`;
    const valueDate = s.start.slice(0, 10);
    const swiftish = s.channel.startsWith('SWIFT');

    // workflow: start to finish
    const base = STAGES[s.key] ?? [
      [s.channel === 'EOD batch' ? 'End of day' : 'Service desk', s.kind, `${s.kind} raised on the deal.`],
      ['GL interface', 'Posted to the ledger', 'Accounting entries posted.'],
      ['Reconciliation', 'Reconciled', 'Ledger and statement matched.'],
    ];
    const span = s.end ? (new Date(s.end) - new Date(s.start)) / 60e3 : 240;
    const done = status === 'Completed' ? base.length : status === 'In progress' ? Math.max(1, base.length - 2) : 0;
    const stages = base.map(([queue, title, note], k) => ({
      queue,
      title,
      note,
      at: later(s.start, Math.round((span / base.length) * k) + 5),
      by: k === 0 ? (s.channel === 'Egora web' ? deal.createdBy : s.channel === 'EOD batch' ? 'System' : c.operator) : OPERATORS[(c.seed + k) % OPERATORS.length],
      ref: `${queue.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase()}-${seq}${k + 1}`,
      status: k < done ? 'Completed' : k === done && status !== 'Pending' ? 'In progress' : 'Pending',
    }));
    const current = stages.find((x) => x.status === 'In progress');

    // only services that move money carry the 0.05% commission; the rest pay the processing fee alone
    const commission = ['booking', 'settle', 'receive', 'funding', 'maturity'].includes(s.key) || s.key.startsWith('liq') ? r2(s.amount * 0.0005) : 0;
    const processing = swiftish ? 5_000 : 1_500;
    const fees = [
      ...(commission ? [{ item: `${s.kind} commission (0.05%)`, amount: commission }] : []),
      { item: `${s.channel} processing fee`, amount: processing },
      { item: 'VAT on fees (7.5%)', amount: r2((commission + processing) * 0.075) },
    ].map((f) => ({ ...f, status: status === 'Completed' ? 'Collected' : 'Due' }));
    const feeTotal = r2(fees.reduce((x, f) => x + f.amount, 0));
    const usdPer = ccy === 'USD' ? 1 : 1 / c.fxRate;
    const ngnPer = ccy === 'NGN' ? 1 : c.fxRate;
    const wht = s.key === 'maturity' ? r2(c.interest * 0.1) : 0;

    return {
      id: `${deal.ref}-${s.key}`,
      ref,
      kind: s.kind,
      amount: s.amount,
      currency: ccy,
      status,
      started: started || s.end ? s.start : null,
      completed: s.end,
      channel: s.channel,
      impact: `${s.paying ? 'Paying' : 'Receiving'} ${ccy} ${fmtN(s.amount)} ${s.paying ? 'to' : 'from'} ${c.cp} · ${s.paying ? 'debiting' : 'crediting'} ${acct} · value ${valueDate}`,
      details: [
        ['Service Amount', `${ccy} ${fmtN(s.amount)}`],
        ['Net Amount', `${ccy} ${fmtN(s.amount - wht)}`],
        ['Value Date', valueDate],
        ['Due Date', (s.end ?? s.start).slice(0, 10)],
        ['Bank Action', s.paying ? 'Pay / Direct settlement' : 'Receive / Book on value'],
        ['Final Service', s.key === 'maturity' || s.kind === 'Full Liquidation' ? 'Yes' : 'No'],
        ['Source of Funds', c.kind === 'fx' ? 'FX (foreign exchange)' : 'Treasury liquidity'],
        ['Charge Debit Account', acct],
        ['Service Ref.', ref],
        ['Message / Batch Ref.', s.msg],
        ['Queue', current ? current.queue : stages[stages.length - 1].queue],
        ['Channel', s.channel],
      ],
      parties: [
        { role: 'Our side', tag: s.paying ? 'Payer' : 'Payee', tone: 'green', name: OUR.legal, lines: [`Book: ${c.v.tradingBook ?? (c.kind === 'fx' ? 'DESK_FX' : 'DESK_MM')}`, `Account: ${acct}`], address: OUR.address, email: OUR.email },
        { role: 'Counterparty', tag: s.paying ? 'Payee' : 'Payer', tone: 'blue', name: c.cp, lines: [`Account: ${cpAccount}`, `BIC: ${c.bic}XXX`], address: `${c.cp}, Treasury Operations, Lagos, Nigeria`, email: `treasury.ops@${domainOf(c.cp)}`, bank: `${c.cp} · ${c.bic}XXX` },
      ],
      banks: [
        { role: 'Ordering bank', name: OUR.legal, bic: OUR.bic, address: OUR.address, foot: `Ref: ${s.msg}`, next: 'pacs.008' },
        { role: 'Correspondent', name: corr.name, bic: corr.bic, address: corr.address, foot: `Role: ${c.kind === 'fx' ? 'Nostro clearing' : 'RTGS settlement'}`, next: 'pacs.009' },
        { role: 'Beneficiary bank', name: c.cp, bic: `${c.bic}XXX`, address: `${c.cp}, Lagos, Nigeria`, foot: `Account: ${cpAccount}` },
      ],
      ssis: [
        { role: 'Our standard instruction', name: OUR.legal, bic: OUR.bic, lines: [`SSI-EGOR-${ccy}-01`, acct], foot: 'Netting: Gross — no netting' },
        { role: 'Counterparty standard instruction', name: c.cp, bic: `${c.bic}XXX`, lines: [`SSI-${c.bic.slice(0, 4)}-${ccy}-0${(c.seed % 8) + 1}`, `Account: ${cpAccount}`], foot: 'Charges: Shared (SHAR)' },
      ],
      instruction: s.paying
        ? `Please pay ${ccy} ${fmtN(s.amount)} value ${valueDate} to ${c.cp} (${c.bic}XXX), account ${cpAccount}, quoting ${deal.ref} / ${ref}.`
        : `Please credit ${acct} with ${ccy} ${fmtN(s.amount)} value ${valueDate} received from ${c.cp} under ${deal.ref}.`,
      terms: [
        ['Deal Type', c.kind === 'fx' ? 'FX' : c.kind === 'mm' ? 'Money market' : c.kind === 'bond' ? 'Bond' : c.kind === 'fund' ? 'Fund' : 'Security'],
        ['Trade Date', c.trade],
        ['Start / Value Date', c.settle],
        [c.kind === 'fx' ? 'Settlement' : 'Maturity Date', c.kind === 'fx' ? 'Spot' : c.maturity],
        [c.kind === 'fx' ? 'Exchange Rate' : 'Rate', c.kind === 'fx' ? c.fxRate.toFixed(4) : `${c.rate.toFixed(2)}% p.a.`],
        [c.kind === 'fx' ? 'Counter Amount' : 'Tenor', c.kind === 'fx' ? `${c.counterCcy} ${fmtN(c.counterAmount)}` : `${c.tenor} days`],
        [c.kind === 'fx' ? 'Day Count' : 'Interest', c.kind === 'fx' ? '—' : `${ccy} ${fmtN(c.interest)}`],
        ['Reasons for Non-payment', 'None (clean)'],
      ],
      narrative: `${s.kind} under ${deal.ref} with ${c.cp}: ${ccy} ${fmtN(s.amount)} value ${valueDate}.`,
      senderInfo: `/BNF/${s.paying ? 'PROCEEDS SETTLED DIRECT TO BENEFICIARY' : 'PROCEEDS TO OUR ACCOUNT'} VALUE ${compact(valueDate)} REF ${deal.ref.replace('/', '')}`,
      exposure: [
        ['Deal Amount', `${ccy} ${fmtN(c.amount)}`],
        ['This Service', `${ccy} ${fmtN(s.amount)}`],
        ['Settled To Date', `${ccy} ${fmtN(status === 'Completed' && s.paying ? s.amount : 0)}`],
        ['Remaining Balance', `${ccy} ${fmtN(deal.balance ?? c.amount)}`],
      ],
      documents: [
        ['Confirmation Received', status === 'Pending' ? 'Not yet' : 'Yes (signed)'],
        ['Date Received', status === 'Pending' ? '—' : (s.end ?? s.start).slice(0, 10)],
        ['Documents on File', `${2 + (c.seed % 3)} (ticket, confirmation, SSI)`],
        ['Discrepancies', 'None'],
        ['Disposal of Originals', 'Kept on the deal file'],
        ['Reasons for Refusal', 'None'],
      ],
      schedule: [
        ['Gross Amount', `${ccy} ${fmtN(s.amount)}`],
        ['Principal', `${ccy} ${fmtN(s.key === 'maturity' ? c.amount : s.key === 'accrual' ? 0 : s.amount)}`],
        ['Interest', `${ccy} ${fmtN(s.key === 'maturity' ? c.interest : s.key === 'accrual' ? s.amount : 0)}`],
        ['Withholding Tax', `${ccy} ${fmtN(wht)}`],
        ['Charges', `${ccy} ${fmtN(feeTotal)}`],
        ['Net Amount', `${ccy} ${fmtN(s.amount - wht)}`],
      ],
      // numbers behind the slide-out's bar, statement, checklist and currency strip
      exposureBar: { deal: c.amount, settled: status === 'Completed' && s.paying ? Math.min(s.amount, c.amount) : 0, service: status === 'Completed' ? 0 : Math.min(s.amount, c.amount) },
      statement: [
        { label: 'Gross amount', amount: s.amount },
        ...(wht ? [{ label: 'Withholding tax (10%)', amount: -wht }] : []),
        { label: 'Net amount', amount: r2(s.amount - wht), total: true },
        { label: `Charges, debited separately to ${acct}`, amount: -feeTotal, aside: true },
      ],
      checks: [
        ['Confirmation received', status !== 'Pending', status === 'Pending' ? 'Waiting' : (s.end ?? s.start).slice(0, 10)],
        ['Signed by the counterparty', status !== 'Pending', status === 'Pending' ? 'Waiting' : 'Signed copy on file'],
        ['Amount and value date match', status !== 'Pending', status === 'Pending' ? 'Not checked yet' : 'Matched'],
        ['Settlement instructions verified', true, `SSI-${c.bic.slice(0, 4)}-${ccy}-0${(c.seed % 8) + 1}`],
        ['No discrepancies', true, 'Clean'],
        ['Originals filed', status === 'Completed', status === 'Completed' ? 'Kept on the deal file' : 'After completion'],
      ],
      fx: { ccy, amount: s.amount, usd: r2(s.amount * usdPer), usdRate: 1 / usdPer, ngn: r2(s.amount * ngnPer), ngnRate: ngnPer },
      counterparty: { name: c.cp, bic: `${c.bic}XXX` },
      fees,
      feeTotal,
      chargeAccount: acct,
      bearer: 'Shared (SHAR)',
      valuation: [
        ['Base Amount', `${ccy} ${fmtN(s.amount)}`],
        ['USD Equivalent', `USD ${fmtN(s.amount * usdPer)}`, `Rate ${(1 / usdPer).toFixed(4)} ${ccy}/USD`],
        ['NGN Equivalent', `NGN ${fmtN(s.amount * ngnPer)}`, `Rate ${ngnPer.toFixed(2)} NGN/${ccy}`],
        ['Funding Source', c.kind === 'fx' ? 'Treasury nostro cover' : 'Treasury liquidity'],
      ],
    };
  });
}

/* ---------- Posting ---------- */

const GL = {
  contingentDr: '9010-001 · Contingent Asset – Deals',
  contingentCr: '9020-001 · Contingent Liability – Deals',
  asset: { mm: '1305-001 · Money Market Placements', security: '1410-002 · Treasury Bills Held', bond: '1420-001 · FGN Bonds – Amortised Cost', fund: '1450-001 · Investment in Funds', fx: '1105-010 · FX Position – USD' },
  receivable: '1810-001 · Interest Receivable',
  income: '4100-002 · Interest Income – Treasury',
  fees: '4300-001 · Fee & Commission Income',
  vat: '2405-001 · VAT Payable',
  nostro: '1001-001 · CBN Current Account',
};

export function postings(deal, c = dealContext(deal), settlementAccount) {
  const cash = settlementAccount || GL.nostro;
  const fee = chargesTotal(deal, c);
  const accrualDate = addDays(c.settle, Math.min(30, c.tenor));
  const entries = [
    ['Deal booking', c.trade, GL.contingentDr, 'Dr', c.amount],
    ['Deal booking', c.trade, GL.contingentCr, 'Cr', c.amount],
    ['Settlement', c.settle, GL.contingentCr, 'Dr', c.amount],
    ['Settlement', c.settle, GL.contingentDr, 'Cr', c.amount],
    ['Settlement', c.settle, GL.asset[c.kind], 'Dr', c.amount],
    ['Settlement', c.settle, cash, 'Cr', c.amount],
    ['Charges', c.settle, cash, 'Dr', fee.total],
    ['Charges', c.settle, GL.fees, 'Cr', fee.net],
    ['Charges', c.settle, GL.vat, 'Cr', fee.vat],
    ...(c.kind === 'fx'
      ? [
          ['Revaluation', addDays(c.settle, 1), GL.asset.fx, 'Dr', r2(c.amount * 0.0042)],
          ['Revaluation', addDays(c.settle, 1), '4600-001 · FX Revaluation Gain', 'Cr', r2(c.amount * 0.0042)],
        ]
      : [
          ['Interest accrual', accrualDate, GL.receivable, 'Dr', r2((c.interest * Math.min(30, c.tenor)) / c.tenor)],
          ['Interest accrual', accrualDate, GL.income, 'Cr', r2((c.interest * Math.min(30, c.tenor)) / c.tenor)],
          ['Maturity', c.maturity, cash, 'Dr', r2(c.amount + c.interest)],
          ['Maturity', c.maturity, GL.asset[c.kind], 'Cr', c.amount],
          ['Maturity', c.maturity, GL.income, 'Cr', c.interest],
        ]),
  ];
  let batch = 0;
  let last = '';
  return entries.map(([event, date, account, side, amount], i) => {
    if (event !== last) {
      batch += 1;
      last = event;
    }
    return { id: `${deal.ref}-p${i}`, event, date, valueDate: date, account, side, amount, batch: `BT${compact(date).slice(2)}-${String((c.seed % 900) + 100)}${batch}`, status: date <= c.today ? 'Posted' : 'Pending' };
  });
}

/* ---------- Charges ---------- */

export function charges(deal, c = dealContext(deal)) {
  const rows = [
    { name: 'Brokerage commission', type: 'Commission', basis: '% of amount', rate: '0.050%', amount: r2(c.amount * 0.0005), party: 'Counterparty' },
    { name: 'Transaction fee', type: 'Fee', basis: 'Flat', rate: '—', amount: 25_000, party: 'Counterparty' },
    { name: 'SWIFT message fee', type: 'Fee', basis: 'Per message', rate: '2 × 5,000', amount: 10_000, party: 'Bank' },
    ...(c.kind === 'security' || c.kind === 'bond'
      ? [
          { name: 'CSCS custody fee', type: 'Fee', basis: '% of amount', rate: '0.0125%', amount: r2(c.amount * 0.000125), party: 'Counterparty' },
          { name: 'SEC levy', type: 'Levy', basis: '% of amount', rate: '0.010%', amount: r2(c.amount * 0.0001), party: 'Counterparty' },
        ]
      : [{ name: 'RTGS transfer fee', type: 'Fee', basis: 'Flat', rate: '—', amount: 1_500, party: 'Bank' }]),
    { name: 'Stamp duty', type: 'Levy', basis: 'Flat', rate: '—', amount: 50, party: 'Counterparty' },
  ];
  const vatBase = rows.filter((r) => r.type !== 'Levy').reduce((s, r) => s + r.amount, 0);
  rows.push({ name: 'VAT on fees & commission', type: 'Tax', basis: '% of fees', rate: '7.5%', amount: r2(vatBase * 0.075), party: 'Counterparty' });
  if (c.seed % 3 === 0) rows.push({ name: 'Early settlement fee', type: 'Fee', basis: 'Flat', rate: '—', amount: 15_000, party: 'Counterparty', waived: true });
  return rows.map((r, i) => ({
    ...r,
    id: `${deal.ref}-ch${i}`,
    account: r.type === 'Tax' ? GL.vat : r.type === 'Levy' ? '2410-003 · Levies Payable' : GL.fees,
    date: c.settle,
    status: r.waived ? 'Waived' : c.settle <= c.today ? 'Collected' : 'Due',
  }));
}

export function chargesTotal(deal, c = dealContext(deal)) {
  const rows = charges(deal, c).filter((r) => r.status !== 'Waived');
  const vat = rows.filter((r) => r.type === 'Tax').reduce((s, r) => s + r.amount, 0);
  const total = r2(rows.reduce((s, r) => s + r.amount, 0));
  return { total, vat: r2(vat), net: r2(total - vat) };
}

/* ---------- Swift Message ---------- */

const MT_SPECS = {
  fx: [
    ['MT300', 'Foreign exchange confirmation', 'Outgoing'],
    ['MT300', 'Counterparty FX confirmation', 'Incoming'],
    ['MT202', 'Bank transfer – pay leg', 'Outgoing'],
    ['MT910', 'Credit confirmation – receive leg', 'Incoming'],
    ['MT950', 'Nostro statement', 'Incoming'],
  ],
  mm: [
    ['MT320', 'Fixed loan / deposit confirmation', 'Outgoing'],
    ['MT320', 'Counterparty deposit confirmation', 'Incoming'],
    ['MT202', 'Bank transfer – principal', 'Outgoing'],
    ['MT910', 'Credit confirmation – maturity proceeds', 'Incoming'],
    ['MT950', 'Statement message', 'Incoming'],
  ],
  security: [
    ['MT541', 'Receive against payment instruction', 'Outgoing'],
    ['MT545', 'Receive against payment confirmation', 'Incoming'],
    ['MT202', 'Bank transfer – consideration', 'Outgoing'],
    ['MT535', 'Statement of holdings', 'Incoming'],
    ['MT950', 'Statement message', 'Incoming'],
  ],
};
MT_SPECS.bond = MT_SPECS.security;
MT_SPECS.fund = MT_SPECS.security;

function mtBody(type, deal, c, trn, direction) {
  const amt = `${c.ccy}${c.amount.toFixed(2).replace('.', ',')}`;
  const sender = direction === 'Outgoing' ? 'EGORNGLAXXX' : `${c.bic}XXX`;
  const receiver = direction === 'Outgoing' ? `${c.bic}XXX` : 'EGORNGLAXXX';
  const head = [`{1:F01${sender}0000000000}`, `{2:${direction === 'Outgoing' ? 'I' : 'O'}${type.slice(2)}${receiver}N}`, '{4:', `:20:${trn}`];
  const tags = {
    MT300: [':22A:NEWT', ':94A:BILA', `:22C:EGORLA${String(c.seed % 9000 + 1000)}${c.bic.slice(0, 4)}`, ':82A:EGORNGLA', `:87A:${c.bic}`, `:30T:${compact(c.trade)}`, `:30V:${compact(c.settle)}`, `:36:${c.fxRate.toFixed(4).replace('.', ',')}`, `:32B:${amt}`, `:33B:${c.counterCcy}${c.counterAmount.toFixed(2).replace('.', ',')}`, `:57A:${c.bic}`],
    MT320: [':22A:NEWT', ':94A:BILA', ':22B:CONF', `:82A:EGORNGLA`, `:87A:${c.bic}`, ':17R:L', `:30T:${compact(c.trade)}`, `:30V:${compact(c.settle)}`, `:30P:${compact(c.maturity)}`, `:32B:${amt}`, `:34E:${c.ccy}${c.interest.toFixed(2).replace('.', ',')}`, `:37G:${c.rate.toFixed(4).replace('.', ',')}`, ':14D:ACT/365'],
    MT202: [`:21:${deal.ref.replace('/', '')}`, `:32A:${compact(c.settle).slice(2)}${amt}`, ':52A:EGORNGLA', `:58A:${c.bic}`, ':72:/BNF/TREASURY SETTLEMENT'],
    MT910: [`:21:${deal.ref.replace('/', '')}`, ':25:0001234567', `:32A:${compact(c.maturity).slice(2)}${amt}`, `:52A:${c.bic}`],
    MT950: [':25:0001234567', ':28C:214/1', `:60F:C${compact(c.settle).slice(2)}${c.ccy}1250000000,00`, `:61:${compact(c.settle).slice(4)}D${c.amount.toFixed(2).replace('.', ',')}NTRF${deal.ref.replace('/', '')}`, `:62F:C${compact(c.settle).slice(2)}${c.ccy}${(1_250_000_000 - c.amount).toFixed(2).replace('.', ',')}`],
    MT541: [':16R:GENL', `:20C::SEME//${trn}`, ':23G:NEWM', ':16S:GENL', ':16R:TRADDET', `:98A::SETT//${compact(c.settle)}`, `:98A::TRAD//${compact(c.trade)}`, ':16S:TRADDET', `:36B::SETT//FAMT/${c.amount.toFixed(0)},`, `:19A::SETT//${amt}`],
    MT545: [':16R:GENL', `:20C::SEME//${trn}`, ':23G:NEWM', ':16S:GENL', `:98A::ESET//${compact(c.settle)}`, `:36B::ESTT//FAMT/${c.amount.toFixed(0)},`, `:19A::ESTT//${amt}`],
    MT535: [':16R:GENL', `:20C::SEME//${trn}`, ':23G:NEWM', `:98A::STAT//${compact(c.settle)}`, ':16S:GENL', `:93B::AGGR//FAMT/${c.amount.toFixed(0)},`],
  };
  return [...head, ...(tags[type] ?? []), '-}'].join('\n');
}

// what each field tag means, for the message viewer
const TAG_NAMES = {
  '20': 'Transaction reference',
  '21': 'Related reference',
  '22A': 'Type of operation',
  '22B': 'Type of event',
  '22C': 'Common reference',
  '94A': 'Scope of operation',
  '82A': 'Party A',
  '87A': 'Party B',
  '17R': 'Party A’s role (L = lender)',
  '30T': 'Trade date',
  '30V': 'Value date',
  '30P': 'Maturity date',
  '36': 'Exchange rate',
  '32A': 'Value date, currency, amount',
  '32B': 'Currency, amount',
  '33B': 'Counter currency, amount',
  '34E': 'Interest currency, amount',
  '37G': 'Interest rate',
  '14D': 'Day count fraction',
  '52A': 'Ordering institution',
  '57A': 'Receiving agent',
  '58A': 'Beneficiary institution',
  '72': 'Sender to receiver information',
  '25': 'Account identification',
  '28C': 'Statement / sequence number',
  '60F': 'Opening balance',
  '61': 'Statement line',
  '62F': 'Closing balance',
  '16R': 'Start of block',
  '16S': 'End of block',
  '20C': 'Sender’s message reference',
  '23G': 'Function of the message',
  '98A': 'Date',
  '36B': 'Quantity of instrument',
  '19A': 'Settlement amount',
  '93B': 'Aggregate balance',
};

const CATEGORY = { 2: 'Category 2 · Financial institution transfers', 3: 'Category 3 · Treasury markets', 5: 'Category 5 · Securities markets', 9: 'Category 9 · Cash management' };

const fieldsOf = (body) =>
  body
    .split('\n')
    .filter((l) => l.startsWith(':'))
    .map((l, i) => {
      const [, tag, value] = l.match(/^:([0-9A-Z]+):(.*)$/) ?? [];
      return { id: i, tag, name: TAG_NAMES[tag] ?? 'Field', value };
    });

export function swiftMessages(deal, c = dealContext(deal)) {
  return MT_SPECS[c.kind].map(([type, description, direction], i) => {
    const at = i < 2 ? stamp(c.trade, 120 + i * 90) : i === 2 ? stamp(c.settle, 60) : stamp(i === 3 ? c.maturity : c.settle, 600);
    const trn = `EG${compact(at.slice(0, 10)).slice(2)}${String(c.seed % 9000 + 1000)}${i}`;
    const sent = at.slice(0, 10) <= c.today;
    const status = !sent ? 'Pending' : direction === 'Outgoing' ? (i === 0 ? 'Matched' : 'Sent') : 'Received';
    const body = mtBody(type, deal, c, trn, direction);
    const out = direction === 'Outgoing';
    const later = (mins) => new Date(new Date(at).getTime() + mins * 60e3).toISOString();
    const h = hash(trn).toString(16).padStart(8, '0');
    const steps = out
      ? [
          ['Created', 'Built from the deal by Egora', -25, 'System'],
          ['Authorised', 'Released for sending', -8, c.checker],
          ['Sent', 'Handed to SWIFT Alliance', 0, 'System'],
          ['ACK from SWIFT', 'Accepted by the network', 1, 'SWIFT'],
          ...(i === 0 ? [['Matched', 'Counterparty’s confirmation matched', 90, 'System']] : []),
        ]
      : [
          ['Received', 'Arrived from SWIFT Alliance', 0, 'SWIFT'],
          ['Validated', 'Format and fields checked', 1, 'System'],
          ['Linked to deal', `Matched to ${deal.ref}`, 2, 'System'],
        ];
    return {
      id: `${deal.ref}-mt${i}`,
      channel: 'SWIFT',
      type,
      description,
      direction,
      party: `${c.bic}XXX`,
      sender: out ? 'EGORNGLAXXX' : `${c.bic}XXX`,
      receiver: out ? `${c.bic}XXX` : 'EGORNGLAXXX',
      senderName: out ? 'Egora Treasury (us)' : c.cp,
      receiverName: out ? c.cp : 'Egora Treasury (us)',
      category: CATEGORY[type[2]] ?? 'SWIFT FIN',
      trn,
      related: deal.ref,
      at,
      status,
      currency: c.ccy,
      amount: type === 'MT910' || type === 'MT202' ? (type === 'MT910' && c.kind !== 'fx' ? r2(c.amount + c.interest) : c.amount) : c.amount,
      valueDate: type === 'MT910' ? c.maturity : c.settle,
      network: 'SWIFTNet FIN',
      priority: i === 2 ? 'Urgent' : 'Normal',
      uetr: `${h}-${h.slice(0, 4)}-4${h.slice(1, 4)}-a${h.slice(4, 7)}-${String(c.seed).padStart(12, '0').slice(-12)}`,
      session: `${String(c.seed % 9000 + 1000)} / ${String((c.seed % 900000) + 100000 + i)}`,
      user: out ? c.operator : 'SWIFT Alliance',
      steps: steps.map(([label, detail, mins, by]) => ({ label, detail, by, at: later(mins), done: sent })),
      fields: fieldsOf(body),
      body,
    };
  });
}

/* ---------- Messaging: e-mails beside the SWIFT messages ---------- */

const mailbox = (name = '') => `${name.toLowerCase().replace(/\b(plc|limited|ltd|bank|of|the)\b/g, '').replace(/[^a-z]/g, '') || 'counterparty'}.com`;

export function mailMessages(deal, c = dealContext(deal)) {
  const domain = mailbox(c.cp);
  const ours = 'treasury.ops@egora.ng';
  const theirs = `treasury.ops@${domain}`;
  const money = `${c.ccy} ${c.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const file = deal.ref.replace('/', '-');
  const terms =
    c.kind === 'fx'
      ? `Rate: ${c.fxRate.toFixed(4)}\nCounter amount: ${c.counterCcy} ${c.counterAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
      : `Rate: ${c.rate.toFixed(2)}% p.a. (Actual/365)\nMaturity date: ${c.maturity}\nInterest: ${c.ccy} ${c.interest.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  const specs = [
    {
      description: 'Deal confirmation to counterparty',
      direction: 'Outgoing',
      at: stamp(c.trade, 45),
      from: ours,
      fromName: 'Egora Treasury Operations',
      to: theirs,
      toName: `${c.cp} — Treasury Operations`,
      cc: `${c.operator.toLowerCase().replace(' ', '.')}@egora.ng`,
      subject: `Deal confirmation ${deal.ref} — ${c.cp}`,
      text: `Dear Sir/Madam,\n\nWe confirm the following deal concluded with you today:\n\nReference: ${deal.ref}\nTrade date: ${c.trade}\nValue date: ${c.settle}\nAmount: ${money}\n${terms}\n\nKindly review and confirm by reply. Our standard settlement instructions are attached.\n\nRegards,\nTreasury Operations\nEgora Treasury`,
      attachments: [
        [`${file}_confirmation.pdf`, '182 KB'],
        ['Egora_SSI.pdf', '64 KB'],
      ],
    },
    {
      description: 'Counterparty confirmation reply',
      direction: 'Incoming',
      at: stamp(c.trade, 160),
      from: theirs,
      fromName: `${c.cp} — Treasury Operations`,
      to: ours,
      toName: 'Egora Treasury Operations',
      cc: '—',
      subject: `RE: Deal confirmation ${deal.ref} — ${c.cp}`,
      text: `Good day,\n\nWe confirm the terms of ${deal.ref} as stated, value ${c.settle}.\nOur settlement details remain as per SSI on file.\n\nThank you.\n\n${c.cp} Treasury Operations`,
      attachments: [[`${file}_signed.pdf`, '326 KB']],
    },
    {
      description: 'Settlement advice',
      direction: 'Outgoing',
      at: stamp(c.settle, 75),
      from: ours,
      fromName: 'Egora Treasury Operations',
      to: theirs,
      toName: `${c.cp} — Settlements`,
      cc: 'settlements@egora.ng',
      subject: `Settlement advice ${deal.ref} — value ${c.settle}`,
      text: `Dear Sir/Madam,\n\nPlease be advised that we have released ${money} value ${c.settle} in settlement of ${deal.ref}.\n\nPayment reference: PAY${compact(c.settle).slice(2)}${String(c.seed % 9000 + 1000)}\nBeneficiary BIC: ${c.bic}XXX\n\nRegards,\nSettlements Desk\nEgora Treasury`,
      attachments: [[`${file}_payment-advice.pdf`, '96 KB']],
    },
    {
      description: 'Deal ticket to back office',
      direction: 'Internal',
      at: stamp(c.trade, 4),
      from: 'egora-notifications@egora.ng',
      fromName: 'Egora (system)',
      to: 'backoffice@egora.ng',
      toName: 'Back Office',
      cc: `${(deal.createdBy || 'dealer').toLowerCase().replace(/\s+/g, '.')}@egora.ng`,
      subject: `New deal ${deal.ref} captured — ${c.cp}`,
      text: `A new deal was captured and sent for approval.\n\nReference: ${deal.ref}\nCounterparty: ${c.cp}\nAmount: ${money}\nDealer: ${deal.createdBy}\n\nOpen it in Egora to review.`,
      attachments: [[`${file}_deal-ticket.pdf`, '184 KB']],
    },
  ];
  return specs.map((m, i) => {
    const sent = m.at.slice(0, 10) <= c.today || (m.direction === 'Internal' && m.at.slice(0, 10) <= c.trade);
    const status = !sent ? 'Pending' : m.direction === 'Incoming' ? 'Received' : 'Delivered';
    const later = (mins) => new Date(new Date(m.at).getTime() + mins * 60e3).toISOString();
    const steps =
      m.direction === 'Incoming'
        ? [
            ['Received', `Into ${m.to}`, 0, 'Mail server'],
            ['Linked to deal', `Matched to ${deal.ref} by subject`, 1, 'System'],
          ]
        : [
            ['Composed', m.direction === 'Internal' ? 'Raised by Egora' : 'Built from the deal by Egora', -6, m.direction === 'Internal' ? 'System' : c.operator],
            ['Sent', `From ${m.from}`, 0, 'Mail server'],
            ['Delivered', `To ${m.to}`, 1, 'Mail server'],
          ];
    return {
      ...m,
      id: `${deal.ref}-mail${i}`,
      channel: 'Mail',
      type: 'E-mail',
      category: m.direction === 'Internal' ? 'Internal e-mail' : 'E-mail · Treasury operations',
      party: m.direction === 'Incoming' ? m.from : m.to,
      trn: `<${compact(m.at.slice(0, 10))}.${String(c.seed % 90000 + 10000)}${i}@egora.ng>`,
      related: deal.ref,
      user: m.direction === 'Incoming' ? 'Mail server' : m.direction === 'Internal' ? 'System' : c.operator,
      attachments: m.attachments.map(([name, size]) => ({ name, size })),
      status,
      steps: steps.map(([label, detail, mins, by]) => ({ label, detail, by, at: later(mins), done: sent })),
    };
  });
}

/** Messaging tab: SWIFT and e-mail together, oldest first */
/* ---------- ISO 20022 payments: pacs.008 (customer credit transfer) and pacs.009 (bank transfer / cover) ---------- */
// They sit in the Messaging list beside the MT messages (the MTs stay until the full mapping lands).
// Each one carries `plain` (the payment in plain language); dealMessages adds `raws` (what is sent) to every SWIFT message.

// what goes out on the wire for a deal message: the full ISO 20022 set (pacs.008, its pacs.009 COV, pacs.009,
// pacs.002, the header and the camt.054 advice), built from the deal; the chip for the message's own type comes first
function isoFor(deal, c, m) {
  const corr = c.kind === 'fx' ? { name: 'Citibank N.A.', bic: 'CITIUS33', town: 'New York', ctry: 'US', clr: ['USABA', '021000089'] } : { name: 'Central Bank of Nigeria', bic: 'CBNINGLA', town: 'Abuja', ctry: 'NG' };
  const us = { name: OUR.legal, bic: OUR.bic, town: 'Lagos', ctry: 'NG' };
  const them = { name: c.cp, bic: c.bic, town: 'Lagos', ctry: 'NG' };
  const ours = m.direction !== 'Incoming';
  const msgId = (m.trn ?? `EG${c.seed}`).replace(/[^A-Z0-9]/gi, '').slice(0, 30);
  const raws = isoRaws({
    msgId,
    uetr: m.uetr,
    ccy: m.currency ?? c.ccy,
    amount: m.amount ?? c.amount,
    date: m.valueDate ?? c.settle,
    trade: c.trade,
    dealRef: deal.ref,
    nostro: GL.nostro.split(' ')[0],
    corrAcct: c.kind === 'fx' ? '36012345' : '0020150012',
    fee: r2((m.amount ?? c.amount) * 0.0005),
    fx: c.kind === 'fx' ? { rate: c.fxRate.toFixed(4) } : null,
    note: m.description,
    from: ours ? us : them,
    to: ours ? them : us,
    corr,
    debtor: { name: ours ? OUR.legal : c.cp, bic: ours ? OUR.bic : c.bic, street: ours ? 'Gerrard Road' : 'Adeola Odeku Street', bldg: ours ? '20A' : '15', pc: ours ? '106104' : '101241', town: 'Lagos', state: 'Lagos', ctry: 'NG', acct: ours ? GL.nostro.split(' ')[0] : `00${String((c.seed % 90000000) + 10000000)}`, email: ours ? OUR.email : undefined },
    creditor: { name: ours ? c.cp : OUR.legal, bic: ours ? c.bic : OUR.bic, street: ours ? 'Adeola Odeku Street' : 'Gerrard Road', bldg: ours ? '15' : '20A', pc: ours ? '101241' : '106104', town: 'Lagos', state: 'Lagos', ctry: 'NG', acct: ours ? `00${String((c.seed % 90000000) + 10000000)}` : GL.nostro.split(' ')[0] },
  });
  const own = raws.findIndex((r) => r.label.startsWith(m.type));
  return own > 0 ? [raws[own], ...raws.filter((_, i) => i !== own)] : raws;
}

export function pacsMessages(deal, c = dealContext(deal)) {
  const cpBic = c.bic.slice(0, 8);
  const corr = c.kind === 'fx' ? { name: 'Citibank N.A., New York', bic: 'CITIUS33' } : { name: 'Central Bank of Nigeria', bic: 'CBNINGLA' };
  const cpAccount = `00${String((c.seed % 90000000) + 10000000)}`;
  const seq = String((c.seed % 9000) + 1000);
  const money = `${c.ccy} ${c.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return [
    ['pacs.008', 'Customer credit transfer – pay leg', 0],
    ['pacs.009', 'Bank transfer – cover via correspondent', 5],
  ].map(([type, description, mins], k) => {
    const at = stamp(c.settle, 70 + mins);
    const msgId = `EGP${compact(c.settle).slice(2)}${seq}${k + 1}`;
    const h = hash(msgId).toString(16).padStart(8, '0');
    const uetr = `${h}-${h.slice(0, 4)}-4${h.slice(1, 4)}-b${h.slice(4, 7)}-${String(c.seed).padStart(12, '0').slice(-12)}`;
    const sent = at.slice(0, 10) <= c.today;
    const later = (m) => new Date(new Date(at).getTime() + m * 60e3).toISOString();
    return {
      id: `${deal.ref}-px${k}`,
      channel: 'SWIFT',
      type,
      description,
      direction: 'Outgoing',
      party: `${c.bic}XXX`,
      sender: OUR.bic,
      receiver: type === 'pacs.008' ? `${c.bic}XXX` : `${corr.bic}XXX`,
      senderName: 'Egora Treasury (us)',
      receiverName: type === 'pacs.008' ? c.cp : corr.name,
      category: 'ISO 20022 · Payments clearing and settlement',
      trn: msgId,
      related: deal.ref,
      at,
      status: sent ? 'Sent' : 'Pending',
      currency: c.ccy,
      amount: c.amount,
      valueDate: c.settle,
      network: 'SWIFT MX (FINplus)',
      priority: 'Normal',
      uetr,
      session: '—',
      user: c.operator,
      steps: [
        ['Created', 'Built from the deal by Egora', -25, 'System'],
        ['Authorised', 'Released for sending', -8, c.checker],
        ['Sent', 'Handed to SWIFT Alliance', 0, 'System'],
        ['ACK from SWIFT', 'Accepted by the network', 1, 'SWIFT'],
      ].map(([label, detail, m, by]) => ({ label, detail, by, at: later(m), done: sent })),
      plain: [
        ['From', OUR.legal, `account ${GL.nostro}`],
        ['To', c.cp, `${c.cp}, Lagos, Nigeria`],
        ['Their account', cpAccount, null, 'mono'],
        ['Their bank', `${c.cp} · ${cpBic}`],
        ...(type === 'pacs.009' || c.kind === 'fx' ? [['Through', `${corr.name} · ${corr.bic}`]] : []),
        ['Amount', money, null, 'big'],
        ['For', `Settlement of ${deal.ref}`, description],
        ['Charges', 'Shared (SHAR)'],
        ['Value date', c.settle],
        ['Reference', msgId, null, 'mono'],
        ['UETR', uetr, null, 'mono'],
      ],
      fields: [],
      body: '',
    };
  });
}

export const dealMessages = (deal, c = dealContext(deal)) =>
  [...swiftMessages(deal, c), ...pacsMessages(deal, c), ...mailMessages(deal, c)]
    .map((m) => (m.channel === 'SWIFT' ? { ...m, raws: isoFor(deal, c, m) } : m))
    .sort((a, b) => (a.at < b.at ? -1 : 1));

/* ---------- Cashflow ---------- */

export function cashflows(deal, c = dealContext(deal)) {
  const flows = [];
  if (c.kind === 'fx') {
    flows.push({ date: c.settle, flow: `Pay ${c.ccy}`, direction: 'Out', currency: c.ccy, amount: c.amount });
    flows.push({ date: c.settle, flow: `Receive ${c.counterCcy}`, direction: 'In', currency: c.counterCcy, amount: c.counterAmount });
  } else {
    const fee = chargesTotal(deal, c);
    flows.push({ date: c.settle, flow: c.kind === 'mm' ? 'Principal placed' : 'Purchase consideration', direction: 'Out', currency: c.ccy, amount: c.amount });
    flows.push({ date: c.settle, flow: 'Charges & VAT', direction: 'Out', currency: c.ccy, amount: fee.total });
    if (c.kind === 'bond') {
      for (let d = addDays(c.settle, 182); d < c.maturity; d = addDays(d, 182)) flows.push({ date: d, flow: 'Coupon', direction: 'In', currency: c.ccy, amount: r2((c.amount * c.rate) / 200) });
    } else if (c.tenor > 60 && c.kind === 'mm') {
      for (let d = addDays(c.settle, 30); d < c.maturity; d = addDays(d, 30)) flows.push({ date: d, flow: 'Interest (monthly)', direction: 'In', currency: c.ccy, amount: r2((c.amount * c.rate * 30) / 36500) });
    }
    const paid = flows.filter((f) => f.direction === 'In').reduce((s, f) => s + f.amount, 0);
    const lastInterest = r2(Math.max(c.interest - paid, 0));
    if (lastInterest > 0) flows.push({ date: c.maturity, flow: c.kind === 'security' ? 'Discount earned' : 'Interest at maturity', direction: 'In', currency: c.ccy, amount: lastInterest });
    flows.push({ date: c.maturity, flow: 'Withholding tax (10%)', direction: 'Out', currency: c.ccy, amount: r2(c.interest * 0.1) });
    flows.push({ date: c.maturity, flow: c.kind === 'mm' ? 'Principal returned' : 'Redemption', direction: 'In', currency: c.ccy, amount: c.amount });
  }
  let net = 0;
  return flows
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((f, i) => {
      if (f.currency === c.ccy) net += f.direction === 'In' ? f.amount : -f.amount;
      return { ...f, id: `${deal.ref}-cf${i}`, net: f.currency === c.ccy ? r2(net) : null, status: done(f.date, c.today) === 'done' ? 'Settled' : 'Projected' };
    });
}

/* ---------- Settlement ---------- */

export function settlementInstruction(deal, c = dealContext(deal), ourAccount) {
  const method = c.kind === 'fx' ? 'SWIFT MT202 via correspondent' : c.kind === 'mm' ? 'CBN RTGS (CBN-InterBank Funds Transfer)' : 'CSCS delivery versus payment';
  return [
    ['Settlement Method', method],
    ['Payment Messages', c.kind === 'fx' ? 'pacs.008 · pacs.009 (COV) · MT202' : c.kind === 'mm' ? 'pacs.008 · pacs.009 · MT202' : 'pacs.009 · MT541 / MT545'],
    ['Our Account', ourAccount || GL.nostro],
    ['Counterparty', c.cp],
    ['Counterparty BIC', `${c.bic}XXX`],
    ['Beneficiary Account', `00${String(c.seed % 90000000 + 10000000)}`],
    ['Correspondent Bank', c.kind === 'fx' ? 'Citibank N.A., New York (CITIUS33)' : 'Central Bank of Nigeria (CBNINGLA)'],
    ['SSI Reference', `SSI-${c.bic.slice(0, 4)}-${c.ccy}-0${(c.seed % 8) + 1}`],
    ['Payment Reference', `PAY${compact(c.settle).slice(2)}${String(c.seed % 9000 + 1000)}`],
    ['Cut-off Time', c.kind === 'fx' ? '14:00 New York' : '15:30 Lagos'],
    ['Netting', 'Gross — no netting'],
  ];
}

export function settlementLegs(deal, c = dealContext(deal), ourAccount) {
  const acct = ourAccount || GL.nostro;
  const legs =
    c.kind === 'fx'
      ? [
          { leg: 'Pay leg', date: c.settle, way: 'Pay', currency: c.ccy, amount: c.amount, account: acct },
          { leg: 'Receive leg', date: c.settle, way: 'Receive', currency: c.counterCcy, amount: c.counterAmount, account: c.counterCcy === 'USD' ? '1105-010 · Citibank NY Nostro (USD)' : acct },
        ]
      : [
          { leg: c.kind === 'mm' ? 'Principal out' : 'Cash against securities', date: c.settle, way: 'Pay', currency: c.ccy, amount: c.amount, account: acct },
          { leg: 'Charges', date: c.settle, way: 'Pay', currency: c.ccy, amount: chargesTotal(deal, c).total, account: acct },
          { leg: c.kind === 'mm' ? 'Principal + interest back' : 'Redemption proceeds', date: c.maturity, way: 'Receive', currency: c.ccy, amount: r2(c.amount + c.interest * 0.9), account: acct },
        ];
  return legs.map((l, i) => ({
    ...l,
    id: `${deal.ref}-st${i}`,
    ref: `STL-${compact(l.date).slice(2)}-${String(c.seed % 900 + 100)}${i + 1}`,
    status: l.date < c.today ? 'Settled' : l.date === c.today ? 'Instructed' : 'Pending settlement',
  }));
}

/* ---------- Balance ---------- */

export function balanceHistory(deal, c = dealContext(deal)) {
  const rows = [{ date: c.trade, event: 'Deal booked', movement: 0, principal: 0, accrued: 0 }];
  rows.push({ date: c.settle, event: 'Settled', movement: c.amount, principal: c.amount, accrued: 0 });
  if (c.kind !== 'fx') {
    const daily = c.interest / c.tenor;
    for (let d = addDays(c.settle, 30); d < c.maturity && d <= c.today; d = addDays(d, 30)) rows.push({ date: d, event: 'Month-end accrual', movement: 0, principal: c.amount, accrued: r2(daily * daysBetween(c.settle, d)) });
  }
  let principal = c.amount;
  (deal.liquidations ?? []).forEach((l) => {
    principal = r2(principal - l.amount);
    rows.push({ date: l.date, event: 'Liquidation', movement: -l.amount, principal, accrued: 0 });
  });
  if (c.kind !== 'fx' && c.maturity <= c.today && !(deal.liquidations ?? []).length) rows.push({ date: c.maturity, event: 'Matured', movement: -c.amount, principal: 0, accrued: 0 });
  rows.push({ date: c.now, event: 'Current balance', movement: 0, principal: deal.balance ?? principal, accrued: c.kind === 'fx' || (deal.balance ?? principal) === 0 ? 0 : r2((c.interest / c.tenor) * Math.min(Math.max(daysBetween(c.settle, c.today), 0), c.tenor)) });
  return rows
    .filter((r, i, all) => r.date <= c.today || i === all.length - 1)
    .map((r, i) => ({ ...r, id: `${deal.ref}-bal${i}`, book: r2(r.principal + r.accrued) }));
}

/* ---------- Liquidation: what was executed, plus early-liquidation quotes ---------- */

export function liquidationRows(deal, c = dealContext(deal)) {
  const executed = (deal.liquidations ?? []).map((l, i) => ({
    id: l.id,
    ref: `LIQ-${String(c.seed % 9000 + 1000)}-${i + 1}`,
    date: l.date,
    type: l.amount >= c.amount ? 'Full' : 'Partial',
    amount: l.amount,
    accrued: c.kind === 'fx' ? 0 : r2(c.interest * 0.4),
    penalty: 0,
    by: l.by,
    status: 'Executed',
    net: r2(l.amount + (c.kind === 'fx' ? 0 : c.interest * 0.4)),
  }));
  if (c.kind === 'fx') return executed;
  const quotes = [
    [0.25, 10, 'Expired'],
    [0.5, 24, 'Expired'],
    [1, Math.max(daysBetween(c.settle, c.today), 1), 'Quoted'],
  ].map(([share, day, status], i) => {
    const amount = r2(c.amount * share);
    const accrued = r2((amount * c.rate * Math.min(day, c.tenor)) / 36500);
    const penalty = r2(accrued * 0.25);
    return { id: `${deal.ref}-lq${i}`, ref: `LQT-${String(c.seed % 9000 + 1000)}-${i + 1}`, date: addDays(c.settle, Math.min(day, c.tenor)), type: share === 1 ? 'Full' : 'Partial', amount, accrued, penalty, by: OPERATORS[(c.seed + i) % OPERATORS.length], status };
  });
  return [...executed, ...quotes].map((r) => ({ ...r, net: r2(r.amount + r.accrued - r.penalty) }));
}


/* ---------- Documents: the deal's document repository (what the product requires, and what is on file) ---------- */
// Each row: type and what it is, reference, the service it belongs to (chip: name + code), Mandatory / Optional,
// issue date, file and status. `paper` drives the preview in the document slide-out.
const DOC_SETS = {
  fx: [
    ['DEAL TICKET', 'Front office deal capture ticket', 'TKT', ['Booking', 'BKG/001'], true, 0, 'us'],
    ['COUNTERPARTY CONFIRMATION', 'Signed FX confirmation (MT300 matched)', 'CNF', ['Confirmation', 'CNF/001'], true, 0, 'them'],
    ['SETTLEMENT INSTRUCTION LETTER', 'Standard settlement instruction on letterhead', 'SSI', ['Settlement', 'STL/001'], true, 0, 'them'],
    ['FORM M / PURPOSE OF PAYMENT', 'CBN FX purpose documentation', 'FMM', ['Booking', 'BKG/001'], true, -1, 'them'],
    ['NOSTRO FUNDING ADVICE', 'Correspondent credit advice for the pay leg', 'NFA', ['Funding', 'FND/001'], false, 2, 'corr'],
    ['AMENDMENT REQUEST', 'Counterparty request to amend terms', 'AMR', ['Amend', 'AMD/001'], false, null, 'them'],
  ],
  mm: [
    ['DEAL TICKET', 'Front office deal capture ticket', 'TKT', ['Booking', 'BKG/001'], true, 0, 'us'],
    ['PLACEMENT CONFIRMATION', 'Signed deposit / placement confirmation', 'CNF', ['Confirmation', 'CNF/001'], true, 0, 'them'],
    ['TERM SHEET', 'Rate, tenor and maturity terms', 'TRS', ['Booking', 'BKG/001'], true, 0, 'us'],
    ['CREDIT APPROVAL MEMO', 'Counterparty limit approval', 'CAM', ['Booking', 'BKG/001'], true, -2, 'us'],
    ['MATURITY INSTRUCTION', 'Rollover or repayment instruction', 'MTI', ['Maturity', 'MAT/001'], false, null, 'them'],
    ['BOARD RESOLUTION', 'Counterparty authority to transact', 'BRD', ['Booking', 'BKG/001'], false, -30, 'them'],
  ],
  security: [
    ['DEAL TICKET', 'Front office deal capture ticket', 'TKT', ['Booking', 'BKG/001'], true, 0, 'us'],
    ['CONTRACT NOTE', 'Broker contract note for the trade', 'CNT', ['Confirmation', 'CNF/001'], true, 0, 'them'],
    ['CSCS TRADE CONFIRMATION', 'Depository confirmation of the trade', 'CSC', ['Settlement', 'STL/001'], true, 2, 'csd'],
    ['CUSTODIAN SETTLEMENT ADVICE', 'Custodian advice of delivery versus payment', 'CSA', ['Settlement', 'STL/001'], true, 2, 'csd'],
    ['ALLOTMENT LETTER', 'Primary market allotment', 'ALT', ['Booking', 'BKG/001'], false, null, 'them'],
  ],
};
DOC_SETS.bond = DOC_SETS.security;
DOC_SETS.fund = DOC_SETS.security;

export function dealDocuments(deal, c = dealContext(deal)) {
  const seq = String((c.seed % 9000) + 1000);
  const year = c.trade.slice(0, 4);
  const corrName = c.kind === 'fx' ? 'Citibank N.A., New York' : 'Central Bank of Nigeria';
  const parties = { us: OUR.legal, them: c.cp, corr: corrName, csd: 'Central Securities Clearing System Plc' };
  const money = `${c.ccy} ${c.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const terms =
    c.kind === 'fx'
      ? [['Amount', money], ['Rate', c.fxRate.toFixed(4)], ['Counter amount', `${c.counterCcy} ${c.counterAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`], ['Value date', c.settle]]
      : c.kind === 'mm'
        ? [['Principal', money], ['Rate', `${c.rate.toFixed(2)}% p.a. (Actual/365)`], ['Start date', c.settle], ['Maturity date', c.maturity]]
        : [['Consideration', money], ['Trade date', c.trade], ['Settlement date', c.settle], ['Settlement', 'Delivery versus payment']];
  const sets = DOC_SETS[c.kind] ?? DOC_SETS.fx;
  const rows = sets.map(([type, what, code, service, mandatory, dayOffset, from], i) => {
    const attached = dayOffset !== null;
    const issued = attached ? addDays(c.trade, dayOffset) : null;
    const ref = `${code}-${year}-${seq}${i}`;
    const file = attached ? `${type.toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '')}_${deal.ref.replace('/', '-')}.pdf` : null;
    const issuer = parties[from] ?? OUR.legal;
    return {
      id: `${deal.ref}-dd${i}`,
      type,
      what,
      ref: attached ? ref : null,
      service: { name: service[0], code: service[1] },
      requirement: mandatory ? 'Mandatory' : 'Optional',
      issued,
      file,
      status: attached ? 'Attached' : 'Not attached',
      issuer,
      source: from === 'us' ? 'Generated in Egora' : from === 'csd' ? 'CSCS e-Portal' : 'Received by e-mail',
      size: attached ? `${((hash(ref) % 1800) / 1000 + 0.2).toFixed(1)} MB` : '—',
      paper: {
        issuer: issuer.toUpperCase(),
        division: from === 'us' ? 'Treasury Operations · 20A Gerrard Road, Ikoyi, Lagos' : from === 'corr' ? 'Correspondent Banking Services' : from === 'csd' ? 'Trade Settlement and Depository Services' : 'Treasury and Markets Division',
        title: what.toUpperCase(),
        related: deal.ref,
        partyA: ['COUNTERPARTY', c.cp, 'Lagos, Nigeria'],
        partyB: ['OUR BANK', OUR.legal, 'Ikoyi, Lagos, Nigeria'],
        heading: `${type.charAt(0)}${type.slice(1).toLowerCase()} — ${deal.ref}`,
        terms,
        text: `This document relates to deal ${deal.ref} between ${OUR.legal} and ${c.cp}. The terms above are as agreed on ${c.trade}; any difference must be raised with Treasury Operations within one business day of receipt.`,
      },
    };
  });
  // documents linked on the deal form come last, as optional links
  const linked = (c.v.externalDocs ?? []).map((d, i) => ({
    id: `${deal.ref}-xd${i}`,
    type: String(d.name ?? 'Linked document').toUpperCase(),
    what: 'Linked from the deal form',
    ref: null,
    service: { name: 'Booking', code: 'BKG/001' },
    requirement: 'Optional',
    issued: c.trade,
    file: d.link,
    link: d.link,
    status: 'Attached',
    issuer: deal.createdBy,
    source: 'External link',
    size: '—',
    paper: null,
  }));
  return [...rows, ...linked];
}

