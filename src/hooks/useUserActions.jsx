import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, Copy, Eye, KeyRound, Pencil, Power, RotateCcw, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import Checkbox from '../components/Checkbox.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import { useToast } from '../components/Toast.jsx';
import { isStagedId, stage, stagedChanges, stagedFor } from '../data/adminStaging.js';
import { dismissTempPasswordNotice, protectedReason, toUserValues, useTempPasswordNotice, validateUser } from '../data/users.js';
import { approvedPolicies } from '../data/policies.js';
import { CAN_MODIFY_AUTHORITIES, NO_MODIFY, USERS_BASE, WAITING_APPROVAL } from '../data/adminAccess.js';
import { formatDateTime } from '../utils/format.js';

const STAGED_RETIRE = 'This user is staged for retirement. Undo it in the staged changes first.';
const RETIRED = 'This user has been recycled.';
const RECYCLE_TEXT =
  'The user is recycled, not permanently removed: they can no longer sign in and won’t appear in user lists, but their history is kept for audit and the username can’t be reused.';

// { username, email } of every user staged but not saved yet (except `exceptId`), so two staged users can't clash
export const stagedUserIdentities = (exceptId) =>
  stagedChanges()
    .filter((c) => c.kind === 'user' && (!exceptId || (c.id !== exceptId && c.targetId !== exceptId)))
    .map((c) => ({ username: c.data.username, email: c.data.email }));

const stagedRetirement = (u) => !u.staged && stagedFor('user', u.id)?.action === 'recycle';

// Why a change can't be made to this user right now (or null). Shared by every action and the Edit button.
export function changeBlock(u) {
  if (!CAN_MODIFY_AUTHORITIES) return NO_MODIFY;
  if (u.retired) return RETIRED;
  if (u.status === 'Pending approval') return WAITING_APPROVAL;
  if (stagedRetirement(u)) return STAGED_RETIRE;
  return null;
}

// Deactivating also refuses your own account and the last active Admin
export const toggleBlock = (u) => changeBlock(u) || (u.state !== 'Inactive' ? protectedReason(u) : null);
export const recycleBlock = (u) => {
  if (!CAN_MODIFY_AUTHORITIES) return NO_MODIFY;
  if (u.retired) return RETIRED;
  if (u.status === 'Pending approval') return WAITING_APPROVAL;
  if (stagedRetirement(u)) return 'Already staged for retirement.';
  return protectedReason(u);
};
export const copyBlock = (u) => (!CAN_MODIFY_AUTHORITIES ? NO_MODIFY : null);
// Blocking (by hand) is for active users only, and never your own account or the last active Admin
export const blockBlock = (u) => changeBlock(u) || (u.state !== 'Active' ? `Only an active user can be blocked (this one is ${u.state.toLowerCase()}).` : protectedReason(u));

const EMPTY_COPY = { username: '', firstName: '', lastName: '', email: '', ipAddress: '' };

/**
 * Row / page actions for users: View, Edit, Activate / Deactivate, Save as New, Block User (active users) or Reset
 * User Account (blocked users) and Recycle. Every action only STAGES a change; Save all submits it for approval.
 * Also shows the one-time temporary password after an approved reset. Render `dialogs` once.
 */
export default function useUserActions({ includeView = true, onRecycled } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const notice = useTempPasswordNotice();
  const [toggling, setToggling] = useState(null);
  const [resetting, setResetting] = useState(null);
  const [resetPassword, setResetPassword] = useState(true);
  const [blocking, setBlocking] = useState(null);
  const [blockReason, setBlockReason] = useState('');
  const [blockTried, setBlockTried] = useState(false);
  const [recycling, setRecycling] = useState(null);
  const [copying, setCopying] = useState(null);
  const [copy, setCopy] = useState(EMPTY_COPY);
  const [copyTried, setCopyTried] = useState(false);

  const closeToggle = useCallback(() => setToggling(null), []);
  const closeReset = useCallback(() => setResetting(null), []);
  const closeBlock = useCallback(() => setBlocking(null), []);
  const closeRecycle = useCallback(() => setRecycling(null), []);
  const closeCopy = useCallback(() => setCopying(null), []);

  const askToggle = (u) => setToggling(u);
  const askReset = (u) => {
    setResetPassword(true);
    setResetting(u);
  };
  const askRecycle = (u) => setRecycling(u);
  const askBlock = (u) => {
    setBlockReason('');
    setBlockTried(false);
    setBlocking(u);
  };
  const askCopy = (u) => {
    setCopy({ ...EMPTY_COPY, ipAddress: u.ipAddress ?? '' });
    setCopyTried(false);
    setCopying(u);
  };

  const itemsFor = (u) => {
    const block = changeBlock(u);
    const inactive = u.state === 'Inactive';
    return [
      includeView && { label: 'View Details', icon: Eye, onClick: () => navigate(`${USERS_BASE}/${u.id}`) },
      { label: 'Edit User', icon: Pencil, disabled: Boolean(block), disabledReason: block, onClick: () => navigate(`${USERS_BASE}/${u.id}/edit`) },
      { label: inactive ? 'Activate' : 'Deactivate', icon: Power, disabled: Boolean(toggleBlock(u)), disabledReason: toggleBlock(u), onClick: () => askToggle(u) },
      { label: 'Save as New', icon: Copy, disabled: Boolean(copyBlock(u)), disabledReason: copyBlock(u), onClick: () => askCopy(u) },
      u.state === 'Blocked'
        ? { label: 'Reset User Account', icon: RotateCcw, disabled: Boolean(block), disabledReason: block, onClick: () => askReset(u) }
        : { label: 'Block User', icon: Ban, disabled: Boolean(blockBlock(u)), disabledReason: blockBlock(u), onClick: () => askBlock(u) },
      { label: 'Recycle User', icon: Trash2, danger: true, disabled: Boolean(recycleBlock(u)), disabledReason: recycleBlock(u), onClick: () => askRecycle(u) },
    ].filter(Boolean);
  };

  /* ---------- activate / deactivate ---------- */
  const activating = toggling?.state === 'Inactive';
  const confirmToggle = () => {
    const u = toggling;
    stage({ kind: 'user', action: activating ? 'activate' : 'deactivate', targetId: u.id, data: { state: activating ? 'Active' : 'Inactive' } });
    toast(`${activating ? 'Activation' : 'Deactivation'} of ${u.username} staged`);
    setToggling(null);
  };

  /* ---------- reset user account ---------- */
  const confirmReset = () => {
    const u = resetting;
    stage({
      kind: 'user',
      action: 'reset',
      targetId: u.id,
      data: { state: 'Active', failedLogins: 0, blockedReason: '', blockedAt: null, lastLoginAt: new Date().toISOString(), resetPassword },
    });
    toast(`Account reset staged for ${u.username}`);
    setResetting(null);
  };

  /* ---------- block (by hand, with a reason) ---------- */
  const confirmBlock = () => {
    setBlockTried(true);
    const reason = blockReason.trim();
    if (!reason) return;
    const u = blocking;
    stage({ kind: 'user', action: 'block', targetId: u.id, data: { state: 'Blocked', blockedReason: reason, blockedAt: new Date().toISOString() } });
    toast(`Block of ${u.username} staged`);
    setBlocking(null);
  };

  /* ---------- recycle ---------- */
  const confirmRecycle = () => {
    const u = recycling;
    stage({ kind: 'user', action: 'recycle', targetId: u.id, data: {} });
    // a user that only exists as a staged create simply goes away
    toast(isStagedId(u.id) ? `${u.username} removed from the staged changes` : `Recycling of ${u.username} staged`);
    setRecycling(null);
    if (isStagedId(u.id)) onRecycled?.(u);
  };

  /* ---------- save as new ---------- */
  const enforceIp = approvedPolicies().enforceIpByUser;
  const copyValues = copying && {
    firstName: copy.firstName,
    lastName: copy.lastName,
    email: copy.email,
    mobileCode: copying.mobileCode || '+234',
    mobile: '',
    branch: copying.branch ?? '',
    workspaceId: copying.workspaceId ?? '',
    address: '',
    username: copy.username,
    password: '',
    roleIds: [...copying.roleIds],
    ipAddress: enforceIp ? copy.ipAddress : '',
    hostName: '',
  };
  const copyErrors = (() => {
    if (!copyValues) return {};
    const all = validateUser(copyValues, null, stagedUserIdentities(null));
    const keep = ['username', 'firstName', 'lastName', 'email', 'roleIds', ...(enforceIp ? ['ipAddress'] : [])];
    return Object.fromEntries(Object.entries(all).filter(([k]) => keep.includes(k)));
  })();
  const copyError = (f) => (copyTried && copyErrors[f]) || undefined;
  const setCopyField = (f) => (e) => setCopy((s) => ({ ...s, [f]: e.target.value }));
  const confirmCopy = () => {
    setCopyTried(true);
    if (Object.keys(copyErrors).length) return;
    const src = copying;
    // roles, organisations, proxies, branch and settings are copied — never the password (a one-time temporary
    // password is generated when the copy is approved)
    const change = stage({
      kind: 'user',
      action: 'create',
      data: {
        ...toUserValues(copyValues, null),
        passwordHash: null,
        organisations: [...(src.organisations ?? ['MERISTEM'])],
        proxies: [...(src.proxies ?? [])],
        dormancyDays: src.dormancyDays ?? null,
        passwordResetDays: src.passwordResetDays ?? approvedPolicies().pwExpirationDays,
        passwordResetRequired: src.passwordResetRequired ?? approvedPolicies().pwEnforceReset,
      },
    });
    toast(`${change.data.username} staged as a copy of ${src.username}`);
    setCopying(null);
    navigate(`${USERS_BASE}/${change.id}`);
  };

  const dialogs = (
    <>
      <ConfirmDialog
        open={Boolean(toggling)}
        tone="primary"
        title={toggling ? `${activating ? 'Activate' : 'Deactivate'} ${toggling.username}?` : ''}
        message={
          toggling &&
          (activating
            ? `${toggling.username} will be able to sign in again. The change is staged — Save all submits it for approval.`
            : `${toggling.username} won’t be able to sign in until the account is activated again. The change is staged — Save all submits it for approval.`)
        }
        confirmLabel={activating ? 'Activate' : 'Deactivate'}
        onCancel={closeToggle}
        onConfirm={confirmToggle}
      />

      <Modal
        open={Boolean(resetting)}
        onClose={closeReset}
        icon={RotateCcw}
        title={resetting ? `Reset ${resetting.username}’s account?` : ''}
        description="The account is unblocked, the failed sign-in count goes back to 0 and the dormancy timer restarts. The reset is staged — Save all submits it for approval."
        actions={
          <>
            <Button variant="neutral" block={false} onClick={closeReset}>
              Cancel
            </Button>
            <Button block={false} onClick={confirmReset}>
              Reset account
            </Button>
          </>
        }
      >
        {resetting && (
          <div className="user-dialog">
            {resetting.blockedReason && (
              <p className="user-dialog__note">
                Blocked{resetting.blockedAt ? ` on ${formatDateTime(resetting.blockedAt)}` : ''}: {resetting.blockedReason}.
              </p>
            )}
            <Checkbox label="Also reset the password" checked={resetPassword} onChange={(e) => setResetPassword(e.target.checked)} />
            <p className="user-dialog__note">
              {resetPassword
                ? 'A one-time temporary password is generated on approval and shown once. The user must change it at their next sign-in.'
                : 'The user keeps their current password.'}
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(blocking)}
        onClose={closeBlock}
        icon={Ban}
        tone="danger"
        title={blocking ? `Block ${blocking.username}?` : ''}
        description="The user can’t sign in until an administrator resets the account. The block is staged — Save all submits it for approval."
        actions={
          <>
            <Button variant="neutral" block={false} onClick={closeBlock}>
              Cancel
            </Button>
            <Button variant="danger" block={false} onClick={confirmBlock}>
              Block user
            </Button>
          </>
        }
      >
        <TextAreaField label="Reason" required rows={3} maxLength={255} value={blockReason} onChange={(e) => setBlockReason(e.target.value)} error={blockTried && !blockReason.trim() ? 'Enter the reason for blocking this user.' : undefined} />
      </Modal>

      <ConfirmDialog
        open={Boolean(recycling)}
        title={recycling ? `Recycle ${recycling.username}?` : ''}
        message={RECYCLE_TEXT}
        confirmLabel="Recycle user"
        onCancel={closeRecycle}
        onConfirm={confirmRecycle}
      />

      <Modal
        open={Boolean(copying)}
        onClose={closeCopy}
        icon={Copy}
        size="md"
        title={copying ? `Save ${copying.username} as a new user` : ''}
        description="The new user gets the same system roles, organisations, proxies, branch and settings. The password is not copied: a one-time temporary password is generated when the new user is approved."
        actions={
          <>
            <Button variant="neutral" block={false} onClick={closeCopy}>
              Cancel
            </Button>
            <Button block={false} onClick={confirmCopy}>
              Save as New
            </Button>
          </>
        }
      >
        {copying && (
          <div className="user-dialog user-dialog--grid">
            <div className="user-dialog__full">
              <TextField label="Username" required value={copy.username} onChange={setCopyField('username')} error={copyError('username')} autoComplete="off" />
            </div>
            <TextField label="First Name" required value={copy.firstName} onChange={setCopyField('firstName')} error={copyError('firstName')} />
            <TextField label="Last Name" required value={copy.lastName} onChange={setCopyField('lastName')} error={copyError('lastName')} />
            <div className="user-dialog__full">
              <TextField label="Email" required type="email" value={copy.email} onChange={setCopyField('email')} error={copyError('email')} />
            </div>
            {enforceIp && (
              <div className="user-dialog__full">
                <TextField label="IP Address" required value={copy.ipAddress} onChange={setCopyField('ipAddress')} error={copyError('ipAddress')} />
              </div>
            )}
            {copyError('roleIds') && (
              <div className="user-dialog__full">
                <p className="field__error">{copyErrors.roleIds}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <TempPasswordNotice notice={notice} />
    </>
  );

  return { itemsFor, dialogs, askToggle, askReset, askBlock, askRecycle, askCopy };
}

// Escape / the scrim must not lose a password that can only be shown once: the dialog closes with its button only
const keepOpen = () => {};

function TempPasswordNotice({ notice }) {
  const toast = useToast();
  if (!notice) return null;
  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(notice.password);
      toast('Temporary password copied');
    } catch {
      toast('Copy it by hand — the clipboard isn’t available');
    }
  };
  return (
    <Modal
      open
      onClose={keepOpen}
      icon={KeyRound}
      tone="warning"
      title={`Temporary password for ${notice.username}`}
      description="Shown once — it can’t be displayed again. Give it to the user securely; they must change it at their next sign-in."
      actions={
        <Button block={false} onClick={dismissTempPasswordNotice}>
          I’ve noted it
        </Button>
      }
    >
      <div className="temp-password">
        <code className="temp-password__value">{notice.password}</code>
        <Button variant="neutral" block={false} className="btn--sm" onClick={copyPassword}>
          <Copy size={14} />
          Copy
        </Button>
      </div>
    </Modal>
  );
}
