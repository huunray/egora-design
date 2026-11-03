import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Cpu, Pencil, PlusCircle } from 'lucide-react';
import { utcDay, utcTime } from '../data/auditTrail.js';
import './AuditActivity.css';

const KINDS = ['Created', 'Updated', 'System'];
const STYLE = {
  Created: { icon: PlusCircle, tone: 'success' },
  Updated: { icon: Pencil, tone: 'neutral' },
  System: { icon: Cpu, tone: 'warning' },
};

// one line saying what happened — only from what was recorded, nothing invented
function summaryOf(r) {
  if (r.kind === 'Created') return 'Record created';
  const by = r.kind === 'System' ? ' by the system' : '';
  if (!r.oldValue && !r.newValue) return `${r.field} changed${by} — the old and new values were not captured`;
  if (!r.oldValue) return `${r.field} set${by}`;
  if (!r.newValue) return `${r.field} cleared${by}`;
  return `${r.field} changed${by}`;
}

const empty = <i className="audit-activity__none">empty</i>;

/**
 * Everything that happened to one audited object, newest first, grouped by UTC day on one continuous rail.
 * items: audit rows ({ id, kind, field, user, oldValue, newValue, at }); currentId: the change being viewed
 * (marked "This change"); linkTo(id): the page of any other change.
 */
export default function AuditActivity({ items, currentId, linkTo }) {
  const [kind, setKind] = useState('All');

  const counts = useMemo(() => Object.fromEntries(KINDS.map((k) => [k, items.filter((r) => r.kind === k).length])), [items]);

  const days = useMemo(() => {
    const list = [...items].filter((r) => kind === 'All' || r.kind === kind).sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
    const out = [];
    for (const r of list) {
      const day = utcDay(r.at);
      if (out[out.length - 1]?.day !== day) out.push({ day, rows: [] });
      out[out.length - 1].rows.push(r);
    }
    return out;
  }, [items, kind]);

  return (
    <div className="audit-activity">
      <div className="audit-activity__filter" role="group" aria-label="Show changes">
        {['All', ...KINDS].map((k) => (
          <button key={k} type="button" className={k === kind ? 'is-active' : undefined} aria-pressed={k === kind} onClick={() => setKind(k)}>
            {k}
            <span className="audit-activity__count">{k === 'All' ? items.length : counts[k]}</span>
          </button>
        ))}
      </div>

      {days.length === 0 ? (
        <p className="audit-activity__empty">No {kind.toLowerCase()} changes recorded for this object.</p>
      ) : (
        <ol className="audit-activity__rail">
          {days.map(({ day, rows }) => (
            <li key={day} className="audit-activity__day">
              <span className="audit-activity__chip">{day} UTC</span>
              <ol className="audit-activity__events">
                {rows.map((r) => {
                  const { icon: Icon, tone } = STYLE[r.kind] ?? STYLE.Updated;
                  const current = r.id === currentId;
                  return (
                    <li key={r.id} className={`audit-activity__event${current ? ' is-current' : ''}`}>
                      <span className={`audit-activity__dot audit-activity__dot--${tone}`}>
                        <Icon size={13} />
                      </span>
                      <div className="audit-activity__card">
                        <div className="audit-activity__head">
                          <span className="audit-activity__who">
                            <b>{r.user}</b>
                            {r.kind !== 'Created' && <span className="audit-activity__field">({r.field})</span>}
                          </span>
                          <span className="audit-activity__meta">
                            <time dateTime={r.at}>{utcTime(r.at)}</time>
                            {current ? (
                              <span className="audit-activity__this">This change</span>
                            ) : (
                              <Link to={linkTo(r.id)} className="audit-activity__view">
                                View
                              </Link>
                            )}
                          </span>
                        </div>
                        <p className="audit-activity__summary">{summaryOf(r)}</p>
                        {(r.oldValue || r.newValue) && (
                          <p className="audit-activity__change">
                            {r.oldValue ? <del>{r.oldValue}</del> : empty}
                            <ArrowRight size={12} />
                            {r.newValue ? <b>{r.newValue}</b> : empty}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
