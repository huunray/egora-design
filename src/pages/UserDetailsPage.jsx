import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Ban, CalendarPlus, Copy, History, KeyRound, Layers, MoreHorizontal, Pencil, Plus, Power, RotateCcw, SearchX, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import Callout from '../components/Callout.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import FactCards from '../components/FactCard.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import DataTable from '../components/DataTable.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { useToast } from '../components/Toast.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import useUserActions, { blockBlock, changeBlock, copyBlock, recycleBlock, stagedUserIdentities, toggleBlock } from '../hooks/useUserActions.jsx';
import { dmy, findUser, fullName, isMe, orgName, passwordResetDate, roleSummary, toUserValues, useUsers, usersApproval, validateUser } from '../data/users.js';
import { approvedPolicies } from '../data/policies.js';
import { findUserView, labelOf, savedIdOf, stage, stagedFor, useStaged, userStatus, usersView } from '../data/adminStaging.js';
import { roleName, useSystemRoles } from '../data/systemRoles.js';
import { approvedAuthorityRows, useRoleAuthorities } from '../data/roleAuthorities.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import { CAN_MODIFY_AUTHORITIES, USERS_BASE } from '../data/adminAccess.js';
import { formatDateTime } from '../utils/format.js';
import UserFormPage, { UserFields, toFormValues } from './UserFormPage.jsx';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './UserPages.css';

const day = (iso) => (iso ? ddmmyyyy(iso.slice(0, 10)) : '—');
const dash = (v) => (v === '' || v == null ? '—' : v);
const PASSWORD_DOTS = '••••••••••';

// Role · Authority Code · Authority Name · Category · Operational Privileges — from each role's APPROVED authorities
function authorityRows(roleIds) {
  return roleIds.flatMap((roleId) => approvedAuthorityRows(roleId).map((a) => ({ ...a, id: `${roleId}:${a.code}`, role: roleName(roleId) })));
}

const AUTHORITY_COLUMNS = [
  { key: 'role', header: 'Role', sortable: true },
  { key: 'code', header: 'Authority Code', sortable: true, render: (a) => <span className="user-code">{a.code}</span> },
  { key: 'name', header: 'Authority Name', sortable: true, wrap: true },
  { key: 'category', header: 'Category', sortable: true },
  { key: 'privileges', header: 'Operational Privileges', wrap: true, sortValue: (a) => a.privileges.join(', '), render: (a) => a.privileges.join(', ') },
];

/**
 * User view page — standard master/detail view: searchable user list on the left; header actions; banners; hero;
 * summary cards; Personal / Login / Authorities / System sections; Activity; Recycle. Edit happens in place
 * (`mode="edit"` opens straight into it; `?reset=1` opens Reset User Account). Every change is staged only.
 */
export default function UserDetailsPage({ mode }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  useUsers();
  useStaged();
  useSystemRoles();
  useRoleAuthorities();
  const [q, setQ] = useState('');
  const { dialogs, askToggle, askReset, askBlock, askRecycle, askCopy } = useUserActions({ includeView: false, onRecycled: () => navigate(USERS_BASE) });

  // a staged new user (STG-n) opens too; a recycled user is no longer listed but can still be opened from history
  const user = findUserView(id) ?? findUser(id);
  const editBlock = user ? changeBlock(user) : null;

  const [editing, setEditing] = useState(() => mode === 'edit' && Boolean(user) && !editBlock);
  const [values, setValues] = useState(() => (user ? toFormValues(user) : null));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const u = findUserView(id) ?? findUser(id);
    const startInEdit = mode === 'edit' && Boolean(u) && !changeBlock(u);
    setEditing(startInEdit);
    if (u) setValues(toFormValues(u));
    setTouched({});
    setSubmitted(false);
  }, [id, mode]);

  // ?reset=1 (from the Edit page's Blocked banner, or a link) opens Reset User Account once
  useEffect(() => {
    if (searchParams.get('reset') !== '1') return;
    const u = findUserView(id);
    if (u?.state === 'Blocked' && !changeBlock(u)) askReset(u);
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, searchParams]);

  const search = q.trim().toLowerCase();
  const list = usersView().filter((u) => !search || `${fullName(u)} ${u.username}`.toLowerCase().includes(search));

  const isSelf = isMe(user);
  const original = user ? toFormValues(user) : null;
  const dirty = editing && JSON.stringify(values) !== JSON.stringify(original);
  const errors = editing ? validateUser(values, user, stagedUserIdentities(user.id)) : {};
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f, v) => setValues((s) => ({ ...s, [f]: v }));
  const touch = (f) => setTouched((t) => (t[f] ? t : { ...t, [f]: true }));

  const viewPath = `${USERS_BASE}/${id}`;
  const finishEdit = () => (mode === 'edit' ? navigate(viewPath, { replace: true }) : setEditing(false));

  const saveEdit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    // your own roles can't change, whatever the form holds
    const data = toUserValues(isSelf ? { ...values, roleIds: user.roleIds } : values, user);
    const changed = Object.keys(data).some((k) => JSON.stringify(data[k]) !== JSON.stringify(user[k] === undefined ? (k === 'roleIds' ? [] : '') : user[k]));
    if (!changed) {
      toast('No changes to stage');
      return finishEdit();
    }
    stage({ kind: 'user', action: 'edit', targetId: user.id, data });
    toast(`Changes to ${user.username} staged`);
    finishEdit();
  };

  const { leave, dialog: unsavedDialog } = useUnsavedChanges(dirty, {
    onSave: saveEdit,
    saveLabel: 'Save',
    description: 'You have unsaved changes to this user. Save them (they’re staged), or discard them and leave.',
  });

  const startEdit = () => {
    setValues(toFormValues(user));
    setTouched({});
    setSubmitted(false);
    setEditing(true);
  };
  const cancelEdit = () => (mode === 'edit' ? leave(viewPath) : setEditing(false));
  const open = (u) => (editing ? leave(`${USERS_BASE}/${u.id}`) : navigate(`${USERS_BASE}/${u.id}`));

  const miniList = (
    <aside className="country-mini" aria-label="Users">
      <div className="country-mini__search">
        <SearchField value={q} onChange={setQ} placeholder="Search users…" className="picker__search" />
      </div>
      <ul className="country-mini__list">
        {list.map((u) => {
          const current = u.id === id;
          return (
            <li key={u.id}>
              <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => open(u)}>
                <span className="picker__title country-mini__name">
                  <span className="country-mini__name-text">{fullName(u) || u.username}</span>
                </span>
                <span className="picker__subtitle">{u.username}</span>
              </button>
            </li>
          );
        })}
        {list.length === 0 && <li className="country-mini__none">No users match “{q}”.</li>}
      </ul>
    </aside>
  );

  // a staged user that Save all just submitted: follow it to its saved id
  const savedId = !user && savedIdOf(id);
  if (savedId) return <Navigate to={`${USERS_BASE}/${savedId}`} replace />;

  // the + shows the New User form in place; back / Cancel return to this user
  if (creating) return <UserFormPage onCancel={() => setCreating(false)} />;

  if (!user) {
    return (
      <div className="country-page user-page">
        <PageHeader backTo={USERS_BASE} title="User" />
        <AdminStagedBar />
        <div className="country-split">
          {miniList}
          <div className="country-main">
            <Panel>
              <EmptyState icon={SearchX} title="User not found" description="It may have been recycled, or a staged user was undone. Pick another user from the list." />
            </Panel>
          </div>
        </div>
        {dialogs}
      </div>
    );
  }

  const status = userStatus(user);
  const staged = !user.staged ? stagedFor('user', user.id) : null;
  const retiring = staged?.action === 'recycle';
  const inactive = user.state === 'Inactive';
  const blocked = user.state === 'Blocked';
  const toggleReason = toggleBlock(user);
  const recycleReason = recycleBlock(user);
  const authorities = authorityRows(user.roleIds);
  const authorityCount = new Set(authorities.map((a) => a.code)).size;
  const roleNames = user.roleIds.map(roleName);
  const policies = approvedPolicies();
  const resetDate = passwordResetDate(user);
  const proxy = user.proxies?.[0];
  const today = new Date().toISOString().slice(0, 10);

  const menuItems = [
    blocked
      ? { label: 'Reset User Account', icon: RotateCcw, disabled: Boolean(editBlock), disabledReason: editBlock, onClick: () => askReset(user) }
      : { label: 'Block User', icon: Ban, disabled: Boolean(blockBlock(user)), disabledReason: blockBlock(user), onClick: () => askBlock(user) },
    { label: 'Save as New', icon: Copy, disabled: Boolean(copyBlock(user)), disabledReason: copyBlock(user), onClick: () => askCopy(user) },
  ].filter(Boolean);

  return (
    <div className="country-page user-page">
      <PageHeader
        backTo={USERS_BASE}
        title={
          <span className="page-header__title-combo">
            User
            {!editing && CAN_MODIFY_AUTHORITIES && (
              <IconButton label="New user" variant="ghost" className="page-header__title-add" onClick={() => setCreating(true)}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={
          <div className="country-actions">
            {editing ? (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={cancelEdit}>
                  Cancel
                </Button>
                <Button block={false} className="btn--sm" onClick={saveEdit}>
                  Save
                </Button>
              </>
            ) : (
              !user.retired && (
                <>
                  <Button block={false} className="btn--sm" disabled={Boolean(editBlock)} title={editBlock ?? undefined} onClick={startEdit}>
                    <Pencil size={14} />
                    Edit
                  </Button>
                  <Button block={false} variant="neutral" className="btn--sm" disabled={Boolean(toggleReason)} title={toggleReason ?? undefined} onClick={() => askToggle(user)}>
                    <Power size={14} />
                    {inactive ? 'Activate' : 'Deactivate'}
                  </Button>
                  <Menu label={`More actions for ${user.username}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={menuItems} />
                </>
              )
            )}
          </div>
        }
      />
      <AdminStagedBar />

      <div className="country-split">
        {miniList}

        <div className="country-main" key={user.id}>
          {/* ---------- banners ---------- */}
          {user.staged && (
            <Callout tone="info" icon={Layers} title="Staged — not saved yet">
              This new user exists only in your staged changes. Use <b>Save all for approval</b> to submit it, or Undo it in the staged changes.
            </Callout>
          )}
          {staged && !retiring && (
            <Callout tone="info" icon={Layers} title="Staged changes — not saved yet">
              {labelOf(staged)}. Nothing takes effect until you save all and a second administrator approves.
            </Callout>
          )}
          {retiring && (
            <Callout tone="warning" title="Staged for retirement">
              Once saved and approved, {user.username} can no longer sign in and won’t appear in user lists. Undo it in the staged changes to keep the user.
            </Callout>
          )}
          {user.retired && (
            <Callout tone="info" title="Retired">
              This user has been recycled: they can’t sign in and aren’t listed any more. Their history is kept for audit, and the username can’t be reused.
            </Callout>
          )}
          {!user.retired && inactive && (
            <Callout
              tone="warning"
              title="Inactive"
              actions={
                <Button variant="neutral" block={false} disabled={Boolean(toggleReason)} title={toggleReason ?? undefined} onClick={() => askToggle(user)}>
                  <Power size={15} />
                  Activate
                </Button>
              }
            >
              {user.username} has been deactivated and can’t sign in until the account is activated again.
            </Callout>
          )}
          {!user.retired && blocked && (
            <Callout
              tone="danger"
              title="Blocked"
              actions={
                <Button variant="neutral" block={false} disabled={Boolean(editBlock)} title={editBlock ?? undefined} onClick={() => askReset(user)}>
                  <RotateCcw size={15} />
                  Reset User Account
                </Button>
              }
            >
              {user.blockedReason || 'Blocked'}
              {user.blockedAt ? ` — blocked on ${formatDateTime(user.blockedAt)}` : ''}. {user.username} can’t sign in until an administrator resets the account.
            </Callout>
          )}
          {!user.staged && (
            <ApprovalBanner
              record={user}
              name={user.username}
              subject="user"
              store={usersApproval}
              editTo={!editBlock}
              onEdit={startEdit}
              deactivateNote="Once approved, the user is recycled: they can no longer sign in and won’t appear in user lists."
            />
          )}

          {editing ? (
            <UserFields layout="inline" values={values} set={set} touch={touch} errorFor={errorFor} isNew={false} isSelf={isSelf} existing={user} />
          ) : (
            <>
              <RecordHero
                visual={<UserRound size={26} strokeWidth={1.7} />}
                tag={user.username}
                title={fullName(user) || user.username}
                subtitle={roleNames.length ? roleNames.join(', ') : 'No system roles'}
                status={status}
              />

              <FactCards
                facts={[
                  { label: 'System roles', value: roleSummary(user.roleIds), icon: ShieldCheck, tone: 'purple' },
                  { label: 'Authorities', value: authorityCount.toLocaleString('en-US'), icon: KeyRound, tone: 'blue' },
                  { label: 'Created', value: day(user.createdAt), icon: CalendarPlus, tone: 'green' },
                  { label: 'Last updated', value: day(user.updatedAt), icon: History, tone: 'amber' },
                ]}
              />

              <DetailSection
                title="Personal Info"
                fields={[
                  ['First Name', dash(user.firstName)],
                  ['Last Name', dash(user.lastName)],
                  ['Email', dash(user.email)],
                  ['Mobile', user.mobile ? `${user.mobileCode} ${user.mobile}` : '—'],
                  ['Branch', dash(user.branch)],
                  ['Workspace ID', dash(user.workspaceId)],
                  ['Address', dash(user.address), { wide: true }],
                ]}
              />

              <DetailSection
                title="Login Info"
                fields={[
                  ['Username', user.username],
                  [
                    'Password',
                    <span className="user-password" key="pw">
                      {user.passwordHash ? PASSWORD_DOTS : '—'}
                      <small>{user.passwordHash ? (user.mustChangePassword ? 'Temporary — must be changed at next sign-in' : 'Hashed — never displayed') : 'Set when the user is approved'}</small>
                    </span>,
                  ],
                  [
                    'System Roles',
                    roleNames.length ? (
                      <ul className="user-roles" key="roles">
                        {roleNames.map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                    ) : (
                      '—'
                    ),
                    { wide: true },
                  ],
                  ['Account Status', user.retired ? 'Retired' : user.state],
                  ['Failed Sign-ins', String(user.failedLogins ?? 0)],
                  ['Last Login', user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Never'],
                ]}
              />

              <DetailSection
                title="Security & Access"
                fields={[
                  ['Processing Organization', (user.organisations ?? []).map(orgName).join(', ') || '—', { wide: true }],
                  ['Dormancy', user.dormancyDays == null ? `Policy default (${policies.maxInactivityDays} days)` : `Blocked after ${user.dormancyDays} days without a sign-in`],
                  ['Password Reset Frequency', user.passwordResetDays ? `Every ${user.passwordResetDays} days` : '—'],
                  ['Password Reset Date', resetDate ? dmy(resetDate) : 'Set when the user is approved'],
                  ['Enforce Password Reset', user.passwordResetRequired ? 'Yes' : 'No'],
                  [
                    'Proxy User',
                    proxy ? (
                      <Link key="proxy" to={`${USERS_BASE}/${proxy.userId}`} className="code-link">
                        {findUser(proxy.userId)?.username ?? proxy.userId}
                      </Link>
                    ) : (
                      'None'
                    ),
                  ],
                  ['Proxy Validity Period', proxy ? `${dmy(proxy.from)} – ${dmy(proxy.to)}${proxy.to < today ? ' (expired)' : ''}` : '—'],
                ]}
              />

              <DetailSection title="Authorities">
                <div className="user-authorities">
                  <DataTable
                    columns={AUTHORITY_COLUMNS}
                    rows={authorities}
                    pageSize={10}
                    compact
                    empty={<EmptyState icon={KeyRound} title="No authorities" description="This user’s roles don’t hold any approved authorities yet." />}
                  />
                </div>
              </DetailSection>

              <DetailSection
                title="System Info"
                fields={[
                  ['IP Address', dash(user.ipAddress)],
                  ['Host Name', dash(user.hostName)],
                ]}
              />

              <RecordActivity items={toTimelineItems(user.activity ?? [], formatDateTime)} />

              {!user.retired && (
                <section className="country-danger">
                  <div>
                    <b>Recycle this user</b>
                    <small>They can no longer sign in and won’t appear in user lists. Their history is kept for audit.</small>
                  </div>
                  <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" disabled={Boolean(recycleReason)} title={recycleReason ?? undefined} onClick={() => askRecycle(user)}>
                    <Trash2 size={14} />
                    Recycle user
                  </Button>
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {dialogs}
      {unsavedDialog}
    </div>
  );
}
