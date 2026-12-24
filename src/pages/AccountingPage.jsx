import { useLocation } from 'react-router-dom';
// Accounting Books redone 21 Dec 2026 (AccBookPages.jsx); the earlier AccBooksTab is parked in components, not shown
import { AccBooksList } from './AccBookPages.jsx';
// Accounting Events redone 21 Dec 2026 (AccEventPages.jsx); the earlier AccEventsTab is parked in components, not shown
import { AccEventsList } from './AccEventPages.jsx';
// Posting Rules (21 Dec 2026, AccPostingRulePages.jsx) replace the earlier Accounting Rules; AccRulesTab is parked in components, not shown
import { AccPostingRulesList } from './AccPostingRulePages.jsx';
import { AccRolesList } from './AccRolePages.jsx';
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
      {tab === 'books' && <AccBooksList />}
      {tab === 'events' && <AccEventsList />}
      {tab === 'rules' && <AccPostingRulesList />}
      {tab === 'roles' && <AccRolesList />}
    </div>
  );
}
