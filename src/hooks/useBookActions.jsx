import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, Eye, Pencil, Power, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import { useToast } from '../components/Toast.jsx';
import { booksStore, referencesForBook } from '../data/tradingBooks.js';

export const BOOKS_BASE = '/configuration/trading-books'; // moved from Static Data on 20 Dec 2026

// Mock permission: only users with "Treasury Static Data Maintainer" see New, Edit, Deactivate and Delete.
export const CAN_MAINTAIN_BOOKS = true;
export const NO_PERMISSION = 'You need the “Treasury Static Data Maintainer” permission';

/**
 * Row/page actions for trading books: View, Edit, Deactivate, Delete. Deleting is blocked while a deal,
 * valuation run or limit uses the book ("Deactivate instead"). Render `dialogs` once.
 */
export default function useBookActions({ includeView = true, onDeleted, allowDelete = true } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [deactivating, setDeactivating] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const closeDeactivate = useCallback(() => setDeactivating(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);

  const activate = (b) => {
    booksStore.setStatus(b.id, 'Active');
    toast(`${b.id} activated`);
  };

  const itemsFor = (b) =>
    !CAN_MAINTAIN_BOOKS
      ? [includeView && { label: 'View', icon: Eye, onClick: () => navigate(`${BOOKS_BASE}/${b.id}`) }].filter(Boolean)
      : [
          includeView && { label: 'View', icon: Eye, onClick: () => navigate(`${BOOKS_BASE}/${b.id}`) },
          { label: 'Edit', icon: Pencil, onClick: () => navigate(`${BOOKS_BASE}/${b.id}/edit`) },
          b.status === 'Active'
            ? { label: 'Deactivate', icon: Power, onClick: () => setDeactivating(b) }
            : { label: 'Activate', icon: Power, onClick: () => activate(b) },
          allowDelete && { label: 'Recycle', icon: Trash2, danger: true, onClick: () => setDeleting(b) },
        ].filter(Boolean);

  const refs = deleting ? referencesForBook(deleting) : [];

  const dialogs = (
    <>
      <ConfirmDialog
        open={Boolean(deactivating)}
        tone="primary"
        title={deactivating ? `Deactivate ${deactivating.id}?` : ''}
        message={deactivating && `${deactivating.id} will be hidden from deal capture. All historical data and reporting are kept.`}
        confirmLabel="Deactivate"
        onCancel={closeDeactivate}
        onConfirm={() => {
          booksStore.setStatus(deactivating.id, 'Inactive');
          toast(`${deactivating.id} deactivated`);
          setDeactivating(null);
        }}
      />

      {refs.length > 0 ? (
        <Modal
          open
          onClose={closeDelete}
          size="md"
          icon={Ban}
          tone="danger"
          title={`Can’t recycle ${deleting.name}`}
          description={`${deleting.id} is still used by the records below. Deactivate it instead — it’s hidden from deal capture but keeps its history.`}
          actions={
            <>
              <Button variant="neutral" block={false} onClick={closeDelete}>
                Close
              </Button>
              {deleting.status === 'Active' && (
                <Button
                  block={false}
                  onClick={() => {
                    const b = deleting;
                    setDeleting(null);
                    setDeactivating(b);
                  }}
                >
                  <Power size={15} />
                  Deactivate instead
                </Button>
              )}
            </>
          }
        >
          <ul className="le-refs">
            {refs.map((r) => (
              <li key={r.label}>
                <span>{r.label}</span>
                <b>{r.count.toLocaleString('en-US')}</b>
              </li>
            ))}
          </ul>
        </Modal>
      ) : (
        <ConfirmDialog
          open={Boolean(deleting)}
          title="Recycle trading book?"
          message={deleting && `“${deleting.name}” (${deleting.id}) will be recycled. This can’t be undone.`}
          onCancel={closeDelete}
          onConfirm={() => {
            booksStore.remove(deleting.id);
            toast(`${deleting.id} recycled`);
            setDeleting(null);
            onDeleted?.(deleting);
          }}
        />
      )}
    </>
  );

  return { itemsFor, dialogs, askDeactivate: setDeactivating, askActivate: activate, askDelete: setDeleting };
}
