import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Archive, ArrowLeftRight, BookCopy, Eye, FileSpreadsheet, FileText, MoreVertical, Network, Pencil, Plus, Trash2 } from 'lucide-react';
import Panel from './Panel.jsx';
import Tabs from './Tabs.jsx';
import Menu from './Menu.jsx';
import Button from './Button.jsx';
import DataTable from './DataTable.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL as ANY } from './FilterSelect.jsx';
import EmptyState from './EmptyState.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import StatusPill from './StatusPill.jsx';
import { useToast } from './Toast.jsx';
import { downloadExcel } from '../utils/csv.js';
import {
  BOOK_MAPPING_NEW, RULE_MAPPING_NEW, RULE_NEW, RULE_STATUSES, accountName, archiveRule, bookName, canConfigure, ddmmyyyy, deleteRule, holidayText, orgName, bookMappingPath, ruleDefinitionPath, ruleEditPath, ruleEvents, ruleHasPostings, ruleMappingPath, useAccounting,
} from '../data/accounting.js';
import '../pages/AccRules.css';

// Row actions shared by the Rules grid and the rule overview (Delete is blocked once postings exist, FR-RL-07)
export function useRuleActions({ onDeleted } = {}) {
  const toast = useToast();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(null);
  const itemsFor = (r, { includeView = true } = {}) => {
    const admin = canConfigure();
    const why = 'Only the Accounting Admin configures rules.';
    return [
      ...(includeView ? [{ label: 'View', icon: Eye, onClick: () => navigate(ruleDefinitionPath(r.id)) }] : []),
      { label: 'Edit', icon: Pencil, disabled: !admin || r.status === 'Archived', disabledReason: !admin ? why : 'Archived rules can’t be edited.', onClick: () => navigate(ruleEditPath(r.id)) },
      { label: 'Archive', icon: Archive, disabled: !admin || r.status === 'Archived', disabledReason: !admin ? why : 'Already archived.', onClick: () => setConfirm({ type: 'archive', rule: r }) },
      { label: 'Delete', icon: Trash2, danger: true, divider: true, disabled: !admin, disabledReason: why, onClick: () => setConfirm({ type: ruleHasPostings(r.id) ? 'blocked' : 'delete', rule: r }) },
    ];
  };
  const close = () => setConfirm(null);
  const dialogs = (
    <>
      <ConfirmDialog
        open={confirm?.type === 'archive'}
        title={`Archive ${confirm?.rule.name}?`}
        message="An archived rule stops firing. Its postings stay, and it can’t be edited again."
        confirmLabel="Archive"
        onCancel={close}
        onConfirm={() => {
          archiveRule(confirm.rule.id);
          toast(`${confirm.rule.name} archived.`);
          close();
        }}
      />
      <ConfirmDialog
        open={confirm?.type === 'delete'}
        title={`Delete ${confirm?.rule.name}?`}
        message="The rule, its posting lines and its book mappings are removed."
        confirmLabel="Delete"
        onCancel={close}
        onConfirm={() => {
          const res = deleteRule(confirm.rule.id);
          close();
          if (!res.ok) return toast(res.error, { tone: 'warning' });
          toast(`${confirm.rule.name} deleted.`);
          onDeleted?.();
        }}
      />
      <ConfirmDialog
        open={confirm?.type === 'blocked'}
        title="This rule is used by postings"
        message={`${confirm?.rule.id} ${confirm?.rule.name} has produced postings, so it can’t be deleted. Archive it instead: it stops firing and its postings stay.`}
        confirmLabel={confirm?.rule.status === 'Archived' ? 'Close' : 'Archive'}
        tone="primary"
        onCancel={close}
        onConfirm={() => {
          if (confirm.rule.status !== 'Archived') {
            archiveRule(confirm.rule.id);
            toast(`${confirm.rule.name} archived.`);
          }
          close();
        }}
      />
    </>
  );
  return { itemsFor, dialogs };
}

const RULE_EXPORT = [
  { header: 'Rule ID', value: (r) => r.id },
  { header: 'Rule Name', value: (r) => r.name },
  { header: 'Processing Org', value: (r) => orgName(r.processingOrg) },
  { header: 'Currency', value: (r) => r.currency },
  { header: 'Holiday', value: (r) => holidayText(r.holiday) },
  { header: 'Reversal Rule', value: (r) => r.reversalRule },
  { header: 'Adjust Days', value: (r) => r.adjustDays },
  { header: 'Mapped Events', value: (r) => ruleEvents(r).join(', ') },
  { header: 'Book Mappings', value: (r) => r.bookMappings.length },
  { header: 'Status', value: (r) => r.status },
  { header: 'Created By', value: (r) => r.createdBy },
  { header: 'Created On', value: (r) => ddmmyyyy(r.createdAt) },
];
const LINE_EXPORT = [
  { header: 'Rule ID', value: (l) => l.rule.id },
  { header: 'Rule Name', value: (l) => l.rule.name },
  { header: 'Event', value: (l) => l.event },
  { header: 'Polarity', value: (l) => l.polarity },
  { header: 'Debit Account', value: (l) => accountName(l.debitAccount) },
  { header: 'Credit Account', value: (l) => accountName(l.creditAccount) },
  { header: 'Status', value: (l) => l.rule.status },
];
const MAPPING_EXPORT = [
  { header: 'Book Mapping Name', value: (m) => m.name },
  { header: 'Rule ID', value: (m) => m.rule.id },
  { header: 'Rule Name', value: (m) => m.rule.name },
  { header: 'Accounting Book', value: (m) => bookName(m.bookId) },
  { header: 'Product', value: (m) => m.product },
  { header: 'SDF', value: (m) => m.sdf },
  { header: 'Priority', value: (m) => m.priority },
  { header: 'Status', value: (m) => m.rule.status },
];

// Accounting Rules' tabs (?tab=rules&view=…): a rule is built as a definition, its event-to-account mapping and its book mapping
const RULE_VIEWS = ['definition', 'mapping', 'books'];
const VIEW_PATH = { definition: ruleDefinitionPath, mapping: ruleMappingPath, books: bookMappingPath };
const POLARITY = { '+': '+ (Positive)', '−': '− (Negative)' };
// the Mapped Events list on Rule Mapping: All, then these events with their two polarities
const MAPPED_EVENTS = ['Accrual', 'MTM'];

// Configuration › Accounting › Accounting Rules (SCR-04): Rule Definition, Rule Mapping and Book Mapping, each its own table.
// Each tab has its own create screen; ?rule= (set after a save) opens the mapping tabs on that rule.
export default function AccRulesTab() {
  const { rules, role } = useAccounting();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = RULE_VIEWS.includes(params.get('view')) ? params.get('view') : 'definition';
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(ANY);
  const [ruleId, setRuleId] = useState(() => params.get('rule') ?? ANY);
  const [node, setNode] = useState(null); // Rule Mapping: { event, polarity? } picked in Mapped Events
  const { itemsFor, dialogs } = useRuleActions();
  const admin = canConfigure(role);
  const needle = q.trim().toLowerCase();
  const has = (...v) => !needle || v.some((t) => String(t ?? '').toLowerCase().includes(needle));
  const ruleOk = (r) => (status === ANY || r.status === status) && (ruleId === ANY || r.id === ruleId);
  const oneRule = rules.find((r) => r.id === ruleId);

  const ruleRows = rules.filter((r) => (status === ANY || r.status === status) && has(r.id, r.name, r.reversalRule, r.currency, holidayText(r.holiday), ...ruleEvents(r)));
  const ruleLines = rules.filter(ruleOk).flatMap((r) => r.lines.map((l) => ({ ...l, rule: r })));
  const lineRows = ruleLines.filter((l) => (!node || (l.event === node.event && (!node.polarity || l.polarity === node.polarity))) && has(l.event, accountName(l.debitAccount), accountName(l.creditAccount)));
  const mappingRows = rules
    .filter(ruleOk)
    .flatMap((r) => r.bookMappings.map((m) => ({ ...m, rule: r })))
    .filter((m) => has(m.name, bookName(m.bookId), m.product, m.sdf));

  const two = (main, sub) => (
    <span className="acc-rl-two">
      {main}
      <small>{sub}</small>
    </span>
  );
  // with no rule picked, the mapping tables say which rule each row belongs to
  const ruleColumn = oneRule ? [] : [{ key: 'rule', header: 'Rule', sortable: true, sortValue: (x) => x.rule.name, render: (x) => two(<b>{x.rule.name}</b>, x.rule.id) }];

  const definitionColumns = [
    { key: 'name', header: 'Rule', sortable: true, render: (r) => two(<b>{r.name}</b>, r.id) },
    { key: 'org', header: 'Processing Org · Currency', headerWrap: true, sortable: true, sortValue: (r) => orgName(r.processingOrg), render: (r) => two(orgName(r.processingOrg), r.currency) },
    { key: 'holiday', header: 'Holiday · Reversal', sortable: true, sortValue: (r) => holidayText(r.holiday), render: (r) => two(holidayText(r.holiday), `${r.reversalRule}${r.adjustDays ? ` (${r.adjustDays}d)` : ''}`) },
    { key: 'events', header: 'Mapped Events', headerWrap: true, render: (r) => <span className="acc-rl-events">{ruleEvents(r).join(', ') || '—'}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actions',
      header: '',
      width: 48,
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${r.name}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={itemsFor(r)} />
        </span>
      ),
    },
  ];
  const mappingColumns = [
    ...ruleColumn,
    { key: 'event', header: 'Event', sortable: true },
    { key: 'polarity', header: 'Polarity', sortable: true },
    { key: 'debit', header: 'Debit Account', sortable: true, sortValue: (l) => accountName(l.debitAccount), render: (l) => accountName(l.debitAccount) },
    { key: 'credit', header: 'Credit Account', sortable: true, sortValue: (l) => accountName(l.creditAccount), render: (l) => accountName(l.creditAccount) },
  ];
  const bookColumns = [
    ...ruleColumn,
    { key: 'name', header: 'Name', sortable: true, render: (m) => <b>{m.name}</b> },
    { key: 'book', header: 'Accounting Book', sortable: true, sortValue: (m) => bookName(m.bookId), render: (m) => bookName(m.bookId) },
    { key: 'product', header: 'Product Type', sortable: true },
    { key: 'sdf', header: 'SDF', sortable: true, render: (m) => m.sdf || '—' },
    { key: 'priority', header: 'Priority', align: 'right', sortable: true, render: (m) => <span className="acc-num">{m.priority}</span> },
    { key: 'status', header: 'Status', sortable: true, sortValue: (m) => m.rule.status, render: (m) => <StatusPill status={m.rule.status} /> },
  ];

  const TABLES = {
    definition: { title: 'Rule Definition', rows: ruleRows, columns: definitionColumns, file: 'accounting-rule-definitions.xls', exportCols: RULE_EXPORT, search: 'Search rule, currency, holiday or event…', newLabel: 'New rule', onNew: () => navigate(RULE_NEW) },
    mapping: { title: 'Rule Mapping', rows: lineRows, columns: mappingColumns, file: 'accounting-rule-mappings.xls', exportCols: LINE_EXPORT, search: 'Search event or account…', newLabel: 'New rule mapping', onNew: () => navigate(`${RULE_MAPPING_NEW}${oneRule ? `?rule=${oneRule.id}` : ''}`) },
    books: { title: 'Book Mapping', rows: mappingRows, columns: bookColumns, file: 'accounting-book-mappings.xls', exportCols: MAPPING_EXPORT, search: 'Search name, book, product or SDF…', newLabel: 'New book mapping', onNew: () => navigate(`${BOOK_MAPPING_NEW}${oneRule ? `?rule=${oneRule.id}` : ''}`) },
  };
  const t = TABLES[view];
  const filters = [
    ...(view === 'definition' ? [] : [{ key: 'rule', label: 'Rule', value: ruleId, options: rules.map((r) => ({ value: r.id, label: `${r.id} · ${r.name}` })), onChange: (v) => (setRuleId(v), setNode(null)) }]),
    { key: 'status', label: 'Status', value: status, options: RULE_STATUSES, onChange: setStatus },
  ];

  const table = (
    <Panel
      title={t.title}
      count={t.rows.length}
      actions={
        admin && (
          <Button block={false} className="btn--sm" onClick={t.onNew}>
            <Plus size={14} />
            {t.newLabel}
          </Button>
        )
      }
    >
      <TableToolbar
        search={q}
        onSearch={setQ}
        searchPlaceholder={t.search}
        filters={filters}
        actions={
          <Button variant="neutral" block={false} className="btn--sm" onClick={() => downloadExcel(t.file, t.exportCols, t.rows)}>
            <FileSpreadsheet size={14} />
            Export to Excel
          </Button>
        }
      />
      <DataTable
        compact
        pageSize={10}
        rows={t.rows}
        columns={t.columns}
        onRowClick={(x) => navigate(VIEW_PATH[view](x.id))}
        empty={<EmptyState icon={Network} title={`No ${t.title.toLowerCase()} records match`} description="Try a different search or filter." />}
      />
    </Panel>
  );

  return (
    <div className="acc-tab acc-rl-tabs">
      <Tabs
        label="Accounting Rules"
        value={view}
        onChange={(v) => setParams({ tab: 'rules', view: v })}
        tabs={[
          { value: 'definition', label: 'Rule Definition', icon: FileText },
          { value: 'mapping', label: 'Rule Mapping', icon: ArrowLeftRight },
          { value: 'books', label: 'Book Mapping', icon: BookCopy },
        ]}
      />
      {view === 'mapping' ? (
        <div className="acc-rl-map">
          <Panel title="Mapped Events" className="acc-rl-tree">
            <div className="acc-rl-tree__body">
              <button type="button" className={`acc-rl-tree__root${node ? '' : ' is-current'}`} onClick={() => setNode(null)}>
                All
              </button>
              <ul>
                {MAPPED_EVENTS.map((ev) => (
                  <li key={ev}>
                    <button type="button" className={`acc-rl-tree__event${node?.event === ev && !node.polarity ? ' is-current' : ''}`} onClick={() => setNode({ event: ev })}>
                      {ev}
                    </button>
                    <ul>
                      {['+', '−'].map((p) => (
                        <li key={p}>
                          <button type="button" className={node?.event === ev && node.polarity === p ? 'is-current' : undefined} onClick={() => setNode({ event: ev, polarity: p })}>
                            {POLARITY[p]}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          </Panel>
          {table}
        </div>
      ) : (
        table
      )}
      {dialogs}
    </div>
  );
}
