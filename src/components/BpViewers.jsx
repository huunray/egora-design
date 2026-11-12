import { AlertTriangle, Bot, CheckCircle2, Circle, Clock, Cog, GitBranch, GitFork, Hourglass, Inbox, Layers, Loader2, Mail, Plug, Repeat, Shuffle, StopCircle, User, XCircle } from 'lucide-react';
import { AI_OUTPUTS, findDealField, findStepType } from '../config/businessProcess.js';
import { findBpItem } from '../data/bpLibrary.js';
import { formatDateTime } from '../utils/format.js';
import './BpDesigner.css';
import '../pages/BpFlowSteps.css';

/* Read-only pieces shared by the designer, the workflow view page and the run page. */

export const STEP_ICONS = { participant: User, system: Cog, api: Plug, transform: Shuffle, decision: GitBranch, parallel: GitFork, wait: Hourglass, repeat: Repeat, reusable: Layers, message: Mail, agent: Bot };

export function StepIcon({ type, size = 15 }) {
  const Icon = STEP_ICONS[type] ?? Circle;
  return (
    <span className={`bpd-icon bpd-icon--${findStepType(type)?.tone ?? 'slate'}`}>
      <Icon size={size} strokeWidth={1.7} />
    </span>
  );
}

const name = (kind, id) => (id ? (findBpItem(kind, id)?.name ?? id) : '—');
const list = (a) => (a?.length ? a.join(', ') : '—');
const names = (kind, ids) => list((ids ?? []).map((id) => name(kind, id)));
const queueText = (id) => {
  if (!id) return '—';
  const q = findBpItem('queue', id);
  return q ? `${q.name} (${q.code ?? q.id})` : id;
};

// One line under a step's name on the flow
export function stepLine(b) {
  const s = b.settings ?? {};
  switch (b.type) {
    case 'participant':
      return s.queue ? `${s.taskKind} · ${queueText(s.queue)}` : s.taskKind;
    case 'system':
      return s.action || 'No action yet';
    case 'api':
      return s.api ? `${name('api', s.api)}${s.reply === 'Later' ? ' · reply later' : ''}` : 'No API yet';
    case 'transform':
      return s.rule ? name('transformationRule', s.rule) : 'No rule yet';
    case 'decision':
      return s.using === 'rule' ? (s.rule ? name('decisionRule', s.rule) : 'No rule yet') : 'Simple conditions';
    case 'parallel':
      return `${b.paths?.length ?? 0} paths · ${s.continueWhen}`;
    case 'wait':
      return s.for === 'event' ? `For ${name('event', s.event)}` : s.for === 'date' ? `${s.days} day(s) ${s.direction} the ${findDealField(s.dateField)?.label.toLowerCase() ?? 'date'}` : `${s.length || '—'} ${s.lengthUnit}`;
    case 'repeat':
      return s.list ? `For each of the ${String(s.list).toLowerCase()}` : 'No list yet';
    case 'reusable':
      return s.template ? `${name('template', s.template)} · ${s.version === 'Linked' ? 'linked' : `fixed v${s.fixedVersion || 1}`}` : 'No reusable step yet';
    case 'message':
      return s.mode === 'event' ? `Raise ${s.eventName || 'an event'}` : s.template || 'No template yet';
    case 'agent':
      return s.agent ? `${name('aiAgent', s.agent)} · ${s.autonomy}` : 'No agent yet';
    default:
      return '';
  }
}

// [[label, value]] — a step's settings, read only
export function stepSummary(b) {
  const s = b.settings ?? {};
  const out = [['Step type', findStepType(b.type)?.label], ['Step name', b.name || '—']];
  if (b.label) out.push(['Label on the flow', b.label]);
  switch (b.type) {
    case 'participant':
      out.push(['Queue', queueText(s.queue)], ['Task kind', s.taskKind], ['Roles', list(s.roles)], ['Approvals needed', `${s.approvals}${s.approvals > 1 ? ` · ${s.order}` : ''}`], ['Outcomes', list([...(s.outcomes ?? []), ...(s.customOutcomes ?? [])])], ['Reason to reject or return', s.reasonRequired ? 'Required' : 'Optional'], ['Checklist items', names('checklistItem', s.checklist)], ['SLA', `${s.sla} ${s.slaUnit}`], ['Escalate to', queueText(s.escalateTo)], ['Notify', list(s.notify)], ['Form fields', `${s.formDefault}${s.fieldAccess?.length ? ` · ${s.fieldAccess.map((f) => `${findDealField(f.field)?.label ?? f.field}: ${f.access}`).join(', ')}` : ''}`]);
      break;
    case 'system':
      out.push(['Action', s.action || '—'], ['Wait for the response', s.waitForResponse ? 'Yes' : 'No'], ['On failure', s.onFailure === 'A queue' ? queueText(s.failQueue) : s.onFailure], ['Retry automatically', s.retry ? `Yes · ${s.retries} retries` : 'No'], ['Notify roles', list(s.notifyRoles)]);
      break;
    case 'api':
      out.push(['API', name('api', s.api)], ['Inputs', list((s.inputs ?? []).map((r) => `${r.key} ← ${r.value}`))], ['Outputs', list((s.outputs ?? []).map((r) => `${r.key} → ${r.value}`))], ['Reply', s.reply === 'Later' ? `Later · ${name('event', s.event)} within ${s.timeLimit} ${s.timeUnit}` : 'Now'], ['Request transformation', name('transformationRule', s.requestTransform)], ['Response transformation', name('transformationRule', s.responseTransform)], ['Retries', String(s.retries)], ['Failures that count', list(s.failures)], ['On failure', s.onFailure === 'A queue' ? queueText(s.failQueue) : s.onFailure]);
      break;
    case 'transform':
      out.push(['Transformation rule', name('transformationRule', s.rule)], ['Save the result as', s.saveAs || '—'], ['From', s.from], ['To', s.to]);
      break;
    case 'decision': {
      const rule = s.using === 'rule' ? findBpItem('decisionRule', s.rule) : null;
      out.push(['Decide using', s.using === 'rule' ? 'A decision rule' : 'Simple conditions']);
      if (s.using === 'rule') out.push(['Rule', rule?.name ?? '—'], ['Answers it gives', list(rule?.answers)]);
      out.push(['If nothing matches, go to', b.paths?.find((p) => p.id === s.fallback)?.name ?? '—'], ['Paths', list((b.paths ?? []).map((p) => (s.using === 'conditions' && p.condition?.field ? `${p.name} (${findDealField(p.condition.field)?.label} ${p.condition.op} ${p.condition.value})` : p.name)))]);
      break;
    }
    case 'parallel':
      out.push(['Continue when', s.continueWhen], ['Paths', list((b.paths ?? []).map((p) => p.name))]);
      break;
    case 'wait':
      if (s.for === 'event') out.push(['Wait for', 'An event'], ['Event', name('event', s.event)], ['Time limit', `${s.timeLimit || '—'} ${s.unit}`], ['If nothing comes, go to', s.ifNothing]);
      else if (s.for === 'date') out.push(['Wait for', 'A date'], ['Date', `${s.days} day(s) ${s.direction} the ${findDealField(s.dateField)?.label.toLowerCase()}`]);
      else out.push(['Wait for', 'A length of time'], ['Length', `${s.length || '—'} ${s.lengthUnit}`]);
      break;
    case 'repeat':
      out.push(['List', s.list || '—'], ['Run', s.run], ['Continue when', s.continueWhen === 'A set number finish' ? `${s.count || '—'} finish` : s.continueWhen]);
      break;
    case 'reusable':
      out.push(['Reusable step', name('template', s.template)], ['Version', s.version === 'Linked' ? 'Linked: follows new approved versions' : `Fixed to version ${s.fixedVersion || 1}`], ['Inputs', list((s.inputs ?? []).map((r) => `${r.key} ← ${r.value}`))], ['Outputs', list((s.outputs ?? []).map((r) => `${r.key} → ${r.value}`))]);
      break;
    case 'message':
      if (s.mode === 'event') out.push(['Send', 'Raise an event'], ['Event name', s.eventName || '—'], ['Payload fields', list((s.payload ?? []).map((k) => findDealField(k)?.label ?? k))]);
      else out.push(['Send', 'A message'], ['Message template', s.template || '—'], ['Channels', list(s.channels)], ['To', list(s.to)], ['Cc', list(s.cc)]);
      break;
    case 'agent':
      out.push(['Agent', name('aiAgent', s.agent)], ['Autonomy', s.autonomy], ['Instructions', s.instructions || '—'], ['AI skills to use', names('aiSkill', s.skills)], ['Reads from', list(s.readsFrom)], ['Checks against', list(s.checksAgainst)], ['Gives back', AI_OUTPUTS[s.agent] ?? '—']);
      break;
    default:
  }
  const r = b.rules ?? {};
  if (r.late?.on) out.push(["If it's late", [r.late.remind && 'Send a reminder', r.late.escalateTo && `Escalate to ${queueText(r.late.escalateTo)}`].filter(Boolean).join(' · ') || '—']);
  if (r.fail?.on) out.push(['If it fails', r.fail.goTo === 'A queue' ? `Go to ${queueText(r.fail.queue)}` : 'Go to the Exceptions queue']);
  if (r.event?.on) out.push(['If an event happens meanwhile', `${r.event.name || '—'} → ${r.event.then === 'Go to a named step' ? `go to ${r.event.step || '—'}` : r.event.then === 'Go to a queue' ? `go to ${queueText(r.event.queue)}` : 'stop the run'}`]);
  return out;
}

/* ---------- a compact read-only flow (publish history dialog) ---------- */

export function FlowList({ blocks = [], depth = 0 }) {
  if (!blocks.length) return <p className="bpd-none">{depth ? 'No steps on this path.' : 'No steps.'}</p>;
  return (
    <ol className={`bpd-mini${depth ? ' bpd-mini--inner' : ''}`}>
      {blocks.map((b) => (
        <li key={b.id}>
          <div className="bpd-mini__row">
            <StepIcon type={b.type} size={13} />
            <span className="bpd-mini__name">{b.name || findStepType(b.type)?.label}</span>
            <span className="bpd-mini__type">{findStepType(b.type)?.label}</span>
          </div>
          {b.paths?.map((p) => (
            <div key={p.id} className="bpd-mini__path">
              <span className="bpd-path-tag">{p.name}</span>
              <FlowList blocks={p.blocks} depth={depth + 1} />
            </div>
          ))}
          {b.blocks && (
            <div className="bpd-mini__path">
              <span className="bpd-path-tag">For each</span>
              <FlowList blocks={b.blocks} depth={depth + 1} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

/* ---------- run progress (the run page's Progress tab) ---------- */

const STATE = {
  done: { icon: CheckCircle2, tone: 'green', label: 'Done' },
  waiting: { icon: Clock, tone: 'amber', label: 'Waiting' },
  running: { icon: Loader2, tone: 'blue', label: 'Running' },
  failed: { icon: XCircle, tone: 'red', label: 'Failed' },
  retried: { icon: AlertTriangle, tone: 'amber', label: 'Failed, retried' },
  exceptions: { icon: Inbox, tone: 'red', label: 'In the Exceptions queue' },
  stopped: { icon: StopCircle, tone: 'slate', label: 'Stopped' },
  pending: { icon: Circle, tone: 'slate', label: 'Not reached' },
};

const by = (t) => (t.by && t.by !== 'System' ? t.by : 'System');

/**
 * A numbered step flow like Egora's Activity: each step shows its state, what it does, and who did it and when.
 * The paths of a Decision / Parallel / Repeat / Reusable step sit inside its card. Steps not reached yet are listed after.
 */
export function RunProgress({ run }) {
  const top = run.trace.filter((t) => !t.parent);
  const reached = new Set(run.trace.filter((t) => !t.parent).map((t) => t.blockId));
  const notReached = run.status === 'Completed' || run.status === 'Stopped' ? [] : run.blocks.filter((b) => !reached.has(b.id));
  const Step = ({ t, n }) => {
    const st = STATE[t.state] ?? STATE.pending;
    const kids = run.trace.filter((x) => x.parent === t.id);
    const groups = [...new Set(kids.map((k) => k.path))];
    return (
      <li className={`bpr-step bpr-step--${st.tone}`}>
        <span className="bpr-step__num">{n}</span>
        <div className="bpr-step__card">
          <div className="bpr-step__head">
            <StepIcon type={t.type} size={14} />
            <b>{t.name}</b>
            <span className="bpr-step__type">{findStepType(t.type)?.label}</span>
            <span className={`bpr-state bpr-state--${st.tone}`}>
              <st.icon size={13} />
              {st.label}
            </span>
          </div>
          <p className="bpr-step__detail">{t.detail}</p>
          <p className="bpr-step__meta">
            {by(t)} · {formatDateTime(t.at)}
          </p>
          {groups.map((g) => (
            <div key={g} className="bpr-path">
              <span className="bpd-path-tag">{g}</span>
              <ol className="bpr-flow bpr-flow--inner">
                {kids
                  .filter((k) => k.path === g)
                  .map((k, i) => (
                    <Step key={k.id} t={k} n={`${n}.${i + 1}`} />
                  ))}
              </ol>
            </div>
          ))}
        </div>
      </li>
    );
  };
  return (
    <ol className="bpr-flow">
      {top.map((t, i) => (
        <Step key={t.id} t={t} n={i + 1} />
      ))}
      {notReached.map((b, i) => (
        <li key={b.id} className="bpr-step bpr-step--slate is-pending">
          <span className="bpr-step__num">{top.length + i + 1}</span>
          <div className="bpr-step__card">
            <div className="bpr-step__head">
              <StepIcon type={b.type} size={14} />
              <b>{b.name || findStepType(b.type)?.label}</b>
              <span className="bpr-step__type">{findStepType(b.type)?.label}</span>
              <span className="bpr-state bpr-state--slate">
                <Circle size={13} />
                Not reached
              </span>
            </div>
            <p className="bpr-step__detail">{stepLine(b)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
