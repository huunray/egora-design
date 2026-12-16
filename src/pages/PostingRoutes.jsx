import { Navigate, Route, Routes } from 'react-router-dom';
import { PostingEventNewPage, PostingEventsPage, PostingEventViewPage } from './PostingEventPages.jsx';
import { PostingRulesPage, PostingRuleViewPage, PostingRuleWizardPage } from './PostingRulePages.jsx';
import { JournalsPage, JournalViewPage, ManualJournalNewPage } from './PostingJournalPages.jsx';
import { BatchViewPage, HandoffPage } from './PostingHandoffPages.jsx';
import { ExceptionsPage } from './PostingExceptionsPage.jsx';

// Posting (its own sidebar module): /posting/… (opens on Events)
export default function PostingRoutes() {
  return (
    <Routes>
      <Route index element={<Navigate to="events" replace />} />
      <Route path="events" element={<PostingEventsPage />} />
      <Route path="events/new" element={<PostingEventNewPage />} />
      <Route path="events/:key" element={<PostingEventViewPage />} />
      <Route path="rules" element={<PostingRulesPage />} />
      <Route path="rules/new" element={<PostingRuleWizardPage />} />
      <Route path="rules/:id" element={<PostingRuleViewPage />} />
      <Route path="rules/:id/edit" element={<PostingRuleWizardPage />} />
      <Route path="journals" element={<JournalsPage />} />
      <Route path="journals/new" element={<ManualJournalNewPage />} />
      <Route path="journals/:id" element={<JournalViewPage />} />
      <Route path="handoff" element={<HandoffPage />} />
      <Route path="handoff/:id" element={<BatchViewPage />} />
      <Route path="exceptions" element={<ExceptionsPage />} />
      <Route path="*" element={<Navigate to="events" replace />} />
    </Routes>
  );
}
