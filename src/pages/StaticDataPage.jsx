import { Navigate } from 'react-router-dom';
import { STATIC_DATA_GROUPS } from '../config/staticData.js';

// There's no Static Data landing page anymore — the sidebar submenu goes straight into a
// category's table (or its tabbed list page, for a category with several tables). A stray
// link to /static-data itself falls back to the first category's first table.
export default function StaticDataPage() {
  return <Navigate to={STATIC_DATA_GROUPS[0].tables[0].to} replace />;
}
