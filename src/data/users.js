import { useSyncExternalStore } from 'react';
import { createApprovalStore } from './approvalStore.js';
import { ADMIN_ROLE_ID, ME_USERNAME } from './adminAccess.js';
import { findRole, roleName } from './systemRoles.js';
import { approvedPolicies } from './policies.js';
import { generateTempPassword, hashPassword, passwordProblems } from './passwords.js';
import { recordChange, recordProcess } from './auditTrail.js';
import { findEntity, withRole } from './legalEntities.js';

/*
 * Users of Egora. A user holds role ids (never names). Account state: Active | Inactive | Blocked, plus `retired`
 * once recycled (kept for audit, hidden from lists, username never reused). Every change is staged, then
 * submitted for approval with Save all. Passwords exist only as an opaque hash and are never displayed.
 * TODO(backend): authentication must enforce checkSignIn() server-side, with the real client IP.
 */

export const DIAL_CODES = ['+234', '+1', '+44', '+27', '+233', '+254', '+971', '+65', '+49', '+33'];

export const USER_FIELDS = {
  firstName: 'First Name',
  lastName: 'Last Name',
  email: 'Email',
  mobileCode: 'Mobile Code',
  mobile: 'Mobile',
  branch: 'Branch',
  workspaceId: 'Workspace ID',
  address: 'Address',
  roleIds: 'System Role',
  ipAddress: 'IP Address',
  hostName: 'Host Name',
  state: 'Status',
  failedLogins: 'Failed Logins',
  passwordHash: 'Password',
  mustChangePassword: 'Must change password',
  blockedReason: 'Blocked Reason',
  organisations: 'Processing Organization',
  proxies: 'Proxy User',
  dormancyDays: 'Dormancy (Days)',
  passwordResetDays: 'Password Reset Frequency (Days)',
  passwordResetRequired: 'Enforce Password Reset',
  retired: 'Recycled',
};

// "2026-10-20" → "20/10/2026"
export const dmy = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');

// "chinedu.adebayo, 20/10/2026 – 05/11/2026"
export const proxyText = (p) => (p ? `${usersStore.get(p.userId)?.username ?? p.userId}, ${dmy(p.from)} – ${dmy(p.to)}` : '');

const display = (key, value) => {
  if (key === 'roleIds') return value.map(roleName).join(', ');
  if (key === 'passwordHash') return value ? '********' : '';
  if (key === 'mustChangePassword' || key === 'retired' || key === 'passwordResetRequired') return value ? 'Yes' : 'No';
  if (key === 'organisations') return (value ?? []).map(orgName).join(', ');
  if (key === 'proxies') return (value ?? []).map(proxyText).join('; ');
  if (key === 'dormancyDays') return value == null ? 'Policy default' : value;
  return value;
};

const BRANCHES = ['Head Office - MWML', 'Lagos Island Branch', 'Abuja Branch', 'Port Harcourt Branch'];

// [first, last, roles, branch?]
const PEOPLE = [
  ['Pamela', 'Ogochukwu', ['SR-0001']],
  ['Omotoyosi', 'Iodeyeyiwa', ['SR-0001', 'SR-0020']],
  ['Sarah', 'Ojomo', ['SR-0001', 'SR-0014']],
  ['John', 'Doe', ['SR-0014']],
  ['Adaeze', 'Okafor', ['SR-0002']],
  ['Babatunde', 'Adeyemi', ['SR-0003']],
  ['Chinedu', 'Adebayo', ['SR-0003', 'SR-0005']],
  ['Ibrahim', 'Aliyu', ['SR-0004']],
  ['Ngozi', 'Sunday', ['SR-0004']],
  ['Emeka', 'Obi', ['SR-0005']],
  ['Aisha', 'Ifeoluwa', ['SR-0006']],
  ['Fatima', 'Adeola', ['SR-0006', 'SR-0012']],
  ['Tunde', 'Balogun', ['SR-0007']],
  ['Kemi', 'Musa', ['SR-0008']],
  ['Olumide', 'Bankole', ['SR-0009']],
  ['Halima', 'Garba', ['SR-0010']],
  ['Ifeanyi', 'Eze', ['SR-0011']],
  ['Yetunde', 'Akinola', ['SR-0012']],
  ['Segun', 'Oladipo', ['SR-0013']],
  ['Chiamaka', 'Nwosu', ['SR-0014']],
  ['Musa', 'Danjuma', ['SR-0015']],
  ['Bola', 'Okafor', ['SR-0016']],
  ['Uche', 'Nnamdi', ['SR-0017']],
  ['Zainab', 'Bello', ['SR-0019']],
  ['Kunle', 'Ajayi', ['SR-0019']],
  ['Amaka', 'Chukwu', ['SR-0020']],
  ['Dayo', 'Ogunleye', ['SR-0021']],
  ['Folake', 'Adesina', ['SR-0022']],
  ['Gbenga', 'Oyelaran', ['SR-0003']],
  ['Hauwa', 'Sani', ['SR-0005']],
  ['Ikenna', 'Okonkwo', ['SR-0003']],
  ['Jumoke', 'Oyewole', ['SR-0006']],
  ['Kayode', 'Fashola', ['SR-0007']],
  ['Lola', 'Adekunle', ['SR-0011']],
  ['Mobolaji', 'Coker', ['SR-0013']],
  ['Nkechi', 'Ibe', ['SR-0019']],
  ['Obinna', 'Uzor', ['SR-0004']],
  ['Patience', 'Edet', ['SR-0012']],
  ['Rasheed', 'Lawal', ['SR-0008', 'SR-0021']],
  ['Simisola', 'Ade', ['SR-0010']],
  ['Taiwo', 'Ojo', ['SR-0011']],
  ['Uduak', 'Akpan', ['SR-0016']],
  ['Victor', 'Etim', ['SR-0017']],
  ['Wale', 'Adegoke', ['SR-0003']],
  ['Yusuf', 'Abubakar', ['SR-0002']],
  ['Zara', 'Okeke', ['SR-0022']],
  ['Anthony', 'Johnson', ['SR-0009']],
  ['Grace', 'Williams', ['SR-0015']],
];

const INACTIVE = new Set(['USR-0041', 'USR-0047']);

// processing organisations are legal entities with the Processing Org role, stored by entity id
const orgId = (shortName) => withRole('Processing Org').find((e) => e.shortName === shortName)?.id ?? shortName;
export const orgName = (id) => findEntity(id)?.shortName ?? id;
export const defaultOrganisations = () => [orgId('MERISTEM')];

const PROXIES = {
  'USR-0006': { userId: 'USR-0029', from: '2026-10-20', to: '2026-11-05' },
  'USR-0011': { userId: 'USR-0032', from: '2026-10-26', to: '2026-11-09' },
};

const SEED = PEOPLE.map(([first, last, roleIds], i) => {
  const id = `USR-${String(i + 1).padStart(4, '0')}`;
  const username = `${first}.${last}`.toLowerCase();
  const createdAt = new Date(Date.parse('2025-11-10T09:00:00') + i * 5.3 * 86400000).toISOString().slice(0, 19);
  const updatedAt = i % 3 === 0 ? new Date(Date.parse('2026-08-01T10:00:00') + i * 86400000).toISOString().slice(0, 19) : createdAt;
  return {
    id,
    username,
    firstName: first,
    lastName: last,
    email: `${username}@meristem.com`,
    mobileCode: '+234',
    mobile: `803${String(5550100 + i * 37).slice(0, 7)}`,
    branch: BRANCHES[i % BRANCHES.length],
    workspaceId: `WS-${String(100 + i)}`,
    address: `${10 + i} ${['Marina', 'Broad Street', 'Adeola Odeku Street', 'Ozumba Mbadiwe Avenue'][i % 4]}, Lagos`,
    roleIds,
    ipAddress: i % 5 === 0 ? `10.20.${i}.${10 + i}` : '',
    hostName: i % 5 === 0 ? `ws-${username.replace('.', '-')}` : '',
    state: INACTIVE.has(id) ? 'Inactive' : 'Active',
    blockedReason: '',
    blockedAt: null,
    failedLogins: 0,
    lastLoginAt: '2026-10-20T08:30:00Z',
    retired: false,
    passwordHash: hashPassword(`Seed-${username}-Pw1!`),
    mustChangePassword: false,
    passwordHistory: [],
    passwordChangedAt: new Date(Date.parse('2026-08-10T09:00:00') + i * 1.7 * 86400000).toISOString().slice(0, 19),
    organisations: [orgId(i % 9 === 4 ? 'MERISTEM-WM' : 'MERISTEM')],
    // [{ userId, from, to }]: someone who may act for this user between two dates
    proxies: PROXIES[id] ? [PROXIES[id]] : [],
    dormancyDays: i % 7 === 3 ? 30 : null, // the user's own inactivity limit (overrides the policy)
    passwordResetDays: i % 6 === 2 ? 60 : 90,
    passwordResetRequired: i % 8 !== 5,
    version: 1,
    status: 'Active',
    pending: null,
    createdAt,
    updatedAt,
    activity: [
      { id: `${id}-1`, action: 'Approved', by: 'Omotoyosi Iodeyeyiwa', at: createdAt.replace(/T\d\d/, 'T15') },
      { id: `${id}-0`, action: 'Created and submitted for approval', by: 'Sarah Ojomo', at: createdAt },
    ],
  };
});

// a new user another administrator submitted, so approvals can be tried in the prototype
SEED[47] = {
  ...SEED[47],
  status: 'Pending approval',
  pending: { type: 'create', by: 'Sarah Ojomo', at: '2026-10-21T09:40:00' },
  lastLoginAt: null, // never approved, so never signed in
  createdAt: '2026-10-21T09:40:00',
  updatedAt: '2026-10-21T09:40:00',
  activity: [{ id: 'USR-0048-0', action: 'Created and submitted for approval', by: 'Sarah Ojomo', at: '2026-10-21T09:40:00' }],
};

export const usersStore = createApprovalStore({ seed: SEED, fields: USER_FIELDS, display, newId: (all) => `USR-${String(Math.max(0, ...all.map((r) => Number(String(r.id).split('-')[1]) || 0)) + 1).padStart(4, '0')}`, audit: { object: 'User', name: (u) => u.username } });

export const useUsers = usersStore.use;
export const findUser = (id) => usersStore.get(id);
export const findByUsername = (username) => usersStore.find((u) => u.username.toLowerCase() === String(username).trim().toLowerCase());
export const liveUsers = () => usersStore.getAll().filter((u) => !u.retired);
export const fullName = (u) => [u.firstName, u.lastName].filter(Boolean).join(' ');
export const usersWithRole = (roleId) => liveUsers().filter((u) => u.roleIds.includes(roleId));
export const isMe = (u) => u?.username === ME_USERNAME;

// the day the password must next be changed: the last change plus the reset frequency (null until it's set)
export const passwordResetDate = (u) => {
  if (!u?.passwordChangedAt || !u.passwordResetDays) return null;
  return new Date(Date.parse(u.passwordChangedAt.slice(0, 10)) + u.passwordResetDays * 86400000).toISOString().slice(0, 10);
};

// users another user may name as their proxy: saved, active, not recycled
export const proxyCandidates = (exceptId) => liveUsers().filter((u) => u.id !== exceptId && u.state === 'Active' && !(u.status === 'Pending approval' && u.pending?.type === 'create'));

// Primary role then "+N"
export const roleSummary = (roleIds) => (roleIds.length ? `${roleName(roleIds[0])}${roleIds.length > 1 ? ` +${roleIds.length - 1}` : ''}` : '—');

/* ---------- one-time temporary password notice (shown once, after an approved reset) ---------- */

let notice = null;
const noticeListeners = new Set();
const setNotice = (n) => {
  notice = n;
  noticeListeners.forEach((l) => l());
};
export const useTempPasswordNotice = () => useSyncExternalStore((l) => (noticeListeners.add(l), () => noticeListeners.delete(l)), () => notice);
export const dismissTempPasswordNotice = () => setNotice(null);

// Approve / reject from the banner. A reset with a new password (or a copy with none) gets a one-time
// temporary password here, which is shown once; the version moves on.
export const usersApproval = {
  approve(id) {
    const u = usersStore.get(id);
    let temp = null;
    if (u?.pending?.type === 'edit' && u.pending.values.resetPassword) {
      temp = generateTempPassword(approvedPolicies());
      const { resetPassword, ...values } = u.pending.values;
      usersStore.amend(id, (r) => ({ ...r, pending: { ...r.pending, values: { ...values, passwordHash: hashPassword(temp), mustChangePassword: true } } }));
    } else if (u?.pending?.type === 'create' && !u.passwordHash) {
      temp = generateTempPassword(approvedPolicies());
      usersStore.amend(id, (r) => ({ ...r, passwordHash: hashPassword(temp), mustChangePassword: true }));
    }
    // a new password (the user's own on create, or a temporary one) starts the reset clock again
    const newPassword = u?.pending?.type === 'create' || Boolean(temp);
    usersStore.approve(id);
    usersStore.amend(id, (r) => ({ ...r, version: (r.version ?? 1) + 1, ...(newPassword ? { passwordChangedAt: new Date().toISOString().slice(0, 19) } : {}) }));
    if (temp) setNotice({ username: u.username, password: temp });
  },
  reject: (id, reason) => usersStore.reject(id, reason),
};

/* ---------- rules ---------- */

// the reason a user can't be deactivated / recycled, or null
export function protectedReason(user) {
  if (isMe(user)) return 'You can’t do this to your own account.';
  if (user.roleIds.includes(ADMIN_ROLE_ID) && user.state === 'Active') {
    const others = liveUsers().filter((u) => u.id !== user.id && u.state === 'Active' && u.roleIds.includes(ADMIN_ROLE_ID));
    if (others.length === 0) return 'At least one active user must keep the Admin role.';
  }
  return null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WORKSPACE = /^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/;
const USERNAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/;
const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const HOST = /^(?=.{1,253}$)([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;

const isIpv6 = (v) => {
  if (!/^[0-9A-Fa-f:.]+$/.test(v) || !v.includes(':')) return false;
  const parts = v.split('::');
  if (parts.length > 2) return false;
  const groups = v.replace('::', ':x:').split(':').filter(Boolean);
  return groups.length <= 8 && groups.every((g) => g === 'x' || /^[0-9A-Fa-f]{1,4}$/.test(g) || IPV4.test(g));
};
export const isValidIp = (v) => IPV4.test(v) || isIpv6(v);
export const isValidHost = (v) => HOST.test(v);

/**
 * Add / edit user validation. `existing` is the saved user (null when adding). `others` are users staged but not
 * saved yet ({ username, email }) so two staged users can't take the same name. Returns { field: message }.
 */
export function validateUser(v, existing, others = []) {
  const e = {};
  const p = approvedPolicies();
  const live = usersStore.getAll().filter((u) => u.id !== existing?.id);
  if (!v.firstName.trim()) e.firstName = 'Enter the first name.';
  else if (v.firstName.trim().length > 50) e.firstName = 'Keep it to 50 characters or fewer.';
  if (!v.lastName.trim()) e.lastName = 'Enter the last name.';
  else if (v.lastName.trim().length > 50) e.lastName = 'Keep it to 50 characters or fewer.';
  const email = v.email.trim().toLowerCase();
  if (!email) e.email = 'Enter the email address.';
  else if (!EMAIL.test(email)) e.email = 'Enter a valid email address.';
  else if (live.some((u) => !u.retired && u.email.toLowerCase() === email) || others.some((o) => o.email?.toLowerCase() === email)) e.email = 'Another user already has this email address.';
  if (v.mobile.trim() && !/^\d{6,14}$/.test(v.mobile.trim())) e.mobile = 'Use 6 to 14 digits.';
  if (!existing) {
    if (!v.workspaceId.trim()) e.workspaceId = 'Enter the workspace ID.';
    else if (!WORKSPACE.test(v.workspaceId.trim())) e.workspaceId = 'Use 2–30 letters, digits, hyphens or underscores, starting with a letter or digit.';
  }
  if (v.address.length > 255) e.address = 'Keep the address to 255 characters or fewer.';
  if (!existing) {
    const username = v.username.trim().toLowerCase();
    if (!username) e.username = 'Enter a username.';
    else if (!USERNAME.test(username)) e.username = 'Use 3–30 letters, digits, dots, hyphens or underscores.';
    // retired users keep their username: it can never be reused
    else if (live.some((u) => u.username.toLowerCase() === username) || others.some((o) => o.username?.toLowerCase() === username)) e.username = 'This username is taken (usernames are never reused).';
    if (!v.password) e.password = 'Create a password.';
    else {
      const problems = passwordProblems(v.password, p);
      if (problems.length) e.password = `The password needs ${problems.join(', ')}.`;
    }
  }
  if (!v.roleIds.length) e.roleIds = 'Choose at least one system role.';
  else if (v.roleIds.some((id) => !findRole(id) || findRole(id).retired)) e.roleIds = 'One of the roles no longer exists.';
  const ip = v.ipAddress.trim();
  if (p.enforceIpByUser && !ip) e.ipAddress = 'Enter the IP address this user signs in from.';
  else if (ip && !isValidIp(ip)) e.ipAddress = 'Enter a valid IPv4 or IPv6 address.';
  if (v.hostName.trim() && !isValidHost(v.hostName.trim())) e.hostName = 'Enter a valid host name (letters, digits and hyphens, separated by dots).';
  // Security & Access
  if (!v.organisations?.length) e.organisations = 'Choose at least one processing organization.';
  const whole = (s) => /^\d+$/.test(String(s).trim());
  if (String(v.dormancyDays ?? '').trim() && (!whole(v.dormancyDays) || +v.dormancyDays < 1 || +v.dormancyDays > 3650)) e.dormancyDays = 'Use a whole number of days from 1 to 3650, or leave it empty.';
  if (!String(v.passwordResetDays ?? '').trim()) e.passwordResetDays = 'Enter how often the password must be reset.';
  else if (!whole(v.passwordResetDays) || +v.passwordResetDays < 1 || +v.passwordResetDays > 999) e.passwordResetDays = 'Use a whole number of days from 1 to 999.';
  if (v.proxyUserId) {
    const proxy = usersStore.get(v.proxyUserId);
    if (existing && v.proxyUserId === existing.id) e.proxyUserId = 'A user can’t be their own proxy.';
    else if (!proxy || proxy.retired || proxy.state !== 'Active') e.proxyUserId = 'The proxy must be an active user.';
    if (!v.proxyFrom) e.proxyFrom = 'Enter the date the proxy starts.';
    if (!v.proxyTo) e.proxyTo = 'Enter the date the proxy ends.';
    else if (v.proxyFrom && v.proxyTo < v.proxyFrom) e.proxyTo = 'The end date can’t be before the start date.';
    else if (v.proxyFrom && (Date.parse(v.proxyTo) - Date.parse(v.proxyFrom)) / 86400000 + 1 > p.maxProxyDays) e.proxyTo = `A proxy can last at most ${p.maxProxyDays} days (Max. Proxy Duration policy).`;
  } else if (v.proxyFrom || v.proxyTo) e.proxyUserId = 'Choose the proxy user, or clear the dates.';
  return e;
}

// form values → stored values (settings not on the form are kept from `existing`, or the policy defaults)
export function toUserValues(v, existing) {
  const p = approvedPolicies();
  const base = {
    firstName: v.firstName.trim(),
    lastName: v.lastName.trim(),
    email: v.email.trim(),
    mobileCode: v.mobileCode,
    mobile: v.mobile.trim(),
    branch: v.branch,
    address: v.address.trim(),
    roleIds: [...v.roleIds],
    ipAddress: v.ipAddress.trim(),
    hostName: v.hostName.trim(),
    organisations: [...(v.organisations ?? [])],
    proxies: v.proxyUserId ? [{ userId: v.proxyUserId, from: v.proxyFrom, to: v.proxyTo }] : [],
    dormancyDays: String(v.dormancyDays ?? '').trim() ? Number(v.dormancyDays) : null,
    passwordResetDays: String(v.passwordResetDays ?? '').trim() ? Number(v.passwordResetDays) : p.pwExpirationDays,
    passwordResetRequired: v.passwordResetRequired ?? p.pwEnforceReset,
  };
  if (existing) return base;
  return {
    ...base,
    username: v.username.trim().toLowerCase(),
    workspaceId: v.workspaceId.trim(),
    passwordHash: v.password ? hashPassword(v.password) : null,
    mustChangePassword: false,
    passwordHistory: [],
    state: 'Active',
    blockedReason: '',
    blockedAt: null,
    failedLogins: 0,
    lastLoginAt: null,
    passwordChangedAt: null,
    retired: false,
    version: 1,
  };
}

/* ---------- sign-in rules (what the real authentication service must enforce) ---------- */

const block = (u, reason) => {
  usersStore.amend(u.id, (r) => ({ ...r, state: 'Blocked', blockedReason: reason, blockedAt: new Date().toISOString() }), { action: `Blocked — ${reason}` });
  recordChange({ objectType: 'User', objectId: u.id, name: u.username, user: 'System', kind: 'System', changes: [{ field: 'Status', from: u.state, to: 'Blocked' }] });
};

/**
 * checkSignIn(username, clientIp) → { ok, message? }. Refuses, in order: retired, awaiting approval, inactive,
 * dormant (blocked on the spot), blocked (attempt counted), IP mismatch (only when the policy is on, the user has an
 * IP and a client IP is supplied — a browser can't know its own IP, so the prototype lets it through without one).
 */
export function checkSignIn(username, clientIp) {
  const u = findByUsername(username);
  if (!u) return { ok: false, message: 'Incorrect username or password.' };
  if (u.retired) return { ok: false, message: 'This account has been retired.' };
  if (u.status === 'Pending approval' && u.pending?.type === 'create') return { ok: false, message: 'This account is waiting for approval.' };
  if (u.state === 'Inactive') return { ok: false, message: 'This account is inactive. Contact an administrator.' };
  const p = approvedPolicies();
  const limit = u.dormancyDays ?? p.maxInactivityDays;
  if (u.state === 'Active' && limit > 0 && u.lastLoginAt && Date.now() - Date.parse(u.lastLoginAt) > limit * 86400000) {
    block(u, `No sign-in for more than ${limit} days`);
    return { ok: false, message: 'Your account is blocked. Contact an administrator to reset it.' };
  }
  if (u.state === 'Blocked') {
    usersStore.amend(u.id, (r) => ({ ...r, failedLogins: r.failedLogins + 1 }));
    return { ok: false, message: 'Your account is blocked. Contact an administrator to reset it.' };
  }
  if (p.enforceIpByUser && u.ipAddress && clientIp && clientIp !== u.ipAddress) {
    return { ok: false, message: 'You can only sign in from the IP address set on your account. Contact an administrator.' };
  }
  return { ok: true };
}

// a good sign-in resets the failure counter and records the last login
export function recordSuccessfulLogin(username, ip = '') {
  const u = findByUsername(username);
  if (!u) return;
  usersStore.amend(u.id, (r) => ({ ...r, failedLogins: 0, lastLoginAt: new Date().toISOString() }));
  recordProcess('Sign in', u.username, ip);
}

// counts a failed password; blocks the account when the policy limit is reached (0 = never)
export function recordFailedLogin(username, ip = '') {
  const u = findByUsername(username);
  recordProcess('Failed sign-in', username, ip);
  if (!u || u.retired) return;
  const count = u.failedLogins + 1;
  usersStore.amend(u.id, (r) => ({ ...r, failedLogins: count }));
  const { maxFailedLogins } = approvedPolicies();
  if (maxFailedLogins > 0 && count >= maxFailedLogins && u.state === 'Active') block({ ...u, failedLogins: count }, `${count} failed sign-ins`);
}

export const recordSignOut = (username, ip = '') => recordProcess('Sign out', username, ip);
