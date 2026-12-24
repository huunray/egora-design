import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, CalendarDays, Check, Eye, Mail, MoreVertical, Pencil, Plus, Power, PowerOff, SearchX, Trash2, Undo2, Users, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import MultiSelectField from '../components/MultiSelectField.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import Tabs from '../components/Tabs.jsx';
import SearchSelectField from '../components/SearchSelectField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import DetailSection from '../components/DetailSection.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import TeamMembers, { AddMemberButton, Avatar } from '../components/TeamMembers.jsx';
import PersonLink from '../components/PersonLink.jsx';
import { useToast } from '../components/Toast.jsx';
import { fullName, liveUsers, roleSummary, useUsers } from '../data/users.js';
import {
  TEAMS_BASE, aliasFor, approveBookRequest, cancelBookRequest, canDecideBook, createTeam, deleteTeam, deskStore, findTeam, liveBooks, membersOfTeam, rejectBookRequest, removeMember, requestAddBook, requestDeskState,
  requestRemoveBook, updateTeam, useTeams, validateTeam,
} from '../data/teams.js';
import { accountingBookText, allTradingBooks, useTradingBooks } from '../data/tradingBooks.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import { formatDateTime } from '../utils/format.js';
import './CountryPages.css';
import './TeamsPage.css';

/*
 * Administration › Teams (18 Nov 2026): the teams table (name, members as initials with an add button, @alias,
 * created) with New team in a small pop-up; a team opens its view page (/administration/teams/:id): the teams on the
 * left, the team on the right with its overview (Edit in place), the members table, Activity and Recycle.
 */

const day = (iso) => (iso ? ddmmyyyy(iso.slice(0, 10)) : '—');
const userOptions = () =>
  liveUsers()
    .filter((u) => u.state !== 'Inactive')
    .map((u) => ({ value: u.id, label: fullName(u) }))
    .sort((a, b) => a.label.localeCompare(b.label));
const teamPath = (id) => `${TEAMS_BASE}/${id}`;
// the trading books a desk can run (22 Dec 2026)
const bookOptions = () => (allTradingBooks() ?? []).map((b) => ({ value: b.id, label: b.name, meta: b.id })).sort((a, b) => a.label.localeCompare(b.label));
// the desk's books as table rows: the trading book with the desk link's status and who asked
const booksOfTeam = (t) =>
  (t?.books ?? []).map((l) => {
    const b = (allTradingBooks() ?? []).find((x) => x.id === l.id);
    return { ...(b ?? { id: l.id, name: l.id }), link: l };
  });
const LINK_TONE = { Active: 'green', 'Pending approval': 'amber', 'Pending removal': 'amber' };
const bookName = (id) => (allTradingBooks() ?? []).find((b) => b.id === id)?.name ?? id;

// New team: a small pop-up, filled in and ready to create
function NewTeamDialog({ open, onClose, onCreated }) {
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (open) setForm({ name: 'Liquidity Desk', email: 'liquidity-desk@meristem.com', description: 'Manages daily liquidity and funding with the money market dealers.', memberIds: userOptions().slice(0, 3).map((o) => o.value), tradingBookIds: bookOptions().filter((o) => /money market|treasury bills/i.test(o.label)).slice(0, 2).map((o) => o.value), tried: false });
  }, [open]);
  const errors = form ? validateTeam(form) : {};
  const create = () => {
    if (Object.keys(errors).length) return setForm((f) => ({ ...f, tried: true }));
    onCreated(createTeam(form));
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={Users}
      title="New desk"
      size="md"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={create}>
            Create desk
          </Button>
        </>
      }
    >
      {form && (
        <div className="team-form">
          <TextField label="Desk Name" required maxLength={60} value={form.name} error={form.tried ? errors.name : undefined} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <p className="team-form__alias">
            Alias <span className="team-alias">{aliasFor(form.name) === '@' ? '@…' : aliasFor(form.name)}</span>
          </p>
          <TextField label="Desk Email" type="email" required maxLength={120} placeholder="desk@meristem.com" value={form.email} error={form.tried ? errors.email : undefined} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <TextAreaField label="Description" rows={3} maxLength={200} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          <MultiSelectField label="Members" options={userOptions()} value={form.memberIds} placeholder="Select people…" searchPlaceholder="Search people…" onChange={(ids) => setForm((f) => ({ ...f, memberIds: ids }))} />
          <MultiSelectField label="Trading books" options={bookOptions()} value={form.tradingBookIds} placeholder="Select trading books…" searchPlaceholder="Search trading books…" onChange={(ids) => setForm((f) => ({ ...f, tradingBookIds: ids }))} />
        </div>
      )}
    </Modal>
  );
}

function RecycleTeam({ team, onClose, onDone }) {
  const toast = useToast();
  return (
    <ConfirmDialog
      open={Boolean(team)}
      title={team ? `Recycle ${team.name}?` : ''}
      message={team && `${team.name} (${team.alias}) will be removed. Its ${team.memberIds.length} member${team.memberIds.length === 1 ? '' : 's'} stay as users.`}
      onCancel={onClose}
      onConfirm={() => {
        deleteTeam(team.id);
        toast(`${team.name} recycled`);
        onClose();
        onDone?.();
      }}
    />
  );
}

export default function TeamsPage() {
  const navigate = useNavigate();
  const teams = useTeams();
  useUsers();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [switching, setSwitching] = useState(null); // { team, type: 'deactivate' | 'activate' }
  const creating = params.get('new') === '1';

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((t) => !q || `${t.name} ${t.alias} ${t.description} ${membersOfTeam(t).map(fullName).join(' ')}`.toLowerCase().includes(q));
  }, [teams, query]);

  const columns = [
    { key: 'sn', header: 'S/N', width: 56, render: (_t, i) => <span className="muted num">{i + 1}</span> },
    {
      key: 'name',
      header: 'Desk',
      width: '27%',
      sortable: true,
      render: (t) => (
        <span className="team-cell">
          <b>{t.name}</b>
          {t.description && <span className="team-cell__desc">{t.description}</span>}
        </span>
      ),
    },
    { key: 'members', header: 'Members', width: '15%', sortable: true, sortValue: (t) => t.memberIds.length, render: (t) => <TeamMembers team={t} /> },
    { key: 'books', header: 'Trading books', width: '12%', sortable: true, sortValue: (t) => liveBooks(t).length, render: (t) => liveBooks(t).length },
    { key: 'alias', header: 'Alias', width: '18%', sortable: true, render: (t) => <span className="team-alias">{t.alias}</span> },
    { key: 'createdAt', header: 'Created', width: '12%', sortable: true, sortValue: (t) => t.createdAt, render: (t) => day(t.createdAt) },
    { key: 'status', header: 'Status', width: '12%', sortable: true, render: (t) => <StatusPill status={t.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (t) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${t.name}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View', icon: Users, onClick: () => navigate(teamPath(t.id)) },
              { label: 'Edit', icon: Pencil, onClick: () => navigate(`${teamPath(t.id)}?edit=1`) },
              t.status === 'Active' && !t.pending && { label: 'Deactivate', icon: PowerOff, onClick: () => setSwitching({ team: t, type: 'deactivate' }) },
              t.status === 'Inactive' && !t.pending && { label: 'Activate', icon: Power, onClick: () => setSwitching({ team: t, type: 'activate' }) },
              { label: 'Recycle', icon: Trash2, danger: true, onClick: () => setDeleting(t) },
            ].filter(Boolean)}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="country-page team-page">
      <PageHeader
        title={
          <span className="page-header__title-combo">
            Desks
            <span className="panel__count">{teams.length}</span>
          </span>
        }
        actions={
          <Button block={false} onClick={() => setParams({ new: '1' }, { replace: true })}>
            <Plus size={16} />
            New Desk
          </Button>
        }
      />
      <Panel>
        <TableToolbar search={query} onSearch={setQuery} searchPlaceholder="Search desk, alias or member…" filters={[]} />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          onRowClick={(t) => navigate(teamPath(t.id))}
          empty={<EmptyState icon={SearchX} title="No desks match" description="Try a different word, or clear the search." />}
        />
      </Panel>
      <NewTeamDialog
        open={creating}
        onClose={() => setParams({}, { replace: true })}
        onCreated={(t) => {
          setParams({}, { replace: true });
          toast(`${t.name} created and sent for approval`);
        }}
      />
      <RecycleTeam team={deleting} onClose={() => setDeleting(null)} />
      {/* deactivating or activating a desk asks first, then waits for a second person */}
      <ConfirmDialog
        open={Boolean(switching)}
        tone={switching?.type === 'deactivate' ? 'danger' : 'neutral'}
        title={switching ? `${switching.type === 'deactivate' ? 'Deactivate' : 'Activate'} ${switching.team.name}?` : ''}
        message={switching ? `It is sent for approval and becomes ${switching.type === 'deactivate' ? 'inactive' : 'active'} once a second person approves it.` : ''}
        confirmLabel="Send for approval"
        onCancel={() => setSwitching(null)}
        onConfirm={() => {
          requestDeskState(switching.team.id, switching.type);
          toast(`${switching.type === 'deactivate' ? 'Deactivating' : 'Activating'} ${switching.team.name} was sent for approval`);
          setSwitching(null);
        }}
      />
    </div>
  );
}

/* ---------- a team's view page: teams on the left, the team on the right ---------- */

export function TeamViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const teams = useTeams();
  useUsers();
  useTradingBooks();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState(params.get('tab') === 'books' ? 'Trading books' : 'Members');
  const [asking, setAsking] = useState(null); // { kind: 'add' | 'remove', id, name }
  const [form, setForm] = useState(null); // the overview being edited in place
  const [recycling, setRecycling] = useState(null);
  const team = teams.find((t) => t.id === id);

  useEffect(() => {
    setForm(null);
    if (params.get('tab') === 'books') {
      setTab('Trading books');
      setParams({}, { replace: true });
    }
    if (params.get('edit') === '1') {
      const t = findTeam(id);
      if (t) setForm({ name: t.name, description: t.description, tried: false });
      setParams({}, { replace: true });
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return teams.filter((t) => !s || `${t.name} ${t.alias}`.toLowerCase().includes(s));
  }, [teams, q]);

  if (!team) {
    return (
      <div className="country-page team-page">
        <PageHeader backTo={TEAMS_BASE} title="Desks" />
        <Panel>
          <EmptyState icon={SearchX} title="Desk not found" description="It may have been recycled. Go back to Desks to pick another." />
        </Panel>
      </div>
    );
  }

  const members = membersOfTeam(team);
  const books = booksOfTeam(team);
  const running = liveBooks(team).length;
  const errors = form ? validateTeam(form, team.id) : {};
  const save = () => {
    if (Object.keys(errors).length) return setForm((f) => ({ ...f, tried: true }));
    updateTeam(team.id, form);
    setForm(null);
    toast(findTeam(team.id)?.status === 'Submitted' ? `Changes to ${form.name.trim()} sent for approval` : `${form.name.trim()} saved`);
  };

  const memberColumns = [
    {
      key: 'name',
      header: 'Name',
      sortable: true,
      sortValue: fullName,
      render: (u) => (
        <span className="team-person">
          <Avatar name={fullName(u)} size="sm" />
          <PersonLink name={fullName(u)} className="team-person__name" />
        </span>
      ),
    },
    { key: 'email', header: 'Email Address', sortable: true },
    { key: 'role', header: 'Role', sortable: true, sortValue: (u) => roleSummary(u.roleIds), render: (u) => roleSummary(u.roleIds) },
    {
      key: 'remove',
      header: <span className="sr-only">Remove</span>,
      width: 40,
      align: 'right',
      render: (u) => (
        <button
          type="button"
          className="team-list__remove"
          aria-label={`Remove ${fullName(u)}`}
          title="Remove from desk"
          onClick={(e) => {
            e.stopPropagation();
            removeMember(team.id, u.id);
            toast(`${fullName(u)} removed from ${team.name}`);
          }}
        >
          <X size={14} />
        </button>
      ),
    },
  ];

  const bookColumns = [
    {
      key: 'name',
      header: 'Trading book',
      sortable: true,
      render: (b) => (
        <span className="team-cell">
          <b>{b.name}</b>
          <span className="team-cell__desc">{b.id}</span>
        </span>
      ),
    },
    { key: 'businessActivity', header: 'Business activity', sortable: true },
    { key: 'accounting', header: 'Accounting', sortValue: accountingBookText, render: accountingBookText },
    { key: 'baseCurrency', header: 'Base currency', sortable: true },
    { key: 'link', header: 'Status', sortable: true, sortValue: (b) => b.link.status, render: (b) => <StatusPill tone={LINK_TONE[b.link.status]} label={b.link.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (b) => {
        const l = b.link;
        const items = [
          { label: 'View trading book', icon: Eye, onClick: () => navigate(`/configuration/trading-books/${b.id}`) },
          l.status === 'Active' && { label: 'Remove from desk', icon: Trash2, danger: true, onClick: () => setAsking({ kind: 'remove', id: b.id, name: b.name }) },
          canDecideBook(l) && { label: 'Approve', icon: Check, onClick: () => (approveBookRequest(team.id, b.id, b.name), toast(`${l.status === 'Pending removal' ? 'Removing' : 'Adding'} ${b.name} approved`)) },
          canDecideBook(l) && { label: 'Reject', icon: X, danger: true, onClick: () => (rejectBookRequest(team.id, b.id, b.name), toast(`Request for ${b.name} rejected`)) },
          l.status !== 'Active' && !canDecideBook(l) && { label: 'Cancel request', icon: Undo2, onClick: () => (cancelBookRequest(team.id, b.id, b.name), toast(`Request for ${b.name} cancelled`)) },
        ].filter(Boolean);
        return (
          <span onClick={(e) => e.stopPropagation()}>
            <Menu label={`Actions for ${b.name}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={items} />
          </span>
        );
      },
    },
  ];

  return (
    <div className="country-page team-page">
      <PageHeader
        backTo={TEAMS_BASE}
        title={
          <span className="page-header__title-combo">
            Desks
            {!form && (
              <IconButton label="New desk" variant="ghost" className="page-header__title-add" onClick={() => navigate(`${TEAMS_BASE}?new=1`)}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={
          form ? (
            <div className="country-actions">
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setForm(null)}>
                Cancel
              </Button>
              <Button block={false} className="btn--sm" onClick={save}>
                Save
              </Button>
            </div>
          ) : (
            <div className="country-actions">
              <Button block={false} className="btn--sm" onClick={() => setForm({ name: team.name, email: team.email ?? '', description: team.description, tried: false })}>
                <Pencil size={14} />
                Edit
              </Button>
            </div>
          )
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Desks">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search desk or alias…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((t) => {
              const current = t.id === team.id;
              return (
                <li key={t.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(teamPath(t.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{t.name}</span>
                    </span>
                    <span className="picker__subtitle">
                      {t.alias} · {t.memberIds.length} member{t.memberIds.length === 1 ? '' : 's'}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={team.id}>
          <RecordHero visual={<Users size={26} strokeWidth={1.7} />} tag={team.alias} title={team.name} subtitle={team.description || undefined} status={team.status} />
          {!form && <ApprovalBanner record={team} name={team.name} subject="desk" store={deskStore} />}
          {!form && (
            <FactCards
              facts={[
                { label: 'Members', value: members.length, icon: Users, tone: 'purple' },
                { label: 'Trading books', value: running, icon: BookOpen, tone: 'blue' },
                { label: 'Desk email', value: team.email || '—', icon: Mail, tone: 'green' },
                { label: 'Created', value: day(team.createdAt), icon: CalendarDays, tone: 'amber' },
              ]}
            />
          )}
          {form && (
          <DetailSection title="Overview">
            {form && (
              <div className="team-form team-form--inline">
                <TextField label="Desk Name" required maxLength={60} value={form.name} error={form.tried ? errors.name : undefined} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
                <p className="team-form__alias">
                  Alias <span className="team-alias">{aliasFor(form.name) === '@' ? '@…' : aliasFor(form.name)}</span>
                </p>
                <TextField label="Desk Email" type="email" required maxLength={120} placeholder="desk@meristem.com" value={form.email} error={form.tried ? errors.email : undefined} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
                <TextAreaField label="Description" rows={3} maxLength={200} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
              </div>
            )}
          </DetailSection>
          )}
          <Panel className="deal-tabs deal-tabs--fit">
            <Tabs label="Desk" tabs={[{ value: 'Members', label: 'Members', title: 'Members', count: members.length }, { value: 'Trading books', label: 'Trading books', title: 'Trading books', count: running }]} value={tab} onChange={setTab} />
          </Panel>
          {tab === 'Members' && (
            <DetailSection
              title="Members"
              actions={
                <span className="team-members-head__add">
                  Add member
                  <AddMemberButton team={team} />
                </span>
              }
            >
              <DataTable
                columns={memberColumns}
                rows={members}
                pageSize={10}
                compact
                empty={<EmptyState icon={Users} title="No members yet" description="Use Add member to bring people into this desk." />}
              />
            </DetailSection>
            )}
          {tab === 'Trading books' && (
            <DetailSection
              title="Trading books"
              actions={
                <span className="team-books-add">
                  <SearchSelectField
                    options={bookOptions().filter((o) => !team.books.some((l) => l.id === o.value))}
                    value=""
                    placeholder="Add trading book…"
                    searchPlaceholder="Search trading books…"
                    onChange={(e) => {
                      const v = e?.target ? e.target.value : e;
                      if (!v) return;
                      setAsking({ kind: 'add', id: v, name: bookName(v) });
                    }}
                  />
                </span>
              }
            >
              <DataTable
                columns={bookColumns}
                rows={books}
                pageSize={10}
                compact
                onRowClick={(b) => navigate(`/configuration/trading-books/${b.id}`)}
                empty={<EmptyState icon={BookOpen} title="No trading books yet" description="Use Add trading book to give this desk its books." />}
              />
            </DetailSection>
          )}
          <RecordActivity items={toTimelineItems(team.activity ?? [], formatDateTime)} />
          {!form && (
            <section className="country-danger">
              <div>
                <b>Recycle this desk</b>
                <small>The people stay as users. This can’t be undone.</small>
              </div>
              <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => setRecycling(team)}>
                <Trash2 size={14} />
                Recycle
              </Button>
            </section>
          )}
        </div>
      </div>
      <RecycleTeam team={recycling} onClose={() => setRecycling(null)} onDone={() => navigate(TEAMS_BASE)} />
      {/* adding a book to a desk or taking one off asks first, then waits for a second person */}
      <ConfirmDialog
        open={Boolean(asking)}
        tone={asking?.kind === 'remove' ? 'danger' : 'neutral'}
        title={asking ? (asking.kind === 'add' ? `Add ${asking.name} to ${team.name}?` : `Remove ${asking.name} from ${team.name}?`) : ''}
        message={asking ? (asking.kind === 'add' ? 'It is sent for approval and joins the desk once a second person approves it.' : 'It is sent for approval and leaves the desk once a second person approves it.') : ''}
        confirmLabel="Send for approval"
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          if (asking.kind === 'add') requestAddBook(team.id, asking.id, asking.name);
          else requestRemoveBook(team.id, asking.id, asking.name);
          toast(`${asking.kind === 'add' ? 'Adding' : 'Removing'} ${asking.name} was sent for approval`);
          setAsking(null);
        }}
      />
    </div>
  );
}
