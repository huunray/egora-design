import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CircleCheck, Copy, Eye, History, KeyRound, ListTree, Lock, MoreVertical, Pencil, Plus, Power } from 'lucide-react';
import FactCards from '../components/FactCard.jsx';
import GroupSection from '../components/GroupSection.jsx';
import PageHeader from '../components/PageHeader.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import Drawer from '../components/Drawer.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import TextField from '../components/TextField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import { useToast } from '../components/Toast.jsx';
import { domainNameError, domainStore, domainTitle, metadataError, useDomainState, valueError } from '../data/domains.js';
import { formatDateTime } from '../utils/format.js';
import './DomainPages.css';

/*
 * Static Data › Domain Data, matching the Optimus Code List flow (Administration › Code List):
 * - a table of domains (code list types): Name, Description, the random Key the system makes, Last Modified;
 * - each row's menu: Edit Domain, View Items, Add Item. View Items opens the domain's own page (not a pop-up, so
 *   adding or editing an item is the only dialog on screen);
 * - an item has a Value, a Display text, a Description and Metadata (key/value pairs, e.g. FX → SPOT: FX Spot).
 * Egora adds Activate (3 Dec 2026 review): a new item is Inactive until it is activated; domains and items are
 * deactivated, not deleted. Activating or deactivating needs a reason and goes through workflow approval: the request
 * waits in Audit until another user approves it (maker-checker); until then the item keeps its status.
 * Items are added and edited in a slide-in panel; clicking an item opens its details panel (as in the 5 Dec prototype).
 */
const STATUSES = ['Active', 'Inactive'];
const LOCKED = 'System value · can’t be edited';
export const DOMAINS_BASE = '/static-data/domain-manager/domains-values';

// a pending activate / deactivate request (workflow approval) on an item or a domain
const PENDING_REASON = 'Waiting for approval';
function StatusCell({ status, pendingTo }) {
  return (
    <span className="dm-status">
      <StatusPill status={status} />
      {pendingTo && <small className="dm-status__pending">{pendingTo === 'Active' ? 'Activation' : 'Deactivation'} pending approval</small>}
    </span>
  );
}
const activeCount = (d) => d.values.filter((v) => v.status === 'Active').length;
const matchesItem = (v, needle) =>
  v.value.toLowerCase().includes(needle) || (v.name ?? '').toLowerCase().includes(needle) || (v.metadata ?? []).some((m) => `${m.key} ${m.value}`.toLowerCase().includes(needle));

// metadata in a cell: a count ("5 pairs"), as in the 5 Dec prototype; the pairs show on hover and in the item's details
function MetadataCell({ list = [] }) {
  if (!list.length) return <span className="muted">—</span>;
  return (
    <span className="dm-pairs" title={list.map((m) => `${m.key}: ${m.value}`).join('\n')}>
      {list.length} {list.length === 1 ? 'pair' : 'pairs'}
    </span>
  );
}

// `only`: just that one domain, as a module's own page for a domain it keeps (Configuration › Limits › Limit Types),
// titled `title` and with no way back to Domain Data. Domains with a `home` are left out of Domain Data's list.
export default function DomainsValuesPage({ only = null, title = null }) {
  const toast = useToast();
  const navigate = useNavigate();
  const { domainId: routeId } = useParams();
  const domainId = only ?? routeId;
  const [params] = useSearchParams();
  const { domains: all, history } = useDomainState();
  // domainName was the old registry list; domains are created from this page now
  const domains = useMemo(() => all.filter((d) => d.id !== 'domainName' && (only ? d.id === only : !d.home)), [all, only]);

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState(ALL);
  const [itemModal, setItemModal] = useState(null); // plain domains: { domainId, id?, value, name, description, metadata }
  const [domainModal, setDomainModal] = useState(null); // { id?, key?, name, description }
  const [statusChange, setStatusChange] = useState(null); // { kind: 'item' | 'domain', domainId, row?, to }
  const [reason, setReason] = useState('');
  const [reasonTried, setReasonTried] = useState(false);
  const [details, setDetails] = useState(null); // { domainId, id } of the item whose details panel is open
  const [lastDetails, setLastDetails] = useState(null); // kept while the panel slides out
  const [submitted, setSubmitted] = useState(false);

  const byId = (id) => domains.find((d) => d.id === id);
  const viewing = domainId ? byId(domainId) : null;

  /* ---------- domains table ---------- */
  const needle = query.trim().toLowerCase();
  const rows = domains.filter(
    (d) =>
      (status === ALL || d.status === status) &&
      (!needle || d.name.toLowerCase().includes(needle) || domainTitle(d).toLowerCase().includes(needle) || d.key.toLowerCase().includes(needle) || (d.description ?? '').toLowerCase().includes(needle) || d.values.some((v) => matchesItem(v, needle)))
  );

  const openItems = (d) => navigate(`${DOMAINS_BASE}/${encodeURIComponent(d.id)}`);
  const openNewItem = (d) => {
    setSubmitted(false);
    setItemModal({ domainId: d.id, value: '', name: '', description: '', metadata: [] });
  };
  const openEditItem = (d, r) => {
    setSubmitted(false);
    setItemModal({ domainId: d.id, id: r.id, value: r.value, name: r.name ?? '', description: r.description ?? '', metadata: r.metadata ?? [] });
  };
  const askStatus = (change) => {
    setReason('');
    setReasonTried(false);
    setStatusChange(change);
  };
  const openDetails = (d, r) => {
    setDetails({ domainId: d.id, id: r.id });
    setLastDetails({ domainId: d.id, id: r.id });
  };
  const openDomain = (d) => {
    setSubmitted(false);
    setDomainModal(d ? { id: d.id, key: d.key, name: domainTitle(d), description: d.description ?? '' } : { name: '', description: '' });
  };

  const domainColumns = [
    { key: 'sn', header: 'S/N', width: 48, render: (_, i) => <span className="muted">{i + 1}</span> },
    { key: 'name', header: 'Name', sortable: true, sortValue: (d) => domainTitle(d), render: (d) => <b>{domainTitle(d)}</b> },
    { key: 'description', header: 'Description', wrap: true, render: (d) => <span className="muted">{d.description || '—'}</span> },
    { key: 'key', header: 'Key', sortable: true, render: (d) => <code className="dm-key">{d.key}</code> },
    { key: 'items', header: 'Items', align: 'right', sortable: true, sortValue: (d) => d.values.length, render: (d) => <span title={`${activeCount(d)} active`}>{d.values.length.toLocaleString('en-US')}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (d) => <StatusCell status={d.status} pendingTo={d.pendingStatus?.to} /> },
    { key: 'updatedAt', header: 'Last Modified', headerWrap: true, sortable: true, render: (d) => <span className="muted">{formatDateTime(d.updatedAt)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (d) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${domainTitle(d)}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'Edit Domain', icon: Pencil, onClick: () => openDomain(d) },
              { label: 'View Items', icon: Eye, onClick: () => openItems(d) },
              { label: 'Add Item', icon: Plus, disabled: d.status !== 'Active', disabledReason: 'Activate the domain first', onClick: () => openNewItem(d) },
              d.status === 'Active'
                ? { label: 'Deactivate', icon: Power, danger: true, divider: true, disabled: Boolean(d.pendingStatus), disabledReason: PENDING_REASON, onClick: () => askStatus({ kind: 'domain', domainId: d.id, to: 'Inactive' }) }
                : { label: 'Activate', icon: Power, divider: true, disabled: Boolean(d.pendingStatus), disabledReason: PENDING_REASON, onClick: () => askStatus({ kind: 'domain', domainId: d.id, to: 'Active' }) },
            ]}
          />
        </span>
      ),
    },
  ];

  /* ---------- items pop-up ---------- */
  const inUseLock = (d, r) => Boolean(d.lockWhenUsed && r.usage > 0);
  const itemColumns = (d) => {
    const statusCol = { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusCell status={r.status} pendingTo={r.pending?.op === 'status' ? r.pending.to : null} /> };
    const modifiedCol = { key: 'updatedAt', header: 'Last Modified', headerWrap: true, sortable: true, render: (r) => <span className="muted">{formatDateTime(r.updatedAt)}</span> };
    const actionsCol = {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (r) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${r.value}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View', icon: Eye, onClick: () => openDetails(d, r) },
              { label: 'Edit', icon: Pencil, disabled: r.locked, disabledReason: LOCKED, onClick: () => openEditItem(d, r) },
              r.status === 'Active'
                ? {
                    label: 'Deactivate',
                    icon: Power,
                    disabled: Boolean(r.pending) || (inUseLock(d, r) && !d.deactivateWhenUsed),
                    disabledReason: r.pending ? PENDING_REASON : `Used by ${r.usage} ${d.usageLabel}; it can’t be deactivated`,
                    onClick: () => askStatus({ kind: 'item', domainId: d.id, row: r, to: 'Inactive' }),
                  }
                : { label: 'Activate', icon: Power, disabled: Boolean(r.pending), disabledReason: PENDING_REASON, onClick: () => askStatus({ kind: 'item', domainId: d.id, row: r, to: 'Active' }) },
            ]}
          />
        </span>
      ),
    };
    return [
      {
        key: 'value',
        header: 'Value',
        sortable: true,
        render: (r) => (
          <span className="dm-value">
            {r.locked && (
              <span className="dm-lock" title={LOCKED} aria-label={LOCKED}>
                <Lock size={12} />
              </span>
            )}
            <b>{r.value}</b>
          </span>
        ),
      },
      { key: 'name', header: 'Display Text', sortable: true, render: (r) => r.name || '—' },
      { key: 'description', header: 'Description', wrap: true, render: (r) => <span className="muted">{r.description || '—'}</span> },
      { key: 'metadata', header: 'Metadata', render: (r) => <MetadataCell list={r.metadata} /> },
      statusCol,
      modifiedCol,
      actionsCol,
    ];
  };
  const itemNeedle = itemQuery.trim().toLowerCase();
  const itemRows = viewing ? viewing.values.filter((v) => !itemNeedle || matchesItem(v, itemNeedle)) : [];

  /* ---------- add / edit item ---------- */
  const itemDomain = itemModal ? byId(itemModal.domainId) : null;
  const itemErrors = itemModal
    ? Object.fromEntries(
        Object.entries({
          value: valueError(itemDomain, itemModal.value, { ignoreId: itemModal.id }),
          name: itemModal.name.trim() ? null : 'Enter the display text.',
          metadata: metadataError(itemModal.metadata),
        }).filter(([, e]) => e)
      )
    : {};
  const saveItem = (another = false) => {
    setSubmitted(true);
    if (Object.keys(itemErrors).length) return;
    const item = { value: itemModal.value.trim(), name: itemModal.name, description: itemModal.description, metadata: itemModal.metadata };
    if (itemModal.id) {
      domainStore.editValue(itemDomain.id, itemModal.id, item);
      toast(`${item.value} updated`);
    } else {
      domainStore.addValues(itemDomain.id, [item]);
      toast(`${item.value} added to ${domainTitle(itemDomain)}. Activate it to use it.`);
    }
    if (another) {
      setSubmitted(false);
      setItemModal({ domainId: itemDomain.id, value: '', name: '', description: '', metadata: [] });
    } else setItemModal(null);
  };

  /* ---------- new / edit domain ---------- */
  const domainErrors = domainModal
    ? Object.fromEntries(
        Object.entries({
          name: domainModal.id && domainModal.name.trim() === domainTitle(byId(domainModal.id)) ? null : domainNameError(domainModal.name, domainModal.id),
          description: domainModal.description.trim() ? null : 'Enter a description.',
        }).filter(([, e]) => e)
      )
    : {};
  const saveDomain = () => {
    setSubmitted(true);
    if (Object.keys(domainErrors).length) return;
    if (domainModal.id) {
      // other screens find seeded domains by their name (bondStatus…), so a title left as shown keeps the stored name
      const original = byId(domainModal.id);
      domainStore.editDomain(domainModal.id, { ...domainModal, name: domainModal.name.trim() === domainTitle(original) ? original.name : domainModal.name });
      toast(`${domainModal.name.trim()} updated`);
    } else {
      // Proceed: straight to the new domain's page, its items table empty and ready for Add Item
      const d = domainStore.createDomain(domainModal);
      toast(`${domainTitle(d)} created with key ${d.key}. Add its items.`);
      navigate(`${DOMAINS_BASE}/${encodeURIComponent(d.id)}`);
    }
    setDomainModal(null);
  };

  const changing = statusChange ? byId(statusChange.domainId) : null;
  const shownRef = details ?? lastDetails;
  const shownDomain = shownRef ? byId(shownRef.domainId) : null;
  const shown = shownDomain?.values.find((v) => v.id === shownRef.id) ?? null;
  // the Audit entry of the item's pending activate / deactivate request
  const shownRequest = shown?.pending?.op === 'status' ? history.find((h) => h.status === 'Pending approval' && h.payload?.valueIds?.includes(shown.id)) : null;

  // old links (?domain=accountType) open that domain's page
  const linked = params.get('domain');
  // a domain that moved to its module (Limit Types → Configuration › Limits) opens there from an old Domain Data address
  const movedTo = !only && all.find((d) => d.id === (routeId ?? linked))?.home;
  if (movedTo) return <Navigate to={movedTo} replace />;
  if (!domainId && linked && byId(linked)) return <Navigate to={`${DOMAINS_BASE}/${encodeURIComponent(linked)}`} replace />;

  const addLabel = 'Add Item';
  const body = domainId ? (
    !viewing ? (
      <div className="section-page">
        <PageHeader backTo={DOMAINS_BASE} title="Domain" />
        <EmptyState icon={ListTree} title="Domain not found" description="Go back to Domains to pick another." />
      </div>
    ) : (
      <div className="section-page">
        <PageHeader
          backTo={only ? undefined : DOMAINS_BASE}
          title={title ?? domainTitle(viewing)}
          subtitle={viewing.description}
          status={<StatusCell status={viewing.status} pendingTo={viewing.pendingStatus?.to} />}
          actions={
            <>
              <button type="button" className="dm-icon-btn" title="Edit domain" aria-label="Edit domain" onClick={() => openDomain(viewing)}>
                <Pencil size={17} />
              </button>
              {(() => {
                const on = viewing.status === 'Active';
                const label = viewing.pendingStatus ? PENDING_REASON : on ? 'Deactivate domain' : 'Activate domain';
                return (
                  <button
                    type="button"
                    className={`dm-icon-btn${on ? ' dm-icon-btn--danger' : ''}`}
                    title={label}
                    aria-label={label}
                    disabled={Boolean(viewing.pendingStatus)}
                    onClick={() => askStatus({ kind: 'domain', domainId: viewing.id, to: on ? 'Inactive' : 'Active' })}
                  >
                    <Power size={17} />
                  </button>
                );
              })()}
              <Button block={false} onClick={() => openNewItem(viewing)} disabled={viewing.status !== 'Active'}>
                <Plus size={16} />
                {addLabel}
              </Button>
            </>
          }
        />
        <FactCards
          facts={[
            {
              label: 'Key',
              icon: KeyRound,
              tone: 'purple',
              value: (
                <span className="dm-facts__keyline">
                  <span className="dm-facts__key">{viewing.key}</span>
                  <button
                    type="button"
                    className="dm-facts__copy"
                    aria-label="Copy key"
                    title="Copy key"
                    onClick={() => {
                      navigator.clipboard?.writeText(viewing.key).catch(() => {});
                      toast('Key copied');
                    }}
                  >
                    <Copy size={14} />
                  </button>
                </span>
              ),
            },
            { label: 'Items', value: viewing.values.length, icon: ListTree, tone: 'blue' },
            { label: 'Active', value: !viewing.values.length ? '0' : activeCount(viewing) === viewing.values.length ? 'All active' : `${activeCount(viewing)} of ${viewing.values.length}`, icon: CircleCheck, tone: 'green' },
            { label: 'Last updated', value: formatDateTime(viewing.updatedAt), icon: History, tone: 'amber' },
          ]}
        />
        <DataTable
          columns={itemColumns(viewing)}
          rows={viewing.values}
          pageSize={10}
          onRowClick={(r) => openDetails(viewing, r)}
          rowClass={(r) => (r.status !== 'Active' ? 'row-muted' : '')}
          empty={
            <EmptyState
              icon={ListTree}
              title="No items yet"
              description="This domain has no items. Add the first one."
              action={
                viewing.status === 'Active' && (
                  <Button block={false} onClick={() => openNewItem(viewing)}>
                    <Plus size={16} />
                    {addLabel}
                  </Button>
                )
              }
            />
          }
        />
      </div>
    )
  ) : (
    <GroupSection
      group="domain-manager"
      table="domains-values"
      actions={
        <Button block={false} onClick={() => openDomain(null)}>
          <Plus size={16} />
          New Domain
        </Button>
      }
    >
      <TableToolbar
        search={query}
        onSearch={setQuery}
        searchPlaceholder="Search name, key or item…"
        filters={[{ key: 'status', label: 'Status', allLabel: 'All', value: status, options: STATUSES, onChange: setStatus }]}
      />
      <DataTable
        columns={domainColumns}
        rows={rows}
        pageSize={10}
        onRowClick={openItems}
        rowClass={(d) => (d.status !== 'Active' ? 'row-muted' : '')}
        empty={<EmptyState icon={ListTree} title="No domains match" description="Try another name, key or item." />}
      />
    </GroupSection>
  );

  return (
    <>
      {body}

      {/* Add / Edit Item */}
      <Drawer
        open={Boolean(itemModal)}
        onClose={() => setItemModal(null)}
        className="dm-drawer"
        title={itemModal ? (itemModal.id ? `Edit ${itemModal.value}` : 'Add Item') : ''}
        subtitle={itemModal ? (itemModal.id ? domainTitle(itemDomain) : `${domainTitle(itemDomain)} · a new item is Inactive until it is activated`) : ''}
        footer={
          itemModal && (
            <>
              <Button variant="neutral" block={false} onClick={() => setItemModal(null)}>
                Cancel
              </Button>
              {!itemModal.id && (
                <Button variant="neutral" block={false} onClick={() => saveItem(true)}>
                  Save and add another
                </Button>
              )}
              <Button block={false} onClick={() => saveItem()}>
                Save
              </Button>
            </>
          )
        }
      >
        {itemModal && (
          <div className="dm-drawer-form">
            <div className="dm-form-row">
              <TextField
                label="Value"
                required
                info="What is saved on records. No spaces."
                value={itemModal.value}
                readOnly={Boolean(itemModal.id && itemDomain.values.find((v) => v.id === itemModal.id)?.usage)}
                onChange={(e) => setItemModal((m) => ({ ...m, value: e.target.value.toUpperCase().replace(/\s/g, '_') }))}
                error={submitted ? itemErrors.value : undefined}
                placeholder="e.g. FX"
              />
              <TextField label="Display text" required info="What dropdowns show." value={itemModal.name} onChange={(e) => setItemModal((m) => ({ ...m, name: e.target.value }))} error={submitted ? itemErrors.name : undefined} placeholder="e.g. Foreign Exchange" />
            </div>
            <TextAreaField label="Description" rows={3} value={itemModal.description} onChange={(e) => setItemModal((m) => ({ ...m, description: e.target.value }))} placeholder="Optional" />
            <div className="field dm-meta-field">
              <span className="field__label">Metadata</span>
              <p className="muted dm-meta-field__hint">Key/value pairs, e.g. a category’s product types (SPOT → FX Spot).</p>
              <KeyValueEditor rows={itemModal.metadata} onChange={(metadata) => setItemModal((m) => ({ ...m, metadata }))} addLabel="Add metadata" keyPlaceholder="Key" valuePlaceholder="Value" />
              {submitted && itemErrors.metadata && <p className="field__error">{itemErrors.metadata}</p>}
            </div>
          </div>
        )}
      </Drawer>

      {/* Item details */}
      <Drawer
        open={Boolean(details) && !statusChange}
        onClose={() => setDetails(null)}
        className="dm-drawer"
        title="Item details"
        subtitle={shown ? domainTitle(shownDomain) : ''}
        footer={
          shown && (
            <>
              <Button variant="neutral" block={false} onClick={() => setDetails(null)}>
                Close
              </Button>
              <Button
                block={false}
                disabled={shown.locked}
                title={shown.locked ? LOCKED : undefined}
                onClick={() => {
                  setDetails(null);
                  openEditItem(shownDomain, shown);
                }}
              >
                <Pencil size={16} />
                Edit
              </Button>
            </>
          )
        }
      >
        {shown && (
          <div className="dm-details">
            <div className="dm-details__hero">
              <code className="dm-details__code">{shown.value}</code>
              <h3>{shown.name || shown.value}</h3>
              {shown.description && <p className="muted">{shown.description}</p>}
            </div>

            <section className="dm-details__card">
              <div className="dm-details__status">
                <div>
                  <span className="dm-details__label">Status</span>
                  <StatusPill status={shown.status} />
                </div>
                <ToggleField
                  label={shown.status === 'Active' ? 'Active' : 'Inactive'}
                  checked={shown.status === 'Active'}
                  disabled={Boolean(shown.pending) || (shown.status === 'Active' && inUseLock(shownDomain, shown) && !shownDomain.deactivateWhenUsed)}
                  onChange={(on) => askStatus({ kind: 'item', domainId: shownDomain.id, row: shown, to: on ? 'Active' : 'Inactive', fromDetails: true })}
                />
              </div>
              {shownRequest && (
                <div className="dm-details__request">
                  <span className="dm-details__label">{shown.pending.to === 'Active' ? 'Activation' : 'Deactivation'} waiting for approval</span>
                  {shown.pending.reason}
                  <small className="muted">
                    Asked by {shown.pending.by} · {formatDateTime(shown.pending.at)} ·{' '}
                    <Link to={`/static-data/domain-manager/change-history/${shownRequest.id}`}>Open in Audit</Link>
                  </small>
                </div>
              )}
              {shown.why?.note ? (
                <p className="dm-details__why">
                  <span className="dm-details__label">Last reason</span>
                  {shown.why.note}
                  <small className="muted">{formatDateTime(shown.why.at)}</small>
                </p>
              ) : (
                <p className="muted dm-details__why">{shown.status === 'Active' ? 'Offered in dropdowns.' : 'Not offered in dropdowns until it is activated.'}</p>
              )}
            </section>

            <section className="dm-details__card dm-details__card--list">
              <header className="dm-details__cardhead">
                Metadata
                {shown.metadata?.length > 0 && <span className="dm-count">{shown.metadata.length}</span>}
              </header>
              {shown.metadata?.length ? (
                <div className="dm-kv">
                  <div className="dm-kv__row dm-kv__row--head">
                    <span>Key</span>
                    <span>Value</span>
                  </div>
                  {shown.metadata.map((m) => (
                    <div key={m.key} className="dm-kv__row">
                      <span className="dm-kv__key">{m.key}</span>
                      <span>{m.value || '—'}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted dm-kv__empty">No metadata on this item.</p>
              )}
            </section>

            <p className="muted dm-details__modified">Last modified {formatDateTime(shown.updatedAt)}</p>
          </div>
        )}
      </Drawer>

      {/* New / Edit Domain */}
      <Modal
        open={Boolean(domainModal)}
        onClose={() => setDomainModal(null)}
        size="md"
        icon={domainModal?.id ? Pencil : Plus}
        title={domainModal?.id ? 'Edit Domain' : 'New Domain'}
        description={domainModal && !domainModal.id ? 'The system makes the key when you proceed. Add the items on the next page.' : undefined}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setDomainModal(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={saveDomain}>
              {domainModal?.id ? 'Save' : 'Proceed'}
            </Button>
          </>
        }
      >
        {domainModal && (
          <div className="dm-drawer-form">
            <TextField label="Name" required value={domainModal.name} onChange={(e) => setDomainModal((m) => ({ ...m, name: e.target.value }))} error={submitted ? domainErrors.name : undefined} placeholder="e.g. Product" />
            <TextAreaField label="Description" required rows={4} value={domainModal.description} onChange={(e) => setDomainModal((m) => ({ ...m, description: e.target.value }))} error={submitted ? domainErrors.description : undefined} placeholder="e.g. Egora’s products" />
            {domainModal.id && <TextField label="Key" value={domainModal.key} readOnly info="Made by the system. Screens link this domain by it." />}
          </div>
        )}
      </Modal>

      {/* activate / deactivate: a reason is required and goes to the audit trail */}
      <Modal
        open={Boolean(statusChange)}
        onClose={() => setStatusChange(null)}
        size="md"
        icon={Power}
        tone={statusChange?.to === 'Inactive' ? 'danger' : undefined}
        title={statusChange ? `${statusChange.to === 'Active' ? 'Activate' : 'Deactivate'} ${statusChange.kind === 'domain' ? domainTitle(changing) : statusChange.row.value}?` : ''}
        description={
          statusChange &&
          (statusChange.to === 'Active'
            ? statusChange.kind === 'domain'
              ? 'Its active items become available again once another user approves this.'
              : 'Dropdowns will offer it once another user approves this.'
            : statusChange.kind === 'domain'
              ? 'Once approved, none of its items will be offered in dropdowns. Existing records keep theirs.'
              : 'Once approved, it won’t be offered for new records. Existing records keep it.')
        }
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setStatusChange(null)}>
              Cancel
            </Button>
            <Button
              block={false}
              variant={statusChange?.to === 'Inactive' ? 'danger' : undefined}
              onClick={() => {
                setReasonTried(true);
                if (!reason.trim()) return;
                const what = statusChange.to === 'Active' ? 'Activation' : 'Deactivation';
                if (statusChange.kind === 'domain') {
                  domainStore.setDomainStatus(changing.id, statusChange.to, reason);
                  toast(`${what} of ${domainTitle(changing)} sent for approval`);
                } else {
                  domainStore.setValueStatus(changing.id, statusChange.row.id, statusChange.to, reason);
                  toast(`${what} of ${statusChange.row.value} sent for approval`);
                }
                setStatusChange(null);
              }}
            >
              Send for approval
            </Button>
          </>
        }
      >
        {statusChange && (
          <TextAreaField
            label="Reason"
            required
            rows={3}
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={reasonTried && !reason.trim() ? 'Enter a reason. The approver sees it, and it is kept in Audit.' : undefined}
            placeholder={statusChange.to === 'Active' ? 'e.g. Approved for use from today' : 'e.g. No longer offered by the bank'}
          />
        )}
      </Modal>
    </>
  );
}
