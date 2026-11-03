import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, Copy, History, Library, MoreHorizontal, Pencil, Plus, Power, PlusCircle, CheckCircle2, SearchX, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import LookupField from '../components/LookupField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import FactCards from '../components/FactCard.jsx';
import RecordHero from '../components/RecordHero.jsx';
import RecordNav from '../components/RecordNav.jsx';
import RecordPicker from '../components/RecordPicker.jsx';
import SectionNav from '../components/SectionNav.jsx';
import DetailSection from '../components/DetailSection.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { useToast } from '../components/Toast.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import AttributeGrid from '../components/AttributeGrid.jsx';
import { BANK_PORTFOLIOS, BUSINESS_ACTIVITIES, PRODUCT_CATEGORIES, PRODUCT_SUB_CATEGORIES, PROFIT_SHARING_TYPES, bookDiff, booksStore, findAccountingBook, findLedgerBook, revaluationChanges, useTradingBooks } from '../data/tradingBooks.js';
import { entitiesStore } from '../data/legalEntities.js';
import { findCalendar } from '../data/holidayCalendars.js';
import { LOOKUPS } from '../data/lookups.jsx';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import useBookActions, { BOOKS_BASE, CAN_MAINTAIN_BOOKS } from '../hooks/useBookActions.jsx';
import { useAppVersion } from '../state/appVersion.js';
import { formatDateTime } from '../utils/format.js';
import './TradingBookPages.css';
import { BOOK_STATUSES, BookForm, RevaluationWarning, bookFormValues, toBookData, tzOptions, validateBook } from './TradingBookFormPage.jsx';
import './CountryPages.css';

const day = (iso) => ddmmyyyy(iso.slice(0, 10));
const ICONS = { Created: [PlusCircle, 'neutral'], Updated: [Pencil, 'neutral'], Deactivated: [Power, 'warning'], Activated: [CheckCircle2, 'success'] };
const profitSharingText = (b) => (b.profitSharingAmount ? (b.profitSharingType === 'Percentage' ? `${b.profitSharingAmount}%` : b.profitSharingAmount.toLocaleString('en-US')) : '—');

function bookFields(book, acc, parent) {
  return [
    ['Book ID', book.id],
    ['Name', book.name || '—'],
    ['Business Activity', book.businessActivity || '—'],
    ['Book Type', acc ? acc.name : '—'],
    ['Accounting Book', findLedgerBook(book.ledgerBookId)?.name ?? '—'],
    ['Legal Entity', entitiesStore.get(book.legalEntityId)?.fullName ?? '—'],
    ['Parent Book', parent ? parent.name : '—'],
    ['Description', book.description || '—', { wide: true }],
  ];
}

// product and portfolio: kept with the book's attributes (Attributes / Additional information)
const productFields = (book) => [
  ['Product Category', book.productCategory || '—'],
  ['Product Sub Category', book.productSubCategory || '—'],
  ['Bank Portfolio', book.bankPortfolio || '—'],
  ['Profit Sharing', profitSharingText(book)],
  ['Effective Date', book.effectiveDate ? day(book.effectiveDate) : '—'],
];

const valuationFields = (book) => [
  ['Base Currency', LOOKUPS.currency.label(LOOKUPS.currency.get(book.baseCurrency)) || book.baseCurrency],
  ['Time Zone', book.timeZone],
  ['End of Day', book.eod || '—'],
  ['Holiday Calendars', book.holidays.map((c) => findCalendar(c)?.name ?? c).join(', ') || '—'],
];

// who made the book and who last changed it (TB-CFG-15)
const auditFields = (book) => [
  ['Created By', book.createdBy],
  ['Created Date', formatDateTime(book.createdAt)],
  ['Last Updated By', book.updatedBy],
  ['Last Updated', formatDateTime(book.updatedAt)],
];

// Shared by the inline Edit box and the inline "create new" box — same fields either way
function BookFieldsForm({ values, change, set, touch, errorFor, tzOptions }) {
  return (
    <>
      <div className="country-edit">
        <TextField label="Name" required value={values.name} onChange={change('name')} onBlur={touch('name')} error={errorFor('name')} />
        <SelectField label="Business Activity" required value={values.businessActivity} onChange={change('businessActivity')} error={errorFor('businessActivity')} options={BUSINESS_ACTIVITIES} placeholder="Select a business activity" />
        <LookupField label="Book Type" required lookup="accountingBook" value={values.accountingBook} onChange={(v) => (set('accountingBook')(v), touch('accountingBook')())} error={errorFor('accountingBook')} placeholder="Select Book Type" />
        <LookupField label="Accounting Book" required lookup="ledgerBook" value={values.ledgerBookId} onChange={(v) => (set('ledgerBookId')(v), touch('ledgerBookId')())} error={errorFor('ledgerBookId')} placeholder="Select Accounting Book" />
        <LookupField label="Legal Entity" required lookup="bookOwner" value={values.legalEntityId} onChange={(v) => (set('legalEntityId')(v), touch('legalEntityId')())} error={errorFor('legalEntityId')} placeholder="Select Processing Org" />
        <LookupField label="Parent Book" lookup="parentBook" value={values.parentId} onChange={set('parentId')} error={errorFor('parentId')} placeholder="No parent" />
        <SelectField label="Status" required value={values.status} onChange={change('status')} options={BOOK_STATUSES} />
        <div className="country-edit__full">
          <TextAreaField label="Description" rows={2} value={values.description} onChange={change('description')} placeholder="Internal note — not shown on deal tickets or external reports" />
        </div>
      </div>
      <div className="country-edit-extra">
        <h3>Valuation &amp; cut-off</h3>
        <div className="country-edit">
          <LookupField label="Base Currency" required lookup="currency" value={values.baseCurrency} onChange={set('baseCurrency')} error={errorFor('baseCurrency')} placeholder="Select Base Currency" />
          <SelectField label="Time Zone" required value={values.timeZone} onChange={change('timeZone')} error={errorFor('timeZone')} options={tzOptions} placeholder="Select a time zone" />
          <TextField label="End of Day" required type="time" value={values.eod} onChange={change('eod')} error={errorFor('eod')} />
          <LookupField label="Holiday Calendars" required multiple lookup="holidays" addLabel="Add calendars" value={values.holidays} onChange={set('holidays')} error={errorFor('holidays')} placeholder="Select holiday calendars" />
        </div>
      </div>
      <div className="country-edit-extra">
        <h3>Attributes / Additional information</h3>
        <div className="country-edit">
          <SelectField label="Product Category" value={values.productCategory} onChange={change('productCategory')} options={PRODUCT_CATEGORIES} placeholder="Select a product category" />
          <SelectField label="Product Sub Category" value={values.productSubCategory} onChange={change('productSubCategory')} options={PRODUCT_SUB_CATEGORIES} placeholder="Select a sub category" />
          <SelectField label="Bank Portfolio" value={values.bankPortfolio} onChange={change('bankPortfolio')} options={BANK_PORTFOLIOS} placeholder="Select a portfolio" />
          <SelectField label="Profit Sharing Type" value={values.profitSharingType} onChange={change('profitSharingType')} options={PROFIT_SHARING_TYPES} />
          <TextField label="Profit Sharing" type="number" min="0" value={values.profitSharingAmount} onChange={change('profitSharingAmount')} />
          <TextField label="Effective Date" type="date" value={values.effectiveDate} onChange={change('effectiveDate')} />
        </div>
        <KeyValueEditor
          rows={values.attributes.map((a) => ({ id: a.id, key: a.name, value: a.value }))}
          onChange={(rows) => set('attributes')(rows.map((r, i) => ({ id: r.id ?? `a${Date.now()}${i}`, name: r.key, value: r.value })))}
          keyPlaceholder="Attribute name"
          valuePlaceholder="Attribute value"
        />
      </div>
    </>
  );
}

function TradingBookDetailsLegacy() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const books = useTradingBooks();
  const [pickerOpen, setPickerOpen] = useState(false);
  const { itemsFor, dialogs } = useBookActions({ includeView: false, onDeleted: () => navigate(BOOKS_BASE) });

  const index = books.findIndex((b) => b.id === id);
  const book = books[index];
  const prev = books[index - 1];
  const next = books[index + 1];
  const goTo = (b) => navigate(`${BOOKS_BASE}/${b.id}`);

  if (!book) {
    return (
      <div className="tb-page">
        <PageHeader backTo={BOOKS_BASE} title="Trading Book" />
        <Panel>
          <EmptyState icon={SearchX} title="Trading book not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const acc = findAccountingBook(book.accountingBook);
  const parent = book.parentId ? books.find((b) => b.id === book.parentId) : null;
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(book.id);
      toast('Book ID copied');
    } catch {
      toast(book.id);
    }
  };

  const activity = book.activity.map((a) => {
    const [icon, tone] = ICONS[a.action] ?? [Clock, 'neutral'];
    return { key: a.id, icon, tone, title: a.action, at: a.at, time: formatDateTime(a.at), by: a.by, changes: a.changes };
  });

  return (
    <div className="tb-page">
      <PageHeader
        backTo={BOOKS_BASE}
        title="Trading Book"
        subtitle={
          <RecordNav
            label="All trading books"
            index={index}
            total={books.length}
            onOpenList={() => setPickerOpen(true)}
            onPrev={prev && (() => goTo(prev))}
            onNext={next && (() => goTo(next))}
          />
        }
        actions={
          CAN_MAINTAIN_BOOKS && <Menu label={`Actions for ${book.name}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={itemsFor(book)} />
        }
      />

      <div className="detail-body" key={book.id}>
        <RecordHero
          visual={<Library size={26} strokeWidth={1.7} />}
          tag={
            <span className="tb-tag">
              {book.id}
              <button type="button" aria-label="Copy book ID" title="Copy" onClick={copyCode}>
                <Copy size={14} />
              </button>
            </span>
          }
          title={book.name}
          subtitle={acc ? acc.name : undefined}
          status={book.status}
          watermark={Library}
        />

        <SectionNav />

        <div className="detail-cols">
          <div className="detail-cols__main">
            <DetailSection title="Basic Info" description="Identification and how the book is classified." fields={bookFields(book, acc, parent)} />

            <DetailSection title="Valuation & cut-off" description="Which trading day a deal falls in, and how amounts roll up." fields={valuationFields(book)} />
            <DetailSection title="Audit" fields={auditFields(book)} />

            <DetailSection title="Attributes / Additional information" description="Product, portfolio and other facts kept against the book." fields={productFields(book)}>
              <AttributeGrid items={book.attributes.map((a) => ({ label: a.name, value: a.value }))} empty="No attributes defined." />
            </DetailSection>
          </div>

          <div className="detail-cols__side">
            <RecordActivity items={activity} />
          </div>
        </div>
      </div>

      <RecordPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Trading books"
        currentId={book.id}
        searchPlaceholder="Search by book ID or name…"
        statuses={['Active', 'Inactive']}
        items={books.map((b) => ({ id: b.id, title: b.name, subtitle: b.id, meta: findAccountingBook(b.accountingBook)?.name, status: b.status, search: `${b.id} ${b.name}` }))}
        onSelect={(selectedId) => {
          setPickerOpen(false);
          navigate(`${BOOKS_BASE}/${selectedId}`);
        }}
      />
      {dialogs}
    </div>
  );
}

/* ---------- Version 1: master/detail view, same pattern as Account, Country and Currency ---------- */

function TradingBookDetailsV1() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const books = useTradingBooks();
  const [q, setQ] = useState('');
  const { dialogs, askDeactivate, askActivate, askDelete } = useBookActions({ includeView: false, allowDelete: false, onDeleted: () => navigate(BOOKS_BASE) });
  const book = books.find((b) => b.id === id);

  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [values, setValues] = useState(() => (book ? bookFormValues(book) : null));
  const [revaluing, setRevaluing] = useState([]);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    setEditing(false);
    setCreating(false);
  }, [id]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return books.filter((b) => !s || `${b.id} ${b.name}`.toLowerCase().includes(s));
  }, [books, q]);

  if (!book) {
    return (
      <div className="tb-page">
        <PageHeader backTo={BOOKS_BASE} title="Trading Book" />
        <Panel>
          <EmptyState icon={SearchX} title="Trading book not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const acc = findAccountingBook(book.accountingBook);
  const parent = book.parentId ? books.find((b) => b.id === book.parentId) : null;
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(book.id);
      toast('Book ID copied');
    } catch {
      toast(book.id);
    }
  };

  const activity = book.activity.map((a) => {
    const [icon, tone] = ICONS[a.action] ?? [Clock, 'neutral'];
    return { key: a.id, icon, tone, title: a.action, at: a.at, time: formatDateTime(a.at), by: a.by, changes: a.changes };
  });

  const errors = validateBook(values, book);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f) => (v) => setValues((s) => ({ ...s, [f]: v }));
  const change = (f) => (e) => set(f)(e.target.value);
  const touch = (f) => () => setTouched((t) => ({ ...t, [f]: true }));


  const startEdit = () => {
    setValues(bookFormValues(book));
    setTouched({});
    setSubmitted(false);
    setEditing(true);
  };
  const cancelEdit = () => setEditing(false);
  const commitEdit = () => {
    setRevaluing([]);
    const data = toBookData(values);
    booksStore.update(book.id, data);
    toast(`Trading book ${data.name} updated`);
    setEditing(false);
  };
  const saveEdit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    if (bookDiff(book, toBookData(values)).length === 0) {
      toast('No changes to submit');
      return setEditing(false);
    }
    const fields = revaluationChanges(book, values);
    if (fields.length) return setRevaluing(fields);
    commitEdit();
  };

  const startCreating = () => setCreating(true);

  // the + shows the very same form as the list's "New" button, in place; Cancel / back return here
  if (creating) return <BookForm key="new" onCancel={() => setCreating(false)} />;

  return (
    <div className="tb-page">
      <PageHeader
        backTo={BOOKS_BASE}
        title={
          <span className="page-header__title-combo">
            Trading Book
            {CAN_MAINTAIN_BOOKS && !editing && (
              <IconButton label="New trading book" variant="ghost" className="page-header__title-add" onClick={startCreating}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={
          CAN_MAINTAIN_BOOKS && (
            <div className="country-actions">
              {editing ? (
                <>
                  <Button block={false} variant="neutral" className="btn--sm" onClick={cancelEdit}>
                    Cancel
                  </Button>
                  <Button block={false} className="btn--sm" onClick={saveEdit}>
                    Save
                  </Button>
                </>
              ) : (
                <>
                  <Button block={false} className="btn--sm" onClick={startEdit}>
                    <Pencil size={14} />
                    Edit
                  </Button>
                  {book.status === 'Active' ? (
                    <Button block={false} variant="neutral" className="btn--sm" onClick={() => askDeactivate(book)}>
                      <Power size={14} />
                      Deactivate
                    </Button>
                  ) : (
                    <Button block={false} variant="neutral" className="btn--sm" onClick={() => askActivate(book)}>
                      <Power size={14} />
                      Activate
                    </Button>
                  )}
                </>
              )}
            </div>
          )
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Trading books">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search by book ID or name…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((b) => {
              const current = b.id === book.id;
              return (
                <li key={b.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(`${BOOKS_BASE}/${b.id}`)}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{b.name}</span>
                    </span>
                    <span className="picker__subtitle">{b.id}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No trading books match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={book.id}>
          {!editing && (
            <>
              <RecordHero
                visual={<Library size={26} strokeWidth={1.7} />}
                tag={
                  <span className="tb-tag">
                    {book.id}
                    <button type="button" aria-label="Copy book ID" title="Copy" onClick={copyCode}>
                      <Copy size={14} />
                    </button>
                  </span>
                }
                title={book.name}
                subtitle={acc ? acc.name : undefined}
                status={book.status}
              />

              <FactCards
                facts={[
                  { label: 'Book Type', value: acc ? acc.name : '—', icon: Library, tone: 'blue' },
                  { label: 'Base currency', value: book.baseCurrency, icon: Clock, tone: 'purple' },
                  { label: 'Deals', value: book.usage.deals.toLocaleString('en-US'), icon: PlusCircle, tone: 'green' },
                  { label: 'Last updated', value: day(book.updatedAt), icon: History, tone: 'amber' },
                ]}
              />
            </>
          )}

          {editing ? (
            <DetailSection title="Edit trading book" description="Change what you need, then save.">
              <BookFieldsForm values={values} change={change} set={set} touch={touch} errorFor={errorFor} tzOptions={tzOptions()} />
            </DetailSection>
          ) : (
            <>
              <DetailSection title="Basic Info" description="Identification and how the book is classified." fields={bookFields(book, acc, parent)} />

              <DetailSection title="Valuation & cut-off" description="Which trading day a deal falls in, and how amounts roll up." fields={valuationFields(book)} />

              <DetailSection title="Attributes / Additional information" description="Product, portfolio and other facts kept against the book." fields={productFields(book)}>
                <AttributeGrid items={book.attributes.map((a) => ({ label: a.name, value: a.value }))} empty="No attributes defined." />
              </DetailSection>
            </>
          )}

          {!editing && (
            <>
              <DetailSection title="Audit" fields={auditFields(book)} />

              <RecordActivity items={activity} />

              {CAN_MAINTAIN_BOOKS && (
                <section className="country-danger">
                  <div>
                    <b>Recycle this trading book</b>
                    <small>Recycles the book. This can’t be undone.</small>
                  </div>
                  <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => askDelete(book)}>
                    <Trash2 size={14} />
                    Recycle trading book
                  </Button>
                </section>
              )}
            </>
          )}
        </div>
      </div>

      <RevaluationWarning book={book} fields={revaluing} onConfirm={commitEdit} onCancel={() => setRevaluing([])} />
      {dialogs}
    </div>
  );
}

// Version 1 shows the master/detail view (mini list + inline edit); the other versions keep the original layout
export default function TradingBookDetailsPage() {
  return useAppVersion() === 'v1' ? <TradingBookDetailsV1 /> : <TradingBookDetailsLegacy />;
}
