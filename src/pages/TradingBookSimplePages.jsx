import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BookOpen, Box, CalendarRange, Eye, Link2, LineChart, Lock, MoreVertical, Pencil, Plus, SearchX, Users, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import DetailSection from '../components/DetailSection.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FactCards from '../components/FactCard.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import SearchField from '../components/SearchField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import FormSection from '../components/FormSection.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SetupLayout from '../components/SetupLayout.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import { bookStatus, booksStore, canApproveBook, findBook, isBookNameTaken, useTradingBooks } from '../data/tradingBooks.js';
import { useTeams } from '../data/teams.js';
import { eligibility, getAccounting, requestLink, useAccounting } from '../data/accounting.js';
import {
  TB_BASE, TB_PRODUCTS, bookFor, curveOf, curveRecord, defaultDiscount, defaultSecond, deskName, deskOf, discountCurvesFor, discountOf, fairValueText, orgOptions, pendingLinksOf, productInfo,
  productOf, secondCurvesFor, secondOf, tbAccountingBooks, tbPath,
} from '../data/tradingBookSetup.js';
import './Posting.css';
import './PostingOverview.css';
import './CountryPages.css';
import './AccEvents.css';
import './PostingEventLog.css';
import './PostingJnl.css';
import './TradingBookPages.css';

/* Configuration › Trading books, simpler (22 Dec 2026, from the user's screenshots): the list (⋯ View · Edit · Link
   accounting book · Close trading book), the record list-left / record-right with five cards, then Overview (boxed
   facts, 4 + 4), Accounting books and Yield curves one under the other (no tabs since 22 Dec), and the create / edit
   form whose base currency decides the discount curves offered and which links accounting books too. */

const CURRENCIES = ['NGN', 'USD', 'EUR', 'GBP'];
const Two = ({ top, sub, bold }) => (
  <span className="pjn-two">
    {bold ? <b>{top}</b> : <span>{top}</span>}
    {sub && <small>{sub}</small>}
  </span>
);
const BookCell = ({ b }) => (b ? <Two top={b.name} sub={b.classification} /> : <span className="muted">—</span>);
const TbStatus = ({ b }) => <StatusPill status={bookStatus(b)} />;
const canLink = (b) => b.status === 'Active';
const canClose = (b) => (b.status === 'Active' || b.status === 'Inactive') && b.approval !== 'Pending approval';

/* ---------- the actions shared by the list and the record ---------- */
function useTbActions() {
  const navigate = useNavigate();
  const [linking, setLinking] = useState(null);
  const [closing, setClosing] = useState(null);
  const items = (b, { view = true } = {}) =>
    [
      view && { label: 'View', icon: Eye, onClick: () => navigate(tbPath(b.id)) },
      { label: 'Edit', icon: Pencil, onClick: () => navigate(`${tbPath(b.id)}/edit`) },
      canLink(b) && { label: 'Link accounting book', icon: Link2, onClick: () => setLinking(b.id) },
      canClose(b) && { label: 'Close trading book', icon: Lock, danger: true, onClick: () => setClosing(b.id) },
    ].filter(Boolean);
  const dialogs = (
    <>
      <LinkDialog id={linking} onClose={() => setLinking(null)} />
      <CloseDialog id={closing} onClose={() => setClosing(null)} />
    </>
  );
  return { items, dialogs, setLinking, setClosing };
}

// each accounting standard has its own chip colour (22 Dec 2026)
const STD_TONE = { 'IFRS 9': 'purple', 'US GAAP': 'blue', 'Local GAAP': 'green', 'IAS 39': 'amber' };
const StdChip = ({ gaap }) => <span className={`pill pill--${STD_TONE[gaap] ?? 'slate'} tbs-std`}>{gaap}</span>;
// the accounting books a trading book has, linked or waiting for approval: [{ book, waiting }]
const linksOf = (b) => [...tbAccountingBooks(b).map((x) => ({ book: x, waiting: false })), ...pendingLinksOf(b).map((x) => ({ book: x, waiting: true }))];
const accBook = (id) => getAccounting().books.find((x) => x.id === id);

/* Link an accounting book: one book per accounting standard. On a saved trading book (`id`) the link waits for
   approval; on a new one (`draft` = { name, productCategory, picked: [accounting book ids] }) `onPick` keeps the
   choice in the form and the link is sent for approval when the trading book is created. */
function LinkDialog({ id, draft, onClose, onPick }) {
  const toast = useToast();
  const acc = useAccounting();
  const b = id ? findBook(id) : draft;
  const linked = useMemo(() => (!b ? [] : id ? linksOf(b) : (b.picked ?? []).map(accBook).filter(Boolean).map((x) => ({ book: x, waiting: false }))), [b, id, acc]); // eslint-disable-line react-hooks/exhaustive-deps
  const options = useMemo(() => {
    if (!b) return [];
    // standards already covered (linked or waiting) are left out; the amber note above the list names those books
    const taken = new Set(linked.map((l) => l.book.gaap));
    return acc.books
      .filter((x) => x.status === 'Active' && x.approval === 'Approved' && !taken.has(x.gaap))
      .map((x) => ({ book: x, why: eligibility(x, b) }))
      .sort((p, q) => Boolean(p.why) - Boolean(q.why));
  }, [b, acc, linked]);
  const first = options.find((o) => !o.why)?.book.id ?? '';
  const [pick, setPick] = useState('');
  const chosen = pick && options.some((o) => o.book.id === pick && !o.why) ? pick : first;
  const close = () => (setPick(''), onClose());
  const send = () => {
    if (!id) return onPick(chosen), close();
    const r = requestLink(chosen, b.id, 'link');
    if (r?.error) return toast(r.error, { tone: 'warning' });
    toast(`Linking ${accBook(chosen)?.name} to ${b.name} was sent for approval`);
    close();
  };
  return (
    <Modal
      open={Boolean(b)}
      onClose={close}
      icon={Link2}
      title={b ? `Link an accounting book to ${b.name || 'the trading book'}` : ''}
      description="Deals in this trading book will post to the book you pick. Only one book per accounting standard is allowed."
      size="md"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button block={false} disabled={!chosen} onClick={send}>
            {id ? 'Send for approval' : 'Link'}
          </Button>
        </>
      }
    >
      {linked.length > 0 && (
        <div className="tbs-has">
          <Callout tone="warning">
            Already linked: {linked.map((l) => `${l.book.name} (${l.book.gaap}${l.waiting ? ', waiting for approval' : ''})`).join(', ')}. Pick a book with another standard.
          </Callout>
        </div>
      )}
      <div className="tbs-pick" role="radiogroup" aria-label="Accounting book">
        {options.map(({ book: x, why }) => (
          <label key={x.id} className={`tbs-pick__opt${chosen === x.id ? ' is-on' : ''}${why ? ' is-off' : ''}`}>
            <input type="radio" name="tbs-link" disabled={Boolean(why)} checked={chosen === x.id} onChange={() => setPick(x.id)} />
            <span className="pjn-two">
              <b>{x.name}</b>
              <small>
                {x.classification}
                {why ? ` · ${why}` : ''}
              </small>
            </span>
            <StdChip gaap={x.gaap} />
          </label>
        ))}
        {options.length === 0 && <p className="muted">Every accounting standard already has a book.</p>}
      </div>
    </Modal>
  );
}

// Close a trading book: say why
function CloseDialog({ id, onClose }) {
  const toast = useToast();
  const b = id ? findBook(id) : null;
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const close = () => (setReason(''), setErr(''), onClose());
  const go = () => {
    if (!reason.trim()) return setErr('Say why the trading book is closed.');
    booksStore.close(b.id, reason.trim());
    toast(`${b.name} closed`);
    close();
  };
  return (
    <Modal
      open={Boolean(b)}
      onClose={close}
      icon={Lock}
      tone="danger"
      title={b ? `Close ${b.name}?` : ''}
      description={b ? `No new deals can be booked in it. Its ${b.usage?.deals ?? 0} open deal${b.usage?.deals === 1 ? '' : 's'} stay where they are.` : ''}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button variant="danger" block={false} onClick={go}>
            Close trading book
          </Button>
        </>
      }
    >
      <TextAreaField label="Reason" required rows={3} value={reason} onChange={(e) => (setReason(e.target.value), setErr(''))} error={err} />
    </Modal>
  );
}

/* ---------- the list ---------- */
export function TbListPage() {
  const navigate = useNavigate();
  const books = useTradingBooks();
  useAccounting();
  useTeams();
  const { items, dialogs } = useTbActions();
  const [q, setQ] = useState('');
  const [product, setProduct] = useState(ALL);
  const [desk, setDesk] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const desks = [...new Set(books.map(deskName))].sort();
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return books.filter(
      (b) =>
        (product === ALL || productOf(b) === product) &&
        (desk === ALL || deskName(b) === desk) &&
        (status === ALL || bookStatus(b) === status) &&
        (!t || [b.id, b.name, deskName(b), productOf(b)].some((x) => x.toLowerCase().includes(t)))
    );
  }, [books, q, product, desk, status]);
  const orphans = books.filter((b) => b.status === 'Active' && tbAccountingBooks(b).length === 0);

  const columns = [
    { key: 'name', header: 'Trading book', sortable: true, render: (b) => <Two bold top={b.name} sub={`${b.id} · ${deskName(b)}`} /> },
    { key: 'product', header: 'Product', sortable: true, sortValue: productOf, render: productOf },
    {
      key: 'curves',
      header: 'Yield curves',
      render: (b) => <Two top={discountOf(b) || '—'} sub={secondOf(b) || ''} />,
    },
    {
      key: 'ifrs',
      header: 'IFRS 9 book',
      render: (b) => {
        const x = bookFor(b, 'IFRS 9');
        return x ? <BookCell b={x} /> : tbAccountingBooks(b).length ? <span className="muted">—</span> : <StatusPill tone="red" label="No book" />;
      },
    },
    { key: 'deals', header: 'Open deals', align: 'center', sortable: true, sortValue: (b) => b.usage?.deals ?? 0, render: (b) => b.usage?.deals ?? 0 },
    { key: 'status', header: 'Status', sortable: true, sortValue: bookStatus, render: (b) => <TbStatus b={b} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (b) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${b.name}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={items(b)} />
        </span>
      ),
    },
  ];

  return (
    <div className="pst-page pso-page pjn-page">
      <PageHeader
        title="Trading books"
        subtitle="A trading book is where a desk keeps its deals. It names the product, which picks the posting rules, and the yield curve, which gives the fair value."
        actions={
          <Button block={false} onClick={() => navigate(`${TB_BASE}/new`)}>
            <Plus size={15} /> New trading book
          </Button>
        }
      />
      {orphans.length > 0 && (
        <Callout tone="danger" title={`${orphans.length} trading book${orphans.length === 1 ? ' has' : 's have'} no accounting book: ${orphans.map((b) => b.name).join(', ')}.`}>
          Events for {orphans.length === 1 ? 'it' : 'them'} cannot post and go to Exceptions (BK-08). Use Link accounting book in the ⋯ menu.
        </Callout>
      )}
      <Panel title="All trading books" count={rows.length} className="pso-latest">
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search trading book, desk, product"
          filters={[
            { key: 'product', label: 'Product', allLabel: 'All', value: product, options: TB_PRODUCTS.map((p) => p.value), onChange: setProduct },
            { key: 'desk', label: 'Desk', allLabel: 'All', value: desk, options: desks, onChange: setDesk },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: ['Active', 'Pending approval', 'Draft', 'Inactive', 'Closed'], onChange: setStatus },
          ]}
        />
        <DataTable columns={columns} rows={rows} pageSize={10} onRowClick={(b) => navigate(tbPath(b.id))} empty={<EmptyState icon={SearchX} title="No trading books match" description="Try a different search or clear the filters." />} />
      </Panel>
      {dialogs}
    </div>
  );
}

/* ---------- the record: trading books on the left, the book on the right ---------- */
export function TbViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const books = useTradingBooks();
  useAccounting();
  useTeams();
  const { items, dialogs, setLinking, setClosing } = useTbActions();
  const [q, setQ] = useState('');
  const b = books.find((x) => x.id === id);
  const list = books.filter((x) => !q.trim() || `${x.id} ${x.name}`.toLowerCase().includes(q.trim().toLowerCase()));

  if (!b)
    return (
      <div className="pst-page">
        <PageHeader backTo={TB_BASE} title="Trading book not found" />
        <Panel>
          <EmptyState icon={SearchX} title="Trading book not found" description="Go back to Trading books to pick another." />
        </Panel>
      </div>
    );

  const accBooks = tbAccountingBooks(b);
  const waiting = pendingLinksOf(b);
  const disc = discountOf(b);
  const second = secondOf(b);
  const accRows = [...accBooks.map((x) => ({ ...x, linkStatus: x.status })), ...waiting.map((x) => ({ ...x, linkStatus: 'Pending approval' }))];
  const curveRows = [
    disc && { id: disc, code: disc, use: 'Discount curve' },
    second && { id: second, code: second, use: 'Second curve' },
  ].filter(Boolean);

  return (
    <div className="pst-page pse-view">
      <PageHeader
        backTo={TB_BASE}
        title={
          <span className="ace-drawer__title">
            {b.name}
            <TbStatus b={b} />
          </span>
        }
        subtitle={`${b.id} · ${deskName(b)}`}
        actions={
          <>
            {canClose(b) && (
              <Button variant="neutral" block={false} onClick={() => setClosing(b.id)}>
                Close trading book
              </Button>
            )}
            {canLink(b) && (
              <Button variant="neutral" block={false} onClick={() => setLinking(b.id)}>
                Link accounting book
              </Button>
            )}
            <Button block={false} onClick={() => navigate(`${tbPath(b.id)}/edit`)}>
              <Pencil size={14} /> Edit
            </Button>
          </>
        }
      />
      <div className="country-split">
        <aside className="country-mini" aria-label="Trading books">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search trading books…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => {
              const current = x.id === b.id;
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(tbPath(x.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{x.name}</span>
                    </span>
                    <span className="picker__subtitle">
                      {x.id} · {productOf(x)}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No trading books match “{q}”.</li>}
          </ul>
        </aside>
        <div className="country-main pse-main tbs-main" key={b.id}>
          {canApproveBook(b) && (
            <Callout
              tone="warning"
              title={`${b.pending?.type === 'create' ? 'New trading book' : 'Changes'} waiting for your approval · raised by ${b.pending?.by}`}
              actions={
                <Button block={false} className="btn--sm" onClick={() => (booksStore.approve(b.id), toast(`${b.name} approved`))}>
                  Approve
                </Button>
              }
            />
          )}
          <FactCards
            facts={[
              { label: 'Product', value: productOf(b), icon: Box, tone: 'purple' },
              { label: 'Desk', value: deskName(b), icon: Users, tone: 'blue' },
              { label: 'Open deals', value: b.usage?.deals ?? 0, icon: CalendarRange, tone: 'green' },
              { label: 'Accounting books', value: accBooks.length, icon: BookOpen, tone: 'amber' },
              { label: 'Discount curve', value: disc || '—', icon: LineChart, tone: 'purple' },
            ]}
          />
          {/* no tabs (22 Dec 2026): Overview, then Accounting books, then Yield curves, one under the other */}
          <DetailSection
            title="Overview"
            fields={[
              ['ID', b.id],
              ['Name', b.name],
              ['Desk', deskName(b)],
              ['Product', productOf(b)],
              ['Base currency', b.baseCurrency],
              ['Discount curve', disc || 'None'],
              // no processing organisation on the view (22 Dec 2026); Second curve takes two boxes so the rows stay even
              ['Second curve', second || 'None', { span: 2 }],
              b.status === 'Closed' && ['Why it was closed', b.closedReason || '—', { wide: true }],
            ].filter(Boolean)}
          />
          <Panel title="Accounting books" count={accRows.length} className="pso-latest">
            <DataTable
              rows={accRows}
              pageSize={10}
              onRowClick={(x) => navigate(`/configuration/accounting/books/${x.id}`)}
              columns={[
                { key: 'name', header: 'Accounting book', sortable: true, render: (x) => <Two bold top={x.name} sub={x.id} /> },
                { key: 'gaap', header: 'Accounting standard', sortable: true, render: (x) => <StdChip gaap={x.gaap} /> },
                { key: 'classification', header: 'Classification', sortable: true },
                { key: 'fv', header: 'Fair value change', render: (x) => fairValueText(x.classification) },
                { key: 'linkStatus', header: 'Status', sortable: true, render: (x) => <StatusPill status={x.linkStatus} /> },
              ]}
              empty={<EmptyState icon={BookOpen} title="No accounting book yet" description="Use Link accounting book to choose where its deals post." />}
            />
          </Panel>
          <Panel title="Yield curves" count={curveRows.length} className="pso-latest">
            <DataTable
              rows={curveRows}
              pageSize={10}
              columns={[
                { key: 'code', header: 'Curve', render: (r) => <Two bold top={r.code} sub={curveOf(r.code)?.desc} /> },
                { key: 'use', header: 'Used as' },
                { key: 'ccy', header: 'Currency', render: (r) => curveOf(r.code)?.currency ?? '—' },
                { key: 'purpose', header: 'Purpose', render: (r) => curveOf(r.code)?.purpose ?? '—' },
                { key: 'status', header: 'Status', render: (r) => <StatusPill status={curveRecord(r.code)?.status ?? 'Unknown'} /> },
              ]}
              empty={<EmptyState icon={LineChart} title="No yield curve" description="Edit the trading book to choose its discount curve." />}
            />
          </Panel>
        </div>
      </div>
      {dialogs}
    </div>
  );
}

/* ---------- New / Edit trading book ---------- */
const startFor = (b) =>
  b
    ? { name: b.name, org: b.legalEntityId, desk: deskOf(b)?.id ?? '', product: productOf(b), ccy: b.baseCurrency, discount: discountOf(b), second: secondOf(b) ?? '' }
    : { name: 'Corporate Bonds', org: orgOptions()[0]?.value ?? '', desk: 'TEAM-001', product: 'Bonds', ccy: 'NGN', discount: defaultDiscount('Bonds', 'NGN'), second: '', acc: firstEligible('Bonds') };
// the accounting books a new trading book could link: Active, approved and eligible for the product
const canPick = (x, product) => x.status === 'Active' && x.approval === 'Approved' && !eligibility(x, { productCategory: productInfo(product)?.category });
// a new trading book opens with one IFRS 9 book picked, like every create form opens filled in
const firstEligible = (product) => [getAccounting().books.find((x) => x.gaap === 'IFRS 9' && canPick(x, product))?.id].filter(Boolean);

export function TbFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { wide, toggle } = useWideLayout();
  useTradingBooks();
  const teams = useTeams();
  const editing = id ? findBook(id) : null;
  const [v, setV] = useState(() => startFor(editing));
  const [tried, setTried] = useState(false);
  const [linking, setLinking] = useState(false);
  useAccounting();
  const put = (p) => setV((x) => ({ ...x, ...p }));
  const discounts = discountCurvesFor(v.ccy);
  const seconds = secondCurvesFor(v.discount);
  const errors = {};
  if (!v.name.trim()) errors.name = 'Enter a name.';
  else if (isBookNameTaken(v.name, editing?.id)) errors.name = 'A trading book with this name already exists.';
  // processing organisation and desk are asked only when editing (22 Dec 2026): a new book takes the first
  // organisation, and its desk comes from Administration › Desks (or its business activity)
  if (editing && !v.org) errors.org = 'Pick the processing organisation.';
  if (editing && !v.desk) errors.desk = 'Pick the desk.';
  if (!v.discount) errors.discount = discounts.length ? 'Pick the discount curve.' : `There is no yield curve for ${v.ccy} yet.`;
  const shown = tried ? errors : {};

  // a new base currency offers its own curves
  const setCcy = (ccy) => put({ ccy, discount: defaultDiscount(v.product, ccy), second: defaultSecond(v.product, ccy) });
  // a picked accounting book that the new product cannot use is dropped
  const setProduct = (product) => put({ product, discount: defaultDiscount(product, v.ccy) || v.discount, second: product === 'FX' ? defaultSecond(product, v.ccy) : v.second, acc: (v.acc ?? []).filter((a) => canPick(accBook(a) ?? {}, product)) });
  // the accounting books shown under the form: linked and waiting on a saved trading book, picked on a new one
  const accLinks = editing ? linksOf(editing) : (v.acc ?? []).map(accBook).filter(Boolean).map((x) => ({ book: x, waiting: false }));

  // Save keeps a new trading book as a Draft; Submit sends it for approval (editing: Save sends it for approval)
  const save = (e, { draft = false } = {}) => {
    e?.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    const p = productInfo(v.product);
    const data = {
      name: v.name.trim(),
      legalEntityId: v.org,
      ...(editing ? { desk: v.desk } : {}),
      product: v.product,
      productCategory: p.category,
      businessActivity: p.activity,
      products: editing && productOf(editing) === v.product ? editing.products : p.items,
      baseCurrency: v.ccy,
      discountCurve: v.discount,
      secondCurve: v.second,
    };
    if (editing) {
      booksStore.update(editing.id, data);
      toast(`${data.name} saved and sent for approval`);
      navigate(tbPath(editing.id));
    } else {
      const rec = booksStore.create({
        ...data,
        parentId: '',
        financialStandard: 'IFRS',
        accountingCategory: 'AC',
        traders: [],
        profitSharingType: 'Amount',
        profitSharingAmount: 0,
        effectiveDate: new Date().toISOString().slice(0, 10),
        timeZone: 'Africa/Lagos',
        eod: '23:59',
        holidays: ['NGLA'],
        description: '',
        attributes: [],
        ledgerBookId: '',
      }, { draft });
      // the picked accounting books are linked once the trading book exists; each link waits for approval too
      (v.acc ?? []).forEach((a) => requestLink(a, rec.id, 'link'));
      toast(draft ? `${rec.name} saved as a draft` : `${rec.name} created and sent for approval`);
      navigate(tbPath(rec.id));
    }
  };

  return (
    <div className="pst-page">
      <PageHeader backTo={editing ? tbPath(editing.id) : TB_BASE} title={editing ? `Edit ${editing.name}` : 'New trading book'} actions={toggle} />
      <SetupLayout
        plain
        wide={wide}
        areas={[{ id: 'tb', label: 'Trading book' }]}
        area="tb"
        onArea={() => {}}
        progress={{ overall: { done: 0, total: 0 } }}
        onSubmit={save}
        actions={
          <>
            <Button type="button" variant="neutral" block={false} onClick={() => navigate(editing ? tbPath(editing.id) : TB_BASE)}>
              Cancel
            </Button>
            {editing ? (
              <Button type="submit" block={false}>
                Save
              </Button>
            ) : (
              <>
                <Button type="button" variant="neutral" block={false} onClick={() => save(null, { draft: true })}>
                  Save
                </Button>
                <Button type="submit" block={false}>
                  Submit
                </Button>
              </>
            )}
          </>
        }
      >
        <FormSection title="The trading book" stacked>
          {/* five fields on a new book: Name takes the whole first row so the rest pair evenly */}
          <div className={editing ? undefined : 'form-section__full'}>
            <TextField label="Name" required value={v.name} onChange={(e) => put({ name: e.target.value })} error={shown.name} />
          </div>
          {editing && (
            <>
              <SelectField label="Processing organisation" required options={orgOptions()} value={v.org} onChange={(e) => put({ org: e.target.value })} error={shown.org} />
              <TextField label="ID" value={editing.id} disabled />
              <SelectField label="Desk" required searchable options={teams.map((t) => ({ value: t.id, label: t.name }))} value={v.desk} onChange={(e) => put({ desk: e.target.value })} error={shown.desk} />
            </>
          )}
          <SelectField label="Product" required options={TB_PRODUCTS.map((p) => ({ value: p.value, label: p.value }))} value={v.product} onChange={(e) => setProduct(e.target.value)} hint="Posting rules are chosen by product." />
          <SelectField label="Base currency" required options={CURRENCIES.map((c) => ({ value: c, label: c }))} value={v.ccy} onChange={(e) => setCcy(e.target.value)} />
          <SelectField
            label="Discount curve"
            required
            options={discounts.map((c) => ({ value: c.code, label: c.code, hint: c.desc }))}
            value={v.discount}
            onChange={(e) => put({ discount: e.target.value })}
            error={shown.discount}
            hint={discounts.length ? "The valuation run values this trading book's deals on this curve." : `No yield curve for ${v.ccy} yet.`}
          />
          <SelectField
            label="Second curve"
            searchable
            options={[{ value: '', label: 'None' }, ...seconds.map((c) => ({ value: c.code, label: c.code, hint: c.desc }))]}
            value={v.second}
            onChange={(e) => put({ second: e.target.value })}
            hint="The foreign currency curve, for FX and cross-currency deals."
          />
        </FormSection>
        {/* accounting books as a small table, Link accounting book at the top right (22 Dec 2026) */}
        <FormSection title="Accounting books" header={false}>
          <div className="form-section__full tbs-acc">
            <div className="form-section__head tbs-acc__head">
              <h2>Accounting books</h2>
              <Button type="button" variant="neutral" block={false} className="btn--sm tbs-acc__add" onClick={() => setLinking(true)}>
                <Plus size={14} /> Link accounting book
              </Button>
            </div>
            <DataTable
              rows={accLinks.map(({ book, waiting }) => ({ ...book, waiting }))}
              pageSize={5}
              compact
              columns={[
                { key: 'name', header: 'Accounting book', render: (x) => <Two bold top={x.name} sub={x.id} /> },
                { key: 'classification', header: 'Classification' },
                { key: 'gaap', header: 'Accounting standard', render: (x) => <StdChip gaap={x.gaap} /> },
                editing && { key: 'status', header: 'Status', render: (x) => <StatusPill status={x.waiting ? 'Pending approval' : 'Active'} /> },
                !editing && {
                  key: 'actions',
                  header: <span className="sr-only">Actions</span>,
                  width: 40,
                  align: 'right',
                  render: (x) => (
                    <Menu label={`Actions for ${x.name}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'Remove', icon: X, danger: true, onClick: () => put({ acc: v.acc.filter((a) => a !== x.id) }) }]} />
                  ),
                },
              ].filter(Boolean)}
              empty={<EmptyState icon={BookOpen} title="No accounting book yet" description="Use Link accounting book to choose where its deals post." />}
            />
          </div>
        </FormSection>
      </SetupLayout>
      {editing ? (
        <LinkDialog id={linking ? editing.id : null} onClose={() => setLinking(false)} />
      ) : (
        <LinkDialog
          draft={linking ? { name: v.name.trim(), productCategory: productInfo(v.product)?.category, picked: v.acc ?? [] } : null}
          onClose={() => setLinking(false)}
          onPick={(a) => put({ acc: [...(v.acc ?? []), a] })}
        />
      )}
    </div>
  );
}
