import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftRight, CalendarClock, Coins, Hash, History, MoreHorizontal, Pencil, Plus, Power, Repeat, SearchX, Trash2 } from 'lucide-react';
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
import RecordHero from '../components/RecordHero.jsx';
import SectionNav from '../components/SectionNav.jsx';
import RecordNav from '../components/RecordNav.jsx';
import RecordPicker from '../components/RecordPicker.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import LinkTile, { LinkTiles } from '../components/LinkTile.jsx';
import FactCards from '../components/FactCard.jsx';
import { PairLabel } from '../components/PairsTable.jsx';
import { useToast } from '../components/Toast.jsx';
import AttributeGrid from '../components/AttributeGrid.jsx';
import { activeCurrencies, findCurrency, useCurrencies } from '../data/currencies.js';
import { RATE_TYPES, pairLabel, pairsStore, sampleRate, usePairs } from '../data/currencyPairs.js';
import usePairActions, { PAIRS_BASE } from '../hooks/usePairActions.jsx';
import { CURRENCY_BASE } from '../hooks/useCurrencyActions.jsx';
import { useAppVersion } from '../state/appVersion.js';
import { formatDateTime, formatDay } from '../utils/format.js';
import './CurrencyPages.css';
import { PairForm } from './PairFormPage.jsx';
import './CountryPages.css';

const WAITING = 'A change is waiting for approval';

function PairDetailsLegacy() {
  const { id } = useParams();
  const navigate = useNavigate();
  const pairs = usePairs();
  useCurrencies();
  const [pickerOpen, setPickerOpen] = useState(false);
  const { itemsFor, dialogs } = usePairActions({ includeView: false, onDeleted: () => navigate(PAIRS_BASE) });

  const index = pairs.findIndex((p) => p.id === id);
  const pair = pairs[index];
  const prev = pairs[index - 1];
  const next = pairs[index + 1];
  const goTo = (p) => navigate(`${PAIRS_BASE}/${p.id}`);

  if (!pair) {
    return (
      <div className="ccy-page">
        <PageHeader backTo={PAIRS_BASE} title="Currency Pair" />
        <Panel>
          <EmptyState icon={SearchX} title="Currency pair not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const base = findCurrency(pair.base);
  const quote = findCurrency(pair.quote);

  return (
    <div className="ccy-page">
      <PageHeader
        backTo={PAIRS_BASE}
        title="Currency Pair"
        subtitle={
          <RecordNav label="All currency pairs" index={index} total={pairs.length} onOpenList={() => setPickerOpen(true)} onPrev={prev && (() => goTo(prev))} onNext={next && (() => goTo(next))} />
        }
        actions={<Menu label={`Actions for ${pairLabel(pair)}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={itemsFor(pair)} />}
      />

      <ApprovalBanner record={pair} name={pairLabel(pair)} subject="currency pair" store={pairsStore} editTo onEdit={() => navigate(`${PAIRS_BASE}/${pair.id}/edit`)} />

      <div className="detail-body" key={pair.id}>
        <RecordHero
          visual={<ArrowLeftRight size={22} strokeWidth={1.7} />}
          title={<PairLabel pair={pair} size={24} />}
          subtitle={`1 ${base?.name ?? pair.base} priced in ${quote?.name ?? pair.quote}`}
          status={pair.status}
          watermark={Repeat}
          highlights={[
            { icon: CalendarClock, text: `Spot T+${pair.spotDays}` },
            { icon: Hash, text: `${pair.rateType} · Basis point ${pair.basisPoint}` },
          ]}
        />

        <SectionNav />

        <div className="detail-cols">
          <div className="detail-cols__main">
            <DetailSection
              title="Quoting"
              description="How this currency pair is quoted and settled."
              fields={[
                ['Spot days', `T+${pair.spotDays}`],
                ['Point value', pair.pointValue],
                ['Rate type', pair.rateType],
                ['Basis point', pair.basisPoint],
                ['Sample rate', <span key="r" className="num">{`1 ${pair.base} = ${sampleRate(pair).toFixed(4)} ${pair.quote}`}</span>, { wide: true }],
              ]}
            />
            <DetailSection
              title="Tolerances"
              description="Limits applied when a deal is booked against this currency pair."
              fields={[
                ['Rate reduction tolerance (%)', pair.rateReductionTolerance],
                ['Rate increase tolerance (%)', pair.rateIncreaseTolerance],
                ['Amount tolerance round-up', pair.amountToleranceRoundUp],
                ['Amount tolerance round-down', pair.amountToleranceRoundDown],
              ]}
            />
            <DetailSection title="Validity" fields={[['Effective date', pair.effectiveDate ? formatDay(pair.effectiveDate) : '—']]} />

            <DetailSection title="Additional information" description="Extra facts recorded for this currency pair.">
              <AttributeGrid items={pair.attributes.map((a) => ({ label: a.key, value: a.value }))} empty="No attributes recorded." />
            </DetailSection>

            <DetailSection title="Linked records" description="The two currencies that make up this currency pair.">
              <LinkTiles>
                {[base, quote].map(
                  (c, i) =>
                    c && (
                      <LinkTile key={c.code} to={`${CURRENCY_BASE}/${c.id}`} icon={<Coins size={18} />} label={i === 0 ? 'Base currency' : 'Quote currency'} title={`${c.code} · ${c.name}`} meta={c.dayCount} />
                    )
                )}
              </LinkTiles>
            </DetailSection>
          </div>

          <div className="detail-cols__side">
            <RecordActivity items={toTimelineItems(pair.activity, formatDateTime)} />
          </div>
        </div>
      </div>

      <RecordPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Currency Pairs"
        currentId={pair.id}
        searchPlaceholder="Search currency pair, e.g. EUR/USD…"
        statuses={['Active', 'Inactive', 'Pending approval', 'Rejected']}
        items={pairs.map((p) => ({
          id: p.id,
          title: <PairLabel pair={p} />,
          subtitle: `T+${p.spotDays} · ${p.rateType}`,
          meta: `Point value ${p.pointValue}`,
          status: p.status,
          search: `${p.base}/${p.quote} ${p.base}${p.quote}`,
        }))}
        onSelect={(selectedId) => {
          setPickerOpen(false);
          navigate(`${PAIRS_BASE}/${selectedId}`);
        }}
      />

      {dialogs}
    </div>
  );
}

/* ---------- Version 1: master/detail view, same pattern as Account and Country ---------- */

const editValues = (p) => ({
  base: p.base,
  quote: p.quote,
  spotDays: String(p.spotDays),
  pointValue: String(p.pointValue),
  rateType: p.rateType,
  basisPoint: String(p.basisPoint),
  rateReductionTolerance: String(p.rateReductionTolerance),
  rateIncreaseTolerance: String(p.rateIncreaseTolerance),
  amountToleranceRoundUp: String(p.amountToleranceRoundUp),
  amountToleranceRoundDown: String(p.amountToleranceRoundDown),
  effectiveDate: p.effectiveDate ?? '',
  attributes: p.attributes.map((a) => ({ ...a })),
});

function validateEdit(v, existing) {
  const e = {};
  if (!existing) {
    if (!v.base) e.base = 'Choose the base currency.';
    if (!v.quote) e.quote = 'Choose the quote currency.';
    else if (v.quote === v.base) e.quote = 'Base and quote must be different currencies.';
    else {
      const same = v.base && v.quote ? pairsStore.findDirection(v.base, v.quote) : null;
      if (same) e.quote = `${same.base}/${same.quote} already exists.`;
    }
  }
  if (v.spotDays === '' || Number(v.spotDays) < 0) e.spotDays = 'Enter the spot days, e.g. 2.';
  if (!v.pointValue || Number(v.pointValue) <= 0) e.pointValue = 'Enter the point value.';
  if (!v.rateType) e.rateType = 'Choose a rate type.';
  if (v.basisPoint === '') e.basisPoint = 'Enter the basis point.';
  if (v.rateReductionTolerance === '') e.rateReductionTolerance = 'Enter the rate reduction tolerance.';
  if (v.rateIncreaseTolerance === '') e.rateIncreaseTolerance = 'Enter the rate increase tolerance.';
  if (v.amountToleranceRoundUp === '') e.amountToleranceRoundUp = 'Enter the round-up tolerance.';
  if (v.amountToleranceRoundDown === '') e.amountToleranceRoundDown = 'Enter the round-down tolerance.';
  if (v.attributes.some((a) => !a.key.trim() && a.value.trim())) e.attributes = 'Give every attribute a name.';
  return e;
}

// Shared by the inline Edit box and the inline "create new" box
function PairFieldsForm({ values, set, change, touch, errorFor, isEdit, base, quote, currencyOptions }) {
  return (
    <>
      <div className="country-edit">
        <div className="form-section__full pair-pick">
          {isEdit ? (
            <TextField label="Base currency" value={`${values.base}${base ? ` — ${base.name}` : ''}`} readOnly />
          ) : (
            <SelectField label="Base currency" required value={values.base} onChange={change('base')} onBlur={touch('base')} error={errorFor('base')} options={currencyOptions} placeholder="Select a currency" />
          )}
          {!isEdit && (
            <button
              type="button"
              className="pair-pick__swap"
              aria-label="Swap base and quote"
              title="Swap base and quote"
              onClick={() => {
                const b = values.base;
                const q = values.quote;
                set('base')(q);
                set('quote')(b);
              }}
            >
              <ArrowLeftRight size={16} />
            </button>
          )}
          {isEdit ? (
            <TextField label="Quote currency" value={`${values.quote}${quote ? ` — ${quote.name}` : ''}`} readOnly />
          ) : (
            <SelectField label="Quote currency" required value={values.quote} onChange={change('quote')} onBlur={touch('quote')} error={errorFor('quote')} options={currencyOptions} placeholder="Select a currency" />
          )}
        </div>
        <TextField label="Spot days" required type="number" min="0" value={values.spotDays} onChange={change('spotDays')} onBlur={touch('spotDays')} error={errorFor('spotDays')} />
        <TextField label="Point value" required type="number" step="any" min="0" value={values.pointValue} onChange={change('pointValue')} onBlur={touch('pointValue')} error={errorFor('pointValue')} />
        <SelectField label="Rate type" required value={values.rateType} onChange={change('rateType')} onBlur={touch('rateType')} error={errorFor('rateType')} options={RATE_TYPES.map((r) => ({ value: r, label: r }))} />
        <TextField label="Basis point" required type="number" step="any" value={values.basisPoint} onChange={change('basisPoint')} onBlur={touch('basisPoint')} error={errorFor('basisPoint')} />
        <TextField
          label="Rate reduction tolerance (%)"
          required
          type="number"
          step="any"
          value={values.rateReductionTolerance}
          onChange={change('rateReductionTolerance')}
          onBlur={touch('rateReductionTolerance')}
          error={errorFor('rateReductionTolerance')}
        />
        <TextField
          label="Rate increase tolerance (%)"
          required
          type="number"
          step="any"
          value={values.rateIncreaseTolerance}
          onChange={change('rateIncreaseTolerance')}
          onBlur={touch('rateIncreaseTolerance')}
          error={errorFor('rateIncreaseTolerance')}
        />
        <TextField
          label="Amount tolerance round-up"
          required
          type="number"
          step="any"
          min="0"
          value={values.amountToleranceRoundUp}
          onChange={change('amountToleranceRoundUp')}
          onBlur={touch('amountToleranceRoundUp')}
          error={errorFor('amountToleranceRoundUp')}
        />
        <TextField
          label="Amount tolerance round-down"
          required
          type="number"
          step="any"
          min="0"
          value={values.amountToleranceRoundDown}
          onChange={change('amountToleranceRoundDown')}
          onBlur={touch('amountToleranceRoundDown')}
          error={errorFor('amountToleranceRoundDown')}
        />
        <TextField label="Effective date" type="date" value={values.effectiveDate} onChange={change('effectiveDate')} hint="Optional" />
      </div>
      <div className="country-edit-extra">
        <h3>Additional information</h3>
        <KeyValueEditor rows={values.attributes} onChange={set('attributes')} keyPlaceholder="e.g. Source" valuePlaceholder="e.g. Reuters" />
        {errorFor('attributes') && <p className="field__error">{errorFor('attributes')}</p>}
      </div>
    </>
  );
}

function PairDetailsV1() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const pairs = usePairs();
  useCurrencies();
  const [q, setQ] = useState('');
  const { dialogs, askDeactivate, askDelete } = usePairActions({ includeView: false, allowDelete: false, onDeleted: () => navigate(PAIRS_BASE) });
  const pair = pairs.find((p) => p.id === id);

  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [values, setValues] = useState(() => (pair ? editValues(pair) : null));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    setEditing(false);
    setCreating(false);
  }, [id]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return pairs.filter((p) => !s || `${p.base}/${p.quote}`.toLowerCase().includes(s));
  }, [pairs, q]);

  if (!pair) {
    return (
      <div className="ccy-page">
        <PageHeader backTo={PAIRS_BASE} title="Currency Pair" />
        <Panel>
          <EmptyState icon={SearchX} title="Currency pair not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const pendingApproval = pair.status === 'Pending approval';
  const base = findCurrency(pair.base);
  const quote = findCurrency(pair.quote);

  const errors = validateEdit(values, pair);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f) => (v) => setValues((s) => ({ ...s, [f]: v }));
  const change = (f) => (e) => set(f)(e.target.value);
  const touch = (f) => () => setTouched((t) => ({ ...t, [f]: true }));
  const currencyOptions = activeCurrencies().map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }));

  const startEdit = () => {
    setValues(editValues(pair));
    setTouched({});
    setSubmitted(false);
    setEditing(true);
  };
  const cancelEdit = () => setEditing(false);
  const saveEdit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    const data = {
      spotDays: Number(values.spotDays),
      pointValue: Number(values.pointValue),
      rateType: values.rateType,
      basisPoint: Number(values.basisPoint),
      rateReductionTolerance: Number(values.rateReductionTolerance),
      rateIncreaseTolerance: Number(values.rateIncreaseTolerance),
      amountToleranceRoundUp: Number(values.amountToleranceRoundUp),
      amountToleranceRoundDown: Number(values.amountToleranceRoundDown),
      effectiveDate: values.effectiveDate,
      attributes: values.attributes.filter((a) => a.key.trim()).map((a) => ({ key: a.key.trim(), value: a.value.trim() })),
    };
    if (pairsStore.diff(pair, data).length === 0) {
      toast('No changes to submit');
      return setEditing(false);
    }
    pairsStore.submitEdit(pair.id, data);
    toast(`Changes to ${pairLabel(pair)} submitted for approval`);
    setEditing(false);
  };

  const startCreating = () => setCreating(true);

  // the + shows the very same form as the list's "New" button, in place; Cancel / back return here
  if (creating) return <PairForm key="new" onCancel={() => setCreating(false)} />;

  return (
    <div className="ccy-page">
      <PageHeader
        backTo={PAIRS_BASE}
        title={
          <span className="page-header__title-combo">
            Currency Pair
            {!editing && (
              <IconButton label="New currency pair" variant="ghost" className="page-header__title-add" onClick={startCreating}>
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
                {(pair.status === 'Active' || pendingApproval) && (
                  <Button block={false} variant="neutral" className="btn--sm" disabled={pendingApproval} title={pendingApproval ? WAITING : undefined} onClick={() => askDeactivate(pair)}>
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
        <aside className="country-mini" aria-label="Currency pairs">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search currency pair, e.g. EUR/USD…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((p) => {
              const current = p.id === pair.id;
              return (
                <li key={p.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(`${PAIRS_BASE}/${p.id}`)}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{pairLabel(p)}</span>
                    </span>
                    <span className="picker__subtitle">{`T+${p.spotDays}`}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No currency pairs match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={pair.id}>
          <ApprovalBanner record={pair} name={pairLabel(pair)} subject="currency pair" store={pairsStore} editTo onEdit={startEdit} />

          {!editing && (
            <>
              <RecordHero
                visual={<ArrowLeftRight size={22} strokeWidth={1.7} />}
                title={<PairLabel pair={pair} size={24} />}
                subtitle={`1 ${base?.name ?? pair.base} priced in ${quote?.name ?? pair.quote}`}
                status={pair.status}
              />

              <FactCards
                facts={[
                  { label: 'Spot days', value: `T+${pair.spotDays}`, icon: CalendarClock, tone: 'blue' },
                  { label: 'Rate type', value: pair.rateType, icon: Hash, tone: 'purple' },
                  { label: 'Point value', value: pair.pointValue, icon: ArrowLeftRight, tone: 'green' },
                  { label: 'Last updated', value: formatDateTime(pair.updatedAt), icon: History, tone: 'amber' },
                ]}
              />
            </>
          )}

          {editing ? (
            <DetailSection title="Edit currency pair" description="Change what you need, then save.">
              <PairFieldsForm values={values} set={set} change={change} touch={touch} errorFor={errorFor} isEdit base={base} quote={quote} currencyOptions={currencyOptions} />
            </DetailSection>
          ) : (
            <>
              <DetailSection
                title="Quoting"
                description="How this currency pair is quoted and settled."
                fields={[
                  ['Spot days', `T+${pair.spotDays}`],
                  ['Point value', pair.pointValue],
                  ['Rate type', pair.rateType],
                  ['Basis point', pair.basisPoint],
                  ['Sample rate', <span key="r" className="num">{`1 ${pair.base} = ${sampleRate(pair).toFixed(4)} ${pair.quote}`}</span>, { wide: true }],
                ]}
              />
              <DetailSection
                title="Tolerances"
                description="Limits applied when a deal is booked against this currency pair."
                fields={[
                  ['Rate reduction tolerance (%)', pair.rateReductionTolerance],
                  ['Rate increase tolerance (%)', pair.rateIncreaseTolerance],
                  ['Amount tolerance round-up', pair.amountToleranceRoundUp],
                  ['Amount tolerance round-down', pair.amountToleranceRoundDown],
                ]}
              />
              <DetailSection title="Validity" fields={[['Effective date', pair.effectiveDate ? formatDay(pair.effectiveDate) : '—']]} />

              <DetailSection title="Additional information" description="Extra facts recorded for this currency pair.">
                <AttributeGrid items={pair.attributes.map((a) => ({ label: a.key, value: a.value }))} empty="No attributes recorded." />
              </DetailSection>

              <DetailSection title="Linked records" description="The two currencies that make up this currency pair.">
                <LinkTiles>
                  {[base, quote].map(
                    (c, i) =>
                      c && (
                        <LinkTile key={c.code} to={`${CURRENCY_BASE}/${c.id}`} icon={<Coins size={18} />} label={i === 0 ? 'Base currency' : 'Quote currency'} title={`${c.code} · ${c.name}`} meta={c.dayCount} />
                      )
                  )}
                </LinkTiles>
              </DetailSection>
            </>
          )}

          {!editing && (
            <>
              <RecordActivity items={toTimelineItems(pair.activity, formatDateTime)} />

              <section className="country-danger">
                <div>
                  <b>Recycle this currency pair</b>
                  <small>Recycles the currency pair. This can’t be undone.</small>
                </div>
                <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => askDelete(pair)}>
                  <Trash2 size={14} />
                  Recycle currency pair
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
export default function PairDetailsPage() {
  return useAppVersion() === 'v1' ? <PairDetailsV1 /> : <PairDetailsLegacy />;
}
