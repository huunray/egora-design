import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Repeat, Search, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import Badge from '../components/Badge.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Callout from '../components/Callout.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { FormSections, StepButtons, isLastStep, stepHead } from '../components/SetupLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import WorkflowDecision from '../components/WorkflowDecision.jsx';
import DealProductPicker from '../components/DealProductPicker.jsx';
import DealReview from '../components/DealReview.jsx';
import { DealArea, DealRecords } from '../components/DealSections.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { DEALS_BASE, IN_WORKFLOW, dealPath, findProduct, formFor, queuesFor, slugToRef } from '../config/dealProducts.js';
import { DEAL_AREAS } from '../config/dealAreas.js';
import {
  LIMITED_FIELDS,
  amendBlock,
  areaOf,
  blankValues,
  dealChanges,
  dealFigures,
  dealPathLabel,
  dealProgress,
  cashflowAccountFilter,
  dealsStore,
  editBlock,
  lastDecision,
  lockedFields,
  nextDealRef,
  nextQueueOf,
  useDeals,
  validateDeal,
} from '../data/deals.js';
import { CURRENT_USER } from '../data/mockData.js';
import { accountsStore } from '../data/accounts.js';
import { CUSTODIANS, DELIVERY_TYPES, DEALING_METHODS } from '../config/dealAreas.js';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { newDealPath } from '../hooks/useDealActions.jsx';
import { formatDateTime, todayIso } from '../utils/format.js';
import { FAMILY_TABS, cptyCode, cptySecuritiesSsi, cptySsis, familyOf, findInstrument, fxMarket, isCustomer, ourSsis } from '../config/dealFamilies.js';
import { requiredKeys } from '../config/dealFamilyFields.js';
import { AMENDABLE, addBusinessDays, errorTab, familyFigures, familyMessages, familyCharges, fmt, fxWarnings, rollDate } from '../data/dealMath.js';
import { FamilyTab } from '../components/DealFamilyTabs.jsx';
import { DealSavedModal, PriceCheckModal, SaveWarningsModal } from '../components/DealFamilyDialogs.jsx';
import './DealPages.css';

/*
 * New Deal (/operation/my-deals/new?product=…&template=… or ?duplicate=REF), Edit / Amend Deal (…/:ref/edit[?amend=1])
 * and the approver's review (/workflow/deals/:ref): the same page. In a review everything is read-only,
 * and the footer becomes the approver's Cancel / Pend / Reject / Approve bar.
 */
export default function DealFormPage({ mode = 'create' }) {
  const { ref } = useParams();
  const [params] = useSearchParams();
  return <DealForm key={`${mode}|${ref ?? ''}|${params.toString()}`} mode={mode} slug={ref} params={params} />;
}

const CLOSE_TONE = { Submitted: 'info', Pending: 'warning', Rejected: 'danger' };

function DealForm({ mode, slug, params }) {
  const navigate = useNavigate();
  const toast = useToast();
  const success = useSuccess();
  const deals = useDeals();
  const { wide, toggle } = useWideLayout({ showInV2: true });

  const review = mode === 'review';
  const amend = mode === 'edit' && params.get('amend') === '1';
  const ref = slug ? slugToRef(slug) : null;
  const deal = ref ? deals.find((d) => d.ref === ref) : null;
  const dupRef = params.get('duplicate');
  const source = mode === 'create' && dupRef ? dealsStore.get(slugToRef(dupRef)) : null;

  const productId = deal?.productId ?? source?.productId ?? (findProduct(params.get('product')) ? params.get('product') : '');
  const subProductId = deal?.subProductId ?? source?.subProductId ?? params.get('template') ?? '';

  // the values the page opened with
  // a duplicate copies the terms; its reference, documents and history are not copied and its dates start fresh
  const fam = familyOf(productId);
  const isFam = fam !== 'legacy';
  const initial = useRef(null);
  if (initial.current === null) {
    if (deal) initial.current = { ...deal.values, ...(amend && isFam ? { amendReason: '', amendComment: '' } : {}) };
    else if (source && isFam) {
      const fresh = blankValues(productId, subProductId);
      initial.current = { ...source.values, tradeDate: fresh.tradeDate, startDate: fresh.startDate ?? source.values.startDate, settlementDate: fresh.settlementDate ?? source.values.settlementDate, documents: {}, externalDocs: [], amendReason: '', amendComment: '', overrideReason: '', warnings: undefined };
    } else if (source) {
      const fresh = blankValues(productId, subProductId);
      initial.current = { ...source.values, tradeDate: fresh.tradeDate, settlementDate: '', maturityDate: fresh.maturityDate || source.values.maturityDate, documents: {}, externalDocs: [] };
    } else initial.current = productId ? blankValues(productId, subProductId) : {};
  }
  const [values, setValues] = useState(initial.current);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [area, setArea] = useState('terms');
  const [reviewing, setReviewing] = useState(false);
  const [changing, setChanging] = useState(false);
  const [warn, setWarn] = useState(null); // FX: the warnings found at Save
  const [saved, setSaved] = useState(null); // the Deal Saved pop-up
  const [pricing, setPricing] = useState(false); // debt: Price Check

  const limited = mode === 'edit' && !amend && deal?.status === 'Activated';
  const amendOpen = (key) => AMENDABLE[fam]?.includes(key) || key === 'amendReason' || key === 'amendComment';
  const readOnly = (key) => (review ? true : amend && isFam ? !amendOpen(key) : limited ? !LIMITED_FIELDS.includes(key) : false);
  const dirty = !review && JSON.stringify(values) !== JSON.stringify(initial.current);
  const { leave, dialog } = useUnsavedChanges(dirty, { title: 'Discard unsaved changes?', description: 'You have unsaved changes on this page. Discard them and leave?' });
  const saveDraft = useFormDraft(values, setValues);

  const figures = useMemo(() => dealFigures(values), [values]);
  const fig = useMemo(() => (isFam ? familyFigures(values, productId) : {}), [values, productId, isFam]);
  const locked = useMemo(() => lockedFields(productId, subProductId), [productId, subProductId]);

  /* ---------- nothing to show ---------- */

  if (mode === 'create' && !productId) {
    return (
      <div className="deal-page">
        <PageHeader backTo={DEALS_BASE} title="New Deal" />
        <DealProductPicker open onClose={() => navigate(DEALS_BASE)} onPick={(product, template) => navigate(newDealPath({ product, template }), { replace: true })} />
      </div>
    );
  }
  const blocked = mode === 'edit' && deal && (amend ? amendBlock(deal) : editBlock(deal));
  if (mode !== 'create' && (!deal || blocked)) {
    return (
      <div className="deal-page">
        <PageHeader backTo={review ? '/home' : DEALS_BASE} title={ref ?? 'Deal'} />
        <Panel>
          <EmptyState icon={SearchX} title={deal ? blocked : 'Deal not found'} description="Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  /* ---------- the form ---------- */

  const firstQueue = queuesFor(productId)[0];
  const shownRef = deal?.ref ?? nextDealRef(productId);
  const queue = deal ? deal.queue : firstQueue;
  const extra = { dealStatus: deal?.status ?? 'New', dealer: deal?.createdBy ?? CURRENT_USER.name };
  const backTo = review ? '/home' : deal ? dealPath(deal.ref) : DEALS_BASE;

  // what the dealer should know about the deal on this page
  const callouts = [
    source && { tone: 'info', title: `Duplicated from ${source.ref}`, text: 'Its terms were copied. The reference, documents and history were not, and the dates start fresh.' },
    amend && { tone: 'warning', title: isFam ? 'Amend mode' : 'Amending a deal', text: isFam ? `Only the product's amendable fields are open. Saving creates version ${(deal?.version ?? 1) + 1} and sends it to the ${firstQueue} queue; version ${deal?.version ?? 1} stays in history.` : `Every term can be changed. Saving sends it back to the ${firstQueue} queue for approval.` },
    limited && { tone: 'info', title: 'This deal is activated', text: 'Its financial terms are locked. Only Common Reference, Deal Notes and the Cashflow accounts can change; use Amend Deal to change the rest.' },
    deal?.batchRef && { tone: 'info', title: 'Booked before Deal Capture forms existed', text: `It came from batch ${deal.batchRef}, so only its list details were captured.` },
  ].filter(Boolean);

  const allErrors = review ? {} : { ...validateDeal(values, productId), ...(amend && isFam && !values.amendReason ? { amendReason: 'Choose a reason.' } : {}) };
  // only what can be changed here is checked (an Activated deal's limited edit leaves the rest alone)
  const errors = Object.fromEntries(Object.entries(allErrors).filter(([k]) => !readOnly(k.startsWith('doc:') ? 'documents' : k)));
  const errorFor = (k) => ((touched[k] || submitted) && errors[k]) || undefined;
  const set = (k, v) => setValues((s) => ({ ...s, [k]: v }));

  // quick-fill only reaches the area on screen, so a fill completes the other areas here (empty fields only):
  // the security facts, the Auxiliary Service, the Settlement and Charge accounts and the required documents
  useEffect(() => {
    if (mode !== 'create' || isFam) return undefined;
    const plus = (iso, n) => {
      const d = new Date(`${iso}T00:00:00`);
      d.setDate(d.getDate() + n);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const onFill = () =>
      setValues((s) => {
        const or = (k, v) => (s[k] === '' || s[k] == null ? v : s[k]);
        const account = accountsStore.getAll().find(cashflowAccountFilter(s.currency, s.tradingBook))?.id ?? '';
        const today = new Date().toISOString().slice(0, 10);
        const required = formFor(productId).documents.filter((d) => d.required);
        return {
          ...s,
          maturityDate: or('maturityDate', plus(s.settlementDate || today, 91)),
          issueDate: or('issueDate', today),
          bondIssuer: or('bondIssuer', 'Federal Government of Nigeria'),
          issue: or('issue', findProduct(productId)?.name ?? 'Treasury Bill'),
          bookingType: or('bookingType', 'Primary Market'),
          counterpartyReference: or('counterpartyReference', `CP-${String(Date.now()).slice(-6)}`),
          deliveryType: or('deliveryType', DELIVERY_TYPES[0]),
          dealingMethod: or('dealingMethod', DEALING_METHODS[0]),
          custodian: or('custodian', CUSTODIANS[0]),
          custodianCommission: or('custodianCommission', '25,000.00'),
          portfolio: or('portfolio', s.investmentType === 'Held for Trade' ? 'Held for Trade' : s.investmentType === 'Available For Sale' ? 'Available for Sale' : 'Held to Maturity'),
          settlementAccount: or('settlementAccount', account),
          chargeAccount: or('chargeAccount', account),
          documents: { ...Object.fromEntries(required.map((d) => [d.id, `${d.name}.pdf`])), ...s.documents },
          documentMeta: { ...Object.fromEntries(required.map((d, i) => [d.id, { ref: `DOC-${String(Date.now() + i).slice(-6)}`, title: d.name, date: today }])), ...s.documentMeta },
        };
      });
    window.addEventListener('egora:quickfill', onFill);
    return () => window.removeEventListener('egora:quickfill', onFill);
  }, [mode, productId, isFam]);
  const ctx = { values, figures, extra, set, errorFor, readOnly, locked, productId, touch: (k) => setTouched((t) => ({ ...t, [k]: true })) };
  // what changes with a field (deal families): SSIs follow the counterparty and currency, rates follow the pair…
  const MONTHS = { '1W': 0.25, '1M': 1, '2M': 2, '3M': 3, '6M': 6, '9M': 9, '1Y': 12 };
  const famPatch = (k, val, s) => {
    const p = { [k]: val };
    const ccy = k === 'currency' ? val : s.currency;
    const cp = k === 'counterparty' ? val : s.counterparty;
    if (fam === 'mm' && (k === 'currency' || k === 'counterparty')) Object.assign(p, { bankPays: cptySsis(cp, ccy)[0] ?? '', bankReceives: ourSsis(ccy)[0], ...(k === 'counterparty' ? { confirmationMethod: isCustomer(cp) ? 'E-mail' : 'MT320 (SWIFT)' } : {}) });
    if (fam === 'repo' && (k === 'currency' || k === 'counterparty')) Object.assign(p, { cptyCashSsi: cptySsis(cp, ccy)[0] ?? '', ourCashSsi: ourSsis(ccy)[0], cptySecSsi: cptySecuritiesSsi(cp) });
    if (fam === 'fx') {
      const next = { ...s, ...p };
      const [base, quote] = String(next.pair).split('/');
      const sells = next.bankDirection === 'sells';
      const dp = quote === 'NGN' ? 2 : 4;
      if (k === 'pair') {
        const m = fxMarket(val);
        Object.assign(p, { spotRate: fmt(m.spot + (dp === 2 ? 0.5 : 0.0002), dp), forwardPoints: fmt((MONTHS[next.tenor] ?? 0) * m.pointsPerMonth, dp) });
      }
      if (k === 'tenor') p.forwardPoints = fmt((MONTHS[val] ?? 0) * fxMarket(next.pair).pointsPerMonth, dp);
      if (['pair', 'bankDirection'].includes(k)) Object.assign(p, { bankPaysSsi: ourSsis(sells ? base : quote)[0], bankReceivesSsi: ourSsis(sells ? quote : base)[0] });
      if (k === 'counterparty') Object.assign(p, { confirmationMethod: isCustomer(cp) ? 'E-mail / portal (customer)' : 'MT300 (SWIFT)', ...(isCustomer(cp) && !s.purpose ? { purpose: 'Import: goods', regulatoryRef: 'FORM-M/2026/004512', customerAccount: `1002003004: ${cptyCode(cp)} ${quote}` } : {}) });
    }
    if (fam === 'debt' && k === 'counterparty') {
      const i = findInstrument(productId, s.instrument);
      p.cptySsi = `SSI-000512: ${cptyCode(cp)} / ${i?.csd ?? 'CSD_LOCAL_01'}`;
    }
    return p;
  };
  const famSet = (k, val) => setValues((s) => ({ ...s, ...famPatch(k, val, s) }));
  const onInstrument = (id) => {
    const i = findInstrument(productId, id);
    if (!i) return;
    setValues((s) => ({ ...s, instrument: id, subProduct: id, quoteBy: i.kind === 'bond' ? 'price' : 'discount', quote: fmt(i.kind === 'bond' ? i.price : i.rate, 6), custodian: i.custodian, cptySsi: `SSI-000512: ${cptyCode(s.counterparty)} / ${i.csd}`, settlementDate: i.kind === 'bond' ? addBusinessDays(rollDate(s.tradeDate || todayIso()), 2) : s.tradeDate }));
  };
  const STATUS_VIEW = { Submitted: 'Pending Approval', Pending: 'Pending Approval', Rejected: 'Returned', Activated: 'Live', Matured: 'Matured', Liquidated: 'Closed', Inactive: 'Cancelled' };
  const famCtx = {
    values,
    fig,
    extra: { ref: shownRef, dealStatus: deal ? (STATUS_VIEW[deal.status] ?? deal.status) : 'New', dealer: extra.dealer },
    set: famSet,
    patch: (p) => setValues((s) => ({ ...s, ...p })),
    errorFor,
    readOnly,
    productId,
    touch: ctx.touch,
    tables: !review && !(amend && isFam) && !limited,
    original: amend && isFam ? deal?.values : null,
    onInstrument,
  };
  const tabs = isFam ? FAMILY_TABS[fam].map((t) => ({ ...t, disabled: t.when ? !t.when(values) : false })) : DEAL_AREAS;
  const steps = tabs.map((a) => ({ id: a.id, off: a.disabled }));
  // the areas as the stacked layout's Form sections panel reads them: a greyed-out one carries why
  const stepAreas = tabs.map((a) => ({ id: a.id, label: a.label, off: a.disabled ? a.off || 'Not available yet' : undefined }));
  const famProgress = () => {
    const out = {};
    let done = 0;
    let total = 0;
    tabs.forEach((t) => {
      if (t.disabled) {
        out[t.id] = { done: 0, total: 0 };
        return;
      }
      const keys = requiredKeys(productId, values, fig, t.id);
      let d = keys.filter((k) => !(values[k] === '' || values[k] == null)).length;
      let n = keys.length;
      if (t.id === 'collateral' && !t.disabled) {
        n += 1;
        d += fig.coverage?.covered ? 1 : 0;
      }
      if (t.id === 'messages') {
        const changed = familyMessages(values, fig, productId).filter((m) => m.changed);
        n += changed.length;
        d += changed.filter((m) => m.reason).length;
      }
      out[t.id] = { done: d, total: n };
      done += d;
      total += n;
    });
    out.overall = { done, total };
    return out;
  };
  const progress = isFam ? famProgress() : dealProgress(values, productId, extra);
  const errorCount = Object.keys(errors).length;
  const ready = errorCount === 0;
  const tabOf = (k) => (isFam ? (k === 'amendReason' ? area : errorTab(k)) : areaOf(k));
  const areaHasError = (id) => submitted && Object.keys(errors).some((k) => tabOf(k) === id);

  const submit = (e) => {
    e.preventDefault();
    if (review) return;
    setSubmitted(true);
    const keys = Object.keys(errors);
    if (keys.length) {
      const firstArea = tabs.find((a) => keys.some((k) => tabOf(k) === a.id))?.id ?? 'terms';
      setArea(firstArea);
      setTimeout(() => document.querySelector('.deal-form .field--error, .deal-form .field__error')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
      return;
    }
    if (mode === 'edit' && dealChanges(deal.values, values, productId).filter((c) => !/Reason|Comment/.test(c.field)).length === 0) return toast('No changes to save');
    // deal families: one Save sends the deal to approval (no review page); FX warnings need a reason first
    if (isFam) {
      if (fam === 'fx' && mode === 'create') {
        const w = fxWarnings(values, fig, productId);
        if (w.length) return setWarn(w);
      }
      return famSave();
    }
    // the review page replaces the form in place (create, edit and amend)
    setReviewing(true);
    window.scrollTo({ top: 0 });
  };

  const famSave = (more = {}) => {
    if (mode === 'edit') return saveEdit(more);
    const created = dealsStore.create({ productId, subProductId, values: { ...values, ...more } });
    initial.current = values;
    setWarn(null);
    setSaved(created);
    return undefined;
  };

  const saveEdit = (more = {}) => {
    if (!amend && dealChanges(deal.values, values, productId).length === 0) return toast('No changes to save');
    const resubmit = amend || deal.status === 'Rejected';
    dealsStore.save(deal.ref, { ...values, ...more }, { amend });
    initial.current = values;
    toast(amend && isFam ? `${deal.ref} version ${(deal.version ?? 1) + 1} saved and sent to the ${firstQueue} queue` : resubmit ? `${deal.ref} resubmitted to the ${firstQueue} queue` : `Changes to ${deal.ref} saved`);
    navigate(dealPath(deal.ref));
  };

  const confirmSubmit = () => {
    setReviewing(false);
    if (mode === 'edit') return saveEdit();
    const created = dealsStore.create({ productId, subProductId, values });
    initial.current = values;
    success(`${created.ref} was submitted to the ${firstQueue} queue for approval.`, dealPath(created.ref), { copy: created.ref });
  };

  /* ---------- the approver ---------- */

  const nextQueue = deal ? nextQueueOf(deal) : null;
  const decision = deal && lastDecision(deal);
  const inFlow = deal && IN_WORKFLOW.includes(deal.status) && deal.queue;
  const flowBlock = !inFlow ? 'This deal is not in the workflow.' : deal.status === 'Rejected' ? 'Rejected: waiting for the dealer to edit and resubmit.' : null;
  const decide = (fn, message, to) => {
    fn();
    toast(message);
    navigate(to);
  };

  const areaContent = isFam ? (
    <FamilyTab key={area} tab={area} ctx={famCtx} wide={wide} first={area === tabs[0].id} />
  ) : area === 'records' ? (
    <DealRecords ctx={ctx} deal={deal} withQueueHistory={review} />
  ) : (
    <DealArea area={area} ctx={ctx} wide={wide} />
  );
  // what the approver must see: waived fees, messages changed from the set-up, FX warnings and their reason
  const flags =
    review && isFam
      ? [
          ...familyCharges(values, fig, productId).filter((c) => c.waived).map((c) => `${c.code} waived`),
          ...familyMessages(values, fig, productId).filter((m) => m.changed).map((m) => `${m.message} ${m.send ? 'switched on' : 'switched off'}: ${m.reason || 'no reason'}`),
          ...(values.warnings ?? []).map((w) => `${w.check}: ${w.result}`),
          ...(values.overrideReason ? [`Override reason: ${values.overrideReason}`] : []),
        ]
      : [];

  return (
    <div className={`deal-page${review ? ' deal-page--review' : ''}`}>
      <PageHeader
        backTo={backTo}
        title={
          <span className="deal-title">
            {shownRef}
            {queue && <Badge dot={false}>{queue} Queue</Badge>}
          </span>
        }
        onBack={reviewing ? () => setReviewing(false) : undefined}
        subtitle={reviewing ? `Review before you ${mode === 'edit' ? 'save' : 'submit'} · ${dealPathLabel(productId, subProductId)}` : dealPathLabel(productId, subProductId)}
        actions={
          <div className="deal-actions">
            {!reviewing && toggle}
            {fam === 'debt' && !reviewing && (
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setPricing(true)}>
                <Search size={14} />
                Price Check
              </Button>
            )}
            {mode === 'create' && !reviewing && (
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setChanging(true)}>
                <Repeat size={14} />
                Change product
              </Button>
            )}
            {mode === 'edit' && <StatusPill status={deal.status} />}
          </div>
        }
      />

      {!review && !reviewing && callouts.length > 0 && (
        <div className="deal-callouts">
          {callouts.map((c) => (
            <Callout key={c.title} tone={c.tone} title={c.title}>
              {c.text}
            </Callout>
          ))}
        </div>
      )}

      {review && deal && (
        <Callout tone={CLOSE_TONE[deal.status] ?? 'info'} title={inFlow ? `${deal.status} · ${deal.queue} Queue` : deal.status}>
          {inFlow && deal.status !== 'Rejected' && (nextQueue ? `Approving moves it to the ${nextQueue} queue.` : 'Approving activates the deal and takes it out of the workflow.')}
          {decision && IN_WORKFLOW.includes(deal.status) && deal.status !== 'Submitted' && (
            <>
              {' '}
              {decision.action} by {decision.by} on {formatDateTime(decision.at)}: “{decision.reason}”
            </>
          )}
        </Callout>
      )}

      {flags.length > 0 && (
        <Callout tone="warning" title="Flags for the approver">
          {flags.join(' · ')}
        </Callout>
      )}

      {reviewing ? (
        <DealReview values={values} figures={figures} extra={extra} productId={productId} editing={mode === 'edit'} onBack={() => (setReviewing(false), window.scrollTo({ top: 0 }))} onSubmit={confirmSubmit} />
      ) : (
        <div className={`deal-form${wide ? ' deal-form--wide' : ' deal-form--stacked'}`}>
          {/* the stacked layout shows the Form sections panel (15 Dec 2026); the two-column layout keeps Deal Setup */}
          {!wide ? (
            <FormSections areas={stepAreas} area={area} onArea={setArea} progress={progress} errorAreas={tabs.filter((a) => areaHasError(a.id)).map((a) => a.id)} quietEmpty={isFam} />
          ) : (
          <aside className="deal-setup" aria-label="Deal Setup">
            <h2>Deal Setup</h2>
            <ul>
              {tabs.map((a) => {
                const p = progress[a.id] ?? { done: 0, total: 0 };
                const current = a.id === area;
                return (
                  <li key={a.id}>
                    <button type="button" className={`deal-setup__item${current ? ' is-current' : ''}${a.disabled ? ' is-off' : ''}`} aria-current={current ? 'true' : undefined} aria-disabled={a.disabled || undefined} title={a.disabled ? a.off : undefined} onClick={() => !a.disabled && setArea(a.id)}>
                      <span>{a.label}</span>
                      {(!isFam || p.total > 0) && (
                        <span className={`deal-setup__count${areaHasError(a.id) ? ' is-error' : p.done === p.total ? ' is-done' : ''}`}>
                          {p.done}/{p.total}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="deal-setup__gauge">
              <div className="deal-setup__bar" role="progressbar" aria-valuemin={0} aria-valuemax={progress.overall.total} aria-valuenow={progress.overall.done}>
                <span style={{ width: `${progress.overall.total ? (progress.overall.done / progress.overall.total) * 100 : 100}%` }} />
              </div>
              <small>
                {progress.overall.done} of {progress.overall.total} captured
              </small>
            </div>
          </aside>
          )}
  
          <div className="deal-form__main">
            <FormLayout
              wide={wide}
              head={stepHead(stepAreas, area)}
              onSubmit={submit}
              note={<StepButtons areas={steps} area={area} onArea={setArea} />}
              actions={
                !review && (
                  <FormButtons
                    ready={ready}
                    submitLabel={isFam ? (amend ? 'Save Amendment' : mode === 'edit' ? 'Save Changes' : 'Submit') : mode === 'edit' ? 'Save Changes' : 'Submit'}
                    locked={mode !== 'edit' && !submitted && !isLastStep(steps, area)}
                    onCancel={() => leave(backTo)}
                    onDraft={() => {
                      saveDraft();
                      navigate(backTo);
                    }}
                  />
                )
              }
            >
              {areaContent}
            </FormLayout>
  
            {review && (
              <WorkflowDecision
                subject={deal.ref}
                nextQueue={nextQueue}
                blocked={{
                  approve: flowBlock || (isFam && deal.createdBy === CURRENT_USER.name ? 'You cannot approve your own change. (MMC-009)' : null),
                  reject: flowBlock,
                  pend: flowBlock || (deal.status === 'Pending' ? 'It is already pending in this queue.' : null),
                }}
                onCancel={() => navigate('/home')}
                onApprove={() =>
                  decide(() => dealsStore.approve(deal.ref), nextQueue ? `${deal.ref} moved to the ${nextQueue} queue` : `${deal.ref} activated`, nextQueue ? '/home' : DEALS_BASE)
                }
                onReject={(reason) => decide(() => dealsStore.reject(deal.ref, reason), `${deal.ref} rejected`, '/home')}
                onPend={(reason) => decide(() => dealsStore.pend(deal.ref, reason), `${deal.ref} pended`, '/home')}
              />
            )}
          </div>
        </div>
      )}

      <DealProductPicker
        open={changing}
        current={{ productId, subProductId }}
        onClose={() => setChanging(false)}
        onPick={(product, template) => {
          setChanging(false);
          navigate(newDealPath({ product, template }), { replace: true });
        }}
      />
      <SaveWarningsModal
        open={Boolean(warn)}
        warnings={warn ?? []}
        reason={values.overrideReason ?? ''}
        onReason={(r) => setValues((s) => ({ ...s, overrideReason: r }))}
        onBack={() => setWarn(null)}
        onSave={() => famSave({ warnings: warn })}
      />
      <DealSavedModal
        open={Boolean(saved)}
        deal={saved}
        queue={firstQueue}
        onMaster={() => navigate(dealPath(saved.ref))}
        onNew={() => navigate(`${DEALS_BASE}/new`)}
        onWorkflow={() => navigate(`${dealPath(saved.ref)}?tab=queue`)}
        onClose={() => navigate(dealPath(saved.ref))}
      />
      <PriceCheckModal open={pricing} values={values} fig={fig} onClose={() => setPricing(false)} />
      {dialog}
    </div>
  );
}
