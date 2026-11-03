import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Building2, CalendarDays, Clock, History, Library, MoreHorizontal, PartyPopper, Pencil, Plus, SearchX, Tag, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import Flag from '../components/Flag.jsx';
import FactCards from '../components/FactCard.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import UsedByList from '../components/UsedByList.jsx';
import RecordHero from '../components/RecordHero.jsx';
import SectionNav from '../components/SectionNav.jsx';
import RecordNav from '../components/RecordNav.jsx';
import RecordPicker from '../components/RecordPicker.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { useToast } from '../components/Toast.jsx';
import { ISO_CURRENCIES, isoCurrency } from '../data/currencies.js';
import { CENTRES, SHORT_DAYS, WEEKDAYS, calendarsStore, centreFor, ddmmyyyy, diff, genericLabel, nbdText, nextHoliday, useCalendars, yearsLabel } from '../data/holidayCalendars.js';
import useCalendarActions, { CALENDAR_BASE, CAN_EDIT_CALENDARS, NO_PERMISSION, useCalendarUsage } from '../hooks/useCalendarActions.jsx';
import { CalendarForm, GenericDates, SpecificDates } from './CalendarFormPage.jsx';
import { LE_BASE } from '../hooks/useEntityActions.jsx';
import { BOOKS_BASE } from '../hooks/useBookActions.jsx';
import { useAppVersion } from '../state/appVersion.js';
import { formatDateTime } from '../utils/format.js';
import './HolidayPages.css';
import './CountryPages.css';

const WAITING = 'A change is waiting for approval';
const NONE = '__none';
const byDay = (a, b) => a.month - b.month || a.day - b.day;

function CalendarDetailsLegacy() {
  const { id } = useParams();
  const navigate = useNavigate();
  const calendars = useCalendars();
  const usageFor = useCalendarUsage();
  const [pickerOpen, setPickerOpen] = useState(false);
  const { itemsFor, dialogs } = useCalendarActions({ includeView: false, onDeleted: () => navigate(CALENDAR_BASE) });

  const index = calendars.findIndex((c) => c.id === id);
  const calendar = calendars[index];
  const prev = calendars[index - 1];
  const next = calendars[index + 1];
  const goTo = (c) => navigate(`${CALENDAR_BASE}/${c.id}`);

  if (!calendar) {
    return (
      <div className="holiday-page">
        <PageHeader backTo={CALENDAR_BASE} title="Holiday Calendar" />
        <Panel>
          <EmptyState icon={SearchX} title="Calendar not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const centre = centreFor(calendar.code);
  const iso = isoCurrency(calendar.currency);
  const holiday = nextHoliday(calendar);
  const usage = usageFor(calendar.code);
  const genericRows = [...calendar.generic].sort(byDay);
  const specificRows = [...calendar.specific].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="holiday-page">
      <PageHeader
        backTo={CALENDAR_BASE}
        title="Holiday Calendar"
        subtitle={
          <RecordNav
            label="All calendars"
            index={index}
            total={calendars.length}
            onOpenList={() => setPickerOpen(true)}
            onPrev={prev && (() => goTo(prev))}
            onNext={next && (() => goTo(next))}
          />
        }
        actions={<Menu label={`Actions for ${calendar.code}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={itemsFor(calendar)} />}
      />

      <ApprovalBanner record={calendar} name={calendar.code} subject="calendar" store={calendarsStore} editTo onEdit={() => navigate(`${CALENDAR_BASE}/${calendar.id}/edit`)} />

      <div className="detail-body" key={calendar.id}>
        <RecordHero
          visual={<Flag code={centre?.iso2 ?? calendar.code.slice(0, 2)} size={30} />}
          tag={calendar.code}
          title={calendar.name}
          subtitle={[centre?.label ?? calendar.city, calendar.currency].filter(Boolean).join(' · ')}
          status={calendar.status}
          watermark={CalendarDays}
          highlights={[
            { icon: Tag, text: `Version ${calendar.version}` },
            holiday && { icon: PartyPopper, text: `Next holiday ${holiday.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` },
            { icon: Clock, text: `Updated ${formatDateTime(calendar.updatedAt)}` },
          ].filter(Boolean)}
        />

        <FactCards
          facts={[
            { label: 'Non-business days', value: nbdText(calendar) },
            { label: 'Generic dates', value: calendar.generic.length },
            { label: 'Specific dates', value: calendar.specific.length },
            { label: 'Version', value: `v${calendar.version}` },
          ]}
        />

        <SectionNav />

        <div className="detail-cols">
          <div className="detail-cols__main">
            <DetailSection
              title="Basic details"
              description="Identification, currency and the weekly pattern."
              fields={[
                ['ISO code', calendar.code],
                ['Name', calendar.name],
                ['Currency', iso ? `${iso.code} — ${iso.name}` : calendar.currency || '—'],
                ['Version', `v${calendar.version}`],
                ['Description', calendar.description || '—', { wide: true }],
                [
                  'Non-business days',
                  calendar.nonBusinessDays.length ? (
                    <span className="day-chips">
                      {calendar.nonBusinessDays.map((d) => (
                        <span key={d} className="day-chip">
                          {d}
                        </span>
                      ))}
                    </span>
                  ) : (
                    'None — every day is a business day'
                  ),
                  { wide: true },
                ],
              ]}
            />

            <DetailSection title="Generic dates" description="Recurring holidays — every year, or only for the years they are limited to.">
              {genericRows.length ? (
                <table className="attr-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Generic holiday name</th>
                      <th>Applies</th>
                    </tr>
                  </thead>
                  <tbody>
                    {genericRows.map((g) => (
                      <tr key={g.id}>
                        <td>{genericLabel(g)}</td>
                        <td>{g.name}</td>
                        <td>{yearsLabel(g)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="muted-note">No generic dates recorded.</p>
              )}
            </DetailSection>

            <DetailSection title="Specific dates" description="Individual holidays and working-day overrides. A working day opens a normally-closed date for that date only.">
              {specificRows.length ? (
                <table className="attr-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Name / comment</th>
                      <th>Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {specificRows.map((s) => (
                      <tr key={s.id}>
                        <td>{ddmmyyyy(s.date)}</td>
                        <td>{s.comment || '—'}</td>
                        <td>{s.working ? 'Working day — opened' : <span className="muted">Holiday — closed</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="muted-note">No specific dates recorded.</p>
              )}
            </DetailSection>
          </div>

          <div className="detail-cols__side">
            <UsedByList
              description="Active records that point to this calendar."
              items={[
                { label: 'Legal entities', count: usage.legalEntities, icon: Building2, to: LE_BASE },
                { label: 'Trading books', count: usage.tradingBooks, icon: Library, to: BOOKS_BASE },
              ]}
            />

            <RecordActivity items={toTimelineItems(calendar.activity, formatDateTime)} />
          </div>
        </div>
      </div>

      <RecordPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Holiday calendars"
        currentId={calendar.id}
        searchPlaceholder="Search code or name…"
        statuses={['Active', 'Pending approval', 'Rejected']}
        items={calendars.map((c) => ({
          id: c.id,
          title: (
            <span className="cal-cell">
              <Flag code={centreFor(c.code)?.iso2 ?? c.code.slice(0, 2)} size={18} />
              {c.name}
            </span>
          ),
          subtitle: c.code,
          meta: `${c.currency || '—'} · v${c.version}`,
          status: c.status,
          search: `${c.code} ${c.name}`,
        }))}
        onSelect={(selectedId) => {
          setPickerOpen(false);
          navigate(`${CALENDAR_BASE}/${selectedId}`);
        }}
      />

      {dialogs}
    </div>
  );
}

/* ---------- Version 1: master/detail view, same pattern as Account, Country and Currency ---------- */

// Editable inline on the view page. Only the ISO code stays fixed.
const editValues = (c) => ({
  code: c.code,
  name: c.name,
  currency: c.currency || '',
  description: c.description || '',
  nonBusinessDays: [...c.nonBusinessDays],
  generic: c.generic.map((g) => ({ ...g })),
  specific: c.specific.map((s) => ({ ...s })),
});

function validateEdit(v, existing) {
  const e = {};
  if (!existing) {
    if (!v.code) e.code = 'Choose a financial centre.';
    else if (calendarsStore.isCodeTaken(v.code)) e.code = `${v.code} already exists`;
  }
  if (!v.name.trim()) e.name = 'Enter a calendar name.';
  return e;
}

// Shared by the inline Edit box and the inline "create new" box
function CalendarFieldsForm({ values, change, set, touch, errorFor, isEdit, version, currencyOptions, centreOptions, pickCentre }) {
  return (
    <div className="country-edit">
      {isEdit ? (
        <TextField label="ISO Code" value={values.code} readOnly />
      ) : (
        <SelectField label="ISO Code" required value={values.code} onChange={pickCentre} onBlur={touch('code')} error={errorFor('code')} options={centreOptions} placeholder="Select a financial centre" />
      )}
      <TextField label="Name" required value={values.name} onChange={change('name')} onBlur={touch('name')} error={errorFor('name')} />
      <SelectField label="Currency" value={values.currency || NONE} onChange={(e) => set('currency')(e.target.value === NONE ? '' : e.target.value)} options={currencyOptions} />
      {isEdit && <TextField label="Version" value={`v${version}`} readOnly />}
      <div className="form-section__full">
        <TextAreaField label="Description" rows={3} value={values.description} onChange={change('description')} />
      </div>
      <div className="form-section__full">
        <span className="field__label">Non-Business Days</span>
        <div className="day-grid" role="group" aria-label="Non-business days">
          {WEEKDAYS.map((day, i) => (
            <Checkbox key={day} label={day} checked={values.nonBusinessDays.includes(SHORT_DAYS[i])} onChange={() => set('nonBusinessDays')(SHORT_DAYS.filter((s) => (s === SHORT_DAYS[i] ? !values.nonBusinessDays.includes(s) : values.nonBusinessDays.includes(s))))} />
          ))}
        </div>
      </div>
    </div>
  );
}

function CalendarDetailsV1() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const calendars = useCalendars();
  const usageFor = useCalendarUsage();
  const [q, setQ] = useState('');
  const { dialogs, askDelete } = useCalendarActions({ includeView: false, allowDelete: false, onDeleted: () => navigate(CALENDAR_BASE) });
  const calendar = calendars.find((c) => c.id === id);

  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [values, setValues] = useState(() => (calendar ? editValues(calendar) : null));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    setEditing(false);
    setCreating(false);
  }, [id]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return calendars.filter((c) => !s || `${c.code} ${c.name}`.toLowerCase().includes(s));
  }, [calendars, q]);

  if (!calendar) {
    return (
      <div className="holiday-page">
        <PageHeader backTo={CALENDAR_BASE} title="Holiday Calendar" />
        <Panel>
          <EmptyState icon={SearchX} title="Calendar not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const pendingApproval = calendar.status === 'Pending approval';
  const centre = centreFor(calendar.code);
  const iso = isoCurrency(calendar.currency);
  const holiday = nextHoliday(calendar);
  const usage = usageFor(calendar.code);
  const genericRows = [...calendar.generic].sort(byDay);
  const specificRows = [...calendar.specific].sort((a, b) => a.date.localeCompare(b.date));

  const errors = validateEdit(values, calendar);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f) => (v) => setValues((s) => ({ ...s, [f]: v }));
  const change = (f) => (e) => set(f)(e.target.value);
  const touch = (f) => () => setTouched((t) => ({ ...t, [f]: true }));

  const currencyOptions = [{ value: NONE, label: '— None —' }, ...ISO_CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }))];
  const centreOptions = CENTRES.map((c) => ({ value: c.code, label: `${c.code} — ${c.label}${calendarsStore.isCodeTaken(c.code) ? ' · in use' : ''}` }));
  const pickCentre = (e) => {
    const code = e.target.value;
    const centre = centreFor(code);
    setValues((v) => ({
      ...v,
      code,
      name: v.name || (centre ? `${centre.country} Holiday Calendar` : ''),
      currency: v.currency || centre?.currency || '',
    }));
  };

  const startEdit = () => {
    setValues(editValues(calendar));
    setTouched({});
    setSubmitted(false);
    setEditing(true);
  };
  const cancelEdit = () => setEditing(false);
  const saveEdit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const payload = {
      code: calendar.code,
      name: values.name.trim(),
      currency: values.currency,
      description: values.description.trim(),
      nonBusinessDays: values.nonBusinessDays,
      generic: [...values.generic].sort(byDay),
      specific: [...values.specific].sort((a, b) => a.date.localeCompare(b.date)),
    };
    if (diff(calendar, payload).length === 0) {
      toast('No changes to submit');
      return setEditing(false);
    }
    calendarsStore.submitEdit(calendar.id, payload);
    toast(`Changes to “${payload.code}” submitted for approval — version ${calendar.version + 1}`);
    setEditing(false);
  };

  const startCreating = () => setCreating(true);

  // the + shows the very same form as the list's "New" button, in place; Cancel / back return here
  if (creating) return <CalendarForm key="new" onCancel={() => setCreating(false)} />;

  return (
    <div className="holiday-page">
      <PageHeader
        backTo={CALENDAR_BASE}
        title={
          <span className="page-header__title-combo">
            Holiday Calendar
            {CAN_EDIT_CALENDARS && !editing && (
              <IconButton label="New calendar" variant="ghost" className="page-header__title-add" onClick={startCreating}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={
          <div className="country-actions">
            {editing ? (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={cancelEdit}>
                  Cancel
                </Button>
                <Button block={false} className="btn--sm" onClick={saveEdit}>
                  Save
                </Button>
              </>
            ) : (
              CAN_EDIT_CALENDARS && (
                <Button block={false} className="btn--sm" disabled={pendingApproval} title={pendingApproval ? WAITING : NO_PERMISSION} onClick={startEdit}>
                  <Pencil size={14} />
                  Edit
                </Button>
              )
            )}
          </div>
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Holiday calendars">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search code or name…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((c) => {
              const current = c.id === calendar.id;
              return (
                <li key={c.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(`${CALENDAR_BASE}/${c.id}`)}>
                    <span className="picker__title country-mini__name">
                      <Flag code={centreFor(c.code)?.iso2 ?? c.code.slice(0, 2)} size={16} />
                      <span className="country-mini__name-text">{c.name}</span>
                    </span>
                    <span className="picker__subtitle">{c.code}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No calendars match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={calendar.id}>
          <ApprovalBanner record={calendar} name={calendar.code} subject="calendar" store={calendarsStore} editTo onEdit={startEdit} />

          {!editing && (
            <>
              <RecordHero
                visual={<Flag code={centre?.iso2 ?? calendar.code.slice(0, 2)} size={30} />}
                tag={calendar.code}
                title={calendar.name}
                subtitle={[centre?.label ?? calendar.city, calendar.currency].filter(Boolean).join(' · ')}
                status={calendar.status}
              />

              <FactCards
                facts={[
                  { label: 'Non-business days', value: nbdText(calendar), icon: CalendarDays, tone: 'blue' },
                  { label: 'Generic dates', value: calendar.generic.length, icon: Tag, tone: 'purple' },
                  { label: 'Specific dates', value: calendar.specific.length, icon: PartyPopper, tone: 'green' },
                  { label: 'Last updated', value: formatDateTime(calendar.updatedAt), icon: History, tone: 'amber' },
                ]}
              />
            </>
          )}

          {editing ? (
            <>
              <DetailSection title="Edit calendar" description="Change what you need, then save.">
                <CalendarFieldsForm values={values} change={change} set={set} touch={touch} errorFor={errorFor} isEdit version={calendar.version} currencyOptions={currencyOptions} centreOptions={centreOptions} pickCentre={pickCentre} />
              </DetailSection>

              <GenericDates values={values} onChange={set('generic')} />
              <SpecificDates rows={values.specific} onChange={set('specific')} />
            </>
          ) : (
            <>
              <DetailSection
                title="Basic details"
                description="Identification, currency and the weekly pattern."
                fields={[
                  ['ISO code', calendar.code],
                  ['Name', calendar.name],
                  ['Currency', iso ? `${iso.code} — ${iso.name}` : calendar.currency || '—'],
                  ['Version', `v${calendar.version}`],
                  ['Description', calendar.description || '—', { wide: true }],
                  [
                    'Non-business days',
                    calendar.nonBusinessDays.length ? (
                      <span className="day-chips">
                        {calendar.nonBusinessDays.map((d) => (
                          <span key={d} className="day-chip">
                            {d}
                          </span>
                        ))}
                      </span>
                    ) : (
                      'None — every day is a business day'
                    ),
                    { wide: true },
                  ],
                ]}
              />

              <DetailSection title="Generic dates" description="Recurring holidays — every year, or only for the years they are limited to.">
                {genericRows.length ? (
                  <table className="attr-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Generic holiday name</th>
                        <th>Applies</th>
                      </tr>
                    </thead>
                    <tbody>
                      {genericRows.map((g) => (
                        <tr key={g.id}>
                          <td>{genericLabel(g)}</td>
                          <td>{g.name}</td>
                          <td>{yearsLabel(g)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="muted-note">No generic dates recorded.</p>
                )}
              </DetailSection>

              <DetailSection title="Specific dates" description="Individual holidays and working-day overrides. A working day opens a normally-closed date for that date only.">
                {specificRows.length ? (
                  <table className="attr-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Name / comment</th>
                        <th>Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {specificRows.map((s) => (
                        <tr key={s.id}>
                          <td>{ddmmyyyy(s.date)}</td>
                          <td>{s.comment || '—'}</td>
                          <td>{s.working ? 'Working day — opened' : <span className="muted">Holiday — closed</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="muted-note">No specific dates recorded.</p>
                )}
              </DetailSection>
            </>
          )}

          {!editing && (
            <>
              <UsedByList
                description="Active records that point to this calendar."
                items={[
                  { label: 'Legal entities', count: usage.legalEntities, icon: Building2, to: LE_BASE },
                  { label: 'Trading books', count: usage.tradingBooks, icon: Library, to: BOOKS_BASE },
                ]}
              />

              <RecordActivity items={toTimelineItems(calendar.activity, formatDateTime)} />

              {CAN_EDIT_CALENDARS && (
                <section className="country-danger">
                  <div>
                    <b>Recycle this calendar</b>
                    <small>Recycles the calendar. This can’t be undone.</small>
                  </div>
                  <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => askDelete(calendar)}>
                    <Trash2 size={14} />
                    Recycle calendar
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

// Version 1 shows the master/detail view (mini list + inline edit); the other versions keep the original layout
export default function CalendarDetailsPage() {
  return useAppVersion() === 'v1' ? <CalendarDetailsV1 /> : <CalendarDetailsLegacy />;
}
