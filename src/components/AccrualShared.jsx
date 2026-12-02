import { ArrowRight, BookText, CircleDollarSign, Moon, Undo2 } from 'lucide-react';
import Drawer from './Drawer.jsx';
import StatusPill from './StatusPill.jsx';
import { TYPES, MEMO_PAIR, PPA_CREDIT } from '../data/accruals/config.js';
import { useAccruals } from '../data/accruals/store.js';
import { fmt } from '../data/accruals/engine.js';
import { formatDate } from '../utils/format.js';
import './AccrualShared.css';

/*
 * Shared pieces of the Accrual Engine pages: header actions, entry and status pills, and the Explain slide-out for
 * any ledger entry. The business date and the signed-in role come from the top bar, not from these pages.
 */

// header actions for an accrual page (just the page's own buttons)
export function AccrualHeaderActions({ children }) {
  if (!children) return null;
  return <div className="acc-head-actions">{children}</div>;
}

const ENTRY_TONE = { ACCRUAL: 'green', RECOGNITION: 'blue', MEMO: 'purple', REVERSAL: 'red' };
export const EntryTypePill = ({ type, ppa }) => (
  <span className="acc-type">
    <StatusPill tone={ENTRY_TONE[type] ?? 'slate'} label={type} />
    {ppa && <StatusPill tone="amber" label="PPA" />}
  </span>
);
const STATUS_TONE = { ACTIVE: 'green', SUSPENDED: 'purple', CLOSED: 'slate', REVERSED: 'red', PENDING: 'amber', APPROVED: 'green', DECLINED: 'red', OPEN: 'red', RESOLVED: 'green', COMPLETE: 'green', INCOMPLETE: 'red', 'IDEMPOTENT RE-RUN': 'slate', LOCKED: 'slate' };
export const AccStatus = ({ status }) => <StatusPill tone={STATUS_TONE[status] ?? 'slate'} label={status} />;

const ENTRY_LOOK = {
  ACCRUAL: { tone: 'green', icon: CircleDollarSign, line: 'Earned for the day and posted to P&L' },
  RECOGNITION: { tone: 'blue', icon: BookText, line: 'Released from deferred income for the day' },
  MEMO: { tone: 'purple', icon: Moon, line: 'Worked out but held in suspense, not P&L' },
  REVERSAL: { tone: 'red', icon: Undo2, line: 'Cancels an earlier entry; the original stays' },
};
const split = (acct) => {
  const [code, ...rest] = String(acct).split(' · ');
  return { code, name: rest.join(' · ') };
};

// the calculation as factors: basis × rate × 1/denominator = exact → rounded (time-based entries)
function Factors({ e, ccy }) {
  if (e.type === 'REVERSAL' || e.rate == null) {
    return <p className="acc-x-formula">{e.formula}</p>;
  }
  const den = e.dayCount === 'ACT/360' ? 360 : 365;
  return (
    <div className="acc-x-factors">
      <span className="acc-x-f acc-x-f--purple">
        <small>Basis</small>
        <b>
          {ccy} {fmt(e.basis ?? 0)}
        </b>
      </span>
      <i>×</i>
      <span className="acc-x-f acc-x-f--blue">
        <small>Rate</small>
        <b>{Number(e.rate).toFixed(4)}%</b>
      </span>
      <i>×</i>
      <span className="acc-x-f acc-x-f--amber">
        <small>Day fraction</small>
        <b>1 / {den}</b>
      </span>
      <i>=</i>
      <span className="acc-x-f acc-x-f--slate">
        <small>Exact</small>
        <b className="acc-mono">{Number(e.exact).toFixed(6)}</b>
      </span>
      <i>→</i>
      <span className="acc-x-f acc-x-f--green">
        <small>Rounded (half-even)</small>
        <b>{fmt(e.amount)}</b>
      </span>
    </div>
  );
}

// Explain: the entry's formula, inputs and posting (Blueprint §11.3)
export function ExplainDrawer({ entry, onClose }) {
  const s = useAccruals();
  const e = entry;
  const c = e ? s.components.find((x) => x.id === e.cid) : null;
  const pair = !e || !c ? null : e.type === 'MEMO' ? MEMO_PAIR : TYPES[c.type];
  const superseded = e && e.status === 'REVERSED' ? s.ledger.find((x) => x.reversalOf === e.id) : null;
  const look = e ? ENTRY_LOOK[e.type] ?? ENTRY_LOOK.ACCRUAL : null;
  const Icon = look?.icon;
  const debit = pair ? split(e.type === 'REVERSAL' ? (e.ppa ? PPA_CREDIT : pair.credit) : pair.debit) : null;
  const credit = pair ? split(e.type === 'REVERSAL' ? pair.debit : e.ppa ? PPA_CREDIT : pair.credit) : null;
  return (
    <Drawer open={Boolean(e)} onClose={onClose} className="acc-explain" title={e ? `Entry ${e.id}` : ''} subtitle={e && c ? `${c.instrument} · ${c.name}` : ''}>
      {e && c && (
        <div className="acc-x">
          <section className={`acc-x-hero acc-x-hero--${look.tone}`}>
            <span className="acc-x-hero__ico">
              <Icon size={20} strokeWidth={1.9} />
            </span>
            <div className="acc-x-hero__main">
              <small>{formatDate(e.date)}</small>
              <b>
                {c.ccy} {fmt(e.amount)}
              </b>
              <span>{look.line}</span>
            </div>
            <div className="acc-x-hero__pills">
              <EntryTypePill type={e.type} ppa={e.ppa} />
              <AccStatus status={e.status} />
            </div>
          </section>

          {e.type === 'REVERSAL' && <p className="acc-banner acc-banner--red">Reversal of {e.reversalOf}: the original stays in the ledger, marked REVERSED.</p>}
          {e.ppa && <p className="acc-banner acc-banner--amber">Prior-period adjustment: the day is in a locked month, so it posts in the current period to {PPA_CREDIT}.</p>}
          {superseded && <p className="acc-banner acc-banner--slate">Superseded by an amendment ({superseded.runId}); a reversal and a replacement were added for this day.</p>}

          <section className="acc-x-card">
            <h3>How it was worked out</h3>
            <Factors e={e} ccy={c.ccy} />
            <p className="acc-x-src">{e.src}</p>
          </section>

          <section className="acc-x-card">
            <h3>Posting</h3>
            <div className="acc-x-post">
              <span className="acc-x-acct acc-x-acct--dr">
                <small>Debit</small>
                <b>{debit.code}</b>
                <span>{debit.name}</span>
              </span>
              <span className="acc-x-arrow">
                <small>
                  {c.ccy} {fmt(Math.abs(e.amount))}
                </small>
                <ArrowRight size={18} strokeWidth={2} />
              </span>
              <span className="acc-x-acct acc-x-acct--cr">
                <small>Credit</small>
                <b>{credit.code}</b>
                <span>{credit.name}</span>
              </span>
            </div>
          </section>

          <dl className="acc-facts">
            <div>
              <dt>Day count</dt>
              <dd>{e.dayCount}</dd>
            </div>
            <div>
              <dt>Version</dt>
              <dd>v{e.version}</dd>
            </div>
            <div>
              <dt>Run</dt>
              <dd className="acc-mono">{e.runId}</dd>
            </div>
            <div>
              <dt>Customer</dt>
              <dd>{c.customer}</dd>
            </div>
          </dl>
        </div>
      )}
    </Drawer>
  );
}
