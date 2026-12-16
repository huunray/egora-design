import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BarChart3,
  CalendarDays,
  ChevronRight,
  Coins,
  Globe,
  History,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  SearchX,
  ShieldAlert,
  Star,
  Trash2,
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
import TextAreaField from '../components/TextAreaField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import LookupField from '../components/LookupField.jsx';
import KeyValueEditor from '../components/KeyValueEditor.jsx';
import Flag from '../components/Flag.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import RecordHero from '../components/RecordHero.jsx';
import SectionNav from '../components/SectionNav.jsx';
import RecordNav from '../components/RecordNav.jsx';
import RecordPicker from '../components/RecordPicker.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import LinkTile, { LinkTiles } from '../components/LinkTile.jsx';
import FactCards from '../components/FactCard.jsx';
import { useToast } from '../components/Toast.jsx';
import AttributeGrid from '../components/AttributeGrid.jsx';
import {
  CURRENCY_TYPES,
  DAY_COUNTS,
  ISO_CURRENCIES,
  ROUNDING,
  REF_INDICES,
  TENORS,
  currenciesStore,
  currencyFlagCode,
  formatAmount,
  isoCurrency,
  isoNumericError,
  spotLabel,
  useCurrencies,
} from '../data/currencies.js';
import { TIME_ZONES, activeCountries, findCountry, tzCity, tzOffset, useCountries } from '../data/countries.js';
import { activeCalendars, findCalendar } from '../data/holidayCalendars.js';
import useCurrencyActions, { CURRENCY_BASE } from '../hooks/useCurrencyActions.jsx';
import { useAppVersion } from '../state/appVersion.js';
import { formatDateTime, timeAgo } from '../utils/format.js';
import './CurrencyPages.css';
import { CurrencyFormPageForm } from './CurrencyFormPage.jsx';
import './CountryPages.css';

const WAITING = 'A change is waiting for approval';
// the holiday calendar a currency settles on: "NGLAG – Nigeria Holiday Calendar"
const holidayText = (code) => {
  const h = code && findCalendar(code);
  return h ? `${h.code} – ${h.name}` : code || '—';
};
const YesNo = ({ value }) => <span className={`yes-no yes-no--${value ? 'yes' : 'no'}`}>{value ? 'Yes' : 'No'}</span>;

// Identity block shared by both layouts: ISO code, ISO 4217 numeric code, name and issuing country
const identityFields = (ccy, country) => [
  ['ISO code', ccy.code],
  ['ISO numeric code', ccy.isoNumeric || '—'],
  ['Name', ccy.name],
  ['Country', country ? `${country.iso2} — ${country.name}` : ccy.country],
];

function CurrencyDetailsLegacy() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currencies = useCurrencies();
  const countries = useCountries();
  const [pickerOpen, setPickerOpen] = useState(false);
  const { itemsFor, dialogs } = useCurrencyActions({ includeView: false, onDeleted: () => navigate(CURRENCY_BASE) });

  const index = currencies.findIndex((c) => c.id === id);
  const ccy = currencies[index];
  const prev = currencies[index - 1];
  const next = currencies[index + 1];
  const goTo = (c) => navigate(`${CURRENCY_BASE}/${c.id}`);

  if (!ccy) {
    return (
      <div className="ccy-page">
        <PageHeader backTo={CURRENCY_BASE} title="Currency" />
        <Panel>
          <EmptyState icon={SearchX} title="Currency not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const country = countries.find((c) => c.iso2 === ccy.country);
  const offset = tzOffset(ccy.timeZone);

  const cutoff = (time) =>
    time ? (
      <span className="cutoff">
        {time}
        <small>{offset}</small>
      </span>
    ) : (
      '—'
    );

  return (
    <div className="ccy-page">
      <PageHeader
        backTo={CURRENCY_BASE}
        title="Currency"
        subtitle={
          <RecordNav label="All currencies" index={index} total={currencies.length} onOpenList={() => setPickerOpen(true)} onPrev={prev && (() => goTo(prev))} onNext={next && (() => goTo(next))} />
        }
        actions={<Menu label={`Actions for ${ccy.code}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={itemsFor(ccy)} />}
      />

      <ApprovalBanner
        record={ccy}
        name={ccy.code}
        subject="currency"
        store={currenciesStore}
        editTo
        onEdit={() => navigate(`${CURRENCY_BASE}/${ccy.id}/edit`)}
        deactivateNote="Active becomes No and it will be hidden from pick-lists for new deals."
      />

      <div className="detail-body" key={ccy.id}>
        <RecordHero
          visual={<Flag code={currencyFlagCode(ccy)} size={30} />}
          tag={ccy.code}
          title={ccy.name}
          subtitle={
            <>
              <span>{country?.name ?? ccy.country}</span>
              {ccy.financialCenter && (
                <>
                  <ChevronRight size={14} />
                  <span>{ccy.financialCenter}</span>
                </>
              )}
            </>
          }
          status={ccy.status}
          watermark={Coins}
          highlights={[
            { icon: BarChart3, text: ccy.type },
            ccy.reporting && { icon: Star, text: 'Reporting currency' },
            ccy.riskCurrency && { icon: ShieldAlert, text: 'Risk currency' },
            { icon: History, text: `Updated ${timeAgo(ccy.updatedAt)}` },
          ].filter(Boolean)}
        />

        <SectionNav />

        <div className="detail-cols">
          <div className="detail-cols__main">
            <DetailSection title="Identity" description="The ISO 4217 currency and the country that issues it." fields={identityFields(ccy, country)} />

            <DetailSection
              title="Settlement conventions"
              description="When and how deals settle, and the benchmark used for floating-rate pricing."
              fields={[
                ['Spot days', spotLabel(ccy.spotDays)],
                ['Day count', ccy.dayCount],
                ['Rounding', ccy.rounding],
                ['Reference index', ccy.refIndex],
                ['Tenor', ccy.tenor],
                ['Holiday', holidayText(ccy.holiday)],
              ]}
            />

            <DetailSection
              title="Precision"
              description="Decimal places for amounts and rates."
              fields={[
                ['Decimals', ccy.decimals],
                ['Rate decimals', ccy.rateDecimals],
                ['Sample amount', <span key="a" className="num">{`${formatAmount(1234567.8862, ccy.decimals, ccy.rounding)} ${ccy.code}`}</span>],
                ['Sample rate', <span key="r" className="num">{formatAmount(1.2345678, ccy.rateDecimals)}</span>],
              ]}
            />

            <DetailSection
              title="Trading hours"
              description="Deals booked after cut-off are flagged."
              fields={[
                ['Time zone', offset],
                ['Financial center', ccy.financialCenter || '—'],
                ['Settlement cut-off', cutoff(ccy.settlementCutoff)],
                ['Trading cut-off', cutoff(ccy.tradingCutoff)],
              ]}
            />

            <DetailSection
              title="Classification"
              description="Grouping, reporting and risk, with notes and the external system code."
              fields={[
                ['Currency type', ccy.type],
                ['Active', <YesNo key="a" value={ccy.active} />],
                ['Reporting currency', <YesNo key="p" value={ccy.reporting} />],
                ['Risk currency', <YesNo key="r" value={ccy.riskCurrency} />],
                ['External system code', ccy.externalCode || '—'],
                ['Comment', ccy.comment || '—', { wide: true }],
              ]}
            />

            <DetailSection title="Additional information" description="Extra facts recorded for this currency.">
              <AttributeGrid items={ccy.attributes.map((a) => ({ label: a.key, value: a.value }))} empty="No attributes recorded." />
            </DetailSection>

            <DetailSection title="Linked reference data" description="The records this currency points to. Open one to see or change it.">
              <LinkTiles>
                <LinkTile
                  to={country ? `/static-data/countries/country-configuration/${country.id}` : '/static-data/countries/country-configuration'}
                  icon={<Globe size={18} />}
                  label="Country"
                  title={country ? `${country.iso2} · ${country.name}` : ccy.country}
                  meta={country?.attributes.find((a) => a.key === 'Region')?.value}
                />
              </LinkTiles>
            </DetailSection>
          </div>

          <div className="detail-cols__side">
            <RecordActivity items={toTimelineItems(ccy.activity, formatDateTime)} />
          </div>
        </div>
      </div>

      <RecordPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Currencies"
        currentId={ccy.id}
        searchPlaceholder="Search ISO code or name…"
        statuses={['Active', 'Inactive', 'Pending approval', 'Rejected']}
        items={currencies.map((c) => ({
          id: c.id,
          title: (
            <span className="ccy-code">
              <Flag code={currencyFlagCode(c)} size={18} />
              {c.code}
            </span>
          ),
          subtitle: c.name,
          meta: `${spotLabel(c.spotDays)} · ${c.dayCount} · ${c.type}`,
          status: c.status,
          search: `${c.code} ${c.isoNumeric} ${c.name}`,
        }))}
        onSelect={(selectedId) => {
          setPickerOpen(false);
          navigate(`${CURRENCY_BASE}/${selectedId}`);
        }}
      />

      {dialogs}
    </div>
  );
}

/* ---------- Version 1: master/detail view, same pattern as Account, Country and Pairs ---------- */

// Editable inline on the view page. The ISO code stays fixed once created, same rule as the full form.
const editValues = (c) => ({
  code: c.code,
  name: c.name,
  isoNumeric: c.isoNumeric || '',
  country: c.country,
  spotDays: String(c.spotDays),
  rounding: c.rounding,
  dayCount: c.dayCount,
  externalCode: c.externalCode || '',
  decimals: String(c.decimals),
  rateDecimals: String(c.rateDecimals),
  refIndex: c.refIndex,
  tenor: c.tenor,
  holiday: c.holiday || '',
  timeZone: c.timeZone,
  settlementCutoff: c.settlementCutoff || '',
  tradingCutoff: c.tradingCutoff || '',
  type: c.type,
  financialCenter: c.financialCenter || '',
  riskCurrency: c.riskCurrency,
  reporting: c.reporting,
  active: c.active,
  comment: c.comment || '',
  attributes: c.attributes.map((a) => ({ ...a })),
});

function validateEdit(v, existing) {
  const e = {};
  if (!existing && !v.code) e.code = 'Choose a currency.';
  const numError = isoNumericError(v.isoNumeric, existing);
  if (numError) e.isoNumeric = numError;
  if (!v.country) e.country = 'Choose the issuing country.';
  if (!v.dayCount) e.dayCount = 'Choose a day count.';
  const minor = isoCurrency(v.code)?.minor;
  if (v.decimals === '' || Number(v.decimals) < 0 || Number(v.decimals) > 4) e.decimals = 'Use 0 to 4 decimals.';
  else if (minor != null && Number(v.decimals) !== minor) e.decimals = `ISO 4217 minor unit for ${v.code} is ${minor}.`;
  if (v.rateDecimals === '' || Number(v.rateDecimals) < 0 || Number(v.rateDecimals) > 8) e.rateDecimals = 'Use 0 to 8 rate decimals.';
  if (!v.refIndex) e.refIndex = 'Choose a reference index.';
  if (v.attributes.some((a) => !a.key.trim() && a.value.trim())) e.attributes = 'Give every attribute a name.';
  if (!v.tenor) e.tenor = 'Choose a tenor.';
  if (!v.timeZone) e.timeZone = 'Choose a time zone.';
  if (!v.type) e.type = 'Choose a currency type.';
  return e;
}

// Shared by the inline Edit box and the inline "create new" box
function CurrencyFieldsForm({ values, change, set, touch, errorFor, isEdit, countryOptions, indexOptions, chooseCurrency }) {
  return (
    <>
      <div className="country-edit">
        {isEdit ? (
          <TextField label="ISO Code" value={values.code} readOnly />
        ) : (
          <SelectField
            label="Currency"
            required
            value={values.code}
            onChange={chooseCurrency}
            onBlur={touch('code')}
            error={errorFor('code')}
            options={ISO_CURRENCIES.filter((c) => !currenciesStore.isCodeTaken(c.code)).map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }))}
            placeholder="Select an ISO 4217 currency"
          />
        )}
        <TextField
          label="ISO Numeric Code"
          required
          inputMode="numeric"
          value={values.isoNumeric}
          onChange={change('isoNumeric', (v) => v.replace(/\D/g, '').slice(0, 3))}
          onBlur={touch('isoNumeric')}
          error={errorFor('isoNumeric')}
        />
        <SelectField label="Country" required value={values.country} onChange={change('country')} onBlur={touch('country')} error={errorFor('country')} options={countryOptions} placeholder="Select the issuing country" />
        <SelectField label="Spot Days" required value={values.spotDays} onChange={change('spotDays')} options={[0, 1, 2, 3].map((d) => ({ value: String(d), label: spotLabel(d) }))} />
        <SelectField label="Rounding" required value={values.rounding} onChange={change('rounding')} options={ROUNDING} />
        <SelectField label="Day Count" required value={values.dayCount} onChange={change('dayCount')} onBlur={touch('dayCount')} error={errorFor('dayCount')} options={DAY_COUNTS} placeholder="Select a day count" />
        <LookupField label="Holiday" lookup="holiday" value={values.holiday} onChange={set('holiday')} placeholder="Select Holiday Calendar" />
        <TextField label="External System Code" value={values.externalCode} onChange={change('externalCode')} placeholder="e.g. T24-USD" />
        <TextField label="Decimals" required type="number" min="0" max="4" value={values.decimals} onChange={change('decimals')} onBlur={touch('decimals')} error={errorFor('decimals')} />
        <TextField label="Rate Decimals" required type="number" min="0" max="8" value={values.rateDecimals} onChange={change('rateDecimals')} onBlur={touch('rateDecimals')} error={errorFor('rateDecimals')} />
        <SelectField label="Ref. Index" required value={values.refIndex} onChange={change('refIndex')} onBlur={touch('refIndex')} error={errorFor('refIndex')} options={indexOptions} placeholder="Select an index" />
        <SelectField label="Tenor" required value={values.tenor} onChange={change('tenor')} onBlur={touch('tenor')} error={errorFor('tenor')} options={TENORS} />
        <SelectField
          label="Time Zone"
          required
          value={values.timeZone}
          onChange={change('timeZone')}
          onBlur={touch('timeZone')}
          error={errorFor('timeZone')}
          options={TIME_ZONES.map((t) => ({ value: t.id, label: `${t.label} — ${t.city}` }))}
          placeholder="Select a time zone"
        />
        <TextField label="Settlement Cut-off" type="time" value={values.settlementCutoff} onChange={change('settlementCutoff')} hint="Optional" />
        <TextField label="Trading Cut-off" type="time" value={values.tradingCutoff} onChange={change('tradingCutoff')} hint="Optional" />
        <SelectField label="Currency Type" required value={values.type} onChange={change('type')} onBlur={touch('type')} error={errorFor('type')} options={CURRENCY_TYPES} placeholder="Major, Minor or Exotic" />
        <TextField label="Financial Center" value={values.financialCenter} onChange={change('financialCenter')} placeholder="e.g. New York" />
        <div className="form-section__full toggle-row">
          <ToggleField label="Risk currency" checked={values.riskCurrency} onChange={set('riskCurrency')} />
          <ToggleField label="Reporting currency" checked={values.reporting} onChange={set('reporting')} />
          <ToggleField label="Active" checked={values.active} onChange={set('active')} />
        </div>
      </div>
      <div className="country-edit-extra">
        <TextAreaField label="Comment" rows={3} value={values.comment} onChange={change('comment')} placeholder="Anything other users should know" />
      </div>
      <div className="country-edit-extra">
        <h3>Additional information</h3>
        <KeyValueEditor rows={values.attributes} onChange={set('attributes')} keyPlaceholder="e.g. Peg" valuePlaceholder="e.g. USD 1:1" />
        {errorFor('attributes') && <p className="field__error">{errorFor('attributes')}</p>}
      </div>
    </>
  );
}

function CurrencyDetailsV1() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const currencies = useCurrencies();
  const countries = useCountries();
  const [q, setQ] = useState('');
  const { dialogs, askDeactivate, askDelete } = useCurrencyActions({ includeView: false, allowDelete: false, onDeleted: () => navigate(CURRENCY_BASE) });
  const ccy = currencies.find((c) => c.id === id);

  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [values, setValues] = useState(() => (ccy ? editValues(ccy) : null));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    setEditing(false);
    setCreating(false);
  }, [id]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return currencies.filter((c) => !s || `${c.code} ${c.name}`.toLowerCase().includes(s));
  }, [currencies, q]);

  if (!ccy) {
    return (
      <div className="ccy-page">
        <PageHeader backTo={CURRENCY_BASE} title="Currency" />
        <Panel>
          <EmptyState icon={SearchX} title="Currency not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const pendingApproval = ccy.status === 'Pending approval';
  const country = countries.find((c) => c.iso2 === ccy.country);
  const offset = tzOffset(ccy.timeZone);

  const cutoff = (time) =>
    time ? (
      <span className="cutoff">
        {time}
        <small>{offset}</small>
      </span>
    ) : (
      '—'
    );

  const errors = validateEdit(values, ccy);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f) => (v) => setValues((s) => ({ ...s, [f]: v }));
  const change = (f, transform) => (e) => set(f)(transform ? transform(e.target.value) : e.target.value);
  const touch = (f) => () => setTouched((t) => ({ ...t, [f]: true }));

  // Choosing an ISO currency (create mode only) fills its code, name, numeric code and minor unit,
  // and suggests the benchmark, country, time zone and financial centre where they're known.
  const chooseCurrency = (e) => {
    const iso = isoCurrency(e.target.value);
    const country = activeCountries().find((c) => c.currency === iso.code);
    const index = REF_INDICES.find((r) => r.currency === iso.code && !r.ceased);
    setValues((v) => ({
      ...v,
      code: iso.code,
      name: iso.name,
      isoNumeric: iso.numeric,
      decimals: String(iso.minor),
      refIndex: v.refIndex || index?.code || '',
      country: v.country || country?.iso2 || '',
      holiday: v.holiday || activeCalendars().find((h) => h.currency === iso.code)?.code || '',
      timeZone: v.timeZone || country?.timeZone || '',
      financialCenter: v.financialCenter || (country && tzCity(country.timeZone)) || '',
    }));
  };

  const countryOptions = [...activeCountries(), ...(!activeCountries().some((c) => c.iso2 === ccy.country) ? [findCountry(ccy.country)] : [])]
    .filter(Boolean)
    .map((c) => ({ value: c.iso2, label: `${c.iso2} — ${c.name}` }));
  const indexOptions = REF_INDICES.map((r) => ({ value: r.code, label: r.ceased ? `${r.code} (ceased)` : r.code }));

  const startEdit = () => {
    setValues(editValues(ccy));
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
      isoNumeric: values.isoNumeric.trim(),
      spotDays: Number(values.spotDays),
      decimals: Number(values.decimals),
      rateDecimals: Number(values.rateDecimals),
      externalCode: values.externalCode.trim(),
      financialCenter: values.financialCenter.trim(),
      comment: values.comment.trim(),
      attributes: values.attributes.filter((a) => a.key.trim()).map((a) => ({ key: a.key.trim(), value: a.value.trim() })),
    };
    if (currenciesStore.diff(ccy, data).length === 0) {
      toast('No changes to submit');
      return setEditing(false);
    }
    currenciesStore.submitEdit(ccy.id, data);
    toast(`Changes to ${ccy.code} submitted for approval`);
    setEditing(false);
  };

  const startCreating = () => setCreating(true);

  // the + shows the very same form as the list's "New" button, in place; Cancel / back return here
  if (creating) return <CurrencyFormPageForm key="new" onCancel={() => setCreating(false)} />;

  return (
    <div className="ccy-page">
      <PageHeader
        backTo={CURRENCY_BASE}
        title={
          <span className="page-header__title-combo">
            Currency
            {!editing && (
              <IconButton label="New currency" variant="ghost" className="page-header__title-add" onClick={startCreating}>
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
                {(ccy.status === 'Active' || pendingApproval) && (
                  <Button block={false} variant="neutral" className="btn--sm" disabled={pendingApproval} title={pendingApproval ? WAITING : undefined} onClick={() => askDeactivate(ccy)}>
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
        <aside className="country-mini" aria-label="Currencies">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search ISO code or name…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((c) => {
              const current = c.id === ccy.id;
              return (
                <li key={c.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(`${CURRENCY_BASE}/${c.id}`)}>
                    <span className="picker__title country-mini__name">
                      <Flag code={currencyFlagCode(c)} size={16} />
                      <span className="country-mini__name-text">{c.code}</span>
                    </span>
                    <span className="picker__subtitle">{c.name}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No currencies match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={ccy.id}>
          <ApprovalBanner
            record={ccy}
            name={ccy.code}
            subject="currency"
            store={currenciesStore}
            editTo
            onEdit={startEdit}
            deactivateNote="Active becomes No and it will be hidden from pick-lists for new deals."
          />

          {!editing && (
            <>
              <RecordHero
                visual={<Flag code={currencyFlagCode(ccy)} size={30} />}
                tag={ccy.code}
                title={ccy.name}
                subtitle={
                  <>
                    <span>{country?.name ?? ccy.country}</span>
                    {ccy.financialCenter && (
                      <>
                        <ChevronRight size={14} />
                        <span>{ccy.financialCenter}</span>
                      </>
                    )}
                  </>
                }
                status={ccy.status}
              />

              <FactCards
                facts={[
                  { label: 'Type', value: ccy.type, icon: BarChart3, tone: 'purple' },
                  { label: 'Spot days', value: spotLabel(ccy.spotDays), icon: CalendarDays, tone: 'blue' },
                  { label: 'Decimals', value: ccy.decimals, icon: Coins, tone: 'green' },
                  { label: 'Last updated', value: formatDateTime(ccy.updatedAt), icon: History, tone: 'amber' },
                ]}
              />
            </>
          )}

          {editing ? (
            <DetailSection title="Edit currency" description="Change what you need, then save.">
              <CurrencyFieldsForm
                values={values}
                change={change}
                set={set}
                touch={touch}
                errorFor={errorFor}
                isEdit
                countryOptions={countryOptions}
                indexOptions={indexOptions}
                chooseCurrency={chooseCurrency}
              />
            </DetailSection>
          ) : (
            <>
              <DetailSection title="Identity" description="The ISO 4217 currency and the country that issues it." fields={identityFields(ccy, country)} />

              <DetailSection
                title="Settlement conventions"
                description="When and how deals settle, and the benchmark used for floating-rate pricing."
                fields={[
                  ['Spot days', spotLabel(ccy.spotDays)],
                  ['Day count', ccy.dayCount],
                  ['Rounding', ccy.rounding],
                  ['Reference index', ccy.refIndex],
                  ['Tenor', ccy.tenor],
                  ['Holiday', holidayText(ccy.holiday)],
                ]}
              />

              <DetailSection
                title="Precision"
                description="Decimal places for amounts and rates."
                fields={[
                  ['Decimals', ccy.decimals],
                  ['Rate decimals', ccy.rateDecimals],
                  ['Sample amount', <span key="a" className="num">{`${formatAmount(1234567.8862, ccy.decimals, ccy.rounding)} ${ccy.code}`}</span>],
                  ['Sample rate', <span key="r" className="num">{formatAmount(1.2345678, ccy.rateDecimals)}</span>],
                ]}
              />

              <DetailSection
                title="Trading hours"
                description="Deals booked after cut-off are flagged."
                fields={[
                  ['Time zone', offset],
                  ['Financial center', ccy.financialCenter || '—'],
                  ['Settlement cut-off', cutoff(ccy.settlementCutoff)],
                  ['Trading cut-off', cutoff(ccy.tradingCutoff)],
                ]}
              />

              <DetailSection
                title="Classification"
                description="Grouping, reporting and risk, with notes and the external system code."
                fields={[
                  ['Currency type', ccy.type],
                  ['Active', <YesNo key="a" value={ccy.active} />],
                  ['Reporting currency', <YesNo key="p" value={ccy.reporting} />],
                  ['Risk currency', <YesNo key="r" value={ccy.riskCurrency} />],
                  ['External system code', ccy.externalCode || '—'],
                  ['Comment', ccy.comment || '—', { wide: true }],
                ]}
              />

              <DetailSection title="Additional information" description="Extra facts recorded for this currency.">
                <AttributeGrid items={ccy.attributes.map((a) => ({ label: a.key, value: a.value }))} empty="No attributes recorded." />
              </DetailSection>

              <DetailSection title="Linked reference data" description="The records this currency points to. Open one to see or change it.">
                <LinkTiles>
                  <LinkTile
                    to={country ? `/static-data/countries/country-configuration/${country.id}` : '/static-data/countries/country-configuration'}
                    icon={<Globe size={18} />}
                    label="Country"
                    title={country ? `${country.iso2} · ${country.name}` : ccy.country}
                    meta={country?.attributes.find((a) => a.key === 'Region')?.value}
                  />
                </LinkTiles>
              </DetailSection>
            </>
          )}

          {!editing && (
            <>

              <RecordActivity items={toTimelineItems(ccy.activity, formatDateTime)} />

              <section className="country-danger">
                <div>
                  <b>Recycle this currency</b>
                  <small>Recycles the currency. This can’t be undone.</small>
                </div>
                <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => askDelete(ccy)}>
                  <Trash2 size={14} />
                  Recycle currency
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

// Version 1 shows the master/detail view (mini list + inline edit); the other versions keep the original layout
export default function CurrencyDetailsPage() {
  return useAppVersion() === 'v1' ? <CurrencyDetailsV1 /> : <CurrencyDetailsLegacy />;
}
