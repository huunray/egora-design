import './DetailSection.css';

/**
 * Additional information on a view page, in the same layout as every other card of facts (DetailSection):
 * four to a row, each in a faint grey box — the attribute name on top, its value underneath.
 * items: [{ label, value }]
 */
export default function AttributeGrid({ items, empty = 'No attributes recorded.' }) {
  if (!items.length) return <p className="muted-note">{empty}</p>;
  return (
    <dl className="detail-section__fields">
      {items.map((a, i) => (
        <div key={`${a.label}-${i}`}>
          <dt title={a.label}>{a.label}</dt>
          <dd>{a.value || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
