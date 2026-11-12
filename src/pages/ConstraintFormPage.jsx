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
import SelectField from '../components/SelectField.jsx';
import Callout from '../components/Callout.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { breaching, domainById, domainStore, useDomainState } from '../data/domains.js';
import { DM_BASE } from './DomainRegistryPage.jsx';
import './DomainPages.css';

const BACK = `${DM_BASE}/constraints`;

// Create (/new) or edit (/:id/edit) a length rule. One rule per domain.
export default function ConstraintFormPage() {
  const { id } = useParams();
  return <ConstraintForm key={id ?? 'new'} id={id ? decodeURIComponent(id) : undefined} />;
}

function ConstraintForm({ id }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const { domains } = useDomainState();
  const existing = id ? domainById(id) : null;
  const isEdit = Boolean(id);
  const [domainId, setDomainId] = useState(id ?? '');
  const [min, setMin] = useState(existing?.constraint?.min ?? 1);
  const [max, setMax] = useState(existing?.constraint?.max ?? '');
  const [submitted, setSubmitted] = useState(false);
  const { wide, toggle } = useWideLayout();
  const restoreDraft = useCallback((d) => {
    setDomainId(d.domainId);
    setMin(d.min);
    setMax(d.max);
  }, []);
  const saveDraft = useFormDraft({ domainId, min, max }, restoreDraft);

  if (isEdit && !existing?.constraint) {
    return (
      <div className="dm-page">
        <PageHeader backTo={BACK} title="Edit constraint" />
        <Panel>
          <EmptyState icon={SearchX} title="Constraint not found" description="That domain has no length rule. Go back to pick another." />
        </Panel>
      </div>
    );
  }

  const domain = domainId ? domainById(domainId) : null;
  const lo = Number(min);
  const hi = Number(max);
  const errors = {};
  if (!domainId) errors.domain = 'Choose a domain.';
  if (min === '' || !Number.isInteger(lo) || lo < 0) errors.min = 'Enter a whole number, 0 or more.';
  if (max === '' || !Number.isInteger(hi) || hi < 1) errors.max = 'Enter a whole number, 1 or more.';
  else if (!errors.min && lo > hi) errors.max = 'Maximum must be at least the minimum.';
  const show = (f) => (submitted && errors[f]) || undefined;
  const ready = Object.keys(errors).length === 0;

  const ok = !errors.min && !errors.max;
  const bad = domain && ok ? breaching(domain, { min: lo, max: hi }) : [];

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const r = domainStore.setConstraint(domainId, { min: lo, max: hi });
    if (isEdit) {
      toast(r.pending ? `Rule for ${domainId} submitted for approval` : `Rule saved for ${domainId}`);
      navigate(BACK);
    } else {
      success(r.pending ? `The rule for ${domainId} was submitted for approval.` : `The rule for ${domainId} was saved.`, BACK, { record: false });
    }
  };

  const domainField = (
    <div className="form-section__full">
      <SelectField
        label="Domain"
        required
        value={domainId}
        onChange={(e) => setDomainId(e.target.value)}
        error={show('domain')}
        options={domains.map((d) => ({ value: d.id, label: d.constraint && d.id !== id ? `${d.name} — already has a rule` : d.name, disabled: Boolean(d.constraint) && d.id !== id }))}
        placeholder="Select a domain"
        disabled={isEdit}
      />
    </div>
  );
  const lengthFields = (
    <>
      <TextField label="Minimum length" required type="number" min="0" value={min} onChange={(e) => setMin(e.target.value)} error={show('min')} />
      <TextField label="Maximum length" required type="number" min="1" value={max} onChange={(e) => setMax(e.target.value)} error={show('max')} />
    </>
  );
  const breachNote = bad.length > 0 && (
    <div className="form-section__full">
      <Callout tone="warning">
        {bad.length} existing value{bad.length === 1 ? ' breaks' : 's break'} this rule. They’ll stay but can’t be edited until fixed.
        <ul className="breach-list">
          {bad.slice(0, 12).map((v) => (
            <li key={v.id}>
              {v.value} <span className="muted">({v.value.length})</span>
            </li>
          ))}
          {bad.length > 12 && <li>+ {bad.length - 12} more</li>}
        </ul>
      </Callout>
    </div>
  );

  return (
    <div className="dm-page">
      <PageHeader backTo={BACK} title={isEdit ? `Edit rule for ${id}` : 'New constraint'} actions={toggle} />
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
        {wide ? (
          <>
            <FormSection row={1} col={1} title="Rule">
              {domainField}
            </FormSection>
            <FormSection row={1} col={2} title="Length">
              {lengthFields}
              {breachNote}
            </FormSection>
          </>
        ) : (
          <FormSection title="Rule" description="One constraint per domain. Domains that already have one are disabled.">
            {domainField}
            {lengthFields}
            {breachNote}
          </FormSection>
        )}
      </FormLayout>
    </div>
  );
}
