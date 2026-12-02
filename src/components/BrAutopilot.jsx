import { useEffect, useState } from 'react';
import { Check, Loader2, Sparkles } from 'lucide-react';
import Button from './Button.jsx';
import { AUTOPILOT_STEPS, autopilotSummary } from '../data/brAutopilot.js';

// a step shows its tab first, then does its work, then moves on
const LOOK_MS = 650;
const WORK_MS = 750;
const running = new Set();

/*
 * Tier 3 autopilot (on the rule workspace, above the tabs): runs every build step in turn, switching to the tab it
 * works on so the author can watch, then closes with what was built (Submit for approval stays in the bottom bar only).
 */
export default function AutopilotPanel({ ruleKey, onTab, onClose }) {
  const [at, setAt] = useState(0); // the step being worked on; AUTOPILOT_STEPS.length when finished
  const [notes, setNotes] = useState({}); // step id → result line
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    if (running.has(ruleKey)) return undefined;
    running.add(ruleKey);
    const timers = [];
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));
    const step = (i) => {
      if (i >= AUTOPILOT_STEPS.length) {
        setAt(i);
        setSummary(autopilotSummary(ruleKey));
        onTab('tests');
        return;
      }
      const s = AUTOPILOT_STEPS[i];
      setAt(i);
      onTab(s.tab);
      later(LOOK_MS, () => {
        const note = s.run(ruleKey);
        setNotes((n) => ({ ...n, [s.id]: note }));
        later(WORK_MS, () => step(i + 1));
      });
    };
    later(300, () => step(0));
    return () => {
      timers.forEach(clearTimeout);
      running.delete(ruleKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ruleKey]);

  const total = AUTOPILOT_STEPS.length;
  const done = Math.min(at, total);
  const finished = at >= total;
  return (
    <section className={`br-pilot${finished ? ' is-done' : ''}`} aria-live="polite" aria-label="AI autopilot">
      <div className="br-pilot__head">
        <span className="br-pilot__icon">{finished ? <Check size={16} /> : <Sparkles size={16} />}</span>
        <span className="br-pilot__text">
          <b>{finished ? 'The AI has built this rule. It is ready to submit.' : `AI autopilot · ${AUTOPILOT_STEPS[at]?.label ?? ''}…`}</b>
          <small>{finished ? 'Tier 3 · everything below was made by the AI. Look through any tab, then submit from the bar below.' : `Tier 3 · step ${done + 1} of ${total} · you don’t need to do anything`}</small>
        </span>
        {finished && (
          <span className="br-pilot__btns">
            <Button variant="neutral" block={false} className="br-btn-sm" onClick={onClose}>
              Review it myself
            </Button>
          </span>
        )}
      </div>
      <div className="br-pilot__bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <span style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <ol className="br-pilot__steps">
        {AUTOPILOT_STEPS.map((s, i) => {
          const state = i < at ? 'done' : i === at ? 'now' : 'next';
          return (
            <li key={s.id} className={`is-${state}`}>
              <span className="br-pilot__dot">{state === 'done' ? <Check size={11} strokeWidth={3} /> : state === 'now' ? <Loader2 size={11} className="br-spin" /> : i + 1}</span>
              <span className="br-pilot__label">
                {s.label}
                {notes[s.id] && <small>{notes[s.id]}</small>}
              </span>
            </li>
          );
        })}
      </ol>
      {summary && (
        <div className="br-pilot__sum">
          <span>
            <b>{summary.decisions}</b> decisions
          </span>
          <span>
            <b>{summary.rows}</b> table rows
          </span>
          <span>
            <b>
              {summary.passing} of {summary.tests}
            </b>{' '}
            tests pass
          </span>
          <span>
            <b>v{summary.no}</b> draft
          </span>
        </div>
      )}
    </section>
  );
}
