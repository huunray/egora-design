import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Check, Clock, GripVertical, Info, Maximize2, Minimize2, PanelLeftClose, PanelLeftOpen, Pencil, Plus, Scan, Search, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { PALETTE_ABOUT, PALETTE_TYPES, findStepType, triggerLabel } from '../config/businessProcess.js';
import { blockIssues, flatBlocks, insertAt, moveBlock, moveBlockTo, newBlock, removeBlock, siblingInfo, updateBlock } from '../data/bpBlocks.js';
import BlockSettings from './BpBlockSettings.jsx';
import { STEP_FAMILY } from '../config/bpPanel.js';
import { StepIcon, stepLine } from './BpViewers.jsx';
import './BpBuilder.css';

/*
 * The workflow builder (Business Process › Workflows › a product › an action):
 *   Palette     "Add to workflow": the ten blocks. Drag one onto the canvas, or click it to enter placement mode and
 *               click a drop point.
 *   Canvas      the workflow top to bottom, "Start" to "End"; a + between blocks inserts one there; blocks can be
 *               dragged to reorder (into or out of paths). Zoom, fit, find a step, drag empty space to pan.
 *   ListView    the List view: the same workflow as rows, with drag and drop, the palette, + menus and paths.
 *   PropsPanel  the selected block's settings on the right, Remove block and Done at the bottom.
 */

const typeLabel = (type) => (type === 'api' ? 'System step' : findStepType(type)?.label ?? type);
const ZOOMS = [0.5, 0.6, 0.75, 0.9, 1, 1.1, 1.25, 1.5];

// what is being dragged (dataTransfer can't be read while dragging over a drop point)
let dragging = null; // { type } | { move: blockId }

/* ---------- card lines ---------- */


// the one-line summary under a block's name (§1.3 of the panel document)
const cardLines = (b) => [['', stepLine(b)]];
const SLA_SHORT = { minutes: 'm', hours: 'h', days: 'd', 'business days': 'bd' };
const slaText = (b) => (b.type === 'participant' && b.settings?.sla ? `${b.settings.sla} ${SLA_SHORT[b.settings.slaUnit] ?? 'h'}` : null);

/* ======================================================================
 * Palette
 * ==================================================================== */

// the page is zoomed (html { zoom }); fixed popovers placed from getBoundingClientRect divide by it
const zoomOf = () => parseFloat(getComputedStyle(document.documentElement).zoom) || 1;

// compact = the icon rail (full screen starts with it); the toggle at the top opens it to names and back
export function Palette({ compact = false, placing, onPlace, onToggle }) {
  const [tip, setTip] = useState(null); // { type, left, top } while hovering an icon on the rail
  const show = (e, type) => {
    if (!compact) return;
    const z = zoomOf();
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ type, left: (r.right + 10) / z, top: (r.top + r.height / 2) / z });
  };
  return (
    <aside className={`bpb-palette${compact ? ' bpb-palette--rail' : ''}`} aria-label="Add to workflow">
      <div className="bpb-palette__head">
        {!compact && <h3 className="bpb-palette__title">Add to workflow</h3>}
        {onToggle && (
          <button type="button" className="bpb-palette__toggle" aria-label={compact ? 'Show block names' : 'Collapse to icons'} title={compact ? 'Show block names' : 'Collapse to icons'} onClick={onToggle}>
            {compact ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
        )}
      </div>
      <div className="bpb-palette__list">
        {PALETTE_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            draggable
            className={`bpb-block${placing === type ? ' is-placing' : ''}`}
            aria-label={compact ? typeLabel(type) : undefined}
            aria-pressed={placing === type}
            onMouseEnter={(e) => show(e, type)}
            onMouseLeave={() => setTip(null)}
            onFocus={(e) => show(e, type)}
            onBlur={() => setTip(null)}
            onDragStart={(e) => {
              setTip(null);
              dragging = { type };
              e.dataTransfer.effectAllowed = 'copy';
              e.dataTransfer.setData('text/plain', type);
            }}
            onDragEnd={() => (dragging = null)}
            onClick={() => onPlace(placing === type ? null : type)}
          >
            {!compact && <GripVertical size={13} className="bpb-block__grip" />}
            <StepIcon type={type} size={14} />
            {!compact && (
              <span className="bpb-block__text">
                <b>{typeLabel(type)}</b>
                <small>{PALETTE_ABOUT[type]}</small>
              </span>
            )}
          </button>
        ))}
      </div>
      {tip && compact && (
        <div className="bpb-tip" role="tooltip" style={{ left: tip.left, top: tip.top }}>
          <b>{typeLabel(tip.type)}</b>
          <small>{PALETTE_ABOUT[tip.type]}</small>
        </div>
      )}
    </aside>
  );
}

/* ======================================================================
 * Canvas
 * ==================================================================== */

export function Canvas({ def, onChange, sel, onSelect, placing, onPlaced, full, onFull, onStart, readOnly = false }) {
  const frame = useRef(null);
  const findRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [find, setFind] = useState('');
  const [hint, setHint] = useState(true);
  const [dragOn, setDragOn] = useState(false);
  const pan = useRef(null);
  const blocks = def.blocks;
  const needle = find.trim().toLowerCase();
  const matches = needle ? flatBlocks(blocks).filter(({ block }) => (block.name || '').toLowerCase().includes(needle)) : [];

  const step = (dir) => setZoom((z) => ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(z) + dir))] ?? 1);
  const fit = () => {
    const el = frame.current;
    const stage = el?.querySelector('.bpb-stage');
    if (!el || !stage) return;
    const w = stage.scrollWidth / zoom;
    const h = stage.scrollHeight / zoom;
    const ratio = Math.min((el.clientWidth - 40) / w, (el.clientHeight - 40) / h);
    setZoom(ZOOMS.reduce((best, z) => (z <= ratio ? z : best), ZOOMS[0]));
  };

  // keyboard: Ctrl/⌘ + − 0 zoom, "/" finds a step
  useEffect(() => {
    const key = (e) => {
      const typing = /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) return e.preventDefault(), step(1);
      if ((e.ctrlKey || e.metaKey) && e.key === '-') return e.preventDefault(), step(-1);
      if ((e.ctrlKey || e.metaKey) && e.key === '0') return e.preventDefault(), setZoom(1);
      if (e.key === '/' && !typing) return e.preventDefault(), findRef.current?.focus();
      return undefined;
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  // Ctrl + wheel zooms the canvas, not the page
  useEffect(() => {
    const el = frame.current;
    if (!el) return undefined;
    const wheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      step(e.deltaY > 0 ? -1 : 1);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  // the first match comes into view
  useEffect(() => {
    if (!matches.length) return;
    frame.current?.querySelector(`[data-block="${matches[0].block.id}"]`)?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
  }, [needle]); // eslint-disable-line react-hooks/exhaustive-deps

  // drag empty space to move around
  const down = (e) => {
    if (e.button !== 0 || e.target.closest('button, input, .bpb-card, .bpb-tools, a')) return;
    pan.current = { x: e.clientX, y: e.clientY, left: frame.current.scrollLeft, top: frame.current.scrollTop };
    frame.current.classList.add('is-panning');
  };
  const move = (e) => {
    if (!pan.current) return;
    frame.current.scrollLeft = pan.current.left - (e.clientX - pan.current.x);
    frame.current.scrollTop = pan.current.top - (e.clientY - pan.current.y);
  };
  const up = () => {
    pan.current = null;
    frame.current?.classList.remove('is-panning');
  };

  const drop = (where, index) => {
    const d = dragging;
    dragging = null;
    setDragOn(false);
    if (d?.move) return onChange(moveBlockTo(blocks, d.move, where, index));
    const type = d?.type ?? placing;
    if (!type) return undefined;
    const b = newBlock(type === 'api' ? 'system' : type, typeLabel(type));
    onChange(insertAt(blocks, where, index, b));
    onPlaced?.();
    onSelect(b.id);
    return undefined;
  };
  const ctx = { blocks, sel, onSelect, onChange, drop, placing: Boolean(placing), matches: new Set(matches.map((m) => m.block.id)), readOnly };
  const wide = def.wideEvent;

  return (
    <div
      ref={frame}
      className={`bpb-canvas${placing ? ' is-placing' : ''}${dragOn ? ' is-dragging' : ''}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerLeave={up}
      onDragEnter={() => dragging && setDragOn(true)}
      onDragEnd={() => setDragOn(false)}
      onDrop={() => setDragOn(false)}
      onClick={(e) => e.target === e.currentTarget && onSelect(null)}
    >
      <div className="bpb-tools" onPointerDown={(e) => e.stopPropagation()}>
        <label className={`bpb-find${needle && !matches.length ? ' is-none' : ''}`}>
          <Search size={14} />
          <input ref={findRef} value={find} placeholder="Find a step" aria-label="Find a step" onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setFind('')} />
          {needle ? <small>{matches.length}</small> : <kbd>/</kbd>}
        </label>
        <div className="bpb-zoom" role="group" aria-label="Zoom">
          <button type="button" aria-label="Zoom out" title="Zoom out (Ctrl −)" disabled={zoom === ZOOMS[0]} onClick={() => step(-1)}>
            <ZoomOut size={15} />
          </button>
          <button type="button" className="bpb-zoom__pct" title="Reset to 100% (Ctrl 0)" onClick={() => setZoom(1)}>
            {Math.round(zoom * 100)}%
          </button>
          <button type="button" aria-label="Zoom in" title="Zoom in (Ctrl +)" disabled={zoom === ZOOMS.at(-1)} onClick={() => step(1)}>
            <ZoomIn size={15} />
          </button>
          <span className="bpb-zoom__rule" />
          <button type="button" className="bpb-zoom__fit" title="Fit the whole workflow on screen" onClick={fit}>
            <Scan size={14} /> Fit
          </button>
        </div>
        <button type="button" className={`bpb-fullbtn${full ? ' is-on' : ''}`} aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen (Esc)' : 'Full screen'} onClick={() => onFull(!full)}>
          {full ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
      </div>

      {placing && (
        <div className="bpb-placing" role="status">
          <StepIcon type={placing} size={13} />
          Click a <b>+</b> to place the {typeLabel(placing)}
          <button type="button" aria-label="Stop placing" onClick={() => onPlaced?.()}>
            <X size={13} />
          </button>
        </div>
      )}

      <div className="bpb-stage" style={{ zoom }}>
        {wide?.on && (
          <span className="bpb-wide">
            <Info size={13} />
            At any point: if {wide.name || 'an event'} → {wide.target === 'Stop and exit' ? 'stop' : wide.target.toLowerCase()}
          </span>
        )}
        <div className="bpb-node bpb-node--start">
          <span className="bpb-node__dot">
            <Check size={16} strokeWidth={2.5} />
          </span>
          <b>Start</b>
          <button type="button" className="bpb-trigger" title="Change how it starts" disabled={readOnly} onClick={onStart}>
            {def.trigger === 'message' && def.messages?.length ? `A message arrives: ${def.messages.join(', ')}` : triggerLabel(def.trigger)}
          </button>
        </div>
        <Lane list={blocks} where={null} ctx={ctx} />
        <div className="bpb-node bpb-node--end">
          <span className="bpb-node__dot">
            <Check size={16} strokeWidth={2.5} />
          </span>
          <b>End</b>
        </div>
      </div>

      {hint && (
        <div className="bpb-hint">
          Pinch, or hold <kbd>Ctrl</kbd> / <kbd>⌘</kbd> and scroll to zoom · drag empty space to move around
          <button type="button" aria-label="Hide this tip" onClick={() => setHint(false)}>
            <X size={12} />
          </button>
        </div>
      )}
    </div>
  );
}

// one column of blocks with a drop point before each and after the last
function Lane({ list, where, ctx }) {
  return (
    <div className="bpb-lane">
      {list.map((b, i) => (
        <div key={b.id} className="bpb-lane__item">
          <DropPoint where={where} index={i} ctx={ctx} />
          <BlockCard b={b} ctx={ctx} />
        </div>
      ))}
      <DropPoint where={where} index={list.length} ctx={ctx} last />
    </div>
  );
}

function DropPoint({ where, index, ctx, last = false }) {
  const [over, setOver] = useState(false);
  const [menu, setMenu] = useState(false);
  if (ctx.readOnly) return <span className="bpb-wire" />;
  return (
    <div
      className={`bpb-drop${over ? ' is-over' : ''}${ctx.placing ? ' is-target' : ''}${last ? ' is-last' : ''}`}
      onDragOver={(e) => {
        if (!dragging) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = dragging.move ? 'move' : 'copy';
        if (!over) setOver(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        ctx.drop(where, index);
      }}
    >
      <span className="bpb-wire" />
      {ctx.placing ? (
        <button type="button" className="bpb-drop__zone" onClick={() => ctx.drop(where, index)}>
          Drop step here
        </button>
      ) : (
        <button type="button" className={`bpb-drop__plus${menu ? ' is-open' : ''}`} aria-label="Add a block here" title="Add a block here" onClick={() => setMenu((m) => !m)}>
          {menu ? <X size={11} /> : <Plus size={11} />}
        </button>
      )}
      {menu && !ctx.placing && (
        <div className="bpb-mini" role="menu" onMouseLeave={() => setMenu(false)}>
          {PALETTE_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              role="menuitem"
              onClick={() => {
                setMenu(false);
                const b = newBlock(t, typeLabel(t));
                ctx.onChange(insertAt(ctx.blocks, where, index, b));
                ctx.onSelect(b.id);
              }}
            >
              <StepIcon type={t} size={12} />
              {typeLabel(t)}
            </button>
          ))}
        </div>
      )}
      <span className="bpb-wire bpb-wire--arrow" />
    </div>
  );
}

function BlockCard({ b, ctx }) {
  const issues = ctx.readOnly ? [] : blockIssues(b);
  const active = ctx.sel === b.id;
  const lines = cardLines(b).filter(([, v]) => v);
  const sla = slaText(b);
  const fallback = b.settings?.fallback;
  return (
    <div className="bpb-unit">
      <div
        data-block={b.id}
        role="button"
        tabIndex={0}
        draggable={!ctx.readOnly}
        className={`bpb-card bpb-card--${findStepType(b.type === 'api' ? 'system' : b.type)?.tone ?? 'slate'}${active ? ' is-active' : ''}${issues.length ? ' has-issue' : ''}${ctx.matches.has(b.id) ? ' is-match' : ''}`}
        onDragStart={(e) => {
          e.stopPropagation();
          dragging = { move: b.id };
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', b.id);
        }}
        onDragEnd={() => (dragging = null)}
        onClick={(e) => {
          e.stopPropagation();
          ctx.onSelect(active ? null : b.id);
        }}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), ctx.onSelect(active ? null : b.id))}
      >
        <span className="bpb-card__head">
          {!ctx.readOnly && <GripVertical size={12} className="bpb-card__grip" />}
          <span className="bpb-card__type">{typeLabel(b.type)}</span>
          <StepIcon type={b.type} size={14} />
        </span>
        <b className="bpb-card__name">{b.name || <i>Unnamed step</i>}</b>
        {lines.length > 0 && (
          <dl className="bpb-card__lines">
            {lines.map(([k, v]) => (
              <div key={k || v}>
                {k && <dt>{k}</dt>}
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {(sla || issues.length > 0) && (
          <span className="bpb-card__foot">
            {sla && (
              <span>
                <Clock size={12} /> {sla}
              </span>
            )}
            {issues.length > 0 && (
              <span className="bpb-card__issue" title={issues.join(' · ')}>
                <AlertTriangle size={12} /> {issues.length} to fix
              </span>
            )}
          </span>
        )}
      </div>

      {b.paths && (
        <div className={`bpb-branch bpb-branch--${b.type}`}>
          {b.paths.map((p) => (
            <div key={p.id} className="bpb-path">
              <span className="bpb-path__tag">
                {p.name || 'Unnamed path'}
                {fallback === p.id && <em> · otherwise</em>}
              </span>
              <Lane list={p.blocks} where={{ path: p.id }} ctx={ctx} />
            </div>
          ))}
          {b.paths.length === 0 && <p className="bpb-none">No paths yet</p>}
        </div>
      )}
      {b.blocks && (
        <div className="bpb-branch bpb-branch--repeat">
          <div className="bpb-path">
            <span className="bpb-path__tag">For each item</span>
            <Lane list={b.blocks} where={{ inner: b.id }} ctx={ctx} />
          </div>
        </div>
      )}
    </div>
  );
}

/* ======================================================================
 * List view: the same workflow as rows, with everything the flow can do. Drag a block in from the palette (or click
 * it, then click between rows), drag rows to reorder (into or out of paths), + adds a block below a row or at the end
 * of a path, a row opens its settings on the right.
 * ==================================================================== */

// the rows of one lane: each block, then (Decision / Parallel / Repeat) its paths with their steps and "Add step"
function laneRows(list, where, depth, out) {
  list.forEach((b, index) => {
    out.push({ kind: 'block', key: b.id, b, where, index, depth });
    if (b.paths) {
      if (!b.paths.length) out.push({ kind: 'none', key: `${b.id}-none`, depth: depth + 1 });
      b.paths.forEach((p) => {
        const w = { path: p.id };
        out.push({ kind: 'path', key: p.id, label: p.name || 'Unnamed path', other: b.settings?.fallback === p.id, tone: b.type, where: w, depth: depth + 1 });
        laneRows(p.blocks, w, depth + 1, out);
        out.push({ kind: 'add', key: `${p.id}-add`, where: w, index: p.blocks.length, depth: depth + 1 });
      });
    }
    if (b.blocks) {
      const w = { inner: b.id };
      out.push({ kind: 'path', key: `${b.id}-each`, label: 'For each item', tone: 'repeat', where: w, depth: depth + 1 });
      laneRows(b.blocks, w, depth + 1, out);
      out.push({ kind: 'add', key: `${b.id}-add`, where: w, index: b.blocks.length, depth: depth + 1 });
    }
  });
  return out;
}

// where a drop (or a click while placing) on a row lands: { pos, where, index }
function spotOf(row, e) {
  if (row.kind === 'add') return { pos: 'over', where: row.where, index: row.index };
  if (row.kind === 'path') return { pos: 'after', where: row.where, index: 0 };
  if (row.kind === 'start') return { pos: 'after', where: null, index: 0 };
  if (row.kind !== 'block') return null;
  // a block with paths only takes "before": "after" would read as into its first path
  const r = e.currentTarget.getBoundingClientRect();
  const after = !row.b.paths && !row.b.blocks && e.clientY > r.top + r.height / 2;
  return after ? { pos: 'after', where: row.where, index: row.index + 1 } : { pos: 'before', where: row.where, index: row.index };
}

const Indent = ({ depth }) => (depth ? <span className="bpl-indent" style={{ width: depth * 20 }} /> : null);

export function ListView({ def, onChange, sel, onSelect, placing, onPlaced, full, onFull, onStart }) {
  const findRef = useRef(null);
  const menuRef = useRef(null);
  const [find, setFind] = useState('');
  const [mark, setMark] = useState(null); // { key, pos } the row where a drop or placement would land
  const [dragOn, setDragOn] = useState(false);
  const [menu, setMenu] = useState(null); // { where, index, left, top | bottom } the block menu from a +
  const blocks = def.blocks;
  const needle = find.trim().toLowerCase();
  const matches = new Set(needle ? flatBlocks(blocks).filter(({ block }) => (block.name || '').toLowerCase().includes(needle)).map(({ block }) => block.id) : []);
  const rows = [{ kind: 'start', key: 'start' }, ...laneRows(blocks, null, 0, []), { kind: 'add', key: 'end-add', where: null, index: blocks.length, depth: 0 }, { kind: 'end', key: 'end' }];
  const wide = def.wideEvent;

  // "/" finds a step
  useEffect(() => {
    const key = (e) => {
      const typing = /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable;
      if (e.key === '/' && !typing) {
        e.preventDefault();
        findRef.current?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  // the first match comes into view
  useEffect(() => {
    const first = [...matches][0];
    if (first) document.querySelector(`[data-row="${first}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [needle]); // eslint-disable-line react-hooks/exhaustive-deps

  // the block menu closes on a click elsewhere or Esc
  useEffect(() => {
    if (!menu) return undefined;
    const away = (e) => !menuRef.current?.contains(e.target) && !e.target.closest('[data-addmenu]') && setMenu(null);
    const esc = (e) => e.key === 'Escape' && (e.stopPropagation(), setMenu(null));
    document.addEventListener('mousedown', away);
    window.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', away);
      window.removeEventListener('keydown', esc, true);
    };
  }, [menu]);

  const put = (where, index, type) => {
    const b = newBlock(type === 'api' ? 'system' : type, typeLabel(type));
    onChange(insertAt(blocks, where, index, b));
    onSelect(b.id);
  };
  const land = (s) => {
    const d = dragging;
    dragging = null;
    setMark(null);
    setDragOn(false);
    if (d?.move) return onChange(moveBlockTo(blocks, d.move, s.where, s.index));
    const type = d?.type ?? placing;
    if (!type) return undefined;
    put(s.where, s.index, type);
    onPlaced?.();
    return undefined;
  };
  const markAt = (row, s) => (mark?.key !== row.key || mark.pos !== s.pos) && setMark({ key: row.key, pos: s.pos });
  const openMenu = (e, where, index) => {
    if (menu && menu.where === where && menu.index === index) return setMenu(null);
    const z = zoomOf();
    const r = e.currentTarget.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, window.innerWidth - 328 * z)) / z;
    const below = window.innerHeight - r.bottom > 230 * z;
    return setMenu({ where, index, left, ...(below ? { top: (r.bottom + 4) / z } : { bottom: (window.innerHeight - r.top + 4) / z }) });
  };

  // drag over / drop / placement events shared by every row that takes a drop
  const dropEvents = (row) => ({
    onDragOver: (e) => {
      if (!dragging) return;
      const s = spotOf(row, e);
      if (!s) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = dragging.move ? 'move' : 'copy';
      markAt(row, s);
    },
    onDrop: (e) => {
      const s = spotOf(row, e);
      if (!s) return;
      e.preventDefault();
      e.stopPropagation();
      land(s);
    },
    onMouseMove: placing
      ? (e) => {
          const s = spotOf(row, e);
          if (s) markAt(row, s);
        }
      : undefined,
  });
  const rowClass = (row, extra = '') => `bpl-row bpl-row--${row.kind}${mark?.key === row.key ? ` is-${mark.pos}` : ''}${extra}`;

  const renderRow = (row) => {
    if (row.kind === 'start' || row.kind === 'end') {
      const start = row.kind === 'start';
      return (
        <tr key={row.key} className={rowClass(row)} {...(start ? dropEvents(row) : {})} onClick={start && placing ? (e) => land(spotOf(row, e)) : undefined}>
          <td />
          <td colSpan={6}>
            <span className="bpl-step">
              <span className={`bpl-dot bpl-dot--${row.kind}`}>
                <Check size={11} strokeWidth={3} />
              </span>
              <b className="bpl-node">{start ? 'Start' : 'End'}</b>
              {start && (
                <button
                  type="button"
                  className="bpb-trigger"
                  title="Change how it starts"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStart();
                  }}
                >
                  {def.trigger === 'message' && def.messages?.length ? `A message arrives: ${def.messages.join(', ')}` : triggerLabel(def.trigger)}
                </button>
              )}
              {start && wide?.on && (
                <span className="bpl-wide">
                  <Info size={12} />
                  At any point: if {wide.name || 'an event'} → {wide.target === 'Stop and exit' ? 'stop' : wide.target.toLowerCase()}
                </span>
              )}
            </span>
          </td>
        </tr>
      );
    }
    if (row.kind === 'none') {
      return (
        <tr key={row.key} className={rowClass(row)}>
          <td />
          <td colSpan={6}>
            <span className="bpl-step">
              <Indent depth={row.depth} />
              <span className="bpb-none">No paths yet · add them in the block’s settings</span>
            </span>
          </td>
        </tr>
      );
    }
    if (row.kind === 'path') {
      return (
        <tr key={row.key} className={rowClass(row)} {...dropEvents(row)} onClick={placing ? (e) => land(spotOf(row, e)) : undefined}>
          <td />
          <td colSpan={6}>
            <span className="bpl-step">
              <Indent depth={row.depth} />
              <span className={`bpb-path__tag bpl-tag--${row.tone}`}>
                {row.label}
                {row.other && <em> · otherwise</em>}
              </span>
            </span>
          </td>
        </tr>
      );
    }
    if (row.kind === 'add') {
      return (
        <tr key={row.key} className={rowClass(row)} {...dropEvents(row)}>
          <td />
          <td colSpan={6}>
            <span className="bpl-step">
              <Indent depth={row.depth} />
              <button
                type="button"
                data-addmenu
                className={`bpl-add${menu && menu.where === row.where && menu.index === row.index ? ' is-open' : ''}`}
                onClick={(e) => (placing ? land(spotOf(row, e)) : openMenu(e, row.where, row.index))}
              >
                <span className="bpl-add__idle">
                  <Plus size={13} /> Add step
                </span>
                <span className="bpl-add__drop">Drop step here</span>
              </button>
            </span>
          </td>
        </tr>
      );
    }

    // a block
    const { b } = row;
    const s = b.settings ?? {};
    const issues = blockIssues(b);
    const active = sel === b.id;
    const { index, count } = siblingInfo(blocks, b.id);
    return (
      <tr
        key={row.key}
        data-row={b.id}
        draggable
        className={rowClass(row, `${active ? ' is-active' : ''}${matches.has(b.id) ? ' is-match' : ''}`)}
        onDragStart={(e) => {
          dragging = { move: b.id };
          setMenu(null);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', b.id);
        }}
        onDragEnd={() => {
          dragging = null;
          setMark(null);
          setDragOn(false);
        }}
        {...dropEvents(row)}
        onClick={(e) => (placing ? land(spotOf(row, e)) : onSelect(active ? null : b.id))}
      >
        <td onClick={(e) => e.stopPropagation()}>
          <span className="bpb-move">
            <GripVertical size={14} className="bpl-grip" aria-hidden />
            <button type="button" aria-label="Move up" title="Move up" disabled={index === 0} onClick={() => onChange(moveBlock(blocks, b.id, -1))}>
              <ArrowUp size={13} />
            </button>
            <button type="button" aria-label="Move down" title="Move down" disabled={index >= count - 1} onClick={() => onChange(moveBlock(blocks, b.id, 1))}>
              <ArrowDown size={13} />
            </button>
          </span>
        </td>
        <td>
          <span className="bpl-step">
            <Indent depth={row.depth} />
            <StepIcon type={b.type} size={12} />
            <b className="bpl-name">{b.name || 'Unnamed step'}</b>
            {issues.length > 0 && (
              <span className="bpb-card__issue" title={issues.join(' · ')}>
                <AlertTriangle size={12} />
              </span>
            )}
          </span>
        </td>
        <td>{typeLabel(b.type)}</td>
        <td className="bpb-cell-muted bpl-fit" title={stepLine(b) || undefined}>{stepLine(b) || '—'}</td>
        <td>{b.type === 'participant' && s.taskKind === 'Authorise' ? `${s.approvals} ${Number(s.approvals) === 1 ? 'approver' : 'approvers'}` : '—'}</td>
        <td className="num">{slaText(b) ?? '—'}</td>
        <td className="align-right" onClick={(e) => e.stopPropagation()}>
          <span className="bpb-move">
            <button type="button" data-addmenu aria-label="Add a step below" title="Add a step below" className={menu && menu.where === row.where && menu.index === row.index + 1 ? 'is-on' : undefined} onClick={(e) => openMenu(e, row.where, row.index + 1)}>
              <Plus size={14} />
            </button>
            <button type="button" aria-label="Edit" title="Edit" onClick={() => onSelect(b.id)}>
              <Pencil size={13} />
            </button>
            <button
              type="button"
              aria-label="Remove"
              title="Remove"
              className="is-danger"
              onClick={() => {
                onChange(removeBlock(blocks, b.id));
                if (active) onSelect(null);
              }}
            >
              <Trash2 size={13} />
            </button>
          </span>
        </td>
      </tr>
    );
  };

  return (
    <div
      className={`bpl${placing ? ' is-placing' : ''}${dragOn ? ' is-dragging' : ''}`}
      onDragEnter={() => dragging && !dragOn && setDragOn(true)}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        setMark(null);
        setDragOn(false);
      }}
      onMouseLeave={() => placing && setMark(null)}
    >
      <div className="bpl-tools">
        {placing ? (
          <div className="bpb-placing" role="status">
            <StepIcon type={placing} size={13} />
            Click between rows to place the {typeLabel(placing)}
            <button type="button" aria-label="Stop placing" onClick={() => onPlaced?.()}>
              <X size={13} />
            </button>
          </div>
        ) : (
          <label className={`bpb-find${needle && !matches.size ? ' is-none' : ''}`}>
            <Search size={14} />
            <input ref={findRef} value={find} placeholder="Find a step" aria-label="Find a step" onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setFind('')} />
            {needle ? <small>{matches.size}</small> : <kbd>/</kbd>}
          </label>
        )}
        <button type="button" className={`bpb-fullbtn${full ? ' is-on' : ''}`} aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen (Esc)' : 'Full screen'} onClick={() => onFull(!full)}>
          {full ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
      </div>
      <div className="table-wrap bpl-scroll">
        <table className="table table--compact bpl-table">
          <thead>
            <tr>
              <th style={{ width: 96 }}>Move</th>
              <th>Step</th>
              <th>Type</th>
              <th>Queue or Action</th>
              <th>Approvals</th>
              <th>Time</th>
              <th style={{ width: 104 }} className="align-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>{rows.map(renderRow)}</tbody>
        </table>
      </div>

      {menu && (
        <div ref={menuRef} className="bpb-mini bpl-menu" role="menu" style={{ left: menu.left, top: menu.top, bottom: menu.bottom }}>
          {PALETTE_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              role="menuitem"
              onClick={() => {
                put(menu.where, menu.index, t);
                setMenu(null);
              }}
            >
              <StepIcon type={t} size={12} />
              {typeLabel(t)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ======================================================================
 * Properties panel
 * ==================================================================== */

// the name in the panel header; the pencil (or a click on the name) turns it into a field, Enter or leaving it saves
function NameEdit({ name, onSave, readOnly }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const save = () => {
    setEditing(false);
    if (draft.trim() && draft.trim() !== name) onSave(draft.trim());
    else setDraft(name);
  };
  if (editing)
    return (
      <input
        className="bpb-panel__name-input"
        aria-label="Step name"
        value={draft}
        maxLength={80}
        autoFocus
        onFocus={(e) => e.target.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save();
          if (e.key === 'Escape') {
            e.stopPropagation();
            setDraft(name);
            setEditing(false);
          }
        }}
      />
    );
  return (
    <span className="bpb-panel__name">
      <b onClick={() => !readOnly && (setDraft(name), setEditing(true))}>{name || 'Untitled step'}</b>
      {!readOnly && (
        <button type="button" aria-label="Rename the step" title="Rename" onClick={() => (setDraft(name), setEditing(true))}>
          <Pencil size={13} />
        </button>
      )}
    </span>
  );
}

// context: the workflow's product and action ({ productId, actionId, product, action }), for the panel's option lists
export function PropsPanel({ block, blocks, onChange, onClose, readOnly = false, context = {} }) {
  const tone = findStepType(block.type === 'api' ? 'system' : block.type)?.tone ?? 'slate';
  return (
    <aside className="bpb-panel" aria-label="Block settings">
      <header className="bpb-panel__head">
        <span className="bpb-panel__tile" title={STEP_FAMILY[block.type] ?? ''}>
          <StepIcon type={block.type} size={16} />
        </span>
        <div>
          <small className={`bpb-panel__type bpb-tone--${tone}`}>{typeLabel(block.type)}</small>
          <NameEdit key={block.id} name={block.name} readOnly={readOnly} onSave={(name) => onChange(updateBlock(blocks, block.id, { name }))} />
        </div>
        <button type="button" className="bpb-panel__x" aria-label="Close properties panel" onClick={onClose}>
          <X size={16} />
        </button>
      </header>
      <div className="bpb-panel__body">
        {readOnly ? (
          <p className="bpb-empty">Read only.</p>
        ) : (
          <BlockSettings key={block.id} block={block} context={{ ...context, blocks }} onPatch={(p) => onChange(updateBlock(blocks, block.id, typeof p === 'function' ? p : (b) => ({ ...b, ...p })))} />
        )}
      </div>
      {!readOnly && (
        <footer className="bpb-panel__foot">
          <button
            type="button"
            className="bpb-remove"
            onClick={() => {
              onChange(removeBlock(blocks, block.id));
              onClose();
            }}
          >
            <Trash2 size={14} /> Remove block
          </button>
          <button type="button" className="btn btn--primary btn--inline bpb-done" onClick={onClose}>
            Done
          </button>
        </footer>
      )}
    </aside>
  );
}
