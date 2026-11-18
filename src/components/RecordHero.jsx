import StatusPill from './StatusPill.jsx';
import './RecordHero.css';

/**
 * Compact white banner at the top of a details page: icon beside the name and a context line,
 * status on the right, and a row of highlight chips for at-a-glance facts that aren't shown
 * elsewhere on the page (e.g. "In effect for 6 years", "Local time 14:32").
 * highlights: [{ icon, text }] · tag: short code shown before the title when it must stay
 * visible (e.g. a currency's ISO code). `badge` replaces the status pill when a page needs a stronger signal. `watermark` is accepted but no longer rendered.
 */
export default function RecordHero({ visual, title, tag, subtitle, status, badge, highlights = [] }) {
  return (
    <section className="record-hero">
      <div className="record-hero__main">
        <span className="record-hero__visual">{visual}</span>
        <div className="record-hero__text">
          <h2 className="record-hero__title">
            {tag && <span className="record-hero__tag">{tag}</span>}
            {title}
          </h2>
          {subtitle && <div className="record-hero__subtitle">{subtitle}</div>}
        </div>
        {badge || (status && <StatusPill status={status} />)}
      </div>

      {highlights.length > 0 && (
        <ul className="record-hero__highlights">
          {highlights.map(({ icon: Icon, text }) => (
            <li key={text}>
              <Icon size={14} />
              {text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
