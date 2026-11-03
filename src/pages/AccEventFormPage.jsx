import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Button from '../components/Button.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import { useToast } from '../components/Toast.jsx';
import {
  ALL, BOOKING_METHODS, EVENT_CATEGORIES, PRODUCTS, PROMPTS, VALUATION_TRIGGERS,
  createEvent, eventPath, eventProperties, eventTypes, retroactivityModes, tabPath, triggerEvents, validateEvent,
} from '../data/accounting.js';
import './AccountingPages.css';
import './AccRules.css';

const BACK = tabPath('events');
const BLANK = { eventType: '', product: ALL, description: '', retroactivity: '', retroDate: '', bookingMethod: '', category: '', property: 'NONE', triggers: [], prompt: 'EOD', fee: false };
const PROMPT_LABEL = { EOD: 'EOD (batch)', REAL_TIME: 'REAL_TIME' };
// MM/DD/YYYY ↔ the date input's YYYY-MM-DD
const toIso = (mdy) => (/^\d{2}\/\d{2}\/\d{4}$/.test(mdy ?? '') ? `${mdy.slice(6)}-${mdy.slice(0, 2)}-${mdy.slice(3, 5)}` : '');
const toMdy = (iso) => (iso ? `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}` : '');

// the form values of a saved event (with a change waiting for approval, that change)
export const eventFormOf = (event) => ({ ...BLANK, ...event, triggers: [...event.triggers], ...(event.pending?.type === 'edit' ? event.pending.values : {}) });

// Configuration › Accounting › Events › New: define WHEN a posting is made (SCR-02). Editing happens on the event's view.
export default function AccEventFormPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const { wide, toggle } = useWideLayout();
  const presetProduct = PRODUCTS.includes(params.get('product')) ? params.get('product') : ALL;
  const [form, setForm] = useState(() => ({ ...BLANK, product: presetProduct }));
  const [tried, setTried] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const errors = validateEvent(form);
  const err = (k) => (tried ? errors[k] : undefined);
  const fields = eventFields({ form, set, err });

  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    const newId = createEvent(form);
    toast('Saved successfully · sent for approval');
    navigate(eventPath(newId));
  };

  return (
    <div className="acc-page">
      <PageHeader backTo={BACK} title="New accounting event" actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required · Save sends the event for approval
          </>
        }
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => navigate(BACK)}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Save
            </Button>
          </>
        }
      >
        <FormSection row={1} col={1} title="Event Details" fold={false}>
          {fields.details}
        </FormSection>
        <FormSection row={1} col={2} title="Behaviour" fold={false}>
          {fields.behaviour}
        </FormSection>
      </FormLayout>
    </div>
  );
}

// The event's fields, shared by New and the view's in-place Edit: { details, behaviour }
export function eventFields({ form, set, err }) {
  const inventory = form.category === 'INVENTORY';
  const flip = (t) => set({ triggers: form.triggers.includes(t) ? form.triggers.filter((x) => x !== t) : [...form.triggers, t] });
  return {
    details: (
      <>
          <div>
            <SelectField label="Event Type" required value={form.eventType} placeholder="Select event type" options={eventTypes()} onChange={(e) => set({ eventType: e.target.value })} error={err('eventType')} />
          </div>
          <SelectField label="Product" required value={form.product} options={[{ value: ALL, label: 'ALL (every product)' }, ...PRODUCTS]} onChange={(e) => set({ product: e.target.value })} error={err('product')} />
          <div className="form-section__full">
            <TextField label="Description" value={form.description} maxLength={255} placeholder="e.g. Accrual of income or expense over time" onChange={(e) => set({ description: e.target.value })} error={err('description')} />
          </div>
          <div>
            <SelectField label="Event Category" required value={form.category} placeholder="Select category" options={EVENT_CATEGORIES} onChange={(e) => set({ category: e.target.value })} error={err('category')} />
          </div>
          <div>
            <SelectField label="Event Property" required value={form.property} options={eventProperties()} onChange={(e) => set({ property: e.target.value })} error={err('property')} />
          </div>
          <div className="form-section__full">
            <label className="acc-ev-check">
              <input type="checkbox" checked={form.fee} onChange={(e) => set({ fee: e.target.checked })} />
              <span>
                <b>Fee Event</b>
              </span>
            </label>
            {err('fee') && <p className="field__error">{err('fee')}</p>}
          </div>
      </>
    ),
    behaviour: (
      <>
          <div className="form-section__full">
            <SelectField label="Retroactivity" required value={form.retroactivity} placeholder="Select retroactivity" options={retroactivityModes()} onChange={(e) => set({ retroactivity: e.target.value })} error={err('retroactivity')} />
          </div>
          {form.retroactivity === 'DATE:MM/DD/YYYY' && (
            <div className="form-section__full">
              <TextField label="Cut-over date" required type="date" value={toIso(form.retroDate)} onChange={(e) => set({ retroDate: toMdy(e.target.value) })} error={err('retroDate')} />
            </div>
          )}
          <div>
            <SelectField label="Booking Method" required={inventory} value={form.bookingMethod} placeholder="Select booking method" options={BOOKING_METHODS} onChange={(e) => set({ bookingMethod: e.target.value })} error={err('bookingMethod')} />
          </div>
          <div>
            <SelectField label="Prompt" required value={form.prompt} options={PROMPTS.map((p) => ({ value: p, label: PROMPT_LABEL[p] }))} onChange={(e) => set({ prompt: e.target.value })} error={err('prompt')} />
          </div>
          <div className="form-section__full">
            <p className="field__label">
              Trigger Events <span className="field__req">*</span>
            </p>
            <div className="acc-ev-chips" role="group" aria-label="Trigger Events">
              {triggerEvents().map((t) => {
                const on = form.triggers.includes(t);
                return (
                  <button key={t} type="button" aria-pressed={on} className={`acc-ev-chip${on ? ' is-on' : ''}${inventory && VALUATION_TRIGGERS.includes(t) ? ' is-key' : ''}`} onClick={() => flip(t)}>
                    {on && <Check size={12} strokeWidth={3} />}
                    {t}
                  </button>
                );
              })}
            </div>
            {err('triggers') && <p className="field__error">{err('triggers')}</p>}
          </div>
      </>
    ),
  };
}
