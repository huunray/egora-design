import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Code2,
  Copy,
  Eye,
  FilePen,
  FileText,
  Info,
  MoreVertical,
  Plus,
  RefreshCw,
  RotateCcw,
  SearchX,
  Send,
  ShieldCheck,
  Undo2,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import { FieldGrid } from '../components/DetailSection.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Callout from '../components/Callout.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import SearchSelectField from '../components/SearchSelectField.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { Code, SwiftView } from '../components/MessageDrawer.jsx';
import { useToast } from '../components/Toast.jsx';
import { dealPath } from '../config/dealProducts.js';
import { useDeals } from '../data/deals.js';
import { useTransfers } from '../data/settlement.js';
import { BANKS, BUILDER_GROUPS, MESSAGE_TYPES, OUR_BANK, PEOPLE, ROLE_OF, bankByBic, bankName, fmtDay, fmtMoney, fmtStamp, messageName, messageType } from '../data/messaging/common.js';
import {
  OUTGOING_BASE,
  STATUS_LABEL,
  TABS,
  approve,
  builderPath,
  findOutgoing,
  outgoingPath,
  resend,
  returnToDraft,
  saveDraft,
  statusLabel,
  submitForApproval,
  useOutgoing,
} from '../data/messaging/outgoing.js';
import {
  BUILDER_TYPES,
  bicForCounterparty,
  buildMessage,
  checkMessage,
  fieldsOf,
  isPaymentType,
  mtCodeOf,
  mxCodeOf,
  optOf,
  parsePasted,
  preferredFormat,
  readableFields,
  sampleValues,
  shownTag,
} from '../data/messaging/outgoingTypes.js';
import { uetrFrom } from '../data/messaging/common.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './MessagingPages.css';
import './OutgoingMessages.css';

/*
 * Messaging › Outgoing Messages (spec §8): the list with its six tabs, a message's page (Readable / SWIFT, the
 * dual-control release, SWIFT's ACK or NAK) and the message builder (form, live preview and checks).
 */

const TRANSFERS_BASE = '/configuration/settlement/transfers';
const instrumentPath = (m) => (m.instrumentKind === 'transfer' ? `${TRANSFERS_BASE}/${m.instrumentReference}` : dealPath(m.instrumentReference));
const copy = (text) => navigator.clipboard?.writeText(text).catch(() => {});
const two = (main, sub) => (
  <span className="out-two">
    <span>{main}</span>
    {sub && <small>{sub}</small>}
  </span>
);
const shortMoney = (ccy, n) => (Number.isInteger(Number(n)) ? `${ccy} ${Number(n).toLocaleString('en-US')}` : fmtMoney(ccy, n));
const SORTS = [
  { value: 'oldest', label: 'Oldest First' },
  { value: 'ref', label: 'Reference: A to Z' },
  { value: 'type', label: 'Type: A to Z' },
];
const RETURN_REASONS = ['Wrong receiver', 'Wrong amount or value date', 'Missing or wrong field', 'Not needed any more', 'Other'];

/* ---------- the list ---------- */

export function OutgoingListPage() {
  const list = useOutgoing();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'all';
  const [q, setQ] = useState('');
  const [type, setType] = useState(ALL);
  const [sort, setSort] = useState(ALL); // ALL = Newest First

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.value, t.status ? list.filter((m) => m.status === t.status).length : list.length])), [list]);
  const types = useMemo(() => [...new Set(list.map((m) => m.messageType))].sort(), [list]);
  const rows = useMemo(() => {
    const status = TABS.find((t) => t.value === tab)?.status;
    const s = q.trim().toLowerCase();
    const out = list.filter(
      (m) =>
        (!status || m.status === status) &&
        (type === ALL || m.messageType === type) &&
        (!s || `${m.reference} ${m.messageType} ${m.messageName} ${m.counterpartyBank} ${m.counterpartyBic} ${m.instrumentReference} ${m.instrumentCustomer}`.toLowerCase().includes(s))
    );
    const when = (m) => m.updatedAt ?? m.at ?? '';
    const by = {
      [ALL]: (a, b) => (when(a) < when(b) ? 1 : -1),
      oldest: (a, b) => (when(a) > when(b) ? 1 : -1),
      ref: (a, b) => String(a.reference).localeCompare(String(b.reference)),
      type: (a, b) => String(a.messageType).localeCompare(String(b.messageType)) || (when(a) < when(b) ? 1 : -1),
    }[sort];
    return [...out].sort(by);
  }, [list, tab, q, type, sort]);

  const open = (m) => navigate(m.status === 'Draft' ? builderPath(m.id) : outgoingPath(m.id));
  const exportCsv = () => {
    const head = ['S/N', 'Reference', 'Type', 'Name', 'Sent by', 'To', 'BIC', 'Instrument', 'Amount', 'Status', 'Date'];
    const body = rows.map((m, i) => [i + 1, m.reference, m.messageType, m.messageName, m.source, m.counterpartyBank, m.counterpartyBic, m.instrumentReference, m.amount != null ? fmtMoney(m.currency, m.amount) : '', statusLabel(m), fmtStamp(m.updatedAt ?? m.at)]);
    const csv = [head, ...body].map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `outgoing-messages-${tab}.csv`;
    a.click();
    toast('Export ready');
  };

  const columns = [
    { key: 'sn', header: 'S/N', width: 44, sortable: false, render: (m, i) => <span className="muted">{i + 1}</span> },
    { key: 'reference', header: 'Reference', render: (m) => <span className="out-ref">{m.reference || '—'}</span> },
    { key: 'messageType', header: 'Type', render: (m) => <span className="out-clamp out-clamp--type" title={m.messageName}>{two(<span className="out-code">{m.messageType}</span>, m.messageName)}</span> },
    { key: 'source', header: 'Sent by' },
    { key: 'counterpartyBank', header: 'To', render: (m) => <span className="out-clamp" title={m.counterpartyBank}>{two(m.counterpartyBank, m.counterpartyBic)}</span> },
    {
      key: 'instrumentReference',
      header: 'Instrument',
      render: (m) =>
        m.instrumentReference ? (
          <Link className="cell-link" to={instrumentPath(m)} onClick={(e) => e.stopPropagation()}>
            {m.instrumentReference}
          </Link>
        ) : (
          <span className="muted">—</span>
        ),
    },
    { key: 'status', header: 'Status', sortValue: (m) => statusLabel(m), render: (m) => <StatusPill status={m.status} label={statusLabel(m)} /> },
    { key: 'updatedAt', header: 'Date', sortValue: (m) => m.updatedAt ?? m.at, render: (m) => <span className="muted">{fmtStamp(m.updatedAt ?? m.at)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (m) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${m.reference}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              m.status === 'Waiting for approval' ? { label: 'Review & Approve', icon: ShieldCheck, onClick: () => navigate(outgoingPath(m.id)) } : { label: m.status === 'Draft' ? 'Edit Draft' : 'View Message', icon: m.status === 'Draft' ? FilePen : Eye, onClick: () => open(m) },
              ...(m.status === 'Rejected' ? [{ label: 'Edit & resend', icon: RotateCcw, onClick: () => navigate(builderPath(m.id)) }] : []),
              ...(m.status === 'Sent'
                ? [
                    {
                      label: 'Resend',
                      icon: RotateCcw,
                      onClick: () => {
                        resend(m.id);
                        toast(`${m.messageType} ${m.reference} goes back through approval.`, { title: 'Submitted for Approval' });
                      },
                    },
                  ]
                : []),
              ...(m.instrumentReference ? [{ label: 'Open Instrument', icon: FileText, onClick: () => navigate(instrumentPath(m)) }] : []),
              { label: 'Copy Reference', icon: Copy, onClick: () => (copy(m.reference), toast('Reference copied')) },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="msg-page out-page">
      <PageHeader
        title="Outgoing Messages"
        actions={
          <Button block={false} onClick={() => navigate(builderPath())}>
            <Plus size={16} />
            New Outgoing Message
          </Button>
        }
      />
      <Panel className="out-list">
        <Tabs
          label="Outgoing messages"
          tabs={TABS.map((t) => ({ value: t.value, label: t.label, count: counts[t.value], error: (t.value === 'waiting' || t.value === 'failed') && counts[t.value] > 0 }))}
          value={tab}
          onChange={(v) => setParams(v === 'all' ? {} : { tab: v }, { replace: true })}
        />
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search reference, type, bank, BIC or instrument…"
          filters={[
            { key: 'type', label: 'Type', value: type, options: types.map((c) => ({ value: c, label: `${c} – ${messageName(c)}` })), allLabel: 'All Message Types', onChange: setType },
            { key: 'sort', label: 'Sort', value: sort, options: SORTS, allLabel: 'Newest First', onChange: setSort },
          ]}
          onExport={exportCsv}
          actions={
            <IconButton label="Refresh" variant="outline" onClick={() => toast('List refreshed')}>
              <RefreshCw size={16} />
            </IconButton>
          }
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={open}
          empty={<EmptyState icon={SearchX} title="No messages here" description="Try a different search, type or tab." />}
        />
      </Panel>
    </div>
  );
}

/* ---------- a message's page: the messages on the left, the message on the right ---------- */

function ReturnDialog({ open, onClose, onReturn }) {
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (open) {
      setReason(RETURN_REASONS[0]);
      setNote('');
      setTried(false);
    }
  }, [open]);
  const missing = reason === 'Other' && !note.trim();
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={Undo2}
      title="Return to the maker"
      size="md"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={() => (setTried(true), !missing && onReturn(reason, note.trim()))}>
            Return
          </Button>
        </>
      }
    >
      <SelectField label="Reason" required options={RETURN_REASONS} value={reason} onChange={(e) => setReason(e.target.value)} />
      <TextAreaField label="Comment" rows={3} maxLength={300} value={note} error={tried && missing ? 'Explain why it goes back.' : undefined} onChange={(e) => setNote(e.target.value)} />
    </Modal>
  );
}

function RawStrip({ text }) {
  return <pre className="out-raw">{text}</pre>;
}

// the message for SwiftView: its readable fields (plain language) and its text (what is sent), one chip per form
export function swiftOf(m, readable) {
  const mx = String(m.rawContent ?? '').trim().startsWith('<');
  return {
    type: m.messageType,
    fields: readable.map((r, i) => ({ id: i, tag: mx ? undefined : r.tag, name: r.name, value: r.value })),
    amount: m.amount ?? null,
    currency: m.currency,
    trn: m.reference,
    uetr: m.uetr,
    raws: [{ label: m.messageType, body: m.rawContent ?? '' }],
  };
}

export function OutgoingMessagePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const list = useOutgoing();
  const m = list.find((x) => x.id === id);
  const [q, setQ] = useState('');
  const [returning, setReturning] = useState(false);
  const [showConf, setShowConf] = useState(false);

  const mini = useMemo(() => {
    const s = q.trim().toLowerCase();
    return list.filter((x) => !s || `${x.reference} ${x.messageType} ${x.counterpartyBank}`.toLowerCase().includes(s));
  }, [list, q]);

  if (!m) {
    return (
      <div className="msg-page out-page">
        <PageHeader backTo={OUTGOING_BASE} title="Outgoing Message" />
        <Panel>
          <EmptyState icon={SearchX} title="Message not found" description="Go back to Outgoing Messages to pick another." />
        </Panel>
      </div>
    );
  }

  const me = PEOPLE.me;
  const n = m.approvalsRequired ?? 1;
  const approvedBy = m.approvedBy ?? [];
  const isMaker = m.submittedBy === me;
  const mine = approvedBy.includes(me);
  const readable = readableFields(m.rawContent, m.messageType);
  const returned = m.status === 'Draft' ? [...(m.history ?? [])].reverse().find((h) => h.step === 'Returned to draft') : null;
  const timeline = [...(m.history ?? [])].reverse().map((h, i) => ({ key: `${m.id}-h${i}`, title: h.step, by: h.actor, at: h.timestamp, time: fmtStamp(h.timestamp), note: h.note }));

  const doApprove = () => {
    const r = approve(m.id);
    if (r.error) return toast(r.error, { tone: 'warning' });
    if (r.final) toast(`${m.messageType} ${m.reference} went to SWIFT. Waiting for its ACK or NAK.`, { title: 'Message Approved & Sent' });
    else toast(`Approved (${r.k} of ${r.n}) · It goes to SWIFT once the remaining approvers have approved.`);
    return undefined;
  };

  return (
    <div className="msg-page out-page">
      <PageHeader
        backTo={OUTGOING_BASE}
        title="Outgoing Message"
        actions={
          <div className="country-actions">
            {m.status === 'Draft' && (
              <Button block={false} className="btn--sm" onClick={() => navigate(builderPath(m.id))}>
                <FilePen size={15} />
                Edit Draft
              </Button>
            )}
          </div>
        }
      />
      <div className="country-split">
        <aside className="country-mini" aria-label="Outgoing messages">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search reference, type or bank…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {mini.map((x) => {
              const current = x.id === m.id;
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(x.status === 'Draft' ? builderPath(x.id) : outgoingPath(x.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">
                        {x.messageType} · {x.reference || x.id}
                      </span>
                    </span>
                    <span className="picker__subtitle">
                      {x.counterpartyBank} · {statusLabel(x)}
                    </span>
                  </button>
                </li>
              );
            })}
            {mini.length === 0 && <li className="country-mini__none">No messages match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={m.id}>
          <RecordHero
            visual={<Send size={24} strokeWidth={1.7} />}
            tag={m.messageType}
            title={m.messageName}
            subtitle={`${m.reference || m.id} · To: ${m.counterpartyBank} (${m.counterpartyBic})`}
            badge={
              <span className="out-hero-status" title={m.status === 'Accepted' ? 'ACK: SWIFT delivered the message' : m.status === 'Rejected' ? 'NAK: SWIFT refused the message' : undefined}>
                <StatusPill status={m.status} label={statusLabel(m)} />
              </span>
            }
          />
          <FactCards
            facts={[
              { label: 'Instrument', value: m.instrumentReference || '—', icon: FileText, tone: 'purple' },
              { label: 'Amount', value: m.amount != null ? shortMoney(m.currency, m.amount) : '—', icon: Send, tone: 'green' },
              { label: 'Date', value: fmtDay(m.updatedAt ?? m.at), icon: Clock3, tone: 'amber' },
            ]}
          />

          {returned && (
            <Callout tone="warning" title={`Returned by ${returned.actor} · ${fmtStamp(returned.timestamp)}`}>
              {returned.note}
            </Callout>
          )}

          {m.status === 'Waiting for approval' && (
            <Panel className="out-card">
              <header className="out-card__head">
                <h3>Dual-control release</h3>
                <StatusPill status="Waiting for approval" label={`${approvedBy.length} of ${n} approval${n === 1 ? '' : 's'}`} />
              </header>
              <ol className="out-approvals">
                <li className="is-done">
                  <CheckCircle2 size={17} strokeWidth={1.8} />
                  <span>
                    Made by <b>{m.submittedBy}</b>
                    {ROLE_OF[m.submittedBy] ? ` · ${ROLE_OF[m.submittedBy]}` : ''}
                  </span>
                  <small>{fmtStamp((m.history ?? []).filter((h) => /Submitted|resent/i.test(h.step)).at(-1)?.timestamp ?? m.at)}</small>
                </li>
                {Array.from({ length: n }, (_, k) => {
                  const who = approvedBy[k];
                  const h = who ? (m.history ?? []).find((x) => x.actor === who && x.step.startsWith('Approved')) : null;
                  return (
                    <li key={k} className={who ? 'is-done' : 'is-wait'}>
                      {who ? <CheckCircle2 size={17} strokeWidth={1.8} /> : <Clock3 size={17} strokeWidth={1.8} />}
                      <span>{who ? <>Approved by <b>{who}</b></> : `Approver ${k + 1} of ${n}`}</span>
                      <small>{who ? fmtStamp(h?.timestamp) : 'Waiting'}</small>
                    </li>
                  );
                })}
              </ol>
              {isMaker ? (
                <p className="out-card__note">You made this message, so another person must approve it.</p>
              ) : mine ? (
                <p className="out-card__note">You have approved this message. It goes to SWIFT once the remaining approvers have approved.</p>
              ) : (
                <div className="out-card__actions">
                  <Button variant="neutral" block={false} className="btn--sm" onClick={() => setReturning(true)}>
                    <Undo2 size={15} />
                    Return
                  </Button>
                  <Button block={false} className="btn--sm" onClick={doApprove}>
                    <ShieldCheck size={15} />
                    Approve and send
                  </Button>
                </div>
              )}
            </Panel>
          )}

          {/* SWIFT delivery confirmation: one amber alert line, its action beside it (the status shows only in the hero) */}
          {m.status === 'Sent' && (
            <div className="out-alert" role="status">
              <Clock3 size={17} strokeWidth={1.9} />
              <div className="out-alert__text">
                <b>SWIFT delivery confirmation</b>
                <span>Sent. Waiting for SWIFT to answer with an ACK (delivered) or a NAK (refused).</span>
              </div>
              <button
                type="button"
                className="out-alert__btn"
                onClick={() => {
                  resend(m.id);
                  toast(`${m.messageType} ${m.reference} goes back through approval.`, { title: 'Submitted for Approval' });
                }}
              >
                <RotateCcw size={14} />
                Resend
              </button>
            </div>
          )}

          {m.status === 'Accepted' && (
            <div className="out-alert" role="status">
              <CheckCircle2 size={17} strokeWidth={1.9} />
              <div className="out-alert__text">
                <b>SWIFT delivery confirmation</b>
                <span>
                  SWIFT accepted the message and delivered it to {m.counterpartyBank} · {fmtStamp(m.confirmation?.at)}
                </span>
              </div>
              <button type="button" className="out-alert__btn" onClick={() => setShowConf(true)}>
                <Eye size={14} />
                View confirmation
              </button>
            </div>
          )}

          {m.status === 'Rejected' && (
            <Panel className="out-card is-nak">
              <header className="out-card__head">
                <h3>SWIFT refused the message</h3>
              </header>
              <FieldGrid
                columns={3}
                fields={[
                  ['Error Code', <span key="c" className="out-nak-code">{m.confirmation?.errorCode ?? '—'}</span>],
                  ['What It Means', m.confirmation?.meaning ?? m.rejectionReason ?? '—', { span: 2 }],
                ]}
              />
              <div className="out-card__sub">Network confirmation · {fmtStamp(m.confirmation?.at)}</div>
              <RawStrip text={m.confirmation?.raw ?? ''} />
              <div className="out-card__actions">
                <Button block={false} className="btn--sm" onClick={() => navigate(builderPath(m.id))}>
                  <RotateCcw size={15} />
                  Edit and resend message
                </Button>
              </div>
            </Panel>
          )}

          {/* the message: In plain language beside What will be sent, as on the deal page's Messaging slide-out */}
          <div className="out-swift">
            <SwiftView m={swiftOf(m, readable)} compact />
          </div>

          <RecordActivity items={timeline} />
        </div>
      </div>

      <ReturnDialog
        open={returning}
        onClose={() => setReturning(false)}
        onReturn={(reason, note) => {
          returnToDraft(m.id, reason, note);
          setReturning(false);
          toast(`${m.messageType} ${m.reference} is back with ${m.submittedBy} as a draft.`, { title: 'Returned' });
        }}
      />
      <Modal
        open={showConf}
        onClose={() => setShowConf(false)}
        icon={CheckCircle2}
        title="Network confirmation"
        size="lg"
        actions={
          <Button variant="neutral" block={false} onClick={() => setShowConf(false)}>
            Close
          </Button>
        }
      >
        <FieldGrid
          columns={3}
          fields={[
            ['Result', 'ACK — delivered'],
            ['Answered', fmtStamp(m.confirmation?.at)],
            ['MUR', m.mur ?? '—'],
          ]}
        />
        <RawStrip text={m.confirmation?.raw ?? ''} />
      </Modal>
    </div>
  );
}

/* ---------- the message builder ---------- */

const groupedTypes = () =>
  BUILDER_GROUPS.flatMap((g) =>
    MESSAGE_TYPES.filter((t) => t.group === g && BUILDER_TYPES.includes(t.code)).map((t) => ({ value: t.code, label: `${t.code} – ${t.name}`, meta: `${g} · ${t.sentBy}` }))
  );
const MATCH_KEYS = ['21', '22C', '30T', '30V', '30P', '30', '32A', '32B', '33B', '34E', '36', '37G', '19A', '36B', '35B', '98T', '98S', 'TradDt', 'SttlmDt', 'ISIN', 'FaceAmt', 'SttlmAmt', 'Ccy', 'UndrlygRef', 'OrgnlInstrId', '87', '95P', 'PtyBIC', '57', '58'];

function FieldInput({ spec, values, setValue, error, uetr }) {
  const id = `fld-${spec.key}`;
  const label = (
    <>
      <span className="out-fld-tag">:{shownTag(spec, values)}:</span> {spec.label}
    </>
  );
  if (spec.system) return <TextField id={id} label={label} readOnly value={uetr || 'Made when the message is saved'} />;
  const v = values[spec.key] ?? '';
  if (spec.kind === 'select') {
    const opts = spec.choices.map((c) => ({ value: c, label: spec.choiceLabels?.[c] ?? c }));
    return <SelectField id={id} label={label} required={spec.required} options={opts} value={v} error={error} placeholder="Select…" onChange={(e) => setValue(spec.key, e.target.value)} />;
  }
  if (spec.options) {
    const opt = optOf(spec, values);
    return (
      <div className="out-opt-field">
        <SelectField label="Option" options={spec.options.map((o) => ({ value: o || 'none', label: o ? `${spec.tag}${o}` : `${spec.tag} (no letter)` }))} value={opt || 'none'} onChange={(e) => setValue(`${spec.key}__opt`, e.target.value === 'none' ? '' : e.target.value)} />
        {opt === 'A' ? (
          <TextField id={id} label={label} required={spec.required} value={v} error={error} placeholder="BIC, e.g. ZEIBNGLAXXX" onChange={(e) => setValue(spec.key, e.target.value.toUpperCase())} />
        ) : (
          <TextAreaField id={id} label={label} required={spec.required} rows={4} value={v} error={error} placeholder={opt === 'F' ? '/account\n1/NAME\n2/ADDRESS\n3/CC/TOWN' : '/account\nName and address (4 × 35)'} onChange={(e) => setValue(spec.key, e.target.value)} />
        )}
      </div>
    );
  }
  if (spec.kind === 'lines') {
    return <TextAreaField id={id} label={label} required={spec.required} rows={Math.min(spec.lines, 5)} value={v} error={error} placeholder={`${spec.lines} lines × ${spec.per} characters`} onChange={(e) => setValue(spec.key, e.target.value)} />;
  }
  const ph = spec.kind === 'date8' ? 'YYYYMMDD' : spec.kind === 'date6' ? 'YYMMDD' : spec.kind === 'date10' ? 'YYYY-MM-DD' : spec.example ?? (spec.bic ? 'BIC' : '');
  return <TextField id={id} label={label} required={spec.required} value={v} error={error} placeholder={ph} onChange={(e) => setValue(spec.key, spec.bic ? e.target.value.toUpperCase() : e.target.value)} />;
}

// a fresh form for every visit (a new prefill handed over, another draft opened)
export function MessageBuilderPage() {
  const { id } = useParams();
  const { key } = useLocation();
  return <Builder key={`${id ?? 'new'}-${key}`} />;
}

function Builder() {
  const { id } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const deals = useDeals();
  const transfers = useTransfers();
  const { wide, toggle } = useWideLayout();
  const existing = id ? findOutgoing(id) : null;

  // a linked deal or transfer, as the builder and its samples read it
  const instrumentOf = (key) => {
    if (!key) return null;
    const [kind, ref] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    if (kind === 'deal') {
      const d = deals.find((x) => x.ref === ref);
      return d ? { kind, ref, customer: d.counterpartyName, ccy: d.currency, amount: d.start, trade: d.trade, value: d.settlement, maturity: d.values?.maturityDate } : { kind, ref };
    }
    const t = transfers.find((x) => x.id === ref);
    return t ? { kind, ref, customer: t.counterparty, ccy: t.currency, amount: t.amount, value: t.valueDate } : { kind, ref };
  };

  // where the form starts: an existing message, a prefill handed over (a reply, another module), or a sample
  const initial = useMemo(() => {
    if (existing) {
      return { code: existing.messageType, receiverBic: existing.counterpartyBic, instKey: existing.instrumentReference ? `${existing.instrumentKind || 'deal'}:${existing.instrumentReference}` : '', values: { ...existing.fields }, uetr: existing.uetr };
    }
    const p = state?.prefill;
    if (p) {
      const instKey = p.instrument?.ref ? `${p.instrument.kind ?? 'deal'}:${p.instrument.ref}` : '';
      const code = p.type ?? 'MT199';
      const rcv = String(p.receiverBic ?? '').toUpperCase();
      return { code, receiverBic: rcv, instKey, values: { ...sampleValues(code, { receiverBic: rcv, instrument: instrumentOf(instKey) ?? undefined }), ...(p.fields ?? {}) }, replyTo: p.replyTo };
    }
    const d = deals.find((x) => x.ref === 'FXS2026/0000123') ?? deals.find((x) => x.productId?.startsWith('fx')) ?? deals[0];
    const instKey = d ? `deal:${d.ref}` : '';
    const rcv = bicForCounterparty(d?.counterpartyName) || 'ZEIBNGLA';
    return { code: 'MT300', receiverBic: rcv, instKey, values: sampleValues('MT300', { receiverBic: rcv, instrument: instrumentOf(instKey) ?? undefined }) };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [code, setCode] = useState(initial.code);
  const [receiverBic, setReceiverBic] = useState(initial.receiverBic);
  const [instKey, setInstKey] = useState(initial.instKey);
  const [values, setValues] = useState(initial.values);
  const [mode, setMode] = useState('fill');
  const [paste, setPaste] = useState('');
  const [pasteError, setPasteError] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [tried, setTried] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  // the UETR is made once and kept (R20)
  const uetr = useMemo(() => initial.uetr ?? uetrFrom(`new-${Date.now()}`), []); // eslint-disable-line react-hooks/exhaustive-deps
  const formRef = useRef(null);

  const specs = fieldsOf(code);
  const payment = isPaymentType(code);
  const format = messageType(code).mx ? 'MX' : 'MT';
  const instrument = instrumentOf(instKey);
  const checks = useMemo(() => checkMessage({ code, receiverBic, values }), [code, receiverBic, values]);
  const errorOf = (key) => (tried ? checks.find((c) => c.key === key)?.message : undefined);
  const preview = useMemo(() => buildMessage({ code, receiverBic, values, uetr: payment ? uetr : undefined, mur: existing?.mur ?? 'MUR' }), [code, receiverBic, values, payment, uetr, existing]);
  const required = specs.filter((s) => s.required || s.system);
  const optional = specs.filter((s) => !s.required && !s.system);
  const prefers = payment ? preferredFormat(receiverBic) : null;
  const bank = bankByBic(receiverBic);

  const setValue = (key, v) => {
    setValues((x) => ({ ...x, [key]: v }));
    setDirty(true);
  };
  const pickType = (next) => {
    setCode(next);
    setDirty(true);
    // fields the new type shares keep their values
    const keys = new Set(fieldsOf(next).flatMap((s) => [s.key, `${s.key}__opt`]));
    setValues((x) => Object.fromEntries(Object.entries(x).filter(([k]) => keys.has(k))));
  };
  const switchFormat = (f) => {
    const next = f === 'MX' ? mxCodeOf(code) : mtCodeOf(code);
    if (next !== code) setCode(next); // payment pairs share their fields, so the values stay
  };
  const pickInstrument = (key) => {
    setInstKey(key);
    setDirty(true);
    const inst = instrumentOf(key);
    if (!inst) return;
    const rcv = bicForCounterparty(inst.customer) || receiverBic;
    setReceiverBic(rcv);
    const s = sampleValues(code, { receiverBic: rcv, instrument: inst });
    setValues((x) => ({ ...x, ...Object.fromEntries(MATCH_KEYS.filter((k) => s[k] != null).map((k) => [k, s[k]])) }));
  };
  const fillSample = () => {
    if (!code) return;
    setValues(sampleValues(code, { receiverBic, instrument: instrument ?? undefined }));
    setDirty(true);
  };
  const clearAll = () => {
    setCode('');
    setValues({});
    setReceiverBic('');
    setInstKey('');
    setDirty(true);
  };
  const readPaste = () => {
    const r = parsePasted(paste);
    if (r.error) return setPasteError(r.error);
    setPasteError('');
    setCode(r.code);
    if (r.receiverBic) setReceiverBic(r.receiverBic);
    setValues(r.values);
    setMode('fill');
    setDirty(true);
    toast('The text is read into the fields; you finish it there.');
    return undefined;
  };
  const goTo = (key) => {
    if (key === 'type' || key === 'receiver') {
      document.getElementById(key === 'type' ? 'out-type' : 'out-receiver')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setMode('fill');
    if (optional.some((s) => s.key === key)) setShowOptional(true);
    setTried(true);
    setTimeout(() => {
      const el = document.getElementById(`fld-${key}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    }, 60);
  };

  const form = () => ({ code, format, receiverBic, values, instrument: instrument ? { ...instrument } : null, replyTo: initial.replyTo });
  const onDraft = () => {
    const r = saveDraft(form(), existing?.id);
    toast(`${r.messageType} to ${r.counterpartyBank} is in Drafts.`, { title: 'Draft Saved' });
    navigate(`${OUTGOING_BASE}?tab=drafts`);
  };
  const onSubmit = () => {
    setConfirming(false);
    const r = submitForApproval(form(), existing?.id);
    toast(`${r.messageType} to ${r.counterpartyBank} is in Home › My Work for approval.`, { title: 'Submitted for Approval' });
    navigate(`${OUTGOING_BASE}?tab=waiting`);
  };
  const onCancel = () => (dirty ? setDiscarding(true) : navigate(OUTGOING_BASE));
  const resending = existing?.status === 'Rejected';

  return (
    <div className="msg-page out-page">
      <PageHeader
        backTo={OUTGOING_BASE}
        onBack={dirty ? onCancel : undefined}
        title={existing ? (resending ? 'Edit and Resend Message' : 'Edit Outgoing Message') : 'New Outgoing Message'}
        subtitle={initial.replyTo ? `Reply to ${initial.replyTo.type ?? ''} ${initial.replyTo.reference ?? ''}`.trim() : undefined}
        actions={
          <div className="country-actions">
            <button type="button" className="out-demo-btn" title="Demo only: fill this type with valid example values" onClick={fillSample} disabled={!code}>
              Fill sample
            </button>
            <button type="button" className="out-demo-btn" title="Demo only: empty the form" onClick={clearAll}>
              Clear
            </button>
            {toggle}
          </div>
        }
      />
      {resending && existing?.confirmation?.errorCode && (
        <Callout tone="danger" title={`SWIFT refused it: ${existing.confirmation.errorCode} — ${existing.confirmation.meaning}`}>
          Fix the field and resend. The UETR stays {existing.uetr ? existing.uetr : 'the same'}.
        </Callout>
      )}
      <div className="out-builder">
        <div className="out-builder__form" ref={formRef}>
          <FormLayout
            wide={wide}
            onSubmit={(e) => {
              e.preventDefault();
              setTried(true);
              if (!checks.length) setConfirming(true);
            }}
            note={checks.length ? 'Resolve all checks to submit for approval' : ''}
            actions={
              <>
                <Button variant="neutral" block={false} type="button" onClick={onCancel}>
                  Cancel
                </Button>
                <Button variant="neutral" block={false} type="button" onClick={onDraft} disabled={!code}>
                  Save as draft
                </Button>
                <Button block={false} type="submit" disabled={checks.length > 0} title={checks.length ? 'Resolve all checks to submit for approval' : undefined}>
                  <Send size={15} />
                  Submit for Approval
                </Button>
              </>
            }
          >
            <FormSection row={1} col={1} title="Message">
              <div className="form-section__full" id="out-type" data-no-autofill>
                <SearchSelectField label="Message Type" required options={groupedTypes()} value={code} placeholder="No message type selected" searchPlaceholder="Search type or name…" error={tried && !code ? 'No message type selected' : undefined} onChange={pickType} />
              </div>
              {payment && (
                <div className="form-section__full out-format" data-no-autofill>
                  <span className="out-format__label">
                    Message Format
                    <span className="out-tip" title="Payments go as MX (ISO 20022) by default; MT when the receiver still needs it. Switching keeps the values."><Info size={13} strokeWidth={2} /></span>
                  </span>
                  <SegmentedControl
                    label="Message format"
                    size="sm"
                    options={[
                      { value: 'MX', label: `MX · ${mxCodeOf(code)}` },
                      { value: 'MT', label: `MT · ${mtCodeOf(code)}` },
                    ]}
                    value={format}
                    onChange={switchFormat}
                  />
                  {prefers === 'MT' && format === 'MX' && (
                    <p className="out-suggest">
                      <AlertTriangle size={14} strokeWidth={2} />
                      <span>Their middleware still expects MT for payments.</span>
                      <button type="button" onClick={() => switchFormat('MT')}>
                        Use MT
                      </button>
                    </p>
                  )}
                </div>
              )}
            </FormSection>
            <FormSection row={1} col={2} title="Receiver and instrument">
              <div className="form-section__full" id="out-receiver" data-no-autofill>
                <TextField
                  label="To (Receiver Bank)"
                  required
                  value={receiverBic}
                  placeholder="BIC, e.g. ZEIBNGLA"
                  error={tried ? checks.find((c) => c.key === 'receiver')?.message : undefined}
                  onChange={(e) => (setReceiverBic(e.target.value.toUpperCase().trim()), setDirty(true))}
                />
              </div>
              <div className="form-section__full" data-no-autofill>
                <SearchSelectField
                  label="Find Bank by Name"
                  options={BANKS.map((b) => ({ value: b.bic, label: b.name, meta: `${b.bic} · ${b.city}` }))}
                  value={BANKS.find((b) => b.bic === receiverBic.slice(0, 8))?.bic ?? ''}
                  placeholder={bank ? bank.name : 'Select bank…'}
                  searchPlaceholder="Search bank or BIC…"
                  onChange={(v) => (setReceiverBic(v), setDirty(true))}
                />
              </div>
              <div className="form-section__full" data-no-autofill>
                <SearchSelectField
                  label="Linked Deal or Transfer"
                  options={[
                    ...deals.map((d) => ({ value: `deal:${d.ref}`, label: `${d.ref} · ${d.counterpartyName}`, meta: `Deal · ${fmtMoney(d.currency, d.start)}` })),
                    ...transfers.map((t) => ({ value: `transfer:${t.id}`, label: `${t.id} · ${t.counterparty}`, meta: `Settlement transfer · ${t.payRec} ${fmtMoney(t.currency, t.amount)}` })),
                  ]}
                  value={instKey}
                  placeholder="Select deal or transfer…"
                  searchPlaceholder="Search reference or counterparty…"
                  onChange={pickInstrument}
                />
              </div>
            </FormSection>
            <FormSection row={2} title="Fields">
              <div className="form-section__full out-fields-area" data-no-autofill>
                <SegmentedControl
                  label="How to enter the message"
                  size="sm"
                  options={[
                    { value: 'fill', label: 'Fill in fields', icon: FileText },
                    { value: 'paste', label: format === 'MX' ? 'Paste XML' : 'Type or paste', icon: Code2 },
                  ]}
                  value={mode}
                  onChange={setMode}
                />
                {!code ? (
                  <EmptyState icon={Send} title="No message type selected" description="Pick a message type to see its fields." />
                ) : mode === 'fill' ? (
                  <>
                    <h4 className="out-fields-area__title">Required fields ({required.length})</h4>
                    <div className="out-grid">
                      {required.map((s) => (
                        <div key={s.key} className={s.kind === 'lines' || s.options ? 'out-grid__wide' : undefined}>
                          <FieldInput spec={s} values={values} setValue={setValue} error={errorOf(s.key)} uetr={payment ? uetr : ''} />
                        </div>
                      ))}
                    </div>
                    {optional.length > 0 && (
                      <>
                        <button type="button" className="out-more" onClick={() => setShowOptional((o) => !o)} aria-expanded={showOptional}>
                          {showOptional ? 'Hide optional fields' : `Show optional fields (${optional.length})`}
                        </button>
                        {showOptional && (
                          <div className="out-grid">
                            {optional.map((s) => (
                              <div key={s.key} className={s.kind === 'lines' || s.options ? 'out-grid__wide' : undefined}>
                                <FieldInput spec={s} values={values} setValue={setValue} error={errorOf(s.key)} uetr={payment ? uetr : ''} />
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <div className="out-paste">
                    <TextAreaField label={format === 'MX' ? 'MX (ISO 20022) XML' : 'SWIFT FIN text or MX XML'} rows={12} value={paste} error={pasteError || undefined} placeholder={'{1:F01…}{2:I300…N}{3:{108:…}}{4:\n:20:…\n-}'} onChange={(e) => setPaste(e.target.value)} />
                    <div>
                      <Button variant="neutral" block={false} type="button" className="btn--sm" onClick={readPaste} disabled={!paste.trim()}>
                        Read into fields
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </FormSection>
          </FormLayout>
        </div>

        <aside className="out-builder__side">
          <Panel className="out-card">
            <header className="out-card__head">
              <h3>Live preview</h3>
              {code && <span className="out-chip">{format} · {code}</span>}
            </header>
            <p className="out-preview-to">
              <span>
                {OUR_BANK.bic} → <b>{receiverBic || '—'}</b>
                {bank ? ` · ${bank.name}` : ''}
              </span>
              {instrument && <span>Instrument {instrument.ref}</span>}
            </p>
            {code ? <Code text={preview} iso={format === 'MX'} /> : <p className="out-empty-note">No message type selected</p>}
          </Panel>
          <Panel className="out-card">
            <header className="out-card__head">
              <h3>Checks · {checks.length}</h3>
              {checks.length === 0 && <StatusPill status="Ready" label="All clear" />}
            </header>
            {checks.length ? (
              <ul className="out-checks">
                {checks.map((c, i) => (
                  <li key={`${c.key}-${i}`}>
                    <XCircle size={16} strokeWidth={1.8} />
                    <span>{c.message}</span>
                    <button type="button" onClick={() => goTo(c.key)}>
                      Go to field
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="out-card__line is-ok">
                <CheckCircle2 size={16} strokeWidth={1.8} />
                No problems found. Ready to submit for approval.
              </p>
            )}
          </Panel>
        </aside>
      </div>

      <ConfirmDialog
        open={confirming}
        tone="primary"
        title="Submit for approval?"
        message={`${code} to ${bankName(receiverBic)} goes to Home › My Work for a checker to approve and release.`}
        confirmLabel="Submit for Approval"
        onConfirm={onSubmit}
        onCancel={() => setConfirming(false)}
      />
      <ConfirmDialog open={discarding} title="Discard this message?" message="Everything you have entered will be lost." confirmLabel="Discard" onConfirm={() => navigate(OUTGOING_BASE)} onCancel={() => setDiscarding(false)} />
    </div>
  );
}

export { STATUS_LABEL };
