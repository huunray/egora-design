import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Download, FileSpreadsheet, FileUp, Upload } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import SelectField from '../components/SelectField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Callout from '../components/Callout.jsx';
import { useToast } from '../components/Toast.jsx';
import { domainByName, domainStore, useDomainState, valueError } from '../data/domains.js';
import { downloadCsv, parseCsv } from '../utils/csv.js';
import { DM_BASE } from './DomainRegistryPage.jsx';
import './DomainPages.css';

const BACK = `${DM_BASE}/import-export?tab=imports`;
const STEPS = ['Upload', 'Validate', 'Confirm', 'Result'];
const SAMPLE = [
  ['bondStatus', 'MATURED', 'Bond has matured'],
  ['bondStatus', 'AUTHORIZED', 'Too long for the 1–8 rule'],
  ['bondStatus', 'PENDING', 'Already exists'],
  ['accountStatus', 'PENDING_KYC', 'Awaiting KYC documents'],
  ['addressMethod', 'SMS', 'Text message gateway'],
  ['accCurType', '', 'Missing value'],
  ['fooBar', 'X', 'Not a registered domain'],
];

// Validates parsed rows [{ domain, value, comment }] exactly like manual entry would
function validateRows(raw, defaultDomain) {
  const seen = {};
  return raw.map((r, i) => {
    const name = (r.domain || defaultDomain || '').trim();
    const d = domainByName(name);
    let error = null;
    if (!name) error = 'No domain given — pick one above or add a Domain column';
    else if (!d) error = `${name} isn’t a registered domain`;
    else if (d.status === 'Deprecated') error = `${d.name} is deprecated`;
    else if (d.type === 'System') error = `${d.name} is reserved — register domains from the Domain Registry`;
    else {
      const prior = (seen[d.id] ??= []);
      error = valueError(d, r.value, { staged: prior });
      if (!error) prior.push({ value: r.value });
    }
    return { row: i + 1, domain: d?.name ?? name, domainId: d?.id, value: r.value.trim(), comment: r.comment, error };
  });
}

// New import: upload → validate → confirm → result.
export default function ImportFormPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { domains } = useDomainState();
  const [step, setStep] = useState(0);
  const [defaultDomain, setDefaultDomain] = useState('');
  const [file, setFile] = useState(null);
  const [raw, setRaw] = useState([]);
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [result, setResult] = useState(null);
  const [over, setOver] = useState(false);
  const inputRef = useRef(null);

  const checked = useMemo(() => validateRows(raw, defaultDomain), [raw, defaultDomain]);
  const ready = checked.filter((r) => !r.error);
  const failed = checked.length - ready.length;
  const toApproval = ready.filter((r) => domainByName(r.domain)?.controlled).length;

  const loadText = (text, name) => {
    const rows = parseCsv(text);
    if (!rows.length) return toast('That file is empty');
    const head = rows[0].map((h) => h.trim().toLowerCase());
    const hasHeader = head.includes('value');
    const col = (n, fallback) => (hasHeader ? head.indexOf(n) : fallback);
    const [cd, cv, cc] = [col('domain', 0), col('value', 1), col('comment', 2)];
    const body = hasHeader ? rows.slice(1) : rows;
    setRaw(body.map((r) => ({ domain: r[cd] ?? '', value: r[cv] ?? '', comment: r[cc] ?? '' })));
    setFile(name);
    setStep(1);
  };

  const onFile = (f) => {
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) return toast('Please upload a .csv file (Excel files aren’t supported yet)');
    const reader = new FileReader();
    reader.onload = () => loadText(String(reader.result), f.name);
    reader.readAsText(f);
  };

  const useSample = () => {
    setRaw(SAMPLE.map(([domain, value, comment]) => ({ domain, value, comment })));
    setFile('sample-values.csv');
    setStep(1);
  };

  const downloadTemplate = () => {
    downloadCsv('domain-values-template.csv', [{ header: 'Domain', value: (r) => r[0] }, { header: 'Value', value: (r) => r[1] }, { header: 'Comment', value: (r) => r[2] }], [['bondStatus', 'EXAMPLE', 'Optional note']]);
  };

  const reset = () => {
    setStep(0);
    setFile(null);
    setRaw([]);
    setResult(null);
    setErrorsOnly(false);
  };

  const runImport = () => {
    const byDomain = {};
    ready.forEach((r) => (byDomain[r.domainId] ??= []).push(r));
    for (const [id, list] of Object.entries(byDomain)) domainStore.addValues(id, list, { batch: true });
    const touched = Object.keys(byDomain);
    const name = touched.length === 1 ? touched[0] : `${touched.length} domains`;
    domainStore.addImport({ file, domain: name, rows: checked.length, ok: ready.length, failed, status: failed ? 'Completed with errors' : 'Completed' });
    domainStore.logImport(name, ready.length, failed);
    setResult({ ok: ready.length, failed, approval: toApproval });
    setStep(3);
  };

  const downloadFailed = () => {
    downloadCsv('failed-rows.csv', [{ header: 'Row', value: (r) => r.row }, { header: 'Domain', value: (r) => r.domain }, { header: 'Value', value: (r) => r.value }, { header: 'Comment', value: (r) => r.comment }, { header: 'Error', value: (r) => r.error }], checked.filter((r) => r.error));
  };

  const previewRows = (errorsOnly ? checked.filter((r) => r.error) : checked).map((r) => ({ ...r, id: r.row }));
  const previewCols = [
    { key: 'row', header: 'Row', width: 44, render: (r) => <span className="muted">{r.row}</span> },
    { key: 'domain', header: 'Domain', render: (r) => r.domain || '—' },
    { key: 'value', header: 'Value', render: (r) => <b>{r.value || '—'}</b> },
    { key: 'comment', header: 'Comment', wrap: true, render: (r) => <span className="muted">{r.comment || '—'}</span> },
    { key: 'result', header: 'Result', wrap: true, render: (r) => (r.error ? <span className="err-text">{r.error}</span> : <StatusPill status="Ready" />) },
  ];

  return (
    <div className="dm-page">
      <PageHeader backTo={BACK} title="New import" subtitle="Upload a CSV, check every row, then confirm. Controlled-domain rows go to approval." />
      <Panel>
        <ol className="ie-steps ie-steps--flow" aria-label="Import steps">
          {STEPS.map((s, i) => (
            <li key={s} className={i === step ? 'is-active' : i < step ? 'is-done' : undefined}>
              <b>{i < step ? '✓' : i + 1}</b>
              {s}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <div className="ie-body ie-narrow">
            <SelectField
              label="Domain"
              value={defaultDomain}
              onChange={(e) => setDefaultDomain(e.target.value)}
              options={[{ value: '', label: 'Use the Domain column in the file' }, ...domains.filter((d) => d.type !== 'System').map((d) => d.name)]}
              placeholder="Use the Domain column in the file"
              hint="Rows without a Domain value go to this domain."
            />
            <div
              className={`dropzone${over ? ' is-over' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
              onDragOver={(e) => (e.preventDefault(), setOver(true))}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                onFile(e.dataTransfer.files[0]);
              }}
            >
              <FileUp size={28} />
              <span>
                <b>Drag a CSV here</b> or click to browse
              </span>
              <span>Columns: Domain, Value, Comment</span>
              <input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => onFile(e.target.files[0])} />
            </div>
            <div className="ie-actions ie-actions--split">
              <Button variant="neutral" block={false} onClick={downloadTemplate}>
                <FileSpreadsheet size={15} />
                Download template
              </Button>
              <Button variant="soft" block={false} onClick={useSample}>
                Try with sample data
              </Button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="ie-body">
            <div className="ie-summary">
              <span>
                <b>{file}</b> · <b className="ok">{ready.length} ready</b> · <b className={failed ? 'bad' : ''}>{failed} error{failed === 1 ? '' : 's'}</b>
              </span>
              <ToggleField label="Show errors only" checked={errorsOnly} onChange={setErrorsOnly} />
            </div>
            <DataTable columns={previewCols} rows={previewRows} pageSize={8} compact rowClass={(r) => (r.error ? 'row-error' : '')} empty={<p className="muted-note" style={{ padding: 20 }}>No errors — every row is ready.</p>} />
            <div className="ie-actions">
              <Button variant="neutral" block={false} onClick={reset}>
                Start over
              </Button>
              <Button block={false} disabled={!ready.length} onClick={() => setStep(2)}>
                Continue
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="ie-body ie-narrow">
            <Callout tone="info" title={`Import ${ready.length} row${ready.length === 1 ? '' : 's'}`}>
              {failed > 0 && <>{failed} row{failed === 1 ? ' has' : 's have'} errors and will be skipped. </>}
              {toApproval > 0 ? <>{toApproval} row{toApproval === 1 ? '' : 's'} belong to controlled domains and will be sent for approval.</> : 'All rows will be added straight away.'}
            </Callout>
            <div className="ie-actions">
              <Button variant="neutral" block={false} onClick={() => setStep(1)}>
                Back
              </Button>
              <Button block={false} onClick={runImport}>
                <Upload size={15} />
                Import {ready.length} row{ready.length === 1 ? '' : 's'}
              </Button>
            </div>
          </div>
        )}

        {step === 3 && result && (
          <div className="ie-body ie-narrow">
            <div className="ie-result">
              <span className="ie-result__icon">
                <CheckCircle2 size={24} />
              </span>
              <h3>Import finished</h3>
              <p>
                <b>{result.ok}</b> succeeded · <b>{result.failed}</b> failed
                {result.approval > 0 && <> · {result.approval} waiting for approval</>}
              </p>
              <div className="ie-actions">
                {result.failed > 0 && (
                  <Button variant="neutral" block={false} onClick={downloadFailed}>
                    <Download size={15} />
                    Download failed rows
                  </Button>
                )}
                <Button variant="neutral" block={false} onClick={reset}>
                  Import another file
                </Button>
                <Button block={false} onClick={() => navigate(BACK)}>
                  View imports
                </Button>
              </div>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
