import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import PlaceholderPage from './PlaceholderPage.jsx';
import { bpLibraryRoutes } from './BpLibraryPages.jsx';
import { WorkflowViewPage } from './BpWorkflowPages.jsx';
import { WorkflowBuilderPage, WorkflowSubjectPage, WorkflowsPage } from './BpWorkflowScreens.jsx';
import { RunPage, WorkflowHistoryPage } from './BpRunPages.jsx';
import { subjectPath, WORKFLOWS_BASE } from '../data/bpWorkflows.js';

// The old New workflow page: open the product's page with Create workflow instead
function OldNewWorkflow() {
  const [p] = useSearchParams();
  const kind = p.get('kind') === 'setup' || p.get('record') ? 'setup' : 'product';
  const subject = kind === 'setup' ? p.get('record') : p.get('product');
  if (!subject) return <Navigate to={`${WORKFLOWS_BASE}${kind === 'setup' ? '?tab=setup' : ''}`} replace />;
  return <Navigate to={`${subjectPath(kind, subject)}${p.get('action') ? `?create=${p.get('action')}` : ''}`} replace />;
}

// Every address under /business-process/* (the batch view page /business-process/workflow-history/batched/:ref is routed in App.jsx)
export default function BusinessProcessRoutes() {
  return (
    <Routes>
      <Route index element={<Navigate to="workflows" replace />} />
      {/* library items: queues, transformation rules, integrations, checklist items, AI skills, templates */}
      {bpLibraryRoutes()}
      {/* workflows: the product grid, a product's workflows, the builder, a workflow's history */}
      <Route path="workflows" element={<WorkflowsPage />} />
      <Route path="workflows/new" element={<OldNewWorkflow />} />
      <Route path="workflows/products/:subjectId" element={<WorkflowSubjectPage key="product" kind="product" />} />
      <Route path="workflows/records/:subjectId" element={<WorkflowSubjectPage key="setup" kind="setup" />} />
      <Route path="workflows/:id" element={<WorkflowViewPage />} />
      <Route path="workflows/:id/design" element={<WorkflowBuilderPage />} />
      <Route path="workflow-history" element={<WorkflowHistoryPage />} />
      <Route path="workflow-history/:id" element={<RunPage />} />
      {/* Decision Rules was removed (30 Nov 2026): old addresses open Workflows */}
      <Route path="decision-rules/*" element={<Navigate to="/business-process/workflows" replace />} />
      <Route path="*" element={<PlaceholderPage />} />
    </Routes>
  );
}
