import { createApprovalStore, seedActivity } from './approvalStore.js';

/*
 * Security Policy: sign-in, two-factor, cookie and password settings for the whole of Egora, kept as ONE record.
 * Changes are staged, then submitted for approval with Save all; only the approved values (the record's own
 * fields — a pending change waits in `pending.values`) are read by the rest of the app.
 * Enforced here: Max. Inactivity, Max. Failed Logins, Max. Proxy Duration, Allow Proxy Users (stored, not on the form),
 * password rules, IP enforcement, and the
 * sign-in second step (Two-Factor Method, OTP Validity).
 * Stored only (the sign-in service / web server must enforce): Save Login, new-device alert, SID in request,
 * secure cookies, Force SSL, Content Security Policy.
 */

export const POLICY_ID = 'POLICY';

export const DEFAULT_CSP = "default-src 'self' 'unsafe-inline' 'unsafe-eval' 'unsafe-hashes' blob: data: http";

export const POLICY_DEFAULTS = {
  // Basic Details
  maxInactivityDays: 90,
  maxFailedLogins: 5,
  maxProxyDays: 30,
  allowProxyUsers: true, // stored and enforced, but not shown on the Security Policy page
  saveLogin: false,
  alertNewDevice: true,
  allowSidInRequest: false,
  enforceIpByUser: false,
  secureCookies: true,
  forceSsl: true,
  contentSecurityPolicy: DEFAULT_CSP,
  // Password Rules
  pwSize: 12,
  pwNumeric: 1,
  pwUpper: 1,
  pwSpecial: 1,
  pwLower: 1,
  pwMaxSequence: 0,
  pwMaxOccurrences: 0,
  pwExpirationDays: 90,
  pwHistory: 5,
  pwEnforceReset: true,
  // Two-Factor Verification (the second sign-in step, after username and password)
  twoFactorMethod: 'otp',
  otpValiditySeconds: 30,
};

export const POLICY_FIELDS = {
  maxInactivityDays: 'Max. Inactivity (Days)',
  maxFailedLogins: 'Max. Failed Logins (Attempts)',
  maxProxyDays: 'Max. Proxy Duration (Days)',
  allowProxyUsers: 'Allow Proxy Users',
  saveLogin: 'Save Login',
  alertNewDevice: 'Alert login from new device',
  allowSidInRequest: 'Allow SID in request',
  enforceIpByUser: 'Enforce IP address by user',
  secureCookies: 'Use secure cookies',
  forceSsl: 'Force SSL',
  contentSecurityPolicy: 'Content Security Policy',
  pwSize: 'Size',
  pwNumeric: 'Numeric Chars',
  pwUpper: 'Upper Case Chars',
  pwSpecial: 'Special Chars',
  pwLower: 'Lower Case Chars',
  pwMaxSequence: 'Max. Sequence Size',
  pwMaxOccurrences: 'Max. Occurrences',
  pwExpirationDays: 'Expiration (Days)',
  pwHistory: 'Enforce Password History (Password)',
  pwEnforceReset: 'Enforce Password Reset',
  twoFactorMethod: 'Two-Factor Method',
  otpValiditySeconds: 'OTP Validity (Seconds)',
};

// The second sign-in step: a code sent to the user's email, or a number matched in their authenticator app
export const TWO_FACTOR_METHODS = [
  { value: 'otp', label: 'OTP (code sent to email)' },
  { value: 'number', label: 'Authenticator (number matching)' },
];

export const BOOLEAN_POLICIES = ['allowProxyUsers', 'saveLogin', 'alertNewDevice', 'allowSidInRequest', 'enforceIpByUser', 'secureCookies', 'forceSsl', 'pwEnforceReset'];

// whole-number settings: [min, max]
export const POLICY_RANGES = {
  maxInactivityDays: [0, 3650],
  maxFailedLogins: [0, 100],
  maxProxyDays: [1, 365],
  pwSize: [8, 128],
  pwNumeric: [0, 128],
  pwUpper: [0, 128],
  pwSpecial: [0, 128],
  pwLower: [0, 128],
  pwMaxSequence: [0, 128],
  pwMaxOccurrences: [0, 128],
  pwExpirationDays: [0, 3650],
  pwHistory: [0, 24],
  otpValiditySeconds: [15, 300],
};

const display = (key, value) =>
  BOOLEAN_POLICIES.includes(key) ? (value ? 'Yes' : 'No') : key === 'twoFactorMethod' ? TWO_FACTOR_METHODS.find((m) => m.value === value)?.label ?? value : value;

const store = createApprovalStore({
  seed: [
    {
      id: POLICY_ID,
      ...POLICY_DEFAULTS,
      version: 1,
      status: 'Active',
      pending: null,
      createdAt: '2026-01-05T09:00:00',
      updatedAt: '2026-06-12T10:30:00',
      activity: seedActivity({ createdBy: 'Sarah Ojomo', createdAt: '2026-01-05T09:00:00', approvedBy: 'Omotoyosi Iodeyeyiwa', approvedAt: '2026-01-05T11:20:00' }),
    },
  ],
  fields: POLICY_FIELDS,
  display,
  audit: { object: 'Policy', name: () => 'Application policies' },
});

export const policiesStore = store;
export const usePolicyRecord = () => store.use().find((r) => r.id === POLICY_ID);
export const policyRecord = () => store.get(POLICY_ID);

// The values the rest of the app reads: always the approved ones (never staged or pending ones)
export const approvedPolicies = () => {
  const r = store.get(POLICY_ID);
  return Object.fromEntries(Object.keys(POLICY_DEFAULTS).map((k) => [k, r[k]]));
};

// Approve / reject from the banner: an approved change moves the version on
export const policiesApproval = {
  approve(id) {
    store.approve(id);
    store.amend(id, (r) => ({ ...r, version: (r.version ?? 1) + 1 }));
  },
  reject: (id, reason) => store.reject(id, reason),
};

const isWhole = (v) => /^\d+$/.test(String(v).trim());

// values: strings / booleans from the form → { errors }
export function validatePolicies(v) {
  const e = {};
  for (const [k, [min, max]] of Object.entries(POLICY_RANGES)) {
    const raw = String(v[k] ?? '').trim();
    if (!isWhole(raw)) e[k] = 'Enter a whole number.';
    else if (Number(raw) < min || Number(raw) > max) e[k] = `Use a number from ${min} to ${max}.`;
  }
  if (!e.pwMaxSequence && Number(v.pwMaxSequence) === 1) e.pwMaxSequence = 'Use 0 (no limit) or 2 or more.';
  const minimums = ['pwNumeric', 'pwUpper', 'pwSpecial', 'pwLower'];
  if (!minimums.some((k) => e[k]) && !e.pwSize) {
    const total = minimums.reduce((n, k) => n + Number(v[k]), 0);
    if (total > Number(v.pwSize)) e.pwSize = `The character minimums add up to ${total}, more than the size.`;
  }
  if (!TWO_FACTOR_METHODS.some((m) => m.value === v.twoFactorMethod)) e.twoFactorMethod = 'Choose a two-factor method.';
  if (String(v.contentSecurityPolicy ?? '').length > 2000) e.contentSecurityPolicy = 'Keep it to 2000 characters or fewer.';
  return e;
}

// settings kept as text (everything else that isn't a toggle is a whole number)
const TEXT_POLICIES = ['contentSecurityPolicy', 'twoFactorMethod'];

// form strings → stored values
export const toPolicyValues = (v) =>
  Object.fromEntries(Object.keys(POLICY_DEFAULTS).map((k) => [k, BOOLEAN_POLICIES.includes(k) ? Boolean(v[k]) : TEXT_POLICIES.includes(k) ? String(v[k]).trim() : Number(v[k])]));
