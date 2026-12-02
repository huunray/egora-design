// Every Messaging approval that reaches Home › My Work (no approval queue pages inside the module)
import { useOutgoingTasks } from './outgoing.js';
import { useChangeRequestTasks } from './changeRequests.js';
import { useExceptionTasks } from './exceptions.js';

// GPI Tracker and Product Map are parked (24 Nov 2026), so only Outgoing approvals reach My Work for now;
// add useGpiTasks() (gpi.js) and useProductMapTasks() (productMap.js) back when they return
export function useMessagingTasks() {
  const out = useOutgoingTasks();
  const changes = useChangeRequestTasks();
  const exceptions = useExceptionTasks();
  return [...out, ...changes, ...exceptions];
}
