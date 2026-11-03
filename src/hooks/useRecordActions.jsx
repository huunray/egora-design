import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, Eye, Pencil, Power, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import ReferenceList from '../components/ReferenceList.jsx';
import { useToast } from '../components/Toast.jsx';

const WAITING = 'A change is waiting for approval';

/**
 * Standard View / Edit / Deactivate / Delete actions for a record in an approval store.
 * - Deactivation is submitted for approval (`deactivateValues(r)` are applied when approved).
 * - `blockersOf(r)` → { description, groups } blocks deleting and offers "Deactivate instead".
 * Returns `itemsFor(record)` for a Menu and `dialogs` to render once.
 */
export default function useRecordActions({
  store,
  base,
  nameOf,
  subject,
  includeView = true,
  onDeleted,
  deactivateMessage = (r) => `${nameOf(r)} will be deactivated and hidden from pick-lists. A second user must approve this first.`,
  deactivateValues = () => ({}),
  blockersOf = () => null,
  extraItems = () => [],
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [deactivating, setDeactivating] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const closeDeactivate = useCallback(() => setDeactivating(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);

  const itemsFor = (r) => {
    const pending = r.status === 'Pending approval';
    return [
      includeView && { label: 'View', icon: Eye, onClick: () => navigate(`${base}/${r.id}`) },
      { label: 'Edit', icon: Pencil, disabled: pending, disabledReason: WAITING, onClick: () => navigate(`${base}/${r.id}/edit`) },
      ...extraItems(r),
      (r.status === 'Active' || pending) && { label: 'Deactivate', icon: Power, disabled: pending, disabledReason: WAITING, onClick: () => setDeactivating(r) },
      { label: 'Recycle', icon: Trash2, danger: true, onClick: () => setDeleting(r) },
    ].filter(Boolean);
  };

  const blockers = deleting && blockersOf(deleting);

  const dialogs = (
    <>
      <ConfirmDialog
        open={Boolean(deactivating)}
        tone="primary"
        title={deactivating ? `Deactivate ${nameOf(deactivating)}?` : ''}
        message={deactivating && deactivateMessage(deactivating)}
        confirmLabel="Submit for approval"
        onCancel={closeDeactivate}
        onConfirm={() => {
          store.submitDeactivate(deactivating.id, deactivateValues(deactivating));
          toast(`Deactivation of ${nameOf(deactivating)} submitted for approval`);
          setDeactivating(null);
        }}
      />

      {blockers ? (
        <Modal
          open
          onClose={closeDelete}
          size="md"
          icon={Ban}
          tone="danger"
          title={`${nameOf(deleting)} can’t be recycled`}
          description={blockers.description}
          actions={
            <>
              <Button variant="neutral" block={false} onClick={closeDelete}>
                Close
              </Button>
              {deleting.status === 'Active' && (
                <Button
                  block={false}
                  onClick={() => {
                    setDeleting(null);
                    setDeactivating(deleting);
                  }}
                >
                  <Power size={15} />
                  Deactivate instead
                </Button>
              )}
            </>
          }
        >
          <ReferenceList groups={blockers.groups} />
        </Modal>
      ) : (
        <ConfirmDialog
          open={Boolean(deleting)}
          title={`Recycle ${subject}?`}
          message={deleting && `${nameOf(deleting)} will be recycled. This can’t be undone.`}
          onCancel={closeDelete}
          onConfirm={() => {
            store.remove(deleting.id);
            toast(`${nameOf(deleting)} recycled`);
            setDeleting(null);
            onDeleted?.(deleting);
          }}
        />
      )}
    </>
  );

  return { itemsFor, dialogs };
}
