import { isValidElement } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAppVersion } from '../state/appVersion.js';
import { useHasActivity } from '../state/activityPanel.js';
import { ActivityButton } from './ActivityPanel.jsx';
import './PageHeader.css';

// the plain words of a title (a string, or an element such as TitleInfo wrapping one)
const words = (t) => (typeof t === 'string' ? t : isValidElement(t) ? [].concat(t.props.children ?? []).map(words).join('') : '');
/* A create or edit page's header (16 Dec 2026): back and title only — no description line under it (the user
   asked for it to go). In the stacked layout it lines up with the form card (CSS); in the two-column layout it stays left. */
// Standard page title block, used at the top of every page.
// `status` is a pill right after the title.
// `onBack` turns the back arrow into a button (for screens shown in place, with no URL of their own)
export default function PageHeader({ title, subtitle, actions, backTo, onBack, status }) {
  const version = useAppVersion();
  const { pathname } = useLocation();
  const isForm = /\/(new(-[a-z]+)?|edit)(\/[^/]+)?$/.test(pathname) || /^(New|Edit|Create)\s/.test(words(title).trim());
  const line = isForm ? null : subtitle;
  // a view page with a record's activity gets the activity icon after its own action buttons
  const withActivity = useHasActivity();
  return (
    <header className={`page-header${isForm ? ' page-header--form' : ''}`}>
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
        {line && <div className={`page-header__subtitle${typeof line === 'string' ? ' page-header__subtitle--text' : ''}`}>{line}</div>}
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
