import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Hand, LayoutGrid, List, MoreVertical, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import Panel from './Panel.jsx';
import Button from './Button.jsx';
import IconButton from './IconButton.jsx';
import Menu from './Menu.jsx';
import DataTable from './DataTable.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import Modal from './Modal.jsx';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import Callout from './Callout.jsx';
import StatusPill from './StatusPill.jsx';
import EmptyState from './EmptyState.jsx';
import { useToast } from './Toast.jsx';
import { CHANNELS, PIPELINE_IDS, RUN_HISTORY, SCHEDULE_DEFAULTS, SCHEDULE_NEW, TIMEZONE, removeSchedule, resumeSchedule, scheduleEditPath, scheduleStatus, startLabel, suspendSchedule, useEod } from '../data/eodSetup.js';
import { formatDay, todayIso } from '../utils/format.js';

/* ---------- time helpers (shared with the schedule form page) ---------- */

export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const toHhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const roundUp = (min, step = 15) => Math.ceil(min / step) * step;
const isoPlus = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
const weekday = (d) => d.getDay() !== 0 && d.getDay() !== 6;

// typical duration of a pipeline: recent runs, or an estimate from its stages
export const typical = (pid, stages) => RUN_HISTORY[pid]?.avg ?? Math.round(stages * 5.5);

// when the run is expected to start (minutes after midnight): a set time, or after the run it follows
export function expectedStart(sched, schedules, pipelines) {
  if (sched.startOption === 'time') return toMin(sched.startTime);
  const prevId = sched.startOption === 'after_eom' ? 'EOM' : 'EOD';
  const prev = schedules.find((s) => s.pipelineId === prevId) ?? { pipelineId: prevId, ...SCHEDULE_DEFAULTS[prevId] };
  const prevStages = pipelines.find((p) => p.id === prevId)?.stages.length ?? 0;
  return expectedStart(prev, schedules, pipelines) + typical(prevId, prevStages);
}

function nextRun(pid) {
  const d = new Date();
  if (pid === 'EOD') {
    while (!weekday(d)) d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  }
  const lastBusiness = (y, m) => {
    const x = new Date(y, m + 1, 0);
    while (!weekday(x)) x.setDate(x.getDate() - 1);
    return x;
  };
  const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  let target = pid === 'EOM' ? lastBusiness(d.getFullYear(), d.getMonth()) : lastBusiness(d.getFullYear(), 11);
  if (iso(target) < todayIso()) target = pid === 'EOM' ? lastBusiness(d.getFullYear(), d.getMonth() + 1) : lastBusiness(d.getFullYear() + 1, 11);
  return iso(target);
}

export const channelText = (list) => CHANNELS.filter((c) => list.includes(c.value)).map((c) => c.label).join(', ');

function deadlineText(sched, schedules, pipelines) {
  if (sched.startOption === 'time') return `Deadline ${toHhmm(toMin(sched.startTime) + sched.cycle)}`;
  return `Deadline: ${sched.cycle} min after it starts · usually by ${toHhmm(roundUp(expectedStart(sched, schedules, pipelines) + sched.cycle))}`;
}

/* ---------- tab ---------- */

// grid or list, kept for the session (not across reloads)
let lastView = 'grid';

export default function EodSchedulesTab() {
  const { schedules, pipelines } = useEod();
  const toast = useToast();
  const navigate = useNavigate();
  const [view, setViewState] = useState(lastView);
  const [suspending, setSuspending] = useState(null);
  const [removing, setRemoving] = useState(null);
  const setView = (v) => {
    lastView = v;
    setViewState(v);
  };
  const unscheduled = pipelines.filter((p) => p.publishedAt && !schedules.some((s) => s.pipelineId === p.id));
  // one schedule per pipeline: a pipeline without one runs manually
  const manual = PIPELINE_IDS.filter((pid) => !schedules.some((s) => s.pipelineId === pid)).map((pid) => pipelines.find((p) => p.id === pid));
  const resume = (s) => {
    resumeSchedule(s.id);
    toast(`Automatic start resumed for ${s.pipelineId}.`);
  };
  const menuFor = (s) => {
    const suspended = scheduleStatus(s) === 'Suspended';
    return [
      { label: 'Edit', icon: Pencil, onClick: () => navigate(scheduleEditPath(s.id)) },
      suspended ? { label: 'Resume now', icon: Play, onClick: () => resume(s) } : { label: 'Suspend automatic start', icon: Pause, onClick: () => setSuspending(s) },
      { label: 'Remove schedule', icon: Trash2, danger: true, divider: true, onClick: () => setRemoving(s) },
    ];
  };

  const columns = [
    {
      key: 'name',
      header: 'Schedule',
      sortable: true,
      render: (s) => (
        <span className="eod-sched-name">
          <span className="eod-sched__icon">
            <CalendarClock size={15} />
          </span>
          <b>{s.name}</b>
        </span>
      ),
    },
    { key: 'pipelineId', header: 'Pipeline', sortable: true, render: (s) => <span className="code-link">{s.pipelineId}</span> },
    { key: 'runsOn', header: 'Runs', sortable: true, wrap: true },
    {
      key: 'start',
      header: 'Starts at',
      sortValue: (s) => startLabel(s),
      sortable: true,
      wrap: true,
      render: (s) => (
        <span className="eod-two-line eod-cell-narrow">
          {startLabel(s)}
          {s.notifyBeforeStart && (
            <small>
              Notifies {s.notifyLeadTime} min before · {channelText(s.notifyChannels)}
            </small>
          )}
        </span>
      ),
    },
    {
      key: 'cycle',
      header: 'Cycle time',
      sortable: true,
      wrap: true,
      render: (s) => (
        <span className="eod-two-line eod-cell-narrow">
          {s.cycle} min
          <small>{deadlineText(s, schedules, pipelines)}</small>
        </span>
      ),
    },
    {
      key: 'next',
      header: 'Next run',
      sortValue: (s) => (scheduleStatus(s) === 'Suspended' ? 'z' : nextRun(s.pipelineId)),
      sortable: true,
      render: (s) => (scheduleStatus(s) === 'Suspended' ? <span className="muted">Automatic start suspended</span> : <span className="num">{formatDay(nextRun(s.pipelineId))}</span>),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (s) => scheduleStatus(s),
      sortable: true,
      render: (s) => (
        <span className="eod-two-line">
          <StatusPill status={scheduleStatus(s)} />
          {scheduleStatus(s) === 'Suspended' && <small>until {formatDay(s.suspendedUntil)}</small>}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      width: 48,
      render: (s) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${s.name}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={menuFor(s)} />
        </span>
      ),
    },
  ];

  const manualText = (p) =>
    p.id === 'EOY' ? 'EOY runs manually. Start it from EOD Operations when year-end is ready.' : `${p.id} runs manually until it has a schedule. Start it from EOD Operations.`;
  const addFor = (p) => (
    <Button
      variant="soft"
      block={false}
      className="btn--sm"
      disabled={!p.publishedAt}
      title={p.publishedAt ? undefined : 'Publish this pipeline before scheduling it.'}
      onClick={() => navigate(`${SCHEDULE_NEW}?pipeline=${p.id}`)}
    >
      <Plus size={14} />
      Add schedule
    </Button>
  );

  return (
    <>
      <Panel
        title="Schedules"
        count={schedules.length}
        description="When each pipeline runs automatically. Each pipeline has at most one schedule."
        actions={
          <>
            <SegmentedControl
              label="View"
              value={view}
              onChange={setView}
              options={[
                { value: 'grid', label: 'Grid', icon: LayoutGrid },
                { value: 'list', label: 'List', icon: List },
              ]}
            />
            <Button block={false} disabled={unscheduled.length === 0} title={unscheduled.length === 0 ? 'Every published pipeline already has a schedule.' : undefined} onClick={() => navigate(SCHEDULE_NEW)}>
              <Plus size={16} />
              Add schedule
            </Button>
          </>
        }
      >
        {view === 'list' ? (
          <>
            <DataTable
              compact
              columns={columns}
              rows={schedules}
              pageSize={10}
              onRowClick={(s) => navigate(scheduleEditPath(s.id))}
              rowClass={(s) => (scheduleStatus(s) === 'Suspended' ? 'row-muted' : undefined)}
              empty={<EmptyState icon={CalendarClock} title="No schedules yet" description="Every pipeline runs manually until it has a schedule." />}
            />
            {manual.length > 0 && (
              <div className="eod-manual-list">
                {manual.map((p) => (
                  <div key={p.id} className="eod-manual-row">
                    <Hand size={15} />
                    <span>
                      <b>{p.id} · Manual only</b> — {manualText(p)}
                    </span>
                    {addFor(p)}
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
        <div className="eod-sched-grid">
          {schedules.map((s) => {
            const status = scheduleStatus(s);
            const suspended = status === 'Suspended';
            return (
              <article key={s.id} className={`eod-sched${suspended ? ' is-suspended' : ''}`}>
                <header>
                  <span className="eod-sched__icon">
                    <CalendarClock size={16} />
                  </span>
                  <b title={s.name}>{s.name}</b>
                  <StatusPill status={status} />
                </header>
                {suspended && <p className="eod-sched__until">Suspended until {formatDay(s.suspendedUntil)}</p>}
                <dl>
                  <div>
                    <dt>Runs</dt>
                    <dd>{s.runsOn}</dd>
                  </div>
                  <div>
                    <dt>Starts at</dt>
                    <dd>
                      {startLabel(s)}
                      {s.notifyBeforeStart && (
                        <small>
                          Notifies {s.notifyLeadTime} min before · {channelText(s.notifyChannels)}
                        </small>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Cycle time</dt>
                    <dd>
                      {s.cycle} min
                      <small>{deadlineText(s, schedules, pipelines)}</small>
                    </dd>
                  </div>
                  <div>
                    <dt>Time zone</dt>
                    <dd>{TIMEZONE}</dd>
                  </div>
                </dl>
                <footer>
                  <span className="eod-sched__next">{suspended ? 'Automatic start suspended' : `Next: ${formatDay(nextRun(s.pipelineId))}`}</span>
                  {suspended ? (
                    <Button variant="soft" block={false} className="btn--sm" onClick={() => resume(s)}>
                      <Play size={14} />
                      Resume now
                    </Button>
                  ) : (
                    <IconButton label="Suspend automatic start" variant="outline" className="icon-btn--sm" onClick={() => setSuspending(s)}>
                      <Pause size={15} />
                    </IconButton>
                  )}
                  <IconButton label={`Edit ${s.name}`} variant="outline" className="icon-btn--sm" onClick={() => navigate(scheduleEditPath(s.id))}>
                    <Pencil size={15} />
                  </IconButton>
                  <IconButton label={`Remove ${s.name}`} variant="outline" className="icon-btn--sm eod-danger-icon" onClick={() => setRemoving(s)}>
                    <Trash2 size={15} />
                  </IconButton>
                </footer>
              </article>
            );
          })}
          {manual.map((p) => (
            <article key={p.id} className="eod-sched eod-sched--manual">
              <EmptyState icon={Hand} title={p.id === 'EOY' ? 'EOY · Year-end · Manual only' : `${p.id} · Manual only`} description={manualText(p)} action={addFor(p)} />
            </article>
          ))}
        </div>
        )}
      </Panel>

      {suspending && <SuspendModal schedule={suspending} onClose={() => setSuspending(null)} />}
      <ConfirmDialog
        open={Boolean(removing)}
        title={removing ? `Remove ${removing.name}?` : ''}
        message={removing ? `${removing.pipelineId} won't start automatically any more. It can still be started manually from EOD Operations, and you can add a new schedule later.` : ''}
        confirmLabel="Remove schedule"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          removeSchedule(removing.id);
          toast(`Schedule removed for ${removing.pipelineId}.`);
          setRemoving(null);
        }}
      />
    </>
  );
}

/* ---------- suspend automatic start ---------- */

function SuspendModal({ schedule, onClose }) {
  const toast = useToast();
  const [until, setUntil] = useState('');
  const [reason, setReason] = useState('');
  const min = isoPlus(1);
  const max = isoPlus(7);
  const outOfRange = until && (until < min || until > max);
  const suspend = () => {
    suspendSchedule(schedule.id, until, reason.trim());
    toast(`Automatic start suspended until ${formatDay(until)}.`, { tone: 'warning' });
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Suspend automatic start"
      description={schedule.name}
      icon={Pause}
      tone="warning"
      size="md"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!until || outOfRange || !reason.trim()} onClick={suspend}>
            Suspend automatic start
          </Button>
        </>
      }
    >
      <div className="eod-form">
        <TextField label="Suspend until" type="date" required min={min} max={max} value={until} error={outOfRange ? `Must be within 7 days from today (max ${formatDay(max)}).` : undefined} onChange={(e) => setUntil(e.target.value)} />
        <TextAreaField label="Reason" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        <Callout tone="info">{schedule.pipelineId} won't start automatically. It can still be started manually from EOD Operations.</Callout>
      </div>
    </Modal>
  );
}
