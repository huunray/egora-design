import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BellRing, Check, CheckCheck, ClipboardCheck, Download, FolderInput, Gauge, GitFork, Inbox, Plus, RefreshCw, Save, Scale, SearchX, Send, Siren, Wallet, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import Callout from '../components/Callout.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FactCards from '../components/FactCard.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import SearchField from '../components/SearchField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import Drawer from '../components/Drawer.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { LimitIdLink, UsageBar } from '../components/LimitBits.jsx';
import { useToast } from '../components/Toast.jsx';
import { CURRENT_USER } from '../data/mockData.js';
import {
  ACTIONS_TAKEN,
  BANK_POLICY,
  FX_TO_NGN,
  HIERARCHIES,
  LAST_EOD,
  LIMIT_ENTITIES,
  ROOT_CAUSES,
  SHARING_MODES,
  alertStore,
  ccyOf,
  childrenOf,
  daysUntil,
  dealsOf,
  descendantsOf,
  fmtM,
  fmtPct,
  hierarchyStore,
  isLiveLimit,
  limitStore,
  lineOf,
  nodeFigures,
  objectOf,
  overAllocation,
  ownerText,
  pathOf,
  refName,
  refreshUsage,
  stillOver,
  toNgn,
  typeName,
  useAlerts,
  useHierarchy,
  useLimitRefresh,
  useLimits,
  usagePct,
  usageStatus,
} from '../data/limits.js';
import { downloadCsv } from '../utils/csv.js';
import { formatDateTime, formatDay, todayIso } from '../utils/format.js';
import './AccountingPages.css';
import '../components/ApprovalBanner.css';
import './CountryPages.css';
import './LimitPages.css';

/*
 * Configuration › Limits: Limit Hierarchy (SCR-03, off the menu for now) and Limit Monitoring (SCR-04), which also holds
 * Breach & Alerts (SCR-07): a list of limits on the left, the picked limit on the right with its alerts and their
 * resolution. Approvals (SCR-08) have no page: requests reach the approver through Home › My Work.
 */

const money = (ccy, v) => `${ccy} ${fmtM(v)}m`;
const useSelected = (key) => {
  const [params, setParams] = useSearchParams();
  const value = params.get(key);
  const set = (v) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (v) next.set(key, v);
        else next.delete(key);
        return next;
      },
      { replace: true }
    );
  return [value, set];
};
function useNow(ms = 30e3) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/* =====================================================================================================
 * Limit Hierarchy (SCR-03)
 * ===================================================================================================== */

function Tree({ nodes, parent, figures, selected, onSelect }) {
  const kids = childrenOf(nodes, parent);
  if (!kids.length) return null;
  return (
    <ul className="limit-tree">
      {kids.map((n) => {
        const f = figures(n);
        return (
          <li key={n.id}>
            <button type="button" className={`limit-tree__node${n.id === selected ? ' is-current' : ''}`} aria-current={n.id === selected ? 'true' : undefined} onClick={() => onSelect(n.id)}>
              <span className="limit-tree__label">{f.label}</span>
              <span className="limit-tree__amount">{money(f.ccy, f.amount)}</span>
            </button>
            <Tree nodes={nodes} parent={n.id} figures={figures} selected={selected} onSelect={onSelect} />
          </li>
        );
      })}
    </ul>
  );
}

export function LimitHierarchyPage() {
  const toast = useToast();
  const { nodes, pending } = useHierarchy();
  const limits = useLimits();
  const [hierParam, setHier] = useSelected('h');
  const [nodeParam, setNode] = useSelected('node');
  const nodeFromParam = nodes.find((n) => n.id === nodeParam);
  const hier = nodeFromParam?.hier ?? (HIERARCHIES.some((h) => h.id === hierParam) ? hierParam : HIERARCHIES[0].id);
  const inHier = nodes.filter((n) => n.hier === hier);
  const root = inHier.find((n) => !n.parent);
  const node = nodeFromParam && nodeFromParam.hier === hier ? nodeFromParam : root;
  const figures = (n) => nodeFigures(n, nodes, limits);
  const nf = figures(node);
  const parent = nodes.find((n) => n.id === node.parent);
  const change = pending.find((p) => p.nodeId === node.id);
  const own = change?.by === CURRENT_USER.name;

  const [draft, setDraft] = useState({ sharing: node.sharing, maxOver: node.maxOver });
  useEffect(() => setDraft({ sharing: node.sharing, maxOver: node.maxOver }), [node.id, node.sharing, node.maxOver]);
  const [adding, setAdding] = useState(null);
  const [moving, setMoving] = useState(null);

  const alloc = overAllocation(node, nodes, limits, draft);
  const kids = childrenOf(nodes, node.id);
  const pathRows = pathOf(nodes, node.id).map((n) => ({ n, f: figures(n) }));
  const availNode = (r) => toNgn(r.f.amount - r.f.used, r.f.ccy) / (FX_TO_NGN[nf.ccy] ?? 1);
  const binding = pathRows.reduce((b, r) => (!b || availNode(r) < availNode(b) ? r : b), null);

  const select = (id) => setNode(id);
  const save = () => {
    const changes = [];
    if (draft.sharing !== node.sharing) changes.push({ field: 'Sharing Mode', from: node.sharing, to: draft.sharing });
    if (draft.sharing === SHARING_MODES[1] && Number(draft.maxOver) !== Number(node.maxOver)) changes.push({ field: 'Max Over-allocation %', from: `${node.maxOver}%`, to: `${Number(draft.maxOver).toFixed(2)}%` });
    if (!changes.length) return toast('No changes to submit');
    const over = Number(draft.maxOver);
    if (draft.sharing === SHARING_MODES[1] && !(over >= 100 && over <= 200)) return toast('Max Over-allocation % must be 100.00 to 200.00');
    if (alloc?.over) return toast(`Child limits exceed the parent beyond the allowed maximum (LMT-008)`);
    hierarchyStore.submit({ hier, kind: 'settings', nodeId: node.id, values: { sharing: draft.sharing, maxOver: Number(draft.maxOver).toFixed(2) }, changes });
    toast(`Change to ${nf.label} submitted for approval`);
  };

  const limitsInTree = new Set(nodes.map((n) => n.limitId).filter(Boolean));
  const addable = limits.filter((l) => isLiveLimit(l) && lineOf(l) && !limitsInTree.has(l.id) && l.entity === HIERARCHIES.find((h) => h.id === hier).entity);
  const moveTargets = inHier.filter((n) => n.id !== node.id && !descendantsOf(nodes, node.id).includes(n.id) && n.id !== node.parent);

  return (
    <div className="acc-page limit-page">
      <PageHeader
        title="Limit Hierarchy"
        actions={
          <div className="country-actions">
            <Button block={false} variant="neutral" className="btn--sm" disabled={Boolean(change)} onClick={() => setAdding({ limitId: addable[0]?.id ?? '' })}>
              <Plus size={14} />
              Add Child
            </Button>
            <Button block={false} variant="neutral" className="btn--sm" disabled={!node.parent || Boolean(change)} onClick={() => setMoving({ parent: moveTargets[0]?.id ?? '' })}>
              <FolderInput size={14} />
              Move Node
            </Button>
            <Button block={false} className="btn--sm" disabled={Boolean(change)} onClick={save}>
              <Save size={14} />
              Save
            </Button>
          </div>
        }
      />

      <div className="limit-hier">
        <aside className="limit-hier__tree" aria-label="Hierarchy">
          <SelectField
            label="Hierarchy"
            value={hier}
            options={HIERARCHIES.map((h) => h.id)}
            onChange={(e) => {
              setHier(e.target.value);
              setNode(null);
            }}
          />
          <ul className="limit-tree limit-tree--root">
            <li>
              <button type="button" className={`limit-tree__node${root.id === node.id ? ' is-current' : ''}`} onClick={() => select(root.id)}>
                <span className="limit-tree__label">
                  <b>{root.label}</b>
                </span>
                <span className="limit-tree__amount">{money(root.ccy, root.amount)}</span>
              </button>
              <Tree nodes={inHier} parent={root.id} figures={figures} selected={node.id} onSelect={select} />
            </li>
          </ul>
        </aside>

        <div className="limit-hier__main">
          {change && (
            <Callout
              tone="warning"
              icon={Send}
              title="Change pending approval"
              actions={
                own ? (
                  <span className="approval__own">You can’t approve your own change</span>
                ) : (
                  <>
                    <Button variant="neutral" block={false} onClick={() => (hierarchyStore.reject(change.id), toast(`${change.req} rejected`))}>
                      <XCircle size={15} />
                      Reject
                    </Button>
                    <Button block={false} onClick={() => (hierarchyStore.approve(change.id), toast(`${change.req} approved`))}>
                      <Check size={15} />
                      Approve
                    </Button>
                  </>
                )
              }
            >
              {change.req} · submitted by {change.by} on {formatDateTime(change.at)}.
              <ul className="approval__changes">
                {change.changes.map((c) => (
                  <li key={c.field}>
                    <b>{c.field}:</b>
                    <span className="approval__from">{c.from}</span>
                    <ArrowRight size={12} />
                    <span className="approval__to">{c.to}</span>
                  </li>
                ))}
              </ul>
            </Callout>
          )}

          <Panel title="Node Details">
            <div className="limit-grid">
              <TextField label="Node Limit" value={nf.limit ? `${nf.limit.id} ${objectOf(nf.limit)}` : nf.label} readOnly tabIndex={-1} />
              <TextField label="Parent Node" value={parent ? figures(parent).label : '—'} readOnly tabIndex={-1} />
              <SelectField label="Sharing Mode" required value={draft.sharing} options={SHARING_MODES} disabled={Boolean(change)} onChange={(e) => setDraft((d) => ({ ...d, sharing: e.target.value }))} />
              {draft.sharing === SHARING_MODES[1] ? (
                <TextField label="Max Over-allocation %" required inputMode="decimal" value={draft.maxOver} readOnly={Boolean(change)} onChange={(e) => setDraft((d) => ({ ...d, maxOver: e.target.value.replace(/[^\d.]/g, '') }))} />
              ) : (
                <span />
              )}
              <TextField label="Parent Amount" value={`${nf.ccy} ${(nf.amount ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`} readOnly tabIndex={-1} />
              <TextField
                label="Sum of Children"
                value={alloc ? `${nf.ccy} ${alloc.sum.toLocaleString('en-US', { minimumFractionDigits: 2 })} (${fmtPct(alloc.pct)})` : kids.length ? 'Shared pool' : 'No children'}
                readOnly
                tabIndex={-1}
                error={alloc?.over ? `Child limits exceed the parent beyond the allowed ${fmtPct(alloc.allowed)} (LMT-008).` : undefined}
              />
            </div>
          </Panel>

          <Panel title={`Child Limits (${nf.ccy} m)`} count={kids.length}>
            <DataTable
              compact
              rows={kids.map((k) => ({ id: k.id, f: figures(k) }))}
              columns={[
                { key: 'limit', header: 'Limit', render: (r) => (r.f.limit ? <LimitIdLink id={r.f.limit.id} /> : <b>{r.f.label}</b>), total: () => <b>Parent</b> },
                { key: 'object', header: 'Object', render: (r) => (r.f.limit ? objectOf(r.f.limit) : '—'), total: () => (nf.limit ? objectOf(nf.limit) : nf.label) },
                { key: 'ccy', header: 'Ccy', render: (r) => r.f.ccy, total: () => nf.ccy },
                { key: 'alloc', header: 'Allocated', align: 'right', render: (r) => fmtM(r.f.amount), total: () => <b>{fmtM(nf.amount)}</b> },
                { key: 'used', header: 'Used', align: 'right', render: (r) => fmtM(r.f.used), total: () => <b>{fmtM(nf.used)}</b> },
                { key: 'avail', header: 'Available', align: 'right', render: (r) => fmtM(r.f.amount - r.f.used), total: () => <b>{fmtM(nf.amount - nf.used)}</b> },
              ]}
              totals={[{ key: 'parent' }]}
              empty={<EmptyState icon={GitFork} title="No child limits" description="Add a child to place a limit under this node." />}
            />
          </Panel>

          {node.parent && (
            <Panel title="Room for a New Deal">
              <DataTable
                compact
                rows={pathRows.map((r) => ({ id: r.n.id, ...r }))}
                rowClass={(r) => (r.id === binding?.n.id ? 'row-binding' : '')}
                columns={[
                  { key: 'level', header: 'Level', render: (r) => <b>{r.f.label}</b> },
                  { key: 'ccy', header: 'Ccy', render: (r) => r.f.ccy },
                  { key: 'limit', header: 'Limit (m)', align: 'right', render: (r) => fmtM(r.f.amount) },
                  { key: 'used', header: 'Used (m)', align: 'right', render: (r) => fmtM(r.f.used) },
                  { key: 'avail', header: 'Available (m)', align: 'right', render: (r) => <span className={r.id === binding?.n.id ? 'limit-binding' : undefined}>{fmtM(r.f.amount - r.f.used)}{r.id === binding?.n.id ? ' · binding' : ''}</span> },
                ]}
              />
              {binding && (
                <p className="limit-room">
                  The largest new deal under <b>{nf.label}</b> is <b>{money(nf.ccy, Math.max(0, availNode(binding)))}</b>, set by {binding.n.id === node.id ? 'its own limit' : binding.f.label}.
                </p>
              )}
            </Panel>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(adding)}
        onClose={() => setAdding(null)}
        icon={Plus}
        title={`Add a child under ${nf.label}`}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setAdding(null)}>
              Cancel
            </Button>
            <Button
              block={false}
              disabled={!adding?.limitId}
              onClick={() => {
                const l = limits.find((x) => x.id === adding.limitId);
                hierarchyStore.submit({ hier, kind: 'add', nodeId: node.id, values: { limitId: l.id }, changes: [{ field: 'Child limit', from: '—', to: `${l.id} ${objectOf(l)}` }] });
                setAdding(null);
                toast(`Adding ${l.id} submitted for approval`);
              }}
            >
              Submit for approval
            </Button>
          </>
        }
      >
        {adding && (
          <SelectField
            label="Child Limit"
            required
            value={adding.limitId}
            options={addable.map((l) => ({ value: l.id, label: `${l.id} · ${objectOf(l)} · ${typeName(l.typeCode)}` }))}
            placeholder={addable.length ? 'Select…' : 'Every limit is already placed'}
            onChange={(e) => setAdding({ limitId: e.target.value })}
          />
        )}
      </Modal>

      <Modal
        open={Boolean(moving)}
        onClose={() => setMoving(null)}
        icon={FolderInput}
        title={`Move ${nf.label}`}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setMoving(null)}>
              Cancel
            </Button>
            <Button
              block={false}
              disabled={!moving?.parent}
              onClick={() => {
                const to = nodes.find((n) => n.id === moving.parent);
                hierarchyStore.submit({ hier, kind: 'move', nodeId: node.id, values: { parent: to.id }, changes: [{ field: 'Parent Node', from: parent ? figures(parent).label : '—', to: figures(to).label }] });
                setMoving(null);
                toast(`Move of ${nf.label} submitted for approval`);
              }}
            >
              Submit for approval
            </Button>
          </>
        }
      >
        {moving && (
          <SelectField
            label="New Parent Node"
            required
            value={moving.parent}
            options={moveTargets.map((n) => ({ value: n.id, label: figures(n).label }))}
            onChange={(e) => setMoving({ parent: e.target.value })}
          />
        )}
      </Modal>
    </div>
  );
}

/* =====================================================================================================
 * Shared: the list on the left of Monitoring (like a view screen's list)
 * ===================================================================================================== */

function SideList({ label, search, onSearch, placeholder, filter, children, empty }) {
  return (
    <aside className="country-mini limit-side" aria-label={label}>
      <div className="country-mini__search limit-side__top">
        <SearchField value={search} onChange={onSearch} placeholder={placeholder} className="picker__search" />
        {filter}
      </div>
      <ul className="country-mini__list">
        {children}
        {empty && <li className="country-mini__none">{empty}</li>}
      </ul>
    </aside>
  );
}

/* =====================================================================================================
 * Limit Monitoring (SCR-04, with Breach & Alerts SCR-07 inside): the limits on the left (name, type and usage bar), the
 * picked limit on the right: usage, compact figures, its alerts (Resolution slides in from the right), details, deals;
 * who raised, acknowledged, escalated and resolved each alert is in the Activity panel
 * ===================================================================================================== */

const SHOW = [
  { value: 'all', label: 'All' },
  { value: 'warn', label: 'Warning+' },
  { value: 'breach', label: 'Breached' },
  { value: 'alerts', label: 'Alerts' },
];
const toneOf = (status) => (status === 'Breached' ? 'over' : status === 'Warning' ? 'warn' : 'ok');
const STATUS_ORDER = { Open: 0, Acknowledged: 1, 'Covered by override': 2, Resolved: 3 };
const byUrgency = (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.at.localeCompare(a.at);

// a compact strip: the usage and amounts on one line (warning and limit levels as a small legend), the bar under it
function UsageMeter({ r }) {
  const pct = usagePct(r) ?? 0;
  const warn = Number(r.warningPct) || 0;
  const level = Number(r.levelPct) || 100;
  const top = Math.max(level * 1.15, pct * 1.05);
  const at = (v) => `${Math.min(100, (v / top) * 100)}%`;
  return (
    <section className={`limit-meter limit-meter--${toneOf(usageStatus(r))}`} aria-label="Usage">
      <div className="limit-meter__head">
        <span>
          <b>{fmtPct(pct)}</b> used · {money(ccyOf(r), Number(r.used || 0))} of {money(ccyOf(r), lineOf(r))}
        </span>
        <span className="limit-meter__legend">
          <i className="is-warn" />
          Warning {fmtPct(warn)}
          <i className="is-level" />
          Limit {fmtPct(level)}
        </span>
      </div>
      <div className="limit-meter__track">
        <span className="limit-meter__fill" style={{ width: at(pct) }} />
        <i className="limit-meter__mark" style={{ left: at(warn) }} title={`Warning ${fmtPct(warn)}`} />
        <i className="limit-meter__mark is-level" style={{ left: at(level) }} title={`Limit ${fmtPct(level)}`} />
      </div>
    </section>
  );
}

// the Resolution slide-in: root cause, action taken, resolve-by date and comment; Save keeps the draft, Resolve closes it
function ResolutionDrawer({ alert, open, onClose }) {
  const toast = useToast();
  // Resolved Date opens with today; the Activity records you as the one who resolved it
  const [draft, setDraft] = useState({ rootCause: alert.rootCause, action: alert.action, resolvedOn: alert.resolvedOn || todayIso(), comment: alert.comment });
  const [tried, setTried] = useState(false);
  const done = alert.status === 'Resolved';
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const errors = {};
  ['rootCause', 'action', 'resolvedOn', 'comment'].forEach((k) => {
    if (!String(draft[k] ?? '').trim()) errors[k] = 'Required to resolve.';
  });
  if (!errors.action && stillOver(alert) && draft.action !== 'Accepted by Risk Officer') errors.action = 'Breach cannot be resolved while usage is above the limit, unless the approver accepts it (LMT-017).';
  const err = (k) => (tried ? errors[k] : undefined);

  const save = () => {
    alertStore.save(alert.id, draft);
    toast(`${alert.id} saved`);
    onClose();
  };
  const resolve = () => {
    setTried(true);
    if (Object.keys(errors).length) return toast('Fix the highlighted fields');
    alertStore.resolve(alert.id, draft);
    toast(`${alert.id} resolved`);
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Resolution"
      subtitle={`${alert.id} · ${alert.type} · ${fmtPct(alert.usage)}`}
      footer={
        <div className="limit-resolve__foot">
        {done ? (
          <Button block={false} variant="neutral" onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            <Button block={false} variant="neutral" onClick={onClose}>
              Cancel
            </Button>
            <Button block={false} variant="neutral" onClick={save}>
              <Save size={14} />
              Save
            </Button>
            <Button block={false} onClick={resolve}>
              <Check size={14} />
              Resolve
            </Button>
          </>
        )}
        </div>
      }
    >
      <div className="limit-resolve">
        <SelectField label="Root Cause" required value={draft.rootCause} options={ROOT_CAUSES} disabled={done} error={err('rootCause')} onChange={(e) => set({ rootCause: e.target.value })} />
        <SelectField label="Action Taken" required value={draft.action} options={ACTIONS_TAKEN} disabled={done} error={err('action')} onChange={(e) => set({ action: e.target.value })} />
        <TextField label="Resolved Date" required type="date" value={draft.resolvedOn} readOnly={done} error={err('resolvedOn')} onChange={(e) => set({ resolvedOn: e.target.value })} />
        <TextAreaField label="Comment" required rows={4} maxLength={500} value={draft.comment} readOnly={done} error={err('comment')} onChange={(e) => set({ comment: e.target.value })} />
      </div>
    </Drawer>
  );
}

// the picked limit's breach and alerts as amber banners (most urgent first): id, type, status and escalation on top, when,
// usage and owner to the right, what happened under them, and the actions at the bottom right; a resolved one goes grey
function LimitAlerts({ alerts, alertId }) {
  const toast = useToast();
  const [resolving, setResolving] = useState(null);
  const current = alerts.find((a) => a.id === resolving);
  return (
    <section className="limit-banners" aria-label="Breach and alerts">
      {alerts.map((a) => {
        const done = a.status === 'Resolved';
        const breach = ['Hard limit stop', 'Breach (passive)', 'Soft limit exceeded', 'Excess ended over limit'].includes(a.type);
        return (
          <article key={a.id} className={`limit-banner${done ? ' is-done' : ''}${a.id === alertId ? ' is-focus' : ''}`}>
            <span className="limit-banner__icon" aria-hidden="true">
              {breach ? <Siren size={18} /> : <AlertTriangle size={18} />}
            </span>
            <div className="limit-banner__body">
              <header className="limit-banner__head">
                <span className="limit-banner__title">
                  <code>{a.id}</code>
                  <b>{a.type}</b>
                  <StatusPill status={a.status} />
                  {a.escalatedTo && <span className="limit-banner__chip">escalated to {a.escalatedTo}</span>}
                </span>
                <span className="limit-banner__meta">
                  {formatDateTime(a.at)} · usage at alert {fmtPct(a.usage)} · owner {ownerText(a.owner)}
                </span>
              </header>
              {a.detail && <p className="limit-banner__text">{a.detail}</p>}
              <div className="limit-banner__actions">
                {a.status === 'Open' && (
                  <Button block={false} variant="neutral" className="btn--sm" onClick={() => (alertStore.acknowledge(a.id), toast(`${a.id} acknowledged`))}>
                    <CheckCheck size={14} />
                    Acknowledge
                  </Button>
                )}
                {!done && !a.escalatedTo && (
                  <Button block={false} variant="neutral" className="btn--sm" onClick={() => (alertStore.escalate(a.id), toast(`${a.id} escalated to ${BANK_POLICY.escalateTo}`))}>
                    <BellRing size={14} />
                    Escalate
                  </Button>
                )}
                <Button block={false} variant={done ? 'neutral' : undefined} className="btn--sm" onClick={() => setResolving(a.id)}>
                  <ClipboardCheck size={14} />
                  {done ? 'View resolution' : 'Resolution'}
                </Button>
              </div>
            </div>
          </article>
        );
      })}
      {/* remounted each time it opens, so it starts from the alert's saved values */}
      {current && <ResolutionDrawer key={current.id} alert={current} open onClose={() => setResolving(null)} />}
    </section>
  );
}

function MonitorDetail({ r, alerts, alertId, onAlert, portfolio }) {
  const ccy = ccyOf(r);
  const line = lineOf(r);
  const used = Number(r.used || 0);
  const status = usageStatus(r);
  const deals = dealsOf(r);
  return (
    <>
      <RecordHero
        visual={<Gauge size={26} strokeWidth={1.7} />}
        tag={r.id}
        title={objectName(r)}
        subtitle={`${typeName(r.typeCode)} · ${entityName(r.entity)}`}
        status={status}
        badge={
          status === 'Breached' && (
            <span className="limit-breached" role="status">
              <AlertTriangle size={16} strokeWidth={2.2} />
              Breached
            </span>
          )
        }
      />
      <UsageMeter r={r} />
      {/* this limit's figures, then the figures across every limit, kept compact */}
      <div className="limit-stats">
      <FactCards
        facts={[
          { label: 'Limit', value: money(ccy, line), icon: Wallet, tone: 'purple' },
          { label: 'Used', value: money(ccy, used), icon: Gauge, tone: 'blue' },
          { label: 'Available', value: money(ccy, line - used), icon: Scale, tone: line - used < 0 ? 'red' : 'green' },
          { label: 'Usage', value: fmtPct(usagePct(r)), icon: status === 'Normal' ? Gauge : AlertTriangle, tone: status === 'Breached' ? 'red' : status === 'Warning' ? 'amber' : 'green' },
          ...portfolio,
        ]}
      />
      </div>
      {alerts.length > 0 && <LimitAlerts alerts={alerts} alertId={alertId} />}
      <DetailSection
        title="Limit"
        fields={[
          ['Limit Name', r.name],
          ['Limit Type', typeName(r.typeCode)],
          ['Legal Entity', entityName(r.entity)],
          ['Limit Owner', ownerText(r.owner)],
          ['Warning at', fmtPct(Number(r.warningPct))],
          ['Temporary excess', r.allowExcess ? `Up to ${fmtPct(Number(r.maxExcessPct))}` : 'Not allowed'],
          ['Next review', `${formatDay(r.reviewDate)}${daysUntil(r.reviewDate) <= 30 ? ' · due soon' : ''}`],
        ]}
      />
      <Panel title="Deals Using This Limit" count={deals.length}>
        <DataTable
          compact
          rowKey="ref"
          rows={deals}
          columns={[
            { key: 'ref', header: 'Deal', render: (d) => <b>{d.ref}</b>, total: () => <b>Total</b> },
            { key: 'product', header: 'Product Type' },
            { key: 'maturity', header: 'Maturity', render: (d) => formatDay(d.maturity) },
            { key: 'amount', header: 'Amount', align: 'right' },
            { key: 'counts', header: 'How it counts', wrap: true },
            { key: 'used', header: `Used (${ccy} m)`, align: 'right', render: (d) => fmtM(d.used), total: () => <b>{fmtM(deals.reduce((t, d) => t + d.used, 0))}</b> },
            { key: 'status', header: 'Deal Status', render: (d) => <StatusPill status={d.status === 'Pending Verification' ? 'Pending verification' : d.status} /> },
          ]}
          totals={deals.length ? [{ key: 'total' }] : undefined}
          empty={<EmptyState icon={Inbox} title="No deals use this limit" description="Usage appears here as deals are saved." />}
        />
      </Panel>
      <RecordActivity seeded={false} items={activityOf(r, alerts)} />
    </>
  );
}

// newest first, as the activity panel expects
const activityOf = (r, alerts) =>
  [
    ...toTimelineItems(r.activity ?? [], formatDateTime),
    ...alerts.flatMap((a) => a.history.map((h, i) => ({ key: `${a.id}-${i}`, icon: Siren, tone: 'warning', title: h.text, at: h.at, time: formatDateTime(h.at), by: h.by, note: `${a.id} · ${a.type}` }))),
  ].sort((x, y) => String(y.at).localeCompare(String(x.at)));

const entityName = (id) => LIMIT_ENTITIES.find((e) => e.id === id)?.name ?? id;
const objectName = (r) => refName(objectOf(r)) || objectOf(r);

export function LimitMonitoringPage() {
  const toast = useToast();
  const limits = useLimits();
  const alerts = useAlerts();
  const refresh = useLimitRefresh();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const [show, setShow] = useState('all');
  const [q, setQ] = useState('');

  // ?alert=ALT-… (old Breach & Alerts links) opens that alert's limit with the alert picked
  const linked = alerts.find((a) => a.id === params.get('alert'));
  const selectedId = params.get('limit') ?? linked?.limitId;
  const pick = (patch) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
        return next;
      },
      { replace: true }
    );

  const live = limits.filter((r) => isLiveLimit(r) && lineOf(r));
  const alertsOf = (id) => alerts.filter((a) => a.limitId === id).sort(byUrgency);
  const openAlerts = (id) => alerts.filter((a) => a.limitId === id && a.status !== 'Resolved').length;
  const needle = q.trim().toLowerCase();
  const rows = live
    .filter(
      (r) =>
        (show === 'all' || (show === 'breach' ? usageStatus(r) === 'Breached' : show === 'alerts' ? openAlerts(r.id) > 0 : usageStatus(r) !== 'Normal')) &&
        (!needle || `${r.id} ${objectOf(r)} ${objectName(r)} ${r.name}`.toLowerCase().includes(needle))
    )
    .sort((a, b) => (usagePct(b) ?? 0) - (usagePct(a) ?? 0));
  const selected = live.find((r) => r.id === selectedId) ?? rows[0] ?? null;
  const staleMin = Math.floor((now - new Date(refresh.at).getTime()) / 60e3);
  const stale = staleMin >= BANK_POLICY.staleMinutes;
  const count = (fn) => live.filter(fn).length;
  const reviewsDue = limits.filter((r) => isLiveLimit(r) && r.reviewDate && daysUntil(r.reviewDate) <= 30).length;
  const portfolio = [
    { label: 'Active limits', value: count(() => true), icon: Gauge, tone: 'purple' },
    { label: 'In warning', value: count((r) => usageStatus(r) === 'Warning'), icon: AlertTriangle, tone: 'amber' },
    { label: 'Breached', value: count((r) => usageStatus(r) === 'Breached'), icon: Siren, tone: 'red' },
    { label: 'Reviews due in 30 days', value: reviewsDue, icon: ClipboardCheck, tone: 'blue' },
  ];

  const exportCsv = () => {
    downloadCsv(
      'limit-monitoring.csv',
      [
        { header: 'Limit ID', value: (r) => r.id },
        { header: 'Type', value: (r) => typeName(r.typeCode) },
        { header: 'Object', value: objectName },
        { header: 'Ccy', value: ccyOf },
        { header: 'Limit', value: (r) => lineOf(r) },
        { header: 'Used', value: (r) => r.used },
        { header: 'Available', value: (r) => lineOf(r) - r.used },
        { header: 'Usage %', value: (r) => usagePct(r).toFixed(2) },
        { header: 'Status', value: usageStatus },
        { header: 'Open alerts', value: (r) => openAlerts(r.id) },
      ],
      rows
    );
    toast(`Exported ${rows.length} limits`);
  };

  return (
    <div className="acc-page country-page limit-page">
      <PageHeader
        title="Limit Monitoring"
        actions={
          <div className="country-actions">
            <span className={`limit-asof${stale ? ' is-stale' : ''}`} title={stale ? `Figures may be out of date: last refresh ${formatDateTime(refresh.at)} (LMT-027)` : `Last end-of-day run ${formatDateTime(LAST_EOD.at)}`}>
              {stale && <AlertTriangle size={13} />}
              As of {formatDateTime(refresh.at)}
            </span>
            <Button
              block={false}
              variant="neutral"
              className="btn--sm"
              onClick={() => {
                refreshUsage();
                toast('Usage refreshed');
              }}
            >
              <RefreshCw size={14} />
              Refresh
            </Button>
            <Button block={false} variant="neutral" className="btn--sm" onClick={exportCsv}>
              <Download size={14} />
              Export
            </Button>
          </div>
        }
      />

      <div className="country-split">
        <SideList
          label="Limits"
          search={q}
          onSearch={setQ}
          placeholder="Search limit or object…"
          filter={<SegmentedControl label="Show" size="sm" options={SHOW} value={show} onChange={setShow} />}
          empty={rows.length ? null : show === 'alerts' ? 'No limits with open alerts.' : 'No limits match.'}
        >
          {rows.map((r) => {
            const current = r.id === selected?.id;
            return (
              <li key={r.id}>
                <button type="button" className={`picker__item limit-side__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => pick({ limit: r.id, alert: null })}>
                  <span className="picker__title country-mini__name">
                    <span className="country-mini__name-text">{objectName(r)}</span>
                  </span>
                  <span className="picker__subtitle">{typeName(r.typeCode)}</span>
                  <UsageBar limit={r} />
                </button>
              </li>
            );
          })}
        </SideList>
        <div className="country-main" key={selected?.id ?? 'none'}>
          {selected ? (
            <MonitorDetail r={selected} alerts={alertsOf(selected.id)} alertId={params.get('alert')} onAlert={(id) => pick({ limit: selected.id, alert: id })} portfolio={portfolio} />
          ) : (
            <Panel>
              <EmptyState icon={SearchX} title="No limit picked" description="Pick a limit on the left to see its usage, alerts and deals." />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
