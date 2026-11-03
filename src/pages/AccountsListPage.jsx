import { useMemo, useState } from 'react';
import { useAppVersion } from '../state/appVersion.js';
import { AccountListV1 } from './AccountPagesV1.jsx';
import { Link, useNavigate } from 'react-router-dom';
import { MoreVertical, Plus, SearchX, Wallet } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import { useToast } from '../components/Toast.jsx';
import { ACCOUNT_STATUSES, accountStatus, useAccounts } from '../data/accounts.js';
import { findEntity } from '../data/legalEntities.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import useAccountActions, { ACCOUNTS_BASE } from '../hooks/useAccountActions.jsx';
import { downloadCsv } from '../utils/csv.js';
import './AccountPages.css';

const entityName = (id) => findEntity(id)?.shortName ?? '—';

function AccountsListLegacy() {
  const navigate = useNavigate();
  const toast = useToast();
  const accounts = useAccounts();
  const { itemsFor, dialogs } = useAccountActions();
  const [query, setQuery] = useState('');
  const [type, setType] = useState(ALL);
  const [currency, setCurrency] = useState(ALL);
  const [status, setStatus] = useState(ALL);

  const typeOptions = useMemo(() => [...new Set(accounts.map((a) => a.accountType))].sort(), [accounts]);
  const currencyOptions = useMemo(() => [...new Set(accounts.map((a) => a.currency))].sort(), [accounts]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter(
      (a) =>
        (type === ALL || a.accountType === type) &&
        (currency === ALL || a.currency === currency) &&
        (status === ALL || accountStatus(a) === status) &&
        (!q || [a.accountId, a.number, a.name, a.glAccount].some((v) => (v ?? '').toLowerCase().includes(q)))
    );
  }, [accounts, query, type, currency, status]);

  const exportCsv = () => {
    downloadCsv(
      'accounts.csv',
      [
        { header: 'Account ID', value: (a) => a.accountId },
        { header: 'Core banking acct. no.', value: (a) => a.number },
        { header: 'Account name', value: (a) => a.name },
        { header: 'Currency', value: (a) => a.currency },
        { header: 'Account type', value: (a) => a.accountType },
        { header: 'Interface order', value: (a) => a.interfaceOrder },
        { header: 'Status', value: accountStatus },
        { header: 'Legal entity', value: (a) => entityName(a.legalEntityId) },
        { header: 'GL account', value: (a) => a.glAccount },
        { header: 'Creation date', value: (a) => a.createdAt.slice(0, 10) },
        { header: 'Created by', value: (a) => a.createdBy },
      ],
      rows
    );
    toast(`Exported ${rows.length} accounts`);
  };

  const columns = [
    {
      key: 'accountId',
      header: 'Account ID',
      headerWrap: true,
      sortable: true,
      render: (a) => (
        <Link to={`${ACCOUNTS_BASE}/${a.id}`} className="cell-link" onClick={(e) => e.stopPropagation()}>
          <b className="ref num">{a.accountId}</b>
        </Link>
      ),
    },
    { key: 'name', header: 'Account Name', headerWrap: true, sortable: true, wrap: true },
    { key: 'currency', header: 'Currency', sortable: true, render: (a) => <span className="code-link">{a.currency}</span> },
    { key: 'accountType', header: 'Account Type', headerWrap: true, sortable: true },
    { key: 'interfaceOrder', header: 'Interface Order', headerWrap: true, sortable: true },
    { key: 'status', header: 'Status', sortable: true, sortValue: accountStatus, render: (a) => <StatusPill status={accountStatus(a)} /> },
    { key: 'legalEntity', header: 'Legal Entity', headerWrap: true, sortable: true, sortValue: (a) => entityName(a.legalEntityId), render: (a) => entityName(a.legalEntityId) },
    { key: 'createdAt', header: 'Creation Date', headerWrap: true, sortable: true, render: (a) => <span className="muted">{ddmmyyyy(a.createdAt.slice(0, 10))}</span> },
    { key: 'createdBy', header: 'Created By', headerWrap: true, sortable: true, render: (a) => <span className="muted">{a.createdBy}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (a) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${a.accountId}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(a)} />
        </span>
      ),
    },
  ];

  return (
    <div className="acct-page">
      <PageHeader
        title="Account Definition"
        subtitle="Internal accounts with their account type, currency, owning entity, settle settings and GL account."
        actions={
          <Button block={false} onClick={() => navigate(`${ACCOUNTS_BASE}/new`)}>
            <Plus size={16} />
            New account
          </Button>
        }
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search account ID, number, name or GL account…"
          filters={[
            { key: 'type', label: 'Account type', allLabel: 'All', value: type, options: typeOptions, onChange: setType },
            { key: 'ccy', label: 'Currency', allLabel: 'All', value: currency, options: currencyOptions, onChange: setCurrency },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: ACCOUNT_STATUSES, onChange: setStatus },
          ]}
          onExport={exportCsv}
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(a) => navigate(`${ACCOUNTS_BASE}/${a.id}`)}
          empty={
            accounts.length === 0 ? (
              <EmptyState icon={Wallet} title="No accounts yet" description="Add the first account to start posting." />
            ) : (
              <EmptyState icon={SearchX} title="No matching accounts" description="Try a different search term or clear the filters." />
            )
          }
        />
        {dialogs}
      </Panel>
    </div>
  );
}

// Version 1 shows the simplified "Account" table; the other versions keep Account Definition
export default function AccountsListPage() {
  return useAppVersion() === 'v1' ? <AccountListV1 /> : <AccountsListLegacy />;
}
