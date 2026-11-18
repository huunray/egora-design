import { useSearchParams } from 'react-router-dom';
import { Briefcase, LayoutDashboard } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import HomeDashboards from '../components/HomeDashboards.jsx';
import MyWork from '../components/MyWork.jsx';
import { CURRENT_USER } from '../data/mockData.js';
import './HomePage.css';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

const HOME_TABS = [
  { value: 'work', label: 'My Work', icon: Briefcase },
  { value: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
];

export default function HomePage() {
  const [params, setParams] = useSearchParams();
  const homeTab = params.get('tab') === 'dashboard' ? 'dashboard' : 'work';

  return (
    <div className="home">
      <PageHeader
        title={`${greeting()}, ${CURRENT_USER.firstName}`}
        subtitle="Here’s what’s happening across your treasury today."
        actions={
          <SegmentedControl label="Home view" size="sm" options={HOME_TABS} value={homeTab} onChange={(v) => setParams(v === 'dashboard' ? { tab: 'dashboard' } : {}, { replace: true })} />
        }
      />

      {homeTab === 'dashboard' ? <HomeDashboards /> : <MyWork />}
    </div>
  );
}
