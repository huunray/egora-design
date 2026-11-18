import { ArrowRight, CalendarCheck, FileText, FlaskConical, GitCompareArrows, ListChecks, Minus, PenLine, Plus } from 'lucide-react';
import { changesOf, testsSummary } from '../data/businessRules.js';
import '../pages/BrScreens.css';
import './BrChanges.css';

/*
 * Business Rules: what changed in a submitted version and the evidence that came with it.
 * Shared by Approvals › Review and the rule workspace's "Review changes" drawer.
 */

// kind → its hue (pastel tone class from BrScreens.css) and icon
const KINDS = {
  Added: { tone: 2, Icon: Plus, label: 'Added' },
  Changed: { tone: 3, Icon: PenLine, label: 'Changed' },
  Removed: { tone: 4, Icon: Minus, label: 'Removed' },
  Tests: { tone: 1, Icon: FlaskConical, label: 'Tests' },
};
const kindOf = (k) => KINDS[k] ?? { tone: 0, Icon: PenLine, label: k };

// { changes, evidence } for an approval (versions, guardrail and autonomy changes)
export function reviewData(approval, rule, version, gov) {
  let changes = approval?.diff ?? (rule && version ? changesOf(rule, version) : []);
  if (approval?.kind === 'Guardrail change') {
    const g = gov?.guardrails.find((x) => x.id === approval.guardrailId);
    changes = g ? [{ kind: 'Added', name: `Guardrail · ${g.effect}`, text: g.text, now: g.text }] : changes;
  }
  if (approval?.kind === 'Autonomy change' && !approval.diff) {
    const row = gov?.autonomy.find((r) => r.pending?.approvalId === approval.id);
    changes = row
      ? [{ kind: 'Changed', name: `${row.agent} · ${row.context}`, text: '', was: `${row.autonomy}${row.bounds ? ` (${row.bounds})` : ''}`, now: `${row.pending.autonomy}${row.pending.bounds ? ` (${row.pending.bounds})` : ''}` }]
      : [{ kind: 'Changed', name: approval.title, text: approval.title }];
  }
  const tests = version && rule && version.tests.length ? testsSummary(rule, version) : null;
  const sampled = tests ? tests.items - tests.uncovered.length : null;
  const evidence = approval?.evidence ?? {
    tests: tests ? `${tests.passing} of ${tests.total}` : null,
    decisionsWithSample: tests ? sampled : null,
    simulation: version?.simulation?.summary ?? null,
    sourceRef: approval?.sourceRef ?? version?.sourceRef ?? '',
  };
  return { changes, evidence };
}

// the version transition at the top of a review: live vN → submitted vM, when it goes live, and the change counts
export function BrReviewSummary({ fromNo, toNo, goLive, goLiveText, changes, nextLabel = 'Submitted' }) {
  const counts = ['Added', 'Changed', 'Removed', 'Tests'].map((k) => [k, changes.filter((c) => c.kind === k).length]).filter(([, n]) => n);
  return (
    <div className="brc-summary">
      <div className="brc-summary__flow">
        <span className="brc-ver brc-ver--live">
          <small>Live</small>
          {fromNo != null ? `v${fromNo}` : '—'}
        </span>
        <span className="brc-summary__arrow" aria-hidden="true">
          <ArrowRight size={14} />
        </span>
        <span className="brc-ver brc-ver--next">
          <small>{nextLabel}</small>v{toNo}
        </span>
        {(goLive || goLiveText) && (
          <span className="brc-summary__date">
            <CalendarCheck size={13} />
            {goLiveText ?? `Goes live ${goLive}`}
          </span>
        )}
      </div>
      <div className="brc-summary__counts">
        {counts.length ? (
          counts.map(([k, n]) => {
            const { tone, Icon } = kindOf(k);
            return (
              <span key={k} className={`brc-count brs-tone-${tone}`}>
                <Icon size={12} strokeWidth={2} />
                <b>{n}</b> {k === 'Tests' ? (n === 1 ? 'test change' : 'test changes') : k.toLowerCase()}
              </span>
            );
          })
        ) : (
          <span className="brc-count brs-tone-0">No decision changes</span>
        )}
      </div>
    </div>
  );
}

export function BrChangeList({ changes, padded = false }) {
  if (!changes.length) return <p className="brs-empty-line">No decision changes: this version has the same decisions as the one it replaces.</p>;
  return (
    <ol className={`brc-list${padded ? ' brc-list--padded' : ''}`}>
      {changes.map((c, i) => {
        const { tone, Icon, label } = kindOf(c.kind);
        const was = c.kind === 'Changed' ? c.was : c.kind === 'Removed' ? (c.was ?? c.text) : null;
        const now = c.kind === 'Changed' ? c.now : c.kind === 'Added' ? (c.now ?? c.text) : null;
        return (
          <li key={`${c.name}-${i}`} className={`brc-card brs-tone-${tone}`}>
            <span className="brc-card__icon" aria-hidden="true">
              <Icon size={13} strokeWidth={2} />
            </span>
            <div className="brc-card__body">
              <div className="brc-card__head">
                <b>{c.name}</b>
                <span className="brc-card__kind">{label}</span>
              </div>
              {was && now ? (
                <div className="brc-diff">
                  <p className="brc-diff__was">
                    <span>Was</span>
                    {was}
                  </p>
                  <p className="brc-diff__now">
                    <span>Now</span>
                    {now}
                  </p>
                </div>
              ) : now ? (
                <p className="brc-logic">{now}</p>
              ) : was ? (
                <p className="brc-logic brc-logic--gone">{was}</p>
              ) : (
                c.text && <p className="brc-card__text">{c.text}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function BrEvidence({ evidence }) {
  const tiles = [
    { Icon: FlaskConical, tone: 1, label: 'Sample deals', value: evidence.tests ? `${evidence.tests} gave the expected answer` : null, empty: 'None set up (optional)' },
    { Icon: ListChecks, tone: 0, label: 'Decisions with a sample', value: evidence.decisionsWithSample != null ? String(evidence.decisionsWithSample) : null, empty: 'None' },
    { Icon: GitCompareArrows, tone: 2, label: 'Simulation', value: evidence.simulation || null, empty: 'Not run', wide: true },
    { Icon: FileText, tone: 3, label: 'Source reference', value: evidence.sourceRef || null, empty: 'Not given' },
  ];
  return (
    <div className="brc-evidence">
      {tiles.map(({ Icon, tone, label, value, empty, wide }) => (
        <div key={label} className={`brc-tile brs-tone-${tone}${wide && value ? ' brc-tile--wide' : ''}${value ? '' : ' is-empty'}`}>
          <span className="brc-tile__icon" aria-hidden="true">
            <Icon size={13} strokeWidth={1.9} />
          </span>
          <span className="brc-tile__text">
            <small>{label}</small>
            <span>{value ?? empty}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
