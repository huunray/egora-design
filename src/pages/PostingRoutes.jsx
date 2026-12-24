import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { PostingEventNewPage, PostingEventsPage, PostingEventViewPage } from './PostingEventPages.jsx';
import { PostingRulesPage, PostingRuleViewPage, PostingRuleWizardPage } from './PostingRulePages.jsx';
import { JournalViewPage } from './PostingJournalPages.jsx';
import { JnlNewPage, JnlPage } from './PostingJnlPages.jsx';
import { findJnl } from '../data/posting/journals.js';
import { GlBatchPage, GlHandoffPage } from './PostingGlPages.jsx';
import { ExceptionsPage } from './PostingExceptionsPage.jsx';
import { PostingOverviewPage } from './PostingOverviewPages.jsx';
import { PostingEventLogPage, PostingEventPostPage, PostingLogEventPage } from './PostingEventLogPages.jsx';

// a journal opens over the Journals list (22 Dec 2026); the hand-off batches' older journals keep their own page
function JournalRoute() {
  const { id } = useParams();
  return findJnl(id) ? <JnlPage /> : <JournalViewPage />;
}

// Posting (its own sidebar module): /posting/… (opens on Overview since 22 Dec 2026)
export default function PostingRoutes() {
  return (
    <Routes>
      <Route index element={<Navigate to="overview" replace />} />
      <Route path="overview" element={<PostingOverviewPage />} />
      <Route path="log" element={<PostingEventLogPage />} />
      <Route path="log/new" element={<PostingEventPostPage />} />
      <Route path="log/:id" element={<PostingLogEventPage />} />
      <Route path="events" element={<PostingEventsPage />} />
      <Route path="events/new" element={<PostingEventNewPage />} />
      <Route path="events/:key" element={<PostingEventViewPage />} />
      <Route path="rules" element={<PostingRulesPage />} />
      <Route path="rules/new" element={<PostingRuleWizardPage />} />
      <Route path="rules/:id" element={<PostingRuleViewPage />} />
      <Route path="rules/:id/edit" element={<PostingRuleWizardPage />} />
      <Route path="journals" element={<JnlPage />} />
      <Route path="journals/new" element={<JnlNewPage />} />
      <Route path="journals/:id" element={<JournalRoute />} />
      <Route path="handoff" element={<GlHandoffPage />} />
      <Route path="handoff/:id" element={<GlBatchPage />} />
      <Route path="exceptions" element={<ExceptionsPage />} />
      <Route path="*" element={<Navigate to="overview" replace />} />
    </Routes>
  );
}
