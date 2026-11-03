import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Cpu,
  GitBranch,
  GripVertical,
  Info,
  Layers,
  List,
  MoreHorizontal,
  Network,
  Pencil,
  Plus,
  Power,
  Rocket,
  Trash2,
  Undo2,
  X,
  Maximize,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import Panel from './Panel.jsx';
import Button from './Button.jsx';
import IconButton from './IconButton.jsx';
import Menu from './Menu.jsx';
import Callout from './Callout.jsx';
import FactCards from './FactCard.jsx';
import FilterSelect, { ALL } from './FilterSelect.jsx';
import EmptyState from './EmptyState.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import StatusPill from './StatusPill.jsx';
import { useToast } from './Toast.jsx';
import { AddStageModal, AssignProcessorsModal, DependenciesModal, EditStageModal, MoveStageModal, PublishModal, ProcessorInStageModal } from './EodStageDialogs.jsx';
import {
  MODE_LABEL,
  PIPELINE_IDS,
  depFor,
  depthOf,
  discardChanges,
  duplicateStage,
  getProcessor,
  issuesOf,
  moveStage,
  publicationStatus,
  publishPipeline,
  removeStage,
  setStageActive,
  setStageMode,
  stageNumber,
  unlinkProcessor,
  useEod,
} from '../data/eodSetup.js';
import { formatDateTime } from '../utils/format.js';

const dateOf = (iso) => formatDateTime(iso).split(' · ')[0];
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export default function EodPipelineTab({ pid, onPipeline, onManageChecks }) {
  const eod = useEod();
  const toast = useToast();
  const p = eod.pipelines.find((x) => x.id === pid);
  const pub = publicationStatus(p);
  const issues = issuesOf(p);
  const depth = useMemo(() => depthOf(p), [p]);
  const checksApplying = eod.checks.filter((c) => c.appliesTo.includes(pid) && c.isEnabled).length;

  const [view, setView] = useState('list');
  const [show, setShow] = useState(ALL);
  const [expanded, setExpanded] = useState(() => new Set());
  const [reorder, setReorder] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [publishIssues, setPublishIssues] = useState(null);
  const [showDesc, setShowDesc] = useState(false);
  const [drag, setDrag] = useState(null);

  const close = () => setDialog(null);
  const open = (type, stage, extra = {}) => setDialog({ type, stageId: stage?.id, ...extra });
  const toggle = (id) =>
    setExpanded((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const attention = p.stages.filter((s) => s.processorIds.length === 0).length;
  const configured = p.stages.length - attention;
  const visible = p.stages.map((s, i) => ({ s, i })).filter(({ s }) => (show === 'attention' ? s.processorIds.length === 0 : show === 'configured' ? s.processorIds.length > 0 : true));

  const tryMove = (from, to) => {
    const r = moveStage(pid, from, to);
    if (r.ok) toast('Pipeline execution sequence updated.');
    else toast(`Reorder blocked: ${r.conflicts[0].target.name} waits for ${r.conflicts[0].pre.name}, so it can't move above it.`, { tone: 'warning' });
  };

  const startPublish = () => {
    const found = issuesOf(p);
    if (found.list.length) return setPublishIssues(found.list);
    setPublishIssues(null);
    setDialog({ type: 'publish' });
  };
  const confirmPublish = () => {
    publishPipeline(pid);
    toast(`${pid} pipeline published.`);
    close();
  };

  const stageMenu = (s, i) => [
    { label: 'Move up', icon: ArrowUp, disabled: i === 0, onClick: () => tryMove(i, i - 1) },
    { label: 'Move down', icon: ArrowDown, disabled: i === p.stages.length - 1, onClick: () => tryMove(i, i + 1) },
    { label: 'Move to…', icon: ArrowRightLeft, onClick: () => open('move', s) },
    {
      label: 'Duplicate',
      icon: Copy,
      onClick: () => {
        duplicateStage(pid, s.id);
        toast(`Stage ${stageNumber(i)} (${s.name}) duplicated.`);
      },
    },
    { label: 'Edit stage details', icon: Pencil, divider: true, onClick: () => open('edit', s) },
    { label: 'Configure Dependencies', icon: GitBranch, onClick: () => open('deps', s) },
    s.status === 'Inactive'
      ? {
          label: 'Reactivate stage',
          icon: Power,
          onClick: () => {
            setStageActive(pid, s.id, true);
            toast(`Stage ${stageNumber(i)} (${s.name}) has been reactivated.`);
          },
        }
      : {
          label: 'Deactivate stage',
          icon: Power,
          onClick: () => {
            setStageActive(pid, s.id, false);
            toast(`Stage ${stageNumber(i)} (${s.name}) has been deactivated.`, { tone: 'warning' });
          },
        },
    { label: 'Remove', icon: Trash2, danger: true, divider: true, disabled: p.stages.length === 1, disabledReason: 'A pipeline must keep at least one stage.', onClick: () => open('remove', s) },
  ];

  const dialogStage = dialog?.stageId ? p.stages.find((s) => s.id === dialog.stageId) : null;
  const dialogIndex = dialogStage ? p.stages.indexOf(dialogStage) : -1;
  const leadingStarts = [];
  for (const s of p.stages) {
    if (depFor(p, s.id)) break;
    leadingStarts.push(stageNumber(leadingStarts.length));
  }

  return (
    <div className="eod-tab">
      {/* pipeline selector + publication status */}
      <section className="eod-bar">
        <div className="eod-pipes" role="radiogroup" aria-label="Pipeline">
          {PIPELINE_IDS.map((id) => {
            const x = eod.pipelines.find((y) => y.id === id);
            const st = publicationStatus(x);
            const needs = x.stages.filter((s) => s.processorIds.length === 0).length;
            return (
              <button key={id} type="button" role="radio" aria-checked={id === pid} className={`eod-pipe${id === pid ? ' is-active' : ''}`} onClick={() => onPipeline(id)}>
                <b>{x.name}</b>
                {st !== 'Published' && <span className="eod-pipe__dot" title={st === 'Draft' ? 'Draft' : 'Unpublished changes'} />}
                {needs > 0 && (
                  <span className="eod-pipe__attn" title={`${plural(needs, 'stage')} need attention`}>
                    {needs}
                  </span>
                )}
              </button>
            );
          })}
          <IconButton label={showDesc ? 'Hide description' : 'Show description'} className="icon-btn--sm" onClick={() => setShowDesc((v) => !v)}>
            <Info size={16} />
          </IconButton>
        </div>

        <div className="eod-bar__status">
          {pub === 'Draft' && (
            <>
              <span className="eod-bar__text">
                <StatusPill status="Draft" />
                {issues.list.length ? plural(issues.list.length, 'issue') : 'Ready to publish'}
              </span>
              <Button block={false} className="btn--sm" disabled={issues.empty.length > 0} title={issues.empty.length ? `Fix ${plural(issues.empty.length, 'issue')} to publish.` : undefined} onClick={startPublish}>
                <Rocket size={14} />
                Publish
              </Button>
            </>
          )}
          {pub === 'Published' && (
            <span className="eod-bar__text">
              <StatusPill status="Published" />
              {dateOf(p.publishedAt)} by {p.publishedBy}
            </span>
          )}
          {pub === 'UnpublishedChanges' && (
            <>
              <span className="eod-bar__text">
                <StatusPill status="Unpublished changes" />
                tonight's run uses the {dateOf(p.publishedAt)} version
              </span>
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => setDialog({ type: 'discard' })}>
                <Undo2 size={14} />
                Discard changes
              </Button>
              <Button block={false} className="btn--sm" disabled={issues.empty.length > 0} title={issues.empty.length ? `Fix ${plural(issues.empty.length, 'issue')} to publish.` : undefined} onClick={startPublish}>
                <Rocket size={14} />
                Publish
              </Button>
            </>
          )}
        </div>
        {showDesc && <p className="eod-bar__desc">{p.description}</p>}
        <p className="eod-bar__checks">
          {plural(checksApplying, 'pre-run check')} apply ·{' '}
          <button type="button" className="eod-link" onClick={() => onManageChecks(pid)}>
            Manage
          </button>
          {issues.empty.length > 0 && pub !== 'Published' && <span className="eod-bar__hint">Fix {plural(issues.empty.length, 'issue')} to publish.</span>}
        </p>
      </section>

      {publishIssues && (
        <Callout
          tone="danger"
          title={`Cannot publish ${pid} (${plural(publishIssues.length, 'issue')}):`}
          actions={
            <IconButton label="Dismiss" className="icon-btn--sm" onClick={() => setPublishIssues(null)}>
              <X size={15} />
            </IconButton>
          }
        >
          <ul className="eod-bullets">
            {publishIssues.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Callout>
      )}

      {p.stages.length === 0 ? (
        <Panel>
          <EmptyState icon={Layers} title="No Pipelines Configured" description="There are no active EOD pipelines configured in this environment." />
        </Panel>
      ) : (
        <>
          <FactCards
            facts={[
              { label: 'Pipeline Stages', value: p.stages.length, icon: Layers, tone: 'purple' },
              { label: 'Processors', value: p.stages.reduce((n, s) => n + s.processorIds.length, 0), icon: Cpu, tone: 'blue' },
              { label: 'Dependencies', value: p.dependencies.reduce((n, d) => n + d.dependsOnStageIds.length, 0), icon: GitBranch, tone: 'green' },
              { label: 'Readiness Status', value: attention ? `${attention} need attention` : 'All Configured', icon: attention ? AlertTriangle : CheckCircle2, tone: attention ? 'amber' : 'green' },
            ]}
          />

          {issues.conflicts.length > 0 && (
            <Callout
              tone="warning"
              title={`Stage order changed. Review ${plural(issues.conflicts.length, 'dependency relationship')} before validation.`}
              actions={
                <Button variant="neutral" block={false} className="btn--sm" onClick={() => open('deps', issues.conflicts[0].target)}>
                  Review Dependencies
                </Button>
              }
            >
              <ul className="eod-bullets">
                {issues.conflicts.map((c) => (
                  <li key={`${c.targetId}-${c.preId}`}>
                    Stage {c.targetNo} ({c.target.name}) is sequenced before prerequisite Stage {c.preNo} ({c.pre.name}).
                  </li>
                ))}
              </ul>
            </Callout>
          )}

          <Panel className="eod-stages-panel">
            <div className="eod-toolbar">
              <SegmentedControl
                label="View"
                options={[
                  { value: 'list', label: 'List', icon: List },
                  { value: 'flow', label: 'Flow diagram', icon: Network },
                ]}
                value={view}
                onChange={(v) => {
                  setView(v);
                  setReorder(false);
                }}
              />
              <FilterSelect
                label="Show"
                allLabel={`All stages (${p.stages.length})`}
                value={show}
                options={[
                  { value: 'attention', label: `Needs attention (${attention})` },
                  { value: 'configured', label: `Configured (${configured})` },
                ]}
                onChange={setShow}
              />
              <div className="eod-toolbar__end">
                {view === 'list' && (
                  <>
                    <Button variant="neutral" block={false} className="btn--sm" onClick={() => setExpanded(expanded.size === p.stages.length ? new Set() : new Set(p.stages.map((s) => s.id)))}>
                      {expanded.size === p.stages.length ? 'Collapse all' : 'Expand all'}
                    </Button>
                    <Button variant={reorder ? 'soft' : 'neutral'} block={false} className="btn--sm" onClick={() => setReorder((r) => !r)}>
                      <GripVertical size={14} />
                      {reorder ? 'Done reordering' : 'Reorder stages'}
                    </Button>
                  </>
                )}
                <Button block={false} className="btn--sm" onClick={() => setDialog({ type: 'add' })}>
                  <Plus size={14} />
                  Add Stage
                </Button>
              </div>
            </div>

            {view === 'list' ? (
              <ol className={`eod-stages${reorder ? ' is-reordering' : ''}`}>
                {leadingStarts.length > 1 && show === ALL && (
                  <li className="eod-group-hint">
                    <GitBranch size={14} />
                    Stages {leadingStarts.length === 2 ? leadingStarts.join(' & ') : `${leadingStarts.slice(0, -1).join(', ')} & ${leadingStarts.at(-1)}`} run together at pipeline start
                  </li>
                )}
                {visible.length === 0 && <li className="eod-stages__none">No stages match this filter.</li>}
                {visible.map(({ s, i }) => (
                  <StageRow
                    key={s.id}
                    pipeline={p}
                    stage={s}
                    index={i}
                    open={expanded.has(s.id)}
                    reorder={reorder}
                    dragging={drag === i}
                    onToggle={() => toggle(s.id)}
                    menu={stageMenu(s, i)}
                    onDialog={(type, extra) => open(type, s, extra)}
                    onMode={(mode) => {
                      setStageMode(pid, s.id, mode);
                      toast(`Stage ${stageNumber(i)} execution mode set to ${MODE_LABEL[mode]}.`);
                    }}
                    onUnlink={(procId) => {
                      unlinkProcessor(pid, s.id, procId);
                      toast(`Unlinked '${getProcessor(procId)?.displayName}' from Stage ${stageNumber(i)}.`);
                    }}
                    dragProps={{
                      draggable: reorder,
                      onDragStart: () => setDrag(i),
                      onDragEnd: () => setDrag(null),
                      onDragOver: (e) => reorder && e.preventDefault(),
                      onDrop: () => {
                        if (drag != null && drag !== i) tryMove(drag, i);
                        setDrag(null);
                      },
                    }}
                  />
                ))}
              </ol>
            ) : (
              <FlowDiagram pipeline={p} depth={depth} show={show} onFix={(s) => open('assign', s)} onDialog={(type, s) => open(type, s)} />
            )}
          </Panel>
        </>
      )}

      {dialog?.type === 'add' && <AddStageModal pipeline={p} onClose={close} />}
      {dialog?.type === 'edit' && dialogStage && <EditStageModal pipeline={p} stage={dialogStage} index={dialogIndex} onClose={close} />}
      {dialog?.type === 'move' && dialogStage && <MoveStageModal pipeline={p} index={dialogIndex} onClose={close} />}
      {dialog?.type === 'assign' && dialogStage && <AssignProcessorsModal pipeline={p} stage={dialogStage} index={dialogIndex} onClose={close} />}
      {dialog?.type === 'proc' && dialogStage && <ProcessorInStageModal pipeline={p} stage={dialogStage} index={dialogIndex} processorId={dialog.processorId} onClose={close} />}
      {dialog?.type === 'deps' && dialogStage && <DependenciesModal pipeline={p} stage={dialogStage} index={dialogIndex} onClose={close} />}
      {dialog?.type === 'publish' && <PublishModal pipeline={p} scheduleCount={eod.schedules.filter((x) => x.pipelineId === pid).length} onConfirm={confirmPublish} onClose={close} />}
      <ConfirmDialog
        open={dialog?.type === 'remove' && Boolean(dialogStage)}
        title={`Remove Stage ${stageNumber(dialogIndex)}?`}
        message={dialogStage ? `Are you sure you want to remove Stage ${stageNumber(dialogIndex)} (${dialogStage.name})? Its processors are unassigned and its dependencies are removed.` : ''}
        confirmLabel="Remove"
        onCancel={close}
        onConfirm={() => {
          removeStage(pid, dialogStage.id);
          toast(`Removed Stage ${stageNumber(dialogIndex)} (${dialogStage.name}) from pipeline.`);
          close();
        }}
      />
      <ConfirmDialog
        open={dialog?.type === 'discard'}
        title="Discard changes?"
        message={`Stages and dependencies go back to the ${p.publishedAt ? dateOf(p.publishedAt) : ''} published version.`}
        confirmLabel="Discard changes"
        onCancel={close}
        onConfirm={() => {
          discardChanges(pid);
          toast(`Reverted ${pid} to the ${dateOf(p.publishedAt)} published version.`);
          close();
        }}
      />
    </div>
  );
}

/* ---------- one stage in the list ---------- */

function StageRow({ pipeline, stage: s, index: i, open, reorder, dragging, onToggle, menu, onDialog, onMode, onUnlink, dragProps }) {
  const no = stageNumber(i);
  const dep = depFor(pipeline, s.id);
  const preIdx = dep ? dep.dependsOnStageIds.map((x) => pipeline.stages.findIndex((y) => y.id === x)).filter((x) => x >= 0).sort((a, b) => a - b) : [];
  const simplyFollows = preIdx.length === 1 && preIdx[0] === i - 1;
  const empty = s.processorIds.length === 0;
  const linear = s.executionMode === 'Sequential';

  return (
    <li id={`eod-stage-${s.id}`} className={`eod-stage${open ? ' is-open' : ''}${s.status === 'Inactive' ? ' is-inactive' : ''}${dragging ? ' is-dragging' : ''}`} {...dragProps}>
      <div className="eod-stage__row">
        {reorder && (
          <span className="eod-stage__grip" aria-hidden="true">
            <GripVertical size={16} />
          </span>
        )}
        <button type="button" className="eod-stage__toggle" aria-expanded={open} onClick={onToggle}>
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          <span className="eod-num">{no}</span>
          <span className="eod-stage__name">
            <b>{s.name}</b>
            <small>
              {plural(s.processorIds.length, 'processor')} · {linear ? 'run one after another' : 'run at the same time'}
            </small>
          </span>
        </button>
        {s.status === 'Inactive' && <span className="eod-tag">Inactive</span>}
        {s.status === 'Draft' && <span className="eod-tag">Draft</span>}
        {preIdx.length > 0 && !simplyFollows && <span className="eod-after">After {preIdx.map(stageNumber).join(' + ')}</span>}
        <span className="eod-stage__mode">{MODE_LABEL[s.executionMode]}</span>
        <span className="eod-stage__status">
          {s.status === 'Inactive' ? (
            <StatusPill status="Inactive" />
          ) : empty ? (
            <Button variant="soft" block={false} className="btn--sm" onClick={() => onDialog('assign')}>
              <Plus size={14} />
              Assign processors
            </Button>
          ) : (
            <StatusPill status="Configured" />
          )}
        </span>
        <Menu label={`Stage ${no} actions`} trigger={<MoreHorizontal size={17} />} triggerClassName="row-action" items={menu} />
      </div>

      {open && (
        <div className="eod-stage__body">
          {s.description && <p className="eod-stage__desc">{s.description}</p>}
          <p className="eod-runs-after">
            <span>Runs after:</span>
            {preIdx.length ? (
              preIdx.map((x) => (
                <span key={x} className="eod-chip">
                  {stageNumber(x)} · {pipeline.stages[x].name}
                </span>
              ))
            ) : (
              <em>None (runs at pipeline start)</em>
            )}
            {dep && <span className="eod-cond">{dep.executionCondition === 'On Success' ? 'Only if all succeed' : dep.executionCondition === 'On Complete' ? 'Also if some finish with warnings' : 'Strict zero defect'}</span>}
          </p>

          <div className="eod-procs-head">
            <h4>Processors ({s.processorIds.length})</h4>
            <SegmentedControl size="sm" label="Execution" options={[{ value: 'Sequential', label: 'Linear' }, { value: 'Parallel', label: 'Parallel' }]} value={s.executionMode} onChange={onMode} />
            <Button variant="outline" block={false} className="btn--sm" onClick={() => onDialog('proc')}>
              <Plus size={14} />
              Add Processor
            </Button>
          </div>

          {empty ? (
            <div className="eod-stage__empty">
              <b>No processors assigned</b>
              <span>Assign at least one registered processor to configure this stage.</span>
              <Button variant="soft" block={false} className="btn--sm" onClick={() => onDialog('assign')}>
                Assign processors
              </Button>
            </div>
          ) : (
            <ol className={`eod-procs${linear ? ' is-linear' : ''}`}>
              {s.processorIds.map((id, k) => {
                const proc = getProcessor(id);
                if (!proc) return null;
                const cfg = s.processorConfigs?.[id] ?? { failPolicy: 'stop', retryCount: 2 };
                return (
                  <li key={id} className="eod-proc">
                    {linear ? <span className="eod-proc__step">{k + 1}</span> : <span className="eod-proc__par" aria-hidden="true" />}
                    <span className="eod-proc__name" title={`${proc.technicalName} · ${proc.detectedType} · ${proc.source}`}>
                      <b>{proc.displayName}</b>
                      {proc.isCustom && <span className="eod-tag">Custom</span>}
                      {proc.status !== 'Active' && <StatusPill status={proc.status} />}
                    </span>
                    <span className="eod-proc__policy">{cfg.failPolicy === 'stop' ? 'Stop stage' : 'Flag & continue'}</span>
                    <span className="eod-proc__retries">{cfg.retryCount} {cfg.retryCount === 1 ? 'retry' : 'retries'}</span>
                    <IconButton label={`Edit ${proc.displayName} in this stage`} className="icon-btn--sm" onClick={() => onDialog('proc', { processorId: id })}>
                      <Pencil size={15} />
                    </IconButton>
                    <IconButton label={`Remove ${proc.displayName} from this stage`} className="icon-btn--sm eod-danger-icon" onClick={() => onUnlink(id)}>
                      <Trash2 size={15} />
                    </IconButton>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="eod-stage__foot">
            <button type="button" className="eod-link" onClick={() => onDialog('edit')}>
              <Pencil size={13} />
              Edit stage
            </button>
            <button type="button" className="eod-link" onClick={() => onDialog('deps')}>
              <GitBranch size={13} />
              Configure dependencies
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/* ---------- flow diagram: columns by dependency depth ---------- */

const ZOOMS = [0.5, 0.6, 0.75, 0.9, 1, 1.15, 1.3];

// Shown inside a frame that scrolls both ways (drag the background to pan, Ctrl + scroll or the buttons to zoom).
// Clicking a stage opens it in place to show its processors.
function FlowDiagram({ pipeline, depth, show, onFix, onDialog }) {
  const [zoom, setZoom] = useState(1);
  const [open, setOpen] = useState(() => new Set());
  const frameRef = useRef(null);
  const pan = useRef(null);
  const max = Math.max(0, ...Object.values(depth));
  const columns = Array.from({ length: max + 1 }, (_, d) =>
    pipeline.stages
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => depth[s.id] === d)
      .filter(({ s }) => (show === 'attention' ? s.processorIds.length === 0 : show === 'configured' ? s.processorIds.length > 0 : true))
  );
  const step = (dir) => setZoom((z) => ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(z) + dir))]);
  const toggle = (id) =>
    setOpen((o) => {
      const n = new Set(o);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  // Ctrl + wheel zooms the diagram, not the page
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      step(e.deltaY > 0 ? -1 : 1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const onPointerDown = (e) => {
    if (e.button !== 0 || e.target.closest('.eod-flow-card, button')) return;
    pan.current = { x: e.clientX, y: e.clientY, left: frameRef.current.scrollLeft, top: frameRef.current.scrollTop };
    frameRef.current.classList.add('is-panning');
  };
  const onPointerMove = (e) => {
    if (!pan.current) return;
    frameRef.current.scrollLeft = pan.current.left - (e.clientX - pan.current.x);
    frameRef.current.scrollTop = pan.current.top - (e.clientY - pan.current.y);
  };
  const endPan = () => {
    pan.current = null;
    frameRef.current?.classList.remove('is-panning');
  };

  return (
    <div className="eod-flow-wrap">
      <div className="eod-flow-tools">
        <span className="eod-flow-tools__hint">Drag to move around · Ctrl + scroll to zoom</span>
        <div className="eod-zoom" role="group" aria-label="Zoom">
          <IconButton label="Zoom out" className="icon-btn--sm" disabled={zoom === ZOOMS[0]} onClick={() => step(-1)}>
            <ZoomOut size={16} />
          </IconButton>
          <button type="button" className="eod-zoom__value" title="Reset to 100%" onClick={() => setZoom(1)}>
            {Math.round(zoom * 100)}%
          </button>
          <IconButton label="Zoom in" className="icon-btn--sm" disabled={zoom === ZOOMS.at(-1)} onClick={() => step(1)}>
            <ZoomIn size={16} />
          </IconButton>
          <IconButton label="Fit to frame" className="icon-btn--sm" onClick={() => {
            const el = frameRef.current;
            const inner = el?.firstElementChild;
            if (!inner) return;
            const ratio = (el.clientWidth - 24) / (inner.scrollWidth / zoom);
            setZoom(ZOOMS.reduce((best, z) => (z <= ratio ? z : best), ZOOMS[0]));
          }}>
            <Maximize size={15} />
          </IconButton>
        </div>
      </div>
      <div ref={frameRef} className="eod-flow-frame" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endPan} onPointerLeave={endPan}>
        <div className="eod-flow" style={{ zoom }}>
          {columns.map((col, d) => (
            <div key={d} className="eod-flow__col-wrap">
              {d > 0 && (
                <span className="eod-flow__arrow" aria-hidden="true">
                  <ArrowRight size={16} />
                </span>
              )}
              <div className="eod-flow__col">
                <header>
                  <b>{d === 0 ? 'Pipeline start' : `Phase ${d + 1}`}</b>
                  {col.length > 1 && <span className="eod-tag eod-tag--purple">Simultaneous ({col.length})</span>}
                  <small>{d === 0 ? 'No prerequisites' : `After phase ${d}`}</small>
                </header>
                {col.map(({ s, i }) => {
                  const dep = depFor(pipeline, s.id);
                  const empty = s.processorIds.length === 0;
                  const isOpen = open.has(s.id);
                  const linear = s.executionMode === 'Sequential';
                  return (
                    <div key={s.id} className={`eod-flow-card${empty ? ' needs-attention' : ''}${s.status === 'Inactive' ? ' is-inactive' : ''}${isOpen ? ' is-open' : ''}`}>
                      <button type="button" className="eod-flow-card__head" aria-expanded={isOpen} onClick={() => toggle(s.id)}>
                        <span className="eod-num">{stageNumber(i)}</span>
                        <b>{s.name}</b>
                        {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                      </button>
                      <div className="eod-flow-card__row">
                        <StatusPill status={s.status === 'Inactive' ? 'Inactive' : empty ? 'Needs attention' : 'Configured'} />
                        <small className="eod-flow-card__meta">
                          {plural(s.processorIds.length, 'processor')} · {linear ? 'linear' : 'parallel'}
                        </small>
                      </div>
                      {dep && (
                        <div className="eod-flow-card__deps">
                          <span>Depends on:</span>
                          {dep.dependsOnStageIds.map((x) => (
                            <span key={x} className="eod-chip">
                              {stageNumber(pipeline.stages.findIndex((y) => y.id === x))}
                            </span>
                          ))}
                        </div>
                      )}
                      {isOpen && (
                        <div className="eod-flow-card__body">
                          {s.description && <p>{s.description}</p>}
                          {empty ? (
                            <p className="eod-flow-card__empty">No processors assigned</p>
                          ) : (
                            <>
                              <small className="eod-flow-card__rule">{linear ? 'Run one after another' : 'Run at the same time'}</small>
                              <ol className={`eod-flow-procs${linear ? ' is-linear' : ' is-parallel'}`}>
                                {s.processorIds.map((id, k) => {
                                  const proc = getProcessor(id);
                                  if (!proc) return null;
                                  const cfg = s.processorConfigs?.[id] ?? { failPolicy: 'stop', retryCount: 2 };
                                  return (
                                    <li key={id} title={`${proc.technicalName} · ${cfg.failPolicy === 'stop' ? 'Stop stage' : 'Flag & continue'} · ${cfg.retryCount} ${cfg.retryCount === 1 ? 'retry' : 'retries'}`}>
                                      <span className="eod-flow-procs__mark">{linear ? k + 1 : ''}</span>
                                      <span>{proc.displayName}</span>
                                    </li>
                                  );
                                })}
                              </ol>
                            </>
                          )}
                          <div className="eod-flow-card__actions">
                            <button type="button" className="eod-link" onClick={() => onDialog(empty ? 'assign' : 'proc', s)}>
                              <Plus size={13} />
                              {empty ? 'Assign processors' : 'Add Processor'}
                            </button>
                            <button type="button" className="eod-link" onClick={() => onDialog('deps', s)}>
                              <GitBranch size={13} />
                              Dependencies
                            </button>
                          </div>
                        </div>
                      )}
                      {empty && !isOpen && (
                        <Button variant="soft" block={false} className="btn--sm" onClick={() => onFix(s)}>
                          Fix
                        </Button>
                      )}
                    </div>
                  );
                })}
                {col.length === 0 && <p className="eod-flow__none">No stages match this filter.</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
