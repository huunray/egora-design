import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from './mockData.js';
import { findUser, fullName } from './users.js';

/*
 * Administration › Teams (18 Nov 2026): named groups of system users with an @alias, used to mention or assign a
 * whole team at once. A team = { id, name, alias, description, memberIds (user ids), createdAt, createdBy, activity }
 * (activity newest first: { id, action, by, at, note? }, shown in the team's Activity panel).
 * Mock data for the current page load until the teams API exists.
 */

export const TEAMS_BASE = '/administration/teams';

// "Trading Team" → "@trading-team"
export const aliasFor = (name) => `@${String(name ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
const u = (...ns) => ns.map((n) => `USR-${String(n).padStart(4, '0')}`);
let actSeq = 0;
const entry = (action, note, by = CURRENT_USER.name, at = new Date().toISOString().slice(0, 19)) => ({ id: `ta${++actSeq}`, action, by, at, note });
const team = (n, name, description, memberIds, createdAt, createdBy = 'Pamela Ogochukwu') => ({
  id: `TEAM-${String(n).padStart(3, '0')}`,
  name,
  alias: aliasFor(name),
  description,
  memberIds,
  createdAt,
  createdBy,
  activity: [entry('Created the team', `${memberIds.length} member${memberIds.length === 1 ? '' : 's'}`, createdBy, createdAt)],
});

let teams = [
  team(1, 'Trading Team', 'FX and fixed income traders on the Lagos desk.', u(8, 9, 13, 17, 19, 21, 23, 29, 33, 35), '2026-03-02T09:15:00'),
  team(2, 'Dealers', 'Money market dealers who book and roll placements.', u(11, 14, 18, 25, 31, 37, 49), '2026-03-04T11:40:00'),
  team(3, 'Risk Office', 'Limit officers who set, monitor and resolve limits.', u(2, 4, 7, 12, 20), '2026-03-10T08:30:00', 'Omotoyosi Iodeyeyiwa'),
  team(4, 'Settlement Operations', 'Releases payments and keeps SSIs current.', u(22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 45), '2026-04-01T14:05:00', 'Sarah Ojomo'),
  team(5, 'Compliance', 'KYC, sanctions screening and PEP reviews.', u(6, 27, 39, 41), '2026-04-18T10:20:00'),
  team(6, 'Treasury Management', 'Heads of desk and the treasurer.', u(1, 2, 15), '2026-05-06T16:45:00'),
  team(7, 'ALCO', 'Asset and liability committee members.', u(1, 2, 4, 15, 46, 48, 50), '2026-06-12T09:00:00', 'Omotoyosi Iodeyeyiwa'),
  team(8, 'Business Rules Authors', 'Write and test decision rules.', u(5, 10, 16), '2026-09-21T13:30:00', 'Sarah Ojomo'),
];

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

export const useTeams = () => useSyncExternalStore(subscribe, () => teams);
export const findTeam = (id) => teams.find((t) => t.id === id) ?? null;
// the team's members that exist as users, as user records
export const membersOfTeam = (t) => (t?.memberIds ?? []).map(findUser).filter(Boolean);
export const memberName = (id) => {
  const user = findUser(id);
  return user ? fullName(user) : id;
};

// a team name is required and unique (any case); its alias follows the name
export function validateTeam({ name }, id) {
  const n = String(name ?? '').trim();
  if (!n) return { name: 'Enter a team name.' };
  if (n.length > 60) return { name: 'Use 60 characters or fewer.' };
  if (teams.some((t) => t.id !== id && t.name.toLowerCase() === n.toLowerCase())) return { name: 'A team with this name already exists.' };
  return {};
}

export function createTeam({ name, description, memberIds = [] }) {
  const n = Math.max(0, ...teams.map((t) => Number(t.id.split('-')[1]) || 0)) + 1;
  const t = team(n, name.trim(), String(description ?? '').trim(), [...new Set(memberIds)], new Date().toISOString().slice(0, 19), CURRENT_USER.name);
  teams = [...teams, t];
  emit();
  return t;
}
const log = (t, action, note) => [entry(action, note), ...(t.activity ?? [])];
export const updateTeam = (id, { name, description }) =>
  put(id, (t) => {
    const next = { ...t, name: name.trim(), alias: aliasFor(name), description: String(description ?? '').trim() };
    const changes = [
      t.name !== next.name && { field: 'Team Name', from: t.name, to: next.name },
      t.description !== next.description && { field: 'Description', from: t.description || '—', to: next.description || '—' },
    ].filter(Boolean);
    return changes.length ? { ...next, activity: [{ ...entry('Edited the team'), changes }, ...(t.activity ?? [])] } : t;
  });
export const addMember = (id, userId) => put(id, (t) => (t.memberIds.includes(userId) ? t : { ...t, memberIds: [...t.memberIds, userId], activity: log(t, 'Added a member', memberName(userId)) }));
export const removeMember = (id, userId) => put(id, (t) => ({ ...t, memberIds: t.memberIds.filter((m) => m !== userId), activity: log(t, 'Removed a member', memberName(userId)) }));
export function deleteTeam(id) {
  teams = teams.filter((t) => t.id !== id);
  emit();
}
