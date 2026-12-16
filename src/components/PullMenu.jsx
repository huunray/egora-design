import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, User, Users } from 'lucide-react';
import Button from './Button.jsx';
import { unzoom } from '../utils/pageZoom.js';
import './PullMenu.css';

const MODES = [
  { id: 'individual', icon: User, title: 'Individual', text: 'One account, or one customer’s accounts' },
  { id: 'multiple', icon: Users, title: 'Multiple', text: 'Several account numbers at once, typed or from a CSV' },
];

// "Pull Account ▾": a button whose dropdown is a small grid of ways to pull
export default function PullMenu({ onPick }) {
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const listRef = useRef(null);
  const open = pos !== null;

  const toggle = () => {
    if (open) return setPos(null);
    const r = btnRef.current.getBoundingClientRect();
    setPos(unzoom({ top: r.bottom + 8, right: window.innerWidth - r.right }));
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
      <Button ref={btnRef} block={false} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
        <Download size={16} />
        Pull Account
        <ChevronDown size={15} className={`pull-menu__chev${open ? ' is-open' : ''}`} />
      </Button>
      {open && (
        <div ref={listRef} className="pull-menu" role="menu" style={pos}>
          <p>Pull accounts</p>
          <div className="pull-menu__grid">
            {MODES.map(({ id, icon: Icon, title, text }) => (
              <button
                key={id}
                type="button"
                role="menuitem"
                className="pull-menu__tile"
                onClick={() => {
                  setPos(null);
                  onPick(id);
                }}
              >
                <span className="pull-menu__icon">
                  <Icon size={18} strokeWidth={1.6} />
                </span>
                <b>{title}</b>
                <small>{text}</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
