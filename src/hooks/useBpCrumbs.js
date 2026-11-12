import { useLocation } from 'react-router-dom';
import { bpLibraryCrumbs, useBpLibraryVersion } from '../data/bpLibrary.js';
import { useWorkflows } from '../data/bpWorkflows.js';
import { useRuns, workflowCrumbs } from '../data/bpRuns.js';

/**
 * Breadcrumbs for Business Process pages below a menu entry (create, view, design, run pages):
 * returns [{ label, to? }] (last item = current page, no link) or null to fall back to the menu trail.
 * e.g. Home › Business Process › Queues › Treasury input queue
 */
export default function useBpCrumbs() {
  const { pathname } = useLocation();
  useBpLibraryVersion(); // an item's name changes when an edit is approved
  useWorkflows();
  useRuns();
  // library items (queues, rules, integrations, checklist items, AI skills, templates)
  const library = bpLibraryCrumbs(pathname);
  if (library) return library;
  // workflows, workflow history, runs and batches
  const workflows = workflowCrumbs(pathname);
  if (workflows) return workflows;
  return null;
}
