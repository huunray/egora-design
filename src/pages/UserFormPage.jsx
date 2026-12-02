import { useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, ChevronDown } from 'lucide-react';
import { PersonAvatar } from '../components/PersonPanel.jsx';
import PageHeader from '../components/PageHeader.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import FormLayout, { WideColumns } from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import DetailSection from '../components/DetailSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import LookupField from '../components/LookupField.jsx';
import Callout from '../components/Callout.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import { useToast } from '../components/Toast.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { stagedUserIdentities } from '../hooks/useUserActions.jsx';
import { DIAL_CODES, defaultOrganisations, toUserValues, validateUser } from '../data/users.js';
import { stage } from '../data/adminStaging.js';
import { approvedPolicies } from '../data/policies.js';
import { useSystemRoles } from '../data/systemRoles.js';
import { CAN_MODIFY_AUTHORITIES, USERS_BASE } from '../data/adminAccess.js';
import './CountryPages.css';
import './UserPages.css';
import { Select } from '../components/Dropdown.jsx';

// roles whose users must also be registered in Domain Data
const TRADER_ROLE_ID = 'SR-0003';
const SALES_ROLE_ID = 'SR-0005';

export const EMPTY_USER = {
  firstName: '',
  lastName: '',
  email: '',
  mobileCode: '+234',
  mobile: '',
  branch: '',
  workspaceId: '',
  address: '',
  username: '',
  password: '',
  roleIds: [],
  ipAddress: '',
  hostName: '',
  organisations: [],
  dormancyDays: '',
  passwordResetDays: '',
  passwordResetRequired: true,
  proxyUserId: '',
  proxyFrom: '',
  proxyTo: '',
};

// a new user starts with the default processing organization and the password policy
export const newUserValues = () => {
  const p = approvedPolicies();
  return { ...EMPTY_USER, organisations: defaultOrganisations(), passwordResetDays: String(p.pwExpirationDays), passwordResetRequired: p.pwEnforceReset };
};

// a saved (or staged) user → form values; the password is never loaded
export const toFormValues = (u) => ({
  photo: u.photo ?? '',
  firstName: u.firstName ?? '',
  lastName: u.lastName ?? '',
  email: u.email ?? '',
  mobileCode: u.mobileCode || '+234',
  mobile: u.mobile ?? '',
  branch: u.branch ?? '',
  workspaceId: u.workspaceId ?? '',
  address: u.address ?? '',
  username: u.username ?? '',
  password: '',
  roleIds: [...(u.roleIds ?? [])],
  ipAddress: u.ipAddress ?? '',
  hostName: u.hostName ?? '',
  organisations: [...(u.organisations ?? [])],
  dormancyDays: u.dormancyDays == null ? '' : String(u.dormancyDays),
  passwordResetDays: u.passwordResetDays == null ? '' : String(u.passwordResetDays),
  passwordResetRequired: u.passwordResetRequired ?? true,
  proxyUserId: u.proxies?.[0]?.userId ?? '',
  proxyFrom: u.proxies?.[0]?.from ?? '',
  proxyTo: u.proxies?.[0]?.to ?? '',
});


// Country code selector + number, styled as one field
function MobileField({ code, number, onCode, onNumber, onBlur, error }) {
  const id = useId();
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label className="field__label" htmlFor={id}>
        Mobile
      </label>
      <div className="user-mobile">
        <div className="field__control">
          <Select className="field__input field__select" aria-label="Country code" value={code} onChange={(e) => onCode(e.target.value)}>
            {DIAL_CODES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <ChevronDown className="field__chevron" size={16} />
        </div>
        <input
          id={id}
          className="field__input"
          inputMode="numeric"
          value={number}
          onChange={(e) => onNumber(e.target.value.replace(/[^\d]/g, '').slice(0, 14))}
          onBlur={onBlur}
          placeholder="8031234567"
          aria-invalid={error ? true : undefined}
        />
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

// In place on the view page each group is a section card holding a compact two-column grid
function InlineSection({ title, children }) {
  return (
    <DetailSection title={title}>
      <div className="country-edit">{children}</div>
    </DetailSection>
  );
}

function PageSection({ title, children }) {
  return <FormSection title={title}>{children}</FormSection>;
}

/**
 * The Add User / Edit User fields: Personal Info, Login Info, System Info. Shared by the Add User page and the in-place
 * edit on the view page. `isNew` adds the password and makes Workspace ID / Username editable; `isSelf` locks the
 * system roles (an administrator can't change their own authority settings).
 * Other settings (processing organizations, proxies, dormancy, password-reset settings) are not on the form: they ride
 * along in `values` unchanged (new users get the policy defaults).
 * layout: 'page' (FormSections inside a FormLayout) | 'inline' (section cards on the view page);
 * `wide` (page only): Personal and System Info on the left, Login Info on the right
 */
// the user's picture: upload (PNG or JPG up to 2 MB), change or remove; shown in the profile panel and the user view
function PhotoField({ name, value, onChange }) {
  const input = useRef(null);
  const [error, setError] = useState('');
  const pick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return setError('Use a PNG, JPG or WebP image.');
    if (file.size > 2 * 1024 * 1024) return setError('Use an image of 2 MB or less.');
    setError('');
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(file);
  };
  return (
    <div className="user-photo">
      <PersonAvatar name={name} photo={value} size={56} />
      <div className="user-photo__text">
        <span className="field__label">Picture</span>
        <div className="user-photo__actions">
          <button type="button" className="user-photo__btn" onClick={() => input.current?.click()}>
            <Camera size={14} />
            {value ? 'Change picture' : 'Upload picture'}
          </button>
          {value && (
            <button type="button" className="user-photo__btn user-photo__btn--remove" onClick={() => onChange('')}>
              Remove
            </button>
          )}
        </div>
        {error && <p className="field__error">{error}</p>}
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick} />
    </div>
  );
}

export function UserFields({ values, set, touch, errorFor, isNew, isSelf = false, layout = 'page', wide = false }) {
  useSystemRoles(); // the role lookup and chips follow role changes
  const Section = layout === 'inline' ? InlineSection : PageSection;
  const policies = approvedPolicies();
  const field = (f) => ({ value: values[f], onChange: (e) => set(f, e.target.value), onBlur: () => touch(f), error: errorFor(f) });
  const traderOrSales = values.roleIds.some((id) => id === TRADER_ROLE_ID || id === SALES_ROLE_ID);

  const personal = (
      <Section title="Personal Info">
        <div className="form-section__full">
          <PhotoField name={[values.firstName, values.lastName].filter(Boolean).join(' ') || values.username || 'New user'} value={values.photo} onChange={(v) => set('photo', v)} />
        </div>
        <TextField label="First Name" required maxLength={50} autoComplete="off" {...field('firstName')} />
        <TextField label="Last Name" required maxLength={50} autoComplete="off" {...field('lastName')} />
        <TextField label="Email" required type="email" autoComplete="off" {...field('email')} />
        <MobileField
          code={values.mobileCode}
          number={values.mobile}
          onCode={(v) => set('mobileCode', v)}
          onNumber={(v) => set('mobile', v)}
          onBlur={() => touch('mobile')}
          error={errorFor('mobile')}
        />
        <LookupField label="Branch" lookup="branch" value={values.branch} onChange={(v) => set('branch', v)} placeholder="Select a branch" />
        <TextField label="Workspace ID" required={isNew} readOnly={!isNew} maxLength={30} autoComplete="off" {...field('workspaceId')} />
        <div className="form-section__full">
          <TextAreaField label="Address" rows={2} maxLength={255} {...field('address')} />
        </div>
      </Section>
  );
  const login = (
      <Section title="Login Info">
        <TextField label="Username" required={isNew} readOnly={!isNew} maxLength={30} autoComplete="off" {...field('username')} />
        {isNew && (
          <TextField label="Create Password" required type="password" autoComplete="new-password" {...field('password')} />
        )}
        <div className="form-section__full">
          <LookupField
            label="System Role"
            required={!isSelf}
            multiple
            lookup="systemRole"
            value={values.roleIds}
            onChange={(ids) => (set('roleIds', ids), touch('roleIds'))}
            error={errorFor('roleIds')}
            placeholder="Select system roles"
            disabled={isSelf}
          />
        </div>
        {isSelf && (
          <div className="form-section__full">
            <Callout tone="info">You can’t change your own authority settings. Another administrator has to change your system roles.</Callout>
          </div>
        )}
        {traderOrSales && (
          <div className="form-section__full">
            <Callout tone="info" title="Register this user in Domain Data">
              Trader and Sales-Person users must also have their username{values.username.trim() ? <> (<b>{values.username.trim().toLowerCase()}</b>)</> : ''} registered in Domain Data before they can capture deals. That isn’t done automatically yet.
            </Callout>
          </div>
        )}
      </Section>
  );
  const system = (
      <Section title="System Info">
        <TextField label="IP Address" required={policies.enforceIpByUser} autoComplete="off" placeholder="e.g. 10.20.0.15" {...field('ipAddress')} />
        <TextField label="Host Name" autoComplete="off" placeholder="e.g. ws-lagos-014" {...field('hostName')} />
      </Section>
  );
  if (wide && layout === 'page')
    return (
      <WideColumns
        left={
          <>
            {personal}
            {system}
          </>
        }
        right={
          <>
            {login}
          </>
        }
      />
    );
  return (
    <>
      {personal}
      {login}
      {system}
    </>
  );
}

// Add User. Submit only stages the new user; "Save all for approval" in the staged bar submits it.
// onCancel: the form is shown in place (from a user's "+"), and back / Cancel return there
export default function UserFormPage({ onCancel }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [initial] = useState(newUserValues);
  const [values, setValues] = useState(initial);
  const { wide, toggle } = useWideLayout();
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const saveDraft = useFormDraft(values, setValues);

  const errors = validateUser(values, null, stagedUserIdentities());
  const ready = Object.keys(errors).length === 0;
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f, v) => setValues((s) => ({ ...s, [f]: v }));
  const touch = (f) => setTouched((t) => (t[f] ? t : { ...t, [f]: true }));
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  const submit = () => {
    setSubmitted(true);
    if (!CAN_MODIFY_AUTHORITIES || Object.keys(errors).length) return;
    const data = toUserValues(values, null);
    stage({ kind: 'user', action: 'create', data });
    toast(`${data.username} staged — use Save all to submit it for approval`);
    navigate(USERS_BASE);
  };

  const { leave, dialog } = useUnsavedChanges(dirty, {
    onSave: submit,
    saveLabel: 'Submit',
    description: 'You have unsaved changes on this page. Submit them (the new user is staged), or discard them and leave.',
  });

  return (
    <div className="country-page user-page">
      <PageHeader backTo={USERS_BASE} onBack={onCancel} title="Add User" actions={toggle} />
      <AdminStagedBar />

      <FormLayout
        wide={wide}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <FormButtons
            ready={ready}
            disabled={!CAN_MODIFY_AUTHORITIES}
            onCancel={() => (onCancel ? onCancel() : leave(USERS_BASE))}
            onDraft={() => {
              saveDraft();
              if (onCancel) onCancel();
              else navigate(USERS_BASE);
            }}
          />
        }
      >
        <UserFields values={values} set={set} touch={touch} errorFor={errorFor} isNew wide={wide} />
      </FormLayout>
      {dialog}
    </div>
  );
}
