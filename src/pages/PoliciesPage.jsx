import { useState } from 'react';
import { Layers, Lock, Save } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import { useToast } from '../components/Toast.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { BOOLEAN_POLICIES, POLICY_DEFAULTS, POLICY_FIELDS, POLICY_ID, TWO_FACTOR_METHODS, policiesApproval, toPolicyValues, usePolicyRecord, validatePolicies } from '../data/policies.js';
import { stage, stagedFor, unstage, useStaged } from '../data/adminStaging.js';
import { CAN_MODIFY_AUTHORITIES, NO_MODIFY } from '../data/adminAccess.js';
import './AdminViewPages.css';

const KEYS = Object.keys(POLICY_DEFAULTS);

const BASIC_NUMBERS = ['maxInactivityDays', 'maxFailedLogins', 'maxProxyDays'];
const BASIC_TOGGLES = ['saveLogin', 'alertNewDevice', 'allowSidInRequest', 'enforceIpByUser', 'secureCookies', 'forceSsl'];
const PASSWORD_NUMBERS = ['pwSize', 'pwNumeric', 'pwUpper', 'pwSpecial', 'pwLower', 'pwMaxSequence', 'pwMaxOccurrences', 'pwExpirationDays', 'pwHistory'];

// stored values → form values (numbers as strings, so any input can be typed and then validated)
const toForm = (src) => Object.fromEntries(KEYS.map((k) => [k, BOOLEAN_POLICIES.includes(k) ? Boolean(src[k]) : String(src[k] ?? '')]));
const sameValues = (a, b) => KEYS.every((k) => a[k] === b[k]);

/**
 * Application policies: one record holding the sign-in, cookie and password settings of the whole app.
 * Save only stages the change; "Save all for approval" in the staged bar submits it and a second administrator
 * approves it from the banner. While a change waits for approval the form is locked.
 */
export default function PoliciesPage() {
  const record = usePolicyRecord();
  useStaged(); // re-render when the staged changes change
  const staged = stagedFor('policies', POLICY_ID);
  const locked = Boolean(record.pending);
  const { wide, toggle } = useWideLayout();

  // the form restarts from its source whenever that source changes (staged, undone, submitted, approved)
  const formKey = `${record.version}|${record.pending ? 'pending' : 'open'}|${staged?.at ?? 'none'}`;

  return (
    <div className="admin-page">
      <PageHeader title="Policies" subtitle="Sign-in, two-factor, cookie and password rules for the whole application." actions={toggle} />
      <AdminStagedBar />
      <ApprovalBanner record={record} name="Application policies" subject="policies" store={policiesApproval} />
      <PoliciesForm key={formKey} record={record} staged={staged} locked={locked} wide={wide} />
    </div>
  );
}

function PoliciesForm({ record, staged, locked, wide }) {
  const toast = useToast();
  const approved = toForm(record);
  const base = staged ? toForm({ ...record, ...staged.data }) : approved;
  const [values, setValues] = useState(base);
  const [submitted, setSubmitted] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  const readOnly = locked || !CAN_MODIFY_AUTHORITIES;
  const dirty = !readOnly && !sameValues(values, base);
  const errors = submitted ? validatePolicies(values) : {};
  const { dialog } = useUnsavedChanges(dirty, {
    title: 'Discard your policy edits?',
    description: 'You have edits on this page that haven’t been staged. Discard them and leave, or keep editing and Save.',
  });

  const set = (k) => (v) => setValues((s) => ({ ...s, [k]: v }));

  const save = (e) => {
    e.preventDefault();
    if (readOnly) return;
    setSubmitted(true);
    if (Object.keys(validatePolicies(values)).length) {
      // errors show under each field; take the user to the first one
      requestAnimationFrame(() => document.querySelector('.form-layout [aria-invalid="true"]')?.focus());
      return;
    }
    if (sameValues(values, base)) {
      toast(staged ? 'No new changes — the staged values are unchanged' : 'No changes to save');
      return;
    }
    // edited back to exactly the approved values: nothing left to stage
    if (staged && sameValues(values, approved)) {
      unstage(staged.id);
      toast('Staged policy change removed — the values match the saved policies');
      return;
    }
    stage({ kind: 'policies', action: 'edit', targetId: POLICY_ID, data: toPolicyValues(values) });
    toast('Policy changes staged — Save all to submit them for approval');
  };

  const number = (k) => (
    <div className="policy-field" key={k}>
      <TextField
        label={POLICY_FIELDS[k]}
        required
        inputMode="numeric"
        value={values[k]}
        disabled={readOnly}
        error={errors[k]}
        onChange={(e) => set(k)(e.target.value.replace(/\s/g, ''))}
      />
    </div>
  );

  const toggle = (k) => (
    <div className="policy-field" key={k}>
      <ToggleField
        label={POLICY_FIELDS[k]}
        checked={values[k]}
        disabled={readOnly}
        onChange={set(k)}
      />
    </div>
  );

  return (
    <>
      {staged && !locked && (
        <Callout tone="info" icon={Layers} title="Staged — not saved yet">
          These are your staged values. They take effect only after Save all for approval, once a second administrator approves them.
        </Callout>
      )}

      <FormLayout
        wide={wide}
        onSubmit={save}
        note={
          locked ? (
            <span className="policy-note">
              <Lock size={13} /> Locked while a change is waiting for approval · Version {record.version}
            </span>
          ) : !CAN_MODIFY_AUTHORITIES ? (
            <span className="policy-note">
              <Lock size={13} /> {NO_MODIFY}
            </span>
          ) : (
            <>
              Version {record.version} · Fields marked <span className="field__req">*</span> are required
            </>
          )
        }
        actions={
          <>
            <Button type="button" variant="outline" block={false} disabled={!dirty} onClick={() => setDiscarding(true)}>
              Cancel
            </Button>
            <Button type="submit" block={false} disabled={readOnly}>
              <Save size={15} />
              Save
            </Button>
          </>
        }
      >
        <FormSection row={1} col={1} title="Basic Details">
          {BASIC_NUMBERS.map(number)}
          <div className="form-section__full policy-toggles">{BASIC_TOGGLES.map(toggle)}</div>
          <div className="form-section__full policy-field">
            <TextAreaField
              label={POLICY_FIELDS.contentSecurityPolicy}
              rows={3}
              className="field__input field__textarea policy-csp"
              value={values.contentSecurityPolicy}
              disabled={readOnly}
              error={errors.contentSecurityPolicy}
              onChange={(e) => set('contentSecurityPolicy')(e.target.value)}
            />
          </div>
        </FormSection>

        <FormSection row={1} col={2} title="Password Rules">
          {PASSWORD_NUMBERS.map(number)}
          {toggle('pwEnforceReset')}
        </FormSection>

        <FormSection row={2} col={1} title="Two-Factor Verification">
          <div className="policy-field">
            <SelectField
              label={POLICY_FIELDS.twoFactorMethod}
              required
              options={TWO_FACTOR_METHODS}
              value={values.twoFactorMethod}
              disabled={readOnly}
              error={errors.twoFactorMethod}
              onChange={(e) => set('twoFactorMethod')(e.target.value)}
            />
          </div>
          {number('otpValiditySeconds')}
        </FormSection>
      </FormLayout>

      <ConfirmDialog
        open={discarding}
        title="Discard your edits?"
        message={staged ? 'The form goes back to your staged values. Your other edits are lost.' : 'The form goes back to the saved policies. Your edits are lost.'}
        confirmLabel="Discard edits"
        onCancel={() => setDiscarding(false)}
        onConfirm={() => {
          setValues(base);
          setSubmitted(false);
          setDiscarding(false);
        }}
      />
      {dialog}
    </>
  );
}
