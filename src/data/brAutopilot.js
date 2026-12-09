/*
 * Business Rules › Tier 3 autopilot: after a Tier 3 rule is created, the AI builds the whole first version on its own:
 * decisions, a decision table, a test for every decision and row, a test run and a simulation. The workspace walks
 * through the tabs as each step runs and ends on Submit for approval. Every step uses the same store calls a person would.
 */
import {
  brAlert,
  coverageOf,
  createTable,
  draftVersion,
  findBrRule,
  nextDecisionPrefill,
  runTests,
  saveDecision,
  saveRow,
  saveTest,
  simulate,
  tableOutputColumns,
  tableRowPrefill,
  termsForRule,
  testPrefill,
  testsSummary,
  workingOf,
} from './businessRules.js';
import { MODULE_TERMS } from './brProductClasses.js';

const draftOf = (key) => {
  const rule = findBrRule(key);
  const d = draftVersion(rule);
  return d ? { rule, version: workingOf(rule, d) } : { rule, version: null };
};

/** The steps, in order: the tab each one shows and what it does. run(key) → a one-line result. */
export const AUTOPILOT_STEPS = [
  {
    id: 'read',
    tab: 'decisions',
    label: 'Read the basic information',
    run: (key) => {
      const { rule } = draftOf(key);
      return `${rule.module} · ${MODULE_TERMS[rule.module]?.length ?? rule.terms.length} fields to work with`;
    },
  },
  {
    id: 'decisions',
    tab: 'decisions',
    label: 'Draft the decisions',
    run: (key) => {
      let made = 0;
      for (let i = 0; i < 3; i++) {
        const { rule, version } = draftOf(key);
        const res = saveDecision(key, version.no, nextDecisionPrefill(rule, version), { silent: true });
        if (res.ok) made++;
      }
      return `${made} decisions written`;
    },
  },
  {
    id: 'table',
    tab: 'table',
    label: 'Build the decision table',
    run: (key) => {
      const { rule, version } = draftOf(key);
      if (version.table) return 'Table already there';
      // Product class plus the module's next list field make the columns
      const lists = termsForRule(rule).filter((t) => t.type === 'list' && t.id !== 'productClass');
      const condCols = ['productClass', ...(lists[0] ? [lists[0].id] : [])];
      const res = createTable(key, version.no, { name: `${rule.name} table`, hitPolicy: 'First', condCols, outCols: tableOutputColumns(rule), convert: false });
      if (!res.ok) return res.error;
      let rows = 0;
      for (let i = 0; i < 3; i++) {
        const fresh = draftOf(key);
        const row = tableRowPrefill(fresh.rule, fresh.version);
        if (row && saveRow(key, version.no, row).ok) rows++;
      }
      return `${rows} rows and a default row`;
    },
  },
  {
    id: 'tests',
    tab: 'tests',
    label: 'Write a test for every decision and row',
    run: (key) => {
      let made = 0;
      for (let i = 0; i < 12; i++) {
        const { rule, version } = draftOf(key);
        if (i > 0 && !coverageOf(rule, version).uncovered.some((x) => x.kind !== 'default')) break;
        if (saveTest(key, version.no, testPrefill(rule, version)).ok) made++;
      }
      return `${made} tests written`;
    },
  },
  {
    id: 'run',
    tab: 'tests',
    label: 'Run the tests',
    run: (key) => {
      const { version } = draftOf(key);
      const res = runTests(key, version.no);
      return res.ok ? `${res.run.passed} of ${res.run.total} pass` : res.error;
    },
  },
  {
    id: 'simulate',
    tab: 'tests',
    label: 'Simulate on past deals',
    run: (key) => {
      const { version } = draftOf(key);
      const res = simulate(key, version.no, { silent: true });
      return res.ok ? `Replayed ${res.simulation.replayed} past results (${res.simulation.window})` : res.error;
    },
  },
  {
    id: 'version',
    tab: 'versions',
    label: 'Prepare version v1',
    run: (key) => `v${draftOf(key).version.no} draft, ready to submit`,
  },
  {
    id: 'monitoring',
    tab: 'monitoring',
    label: 'Set up monitoring',
    run: () => 'Evaluations and health tracked once live',
  },
];

/** What the AI built, for the closing card. */
export function autopilotSummary(key) {
  const { rule, version } = draftOf(key);
  if (!version) return null;
  const s = version.tests.length ? testsSummary(rule, version) : null;
  const out = {
    decisions: version.decisions.length,
    rows: version.table ? version.table.rows.length : 0,
    tests: version.tests.length,
    passing: s?.passing ?? 0,
    simulation: version.simulation?.summary ?? null,
    no: version.no,
  };
  brAlert('success', `The AI built ${rule.name}: ${out.decisions} decisions, a table with ${out.rows} rows and ${out.tests} tests (${out.passing} pass). Check it, then submit v${out.no} for approval.`);
  return out;
}
