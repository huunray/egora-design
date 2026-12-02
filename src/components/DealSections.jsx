import { useId, useState } from 'react';
import { ChevronDown, Plus, Upload, X } from 'lucide-react';
import FormSection from './FormSection.jsx';
import { WideColumns } from './FormLayout.jsx';
import SectionNav from './SectionNav.jsx';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import TextAreaField from './TextAreaField.jsx';
import LookupField from './LookupField.jsx';
import Button from './Button.jsx';
import Modal from './Modal.jsx';
import DetailSection from './DetailSection.jsx';
import { DEAL_CURRENCIES, formFor } from '../config/dealProducts.js';
import { AUXILIARY_FIELDS, CURRENCY_REPORTING, DEAL_RECORD_SECTIONS, IMPLIED_TERMS, SECURITY_FIELDS } from '../config/dealAreas.js';
import { accountLabel, cashflowAccountFilter, counterpartyName, formatAmount, isBlank, toNumber } from '../data/deals.js';
import { formatDateTime, formatDay } from '../utils/format.js';
import './KeyValueEditor.css';
import { Select } from './Dropdown.jsx';

/*
 * The areas of the deal form (Deal Terms, Implied Terms, Security Information, Auxiliary Service, Deal Records),
 * and the same areas read-only for the review pop-up and the deal's view page.
 *
 * ctx: { values, figures, extra: { dealStatus, dealer }, set(key, value), errorFor(key), readOnly(key), locked: Set, productId }
 */

const AMOUNT_KEYS = ['discountedNominal', 'discountAmount', 'discountAmortized', 'discountAmortizedAdjustment', 'dailyDiscount', 'unearnedBuyIncome', 'accountProfit', 'tradeProfit'];

// How a calculated value reads
const calcText = (key, figures) => {
  const v = figures[key];
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (key === 'price' || key === 'currentYield') return formatAmount(v, 4);
  if (key === 'daysToMaturity') return String(v);
  return formatAmount(v);
};

/* ---------- one field ---------- */

function AmountField({ def, ctx }) {
  const id = useId();
  const { values, set, errorFor, readOnly } = ctx;
  const error = errorFor(def.key);
  const ro = readOnly(def.key);
  const ccyKey = def.ccyKey ?? 'currency';
  // currency + amount need the room of two fields
  return (
    <div className={`field form-section__full${error ? ' field--error' : ''}`}>
      <label className="field__label" htmlFor={id}>
        {def.label}
        {def.required && <span className="field__req">*</span>}
      </label>
      <div className="deal-amount">
        <div className="field__control deal-amount__ccy">
          <Select className="field__input field__select" aria-label="Currency" value={values[ccyKey] ?? 'NGN'} disabled={readOnly(ccyKey)} onChange={(e) => set(ccyKey, e.target.value)}>
            {DEAL_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <ChevronDown className="field__chevron" size={16} />
        </div>
        <div className="field__control">
          <input
            id={id}
            className="field__input num"
            inputMode="decimal"
            readOnly={ro}
            aria-invalid={error ? true : undefined}
            value={values[def.key] ?? ''}
            onChange={(e) => set(def.key, e.target.value)}
            onBlur={() => {
              const n = toNumber(values[def.key]);
              if (n != null) set(def.key, formatAmount(n));
              ctx.touch?.(def.key);
            }}
          />
        </div>
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

// A calculated amount: the deal's currency (read-only) beside the value
function CalcAmountField({ def, ctx }) {
  const id = useId();
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {def.label}
        {def.required && <span className="field__req">*</span>}
      </label>
      <div className="deal-amount deal-amount--calc">
        <input className="field__input" readOnly aria-label={`${def.label} currency`} value={ctx.values.currency ?? 'NGN'} />
        <input id={id} className="field__input num" readOnly value={calcText(def.key, ctx.figures) || formatAmount(0)} />
      </div>
    </div>
  );
}

// Currency Reporting: the amount beside the rate used
function ReportingField({ def, figures }) {
  const id = useId();
  const rate = figures[`${def.key}Rate`];
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {def.label}
      </label>
      <div className="deal-reporting">
        <input id={id} className="field__input num" readOnly value={formatAmount(figures[def.key])} />
        <input className="field__input num" readOnly aria-label={`${def.label} rate`} value={rate == null ? '' : formatAmount(rate)} />
      </div>
    </div>
  );
}

export function DealField({ def, ctx }) {
  const { values, figures, extra, set, errorFor, readOnly, locked } = ctx;
  const error = errorFor(def.key);
  const ro = readOnly(def.key) || (def.locked && locked.has(def.key));
  const touch = () => ctx.touch?.(def.key);
  switch (def.type) {
    case 'readonly':
      return <TextField label={def.label} readOnly value={def.key in extra ? extra[def.key] : values[def.key]} />;
    case 'calc':
      if (AMOUNT_KEYS.includes(def.key)) return <CalcAmountField def={def} ctx={ctx} />;
      return <TextField label={def.label} required={def.required} readOnly value={calcText(def.key, figures)} className={def.plType ? 'field__input' : 'field__input num'} />;
    case 'reporting':
      return <ReportingField def={def} figures={figures} />;
    case 'amount':
      return <AmountField def={def} ctx={ctx} />;
    case 'account':
      return <LookupField label={def.label} required={def.required} lookup="dealAccount" value={values[def.key]} filter={cashflowAccountFilter(values.currency, values.tradingBook)} disabled={ro} error={error} placeholder={`Select ${def.label}`} onChange={(v) => (set(def.key, v), touch())} />;
    case 'counterparty':
      return <LookupField label={def.label} required={def.required} lookup="counterparty" value={values[def.key]} disabled={ro} error={error} placeholder="Select Counterparty" onChange={(v) => (set(def.key, v), touch())} />;
    case 'select':
      return (
        <SelectField
          label={def.label}
          required={def.required}
          options={def.options}
          value={values[def.key] ?? ''}
          disabled={ro}
          error={error}
          placeholder={`Select ${def.label.replace(/ \(.*\)$/, '')}`}
          onChange={(e) => set(def.key, e.target.value)}
          onBlur={touch}
        />
      );
    case 'date':
      return <TextField label={def.label} required={def.required} type="date" value={values[def.key] ?? ''} readOnly={ro} error={error} onChange={(e) => set(def.key, e.target.value)} onBlur={touch} />;
    case 'percent':
      return <TextField label={def.label} required={def.required} inputMode="decimal" className="field__input num" value={values[def.key]} readOnly={ro} error={error} onChange={(e) => set(def.key, e.target.value)} onBlur={touch} />;
    case 'textarea':
      return (
        <div className="form-section__full">
          <TextAreaField label={def.label} required={def.required} rows={3} value={values[def.key]} readOnly={ro} error={error} onChange={(e) => set(def.key, e.target.value)} onBlur={touch} />
        </div>
      );
    default:
      return <TextField label={def.label} required={def.required} value={values[def.key]} readOnly={ro} error={error} onChange={(e) => set(def.key, e.target.value)} onBlur={touch} />;
  }
}

/* ---------- the four field areas ---------- */

const implied = IMPLIED_TERMS.map((f) => ({ ...f, type: 'calc' }));
const reporting = CURRENCY_REPORTING.map((f) => ({ ...f, type: 'reporting', full: true }));

// [{ id, title, fields }] — the titled cards of an area on the stacked layout
export function areaGroups(area, productId) {
  if (area === 'terms') {
    const form = formFor(productId);
    return form.groups.map((g) => ({ id: g.id, title: g.title, fields: form.terms.filter((f) => f.group === g.id) }));
  }
  if (area === 'implied') return [{ id: 'implied', title: 'Implied Terms', fields: implied }];
  if (area === 'security') return [{ id: 'security', title: 'Security Information', fields: SECURITY_FIELDS }];
  return [
    { id: 'auxiliary', title: 'Auxiliary Service', fields: AUXILIARY_FIELDS },
    { id: 'reporting', title: 'Currency Reporting', fields: reporting },
  ];
}

// The area's fields in order (the balanced layout)
const areaFields = (area, productId) => (area === 'terms' ? formFor(productId).terms : areaGroups(area, productId).flatMap((g) => g.fields));
const weight = (f) => (f.type === 'textarea' || f.full ? 2 : 1);

/**
 * One field area. Balanced (`wide`): no titles, lines or tabs — the fields fill two columns of about equal
 * height, in order. Stacked: titled cards with a section tab bar.
 */
export function DealArea({ area, ctx, wide }) {
  if (wide) {
    const fields = areaFields(area, ctx.productId);
    const total = fields.reduce((n, f) => n + weight(f), 0);
    let run = 0;
    const left = [];
    const right = [];
    fields.forEach((f) => {
      (run < total / 2 ? left : right).push(f);
      run += weight(f);
    });
    const col = (list, k) => (
      <FormSection key={k} fold={false}>
        {list.map((f) => (f.full ? <div key={f.key} className="form-section__full"><DealField def={f} ctx={ctx} /></div> : <DealField key={f.key} def={f} ctx={ctx} />))}
      </FormSection>
    );
    return <WideColumns left={col(left, 'l')} right={col(right, 'r')} />;
  }
  const groups = areaGroups(area, ctx.productId);
  return (
    <>
      <SectionNav variant="form" label="Sections" items={groups.map((g) => ({ id: `deal-${g.id}`, label: g.title, error: g.fields.some((f) => ctx.errorFor(f.key)) }))} />
      {groups.map((g) => (
        <FormSection key={g.id} id={`deal-${g.id}`} title={g.title}>
          {g.fields.map((f) => (f.full ? <div key={f.key} className="form-section__full"><DealField def={f} ctx={ctx} /></div> : <DealField key={f.key} def={f} ctx={ctx} />))}
        </FormSection>
      ))}
    </>
  );
}

/* ---------- Deal Records ---------- */

// The small inline tables used inside a form section
function InlineTable({ columns, rows, empty }) {
  return (
    <div className="form-section__full">
      <div className="table-wrap">
        <table className="table table--compact">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`align-${c.align ?? 'left'}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r) => (
                <tr key={r.id}>
                  {columns.map((c) => (
                    <td key={c.key} className={`align-${c.align ?? 'left'}`}>
                      {c.render(r)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="deal-table-empty">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// where an external document lives: the link's host
const sourceOf = (link) => {
  try {
    return new URL(link).hostname.replace(/^www\./, '');
  } catch {
    return '—';
  }
};

const todayIso = () => new Date().toISOString().slice(0, 10);
const DOC_ACCEPT = '.pdf,.png,.jpg,.jpeg,.gif,.doc,.docx,.xls,.xlsx,.csv';
const MAX_DOC_BYTES = 10 * 1024 * 1024;

// a section's small add button, at the top right of its table
function TableAdd({ icon: Icon = Plus, label, onClick }) {
  return (
    <div className="form-section__full deal-rec-actions">
      <button type="button" className="kv__add" onClick={onClick}>
        <Icon size={14} />
        {label}
      </button>
    </div>
  );
}

// Link external document: only the reference and details are kept; the document stays in its own system
function LinkDocumentModal({ open, onClose, onSave }) {
  const empty = { ref: '', title: '', source: '', link: '' };
  const [draft, setDraft] = useState(empty);
  const [tried, setTried] = useState(false);
  const put = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const close = () => {
    setDraft(empty);
    setTried(false);
    onClose();
  };
  const save = () => {
    setTried(true);
    if (!draft.ref.trim() || !draft.title.trim()) return;
    onSave({ ref: draft.ref.trim(), name: draft.title.trim(), source: draft.source.trim(), link: draft.link.trim() });
    close();
  };
  return (
    <Modal
      open={open}
      onClose={close}
      size="md"
      title="Link external document"
      description="Only the reference and details are kept here; the document itself stays in its own system."
      actions={
        <>
          <Button type="button" variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button type="button" block={false} onClick={save}>
            Link document
          </Button>
        </>
      }
    >
      <TextField label="Document Reference" required value={draft.ref} onChange={put('ref')} error={tried && !draft.ref.trim() ? 'Enter the document reference.' : undefined} />
      <TextField label="Title" required value={draft.title} onChange={put('title')} error={tried && !draft.title.trim() ? 'Enter the title.' : undefined} />
      <TextField label="Source System" value={draft.source} onChange={put('source')} placeholder="e.g. document archive" />
      <div className="field">
        <TextField label="Link" value={draft.link} onChange={put('link')} placeholder="https://…" />
        <p className="field__hint">Optional.</p>
      </div>
    </Modal>
  );
}

export function ExternalDocs({ ctx }) {
  const { values, set, readOnly } = ctx;
  const ro = readOnly('externalDocs');
  const [open, setOpen] = useState(false);
  const rows = values.externalDocs ?? [];
  return (
    <>
      {!ro && <TableAdd label="Link document" onClick={() => setOpen(true)} />}
      <InlineTable
        empty="No external documents linked."
        rows={rows}
        columns={[
          { key: 'ref', header: 'Reference', render: (r) => r.ref ?? '—' },
          { key: 'name', header: 'Title', render: (r) => r.name },
          { key: 'source', header: 'Source', render: (r) => r.source || (r.link ? sourceOf(r.link) : '—') },
          { key: 'link', header: 'Link', render: (r) => (r.link ? <a className="cell-link" href={r.link} target="_blank" rel="noreferrer">{r.link}</a> : '—') },
          {
            key: 'x',
            header: <span className="sr-only">Remove</span>,
            align: 'right',
            render: (r) => !ro && (
              <button type="button" className="kv__remove" aria-label="Remove" title="Remove" onClick={() => set('externalDocs', rows.filter((x) => x.id !== r.id))}>
                <X size={14} />
              </button>
            ),
          },
        ]}
      />
      <LinkDocumentModal open={open} onClose={() => setOpen(false)} onSave={(doc) => set('externalDocs', [...rows, { id: `x${Date.now()}`, ...doc }])} />
    </>
  );
}

// Upload document: type, file, title and issue date (a row's Upload picks its type)
function UploadDocumentModal({ open, onClose, docs, preset, onSave }) {
  const fresh = () => ({ type: preset ?? '', file: null, title: preset ? docs.find((d) => d.id === preset)?.name ?? '' : '', date: todayIso() });
  const [draft, setDraft] = useState(fresh);
  const [tried, setTried] = useState(false);
  const [fileError, setFileError] = useState('');
  // start clean each time it opens (set during render, so typing never re-runs it)
  const [shownFor, setShownFor] = useState(null);
  const key = open ? `open:${preset ?? ''}` : null;
  if (key !== shownFor) {
    setShownFor(key);
    if (open) {
      setDraft(fresh());
      setTried(false);
      setFileError('');
    }
  }
  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > MAX_DOC_BYTES) return setFileError('The file is larger than 10.0 MB.');
    setFileError('');
    setDraft((d) => ({ ...d, file: f.name, title: d.title || f.name.replace(/\.[^.]+$/, '') }));
  };
  const errs = {
    type: !draft.type && 'Choose the document type.',
    file: fileError || (!draft.file && 'Choose a file.'),
    title: !draft.title.trim() && 'Enter the document title.',
    date: !draft.date && 'Enter the issue date.',
  };
  const save = () => {
    setTried(true);
    if (Object.values(errs).some(Boolean)) return;
    onSave(draft);
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      icon={Upload}
      title="Upload document"
      description="PDF, image, Word or Excel, up to 10.0 MB."
      actions={
        <>
          <Button type="button" variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" block={false} onClick={save}>
            Upload
          </Button>
        </>
      }
    >
      <SelectField
        label="Document Type"
        required
        options={docs.map((d) => ({ value: d.id, label: d.name }))}
        value={draft.type}
        placeholder="Select a type"
        error={tried ? errs.type || undefined : undefined}
        onChange={(e) => setDraft((d) => ({ ...d, type: e.target.value, title: d.title || docs.find((x) => x.id === e.target.value)?.name || '' }))}
      />
      <div className={`field${(tried || fileError) && errs.file ? ' field--error' : ''}`}>
        <span className="field__label">
          File<span className="field__req">*</span>
        </span>
        <label className="deal-file-pick">
          <span className="deal-file-pick__btn">Choose file</span>
          <span className="deal-file-pick__name">{draft.file ?? 'No file chosen'}</span>
          <input type="file" hidden accept={DOC_ACCEPT} onChange={pick} />
        </label>
        {(tried || fileError) && errs.file && <p className="field__error">{errs.file}</p>}
      </div>
      <TextField label="Document Title" required value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} error={tried ? errs.title || undefined : undefined} />
      <TextField label="Issue Date" required type="date" value={draft.date} onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))} error={tried ? errs.date || undefined : undefined} />
    </Modal>
  );
}

export function Documents({ ctx, docs: given }) {
  const { values, set, readOnly, errorFor, productId } = ctx;
  const ro = readOnly('documents');
  const docs = given ?? formFor(productId).documents;
  const [upload, setUpload] = useState(null); // { preset } while the pop-up is open
  const meta = (id) => values.documentMeta?.[id];
  const store = (id, file, m) => {
    set('documents', { ...values.documents, [id]: file });
    const next = { ...(values.documentMeta ?? {}) };
    if (file) next[id] = m;
    else delete next[id];
    set('documentMeta', next);
  };
  const errors = docs.map((d) => errorFor(`doc:${d.id}`)).filter(Boolean);
  return (
    <>
      {!ro && <TableAdd label="Add document" onClick={() => setUpload({ preset: null })} />}
      <InlineTable
        empty="No documents for this product."
        rows={docs}
        columns={[
          {
            key: 'name',
            header: 'Document Type',
            render: (d) => (
              <>
                {d.name}
                {d.required && <span className="field__req">*</span>}
              </>
            ),
          },
          { key: 'ref', header: 'Document Reference', render: (d) => (values.documents?.[d.id] ? (meta(d.id)?.ref ?? '—') : <span className="muted">Not uploaded</span>) },
          { key: 'title', header: 'Document Title', render: (d) => (values.documents?.[d.id] ? meta(d.id)?.title || values.documents[d.id] : '—') },
          { key: 'req', header: 'Requirement', render: (d) => (d.required ? 'Required' : 'Optional') },
          { key: 'date', header: 'Issue Date', render: (d) => (values.documents?.[d.id] && meta(d.id)?.date ? formatDay(meta(d.id).date) : '—') },
          {
            key: 'x',
            header: <span className="sr-only">Upload</span>,
            align: 'right',
            render: (d) => {
              const file = values.documents?.[d.id];
              if (ro) return file ? <span className="deal-file">{file}</span> : <span className="muted">—</span>;
              if (!file)
                return (
                  <button type="button" className="kv__add deal-upload" onClick={() => setUpload({ preset: d.id })}>
                    <Upload size={14} />
                    Upload
                  </button>
                );
              return (
                <span className="deal-file-cell">
                  <span className="deal-file">{file}</span>
                  <button type="button" className="kv__remove" aria-label={`Remove ${d.name}`} title="Remove" onClick={() => store(d.id, '')}>
                    <X size={14} />
                  </button>
                </span>
              );
            },
          },
        ]}
      />
      {errors.length > 0 && <p className="form-section__full field__error">{errors.join(' ')}</p>}
      <UploadDocumentModal
        open={Boolean(upload)}
        preset={upload?.preset}
        docs={docs}
        onClose={() => setUpload(null)}
        onSave={(draft) => store(draft.type, draft.file, { ref: `DOC-${String(Date.now()).slice(-6)}`, title: draft.title.trim(), date: draft.date })}
      />
    </>
  );
}

export function ChargesTable({ productId }) {
  return (
    <InlineTable
      empty="None configured."
      rows={formFor(productId).charges}
      columns={[
        { key: 'name', header: 'Charge', render: (c) => c.name },
        { key: 'basis', header: 'Basis', render: (c) => c.basis ?? 'Flat' },
        { key: 'amount', header: 'Amount', align: 'right', render: (c) => formatAmount(c.amount) },
        { key: 'ccy', header: 'Currency', render: (c) => c.currency },
      ]}
    />
  );
}

export function LiquidationTable({ deal, currency }) {
  return (
    <InlineTable
      empty="No liquidations."
      rows={deal?.liquidations ?? []}
      columns={[
        { key: 'date', header: 'Liquidation Date', render: (l) => formatDay(l.date) },
        { key: 'amount', header: 'Amount', align: 'right', render: (l) => <span className="num">{currency} {formatAmount(l.amount)}</span> },
        { key: 'by', header: 'By', render: (l) => l.by },
        { key: 'status', header: 'Status', render: (l) => l.status ?? (l.reversed ? 'Reversed' : 'Liquidated') },
      ]}
    />
  );
}

export function QueueHistoryTable({ deal }) {
  return (
    <InlineTable
      empty="No queue history."
      rows={deal?.queueHistory ?? []}
      columns={[
        { key: 'queue', header: 'Queue', render: (h) => h.queue },
        { key: 'action', header: 'Action', render: (h) => h.action },
        { key: 'by', header: 'User', render: (h) => h.by },
        { key: 'at', header: 'Date & Time', render: (h) => <span className="muted">{formatDateTime(h.at)}</span> },
        { key: 'reason', header: 'Reason', render: (h) => h.reason || '—' },
      ]}
    />
  );
}

// The deal's projected cash flows: the settlement leg (discounted nominal) and the maturity leg (face value)
export const cashflowsOf = (values, figures) => {
  const buy = values.direction !== 'Sell';
  const rows = [];
  if (values.settlementDate && figures.discountedNominal != null)
    rows.push({ id: 'cf-settle', date: values.settlementDate, description: 'Purchase consideration', direction: buy ? 'Pay' : 'Receive', amount: figures.discountedNominal, currency: values.currency, status: 'Projected' });
  if (values.maturityDate && toNumber(values.faceValue) != null)
    rows.push({ id: 'cf-mature', date: values.maturityDate, description: 'Redemption at maturity', direction: buy ? 'Receive' : 'Pay', amount: toNumber(values.faceValue), currency: values.currency, status: 'Projected' });
  return rows;
};

export function CashflowTable({ values, figures }) {
  return (
    <InlineTable
      empty="No cashflows yet."
      rows={cashflowsOf(values, figures)}
      columns={[
        { key: 'date', header: 'Payment Date', render: (r) => formatDay(r.date) },
        { key: 'desc', header: 'Description', render: (r) => r.description },
        { key: 'dir', header: 'Direction', render: (r) => r.direction },
        { key: 'amount', header: 'Amount', align: 'right', render: (r) => <span className="num">{formatAmount(r.amount)}</span> },
        { key: 'ccy', header: 'Currency', render: (r) => r.currency },
        { key: 'status', header: 'Status', render: (r) => r.status },
      ]}
    />
  );
}

// Charge Account: active accounts in the settlement currency owned by the trading book's legal entity
function CashflowFields({ ctx }) {
  const { values, figures, set, readOnly } = ctx;
  const filter = cashflowAccountFilter(values.currency, values.tradingBook);
  return (
    <>
      <CashflowTable values={values} figures={figures} />
      <LookupField label="Charge Account" lookup="dealAccount" value={values.chargeAccount} filter={filter} disabled={readOnly('chargeAccount')} placeholder="Select Charge Account" onChange={(v) => set('chargeAccount', v)} />
    </>
  );
}

/** Deal Records: always stacked with its own titles and tabs (it holds tables). `deal` adds Queue History (review). */
export function DealRecords({ ctx, deal, withQueueHistory = false }) {
  const sections = [...DEAL_RECORD_SECTIONS, ...(withQueueHistory ? [{ id: 'queue', label: 'Queue History' }] : [])];
  const docError = formFor(ctx.productId).documents.some((d) => ctx.errorFor(`doc:${d.id}`));
  return (
    <>
      <SectionNav variant="form" label="Deal records" items={sections.map((s) => ({ id: `deal-rec-${s.id}`, label: s.label, error: s.id === 'documents' && docError }))} />
      {sections.map((s) => (
        <FormSection key={s.id} id={`deal-rec-${s.id}`} title={s.label} stacked fold={false}>
          {s.id === 'liquidation' && <LiquidationTable deal={deal} currency={ctx.values.currency} />}
          {s.id === 'external' && <ExternalDocs ctx={ctx} />}
          {s.id === 'documents' && <Documents ctx={ctx} />}
          {s.id === 'charges' && <ChargesTable productId={ctx.productId} />}
          {s.id === 'cashflow' && <CashflowFields ctx={ctx} />}
          {s.id === 'queue' && <QueueHistoryTable deal={deal} />}
        </FormSection>
      ))}
    </>
  );
}

/* ---------- read-only: the review pop-up and the view page's Summary ---------- */

const dash = (v) => (isBlank(v) ? '—' : v);

// How one field reads when it's not being edited
export function fieldText(def, values, figures, extra) {
  const v = values[def.key];
  switch (def.type) {
    case 'readonly':
      return dash(def.key in extra ? extra[def.key] : v);
    case 'calc': {
      const t = calcText(def.key, figures);
      return t ? `${AMOUNT_KEYS.includes(def.key) ? `${values.currency} ` : ''}${t}` : '—';
    }
    case 'reporting': {
      const amount = figures[def.key];
      return amount == null ? '—' : `${formatAmount(amount)} @ ${formatAmount(figures[`${def.key}Rate`])}`;
    }
    case 'amount':
      return isBlank(v) ? '—' : `${values[def.ccyKey ?? 'currency'] ?? 'NGN'} ${formatAmount(toNumber(v))}`;
    case 'account':
      return accountLabel(v) || '—';
    case 'counterparty':
      return dash(counterpartyName(v));
    case 'date':
      return v ? formatDay(v) : '—';
    default:
      return dash(v);
  }
}

/**
 * Everything captured, laid out like the form, read-only: a card per group of Deal Terms, Implied Terms,
 * Security Information and Auxiliary Service. `records` adds the Deal Records (Cashflow accounts, documents,
 * charges, external documents).
 */
// note: when given (the deal view), the Deal Notes field leaves the grid and shows as a note inside the first card
// Section: the card used for each group (DetailSection, or the deal view's open/close section); it gets `first` and `defaultOpen` on the first group
export function DealSummary({ values, figures, extra, productId, records = false, note, Section = DetailSection }) {
  const groups = [...areaGroups('terms', productId), ...areaGroups('implied'), ...areaGroups('security'), ...areaGroups('auxiliary')]
    .map((g) => (note ? { ...g, fields: g.fields.filter((f) => f.key !== 'dealNotes') } : g))
    .filter((g) => g.fields.length);
  const form = formFor(productId);
  const uploaded = form.documents.filter((d) => values.documents?.[d.id]);
  return (
    <div className="deal-summary">
      {groups.map((g, i) => (
        <Section
          key={g.id}
          first={i === 0}
          defaultOpen={i === 0}
          title={g.title}
          fields={g.fields.map((f) => [f.label, <span key={f.key} className={f.type === 'calc' || f.type === 'amount' || f.type === 'reporting' ? 'num' : undefined}>{fieldText(f, values, figures, extra)}</span>, f.type === 'textarea' || f.full ? { wide: true } : undefined])}
        >
          {i === 0 ? note : null}
        </Section>
      ))}
      {records && (
        <>
          <DetailSection
            title="Cashflow"
            fields={[['Charge Account', accountLabel(values.chargeAccount) || '—']]}
          />
          <DetailSection
            title="External Document"
            fields={(values.externalDocs ?? []).length ? values.externalDocs.map((x) => [x.name, x.link]) : [['External Document', 'None added.']]}
          />
          <DetailSection
            title="Documents"
            fields={uploaded.length ? uploaded.map((d) => [`${d.name}${d.required ? ' *' : ''}`, values.documents[d.id]]) : [['Documents', 'None added.']]}
          />
          <DetailSection title="Charges" fields={form.charges.length ? form.charges.map((c) => [c.name, formatAmount(c.amount)]) : [['Charges', 'None added.']]} />
        </>
      )}
    </div>
  );
}
