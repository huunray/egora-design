import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import PageHeader from './PageHeader.jsx';
import Panel from './Panel.jsx';
import EmptyState from './EmptyState.jsx';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import { useToast } from './Toast.jsx';
import { ADMIN_BASE, CAN_VIEW_AUTHORITIES, FOUR_EYES_ENABLED } from '../data/adminAccess.js';
import { discardAll, saveAll, useStaged } from '../data/adminStaging.js';

// "You don't have access" in place of a page's content
export function AdminLock({ title = 'Administration' }) {
  return (
    <div>
      <PageHeader title={title} />
      <Panel>
        <EmptyState icon={Lock} title="You don’t have access" description="Ask an administrator to give one of your roles access to this page." />
      </Panel>
    </div>
  );
}

/**
 * Wraps every Administration page: the access lock, and — while changes are staged — a Save / Discard / Cancel
 * prompt when leaving Administration (a link outside it, or closing the tab).
 */
export default function AdminLayout() {
  const staged = useStaged();
  const navigate = useNavigate();
  const toast = useToast();
  const [target, setTarget] = useState(null);
  const [errors, setErrors] = useState([]);
  const pending = staged.length > 0;

  useEffect(() => {
    if (!pending) return undefined;
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank') return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname.startsWith(ADMIN_BASE)) return;
      e.preventDefault();
      e.stopPropagation();
      setErrors([]);
      setTarget(url.pathname + url.search + url.hash);
    };
    const onUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [pending]);

  if (!CAN_VIEW_AUTHORITIES) return <AdminLock />;

  const go = () => {
    const path = target;
    setTarget(null);
    navigate(path);
  };

  return (
    <>
      <Outlet />
      <Modal
        open={target !== null}
        onClose={() => setTarget(null)}
        title="Save your staged changes?"
        description={`You have ${staged.length} staged change${staged.length === 1 ? '' : 's'} in Administration that ${staged.length === 1 ? 'hasn’t' : 'haven’t'} been saved.`}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="outline"
              block={false}
              onClick={() => {
                discardAll();
                go();
              }}
            >
              Discard
            </Button>
            <Button
              block={false}
              onClick={() => {
                const result = saveAll();
                if (!result.ok) return setErrors(result.errors);
                toast(FOUR_EYES_ENABLED ? `${result.count} change${result.count === 1 ? '' : 's'} submitted for approval` : 'Changes saved');
                go();
              }}
            >
              {FOUR_EYES_ENABLED ? 'Save all for approval' : 'Save all'}
            </Button>
          </>
        }
      >
        {errors.length > 0 && (
          <ul className="field__error" style={{ margin: 0, paddingLeft: 18 }}>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  );
}
