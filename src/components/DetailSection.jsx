import Panel from './Panel.jsx';
import './DetailSection.css';

/**
 * The field grid used by every view page: four to a row (three when `columns={3}` or the space is narrower),
 * each field in its own faint box — label on top, value underneath.
 * fields: [[label, value, opts?]]. opts.span: 2 | 3 takes that many columns (two span-2 fields sit side by side).
 * opts.wide takes the rest of the row when two or more columns are still free there (so a long value never leaves
 * a half-empty row above it); otherwise it takes a whole row of its own.
 * Its parent should be a size container (DetailSection and AccordionCard are) so it can drop columns when narrow.
 */
export function FieldGrid({ fields, columns = 4 }) {
  // where each field lands, counted on the full-width grid; narrower cards drop spans in CSS
  let pos = 0;
  const placed = (fields ?? []).map(([label, value, opts]) => {
    const used = pos % columns;
    const free = used ? columns - used : columns;
    let span = Math.min(opts?.span ?? 1, columns);
    let wide = false;
    if (opts?.wide) {
      if (used && free >= 2) span = free;
      else wide = true;
    }
    if (wide) pos = 0;
    else {
      if (span > free) pos += free; // doesn't fit: it starts the next row
      pos += span;
    }
    return { label, value, wide, span };
  });
  return (
    <dl className={`detail-section__fields detail-section__fields--${columns}`}>
      {placed.map(({ label, value, wide, span }) => (
        <div key={label} className={wide ? 'is-wide' : undefined} data-span={span > 1 ? span : undefined}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Card with a heading and either a field grid (see FieldGrid) or custom content, or both. */
export default function DetailSection({ id, title, description, fields, actions, children, columns = 4 }) {
  return (
    <Panel id={id}>
      <div className="detail-section">
        <div className="detail-section__head">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {actions}
        </div>
        {fields && <FieldGrid fields={fields} columns={columns} />}
        {children && <div className="detail-section__content">{children}</div>}
      </div>
    </Panel>
  );
}
