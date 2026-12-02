import { Fragment, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, Clock3, Download, Eye, Fingerprint, Gauge, Hourglass, Inbox, MoreVertical, Radar, SearchX, Send, Undo2, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import Menu from '../components/Menu.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import SearchField from '../components/SearchField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import Callout from '../components/Callout.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import GpiSwiftComposer from '../components/GpiSwiftComposer.jsx';
import { AnswerRecallModal, DeclineModal, LimitsDrawer, MarkPendingModal, RecallModal, RejectReturnModal, SwiftDocDrawer, Tip } from '../components/GpiDialogs.jsx';
import { MESSAGING_HOME } from '../config/messaging.js';
import { dealPath } from '../config/dealProducts.js';
import { TO_NGN } from '../data/dashboardData.js';
import { GPI_REASONS, PEOPLE, RECALL_REASONS, REJECT_REASONS, elapsed, fmtMoney, fmtStamp } from '../data/messaging/common.js';
import {
  FINAL,
  GPI_BASE,
  SHOW_LINKED_CARD,
  SHOW_OVERVIEW_CHARTS,
  baseStatus,
  findGpiPayment,
  gpiActions,
  holderIndex,
  hopState,
  isWithUs,
  journeyText,
  limitsSentence,
  needsAttention,
  openRecallOf,
  paymentPath,
  recallLabel,
  recallsOf,
  reportedCount,
  takenOnTheWay,
  useGpiLimits,
  useGpiRecalls,
  useGpiRows,
} from '../data/messaging/gpi.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './MessagingPages.css';
import './Gpi.css';

const TAB_KEY = 'egora.gpi.lastTab';
const RECENT_KEY = 'egora.gpi.recent';
const store = {
  get: (k, d) => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch {
      return d;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* private window */
    }
  },
};
const STATUS_OPTIONS = ['Needs action', 'Beyond a limit', 'Still moving', 'In progress', 'Credited', 'Returned', 'Rejected', 'Recall requested'];
const inFilter = (r, f) =>
  f === ALL ||
  (f === 'Needs action' && (r.breach || r.actionDue)) ||
  (f === 'Beyond a limit' && r.breach) ||
  (f === 'Still moving' && !FINAL.includes(r.status)) ||
  r.status === f;
const usd = (ccy, n) => (n * (TO_NGN[ccy] ?? 1)) / TO_NGN.USD;
const compactUsd = (n) => (n >= 1e6 ? `USD ${(n / 1e6).toFixed(1)}m` : `USD ${Math.round(n / 1e3)}k`);

/* ---------- shared bits ---------- */

// one dot per bank: filled = reported, dashed = not yet; then the bank holding it, its code, time there and in all
function WhereItIs({ r }) {
  const s = r.status;
  const last = r.hops[r.hops.length - 1];
  const line = r.holder
    ? `${r.holder.role === 'Our bank' ? 'With us' : r.holder.bank} · ${r.holder.status} ${r.holder.reason ?? ''}`.trim()
    : s === 'Credited'
      ? `${last.bank} · ACCC`
      : s === 'Returned'
        ? `Back with ${r.returnHops?.[r.returnHops.length - 1]?.bank ?? 'the sender'}`
        : `${r.hops.find((h) => h.status === 'RJCT')?.bank ?? last.bank} · RJCT`;
  return (
    <div className="gpi-where">
      <span className="gpi-where__dots" aria-label={`${reportedCount(r)} of ${r.hops.length} banks reported`}>
        {r.hops.map((h, i) => (
          <i key={i} className={`gpi-dot${h.status ? ' is-on' : ''}${h.status === 'RJCT' ? ' is-bad' : ''}${h.status === 'ACCC' ? ' is-done' : ''}`} title={`${h.bank}: ${hopState(r, i)}`} />
        ))}
      </span>
      <b>{line}</b>
      <small>
        {r.holder ? `There ${r.heldFor} · ` : ''}
        {r.totalTime ? `Took ${r.totalTime}` : `${elapsed(r.startedAt)} in all`}
      </small>
    </div>
  );
}

const CHIP = { OUR_DUE: 'Confirm due', OUR_SLA: 'Our SLA', NOSTRO: 'Nostro', PENDING: 'Pending', STUCK: 'Stuck', BLIND: 'No word', E2E: 'End to end' };
const flagChips = (r) =>
  r.flags.map((f) => (
    <span key={f.kind} className={`gpi-chip${f.breach ? ' is-red' : ''}`} title={`${f.label}. ${f.fix}`}>
      {CHIP[f.kind]}
    </span>
  ));

function rowMenu(r, open, navigate, recalls) {
  const items = [{ label: 'View payment', icon: Eye, onClick: () => navigate(paymentPath(r.uetr)) }];
  if (r.direction === 'Outward' && gpiActions.canRecall(r, recalls)) items.push({ label: gpiActions.recallTitle(r), icon: Undo2, onClick: () => open('recall', r) });
  if (isWithUs(r) && !r.inward?.reject) {
    items.push({ label: 'Confirm Credit in My Work', icon: CheckCircle2, onClick: () => navigate('/home') });
    items.push({ label: 'Mark Pending', icon: Hourglass, onClick: () => open('pending', r) });
    items.push({ label: 'Reject and Return', icon: XCircle, danger: true, onClick: () => open('return', r) });
  }
  return items;
}

function PaymentsTable({ rows, direction, status, setStatus, open, recalls }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        inFilter(r, status) &&
        (!s || [r.uetr, r.ourReference, r.customer, r.counterparty, ...r.hops.flatMap((h) => [h.bic, h.bank]), String(r.instructedAmount), fmtMoney(r.currency, r.instructedAmount)].join(' ').toLowerCase().includes(s))
    );
  }, [rows, q, status]);
  const columns = [
    { key: 'sn', header: 'S/N', width: 48, render: (_, i) => i + 1, sortable: false },
    {
      key: 'ourReference',
      header: 'Reference',
      render: (r) => (
        <span className="gpi-two">
          <b className="code-link">{r.ourReference}</b>
          <small>{r.messageType}</small>
        </span>
      ),
    },
    {
      key: 'customer',
      header: direction === 'Outward' ? 'Customer → beneficiary' : 'Payer → our customer',
      wrap: true,
      render: (r) => (
        <span className="gpi-two">
          <span>{direction === 'Outward' ? r.customer : r.counterparty}</span>
          <small>→ {direction === 'Outward' ? r.counterparty : r.customer}</small>
        </span>
      ),
    },
    { key: 'instructedAmount', header: 'Amount', align: 'right', render: (r) => <span className="num">{fmtMoney(r.currency, r.instructedAmount)}</span> },
    { key: 'where', header: 'Where it is', sortable: false, wrap: true, render: (r) => <WhereItIs r={r} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actionDue',
      header: 'Action due',
      wrap: true,
      render: (r) => (
        <span className="gpi-due">
          {r.actionDue && <b>{r.actionDue}</b>}
          {flagChips(r)}
          {!r.actionDue && !r.flags.length && <span className="muted">—</span>}
        </span>
      ),
    },
    { key: 'lastUpdate', header: 'Last update', render: (r) => <span className="gpi-two"><span>{fmtStamp(r.lastUpdate).split(' · ')[0]}</span><small>{fmtStamp(r.lastUpdate).split(' · ')[1]}</small></span> },
    {
      key: 'actions',
      header: <span className="sr-only">Action</span>,
      width: 40,
      align: 'right',
      sortable: false,
      render: (r) => <Menu label={`Actions for ${r.ourReference}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={rowMenu(r, open, navigate, recalls)} />,
    },
  ];
  return (
    <Panel className="gpi-table">
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder="Search UETR, reference, customer, counterparty, BIC, bank or amount…"
        filters={[{ key: 'status', label: 'Status', value: status, options: STATUS_OPTIONS, allLabel: 'All statuses', onChange: setStatus }]}
      />
      <DataTable columns={columns} rows={shown} rowKey="uetr" pageSize={10} compact onRowClick={(r) => navigate(paymentPath(r.uetr))} empty={<EmptyState icon={SearchX} title="No payments found" description="Try a different search or clear the filter." />} />
    </Panel>
  );
}

/* ---------- Overview (spec §5.2) ---------- */

function Overview({ rows, recalls, limits, goTo, open }) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const out = rows.filter((r) => r.direction === 'Outward');
  const inc = rows.filter((r) => r.direction === 'Inward');
  const moving = out.filter((r) => !FINAL.includes(r.status));
  const byCcy = [...new Set(moving.map((r) => r.currency))].map((c) => `${moving.filter((r) => r.currency === c).length} ${c}`).join(' · ');
  const movingUsd = moving.reduce((t, r) => t + usd(r.currency, r.instructedAmount), 0);
  const credited = out.filter((r) => r.status === 'Credited');
  const avgMin = credited.length ? credited.reduce((t, r) => t + (new Date(r.hops[r.hops.length - 1].at) - new Date(r.startedAt)) / 60e3, 0) / credited.length : 0;
  const avg = `${Math.floor(avgMin / 60)} h ${String(Math.round(avgMin % 60)).padStart(2, '0')} min`;
  const breach = rows.filter((r) => r.breach);
  const back = out.filter((r) => r.status === 'Returned' || r.status === 'Rejected');
  const openRecalls = recalls.filter((r) => ['Awaiting approval', 'Waiting for answer'].includes(r.status));
  const onUs = openRecalls.filter((r) => r.direction === 'Inward');
  const withUs = inc.filter((r) => isWithUs(r));
  const tiles = [
    { label: 'In flight', value: moving.length, line: `${byCcy || 'none'}${moving.length ? ` · ${compactUsd(movingUsd)} in total` : ''}`, icon: Send, tone: 'purple', go: () => goTo('outgoing', 'Still moving') },
    { label: 'Credited', value: credited.length, line: `average ${avg}`, icon: CheckCircle2, tone: 'green', go: () => goTo('outgoing', 'Credited') },
    { label: 'Beyond a limit', value: breach.length, line: `${breach.filter((r) => r.direction === 'Outward').length} outgoing · ${breach.filter((r) => r.direction === 'Inward').length} incoming`, icon: AlertTriangle, tone: 'red', go: () => goTo('outgoing', 'Beyond a limit') },
    { label: 'Returned or rejected', value: back.length, line: 'funds coming back', icon: Undo2, tone: 'amber', go: () => goTo('outgoing', 'Returned') },
    { label: 'Recalls open', value: openRecalls.length, line: `${onUs.length} waiting on us`, icon: Clock3, tone: 'blue', go: () => goTo('recalls') },
    { label: 'Incoming to confirm', value: withUs.length, line: 'our gpi obligation', icon: Inbox, tone: 'purple', go: () => goTo('incoming', 'Still moving') },
  ];
  const attention = needsAttention(rows, recalls);
  return (
    <>
      <div className="gpi-strip">
        <Gauge size={16} strokeWidth={1.8} />
        <span>{limitsSentence(limits)}</span>
        <Button variant="neutral" block={false} className="btn--sm" onClick={() => setEditing(true)}>
          Change Limits
        </Button>
      </div>
      <div className="gpi-tiles">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.label} type="button" className="gpi-tile" onClick={t.go}>
              <span className={`gpi-tile__ico gpi-tile__ico--${t.tone}`}>
                <Icon size={16} strokeWidth={1.8} />
              </span>
              <small>{t.label}</small>
              <b>{t.value}</b>
              <span>{t.line}</span>
            </button>
          );
        })}
      </div>

      {SHOW_OVERVIEW_CHARTS && (
        <div className="gpi-charts">
          <Panel title="Outgoing by Status">
            {['In progress', 'Credited', 'Returned', 'Rejected', 'Recall requested'].map((s) => (
              <div key={s} className="gpi-bar">
                <span>{s}</span>
                <i style={{ width: `${(out.filter((r) => r.status === s).length / (out.length || 1)) * 100}%` }} />
                <b>{out.filter((r) => r.status === s).length}</b>
              </div>
            ))}
          </Panel>
          <Panel title="Speed to Credit">
            {credited.map((r) => (
              <div key={r.uetr} className="gpi-bar">
                <span>{r.ourReference}</span>
                <i style={{ width: `${Math.min(100, ((new Date(r.hops[r.hops.length - 1].at) - new Date(r.startedAt)) / 36e5 / limits.e2eHours) * 100)}%` }} />
                <b>{r.totalTime}</b>
              </div>
            ))}
          </Panel>
        </div>
      )}

      <Panel className="gpi-table">
        <h2 className="gpi-attention">
          <AlertTriangle size={16} strokeWidth={2} />
          Needs Attention Now
          <span className="gpi-attention__count">{attention.length}</span>
          <Tip text="Beyond a limit, returned or rejected, our confirmation due, or a recall waiting on us" />
        </h2>
        <DataTable
          rows={attention.map((a) => ({ ...a.p, what: a.text }))}
          rowKey="uetr"
          pageSize={10}
          compact
          onRowClick={(r) => navigate(paymentPath(r.uetr))}
          empty={<EmptyState icon={CheckCircle2} title="Nothing needs attention" description="Every payment is within its limits." />}
          columns={[
            { key: 'sn', header: 'S/N', width: 48, sortable: false, render: (_, i) => i + 1 },
            {
              key: 'ourReference',
              header: 'Payment',
              render: (r) => (
                <span className="gpi-two">
                  <b className="code-link">{r.ourReference}</b>
                  <small>
                    {r.direction} · {fmtMoney(r.currency, r.instructedAmount)}
                  </small>
                </span>
              ),
            },
            {
              key: 'customer',
              header: 'Customer → counterparty',
              wrap: true,
              render: (r) => (
                <span className="gpi-two">
                  <span>{r.customer}</span>
                  <small>→ {r.counterparty}</small>
                </span>
              ),
            },
            { key: 'what', header: 'What needs doing', wrap: true, render: (r) => <span className="gpi-what">{r.what}</span> },
            { key: 'status', header: 'Status', render: (r) => <StatusPill status={r.status} /> },
            {
              key: 'actions',
              header: <span className="sr-only">Action</span>,
              width: 40,
              align: 'right',
              sortable: false,
              render: (r) => <Menu label={`Actions for ${r.ourReference}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={rowMenu(r, open, navigate, recalls)} />,
            },
          ]}
        />
      </Panel>
      <LimitsDrawer open={editing} limits={limits} onClose={() => setEditing(false)} />
    </>
  );
}

/* ---------- Incoming payments: search first (spec §5.4) ---------- */

function IncomingTab({ rows, status, setStatus, open, recalls }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState(status !== ALL ? 'list' : 'search');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState(null);
  const [recent, setRecent] = useState(() => store.get(RECENT_KEY, []));
  useEffect(() => {
    if (status !== ALL) setMode('list');
  }, [status]);

  const search = () => {
    const s = q.trim().toLowerCase();
    if (!s) return setMsg({ tone: 'warning', text: 'Enter the UETR or reference.' });
    const hit = rows.find((r) => r.uetr.toLowerCase() === s || r.ourReference.toLowerCase() === s);
    if (!hit) return setMsg({ tone: 'info', text: 'No incoming payment with that UETR or reference yet. Check it with the sender; it may still be on its way to us.' });
    if (hit.direction === 'Outward') return setMsg({ tone: 'info', text: 'That is an outgoing payment. Find it under Outgoing payments.' });
    const next = [hit.uetr, ...recent.filter((u) => u !== hit.uetr)].slice(0, 4);
    store.set(RECENT_KEY, next);
    setRecent(next);
    return navigate(paymentPath(hit.uetr));
  };

  if (mode === 'list') {
    return (
      <>
        <button type="button" className="gpi-link" onClick={() => (setMode('search'), setStatus(ALL))}>
          <ArrowLeft size={14} />
          Search by UETR or reference instead
        </button>
        <PaymentsTable rows={rows.filter((r) => r.direction === 'Inward')} direction="Inward" status={status} setStatus={setStatus} open={open} recalls={recalls} />
      </>
    );
  }
  const recentRows = recent.map((u) => rows.find((r) => r.uetr === u)).filter(Boolean);
  const sample = rows.find((r) => r.direction === 'Inward')?.ourReference;
  return (
    <Panel className="gpi-lookup">
      <div className="gpi-lookup__inner">
        <RouteArt />
        <h2>Find an incoming payment</h2>
        <form
          className="gpi-lookup__form"
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <SearchField value={q} onChange={(v) => (setQ(v), setMsg(null))} placeholder="UETR or reference" className="gpi-lookup__input" />
          <Button block={false} type="submit" className="gpi-lookup__go">
            Search
          </Button>
        </form>
        {sample && !q && (
          <div className="gpi-lookup__try">
            <small>Try</small>
            <button type="button" onClick={() => (setQ(sample), setMsg(null))}>
              {sample}
            </button>
          </div>
        )}
        {msg && <p className={`gpi-lookup__msg is-${msg.tone}`}>{msg.text}</p>}
        {recentRows.length > 0 && (
          <div className="gpi-lookup__recent">
            <small>Recent</small>
            {recentRows.map((r) => (
              <button key={r.uetr} type="button" onClick={() => navigate(paymentPath(r.uetr))}>
                {r.ourReference} · {fmtMoney(r.currency, r.instructedAmount)}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="gpi-link gpi-lookup__all" onClick={() => setMode('list')}>
          Show all received payments
          <ArrowRight size={14} />
        </button>
      </div>
    </Panel>
  );
}

// a small route of banks joined by a dashed line, ending at a radar (decoration only)
function RouteArt() {
  const nodes = [28, 98, 168];
  return (
    <svg className="gpi-lookup__art" viewBox="0 0 260 64" width="300" height="74" aria-hidden="true">
      <path d="M28 32 H232" className="gpi-art__route" />
      {nodes.map((x, i) => (
        <g key={x} transform={`translate(${x} 32)`}>
          <circle r="15" className="gpi-art__halo" />
          <circle r="9.5" className={`gpi-art__node${i === 2 ? ' is-on' : ''}`} />
          <path d="M-4.5 -1.5 L0 -4.5 L4.5 -1.5 M-3.5 -0.5 V3 M0 -0.5 V3 M3.5 -0.5 V3 M-4.5 4 H4.5" className="gpi-art__bank" />
        </g>
      ))}
      <g transform="translate(232 32)">
        <circle r="22" className="gpi-art__ring gpi-art__ring--outer" />
        <circle r="15" className="gpi-art__ring" />
        <circle r="10" className="gpi-art__globe" />
        <path d="M-10 0 H10 M0 -10 C-5 -5 -5 5 0 10 M0 -10 C5 -5 5 5 0 10" className="gpi-art__lines" />
      </g>
    </svg>
  );
}

/* ---------- Recalls (spec §5.5) ---------- */

function RecallsTab({ rows, recalls }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [side, setSide] = useState('Inward');
  const list = recalls.filter((r) => r.direction === side).sort((a, b) => (a.requestedAt < b.requestedAt ? 1 : -1));
  const dueIn = (r) => {
    const left = 24 * 60 - (Date.now() - new Date(r.requestedAt)) / 60e3;
    return left > 0 ? `Response due in ${elapsed(new Date(Date.now() - left * 60e3).toISOString())}` : `Response overdue by ${elapsed(new Date(Date.now() + left * 60e3).toISOString())}`;
  };
  return (
    <Panel className="gpi-table">
      <div className="gpi-recalls-head">
        <SegmentedControl
          label="Recall direction"
          size="sm"
          options={[
            { value: 'Inward', label: `Incoming recalls (${recalls.filter((r) => r.direction === 'Inward').length})` },
            { value: 'Outward', label: `Outgoing recalls (${recalls.filter((r) => r.direction === 'Outward').length})` },
          ]}
          value={side}
          onChange={setSide}
        />
      </div>
      <DataTable
        rows={list}
        pageSize={10}
        compact
        onRowClick={(r) => navigate(paymentPath(r.uetr))}
        empty={<EmptyState icon={SearchX} title="No recalls" description={side === 'Inward' ? 'No bank has asked us to return a payment.' : 'We have not asked for any payment back.'} />}
        columns={[
          { key: 'sn', header: 'S/N', width: 48, sortable: false, render: (_, i) => i + 1 },
          {
            key: 'reference',
            header: 'Payment',
            render: (r) => (
              <span className="gpi-two">
                <b className="code-link">{r.reference}</b>
                <small>{r.customer}</small>
              </span>
            ),
          },
          {
            key: 'counterpartyBank',
            header: 'Other bank',
            render: (r) => (
              <span className="gpi-two">
                <span>{r.counterpartyBank}</span>
                <small>{r.counterpartyBic}</small>
              </span>
            ),
          },
          { key: 'amount', header: 'Amount', align: 'right', render: (r) => <span className="num">{fmtMoney(r.currency, r.amount)}</span> },
          {
            key: 'reason',
            header: 'Reason',
            wrap: true,
            render: (r) => (
              <span className="gpi-two">
                <b>{r.reason}</b>
                <small>{RECALL_REASONS[r.reason]}</small>
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (r) => (
              <span className="gpi-two">
                <StatusPill status={r.status === 'Declined' ? 'Declined by supervisor' : r.status === 'Waiting for answer' ? 'Awaiting response' : r.status} />
                {r.status === 'Awaiting approval' && <small>In My Work · {r.taskReference}</small>}
                {r.direction === 'Inward' && r.status === 'Waiting for answer' && <small className="gpi-red">{dueIn(r)}</small>}
              </span>
            ),
          },
          {
            key: 'requestedAt',
            header: 'Requested',
            render: (r) => (
              <span className="gpi-two">
                <span>{fmtStamp(r.requestedAt)}</span>
                <small>{r.requestedBy}</small>
              </span>
            ),
          },
          {
            key: 'actions',
            header: <span className="sr-only">Action</span>,
            width: 40,
            align: 'right',
            sortable: false,
            render: (r) => (
              <Menu
                label={`Actions for ${r.reference}`}
                triggerClassName="row-action"
                trigger={<MoreVertical size={16} />}
                items={[
                  { label: r.direction === 'Inward' && r.status === 'Waiting for answer' ? 'Answer recall' : 'View payment', icon: Eye, onClick: () => navigate(paymentPath(r.uetr)) },
                  ...(r.status === 'Awaiting approval' ? [{ label: 'Open in My Work', icon: Inbox, onClick: () => navigate('/home') }] : []),
                  ...(r.direction === 'Outward' && r.status === 'Waiting for answer'
                    ? [
                        {
                          label: 'Simulate Their Answer',
                          icon: Radar,
                          onClick: () => {
                            gpiActions.simulateAnswer(r.id);
                            toast(`${r.counterpartyBank} answered the recall.`, { title: 'Recall answered' });
                          },
                        },
                      ]
                    : []),
                ]}
              />
            ),
          },
        ]}
      />
    </Panel>
  );
}

/* ---------- the dialogs a row or the payment page opens ---------- */

function useGpiDialogs() {
  const toast = useToast();
  const navigate = useNavigate();
  const [dlg, setDlg] = useState(null); // { kind, payment | recall }
  const open = (kind, payment) => setDlg({ kind, payment });
  const close = () => setDlg(null);
  const node = (
    <>
      {dlg?.kind === 'recall' && (
        <RecallModal
          payment={dlg.payment}
          onClose={close}
          onSubmitted={() => {
            close();
            toast('It is in My Work for approval.', { title: 'Submitted for approval' });
          }}
        />
      )}
      {dlg?.kind === 'pending' && (
        <MarkPendingModal
          payment={dlg.payment}
          onClose={close}
          onDone={(g) => {
            close();
            toast(`The sender sees ACSP ${g}: ${GPI_REASONS[g]}.`, { title: 'Marked pending' });
          }}
        />
      )}
      {dlg?.kind === 'return' && (
        <RejectReturnModal
          payment={dlg.payment}
          onClose={close}
          onDone={(ref) => {
            close();
            toast(`${ref} · It is in My Work for approval.`, { title: 'Submitted for approval' });
          }}
        />
      )}
      {(dlg?.kind === 'accept' || dlg?.kind === 'rejectRecall') && (
        <AnswerRecallModal
          recall={dlg.payment}
          accept={dlg.kind === 'accept'}
          onClose={close}
          onDone={() => {
            close();
            toast(dlg.kind === 'accept' ? 'The payment is Returned; funds go back by pacs.004.' : 'The other bank is told it is rejected.', { title: dlg.kind === 'accept' ? 'Recall accepted' : 'Recall rejected' });
          }}
        />
      )}
      {dlg?.kind === 'credit' && (
        <Modal
          open
          size="md"
          title="Confirm Credit"
          description={`Post ${fmtMoney(dlg.payment.currency, dlg.payment.instructedAmount)} to ${dlg.payment.customer}. Egora reports ACCC to the Tracker.`}
          onClose={close}
          actions={
            <>
              <Button variant="neutral" block={false} onClick={close}>
                Cancel
              </Button>
              <Button
                block={false}
                onClick={() => {
                  gpiActions.confirmCredit(dlg.payment.uetr);
                  close();
                  toast(`${dlg.payment.customer} credited; ACCC reported to the Tracker.`, { title: 'Credit confirmed' });
                }}
              >
                Confirm Credit
              </Button>
            </>
          }
        />
      )}
    </>
  );
  return { open, node, navigate };
}

/* ---------- GPI Tracker (tabs) ---------- */

export function GpiTrackerPage() {
  const [params, setParams] = useSearchParams();
  const rows = useGpiRows();
  const recalls = useGpiRecalls();
  const limits = useGpiLimits();
  const { open, node } = useGpiDialogs();
  // Overview on the first visit; afterwards the last tab used
  const tab = params.get('tab') ?? store.get(TAB_KEY, 'overview');
  const status = params.get('status') ?? ALL;
  const setTab = (t, s) => {
    store.set(TAB_KEY, t);
    setParams(s && s !== ALL ? { tab: t, status: s } : { tab: t }, { replace: true });
  };
  const setStatus = (s) => setTab(tab, s);

  const out = rows.filter((r) => r.direction === 'Outward');
  const inc = rows.filter((r) => r.direction === 'Inward');
  const outToAct = out.filter((r) => r.breach || r.actionDue).length;
  const incToAct = inc.filter((r) => r.breach || r.actionDue).length;
  const onUs = recalls.filter((r) => r.direction === 'Inward' && r.status === 'Waiting for answer').length;
  const label = (text, total, act, actText) => (
    <>
      {text}
      <span className="tabs__count">{total}</span>
      {act > 0 && (
        <span className="tabs__count tabs__count--error" title={`${act} ${actText}`}>
          {act}
        </span>
      )}
    </>
  );

  return (
    <div className="msg-page gpi-page">
      <PageHeader
        backTo={MESSAGING_HOME}
        title={
          <span className="gpi-title">
            GPI Tracker
            <Tip text="Follow each payment through the banks, see where it is held, answer recalls both ways, and act on what is late." />
          </span>
        }
      />
      <Panel className="gpi-tabs">
        <Tabs
          label="GPI Tracker"
          value={tab}
          onChange={(t) => setTab(t)}
          tabs={[
            { value: 'overview', label: 'Overview', title: 'Overview' },
            { value: 'outgoing', label: label('Outgoing payments', out.length, outToAct, 'to act on'), title: `Outgoing payments · ${outToAct} to act on` },
            { value: 'incoming', label: label('Incoming payments', inc.length, incToAct, 'to act on'), title: `Incoming payments · ${incToAct} to act on` },
            { value: 'recalls', label: label('Recalls', recalls.length, onUs, 'waiting on us'), title: `Recalls · ${onUs} waiting on us` },
          ]}
        />
      </Panel>
      {tab === 'overview' && <Overview rows={rows} recalls={recalls} limits={limits} goTo={setTab} open={open} />}
      {tab === 'outgoing' && <PaymentsTable rows={out} direction="Outward" status={status} setStatus={setStatus} open={open} recalls={recalls} />}
      {tab === 'incoming' && <IncomingTab rows={rows} status={status} setStatus={setStatus} open={open} recalls={recalls} />}
      {tab === 'recalls' && <RecallsTab rows={rows} recalls={recalls} />}
      {node}
    </div>
  );
}

/* ---------- a payment (spec §5.6) ---------- */

const HOP_TONE = { 'Passed on': 'green', 'With this bank now': 'purple', Credited: 'green', Rejected: 'red', 'Not reached yet': 'slate', "Can't track": 'amber' };

function Journey({ p }) {
  return (
    <Panel
      className="gpi-journey"
      title="Journey"
      actions={
        <span className="gpi-journey__sum">
          {p.hops.length} banks · {reportedCount(p)} reported
        </span>
      }
    >
      <ol className="gpi-hops">
        {p.hops.map((h, i) => {
          const state = hopState(p, i);
          return (
            <li key={`${h.bic}-${i}`} className={`gpi-hop gpi-hop--${HOP_TONE[state]}`}>
              <span className="gpi-hop__mark">{i + 1}</span>
              <div className="gpi-hop__card">
                <div className="gpi-hop__top">
                  <b>{h.bank}</b>
                  <span className="gpi-bic">{h.bic}</span>
                  <span className="gpi-role">{h.role === 'Our bank' && p.direction === 'Inward' ? 'Our bank · Beneficiary bank' : h.role}</span>
                  <span className={`gpi-gpi${h.onGpi ? '' : ' is-off'}`}>{h.onGpi ? 'on gpi' : 'not on gpi'}</span>
                  <StatusPill status={state} tone={HOP_TONE[state]} />
                </div>
                <div className="gpi-hop__meta">
                  {h.at && <span>Reported {fmtStamp(h.at)}</span>}
                  {h.status && (
                    <span>
                      {h.status}
                      {h.reason ? ` ${h.reason}` : ''} · {h.status === 'ACSP' ? GPI_REASONS[h.reason] ?? 'Accepted and passed on' : h.status === 'RJCT' ? REJECT_REASONS[h.reason] ?? 'Rejected' : 'Credited to the beneficiary'}
                    </span>
                  )}
                  {h.deducted > 0 && <span>Charges taken {fmtMoney(p.currency, h.deducted)}</span>}
                  {!h.status && <span>{state === "Can't track" ? 'Tracking stops after a bank not on gpi' : 'Nothing reported yet'}</span>}
                  {h.explicit && <span>Reported by us</span>}
                </div>
                {h.note && <p className="gpi-hop__note">{h.note}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      {p.returnHops?.length > 0 && (
        <div className="gpi-return">
          <h3>
            <Undo2 size={15} strokeWidth={2} />
            Return Journey
          </h3>
          <ol className="gpi-back">
            {p.returnHops.map((h, i) => (
              <Fragment key={`${h.bic}-r${i}`}>
                {i > 0 && (
                  <li className="gpi-back__arrow" aria-hidden="true">
                    <ArrowLeft size={14} strokeWidth={2.2} />
                  </li>
                )}
                <li className="gpi-back__stop">
                  <b>{h.bank}</b>
                  <span className="gpi-bic">{h.bic}</span>
                  <span>{h.step}</span>
                  {h.reason && (
                    <span>
                      {h.reason} · {REJECT_REASONS[h.reason] ?? RECALL_REASONS[h.reason] ?? ''}
                    </span>
                  )}
                  {h.deducted > 0 && <span>Charges {fmtMoney(p.currency, h.deducted)}</span>}
                  {h.amount != null && <b className="gpi-back__amt">{fmtMoney(p.currency, h.amount)}</b>}
                  <small>{fmtStamp(h.at)}</small>
                </li>
              </Fragment>
            ))}
          </ol>
        </div>
      )}
    </Panel>
  );
}

export function GpiPaymentPage() {
  const { uetr } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const rows = useGpiRows();
  const recalls = useGpiRecalls();
  const limits = useGpiLimits();
  const { open, node } = useGpiDialogs();
  const [q, setQ] = useState('');
  const [doc, setDoc] = useState(null);
  const [declining, setDeclining] = useState(null); // { kind: 'recall' | 'return', id }
  const p = rows.find((r) => r.uetr === uetr);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => !s || `${r.ourReference} ${r.customer} ${r.counterparty} ${r.uetr}`.toLowerCase().includes(s));
  }, [rows, q]);

  if (!p) {
    return (
      <div className="msg-page country-page gpi-page">
        <PageHeader backTo={GPI_BASE} title="Payment" />
        <Panel>
          <EmptyState icon={SearchX} title="Payment not found" description="Go back to the GPI Tracker to pick another." />
        </Panel>
      </div>
    );
  }

  const out = p.direction === 'Outward';
  const status = baseStatus(p);
  const myRecalls = recallsOf(p.uetr, recalls);
  const openRecall = openRecallOf(p.uetr, recalls);
  const incomingRecall = myRecalls.find((r) => r.direction === 'Inward' && r.status === 'Waiting for answer');
  const ourRecall = [...myRecalls].reverse().find((r) => r.direction === 'Outward');
  const withUs = isWithUs(p);
  const ourHop = p.hops.find((h) => h.role === 'Our bank');
  const reject = p.inward?.reject;
  const supervisor = (by) => by !== PEOPLE.me; // nobody approves their own request
  const titleText = `${fmtMoney(p.currency, p.instructedAmount)} ${out ? 'to' : 'for'} ${out ? p.counterparty : p.customer}`;
  const credited = status === 'Credited' ? fmtMoney(p.currency, p.creditedAmount ?? p.instructedAmount - takenOnTheWay(p)) : status === 'Returned' || status === 'Rejected' ? 'Nothing (returned)' : '—';
  const items = [...p.activity].reverse().map((a) => ({ key: a.key, title: a.title, by: a.by, at: a.at, time: fmtStamp(a.at), note: a.note, fresh: a.fresh }));
  const withUsFor = withUs ? elapsed(p.hops[holderIndex(p) - 1]?.at ?? ourHop.at) : '';

  // banners (spec §5.6 item 3), most urgent first
  const banners = [];
  if (incomingRecall) {
    banners.push(
      <Callout
        key="inrecall"
        tone="danger"
        title={`${incomingRecall.counterpartyBank} asks us to recall this payment`}
        actions={
          <>
            <Button variant="neutral" block={false} className="btn--sm" onClick={() => open('rejectRecall', incomingRecall)}>
              Reject
            </Button>
            <Button block={false} className="btn--sm" onClick={() => open('accept', incomingRecall)}>
              Accept
            </Button>
          </>
        }
      >
        {incomingRecall.reason} · {RECALL_REASONS[incomingRecall.reason]}. “{incomingRecall.note}”
      </Callout>
    );
  }
  // every alert on the payment in one banner: the labels as the title, each fix once, one action
  const alerts = p.flags.filter((f) => f.kind !== 'PENDING');
  const withUsBanner = withUs && !reject; // the with-us banner carries its own alerts
  if (alerts.length && !withUsBanner) {
      const holder = p.hops[holderIndex(p)];
      const ours = holder?.role === 'Our bank';
      const f = { kind: 'alerts', breach: alerts.some((a) => a.breach), label: alerts.map((a) => a.label).join(' · '), fix: [...new Set(alerts.map((a) => a.fix))].join(' ') };
      banners.push(
        <Callout
          key={f.kind}
          tone={f.breach ? 'danger' : 'warning'}
          title={f.label}
          actions={
            ours ? (
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => navigate('/home')}>
                Open in My Work
              </Button>
            ) : holder ? (
              <Button
                variant="neutral"
                block={false}
                className="btn--sm"
                onClick={() => {
                  gpiActions.chase(p.uetr, holder.bank);
                  toast(`A chase to ${holder.bank} is in the Activity.`, { title: 'Chase logged' });
                }}
              >
                Chase {holder.bank}
              </Button>
            ) : null
          }
        >
          {f.fix}
        </Callout>
      );
  }
  if (p.duplicateOf) {
    banners.push(
      <Callout key="dup" tone="warning" title={`Possible duplicate of ${p.duplicateOf.ref}`} actions={<Button variant="neutral" block={false} className="btn--sm" onClick={() => navigate(paymentPath(p.duplicateOf.uetr))}>View it</Button>}>
        {p.duplicateOf.why}
      </Callout>
    );
  }
  if (withUsBanner) {
    banners.push(
      <Callout
        key="withus"
        tone={alerts.some((a) => a.breach) ? 'danger' : 'info'}
        title={p.inward?.pending ? `It is with us · pending (${p.inward.pending.reason})` : `It is with us · ${withUsFor}`}
      >
        {p.inward?.pending
          ? `${GPI_REASONS[p.inward.pending.reason]}. “${p.inward.pending.note}” The confirmation countdown is stopped.`
          : ourHop.reason === 'G004'
            ? 'Funds not matched in our nostro yet (ACSP G004 reported); match them before Confirm Credit.'
            : `Funds matched (ACSP G002 reported). Confirm the credit within ${limits.inboundMin} min of arrival.`}
        {alerts.filter((a) => a.kind !== 'NOSTRO' && a.kind !== 'OUR_DUE').map((a) => ` ${a.label}.`)}
        <div className="gpi-callout-actions">
            {ourHop.reason === 'G004' && !p.inward?.pending && (
              <Button
                variant="neutral"
                block={false}
                className="btn--sm"
                onClick={() => {
                  gpiActions.matchNostro(p.uetr);
                  toast('ACSP G002 reported to the Tracker.', { title: 'Nostro entry matched' });
                }}
              >
                Match Nostro Entry
              </Button>
            )}
            <Button variant="neutral" block={false} className="btn--sm" onClick={() => open('pending', p)}>
              Mark Pending
            </Button>
            <Button variant="neutral" block={false} className="btn--sm" onClick={() => open('return', p)}>
              Reject and Return
            </Button>
            <span title={ourHop.reason === 'G004' && !p.inward?.pending ? 'Match the nostro entry first' : undefined}>
              <Button block={false} className="btn--sm" disabled={ourHop.reason === 'G004' && !p.inward?.pending} onClick={() => open('credit', p)}>
                Confirm Credit
              </Button>
            </span>
        </div>
      </Callout>
    );
  }
  if (ourRecall) {
    const stage = {
      'Awaiting approval': supervisor(ourRecall.requestedBy) ? 'Waiting for the payments supervisor in My Work' : 'Waiting for the payments supervisor in My Work (you asked, so someone else approves)',
      'Waiting for answer': 'Sent · awaiting their response',
      Accepted: 'Accepted: payment stopped',
      Rejected: 'Rejected: already credited, raise a case',
      Declined: `Declined by the payments supervisor${ourRecall.answerNote ? `: ${ourRecall.answerNote}` : ''}`,
    }[ourRecall.status];
    banners.push(
      <Callout
        key="ourrecall"
        tone={ourRecall.status === 'Accepted' ? 'success' : ourRecall.status === 'Rejected' || ourRecall.status === 'Declined' ? 'danger' : 'warning'}
        title={`Our recall (${ourRecall.reason}) · ${recallLabel(ourRecall)}`}
        actions={
          ourRecall.status === 'Awaiting approval' && supervisor(ourRecall.requestedBy) ? (
            <>
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => setDeclining({ kind: 'recall', id: ourRecall.id })}>
                Decline
              </Button>
              <Button
                block={false}
                className="btn--sm"
                onClick={() => {
                  gpiActions.decideRecall(ourRecall.id, true);
                  toast(`Sent to ${ourRecall.counterpartyBank}; awaiting their response.`, { title: 'Recall approved' });
                }}
              >
                Approve
              </Button>
            </>
          ) : ourRecall.status === 'Waiting for answer' ? (
            <Button
              variant="neutral"
              block={false}
              className="btn--sm"
              onClick={() => {
                gpiActions.simulateAnswer(ourRecall.id);
                toast(`${ourRecall.counterpartyBank} answered the recall.`, { title: 'Recall answered' });
              }}
            >
              Simulate Their Answer
            </Button>
          ) : null
        }
      >
        {stage}. Asked by {ourRecall.requestedBy} on {fmtStamp(ourRecall.requestedAt)} · {ourRecall.taskReference}
      </Callout>
    );
  }
  if (reject) {
    banners.push(
      <Callout
        key="ourreturn"
        tone={reject.state === 'Approved' ? 'danger' : reject.state === 'Declined' ? 'info' : 'warning'}
        title={`Our return (${reject.reason}) · ${reject.state === 'Awaiting approval' ? 'Awaiting approval' : reject.state}`}
        actions={
          reject.state === 'Awaiting approval' && supervisor(reject.by) ? (
            <>
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => setDeclining({ kind: 'return' })}>
                Decline
              </Button>
              <Button
                block={false}
                className="btn--sm"
                onClick={() => {
                  gpiActions.decideReturn(p.uetr, true);
                  toast('RJCT reported; the payment is returned less our charges.', { title: 'Return approved' });
                }}
              >
                Approve
              </Button>
            </>
          ) : null
        }
      >
        {REJECT_REASONS[reject.reason]} · “{reject.note}” · {reject.taskReference}
        {reject.state === 'Awaiting approval' ? ' · in My Work for the payments supervisor' : ''}
      </Callout>
    );
  }
  if (status === 'Returned' && out) {
    const ret = p.messages.find((m) => m.type === 'pacs.004' || m.type === 'MT103 RETN');
    banners.push(
      <Callout key="returned" tone="danger" title={`Returned · ${fmtMoney(p.currency, p.returnedAmount)} back`} actions={ret && <Button variant="neutral" block={false} className="btn--sm" onClick={() => setDoc(ret)}>View SWIFT Message</Button>}>
        Charges {fmtMoney(p.currency, takenOnTheWay(p))} · {p.returnHops[0].reason ? `${p.returnHops[0].reason} ${REJECT_REASONS[p.returnHops[0].reason] ?? RECALL_REASONS[p.returnHops[0].reason] ?? ''} · ` : ''}
        {p.returnNote}
      </Callout>
    );
  }

  return (
    <div className="msg-page country-page gpi-page">
      <PageHeader
        backTo={GPI_BASE}
        title="Payment"
        actions={
          <div className="country-actions">
            {!out && p.inflowPaymentId && (
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => navigate('/configuration/settlement?tab=transfers')}>
                Open payment
              </Button>
            )}
            {out && p.dealRef && (
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => navigate(dealPath(p.dealRef))}>
                Open deal
              </Button>
            )}
            <Button
              variant="neutral"
              block={false}
              className="btn--sm"
              onClick={() => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([journeyText(p)], { type: 'application/pdf' }));
                a.download = `${p.ourReference}_journey.pdf`;
                a.click();
                toast(`${p.ourReference}`, { title: 'Journey downloaded' });
              }}
            >
              <Download size={14} />
              Download PDF
            </Button>
            {out && gpiActions.canRecall(p, recalls) && (
              <Button block={false} className="btn--sm" onClick={() => open('recall', p)}>
                <Undo2 size={14} />
                {gpiActions.recallTitle(p)}
              </Button>
            )}
          </div>
        }
      />
      <div className="country-split">
        <aside className="country-mini" aria-label="Payments">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search reference, customer or UETR…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((r) => (
              <li key={r.uetr}>
                <button type="button" className={`picker__item${r.uetr === p.uetr ? ' is-current' : ''}`} aria-current={r.uetr === p.uetr ? 'true' : undefined} onClick={() => navigate(paymentPath(r.uetr))}>
                  <span className="picker__title country-mini__name">
                    <span className="country-mini__name-text">{r.ourReference}</span>
                  </span>
                  <span className="picker__subtitle">
                    {r.direction === 'Outward' ? 'Out' : 'In'} · {fmtMoney(r.currency, r.instructedAmount)} · {r.status}
                  </span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="country-mini__none">No payments match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={p.uetr}>
          <RecordHero
            visual={out ? <ArrowUpRight size={26} strokeWidth={1.7} /> : <ArrowDownLeft size={26} strokeWidth={1.7} />}
            tag={`${out ? 'Outward' : 'Inward'} · ${p.messageType}`}
            title={titleText}
            subtitle={`Paid by ${out ? p.customer : p.counterparty} · reference ${p.ourReference} · started ${fmtStamp(p.startedAt)}`}
            status={p.status}
            highlights={[{ icon: Fingerprint, text: `UETR ${p.uetr}` }]}
          />
          <FactCards
            facts={[
              { label: 'Instructed', value: fmtMoney(p.currency, p.instructedAmount), icon: Send, tone: 'purple' },
              { label: 'Taken by banks on the way', value: fmtMoney(p.currency, takenOnTheWay(p)), icon: Gauge, tone: 'amber' },
              { label: 'Credited', value: credited, icon: CheckCircle2, tone: 'green' },
              { label: 'Total time', value: p.totalTime || 'Still moving', icon: Clock3, tone: 'blue' },
            ]}
          />
          {p.currency !== 'NGN' && <p className="gpi-fx">≈ NGN {Math.round(p.instructedAmount * (TO_NGN[p.currency] ?? 1)).toLocaleString('en-US')} at {TO_NGN[p.currency]?.toLocaleString('en-US')} NGN/{p.currency}</p>}
          {banners}
          <Journey p={p} />

          <Panel className="gpi-table" title="Tracker Updates" count={p.hops.filter((h) => h.status).length}>
            <DataTable
              rows={p.hops.map((h, i) => ({ ...h, id: i })).filter((h) => h.status)}
              pageSize={10}
              compact
              empty={<EmptyState icon={SearchX} title="No updates yet" />}
              columns={[
                { key: 'bank', header: 'Bank', render: (h) => <span className="gpi-two"><span>{h.bank}</span><small>{h.bic}</small></span> },
                { key: 'status', header: 'Status', render: (h) => <b>{h.status}{h.reason ? ` ${h.reason}` : ''}</b> },
                { key: 'at', header: 'Reported', render: (h) => <span className="muted">{fmtStamp(h.at)}</span> },
                { key: 'meaning', header: 'Meaning', wrap: true, render: (h) => (h.status === 'ACSP' ? GPI_REASONS[h.reason] ?? 'Accepted and passed on' : h.status === 'RJCT' ? `Rejected · ${REJECT_REASONS[h.reason] ?? h.reason}` : 'Credited to the beneficiary') },
              ]}
            />
          </Panel>

          <Panel className="gpi-table" title="SWIFT Messages" count={p.messages.length}>
            <DataTable
              rows={p.messages}
              pageSize={10}
              compact
              onRowClick={setDoc}
              empty={<EmptyState icon={SearchX} title="No messages" />}
              columns={[
                { key: 'type', header: 'Message', render: (m) => <span className="gpi-two"><b className="code-link">{m.type}</b><small>{m.name}</small></span> },
                { key: 'direction', header: 'Direction' },
                { key: 'summary', header: 'About', wrap: true },
                { key: 'at', header: 'Date', render: (m) => <span className="muted">{fmtStamp(m.at)}</span> },
                {
                  key: 'view',
                  header: <span className="sr-only">View</span>,
                  width: 60,
                  align: 'right',
                  sortable: false,
                  render: (m) => (
                    <button type="button" className="gpi-eye" aria-label={`View ${m.type}`} title="View" onClick={(e) => (e.stopPropagation(), setDoc(m))}>
                      <Eye size={17} strokeWidth={1.7} absoluteStrokeWidth />
                    </button>
                  ),
                },
              ]}
            />
          </Panel>

          {SHOW_LINKED_CARD && (
            <Panel title="Linked in Egora">
              <ul className="gpi-linked">
                <li>Message · {p.messageType} {p.ourReference}</li>
                {p.transferRef && <li>Settlement transfer · {p.transferRef}</li>}
                {p.dealRef && <li>Deal · {p.dealRef}</li>}
                {p.duplicateOf && <li className="gpi-red">Possible duplicate · {p.duplicateOf.ref}</li>}
              </ul>
            </Panel>
          )}
          <RecordActivity items={items} seeded={false} extraTab={{ key: 'swift', label: 'SWIFT', render: () => <GpiSwiftComposer payment={findGpiPayment(p.uetr)} /> }} />
        </div>
      </div>
      <SwiftDocDrawer doc={doc} onClose={() => setDoc(null)} />
      {declining && (
        <DeclineModal
          title={declining.kind === 'recall' ? 'Decline recall' : 'Decline return'}
          onClose={() => setDeclining(null)}
          onDecline={(note) => {
            if (declining.kind === 'recall') gpiActions.decideRecall(declining.id, false, note);
            else gpiActions.decideReturn(p.uetr, false, note);
            setDeclining(null);
            toast('The request is closed and the maker is told why.', { title: 'Declined' });
          }}
        />
      )}
      {node}
    </div>
  );
}