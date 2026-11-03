import { useState } from 'react';
import { Layers, Send, Trash2, Undo2 } from 'lucide-react';
import Button from './Button.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useToast } from './Toast.jsx';
import { discardAll, labelOf, saveAll, unstage, useStaged } from '../data/adminStaging.js';
import { useSystemRoles } from '../data/systemRoles.js';
import { useUsers } from '../data/users.js';
import { FOUR_EYES_ENABLED } from '../data/adminAccess.js';
import './AdminStagedBar.css';

/**
 * "N staged changes — not saved yet": every change staged anywhere in Administration (roles, users, role
 * authorities, policies), each with Undo, plus Discard all and Save all for approval. Renders nothing when empty.
 */
export default function AdminStagedBar() {
  const staged = useStaged();
  useSystemRoles();
  useUsers();
  const toast = useToast();
  const [errors, setErrors] = useState([]);
  const [discarding, setDiscarding] = useState(false);

  if (!staged.length) return null;

  const save = () => {
    const result = saveAll();
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    toast(FOUR_EYES_ENABLED ? `${result.count} change${result.count === 1 ? '' : 's'} submitted for approval` : `${result.count} change${result.count === 1 ? '' : 's'} saved`);
  };

  return (
    <section className="staged-bar" aria-label="Staged changes">
      <div className="staged-bar__head">
        <span className="staged-bar__icon">
          <Layers size={17} />
        </span>
        <div className="staged-bar__title">
          <b>
            {staged.length} staged change{staged.length === 1 ? '' : 's'} — not saved yet
          </b>
          <small>{FOUR_EYES_ENABLED ? 'Nothing takes effect until you save all and a second administrator approves.' : 'Nothing takes effect until you save all.'}</small>
        </div>
        <div className="staged-bar__actions">
          <Button variant="neutral" block={false} className="btn--sm" onClick={() => setDiscarding(true)}>
            <Trash2 size={14} />
            Discard all
          </Button>
          <Button block={false} className="btn--sm" onClick={save}>
            <Send size={14} />
            {FOUR_EYES_ENABLED ? 'Save all for approval' : 'Save all'}
          </Button>
        </div>
      </div>

      <ul className="staged-bar__list">
        {staged.map((c) => (
          <li key={c.id}>
            <span>{labelOf(c)}</span>
            <button type="button" className="staged-bar__undo" onClick={() => (setErrors([]), unstage(c.id))}>
              <Undo2 size={13} />
              Undo
            </button>
          </li>
        ))}
      </ul>

      {errors.length > 0 && (
        <div className="staged-bar__errors" role="alert">
          <b>Nothing was saved.</b>
          <ul>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={discarding}
        title="Discard all staged changes?"
        message={`The ${staged.length} staged change${staged.length === 1 ? '' : 's'} will be thrown away. Nothing has been saved yet.`}
        confirmLabel="Discard all"
        onCancel={() => setDiscarding(false)}
        onConfirm={() => {
          discardAll();
          setErrors([]);
          setDiscarding(false);
          toast('Staged changes discarded');
        }}
      />
    </section>
  );
}
