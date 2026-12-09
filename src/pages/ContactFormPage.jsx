import { useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Copy, Mail, Phone, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import LookupField from '../components/LookupField.jsx';
import Callout from '../components/Callout.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import { useToast } from '../components/Toast.jsx';
import { blankContact, contactTypes, findContact, nextContactId, saveContact, validateContact } from '../data/contacts.js';
import { findEntity } from '../data/legalEntities.js';
import { LOOKUPS } from '../data/lookups.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { LE_BASE } from '../hooks/useEntityActions.jsx';
import { CONTACT_BASE, contactPath } from '../hooks/useContactActions.jsx';
import './LegalEntityPages.css';
import './ContactPages.css';

const FIELDS = Object.keys(blankContact());
const toValues = (c) => Object.fromEntries(FIELDS.map((k) => [k, c[k] ?? '']));

// Create (/new), Save As New (/new?copy=ID) or edit (/:id/edit) a contact. Remounts per record.
export default function ContactFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  return <ContactForm key={`${id ?? 'new'}-${params.get('copy') ?? ''}`} id={id} />;
}

function ContactForm({ id }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const from = params.get('from') && findEntity(params.get('from')) ? params.get('from') : '';
  const copyOf = !id && params.get('copy') ? findContact(params.get('copy')) : null;
  const fromView = params.get('back') === 'view';
  const isEdit = Boolean(id);
  const existing = id ? findContact(id) : null;
  const sectionTo = from ? `${LE_BASE}/${from}#contact` : null;
  // where Cancel / Save go: the contact's own page, the entity's section, or the table
  const backTo = isEdit && fromView ? contactPath(id, { from }) : (sectionTo ?? CONTACT_BASE);

  const initial = useRef(existing ? toValues({ ...existing }) : copyOf ? toValues({ ...copyOf }) : { ...blankContact(from) }).current;
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const { wide, toggle } = useWideLayout();
  const [newId] = useState(() => nextContactId());

  const errors = validateContact(values, existing);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (field, value) => setValues((v) => ({ ...v, [field]: value }));
  const change = (field) => (e) => set(field, e.target.value);
  const touch = (field) => setTouched((t) => ({ ...t, [field]: true }));
  const blur = (field) => () => touch(field);
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const locked = isEdit || Boolean(from);
  const entity = findEntity(values.entityId);

  const save = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const saved = saveContact(values, id);
    toast(`${saved.id} ${isEdit ? 'updated' : 'saved'}`);
    navigate(backTo, { replace: true });
  };

  const saveDraft = useFormDraft(values, setValues);
  const ready = Object.keys(errors).length === 0;
  const { leave, dialog } = useUnsavedChanges(dirty, { onSave: save, saveLabel: 'Save Contact', description: 'You have unsaved changes on this page. Save them, or discard them and leave.' });

  if (isEdit && !existing) {
    return (
      <div className="le-page">
        <PageHeader backTo={CONTACT_BASE} title="Edit Contact" />
        <Panel>
          <EmptyState icon={SearchX} title="Contact not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  return (
    <div className="le-page">
      <PageHeader
        backTo={backTo}
        title={isEdit ? 'Edit Contact' : 'New Contact'}
        actions={toggle}
      />

      {copyOf && (
        <Callout tone="info" icon={Copy} title={`Copied from ${copyOf.id}`}>
          This is a new contact with the same details. Saving creates a separate record and leaves {copyOf.id} untouched.
        </Callout>
      )}

      <FormLayout
        wide={wide}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <FormButtons
            ready={ready}
            onCancel={() => leave(backTo)}
            onDraft={() => {
              saveDraft();
              navigate(backTo);
            }}
          />
        }
      >
        <FormSection row={1} col={1} title="Contact Association" description="Specify the legal entity and business context associated with this contact.">
          <div className="form-section__full">
            <LookupField
              label="Legal Entity"
              required
              lookup="entity"
              value={values.entityId}
              onChange={(v) => (set('entityId', v), touch('entityId'))}
              error={errorFor('entityId')}
              disabled={locked}
              placeholder="Select Legal Entity"
              hint={locked ? 'Locked — this contact belongs to this legal entity.' : 'Search by short or full name.'}
            />
          </div>
          <LookupField label="Product" required lookup="productAll" value={values.product} onChange={(v) => (set('product', v), touch('product'))} error={errorFor('product')} placeholder="Select Product" />
          <SelectField label="Contact Type" required value={values.contactType} onChange={change('contactType')} onBlur={blur('contactType')} error={errorFor('contactType')} options={contactTypes()} placeholder="Select Contact Type" />
          <div className="form-section__full">
            <LookupField
              label="Static Data Filter"
              lookup="staticFilter"
              value={values.staticFilter}
              onChange={(v) => set('staticFilter', v)}
              info="Narrows what this contact is for. Pick a filter (for example cross-border payments, domestic naira payments, high-value payments or the FX desk) and the contact is used only for the payments and deals that match it; leave it empty and the contact applies to everything for this entity and contact type."
              placeholder="Select Static Data Filter (optional)"
              hint={values.staticFilter ? LOOKUPS.staticFilter.get(values.staticFilter)?.description : undefined}
            />
          </div>
        </FormSection>

        <FormSection row={1} col={2} title="Contact Identity" description="Capture the contact person’s identity and professional designation.">
          <TextField label="Contact ID" value={isEdit ? id : newId} readOnly hint="Auto-generated on save" />
          <TextField label="First Name" value={values.firstName} onChange={change('firstName')} onBlur={blur('lastName')} placeholder="e.g. John" />
          <TextField label="Last Name" value={values.lastName} onChange={change('lastName')} onBlur={blur('lastName')} error={errorFor('lastName')} placeholder="e.g. Smith — or a team name" hint="At least one name is required." />
          <div className="form-section__full">
            <TextField label="Title" value={values.title} onChange={change('title')} placeholder="e.g. Treasury Manager" />
          </div>
        </FormSection>

        <FormSection row={1} col={2} title="Address Information" description="Provide the contact’s physical location and mailing address.">
          <div className="form-section__full">
            <TextAreaField label="Address" rows={2} value={values.address} onChange={change('address')} />
          </div>
          <TextField label="City" value={values.city} onChange={change('city')} />
          <TextField label="State" value={values.state} onChange={change('state')} />
          <TextField label="Zip Code" value={values.zip} onChange={change('zip')} />
          <LookupField label="Country" lookup="country" value={values.country} onChange={(v) => set('country', v)} placeholder="Select Country" />
        </FormSection>

        <FormSection row={2} title="Communication Details" description="Define the channels used to communicate with this contact.">
          <TextField label="Phone" type="tel" value={values.phone} onChange={change('phone')} onBlur={blur('phone')} error={errorFor('phone')} placeholder="+44 20 7946 0100" hint="International format, 6–15 digits." />
          <TextField label="E-Mail" type="email" value={values.email} onChange={change('email')} onBlur={blur('email')} error={errorFor('email')} placeholder="name@company.com" />
          <div className="form-section__full">
            <TextAreaField label="Comment" rows={2} value={values.comment} onChange={change('comment')} />
          </div>
        </FormSection>

        <FormSection row={1} col={1} title="Effective Period" description="Specify the dates during which this contact configuration is valid.">
          <TextField label="Effective From" type="date" value={values.effectiveFrom} onChange={change('effectiveFrom')} />
          <TextField label="Effective To" type="date" value={values.effectiveTo} onChange={change('effectiveTo')} onBlur={blur('effectiveTo')} error={errorFor('effectiveTo')} hint="Leave empty for an open-ended contact." />
        </FormSection>
      </FormLayout>
      {dialog}
    </div>
  );
}
