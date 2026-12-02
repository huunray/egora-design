import { useCallback, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, Mail, ChartCandlestick, ChevronDown, LogOut, ShieldCheck, Menu as MenuIcon, Moon, Search, Settings, Sun, User } from 'lucide-react';
import IconButton from './IconButton.jsx';
import Menu from './Menu.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';
import MarketsDrawer from './MarketsDrawer.jsx';
import InAppDrawer from './InAppDrawer.jsx';
import GlobalSearch from './GlobalSearch.jsx';
import { ICON, ICON_SM } from '../config/icons.js';
import { CURRENT_USER } from '../data/mockData.js';
import { setTheme, useTheme } from '../state/theme.js';
import { setCurrentRole, useCurrentRole } from '../state/currentRole.js';
import { liveRoles, roleName, useSystemRoles } from '../data/systemRoles.js';
import { formatBusinessDate, initials } from '../utils/format.js';
import { useInboxUnread } from '../state/inbox.js';
import { useUnreadCount } from '../data/notifications/store.js';
import './Topbar.css';

export default function Topbar({ onOpenMobileNav }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const unread = useInboxUnread();
  const alerts = useUnreadCount(); // the user’s unread in-app messages
  const [inappOpen, setInappOpen] = useState(false);
  const [marketsOpen, setMarketsOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const closeSearch = useCallback(() => setSearching(false), []);
  const theme = useTheme();
  const role = useCurrentRole();
  useSystemRoles();

  return (
    <header className="topbar">
      <div className="topbar__bar">
        <IconButton label="Open menu" className="topbar__menu" onClick={onOpenMobileNav}>
          <MenuIcon {...ICON} />
        </IconButton>

        <Breadcrumbs />

        <div className="topbar__right">
          <span className="topbar__date" title="Business date">
            <CalendarDays {...ICON_SM} />
            <span className="topbar__date-label">Business date</span> <b>{formatBusinessDate()}</b>
          </span>

          {/* search everything in the app */}
          <IconButton label="Search" aria-haspopup="dialog" aria-expanded={searching} className={searching ? 'is-active' : undefined} onClick={() => setSearching(true)}>
            <Search {...ICON} />
          </IconButton>

          <IconButton
            label="Markets & rates"
            aria-expanded={marketsOpen}
            className={marketsOpen ? 'is-active' : undefined}
            onClick={() => setMarketsOpen(true)}
          >
            <ChartCandlestick {...ICON} />
          </IconButton>

          {/* the Inbox: mentions, tasks, approvals and messages for you (count = unread) */}
          <IconButton label={unread ? `Inbox, ${unread} unread` : 'Inbox'} className={`topbar__inbox${pathname === '/inbox' ? ' is-active' : ''}`} onClick={() => navigate('/inbox')}>
            <Mail {...ICON} />
            {unread > 0 && <span className="topbar__count">{unread > 99 ? '99+' : unread}</span>}
          </IconButton>

          {/* the user’s in-app messages (Notifications) */}
          <IconButton label={alerts ? `Messages, ${alerts} unread` : 'Messages'} className={`topbar__inbox${inappOpen ? ' is-active' : ''}`} onClick={() => setInappOpen(true)}>
            <Bell {...ICON} />
            {alerts > 0 && <span className="topbar__count">{alerts > 99 ? '99+' : alerts}</span>}
          </IconButton>

          <span className="topbar__divider" />

          <Menu
            label="Account menu"
            trigger={
              <span className="profile">
                <span className="profile__avatar">{initials(CURRENT_USER.name)}</span>
                <span className="profile__text">
                  <span className="profile__name">{CURRENT_USER.name}</span>
                  <span className="profile__role">{roleName(role)}</span>
                </span>
                <ChevronDown {...ICON_SM} className="profile__chevron" />
              </span>
            }
            items={[
              { label: 'My profile', icon: User },
              { label: 'Settings', icon: Settings },
              theme === 'dark'
                ? { label: 'Light theme', icon: Sun, onClick: () => setTheme('light') }
                : { label: 'Dark theme', icon: Moon, onClick: () => setTheme('dark') },
              { label: 'Roles', icon: ShieldCheck, children: liveRoles().map((r) => ({ label: r.name, checked: r.id === role, onClick: () => setCurrentRole(r.id) })) },
              { label: 'Sign out', icon: LogOut, danger: true, onClick: () => navigate('/login') },
            ]}
          />
        </div>
      </div>

      {searching && <GlobalSearch onClose={closeSearch} />}
      {inappOpen && <InAppDrawer onClose={() => setInappOpen(false)} />}
      <MarketsDrawer open={marketsOpen} onClose={() => setMarketsOpen(false)} />
    </header>
  );
}
