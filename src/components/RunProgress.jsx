import { CheckCircle2, Circle, Loader2, TriangleAlert, XCircle } from 'lucide-react';
import '../pages/AccrualRun.css';
import '../pages/Products.css';

const ICON = { todo: Circle, now: Loader2, done: CheckCircle2, warn: TriangleAlert, fail: XCircle };

/**
 * A run in progress: a rounded bar with the percentage in it, and one tile per stage.
 * stages: [{ label, state: 'todo' | 'now' | 'done' | 'warn' | 'fail', note }]
 */
export default function RunProgress({ pct, stages, columns }) {
  return (
    <div className="acr-run">
      <div className="acr-run__bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${pct}%` }} />
        <b>{`${pct}%`}</b>
      </div>
      <ol className="acr-run__stages" style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}>
        {stages.map((s) => {
          const Icon = ICON[s.state];
          return (
            <li key={s.label} className={`is-${s.state}`}>
              <Icon size={16} strokeWidth={s.state === 'todo' ? 1.8 : 2} className={s.state === 'now' ? 'acr-spin' : undefined} />
              <span>{s.label}</span>
              {s.note && <small>{s.note}</small>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
