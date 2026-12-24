import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Check, ChevronDown, ChevronRight, LogOut, Palette, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import Logo from './Logo.jsx';
import IconButton from './IconButton.jsx';
import { entryAt, entryHolds, navigationFor } from '../config/navigation.js';
import { useAppVersion } from '../state/appVersion.js';
import { ICON, ICON_SM } from '../config/icons.js';
import { useBankProfile } from '../data/bankProfile.js';
import useLeaveGuard from '../hooks/useLeaveGuard.jsx';
import './Sidebar.css';

// Sidebar looks: the normal white one, a dark purple one, and a grey one. The choice lasts for the current
// page load only — a reload always goes back to white.
const THEMES = [
  { id: 'light', label: 'White', swatch: '#ffffff' },
  { id: 'purple', label: 'Dark purple', swatch: '#3d2260' },
  { id: 'gray', label: 'Grey', swatch: '#e9e8ee' },
];

// earlier builds remembered the choice; clear it so nothing stale is left behind
try {
  window.localStorage.removeItem('egora.sidebarTheme');
} catch {
  /* storage unavailable — nothing to clear */
}

function useSidebarTheme() {
  return useState('light');
}

// Palette icon beside Sign out: hover (or focus) to pick a sidebar colour, click to step to the next one
function ThemeSwitch({ theme, onChange }) {
  const next = THEMES[(THEMES.findIndex((t) => t.id === theme) + 1) % THEMES.length];
  return (
    <div className="theme-switch">
      <button type="button" className="theme-switch__btn" aria-label="Switch sidebar colour" title="Switch sidebar colour" onClick={() => onChange(next.id)}>
        <Palette {...ICON} />
      </button>
      <div className="theme-switch__menu" role="menu" aria-label="Sidebar colour">
        <p>Sidebar colour</p>
        {THEMES.map((t) => (
          <button key={t.id} type="button" role="menuitemradio" aria-checked={t.id === theme} className={t.id === theme ? 'is-active' : undefined} onClick={() => onChange(t.id)}>
            <span className="theme-switch__swatch" style={{ background: t.swatch }} />
            {t.label}
            {t.id === theme && <Check size={14} />}
          </button>
        ))}
      </div>
    </div>
  );
}


// A parent item opens its sub-menu as a second panel beside the (then collapsed) main sidebar — no dropdowns
// a module's first page: its first entry, or the first page inside it when that entry has pages of its own
const firstPage = (item) => item.children[0]?.children?.[0]?.to ?? item.children[0]?.to;

function NavItem({ item, collapsed, panelOpen, onPanel, onGo }) {
  const { pathname, search } = useLocation();
  const Icon = item.icon;

  if (!item.children) {
    return (
      <li className="nav__item">
        <NavLink to={item.to} className={({ isActive }) => `nav__link${isActive ? ' is-active' : ''}`}>
          <Icon className="nav__icon" {...ICON} />
          <span className="nav__label">{item.label}</span>
        </NavLink>
        {collapsed && <span className="nav__tooltip">{item.label}</span>}
      </li>
    );
  }

  // the group holding the page on screen: a faint purple fill and the entry you are in (Configuration · Limits)
  const where = entryAt(item, pathname, search);
  const active = Boolean(where);

  return (
    <li className="nav__item">
      <button
        type="button"
        className={`nav__link${panelOpen ? ' is-open-parent' : active ? ' is-active-parent' : ''}`}
        aria-expanded={panelOpen}
        aria-haspopup="true"
        // another module opens on its first page straight away (16 Dec 2026); the module you are in folds / unfolds its menu
        onClick={() => (active || !firstPage(item) ? onPanel(item.id) : onGo(firstPage(item)))}
      >
        <Icon className="nav__icon" {...ICON} />
        <span className="nav__label">
          {item.label}
          {active && !panelOpen && !collapsed && <small className="nav__where">{where.label}</small>}
        </span>
        <ChevronRight className="nav__chevron" {...ICON_SM} />
      </button>
      {collapsed && <span className="nav__tooltip">{item.label}</span>}
    </li>
  );
}

function SubLink({ c, active, badge }) {
  return (
    <li>
      <NavLink to={c.to} title={c.label} className={`subpanel__link subpanel__link--sub${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined}>
        {c.label}
        {badge > 0 && <span className={`subpanel__badge${c.badgeTone ? ` subpanel__badge--${c.badgeTone}` : ""}`}>{badge}</span>}
      </NavLink>
    </li>
  );
}
// a sub-menu link with a live count (e.g. Business Rules › Approvals waiting)
function SubLinkBadge({ c, active }) {
  return <SubLink c={c} active={active} badge={c.useBadge()} />;
}

// the same count on a plain sub-menu link (Rates › Fixings, Exceptions)
function TopBadge({ useBadge }) {
  const n = useBadge();
  return n > 0 ? <span className="subpanel__badge">{n}</span> : null;
}

// A sub-menu entry with its own pages (Accounting, Settlement, Limits): a fold-out list. Only one is open at a time —
// the panel keeps which (see SubPanel), so opening another closes it
function SubGroup({ child, open, onToggle }) {
  const { pathname, search } = useLocation();
  const section = child.sectionAt(pathname, search);
  // the entry holding the page on screen is tinted as a whole (its name and its pages), so it reads as where you are
  return (
    <li className={`subpanel__item${section ? ' is-current' : ''}`}>
      <button type="button" className={`subpanel__link subpanel__group${section && !open ? ' is-active' : ''}`} aria-expanded={open} onClick={onToggle}>
        {child.label}
        <ChevronDown size={14} className="subpanel__chevron" />
      </button>
      {/* always there, so opening and closing can slide (the grid row grows from 0 to its height) */}
      <div className={`subpanel__fold${open ? ' is-open' : ''}`} inert={!open}>
        <ul className="subpanel__sublist">
          {child.children.map((c) => (c.useBadge ? <SubLinkBadge key={c.to} c={c} active={Boolean(section) && section?.tab === c.tab} /> : <SubLink key={c.to} c={c} active={Boolean(section) && section?.tab === c.tab} />))}
        </ul>
      </div>
    </li>
  );
}

// The second sidebar: the open group's pages, compact, a faint line under each entry, the entry you are in tinted
// lilac and the current page highlighted inside it
function SubPanel({ item, theme, minimized, onMin }) {
  const { pathname, search } = useLocation();
  // the one fold-out open: it starts as the one holding the page on screen, follows the page when it moves into another,
  // and opening a fold-out closes the one that was open (an accordion)
  const here = item.children.find((c) => c.children && c.sectionAt(pathname, search))?.to ?? null;
  const [openTo, setOpenTo] = useState(here);
  useEffect(() => {
    if (here) setOpenTo(here);
  }, [here]);
  return (
    <aside className={`subpanel subpanel--${theme}${minimized ? ' subpanel--min' : ''}`} aria-label={`${item.label} menu`}>
      <div className="subpanel__head">
        {minimized ? (
          <>
            <IconButton label={`Open ${item.label} menu`} className="subpanel__close" onClick={() => onMin(false)}>
              <PanelLeftOpen {...ICON} />
            </IconButton>
            <button type="button" className="subpanel__tab" onClick={() => onMin(false)} title={`Open ${item.label} menu`}>
              {item.label}
            </button>
          </>
        ) : (
          <>
            <h2 className="subpanel__title">{item.label}</h2>
            <IconButton label="Collapse menu" className="subpanel__close" onClick={() => onMin(true)}>
              <PanelLeftClose {...ICON} />
            </IconButton>
          </>
        )}
      </div>
      {!minimized && (
      <ul className="subpanel__list">
        {item.children.map((child) => {
          if (child.children) return <SubGroup key={child.to} child={child} open={openTo === child.to} onToggle={() => setOpenTo((o) => (o === child.to ? null : child.to))} />;
          const active = entryHolds(child, pathname, search);
          return (
            <li key={child.to} className={`subpanel__item${active ? ' is-current' : ''}`}>
              <NavLink to={child.to} className={`subpanel__link${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined}>
                {child.label}
                {child.useBadge && <TopBadge useBadge={child.useBadge} />}
              </NavLink>
            </li>
          );
        })}
      </ul>
      )}
    </aside>
  );
}

export default function Sidebar({ collapsed, onToggle, panelId, onPanel, panelMin, onPanelMin }) {
  const navigate = useNavigate();
  const { guard, dialog } = useLeaveGuard();
  const go = (to) => guard(() => navigate(to));
  const [theme, setTheme] = useSidebarTheme();
  const version = useAppVersion();
  const bank = useBankProfile();
  const nav = useMemo(() => navigationFor(version), [version]);
  const panelItem = nav.find((i) => i.id === panelId);

  return (
    <>
    <aside className={`sidebar sidebar--${theme}${collapsed ? ' sidebar--collapsed' : ''}`}>
      <div className="sidebar__brand">
        {collapsed ? (
          // Collapsed: the mark doubles as the expand button — hovering swaps it for the panel icon.
          <button type="button" className="sidebar__expand" aria-label="Expand sidebar" title="Expand sidebar" onClick={onToggle}>
            <Logo markOnly width={32} className="sidebar__expand-mark" color={theme === 'purple' ? '#ffffff' : undefined} />
            <PanelLeftOpen {...ICON} className="sidebar__expand-icon" />
          </button>
        ) : (
          <>
            <Link to="/home" aria-label="Egora home" className="sidebar__logo">
              <Logo width={116} color={theme === 'purple' ? '#ffffff' : undefined} />
            </Link>
            <IconButton label="Collapse sidebar" className="sidebar__collapse" onClick={onToggle}>
              <PanelLeftClose {...ICON} />
            </IconButton>
          </>
        )}
      </div>

      <nav className="sidebar__nav" aria-label="Main">
        <ul className="nav__list">
          {nav.map((item) => (
            <NavItem key={item.id} item={item} collapsed={collapsed} panelOpen={panelId === item.id} onPanel={onPanel} onGo={go} />
          ))}
        </ul>
      </nav>

      <div className="sidebar__footer">
        <div className="sidebar__actions">
          <ul className="nav__list">
            <li className="nav__item">
              <button type="button" className="nav__link nav__link--danger" onClick={() => navigate('/login')}>
                <LogOut className="nav__icon" {...ICON} />
                <span className="nav__label">Sign out</span>
              </button>
              {collapsed && <span className="nav__tooltip">Sign out</span>}
            </li>
          </ul>
          {!collapsed && <ThemeSwitch theme={theme} onChange={setTheme} />}
        </div>

        <div className="tenant" title={`${bank.name} ${bank.type}`}>
          {bank.logo ? <img className="tenant__mark tenant__logo" src={bank.logo} alt="" /> : <span className="tenant__mark">{(bank.name[0] ?? '?').toUpperCase()}</span>}
          <span className="tenant__text">
            <span className="tenant__name">{bank.name}</span>
            <span className="tenant__type">{bank.type}</span>
          </span>
        </div>
      </div>
    </aside>
    {panelItem && <SubPanel key={panelItem.id} item={panelItem} theme={theme} minimized={panelMin} onMin={onPanelMin} />}
    {dialog}
    </>
  );
}
