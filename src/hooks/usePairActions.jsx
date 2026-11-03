import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Pencil, Power, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { pairLabel, pairsStore } from '../data/currencyPairs.js';

export const PAIRS_BASE = '/static-data/currency/pairs';

const WAITING = 'A change is waiting for approval';

// Currency pair actions: View, Edit, Deactivate, Recycle (with the shared confirm and approval flow).
// allowDelete=false keeps Recycle out of the menu (the page offers it elsewhere through `askDelete`).
export default function usePairActions({ includeView = true, onDeleted, allowDelete = true } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [deactivating, setDeactivating] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const closeDeactivate = useCallback(() => setDeactivating(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);

  const itemsFor = (p) => {
    const pending = p.status === 'Pending approval';
    return [
      includeView && { label: 'View', icon: Eye, onClick: () => navigate(`${PAIRS_BASE}/${p.id}`) },
      { label: 'Edit', icon: Pencil, disabled: pending, disabledReason: WAITING, onClick: () => navigate(`${PAIRS_BASE}/${p.id}/edit`) },
      (p.status === 'Active' || pending) && { label: 'Deactivate', icon: Power, disabled: pending, disabledReason: WAITING, onClick: () => setDeactivating(p) },
      allowDelete && { label: 'Recycle', icon: Trash2, danger: true, onClick: () => setDeleting(p) },
    ].filter(Boolean);
  };

  const dialogs = (
    <>
      <ConfirmDialog
        open={Boolean(deactivating)}
        tone="primary"
        title={`Deactivate ${deactivating ? pairLabel(deactivating) : ''}?`}
        message={deactivating && `${pairLabel(deactivating)} will be hidden from pick-lists for new deals. Existing deals keep it. A second user must approve this first.`}
        confirmLabel="Submit for approval"
        onCancel={closeDeactivate}
        onConfirm={() => {
          pairsStore.submitDeactivate(deactivating.id);
          toast(`Deactivation of ${pairLabel(deactivating)} submitted for approval`);
          setDeactivating(null);
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Recycle currency pair?"
        message={deleting && `${pairLabel(deleting)} will be recycled. This can’t be undone.`}
        onCancel={closeDelete}
        onConfirm={() => {
          pairsStore.remove(deleting.id);
          toast(`${pairLabel(deleting)} recycled`);
          setDeleting(null);
          onDeleted?.(deleting);
        }}
      />
    </>
  );

  return { itemsFor, dialogs, askDeactivate: setDeactivating, askDelete: setDeleting };
}
