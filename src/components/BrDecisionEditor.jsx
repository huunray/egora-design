import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Trash2, X } from 'lucide-react';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import {
  ACTION_TYPES,
  AGENTS,
  EXCEPTION_TYPES,
  EXC_CLASSES,
  OPERATORS_BY_TYPE,
  SEVERITIES,
  condJoin,
  defaultActionFor,
  defaultValueFor,
  isComparable,
  newAction,
  newCondition,
  nextUnusedTerm,
  outputOf,
  outputValueDefault,
  plainLanguage,
  setOutputs,
  termOf,
} from '../utils/brLogic.js';
import './BrDecisionEditor.css';
import { vocabularyFor } from '../data/brProductClasses.js';
import { Select } from './Dropdown.jsx';
import { Input } from './DatePicker.jsx';

/*
 * Configuration › Business Rules: one decision (spec §5.4.1, centre panel).
 * The fields block, then the configuration canvas (IF · THEN on a soft grey board), then the live sentence. Each condition
 * after the first starts with an AND / OR dropdown; each action starts with a DO / ELSE dropdown (ELSE runs when the
 * conditions don't hold). There is no All / Any switch and no any-of group any more (older decisions keep theirs).
 * Pure: everything comes in through props, every change goes out through onChange(nextDecision).
 * Every change fills in a valid value at once, so the decision can always be saved without typing.
 *
 * Props: decision, rule ({ key, owner, outputs }), vocabulary (terms), readOnly, onChange,
 *        ruleTerms? (term ids to offer first), agents? (Refer to an AI agent list)
 */

const fmtDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : v || '—');
const fmtNum = (v) => {
  const n = Number(String(v ?? '').replace(/,/g, ''));
  return String(v ?? '').trim() !== '' && Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 6 }) : v || '—';
};

/* ---------- compact inline inputs (read-only: a quiet token) ---------- */

function Tok({ children, tone }) {
  return <span className={`br-tok${tone ? ` br-tok--${tone}` : ''}`}>{children}</span>;
}

function MiniSelect({ value, options, onChange, label, readOnly, tone, className = '' }) {
  const opts = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  if (readOnly) return <Tok tone={tone}>{opts.find((o) => o.value === value)?.label ?? (value || '—')}</Tok>;
  return (
    <span className={`br-in br-in--select ${className}`}>
      <Select aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {opts.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </span>
  );
}

function MiniInput({ value, onChange, label, type = 'text', readOnly, placeholder, mono, display }) {
  if (readOnly) return <Tok tone={mono ? 'mono' : undefined}>{display ?? (value || '—')}</Tok>;
  return (
    <span className={`br-in${mono ? ' br-in--mono' : ''}`}>
      <Input aria-label={label} type={type} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </span>
  );
}

// "is one of": a small chip button that opens a tick list
function MiniMulti({ value = [], options, onChange, label, readOnly }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  if (readOnly) return <Tok>{value.length ? value.join(', ') : '—'}</Tok>;
  const toggle = (v) => {
    const next = value.includes(v) ? value.filter((x) => x !== v) : options.filter((o) => o === v || value.includes(o));
    if (next.length) onChange(next); // never empty: the condition stays complete
  };
  const shown = value.slice(0, 2);
  return (
    <span className="br-multi" ref={ref}>
      <button type="button" className="br-in br-in--select br-multi__btn" aria-label={label} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="br-multi__chips">
          {shown.map((v) => (
            <span key={v} className="br-multi__chip">
              {v}
            </span>
          ))}
          {value.length > 2 && <span className="br-multi__more">+{value.length - 2}</span>}
        </span>
        <ChevronDown size={13} aria-hidden="true" />
      </button>
      {open && (
        <span className="br-multi__pop" role="listbox" aria-multiselectable="true">
          {options.map((o) => {
            const on = value.includes(o);
            return (
              <button key={o} type="button" role="option" aria-selected={on} className={`br-multi__opt${on ? ' is-on' : ''}`} onClick={() => toggle(o)}>
                <span className="br-multi__box">{on && <Check size={11} strokeWidth={3} />}</span>
                {o}
              </button>
            );
          })}
        </span>
      )}
    </span>
  );
}

// the word at the start of a row (AND / OR, DO / ELSE) as a small dropdown pill; a quiet pill when read-only
function JoinPick({ value, options, onChange, readOnly, label }) {
  if (readOnly) return <span className={`br-join br-join--${value.toLowerCase()}`}>{value}</span>;
  return (
    <span className={`br-join br-join--${value.toLowerCase()} br-join--pick`}>
      <Select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </Select>
      <ChevronDown size={11} aria-hidden="true" />
    </span>
  );
}

/* ---------- one condition ---------- */

function ConditionRow({ cond, join, onJoin, vocabulary, readOnly, onChange, onRemove, canRemove }) {
  const term = termOf(vocabulary, cond.term);
  const type = term?.type ?? 'list';
  const ops = OPERATORS_BY_TYPE[type] ?? OPERATORS_BY_TYPE.list;
  const comparable = isComparable(term);
  const peers = vocabulary.filter((t) => t.id !== cond.term && t.type === type && t.status !== 'Deprecated');
  const termOptions = vocabulary.filter((t) => t.status !== 'Deprecated' || t.id === cond.term).map((t) => ({ value: t.id, label: t.label }));

  const pickTerm = (id) => onChange({ ...newCondition(termOf(vocabulary, id)), ...(cond.join ? { join: cond.join } : {}) });
  const pickOp = (op) => {
    if (op === 'in') {
      const first = Array.isArray(cond.value) ? cond.value : [cond.value].filter(Boolean);
      const more = (term?.values ?? []).filter((v) => !first.includes(v));
      onChange({ ...cond, op, against: 'VALUE', term2: undefined, value: [...first, ...more].slice(0, Math.max(2, first.length)) });
    } else if (cond.op === 'in') onChange({ ...cond, op, value: (Array.isArray(cond.value) ? cond.value[0] : cond.value) ?? defaultValueFor(term, op) });
    else onChange({ ...cond, op });
  };
  const pickAgainst = (against) =>
    onChange(against === 'TERM' && peers.length ? { ...cond, against, term2: peers[0].id, value: undefined } : { ...cond, against: 'VALUE', term2: undefined, value: defaultValueFor(term, cond.op) });

  let valueCell;
  if (cond.against === 'TERM')
    valueCell = <MiniSelect label="Other term" readOnly={readOnly} tone="term" value={cond.term2} options={peers.map((t) => ({ value: t.id, label: t.label }))} onChange={(v) => onChange({ ...cond, term2: v })} />;
  else if (type === 'list' && cond.op === 'in')
    valueCell = <MiniMulti label="Values" readOnly={readOnly} value={[].concat(cond.value ?? [])} options={term?.values ?? []} onChange={(v) => onChange({ ...cond, value: v })} />;
  else if (type === 'list')
    valueCell = <MiniSelect label="Value" readOnly={readOnly} value={cond.value} options={cond.value && !(term?.values ?? []).includes(cond.value) ? [cond.value, ...(term?.values ?? [])] : (term?.values ?? [])} onChange={(v) => onChange({ ...cond, value: v })} />;
  else
    valueCell = (
      <MiniInput
        label="Value"
        readOnly={readOnly}
        type={type === 'date' ? 'date' : 'text'}
        value={cond.value}
        display={type === 'date' ? fmtDate(cond.value) : fmtNum(cond.value)}
        onChange={(v) => onChange({ ...cond, value: type === 'date' ? v : v.replace(/[^\d.,-]/g, '') })}
      />
    );

  return (
    <div className={`br-row br-row--cond${readOnly ? ' is-ro' : ''}`}>
      {onJoin ? <JoinPick label="And or or" value={join} options={['AND', 'OR']} readOnly={readOnly} onChange={onJoin} /> : <span className={`br-join br-join--${join.toLowerCase()}`}>{join}</span>}
      <div className="br-row__cells">
        <MiniSelect label="Term" readOnly={readOnly} tone="term" className="br-cell--term" value={cond.term} options={termOptions} onChange={pickTerm} />
        <MiniSelect label="Operator" readOnly={readOnly} tone="op" className="br-cell--op" value={cond.op} options={ops.map((o) => ({ value: o.op, label: o.label }))} onChange={pickOp} />
        {comparable && !readOnly && (
          <MiniSelect
            label="Compare with"
            className="br-cell--against"
            value={cond.against}
            options={[{ value: 'VALUE', label: 'A value' }, ...(peers.length ? [{ value: 'TERM', label: 'Another term' }] : [])]}
            onChange={pickAgainst}
          />
        )}
        <span className="br-cell--value">{valueCell}</span>
      </div>
      {!readOnly && (
        <button type="button" className="br-x" aria-label="Remove condition" title="Remove condition" disabled={!canRemove} onClick={onRemove}>
          <X size={14} />
        </button>
      )}
    </div>
  );
}

/* ---------- one action ---------- */

function ActionRow({ action, word, onWord, rule, decision, agents, readOnly, onChange, onRemove, canRemove }) {
  const outputs = setOutputs(rule);
  const typeSelect = (
    <MiniSelect
      label="Action"
      readOnly={readOnly}
      tone="act"
      className="br-cell--type"
      value={action.type}
      options={ACTION_TYPES.map((a) => ({ value: a.type, label: a.label }))}
      onChange={(t) => onChange({ ...newAction(t, rule, { ...decision, then: decision.then.filter((a) => a !== action) }), ...(action.branch ? { branch: action.branch } : {}) })}
    />
  );
  let cells;
  if (action.type === 'SET') {
    const out = outputOf(rule, action.output);
    cells = (
      <>
        <MiniSelect label="Output" readOnly={readOnly} tone="term" value={action.output} options={outputs.map((o) => o.name)} onChange={(name) => onChange({ ...action, output: name, value: outputValueDefault(outputOf(rule, name)) })} />
        <span className="br-word">to</span>
        {out?.values?.length ? (
          <MiniSelect label="Output value" readOnly={readOnly} value={action.value} options={out.values} onChange={(v) => onChange({ ...action, value: v })} />
        ) : (
          <MiniInput label="Output value" readOnly={readOnly} value={action.value} placeholder={`e.g. ${outputValueDefault(out)}`} onChange={(v) => onChange({ ...action, value: v })} />
        )}
      </>
    );
  } else if (action.type === 'REASON') {
    cells = (
      <>
        <MiniInput label="Reason code" mono readOnly={readOnly} value={action.code} onChange={(v) => onChange({ ...action, code: v.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })} />
        <MiniSelect label="Severity" readOnly={readOnly} tone={`sev-${(action.severity ?? '').toLowerCase()}`} value={action.severity} options={SEVERITIES} onChange={(v) => onChange({ ...action, severity: v })} />
      </>
    );
  } else if (action.type === 'REFER') {
    cells = <MiniSelect label="Agent" readOnly={readOnly} tone="agent" value={action.agent} options={agents.includes(action.agent) || !action.agent ? agents : [action.agent, ...agents]} onChange={(v) => onChange({ ...action, agent: v })} />;
  } else {
    cells = (
      <>
        <MiniSelect label="Exception class" readOnly={readOnly} value={action.excClass} options={EXC_CLASSES} onChange={(v) => onChange({ ...action, excClass: v })} />
        <MiniSelect label="Exception type" readOnly={readOnly} value={action.excType} options={EXCEPTION_TYPES.includes(action.excType) || !action.excType ? EXCEPTION_TYPES : [action.excType, ...EXCEPTION_TYPES]} onChange={(v) => onChange({ ...action, excType: v })} />
      </>
    );
  }
  return (
    <div className={`br-row br-row--act${readOnly ? ' is-ro' : ''}`}>
      {/* the first action is always DO; each later one is AND (same branch) or ELSE (runs when the conditions don't hold) */}
      {onWord ? <JoinPick label="And or else" value={word} options={['AND', 'ELSE']} readOnly={readOnly} onChange={onWord} /> : <span className="br-join br-join--do">DO</span>}
      <div className="br-row__cells">
        {typeSelect}
        {cells}
      </div>
      {!readOnly && (
        <button type="button" className="br-x" aria-label="Remove action" title="Remove action" disabled={!canRemove} onClick={onRemove}>
          <X size={14} />
        </button>
      )}
    </div>
  );
}

function Adder({ children, onClick }) {
  return (
    <button type="button" className="br-add" onClick={onClick}>
      <Plus size={13} />
      {children}
    </button>
  );
}

/* ---------- the editor ---------- */

export default function BrDecisionEditor({ decision, rule, vocabulary: allTerms = [], readOnly = false, onChange, ruleTerms, agents = AGENTS }) {
  if (!decision) return null;
  // the fields (and Product class values) are the rule's calling module's own: Limits fields for a Limits rule…
  // Product class lists what the rule's calling module deals with (limit types for Limits, payment types for Payments…)
  const used = [...(decision.when?.conds ?? []), ...(decision.when?.groups ?? []).flatMap((g) => g.conds ?? [])].flatMap((c) => [c.term, c.term2]).filter(Boolean);
  const vocabulary = vocabularyFor(allTerms, rule?.module, used);
  const when = decision.when ?? { mode: 'ALL', conds: [], groups: [] };
  const then = decision.then ?? [];
  const put = (patch) => onChange?.({ ...decision, ...patch });
  const putWhen = (patch) => put({ when: { ...when, ...patch } });
  const topJoin = when.mode === 'ANY' ? 'OR' : 'AND';
  const setJoin = (i, j) => putWhen({ conds: when.conds.map((x, k) => (k === i ? { ...x, join: j } : x)) });
  const condCount = (when.conds?.length ?? 0) + (when.groups ?? []).reduce((n, g) => n + (g.conds?.length ?? 0), 0);

  const setCond = (i, c) => putWhen({ conds: when.conds.map((x, j) => (j === i ? c : x)) });
  const removeCond = (i) => putWhen({ conds: when.conds.filter((_, j) => j !== i) });
  const addCond = () => putWhen({ conds: [...(when.conds ?? []), { ...newCondition(nextUnusedTerm(decision, vocabulary, ruleTerms)), join: 'AND' }] });
  const setGroup = (gi, g) => putWhen({ groups: when.groups.map((x, j) => (j === gi ? g : x)) });
  const removeGroup = (gi) => putWhen({ groups: when.groups.filter((_, j) => j !== gi) });
  const setAction = (i, a) => put({ then: then.map((x, j) => (j === i ? a : x)) });
  // actions read DO, AND…, then ELSE, AND…: a row's word is ELSE where the branch turns to the otherwise branch
  const branchOf = (a) => (a?.branch === 'ELSE' ? 'ELSE' : 'DO');
  const actionWord = (i) => (i === 0 ? 'DO' : branchOf(then[i]) === branchOf(then[i - 1]) ? 'AND' : 'ELSE');
  // ELSE turns this row and the rows after it to the otherwise branch; AND puts this row on the branch above it
  const setWord = (i, w) => put({ then: then.map((x, j) => (j < i ? x : j === i ? { ...x, branch: w === 'ELSE' ? 'ELSE' : branchOf(then[i - 1]) } : w === 'ELSE' ? { ...x, branch: 'ELSE' } : x)) });
  const removeAction = (i) => put({ then: then.filter((_, j) => j !== i).map((x, j) => (j === 0 && x.branch === 'ELSE' ? { ...x, branch: 'DO' } : x)) });
  const addAction = () => put({ then: [...then, { ...defaultActionFor(rule, decision), ...(branchOf(then.at(-1)) === 'ELSE' ? { branch: 'ELSE' } : {}) }] });

  return (
    <div className={`br-ed${readOnly ? ' br-ed--ro' : ''}`}>
      {/* the decision's own details */}
      {readOnly ? (
        <dl className="br-ed__facts">
          <div className="br-ed__fact br-ed__fact--wide">
            <dt>Decision name</dt>
            <dd>{decision.name}</dd>
          </div>
          <div className="br-ed__fact">
            <dt>Effective from</dt>
            <dd>{fmtDate(decision.effective)}</dd>
          </div>
          <div className="br-ed__fact">
            <dt>Priority</dt>
            <dd>{decision.priority ?? '—'}</dd>
          </div>
          <div className="br-ed__fact br-ed__fact--wide">
            <dt>Description</dt>
            <dd>{decision.description || '—'}</dd>
          </div>
        </dl>
      ) : (
        <div className="br-ed__fields">
          <div className="br-ed__f br-ed__f--name">
            <TextField label="Decision name" required value={decision.name ?? ''} onChange={(e) => put({ name: e.target.value })} />
          </div>
          <div className="br-ed__f">
            <TextField label="Effective from" required type="date" value={decision.effective ?? ''} onChange={(e) => put({ effective: e.target.value })} />
          </div>
          <div className="br-ed__f">
            <TextField label="Priority" inputMode="numeric" value={String(decision.priority ?? '')} onChange={(e) => put({ priority: e.target.value.replace(/\D/g, '') === '' ? '' : Number(e.target.value.replace(/\D/g, '')) })} />
          </div>
          <div className="br-ed__f br-ed__f--desc">
            <TextAreaField label="Description" required rows={2} value={decision.description ?? ''} onChange={(e) => put({ description: e.target.value })} />
          </div>
        </div>
      )}

      {/* the configuration canvas */}
      <div className="br-canvas" aria-label="Decision logic">
        <section className="br-stage">
          <header className="br-stage__head">
            <span className="br-stage__tag br-stage__tag--if">If</span>
            <span className="br-stage__count">{condCount === 1 ? '1 condition' : `${condCount} conditions`}</span>
          </header>
          <div className="br-stage__body">
            {(when.conds ?? []).map((c, i) => (
              <ConditionRow key={i} cond={c} join={condJoin(when, i)} onJoin={i === 0 ? undefined : (j) => setJoin(i, j)} vocabulary={vocabulary} readOnly={readOnly} canRemove={condCount > 1} onChange={(nc) => setCond(i, nc)} onRemove={() => removeCond(i)} />
            ))}
            {(when.groups ?? []).map((g, gi) => (
              <div key={gi} className="br-group">
                <div className="br-group__head">
                  <span className={`br-join br-join--${(when.conds?.length || gi ? topJoin : 'IF').toLowerCase()}`}>{when.conds?.length || gi ? topJoin : 'IF'}</span>
                  <span className="br-group__title">{g.mode === 'ALL' ? 'All of these' : 'Any of these'}</span>
                  {!readOnly && (
                    <button type="button" className="br-group__remove" onClick={() => removeGroup(gi)}>
                      <Trash2 size={12} />
                      Remove group
                    </button>
                  )}
                </div>
                <div className="br-group__body">
                  {(g.conds ?? []).map((c, ci) => (
                    <ConditionRow
                      key={ci}
                      cond={c}
                      join={ci === 0 ? (g.mode === 'ALL' ? 'ALL' : 'ANY') : g.mode === 'ALL' ? 'AND' : 'OR'}
                      vocabulary={vocabulary}
                      readOnly={readOnly}
                      canRemove={g.conds.length > 1}
                      onChange={(nc) => setGroup(gi, { ...g, conds: g.conds.map((x, j) => (j === ci ? nc : x)) })}
                      onRemove={() => setGroup(gi, { ...g, conds: g.conds.filter((_, j) => j !== ci) })}
                    />
                  ))}
                  {!readOnly && (
                    <Adder onClick={() => setGroup(gi, { ...g, conds: [...g.conds, newCondition(nextUnusedTerm(decision, vocabulary, ruleTerms))] })}>Condition</Adder>
                  )}
                </div>
              </div>
            ))}
            {!condCount && <p className="br-stage__empty">No conditions yet.</p>}
            {!readOnly && (
              <div className="br-adders">
                <Adder onClick={addCond}>Condition</Adder>
              </div>
            )}
          </div>
        </section>

        <section className="br-stage br-stage--last">
          <header className="br-stage__head">
            <span className="br-stage__tag br-stage__tag--then">Then</span>
            <span className="br-stage__count">{then.length === 1 ? '1 action' : `${then.length} actions`}</span>
          </header>
          <div className="br-stage__body">
            {then.map((a, i) => (
              <ActionRow key={i} action={a} word={actionWord(i)} onWord={i === 0 ? undefined : (w) => setWord(i, w)} rule={rule} decision={decision} agents={agents} readOnly={readOnly} canRemove={then.length > 1} onChange={(na) => setAction(i, na)} onRemove={() => removeAction(i)} />
            ))}
            {!then.length && <p className="br-stage__empty">No actions yet.</p>}
            {!readOnly && (
              <div className="br-adders">
                <Adder onClick={addAction}>Action</Adder>
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="br-plain">
        <span className="br-plain__label">In plain language</span>
        <p className="br-plain__text">{plainLanguage(decision, rule, vocabulary)}</p>
      </div>
    </div>
  );
}

