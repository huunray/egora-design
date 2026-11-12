import { useSyncExternalStore } from 'react';
import { downloadCsv } from '../utils/csv.js';

/*
 * Audit log: a read-only record of the changes made in Egora, one row per field changed. A creation is a single
 * "Record created" row with no old / new value. Secrets are stored masked, so a password change still shows as a
 * change but never the value. All times are UTC (ISO strings ending in Z).
 * Every approved create / edit / deactivation in a module that uses the shared approval store is recorded here
 * (see data/approvalStore.js). The history present at start-up is generated sample data in the shape the
 * server should return. TODO(backend): real audit endpoints with server-side search, date filter and paging.
 */

const SECRET = /password|token|secret|\bpin\b|api.?key|private.?key|credential|\botp\b/i;
export const MASK = '********';
export const isSecretField = (field) => SECRET.test(field);
const clean = (field, value) => (value == null || value === '' || value === '—' ? '' : isSecretField(field) ? MASK : typeof value === 'object' ? JSON.stringify(value) : String(value));

let seq = 0;
const nextId = () => `AUD-${String(++seq).padStart(6, '0')}`;
const row = (objectType, objectId, name, field, user, oldValue, newValue, at, kind) => ({
  id: nextId(),
  objectType,
  objectId,
  name,
  field,
  user,
  oldValue: clean(field, oldValue),
  newValue: clean(field, newValue),
  at,
  kind, // Created | Updated | System
});

/* ---------- sample history (70 rows) ---------- */

// [objectType, objectId, name, createdBy, [[field, old, new, user?]]]
const OBJECTS = [
  ['Account', '1000100001', 'Operating Cash – USD', 'Sarah Ojomo', [['Name', 'Operating Cash USD', 'Operating Cash – USD'], ['Branch', 'Lagos Island Branch', 'Head Office - MWML'], ['Interface Order', 'Single', 'Aggregated']]],
  ['Country', 'NG', 'Nigeria', 'Sarah Ojomo', [['Default Currency', 'USD', 'NGN'], ['Time Zone', 'UTC+01:00', 'Africa/Lagos', 'Omotoyosi Iodeyeyiwa']]],
  ['Country', 'US', 'United States', 'John Doe', [['Address Format', '{Street}\n{City}', '{Street}\n{City}, {Postcode}\n{Country}']]],
  ['Currency', 'USD', 'US Dollar', 'Sarah Ojomo', [['Rate Decimals', '4', '5'], ['Settlement Cut-off', '16:00', '17:00'], ['Reference Index', 'LIBOR', 'SOFR', 'Omotoyosi Iodeyeyiwa']]],
  ['Currency', 'NGN', 'Nigerian Naira', 'John Doe', [['Spot Days', 'T+1', 'T+2'], ['ISO Numeric Code', '', '566']]],
  ['Currency Count Basis', 'CB-01', 'ACT/360', 'Sarah Ojomo', [['Description', 'Actual over 360', 'Actual / 360'], ['Status', 'Inactive', 'Active']]],
  ['Currency Pair', 'USD/NGN', 'USD/NGN', 'Omotoyosi Iodeyeyiwa', [['Spot Days', '2', '0'], ['Point Value', '0.001', '0.01']]],
  ['Holiday Calendar', 'NGLAG', 'Nigeria Holiday Calendar', 'Sarah Ojomo', [['Non-Business Days', 'Sun', 'Sat, Sun'], ['Version', '3', '4']]],
  ['Legal Entity', 'GLOBEX', 'Globex Corporation', 'John Doe', [['Role', 'Borrower, Dealer, Counterparty', 'Borrower, Dealer, Counterparty, Investor', 'Sarah Ojomo'], ['Email', 'ops@globex.com', 'treasurybusiness@unionsystems.com']]],
  ['Legal Entity Type', 'BANK', 'Bank', 'Sarah Ojomo', [['Description', 'Banks', 'Bank'], ['Category', 'Financial', 'Bank']]],
  ['Position', 'POS-001', 'USD Spot Position', 'John Doe', [['Currency', 'EUR', 'USD'], ['Book', 'FX-SPOT', 'FX-TRADING']]],
  ['Position Account', 'PA-001', 'USD Position Account', 'John Doe', [['GL Account', '102300', '102310']]],
  ['Position Balance Adjustment', 'PBA-001', 'USD opening balance', 'Sarah Ojomo', [['Amount', '1,000,000.00', '1,250,000.00'], ['Value Date', '2026-09-30', '2026-10-01']]],
  ['Role', 'SR-0004', 'Treasury Dealer', 'Pamela Ogochukwu', [['Name', 'FX Dealer', 'Treasury Dealer', 'Sarah Ojomo'], ['Comment', '', 'Dealers on the treasury desk']]],
  ['Role Authorities', 'SR-0004', 'Treasury Dealer', 'Pamela Ogochukwu', [['sidebar.deal', '', 'VIEW, CREATE, MODIFY'], ['sidebar.marketrisk', '', 'VIEW'], ['sidebar.report', 'VIEW', 'VIEW, DOWNLOAD', 'Sarah Ojomo']]],
  ['Role', 'SR-0009', 'Auditor', 'Sarah Ojomo', [['Assign', 'Yes', 'No']]],
  ['User', 'USR-0007', 'chinedu.adebayo', 'Pamela Ogochukwu', [['System Role', 'Trader', 'Trader, Sales-Person'], ['Mobile', '+234 803 555 0101', '+234 803 555 0110'], ['Password', 'old', 'new']]],
  ['User', 'USR-0012', 'fatima.adeola', 'Sarah Ojomo', [['Status', 'Active', 'Inactive', 'Omotoyosi Iodeyeyiwa'], ['Status', 'Inactive', 'Active']]],
  ['Policy', 'POLICY', 'Application policies', 'Pamela Ogochukwu', [['Max. Failed Logins (Attempts)', '3', '5', 'Sarah Ojomo'], ['Size', '8', '12', 'Sarah Ojomo'], ['Use secure cookies', 'No', 'Yes', 'Sarah Ojomo']]],
];

// automatic changes made by the system (dormancy / failed sign-in blocks and their resets)
const SYSTEM = [
  ['User', 'USR-0014', 'kemi.musa', 'Status', 'Active', 'Blocked'],
  ['User', 'USR-0014', 'kemi.musa', 'Failed Logins', '4', '5'],
  ['User', 'USR-0013', 'tunde.balogun', 'Status', 'Active', 'Blocked'],
  ['User', 'USR-0014', 'kemi.musa', 'Status', 'Blocked', 'Active'],
  ['User', 'USR-0013', 'tunde.balogun', 'Status', 'Blocked', 'Active'],
];

const SEED = (() => {
  const out = [];
  let t = Date.parse('2026-08-03T08:14:05Z');
  const tick = () => {
    t += (11 * 60 + ((out.length * 37) % 600)) * 60 * 1000 + ((out.length * 7919) % 59) * 1000;
    return new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');
  };
  for (const [type, id, name, by, updates] of OBJECTS) {
    out.push(row(type, id, name, 'Record created', by, '', '', tick(), 'Created'));
    for (const [field, from, to, user] of updates) out.push(row(type, id, name, field, user ?? by, from, to, tick(), 'Updated'));
  }
  for (const [type, id, name, field, from, to] of SYSTEM) out.push(row(type, id, name, field, 'System', from, to, tick(), 'System'));
  // round the sample out to 70 rows with further routine edits
  const extra = [
    ['Currency', 'USD', 'US Dollar', 'Trading Cut-off', '15:00', '16:00', 'Sarah Ojomo'],
    ['Country', 'NG', 'Nigeria', 'Effective To', '', '2099-12-31', 'John Doe'],
    ['Account', '1000100001', 'Operating Cash – USD', 'Default Charge Account', 'No', 'Yes', 'Sarah Ojomo'],
    ['Legal Entity', 'GLOBEX', 'Globex Corporation', 'Customer Phone No.', '+1 212 555 0100', '+1 212 555 0142', 'John Doe'],
    ['Role', 'SR-0004', 'Treasury Dealer', 'Comment', 'Dealers on the treasury desk', 'Dealers on the FX and money-market desks', 'Pamela Ogochukwu'],
    ['User', 'USR-0007', 'chinedu.adebayo', 'Branch', 'Abuja Branch', 'Head Office - MWML', 'Sarah Ojomo'],
    ['Holiday Calendar', 'NGLAG', 'Nigeria Holiday Calendar', 'Description', '', 'Lagos public holidays', 'Sarah Ojomo'],
    ['Currency Pair', 'USD/NGN', 'USD/NGN', 'Rate Type', 'Indirect', 'Direct', 'Omotoyosi Iodeyeyiwa'],
    ['Policy', 'POLICY', 'Application policies', 'Max. Inactivity (Days)', '60', '90', 'Sarah Ojomo'],
    ['Legal Entity Type', 'BANK', 'Bank', 'Sub-category', '', 'Commercial', 'John Doe'],
    ['Currency Count Basis', 'CB-01', 'ACT/360', 'Year Basis', '365', '360', 'Sarah Ojomo'],
    ['Position', 'POS-001', 'USD Spot Position', 'Status', 'Active', 'Inactive', 'John Doe'],
    ['Position Account', 'PA-001', 'USD Position Account', 'Currency', 'EUR', 'USD', 'Sarah Ojomo'],
    ['Position Balance Adjustment', 'PBA-001', 'USD opening balance', 'Reason', '', 'Opening balance migration', 'Sarah Ojomo'],
    ['Role Authorities', 'SR-0004', 'Treasury Dealer', 'sidebar.dashboard', '', 'VIEW', 'Pamela Ogochukwu'],
    ['User', 'USR-0012', 'fatima.adeola', 'Email', 'fatima.a@meristem.com', 'fatima.adeola@meristem.com', 'Pamela Ogochukwu'],
    ['Account', '1000100001', 'Operating Cash – USD', 'Portfolio Managed Account', 'Yes', 'No', 'John Doe'],
    ['Country', 'US', 'United States', 'Default Currency', 'USN', 'USD', 'Sarah Ojomo'],
    ['Currency', 'NGN', 'Nigerian Naira', 'Rounding', 'Up', 'Nearest', 'John Doe'],
    ['Role', 'SR-0009', 'Auditor', 'Comment', '', 'Internal audit team, read-only', 'Sarah Ojomo'],
  ];
  for (const [type, id, name, field, from, to, user] of extra) {
    if (out.length >= 70) break;
    out.push(row(type, id, name, field, user, from, to, tick(), 'Updated'));
  }
  return out.slice(0, 70);
})();

/* ---------- store ---------- */

let rows = SEED;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));

export const useAuditTrail = () => useSyncExternalStore(subscribe, () => rows);
export const auditRows = () => rows;
export const findAuditRow = (id) => rows.find((r) => r.id === id);
export const OBJECT_TYPES = () => [...new Set(rows.map((r) => r.objectType))].sort();
export const AUDIT_USERS = () => [...new Set(rows.map((r) => r.user))].sort();

// every row for one object, oldest first
export const historyOf = (objectType, objectId) => rows.filter((r) => r.objectType === objectType && r.objectId === objectId).sort((a, b) => a.at.localeCompare(b.at));

const utcNow = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

/**
 * Records one approved change. Any module may call it, with any object type: the Audits table's Object filter and
 * the record page are built from whatever types are in the log, so a new type (e.g. 'Limit Country',
 * 'Business Process Queue') shows up without touching Administration.
 *
 * The usual way in is the approval store's audit hook, which calls this on every approved create / edit /
 * deactivation:
 *   createApprovalStore({ seed, fields, audit: { object: 'Limit Country', id: (r) => r.code, name: (r) => r.name } })
 * (`id` and `name` are optional: they default to the record's id and its name / shortName / code / id.)
 * For changes made outside an approval store, call it directly:
 *   recordChange({ objectType: 'Limit Country', objectId: 'NG', name: 'Nigeria', user: 'Sarah Ojomo',
 *                  changes: [{ field: 'Limit Amount', from: '1,000,000', to: '1,500,000' }] })
 *
 * `created`: a single "Record created" row; otherwise one row per entry in `changes` ([{ field, from, to }]).
 * `user` is who made the change; `kind` 'System' for automatic ones. Secret fields are masked; times are UTC.
 */
export function recordChange({ objectType, objectId, name, user, created = false, changes = [], kind }) {
  const at = utcNow();
  const type = String(objectType || 'Record');
  const oid = objectId == null ? '' : String(objectId);
  const label = name == null || name === '' ? oid : String(name);
  const who = user || 'System';
  const added = created
    ? [row(type, oid, label, 'Record created', who, '', '', at, 'Created')]
    : (changes ?? []).map((c) => row(type, oid, label, String(c.field ?? 'Value'), who, c.from, c.to, at, kind ?? 'Updated'));
  if (!added.length) return;
  rows = [...rows, ...added];
  emit();
}

// "2026-10-16 15:04:22" (UTC)
export const utcStamp = (iso) => iso.replace('T', ' ').replace(/(\.\d{3})?Z$/, '');
export const utcTime = (iso) => `${iso.slice(11, 19)} UTC`;
export const utcDay = (iso) => iso.slice(0, 10);

// Export: a CSV of one object's whole change history (times in UTC)
export function exportObjectHistory(objectType, objectId) {
  const history = historyOf(objectType, objectId);
  downloadCsv(
    `audit-${objectType.toLowerCase().replace(/\s+/g, '-')}-${String(objectId).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`,
    [
      { header: 'Id', value: (r) => r.id },
      { header: 'Object Name', value: (r) => r.objectType },
      { header: 'Id Value', value: (r) => r.objectId },
      { header: 'Name', value: (r) => r.name },
      { header: 'Field Name', value: (r) => r.field },
      { header: 'User', value: (r) => r.user },
      { header: 'Old Value', value: (r) => r.oldValue },
      { header: 'New Value', value: (r) => r.newValue },
      { header: 'Date/Time (UTC)', value: (r) => utcStamp(r.at) },
    ],
    history
  );
  return history.length;
}

/* ---------- process records (sign-in, failed sign-in, sign-out) — kept, no screen yet ---------- */

let processLog = [];
export const processRecords = () => processLog;
export function recordProcess(type, username, ip = '') {
  processLog = [...processLog, { id: `PRC-${String(processLog.length + 1).padStart(6, '0')}`, type, username, ip, at: utcNow() }];
}
