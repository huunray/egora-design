import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, CheckCircle2, EyeOff, Eye, Pencil, Power, ShieldAlert, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import TextField from '../components/TextField.jsx';
import { useToast } from '../components/Toast.jsx';
import { entitiesStore, entityStatus, isLastActiveProcessingOrg, referencesFor } from '../data/legalEntities.js';

export const LE_BASE = '/static-data/legal-entity/legal-entity';

// Mock permission: only users with the entity-management permission can enable, disable, delete or anonymize.
export const CAN_MANAGE_ENTITIES = true;
export const NO_PERMISSION = 'You need the “Manage Legal Entities” permission';
const WAITING = 'A change is waiting for approval';
export const LAST_PO_MESSAGE = 'At least one Processing Org must stay active.';

/**
 * Row/page actions for legal entities: View, Edit, Enable / Disable, Delete, Anonymize.
 * Status changes go to approval; the last active Processing Org can't be disabled or deleted; deleting is
 * blocked while the entity is referenced (listing where, with "Disable instead"). Render `dialogs` once.
 */
export default function useEntityActions({ includeView = true, onDeleted, allowDelete = true } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [switching, setSwitching] = useState(null); // { entity, to: 'Enabled' | 'Disabled' }
  const [guard, setGuard] = useState(null); // entity whose last-PO rule blocked an action
  const [deleting, setDeleting] = useState(null);
  const [anonymizing, setAnonymizing] = useState(null);
  const [code, setCode] = useState('');

  const closeSwitch = useCallback(() => setSwitching(null), []);
  const closeGuard = useCallback(() => setGuard(null), []);
  const closeDelete = useCallback(() => setDeleting(null), []);
  const closeAnon = useCallback(() => {
    setAnonymizing(null);
    setCode('');
  }, []);

  const requestDisable = (e) => (isLastActiveProcessingOrg(e) ? setGuard(e) : setSwitching({ entity: e, to: 'Disabled' }));

  const itemsFor = (e) => {
    const status = entityStatus(e);
    const waiting = e.status === 'Pending approval';
    const locked = !CAN_MANAGE_ENTITIES;
    const enabled = status === 'Enabled';
    return [
      includeView && { label: 'View', icon: Eye, onClick: () => navigate(`${LE_BASE}/${e.id}`) },
      { label: 'Edit', icon: Pencil, disabled: locked || waiting || e.anonymized, disabledReason: locked ? NO_PERMISSION : e.anonymized ? 'Anonymised entities are read-only' : WAITING, onClick: () => navigate(`${LE_BASE}/${e.id}/edit`) },
      {
        label: enabled ? 'Disable' : 'Enable',
        icon: enabled ? Power : CheckCircle2,
        disabled: locked || waiting || status === 'Rejected',
        disabledReason: locked ? NO_PERMISSION : WAITING,
        onClick: () => (enabled ? requestDisable(e) : setSwitching({ entity: e, to: 'Enabled' })),
      },
      allowDelete && { label: 'Recycle', icon: Trash2, danger: true, disabled: locked, disabledReason: NO_PERMISSION, onClick: () => setDeleting(e) },
      { label: 'Anonymize', icon: EyeOff, danger: true, disabled: locked || e.anonymized, disabledReason: locked ? NO_PERMISSION : 'Already anonymised', onClick: () => setAnonymizing(e) },
    ].filter(Boolean);
  };

  const refs = deleting ? referencesFor(deleting) : [];
  const lastPoDelete = deleting && isLastActiveProcessingOrg(deleting);

  const dialogs = (
    <>
      <ConfirmDialog
        open={Boolean(switching)}
        tone="primary"
        title={switching ? `${switching.to === 'Disabled' ? 'Disable' : 'Enable'} ${switching.entity.shortName}?` : ''}
        message={
          switching &&
          (switching.to === 'Disabled'
            ? 'It will be blocked from new trade entry; historical trades are kept. A second user must approve this first.'
            : 'It will become available at trade capture once a second user approves this.')
        }
        confirmLabel="Submit for approval"
        onCancel={closeSwitch}
        onConfirm={() => {
          entitiesStore.submitEdit(switching.entity.id, { lifecycle: switching.to });
          toast(`${switching.to === 'Disabled' ? 'Disabling' : 'Enabling'} “${switching.entity.shortName}” submitted for approval`);
          setSwitching(null);
        }}
      />

      <Modal
        open={Boolean(guard)}
        onClose={closeGuard}
        size="md"
        icon={ShieldAlert}
        tone="warning"
        title={guard ? `${guard.shortName} can’t be disabled` : ''}
        description={LAST_PO_MESSAGE}
        actions={
          <Button variant="neutral" block={false} onClick={closeGuard}>
            Close
          </Button>
        }
      />

      {lastPoDelete || refs.length > 0 ? (
        <Modal
          open
          onClose={closeDelete}
          size="md"
          icon={Ban}
          tone="danger"
          title={`${deleting.shortName} can’t be recycled`}
          description={lastPoDelete ? LAST_PO_MESSAGE : `Can’t recycle ${deleting.shortName} — referenced by trades, books, SSIs, agreements or accounts.`}
          actions={
            <>
              <Button variant="neutral" block={false} onClick={closeDelete}>
                Close
              </Button>
              {!lastPoDelete && entityStatus(deleting) === 'Enabled' && (
                <Button
                  block={false}
                  onClick={() => {
                    const target = deleting;
                    setDeleting(null);
                    requestDisable(target);
                  }}
                >
                  <Power size={15} />
                  Disable instead
                </Button>
              )}
            </>
          }
        >
          {!lastPoDelete && (
            <ul className="le-refs">
              {refs.map((r) => (
                <li key={r.label}>
                  <span>{r.label}</span>
                  <b>{r.count.toLocaleString('en-US')}</b>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      ) : (
        <ConfirmDialog
          open={Boolean(deleting)}
          title="Recycle legal entity?"
          message={deleting && `“${deleting.shortName}” (${deleting.fullName}) will be recycled. This can’t be undone.`}
          onCancel={closeDelete}
          onConfirm={() => {
            entitiesStore.remove(deleting.id);
            toast(`“${deleting.shortName}” recycled`);
            setDeleting(null);
            onDeleted?.(deleting);
          }}
        />
      )}

      <Modal
        open={Boolean(anonymizing)}
        onClose={closeAnon}
        size="md"
        icon={EyeOff}
        tone="danger"
        title={anonymizing ? `Anonymize ${anonymizing.shortName}?` : ''}
        description="This is irreversible. Personal data is redacted; trade history is kept through an anonymised token. The action is permanently logged."
        actions={
          <>
            <Button variant="neutral" block={false} onClick={closeAnon}>
              Cancel
            </Button>
            <Button
              variant="danger"
              block={false}
              disabled={!/^\d{6}$/.test(code)}
              onClick={() => {
                entitiesStore.anonymize(anonymizing.id);
                toast('Entity anonymised — redacted and logged');
                closeAnon();
              }}
            >
              Anonymize permanently
            </Button>
          </>
        }
      >
        <TextField label="Two-factor code" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code from your authenticator" inputMode="numeric" hint="Required to confirm a GDPR anonymisation." />
      </Modal>
    </>
  );

  return {
    itemsFor,
    dialogs,
    askSwitch: (e, to) => (to === 'Disabled' ? requestDisable(e) : setSwitching({ entity: e, to })),
    askDelete: setDeleting,
    askAnonymize: setAnonymizing,
  };
}
