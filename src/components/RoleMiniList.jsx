import { useState } from 'react';
import SearchField from './SearchField.jsx';
import './RecordPicker.css';

/**
 * Left-hand list of system roles on a role-keyed view page (Book Authority, Workflow Authority).
 * `subtitle(role)` is the line under each name; `onPick(role)` opens one.
 */
export default function RoleMiniList({ roles, currentId, subtitle, onPick }) {
  const [q, setQ] = useState('');
  const s = q.trim().toLowerCase();
  const list = roles.filter((r) => !s || r.name.toLowerCase().includes(s));
  return (
    <aside className="country-mini" aria-label="System roles">
      <div className="country-mini__search">
        <SearchField value={q} onChange={setQ} placeholder="Search roles…" className="picker__search" />
      </div>
      <ul className="country-mini__list">
        {list.map((r) => {
          const current = r.id === currentId;
          return (
            <li key={r.id}>
              <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => !current && onPick(r)}>
                <span className="picker__title country-mini__name">
                  <span className="country-mini__name-text">{r.name}</span>
                </span>
                <span className="picker__subtitle">{subtitle(r)}</span>
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="country-mini__none">No roles match “{q}”.</li>}
      </ul>
    </aside>
  );
}
