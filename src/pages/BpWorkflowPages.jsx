import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  Copy,
  Eye,
  EyeOff,
  FileStack,
  GitBranch,
  Hash,
  History,
  Layers,
  ListOrdered,
  MoreHorizontal,
  MoreVertical,
  PenLine,
  Play,
  Plus,
  Rocket,
  SearchX,
  Send,
  Trash2,
  Workflow as WorkflowIcon,
  Zap,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Callout from '../components/Callout.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import FormButtons from '../components/FormButtons.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import MultiSelectField from '../components/MultiSelectField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import Checkbox from '../components/Checkbox.jsx';
import { useToast } from '../components/Toast.jsx';
import BpDesigner from '../components/BpDesigner.jsx';
import { FlowList } from '../components/BpViewers.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.jsx';
import { RECORD_TYPES, START_MESSAGES, START_TRIGGERS, WIDE_EVENT_TARGETS, WORKFLOW_ACTIONS, WORKFLOW_PRODUCTS, findRecordType, triggerLabel } from '../config/businessProcess.js';
import { BP_KIND_INFO, bpItemPath, findBpItem, noteTemplateUsed, saveAsTemplate, useBpItems } from '../data/bpLibrary.js';
import { countSteps, flatBlocks, libraryRefs, workflowIssues } from '../data/bpBlocks.js';
import {
  WORKFLOWS_BASE,
  codeTaken,
  isPublished,
  isSetUp,
  pairFor,
  publishedDef,
  publishedVersion,
  startsWhen,
  stepCount,
  workflowFor,
  workflowName,
  workflowPath,
  workflowRows,
  workflowStatus,
  workflowsStore,
  useWorkflows,
  workingDef,
} from '../data/bpWorkflows.js';
import { fmtAmount, runPath, runSubject, startRun, useRuns } from '../data/bpRuns.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import { downloadExcel } from '../utils/csv.js';
import { formatDateTime } from '../utils/format.js';
import './CountryPages.css';
import './BpFlowSteps.css';

const day = (iso) => (iso ? ddmmyyyy(iso.slice(0, 10)) : '—');
const designPath = (id) => `${workflowPath(id)}/design`;
const WORKFLOW_STATUSES = ['Published', 'Unpublished changes', 'Draft', 'Not set up', 'Not used'];
const hasMachineStep = (blocks) => flatBlocks(blocks).some(({ block }) => block.type === 'api' || block.type === 'system' || block.type === 'reusable');
const lastPublished = (wf) => (wf.scheduled ? `Live ${day(wf.scheduled.liveOn)}` : wf.live ? day(wf.live.publishedAt) : '—');
const noEvent = { on: false, name: '', target: 'Exceptions queue' };

/* ======================================================================
 * Row actions and their dialogs (list and view page)
 * ==================================================================== */

export function useWorkflowActions({ includeView = true } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const all = useWorkflows();
  const [dialog, setDialog] = useState(null); // { kind, wf }
  const close = () => setDialog(null);

  const itemsFor = (wf) => {
    const setUp = isSetUp(wf);
    const items = [];
    if (includeView) items.push({ label: 'View', icon: Eye, onClick: () => navigate(workflowPath(wf.id)) });
    if (!setUp && !wf.notUsed) items.push({ label: 'Create workflow', icon: Plus, onClick: () => navigate(newWorkflowPath(wf)) });
    if (setUp && !wf.notUsed) items.push({ label: 'Design', icon: PenLine, onClick: () => navigate(designPath(wf.id)) });
    if (wf.notUsed) items.push({ label: 'Mark as used', icon: Eye, onClick: () => (workflowsStore.setNotUsed(wf.id, false), toast(`${workflowName(wf)} is used again`)) });
    if (setUp) items.push({ label: 'Edit code', icon: Hash, onClick: () => setDialog({ kind: 'code', wf }) });
    if (wf.live && !wf.notUsed) items.push({ label: 'Start a run', icon: Play, onClick: () => setDialog({ kind: 'run', wf }) });
    if (!wf.notUsed) items.push({ label: 'Copy steps from another product', icon: Copy, onClick: () => setDialog({ kind: 'copy', wf }) });
    if (setUp) items.push({ label: 'Save as template', icon: FileStack, onClick: () => setDialog({ kind: 'template', wf }) });
    if (!wf.notUsed) items.push({ label: 'Mark as not used', icon: EyeOff, onClick: () => setDialog({ kind: 'notUsed', wf }) });
    if (wf.draft) items.push({ label: 'Discard changes', icon: Trash2, danger: true, onClick: () => setDialog({ kind: 'discard', wf }) });
    return items;
  };

  const wf = dialog ? workflowFor(dialog.wf.id, all) : null;
  const dialogs = (
    <>
      {dialog?.kind === 'code' && <EditCodeDialog wf={wf} onClose={close} />}
      {dialog?.kind === 'run' && <StartRunDialog wf={wf} onClose={close} />}
      {dialog?.kind === 'copy' && <CopyStepsDialog wf={wf} onClose={close} />}
      {dialog?.kind === 'template' && <SaveTemplateDialog wf={wf} onClose={close} />}
      <ConfirmDialog
        open={dialog?.kind === 'notUsed'}
        title={`Mark ${wf ? workflowName(wf) : ''} as not used?`}
        message="The bank doesn't use this action: it is hidden from users. You can mark it as used again at any time."
        confirmLabel="Mark as not used"
        tone="primary"
        onCancel={close}
        onConfirm={() => {
          workflowsStore.setNotUsed(wf.id, true);
          toast(`${workflowName(wf)} marked as not used`);
          close();
        }}
      />
      <ConfirmDialog
        open={dialog?.kind === 'discard'}
        title="Discard the unpublished changes?"
        message={wf && isPublished(wf) ? `The draft of ${workflowName(wf)} will be removed. The published version keeps running.` : `The draft of ${wf ? workflowName(wf) : ''} will be removed. This can't be undone.`}
        confirmLabel="Discard changes"
        onCancel={close}
        onConfirm={() => {
          workflowsStore.discardDraft(wf.id);
          toast('Changes discarded');
          close();
        }}
      />
    </>
  );
  return { itemsFor, dialogs, openDialog: (kind, w) => setDialog({ kind, wf: w }) };
}

const newWorkflowPath = (wf) => (wf.kind === 'setup' ? `${WORKFLOWS_BASE}/new?kind=setup&record=${wf.subjectId}&action=${wf.actionId}` : `${WORKFLOWS_BASE}/new?product=${wf.subjectId}&action=${wf.actionId}`);

function EditCodeDialog({ wf, onClose }) {
  const toast = useToast();
  const [code, setCode] = useState(wf.code ?? '');
  const taken = codeTaken(code.trim(), wf.id);
  const save = () => {
    if (taken) return;
    workflowsStore.setCode(wf.id, code);
    toast(`Code of ${workflowName(wf)} saved`);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit code · ${workflowName(wf)}`}
      icon={Hash}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={taken} onClick={save}>
            Save code
          </Button>
        </>
      }
    >
      <TextField label="Code" value={code} maxLength={8} error={taken ? 'Another workflow already uses this code' : undefined} onChange={(e) => setCode(e.target.value.toUpperCase())} />
    </Modal>
  );
}

/** Start a run (demo, §4.7) */
export function StartRunDialog({ wf, onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const setup = wf.kind === 'setup';
  const [v, setV] = useState({ ref: '', counterparty: 'Dangote Industries', amount: '45,000,000', currency: 'NGN', failFirst: false, item: '' });
  const up = (p) => setV((s) => ({ ...s, ...p }));
  const canFail = hasMachineStep(wf.live?.blocks ?? []);
  const ready = setup ? Boolean(v.item.trim()) : Boolean(v.counterparty.trim() && Number(String(v.amount).replace(/,/g, '')) > 0);
  const start = () => {
    if (!ready) return;
    const id = startRun(wf.id, setup ? { item: v.item.trim(), ref: v.ref } : { ref: v.ref, counterparty: v.counterparty.trim(), amount: Number(String(v.amount).replace(/,/g, '')), currency: v.currency, failFirst: v.failFirst });
    onClose();
    if (!id) return toast('This workflow has no live version yet', { tone: 'warning' });
    toast(`${workflowName(wf)} started`);
    navigate(runPath(id));
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={`Start ${workflowName(wf)}`}
      icon={Play}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!ready} onClick={start}>
            Start the run
          </Button>
        </>
      }
    >
      <div className="bpw-dialog-grid">
        {setup ? (
          <div className="bpw-span">
            <TextField label="Item" required value={v.item} placeholder={`e.g. ${findRecordType(wf.subjectId)?.describedBy}`} onChange={(e) => up({ item: e.target.value })} />
          </div>
        ) : (
          <>
            <TextField label="Deal reference" value={v.ref} placeholder="Generated if empty" onChange={(e) => up({ ref: e.target.value })} />
            <TextField label="Counterparty" required value={v.counterparty} onChange={(e) => up({ counterparty: e.target.value })} />
            <TextField
              label="Amount"
              required
              inputMode="decimal"
              value={v.amount}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^\d.]/g, '');
                up({ amount: raw ? Number(raw.split('.')[0]).toLocaleString('en-US') + (raw.includes('.') ? `.${raw.split('.')[1]}` : '') : '' });
              }}
            />
            <SelectField label="Currency" value={v.currency} options={['NGN', 'USD', 'EUR', 'GBP']} onChange={(e) => up({ currency: e.target.value })} />
            {canFail && (
              <div className="bpw-span">
                <Checkbox label="Make the first API or system step fail, to see how a failure is handled" checked={v.failFirst} onChange={(e) => up({ failFirst: e.target.checked })} />
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function CopyStepsDialog({ wf, onClose }) {
  const toast = useToast();
  const navigate = useNavigate();
  const all = useWorkflows();
  const sources = all.filter((w) => w.kind === wf.kind && w.subjectId !== wf.subjectId && isSetUp(w)).sort((a, b) => (a.actionId === wf.actionId ? -1 : 0) - (b.actionId === wf.actionId ? -1 : 0));
  const [from, setFrom] = useState(sources[0]?.id ?? '');
  const copy = () => {
    if (!from) return;
    if (!isSetUp(wf)) {
      const def = workingDef(workflowFor(from, all));
      const id = workflowsStore.create({ kind: wf.kind, subjectId: wf.subjectId, actionId: wf.actionId, trigger: def?.trigger ?? (wf.kind === 'setup' ? 'change' : 'manual'), messages: def?.messages ?? [], start: 'copy', sourceId: from });
      toast(`Steps copied into a new draft of ${workflowName(wf)}`);
      onClose();
      return navigate(designPath(id));
    }
    workflowsStore.copySteps(wf.id, from);
    toast(`Steps copied into the draft of ${workflowName(wf)}. The published version keeps running.`);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Copy steps into ${workflowName(wf)}`}
      description={isSetUp(wf) ? 'The copied steps replace the steps of the draft.' : undefined}
      icon={Copy}
      size="md"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!from} onClick={copy}>
            Copy steps
          </Button>
        </>
      }
    >
      {sources.length ? (
        <SelectField label={wf.kind === 'setup' ? 'Copy from' : 'Copy from another product'} required value={from} options={sources.map((w) => ({ value: w.id, label: `${workflowName(w)} · ${stepCount(w)} steps` }))} onChange={(e) => setFrom(e.target.value)} />
      ) : (
        <p className="muted">No other workflow to copy from yet.</p>
      )}
    </Modal>
  );
}

function SaveTemplateDialog({ wf, onClose }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(`${workflowName(wf).replace(' › ', ' ')} steps`);
  const [type, setType] = useState('Starting point');
  const save = () => {
    if (!name.trim()) return;
    const tpl = saveAsTemplate({ name: name.trim(), type, appliesTo: wf.kind === 'product' ? [wf.subject] : [], blocks: workingDef(wf)?.blocks ?? [], description: `Saved from ${workflowName(wf)}` });
    toast(`${name.trim()} saved as a draft template`);
    onClose();
    if (tpl?.id) navigate(bpItemPath('template', tpl.id));
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Save ${workflowName(wf)} as a template`}
      icon={FileStack}
      size="md"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!name.trim()} onClick={save}>
            Save as template
          </Button>
        </>
      }
    >
      <div className="bpw-dialog-grid">
        <div className="bpw-span">
          <TextField label="Template name" required value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="bpw-span field">
          <span className="field__label">Type</span>
          <SegmentedControl size="sm" label="Type" options={[{ value: 'Starting point', label: 'Starting point' }, { value: 'Reusable step', label: 'Reusable step' }]} value={type} onChange={setType} />
        </div>
      </div>
    </Modal>
  );
}

/** Publish (§4.6): a reason, and when it goes live */
function PublishDialog({ wf, onClose, onPublish }) {
  const [reason, setReason] = useState('');
  const [when, setWhen] = useState('now');
  const [date, setDate] = useState('');
  const [tried, setTried] = useState(false);
  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const ok = reason.trim() && (when === 'now' || date);
  const go = () => {
    setTried(true);
    if (ok) onPublish({ reason: reason.trim(), liveOn: when === 'date' ? date : null });
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Publish ${workflowName(wf)}`}
      description={`It is published as version ${publishedVersion(wf) + 1}. Runs already started finish on the version they started on.`}
      icon={Rocket}
      size="md"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} disabled={!ok} onClick={go}>
            Publish
          </Button>
        </>
      }
    >
      <div className="bpw-dialog-grid">
        <div className="bpw-span">
          <TextAreaField label="Reason" required rows={3} maxLength={255} value={reason} error={tried && !reason.trim() ? 'Enter a reason' : undefined} onChange={(e) => setReason(e.target.value)} />
        </div>
        <div className="bpw-span field">
          <span className="field__label">When it goes live</span>
          <SegmentedControl size="sm" label="When it goes live" options={[{ value: 'now', label: 'As soon as it is published' }, { value: 'date', label: 'On a date' }]} value={when} onChange={setWhen} />
        </div>
        {when === 'date' && <TextField label="Go-live date" required type="date" min={tomorrow} value={date} error={tried && !date ? 'Choose a date' : undefined} onChange={(e) => setDate(e.target.value)} />}
      </div>
    </Modal>
  );
}

/* ======================================================================
 * Workflows list (§4.3)
 * ==================================================================== */

export function WorkflowsListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'setup' ? 'setup' : 'product';
  const all = useWorkflows();
  const { itemsFor, dialogs } = useWorkflowActions();
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState(ALL);
  const [action, setAction] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  useEffect(() => {
    setSubject(ALL);
    setAction(ALL);
  }, [tab]);

  const productRows = useMemo(() => workflowRows('product', all), [all]);
  const setupRows = useMemo(() => workflowRows('setup', all), [all]);
  const base = tab === 'setup' ? setupRows : productRows;
  const setup = tab === 'setup';

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return base.filter(
      (w) =>
        (subject === ALL || w.subject === subject) &&
        (action === ALL || w.action === action) &&
        (status === ALL || workflowStatus(w) === status) &&
        (!q || [w.subject, w.action, w.code, w.id].some((x) => String(x ?? '').toLowerCase().includes(q)))
    );
  }, [base, query, subject, action, status]);

  const exportExcel = () => {
    downloadExcel(
      setup ? 'setup-change-workflows.xls' : 'product-workflows.xls',
      [
        { header: setup ? 'Record Type' : 'Product', value: (w) => w.subject },
        { header: 'Action', value: (w) => w.action },
        { header: 'Code', value: (w) => w.code || '' },
        { header: 'Starts When', value: (w) => (isSetUp(w) ? startsWhen(workingDef(w)) : '') },
        { header: 'Steps', value: (w) => (isSetUp(w) ? stepCount(w) : '') },
        { header: 'Version', value: (w) => (publishedVersion(w) ? `v${publishedVersion(w)}` : '') },
        { header: 'Last Published', value: lastPublished },
        { header: 'Status', value: workflowStatus },
      ],
      rows
    );
    toast(`Exported ${rows.length} workflows to Excel`);
  };

  const columns = [
    {
      key: 'subject',
      header: setup ? 'Record Type' : 'Product',
      sortable: true,
      render: (w) => (
        <Link to={workflowPath(w.id)} className="cell-link" onClick={(e) => e.stopPropagation()}>
          <b>{w.subject}</b>
        </Link>
      ),
    },
    { key: 'action', header: 'Action', sortable: true },
    { key: 'code', header: 'Code', sortable: true, render: (w) => (w.code ? <span className="code-link">{w.code}</span> : <span className="muted">—</span>) },
    { key: 'starts', header: 'Starts When', sortable: true, sortValue: (w) => startsWhen(workingDef(w)), render: (w) => (isSetUp(w) ? startsWhen(workingDef(w)) : <span className="muted">—</span>) },
    { key: 'steps', header: 'Steps', align: 'right', sortable: true, sortValue: (w) => (isSetUp(w) ? stepCount(w) : -1), render: (w) => <span className="num">{isSetUp(w) ? stepCount(w) : '—'}</span> },
    { key: 'version', header: 'Version', sortable: true, sortValue: publishedVersion, render: (w) => (publishedVersion(w) ? `v${publishedVersion(w)}` : <span className="muted">—</span>) },
    { key: 'published', header: 'Last Published', sortable: true, sortValue: (w) => publishedDef(w)?.publishedAt ?? '', render: (w) => <span className={w.scheduled ? 'bpw-live' : undefined}>{lastPublished(w)}</span> },
    { key: 'status', header: 'Status', sortable: true, sortValue: workflowStatus, render: (w) => <StatusPill status={workflowStatus(w)} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (w) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${workflowName(w)}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsFor(w)} />
        </span>
      ),
    },
  ];

  return (
    <div className="bp-page country-page">
      <PageHeader
        title="Workflows"
        subtitle="One workflow per product and action, built in the designer. Setup changes use the same engine for anything that isn't a deal."
        actions={
          <Button block={false} onClick={() => navigate(`${WORKFLOWS_BASE}/new${setup ? '?kind=setup' : ''}`)}>
            <Plus size={16} />
            New workflow
          </Button>
        }
      />
      <Panel>
        <Tabs
          label="Workflows"
          value={tab}
          onChange={(t) => setParams(t === 'setup' ? { tab: 'setup' } : {}, { replace: true })}
          tabs={[
            { value: 'product', label: 'Product workflows', icon: WorkflowIcon, count: productRows.filter(isSetUp).length },
            { value: 'setup', label: 'Setup changes', icon: Layers, count: setupRows.filter(isSetUp).length },
          ]}
        />
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by product, action, code or ID…"
          filters={[
            { key: 'subject', label: setup ? 'Record type' : 'Product', allLabel: 'All', value: subject, options: setup ? RECORD_TYPES.map((r) => r.name) : WORKFLOW_PRODUCTS.map((p) => p.name), onChange: setSubject },
            { key: 'action', label: 'Action', allLabel: 'All', value: action, options: setup ? [...new Set(RECORD_TYPES.flatMap((r) => r.actions.map((a) => a.name)))] : WORKFLOW_ACTIONS.map((a) => a.name), onChange: setAction },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: WORKFLOW_STATUSES, onChange: setStatus },
          ]}
          onExport={exportExcel}
        />
        <DataTable
          key={tab}
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          rowClass={(w) => (w.notUsed || !isSetUp(w) ? 'row-muted' : '')}
          onRowClick={(w) => navigate(workflowPath(w.id))}
          empty={<EmptyState icon={SearchX} title="No matching workflows" description="Try a different product, action or code, or clear the filters." />}
        />
      </Panel>
      {setup && <RecordTypesPanel />}
      {dialogs}
    </div>
  );
}

// Setup changes: what each record type registers
function RecordTypesPanel() {
  return (
    <Panel title="Record types" count={RECORD_TYPES.length}>
      <DataTable
        compact
        pageSize={10}
        rows={RECORD_TYPES}
        columns={[
          { key: 'name', header: 'Record Type', render: (r) => <b>{r.name}</b> },
          { key: 'area', header: 'Area' },
          { key: 'actions', header: 'Actions That Start a Workflow', wrap: true, render: (r) => r.actions.map((a) => a.name).join(' · ') },
          { key: 'describedBy', header: 'Describes a Record', wrap: true },
          { key: 'systemSteps', header: 'System Steps', wrap: true, render: (r) => r.systemSteps.join(' · ') },
          { key: 'events', header: 'Events', wrap: true, render: (r) => r.events.join(' · ') },
        ]}
      />
    </Panel>
  );
}

/* ======================================================================
 * New workflow (§4.4)
 * ==================================================================== */

export function WorkflowNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const all = useWorkflows();
  const templates = useBpItems('template').filter((t) => t.type === 'Starting point' && t.status === 'Active');
  const { wide, toggle } = useWideLayout();
  const initialKind = params.get('kind') === 'setup' || params.get('record') ? 'setup' : 'product';
  const [v, setV] = useState(() => ({
    kind: initialKind,
    code: '',
    subjectId: (initialKind === 'setup' ? params.get('record') : params.get('product')) ?? '',
    actionId: params.get('action') ?? '',
    trigger: initialKind === 'setup' ? 'change' : 'manual',
    messages: [],
    wideOn: false,
    wideName: '',
    wideTarget: 'Exceptions queue',
    start: 'blank',
    sourceId: '',
    templateId: '',
  }));
  const [submitted, setSubmitted] = useState(false);
  const up = (p) => setV((s) => ({ ...s, ...p }));

  const setup = v.kind === 'setup';
  const subjects = setup ? RECORD_TYPES.map((r) => ({ value: r.id, label: r.name })) : WORKFLOW_PRODUCTS.map((p) => ({ value: p.id, label: p.name }));
  const actions = setup ? (findRecordType(v.subjectId)?.actions ?? []).map((a) => ({ value: a.id, label: a.name })) : WORKFLOW_ACTIONS.map((a) => ({ value: a.id, label: a.name }));
  const pair = v.subjectId && v.actionId ? pairFor(v.kind, v.subjectId, v.actionId) : null;
  const existing = pair ? workflowFor(pair.id, all) : null;
  const exists = existing && isSetUp(existing);
  const copySources = all.filter((w) => w.kind === v.kind && w.subjectId === v.subjectId && isSetUp(w) && w.id !== pair?.id);
  const triggers = START_TRIGGERS.filter((t) => t.kinds.includes(v.kind));

  const errors = {};
  if (!v.subjectId) errors.subjectId = setup ? 'Choose a record type' : 'Choose a product';
  if (!v.actionId) errors.actionId = 'Choose an action';
  else if (exists) errors.actionId = 'exists';
  if (v.code && codeTaken(v.code)) errors.code = 'Another workflow already uses this code';
  if (v.trigger === 'message' && !v.messages.length) errors.messages = 'Choose at least one message';
  if (v.wideOn && !v.wideName.trim()) errors.wideName = 'Enter the event name';
  if (v.wideOn && !v.wideTarget) errors.wideTarget = 'Choose where the run goes';
  if (v.start === 'copy' && !v.sourceId) errors.sourceId = 'Choose the workflow to copy';
  if (v.start === 'template' && !v.templateId) errors.templateId = 'Choose a template';
  const ready = Object.keys(errors).length === 0;
  const err = (k) => (submitted && errors[k] && errors[k] !== 'exists' ? errors[k] : undefined);

  const submit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (!ready) return;
    const tpl = v.start === 'template' ? findBpItem('template', v.templateId) : null;
    const id = workflowsStore.create({
      kind: v.kind,
      subjectId: v.subjectId,
      actionId: v.actionId,
      code: v.code.trim().toUpperCase(),
      trigger: v.trigger,
      messages: v.trigger === 'message' ? v.messages : [],
      wideEvent: { on: v.wideOn, name: v.wideName.trim(), target: v.wideTarget },
      start: v.start,
      sourceId: v.sourceId,
      blocks: tpl?.blocks,
    });
    if (tpl) noteTemplateUsed(tpl.id);
    toast(`Draft of ${pair.subject} › ${pair.action} created. Nothing is live until it is published.`);
    navigate(designPath(id), { replace: true });
  };

  return (
    <div className="bp-page country-page">
      <PageHeader backTo={WORKFLOWS_BASE} title="New workflow" subtitle="It starts as a draft. Nothing is live until it is published." actions={toggle} />
      <FormLayout wide={wide} onSubmit={submit} actions={<FormButtons onCancel={() => navigate(WORKFLOWS_BASE)} ready={ready} submitLabel="Create workflow" />}>
        <FormSection title="Workflow" row={1} col={1}>
          <SelectField
            label="Type"
            required
            value={v.kind}
            options={[
              { value: 'product', label: 'Product workflow (a deal)' },
              { value: 'setup', label: 'Setup change (any other record)' },
            ]}
            onChange={(e) => up({ kind: e.target.value, subjectId: '', actionId: '', trigger: e.target.value === 'setup' ? 'change' : 'manual', messages: [], sourceId: '' })}
          />
          <TextField label="Code" value={v.code} maxLength={8} error={err('code') ?? (v.code && codeTaken(v.code) ? errors.code : undefined)} onChange={(e) => up({ code: e.target.value.toUpperCase().replace(/\s/g, '') })} />
          <SelectField label={setup ? 'Record type' : 'Product'} required value={v.subjectId} options={subjects} error={err('subjectId')} onChange={(e) => up({ subjectId: e.target.value, actionId: setup ? '' : v.actionId, sourceId: '' })} />
          <div>
            <SelectField label="Action" required value={v.actionId} options={actions} error={err('actionId')} onChange={(e) => up({ actionId: e.target.value })} />
            {exists && (
              <p className="field__error">
                {workflowName(existing)} already has a workflow. <Link to={workflowPath(existing.id)}>Open it</Link>
              </p>
            )}
          </div>
        </FormSection>

        <FormSection title="How it starts" row={1} col={2}>
          <SelectField label="Start trigger" required value={v.trigger} options={triggers.map((t) => ({ value: t.value, label: t.label }))} onChange={(e) => up({ trigger: e.target.value })} />
          {v.trigger === 'message' ? <MultiSelectField label="Messages that start it" required options={START_MESSAGES} value={v.messages} error={err('messages')} onChange={(m) => up({ messages: m })} /> : <div />}
          <div className="form-section__full">
            <ToggleField label="Workflow-wide event" checked={v.wideOn} onChange={(on) => up({ wideOn: on })} />
          </div>
          {v.wideOn && (
            <>
              <TextField label="Event name" required value={v.wideName} maxLength={80} error={err('wideName')} onChange={(e) => up({ wideName: e.target.value })} />
              <SelectField label="Then the run goes to" required value={v.wideTarget} options={WIDE_EVENT_TARGETS} error={err('wideTarget')} onChange={(e) => up({ wideTarget: e.target.value })} />
            </>
          )}
        </FormSection>

        <FormSection title="Starting point" row={2}>
          <div className="form-section__full field">
            <span className="field__label">
              Start from<span className="field__req">*</span>
            </span>
            <SegmentedControl
              size="sm"
              label="Starting point"
              value={v.start}
              onChange={(s) => up({ start: s })}
              options={[
                { value: 'blank', label: 'Blank' },
                { value: 'copy', label: 'Copy an existing workflow of this product' },
                { value: 'template', label: 'A template' },
              ]}
            />
          </div>
          {v.start === 'copy' && <SelectField label="Workflow to copy" required value={v.sourceId} placeholder={copySources.length ? 'Select…' : 'No workflow of this product yet'} options={copySources.map((w) => ({ value: w.id, label: `${workflowName(w)} · ${stepCount(w)} steps` }))} error={err('sourceId')} onChange={(e) => up({ sourceId: e.target.value })} />}
          {v.start === 'template' && <SelectField label="Template" required value={v.templateId} options={templates.map((t) => ({ value: t.id, label: `${t.code || t.id} · ${t.name} · ${countSteps(t.blocks ?? [])} steps` }))} error={err('templateId')} onChange={(e) => up({ templateId: e.target.value })} />}
        </FormSection>
      </FormLayout>
    </div>
  );
}

/* ======================================================================
 * Workflow view page (§4.5)
 * ==================================================================== */

export function WorkflowViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const all = useWorkflows();
  const runs = useRuns();
  useBpItems('queue');
  const [q, setQ] = useState('');
  const [which, setWhich] = useState('published');
  const [historyRow, setHistoryRow] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const toast = useToast();
  const { itemsFor, dialogs } = useWorkflowActions({ includeView: false });
  const wf = workflowFor(id, all);
  useEffect(() => setWhich('published'), [id]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const shown = all.filter((w) => isSetUp(w) || w.notUsed || w.id === id);
    const extra = wf && !shown.some((w) => w.id === wf.id) ? [wf] : [];
    return [...shown, ...extra].filter((w) => !s || `${workflowName(w)} ${w.code}`.toLowerCase().includes(s)).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'product' ? -1 : 1));
  }, [all, q, id, wf]);

  if (!wf) {
    return (
      <div className="bp-page country-page">
        <PageHeader backTo={WORKFLOWS_BASE} title="Workflow" />
        <Panel>
          <EmptyState icon={SearchX} title="Workflow not found" description="There is no such product or record type and action. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const status = workflowStatus(wf);
  const setUp = isSetUp(wf);
  const pub = publishedDef(wf);
  const both = Boolean(pub && wf.draft);
  const shownDef = both ? (which === 'draft' ? wf.draft : pub) : workingDef(wf);
  const refs = libraryRefs(shownDef?.blocks ?? []);
  const myRuns = runs.filter((r) => r.workflowId === wf.id);
  const issues = wf.draft ? workflowIssues(wf.draft.blocks) : [];

  const publish = ({ reason, liveOn }) => {
    const res = workflowsStore.publish(wf.id, { reason, liveOn });
    setPublishing(false);
    if (!res.ok) return toast('Fix the issues in the designer before publishing', { tone: 'warning' });
    toast(res.future ? `Version ${res.version} published. It goes live on ${day(liveOn)}; the previous version runs until then.` : `Version ${res.version} published. New runs use it.`);
  };

  const activity = wf.history.map((h) => ({ key: h.id, title: `Published version ${h.version}${h.liveOn ? ` (live ${day(h.liveOn)})` : ''} · ${h.summary}`, by: h.by, at: h.at, time: formatDateTime(h.at), note: h.reason }));
  if (wf.draft) activity.unshift({ key: 'draft', title: `Saved a draft of version ${publishedVersion(wf) + 1}`, by: wf.draft.savedBy, at: wf.draft.savedAt, time: formatDateTime(wf.draft.savedAt) });
  if (setUp) activity.push({ key: 'created', title: 'Created the workflow', by: wf.createdBy, at: wf.createdAt, time: formatDateTime(wf.createdAt) });

  const wideText = (def) => (def?.wideEvent?.on ? `${def.wideEvent.name} → ${def.wideEvent.target}` : 'None');

  return (
    <div className="bp-page country-page">
      <PageHeader
        backTo={WORKFLOWS_BASE}
        title="Workflow"
        actions={
          <div className="country-actions">
            {setUp && !wf.notUsed && (
              <Button block={false} className="btn--sm" onClick={() => navigate(designPath(wf.id))}>
                <PenLine size={14} />
                Design
              </Button>
            )}
            <Menu label={`Actions for ${workflowName(wf)}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={itemsFor(wf)} />
          </div>
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Workflows">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search workflows…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((w) => {
              const current = w.id === wf.id;
              return (
                <li key={w.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(workflowPath(w.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{workflowName(w)}</span>
                    </span>
                    <span className="picker__subtitle">
                      {w.code || '—'} · {workflowStatus(w)}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No workflows match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={wf.id}>
          {!setUp && !wf.notUsed && (
            <Callout
              tone="info"
              title="This action has no workflow yet"
              actions={
                <Button block={false} className="btn--sm" onClick={() => navigate(newWorkflowPath(wf))}>
                  <Plus size={14} />
                  Create workflow
                </Button>
              }
            />
          )}
          {wf.notUsed && (
            <Callout
              tone="info"
              icon={EyeOff}
              title="The bank doesn't use this action"
              actions={
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => (workflowsStore.setNotUsed(wf.id, false), toast(`${workflowName(wf)} is used again`))}>
                  Mark as used
                </Button>
              }
            />
          )}
          {wf.draft && !wf.notUsed && (
            <Callout
              tone="warning"
              title={pub ? 'You have unpublished changes' : 'This workflow is a draft'}
              actions={
                <>
                  <Button block={false} variant="neutral" className="btn--sm" onClick={() => navigate(designPath(wf.id))}>
                    Continue designing
                  </Button>
                  <Button block={false} className="btn--sm" disabled={issues.length > 0} title={issues.length ? 'Fix the issues in the designer first' : undefined} onClick={() => setPublishing(true)}>
                    <Rocket size={14} />
                    Publish
                  </Button>
                </>
              }
            >
              {pub ? `Draft saved ${formatDateTime(wf.draft.savedAt)} by ${wf.draft.savedBy}. Version ${pub.version} keeps running until you publish.` : `Saved ${formatDateTime(wf.draft.savedAt)} by ${wf.draft.savedBy}. It can't be used until it is published.`}
              {issues.length > 0 && ` ${issues.length} issue${issues.length > 1 ? 's' : ''} to fix before publishing.`}
            </Callout>
          )}
          {wf.scheduled && (
            <Callout tone="info" icon={CalendarClock} title="Published, waiting for its go-live date">
              Version {wf.scheduled.version} goes live on {day(wf.scheduled.liveOn)}. {wf.live ? `Version ${wf.live.version} runs until then.` : ''}
            </Callout>
          )}

          <RecordHero
            visual={<WorkflowIcon size={26} strokeWidth={1.7} />}
            tag={wf.code ? <span className="bpw-tag">{wf.code}</span> : undefined}
            title={workflowName(wf)}
            subtitle={wf.kind === 'setup' ? `Setup change · ${findRecordType(wf.subjectId)?.area}` : 'Product workflow'}
            status={status}
            highlights={
              setUp
                ? [
                    { icon: GitBranch, text: publishedVersion(wf) ? `Version ${publishedVersion(wf)}` : 'Not published yet' },
                    { icon: Zap, text: triggerLabel(workingDef(wf)?.trigger) },
                    { icon: AlertTriangle, text: workingDef(wf)?.wideEvent?.on ? `Workflow-wide event: ${workingDef(wf).wideEvent.name}` : 'No workflow-wide event' },
                  ]
                : []
            }
          />

          {setUp && (
            <FactCards
              facts={[
                { label: 'Version', value: publishedVersion(wf) ? `v${publishedVersion(wf)}` : '—', icon: GitBranch, tone: 'purple' },
                { label: 'Steps', value: String(stepCount(wf)), icon: ListOrdered, tone: 'blue' },
                { label: 'Starts when', value: triggerLabel(workingDef(wf)?.trigger), icon: Zap, tone: 'green' },
                { label: 'Last published', value: lastPublished(wf), icon: History, tone: 'amber' },
              ]}
            />
          )}

          <DetailSection
            title="Workflow information"
            fields={[
              [wf.kind === 'setup' ? 'Record type' : 'Product', wf.subject],
              ['Action', wf.action],
              ['Code', wf.code || '—'],
              ['Workflow', workflowName(wf)],
              ['Kind', wf.kind === 'setup' ? 'Setup change' : 'Product workflow'],
              ['Status', <StatusPill key="s" status={status} />],
              ['Published version', pub ? `v${pub.version}${wf.scheduled ? ` (live ${day(wf.scheduled.liveOn)})` : ''}` : '—'],
              ['Last published by', pub ? `${pub.publishedBy} · ${formatDateTime(pub.publishedAt)}` : '—'],
            ]}
          />

          {setUp && (
            <>
              <DetailSection
                title="Steps"
                actions={
                  both && (
                    <SegmentedControl
                      size="sm"
                      label="Which version"
                      value={which}
                      onChange={setWhich}
                      options={[
                        { value: 'published', label: `Published v${pub.version}` },
                        { value: 'draft', label: 'Draft' },
                      ]}
                    />
                  )
                }
              >
                <BpDesigner key={`${wf.id}-${which}`} blocks={shownDef?.blocks ?? []} readOnly />
              </DetailSection>

              <DetailSection
                title="Start and events"
                fields={[
                  ['Start trigger', triggerLabel(shownDef?.trigger)],
                  ['Messages that start it', shownDef?.trigger === 'message' ? shownDef.messages.join(', ') || '—' : '—'],
                  ['Workflow-wide event', shownDef?.wideEvent?.on ? shownDef.wideEvent.name : 'None'],
                  ['Then the run goes to', shownDef?.wideEvent?.on ? shownDef.wideEvent.target : '—'],
                ]}
              />

              <Panel title="Library items it uses" count={refs.length}>
                <DataTable
                  compact
                  pageSize={8}
                  rowKey="key"
                  rows={refs.map((r, i) => ({ ...r, key: `${r.kind}-${r.id}-${r.blockId}-${i}` }))}
                  columns={[
                    { key: 'kind', header: 'Kind', render: (r) => BP_KIND_INFO[r.kind]?.label ?? r.kind },
                    {
                      key: 'name',
                      header: 'Name',
                      render: (r) => (
                        <Link to={bpItemPath(r.kind, r.id)} className="cell-link">
                          {findBpItem(r.kind, r.id)?.name ?? r.id}
                        </Link>
                      ),
                    },
                    { key: 'step', header: 'Used by Step' },
                  ]}
                  empty={<EmptyState icon={Layers} title="No library items" description="Its steps don't use any queue, rule, API or other library item yet." />}
                />
              </Panel>

              <Panel title="Publish history" count={wf.history.length}>
                <DataTable
                  compact
                  pageSize={5}
                  rows={wf.history}
                  onRowClick={setHistoryRow}
                  columns={[
                    { key: 'version', header: 'Version', render: (h) => <b>v{h.version}</b> },
                    { key: 'at', header: 'Date', render: (h) => (h.liveOn ? `${formatDateTime(h.at)} · live ${day(h.liveOn)}` : formatDateTime(h.at)) },
                    { key: 'by', header: 'Published By' },
                    { key: 'reason', header: 'Reason', wrap: true },
                    { key: 'changes', header: 'Changes', align: 'right', render: (h) => <span className="num">{h.changes}</span> },
                    { key: 'summary', header: 'Summary' },
                  ]}
                  empty={<EmptyState icon={History} title="Not published yet" description="Each publish adds a row here." />}
                />
              </Panel>

              <Panel title="Recent runs" count={myRuns.length}>
                <DataTable
                  compact
                  pageSize={5}
                  rows={myRuns}
                  onRowClick={(r) => navigate(runPath(r.id))}
                  columns={[
                    {
                      key: 'ref',
                      header: 'Reference',
                      render: (r) => (
                        <Link to={runPath(r.id)} className="cell-link" onClick={(e) => e.stopPropagation()}>
                          <b className="ref">{r.ref}</b>
                        </Link>
                      ),
                    },
                    { key: 'customer', header: wf.kind === 'setup' ? 'Item' : 'Customer', render: runSubject },
                    { key: 'version', header: 'Ran On', render: (r) => `v${r.version}` },
                    { key: 'status', header: 'Status', render: (r) => <StatusPill status={r.status} /> },
                    { key: 'lastAt', header: 'Last Activity', render: (r) => formatDateTime(r.lastAt) },
                  ]}
                  empty={<EmptyState icon={Play} title="No runs yet" description={wf.live ? 'Start a run from the ⋮ menu to see it here.' : 'Runs start once the workflow is published.'} />}
                />
              </Panel>

              <RecordActivity items={activity} seeded={false} />
            </>
          )}
        </div>
      </div>

      {historyRow && (
        <Modal
          open
          size="lg"
          onClose={() => setHistoryRow(null)}
          icon={History}
          title={`Version ${historyRow.version} · ${workflowName(wf)}`}
          description={`${formatDateTime(historyRow.at)} by ${historyRow.by} · ${historyRow.reason} · ${historyRow.changes} changes · ${historyRow.summary}`}
          actions={
            <Button block={false} variant="neutral" onClick={() => setHistoryRow(null)}>
              Close
            </Button>
          }
        >
          <div className="bpw-compare">
            <div>
              <h3>Before</h3>
              <FlowList blocks={historyRow.before} />
            </div>
            <div>
              <h3>After</h3>
              <FlowList blocks={historyRow.after} />
            </div>
          </div>
        </Modal>
      )}
      {publishing && <PublishDialog wf={wf} onClose={() => setPublishing(false)} onPublish={publish} />}
      {dialogs}
    </div>
  );
}

/* ======================================================================
 * Designer page (§5)
 * ==================================================================== */

export function WorkflowDesignPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const all = useWorkflows();
  useBpItems('queue');
  const wf = workflowFor(id, all);
  const start = workingDef(wf);
  const [def, setDef] = useState(() => (start ? { blocks: start.blocks, trigger: start.trigger, messages: start.messages ?? [], wideEvent: start.wideEvent ?? noEvent } : null));
  const [saved, setSaved] = useState(() => JSON.stringify(def));
  const [tab, setTab] = useState('steps');
  const [sel, setSel] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const dirty = def ? JSON.stringify(def) !== saved : false;
  const saveDraft = (quiet = false) => {
    workflowsStore.saveDraft(wf.id, def);
    setSaved(JSON.stringify(def));
    if (!quiet) toast(isPublished(wf) ? 'Draft saved. The published version keeps running.' : 'Draft saved');
  };
  const { leave, dialog: leaveDialog } = useUnsavedChanges(dirty, {
    onSave: () => {
      saveDraft();
      navigate(workflowPath(id));
    },
    saveLabel: 'Save draft',
    title: 'Save draft or discard?',
    description: 'You have changes that are not saved. Save them as a draft, or discard them and leave.',
  });

  if (!wf || !start || wf.notUsed) return <Navigate to={wf ? workflowPath(wf.id) : WORKFLOWS_BASE} replace />;

  // the steps' issues, plus the start tab's own
  const issues = [
    ...workflowIssues(def.blocks),
    ...(def.trigger === 'message' && !def.messages.length ? [{ blockId: null, step: 'Start and events', text: 'No message chosen' }] : []),
    ...(def.wideEvent?.on && !def.wideEvent.name.trim() ? [{ blockId: null, step: 'Start and events', text: 'Missing workflow-wide event name' }] : []),
  ];
  const pub = publishedDef(wf);
  const setup = wf.kind === 'setup';
  const triggers = START_TRIGGERS.filter((t) => t.kinds.includes(wf.kind));
  const setWide = (p) => setDef((d) => ({ ...d, wideEvent: { ...d.wideEvent, ...p } }));
  const view = workflowPath(wf.id);

  const publish = ({ reason, liveOn }) => {
    workflowsStore.saveDraft(wf.id, def);
    setSaved(JSON.stringify(def));
    const res = workflowsStore.publish(wf.id, { reason, liveOn });
    setPublishing(false);
    if (!res.ok) return toast('Fix the issues before publishing', { tone: 'warning' });
    toast(res.future ? `Version ${res.version} published. It goes live on ${day(liveOn)}; the previous version runs until then.` : `Version ${res.version} published. New runs use it; runs already started finish on their own version.`);
    navigate(view);
  };

  return (
    <div className="bp-page country-page bpw-design">
      <PageHeader
        onBack={() => leave(view)}
        title={`Design ${workflowName(wf)}`}
        subtitle={pub ? `Version ${pub.version} is live. Your changes are saved as a draft until you publish.` : 'This workflow is a draft. Nothing is live until you publish it.'}
        actions={
          <div className="country-actions">
            <Button block={false} variant="outline" className="btn--sm" onClick={() => leave(view)}>
              Cancel
            </Button>
            <Button block={false} variant="neutral" className="btn--sm" disabled={!dirty && Boolean(wf.draft)} onClick={() => saveDraft()}>
              Save draft
            </Button>
            <Button block={false} className="btn--sm" disabled={issues.length > 0} title={issues.length ? 'Fix every issue before publishing' : undefined} onClick={() => setPublishing(true)}>
              <Send size={14} />
              Publish
            </Button>
          </div>
        }
      />

      {issues.length > 0 && (
        <Callout tone="warning" title={`${issues.length} issue${issues.length > 1 ? 's' : ''} to fix before publishing`}>
          <ul className="bpw-issues">
            {issues.map((i, n) => (
              <li key={n}>
                <button
                  type="button"
                  onClick={() => {
                    setTab(i.blockId ? 'steps' : 'start');
                    if (i.blockId) setSel(i.blockId);
                  }}
                >
                  <b>{i.step}</b> · {i.text}
                </button>
              </li>
            ))}
          </ul>
        </Callout>
      )}

      <Panel>
        <Tabs
          label="Designer"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'steps', label: 'Steps', icon: ListOrdered, count: countSteps(def.blocks), error: issues.some((i) => i.blockId) },
            { value: 'start', label: 'Start and events', icon: Zap, error: issues.some((i) => !i.blockId) },
          ]}
        />
        <div className="bpw-tab-body">
          {tab === 'steps' ? (
            <BpDesigner blocks={def.blocks} onChange={(blocks) => setDef((d) => ({ ...d, blocks }))} selectedId={sel} onSelect={setSel} />
          ) : (
            <div className="bpw-start">
              <SelectField label="Start trigger" required value={def.trigger} options={triggers.map((t) => ({ value: t.value, label: t.label }))} onChange={(e) => setDef((d) => ({ ...d, trigger: e.target.value }))} />
              {def.trigger === 'message' && <MultiSelectField label="Messages that start it" required options={START_MESSAGES} value={def.messages} error={!def.messages.length ? 'Choose at least one message' : undefined} onChange={(m) => setDef((d) => ({ ...d, messages: m }))} />}
              <div className="bpw-span">
                <ToggleField label="Workflow-wide event" checked={Boolean(def.wideEvent?.on)} onChange={(on) => setWide({ on })} />
              </div>
              {def.wideEvent?.on && (
                <>
                  <TextField label="Event name" required value={def.wideEvent.name} maxLength={80} error={!def.wideEvent.name.trim() ? 'Enter the event name' : undefined} onChange={(e) => setWide({ name: e.target.value })} />
                  <SelectField label="If it happens at any point, the run goes to" required value={def.wideEvent.target} options={WIDE_EVENT_TARGETS.filter((t) => !setup || t !== 'Cancel deal workflow')} onChange={(e) => setWide({ target: e.target.value })} />
                </>
              )}
            </div>
          )}
        </div>
      </Panel>

      {publishing && <PublishDialog wf={wf} onClose={() => setPublishing(false)} onPublish={publish} />}
      {leaveDialog}
    </div>
  );
}
