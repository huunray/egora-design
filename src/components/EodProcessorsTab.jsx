import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cpu, Eye, FileUp, History, MoreVertical, Pencil, Plus, Power, RefreshCw, SearchX, Send, ShieldCheck, Trash2, Undo2 } from 'lucide-react';
import Panel from './Panel.jsx';
import Button from './Button.jsx';
import IconButton from './IconButton.jsx';
import Menu from './Menu.jsx';
import DataTable from './DataTable.jsx';
import TableToolbar from './TableToolbar.jsx';
import { ALL } from './FilterSelect.jsx';
import EmptyState from './EmptyState.jsx';
import StatusPill from './StatusPill.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useToast } from './Toast.jsx';
import { AddProcessorChoice, CopyText, JarUploadModal, ProcessorDetailsModal, ReviewModal, SubmitModal, VersionHistoryModal } from './EodProcessorDialogs.jsx';
import { PYTHON_NEW, bumpMinor, canApproveIT, canDevelop, deleteProcessor, pythonEditPath, setProcessorActive, usedIn, useEod, withdrawProcessor } from '../data/eodSetup.js';
import { formatDate } from '../utils/format.js';

const SOURCES = [
  { value: 'custom', label: 'Custom Processors' },
  { value: 'jar', label: 'Java Artifact (.jar)' },
  { value: 'python', label: 'Python Service (.py)' },
];
const STATUSES = ['Active', 'Draft', 'Pending approval', 'Inactive'];
const STAGE_FILTER = [
  { value: 'assigned', label: 'Assigned to Stage' },
  { value: 'standalone', label: 'Not assigned (Standalone)' },
];

export default function EodProcessorsTab() {
  const { processors, pipelines, role } = useEod();
  const toast = useToast();
  const navigate = useNavigate();
  const developer = canDevelop(role);
  const approver = canApproveIT(role);
  const [q, setQ] = useState('');
  const [source, setSource] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [stage, setStage] = useState(ALL);
  const [dialog, setDialog] = useState(null);
  const [spin, setSpin] = useState(false);

  const uses = useMemo(() => Object.fromEntries(processors.map((p) => [p.id, usedIn(p.id, pipelines)])), [processors, pipelines]);

  const needle = q.trim().toLowerCase();
  const rows = processors.filter(
    (p) =>
      (!needle || [p.displayName, p.technicalName, p.source, p.description].some((t) => t?.toLowerCase().includes(needle))) &&
      (source === ALL || (source === 'custom' ? p.isCustom : p.sourceType === source)) &&
      (status === ALL || p.status === status) &&
      (stage === ALL || (stage === 'assigned' ? uses[p.id].length > 0 : uses[p.id].length === 0))
  );
  const shownAssigned = rows.filter((p) => uses[p.id].length).length;

  const close = () => setDialog(null);
  const is = (type) => dialog?.type === type;
  const subject = dialog?.id ? processors.find((p) => p.id === dialog.id) : null;

  const itemsFor = (p) => {
    const view = { label: 'View details', icon: Eye, onClick: () => setDialog({ type: 'details', id: p.id }) };
    const inUse = uses[p.id];
    const blockedReason = inUse.length ? `Remove it from ${inUse.map((u) => `${u.pipelineId} · Stage ${u.stageNo} ${u.stageName}`).join(', ')} first.` : undefined;
    if (p.status === 'Draft') {
      if (!developer) return [view];
      return [
        { label: 'Submit for approval', icon: Send, onClick: () => setDialog({ type: 'submit', id: p.id }) },
        p.sourceType === 'python'
          ? { label: 'Edit', icon: Pencil, onClick: () => navigate(pythonEditPath(p.id)) }
          : { label: 'Replace file', icon: FileUp, onClick: () => setDialog({ type: 'jar', replace: p }) },
        view,
        { label: 'Delete draft', icon: Trash2, danger: true, divider: true, disabled: Boolean(blockedReason), disabledReason: blockedReason, onClick: () => setDialog({ type: 'delete', id: p.id }) },
      ];
    }
    if (p.status === 'Pending approval') {
      return [
        ...(approver ? [{ label: 'Review & approve', icon: ShieldCheck, onClick: () => setDialog({ type: 'review', id: p.id }) }] : []),
        view,
        ...(developer ? [{ label: 'Withdraw', icon: Undo2, onClick: () => { withdrawProcessor(p.id); toast(`Submission withdrawn. '${p.displayName}' returned to draft.`); } }] : []),
      ];
    }
    const items = [view];
    if (developer && p.sourceType === 'python') items.push({ label: `Edit (draft v${bumpMinor(p.version)})`, icon: Pencil, onClick: () => navigate(pythonEditPath(p.id)) });
    items.push({ label: 'Version history', icon: History, onClick: () => setDialog({ type: 'history', id: p.id }) });
    if (developer) {
      items.push(
        p.status === 'Active'
          ? { label: 'Mark as Inactive', icon: Power, divider: true, disabled: Boolean(blockedReason), disabledReason: blockedReason, onClick: () => { setProcessorActive(p.id, false); toast(`'${p.displayName}' marked as Inactive.`); } }
          : { label: 'Mark as Active', icon: Power, divider: true, onClick: () => { setProcessorActive(p.id, true); toast(`'${p.displayName}' marked as Active.`); } },
        { label: 'Delete processor', icon: Trash2, danger: true, disabled: Boolean(blockedReason), disabledReason: blockedReason, onClick: () => setDialog({ type: 'delete', id: p.id }) }
      );
    }
    return items;
  };

  const columns = [
    { key: 'sn', header: 'SN', width: 56, render: (_, i) => <span className="muted num">{i + 1}</span> },
    {
      key: 'name',
      header: 'EOD Processor',
      sortable: true,
      sortValue: (p) => p.displayName.toLowerCase(),
      wrap: true,
      render: (p) => (
        <div className="eod-proc-cell" title={p.description || undefined}>
          <span className="eod-proc-cell__title">
            <b>{p.displayName}</b>
            {p.sourceType === 'python' && <span className="eod-tag eod-tag--purple">py</span>}
            {p.isCustom && <span className="eod-tag">Custom</span>}
          </span>
          <span className="eod-proc-cell__tech">
            <code>{p.technicalName}</code>
            <CopyText text={p.technicalName} />
          </span>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      sortable: true,
      // the version has its own column, so the file is shown without it
      render: (p) => {
        const [kind, file] = p.source.split(' · ');
        return (
          <span className="eod-two-line eod-source" title={p.source}>
            {kind}
            {file && <small>{file.replace(/\s+v?\d+\.\d+\.\d+$/, '')}</small>}
          </span>
        );
      },
    },
    { key: 'version', header: 'Version', sortable: true, render: (p) => <span className="num">v{p.version}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (p) => <StatusPill status={p.status} /> },
    {
      key: 'used',
      header: 'Used in',
      wrap: true,
      sortValue: (p) => uses[p.id].length,
      sortable: true,
      render: (p) =>
        uses[p.id].length ? (
          <span className="eod-used">
            {uses[p.id].map((u) => (
              <span key={`${u.pipelineId}-${u.stageId}`} title={`${u.pipelineId} · Stage ${u.stageNo} ${u.stageName}`}>
                {u.pipelineId} · {u.stageName}
              </span>
            ))}
          </span>
        ) : (
          <span className="muted">—</span>
        ),
    },
    {
      key: 'updated',
      header: 'Last Updated By',
      sortable: true,
      sortValue: (p) => p.lastUpdated,
      render: (p) => (
        <span className="eod-two-line">
          {p.lastUpdatedBy}
          <small>{formatDate(p.lastUpdated.slice(0, 10))}</small>
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      width: 48,
      render: (p) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${p.displayName}`} trigger={<MoreVertical size={16} />} triggerClassName="row-action" items={itemsFor(p)} />
        </span>
      ),
    },
  ];

  return (
    <>
      <Panel
        title="EOD Processors Catalog"
        count={`${processors.length} Registered`}
        description="System-wide catalog of reusable execution components. Processors exist globally and are assigned to stages within pipeline configurations."
      >
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search name, technical class, source or description…"
          filters={[
            { key: 'source', label: 'Source', value: source, options: SOURCES, allLabel: 'All Sources', onChange: setSource },
            { key: 'status', label: 'Status', value: status, options: STATUSES, allLabel: 'All Statuses', onChange: setStatus },
            { key: 'stage', label: 'Stage', value: stage, options: STAGE_FILTER, allLabel: 'All Processors', onChange: setStage },
          ]}
          actions={
            <>
              <IconButton
                label="Refresh"
                variant="outline"
                className={spin ? 'eod-spin' : undefined}
                onClick={() => {
                  setSpin(true);
                  setTimeout(() => setSpin(false), 600);
                }}
              >
                <RefreshCw size={16} />
              </IconButton>
              <Button block={false} disabled={!developer} title={developer ? undefined : 'Only a developer can add processors.'} onClick={() => setDialog({ type: 'choice' })}>
                <Plus size={16} />
                Add processor
              </Button>
            </>
          }
        />
        <p className="eod-count-line">
          Showing <b>{rows.length}</b> of <b>{processors.length}</b> EOD Processors · {shownAssigned} assigned · {rows.length - shownAssigned} not assigned
        </p>
        <DataTable
          compact
          columns={columns}
          rows={rows}
          pageSize={10}
          onRowClick={(p) => setDialog({ type: 'details', id: p.id })}
          rowClass={(p) => (p.status === 'Inactive' ? 'row-muted' : undefined)}
          empty={<EmptyState icon={rows.length === processors.length ? Cpu : SearchX} title="No processors match current criteria" description="Try adjusting your filters or search terms." />}
        />
      </Panel>

      {is('choice') && (
        <AddProcessorChoice
          onClose={close}
          onJar={() => setDialog({ type: 'jar' })}
          onPython={() => {
            close();
            navigate(PYTHON_NEW);
          }}
        />
      )}
      {is('jar') && <JarUploadModal replace={dialog.replace} onClose={close} />}
      {is('details') && subject && <ProcessorDetailsModal processor={subject} onClose={close} />}
      {is('submit') && subject && <SubmitModal processor={subject} onClose={close} />}
      {is('review') && subject && <ReviewModal processor={subject} onClose={close} />}
      {is('history') && subject && <VersionHistoryModal processor={subject} onClose={close} />}
      <ConfirmDialog
        open={is('delete') && Boolean(subject)}
        title={subject?.status === 'Draft' ? 'Delete draft?' : 'Delete processor?'}
        message={subject ? `'${subject.displayName}' will be removed from the catalog. This can’t be undone.` : ''}
        confirmLabel={subject?.status === 'Draft' ? 'Delete draft' : 'Delete processor'}
        onCancel={close}
        onConfirm={() => {
          deleteProcessor(subject.id);
          toast(`Processor '${subject.displayName}' removed from catalog and unlinked from stages.`);
          close();
        }}
      />
    </>
  );
}
