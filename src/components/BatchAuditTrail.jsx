import RecordActivity from './ActivityPanel.jsx';
import { toTimelineItems } from './ActivityTimeline.jsx';
import { isInWorkflow } from '../data/batchDeals.js';
import { formatDateTime } from '../utils/format.js';

// A batch's timeline, oldest first: every queue decision (with user, time and reason), ending with a
// "Current queue" entry while the batch is still in the workflow
export function batchActivityItems(batch) {
  const steps = [...batch.history];
  if (isInWorkflow(batch)) steps.push({ id: `${batch.ref}-current`, action: `Current queue: ${batch.queue}`, by: batch.queue, at: new Date().toISOString() });
  return toTimelineItems(steps, formatDateTime);
}

// The batch's Activity, in the Activity side panel (header activity icon)
export default function BatchAuditTrail({ batch }) {
  return <RecordActivity items={batchActivityItems(batch)} />;
}
