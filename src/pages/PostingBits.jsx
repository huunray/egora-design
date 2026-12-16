import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Check, Send, Undo2, XCircle } from 'lucide-react';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import Modal from '../components/Modal.jsx';
import SearchField from '../components/SearchField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { accountName, fmtNum, fmtWhen, resolverLabel } from '../data/posting/reference.js';
import { ownMessage } from '../data/posting/store.js';
import '../components/ApprovalBanner.css';
import './CountryPages.css';
import './Posting.css';

/* Shared pieces of Operation › Posting (spec §15): status colours, the list-and-record view, the approval banner, entry tables. */

// status colours (§9.1, §9.2, §9.3)
const TONE = {
  'Pending approval': 'amber',
  Ready: 'blue',
  'In batch': 'blue',
  Posted: 'green',
  Failed: 'red',
  'Held in suspense': 'red',
  Rejected: 'slate',
  Reversed: 'slate',
  Active: 'green',
  Returned: 'red',
  DRAFT: 'slate',
  PENDING: 'amber',
  ACTIVE: 'green',
  RETIRED: 'slate',
  Created: 'blue',
  Sent: 'amber',
  Acknowledged: 'green',
  Cancelled: 'slate',
};
export function PstStatus({ status }) {
  const tone = TONE[status] ?? (/refusal/.test(status) ? 'red' : 'slate');
  return <StatusPill status={status} tone={tone} label={status === 'PENDING' ? 'PENDING APPROVAL' : status} />;
}

export const Mono = ({ children }) => <span className="pst-mono">{children}</span>;
export const Num = ({ v }) => <span className="pst-num">{fmtNum(v)}</span>;
// main text with a smaller mono line beneath (Event label · key, Rule name · id)
export const Two = ({ top, sub, bold = true }) => (
  <span className="pst-two">
    <span className={bold ? 'pst-two__top' : undefined}>{top}</span>
    <span className="pst-two__sub pst-mono">{sub}</span>
  </span>
);

// label | value rows in a side card
export function Facts({ rows, panel = false }) {
  return (
    <dl className={`pst-facts${panel ? ' pst-facts--panel' : ''}`}>
      {rows.filter(Boolean).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
// history lines {when, who, what}, newest first
export function History({ items }) {
  if (!items?.length) return <p className="pst-muted">No history yet.</p>;
  return (
    <ol className="pst-history">
      {items.map((h, i) => (
        <li key={i}>
          <span className="pst-history__when">{fmtWhen(h.when)}</span>
          <span className="pst-history__who">{h.who}</span>
          <span className="pst-history__what">{h.what}</span>
        </li>
      ))}
    </ol>
  );
}

// a record's log [{ when, who, what }] (oldest first) as the items of the header's Activity panel (newest first)
export const activityOf = (log = []) =>
  [...log].reverse().map((h, i) => ({ key: `${log.length - i}-${h.when}`, title: h.what, by: h.who, at: h.when, time: fmtWhen(h.when) }));

/**
 * A view page laid out like every other view screen: the module's records in a searchable list on the left, the
 * picked record on the right. items: [{ id, title, sub }] · to(id) is the record's address.
 */
export function RecordSplit({ label, items, current, to, placeholder, onPick, children }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase();
  const list = items.filter((x) => !t || `${x.title} ${x.sub}`.toLowerCase().includes(t));
  return (
    <div className="country-split">
      <aside className="country-mini" aria-label={label}>
        <div className="country-mini__search">
          <SearchField value={q} onChange={setQ} placeholder={placeholder} className="picker__search" />
        </div>
        <ul className="country-mini__list">
          {list.map((x) => {
            const on = x.id === current;
            return (
              <li key={x.id}>
                <button type="button" className={`picker__item${on ? ' is-current' : ''}`} aria-current={on ? 'true' : undefined} onClick={() => (onPick?.(), navigate(to(x.id)))}>
                  <span className="picker__title country-mini__name">
                    <span className="country-mini__name-text">{x.title}</span>
                  </span>
                  <span className="picker__subtitle">{x.sub}</span>
                </button>
              </li>
            );
          })}
          {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
        </ul>
      </aside>
      <div className="country-main" key={current}>
        {children}
      </div>
    </div>
  );
}

/**
 * The approval banner of a record waiting for approval (§3), in the app's approval style: Approve and Return / Reject
 * for an approver who did not raise it; the maker sees PST-004 (and Withdraw where offered). Return / Reject asks for a
 * reason (PST-009).
 */
export function ReviewPanel({ title, children, maker, user, onApprove, onReturn, returnLabel = 'Return', onWithdraw }) {
  const { pathname, search } = useLocation();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const own = maker === user;
  const send = () => {
    if (!reason.trim()) return setErr('Reason is required. (PST-009)');
    const r = onReturn(reason);
    if (r?.error) return setErr(r.error);
    setAsking(false);
    setReason('');
  };
  return (
    <>
      <Callout
        tone="warning"
        icon={Send}
        title={title}
        actions={
          own ? (
            <>
              <span className="approval__own">{ownMessage}</span>
              {onWithdraw && (
                <Button variant="neutral" block={false} onClick={onWithdraw}>
                  <Undo2 size={15} />
                  Withdraw
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="neutral" block={false} onClick={() => (setAsking(true), setErr(''))}>
                <XCircle size={15} />
                {returnLabel}
              </Button>
              <Button block={false} onClick={onApprove}>
                <Check size={15} />
                Approve
              </Button>
            </>
          )
        }
      >
        Submitted by {maker}. {children}
        {own && (
          <span className="pst-review__as">
            {' '}
            <Link to={asApprover(`${pathname}${search}`)}>Review as approver</Link>
          </span>
        )}
      </Callout>
      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        icon={XCircle}
        tone="danger"
        title={returnLabel}
        description="Tell the maker why, so they can fix it and send it again."
        size="sm"
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setAsking(false)}>
              Cancel
            </Button>
            <Button block={false} variant="danger" onClick={send}>
              {returnLabel}
            </Button>
          </>
        }
      >
        <TextAreaField label="Reason" required value={reason} onChange={(e) => (setReason(e.target.value), setErr(''))} error={err} rows={3} />
      </Modal>
    </>
  );
}

// the same address with ?as=approver added (keeps ?v= and the rest)
export const asApprover = (to) => `${to}${to.includes('?') ? '&' : '?'}as=approver`;

// the centred "Sent for approval" pop-up (§15): the only centred success; it also offers the approver's review
export function useSentForApproval() {
  const success = useSuccess();
  return (message, to) => success(message, to, { title: 'Sent for approval', primaryLabel: 'View record', secondary: { label: 'Review as approver', to: asApprover(to) } });
}

// entry lines with totals (journals): Account · GL code · Debit · Credit
export function EntryLines({ lines }) {
  const d = lines.filter((l) => l.side === 'Debit').reduce((t, l) => t + l.amount, 0);
  const c = lines.filter((l) => l.side === 'Credit').reduce((t, l) => t + l.amount, 0);
  return (
    <div className="table-wrap">
      <table className="table table--compact pst-table">
        <thead>
          <tr>
            <th>Account</th>
            <th>GL code</th>
            <th className="align-right">Debit</th>
            <th className="align-right">Credit</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>
                <span className={`pst-dc pst-dc--${l.side === 'Debit' ? 'd' : 'c'}`}>{l.side === 'Debit' ? 'Dr' : 'Cr'}</span>
                {accountName(l.account)}
              </td>
              <td>
                <Mono>{l.account}</Mono>
              </td>
              <td className="align-right">{l.side === 'Debit' ? <Num v={l.amount} /> : ''}</td>
              <td className="align-right">{l.side === 'Credit' ? <Num v={l.amount} /> : ''}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="pst-total">
            <td colSpan={2}>Totals (NGN)</td>
            <td className="align-right">
              <Num v={d} />
            </td>
            <td className="align-right">
              <Num v={c} />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// one transaction group as generated for a sample (§8.2): D/C · Account · GL code · Resolved by · Debit · Credit · Narration
export function GroupBlock({ group, mode }) {
  return (
    <section className="pst-group">
      <header className="pst-group__head">
        <b>Transaction group {group.g}</b>
        {mode && <span className="pst-group__mode">{mode}</span>}
        {group.balanced ? <span className="pst-tag pst-tag--ok">balanced</span> : <span className="pst-tag pst-tag--bad">out of balance by {fmtNum(Math.abs(group.debit - group.credit))}</span>}
      </header>
      <div className="table-wrap">
        <table className="table table--compact pst-table">
          <thead>
            <tr>
              <th>D/C</th>
              <th>Account</th>
              <th>Resolved by</th>
              <th className="align-right">Debit</th>
              <th className="align-right">Credit</th>
              <th>Narration</th>
            </tr>
          </thead>
          <tbody>
            {group.lines.map((l, i) => (
              <tr key={i}>
                <td>
                  <span className={`pst-dc pst-dc--${l.dc === 'D' ? 'd' : 'c'}`}>{l.dc === 'D' ? 'Dr' : 'Cr'}</span>
                </td>
                <td className={l.code ? undefined : 'pst-bad'}>{l.code ? <Two top={accountName(l.code)} sub={l.code} bold={false} /> : l.text}</td>
                <td>{resolverLabel(l.res)}</td>
                <td className="align-right">{l.dc === 'D' ? <Num v={l.amount} /> : ''}</td>
                <td className="align-right">{l.dc === 'C' ? <Num v={l.amount} /> : ''}</td>
                <td className="pst-narr">{l.narr}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="pst-total">
              <td colSpan={3}>Totals (NGN)</td>
              <td className="align-right">
                <Num v={group.debit} />
              </td>
              <td className="align-right">
                <Num v={group.credit} />
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
