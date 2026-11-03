import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import './Callout.css';

const ICONS = { info: Info, warning: AlertTriangle, success: CheckCircle2, danger: XCircle };

// Inline banner for notices and warnings. tone: info | warning | success | danger
export default function Callout({ tone = 'info', icon, title, children, actions }) {
  const Icon = icon ?? ICONS[tone];
  return (
    <div className={`callout callout--${tone}`} role={tone === 'warning' || tone === 'danger' ? 'alert' : 'status'}>
      <Icon size={18} className="callout__icon" />
      <div className="callout__body">
        {title && <p className="callout__title">{title}</p>}
        {children && <div className="callout__text">{children}</div>}
      </div>
      {actions && <div className="callout__actions">{actions}</div>}
    </div>
  );
}
