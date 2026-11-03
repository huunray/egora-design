import { Link } from 'react-router-dom';
import Panel from './Panel.jsx';
import './UsedByList.css';

/**
 * "Used by" card: how many records reference this one. items: [{ label, count, icon, to?, onClick? }]
 * Each row links to (or opens) the referencing records.
 */
export default function UsedByList({ items, description = 'Records that reference this one.' }) {
  return (
    <Panel title="Used by" description={description}>
      <ul className="used-by">
        {items.map(({ label, count, icon: Icon, to, onClick }) => {
          const content = (
            <>
              <span className="used-by__icon">
                <Icon size={16} />
              </span>
              <span className="used-by__label">{label}</span>
              <span className="used-by__count">{count}</span>
            </>
          );
          return (
            <li key={label}>
              {onClick ? (
                <button type="button" className="used-by__row" onClick={onClick}>
                  {content}
                </button>
              ) : (
                <Link to={to} className="used-by__row">
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
