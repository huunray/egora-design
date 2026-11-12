import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronDown, LayoutDashboard, LayoutGrid, Plus, SearchX } from 'lucide-react';
import Button from './Button.jsx';
import EmptyState from './EmptyState.jsx';
import SearchField from './SearchField.jsx';
import DashboardCanvas from './DashboardCards.jsx';
import { nameSummary } from './DashboardDialogs.jsx';
import { findTemplate, SCRATCH } from '../config/dashboardCards.js';
import { DASHBOARDS_BASE, dashboardsFor, dashboardsStore, useDashboards } from '../data/dashboards.js';
import { roleName, useSystemRoles } from '../data/systemRoles.js';
import { useCurrentRole, useIsAdmin } from '../state/currentRole.js';

/**
 * Home › Dashboard. A team (any role but Admin) has one dashboard — the one assigned to it — shown with its
 * name. Admin sees every dashboard and picks one from a searchable dropdown (there can be many).
 * Read-only: dashboards are created and edited in Configuration › Dashboards, by Admin.
 */
export default function HomeDashboards() {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const isAdmin = useIsAdmin();
  useSystemRoles();
  const list = dashboardsFor(useDashboards(), role);
  const [picked, setPicked] = useState(null);
  const current = list.find((d) => d.id === picked) ?? list[0];

  useEffect(() => {
    if (current) dashboardsStore.viewed(current.id);
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!current) {
    return (
      <div className="home-dash home-dash--empty">
        <EmptyState
          icon={LayoutDashboard}
          title={`No dashboard for ${roleName(role)} yet`}
          action={
            isAdmin && (
              <Button variant="soft" block={false} onClick={() => navigate(`${DASHBOARDS_BASE}/new`)}>
                <Plus size={16} />
                New Dashboard
              </Button>
            )
          }
        />
      </div>
    );
  }

  return (
    <div className="home-dash">
      <div className="home-dash__bar">
        {isAdmin && list.length > 1 ? <DashboardPicker list={list} current={current} onPick={setPicked} /> : <h2 className="home-dash__name">{current.name}</h2>}
        <span className="home-dash__meta">
          <LayoutGrid size={13} />
          {current.cards.length} cards
          {!isAdmin && <span className="home-dash__for">for {roleName(role)}</span>}
        </span>
      </div>
      <DashboardCanvas cards={current.cards} />
    </div>
  );
}

// the template's soft icon disc, small
function Disc({ d }) {
  const t = findTemplate(d.template);
  const custom = !t || t.id === SCRATCH.id;
  const Icon = custom ? LayoutGrid : t.icon;
  return (
    <span className={`home-pick__disc${custom ? ' is-custom' : ` hue-${t.hue}`}`} aria-hidden="true">
      <Icon size={14} />
    </span>
  );
}

// Admin's dashboard switch: a button with the current dashboard, opening a searchable list
function DashboardPicker({ list, current, onPick }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef(null);
  const q = query.trim().toLowerCase();
  const shown = list.filter((d) => !q || [d.name, ...d.teamIds.map(roleName)].some((v) => v.toLowerCase().includes(q)));

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (id) => {
    onPick(id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="home-pick" ref={ref}>
      <button type="button" className={`home-pick__trigger${open ? ' is-open' : ''}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <b>{current.name}</b>
        <ChevronDown size={16} className="home-pick__chev" />
      </button>
      {open && (
        <div className="home-pick__panel">
          <SearchField value={query} onChange={setQuery} placeholder="Search dashboards or teams…" className="home-pick__search" />
          <ul className="home-pick__list" role="listbox" aria-label="Dashboards">
            {shown.map((d) => {
              const on = d.id === current.id;
              return (
                <li key={d.id}>
                  <button type="button" role="option" aria-selected={on} className={`home-pick__option${on ? ' is-current' : ''}`} onClick={() => choose(d.id)}>
                    <Disc d={d} />
                    <span className="home-pick__text">
                      <b>{d.name}</b>
                      <small>
                        {nameSummary(d.teamIds.map(roleName), 2)} · {d.cards.length} cards
                      </small>
                    </span>
                    {on && <Check size={15} className="home-pick__check" />}
                  </button>
                </li>
              );
            })}
            {shown.length === 0 && (
              <li className="home-pick__none">
                <SearchX size={18} />
                No dashboards match “{query}”
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
