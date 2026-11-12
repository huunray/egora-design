import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { LIMIT_BASE } from '../config/marketRisk.js';
import { limitModuleOf } from '../data/limits.js';
import { LimitNewPage, LimitPage, LimitViewPage } from './LimitPages.jsx';

// a sub-module's page, or back to the Limit page for an unknown <slug>
function BySlug({ page }) {
  const { slug, id } = useParams();
  const mod = limitModuleOf(slug);
  if (!mod) return <Navigate to={LIMIT_BASE} replace />;
  if (page === 'list') return <Navigate to={mod.listPath} replace />;
  if (page === 'edit') return <Navigate to={`${mod.recordPath(id)}?edit=1`} replace />;
  return page === 'new' ? <LimitNewPage key={slug} mod={mod} /> : <LimitViewPage key={slug} mod={mod} />;
}

// Every address under /configuration/limits/* : the Limit page (tabs) and each sub-module's create / view pages
export default function LimitRoutes() {
  return (
    <Routes>
      <Route index element={<LimitPage />} />
      <Route path=":slug" element={<BySlug page="list" />} />
      <Route path=":slug/new" element={<BySlug page="new" />} />
      <Route path=":slug/:id" element={<BySlug page="view" />} />
      <Route path=":slug/:id/edit" element={<BySlug page="edit" />} />
      <Route path="*" element={<Navigate to={LIMIT_BASE} replace />} />
    </Routes>
  );
}
