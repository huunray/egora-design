import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { clearBrAlert, useBrAlert } from '../data/businessRules.js';
import BrWhereDialog from './BrWhereDialog.jsx';

const ICONS = { success: CheckCircle2, error: XCircle, info: Info };

/*
 * The Business Rules alert bar (spec §2.2): green for successes, red for page errors, blue for notes; dismissible.
 * Render it once at the top of every Business Rules page. It stays across the navigation that follows an action
 * (e.g. Create → the workspace) and clears when the user then moves to another page.
 */
export default function BrAlert() {
  const alert = useBrAlert();
  const { pathname } = useLocation();
  const shownOn = useRef(null);
  useEffect(() => {
    if (!alert) return;
    if (shownOn.current?.id !== alert.id) shownOn.current = { id: alert.id, path: pathname };
    else if (shownOn.current.path !== pathname) {
      // the page the action itself opened keeps the alert; a later move clears it
      if (Date.now() - alert.at < 1500) shownOn.current.path = pathname;
      else clearBrAlert();
    }
  }, [alert, pathname]);
  if (!alert) return <BrWhereDialog />;
  const Icon = ICONS[alert.tone] ?? Info;
  return (
    <>
    <BrWhereDialog />
    <div className={`br-alert br-alert--${alert.tone}`} role={alert.tone === 'error' ? 'alert' : 'status'}>
      <Icon size={16} className="br-alert__icon" />
      <p className="br-alert__text">{alert.text}</p>
      <button type="button" className="br-alert__close" aria-label="Dismiss" onClick={clearBrAlert}>
        <X size={14} />
      </button>
    </div>
    </>
  );
}
