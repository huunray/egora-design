import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import Callout from '../components/Callout.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { activeCurrencies, findCurrency } from '../data/currencies.js';
import { RATE_TYPES, pairsStore } from '../data/currencyPairs.js';
import { CURRENCY_BASE } from '../hooks/useCurrencyActions.jsx';
import { PAIRS_BASE } from '../hooks/usePairActions.jsx';
import './CurrencyPages.css';

const EMPTY = {
  base: '',
  quote: '',
  spotDays: '2',
  pointValue: '0.0001',
  rateType: 'Direct',
  basisPoint: '1',
  rateReductionTolerance: '0.5',
  rateIncreaseTolerance: '0.5',
  amountToleranceRoundUp: '0.01',
  amountToleranceRoundDown: '0.01',
  effectiveDate: '',
  attributes: [],
};
const SCALAR_KEYS = ['base', 'quote', 'rateType', 'attributes'];
const pick = (p) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, SCALAR_KEYS.includes(k) ? p[k] : String(p[k] ?? '')]));

// Remount per record so moving between /new and /:id/edit never keeps the previous form's values.
export default function PairFormPage() {
  const { id } = useParams();
  return <PairForm key={id ?? 'new'} id={id} />;
}

// `onCancel`: shown in place on a record's view page (the + there) — Cancel / back return to that record
export function PairForm({ id, onCancel }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const [searchParams] = useSearchParams();
  const existing = id ? pairsStore.get(id) : null;
  const isEdit = Boolean(id);
  const prefill = searchParams.get('base') ?? '';
  const fromCurrency = findCurrency(prefill);

  const [values, setValues] = useState(() => (existing ? pick(existing) : { ...EMPTY, base: prefill }));
  const [submitted, setSubmitted] = useState(false);
  const { wide, toggle } = useWideLayout();
  const saveDraft = useFormDraft(values, setValues);

  const backTo = isEdit ? `${PAIRS_BASE}/${id}` : fromCurrency ? `${CURRENCY_BASE}/${fromCurrency.id}` : PAIRS_BASE;

  if (isEdit && !existing) {
    return (
      <div className="ccy-page">
        <PageHeader backTo={PAIRS_BASE} title="Edit currency pair" />
        <Panel>
          <EmptyState icon={ArrowLeftRight} title="Currency pair not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const set = (patch) => setValues((v) => ({ ...v, ...patch }));
  const awaitingApproval = existing?.status === 'Pending approval';

  const same = !isEdit && values.base && values.quote ? pairsStore.findDirection(values.base, values.quote) : null;

  const errors = {};
  if (!values.base) errors.base = 'Choose the base currency.';
  if (!values.quote) errors.quote = 'Choose the quote currency.';
  else if (values.quote === values.base) errors.quote = 'Base and quote must be different currencies.';
  else if (same) errors.quote = `${same.base}/${same.quote} already exists.`;
  if (values.spotDays === '' || Number(values.spotDays) < 0) errors.spotDays = 'Enter the spot days, e.g. 2.';
  if (!values.pointValue || Number(values.pointValue) <= 0) errors.pointValue = 'Enter the point value.';
  if (!values.rateType) errors.rateType = 'Choose a rate type.';
  if (values.basisPoint === '') errors.basisPoint = 'Enter the basis point.';
  if (values.rateReductionTolerance === '') errors.rateReductionTolerance = 'Enter the rate reduction tolerance.';
  if (values.rateIncreaseTolerance === '') errors.rateIncreaseTolerance = 'Enter the rate increase tolerance.';
  if (values.amountToleranceRoundUp === '') errors.amountToleranceRoundUp = 'Enter the round-up tolerance.';
  if (values.amountToleranceRoundDown === '') errors.amountToleranceRoundDown = 'Enter the round-down tolerance.';
  if (values.attributes.some((a) => !a.key.trim() && a.value.trim())) errors.attributes = 'Give every attribute a name.';
  const errorFor = (f) => (submitted && errors[f]) || undefined;
  const ready = Object.keys(errors).length === 0;

  const options = activeCurrencies().map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }));
  const swap = () => set({ base: values.quote, quote: values.base });

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length || awaitingApproval) return;
    const data = {
      base: values.base,
      quote: values.quote,
      spotDays: Number(values.spotDays),
      pointValue: Number(values.pointValue),
      rateType: values.rateType,
      basisPoint: Number(values.basisPoint),
      rateReductionTolerance: Number(values.rateReductionTolerance),
      rateIncreaseTolerance: Number(values.rateIncreaseTolerance),
      amountToleranceRoundUp: Number(values.amountToleranceRoundUp),
      amountToleranceRoundDown: Number(values.amountToleranceRoundDown),
      effectiveDate: values.effectiveDate,
      attributes: values.attributes.filter((a) => a.key.trim()).map((a) => ({ key: a.key.trim(), value: a.value.trim() })),
    };

    if (isEdit) {
      if (pairsStore.diff(existing, data).length === 0) {
        toast('No changes to submit');
        return;
      }
      pairsStore.submitEdit(id, data);
      toast(`Changes to ${data.base}/${data.quote} submitted for approval`);
      navigate(`${PAIRS_BASE}/${id}`);
      return;
    }

    const created = pairsStore.submitCreate(data);
    success(`${data.base}/${data.quote} was submitted for approval. A second user must approve it before it takes effect.`, `${PAIRS_BASE}/${created.id}`);
  };

  return (
    <div className="ccy-page">
      <PageHeader backTo={backTo} onBack={onCancel} title={isEdit ? `Edit ${existing.base}/${existing.quote}` : 'New currency pair'} actions={toggle} />

      {awaitingApproval && (
        <Callout tone="warning" title="A change is already waiting for approval">
          You can edit this currency pair again once it has been approved or rejected.
        </Callout>
      )}

      <FormLayout
        wide={wide}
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
        <FormSection row={1} col={1} title="Currency pair" description="1 unit of the base currency is priced in the quote currency.">
          <div className="form-section__full pair-pick">
            <SelectField label="Base currency" required value={values.base} onChange={(e) => set({ base: e.target.value })} error={errorFor('base')} options={options} placeholder="Select a currency" disabled={isEdit} />
            {!isEdit && (
              <button type="button" className="pair-pick__swap" aria-label="Swap base and quote" title="Swap base and quote" onClick={swap}>
                <ArrowLeftRight size={16} />
              </button>
            )}
            <SelectField label="Quote currency" required value={values.quote} onChange={(e) => set({ quote: e.target.value })} error={errorFor('quote')} options={options} placeholder="Select a currency" disabled={isEdit} />
          </div>
        </FormSection>

        <FormSection row={1} col={1} title="Quoting" description="How this currency pair is quoted and settled.">
          <TextField label="Spot days" required type="number" min="0" value={values.spotDays} onChange={(e) => set({ spotDays: e.target.value })} error={errorFor('spotDays')} hint="e.g. 2 for T+2" />
          <TextField label="Point value" required type="number" step="any" min="0" value={values.pointValue} onChange={(e) => set({ pointValue: e.target.value })} error={errorFor('pointValue')} />
          <SelectField label="Rate type" required value={values.rateType} onChange={(e) => set({ rateType: e.target.value })} error={errorFor('rateType')} options={RATE_TYPES.map((r) => ({ value: r, label: r }))} />
          <TextField label="Basis point" required type="number" step="any" value={values.basisPoint} onChange={(e) => set({ basisPoint: e.target.value })} error={errorFor('basisPoint')} />
        </FormSection>

        <FormSection row={1} col={2} title="Tolerances" description="Limits applied when a deal is booked against this currency pair.">
          <TextField label="Rate reduction tolerance (%)" required type="number" step="any" value={values.rateReductionTolerance} onChange={(e) => set({ rateReductionTolerance: e.target.value })} error={errorFor('rateReductionTolerance')} />
          <TextField label="Rate increase tolerance (%)" required type="number" step="any" value={values.rateIncreaseTolerance} onChange={(e) => set({ rateIncreaseTolerance: e.target.value })} error={errorFor('rateIncreaseTolerance')} />
          <TextField label="Amount tolerance round-up" required type="number" step="any" min="0" value={values.amountToleranceRoundUp} onChange={(e) => set({ amountToleranceRoundUp: e.target.value })} error={errorFor('amountToleranceRoundUp')} />
          <TextField label="Amount tolerance round-down" required type="number" step="any" min="0" value={values.amountToleranceRoundDown} onChange={(e) => set({ amountToleranceRoundDown: e.target.value })} error={errorFor('amountToleranceRoundDown')} />
        </FormSection>

        <FormSection row={1} col={2} title="Validity" description="When this currency pair's set-up takes effect.">
          <TextField label="Effective date" type="date" value={values.effectiveDate} onChange={(e) => set({ effectiveDate: e.target.value })} hint="Optional" />
        </FormSection>

        <FormSection row={2} title="Additional information" optional description="Any extra facts you want to keep, e.g. a quoting source or a review note.">
          <div className="form-section__full">
            <KeyValueEditor rows={values.attributes} onChange={(rows) => set({ attributes: rows })} keyPlaceholder="e.g. Source" valuePlaceholder="e.g. Reuters" />
            {errorFor('attributes') && <p className="field__error">{errors.attributes}</p>}
          </div>
        </FormSection>
      </FormLayout>
    </div>
  );
}
