import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Check, ChevronDown, ChevronRight, ExternalLink, Eye, FileSearch, Info, Lock, PenLine, Plus, ScanText, Send, Trash2, X } from 'lucide-react';
import { BP_BASE, findStepType } from '../config/businessProcess.js';
import {
  AGENT_ABILITIES,
  AGENT_FORBIDDEN,
  AUTONOMY_LEVELS,
  CONDITION_OPERATORS,
  DEAL_PARTIES,
  FAIL_TARGETS,
  FIRST_CONDITION,
  FLAG_FOR_RESEND,
  MESSAGE_TEMPLATES,
  NEW_CONDITION,
  OTHERWISE_PATH,
  PANEL_DEFAULTS,
  RECIPIENT_GROUPS,
  REPEAT_OVER,
  REPLY_UNITS,
  ROLE_DEPARTMENTS,
  SLA_UNITS,
  WAIT_DATES,
  WAIT_UNITS,
  WORKFLOW_DATA_FIELDS,
  dataFieldFor,
  formSectionsFor,
  waitEventsFor,
} from '../config/bpPanel.js';
import { findBpItem, useBpItems } from '../data/bpLibrary.js';
import { blockIssues, countSteps, flatBlocks, newPath } from '../data/bpBlocks.js';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import ToggleField from './ToggleField.jsx';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import SearchField from './SearchField.jsx';
import { useToast } from './Toast.jsx';
import { StepIcon } from './BpViewers.jsx';
import './MultiSelectField.css';
import './BpBlockSettings.css';
import { Select } from './Dropdown.jsx';

/*
 * The properties panel of the workflow builder (and the step panel of the Template designer), built from
 * "Kachasi Workflow Builder: Right-Hand Configuration Panel" (22 Nov 2026). Sections per step type:
 *   Participant      Who does it* · What they do · What they can change · Checklist · Target time · If things go wrong
 *   System step      What it calls* · Reshape data · Data sent* · Data returned · Timing & retries · If things go wrong
 *   Transform data   Transformation*
 *   Decision         How it decides* · The rule* (or Conditions and paths*)
 *   Parallel         Paths* · Continue when
 *   Wait             What to wait for*
 *   Repeat for each  What to repeat over* · Continue when
 *   Reusable step    Sequence* · Data it needs* · If things go wrong
 *   Send message     What to send* · Who gets it* (messages only)
 *   AI agent         What the AI does* · How much it can do
 * Every section has a title, a one-line description, a Required tag where needed, a chevron, and summary pills
 * while closed. Every change is saved at once (no Save button). Option lists: config/bpPanel.js and the library.
 * context: { productId, actionId, product, action, blocks } of the workflow (absent in the Template designer).
 */

const plural = (n, one, many = `${one}s`) => `${n} ${Number(n) === 1 ? one : many}`;
const usable = (items, current) => items.filter((r) => r.status === 'Active' || r.id === current);
const unitLabel = (units, v) => units.find((u) => u.value === v)?.label.toLowerCase() ?? v;
const timeText = (n, units, unit) => `${n} ${Number(n) === 1 ? unitLabel(units, unit).replace(/s$/, '') : unitLabel(units, unit)}`;
// a step still carrying a default name takes the name of what it now uses
const isDefaultName = (name, defaults, others) => !name?.trim() || defaults.some((d) => name.startsWith(d)) || others.includes(name);
const FIELD_OPTIONS = WORKFLOW_DATA_FIELDS.map((f) => ({ value: f, label: f }));
const withCurrent = (list, current, label = current) => (current && !list.some((o) => (o.value ?? o) === current) ? [{ value: current, label }, ...list] : list);

/* ======================================================================
 * Building blocks
 * ==================================================================== */

// §1.2 a collapsible section
function Section({ title, description, required = false, summary = [], open: start = true, children }) {
  const [open, setOpen] = useState(start);
  const pills = summary.filter(Boolean);
  return (
    <section className={`bps-sec${open ? ' is-open' : ''}`}>
      <button type="button" className="bps-sec__head" aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} ${title}`} onClick={() => setOpen((o) => !o)}>
        <span className="bps-sec__titles">
          <span className="bps-sec__title">
            {title}
            {required && <span className="bps-req">Required</span>}
          </span>
          {description && <span className="bps-sec__desc">{description}</span>}
        </span>
        <ChevronDown size={16} className="bps-sec__chev" />
      </button>
      {open ? (
        <div className="bps-sec__body">{children}</div>
      ) : (
        pills.length > 0 && (
          <div className="bps-chips">
            {pills.map((t) => (
              <span key={t} className="bps-chip">
                {t}
              </span>
            ))}
          </div>
        )
      )}
    </section>
  );
}

const Help = ({ children }) => <p className="bps-help">{children}</p>;
const Note = ({ tone = 'info', children }) => <p className={`bps-note bps-note--${tone}`}>{children}</p>;
const Sub = ({ children }) => <h4 className="bps-sub">{children}</h4>;

function Radios({ value, options, onChange }) {
  const name = useId();
  return (
    <div className="bps-radios" role="radiogroup">
      {options.map((o) => (
        <label key={o.value} className={`bps-radio${value === o.value ? ' is-on' : ''}${o.disabled ? ' is-disabled' : ''}`} title={o.title}>
          <input type="radio" name={name} checked={value === o.value} disabled={o.disabled} onChange={() => onChange(o.value)} />
          <span>{o.label}</span>
          {o.tag && (
            <span className="bps-lock-tag">
              <Lock size={11} /> {o.tag}
            </span>
          )}
        </label>
      ))}
    </div>
  );
}

const Tick = ({ checked, onChange, disabled, children, title }) => (
  <label className={`bps-tick${disabled ? ' is-disabled' : ''}`} title={title}>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    {children}
  </label>
);

const Locked = ({ text, tag = 'Locked' }) => (
  <div className="bps-locked">
    <Lock size={13} />
    <span>{text}</span>
    <span className="bps-lock-tag">{tag}</span>
  </div>
);

const Labelled = ({ label, required, children }) => (
  <div className="field">
    <span className="field__label">
      {label}
      {required && <span className="field__req">*</span>}
    </span>
    {children}
  </div>
);

// a compact select without a label (rows of fields)
const Pick = ({ children, className = '', ...props }) => (
  <div className={`field__control ${className}`}>
    <Select className="field__input field__select" {...props}>
      {children}
    </Select>
    <ChevronDown className="field__chevron" size={15} />
  </div>
);

// a dropdown whose options carry a second line, groups, a tag or a disabled state (optionally with a search)
function RichSelect({ label, required, value, groups, onChange, placeholder = 'Select…', search, testId }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const all = groups.flatMap((g) => g.options);
  const chosen = all.find((o) => o.value === value);
  const needle = q.trim().toLowerCase();
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && (e.stopPropagation(), setOpen(false));
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc, true);
    return () => (document.removeEventListener('mousedown', away), document.removeEventListener('keydown', esc, true));
  }, [open]);
  return (
    <div ref={ref} className="field ms ss" data-testid={testId}>
      {label && (
        <span className="field__label">
          {label}
          {required && <span className="field__req">*</span>}
        </span>
      )}
      <div className="field__control">
        <button type="button" className={`field__input ms__trigger${chosen ? '' : ' is-empty'}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => (setOpen((o) => !o), setQ(''))}>
          {chosen ? chosen.label : placeholder}
        </button>
        <ChevronDown className="field__chevron" size={16} />
        {open && (
          <div className="ms__pop" role="listbox">
            {search && (
              <div className="ms__search">
                <SearchField value={q} onChange={setQ} placeholder={search} />
              </div>
            )}
            <ul className="ms__list">
              {groups.map((g) => {
                const shown = g.options.filter((o) => !needle || `${o.label} ${o.meta ?? ''}`.toLowerCase().includes(needle));
                if (!shown.length) return null;
                return (
                  <li key={g.label ?? 'all'} className="bps-optgroup">
                    {g.label && <span className="bps-optgroup__label">{g.label}</span>}
                    <ul>
                      {shown.map((o) => (
                        <li key={o.value}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={o.value === value}
                            aria-disabled={o.disabled || undefined}
                            className={`ms__option ss__option bps-ropt${o.value === value ? ' is-on' : ''}${o.disabled ? ' is-disabled' : ''}`}
                            onClick={() => {
                              if (o.disabled) return;
                              onChange(o.value);
                              setOpen(false);
                            }}
                          >
                            <span className="bps-ropt__text">
                              <span>
                                {o.label}
                                {o.tag && <span className="bps-tag bps-tag--amber">{o.tag}</span>}
                              </span>
                              {o.meta && <small>{o.meta}</small>}
                            </span>
                            {o.value === value && <Check size={14} className="ss__tick" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
              {!groups.some((g) => g.options.some((o) => !needle || `${o.label} ${o.meta ?? ''}`.toLowerCase().includes(needle))) && <li className="ms__none">Nothing matches “{q}”.</li>}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

/* ======================================================================
 * The panel
 * ==================================================================== */

// showName: a Step name field at the top (the Template designer; the builder renames in the panel header)
export default function BlockSettings({ block: b, onPatch, showName = false, context = {} }) {
  const queues = useBpItems('queue');
  const s = b.settings ?? {};
  const set = (patch) => onPatch((x) => ({ ...x, settings: { ...x.settings, ...patch } }));
  const issues = blockIssues(b);
  const err = (text) => (issues.includes(text) ? text : undefined);
  const activeQueues = (current) => usable(queues, current).map((q) => ({ value: q.id, label: q.name }));
  const queueName = (id) => queues.find((q) => q.id === id)?.name ?? FAIL_TARGETS.find((t) => t.value === id)?.label ?? id;
  const p = { b, s, set, onPatch, err, queues, activeQueues, queueName, context };

  return (
    <div className="bps">
      {showName && (
        <div className="bps-name">
          <TextField label="Step name" required value={b.name} maxLength={80} error={err('Missing step name')} onChange={(e) => onPatch({ name: e.target.value })} />
        </div>
      )}
      {b.type === 'participant' && <ParticipantSettings {...p} />}
      {(b.type === 'system' || b.type === 'api') && <SystemSettings {...p} />}
      {b.type === 'transform' && <TransformSettings {...p} />}
      {b.type === 'decision' && <DecisionSettings {...p} />}
      {b.type === 'parallel' && <ParallelSettings {...p} />}
      {b.type === 'wait' && <WaitSettings {...p} />}
      {b.type === 'repeat' && <RepeatSettings {...p} />}
      {b.type === 'reusable' && <ReusableSettings {...p} />}
      {b.type === 'message' && <MessageSettings {...p} />}
      {b.type === 'agent' && <AgentSettings {...p} />}
      {['participant', 'system', 'api', 'reusable'].includes(b.type) && <GoesWrong {...p} />}
    </div>
  );
}

/* ======================================================================
 * §12 If things go wrong (Participant, System step, Reusable step; always last)
 * ==================================================================== */

// older steps stored on/off switches and queue names; read them as the panel's shape
export const rulesOf = (b) => {
  const r = b.rules ?? {};
  const goTo = r.fail?.goTo;
  return {
    late: { remind: r.late && 'on' in r.late ? Boolean(r.late.on && r.late.remind) : Boolean(r.late?.remind), escalateTo: r.late?.escalateTo || PANEL_DEFAULTS.escalateQueue },
    fail: { goTo: goTo === FLAG_FOR_RESEND || /^[A-Z]{3}\d/.test(goTo ?? '') ? goTo : PANEL_DEFAULTS.failQueue },
    event: { on: Boolean(r.event?.on), event: /^EVT-/.test(r.event?.event ?? '') ? r.event.event : PANEL_DEFAULTS.meanwhileEvent },
  };
};

function GoesWrong({ b, onPatch, activeQueues, queueName }) {
  const events = useBpItems('event');
  const r = rulesOf(b);
  const isSystem = b.type === 'api' || b.type === 'system';
  const setRule = (group, patch) => onPatch((x) => ({ ...x, rules: { ...rulesOf(x), [group]: { ...rulesOf(x)[group], ...patch } } }));
  const eventName = (id) => events.find((e) => e.id === id)?.name ?? id;
  const failOptions = [...FAIL_TARGETS, ...(isSystem ? [{ value: FLAG_FOR_RESEND, label: 'Carry on and flag for resend' }] : [])];
  const summary = [`Late → ${queueName(r.late.escalateTo)}`, `Fails → ${r.fail.goTo === FLAG_FOR_RESEND ? 'flag for resend' : queueName(r.fail.goTo)}`, r.event.on && `Stops if ${eventName(r.event.event)}`];
  return (
    <Section title="If things go wrong" description="If it runs late, fails, or something happens meanwhile." open={false} summary={summary}>
      <div className="bps-case">
        <Sub>If late</Sub>
        <Tick checked={r.late.remind} onChange={(v) => setRule('late', { remind: v })}>
          Remind (task stays where it is)
        </Tick>
        <SelectField label="Escalate to" data-testid="if-late-escalate" value={r.late.escalateTo} options={activeQueues(r.late.escalateTo)} onChange={(e) => setRule('late', { escalateTo: e.target.value })} />
        <Help>Uses the queue&rsquo;s working hours.</Help>
      </div>
      <div className="bps-case">
        <Sub>If it fails</Sub>
        <SelectField label="Go to path" data-testid="if-fails-target" value={r.fail.goTo} options={failOptions} onChange={(e) => setRule('fail', { goTo: e.target.value })} />
        {r.fail.goTo === FLAG_FOR_RESEND && (
          <>
            <Help>The deal carries on; the step is flagged to resend later.</Help>
            <Note>The deal isn&rsquo;t held up. The step shows as failed on the deal, and someone resends it: SWIFT from the deal page, postings from Accounting Entries.</Note>
          </>
        )}
      </div>
      <div className="bps-case">
        <Sub>If something happens meanwhile</Sub>
        <ToggleField label="Stop this step when an event comes in" checked={r.event.on} onChange={(v) => setRule('event', { on: v })} />
        {r.event.on && (
          <>
            <SelectField label="Pick an incoming event" data-testid="if-meanwhile-event" value={r.event.event} options={usable(events, r.event.event).map((e) => ({ value: e.id, label: e.name }))} onChange={(e) => setRule('event', { event: e.target.value })} />
            <p className="bps-fixed">
              <b>Stop this step and go to:</b> Stop path (shown as dashed exit on card)
            </p>
          </>
        )}
      </div>
    </Section>
  );
}

/* ======================================================================
 * §2 Participant
 * ==================================================================== */

const KIND_TEXT = {
  Input: 'Fills in or completes the deal, then submits it',
  Review: 'Checks it and passes it on, or sends it back. Doesn’t count as an approval',
  Authorise: 'Approves or rejects. Counts as an approval',
};
const KIND_OUTCOMES = { Review: ['Approve', 'Return to maker'], Authorise: ['Approve', 'Reject', 'Return to maker'] };
const OUTCOMES = ['Approve', 'Reject', 'Return to maker', 'Request info'];
const ACCESS = ['Edit', 'Read only', 'Hidden'];
const accessOf = (v) => (v === 'Editable' || v === 'Edit' ? 'Edit' : v === 'Hidden' ? 'Hidden' : v === 'Read-only' || v === 'Read only' ? 'Read only' : '');
const ACCESS_TEXT = { Edit: 'All editable', 'Read only': 'All read only', Hidden: 'All hidden' };
const METHOD_TONE = { API: 'api', Person: 'person', Rule: 'rule' };

// a searchable multi-select of roles, grouped by department; the last chip can't be removed
function RolePicker({ value = [], onChange }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const total = ROLE_DEPARTMENTS.reduce((n, d) => n + d.roles.length, 0);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);
  const toggle = (role) => {
    if (value.includes(role)) {
      if (value.length > 1) onChange(value.filter((x) => x !== role));
    } else onChange([...value, role]);
  };
  return (
    <div ref={ref} className="field bps-roles">
      <span className="field__label">
        Who in the queue can do it<span className="field__req">*</span>
      </span>
      <div className="bps-chipbox" onClick={() => setOpen(true)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(true)}>
        {value.map((r) => (
          <span key={r} className="bps-pchip">
            {r}
            {value.length > 1 && (
              <button type="button" aria-label={`Remove ${r}`} onClick={(e) => (e.stopPropagation(), toggle(r))}>
                <X size={12} />
              </button>
            )}
          </span>
        ))}
        <ChevronDown size={15} className="bps-chipbox__chev" />
      </div>
      {open && (
        <div className="ms__pop bps-roles__pop">
          <div className="ms__search">
            <SearchField value={q} onChange={setQ} placeholder={`Search ${Math.floor(total / 10) * 10}+ roles...`} autoFocus />
          </div>
          <ul className="ms__list">
            {ROLE_DEPARTMENTS.map((d) => {
              const roles = d.roles.filter((r) => !needle || r.toLowerCase().includes(needle) || d.name.toLowerCase().includes(needle));
              if (!roles.length) return null;
              return (
                <li key={d.name} className="bps-optgroup">
                  <span className="bps-optgroup__label">
                    {d.name} <i>{d.roles.length}</i>
                  </span>
                  <ul>
                    {roles.map((r) => {
                      const on = value.includes(r);
                      const last = on && value.length === 1;
                      return (
                        <li key={r}>
                          <button type="button" role="option" aria-selected={on} aria-disabled={last || undefined} className={`ms__option${on ? ' is-on' : ''}${last ? ' is-disabled' : ''}`} onClick={() => toggle(r)}>
                            <span className="ms__box">{on && <Check size={12} />}</span>
                            <span className="ms__text">{r}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

// §13.1 Add from Checklist Library
function ChecklistLibrary({ items, chosen, product, onPick, onClose }) {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const list = items
    .filter((i) => i.status === 'Active' && !chosen.includes(i.id))
    .filter((i) => !product || !i.appliesTo?.length || i.appliesTo.includes(product))
    .filter((i) => !needle || `${i.name} ${i.method} ${i.passWhen ?? ''}`.toLowerCase().includes(needle));
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Add from Checklist Library"
      description="Pick pre-approved operational, rule or API checks."
      actions={
        <Button variant="neutral" block={false} onClick={onClose}>
          Cancel
        </Button>
      }
    >
      <div className="bps-lib">
        <SearchField value={q} onChange={setQ} placeholder="Search checklist items..." autoFocus />
        <ul className="bps-lib__list">
          {list.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => onPick(i.id)}>
                <span className="bps-lib__text">
                  <b>{i.name}</b>
                  <small>{i.appliesTo?.length ? i.appliesTo.join(', ') : 'All instruments'}</small>
                </span>
                <span className={`bps-tag bps-tag--${METHOD_TONE[i.method] ?? 'person'}`}>{i.method}</span>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="bps-none">No checklist items match.</li>}
        </ul>
      </div>
    </Modal>
  );
}

function ParticipantSettings({ b, s, set, err, queues, activeQueues, context }) {
  const items = useBpItems('checklistItem');
  const [picking, setPicking] = useState(false);
  const [openSec, setOpenSec] = useState(null);
  const chosen = s.checklist ?? [];
  const optional = s.checklistOptional ?? [];
  const queue = queues.find((q) => q.id === s.queue);
  const kind = s.taskKind ?? 'Input';
  const outcomes = s.outcomes ?? [];

  // §2.3: the first Participant captures the deal (all editable); later ones read only
  const firstId = flatBlocks(context.blocks ?? []).find(({ block }) => block.type === 'participant')?.block.id;
  const base = accessOf(s.formDefault) || (!context.blocks || firstId === b.id ? 'Edit' : 'Read only');
  const sections = useMemo(() => formSectionsFor(context.productId), [context.productId]);
  const secAccess = s.sectionAccess && typeof s.sectionAccess === 'object' ? s.sectionAccess : {};
  const fieldAccess = s.fieldAccess && !Array.isArray(s.fieldAccess) ? s.fieldAccess : {};
  const secOf = (sec) => secAccess[sec.id] ?? base;
  const fieldOf = (sec, f) => fieldAccess[`${sec.id}|${f}`] ?? secOf(sec);
  const mixed = (sec) => sec.fields.some((f) => fieldOf(sec, f) !== secOf(sec));
  const changes = sections.reduce((n, sec) => n + (secOf(sec) !== base ? 1 : 0) + sec.fields.filter((f) => fieldOf(sec, f) !== secOf(sec)).length, 0);
  const setSection = (sec, v) => {
    const fa = Object.fromEntries(Object.entries(fieldAccess).filter(([k]) => !k.startsWith(`${sec.id}|`)));
    set({ sectionAccess: { ...secAccess, [sec.id]: v }, fieldAccess: fa });
  };
  const setField = (sec, f, v) => set({ fieldAccess: { ...fieldAccess, [`${sec.id}|${f}`]: v } });

  const pickQueue = (id) => {
    const q = queues.find((x) => x.id === id);
    const next = ['Input', 'Review', 'Authorise'].includes(q?.type) ? q.type : kind;
    set({ queue: id, taskKind: next, ...(next !== 'Input' && !outcomes.length ? { outcomes: KIND_OUTCOMES[next] } : {}) });
  };
  const pickKind = (v) => set({ taskKind: v, ...(v !== 'Input' && !outcomes.length ? { outcomes: KIND_OUTCOMES[v] } : {}) });
  const scope = queue?.amountMode === 'Above' ? `deals above ${Number(queue.amountLimit).toLocaleString('en-US')}` : queue?.currencyMode && queue.currencyMode !== 'All' && queue.currencies?.length ? `${queue.currencies.join(', ')} deals` : '';
  const noun = context.product ? 'form' : 'deal';

  return (
    <>
      <Section title="Who does it" description="The queue and role that pick up this task." required summary={[queue?.name, s.roles?.[0]]}>
        <SelectField label="Queue" required data-testid="prop-part-queue" value={s.queue} options={activeQueues(s.queue)} error={err('Missing queue')} onChange={(e) => pickQueue(e.target.value)} />
        <Help>Where this work waits to be picked up. Queues are set up in Library › Queues.</Help>
        {scope && <Note>Takes {scope}</Note>}
        <RolePicker value={s.roles?.length ? s.roles : [PANEL_DEFAULTS.role]} onChange={(v) => set({ roles: v })} />
      </Section>

      <Section title="What they do" description={KIND_TEXT[kind]} summary={[kind]}>
        <SegmentedControl size="sm" label="What they do" options={['Input', 'Review', 'Authorise'].map((v) => ({ value: v, label: v }))} value={kind} onChange={pickKind} />
        {kind !== 'Input' && (
          <>
            <Labelled label="Outcomes allowed">
              <div className="bps-ticks">
                {OUTCOMES.map((o) => (
                  <Tick key={o} checked={outcomes.includes(o)} onChange={(v) => set({ outcomes: v ? [...outcomes, o] : outcomes.filter((x) => x !== o) })}>
                    {o === 'Approve' && kind === 'Review' ? 'Pass on' : o}
                  </Tick>
                ))}
              </div>
            </Labelled>
            <Tick checked={s.reasonRequired !== false} onChange={(v) => set({ reasonRequired: v })}>
              Reason required when rejecting or returning
            </Tick>
            <Labelled label="Approvals needed">
              <div className="bps-inline">
                <input
                  className="field__input bps-num"
                  type="number"
                  min={1}
                  max={5}
                  data-testid="approvals-needed-input"
                  aria-label="Approvals needed"
                  value={s.approvals ?? 1}
                  onChange={(e) => set({ approvals: Math.min(5, Math.max(1, Number(e.target.value) || 1)) })}
                />
                <span>different people must approve this step</span>
              </div>
            </Labelled>
            {(s.approvals ?? 1) >= 2 && (
              <Labelled label="Order">
                <Radios
                  value={s.order ?? 'Any order'}
                  options={[
                    { value: 'Any order', label: 'Any order' },
                    { value: 'One after another', label: 'One after another' },
                  ]}
                  onChange={(v) => set({ order: v })}
                />
              </Labelled>
            )}
            <Locked text="Four-eyes rule: each approver must be a different person, and not the one who captured it — always on" />
            <Help>If anyone rejects or returns it, the step stops and all approvals start again.</Help>
          </>
        )}
      </Section>

      <Section title="What they can change" description={`What this person can edit, only see, or not see on the ${noun}`} open={false} summary={[ACCESS_TEXT[base], changes > 0 && plural(changes, 'change')]}>
        <div className="bps-access-head">
          <span className="field__label">Default for every section</span>
          <div className="bps-quick">
            <button type="button" className={base === 'Edit' && !changes ? 'is-on' : ''} onClick={() => set({ formDefault: 'Edit', sectionAccess: {}, fieldAccess: {} })}>
              All edit
            </button>
            <button type="button" className={base === 'Read only' && !changes ? 'is-on' : ''} onClick={() => set({ formDefault: 'Read only', sectionAccess: {}, fieldAccess: {} })}>
              All read only
            </button>
          </div>
        </div>
        <p className="bps-status">{changes ? `${plural(changes, 'change')} from the default` : 'Same for every section'}</p>
        <ul className="bps-access">
          {sections.map((sec) => {
            const isOpen = openSec === sec.id;
            return (
              <li key={sec.id}>
                <div className="bps-access__row">
                  <button type="button" className="bps-access__name" disabled={!sec.fields.length} aria-expanded={isOpen} onClick={() => setOpenSec(isOpen ? null : sec.id)}>
                    {sec.fields.length > 0 && <ChevronRight size={13} className={isOpen ? 'is-open' : ''} />}
                    <span>
                      {sec.label}
                      {mixed(sec) && <small>Mixed — open to see fields</small>}
                    </span>
                  </button>
                  <AccessChoice value={mixed(sec) ? '' : secOf(sec)} onChange={(v) => setSection(sec, v)} label={sec.label} />
                </div>
                {isOpen && (
                  <ul className="bps-access__fields">
                    {sec.fields.map((f) => (
                      <li key={f} className="bps-access__row">
                        <span className="bps-access__field">{f}</span>
                        <AccessChoice value={fieldOf(sec, f)} onChange={(v) => setField(sec, f, v)} label={f} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Checklist" description="Checks they must tick before finishing." summary={[plural(chosen.length, 'item')]}>
        {chosen.length === 0 && <p className="bps-none">No checks yet.</p>}
        {chosen.map((id) => {
          const it = items.find((i) => i.id === id);
          const req = !optional.includes(id);
          return (
            <div key={id} className="bps-check">
              <div className="bps-check__top">
                <span>{it?.name ?? id}</span>
                <button type="button" className="bps-icon-btn" aria-label="Remove checklist item" title="Remove" onClick={() => set({ checklist: chosen.filter((x) => x !== id), checklistOptional: optional.filter((x) => x !== id) })}>
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="bps-check__foot">
                <span className={`bps-tag bps-tag--${METHOD_TONE[it?.method] ?? 'person'}`}>{it?.method ?? 'Person'}</span>
                <Tick checked={req} onChange={(v) => set({ checklistOptional: v ? optional.filter((x) => x !== id) : [...optional, id] })}>
                  Required
                </Tick>
              </div>
            </div>
          );
        })}
        <button type="button" className="bps-add" data-testid="btn-checklist-add-from-library" onClick={() => setPicking(true)}>
          <Plus size={14} /> Add from library
        </button>
        {picking && (
          <ChecklistLibrary
            items={items}
            chosen={chosen}
            product={context.product}
            onClose={() => setPicking(false)}
            onPick={(id) => {
              set({ checklist: [...chosen, id], checklistOptional: optional.filter((x) => x !== id) });
              setPicking(false);
            }}
          />
        )}
      </Section>

      <Section title="Target time" description="How long this task should take." open={false} summary={[`Due in ${timeText(s.sla || 30, SLA_UNITS, s.slaUnit || 'minutes')}`]}>
        <div className="bps-pair">
          <TextField label="Target SLA" type="number" min={1} value={s.sla} onChange={(e) => set({ sla: e.target.value === '' ? '' : Math.max(1, Number(e.target.value)) })} />
          <SelectField label="Unit" data-testid="prop-part-sla-unit" value={SLA_UNITS.some((u) => u.value === s.slaUnit) ? s.slaUnit : 'hours'} options={SLA_UNITS} onChange={(e) => set({ slaUnit: e.target.value })} />
        </div>
      </Section>
    </>
  );
}

function AccessChoice({ value, onChange, label }) {
  return (
    <div className="bps-access__choice" role="radiogroup" aria-label={`${label}: access`}>
      {ACCESS.map((a) => (
        <button key={a} type="button" role="radio" aria-checked={value === a} className={value === a ? `is-on is-${a === 'Edit' ? 'edit' : a === 'Hidden' ? 'hidden' : 'read'}` : ''} onClick={() => onChange(a)}>
          {a}
        </button>
      ))}
    </div>
  );
}

/* ======================================================================
 * §3 System step (an API from Integrations)
 * ==================================================================== */

// §13.3 the transformation rule preview
function RulePreview({ rule, onClose }) {
  const live = rule.status === 'Active' ? rule.version : (rule.previous?.version ?? rule.version);
  const mappings = rule.status === 'Active' ? (rule.mappings ?? []) : (rule.previous?.values?.mappings ?? rule.mappings ?? []);
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      icon={Eye}
      title={rule.name}
      actions={
        <Button variant="neutral" block={false} onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="bps-preview">
        <p className="bps-preview__top">
          <span>Version {live}</span>
          <span className="bps-tag bps-tag--green">Active</span>
        </p>
        {rule.description && <p className="bps-preview__text">{rule.description}</p>}
        <dl className="bps-preview__facts">
          <div>
            <dt>From (source)</dt>
            <dd>{rule.source}</dd>
          </div>
          <div>
            <dt>To (target)</dt>
            <dd>{targetText(rule)}</dd>
          </div>
          <div>
            <dt>Mappings configured</dt>
            <dd>{rule.mode === 'FreeMarker template' ? 'Template' : plural(mappings.length, 'field')} mapped</dd>
          </div>
        </dl>
      </div>
    </Modal>
  );
}

const targetText = (r) => (r.toKind === 'API request' ? (findBpItem('api', r.target)?.name ?? r.target) : r.target);
// active rules, and rules waiting for approval that still have an active earlier version
const offeredRules = (rules, current) =>
  rules
    .filter((r) => r.status === 'Active' || (r.pending && r.previous) || r.id === current)
    .map((r) => ({ value: r.id, label: r.status === 'Active' && !r.pending ? r.name : `${r.name} · v${r.previous?.version ?? r.version} active`, meta: `${r.source} → ${targetText(r)}`, rule: r }));

function SystemSettings({ b, s, set, onPatch, err }) {
  const navigate = useNavigate();
  const apis = useBpItems('api');
  const events = useBpItems('event');
  const rules = useBpItems('transformationRule');
  const [preview, setPreview] = useState(null);
  const isApi = b.type === 'api';
  const api = isApi ? apis.find((a) => a.id === s.api) : null;
  const ruleName = (id) => rules.find((r) => r.id === id)?.name;
  const later = api?.reply === 'Later';
  const eventName = events.find((e) => e.id === api?.event)?.name ?? 'an event';
  const options = [...(b.type === 'system' && s.action ? [{ value: `action:${s.action}`, label: `${s.action} (Egora action)` }] : []), ...usable(apis, s.api).filter((a) => a.status === 'Active' || a.id === s.api).map((a) => ({ value: a.id, label: a.name }))];
  const ruleOpts = offeredRules(rules, null);

  const pick = (id) => {
    if (id.startsWith('action:')) return;
    const a = apis.find((x) => x.id === id);
    const others = apis.map((x) => x.name);
    onPatch((x) => ({
      ...x,
      type: 'api',
      name: isDefaultName(x.name, ['System step', 'Call API', 'Call an API'], others) ? (a?.name ?? x.name) : x.name,
      settings: {
        ...(x.type === 'api' ? x.settings : {}),
        api: id,
        inputMap: Object.fromEntries((a?.inputs ?? []).map((n) => [n.name, dataFieldFor(n.from)])),
        reply: a?.reply === 'Later' ? 'Later' : 'Now',
        event: a?.event ?? '',
        timeLimit: a?.timeLimit || 2,
        timeUnit: a?.timeUnit === 'minutes' ? 'minutes' : 'hours',
        retries: a?.retries ?? 0,
        failures: a?.failures ?? [],
        requestTransform: x.settings?.requestTransform ?? '',
        responseTransform: x.settings?.responseTransform ?? '',
      },
    }));
    return undefined;
  };
  const map = s.inputMap ?? {};
  const sendRule = ruleName(s.requestTransform);
  const replyRule = ruleName(s.responseTransform);
  const codes = (api?.failures ?? []).map((c) => (c === 'Timeout' ? 'timeout' : c)).join(', ');

  return (
    <>
      <Section title="What it calls" description="An API set up in Integrations." required summary={[api?.name ?? s.action]}>
        <SelectField label="API from Integrations" required data-testid="prop-api-select" value={isApi ? s.api : `action:${s.action}`} options={options} error={err('No API chosen') ?? err('Missing action')} onChange={(e) => pick(e.target.value)} />
        {api && (
          <div className="bps-callline">
            <span className="bps-method">{api.method}</span>
            <code>{api.path}</code>
            <span className={`bps-tag bps-tag--${later ? 'amber' : 'green'}`}>{later ? 'Reply later' : 'Immediate reply'}</span>
          </div>
        )}
      </Section>

      {isApi && (
        <>
          <Section title="Reshape data" description="Optional. Only when the API uses a different layout from Egora." open={Boolean(s.requestTransform || s.responseTransform)} summary={[sendRule ? `Sent via ${sendRule}` : 'Sent as it is', replyRule ? `Reply via ${replyRule}` : 'Reply kept as it is']}>
            <SelectField label="Reshape data before sending (optional)" data-testid="prop-api-req-transform" value={s.requestTransform || 'none'} options={[{ value: 'none', label: 'None – send data as it is' }, ...withCurrent(ruleOpts, s.requestTransform, sendRule)]} onChange={(e) => set({ requestTransform: e.target.value === 'none' ? '' : e.target.value })} />
            {s.requestTransform && (
              <button type="button" className="bps-link" onClick={() => setPreview(s.requestTransform)}>
                <Eye size={13} /> View rule
              </button>
            )}
            <SelectField label="Reshape the reply (optional)" data-testid="prop-api-resp-transform" value={s.responseTransform || 'none'} options={[{ value: 'none', label: 'None – keep the reply as it is' }, ...withCurrent(ruleOpts, s.responseTransform, replyRule)]} onChange={(e) => set({ responseTransform: e.target.value === 'none' ? '' : e.target.value })} />
            {s.responseTransform && (
              <button type="button" className="bps-link" onClick={() => setPreview(s.responseTransform)}>
                <Eye size={13} /> View rule
              </button>
            )}
            <Help>Rules come from Library › Transformation Rules.</Help>
          </Section>

          {api && (
            <Section title="Data sent" description="Where each input comes from." required summary={[plural(api.inputs?.length ?? 0, 'input')]}>
              {sendRule && <Note>The data sent is built by {sendRule}. The inputs below are filled from it.</Note>}
              <div className="bps-map">
                {(api.inputs ?? []).map((n, i) => (
                  <div key={n.name} className="bps-map__row">
                    <span className="bps-map__name">
                      <b>
                        {n.name}
                        {n.required && <i>*</i>}
                      </b>
                      <small>{n.type}</small>
                    </span>
                    <span className="bps-map__from">comes from</span>
                    <Pick className="bps-compact" data-testid={`input-source-${i}`} aria-label={`${n.name} comes from`} value={map[n.name] ?? dataFieldFor(n.from)} onChange={(e) => set({ inputMap: { ...map, [n.name]: e.target.value } })}>
                      {withCurrent(FIELD_OPTIONS, map[n.name]).map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </Pick>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {api && (
            <Section title="Data returned" description="Saved to the workflow for later steps (read-only)." open={false} summary={[plural(api.outputs?.length ?? 0, 'output')]}>
              <ul className="bps-returned">
                {(api.outputs ?? []).map((o) => (
                  <li key={o.field}>
                    <code>{o.field}</code> → <code>{o.saveAs}</code>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {api && (
            <Section title="Timing & retries" description="When the reply comes, and how failures are retried." open={false} summary={[later ? `Waits for ${eventName}` : 'Immediate reply', plural(api.retries ?? 0, 'retry', 'retries')]}>
              <Labelled label="Reply timing">
                <p className="bps-ro">{later ? `Later — waits for ${eventName}` : 'Immediate'}</p>
              </Labelled>
              {later && (
                <>
                  <div className="bps-pair">
                    <TextField label="Wait up to" type="number" min={1} value={s.timeLimit ?? 2} onChange={(e) => set({ timeLimit: e.target.value === '' ? '' : Math.max(1, Number(e.target.value)) })} />
                    <SelectField label="Unit" data-testid="prop-api-timeout-unit" value={s.timeUnit === 'minutes' ? 'minutes' : 'hours'} options={REPLY_UNITS} onChange={(e) => set({ timeUnit: e.target.value })} />
                  </div>
                  <Help>If no reply within this window, card exits to &ldquo;No response&rdquo;.</Help>
                </>
              )}
              <Labelled label="Retries and codes">
                <p className="bps-ro">
                  Retries: {api.retries ?? 0} · Codes: {codes || '—'}
                </p>
              </Labelled>
              <button type="button" className="bps-link" onClick={() => navigate(`${BP_BASE}/integrations?tab=apis`)}>
                Change in Integrations <ExternalLink size={13} />
              </button>
            </Section>
          )}
        </>
      )}
      {preview && <RulePreview rule={rules.find((r) => r.id === preview)} onClose={() => setPreview(null)} />}
    </>
  );
}

/* ======================================================================
 * §4 Transform data
 * ==================================================================== */

const savesAsFor = (rule) => (rule.id === 'TR-001' ? 'mt300Payload' : `${String(targetText(rule)).replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join('')}Payload`);

function TransformSettings({ s, set, err }) {
  const rules = useBpItems('transformationRule');
  const [preview, setPreview] = useState(false);
  const rule = rules.find((r) => r.id === s.rule);
  const pick = (id) => {
    const r = rules.find((x) => x.id === id);
    set({ rule: id, ...(!String(s.saveAs ?? '').trim() && r ? { saveAs: savesAsFor(r) } : {}) });
  };
  return (
    <Section title="Transformation" description="The rule that reshapes the data, and where the result is saved." required summary={[rule ? `${rule.name} → ${s.saveAs || '—'}` : 'No rule chosen']}>
      <RichSelect label="Use rule" required testId="prop-transform-use-rule" value={s.rule} groups={[{ options: offeredRules(rules, s.rule) }]} onChange={pick} placeholder="Choose a rule" />
      {err('No rule chosen') && <p className="field__error">No rule chosen</p>}
      {rule && (
        <p className="bps-ro">
          {rule.source} → {targetText(rule)}
        </p>
      )}
      <TextField label="Saves as" required data-testid="prop-transform-saves-as" placeholder="e.g. mt300Payload" value={s.saveAs ?? ''} maxLength={60} error={err('Missing “Saves as”')} onChange={(e) => set({ saveAs: e.target.value })} />
      <Help>Workflow data name for transformed payload.</Help>
      {rule && (
        <button type="button" className="bps-link" onClick={() => setPreview(true)}>
          <Eye size={13} /> View rule
        </button>
      )}
      {preview && rule && <RulePreview rule={rule} onClose={() => setPreview(false)} />}
    </Section>
  );
}

/* ======================================================================
 * §5 Decision
 * ==================================================================== */

const condText = (when = {}) =>
  Object.entries(when)
    .map(([k, c]) => `${k} ${c.op} ${c.value}${c.value2 ? ` and ${c.value2}` : ''}`)
    .join(' and ');
const answersOf = (r) => (r?.answers?.length ? r.answers : ['Yes', 'No']);
const answerText = (r) => (r.answerKind === 'Yes / no' || answersOf(r).join() === 'Yes,No' ? 'Yes / no' : `${answersOf(r).length} answers: ${answersOf(r).join(', ')}`);

function RuleCard({ rule, product }) {
  const answers = answersOf(rule);
  const rows = rule.rows ?? [];
  const foreign = product && rule.appliesTo?.length && !rule.appliesTo.includes(product);
  return (
    <div className="bps-card">
      <div className="bps-card__top">
        <b>{rule.name}</b>
        <small>
          v{rule.version} · {rule.status}
        </small>
      </div>
      {rule.question && <p className="bps-card__text">{rule.question}</p>}
      <p className="bps-card__muted">Applies to: {rule.appliesTo?.length ? rule.appliesTo.join(', ') : 'All instruments'}{rule.service ? ` · ${rule.service}` : ''}</p>
      {rows.length > 0 && (
        <div className="bps-card__sec">
          <b>In plain words</b>
          <ol>
            {rows.map((r) => (
              <li key={r.id}>
                {r.isDefault || !Object.keys(r.when ?? {}).length ? 'Otherwise' : `If ${condText(r.when)}`} → <b>{r.answer}</b>
              </li>
            ))}
          </ol>
        </div>
      )}
      <div className="bps-card__sec bps-card__paths">
        Paths: <b>{answers.join(' · ')}</b> (one for each answer)
      </div>
      {foreign && <Note tone="amber">This rule is set up for {rule.appliesTo.join(', ')}, not {product}.</Note>}
    </div>
  );
}

function DecisionSettings({ b, s, onPatch, err, context }) {
  const rules = useBpItems('decisionRule');
  const rule = rules.find((r) => r.id === s.rule);
  const product = context.product;
  const action = context.action;

  // one path per answer; steps already on a path with the same name stay on it
  const pathsFor = (r, had) => {
    const answers = answersOf(r);
    const named = answers.map((a) => had.find((p) => p.name === a) ?? newPath(a));
    const kept = had.filter((p) => !answers.includes(p.name) && p.blocks.length);
    return [...named, ...kept];
  };
  const pick = (id) => {
    const r = rules.find((x) => x.id === id);
    onPatch((x) => {
      const paths = pathsFor(r, x.paths ?? []);
      const fallback = r?.rows?.find((w) => w.isDefault)?.answer;
      return { ...x, settings: { ...x.settings, using: 'rule', rule: id, fallback: paths.find((p) => p.name === fallback)?.id ?? '' }, paths };
    });
  };
  const using = (v) => {
    if (v === s.using) return;
    if (v === 'rule') return pick(s.rule || PANEL_DEFAULTS.decisionRule);
    onPatch((x) => {
      const had = x.paths ?? [];
      const ready = had.some((p) => p.condition) && had.some((p) => p.id === x.settings.fallback);
      if (ready) return { ...x, settings: { ...x.settings, using: 'conditions' } };
      const first = newPath(FIRST_CONDITION.path, had[0]?.blocks ?? [], { field: FIRST_CONDITION.field, op: FIRST_CONDITION.op, value: FIRST_CONDITION.value });
      const other = newPath(OTHERWISE_PATH, had.slice(1).flatMap((p) => p.blocks));
      return { ...x, settings: { ...x.settings, using: 'conditions', fallback: other.id }, paths: [first, other] };
    });
    return undefined;
  };

  // rules that fit this workflow's product and action, grouped "{Instrument} · {service}"
  const fits = (r) => (!product || !r.appliesTo?.length || r.appliesTo.includes(product)) && (!action || !r.service || r.service === 'Any service' || r.service === action);
  const offered = rules.filter((r) => r.status !== 'Deactivated' && (fits(r) || r.id === s.rule));
  const groupOf = (r) => `${product ?? r.appliesTo?.[0] ?? 'All instruments'} · ${!r.service || r.service === 'Any service' ? 'any service' : r.service}`;
  const groups = [...new Set(offered.map(groupOf))].map((g) => ({
    label: g,
    options: offered
      .filter((r) => groupOf(r) === g)
      .map((r) => {
        const approved = r.status === 'Active';
        return { value: r.id, label: r.name, meta: approved ? answerText(r) : 'Waiting for approval, can be picked once approved', tag: approved ? null : 'Not approved', disabled: !approved && r.id !== s.rule };
      }),
  }));

  return (
    <>
      <Section title="How it decides" description="Use a rule from the library, or write a simple condition." required summary={[s.using === 'rule' ? 'A rule from the library' : 'A simple condition']}>
        <Labelled label="Decide using">
          <Radios
            value={s.using}
            options={[
              { value: 'rule', label: 'A rule from the library' },
              { value: 'conditions', label: 'A simple condition' },
            ]}
            onChange={using}
          />
        </Labelled>
      </Section>
      {s.using === 'rule' ? (
        <Section title="The rule" description="What the chosen rule does, in plain words." required summary={[rule?.name]}>
          <RichSelect label="Rule" testId="prop-decision-rule-picker" value={s.rule} groups={groups} search="Search rules" onChange={pick} placeholder="Choose a rule" />
          {err('No rule chosen') && <p className="field__error">No rule chosen</p>}
          <Help>
            Showing rules for {product ?? 'every instrument'}
            {action ? ` · ${action}` : ''}. Rules for other instruments are hidden.
          </Help>
          {rule && <RuleCard rule={rule} product={product} />}
        </Section>
      ) : (
        <ConditionPaths b={b} s={s} onPatch={onPatch} />
      )}
    </>
  );
}

function ConditionPaths({ b, s, onPatch }) {
  const paths = b.paths ?? [];
  const fallback = paths.find((p) => p.id === s.fallback) ?? paths.at(-1);
  const rows = paths.filter((p) => p.id !== fallback?.id);
  const setPaths = (next) => onPatch((x) => ({ ...x, paths: next }));
  const patchPath = (id, patch) => setPaths(paths.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const add = () => {
    const np = newPath(`Path ${paths.length + 1}`, [], { ...NEW_CONDITION });
    // new conditions go before Otherwise
    setPaths([...rows, np, ...(fallback ? [fallback] : [])]);
  };
  return (
    <Section title="Conditions and paths" description="Each condition sends the deal down its own path." required summary={[`${plural(paths.length, 'path')} · by condition`]}>
      <div className="bps-cond-head">
        <Help>Checked in order; Otherwise catches the rest.</Help>
        <button type="button" className="bps-link" onClick={add}>
          <Plus size={13} /> Add condition
        </button>
      </div>
      {rows.map((p) => {
        const c = p.condition ?? { field: '', op: 'is above', value: '' };
        return (
          <div key={p.id} className="bps-cond">
            <div className="bps-cond__line">
              <span className="bps-cond__kw">If</span>
              <Pick aria-label="Field" value={c.field} onChange={(e) => patchPath(p.id, { condition: { ...c, field: e.target.value } })}>
                {withCurrent(FIELD_OPTIONS, c.field).map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </Pick>
              {rows.length > 1 && (
                <button type="button" className="bps-icon-btn" aria-label="Remove condition" title={p.blocks.length ? 'Move or remove its steps first' : 'Remove condition'} disabled={p.blocks.length > 0} onClick={() => setPaths(paths.filter((x) => x.id !== p.id))}>
                  <Trash2 size={14} />
                </button>
              )}
            </div>
            <div className="bps-cond__line">
              <Pick aria-label="Operator" value={c.op} onChange={(e) => patchPath(p.id, { condition: { ...c, op: e.target.value } })}>
                {withCurrent(CONDITION_OPERATORS, c.op).map((o) => (
                  <option key={o.value ?? o} value={o.value ?? o}>
                    {o.label ?? o}
                  </option>
                ))}
              </Pick>
              <input className="field__input" aria-label="Value" placeholder="Value" value={c.value ?? ''} onChange={(e) => patchPath(p.id, { condition: { ...c, value: e.target.value } })} />
            </div>
            <div className="bps-cond__line">
              <span className="bps-cond__kw">→ go to</span>
              <input className="field__input" aria-label="Path name" placeholder="Path name" value={p.name} onChange={(e) => patchPath(p.id, { name: e.target.value })} />
            </div>
          </div>
        );
      })}
      {fallback && (
        <div className="bps-cond bps-cond--otherwise">
          <div className="bps-cond__line">
            <Lock size={13} />
            <span className="bps-cond__kw">Otherwise →</span>
            <input className="field__input" aria-label="Fallback path name" placeholder="Fallback path name" value={fallback.name} onChange={(e) => patchPath(fallback.id, { name: e.target.value })} />
            <span className="bps-lock-tag">Locked fallback</span>
          </div>
        </div>
      )}
    </Section>
  );
}

/* ======================================================================
 * §6 Parallel
 * ==================================================================== */

function ParallelSettings({ b, s, set, onPatch }) {
  const paths = b.paths ?? [];
  const setPaths = (next) => onPatch((x) => ({ ...x, paths: next }));
  const any = s.continueWhen === 'Any one path finishes';
  return (
    <>
      <Section title="Paths" description="Each path runs at the same time." required summary={[plural(paths.length, 'path')]}>
        <div className="bps-paths-head">
          <span>{plural(paths.length, 'path')}</span>
          <button type="button" className="bps-link" onClick={() => setPaths([...paths, newPath(`Path ${paths.length + 1}`)])}>
            <Plus size={13} /> Add path
          </button>
        </div>
        {paths.map((p) => (
          <div key={p.id} className="bps-path__name">
            <input className="field__input" aria-label="Path name" value={p.name} onChange={(e) => setPaths(paths.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)))} />
            {paths.length > 2 && (
              <button type="button" className="bps-icon-btn" aria-label="Remove path" title={p.blocks.length ? 'Move or remove its steps first' : 'Remove path'} disabled={p.blocks.length > 0} onClick={() => setPaths(paths.filter((x) => x.id !== p.id))}>
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}
      </Section>
      <Section title="Continue when" description="When the workflow moves on after the paths." summary={[any ? 'Any one path finished' : 'All paths finished']}>
        <Radios
          value={any ? 'Any one path finishes' : 'All paths finish'}
          options={[
            { value: 'All paths finish', label: 'All paths have finished (default)' },
            { value: 'Any one path finishes', label: 'Any one path has finished' },
          ]}
          onChange={(v) => set({ continueWhen: v })}
        />
      </Section>
    </>
  );
}

/* ======================================================================
 * §7 Wait
 * ==================================================================== */

function WaitSettings({ s, set, err, context }) {
  const events = waitEventsFor(context.actionId);
  const eventLabel = /^EVT-/.test(s.event ?? '') ? (findBpItem('event', s.event)?.name ?? s.event) : s.event;
  const mode = s.for ?? 'event';
  useEffect(() => {
    if (mode === 'event' && !s.event) set({ event: events[0] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  const units = (v) => (WAIT_UNITS.some((u) => u.value === v) ? v : 'hours');
  return (
    <Section title="What to wait for" description="An event, a date or a length of time." required summary={[mode === 'event' ? eventLabel : mode === 'date' ? s.dateField : `${s.length} ${s.lengthUnit}`]}>
      <SegmentedControl
        size="sm"
        label="Wait for"
        options={[
          { value: 'event', label: 'Event' },
          { value: 'date', label: 'Date' },
          { value: 'time', label: 'Time' },
        ]}
        value={mode}
        onChange={(v) => set({ for: v })}
      />
      {mode === 'event' && (
        <>
          <SelectField label="Incoming event" required data-testid="prop-wait-event" value={s.event || events[0]} options={withCurrent(events, s.event, eventLabel)} error={err('Missing event')} onChange={(e) => set({ event: e.target.value })} />
          <div className="bps-pair">
            <TextField label="Wait up to" required type="number" min={1} value={s.timeLimit} error={err('No time limit')} onChange={(e) => set({ timeLimit: e.target.value === '' ? '' : Math.max(1, Number(e.target.value)) })} />
            <SelectField label="Unit" data-testid="prop-wait-unit" value={units(s.unit)} options={WAIT_UNITS} onChange={(e) => set({ unit: e.target.value })} />
          </div>
        </>
      )}
      {mode === 'date' && (
        <>
          <SelectField label="Wait until" data-testid="prop-wait-date" value={WAIT_DATES.includes(s.dateField) ? s.dateField : WAIT_DATES[0]} options={WAIT_DATES} onChange={(e) => set({ dateField: e.target.value })} />
          <Labelled label="Plus/minus">
            <div className="bps-inline">
              <input className="field__input bps-num" type="number" aria-label="Plus/minus" value={s.offset ?? 0} onChange={(e) => set({ offset: Math.trunc(Number(e.target.value) || 0) })} />
              <span>business days</span>
            </div>
          </Labelled>
          <Help>Number of business days before or after the target date.</Help>
        </>
      )}
      {mode === 'time' && (
        <div className="bps-pair">
          <TextField label="Wait for" type="number" min={1} value={s.length} onChange={(e) => set({ length: e.target.value === '' ? '' : Math.max(1, Number(e.target.value)) })} />
          <SelectField label="Unit" data-testid="prop-wait-time-unit" value={units(s.lengthUnit)} options={WAIT_UNITS} onChange={(e) => set({ lengthUnit: e.target.value })} />
        </div>
      )}
    </Section>
  );
}

/* ======================================================================
 * §8 Repeat for each
 * ==================================================================== */

function RepeatSettings({ s, set, err }) {
  const number = s.continueWhen === 'A set number finish';
  return (
    <>
      <Section title="What to repeat over" description="The list, and whether items run one by one or together." required summary={[s.list, s.run]}>
        <SelectField label="For each" required data-testid="prop-repeat-for-each" value={s.list || REPEAT_OVER[0]} options={withCurrent(REPEAT_OVER, s.list)} error={err('No list chosen')} onChange={(e) => set({ list: e.target.value })} />
        <Labelled label="Run">
          <SegmentedControl size="sm" label="Run" options={['One after another', 'All at once'].map((v) => ({ value: v, label: v }))} value={s.run} onChange={(v) => set({ run: v })} />
        </Labelled>
      </Section>
      <Section title="Continue when" description="When the workflow moves on." summary={[number ? `${s.count || 1} done` : 'All are done']}>
        <Radios
          value={number ? 'A set number finish' : 'All finish'}
          options={[
            { value: 'All finish', label: 'All are done (default)' },
            { value: 'A set number finish', label: 'A number are done' },
          ]}
          onChange={(v) => set({ continueWhen: v, ...(v === 'A set number finish' && !s.count ? { count: 1 } : {}) })}
        />
        {number && <TextField label="Number" type="number" min={1} value={s.count || 1} onChange={(e) => set({ count: Math.max(1, Number(e.target.value) || 1) })} />}
      </Section>
    </>
  );
}

/* ======================================================================
 * §9 Reusable step
 * ==================================================================== */

// §13.2 the template's steps, read only
function TemplateSteps({ tpl, onClose }) {
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={tpl.name}
      description={`Version ${tpl.version} · read only`}
      actions={
        <Button variant="neutral" block={false} onClick={onClose}>
          Close
        </Button>
      }
    >
      <ol className="bps-tsteps">
        {flatBlocks(tpl.blocks ?? []).map(({ block, depth }) => (
          <li key={block.id} style={{ paddingLeft: depth * 18 }}>
            <StepIcon type={block.type} size={14} />
            <span>
              <b>{block.name || findStepType(block.type)?.label}</b>
              <small>{block.type === 'api' ? 'System step' : findStepType(block.type)?.label}</small>
            </span>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

function ReusableSettings({ s, set, onPatch, err }) {
  const templates = useBpItems('template').filter((t) => t.type === 'Reusable step');
  const [viewing, setViewing] = useState(false);
  const tpl = templates.find((t) => t.id === s.template);
  const inputs = tpl?.inputs ?? [];
  const map = s.inputs && !Array.isArray(s.inputs) ? s.inputs : {};
  const sourceOf = (n) => (n.name in map ? map[n.name] : n.from);
  const pick = (id) => {
    const t = templates.find((x) => x.id === id);
    onPatch((x) => ({
      ...x,
      name: isDefaultName(x.name, ['Reusable step'], templates.map((y) => y.name)) ? (t?.name ?? x.name) : x.name,
      settings: { ...x.settings, template: id, inputs: Object.fromEntries((t?.inputs ?? []).map((n) => [n.name, n.from])) },
    }));
  };
  const missing = inputs.filter((n) => n.required && !sourceOf(n));
  return (
    <>
      <Section title="Sequence" description="A saved step sequence from Templates." required summary={[tpl && `${plural(countSteps(tpl.blocks ?? []), 'block')} · Linked · v${tpl.version}`]}>
        <SelectField label="Pick from Templates → Reusable steps" required data-testid="prop-reusable-template" value={s.template} options={usable(templates, s.template).map((t) => ({ value: t.id, label: `${t.name} (${plural(countSteps(t.blocks ?? []), 'block')})` }))} error={err('No reusable step chosen')} onChange={(e) => pick(e.target.value)} />
        {tpl && (
          <div className="bps-card bps-card--row">
            <div>
              <b>{tpl.name}</b>
              <small>
                {plural(countSteps(tpl.blocks ?? []), 'block')} · Linked · v{tpl.version}
              </small>
            </div>
            <button type="button" className="bps-ghost" onClick={() => setViewing(true)}>
              Open steps
            </button>
          </div>
        )}
      </Section>
      <Section title="Data it needs" description="Where each input comes from." required summary={[plural(inputs.length, 'input'), missing.length > 0 && `${missing.length} missing`]}>
        {inputs.length === 0 && <p className="bps-none">This sequence needs no inputs.</p>}
        <div className="bps-map">
          {inputs.map((n, i) => (
            <div key={n.name}>
              <div className="bps-map__row">
                <span className="bps-map__name">
                  <b>
                    {n.name}
                    {n.required && <i>*</i>}
                  </b>
                  <small>{n.type}</small>
                </span>
                <span className="bps-map__from">comes from</span>
                <Pick className="bps-compact" data-testid={`reusable-inp-${i}`} aria-label={`${n.name} comes from`} value={sourceOf(n)} onChange={(e) => set({ inputs: { ...map, [n.name]: e.target.value } })}>
                  <option value="">Select source…</option>
                  {FIELD_OPTIONS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </Pick>
              </div>
              {n.required && !sourceOf(n) && <p className="field__error">Missing required input {n.name} — choose a source.</p>}
            </div>
          ))}
        </div>
      </Section>
      {viewing && tpl && <TemplateSteps tpl={tpl} onClose={() => setViewing(false)} />}
    </>
  );
}

/* ======================================================================
 * §10 Send message
 * ==================================================================== */

function RecipientPicker({ label, value = [], exclude = [], parties, onChange, testId }) {
  const ref = useRef(null);
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const groups = RECIPIENT_GROUPS.filter((g) => parties || !g.party).map((g) => ({ ...g, items: g.items.filter((i) => !value.includes(i) && !exclude.includes(i)) }));
  const left = groups.reduce((n, g) => n + g.items.length, 0);
  const shown = groups.map((g) => ({ ...g, items: g.items.filter((i) => !needle || i.toLowerCase().includes(needle)) }));
  const any = shown.some((g) => g.items.length);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);
  return (
    <div ref={ref} className="field bps-roles" data-testid={testId}>
      <span className="field__label">{label}</span>
      <div className="bps-chipbox bps-chipbox--input" onClick={() => (inputRef.current?.focus(), setOpen(true))} role="presentation">
        {value.map((r) => (
          <span key={r} className="bps-pchip">
            {r}
            <button type="button" aria-label={`Remove ${r}`} onClick={(e) => (e.stopPropagation(), onChange(value.filter((x) => x !== r)))}>
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          className="bps-chipbox__input"
          placeholder={value.length ? '' : 'Add people, teams or deal parties'}
          value={q}
          onFocus={() => setOpen(true)}
          onChange={(e) => (setQ(e.target.value), setOpen(true))}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !q && value.length) onChange(value.slice(0, -1));
            if (e.key === 'Escape') (e.stopPropagation(), setOpen(false));
          }}
        />
      </div>
      {open && (
        <div className="ms__pop bps-roles__pop">
          <ul className="ms__list">
            {!left ? (
              <li className="ms__none">Everyone is already added.</li>
            ) : !any ? (
              <li className="ms__none">No one matches. Only deal parties and bank staff can receive messages.</li>
            ) : (
              shown.map(
                (g) =>
                  g.items.length > 0 && (
                    <li key={g.group} className="bps-optgroup">
                      <span className="bps-optgroup__label">{g.group}</span>
                      <ul>
                        {g.items.map((i) => (
                          <li key={i}>
                            <button type="button" role="option" aria-selected={false} className="ms__option" onClick={() => (onChange([...value, i]), setQ(''))}>
                              <span className="ms__text">{i}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </li>
                  )
              )
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

function MessageSettings({ s, set, err }) {
  const events = useBpItems('event');
  const channels = s.channels?.length ? s.channels : ['Email'];
  const email = channels.includes('Email');
  const inApp = channels.includes('In-app');
  const to = s.to ?? [];
  const cc = s.cc ?? [];
  const toggle = (c, on) => {
    const next = on ? [...channels, c] : channels.filter((x) => x !== c);
    if (!next.length) return;
    // in-app only reaches bank staff: without email, deal parties leave To and Cc empties
    set({ channels: next, ...(c === 'Email' && !on ? { to: to.filter((x) => !DEAL_PARTIES.includes(x)), cc: [] } : {}) });
  };
  const activeEvents = usable(events, s.event);
  const mode = s.mode ?? 'message';
  const parties = to.some((x) => DEAL_PARTIES.includes(x));
  const how = [email && 'email', inApp && 'in-app'].filter(Boolean).join(' and ');
  return (
    <>
      <Section title="What to send" description="A message to people, or an event for other systems." required summary={[mode === 'message' ? `${channels.join(' + ')} · ${s.template}` : `Event · ${events.find((e) => e.id === s.event)?.name ?? s.eventName ?? ''}`]}>
        <SegmentedControl
          size="sm"
          label="What to send"
          options={[
            { value: 'message', label: 'A message' },
            { value: 'event', label: 'A system event' },
          ]}
          value={mode}
          onChange={(v) => set({ mode: v, ...(v === 'event' && !s.event ? { event: activeEvents[0]?.id ?? '' } : {}) })}
        />
        {mode === 'message' ? (
          <>
            <Labelled label="Send by">
              <div className="bps-ticks bps-ticks--row">
                {['Email', 'In-app'].map((c) => {
                  const on = channels.includes(c);
                  return (
                    <Tick key={c} checked={on} disabled={on && channels.length === 1} title={on && channels.length === 1 ? 'At least one must stay ticked' : undefined} onChange={(v) => toggle(c, v)}>
                      {c}
                    </Tick>
                  );
                })}
              </div>
            </Labelled>
            <Help>Tick both to send the same message both ways. SWIFT messages are sent by a System step.</Help>
            <SelectField label="Template" required data-testid="prop-msg-template" value={s.template} options={withCurrent(MESSAGE_TEMPLATES, s.template)} error={err('Missing message template')} onChange={(e) => set({ template: e.target.value })} />
          </>
        ) : (
          <>
            <SelectField label="Event to send" data-testid="prop-msg-event" value={s.event} options={activeEvents.map((e) => ({ value: e.id, label: e.name }))} error={err('No event chosen')} onChange={(e) => set({ event: e.target.value })} />
            <Help>Tells other systems or workflows that something happened. No one receives a message.</Help>
          </>
        )}
      </Section>
      {mode === 'message' && (
        <Section title="Who gets it" description="Deal parties or bank staff." required summary={[`${to.length} in To, ${cc.length} in Cc`]}>
          <RecipientPicker label={email ? 'To' : 'Send to'} testId="prop-msg-to" value={to} exclude={cc} parties={email} onChange={(v) => set({ to: v })} />
          {err('No one to send to') && <p className="field__error">No one to send to</p>}
          {email && <RecipientPicker label="Cc" testId="prop-msg-cc" value={cc} exclude={to} parties onChange={(v) => set({ cc: v })} />}
          <p className="bps-status">{to.length + cc.length === 0 ? 'Who gets it: No one yet. Add at least one recipient.' : `Who gets it: ${to.length} in To, ${cc.length} in Cc, by ${how}.`}</p>
          {parties && <Help>Deal parties are filled in from each deal&rsquo;s contacts in Counterparty.</Help>}
          {parties && email && inApp && <Help>In-app goes to bank staff only; deal parties get the email.</Help>}
          <Help>Only deal parties and bank staff can receive messages.</Help>
        </Section>
      )}
    </>
  );
}

/* ======================================================================
 * §11 AI agent
 * ==================================================================== */

const ABILITY_ICON = { 'AGT-001': FileSearch, 'AGT-002': ScanText, 'AGT-003': PenLine };
const guessAbility = (text) => (/check|compare|verify/i.test(text) ? 'AGT-001' : /read|fill|extract/i.test(text) ? 'AGT-002' : PANEL_DEFAULTS.agent);
const warningsOf = (text = '') =>
  AGENT_FORBIDDEN.filter((f) => f.words.some((w) => new RegExp(`\\b${w}`, 'i').test(text.replace(/\b(never|don't|do not|won't|not)\s+\w+/gi, '')))).map((f) => `It can't ${f.text}: a person or another step does that.`);

function AgentSettings({ s, set, onPatch, context }) {
  const toast = useToast();
  const agents = useBpItems('aiAgent').filter((a) => a.status === 'Active');
  const allSkills = useBpItems('aiSkill');
  const [editing, setEditing] = useState(!s.applied);
  const [draft, setDraft] = useState(s.instructions ?? '');
  const [ability, setAbility] = useState(s.applied ? s.agent : '');
  const [picked, setPicked] = useState(s.applied ? (s.skills ?? []) : []);
  const [plan, setPlan] = useState(false);
  const [info, setInfo] = useState(null);
  const [details, setDetails] = useState(false);
  const product = context.product;
  const skillsFor = (agentId) => allSkills.filter((k) => k.status === 'Active' && (!product || !k.appliesTo?.length || k.appliesTo.includes(product)) && (!agentId || k.agent === agentId));
  const skills = skillsFor(ability);
  const planAgent = ability || guessAbility(draft);
  const A = AGENT_ABILITIES[planAgent];
  const agentOf = (id) => agents.find((a) => a.id === id) ?? findBpItem('aiAgent', id);

  const apply = () => {
    const a = agentOf(planAgent);
    const spec = AGENT_ABILITIES[planAgent];
    onPatch((x) => ({
      ...x,
      name: isDefaultName(x.name, ['AI agent'], agents.map((y) => y.name)) ? (a?.name ?? x.name) : x.name,
      settings: { ...x.settings, agent: planAgent, instructions: draft.trim(), skills: picked.filter((k) => allSkills.find((y) => y.id === k)?.agent === planAgent), readsFrom: spec.reads.slice(0, 1), checksAgainst: spec.checks, applied: true },
    }));
    setEditing(false);
    setPlan(false);
  };

  const autonomy = AUTONOMY_LEVELS.find((l) => l.value === s.autonomy) ?? AUTONOMY_LEVELS[1];
  const how = (
    <Section title="How much it can do" description="A person always reviews its work." open={false} summary={[autonomy.short, 'Never approves or sends']}>
      <Radios value={autonomy.value} options={AUTONOMY_LEVELS.map((l) => ({ value: l.value, label: l.label, disabled: l.locked, tag: l.locked ? 'Locked' : null, title: l.locked ? 'Available after 3 months of results.' : undefined }))} onChange={(v) => set({ autonomy: v })} />
      <Locked text="Can't count as an approver" tag="Always on" />
      <Locked text="Can't send, post or publish anything itself" tag="Always on" />
      <Help>A Participant step must review the agent&rsquo;s work before any API call or message uses it. You can&rsquo;t publish until one does.</Help>
      <Note>If unavailable, the task continues without it.</Note>
    </Section>
  );

  if (!editing && s.applied) {
    const a = agentOf(s.agent);
    const spec = AGENT_ABILITIES[s.agent] ?? AGENT_ABILITIES[PANEL_DEFAULTS.agent];
    const Icon = ABILITY_ICON[s.agent] ?? Bot;
    const warns = warningsOf(s.instructions);
    const reads = s.readsFrom?.length ? s.readsFrom : spec.reads.slice(0, 1);
    const checks = s.checksAgainst ?? [];
    return (
      <>
        <Section title="What the AI does" description="Tell it in your own words; it proposes the setup." required summary={[a?.name]}>
          <div className="bps-agent">
            <div className="bps-agent__top">
              <span className="bps-agent__icon">
                <Icon size={16} />
              </span>
              <span className="bps-agent__name">
                <b>{spec.ability}</b>
                <small>
                  {a?.name} · v{a?.version ?? 1}
                </small>
              </span>
              <button type="button" className="bps-ghost" onClick={() => (setDraft(s.instructions ?? ''), setAbility(s.agent), setPicked(s.skills ?? []), setPlan(false), setEditing(true))}>
                Edit
              </button>
            </div>
            {s.instructions && <p className="bps-agent__quote">&ldquo;{s.instructions}&rdquo;</p>}
            <div className="bps-chips bps-chips--tight">
              {reads.map((r) => (
                <span key={r} className="bps-chip">
                  Reads: {r}
                </span>
              ))}
              {checks.map((c) => (
                <span key={c} className="bps-chip">
                  Checks: {c}
                </span>
              ))}
              {(s.skills ?? []).map((k) => (
                <span key={k} className="bps-chip bps-chip--green">
                  {allSkills.find((y) => y.id === k)?.name ?? k}
                </span>
              ))}
            </div>
            {warns.map((w) => (
              <Note key={w} tone="amber">
                {w}
              </Note>
            ))}
            <Button variant="neutral" block={false} className="btn--sm" disabled={warns.length > 0} onClick={() => toast(`Sample deal: ${a?.name} gave back ${spec.gives.charAt(0).toLowerCase()}${spec.gives.slice(1)}.`)}>
              Try on a sample deal
            </Button>
            <button type="button" className="bps-link" aria-expanded={details} onClick={() => setDetails((d) => !d)}>
              <ChevronRight size={13} className={details ? 'bps-rot' : ''} /> Details
            </button>
            {details && (
              <div className="bps-agent__details">
                <SelectField label="Reads" value={reads[0]} options={spec.reads} onChange={(e) => set({ readsFrom: [e.target.value] })} />
                <Labelled label="Checks against">
                  <div className="bps-chips bps-chips--tight">
                    {spec.checks.map((c) => {
                      const on = checks.includes(c);
                      return (
                        <button key={c} type="button" className={`bps-pick bps-pick--sm${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => set({ checksAgainst: on ? checks.filter((x) => x !== c) : [...checks, c] })}>
                          {on && <Check size={11} />}
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </Labelled>
              </div>
            )}
          </div>
        </Section>
        {how}
      </>
    );
  }

  return (
    <>
      <Section title="What the AI does" description="Tell it in your own words; it proposes the setup." required summary={[agentOf(s.agent)?.name]}>
        {!plan ? (
          <>
            <div className="bps-line">
              <span className="bps-line__label">Can do</span>
              <div className="bps-line__picks bps-line__picks--scroll">
                {agents.map((a) => {
                  const spec = AGENT_ABILITIES[a.id];
                  const Icon = ABILITY_ICON[a.id] ?? Bot;
                  const on = ability === a.id;
                  return (
                    <span key={a.id} className={`bps-ability${on ? ' is-on' : ''}`}>
                      <button type="button" aria-pressed={on} onClick={() => (setAbility(on ? '' : a.id), setPicked([]))}>
                        <Icon size={13} /> {spec?.ability ?? a.name}
                      </button>
                      <button type="button" className="bps-ability__info" aria-label={`About ${spec?.ability ?? a.name}`} onClick={() => setInfo(info === a.id ? null : a.id)}>
                        <Info size={12} />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
            {info && AGENT_ABILITIES[info] && (
              <div className="bps-infocard">
                <b>
                  {AGENT_ABILITIES[info].ability} · {agentOf(info)?.name}
                </b>
                <dl>
                  <dt>Reads</dt>
                  <dd>{AGENT_ABILITIES[info].reads.join(' · ')}</dd>
                  <dt>Checks against</dt>
                  <dd>{AGENT_ABILITIES[info].checks.join(' · ')}</dd>
                  <dt>Gives back</dt>
                  <dd>{AGENT_ABILITIES[info].gives}</dd>
                  <dt>Won&rsquo;t</dt>
                  <dd>{AGENT_ABILITIES[info].wont.join(' · ')}</dd>
                </dl>
              </div>
            )}
            <div className="bps-line">
              <span className="bps-line__label">Skills</span>
              <div className="bps-line__picks">
                {skills.length ? (
                  skills.map((k) => {
                    const on = picked.includes(k.id);
                    return (
                      <button key={k.id} type="button" className={`bps-pick${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => (setPicked(on ? picked.filter((x) => x !== k.id) : [...picked, k.id]), !ability && setAbility(k.agent))}>
                        {on ? <Check size={12} /> : <Plus size={12} />}
                        {k.name}
                      </button>
                    );
                  })
                ) : (
                  <span className="bps-none">No bank skills for this yet</span>
                )}
              </div>
            </div>
            <div className="bps-prompt">
              <textarea rows={3} maxLength={2000} aria-label="What the AI does" placeholder="Tell the AI what to do at this step…" value={draft} onChange={(e) => setDraft(e.target.value)} />
              <div className="bps-prompt__foot">
                <span className="bps-prompt__reads">
                  <b>Reads:</b> {ability ? AGENT_ABILITIES[ability].reads.join(', ') : 'pick what it can do, or describe it'}
                </span>
                <Button block={false} className="btn--sm" disabled={!draft.trim() && !ability} onClick={() => setPlan(true)}>
                  <Send size={13} /> Send
                </Button>
              </div>
              {(ability || picked.length > 0) && (
                <div className="bps-chips bps-chips--tight">
                  {ability && (
                    <span className="bps-chip bps-chip--x">
                      {AGENT_ABILITIES[ability].ability}
                      <button type="button" aria-label="Remove ability" onClick={() => (setAbility(''), setPicked([]))}>
                        <X size={11} />
                      </button>
                    </span>
                  )}
                  {picked.map((k) => (
                    <span key={k} className="bps-chip bps-chip--green bps-chip--x">
                      {allSkills.find((y) => y.id === k)?.name}
                      <button type="button" aria-label="Remove skill" onClick={() => setPicked(picked.filter((x) => x !== k))}>
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="bps-plan">
            <b>Here&rsquo;s how I&rsquo;ll set up this step</b>
            <dl>
              <dt>Ability</dt>
              <dd>
                {A.ability} · {agentOf(planAgent)?.name} v{agentOf(planAgent)?.version ?? 1}
              </dd>
              <dt>Reads</dt>
              <dd>{A.reads.join(', ')}</dd>
              <dt>Checks against</dt>
              <dd>{A.checks.join(', ')}</dd>
              <dt>Bank skills</dt>
              <dd>{picked.length ? picked.map((k) => allSkills.find((y) => y.id === k)?.name).join(', ') : 'None'}</dd>
              <dt>Gives back</dt>
              <dd>{A.gives}</dd>
            </dl>
            <div className="bps-plan__actions">
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => setPlan(false)}>
                Change request
              </Button>
              <Button block={false} className="btn--sm" onClick={apply}>
                Apply to step
              </Button>
            </div>
          </div>
        )}
        <p className="bps-foot-line">Checks, reads and drafts. Never approves, sends or posts: a person or another step does that.</p>
        <button
          type="button"
          className="bps-link"
          onClick={() => {
            setPlan(false);
            if (s.applied) setEditing(false);
            else (setDraft(s.instructions ?? ''), setAbility(''), setPicked([]));
          }}
        >
          Cancel and keep the current setup
        </button>
      </Section>
      {how}
    </>
  );
}

