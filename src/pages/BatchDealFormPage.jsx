import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Download, FileSpreadsheet, FileUp, Send, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import SelectField from '../components/SelectField.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { BATCHES_BASE, BATCH_QUEUES, DEAL_PRODUCTS, batchPath, findProduct } from '../config/dealProducts.js';
import { batchesStore, nextBatchRef, subTypeOptions } from '../data/batchDeals.js';
import { entitiesStore } from '../data/legalEntities.js';
import { downloadCsv, downloadExcel } from '../utils/csv.js';
import { todayIso } from '../utils/format.js';
import './DomainPages.css'; // the upload drop zone
import './BatchDealPages.css';

const ACCEPT = /\.(xls|xlsx|csv)$/i;
const MAX_BYTES = 10 * 1024 * 1024;
const UPLOAD_MS = 1000; // the mock upload takes about a second

const sizeLabel = (bytes) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

function fileProblem(f) {
  if (!ACCEPT.test(f.name)) return 'Use an .xls, .xlsx or .csv file.';
  if (f.size === 0) return 'The file is empty.';
  if (f.size > MAX_BYTES) return 'The file is larger than 10 MB.';
  return null;
}

const TEMPLATE_COLUMNS = ['Deal Reference', 'Counterparty', 'Product', 'Currency', 'Start Amount', 'Balance Amount', 'Settlement Date', 'Trade Date'];

function downloadTemplate(kind, productId) {
  const product = findProduct(productId) ?? findProduct('zcb');
  const today = todayIso();
  const sample = [
    `${product.prefix}${today.slice(0, 4)}/0000001`,
    entitiesStore.getAll()[0]?.fullName ?? '',
    product.name,
    'NGN',
    100000000,
    98500000,
    today,
    today,
  ];
  const columns = TEMPLATE_COLUMNS.map((header, i) => ({ header, value: (r) => r[i] }));
  if (kind === 'csv') downloadCsv('batch-deal-template.csv', columns, [sample]);
  else downloadExcel('batch-deal-template.xls', columns, [sample]);
}

export default function BatchDealFormPage() {
  const success = useSuccess();
  const { wide, toggle } = useWideLayout({ showInV2: true });
  const inputRef = useRef(null);
  const [previewRef] = useState(nextBatchRef);
  const [productId, setProductId] = useState('');
  const [subTypeId, setSubTypeId] = useState('');
  const [file, setFile] = useState(null); // { name, size, progress }
  const [fileError, setFileError] = useState(null);
  const [over, setOver] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);

  const uploading = Boolean(file) && file.progress < 100;

  // the chosen file "uploads" with a progress bar to 100%
  useEffect(() => {
    if (!uploading) return undefined;
    const t = setInterval(() => setFile((f) => f && { ...f, progress: Math.min(100, Math.round(((Date.now() - f.startedAt) / UPLOAD_MS) * 100)) }), 50);
    return () => clearInterval(t);
  }, [uploading]);

  const errors = {};
  if (!productId) errors.productId = 'Choose a deal type.';
  if (!subTypeId) errors.subTypeId = 'Choose a deal sub-type.';
  if (!file) errors.file = 'Attach the deal file.';
  const errorFor = (f) => (submitted && errors[f]) || undefined;

  const dirty = !saved && Boolean(productId || subTypeId || file);

  const pickFile = (f) => {
    if (!f) return;
    const problem = fileProblem(f);
    if (problem) return setFileError(problem);
    setFileError(null);
    setFile({ name: f.name, size: f.size, progress: 0, startedAt: Date.now() });
  };

  const removeFile = () => {
    setFile(null);
    setFileError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const submit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length || uploading) return;
    const batch = batchesStore.submit({ productId, subTypeId, file });
    setSaved(true);
    success(`${batch.dealCount} deals in ${batch.ref} were submitted for approval. The batch is now in the ${BATCH_QUEUES[0]} queue.`, batchPath(batch.ref), {
      copy: batch.ref,
      secondary: { label: 'Back to Batch Deals', to: BATCHES_BASE },
      primaryLabel: 'View Batch',
    });
  };

  const { leave, dialog } = useUnsavedChanges(dirty, { onSave: submit, saveLabel: 'Submit' });

  const onSubmit = (e) => {
    e.preventDefault();
    submit();
  };

  const typeSection = (
    <FormSection key="type" row={1} col={1} fold={false} title="Deal Details">
      <SelectField
        label="Deal type"
        required
        value={productId}
        onChange={(e) => {
          setProductId(e.target.value);
          setSubTypeId('');
        }}
        error={errorFor('productId')}
        options={DEAL_PRODUCTS.map((p) => ({ value: p.id, label: p.name }))}
        placeholder="Select Deal type"
      />
      <SelectField
        label="Deal sub-type"
        required
        disabled={!productId}
        value={subTypeId}
        onChange={(e) => setSubTypeId(e.target.value)}
        error={errorFor('subTypeId')}
        options={productId ? subTypeOptions(productId) : []}
        placeholder="Select Deal sub-type"
      />
    </FormSection>
  );

  const fileSection = (
    <FormSection key="file" row={1} col={2} fold={false} title="Upload">
      <div className="form-section__full">
        <div className="field">
          <span className="field__label">
            Deal File<span className="field__req">*</span>
          </span>
          {file ? (
            <div className="batch-file">
              <FileSpreadsheet size={22} className="batch-file__icon" />
              <div className="batch-file__body">
                <div className="batch-file__line">
                  <b className="batch-file__name">{file.name}</b>
                  <span className="batch-file__size">{sizeLabel(file.size)}</span>
                </div>
                <div className="batch-file__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={file.progress} aria-label="Upload progress">
                  <span style={{ width: `${file.progress}%` }} />
                </div>
              </div>
              {!uploading && <CheckCircle2 size={18} className="batch-file__done" aria-label="Uploaded" />}
              <button type="button" className="batch-file__remove" aria-label="Remove file" title="Remove file" onClick={removeFile}>
                <X size={15} />
              </button>
            </div>
          ) : (
            <div
              className={`dropzone${over ? ' is-over' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), inputRef.current?.click())}
              onDragOver={(e) => (e.preventDefault(), setOver(true))}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                pickFile(e.dataTransfer.files[0]);
              }}
            >
              <FileUp size={28} />
              <span>
                <b>Drag a file here</b> or click to browse
              </span>
              <span>.xls, .xlsx or .csv, up to 10 MB</span>
            </div>
          )}
          <input ref={inputRef} type="file" accept=".xls,.xlsx,.csv" hidden onChange={(e) => pickFile(e.target.files[0])} />
          {(fileError || errorFor('file')) && <p className="field__error">{fileError || errors.file}</p>}
        </div>
      </div>
      <div className="form-section__full batch-template">
        <span>Don’t have the template?</span>
        <Menu
          label="Download template"
          align="start"
          triggerClassName="batch-template__btn"
          trigger={
            <>
              <Download size={15} />
              Download template
              <ChevronDown size={14} />
            </>
          }
          items={[
            { label: 'Excel (.xls)', icon: FileSpreadsheet, onClick: () => downloadTemplate('xls', productId) },
            { label: 'CSV (.csv)', icon: FileSpreadsheet, onClick: () => downloadTemplate('csv', productId) },
          ]}
        />
      </div>
    </FormSection>
  );

  return (
    <div className="batch-page">
      <PageHeader onBack={() => leave(BATCHES_BASE)} title={previewRef} subtitle="Upload Batch Deal" actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => leave(BATCHES_BASE)}>
              Cancel
            </Button>
            <Button type="submit" block={false} disabled={uploading}>
              <Send size={15} />
              Submit
            </Button>
          </>
        }
      >
        {typeSection}
        {fileSection}
      </FormLayout>
      {dialog}
    </div>
  );
}
