import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, ChevronDown, ChevronRight, GitBranch, LayoutTemplate, Library, Lock, PenLine, Pencil, Plus, Save, Send, Sparkles, Table2, Trash2, Undo2, Wand2 } from 'lucide-react';
import Button from './Button.jsx';
import Menu from './Menu.jsx';
import { chooseInto, targetForChange } from './BrWhereDialog.jsx';
import Modal from './Modal.jsx';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import SelectField from './SelectField.jsx';
import Checkbox from './Checkbox.jsx';
import BrDecisionEditor from './BrDecisionEditor.jsx';
import { ModalError, Pill, StatusChip, withPath } from './BrWsShared.jsx';
import { BR_VOCABULARY, useCasesForRule } from '../config/businessRules.js';
import {
  analyseTable,
  applyTemplate,
  brAlert,
  decisionTags,
  discardAmendment,
  decisionChangeCount,
  nextDecisionPrefill,
  plainOf,
  removeDecision,
  saveDecision,
  saveTemplate,
  templateBlankCandidates,
  templateInstancePrefill,
  termsForRule,
  testResult,
  testsSummary,
  useBrTemplates,
  useBrVocabulary,
  whereUsed,
} from '../data/businessRules.js';
import { ASSISTANT_PREFILL, draftFromText, ideasFor } from '../utils/brAssistant.js';

/*
 * Rule workspace › Decisions (spec §5.4.1): the decision list on the left, the editor in the centre (with its footer),
 * and the rule assistant, where it's used and the vocabulary on the right; status chips underneath.
 */

const NEW = '__new';
// a decision drafted by the assistant (or carried into a new draft) waits here across the version switch
let carried = null;

const TYPE_LABEL = { list: 'List', number: 'Number', amount: 'Amount', date: 'Date' };
const KIND_ICON = { decision: GitBranch, template: LayoutTemplate, agent: Bot, new: PenLine, table: Table2 };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// slot: the bottom action bar's node (the editor's actions are drawn there); canChange: the user may start or edit a draft
// now (false while a version is with the approver, on retired versions, and for read-only roles)
export function DecisionsTab({ rule, version, params, go, onAdd, onSubmit, onNext, submitReady = false, slot, canChange, lockedBy, onBuildWithAi }) {
  const navigate = useNavigate();
  const vocabulary = useBrVocabulary();
  const templates = useBrTemplates().filter((t) => t.ruleKey === rule.key);
  const terms = useMemo(() => termsForRule(rule), [rule]);
  const isDraft = version.state === 'Draft' && canChange;
  const nChanges = version.amending ? decisionChangeCount(rule, version) : 0;
  const changesText = nChanges === 1 ? '1 change' : `${nChanges} changes`;
  const retired = version.state === 'Retired';

  const savedOf = (id) => version.decisions.find((d) => d.id === id) ?? null;
  const firstId = version.decisions[0]?.id ?? null;
  const initial = () => {
    if (carried && isDraft) {
      const d = carried;
      carried = null;
      return { sel: NEW, work: d };
    }
    const asked = params.get('d');
    const id = savedOf(asked) ? asked : firstId;
    return { sel: id, work: id ? savedOf(id) : null };
  };
  const [{ sel, work }, setEd] = useState(initial);
  const [error, setError] = useState('');
  const [tplSave, setTplSave] = useState(null); // { name, description, paths, error }
  const [tplUse, setTplUse] = useState(null); // { template, name, values, error }

  // ?add=1 → a new, prefilled decision in the editor (unsaved)
  const add = params.get('add');
  useEffect(() => {
    if (!add || !isDraft) return;
    setEd({ sel: NEW, work: nextDecisionPrefill(rule, version) });
    setError('');
    go({ add: null, d: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [add]);

  // a saved decision changed under us (e.g. after Save) → keep the editor in step when nothing is being edited
  const saved = sel && sel !== NEW ? savedOf(sel) : null;
  const dirty = sel === NEW ? true : saved && work ? !same(saved, work) : false;

  const select = (id) => {
    setEd({ sel: id, work: savedOf(id) });
    setError('');
    go({ d: id, add: null });
  };

  const save = ({ silent = false } = {}) => {
    const res = saveDecision(rule.key, version.no, work, { silent });
    if (!res.ok) {
      setError(res.error);
      return null;
    }
    setError('');
    setEd({ sel: res.decision.id, work: res.decision });
    go({ d: res.decision.id });
    return res.decision;
  };
  const saveAndSubmit = () => {
    if (dirty && !save({ silent: true })) return;
    onSubmit(version.no);
  };
  // step 1 of 3: keep what is in the editor, then on to the Decision table
  const saveAndNext = () => {
    if (dirty && !save({ silent: true })) return;
    onNext();
  };
  const notReady = submitReady ? undefined : 'Go through Decision table and Tests & simulation first';
  const discard = () => {
    setError('');
    if (sel === NEW) setEd({ sel: firstId, work: firstId ? savedOf(firstId) : null });
    else setEd({ sel, work: saved });
  };
  const remove = () => {
    const res = removeDecision(rule.key, version.no, sel);
    if (!res.ok) return setError(res.error);
    const next = version.decisions.find((d) => d.id !== sel)?.id ?? null;
    setEd({ sel: next, work: null });
    go({ d: next });
  };
  // keep `work` filled after a remove (the version prop updates on the next render)
  useEffect(() => {
    if (sel && sel !== NEW && !work && savedOf(sel)) setEd({ sel, work: savedOf(sel) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, work, version]);

  // Edit on a non-draft: open or start the draft, same decision selected there
  const edit = async () => {
    const res = await targetForChange(rule.key, version);
    if (!res.ok) return res.cancelled ? null : brAlert('error', res.error);
    go({ v: res.no, d: sel, tab: null }, { keep: false });
  };

  // the assistant's draft → the editor (into the draft; one is started if needed)
  const putInEditor = async (decision) => {
    if (isDraft) {
      setEd({ sel: NEW, work: decision });
      setError('');
      return;
    }
    const res = await targetForChange(rule.key, version);
    if (!res.ok) return res.cancelled ? null : brAlert('error', res.error);
    carried = decision;
    go({ v: res.no, d: null, tab: 'decisions' }, { keep: false });
  };

  // + Add decision ▾ menu
  const addItems = [
    { label: 'New decision', hint: 'Filled in and ready to save', icon: Plus, onClick: onAdd },
    ...templates.map((t) => ({ label: `From template: ${t.name}`, hint: t.description, icon: LayoutTemplate, onClick: () => openTemplate(t) })),
    { label: 'From a use case…', hint: 'Ready-made business scenarios for this rule', icon: Library, onClick: () => navigate(useCasesForRule(rule.key)) },
    version.table
      ? { label: 'Decision-table row', hint: `A new row in "${version.table.name}"`, icon: Table2, onClick: () => toTable('row') }
      : { label: 'Create a decision table', hint: 'Write many similar decisions as rows', icon: Table2, onClick: () => toTable('create') },
  ];
  async function toTable(what) {
    if (isDraft) return go({ tab: 'table', open: what, d: null });
    const res = await targetForChange(rule.key, version);
    if (!res.ok) return res.cancelled ? null : brAlert('error', res.error);
    go({ v: res.no, tab: 'table', open: what }, { keep: false });
  }
  function openTemplate(t) {
    const pre = templateInstancePrefill(t.id);
    setTplUse({ template: t, name: pre?.name ?? t.name, values: pre?.values ?? {}, error: '' });
  }
  const useTemplate = async () => {
    // into the version being changed; on a live rule not being changed yet, ask where it goes
    const into = isDraft ? (version.amending ? 'live' : 'new') : await chooseInto(rule.key);
    if (!into) return;
    if (into.error) return setTplUse((s) => ({ ...s, error: into.error }));
    const res = applyTemplate(tplUse.template.id, { name: tplUse.name, values: tplUse.values, into });
    if (!res.ok) return setTplUse((s) => ({ ...s, error: res.error }));
    setTplUse(null);
    if (res.versionNo === version.no) {
      setEd({ sel: res.decisionId, work: null });
      go({ d: res.decisionId });
    } else go({ v: res.versionNo, d: res.decisionId, tab: null }, { keep: false });
  };

  const openSaveTemplate = () => {
    const cands = templateBlankCandidates(work);
    setTplSave({ name: `${work.name} template`, description: plainOf(work, rule), paths: cands.filter((c) => /value|code$/.test(c.path)).map((c) => c.path), error: '' });
  };
  const doSaveTemplate = () => {
    const res = saveTemplate(rule.key, work, tplSave);
    if (!res.ok) return setTplSave((s) => ({ ...s, error: res.error }));
    setTplSave(null);
  };

  // "Fires in 1 of 12 tests" (the worked example)
  const firesLine = (() => {
    if (!version.tests.length || !work) return '';
    const probe = { ...version, decisions: [...version.decisions.filter((d) => d.id !== work.id), { ...work, id: work.id || '__probe' }] };
    const id = work.id || '__probe';
    const n = version.tests.filter((t) => testResult(rule, probe, t).fired.includes(id)).length;
    return ` Fires in ${n} of ${version.tests.length} tests.`;
  })();

  // list items
  const kindOf = (d) => (d.templateId ? 'template' : d.then?.some((a) => a.type === 'REFER') ? 'agent' : 'decision');
  const items = version.decisions.map((d) => ({ id: d.id, name: d.name, kind: kindOf(d), tags: [...decisionTags(rule, version, d), ...(sel === d.id && dirty ? ['unsaved'] : [])] }));
  if (sel === NEW && work) items.push({ id: NEW, name: work.name || 'New decision', kind: 'new', tags: ['unsaved'] });

  const lockNote =
    version.state === 'Pending approval'
      ? version.amending
        ? `Locked · the change to live v${version.no} is with the approver.`
        : 'Locked · with the approver until it is approved, rejected or withdrawn.'
      : lockedBy
        ? `Locked · v${lockedBy} is with the approver.`
        : version.state === 'Live'
          ? 'Live version · a change goes into this version or a new one.'
          : retired
            ? 'Retired · read-only, kept for Explain.'
            : null;

  return (
    <>
      <div className="br-dec">
        {/* ---------- left: the decisions in this rule ---------- */}
        <aside className="br-dec__list" aria-label="Decisions in this rule">
          <div className="br-dec__head">
            <h3 className="br-side-title">
              Decisions <span>{version.decisions.length}</span>
            </h3>
          </div>
          {items.length > 0 ? (
            <ul className="br-dec__rows">
              {items.map((it) => {
                const Icon = KIND_ICON[it.kind] ?? GitBranch;
                return (
                  <li key={it.id}>
                    <button type="button" className={`br-dec__item${sel === it.id ? ' is-on' : ''}`} onClick={() => (it.id === NEW ? null : select(it.id))} title={it.tags.length ? it.tags.join(' · ') : undefined}>
                      <span className={`br-dec__kind br-dec__kind--${it.kind}`} aria-hidden="true">
                        <Icon size={12} strokeWidth={2} />
                      </span>
                      <span className="br-dec__text">
                        <span className="br-dec__name">{it.name}</span>
                        {it.tags.length > 0 && (
                          <span className="br-dec__meta">
                            {it.tags.map((t) => (
                              <span key={t} className={`br-mtag br-mtag--${t.replace(' ', '-')}`}>
                                {t}
                              </span>
                            ))}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="br-dec__empty">No decisions yet.</p>
          )}
          {canChange && !retired && (
            <div className="br-dec__addrow">
              <Menu
                label="Add decision"
                align="start"
                triggerClassName="br-dec__addbtn"
                trigger={
                  <>
                    <Plus size={14} />
                    Add decision
                    <ChevronDown size={13} />
                  </>
                }
                items={addItems}
              />
            </div>
          )}
          {version.table && (
            <>
              <h3 className="br-side-title br-dec__group">Decision table</h3>
              <ul className="br-dec__rows">
                <li>
                  <button type="button" className="br-dec__item" onClick={() => go({ tab: 'table', d: null })}>
                    <span className="br-dec__kind br-dec__kind--table" aria-hidden="true">
                      <Table2 size={12} strokeWidth={2} />
                    </span>
                    <span className="br-dec__text">
                      <span className="br-dec__name">{version.table.name}</span>
                      <span className="br-dec__meta">
                        <span className="br-mtag">{version.table.rows.length} rows</span>
                        <span className="br-mtag">{version.table.hitPolicy}</span>
                      </span>
                    </span>
                    <ChevronRight size={13} className="br-dec__go" />
                  </button>
                </li>
              </ul>
            </>
          )}
          {lockNote && (
            <p className="br-dec__lock">
              <Lock size={11} />
              {lockNote}
            </p>
          )}
        </aside>

        {/* ---------- centre: the editor ---------- */}
        <section className="br-dec__editor" aria-label="Decision">
          {work ? (
            <>
              {!isDraft && (
                <div className="br-dec__ro-head">
                  <span>
                    <Lock size={13} />
                    {retired ? 'Read-only · retired version' : version.amending ? `Read-only · the change to live v${version.no} is with the approver` : `Read-only · ${{ Live: 'live', 'Pending approval': 'with the approver', Draft: 'draft' }[version.state]} v${version.no}`}
                  </span>
                  {canChange && !retired && (
                    <Button variant="neutral" block={false} className="br-btn-sm" onClick={edit}>
                      <Pencil size={13} />
                      Edit
                    </Button>
                  )}
                </div>
              )}
              <BrDecisionEditor decision={work} rule={rule} vocabulary={vocabulary} ruleTerms={rule.terms} readOnly={!isDraft} onChange={(d) => (setEd({ sel, work: d }), setError(''))} />
              {isDraft && (
                <>
                  {error && (
                    <p className="br-dec__error" role="alert">
                      {error}
                    </p>
                  )}
                  {slot &&
                    createPortal(
                      <>
                        <span className="br-bar__note">
                          {version.amending ? (
                            <>
                              <b>Live v{version.no}</b> · {changesText} waiting for approval · saves into this version.{firesLine}
                            </>
                          ) : (
                            <>
                              <b>Draft v{version.no}</b> · saves into v{version.no}.{firesLine}
                            </>
                          )}
                        </span>
                        <span className="br-bar__btns">
                          {sel !== NEW && (
                            <Button variant="neutral" block={false} className="br-btn-sm br-btn-quiet" onClick={remove}>
                              <Trash2 size={13} />
                              Remove
                            </Button>
                          )}
                          {dirty && (
                            <Button variant="neutral" block={false} className="br-btn-sm br-btn-quiet" onClick={discard}>
                              <Undo2 size={13} />
                              Discard changes
                            </Button>
                          )}
                          {version.amending && !dirty && (
                            <Button variant="neutral" block={false} className="br-btn-sm br-btn-quiet" onClick={() => discardAmendment(rule.key)} title={`Drop every waiting change; live v${version.no} stays as it is`}>
                              <Undo2 size={13} />
                              Discard all changes
                            </Button>
                          )}
                          <Button variant="neutral" block={false} className="br-btn-sm" onClick={openSaveTemplate}>
                            <LayoutTemplate size={13} />
                            Save as template
                          </Button>
                          <Button variant="outline" block={false} className="br-btn-sm" onClick={() => save()}>
                            <Save size={13} />
                            Save decision
                          </Button>
                          <Button variant="neutral" block={false} className="br-btn-sm" onClick={saveAndNext}>
                            Next
                            <ChevronRight size={13} />
                          </Button>
                          <Button block={false} className="br-btn-sm" disabled={!submitReady} title={notReady} onClick={saveAndSubmit}>
                            <Send size={13} />
                            Submit for approval
                          </Button>
                        </span>
                      </>,
                      slot
                    )}
                </>
              )}
            </>
          ) : (
            <div className="br-dec__blank">
              {isDraft &&
                slot &&
                createPortal(
                  <>
                    <span className="br-bar__note">
                      <b>{version.amending ? `Live v${version.no}` : `Draft v${version.no}`}</b> · {version.amending ? `${changesText} waiting for approval · ` : ''}pick a decision or add one
                    </span>
                    <span className="br-bar__btns">
                      <Button variant="neutral" block={false} className="br-btn-sm" onClick={onNext}>
                        Next
                        <ChevronRight size={13} />
                      </Button>
                      <Button block={false} className="br-btn-sm" disabled={!submitReady} title={notReady} onClick={() => onSubmit(version.no)}>
                        <Send size={13} />
                        Submit for approval
                      </Button>
                    </span>
                  </>,
                  slot
                )}
              <p>{version.table ? `This version's decisions are in the decision table "${version.table.name}".` : 'No decision selected.'}</p>
              {canChange && !retired && (
                <Button block={false} className="br-btn-sm" onClick={onAdd}>
                  <Plus size={14} />
                  Add decision
                </Button>
              )}
            </div>
          )}
        </section>

        {/* ---------- right: assistant, where it's used, vocabulary ---------- */}
        <aside className="br-dec__side">
          {canChange && !retired && <Assistant
              rule={rule}
              vocabulary={terms}
              taken={version.decisions.map((d) => d.name)}
              onPut={putInEditor}
              onBuild={
                // Tier 3: keep the described decision, then the AI builds everything else
                rule.tier === 3 && isDraft && onBuildWithAi
                  ? (decision) => {
                      if (decision) saveDecision(rule.key, version.no, decision, { silent: true });
                      onBuildWithAi();
                    }
                  : null
              }
            />}
          <WhereUsed rule={rule} />
          <VocabCard terms={terms} />
        </aside>
      </div>

      <WorkspaceChips rule={rule} version={version} />

      {/* Save as template */}
      <Modal
        open={Boolean(tplSave)}
        onClose={() => setTplSave(null)}
        size="md"
        icon={LayoutTemplate}
        title="Save as template"
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setTplSave(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={doSaveTemplate}>
              Save template
            </Button>
          </>
        }
      >
        <ModalError error={tplSave?.error} />
        <TextField label="Template name" required value={tplSave?.name ?? ''} onChange={(e) => setTplSave((s) => ({ ...s, name: e.target.value, error: '' }))} />
        <TextAreaField label="Description" required rows={2} value={tplSave?.description ?? ''} onChange={(e) => setTplSave((s) => ({ ...s, description: e.target.value, error: '' }))} />
        <div className="field">
          <span className="field__label">Values that become blanks</span>
          <div className="br-ticks">
            {tplSave &&
              templateBlankCandidates(work).map((c) => (
                <Checkbox
                  key={c.path}
                  label={
                    <>
                      {c.label} <span className="br-mono">{Array.isArray(c.value) ? c.value.join(', ') : String(c.value)}</span>
                    </>
                  }
                  checked={tplSave.paths.includes(c.path)}
                  onChange={(e) => setTplSave((s) => ({ ...s, error: '', paths: e.target.checked ? [...s.paths, c.path] : s.paths.filter((p) => p !== c.path) }))}
                />
              ))}
          </div>
        </div>
      </Modal>

      {/* New decision from template */}
      <Modal
        open={Boolean(tplUse)}
        onClose={() => setTplUse(null)}
        size="md"
        icon={LayoutTemplate}
        title="New decision from template"
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setTplUse(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={useTemplate}>
              Create decision
            </Button>
          </>
        }
      >
        {tplUse && <TemplateFields state={tplUse} setState={setTplUse} rule={rule} />}
      </Modal>
    </>
  );
}

/* ---------- New decision from template: name + one field per blank, with a live "Reads" line ---------- */

export function TemplateFields({ state, setState, rule }) {
  const t = state.template;
  const set = (k, v) => setState((s) => ({ ...s, error: '', values: { ...s.values, [k]: v } }));
  let preview = t.body;
  for (const b of t.blanks) preview = withPath(preview, b.path, b.type === 'number' ? Number(state.values[b.key]) : state.values[b.key]);
  return (
    <>
      <ModalError error={state.error} />
      <TextField label="Decision name" required value={state.name} onChange={(e) => setState((s) => ({ ...s, name: e.target.value, error: '' }))} />
      <div className="br-tpl-grid">
        {t.blanks.map((b) =>
          b.type === 'list' ? (
            <SelectField key={b.key} label={b.label} required options={b.values ?? []} value={state.values[b.key] ?? ''} onChange={(e) => set(b.key, e.target.value)} />
          ) : (
            <TextField
              key={b.key}
              label={b.label}
              required
              inputMode={b.type === 'number' ? 'decimal' : undefined}
              value={state.values[b.key] ?? ''}
              onChange={(e) => set(b.key, b.type === 'code' ? e.target.value.toUpperCase() : e.target.value)}
            />
          )
        )}
      </div>
      <p className="br-reads">
        <b>Reads</b> {plainOf(preview, rule)}
      </p>
    </>
  );
}

/* ---------- right column ---------- */

function Assistant({ rule, vocabulary, taken, onPut, onBuild }) {
  const ideas = useMemo(() => ideasFor(rule, vocabulary), [rule, vocabulary]);
  const [text, setText] = useState(() => ideas[0] ?? ASSISTANT_PREFILL);
  const [placed, setPlaced] = useState('');
  // the draft follows the sentence as it is typed: what it understood, what it didn't, and the decision it would add
  const out = useMemo(() => draftFromText(text, rule, vocabulary, taken), [text, rule, vocabulary, taken]);
  const tier = rule.tier ?? 1;
  const conds = out.decision?.when.conds ?? [];
  const actions = out.decision?.then ?? [];
  const word = (c) => {
    const t = vocabulary.find((x) => x.id === c.term);
    const op = { '=': 'is', '!=': 'is not', '>': 'above', '>=': 'at least', '<': 'below', '<=': 'at most', in: 'is one of' }[c.op] ?? c.op;
    return `${t?.label ?? c.term} ${op} ${[].concat(c.value).join(', ')}`;
  };
  const doWord = (a) => (a.type === 'SET' ? `Set ${a.output} to ${a.value}` : a.type === 'REASON' ? `Add reason ${a.code} (${a.severity})` : a.type === 'REFER' ? `Refer to ${a.agent}` : a.type);
  const put = () => {
    if (!out.decision) return;
    onPut(out.decision);
    setPlaced(out.decision.name);
    brAlert('info', `"${out.decision.name}" is in the editor. Change anything you like, then press Save decision.`);
  };
  return (
    <section className="br-side-card br-assist br-assist2">
      <div className="br-assist2__head">
        <h3 className="br-side-title">
          <Sparkles size={13} />
          Rule assistant
        </h3>
        <span className={`br-assist2__tier is-t${tier}`}>{tier === 3 ? 'T3 · AI builds' : tier === 2 ? 'T2 · AI proposes, you decide' : 'T1 · Suggestions'}</span>
      </div>
      <ol className="br-assist2__steps" aria-label="How it works">
        <li className={text.trim() ? 'is-done' : 'is-now'}>Describe</li>
        <li className={out.decision ? (placed ? 'is-done' : 'is-now') : ''}>Check</li>
        <li className={placed ? 'is-now' : ''}>{onBuild ? 'AI builds' : 'Adjust and save'}</li>
      </ol>
      <textarea
        className="br-assist__input"
        rows={3}
        value={text}
        placeholder={`Say what should happen, e.g. ${ideas[0] ?? 'Block deals above 5 million'}`}
        onChange={(e) => (setText(e.target.value), setPlaced(''))}
        aria-label="Describe the decision"
      />
      {ideas.length > 0 && (
        <div className="br-assist2__ideas" aria-label="Ideas for this rule">
          {ideas.map((x) => (
            <button key={x} type="button" className={`br-assist2__idea${x === text ? ' is-on' : ''}`} onClick={() => (setText(x), setPlaced(''))}>
              <Wand2 size={11} />
              {x}
            </button>
          ))}
        </div>
      )}
      {text.trim() && (
        <div className={`br-assist2__preview${out.decision ? '' : ' is-empty'}`}>
          {out.decision ? (
            <>
              <span className="br-assist2__name">{out.decision.name}</span>
              <div className="br-assist2__row">
                <span className="br-assist2__tag is-if">IF</span>
                <span className="br-assist2__chips">
                  {conds.map((c, i) => (
                    <span key={i} className="br-assist2__chip">
                      {word(c)}
                    </span>
                  ))}
                </span>
              </div>
              <div className="br-assist2__row">
                <span className="br-assist2__tag is-then">THEN</span>
                <span className="br-assist2__chips">
                  {actions.map((a, i) => (
                    <span key={i} className="br-assist2__chip is-then">
                      {doWord(a)}
                    </span>
                  ))}
                </span>
              </div>
            </>
          ) : null}
          {out.missed.map((m) => (
            <p key={m} className="br-assist2__miss">
              {m}
            </p>
          ))}
        </div>
      )}
      <div className="br-assist__row">
        {onBuild ? (
          <Button variant="outline" block={false} className="br-btn-sm" onClick={() => onBuild(out.decision)}>
            <Sparkles size={13} />
            Allow T3 build
          </Button>
        ) : (
          <Button block={false} className="br-btn-sm" disabled={!out.decision} onClick={put}>
            <Sparkles size={13} />
            {placed ? 'Put it in again' : 'Use this decision'}
          </Button>
        )}
        {text && (
          <Button variant="neutral" block={false} className="br-btn-sm" onClick={() => (setText(''), setPlaced(''))}>
            Clear
          </Button>
        )}
      </div>
    </section>
  );
}

// the rule's vocabulary: the first five terms, the rest behind "Show all"
function VocabCard({ terms }) {
  const [all, setAll] = useState(false);
  const shown = all ? terms : terms.slice(0, 5);
  return (
    <section className="br-side-card">
      <h3 className="br-side-title">
        Vocabulary for this rule <span>{terms.length}</span>
      </h3>
      <ul className="br-vocab">
        {shown.map((t) => (
          <li key={t.id} title={`${t.label} · ${TYPE_LABEL[t.type]} · ${t.source}`}>
            <span>{t.label}</span>
            <small>
              {TYPE_LABEL[t.type]} · {t.source}
            </small>
          </li>
        ))}
      </ul>
      <div className="br-side-foot">
        {terms.length > 5 && (
          <button type="button" className="br-link" onClick={() => setAll((x) => !x)}>
            {all ? 'Show fewer' : `Show all ${terms.length}`}
          </button>
        )}
        <Link to={BR_VOCABULARY} className="br-link br-side-more">
          All terms <ChevronRight size={12} />
        </Link>
      </div>
    </section>
  );
}

function WhereUsed({ rule }) {
  const w = whereUsed(rule);
  const [all, setAll] = useState(false);
  const attached = w.books.filter((b) => b.books.length);
  return (
    <section className="br-side-card">
      <h3 className="br-side-title">Where it’s used</h3>
      <p className="br-side-text">{w.text}</p>
      {attached.length > 0 && (
        <ul className="br-books">
          {(all ? attached : attached.slice(0, 3))
            .map((b) => (
              <li key={b.decisionId}>
                <span className="br-mono">{b.decisionName}</span>
                <small>{b.books.map((x) => x.name).join(', ')}</small>
              </li>
            ))}
        </ul>
      )}
      {attached.length > 3 && (
        <div className="br-side-foot">
          <button type="button" className="br-link" onClick={() => setAll((x) => !x)}>
            {all ? 'Show fewer' : `Show all ${attached.length}`}
          </button>
        </div>
      )}
    </section>
  );
}

/* ---------- status chips under the workspace ---------- */

export function WorkspaceChips({ rule, version }) {
  const chips = [];
  if (version.table) {
    const a = analyseTable(version.table);
    const issues = a.lines.filter((l) => l.level !== 'info').length;
    chips.push(a.tone === 'green' ? <StatusChip key="t">No conflicts in the decision table</StatusChip> : <StatusChip key="t" tone={a.tone}>{issues === 1 ? '1 issue in the decision table' : `${issues} issues in the decision table`}</StatusChip>);
  }
  if (version.tests.length) {
    const s = testsSummary(rule, version);
    chips.push(s.failing ? <StatusChip key="r" tone="red">{s.failing === 1 ? '1 test fails' : `${s.failing} tests fail`}</StatusChip> : <StatusChip key="r">All {s.total} tests pass</StatusChip>);
    const n = s.uncovered.filter((u) => u.kind !== 'default').length;
    chips.push(n ? <StatusChip key="c" tone="amber">{n === 1 ? '1 decision without a test' : `${n} decisions without a test`}</StatusChip> : <StatusChip key="c">Every decision has a test</StatusChip>);
  }
  if (!chips.length) return null;
  return (
    <div className="br-chiprow">
      {chips}
      {version.state !== 'Draft' && <Pill tone="grey">v{version.no}</Pill>}
    </div>
  );
}
