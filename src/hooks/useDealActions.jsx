import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Eye, Pencil, Power, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { DEALS_BASE, dealPath, refToSlug } from '../config/dealProducts.js';
import { deactivateBlock, dealsStore, deleteBlock, editBlock, liquidateBlock } from '../data/deals.js';

export const newDealPath = (query) => `${DEALS_BASE}/new?${new URLSearchParams(query)}`;
export const editDealPath = (ref, amend = false) => `${dealPath(ref)}/edit${amend ? '?amend=1' : ''}`;

/**
 * Row and page actions for a deal: View Details, Edit Deal, Duplicate Deal, Deactivate, Delete Deal (plus Liquidate
 * through `askLiquidate`). Each is disabled, with the reason, when the deal's status doesn't allow it. Render `dialogs` once.
 */
export default function useDealActions({ onDeleted } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [asking, setAsking] = useState(null); // { kind: 'deactivate' | 'delete' | 'liquidate', deal }
  const close = () => setAsking(null);

  const itemsFor = (d) => [
    { label: 'View Details', icon: Eye, onClick: () => navigate(dealPath(d.ref)) },
    { label: 'Edit Deal', icon: Pencil, disabled: Boolean(editBlock(d)), disabledReason: editBlock(d), onClick: () => navigate(editDealPath(d.ref)) },
    { label: 'Duplicate Deal', icon: Copy, onClick: () => navigate(newDealPath({ duplicate: refToSlug(d.ref) })) },
    { label: 'Deactivate', icon: Power, disabled: Boolean(deactivateBlock(d)), disabledReason: deactivateBlock(d), onClick: () => setAsking({ kind: 'deactivate', deal: d }) },
    { label: 'Delete Deal', icon: Trash2, danger: true, disabled: Boolean(deleteBlock(d)), disabledReason: deleteBlock(d), onClick: () => setAsking({ kind: 'delete', deal: d }) },
  ];

  const confirm = () => {
    const { kind, deal } = asking;
    if (kind === 'deactivate') {
      dealsStore.deactivate(deal.ref);
      toast(`${deal.ref} deactivated`);
    }
    if (kind === 'liquidate') {
      dealsStore.liquidate(deal.ref);
      toast(`${deal.ref} liquidated`);
    }
    if (kind === 'delete') {
      dealsStore.remove(deal.ref);
      toast(`${deal.ref} deleted`);
      onDeleted?.(deal);
    }
    close();
  };

  const COPY = {
    deactivate: { title: 'Deactivate', message: 'It will be marked Inactive and can no longer be edited.', label: 'Deactivate', tone: 'primary' },
    liquidate: { title: 'Liquidate', message: 'Its balance will be paid out and it will be marked Liquidated. This can’t be undone.', label: 'Liquidate', tone: 'danger' },
    delete: { title: 'Delete', message: 'It will be removed from My Deals and the workflow. This can’t be undone.', label: 'Delete Deal', tone: 'danger' },
  };
  const c = asking && COPY[asking.kind];

  const dialogs = (
    <ConfirmDialog
      open={Boolean(asking)}
      tone={c?.tone}
      title={c && `${c.title} ${asking.deal.ref}?`}
      message={c?.message}
      confirmLabel={c?.label}
      onCancel={close}
      onConfirm={confirm}
    />
  );

  return {
    itemsFor,
    dialogs,
    askDeactivate: (deal) => setAsking({ kind: 'deactivate', deal }),
    askDelete: (deal) => setAsking({ kind: 'delete', deal }),
    askLiquidate: (deal) => setAsking({ kind: 'liquidate', deal }),
    blocks: (d) => ({ edit: editBlock(d), deactivate: deactivateBlock(d), delete: deleteBlock(d), liquidate: liquidateBlock(d) }),
  };
}
