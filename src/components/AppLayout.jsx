import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import PersonPanel from './PersonPanel.jsx';
import CategoryTabs from './CategoryTabs.jsx';
import { useAppVersion } from '../state/appVersion.js';
import { hasActivity, setActivityOpen, useActivityOpen } from '../state/activityPanel.js';
import { navigationFor } from '../config/navigation.js';
import '../styles/v11.css';
import '../styles/v2.css';
import './AppLayout.css';

const MOBILE_QUERY = '(max-width: 900px)';

export default function AppLayout() {
  const { pathname } = useLocation();
  const version = useAppVersion();
  // Sidebar always starts expanded; collapsing only lasts for the current session.
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // The group whose sub-menu is open as a second sidebar (the main sidebar folds to icons meanwhile)
  const [panelId, setPanelId] = useState(null);
  // closing the sub-menu folds it to a slim strip (it stays on screen so it can be opened again)
  const [panelMin, setPanelMin] = useState(false);

  useEffect(() => setMobileOpen(false), [pathname]);

  const closePanel = () => {
    setPanelId(null);
    setPanelMin(false);
    setCollapsed(false);
  };
  // clicking the open item again folds / unfolds its panel; another item switches the panel
  const openPanel = (id) => {
    if (id === null) return closePanel();
    if (id === panelId) return setPanelMin((m) => !m);
    setPanelId(id);
    setPanelMin(false);
  };

  // going to a page outside the open group (Home, Dashboard…) puts the main sidebar back
  useEffect(() => {
    if (!panelId) return;
    const group = navigationFor(version).find((i) => i.id === panelId);
    if (!group?.children?.some((c) => pathname.startsWith(c.match ?? c.to))) closePanel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  useEffect(() => closePanel(), [version]);

  // the Activity panel needs the room: opening it folds the sub-menu (or the main sidebar), closing puts it back
  const activityOpen = useActivityOpen();
  const beforeActivity = useRef(null);
  useEffect(() => {
    if (activityOpen) {
      beforeActivity.current = { collapsed, panelMin };
      if (panelId) setPanelMin(true);
      else setCollapsed(true);
    } else if (beforeActivity.current) {
      setCollapsed(beforeActivity.current.collapsed);
      setPanelMin(beforeActivity.current.panelMin);
      beforeActivity.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityOpen]);
  // a page with no activity (a list, a form) closes it
  useEffect(() => {
    const t = setTimeout(() => !hasActivity() && setActivityOpen(false), 0);
    return () => clearTimeout(t);
  }, [pathname]);

  const toggleSidebar = () => {
    if (window.matchMedia(MOBILE_QUERY).matches) setMobileOpen((o) => !o);
    else if (panelId) closePanel();
    else setCollapsed((c) => !c);
  };

  const isCollapsed = (collapsed || Boolean(panelId)) && !mobileOpen;

  return (
    <div className={`app${version === 'v2' ? ' app--v2' : ''}${version === 'v11' ? ' app--v11' : ''}${isCollapsed ? ' app--collapsed' : ''}${mobileOpen ? ' app--mobile-open' : ''}${panelId ? ' app--panel' : ''}${panelId && panelMin ? ' app--panel-min' : ''}`}>
      <Sidebar collapsed={isCollapsed} onToggle={toggleSidebar} panelId={panelId} onPanel={openPanel} panelMin={panelMin} onPanelMin={setPanelMin} />
      <div className="app__scrim" onClick={() => setMobileOpen(false)} />
      <div className="app__main">
        <Topbar onOpenMobileNav={() => setMobileOpen(true)} />
        <main className="app__content">
          <CategoryTabs />
          <Outlet />
          <PersonPanel />
        </main>
      </div>
    </div>
  );
}
