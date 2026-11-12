import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Bell, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import SelectField from '../components/SelectField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import Callout from '../components/Callout.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useToast } from '../components/Toast.jsx';
import { expectedStart, toHhmm, typical } from '../components/EodSchedulesTab.jsx';
import { CHANNELS, CYCLE_TIMES, EOD_BASE, LEAD_TIMES, NOTIFY_ROLES, RUN_HISTORY, SCHEDULE_DEFAULTS, START_OPTIONS, saveSchedule, startLabel, useEod } from '../data/eodSetup.js';
import './EodSetupPages.css';

const BACK = `${EOD_BASE}?tab=schedules`;
const fromDefaults = (pid) => ({ ...SCHEDULE_DEFAULTS[pid], pipelineId: pid, notifyBeforeStart: true, notifyLeadTime: 30, notifyRoles: ['Trade Operations', 'EOD owner'], notifyChannels: ['in_app'] });

// Configuration › Processing Cycle Setup › Schedules: add a schedule for a published pipeline, or edit one
export default function EodScheduleFormPage() {
  const { id } = useParams();
  const { schedules, pipelines } = useEod();
  const schedule = id ? schedules.find((s) => s.id === id) : null;
  const available = pipelines.filter((p) => p.publishedAt && !schedules.some((s) => s.pipelineId === p.id));

  if (id && !schedule) {
    return (
      <div className="eod-page">
        <PageHeader title="Edit schedule" backTo={BACK} />
        <Panel>
          <EmptyState icon={SearchX} title="Schedule not found" description="Go back to Schedules to pick another." />
        </Panel>
      </div>
    );
  }
  if (!id && available.length === 0) {
    return (
      <div className="eod-page">
        <PageHeader title="New schedule" backTo={BACK} />
        <Panel>
          <EmptyState icon={SearchX} title="Every published pipeline already has a schedule" description="A pipeline must be published to be scheduled, and each pipeline has one schedule." />
        </Panel>
      </div>
    );
  }
  return <ScheduleForm key={id ?? 'new'} schedule={schedule} available={available} />;
}

function ScheduleForm({ schedule, available }) {
  const { schedules, pipelines } = useEod();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const { wide, toggle } = useWideLayout();
  const editing = Boolean(schedule);
  const preset = available.find((p) => p.id === params.get('pipeline'))?.id;
  const [form, setForm] = useState(() => (schedule ? { ...schedule } : fromDefaults(preset ?? available[0].id)));
  const [tried, setTried] = useState(false);
  const saveDraft = useFormDraft(form, setForm);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const pid = form.pipelineId;
  const p = pipelines.find((x) => x.id === pid);
  const startValue = form.startOption === 'time' ? `time:${form.startTime}` : form.startOption;
  const history = RUN_HISTORY[pid];
  const avg = typical(pid, p?.stages.length ?? 0);
  const buffer = form.cycle - avg;
  const start = expectedStart(form, schedules, pipelines);
  const deadline = start + form.cycle;
  const sla = SCHEDULE_DEFAULTS[pid].sla;
  // "starts at 19:00" or "starts after today's EOD completes"
  const startsPhrase = form.startOption === 'time' ? `starts at ${form.startTime}` : `starts ${startLabel(form).charAt(0).toLowerCase()}${startLabel(form).slice(1)}`;
  const errors = {
    roles: form.notifyRoles.length === 0 ? 'Choose at least one person to notify.' : undefined,
    channels: form.notifyChannels.length === 0 ? 'Choose at least one channel.' : undefined,
  };
  // the error values are undefined when fine, so check them rather than counting keys
  const ready = !errors.roles && !errors.channels;
  const flip = (key, v) => set({ [key]: form[key].includes(v) ? form[key].filter((x) => x !== v) : [...form[key], v] });
  const slow = history && form.cycle < history.avg;
  const tight = buffer >= 0 && buffer < 5;

  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (errors.roles || errors.channels) return;
    saveSchedule({ ...form, id: schedule?.id });
    toast(`Schedule saved for ${pid}.`);
    navigate(BACK);
  };

  return (
    <div className="eod-page">
      <PageHeader backTo={BACK} title={editing ? `Edit ${schedule.name}` : 'New schedule'} actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <FormButtons
            ready={ready}
            onCancel={() => navigate(BACK)}
            onDraft={() => {
              saveDraft();
              navigate(BACK);
            }}
          />
        }
      >
        <FormSection row={1} col={1} title="Pipeline" fold={false}>
          {editing ? (
            <SelectField label="Pipeline" value={pid} disabled options={[{ value: pid, label: `${p.name} (${p.stages.length} stages)` }]} />
          ) : (
            <SelectField label="Pipeline" required value={pid} options={available.map((x) => ({ value: x.id, label: `${x.name} (${x.stages.length} stages)` }))} onChange={(e) => setForm({ ...fromDefaults(e.target.value), notifyRoles: form.notifyRoles, notifyChannels: form.notifyChannels })} />
          )}
          <div className="field">
            <span className="field__label">Run frequency</span>
            <span className="field__input eod-static-input">{form.runsOn}</span>
          </div>
        </FormSection>

        <FormSection row={1} col={1} title="Timing" fold={false}>
          <SelectField
            label="Start time"
            required
            value={startValue}
            options={START_OPTIONS[pid]}
            onChange={(e) => {
              const v = e.target.value;
              set(v.startsWith('time:') ? { startOption: 'time', startTime: v.slice(5) } : { startOption: v });
            }}
          />
          <SelectField label="Estimated cycle time" required value={String(form.cycle)} options={CYCLE_TIMES.map((n) => ({ value: String(n), label: `${n} min` }))} onChange={(e) => set({ cycle: Number(e.target.value) })} />

          <div className="form-section__full eod-form">
            <Callout tone="info" title="Timing analysis">
              {history ? `Recent runs took ${history.min}–${history.max} min (average ${history.avg} min, last ${history.runs} runs).` : `No run history yet. Estimated duration: about ${avg} min, based on the stages.`}
            </Callout>
            {(slow || tight) && (
              <Callout tone="warning">
                <ul className="eod-bullets">
                  {slow && <li>Most recent runs took longer than this. {pid} will likely miss its deadline.</li>}
                  {tight && <li>Only {buffer} min of buffer on an average night.</li>}
                </ul>
              </Callout>
            )}
            <div className="eod-timeline" aria-label="Timeline">
              <div className="eod-timeline__point">
                <small>Start</small>
                <b>{toHhmm(start)}</b>
              </div>
              <div className="eod-timeline__bar">
                <span className="eod-timeline__run" style={{ width: `${Math.min(100, (avg / form.cycle) * 100)}%` }} />
                <small>{form.cycle}-minute window</small>
              </div>
              <div className="eod-timeline__point">
                <small>Expected deadline</small>
                <b>{toHhmm(deadline)}</b>
              </div>
              <p className="eod-timeline__note">
                Deadline {toHhmm(deadline)} · about {Math.max(0, buffer)} min of buffer
                <span className={`eod-buffer${buffer < 5 ? ' is-tight' : ''}`}>{buffer < 5 ? 'Tight buffer' : 'Sufficient buffer'}</span>
              </p>
              {form.cycle > sla && <p className="eod-timeline__sla">The deadline is later than the configured SLA ({sla} min).</p>}
            </div>
          </div>
        </FormSection>

        <FormSection row={1} col={2} title="Notifications" fold={false}>
          <div className="form-section__full">
            <ToggleField label={`Notify before ${pid} starts`} checked={form.notifyBeforeStart} onChange={(v) => set({ notifyBeforeStart: v })} />
          </div>
          {form.notifyBeforeStart && (
            <div className="form-section__full">
              <SelectField label="Notify before the start" value={String(form.notifyLeadTime)} options={LEAD_TIMES.map((n) => ({ value: String(n), label: `${n} min` }))} onChange={(e) => set({ notifyLeadTime: Number(e.target.value) })} />
            </div>
          )}
          <div className="form-section__full">
            <p className="eod-label">
              Who <span className="field__req">*</span>
            </p>
            <div className="eod-check-grid">
              {NOTIFY_ROLES.map((r) => (
                <label key={r} className="check">
                  <input type="checkbox" checked={form.notifyRoles.includes(r)} onChange={() => flip('notifyRoles', r)} />
                  <span>{r}</span>
                </label>
              ))}
            </div>
            {tried && errors.roles && <p className="field__error">{errors.roles}</p>}
          </div>
          <div className="form-section__full">
            <p className="eod-label">
              How <span className="field__req">*</span>
            </p>
            <div className="eod-check-grid">
              {CHANNELS.map((c) => (
                <label key={c.value} className="check">
                  <input type="checkbox" checked={form.notifyChannels.includes(c.value)} onChange={() => flip('notifyChannels', c.value)} />
                  <span>{c.label}</span>
                </label>
              ))}
            </div>
            {tried && errors.channels && <p className="field__error">{errors.channels}</p>}
          </div>
          {form.notifyBeforeStart && (
            <div className="form-section__full eod-preview">
              <Bell size={15} />
              <span>
                <b>
                  {pid} {startsPhrase} · pre-run checks passed
                </b>
                <small>
                  {pid} {startsPhrase} · 1 check failed · Review
                </small>
              </span>
            </div>
          )}
        </FormSection>
      </FormLayout>
    </div>
  );
}
