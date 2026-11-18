import { openPerson } from '../data/people.js';
import { setActivityOpen } from '../state/activityPanel.js';

// A person's name that opens their profile panel (activity, tasks, comments, calendar). A span, so it can sit inside
// buttons and clickable table rows without starting their own action.
export default function PersonLink({ name, className = '', children }) {
  if (!name) return children ?? null;
  const go = (e) => {
    e.stopPropagation();
    e.preventDefault();
    setActivityOpen(false);
    openPerson(name);
  };
  return (
    <span
      role="button"
      tabIndex={0}
      className={`person-link ${className}`}
      title={`View ${name}`}
      onClick={go}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && go(e)}
    >
      {children ?? name}
    </span>
  );
}
