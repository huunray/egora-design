import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowRightLeft, Banknote, CalendarClock, CheckCircle2, Copy, Eye, Hash, Link2, Mail, MoreVertical, RefreshCw, Reply, SearchX, Wrench, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import FilterSelect, { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import Modal from '../components/Modal.jsx';
import Callout from '../components/Callout.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { useToast } from '../components/Toast.jsx';
import { sectionOf } from '../config/messaging.js';
import { dealPath } from '../config/dealProducts.js';
import { useDeals, productName } from '../data/deals.js';
import { INTAKE_ISSUES, fmtMoney, fmtStamp } from '../data/messaging/common.js';
import { conditionText, linkableFor, targetName, targetPhrase, TRANSFERS } from '../data/messaging/productMap.js';
import { PHRASE_RE, STAGES, STAGE_TONE, findIncoming, matchByHand, readable, replyTypesFor, ruleOf, stageOf, useIncoming } from '../data/messaging/incoming.js';
import { TitleInfo } from './ProductMapPages.jsx';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './MessagingPages.css';
import './ProductMap.css';
import { SwiftView } from '../components/MessageDrawer.jsx';
import './IncomingMessages.css';

const SECTION = sectionOf('incoming');
const BASE = SECTION.to;
const msgPath = (id) => `${BASE}/${id}`;
// a deal opens its deal page; a transfer its Settlement › Transfers page
export const instrumentPath = (m) => (m.instrumentKind === 'transfer' ? `/configuration/settlement/transfers/${m.instrumentReference}` : dealPath(m.instrumentReference));
const stagePill = (m) => <StatusPill status={stageOf(m)} tone={STAGE_TONE[stageOf(m)]} />;
const EXPLAINER =
  'Every SWIFT message (MT or MX) the bank receives and where it went. Egora reads each one and uses the Product Map to link it to its deal or settlement transfer. Matched: linked and moved on to its workflow. Not matched: someone must link it by hand. Technical issue: the engine could not process it and IT must look at it. Payments (MT103 / pacs.008) and credit confirmations go to Settlement › Transfers instead of a deal.';
const SORTS = [
  { value: 'new', label: 'Newest first' },
  { value: 'old', label: 'Oldest first' },
  { value: 'ref', label: 'Reference: A to Z' },
];

const copy = (text, toast, message) => {
  navigator.clipboard?.writeText(text).catch(() => {});
  toast(message);
};

function exportCsv(rows) {
  const head = ['Reference', 'Type', 'Name', 'From', 'BIC', 'Deal / Transfer', 'Currency', 'Amount', 'Status', 'Received'];
  const cell = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const lines = [head, ...rows.map((m) => [m.reference, m.messageType, m.messageName, m.counterpartyBank, m.counterpartyBic, m.instrumentReference, m.currency, m.amount, stageOf(m), fmtStamp(m.date)])].map((r) => r.map(cell).join(','));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  a.download = 'incoming-messages.csv';
  a.click();
}

/* ---------- list (spec §7.1) ---------- */

export function IncomingListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const all = useIncoming();
  const [q, setQ] = useState('');
  const [type, setType] = useState(ALL);
  const [stage, setStage] = useState(ALL);
  const [sort, setSort] = useState('new');

  const types = useMemo(() => [...new Set(all.map((m) => m.messageType))].sort(), [all]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = all.filter(
      (m) =>
        (type === ALL || m.messageType === type) &&
        (stage === ALL || stageOf(m) === stage) &&
        (!s || `${m.reference} ${m.messageType} ${m.messageName} ${m.counterpartyBank} ${m.counterpartyBic} ${m.instrumentReference ?? ''}`.toLowerCase().includes(s))
    );
    return [...list].sort((a, b) => (sort === 'ref' ? a.reference.localeCompare(b.reference) : sort === 'old' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  }, [all, q, type, stage, sort]);

  const columns = [
    { key: 'sn', header: 'S/N', width: 48, sortable: false, render: (_, i) => <span className="muted">{i + 1}</span> },
    { key: 'reference', header: 'Reference', render: (m) => <span className="code-link">{m.reference}</span> },
    {
      key: 'type',
      header: 'Type',
      wrap: true,
      sortValue: (m) => m.messageType,
      render: (m) => (
        <span className="msg-two msg-two--narrow">
          <span className="inc-type">
            <b>{m.messageType}</b>
            {m.discrepancies?.length > 0 && <span className="inc-disc">{m.discrepancies.length} discrepanc{m.discrepancies.length === 1 ? 'y' : 'ies'}</span>}
          </span>
          <small>{m.messageName}</small>
        </span>
      ),
    },
    {
      key: 'from',
      header: 'From',
      wrap: true,
      sortValue: (m) => m.counterpartyBank,
      render: (m) => (
        <span className="msg-two msg-two--narrow">
          <span>{m.counterpartyBank}</span>
          <small className="inc-bic">{m.counterpartyBic}</small>
        </span>
      ),
    },
    {
      key: 'instrument',
      header: 'Deal / Transfer',
      sortValue: (m) => m.instrumentReference ?? '',
      render: (m) =>
        m.instrumentReference ? (
          <Link className="cell-link" to={instrumentPath(m)} onClick={(e) => e.stopPropagation()}>
            {m.instrumentReference}
          </Link>
        ) : (
          <span className="muted">—</span>
        ),
    },
    { key: 'amount', header: 'Amount', align: 'right', sortValue: (m) => m.amount ?? -1, render: (m) => (m.amount != null ? <span className="num">{fmtMoney(m.currency, m.amount)}</span> : <span className="muted">—</span>) },
    { key: 'status', header: 'Status', sortValue: stageOf, render: stagePill },
    { key: 'date', header: 'Date', sortValue: (m) => m.date, render: (m) => {
        const [day, time] = fmtStamp(m.date).split(' · ');
        return (
          <span className="msg-two">
            <span>{day}</span>
            <small>{time}</small>
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: <span className="sr-only">Action</span>,
      width: 44,
      align: 'right',
      sortable: false,
      render: (m) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${m.reference}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View message', icon: Eye, onClick: () => navigate(msgPath(m.id)) },
              ...(m.instrumentReference ? [{ label: m.instrumentKind === 'transfer' ? 'Open transfer' : 'Open deal', icon: Link2, onClick: () => navigate(instrumentPath(m)) }] : []),
              { label: 'Copy reference', icon: Copy, onClick: () => copy(m.reference, toast, 'Reference copied') },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="msg-page inc-page">
      <PageHeader title={<TitleInfo info={EXPLAINER}>{SECTION.label}</TitleInfo>} />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search reference, type, bank, BIC, deal…"
          filters={[
            { key: 'type', label: 'Message type', value: type, options: types, allLabel: 'All message types', onChange: setType },
            { key: 'stage', label: 'Status', value: stage, options: STAGES, allLabel: 'All statuses', onChange: setStage },
          ]}
          aside={<FilterSelect label="Sort" value={sort} options={SORTS} allLabel={null} onChange={setSort} />}
          onExport={() => {
            exportCsv(rows);
            toast('Export ready');
          }}
          actions={
            <IconButton label="Refresh" variant="outline" onClick={() => toast('List refreshed')}>
              <RefreshCw size={16} />
            </IconButton>
          }
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={8}
          compact
          onRowClick={(m) => navigate(msgPath(m.id))}
          empty={<EmptyState icon={SearchX} title="No messages match" description="Try a different search or clear the filters." />}
        />
      </Panel>
    </div>
  );
}

/* ---------- a message: list on the left, the message on the right (spec §7.2–7.4) ---------- */

export function IncomingMessagePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const all = useIncoming();
  const deals = useDeals();
  const [q, setQ] = useState('');
  const [matching, setMatching] = useState(false);
  const [replying, setReplying] = useState(false);
  const m = findIncoming(id);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return [...all].sort((a, b) => b.date.localeCompare(a.date)).filter((x) => !s || `${x.reference} ${x.messageType} ${x.counterpartyBank}`.toLowerCase().includes(s));
  }, [all, q]);

  if (!m) {
    return (
      <div className="msg-page">
        <PageHeader backTo={BASE} title="Incoming Message" />
        <Panel>
          <EmptyState icon={SearchX} title="Message not found" description="Go back to Incoming Messages to pick another." />
        </Panel>
      </div>
    );
  }

  const stage = stageOf(m);
  const rule = ruleOf(m);
  const deal = m.instrumentKind === 'deal' ? deals.find((d) => d.ref === m.instrumentReference) : null;
  const customer = deal?.counterpartyName ?? m.instrumentCustomer;
  const technical = stage === 'Technical issue';
  const groups = readable(m.fields);
  const timeline = toTimelineItems(
    [...m.history].reverse().map((h, i) => ({ id: `${m.id}-${i}`, action: h.step, at: h.timestamp, by: h.actor, note: h.note })),
    fmtStamp
  );

  return (
    <div className="msg-page inc-page">
      <PageHeader
        backTo={BASE}
        title="Incoming Message"
        actions={
          <div className="country-actions">
            <Button variant="neutral" block={false} className="btn--sm" onClick={() => copy(m.rawContent, toast, 'SWIFT message copied')}>
              <Copy size={15} />
              Copy SWIFT
            </Button>
            {!technical && (
              <Button block={false} className="btn--sm" onClick={() => setReplying(true)}>
                <Reply size={15} />
                Reply
              </Button>
            )}
          </div>
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Incoming messages">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search reference, type or bank…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => {
              const current = x.id === m.id;
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(msgPath(x.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">
                        {x.messageType} · {x.reference}
                      </span>
                      <span className={`inc-dot inc-dot--${STAGE_TONE[stageOf(x)]}`} title={stageOf(x)} />
                    </span>
                    <span className="picker__subtitle">{x.counterpartyBank}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No messages match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={m.id}>
          <RecordHero
            visual={<Mail size={26} strokeWidth={1.7} />}
            tag={m.messageType}
            title={m.messageName}
            subtitle={`From: ${m.counterpartyBank} (${m.counterpartyBic})`}
            badge={stagePill(m)}
            highlights={[
              { icon: Hash, text: `Reference ${m.reference}` },
              { icon: CalendarClock, text: fmtStamp(m.date) },
            ]}
          />
          <div className="inc-facts">
          <FactCards
            facts={[
              {
                label: m.instrumentKind === 'transfer' ? 'Transfer' : 'Deal',
                value: m.instrumentReference ? (
                  <Link className="cell-link" to={instrumentPath(m)}>
                    {m.instrumentReference}
                  </Link>
                ) : (
                  '—'
                ),
                icon: ArrowRightLeft,
                tone: 'blue',
              },
              { label: 'Amount', value: m.amount != null ? fmtMoney(m.currency, m.amount) : '—', icon: Banknote, tone: 'green' },
              { label: 'Received', value: fmtStamp(m.date), icon: CalendarClock, tone: 'amber' },
            ]}
          />
          </div>

          <StageCard m={m} rule={rule} customer={customer} onMatch={() => setMatching(true)} onOpen={() => navigate(instrumentPath(m))} />

          {/* the message: In plain language beside What will be sent, as on the deal page's Messaging slide-out */}
          <div className="inc-swift">
            <SwiftView
              compact
              m={{
                type: m.messageType,
                fields: groups.flatMap((g) => g.fields).map((f, i) => ({ id: i, tag: /^\d/.test(f.tag) ? f.tag : undefined, name: f.name, value: f.value })),
                amount: m.amount ?? null,
                currency: m.currency,
                trn: m.reference,
                raws: [{ label: m.messageType, body: m.rawContent ?? '' }],
              }}
            />
          </div>
        </div>
      </div>

      <RecordActivity items={timeline} />
      {matching && <MatchByHandModal m={m} rule={rule} deals={deals} onClose={() => setMatching(false)} />}
      {replying && <ReplyModal m={m} deal={deal} onClose={() => setReplying(false)} />}
    </div>
  );
}

/* ---------- what the page shows per stage (spec §7.3) ---------- */

function StageCard({ m, rule, customer, onMatch, onOpen }) {
  const stage = stageOf(m);
  if (stage === 'Technical issue') {
    return (
      <Callout tone="danger" icon={Wrench} title={`Technical issue · ${m.intakeIssue}`}>
        <p className="inc-stage__line">{m.intakeDetail}</p>
        <p className="inc-stage__line">
          <b>What to do:</b> {INTAKE_ISSUES[m.intakeIssue]}
        </p>
      </Callout>
    );
  }
  if (stage === 'Not matched') {
    return (
      <Callout
        tone="warning"
        icon={AlertTriangle}
        title="Not matched"
        actions={
          <Button block={false} className="btn--sm" onClick={onMatch}>
            Match by hand
          </Button>
        }
      >
        <p className="inc-stage__line">
          It could not be linked{rule ? ` (no deal found by ${rule.findBy})` : ''}. It may belong to <b>{rule ? targetPhrase(rule.linksTo) : 'Any deal'}</b>.
        </p>
      </Callout>
    );
  }
  if (m.status === 'Needs action') {
    return (
      <Callout
        tone="warning"
        icon={AlertTriangle}
        title={`Needs action · ${m.discrepancies.length} discrepanc${m.discrepancies.length === 1 ? 'y' : 'ies'} · decide by ${fmtStamp(m.actionDeadline)}`}
        actions={
          <Button variant="neutral" block={false} className="btn--sm" onClick={onOpen}>
            Open deal confirmation
          </Button>
        }
      >
        <ul className="inc-disc-list">
          {m.discrepancies.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
        <p className="inc-stage__line muted">The decision is made on the deal.</p>
      </Callout>
    );
  }
  return (
    <Callout
      tone="success"
      icon={CheckCircle2}
      title={`Matched${m.status === 'Done' ? ' · Done' : ''}${m.matchedByHand ? ' · matched by hand' : ''}`}
      actions={
        m.instrumentReference && (
          <Button variant="neutral" block={false} className="btn--sm" onClick={onOpen}>
            {m.instrumentKind === 'transfer' ? 'Open transfer' : 'Open deal'}
          </Button>
        )
      }
    >
      {m.matchedByHand ? (
        <p className="inc-stage__line">
          Linked to <b>{m.instrumentReference}</b>
          {customer ? ` (${customer})` : ''} by hand by {m.matchedBy ?? 'a person'}
          {m.matchNote ? `: ${m.matchNote}` : ''}.
        </p>
      ) : rule ? (
        <p className="inc-stage__line">
          Linked to <b>{m.instrumentReference}</b>
          {customer ? ` (${customer})` : ''} by product map rule {rule.id}: {rule.messageType} → {targetName(rule.linksTo)}, found by {rule.findBy}
          {rule.condition ? ` · ${conditionText(rule.condition)}` : ''}.
        </p>
      ) : (
        <p className="inc-stage__line">
          Linked to <b>{m.instrumentReference}</b>.
        </p>
      )}
    </Callout>
  );
}

/* ---------- Match by hand (spec §7.4) ---------- */

function highlighted(text) {
  const parts = [];
  let last = 0;
  String(text).replace(PHRASE_RE, (hit, _g, at) => {
    if (at > last) parts.push(text.slice(last, at));
    parts.push(<mark key={at}>{hit}</mark>);
    last = at + hit.length;
    return hit;
  });
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function MatchByHandModal({ m, rule, deals, onClose }) {
  const toast = useToast();
  const [pick, setPick] = useState('');
  const [note, setNote] = useState('');
  const options = useMemo(() => {
    const words = `${m.counterpartyBank} ${m.instrumentCustomer ?? ''}`.toLowerCase().split(/\W+/).filter((w) => w.length > 3 && !['bank', 'limited'].includes(w));
    const score = (d) => (d.currency === m.currency ? 1 : 0) + (m.amount && Math.abs(d.start - m.amount) < 1 ? 3 : 0) + (words.some((w) => String(d.counterpartyName).toLowerCase().includes(w)) ? 2 : 0) + (m.rawContent.includes(d.ref) || m.rawContent.includes(d.ref.replace('/', '')) ? 5 : 0);
    return linkableFor(rule, deals)
      .map((d) => ({ d, s: score(d) }))
      .sort((a, b) => b.s - a.s)
      .map(({ d, s }) => ({ ...d, suggested: s >= 2 }));
  }, [m, rule, deals]);
  const chosen = options.find((d) => d.ref === pick);

  const confirm = () => {
    matchByHand(m.id, { ref: chosen.ref, kind: 'deal', customer: chosen.counterpartyName, note: note.trim() });
    toast(`Matched by hand · ${chosen.counterpartyName} · ${productName(chosen)}. It now goes on to that deal's workflow.`);
    onClose();
  };

  return (
    <Modal
      open
      size="lg"
      icon={Link2}
      title={`Match ${m.messageType} ${m.reference} by hand`}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!chosen} onClick={confirm}>
            Confirm
          </Button>
        </>
      }
    >
      <div className="inc-match">
        <section>
          <h4 className="inc-match__title">Message</h4>
          <pre className="inc-match__text">{highlighted(m.rawContent)}</pre>
        </section>
        <section>
          <h4 className="inc-match__title">
            {rule && rule.linksTo !== TRANSFERS ? targetPhrase(rule.linksTo) : 'Deals'} <span className="panel__count">{options.length}</span>
          </h4>
          {options.length ? (
            <ul className="inc-match__list" role="radiogroup" aria-label="Deals">
              {options.map((d) => (
                <li key={d.ref}>
                  <label className={`inc-match__row${pick === d.ref ? ' is-picked' : ''}`}>
                    <input type="radio" name="inc-match" value={d.ref} checked={pick === d.ref} onChange={() => setPick(d.ref)} />
                    <span className="msg-two">
                      <b>{d.ref}</b>
                      <small>
                        {d.counterpartyName} · {productName(d)}
                      </small>
                    </span>
                    <span className="num">{fmtMoney(d.currency, d.start)}</span>
                    {d.suggested ? <span className="inc-suggest">Suggested</span> : <span />}
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={XCircle} title="No deals to match" description="Payments go to Settlement › Transfers instead of a deal." />
          )}
        </section>
        <TextAreaField label="Note" rows={2} maxLength={250} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Modal>
  );
}

/* ---------- Reply (spec §7.2): pick the answer type, the builder opens with a new draft ---------- */

function ReplyModal({ m, deal, onClose }) {
  const navigate = useNavigate();
  const types = replyTypesFor(m.messageType);
  const [type, setType] = useState(types[0].code);
  const open = () =>
    navigate('/messaging/outgoing/new', {
      state: {
        prefill: {
          type,
          receiverBic: m.counterpartyBic,
          receiverName: m.counterpartyBank,
          instrument: m.instrumentReference ? { ref: m.instrumentReference, kind: m.instrumentKind ?? 'deal', customer: deal?.counterpartyName ?? m.instrumentCustomer } : undefined,
          fields: { 21: m.reference },
          replyTo: m.id,
        },
      },
    });
  return (
    <Modal
      open
      size="md"
      icon={Reply}
      title={`Reply to ${m.messageType}`}
      description="The builder opens with the receiver, deal and their reference."
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={open}>
            Open Builder
          </Button>
        </>
      }
    >
      <ul className="inc-reply" role="radiogroup" aria-label="Answer type">
        {types.map((t) => (
          <li key={t.code}>
            <label className={`inc-match__row${type === t.code ? ' is-picked' : ''}`}>
              <input type="radio" name="inc-reply" value={t.code} checked={type === t.code} onChange={() => setType(t.code)} />
              <span className="msg-two">
                <b>{t.code}</b>
                <small>{t.name}</small>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
