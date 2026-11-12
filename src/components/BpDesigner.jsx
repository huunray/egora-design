import { useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import {
  AI_AUTONOMY,
  AI_CHECKS,
  AI_OUTPUTS,
  AI_SOURCES,
  DATA_SHAPES,
  DEAL_FIELDS,
  FAILURE_KINDS,
  FIELD_OPERATORS,
  MESSAGE_RECIPIENTS,
  MESSAGE_TEMPLATES,
  REPEAT_LISTS,
  SAVE_AS_OPTIONS,
  STEP_OUTCOMES,
  STEP_ROLES,
  STEP_TYPES,
  SYSTEM_ACTIONS,
  TASK_KINDS,
  TIME_UNITS,
  findDealField,
  findStepType,
} from '../config/businessProcess.js';
import { useBpItems } from '../data/bpLibrary.js';
import { blockIssues, findBlock, insertBlock, moveBlock, newBlock, newPath, removeBlock, siblingInfo, updateBlock } from '../data/bpBlocks.js';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import TextAreaField from './TextAreaField.jsx';
import ToggleField from './ToggleField.jsx';
import MultiSelectField from './MultiSelectField.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import KeyValueEditor from './KeyValueEditor.jsx';
import { StepIcon, stepLine, stepSummary } from './BpViewers.jsx';
import './BpDesigner.css';

/**
 * The workflow designer (§5): an ordered flow with "Add a step" at the end of the flow and inside each path;
 * selecting a step opens its settings panel beside the flow. Each step has Move up · Move down · Remove.
 * readOnly: the flow only, and a selected step's settings as a read-only list (workflow view page, Template view).
 * selectedId / onSelect: let the page select a step (e.g. from the issues banner); otherwise kept here.
 */
export default function BpDesigner({ blocks = [], onChange, readOnly = false, selectedId, onSelect }) {
  const [ownSel, setOwnSel] = useState(null);
  const sel = selectedId !== undefined ? selectedId : ownSel;
  const select = (id) => (onSelect ? onSelect(id) : setOwnSel(id));
  const selected = sel ? findBlock(blocks, sel) : null;
  const change = (next) => onChange?.(next);

  const add = (where, type) => {
    const b = newBlock(type, findStepType(type).label);
    change(insertBlock(blocks, where, b));
    select(b.id);
  };
  const ctx = { blocks, readOnly, sel, select, add, change };

  return (
    <div className={`bpd${selected ? ' bpd--with-panel' : ''}`}>
      <div className="bpd-flow-wrap">
        <Flow list={blocks} where={null} ctx={ctx} numbering="" />
      </div>
      {selected && (
        <aside className="bpd-panel" aria-label="Step settings">
          <div className="bpd-panel__head">
            <StepIcon type={selected.type} />
            <div>
              <b>{selected.name || findStepType(selected.type)?.label}</b>
              <small>{findStepType(selected.type)?.label}</small>
            </div>
            <button type="button" className="bpd-panel__close" aria-label="Close settings" onClick={() => select(null)}>
              <X size={15} />
            </button>
          </div>
          {readOnly ? (
            <dl className="bpd-summary">
              {stepSummary(selected).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <StepSettings key={selected.id} block={selected} onPatch={(p) => change(updateBlock(blocks, selected.id, typeof p === 'function' ? p : (b) => ({ ...b, ...p })))} />
          )}
        </aside>
      )}
    </div>
  );
}

/* ---------- the flow ---------- */

function AddStep({ where, ctx, inner = false }) {
  const [open, setOpen] = useState(false);
  if (ctx.readOnly) return null;
  return (
    <div className={`bpd-add${inner ? ' bpd-add--inner' : ''}`}>
      <button type="button" className={`bpd-add__btn${open ? ' is-open' : ''}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <X size={14} /> : <Plus size={14} />}
        Add a step
      </button>
      {open && (
        <div className="bpd-palette" role="menu" aria-label="Step types">
          {STEP_TYPES.map((t) => (
            <button
              key={t.type}
              type="button"
              role="menuitem"
              className="bpd-palette__item"
              title={t.purpose}
              onClick={() => {
                setOpen(false);
                ctx.add(where, t.type);
              }}
            >
              <StepIcon type={t.type} size={13} />
              {t.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Flow({ list, where, ctx, numbering }) {
  return (
    <>
      {list.length > 0 && (
        <ol className="bpd-flow">
          {list.map((b, i) => (
            <StepCard key={b.id} block={b} n={`${numbering}${i + 1}`} ctx={ctx} />
          ))}
        </ol>
      )}
      {list.length === 0 && ctx.readOnly && <p className="bpd-none">No steps.</p>}
      <AddStep where={where} ctx={ctx} inner={Boolean(where)} />
    </>
  );
}

function StepCard({ block: b, n, ctx }) {
  const issues = blockIssues(b);
  const active = ctx.sel === b.id;
  const { index, count } = siblingInfo(ctx.blocks, b.id);
  const fallback = b.settings?.fallback;
  return (
    <li className="bpd-step">
      <div
        className={`bpd-card${active ? ' is-active' : ''}${issues.length && !ctx.readOnly ? ' has-issue' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => ctx.select(active ? null : b.id)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), ctx.select(active ? null : b.id))}
      >
        <span className="bpd-card__num">{n}</span>
        <StepIcon type={b.type} />
        <span className="bpd-card__text">
          <b>
            {b.name || <i className="bpd-muted">Unnamed step</i>}
            {b.label && <span className="bpd-label">{b.label}</span>}
          </b>
          <small>
            {findStepType(b.type)?.label} · {stepLine(b)}
          </small>
        </span>
        {issues.length > 0 && !ctx.readOnly && (
          <span className="bpd-card__issue" title={issues.join(' · ')}>
            <AlertTriangle size={14} />
          </span>
        )}
        {!ctx.readOnly && (
          <span className="bpd-card__tools" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Move up" title="Move up" disabled={index === 0} onClick={() => ctx.change(moveBlock(ctx.blocks, b.id, -1))}>
              <ArrowUp size={14} />
            </button>
            <button type="button" aria-label="Move down" title="Move down" disabled={index >= count - 1} onClick={() => ctx.change(moveBlock(ctx.blocks, b.id, 1))}>
              <ArrowDown size={14} />
            </button>
            <button
              type="button"
              aria-label="Remove"
              title="Remove"
              className="is-danger"
              onClick={() => {
                if (ctx.sel === b.id) ctx.select(null);
                ctx.change(removeBlock(ctx.blocks, b.id));
              }}
            >
              <Trash2 size={14} />
            </button>
          </span>
        )}
      </div>
      {b.paths && (
        <div className={`bpd-paths${b.paths.length > 1 ? ' bpd-paths--many' : ''}`}>
          {b.paths.map((p) => (
            <div key={p.id} className="bpd-path">
              <span className="bpd-path-tag">
                {p.name || 'Unnamed path'}
                {fallback === p.id && <em> · if nothing matches</em>}
              </span>
              <Flow list={p.blocks} where={{ path: p.id }} ctx={ctx} numbering={`${n}.`} />
            </div>
          ))}
          {b.paths.length === 0 && <p className="bpd-none">No paths yet.</p>}
        </div>
      )}
      {b.blocks && (
        <div className="bpd-paths">
          <div className="bpd-path">
            <span className="bpd-path-tag">For each item</span>
            <Flow list={b.blocks} where={{ inner: b.id }} ctx={ctx} numbering={`${n}.`} />
          </div>
        </div>
      )}
    </li>
  );
}

/* ---------- step settings ---------- */

const opts = (items, label = (r) => r.name) => items.map((r) => ({ value: r.id, label: label(r) }));
// active items, plus the one already chosen (it may since have been deactivated)
const usable = (items, current) => items.filter((r) => r.status === 'Active' || r.id === current || (Array.isArray(current) && current.includes(r.id)));

function Group({ title, children }) {
  return (
    <fieldset className="bpd-group">
      <legend>{title}</legend>
      <div className="bpd-group__grid">{children}</div>
    </fieldset>
  );
}
const Full = ({ children }) => <div className="bpd-full">{children}</div>;

function StepSettings({ block: b, onPatch }) {
  const queues = useBpItems('queue');
  const s = b.settings;
  const set = (patch) => onPatch((x) => ({ ...x, settings: { ...x.settings, ...patch } }));
  const setRule = (group, patch) => onPatch((x) => ({ ...x, rules: { ...x.rules, [group]: { ...x.rules?.[group], ...patch } } }));
  const issues = blockIssues(b);
  const err = (text) => (issues.includes(text) ? text : undefined);
  const queueOpts = (current) => opts(usable(queues, current), (q) => `${q.code ?? q.id} · ${q.name}`);
  const r = b.rules ?? {};

  return (
    <div className="bpd-settings">
      <Group title="Step">
        <TextField label="Step name" required value={b.name} maxLength={80} error={err('Missing step name')} onChange={(e) => onPatch({ name: e.target.value })} />
        <TextField label="Label on the flow" value={b.label} maxLength={24} onChange={(e) => onPatch({ label: e.target.value })} />
      </Group>

      {b.type === 'participant' && <ParticipantSettings s={s} set={set} queueOpts={queueOpts} err={err} />}
      {b.type === 'system' && <SystemSettings s={s} set={set} queueOpts={queueOpts} err={err} />}
      {b.type === 'api' && <ApiSettings s={s} set={set} queueOpts={queueOpts} err={err} />}
      {b.type === 'transform' && <TransformSettings s={s} set={set} />}
      {b.type === 'decision' && <DecisionSettings b={b} onPatch={onPatch} set={set} />}
      {b.type === 'parallel' && <ParallelSettings b={b} onPatch={onPatch} set={set} err={err} />}
      {b.type === 'wait' && <WaitSettings s={s} set={set} err={err} />}
      {b.type === 'repeat' && <RepeatSettings s={s} set={set} err={err} />}
      {b.type === 'reusable' && <ReusableSettings s={s} set={set} err={err} />}
      {b.type === 'message' && <MessageSettings s={s} set={set} err={err} />}
      {b.type === 'agent' && <AgentSettings s={s} set={set} err={err} />}

      <Group title="If it's late">
        <Full>
          <ToggleField label="Act when the step is late" checked={Boolean(r.late?.on)} onChange={(v) => setRule('late', { on: v })} />
        </Full>
        {r.late?.on && (
          <>
            <Full>
              <ToggleField label="Send a reminder" checked={Boolean(r.late.remind)} onChange={(v) => setRule('late', { remind: v })} />
            </Full>
            <SelectField label="Escalate to another queue" placeholder="Don't escalate" value={r.late.escalateTo ?? ''} options={[{ value: '', label: "Don't escalate" }, ...queueOpts(r.late.escalateTo)]} onChange={(e) => setRule('late', { escalateTo: e.target.value })} />
          </>
        )}
      </Group>

      <Group title="If it fails">
        <Full>
          <ToggleField label="Act when the step fails" checked={Boolean(r.fail?.on)} onChange={(v) => setRule('fail', { on: v })} />
        </Full>
        {r.fail?.on && (
          <>
            <SelectField label="Go to" value={r.fail.goTo} options={['Exceptions queue', 'A queue']} onChange={(e) => setRule('fail', { goTo: e.target.value })} />
            {r.fail.goTo === 'A queue' && <SelectField label="Queue" value={r.fail.queue ?? ''} options={queueOpts(r.fail.queue)} onChange={(e) => setRule('fail', { queue: e.target.value })} />}
          </>
        )}
      </Group>

      <Group title="If an event happens meanwhile">
        <Full>
          <ToggleField label="React to a named event while the step waits" checked={Boolean(r.event?.on)} onChange={(v) => setRule('event', { on: v })} />
        </Full>
        {r.event?.on && (
          <>
            <TextField label="Event name" value={r.event.name ?? ''} onChange={(e) => setRule('event', { name: e.target.value })} />
            <SelectField label="Then" value={r.event.then} options={['Stop the run', 'Go to a named step', 'Go to a queue']} onChange={(e) => setRule('event', { then: e.target.value })} />
            {r.event.then === 'Go to a named step' && <TextField label="Step name" value={r.event.step ?? ''} onChange={(e) => setRule('event', { step: e.target.value })} />}
            {r.event.then === 'Go to a queue' && <SelectField label="Queue" value={r.event.queue ?? ''} options={queueOpts(r.event.queue)} onChange={(e) => setRule('event', { queue: e.target.value })} />}
          </>
        )}
      </Group>
    </div>
  );
}

function ParticipantSettings({ s, set, queueOpts, err }) {
  const checklist = useBpItems('checklistItem');
  const [custom, setCustom] = useState('');
  const addCustom = () => {
    const v = custom.trim();
    if (v && !(s.customOutcomes ?? []).includes(v)) set({ customOutcomes: [...(s.customOutcomes ?? []), v] });
    setCustom('');
  };
  const access = s.fieldAccess ?? [];
  return (
    <>
      <Group title="Who does it">
        <SelectField label="Queue" required value={s.queue} options={queueOpts(s.queue)} error={err('Missing queue')} onChange={(e) => set({ queue: e.target.value })} />
        <div className="field">
          <span className="field__label">Task kind</span>
          <SegmentedControl size="sm" label="Task kind" options={TASK_KINDS} value={s.taskKind} onChange={(v) => set({ taskKind: v })} />
        </div>
        <Full>
          <MultiSelectField label="Roles" required options={STEP_ROLES} value={s.roles} error={err('No role assigned')} onChange={(v) => set({ roles: v })} />
        </Full>
        <div className="field">
          <span className="field__label">Approvals needed</span>
          <SegmentedControl size="sm" label="Approvals needed" options={[{ value: 1, label: '1' }, { value: 2, label: '2' }]} value={s.approvals} onChange={(v) => set({ approvals: v })} />
        </div>
        {s.approvals > 1 && <SelectField label="Order" value={s.order} options={['Any order', 'One after another']} onChange={(e) => set({ order: e.target.value })} />}
      </Group>
      <Group title="Outcomes and checks">
        <Full>
          <MultiSelectField label="Outcomes" options={STEP_OUTCOMES} value={s.outcomes} onChange={(v) => set({ outcomes: v })} />
        </Full>
        <Full>
          <div className="field">
            <span className="field__label">Custom outcomes</span>
            <div className="bpd-inline">
              <input className="field__input" value={custom} placeholder="e.g. Send to treasury head" onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustom())} />
              <button type="button" className="bpd-mini-btn" onClick={addCustom} disabled={!custom.trim()}>
                <Plus size={13} />
                Add
              </button>
            </div>
            {(s.customOutcomes ?? []).length > 0 && (
              <span className="bpd-chips">
                {s.customOutcomes.map((o) => (
                  <span key={o} className="bpd-chip">
                    {o}
                    <button type="button" aria-label={`Remove ${o}`} onClick={() => set({ customOutcomes: s.customOutcomes.filter((x) => x !== o) })}>
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </span>
            )}
          </div>
        </Full>
        <Full>
          <ToggleField label="A reason is required to reject or return" checked={Boolean(s.reasonRequired)} onChange={(v) => set({ reasonRequired: v })} />
        </Full>
        <Full>
          <MultiSelectField label="Checklist items" options={opts(usable(checklist, s.checklist))} value={s.checklist} onChange={(v) => set({ checklist: v })} />
        </Full>
      </Group>
      <Group title="Time and notices">
        <TextField label="SLA value" type="number" min={1} value={s.sla} onChange={(e) => set({ sla: e.target.value === '' ? '' : Number(e.target.value) })} />
        <SelectField label="SLA unit" value={s.slaUnit} options={TIME_UNITS} onChange={(e) => set({ slaUnit: e.target.value })} />
        <SelectField label="Escalate to" value={s.escalateTo} options={[{ value: '', label: "Don't escalate" }, ...queueOpts(s.escalateTo)]} onChange={(e) => set({ escalateTo: e.target.value })} />
        <MultiSelectField label="Notify" options={['In-app', 'Email']} value={s.notify} onChange={(v) => set({ notify: v })} />
      </Group>
      <Group title="Who can see or edit which fields">
        <SelectField label="Default for the form" value={s.formDefault} options={['Editable', 'Read-only']} onChange={(e) => set({ formDefault: e.target.value })} />
        <Full>
          {access.map((a, i) => (
            <div key={i} className="bpd-row">
              <select className="field__input" aria-label="Field" value={a.field} onChange={(e) => set({ fieldAccess: access.map((x, j) => (j === i ? { ...x, field: e.target.value } : x)) })}>
                {DEAL_FIELDS.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>
              <select className="field__input" aria-label="Access" value={a.access} onChange={(e) => set({ fieldAccess: access.map((x, j) => (j === i ? { ...x, access: e.target.value } : x)) })}>
                {['Editable', 'Read-only', 'Hidden'].map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
              <button type="button" className="bpd-x" aria-label="Remove field" onClick={() => set({ fieldAccess: access.filter((_, j) => j !== i) })}>
                <X size={14} />
              </button>
            </div>
          ))}
          <button type="button" className="bpd-mini-btn" onClick={() => set({ fieldAccess: [...access, { field: 'amount', access: 'Read-only' }] })}>
            <Plus size={13} />
            Add a field
          </button>
        </Full>
      </Group>
    </>
  );
}

const FAIL_OPTIONS = ['Exceptions queue', 'A queue', 'Flag for resend and carry on'];

function SystemSettings({ s, set, queueOpts, err }) {
  return (
    <Group title="What the system does">
      <SelectField label="Action" required value={s.action} options={SYSTEM_ACTIONS} error={err('Missing action')} onChange={(e) => set({ action: e.target.value })} />
      <SelectField label="On failure" value={s.onFailure} options={FAIL_OPTIONS} onChange={(e) => set({ onFailure: e.target.value })} />
      {s.onFailure === 'A queue' && <SelectField label="Queue" value={s.failQueue} options={queueOpts(s.failQueue)} onChange={(e) => set({ failQueue: e.target.value })} />}
      <Full>
        <ToggleField label="Wait for the response" checked={Boolean(s.waitForResponse)} onChange={(v) => set({ waitForResponse: v })} />
      </Full>
      <Full>
        <ToggleField label="Retry automatically" checked={Boolean(s.retry)} onChange={(v) => set({ retry: v })} />
      </Full>
      {s.retry && <TextField label="Retries" type="number" min={1} max={10} value={s.retries} onChange={(e) => set({ retries: Number(e.target.value) })} />}
      <Full>
        <MultiSelectField label="Notify roles" options={STEP_ROLES} value={s.notifyRoles} onChange={(v) => set({ notifyRoles: v })} />
      </Full>
    </Group>
  );
}

function ApiSettings({ s, set, queueOpts, err }) {
  const apis = useBpItems('api');
  const events = useBpItems('event');
  const rules = useBpItems('transformationRule');
  const ruleOpts = (cur) => [{ value: '', label: 'None' }, ...opts(usable(rules, cur))];
  return (
    <>
      <Group title="The call">
        <Full>
          <SelectField label="API" required value={s.api} options={opts(usable(apis, s.api), (a) => `${a.id} · ${a.name}`)} error={err('No API chosen')} onChange={(e) => set({ api: e.target.value })} />
        </Full>
        <Full>
          <span className="field__label">Inputs</span>
          <KeyValueEditor rows={s.inputs ?? []} onChange={(v) => set({ inputs: v })} addLabel="Add an input" keyPlaceholder="API field" valuePlaceholder="From (deal field)" />
        </Full>
        <Full>
          <span className="field__label">Outputs</span>
          <KeyValueEditor rows={s.outputs ?? []} onChange={(v) => set({ outputs: v })} addLabel="Add an output" keyPlaceholder="Response field" valuePlaceholder="Save as" />
        </Full>
        <SelectField label="Request transformation" value={s.requestTransform} options={ruleOpts(s.requestTransform)} onChange={(e) => set({ requestTransform: e.target.value })} />
        <SelectField label="Response transformation" value={s.responseTransform} options={ruleOpts(s.responseTransform)} onChange={(e) => set({ responseTransform: e.target.value })} />
      </Group>
      <Group title="Reply and failure">
        <div className="field">
          <span className="field__label">Reply</span>
          <SegmentedControl size="sm" label="Reply" options={[{ value: 'Now', label: 'Now' }, { value: 'Later', label: 'Later — wait for an event' }]} value={s.reply} onChange={(v) => set({ reply: v })} />
        </div>
        {s.reply === 'Later' && (
          <>
            <SelectField label="Event" value={s.event} options={opts(usable(events, s.event))} onChange={(e) => set({ event: e.target.value })} />
            <TextField label="Time limit" type="number" min={1} value={s.timeLimit} onChange={(e) => set({ timeLimit: e.target.value })} />
            <SelectField label="Unit" value={s.timeUnit} options={TIME_UNITS} onChange={(e) => set({ timeUnit: e.target.value })} />
          </>
        )}
        <TextField label="Retries" type="number" min={0} max={10} value={s.retries} onChange={(e) => set({ retries: Number(e.target.value) })} />
        <MultiSelectField label="Failures that count" options={FAILURE_KINDS} value={s.failures} onChange={(v) => set({ failures: v })} />
        <SelectField label="On failure" value={s.onFailure} options={FAIL_OPTIONS} onChange={(e) => set({ onFailure: e.target.value })} />
        {s.onFailure === 'A queue' && <SelectField label="Queue" value={s.failQueue} options={queueOpts(s.failQueue)} onChange={(e) => set({ failQueue: e.target.value })} />}
      </Group>
    </>
  );
}

function TransformSettings({ s, set }) {
  const rules = useBpItems('transformationRule');
  return (
    <Group title="Transformation">
      <Full>
        <SelectField label="Transformation rule" value={s.rule} options={opts(usable(rules, s.rule), (r) => `${r.id} · ${r.name}`)} onChange={(e) => set({ rule: e.target.value })} />
      </Full>
      <SelectField label="Save the result as" value={s.saveAs} options={SAVE_AS_OPTIONS} onChange={(e) => set({ saveAs: e.target.value })} />
      <SelectField label="From" value={s.from} options={DATA_SHAPES} onChange={(e) => set({ from: e.target.value })} />
      <SelectField label="To" value={s.to} options={DATA_SHAPES} onChange={(e) => set({ to: e.target.value })} />
    </Group>
  );
}

function PathsEditor({ b, onPatch, conditions = false, minPaths = 0 }) {
  const paths = b.paths ?? [];
  const setPaths = (next) => onPatch((x) => ({ ...x, paths: next }));
  const patchPath = (id, p) => setPaths(paths.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <Full>
      <span className="field__label">Paths</span>
      {paths.map((p) => {
        const c = p.condition ?? { field: '', op: 'is', value: '' };
        const type = findDealField(c.field)?.type;
        return (
          <div key={p.id} className="bpd-pathrow">
            <div className="bpd-row">
              <input className="field__input" aria-label="Path name" value={p.name} placeholder="Path name" onChange={(e) => patchPath(p.id, { name: e.target.value })} />
              <button type="button" className="bpd-x" aria-label={`Remove ${p.name}`} disabled={paths.length <= minPaths} onClick={() => setPaths(paths.filter((x) => x.id !== p.id))}>
                <X size={14} />
              </button>
            </div>
            {conditions && (
              <div className="bpd-row bpd-row--cond">
                <select className="field__input" aria-label="Field" value={c.field} onChange={(e) => patchPath(p.id, { condition: { ...c, field: e.target.value, op: FIELD_OPERATORS[findDealField(e.target.value)?.type]?.[0] ?? 'is' } })}>
                  <option value="">When…</option>
                  {DEAL_FIELDS.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <select className="field__input" aria-label="Operator" value={c.op} onChange={(e) => patchPath(p.id, { condition: { ...c, op: e.target.value } })}>
                  {(FIELD_OPERATORS[type] ?? ['is']).map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
                <input className="field__input" aria-label="Value" value={c.value} placeholder={type === 'Boolean' ? 'true / false' : 'Value'} onChange={(e) => patchPath(p.id, { condition: { ...c, value: e.target.value } })} />
                {c.op === 'is between' && <input className="field__input" aria-label="And" value={c.value2 ?? ''} placeholder="and" onChange={(e) => patchPath(p.id, { condition: { ...c, value2: e.target.value } })} />}
              </div>
            )}
          </div>
        );
      })}
      <button type="button" className="bpd-mini-btn" onClick={() => setPaths([...paths, newPath(`Path ${paths.length + 1}`)])}>
        <Plus size={13} />
        Add a path
      </button>
    </Full>
  );
}

function DecisionSettings({ b, onPatch, set }) {
  const rules = useBpItems('decisionRule');
  const s = b.settings;
  const rule = rules.find((r) => r.id === s.rule);
  return (
    <Group title="Decision">
      <Full>
        <div className="field">
          <span className="field__label">Decide using</span>
          <SegmentedControl size="sm" label="Decide using" options={[{ value: 'rule', label: 'A decision rule' }, { value: 'conditions', label: 'Simple conditions' }]} value={s.using} onChange={(v) => set({ using: v })} />
        </div>
      </Full>
      {s.using === 'rule' && (
        <Full>
          <SelectField
            label="Rule"
            value={s.rule}
            options={opts(usable(rules, s.rule), (r) => `${r.id} · ${r.name}`)}
            onChange={(e) => {
              const picked = rules.find((r) => r.id === e.target.value);
              // name the paths after the rule's answers when the paths are still the default ones
              const defaults = (b.paths ?? []).every((p) => /^Path \d+$/.test(p.name) && !p.blocks.length);
              if (picked?.answers?.length && defaults) onPatch((x) => ({ ...x, settings: { ...x.settings, rule: picked.id }, paths: picked.answers.map((a) => newPath(a)) }));
              else set({ rule: e.target.value });
            }}
          />
          {rule && (
            <p className="bpd-answers">
              Answers it gives:
              {(rule.answers?.length ? rule.answers : ['Yes', 'No']).map((a) => (
                <span key={a} className="bpd-chip">
                  {a}
                </span>
              ))}
            </p>
          )}
        </Full>
      )}
      <PathsEditor b={b} onPatch={onPatch} conditions={s.using === 'conditions'} minPaths={1} />
      <SelectField label="If nothing matches, go to" placeholder="Choose a path" value={s.fallback} options={(b.paths ?? []).map((p) => ({ value: p.id, label: p.name || 'Unnamed path' }))} onChange={(e) => set({ fallback: e.target.value })} />
    </Group>
  );
}

function ParallelSettings({ b, onPatch, set, err }) {
  return (
    <Group title="Parallel">
      <SelectField label="Continue when" value={b.settings.continueWhen} options={['All paths finish', 'Any one path finishes']} onChange={(e) => set({ continueWhen: e.target.value })} />
      <PathsEditor b={b} onPatch={onPatch} />
      {err('No paths') && <p className="field__error bpd-full">No paths</p>}
    </Group>
  );
}

function WaitSettings({ s, set, err }) {
  const events = useBpItems('event');
  return (
    <Group title="Wait">
      <Full>
        <div className="field">
          <span className="field__label">Wait for</span>
          <SegmentedControl size="sm" label="Wait for" options={[{ value: 'event', label: 'An event' }, { value: 'date', label: 'A date' }, { value: 'time', label: 'A length of time' }]} value={s.for} onChange={(v) => set({ for: v })} />
        </div>
      </Full>
      {s.for === 'event' && (
        <>
          <Full>
            <SelectField label="Event" required value={s.event} options={opts(usable(events, s.event), (e) => `${e.id} · ${e.name}`)} error={err('Missing event')} onChange={(e) => set({ event: e.target.value })} />
          </Full>
          <TextField label="Time limit" required type="number" min={1} value={s.timeLimit} error={err('No time limit')} onChange={(e) => set({ timeLimit: e.target.value })} />
          <SelectField label="Unit" value={s.unit} options={TIME_UNITS} onChange={(e) => set({ unit: e.target.value })} />
          <SelectField label="If nothing comes, go to" value={s.ifNothing} options={['Exceptions queue', 'Carry on', 'Stop the run']} onChange={(e) => set({ ifNothing: e.target.value })} />
        </>
      )}
      {s.for === 'date' && (
        <>
          <SelectField label="Date field on the deal" value={s.dateField} options={DEAL_FIELDS.filter((f) => f.type === 'Date').map((f) => ({ value: f.key, label: f.label }))} onChange={(e) => set({ dateField: e.target.value })} />
          <TextField label="Days" type="number" min={0} value={s.days} onChange={(e) => set({ days: Number(e.target.value) })} />
          <SelectField label="After or before" value={s.direction} options={['after', 'before']} onChange={(e) => set({ direction: e.target.value })} />
        </>
      )}
      {s.for === 'time' && (
        <>
          <TextField label="Length" type="number" min={1} value={s.length} onChange={(e) => set({ length: e.target.value })} />
          <SelectField label="Unit" value={s.lengthUnit} options={TIME_UNITS} onChange={(e) => set({ lengthUnit: e.target.value })} />
        </>
      )}
    </Group>
  );
}

function RepeatSettings({ s, set, err }) {
  return (
    <Group title="Repeat for each">
      <SelectField label="List" required value={s.list} options={REPEAT_LISTS} error={err('No list chosen')} onChange={(e) => set({ list: e.target.value })} />
      <SelectField label="Run" value={s.run} options={['One after another', 'All at once']} onChange={(e) => set({ run: e.target.value })} />
      <SelectField label="Continue when" value={s.continueWhen} options={['All finish', 'A set number finish']} onChange={(e) => set({ continueWhen: e.target.value })} />
      {s.continueWhen === 'A set number finish' && <TextField label="How many" type="number" min={1} value={s.count} onChange={(e) => set({ count: e.target.value })} />}
    </Group>
  );
}

function ReusableSettings({ s, set, err }) {
  const templates = useBpItems('template').filter((t) => t.type === 'Reusable step');
  const tpl = templates.find((t) => t.id === s.template);
  return (
    <Group title="Reusable step">
      <Full>
        <SelectField label="Reusable step" required value={s.template} options={opts(usable(templates, s.template), (t) => `${t.code || t.id} · ${t.name}`)} error={err('No reusable step chosen')} onChange={(e) => set({ template: e.target.value })} />
      </Full>
      <SelectField label="Version" value={s.version} options={[{ value: 'Linked', label: 'Linked: follows new approved versions' }, { value: 'Fixed', label: 'Fixed to one version' }]} onChange={(e) => set({ version: e.target.value, fixedVersion: e.target.value === 'Fixed' ? s.fixedVersion || tpl?.version || 1 : '' })} />
      {s.version === 'Fixed' && <SelectField label="Fixed version" value={String(s.fixedVersion || 1)} options={Array.from({ length: tpl?.version ?? 1 }, (_, i) => String(i + 1))} onChange={(e) => set({ fixedVersion: Number(e.target.value) })} />}
      <Full>
        <span className="field__label">Inputs</span>
        <KeyValueEditor rows={s.inputs ?? []} onChange={(v) => set({ inputs: v })} addLabel="Add an input" keyPlaceholder="Step field" valuePlaceholder="From (deal field)" />
      </Full>
      <Full>
        <span className="field__label">Outputs</span>
        <KeyValueEditor rows={s.outputs ?? []} onChange={(v) => set({ outputs: v })} addLabel="Add an output" keyPlaceholder="Step result" valuePlaceholder="Save as" />
      </Full>
    </Group>
  );
}

function MessageSettings({ s, set, err }) {
  return (
    <Group title="Send message">
      <Full>
        <div className="field">
          <span className="field__label">Send</span>
          <SegmentedControl size="sm" label="Send" options={[{ value: 'message', label: 'A message' }, { value: 'event', label: 'Raise an event' }]} value={s.mode} onChange={(v) => set({ mode: v })} />
        </div>
      </Full>
      {s.mode === 'message' ? (
        <>
          <SelectField label="Message template" required value={s.template} options={MESSAGE_TEMPLATES} error={err('Missing message template')} onChange={(e) => set({ template: e.target.value })} />
          <MultiSelectField label="Channels" options={['Email', 'In-app']} value={s.channels} onChange={(v) => set({ channels: v })} />
          <MultiSelectField label="To" options={MESSAGE_RECIPIENTS} value={s.to} onChange={(v) => set({ to: v })} />
          <MultiSelectField label="Cc" options={MESSAGE_RECIPIENTS.filter((r) => r !== 'Counterparty contact')} value={s.cc} onChange={(v) => set({ cc: v })} />
        </>
      ) : (
        <>
          <TextField label="Event name" value={s.eventName} onChange={(e) => set({ eventName: e.target.value })} />
          <MultiSelectField label="Payload fields" options={DEAL_FIELDS.map((f) => ({ value: f.key, label: f.label }))} value={s.payload} onChange={(v) => set({ payload: v })} />
        </>
      )}
    </Group>
  );
}

function AgentSettings({ s, set, err }) {
  const agents = useBpItems('aiAgent');
  const skills = useBpItems('aiSkill').filter((k) => !s.agent || !k.agent || k.agent === s.agent);
  return (
    <Group title="AI agent">
      <Full>
        <SelectField label="Agent" required value={s.agent} options={opts(agents, (a) => `${a.id} · ${a.name}`)} error={err('Missing agent')} onChange={(e) => set({ agent: e.target.value, skills: [] })} />
      </Full>
      <Full>
        <div className="field">
          <span className="field__label">Autonomy</span>
          <SegmentedControl size="sm" label="Autonomy" options={AI_AUTONOMY} value={s.autonomy} onChange={(v) => set({ autonomy: v })} />
        </div>
      </Full>
      <Full>
        <TextAreaField label="Instructions in plain words" rows={3} maxLength={2000} value={s.instructions} onChange={(e) => set({ instructions: e.target.value })} />
      </Full>
      <Full>
        <MultiSelectField label="AI skills to use" options={opts(usable(skills, s.skills))} value={s.skills} onChange={(v) => set({ skills: v })} />
      </Full>
      <MultiSelectField label="Reads from" options={AI_SOURCES} value={s.readsFrom} onChange={(v) => set({ readsFrom: v })} />
      <MultiSelectField label="Checks against" options={AI_CHECKS} value={s.checksAgainst} onChange={(v) => set({ checksAgainst: v })} />
      <TextField label="Gives back" value={AI_OUTPUTS[s.agent] ?? '—'} readOnly disabled />
    </Group>
  );
}
