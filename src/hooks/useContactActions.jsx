import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Eye, Pencil, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { findEntity } from '../data/legalEntities.js';
import { contactName, removeContact } from '../data/contacts.js';
import { CAN_MANAGE_ENTITIES, NO_PERMISSION } from './useEntityActions.jsx';

export const CONTACT_BASE = '/static-data/legal-entity/contact';

// Query parameters: from=<entityId> (opened from a legal entity), copy=<contactId> (Save As New), back=view (edit opened from the contact's page)
export const contactPath = (id, { from, edit } = {}) => `${CONTACT_BASE}/${id}${edit ? '/edit' : ''}${from ? `?from=${from}` : ''}`;
export const newContactPath = ({ from, copy } = {}) => {
  const q = new URLSearchParams();
  if (from) q.set('from', from);
  if (copy) q.set('copy', copy);
  const s = q.toString();
  return `${CONTACT_BASE}/new${s ? `?${s}` : ''}`;
};

/** Row/page actions for contacts: View Contact, Edit Contact, Save As New, Delete Contact. Render `dialogs` once. */
export default function useContactActions({ from, includeView = true, onDeleted } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [deleting, setDeleting] = useState(null);
  const locked = !CAN_MANAGE_ENTITIES;

  const itemsFor = (c, { backToView = false } = {}) =>
    [
      includeView && { label: 'View Contact', icon: Eye, onClick: () => navigate(contactPath(c.id, { from })) },
      {
        label: 'Edit Contact',
        icon: Pencil,
        disabled: locked,
        disabledReason: NO_PERMISSION,
        onClick: () => navigate(`${contactPath(c.id, { from, edit: true })}${backToView ? `${from ? '&' : '?'}back=view` : ''}`),
      },
      { label: 'Save As New', icon: Copy, disabled: locked, disabledReason: NO_PERMISSION, onClick: () => navigate(newContactPath({ from, copy: c.id })) },
      { label: 'Recycle Contact', icon: Trash2, danger: true, disabled: locked, disabledReason: NO_PERMISSION, onClick: () => setDeleting(c) },
    ].filter(Boolean);

  const dialogs = (
    <ConfirmDialog
      open={Boolean(deleting)}
      title="Recycle contact?"
      message={deleting && `${deleting.id} (${contactName(deleting)}) will be recycled and removed from ${findEntity(deleting.entityId)?.shortName ?? 'the legal entity'}. This can’t be undone, and the removal stays in the entity’s activity.`}
      onCancel={() => setDeleting(null)}
      onConfirm={() => {
        const rec = deleting;
        removeContact(rec.id);
        toast(`${rec.id} recycled`);
        setDeleting(null);
        onDeleted?.(rec);
      }}
    />
  );

  return { itemsFor, dialogs };
}
