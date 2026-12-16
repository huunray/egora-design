import { useNavigate } from 'react-router-dom';
import PageHeader from './PageHeader.jsx';
import Tabs from './Tabs.jsx';
import { STATIC_DATA_GROUPS } from '../config/staticData.js';
import { useAppVersion } from '../state/appVersion.js';
import './GroupSection.css';
import '../pages/CurrencyPages.css';

/**
 * List-page frame for a multi-screen Static Data category: page header plus tabs across the top so users
 * can switch between its sections without going back (and a second row when a section groups several
 * screens). `group` is the category slug. Every screen of the category is one row of tabs; Version 2 shows that row in the shared bar at the top instead.
 */
export default function GroupSection({ group, table, title, subtitle, actions, children }) {
  const navigate = useNavigate();
  const version = useAppVersion();
  const g = STATIC_DATA_GROUPS.find((x) => x.slug === group);
  const current = g.tables.find((t) => t.slug === table);
  const tabs = g.tables.filter((t) => !t.hidden); // a hidden table keeps its page but gets no tab

  return (
    <div className="section-page">
      <PageHeader title={title ?? current.label} subtitle={subtitle ?? current.description} actions={actions} />
      {version !== 'v2' && tabs.length > 1 && (
        <div className="section-tabs">
          <Tabs label="Screens" value={table} onChange={(slug) => navigate(g.tables.find((t) => t.slug === slug).to)} tabs={tabs.map((t) => ({ value: t.slug, label: t.label, icon: t.icon }))} />
        </div>
      )}
      {children}
    </div>
  );
}
