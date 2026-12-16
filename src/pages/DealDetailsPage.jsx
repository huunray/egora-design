import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, ArrowRight, BadgeCheck, Ban, Briefcase, Calculator, CalendarCheck, CalendarDays, ChevronDown, Coins, Download, Eye, FilePen, FileText, Globe, Landmark, Mail, MessageSquareQuote, MoreVertical, NotebookPen, Paperclip, Percent, PieChart, Receipt, Repeat, SearchX, Send, ShieldCheck, SlidersHorizontal, Tag, TrendingUp, Wallet, Wrench, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import ValuationView from '../components/ValuationView.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Tabs from '../components/Tabs.jsx';
import Callout from '../components/Callout.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { DealSummary } from '../components/DealSections.jsx';
import { FamilySummary } from '../components/DealFamilyTabs.jsx';
import { AdjustDealModal, CancelDealModal, ConfirmDealModal, LiquidateDealModal, RevaluateDealModal } from '../components/DealFamilyDialogs.jsx';
import ServiceDrawer from '../components/ServiceDrawer.jsx';
import MessageDrawer from '../components/MessageDrawer.jsx';
import DocumentDrawer, { downloadDocument } from '../components/DocumentDrawer.jsx';
import AccordionCard from '../components/AccordionCard.jsx';
import AttributeGrid from '../components/AttributeGrid.jsx';
import AccordionSection from '../components/AccordionSection.jsx';
import { isNewFamily } from '../config/dealFamilies.js';
import { listFacts } from '../data/dealMath.js';
import { DEALS_BASE, IN_WORKFLOW, dealPath, slugToRef } from '../config/dealProducts.js';
import { accountLabel, dealFigures, dealsStore, formatAmount, nextQueueOf, productName, subProductName, useDeals } from '../data/deals.js';
import { balanceHistory, cashflows, charges, chargesTotal, dealContext, dealDocuments, dealMessages, liquidationRows, postings, dealServices, settlementInstruction, settlementLegs } from '../data/dealTabs.js';
import useDealActions, { editDealPath } from '../hooks/useDealActions.jsx';
import { formatDate, formatDateTime, formatMoney } from '../utils/format.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './DealPages.css';

// Posting sits on Summary; Charges and Liquidation inside Settlement; the workflow screens already show the queue history
const TABS = ['Summary', 'Service History', 'Messaging', 'Cashflow', 'Settlement', 'Revaluation', 'Balance', 'Documents'];

// Summary: the deal's notes as a note, not a form field
function DealNote({ text, by, at }) {
  if (!text) return null;
  return (
    <section className="deal-note">
      <span className="deal-note__icon" aria-hidden="true">
        <MessageSquareQuote size={18} strokeWidth={1.7} />
      </span>
      <div className="deal-note__body">
        <small>Deal notes</small>
        <p>{text}</p>
        <span className="deal-note__by">
          {by}
          {at ? ` · ${at}` : ''}
        </span>
      </div>
    </section>
  );
}

// a main value with a muted second line under it (keeps the tab tables narrow without losing detail)
const two = (main, sub) => (
  <span className="deal-two">
    <span>{main}</span>
    <small>{sub}</small>
  </span>
);

// Summary's cards open and close like Settlement's: an icon per section, the first two values as the closed line,
// and the first section called "Deal Summary". Only the first starts open.
const SUMMARY_ICONS = [
  [/^deal$|basic|deal summary/i, Briefcase, 'purple'],
  [/pricing|price|amount/i, Tag, 'blue'],
  [/interest|rate/i, Percent, 'green'],
  [/swap/i, Repeat, 'blue'],
  [/implied/i, Calculator, 'amber'],
  [/collateral|compliance|security/i, ShieldCheck, 'green'],
  [/maturity|booking|settlement/i, CalendarCheck, 'amber'],
  [/reporting|currency/i, Globe, 'blue'],
  [/auxiliary/i, Wrench, 'purple'],
];
const textOf = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : typeof v?.props?.children === 'string' ? v.props.children : '');

function SummarySection({ title, fields, children, first, defaultOpen, columns }) {
  const name = first ? 'Deal Summary' : title;
  const [, icon, tone] = SUMMARY_ICONS.find(([re]) => re.test(title)) ?? [null, FileText, 'purple'];
  const meta = (fields ?? [])
    .map(([, value]) => textOf(value))
    .filter((t) => t && t !== '—')
    .slice(0, 2)
    .join(' · ');
  return (
    <AccordionSection title={name} icon={first ? Briefcase : icon} tone={first ? 'purple' : tone} meta={meta} fields={fields} columns={columns} defaultOpen={defaultOpen}>
      {children}
    </AccordionSection>
  );
}

function TabTable({ columns, rows, empty, title, count, actions, totals, onRowClick }) {
  return (
    <Panel className="deal-tab-table" title={title} count={count} actions={actions}>
      <DataTable columns={columns} rows={rows} pageSize={20} compact totals={totals} onRowClick={onRowClick} empty={<EmptyState icon={SearchX} title={empty} />} />
    </Panel>
  );
}

// Operation › Deals › reference: the mini list of deals on the left, the deal on the right
export default function DealDetailsPage() {
  const { ref: slug } = useParams();
  const navigate = useNavigate();
  const deals = useDeals();
  const [q, setQ] = useState('');
  const [params] = useSearchParams();
  const [tab, setTab] = useState(() => (TABS.includes(params.get('tab')) ? params.get('tab') : 'Summary'));
  const [cancelling, setCancelling] = useState(false);
  const toast = useToast();
  const [service, setService] = useState(null); // a Service History row, shown in the slide-out
  const [adjusting, setAdjusting] = useState(false); // Manage service › Adjust
  const [liquidating, setLiquidating] = useState(false); // Manage service › Liquidate (part or full)
  const [revaluing, setRevaluing] = useState(false); // Manage service › Revaluate
  const [confirming, setConfirming] = useState(false); // Manage service › Confirm
  const [message, setMessage] = useState(null); // a Messaging row (SWIFT or e-mail)
  const [doc, setDoc] = useState(null); // a Documents row, shown in the slide-out
  const { dialogs, blocks } = useDealActions({ onDeleted: () => navigate(DEALS_BASE) });
  const ref = slugToRef(slug);
  const deal = deals.find((d) => d.ref === ref);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return deals.filter((d) => !s || `${d.ref} ${d.counterpartyName}`.toLowerCase().includes(s));
  }, [deals, q]);

  if (!deal) {
    return (
      <div className="deal-page country-page">
        <PageHeader backTo={DEALS_BASE} title="Deal" />
        <Panel>
          <EmptyState icon={SearchX} title="Deal not found" description="It may have been deleted. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const v = deal.values;
  const figures = dealFigures(v);
  const extra = { dealStatus: deal.status, dealer: deal.createdBy };
  const b = blocks(deal);

  const ctx = dealContext(deal);
  const ourAccount = accountLabel(v.settlementAccount);
  // amounts sit under a header naming the deal currency; only a leg in another currency carries its code
  const amt = (n, ccy = ctx.ccy) => <span className="num">{n == null ? '—' : ccy === ctx.ccy ? formatAmount(n) : `${ccy} ${formatAmount(n)}`}</span>;
  const inCcy = (label) => `${label} (${ctx.ccy})`;
  const when = (iso) => <span className="muted">{formatDateTime(iso)}</span>;

  // Summary ends with the deal's accounting entries (Posting), closed to start
  const postingTable = () => {
    const rows = postings(deal, ctx, ourAccount);
    const dr = rows.filter((p) => p.side === 'Dr').reduce((s, p) => s + p.amount, 0);
    const cr = rows.filter((p) => p.side === 'Cr').reduce((s, p) => s + p.amount, 0);
    return (
      <div id="deal-posting">
        <AccordionCard
          icon={NotebookPen}
          tone="green"
          title="Posting"
          meta={`${rows.length} entries · ${rows.filter((p) => p.status === 'Posted').length} posted · ${Math.abs(dr - cr) < 0.01 ? 'balanced' : 'out of balance'}`}
          className="deal-tab-table"
        >
          <DataTable
          pageSize={20}
          compact
          empty={<EmptyState icon={SearchX} title="No postings yet" />}
          rows={rows}
          totals={[{ key: 'total' }]}
          columns={[
            { key: 'date', header: 'Posting Date', render: (p) => two(formatDate(p.date), p.batch), total: () => <b>Total</b> },
            { key: 'event', header: 'Event' },
            { key: 'account', header: 'GL / Account', wrap: true },
            { key: 'dr', header: inCcy('Debit'), align: 'right', sortValue: (p) => (p.side === 'Dr' ? p.amount : 0), render: (p) => (p.side === 'Dr' ? amt(p.amount) : <span className="muted">—</span>), total: () => <b>{amt(dr)}</b> },
            { key: 'cr', header: inCcy('Credit'), align: 'right', sortValue: (p) => (p.side === 'Cr' ? p.amount : 0), render: (p) => (p.side === 'Cr' ? amt(p.amount) : <span className="muted">—</span>), total: () => <b>{amt(cr)}</b> },
            { key: 'status', header: 'Status', render: (p) => <StatusPill status={p.status} /> },
          ]}
          />
        </AccordionCard>
      </div>
    );
  };

  const note = <DealNote text={v.dealNotes} by={deal.createdBy} at={formatDateTime(deal.createdAt)} />;

  const tabContent = () => {
    switch (tab) {
      case 'Summary':
        return (
          <>
            <div className="deal-accordions">
              {isNewFamily(deal.productId) ? (
                <FamilySummary deal={deal} DetailSection={SummarySection} note={note} />
              ) : (
                <DealSummary values={v} figures={figures} extra={extra} productId={deal.productId} note={note} Section={SummarySection} />
              )}
              {postingTable()}
            </div>
          </>
        );
      case 'Service History': {
        const rows = dealServices(deal, ctx, ourAccount);
        return (
          <TabTable
            title="Service History"
            count={rows.length}
            actions={
              <Menu
                label={`Manage service for ${deal.ref}`}
                triggerClassName="btn btn--primary btn--inline btn--sm deal-manage"
                trigger={
                  <>
                    Manage service
                    <ChevronDown size={14} />
                  </>
                }
                items={[
                  { label: 'Amend', icon: FilePen, disabled: Boolean(b.amend), disabledReason: b.amend, onClick: () => navigate(editDealPath(deal.ref, true)) },
                  { label: 'Adjust', icon: SlidersHorizontal, disabled: Boolean(b.edit), disabledReason: b.edit, onClick: () => setAdjusting(true) },
                  { label: 'Cancel', icon: XCircle, disabled: Boolean(b.deactivate), disabledReason: b.deactivate, onClick: () => setCancelling(true) },
                  { label: 'Liquidate', icon: PieChart, disabled: Boolean(b.liquidate), disabledReason: b.liquidate, onClick: () => setLiquidating(true) },
                  { label: 'Revaluate', icon: TrendingUp, disabled: !ctx.live, disabledReason: ctx.live ? undefined : 'Only an approved deal can be revalued', onClick: () => setRevaluing(true) },
                  { label: 'Confirm', icon: BadgeCheck, disabled: Boolean(deal.confirmedAt), disabledReason: deal.confirmedAt ? `Confirmed on ${formatDateTime(deal.confirmedAt)}` : undefined, onClick: () => setConfirming(true) },
                ]}
              />
            }
            empty="No service history"
            rows={rows}
            onRowClick={setService}
            columns={[
              { key: 'kind', header: 'Service', render: (s) => two(s.kind, s.ref) },
              { key: 'amount', header: inCcy('Amount'), align: 'right', render: (s) => amt(s.amount, s.currency) },
              { key: 'status', header: 'Status', render: (s) => <StatusPill status={s.status} /> },
              { key: 'started', header: 'Started', sortValue: (s) => s.started ?? '', render: (s) => (s.started ? formatDateTime(s.started) : <span className="muted">—</span>) },
              { key: 'completed', header: 'Completed', sortValue: (s) => s.completed ?? '', render: (s) => (s.completed ? formatDateTime(s.completed) : <span className="muted">—</span>) },
              {
                key: 'actions',
                header: 'Action',
                width: 60,
                align: 'right',
                render: (s) => (
                  // row actions are always the ⋯ menu, never an icon button (16 Dec 2026)
                  <span onClick={(e) => e.stopPropagation()}>
                    <Menu label={`Actions for ${s.kind}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'View', icon: Eye, onClick: () => setService(s) }]} />
                  </span>
                ),
              },
            ]}
          />
        );
      }
      case 'Messaging': {
        const rows = dealMessages(deal, ctx);
        return (
          <TabTable
            title="Messaging"
            count={rows.length}
            empty="No messages yet"
            rows={rows}
            onRowClick={setMessage}
            columns={[
              {
                key: 'type',
                header: 'Message',
                render: (m) =>
                  two(
                    <span className={`deal-channel deal-channel--${m.channel.toLowerCase()}`}>
                      {m.channel === 'Mail' ? <Mail size={13} strokeWidth={1.8} /> : <Send size={13} strokeWidth={1.8} />}
                      {m.channel === 'Mail' ? 'E-mail' : m.type}
                    </span>,
                    m.direction,
                  ),
              },
              { key: 'description', header: 'Description', wrap: true, render: (m) => (m.channel === 'Mail' ? two(m.description, m.subject) : m.description) },
              { key: 'trn', header: 'Reference / Party', wrap: true, render: (m) => two(m.channel === 'Mail' ? m.party : m.trn, m.channel === 'Mail' ? `${m.attachments.length} attachment${m.attachments.length === 1 ? '' : 's'}` : m.party) },
              { key: 'at', header: 'Date & Time', render: (m) => when(m.at) },
              { key: 'status', header: 'Status', render: (m) => <StatusPill status={m.status} /> },
              {
                key: 'actions',
                header: <span className="sr-only">Actions</span>,
                width: 36,
                align: 'right',
                render: (m) => (
                  <span onClick={(e) => e.stopPropagation()}>
                    <Menu label={`Actions for ${m.type}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'View', icon: Eye, onClick: () => setMessage(m) }]} />
                  </span>
                ),
              },
            ]}
          />
        );
      }
      case 'Cashflow': {
        const rows = cashflows(deal, ctx);
        const inflow = rows.filter((f) => f.direction === 'In' && f.currency === ctx.ccy).reduce((s, f) => s + f.amount, 0);
        const outflow = rows.filter((f) => f.direction === 'Out' && f.currency === ctx.ccy).reduce((s, f) => s + f.amount, 0);
        return (
          <>
            <DetailSection
              title="Cashflow"
              fields={[
                ['Charge Account', accountLabel(v.chargeAccount) || '1001-001 · CBN Current Account'],
                ['Settlement Account', ourAccount || '1001-001 · CBN Current Account'],
                ['Start Date', formatDate(ctx.settle)],
                ['End Date', formatDate(ctx.kind === 'fx' ? ctx.settle : ctx.maturity)],
                ['Tenor', ctx.kind === 'fx' ? 'Spot' : `${ctx.tenor} days`],
                [ctx.kind === 'fx' ? 'Exchange Rate' : 'Rate', ctx.kind === 'fx' ? ctx.fxRate.toFixed(4) : `${ctx.rate.toFixed(2)}% p.a.`],
                ['Day Count', ctx.kind === 'fx' ? '—' : 'Actual/365'],
                [ctx.kind === 'fx' ? 'Counter Amount' : 'Interest / Yield', ctx.kind === 'fx' ? `${ctx.counterCcy} ${formatAmount(ctx.counterAmount)}` : `${ctx.ccy} ${formatAmount(ctx.interest)}`],
              ]}
            />
            <TabTable
              title="Cashflow schedule"
              count={rows.length}
              empty="No cashflows"
              rows={rows}
              columns={[
                { key: 'date', header: 'Date', render: (f) => formatDate(f.date) },
                { key: 'flow', header: 'Cashflow', wrap: true },
                { key: 'direction', header: 'In / Out', render: (f) => <span className={`deal-dir deal-dir--${f.direction.toLowerCase()}`}>{f.direction}</span> },
                { key: 'amount', header: inCcy('Amount'), align: 'right', render: (f) => amt(f.amount, f.currency) },
                { key: 'net', header: inCcy('Running Net'), align: 'right', render: (f) => (f.net == null ? <span className="muted">—</span> : amt(f.net)) },
                { key: 'status', header: 'Status', render: (f) => <StatusPill status={f.status} /> },
              ]}
            />
          </>
        );
      }
      case 'Settlement': {
        // four sections that open and close: instruction, legs, charges (was its own tab), liquidation
        const rows = settlementLegs(deal, ctx, ourAccount);
        const liquid = liquidationRows(deal, ctx);
        const fees = charges(deal, ctx);
        const t = chargesTotal(deal, ctx);
        const ssi = Object.fromEntries(settlementInstruction(deal, ctx, ourAccount));
        const open = rows.filter((s) => s.status !== 'Settled').length;
        const grid = (cols, data, opts = {}) => <DataTable columns={cols} rows={data} pageSize={20} compact totals={opts.totals} empty={<EmptyState icon={SearchX} title={opts.empty} />} />;
        return (
          <div className="deal-accordions">
            <AccordionCard icon={Landmark} tone="blue" title="Settlement instruction" meta={`${ssi['Settlement Method']} · ${ssi['SSI Reference']}`} defaultOpen>
              <div className="deal-acc-pad">
                <AttributeGrid items={settlementInstruction(deal, ctx, ourAccount).map(([label, value]) => ({ label, value }))} />
              </div>
            </AccordionCard>
            <AccordionCard icon={ArrowLeftRight} tone="purple" title="Settlement legs" meta={`${rows.length} legs · ${open ? `${open} open` : 'all settled'}`} className="deal-tab-table">
              {grid(
                [
                  { key: 'leg', header: 'Leg', wrap: true, render: (s) => two(s.leg, s.ref) },
                  { key: 'date', header: 'Value Date', render: (s) => formatDate(s.date) },
                  { key: 'way', header: 'Pay / Receive', render: (s) => <span className={`deal-dir deal-dir--${s.way === 'Pay' ? 'out' : 'in'}`}>{s.way}</span> },
                  { key: 'amount', header: inCcy('Amount'), align: 'right', render: (s) => amt(s.amount, s.currency) },
                  { key: 'account', header: 'Account', wrap: true },
                  { key: 'status', header: 'Status', render: (s) => <StatusPill status={s.status} /> },
                ],
                rows,
                { empty: 'Nothing to settle yet' },
              )}
            </AccordionCard>
            <AccordionCard icon={Receipt} tone="amber" title="Charges" meta={`${fees.length} items · total ${ctx.ccy} ${formatAmount(t.total)}`} className="deal-tab-table">
              {grid(
                [
                  { key: 'name', header: 'Charge', wrap: true, render: (r) => two(r.name, `${r.type} · ${r.basis}`), total: () => <b>Total charged</b> },
                  { key: 'rate', header: 'Rate', align: 'right' },
                  { key: 'amount', header: inCcy('Amount'), align: 'right', render: (r) => (r.status === 'Waived' ? <s className="muted">{amt(r.amount)}</s> : amt(r.amount)), total: () => <b>{amt(t.total)}</b> },
                  { key: 'party', header: 'Borne By' },
                  { key: 'account', header: 'GL Account', wrap: true, render: (r) => two(r.account, formatDate(r.date)) },
                  { key: 'status', header: 'Status', render: (r) => <StatusPill status={r.status} /> },
                ],
                fees,
                { empty: 'None configured', totals: [{ key: 'total' }] },
              )}
            </AccordionCard>
            <AccordionCard
              icon={Ban}
              tone="red"
              title="Liquidation"
              meta={liquid.length ? `${liquid.filter((l) => l.status === 'Executed').length} executed · ${liquid.filter((l) => l.status !== 'Executed').length} quotes` : 'None yet'}
              className="deal-tab-table"
            >
              {/* the action sits with the table, not on the section header */}
              <div className="deal-acc-tools">
                <span title={b.liquidate || undefined}>
                  <Button block={false} className="btn--sm" disabled={Boolean(b.liquidate)} onClick={() => setLiquidating(true)}>
                    <Ban size={14} />
                    Liquidate
                  </Button>
                </span>
              </div>
              {grid(
                [
                  { key: 'ref', header: 'Reference', render: (l) => two(<span className="code-link">{l.ref}</span>, `${l.type} · ${formatDate(l.date)}`) },
                  { key: 'amount', header: inCcy('Amount'), headerWrap: true, align: 'right', render: (l) => amt(l.amount) },
                  { key: 'accrued', header: inCcy('Accrued Interest'), headerWrap: true, align: 'right', render: (l) => amt(l.accrued) },
                  { key: 'penalty', header: inCcy('Penalty'), headerWrap: true, align: 'right', render: (l) => (l.penalty ? <span className="deal-neg">{amt(l.penalty)}</span> : <span className="muted">—</span>) },
                  { key: 'net', header: inCcy('Net Proceeds'), headerWrap: true, align: 'right', render: (l) => <b>{amt(l.net)}</b> },
                  { key: 'by', header: 'By' },
                  { key: 'status', header: 'Status', render: (l) => <StatusPill status={l.status} /> },
                ],
                liquid,
                { empty: 'No liquidations' },
              )}
            </AccordionCard>
          </div>
        );
      }
      case 'Revaluation': {
        // SCR-02 Valuation (EGORA-BRD-REV-001): the snapshots of the end-of-day revaluation run, for any date
        return <ValuationView key={deal.ref} dealRef={deal.ref} />;
      }
      case 'Balance': {
        const rows = balanceHistory(deal, ctx);
        const now = rows[rows.length - 1];
        return (
          <TabTable
            title="Balance"
            count={rows.length}
            empty="No balance"
            rows={rows}
            columns={[
              { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
              { key: 'event', header: 'Event' },
              { key: 'movement', header: inCcy('Movement'), align: 'right', render: (r) => (r.movement ? <span className={r.movement < 0 ? 'deal-neg' : 'deal-pos'}>{amt(r.movement)}</span> : <span className="muted">—</span>) },
              { key: 'principal', header: inCcy('Principal'), align: 'right', render: (r) => amt(r.principal) },
              { key: 'accrued', header: inCcy('Accrued Interest'), align: 'right', render: (r) => amt(r.accrued) },
              { key: 'book', header: inCcy('Book Value'), align: 'right', render: (r) => <b>{amt(r.book)}</b> },
            ]}
          />
        );
      }
      default: {
        // Documents: what the product requires and what is on file; view (slide-out) or download each
        const rows = dealDocuments(deal, ctx);
        return (
          <TabTable
            title="Documents"
            count={rows.length}
            empty="No documents"
            rows={rows}
            onRowClick={setDoc}
            columns={[
              { key: 'sn', header: 'S/N', width: 56, render: (x) => rows.indexOf(x) + 1 },
              { key: 'type', header: 'Document Type', wrap: true, render: (x) => (<span className="doc-type"><b>{x.type}</b><small title={x.what}>{x.what}</small></span>) },
              { key: 'ref', header: 'Reference', render: (x) => x.ref ?? <span className="muted">—</span> },
              { key: 'service', header: 'Service', render: (x) => two(<span className="doc-svc">{x.service.name}</span>, x.service.code) },
              { key: 'requirement', header: 'Requirement', render: (x) => <span className={`doc-req${x.requirement === 'Mandatory' ? ' is-must' : ''}`}>{x.requirement}</span> },
              { key: 'issued', header: 'Issue Date', sortValue: (x) => x.issued ?? '', render: (x) => (x.issued ? formatDate(x.issued) : <span className="muted">—</span>) },
              {
                key: 'file',
                header: 'File / Status',
                wrap: true,
                render: (x) => (
                  <span className={`doc-file${x.file ? '' : ' is-none'}`}>
                    <span title={x.file ?? undefined}>{x.file ?? 'No file attached'}</span>
                    <span className={`doc-status${x.status === 'Attached' ? ' is-on' : ''}`}>{x.status}</span>
                  </span>
                ),
              },
              {
                key: 'actions',
                header: 'Action',
                width: 60,
                align: 'right',
                render: (x) => (
                  <span onClick={(e) => e.stopPropagation()}>
                    <Menu
                      label={`Actions for ${x.type}`}
                      triggerClassName="row-action"
                      trigger={<MoreVertical size={16} />}
                      items={[
                        { label: 'View', icon: Eye, onClick: () => setDoc(x) },
                        { label: 'Download', icon: Download, disabled: !(x.paper && x.status === 'Attached'), disabledReason: 'No file attached', onClick: () => downloadDocument(x) },
                      ]}
                    />
                  </span>
                ),
              },
            ]}
          />
        );
      }
    }
  };

  return (
    <div className="deal-page country-page">
      <PageHeader backTo={DEALS_BASE} title="Deal" />

      <div className="country-split">
        <aside className="country-mini" aria-label="Deals">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search reference or counterparty…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((d) => {
              const current = d.ref === deal.ref;
              return (
                <li key={d.ref}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(dealPath(d.ref))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{d.ref}</span>
                    </span>
                    <span className="picker__subtitle">{d.counterpartyName}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No deals match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={deal.ref}>
          {IN_WORKFLOW.includes(deal.status) && deal.queue && (
            <Callout tone={deal.status === 'Rejected' ? 'danger' : deal.status === 'Pending' ? 'warning' : 'info'} title={`In the workflow · ${deal.status} in the ${deal.queue} queue`}>
              {deal.status === 'Rejected'
                ? `Amend it and save to resubmit it from the ${deal.queueHistory[0]?.queue ?? 'FO Input'} queue.`
                : nextQueueOf(deal)
                  ? `Once approved here it moves to the ${nextQueueOf(deal)} queue.`
                  : 'This is its last approval: once approved it is activated.'}
            </Callout>
          )}
          <RecordHero
            visual={<Briefcase size={26} strokeWidth={1.7} />}
            tag={deal.ref}
            title={deal.counterpartyName}
            subtitle={[productName(deal), subProductName(deal)].filter(Boolean).join(' · ')}
            status={deal.status}
            highlights={[
              { icon: CalendarDays, text: `Trade ${formatDate(deal.trade)}` },
              { icon: CalendarCheck, text: `Settlement ${formatDate(deal.settlement)}` },
              { icon: Coins, text: deal.currency },
            ]}
          />

          <FactCards
            facts={[
              { label: 'Start Amount', value: formatMoney(deal.start, deal.currency), icon: Wallet, tone: 'purple' },
              { label: 'Balance Amount', value: formatMoney(deal.balance, deal.currency), icon: Coins, tone: 'blue' },
              { label: 'Trade Date', value: formatDate(deal.trade), icon: CalendarDays, tone: 'green' },
              { label: 'Settlement Date', value: formatDate(deal.settlement), icon: CalendarCheck, tone: 'amber' },
            ]}
          />

          <Panel className="deal-tabs">
            <Tabs label="Deal" tabs={TABS.map((t) => ({ value: t, label: t, title: t }))} value={tab} onChange={setTab} />
          </Panel>

          {tabContent()}

          <RecordActivity items={toTimelineItems(deal.activity, formatDateTime)} />
        </div>
      </div>
      {dialogs}
      {adjusting && (
        <AdjustDealModal
          key={`adj-${deal.ref}`}
          open
          deal={deal}
          onClose={() => setAdjusting(false)}
          onSubmit={({ fields, reason, comment }) => {
            dealsStore.adjust(deal.ref, fields, { reason, comment });
            setAdjusting(false);
            toast(`${deal.ref} adjusted`);
          }}
        />
      )}
      {liquidating && (
        <LiquidateDealModal
          key={`liq-${deal.ref}`}
          open
          deal={deal}
          onClose={() => setLiquidating(false)}
          onSubmit={({ mode, amount, date, reason, comment }) => {
            if (mode === 'part') dealsStore.partLiquidate(deal.ref, amount, { date, reason, comment });
            else dealsStore.liquidate(deal.ref, { reason, comment });
            setLiquidating(false);
            toast(mode === 'part' ? `${deal.currency} ${formatAmount(amount)} of ${deal.ref} liquidated` : `${deal.ref} liquidated in full`);
          }}
        />
      )}
      {revaluing && (
        <RevaluateDealModal
          key={`rvl-${deal.ref}`}
          open
          deal={deal}
          ctx={ctx}
          onClose={() => setRevaluing(false)}
          onSubmit={(r) => {
            dealsStore.revaluate(deal.ref, r);
            setRevaluing(false);
            toast(`${deal.ref} revalued: ${r.result < 0 ? 'loss' : 'gain'} of ${r.ccy} ${formatAmount(Math.abs(r.result))}`);
          }}
        />
      )}
      {confirming && (
        <ConfirmDealModal
          key={`cnf-${deal.ref}`}
          open
          deal={deal}
          ctx={ctx}
          onClose={() => setConfirming(false)}
          onSubmit={(r) => {
            dealsStore.confirm(deal.ref, r);
            setConfirming(false);
            toast(`${deal.ref} confirmed`);
          }}
        />
      )}
      <CancelDealModal
        open={cancelling}
        deal={deal}
        startDate={listFacts(deal.values, deal.productId)?.settlement}
        onClose={() => setCancelling(false)}
        onSubmit={(r) => {
          dealsStore.requestCancel(deal.ref, r);
          setCancelling(false);
          toast(`${r.type} of ${deal.ref} sent for approval`);
        }}
      />
      <ServiceDrawer service={service} deal={deal} onClose={() => setService(null)} />
      <MessageDrawer message={message} deal={deal} onClose={() => setMessage(null)} />
      <DocumentDrawer doc={doc} onClose={() => setDoc(null)} />
    </div>
  );
}
