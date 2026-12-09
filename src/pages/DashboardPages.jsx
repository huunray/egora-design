import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, Check, ChevronRight, Eye, LayoutDashboard, Lock, LayoutGrid, MoreVertical, Pencil, Plus, SearchX, UserPlus, Users } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import DashboardCanvas from '../components/DashboardCards.jsx';
import { AddCardDialog, AssignDialog, nameSummary } from '../components/DashboardDialogs.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { SCRATCH, TEMPLATES, findCardType, findTemplate } from '../config/dashboardCards.js';
import { DASHBOARDS_BASE, dashboardPath, dashboardsStore, findDashboard, newCard, templateCards, useDashboards } from '../data/dashboards.js';
import { roleName, useSystemRoles } from '../data/systemRoles.js';
import { findUser, fullName, useUsers } from '../data/users.js';
import { downloadCsv } from '../utils/csv.js';
import { formatDateTime, initials } from '../utils/format.js';
import { useIsAdmin } from '../state/currentRole.js';
import './DashboardPages.css';

const UNSAVED = 'You have unsaved changes on this dashboard. Save them, or discard them and leave.';
const teamNames = (d) => d.teamIds.map(roleName);
const userNames = (d) => d.userIds.map((id) => (findUser(id) ? fullName(findUser(id)) : id));

/* ---------- Configuration › Dashboards: the list ---------- */

export function DashboardsListPage() {
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const toast = useToast();
  const dashboards = useDashboards();
  useSystemRoles();
  useUsers();
  const [query, setQuery] = useState('');
  const [owner, setOwner] = useState(ALL);
  const [sort, setSort] = useState('viewed');
  const owners = useMemo(() => [...new Set(dashboards.map((d) => d.owner))].sort(), [dashboards]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dashboards.filter((d) => (owner === ALL || d.owner === owner) && (!q || [d.name, ...teamNames(d), ...userNames(d)].some((v) => v.toLowerCase().includes(q))));
  }, [dashboards, query, owner]);

  const exportCsv = () => {
    downloadCsv(
      'dashboards.csv',
      [
        { header: 'Name', value: (d) => d.name },
        { header: 'Assigned Teams', value: (d) => teamNames(d).join('; ') },
        { header: 'Assigned Users', value: (d) => userNames(d).join('; ') },
        { header: 'Owner', value: (d) => d.owner },
        { header: 'Date Created', value: (d) => formatDateTime(d.createdAt) },
        { header: 'Last Viewed', value: (d) => (d.lastViewedAt ? formatDateTime(d.lastViewedAt) : '') },
      ],
      rows
    );
    toast(`Exported ${rows.length} dashboards`);
  };

  const sorted = useMemo(() => {
    const by = { viewed: (d) => d.lastViewedAt ?? '', created: (d) => d.createdAt, name: (d) => d.name.toLowerCase() };
    const key = by[sort];
    return [...rows].sort((a, b) => (sort === 'name' ? key(a).localeCompare(key(b)) : key(b).localeCompare(key(a))));
  }, [rows, sort]);
  const filtering = Boolean(query.trim()) || owner !== ALL;
  const recent = useMemo(() => [...dashboards].filter((d) => d.lastViewedAt).sort((a, b) => b.lastViewedAt.localeCompare(a.lastViewedAt)).slice(0, 3), [dashboards]);

  return (
    <div className="dash-page">
      <PageHeader
        title="Dashboards"
        actions={
          isAdmin && (
            <Button block={false} onClick={() => navigate(`${DASHBOARDS_BASE}/new`)}>
              <Plus size={16} />
              New Dashboard
            </Button>
          )
        }
      />
      <section className="dash-list">
        <div className="dash-list__bar">
          <TableToolbar
            search={query}
            onSearch={setQuery}
            searchPlaceholder="Search name, team or user…"
            filters={[{ key: 'owner', label: 'Owner', allLabel: 'All', value: owner, options: owners, onChange: setOwner }]}
            aside={
              <Menu
                label="Sort dashboards"
                align="start"
                triggerClassName="dash-list__sort"
                trigger={
                  <>
                    <ArrowDownUp size={14} />
                    <span>Sort:</span>
                    <b>{SORTS.find((s) => s.id === sort).label}</b>
                  </>
                }
                items={SORTS.map((s) => ({ label: s.label, onClick: () => setSort(s.id) }))}
              />
            }
            onExport={exportCsv}
          />
        </div>

        {!filtering && recent.length > 0 && (
          <div className="dash-recent">
            <h2 className="dash-list__title">Recently viewed</h2>
            <ul className="dash-recent__grid">
              {recent.map((d) => (
                <RecentTile key={d.id} d={d} onOpen={() => navigate(dashboardPath(d.id))} />
              ))}
            </ul>
          </div>
        )}

        <h2 className="dash-list__title">
          {filtering ? 'Results' : 'All dashboards'}
          <span>{sorted.length}</span>
        </h2>
        <ul className="dash-list__rows">
          {sorted.map((d) => (
            <DashboardRow key={d.id} d={d} onOpen={() => navigate(dashboardPath(d.id))} onEdit={isAdmin ? () => navigate(`${dashboardPath(d.id)}?edit=1`) : null} />
          ))}
        </ul>
        {sorted.length === 0 &&
          (dashboards.length === 0 ? (
            <EmptyState icon={LayoutDashboard} title="No dashboards yet" />
          ) : (
            <EmptyState icon={SearchX} title="No matching dashboards" description="Try a different search term or clear the filters." />
          ))}      </section>
    </div>
  );
}

/* one dashboard in the list: a thumbnail of its layout, name, who it's for, owner, activity */

const SORTS = [
  { id: 'viewed', label: 'Last viewed' },
  { id: 'created', label: 'Newest' },
  { id: 'name', label: 'Name A–Z' },
];

// "2 Sep 2026"
const shortDate = (iso) => {
  const d = new Date(iso);
  return `${d.getDate()} ${d.toLocaleDateString('en-US', { month: 'short' })} ${d.getFullYear()}`;
};

// "Today, 8:05 pm" / "Yesterday, 3:12 pm" / "30 Oct 2026"
function whenText(iso) {
  if (!iso) return 'Not viewed yet';
  const d = new Date(iso);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5);
  const time = d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return shortDate(iso);
}

// the template's soft icon disc (a dashboard built from scratch gets a grey grid)
function DashIcon({ d, size = 16 }) {
  const t = findTemplate(d.template);
  const custom = !t || t.id === SCRATCH.id;
  const Icon = custom ? LayoutGrid : t.icon;
  return (
    <span className={`dash-disc${custom ? ' dash-disc--custom' : ` hue-${t.hue}`}`} aria-hidden="true">
      <Icon size={size} strokeWidth={2} />
    </span>
  );
}

const templateLabel = (d) => {
  const t = findTemplate(d.template);
  return `${t && t.id !== SCRATCH.id ? t.name : 'Custom'} · ${d.cards.length} card${d.cards.length === 1 ? '' : 's'}`;
};

function RecentTile({ d, onOpen }) {
  const names = [...teamNames(d), ...userNames(d)];
  return (
    <li>
      <button type="button" className="dash-recent__tile" onClick={onOpen}>
        <span className="dash-recent__top">
          <DashIcon d={d} />
          <span className="dash-recent__when">{whenText(d.lastViewedAt)}</span>
        </span>
        <b>{d.name}</b>
        <small>{templateLabel(d)}</small>
        <span className="dash-recent__for">
          <Users size={12} />
          {nameSummary(names, 2)}
        </span>
      </button>
    </li>
  );
}

function DashboardRow({ d, onOpen, onEdit }) {
  const teams = teamNames(d);
  const users = d.userIds.map((id) => findUser(id)).filter(Boolean);
  return (
    <li className="dash-row" onClick={onOpen}>
      <DashIcon d={d} />
      <span className="dash-row__main">
        <Link to={dashboardPath(d.id)} className="dash-row__name" onClick={(e) => e.stopPropagation()}>
          {d.name}
        </Link>
        <small>{templateLabel(d)}</small>
      </span>
      <span className="dash-row__cell dash-row__assigned">
        <small>Assigned to</small>
        <span className="dash-row__chips">
          {teams.slice(0, 2).map((n) => (
            <span key={n} className="dash-row__team">
              {n}
            </span>
          ))}
          {teams.length > 2 && (
            <span className="dash-row__team dash-row__team--more" title={teams.slice(2).join(', ')}>
              +{teams.length - 2}
            </span>
          )}
          {users.map((u) => (
            <span key={u.id} className="dash-row__avatar" title={fullName(u)}>
              {initials(fullName(u))}
            </span>
          ))}
        </span>
      </span>
      <span className="dash-row__cell dash-row__by">
        <small>Owner</small>
        <span className="dash-row__owner">{d.owner}</span>
      </span>
      <span className="dash-row__cell">
        <small>Last viewed</small>
        <span title={d.lastViewedAt ? formatDateTime(d.lastViewedAt) : undefined}>{whenText(d.lastViewedAt)}</span>
      </span>
      <span className="dash-row__actions" onClick={(e) => e.stopPropagation()}>
        <Menu
          label={`Actions for ${d.name}`}
          triggerClassName="row-action"
          trigger={<MoreVertical size={16} />}
          items={[{ label: 'View', icon: Eye, onClick: onOpen }, ...(onEdit ? [{ label: 'Edit', icon: Pencil, onClick: onEdit }] : [])]}
        />
        <ChevronRight size={16} className="dash-row__go" aria-hidden="true" />
      </span>
    </li>
  );
}
// shown instead of the create pages to anyone who isn't working as Admin
function AdminOnly() {
  return (
    <div className="dash-page">
      <PageHeader backTo={DASHBOARDS_BASE} title="New Dashboard" />
      <EmptyState icon={Lock} title="Only Admin can create dashboards" description="Switch to the Admin role from your avatar menu to create or edit one." />
    </div>
  );
}

/* ---------- New: choose a template, or start from scratch ---------- */

export function DashboardTemplatesPage() {
  const navigate = useNavigate();
  if (!useIsAdmin()) return <AdminOnly />;
  const open = (id) => navigate(`${DASHBOARDS_BASE}/new/${id}`);
  return (
    <div className="dash-page">
      <PageHeader backTo={DASHBOARDS_BASE} title="New Dashboard" />
      <section className="dash-templates">
        <div className="dash-templates__intro">
          <h2>Choose a dashboard template</h2>
          <p>Start from a template, or build your own card by card.</p>
        </div>
        <ul className="dash-templates__grid">
          {[SCRATCH, ...TEMPLATES.filter((x) => !x.retired)].map((t) => {
            const Icon = t.icon;
            const scratch = t.id === SCRATCH.id;
            return (
              <li key={t.id}>
                <button type="button" className={`dash-template${scratch ? ' dash-template--scratch' : ` hue-${t.hue}`}`} onClick={() => open(t.id)}>
                  <span className="dash-template__icon">
                    <Icon size={18} strokeWidth={2} />
                  </span>
                  <b>{t.name}</b>
                  <small>{t.description}</small>
                  {!scratch && (
                    <span className="dash-template__cards" aria-label={`${t.cards.length} cards`}>
                      {t.cards.map((type, i) => (
                        <span key={i} className={`hue-${findCardType(type)?.hue ?? 'slate'}`} />
                      ))}
                      <em>{t.cards.length} cards</em>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/* ---------- the builder: name, cards (drag to reorder), assignment ---------- */

function useBuilder(start) {
  const [name, setName] = useState(start.name);
  const [cards, setCards] = useState(start.cards);
  const [assign, setAssign] = useState({ teamIds: start.teamIds, userIds: start.userIds });
  const [adding, setAdding] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [nameError, setNameError] = useState(null);
  const dirty = name !== start.name || cards !== start.cards || assign.teamIds !== start.teamIds || assign.userIds !== start.userIds;

  // returns true when the dashboard is ready to save; otherwise opens what's missing
  const check = () => {
    if (!name.trim()) {
      setNameError('Give the dashboard a name.');
      document.querySelector('.dash-toolbar__input')?.focus();
      return false;
    }
    if (!cards.length) return setAdding(true), false;
    if (!assign.teamIds.length && !assign.userIds.length) return setAssigning(true), false;
    return true;
  };

  const assignedCount = assign.teamIds.length + assign.userIds.length;

  const ui = {
    // one slim, sticky strip: name · assigned to · cards | Add card · Assign · <save buttons>
    toolbar: (saveButtons) => (
      <div className="dash-toolbar">
        <label className={`dash-toolbar__name${nameError ? ' has-error' : ''}`}>
          <Pencil size={14} aria-hidden="true" />
          <input
            className="dash-toolbar__input"
            value={name}
            placeholder="Untitled dashboard"
            maxLength={60}
            aria-label="Dashboard name"
            aria-invalid={nameError ? true : undefined}
            title={nameError || undefined}
            onChange={(e) => (setName(e.target.value), setNameError(null))}
          />
        </label>
        <button type="button" className="dash-toolbar__assigned" onClick={() => setAssigning(true)} title="Assign">
          <Users size={14} />
          <AssignedChips teamIds={assign.teamIds} userIds={assign.userIds} />
        </button>
        <span className="dash-toolbar__count">
          <LayoutGrid size={14} />
          {cards.length} card{cards.length === 1 ? '' : 's'}
        </span>
        <span className="dash-toolbar__actions">
          <button type="button" className="dash-tb-btn" onClick={() => setAdding(true)}>
            <Plus size={14} />
            Add card
          </button>
          <button type="button" className="dash-tb-btn" onClick={() => setAssigning(true)}>
            <UserPlus size={14} />
            Assign
            {assignedCount > 0 && <span className="dash-tb-btn__count">{assignedCount}</span>}
          </button>
          <span className="dash-toolbar__divider" />
          {saveButtons}
        </span>
        {nameError && <span className="dash-toolbar__error">{nameError}</span>}
      </div>
    ),
    canvas: <DashboardCanvas cards={cards} editing onChange={setCards} onAdd={() => setAdding(true)} />,
    dialogs: (
      <>
        <AddCardDialog
          open={adding}
          existing={cards.map((c) => c.type)}
          onClose={() => setAdding(false)}
          onAdd={(types) => {
            setCards((cs) => [...cs, ...types.map(newCard)]);
            setAdding(false);
          }}
        />
        <AssignDialog
          open={assigning}
          dashboardId={start.id}
          teamIds={assign.teamIds}
          userIds={assign.userIds}
          onClose={() => setAssigning(false)}
          onSave={(a) => {
            setAssign(a);
            setAssigning(false);
          }}
        />
      </>
    ),
  };

  return { name, cards, assign, dirty, check, ui, openAdd: () => setAdding(true) };
}

function AssignedChips({ teamIds, userIds }) {
  useSystemRoles();
  useUsers();
  const names = [...teamIds.map(roleName), ...userIds.map((id) => (findUser(id) ? fullName(findUser(id)) : id))];
  if (!names.length) return <span className="dash-toolbar__none">Not assigned</span>;
  return (
    <span className="dash-chips">
      {names.slice(0, 2).map((n) => (
        <span key={n} className="dash-chip">
          {n}
        </span>
      ))}
      {names.length > 2 && <span className="dash-chip dash-chip--more">+{names.length - 2}</span>}
    </span>
  );
}

export function DashboardNewPage() {
  return useIsAdmin() ? <DashboardNew /> : <AdminOnly />;
}

function DashboardNew() {
  const { template } = useParams();
  const navigate = useNavigate();
  const success = useSuccess();
  const found = findTemplate(template);
  const t = found && !found.retired ? found : SCRATCH;
  const [start] = useState(() => ({ name: t.id === SCRATCH.id ? '' : t.name, cards: templateCards(t.id), teamIds: [], userIds: [] }));
  const b = useBuilder(start);
  const [saved, setSaved] = useState(false);
  const opened = useRef(false);

  // from scratch: the Add Card dialog opens straight away
  useEffect(() => {
    if (t.id === SCRATCH.id && !opened.current) {
      opened.current = true;
      b.openAdd();
    }
  }, [t.id, b]);

  const create = () => {
    if (!b.check()) return;
    const d = dashboardsStore.create({ name: b.name, template: t.id, cards: b.cards, ...b.assign });
    setSaved(true);
    const to = nameSummary([...d.teamIds.map(roleName), ...d.userIds.map((id) => (findUser(id) ? fullName(findUser(id)) : id))]);
    success(`${d.name} was created and assigned to ${to}.`, dashboardPath(d.id), { primaryLabel: 'View Dashboard', secondary: { label: 'Back to Dashboards', to: DASHBOARDS_BASE } });
  };

  const { leave, dialog } = useUnsavedChanges(!saved && b.dirty, { onSave: create, saveLabel: 'Create', description: UNSAVED });

  return (
    <div className="dash-page">
      <PageHeader
        onBack={() => leave(`${DASHBOARDS_BASE}/new`)}
        title="New Dashboard"
        subtitle={t.id === SCRATCH.id ? 'From scratch' : `From the ${t.name} template`}
      />
      {b.ui.toolbar(
        <button type="button" className="dash-tb-btn dash-tb-btn--primary" onClick={create}>
          <Check size={14} />
          Create
        </button>
      )}
      {b.ui.canvas}
      {b.ui.dialogs}
      {dialog}
    </div>
  );
}

/* ---------- a dashboard: preview, and Edit turns the page into the builder in place ---------- */

export function DashboardViewPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const dashboards = useDashboards();
  const d = dashboards.find((x) => x.id === id);
  const isAdmin = useIsAdmin();
  const editing = params.get('edit') === '1' && Boolean(d) && isAdmin;

  useEffect(() => {
    if (findDashboard(id)) dashboardsStore.viewed(id);
  }, [id]);

  if (!d) {
    return (
      <div className="dash-page">
        <PageHeader backTo={DASHBOARDS_BASE} title="Dashboard not found" />
        <EmptyState icon={LayoutDashboard} title="This dashboard doesn’t exist" />
      </div>
    );
  }

  const stopEditing = () => setParams({}, { replace: true });
  return editing ? <DashboardEdit key={d.id} d={d} onDone={stopEditing} /> : <DashboardPreview d={d} onEdit={isAdmin ? () => setParams({ edit: '1' }, { replace: true }) : null} />;
}

function DashboardPreview({ d, onEdit }) {
  useSystemRoles();
  useUsers();
  return (
    <div className="dash-page">
      <PageHeader
        backTo={DASHBOARDS_BASE}
        title={d.name}
        subtitle={`Owner ${d.owner} · created ${formatDateTime(d.createdAt)}`}
      />
      <div className="dash-toolbar">
        <span className="dash-toolbar__assigned is-static">
          <Users size={14} />
          <AssignedChips teamIds={d.teamIds} userIds={d.userIds} />
        </span>
        <span className="dash-toolbar__count">
          <LayoutGrid size={14} />
          {d.cards.length} card{d.cards.length === 1 ? '' : 's'}
        </span>
        {onEdit && (
          <span className="dash-toolbar__actions">
            <button type="button" className="dash-tb-btn" onClick={onEdit}>
              <Pencil size={14} />
              Edit dashboard
            </button>
          </span>
        )}
      </div>
      <DashboardCanvas cards={d.cards} />
    </div>
  );
}

function DashboardEdit({ d, onDone }) {
  const toast = useToast();
  const [start] = useState(() => ({ id: d.id, name: d.name, cards: d.cards, teamIds: d.teamIds, userIds: d.userIds }));
  const b = useBuilder(start);
  const save = () => {
    if (!b.check()) return;
    dashboardsStore.update(d.id, { name: b.name, cards: b.cards, ...b.assign });
    toast(`${b.name.trim()} was saved`);
    onDone();
  };
  const { leave, dialog } = useUnsavedChanges(b.dirty, { onSave: save, saveLabel: 'Save changes', description: UNSAVED });

  return (
    <div className="dash-page">
      <PageHeader
        onBack={() => (b.dirty ? leave(`${dashboardPath(d.id)}`) : onDone())}
        title={d.name}
        subtitle="Editing"
      />
      {b.ui.toolbar(
        <>
          <button type="button" className="dash-tb-btn" onClick={onDone}>
            Cancel
          </button>
          <button type="button" className="dash-tb-btn dash-tb-btn--primary" onClick={save}>
            <Check size={14} />
            Save changes
          </button>
        </>
      )}
      {b.ui.canvas}
      {b.ui.dialogs}
      {dialog}
    </div>
  );
}
