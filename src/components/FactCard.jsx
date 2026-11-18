import './FactCard.css';

// Row of key facts under a details-page hero. facts: [{ label, value, icon?, tone? }]
// An icon (lucide component) adds a tinted tile beside the text; tone: purple | blue | green | amber | red.
export default function FactCards({ facts }) {
  return (
    <div className="fact-cards">
      {facts.map(({ label, value, icon: Icon, tone = 'purple' }) => (
        <div key={label} className={`fact-card${Icon ? ' fact-card--icon' : ''}`}>
          {Icon && (
            <span className={`fact-card__icon fact-card__icon--${tone}`}>
              <Icon size={15} strokeWidth={1.5} />
            </span>
          )}
          <span className="fact-card__text">
            <span className="fact-card__label">{label}</span>
            <span className="fact-card__value">{value}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
