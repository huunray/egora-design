import { findBook, glLabel } from '../data/fxReference.js';
import '../pages/CurrencyPages.css';

// Small table cells shared by the position pages.

// "TBK000124" over "FX Spot Trading Book" (blank = all books of the entity)
export function BookCell({ code, compact = false }) {
  const b = findBook(code);
  if (compact) return <span className="book-cell" title={b?.name}><b>{code || 'All books'}</b></span>;
  return (
    <span className="book-cell">
      <b>{code || 'All books'}</b>
      {b && <small>{b.name}</small>}
    </span>
  );
}

// GL code over its name, e.g. "110" over "CCY Position Account"
export function GlCell({ code, compact = false }) {
  const [, ...name] = glLabel(code).split(' ');
  if (compact) return <span className="gl-cell" title={name.join(' ')}><b>{code}</b></span>;
  return (
    <span className="gl-cell">
      <b>{code}</b>
      <small>{name.join(' ')}</small>
    </span>
  );
}

export const money = (amount, ccy, decimals = 0) =>
  `${Number(amount).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: Math.max(decimals, 2) })}${ccy ? ` ${ccy}` : ''}`;
