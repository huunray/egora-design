import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Eye, Power } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { DEALS_BASE, dealPath, refToSlug } from '../config/dealProducts.js';
import { amendBlock, deactivateBlock, dealsStore, deleteBlock, duplicateBlock, editBlock, liquidateBlock, reverseBlock } from '../data/deals.js';

export const newDealPath = (query) => `${DEALS_BASE}/new?${new URLSearchParams(query)}`;
export const editDealPath = (ref, amend = false) => `${dealPath(ref)}/edit${amend ? '?amend=1' : ''}`;

/**
 * Row actions for a deal: View Details, Duplicate Deal, Deactivate. Each is disabled, with the reason, when the
 * deal doesn't allow it. The deal page also asks through `askCancel`, `askLiquidate`, `askReverse` and `askDelete`.
 * Render `dialogs` once.
 */
export default function useDealActions({ onDeleted } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [asking, setAsking] = useState(null); // { kind: 'deactivate' | 'cancel' | 'delete' | 'liquidate' | 'reverse', deal }
  const close = () => setAsking(null);

  const itemsFor = (d) => [
    { label: 'View Details', icon: Eye, onClick: () => navigate(dealPath(d.ref)) },
    { label: 'Duplicate Deal', icon: Copy, disabled: Boolean(duplicateBlock(d)), disabledReason: duplicateBlock(d), onClick: () => navigate(newDealPath({ duplicate: refToSlug(d.ref) })) },
    { label: 'Deactivate', icon: Power, disabled: Boolean(deactivateBlock(d)), disabledReason: deactivateBlock(d), onClick: () => setAsking({ kind: 'deactivate', deal: d }) },
  ];

  const confirm = () => {
    const { kind, deal } = asking;
    if (kind === 'deactivate' || kind === 'cancel') {
      dealsStore.deactivate(deal.ref);
      toast(`${deal.ref} ${kind === 'cancel' ? 'cancelled' : 'deactivated'}`);
    }
    if (kind === 'liquidate') {
      dealsStore.liquidate(deal.ref);
      toast(`${deal.ref} liquidated`);
    }
    if (kind === 'reverse') {
      dealsStore.reverse(deal.ref);
      toast(`${deal.ref} reversed`);
    }
    if (kind === 'delete') {
      dealsStore.remove(deal.ref);
      toast(`${deal.ref} deleted`);
      onDeleted?.(deal);
    }
    close();
  };

  const reverseMessage = asking?.deal?.status === 'Liquidated' ? 'Its last liquidation is reversed and it becomes Activated again.' : 'It will be deactivated as Reversed.';
  const COPY = {
    deactivate: { title: 'Deactivate', message: 'It will be marked Inactive and can no longer be edited.', label: 'Deactivate', tone: 'primary' },
    cancel: { title: 'Cancel', message: 'It will be cancelled and marked Inactive. This can’t be undone.', label: 'Cancel Deal', tone: 'danger' },
    liquidate: { title: 'Full Liquidation', message: 'Its whole balance will be liquidated and it will be marked Liquidated. This can’t be undone.', label: 'Liquidate in Full', tone: 'danger' },
    reverse: { title: 'Reverse', message: `${reverseMessage} This can’t be undone.`, label: 'Reverse Deal', tone: 'danger' },
    delete: { title: 'Delete', message: 'It will be removed from Deals and the workflow. This can’t be undone.', label: 'Delete Deal', tone: 'danger' },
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
    askCancel: (deal) => setAsking({ kind: 'cancel', deal }),
    askDelete: (deal) => setAsking({ kind: 'delete', deal }),
    askLiquidate: (deal) => setAsking({ kind: 'liquidate', deal }),
    askReverse: (deal) => setAsking({ kind: 'reverse', deal }),
    blocks: (d) => ({ edit: editBlock(d), amend: amendBlock(d), duplicate: duplicateBlock(d), deactivate: deactivateBlock(d), delete: deleteBlock(d), liquidate: liquidateBlock(d), reverse: reverseBlock(d) }),
  };
}
