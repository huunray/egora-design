import { useLocation } from 'react-router-dom';
import { Construction } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { NAV_ROUTES } from '../config/navigation.js';
import './PlaceholderPage.css';

export default function PlaceholderPage() {
  const { pathname } = useLocation();
  const route = NAV_ROUTES.find((r) => r.to === pathname);
  const title = route?.label ?? 'Page';

  return (
    <div className="placeholder">
      <PageHeader title={title} />
      <Panel>
        <EmptyState
          icon={route?.icon ?? Construction}
          title={`${title} is on the way`}
          description="This module hasn’t been built yet. It will appear here once it’s ready."
        />
      </Panel>
    </div>
  );
}
