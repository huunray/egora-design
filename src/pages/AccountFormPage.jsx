import { useState } from 'react';
import { AccountFormV1 } from './AccountPagesV1.jsx';
import { useNavigate, useParams } from 'react-router-dom';
import { useAppVersion } from '../state/appVersion.js';
import { Columns2, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import LookupField from '../components/LookupField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import Callout from '../components/Callout.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import IconButton from '../components/IconButton.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { ALL, BALANCE_DAYS, BALANCE_RULES, DATE_ROLLS, FREQUENCIES, INTERFACE_ORDERS, LIFECYCLES, SUBTYPES, accountDiff, accountsStore, nextAccountId, parentError } from '../data/accounts.js';
import { findEntity } from '../data/legalEntities.js';
import { formatDateTime, todayIso } from '../utils/format.js';
import { ACCOUNTS_BASE } from '../hooks/useAccountActions.jsx';
import './AccountPages.css';

const blank = () => ({
  number: '',
  name: '',
  legalEntityId: '',
  processingOrg: ALL,
  role: '',
  currency: '',
  accountType: '',
  glAccount: '',
  interfaceOrder: '',
  parentId: '',
  endOfYearAccount: '',
  lastClosingDate: '',
  comment: '',
  checkBalance: false,
  frequency: '',
  day: '',
  rule: '',
  dateRoll: '',
  activeFrom: todayIso(),
  activeTo: '',
  accountSubtype: '',
  lifecycle: 'Enabled',
  interestBearing: false,
  billing: false,
  statement: false,
  attributes: [],
});

// edit: start from the record, filling anything older records don't have yet
const toValues = (a) => Object.fromEntries(Object.entries(blank()).map(([k, d]) => [k, a[k] ?? d]));

function validate(v, existing, v2) {
  const e = {};
  const number = v.number.trim();
  // Version 2 doesn't ask for the account number or GL account: the Account ID identifies the account
  if (!number) {
    if (!v2) e.number = 'Enter the core banking account number.';
  } else if (!/^\d{6,20}$/.test(number)) e.number = 'Use 6–20 digits.';
  else if (accountsStore.isNumberTaken(number, existing?.id)) e.number = `${number} already exists`;
  if (!v.name.trim()) e.name = 'Enter the account name.';
  if (!v.legalEntityId) e.legalEntityId = 'Choose the owning legal entity.';
  if (!v.currency) e.currency = 'Choose a currency.';
  if (!v.accountType) e.accountType = 'Choose an account type.';
  if (!v2 && !v.glAccount.trim()) e.glAccount = 'Enter the GL account.';
  if (!v.interfaceOrder) e.interfaceOrder = 'Choose an interface order.';
  const parentProblem = parentError(existing?.id, v.parentId);
  if (parentProblem) e.parentId = parentProblem;
  if (existing && v.endOfYearAccount && v.endOfYearAccount === existing.id) e.endOfYearAccount = 'Choose a different account.';
  const isSettlement = v.accountType === 'Settlement Account';
  if (isSettlement) {
    if (!v.activeFrom) e.activeFrom = 'Enter the date the account becomes active.';
    if (v.activeTo && v.activeFrom && v.activeTo < v.activeFrom) e.activeTo = 'Active To must be after Active From.';
    if (!v.accountSubtype) e.accountSubtype = 'Choose an account subtype.';
    if (!v.lifecycle) e.lifecycle = 'Choose a status.';
  }
  if (v.checkBalance) {
    if (!v.frequency) e.frequency = 'Choose how often.';
    if (!v.day) e.day = 'Choose the day.';
    if (!v.rule) e.rule = 'Choose a rule.';
    if (!v.dateRoll) e.dateRoll = 'Choose a date roll.';
  }
  if (v.attributes.some((a) => !a.name || !a.value)) e.attributes = 'Give every attribute a name and a value, or remove it.';
  return e;
}

// Create (/new) or edit (/:id/edit) an account. Remounts per record so state never leaks.
export default function AccountFormPage() {
  const { id } = useParams();
  const v1 = useAppVersion() === 'v1';
  return v1 ? <AccountFormV1 key={id ?? 'new'} id={id} /> : <AccountForm key={id ?? 'new'} id={id} />;
}

function AccountForm({ id }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const v2 = useAppVersion() === 'v2';
  const isEdit = Boolean(id);
  const existing = id ? accountsStore.get(id) : null;
  const [values, setValues] = useState(() => (existing ? toValues(existing) : blank()));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [newId] = useState(() => nextAccountId());
  // trial: lets you compare the original layout against the balanced two-column one below — defaults to the original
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
  const errors = validate(values, existing, v2);
  const ready = Object.keys(errors).length === 0;
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const change = (f) => (e) => setValues((v) => ({ ...v, [f]: e.target.value }));
  const set = (f) => (value) => setValues((v) => ({ ...v, [f]: value }));
  const tick = (f) => (e) => setValues((v) => ({ ...v, [f]: e.target.checked }));
  const blur = (f) => () => setTouched((t) => ({ ...t, [f]: true }));

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length || awaiting) return;
    const data = { ...values, number: values.number.trim(), name: values.name.trim(), glAccount: values.glAccount.trim(), comment: values.comment.trim() };
    if (!data.number) data.number = (existing?.accountId ?? newId).replace(/\D/g, '');
    if (!data.checkBalance) Object.assign(data, { frequency: '', day: '', rule: '', dateRoll: '' });
    if (isEdit) {
      if (accountDiff(existing, data).length === 0) return toast('No changes to submit');
      accountsStore.submitEdit(id, data);
      toast(`Changes to ${existing.accountId} submitted for approval`);
      navigate(`${ACCOUNTS_BASE}/${id}`);
    } else {
      const created = accountsStore.submitCreate(data);
      success(`${created.accountId} was submitted for approval. A second user must approve it before it takes effect.`, `${ACCOUNTS_BASE}/${created.id}`);
    }
  };

  const entity = findEntity(values.legalEntityId);
  const parent = values.parentId ? accountsStore.get(values.parentId) : null;
  const selectOf = (label, field, options, extra = {}) => (
    <SelectField label={label} value={values[field]} onChange={change(field)} onBlur={blur(field)} error={errorFor(field)} options={options} placeholder="Select" {...extra} />
  );

  // Trial: on v1, sections can sit in two balanced columns instead of stacked full-width.
  const canToggleLayout = !v2;
  const wide = canToggleLayout && showWide;

  const identitySection = (
    <FormSection key="identity" header={!wide} fold={!wide} title="Account Details" description="What the account is, who owns it and where it posts.">
      <TextField label="Account ID" value={isEdit ? existing.accountId : newId} readOnly hint="Generated on save" />
      <TextField label="Core Banking Acct. No." required value={values.number} onChange={change('number')} onBlur={blur('number')} error={errorFor('number')} placeholder="e.g. 1000400001" inputMode="numeric" readOnly={isEdit} hint={isEdit ? 'The number can’t be changed once the account exists.' : '6–20 digits, unique.'} />
      <TextField label="Account Name" required value={values.name} onChange={change('name')} onBlur={blur('name')} error={errorFor('name')} placeholder="e.g. USD Settlement Account – NY" />
      <LookupField label="Legal Entity" required lookup="entity" value={values.legalEntityId} onChange={(v) => (setValues((s) => ({ ...s, legalEntityId: v, role: '' })), blur('legalEntityId')())} error={errorFor('legalEntityId')} placeholder="Select Legal Entity" hint="The entity that owns the account." />
      <LookupField label="Currency" required lookup="currency" value={values.currency} onChange={(v) => (set('currency')(v), blur('currency')())} error={errorFor('currency')} placeholder="Select Currency" />
      <LookupField label="Account Type" required lookup="accountType" value={values.accountType} onChange={(v) => (set('accountType')(v), blur('accountType')())} error={errorFor('accountType')} placeholder="Select Account Type" hint="Maintained in Domain Data (domain accountType)." />
      <TextField label="GL Account" required value={values.glAccount} onChange={change('glAccount')} onBlur={blur('glAccount')} error={errorFor('glAccount')} placeholder="e.g. 1010-USD-001" hint="The general-ledger account this account posts to." />
      <div className="form-section__full">
        <TextAreaField label="Comment" rows={3} value={values.comment} onChange={change('comment')} placeholder="e.g. Settlement account for USD cash transactions at New York Branch." />
      </div>
    </FormSection>
  );

  const referencesSection = (
    <FormSection key="references" header={!wide} fold={!wide} title="References & routing" description="How the account is identified and routed elsewhere.">
      <LookupField label="Role" lookup="roleAll" value={values.role} onChange={set('role')} filter={(r) => r.name === ALL || !entity || entity.roles.includes(r.name)} placeholder="Select Role" hint="ALL, or a role the legal entity holds." />
      {selectOf('Interface Order', 'interfaceOrder', INTERFACE_ORDERS, { required: true })}
      <LookupField label="Parent" lookup="account" value={values.parentId} onChange={set('parentId')} filter={(a) => a.id !== id} error={errorFor('parentId')} placeholder="No parent" />
      <TextField label="Parent ID" value={parent?.accountId ?? ''} readOnly placeholder="Filled in from the parent" />
      <LookupField label="End of Year Closing Account" lookup="account" value={values.endOfYearAccount} onChange={set('endOfYearAccount')} filter={(a) => a.id !== id} error={errorFor('endOfYearAccount')} placeholder="Select account" />
      <TextField label="Last Closing Date" type="date" value={values.lastClosingDate} onChange={change('lastClosingDate')} />
      <TextField label="Creation Date" value={formatDateTime(existing?.createdAt ?? new Date().toISOString())} readOnly hint="Filled in automatically" />
      <TextField label="Created By" value={existing?.createdBy ?? 'You'} readOnly hint="Filled in automatically" />
    </FormSection>
  );

  const settleSection = values.accountType === 'Settlement Account' && (
    <FormSection key="settle" header={!wide} fold={!wide} title="Settle Account Details" description="When the account is active and how it behaves.">
      <TextField label="Active From" required type="date" value={values.activeFrom} onChange={change('activeFrom')} onBlur={blur('activeFrom')} error={errorFor('activeFrom')} />
      <TextField label="Active To" type="date" value={values.activeTo} onChange={change('activeTo')} onBlur={blur('activeTo')} error={errorFor('activeTo')} />
      {selectOf('Account Subtype', 'accountSubtype', SUBTYPES, { required: true })}
      {selectOf('Status', 'lifecycle', LIFECYCLES, { required: true })}
      <div className="form-section__full acct-checks">
        <Checkbox label="Interest Bearing" checked={values.interestBearing} onChange={tick('interestBearing')} />
        <Checkbox label="Billing" checked={values.billing} onChange={tick('billing')} />
        <Checkbox label="Statement" checked={values.statement} onChange={tick('statement')} />
      </div>
    </FormSection>
  );

  const checkBalanceSection = (
    <FormSection key="balance" header={!wide} fold={!wide} title="Check Balance" description="Turn on to check the account’s balance on a schedule.">
      <div className="form-section__full">
        <Checkbox label="Check Balance" checked={values.checkBalance} onChange={tick('checkBalance')} />
      </div>
      {values.checkBalance && (
        <>
          {selectOf('Frequency', 'frequency', FREQUENCIES, { required: true })}
          {selectOf('Day', 'day', BALANCE_DAYS, { required: true })}
          {selectOf('Rule', 'rule', BALANCE_RULES, { required: true })}
          {selectOf('Date Roll', 'dateRoll', DATE_ROLLS, { required: true })}
        </>
      )}
    </FormSection>
  );

  const additionalInfoSection = (
    <FormSection key="attributes" fold={!wide} title="Additional information" optional description="Extra facts kept against the account.">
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
        backTo={isEdit ? `${ACCOUNTS_BASE}/${id}` : ACCOUNTS_BASE}
        title={isEdit ? `Edit ${existing.accountId}` : 'New account'}
        actions={
          canToggleLayout && (
            <IconButton
              label={showWide ? 'Switch to the stacked layout' : 'Back to the two-column layout'}
              variant={showWide ? 'ghost' : 'outline'}
              className={showWide ? 'layout-toggle' : 'layout-toggle is-active'}
              onClick={() => setShowWide((w) => !w)}
            >
              <Columns2 size={16} />
            </IconButton>
          )
        }
      />
      {awaiting && (
        <Callout tone="warning" title="A change is already waiting for approval">
          You can edit {existing.accountId} again once it has been approved or rejected.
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
            onCancel={() => navigate(isEdit ? `${ACCOUNTS_BASE}/${id}` : ACCOUNTS_BASE)}
            onDraft={() => {
              saveDraft();
              navigate(isEdit ? `${ACCOUNTS_BASE}/${id}` : ACCOUNTS_BASE);
            }}
          />
        }
      >
        {v2 ? (
          <>
            <FormSection row={1} col={1} cols={2} title="Account Details">
              <TextField label="Account Name" required value={values.name} onChange={change('name')} onBlur={blur('name')} error={errorFor('name')} placeholder="e.g. USD Settlement Account – NY" />
              <LookupField label="Legal Entity" required lookup="entity" value={values.legalEntityId} onChange={(v) => (setValues((s) => ({ ...s, legalEntityId: v, role: '' })), blur('legalEntityId')())} error={errorFor('legalEntityId')} placeholder="Select Legal Entity" />
              <TextField label="Account ID" value={isEdit ? existing.accountId : newId} readOnly />
              <LookupField label="Role" lookup="roleAll" value={values.role} onChange={set('role')} filter={(r) => r.name === ALL || !entity || entity.roles.includes(r.name)} placeholder="Select Role" />
              <TextField label="Creation Date" value={formatDateTime(existing?.createdAt ?? new Date().toISOString())} readOnly />
              <LookupField label="Currency" required lookup="currency" value={values.currency} onChange={(v) => (set('currency')(v), blur('currency')())} error={errorFor('currency')} placeholder="Select Currency" />
              <TextField label="Created By" value={existing?.createdBy ?? 'You'} readOnly />
              <LookupField label="Account Type" required lookup="accountType" value={values.accountType} onChange={(v) => (set('accountType')(v), blur('accountType')())} error={errorFor('accountType')} placeholder="Select Account Type" />
              <LookupField label="End of Year Closing Account" lookup="account" value={values.endOfYearAccount} onChange={set('endOfYearAccount')} filter={(a) => a.id !== id} error={errorFor('endOfYearAccount')} placeholder="Select account" />
                      <TextField label="Last Closing Date" type="date" value={values.lastClosingDate} onChange={change('lastClosingDate')} />
              {selectOf('Interface Order', 'interfaceOrder', INTERFACE_ORDERS, { required: true })}
              <LookupField label="Parent" lookup="account" value={values.parentId} onChange={set('parentId')} filter={(a) => a.id !== id} error={errorFor('parentId')} placeholder="No parent" />
              <TextAreaField label="Comment" rows={2} value={values.comment} onChange={change('comment')} placeholder="e.g. Settlement account for USD cash transactions." />
              <TextField label="Parent ID" value={parent?.accountId ?? ''} readOnly />
              <fieldset className="acct-balance form-section__full">
                <legend>
                  <Checkbox label="Check Balance" checked={values.checkBalance} onChange={tick('checkBalance')} />
                </legend>
                <div className="acct-balance__grid">
                  {selectOf('Frequency', 'frequency', FREQUENCIES, { required: true, disabled: !values.checkBalance })}
                  {selectOf('Day', 'day', BALANCE_DAYS, { required: true, disabled: !values.checkBalance })}
                  {selectOf('Rule', 'rule', BALANCE_RULES, { required: true, disabled: !values.checkBalance })}
                  {selectOf('Date Roll', 'dateRoll', DATE_ROLLS, { required: true, disabled: !values.checkBalance })}
                </div>
              </fieldset>
            </FormSection>

            {values.accountType === 'Settlement Account' && (
              <FormSection row={1} col={2} cols={1} title="Settle Account Details">
                <TextField label="Active From" required type="date" value={values.activeFrom} onChange={change('activeFrom')} onBlur={blur('activeFrom')} error={errorFor('activeFrom')} />
                <TextField label="Active To" type="date" value={values.activeTo} onChange={change('activeTo')} onBlur={blur('activeTo')} error={errorFor('activeTo')} />
                {selectOf('Account Subtype', 'accountSubtype', SUBTYPES, { required: true })}
                {selectOf('Status', 'lifecycle', LIFECYCLES, { required: true })}
                <div className="acct-flags">
                  {[
                    ['interestBearing', 'Interest Bearing'],
                    ['billing', 'Billing'],
                    ['statement', 'Statement'],
                  ].map(([key, label]) => (
                    <label key={key} className="acct-flag">
                      <span>{label}</span>
                      <input type="checkbox" checked={values[key]} onChange={tick(key)} />
                    </label>
                  ))}
                </div>
              </FormSection>
            )}

            <FormSection row={1} col={3} cols={1} title="Additional information">
              <KeyValueEditor
                rows={values.attributes.map((a) => ({ id: a.id, key: a.name, value: a.value }))}
                onChange={(rows) => set('attributes')(rows.map((r, i) => ({ id: r.id ?? `a${Date.now()}${i}`, name: r.key, value: r.value })))}
                keyPlaceholder="Attribute name"
                valuePlaceholder="Attribute value"
              />
              {errorFor('attributes') && <p className="field__error">{errors.attributes}</p>}
            </FormSection>
          </>
        ) : wide ? (
          <>
            <div className="form-row">
              <div className="form-col">{identitySection}</div>
              <div className="form-col">
                {referencesSection}
                {settleSection}
                {checkBalanceSection}
              </div>
            </div>
            {additionalInfoSection}
          </>
        ) : (
          <>
            {identitySection}
            {referencesSection}
            {settleSection}
            {checkBalanceSection}
            {additionalInfoSection}
          </>
        )}
      </FormLayout>
    </div>
  );
}
