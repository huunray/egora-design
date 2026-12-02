import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAppVersion } from '../state/appVersion.js';
import { useHasActivity } from '../state/activityPanel.js';
import { ActivityButton } from './ActivityPanel.jsx';
import './PageHeader.css';

// Standard page title block, used at the top of every page.
// `status` is a pill right after the title.
// `onBack` turns the back arrow into a button (for screens shown in place, with no URL of their own)
export default function PageHeader({ title, subtitle, actions, backTo, onBack, status }) {
  const version = useAppVersion();
  // a view page with a record's activity gets the activity icon after its own action buttons
  const withActivity = useHasActivity();
  return (
    <header className="page-header">
      <div>
        <div className="page-header__title-row">
          {onBack ? (
            <button type="button" className="page-header__back" aria-label="Back" onClick={onBack}>
              <ArrowLeft size={16} />
            </button>
          ) : (
            backTo && (
              <Link to={backTo} className="page-header__back" aria-label="Back">
                <ArrowLeft size={16} />
              </Link>
            )
          )}
          <h1 className="page-header__title">{title}</h1>
          {status}
        </div>
        {subtitle && <div className={`page-header__subtitle${typeof subtitle === 'string' ? ' page-header__subtitle--text' : ''}`}>{subtitle}</div>}
      </div>
      {actions || withActivity ? (
        <div className="page-header__actions">
          {actions}
          {withActivity && <ActivityButton />}
        </div>
      ) : (
        version === 'v2' && <div className="page-header__actions page-header__slot" />
      )}
    </header>
  );
}
