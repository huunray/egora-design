import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { findEntity } from '../data/legalEntities.js';
import { removeAttribute } from '../data/additionalInfo.js';
import { CAN_MANAGE_ENTITIES, NO_PERMISSION } from './useEntityActions.jsx';

export const AI_BASE = '/static-data/legal-entity/additional-information';

// `from` keeps the legal entity the user came from, so every page can send them back to its section
export const aiPath = (id, { from, edit } = {}) => `${AI_BASE}/${id}${edit ? '/edit' : ''}${from ? `?from=${from}` : ''}`;

/**
 * Row/page actions for Additional Information records: View Details, Edit, Delete.
 * There is no approval step. Render `dialogs` once.
 */
export default function useAdditionalInfoActions({ from, includeView = true, onDeleted } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [deleting, setDeleting] = useState(null);
  const locked = !CAN_MANAGE_ENTITIES;

  const itemsFor = (r) =>
    [
      includeView && { label: 'View Details', icon: Eye, onClick: () => navigate(aiPath(r.id, { from })) },
      { label: 'Edit', icon: Pencil, disabled: locked, disabledReason: NO_PERMISSION, onClick: () => navigate(aiPath(r.id, { from, edit: true })) },
      { label: 'Recycle', icon: Trash2, danger: true, disabled: locked, disabledReason: NO_PERMISSION, onClick: () => setDeleting(r) },
    ].filter(Boolean);

  const dialogs = (
    <ConfirmDialog
      open={Boolean(deleting)}
      title="Recycle additional information?"
      message={deleting && `${deleting.id} (${deleting.attributeType} ${deleting.attributeValue}) will be removed from ${findEntity(deleting.entityId)?.shortName ?? 'the legal entity'}. This can’t be undone, and the removal stays in the entity’s activity.`}
      onCancel={() => setDeleting(null)}
      onConfirm={() => {
        const rec = deleting;
        removeAttribute(rec.id);
        toast(`${rec.id} recycled`);
        setDeleting(null);
        onDeleted?.(rec);
      }}
    />
  );

  return { itemsFor, dialogs };
}
