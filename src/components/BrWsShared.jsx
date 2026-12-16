import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { chipText } from '../utils/chipCase.js';

// Business Rules workspace: small shared pieces (pill, status chip, modal error box, KPI tile, check-results box)

export const Pill = ({ tone = 'grey', children }) => <span className={`br-pill br-pill--${tone}`}>{children}</span>;

const CHIP_ICONS = { green: CheckCircle2, amber: AlertTriangle, red: XCircle, blue: Info, grey: Info };
export function StatusChip({ tone = 'green', children }) {
  children = chipText(children);
  const Icon = CHIP_ICONS[tone] ?? Info;
  return (
    <span className={`br-schip br-schip--${tone}`}>
      <Icon size={13} />
      {children}
    </span>
  );
}

// the red box at the top of a modal's body (§2.2)
export const ModalError = ({ error }) => (error ? <p className="br-modal-error">{error}</p> : null);

// a compact KPI tile: label, value, a small line underneath
export function Kpi({ label, value, sub, tone = 'lavender' }) {
  return (
    <div className={`br-kpi br-kpi--${tone}`}>
      <span className="br-kpi__label">{label}</span>
      <span className="br-kpi__value">{value}</span>
      {sub && <span className="br-kpi__sub">{sub}</span>}
    </div>
  );
}

// results box (Check table): at most 5 lines, then "…and N more"
export function ResultsBox({ tone, lines, max = 5 }) {
  const shown = lines.slice(0, max);
  return (
    <div className={`br-results br-results--${tone}`} role="status">
      <ul>
        {shown.map((l, i) => (
          <li key={i} className={`is-${l.level}`}>
            {l.text}
          </li>
        ))}
      </ul>
      {lines.length > max && <p className="br-results__more">…and {lines.length - max} more</p>}
    </div>
  );
}

// set a value at "a.b.0.c" in a deep copy
export function withPath(obj, path, value) {
  const copy = JSON.parse(JSON.stringify(obj));
  const keys = path.split('.');
  let o = copy;
  for (const k of keys.slice(0, -1)) o = o[k];
  o[keys.at(-1)] = value;
  return copy;
}
