import { useState } from 'react';
import { AlertTriangle, ArrowRight, Check, CheckCircle2, Copy, Download, FilePlus2, Info, Search, Workflow } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import TextAreaField from './TextAreaField.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import { ADJUST_REASONS, CANCEL_REASONS, CONFIRM_METHODS, OUR_BIC, PART_LIQUIDATION_REASONS, REVALUE_REASONS, instrumentLabel } from '../config/dealFamilies.js';
import MessageDrawer from './MessageDrawer.jsx';
import { dayText, fmt, messageView, priceCheck } from '../data/dealMath.js';
import { formatDateTime, todayIso } from '../utils/format.js';
import './DealFamilyDialogs.css';

/*
 * The deal screen's pop-ups: View Message (SWIFT / ISO 20022 or e-mail layout), Instrument details and Price Check
 * (debt), Save with Warnings (FX), Deal Saved, and Cancel Deal (from the deal's page).
 */

const Facts = ({ rows }) => (
  <dl className="fam-dl">
    {rows.map(([k, v]) => (
      <div key={k}>
        <dt>{k}</dt>
        <dd>{v || '—'}</dd>
      </div>
    ))}
  </dl>
);

// The New Deal form's message preview, as the same slide-out as the deal page's Messaging tab (MessageDrawer):
// route, details, the message (SWIFT: key fields ⇄ raw text; e-mail: as a mail client shows it), and Export.
const KIND_CODE = { mt320: 'MT320', mt300: 'MT300', mt518: 'MT518', sese: 'sese.023', pacs: 'pacs.009' };
function toDrawerMessage(msg, m, ref) {
  const id = `${ref}-${msg.id}`;
  if (m.layout !== 'swift') {
    const [team, firm = 'Meristem Securities'] = String(m.sign ?? '').split(', ');
    const text = [m.greeting, m.intro, ...(m.rows.length ? [m.rows.map(([k, val]) => `${k}: ${val}`).join('\n')] : []), m.outro, `Regards,\n${team}\n${firm}`].filter(Boolean).join('\n\n');
    return {
      id,
      standalone: true,
      channel: 'Mail',
      type: 'E-mail',
      direction: 'Outgoing',
      category: `E-mail · ${m.sendOn}`,
      description: m.title,
      status: m.status,
      subject: m.subject,
      from: m.from,
      fromName: `${team} — ${firm}`,
      to: m.to,
      toName: String(m.greeting ?? '').replace(/^Dears+/i, '').replace(/,$/, '') || m.to,
      cc: m.cc,
      sendOn: m.sendOn,
      text,
      attachments: m.attachment ? [{ name: m.attachment.replace(/\s*\(.*\)\s*$/, ''), size: m.attachment.match(/\((.*)\)/)?.[1] ?? 'PDF' }] : [],
      facts: [
        ['Message', m.title],
        ['Send On', m.sendOn],
        ['Status', m.status],
        ['Deal Reference', ref],
        ['Channel', 'E-mail (SMTP)'],
        ['Attachments', m.attachment ? '1' : '0'],
      ],
      steps: [],
    };
  }
  const head = Object.fromEntries(m.header);
  const sendTo = String(head['Send To'] ?? '');
  const bic = sendTo.match(/\(([A-Z0-9]{8,11})\)/)?.[1] ?? sendTo;
  // the code is the message type's first word (MT300, pacs.008, sese.023 …); the rest is its name
  const [code, ...words] = String(head['Message Type'] ?? KIND_CODE[msg.kind] ?? 'SWIFT').split(' ');
  const type = code;
  return {
    id,
    channel: 'SWIFT',
    type,
    direction: 'Outgoing',
    category: `Generated: ${head.Generated ?? m.title}`,
    description: words.join(' ') || m.title,
    status: head.Status ?? m.status,
    network: head.Channel === 'SWIFT' ? 'SWIFTNet FIN' : head['Via Custodian'] ?? 'SWIFT',
    sender: OUR_BIC,
    senderName: 'Meristem Securities (us)',
    receiver: bic,
    receiverName: sendTo.replace(/\s*\(.*\)\s*$/, '') || sendTo,
    facts: m.header.map(([k, val]) => [k, val]),
    fields: m.keys.map(([name, value], i) => ({ id: i, tag: '', name, value })),
    body: m.text,
    steps: [],
  };
}

export function ViewMessageModal({ open, message, index, total, ctx, onClose }) {
  if (!open || !message) return null;
  const m = messageView(message, ctx.values, ctx.fig, ctx.productId, ctx.extra.ref);
  const exportIt = () => {
    const body = m.layout === 'swift' ? m.text : [`From: ${m.from}`, `To: ${m.to}`, `CC: ${m.cc}`, `Subject: ${m.subject}`, '', m.greeting, '', m.intro, '', ...m.rows.map(([k, v]) => `${k}: ${v}`), '', m.outro ?? '', '', 'Regards,', m.sign].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'text/plain' }));
    a.download = `${ctx.extra.ref.replace(/\//g, '-')}_${message.id}.txt`;
    a.click();
  };
  return (
    <MessageDrawer
      message={toDrawerMessage(message, m, ctx.extra.ref)}
      deal={{ ref: ctx.extra.ref }}
      onClose={onClose}
      footer={
        <div className="fam-drawer-foot">
          <span>
            Message {index} of {total} · {ctx.extra.ref}
          </span>
          <Button variant="neutral" block={false} className="btn--sm" onClick={exportIt}>
            <Download size={15} />
            Export
          </Button>
        </div>
      }
    />
  );
}

export function InstrumentModal({ open, instrument: i, settlementDate, onClose }) {
  if (!open || !i) return null;
  const bill = i.kind === 'bill';
  const left = settlementDate ? Math.round((new Date(i.maturityDate) - new Date(settlementDate)) / 864e5) : null;
  return (
    <Modal
      open
      size="lg"
      icon={Info}
      title={`${i.isin} ${i.name}`}
      onClose={onClose}
      actions={
        <Button block={false} onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="fam-badges">
        <span className="pill pill--blue">{i.badge}</span>
        <span className="pill pill--slate">{i.currency}</span>
        <span className="pill pill--purple">{bill ? 'Zero coupon' : 'Fixed coupon'}</span>
      </div>
      <h4 className="fam-subtitle">Identification</h4>
      <Facts rows={[['ISIN', i.isin], ['Instrument Name', i.name], ['Issuer', i.issuer], ['Instrument Type', i.type], ['Currency', i.currency], bill ? ['Tenor', `${i.tenorDays} days`] : ['Seniority', i.seniority]]} />
      <h4 className="fam-subtitle">Terms</h4>
      <Facts rows={[['Issue Date', dayText(i.issueDate)], ['Maturity Date', dayText(i.maturityDate)], ['Coupon Rate', bill ? 'None (sold at a discount)' : `${fmt(i.coupon, 3)}% per year, fixed`], bill ? ['Quote Basis', 'Discount rate'] : ['Coupon Frequency', `Semi-annual (${i.couponDates.map((d) => d.split('-').reverse().join('/')).join(', ')})`], ['Day-Count Basis', i.dayCount], ['Denomination', fmt(i.denomination)], ['Redemption', i.redemption], ['Optionality', i.optionality]]} />
      <h4 className="fam-subtitle">Dealing and Settlement</h4>
      <Facts rows={[['Settlement Cycle', i.cycle], ['Depository (CSD)', i.csd], bill ? ['Days to Maturity', left == null ? '—' : `${left} (from ${dayText(settlementDate)})`] : ['Custodian', i.custodian], bill ? ['Accrued Interest', 'None (no coupon)'] : ['Coupon Dates', i.couponDates.map((d) => d.split('-').reverse().join('/')).join(' and ')]]} />
    </Modal>
  );
}

export function PriceCheckModal({ open, values, fig, onClose }) {
  if (!open) return null;
  const pc = priceCheck(values, fig);
  const i = fig.instrument;
  const close = (
    <Button block={false} onClick={onClose}>
      Close
    </Button>
  );
  if (!pc.found)
    return (
      <Modal open size="lg" icon={AlertTriangle} tone="danger" title="Quote is not available" onClose={onClose} actions={close}>
        <h4 className="fam-subtitle">What Was Looked For</h4>
        <Facts rows={[['Instrument', instrumentLabel(i)], ['Quote Needed For', formatDateTime(new Date().toISOString())], ['Quote Basis', i?.kind === 'bill' ? 'Discount rate, bid and offer' : 'Clean price, bid and ask'], ['Source Checked', 'MD_FEED_01'], ['Quotes Found', 'None']]} />
        <h4 className="fam-subtitle">What To Do</h4>
        <ol className="fam-steps">
          <li>Nothing has been priced. The deal on the screen has not changed.</li>
          <li>Ask Market Data to load the quote, or wait for the feed to deliver it.</li>
          <li>Press Price Check again.</li>
        </ol>
      </Modal>
    );
  return (
    <Modal open size="xl" icon={Search} title={`Price Check: ${instrumentLabel(i)}`} onClose={onClose} actions={close}>
      <div className="fam-badges">
        <span className="pill pill--green">Quote found</span>
        <span className={`pill pill--${pc.within ? 'green' : 'amber'}`}>{pc.within ? 'Within tolerance' : 'Outside tolerance'}</span>
        <span className="muted fam-small">
          {values.direction} {i.currency} {fmt(fig.nominal)} for settlement on {dayText(values.settlementDate)}
        </span>
      </div>
      <h4 className="fam-subtitle">Market Quote</h4>
      <Facts rows={[['Quote Source', 'MD_FEED_01 (market data feed)'], ['Quote Time', `${formatDateTime(new Date(Date.now() - 120000).toISOString())} (2 minutes old)`], [pc.basis, pc.bidAsk], ['Mid', pc.mid]]} />
      <h4 className="fam-subtitle">Deal against Market</h4>
      <table className="table table--compact">
        <thead>
          <tr>
            <th>Measure</th>
            <th className="align-right">Dealt</th>
            <th className="align-right">Market (mid)</th>
            <th className="align-right">Dealt minus market</th>
          </tr>
        </thead>
        <tbody>
          {pc.rows.map(([k, a, b, c]) => (
            <tr key={k}>
              <td>{k}</td>
              <td className="align-right num">{a}</td>
              <td className="align-right num">{b}</td>
              <td className="align-right num">{c}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h4 className="fam-subtitle">Pricing Results</h4>
      <div className="fam-tiles fam-tiles--4">
        <span>
          <small>NPV (deal v market)</small>
          <b className={`num ${pc.npv < 0 ? 'is-loss' : 'is-gain'}`}>{fmt(pc.npv)}</b>
        </span>
        <span>
          <small>Market value (dirty)</small>
          <b className="num">{fmt(pc.marketValue)}</b>
        </span>
        <span>
          <small>Modified duration</small>
          <b className="num">{fmt(pc.modDuration, 4)}</b>
        </span>
        <span>
          <small>DV01 (per 1 bp)</small>
          <b className="num">{fmt(pc.dv01)}</b>
        </span>
      </div>
    </Modal>
  );
}

// FX: warnings found at Save do not block; a reason is needed, and the approver sees it
export function SaveWarningsModal({ open, warnings, reason, onReason, onSave, onBack }) {
  const [tried, setTried] = useState(false);
  if (!open) return null;
  return (
    <Modal
      open
      size="md"
      icon={AlertTriangle}
      tone="warning"
      title="Save with warnings"
      description="These do not block the deal, but the approver will see them with your reason."
      onClose={onBack}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onBack}>
            Back to Deal
          </Button>
          <Button block={false} onClick={() => (setTried(true), reason.trim() && onSave())}>
            Save with Reason
          </Button>
        </>
      }
    >
      <table className="table table--compact">
        <thead>
          <tr>
            <th>Check</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {warnings.map((w) => (
            <tr key={w.code}>
              <td>{w.check}</td>
              <td>
                <span className="pill pill--amber">{w.result}</span> <span className="muted fam-small">{w.code}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <TextField label="Override Reason" required value={reason} onChange={(e) => onReason(e.target.value)} error={tried && !reason.trim() ? 'Give a reason.' : undefined} />
    </Modal>
  );
}

export function DealSavedModal({ open, deal, queue, onMaster, onNew, onWorkflow, onClose }) {
  const [copied, setCopied] = useState(false);
  if (!open || !deal) return null;
  const copy = () => {
    navigator.clipboard?.writeText(deal.ref).catch(() => {});
    setCopied(true);
  };
  return (
    <Modal
      open
      size="lg"
      icon={CheckCircle2}
      title={`Deal ${deal.ref} saved`}
      description={`Version 1, saved by ${deal.createdBy} at ${formatDateTime(deal.createdAt)}. Sent to the ${queue} queue.`}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button block={false} onClick={onMaster}>
            Open Master Page
            <ArrowRight size={15} />
          </Button>
        </>
      }
    >
      <div className="fam-saved">
        <div className="fam-saved__row">
          <span>Deal Reference</span>
          <b>{deal.ref}</b>
          <button type="button" className="kv__add" onClick={copy}>
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <div className="fam-saved__row">
          <span>Deal Status</span>
          <span className="pill pill--amber">Pending Approval</span>
        </div>
        <div className="fam-saved__row">
          <span>Workflow</span>
          <button type="button" className="fam-link" onClick={onWorkflow}>
            CRE-0001: waiting at {queue}
          </button>
        </div>
      </div>
      <h4 className="fam-subtitle">What next?</h4>
      <div className="fam-next">
        <button type="button" onClick={copy}>
          <Copy size={15} />
          <span>
            <b>Copy Reference</b>
          </span>
        </button>
        <button type="button" onClick={onNew}>
          <FilePlus2 size={15} />
          <span>
            <b>New Deal</b>
          </span>
        </button>
        <button type="button" onClick={onWorkflow}>
          <Workflow size={15} />
          <span>
            <b>View Workflow</b>
          </span>
        </button>
      </div>
      <p className="fam-note">You cannot approve your own deal. Nothing is confirmed, paid or posted until it is approved.</p>
    </Modal>
  );
}

// the read-only facts at the top of a deal dialog: one quiet box, not disabled inputs
const DealInfo = ({ items }) => (
  <dl className="deal-info">
    {items.map(([k, v]) => (
      <div key={k}>
        <dt>{k}</dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
);

// Cancel Deal: before the start date it is a cancel with no cash effect; after it, a reversal. Goes to four-eyes.
// Only the reason and the comment are entered; the reference and the type are shown.
export function CancelDealModal({ open, deal, startDate, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [tried, setTried] = useState(false);
  if (!open || !deal) return null;
  const passed = startDate && startDate <= todayIso();
  return (
    <Modal
      open
      size="md"
      title="Cancel Deal"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button block={false} onClick={() => (setTried(true), reason && onSubmit({ reason, comment, type: passed ? 'Reversal' : 'Cancel' }))}>
            Submit for Approval
          </Button>
        </>
      }
    >
      <DealInfo
        items={[
          ['Deal Reference', deal.ref],
          ['Cancellation Type', passed ? 'Reversal: payments, entries and accruals are reversed' : 'Cancel: no cash effect'],
        ]}
      />
      <SelectField label="Reason" required options={CANCEL_REASONS} value={reason} placeholder="Select Reason" error={tried && !reason ? 'Choose a reason.' : undefined} onChange={(e) => setReason(e.target.value)} />
      <TextAreaField label="Comment" rows={3} maxLength={250} value={comment} onChange={(e) => setComment(e.target.value)} />
    </Modal>
  );
}

// Manage service › Adjust: the deal's non-financial details (reference, notes) changed in place, with a reason.
// Opens filled with the deal's current values. No re-approval: terms go through Amend.
export function AdjustDealModal({ open, deal, onClose, onSubmit }) {
  const refKey = deal?.values?.commonReference !== undefined && deal?.values?.externalRef === undefined ? 'commonReference' : 'externalRef';
  const [ref, setRef] = useState(deal?.values?.[refKey] ?? '');
  const [notes, setNotes] = useState(deal?.values?.dealNotes ?? '');
  const [reason, setReason] = useState(ADJUST_REASONS[0]);
  const [comment, setComment] = useState('');
  if (!open || !deal) return null;
  return (
    <Modal
      open
      size="md"
      title="Adjust Deal"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button block={false} onClick={() => reason && onSubmit({ fields: { [refKey]: ref, dealNotes: notes }, reason, comment })}>
            Save Adjustment
          </Button>
        </>
      }
    >
      <TextField label="Deal Reference" readOnly value={deal.ref} />
      <TextField label="External Reference" maxLength={40} value={ref} onChange={(e) => setRef(e.target.value)} />
      <TextAreaField label="Deal Notes" rows={3} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <SelectField label="Reason" required options={ADJUST_REASONS} value={reason} onChange={(e) => setReason(e.target.value)} />
      <TextField label="Comment" maxLength={250} value={comment} onChange={(e) => setComment(e.target.value)} />
    </Modal>
  );
}

const LIQUIDATE_MODES = [
  { value: 'part', label: 'Part Liquidation' },
  { value: 'full', label: 'Full Liquidation' },
];

// Manage service › Liquidate: Part (some of the balance back early; the deal stays live) or Full (all of it; the deal
// is marked Liquidated). Today is the liquidation date. Part opens filled with a quarter of the balance.
export function LiquidateDealModal({ open, deal, onClose, onSubmit }) {
  const balance = deal?.balance ?? 0;
  const [mode, setMode] = useState('part');
  const [amount, setAmount] = useState(balance ? (Math.round(balance * 25) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 }) : '');
  const [reason, setReason] = useState(PART_LIQUIDATION_REASONS[0]);
  const [comment, setComment] = useState('');
  const [tried, setTried] = useState(false);
  if (!open || !deal) return null;
  const money = (n) => `${deal.currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const part = mode === 'part';
  const n = Number(String(amount).replace(/,/g, ''));
  const error = !part ? undefined : !(n > 0) ? 'Enter an amount.' : n >= balance ? 'Must be less than the balance. Choose Full Liquidation for all of it.' : undefined;
  const submit = () => {
    setTried(true);
    if (error || !reason) return;
    onSubmit({ mode, amount: part ? n : balance, date: todayIso(), reason, comment });
  };
  return (
    <Modal
      open
      size="md"
      title="Liquidate Deal"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button variant={part ? 'primary' : 'danger'} block={false} onClick={submit}>
            {part ? 'Liquidate Part' : 'Liquidate in Full'}
          </Button>
        </>
      }
    >
      <SegmentedControl label="Liquidation" size="sm" options={LIQUIDATE_MODES} value={mode} onChange={(v) => (setMode(v), setTried(false))} />
      <DealInfo
        items={[
          ['Deal Reference', deal.ref],
          ['Current Balance', money(balance)],
          ...(part && !error ? [['Balance After', money(balance - n)]] : []),
        ]}
      />
      {part ? (
        <TextField label={`Amount to Liquidate (${deal.currency})`} required inputMode="decimal" value={amount} error={tried ? error : undefined} onChange={(e) => setAmount(e.target.value)} />
      ) : (
        <p className="deal-info__warn">
          <AlertTriangle size={16} strokeWidth={1.9} />
          <span>
            The whole balance of <b>{money(balance)}</b> will be liquidated today and the deal marked Liquidated. This can’t be undone.
          </span>
        </p>
      )}
      <SelectField label="Reason" required options={PART_LIQUIDATION_REASONS} value={reason} onChange={(e) => setReason(e.target.value)} />
      <TextAreaField label="Comment" rows={3} maxLength={250} value={comment} onChange={(e) => setComment(e.target.value)} />
    </Modal>
  );
}

const days = (from, to) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 864e5));
const money2 = (ccy, n) => `${ccy} ${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Manage service › Revaluate: the deal marked to today's market rate. Opens filled with a market rate a little off the
// booked one; the gain or loss is worked out as the rate is typed. ctx is the deal's dealContext.
export function RevaluateDealModal({ open, deal, ctx, onClose, onSubmit }) {
  const fx = ctx?.kind === 'fx';
  const booked = fx ? ctx?.fxRate : ctx?.rate;
  const [rate, setRate] = useState(booked ? (fx ? booked + 3.25 : booked + 0.25).toFixed(4) : '');
  const [reason, setReason] = useState(REVALUE_REASONS[0]);
  const [comment, setComment] = useState('');
  const [tried, setTried] = useState(false);
  if (!open || !deal || !ctx) return null;
  const today = todayIso();
  const m = Number(String(rate).replace(/,/g, ''));
  const ok = m > 0;
  // FX: the dollar leg valued at the new rate, in naira; rate deals: the rest of the tenor at the new rate
  const usd = ctx.ccy === 'NGN' ? ctx.counterAmount : ctx.amount;
  const left = days(today, ctx.maturity);
  const ccy = fx ? 'NGN' : ctx.ccy;
  const result = !ok ? 0 : Math.round((fx ? usd * (m - booked) : (ctx.amount * (booked - m) * left) / 36500) * 100) / 100;
  const submit = () => {
    setTried(true);
    if (!ok || !reason) return;
    onSubmit({ rate: m, booked, result, ccy, date: today, reason, comment });
  };
  return (
    <Modal
      open
      size="md"
      title="Revaluate Deal"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button block={false} onClick={submit}>
            Revaluate
          </Button>
        </>
      }
    >
      <DealInfo
        items={[
          ['Deal Reference', deal.ref],
          ['Revaluation Date', dayText(today)],
          [fx ? 'Booked Rate' : 'Booked Rate (% p.a.)', fx ? booked.toFixed(4) : booked.toFixed(2)],
          ...(fx ? [] : [['Days to Maturity', String(left)]]),
        ]}
      />
      <TextField label={fx ? 'Market Rate (NGN per USD)' : 'Market Rate (% p.a.)'} required inputMode="decimal" value={rate} error={tried && !ok ? 'Enter the market rate.' : undefined} onChange={(e) => setRate(e.target.value)} />
      {ok && (
        <p className={`deal-reval deal-reval--${result < 0 ? 'loss' : 'gain'}`}>
          <span>{result < 0 ? 'Revaluation Loss' : 'Revaluation Gain'}</span>
          <b>{money2(ccy, result)}</b>
        </p>
      )}
      <SelectField label="Reason" required options={REVALUE_REASONS} value={reason} onChange={(e) => setReason(e.target.value)} />
      <TextAreaField label="Comment" rows={3} maxLength={250} value={comment} onChange={(e) => setComment(e.target.value)} />
    </Modal>
  );
}

// Manage service › Confirm: the counterparty's confirmation of the deal recorded — how it came in, their reference and
// who confirmed. Opens filled (SWIFT, the counterparty's reference, today).
export function ConfirmDealModal({ open, deal, ctx, onClose, onSubmit }) {
  const swift = ctx?.kind === 'fx' ? 'MT300' : ctx?.kind === 'mm' ? 'MT320' : 'MT541';
  const [method, setMethod] = useState(CONFIRM_METHODS[0]);
  const [theirRef, setTheirRef] = useState(ctx ? `${ctx.bic.slice(0, 4)}${String(ctx.seed % 900000).padStart(6, '0')}` : '');
  const [person, setPerson] = useState('Treasury Operations');
  const [comment, setComment] = useState('');
  const [tried, setTried] = useState(false);
  if (!open || !deal || !ctx) return null;
  const submit = () => {
    setTried(true);
    if (!theirRef.trim() || !method) return;
    onSubmit({ method: method === 'SWIFT' ? `SWIFT ${swift}` : method, theirRef: theirRef.trim(), person, comment, date: todayIso() });
  };
  return (
    <Modal
      open
      size="md"
      title="Confirm Deal"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button block={false} onClick={submit}>
            Confirm Deal
          </Button>
        </>
      }
    >
      <DealInfo
        items={[
          ['Deal Reference', deal.ref],
          ['Counterparty', ctx.cp],
          ['Confirmation Date', dayText(todayIso())],
        ]}
      />
      <SelectField label="Confirmed By" required options={CONFIRM_METHODS.map((x) => ({ value: x, label: x === 'SWIFT' ? `SWIFT ${swift}` : x }))} value={method} onChange={(e) => setMethod(e.target.value)} />
      <TextField label="Counterparty Reference" required maxLength={35} value={theirRef} error={tried && !theirRef.trim() ? 'Enter their reference.' : undefined} onChange={(e) => setTheirRef(e.target.value)} />
      <TextField label="Confirmed With" maxLength={60} value={person} onChange={(e) => setPerson(e.target.value)} />
      <TextAreaField label="Comment" rows={3} maxLength={250} value={comment} onChange={(e) => setComment(e.target.value)} />
    </Modal>
  );
}
