import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, Pencil, Power, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import { useToast } from '../components/Toast.jsx';
import { accountsStore } from '../data/accounts.js';

export const ACCOUNTS_BASE = '/static-data/account/accounts';
const WAITING = 'A change is waiting for approval';

// A confirmation that needs a typed reason before it can go ahead
function ReasonModal({ title, description, confirmLabel, danger = false, onCancel, onConfirm }) {
  const [reason, setReason] = useState('');
  return (
    <Modal
      open
      onClose={onCancel}
      icon={danger ? AlertTriangle : Power}
      tone={danger ? 'danger' : 'warning'}
      title={title}
      description={description}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} block={false} disabled={!reason.trim()} onClick={() => onConfirm(reason.trim())}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <TextAreaField label="Reason" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={danger ? 'Why are you recycling this account?' : 'Why are you deactivating this account?'} />
    </Modal>
  );
}

/**
 * Row/page actions for account definitions: View, Edit, Deactivate, Delete. Render `dialogs` once.
 * withReason: Deactivate and Delete ask for a reason first. allowDelete=false keeps Delete out of the menu
 * (the page offers it elsewhere through `askDelete`).
 */
export default function useAccountActions({ includeView = true, onDeleted, withReason = false, allowDelete = true } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [deactivating, setDeactivating] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const closeDeactivate = useCallback(() => setDeactivating(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);

  const itemsFor = (a) => {
    const pending = a.status === 'Pending approval';
    return [
      includeView && { label: 'View', icon: Eye, onClick: () => navigate(`${ACCOUNTS_BASE}/${a.id}`) },
      { label: 'Edit', icon: Pencil, disabled: pending, disabledReason: WAITING, onClick: () => navigate(`${ACCOUNTS_BASE}/${a.id}/edit`) },
      a.status !== 'Inactive' && { label: 'Deactivate', icon: Power, disabled: pending, disabledReason: WAITING, onClick: () => setDeactivating(a) },
      allowDelete && { label: 'Recycle', icon: Trash2, danger: true, onClick: () => setDeleting(a) },
    ].filter(Boolean);
  };

  const doDeactivate = (reason) => {
    accountsStore.submitDeactivate(deactivating.id, {}, reason);
    toast(`Deactivation of ${deactivating.accountId} submitted for approval`);
    setDeactivating(null);
  };
  const doDelete = () => {
    accountsStore.remove(deleting.id);
    toast(`${deleting.accountId} recycled`);
    const gone = deleting;
    setDeleting(null);
    onDeleted?.(gone);
  };

  const dialogs = withReason ? (
    <>
      {deactivating && (
        <ReasonModal
          key={`d-${deactivating.id}`}
          title={`Deactivate ${deactivating.number}?`}
          description="It will no longer be offered for new postings. Existing records keep it. A second user must approve this first."
          confirmLabel="Submit for approval"
          onCancel={closeDeactivate}
          onConfirm={doDeactivate}
        />
      )}
      {deleting && (
        <ReasonModal
          key={`x-${deleting.id}`}
          danger
          title="Recycle account?"
          description={`“${deleting.name}” (${deleting.number}) will be recycled. This can’t be undone.`}
          confirmLabel="Recycle account"
          onCancel={closeDelete}
          onConfirm={doDelete}
        />
      )}
    </>
  ) : (
    <>
      <ConfirmDialog
        open={Boolean(deactivating)}
        tone="primary"
        title={`Deactivate ${deactivating?.accountId}?`}
        message="It will no longer be offered for new postings. Existing records keep it. A second user must approve this first."
        confirmLabel="Submit for approval"
        onCancel={closeDeactivate}
        onConfirm={() => doDeactivate()}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Recycle account?"
        message={deleting && `“${deleting.name}” (${deleting.accountId}) will be recycled. This can’t be undone.`}
        onCancel={closeDelete}
        onConfirm={doDelete}
      />
    </>
  );

  return { itemsFor, dialogs, askDeactivate: setDeactivating, askDelete: setDeleting };
}
