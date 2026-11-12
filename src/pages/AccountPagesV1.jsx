import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Power, Trash2, Building2, CalendarClock, CalendarPlus, Coins, Columns2, History, MoreVertical, Plus, SearchX, Wallet } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import ColumnPicker from '../components/ColumnPicker.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import IconButton from '../components/IconButton.jsx';
import Menu from '../components/Menu.jsx';
import SearchField from '../components/SearchField.jsx';
import DetailSection from '../components/DetailSection.jsx';
import AttributeGrid from '../components/AttributeGrid.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import LookupField from '../components/LookupField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import Callout from '../components/Callout.jsx';
import PullAccountModal from '../components/PullAccountModal.jsx';
import PullMenu from '../components/PullMenu.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { ALL as ANY, BRANCHES, INTERFACE_ORDERS, accountDiff, accountStatus, accountsStore, parentError, useAccounts } from '../data/accounts.js';
import { findEntity } from '../data/legalEntities.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import useAccountActions, { ACCOUNTS_BASE } from '../hooks/useAccountActions.jsx';
import { downloadCsv } from '../utils/csv.js';
import { formatDateTime, todayIso } from '../utils/format.js';
import '../components/RecordPicker.css';
import './AccountPages.css';

/* Version 1 "Account" screens: S/N table, a master/detail view with a mini list, and the matching form. */

const entityName = (id) => findEntity(id)?.shortName ?? '—';
const parentOf = (a) => (a.parentId ? accountsStore.get(a.parentId) : null);
// Version 1 reads Active / Inactive
const status1 = (a) => {
  const s = accountStatus(a);
  return s === 'Enabled' ? 'Active' : s === 'Disabled' ? 'Inactive' : s;
};
const STATUSES = ['Active', 'Inactive', 'Pending approval', 'Rejected'];
const yn = (v) => (v ? 'Yes' : 'No');
const WAITING = 'A change is waiting for approval';

/* ---------- list ---------- */

export function AccountListV1() {
  const navigate = useNavigate();
  const toast = useToast();
  const accounts = useAccounts();
  const { itemsFor, dialogs } = useAccountActions({ withReason: true, allowDelete: false });
  const [query, setQuery] = useState('');
  const [type, setType] = useState(ALL);
  const [currency, setCurrency] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [hidden, setHidden] = useState(() => new Set());
  const [pulling, setPulling] = useState(null); // null | "individual" | "multiple"

  const typeOptions = useMemo(() => [...new Set(accounts.map((a) => a.accountType))].sort(), [accounts]);
  const currencyOptions = useMemo(() => [...new Set(accounts.map((a) => a.currency))].sort(), [accounts]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter(
      (a) =>
        (type === ALL || a.accountType === type) &&
        (currency === ALL || a.currency === currency) &&
        (status === ALL || status1(a) === status) &&
        (!q || [a.number, a.name, a.branch, entityName(a.legalEntityId)].some((v) => (v ?? '').toLowerCase().includes(q)))
    );
  }, [accounts, query, type, currency, status]);

  const exportCsv = () => {
    downloadCsv(
      'accounts.csv',
      [
        { header: 'Core banking acct. no.', value: (a) => a.number },
        { header: 'Name', value: (a) => a.name },
        { header: 'Branch', value: (a) => a.branch },
        { header: 'Type', value: (a) => a.accountType },
        { header: 'Ccy', value: (a) => a.currency },
        { header: 'Legal entity', value: (a) => entityName(a.legalEntityId) },
        { header: 'Interface order', value: (a) => a.interfaceOrder },
        { header: 'Parent account', value: (a) => parentOf(a)?.name ?? '' },
        { header: 'Parent account id', value: (a) => parentOf(a)?.accountId ?? '' },
        { header: 'Creation date/time', value: (a) => formatDateTime(a.createdAt) },
        { header: 'Last closing date', value: (a) => (a.lastClosingDate ? ddmmyyyy(a.lastClosingDate) : '') },
        { header: 'Status', value: status1 },
      ],
      rows
    );
    toast(`Exported ${rows.length} accounts`);
  };

  const all = [
    { key: 'sn', header: 'S/N', width: 56, render: (_a, i) => <span className="muted num">{i + 1}</span> },
    { key: 'number', header: 'Core Banking Acct. No.', headerWrap: true, sortable: true, render: (a) => <b className="ref num">{a.number}</b> },
    { key: 'name', header: 'Name', sortable: true, wrap: true },
    { key: 'branch', header: 'Branch', sortable: true, wrap: true },
    { key: 'accountType', header: 'Type', sortable: true },
    { key: 'currency', header: 'Ccy', sortable: true, render: (a) => <span className="code-link">{a.currency}</span> },
    { key: 'legalEntity', header: 'Legal Entity', headerWrap: true, sortable: true, sortValue: (a) => entityName(a.legalEntityId), render: (a) => entityName(a.legalEntityId) },
    { key: 'status', header: 'Status', sortable: true, sortValue: status1, render: (a) => <StatusPill status={status1(a)} /> },
  ];
  const pickable = all.filter((c) => c.key !== 'sn' && c.key !== 'number').map((c) => ({ key: c.key, label: c.header }));
  const columns = [
    ...all.filter((c) => !hidden.has(c.key)),
    {
      key: 'actions',
      header: <ColumnPicker columns={pickable} hidden={hidden} onToggle={(k) => setHidden((h) => { const n = new Set(h); n.has(k) ? n.delete(k) : n.add(k); return n; })} />,
      width: 36,
      align: 'right',
      render: (a) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${a.number}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(a)} />
        </span>
      ),
    },
  ];

  return (
    <div className="acct-page">
      <PageHeader
        title="Account"
        subtitle="Accounts with their core banking number, branch, type, currency and legal entity."
        actions={
          <>
            <IconButton label="New account" variant="outline" onClick={() => navigate(`${ACCOUNTS_BASE}/new`)}>
              <Plus size={18} />
            </IconButton>
            <PullMenu onPick={setPulling} />
          </>
        }
      />
      <Panel>
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search core banking no., name, branch or entity…"
          filters={[
            { key: 'type', label: 'Type', allLabel: 'All', value: type, options: typeOptions, onChange: setType },
            { key: 'ccy', label: 'Ccy', allLabel: 'All', value: currency, options: currencyOptions, onChange: setCurrency },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: STATUSES, onChange: setStatus },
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
      {pulling && <PullAccountModal key={pulling} initialMode={pulling} onClose={() => setPulling(null)} />}
    </div>
  );
}

/* ---------- view: mini list on the left, details on the right ---------- */

// Shared by the inline Edit box and the inline "create new" box
function AccountFieldsForm({ values, change, set, tick, touch, errorFor, pickRef, isEdit, account }) {
  return (
    <>
      <div className="acct-edit">
        <TextField label="Core Banking Acct. No." required={!isEdit} readOnly={isEdit} value={values.number} onChange={change('number')} onBlur={touch('number')} error={errorFor('number')} placeholder="e.g. 0000012526" inputMode="numeric" />
        <TextField label="Name" required value={values.name} onChange={change('name')} onBlur={touch('name')} error={errorFor('name')} />
        <LookupField label="Type" required lookup="accountType" value={values.accountType} onChange={pickRef('accountType')} error={errorFor('accountType')} placeholder="Select Type" />
        <SelectField label="Interface Order" required value={values.interfaceOrder} onChange={change('interfaceOrder')} onBlur={touch('interfaceOrder')} error={errorFor('interfaceOrder')} options={INTERFACE_ORDERS} placeholder="Select Interface Order" />
        <LookupField label="Legal Entity" required lookup="entity" value={values.legalEntityId} onChange={pickRef('legalEntityId')} error={errorFor('legalEntityId')} placeholder="Select Legal Entity" />
        <LookupField label="Currency" required lookup="currency" value={values.currency} onChange={pickRef('currency')} error={errorFor('currency')} placeholder="Select Currency" />
        <SelectField label="Branch" required value={values.branch} onChange={change('branch')} onBlur={touch('branch')} error={errorFor('branch')} options={BRANCHES} placeholder="Select Branch" />
        <LookupField label="Parent Account" lookup="account" value={values.parentId} onChange={pickRef('parentId')} filter={(a) => a.id !== account?.id} error={errorFor('parentId')} placeholder="No parent" />
        <TextField label="Parent Account Id" value={accountsStore.get(values.parentId)?.accountId ?? ''} readOnly placeholder="Filled in from the parent" />
        <TextField label="Effective Date" required type="date" value={values.effectiveDate} onChange={change('effectiveDate')} onBlur={touch('effectiveDate')} error={errorFor('effectiveDate')} />
        <TextField label="Last Closing Date" type="date" value={values.lastClosingDate} onChange={change('lastClosingDate')} />
        <TextField label="Creation Date/Time" value={account ? formatDateTime(account.createdAt) : 'Set when submitted'} readOnly />
        <div className="acct-edit__checks">
          <Checkbox label="Multicurrency Account" checked={values.multicurrency} onChange={tick('multicurrency')} />
          <Checkbox label="Default Charge Account" checked={values.defaultCharge} onChange={tick('defaultCharge')} />
          <Checkbox label="Portfolio Managed Account" checked={values.portfolioManaged} onChange={tick('portfolioManaged')} />
        </div>
      </div>
      <div className="acct-edit-extra">
        <h3>Additional information</h3>
        <KeyValueEditor
          rows={values.attributes.map((a) => ({ id: a.id, key: a.name, value: a.value }))}
          onChange={(rows) => set('attributes')(rows.map((r, i) => ({ id: r.id ?? `a${Date.now()}${i}`, name: r.key, value: r.value })))}
          keyPlaceholder="Attribute name"
          valuePlaceholder="Attribute value"
        />
        {errorFor('attributes') && <p className="field__error">{errorFor('attributes')}</p>}
      </div>
    </>
  );
}

export function AccountDetailsV1() {
  const { id } = useParams();
  const navigate = useNavigate();
  const accounts = useAccounts();
  const [q, setQ] = useState('');
  const toast = useToast();
  const { dialogs, askDeactivate, askDelete } = useAccountActions({ includeView: false, withReason: true, allowDelete: false, onDeleted: () => navigate(ACCOUNTS_BASE) });
  const account = accounts.find((a) => a.id === id);

  // editing happens right here on the view: the details box turns into inputs
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pulling, setPulling] = useState(null); // null | "individual" | "multiple"
  const [values, setValues] = useState(blank);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    setEditing(false);
    setCreating(false);
  }, [id]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return accounts.filter((a) => !s || `${a.name} ${a.number}`.toLowerCase().includes(s));
  }, [accounts, q]);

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

  const pending = account.status === 'Pending approval';
  const parent = parentOf(account);
  const errors = validate(values, account);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f) => (v) => setValues((x) => ({ ...x, [f]: v }));
  const change = (f) => (e) => set(f)(e.target.value);
  const tick = (f) => (e) => set(f)(e.target.checked);
  const touch = (f) => () => setTouched((t) => ({ ...t, [f]: true }));
  const pickRef = (f) => (v) => (set(f)(v), touch(f)());

  const startEdit = () => {
    setValues(toValues(account));
    setTouched({});
    setSubmitted(false);
    setEditing(true);
  };
  const cancelEdit = () => setEditing(false);
  const saveEdit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const data = { ...values, number: values.number.trim(), name: values.name.trim() };
    if (accountDiff(account, data).length === 0) {
      toast('No changes to submit');
      return setEditing(false);
    }
    accountsStore.submitEdit(account.id, data);
    toast(`Changes to ${account.number} submitted for approval`);
    setEditing(false);
  };

  const startCreating = () => setCreating(true);

  // the + shows the very same form as the list's "New" button, in place; Cancel / back return here
  if (creating) return <AccountFormV1 key="new" onCancel={() => setCreating(false)} />;

  return (
    <div className="acct-page">
      <PageHeader
        backTo={ACCOUNTS_BASE}
        title={
          <span className="page-header__title-combo">
            Account
            {!editing && (
              <Menu
                label="New account"
                align="start"
                triggerClassName="page-header__title-add"
                trigger={<Plus size={16} />}
                items={[
                  { label: 'Pull individual account', icon: Wallet, onClick: () => setPulling('individual') },
                  { label: 'Pull multiple accounts', icon: Wallet, onClick: () => setPulling('multiple') },
                  { label: 'Create from scratch', icon: Pencil, muted: true, hint: 'Enter every detail manually', onClick: startCreating },
                ]}
              />
            )}
          </span>
        }
        actions={
          <div className="acct-actions">
            {editing ? (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={cancelEdit}>
                  Cancel
                </Button>
                <Button block={false} className="btn--sm" onClick={saveEdit}>
                  Save
                </Button>
              </>
            ) : (
              <>
                <Button block={false} className="btn--sm" disabled={pending} title={pending ? WAITING : undefined} onClick={startEdit}>
                  <Pencil size={14} />
                  Edit
                </Button>
                {account.status !== 'Inactive' && (
                  <Button block={false} variant="neutral" className="btn--sm" disabled={pending} title={pending ? WAITING : undefined} onClick={() => askDeactivate(account)}>
                    <Power size={14} />
                    Deactivate
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      {pulling && <PullAccountModal key={pulling} initialMode={pulling} onClose={() => setPulling(null)} />}

      <div className="acct-split">
        <aside className="acct-mini" aria-label="Accounts">
          <div className="acct-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search accounts…" className="picker__search" />
          </div>
          <ul className="acct-mini__list">
            {list.map((a) => {
              const current = a.id === account.id;
              return (
                <li key={a.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(`${ACCOUNTS_BASE}/${a.id}`)}>
                    <span className="picker__title">{a.name}</span>
                    <span className="picker__subtitle">{a.number}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="acct-mini__none">No accounts match “{q}”.</li>}
          </ul>
        </aside>

        <div className="acct-main" key={account.id}>
          <ApprovalBanner record={account} name={account.number} subject="account" store={accountsStore} editTo onEdit={startEdit} deactivateNote="It will no longer be offered for new postings." />

          {!editing && (
            <>
            <RecordHero
              visual={<Wallet size={26} strokeWidth={1.7} />}
              tag={account.number}
              title={account.name}
              subtitle={[account.accountType, account.currency, account.branch].filter(Boolean).join(' · ')}
              status={status1(account)}
              highlights={[{ icon: CalendarClock, text: `Effective ${ddmmyyyy(account.effectiveDate || account.activeFrom)}` }]}
            />

            <FactCards
              facts={[
                { label: 'Currency', value: account.currency, icon: Coins, tone: 'purple' },
                { label: 'Branch', value: account.branch || '—', icon: Building2, tone: 'blue' },
                { label: 'Created', value: ddmmyyyy(account.createdAt.slice(0, 10)), icon: CalendarPlus, tone: 'green' },
                { label: 'Last updated', value: formatDateTime(account.updatedAt), icon: History, tone: 'amber' },
              ]}
            />
            </>
          )}

          {editing ? (
            <DetailSection title="Edit account">
              <AccountFieldsForm values={values} change={change} set={set} tick={tick} touch={touch} errorFor={errorFor} pickRef={pickRef} isEdit account={account} />
            </DetailSection>
          ) : (
            <DetailSection
              title="Basic Info"
              description="How the account is classified, who owns it and where it sits."
              fields={[
                ['Core Banking Acct. No.', <span key="n" className="num">{account.number}</span>],
                ['Name', account.name],
                ['Type', account.accountType],
                ['Interface Order', account.interfaceOrder || '—'],
                ['Legal Entity', entityName(account.legalEntityId)],
                ['Currency', account.currency],
                ['Branch', account.branch || '—'],
                ['Parent Account', parent ? <Link key="p" to={`${ACCOUNTS_BASE}/${parent.id}`} className="cell-link">{parent.name}</Link> : '—'],
                ['Parent Account Id', parent ? <span key="pi" className="num">{parent.accountId}</span> : '—'],
                ['Creation Date/Time', formatDateTime(account.createdAt)],
                ['Effective Date', ddmmyyyy(account.effectiveDate || account.activeFrom)],
                ['Last Closing Date', account.lastClosingDate ? ddmmyyyy(account.lastClosingDate) : '—'],
                ['Multicurrency Account', yn(account.multicurrency)],
                ['Default Charge Account', yn(account.defaultCharge)],
                ['Portfolio Managed Account', yn(account.portfolioManaged)],
                ['Status', status1(account)],
              ]}
            />
  
          )}

          {!editing && (
            <>
            <DetailSection
              title="Additional information"
              description="Extra facts kept against the account."
            >
              <AttributeGrid items={(account.attributes ?? []).map((a) => ({ label: a.name, value: a.value }))} empty="None defined." />
            </DetailSection>
            </>
          )}

          {!editing && (
            <>
            <RecordActivity items={toTimelineItems(account.activity, formatDateTime)} />
  
            <section className="acct-danger">
              <div>
                <b>Recycle this account</b>
                <small>Recycles the account. This can’t be undone.</small>
              </div>
              <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => askDelete(account)}>
                <Trash2 size={14} />
                Recycle account
              </Button>
            </section>
            </>
          )}
        </div>
      </div>
      {dialogs}
    </div>
  );
}

/* ---------- form ---------- */

const blank = () => ({
  number: '',
  name: '',
  accountType: '',
  interfaceOrder: '',
  multicurrency: false,
  legalEntityId: '',
  processingOrg: ANY,
  currency: '',
  branch: '',
  parentId: '',
  effectiveDate: todayIso(),
  lastClosingDate: '',
  defaultCharge: false,
  portfolioManaged: false,
  attributes: [],
});
const toValues = (a) => Object.fromEntries(Object.entries(blank()).map(([k, d]) => [k, a[k] ?? (k === 'effectiveDate' ? a.activeFrom : d) ?? d]));

// the other versions still need these on a record created here
const LEGACY = {
  role: ANY,
  glAccount: '',
  endOfYearAccount: '',
  comment: '',
  checkBalance: false,
  frequency: '',
  day: '',
  rule: '',
  dateRoll: '',
  activeTo: '',
  accountSubtype: 'Settlement',
  lifecycle: 'Enabled',
  interestBearing: false,
  billing: false,
  statement: false,
};

function validate(v, existing) {
  const e = {};
  const number = v.number.trim();
  if (!number) e.number = 'Enter the core banking account number.';
  else if (!/^\d{6,20}$/.test(number)) e.number = 'Use 6–20 digits.';
  else if (accountsStore.isNumberTaken(number, existing?.id)) e.number = `${number} already exists`;
  if (!v.name.trim()) e.name = 'Enter the account name.';
  if (!v.accountType) e.accountType = 'Choose an account type.';
  if (!v.interfaceOrder) e.interfaceOrder = 'Choose an interface order.';
  if (!v.legalEntityId) e.legalEntityId = 'Choose the legal entity.';
  const parentProblem = parentError(existing?.id, v.parentId);
  if (parentProblem) e.parentId = parentProblem;
  if (!v.currency) e.currency = 'Choose a currency.';
  if (!v.branch) e.branch = 'Choose a branch.';
  if (!v.effectiveDate) e.effectiveDate = 'Enter the effective date.';
  if (v.attributes.some((a) => !a.name || !a.value)) e.attributes = 'Give every attribute a name and a value, or remove it.';
  return e;
}

// `onCancel`: shown in place on a record's view page (the + there) — Cancel / back return to that record
export function AccountFormV1({ id, onCancel }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const isEdit = Boolean(id);
  const existing = id ? accountsStore.get(id) : null;
  const [values, setValues] = useState(() => (existing ? toValues(existing) : blank()));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  // lets you compare the original layout against the balanced two-column one — defaults to the original
  const [showWide, setShowWide] = useState(true); // the two-column layout is the default
  const saveDraft = useFormDraft(values, setValues);

  if (isEdit && !existing) {
    return (
      <div className="acct-page">
        <PageHeader backTo={ACCOUNTS_BASE} title="Edit account" />
        <Panel>
          <EmptyState icon={SearchX} title="Account not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const awaiting = existing?.status === 'Pending approval';
  const backTo = isEdit ? `${ACCOUNTS_BASE}/${id}` : ACCOUNTS_BASE;
  const errors = validate(values, existing);
  const ready = Object.keys(errors).length === 0;
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f) => (v) => setValues((s) => ({ ...s, [f]: v }));
  const change = (f) => (e) => set(f)(e.target.value);
  const tick = (f) => (e) => set(f)(e.target.checked);
  const touch = (f) => () => setTouched((t) => ({ ...t, [f]: true }));
  const pickRef = (f) => (v) => (set(f)(v), touch(f)());

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length || awaiting) return;
    const data = { ...values, number: values.number.trim(), name: values.name.trim() };
    if (isEdit) {
      if (accountDiff(existing, data).length === 0) return toast('No changes to submit');
      accountsStore.submitEdit(id, data);
      toast(`Changes to ${existing.number} submitted for approval`);
      navigate(backTo);
    } else {
      const created = accountsStore.submitCreate({ ...LEGACY, ...data, activeFrom: data.effectiveDate });
      success(`${created.number} was submitted for approval. A second user must approve it before it takes effect.`, `${ACCOUNTS_BASE}/${created.id}`);
    }
  };

  const wide = showWide;

  const detailsSection = (
    <FormSection key="details" header={!wide} fold={false} title="Account Details" description="What the account is.">
      <TextField label="Core Banking Acct. No." required value={values.number} onChange={change('number')} onBlur={touch('number')} error={errorFor('number')} placeholder="e.g. 0000012526" inputMode="numeric" readOnly={isEdit} />
      <TextField label="Name" required value={values.name} onChange={change('name')} onBlur={touch('name')} error={errorFor('name')} placeholder="e.g. OGUNSANWO ANJOLA" />
      <LookupField label="Type" required lookup="accountType" value={values.accountType} onChange={pickRef('accountType')} error={errorFor('accountType')} placeholder="Select Type" />
      <SelectField label="Interface Order" required value={values.interfaceOrder} onChange={change('interfaceOrder')} onBlur={touch('interfaceOrder')} error={errorFor('interfaceOrder')} options={INTERFACE_ORDERS} placeholder="Select Interface Order" />
      <LookupField label="Parent Account" lookup="account" value={values.parentId} onChange={pickRef('parentId')} filter={(a) => a.id !== id} error={errorFor('parentId')} placeholder="No parent" />
      <TextField label="Parent Account Id" value={accountsStore.get(values.parentId)?.accountId ?? ''} readOnly placeholder="Filled in from the parent" />
      <TextField label="Last Closing Date" type="date" value={values.lastClosingDate} onChange={change('lastClosingDate')} />
    </FormSection>
  );

  const ownerSection = (
    <FormSection key="owner" header={!wide} fold={false} title="Entity & Branch" description="Who owns the account and where it sits.">
      <LookupField label="Legal Entity" required lookup="entity" value={values.legalEntityId} onChange={pickRef('legalEntityId')} error={errorFor('legalEntityId')} placeholder="Select Legal Entity" />
      <LookupField label="Currency" required lookup="currency" value={values.currency} onChange={pickRef('currency')} error={errorFor('currency')} placeholder="Select Currency" />
      <SelectField label="Branch" required value={values.branch} onChange={change('branch')} onBlur={touch('branch')} error={errorFor('branch')} options={BRANCHES} placeholder="Select Branch" />
      <TextField label="Effective Date" required type="date" value={values.effectiveDate} onChange={change('effectiveDate')} onBlur={touch('effectiveDate')} error={errorFor('effectiveDate')} />
      <TextField label="Creation Date/Time" value={isEdit ? formatDateTime(existing.createdAt) : 'Set when submitted'} readOnly />
      <TextField label="Status" value={isEdit ? status1(existing) : 'Pending approval'} disabled />
    </FormSection>
  );

  const optionsSection = (
    <FormSection key="options" fold={false} title="Account Options" description="How the account behaves.">
      <div className="form-section__full acct-checks">
        <Checkbox label="Multicurrency Account" checked={values.multicurrency} onChange={tick('multicurrency')} />
        <Checkbox label="Default Charge Account" checked={values.defaultCharge} onChange={tick('defaultCharge')} />
        <Checkbox label="Portfolio Managed Account" checked={values.portfolioManaged} onChange={tick('portfolioManaged')} />
      </div>
    </FormSection>
  );

  const additionalInfoSection = (
    <FormSection key="attributes" fold={false} title="Additional information" optional description="Extra facts kept against the account.">
      <div className="form-section__full">
        <KeyValueEditor
          rows={values.attributes.map((a) => ({ id: a.id, key: a.name, value: a.value }))}
          onChange={(rows) => set('attributes')(rows.map((r, i) => ({ id: r.id ?? `a${Date.now()}${i}`, name: r.key, value: r.value })))}
          keyPlaceholder="Attribute name"
          valuePlaceholder="Attribute value"
        />
        {errorFor('attributes') && <p className="field__error">{errors.attributes}</p>}
      </div>
    </FormSection>
  );

  return (
    <div className={`acct-page${wide ? ' acct-page--wide' : ''}`}>
      <PageHeader
        backTo={backTo}
        onBack={onCancel}
        title={isEdit ? `Edit ${existing.number}` : 'New account'}
        actions={
          <IconButton
            label={showWide ? 'Switch to the stacked layout' : 'Back to the two-column layout'}
            variant={showWide ? 'ghost' : 'outline'}
            className={showWide ? 'layout-toggle' : 'layout-toggle is-active'}
            onClick={() => setShowWide((w) => !w)}
          >
            <Columns2 size={16} />
          </IconButton>
        }
      />
      {awaiting && (
        <Callout tone="warning" title="A change is already waiting for approval">
          You can edit {existing.number} again once it has been approved or rejected.
        </Callout>
      )}
      <FormLayout
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <FormButtons
            ready={ready}
            disabled={awaiting}
            onCancel={() => (onCancel ? onCancel() : navigate(backTo))}
            onDraft={() => {
              saveDraft();
              if (onCancel) onCancel();
              else navigate(backTo);
            }}
          />
        }
      >
        {wide ? (
          <>
            <div className="form-row">
              <div className="form-col">{detailsSection}</div>
              <div className="form-col">{ownerSection}</div>
            </div>
            {optionsSection}
            {additionalInfoSection}
          </>
        ) : (
          <>
            {detailsSection}
            {ownerSection}
            {optionsSection}
            {additionalInfoSection}
          </>
        )}
      </FormLayout>
    </div>
  );
}
