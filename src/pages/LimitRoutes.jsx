import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { LIMIT_BASE } from '../config/limits.js';
import { LimitDefinitionsPage, LimitNewPage, LimitTypesPage, LimitViewPage } from './LimitPages.jsx';
import { LimitHierarchyPage, LimitMonitoringPage } from './LimitOpsPages.jsx';
import { CheckTransactionPage, DayEndPage } from './LimitToolPages.jsx';

// Every address under /configuration/limits/* : the sub-menu pages, and a limit's New and view pages
export default function LimitRoutes() {
  return (
    <Routes>
      <Route index element={<LimitDefinitionsPage />} />
      <Route path="new" element={<LimitNewPage />} />
      <Route path="types" element={<LimitTypesPage />} />
      <Route path="hierarchy" element={<LimitHierarchyPage />} />
      <Route path="monitoring" element={<LimitMonitoringPage />} />
      <Route path="check-transaction" element={<CheckTransactionPage />} />
      <Route path="day-end" element={<DayEndPage />} />
      {/* Breach & Alerts now lives inside Limit Monitoring; old links (?alert=ALT-…) open the alert there */}
      <Route path="alerts" element={<AlertsAddress />} />
      {/* the Approval Queue was removed: requests reach the approver through Home › My Work */}
      <Route path="approvals" element={<Navigate to="/home" replace />} />
      <Route path=":id" element={<LimitViewPage />} />
      <Route path=":id/edit" element={<EditAddress />} />
      <Route path="*" element={<Navigate to={LIMIT_BASE} replace />} />
    </Routes>
  );
}

// an edit address opens the view with Edit already on
function EditAddress() {
  const { id } = useParams();
  return <Navigate to={`${LIMIT_BASE}/${encodeURIComponent(id)}?edit=1`} replace />;
}

// an old Breach & Alerts address opens Limit Monitoring, keeping ?alert=
function AlertsAddress() {
  const { search } = useLocation();
  return <Navigate to={`${LIMIT_BASE}/monitoring${search}`} replace />;
}
