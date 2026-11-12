import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, Clock, Coins, Copy, Library, Link2, Pencil, Plus, PlusCircle, Power, Send, SearchX, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import FactCards from '../components/FactCard.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import AttributeGrid from '../components/AttributeGrid.jsx';
import { useToast } from '../components/Toast.jsx';
import {
  accountingBookText,
  bookDiff,
  bookStatus,
  booksStore,
  canApproveBook,
  findCategory,
  standardShort,
  useTradingBooks,
} from '../data/tradingBooks.js';
import { setTradingBookRules, tradingBookRules, useRules } from '../data/rulesEngine.js';
import { entitiesStore } from '../data/legalEntities.js';
import { findCalendar, ddmmyyyy } from '../data/holidayCalendars.js';
import { findUser, fullName } from '../data/users.js';
import { LOOKUPS } from '../data/lookups.jsx';
import useBookActions, { BOOKS_BASE, CAN_MAINTAIN_BOOKS } from '../hooks/useBookActions.jsx';
import { formatDateTime } from '../utils/format.js';
import { BookForm, PostingRuleModal, PostingRulesTable, RevaluationWarning, bookFieldGroups, bookFormValues, rulesChange, toBookData, validateBook, withAccounting } from './TradingBookFormPage.jsx';
import { revaluationChanges } from '../data/tradingBooks.js';
import './TradingBookPages.css';
import './CountryPages.css';

const day = (iso) => (iso ? ddmmyyyy(iso.slice(0, 10)) : '—');
const ICONS = { Created: [PlusCircle, 'neutral'], Updated: [Pencil, 'neutral'], Deactivated: [Power, 'warning'], Activated: [CheckCircle2, 'success'], Approved: [CheckCircle2, 'success'] };
const iconFor = (action) => ICONS[action] ?? (action.includes('approval') ? [Send, 'neutral'] : [Clock, 'neutral']);
const profitSharingText = (b) => (b.profitSharingAmount ? (b.profitSharingType === 'Percentage' ? `${b.profitSharingAmount}%` : b.profitSharingAmount.toLocaleString('en-US')) : '—');
const traderName = (id) => {
  const u = findUser(id);
  return u ? fullName(u) : id;
};
const Chips = ({ items }) =>
  items.length ? (
    <span className="tb-chips">
      {items.map((t) => (
        <span key={t} className="tb-chip">
          {t}
        </span>
      ))}
    </span>
  ) : (
    '—'
  );

// "Reports under IFRS · Fair Value through OCI"
const reportsUnder = (b) => (b.financialStandard ? `Reports under ${standardShort(b.financialStandard)} · ${findCategory(b.accountingCategory)?.label ?? '—'}` : undefined);

export default function TradingBookDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const books = useTradingBooks();
  useRules();
  const [q, setQ] = useState('');
  const { dialogs, askDeactivate, askActivate, askDelete } = useBookActions({ includeView: false, allowDelete: false, onDeleted: () => navigate(BOOKS_BASE) });
  const book = books.find((b) => b.id === id);

  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [values, setValues] = useState(null);
  const [revaluing, setRevaluing] = useState([]);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [ruleModal, setRuleModal] = useState(null); // { current } — attach / change straight from the view
  useEffect(() => {
    setEditing(false);
    setCreating(false);
    setRuleModal(null);
  }, [id]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return books.filter((b) => !s || `${b.id} ${b.name}`.toLowerCase().includes(s));
  }, [books, q]);

  if (creating) return <BookForm key="new" onCancel={() => setCreating(false)} />;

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

  const rules = tradingBookRules(book.id).map((a) => a.code);
  const cat = findCategory(book.accountingCategory);
  const parent = book.parentId ? books.find((b) => b.id === book.parentId) : null;
  const status = bookStatus(book);
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(book.id);
      toast('Book ID copied');
    } catch {
      toast(book.id);
    }
  };

  const activity = book.activity.map((a) => {
    const [icon, tone] = iconFor(a.action);
    return { key: a.id, icon, tone, title: a.action, at: a.at, time: formatDateTime(a.at), by: a.by, changes: a.changes };
  });

  /* inline edit */
  const errors = values ? validateBook(values, book) : {};
  const err = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const update = (patch) => setValues((s) => withAccounting(s, patch));
  const blur = (f) => () => setTouched((t) => ({ ...t, [f]: true }));
  const startEdit = () => {
    setValues(bookFormValues(book));
    setTouched({});
    setSubmitted(false);
    setEditing(true);
  };
  const ready = Object.keys(errors).length === 0;
  const commitEdit = (draft = false) => {
    setRevaluing([]);
    const data = toBookData(values);
    booksStore.update(book.id, data, rulesChange(rules, values.postingRules), { draft });
    setTradingBookRules(book.id, values.postingRules);
    toast(draft ? `${data.name} saved as draft` : `${data.name} sent for approval`);
    setEditing(false);
  };
  const saveEdit = (draft = false) => {
    setSubmitted(true);
    if (!ready) return;
    if (bookDiff(book, toBookData(values)).length === 0 && !rulesChange(rules, values.postingRules).length && !(book.approval === 'Draft' && !draft)) {
      toast('No changes to submit');
      return setEditing(false);
    }
    const fields = revaluationChanges(book, values);
    if (fields.length && !draft) return setRevaluing(fields);
    commitEdit(draft);
  };
  // attach / change / remove a posting rule from the view: saved at once and sent for approval
  const saveRules = (next) => {
    booksStore.update(book.id, {}, rulesChange(rules, next));
    setTradingBookRules(book.id, next);
    toast(`Posting rules updated · ${book.name} sent for approval`);
  };
  const g = editing && values ? bookFieldGroups({ v: values, update, err, blur }) : null;
  const ruleValues = { ...bookFormValues(book), postingRules: rules };

  return (
    <div className="tb-page">
      <PageHeader
        backTo={BOOKS_BASE}
        title={
          <span className="page-header__title-combo">
            Trading Book
            {CAN_MAINTAIN_BOOKS && !editing && (
              <IconButton label="New trading book" variant="ghost" className="page-header__title-add" onClick={() => setCreating(true)}>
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
                  <Button block={false} variant="outline" className="btn--sm" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                  <Button block={false} variant="neutral" className="btn--sm" disabled={!ready} onClick={() => saveEdit(true)}>
                    Save as draft
                  </Button>
                  <Button block={false} className="btn--sm" disabled={!ready} onClick={() => saveEdit()}>
                    Submit
                  </Button>
                </>
              ) : (
                <>
                  {book.approval === 'Draft' && (
                    <Button block={false} className="btn--sm" onClick={() => (booksStore.submit(book.id), toast(`${book.name} sent for approval`))}>
                      <Send size={14} />
                      Submit
                    </Button>
                  )}
                  {canApproveBook(book) && (
                    <Button block={false} className="btn--sm" onClick={() => (booksStore.approve(book.id), toast(`${book.name} approved`))}>
                      <CheckCircle2 size={14} />
                      Approve
                    </Button>
                  )}
                  <Button block={false} className="btn--sm" variant={canApproveBook(book) || book.approval === 'Draft' ? 'neutral' : undefined} onClick={startEdit}>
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
                subtitle={reportsUnder(book)}
                status={status}
              />
              {book.approval === 'Pending approval' && (
                <p className="tb-pending">
                  <Clock size={14} />
                  {book.pending?.type === 'create' ? 'New book' : 'Changes'} sent for approval by {book.pending?.by} · {formatDateTime(book.pending?.at)}.
                  {!canApproveBook(book) && ' Another user must approve.'}
                </p>
              )}

              <FactCards
                facts={[
                  { label: 'Accounting book', value: accountingBookText(book), icon: BookOpen, tone: 'blue' },
                  { label: 'Base currency', value: book.baseCurrency, icon: Coins, tone: 'purple' },
                  { label: 'Deals', value: book.usage.deals.toLocaleString('en-US'), icon: PlusCircle, tone: 'green' },
                  { label: 'Posting rules attached', value: String(rules.length), icon: Link2, tone: 'amber' },
                ]}
              />
            </>
          )}

          {editing ? (
            <>
              <DetailSection title="Edit trading book">
                <div className="tb-edit">
                  {g.left}
                  {g.right}
                  {g.description}
                </div>
              </DetailSection>
              <DetailSection title="Posting rules">
                <div className="tb-edit">{g.rules}</div>
              </DetailSection>
              <DetailSection title="Additional information">
                <div className="tb-edit">{g.extra}</div>
              </DetailSection>
            </>
          ) : (
            <>
              <DetailSection
                title="Basic Info"
                fields={[
                  ['Book ID', book.id],
                  ['Name', book.name],
                  ['Business Activity', book.businessActivity || '—'],
                  ['Legal Entity', entitiesStore.get(book.legalEntityId)?.fullName ?? '—'],
                  ['Parent Book', parent ? parent.name : '—'],
                  ['Status', book.status],
                  ['Profit Sharing', profitSharingText(book)],
                  ['Effective Date', day(book.effectiveDate)],
                  ['Created By', book.createdBy],
                  ['Created', formatDateTime(book.createdAt)],
                  ['Description', book.description || '—', { wide: true }],
                ]}
              />

              <DetailSection
                title="Accounting"
                fields={[
                  ['Financial Standard', standardShort(book.financialStandard) || '—'],
                  ['Category', cat?.label ?? '—'],
                  ['Bank Portfolio', cat ? `${cat.portfolio} (${cat.code})` : '—'],
                  ['Valuation', cat?.valuation ?? '—'],
                ]}
              />

              <DetailSection
                title="Who books here"
                fields={[
                  ['Products', <Chips key="p" items={book.products ?? []} />, { wide: true }],
                  ['Traders', <Chips key="t" items={(book.traders ?? []).map(traderName)} />, { wide: true }],
                ]}
              />

              <DetailSection
                title="Posting rules"
                actions={
                  CAN_MAINTAIN_BOOKS && (
                    <button type="button" className="tb-attach-btn" onClick={() => setRuleModal({ current: '' })}>
                      <Plus size={14} />
                      Attach rule
                    </button>
                  )
                }
              >
                <PostingRulesTable
                  codes={rules}
                  onEdit={CAN_MAINTAIN_BOOKS ? (code) => setRuleModal({ current: code }) : undefined}
                  onRemove={(code) => (rules.length === 1 ? toast('A trading book needs at least one posting rule. Attach another before removing this one.') : saveRules(rules.filter((c) => c !== code)))}
                />
              </DetailSection>

              <DetailSection
                title="Valuation & cut-off"
                fields={[
                  ['Base Currency', LOOKUPS.currency.label(LOOKUPS.currency.get(book.baseCurrency)) || book.baseCurrency],
                  ['Time Zone', book.timeZone],
                  ['Trading Cut-off (end of day)', book.eod || '—'],
                  ['Holiday Calendars', book.holidays.map((c) => findCalendar(c)?.name ?? c).join(', ') || '—'],
                ]}
              />

              <DetailSection title="Additional information">
                <AttributeGrid items={book.attributes.map((a) => ({ label: a.name, value: a.value }))} empty="No attributes defined." />
              </DetailSection>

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

      {ruleModal && (
        <PostingRuleModal
          values={ruleValues}
          current={ruleModal.current}
          onClose={() => setRuleModal(null)}
          onSave={(code) => saveRules(ruleModal.current ? rules.map((c) => (c === ruleModal.current ? code : c)) : [...rules, code])}
        />
      )}
      <RevaluationWarning book={book} fields={revaluing} onConfirm={() => commitEdit()} onCancel={() => setRevaluing([])} />
      {dialogs}
    </div>
  );
}
