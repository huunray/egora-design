import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Repeat, SearchX, Send } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Badge from '../components/Badge.jsx';
import Callout from '../components/Callout.jsx';
import FormLayout from '../components/FormLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import WorkflowDecision from '../components/WorkflowDecision.jsx';
import DealProductPicker from '../components/DealProductPicker.jsx';
import DealReview from '../components/DealReview.jsx';
import { DealArea, DealRecords } from '../components/DealSections.jsx';
import { useToast } from '../components/Toast.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { DEALS_BASE, IN_WORKFLOW, dealPath, findProduct, queuesFor, slugToRef } from '../config/dealProducts.js';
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
  const initial = useRef(null);
  if (initial.current === null) {
    const base = deal ?? source;
    initial.current = base ? { ...base.values, ...(review ? { processAction: '' } : {}) } : productId ? blankValues(productId, subProductId) : {};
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

  const allErrors = review ? {} : validateDeal(values, productId);
  // only what can be changed here is checked (an Activated deal's limited edit leaves the rest alone)
  const errors = Object.fromEntries(Object.entries(allErrors).filter(([k]) => !readOnly(k.startsWith('doc:') ? 'documents' : k)));
  const errorFor = (k) => ((touched[k] || submitted) && errors[k]) || undefined;
  const set = (k, v) => setValues((s) => ({ ...s, [k]: v }));
  const ctx = { values, figures, extra, set, errorFor, readOnly, locked, productId, touch: (k) => setTouched((t) => ({ ...t, [k]: true })) };
  const progress = dealProgress(values, productId, extra);
  const errorCount = Object.keys(errors).length;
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
    if (mode === 'create' || amend) {
      setReviewing(true);
      return window.scrollTo({ top: 0 });
    }
    saveEdit();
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
    if (amend) return saveEdit();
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
        subtitle={reviewing ? `Review before you submit · ${dealPathLabel(productId, subProductId)}` : dealPathLabel(productId, subProductId)}
        actions={
          <div className="deal-actions">
            {!reviewing && toggle}
            {mode === 'create' && !reviewing && (
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setChanging(true)}>
                <Repeat size={14} />
                Change product
              </Button>
            )}
          </div>
        }
      />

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
        <DealReview values={values} figures={figures} extra={extra} productId={productId} onBack={() => (setReviewing(false), window.scrollTo({ top: 0 }))} onSubmit={confirmSubmit} />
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
                  <>
                    <Button type="button" variant="outline" block={false} onClick={() => leave(backTo)}>
                      Cancel
                    </Button>
                    <Button type="submit" block={false}>
                      <Send size={15} />
                      {mode === 'edit' && !amend ? 'Save' : 'Submit'}
                    </Button>
                  </>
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
