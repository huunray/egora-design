import { useLocation, useNavigate } from 'react-router-dom';
import Tabs from './Tabs.jsx';
import { STATIC_DATA_GROUPS } from '../config/staticData.js';
import { useAppVersion } from '../state/appVersion.js';

/**
 * Version 2 only: on a table's list page, a category with several tables shows all of them as one row of tabs
 * across the top, so every screen is a click away and the table itself sits right underneath.
 */
export default function CategoryTabs() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const version = useAppVersion();
  if (version !== 'v2') return null;

  const group = STATIC_DATA_GROUPS.find((g) => g.tables.some((t) => t.to === pathname));
  const tabs = group?.tables.filter((t) => !t.hidden) ?? [];
  if (tabs.length < 2) return null;
  const current = group.tables.find((t) => t.to === pathname);

  return (
    <div className="category-tabs">
      <Tabs
        label={`${group.label} screens`}
        value={current.slug}
        onChange={(slug) => navigate(group.tables.find((t) => t.slug === slug).to)}
        tabs={tabs.map((t) => ({ value: t.slug, label: t.label, icon: t.icon }))}
      />
    </div>
  );
}
