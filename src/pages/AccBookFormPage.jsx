// PARKED 21 Dec 2026: Accounting Books were redone in src/pages/AccBookPages.jsx. Not routed; kept in case the user wants it back.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Link2, Lock, SearchX, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import Callout from '../components/Callout.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import LookupField from '../components/LookupField.jsx';
import IconButton from '../components/IconButton.jsx';
import RuleAttachModal from '../components/RuleAttachModal.jsx';
import { useToast } from '../components/Toast.jsx';
import { findRule, readsOf, shownVersion, useRules } from '../data/rulesEngine.js';
import { attachRuleToBook } from '../data/bookRules.js';
import { allTradingBooks } from '../data/tradingBooks.js';
import {
  BOOK_STATUSES,
  eligibility,
  CLASSIFICATION_INFO,
  CURRENCIES,
  bookHasPostings,
  bookPath,
  canConfigure,
  classifications,
  createBook,
  findBook,
  gaaps,
  msg,
  tabPath,
  updateBook,
  useAccounting,
  validateBook,
} from '../data/accounting.js';
import './AccountingPages.css';
import './AccSetup.css';

// tradingBooks and rules are only on the New page: linked and attached as the book is created
const BLANK = { name: '', description: '', classification: '', gaap: '', currency: '', status: 'Active', tradingBooks: [], rules: [] };

// New book › Linked trading books: only books that fit the classification are offered
function TradingBooksField({ v, set, err }) {
  const draft = { name: v.name || 'this book', classification: v.classification, gaap: v.gaap, status: 'Active' };
  return (
    <div className="form-section__full">
      <LookupField
        label="Trading books"
        lookup="tradingBook"
        multiple
        value={v.tradingBooks}
        onChange={(ids) => set('tradingBooks')(ids)}
        filter={(t) => !v.classification || !eligibility(draft, t)}
        placeholder="Select trading books"
        addLabel="Link"
        error={err('tradingBooks')}
      />
    </div>
  );
}

// New book › Attached rules: Account Rules from the Rules Engine, each for an accounting event
function AttachedRulesField({ v, set }) {
  useRules();
  const [open, setOpen] = useState(false);
  const categories = allTradingBooks().filter((t) => v.tradingBooks.includes(t.id)).map((t) => t.productCategory);
  const remove = (i) => set('rules')(v.rules.filter((_, j) => j !== i));
  return (
    <div className="form-section__full">
      {v.rules.length > 0 && (
        <table className="attr-table acc-bk-table book-rules">
          <thead>
            <tr>
              <th>Accounting event</th>
              <th>Rule</th>
              <th>Reads</th>
              <th aria-label="Remove" />
            </tr>
          </thead>
          <tbody>
            {v.rules.map((a, i) => {
              const r = findRule(a.code);
              const d = r && shownVersion(r).data;
              return (
                <tr key={`${a.code}-${a.context}`}>
                  <td>{a.context}</td>
                  <td>
                    <b>{a.code}</b>
                    <small className="acc-bk-sub">{d?.description}</small>
                  </td>
                  <td className="book-rules__reads">{d ? readsOf({ conditions: d.conditions }) : '—'}</td>
                  <td className="acc-bk-cell-end">
                    <IconButton label={`Remove ${a.code}`} variant="ghost" onClick={() => remove(i)}>
                      <X size={15} />
                    </IconButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <button type="button" className="rule-link" onClick={() => setOpen(true)}>
        <Link2 size={14} />
        Attach rule
      </button>
      {open && (
        <RuleAttachModal
          productCategories={categories}
          onClose={() => setOpen(false)}
          onAttach={({ context, code }) => {
            if (v.rules.some((a) => a.code === code && a.context === context)) return { ok: false, error: `That rule is already attached for ${context}.` };
            set('rules')([...v.rules, { context, code }]);
            return { ok: true };
          }}
        />
      )}
    </div>
  );
}

// The book's fields, shared by New and the view's in-place Edit: { details, classification, status }
export function bookFields({ v, set, blur, err, book }) {
  const override = book && v.classification !== book.classification && bookHasPostings(book.id);
  return {
    details: (
      <>
        <div>
          <TextField label="Name" required maxLength={100} value={v.name} onChange={set('name')} onBlur={blur('name')} error={err('name')} placeholder="e.g. Bond_OCI" />
        </div>
        <TextField label="Book ID" value={book ? book.id : 'Assigned on first save'} disabled readOnly />
        <div className="form-section__full">
          <TextField label="Description" maxLength={255} value={v.description} onChange={set('description')} onBlur={blur('description')} error={err('description')} placeholder="e.g. Amortized Value (Available For Sale)" />
        </div>
        <div className="form-section__full">
          <SelectField label="Functional Currency" required value={v.currency} placeholder="Select currency" options={CURRENCIES} onChange={set('currency')} onBlur={blur('currency')} error={err('currency')} />
        </div>
      </>
    ),
    classification: (
      <>
        <div className="form-section__full">
          <SelectField
            label="Classification"
            required
            value={v.classification}
            placeholder="Select classification"
            options={classifications().map((c) => ({ value: c, label: CLASSIFICATION_INFO[c] ? `${c} (${CLASSIFICATION_INFO[c].aka})` : c }))}
            onChange={set('classification')}
            onBlur={blur('classification')}
            error={err('classification')}
          />
        </div>
        <div className="form-section__full">
          <SelectField label="Financial Standard" required value={v.gaap} placeholder="Select financial standard" options={gaaps()} onChange={set('gaap')} onBlur={blur('gaap')} error={err('gaap')} />
        </div>
        {override && (
          <div className="form-section__full">
            <Callout tone="warning" title="Supervisor override required">
              {msg('ACC-003')} The change goes to the Accounting Supervisor and is written to the audit trail.
            </Callout>
          </div>
        )}
      </>
    ),
    status: (
      <div className="form-section__full">
        <SelectField label="Status" required value={v.status} options={BOOK_STATUSES.map((s) => ({ value: s, label: s, disabled: s === 'Closed' && (!book || book.status !== 'Closed') }))} onChange={set('status')} onBlur={blur('status')} error={err('status')} />
      </div>
    ),
  };
}
export const formOf = (b) =>({ name: b.name, description: b.description ?? '', classification: b.classification, gaap: b.gaap, currency: b.currency, status: b.status });

// SCR-01 Accounting Book: new, edit, or Save As New (?from=<id>, every field copied but the name)
export default function AccBookFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { role } = useAccounting();
  const book = id ? findBook(id) : null;
  const from = !id && params.get('from') ? findBook(params.get('from')) : null;
  const back = book ? bookPath(book.id) : tabPath('books');

  if (id && !book) {
    return (
      <div className="acc-page">
        <PageHeader title="Edit accounting book" backTo={tabPath('books')} />
        <Panel>
          <EmptyState icon={SearchX} title="Accounting book not found" description="Go back to Accounting Books to pick another." />
        </Panel>
      </div>
    );
  }
  if (!canConfigure(role)) {
    return (
      <div className="acc-page">
        <PageHeader title={book ? `Edit ${book.name}` : 'New accounting book'} backTo={back} />
        <Panel>
          <EmptyState icon={Lock} title="Only the Accounting Admin configures books" description="Switch Acting as to Accounting Admin on the Accounting page to make changes." />
        </Panel>
      </div>
    );
  }
  return <BookForm key={id ?? `new-${from?.id ?? ''}`} book={book} from={from} back={back} />;
}

function BookForm({ book, from, back }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { wide, toggle } = useWideLayout();
  const initial = useMemo(() => (book ? formOf(book) : from ? { ...BLANK, ...formOf(from), name: '' } : BLANK), [book, from]);
  const [v, setV] = useState(initial);
  const [touched, setTouched] = useState({});
  const [tried, setTried] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));

  const errors = validateBook(v, book?.id);
  const err = (k) => ((touched[k] || tried) && errors[k]) || undefined;
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  const fields = bookFields({ v, set, blur, err, book });

  const save = useCallback(() => {
    setTried(true);
    if (Object.keys(validateBook(v, book?.id)).length) return;
    if (book) {
      const r = updateBook(book.id, v);
      if (!r.ok) return toast(r.error, { tone: 'warning' });
      toast('Saved successfully · sent for approval');
      return navigate(bookPath(book.id));
    }
    const newId = createBook(v);
    // rules picked on this page are attached to the new book straight away
    const failed = v.rules.map((a) => ({ a, r: attachRuleToBook(newId, a) })).filter((x) => !x.r.ok);
    toast(`Saved successfully · ${newId} sent for approval`);
    if (failed.length) toast(`Not attached: ${failed.map((x) => `${x.a.code} (${x.r.error})`).join('; ')}`, { tone: 'warning' });
    navigate(bookPath(newId));
  }, [v, book, toast, navigate]);
  const cancel = useCallback(() => (dirty ? setLeaving(true) : navigate(back)), [dirty, navigate, back]);

  // Ctrl+S saves, Esc closes (BRD 5.1) — unless a dialog or pop-up is open
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      } else if (e.key === 'Escape' && !document.querySelector('[role="dialog"], .filter-select__list, .menu__list')) cancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [save, cancel]);

  const title = book ? `Edit ${book.name}` : from ? `Save ${from.name} as new` : 'New accounting book';

  return (
    <div className="acc-page">
      <PageHeader backTo={back} title={title} subtitle={from ? 'Every field is copied. Enter a new, unique name.' : undefined} actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required · Saving sends the book for approval by a second person
          </>
        }
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={cancel}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Save
            </Button>
          </>
        }
      >
        <FormSection row={1} col={1} title="Accounting Book Details" fold={false}>
          {fields.details}
        </FormSection>
        <FormSection row={1} col={2} title="Classification" fold={false}>
          {fields.classification}
        </FormSection>
        <FormSection row={1} col={2} title="Status" fold={false}>
          {fields.status}
        </FormSection>
        {!book && (
          <FormSection row={2} title="Linked trading books" fold={false}>
            <TradingBooksField v={v} set={set} err={err} />
          </FormSection>
        )}
        {!book && (
          <FormSection row={3} title="Attached rules" fold={false}>
            <AttachedRulesField v={v} set={set} />
          </FormSection>
        )}
      </FormLayout>

      <ConfirmDialog
        open={leaving}
        tone="danger"
        title="Discard unsaved changes?"
        message="Your changes to this book haven’t been saved."
        confirmLabel="Discard changes"
        onCancel={() => setLeaving(false)}
        onConfirm={() => navigate(back)}
      />
    </div>
  );
}
