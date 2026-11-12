import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarRange, Columns2, Eye, MoreVertical, Plus, SearchX, Trash2, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection, { CollapseButton, useCollapse } from '../components/FormSection.jsx';
import { useAppVersion } from '../state/appVersion.js';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import Callout from '../components/Callout.jsx';
import Button from '../components/Button.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import IconButton from '../components/IconButton.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { ISO_CURRENCIES } from '../data/currencies.js';
import { CENTRES, MONTHS, SHORT_DAYS, WEEKDAYS, calendarsStore, centreFor, ddmmyyyy, diff, genericLabel, yearsLabel } from '../data/holidayCalendars.js';
import { CALENDAR_BASE, CAN_EDIT_CALENDARS, NO_PERMISSION } from '../hooks/useCalendarActions.jsx';
import './HolidayPages.css';

let uid = 0;
const nid = () => `n${Date.now()}-${++uid}`;
const NONE = '__none';
const byDay = (a, b) => a.month - b.month || a.day - b.day;
const daysIn = (month) => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

// Fixed-date public holidays the "Set Range" generator offers, on top of the universal ones
const COMMON = [
  [1, 1, 'New Year’s Day'],
  [1, 5, 'Labour Day'],
  [25, 12, 'Christmas Day'],
  [26, 12, 'Boxing Day'],
];
const EXTRA = {
  NG: [[12, 6, 'Democracy Day'], [1, 10, 'National Day']],
  US: [[4, 7, 'Independence Day'], [11, 11, 'Veterans Day']],
  DE: [[3, 10, 'German Unity Day']],
  FR: [[14, 7, 'Bastille Day'], [1, 11, 'All Saints’ Day'], [11, 11, 'Armistice Day']],
  AE: [[2, 12, 'National Day']],
  SG: [[9, 8, 'National Day']],
  ZA: [[27, 4, 'Freedom Day'], [16, 12, 'Day of Reconciliation']],
  IN: [[26, 1, 'Republic Day'], [15, 8, 'Independence Day']],
  CN: [[1, 10, 'National Day']],
  JP: [[11, 2, 'National Foundation Day'], [3, 11, 'Culture Day']],
  CH: [[1, 8, 'Swiss National Day']],
  AU: [[26, 1, 'Australia Day'], [25, 4, 'ANZAC Day']],
  CA: [[1, 7, 'Canada Day'], [11, 11, 'Remembrance Day']],
  KE: [[1, 6, 'Madaraka Day'], [12, 12, 'Jamhuri Day']],
  GH: [[6, 3, 'Independence Day'], [1, 7, 'Republic Day']],
};

// the first financial centre of the country that has no calendar yet, with its usual name and currency
const prefillFor = (iso2) => {
  const centres = iso2 ? CENTRES.filter((c) => c.iso2 === iso2) : [];
  const centre = centres.find((c) => !calendarsStore.isCodeTaken(c.code)) ?? centres[0];
  return centre ? { ...emptyValues, code: centre.code, name: `${centre.country} Holiday Calendar`, currency: centre.currency } : emptyValues;
};

// every holiday the Set Range generator offers: the common ones plus each country's own, without repeats
const ALL_EXTRA = [...new Map(Object.values(EXTRA).flat().map((h) => [`${h[0]}-${h[1]}-${h[2]}`, h])).values()].sort((a, b) => a[2].localeCompare(b[2]));

const emptyValues = { code: '', name: '', currency: '', description: '', nonBusinessDays: ['Sat', 'Sun'], generic: [], specific: [] };

function validate(v, existing) {
  const e = {};
  if (!v.code) e.code = 'Choose a financial centre.';
  else if (calendarsStore.isCodeTaken(v.code, existing?.id)) e.code = `${v.code} already exists`;
  if (!v.name.trim()) e.name = 'Enter a calendar name.';
  return e;
}

// Create (/new) or edit (/:id/edit). Remounts per record so state never leaks between them.
export default function CalendarFormPage() {
  const { id } = useParams();
  return <CalendarForm key={id ?? 'new'} id={id} />;
}

// `onCancel`: shown in place on a record's view page (the + there) — Cancel / back return to that record
export function CalendarForm({ id, onCancel }) {
  const compact = useAppVersion() === 'v2';
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const isEdit = Boolean(id);
  const existing = id ? calendarsStore.get(id) : null;
  const backTo = id ? `${CALENDAR_BASE}/${id}` : CALENDAR_BASE;
  // opened from a country (…/new?country=NG): start on one of that country's financial centres
  const country = useSearchParams()[0].get('country');

  const [values, setValues] = useState(() =>
    existing
      ? { code: existing.code, name: existing.name, currency: existing.currency ?? '', description: existing.description ?? '', nonBusinessDays: existing.nonBusinessDays, generic: existing.generic, specific: existing.specific }
      : prefillFor(country)
  );
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [confirmNone, setConfirmNone] = useState(false);
  // trial: lets you compare the original layout against the balanced two-column one below — defaults to the original
  const [showWide, setShowWide] = useState(true); // the two-column layout is the default
  const saveDraft = useFormDraft(values, setValues);

  if ((isEdit && !existing) || !CAN_EDIT_CALENDARS) {
    return (
      <div className="holiday-page">
        <PageHeader backTo={CALENDAR_BASE} title={isEdit ? 'Edit calendar' : 'New calendar'} />
        <Panel>
          {CAN_EDIT_CALENDARS ? (
            <EmptyState icon={SearchX} title="Calendar not found" description="It may have been recycled. Go back to the list to pick another." />
          ) : (
            <EmptyState icon={SearchX} title="Read-only" description={NO_PERMISSION} />
          )}
        </Panel>
      </div>
    );
  }

  const awaiting = existing?.status === 'Pending approval';
  const errors = validate(values, existing);
  const ready = Object.keys(errors).length === 0;
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (field, value) => setValues((v) => ({ ...v, [field]: value }));
  const change = (field) => (e) => set(field, e.target.value);
  const blur = (field) => () => setTouched((t) => ({ ...t, [field]: true }));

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

  const toggleDay = (d) => set('nonBusinessDays', SHORT_DAYS.filter((s) => (s === d ? !values.nonBusinessDays.includes(s) : values.nonBusinessDays.includes(s))));

  const save = () => {
    const data = {
      code: values.code,
      name: values.name.trim(),
      currency: values.currency,
      description: values.description.trim(),
      nonBusinessDays: values.nonBusinessDays,
      generic: [...values.generic].sort(byDay),
      specific: [...values.specific].sort((a, b) => a.date.localeCompare(b.date)),
    };
    if (isEdit) {
      if (diff(existing, data).length === 0) {
        toast('No changes to submit');
        return;
      }
      calendarsStore.submitEdit(id, data);
      toast(`Changes to “${data.code}” submitted for approval — version ${existing.version + 1}`);
      navigate(`${CALENDAR_BASE}/${id}`);
    } else {
      const created = calendarsStore.submitCreate(data);
      success(`${created.code} was submitted for approval. A second user must approve it before it takes effect.`, `${CALENDAR_BASE}/${created.id}`);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (awaiting) return;
    if (Object.keys(errors).length) {
      document.getElementById('cal-name')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (values.nonBusinessDays.length === 0) {
      setConfirmNone(true);
      return;
    }
    save();
  };

  const centreOptions = CENTRES.map((c) => ({ value: c.code, label: `${c.code} — ${c.label}${!isEdit && calendarsStore.isCodeTaken(c.code) ? ' · in use' : ''}` }));
  const currencyOptions = [{ value: NONE, label: '— None —' }, ...ISO_CURRENCIES.map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }))];

  // Trial: on v1, Calendar details and Non-Business Days can sit in two balanced columns instead of
  // stacked full-width. Generic Dates and Specific Dates are always full-width, either way — they're
  // rich list editors, not a couple of fields, so they never get squeezed into half a column.
  const canToggleLayout = !compact;
  const wide = canToggleLayout && showWide;

  const calendarDetailsSection = (
    <FormSection key="details" row={1} col={1} id="cal-name" header={!wide} fold={!wide} title="Calendar details" description="Who this calendar is for and how it appears across the application.">
      <SelectField
        label="ISO Code"
        required
        value={values.code}
        onChange={pickCentre}
        onBlur={blur('code')}
        error={errorFor('code')}
        options={centreOptions}
        placeholder="Select a financial centre"
        disabled={isEdit}
        hint={isEdit ? 'The code can’t be changed once the calendar exists.' : 'ISO country code + financial-centre code, e.g. NGLAG.'}
      />
      <TextField
        label="Name"
        required
        value={values.name}
        onChange={change('name')}
        onBlur={blur('name')}
        error={errorFor('name')}
        placeholder="e.g. Nigeria Holiday Calendar"
        hint="Used in selection lists across the application"
      />
      <SelectField
        label="Currency"
        value={values.currency}
        onChange={(e) => set('currency', e.target.value === NONE ? '' : e.target.value)}
        options={currencyOptions}
        placeholder="Select a currency (optional)"
        hint="Primary currency for cross-reference and SWIFT tag 22B. Used to suggest the correct calendar when setting up the currency."
      />
      <TextField label="Version" required value={isEdit ? `${existing.version}` : '1'} readOnly hint={isEdit ? `Becomes ${existing.version + 1} when this change is approved` : 'Increases automatically every time the calendar changes'} />
      <div className="form-section__full">
        <TextAreaField
          label="Description"
          rows={3}
          value={values.description}
          onChange={change('description')}
          placeholder="e.g. Nigeria holiday calendar including public holidays and bank non-business days."
        />
      </div>
    </FormSection>
  );

  const nonBusinessDaysSection = (
    <FormSection key="nonbusiness" row={1} col={2} header={!wide} fold={!wide} title={<>Non-Business Days <span className="field__req">*</span></>} description="The recurring weekly weekend pattern for this calendar.">
      <div className="form-section__full">
        <div className="day-grid" role="group" aria-label="Non-business days">
          {WEEKDAYS.map((day, i) => (
            <Checkbox key={day} label={day} checked={values.nonBusinessDays.includes(SHORT_DAYS[i])} onChange={() => toggleDay(SHORT_DAYS[i])} />
          ))}
        </div>
      </div>
      <div className="form-section__full">
        <Callout tone="info">Unchecked days are standard business days. Only ticked days are treated as recurring non-business days for this calendar.</Callout>
      </div>
    </FormSection>
  );

  return (
    <div className={`holiday-page${wide ? ' holiday-page--wide' : ''}`}>
      <PageHeader
        backTo={backTo}
        onBack={onCancel}
        title={isEdit ? `Edit ${existing.code}` : 'New calendar'}
        actions={
          canToggleLayout && (
            <IconButton
              label={showWide ? 'Switch to the stacked layout' : 'Back to the two-column layout'}
              variant={showWide ? 'ghost' : 'outline'}
              className={showWide ? 'layout-toggle' : 'layout-toggle is-active'}
              onClick={() => setShowWide((w) => !w)}
            >
              <Columns2 size={16} />
            </IconButton>
          )
        }
      />

      {awaiting && (
        <Callout tone="warning" title="A change is already waiting for approval">
          You can edit {existing.code} again once it has been approved or rejected.
        </Callout>
      )}

      <FormLayout
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <FormButtons
            ready={ready}
            disabled={awaiting}
            onCancel={() => (onCancel ? onCancel() : navigate(backTo))}
            onDraft={() => {
              saveDraft();
              if (onCancel) onCancel();
              else navigate(backTo);
            }}
          />
        }
      >
        {wide ? (
          <div className="form-row">
            <div className="form-col">{calendarDetailsSection}</div>
            <div className="form-col">{nonBusinessDaysSection}</div>
          </div>
        ) : (
          <>
            {calendarDetailsSection}
            {nonBusinessDaysSection}
          </>
        )}

        <GenericDates row={2} col={1} values={values} onChange={(g) => set('generic', g)} />
        <SpecificDates row={2} col={2} rows={values.specific} onChange={(s) => set('specific', s)} />
      </FormLayout>

      <ConfirmDialog
        open={confirmNone}
        tone="primary"
        title="No non-business days selected"
        message="No non-business days selected. This is only valid for markets that run every day (e.g. 24/7). Continue?"
        confirmLabel="Continue"
        onCancel={() => setConfirmNone(false)}
        onConfirm={() => {
          setConfirmNone(false);
          save();
        }}
      />
    </div>
  );
}

/* ---------- shared: the "…" menu beside each holiday entry (View, Recycle) and its View pop-up ---------- */

function EntryMenu({ label, onView, onDelete }) {
  return (
    <Menu
      label={`Actions for ${label}`}
      triggerClassName="row-action"
      trigger={<MoreVertical size={16} />}
      items={[
        { label: 'View', icon: Eye, onClick: onView },
        { label: 'Recycle', icon: Trash2, danger: true, onClick: onDelete },
      ]}
    />
  );
}

function ViewEntry({ entry, onClose }) {
  return (
    <Modal open={Boolean(entry)} onClose={onClose} size="md" title={entry?.title ?? ''} description={entry?.subtitle} actions={<Button block={false} onClick={onClose}>Close</Button>}>
      {entry && (
        <ul className="le-refs">
          {entry.rows.map(([k, v]) => (
            <li key={k}>
              <span>{k}</span>
              <b>{v}</b>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

const sameRule = (a, b) => a.day === b.day && a.month === b.month && (a.fromYear ?? null) === (b.fromYear ?? null) && (a.toYear ?? null) === (b.toYear ?? null);

/* ---------- Generic Dates: recurring holidays, optionally limited to a range of years ---------- */

export function GenericDates({ values, onChange }) {
  const { open, toggle, ref } = useCollapse();
  const compact = useAppVersion() === 'v2';
  const toast = useToast();
  const rows = [...values.generic].sort(byDay);
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [name, setName] = useState('');
  const [fromYear, setFromYear] = useState('');
  const [toYear, setToYear] = useState('');
  const [error, setError] = useState('');
  const [rangeOpen, setRangeOpen] = useState(false);
  const [viewing, setViewing] = useState(null);

  const add = () => {
    const d = Number(day);
    const m = Number(month);
    const fy = fromYear ? Number(fromYear) : null;
    const ty = toYear ? Number(toYear) : null;
    if (!month || !Number.isInteger(d) || d < 1 || d > daysIn(m)) return setError(month ? `Enter a day between 1 and ${daysIn(m)}.` : 'Choose a month and day.');
    if (!name.trim()) return setError('Enter the holiday name.');
    if ((fy && (fy < 1990 || fy > 2100)) || (ty && (ty < 1990 || ty > 2100))) return setError('Years must be between 1990 and 2100.');
    if (fy && ty && fy > ty) return setError('From year must be before To year.');
    const entry = { id: nid(), day: d, month: m, name: name.trim(), ...(fy ? { fromYear: fy } : {}), ...(ty ? { toYear: ty } : {}) };
    if (rows.some((g) => sameRule(g, entry))) return setError(`${genericLabel(entry)} (${yearsLabel(entry).toLowerCase()}) is already in the list.`);
    onChange([...values.generic, entry]);
    setDay('');
    setMonth('');
    setName('');
    setFromYear('');
    setToYear('');
    setError('');
  };

  const addMany = (items) => {
    const fresh = [];
    items.forEach((i) => {
      const entry = { id: nid(), day: i.day, month: i.month, name: i.name, ...(i.fromYear ? { fromYear: i.fromYear } : {}), ...(i.toYear ? { toYear: i.toYear } : {}) };
      if (![...values.generic, ...fresh].some((g) => sameRule(g, entry))) fresh.push(entry);
    });
    onChange([...values.generic, ...fresh]);
    toast(fresh.length ? `Added ${fresh.length} generic date${fresh.length === 1 ? '' : 's'}` : 'Those dates are already in the list');
    setRangeOpen(false);
  };

  const onEnter = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  };

  const view = (g) =>
    setViewing({
      title: g.name,
      subtitle: 'Generic date',
      rows: [
        ['Date', genericLabel(g)],
        ['Name', g.name],
        ['Applies', yearsLabel(g)],
      ],
    });

  return (
    <section id="cal-generic" ref={ref} className={`form-section cal-pane${open ? '' : ' is-collapsed'}`}>
      <div className="form-section__head cal-pane__head">
        <div>
          <h2>Generic Dates</h2>
          <p>Recurring holidays. Leave the years blank to repeat every year, or limit a holiday to a range of years.</p>
        </div>
        <div className="cal-pop-anchor">
          <Button type="button" variant="outline" block={false} onClick={() => setRangeOpen((o) => !o)} aria-expanded={rangeOpen}>
            <CalendarRange size={15} />
            Set Range
          </Button>
          {rangeOpen && <RangePopover existing={values.generic} onAddAll={addMany} onAddSelected={addMany} onClose={() => setRangeOpen(false)} />}
        </div>
        <CollapseButton open={open} onToggle={toggle} />
      </div>

      <div className="cal-add cal-add--generic" onKeyDown={onEnter}>
        <TextField label="Day" type="number" min="1" max="31" value={day} onChange={(e) => (setDay(e.target.value), setError(''))} placeholder="01" />
        <SelectField label="Month" value={month} onChange={(e) => (setMonth(e.target.value), setError(''))} options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} placeholder="Month" />
        <TextField label="Generic Holiday Name" value={name} onChange={(e) => (setName(e.target.value), setError(''))} placeholder="e.g. Independence Day" />
        <TextField label="From Year" type="number" value={fromYear} onChange={(e) => (setFromYear(e.target.value), setError(''))} placeholder="Any" />
        <TextField label="To Year" type="number" value={toYear} onChange={(e) => (setToYear(e.target.value), setError(''))} placeholder="Any" />
        <Button type="button" variant="neutral" block={false} onClick={add} aria-label="Add generic date" title="Add generic date" className={compact ? 'btn--icon-only' : ''}>
          <Plus size={15} />
          {!compact && 'Add'}
        </Button>
      </div>
      {error && <p className="field__error cal-error">{error}</p>}

      <div className="cal-list">
        <div className="cal-row cal-row--generic cal-row--head">
          <span>Date</span>
          <span>Generic Holiday Name</span>
          <span>Applies</span>
          <span />
        </div>
        {rows.map((g) => (
          <div className="cal-row cal-row--generic" key={g.id}>
            <b>{genericLabel(g)}</b>
            <input
              className="field__input cal-inline"
              aria-label={`Name for ${genericLabel(g)}`}
              value={g.name}
              onChange={(e) => onChange(values.generic.map((x) => (x.id === g.id ? { ...x, name: e.target.value } : x)))}
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
            />
            <span className="muted">{yearsLabel(g)}</span>
            <EntryMenu label={`${g.name} ${genericLabel(g)}`} onView={() => view(g)} onDelete={() => onChange(values.generic.filter((x) => x.id !== g.id))} />
          </div>
        ))}
        {rows.length === 0 && <p className="cal-empty">No generic dates yet — add one above, or use Set Range to generate a holiday for a range of years.</p>}
      </div>
      <ViewEntry entry={viewing} onClose={() => setViewing(null)} />
    </section>
  );
}

// "Set Range": pick ONE holiday and a range of years; only that holiday is generated, once for each year from
// the first through the last (inclusive). Nothing else is generated.
function RangePopover({ existing, onAddAll, onAddSelected, onClose }) {
  const thisYear = new Date().getFullYear();
  const [holiday, setHoliday] = useState('');
  const [from, setFrom] = useState(String(thisYear));
  const [to, setTo] = useState(String(thisYear + 4));
  const [generated, setGenerated] = useState(null);
  const [picked, setPicked] = useState(() => new Set());
  const [error, setError] = useState('');

  const catalogue = useMemo(() => [...COMMON, ...ALL_EXTRA], []);
  const chosen = holiday === '' ? null : catalogue[Number(holiday)];

  const generate = () => {
    const a = Number(from);
    const b = Number(to);
    if (!chosen) return setError('Choose the holiday to generate.');
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1990 || b > 2100) return setError('Enter years between 1990 and 2100.');
    if (a > b) return setError('From Year must be before To Year.');
    if (b - a > 29) return setError('Choose a range of 30 years or fewer.');
    setError('');
    const [day, month, name] = chosen;
    const rows = [];
    for (let y = a; y <= b; y++) {
      const weekday = WEEKDAYS[(new Date(y, month - 1, day).getDay() + 6) % 7];
      rows.push({ key: `${y}`, year: y, day, month, name, weekday });
    }
    setGenerated(rows);
    setPicked(new Set());
  };

  const toggle = (key) =>
    setPicked((s) => {
      const n = new Set(s);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });

  // one entry covering the whole range, or one entry per ticked year
  const range = generated && { day: generated[0].day, month: generated[0].month, name: generated[0].name, fromYear: Number(from), toYear: Number(to) };
  const alreadyThere = range && existing.some((g) => sameRule(g, range));

  return (
    <div className="cal-popover" role="dialog" aria-label="Set range" onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}>
      <div className="cal-popover__head">
        <b>Set Range</b>
        <button type="button" className="cal-remove" aria-label="Close" onClick={onClose}>
          <X size={15} />
        </button>
      </div>
      <p className="cal-popover__hint">Pick one holiday and the years it applies to. Only that holiday is generated — once for each year in the range.</p>
      <div className="cal-popover__form cal-popover__form--range">
        <div className="cal-popover__wide">
          <SelectField
            label="Holiday"
            value={holiday}
            onChange={(e) => (setHoliday(e.target.value), setGenerated(null))}
            options={catalogue.map(([d, m, n], i) => ({ value: String(i), label: `${n} — ${String(d).padStart(2, '0')} ${MONTHS[m - 1]}` }))}
            placeholder="Select a holiday"
          />
        </div>
        <TextField label="From Year" type="number" value={from} onChange={(e) => (setFrom(e.target.value), setGenerated(null))} placeholder="2026" />
        <TextField label="To Year" type="number" value={to} onChange={(e) => (setTo(e.target.value), setGenerated(null))} placeholder="2030" />
        <Button type="button" block={false} onClick={generate}>
          Generate
        </Button>
      </div>
      {error && <p className="field__error">{error}</p>}

      {generated && (
        <div className="cal-popover__list">
          {generated.map((r) => (
            <label key={r.key} className="cal-gen">
              <input type="checkbox" checked={picked.has(r.key)} onChange={() => toggle(r.key)} />
              <span className="cal-gen__date">
                {String(r.day).padStart(2, '0')} {MONTHS[r.month - 1]} {r.year} <small>{r.weekday.slice(0, 3)}</small>
              </span>
              <span>{r.name}</span>
            </label>
          ))}
        </div>
      )}
      {generated && <p className="cal-popover__hint">{generated.length} date{generated.length === 1 ? '' : 's'}: {generated[0].name} for {from}–{to}{alreadyThere ? ' (already in the list)' : ''}.</p>}

      <div className="cal-popover__foot">
        <Button type="button" variant="neutral" block={false} onClick={onClose}>
          Close
        </Button>
        <Button type="button" variant="outline" block={false} disabled={!picked.size} onClick={() => onAddSelected(generated.filter((r) => picked.has(r.key)).map((r) => ({ day: r.day, month: r.month, name: r.name, fromYear: r.year, toYear: r.year })))}>
          Add Selected
        </Button>
        <Button type="button" block={false} disabled={!generated || alreadyThere} onClick={() => onAddAll([range])}>
          Add All
        </Button>
      </div>
    </div>
  );
}

/* ---------- Specific Dates: one-off exceptions — an individual holiday, or a working day ---------- */

export function SpecificDates({ rows, onChange }) {
  const { open, toggle, ref } = useCollapse();
  const compact = useAppVersion() === 'v2';
  const [date, setDate] = useState('');
  const [comment, setComment] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null);
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));

  const add = () => {
    if (!date) return setError('Pick a date.');
    if (rows.some((r) => r.date === date)) return setError(`${ddmmyyyy(date)} is already in the list.`);
    onChange([...rows, { id: nid(), date, comment: comment.trim(), working }]);
    setDate('');
    setComment('');
    setWorking(false);
    setError('');
  };

  const patch = (id, p) => onChange(rows.map((r) => (r.id === id ? { ...r, ...p } : r)));

  const view = (r) =>
    setViewing({
      title: r.comment || ddmmyyyy(r.date),
      subtitle: 'Specific date',
      rows: [
        ['Date', ddmmyyyy(r.date)],
        ['Name / comment', r.comment || '—'],
        ['Type', r.working ? 'Working day — opened although it would normally be closed' : 'Holiday — closed on this date only'],
      ],
    });

  return (
    <section id="cal-specific" ref={ref} className={`form-section cal-pane${open ? '' : ' is-collapsed'}`}>
      <div className="form-section__head">
        <div>
          <h2>Specific Dates</h2>
          <p>One-off dates that aren’t part of a recurring rule: an individual holiday, or a working day that overrides the calendar.</p>
        </div>
        <CollapseButton open={open} onToggle={toggle} />
      </div>

      <div
        className="cal-add cal-add--specific"
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
      >
        <TextField label="Date" type="date" value={date} onChange={(e) => (setDate(e.target.value), setError(''))} />
        <TextField label="Holiday Name / Comment" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="e.g. Good Friday" />
        <div className="cal-add__check">
          <Checkbox label="Working day" checked={working} onChange={(e) => setWorking(e.target.checked)} />
        </div>
        <Button type="button" variant="neutral" block={false} onClick={add} aria-label="Add specific date" title="Add specific date" className={compact ? 'btn--icon-only' : ''}>
          <Plus size={15} />
          {!compact && 'Add Date'}
        </Button>
      </div>
      {error && <p className="field__error cal-error">{error}</p>}

      <div className="cal-list">
        <div className="cal-row cal-row--specific cal-row--head">
          <span>Date</span>
          <span>Name / Comment</span>
          <span title="Ticked: a normally-closed date (weekend or holiday) is open as a working day">Working Day</span>
          <span />
        </div>
        {sorted.map((r) => (
          <div className="cal-row cal-row--specific" key={r.id}>
            <b className="num">{ddmmyyyy(r.date)}</b>
            <input className="field__input cal-inline" aria-label={`Name for ${ddmmyyyy(r.date)}`} value={r.comment} onChange={(e) => patch(r.id, { comment: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
            <label className="cal-working" title={r.working ? 'Working day' : 'Holiday (closed)'}>
              <input type="checkbox" checked={r.working} aria-label={`Working day ${ddmmyyyy(r.date)}`} onChange={(e) => patch(r.id, { working: e.target.checked })} />
              <small>{r.working ? 'Working day' : 'Holiday'}</small>
            </label>
            <EntryMenu label={ddmmyyyy(r.date)} onView={() => view(r)} onDelete={() => onChange(rows.filter((x) => x.id !== r.id))} />
          </div>
        ))}
        {sorted.length === 0 && <p className="cal-empty">No specific dates yet.</p>}
      </div>

      <div className="cal-note">
        <Callout tone="info">
          <b>Working day</b> opens a date that would normally be closed — a weekend or a holiday — for that single date only. Leave it unticked to add an individual holiday that isn’t part of a recurring rule.
        </Callout>
      </div>
      <ViewEntry entry={viewing} onClose={() => setViewing(null)} />
    </section>
  );
}
