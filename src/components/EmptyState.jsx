import { Inbox } from 'lucide-react';
import './EmptyState.css';

// a page that passes no icon gets the inbox one, so it never renders an undefined component
export default function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="empty">
      <div className="empty__art" aria-hidden="true">
        <span className="empty__icon">
          <Icon size={22} />
        </span>
      </div>
      <h3 className="empty__title">{title}</h3>
      {description && <p className="empty__desc">{description}</p>}
      {action}
    </div>
  );
}
