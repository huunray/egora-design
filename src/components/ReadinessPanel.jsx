import { useId, useState } from 'react';
import { Check, ChevronDown, Minus, TriangleAlert, X } from 'lucide-react';
import '../pages/Products.css';

const ICON = { done: Check, open: TriangleAlert, fail: X, na: Minus };

// items: [{ id, state: 'done' | 'open' | 'fail' | 'na', text, action?: { label, onClick } }]
export function CheckList({ items }) {
  return (
    <ul className="prd-checks">
      {items.map((x) => {
        const Icon = ICON[x.state];
        return (
          <li key={x.id ?? x.text} className={`is-${x.state}`}>
            <i>
              <Icon size={13} strokeWidth={2.6} />
            </i>
            <span>{x.text}</span>
            {x.action && (
              <button type="button" className="prd-link" onClick={x.action.onClick}>
                {x.action.label}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Closed: a ring with the items done of all, a status line and a chip. Click to slide the checklist down. */
export default function ReadinessPanel({ title = 'Readiness', items, status }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const counted = items.filter((x) => x.state !== 'na');
  const done = counted.filter((x) => x.state === 'done').length;
  const left = counted.length - done;
  const C = 2 * Math.PI * 17;
  return (
    <section className={`prd-ready${open ? ' is-open' : ''}`}>
      <button type="button" className="prd-ready__head" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span className="prd-ready__ring">
          <svg viewBox="0 0 42 42" aria-hidden="true">
            <circle cx="21" cy="21" r="17" />
            <circle cx="21" cy="21" r="17" className={left ? 'is-part' : 'is-all'} strokeDasharray={C} strokeDashoffset={C * (1 - (counted.length ? done / counted.length : 1))} />
          </svg>
          <b>{`${done}/${counted.length}`}</b>
        </span>
        <span className="prd-ready__text">
          <b>{title}</b>
          <small>{status ?? (left ? `${left} still open` : 'Everything is done')}</small>
        </span>
        <span className={`prd-ready__chip${left ? ' is-open' : ''}`}>{left ? `${left} open` : 'Ready'}</span>
        <ChevronDown size={18} className="prd-ready__chev" />
      </button>
      <div id={id} className="prd-ready__body" inert={!open}>
        <div>
          <CheckList items={items} />
        </div>
      </div>
    </section>
  );
}
