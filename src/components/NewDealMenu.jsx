import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, FileText, Layers, Plus } from 'lucide-react';
import Button from './Button.jsx';
import DealProductPicker from './DealProductPicker.jsx';
import { BATCHES_BASE } from '../config/dealProducts.js';
import { newDealPath } from '../hooks/useDealActions.jsx';
import { unzoom } from '../utils/pageZoom.js';
import './PullMenu.css';

const KINDS = [
  { id: 'single', icon: FileText, title: 'Single Deal', text: 'One deal, captured on the deal form' },
  { id: 'batch', icon: Layers, title: 'Batch Deal', text: 'Many deals of one product, uploaded from a file' },
];

/**
 * "New Deal ▾" (Deals and Home): a primary button whose menu, laid out like Pull Account on Accounts, offers
 * Single Deal (the product picker) and Batch Deal (the upload page).
 */
export default function NewDealMenu() {
  const navigate = useNavigate();
  const [pos, setPos] = useState(null);
  const [picking, setPicking] = useState(false);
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

  const pick = (id) => {
    setPos(null);
    if (id === 'single') setPicking(true);
    else navigate(`${BATCHES_BASE}/new`);
  };

  return (
    <>
      <Button ref={btnRef} block={false} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
        <Plus size={16} />
        New Deal
        <ChevronDown size={15} className={`pull-menu__chev${open ? ' is-open' : ''}`} />
      </Button>
      {open && (
        <div ref={listRef} className="pull-menu" role="menu" style={pos}>
          <p>New deal</p>
          <div className="pull-menu__grid">
            {KINDS.map(({ id, icon: Icon, title, text }) => (
              <button key={id} type="button" role="menuitem" className="pull-menu__tile" onClick={() => pick(id)}>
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
      <DealProductPicker open={picking} onClose={() => setPicking(false)} onPick={(product, template) => navigate(newDealPath({ product, template }))} />
    </>
  );
}
