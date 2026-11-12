import { useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import LookupField from '../components/LookupField.jsx';
import AttributeTypeModal from '../components/AttributeTypeModal.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { ALL, ATTRIBUTE_GROUPS, findAttribute, findAttributeType, formatById, nextAttributeId, processingOrgText, saveAttribute, useAttributeTypes, validateAttribute } from '../data/additionalInfo.js';
import { findEntity } from '../data/legalEntities.js';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { LE_BASE } from '../hooks/useEntityActions.jsx';
import { AI_BASE, aiPath } from '../hooks/useAdditionalInfoActions.jsx';
import './LegalEntityPages.css';

const blank = (entityId) => ({ entityId, role: '', processingOrg: '', attributeGroup: '', attributeType: '', attributeValue: '' });

// Create (/new) or edit (/:id/edit) one Additional Information record. Remounts per record.
export default function AdditionalInfoFormPage() {
  const { id } = useParams();
  return <AttributeForm key={id ?? 'new'} id={id} />;
}

function AttributeForm({ id }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  useAttributeTypes(); // a type defined from the pop-up shows up straight away
  const [params] = useSearchParams();
  const from = params.get('from') && findEntity(params.get('from')) ? params.get('from') : '';
  const isEdit = Boolean(id);
  const existing = id ? findAttribute(id) : null;
  const sectionTo = from ? `${LE_BASE}/${from}#attributes` : null;
  const backTo = sectionTo ?? (id ? aiPath(id) : AI_BASE);

  const initial = useRef(
    existing
      ? { entityId: existing.entityId, role: existing.role, processingOrg: existing.processingOrg, attributeGroup: existing.attributeGroup ?? '', attributeType: existing.attributeType, attributeValue: existing.attributeValue }
      : blank(from)
  ).current;
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const { wide, toggle } = useWideLayout();
  const [defining, setDefining] = useState(false);
  const [newId] = useState(() => nextAttributeId());

  const { errors, value: cleanValue } = validateAttribute(values, id);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (field, value) => setValues((v) => ({ ...v, [field]: value }));
  const touch = (field) => setTouched((t) => ({ ...t, [field]: true }));
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const locked = isEdit || Boolean(from);

  const entity = findEntity(values.entityId);
  const type = findAttributeType(values.attributeType);

  const save = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const saved = saveAttribute({ ...values, attributeValue: cleanValue }, id);
    const name = findEntity(saved.entityId)?.shortName ?? 'the legal entity';
    if (isEdit) {
      toast(`${saved.id} updated`);
      navigate(backTo, { replace: true });
    } else if (sectionTo) {
      success(`${saved.id} was saved for ${name}.`, sectionTo, { record: false });
    } else {
      success(`${saved.id} was saved for ${name}.`, aiPath(saved.id));
    }
  };

  const saveDraft = useFormDraft(values, setValues);
  const ready = Object.keys(errors).length === 0;
  const { leave, dialog } = useUnsavedChanges(dirty, { onSave: save, saveLabel: 'Save', description: 'You have unsaved changes on this page. Save them, or discard them and leave.' });

  if (isEdit && !existing) {
    return (
      <div className="le-page">
        <PageHeader backTo={AI_BASE} title="Edit Additional Information" />
        <Panel>
          <EmptyState icon={SearchX} title="Record not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  return (
    <div className="le-page">
      <PageHeader
        backTo={backTo}
        title={isEdit ? `Edit ${id}` : 'New Additional Information'}
        actions={toggle}
      />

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
        <FormSection row={1} col={1} title="Entity Association" description="Specify the legal entity and context to which this information applies.">
          <div className="form-section__full">
            <LookupField
              label="Legal Entity"
              required
              lookup="entity"
              value={values.entityId}
              onChange={(v) => (setValues((s) => ({ ...s, entityId: v, role: '' })), touch('entityId'))}
              error={errorFor('entityId')}
              disabled={locked}
              placeholder="Select Legal Entity"
              hint={locked ? 'Locked — this record belongs to this legal entity.' : 'Search by short or full name.'}
            />
          </div>
          <LookupField
            label="Role"
            required
            lookup="roleAll"
            value={values.role}
            onChange={(v) => (set('role', v), touch('role'))}
            error={errorFor('role')}
            filter={(r) => r.name === ALL || !entity || entity.roles.includes(r.name)}
            placeholder="Select Role"
            hint="ALL, or a role this entity holds."
          />
          <LookupField
            label="Processing Organization"
            required
            lookup="processingOrgAll"
            value={values.processingOrg}
            onChange={(v) => (set('processingOrg', v), touch('processingOrg'))}
            error={errorFor('processingOrg')}
            placeholder="Select organization"
            hint="ALL, or an entity with the Processing Org role."
          />
        </FormSection>

        <FormSection row={1} col={2} title="Attribute Details" description="Define the type of information and the value associated with the selected legal entity.">
          <TextField label="ID" value={isEdit ? id : newId} readOnly hint="Auto-generated on save" />
          <SelectField label="Attribute Group" value={values.attributeGroup} onChange={(e) => set('attributeGroup', e.target.value)} options={ATTRIBUTE_GROUPS} placeholder="Select (optional)" />
          <div className="form-section__full">
            <LookupField
              label="Type"
              required
              lookup="attributeType"
              value={values.attributeType}
              onChange={(v) => (set('attributeType', v), touch('attributeType'))}
              error={errorFor('attributeType')}
              placeholder="Select Type"
              hint={type ? `${type.description} · ${formatById(type.format).label}` : 'What kind of information this is.'}
            />
            <button type="button" className="le-textlink" onClick={() => setDefining(true)}>
              <Plus size={13} />
              Define New Additional Information Type
            </button>
          </div>
          <div className="form-section__full">
            <TextField
              label="Value"
              required
              value={values.attributeValue}
              onChange={(e) => set('attributeValue', e.target.value)}
              onBlur={() => touch('attributeValue')}
              error={errorFor('attributeValue')}
              placeholder={type?.example ? `e.g. ${type.example}` : 'Enter the value'}
              hint={type ? `Format: ${formatById(type.format).label}` : 'Checked against the type’s format.'}
            />
          </div>
        </FormSection>
      </FormLayout>

      <AttributeTypeModal
        open={defining}
        onClose={() => setDefining(false)}
        onCreated={(t) => {
          set('attributeType', t.code);
          toast(`Type ${t.code} added`);
        }}
      />
      {dialog}
    </div>
  );
}
