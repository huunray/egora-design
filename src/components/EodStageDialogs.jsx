import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRightLeft, Check, Cpu, GitBranch, Layers, ListChecks, Pencil, Plus, Rocket } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import SelectField from './SelectField.jsx';
import ToggleField from './ToggleField.jsx';
import Checkbox from './Checkbox.jsx';
import Callout from './Callout.jsx';
import SearchField from './SearchField.jsx';
import StatusPill from './StatusPill.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import EmptyState from './EmptyState.jsx';
import { useToast } from './Toast.jsx';
import {
  CONDITIONS,
  MAX_RETRIES,
  MODE_LABEL,
  addStage,
  assignProcessors,
  depFor,
  editStage,
  getProcessor,
  moveConflicts,
  moveStage,
  saveDependencies,
  saveProcessorInStage,
  stageNumber,
  usedInLabel,
  useEod,
} from '../data/eodSetup.js';

export const MODE_OPTIONS = [
  { value: 'Sequential', label: 'Linear' },
  { value: 'Parallel', label: 'Parallel' },
];
const footer = (onClose, primary) => (
  <>
    <Button variant="neutral" block={false} onClick={onClose}>
      Cancel
    </Button>
    {primary}
  </>
);

/* ---------- Add Stage ---------- */

export function AddStageModal({ pipeline, onClose }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [touched, setTouched] = useState(false);
  const error = touched && !name.trim() ? 'Stage name is required.' : undefined;
  const submit = () => {
    setTouched(true);
    if (!name.trim()) return;
    addStage(pipeline.id, name, desc);
    toast(`Stage '${name.trim()}' added to pipeline sequence.`);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Add Stage"
      description={`Stage ${stageNumber(pipeline.stages.length)} will be added at the end of the pipeline.`}
      icon={Plus}
      size="md"
      actions={footer(
        onClose,
        <Button block={false} disabled={!name.trim()} onClick={submit}>
          Add Stage
        </Button>
      )}
    >
      <div className="eod-form">
        <TextField label="Stage Name" required value={name} placeholder="Use a clear business-facing name" error={error} onBlur={() => setTouched(true)} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
        <TextAreaField label="Stage Description" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} />
      </div>
    </Modal>
  );
}

/* ---------- Edit stage details ---------- */

export function EditStageModal({ pipeline, stage, index, onClose }) {
  const toast = useToast();
  const [name, setName] = useState(stage.name);
  const [desc, setDesc] = useState(stage.description ?? '');
  const [active, setActive] = useState(stage.status !== 'Inactive');
  const error = !name.trim() ? 'Stage name is required.' : undefined;
  const save = () => {
    if (error) return;
    editStage(pipeline.id, stage.id, { name, description: desc, active });
    toast(`Stage ${stageNumber(index)} (${name.trim()}) updated.`);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Edit stage details"
      description={`Stage ${stageNumber(index)} · ${pipeline.id} pipeline`}
      icon={Pencil}
      size="md"
      actions={footer(
        onClose,
        <Button block={false} disabled={Boolean(error)} onClick={save}>
          Save Changes
        </Button>
      )}
    >
      <div className="eod-form">
        <TextField label="Stage Name" required value={name} error={error} onChange={(e) => setName(e.target.value)} />
        <TextAreaField label="Stage Description" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} />
        <div>
          <p className="eod-label">Operational status</p>
          <ToggleField label={active ? 'Active — included in pipeline validation and execution' : 'Deactivated — skipped during EOD pipeline runs'} checked={active} onChange={setActive} />
        </div>
      </div>
    </Modal>
  );
}

/* ---------- Move to… ---------- */

export function MoveStageModal({ pipeline, index, onClose }) {
  const toast = useToast();
  const [to, setTo] = useState(index);
  const conflicts = to === index ? [] : moveConflicts(pipeline, index, to);
  const move = () => {
    const r = moveStage(pipeline.id, index, to);
    if (r.ok) {
      toast('Pipeline execution sequence updated.');
      onClose();
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Move Stage ${stageNumber(index)}`}
      description={pipeline.stages[index].name}
      icon={ArrowRightLeft}
      size="md"
      actions={footer(
        onClose,
        <Button block={false} disabled={to === index || conflicts.length > 0} onClick={move}>
          Move Stage
        </Button>
      )}
    >
      <div className="eod-positions" role="radiogroup" aria-label="New position">
        {pipeline.stages.map((s, i) => (
          <button key={s.id} type="button" role="radio" aria-checked={to === i} className={`eod-position${to === i ? ' is-selected' : ''}`} onClick={() => setTo(i)}>
            <span className="eod-num">{stageNumber(i)}</span>
            <span className="eod-position__name">{i === index ? s.name : `Position ${stageNumber(i)}`}</span>
            {i === index && <span className="eod-tag">Current</span>}
          </button>
        ))}
      </div>
      {conflicts.length > 0 && (
        <Callout tone="danger" title="Dependency Sequence Conflict Detected">
          <ul className="eod-bullets">
            {conflicts.map((c) => (
              <li key={`${c.targetId}-${c.preId}`}>
                {c.target.name} waits for {c.pre.name}, so it can't move above it.
              </li>
            ))}
          </ul>
        </Callout>
      )}
    </Modal>
  );
}

/* ---------- Assign processors (multi-select) ---------- */

const words = (s) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3 && !['stage', 'processing', 'with', 'data'].includes(w));

export function AssignProcessorsModal({ pipeline, stage, index, onClose }) {
  const { processors, pipelines } = useEod();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(() => new Set());
  const [showInStage, setShowInStage] = useState(false);
  const theme = words(stage.name);

  const available = useMemo(() => {
    const list = processors.filter((p) => p.status === 'Active' && !stage.processorIds.includes(p.id));
    const score = (p) => (words(`${p.displayName} ${p.description}`).some((w) => theme.some((t) => w.startsWith(t.slice(0, 5)))) ? 1 : 0);
    return list.map((p) => ({ ...p, suggested: score(p) === 1 })).sort((a, b) => b.suggested - a.suggested || a.displayName.localeCompare(b.displayName));
  }, [processors, stage.processorIds]); // eslint-disable-line react-hooks/exhaustive-deps
  const needle = q.trim().toLowerCase();
  const shown = available.filter((p) => !needle || [p.displayName, p.description, p.technicalName].some((t) => t.toLowerCase().includes(needle)));
  const inStage = stage.processorIds.map(getProcessor).filter(Boolean);

  const toggle = (id) =>
    setPicked((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const assign = () => {
    const ids = available.filter((p) => picked.has(p.id)).map((p) => p.id);
    assignProcessors(pipeline.id, stage.id, ids);
    toast(ids.length === 1 ? `Assigned '${getProcessor(ids[0]).displayName}' to Stage ${stageNumber(index)} (${MODE_LABEL[stage.executionMode]} mode).` : `Assigned ${ids.length} processors to Stage ${stageNumber(index)} (${MODE_LABEL[stage.executionMode]} mode).`);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Assign processors"
      description={`Stage ${stageNumber(index)} · ${stage.name}`}
      icon={ListChecks}
      size="lg"
      actions={
        <>
          <span className="eod-modal-count">{picked.size} selected</span>
          {footer(
            onClose,
            <Button block={false} disabled={picked.size === 0} onClick={assign}>
              Assign {picked.size} processor{picked.size === 1 ? '' : 's'}
            </Button>
          )}
        </>
      }
    >
      <SearchField className="eod-modal-search" value={q} onChange={setQ} placeholder="Search by name, description or technical name…" />
      {inStage.length > 0 && (
        <p className="eod-muted-line">
          {inStage.length} processor{inStage.length === 1 ? ' is' : 's are'} already configured in this stage.{' '}
          <button type="button" className="eod-link" onClick={() => setShowInStage((v) => !v)}>
            {showInStage ? 'Hide' : 'Show'}
          </button>
        </p>
      )}
      {showInStage && (
        <ul className="eod-chips">
          {inStage.map((p) => (
            <li key={p.id}>{p.displayName}</li>
          ))}
        </ul>
      )}
      <div className="eod-picklist">
        {available.length === 0 ? (
          <EmptyState icon={Cpu} title="All processors are assigned" description="Remove one from another stage to use it here." />
        ) : shown.length === 0 ? (
          <EmptyState icon={Cpu} title="No available processors match" description={`No available processors match '${q}'.`} />
        ) : (
          shown.map((p) => (
            <label key={p.id} className={`eod-pick${picked.has(p.id) ? ' is-picked' : ''}`}>
              <input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} />
              <span className="eod-pick__main">
                <span className="eod-pick__title">
                  <b>{p.displayName}</b>
                  {p.suggested && <span className="eod-tag eod-tag--purple">Suggested</span>}
                  {p.isCustom && <span className="eod-tag">Custom</span>}
                  <span className="eod-pick__version">v{p.version}</span>
                </span>
                <small>{p.description}</small>
                {usedInLabel(p.id, pipelines).length > 0 && <small className="eod-pick__used">Also configured in {usedInLabel(p.id, pipelines).join(', ')}</small>}
              </span>
            </label>
          ))
        )}
      </div>
    </Modal>
  );
}

/* ---------- Processor in a stage (add one / edit its settings) ---------- */

export function ProcessorInStageModal({ pipeline, stage, index, processorId, onClose }) {
  const { processors, pipelines } = useEod();
  const toast = useToast();
  const editing = Boolean(processorId);
  const cfg = stage.processorConfigs?.[processorId] ?? { failPolicy: 'stop', retryCount: 2 };
  const [pid, setPid] = useState(processorId ?? '');
  const [position, setPosition] = useState(editing ? stage.processorIds.indexOf(processorId) : stage.processorIds.length);
  const [mode, setMode] = useState(stage.executionMode);
  const [policy, setPolicy] = useState(cfg.failPolicy);
  const [retries, setRetries] = useState(cfg.retryCount);
  const [touched, setTouched] = useState(false);

  const options = processors.filter((p) => p.status === 'Active' && (!stage.processorIds.includes(p.id) || p.id === processorId));
  const chosen = processors.find((p) => p.id === pid);
  const slots = editing ? stage.processorIds.length : stage.processorIds.length + 1;
  const dep = depFor(pipeline, stage.id);
  const preNames = dep ? dep.dependsOnStageIds.map((x) => pipeline.stages.find((s) => s.id === x)).filter(Boolean) : [];
  const elsewhere = chosen ? usedInLabel(chosen.id, pipelines).filter((l) => !l.startsWith(`${pipeline.id} · Stage ${stageNumber(index)} `)) : [];
  const no = stageNumber(index);

  const save = () => {
    setTouched(true);
    if (!pid) return;
    saveProcessorInStage(pipeline.id, stage.id, { processorId: pid, position, mode, failPolicy: policy, retryCount: retries, editing });
    toast(`${chosen.displayName} in Stage ${no}: ${policy === 'stop' ? 'Stop stage' : 'Flag and continue'}, ${retries} retries.`);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Processor settings' : 'Add Processor'}
      description={`Stage ${no} · ${stage.name}`}
      icon={Cpu}
      size="lg"
      actions={footer(
        onClose,
        <Button block={false} onClick={save}>
          {editing ? 'Save settings' : 'Add to stage'}
        </Button>
      )}
    >
      <div className="eod-form">
        <SelectField
          label="Processor"
          required={!editing}
          disabled={editing}
          value={pid}
          placeholder="Choose an active processor"
          error={touched && !pid ? 'Choose a processor.' : undefined}
          options={options.map((p) => ({ value: p.id, label: p.displayName }))}
          onChange={(e) => setPid(e.target.value)}
        />
        {chosen && (
          <div className="eod-proc-info">
            <code>{chosen.technicalName}</code>
            <span>v{chosen.version}</span>
            <p>{chosen.description}</p>
            {elsewhere.length > 0 && <small>Also configured in {elsewhere.join(', ')}</small>}
          </div>
        )}
        <div className="eod-form__row">
          <SelectField
            label={`Execution order in Stage ${no}`}
            value={String(position)}
            options={Array.from({ length: slots }, (_, i) => ({
              value: String(i),
              label: `Step ${i + 1}${!editing && i === slots - 1 ? ' (Run at end of stage)' : ''}${editing && i === stage.processorIds.indexOf(processorId) ? ' (Current position)' : ''}`,
            }))}
            onChange={(e) => setPosition(Number(e.target.value))}
          />
          <SelectField label="Retries" value={String(retries)} options={Array.from({ length: MAX_RETRIES + 1 }, (_, i) => ({ value: String(i), label: String(i) }))} onChange={(e) => setRetries(Number(e.target.value))} />
        </div>

        <div>
          <p className="eod-label">Stage execution mode</p>
          <SegmentedControl label="Stage execution mode" options={[{ value: 'Sequential', label: 'Linear (Sequential)' }, { value: 'Parallel', label: 'Parallel' }]} value={mode} onChange={setMode} />
        </div>

        <div>
          <p className="eod-label">Dependencies & prerequisites</p>
          <p className="eod-text">{preNames.length ? `Runs after ${preNames.map((s) => s.name).join(' + ')}.` : `None · Stage ${no} starts at the beginning of the pipeline.`}</p>
        </div>

        <div>
          <p className="eod-label">If it fails</p>
          <div className="eod-choice-cards">
            {[
              ['stop', 'Stop the stage', `Halts Stage ${no} immediately and alerts operations.`],
              ['continue', 'Flag it and continue', 'Records a non-blocking warning and continues stage processing.'],
            ].map(([v, title, text]) => (
              <button key={v} type="button" role="radio" aria-checked={policy === v} className={`eod-choice${policy === v ? ' is-selected' : ''}`} onClick={() => setPolicy(v)}>
                <span className="eod-choice__dot" />
                <span>
                  <b>
                    {title}
                    {v === 'stop' && <em>Default</em>}
                  </b>
                  <small>{text}</small>
                </span>
              </button>
            ))}
          </div>
        </div>

        <Callout tone="info">These failure policy and retry settings apply only to Stage {no}. The same processor can be configured in other stages or pipelines with different settings.</Callout>
      </div>
    </Modal>
  );
}

/* ---------- Dependencies for a stage ---------- */

const joinNames = (names) => (names.length <= 1 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

export function summarySentence(stage, prereqs, condition, no) {
  if (!prereqs.length) return `Stage ${no} will start at the beginning of the pipeline.`;
  const names = joinNames(prereqs.map((s) => s.name));
  if (condition === 'On Complete') return `${stage.name} will start after ${names} ${prereqs.length === 1 ? 'finishes' : 'finish'}, even with warnings.`;
  if (condition === 'Strict Zero Defect') return `${stage.name} will start after ${names} ${prereqs.length === 1 ? 'finishes' : 'finish'} with zero defects.`;
  return `${stage.name} will start after ${names} ${prereqs.length === 1 ? 'succeeds' : prereqs.length === 2 ? 'both succeed' : 'all succeed'}.`;
}

export function DependenciesModal({ pipeline, stage, index, onClose }) {
  const toast = useToast();
  const current = depFor(pipeline, stage.id);
  const [ids, setIds] = useState(() => new Set(current?.dependsOnStageIds ?? []));
  const [condition, setCondition] = useState(current?.executionCondition ?? 'On Success');
  const earlier = pipeline.stages.slice(0, index);
  const later = pipeline.stages.slice(index + 1);
  const no = stageNumber(index);
  const ordered = earlier.filter((s) => ids.has(s.id));
  const changed =
    [...ids].sort().join() !== [...(current?.dependsOnStageIds ?? [])].sort().join() || (ids.size > 0 && condition !== (current?.executionCondition ?? 'On Success'));

  const toggle = (id) =>
    setIds((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const save = (list = ordered.map((s) => s.id)) => {
    saveDependencies(pipeline.id, stage.id, list, condition);
    toast(`Dependencies updated for Stage ${no}.`);
    onClose();
  };
  const conditions = ['On Success', 'On Complete', ...(current?.executionCondition === 'Strict Zero Defect' ? ['Strict Zero Defect'] : [])];
  const texts = {
    'On Success': "If any prerequisite fails or finishes with warnings, this stage won't start.",
    'On Complete': 'Starts even if prerequisites report warnings. It never starts if a prerequisite fails.',
    'Strict Zero Defect': '',
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Dependencies for Stage ${no}`}
      description={stage.name}
      icon={GitBranch}
      size="lg"
      actions={
        <>
          {current && (
            <Button variant="neutral" block={false} className="eod-modal-left" onClick={() => save([])}>
              Remove all dependencies
            </Button>
          )}
          {footer(
            onClose,
            <Button block={false} disabled={!changed} onClick={() => save()}>
              Save Dependencies
            </Button>
          )}
        </>
      }
    >
      <div className="eod-form">
        <div>
          <p className="eod-label">
            Must finish first <span className="eod-count">{ids.size} selected</span>
          </p>
          {earlier.length === 0 ? (
            <p className="eod-text">Stage {no} is the first stage in the pipeline sequence. There are no earlier stages to select as prerequisites.</p>
          ) : (
            <div className="eod-checklist">
              {earlier.map((s, i) => (
                <label key={s.id} className={`eod-check-row${ids.has(s.id) ? ' is-picked' : ''}`}>
                  <input type="checkbox" checked={ids.has(s.id)} onChange={() => toggle(s.id)} />
                  <span className="eod-num">{stageNumber(i)}</span>
                  <span>{s.name}</span>
                </label>
              ))}
            </div>
          )}
          {later.length > 0 && (
            <>
              <div className="eod-later" aria-label="Later stages (not selectable)">
                <small>Waits for this stage:</small>
                {later.map((s, i) => (
                  <span key={s.id} className="eod-later__chip" title={s.name}>
                    {stageNumber(index + 1 + i)} · {s.name}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        {earlier.length > 0 && (
          <div>
            <p className="eod-label">When can it start?</p>
            <div className="eod-choice-cards">
              {conditions.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={condition === c} className={`eod-choice${condition === c ? ' is-selected' : ''}`} onClick={() => setCondition(c)}>
                  <span className="eod-choice__dot" />
                  <span>
                    <b>
                      {CONDITIONS[c].label}
                      {c === 'On Success' && <em>Recommended</em>}
                    </b>
                    {texts[c] && <small>{texts[c]}</small>}
                  </span>
                </button>
              ))}
            </div>
            {condition === 'On Complete' && (
              <Callout tone="warning" icon={AlertTriangle}>
                Use with care: this stage may run on data that needs review.
              </Callout>
            )}
          </div>
        )}

        <div className="eod-summary-line">
          <Check size={15} />
          {summarySentence(stage, ordered, condition, no)}
        </div>
      </div>
    </Modal>
  );
}

/* ---------- Publish Configuration (summary, confirmed before anything goes live) ---------- */

export function PublishModal({ pipeline, scheduleCount, onConfirm, onClose }) {
  const processors = pipeline.stages.reduce((n, s) => n + s.processorIds.length, 0);
  const rows = [
    [Cpu, 'Processors configured', processors],
    [Layers, 'Stages configured', pipeline.stages.length],
    [GitBranch, 'Dependency rules validated', pipeline.dependencies.length],
    [ListChecks, 'Schedules configured', scheduleCount],
  ];
  return (
    <Modal
      open
      onClose={onClose}
      title={`Publish ${pipeline.id} configuration`}
      description="Publishing will make this configuration active for the Live EOD Engine."
      icon={Rocket}
      size="md"
      actions={footer(
        onClose,
        <Button block={false} onClick={onConfirm}>
          Publish Configuration
        </Button>
      )}
    >
      <ul className="eod-publish-list">
        {rows.map(([Icon, label, n]) => (
          <li key={label}>
            <span className="eod-publish-list__icon">
              <Icon size={15} />
            </span>
            <span>{label}</span>
            <b>{n}</b>
            <StatusPill status="Ready" />
          </li>
        ))}
      </ul>
    </Modal>
  );
}
