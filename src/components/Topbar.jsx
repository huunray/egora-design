import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, ChartCandlestick, ChevronDown, Layers, LogOut, Menu as MenuIcon, Moon, Settings, Sun, User } from 'lucide-react';
import IconButton from './IconButton.jsx';
import Menu from './Menu.jsx';
import Breadcrumbs from './Breadcrumbs.jsx';
import MarketsDrawer from './MarketsDrawer.jsx';
import { ICON, ICON_SM } from '../config/icons.js';
import { CURRENT_USER } from '../data/mockData.js';
import { VERSIONS, setAppVersion, useAppVersion } from '../state/appVersion.js';
import { setTheme, useTheme } from '../state/theme.js';
import { formatBusinessDate, initials } from '../utils/format.js';
import './Topbar.css';

export default function Topbar({ onOpenMobileNav }) {
  const navigate = useNavigate();
  const [marketsOpen, setMarketsOpen] = useState(false);
  const version = useAppVersion();
  const theme = useTheme();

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

          <IconButton
            label="Markets & rates"
            aria-expanded={marketsOpen}
            className={marketsOpen ? 'is-active' : undefined}
            onClick={() => setMarketsOpen(true)}
          >
            <ChartCandlestick {...ICON} />
          </IconButton>

          <IconButton label="Notifications" dot>
            <Bell {...ICON} />
          </IconButton>

          <span className="topbar__divider" />

          <Menu
            label="Account menu"
            trigger={
              <span className="profile">
                <span className="profile__avatar">{initials(CURRENT_USER.name)}</span>
                <span className="profile__text">
                  <span className="profile__name">{CURRENT_USER.name}</span>
                  <span className="profile__role">{CURRENT_USER.role}</span>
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
              { label: 'Versions', icon: Layers, children: VERSIONS.map((v) => ({ label: v.label, checked: v.id === version, onClick: () => setAppVersion(v.id) })) },
              { label: 'Sign out', icon: LogOut, danger: true, onClick: () => navigate('/login') },
            ]}
          />
        </div>
      </div>

      <MarketsDrawer open={marketsOpen} onClose={() => setMarketsOpen(false)} />
    </header>
  );
}
