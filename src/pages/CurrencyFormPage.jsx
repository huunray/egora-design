import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Columns2, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import Callout from '../components/Callout.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import IconButton from '../components/IconButton.jsx';
import LookupField from '../components/LookupField.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { useAppVersion } from '../state/appVersion.js';
import {
  CURRENCY_TYPES,
  DAY_COUNTS,
  ISO_CURRENCIES,
  REF_INDICES,
  ROUNDING,
  TENORS,
  currenciesStore,
  isoCurrency,
  isoNumericError,
  spotLabel,
} from '../data/currencies.js';
import { TIME_ZONES, activeCountries, findCountry, tzCity } from '../data/countries.js';
import { activeCalendars } from '../data/holidayCalendars.js';
import { CURRENCY_BASE } from '../hooks/useCurrencyActions.jsx';
import './CurrencyPages.css';

const EMPTY = {
  code: '',
  name: '',
  isoNumeric: '',
  country: '',
  spotDays: 2,
  rounding: 'Nearest',
  dayCount: '',
  decimals: 2,
  rateDecimals: 4,
  refIndex: '',
  tenor: '3M',
  holiday: '',
  timeZone: '',
  settlementCutoff: '',
  tradingCutoff: '',
  type: '',
  riskCurrency: false,
  active: true,
  reporting: false,
  financialCenter: '',
  comment: '',
  externalCode: '',
  attributes: [],
};

const pick = (c) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, c[k] ?? EMPTY[k]]));

// Settlement fields that change value dates or interest on new deals
const SETTLEMENT_FIELDS = ['spotDays', 'dayCount'];

function validate(v, existing) {
  const e = {};
  if (!v.code) e.code = 'Choose a currency.';
  const numError = isoNumericError(v.isoNumeric, existing);
  if (numError) e.isoNumeric = numError;
  if (!v.country) e.country = 'Choose the issuing country.';
  if (!v.dayCount) e.dayCount = 'Choose a day count.';
  const minor = isoCurrency(v.code)?.minor;
  if (v.decimals === '' || v.decimals < 0 || v.decimals > 4) e.decimals = 'Use 0 to 4 decimals.';
  else if (minor != null && Number(v.decimals) !== minor) e.decimals = `ISO 4217 minor unit for ${v.code} is ${minor}.`;
  if (v.rateDecimals === '' || v.rateDecimals < 0 || v.rateDecimals > 8) e.rateDecimals = 'Use 0 to 8 rate decimals.';
  if (!v.refIndex) e.refIndex = 'Choose a reference index.';
  if (!v.tenor) e.tenor = 'Choose a tenor.';
  if (!v.timeZone) e.timeZone = 'Choose a time zone.';
  if (!v.type) e.type = 'Choose a currency type.';
  if (v.attributes.some((a) => !a.key.trim() && a.value.trim())) e.attributes = 'Give every attribute a name.';
  return e;
}

// Create (/new) and edit (/:id/edit) share this page. Everything is submitted for approval.
// Remount per record so moving between /new and /:id/edit never keeps the previous form's values.
export default function CurrencyFormPage() {
  const { id } = useParams();
  return <CurrencyFormPageForm key={id ?? 'new'} id={id} />;
}

// `onCancel`: shown in place on a record's view page (the + there) — Cancel / back return to that record
export function CurrencyFormPageForm({ id, onCancel }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const v2 = useAppVersion() === 'v2';
  const existing = id ? currenciesStore.get(id) : null;
  const isEdit = Boolean(id);

  const [values, setValues] = useState(() => (existing ? pick(existing) : EMPTY));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  // trial: lets you compare the original layout against the balanced two-column one below — defaults to the original
  const [showWide, setShowWide] = useState(true); // the two-column layout is the default
  const saveDraft = useFormDraft(values, setValues);

  const backTo = isEdit ? `${CURRENCY_BASE}/${id}` : CURRENCY_BASE;

  if (isEdit && !existing) {
    return (
      <div className="ccy-page">
        <PageHeader backTo={CURRENCY_BASE} title="Edit currency" />
        <Panel>
          <EmptyState icon={SearchX} title="Currency not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const awaitingApproval = existing?.status === 'Pending approval';
  const errors = validate(values, existing);
  const ready = Object.keys(errors).length === 0;
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;

  const set = (patch) => setValues((v) => ({ ...v, ...patch }));
  const change = (field, transform) => (e) => set({ [field]: transform ? transform(e.target.value) : e.target.value });
  const blur = (field) => () => setTouched((t) => ({ ...t, [field]: true }));
  const num = (v) => (v === '' ? '' : Number(v));

  // Choosing an ISO currency fills its code, name, numeric code and minor unit, and suggests the
  // benchmark, country, time zone and financial centre where they're known.
  const chooseCurrency = (e) => {
    const iso = isoCurrency(e.target.value);
    const country = activeCountries().find((c) => c.currency === iso.code);
    const index = REF_INDICES.find((r) => r.currency === iso.code && !r.ceased);
    setValues((v) => ({
      ...v,
      code: iso.code,
      name: iso.name,
      isoNumeric: iso.numeric,
      decimals: iso.minor,
      refIndex: v.refIndex || index?.code || '',
      country: v.country || country?.iso2 || '',
      holiday: v.holiday || activeCalendars().find((h) => h.currency === iso.code)?.code || '',
      timeZone: v.timeZone || country?.timeZone || '',
      financialCenter: v.financialCenter || (country && tzCity(country.timeZone)) || '',
    }));
  };

  // pick-lists: ISO currencies not set up yet; active countries (+ the current one when editing)
  const isoOptions = (isEdit ? ISO_CURRENCIES.filter((c) => c.code === existing.code) : ISO_CURRENCIES.filter((c) => !currenciesStore.isCodeTaken(c.code))).map((c) => ({
    value: c.code,
    label: `${c.code} — ${c.name}`,
  }));
  const countryOptions = [...activeCountries(), ...(existing && !activeCountries().some((c) => c.iso2 === existing.country) ? [findCountry(existing.country)] : [])]
    .filter(Boolean)
    .map((c) => ({ value: c.iso2, label: `${c.iso2} — ${c.name}` }));
  const indexOptions = REF_INDICES.map((r) => ({ value: r.code, label: r.ceased ? `${r.code} (ceased)` : r.code }));

  const ceased = REF_INDICES.find((r) => r.code === values.refIndex && r.ceased);
  const replacement = ceased && REF_INDICES.find((r) => r.currency === ceased.currency && !r.ceased);
  const centre = values.financialCenter.trim().toLowerCase();
  const centreMismatch = centre && values.timeZone && tzCity(values.timeZone)?.toLowerCase() !== centre;
  const settlementChanged = isEdit && SETTLEMENT_FIELDS.some((f) => String(values[f]) !== String(existing[f]));

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length || awaitingApproval) return;
    const data = {
      ...values,
      isoNumeric: values.isoNumeric.trim(),
      financialCenter: values.financialCenter.trim(),
      comment: values.comment.trim(),
      externalCode: values.externalCode.trim(),
      attributes: values.attributes.filter((a) => a.key.trim()).map((a) => ({ key: a.key.trim(), value: a.value.trim() })),
    };

    if (isEdit) {
      if (currenciesStore.diff(existing, data).length === 0) {
        toast('No changes to submit');
        return;
      }
      currenciesStore.submitEdit(id, data);
      toast(`Changes to ${data.code} submitted for approval`);
      navigate(`${CURRENCY_BASE}/${id}`);
    } else {
      const created = currenciesStore.submitCreate(data);
      success(`${created.code} was submitted for approval. A second user must approve it before it takes effect.`, `${CURRENCY_BASE}/${created.id}`);
    }
  };

  // Trial: on v1, sections can sit in two balanced columns instead of stacked full-width.
  const canToggleLayout = !v2;
  const wide = canToggleLayout && showWide;

  const identitySection = (
    <FormSection key="identity" row={1} col={1} header={!wide} fold={!wide} title="Identity" description="The ISO 4217 currency and the country that issues it.">
      <SelectField
        label="Currency"
        required
        value={values.code}
        onChange={chooseCurrency}
        onBlur={blur('code')}
        error={errorFor('code')}
        options={isoOptions}
        placeholder="Select an ISO 4217 currency"
        disabled={isEdit}
      />
      <TextField label="ISO Code" value={values.code} readOnly placeholder="Auto-filled" hint={isEdit ? 'ISO code can’t be changed after creation.' : 'Filled from the currency you choose.'} />
      <TextField
        label="ISO Numeric Code"
        required
        inputMode="numeric"
        value={values.isoNumeric}
        onChange={change('isoNumeric', (v) => v.replace(/\D/g, '').slice(0, 3))}
        onBlur={blur('isoNumeric')}
        error={errorFor('isoNumeric')}
        hint={isoCurrency(values.code) ? `ISO 4217 numeric for ${values.code}: ${isoCurrency(values.code).numeric}` : '3 digits, e.g. 566'}
        placeholder="566"
      />
      <SelectField
        label="Country"
        required
        value={values.country}
        onChange={change('country')}
        onBlur={blur('country')}
        error={errorFor('country')}
        options={countryOptions}
        placeholder="Select the issuing country"
      />
    </FormSection>
  );

  const settlementSection = (
    <FormSection key="settlement" row={1} col={2} header={!wide} fold={!wide} title="Settlement conventions" description="When and how deals in this currency settle.">
      <SelectField
        label="Spot Days"
        required
        value={String(values.spotDays)}
        onChange={change('spotDays', num)}
        options={[0, 1, 2, 3].map((d) => ({ value: String(d), label: spotLabel(d) }))}
      />
      <SelectField label="Rounding" required value={values.rounding} onChange={change('rounding')} options={ROUNDING} />
      <SelectField
        label="Day Count"
        required
        value={values.dayCount}
        onChange={change('dayCount')}
        onBlur={blur('dayCount')}
        error={errorFor('dayCount')}
        options={DAY_COUNTS}
        placeholder="Select a day count"
      />
      <LookupField label="Holiday" lookup="holiday" value={values.holiday} onChange={(h) => set({ holiday: h })} placeholder="Select Holiday Calendar" hint="Business days for settlement and value dates." />
      <TextField label="External System Code" value={values.externalCode} onChange={change('externalCode')} placeholder="e.g. T24-USD" />
      {settlementChanged && (
        <div className="form-section__full">
          <Callout tone="warning">
            This affects value dates and interest on all new {existing.code} deals. Existing deals are not changed.
          </Callout>
        </div>
      )}
    </FormSection>
  );

  const precisionSection = (
    <FormSection key="precision" row={1} col={1} header={!wide} fold={!wide} title="Precision" description="Decimal places for amounts and for rates.">
      <TextField
        label="Decimals"
        required
        type="number"
        min="0"
        max="4"
        value={values.decimals}
        onChange={change('decimals', num)}
        onBlur={blur('decimals')}
        error={errorFor('decimals')}
        hint={values.code ? `ISO 4217 minor unit: ${isoCurrency(values.code)?.minor}` : undefined}
      />
      <TextField
        label="Rate Decimals"
        required
        type="number"
        min="0"
        max="8"
        value={values.rateDecimals}
        onChange={change('rateDecimals', num)}
        onBlur={blur('rateDecimals')}
        error={errorFor('rateDecimals')}
      />
    </FormSection>
  );

  const benchmarkSection = (
    <FormSection key="benchmark" row={1} col={2} header={!wide} fold={!wide} title="Benchmark" description="The reference rate used for floating-rate pricing.">
      <SelectField
        label="Ref. Index"
        required
        value={values.refIndex}
        onChange={change('refIndex')}
        onBlur={blur('refIndex')}
        error={errorFor('refIndex')}
        options={indexOptions}
        placeholder="Select an index"
      />
      <SelectField label="Tenor" required value={values.tenor} onChange={change('tenor')} onBlur={blur('tenor')} error={errorFor('tenor')} options={TENORS} />
      {ceased && (
        <div className="form-section__full">
          <Callout tone="warning">
            {ceased.code} stopped being published in {ceased.ceased}.{replacement && <> Use its replacement, <b>{replacement.code}</b>.</>}
          </Callout>
        </div>
      )}
    </FormSection>
  );

  const tradingHoursSection = (
    <FormSection key="hours" row={2} col={1} header={!wide} fold={!wide} title="Trading hours" description="Deals booked after cut-off are flagged for justification.">
      <div className="form-section__full">
        <SelectField
          label="Time Zone"
          required
          value={values.timeZone}
          onChange={change('timeZone')}
          onBlur={blur('timeZone')}
          error={errorFor('timeZone')}
          options={TIME_ZONES.map((t) => ({ value: t.id, label: `${t.label} — ${t.city}` }))}
          placeholder="Select a time zone"
        />
      </div>
      <TextField label="Settlement Cut-off" type="time" value={values.settlementCutoff} onChange={change('settlementCutoff')} hint="Optional" />
      <TextField label="Trading Cut-off" type="time" value={values.tradingCutoff} onChange={change('tradingCutoff')} hint="Optional" />
    </FormSection>
  );

  const classificationSection = (
    <FormSection key="classification" row={2} col={2} header={!wide} fold={!wide} title="Classification" description="How the currency is grouped, reported and risk-managed.">
      <SelectField
        label="Currency Type"
        required
        value={values.type}
        onChange={change('type')}
        onBlur={blur('type')}
        error={errorFor('type')}
        options={CURRENCY_TYPES}
        placeholder="Major, Minor or Exotic"
      />
      <TextField label="Financial Center" value={values.financialCenter} onChange={change('financialCenter')} placeholder="e.g. New York" />
      {centreMismatch && (
        <div className="form-section__full">
          <Callout tone="info">
            “{values.financialCenter}” doesn’t match the time zone’s city ({tzCity(values.timeZone)}). Check this is intended.
          </Callout>
        </div>
      )}
      <ToggleField label="Risk currency" hint="NDF or restricted currency." checked={values.riskCurrency} onChange={(v) => set({ riskCurrency: v })} />
      <ToggleField label="Reporting currency" hint="Used for consolidated reporting." checked={values.reporting} onChange={(v) => set({ reporting: v })} />
      <ToggleField label="Active" hint="Inactive currencies can’t be picked for new deals." checked={values.active} onChange={(v) => set({ active: v })} />
    </FormSection>
  );

  const commentSection = (
    <FormSection key="comment" row={3} header={!wide} fold={!wide} optional title="Comment" description="Notes for other users.">
      <div className="form-section__full">
        <TextAreaField label="Comment" rows={3} value={values.comment} onChange={change('comment')} placeholder="Anything other users should know" />
      </div>
    </FormSection>
  );

  const additionalInfoSection = (
    <FormSection key="attributes" row={3} col={2} header={!wide} fold={!wide} optional title="Additional information" description="Any extra facts you want to keep, e.g. a peg or a regulator.">
      <div className="form-section__full">
        <KeyValueEditor rows={values.attributes} onChange={(rows) => set({ attributes: rows })} keyPlaceholder="e.g. Peg" valuePlaceholder="e.g. USD 1:1" />
        {errorFor('attributes') && <p className="field__error">{errors.attributes}</p>}
      </div>
    </FormSection>
  );

  return (
    <div className={`ccy-page${wide ? ' ccy-page--wide' : ''}`}>
      <PageHeader
        backTo={backTo}
        onBack={onCancel}
        title={isEdit ? `Edit ${existing.code}` : 'New currency'}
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
          You can edit {existing.code} again once it has been approved or rejected.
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
          <div className="form-row">
            <div className="form-col">
              {identitySection}
              {settlementSection}
              {commentSection}
            </div>
            <div className="form-col">
              {precisionSection}
              {benchmarkSection}
              {tradingHoursSection}
              {classificationSection}
              {additionalInfoSection}
            </div>
          </div>
        ) : (
          <>
            {identitySection}
            {settlementSection}
            {precisionSection}
            {benchmarkSection}
            {tradingHoursSection}
            {classificationSection}
            {commentSection}
            {additionalInfoSection}
          </>
        )}
      </FormLayout>
    </div>
  );
}
