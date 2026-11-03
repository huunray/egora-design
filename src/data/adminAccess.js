import { CURRENT_USER } from './mockData.js';

/*
 * Administration switches and constants. These are client-side conveniences, NOT security:
 * the server must repeat every check (see the Administration design doc, §12).
 */
export const CAN_VIEW_AUTHORITIES = true; // see the Administration modules
export const CAN_MODIFY_AUTHORITIES = true; // create / edit / recycle / stage
export const CAN_VIEW_AUDIT_TRAIL = true; // open Audits
export const FOUR_EYES_ENABLED = true; // Save all submits for approval instead of applying
export const ENFORCE_SIDEBAR_AUTHORITIES = false; // sidebar shows only pages the user's roles enable

export const NO_MODIFY = 'You don’t have permission to change Administration records.';
export const WAITING_APPROVAL = 'A change is waiting for approval';

// the signed-in administrator, as a user of Egora
export const ME_NAME = CURRENT_USER.name;
export const ME_USERNAME = 'pamela.ogochukwu';

export const ADMIN_BASE = '/administration';
export const ROLES_BASE = `${ADMIN_BASE}/system-roles`;
export const USERS_BASE = `${ADMIN_BASE}/users`;
export const AUTHORITIES_BASE = `${ADMIN_BASE}/authorities`;
export const POLICIES_PATH = `${ADMIN_BASE}/policies`;
export const AUDIT_BASE = `${ADMIN_BASE}/manage-audit-trail`;

// the built-in role every installation has; it can't be renamed or recycled
export const ADMIN_ROLE_ID = 'SR-0001';
