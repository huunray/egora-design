import { CheckCircle2, FlaskConical, Plus, X, XCircle } from 'lucide-react';
import { useRef } from 'react';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import TextAreaField from './TextAreaField.jsx';
import ToggleField from './ToggleField.jsx';
import MultiSelectField from './MultiSelectField.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import BpDesigner from './BpDesigner.jsx';
import { activeBpItems, bpItems, findBpItem, skillTestPasses, skillTestsKey } from '../data/bpLibrary.js';
import { BP_ACTIONS, BP_BRANCHES, BP_CALENDARS, BP_CURRENCIES, BP_PRODUCTS, BP_ROLES, BP_TEAMS, CHECKS_AGAINST, DEAL_FIELDS, FIELD_OPERATORS, dealField } from '../data/bpLibrarySeeds.js';
import './KeyValueEditor.css';
import { Select } from './Dropdown.jsx';

/*
 * The form of every Business Process library item: blank values, the sections (shared by the create page and
 * the in-place edit on the view page), validation, and the editors the sections use (rows, decision table,
 * mappings, tests).
 */

/* ---------- option lists ---------- */

export const QUEUE_TYPES = ['Input', 'Review', 'Authorise'];
export const HAND_OUT = [
  { value: 'Pick up', label: 'Pick up: people claim' },
  { value: 'In turn', label: 'In turn: round robin' },
  { value: 'Least busy', label: 'Least busy: fewest open tasks' },
];
export const SLA_UNITS = ['hours', 'business days'];
export const TAKE_OVER = ['Supervisors', 'Same role', 'Supervisors, then the same role after N hours'];
export const ANSWER_KINDS = ['Yes / no', 'Several named answers'];
export const MATCH_POLICIES = [
  { value: 'First match', label: 'First match' },
  { value: 'Only one match', label: 'Only one match: more than one is an error' },
  { value: 'All matches', label: 'All matches' },
];
export const TR_MODES = ['Visual mapping', 'FreeMarker template'];
export const TR_FROM = ['Workflow data', 'Sample JSON'];
export const TR_TO = ['API request', 'Message', 'Sample JSON'];
export const FILL_TYPES = ['Source field', 'Whole object', 'List', 'Fixed value', 'Lookup', 'Condition', 'Join fields'];
export const FIELD_TRANSFORMS = ['None', 'Upper case', 'Date format', 'Number format', 'Default value', 'Join fields'];
export const TR_MESSAGES = ['SWIFT MT300', 'SWIFT MT320', 'SWIFT MT103', 'SWIFT MT202', 'pacs.008', 'pacs.009'];
export const API_ROUTES = ['Direct', 'Via the integration layer'];
export const API_METHODS = ['GET', 'POST', 'PUT', 'DELETE'];
export const API_REPLY = ['Immediately', 'Later'];
export const API_FAILURES = ['4XX', '5XX', 'Timeout'];
export const TIME_UNITS = ['minutes', 'hours', 'business days'];
export const FIELD_TYPES = ['String', 'Number', 'Amount', 'Currency', 'Date', 'Boolean', 'List'];
export const EVENT_SOURCES = ['Kafka', 'HTTP', 'SWIFT gateway', 'Customer portal', 'Core banking webhook'];
export const MATCHED_BY = ['Deal reference', 'UETR', 'Message reference', 'Posting reference', 'Customer number'];
export const AUTH_TYPES = ['None', 'API key', 'OAuth 2.0', 'Basic', 'Mutual TLS'];
export const CHECK_METHODS = [
  { value: 'Person', label: 'Person: ticks it' },
  { value: 'Rule', label: 'Rule: a decision rule must give a pass value' },
  { value: 'API', label: 'API: a call must meet a pass condition' },
];
export const ON_FAIL = [
  { value: 'Block', label: 'Block: the task can’t go on' },
  { value: 'Override', label: 'Override: named roles may continue with a reason' },
];
export const TEMPLATE_TYPES = ['Starting point', 'Reusable step'];
const INPUT_SOURCES = [...DEAL_FIELDS.map((f) => f.label), 'Transformation result', 'Fixed value'];

const opts = (items) => items.map((r) => ({ value: r.id, label: `${r.name} (${r.id})` }));

/* ---------- blank values ---------- */

export function bpBlank(kind, preset = {}) {
  const blank = {
    queue: { name: '', code: '', type: '', purpose: '', roles: [], branches: ['All branches'], handOut: '', limitTasks: false, tasksPerPerson: '', sla: '', slaUnit: 'hours', workingHours: '08:00 – 17:00', calendar: 'Nigeria public holidays', remindAfter: '', escalateTo: '', supervisors: [], currencyMode: 'All', currencies: [], amountMode: 'Any', amountLimit: '', claimVisibility: 'Everyone', takeOver: 'Supervisors', takeOverHours: '', autoRelease: 'Never', autoReleaseHours: '' },
    decisionRule: { name: '', service: '', question: '', appliesTo: [], answerKind: '', answerName: '', answers: ['', ''], matchPolicy: 'First match', inputs: [], rows: [] },
    transformationRule: { name: '', mode: 'Visual mapping', description: '', fromKind: 'Workflow data', source: '', toKind: '', target: '', mappings: [], template: '' },
    api: { name: '', owner: '', description: '', connection: '', route: 'Direct', method: '', path: '', inputs: [], outputs: [], reply: 'Immediately', event: '', timeLimit: '', timeUnit: 'minutes', failures: ['5XX', 'Timeout'], timeout: 30, retries: 2 },
    event: { name: '', source: '', matchedBy: '', description: '', fields: [] },
    connection: { name: '', auth: '', baseUrl: '', description: '' },
    checklistItem: { name: '', method: '', evidence: false, rule: '', passValue: '', api: '', passWhen: '', appliesTo: [], onFail: '', overrideRoles: [] },
    aiSkill: { name: '', agent: '', owner: '', appliesTo: [], instructions: '', checksAgainst: [], tests: [{ id: 't1', sample: '', expected: '' }] },
    template: { name: '', code: '', type: '', appliesTo: [], description: '', blocks: [] },
  }[kind];
  return { ...blank, ...preset };
}

/* ---------- validation ---------- */

const URL_RE = /^https?:\/\/\S+$/i;
const filled = (x) => (Array.isArray(x) ? x.length > 0 : String(x ?? '').trim() !== '');
const others = (kind, item) => bpItems(kind).filter((r) => r.id !== item?.id);
const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

/** { field: message } for everything still wrong; empty when the form can be saved. */
export function bpValidate(kind, v, item) {
  const e = {};
  const need = (k, msg = 'Required') => !filled(v[k]) && (e[k] = msg);
  const num = (k) => filled(v[k]) && !(Number(v[k]) > 0) && (e[k] = 'Enter a number above 0');
  if (kind === 'queue') {
    need('name');
    if (v.name?.length > 80) e.name = 'Up to 80 characters';
    else if (filled(v.name) && others(kind, item).some((r) => same(r.name, v.name))) e.name = 'Another queue has this name';
    if (v.code?.length > 8) e.code = 'Up to 8 characters';
    else if (filled(v.code) && others(kind, item).some((r) => same(r.code, v.code) || same(r.id, v.code))) e.code = 'Another queue has this code';
    need('type');
    if (v.purpose?.length > 255) e.purpose = 'Up to 255 characters';
    need('roles', 'Choose at least one role');
    need('handOut');
    if (v.limitTasks) (need('tasksPerPerson'), num('tasksPerPerson'));
    need('sla');
    num('sla');
    if (filled(v.remindAfter)) num('remindAfter');
    if (v.currencyMode !== 'All') need('currencies', 'Choose at least one currency');
    if (v.amountMode !== 'Any') (need('amountLimit'), num('amountLimit'));
    if (v.takeOver === TAKE_OVER[2]) (need('takeOverHours'), num('takeOverHours'));
    if (v.autoRelease !== 'Never') (need('autoReleaseHours'), num('autoReleaseHours'));
  }
  if (kind === 'decisionRule') {
    ['name', 'service', 'question', 'answerKind', 'matchPolicy'].forEach((k) => need(k));
    need('appliesTo', 'Choose at least one product');
    need('answerName', 'Name the answer');
    if (v.answerKind === 'Several named answers' && v.answers.filter(filled).length < 2) e.answers = 'Give at least two answers';
    if (!v.inputs.length) e.inputs = 'Add at least one input';
    if (!v.rows.length) e.rows = 'Add at least one row';
    else if (v.rows.some((r) => !filled(r.answer))) e.rows = 'Every row needs an answer';
    else if (v.rows.filter((r) => r.isDefault).length > 1) e.rows = 'Only one row can be the default';
  }
  if (kind === 'transformationRule') {
    ['name', 'mode', 'fromKind', 'source', 'toKind', 'target'].forEach((k) => need(k));
    if (v.mode === 'Visual mapping') {
      if (!v.mappings.length) e.mappings = 'Add at least one mapping';
      else if (v.mappings.some((m) => !filled(m.target))) e.mappings = 'Every mapping needs a target field';
    } else need('template', 'Write the template');
  }
  if (kind === 'api') {
    ['name', 'owner', 'connection', 'method', 'path'].forEach((k) => need(k));
    if (filled(v.path) && !v.path.startsWith('/')) e.path = 'Must start with /';
    if (v.reply === 'Later') {
      need('event');
      need('timeLimit');
      num('timeLimit');
    }
    if (v.inputs.some((i) => !filled(i.name))) e.inputs = 'Every input needs a name';
    if (v.outputs.some((o) => !filled(o.field))) e.outputs = 'Every output needs a response field';
  }
  if (kind === 'event') {
    ['name', 'source', 'matchedBy'].forEach((k) => need(k));
    if (v.fields.some((f) => !filled(f.name))) e.fields = 'Every field needs a name';
  }
  if (kind === 'connection') {
    ['name', 'auth', 'baseUrl'].forEach((k) => need(k));
    if (filled(v.baseUrl) && !URL_RE.test(v.baseUrl.trim())) e.baseUrl = 'Must start with http:// or https://';
  }
  if (kind === 'checklistItem') {
    need('name');
    if (v.name?.length > 160) e.name = 'Up to 160 characters';
    else if (filled(v.name) && others(kind, item).some((r) => same(r.name, v.name))) e.name = 'Another checklist item has this text';
    need('method');
    if (v.method === 'Rule') (need('rule'), need('passValue'));
    if (v.method === 'API') (need('api'), need('passWhen'));
    need('appliesTo', 'Choose at least one product');
    need('onFail');
    if (v.onFail === 'Override') need('overrideRoles', 'Choose at least one role');
  }
  if (kind === 'aiSkill') {
    ['name', 'agent', 'owner', 'instructions'].forEach((k) => need(k));
    need('appliesTo', 'Choose at least one product');
    if (v.instructions?.length > 2000) e.instructions = 'Up to 2000 characters';
  }
  if (kind === 'template') {
    need('name');
    if (v.code?.length > 8) e.code = 'Up to 8 characters';
    need('type');
    need('appliesTo', 'Choose at least one product');
    if (!v.blocks?.length) e.blocks = 'Add at least one step';
  }
  return e;
}

/** For an AI skill: why it can't be submitted yet (tests must all pass on the current text), else null. */
export function skillSubmitBlock(v) {
  if (!v.tests?.length) return 'Add at least one test';
  const ok = v._testedKey === skillTestsKey(v.instructions, v.tests) && v.tests.every((t) => t.result === 'Passed');
  return ok ? null : 'Run the tests first: all of them must pass on the current text';
}

// values as stored: form-only keys (starting with _) and test results that no longer match are dropped
export function bpToData(kind, v) {
  const out = Object.fromEntries(Object.entries(v).filter(([k]) => !k.startsWith('_')));
  if (kind === 'queue' && out.code) out.code = out.code.trim().toUpperCase();
  if (kind === 'template' && out.code) out.code = out.code.trim().toUpperCase();
  // test results only count for the text they were run on
  if (kind === 'aiSkill' && v._testedKey !== skillTestsKey(v.instructions, v.tests)) out.tests = out.tests.map(({ result, ...t }) => t); // eslint-disable-line no-unused-vars
  if (kind === 'decisionRule') out.answers = out.answerKind === 'Yes / no' ? ['Yes', 'No'] : out.answers.map((a) => a.trim()).filter(Boolean);
  ['tasksPerPerson', 'sla', 'remindAfter', 'amountLimit', 'takeOverHours', 'autoReleaseHours', 'timeLimit', 'timeout', 'retries'].forEach((k) => {
    if (k in out && out[k] !== '' && out[k] != null) out[k] = Number(out[k]);
  });
  return out;
}

/* ---------- building blocks ---------- */

export const Full = ({ children }) => <div className="form-section__full bp-full">{children}</div>;

// a labelled set of side-by-side choices
export function ChoiceField({ label, required, options, value, onChange, error }) {
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <span className="field__label">
        {label}
        {required && <span className="field__req">*</span>}
      </span>
      <SegmentedControl size="sm" label={label} options={options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))} value={value} onChange={onChange} />
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

/**
 * Editable rows as a compact table. columns: [{ key, label, type: 'text' | 'select' | 'check' | 'number', options?, placeholder?, width? }]
 * rows: [{…}] · blank(): a new row · error shown under the table.
 */
export function RowsEditor({ columns, rows: saved, onChange, blank, addLabel, error, label }) {
  // an empty table opens with one blank row; it is kept only once something is typed into it
  const first = useRef(null);
  first.current ??= blank(0);
  const rows = saved.length ? saved : [first.current];
  const update = (i, key, val) => onChange(rows.map((r, j) => (j === i ? { ...r, [key]: val } : r)));
  return (
    <div className={`bp-rows${error ? ' field--error' : ''}`}>
      <div className="rows-head">
        {label && <span className="field__label">{label}</span>}
        <button type="button" className="rows-add" onClick={() => onChange([...rows, blank(rows.length)])}>
          <Plus size={13} />
          {addLabel}
        </button>
      </div>
      {rows.length > 0 && (
        <table className="bp-rows__table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} style={c.width ? { width: c.width } : undefined}>
                  {c.label}
                  {c.required && <span className="field__req">*</span>}
                </th>
              ))}
              <th className="bp-rows__x" aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id ?? i}>
                {columns.map((c) => (
                  <td key={c.key}>
                    <Cell col={c} value={r[c.key]} row={r} onChange={(val) => update(i, c.key, val)} index={i} />
                  </td>
                ))}
                <td className="bp-rows__x">
                  <button type="button" className="kv__remove" aria-label={`Remove row ${i + 1}`} disabled={!saved.length} onClick={() => onChange(rows.filter((_, j) => j !== i))}>
                    <X size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

function Cell({ col, value, row, onChange, index }) {
  const aria = `${col.label} ${index + 1}`;
  if (col.render) return col.render(row, onChange);
  if (col.type === 'check') return <input type="checkbox" className="bp-rows__check" aria-label={aria} checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />;
  if (col.type === 'select') {
    const options = typeof col.options === 'function' ? col.options(row) : col.options;
    return (
      <Select className="field__input field__select bp-rows__input" aria-label={aria} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">{col.placeholder ?? 'Select…'}</option>
        {options.map((o) => {
          const { value: ov, label } = typeof o === 'string' ? { value: o, label: o } : o;
          return (
            <option key={ov} value={ov}>
              {label}
            </option>
          );
        })}
      </Select>
    );
  }
  return <input className="field__input bp-rows__input" aria-label={aria} type={col.type === 'number' ? 'number' : 'text'} value={value ?? ''} placeholder={col.placeholder} onChange={(e) => onChange(e.target.value)} />;
}

/* ---------- decision table ---------- */

let rowSeq = 0;
const newRowId = () => `r${Date.now().toString(36)}${++rowSeq}`;

export function DecisionTableEditor({ v, set, err }) {
  const answers = v.answerKind === 'Yes / no' ? ['Yes', 'No'] : v.answers.map((a) => a.trim()).filter(Boolean);
  const setCell = (i, key, patch) => set({ rows: v.rows.map((r, j) => (j === i ? { ...r, when: { ...r.when, [key]: { ...(r.when[key] ?? { op: '', value: '' }), ...patch } } } : r)) });
  const setRow = (i, patch) => set({ rows: v.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  return (
    <>
      <Full>
        <MultiSelectField label="Inputs the rule reads" required options={DEAL_FIELDS.map((f) => ({ value: f.key, label: f.label }))} value={v.inputs} onChange={(inputs) => set({ inputs })} error={err('inputs')} />
      </Full>
      <Full>
        <div className={`bp-rows${err('rows') ? ' field--error' : ''}`}>
          <div className="rows-head">
            <span className="field__label">
              Rows<span className="field__req">*</span>
            </span>
            <button type="button" className="rows-add" onClick={() => set({ rows: [...v.rows, { id: newRowId(), when: {}, answer: '', isDefault: false }] })}>
              <Plus size={13} />
              Add a row
            </button>
          </div>
          {v.rows.length > 0 && (
            <table className="bp-rows__table">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>#</th>
                  {v.inputs.map((k) => (
                    <th key={k}>{dealField(k)?.label ?? k}</th>
                  ))}
                  <th>{v.answerName || 'Answer'}</th>
                  <th style={{ width: 70 }}>Default</th>
                  <th className="bp-rows__x" aria-hidden="true" />
                </tr>
              </thead>
              <tbody>
                {v.rows.map((r, i) => (
                  <tr key={r.id}>
                    <td className="muted num">{i + 1}</td>
                    {v.inputs.map((k) => {
                      const f = dealField(k);
                      const cell = r.when[k] ?? { op: '', value: '' };
                      return (
                        <td key={k}>
                          {r.isDefault ? (
                            <span className="muted">Any</span>
                          ) : (
                            <span className="bp-cond">
                              <Select className="field__input field__select bp-rows__input" aria-label={`${f?.label} operator, row ${i + 1}`} value={cell.op} onChange={(e) => setCell(i, k, { op: e.target.value })}>
                                <option value="">Any</option>
                                {(FIELD_OPERATORS[f?.type] ?? ['is']).map((o) => (
                                  <option key={o}>{o}</option>
                                ))}
                              </Select>
                              {cell.op && <input className="field__input bp-rows__input" aria-label={`${f?.label} value, row ${i + 1}`} value={cell.value} onChange={(e) => setCell(i, k, { value: e.target.value })} />}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td>
                      <Select className="field__input field__select bp-rows__input" aria-label={`Answer, row ${i + 1}`} value={r.answer} onChange={(e) => setRow(i, { answer: e.target.value })}>
                        <option value="">Select…</option>
                        {answers.map((a) => (
                          <option key={a}>{a}</option>
                        ))}
                      </Select>
                    </td>
                    <td>
                      <input type="checkbox" className="bp-rows__check" aria-label={`Default row ${i + 1}`} checked={r.isDefault} onChange={(e) => setRow(i, { isDefault: e.target.checked })} />
                    </td>
                    <td className="bp-rows__x">
                      <button type="button" className="kv__remove" aria-label={`Remove row ${i + 1}`} onClick={() => set({ rows: v.rows.filter((_, j) => j !== i) })}>
                        <X size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {err('rows') && <p className="field__error">{err('rows')}</p>}
        </div>
      </Full>
    </>
  );
}

/* ---------- AI skill tests ---------- */

export function SkillTestsEditor({ v, set, onRun }) {
  const stale = v._testedKey !== skillTestsKey(v.instructions, v.tests);
  return (
    <Full>
      <RowsEditor
        columns={[
          { key: 'sample', label: 'Sample deal', placeholder: 'e.g. Spot USD/NGN 1,000,000 at 1,540.50' },
          { key: 'expected', label: 'A correct result contains', placeholder: 'What the agent must give back' },
          { key: 'result', label: 'Result', width: 110, render: (r) => (stale || !r.result ? <span className="muted">Not run</span> : <TestResult result={r.result} />) },
        ]}
        rows={v.tests}
        onChange={(tests) => set({ tests })}
        blank={(n) => ({ id: `t${Date.now().toString(36)}${n}`, sample: '', expected: '' })}
        addLabel="Add a test"
      />
      <div className="bp-tests-run">
        <button type="button" className="bp-mini-btn" disabled={!v.tests.length} onClick={onRun}>
          <FlaskConical size={14} />
          Run tests
        </button>
        {!stale && v.tests.length > 0 && <TestSummary tests={v.tests} />}
      </div>
    </Full>
  );
}

export const TestResult = ({ result }) => (
  <span className={`bp-test bp-test--${result === 'Passed' ? 'ok' : 'bad'}`}>
    {result === 'Passed' ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
    {result}
  </span>
);

export function TestSummary({ tests }) {
  const failed = tests.filter((t) => t.result !== 'Passed').length;
  return <span className={`bp-test bp-test--${failed ? 'bad' : 'ok'}`}>{failed ? `${failed} of ${tests.length} tests failed` : `All ${tests.length} test${tests.length === 1 ? '' : 's'} passed`}</span>;
}

// runs the form's tests on the current text (simulated)
export const runFormSkillTests = (v) => ({ tests: v.tests.map((t) => ({ ...t, result: skillTestPasses(v.instructions, t) ? 'Passed' : 'Failed' })), _testedKey: skillTestsKey(v.instructions, v.tests) });

/* ---------- the sections of each form ---------- */

/**
 * [{ key, title, row, col?, content }] for a kind. ctx: { v, set(patch), err(field), blur(field), item, onRunTests }
 * A section holding an editor (a table or the designer) has no col, so it takes the full width.
 */
export function bpFormSections(kind, ctx) {
  const { v, set, err, blur, item } = ctx;
  const text = (label, key, p = {}) => <TextField label={label} value={v[key] ?? ''} onChange={(e) => set({ [key]: e.target.value })} onBlur={blur(key)} error={err(key)} {...p} />;
  const select = (label, key, options, p = {}) => <SelectField label={label} options={options} value={v[key] ?? ''} onChange={(e) => set({ [key]: e.target.value })} onBlur={blur(key)} error={err(key)} {...p} />;
  const multi = (label, key, options, p = {}) => <MultiSelectField label={label} options={options} value={v[key] ?? []} onChange={(x) => set({ [key]: x })} error={err(key)} {...p} />;
  const area = (label, key, p = {}) => <TextAreaField label={label} rows={3} value={v[key] ?? ''} onChange={(e) => set({ [key]: e.target.value })} onBlur={blur(key)} error={err(key)} {...p} />;
  const products = (label = 'Applies to') => multi(label, 'appliesTo', BP_PRODUCTS, { required: true });
  const S = (key, title, row, col, content) => ({ key, title, row, col, content });

  if (kind === 'queue') {
    const queues = opts(activeBpItems('queue').filter((q) => q.id !== item?.id));
    return [
      S('queue', 'Queue', 1, 1, (
        <>
          {text('Queue name', 'name', { required: true, maxLength: 80 })}
          {text('Code', 'code', { maxLength: 8, onChange: (e) => set({ code: e.target.value.toUpperCase() }) })}
          {select('Queue type', 'type', QUEUE_TYPES, { required: true })}
          <Full>{area('Purpose', 'purpose', { maxLength: 255, rows: 2 })}</Full>
        </>
      )),
      S('who', 'Who works it', 1, 2, (
        <>
          {multi('Roles', 'roles', BP_ROLES, { required: true })}
          {multi('Branches', 'branches', BP_BRANCHES)}
          {select('How work is handed out', 'handOut', HAND_OUT, { required: true })}
          <ToggleField label="Limit tasks per person" checked={v.limitTasks} onChange={(limitTasks) => set({ limitTasks })} />
          {v.limitTasks && text('Tasks per person', 'tasksPerPerson', { type: 'number', min: 1, required: true })}
        </>
      )),
      S('time', 'Time', 2, 1, (
        <>
          {text('Default SLA', 'sla', { type: 'number', min: 1, required: true })}
          {select('SLA unit', 'slaUnit', SLA_UNITS, { required: true })}
          {text('Working hours', 'workingHours')}
          {select('Holiday calendar', 'calendar', BP_CALENDARS)}
          {text('Remind after (hours)', 'remindAfter', { type: 'number', min: 1 })}
          {select('Escalate to', 'escalateTo', [{ value: '', label: 'No escalation' }, ...queues], { placeholder: 'No escalation' })}
          <Full>{multi('Supervisors', 'supervisors', BP_ROLES)}</Full>
        </>
      )),
      S('deals', 'Which deals', 2, 2, (
        <>
          {select('Currencies', 'currencyMode', ['All', 'Only', 'All except'])}
          {v.currencyMode !== 'All' ? multi('Currency list', 'currencies', BP_CURRENCIES, { required: true }) : <span />}
          {select('Amount in USD equivalent', 'amountMode', ['Any', 'Up to', 'Above'])}
          {v.amountMode !== 'Any' && text('Amount limit', 'amountLimit', { type: 'number', min: 1, required: true })}
        </>
      )),
      S('claim', 'Claim policy', 3, undefined, (
        <>
          {select('Who sees a claimed task', 'claimVisibility', ['Everyone', 'Claimer and supervisors'])}
          {select('Who can take it over', 'takeOver', TAKE_OVER)}
          {v.takeOver === TAKE_OVER[2] && text('Take over after (hours)', 'takeOverHours', { type: 'number', min: 1, required: true })}
          {select('Auto-release', 'autoRelease', ['Never', 'After N hours'])}
          {v.autoRelease !== 'Never' && text('Release after (hours)', 'autoReleaseHours', { type: 'number', min: 1, required: true })}
        </>
      )),
    ];
  }

  if (kind === 'decisionRule') {
    return [
      S('decides', 'What it decides', 1, undefined, (
        <>
          {text('Name', 'name', { required: true })}
          {select('Service', 'service', ['Any service', ...BP_ACTIONS], { required: true })}
          <Full>{text('What it decides', 'question', { required: true, placeholder: 'e.g. Which approval level does this deal need?' })}</Full>
          {products()}
          {select('Match policy', 'matchPolicy', MATCH_POLICIES, { required: true })}
          {select('Answer kind', 'answerKind', ANSWER_KINDS, { required: true })}
          {text('Answer name', 'answerName', { required: true, placeholder: 'e.g. Approval level' })}
          {v.answerKind === 'Several named answers' && (
            <Full>
              <RowsEditor
                label="Answers"
                columns={[{ key: 'text', label: 'Answer', required: true }]}
                rows={v.answers.map((text) => ({ text }))}
                onChange={(rows) => set({ answers: rows.map((r) => r.text) })}
                blank={() => ({ text: '' })}
                addLabel="Add an answer"
                error={err('answers')}
              />
            </Full>
          )}
        </>
      )),
      S('table', 'Decision table', 2, undefined, <DecisionTableEditor v={v} set={set} err={err} />),
    ];
  }

  if (kind === 'transformationRule') {
    const apis = opts(activeBpItems('api'));
    return [
      S('fromTo', 'From and to', 1, undefined, (
        <>
          {text('Name', 'name', { required: true })}
          <ChoiceField label="Mode" required options={TR_MODES} value={v.mode} onChange={(mode) => set({ mode })} />
          <Full>{area('Description', 'description', { rows: 2 })}</Full>
          {select('From', 'fromKind', TR_FROM, { required: true, onChange: (e) => set({ fromKind: e.target.value, source: '' }) })}
          {v.fromKind === 'Sample JSON' ? area('Source', 'source', { required: true, rows: 3, placeholder: '{ "reference": "FXS-1001" }' }) : text('Source', 'source', { required: true, placeholder: 'e.g. FX deal' })}
          {select('To', 'toKind', TR_TO, { required: true, onChange: (e) => set({ toKind: e.target.value, target: '' }) })}
          {v.toKind === 'API request'
            ? select('Target', 'target', apis, { required: true })
            : v.toKind === 'Message'
              ? select('Target', 'target', TR_MESSAGES, { required: true })
              : area('Target', 'target', { required: true, rows: 3, placeholder: '{ "ref": "" }' })}
        </>
      )),
      S('mappings', 'Mappings', 2, undefined,
        v.mode === 'Visual mapping' ? (
          <Full>
            <RowsEditor
              columns={[
                { key: 'target', label: 'Target field', required: true },
                { key: 'fill', label: 'Fill type', type: 'select', options: FILL_TYPES, width: 150 },
                { key: 'source', label: 'Source field or value', type: 'text' },
                { key: 'transform', label: 'Field transform', type: 'select', options: FIELD_TRANSFORMS, width: 150 },
              ]}
              rows={v.mappings}
              onChange={(mappings) => set({ mappings })}
              blank={() => ({ target: '', fill: 'Source field', source: '', transform: 'None' })}
              addLabel="Add a mapping"
              error={err('mappings')}
            />
          </Full>
        ) : (
          <Full>{area('Template text', 'template', { required: true, rows: 8, className: 'field__input field__textarea bp-code' })}</Full>
        )
      ),
    ];
  }

  if (kind === 'api') {
    const conns = opts(activeBpItems('connection'));
    const events = opts(activeBpItems('event'));
    return [
      S('api', 'API', 1, 1, (
        <>
          {text('Name', 'name', { required: true })}
          {select('Owner team', 'owner', BP_TEAMS, { required: true })}
          {select('Connection', 'connection', conns, { required: true })}
          {select('Route', 'route', API_ROUTES)}
          {select('Method', 'method', API_METHODS, { required: true })}
          {text('Endpoint path', 'path', { required: true, placeholder: '/postings' })}
          <Full>{area('Description', 'description', { rows: 2 })}</Full>
        </>
      )),
      S('reply', 'Reply and failure', 1, 2, (
        <>
          {select('Reply', 'reply', API_REPLY)}
          {v.reply === 'Later' ? select('Event to wait for', 'event', events, { required: true }) : <span />}
          {v.reply === 'Later' && text('Time limit', 'timeLimit', { type: 'number', min: 1, required: true })}
          {v.reply === 'Later' && select('Unit', 'timeUnit', TIME_UNITS)}
          <Full>{multi('Failures that count', 'failures', API_FAILURES)}</Full>
          {text('Timeout (seconds)', 'timeout', { type: 'number', min: 1 })}
          {text('Retries', 'retries', { type: 'number', min: 0 })}
        </>
      )),
      S('io', 'Inputs and outputs', 2, undefined, (
        <>
          <Full>
            <RowsEditor
              label="Inputs"
              columns={[
                { key: 'name', label: 'Name', required: true },
                { key: 'type', label: 'Type', type: 'select', options: FIELD_TYPES, width: 130 },
                { key: 'required', label: 'Required', type: 'check', width: 80 },
                { key: 'from', label: 'What it comes from', type: 'select', options: INPUT_SOURCES },
              ]}
              rows={v.inputs}
              onChange={(inputs) => set({ inputs })}
              blank={() => ({ name: '', type: 'String', required: true, from: '' })}
              addLabel="Add an input"
              error={err('inputs')}
            />
          </Full>
          <Full>
            <RowsEditor
              label="Outputs"
              columns={[
                { key: 'field', label: 'Response field', required: true },
                { key: 'saveAs', label: 'Where it is saved' },
              ]}
              rows={v.outputs}
              onChange={(outputs) => set({ outputs })}
              blank={() => ({ field: '', saveAs: '' })}
              addLabel="Add an output"
              error={err('outputs')}
            />
          </Full>
        </>
      )),
    ];
  }

  if (kind === 'event') {
    return [
      S('event', 'Event', 1, undefined, (
        <>
          {text('Name', 'name', { required: true })}
          {select('Comes from', 'source', EVENT_SOURCES, { required: true })}
          {select('Matched by', 'matchedBy', MATCHED_BY, { required: true })}
          <span />
          <Full>{area('Description', 'description', { rows: 2 })}</Full>
        </>
      )),
      S('fields', 'Fields', 2, undefined, (
        <Full>
          <RowsEditor
            columns={[
              { key: 'name', label: 'Name', required: true },
              { key: 'type', label: 'Type', type: 'select', options: FIELD_TYPES, width: 160 },
            ]}
            rows={v.fields}
            onChange={(fields) => set({ fields })}
            blank={() => ({ name: '', type: 'String' })}
            addLabel="Add a field"
            error={err('fields')}
          />
        </Full>
      )),
    ];
  }

  if (kind === 'connection') {
    return [
      S('connection', 'Connection', 1, undefined, (
        <>
          {text('Name', 'name', { required: true })}
          {select('Authentication', 'auth', AUTH_TYPES, { required: true })}
          <Full>{text('Base URL', 'baseUrl', { required: true, placeholder: 'https://' })}</Full>
          <Full>{area('Description', 'description', { rows: 2 })}</Full>
        </>
      )),
    ];
  }

  if (kind === 'checklistItem') {
    const rules = opts(activeBpItems('decisionRule'));
    const rule = findBpItem('decisionRule', v.rule);
    const apis = opts(activeBpItems('api'));
    return [
      S('item', 'Checklist item', 1, undefined, (
        <>
          <Full>{text('Item text', 'name', { required: true, maxLength: 160 })}</Full>
          {select('How it’s checked', 'method', CHECK_METHODS, { required: true })}
          {v.method === 'Person' ? (
            <ToggleField label="Can attach evidence" checked={v.evidence} onChange={(evidence) => set({ evidence })} />
          ) : v.method === 'Rule' ? (
            select('Decision rule', 'rule', rules, { required: true, onChange: (e) => set({ rule: e.target.value, passValue: '' }) })
          ) : v.method === 'API' ? (
            select('API', 'api', apis, { required: true })
          ) : (
            <span />
          )}
          {v.method === 'Rule' && select('Passes when the answer is', 'passValue', rule?.answers ?? [], { required: true })}
          {v.method === 'API' && text('Passes when', 'passWhen', { required: true, placeholder: 'e.g. status is OK' })}
          {v.method === 'Rule' || v.method === 'API' ? <span /> : null}
          {products()}
          {select('If it fails', 'onFail', ON_FAIL, { required: true })}
          {v.onFail === 'Override' && multi('Roles who may override', 'overrideRoles', BP_ROLES, { required: true })}
        </>
      )),
    ];
  }

  if (kind === 'aiSkill') {
    const agents = opts(bpItems('aiAgent'));
    return [
      S('skill', 'AI skill', 1, 1, (
        <>
          {text('Name', 'name', { required: true })}
          {select('Agent', 'agent', agents, { required: true })}
          {select('Owner', 'owner', BP_TEAMS, { required: true })}
          {products()}
          <Full>{multi('Checks against', 'checksAgainst', CHECKS_AGAINST)}</Full>
        </>
      )),
      S('instructions', 'Instructions', 1, 2, <Full>{area('Instructions', 'instructions', { required: true, rows: 7, maxLength: 2000, placeholder: 'Plain language: what the agent must do, look for and give back.' })}</Full>),
      S('tests', 'Tests', 2, undefined, <SkillTestsEditor v={v} set={set} onRun={ctx.onRunTests} />),
    ];
  }

  if (kind === 'template') {
    return [
      S('template', 'Template', 1, undefined, (
        <>
          {text('Name', 'name', { required: true })}
          {text('Code', 'code', { maxLength: 8, onChange: (e) => set({ code: e.target.value.toUpperCase() }) })}
          {select('Type', 'type', TEMPLATE_TYPES, { required: true })}
          {products()}
          <Full>{area('Description', 'description', { rows: 2 })}</Full>
        </>
      )),
      S('steps', 'Steps', 2, undefined, (
        <Full>
          <div className={`bp-designer-slot${err('blocks') ? ' field--error' : ''}`}>
            <BpDesigner blocks={v.blocks ?? []} onChange={(blocks) => set({ blocks })} />
            {err('blocks') && <p className="field__error">{err('blocks')}</p>}
          </div>
        </Full>
      )),
    ];
  }
  return [];
}

