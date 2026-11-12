import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Tabs from '../components/Tabs.jsx';
import { SetListTab } from '../components/SetShared.jsx';
import { TransferWorkbenchTab } from '../components/TransferWorkbench.jsx';
import { AGENTS, CONTROL_VIEWS, MESSAGES, METHODS, NETTING, SSIS } from '../config/settlementEntities.jsx';
import { settlementSectionAt } from '../config/navigation.js';
import './AccountingPages.css';
import './SettlementPages.css';

const LISTS = { ssi: SSIS, agents: AGENTS, methods: METHODS, messages: MESSAGES, netting: NETTING };

// Settlement Controls: Cut-off Times, Limits and Four-Eye Thresholds as three tabs (?view=)
function ControlsTab() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const view = CONTROL_VIEWS.find((v) => v.view === params.get('view')) ?? CONTROL_VIEWS[0];
  return (
    <SetListTab
      key={view.view}
      entity={{ ...view, title: 'Settlement Controls' }}
      toolbarExtra={
        <div className="set-subtabs">
          <Tabs label="Settlement Controls" value={view.view} onChange={(v) => navigate(`?tab=controls&view=${v}`, { replace: true })} tabs={CONTROL_VIEWS.map((v) => ({ value: v.view, label: v.title, icon: v.icon }))} />
        </div>
      }
    />
  );
}

// Configuration › Settlement: each section is picked from the Settlement sub-menu in the sidebar (?tab=)
export default function SettlementPage() {
  const { pathname, search } = useLocation();
  const { tab } = settlementSectionAt(pathname, search);
  return (
    <div className="acc-page set-page">
      {LISTS[tab] && <SetListTab key={tab} entity={LISTS[tab]} />}
      {tab === 'transfers' && <TransferWorkbenchTab />}
      {tab === 'controls' && <ControlsTab />}
    </div>
  );
}
