import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Check, GitPullRequestArrow, History, ListChecks, SearchX, Settings2, Workflow } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import Checkbox from '../components/Checkbox.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import DataTable from '../components/DataTable.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import RoleMiniList from '../components/RoleMiniList.jsx';
import { useToast } from '../components/Toast.jsx';
import { CAN_MODIFY_AUTHORITIES, NO_MODIFY, ROLES_BASE, WAITING_APPROVAL } from '../data/adminAccess.js';
import { liveRoles, useSystemRoles } from '../data/systemRoles.js';
import {
  ACTIONS,
  ACTION_LABEL,
  WORKFLOWS,
  WORKFLOW_AUTHORITY_BASE,
  actionCount,
  roleWorkflows,
  submitWorkflowAuthority,
  useWorkflowAuthorities,
  workflowAuthorityApproval,
  workflowAuthorityFor,
  workflowChanges,
} from '../data/workflowAuthorities.js';
import { roleDay } from '../hooks/useSystemRoleActions.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { formatDateTime } from '../utils/format.js';
import './CountryPages.css';
import './RolePages.css';
import './AdminViewPages.css';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const copy = (g) => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, [...v]]));

/**
 * Workflow Authority for one role (standard master/detail): a workflow × action matrix. Configure Workflows
 * opens in place (`mode="configure"` opens straight into it); Submit sends it for approval.
 */
export default function WorkflowAuthorityDetailsPage({ mode }) {
  const { id } = useParams();
  useSystemRoles();
  useWorkflowAuthorities();
  const role = liveRoles().find((r) => r.id === id);
  if (!role) {
    return (
      <div className="country-page role-page">
        <PageHeader backTo={WORKFLOW_AUTHORITY_BASE} title="Workflow Authority" />
        <Panel>
          <EmptyState icon={SearchX} title="Role not found" description="It may have been recycled or never saved. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }
  return <WorkflowAuthorityView key={`${id}:${mode ?? ''}`} role={role} mode={mode} />;
}

function WorkflowAuthorityView({ role, mode }) {
  const navigate = useNavigate();
  const toast = useToast();
  const rec = workflowAuthorityFor(role.id);
  const block = !CAN_MODIFY_AUTHORITIES ? NO_MODIFY : rec?.pending ? WAITING_APPROVAL : null;
  const [configuring, setConfiguring] = useState(mode === 'configure' && !block);
  const [draft, setDraft] = useState(() => copy(roleWorkflows(role.id)));
  const [confirmCancel, setConfirmCancel] = useState(false);

  const saved = roleWorkflows(role.id);
  const changes = configuring ? workflowChanges(saved, draft) : [];
  const dirty = changes.length > 0;
  const { leave, dialog: leaveDialog } = useUnsavedChanges(dirty, { title: 'Discard changes?', description: 'Your workflow changes haven’t been submitted. Discard them and leave?' });

  const startConfigure = () => {
    setDraft(copy(roleWorkflows(role.id)));
    setConfiguring(true);
  };
  const exit = () => {
    setConfirmCancel(false);
    setConfiguring(false);
    if (mode) navigate(`${WORKFLOW_AUTHORITY_BASE}/${role.id}`, { replace: true });
  };
  const submit = () => {
    const n = submitWorkflowAuthority(role.id, draft);
    toast(n ? `Workflow actions for “${role.name}” submitted for approval` : 'No changes to submit');
    exit();
  };

  const toggle = (wf, action) =>
    setDraft((d) => {
      const has = d[wf.key]?.includes(action);
      const next = has ? d[wf.key].filter((a) => a !== action) : [...(d[wf.key] ?? []), action];
      return { ...d, [wf.key]: ACTIONS.filter((a) => next.includes(a)) };
    });
  const toggleRow = (wf) => setDraft((d) => ({ ...d, [wf.key]: d[wf.key]?.length === wf.actions.length ? [] : [...wf.actions] }));

  const grants = configuring ? draft : saved;
  const columns = [
    configuring
      ? {
          key: 'name',
          header: 'Workflow',
          render: (w) => <Checkbox label={w.name} aria-label={`Every action on ${w.name}`} checked={grants[w.key]?.length === w.actions.length} onChange={() => toggleRow(w)} />,
        }
      : { key: 'name', header: 'Workflow', render: (w) => <b className="authz-wf">{w.name}</b> },
    { key: 'module', header: 'Module', render: (w) => <span className="muted">{w.module}</span> },
    ...ACTIONS.map((a) => ({
      key: a,
      header: ACTION_LABEL[a],
      align: 'center',
      render: (w) => {
        if (!w.actions.includes(a)) return <span className="authz-na" title="Not part of this workflow">—</span>;
        const on = grants[w.key]?.includes(a);
        if (configuring) return <Checkbox label={null} aria-label={`${ACTION_LABEL[a]} on ${w.name}`} checked={Boolean(on)} onChange={() => toggle(w, a)} />;
        return on ? <Check size={16} className="authz-yes" aria-label="Allowed" /> : <span className="authz-no" aria-label="Not allowed" />;
      },
    })),
  ];

  const workflows = WORKFLOWS.filter((w) => saved[w.key]?.length).length;
  const approves = WORKFLOWS.filter((w) => saved[w.key]?.includes('APPROVE')).length;
  const activity = rec ? toTimelineItems(rec.activity, formatDateTime) : [];

  return (
    <div className="country-page role-page">
      <PageHeader
        backTo={WORKFLOW_AUTHORITY_BASE}
        title="Workflow Authority"
        actions={
          configuring ? (
            <div className="country-actions">
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => (dirty ? setConfirmCancel(true) : exit())}>
                Cancel
              </Button>
              <Button block={false} className="btn--sm" onClick={submit}>
                Submit for approval
              </Button>
            </div>
          ) : (
            <div className="country-actions">
              <Button block={false} className="btn--sm" disabled={Boolean(block)} title={block ?? undefined} onClick={startConfigure}>
                <Settings2 size={14} />
                Configure Workflows
              </Button>
            </div>
          )
        }
      />
      <AdminStagedBar />

      <div className="country-split">
        <RoleMiniList roles={liveRoles()} currentId={role.id} subtitle={(r) => plural(actionCount(roleWorkflows(r.id)), 'action')} onPick={(r) => leave(`${WORKFLOW_AUTHORITY_BASE}/${r.id}`)} />

        <div className="country-main">
          {!configuring && (
            <>
              {rec && <ApprovalBanner record={rec} name={role.name} subject="workflow authority" label="Workflow changes" store={workflowAuthorityApproval} editTo={!block} onEdit={startConfigure} />}
              <RecordHero
                visual={<GitPullRequestArrow size={24} strokeWidth={1.7} />}
                tag={role.id}
                title={role.name}
                subtitle={
                  <>
                    Workflow actions for this <Link to={`${ROLES_BASE}/${role.id}`} className="code-link">system role</Link>
                  </>
                }
                status={rec?.status ?? 'Active'}
              />
              <FactCards
                facts={[
                  { label: 'Workflows', value: `${workflows} of ${WORKFLOWS.length}`, icon: Workflow, tone: 'purple' },
                  { label: 'Actions', value: actionCount(saved), icon: ListChecks, tone: 'blue' },
                  { label: 'Can approve', value: plural(approves, 'workflow'), icon: CheckCircle2, tone: 'green' },
                  { label: 'Last updated', value: roleDay(rec?.updatedAt ?? role.updatedAt), icon: History, tone: 'amber' },
                ]}
              />
              <DetailSection title="Workflow Actions">
                <DataTable columns={columns} rows={WORKFLOWS} rowKey="key" pageSize={25} compact />
              </DetailSection>
              <p className="muted-note authz-note">Approving is always four-eyes: nobody can approve or reject an item they started, whatever their roles allow.</p>
              <RecordActivity items={activity} />
            </>
          )}

          {configuring && (
            <>
              <Callout tone={dirty ? 'warning' : 'info'} title={dirty ? `Not submitted yet: ${plural(changes.length, 'workflow')} changed` : 'Tick the actions this role can perform'}>
                Tick a workflow’s name to give it every action. Nobody can approve an item they started. Changes need a second administrator’s approval.
              </Callout>
              <Panel title="Configure Workflows">
                <DataTable columns={columns} rows={WORKFLOWS} rowKey="key" pageSize={25} compact />
              </Panel>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog open={confirmCancel} title="Discard changes?" message="Your workflow changes haven’t been submitted. They’ll be thrown away." confirmLabel="Discard" onCancel={() => setConfirmCancel(false)} onConfirm={exit} />
      {leaveDialog}
    </div>
  );
}
