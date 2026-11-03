import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import Button from '../components/Button.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import { useToast } from '../components/Toast.jsx';
import { CAN_MODIFY_AUTHORITIES, NO_MODIFY, ROLES_BASE } from '../data/adminAccess.js';
import { stage, useStaged } from '../data/adminStaging.js';
import { commentError, roleNameError, useSystemRoles } from '../data/systemRoles.js';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { stagedRoleNames } from '../hooks/useSystemRoleActions.jsx';
import './CountryPages.css';
import './RolePages.css';

const BLANK = { name: '', comment: '' };

/**
 * Create System Role: Name + Comment only. Save stages the new role (Assign = No); its authorities are
 * configured once it's saved. Nothing takes effect until "Save all for approval" in the staged bar.
 * onCancel: the form is shown in place (from a role's "+"), and back / Cancel return there.
 */
export default function SystemRoleFormPage({ onCancel }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { wide, toggle } = useWideLayout();
  useStaged();
  useSystemRoles();
  const [values, setValues] = useState(BLANK);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const errors = {
    name: roleNameError(values.name, { otherNames: stagedRoleNames() }),
    comment: commentError(values.comment),
  };
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const change = (f) => (e) => setValues((s) => ({ ...s, [f]: e.target.value }));
  const blur = (f) => () => setTouched((t) => ({ ...t, [f]: true }));
  const dirty = values.name !== BLANK.name || values.comment !== BLANK.comment;

  const save = () => {
    setSubmitted(true);
    if (errors.name || errors.comment) return false;
    const name = values.name.trim();
    stage({ kind: 'role', action: 'create', data: { name, comment: values.comment.trim(), assign: false } });
    toast(`“${name}” staged — save all to submit it for approval`);
    navigate(ROLES_BASE);
    return true;
  };

  const { leave, dialog } = useUnsavedChanges(dirty, {
    onSave: save,
    saveLabel: 'Save',
    title: 'Discard changes?',
    description: 'This new role hasn’t been staged yet. Save it, or discard it and leave.',
  });

  if (!CAN_MODIFY_AUTHORITIES) {
    return (
      <div className="country-page role-page">
        <PageHeader backTo={ROLES_BASE} title="Create System Role" />
        <Panel>
          <EmptyState icon={Lock} title="Read-only" description={NO_MODIFY} />
        </Panel>
      </div>
    );
  }

  const onSubmit = (e) => {
    e.preventDefault();
    save();
  };

  const nameField = (
    <TextField
      label="Name"
      required
      value={values.name}
      maxLength={50}
      onChange={change('name')}
      onBlur={blur('name')}
      error={errorFor('name')}
      placeholder="e.g. Senior Dealer"
    />
  );
  const commentField = (
    <div className="form-section__full">
      <TextAreaField
        label="Comment"
        rows={3}
        value={values.comment}
        maxLength={255}
        onChange={change('comment')}
        onBlur={blur('comment')}
        error={errorFor('comment')}
        placeholder="What this role is for"
      />
      <p className="role-counter">{values.comment.length}/255</p>
    </div>
  );

  return (
    <div className="country-page role-page">
      <PageHeader backTo={ROLES_BASE} onBack={onCancel} title="Create System Role" actions={toggle} />
      <AdminStagedBar />

      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => (onCancel ? onCancel() : leave(ROLES_BASE))}>
              Cancel
            </Button>
            <Button type="button" variant="neutral" block={false} disabled title="Available when editing an existing role">
              Save as New
            </Button>
            <Button type="submit" block={false}>
              Save
            </Button>
          </>
        }
      >
        {wide ? (
          <>
            <FormSection row={1} col={1} title="Role Information">
              <div className="form-section__full">{nameField}</div>
            </FormSection>
            <FormSection row={1} col={2} title="Comment">
              {commentField}
            </FormSection>
          </>
        ) : (
          <FormSection title="Role Information" fold={false}>
            {nameField}
            {commentField}
          </FormSection>
        )}
      </FormLayout>
      {dialog}
    </div>
  );
}
