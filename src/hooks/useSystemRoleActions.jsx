import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ban, BookLock, CopyPlus, Eye, KeyRound, Pencil, Recycle } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import TextField from '../components/TextField.jsx';
import { useToast } from '../components/Toast.jsx';
import { CAN_MODIFY_AUTHORITIES, NO_MODIFY, ROLES_BASE, USERS_BASE, WAITING_APPROVAL } from '../data/adminAccess.js';
import { roleRecycleBlock, stage, stagedChanges, stagedFor } from '../data/adminStaging.js';
import { roleNameError } from '../data/systemRoles.js';
import { authorityRecordFor } from '../data/roleAuthorities.js';
import { bookAuthorityFor } from '../data/bookAuthorities.js';
import { fullName, usersWithRole } from '../data/users.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';

// dd/mm/yyyy for a record's ISO timestamp
export const roleDay = (iso) => (iso ? ddmmyyyy(iso.slice(0, 10)) : '—');

export const STAGED_RECYCLE = 'Staged for recycle — undo it in the staged changes bar first.';
export const NOT_SAVED_CONFIGURE = 'Save the role first, then configure it.';
export const NOT_SAVED_RECYCLE = 'Not saved yet — use Undo in the staged changes bar instead.';
export const NOT_SAVED_COPY = 'Save this role first, then copy it.';
export const ADMIN_RECYCLE = 'The built-in Admin role can’t be recycled.';
export const BOOKS_WAITING = 'A book change for this role is waiting for approval.';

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

// Configure › Authority
export function configureBlock(role) {
  if (!CAN_MODIFY_AUTHORITIES) return NO_MODIFY;
  if (role.staged) return NOT_SAVED_CONFIGURE;
  if (awaitingApproval(role) || authorityRecordFor(role.id)?.pending) return WAITING_APPROVAL;
  if (isStagedForRecycle(role)) return STAGED_RECYCLE;
  return null;
}

// Configure › Books (sent straight for approval, not staged)
export function booksBlock(role) {
  if (!CAN_MODIFY_AUTHORITIES) return NO_MODIFY;
  if (role.staged) return NOT_SAVED_CONFIGURE;
  if (bookAuthorityFor(role.id)?.pending) return BOOKS_WAITING;
  if (isStagedForRecycle(role)) return STAGED_RECYCLE;
  return null;
}

export function copyBlock(role) {
  if (!CAN_MODIFY_AUTHORITIES) return NO_MODIFY;
  if (role.staged) return NOT_SAVED_COPY;
  return null;
}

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
 * Row/page actions for system roles: View Details, Edit, Configure Authority, Configure Books, Save as New, Recycle.
 * Edit / Configure Authority / Save as New / Recycle only stage a change; Configure Books is sent for approval.
 * `onEdit` / `onConfigure` / `onBooks` replace navigation (the view page works in place). Render `dialogs` once.
 */
export default function useSystemRoleActions({ includeView = true, onEdit, onConfigure, onBooks } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [recycling, setRecycling] = useState(null);
  const [copying, setCopying] = useState(null);
  const [copyName, setCopyName] = useState('');
  const [copyTouched, setCopyTouched] = useState(false);

  const closeRecycle = useCallback(() => setRecycling(null), []);
  const closeCopy = useCallback(() => setCopying(null), []);

  const askRecycle = (role) => setRecycling(role);
  const askCopy = (role) => {
    setCopyName('');
    setCopyTouched(false);
    setCopying(role);
  };

  const itemsFor = (role) => {
    const edit = editBlock(role);
    const configure = configureBlock(role);
    const books = booksBlock(role);
    const copy = copyBlock(role);
    const recycle = recycleBlock(role);
    return [
      includeView && { label: 'View Details', icon: Eye, onClick: () => navigate(`${ROLES_BASE}/${role.id}`) },
      { label: 'Edit', icon: Pencil, disabled: Boolean(edit), disabledReason: edit, onClick: () => (onEdit ? onEdit(role) : navigate(`${ROLES_BASE}/${role.id}/edit`)) },
      {
        label: 'Configure Authority',
        icon: KeyRound,
        disabled: Boolean(configure),
        disabledReason: configure,
        onClick: () => (onConfigure ? onConfigure(role) : navigate(`${ROLES_BASE}/${role.id}/configure`)),
      },
      {
        label: 'Configure Books',
        icon: BookLock,
        disabled: Boolean(books),
        disabledReason: books,
        onClick: () => (onBooks ? onBooks(role) : navigate(`${ROLES_BASE}/${role.id}/books`)),
      },
      { label: 'Save as New', icon: CopyPlus, disabled: Boolean(copy), disabledReason: copy, onClick: () => askCopy(role) },
      { label: 'Recycle', icon: Recycle, danger: true, disabled: Boolean(recycle), disabledReason: recycle, onClick: () => askRecycle(role) },
    ].filter(Boolean);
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
    </>
  );

  return { itemsFor, dialogs, askRecycle, askCopy };
}
