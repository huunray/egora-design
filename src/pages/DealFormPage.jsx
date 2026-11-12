import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Repeat, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import FormButtons, { useFormDraft } from '../components/FormButtons.jsx';
import Badge from '../components/Badge.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Callout from '../components/Callout.jsx';
import FormLayout from '../components/FormLayout.jsx';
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
import { formatDateTime } from '../utils/format.js';
import './DealPages.css';

/*
 * New Deal (/operation/my-deals/new?product=…&template=… or ?duplicate=REF), Edit / Amend Deal (…/:ref/edit[?amend=1])
 * and the approver's review (/workflow/deals/:ref): the same page. In a review everything is read-only except
 * Process Action, and the footer becomes the approver's Cancel / Pend / Reject / Approve bar.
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

  // the values the page opened with (the approver chooses Process Action afresh)
  // a duplicate copies the terms; its reference, documents and history are not copied and its dates start fresh
  const initial = useRef(null);
  if (initial.current === null) {
    if (deal) initial.current = { ...deal.values, ...(review ? { processAction: '' } : {}) };
    else if (source) {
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

  const limited = mode === 'edit' && !amend && deal?.status === 'Activated';
  const readOnly = (key) => (review ? key !== 'processAction' : limited ? !LIMITED_FIELDS.includes(key) : false);
  const dirty = !review && JSON.stringify(values) !== JSON.stringify(initial.current);
  const { leave, dialog } = useUnsavedChanges(dirty, { title: 'Discard unsaved changes?', description: 'You have unsaved changes on this page. Discard them and leave?' });
  const saveDraft = useFormDraft(values, setValues);

  const figures = useMemo(() => dealFigures(values), [values]);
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
    amend && { tone: 'warning', title: 'Amending a deal', text: `Every term can be changed. Saving sends it back to the ${firstQueue} queue for approval.` },
    limited && { tone: 'info', title: 'This deal is activated', text: 'Its financial terms are locked. Only Common Reference, Deal Notes, the Cashflow accounts and Process Action can change; use Amend Deal to change the rest.' },
    deal?.batchRef && { tone: 'info', title: 'Booked before Deal Capture forms existed', text: `It came from batch ${deal.batchRef}, so only its list details were captured.` },
  ].filter(Boolean);

  const allErrors = review ? {} : validateDeal(values, productId);
  // only what can be changed here is checked (an Activated deal's limited edit leaves the rest alone)
  const errors = Object.fromEntries(Object.entries(allErrors).filter(([k]) => !readOnly(k.startsWith('doc:') ? 'documents' : k)));
  const errorFor = (k) => ((touched[k] || submitted) && errors[k]) || undefined;
  const set = (k, v) => setValues((s) => ({ ...s, [k]: v }));

  // quick-fill only reaches the area on screen, so a fill completes the other areas here (empty fields only):
  // the security facts, the Auxiliary Service, the Settlement and Charge accounts and the required documents
  useEffect(() => {
    if (mode !== 'create') return undefined;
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
  }, [mode, productId]);
  const ctx = { values, figures, extra, set, errorFor, readOnly, locked, productId, touch: (k) => setTouched((t) => ({ ...t, [k]: true })) };
  const progress = dealProgress(values, productId, extra);
  const errorCount = Object.keys(errors).length;
  const ready = errorCount === 0;
  const areaHasError = (id) => submitted && Object.keys(errors).some((k) => areaOf(k) === id);

  const submit = (e) => {
    e.preventDefault();
    if (review) return;
    setSubmitted(true);
    const keys = Object.keys(errors);
    if (keys.length) {
      const firstArea = DEAL_AREAS.find((a) => keys.some((k) => areaOf(k) === a.id))?.id ?? 'terms';
      setArea(firstArea);
      setTimeout(() => document.querySelector('.deal-form .field--error, .deal-form .field__error')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
      return;
    }
    if (mode === 'edit' && !amend && dealChanges(deal.values, values).length === 0) return toast('No changes to save');
    // the review page replaces the form in place (create, edit and amend)
    setReviewing(true);
    window.scrollTo({ top: 0 });
  };

  const saveEdit = () => {
    if (!amend && dealChanges(deal.values, values).length === 0) return toast('No changes to save');
    const resubmit = amend || deal.status === 'Rejected';
    dealsStore.save(deal.ref, values, { amend });
    initial.current = values;
    toast(resubmit ? `${deal.ref} resubmitted to the ${firstQueue} queue` : `Changes to ${deal.ref} saved`);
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

  const areaContent = area === 'records' ? <DealRecords ctx={ctx} deal={deal} withQueueHistory={review} /> : <DealArea area={area} ctx={ctx} wide={wide} />;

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

      {reviewing ? (
        <DealReview values={values} figures={figures} extra={extra} productId={productId} editing={mode === 'edit'} onBack={() => (setReviewing(false), window.scrollTo({ top: 0 }))} onSubmit={confirmSubmit} />
      ) : (
        <div className={`deal-form${wide ? ' deal-form--wide' : ''}`}>
          <aside className="deal-setup" aria-label="Deal Setup">
            <h2>Deal Setup</h2>
            <ul>
              {DEAL_AREAS.map((a) => {
                const p = progress[a.id];
                const current = a.id === area;
                return (
                  <li key={a.id}>
                    <button type="button" className={`deal-setup__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => setArea(a.id)}>
                      <span>{a.label}</span>
                      <span className={`deal-setup__count${areaHasError(a.id) ? ' is-error' : p.done === p.total ? ' is-done' : ''}`}>
                        {p.done}/{p.total}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="deal-setup__gauge">
              <div className="deal-setup__bar" role="progressbar" aria-valuemin={0} aria-valuemax={progress.overall.total} aria-valuenow={progress.overall.done}>
                <span style={{ width: `${(progress.overall.done / progress.overall.total) * 100}%` }} />
              </div>
              <small>
                {progress.overall.done} of {progress.overall.total} captured
              </small>
            </div>
          </aside>
  
          <div className="deal-form__main">
            <FormLayout
              wide={wide}
              onSubmit={submit}
              note={
                submitted && errorCount > 0 ? (
                  <span className="deal-attention">
                    {errorCount} {errorCount === 1 ? 'field needs' : 'fields need'} attention
                  </span>
                ) : (
                  <>
                    Fields marked <span className="field__req">*</span> are required
                  </>
                )
              }
              actions={
                !review && (
                  <FormButtons
                    ready={ready}
                    submitLabel={mode === 'edit' ? 'Save Changes' : 'Submit'}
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
                  approve: flowBlock || (!values.processAction ? 'Choose a process action first.' : null),
                  reject: flowBlock,
                  pend: flowBlock || (deal.status === 'Pending' ? 'It is already pending in this queue.' : null),
                }}
                onCancel={() => navigate('/home')}
                onApprove={() =>
                  decide(() => dealsStore.approve(deal.ref, values.processAction), nextQueue ? `${deal.ref} moved to the ${nextQueue} queue` : `${deal.ref} activated`, nextQueue ? '/home' : DEALS_BASE)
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
      {dialog}
    </div>
  );
}
