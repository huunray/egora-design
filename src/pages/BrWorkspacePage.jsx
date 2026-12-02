import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, CircleAlert, ClipboardCheck, FlaskConical, GitPullRequestArrow, History, Lock, Plus, Send, Undo2, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Button from '../components/Button.jsx';
import Tabs from '../components/Tabs.jsx';
import Modal from '../components/Modal.jsx';
import Drawer from '../components/Drawer.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import EmptyState from '../components/EmptyState.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import BrAlert from '../components/BrAlert.jsx';
import BrUserSwitch from '../components/BrUserSwitch.jsx';
import { BrChangeList, BrEvidence, BrReviewSummary, reviewData } from '../components/BrChanges.jsx';
import { useSuccess } from '../components/SuccessDialog.jsx';
import { DecisionsTab } from '../components/BrWsDecisions.jsx';
import { BasicInfoTab } from '../components/BrWsBasic.jsx';
import AutopilotPanel from '../components/BrAutopilot.jsx';
import { targetForChange } from '../components/BrWhereDialog.jsx';
import { Pill } from '../components/BrWsShared.jsx';
import { MonitoringTab, TableTab, TestsTab, VersionsTab } from '../components/BrWsTabs.jsx';
import { BR_BASE, rulePath } from '../config/businessRules.js';
import {
  BUSINESS_DATE,
  REJECT_REASON_PREFILL,
  TIERS,
  VERSION_TONES,
  approve,
  brAlert,
  brDate,
  brStamp,
  canEditRules,
  decisionChangeCount,
  decisionCount,
  defaultVersionNo,
  draftVersion,
  inProgressVersion,
  liveVersion,
  markSeen,
  pendingVersions,
  reject,
  retiredVersions,
  ruleActivity,
  setBrUser,
  submitVersion,
  useBrGovernance,
  useBrRule,
  useBrUser,
  versionOf,
  waitingApprovalForVersion,
  withdraw,
  workingOf,
  lockMessageOf,
} from '../data/businessRules.js';
import './BusinessRules.css';
import './BrWorkspace.css';

/*
 * Configuration › Business Rules › a rule's workspace (spec §5, with the Nov 2026 updates):
 * a clean header (title, pills, meta, Activity, the demo-user switch), the approval / locked / rejected banner,
 * the version strip (In progress → Live → Earlier), the tabs, and a sticky action bar at the bottom.
 * While a version is with the approver the rule is locked: no decisions can be added or changed.
 * Address: /configuration/business-rules/rules/:key?v=<no>&tab=<tab>&d=<decision>&add=1
 */

const TABS = [
  { value: 'basic', label: 'Basic Information' },
  { value: 'decisions', label: 'Decisions' },
  { value: 'table', label: 'Decision table' },
  { value: 'tests', label: 'Tests & simulation' },
  { value: 'versions', label: 'Versions' },
  { value: 'monitoring', label: 'Monitoring' },
];
// "2 changes" waiting on a live version
const changeCountText = (rule, v) => {
  const n = decisionChangeCount(rule, v);
  return n === 1 ? '1 change' : `${n} changes`;
};
// a draft is built in these steps, in order
const STEPS = ['basic', 'decisions', 'table', 'tests'];
const STATE_WORD = { Draft: 'Draft', 'Pending approval': 'Pending approval', Live: 'Live', Retired: 'Retired' };

export function BrWorkspacePage() {
  const { key } = useParams();
  const rule = useBrRule(key);
  const user = useBrUser();
  const gov = useBrGovernance();
  const success = useSuccess();
  const [params, setParams] = useSearchParams();
  const [rejecting, setRejecting] = useState(null); // { approvalId, reason, error }
  const [reviewing, setReviewing] = useState(false);
  const [runToken, setRunToken] = useState(null);
  const [slot, setSlot] = useState(null); // the bottom bar's node, where the Decisions tab draws the editor's actions
  // Tier 3: the AI builds the first version on its own (?auto=1 from New rule, or Build it with AI)
  const [pilot, setPilot] = useState(() => params.get('auto') === '1');
  useEffect(() => {
    if (params.get('auto') !== '1') return;
    const next = new URLSearchParams(params);
    next.delete('auto');
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // the autopilot moves between tabs with the latest address
  const showTab = (t) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.set('tab', t);
        next.delete('d');
        next.delete('add');
        return next;
      },
      { replace: true }
    );

  // "Review as approver" (from the Sent for approval pop-up) arrives with ?as=<user>
  const as = params.get('as');
  useEffect(() => {
    if (!as) return;
    setBrUser(as);
    const next = new URLSearchParams(params);
    next.delete('as');
    setParams(next, { replace: true });
  }, [as, params, setParams]);

  const askedNo = Number(params.get('v'));
  const stored = rule ? (versionOf(rule, askedNo) ?? versionOf(rule, defaultVersionNo(rule))) : null;
  const version = stored ? workingOf(rule, stored) : null;
  const waiting = rule && version ? waitingApprovalForVersion(rule.key, version.no) : null;
  const isApprover = Boolean(waiting && user.role === waiting.needsRole && waiting.submittedBy !== user.name);

  // an approver opening the submitted version: "Submitted for approval" becomes "Pending approval"
  useEffect(() => {
    if (isApprover && version?.state === 'Pending approval') markSeen(rule.key, version.no);
  }, [isApprover, rule?.key, version?.no, version?.state]);

  // the build steps: Decisions → Decision table → Tests & simulation. Submit for approval wakes up once the
  // version has reached Tests & simulation (Versions and Monitoring are only to look at)
  const tabParam = params.get('tab');
  const stepKey = rule && version ? `${rule.key}:${version.no}` : '';
  const [reached, setReached] = useState(() => new Set());
  useEffect(() => {
    if (tabParam === 'tests' && stepKey) setReached((s) => (s.has(stepKey) ? s : new Set(s).add(stepKey)));
  }, [tabParam, stepKey]);

  const addParam = params.get('add');
  const addRef = useRef(null);
  useEffect(() => {
    if (!addParam || !version || ['Draft', 'Retired', 'Pending approval'].includes(version.state)) return;
    const next = new URLSearchParams(params);
    next.delete('add');
    setParams(next, { replace: true });
    addRef.current?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addParam, version?.no, version?.state]);

  if (!rule)
    return (
      <div className="br-page">
        <PageHeader title="Rule not found" backTo={BR_BASE} actions={<BrUserSwitch />} />
        <EmptyState title="No rule with this key" description="Go back to the Rules catalog and pick another rule." />
      </div>
    );

  // Basic Information opens first, unless the address points at a decision (?d=, ?add=1)
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : params.get('d') || params.get('add') ? 'decisions' : 'basic';
  const live = liveVersion(rule);
  const draft = draftVersion(rule);
  // what is with the approver: a pending version, or a submitted change to the live version
  const pending = pendingVersions(rule).at(-1) ?? (live?.pending?.submittedAt ? workingOf(rule, live) : null);
  const retired = version?.state === 'Retired';
  const tier = TIERS.find((t) => t.value === rule.tier);
  const canEdit = canEditRules(user);
  // a change can start now: an author, nothing with the approver
  const canChange = canEdit && !pending;

  // change the query (keeps the rest unless told otherwise)
  const go = (patch, { keep = true } = {}) => {
    const next = keep ? new URLSearchParams(params) : new URLSearchParams();
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '') next.delete(k);
      else next.set(k, String(v));
    }
    next.delete('as');
    setParams(next);
  };
  const viewVersion = (no) => go({ v: no, d: null, add: null }, { keep: false });

  // + Add decision: into the draft being viewed; on a live rule, into a new version (the draft, created if needed)
  const addDecision = async () => {
    if (pending) return brAlert('error', lockMessageOf(rule));
    if (version?.state === 'Draft') return go({ tab: null, add: 1, d: null });
    const res = await targetForChange(rule.key, version);
    if (!res.ok) return res.cancelled ? null : brAlert('error', res.error);
    go({ v: res.no, tab: null, add: 1, d: null }, { keep: false });
  };
  addRef.current = addDecision;

  // a table or a test on a version that isn't being changed yet: ask where, then land on that tab with `open`
  const startIn = async (tabName, open) => {
    if (pending) return brAlert('error', lockMessageOf(rule));
    if (version?.state === 'Draft') return go({ tab: tabName, open });
    const res = await targetForChange(rule.key, version);
    if (!res.ok) return res.cancelled ? null : brAlert('error', res.error);
    go({ v: res.no, tab: tabName, open }, { keep: false });
  };

  const submit = (no = version.no) => {
    const res = submitVersion(rule.key, no);
    if (!res.ok) return brAlert('error', res.error);
    const here = `${rulePath(rule.key)}?v=${no}`;
    success(res.message, `${here}&as=femi`, { title: 'Sent for approval', record: false, primaryLabel: 'Review as approver', secondary: { label: 'Not now', to: here } });
  };
  const runTestsNow = () => {
    go({ tab: 'tests' });
    setRunToken(Date.now());
  };

  const doApprove = () => {
    if (!waiting) return;
    const res = approve(waiting.id);
    if (!res.ok) return brAlert('error', res.error);
    setReviewing(false);
  };
  const askReject = () => waiting && setRejecting({ approvalId: waiting.id, reason: REJECT_REASON_PREFILL, error: '' });
  const doReject = () => {
    const res = reject(rejecting.approvalId, null, rejecting.reason);
    if (!res.ok) return setRejecting((r) => ({ ...r, error: res.error }));
    setRejecting(null);
    setReviewing(false);
  };
  const doWithdraw = () => {
    const res = withdraw(rule.key, version.no);
    if (!res.ok) brAlert('error', res.error);
  };

  const effective = (v) => (v.effective > BUSINESS_DATE ? `live from ${brDate(v.effective)}` : `since ${brDate(v.effective)}`);
  const meta = [
    <span key="k" className="br-mono">
      {rule.key}
    </span>,
    live ? `live v${live.no} ${effective(live)}` : 'not live yet',
    rule.owner,
    `called by ${rule.module}`,
    `“${rule.question}”`,
  ];

  // the bottom action bar, by the version being viewed (the Decisions tab draws a draft's editor actions itself)
  const drafting = version?.state === 'Draft' && canEdit;
  const delegated = drafting && tab === 'decisions';
  // the steps of a draft: Back / Next between them; Submit for approval only once Tests & simulation is reached
  const submitReady = tab === 'tests' || reached.has(stepKey);
  const stepAt = STEPS.indexOf(tab);
  const goStep = (t) => go({ tab: t });
  const submitButton = (
    <Button block={false} className="br-btn-sm" disabled={!submitReady} title={submitReady ? undefined : 'Go through Decision table and Tests & simulation first'} onClick={() => submit()}>
      <Send size={13} />
      Submit for approval
    </Button>
  );
  let bar = null;
  if (drafting && !delegated)
    bar = (
      <>
        <span className="br-bar__note">
          {version.amending ? (
            <>
              <b>Live v{version.no}</b> · {changeCountText(rule, version)} waiting for approval
            </>
          ) : (
            <>
              <b>Draft v{version.no}</b> · {decisionCount(version) === 1 ? '1 decision' : `${decisionCount(version)} decisions`}
            </>
          )}
          {stepAt >= 0 && ` · step ${stepAt + 1} of ${STEPS.length}`}
        </span>
        <span className="br-bar__btns">
          {stepAt > 0 && (
            <Button variant="neutral" block={false} className="br-btn-sm br-btn-quiet" onClick={() => goStep(STEPS[stepAt - 1])}>
              <ChevronLeft size={13} />
              Back
            </Button>
          )}
          {tab === 'tests' && (
            <Button variant="neutral" block={false} className="br-btn-sm" onClick={runTestsNow}>
              <FlaskConical size={13} />
              Run tests
            </Button>
          )}
          {stepAt >= 0 && stepAt < STEPS.length - 1 && (
            <Button variant="outline" block={false} className="br-btn-sm" onClick={() => goStep(STEPS[stepAt + 1])}>
              Next
              <ChevronRight size={13} />
            </Button>
          )}
          {submitButton}
        </span>
      </>
    );
  else if (version?.state === 'Draft' && !canEdit)
    bar = (
      <span className="br-bar__note">
        <Lock size={13} /> Draft v{version.no} · read-only for {user.roleLabel}
      </span>
    );
  else if (version?.state === 'Pending approval' && !isApprover)
    bar = (
      <>
        <span className="br-bar__note">
          <Lock size={13} /> <b>Locked while with the approver</b> · {version.amending ? `the change to live v${version.no}` : `v${version.no}`} can’t change until it is approved, rejected or withdrawn
        </span>
        {canEdit && (
          <span className="br-bar__btns">
            <Button variant="neutral" block={false} className="br-btn-sm" onClick={doWithdraw}>
              <Undo2 size={13} />
              Withdraw
            </Button>
          </span>
        )}
      </>
    );
  else if (version?.state === 'Live') {
    if (draft)
      bar = (
        <>
          <span className="br-bar__note">
            <b>Live v{version.no}</b> · draft v{draft.no} is open with the next changes
          </span>
          <span className="br-bar__btns">
            <Button variant="neutral" block={false} className="br-btn-sm" onClick={runTestsNow}>
              <FlaskConical size={13} />
              Run tests
            </Button>
            <Button block={false} className="br-btn-sm" onClick={() => viewVersion(draft.no)}>
              Open draft v{draft.no}
              <ChevronRight size={13} />
            </Button>
          </span>
        </>
      );
    else if (pending)
      bar = (
        <>
          <span className="br-bar__note">
            <Lock size={13} /> <b>Live v{version.no}</b> · v{pending.no} is with the approver, so the rule is locked
          </span>
          <span className="br-bar__btns">
            <Button variant="neutral" block={false} className="br-btn-sm" onClick={() => viewVersion(pending.no)}>
              Open v{pending.no}
              <ChevronRight size={13} />
            </Button>
          </span>
        </>
      );
    else if (canEdit)
      bar = (
        <>
          <span className="br-bar__note">
            <b>Live v{version.no}</b> · a change starts a new version; v{version.no} keeps running until it is approved
          </span>
          <span className="br-bar__btns">
            <Button variant="neutral" block={false} className="br-btn-sm" onClick={runTestsNow}>
              <FlaskConical size={13} />
              Run tests
            </Button>
            <Button block={false} className="br-btn-sm" onClick={addDecision}>
              <Plus size={13} />
              Add decision
            </Button>
          </span>
        </>
      );
  }
  const showBar = delegated || bar;

  // the Review changes drawer: the diff against live and the evidence
  const review = waiting ? reviewData(waiting, rule, version, gov) : null;

  // the rule's activity, newest first, in the shared Activity side panel
  const activity = [...ruleActivity(rule)].reverse().map((a) => ({ key: a.id, title: a.action, at: a.at, time: brStamp(a.at), by: a.user, note: a.detail }));

  return (
    <div className={`br-page br-ws${showBar ? ' has-bar' : ''}`}>
      <BrAlert />
      <PageHeader
        backTo={BR_BASE}
        title={
          <span className="br-ws__title">
            {rule.name}
            <Pill tone="purple">{tier?.short ?? `T${rule.tier}`}</Pill>
            {version && (version.amending ? <Pill tone="green">{`Live v${version.no} · ${version.state === 'Draft' ? 'changes pending' : 'awaiting approval'}`}</Pill> : <Pill tone={VERSION_TONES[version.state]}>{`${STATE_WORD[version.state]} v${version.no}`}</Pill>)}
          </span>
        }
        subtitle={
          <p className="br-ws__meta">
            {meta.map((m, i) => (
              <span key={i}>{m}</span>
            ))}
          </p>
        }
        actions={<BrUserSwitch />}
      />

      {/* the approver's banner: review, reject or approve without leaving the rule */}
      {version?.state === 'Pending approval' && isApprover && (
        <div className="br-banner2 br-banner2--approve" role="region" aria-label="Waiting for your approval">
          <span className="br-banner2__icon">
            <ClipboardCheck size={16} />
          </span>
          <span className="br-banner2__text">
            <b>{version.amending ? `The change to live v${version.no} is waiting for your approval` : `v${version.no} is waiting for your approval`}</b>
            <small>
              Submitted by {waiting.submittedBy} on {brStamp(waiting.at)}
              {version.sourceRef ? ` · ${version.sourceRef}` : ''} · {decisionChangeCount(rule, version) === 1 ? '1 decision change' : `${decisionChangeCount(rule, version)} decision changes`}
            </small>
          </span>
          <span className="br-banner2__btns">
            <Button variant="neutral" block={false} className="br-btn-sm" onClick={() => setReviewing(true)}>
              <GitPullRequestArrow size={13} />
              Review changes
            </Button>
            <Button variant="neutral" block={false} className="br-btn-sm br-btn-danger" onClick={askReject}>
              <X size={13} />
              Reject
            </Button>
            <Button block={false} className="br-btn-sm" onClick={doApprove}>
              <Check size={13} />
              Approve
            </Button>
          </span>
        </div>
      )}
      {version?.state === 'Pending approval' && !isApprover && (
        <div className="br-banner2 br-banner2--locked" role="status">
          <span className="br-banner2__icon">
            <Lock size={15} />
          </span>
          <span className="br-banner2__text">
            <b>{version.amending ? `Change to live v${version.no} submitted for approval` : 'Submitted for approval'}</b>
            <small>
              {version.amending ? `v${version.no} keeps its approved decisions until then · ` : ''}Locked until it’s approved, rejected or withdrawn · {version.seenBy?.length ? `${version.seenBy.join(', ')} is reviewing it` : `waiting for ${waiting?.needsRole === 'Approver' ? 'Femi Adeyemi' : (waiting?.needsRole ?? 'the approver')}`}
            </small>
          </span>
        </div>
      )}
      {version?.state === 'Draft' && version.rejection && (
        <div className="br-banner2 br-banner2--rejected" role="status">
          <span className="br-banner2__icon">
            <CircleAlert size={16} />
          </span>
          <span className="br-banner2__text">
            <b>
              Rejected by {version.rejection.by} on {brStamp(version.rejection.at)}
            </b>
            <small>{version.rejection.reason}</small>
          </span>
          <span className="br-banner2__hint">Make the changes, then submit again.</span>
        </div>
      )}
      {version?.state !== 'Pending approval' && pending && user.role === 'Approver' && waitingApprovalForVersion(rule.key, pending.no)?.submittedBy !== user.name && (
        <div className="br-banner2 br-banner2--approve br-banner2--slim" role="status">
          <span className="br-banner2__text">
            <b>{pending.amending ? `The change to live v${pending.no} is waiting for your approval` : `v${pending.no} is waiting for your approval`}</b>
          </span>
          <span className="br-banner2__btns">
            <Button variant="neutral" block={false} className="br-btn-sm" onClick={() => viewVersion(pending.no)}>
              Open v{pending.no}
              <ChevronRight size={13} />
            </Button>
          </span>
        </div>
      )}

      <VersionBoxes rule={rule} version={version} onView={viewVersion} onHistory={() => go({ tab: 'versions' })} />
      {pilot && draft && (
        <AutopilotPanel
          ruleKey={rule.key}
          onTab={showTab}
          onClose={() => setPilot(false)}
        />
      )}
      {retired && (
        <p className="br-ws__retired">
          <History size={14} />
          <span>
            v{version.no} is retired · kept so past results can be explained · made by {version.author || '—'}
            {version.approver ? `, approved by ${version.approver}` : ''}
            {version.note ? ` · ${version.note}` : ''} · read-only
          </span>
          <button type="button" className="br-link" onClick={() => go({ v: null, d: null }, { keep: false })}>
            Back to the current version
          </button>
        </p>
      )}

      <div className="br-ws__card">
        <div className="br-ws__tabs">
          <Tabs label="Rule workspace" tabs={TABS} value={tab} onChange={(t) => go({ tab: t })} />
          {version && (
            <span className={`br-viewing br-viewing--${VERSION_TONES[version.state]}`}>
              Viewing <b>v{version.no}</b> · {version.amending ? (version.state === 'Draft' ? 'Live · changes pending' : 'Live · awaiting approval') : version.state === 'Live' && version.effective > BUSINESS_DATE ? `Approved, live from ${brDate(version.effective)}` : STATE_WORD[version.state]}
            </span>
          )}
        </div>
        <div className="br-ws__body">
          {tab === 'basic' && (
            <BasicInfoTab
              rule={rule}
              canChange={canChange}
              onBuildWithAi={rule.tier === 3 && version?.state === 'Draft' && canChange && !pilot && !version.decisions.length && !version.table ? () => setPilot(true) : undefined}
            />
          )}
          {tab === 'decisions' && version && (
            <DecisionsTab
              key={`${rule.key}:${version.no}`}
              rule={rule}
              version={version}
              params={params}
              go={go}
              onAdd={addDecision}
              onSubmit={submit}
              onNext={() => goStep('table')}
              submitReady={submitReady}
              slot={delegated ? slot : null}
              canChange={canChange}
              lockedBy={pending?.no ?? null}
              onBuildWithAi={rule.tier === 3 && version.state === 'Draft' && canChange && !pilot ? () => setPilot(true) : undefined}
            />
          )}
          {tab === 'table' && version && <TableTab key={`${rule.key}:${version.no}`} rule={rule} version={version} params={params} go={go} onStart={startIn} canChange={canChange} />}
          {tab === 'tests' && version && <TestsTab key={`${rule.key}:${version.no}`} rule={rule} version={version} autoRun={runToken} onRunDone={() => setRunToken(null)} params={params} go={go} onStart={startIn} canChange={canChange} lockedBy={pending?.no ?? null} />}
          {tab === 'versions' && <VersionsTab rule={rule} onView={viewVersion} />}
          {tab === 'monitoring' && <MonitoringTab rule={rule} />}
        </div>
      </div>

      {/* the sticky action bar */}
      {showBar && (
        <div className="br-bar" role="toolbar" aria-label="Rule actions">
          {bar}
          <div ref={setSlot} className="br-bar__slot" />
        </div>
      )}

      <RecordActivity items={activity} seeded={false} />

      <Drawer
        open={reviewing && Boolean(waiting)}
        onClose={() => setReviewing(false)}
        title={`Review changes · v${version?.no}`}
        subtitle={waiting ? `${rule.name} · submitted by ${waiting.submittedBy} on ${brStamp(waiting.at)}` : ''}
        footer={
          isApprover && (
            <span className="br-drawer-btns">
              <Button variant="neutral" block={false} className="br-btn-sm br-btn-danger" onClick={askReject}>
                <X size={13} />
                Reject
              </Button>
              <Button block={false} className="br-btn-sm" onClick={doApprove}>
                <Check size={13} />
                Approve
              </Button>
            </span>
          )
        }
      >
        {review && (
          <div className="br-review">
            {version?.amending ? (
              <BrReviewSummary fromNo={version.no} toNo={version.no} nextLabel="Changed" goLiveText={`Applies to live v${version.no} once approved`} changes={review.changes} />
            ) : (
              <BrReviewSummary fromNo={live && live.no !== version?.no ? live.no : null} toNo={version?.no} goLive={brDate('2026-11-13')} changes={review.changes} />
            )}
            <section className="br-review__sec">
              <h4 className="brc-title">
                What changed <span>{review.changes.length}</span>
              </h4>
              <BrChangeList changes={review.changes} />
            </section>
            {version?.table && (
              <section className="br-review__sec">
                <h4 className="brc-title">Decision table</h4>
                <div className="brc-table-line">
                  <b>{version.table.name}</b>
                  <span>{version.table.hitPolicy}</span>
                  <span>{version.table.rows.length} rows incl. default</span>
                </div>
              </section>
            )}
            <section className="br-review__sec">
              <h4 className="brc-title">Evidence</h4>
              <BrEvidence evidence={review.evidence} />
            </section>
          </div>
        )}
      </Drawer>

      <Modal
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        size="md"
        title={`Reject v${version?.no}`}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button variant="danger" block={false} onClick={doReject}>
              Reject
            </Button>
          </>
        }
      >
        {rejecting?.error && <p className="br-modal-error">{rejecting.error}</p>}
        <TextAreaField label="Reason" required rows={3} value={rejecting?.reason ?? ''} onChange={(e) => setRejecting((r) => ({ ...r, reason: e.target.value, error: '' }))} />
      </Modal>
    </div>
  );
}

/* ---------- the version strip (§5.2): in progress → live → earlier ---------- */

function VersionBoxes({ rule, version, onView, onHistory }) {
  const prog = inProgressVersion(rule);
  const live = liveVersion(rule);
  const old = retiredVersions(rule);
  const sel = version?.no;
  const progDetail = (() => {
    if (!prog) return null;
    if (prog.state === 'Pending approval') return `By ${prog.author} · locked, ${prog.seenBy?.length ? `${prog.seenBy[0]} is reviewing it` : 'waiting for Femi Adeyemi'}`;
    if (prog.rejection) return `Rejected by ${prog.rejection.by} · back with ${prog.author}`;
    if (!live) return `By ${prog.author} · ${decisionCount(prog) === 1 ? '1 decision' : `${decisionCount(prog)} decisions`}`;
    const n = decisionChangeCount(rule, prog);
    return `By ${prog.author} · ${n === 1 ? '1 change' : `${n} changes`} on live v${live.no}`;
  })();
  const nLive = decisionCount(live);
  const notYet = live && live.effective > BUSINESS_DATE;
  return (
    <div className="br-vbox-row">
      {prog ? (
        <button type="button" className={`br-vbox br-vbox--prog${prog.state === 'Pending approval' ? ' is-pending' : ''}${sel === prog.no ? ' is-on' : ''}`} onClick={() => onView(prog.no)}>
          <span className="br-vbox__label">
            <i className={`br-vbox__dot${prog.state === 'Draft' ? ' is-pulse' : ''}`} />
            {prog.state === 'Draft' ? 'In progress' : 'Pending approval'}
          </span>
          <span className="br-vbox__main">
            v{prog.no} <Pill tone={prog.rejection ? 'red' : VERSION_TONES[prog.state]}>{prog.state === 'Draft' ? (prog.rejection ? 'Draft · rejected' : 'Draft') : 'Pending approval'}</Pill>
          </span>
          <span className="br-vbox__detail">{progDetail}</span>
        </button>
      ) : (
        <div className="br-vbox br-vbox--prog br-vbox--empty">
          <span className="br-vbox__label">
            <i className="br-vbox__dot" />
            In progress
          </span>
          <span className="br-vbox__main">—</span>
          <span className="br-vbox__detail">None · + Add decision asks where a change goes</span>
        </div>
      )}
      <span className="br-vflow" aria-hidden="true">
        <ChevronRight size={14} />
      </span>
      {live ? (
        <button type="button" className={`br-vbox br-vbox--live${sel === live.no ? ' is-on' : ''}`} onClick={() => onView(live.no)}>
          <span className="br-vbox__label">
            <i className="br-vbox__dot" />
            {notYet ? 'Approved' : 'Live'}
          </span>
          <span className="br-vbox__main">
            v{live.no}
            {live.revision > 1 && <small>rev {live.revision}</small>}
            <small>{nLive === 1 ? '1 decision' : `${nLive} decisions`}</small>
            {live.pending && <Pill tone={live.pending.rejection && !live.pending.submittedAt ? 'red' : 'amber'}>{live.pending.submittedAt ? 'Awaiting approval' : live.pending.rejection ? 'Change rejected' : 'Changes pending'}</Pill>}
          </span>
          <span className="br-vbox__detail">
            {notYet ? `Live from ${brDate(live.effective)}` : `Since ${brDate(live.effective)}`}
            {live.approver ? ` · approved by ${live.approver}` : ''}
          </span>
        </button>
      ) : (
        <div className="br-vbox br-vbox--live br-vbox--empty">
          <span className="br-vbox__label">
            <i className="br-vbox__dot" />
            Live
          </span>
          <span className="br-vbox__main">—</span>
          <span className="br-vbox__detail">Nothing live yet</span>
        </div>
      )}
      <span className="br-vflow" aria-hidden="true">
        <ChevronRight size={14} />
      </span>
      <div className={`br-vbox br-vbox--old${old.some((v) => v.no === sel) ? ' is-on' : ''}`}>
        <span className="br-vbox__label">
          <i className="br-vbox__dot" />
          Earlier versions
          <button type="button" className="br-link br-vbox__history" onClick={onHistory}>
            History
          </button>
        </span>
        <span className="br-vbox__main br-vbox__olds">
          {old.length ? (
            old.map((v) => (
              <button key={v.no} type="button" className={`br-vchip${sel === v.no ? ' is-on' : ''}`} onClick={() => onView(v.no)}>
                v{v.no}
              </button>
            ))
          ) : (
            <span className="br-vbox__none">None</span>
          )}
        </span>
        <span className="br-vbox__detail">{old.length ? 'retired, read-only' : 'Retired versions appear here'}</span>
      </div>
    </div>
  );
}
