import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarClock, Layers, Pencil, Plus, Power, RotateCcw, SearchX, Timer, Trash2, Zap } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import EmptyState from '../components/EmptyState.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { AccApprovalBanner, AccStatus } from '../components/AccShared.jsx';
import { useToast } from '../components/Toast.jsx';
import { useEventActions } from '../components/AccEventsTab.jsx';
import {
  ALL, BOOKING_NOTE, CATEGORY_NOTE, EVENT_NEW, approveEvent, canConfigure, eventLabel, eventPath, propertyNote, rejectEvent, retroNote, retroText, ruleDefinitionPath, rulesUsingEvent, tabPath, updateEvent, useAccounting, validateEvent,
} from '../data/accounting.js';
import { formatDateTime } from '../utils/format.js';
import { eventFields, eventFormOf } from './AccEventFormPage.jsx';
import './CountryPages.css';
import './AccountingPages.css';
import './AccRules.css';

const BACK = tabPath('events');
const productText = (p) => (p === ALL ? 'All' : p);

// Configuration › Accounting › Events › <event>: list on the left, the event on the right (SCR-02)
export default function AccEventDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { events, role } = useAccounting();
  const [q, setQ] = useState('');
  const { itemsFor, dialogs } = useEventActions({ onDeleted: () => navigate(BACK) });
  const event = events.find((e) => e.id === id);
  const admin = canConfigure(role);
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  // Edit happens right here: the details box turns into the New event fields, with Save / Cancel in the header
  const [form, setForm] = useState(null);
  const [tried, setTried] = useState(false);
  const editing = Boolean(form);
  const startEdit = () => {
    setForm(eventFormOf(event));
    setTried(false);
  };
  useEffect(() => {
    setForm(null);
    if (params.get('edit') === '1' && event && !event.pending) {
      startEdit();
      setParams({}, { replace: true });
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return events.filter((e) => !s || `${e.eventType} ${e.product} ${e.id}`.toLowerCase().includes(s));
  }, [events, q]);

  if (!event) {
    return (
      <div className="acc-page country-page">
        <PageHeader backTo={BACK} title="Accounting Event" />
        <Panel>
          <EmptyState icon={SearchX} title="Accounting event not found" description="It may have been deleted. Go back to Events to pick another." />
        </Panel>
      </div>
    );
  }

  const [, toggleItem, deleteItem] = itemsFor(event, { includeView: false });
  const editErrors = editing ? validateEvent(form, event.id) : {};
  const editFields = editing && eventFields({ form, set: (patch) => setForm((f) => ({ ...f, ...patch })), err: (k) => (tried ? editErrors[k] : undefined) });
  const saveEdit = () => {
    setTried(true);
    if (Object.keys(editErrors).length) return;
    const r = updateEvent(event.id, form);
    if (!r.ok) return toast(r.error, { tone: 'warning' });
    toast('Saved successfully · sent for approval');
    setForm(null);
  };
  const rules = rulesUsingEvent(event);
  const rejected = event.approval === 'Rejected' ? event.activity.find((a) => a.action === 'Rejected') : null;
  const activity = toTimelineItems(
    event.activity.map((a) => ({ ...a, changes: a.changes?.map((c) => ({ field: c.field, from: c.before ?? c.from, to: c.after ?? c.to })) })),
    formatDateTime
  );

  return (
    <div className="acc-page country-page">
      <PageHeader
        backTo={BACK}
        title={
          <span className="page-header__title-combo">
            Accounting Event
            {admin && (
              <IconButton label="New accounting event" variant="ghost" className="page-header__title-add" onClick={() => navigate(EVENT_NEW)}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={
          <div className="acc-rl-head">
            {admin && editing && (
            <div className="country-actions">
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setForm(null)}>
                Cancel
              </Button>
              <Button block={false} className="btn--sm" onClick={saveEdit}>
                Save
              </Button>
            </div>
            )}
            {admin && !editing && (
            <div className="country-actions">
              <Button block={false} className="btn--sm" disabled={Boolean(event.pending)} title={event.pending ? 'A change is waiting for approval.' : undefined} onClick={startEdit}>
                <Pencil size={14} />
                Edit
              </Button>
              <Button block={false} variant="neutral" className="btn--sm" disabled={toggleItem.disabled} title={toggleItem.disabled ? toggleItem.disabledReason : undefined} onClick={toggleItem.onClick}>
                {event.status === 'Active' ? <Power size={14} /> : <RotateCcw size={14} />}
                {toggleItem.label}
              </Button>
            </div>
            )}
          </div>
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Accounting events">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search event or product…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((e) => {
              const current = e.id === event.id;
              return (
                <li key={e.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(eventPath(e.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{e.eventType}</span>
                    </span>
                    <span className="picker__subtitle">
                      {productText(e.product)} · {e.category}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No events match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={event.id}>
          {editing ? (
            <DetailSection title="Edit accounting event">
              <div className="country-edit">
                {editFields.details}
                {editFields.behaviour}
              </div>
            </DetailSection>
          ) : (
          <>
          <RecordHero visual={<Zap size={26} strokeWidth={1.7} />} tag={event.id} title={eventLabel(event)} subtitle={event.description || undefined} status={event.approval && event.approval !== 'Approved' ? event.approval : event.status} />

          <AccApprovalBanner
            subject="accounting event"
            name={eventLabel(event)}
            pending={event.pending}
            rejected={rejected}
            onApprove={() => approveEvent(event.id)}
            onReject={(reason) => rejectEvent(event.id, reason)}
          />

          <FactCards
            facts={[
              { label: 'Category', value: event.category, icon: Layers, tone: 'purple' },
              { label: 'Booking Method', value: event.bookingMethod, icon: RotateCcw, tone: 'blue' },
              { label: 'Retroactivity', value: retroText(event), icon: CalendarClock, tone: 'amber' },
              { label: 'Prompt', value: event.prompt === 'EOD' ? 'EOD (batch)' : 'REAL_TIME', icon: Timer, tone: 'green' },
            ]}
          />

          <DetailSection
            title="Event Details"
            fields={[
              ['Event Type', event.eventType],
              ['Product', productText(event.product)],
              ['Description', event.description || '—', { wide: true }],
              ['Retroactivity', <span className="acc-ev-two">{retroText(event)}<small>{retroNote(event.retroactivity)}</small></span>],
              ['Booking Method', <span className="acc-ev-two">{event.bookingMethod}<small>{BOOKING_NOTE[event.bookingMethod]}</small></span>],
              ['Event Category', <span className="acc-ev-two">{event.category}<small>{CATEGORY_NOTE[event.category]}</small></span>],
              ['Event Property', <span className="acc-ev-two">{event.property}<small>{propertyNote(event.property)}</small></span>],
              ['Trigger Events', <span className="acc-ev-tags">{event.triggers.map((t) => <span key={t}>{t}</span>)}</span>],
              ['Prompt', event.prompt === 'EOD' ? 'EOD (batch)' : 'REAL_TIME'],
              ['Fee Event', event.fee ? 'Yes' : 'No'],
              ['Status', <AccStatus key="s" status={event.status} approval={event.approval} />],
              ['Created', `${formatDateTime(event.createdAt)} · ${event.createdBy}`],
            ]}
          />

          <DetailSection title="Used by rules">
            {rules.length ? (
              <ul className="acc-ev-rules">
                {rules.map((r) => (
                  <li key={r.id}>
                    <Link to={ruleDefinitionPath(r.id)}>
                      <b>{r.id}</b> {r.name}
                    </Link>
                    <StatusPill status={r.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted-note">No rule posts this event yet.</p>
            )}
          </DetailSection>

          <RecordActivity items={activity} />

          {admin && (
            <section className="country-danger">
              <div>
                <b>Recycle this event</b>
                <small>Recycles the event. This can’t be undone.</small>
              </div>
              <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={deleteItem.onClick}>
                <Trash2 size={14} />
                Recycle event
              </Button>
            </section>
          )}
          </>
          )}
        </div>
      </div>
      {dialogs}
    </div>
  );
}
