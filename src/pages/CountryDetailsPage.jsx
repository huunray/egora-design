import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarClock,
  Clock,
  Globe,
  CheckCircle2,
  Coins,
  History,
  MoreHorizontal,
  Pencil,
  Plus,
  PlusCircle,
  Power,
  SearchX,
  Trash2,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import LinkTile, { LinkTiles } from '../components/LinkTile.jsx';
import FactCards from '../components/FactCard.jsx';
import { CURRENCY_BASE } from '../hooks/useCurrencyActions.jsx';
import Flag from '../components/Flag.jsx';
import RecordHero from '../components/RecordHero.jsx';
import SectionNav from '../components/SectionNav.jsx';
import RecordNav from '../components/RecordNav.jsx';
import RecordPicker from '../components/RecordPicker.jsx';
import DetailSection from '../components/DetailSection.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { useToast } from '../components/Toast.jsx';
import { TIME_ZONES, countriesStore, diff, renderAddress, tzCity, tzLabel, tzOffset, useCountries } from '../data/countries.js';
import { activeCurrencies, findCurrency, useCurrencies } from '../data/currencies.js';
import useCountryActions, { COUNTRY_BASE } from '../hooks/useCountryActions.jsx';
import { useAppVersion } from '../state/appVersion.js';
import { effectiveNote, formatDateTime, formatDay } from '../utils/format.js';
import '../components/RecordPicker.css';
import AttributeGrid from '../components/AttributeGrid.jsx';
import { CountryFormPageForm } from './CountryFormPage.jsx';
import './CountryPages.css';

const WAITING = 'A change is waiting for approval';

// Icon + colour for each kind of activity entry
const ACTIVITY_STYLE = [
  [/^Approved/, CheckCircle2, 'success'],
  [/^Rejected/, XCircle, 'danger'],
  [/^Deactivation/, Power, 'warning'],
  [/^Edited/, Pencil, 'neutral'],
  [/^Created/, PlusCircle, 'neutral'],
];

function CountryDetailsLegacy() {
  const { id } = useParams();
  const navigate = useNavigate();
  const countries = useCountries();
  useCurrencies(); // re-render when the linked currency changes
  const [pickerOpen, setPickerOpen] = useState(false);
  const { itemsFor, dialogs } = useCountryActions({ includeView: false, onDeleted: () => navigate(COUNTRY_BASE) });

  const index = countries.findIndex((c) => c.id === id);
  const country = countries[index];
  const prev = countries[index - 1];
  const next = countries[index + 1];
  const goTo = (c) => navigate(`${COUNTRY_BASE}/${c.id}`);

  if (!country) {
    return (
      <div className="country-page">
        <PageHeader backTo={COUNTRY_BASE} title="Country" />
        <Panel>
          <EmptyState icon={SearchX} title="Country not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const { pending } = country;
  const region = country.attributes.find((a) => a.key === 'Region')?.value;
  const currency = findCurrency(country.currency);
  // current time in the country's financial centre
  const localTime = new Date().toLocaleTimeString('en-GB', { timeZone: country.timeZone, hour: '2-digit', minute: '2-digit' });

  const activity = country.activity.map((a) => {
    const [, icon, tone] = ACTIVITY_STYLE.find(([re]) => re.test(a.action)) ?? [null, PlusCircle, 'neutral'];
    return { key: a.id, icon, tone, title: a.action, at: a.at, time: formatDateTime(a.at), by: a.by, note: a.note, changes: a.changes };
  });

  const addressLines = renderAddress(country.addressFormat, { city: tzCity(country.timeZone), country: country.name });

  return (
    <div className="country-page">
      <PageHeader
        backTo={COUNTRY_BASE}
        title="Country"
        subtitle={
          <RecordNav
            label="All countries"
            index={index}
            total={countries.length}
            onOpenList={() => setPickerOpen(true)}
            onPrev={prev && (() => goTo(prev))}
            onNext={next && (() => goTo(next))}
          />
        }
        actions={<Menu label={`Actions for ${country.name}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={itemsFor(country)} />}
      />

      <ApprovalBanner
        record={country}
        name={country.name}
        subject="country"
        store={countriesStore}
        editTo
        onEdit={() => navigate(`${COUNTRY_BASE}/${country.id}/edit`)}
        deactivateNote={pending?.type === 'deactivate' ? `Effective To becomes ${formatDay(pending.values.effectiveTo)} and the country will be hidden from pick-lists.` : undefined}
      />

      <div className="detail-body" key={country.id}>
        <RecordHero
          visual={<Flag code={country.iso2} size={30} />}
          title={country.name}
          subtitle={region}
          status={country.status}
          watermark={Globe}
          highlights={[
            { icon: CalendarCheck, text: effectiveNote(country.effectiveFrom) },
            { icon: Clock, text: `Local time ${localTime}` },
          ]}
        />

        <SectionNav />

        <div className="detail-cols">
          <div className="detail-cols__main">
            <DetailSection
              title="Basic details"
              description="Identification, regional settings and validity."
              fields={[
                ['ISO code', country.iso2],
                ['Name', country.name],
                ['Time zone', `${tzLabel(country.timeZone)} — ${tzCity(country.timeZone) ?? ''}`],
                ['Default currency', currency ? `${currency.code} — ${currency.name}` : country.currency],
                ['Effective from', formatDay(country.effectiveFrom)],
                ['Effective to', formatDay(country.effectiveTo)],
              ]}
            />

            <DetailSection title="Linked reference data" description="The records this country points to. Open one to see or change it.">
              <LinkTiles>
                <LinkTile
                  to={currency ? `${CURRENCY_BASE}/${currency.id}` : '/static-data/currency/currency-definition'}
                  icon={<Coins size={18} />}
                  label="Default currency"
                  title={currency ? `${currency.code} · ${currency.name}` : country.currency}
                  meta={currency && `T+${currency.spotDays} · ${currency.dayCount}`}
                />
              </LinkTiles>
            </DetailSection>

            <DetailSection title="Address format" description="How addresses in this country print on SWIFT messages (sample address).">
              <pre className="swift-preview">{addressLines.join('\n')}</pre>
            </DetailSection>

            <DetailSection title="Attributes" description="Extra facts recorded for this country.">
              <AttributeGrid items={country.attributes.map((a) => ({ label: a.key, value: a.value }))} empty="No attributes recorded." />
            </DetailSection>
          </div>

          <div className="detail-cols__side">

            <RecordActivity items={activity} />
          </div>
        </div>
      </div>

      <RecordPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Countries"
        currentId={country.id}
        searchPlaceholder="Search ISO code or name…"
        statuses={['Active', 'Inactive', 'Pending approval', 'Rejected']}
        items={countries.map((c) => ({
          id: c.id,
          title: (
            <span className="country-cell">
              <Flag code={c.iso2} size={18} />
              {c.name}
            </span>
          ),
          subtitle: c.iso2,
          meta: c.currency,
          status: c.status,
          search: `${c.iso2} ${c.name}`,
        }))}
        onSelect={(selectedId) => {
          setPickerOpen(false);
          navigate(`${COUNTRY_BASE}/${selectedId}`);
        }}
      />

      {dialogs}
    </div>
  );
}

/* ---------- Version 1: master/detail view, same pattern as the Account module ---------- */

// what's editable inline on the view page (ISO code stays fixed once created, same rule as the full form)
const editValues = (c) => ({
  iso2: c.iso2,
  name: c.name,
  timeZone: c.timeZone,
  currency: c.currency,
  effectiveFrom: c.effectiveFrom,
  effectiveTo: c.effectiveTo,
  attributes: c.attributes.map((a) => ({ ...a })),
});

function validateEdit(v, existing) {
  const e = {};
  if (!existing) {
    const iso = v.iso2.trim().toUpperCase();
    if (!iso) e.iso2 = 'Enter the ISO code.';
    else if (!/^[A-Z]{2}$/.test(iso)) e.iso2 = 'Use exactly 2 letters (ISO 3166-1 alpha-2), e.g. NG.';
    else if (countriesStore.isIsoTaken(iso)) e.iso2 = `${iso} already exists.`;
  }
  if (!v.name.trim()) e.name = 'Enter the official ISO short name.';
  if (!v.timeZone) e.timeZone = 'Choose a time zone.';
  if (!v.currency) e.currency = 'Choose a default currency.';
  if (!v.effectiveFrom) e.effectiveFrom = 'Choose a start date.';
  if (!v.effectiveTo) e.effectiveTo = 'Choose an end date.';
  else if (v.effectiveFrom && v.effectiveTo <= v.effectiveFrom) e.effectiveTo = 'Must be after Effective From.';
  if (v.attributes.some((a) => !a.key.trim() && a.value.trim())) e.attributes = 'Give every attribute a name.';
  return e;
}

// Shared by the inline Edit box and the inline "create new" box
function CountryFieldsForm({ values, change, set, touch, errorFor, isoReadOnly, zoneOptions, currencyOptions }) {
  return (
    <>
      <div className="country-edit">
        <TextField
          label="ISO Code"
          required={!isoReadOnly}
          value={values.iso2}
          onChange={(e) => set('iso2')(e.target.value.toUpperCase().slice(0, 2))}
          onBlur={touch('iso2')}
          error={errorFor('iso2')}
          readOnly={isoReadOnly}
        />
        <TextField label="Name" required value={values.name} onChange={change('name')} onBlur={touch('name')} error={errorFor('name')} />
        <SelectField label="Time Zone" required value={values.timeZone} onChange={change('timeZone')} onBlur={touch('timeZone')} error={errorFor('timeZone')} options={zoneOptions} placeholder="Select a time zone" />
        <SelectField label="Default Currency" required value={values.currency} onChange={change('currency')} onBlur={touch('currency')} error={errorFor('currency')} options={currencyOptions} placeholder="Select a currency" />
        <TextField label="Effective From" required type="date" value={values.effectiveFrom} onChange={change('effectiveFrom')} onBlur={touch('effectiveFrom')} error={errorFor('effectiveFrom')} />
        <TextField label="Effective To" required type="date" value={values.effectiveTo} onChange={change('effectiveTo')} onBlur={touch('effectiveTo')} error={errorFor('effectiveTo')} />
      </div>
      <div className="country-edit-extra">
        <h3>Additional information</h3>
        <KeyValueEditor rows={values.attributes} onChange={set('attributes')} keyPlaceholder="e.g. Region" valuePlaceholder="e.g. West Africa" />
        {errorFor('attributes') && <p className="field__error">{errorFor('attributes')}</p>}
      </div>
    </>
  );
}

function CountryDetailsV1() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const countries = useCountries();
  useCurrencies(); // re-render when the linked currency changes
  const [q, setQ] = useState('');
  const { dialogs, askDeactivate, askDelete } = useCountryActions({ includeView: false, allowDelete: false, onDeleted: () => navigate(COUNTRY_BASE) });
  const country = countries.find((c) => c.id === id);

  // editing happens right here on the view: the details box turns into inputs
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [values, setValues] = useState(() => (country ? editValues(country) : null));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    setEditing(false);
    setCreating(false);
  }, [id]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return countries.filter((c) => !s || `${c.name} ${c.iso2}`.toLowerCase().includes(s));
  }, [countries, q]);

  if (!country) {
    return (
      <div className="country-page">
        <PageHeader backTo={COUNTRY_BASE} title="Country" />
        <Panel>
          <EmptyState icon={SearchX} title="Country not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const { pending } = country;
  const pendingApproval = country.status === 'Pending approval';
  const region = country.attributes.find((a) => a.key === 'Region')?.value;
  const currency = findCurrency(country.currency);
  // current time in the country's financial centre
  const localTime = new Date().toLocaleTimeString('en-GB', { timeZone: country.timeZone, hour: '2-digit', minute: '2-digit' });

  const activity = country.activity.map((a) => {
    const [, icon, tone] = ACTIVITY_STYLE.find(([re]) => re.test(a.action)) ?? [null, PlusCircle, 'neutral'];
    return { key: a.id, icon, tone, title: a.action, at: a.at, time: formatDateTime(a.at), by: a.by, note: a.note, changes: a.changes };
  });

  const addressLines = renderAddress(country.addressFormat, { city: tzCity(country.timeZone), country: country.name });

  // edit mode: field errors + pick-lists (active records, plus the country's current one if it's since gone inactive)
  const errors = validateEdit(values, country);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f) => (v) => setValues((s) => ({ ...s, [f]: v }));
  const change = (f) => (e) => set(f)(e.target.value);
  const touch = (f) => () => setTouched((t) => ({ ...t, [f]: true }));

  const zoneOptions = TIME_ZONES.map((t) => ({ value: t.id, label: `${t.label} — ${t.city}` }));
  const currencyOptions = [...activeCurrencies(), ...(!activeCurrencies().some((c) => c.code === country.currency) ? [findCurrency(country.currency)] : [])]
    .filter(Boolean)
    .map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }));

  const startEdit = () => {
    setValues(editValues(country));
    setTouched({});
    setSubmitted(false);
    setEditing(true);
  };
  const cancelEdit = () => setEditing(false);
  const saveEdit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const data = {
      ...values,
      name: values.name.trim(),
      attributes: values.attributes.filter((a) => a.key.trim()).map((a) => ({ key: a.key.trim(), value: a.value.trim() })),
    };
    if (diff(country, data).length === 0) {
      toast('No changes to submit');
      return setEditing(false);
    }
    countriesStore.submitEdit(country.id, data);
    toast(`Changes to “${data.name}” submitted for approval`);
    setEditing(false);
  };

  const startCreating = () => setCreating(true);

  // the + shows the very same form as the list's "New" button, in place; Cancel / back return here
  if (creating) return <CountryFormPageForm key="new" onCancel={() => setCreating(false)} />;

  return (
    <div className="country-page">
      <PageHeader
        backTo={COUNTRY_BASE}
        title={
          <span className="page-header__title-combo">
            Country
            {!editing && (
              <IconButton label="New country" variant="ghost" className="page-header__title-add" onClick={startCreating}>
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
              <>
                <Button block={false} className="btn--sm" disabled={pendingApproval} title={pendingApproval ? WAITING : undefined} onClick={startEdit}>
                  <Pencil size={14} />
                  Edit
                </Button>
                {(country.status === 'Active' || pendingApproval) && (
                  <Button block={false} variant="neutral" className="btn--sm" disabled={pendingApproval} title={pendingApproval ? WAITING : undefined} onClick={() => askDeactivate(country)}>
                    <Power size={14} />
                    Deactivate
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Countries">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search countries…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((c) => {
              const current = c.id === country.id;
              return (
                <li key={c.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(`${COUNTRY_BASE}/${c.id}`)}>
                    <span className="picker__title country-mini__name">
                      <Flag code={c.iso2} size={16} />
                      <span className="country-mini__name-text">{c.name}</span>
                    </span>
                    <span className="picker__subtitle">{c.iso2}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No countries match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={country.id}>
          <ApprovalBanner
            record={country}
            name={country.name}
            subject="country"
            store={countriesStore}
            editTo
            onEdit={startEdit}
            deactivateNote={pending?.type === 'deactivate' ? `Effective To becomes ${formatDay(pending.values.effectiveTo)} and the country will be hidden from pick-lists.` : undefined}
          />

          {!editing && (
            <>
              <RecordHero
                visual={<Flag code={country.iso2} size={30} />}
                title={country.name}
                subtitle={region}
                status={country.status}
                highlights={[
                  { icon: CalendarCheck, text: effectiveNote(country.effectiveFrom) },
                  { icon: Clock, text: `Local time ${localTime}` },
                ]}
              />

              <FactCards
                facts={[
                  { label: 'Currency', value: currency ? currency.code : country.currency, icon: Coins, tone: 'purple' },
                  { label: 'Time zone', value: tzOffset(country.timeZone), icon: Clock, tone: 'blue' },
                  { label: 'Effective from', value: formatDay(country.effectiveFrom), icon: CalendarClock, tone: 'green' },
                  { label: 'Last updated', value: formatDateTime(country.updatedAt), icon: History, tone: 'amber' },
                ]}
              />
            </>
          )}

          {editing ? (
            <DetailSection title="Edit country" description="Change what you need, then save.">
              <CountryFieldsForm
                values={values}
                change={change}
                set={set}
                touch={touch}
                errorFor={errorFor}
                isoReadOnly
                zoneOptions={zoneOptions}
                currencyOptions={currencyOptions}
              />
            </DetailSection>
          ) : (
            <>
              <DetailSection
                title="Basic details"
                description="Identification, regional settings and validity."
                fields={[
                  ['ISO code', country.iso2],
                  ['Name', country.name],
                  ['Time zone', `${tzLabel(country.timeZone)} — ${tzCity(country.timeZone) ?? ''}`],
                  ['Default currency', currency ? `${currency.code} — ${currency.name}` : country.currency],
                  ['Effective from', formatDay(country.effectiveFrom)],
                  ['Effective to', formatDay(country.effectiveTo)],
                ]}
              />

              <DetailSection title="Linked reference data" description="The records this country points to. Open one to see or change it.">
                <LinkTiles>
                  <LinkTile
                    to={currency ? `${CURRENCY_BASE}/${currency.id}` : '/static-data/currency/currency-definition'}
                    icon={<Coins size={18} />}
                    label="Default currency"
                    title={currency ? `${currency.code} · ${currency.name}` : country.currency}
                    meta={currency && `T+${currency.spotDays} · ${currency.dayCount}`}
                  />
                </LinkTiles>
              </DetailSection>

              <DetailSection title="Address format" description="How addresses in this country print on SWIFT messages (sample address).">
                <pre className="swift-preview">{addressLines.join('\n')}</pre>
              </DetailSection>

              <DetailSection title="Attributes" description="Extra facts recorded for this country.">
                <AttributeGrid items={country.attributes.map((a) => ({ label: a.key, value: a.value }))} empty="No attributes recorded." />
              </DetailSection>
            </>
          )}

          {!editing && (
            <>

              <RecordActivity items={activity} />

              <section className="country-danger">
                <div>
                  <b>Recycle this country</b>
                  <small>Recycles the country. This can’t be undone.</small>
                </div>
                <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => askDelete(country)}>
                  <Trash2 size={14} />
                  Recycle country
                </Button>
              </section>
            </>
          )}
        </div>
      </div>

      {dialogs}
    </div>
  );
}

// Version 1 shows the master/detail view (mini list + inline actions); the other versions keep the original layout
export default function CountryDetailsPage() {
  return useAppVersion() === 'v1' ? <CountryDetailsV1 /> : <CountryDetailsLegacy />;
}
