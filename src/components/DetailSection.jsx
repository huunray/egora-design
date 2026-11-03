import Panel from './Panel.jsx';
import './DetailSection.css';

/**
 * Card with a heading and either a two-column field list or custom content.
 * fields: [[label, value]] — pass `wide: true` as a third item to span both columns.
 */
export default function DetailSection({ id, title, description, fields, actions, children }) {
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
        {fields && (
          <dl className="detail-section__fields">
            {fields.map(([label, value, opts]) => (
              <div key={label} className={opts?.wide ? 'is-wide' : undefined}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {children && <div className="detail-section__content">{children}</div>}
      </div>
    </Panel>
  );
}
