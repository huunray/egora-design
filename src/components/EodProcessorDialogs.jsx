import { useRef, useState } from 'react';
import { Check, CheckCircle2, ChevronDown, ChevronRight, Code2, Copy, FileArchive, FileCode2, FileUp, History, Info, Send, ShieldCheck, ShieldX, UploadCloud, X, XCircle } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import Callout from './Callout.jsx';
import StatusPill from './StatusPill.jsx';
import { useToast } from './Toast.jsx';
import { JAR_CLASSES, JAR_LIMIT_MB, JAR_SKIPPED, actor, approveProcessor, getEod, isAuthor, rejectProcessor, saveJarDrafts, submitProcessor, usedIn, usedInLabel } from '../data/eodSetup.js';
import { formatDateTime } from '../utils/format.js';
import './PullAccountModal.css';

const cancel = (onClose, label = 'Cancel') => (
  <Button variant="neutral" block={false} onClick={onClose}>
    {label}
  </Button>
);

export function CopyText({ text }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="eod-copy"
      title="Copy"
      aria-label={`Copy ${text}`}
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(text).then(
          () => toast('Copied to clipboard'),
          () => toast('Copy it by hand — the clipboard isn’t available', { tone: 'warning' })
        );
      }}
    >
      <Copy size={13} />
    </button>
  );
}

/* ---------- processor details ---------- */

export function ProcessorDetailsModal({ processor: p, onClose }) {
  const where = usedInLabel(p.id);
  return (
    <Modal open onClose={onClose} title={p.displayName} description={p.description} icon={p.sourceType === 'python' ? FileCode2 : FileArchive} size="md" actions={cancel(onClose, 'Close')}>
      <dl className="eod-dl">
        <dt>Technical identifier</dt>
        <dd>
          <code>{p.technicalName}</code>
          <CopyText text={p.technicalName} />
        </dd>
        <dt>Source artifact</dt>
        <dd>{p.source}</dd>
        <dt>Version</dt>
        <dd>v{p.version}</dd>
        <dt>Status</dt>
        <dd>
          <StatusPill status={p.status} />
        </dd>
        <dt>Used in</dt>
        <dd>{where.length ? where.join(', ') : '—'}</dd>
        <dt>Last updated by</dt>
        <dd>
          {p.lastUpdatedBy} · {formatDateTime(p.lastUpdated)}
        </dd>
        {p.rejectionReason && (
          <>
            <dt>Rejection reason</dt>
            <dd>{p.rejectionReason}</dd>
          </>
        )}
      </dl>
    </Modal>
  );
}

/* ---------- add a processor: JAR or Python ---------- */

export function AddProcessorChoice({ onJar, onPython, onClose }) {
  const [pick, setPick] = useState('jar');
  const options = [
    ['jar', FileArchive, 'Upload a JAR', "Add processors from a Java package. We'll find them for you.", `.jar up to ${JAR_LIMIT_MB} MB`],
    ['python', FileCode2, 'Write Python', 'Write a processor in the browser and test it.', 'Python 3.11 · tested on an isolated copy'],
  ];
  return (
    <Modal
      open
      onClose={onClose}
      title="Add processor"
      icon={Code2}
      size="md"
      actions={
        <>
          {cancel(onClose)}
          <Button block={false} onClick={pick === 'jar' ? onJar : onPython}>
            Continue
          </Button>
        </>
      }
    >
      <div className="eod-tiles" role="radiogroup" aria-label="How to add">
        {options.map(([v, Icon, title, text, meta]) => (
          <button key={v} type="button" role="radio" aria-checked={pick === v} className={`eod-tile${pick === v ? ' is-selected' : ''}`} onClick={() => setPick(v)} onDoubleClick={v === 'jar' ? onJar : onPython}>
            <span className="eod-tile__icon">
              <Icon size={18} strokeWidth={1.6} />
            </span>
            <b>{title}</b>
            <small>{text}</small>
            <em>{meta}</em>
          </button>
        ))}
      </div>
    </Modal>
  );
}

/* ---------- upload a JAR: select → scan → review ---------- */

const versionOf = (name) => name.match(/(\d+\.\d+\.\d+)/)?.[1];
const bumpPatch = (v) => {
  const [a, b, c] = v.split('.').map(Number);
  return `${a}.${b}.${c + 1}`;
};
const sizeOf = (bytes) => (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export function JarUploadModal({ replace, onClose }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [notes, setNotes] = useState('');
  const [step, setStep] = useState('select'); // select | scanning | review
  const [scan, setScan] = useState(null);
  const [rows, setRows] = useState([]);
  const [showSkipped, setShowSkipped] = useState(false);
  const [drag, setDrag] = useState(false);

  const current = getEod().processors;
  const version = file ? versionOf(file.name) ?? bumpPatch(replace?.version ?? '2.4.0') : '';

  const choose = (f) => {
    if (!f) return;
    if (!/\.jar$/i.test(f.name)) return setFileError('Choose a Java Archive (.jar) file.');
    if (f.size > JAR_LIMIT_MB * 1024 * 1024) return setFileError(`The file is larger than ${JAR_LIMIT_MB} MB.`);
    setFileError('');
    setFile(f);
  };

  const runScan = () => {
    setStep('scanning');
    setTimeout(() => {
      // a file that isn't signed with the bank's root keys (and carries a restricted library) fails verification
      const failed = /unsigned|untrusted/i.test(file.name);
      const classes = replace ? JAR_CLASSES.filter((c) => c.technicalName === replace.technicalName) : JAR_CLASSES;
      const found = classes.map((c) => {
        const existing = current.find((p) => p.technicalName.toLowerCase() === c.technicalName.toLowerCase());
        const badge = !existing ? 'New' : existing.version !== version ? 'Changed' : 'Unchanged';
        const uses = existing ? usedIn(existing.id) : [];
        return { ...c, displayName: existing?.displayName ?? c.displayName, description: existing?.description ?? c.description, badge, uses, oldVersion: existing?.activeVersion ?? existing?.version, picked: badge !== 'Unchanged' };
      });
      setScan({ failed, count: found.length });
      setRows(found);
      setStep('review');
    }, 1200);
  };

  const edit = (i, patch) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const picked = rows.filter((r) => r.picked);
  const save = () => {
    const n = saveJarDrafts({ fileName: file.name, version, releaseNotes: notes.trim(), picks: picked, replaceId: replace?.id });
    toast(`${n} processor${n === 1 ? '' : 's'} saved as draft. Submit ${n === 1 ? 'it' : 'them'} for approval to use ${n === 1 ? 'it' : 'them'}.`);
    onClose();
  };

  const title = replace ? `Replace file — ${replace.displayName}` : 'Upload a JAR';
  const reset = () => {
    setFile(null);
    setScan(null);
    setRows([]);
    setStep('select');
  };

  return (
    <Modal
      open
      onClose={step === 'scanning' ? () => {} : onClose}
      title={title}
      description={step === 'review' ? 'Step 2 of 2: review what was found.' : 'Step 1 of 2: select a package.'}
      icon={FileArchive}
      size="xl"
      actions={
        step === 'select' ? (
          <>
            {cancel(onClose)}
            <Button block={false} disabled={!file} onClick={runScan}>
              <ShieldCheck size={15} />
              Scan file
            </Button>
          </>
        ) : step === 'review' && scan?.failed ? (
          <Button block={false} onClick={reset}>
            <FileUp size={15} />
            Upload a different file
          </Button>
        ) : step === 'review' ? (
          <>
            <Button variant="neutral" block={false} className="eod-modal-left" onClick={reset}>
              Back
            </Button>
            {cancel(onClose)}
            <Button block={false} disabled={picked.length === 0} onClick={save}>
              Save {picked.length} as draft
            </Button>
          </>
        ) : null
      }
    >
      {step === 'select' && (
        <div className="eod-form">
          <div>
            <p className="eod-label">
              Java Archive (.jar) <span className="field__req">*</span>
            </p>
            {!file ? (
              <button
                type="button"
                className={`eod-drop${drag ? ' is-over' : ''}`}
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  choose(e.dataTransfer.files[0]);
                }}
              >
                <UploadCloud size={22} />
                <b>Drag a .jar here or click to browse</b>
                <small>.jar only, up to {JAR_LIMIT_MB} MB</small>
              </button>
            ) : (
              <div className="eod-file">
                <span className="eod-file__icon">
                  <FileArchive size={18} />
                </span>
                <span className="eod-file__main">
                  <b>{file.name}</b>
                  <small>
                    v{version} · {sizeOf(file.size)} · uploaded by {actor().name} · {formatDateTime(new Date().toISOString())}
                  </small>
                </span>
                <StatusPill status="Ready" />
                <button type="button" className="eod-copy" aria-label="Remove file" onClick={() => setFile(null)}>
                  <X size={14} />
                </button>
              </div>
            )}
            <input ref={inputRef} type="file" accept=".jar" hidden onChange={(e) => choose(e.target.files[0])} />
            {fileError && <p className="field__error">{fileError}</p>}
          </div>
          <div>
            <TextAreaField label="Release notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
      )}

      {step === 'scanning' && (
        <div className="pull-loading" role="status" aria-live="polite">
          <div className="pull-loading__head">
            <span className="pull-spinner" aria-hidden="true" />
            <span>
              <b>Scanning {file.name}</b>
              <small>Checking the file, its signature and its libraries…</small>
            </span>
          </div>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="pull-skeleton" style={{ width: `${92 - i * 9}%` }} aria-hidden="true" />
          ))}
        </div>
      )}

      {step === 'review' && (
        <div className="eod-form">
          <div>
            <p className="eod-label">Package verification checks</p>
            <ul className="eod-checks-list">
              {[
                ['File is valid', true],
                [scan.failed ? 'Signature check failed' : 'Signature verified', !scan.failed],
                [scan.failed ? 'Restricted library detected (log4j 1.2)' : 'No restricted libraries found', !scan.failed],
                [`${scan.count} processor${scan.count === 1 ? '' : 's'} found`, !scan.failed],
              ].map(([label, ok]) => (
                <li key={label} className={ok ? 'is-ok' : 'is-bad'}>
                  {ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  {label}
                </li>
              ))}
            </ul>
          </div>

          {scan.failed ? (
            <Callout tone="danger" icon={ShieldX} title="Scan aborted. Security policy restriction.">
              The cryptographic signature does not match bank root keys, and a restricted library was found. Nothing can be registered from this file.
            </Callout>
          ) : (
            <>
              <div className="eod-found">
                <header>
                  <label className="check">
                    <input type="checkbox" checked={rows.length > 0 && picked.length === rows.length} onChange={(e) => setRows((r) => r.map((x) => ({ ...x, picked: e.target.checked })))} />
                    <span>Select all</span>
                  </label>
                  <span>
                    Discovered processors ({rows.length}) · {picked.length} selected
                  </span>
                </header>
                <ul>
                  {rows.map((r, i) => (
                    <li key={r.technicalName} className={r.picked ? 'is-picked' : undefined}>
                      <input type="checkbox" aria-label={`Select ${r.technicalName}`} checked={r.picked} onChange={(e) => edit(i, { picked: e.target.checked })} />
                      <div className="eod-found__main">
                        <div className="eod-found__cls">
                          <code>{r.technicalName.split('.').pop()}</code>
                          <StatusPill status={r.badge} />
                        </div>
                        <div className="eod-found__fields">
                          <TextField label="Display name" value={r.displayName} onChange={(e) => edit(i, { displayName: e.target.value })} />
                          <TextField label="Description" value={r.description} onChange={(e) => edit(i, { description: e.target.value })} />
                        </div>
                        {r.badge === 'Changed' && r.uses.length > 0 && (
                          <p className="eod-found__note">
                            <Info size={13} />
                            Used in {r.uses.map((u) => `${u.pipelineId} · Stage ${u.stageNo} ${u.stageName}`).join(', ')}. The stage keeps version {r.oldVersion} until you update it.
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              {!replace && (
                <div className="eod-skipped">
                  <button type="button" className="eod-link" aria-expanded={showSkipped} onClick={() => setShowSkipped((v) => !v)}>
                    {showSkipped ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    {JAR_SKIPPED.length} classes skipped · Not a processor (doesn't implement EodProcessor)
                  </button>
                  {showSkipped && (
                    <ul>
                      {JAR_SKIPPED.map((s) => (
                        <li key={s.technicalName}>
                          <code>{s.technicalName}</code>
                          <span>{s.reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ---------- submit for approval ---------- */

export function verificationOf(p) {
  if (p.sourceType === 'python') {
    const t = p.testResult;
    return t ? `${t.status} · ${t.recordsProcessed?.toLocaleString()} records · ${t.duration}` : 'Not tested';
  }
  return p.scanResult ?? '4 checks passed · Clean';
}

export function SubmitModal({ processor: p, onClose }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const submit = () => {
    setTouched(true);
    if (!reason.trim()) return;
    submitProcessor(p.id, reason.trim());
    toast(`'${p.displayName}' submitted for approval.`);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Submit for approval"
      icon={Send}
      size="md"
      actions={
        <>
          {cancel(onClose)}
          <Button block={false} onClick={submit}>
            <Send size={15} />
            Submit for approval
          </Button>
        </>
      }
    >
      <dl className="eod-dl">
        <dt>Name</dt>
        <dd>{p.displayName}</dd>
        <dt>Source</dt>
        <dd>{p.source}</dd>
        <dt>Version</dt>
        <dd>v{p.version}</dd>
        <dt>Author</dt>
        <dd>{p.lastUpdatedBy}</dd>
        <dt>Verification</dt>
        <dd>{verificationOf(p)}</dd>
      </dl>
      <TextAreaField label="Reason for submission" required rows={3} value={reason} error={touched && !reason.trim() ? 'Reason is required for IT audit trail.' : undefined} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );
}

/* ---------- review & approve (IT approver) ---------- */

export function ReviewModal({ processor: p, onClose }) {
  const toast = useToast();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const blocked = isAuthor(p);

  const approve = () => {
    if (approveProcessor(p.id)) {
      toast(`'${p.displayName}' approved and is now active.`);
      onClose();
    }
  };
  const reject = () => {
    setTouched(true);
    if (!reason.trim()) return;
    rejectProcessor(p.id, reason.trim());
    toast(`'${p.displayName}' rejected: ${reason.trim()}`, { tone: 'warning' });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Review & approve"
      description={`${p.displayName} · v${p.version}`}
      icon={ShieldCheck}
      size="lg"
      actions={
        rejecting ? (
          <>
            <Button variant="neutral" block={false} onClick={() => setRejecting(false)}>
              Back
            </Button>
            <Button variant="danger" block={false} onClick={reject}>
              Confirm rejection
            </Button>
          </>
        ) : (
          <>
            {cancel(onClose, 'Close')}
            <Button variant="outline" block={false} onClick={() => setRejecting(true)}>
              Reject
            </Button>
            <Button block={false} disabled={blocked} title={blocked ? 'Can’t be approved by the person who added it — always on' : undefined} onClick={approve}>
              <Check size={15} />
              Approve
            </Button>
          </>
        )
      }
    >
      <dl className="eod-dl eod-dl--two">
        <dt>Name</dt>
        <dd>{p.displayName}</dd>
        <dt>Technical name</dt>
        <dd>
          <code>{p.technicalName}</code>
        </dd>
        <dt>Version</dt>
        <dd>v{p.version}</dd>
        <dt>Type</dt>
        <dd>{p.sourceType === 'python' ? 'Python Script' : 'Java Archive'}</dd>
        <dt>Submitted by</dt>
        <dd>
          {p.submittedBy} · {formatDateTime(p.submittedAt)}
        </dd>
        <dt>Source package</dt>
        <dd>{p.source}</dd>
        <dt className="is-wide">Description</dt>
        <dd className="is-wide">{p.description || '—'}</dd>
      </dl>
      <div className="eod-review-block">
        <p className="eod-label">Author Notes & Justification</p>
        <p className="eod-text">{p.submissionReason}</p>
      </div>
      <Callout tone="success" icon={ShieldCheck} title={p.sourceType === 'python' ? 'Automated Sandbox Test Passed' : 'JAR Security & Bytecode Scan Clean'}>
        {verificationOf(p)}
      </Callout>
      {p.sourceType === 'python' && (
        <div className="eod-review-block">
          <p className="eod-label">Implementation code</p>
          <pre className="eod-code-view">{p.codeSnippet}</pre>
        </div>
      )}
      <div className={`eod-sod${blocked ? ' is-blocked' : ''}`}>
        <ShieldCheck size={16} />
        <span>Can't be approved by the person who added it — always on</span>
        <b>{blocked ? 'Action Blocked' : 'Verified Distinct'}</b>
      </div>
      {rejecting && <TextAreaField label="Reason" required rows={3} value={reason} error={touched && !reason.trim() ? 'A rejection reason is required for the audit record.' : undefined} onChange={(e) => setReason(e.target.value)} />}
    </Modal>
  );
}

/* ---------- version history ---------- */

// line diff (longest common subsequence) between the active and the draft code
function diffLines(a = '', b = '') {
  const x = a.split('\n');
  const y = b.split('\n');
  const m = x.map(() => Array(y.length + 1).fill(0));
  m.push(Array(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) m[i][j] = x[i] === y[j] ? m[i + 1][j + 1] + 1 : Math.max(m[i + 1][j], m[i][j + 1]);
  const out = [];
  let i = 0;
  let j = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) {
      out.push([' ', x[i]]);
      i++;
      j++;
    } else if (m[i + 1][j] >= m[i][j + 1]) out.push(['-', x[i++]]);
    else out.push(['+', y[j++]]);
  }
  while (i < x.length) out.push(['-', x[i++]]);
  while (j < y.length) out.push(['+', y[j++]]);
  return out;
}

export function VersionHistoryModal({ processor: p, onClose }) {
  const [diffOpen, setDiffOpen] = useState(false);
  const where = usedInLabel(p.id);
  const running = p.activeVersion;
  const hasDraft = running && p.version !== running && p.sourceType === 'python';
  return (
    <Modal open onClose={onClose} title="Version history" description={p.displayName} icon={History} size="lg" actions={cancel(onClose, 'Close')}>
      <div className="eod-running">
        <p className="eod-label">Running version in production</p>
        {running ? (
          <>
            <p className="eod-running__ver">
              <b>v{running}</b> · {where.length ? where.join(', ') : 'Not used in any stage'}
            </p>
          </>
        ) : (
          <p className="eod-text">No version has been approved yet.</p>
        )}
      </div>
      <p className="eod-label">Revisions & releases</p>
      <ol className="eod-revisions">
        {(p.versionHistory ?? []).map((v, i) => (
          <li key={`${v.version}-${i}`}>
            <span className="eod-revisions__ver">v{v.version}</span>
            <StatusPill status={v.status === 'Superseded' ? 'Inactive' : v.status} />
            <span className="eod-revisions__main">
              <span>{v.reason}</span>
              <small>
                {formatDateTime(v.updatedAt)} · edited by {v.updatedBy}
                {v.approvedBy ? ` · approved by ${v.approvedBy}` : ''}
              </small>
            </span>
            {i === 0 && hasDraft && (
              <button type="button" className="eod-link" onClick={() => setDiffOpen((o) => !o)}>
                {diffOpen ? 'Hide changes' : 'View changes'}
              </button>
            )}
          </li>
        ))}
      </ol>
      {diffOpen && (
        <pre className="eod-diff" aria-label={`Changes from v${running} to v${p.version}`}>
          {diffLines(p.activeVersionCode, p.codeSnippet).map(([k, line], i) => (
            <span key={i} className={k === '+' ? 'is-add' : k === '-' ? 'is-del' : undefined}>
              {k} {line}
              {'\n'}
            </span>
          ))}
        </pre>
      )}
    </Modal>
  );
}
