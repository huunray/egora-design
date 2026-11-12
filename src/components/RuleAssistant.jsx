import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, Bot, Check, ChevronLeft, ChevronRight, Info, Loader2, Plus, Puzzle, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import SelectField from './SelectField.jsx';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import { ConditionsEditor } from './RuleComposer.jsx';
import { useToast } from './Toast.jsx';
import { useSuccess } from './SuccessDialog.jsx';
import {
  ATTACH_POINT, BLANK_RULE, CATEGORIES, addSkill, createRule, glossaryText, parseGlossaryLine, readsOf, rulePath, showDate, toggleSkill, useRules, validateRule,
} from '../data/rulesEngine.js';
import { ask, guide, jumpTo, startGuide } from '../data/ruleAssistant.js';
import { CURRENT_USER } from '../data/mockData.js';
import './RuleAssistant.css';

const CAN_DO = [
  ['Write conditions', 'Turns your words into IF / AND / OR conditions on the data object’s fields.'],
  ['Fill rule details', 'Sets product class, service, category, data object, legal entity and dates.'],
  ['Name the rule', 'Suggests a code and a description from what the rule checks.'],
  ['Spot duplicates', 'Warns when an existing rule already checks the same thing (Control checks skill).'],
  ['Ask for what’s missing', 'Asks one question at a time until every required field is filled.'],
];
const GUARDRAILS = 'Draft only: it proposes the rule and you submit it. It never approves (a different user must, RUL-010) and never attaches the rule to a record.';
const FORM_KEYS = Object.keys(BLANK_RULE);
const onlyForm = (d) => Object.fromEntries(FORM_KEYS.map((k) => [k, d[k] ?? BLANK_RULE[k]]));
const LABEL = { productClass: 'Product Class', service: 'Service', category: 'Category', dataObject: 'Data Object', code: 'Code', description: 'Description', legalEntity: 'Legal Entity', effectiveFrom: 'Effective From', expires: 'Expires', conditions: 'Conditions' };
const Spinner = (p) => <Loader2 {...p} className="rule-spin" />;
const opening = (skills) => [{ from: 'agent', ...ask('explain', startGuide().draft, skills) }];

/**
 * New rule › Advanced: the rule agent. A guided chat: it asks you to explain the rule, then for each detail in
 * turn (product, sub-category, service, data object, category, conditions, legal entity, dates, name), offering
 * the choices as buttons; you can also type. The rule fills in on the right and is submitted from here.
 */
export default function RuleAssistant() {
  const { skills } = useRules();
  const success = useSuccess();
  const [session, setSession] = useState(startGuide);
  const [messages, setMessages] = useState(() => opening(skills));
  const [text, setText] = useState('');
  const [thinking, setThinking] = useState(false);
  const [adding, setAdding] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checked, setChecked] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const timer = useRef(null);
  const d = session.draft;
  const errors = validateRule(onlyForm(d));
  const missing = Object.keys(errors);
  const explained = session.step !== 'explain';

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, thinking]);

  const push = (...m) => setMessages((list) => [...list, ...m]);
  const later = (fn, said = '') => {
    setThinking(true);
    timer.current = setTimeout(() => {
      setThinking(false);
      fn();
      inputRef.current?.focus();
    }, 400 + Math.min(said.length * 5, 500));
  };

  const say = (raw) => {
    const said = raw.trim();
    if (!said || thinking || submitting) return;
    setText('');
    if (said === 'Submit for approval') return submit();
    push({ from: 'user', text: said });
    const { session: next, reply } = guide(session, said, skills);
    later(() => {
      setSession(next);
      push(...reply.notes.map((n) => ({ from: 'agent', note: true, text: n })), { from: 'agent', ...reply });
    }, said);
  };

  const submit = () => {
    setChecked(true);
    if (missing.length) {
      // go back to the question for the first gap
      const { session: next, reply } = jumpTo(session, missing[0], skills);
      setSession(next);
      push({ from: 'agent', ...reply, text: `Before I can send it for approval: ${Object.values(errors)[0]} ${reply.text}` });
      return inputRef.current?.focus();
    }
    setSubmitting(true);
    timer.current = setTimeout(() => {
      const r = createRule(onlyForm(d), { submit: true, origin: 'Advanced' });
      setSubmitting(false);
      if (!r.ok) return push({ from: 'agent', text: `I couldn’t submit it: ${r.error}` });
      success(`${r.code} was sent for approval. Someone other than ${CURRENT_USER.name} must approve it before it can be used.`, rulePath(r.code));
    }, 1300);
  };
  const restart = () => {
    clearTimeout(timer.current);
    setThinking(false);
    setSession(startGuide());
    setMessages(opening(skills));
    setText('');
    setChecked(false);
  };

  const last = messages.length - 1;
  return (
    <div className="rule-agent-wrap">
      <section className="rule-agent" aria-label="Rule agent">
        <header className="rule-agent__head">
          <span className="rule-agent__tile" aria-hidden="true">
            <Bot size={15} />
          </span>
          <h2>Rule agent</h2>
          <span className="rule-agent__badge" title={GUARDRAILS}>
            <ShieldCheck size={12} />
            Draft only
          </span>
        </header>

        <div className="rule-agent__rows">
          <div className="rule-agent__row">
            <span className="rule-agent__label">Can do</span>
            <ScrollRow>
              {CAN_DO.map(([label, tip]) => (
                <span key={label} className="rule-agent__pill" title={tip}>
                  {label}
                  <Info size={11} />
                </span>
              ))}
            </ScrollRow>
          </div>
        </div>

        <ol className="rule-agent__chat" ref={listRef} aria-live="polite">
          {messages.map((m, i) => (
            <li key={i} className={`rule-bubble rule-bubble--${m.from}${m.note ? ' is-note' : ''}`}>
              {m.from === 'agent' && !m.note && (
                <span className="rule-bubble__avatar" aria-hidden="true">
                  <Bot size={12} />
                </span>
              )}
              <div className="rule-bubble__body">
                <p>{m.text}</p>
                {i === last && !thinking && m.chips?.length > 0 && (
                  <ScrollRow className={`rule-bubble__chips${m.wide ? ' is-examples' : ''}`}>
                    {m.chips.map((c) => (
                      <button key={c} type="button" className={`rule-choice${c === m.picked ? ' is-picked' : ''}${c === 'Submit for approval' ? ' is-primary' : ''}`} onClick={() => say(c)}>
                        {c === m.picked && <Check size={11} strokeWidth={2.8} />}
                        {c}
                      </button>
                    ))}
                  </ScrollRow>
                )}
              </div>
            </li>
          ))}
          {thinking && (
            <li className="rule-bubble rule-bubble--agent">
              <span className="rule-bubble__avatar" aria-hidden="true">
                <Bot size={12} />
              </span>
              <div className="rule-bubble__body">
                <p className="rule-typing" aria-label="The agent is typing">
                  <span />
                  <span />
                  <span />
                </p>
              </div>
            </li>
          )}
        </ol>

        <div className="rule-agent__row rule-agent__skills">
          <span className="rule-agent__label">Skills</span>
          <ScrollRow>
            {skills.map((s) => (
              <button key={s.id} type="button" className={`rule-agent__skill${s.on ? ' is-on' : ''}`} title={s.instructions} aria-pressed={s.on} onClick={() => toggleSkill(s.id)}>
                {s.on ? <Check size={11} strokeWidth={2.8} /> : <Plus size={11} />}
                {s.name}
              </button>
            ))}
            <button type="button" className="rule-agent__skill is-new" onClick={() => setAdding(true)}>
              <Puzzle size={11} />
              Create skill
            </button>
          </ScrollRow>
        </div>

        <form
          className="rule-agent__composer"
          onSubmit={(e) => {
            e.preventDefault();
            say(text);
          }}
        >
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            placeholder={explained ? 'Type your answer, or pick one above…' : 'Explain the rule…'}
            aria-label="Message the rule agent"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                say(text);
              }
            }}
          />
          <button type="submit" className="rule-agent__send" aria-label="Send" disabled={!text.trim() || thinking}>
            <ArrowUp size={14} />
          </button>
        </form>
      </section>

      <Preview
        d={d}
        missing={checked ? missing : []}
        errors={errors}
        actions={
          <>
            <button type="button" className="rule-agent__reset" onClick={restart}>
              <RotateCcw size={13} />
              Start over
            </button>
            <Button block={false} className="btn--sm" onClick={submit} disabled={thinking || submitting}>
              <Send size={14} />
              Submit for approval
            </Button>
          </>
        }
      />

      {adding && <AddSkillModal onClose={() => setAdding(false)} />}
      <Modal open={submitting} onClose={() => {}} icon={Spinner} title="Submitting for approval" description={`Checking ${d.code || 'the rule'} and sending it to the approval queue…`} />
    </div>
  );
}

// A row of chips that scrolls sideways (arrows at the ends, the mouse wheel scrolls it too)
function ScrollRow({ children, className = '' }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdge((e) => (e.left === left && e.right === right ? e : { left, right }));
  };
  useLayoutEffect(measure);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const wheel = (e) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('resize', measure);
    };
  }, []);
  const by = (dx) => ref.current?.scrollBy({ left: dx, behavior: 'smooth' });
  return (
    <div className={`rule-scroll${edge.left ? ' at-left' : ''}${edge.right ? ' at-right' : ''} ${className}`}>
      {edge.left && (
        <button type="button" className="rule-scroll__btn is-left" aria-label="Scroll left" onClick={() => by(-160)}>
          <ChevronLeft size={13} />
        </button>
      )}
      <div className="rule-scroll__track" ref={ref} onScroll={measure}>
        {children}
      </div>
      {edge.right && (
        <button type="button" className="rule-scroll__btn is-right" aria-label="Scroll right" onClick={() => by(160)}>
          <ChevronRight size={13} />
        </button>
      )}
    </div>
  );
}

// The rule as it will be submitted
function Preview({ d, missing, errors, actions }) {
  const need = (k) => missing.includes(k);
  const val = (k, v) => (v ? v : need(k) ? <span className="rule-pv__need">Needed</span> : <span className="rule-pv__empty">—</span>);
  const required = ['productClass', 'service', 'category', 'dataObject', 'code', 'description', 'legalEntity', 'effectiveFrom', 'conditions'];
  const done = required.filter((k) => !errors[k]).length;
  const reads = readsOf(d);
  return (
    <aside className="rule-pv" aria-label="Proposed rule">
      <div className="rule-pv__scroll">
      <div className="rule-pv__head">
        <div className="rule-pv__eyebrow">
          <span>Proposed rule</span>
          {d.code && <code>{d.code}</code>}
          <span className="rule-pv__status">Draft · v1</span>
        </div>
        <h2>{d.description || <span className="rule-pv__empty">Not named yet</span>}</h2>
        <div className="rule-pv__progress" title={`${done} of ${required.length} required items filled`}>
          <span style={{ width: `${(done / required.length) * 100}%` }} />
        </div>
        <small className="rule-pv__count">
          {done} of {required.length} required filled
          {missing.length > 0 && ` · missing: ${missing.map((k) => LABEL[k] ?? k).join(', ')}`}
        </small>
      </div>

      {reads && (
        <p className="rule-pv__reads">
          <b>Reads</b>
          {reads}
        </p>
      )}

      <div className="rule-pv__grid">
        <section>
          <h3>Rule</h3>
          <dl>
            <dt>Product Class</dt>
            <dd>{val('productClass', d.productClass)}</dd>
            <dt>Class SubCategory</dt>
            <dd>{val('subCategory', d.subCategory)}</dd>
            <dt>Service</dt>
            <dd>{val('service', d.service)}</dd>
            <dt>Data Object</dt>
            <dd>{val('dataObject', d.dataObject)}</dd>
            <dt>Category</dt>
            <dd>{val('category', d.category)}</dd>
            <dt>Attaches to</dt>
            <dd>{val('', ATTACH_POINT[d.category])}</dd>
          </dl>
        </section>
        <section>
          <h3>Control</h3>
          <dl>
            <dt>Legal Entity</dt>
            <dd>{val('legalEntity', d.legalEntity)}</dd>
            <dt>Effective From</dt>
            <dd>{val('effectiveFrom', d.effectiveFrom && showDate(d.effectiveFrom))}</dd>
            <dt>Relaxes a control</dt>
            <dd>{d.relaxes ? 'Yes' : 'No'}</dd>
            <dt>Expires</dt>
            <dd>{val('expires', d.expires && showDate(d.expires))}</dd>
            <dt>Reason / authority</dt>
            <dd>{val('reason', d.reason)}</dd>
          </dl>
        </section>
      </div>

      <section className="rule-pv__section">
        <h3>
          Conditions <span className="rule-pv__n">{d.conditions.length}</span>
          {need('conditions') && <span className="rule-pv__need">Needed</span>}
        </h3>
        <ConditionsEditor value={d.conditions} dataObject={d.dataObject} />
      </section>

      {d.explanation && (
        <section className="rule-pv__section">
          <h3>Your explanation</h3>
          <p className="rule-pv__explain">“{d.explanation}”</p>
        </section>
      )}
      </div>
      <footer className="rule-agent__foot">{actions}</footer>
    </aside>
  );
}

// A skill of your own: a name, an optional category it writes, words it should know, and instructions
function AddSkillModal({ onClose }) {
  const toast = useToast();
  const [v, setV] = useState({ name: '', category: '', glossary: '', instructions: '' });
  const [tried, setTried] = useState(false);
  const lines = v.glossary.split('\n').map((l) => l.trim()).filter(Boolean);
  const parsed = lines.map(parseGlossaryLine);
  const errors = {};
  if (!v.name.trim()) errors.name = 'Name is required.';
  const bad = lines.find((_, i) => !parsed[i]);
  if (bad) errors.glossary = `Can’t read “${bad}”. Write it as: phrase => Field operator value.`;
  if (!v.category && !lines.length && !v.instructions.trim()) errors.instructions = 'Give the skill a category, some words or instructions.';
  const err = (k) => (tried ? errors[k] : undefined);
  const save = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    const s = addSkill({ name: v.name, category: v.category, instructions: v.instructions, glossary: parsed });
    toast(`${s.name} created and attached.`);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      icon={Puzzle}
      size="md"
      title="Create skill"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={save}>
            Create skill
          </Button>
        </>
      }
    >
      <div className="rule-compose">
        <TextField label="Name" required maxLength={40} value={v.name} placeholder="e.g. Treasury sales terms" onChange={(e) => setV({ ...v, name: e.target.value })} error={err('name')} />
        <SelectField label="Category it writes" value={v.category || '-'} options={[{ value: '-', label: '[---SELECT---]' }, ...CATEGORIES]} onChange={(e) => setV({ ...v, category: e.target.value === '-' ? '' : e.target.value })} />
        <div className="rule-compose__wide">
          <TextAreaField label="Words it should know" rows={4} value={v.glossary} placeholder={'prime client => Counterparty Type = Corporate\nlarge ticket => Amount (USD eq.) >= 5000000'} onChange={(e) => setV({ ...v, glossary: e.target.value })} error={err('glossary')} />
          {parsed.some(Boolean) && (
            <ul className="rule-gloss">
              {parsed.filter(Boolean).map((g) => (
                <li key={g.phrase}>{glossaryText(g)}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="rule-compose__wide">
          <TextAreaField label="Instructions" rows={2} maxLength={300} value={v.instructions} placeholder="e.g. Rules for the treasury sales desk" onChange={(e) => setV({ ...v, instructions: e.target.value })} error={err('instructions')} />
        </div>
      </div>
    </Modal>
  );
}
