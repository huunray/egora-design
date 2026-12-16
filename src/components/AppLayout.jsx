import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import PersonPanel from './PersonPanel.jsx';
import CategoryTabs from './CategoryTabs.jsx';
import AutoFieldInfo from './AutoFieldInfo.jsx';
import { useAppVersion } from '../state/appVersion.js';
import { hasActivity, setActivityOpen, useActivityOpen } from '../state/activityPanel.js';
import { groupHolds, navigationFor } from '../config/navigation.js';
import '../styles/v11.css';
import '../styles/v2.css';
import './AppLayout.css';

const MOBILE_QUERY = '(max-width: 900px)';

export default function AppLayout() {
  const { pathname, search } = useLocation();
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

  // arriving in a module opens its menu, so it shows where you are; moving around inside it keeps it open; going to a
  // page outside it (Home, Dashboard…) puts the main sidebar back. Closing the menu yourself is kept until you leave.
  const lastGroup = useRef(null);
  useEffect(() => {
    const here = navigationFor(version).find((i) => i.children && groupHolds(i, pathname, search))?.id ?? null;
    if (here && here !== lastGroup.current) {
      setPanelId(here);
      setPanelMin(false);
    } else if (!here && panelId) closePanel();
    else if (here && panelId && panelId !== here) setPanelId(here);
    lastGroup.current = here;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search]);
  // switching the app version resets the menus (not on the first load, which opens the page's own menu)
  const firstVersion = useRef(version);
  useEffect(() => {
    if (version === firstVersion.current) return;
    firstVersion.current = version;
    closePanel();
    lastGroup.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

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
        <AutoFieldInfo />
      </div>
    </div>
  );
}
