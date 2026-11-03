import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileCode2,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  SearchX,
  Upload,
  Wand2,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import Callout from '../components/Callout.jsx';
import Tabs from '../components/Tabs.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { EOD_BASE, bumpMinor, canDevelop, savePythonDraft, useEod } from '../data/eodSetup.js';
import '../components/PullAccountModal.css';
import './EodSetupPages.css';

const BACK = `${EOD_BASE}?tab=processors`;

const TEMPLATE = `def run(context):
    records = context.records("lc_commission")
    flagged = 0
    for r in records:
        # your logic here
        pass
    context.log(f"Checked {len(records)} records")
    return context.result(processed=len(records), flagged=flagged, message="Done")
`;

const FUNCTIONS = [
  ['context.business_date', 'Active business date (YYYY-MM-DD)', 'context.business_date'],
  ['context.records(name)', "Fetch a collection's records", 'records = context.records("lc_commission")'],
  ['context.update(r, fields)', 'Stage record updates. Only with "Read and update".', 'context.update(r, {"accrued_to_date": 0})'],
  ['context.log(message)', 'Write a timestamped line to the execution log', 'context.log("message")'],
  ['context.result(processed=, flagged=, message=)', 'Tell EOD what happened. Required at the end.', 'return context.result(processed=len(records), flagged=0, message="Done")'],
];

const COLLECTIONS = {
  lc_commission: [['reference', 'str'], ['customer', 'str'], ['lc_amount', 'decimal'], ['currency', 'str'], ['commission_rate', 'decimal'], ['accrued_to_date', 'decimal'], ['last_accrual_date', 'date']],
  lc_outstanding: [['reference', 'str'], ['customer', 'str'], ['facility_id', 'str'], ['principal_outstanding', 'decimal'], ['currency', 'str'], ['maturity_date', 'date'], ['status', 'str']],
  guarantee_fees: [['reference', 'str'], ['applicant', 'str'], ['guarantee_amount', 'decimal'], ['fee_rate', 'decimal'], ['accrued_amount', 'decimal'], ['next_billing_date', 'date']],
  settlements: [['settlement_id', 'str'], ['instruction_ref', 'str'], ['settlement_amount', 'decimal'], ['settlement_currency', 'str'], ['value_date', 'date'], ['nostro_account', 'str'], ['status', 'str']],
};

const DATASETS = {
  sample: { label: 'Sample data', records: 240, note: '240 records' },
  previous: { label: 'Copy of the previous business day', records: 51200, note: '51,200 records, masked: customer names and account numbers are masked' },
};

// numbered section title: the order you work through the page in
function StepTitle({ n, children }) {
  return (
    <span className="eod-step">
      <span className="eod-step__n">{n}</span>
      {children}
    </span>
  );
}

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const clock = () => new Date().toLocaleTimeString('en-GB');

/* ---------- checks the code before it runs: brackets, block colons, entry point, permissions, result ---------- */

function lint(code, permission) {
  const lines = code.split('\n');
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/#.*$/, '').replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""');
    for (const ch of line) {
      if ('([{'.includes(ch)) stack.push({ ch, line: i + 1 });
      else if (pairs[ch]) {
        if (stack.at(-1)?.ch === pairs[ch]) stack.pop();
        else return { line: i + 1, message: `Unexpected '${ch}'.` };
      }
    }
  }
  if (stack.length) return { line: stack.at(-1).line, message: `'${stack.at(-1).ch}' is never closed.` };
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].replace(/#.*$/, '').trimEnd();
    if (/^\s*(def|if|elif|else|for|while|try|except|finally|with|class)\b/.test(t) && !t.endsWith(':')) return { line: i + 1, message: "Expected ':' at the end of this line.", fix: 'colon' };
  }
  if (!/def\s+run\s*\(\s*context\s*\)\s*:/.test(code)) return { line: 1, message: 'Define def run(context): as the entry point.' };
  const upd = lines.findIndex((l) => /context\.update\s*\(/.test(l));
  if (permission === 'read_only' && upd >= 0) return { line: upd + 1, message: 'context.update() needs “Read and update records”.', fix: 'permission' };
  if (!/context\.result\s*\(/.test(code)) return { line: lines.length, message: 'Return context.result(...) at the end.', fix: 'result' };
  return null;
}

/* ---------- simulated test run on an isolated copy (nothing is saved) ---------- */

function runTest(code, { dataset, permission, timeoutMinutes }) {
  const ds = DATASETS[dataset];
  const used = [...code.matchAll(/context\.records\(\s*["']([a-z_]+)["']\s*\)/g)].map((m) => m[1]);
  const unknown = used.find((c) => !COLLECTIONS[c]);
  const logs = [`${clock()}  Test started on an isolated copy · ${ds.label} (${ds.records.toLocaleString()} records)`];
  if (unknown) {
    const line = code.split('\n').findIndex((l) => l.includes(`"${unknown}"`) || l.includes(`'${unknown}'`)) + 1;
    logs.push(`${clock()}  Error: unknown collection '${unknown}'`);
    return { status: 'Failed', error: `Unknown collection '${unknown}'.`, line, logs };
  }
  const h = hash(code);
  const processed = ds.records;
  const flagged = Math.round(((h % 9) + 1) * (ds.records / 240));
  const sampleSeconds = 1.1 + (h % 7) / 10;
  const fullSeconds = Math.round(sampleSeconds * (DATASETS.previous.records / DATASETS.sample.records));
  const duration = dataset === 'sample' ? `${sampleSeconds.toFixed(1)} s` : `${Math.floor(fullSeconds / 60)} min ${fullSeconds % 60} s`;
  const estimate = `${Math.ceil(fullSeconds / 60)} min`;
  const overTimeout = fullSeconds > timeoutMinutes * 60;
  const wouldUpdate = permission === 'read_update' && /context\.update\s*\(/.test(code) ? Math.round(processed * 0.35) : null;
  [...code.matchAll(/context\.log\(\s*f?["'](.*?)["']\s*\)/g)].forEach((m) => logs.push(`${clock()}  ${m[1].replace(/\{len\(records\)\}/g, processed.toLocaleString()).replace(/\{[^}]*\}/g, '…')}`));
  logs.push(`${clock()}  context.result: processed=${processed}, flagged=${flagged}`);
  if (wouldUpdate != null) logs.push(`${clock()}  Would update ${wouldUpdate.toLocaleString()} records (shown only, never saved)`);
  logs.push(`${clock()}  Test finished in ${duration}`);
  const masked = dataset === 'previous';
  const sample = Array.from({ length: 5 }, (_, i) => ({
    ref: `LC/2026/${String(1001 + i * 37)}`,
    customer: masked ? 'C******* ****' : ['ADEBAYO OLUWASEUN', 'CHIOMA NWANKWO', 'IBRAHIM SULEIMAN', 'FOLASADE AKINTOLA', 'EMEKA OKONKWO'][i],
    account: masked ? `******${String(4510 + i * 13).slice(-4)}` : `000045${String(1001 + i * 13).slice(-4)}`,
    amount: (125000 + ((h >> i) % 90) * 1500).toLocaleString('en-NG', { minimumFractionDigits: 2 }),
    outcome: i < Math.min(5, flagged) % 3 + 1 ? 'Flagged' : 'OK',
  }));
  return {
    status: overTimeout ? 'Passed with a warning' : 'Passed',
    processed,
    flagged,
    duration,
    estimate: dataset === 'sample' ? estimate : null,
    overTimeout,
    wouldUpdate,
    logs,
    sample,
    at: new Date().toISOString(),
  };
}

/* ---------- page ---------- */

export default function EodPythonEditorPage() {
  const { id } = useParams();
  const { processors, role } = useEod();
  const existing = id ? processors.find((p) => p.id === id && p.sourceType === 'python') : null;
  if (id && !existing) {
    return (
      <div className="eod-page">
        <PageHeader title="Python processor" backTo={BACK} />
        <Panel>
          <EmptyState icon={SearchX} title="Processor not found" description="It may have been deleted. Go back to the catalog to pick another." />
        </Panel>
      </div>
    );
  }
  return <Editor key={id ?? 'new'} existing={existing} developer={canDevelop(role)} />;
}

function Editor({ existing, developer }) {
  const navigate = useNavigate();
  const toast = useToast();
  const fileRef = useRef(null);
  const codeRef = useRef(null);
  const gutterRef = useRef(null);

  const version = !existing ? '1.0.0' : existing.status === 'Active' || existing.status === 'Inactive' ? bumpMinor(existing.version) : existing.version;
  const [name, setName] = useState(existing?.displayName ?? '');
  const [desc, setDesc] = useState(existing?.description ?? '');
  const [permission, setPermission] = useState(existing?.permissionType ?? 'read_only');
  const [timeout, setTimeoutMin] = useState(String(existing?.timeoutMinutes ?? 10));
  const [code, setCode] = useState(existing?.codeSnippet ?? TEMPLATE);
  const [dataset, setDataset] = useState('sample');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [testedCode, setTestedCode] = useState(null);
  const [view, setView] = useState('log');
  const [showRef, setShowRef] = useState(false);
  const [focus, setFocus] = useState(false);
  const [replaceWith, setReplaceWith] = useState(null);
  const [nameTouched, setNameTouched] = useState(false);
  const [saved, setSaved] = useState(false);

  const timeoutMinutes = Math.max(1, Math.min(60, Number.parseInt(timeout, 10) || 10));
  const issue = useMemo(() => lint(code, permission), [code, permission]);
  const lineCount = code.split('\n').length;
  const changedSinceTest = testedCode != null && testedCode !== code;
  const passed = result && result.status !== 'Failed' && !changedSinceTest;
  const canSave = developer && name.trim() && passed && !issue;
  const dirty = !saved && (name !== (existing?.displayName ?? '') || desc !== (existing?.description ?? '') || code !== (existing?.codeSnippet ?? TEMPLATE) || permission !== (existing?.permissionType ?? 'read_only'));
  const { leave, dialog } = useUnsavedChanges(dirty, { title: 'Discard changes?', description: "This processor hasn't been saved as a draft. Discard your changes and leave?" });

  const status = !name.trim()
    ? ['Add a name', 'muted']
    : !result
      ? ['Not tested yet', 'muted']
      : changedSinceTest
        ? ['Code changed · run the test again', 'warn']
        : result.status === 'Failed'
          ? ['Last test failed', 'bad']
          : result.status === 'Passed with a warning'
            ? ['Passed with a warning', 'warn']
            : [`Last test passed · ${new Date(result.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`, 'ok'];

  const goToLine = (n) => {
    const el = codeRef.current;
    if (!el) return;
    const lines = code.split('\n');
    const start = lines.slice(0, n - 1).reduce((s, l) => s + l.length + 1, 0);
    el.focus();
    el.setSelectionRange(start, start + (lines[n - 1]?.length ?? 0));
    el.scrollTop = Math.max(0, (n - 4) * 20);
  };

  const autoFix = () => {
    if (!issue?.fix) return;
    if (issue.fix === 'permission') return setPermission('read_update');
    const lines = code.split('\n');
    if (issue.fix === 'colon') lines[issue.line - 1] = `${lines[issue.line - 1].trimEnd()}:`;
    if (issue.fix === 'result') {
      while (lines.length && !lines.at(-1).trim()) lines.pop();
      lines.push('    return context.result(processed=len(records), flagged=0, message="Done")', '');
    }
    setCode(lines.join('\n'));
  };

  const test = () => {
    if (issue) {
      setTestedCode(code);
      setResult({ status: 'Failed', error: issue.message, line: issue.line, logs: [`${clock()}  Error on line ${issue.line}: ${issue.message}`] });
      setView('log');
      return;
    }
    setRunning(true);
    setTimeout(() => {
      setResult(runTest(code, { dataset, permission, timeoutMinutes }));
      setTestedCode(code);
      setRunning(false);
    }, 1100);
  };

  const onFile = (f) => {
    if (!f) return;
    if (!/\.py$/i.test(f.name)) return toast('Please upload a .py file', { tone: 'warning' });
    f.text().then((text) => (code.trim() && code !== TEMPLATE ? setReplaceWith(text) : setCode(text)));
  };

  const save = () => {
    if (!canSave) return;
    const t = result;
    savePythonDraft({
      id: existing?.id,
      displayName: name.trim(),
      description: desc.trim(),
      permissionType: permission,
      timeoutMinutes,
      codeSnippet: code,
      testResult: { status: t.status, recordsProcessed: t.processed, duration: t.duration, recordsWouldUpdate: t.wouldUpdate, timestamp: t.at },
    });
    setSaved(true);
    toast('1 processor saved as draft. Submit for approval to use it.');
    navigate(BACK);
  };

  const downloadLog = () => {
    const url = URL.createObjectURL(new Blob([(result?.logs ?? []).join('\n')], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(name.trim() || 'processor').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-test-log.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copy = (text) => navigator.clipboard?.writeText(text).then(() => toast('Copied to clipboard'));

  return (
    <div className="eod-page eod-editor-page">
      <PageHeader
        title={existing ? `Edit ${existing.displayName}` : 'New Python processor'}
        subtitle={existing && version !== existing.version ? `Editing creates draft v${version}. v${existing.version} keeps running until it is approved.` : undefined}
        onBack={() => leave(BACK)}
      />
      {!developer && <Callout tone="warning">Only a developer can save Python processors. Switch to Developer to save this one.</Callout>}

      <div className="eod-editor">
        <div className="eod-editor__side">
          <Panel title={<StepTitle n={1}>Details</StepTitle>}>
            <div className="eod-card-body eod-form eod-form--tight">
              <div>
                <TextField label="Name" required value={name} error={nameTouched && !name.trim() ? 'Enter a name.' : undefined} onBlur={() => setNameTouched(true)} onChange={(e) => setName(e.target.value)} />
              </div>
              <TextAreaField label="Description" rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} />
              <p className="eod-meta-line">
                <span>
                  Version <b>{version}</b>
                </span>
                <span>
                  Runtime <b>Python 3.11</b>
                </span>              </p>
            </div>
          </Panel>

          <Panel title={<StepTitle n={2}>What it can do</StepTitle>}>
            <div className="eod-card-body eod-form eod-form--tight">
              <div className="eod-choice-cards eod-choice-cards--tight" role="radiogroup" aria-label="Permissions">
                {[
                  ['read_only', 'Read data only', 'Query collections and return results without modifying tables.'],
                  ['read_update', 'Read and update records', 'Allows context.update() on trade records in this stage.'],
                ].map(([v, t, s]) => (
                  <button key={v} type="button" role="radio" aria-checked={permission === v} className={`eod-choice${permission === v ? ' is-selected' : ''}`} onClick={() => setPermission(v)}>
                    <span className="eod-choice__dot" />
                    <span>
                      <b>{t}</b>
                      <small>{s}</small>
                    </span>
                  </button>
                ))}
                <div className="eod-locked-line" aria-disabled="true">
                  <Lock size={13} />
                  <span>Can't post to the ledger or call outside systems. Use system processors for postings.</span>
                  <span className="eod-always">Always off</span>
                </div>
              </div>
              <div className="eod-timeout">
                <TextField
                  label="Timeout"
                  type="number"
                  min={1}
                  max={60}
                  value={timeout}
                  error={timeout && (Number(timeout) < 1 || Number(timeout) > 60) ? 'Use 1 to 60 minutes.' : undefined}
                  onChange={(e) => setTimeoutMin(e.target.value)}
                  onBlur={() => setTimeoutMin(String(timeoutMinutes))}
                />
                <span className="eod-timeout__unit">minutes</span>
              </div>
            </div>
          </Panel>
        </div>

        <div className="eod-editor__main">
          <section className={`eod-code${focus ? ' is-focus' : ''}`}>
            <header className="eod-code__bar">
              <StepTitle n={3}>Code</StepTitle>
              <span className="eod-code__file">
                <FileCode2 size={15} />
                run.py
              </span>
              <div className="eod-code__tools">
                <Button variant="neutral" block={false} className="btn--sm" onClick={() => setCode(TEMPLATE)}>
                  <RotateCcw size={14} />
                  Reset to template
                </Button>
                <Button variant="neutral" block={false} className="btn--sm" onClick={() => fileRef.current?.click()}>
                  <Upload size={14} />
                  Upload .py file
                </Button>
                <Button variant={showRef ? 'soft' : 'neutral'} block={false} className="btn--sm" onClick={() => setShowRef((v) => !v)}>
                  <BookOpen size={14} />
                  {showRef ? 'Hide' : 'Show'} "What you can use"
                </Button>
                <Button variant="neutral" block={false} className="btn--sm" aria-label={focus ? 'Exit focus mode' : 'Focus mode'} title={focus ? 'Exit focus mode' : 'Focus mode'} onClick={() => setFocus((f) => !f)}>
                  {focus ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </Button>
              </div>
              <input ref={fileRef} type="file" accept=".py" hidden onChange={(e) => onFile(e.target.files[0])} />
            </header>
            <div className="eod-code__wrap">
              <div className="eod-code__editor">
                <pre ref={gutterRef} className="eod-code__gutter" aria-hidden="true">
                  {Array.from({ length: lineCount }, (_, i) => (
                    <span key={i} className={issue?.line === i + 1 ? 'is-error' : undefined}>
                      {i + 1}
                      {'\n'}
                    </span>
                  ))}
                </pre>
                <textarea
                  ref={codeRef}
                  className="eod-code__input"
                  spellCheck={false}
                  aria-label="Processor code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onScroll={(e) => {
                    if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && focus) setFocus(false);
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      const el = e.currentTarget;
                      const s = el.selectionStart;
                      const next = `${code.slice(0, s)}    ${code.slice(el.selectionEnd)}`;
                      setCode(next);
                      requestAnimationFrame(() => el.setSelectionRange(s + 4, s + 4));
                    }
                  }}
                />
              </div>
              {showRef && (
                <aside className="eod-code__ref">
                  <h4>Functions</h4>
                  <ul>
                    {FUNCTIONS.map(([fn, text, snippet]) => (
                      <li key={fn}>
                        <code>{fn}</code>
                        <small>{text}</small>
                        <button type="button" className="eod-copy" aria-label={`Copy ${fn}`} onClick={() => copy(snippet)}>
                          <Copy size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <h4>
                    <Database size={13} /> Data
                  </h4>
                  <ul>
                    {Object.entries(COLLECTIONS).map(([c, fields]) => (
                      <li key={c}>
                        <code>{c}</code>
                        <small>{fields.map(([f, t]) => `${f} (${t})`).join(', ')}</small>
                        <button type="button" className="eod-copy" aria-label={`Copy ${c}`} onClick={() => copy(`records = context.records("${c}")`)}>
                          <Copy size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </aside>
              )}
            </div>
            {issue && (
              <div className="eod-code__error" role="alert">
                <XCircle size={15} />
                <span>
                  Line {issue.line}: {issue.message}
                </span>
                <button type="button" className="eod-link" onClick={() => goToLine(issue.line)}>
                  Go to line {issue.line}
                </button>
                {issue.fix && (
                  <button type="button" className="eod-link" onClick={autoFix}>
                    <Wand2 size={13} />
                    Auto-fix
                  </button>
                )}
              </div>
            )}
          </section>

          <Panel title={<StepTitle n={4}>Test execution</StepTitle>}>
            <div className="eod-card-body eod-form">
              <div className="eod-datasets" role="radiogroup" aria-label="Dataset">
                {Object.entries(DATASETS).map(([k, d]) => (
                  <button key={k} type="button" role="radio" aria-checked={dataset === k} className={`eod-choice${dataset === k ? ' is-selected' : ''}`} onClick={() => setDataset(k)}>
                    <span className="eod-choice__dot" />
                    <span>
                      <b>{d.label}</b>
                      <small>{d.note}</small>
                    </span>
                  </button>
                ))}
              </div>
              <div className="eod-test-run">
                <Button block={false} disabled={running} onClick={test}>
                  <Play size={15} />
                  {running ? 'Running…' : 'Run test'}
                </Button>
                {running && <span className="pull-spinner" aria-hidden="true" />}
              </div>

              {result && !running && (
                <div className={`eod-result eod-result--${result.status === 'Failed' ? 'bad' : result.status === 'Passed' ? 'ok' : 'warn'}`}>
                  <div className="eod-result__head">
                    {result.status === 'Failed' ? <XCircle size={18} /> : result.status === 'Passed' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
                    <StatusPill status={result.status} />
                    <span>A pass means it ran safely. The approver checks the results are right.</span>
                  </div>
                  {result.status === 'Failed' ? (
                    <p className="eod-result__error">
                      {result.error}{' '}
                      {result.line > 0 && (
                        <button type="button" className="eod-link" onClick={() => goToLine(result.line)}>
                          Line {result.line}
                        </button>
                      )}
                    </p>
                  ) : (
                    <>
                      <dl className="eod-result__figures">
                        <div>
                          <dt>Processed</dt>
                          <dd>{result.processed.toLocaleString()}</dd>
                        </div>
                        <div>
                          <dt>Flagged</dt>
                          <dd>{result.flagged.toLocaleString()}</dd>
                        </div>
                        <div>
                          <dt>Duration</dt>
                          <dd>{result.duration}</dd>
                        </div>
                        {result.estimate && (
                          <div>
                            <dt>Estimated at full volume</dt>
                            <dd>{result.estimate}</dd>
                          </div>
                        )}
                      </dl>
                      {result.overTimeout && <Callout tone="warning">It may be stopped at EOD. Increase the timeout or make it faster.</Callout>}
                      {result.wouldUpdate != null && <p className="eod-would">Would update {result.wouldUpdate.toLocaleString()} records (shown only, never saved)</p>}
                    </>
                  )}
                  <div className="eod-result__views">
                    <Tabs
                      label="Result views"
                      value={view}
                      onChange={setView}
                      tabs={[
                        { value: 'log', label: 'Execution log' },
                        ...(result.sample ? [{ value: 'results', label: 'Test results' }] : []),
                      ]}
                    />
                    <Button variant="neutral" block={false} className="btn--sm" onClick={downloadLog}>
                      <Download size={14} />
                      Download log
                    </Button>
                  </div>
                  {view === 'log' || !result.sample ? (
                    <pre className="eod-log">{result.logs.join('\n')}</pre>
                  ) : (
                    <table className="attr-table eod-sample">
                      <thead>
                        <tr>
                          <th>Reference</th>
                          <th>Customer</th>
                          <th>Account</th>
                          <th>Amount</th>
                          <th>Calculated Outcome</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.sample.map((r) => (
                          <tr key={r.ref}>
                            <td>{r.ref}</td>
                            <td>{r.customer}</td>
                            <td className="num">{r.account}</td>
                            <td className="num">{r.amount}</td>
                            <td>{r.outcome}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>

      <footer className="eod-editor__foot">
        <span className={`eod-editor__status is-${status[1]}`}>
          {status[1] === 'ok' ? <CheckCircle2 size={15} /> : status[1] === 'bad' ? <XCircle size={15} /> : status[1] === 'warn' ? <AlertTriangle size={15} /> : null}
          {status[0]}
        </span>
        {developer && name.trim() && !canSave && <small className="eod-editor__hint">Run a test that passes first</small>}
        <Button variant="outline" block={false} onClick={() => leave(BACK)}>
          Cancel
        </Button>
        <Button block={false} disabled={!canSave} title={canSave ? undefined : !developer ? 'Only a developer can save Python processors.' : !name.trim() ? 'Add a name' : 'Run a test that passes first'} onClick={save}>
          Save as draft
        </Button>
      </footer>

      <ConfirmDialog
        open={replaceWith !== null}
        tone="primary"
        title="Replace the current code?"
        message="The uploaded file replaces everything in the editor."
        confirmLabel="Replace"
        onCancel={() => setReplaceWith(null)}
        onConfirm={() => {
          setCode(replaceWith);
          setReplaceWith(null);
        }}
      />
      {dialog}
    </div>
  );
}
