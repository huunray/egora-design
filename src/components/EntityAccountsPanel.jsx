import { Wallet } from 'lucide-react';
import Panel from './Panel.jsx';
import DataTable from './DataTable.jsx';
import EmptyState from './EmptyState.jsx';
import StatusPill from './StatusPill.jsx';
import { accountStatus, useAccounts } from '../data/accounts.js';

// the Account module's own wording: Enabled / Disabled read as Active / Inactive
const statusOf = (a) => {
  const s = accountStatus(a);
  return s === 'Enabled' ? 'Active' : s === 'Disabled' ? 'Inactive' : s;
};

/**
 * The Account section on a legal entity's page: the entity's accounts from Static Data › Account,
 * with the same fields as there. Read-only: rows don't open anything.
 */
export default function EntityAccountsPanel({ entity }) {
  const rows = useAccounts().filter((a) => a.legalEntityId === entity.id);

  const columns = [
    { key: 'number', header: 'Account Number', sortable: true, render: (a) => <span className="num">{a.number}</span> },
    { key: 'name', header: 'Account Name', sortable: true, wrap: true },
    { key: 'currency', header: 'Currency', sortable: true, render: (a) => <span className="code-link">{a.currency}</span> },
    { key: 'accountType', header: 'Type', sortable: true },
    { key: 'status', header: 'Status', sortable: true, sortValue: statusOf, render: (a) => <StatusPill status={statusOf(a)} /> },
  ];

  return (
    <Panel id="accounts" title="Account" count={rows.length}>
      <DataTable
        columns={columns}
        rows={rows}
        pageSize={5}
        compact
        empty={<EmptyState icon={Wallet} title="No accounts yet" description={`No accounts in Static Data › Account belong to ${entity.shortName}.`} />}
      />
    </Panel>
  );
}
