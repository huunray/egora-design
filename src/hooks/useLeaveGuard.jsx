import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';

// what counts as the user changing a form: typing in it, or picking an option, a radio, a switch or a tick while a form is open
const PICKS = '[role="option"], [role="radio"], [role="switch"], [role="checkbox"], [role="menuitemradio"], .dd-opt, .ms__opt, .lookup__row';
const formOpen = () => Boolean(document.querySelector('.form-layout, .modal__card form'));

/**
 * Leaving a form the user has changed asks first (16 Dec 2026): `guard(go)` runs `go` straight away, unless a form
 * on screen has been typed in or picked from since the page opened. Then it asks: Keep editing, or Discard and go.
 * The sample values a create page fills itself with do not count; only the user's own input does.
 */
export default function useLeaveGuard() {
  const { pathname } = useLocation();
  const dirty = useRef(false);
  const [pending, setPending] = useState(null);

  useEffect(() => {
    dirty.current = false;
  }, [pathname]);

  useEffect(() => {
    const onInput = (e) => {
      if (e.isTrusted && e.target.closest?.('.form-layout, .modal__card')) dirty.current = true;
    };
    const onPick = (e) => {
      if (e.isTrusted && e.target.closest?.(PICKS) && formOpen()) dirty.current = true;
    };
    document.addEventListener('input', onInput, true);
    document.addEventListener('click', onPick, true);
    return () => {
      document.removeEventListener('input', onInput, true);
      document.removeEventListener('click', onPick, true);
    };
  }, []);

  const guard = (go) => (dirty.current && formOpen() ? setPending(() => go) : go());

  const dialog = (
    <Modal
      open={pending !== null}
      onClose={() => setPending(null)}
      title="Discard changes?"
      description="You have changes on this form that are not saved. Discard them and leave, or keep editing."
      actions={
        <>
          <Button variant="neutral" block={false} onClick={() => setPending(null)}>
            Keep editing
          </Button>
          <Button
            block={false}
            onClick={() => {
              const go = pending;
              setPending(null);
              dirty.current = false;
              go();
            }}
          >
            Discard and leave
          </Button>
        </>
      }
    />
  );

  return { guard, dialog };
}
