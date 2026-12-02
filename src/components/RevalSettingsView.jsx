import { Link } from 'react-router-dom';
import { ArrowRight, BellRing, Clock3, Flag, Globe2, History, Layers, PlayCircle } from 'lucide-react';
import { mdgTab } from '../config/marketRisk.js';
import { settingsFor as mdSettingsFor } from '../data/marketData/defs.js';
import { rateSetLabel } from '../data/revaluation/defs.js';
import './RevalSettingsView.css';

/*
 * The Revaluation Settings view (SCR-01C), drawn instead of the usual boxes: the evening's run as a flow of four
 * steps, then FX revaluation, levels and history as small visual tiles, then what is set in other modules.
 */

/* ---------- Run: when it starts, its deadline, what happens to a deal with no value ---------- */
export function RunFlow({ v }) {
  const atTime = v.trigger === 'At a set time';
  const steps = [
    { icon: PlayCircle, tone: 'purple', label: 'Starts', value: atTime ? `At ${v.latestStart}` : 'After official curves are built' },
    { icon: Clock3, tone: 'amber', label: 'No later than', big: v.latestStart || '—', unit: 'entity time' },
    { icon: Flag, tone: 'rose', label: 'Deal cannot be valued', value: v.cannotValue },
    { icon: BellRing, tone: 'sky', label: 'Escalate after', big: v.escalate || '—', unit: Number(v.escalate) === 1 ? 'business day' : 'business days' },
  ];
  return (
    <ol className="rvs-flow">
      {steps.map((s, i) => {
        const Icon = s.icon;
        return (
          <li key={s.label} className={`rvs-step is-${s.tone}`}>
            <span className="rvs-step__rail" aria-hidden="true">
              <span className="rvs-step__icon">
                <Icon size={16} />
              </span>
            </span>
            <small>
              {i + 1} · {s.label}
            </small>
            {s.big ? (
              <b className="rvs-step__big">
                {s.big}
                <em>{s.unit}</em>
              </b>
            ) : (
              <b>{s.value}</b>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- FX revaluation, levels and history ---------- */
const LEVELS = [
  ['Level 1', 'Market price'],
  ['Level 2', 'From curves'],
  ['Level 3', 'Manual price'],
];
export function FxLevelsHistory({ v }) {
  const off = v.fxReval === 'Off';
  const [set, item] = rateSetLabel(v.fxRate || 'OFFICIAL').replace(')', '').split(' (');
  const years = Number(v.history) || 0;
  const correction = mdSettingsFor(v.entity)?.correction ?? 'Notify and owner decides';
  return (
    <div className="rvs-fx">
      <div className="rvs-tiles">
        <section className="rvs-tile">
          <header>
            <span className="rvs-tile__icon is-teal">
              <Globe2 size={15} />
            </span>
            FX Revaluation
          </header>
          <span className={`rvs-state${off ? ' is-off' : ''}`}>
            <i />
            {v.fxReval}
          </span>
          <div className="rvs-rate">
            <small>Rate</small>
            <b>{set}</b>
            <code>{item}</code>
          </div>
        </section>
        <section className="rvs-tile">
          <header>
            <span className="rvs-tile__icon is-purple">
              <Layers size={15} />
            </span>
            Level for Manual Prices
          </header>
          <div className="rvs-levels" role="img" aria-label={`Manual prices count as ${v.manualLevel}`}>
            {LEVELS.map(([l, how]) => (
              <span key={l} className={l === v.manualLevel ? 'is-on' : undefined}>
                <b>{l}</b>
                <small>{how}</small>
              </span>
            ))}
          </div>
        </section>
        <section className="rvs-tile">
          <header>
            <span className="rvs-tile__icon is-amber">
              <History size={15} />
            </span>
            Snapshot History
          </header>
          <b className="rvs-big">
            {years}
            <em>years</em>
          </b>
          <div className="rvs-meter" aria-hidden="true">
            <span style={{ width: `${Math.min(Math.max((years - 5) / 25, 0), 1) * 100}%` }} />
          </div>
          <span className="rvs-meter__ends">
            <small>5</small>
            <small>30</small>
          </span>
        </section>
      </div>
      <div className="rvs-elsewhere">
        <span className="rvs-elsewhere__title">Set in other modules</span>
        <Link to={mdgTab('sources', 'sub=settings')} className="rvs-chip">
          On market data correction
          <b>{correction}</b>
          <ArrowRight size={13} />
        </Link>
        <span className="rvs-chip">
          Posting rules
          <b>Per accounting book</b>
        </span>
      </div>
    </div>
  );
}
