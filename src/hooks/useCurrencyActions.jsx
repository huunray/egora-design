import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightLeft, Ban, Eye, Pencil, Power, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import ReferenceList from '../components/ReferenceList.jsx';
import { useToast } from '../components/Toast.jsx';
import { SAMPLE_ENTITIES, currenciesStore, samplePositions } from '../data/currencies.js';
import { pairLabel, pairsFor, usePairs } from '../data/currencyPairs.js';

export const CURRENCY_BASE = '/static-data/currency/currency-definition';

const WAITING = 'A change is waiting for approval';

/**
 * Row/page actions for currencies. Deactivation (Active = No) goes to approval; recycling is
 * blocked while currency pairs, open positions or legal entities use the currency. Render `dialogs` once.
 */
export default function useCurrencyActions({ includeView = true, onDeleted, onViewPairs, allowDelete = true } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const pairs = usePairs();
  const [deactivating, setDeactivating] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const closeDeactivate = useCallback(() => setDeactivating(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);

  const itemsFor = (c) => {
    const pending = c.status === 'Pending approval';
    return [
      includeView && { label: 'View', icon: Eye, onClick: () => navigate(`${CURRENCY_BASE}/${c.id}`) },
      { label: 'Edit', icon: Pencil, disabled: pending, disabledReason: WAITING, onClick: () => navigate(`${CURRENCY_BASE}/${c.id}/edit`) },
      {
        label: 'View currency pairs',
        icon: ArrowRightLeft,
        onClick: () => (onViewPairs ? onViewPairs(c) : navigate(`/static-data/currency/pairs?ccy=${c.code}`)),
      },
      (c.status === 'Active' || pending) && { label: 'Deactivate', icon: Power, disabled: pending, disabledReason: WAITING, onClick: () => setDeactivating(c) },
      allowDelete && { label: 'Recycle', icon: Trash2, danger: true, onClick: () => setDeleting(c) },
    ].filter(Boolean);
  };

  const usedPairs = deleting ? pairsFor(pairs, deleting.code) : [];
  const blocked = deleting && usedPairs.length + deleting.usage.openPositions + deleting.usage.legalEntities > 0;

  const dialogs = (
    <>
      <ConfirmDialog
        open={Boolean(deactivating)}
        tone="primary"
        title={`Deactivate ${deactivating?.code}?`}
        message={
          deactivating &&
          `${deactivating.code} will be set to Active = No and hidden from pick-lists for new deals. Existing deals and positions keep it. A second user must approve this first.`
        }
        confirmLabel="Submit for approval"
        onCancel={closeDeactivate}
        onConfirm={() => {
          currenciesStore.submitDeactivate(deactivating.id);
          toast(`Deactivation of ${deactivating.code} submitted for approval`);
          setDeactivating(null);
        }}
      />

      {blocked ? (
        <Modal
          open
          onClose={closeDelete}
          size="md"
          icon={Ban}
          tone="danger"
          title={`${deleting.code} can’t be recycled`}
          description={`It’s still used by ${usedPairs.length} currency pairs, ${deleting.usage.openPositions} open positions and ${deleting.usage.legalEntities} legal entities. Deactivate it instead — it stays on existing records but can’t be picked for new ones.`}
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
              { label: 'Currency pairs', total: usedPairs.length, items: usedPairs.slice(0, 6).map(pairLabel), to: `/static-data/currency/pairs?ccy=${deleting.code}` },
              { label: 'Open positions', total: deleting.usage.openPositions, items: samplePositions(deleting.code, deleting.usage.openPositions) },
              { label: 'Legal entities', total: deleting.usage.legalEntities, items: SAMPLE_ENTITIES.slice(0, Math.min(deleting.usage.legalEntities, 5)) },
            ]}
          />
        </Modal>
      ) : (
        <ConfirmDialog
          open={Boolean(deleting)}
          title="Recycle currency?"
          message={deleting && `${deleting.code} (${deleting.name}) will be recycled. This can’t be undone.`}
          onCancel={closeDelete}
          onConfirm={() => {
            currenciesStore.remove(deleting.id);
            toast(`${deleting.code} recycled`);
            setDeleting(null);
            onDeleted?.(deleting);
          }}
        />
      )}
    </>
  );

  return { itemsFor, dialogs, askDeactivate: setDeactivating, askDelete: setDeleting };
}
