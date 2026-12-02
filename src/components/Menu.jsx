import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft } from 'lucide-react';
import './Menu.css';

const MENU_ESTIMATED_HEIGHT = 200;

// Dropdown rendered with fixed positioning, in a portal on <body>, so no scrolling table, sticky column or
// neighbouring panel can clip it or paint over it.
export default function Menu({ trigger, items, label, align = 'end', triggerClassName = '' }) {
  const [position, setPosition] = useState(null);
  const [openGroup, setOpenGroup] = useState(null); // the sub-menu shown (opened by click, not hover)
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const open = position !== null;

  const close = () => {
    setPosition(null);
    setOpenGroup(null);
  };

  const toggle = () => {
    if (open) return close();
    // the page is zoomed (html { zoom }): fixed coordinates are in zoomed pixels, so divide by it
    const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const b = triggerRef.current.getBoundingClientRect();
    const r = { top: b.top / z, bottom: b.bottom / z, left: b.left / z, right: b.right / z };
    const vw = window.innerWidth / z;
    const vh = window.innerHeight / z;
    const openUp = r.bottom + MENU_ESTIMATED_HEIGHT > vh;
    setPosition({
      ...(openUp ? { bottom: vh - r.top + 6 } : { top: r.bottom + 6 }),
      ...(align === 'end' ? { right: vw - r.right } : { left: r.left }),
    });
  };

  useEffect(() => {
    if (!open) return;
    const onPointer = (e) => {
      if (!triggerRef.current.contains(e.target) && !listRef.current?.contains(e.target)) close();
    };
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
      <button
        ref={triggerRef}
        type="button"
        className={`menu__trigger ${triggerClassName}`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        {trigger}
      </button>
      {open &&
        createPortal(
        <div ref={listRef} className="menu__list" role="menu" style={position}>
            {items.map((item) => {
              const Icon = item.icon;
              if (item.children) {
                return (
                  <div key={item.label} className={`menu__group${openGroup === item.label ? ' is-open' : ''}`}>
                    <button type="button" role="menuitem" aria-haspopup="menu" aria-expanded={openGroup === item.label} className="menu__item menu__item--parent" onClick={() => setOpenGroup((g) => (g === item.label ? null : item.label))}>
                      <ChevronLeft size={14} className="menu__chev" />
                      {Icon && <Icon size={15} />}
                      {item.label}
                    </button>
                    <div className="menu__flyout">
                      <div className="menu__flyout-card" role="menu" aria-label={item.label}>
                        {item.children.map((child) => (
                          <button
                            key={child.label}
                            type="button"
                            role="menuitemradio"
                            aria-checked={Boolean(child.checked)}
                            className={`menu__item${child.checked ? ' is-checked' : ''}`}
                            onClick={() => {
                              close();
                              child.onClick?.();
                            }}
                          >
                            {child.label}
                            {child.checked && <Check size={14} className="menu__check" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              }
              return (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  className={`menu__item${item.danger ? ' menu__item--danger' : ''}${item.muted ? ' menu__item--muted' : ''}${item.divider ? ' menu__item--divider' : ''}`}
                  disabled={item.disabled}
                  title={item.disabled ? item.disabledReason : undefined}
                  onClick={() => {
                    close();
                    item.onClick?.();
                  }}
                >
                  {Icon && <Icon size={15} />}
                  <span>
                    {item.label}
                    {item.hint && <small className="menu__item-hint">{item.hint}</small>}
                  </span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
