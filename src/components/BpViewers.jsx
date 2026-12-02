import { AlertTriangle, ArrowLeftRight, Bot, CheckCircle2, Circle, Clock, Columns3, GitFork, Globe, Inbox, Layers, Loader2, RotateCw, Send, StopCircle, User, XCircle } from 'lucide-react';
import { AI_OUTPUTS, findDealField, findStepType } from '../config/businessProcess.js';
import { findBpItem } from '../data/bpLibrary.js';
import { formatDateTime } from '../utils/format.js';
import './BpDesigner.css';
import '../pages/BpFlowSteps.css';

/* Read-only pieces shared by the designer, the workflow view page and the run page. */

// §1.4 of the panel document
export const STEP_ICONS = { participant: User, system: Globe, api: Globe, transform: ArrowLeftRight, decision: GitFork, parallel: Columns3, wait: Clock, repeat: RotateCw, reusable: Layers, message: Send, agent: Bot };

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

// a unit for reading: "3 business days", "30 minutes"
const unitText = (n, unit = '') => `${n} ${Number(n) === 1 ? String(unit).replace(/s$/, '') : unit}`;
const AUTONOMY = { Advise: 'Advise only — a person decides', Suggest: 'Suggest — a person accepts or changes it', Autonomous: 'Act on its own within limits' };
const ACCESS_TEXT = { Edit: 'All editable', Editable: 'All editable', 'Read only': 'All read only', 'Read-only': 'All read only', Hidden: 'All hidden' };
const eventText = (id) => (/^EVT-/.test(id ?? '') ? name('event', id) : id || '—');
const queueShort = (id) => (id ? (findBpItem('queue', id)?.name ?? id) : '—');

// One line under a step's name on the flow (and in the list view): the card summary of the panel document (§1.3)
export function stepLine(b) {
  const s = b.settings ?? {};
  switch (b.type) {
    case 'participant':
      return [queueShort(s.queue), s.roles?.[0]].filter(Boolean).join(' · ');
    case 'system':
      return s.action || 'No API chosen';
    case 'api': {
      const api = findBpItem('api', s.api);
      if (!api) return 'No API chosen';
      return `${api.name} · ${api.reply === 'Later' ? 'Later' : 'Immediate'}${s.requestTransform ? ` · uses ${name('transformationRule', s.requestTransform)}` : ''}`;
    }
    case 'transform':
      return s.rule ? `${name('transformationRule', s.rule)} → ${s.saveAs || '—'}` : 'No rule chosen';
    case 'decision':
      return s.using === 'rule' ? (s.rule ? `Rule: ${name('decisionRule', s.rule)}` : 'No rule chosen') : `${b.paths?.length ?? 0} paths · by condition`;
    case 'parallel':
      return `${b.paths?.length ?? 0} paths · ${s.continueWhen === 'Any one path finishes' ? 'Any' : 'All'} finished`;
    case 'wait':
      if (s.for === 'date') {
        const n = Number(s.offset) || 0;
        return `Waits for date: ${s.dateField || 'Value date'}${n ? ` (${n > 0 ? '+' : '−'}${Math.abs(n)} business days)` : ''}`;
      }
      if (s.for === 'time') return `Waits for: ${unitText(s.length || '—', s.lengthUnit)}`;
      return `Waits for: ${eventText(s.event)} · up to ${unitText(s.timeLimit || '—', s.unit)}`;
    case 'repeat':
      return `For each ${s.list || '—'} · ${s.run === 'One after another' ? 'one after another' : 'all at once'}`;
    case 'reusable': {
      const t = findBpItem('template', s.template);
      return t ? `${countAll(t.blocks)} blocks · Linked · v${t.version}` : 'No sequence chosen';
    }
    case 'message': {
      if (s.mode === 'event') return `Event · ${s.event ? name('event', s.event) : s.eventName || '—'}`;
      const to = s.to ?? [];
      return [(s.channels ?? []).join(' + '), s.template, to.length ? `To: ${to[0]}${to.length > 1 ? ` +${to.length - 1}` : ''}` : 'To: no one', (s.cc ?? []).length ? `Cc ${s.cc.length}` : ''].filter(Boolean).join(' · ');
    }
    case 'agent':
      return AUTONOMY[s.autonomy] ?? s.autonomy ?? '';
    default:
      return '';
  }
}
const countAll = (blocks = []) => blocks.reduce((n, x) => n + 1 + countAll(x.blocks) + (x.paths ?? []).reduce((m, p) => m + countAll(p.blocks), 0), 0);
const mapText = (m) => (m && !Array.isArray(m) ? list(Object.entries(m).map(([k, v]) => `${k} ← ${v || '—'}`)) : '—');

// [[label, value]] — a step's settings, read only
export function stepSummary(b) {
  const s = b.settings ?? {};
  const out = [['Step type', b.type === 'api' ? 'System step' : findStepType(b.type)?.label], ['Step name', b.name || '—']];
  if (b.label) out.push(['Label on the flow', b.label]);
  switch (b.type) {
    case 'participant': {
      const changes = Object.keys(s.sectionAccess ?? {}).length + (Array.isArray(s.fieldAccess) ? s.fieldAccess.length : Object.keys(s.fieldAccess ?? {}).length);
      out.push(
        ['Queue', queueText(s.queue)],
        ['Who in the queue can do it', list(s.roles)],
        ['What they do', s.taskKind],
        ...(s.taskKind !== 'Input' ? [['Outcomes allowed', list((s.outcomes ?? []).map((o) => (o === 'Approve' && s.taskKind === 'Review' ? 'Pass on' : o)))], ['Reason required when rejecting or returning', s.reasonRequired ? 'Yes' : 'No'], ['Approvals needed', `${s.approvals ?? 1}${(s.approvals ?? 1) > 1 ? ` · ${s.order}` : ''}`]] : []),
        ['What they can change', `${ACCESS_TEXT[s.formDefault] ?? 'Default'}${changes ? ` · ${changes} changes` : ''}`],
        ['Checklist', names('checklistItem', s.checklist)],
        ['Target time', unitText(s.sla, s.slaUnit)]
      );
      break;
    }
    case 'system':
      out.push(['Action', s.action || '—']);
      break;
    case 'api':
      out.push(['API', name('api', s.api)], ['Reshape data before sending', s.requestTransform ? name('transformationRule', s.requestTransform) : 'None'], ['Reshape the reply', s.responseTransform ? name('transformationRule', s.responseTransform) : 'None'], ['Data sent', mapText(s.inputMap)], ['Wait up to', findBpItem('api', s.api)?.reply === 'Later' ? unitText(s.timeLimit, s.timeUnit) : 'Immediate reply']);
      break;
    case 'transform':
      out.push(['Use rule', name('transformationRule', s.rule)], ['Saves as', s.saveAs || '—']);
      break;
    case 'decision': {
      const rule = s.using === 'rule' ? findBpItem('decisionRule', s.rule) : null;
      out.push(['Decide using', s.using === 'rule' ? 'A rule from the library' : 'A simple condition']);
      if (s.using === 'rule') out.push(['Rule', rule?.name ?? '—'], ['Answers', list(rule?.answers)]);
      out.push(['Paths', list((b.paths ?? []).map((p) => (s.using === 'conditions' && p.condition?.field ? `${p.name} (${findDealField(p.condition.field)?.label ?? p.condition.field} ${p.condition.op} ${p.condition.value})` : p.id === s.fallback && s.using === 'conditions' ? `${p.name} (otherwise)` : p.name)))]);
      break;
    }
    case 'parallel':
      out.push(['Continue when', s.continueWhen === 'Any one path finishes' ? 'Any one path has finished' : 'All paths have finished'], ['Paths', list((b.paths ?? []).map((p) => p.name))]);
      break;
    case 'wait':
      out.push(['Wait for', stepLine(b)]);
      break;
    case 'repeat':
      out.push(['For each', s.list || '—'], ['Run', s.run], ['Continue when', s.continueWhen === 'A set number finish' ? `${s.count || 1} are done` : 'All are done']);
      break;
    case 'reusable':
      out.push(['Sequence', name('template', s.template)], ['Data it needs', mapText(s.inputs)]);
      break;
    case 'message':
      if (s.mode === 'event') out.push(['What to send', 'A system event'], ['Event', s.event ? name('event', s.event) : s.eventName || '—']);
      else out.push(['What to send', 'A message'], ['Send by', list(s.channels)], ['Template', s.template || '—'], ['To', list(s.to)], ['Cc', list(s.cc)]);
      break;
    case 'agent':
      out.push(['Agent', name('aiAgent', s.agent)], ['Instruction', s.instructions || '—'], ['Bank skills', names('aiSkill', s.skills)], ['Reads', list(s.readsFrom)], ['Checks against', list(s.checksAgainst)], ['Gives back', AI_OUTPUTS[s.agent] ?? '—'], ['How much it can do', AUTONOMY[s.autonomy] ?? s.autonomy]);
      break;
    default:
  }
  if (['participant', 'api', 'system', 'reusable'].includes(b.type)) {
    const r = b.rules ?? {};
    out.push(['If late', `${r.late?.remind ? 'Remind · ' : ''}Escalate to ${queueShort(r.late?.escalateTo || 'BOA03')}`]);
    out.push(['If it fails', r.fail?.goTo === 'resend' ? 'Carry on and flag for resend' : `Go to ${queueShort(/^[A-Z]{3}\d/.test(r.fail?.goTo ?? '') ? r.fail.goTo : 'EXC07')}`]);
    if (r.event?.on) out.push(['If something happens meanwhile', `${eventText(r.event.event ?? r.event.name)} → stop this step`]);
  }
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
