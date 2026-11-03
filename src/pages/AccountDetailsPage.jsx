import { useState } from 'react';
import { AccountDetailsV1 } from './AccountPagesV1.jsx';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppVersion } from '../state/appVersion.js';
import { CalendarClock, Coins, MoreHorizontal, SearchX, Wallet } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import FactCards from '../components/FactCard.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import RecordHero from '../components/RecordHero.jsx';
import RecordNav from '../components/RecordNav.jsx';
import RecordPicker from '../components/RecordPicker.jsx';
import SectionNav from '../components/SectionNav.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import AttributeGrid from '../components/AttributeGrid.jsx';
import { ACCOUNT_STATUSES, accountStatus, accountsStore, childAccounts, useAccounts } from '../data/accounts.js';
import { findEntity } from '../data/legalEntities.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import useAccountActions, { ACCOUNTS_BASE } from '../hooks/useAccountActions.jsx';
import { LE_BASE } from '../hooks/useEntityActions.jsx';
import { formatDateTime } from '../utils/format.js';
import './AccountPages.css';

const dash = (v) => v || '—';
const day = (v) => (v ? ddmmyyyy(v) : '—');
const yn = (v) => (v ? 'Yes' : 'No');

function AccountDetailsLegacy() {
  const { id } = useParams();
  const navigate = useNavigate();
  const accounts = useAccounts();
  const v2 = useAppVersion() === 'v2';
  const [pickerOpen, setPickerOpen] = useState(false);
  const { itemsFor, dialogs } = useAccountActions({ includeView: false, onDeleted: () => navigate(ACCOUNTS_BASE) });

  const index = accounts.findIndex((a) => a.id === id);
  const account = accounts[index];
  const prev = accounts[index - 1];
  const next = accounts[index + 1];
  const goTo = (a) => navigate(`${ACCOUNTS_BASE}/${a.id}`);

  if (!account) {
    return (
      <div className="acct-page">
        <PageHeader backTo={ACCOUNTS_BASE} title="Account" />
        <Panel>
          <EmptyState icon={SearchX} title="Account not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const entity = findEntity(account.legalEntityId);
  const status = accountStatus(account);
  const parent = account.parentId ? accountsStore.get(account.parentId) : null;
  const closing = account.endOfYearAccount ? accountsStore.get(account.endOfYearAccount) : null;
  const kids = childAccounts(account.id);
  const accountLink = (a) =>
    a ? (
      <Link key={a.id} className="cell-link" to={`${ACCOUNTS_BASE}/${a.id}`}>
        {a.accountId} <small className="muted">— {a.name}</small>
      </Link>
    ) : (
      '—'
    );

  return (
    <div className="acct-page">
      <PageHeader
        backTo={ACCOUNTS_BASE}
        title="Account"
        subtitle={
          <RecordNav
            label="All accounts"
            index={index}
            total={accounts.length}
            onOpenList={() => setPickerOpen(true)}
            onPrev={prev && (() => goTo(prev))}
            onNext={next && (() => goTo(next))}
          />
        }
        actions={<Menu label={`Actions for ${account.accountId}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={itemsFor(account)} />}
      />

      <ApprovalBanner record={account} name={account.accountId} subject="account" store={accountsStore} editTo onEdit={() => navigate(`${ACCOUNTS_BASE}/${account.id}/edit`)} deactivateNote="It will no longer be offered for new postings." />

      <div className="detail-body" key={account.id}>
        <RecordHero
          visual={<Wallet size={26} strokeWidth={1.7} />}
          tag={account.accountId}
          title={account.name}
          subtitle={`${account.accountType} · ${account.currency} · ${account.accountSubtype}`}
          status={status}
          watermark={Wallet}
          highlights={[
            account.glAccount && { icon: Coins, text: `GL ${account.glAccount}` },
            { icon: CalendarClock, text: `Active ${day(account.activeFrom)} → ${account.activeTo ? ddmmyyyy(account.activeTo) : 'open'}` },
            account.checkBalance && { icon: CalendarClock, text: `Balance check ${account.frequency.toLowerCase()}` },
          ].filter(Boolean)}
        />

        {v2 ? (
          <>
        <div className="acct-cols">
          <DetailSection
            title="Account Details"
            fields={[
              ['Account Name', account.name],
              ['Legal Entity', entity ? <Link key="e" className="cell-link" to={`${LE_BASE}/${entity.id}`}>{entity.fullName}</Link> : '—'],
              ['Account ID', <span key="i" className="num">{account.accountId}</span>],
              ['Role', dash(account.role)],
              ['Creation Date', formatDateTime(account.createdAt)],
              ['Currency', account.currency],
              ['Created By', dash(account.createdBy)],
              ['Account Type', account.accountType],
              ['End of Year Closing Account', accountLink(closing)],
              ['Last Closing Date', day(account.lastClosingDate)],
              ['Interface Order', dash(account.interfaceOrder)],
              ['Parent', accountLink(parent)],
              ['Comment', dash(account.comment)],
              ['Parent ID', dash(parent?.accountId)],
              ['Check Balance', yn(account.checkBalance), { wide: true }],
              ...(account.checkBalance
                ? [
                    ['Frequency', account.frequency],
                    ['Day', account.day],
                    ['Rule', account.rule],
                    ['Date Roll', account.dateRoll],
                  ]
                : []),
            ]}
          />
          <DetailSection
            title="Settle Account Details"
            fields={[
              ['Active From', day(account.activeFrom)],
              ['Active To', account.activeTo ? ddmmyyyy(account.activeTo) : 'Open-ended'],
              ['Account Subtype', dash(account.accountSubtype)],
              ['Status', status],
              ['Interest Bearing', yn(account.interestBearing)],
              ['Billing', yn(account.billing)],
              ['Statement', yn(account.statement)],
            ]}
          />
          <DetailSection title="Attributes">
            <AttributeGrid items={account.attributes.map((a) => ({ label: a.name, value: a.value }))} empty="None defined." />
          </DetailSection>
        </div>
        <RecordActivity items={toTimelineItems(account.activity, formatDateTime)} />
          </>
        ) : (
          <>
        <FactCards
          facts={[
            { label: 'Core banking acct. no.', value: account.number },
            { label: 'Interface order', value: account.interfaceOrder || '—' },
            { label: 'Created', value: `${day(account.createdAt.slice(0, 10))} by ${account.createdBy}` },
            { label: 'Last updated', value: formatDateTime(account.updatedAt) },
          ]}
        />

        <SectionNav />

        <div className="detail-cols">
          <div className="detail-cols__main">
            <DetailSection
              title="Account details"
              description="How the account is classified, who owns it and where it posts."
              fields={[
                ['Account ID', <span key="i" className="num">{account.accountId}</span>],
                ['Core banking acct. no.', account.number],
                ['Account name', account.name],
                ['Legal entity', entity ? <Link key="e" className="cell-link" to={`${LE_BASE}/${entity.id}`}>{entity.fullName} <small className="muted">({entity.shortName})</small></Link> : '—'],
                ['Processing organization', org],
                ['Role', dash(account.role)],
                ['Currency', account.currency],
                ['Account type', account.accountType],
                ['GL account', <span key="g" className="num">{account.glAccount}</span>],
                ['Interface order', dash(account.interfaceOrder)],
                ['Parent', accountLink(parent)],
                ['End of year closing account', accountLink(closing)],
                ['Last closing date', day(account.lastClosingDate)],
                ['Creation date', formatDateTime(account.createdAt)],
                ['Created by', dash(account.createdBy)],
                ['Comment', dash(account.comment), { wide: true }],
              ]}
            >
              {kids.length > 0 && (
                <div className="acct-kids">
                  <h3>Child accounts</h3>
                  <ul>
                    {kids.map((k) => (
                      <li key={k.id}>{accountLink(k)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </DetailSection>

            <DetailSection
              title="Settle account details"
              description="When the account is active and how it behaves."
              fields={[
                ['Active from', day(account.activeFrom)],
                ['Active to', account.activeTo ? ddmmyyyy(account.activeTo) : 'Open-ended'],
                ['Account subtype', dash(account.accountSubtype)],
                ['Status', status],
                ['Interest bearing', yn(account.interestBearing)],
                ['Billing', yn(account.billing)],
                ['Statement', yn(account.statement)],
              ]}
            />

            <DetailSection
              title="Check balance"
              description="Whether the account’s balance is checked on a schedule."
              fields={
                account.checkBalance
                  ? [
                      ['Check balance', 'Yes'],
                      ['Frequency', account.frequency],
                      ['Day', account.day],
                      ['Rule', account.rule],
                      ['Date roll', account.dateRoll],
                    ]
                  : [['Check balance', 'No']]
              }
            />

            <Panel title="Attributes" count={account.attributes.length} description="Extra facts kept against the account.">
              <AttributeGrid items={account.attributes.map((a) => ({ label: a.name, value: a.value }))} empty="No attributes defined." />
            </Panel>
          </div>
          <div className="detail-cols__side">
            <RecordActivity items={toTimelineItems(account.activity, formatDateTime)} />
          </div>
        </div>
          </>
        )}
      </div>

      <RecordPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Accounts"
        currentId={account.id}
        searchPlaceholder="Search ID, number or name…"
        statuses={ACCOUNT_STATUSES}
        items={accounts.map((a) => ({ id: a.id, title: a.name, subtitle: a.accountId, meta: `${a.accountType} · ${a.currency}`, status: accountStatus(a), search: `${a.accountId} ${a.number} ${a.name} ${a.glAccount}` }))}
        onSelect={(selectedId) => {
          setPickerOpen(false);
          navigate(`${ACCOUNTS_BASE}/${selectedId}`);
        }}
      />
      {dialogs}
    </div>
  );
}

export default function AccountDetailsPage() {
  return useAppVersion() === 'v1' ? <AccountDetailsV1 /> : <AccountDetailsLegacy />;
}
