import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, BookLock, CalendarPlus, ChevronDown, History, KeyRound, Layers, Pencil, Plus, Recycle, SearchX, Settings2, ShieldCheck, Trash2, Users } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import Callout from '../components/Callout.jsx';
import Menu from '../components/Menu.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import DataTable from '../components/DataTable.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { useToast } from '../components/Toast.jsx';
import { AUTHORITIES_BASE, CAN_MODIFY_AUTHORITIES, ROLES_BASE, USERS_BASE } from '../data/adminAccess.js';
import { findRoleView, roleStatus, rolesView, savedIdOf, stage, stagedFor, stagedGrantsFor, unstage, useStaged } from '../data/adminStaging.js';
import { commentError, findRole, roleName, roleNameError, rolesApproval, useSystemRoles } from '../data/systemRoles.js';
import { approvedAuthorityRows, authorityRecordFor, roleAuthoritiesApproval, useRoleAuthorities } from '../data/roleAuthorities.js';
import { bookAuthorityApproval, bookAuthorityFor, bookChanges, roleBooks, submitBookAuthority, useBookAuthorities } from '../data/bookAuthorities.js';
import { allTradingBooks, useTradingBooks } from '../data/tradingBooks.js';
import { fullName, useUsers, usersWithRole } from '../data/users.js';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import useSystemRoleActions, { booksBlock, configureBlock, editBlock, recycleBlock, roleDay, stagedRoleNames } from '../hooks/useSystemRoleActions.jsx';
import { BOOKS_BASE } from '../hooks/useBookActions.jsx';
import { formatDateTime } from '../utils/format.js';
import RoleAuthorityConfig, { grantSummary } from './SystemRoleAuthorityConfigPage.jsx';
import RoleBooksConfig, { draftToBooks } from './SystemRoleBooksConfigPage.jsx';
import SystemRoleFormPage from './SystemRoleFormPage.jsx';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './RolePages.css';

const RECYCLE_NOTE = 'The role will be recycled: retired and kept for audit, and hidden from the roles list.';
const authoritiesText = (n) => `${n} ${n === 1 ? 'authority' : 'authorities'}`;
const cloneGrants = (grants) => grants.map((g) => ({ ...g, privileges: [...g.privileges] }));
const booksMap = (roleId) => new Map(roleBooks(roleId).map((b) => [b.bookId, b.access]));

// an approval store's own history, without the seeded set-up entries (they repeat the role's own), as timeline items
const extraActivity = (rec, prefix, label) =>
  (rec?.activity ?? [])
    .filter((a) => !String(a.id).startsWith('s'))
    .map((a) => ({
      ...toTimelineItems([a], formatDateTime)[0],
      key: `${prefix}-${a.id}`,
      title: `${label} — ${a.action.charAt(0).toLowerCase()}${a.action.slice(1)}`,
      changes: a.changes?.filter((c) => c.from !== c.to),
      at: a.at,
    }));

/**
 * System role view page (standard master/detail). Edit and Configure ▾ (Authority, Books) happen in place on this
 * page (`mode` = 'edit' | 'configure' | 'books' opens straight into one). Edit and Configure › Authority only stage
 * the change; Configure › Books sends it straight for approval.
 */
export default function SystemRoleDetailsPage({ mode }) {
  const { id } = useParams();
  // re-render when anything the page reads changes
  useStaged();
  useSystemRoles();
  useRoleAuthorities();
  useBookAuthorities();
  useTradingBooks();
  useUsers();
  const role = findRoleView(id);

  // a staged role that Save all just submitted: follow it to its saved id
  const savedId = !role && savedIdOf(id);
  if (savedId) return <Navigate to={`${ROLES_BASE}/${savedId}`} replace />;

  if (!role) {
    const recycled = findRole(id)?.retired;
    return (
      <div className="country-page role-page">
        <PageHeader backTo={ROLES_BASE} title="System Role" />
        <AdminStagedBar />
        <Panel>
          <EmptyState
            icon={recycled ? Recycle : SearchX}
            title={recycled ? 'Role recycled' : 'Role not found'}
            description={recycled ? `“${findRole(id).name}” was recycled. It’s kept for audit but no longer listed.` : 'It may have been recycled or never saved. Go back to the list to pick another.'}
          />
        </Panel>
      </div>
    );
  }

  // a fresh page state for every role and every mode
  return <RoleDetails key={`${id}:${mode ?? ''}`} role={role} mode={mode} />;
}

function RoleDetails({ role, mode }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState('');

  const eBlock = editBlock(role);
  const cBlock = configureBlock(role);
  const bBlock = booksBlock(role);
  const rBlock = recycleBlock(role);

  const [view, setView] = useState(() =>
    mode === 'edit' && !eBlock ? 'edit' : mode === 'configure' && !cBlock ? 'configure' : mode === 'books' && !bBlock ? 'books' : 'record'
  );
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [creating, setCreating] = useState(false);

  // edit
  const [startValues, setStartValues] = useState(() => ({ name: role.name, comment: role.comment ?? '' }));
  const [values, setValues] = useState(startValues);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);

  // configure › authority
  const [baseline, setBaseline] = useState(() => cloneGrants(stagedGrantsFor(role.id)));
  const [draft, setDraft] = useState(baseline);

  // configure › books
  const [bookDraft, setBookDraft] = useState(() => booksMap(role.id));

  const startEdit = () => {
    const v = { name: role.name, comment: role.comment ?? '' };
    setStartValues(v);
    setValues(v);
    setTouched({});
    setSubmitted(false);
    setView('edit');
  };
  const startConfigure = () => {
    const g = cloneGrants(stagedGrantsFor(role.id));
    setBaseline(g);
    setDraft(g);
    setView('configure');
  };
  const startBooks = () => {
    setBookDraft(booksMap(role.id));
    setView('books');
  };

  const { dialogs, askRecycle } = useSystemRoleActions({ includeView: false, onEdit: startEdit, onConfigure: startConfigure, onBooks: startBooks });

  const savedBooks = roleBooks(role.id);
  const editDirty = values.name !== startValues.name || values.comment !== startValues.comment;
  const configDirty = grantSummary(baseline, draft).total > 0;
  const booksDirty = view === 'books' && bookChanges(savedBooks, draftToBooks(bookDraft)).length > 0;
  const dirty = (view === 'edit' && editDirty) || (view === 'configure' && configDirty) || booksDirty;
  const { leave, dialog: leaveDialog } = useUnsavedChanges(dirty, { title: 'Discard changes?', description: 'Your changes to this role haven’t been saved. Discard them and leave?' });

  const search = q.trim().toLowerCase();
  const list = rolesView().filter((r) => !search || r.name.toLowerCase().includes(search));

  const exitMode = () => {
    setConfirmCancel(false);
    setView('record');
    if (mode) navigate(`${ROLES_BASE}/${role.id}`, { replace: true });
  };
  const cancel = () => (dirty ? setConfirmCancel(true) : exitMode());

  /* ---------- edit ---------- */
  const ownChange = role.staged ? role.id : stagedFor('role', role.id)?.id;
  const errors = {
    name: role.builtIn ? null : roleNameError(values.name, { exceptId: role.id, otherNames: stagedRoleNames(ownChange) }),
    comment: commentError(values.comment),
  };
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const change = (f) => (e) => setValues((s) => ({ ...s, [f]: e.target.value }));
  const blur = (f) => () => setTouched((t) => ({ ...t, [f]: true }));

  const saveEdit = () => {
    setSubmitted(true);
    if (errors.name || errors.comment) return;
    const data = { name: role.builtIn ? role.name : values.name.trim(), comment: values.comment.trim() };
    const same = (r) => r && r.name === data.name && (r.comment ?? '') === data.comment;
    if (same(role)) {
      toast('No changes to stage');
      return exitMode();
    }
    const staged = stagedFor('role', role.id);
    if (!role.staged && same(findRole(role.id)) && staged?.action === 'edit') {
      unstage(staged.id);
      toast('Back to the saved values — the staged edit was removed');
      return exitMode();
    }
    stage({ kind: 'role', action: 'edit', targetId: role.id, data });
    toast(`Changes to “${data.name}” staged`);
    exitMode();
  };

  /* ---------- configure › authority ---------- */
  const saveConfigure = () => {
    if (!configDirty) {
      toast('No changes to stage');
      return exitMode();
    }
    const staged = stagedFor('roleAuthorities', role.id);
    if (staged && grantSummary(authorityRecordFor(role.id)?.grants ?? [], draft).total === 0) {
      unstage(staged.id);
      toast('Back to the saved authorities — the staged change was removed');
      return exitMode();
    }
    stage({ kind: 'roleAuthorities', action: 'configure', targetId: role.id, data: { grants: cloneGrants(draft) } });
    toast(`Authorities for “${role.name}” staged`);
    exitMode();
  };

  /* ---------- configure › books (straight for approval, not staged) ---------- */
  const saveBooks = () => {
    if (bBlock) return;
    const n = submitBookAuthority(role.id, draftToBooks(bookDraft));
    toast(n ? `Book access for “${role.name}” submitted for approval` : 'No changes to submit');
    exitMode();
  };

  /* ---------- record ---------- */
  const status = roleStatus(role);
  const holders = usersWithRole(role.id);
  const rows = approvedAuthorityRows(role.id);
  const authRec = role.staged ? null : authorityRecordFor(role.id);
  const bookRec = role.staged ? null : bookAuthorityFor(role.id);
  const stagedRole = role.staged ? null : stagedFor('role', role.id);
  const stagedAuth = stagedFor('roleAuthorities', role.id);
  const saved = role.staged ? null : findRole(role.id);
  const books = allTradingBooks();
  const bookRows = savedBooks.map((g) => books.find((b) => b.id === g.bookId)).filter(Boolean);

  const activity = [
    ...toTimelineItems(role.activity, formatDateTime).map((t, i) => ({ ...t, at: role.activity[i].at })),
    // authority and book changes made after the role was set up
    ...extraActivity(authRec, 'auth', 'Authorities'),
    ...extraActivity(bookRec, 'books', 'Trading books'),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at)));

  const authorityColumns = [
    {
      key: 'code',
      header: 'Authority Code',
      sortable: true,
      render: (r) => (
        <Link to={`${AUTHORITIES_BASE}/${r.code}`} className="cell-link">
          <b className="ref">{r.code}</b>
        </Link>
      ),
    },
    { key: 'name', header: 'Authority Name', sortable: true },
    { key: 'category', header: 'Category', sortable: true },
    { key: 'privileges', header: 'Operational Privileges', wrap: true, render: (r) => r.privileges.join(', ') },
  ];

  const bookColumns = [
    {
      key: 'id',
      header: 'Book ID',
      sortable: true,
      render: (b) => (
        <Link to={`${BOOKS_BASE}/${b.id}`} className="cell-link">
          <b className="ref">{b.id}</b>
        </Link>
      ),
    },
    { key: 'name', header: 'Book Name', sortable: true, wrap: true },
    { key: 'baseCurrency', header: 'Currency', sortable: true },
  ];

  const stagedEditChanges = stagedRole?.action === 'edit' && saved
    ? [
        ['Name', saved.name, role.name],
        ['Comment', saved.comment || '—', role.comment || '—'],
      ].filter(([, from, to]) => from !== to)
    : [];
  const authSummary = stagedAuth ? grantSummary(authRec?.grants ?? [], stagedAuth.data.grants) : null;

  // Configure ▾ — Authority and Books, each blocked with its own reason; the whole button when both are blocked
  const configureAll = cBlock && bBlock ? (cBlock === bBlock ? cBlock : `${cBlock} ${bBlock}`) : null;
  const configureLabel = (
    <>
      <Settings2 size={14} />
      Configure
      <ChevronDown size={14} />
    </>
  );

  const headerActions =
    view === 'record' ? (
      <div className="country-actions">
        <Button block={false} className="btn--sm" disabled={Boolean(eBlock)} title={eBlock ?? undefined} onClick={startEdit}>
          <Pencil size={14} />
          Edit
        </Button>
        {configureAll ? (
          <Button block={false} variant="neutral" className="btn--sm" disabled title={configureAll}>
            {configureLabel}
          </Button>
        ) : (
          <Menu
            label={`Configure ${role.name}`}
            triggerClassName="btn btn--neutral btn--inline btn--sm role-configure"
            trigger={configureLabel}
            items={[
              { label: 'Authority', icon: KeyRound, disabled: Boolean(cBlock), disabledReason: cBlock, onClick: startConfigure },
              { label: 'Books', icon: BookLock, disabled: Boolean(bBlock), disabledReason: bBlock, onClick: startBooks },
            ]}
          />
        )}
      </div>
    ) : (
      <div className="country-actions">
        <Button block={false} variant="neutral" className="btn--sm" onClick={cancel}>
          Cancel
        </Button>
        <Button block={false} className="btn--sm" onClick={view === 'edit' ? saveEdit : view === 'configure' ? saveConfigure : saveBooks}>
          Save
        </Button>
      </div>
    );

  // the + shows the Create System Role form in place; back / Cancel return to this role
  if (creating) return <SystemRoleFormPage onCancel={() => setCreating(false)} />;

  const hero = (
    <RecordHero
      visual={<ShieldCheck size={26} strokeWidth={1.7} />}
      tag={role.id}
      title={role.name}
      subtitle={role.builtIn ? 'Built-in system role' : 'System role'}
      status={status}
    />
  );

  return (
    <div className="country-page role-page">
      <PageHeader
        backTo={ROLES_BASE}
        title={
          <span className="page-header__title-combo">
            System Role
            {view === 'record' && CAN_MODIFY_AUTHORITIES && (
              <IconButton label="New system role" variant="ghost" className="page-header__title-add" onClick={() => setCreating(true)}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={headerActions}
      />
      <AdminStagedBar />

      <div className="country-split">
        <aside className="country-mini" aria-label="System roles">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search roles…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((r) => {
              const current = r.id === role.id;
              const n = usersWithRole(r.id).length;
              return (
                <li key={r.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => !current && leave(`${ROLES_BASE}/${r.id}`)}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{r.name}</span>
                    </span>
                    <span className="picker__subtitle">
                      {n} user{n === 1 ? '' : 's'}
                      {r.staged ? ' · Staged' : ''}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No roles match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main">
          {view === 'record' && (
            <>
              {/* banners */}
              {!role.staged && <ApprovalBanner record={role} name={role.name} subject="role" store={rolesApproval} editTo={!eBlock} onEdit={startEdit} deactivateNote={RECYCLE_NOTE} />}
              {authRec && <ApprovalBanner record={authRec} name={`Authorities of ${role.name}`} subject="authority set" label="Authority changes" store={roleAuthoritiesApproval} editTo={!cBlock} onEdit={startConfigure} />}
              {bookRec && <ApprovalBanner record={bookRec} name={`Trading books of ${role.name}`} subject="book access" label="Book changes" store={bookAuthorityApproval} editTo={!bBlock} onEdit={startBooks} />}
              {role.staged && (
                <Callout tone="info" icon={Layers} title="Staged — not saved yet">
                  {role.copyOf ? `A copy of “${roleName(role.copyOf)}”. ` : ''}This new role exists only in your staged changes. Save all to submit it for approval; it can be configured once it’s saved.
                </Callout>
              )}
              {stagedRole?.action === 'edit' && (
                <Callout tone="info" icon={Layers} title="Staged — not saved yet">
                  Your edits to this role are staged. Save all to submit them for approval.
                  {stagedEditChanges.length > 0 && (
                    <ul className="approval__changes">
                      {stagedEditChanges.map(([field, from, to]) => (
                        <li key={field}>
                          <b>{field}:</b>
                          <span className="approval__from">{from}</span>
                          <ArrowRight size={12} />
                          <span className="approval__to">{to}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Callout>
              )}
              {stagedAuth && (
                <Callout tone="info" icon={KeyRound} title="Authorities staged">
                  {role.staged
                    ? `${authoritiesText(stagedAuth.data.grants.length)} copied from “${roleName(role.copyOf)}” are staged with this role.`
                    : `${authSummary.added} added · ${authSummary.changed} changed · ${authSummary.removed} removed — not saved yet. Save all to submit them for approval.`}
                </Callout>
              )}
              {stagedRole?.action === 'recycle' && (
                <Callout tone="danger" icon={Recycle} title="Staged for removal">
                  This role will be recycled once you save all and a second administrator approves. Undo it in the staged changes bar to keep it.
                </Callout>
              )}

              {hero}

              <FactCards
                facts={[
                  { label: 'Users', value: holders.length, icon: Users, tone: 'purple' },
                  { label: 'Authorities', value: rows.length, icon: KeyRound, tone: 'blue' },
                  { label: 'Created', value: roleDay(role.createdAt), icon: CalendarPlus, tone: 'green' },
                  { label: 'Last updated', value: roleDay(role.updatedAt), icon: History, tone: 'amber' },
                ]}
              />

              <DetailSection
                title="Role Information"
                fields={[
                  ['Name', role.name],
                  ['Assign', role.assign ? 'Yes' : 'No'],
                  ['Comment', role.comment || '—'],
                  ['Authority Information', `${authoritiesText(rows.length)} assigned`],
                ]}
              />

              <DetailSection title="Assigned Authorities">
                <DataTable columns={authorityColumns} rows={rows} rowKey="code" pageSize={10} compact empty={<EmptyState icon={KeyRound} title="No authorities configured" />} />
              </DetailSection>

              <DetailSection title="Activated Trading Books">
                <DataTable
                  columns={bookColumns}
                  rows={bookRows}
                  pageSize={10}
                  compact
                  empty={<EmptyState icon={BookLock} title="No trading books" description="Users with only this role can’t see any trading book." />}
                />
              </DetailSection>

              <DetailSection title="Users">
                {holders.length ? (
                  <div className="role-users">
                    {holders.map((u) => (
                      <Link key={u.id} to={`${USERS_BASE}/${u.id}`} className="code-link" title={u.username}>
                        {fullName(u)}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="muted-note">No users hold this role.</p>
                )}
              </DetailSection>

              <RecordActivity items={activity} />

              <section className="country-danger">
                <div>
                  <b>Recycle this role</b>
                  <small>Retires the role and keeps it for audit. Like any change, it’s staged and needs approval.</small>
                </div>
                <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" disabled={Boolean(rBlock)} title={rBlock ?? undefined} onClick={() => askRecycle(role)}>
                  <Trash2 size={14} />
                  Recycle role
                </Button>
              </section>
            </>
          )}

          {view === 'edit' && (
            <DetailSection title="Role Information">
              <div className="country-edit">
                <TextField
                  label="Name"
                  required={!role.builtIn}
                  readOnly={role.builtIn}
                  value={values.name}
                  maxLength={50}
                  onChange={change('name')}
                  onBlur={blur('name')}
                  error={errorFor('name')}
                />
                <div className="role-edit__note">{role.builtIn && <p className="muted-note">The built-in Admin role can’t be renamed.</p>}</div>
                <div className="role-edit__full">
                  <TextAreaField label="Comment" rows={3} value={values.comment} maxLength={255} onChange={change('comment')} onBlur={blur('comment')} error={errorFor('comment')} />
                  <p className="role-counter">{values.comment.length}/255</p>
                </div>
              </div>
            </DetailSection>
          )}

          {view === 'configure' && (
            <>
              {hero}
              <RoleAuthorityConfig grants={draft} baseline={baseline} onChange={setDraft} />
            </>
          )}

          {view === 'books' && (
            <>
              {hero}
              <RoleBooksConfig draft={bookDraft} saved={savedBooks} onChange={setBookDraft} />
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Discard changes?"
        message={
          view === 'configure'
            ? 'Your authority changes haven’t been staged. They’ll be thrown away.'
            : view === 'books'
              ? 'Your book changes haven’t been submitted. They’ll be thrown away.'
              : 'Your edits to this role haven’t been staged. They’ll be thrown away.'
        }
        confirmLabel="Discard"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={exitMode}
      />
      {leaveDialog}
      {dialogs}
    </div>
  );
}
