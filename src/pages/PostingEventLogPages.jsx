import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Minus, Plus, SearchX, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import StatusPill from '../components/StatusPill.jsx';
import KvTable from '../components/KvTable.jsx';
import Callout from '../components/Callout.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SearchField from '../components/SearchField.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDay } from '../utils/format.js';
import { POSTING_BASE, fmtNum } from '../data/posting/reference.js';
import {
  EVENT_LOG_STATUSES, EVENT_SOURCES, LOG_NEW_PATH, LOG_PATH, eventBookName, eventResult, eventTypeName, firstAmount, logPath, postEvent, useEventLog,
} from '../data/posting/eventLog.js';
import {
  COUNTERPARTY_TYPES, CUSTOMER_ACCOUNTS, DIRECTIONS, RESULT_TONE, SETTLES, amountField, customerAccount, customerLabel, sampleAmounts, simulate,
} from '../data/posting/simulate.js';
import { findAccEvent, ruleProductsOf, useAccEvents } from '../data/accEvents.js';
import { jnlActions } from '../data/posting/journals.js';
import { useTradingBooks } from '../data/tradingBooks.js';
import { productName, useDeals } from '../data/deals.js';
import './Posting.css';
import './PostingOverview.css';
import './CountryPages.css';
import './AccEvents.css';
import './PostingEventLog.css';

/* Posting › Event log (22 Dec 2026, from the user's screenshots): the list with Post an event top right; an event's
   record (list on the left, the event on the right: the event, its named amounts, what happened in each accounting
   book); and Post an event, whose result below the form follows every change. */

const when = (e) => `${formatDay(e.at.slice(0, 10))} ${e.at.slice(11, 16)}`;
const statusTone = (s) => (s === 'Exception' ? 'red' : s === 'Posted' ? 'green' : 'amber');
const EventStatus = ({ e }) => <StatusPill tone={statusTone(e.status)} label={e.status} />;

// the event log's columns, shared with the overview's Latest events
export const EVENT_COLUMNS = [
  {
    key: 'id',
    header: 'Event',
    sortable: true,
    render: (e) => (
      <span className="pso-event">
        <b>{e.id}</b>
        <small>
          {when(e)} · from {e.source}
        </small>
      </span>
    ),
  },
  { key: 'event', header: 'Type', sortable: true, sortValue: (e) => eventTypeName(e.event), render: (e) => eventTypeName(e.event) },
  { key: 'tradingBook', header: 'Trading book', sortable: true, sortValue: (e) => eventBookName(e), render: (e) => eventBookName(e) },
  { key: 'deal', header: 'Deal', sortable: true },
  { key: 'amount', header: 'Amount (NGN)', align: 'right', sortable: true, sortValue: (e) => firstAmount(e), render: (e) => <span className="pst-num">{fmtNum(firstAmount(e))}</span> },
  { key: 'result', header: 'Result', sortValue: (e) => eventResult(e), render: (e) => eventResult(e) },
  { key: 'status', header: 'Status', sortable: true, render: (e) => <EventStatus e={e} /> },
];

/* ---------- the list ---------- */
export function PostingEventLogPage() {
  const navigate = useNavigate();
  const log = useEventLog();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(ALL);
  const [source, setSource] = useState(ALL);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return log.filter(
      (e) =>
        (!t || [e.id, eventTypeName(e.event), eventBookName(e), e.deal, e.source].some((x) => x.toLowerCase().includes(t))) &&
        (status === ALL || e.status === status) &&
        (source === ALL || e.source === source)
    );
  }, [log, q, status, source]);
  return (
    <div className="pst-page pso-page">
      <PageHeader title="Event log" subtitle="Every treasury event the posting engine received, newest first." />
      <Panel title="All events" count={rows.length} className="pso-latest">
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search event, deal, trading book"
          filters={[
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: EVENT_LOG_STATUSES, onChange: setStatus },
            { key: 'source', label: 'From', allLabel: 'All', value: source, options: EVENT_SOURCES, onChange: setSource },
          ]}
          actions={
            <Button block={false} onClick={() => navigate(LOG_NEW_PATH)}>
              <Plus size={15} /> Post an event
            </Button>
          }
        />
        <DataTable columns={EVENT_COLUMNS} rows={rows} pageSize={10} onRowClick={(e) => navigate(logPath(e.id))} />
      </Panel>
    </div>
  );
}

/* ---------- the record ---------- */
const settlesText = (e) => (e.settles === 'customer' ? `Customer account ${customerLabel(customerAccount(e.account))}` : 'Nostro');

function BookResults({ sim, onOpen }) {
  const columns = [
    {
      key: 'book',
      header: 'Accounting book',
      render: (b) => (
        <span className="pso-event">
          <b>{b.book.name}</b>
          <small>
            {b.book.id} · {b.book.classification} · {b.book.gaap}
          </small>
        </span>
      ),
    },
    { key: 'result', header: 'Result', render: (b) => <StatusPill tone={RESULT_TONE[b.result]} label={b.result} /> },
    {
      key: 'detail',
      header: 'Detail',
      render: (b) =>
        b.lines.length && b.result !== 'Exception' ? (
          <span className="pse-lines">
            {b.lines.map((l, i) => (
              <span key={i}>
                <b className={`pse-side is-${l.side.toLowerCase()}`}>{l.side}</b> {l.code} · {l.gl} <em>{fmtNum(l.amount)}</em>
              </span>
            ))}
            <small>{b.rule.id}</small>
          </span>
        ) : (
          <span className="pse-detail">{b.detail}</span>
        ),
    },
    {
      key: 'go',
      header: '',
      align: 'right',
      render: (b) =>
        b.result === 'Exception' ? (
          <button type="button" className="pso-open" onClick={() => onOpen(`${POSTING_BASE}/exceptions`)}>
            Exceptions
          </button>
        ) : b.result === 'Journal built' || b.result === 'Held for approval' ? (
          <button type="button" className="pso-open" onClick={() => onOpen(`${POSTING_BASE}/journals`)}>
            Journals
          </button>
        ) : null,
    },
  ];
  return <DataTable columns={columns} rows={sim.books.map((b) => ({ ...b, id: b.book.id }))} pageSize={20} />;
}

export function PostingLogEventPage() {
  const { id } = useParams();
  const key = decodeURIComponent(id);
  const navigate = useNavigate();
  const log = useEventLog();
  const [q, setQ] = useState('');
  const e = log.find((x) => x.id === key);
  if (!e)
    return (
      <div className="pst-page">
        <PageHeader backTo={LOG_PATH} title="Event not found" />
        <EmptyState icon={SearchX} title="No such event" description={`There is no event ${key} in the event log.`} />
      </div>
    );
  const ev = findAccEvent(e.event);
  const t = q.trim().toLowerCase();
  const list = log.filter((x) => !t || [x.id, eventTypeName(x.event), x.deal].some((y) => y.toLowerCase().includes(t)));
  const products = ruleProductsOf(e.sim.tb);
  return (
    <div className="pst-page pse-view">
      <PageHeader
        backTo={LOG_PATH}
        title={
          <span className="ace-drawer__title">
            {eventTypeName(e.event)}
            <EventStatus e={e} />
          </span>
        }
        subtitle={`${e.id} · received ${when(e)} from ${e.source}`}
      />
      <div className="country-split">
        <aside className="country-mini" aria-label="Events">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search events…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => {
              const current = x.id === e.id;
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(logPath(x.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{x.id}</span>
                    </span>
                    <span className="picker__subtitle">
                      {eventTypeName(x.event)} · {x.deal}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No events match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main pse-main" key={e.id}>
          <Panel title="The event">
            <div className="pse-body">
              <KvTable
                rows={[
                  ['Event type', ev?.name ?? e.event],
                  ['Deal', e.deal],
                  ['Trading book', `${eventBookName(e)}${products.length ? ` (${products.join(', ').toLowerCase()})` : ''}`],
                  ['Counterparty type', e.cptyType],
                  ['Deal direction', e.direction],
                  ['Settles through', settlesText(e)],
                ]}
              />
            </div>
          </Panel>
          <Panel title="Named amounts" count={Object.keys(e.amounts).length}>
            <DataTable
              columns={[
                { key: 'name', header: 'Name', render: (r) => <code className="kvt__code">{r.name}</code> },
                { key: 'meaning', header: 'Meaning' },
                { key: 'amount', header: 'Amount (NGN)', align: 'right', render: (r) => <span className="pst-num">{fmtNum(r.amount)}</span> },
              ]}
              rows={Object.entries(e.amounts).map(([name, amount]) => ({ id: name, name, meaning: amountField(e.event, name), amount }))}
              pageSize={20}
            />
          </Panel>
          <Panel title="What happened in each accounting book" count={e.sim.books.length}>
            <BookResults sim={e.sim} onOpen={navigate} />
          </Panel>
        </div>
      </div>
    </div>
  );
}

/* ---------- Post an event ---------- */
function Hint({ children }) {
  return <p className="ace-hint">{children}</p>;
}

function Radios({ name, label, options, value, onChange }) {
  return (
    <div className="ace-field">
      <span className="field__label">{label}</span>
      <div className="ace-radios ace-radios--wrap" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <label key={o.value} className="ace-radio">
            <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </div>
  );
}

const POSTABLE_DEALS = ['Activated', 'Matured', 'Liquidated'];
const START = { tradingBook: 'TBK000120', event: 'MTM', deal: '', amounts: sampleAmounts('MTM'), cptyType: 'Bank', direction: 'Asset', settles: 'nostro', account: CUSTOMER_ACCOUNTS[0].no };

function problemsOf(v) {
  const p = {};
  if (!v.tradingBook) p.tradingBook = 'Choose the trading book.';
  if (!v.event) p.event = 'Choose the event.';
  if (!v.deal.trim()) p.deal = 'Choose the deal.';
  Object.entries(v.amounts).forEach(([k, x]) => {
    if (String(x).trim() === '' || Number.isNaN(Number(x))) p[`amt-${k}`] = 'Enter the amount as a number.';
  });
  if (v.settles === 'customer' && !v.account) p.account = 'Choose the customer account.';
  return p;
}

// what the engine will do: the path, then one card per accounting book
function EnginePreview({ sim, v }) {
  const n = sim.books.length;
  return (
    <section className="pse-engine" aria-label="What the engine will do">
      <div className="pse-path">
        <span className="pse-path__lead">What the engine will do</span>
        {['1 event', sim.tb?.name ?? 'No trading book', `${n} accounting book${n === 1 ? '' : 's'}`, `${sim.journals} journal${sim.journals === 1 ? '' : 's'}`].map((x, i) => (
          <span key={i} className="pse-path__step">
            {i > 0 && <span className="pse-path__arrow">→</span>}
            <span className="pse-path__chip">{x}</span>
          </span>
        ))}
      </div>
      {sim.stop && <Callout tone="danger">{sim.stop.text}</Callout>}
      {n === 0 && sim.tb && <p className="pse-none">{sim.tb.name} is not linked to an accounting book, so nothing would post.</p>}
      {sim.books.map((b) => (
        <article key={b.book.id} className="pse-book">
          <header>
            <span className="pse-book__name">
              <b>{b.book.name}</b>
              <small>
                {b.book.id} · {b.book.classification} · {b.book.gaap} · {b.book.currency}
              </small>
            </span>
            <StatusPill tone={RESULT_TONE[b.result]} label={b.result} />
          </header>
          <ul className="pse-checks">
            {b.checks.map((c, i) => (
              <li key={i} className={c.ok === false ? 'is-bad' : c.ok === null ? 'is-skip' : ''}>
                {c.ok === false ? <X size={13} /> : c.ok === null ? <Minus size={13} /> : <Check size={13} />}
                {c.text}
              </li>
            ))}
          </ul>
          {b.lines.length > 0 && b.result !== 'Exception' && (
            <table className="pse-jnl">
              <thead>
                <tr>
                  <th>Dr/Cr</th>
                  <th>GL account</th>
                  <th className="is-num">Amount (NGN)</th>
                </tr>
              </thead>
              <tbody>
                {b.lines.map((l, i) => (
                  <tr key={i}>
                    <td>
                      <b className={`pse-side is-${l.side.toLowerCase()}`}>{l.side}</b>
                    </td>
                    <td>
                      {l.code} · {l.gl}
                    </td>
                    <td className="is-num">{fmtNum(l.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </article>
      ))}
      {v.deal.trim() === '' && <p className="pse-none">Choose the deal to post.</p>}
    </section>
  );
}

// Post an event (24 Dec 2026): two panes, no layout switch — the inputs compact on the left, the engine's result on
// the right, following every change. Cancel · Post event stay in the pinned bar at the bottom.
export function PostingEventPostPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const acc = useAccEvents();
  const tbooks = useTradingBooks();
  const deals = useDeals();
  // the booked deals (Operation › Deals), searchable by reference, product or counterparty (24 Dec 2026)
  const dealOptions = deals.filter((d) => POSTABLE_DEALS.includes(d.status)).map((d) => ({ value: d.ref, label: `${d.ref} · ${d.counterpartyName}`, hint: productName(d) }));
  const [v, setV] = useState(() => ({ ...START, deal: dealOptions[0]?.value ?? '' }));
  const [tried, setTried] = useState(false);
  const sim = useMemo(() => simulate(v), [v, acc, tbooks]); // eslint-disable-line react-hooks/exhaustive-deps
  const problems = problemsOf(v);
  const errors = tried ? problems : {};
  const ev = findAccEvent(v.event);
  const put = (patch) => setV((x) => ({ ...x, ...patch }));
  const pickEvent = (key) => put({ event: key, amounts: sampleAmounts(key) });
  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(problems).length) return;
    const r = postEvent(v);
    jnlActions.fromEvent(r);
    toast(`${r.id} was posted: ${eventResult(r)}.`);
    navigate(logPath(r.id));
  };
  const tbOptions = tbooks.filter((t) => t.status === 'Active').map((t) => ({ value: t.id, label: `${t.name} (${t.id})` }));
  return (
    <div className="pst-page prd-form pse-post">
      <PageHeader backTo={LOG_PATH} title="Post an event" />
      <div className="pse-split">
        <div className="pse-split__input">
          <FormLayout
            wide
            laidOut
            autoFill={false}
            onSubmit={submit}
          >
            <FormSection title="The event" stacked>
              <div className="form-section__full pse-col fl-own">
                <div>
                  <SelectField label="Trading book" required searchable options={tbOptions} value={v.tradingBook} onChange={(e) => put({ tradingBook: e.target.value })} error={errors.tradingBook} />
                  <Hint>{sim.tb ? `Posts in ${sim.books.length ? sim.books.map((b) => b.book.name).join(' and ') : 'no accounting book'}.` : 'The accounting books it is linked to decide where the event posts.'}</Hint>
                </div>
                <div>
                  <SelectField label="Event" required options={acc.events.filter((x) => x.status === 'Active').map((x) => ({ value: x.key, label: x.name }))} value={v.event} onChange={(e) => pickEvent(e.target.value)} error={errors.event} />
                  {ev && <Hint>{ev.description}</Hint>}
                </div>
                <SelectField label="Deal reference" required searchable options={dealOptions} value={v.deal} onChange={(e) => put({ deal: e.target.value })} error={errors.deal} />
                {(ev?.amounts ?? []).map((a) => (
                  <div key={a.name}>
                    <TextField
                      label={`${amountField(v.event, a.name)} (NGN)`}
                      required
                      inputMode="decimal"
                      value={v.amounts[a.name] ?? ''}
                      onChange={(e) => put({ amounts: { ...v.amounts, [a.name]: e.target.value } })}
                      error={errors[`amt-${a.name}`]}
                    />
                    <Hint>Named amount: {a.name}. A minus sign means a loss or a reversal.</Hint>
                  </div>
                ))}
              </div>
            </FormSection>
            <FormSection title="Counterparty and settlement" stacked>
              <div className="form-section__full pse-col fl-own">
                <SelectField label="Counterparty type" options={COUNTERPARTY_TYPES.map((x) => ({ value: x, label: x }))} value={v.cptyType} onChange={(e) => put({ cptyType: e.target.value })} />
                <SelectField label="Deal direction" options={DIRECTIONS.map((x) => ({ value: x, label: x }))} value={v.direction} onChange={(e) => put({ direction: e.target.value })} />
                <Radios name="pse-settles" label="Settles through" options={SETTLES} value={v.settles} onChange={(x) => put({ settles: x })} />
                {v.settles === 'customer' && (
                  <div>
                    <SelectField
                      label="Customer account"
                      required
                      searchable
                      options={CUSTOMER_ACCOUNTS.map((a) => ({ value: a.no, label: customerLabel(a), hint: `Balance NGN ${fmtNum(a.balance)}` }))}
                      value={v.account}
                      onChange={(e) => put({ account: e.target.value })}
                      error={errors.account}
                    />
                    <Hint>The cash leg is posted to this account in core banking once, however many accounting books the event posts in.</Hint>
                  </div>
                )}
              </div>
            </FormSection>
            {/* the buttons in the form's own box, bottom right; no pinned bar on this page (24 Dec 2026) */}
            <div className="pse-actions">
              <Button type="button" variant="outline" block={false} onClick={() => navigate(LOG_PATH)}>
                Cancel
              </Button>
              <Button type="submit" block={false}>
                Post event
              </Button>
            </div>
          </FormLayout>
        </div>
        <div className="pse-split__result">
          <EnginePreview sim={sim} v={v} />
        </div>
      </div>
    </div>
  );
}

