import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Eye, MoreVertical, Plus, Undo2, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import Callout from '../components/Callout.jsx';
import DataTable from '../components/DataTable.jsx';
import Drawer from '../components/Drawer.jsx';
import EmptyState from '../components/EmptyState.jsx';
import KvTable from '../components/KvTable.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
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
import { useAccounting } from '../data/accounting.js';
import { GL_ACCOUNTS, findAccEvent } from '../data/accEvents.js';
import { useTradingBooks } from '../data/tradingBooks.js';
import { fmtNum } from '../data/posting/reference.js';
import { logPath } from '../data/posting/eventLog.js';
import {
  JNL_STATUSES, JNL_TONE, JOURNALS_PATH, JOURNAL_NEW_PATH, accBookName, accBookOf, balancesOf, blankEntry, canDecide, canReverse, debitsOf, jnlActions, jnlPath, jnlWhen,
  batchOfJnl, batchPath, manualProblems, resultsByTradingBook, sourceSub, sourceTitle, tbDesk, tbName, useJournals,
} from '../data/posting/journals.js';
import { SideSwitch } from './AccPostingRulePages.jsx';
import './Posting.css';
import './PostingOverview.css';
import './AccEvents.css';
import './PostingEventLog.css';
import './PostingJnl.css';

/* Posting › Journals (22 Dec 2026, from the user's screenshots): three tabs (Journals · Balances by accounting book ·
   Results by trading book), a journal opens in a panel sliding in from the right, ⋯ = View or Reverse; New manual
   journal is a plain form with the entries in the dotted workspace. */

const TABS = ['Journals', 'Balances by accounting book', 'Results by trading book'];
const Num = ({ v }) => <span className="pst-num">{fmtNum(v)}</span>;
const Two = ({ top, sub, bold }) => (
  <span className="pjn-two">
    {bold ? <b>{top}</b> : <span>{top}</span>}
    {sub && <small>{sub}</small>}
  </span>
);
const JnlStatus = ({ j }) => <StatusPill tone={JNL_TONE[j.status] ?? 'slate'} label={j.status} />;
const gaapOf = (id) => accBookOf(id)?.gaap ?? '';
const bookSub = (id) => [accBookOf(id)?.classification, gaapOf(id)].filter(Boolean).join(' · ');

/* ---------- the page: tabs, and the journal panel when the address names one ---------- */
export function JnlPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState(TABS[0]);
  const [reversing, setReversing] = useState(null);
  return (
    <div className="pst-page pso-page pjn-page">
      <PageHeader
        title="Journals"
        subtitle="Every journal the engine built, by accounting book and by trading book. A journal is posted once and never edited: a mistake is fixed by a reversal."
        actions={
          <Button block={false} onClick={() => navigate(JOURNAL_NEW_PATH)}>
            <Plus size={15} /> New manual journal
          </Button>
        }
      />
      <Panel className="deal-tabs deal-tabs--fit">
        <Tabs label="Journals" tabs={TABS.map((t) => ({ value: t, label: t, title: t }))} value={tab} onChange={setTab} />
      </Panel>
      {tab === TABS[0] && <JournalsTab onReverse={setReversing} />}
      {tab === TABS[1] && <BalancesTab />}
      {tab === TABS[2] && <ResultsTab />}
      <JournalPanel id={id} onClose={() => navigate(JOURNALS_PATH)} onReverse={setReversing} />
      <ReverseDialog id={reversing} onClose={() => setReversing(null)} />
    </div>
  );
}

/* ---------- Journals ---------- */
// the journals table's columns, shared with a GL hand-off batch (22 Dec 2026); more(j) adds row menu items
export const jnlColumns = ({ onView, onReverse, more }) => [
  { key: 'id', header: 'Journal', sortable: true, render: (j) => <Two bold top={j.id} sub={jnlWhen(j)} /> },
  { key: 'source', header: 'Source', sortValue: sourceTitle, render: (j) => <span className="pjn-src"><Two top={sourceTitle(j)} sub={sourceSub(j)} /></span> },
  { key: 'book', header: 'Accounting book', sortable: true, sortValue: (j) => accBookName(j.book), render: (j) => <Two top={accBookName(j.book)} sub={gaapOf(j.book)} /> },
  { key: 'tradingBook', header: 'Trading book', sortable: true, sortValue: (j) => tbName(j.tradingBook), render: (j) => tbName(j.tradingBook) },
  { key: 'total', header: 'Total debits (NGN)', align: 'right', sortable: true, sortValue: debitsOf, render: (j) => <Num v={debitsOf(j)} /> },
  { key: 'status', header: 'Status', sortable: true, render: (j) => <span className="pjn-nowrap"><JnlStatus j={j} /></span> },
  {
    key: 'actions',
    header: <span className="sr-only">Actions</span>,
    width: 40,
    align: 'right',
    render: (j) => (
      <span onClick={(e) => e.stopPropagation()}>
        <Menu
          label={`Actions for ${j.id}`}
          triggerClassName="row-action"
          trigger={<MoreVertical size={16} />}
          items={[{ label: 'View', icon: Eye, onClick: () => onView(j) }, onReverse && canReverse(j) && { label: 'Reverse', icon: Undo2, onClick: () => onReverse(j.id) }, ...(more?.(j) || [])].filter(Boolean)}
        />
      </span>
    ),
  },
];


function JournalsTab({ onReverse }) {
  const navigate = useNavigate();
  const js = useJournals();
  const [q, setQ] = useState('');
  const [book, setBook] = useState(ALL);
  const [tb, setTb] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const bookOpts = [...new Set(js.map((j) => j.book))].map((b) => ({ value: b, label: accBookName(b) }));
  const tbOpts = [...new Set(js.map((j) => j.tradingBook))].map((b) => ({ value: b, label: tbName(b) }));
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return js.filter(
      (j) =>
        (book === ALL || j.book === book) &&
        (tb === ALL || j.tradingBook === tb) &&
        (status === ALL || j.status === status) &&
        (!t || [j.id, sourceTitle(j), sourceSub(j), accBookName(j.book), tbName(j.tradingBook)].some((x) => String(x).toLowerCase().includes(t)))
    );
  }, [js, q, book, tb, status]);

  const columns = jnlColumns({ onView: (j) => navigate(jnlPath(j.id)), onReverse });
  return (
    <Panel title="All journals" count={rows.length} className="pso-latest">
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search journal, source, book"
        filters={[
          { key: 'book', label: 'Accounting book', allLabel: 'All', value: book, options: bookOpts, onChange: setBook },
          { key: 'tb', label: 'Trading book', allLabel: 'All', value: tb, options: tbOpts, onChange: setTb },
          { key: 'status', label: 'Status', allLabel: 'All', value: status, options: JNL_STATUSES, onChange: setStatus },
        ]}
      />
      <DataTable
        columns={columns}
        rows={rows}
        pageSize={15}
        onRowClick={(j) => navigate(jnlPath(j.id))}
        rowClass={(j) => (j.status === 'Rejected' ? 'row-muted' : '')}
        empty={<EmptyState title="No matching journals" description="Try a different search or clear the filters." />}
      />
    </Panel>
  );
}

/* ---------- a journal, sliding in from the right ---------- */
export function JournalPanel({ id, onClose, onReverse }) {
  const js = useJournals();
  const toast = useToast();
  const j = id ? js.find((x) => x.id === id) : null;
  const [why, setWhy] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [err, setErr] = useState('');
  const shown = j ?? null;
  const ev = shown?.kind === 'event' ? findAccEvent(shown.event) : null;
  const batch = shown ? batchOfJnl(shown.id) : null;
  const batchRow = batch && ['Hand-off batch', <Link key="b" className="cell-link" to={batchPath(batch.id)}>{batch.id} · {batch.ledger}</Link>];

  const approve = () => (jnlActions.approve(j.id), toast(`${j.id} approved and posted`));
  const reject = () => {
    if (!why.trim()) return setErr('Say why the journal is rejected.');
    jnlActions.reject(j.id, why);
    setRejecting(false);
    setWhy('');
    toast(`${j.id} rejected`);
  };

  return (
    <Drawer
      open={Boolean(shown)}
      onClose={onClose}
      className="pjn-drawer"
      title={shown ? <span className="pjn-drawer__title">{shown.id} <JnlStatus j={shown} /></span> : ''}
      subtitle={shown ? `${sourceTitle(shown)} · ${jnlWhen(shown)}` : ''}
      footer={
        shown && canReverse(shown) ? (
          <Button variant="outline" block={false} onClick={() => onReverse(shown.id)}>
            <Undo2 size={14} /> Reverse
          </Button>
        ) : null
      }
    >
      {shown && (
        <div className="pjn-view">
          {canDecide(shown) && (
            <Callout
              tone="warning"
              title={`Waiting for your approval · raised by ${shown.by}`}
              actions={
                !rejecting && (
                  <>
                    <Button variant="neutral" block={false} className="btn--sm" onClick={() => (setRejecting(true), setErr(''))}>
                      Reject
                    </Button>
                    <Button block={false} className="btn--sm" onClick={approve}>
                      Approve
                    </Button>
                  </>
                )
              }
            >
              {rejecting && (
                <div className="pjn-reject">
                  <TextAreaField label="Why it is rejected" required rows={2} value={why} onChange={(e) => (setWhy(e.target.value), setErr(''))} error={err} />
                  <span>
                    <Button variant="neutral" block={false} className="btn--sm" onClick={() => setRejecting(false)}>
                      Cancel
                    </Button>
                    <Button variant="danger" block={false} className="btn--sm" onClick={reject}>
                      Reject
                    </Button>
                  </span>
                </div>
              )}
            </Callout>
          )}
          <dl className="pjn-facts">
            <Fact label="Accounting book" value={accBookName(shown.book)} sub={bookSub(shown.book)} />
            <Fact label="Trading book" value={tbName(shown.tradingBook)} sub={tbDesk(shown.tradingBook)} />
            <Fact label="Total debits (NGN)" value={fmtNum(debitsOf(shown))} />
            <Fact label="Source" value={sourceTitle(shown)} sub={shown.deal || ''} />
          </dl>

          <section>
            <h3 className="pjn-h">Entries</h3>
            <div className="ace-ws pjn-ws">
              <table className="pse-jnl pjn-lines">
                <thead>
                  <tr>
                    <th>Dr/Cr</th>
                    <th>GL account</th>
                    <th className="is-num">Amount (NGN)</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.lines.map((l, i) => (
                    <tr key={i}>
                      <td>
                        <span className={`ace-pv__side is-${l.side.toLowerCase()}`}>{l.side}</span>
                      </td>
                      <td>
                        {l.gl} · {GL_ACCOUNTS.find((g) => g.code === l.gl)?.name ?? l.gl}
                      </td>
                      <td className="is-num">{fmtNum(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h3 className="pjn-h">Where it came from</h3>
            <KvTable
              rows={
                shown.kind === 'event'
                  ? [
                      ['Event', <Link key="e" className="cell-link" to={logPath(shown.eventId)}>{shown.eventId}</Link>],
                      ['Event type', ev?.name ?? shown.event],
                      ['Deal', shown.deal],
                      ['Posting rule', shown.rule || '—'],
                      ['From', shown.source],
                      ['Raised by', 'Egora (the posting engine)'],
                      batchRow,
                    ].filter(Boolean)
                  : [
                      ['Kind', shown.kind === 'reversal' ? 'Reversal' : 'Manual journal'],
                      shown.kind === 'reversal' && ['Reverses', <Link key="o" className="cell-link" to={jnlPath(shown.of)}>{shown.of}</Link>],
                      [shown.kind === 'reversal' ? 'Reason' : 'Narration', shown.narration],
                      shown.deal && ['Deal', shown.deal],
                      ['Raised by', shown.by],
                      shown.approvedBy && [shown.status === 'Rejected' ? 'Rejected by' : 'Approved by', shown.approvedBy],
                      shown.rejected && ['Why rejected', shown.rejected],
                      batchRow,
                    ].filter(Boolean)
              }
            />
            {shown.reversedBy && (
              <p className="pjn-note">
                Reversed by <Link className="cell-link" to={jnlPath(shown.reversedBy)}>{shown.reversedBy}</Link>.
              </p>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}
const Fact = ({ label, value, sub }) => (
  <div className="pjn-fact">
    <dt>{label}</dt>
    <dd>
      {value}
      {sub && <small>{sub}</small>}
    </dd>
  </div>
);

/* Reverse: the same lines with the sides swapped, sent for approval */
export function ReverseDialog({ id, onClose, onDone }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const close = () => (setReason(''), setErr(''), onClose());
  const go = () => {
    const r = jnlActions.reverse(id, reason);
    if (r.error) return setErr(r.error);
    close();
    toast(`Reversal ${r.id} of ${id} was sent for approval`);
    if (onDone) onDone(r.id);
    else navigate(jnlPath(r.id));
  };
  return (
    <Modal
      open={Boolean(id)}
      onClose={close}
      icon={Undo2}
      title={`Reverse ${id ?? ''}`}
      description="A reversal journal with the sides swapped is sent for approval."
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button block={false} onClick={go}>
            Reverse
          </Button>
        </>
      }
    >
      <TextAreaField label="Reason" required rows={3} value={reason} onChange={(e) => (setReason(e.target.value), setErr(''))} error={err} />
    </Modal>
  );
}

/* ---------- Balances by accounting book ---------- */
function BalancesTab() {
  const js = useJournals();
  const books = [...new Set(js.map((j) => j.book))];
  const [book, setBook] = useState(books[0] ?? '');
  const b = balancesOf(js, book);
  const columns = [
    { key: 'gl', header: 'GL account', sortable: true, render: (r) => <Two bold top={r.name} sub={r.gl} /> },
    { key: 'dr', header: 'Debits (NGN)', align: 'right', total: () => <b className="pst-num">{fmtNum(b.dr)}</b>, render: (r) => <Num v={r.dr} /> },
    { key: 'cr', header: 'Credits (NGN)', align: 'right', total: () => <b className="pst-num">{fmtNum(b.cr)}</b>, render: (r) => <Num v={r.cr} /> },
    { key: 'net', header: 'Net movement (NGN)', align: 'right', total: () => <b className="pst-num">{fmtNum(b.dr - b.cr)}</b>, render: (r) => <Num v={r.net} /> },
  ];
  // the totals row's label sits under GL account (the S/N column comes first)
  columns[0].total = () => <b>Total, {b.journals} journal{b.journals === 1 ? '' : 's'}</b>;
  return (
    <>
      <Callout title="What this shows">Today&apos;s posted journals in one accounting book, added up by GL account. This is what the book sends to its ledger. Debits always equal credits.</Callout>
      <Panel className="pso-latest pjn-bal">
        <div className="pjn-bal__pick">
          <SelectField label="Accounting book" options={books.map((x) => ({ value: x, label: `${accBookName(x)} (${gaapOf(x)})` }))} value={book} onChange={(e) => setBook(e.target.value)} />
        </div>
        <DataTable columns={columns} rows={b.rows} rowKey="gl" pageSize={20} totals={[{ key: 'total' }]} empty={<EmptyState title="No posted journals in this book" />} />
      </Panel>
    </>
  );
}

/* ---------- Results by trading book (read only) ---------- */
function ResultsTab() {
  const js = useJournals();
  const rows = resultsByTradingBook(js);
  const columns = [
    { key: 'tradingBook', header: 'Trading book', sortable: true, sortValue: (r) => tbName(r.tradingBook), render: (r) => <Two bold top={tbName(r.tradingBook)} sub={tbDesk(r.tradingBook)} /> },
    { key: 'book', header: 'Accounting book', sortable: true, sortValue: (r) => accBookName(r.book), render: (r) => <Two top={accBookName(r.book)} sub={bookSub(r.book)} /> },
    { key: 'journals', header: 'Journals', align: 'right', sortable: true },
    { key: 'asset', header: 'Asset movement, excluding cash (NGN)', align: 'right', sortable: true, render: (r) => <Num v={r.asset} /> },
    { key: 'pl', header: 'Profit or loss (NGN)', align: 'right', sortable: true, render: (r) => <Num v={r.pl} /> },
    { key: 'oci', header: 'OCI reserve (NGN)', align: 'right', sortable: true, render: (r) => <Num v={r.oci} /> },
  ];
  return (
    <>
      <Callout title="What this shows">
        Every journal carries its trading book, so the same postings can be read desk by desk. A trading book with two accounting books has one line per book, because each accounting standard measures the result differently.
      </Callout>
      <Panel className="pso-latest">
        <DataTable columns={columns} rows={rows} pageSize={20} empty={<EmptyState title="No posted journals yet" />} />
      </Panel>
    </>
  );
}

/* ---------- New manual journal ---------- */
const START = () => ({
  book: 'ACB-009',
  tradingBook: 'TBK000120',
  deal: 'FI2026/0000020',
  narration: 'Correct accrued interest on FI2026/0000020',
  lines: [
    { side: 'Dr', gl: '16100', amount: '125000' },
    { side: 'Cr', gl: '40100', amount: '125000' },
  ],
});
const glOpts = GL_ACCOUNTS.map((g) => ({ value: g.code, label: `${g.code} · ${g.name}` }));

export function JnlNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { wide, toggle } = useWideLayout();
  const acc = useAccounting();
  const tbs = useTradingBooks();
  const [v, setV] = useState(START);
  const [tried, setTried] = useState(false);
  const put = (p) => setV((x) => ({ ...x, ...p }));
  const setLine = (i, p) => setV((x) => ({ ...x, lines: x.lines.map((l, k) => (k === i ? { ...l, ...p } : l)) }));
  const problems = manualProblems(v);
  const errors = tried ? problems : {};
  const d = v.lines.filter((l) => l.side === 'Dr').reduce((t, l) => t + Number(l.amount || 0), 0);
  const c = v.lines.filter((l) => l.side === 'Cr').reduce((t, l) => t + Number(l.amount || 0), 0);
  const balanced = Math.abs(d - c) < 0.005 && d > 0;

  const save = (e) => {
    e?.preventDefault();
    setTried(true);
    if (Object.keys(problems).length) return;
    const j = jnlActions.createManual(v);
    toast(`Manual journal ${j.id} was saved and sent for approval`);
    navigate(jnlPath(j.id));
  };

  return (
    <div className="pst-page pjn-new">
      <PageHeader backTo={JOURNALS_PATH} title="New manual journal" actions={toggle} />
      <SetupLayout
        plain
        wide={wide}
        areas={[{ id: 'journal', label: 'Journal' }]}
        area="journal"
        onArea={() => {}}
        progress={{ overall: { done: 0, total: 0 } }}
        onSubmit={save}
        actions={
          <>
            <Button type="button" variant="neutral" block={false} onClick={() => navigate(JOURNALS_PATH)}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Save
            </Button>
          </>
        }
      >
        <FormSection title="The journal" stacked>
          <SelectField label="Accounting book" required searchable options={acc.books.map((b) => ({ value: b.id, label: `${b.name} (${b.gaap})` }))} value={v.book} onChange={(e) => put({ book: e.target.value })} error={errors.book} />
          <SelectField label="Trading book" searchable options={tbs.map((b) => ({ value: b.id, label: b.name }))} value={v.tradingBook} onChange={(e) => put({ tradingBook: e.target.value })} hint="So the journal shows in the desk's results." />
          <TextField label="Deal reference" value={v.deal} onChange={(e) => put({ deal: e.target.value })} />
          <TextAreaField label="Narration" required rows={3} value={v.narration} onChange={(e) => put({ narration: e.target.value })} error={errors.narration} />
        </FormSection>
        <FormSection
          title={
            <span className="ace-title-chip">
              Entries
              {balanced ? <StatusPill tone="green" label="Balanced" /> : <StatusPill tone="amber" label="Not balanced" />}
            </span>
          }
          stacked
        >
          <div className="form-section__full ace-rows fl-solo">
            <div className="ace-subhead pjn-subhead">
              <span className="pjn-run">
                Debits <b>{fmtNum(d)}</b> · Credits <b>{fmtNum(c)}</b> · Difference <b className={balanced ? 'is-ok' : 'is-bad'}>{fmtNum(Math.abs(d - c))}</b>
              </span>
              <Button type="button" variant="outline" block={false} className="ace-add" onClick={() => put({ lines: [...v.lines, blankEntry(d > c ? 'Cr' : 'Dr')] })}>
                <Plus size={14} /> Add entry
              </Button>
            </div>
            <div className="ace-ws">
              <div className="ace-entry pjn-entry ace-entry--head">
                <span>Dr/Cr</span>
                <span>GL account</span>
                <span>Amount (NGN)</span>
                <span />
              </div>
              {v.lines.map((l, i) => (
                <div key={i} className={`ace-entry pjn-entry ace-rows__row fl-own ace-line is-${l.side === 'Dr' ? 'dr' : 'cr'}`}>
                  <SideSwitch n={i + 1} value={l.side} onChange={(side) => setLine(i, { side })} />
                  <SelectField aria-label={`Entry ${i + 1} GL account`} searchable options={glOpts} value={l.gl} onChange={(e) => setLine(i, { gl: e.target.value })} error={errors[`gl-${i}`]} />
                  <TextField aria-label={`Entry ${i + 1} amount`} inputMode="decimal" value={l.amount} onChange={(e) => setLine(i, { amount: e.target.value.replace(/[^\d.]/g, '') })} error={errors[`amt-${i}`]} />
                  {i < 2 ? (
                    <span className="ace-gap" aria-hidden="true" />
                  ) : (
                    <IconButton label={`Remove entry ${i + 1}`} onClick={() => put({ lines: v.lines.filter((_, k) => k !== i) })}>
                      <X size={15} />
                    </IconButton>
                  )}
                </div>
              ))}
            </div>
            {errors.entries && <p className="field__error">{errors.entries}</p>}
          </div>
        </FormSection>
      </SetupLayout>
    </div>
  );
}
