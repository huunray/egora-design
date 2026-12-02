// Breadcrumb names for the Messaging Framework records (one place, so the crumbs hook doesn't know every store)
import { findException, useExceptions } from './exceptions.js';
import { findRequest, useChangeRequests } from './changeRequests.js';
import { findSender, useSenders } from './senders.js';
import { findSetup, useSetups } from './setups.js';
import { findTemplate, useTemplates } from './templates.js';

export function useFrameworkStores() {
  useExceptions();
  useChangeRequests();
  useSenders();
  useSetups();
  useTemplates();
}

export function recordLabel(seg, id) {
  if (seg === 'exceptions') return findException(id)?.id ?? 'Not found';
  if (seg === 'setup') return findSetup(id) ? `Set-up ${id}` : 'Not found';
  if (seg === 'senders') return findSender(id) ? `Config ${id}` : 'Not found';
  if (seg === 'templates') return findTemplate(id)?.name ?? 'Not found';
  if (seg === 'approvals') return findRequest(id) ? `Request ${id}` : 'Not found';
  return id;
}
