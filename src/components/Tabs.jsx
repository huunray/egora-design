import './Tabs.css';

export default function Tabs({ tabs, value, onChange, label }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => {
        const active = t.value === value;
        const Icon = t.icon;
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={`tabs__tab${active ? ' is-active' : ''}`}
            aria-label={t.title}
            onClick={() => onChange(t.value)}
          >
            {Icon && <Icon size={15} className="tabs__icon" strokeWidth={1.8} />}
            <span className="tabs__label">{t.label}</span>
            {(t.count != null || t.error) && <span className={`tabs__count${t.error ? ' tabs__count--error' : ''}`}>{t.count ?? '!'}</span>}
          </button>
        );
      })}
    </div>
  );
}
