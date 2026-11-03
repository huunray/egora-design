import ChangeIndicator from './ChangeIndicator.jsx';
import './KpiCard.css';

/**
 * trend: { value: '12%', direction: 'up' | 'down', good: boolean }
 * `good` decides the colour, since a drop can be positive (e.g. fewer unsettled deals).
 */
export default function KpiCard({ label, value, icon: Icon, tone = 'purple', trend, hint, action }) {
  return (
    <article className="kpi">
      <div className="kpi__head">
        <span className={`kpi__icon kpi__icon--${tone}`}>
          <Icon size={18} />
        </span>
        <span className="kpi__label">{label}</span>
      </div>
      <div className="kpi__value-row">
        <span className="kpi__value">{value}</span>
        {action}
      </div>
      {trend && (
        <div className="kpi__foot">
          <ChangeIndicator value={trend.value} direction={trend.direction} good={trend.good} />
          <span className="kpi__hint">{hint}</span>
        </div>
      )}
    </article>
  );
}
