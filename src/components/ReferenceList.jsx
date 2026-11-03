import { Link } from 'react-router-dom';
import './ReferenceList.css';

/**
 * Lists the records that still use something (e.g. before a delete).
 * groups: [{ label, total, items: [string], to? }] — shows the first items and "+ N more".
 */
export default function ReferenceList({ groups }) {
  return (
    <div className="ref-list">
      {groups
        .filter((g) => g.total > 0)
        .map((g) => (
          <div key={g.label} className="ref-list__group">
            <p className="ref-list__label">
              {g.label}
              <span>{g.total}</span>
            </p>
            <ul>
              {g.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            {g.total > g.items.length &&
              (g.to ? (
                <Link to={g.to} className="ref-list__more">
                  + {g.total - g.items.length} more
                </Link>
              ) : (
                <span className="ref-list__more">+ {g.total - g.items.length} more</span>
              ))}
          </div>
        ))}
    </div>
  );
}
