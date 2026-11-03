import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, Eye, Pencil, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import { useToast } from '../components/Toast.jsx';
import { calendarsStore } from '../data/holidayCalendars.js';
import { isLive } from '../data/approvalStore.js';
import { useLegalEntities } from '../data/legalEntities.js';
import { useTradingBooks } from '../data/tradingBooks.js';

export const CALENDAR_BASE = '/static-data/holiday-calendar/holiday-calendars';

// Mock permission: only the Static Data team can create, change or recycle calendars; everyone else is read-only.
export const CAN_EDIT_CALENDARS = true;
export const NO_PERMISSION = 'Only the Static Data team can change calendars';
const WAITING = 'A change is waiting for approval';

const joinList = (parts) => (parts.length < 3 ? parts.join(' and ') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Active legal entities and trading books that point at a calendar: code → { legalEntities, tradingBooks } */
export function useCalendarUsage() {
  const entities = useLegalEntities();
  const books = useTradingBooks();
  return (code) => ({
    legalEntities: entities.filter((e) => e.calendar === code && isLive(e)).length,
    tradingBooks: books.filter((b) => b.status === 'Active' && b.holidays.includes(code)).length,
  });
}

/**
 * Row/page actions for calendars. Recycling is blocked while an active legal entity or trading book uses
 * the calendar (suggesting an edit instead — that creates a new version). Render `dialogs` once.
 */
export default function useCalendarActions({ includeView = true, onDeleted, allowDelete = true } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const usageFor = useCalendarUsage();
  const [deleting, setDeleting] = useState(null);
  const closeDelete = useCallback(() => setDeleting(null), []);

  const itemsFor = (c) => {
    const pending = c.status === 'Pending approval';
    return [
      includeView && { label: 'View', icon: Eye, onClick: () => navigate(`${CALENDAR_BASE}/${c.id}`) },
      {
        label: 'Edit',
        icon: Pencil,
        disabled: !CAN_EDIT_CALENDARS || pending,
        disabledReason: !CAN_EDIT_CALENDARS ? NO_PERMISSION : WAITING,
        onClick: () => navigate(`${CALENDAR_BASE}/${c.id}/edit`),
      },
      allowDelete && { label: 'Recycle', icon: Trash2, danger: true, disabled: !CAN_EDIT_CALENDARS, disabledReason: NO_PERMISSION, onClick: () => setDeleting(c) },
    ].filter(Boolean);
  };

  const usage = deleting ? usageFor(deleting.code) : null;
  const users = usage
    ? [usage.legalEntities && count(usage.legalEntities, 'legal entity', 'legal entities'), usage.tradingBooks && count(usage.tradingBooks, 'trading book', 'trading books')].filter(Boolean)
    : [];

  const dialogs = users.length ? (
    <Modal
      open
      onClose={closeDelete}
      size="md"
      icon={Ban}
      tone="danger"
      title={`${deleting.code} can’t be recycled`}
      description={`Can’t recycle ${deleting.code} — it’s used by ${joinList(users)}. Edit the calendar instead (a new version will be created).`}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={closeDelete}>
            Close
          </Button>
          <Button
            block={false}
            disabled={deleting.status === 'Pending approval'}
            onClick={() => {
              const target = deleting;
              setDeleting(null);
              navigate(`${CALENDAR_BASE}/${target.id}/edit`);
            }}
          >
            <Pencil size={15} />
            Edit calendar
          </Button>
        </>
      }
    />
  ) : (
    <ConfirmDialog
      open={Boolean(deleting)}
      title="Recycle calendar?"
      message={deleting && `“${deleting.name}” (${deleting.code}) will be recycled. This can’t be undone.`}
      onCancel={closeDelete}
      onConfirm={() => {
        calendarsStore.remove(deleting.id);
        toast(`“${deleting.name}” recycled`);
        setDeleting(null);
        onDeleted?.(deleting);
      }}
    />
  );

  return { itemsFor, dialogs, askDelete: setDeleting };
}
