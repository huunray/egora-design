import { Navigate, Route, Routes } from 'react-router-dom';
import PlaceholderPage from './PlaceholderPage.jsx';
import { bpLibraryRoutes } from './BpLibraryPages.jsx';
import { WorkflowDesignPage, WorkflowNewPage, WorkflowViewPage, WorkflowsListPage } from './BpWorkflowPages.jsx';
import { RunPage, WorkflowHistoryPage } from './BpRunPages.jsx';

// Every address under /business-process/* (the batch view page /business-process/workflow-history/batched/:ref is routed in App.jsx)
export default function BusinessProcessRoutes() {
  return (
    <Routes>
      <Route index element={<Navigate to="workflows" replace />} />
      {/* library items: queues, decision rules, transformation rules, integrations, checklist items, AI skills, templates */}
      {bpLibraryRoutes()}
      {/* workflows, the designer, Workflow History and runs */}
      <Route path="workflows" element={<WorkflowsListPage />} />
      <Route path="workflows/new" element={<WorkflowNewPage />} />
      <Route path="workflows/:id" element={<WorkflowViewPage />} />
      <Route path="workflows/:id/design" element={<WorkflowDesignPage />} />
      <Route path="workflow-history" element={<WorkflowHistoryPage />} />
      <Route path="workflow-history/:id" element={<RunPage />} />
      <Route path="*" element={<PlaceholderPage />} />
    </Routes>
  );
}
