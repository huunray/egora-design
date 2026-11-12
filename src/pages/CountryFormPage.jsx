import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Columns2, Lock, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import Callout from '../components/Callout.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import IconButton from '../components/IconButton.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { useAppVersion } from '../state/appVersion.js';
import {
  ADDRESS_TOKENS,
  DEFAULT_ADDRESS_FORMAT,
  SWIFT_LINE_LIMIT,
  TIME_ZONES,
  countriesStore,
  diff,
  renderAddress,
  tzCity,
} from '../data/countries.js';
import { activeCurrencies, findCurrency } from '../data/currencies.js';
import { COUNTRY_BASE } from '../hooks/useCountryActions.jsx';
import { todayIso } from '../utils/format.js';
import './CountryPages.css';

const EMPTY = {
  iso2: '',
  name: '',
  timeZone: '',
  currency: '',
  effectiveFrom: todayIso(),
  effectiveTo: '2099-12-31',
  addressFormat: DEFAULT_ADDRESS_FORMAT,
  attributes: [],
};

const pick = (c) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, c[k]]));

function validate(v, existing) {
  const e = {};
  if (!existing) {
    const iso = v.iso2.trim().toUpperCase();
    if (!iso) e.iso2 = 'Enter the ISO code.';
    else if (!/^[A-Z]{2}$/.test(iso)) e.iso2 = 'Use exactly 2 letters (ISO 3166-1 alpha-2), e.g. NG.';
    else if (countriesStore.isIsoTaken(iso)) e.iso2 = `${iso} already exists.`;
  }
  if (!v.name.trim()) e.name = 'Enter the official ISO short name.';
  if (!v.timeZone) e.timeZone = 'Choose a time zone.';
  if (!v.currency) e.currency = 'Choose a default currency.';
  if (!v.effectiveFrom) e.effectiveFrom = 'Choose a start date.';
  if (!v.effectiveTo) e.effectiveTo = 'Choose an end date.';
  else if (v.effectiveFrom && v.effectiveTo <= v.effectiveFrom) e.effectiveTo = 'Must be after Effective From.';
  if (v.attributes.some((a) => !a.key.trim() && a.value.trim())) e.attributes = 'Give every attribute a name.';
  return e;
}

// Create (/new) and edit (/:id/edit) share this page. Everything is submitted for approval.
// Remount per record so moving between /new and /:id/edit never keeps the previous form's values.
export default function CountryFormPage() {
  const { id } = useParams();
  return <CountryFormPageForm key={id ?? 'new'} id={id} />;
}

// `onCancel`: shown in place on a record's view page (the + there) — Cancel / back return to that record
export function CountryFormPageForm({ id, onCancel }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const addressRef = useRef(null);
  const v2 = useAppVersion() === 'v2';
  const existing = id ? countriesStore.get(id) : null;
  const isEdit = Boolean(id);

  const [values, setValues] = useState(() => (existing ? pick(existing) : EMPTY));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  // trial: lets you compare the original layout against the balanced two-column one below — defaults to the original
  const [showWide, setShowWide] = useState(true); // the two-column layout is the default
  const saveDraft = useFormDraft(values, setValues);

  const backTo = isEdit ? `${COUNTRY_BASE}/${id}` : COUNTRY_BASE;

  if (isEdit && !existing) {
    return (
      <div className="country-page">
        <PageHeader backTo={COUNTRY_BASE} title="Edit country" />
        <Panel>
          <EmptyState icon={SearchX} title="Country not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const awaitingApproval = existing?.status === 'Pending approval';
  const errors = validate(values, existing);
  const ready = Object.keys(errors).length === 0;
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;

  const set = (field, value) => setValues((v) => ({ ...v, [field]: value }));
  const change = (field, transform) => (e) => set(field, transform ? transform(e.target.value) : e.target.value);
  const blur = (field) => () => setTouched((t) => ({ ...t, [field]: true }));

  // Pick-lists show active records only — plus the current value when editing, so it isn't lost.
  const currencyOptions = [...activeCurrencies(), ...(existing && !activeCurrencies().some((c) => c.code === existing.currency) ? [findCurrency(existing.currency)] : [])]
    .filter(Boolean)
    .map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }));
  const zoneOptions = TIME_ZONES.map((t) => ({ value: t.id, label: `${t.label} — ${t.city}` }));

  const tzChanged = isEdit && values.timeZone !== existing.timeZone && existing.usage.legalEntities > 0;

  const insertToken = (token) => {
    const el = addressRef.current;
    const text = `{${token}}`;
    const start = el?.selectionStart ?? values.addressFormat.length;
    const end = el?.selectionEnd ?? start;
    set('addressFormat', values.addressFormat.slice(0, start) + text + values.addressFormat.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const addressLines = renderAddress(values.addressFormat, { city: tzCity(values.timeZone), country: values.name.trim() });
  const longLine = addressLines.findIndex((l) => l.length > SWIFT_LINE_LIMIT);

  // Trial: on v1, sections can sit in two balanced columns instead of stacked full-width.
  const canToggleLayout = !v2;
  const wide = canToggleLayout && showWide;

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length || awaitingApproval) return;

    const data = {
      ...values,
      iso2: values.iso2.trim().toUpperCase(),
      name: values.name.trim(),
      attributes: values.attributes.filter((a) => a.key.trim()).map((a) => ({ key: a.key.trim(), value: a.value.trim() })),
    };

    if (isEdit) {
      if (diff(existing, data).length === 0) {
        toast('No changes to submit');
        return;
      }
      countriesStore.submitEdit(id, data);
      toast(`Changes to “${data.name}” submitted for approval`);
      navigate(`${COUNTRY_BASE}/${id}`);
    } else {
      const created = countriesStore.submitCreate(data);
      success(`${created.name} was submitted for approval. A second user must approve it before it takes effect.`, `${COUNTRY_BASE}/${created.id}`);
    }
  };

  const identificationSection = (
    <FormSection key="identification" row={1} col={1} cols={2} header={!wide} fold={!wide} title="Identification" description="The official ISO 3166-1 identity of the country.">
      <TextField
        label="ISO Code"
        required
        value={values.iso2}
        onChange={change('iso2', (v) => v.toUpperCase().slice(0, 2))}
        onBlur={blur('iso2')}
        error={errorFor('iso2')}
        readOnly={isEdit}
        hint={
          isEdit ? (
            <span className="field-lock">
              <Lock size={12} /> ISO code can’t be changed after creation.
            </span>
          ) : (
            'ISO 3166-1 alpha-2, e.g. NG'
          )
        }
        placeholder="NG"
        autoFocus={!isEdit}
      />
      <TextField
        label="Name"
        required
        value={values.name}
        onChange={change('name')}
        onBlur={blur('name')}
        error={errorFor('name')}
        hint="Official ISO short name"
        placeholder="e.g. Nigeria"
      />
    </FormSection>
  );

  const regionalSection = (
    <FormSection key="regional" row={1} col={2} cols={2} header={!wide} fold={!wide} title="Regional settings" description="How the country behaves in processing: cut-offs and settlement currency.">
      <div className="form-section__full">
        <SelectField
          label="Time Zone"
          required
          value={values.timeZone}
          onChange={change('timeZone')}
          onBlur={blur('timeZone')}
          error={errorFor('timeZone')}
          options={zoneOptions}
          placeholder="Select a time zone"
          hint="Time zone of the main financial centre — drives cut-offs and trade-date roll."
        />
      </div>
      {tzChanged && (
        <div className="form-section__full">
          <Callout tone="warning">
            This changes cut-offs and trade-date roll for <b>{existing.usage.legalEntities} legal entities</b> domiciled in {existing.name}.
          </Callout>
        </div>
      )}
      <div className="form-section__full">
        <SelectField
          label="Default Currency"
          required
          value={values.currency}
          onChange={change('currency')}
          onBlur={blur('currency')}
          error={errorFor('currency')}
          options={currencyOptions}
          placeholder="Select a currency"
        />
      </div>
    </FormSection>
  );

  const validitySection = (
    <FormSection key="validity" row={2} col={1} header={!wide} fold={!wide} title="Validity" description="When the country can be used on new records.">
      <TextField
        label="Effective From"
        type="date"
        required
        value={values.effectiveFrom}
        onChange={change('effectiveFrom')}
        onBlur={blur('effectiveFrom')}
        error={errorFor('effectiveFrom')}
      />
      <TextField
        label="Effective To"
        type="date"
        required
        value={values.effectiveTo}
        onChange={change('effectiveTo')}
        onBlur={blur('effectiveTo')}
        error={errorFor('effectiveTo')}
        hint="Countries past this date are hidden from pick-lists but stay on historical records."
      />
    </FormSection>
  );

  const messagingSection = (
    <FormSection key="messaging" row={2} col={2} header={!wide} fold={!wide} optional title="Messaging" description="How addresses in this country print on SWIFT messages.">
      <div className="form-section__full">
        <TextAreaField
          ref={addressRef}
          label="Address Format"
          rows={4}
          className="field__input field__textarea address-input"
          value={values.addressFormat}
          onChange={change('addressFormat')}
        />
        <div className="token-row">
          <span>Insert</span>
          {ADDRESS_TOKENS.map((t) => (
            <button key={t} type="button" className="token" onClick={() => insertToken(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="form-section__full">
        <p className="swift-label">Prints on SWIFT messages as</p>
        <pre className="swift-preview">
          {addressLines.length ? (
            addressLines.map((l, i) => (
              <span key={i} className={l.length > SWIFT_LINE_LIMIT ? 'is-long' : undefined}>
                {l}
                {'\n'}
              </span>
            ))
          ) : (
            <span className="is-empty">No address format</span>
          )}
        </pre>
        {longLine >= 0 && (
          <p className="field__error">
            Line {longLine + 1} is longer than {SWIFT_LINE_LIMIT} characters and will be cut off on SWIFT messages.
          </p>
        )}
      </div>
    </FormSection>
  );

  const additionalInfoSection = (
    <FormSection key="attributes" row={2} col={1} fold={!wide} title="Additional information" optional description="Any extra facts you want to keep, e.g. Region or Sovereign rating.">
      <div className="form-section__full">
        <KeyValueEditor
          rows={values.attributes}
          onChange={(rows) => set('attributes', rows)}
          keyPlaceholder="e.g. Region"
          valuePlaceholder="e.g. West Africa"
        />
        {errorFor('attributes') && <p className="field__error">{errors.attributes}</p>}
      </div>
    </FormSection>
  );

  return (
    <div className={`country-page${wide ? ' country-page--wide' : ''}`}>
      <PageHeader
        backTo={backTo}
        onBack={onCancel}
        title={isEdit ? `Edit ${existing.name}` : 'New country'}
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

      {awaitingApproval && (
        <Callout tone="warning" title="A change is already waiting for approval">
          You can edit {existing.name} again once it has been approved or rejected.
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
            disabled={awaitingApproval}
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
              <div className="form-col">{messagingSection}</div>
              <div className="form-col">
                {identificationSection}
                {validitySection}
                {regionalSection}
              </div>
            </div>
            {additionalInfoSection}
          </>
        ) : (
          <>
            {identificationSection}
            {regionalSection}
            {validitySection}
            {messagingSection}
            {additionalInfoSection}
          </>
        )}
      </FormLayout>
    </div>
  );
}
