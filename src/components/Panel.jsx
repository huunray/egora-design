import { HelpCircle } from 'lucide-react';
import InfoTip from './InfoTip.jsx';
import './Panel.css';

/* help: the explanation behind a ? beside the title, shown as a tooltip on hover or focus (no line of text under the title). */
export default function Panel({ id, title, count, description, help, actions, children, className = '' }) {
  return (
    <section id={id} className={`panel ${className}`}>
      {(title || actions) && (
        <header className="panel__head">
          <div>
            <div className="panel__title-row">
              <h2 className="panel__title">{title}</h2>
              {help && <InfoTip text={help} label={title} className="panel__help" icon={HelpCircle} size={15} />}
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
