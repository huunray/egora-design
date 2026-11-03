import './Panel.css';

export default function Panel({ id, title, count, description, actions, children, className = '' }) {
  return (
    <section id={id} className={`panel ${className}`}>
      {(title || actions) && (
        <header className="panel__head">
          <div>
            <div className="panel__title-row">
              <h2 className="panel__title">{title}</h2>
              {count != null && <span className="panel__count">{count}</span>}
            </div>
            {description && <p className="panel__desc">{description}</p>}
          </div>
          {actions && <div className="panel__actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
