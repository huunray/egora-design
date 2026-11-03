import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, Eye, Pencil, Power, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import ReferenceList from '../components/ReferenceList.jsx';
import { useToast } from '../components/Toast.jsx';
import { countriesStore, referencesFor } from '../data/countries.js';
import { LE_BASE } from './useEntityActions.jsx';
import { formatDay, todayIso } from '../utils/format.js';

export const COUNTRY_BASE = '/static-data/countries/country-configuration';

const WAITING = 'A change is waiting for approval';

/**
 * Row/page actions for countries. Deactivation goes to approval; recycling is blocked while the
 * country is still referenced (with "Deactivate instead"). Render `dialogs` once.
 */
export default function useCountryActions({ includeView = true, onDeleted, allowDelete = true } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [deactivating, setDeactivating] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const closeDeactivate = useCallback(() => setDeactivating(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);

  const itemsFor = (c) => {
    const pending = c.status === 'Pending approval';
    return [
      includeView && { label: 'View', icon: Eye, onClick: () => navigate(`${COUNTRY_BASE}/${c.id}`) },
      { label: 'Edit', icon: Pencil, disabled: pending, disabledReason: WAITING, onClick: () => navigate(`${COUNTRY_BASE}/${c.id}/edit`) },
      (c.status === 'Active' || pending) && {
        label: 'Deactivate',
        icon: Power,
        disabled: pending,
        disabledReason: WAITING,
        onClick: () => setDeactivating(c),
      },
      allowDelete && { label: 'Recycle', icon: Trash2, danger: true, onClick: () => setDeleting(c) },
    ].filter(Boolean);
  };

  const referenced = deleting && deleting.usage.legalEntities + deleting.usage.accounts > 0;
  const refs = deleting ? referencesFor(deleting) : null;

  const dialogs = (
    <>
      <ConfirmDialog
        open={Boolean(deactivating)}
        tone="primary"
        title={`Deactivate ${deactivating?.name}?`}
        message={
          deactivating &&
          `Effective To will be set to ${formatDay(todayIso())} and ${deactivating.name} will be hidden from pick-lists. Existing records keep it. A second user must approve this first.`
        }
        confirmLabel="Submit for approval"
        onCancel={closeDeactivate}
        onConfirm={() => {
          countriesStore.submitDeactivate(deactivating.id, todayIso());
          toast(`Deactivation of “${deactivating.name}” submitted for approval`);
          setDeactivating(null);
        }}
      />

      {referenced ? (
        <Modal
          open
          onClose={closeDelete}
          size="md"
          icon={Ban}
          tone="danger"
          title={`${deleting.name} can’t be recycled`}
          description={`It’s still used by ${deleting.usage.legalEntities} legal entities and ${deleting.usage.accounts} accounts. Deactivate it instead — it’s hidden from pick-lists but stays on historical records.`}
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
          <ReferenceList
            groups={[
              { label: 'Legal entities', total: deleting.usage.legalEntities, items: refs.legalEntities, to: LE_BASE },
              { label: 'Accounts', total: deleting.usage.accounts, items: refs.accounts, to: '/static-data/account/accounts' },
            ]}
          />
        </Modal>
      ) : (
        <ConfirmDialog
          open={Boolean(deleting)}
          title="Recycle country?"
          message={deleting && `“${deleting.name}” (${deleting.iso2}) will be recycled. This can’t be undone.`}
          onCancel={closeDelete}
          onConfirm={() => {
            countriesStore.remove(deleting.id);
            toast(`“${deleting.name}” recycled`);
            setDeleting(null);
            onDeleted?.(deleting);
          }}
        />
      )}
    </>
  );

  return { itemsFor, dialogs, askDeactivate: setDeactivating, askDelete: setDeleting };
}
