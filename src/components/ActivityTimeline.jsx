import { ArrowRight, CheckCircle2, Pencil, PlusCircle, Power, Recycle, XCircle } from 'lucide-react';
import './ActivityTimeline.css';

/**
 * Vertical history list. items: [{ key, icon, title, time, by?, note?, changes?: [{ field, from, to }], tone? }]
 * tone colours the icon: neutral (default) | success | danger | warning
 */
export default function ActivityTimeline({ items }) {
  return (
    <ol className="timeline">
      {items.map(({ key, icon: Icon, title, time, by, note, changes, tone = 'neutral' }) => (
        <li key={key}>
          <span className={`timeline__icon timeline__icon--${tone}`}>
            <Icon size={14} />
          </span>
          <div className="timeline__body">
            <b>{title}</b>
            <small>
              {time}
              {by && ` · ${by}`}
            </small>
            {note && <p className="timeline__note">“{note}”</p>}
            {changes?.length > 0 && (
              <ul className="timeline__changes">
                {changes.map((c) => (
                  <li key={c.field}>
                    <span className="timeline__field">{c.field}</span>
                    <span className="timeline__from">{c.from}</span>
                    <ArrowRight size={12} />
                    <span className="timeline__to">{c.to}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

// Icon + colour for each kind of approval-store activity entry
const ACTIVITY_STYLE = [
  [/^Approved/, CheckCircle2, 'success'],
  [/^Rejected/, XCircle, 'danger'],
  [/^Deactivation/, Power, 'warning'],
  [/^Recycle/, Recycle, 'danger'],
  [/^Edited/, Pencil, 'neutral'],
  [/^Created/, PlusCircle, 'neutral'],
];

// Turns a record's `activity` (from an approval store) into timeline items.
export const toTimelineItems = (activity, formatTime) =>
  activity.map((a) => {
    const [, icon, tone] = ACTIVITY_STYLE.find(([re]) => re.test(a.action)) ?? [null, PlusCircle, 'neutral'];
    return { key: a.id, icon, tone, title: a.action, at: a.at, time: formatTime(a.at), by: a.by, note: a.note, changes: a.changes };
  });
