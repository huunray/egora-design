import { useSyncExternalStore } from 'react';
import { findTemplate } from '../config/dashboardCards.js';
import { CURRENT_USER } from './mockData.js';
import { findByUsername } from './users.js';
import { ADMIN_ROLE_ID, ME_USERNAME } from './adminAccess.js';

/*
 * Configuration › Dashboards. A dashboard: { id, name, template, cards: [{ id, type }] (in display order),
 * teamIds (system role ids), userIds, owner, createdAt, lastViewedAt }. Home › Dashboard shows the ones
 * assigned to the role the user is working as (avatar menu › Roles); Admin sees them all.
 */

export const DASHBOARDS_BASE = '/configuration/dashboards';
export const dashboardPath = (id) => `${DASHBOARDS_BASE}/${id}`;

let cardSeq = 0;
export const newCard = (type) => ({ id: `c${++cardSeq}`, type });
const cardsOf = (templateId) => (findTemplate(templateId)?.cards ?? []).map(newCard);

const meId = () => findByUsername(ME_USERNAME)?.id;

// [name, template, team role ids, assigned to me, owner, created, last viewed]
const SEED_ROWS = [
  ['Executive Overview', 'management', ['SR-0001', 'SR-0002'], true, CURRENT_USER.name, '2026-08-18T10:12:00', '2026-11-03T17:40:00'],
  ['Treasury Team', 'treasury-desk', ['SR-0003', 'SR-0004'], false, 'Sarah Ojomo', '2026-09-02T09:30:00', '2026-11-03T08:05:00'],
  ['Finance Team', 'liquidity', ['SR-0013'], false, 'Grace Williams', '2026-09-15T14:20:00', '2026-11-02T15:12:00'],
  ['Financial Reports', 'management', ['SR-0015'], false, 'Grace Williams', '2026-09-22T11:05:00', '2026-10-30T09:48:00'],
  ['Risk & Compliance', 'risk', ['SR-0008', 'SR-0010', 'SR-0021'], false, CURRENT_USER.name, '2026-10-06T16:40:00', '2026-11-03T12:22:00'],
  ['Back Office Operations', 'approvals', ['SR-0006', 'SR-0011', 'SR-0012'], false, 'Sarah Ojomo', '2026-10-14T08:55:00', '2026-11-01T10:30:00'],
];

const SEED = SEED_ROWS.map(([name, template, teamIds, mine, owner, createdAt, lastViewedAt], i) => ({
  id: `DB-${String(i + 1).padStart(4, '0')}`,
  name,
  template,
  cards: cardsOf(template),
  teamIds,
  userIds: mine && meId() ? [meId()] : [],
  owner,
  createdAt,
  lastViewedAt,
}));

let state = SEED;
const listeners = new Set();
const set = (next) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useDashboards = () => useSyncExternalStore(subscribe, () => state);
export const findDashboard = (id) => state.find((d) => d.id === id);
export const templateCards = cardsOf;

// what Home › Dashboard shows while the user works as `roleId`: Admin sees every dashboard; any other role
// (team) has one dashboard — the one assigned to it
export const dashboardsFor = (all, roleId) => (roleId === ADMIN_ROLE_ID ? all : all.filter((d) => d.teamIds.includes(roleId)).slice(0, 1));

// a team has one dashboard: the other dashboard a role is already assigned to (Admin isn't limited)
export const dashboardOfTeam = (all, roleId, exceptId) => (roleId === ADMIN_ROLE_ID ? null : all.find((d) => d.id !== exceptId && d.teamIds.includes(roleId)) ?? null);

export const dashboardsStore = {
  create({ name, template, cards, teamIds, userIds }) {
    const id = `DB-${String(Math.max(0, ...state.map((d) => Number(d.id.slice(3)) || 0)) + 1).padStart(4, '0')}`;
    const at = new Date().toISOString();
    const dashboard = { id, name: name.trim(), template, cards, teamIds, userIds, owner: CURRENT_USER.name, createdAt: at, lastViewedAt: null };
    set([dashboard, ...state]);
    return dashboard;
  },
  update(id, changes) {
    set(state.map((d) => (d.id === id ? { ...d, ...changes, name: (changes.name ?? d.name).trim() } : d)));
  },
  viewed(id) {
    set(state.map((d) => (d.id === id ? { ...d, lastViewedAt: new Date().toISOString() } : d)));
  },
};
