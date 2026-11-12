import { useSearchParams } from 'react-router-dom';
import { CalendarClock, Cpu, History, Layers, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Tabs from '../components/Tabs.jsx';
import EodPipelineTab from '../components/EodPipelineTab.jsx';
import EodProcessorsTab from '../components/EodProcessorsTab.jsx';
import EodSchedulesTab from '../components/EodSchedulesTab.jsx';
import EodChecksTab from '../components/EodChecksTab.jsx';
import EodHistoryTab from '../components/EodHistoryTab.jsx';
import { PIPELINE_IDS, useEod } from '../data/eodSetup.js';
import './EodSetupPages.css';

const TABS = ['pipeline', 'processors', 'schedules', 'checks', 'history'];

// Configuration › Processing Cycle Setup: what runs at end of day, in what order, when, and under what safety checks
export default function EodSetupPage() {
  const eod = useEod();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'pipeline';
  const pid = PIPELINE_IDS.includes(params.get('pipeline')) ? params.get('pipeline') : 'EOD';
  const go = (next) => setParams({ tab, pipeline: pid, ...next }, { replace: true });
  const pipeline = eod.pipelines.find((p) => p.id === pid);

  return (
    <div className="eod-page">
      <PageHeader
        title="Processing Cycle Setup"
      />

      <div className="eod-tabs">
        <Tabs
          label="Processing Cycle Setup"
          value={tab}
          onChange={(t) => go({ tab: t })}
          tabs={[
            { value: 'pipeline', label: 'Pipeline', icon: Layers, count: pipeline.stages.length },
            { value: 'processors', label: 'Processors', icon: Cpu, count: eod.processors.length },
            { value: 'schedules', label: 'Schedules', icon: CalendarClock, count: eod.schedules.length },
            { value: 'checks', label: 'Pre-run checks', icon: ShieldCheck, count: eod.checks.length },
            { value: 'history', label: 'Configuration history', icon: History, count: eod.history.length },
          ]}
        />
      </div>

      {tab === 'pipeline' && <EodPipelineTab key={pid} pid={pid} onPipeline={(id) => go({ pipeline: id })} onManageChecks={(id) => go({ tab: 'checks', pipeline: id })} />}
      {tab === 'processors' && <EodProcessorsTab />}
      {tab === 'schedules' && <EodSchedulesTab />}
      {tab === 'checks' && <EodChecksTab pid={pid} onPipeline={(id) => go({ pipeline: id })} />}
      {tab === 'history' && <EodHistoryTab />}
    </div>
  );
}
