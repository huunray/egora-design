import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Ban, BookCopy, CheckCircle2, Clock, Eye, Layers, Link2, Lock, MoreVertical, NotebookPen, Pencil, Play, Plus, Scale, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusPill from '../components/StatusPill.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import Tabs from '../components/Tabs.jsx';
import Callout from '../components/Callout.jsx';
import SearchField from '../components/SearchField.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import SetupLayout from '../components/SetupLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import {
  ACC_STANDARDS, BOOK_NEW, CLASS_LOOK, CLOSE_REASONS, CURRENCIES, LOT_COST_METHODS, accountingBooksOf, bookEditPath, bookPath, bookPostings, classifications,
  closeBook, createBook, dateTime, findBook, linkedTradingBooks, openTradesFor, pendingLinkOf, setBookStatus, tabPath, updateBook, useAccounting, validateBook,
} from '../data/accounting.js';
import { useTradingBooks } from '../data/tradingBooks.js';
import { entitiesStore } from '../data/legalEntities.js';
import { findCurrency, isoCurrency } from '../data/currencies.js';
import { RULE_NEW_PATH, ruleForBook, ruleProductsOf, rulePath, useAccEvents } from '../data/accEvents.js';
import './CountryPages.css';
import './AccEvents.css';
import './AccBooks.css';

/* Accounting › Accounting Books (21 Dec 2026, from the user's screenshots): the list with four counts, New accounting book,
   and the book itself (list left, book right) with Overview · Trading books · How events post · Posting rules.
   The earlier AccBooksTab / AccBookFormPage / AccBookDetailsPage are parked, not routed. */

const LIST = tabPath('books');
const INTRO = 'An accounting book says how a group of deals is measured and reported. The Posting engine reads it on every event.';
const opts = (list) => list.map((x) => ({ value: x, label: x }));
// lot cost methods spelled out, the short code in brackets (22 Dec 2026)
const LOT_COST_LABEL = { FIFO: 'First in, first out (FIFO)' };
const lotCostText = (m) => LOT_COST_LABEL[m] ?? m ?? '—';
const orgLabel = (id) => {
  const e = entitiesStore.get(id);
  return e ? `${e.fullName} (${e.leId ?? e.shortName})` : '—';
};
const ccyLabel = (c) => `${c} — ${findCurrency(c)?.name ?? isoCurrency(c)?.name ?? c}`;
const journalsOf = (id) => bookPostings(id).filter((p) => p.status !== 'FAILED').length;
const reasonText = (c) => c.charAt(0) + c.slice(1).toLowerCase().replace(/_/g, ' ');

function BookStatus({ b }) {
  if (b.approval === 'Pending approval') return <StatusPill tone="amber" label="Pending approval" />;
  if (b.approval === 'Rejected') return <StatusPill tone="red" label="Rejected" />;
  return <StatusPill status={b.status} />;
}

/* ---------- Suspend · Make active · Close book, shared by the list's ⋯ and the book ---------- */
function useBookStatusActions() {
  const toast = useToast();
  const [ask, setAsk] = useState(null); // { type: 'suspend' | 'close', book }
  const [reason, setReason] = useState(CLOSE_REASONS[0]);
  const b = ask?.book;
  const open = b && ask.type === 'close' ? openTradesFor(b.id) : [];
  const dialogs = (
    <>
      <ConfirmDialog
        open={ask?.type === 'suspend'}
        title={`Suspend ${b?.name ?? ''}?`}
        message="The book takes no new postings until it is made active again. Journals already posted stay."
        confirmLabel="Suspend"
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          setBookStatus(b.id, 'Suspended');
          toast(`${b.name} suspended.`);
          setAsk(null);
        }}
      />
      <Modal
        open={ask?.type === 'close'}
        onClose={() => setAsk(null)}
        title={`Close ${b?.name ?? ''}?`}
        size="md"
        actions={
          <>
            <Button variant="outline" block={false} onClick={() => setAsk(null)}>
              Cancel
            </Button>
            <Button
              block={false}
              disabled={open.length > 0}
              onClick={() => {
                const r = closeBook(b.id, reason);
                toast(r.ok ? `${b.name} closed.` : r.error, r.ok ? undefined : { tone: 'warning' });
                setAsk(null);
              }}
            >
              Close book
            </Button>
          </>
        }
      >
        <div className="acb-modal">
          <p className="acb-modal__text">A closed book is read-only: it keeps its journals and takes no new ones.</p>
          {open.length > 0 && (
            <Callout tone="warning" title="Open deals remain">
              {open.map((t) => `${t.name} (${t.usage.deals} deals)`).join(', ')}. Move or close them first.
            </Callout>
          )}
          <SelectField label="Reason" required options={CLOSE_REASONS.map((c) => ({ value: c, label: reasonText(c) }))} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </Modal>
    </>
  );
  return {
    dialogs,
    suspend: (book) => setAsk({ type: 'suspend', book }),
    close: (book) => (setReason(CLOSE_REASONS[0]), setAsk({ type: 'close', book })),
    activate: (book) => (setBookStatus(book.id, 'Active'), toast(`${book.name} is active again.`)),
  };
}

/* ---------- list ---------- */
export function AccBooksList() {
  const { books } = useAccounting();
  useTradingBooks();
  const navigate = useNavigate();
  const status = useBookStatusActions();
  const [q, setQ] = useState('');
  const [cls, setCls] = useState(ALL);
  const [std, setStd] = useState(ALL);
  const [st, setSt] = useState(ALL);

  const shownStatus = (b) => (b.approval === 'Pending approval' ? 'Pending approval' : b.status);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return books.filter(
      (b) =>
        (cls === ALL || b.classification === cls) &&
        (std === ALL || b.gaap === std) &&
        (st === ALL || shownStatus(b) === st) &&
        (!t || [b.id, b.name, b.description, ...linkedTradingBooks(b.id).map((x) => x.name)].some((x) => x?.toLowerCase().includes(t)))
    );
  }, [books, q, cls, std, st]);
  const count = (fn) => books.filter(fn).length;

  const columns = [
    {
      key: 'name',
      header: 'Book name',
      width: '24%',
      sortable: true,
      render: (b) => <b>{b.name}</b>,
    },
    {
      key: 'classification',
      header: 'Classification',
      width: '19%',
      sortable: true,
    },
    { key: 'gaap', header: 'Accounting standard', width: '19%', sortable: true },
    { key: 'journals', header: 'Journals', width: '16%', sortable: true, sortValue: (b) => journalsOf(b.id), render: (b) => <span className="num">{journalsOf(b.id).toLocaleString('en-US')}</span> },
    { key: 'status', header: 'Status', width: '18%', sortable: true, sortValue: shownStatus, render: (b) => <BookStatus b={b} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (b) => (
        <span onClick={(x) => x.stopPropagation()}>
          <Menu
            label={`Actions for ${b.name}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View', icon: Eye, onClick: () => navigate(bookPath(b.id)) },
              { label: 'Edit', icon: Pencil, disabled: b.status === 'Closed' || b.pending?.type === 'edit', disabledReason: b.status === 'Closed' ? 'The book is closed' : 'A change is waiting for approval', onClick: () => navigate(bookEditPath(b.id)) },
              b.status === 'Suspended'
                ? { label: 'Make active', icon: Play, divider: true, onClick: () => status.activate(b) }
                : { label: 'Suspend', icon: Ban, divider: true, disabled: b.status !== 'Active', disabledReason: 'Only an active book can be suspended', onClick: () => status.suspend(b) },
              { label: 'Close book', icon: Lock, danger: true, disabled: b.status === 'Closed', disabledReason: 'Already closed', onClick: () => status.close(b) },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="ace-page">
      <PageHeader title="Accounting books" subtitle={INTRO} />
      <FactCards
        facts={[
          { label: 'Active', value: count((b) => b.status === 'Active' && b.approval !== 'Pending approval'), icon: CheckCircle2, tone: 'green' },
          { label: 'Pending approval', value: count((b) => b.approval === 'Pending approval'), icon: Clock, tone: 'amber' },
          { label: 'Suspended', value: count((b) => b.status === 'Suspended'), icon: Ban, tone: 'purple' },
          { label: 'Closed', value: count((b) => b.status === 'Closed'), icon: Lock, tone: 'blue' },
        ]}
      />
      <Panel title="All accounting books" count={books.length}>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search book, description or trading book…"
          filters={[
            { key: 'cls', label: 'Classification', allLabel: 'All', value: cls, options: classifications(), onChange: setCls },
            { key: 'std', label: 'Accounting standard', allLabel: 'All', value: std, options: ACC_STANDARDS(), onChange: setStd },
            { key: 'st', label: 'Status', allLabel: 'All', value: st, options: ['Active', 'Pending approval', 'Suspended', 'Closed'], onChange: setSt },
          ]}
          actions={
            <Button block={false} className="btn--sm" onClick={() => navigate(BOOK_NEW)}>
              <Plus size={15} /> New book
            </Button>
          }
        />
        <DataTable
          columns={columns}
          rows={rows}
          compact
          pageSize={20}
          onRowClick={(b) => navigate(bookPath(b.id))}
          rowClass={(b) => (b.status === 'Closed' ? 'row-muted' : undefined)}
          empty={<EmptyState icon={books.length ? SearchX : BookCopy} title={books.length ? 'No books match' : 'No accounting books yet'} description={books.length ? 'Try a different search or clear the filters.' : undefined} />}
        />
      </Panel>
      {status.dialogs}
    </div>
  );
}

/* ---------- the book's fields (New, and Edit on the book) ---------- */
const sampleBook = () => ({
  name: 'Derivatives_Trading',
  org: entitiesStore.getAll().find((e) => e.shortName === 'EGORA')?.id ?? entitiesStore.getAll()[0]?.id ?? '',
  description: 'Interest rate swaps held for trading',
  classification: 'Trading',
  gaap: 'IFRS 9',
  currency: 'NGN',
  lotCost: 'FIFO',
  status: 'Active',
});
const bookFormOf = (b) => ({ name: b.name, org: b.org ?? '', description: b.description ?? '', classification: b.classification, gaap: b.gaap, currency: b.currency, lotCost: b.lotCost ?? 'FIFO', status: b.status });
const bookProblems = (v, exceptId) => {
  const e = validateBook(v, exceptId);
  if (exceptId && !v.org) e.org = 'Choose the processing organisation.';
  if (!v.lotCost) e.lotCost = 'Choose the lot cost method.';
  return e;
};

function BookFields({ v, put, errors, id }) {
  const orgs = entitiesStore.getAll().map((e) => ({ value: e.id, label: orgLabel(e.id) }));
  return (
    <>
      <FormSection title="The book" stacked>
        <TextField label="Name" required value={v.name} onChange={(e) => put({ name: e.target.value })} error={errors.name} />
        {/* New accounting book (22 Dec 2026): no ID (given on save) and no processing organisation; Edit keeps both */}
        {id && (
          <>
            <SelectField label="Processing organisation" required options={orgs} value={v.org} onChange={(e) => put({ org: e.target.value })} error={errors.org} />
            <TextField label="ID" value={id} disabled onChange={() => {}} />
          </>
        )}
        <SelectField
          label="Classification"
          required
          options={classifications().map((c) => ({ value: c, label: c, hint: CLASS_LOOK[c]?.hint }))}
          value={v.classification}
          onChange={(e) => put({ classification: e.target.value })}
          error={errors.classification}
        />
        <div className="form-section__full">
          <TextAreaField label="Description" rows={2} value={v.description} onChange={(e) => put({ description: e.target.value })} error={errors.description} />
        </div>
      </FormSection>
      <FormSection title="Measurement" stacked>
        <SelectField label="Accounting standard" required options={opts(ACC_STANDARDS())} value={v.gaap} onChange={(e) => put({ gaap: e.target.value })} error={errors.gaap} />
        <SelectField label="Functional currency" required options={CURRENCIES.map((c) => ({ value: c, label: ccyLabel(c) }))} value={v.currency} onChange={(e) => put({ currency: e.target.value })} error={errors.currency} />
        <div>
          <SelectField label="Lot cost method" required options={LOT_COST_METHODS.map((m) => ({ value: m, label: lotCostText(m) }))} value={v.lotCost} onChange={(e) => put({ lotCost: e.target.value })} error={errors.lotCost} />
          <p className="ace-hint">Decides which purchase a sale is matched to.</p>
        </div>
      </FormSection>
    </>
  );
}

export function AccBookNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { wide, toggle } = useWideLayout();
  const [v, setV] = useState(sampleBook);
  const [tried, setTried] = useState(false);
  const problems = bookProblems(v);
  const errors = tried ? problems : {};
  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(problems).length) return;
    const id = createBook(v);
    toast(`${v.name.trim()} saved and sent for approval.`);
    navigate(bookPath(id));
  };
  return (
    <div className={`ace-page prd-form${wide ? ' country-page--wide' : ''}`}>
      <PageHeader backTo={LIST} title="New accounting book" actions={toggle} />
      <SetupLayout
        plain
        wide={wide}
        areas={[{ id: 'book', label: 'Book' }]}
        area="book"
        onArea={() => {}}
        progress={{ overall: { done: 0, total: 0 } }}
        onSubmit={submit}
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => navigate(LIST)}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Save
            </Button>
          </>
        }
      >
        <BookFields v={v} put={(p) => setV((x) => ({ ...x, ...p }))} errors={errors} />
      </SetupLayout>
    </div>
  );
}

/* ---------- the book: list left, the book right ---------- */
const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'trading', label: 'Trading books' },
  { value: 'events', label: 'How events post' },
  { value: 'rules', label: 'Posting rules' },
];

export function AccBookViewPage() {
  const { id } = useParams();
  const { books } = useAccounting();
  useTradingBooks();
  useAccEvents();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = useBookStatusActions();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('overview');
  const [editing, setEditing] = useState(null); // the form values while editing
  const [tried, setTried] = useState(false);
  const book = books.find((b) => b.id === id);

  // ?edit=1 opens the book with its Overview as the form; ?close=1 asks to close it
  useEffect(() => {
    setEditing(null);
    setTab('overview');
    if (book && params.get('edit') === '1') setEditing(bookFormOf(book));
    if (book && params.get('close') === '1') status.close(book);
    if (params.get('edit') || params.get('close')) setParams({}, { replace: true });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return books.filter((b) => !t || `${b.id} ${b.name} ${b.description}`.toLowerCase().includes(t));
  }, [books, q]);

  if (!book)
    return (
      <div className="ace-page">
        <PageHeader backTo={LIST} title="Accounting book not found" />
        <EmptyState icon={SearchX} title="No such accounting book" description={`There is no accounting book ${id}.`} />
      </div>
    );

  const links = linkedTradingBooks(book.id);
  const closed = book.status === 'Closed';
  const problems = editing ? bookProblems(editing, book.id) : {};
  const saveEdit = () => {
    setTried(true);
    if (Object.keys(problems).length) return;
    const r = updateBook(book.id, editing);
    if (!r.ok) {
      toast(r.error);
      return setEditing(null);
    }
    toast('Changes sent for approval.');
    setEditing(null);
  };
  const startEdit = () => {
    setTried(false);
    setTab('overview');
    setEditing(bookFormOf(book));
  };

  return (
    <div className="ace-page acb-view">
      <PageHeader
        backTo={LIST}
        title={
          <span className="ace-drawer__title">
            {book.name}
            <BookStatus b={book} />
          </span>
        }
        subtitle={book.description ? `${book.id} · ${book.description}` : book.id}
        actions={
          !editing && (
            <span className="acb-actions">
              {book.status === 'Suspended' ? (
                <Button variant="outline" block={false} className="acb-btn" onClick={() => status.activate(book)}>
                  Make active
                </Button>
              ) : (
                <Button variant="outline" block={false} className="acb-btn" disabled={book.status !== 'Active'} onClick={() => status.suspend(book)}>
                  Suspend
                </Button>
              )}
              <Button variant="outline" block={false} className="acb-btn" disabled={closed} onClick={() => status.close(book)}>
                Close book
              </Button>
              <Button block={false} className="acb-btn acb-btn--primary" disabled={closed || book.pending?.type === 'edit'} title={book.pending?.type === 'edit' ? 'A change is waiting for approval.' : undefined} onClick={startEdit}>
                Edit
              </Button>
            </span>
          )
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Accounting books">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search books…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((b) => {
              const current = b.id === book.id;
              return (
                <li key={b.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(bookPath(b.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{b.name}</span>
                    </span>
                    <span className="picker__subtitle">
                      {b.id} · {b.gaap} · {b.classification}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No books match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main acb-main" key={book.id}>
          <FactCards
            facts={[
              { label: 'Classification', value: book.classification, icon: Layers, tone: 'purple' },
              { label: 'Accounting standard', value: book.gaap, icon: Scale, tone: 'blue' },
              { label: 'Trading books linked', value: links.length, icon: Link2, tone: 'green' },
              { label: 'Journals', value: journalsOf(book.id).toLocaleString('en-US'), icon: NotebookPen, tone: 'amber' },
            ]}
          />
          {book.pending?.type === 'edit' && (
            <Callout tone="warning" title="Changes waiting for approval">
              {book.pending.changes.map((c) => `${c.field}: ${c.before} → ${c.after}`).join(' · ')}
            </Callout>
          )}
          {/* the small boxed tabs, as on the Trading book view (22 Dec 2026) */}
          <Panel className="deal-tabs deal-tabs--fit">
            <Tabs label="Accounting book" tabs={TABS.map((t) => (t.value === 'trading' ? { ...t, count: links.length } : t))} value={tab} onChange={(t) => !editing && setTab(t)} />
          </Panel>

          {tab === 'overview' &&
            (editing ? (
              <form
                className="acb-edit form-layout"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveEdit();
                }}
              >
                <BookFields v={editing} put={(p) => setEditing((x) => ({ ...x, ...p }))} errors={tried ? problems : {}} id={book.id} />
                <div className="acb-edit__foot">
                  <Button type="button" variant="outline" block={false} onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" block={false}>
                    Save changes
                  </Button>
                </div>
              </form>
            ) : (
              // boxed facts, four a row (22 Dec 2026), as on the Trading book; no processing organisation
              <DetailSection
                title="Overview"
                fields={[
                  ['ID', book.id],
                  ['Name', book.name],
                  ['Classification', book.classification],
                  ['Measurement', CLASS_LOOK[book.classification]?.measurement ?? '—'],
                  ['Accounting standard', book.gaap],
                  ['Functional currency', book.currency],
                  ['Lot cost method', lotCostText(book.lotCost)],
                  ['Created', `${dateTime(book.createdAt)} · ${book.createdBy}`],
                  ['Description', book.description || '—', { wide: true }],
                ]}
              />
            ))}

          {tab === 'trading' && <TradingBooksTab book={book} links={links} />}
          {tab === 'events' && <EventsTab book={book} />}
          {tab === 'rules' && <RulesTab book={book} links={links} />}
        </div>
      </div>

      {status.dialogs}
    </div>
  );
}

/* ---------- Trading books ---------- */
// read only (22 Dec 2026): links are made from the trading book, not here
function TradingBooksTab({ book, links }) {
  const all = useTradingBooks();
  const waitingLinks = (book.pendingLinks ?? []).filter((l) => l.type === 'link').map((l) => all.find((t) => t.id === l.tradingBookId)).filter(Boolean);
  const rows = [...links, ...waitingLinks.filter((t) => !links.some((x) => x.id === t.id))];
  const others = (t) => accountingBooksOf(t.id).filter((b) => b.id !== book.id).map((b) => b.name);
  return (
    <section className="ace-dw__block">
      <h3 className="acb-block-head">Trading books linked to this book</h3>
      {rows.length ? (
        <table className="ace-dw__table">
          <thead>
            <tr>
              <th>S/N</th>
              <th>Trading book</th>
              <th>Product</th>
              <th className="acb-r">Open deals</th>
              <th>Other accounting books</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => {
              const pend = pendingLinkOf(book.id, t.id);
              return (
                <tr key={t.id}>
                  <td>{i + 1}</td>
                  <td>
                    <span className="ace-name">
                      <b>{t.name}</b>
                      <small>{t.id}</small>
                    </span>
                  </td>
                  <td>{ruleProductsOf(t).join(', ') || t.products.join(', ')}</td>
                  <td className="acb-r num">{(t.usage?.deals ?? 0).toLocaleString('en-US')}</td>
                  <td>{others(t).join(', ') || '—'}</td>
                  <td>{pend ? <StatusPill tone="amber" label={pend.type === 'link' ? 'Link pending approval' : 'Unlink pending approval'} /> : <StatusPill tone="green" label="Linked" />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <EmptyState icon={Link2} title="No trading book is linked yet" description="Nothing posts to this book until a trading book links to it." />
      )}
    </section>
  );
}

/* ---------- How events post: the book's classification decides ---------- */
function EventsTab({ book }) {
  const { events } = useAccEvents();
  const live = events.filter((e) => e.status === 'Active');
  return (
    <section className="ace-dw__block">
      <table className="ace-dw__table">
        <thead>
          <tr>
            <th>S/N</th>
            <th>Event</th>
            <th>In this book</th>
            <th>Where the amount goes</th>
          </tr>
        </thead>
        <tbody>
          {live.map((e, i) => {
            const t = e.treatment[book.classification];
            return (
              <tr key={e.key}>
                <td>{i + 1}</td>
                <td>
                  <b>{e.name}</b>
                </td>
                <td>{t?.posted ? <StatusPill tone="green" label="Posted" /> : <StatusPill tone="slate" label="Not posted" />}</td>
                <td>{t?.where || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/* ---------- Posting rules: the rule the engine uses for each product and event, gaps first to fix ---------- */
function RulesTab({ book, links }) {
  const { events } = useAccEvents();
  const navigate = useNavigate();
  const products = [...new Set(links.flatMap(ruleProductsOf))];
  if (!products.length) return <EmptyState icon={Link2} title="No products yet" description="Link a trading book: its products decide which rules this book uses." />;
  const rows = products.flatMap((p) =>
    events
      .filter((e) => e.status === 'Active')
      .map((e) => {
        const posted = e.treatment[book.classification]?.posted;
        return { p, e, posted, rule: posted ? ruleForBook(e.key, p, book.id) : null };
      })
  );
  return (
    <section className="ace-dw__block">
      <table className="ace-dw__table acb-rules">
        <thead>
          <tr>
            <th>S/N</th>
            <th>Product</th>
            <th>Event</th>
            <th>Rule</th>
            <th>Rule applies to</th>
            <th>Result</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map(({ p, e, posted, rule }, i) => (
            <tr key={`${p}-${e.key}`}>
              <td>{i + 1}</td>
              <td>{p}</td>
              <td>{e.name}</td>
              <td>{rule ? <Link className="acb-link" to={rulePath(rule.id)}>{rule.id}</Link> : '—'}</td>
              <td>{rule ? (rule.books === 'all' ? 'All accounting books' : (findBook(rule.books)?.name ?? rule.books)) : '—'}</td>
              <td>{!posted ? <StatusPill tone="slate" label="Not applicable" /> : rule ? <StatusPill tone="green" label="Rule found" /> : <StatusPill tone="red" label="No rule" />}</td>
              <td className="acb-r">
                {posted && !rule && (
                  <Button
                    type="button"
                    variant="outline"
                    block={false}
                    className="ace-add"
                    onClick={() => navigate(`${RULE_NEW_PATH}?event=${encodeURIComponent(e.key)}&product=${encodeURIComponent(p)}&book=${book.id}&back=${encodeURIComponent(bookPath(book.id))}`)}
                  >
                    Create rule
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
