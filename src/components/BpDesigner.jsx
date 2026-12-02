import { useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { STEP_TYPES, findStepType } from '../config/businessProcess.js';
import { blockIssues, findBlock, insertBlock, moveBlock, newBlock, removeBlock, siblingInfo, updateBlock } from '../data/bpBlocks.js';
import { StepIcon, stepLine, stepSummary } from './BpViewers.jsx';
import BlockSettings from './BpBlockSettings.jsx';
import './BpDesigner.css';

/**
 * The workflow designer (§5): an ordered flow with "Add a step" at the end of the flow and inside each path;
 * selecting a step opens its settings panel beside the flow. Each step has Move up · Move down · Remove.
 * readOnly: the flow only, and a selected step's settings as a read-only list (workflow view page, Template view).
 * selectedId / onSelect: let the page select a step (e.g. from the issues banner); otherwise kept here.
 */
export default function BpDesigner({ blocks = [], onChange, readOnly = false, selectedId, onSelect }) {
  const [ownSel, setOwnSel] = useState(null);
  const sel = selectedId !== undefined ? selectedId : ownSel;
  const select = (id) => (onSelect ? onSelect(id) : setOwnSel(id));
  const selected = sel ? findBlock(blocks, sel) : null;
  const change = (next) => onChange?.(next);

  const add = (where, type) => {
    const b = newBlock(type, findStepType(type).label);
    change(insertBlock(blocks, where, b));
    select(b.id);
  };
  const ctx = { blocks, readOnly, sel, select, add, change };

  return (
    <div className={`bpd${selected ? ' bpd--with-panel' : ''}`}>
      <div className="bpd-flow-wrap">
        <Flow list={blocks} where={null} ctx={ctx} numbering="" />
      </div>
      {selected && (
        <aside className="bpd-panel" aria-label="Step settings">
          <div className="bpd-panel__head">
            <StepIcon type={selected.type} />
            <div>
              <b>{selected.name || findStepType(selected.type)?.label}</b>
              <small>{findStepType(selected.type)?.label}</small>
            </div>
            <button type="button" className="bpd-panel__close" aria-label="Close settings" onClick={() => select(null)}>
              <X size={15} />
            </button>
          </div>
          {readOnly ? (
            <dl className="bpd-summary">
              {stepSummary(selected).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <BlockSettings showName key={selected.id} block={selected} onPatch={(p) => change(updateBlock(blocks, selected.id, typeof p === 'function' ? p : (b) => ({ ...b, ...p })))} />
          )}
        </aside>
      )}
    </div>
  );
}

/* ---------- the flow ---------- */

function AddStep({ where, ctx, inner = false }) {
  const [open, setOpen] = useState(false);
  if (ctx.readOnly) return null;
  return (
    <div className={`bpd-add${inner ? ' bpd-add--inner' : ''}`}>
      <button type="button" className={`bpd-add__btn${open ? ' is-open' : ''}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <X size={14} /> : <Plus size={14} />}
        Add a step
      </button>
      {open && (
        <div className="bpd-palette" role="menu" aria-label="Step types">
          {STEP_TYPES.map((t) => (
            <button
              key={t.type}
              type="button"
              role="menuitem"
              className="bpd-palette__item"
              title={t.purpose}
              onClick={() => {
                setOpen(false);
                ctx.add(where, t.type);
              }}
            >
              <StepIcon type={t.type} size={13} />
              {t.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Flow({ list, where, ctx, numbering }) {
  return (
    <>
      {list.length > 0 && (
        <ol className="bpd-flow">
          {list.map((b, i) => (
            <StepCard key={b.id} block={b} n={`${numbering}${i + 1}`} ctx={ctx} />
          ))}
        </ol>
      )}
      {list.length === 0 && ctx.readOnly && <p className="bpd-none">No steps.</p>}
      <AddStep where={where} ctx={ctx} inner={Boolean(where)} />
    </>
  );
}

function StepCard({ block: b, n, ctx }) {
  const issues = blockIssues(b);
  const active = ctx.sel === b.id;
  const { index, count } = siblingInfo(ctx.blocks, b.id);
  const fallback = b.settings?.fallback;
  return (
    <li className="bpd-step">
      <div
        className={`bpd-card${active ? ' is-active' : ''}${issues.length && !ctx.readOnly ? ' has-issue' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => ctx.select(active ? null : b.id)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), ctx.select(active ? null : b.id))}
      >
        <span className="bpd-card__num">{n}</span>
        <StepIcon type={b.type} />
        <span className="bpd-card__text">
          <b>
            {b.name || <i className="bpd-muted">Unnamed step</i>}
            {b.label && <span className="bpd-label">{b.label}</span>}
          </b>
          <small>
            {findStepType(b.type)?.label} · {stepLine(b)}
          </small>
        </span>
        {issues.length > 0 && !ctx.readOnly && (
          <span className="bpd-card__issue" title={issues.join(' · ')}>
            <AlertTriangle size={14} />
          </span>
        )}
        {!ctx.readOnly && (
          <span className="bpd-card__tools" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Move up" title="Move up" disabled={index === 0} onClick={() => ctx.change(moveBlock(ctx.blocks, b.id, -1))}>
              <ArrowUp size={14} />
            </button>
            <button type="button" aria-label="Move down" title="Move down" disabled={index >= count - 1} onClick={() => ctx.change(moveBlock(ctx.blocks, b.id, 1))}>
              <ArrowDown size={14} />
            </button>
            <button
              type="button"
              aria-label="Remove"
              title="Remove"
              className="is-danger"
              onClick={() => {
                if (ctx.sel === b.id) ctx.select(null);
                ctx.change(removeBlock(ctx.blocks, b.id));
              }}
            >
              <Trash2 size={14} />
            </button>
          </span>
        )}
      </div>
      {b.paths && (
        <div className={`bpd-paths${b.paths.length > 1 ? ' bpd-paths--many' : ''}`}>
          {b.paths.map((p) => (
            <div key={p.id} className="bpd-path">
              <span className="bpd-path-tag">
                {p.name || 'Unnamed path'}
                {fallback === p.id && <em> · if nothing matches</em>}
              </span>
              <Flow list={p.blocks} where={{ path: p.id }} ctx={ctx} numbering={`${n}.`} />
            </div>
          ))}
          {b.paths.length === 0 && <p className="bpd-none">No paths yet.</p>}
        </div>
      )}
      {b.blocks && (
        <div className="bpd-paths">
          <div className="bpd-path">
            <span className="bpd-path-tag">For each item</span>
            <Flow list={b.blocks} where={{ inner: b.id }} ctx={ctx} numbering={`${n}.`} />
          </div>
        </div>
      )}
    </li>
  );
}

