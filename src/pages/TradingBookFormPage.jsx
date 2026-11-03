import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import LookupField from '../components/LookupField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Button from '../components/Button.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { BANK_PORTFOLIOS, BUSINESS_ACTIVITIES, PRODUCT_CATEGORIES, PRODUCT_SUB_CATEGORIES, PROFIT_SHARING_TYPES, bookWouldCycle, booksStore, findBook, isBookNameTaken, revaluationChanges } from '../data/tradingBooks.js';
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
  accountingBook: '',
  ledgerBookId: '',
  legalEntityId: '',
  parentId: '',
  status: 'Active',
  description: '',
  productCategory: '',
  productSubCategory: '',
  bankPortfolio: '',
  profitSharingType: 'Amount',
  profitSharingAmount: '0',
  effectiveDate: todayIso(),
  baseCurrency: '',
  timeZone: '',
  eod: '',
  holidays: [],
  attributes: [],
});

// a saved book → the form's values (numbers as strings, copies of the lists)
export const bookFormValues = (b) => ({
  name: b.name,
  businessActivity: b.businessActivity ?? '',
  accountingBook: b.accountingBook,
  ledgerBookId: b.ledgerBookId ?? '',
  legalEntityId: b.legalEntityId ?? '',
  parentId: b.parentId,
  status: b.status,
  description: b.description ?? '',
  productCategory: b.productCategory,
  productSubCategory: b.productSubCategory,
  bankPortfolio: b.bankPortfolio,
  profitSharingType: b.profitSharingType,
  profitSharingAmount: String(b.profitSharingAmount),
  effectiveDate: b.effectiveDate,
  baseCurrency: b.baseCurrency ?? '',
  timeZone: b.timeZone ?? '',
  eod: b.eod ?? '',
  holidays: [...(b.holidays ?? [])],
  attributes: b.attributes.map((a) => ({ ...a })),
});

export const toBookData = (v) => ({
  ...v,
  name: v.name.trim(),
  description: v.description.trim(),
  profitSharingAmount: Number(v.profitSharingAmount) || 0,
});

// Every book is usable by valuation, accounting and settlement as soon as it's saved (TB-CFG-03 … 06, 10)
export function validateBook(v, existing) {
  const e = {};
  if (!v.name.trim()) e.name = 'Name is required';
  else if (isBookNameTaken(v.name, existing?.id)) e.name = `A book named '${v.name.trim()}' already exists`;
  if (!v.businessActivity) e.businessActivity = 'Business Activity is required';
  if (!v.accountingBook) e.accountingBook = 'Book Type is required';
  if (!v.ledgerBookId) e.ledgerBookId = 'Accounting Book is required';
  if (!v.legalEntityId) e.legalEntityId = 'Choose the Processing Org that owns this book';
  if (existing && bookWouldCycle(existing.id, v.parentId)) e.parentId = 'This would create a circular hierarchy';
  if (!v.baseCurrency) e.baseCurrency = 'Base Currency is required';
  if (!v.timeZone) e.timeZone = 'Time Zone is required';
  if (!v.eod) e.eod = 'End of Day is required';
  if (!v.holidays.length) e.holidays = 'Choose at least one holiday calendar';
  return e;
}

// "Change valuation settings?" before saving a new Base Currency / Time Zone / End of Day on a book with deals (BR-05)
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
  const { wide, toggle } = useWideLayout();

  const errors = validateBook(values, existing);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f, v) => setValues((s) => ({ ...s, [f]: v }));
  const change = (f) => (e) => set(f, e.target.value);
  const blur = (f) => () => setTouched((t) => ({ ...t, [f]: true }));
  const pick = (f) => (v) => (set(f, v), setTouched((t) => ({ ...t, [f]: true })));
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

  const persist = () => {
    setRevaluing([]);
    const data = toBookData(values);
    if (isEdit) {
      booksStore.update(id, data);
      toast(`Trading book ${data.name} updated`);
      navigate(`${BOOKS_BASE}/${id}`, { replace: true });
    } else {
      const created = booksStore.create(data);
      success(`${created.name} (${created.id}) is ready to use on new deals.`, `${BOOKS_BASE}/${created.id}`, { title: 'Trading book created' });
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

  return (
    <div className="tb-page">
      <PageHeader backTo={backTo} onBack={onCancel} title={isEdit ? `Edit ${existing.name}` : 'New trading book'} actions={toggle} />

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
            <Button type="button" variant="outline" block={false} onClick={() => (onCancel ? onCancel() : leave(backTo))}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Save
            </Button>
          </>
        }
      >
        <FormSection row={1} col={1} title="Basic Info" description="Please fill in the appropriate information for this trading book.">
          <TextField label="Book ID" value={existing?.id ?? 'Generated on first save'} readOnly />
          <TextField label="Name" required value={values.name} onChange={change('name')} onBlur={blur('name')} error={errorFor('name')} placeholder="e.g. MWML Trader 3" />
          <SelectField label="Business Activity" required value={values.businessActivity} onChange={change('businessActivity')} onBlur={blur('businessActivity')} error={errorFor('businessActivity')} options={BUSINESS_ACTIVITIES} placeholder="Select a business activity" />
          <LookupField label="Book Type" required lookup="accountingBook" value={values.accountingBook} onChange={pick('accountingBook')} error={errorFor('accountingBook')} placeholder="Select Book Type" />
          <LookupField label="Accounting Book" required lookup="ledgerBook" value={values.ledgerBookId} onChange={pick('ledgerBookId')} error={errorFor('ledgerBookId')} placeholder="Select Accounting Book" />
          <LookupField label="Legal Entity" required lookup="bookOwner" value={values.legalEntityId} onChange={pick('legalEntityId')} error={errorFor('legalEntityId')} placeholder="Select Processing Org" />
          <LookupField label="Parent Book" lookup="parentBook" value={values.parentId} onChange={(v) => set('parentId', v)} error={errorFor('parentId')} placeholder="No parent" />
          <SelectField label="Status" required value={values.status} onChange={change('status')} options={BOOK_STATUSES} />
          <div className="form-section__full">
            <TextAreaField label="Description" rows={2} value={values.description} onChange={change('description')} placeholder="Internal note — not shown on deal tickets or external reports" />
          </div>
        </FormSection>

        <FormSection row={1} col={2} title="Valuation & Cut-off">
          <LookupField label="Base Currency" required lookup="currency" value={values.baseCurrency} onChange={pick('baseCurrency')} error={errorFor('baseCurrency')} placeholder="Select Base Currency" />
          <SelectField label="Time Zone" required value={values.timeZone} onChange={change('timeZone')} onBlur={blur('timeZone')} error={errorFor('timeZone')} options={tzOptions()} placeholder="Select a time zone" />
          <TextField label="End of Day" required type="time" value={values.eod} onChange={change('eod')} onBlur={blur('eod')} error={errorFor('eod')} />
          <div className="form-section__full">
            <LookupField label="Holiday Calendars" required multiple lookup="holidays" addLabel="Add calendars" value={values.holidays} onChange={pick('holidays')} error={errorFor('holidays')} placeholder="Select holiday calendars" />
          </div>
        </FormSection>

        <FormSection row={2} title="Attributes / Additional information" optional description="Product, portfolio and other facts kept against the book.">
          <SelectField label="Product Category" value={values.productCategory} onChange={change('productCategory')} options={PRODUCT_CATEGORIES} placeholder="Select a product category" />
          <SelectField label="Product Sub Category" value={values.productSubCategory} onChange={change('productSubCategory')} options={PRODUCT_SUB_CATEGORIES} placeholder="Select a sub category" />
          <SelectField label="Bank Portfolio" value={values.bankPortfolio} onChange={change('bankPortfolio')} options={BANK_PORTFOLIOS} placeholder="Select a portfolio" />
          <SelectField label="Profit Sharing Type" value={values.profitSharingType} onChange={change('profitSharingType')} options={PROFIT_SHARING_TYPES} />
          <TextField label="Profit Sharing" type="number" min="0" value={values.profitSharingAmount} onChange={change('profitSharingAmount')} />
          <TextField label="Effective Date" type="date" value={values.effectiveDate} onChange={change('effectiveDate')} />
          <div className="form-section__full">
            <KeyValueEditor
              rows={values.attributes.map((a) => ({ id: a.id, key: a.name, value: a.value }))}
              onChange={(rows) => set('attributes', rows.map((r, i) => ({ id: r.id ?? `a${Date.now()}${i}`, name: r.key, value: r.value })))}
              keyPlaceholder="Attribute name"
              valuePlaceholder="Attribute value"
            />
          </div>
        </FormSection>
      </FormLayout>
      <RevaluationWarning book={existing} fields={revaluing} onConfirm={persist} onCancel={() => setRevaluing([])} />
      {dialog}
    </div>
  );
}
