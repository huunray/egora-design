import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ChevronDown, Download, FileSpreadsheet, FileUp, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import SelectField from '../components/SelectField.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import Menu from '../components/Menu.jsx';
import BatchDealsEditor from '../components/BatchDealsEditor.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { BATCH_HISTORY, BATCH_QUEUES, DEALS_BASE, DEAL_PRODUCTS, batchPath, findProduct } from '../config/dealProducts.js';
import { batchesStore, nextBatchRef, sampleDealsForFile, subTypeOptions } from '../data/batchDeals.js';
import { entitiesStore } from '../data/legalEntities.js';
import { downloadTemplate, fileProblem, readSheet, rowDeal, rowFromDeal, rowProblems, sizeLabel, toRows } from '../utils/batchFile.js';
import { todayIso } from '../utils/format.js';
import './DomainPages.css'; // the upload drop zone
import './BatchDealPages.css';

const UPLOAD_MS = 1000; // the mock upload takes about a second

/*
 * Upload Batch Deal (/operation/batch-deals/new): Deal type + sub-type, the Deal File (read in the browser), and
 * the Deals in the File, editable in place before submitting.
 */
export default function BatchDealFormPage() {
  const success = useSuccess();
  const navigate = useNavigate();
  const { wide, toggle } = useWideLayout({ showInV2: true });
  const inputRef = useRef(null);
  const [shownRef, setShownRef] = useState(nextBatchRef);
  const [productId, setProductId] = useState('');
  const [subTypeId, setSubTypeId] = useState('');
  const [file, setFile] = useState(null); // { name, size, progress, startedAt }
  const [rows, setRows] = useState(null); // the file's deals, once read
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
  if (!productId) errors.productId = 'Choose the deal type.';
  if (!subTypeId) errors.subTypeId = 'Choose the deal sub-type.';
  if (!file) errors.file = 'Choose the file.';
  else if (uploading) errors.file = 'Wait for the file to finish uploading.';
  else if (rows && rows.length === 0) errors.deals = 'Add at least one deal.';
  else if (rows?.some((r) => rowProblems(r) > 0)) errors.deals = 'Fix the highlighted cells.';
  const errorFor = (f) => (submitted && errors[f]) || undefined;
  const showDeals = Boolean(file) && !uploading && rows;

  const dirty = !saved && Boolean(productId || subTypeId || file);

  const removeFile = () => {
    setFile(null);
    setRows(null);
    setFileError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const pickFile = async (f) => {
    if (!f) return;
    const problem = fileProblem(f);
    if (problem) return setFileError(problem);
    setFileError(null);
    setRows(null);
    setFile({ name: f.name, size: f.size, progress: 0, startedAt: Date.now() });
    const sheet = await readSheet(f).catch(() => null);
    const read = sheet && toRows(sheet);
    if (sheet && !read) {
      removeFile();
      return setFileError('This file doesn’t match the deal template. Download the template and try again.');
    }
    // a .xlsx can't be read in the browser: sample rows (5–40, from the file size) stand in for it
    setRows(read ?? sampleDealsForFile({ productId, subTypeId, name: f.name, size: f.size }).map(rowFromDeal));
  };

  // drop the file and its deals, then pick a new one
  const reupload = () => {
    removeFile();
    inputRef.current?.click();
  };

  const submit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length || uploading || !rows) return;
    const batch = batchesStore.submit({ productId, subTypeId, file, deals: rows.map(rowDeal) });
    setSaved(true);
    setShownRef(batch.ref);
    success(`${batch.dealCount} deals in ${batch.ref} were submitted for approval. The batch is now in the ${BATCH_QUEUES[0]} queue.`, batchPath(batch.ref), {
      copy: batch.ref,
      secondary: { label: 'Back to Batched Deals', to: BATCH_HISTORY },
      primaryLabel: 'View Batch',
    });
  };

  // Submit is on once the required fields are in (and off while uploading); cell problems show on a Submit attempt
  const ready = Boolean(productId && subTypeId && file) && !uploading && Boolean(rows);

  // a draft keeps the chosen type, sub-type and the read file with its (edited) deals
  const restoreDraft = useCallback((d) => {
    setProductId(d.productId);
    setSubTypeId(d.subTypeId);
    setFile(d.file);
    setRows(d.rows);
  }, []);
  const saveDraft = useFormDraft({ productId, subTypeId, file, rows }, restoreDraft);

  const { leave, dialog } = useUnsavedChanges(dirty, {
    onSave: submit,
    saveLabel: 'Submit',
    title: 'Discard this batch?',
    description: 'The deal type and the uploaded file haven’t been submitted. Submit them, or discard them and leave.',
  });

  const onSubmit = (e) => {
    e.preventDefault();
    submit();
  };

  const template = (kind) => {
    const product = findProduct(productId) ?? findProduct('zcb');
    downloadTemplate(kind, { name: product.name, prefix: product.prefix, counterparty: entitiesStore.getAll()[0]?.fullName ?? '', today: todayIso() });
  };

  const typeSection = (
    <FormSection key="type" row={1} col={1} fold={false} title="Basic Info">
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
    <FormSection key="file" row={1} col={2} fold={false} title="Deal File">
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
            { label: 'Excel (.xls)', icon: FileSpreadsheet, onClick: () => template('xls') },
            { label: 'CSV (.csv)', icon: FileSpreadsheet, onClick: () => template('csv') },
          ]}
        />
      </div>
    </FormSection>
  );

  return (
    <div className="batch-page">
      <PageHeader onBack={() => leave(DEALS_BASE)} title={shownRef} subtitle="Upload Batch Deal" actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <FormButtons
            ready={ready}
            onCancel={() => leave(DEALS_BASE)}
            onDraft={() => {
              saveDraft();
              navigate(DEALS_BASE);
            }}
          />
        }
      >
        {typeSection}
        {fileSection}
        {showDeals && (
          <FormSection key="deals" row={2} stacked fold={false} title="Deals in the File">
            <div className="form-section__full">
              <BatchDealsEditor rows={rows} setRows={setRows} showAll={submitted} onReupload={reupload} />
              {errorFor('deals') && <p className="field__error">{errors.deals}</p>}
            </div>
          </FormSection>
        )}
      </FormLayout>
      {dialog}
    </div>
  );
}
