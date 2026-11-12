import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Eye, ListChecks, MoreVertical, Pause, Pencil, Play, Plus, SearchX, Trash2, XCircle } from 'lucide-react';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useToast } from '../components/Toast.jsx';
import { ReasonModal } from '../components/AccShared.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import {
  CATEGORIES, RULE_NEW, approveRule, attachmentsOf, latestVersion, openVersion, reactivateRule, readsOf, recycleRule, rejectRule, rulePath,
  ruleStatus, showDate, shownVersion, suspendRule, useRules,
} from '../data/rulesEngine.js';
import { useTradingBooks } from '../data/tradingBooks.js';
import './AccountingPages.css';
import './RulesPages.css';

// "TBK000120 Government Bonds Book": the trading books a rule is attached to
export function usedByText(code, books) {
  const groups = {};
  attachmentsOf(code).filter((a) => a.targetType === 'TRADING_BOOK').forEach((a) => (groups[a.targetId] = (groups[a.targetId] ?? 0) + 1));
  const parts = Object.entries(groups).map(([id, n]) => `${id} ${books.find((b) => b.id === id)?.name ?? ''}${n > 1 ? ` (${n})` : ''}`.trim());
  return parts.length ? parts.join(', ') : '—';
}

// Row actions shared by the list and the rule's view: approve / reject, suspend / reactivate, recycle
export function useRuleActions({ onRecycled } = {}) {
  const toast = useToast();
  const [dialog, setDialog] = useState(null);
  const [reason, setReason] = useState('');
  const close = () => {
    setDialog(null);
    setReason('');
  };
  const run = (r, done) => (r.ok ? toast(r.message ?? done) : toast(r.error, { tone: 'warning' }));
  const approve = (code) => run(approveRule(code), `${code} approved.`);
  const askRecycle = (code) => setDialog({ type: attachmentsOf(code).length ? 'blocked' : 'recycle', code });
  const itemsFor = (r, navigate, { includeView = true } = {}) => {
    const status = ruleStatus(r);
    const pending = openVersion(r)?.status === 'Pending approval';
    return [
      ...(includeView ? [{ label: 'View', icon: Eye, onClick: () => navigate(rulePath(r.code)) }] : []),
      { label: 'Edit', icon: Pencil, disabled: pending, disabledReason: 'A change is waiting for approval.', onClick: () => navigate(`${rulePath(r.code)}?edit=1`) },
      ...(pending
        ? [
            { label: 'Approve', icon: Check, onClick: () => approve(r.code) },
            { label: 'Reject', icon: XCircle, onClick: () => setDialog({ type: 'reject', code: r.code }) },
          ]
        : []),
      ...(status === 'Active' || (pending && shownVersion(r).status === 'Active') ? [{ label: 'Suspend', icon: Pause, onClick: () => setDialog({ type: 'suspend', code: r.code }) }] : []),
      ...(shownVersion(r).status === 'Suspended' ? [{ label: 'Reactivate', icon: Play, onClick: () => run(reactivateRule(r.code), `${r.code} reactivated.`) }] : []),
      { label: 'Recycle', icon: Trash2, danger: true, divider: true, onClick: () => askRecycle(r.code) },
    ];
  };
  const dialogs = (
    <>
      <ReasonModal
        open={dialog?.type === 'reject'}
        onClose={close}
        icon={XCircle}
        tone="danger"
        title={`Reject ${dialog?.code}?`}
        description="Tell the maker why, so they can fix it and resubmit."
        confirmLabel="Reject"
        value={reason}
        onChange={setReason}
        onConfirm={() => {
          run(rejectRule(dialog.code, reason.trim()), `${dialog.code} rejected.`);
          close();
        }}
      />
      <ReasonModal
        open={dialog?.type === 'suspend'}
        onClose={close}
        icon={Pause}
        title={`Suspend ${dialog?.code}?`}
        description="It stops at once: records it is attached to behave as if it isn’t."
        confirmLabel="Suspend"
        value={reason}
        onChange={setReason}
        onConfirm={() => {
          run(suspendRule(dialog.code, reason.trim()), `${dialog.code} suspended.`);
          close();
        }}
      />
      <ConfirmDialog
        open={dialog?.type === 'recycle'}
        title={`Recycle ${dialog?.code}?`}
        message="Nothing uses this rule, so it can be removed with all its versions. This can’t be undone."
        confirmLabel="Recycle"
        onCancel={close}
        onConfirm={() => {
          const code = dialog.code;
          run(recycleRule(code), `${code} recycled.`);
          close();
          onRecycled?.(code);
        }}
      />
      <ConfirmDialog
        open={dialog?.type === 'blocked'}
        tone="primary"
        title={`${dialog?.code} can’t be recycled`}
        message={`It is attached to ${dialog ? attachmentsOf(dialog.code).length : 0} record(s). Suspend it instead: it stops at once and stays attached.`}
        confirmLabel="Suspend instead"
        onCancel={close}
        onConfirm={() => setDialog({ type: 'suspend', code: dialog.code })}
      />
    </>
  );
  return { itemsFor, dialogs, approve, ask: setDialog };
}

// Configuration › Rules Engine: the Business Rules Composer list
export default function RulesListPage() {
  const { rules } = useRules();
  const books = useTradingBooks();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState(ALL);
  const { itemsFor, dialogs } = useRuleActions();

  const needle = q.trim().toLowerCase();
  const rows = rules
    .map((r) => ({ ...r, id: r.code, v: shownVersion(r), status: ruleStatus(r) }))
    .filter((r) => (category === ALL || r.v.data.category === category) && (!needle || `${r.code} ${r.v.data.description}`.toLowerCase().includes(needle)));

  const columns = [
    { key: 'code', header: 'Code', sortable: true, render: (r) => <Link to={rulePath(r.code)} className="rule-code" onClick={(e) => e.stopPropagation()}>{r.code}</Link> },
    {
      key: 'description',
      header: 'Description',
      wrap: true,
      sortValue: (r) => r.v.data.description.toLowerCase(),
      sortable: true,
      render: (r) => (
        <span className="rule-two">
          {r.v.data.description}
          <small className="rule-two__reads">{readsOf({ ...r.v.data, productClass: '', subCategory: '', service: '', legalEntity: '' })}</small>
        </span>
      ),
    },
    { key: 'category', header: 'Category', sortable: true, sortValue: (r) => r.v.data.category, render: (r) => r.v.data.category },
    {
      key: 'productClass',
      header: 'Product Class · Service',
      headerWrap: true,
      sortable: true,
      sortValue: (r) => r.v.data.productClass,
      render: (r) => (
        <span className="rule-two">
          {r.v.data.productClass}
          <small>{[r.v.data.subCategory, r.v.data.service].filter(Boolean).join(' · ')}</small>
        </span>
      ),
    },
    {
      key: 'entity',
      header: 'Legal Entity · Version',
      headerWrap: true,
      sortable: true,
      sortValue: (r) => r.v.data.legalEntity,
      render: (r) => (
        <span className="rule-two">
          {r.v.data.legalEntity || '—'}
          <small>v{latestVersion(r).no}</small>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (r) => (
        <span className="rule-two">
          <StatusPill status={r.status} />
          {r.v.data.expires && <small>Expires {showDate(r.v.data.expires)}</small>}
        </span>
      ),
    },
    { key: 'usedBy', header: 'Used by', wrap: true, render: (r) => <span className="rule-used">{usedByText(r.code, books)}</span> },
    {
      key: 'actions',
      header: '',
      width: 48,
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${r.code}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={itemsFor(r, navigate)} />
        </span>
      ),
    },
  ];

  return (
    <div className="acc-page">
      <Panel
        title="Rules Engine"
        count={rules.length}
        actions={
          <Button block={false} className="btn--sm" onClick={() => navigate(RULE_NEW)}>
            <Plus size={14} />
            New rule
          </Button>
        }
      >
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search code or description…"
          filters={[{ key: 'category', label: 'Category', allLabel: 'All categories', value: category, options: CATEGORIES, onChange: setCategory }]}
        />
        <DataTable
          compact
          columns={columns}
          rows={rows}
          pageSize={10}
          onRowClick={(r) => navigate(rulePath(r.code))}
          rowClass={(r) => (r.status === 'Suspended' || r.status === 'Expired' ? 'row-muted' : undefined)}
          empty={<EmptyState icon={rules.length ? SearchX : ListChecks} title={rules.length ? 'No rules match' : 'No rules yet'} description={rules.length ? 'Try a different search or category.' : 'Create the first one with New rule.'} />}
        />
      </Panel>
      {dialogs}
    </div>
  );
}
