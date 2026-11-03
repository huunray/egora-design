import './AttributeGrid.css';

/**
 * Additional information on a view page: one box per attribute, four to a row — the attribute name on top,
 * its value underneath — so a long list reads at a glance instead of scrolling. items: [{ label, value }]
 */
export default function AttributeGrid({ items, empty = 'No attributes recorded.' }) {
  if (!items.length) return <p className="muted-note">{empty}</p>;
  return (
    <dl className="attr-grid">
      {items.map((a, i) => (
        <div key={`${a.label}-${i}`} className="attr-grid__item">
          <dt title={a.label}>{a.label}</dt>
          <dd>{a.value || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
