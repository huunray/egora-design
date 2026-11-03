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
import DetailSection from './DetailSection.jsx';
import { DEAL_CURRENCIES, formFor } from '../config/dealProducts.js';
import { AUXILIARY_FIELDS, CURRENCY_REPORTING, DEAL_RECORD_SECTIONS, IMPLIED_TERMS, SECURITY_FIELDS } from '../config/dealAreas.js';
import { accountLabel, cashflowAccountFilter, counterpartyName, formatAmount, isBlank, toNumber } from '../data/deals.js';
import { formatDateTime, formatDay } from '../utils/format.js';
import './KeyValueEditor.css';

/*
 * The areas of the deal form (Deal Terms, Implied Terms, Security Information, Auxiliary Service, Deal Records),
 * and the same areas read-only for the review pop-up and the deal's view page.
 *
 * ctx: { values, figures, extra: { dealStatus, dealer }, set(key, value), errorFor(key), readOnly(key), locked: Set, productId }
 */

const AMOUNT_KEYS = ['discountedNominal', 'discountAmount', 'discountAmortized', 'discountAmortizedAdjustment', 'dailyDiscount'];

// How a calculated value reads
const calcText = (key, figures) => {
  const v = figures[key];
  if (v == null) return '';
  if (key === 'price') return formatAmount(v, 4);
  if (key === 'daysToMaturity') return String(v);
  return formatAmount(v);
};

/* ---------- one field ---------- */

function AmountField({ def, ctx }) {
  const id = useId();
  const { values, set, errorFor, readOnly } = ctx;
  const error = errorFor(def.key);
  const ro = readOnly(def.key);
  // currency + amount need the room of two fields
  return (
    <div className={`field form-section__full${error ? ' field--error' : ''}`}>
      <label className="field__label" htmlFor={id}>
        {def.label}
        {def.required && <span className="field__req">*</span>}
      </label>
      <div className="deal-amount">
        <div className="field__control deal-amount__ccy">
          <select className="field__input field__select" aria-label="Currency" value={values.currency} disabled={readOnly('currency')} onChange={(e) => set('currency', e.target.value)}>
            {DEAL_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <ChevronDown className="field__chevron" size={16} />
        </div>
        <div className="field__control">
          <input
            id={id}
            className="field__input num"
            inputMode="decimal"
            readOnly={ro}
            aria-invalid={error ? true : undefined}
            value={values[def.key]}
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
      return <TextField label={def.label} required={def.required} readOnly value={calcText(def.key, figures)} className="field__input num" />;
    case 'reporting':
      return <ReportingField def={def} figures={figures} />;
    case 'amount':
      return <AmountField def={def} ctx={ctx} />;
    case 'counterparty':
      return <LookupField label={def.label} required={def.required} lookup="counterparty" value={values[def.key]} disabled={ro} error={error} placeholder="Select Counterparty" onChange={(v) => (set(def.key, v), touch())} />;
    case 'select':
      return (
        <SelectField
          label={def.label}
          required={def.required}
          options={def.options}
          value={values[def.key]}
          disabled={ro}
          error={error}
          placeholder={`Select ${def.label.replace(/ \(.*\)$/, '')}`}
          onChange={(e) => set(def.key, e.target.value)}
          onBlur={touch}
        />
      );
    case 'date':
      return <TextField label={def.label} required={def.required} type="date" value={values[def.key]} readOnly={ro} error={error} onChange={(e) => set(def.key, e.target.value)} onBlur={touch} />;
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

function ExternalDocs({ ctx }) {
  const { values, set, readOnly } = ctx;
  const ro = readOnly('externalDocs');
  const [draft, setDraft] = useState(null);
  const [tried, setTried] = useState(false);
  const rows = values.externalDocs ?? [];
  const save = () => {
    setTried(true);
    if (!draft.name.trim() || !draft.link.trim()) return;
    set('externalDocs', [...rows, { id: `x${Date.now()}`, name: draft.name.trim(), link: draft.link.trim() }]);
    setDraft(null);
    setTried(false);
  };
  return (
    <>
      <InlineTable
        empty="No external documents linked."
        rows={rows}
        columns={[
          { key: 'name', header: 'Document', render: (r) => r.name },
          { key: 'link', header: 'Link', render: (r) => <a className="cell-link" href={r.link} target="_blank" rel="noreferrer">{r.link}</a> },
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
      {!ro &&
        (draft ? (
          <>
            <TextField label="Document Name" required value={draft.name} error={tried && !draft.name.trim() ? 'Enter document name.' : undefined} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
            <TextField label="Link" required value={draft.link} error={tried && !draft.link.trim() ? 'Enter link.' : undefined} onChange={(e) => setDraft((d) => ({ ...d, link: e.target.value }))} />
            <div className="form-section__full deal-inline-actions">
              <Button type="button" variant="outline" block={false} onClick={() => (setDraft(null), setTried(false))}>
                Cancel
              </Button>
              <Button type="button" block={false} onClick={save}>
                Save
              </Button>
            </div>
          </>
        ) : (
          <div className="form-section__full">
            <button type="button" className="kv__add" onClick={() => setDraft({ name: '', link: '' })}>
              <Plus size={14} />
              Link document
            </button>
          </div>
        ))}
    </>
  );
}

function Documents({ ctx }) {
  const { values, set, readOnly, errorFor, productId } = ctx;
  const ro = readOnly('documents');
  const docs = formFor(productId).documents;
  const put = (id, name) => set('documents', { ...values.documents, [id]: name });
  const errors = docs.map((d) => errorFor(`doc:${d.id}`)).filter(Boolean);
  return (
    <>
      <InlineTable
        empty="No documents for this product."
        rows={docs}
        columns={[
          {
            key: 'name',
            header: 'Document',
            render: (d) => (
              <>
                {d.name}
                {d.required && <span className="field__req">*</span>}
              </>
            ),
          },
          { key: 'req', header: 'Requirement', render: (d) => (d.required ? 'Required' : 'Optional') },
          {
            key: 'file',
            header: 'File',
            render: (d) => {
              const file = values.documents?.[d.id];
              if (file) return <span className="deal-file">{file}</span>;
              if (ro) return <span className="muted">—</span>;
              return (
                <label className="kv__add deal-upload">
                  <Upload size={14} />
                  Upload
                  <input type="file" hidden onChange={(e) => e.target.files?.[0] && put(d.id, e.target.files[0].name)} />
                </label>
              );
            },
          },
          {
            key: 'x',
            header: <span className="sr-only">Remove</span>,
            align: 'right',
            render: (d) =>
              !ro &&
              values.documents?.[d.id] && (
                <button type="button" className="kv__remove" aria-label={`Remove ${d.name}`} title="Remove" onClick={() => put(d.id, '')}>
                  <X size={14} />
                </button>
              ),
          },
        ]}
      />
      {errors.length > 0 && <p className="form-section__full field__error">{errors.join(' ')}</p>}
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

// Charge and Settlement Account: active accounts in the settlement currency owned by the trading book's legal entity
function CashflowFields({ ctx }) {
  const { values, set, readOnly } = ctx;
  const filter = cashflowAccountFilter(values.currency, values.tradingBook);
  return (
    <>
      <LookupField label="Charge Account" lookup="dealAccount" value={values.chargeAccount} filter={filter} disabled={readOnly('chargeAccount')} placeholder="Select Charge Account" onChange={(v) => set('chargeAccount', v)} />
      <LookupField label="Settlement Account" lookup="dealAccount" value={values.settlementAccount} filter={filter} disabled={readOnly('settlementAccount')} placeholder="Select Settlement Account" onChange={(v) => set('settlementAccount', v)} />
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
      return isBlank(v) ? '—' : `${values.currency} ${formatAmount(toNumber(v))}`;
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
export function DealSummary({ values, figures, extra, productId, records = false }) {
  const groups = [...areaGroups('terms', productId), ...areaGroups('implied'), ...areaGroups('security'), ...areaGroups('auxiliary')];
  const form = formFor(productId);
  return (
    <div className="deal-summary">
      {groups.map((g) => (
        <DetailSection
          key={g.id}
          title={g.title}
          fields={g.fields.map((f) => [f.label, <span key={f.key} className={f.type === 'calc' || f.type === 'amount' || f.type === 'reporting' ? 'num' : undefined}>{fieldText(f, values, figures, extra)}</span>, f.type === 'textarea' || f.full ? { wide: true } : undefined])}
        />
      ))}
      {records && (
        <>
          <DetailSection
            title="Cashflow"
            fields={[
              ['Charge Account', accountLabel(values.chargeAccount) || '—'],
              ['Settlement Account', accountLabel(values.settlementAccount) || '—'],
            ]}
          />
          <DetailSection title="Documents" fields={form.documents.map((d) => [`${d.name}${d.required ? ' *' : ''}`, values.documents?.[d.id] || '—'])} />
          <DetailSection title="Charges" fields={form.charges.length ? form.charges.map((c) => [c.name, formatAmount(c.amount)]) : [['Charges', 'None configured.']]} />
          <DetailSection
            title="External Document"
            fields={(values.externalDocs ?? []).length ? values.externalDocs.map((x) => [x.name, x.link]) : [['External Document', 'None linked.']]}
          />
        </>
      )}
    </div>
  );
}
