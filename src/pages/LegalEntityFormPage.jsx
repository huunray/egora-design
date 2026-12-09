import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, SearchX, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import SectionNav from '../components/SectionNav.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import LookupField from '../components/LookupField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import { attributesError, cleanAttributes } from '../components/AttributesPanel.jsx';
import Callout from '../components/Callout.jsx';
import Button from '../components/Button.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { ME_USER, entitiesStore, entityDiff, isLastActiveProcessingOrg, roleInUse, wouldCycle } from '../data/legalEntities.js';
import { ALL, attributePairs, saveEntityAttributes } from '../data/additionalInfo.js';
import { EMAIL, contactTypes, saveContact } from '../data/contacts.js';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { LAST_PO_MESSAGE, LE_BASE } from '../hooks/useEntityActions.jsx';
import { formatDateTime, todayIso } from '../utils/format.js';
import '../components/KeyValueEditor.css';
import './LegalEntityPages.css';

const SHORT_MAX = 32;
const digits = (s) => String(s).replace(/\D/g, '');

const blankContactDraft = () => ({
  entityId: '', product: ALL, contactType: '', staticFilter: '',
  firstName: '', lastName: '', title: '', address: '', city: '', state: '', zip: '', country: '',
  phone: '', email: '', comment: '', effectiveFrom: '', effectiveTo: '',
});

const blank = () => ({
  shortName: '',
  fullName: '',
  parentId: '',
  countryOfResidence: '',
  calendar: '',
  typeCode: '',
  roles: [],
  comment: '',
  attributes: [],
  // held only while creating — each saved contact is split off and saved for real once the entity exists (§7)
  contactRecords: [],
});

// full validation of one Contact record, run when the user clicks Save on its draft
function validateContactRecord(ct) {
  const e = {};
  if (!ct.product) e.product = 'Choose a product (or ALL).';
  if (!ct.contactType) e.contactType = 'Choose a contact type.';
  if (!ct.firstName.trim() && !ct.lastName.trim()) e.lastName = 'Enter a first or last name — a team can be entered as a last name only.';
  if (ct.phone.trim() && (!/^\+?[\d\s().-]+$/.test(ct.phone.trim()) || digits(ct.phone).length < 6 || digits(ct.phone).length > 15)) e.phone = 'Use international format, 6–15 digits.';
  if (ct.email.trim() && !EMAIL.test(ct.email.trim())) e.email = 'Enter a valid e-mail address.';
  if (ct.effectiveTo && ct.effectiveTo < todayIso()) e.effectiveTo = 'Effective To must be today or later.';
  else if (ct.effectiveFrom && ct.effectiveTo && ct.effectiveTo < ct.effectiveFrom) e.effectiveTo = 'Effective To can’t be before Effective From.';
  return e;
}

function validate(v, existing) {
  const e = {};
  const short = v.shortName.trim();
  if (!short) e.shortName = 'Enter a short name.';
  else if (short.length > SHORT_MAX) e.shortName = `Keep it to ${SHORT_MAX} characters or fewer.`;
  else if (entitiesStore.isShortNameTaken(short, existing?.id)) e.shortName = `${short} already exists`;
  if (existing && wouldCycle(existing.id, v.parentId)) e.parentId = 'That entity sits below this one — choose another parent.';
  if (!v.typeCode) e.typeCode = 'Choose a classification.';
  if (v.roles.length === 0) e.roles = 'Select at least one role';
  if (v.comment.length > 255) e.comment = 'Keep the comment to 255 characters or fewer.';
  const attrs = attributesError(v.attributes);
  if (attrs) e.attributes = attrs;
  return e;
}

const BASIC_KEYS = ['shortName', 'parentId', 'typeCode', 'roles', 'comment'];

// A compact read-only table of already-added records, a "+ Add" button, and (while adding) the draft
// fields passed as children plus a Save/Cancel row. Nothing here ever hides what was already added.
function InlineRecordSection({ records, onRemove, columns, adding, onStartAdd, onCancelAdd, onSave, addLabel, children }) {
  return (
    <>
      {records.length > 0 && (
        <div className="form-section__full">
          <div className="table-wrap">
            <table className="table table--compact">
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.key}>{c.header}</th>
                  ))}
                  <th className="sr-only">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    {columns.map((c) => (
                      <td key={c.key}>{c.render(r)}</td>
                    ))}
                    <td className="align-right">
                      <button type="button" className="kv__remove" aria-label="Remove" title="Remove" onClick={() => onRemove(r.id)}>
                        <X size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {adding ? (
        <>
          {children}
          <div className="form-section__full le-inline-actions">
            <Button type="button" variant="outline" block={false} onClick={onCancelAdd}>
              Cancel
            </Button>
            <Button type="button" block={false} onClick={onSave}>
              Save
            </Button>
          </div>
        </>
      ) : (
        <div className="form-section__full">
          <button type="button" className="kv__add" onClick={onStartAdd}>
            <Plus size={14} />
            {addLabel}
          </button>
        </div>
      )}
    </>
  );
}

// Create (/new) or edit (/:id/edit) a legal entity. Remounts per record so state never leaks.
export default function LegalEntityFormPage() {
  const { id } = useParams();
  return <EntityForm key={id ?? 'new'} id={id} />;
}

// `onCancel`: shown in place on a record's view page (the + there) — Cancel / back return to that record
export function EntityForm({ id, onCancel }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const isEdit = Boolean(id);
  const existing = id ? entitiesStore.get(id) : null;
  const backTo = id ? `${LE_BASE}/${id}` : LE_BASE;
  const initial = useRef(
    existing
      ? {
          shortName: existing.shortName,
          fullName: existing.fullName,
          parentId: existing.parentId ?? '',
          countryOfResidence: existing.countryOfResidence ?? '',
          calendar: existing.calendar ?? '',
          typeCode: existing.typeCode,
          roles: existing.roles,
          comment: existing.comment ?? '',
          attributes: attributePairs(existing.id),
          contactRecords: [],
        }
      : blank()
  ).current;
  const [values, setValues] = useState(initial);
  const { wide, toggle } = useWideLayout();
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [enteredAt] = useState(() => new Date().toISOString());

  // Contact: the list of already-added records, plus the one currently being drafted (if any)
  const [ctDraft, setCtDraft] = useState(null);
  const [ctDraftErrors, setCtDraftErrors] = useState({});
  const [ctDraftSubmitted, setCtDraftSubmitted] = useState(false);

  const saveDraft = useFormDraft(values, setValues);
  const errors = validate(values, existing);
  const ready = Object.keys(errors).length === 0;
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (field, value) => setValues((v) => ({ ...v, [field]: value }));
  const change = (field) => (e) => set(field, e.target.value);
  const blur = (field) => () => setTouched((t) => ({ ...t, [field]: true }));
  const dirty = JSON.stringify(values) !== JSON.stringify(initial) || Boolean(ctDraft);

  const awaiting = existing?.status === 'Pending approval';
  const renamed = isEdit && values.shortName.trim() !== existing.shortName;

  const saveCtDraft = () => {
    setCtDraftSubmitted(true);
    const errs = validateContactRecord(ctDraft);
    if (Object.keys(errs).length) return setCtDraftErrors(errs);
    setValues((v) => ({ ...v, contactRecords: [...v.contactRecords, { ...ctDraft, id: `tmp-ct-${Date.now()}` }] }));
    setCtDraft(null);
    setCtDraftErrors({});
    setCtDraftSubmitted(false);
  };

  const save = () => {
    setSubmitted(true);
    if (Object.keys(errors).length || awaiting) return;
    const { attributes, contactRecords, ...rest } = values;
    const data = { ...rest, shortName: rest.shortName.trim(), fullName: rest.fullName.trim() };
    if (!isEdit) {
      data.lifecycle = 'Pending';
      data.activeFrom = todayIso();
    }
    if (isEdit) {
      // additional information applies straight away; the entity itself goes for approval
      const attrsChanged = saveEntityAttributes(id, cleanAttributes(attributes));
      if (entityDiff(existing, data).length === 0) {
        if (!attrsChanged) return toast('No changes to submit');
        toast(`Additional information for “${existing.shortName}” saved`);
        return navigate(`${LE_BASE}/${id}`, { replace: true });
      }
      entitiesStore.submitEdit(id, data);
      toast(renamed ? `“${existing.shortName}” renamed — changes submitted for approval. Integration teams will be flagged.` : `Changes to “${data.shortName}” submitted for approval`);
      navigate(`${LE_BASE}/${id}`, { replace: true });
    } else {
      const created = entitiesStore.submitCreate(data);
      // §7: the entity itself first, then its additional information and every Contact added alongside it
      saveEntityAttributes(created.id, cleanAttributes(attributes));
      contactRecords.forEach((ct) => saveContact({ ...ct, entityId: ct.entityId || created.id }));
      success(`${created.shortName} was submitted for approval. New entities start as Pending until a second user approves them.`, `${LE_BASE}/${created.id}`);
    }
  };

  const { leave, dialog } = useUnsavedChanges(dirty, { onSave: save });

  if ((isEdit && !existing) || existing?.anonymized) {
    return (
      <div className="le-page">
        <PageHeader backTo={LE_BASE} title="Edit legal entity" />
        <Panel>
          <EmptyState icon={SearchX} title={existing?.anonymized ? 'Anonymised entities are read-only' : 'Legal entity not found'} description="Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const canRemoveRole = (role) => {
    if (!existing?.roles.includes(role)) return null;
    if (role === 'Processing Org' && isLastActiveProcessingOrg(existing)) return 'it is the last active Processing Org';
    return roleInUse(existing, role);
  };

  const basicName = values.shortName.trim();
  const thisEntityPlaceholder = basicName ? `${basicName} (this entity)` : 'This entity (type a short name above)';

  const ctErrorFor = (f) => ((ctDraftSubmitted && ctDraftErrors[f]) || undefined);

  const basicHasError = submitted && BASIC_KEYS.some((k) => errors[k]);
  const aiHasError = Boolean(errorFor('attributes'));
  const contactHasError = ctDraftSubmitted && Object.keys(ctDraftErrors).length > 0;

  // the main screen: identity, place in the hierarchy, classification, status and roles. Contact details are
  // added as Contacts and identifiers (Swift BIC, Tax ID, RC No., BVN…) as Additional Information.
  // in the two-column layout Status and Comment sit on the right, under the audit fields, so both columns end level
  const statusField = <TextField label="Status" value={existing ? existing.lifecycle : 'Pending'} readOnly />;
  const commentField = (
    <div className="form-section__full">
      <TextAreaField label="Comment" rows={3} maxLength={255} value={values.comment} onChange={change('comment')} onBlur={blur('comment')} error={errorFor('comment')} placeholder="Anything other users should know" />
    </div>
  );
  const basicFields = (
    <>
      <TextField label="Short Name" required value={values.shortName} onChange={change('shortName')} onBlur={blur('shortName')} error={errorFor('shortName')} maxLength={SHORT_MAX} placeholder="e.g. GLOBEX" />
      <TextField label="Full Name" value={values.fullName} onChange={change('fullName')} placeholder="e.g. Globex Corporation" />
      {renamed && (
        <div className="form-section__full">
          <Callout tone="warning" title="Renaming a short name">
            This renames {existing.shortName} everywhere in Egora. External interfaces (ETL, middleware) must be updated manually — integration teams will be flagged.
          </Callout>
        </div>
      )}
      <LookupField label="Parent" lookup="entity" value={values.parentId} onChange={(v) => (set('parentId', v), setTouched((t) => ({ ...t, parentId: true })))} error={errorFor('parentId')} filter={(e) => !existing || !wouldCycle(existing.id, e.id)} placeholder="No parent" />
      <LookupField label="Country / Nationality" lookup="country" value={values.countryOfResidence} onChange={(v) => set('countryOfResidence', v)} placeholder="Select a country" />
      <LookupField label="Holiday" lookup="holidays" value={values.calendar} onChange={(v) => set('calendar', v)} placeholder="Select a holiday calendar" />
      <LookupField label="Classification" required lookup="entityType" value={values.typeCode} onChange={(v) => (set('typeCode', v), setTouched((t) => ({ ...t, typeCode: true })))} error={errorFor('typeCode')} placeholder="Select a classification" />
      {!wide && statusField}
      <div className="form-section__full">
        <LookupField label="Role(s)" required multiple lookup="role" addLabel="Add roles" value={values.roles} onChange={(v) => set('roles', v)} error={errorFor('roles')} canRemove={canRemoveRole} placeholder="Select roles" />
      </div>
      {!wide && commentField}
    </>
  );
  const basicInfoSection = (
    <FormSection id="le-basic" key="basic" row={wide ? 1 : undefined} col={wide ? 1 : undefined} title="Basic Info" description="Please fill in the appropriate information for this legal entity.">
      {basicFields}
    </FormSection>
  );

  const auditSection = (
    <FormSection key="audit" row={wide ? 1 : undefined} col={wide ? 2 : undefined} optional title="Audit" description="Filled in automatically.">
      <TextField label="Unique ID" value={existing?.leId ?? 'Generated on first save'} readOnly />
      <TextField label="Entered Date/Time" value={formatDateTime(existing?.enteredAt ?? enteredAt)} readOnly />
      <TextField label="User" value={existing?.enteredBy ?? ME_USER} readOnly />
      {wide && statusField}
      {wide && commentField}
    </FormSection>
  );

  return (
    <div className="le-page">
      <PageHeader backTo={backTo} onBack={onCancel} title={isEdit ? `Edit ${existing.shortName}` : 'New legal entity'} actions={toggle} />

      {awaiting && (
        <Callout tone="warning" title="A change is already waiting for approval">
          You can edit {existing.shortName} again once it has been approved or rejected.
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
            disabled={awaiting}
            onCancel={() => (onCancel ? onCancel() : leave(backTo))}
            onDraft={() => {
              saveDraft();
              if (onCancel) onCancel();
              else navigate(backTo);
            }}
          />
        }
      >
        {!isEdit && (
          <SectionNav
            variant="form"
            label="Legal entity sections"
            items={[
              { id: 'le-basic', label: 'Basic Information', error: basicHasError },
              { id: 'le-ai', label: 'Additional Information', error: aiHasError },
              { id: 'le-contact', label: 'Contact', error: contactHasError },
            ]}
          />
        )}

        {basicInfoSection}
        {auditSection}

        <FormSection id="le-ai" row={4} fold={false} title="Additional information" optional description="Any extra facts you want to keep, e.g. BIC_CODE or TAX_ID.">
          <div className="form-section__full">
            <KeyValueEditor rows={values.attributes} onChange={(rows) => set('attributes', rows)} keyPlaceholder="e.g. BIC_CODE" valuePlaceholder="e.g. GLOBUS33XXX" />
            {errorFor('attributes') && <p className="field__error">{errors.attributes}</p>}
          </div>
        </FormSection>

        {!isEdit && (
          <FormSection id="le-contact" row={5} fold={false} title="Contact" description="People or teams to reach at this entity, or another one.">
            <InlineRecordSection
              records={values.contactRecords}
              onRemove={(rid) => setValues((v) => ({ ...v, contactRecords: v.contactRecords.filter((r) => r.id !== rid) }))}
              columns={[
                { key: 'name', header: 'Name', render: (r) => `${r.firstName} ${r.lastName}`.trim() || '—' },
                { key: 'contactType', header: 'Contact Type', render: (r) => <span className="code-link">{r.contactType}</span> },
                { key: 'email', header: 'E-Mail', render: (r) => r.email || '—' },
              ]}
              adding={Boolean(ctDraft)}
              onStartAdd={() => setCtDraft(blankContactDraft())}
              onCancelAdd={() => {
                setCtDraft(null);
                setCtDraftErrors({});
                setCtDraftSubmitted(false);
              }}
              onSave={saveCtDraft}
              addLabel="Add Contact"
            >
              {ctDraft && (
                <>
                  <LookupField
                    label="Legal Entity"
                    lookup="entity"
                    value={ctDraft.entityId}
                    onChange={(v) => setCtDraft((d) => ({ ...d, entityId: v }))}
                    placeholder={thisEntityPlaceholder}
                  />
                  <TextField label="Contact ID" value="Auto-generated on save" readOnly />
                  <LookupField
                    label="Product"
                    value={ctDraft.product}
                    onChange={(v) => setCtDraft((d) => ({ ...d, product: v }))}
                    error={ctErrorFor('product')}
                    lookup="productAll"
                    placeholder="Select Product"
                  />
                  <SelectField
                    label="Contact Type"
                    value={ctDraft.contactType}
                    onChange={(e) => setCtDraft((d) => ({ ...d, contactType: e.target.value }))}
                    error={ctErrorFor('contactType')}
                    options={contactTypes()}
                    placeholder="Select Contact Type"
                  />
                  <TextField label="Effective From" type="date" value={ctDraft.effectiveFrom} onChange={(e) => setCtDraft((d) => ({ ...d, effectiveFrom: e.target.value }))} />
                  <TextField label="Effective To" type="date" value={ctDraft.effectiveTo} onChange={(e) => setCtDraft((d) => ({ ...d, effectiveTo: e.target.value }))} error={ctErrorFor('effectiveTo')} />
                  <div className="form-section__full">
                    <LookupField
                      label="Static Data Filter"
                      lookup="staticFilter"
                      value={ctDraft.staticFilter}
                      onChange={(v) => setCtDraft((d) => ({ ...d, staticFilter: v }))}
                      info="Narrows what this contact is for. Pick a filter (for example cross-border payments, domestic naira payments, high-value payments or the FX desk) and the contact is used only for the payments and deals that match it; leave it empty and the contact applies to everything for this entity and contact type."
                      placeholder="Select Static Data Filter (optional)"
                    />
                  </div>
                  <TextField label="Last Name" value={ctDraft.lastName} onChange={(e) => setCtDraft((d) => ({ ...d, lastName: e.target.value }))} error={ctErrorFor('lastName')} placeholder="e.g. Smith — or a team name" />
                  <TextField label="First Name" value={ctDraft.firstName} onChange={(e) => setCtDraft((d) => ({ ...d, firstName: e.target.value }))} placeholder="e.g. John" />
                  <div className="form-section__full">
                    <TextField label="Title" value={ctDraft.title} onChange={(e) => setCtDraft((d) => ({ ...d, title: e.target.value }))} placeholder="e.g. Treasury Manager" />
                  </div>
                  <div className="form-section__full">
                    <TextAreaField label="Address" rows={2} value={ctDraft.address} onChange={(e) => setCtDraft((d) => ({ ...d, address: e.target.value }))} />
                  </div>
                  <TextField label="City" value={ctDraft.city} onChange={(e) => setCtDraft((d) => ({ ...d, city: e.target.value }))} />
                  <TextField label="State" value={ctDraft.state} onChange={(e) => setCtDraft((d) => ({ ...d, state: e.target.value }))} />
                  <TextField label="Zip Code" value={ctDraft.zip} onChange={(e) => setCtDraft((d) => ({ ...d, zip: e.target.value }))} />
                  <LookupField label="Country" lookup="country" value={ctDraft.country} onChange={(v) => setCtDraft((d) => ({ ...d, country: v }))} placeholder="Select Country" />
                  <TextField label="Phone" type="tel" value={ctDraft.phone} onChange={(e) => setCtDraft((d) => ({ ...d, phone: e.target.value }))} error={ctErrorFor('phone')} placeholder="+44 20 7946 0100" />
                  <TextField label="E-Mail" type="email" value={ctDraft.email} onChange={(e) => setCtDraft((d) => ({ ...d, email: e.target.value }))} error={ctErrorFor('email')} placeholder="name@company.com" />
                  <div className="form-section__full">
                    <TextAreaField label="Comment" rows={2} value={ctDraft.comment} onChange={(e) => setCtDraft((d) => ({ ...d, comment: e.target.value }))} />
                  </div>
                </>
              )}
            </InlineRecordSection>
          </FormSection>
        )}
      </FormLayout>

      {dialog}
    </div>
  );
}
