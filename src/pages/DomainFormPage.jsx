import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { domainById, domainNameError, domainStore } from '../data/domains.js';
import { DM_BASE } from './DomainRegistryPage.jsx';
import './DomainPages.css';

const BACK = `${DM_BASE}/domain-registry`;

// Register (/new) or edit (/:id/edit) a domain. Controlled domains are submitted for approval.
export default function DomainFormPage() {
  const { id } = useParams();
  return <DomainForm key={id ?? 'new'} id={id ? decodeURIComponent(id) : undefined} />;
}

function DomainForm({ id }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const existing = id ? domainById(id) : null;
  const isEdit = Boolean(id);
  const [name, setName] = useState(existing?.name ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [controlled, setControlled] = useState(existing?.controlled ?? false);
  const [initial, setInitial] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [touchedName, setTouchedName] = useState(false);
  const { wide, toggle } = useWideLayout();
  const restoreDraft = useCallback((d) => {
    setName(d.name);
    setDescription(d.description);
    setControlled(d.controlled);
    setInitial(d.initial);
  }, []);
  const saveDraft = useFormDraft({ name, description, controlled, initial }, restoreDraft);

  if (isEdit && (!existing || existing.type === 'System')) {
    return (
      <div className="dm-page">
        <PageHeader backTo={BACK} title="Edit domain" />
        <Panel>
          <EmptyState icon={SearchX} title={existing ? 'domainName is reserved' : 'Domain not found'} description="Go back to the registry to pick another." />
        </Panel>
      </div>
    );
  }

  const nameError = isEdit ? null : domainNameError(name);
  const errors = {};
  if (nameError) errors.name = nameError;
  if (!description.trim()) errors.description = 'Describe what this domain is used for.';
  const values = initial.split('\n').map((v) => v.trim()).filter(Boolean);
  const dupInitial = values.find((v, i) => values.findIndex((x) => x.toLowerCase() === v.toLowerCase()) !== i);
  if (dupInitial) errors.initial = `${dupInitial} is listed twice.`;
  const ready = Object.keys(errors).length === 0;
  const show = (f) => ((submitted || (f === 'name' && touchedName)) && errors[f]) || undefined;

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    if (isEdit) {
      domainStore.updateDomain(id, { description });
      toast(`${id} updated`);
      navigate(BACK);
      return;
    }
    const r = domainStore.registerDomain({ name, description, controlled, initialValues: [...new Set(values)] });
    success(r.pending ? `${name.trim()} was submitted for approval. A second user must approve it before it takes effect.` : `${name.trim()} was registered.`, BACK, { record: false });
  };

  return (
    <div className="dm-page">
      <PageHeader
        backTo={BACK}
        title={isEdit ? `Edit ${id}` : 'Register domain'}
        actions={toggle}
      />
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
            onCancel={() => navigate(BACK)}
            onDraft={() => {
              saveDraft();
              navigate(BACK);
            }}
          />
        }
      >
        <FormSection row={1} col={1} title="Domain" description="camelCase, or ProductType.subtype. Letters, digits and one dot only.">
          <div className="form-section__full">
            <TextField
              label="Domain name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouchedName(true)}
              error={show('name')}
              readOnly={isEdit}
              placeholder="e.g. bondStatus or Bond.subtype"
              hint={isEdit ? 'The name can’t change after registration.' : 'Unique, case-insensitive.'}
              autoFocus={!isEdit}
            />
          </div>
          <div className="form-section__full">
            <TextAreaField label="Description" required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} error={show('description')} placeholder="What does this list drive?" />
          </div>
        </FormSection>

        <FormSection row={1} col={2} title="Governance" description="Controlled domains drive accounting, settlement or regulatory logic.">
          <div className="form-section__full">
            <ToggleField label="Controlled" hint="Changes to this domain will need a second approver." checked={controlled} onChange={setControlled} disabled={isEdit && existing.controlled} />
          </div>
        </FormSection>

        {!isEdit && (
          <FormSection row={2} title="Initial values" optional description="Quick-add the first values, one per line.">
            <div className="form-section__full">
              <TextAreaField label="Values" rows={4} value={initial} onChange={(e) => setInitial(e.target.value)} error={show('initial')} placeholder={'PENDING\nVERIFIED'} />
            </div>
          </FormSection>
        )}
      </FormLayout>
    </div>
  );
}
