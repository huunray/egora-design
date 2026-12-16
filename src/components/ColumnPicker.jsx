import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus } from 'lucide-react';
import { unzoom } from '../utils/pageZoom.js';
import './ColumnPicker.css';

/**
 * "+" in a table header: tick the columns to show, untick to hide.
 * columns: [{ key, label }] · hidden: Set of keys · onToggle(key)
 */
export default function ColumnPicker({ columns, hidden, onToggle }) {
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const open = pos !== null;

  const toggle = () => {
    if (open) return setPos(null);
    const r = btnRef.current.getBoundingClientRect();
    setPos(unzoom({ top: r.bottom + 6, right: window.innerWidth - r.right }));
  };

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setPos(null);
    const onPointer = (e) => !btnRef.current.contains(e.target) && !listRef.current?.contains(e.target) && close();
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <button ref={btnRef} type="button" className="col-picker__btn" aria-label="Show or hide columns" aria-haspopup="true" aria-expanded={open} title="Show or hide columns" onClick={toggle}>
        <Plus size={15} />
      </button>
      {open &&
        createPortal(
          <div ref={listRef} className="col-picker" style={{ top: pos.top, right: pos.right }} role="group" aria-label="Columns">
            <p>Columns</p>
            {columns.map((c) => (
              <label key={c.key}>
                <input type="checkbox" checked={!hidden.has(c.key)} onChange={() => onToggle(c.key)} />
                {c.label}
              </label>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
