import { Link } from 'react-router-dom';
import { limitPath } from '../config/limits.js';
import { fmtPct, usagePct, usageStatus } from '../data/limits.js';

// a limit's ID as a link to its page (rows stay clickable)
export const LimitIdLink = ({ id }) => (
  <Link to={limitPath(id)} className="limit-id" onClick={(e) => e.stopPropagation()}>
    {id}
  </Link>
);

// "91.24%" with a hairline bar: soft green, amber from the warning level, red over the limit level
export function UsageBar({ limit, pct = usagePct(limit), status = usageStatus(limit) }) {
  if (pct == null) return <span className="muted">—</span>;
  const tone = status === 'Breached' ? 'over' : status === 'Warning' ? 'warn' : 'ok';
  return (
    <span className={`limit-usage limit-usage--${tone}`}>
      <span className="limit-usage__track" aria-hidden="true">
        <span style={{ width: `${Math.min(100, Math.max(2, pct))}%` }} />
      </span>
      <b>{fmtPct(pct)}</b>
    </span>
  );
}
