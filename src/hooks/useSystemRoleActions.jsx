import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ban, CopyPlus, Eye, KeyRound, ListChecks, Pencil, Recycle, UserPlus, Users } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import TextField from '../components/TextField.jsx';
import Drawer from '../components/Drawer.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusPill from '../components/StatusPill.jsx';
import LookupField from '../components/LookupField.jsx';
import { useToast } from '../components/Toast.jsx';
import { CAN_MODIFY_AUTHORITIES, NO_MODIFY, ROLES_BASE, USERS_BASE, WAITING_APPROVAL } from '../data/adminAccess.js';
import { findUserView, roleRecycleBlock, stage, stagedChanges, stagedFor, userStatus, usersView } from '../data/adminStaging.js';
import { roleNameError } from '../data/systemRoles.js';
import { approvedAuthorityRows, authorityRecordFor } from '../data/roleAuthorities.js';
import { fullName, isMe, usersWithRole } from '../data/users.js';
import { formatDateTime } from '../utils/format.js';
import { changeBlock } from './useUserActions.jsx';
import { ddmmyyyy } from '../data/holidayCalendars.js';

// dd/mm/yyyy for a record's ISO timestamp
export const roleDay = (iso) => (iso ? ddmmyyyy(iso.slice(0, 10)) : '—');

export const STAGED_RECYCLE = 'Staged for recycle — undo it in the staged changes bar first.';
export const NOT_SAVED_CONFIGURE = 'Save this role first — authorities can be configured once it’s saved.';
export const NOT_SAVED_RECYCLE = 'Not saved yet — use Undo in the staged changes bar instead.';
export const NOT_SAVED_COPY = 'Save this role first, then copy it.';
export const ADMIN_RECYCLE = 'The built-in Admin role can’t be recycled.';

// names of roles staged but not saved yet (creates and renames), optionally leaving one staged change out
export const stagedRoleNames = (exceptChangeId) =>
  stagedChanges()
    .filter((c) => c.kind === 'role' && c.action !== 'recycle' && c.data.name && c.id !== exceptChangeId)
    .map((c) => c.data.name);

const isStagedForRecycle = (role) => stagedFor('role', role.id)?.action === 'recycle';
const awaitingApproval = (role) => Boolean(role.pending) || role.status === 'Pending approval';

/* Why an action is blocked for a role (null = allowed). Shared by the row menu and the view page. */
export function editBlock(role) {
  if (!CAN_MODIFY_AUTHORITIES) return NO_MODIFY;
  if (awaitingApproval(role)) return WAITING_APPROVAL;
  if (isStagedForRecycle(role)) return STAGED_RECYCLE;
  return null;
}

export function configureBlock(role) {
  if (!CAN_MODIFY_AUTHORITIES) return NO_MODIFY;
  if (role.staged) return NOT_SAVED_CONFIGURE;
  if (awaitingApproval(role) || authorityRecordFor(role.id)?.pending) return WAITING_APPROVAL;
  if (isStagedForRecycle(role)) return STAGED_RECYCLE;
  return null;
}

export function copyBlock(role) {
  if (!CAN_MODIFY_AUTHORITIES) return NO_MODIFY;
  if (role.staged) return NOT_SAVED_COPY;
  return null;
}

// Assign adds this role to users; only roles marked Assign = Yes can be given out
export function assignBlock(role) {
  if (!CAN_MODIFY_AUTHORITIES) return NO_MODIFY;
  if (!role.assign) return 'This role can’t be assigned (Assign is No).';
  if (role.staged) return 'Save this role first, then assign users to it.';
  if (awaitingApproval(role)) return WAITING_APPROVAL;
  if (isStagedForRecycle(role)) return STAGED_RECYCLE;
  return null;
}

// users holding the role, staged changes included
const holdersOf = (role) => usersView().filter((u) => u.roleIds.includes(role.id));

// blocks that disable the Recycle action outright; users holding the role are explained in the dialog instead
export function recycleBlock(role) {
  if (!CAN_MODIFY_AUTHORITIES) return NO_MODIFY;
  if (role.builtIn) return ADMIN_RECYCLE;
  if (role.staged) return NOT_SAVED_RECYCLE;
  if (isStagedForRecycle(role)) return 'Already staged for recycle.';
  if (awaitingApproval(role)) return WAITING_APPROVAL;
  return null;
}

const copyOf = (list) => (list ?? []).map((x) => (typeof x === 'object' && x !== null ? { ...x, privileges: x.privileges ? [...x.privileges] : x.privileges } : x));

/**
 * Row/page actions for system roles: View Details, Edit, Configure Authorities, Save as New, Recycle.
 * Every action only stages a change. `onEdit` / `onConfigure` replace navigation (the view page edits in place).
 * Render `dialogs` once.
 */
export default function useSystemRoleActions({ includeView = true, onEdit, onConfigure } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [recycling, setRecycling] = useState(null);
  const [copying, setCopying] = useState(null);
  const [copyName, setCopyName] = useState('');
  const [copyTouched, setCopyTouched] = useState(false);
  const [viewingUsers, setViewingUsers] = useState(null);
  const [showingAuth, setShowingAuth] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [assignIds, setAssignIds] = useState([]);
  const [assignTried, setAssignTried] = useState(false);

  const closeRecycle = useCallback(() => setRecycling(null), []);
  const closeCopy = useCallback(() => setCopying(null), []);
  const closeUsers = useCallback(() => setViewingUsers(null), []);
  const closeAuth = useCallback(() => setShowingAuth(null), []);
  const closeAssign = useCallback(() => setAssigning(null), []);

  const askRecycle = (role) => setRecycling(role);
  const askUsers = (role) => setViewingUsers(role);
  const askAuthorities = (role) => setShowingAuth(role);
  const askAssign = (role) => {
    setAssignIds([]);
    setAssignTried(false);
    setAssigning(role);
  };
  const askCopy = (role) => {
    setCopyName('');
    setCopyTouched(false);
    setCopying(role);
  };

  const itemsFor = (role) => {
    const edit = editBlock(role);
    const configure = configureBlock(role);
    const copy = copyBlock(role);
    const recycle = recycleBlock(role);
    const assign = assignBlock(role);
    return [
      includeView && { label: 'View Details', icon: Eye, onClick: () => navigate(`${ROLES_BASE}/${role.id}`) },
      { label: 'View Users', icon: Users, onClick: () => askUsers(role) },
      { label: 'Assign Users', icon: UserPlus, disabled: Boolean(assign), disabledReason: assign, onClick: () => askAssign(role) },
      { label: 'Show Authorities', icon: ListChecks, onClick: () => askAuthorities(role) },
      { label: 'Edit', icon: Pencil, disabled: Boolean(edit), disabledReason: edit, onClick: () => (onEdit ? onEdit(role) : navigate(`${ROLES_BASE}/${role.id}/edit`)) },
      {
        label: 'Configure Authorities',
        icon: KeyRound,
        disabled: Boolean(configure),
        disabledReason: configure,
        onClick: () => (onConfigure ? onConfigure(role) : navigate(`${ROLES_BASE}/${role.id}/configure`)),
      },
      { label: 'Save as New', icon: CopyPlus, disabled: Boolean(copy), disabledReason: copy, onClick: () => askCopy(role) },
      { label: 'Recycle', icon: Recycle, danger: true, disabled: Boolean(recycle), disabledReason: recycle, onClick: () => askRecycle(role) },
    ].filter(Boolean);
  };

  /* ---------- View Users / Show Authorities ---------- */
  const viewedHolders = viewingUsers ? holdersOf(viewingUsers) : [];
  const shownAuthorities = showingAuth ? approvedAuthorityRows(showingAuth.id) : [];
  const openUser = (u) => {
    closeUsers();
    navigate(`${USERS_BASE}/${u.id}`);
  };
  const configureFromDrawer = () => {
    const role = showingAuth;
    closeAuth();
    onConfigure ? onConfigure(role) : navigate(`${ROLES_BASE}/${role.id}/configure`);
  };

  /* ---------- Assign Users ---------- */
  // users who can take the role now: not holding it, not your own account, nothing waiting on them
  const canAssignTo = (u) => {
    const view = findUserView(u.id) ?? u;
    return Boolean(assigning) && !view.roleIds.includes(assigning.id) && !isMe(u) && !changeBlock(view);
  };
  const confirmAssign = () => {
    setAssignTried(true);
    if (!assignIds.length) return;
    for (const id of assignIds) {
      const u = findUserView(id);
      if (u) stage({ kind: 'user', action: 'edit', targetId: id, data: { roleIds: [...u.roleIds, assigning.id] } });
    }
    toast(`“${assigning.name}” assigned to ${assignIds.length} user${assignIds.length === 1 ? '' : 's'} — staged`);
    setAssigning(null);
  };

  /* ---------- Recycle ---------- */
  const holders = recycling ? usersWithRole(recycling.id) : [];
  const recycleReason = recycling ? roleRecycleBlock(recycling) : null;

  const confirmRecycle = () => {
    stage({ kind: 'role', action: 'recycle', targetId: recycling.id });
    toast(`Recycling “${recycling.name}” staged`);
    setRecycling(null);
  };

  /* ---------- Save as New ---------- */
  const copyError = copying ? roleNameError(copyName, { otherNames: stagedRoleNames(), max: 60 }) : null;

  const confirmCopy = (e) => {
    e?.preventDefault();
    setCopyTouched(true);
    if (copyError) return;
    const src = copying;
    const name = copyName.trim();
    const c = stage({ kind: 'role', action: 'create', data: { name, comment: src.comment ?? '', assign: src.assign ?? false, copyOf: src.id } });
    const rec = authorityRecordFor(src.id);
    if (rec && (rec.grants.length || rec.wildcards?.length)) {
      stage({
        kind: 'roleAuthorities',
        action: 'configure',
        targetId: c.id,
        data: { grants: copyOf(rec.grants), wildcards: copyOf(rec.wildcards), functions: [...(rec.functions ?? [])] },
      });
    }
    toast(`“${name}” staged as a copy of “${src.name}”`);
    setCopying(null);
  };

  const dialogs = (
    <>
      {recycling && recycleReason ? (
        <Modal
          open
          onClose={closeRecycle}
          size="md"
          icon={Ban}
          tone="danger"
          title={`Can’t recycle “${recycling.name}”`}
          description={holders.length ? `${holders.length === 1 ? 'A user holds' : `${holders.length} users hold`} this role. Move them to another role first in Users, then recycle it.` : recycleReason}
          actions={
            <>
              {holders.length > 0 && (
                <Button variant="neutral" block={false} onClick={() => navigate(USERS_BASE)}>
                  Open Users
                </Button>
              )}
              <Button block={false} onClick={closeRecycle}>
                Close
              </Button>
            </>
          }
        >
          {holders.length > 0 && (
            <ul className="role-holders">
              {holders.map((u) => (
                <li key={u.id}>
                  <Link to={`${USERS_BASE}/${u.id}`} onClick={closeRecycle}>
                    {fullName(u)}
                  </Link>
                  <span className="muted">{u.username}</span>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      ) : (
        <ConfirmDialog
          open={Boolean(recycling)}
          title={recycling ? `Recycle “${recycling.name}”?` : ''}
          message="The role will be retired and kept for audit. This is staged — it takes effect once you save all and a second administrator approves."
          confirmLabel="Recycle"
          onCancel={closeRecycle}
          onConfirm={confirmRecycle}
        />
      )}

      <Modal
        open={Boolean(copying)}
        onClose={closeCopy}
        icon={CopyPlus}
        title={copying ? `Save “${copying.name}” as new` : ''}
        description="The copy gets this role’s comment, Assign setting and authorities. Users are never copied."
        actions={
          <>
            <Button variant="neutral" block={false} onClick={closeCopy}>
              Cancel
            </Button>
            <Button block={false} onClick={confirmCopy}>
              Save
            </Button>
          </>
        }
      >
        <form onSubmit={confirmCopy} noValidate>
          <TextField
            label="New role name"
            required
            value={copyName}
            maxLength={60}
            onChange={(e) => setCopyName(e.target.value)}
            onBlur={() => setCopyTouched(true)}
            error={(copyTouched && copyError) || undefined}
            placeholder="e.g. Senior Trader"
          />
        </form>
      </Modal>

      <Drawer
        open={Boolean(viewingUsers)}
        onClose={closeUsers}
        title={viewingUsers ? `Users · ${viewingUsers.name}` : ''}
        subtitle={viewingUsers ? `${viewedHolders.length} user${viewedHolders.length === 1 ? '' : 's'} hold this role` : ''}
      >
        {viewingUsers && (
          <div className="role-drawer">
            <DataTable
              columns={[
                {
                  key: 'name',
                  header: 'User',
                  sortable: true,
                  sortValue: (u) => fullName(u).toLowerCase(),
                  render: (u) => (
                    <span className="role-drawer__user">
                      <Link to={`${USERS_BASE}/${u.id}`} className="cell-link" onClick={(e) => (e.stopPropagation(), closeUsers())}>
                        {fullName(u) || u.username}
                      </Link>
                      <small>{u.username}</small>
                    </span>
                  ),
                },
                { key: 'status', header: 'Status', sortable: true, sortValue: userStatus, render: (u) => <StatusPill status={userStatus(u)} /> },
                { key: 'lastLoginAt', header: 'Last Login', sortable: true, sortValue: (u) => u.lastLoginAt ?? '', render: (u) => (u.lastLoginAt ? formatDateTime(u.lastLoginAt) : <span className="muted">Never</span>) },
              ]}
              rows={viewedHolders}
              pageSize={10}
              compact
              onRowClick={openUser}
              empty={<EmptyState icon={Users} title="No users hold this role" description={assignBlock(viewingUsers) ? undefined : 'Use Assign Users to give it to someone.'} />}
            />
          </div>
        )}
      </Drawer>

      <Drawer
        open={Boolean(showingAuth)}
        onClose={closeAuth}
        title={showingAuth ? `Authorities · ${showingAuth.name}` : ''}
        subtitle={showingAuth ? `${shownAuthorities.length} approved ${shownAuthorities.length === 1 ? 'authority' : 'authorities'}` : ''}
        footer={
          showingAuth && (
            <div className="role-drawer__foot">
              <span>Only approved authorities are listed.</span>
              <Button block={false} variant="neutral" className="btn--sm" disabled={Boolean(configureBlock(showingAuth))} title={configureBlock(showingAuth) ?? undefined} onClick={configureFromDrawer}>
                <KeyRound size={14} />
                Configure Authorities
              </Button>
            </div>
          )
        }
      >
        {showingAuth && (
          <div className="role-drawer">
            <DataTable
              columns={[
                { key: 'code', header: 'Authority', sortable: true, render: (a) => <span className="role-drawer__user"><b className="ref">{a.code}</b><small>{a.name}</small></span> },
                { key: 'privileges', header: 'Privileges', wrap: true, sortValue: (a) => a.privileges.length, render: (a) => a.privileges.join(', ') },
              ]}
              rows={shownAuthorities}
              rowKey="code"
              pageSize={12}
              compact
              empty={<EmptyState icon={KeyRound} title="No authorities configured" description="Use Configure Authorities to give this role access." />}
            />
          </div>
        )}
      </Drawer>

      <Modal
        open={Boolean(assigning)}
        onClose={closeAssign}
        icon={UserPlus}
        title={assigning ? `Assign “${assigning.name}”` : ''}
        description="The role is added to each user you pick, on top of the roles they already hold. Each change is staged — Save all submits it for approval."
        actions={
          <>
            <Button variant="neutral" block={false} onClick={closeAssign}>
              Cancel
            </Button>
            <Button block={false} onClick={confirmAssign}>
              Assign
            </Button>
          </>
        }
      >
        {assigning && (
          <LookupField
            label="Users"
            required
            multiple
            lookup="user"
            value={assignIds}
            filter={canAssignTo}
            onChange={setAssignIds}
            placeholder="Select users"
            error={assignTried && !assignIds.length ? 'Pick at least one user.' : undefined}
          />
        )}
      </Modal>
    </>
  );

  return { itemsFor, dialogs, askRecycle, askCopy, askUsers, askAuthorities, askAssign };
}
