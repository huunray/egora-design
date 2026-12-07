import { useLocation } from 'react-router-dom';
import AccBooksTab from '../components/AccBooksTab.jsx';
import AccEventsTab from '../components/AccEventsTab.jsx';
import AccRulesTab from '../components/AccRulesTab.jsx';
import AccAuditTab from '../components/AccAuditTab.jsx';
import { useAccounting } from '../data/accounting.js';
import { accountingSectionAt } from '../config/navigation.js';
import './AccountingPages.css';

// Configuration › Accounting: books, events and rules, plus the audit trail.
// Each section is picked from the Accounting sub-menu in the sidebar (?tab=) and opens straight on its table.
export default function AccountingPage() {
  useAccounting();
  const { pathname, search } = useLocation();
  const { tab } = accountingSectionAt(pathname, search) ?? { tab: 'events' };

  return (
    <div className="acc-page">
      {tab === 'books' && <AccBooksTab />}
      {tab === 'events' && <AccEventsTab />}
      {tab === 'rules' && <AccRulesTab />}
      {tab === 'audit' && <AccAuditTab />}
    </div>
  );
}
