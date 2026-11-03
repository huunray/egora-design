import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';

/**
 * Asks "Save or discard changes?" before leaving a form with unsaved edits — for in-app links (sidebar,
 * breadcrumbs, back arrow) and for closing the tab. Use `leave(path)` for the Cancel button.
 * `onSave` should run the form's own submit (it validates, then saves and navigates).
 */
export default function useUnsavedChanges(dirty, { onSave, saveLabel = 'Submit for approval', title = 'Save or discard changes?', description = 'You have unsaved changes on this page. Submit them for approval, or discard them and leave.' }) {
  const navigate = useNavigate();
  const [target, setTarget] = useState(null);

  useEffect(() => {
    if (!dirty) return undefined;
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank') return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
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
  }, [dirty]);

  const leave = (path) => (dirty ? setTarget(path) : navigate(path));

  const dialog = (
    <Modal
      open={target !== null}
      onClose={() => setTarget(null)}
      title={title}
      description={description}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={() => setTarget(null)}>
            Keep editing
          </Button>
          <Button
            variant="outline"
            block={false}
            onClick={() => {
              const path = target;
              setTarget(null);
              navigate(path);
            }}
          >
            Discard
          </Button>
          {onSave && (
            <Button
              block={false}
              onClick={() => {
                setTarget(null);
                onSave();
              }}
            >
              {saveLabel}
            </Button>
          )}
        </>
      }
    />
  );

  return { leave, dialog };
}
