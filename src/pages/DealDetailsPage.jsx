import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Ban, Briefcase, CalendarCheck, CalendarDays, ChevronDown, Coins, Eye, FilePen, FileStack, MailCheck, MoreVertical, NotebookPen, SearchX, Trash2, Undo2, Wallet, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Tabs from '../components/Tabs.jsx';
import Callout from '../components/Callout.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { DealSummary } from '../components/DealSections.jsx';
import { DEALS_BASE, IN_WORKFLOW, dealPath, slugToRef } from '../config/dealProducts.js';
import { accountLabel, dealFigures, formatAmount, nextQueueOf, productName, subProductName, useDeals } from '../data/deals.js';
import useDealActions, { editDealPath } from '../hooks/useDealActions.jsx';
import { formatDate, formatDateTime, formatMoney, todayIso } from '../utils/format.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './DealPages.css';

const TABS = ['Summary', 'Service History', 'Posting', 'Charges', 'Swift Message', 'Cashflow', 'Settlement', 'Balance', 'Queue History', 'Liquidation', 'External Doc.', 'OS Error'];
// once a deal is live it has postings, messages and a settlement
const BOOKED = ['Activated', 'Matured', 'Liquidated', 'Inactive'];

function TabTable({ columns, rows, empty, title, actions }) {
  return (
    <Panel title={title} actions={actions}>
      <DataTable columns={columns} rows={rows} pageSize={10} compact empty={<EmptyState icon={SearchX} title={empty} />} />
    </Panel>
  );
}

// Operation › Deals › reference: the mini list of deals on the left, the deal on the right
export default function DealDetailsPage() {
  const { ref: slug } = useParams();
  const navigate = useNavigate();
  const deals = useDeals();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('Summary');
  const toast = useToast();
  const [viewing, setViewing] = useState(null); // a Service History entry
  const { dialogs, askCancel, askDelete, askLiquidate, askReverse, blocks } = useDealActions({ onDeleted: () => navigate(DEALS_BASE) });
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
  const booked = BOOKED.includes(deal.status);
  const money = (n) => <span className="num">{n == null ? '—' : `${deal.currency} ${formatAmount(n)}`}</span>;

  const tabContent = () => {
    switch (tab) {
      case 'Summary':
        return <DealSummary values={v} figures={figures} extra={extra} productId={deal.productId} />;
      case 'Service History':
        return (
          <TabTable
            empty="No service history"
            rows={deal.activity}
            columns={[
              { key: 'at', header: 'Date & Time', render: (a) => <span className="muted">{formatDateTime(a.at)}</span> },
              { key: 'action', header: 'Service', wrap: true },
              { key: 'by', header: 'User' },
              { key: 'note', header: 'Note', wrap: true, render: (a) => a.note || '—' },
              {
                key: 'actions',
                header: <span className="sr-only">Actions</span>,
                width: 36,
                align: 'right',
                render: (a) => (
                  <Menu
                    label={`Actions for ${a.action}`}
                    triggerClassName="row-action"
                    trigger={<MoreVertical size={16} />}
                    items={[
                      { label: 'View details', icon: Eye, onClick: () => setViewing(a) },
                      { label: 'Reverse Deal', icon: Undo2, danger: true, disabled: Boolean(b.reverse), disabledReason: b.reverse, onClick: () => askReverse(deal) },
                    ]}
                  />
                ),
              },
            ]}
          />
        );
      case 'Posting':
        return (
          <TabTable
            empty="No postings yet"
            rows={booked ? [
              { id: 'p1', date: deal.settlement, account: accountLabel(v.settlementAccount) || '—', side: v.direction === 'Sell' ? 'Cr' : 'Dr', amount: figures.discountedNominal ?? deal.start },
              { id: 'p2', date: deal.settlement, account: accountLabel(v.chargeAccount) || '—', side: v.direction === 'Sell' ? 'Dr' : 'Cr', amount: figures.discountedNominal ?? deal.start },
            ] : []}
            columns={[
              { key: 'date', header: 'Posting Date', render: (p) => formatDate(p.date) },
              { key: 'account', header: 'Account', wrap: true },
              { key: 'side', header: 'Dr/Cr' },
              { key: 'amount', header: 'Amount', align: 'right', render: (p) => money(p.amount) },
            ]}
          />
        );
      case 'Charges':
        return <TabTable empty="None configured" rows={[]} columns={[{ key: 'name', header: 'Charge' }, { key: 'amount', header: 'Amount', align: 'right' }]} />;
      case 'Swift Message':
        return (
          <TabTable
            empty="No messages yet"
            rows={booked ? [{ id: 's1', type: v.deliveryType?.startsWith('Receive') ? 'MT541' : 'MT543', direction: 'Outgoing', at: deal.updatedAt, status: 'Sent' }] : []}
            columns={[
              { key: 'type', header: 'Message Type', render: (m) => <span className="code-link">{m.type}</span> },
              { key: 'direction', header: 'Direction' },
              { key: 'at', header: 'Date & Time', render: (m) => <span className="muted">{formatDateTime(m.at)}</span> },
              { key: 'status', header: 'Status' },
            ]}
          />
        );
      case 'Cashflow':
        return (
          <>
            <DetailSection
              title="Cashflow"
              fields={[
                ['Charge Account', accountLabel(v.chargeAccount) || '—'],
                ['Settlement Account', accountLabel(v.settlementAccount) || '—'],
              ]}
            />
            <TabTable
              empty="No cashflows"
              rows={[
                { id: 'c1', date: v.settlementDate, type: 'Settlement', amount: figures.discountedNominal ?? deal.start },
                ...(v.maturityDate ? [{ id: 'c2', date: v.maturityDate, type: 'Maturity', amount: deal.start }] : []),
              ]}
              columns={[
                { key: 'date', header: 'Date', render: (c) => formatDate(c.date) },
                { key: 'type', header: 'Type' },
                { key: 'amount', header: 'Amount', align: 'right', render: (c) => money(c.amount) },
              ]}
            />
          </>
        );
      case 'Settlement':
        return (
          <TabTable
            empty="Nothing to settle yet"
            rows={booked ? [{ id: 'st1', date: deal.settlement, amount: figures.discountedNominal ?? deal.start, account: accountLabel(v.settlementAccount) || '—', status: deal.settlement <= todayIso() ? 'Settled' : 'Pending' }] : []}
            columns={[
              { key: 'date', header: 'Settlement Date', render: (s) => formatDate(s.date) },
              { key: 'account', header: 'Settlement Account', wrap: true },
              { key: 'amount', header: 'Amount', align: 'right', render: (s) => money(s.amount) },
              { key: 'status', header: 'Status', render: (s) => <StatusPill status={s.status} /> },
            ]}
          />
        );
      case 'Balance':
        return (
          <TabTable
            empty="No balance"
            rows={[{ id: 'b1', date: deal.updatedAt.slice(0, 10), start: deal.start, balance: deal.balance }]}
            columns={[
              { key: 'date', header: 'As Of', render: (r) => formatDate(r.date) },
              { key: 'start', header: 'Start Amount', align: 'right', render: (r) => <span className="num">{formatMoney(r.start, deal.currency)}</span> },
              { key: 'balance', header: 'Balance Amount', align: 'right', render: (r) => <span className="num">{formatMoney(r.balance, deal.currency)}</span> },
            ]}
          />
        );
      case 'Queue History':
        return (
          <TabTable
            empty="No queue history"
            rows={deal.queueHistory}
            columns={[
              { key: 'queue', header: 'Queue' },
              { key: 'action', header: 'Action' },
              { key: 'by', header: 'User' },
              { key: 'at', header: 'Date & Time', render: (h) => <span className="muted">{formatDateTime(h.at)}</span> },
              { key: 'reason', header: 'Reason', wrap: true, render: (h) => h.reason || '—' },
            ]}
          />
        );
      case 'Liquidation':
        return (
          <TabTable
            actions={
              <span title={b.liquidate || undefined}>
                <Button block={false} className="btn--sm" disabled={Boolean(b.liquidate)} onClick={() => askLiquidate(deal)}>
                  <Ban size={14} />
                  Liquidate
                </Button>
              </span>
            }
            title="Liquidation"
            empty="No liquidations"
            rows={deal.liquidations}
            columns={[
              { key: 'date', header: 'Liquidation Date', render: (l) => formatDate(l.date) },
              { key: 'amount', header: 'Amount', align: 'right', render: (l) => money(l.amount) },
              { key: 'by', header: 'By' },
            ]}
          />
        );
      case 'External Doc.':
        return (
          <TabTable
            empty="No external documents"
            rows={v.externalDocs ?? []}
            columns={[
              { key: 'name', header: 'Document' },
              { key: 'link', header: 'Link', wrap: true, render: (x) => <a className="cell-link" href={x.link} target="_blank" rel="noreferrer">{x.link}</a> },
            ]}
          />
        );
      default:
        return <TabTable empty="No errors" rows={[]} columns={[{ key: 'at', header: 'Date & Time' }, { key: 'error', header: 'Error' }]} />;
    }
  };

  return (
    <div className="deal-page country-page">
      <PageHeader
        backTo={DEALS_BASE}
        title="Deal"
        actions={
          <div className="country-actions">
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
                { label: 'Amend Deal', icon: FilePen, disabled: Boolean(b.amend), disabledReason: b.amend, onClick: () => navigate(editDealPath(deal.ref, true)) },
                { label: 'Cancel', icon: XCircle, disabled: Boolean(b.deactivate), disabledReason: b.deactivate, onClick: () => askCancel(deal) },
                { label: 'Dematerialize', icon: FileStack, onClick: () => toast('Dematerialize isn’t available yet') },
                { label: 'Confirmation', icon: MailCheck, onClick: () => setTab('Swift Message') },
                { label: 'Manual Posting', icon: NotebookPen, onClick: () => setTab('Posting') },
              ]}
            />
          </div>
        }
      />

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
            <Tabs label="Deal" tabs={TABS.map((t) => ({ value: t, label: t }))} value={tab} onChange={setTab} />
          </Panel>

          {tabContent()}

          <RecordActivity items={toTimelineItems(deal.activity, formatDateTime)} />

          <section className="country-danger">
            <div>
              <b>Delete this deal</b>
              <small>Removes the deal. This can’t be undone.</small>
            </div>
            <span title={b.delete || undefined}>
              <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" disabled={Boolean(b.delete)} onClick={() => askDelete(deal)}>
                <Trash2 size={14} />
                Delete Deal
              </Button>
            </span>
          </section>
        </div>
      </div>
      {dialogs}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        icon={Eye}
        title={viewing?.action}
        actions={
          <Button variant="neutral" block={false} onClick={() => setViewing(null)}>
            Close
          </Button>
        }
      >
        {viewing && (
          <DetailSection
            fields={[
              ['Date & Time', formatDateTime(viewing.at)],
              ['User', viewing.by],
              ['Note', viewing.note || '—', { wide: true }],
              ...(viewing.changes ?? []).map((c) => [c.field, `${c.from} → ${c.to}`]),
            ]}
          />
        )}
      </Modal>
    </div>
  );
}
