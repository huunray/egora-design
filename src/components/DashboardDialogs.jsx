import { useMemo, useState } from 'react';
import { Check, SearchX, User, UserPlus, Users } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import SearchField from './SearchField.jsx';
import { CARD_CATEGORIES, CARD_TYPES } from '../config/dashboardCards.js';
import { liveRoles, roleName, useSystemRoles } from '../data/systemRoles.js';
import { fullName, liveUsers, useUsers } from '../data/users.js';
import { dashboardOfTeam, useDashboards } from '../data/dashboards.js';
import { CardPreview } from './DashboardCards.jsx';

/**
 * Add Card: categories on the left, the cards on the right. Click cards to pick them, then Add. A card that is
 * already on the dashboard can't be added again (it shows as "Added"). onAdd(types[]).
 */
export function AddCardDialog({ open, onClose, onAdd, existing = [] }) {
  return open ? <AddCard onClose={onClose} onAdd={onAdd} existing={existing} /> : null;
}

function AddCard({ onClose, onAdd, existing }) {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState([]);
  const on = new Set(existing);
  const q = query.trim().toLowerCase();
  const cards = CARD_TYPES.filter((c) => (q ? [c.name, c.description].some((v) => v.toLowerCase().includes(q)) : category === 'all' || c.category === category));
  const toggle = (type) => setPicked((p) => (p.includes(type) ? p.filter((x) => x !== type) : [...p, type]));
  const title = q ? 'Search results' : CARD_CATEGORIES.find((c) => c.id === category).label;

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title="Add Card"
      actions={
        <>
          <span className="add-card__picked">{picked.length > 0 && `${picked.length} selected`}</span>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!picked.length} onClick={() => onAdd(picked)}>
            {picked.length > 1 ? `Add ${picked.length} cards` : 'Add card'}
          </Button>
        </>
      }
    >
      <div className="add-card">
        <nav className="add-card__nav" aria-label="Card categories">
          {CARD_CATEGORIES.map((c) => {
            const Icon = c.icon;
            const count = c.id === 'all' ? CARD_TYPES.length : CARD_TYPES.filter((t) => t.category === c.id).length;
            return (
              <button key={c.id} type="button" className={`add-card__cat${!q && c.id === category ? ' is-current' : ''}`} onClick={() => (setCategory(c.id), setQuery(''))}>
                <span className={`add-card__cat-icon hue-${c.hue ?? 'slate'}`}>
                  <Icon size={14} />
                </span>
                <span>{c.label}</span>
                <small>{count}</small>
              </button>
            );
          })}
        </nav>
        <div className="add-card__main">
          <div className="add-card__top">
            <h3>{title}</h3>
            <SearchField value={query} onChange={setQuery} placeholder="Search cards…" className="add-card__search" />
          </div>
          {cards.length ? (
            <ul className="add-card__grid">
              {cards.map((c) => {
                const sel = picked.includes(c.type);
                const added = on.has(c.type);
                return (
                  <li key={c.type}>
                    <button type="button" className={`add-card__tile${sel ? ' is-picked' : ''}${added ? ' is-added' : ''}`} aria-pressed={sel} disabled={added} title={added ? 'Already on this dashboard' : undefined} onClick={() => toggle(c.type)}>
                      <span className="add-card__art">
                        <CardPreview kind={c.preview} hue={c.hue} />
                        {sel && (
                          <span className="add-card__tick">
                            <Check size={13} strokeWidth={3} />
                          </span>
                        )}
                      </span>
                      <span className="add-card__text">
                        <b>
                          {c.name}
                          {added && <span className="add-card__on">Added</span>}
                        </b>
                        <small>{c.description}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="add-card__none">
              <SearchX size={20} />
              No cards match “{query}”
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

/**
 * Assign: pick the teams (system roles) and/or the users who see the dashboard on Home › Dashboard. A team has
 * one dashboard, so a team that already has another is shown but can't be picked. onSave({ teamIds, userIds }).
 */
export function AssignDialog({ open, onClose, onSave, teamIds, userIds, dashboardId }) {
  return open ? <Assign onClose={onClose} onSave={onSave} teamIds={teamIds} userIds={userIds} dashboardId={dashboardId} /> : null;
}

function Assign({ onClose, onSave, teamIds: startTeams, userIds: startUsers, dashboardId }) {
  useSystemRoles();
  const dashboards = useDashboards();
  useUsers();
  const [tab, setTab] = useState('teams');
  const [query, setQuery] = useState('');
  const [teamIds, setTeamIds] = useState(startTeams);
  const [userIds, setUserIds] = useState(startUsers);
  const [error, setError] = useState(null);
  const roles = useMemo(() => liveRoles(), []);
  const users = useMemo(() => liveUsers(), []);
  const q = query.trim().toLowerCase();
  const rows =
    tab === 'teams'
      ? roles
          .filter((r) => !q || r.name.toLowerCase().includes(q))
          .map((r) => {
            const other = dashboardOfTeam(dashboards, r.id, dashboardId);
            return { id: r.id, name: r.name, sub: other ? `Has ${other.name}` : r.comment, taken: Boolean(other) };
          })
      : users.filter((u) => !q || [fullName(u), u.username].some((v) => v.toLowerCase().includes(q))).map((u) => ({ id: u.id, name: fullName(u), sub: u.roleIds.map(roleName).join(', ') }));
  const selected = tab === 'teams' ? teamIds : userIds;
  const setSelected = tab === 'teams' ? setTeamIds : setUserIds;
  const toggle = (id) => {
    setError(null);
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };
  const save = () => (teamIds.length || userIds.length ? onSave({ teamIds, userIds }) : setError('Choose at least one team or user.'));

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={UserPlus}
      title="Assign dashboard"
      actions={
        <>
          {error && <span className="assign__error">{error}</span>}
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={save}>
            Save assignment
          </Button>
        </>
      }
    >
      <div className="assign">
        <div className="assign__tabs" role="tablist" aria-label="Assign to">
          {[
            ['teams', 'Teams', Users, teamIds.length],
            ['users', 'Users', User, userIds.length],
          ].map(([id, label, Icon, n]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : undefined} onClick={() => (setTab(id), setQuery(''))}>
              <Icon size={15} />
              {label}
              {n > 0 && <span className="assign__count">{n}</span>}
            </button>
          ))}
        </div>
        <SearchField value={query} onChange={setQuery} placeholder={tab === 'teams' ? 'Search teams…' : 'Search users…'} />
        <ul className="assign__list">
          {rows.map((r) => {
            const on = selected.includes(r.id);
            return (
              <li key={r.id}>
                <button type="button" className={`assign__row${on ? ' is-on' : ''}${r.taken ? ' is-taken' : ''}`} aria-pressed={on} disabled={r.taken} title={r.taken ? 'This team already has a dashboard' : undefined} onClick={() => toggle(r.id)}>
                  <span className="assign__box">{on && <Check size={12} strokeWidth={3} />}</span>
                  <span className="assign__text">
                    <b>{r.name}</b>
                    {r.sub && <small>{r.sub}</small>}
                  </span>
                </button>
              </li>
            );
          })}
          {rows.length === 0 && <li className="assign__none">No matches</li>}
        </ul>
      </div>
    </Modal>
  );
}

// "Treasury Dealer, Trader +2" for a list of names
export const nameSummary = (names, max = 2) => (names.length ? `${names.slice(0, max).join(', ')}${names.length > max ? ` +${names.length - max}` : ''}` : '—');

