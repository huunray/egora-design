import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Link2, Pencil, Plus, SearchX, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import LookupField from '../components/LookupField.jsx';
import MultiSelectField from '../components/MultiSelectField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import FormButtons from '../components/FormButtons.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import {
  BOOK_PRODUCTS,
  BUSINESS_ACTIVITIES,
  FINANCIAL_STANDARDS,
  PROFIT_SHARING_TYPES,
  bookWouldCycle,
  booksStore,
  categoriesFor,
  findBook,
  findCategory,
  isBookNameTaken,
  productClassesOf,
  revaluationChanges,
} from '../data/tradingBooks.js';
import { findRule, firesOn, postingRulesFor, readsOf, ruleStatus, setTradingBookRules, shownVersion, tradingBookRules, useRules } from '../data/rulesEngine.js';
import { activeCalendars } from '../data/holidayCalendars.js';
import { fullName, liveUsers } from '../data/users.js';
import { TIME_ZONES, tzOffset } from '../data/countries.js';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { BOOKS_BASE, CAN_MAINTAIN_BOOKS, NO_PERMISSION } from '../hooks/useBookActions.jsx';
import { todayIso } from '../utils/format.js';
import './TradingBookPages.css';

export const BOOK_STATUSES = ['Active', 'Inactive'];
export const tzOptions = () => TIME_ZONES.map((t) => ({ value: t.id, label: `${t.id} (${tzOffset(t.id)})` }));

const blank = () => ({
  name: '',
  businessActivity: '',
  legalEntityId: '',
  parentId: '',
  status: 'Active',
  description: '',
  financialStandard: '',
  accountingCategory: '',
  baseCurrency: '',
  timeZone: '',
  eod: '',
  holidays: [],
  products: [],
  traders: [],
  postingRules: [],
  profitSharingType: 'Amount',
  profitSharingAmount: '0',
  effectiveDate: todayIso(),
  attributes: [],
});

// a saved book → the form's values (numbers as strings, copies of the lists, its attached posting rules)
export const bookFormValues = (b) => ({
  name: b.name,
  businessActivity: b.businessActivity ?? '',
  legalEntityId: b.legalEntityId ?? '',
  parentId: b.parentId ?? '',
  status: b.status,
  description: b.description ?? '',
  financialStandard: b.financialStandard ?? '',
  accountingCategory: b.accountingCategory ?? '',
  baseCurrency: b.baseCurrency ?? '',
  timeZone: b.timeZone ?? '',
  eod: b.eod ?? '',
  holidays: [...(b.holidays ?? [])],
  products: [...(b.products ?? [])],
  traders: [...(b.traders ?? [])],
  postingRules: tradingBookRules(b.id).map((a) => a.code),
  profitSharingType: b.profitSharingType ?? 'Amount',
  profitSharingAmount: String(b.profitSharingAmount ?? 0),
  effectiveDate: b.effectiveDate ?? '',
  attributes: (b.attributes ?? []).map((a) => ({ ...a })),
});

// the book record to store (posting rules live in the rules engine's attachments, saved separately)
export const toBookData = ({ postingRules, ...v }) => ({
  ...v,
  name: v.name.trim(),
  description: v.description.trim(),
  profitSharingAmount: Number(v.profitSharingAmount) || 0,
});

const portfolioOf = (v) => findCategory(v.accountingCategory)?.code ?? '';
// the posting rules that fit these values (book's products and category)
export const rulesFitting = (v) => postingRulesFor({ classes: productClassesOf(v.products), portfolio: portfolioOf(v) });
const rulesReady = (v) => Boolean(v.financialStandard && v.accountingCategory && v.products.length);

const REQUIRED = { name: 'Name', businessActivity: 'Business Activity', legalEntityId: 'Legal Entity', status: 'Status', financialStandard: 'Financial Standard', accountingCategory: 'Category', baseCurrency: 'Base Currency', timeZone: 'Time Zone', eod: 'Trading Cut-off (end of day)' };

export function validateBook(v, existing) {
  const e = {};
  Object.entries(REQUIRED).forEach(([k, label]) => {
    if (!String(v[k] ?? '').trim()) e[k] = `${label} is required.`;
  });
  if (!e.name && isBookNameTaken(v.name, existing?.id)) e.name = 'A trading book with this name already exists.';
  if (existing && bookWouldCycle(existing.id, v.parentId)) e.parentId = 'This would create a circular hierarchy.';
  if (!v.holidays.length) e.holidays = 'Pick at least one holiday calendar.';
  if (!v.products.length) e.products = 'Pick at least one product.';
  if (!v.traders.length) e.traders = 'Pick at least one trader. Every trading book needs a trader.';
  if (!v.postingRules.length) e.postingRules = 'Attach at least one posting rule.';
  return e;
}

// Changing the standard, category or products drops attached rules that no longer fit
export function withAccounting(v, patch) {
  const next = { ...v, ...patch };
  if ('financialStandard' in patch) {
    const cats = categoriesFor(next.financialStandard);
    next.accountingCategory = cats.length === 1 ? cats[0].value : cats.some((c) => c.value === v.accountingCategory) ? v.accountingCategory : '';
  }
  if (next.postingRules.length && ['financialStandard', 'accountingCategory', 'products'].some((k) => k in patch)) {
    const ok = rulesReady(next) ? rulesFitting(next).offered.map((r) => r.code) : [];
    next.postingRules = next.postingRules.filter((c) => ok.includes(c));
  }
  return next;
}

// "Change valuation settings?" before saving a new Base Currency / Time Zone / Cut-off on a book with deals (BR-05)
export function RevaluationWarning({ book, fields, onConfirm, onCancel }) {
  return (
    <ConfirmDialog
      open={fields.length > 0}
      tone="danger"
      title="Change valuation settings?"
      message={`${book?.name} has ${book?.usage.deals.toLocaleString('en-US')} deals. Changing ${fields.join(', ')} can move existing deals to a different trading day and change how they're revalued, so reported P&L and risk may change.`}
      confirmLabel="Save anyway"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

/* ---------- posting rules: table + attach / change pop-up ---------- */

// Attach (or change) one posting rule: only Active Account Rules that fit the book's products and category
export function PostingRuleModal({ values, current = '', onClose, onSave }) {
  useRules();
  const [code, setCode] = useState(current);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const { offered, waiting } = rulesFitting(values);
  const rule = offered.find((r) => r.code === code);
  const d = rule && shownVersion(rule).data;
  const save = () => {
    setTried(true);
    if (!code) return;
    if (code !== current && values.postingRules.includes(code)) return setError(`${code} is already attached to this book.`);
    onSave(code);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      icon={Link2}
      size="md"
      title={current ? 'Change posting rule' : 'Attach posting rule'}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={save} disabled={!offered.length}>
            {current ? 'Save changes' : 'Attach'}
          </Button>
        </>
      }
    >
      <div className="tb-attach">
        {offered.length ? (
          <SelectField
            label="Posting rule"
            required
            value={code}
            placeholder="Select posting rule"
            options={offered.map((r) => ({ value: r.code, label: `${r.code} — ${shownVersion(r).data.description}` }))}
            onChange={(e) => (setCode(e.target.value), setError(''))}
            error={(tried && !code ? 'Pick a posting rule to attach.' : undefined) || error || undefined}
          />
        ) : (
          <p className="tb-attach__none">No active posting rules match this book’s products and category yet. Create one in Configuration › Rules.</p>
        )}
        {d && (
          <dl className="tb-attach__facts">
            <div>
              <dt>Reads</dt>
              <dd>{readsOf({ conditions: d.conditions })}</dd>
            </div>
            <div>
              <dt>Fires on</dt>
              <dd>{firesOn(d)}</dd>
            </div>
          </dl>
        )}
        {waiting.length > 0 && <p className="tb-attach__waiting">Not offered until approved: {waiting.map((r) => r.code).join(', ')}</p>}
      </div>
    </Modal>
  );
}

// The book's posting rules as a table. Without onChange it is read-only.
export function PostingRulesTable({ codes, onEdit, onRemove }) {
  useRules();
  if (!codes.length) return <p className="tb-rules__empty">No posting rules attached yet. Click + Attach rule.</p>;
  return (
    <table className="tb-rules">
      <thead>
        <tr>
          <th>Posting rule</th>
          <th>Reads</th>
          <th>Fires on</th>
          <th>Status</th>
          {onEdit && <th className="tb-rules__end">Actions</th>}
        </tr>
      </thead>
      <tbody>
        {codes.map((code) => {
          const r = findRule(code);
          const d = r && shownVersion(r).data;
          return (
            <tr key={code}>
              <td>
                <b className="tb-rules__code">{code}</b>
                <small>{d?.description ?? 'Rule no longer exists'}</small>
              </td>
              <td className="tb-rules__reads">{d ? readsOf({ conditions: d.conditions }) : '—'}</td>
              <td>{firesOn(d)}</td>
              <td>{r ? <StatusPill status={ruleStatus(r)} /> : '—'}</td>
              {onEdit && (
                <td className="tb-rules__end">
                  <button type="button" className="tb-rules__act" onClick={() => onEdit(code)}>
                    <Pencil size={13} />
                    Edit
                  </button>
                  <button type="button" className="tb-rules__act is-danger" onClick={() => onRemove(code)}>
                    <X size={13} />
                    Remove
                  </button>
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// Posting rules inside the form: table + "+ Attach rule" (blocked until standard, category and a product are chosen)
function PostingRulesField({ values, onChange, error }) {
  const [modal, setModal] = useState(null); // { current }
  const [blocked, setBlocked] = useState(false);
  const latest = useRef(values);
  latest.current = values;
  const change = useRef(onChange);
  change.current = onChange;
  // Tab quick-fill: once the form is filled, attach the first active rule that fits
  useEffect(() => {
    const onFill = () => {
      const v = latest.current;
      if (v.postingRules.length || !rulesReady(v)) return;
      const first = rulesFitting(v).offered[0];
      if (first) change.current([first.code]);
    };
    window.addEventListener('egora:quickfill', onFill);
    return () => window.removeEventListener('egora:quickfill', onFill);
  }, []);
  const open = (current = '') => {
    if (!rulesReady(values)) return setBlocked(true);
    setBlocked(false);
    setModal({ current });
  };
  return (
    <div className="form-section__full tb-rules-field">
      {values.postingRules.length > 0 && <PostingRulesTable codes={values.postingRules} onEdit={open} onRemove={(c) => onChange(values.postingRules.filter((x) => x !== c))} />}
      <div className="tb-rules-field__add">
        <button type="button" className="kv__add" onClick={() => open()}>
          <Plus size={15} />
          Attach rule
        </button>
        {blocked && !rulesReady(values) ? <p className="field__error">Choose the Financial Standard, Category and at least one Product first: they decide which rules fit.</p> : error && <p className="field__error">{error}</p>}
      </div>
      {modal && (
        <PostingRuleModal
          values={values}
          current={modal.current}
          onClose={() => setModal(null)}
          onSave={(code) => onChange(modal.current ? values.postingRules.map((c) => (c === modal.current ? code : c)) : [...values.postingRules, code])}
        />
      )}
    </div>
  );
}

export const DESCRIPTION_MAX = 255;
const productOptions = () => BOOK_PRODUCTS.map((p) => ({ value: p.name, label: p.name, meta: p.shown }));
const traderOptions = () => liveUsers().filter((u) => u.state === 'Active').map((u) => ({ value: u.id, label: fullName(u), meta: u.username }));
const calendarOptions = () => activeCalendars().map((c) => ({ value: c.code, label: `${c.code} – ${c.name}` }));

/**
 * The book's fields in two balanced columns, plus posting rules and additional information — shared by New and the
 * view's in-place Edit. v: values; update(patch); err(field); blur(field)
 */
export function bookFieldGroups({ v, update, err, blur }) {
  const change = (f) => (e) => update({ [f]: e.target.value });
  const pick = (f) => (val) => update({ [f]: val });
  const cats = categoriesFor(v.financialStandard);
  return {
    left: (
      <>
        <TextField label="Name" required value={v.name} onChange={change('name')} onBlur={blur('name')} error={err('name')} placeholder="e.g. MWML Trader 3" />
        <SelectField label="Business Activity" required value={v.businessActivity} onChange={change('businessActivity')} onBlur={blur('businessActivity')} error={err('businessActivity')} options={BUSINESS_ACTIVITIES} placeholder="Select a business activity" />
        <LookupField label="Legal Entity" required lookup="bookOwner" value={v.legalEntityId} onChange={pick('legalEntityId')} error={err('legalEntityId')} placeholder="Select Processing Org" />
        <LookupField label="Parent Book" lookup="parentBook" value={v.parentId} onChange={pick('parentId')} error={err('parentId')} placeholder="No parent" />
        <MultiSelectField label="Products" required options={productOptions()} value={v.products} onChange={pick('products')} error={err('products')} placeholder="Select products" searchPlaceholder="Search products…" />
        <MultiSelectField label="Traders" required options={traderOptions()} value={v.traders} onChange={pick('traders')} error={err('traders')} placeholder="Select traders" searchPlaceholder="Search users…" />
        <SelectField label="Profit Sharing Type" value={v.profitSharingType} onChange={change('profitSharingType')} options={PROFIT_SHARING_TYPES} />
        <TextField label="Profit Sharing" type="number" min="0" value={v.profitSharingAmount} onChange={change('profitSharingAmount')} />
      </>
    ),
    right: (
      <>
        <SelectField label="Financial Standard" required value={v.financialStandard} onChange={(e) => update({ financialStandard: e.target.value })} onBlur={blur('financialStandard')} error={err('financialStandard')} options={FINANCIAL_STANDARDS} placeholder="Select a standard" />
        <SelectField
          label="Category"
          required
          value={v.accountingCategory}
          disabled={!v.financialStandard}
          onChange={(e) => update({ accountingCategory: e.target.value })}
          onBlur={blur('accountingCategory')}
          error={err('accountingCategory')}
          options={cats.map((c) => ({ value: c.value, label: c.label }))}
          placeholder={v.financialStandard ? 'Select a category' : 'Choose a standard first'}
        />
        <SelectField label="Status" required value={v.status} onChange={change('status')} options={BOOK_STATUSES} />
        <TextField label="Effective Date" type="date" value={v.effectiveDate} onChange={change('effectiveDate')} />
        <LookupField label="Base Currency" required lookup="currency" value={v.baseCurrency} onChange={pick('baseCurrency')} error={err('baseCurrency')} placeholder="Select Base Currency" />
        <SelectField label="Time Zone" required value={v.timeZone} onChange={change('timeZone')} onBlur={blur('timeZone')} error={err('timeZone')} options={tzOptions()} placeholder="Select a time zone" />
        <TextField label="Trading Cut-off (end of day)" required type="time" value={v.eod} onChange={change('eod')} onBlur={blur('eod')} error={err('eod')} />
        <MultiSelectField label="Holiday Calendars" required options={calendarOptions()} value={v.holidays} onChange={pick('holidays')} error={err('holidays')} placeholder="Select holiday calendars" searchPlaceholder="Search calendars…" />
      </>
    ),
    // the last field, across both columns
    description: (
      <div className="form-section__full">
        <TextAreaField label="Description" rows={3} value={v.description} onChange={change('description')} maxLength={DESCRIPTION_MAX} placeholder="Internal note" />
      </div>
    ),
    rules: <PostingRulesField values={v} onChange={(postingRules) => update({ postingRules })} error={err('postingRules')} />,
    extra: (
      <div className="form-section__full">
        <KeyValueEditor
          rows={v.attributes.map((a) => ({ id: a.id, key: a.name, value: a.value }))}
          onChange={(rows) => update({ attributes: rows.map((r, i) => ({ id: r.id ?? `a${Date.now()}${i}`, name: r.key, value: r.value })) })}
          keyPlaceholder="Attribute name"
          valuePlaceholder="Attribute value"
        />
      </div>
    ),
  };
}

// one "Posting rules: A, B → A, C" line for the book's activity when its rules change
export const rulesChange = (before, after) => (JSON.stringify(before) === JSON.stringify(after) ? [] : [{ field: 'Posting rules', from: before.join(', ') || '—', to: after.join(', ') || '—' }]);

// Create (/new) or edit (/:id/edit) a trading book. Remounts per record so state never leaks.
export default function TradingBookFormPage() {
  const { id } = useParams();
  return <BookForm key={id ?? 'new'} id={id} />;
}

// `onCancel`: shown in place on a record's view page (the + there) — Cancel / back return to that record
export function BookForm({ id, onCancel }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const isEdit = Boolean(id);
  const existing = id ? findBook(id) : null;
  const backTo = id ? `${BOOKS_BASE}/${id}` : BOOKS_BASE;
  const initial = useRef(existing ? bookFormValues(existing) : blank()).current;
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [revaluing, setRevaluing] = useState([]);
  const [savedId, setSavedId] = useState(null); // once created, validate against the saved book (its name is no longer "taken")
  const { wide, toggle } = useWideLayout();

  const errors = validateBook(values, existing ?? (savedId ? findBook(savedId) : null));
  const err = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const update = (patch) => {
    setValues((s) => withAccounting(s, patch));
    setTouched((t) => ({ ...t, ...Object.fromEntries(Object.keys(patch).filter((k) => Array.isArray(patch[k]) || k === 'legalEntityId' || k === 'baseCurrency').map((k) => [k, true])) }));
  };
  const blur = (f) => () => setTouched((t) => ({ ...t, [f]: true }));
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  const { leave, dialog } = useUnsavedChanges(dirty, { title: 'Discard unsaved changes?', description: 'Your changes to this trading book haven’t been saved.' });

  if (!CAN_MAINTAIN_BOOKS || (isEdit && !existing)) {
    return (
      <div className="tb-page">
        <PageHeader backTo={BOOKS_BASE} title={isEdit ? 'Edit trading book' : 'New trading book'} />
        <Panel>
          <EmptyState icon={SearchX} title={CAN_MAINTAIN_BOOKS ? 'Trading book not found' : 'Read-only'} description={CAN_MAINTAIN_BOOKS ? 'It may have been recycled. Go back to the list to pick another.' : NO_PERMISSION} />
        </Panel>
      </div>
    );
  }

  // Submit sends the book for approval; Save as draft keeps it as a Draft
  const persist = (draft = false) => {
    setRevaluing([]);
    const data = toBookData(values);
    if (isEdit) {
      booksStore.update(id, data, rulesChange(initial.postingRules, values.postingRules), { draft });
      setTradingBookRules(id, values.postingRules);
      toast(draft ? `${data.name} saved as draft` : `${data.name} sent for approval`);
      navigate(`${BOOKS_BASE}/${id}`, { replace: true });
    } else {
      const created = booksStore.create(data, { draft });
      setSavedId(created.id);
      setTradingBookRules(created.id, values.postingRules);
      if (draft) {
        toast(`${created.name} (${created.id}) saved as draft`);
        navigate(`${BOOKS_BASE}/${created.id}`);
      } else success(`${created.name} (${created.id}) was sent for approval.`, `${BOOKS_BASE}/${created.id}`, { title: 'Sent for approval' });
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const fields = revaluationChanges(existing, values);
    if (fields.length) return setRevaluing(fields);
    persist();
  };
  const ready = Object.keys(errors).length === 0;

  const g = bookFieldGroups({ v: values, update, err, blur });

  return (
    <div className="tb-page">
      <PageHeader backTo={backTo} onBack={onCancel} title={isEdit ? `Edit ${existing.name}` : 'New trading book'} actions={toggle} />

      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required. Submit sends the book for approval.
          </>
        }
        actions={<FormButtons ready={ready} onCancel={() => (onCancel ? onCancel() : leave(backTo))} onDraft={() => persist(true)} />}
      >
        <FormSection row={1} col={1} title="Basic Info">
          {g.left}
        </FormSection>
        <FormSection row={1} col={2} title="Accounting & cut-off">
          {g.right}
        </FormSection>
        <FormSection row={2} header={false}>
          <div className="tb-desc">{g.description}</div>
        </FormSection>
        <FormSection row={3} title="Posting rules">
          {g.rules}
        </FormSection>
        <FormSection row={4} title="Additional information" optional>
          {g.extra}
        </FormSection>
      </FormLayout>
      <RevaluationWarning book={existing} fields={revaluing} onConfirm={() => persist()} onCancel={() => setRevaluing([])} />
      {dialog}
    </div>
  );
}
