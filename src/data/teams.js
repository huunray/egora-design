import { useMemo, useSyncExternalStore } from 'react';
import { CURRENT_USER } from './mockData.js';
import { findUser, fullName } from './users.js';
import { allTradingBooks } from './tradingBooks.js';

/*
 * Administration › Teams (18 Nov 2026): named groups of system users with an @alias, used to mention or assign a
 * whole team at once. A team = { id, name, alias, description, memberIds (user ids), books (22 Dec 2026: the trading
 * books the desk runs, [{ id, status: Active | Pending approval | Pending removal, by, at }]), createdAt, createdBy,
 * activity, status, pending }. Adding a book to a desk or taking one off waits for a second person (Home › My Work).
 * Status (22 Dec 2026): a new desk is Pending until a second person approves it (then Active; rejected → Inactive); an
 * edit to an Active desk is Submitted until approved (rejected → the old values come back). pending = { type: create |
 * edit, by, at, changes, prior } feeds the ApprovalBanner on the desk and its task in Home › My Work.
 * (activity newest first: { id, action, by, at, note? }, shown in the team's Activity panel).
 * Mock data for the current page load until the teams API exists.
 */

export const TEAMS_BASE = '/administration/desks';

// "Trading Desk" → "@trading-desk"
export const aliasFor = (name) => `@${String(name ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
// the team's shared mailbox; seeded teams use one made from their name
export const emailFor = (name) => `${aliasFor(name).slice(1) || 'desk'}@meristem.com`;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const u = (...ns) => ns.map((n) => `USR-${String(n).padStart(4, '0')}`);
let actSeq = 0;
const entry = (action, note, by = CURRENT_USER.name, at = new Date().toISOString().slice(0, 19)) => ({ id: `ta${++actSeq}`, action, by, at, note });
const team = (n, name, description, memberIds, createdAt, createdBy = 'Pamela Ogochukwu', email = emailFor(name)) => ({
  id: `TEAM-${String(n).padStart(3, '0')}`,
  name,
  alias: aliasFor(name),
  email,
  description,
  memberIds,
  books: [],
  status: 'Active',
  pending: null,
  createdAt,
  createdBy,
  activity: [entry('Created the desk', `${memberIds.length} member${memberIds.length === 1 ? '' : 's'}`, createdBy, createdAt)],
});

let teams = [
  team(1, 'Trading Desk', 'FX and fixed income traders on the Lagos desk.', u(8, 9, 13, 17, 19, 21, 23, 29, 33, 35), '2026-03-02T09:15:00'),
  team(2, 'Dealers', 'Money market dealers who book and roll placements.', u(11, 14, 18, 25, 31, 37, 49), '2026-03-04T11:40:00'),
  team(3, 'Risk Office', 'Limit officers who set, monitor and resolve limits.', u(2, 4, 7, 12, 20), '2026-03-10T08:30:00', 'Omotoyosi Iodeyeyiwa'),
  team(4, 'Settlement Operations', 'Releases payments and keeps SSIs current.', u(22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 45), '2026-04-01T14:05:00', 'Sarah Ojomo'),
  team(5, 'Compliance', 'KYC, sanctions screening and PEP reviews.', u(6, 27, 39, 41), '2026-04-18T10:20:00'),
  team(6, 'Treasury Management', 'Heads of desk and the treasurer.', u(1, 2, 15), '2026-05-06T16:45:00'),
  team(7, 'ALCO', 'Asset and liability committee members.', u(1, 2, 4, 15, 46, 48, 50), '2026-06-12T09:00:00', 'Omotoyosi Iodeyeyiwa'),
  team(9, 'Treasury Ops: Collateral Desk', 'Values collateral, makes margin calls and handles swaps.', u(11, 12, 28, 34), '2026-10-05T09:30:00'),
  team(8, 'Business Rules Authors', 'Write and test decision rules.', u(5, 10, 16), '2026-09-21T13:30:00', 'Sarah Ojomo'),
  team(10, 'Equities Desk', 'Trades listed equities on the exchange.', u(19, 23, 33), '2026-12-21T10:15:00', 'Sarah Ojomo'),
];
// the trading books each seeded desk runs
// most desks run a few books; Compliance and Business Rules Authors run none. Two requests wait for the signed-in user.
const live = (id, at) => ({ id, status: 'Active', by: 'Pamela Ogochukwu', at });
const DESK_BOOKS = {
  'TEAM-001': [...['TBK000124', 'TBK000082', 'TBK000120', 'TBK000090'].map((b) => live(b, '2026-03-02T09:20:00')), { id: 'TBK000117', status: 'Pending removal', by: 'Chinedu Okafor', at: '2026-12-21T09:10:00' }],
  'TEAM-002': [...['TBK000123', 'TBK000097', 'TBK000099', 'TBK000098'].map((b) => live(b, '2026-03-04T11:45:00')), { id: 'TBK000115', status: 'Pending approval', by: 'Sarah Ojomo', at: '2026-12-21T08:40:00' }],
  'TEAM-003': [live('TBK000110', '2026-03-10T08:35:00')],
  'TEAM-004': ['TBK000114', 'TBK000075'].map((b) => live(b, '2026-04-01T14:10:00')),
  'TEAM-006': ['TBK000096', 'TBK000086'].map((b) => live(b, '2026-05-06T16:50:00')),
  'TEAM-007': ['TBK000084', 'TBK000088'].map((b) => live(b, '2026-06-12T09:05:00')),
  'TEAM-009': ['TBK000079', 'TBK000076'].map((b) => live(b, '2026-10-05T09:35:00')),
};
teams = teams.map((t) => ({ ...t, books: DESK_BOOKS[t.id] ?? [] }));
// one desk of each state: Equities waits as a new desk, Compliance has an edit waiting, Business Rules Authors is off
const SEED_STATE = {
  'TEAM-010': { status: 'Pending', pending: { type: 'create', by: 'Sarah Ojomo', at: '2026-12-21T10:15:00' } },
  'TEAM-005': {
    status: 'Submitted',
    description: 'KYC, sanctions screening, PEP and adverse media reviews.',
    pending: {
      type: 'edit',
      by: 'Chinedu Okafor',
      at: '2026-12-22T08:05:00',
      changes: [{ field: 'Description', from: 'KYC, sanctions screening and PEP reviews.', to: 'KYC, sanctions screening, PEP and adverse media reviews.' }],
      prior: { description: 'KYC, sanctions screening and PEP reviews.' },
    },
  },
  'TEAM-008': { status: 'Inactive' },
};
teams = teams.map((t) => (SEED_STATE[t.id] ? { ...t, ...SEED_STATE[t.id] } : t));

const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const put = (id, fn) => {
  teams = teams.map((t) => (t.id === id ? fn(t) : t));
  emit();
};

export const allTeams = () => teams;
export const useTeams = () => useSyncExternalStore(subscribe, () => teams);
export const findTeam = (id) => teams.find((t) => t.id === id) ?? null;
// the team's members that exist as users, as user records
export const membersOfTeam = (t) => (t?.memberIds ?? []).map(findUser).filter(Boolean);
export const memberName = (id) => {
  const user = findUser(id);
  return user ? fullName(user) : id;
};

// a team name is required and unique (any case); its alias follows the name. The team email is required, valid and unique.
export function validateTeam({ name, email }, id) {
  const errors = {};
  const n = String(name ?? '').trim();
  if (!n) errors.name = 'Enter a desk name.';
  else if (n.length > 60) errors.name = 'Use 60 characters or fewer.';
  else if (teams.some((t) => t.id !== id && t.name.toLowerCase() === n.toLowerCase())) errors.name = 'A desk with this name already exists.';
  const e = String(email ?? '').trim();
  if (!e) errors.email = 'Enter the desk email.';
  else if (!EMAIL.test(e)) errors.email = 'Enter a valid email address.';
  else if (teams.some((t) => t.id !== id && (t.email ?? '').toLowerCase() === e.toLowerCase())) errors.email = 'Another desk already uses this email.';
  return errors;
}

export function createTeam({ name, email, description, memberIds = [], tradingBookIds = [] }) {
  const n = Math.max(0, ...teams.map((t) => Number(t.id.split('-')[1]) || 0)) + 1;
  const t = team(n, name.trim(), String(description ?? '').trim(), [...new Set(memberIds)], new Date().toISOString().slice(0, 19), CURRENT_USER.name, String(email ?? '').trim().toLowerCase());
  t.books = [...new Set(tradingBookIds)].map((b) => ({ id: b, status: 'Active', by: CURRENT_USER.name, at: t.createdAt }));
  const nb = t.books.length;
  if (nb) t.activity[0].note += `, ${nb} trading book${nb === 1 ? '' : 's'}`;
  // a new desk waits for a second person before it is Active
  t.status = 'Pending';
  t.pending = { type: 'create', by: CURRENT_USER.name, at: t.createdAt };
  teams = [...teams, t];
  emit();
  return t;
}
const log = (t, action, note) => [entry(action, note), ...(t.activity ?? [])];
export const updateTeam = (id, { name, email, description }) =>
  put(id, (t) => {
    const next = { ...t, name: name.trim(), alias: aliasFor(name), email: String(email ?? t.email ?? '').trim().toLowerCase(), description: String(description ?? '').trim() };
    const changes = [
      t.name !== next.name && { field: 'Desk Name', from: t.name, to: next.name },
      (t.email ?? '') !== next.email && { field: 'Desk Email', from: t.email || '—', to: next.email || '—' },
      t.description !== next.description && { field: 'Description', from: t.description || '—', to: next.description || '—' },
    ].filter(Boolean);
    if (!changes.length) return t;
    const activity = [{ ...entry('Edited the desk'), changes }, ...(t.activity ?? [])];
    // a new desk still waiting (or an inactive one) just takes the edit; an Active desk's edit waits for approval (Submitted)
    if (t.status !== 'Active' && t.status !== 'Submitted') return { ...next, activity };
    // a deactivation or activation is already waiting: the edit just saves beside it
    if (t.pending && t.pending.type !== 'edit') return { ...next, activity };
    const prior = t.pending?.prior ?? { name: t.name, alias: t.alias, email: t.email, description: t.description };
    const earlier = t.pending?.changes ?? [];
    const merged = [
      ...earlier.filter((c) => !changes.some((n) => n.field === c.field)),
      ...changes.map((c) => ({ ...c, from: earlier.find((p) => p.field === c.field)?.from ?? c.from })),
    ];
    return { ...next, status: 'Submitted', pending: { type: 'edit', by: CURRENT_USER.name, at: new Date().toISOString().slice(0, 19), changes: merged, prior }, activity };
  });
// Deactivate (an Active desk) or Activate (an Inactive one): Submitted until a second person approves it
export const requestDeskState = (id, type) =>
  put(id, (t) => {
    if (t.pending || t.status !== (type === 'deactivate' ? 'Active' : 'Inactive')) return t;
    const pending = { type, by: CURRENT_USER.name, at: new Date().toISOString().slice(0, 19), prior: { status: t.status } };
    return { ...t, status: 'Submitted', pending, activity: log(t, type === 'deactivate' ? 'Asked to deactivate the desk' : 'Asked to activate the desk') };
  });
/* ---------- a desk's own approval: a new desk (Pending), an edit, a deactivation or an activation (Submitted) ---------- */
export const canDecideDesk = (t) => Boolean(t?.pending) && t.pending.by !== CURRENT_USER.name;
export const DESK_TASK = { create: 'New desk', edit: 'Desk changes', deactivate: 'Deactivate desk', activate: 'Activate desk' };
const APPROVED = { create: ['Active', 'Approved the desk'], edit: ['Active', 'Approved the changes'], deactivate: ['Inactive', 'Approved deactivating the desk'], activate: ['Active', 'Approved activating the desk'] };
export const deskStore = {
  approve: (id) =>
    put(id, (t) => {
      if (!t.pending) return t;
      const [status, action] = APPROVED[t.pending.type];
      return { ...t, status, pending: null, activity: log(t, action) };
    }),
  reject: (id, reason) =>
    put(id, (t) => {
      if (!t.pending) return t;
      const { type, prior } = t.pending;
      if (type === 'create') return { ...t, status: 'Inactive', pending: null, activity: log(t, 'Rejected the desk', reason) };
      if (type === 'edit') return { ...t, ...prior, status: 'Active', pending: null, activity: log(t, 'Rejected the changes', reason) };
      return { ...t, status: prior.status, pending: null, activity: log(t, type === 'deactivate' ? 'Rejected deactivating the desk' : 'Rejected activating the desk', reason) };
    }),
};
export const addMember = (id, userId) => put(id, (t) => (t.memberIds.includes(userId) ? t : { ...t, memberIds: [...t.memberIds, userId], activity: log(t, 'Added a member', memberName(userId)) }));
export const removeMember = (id, userId) => put(id, (t) => ({ ...t, memberIds: t.memberIds.filter((m) => m !== userId), activity: log(t, 'Removed a member', memberName(userId)) }));
/* ---------- a desk's trading books: every change waits for a second person ---------- */
const now = () => new Date().toISOString().slice(0, 19);
const me = () => CURRENT_USER.name;
const setLinks = (t, books, action, note) => ({ ...t, books, activity: log(t, action, note) });
// the books a desk runs now (a book waiting to come off still runs until that is approved)
export const liveBooks = (t) => (t?.books ?? []).filter((b) => b.status !== 'Pending approval');
export const bookOnDesk = (t, bookId) => (t?.books ?? []).some((b) => b.id === bookId);
export const requestAddBook = (id, bookId, name = bookId) =>
  put(id, (t) => (bookOnDesk(t, bookId) ? t : setLinks(t, [...t.books, { id: bookId, status: 'Pending approval', by: me(), at: now() }], 'Asked to add a trading book', name)));
export const requestRemoveBook = (id, bookId, name = bookId) =>
  put(id, (t) => setLinks(t, t.books.map((b) => (b.id === bookId ? { ...b, status: 'Pending removal', by: me(), at: now() } : b)), 'Asked to remove a trading book', name));
// cancel (by whoever asked) or reject (by the approver): the desk goes back to how it was
const undo = (t, bookId) => t.books.flatMap((b) => (b.id !== bookId ? [b] : b.status === 'Pending approval' ? [] : [{ ...b, status: 'Active' }]));
export const cancelBookRequest = (id, bookId, name = bookId) => put(id, (t) => setLinks(t, undo(t, bookId), 'Cancelled a trading book request', name));
export const rejectBookRequest = (id, bookId, name = bookId) => put(id, (t) => setLinks(t, undo(t, bookId), 'Rejected a trading book request', name));
export const approveBookRequest = (id, bookId, name = bookId) =>
  put(id, (t) => {
    const link = t.books.find((b) => b.id === bookId);
    const books = t.books.flatMap((b) => (b.id !== bookId ? [b] : b.status === 'Pending removal' ? [] : [{ ...b, status: 'Active' }]));
    return setLinks(t, books, link?.status === 'Pending removal' ? 'Approved removing a trading book' : 'Approved adding a trading book', name);
  });
export const canDecideBook = (link) => link.status !== 'Active' && link.by !== me();

// Home › My Work: new desks, desk edits and trading book changes on a desk, raised by someone else
export function useDeskBookTasks() {
  const ts = useTeams();
  return useMemo(
    () =>
      ts.flatMap((t) => [
        ...(canDecideDesk(t)
          ? [{ id: `desk-${t.id}`, category: 'desks', ref: t.name, product: DESK_TASK[t.pending.type], from: 'Desks', to: 'Administration', user: t.pending.by, submitted: t.pending.at, status: 'Submitted', path: `${TEAMS_BASE}/${t.id}` }]
          : []),
        ...t.books
          .filter(canDecideBook)
          .map((b) => ({
            id: `desk-${t.id}-${b.id}`,
            category: 'desks',
            ref: t.name,
            product: `${b.status === 'Pending removal' ? 'Remove' : 'Add'} ${(allTradingBooks() ?? []).find((x) => x.id === b.id)?.name ?? b.id}`,
            from: 'Desks',
            to: 'Administration',
            user: b.by,
            submitted: b.at,
            status: 'Submitted',
            path: `${TEAMS_BASE}/${t.id}?tab=books`,
          })),
      ]),
    [ts]
  );
}
export function deleteTeam(id) {
  teams = teams.filter((t) => t.id !== id);
  emit();
}
