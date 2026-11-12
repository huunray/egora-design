import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, Pencil, Power, RotateCcw, Trash2 } from 'lucide-react';
import ConfirmDialog from './ConfirmDialog.jsx';
import DetailSection from './DetailSection.jsx';
import StatusPill from './StatusPill.jsx';
import { useToast } from './Toast.jsx';
import { bpBlocked, bpItemPath, bpUsage, deactivateBpItem, deleteBpItem, reactivateBpItem } from '../data/bpLibrary.js';
import { formatDateTime } from '../utils/format.js';

/*
 * Shared pieces of the Business Process library pages: row / header actions (View · Edit · Deactivate or
 * Reactivate · Delete, with the guards of spec §3.6), a small read-only table, the "Used in" card and the
 * "Record information" card.
 */

export function useBpActions(kind, { onDeleted } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [ask, setAsk] = useState(null); // { type: 'deactivate' | 'reactivate' | 'delete', item }
  const close = () => setAsk(null);

  const guard = (item, action, then) => {
    const why = bpBlocked(kind, item, action);
    if (why) return toast(why, { tone: 'warning' });
    then();
  };
  const askDeactivate = (item) => guard(item, 'deactivate', () => setAsk({ type: 'deactivate', item }));
  const askReactivate = (item) => (item.pending ? toast('A change is waiting for approval', { tone: 'warning' }) : setAsk({ type: 'reactivate', item }));
  const askDelete = (item) => guard(item, 'delete', () => setAsk({ type: 'delete', item }));
  const edit = (item) => guard(item, 'edit', () => navigate(`${bpItemPath(kind, item.id)}?edit=1`));

  const itemsFor = (item, { includeView = true } = {}) => {
    if (kind === 'aiAgent') return [{ label: 'View', icon: Eye, onClick: () => navigate(bpItemPath(kind, item.id)) }];
    return [
      includeView && { label: 'View', icon: Eye, onClick: () => navigate(bpItemPath(kind, item.id)) },
      { label: 'Edit', icon: Pencil, onClick: () => edit(item) },
      item.status === 'Deactivated' ? { label: 'Reactivate', icon: RotateCcw, onClick: () => askReactivate(item) } : { label: 'Deactivate', icon: Power, onClick: () => askDeactivate(item) },
      { label: 'Delete', icon: Trash2, danger: true, onClick: () => askDelete(item) },
    ].filter(Boolean);
  };

  const it = ask?.item;
  const dialogs = (
    <>
      <ConfirmDialog
        open={ask?.type === 'deactivate' || ask?.type === 'reactivate'}
        tone="primary"
        title={ask ? `${ask.type === 'deactivate' ? 'Deactivate' : 'Reactivate'} ${it.name}?` : ''}
        message={ask && (ask.type === 'deactivate' ? `${it.name} will be switched off and kept for history. A second person must approve this first.` : `${it.name} will be in use again. A second person must approve this first.`)}
        confirmLabel="Submit for approval"
        onCancel={close}
        onConfirm={() => {
          (ask.type === 'deactivate' ? deactivateBpItem : reactivateBpItem)(kind, it.id);
          toast(`${ask.type === 'deactivate' ? 'Deactivation' : 'Reactivation'} of ${it.name} submitted for approval`);
          close();
        }}
      />
      <ConfirmDialog
        open={ask?.type === 'delete'}
        title={ask ? `Delete ${it.name}?` : ''}
        message={ask && `${it.name} will be removed. This can’t be undone.`}
        confirmLabel="Delete"
        onCancel={close}
        onConfirm={() => {
          deleteBpItem(kind, it.id);
          toast(`${it.name} deleted`);
          close();
          onDeleted?.(it);
        }}
      />
    </>
  );

  return { itemsFor, dialogs, askDeactivate, askReactivate, askDelete, edit };
}

/** A small read-only table for a view page. columns: [{ key, label, render?(row) }] */
export function BpTable({ columns, rows, empty = 'Nothing here yet.' }) {
  if (!rows.length) return <p className="bp-empty">{empty}</p>;
  return (
    <div className="bp-table-wrap">
      <table className="bp-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i}>
              {columns.map((c) => (
                <td key={c.key}>{c.render ? c.render(r, i) : (r[c.key] ?? '—')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Where the item is used: workflows and other library items. */
export function UsedInCard({ kind, item }) {
  const rows = bpUsage(kind, item.id);
  return (
    <DetailSection title={`Used in (${rows.length})`}>
      <BpTable
        empty="Not used anywhere yet."
        columns={[
          { key: 'kind', label: 'Kind' },
          {
            key: 'name',
            label: 'Name',
            render: (r) =>
              r.to ? (
                <Link className="cell-link" to={r.to}>
                  {r.name}
                </Link>
              ) : (
                r.name
              ),
          },
          { key: 'published', label: 'Status', render: (r) => (r.kind === 'Workflow' ? <StatusPill status={r.published ? 'Published' : 'Draft'} /> : '—') },
        ]}
        rows={rows}
      />
    </DetailSection>
  );
}

export function RecordInfoCard({ item }) {
  return (
    <DetailSection
      title="Record information"
      fields={[
        ['Created by', item.createdBy ?? '—'],
        ['Created', item.createdAt ? formatDateTime(item.createdAt) : '—'],
        ['Last updated', item.updatedAt ? `${formatDateTime(item.updatedAt)}${item.updatedBy ? ` · ${item.updatedBy}` : ''}` : '—'],
        ['Version', `v${item.version}`],
      ]}
    />
  );
}

export const Chips = ({ items }) =>
  items?.length ? (
    <span className="bp-chips">
      {items.map((t) => (
        <span key={t} className="bp-chip">
          {t}
        </span>
      ))}
    </span>
  ) : (
    '—'
  );
