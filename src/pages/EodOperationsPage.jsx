import { useSearchParams } from 'react-router-dom';
import { Activity, AlertOctagon, CalendarCheck2, History, MonitorCog, RotateCcw } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Tabs from '../components/Tabs.jsx';
import FilterSelect from '../components/FilterSelect.jsx';
import Button from '../components/Button.jsx';
import { useToast } from '../components/Toast.jsx';
import EodOpsLive from '../components/EodOpsLive.jsx';
import EodOpsExceptions from '../components/EodOpsExceptions.jsx';
import EodOpsPeriodClose from '../components/EodOpsPeriodClose.jsx';
import EodOpsHistory from '../components/EodOpsHistory.jsx';
import EodOpsDiagnostics from '../components/EodOpsDiagnostics.jsx';
import { SCENARIOS, isIT, isOpen, phaseOf, resetRun, setNeedsApproval, setScenario, useOps } from '../data/eodOps.js';
import '../components/PullAccountModal.css';
import './EodSetupPages.css';
import './EodOperationsPages.css';

const TABS = ['live', 'exceptions', 'period', 'history', 'diagnostics'];

// the switch from ToggleField without its bordered row
function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`toggle${checked ? ' is-on' : ''}`} onClick={() => onChange(!checked)}>
      <span className="toggle__knob" />
    </button>
  );
}

// Operation › Processing Cycle: run, watch, fix and close the end-of-day batch, and review what happened
export default function EodOperationsPage() {
  const ops = useOps();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const it = isIT(ops.role);
  let tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'live';
  if (tab === 'diagnostics' && !it) tab = 'live';
  const go = (t, extra = {}) => setParams({ tab: t, ...extra }, { replace: true });
  const phase = phaseOf(ops);
  const openCount = ops.exceptions.filter(isOpen).length;

  return (
    <div className="eod-page ops-page">
      <PageHeader
        title="Processing Cycle"
      />

      <div className="ops-demo" aria-label="Demo controls">
        <span className="ops-demo__label">Demo</span>
        <FilterSelect label="Scenario" allLabel={null} value={ops.demo.scenario} options={SCENARIOS} onChange={setScenario} />
        <label className="ops-demo__switch">
          <Switch checked={ops.demo.needsApproval} onChange={setNeedsApproval} label="Rerun needs second-person approval" />
          Rerun needs approval
        </label>
        <Button
          variant="neutral"
          block={false}
          className="btn--sm"
          disabled={phase === 'PRE_RUN'}
          onClick={() => {
            resetRun();
            toast("Tonight's run was reset.");
          }}
        >
          <RotateCcw size={14} />
          Reset run
        </Button>
      </div>

      <div className="eod-tabs">
        <Tabs
          label="Processing Cycle"
          value={tab}
          onChange={(t) => go(t)}
          tabs={[
            { value: 'live', label: 'Live Operation', icon: Activity, count: phase === 'PRE_RUN' || phase === 'COMPLETED' ? undefined : 'Live' },
            { value: 'exceptions', label: 'Exception & Recovery', icon: AlertOctagon, count: openCount, error: openCount > 0 },
            { value: 'period', label: 'Period Close', icon: CalendarCheck2, count: 'EOM / EOY' },
            { value: 'history', label: 'History & Audit', icon: History, count: 'Audit log' },
            ...(it ? [{ value: 'diagnostics', label: 'System Diagnostics', icon: MonitorCog, count: 'IT & Support' }] : []),
          ]}
        />
      </div>

      {tab === 'live' && <EodOpsLive onExceptions={() => go('exceptions', { book: 'Book X FX Trading' })} onHistory={() => go('history')} onDiagnostics={() => go('diagnostics')} />}
      {tab === 'exceptions' && <EodOpsExceptions key={params.get('book') ?? 'all'} book={params.get('book') ?? undefined} />}
      {tab === 'period' && <EodOpsPeriodClose onExceptions={(book) => go('exceptions', { book })} onLive={() => go('live')} />}
      {tab === 'history' && <EodOpsHistory />}
      {tab === 'diagnostics' && <EodOpsDiagnostics onLive={() => go('live')} />}
    </div>
  );
}
