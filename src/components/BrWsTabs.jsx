import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, Loader2, X as XIcon, CheckCheck, FlaskConical, History as HistoryIcon, MoreVertical, Pencil, Play, Plus, RotateCcw, Table2, Trash2, Wrench } from 'lucide-react';
import Drawer from './Drawer.jsx';
import Button from './Button.jsx';
import Menu from './Menu.jsx';
import Modal from './Modal.jsx';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import SelectField from './SelectField.jsx';
import MultiSelectField from './MultiSelectField.jsx';
import Checkbox from './Checkbox.jsx';
import { Kpi, ModalError, Pill, ResultsBox, StatusChip } from './BrWsShared.jsx';
import { SEVERITIES } from '../utils/brLogic.js';
import { Select } from './Dropdown.jsx';
import {
  GL_ACCOUNTS,
  baseFactsOf,
  comparedOutputs,
  hasValidOutput,
  testAnswerLine,
  HIT_POLICIES,
  ROLLBACK_REASON_PREFILL,
  VERSION_TONES,
  analyseTable,
  brDate,
  brStamp,
  createTable,
  describeAnswer,
  evaluate,
  factsOfTest,
  isPosting,
  monitoringOf,
  reasonCodesOf,
  removeRow,
  rollback,
  runTests,
  saveRow,
  saveTest,
  setHitPolicy,
  simulate,
  tableOutputColumns,
  tableRowPrefill,
  termById,
  termLabel,
  termsForRule,
  testPrefill,
  testResult,
  testReview,
  testsSummary,
  useBrUser,
  BOOK_NAMES,
} from '../data/businessRules.js';

/* ======================================================================
 * Decision table (§5.4.2)
 * ==================================================================== */

const simpleCount = (version, condCols, outCols) =>
  version.decisions.filter(
    (d) =>
      !d.templateId &&
      !d.when.groups?.length &&
      d.when.mode === 'ALL' &&
      d.when.conds.length &&
      d.when.conds.every((c, i) => c.op === '=' && c.against === 'VALUE' && condCols.includes(c.term) && (i === 0 || c.join !== 'OR')) &&
      d.then.every((a) => a.branch !== 'ELSE') &&
      d.then.every((a) => (a.type === 'SET' && outCols.includes(a.output)) || (a.type === 'REASON' && outCols.includes('Reason')))
  ).length;

// onStart(tab, open): opens the draft (or starts one from live) and lands on that tab with `open`; canChange: nothing is locked
export function TableTab({ rule, version, params, go, onStart, canChange }) {
  const t = version.table;
  const isDraft = version.state === 'Draft';
  const terms = useMemo(() => termsForRule(rule), [rule]);
  const [checked, setChecked] = useState(false);
  const [row, setRow] = useState(null); // { row, error }
  const [create, setCreate] = useState(null); // form + error

  const openCreate = () => {
    const listTerms = terms.filter((x) => x.type === 'list');
    const condCols = (rule.key === 'fx.deal-validation' ? ['product', 'kyc'] : isPosting(rule) ? ['productClass', 'accCategory', 'dealEvent', 'direction'] : listTerms.slice(0, 2).map((x) => x.id)).filter((id) => terms.some((x) => x.id === id));
    setCreate({ name: isPosting(rule) ? 'Postings' : rule.domain === 'Validation' ? 'Deal checks' : `${rule.name} table`, hitPolicy: isPosting(rule) ? 'Unique' : 'Collect', condCols, outCols: tableOutputColumns(rule), convert: true, error: '' });
  };
  const openRow = (r) => setRow({ row: r ? JSON.parse(JSON.stringify(r)) : tableRowPrefill(rule, version), error: '' });

  // ?open=row | create (from the Decisions tab's + Add decision menu)
  const open = params.get('open');
  useEffect(() => {
    if (!open || !isDraft) return;
    if (open === 'row' && t) openRow(null);
    if (open === 'create' && !t) openCreate();
    go({ open: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const doCreate = () => {
    const res = createTable(rule.key, version.no, create);
    if (!res.ok) return setCreate((s) => ({ ...s, error: res.error }));
    setCreate(null);
  };
  const doRow = () => {
    const res = saveRow(rule.key, version.no, row.row);
    if (!res.ok) return setRow((s) => ({ ...s, error: res.error }));
    setRow(null);
  };

  if (!t)
    return (
      <div className="br-tbl-empty">
        <span className="br-tbl-empty__icon">
          <Table2 size={20} />
        </span>
        <h3>No decision table in v{version.no}</h3>
        <dl>
          <div>
            <dt>What it is</dt>
            <dd>A grid where each row is one decision of the same shape, with a hit policy and a default row.</dd>
          </div>
          <div>
            <dt>When to use it</dt>
            <dd>When you have many decisions of the same shape, e.g. one per product or per KYC status.</dd>
          </div>
          <div>
            <dt>Do I attach it?</dt>
            <dd>No. It lives inside the rule{isPosting(rule) ? ', and trading books attach rows by name' : ''}.</dd>
          </div>
        </dl>
        <p className="br-tbl-empty__eg">
          <b>Example row</b>
          {rule.key === 'fx.deal-validation' || rule.outputs.some((o) => o.name === 'Valid')
            ? 'Product FX Forward · KYC Expiring → Valid No · FWD_KYC_EXPIRING (Error)'
            : isPosting(rule)
              ? 'Bonds · FVOCI · Trade booked · Buy → Dr Investment securities – FVOCI · Cr Nostro – settlement (NGN)'
              : `Counterparty internal rating D → ${rule.outputs[0]?.name ?? 'Answer'} ${rule.outputs[0]?.values?.[0] ?? '…'} · RATING_D_REVIEW (Warning)`}
        </p>
        {isDraft || (canChange && version.state === 'Live') ? (
          <Button block={false} className="br-btn-sm" onClick={isDraft ? openCreate : () => onStart('table', 'create')}>
            <Plus size={14} />
            Create decision table
          </Button>
        ) : (
          version.state === 'Pending approval' && <p className="br-tbl-empty__lock">v{version.no} is with the approver, so a table can be added once it is approved, rejected or withdrawn.</p>
        )}
        {create && <CreateTableModal rule={rule} version={version} terms={terms} state={create} setState={setCreate} onSave={doCreate} />}
      </div>
    );

  const analysis = checked ? analyseTable(t) : null;
  const flagged = new Set(analysis?.flagged ?? []);
  const outputOf = (col) => rule.outputs.find((o) => o.name === col);
  const showCell = (v) => (!v || v === '-' ? <span className="br-dash">–</span> : v);

  return (
    <div className="br-tbl">
      <div className="br-tbl__head">
        <div className="br-tbl__title">
          <h3>{t.name}</h3>
          <p>{HIT_POLICIES.find((h) => h.value === t.hitPolicy)?.help} “–” means any value.</p>
        </div>
        <div className="br-tbl__tools">
          <label className="br-inline-select">
            <span>Hit policy</span>
            {isDraft ? (
              <Select value={t.hitPolicy} onChange={(e) => setHitPolicy(rule.key, version.no, e.target.value)}>
                {HIT_POLICIES.map((h) => (
                  <option key={h.value}>{h.value}</option>
                ))}
              </Select>
            ) : (
              <b>{t.hitPolicy}</b>
            )}
          </label>
          <Button variant="neutral" block={false} className="br-btn-sm" onClick={() => setChecked(true)}>
            <CheckCheck size={14} />
            Check table
          </Button>
          {(isDraft || (canChange && version.state === 'Live')) && (
            <Button block={false} className="br-btn-sm" onClick={isDraft ? () => openRow(null) : () => onStart('table', 'row')}>
              <Plus size={14} />
              Add row
            </Button>
          )}
        </div>
      </div>
      {analysis && <ResultsBox tone={analysis.tone} lines={analysis.lines} />}
      <div className="br-grid-wrap">
        <table className="br-grid">
          <thead>
            <tr>
              <th>Row</th>
              {t.condCols.map((c) => (
                <th key={c}>{termLabel(c)}</th>
              ))}
              {t.outCols.map((c) => (
                <th key={c} className="is-out">
                  {c}
                </th>
              ))}
              {isPosting(rule) && <th>Attached on</th>}
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r, i) => (
              <tr key={r.id} className={`${r.isDefault ? 'is-default' : ''}${flagged.has(r.id) ? ' is-flagged' : ''}`}>
                <td className="br-grid__name">
                  {r.isDefault ? (
                    <>
                      <b>Otherwise</b> <span className="br-dash">default row</span>
                    </>
                  ) : (
                    <>
                      <span className="br-grid__n">{i + 1}</span>
                      {r.name}
                    </>
                  )}
                </td>
                {t.condCols.map((c) => (
                  <td key={c}>{r.isDefault ? '' : showCell(r.cells[c])}</td>
                ))}
                {t.outCols.map((c) => (
                  <td key={c} className="is-out">
                    {c === 'Reason' && r.outputs[c] ? <span className="br-mono br-mono--ink">{r.outputs[c]}</span> : r.outputs[c] ? r.outputs[c] : <span className="br-dash">—</span>}
                  </td>
                ))}
                {isPosting(rule) && <td className="br-grid__books">{(r.attachedOn ?? []).map((id) => BOOK_NAMES[id] ?? id).join(', ') || '—'}</td>}
                <td className="br-grid__act">
                  {isDraft && (
                    <Menu
                      label={`Actions for ${r.name}`}
                      triggerClassName="row-action"
                      trigger={<MoreVertical size={16} />}
                      items={[{ label: 'Edit row', icon: Pencil, onClick: () => openRow(r) }, ...(r.isDefault ? [] : [{ label: 'Remove row', icon: Trash2, danger: true, onClick: () => removeRow(rule.key, version.no, r.id) }])]}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(row)}
        onClose={() => setRow(null)}
        size="md"
        icon={Table2}
        title={row?.row?.id ? `Edit row "${row.row.name}"` : 'New row'}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setRow(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={doRow}>
              Save row
            </Button>
          </>
        }
      >
        {row && (
          <>
            <ModalError error={row.error} />
            <TextField label="Row name" required value={row.row.name} onChange={(e) => setRow((s) => ({ ...s, error: '', row: { ...s.row, name: e.target.value } }))} />
            {!row.row.isDefault && (
              <div className="br-tpl-grid">
                {t.condCols.map((c) => {
                  const term = termById(c);
                  const setCell = (v) => setRow((s) => ({ ...s, error: '', row: { ...s.row, cells: { ...s.row.cells, [c]: v } } }));
                  return term?.type === 'list' ? (
                    <SelectField key={c} label={term.label} options={[{ value: '-', label: '– (any)' }, ...term.values]} value={row.row.cells[c] ?? '-'} onChange={(e) => setCell(e.target.value)} />
                  ) : (
                    <TextField key={c} label={term?.label ?? c} value={row.row.cells[c] ?? '-'} onChange={(e) => setCell(e.target.value)} />
                  );
                })}
              </div>
            )}
            <div className="br-tpl-grid br-tpl-grid--out">
              {t.outCols.map((c) => {
                const o = outputOf(c);
                const v = row.row.outputs[c] ?? '';
                const setOut = (x) => setRow((s) => ({ ...s, error: '', row: { ...s.row, outputs: { ...s.row.outputs, [c]: x } } }));
                if (c === 'Severity') return <SelectField key={c} label={c} options={['', ...SEVERITIES].map((x) => ({ value: x, label: x || '—' }))} value={v} onChange={(e) => setOut(e.target.value)} />;
                if (o?.values) return <SelectField key={c} label={c} options={['', ...o.values].map((x) => ({ value: x, label: x || '—' }))} value={v} onChange={(e) => setOut(e.target.value)} />;
                if (/account/i.test(c)) return <SelectField key={c} label={c} options={[...GL_ACCOUNTS, 'Suspense – unmatched entries'].filter((x, i, a) => a.indexOf(x) === i)} value={v} onChange={(e) => setOut(e.target.value)} />;
                return <TextField key={c} label={c} value={v} onChange={(e) => setOut(c === 'Reason' ? e.target.value.toUpperCase() : e.target.value)} />;
              })}
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

function CreateTableModal({ version, terms, state, setState, onSave, rule }) {
  const n = simpleCount(version, state.condCols, state.outCols);
  const put = (k) => (v) => setState((s) => ({ ...s, error: '', [k]: v }));
  return (
    <Modal
      open
      onClose={() => setState(null)}
      size="md"
      icon={Table2}
      title="Create decision table"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={() => setState(null)}>
            Cancel
          </Button>
          <Button block={false} onClick={onSave}>
            Create table
          </Button>
        </>
      }
    >
      <ModalError error={state.error} />
      <TextField label="Table name" required value={state.name} onChange={(e) => put('name')(e.target.value)} />
      <SelectField label="Hit policy" required options={HIT_POLICIES.map((h) => ({ value: h.value, label: `${h.value} — ${h.help}` }))} value={state.hitPolicy} onChange={(e) => put('hitPolicy')(e.target.value)} />
      <MultiSelectField label="Condition columns" required options={terms.map((t) => ({ value: t.id, label: t.label }))} value={state.condCols} onChange={put('condCols')} />
      <MultiSelectField label="Answer columns" required options={tableOutputColumns(rule)} value={state.outCols} onChange={put('outCols')} />
      {n > 0 && <Checkbox label={`Turn the ${n} simple decision${n === 1 ? '' : 's'} into rows`} checked={state.convert} onChange={(e) => put('convert')(e.target.checked)} />}
    </Modal>
  );
}

/* ======================================================================
 * Tests & simulation (§5.4.3)
 * ==================================================================== */

const factLine = (facts) =>
  Object.entries(facts)
    .map(([k, v]) => `${termLabel(k)}: ${termById(k)?.type === 'date' ? brDate(v) : termById(k)?.type === 'amount' ? Number(v).toLocaleString('en-US') : v}`)
    .join(' · ') || 'Clean deal';

const STEP_MS = 260;

// canRun: Draft, or Live while nothing is with the approver; onStart(tab, open) opens / starts the draft for Add test
export function TestsTab({ rule, version, autoRun, onRunDone, params, go, onStart, canChange, lockedBy }) {
  const [modal, setModal] = useState(null); // { test, error }
  const [viewing, setViewing] = useState(null); // the test id whose View panel is open
  const [runNext, setRunNext] = useState(0); // a fixed test runs the tests once the saved test has rendered
  // a run in progress: { at: index of the test running now, results: { [testId]: pass } } (null when idle)
  const [anim, setAnim] = useState(null);
  const timer = useRef(null);
  const canRun = version.state === 'Draft' || (version.state === 'Live' && !lockedBy);
  // ?open=test (Add test from a live version lands here once the draft exists)
  const openParam = params?.get('open');
  useEffect(() => {
    if (openParam !== 'test' || version.state !== 'Draft') return;
    setModal({ test: testPrefill(rule, version), error: '' });
    go({ open: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openParam]);
  const startRun = () => {
    if (!canRun || !version.tests.length || timer.current) return;
    const tests = version.tests;
    const outcome = Object.fromEntries(tests.map((t) => [t.id, testResult(rule, version, t).pass]));
    let i = 0;
    setAnim({ at: 0, results: {} });
    timer.current = setInterval(() => {
      const t = tests[i];
      i += 1;
      setAnim((a) => ({ at: i, results: { ...a.results, [t.id]: outcome[t.id] } }));
      if (i >= tests.length) {
        clearInterval(timer.current);
        timer.current = null;
        setTimeout(() => {
          runTests(rule.key, version.no);
          setAnim(null);
          onRunDone?.();
        }, STEP_MS);
      }
    }, STEP_MS);
  };
  useEffect(() => {
    if (runNext) startRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runNext]);
  // "Run tests" in the bottom bar arrives as autoRun (a token): start once per token
  useEffect(() => {
    if (autoRun) startRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun]);
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    },
    []
  );
  const isDraft = version.state === 'Draft';
  const s = testsSummary(rule, version);
  const run = version.testRun;
  const uncovered = s.uncovered.filter((u) => u.kind !== 'default');
  const terms = termsForRule(rule);

  const openTest = (t) => setModal({ test: t ? JSON.parse(JSON.stringify(t)) : testPrefill(rule, version), error: '' });
  const addTest = () => (isDraft ? openTest(null) : onStart('tests', 'test'));
  const doSave = () => {
    const res = saveTest(rule.key, version.no, modal.test);
    if (!res.ok) return setModal((m) => ({ ...m, error: res.error }));
    if (modal.fix) setRunNext(Date.now());
    setModal(null);
  };

  return (
    <div className="br-tests">
      <div className="br-kpis">
        <Kpi label="Tests passed" value={run ? `${run.passed} / ${run.total}` : `— / ${s.total}`} sub={run ? `Last run ${brStamp(run.at)}` : 'Not run yet'} tone={run ? (run.passed === run.total ? 'mint' : 'rose') : 'lavender'} />
        <Kpi label="Coverage" value={`${s.covered} of ${s.items}`} sub="decisions and rows exercised" tone="sky" />
        <Kpi label="State" value={run ? (run.passed === run.total ? 'All pass' : `${run.total - run.passed} failing`) : 'Not run'} sub="Optional evidence · never blocks submit" tone="butter" />
      </div>
      {uncovered.length > 0 && (
        <p className="br-banner br-banner--amber">
          <b>Decisions no test exercises:</b> {uncovered.map((u) => u.name).join(', ')}
        </p>
      )}
      <div className="br-tests__bar">
        {canRun && (
          <Button variant="neutral" block={false} className="br-btn-sm" onClick={startRun} disabled={Boolean(anim) || !version.tests.length}>
            {anim ? <Loader2 size={13} className="br-spin" /> : <Play size={13} />}
            {anim ? 'Running…' : 'Run tests'}
          </Button>
        )}
        {(isDraft || (canChange && version.state === 'Live')) && (
          <Button variant="neutral" block={false} className="br-btn-sm" onClick={addTest}>
            <Plus size={13} />
            Add test
          </Button>
        )}
        {isDraft && (
          <Button variant="neutral" block={false} className="br-btn-sm" onClick={() => simulate(rule.key, version.no)}>
            <HistoryIcon size={13} />
            Simulate on history
          </Button>
        )}
      </div>
      {anim && (
        <div className="br-run" role="status" aria-live="polite">
          <span className="br-run__label">
            <Loader2 size={13} className="br-spin" />
            Running tests · {Math.min(anim.at + 1, version.tests.length)} of {version.tests.length}
          </span>
          <span className="br-run__track">
            <i style={{ width: `${(anim.at / version.tests.length) * 100}%` }} />
          </span>
        </div>
      )}
      <div className="br-grid-wrap">
        <table className="br-grid br-grid--tests">
          <thead>
            <tr>
              <th>#</th>
              <th>Test case</th>
              <th>Inputs</th>
              <th>Expected</th>
              <th>Actual</th>
              <th>Result</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {version.tests.map((t, i) => {
              const r = anim ? null : run?.results[t.id];
              // while running: queued → running → passed / failed
              const live = anim ? (t.id in anim.results ? (anim.results[t.id] ? 'pass' : 'fail') : i === anim.at ? 'running' : 'queued') : null;
              const failed = live === 'fail' || (r && !r.pass);
              return (
                <tr key={t.id} className={`${failed ? 'is-failed' : ''}${live === 'running' ? ' is-running' : ''}`}>
                  <td className="br-grid__n2">{i + 1}</td>
                  <td>
                    <b className="br-strong">{t.name}</b>
                  </td>
                  <td className="br-grid__inputs">{factLine(t.facts)}</td>
                  <td>{testAnswerLine(rule, t.expected)}</td>
                  <td>{r ? testAnswerLine(rule, r.actual) : <span className="br-dash">—</span>}</td>
                  <td>
                    {r && !r.pass ? (
                      <button type="button" className="br-tstate-btn" onClick={() => setViewing(t.id)} title="See why it failed">
                        <TestState state="fail" />
                      </button>
                    ) : (
                      <TestState state={live ?? (r ? (r.pass ? 'pass' : 'fail') : 'idle')} />
                    )}
                  </td>
                  <td className="br-grid__act">
                    <Menu
                      label={`Actions for ${t.name}`}
                      triggerClassName="row-action"
                      trigger={<MoreVertical size={16} />}
                      items={[
                        { label: 'View', icon: Eye, onClick: () => setViewing(t.id) },
                        ...(isDraft
                          ? [
                              { label: 'Edit', icon: Pencil, onClick: () => openTest(t) },
                            ]
                          : []),
                      ]}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {version.simulation && (
        <section className="br-sim">
          <h3 className="br-side-title">Simulation on history</h3>
          <p className="br-sim__summary">{version.simulation.summary}</p>
          {version.simulation.rows.length > 0 && (
            <div className="br-grid-wrap">
              <table className="br-grid">
                <thead>
                  <tr>
                    <th>Deal</th>
                    <th>Business date</th>
                    <th>Live version said</th>
                    <th>Draft would say</th>
                  </tr>
                </thead>
                <tbody>
                  {version.simulation.rows.map((r) => (
                    <tr key={r.deal}>
                      <td>
                        <span className="br-mono br-mono--ink">{r.deal}</span>
                      </td>
                      <td>{brDate(r.date)}</td>
                      <td>{r.live}</td>
                      <td>
                        <b className="br-strong">{r.draft}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <TestView
        rule={rule}
        version={version}
        test={version.tests.find((t) => t.id === viewing)}
        canFix={isDraft}
        running={Boolean(anim)}
        onClose={() => setViewing(null)}
        onRun={startRun}
        onFix={(t, review) => {
          setViewing(null);
          setModal({ test: JSON.parse(JSON.stringify(t)), error: '', fix: review });
        }}
        onOpenDecision={(id) => {
          setViewing(null);
          go({ tab: null, d: id });
        }}
      />

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        size="lg"
        icon={FlaskConical}
        title={modal?.fix ? 'Fix test' : modal?.test?.id ? 'Edit test' : 'New test'}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setModal(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={doSave}>
              {modal?.fix ? 'Save and run tests' : 'Save test'}
            </Button>
          </>
        }
      >
        {modal && <TestFields rule={rule} version={version} terms={terms} state={modal} setState={setModal} />}
      </Modal>
    </div>
  );
}

// a test's View panel: what differs, what to change, why the rule answered that, and a fix that re-runs the tests
function TestView({ rule, version, test, canFix, running, onClose, onRun, onFix, onOpenDecision }) {
  const review = test ? testReview(rule, version, test) : null;
  const ran = test ? version.testRun?.results?.[test.id] : null;
  const bad = review ? review.checks.filter((c) => !c.ok).length : 0;
  return (
    <Drawer
      open={Boolean(test)}
      onClose={onClose}
      title={test?.name ?? ''}
      subtitle={review ? (review.pass ? 'Passes: the rule answers what the test expects' : `Fails: ${bad} thing${bad === 1 ? '' : 's'} differ${bad === 1 ? 's' : ''}`) : ''}
      footer={
        review && (
          <div className="br-tview__foot">
            <Button variant="neutral" block={false} onClick={onClose}>
              Close
            </Button>
            <Button variant="neutral" block={false} onClick={onRun} disabled={running}>
              {running ? <Loader2 size={13} className="br-spin" /> : <Play size={13} />}
              Run again
            </Button>
            {canFix && !review.pass && (
              <Button block={false} onClick={() => onFix(test, review)} disabled={running}>
                <Wrench size={13} />
                Fix this
              </Button>
            )}
          </div>
        )
      }
    >
      {review && (
        <div className="br-tview">
          <section>
            <h4 className="br-tview__h">Inputs</h4>
            <p className="br-tview__inputs">{factLine(test.facts)}</p>
          </section>
          <section>
            <h4 className="br-tview__h">Expected and actual</h4>
            <ul className="br-tview__checks">
              {review.checks.map((c) => (
                <li key={c.label} className={c.ok ? 'is-ok' : 'is-bad'}>
                  <span className="br-tview__mark">{c.ok ? <Check size={12} strokeWidth={3} /> : <XIcon size={12} strokeWidth={3} />}</span>
                  <b>{c.label}</b>
                  <span className="br-tview__vals">
                    {c.expected}
                    {!c.ok && (
                      <>
                        <ArrowRight size={12} aria-label="but the rule gave" />
                        <em>{c.actual}</em>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {ran && ran.pass !== review.pass && <p className="br-tview__stale">Changed since the last run. Run again to update the table.</p>}
          </section>
          {!review.pass && (
            <section>
              <h4 className="br-tview__h">What to change</h4>
              <ol className="br-tview__fixes">
                {review.fixes.map((x, i) => (
                  <li key={i}>
                    <span>{x.text}</span>
                    {x.decisionId && (
                      <button type="button" className="br-textbtn" onClick={() => onOpenDecision(x.decisionId)}>
                        Open decision
                      </button>
                    )}
                  </li>
                ))}
              </ol>
              <p className="br-tview__note">
                {canFix ? (
                  <>
                    <b>Fix this</b> opens the test with the fields to change marked; saving runs the tests again.
                  </>
                ) : (
                  'Tests change only in a draft. Press + Add test to start one.'
                )}
              </p>
            </section>
          )}
          <section>
            <h4 className="br-tview__h">Why the rule answered this</h4>
            {review.fired.length ? (
              <ul className="br-tview__fired">
                {review.fired.map((x, i) => (
                  <li key={i}>
                    <b>{x.name}</b>
                    <span>{x.kind === 'default' ? x.why : `because ${x.why || 'it always applies'}`}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="br-tview__inputs">No decision applied to these inputs.</p>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}

// a test's state: Not run · Queued · Running (spinner + thin bar) · Passed ✓ · Failed ✕
function TestState({ state }) {
  if (state === 'running')
    return (
      <span className="br-tstate br-tstate--running">
        <Loader2 size={13} className="br-spin" />
        Running
        <i className="br-tstate__bar" />
      </span>
    );
  if (state === 'pass')
    return (
      <span className="br-tstate br-tstate--pass">
        <span className="br-tstate__icon">
          <Check size={11} strokeWidth={3} />
        </span>
        Passed
      </span>
    );
  if (state === 'fail')
    return (
      <span className="br-tstate br-tstate--fail">
        <span className="br-tstate__icon">
          <XIcon size={11} strokeWidth={3} />
        </span>
        Failed
      </span>
    );
  return <span className="br-tstate br-tstate--idle">{state === 'queued' ? 'Queued' : 'Not run'}</span>;
}

function TestFields({ rule, version, terms, state, setState }) {
  const facts = factsOfTest(state.test);
  const setFact = (id, v) =>
    setState((s) => {
      const all = { ...factsOfTest(s.test), [id]: v };
      const base = baseFactsOf();
      const diff = Object.fromEntries(Object.entries(all).filter(([k, x]) => String(base[k]) !== String(x)));
      return { ...s, error: '', test: { ...s.test, facts: diff } };
    });
  const answer = describeAnswer(evaluate(rule, version, facts));
  const codes = [...new Set([...reasonCodesOf(version), ...state.test.expected.reasons])];
  // fix mode: the failing checks mark the expected fields, the conditions that didn't hold mark the inputs
  const fix = state.fix;
  const badCheck = (label) => fix?.checks.find((c) => c.label === label && !c.ok);
  const markOut = (label) => (badCheck(label) ? `The rule answers ${badCheck(label).actual}` : undefined);
  const inputTerms = new Set((fix?.fixes ?? []).flatMap((x) => x.terms ?? []));
  const markIn = (id) => (inputTerms.has(id) ? 'A condition looks at this input' : undefined);
  return (
    <>
      <ModalError error={state.error} />
      {fix && (
        <div className="br-fixnote" role="note">
          <b>Where the issue is</b>
          <ol>
            {fix.fixes.map((x, i) => (
              <li key={i}>{x.text}</li>
            ))}
          </ol>
          <span>Change the marked expectation to what the rule answers, or the marked input, then save. The line at the bottom shows what the rule would answer.</span>
        </div>
      )}
      <TextField label="Test case" required value={state.test.name} onChange={(e) => setState((s) => ({ ...s, error: '', test: { ...s.test, name: e.target.value } }))} />
      <div className="br-tpl-grid br-tpl-grid--3">
        {terms.map((t) =>
          t.type === 'list' ? (
            <SelectField key={t.id} label={t.label} options={t.values} value={facts[t.id] ?? ''} error={markIn(t.id)} onChange={(e) => setFact(t.id, e.target.value)} />
          ) : (
            <TextField
              key={t.id}
              label={t.label}
              type={t.type === 'date' ? 'date' : 'text'}
              inputMode={t.type === 'date' ? undefined : 'decimal'}
              value={facts[t.id] ?? ''}
              error={markIn(t.id)}
              onChange={(e) => setFact(t.id, t.type === 'date' ? e.target.value : Number(e.target.value.replace(/,/g, '')) || e.target.value)}
            />
          )
        )}
      </div>
      <div className="br-tpl-grid">
        {hasValidOutput(rule) ? (
          <SelectField label="Expected Valid" required options={['Yes', 'No']} error={markOut('Valid')} value={state.test.expected.valid ?? 'Yes'} onChange={(e) => setState((s) => ({ ...s, error: '', test: { ...s.test, expected: { ...s.test.expected, valid: e.target.value } } }))} />
        ) : (
          comparedOutputs(rule).map((name) => {
            const o = rule.outputs.find((x) => x.name === name);
            const v = state.test.expected.outputs?.[name] ?? '';
            const put = (x) => setState((s) => ({ ...s, error: '', test: { ...s.test, expected: { ...s.test.expected, outputs: { ...(s.test.expected.outputs ?? {}), [name]: x } } } }));
            if (o?.values) return <SelectField key={name} label={`Expected ${name}`} error={markOut(name)} options={['', ...o.values].map((x) => ({ value: x, label: x || '— (not set)' }))} value={v} onChange={(e) => put(e.target.value)} />;
            if (/account/i.test(name)) return <SelectField key={name} label={`Expected ${name}`} error={markOut(name)} options={['', ...GL_ACCOUNTS, 'Suspense – unmatched entries'].filter((x, i, a) => a.indexOf(x) === i).map((x) => ({ value: x, label: x || '— (not set)' }))} value={v} onChange={(e) => put(e.target.value)} />;
            return <TextField key={name} label={`Expected ${name}`} error={markOut(name)} value={v} onChange={(e) => put(e.target.value)} />;
          })
        )}
        <MultiSelectField label="Expected reasons" options={codes} error={markOut('Reasons')} value={state.test.expected.reasons} onChange={(v) => setState((s) => ({ ...s, error: '', test: { ...s.test, expected: { ...s.test.expected, reasons: v } } }))} />
      </div>
      <p className="br-reads">
        <b>The draft would answer:</b> {answer}
      </p>
    </>
  );
}

/* ======================================================================
 * Versions (§5.4.4)
 * ==================================================================== */

const ENV = { Live: 'Production', Retired: 'Production (retired)', 'Pending approval': 'Awaiting approval', Draft: 'Draft workspace' };

export function VersionsTab({ rule, onView }) {
  const user = useBrUser();
  const [rb, setRb] = useState(null); // { no, reason, error }
  const versions = [...rule.versions].sort((a, b) => b.no - a.no);
  const doRollback = () => {
    const res = rollback(rule.key, rb.no, rb.reason);
    if (!res.ok) return setRb((s) => ({ ...s, error: res.error }));
    setRb(null);
  };
  return (
    <div className="br-versions">
      <div className="br-versions__head">
        <h3>Version history</h3>
        <p>Each deal is decided by the version in force on its business date, so older versions stay here for Explain.</p>
      </div>
      <div className="br-grid-wrap">
        <table className="br-grid">
          <thead>
            <tr>
              <th>Version</th>
              <th>State</th>
              <th>Effective</th>
              <th>Environment</th>
              <th>Author</th>
              <th>Approver</th>
              <th>Source reference</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {versions.map((v) => (
              <tr key={v.no}>
                <td>
                  <b className="br-strong">v{v.no}</b>
                  {v.revision > 1 && <span className="br-muted"> · rev {v.revision}</span>}
                  {(v.note || v.basedOnNote) && <small className="br-grid__sub">{v.basedOnNote || v.note}</small>}
                </td>
                <td>
                  <Pill tone={VERSION_TONES[v.state]}>{v.state}</Pill>
                  {v.pending && <Pill tone="amber">{v.pending.submittedAt ? 'Change awaiting approval' : 'Changes pending'}</Pill>}
                </td>
                <td>{v.state === 'Draft' ? <span className="br-dash">—</span> : brDate(v.effective)}</td>
                <td>{ENV[v.state]}</td>
                <td>{v.author || '—'}</td>
                <td>{v.approver || '—'}</td>
                <td>{v.sourceRef ? <span className="br-mono br-mono--ink">{v.sourceRef}</span> : '—'}</td>
                <td className="br-versions__acts">
                  <button type="button" className="br-link" onClick={() => onView(v.no)}>
                    View
                  </button>
                  {v.state === 'Retired' && user.role === 'Approver' && (
                    <button type="button" className="br-link" onClick={() => setRb({ no: v.no, reason: ROLLBACK_REASON_PREFILL, error: '' })}>
                      <RotateCcw size={12} />
                      Roll back to
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal
        open={Boolean(rb)}
        onClose={() => setRb(null)}
        size="md"
        icon={RotateCcw}
        tone="warning"
        title={`Roll back to v${rb?.no}`}
        description="That version becomes live again immediately and the current live version retires."
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setRb(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={doRollback}>
              Roll back
            </Button>
          </>
        }
      >
        <ModalError error={rb?.error} />
        <TextAreaField label="Reason" required rows={3} value={rb?.reason ?? ''} onChange={(e) => setRb((s) => ({ ...s, reason: e.target.value, error: '' }))} />
      </Modal>
    </div>
  );
}

/* ======================================================================
 * Monitoring (§5.4.5)
 * ==================================================================== */

export function MonitoringTab({ rule }) {
  const m = monitoringOf(rule);
  const max = Math.max(1, ...m.firing.map((f) => f.count));
  const pct = (n) => `${Number(n).toFixed(1).replace(/\.0$/, '')}%`;
  return (
    <div className="br-mon">
      <div className="br-kpis br-kpis--4">
        <Kpi label="Evaluations (30 days)" value={m.evaluations.toLocaleString('en-US')} tone="lavender" />
        <Kpi label="Clean deals (default row)" value={pct(m.cleanPct)} tone="mint" />
        <Kpi label="Referred to an agent" value={pct(m.referredPct)} sub={m.referredPct ? `${pct(m.overridePct)} overridden` : 'No agent on this rule'} tone="sky" />
        <Kpi label="Speed p95" value={`${m.p95.toFixed(1)} ms`} sub="Target under 5 ms" tone={m.p95 < 5 ? 'butter' : 'rose'} />
      </div>
      <div className="br-mon__cols">
        <section className="br-mon__card">
          <h3 className="br-side-title">How often each decision fired (30 days)</h3>
          <ul className="br-bars">
            {m.firing.map((f) => (
              <li key={f.id} className={f.count === 0 ? 'is-zero' : ''}>
                <span className="br-bars__name">{f.name}</span>
                <span className="br-bars__track">
                  <span style={{ width: `${Math.max(f.count ? 2 : 0, (f.count / max) * 100)}%` }} />
                </span>
                <span className="br-bars__n">{f.count.toLocaleString('en-US')}</span>
              </li>
            ))}
          </ul>
          {m.neverFired.length > 0 && <p className="br-banner br-banner--amber">Never fired in 30 days: {m.neverFired.join(', ')} — noted for the quarterly review.</p>}
        </section>
        <section className="br-mon__card">
          <h3 className="br-side-title">Version running in each service</h3>
          <ul className="br-services">
            {m.services.map((s) => (
              <li key={s.service}>
                <span>{s.service}</span>
                <span className="br-mono br-mono--ink">{s.version}</span>
                <StatusChip tone={/behind/i.test(s.state) ? 'amber' : 'green'}>{s.state}</StatusChip>
              </li>
            ))}
          </ul>
          <p className="br-side-text">The engine alerts when services run different versions for more than 60 seconds.</p>
        </section>
      </div>
    </div>
  );
}
