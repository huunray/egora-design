// Configuration › Market Risks › Revaluation: SCR-01C Settings (EGORA-BRD-REV-001 v0.3), one record per legal entity,
// on the Products engine (stepper form, list, view, four-eyes approval in Home › My Work, FR-RV-04).
import { SlidersHorizontal } from 'lucide-react';
import { createProductStore, f, isBlank, nextId, num, seeded } from '../products/core.js';
import { bankEntities } from '../products/refs.js';
import { RATE_SETS, defaultEntity, settingsFor as mdSettingsFor } from '../marketData/defs.js';
import { RV_BASE, rvTab } from '../../config/marketRisk.js';

const entityName = (id) => bankEntities().find((e) => e.id === id)?.shortName ?? id;
const RATE_ITEM = { OFFICIAL: 'USDNGN.OFFICIAL.CLOSE', INTERBANK: 'USDNGN.INTERBANK', MARKET: 'USDNGN.MARKET', FIXING: 'USDNGN.FIXING', INTERNAL: 'USDNGN.INTERNAL' };
export const rateSetLabel = (s) => `${s} (${RATE_ITEM[s] ?? `USDNGN.${s}`})`;

export const rvSettingsDef = {
  key: 'rvSettings',
  base: `${RV_BASE}/settings`,
  listTo: rvTab('settings'),
  title: 'Revaluation Settings',
  one: 'Revaluation settings',
  icon: SlidersHorizontal,
  flow: 'classic',
  retire: 'Deactivate',
  tabs: [
    {
      id: 'settings',
      label: 'Revaluation Settings',
      sections: [
        {
          title: 'Run',
          fields: [
            f.sel('trigger', 'Run Trigger', ['After official curves are built', 'At a set time'], { req: true, info: 'What starts the daily revaluation run: as soon as the official curves are built, or at a fixed time. The run values every open deal and security and produces the gains and losses for posting. Changes need checker approval and take effect from the next business day, so the current run is not affected.' }),
            f.time('latestStart', 'Latest Start Time', { req: true, info: 'The latest time, in the entity’s time zone, at which the revaluation run begins. If curves are late or one failed, the run still starts at this time and applies the rules for deals that cannot be valued, so end-of-day is not held up. With the At a set time trigger it is the run’s start time.' }),
            f.sel('cannotValue', 'Deal Cannot Be Valued', ['Keep last value, flag it', 'Leave unvalued and raise exception'], { req: true }),
            f.num('escalate', 'Escalate After (BD)', { req: true, info: 'How many business days a deal may stay on a kept, last-known value before the Market Data Owner and Finance are alerted. This stops out-of-date valuations from sitting unnoticed in the books. Set 1 to 10 business days.' }),
          ],
        },
        {
          title: 'FX Revaluation, Levels and History',
          fields: [
            f.sel('fxReval', 'FX Revaluation', ['On, daily', 'On, month-end', 'Off'], { req: true }),
            f.sel('fxRate', 'FX Revaluation Rate', RATE_SETS.map((s) => ({ value: s, label: rateSetLabel(s) })), { req: true, info: 'Which rate set converts foreign currency balances and valuations into the base currency during revaluation, for every currency pair; usually the OFFICIAL closing rates. The choice directly changes the revalued amounts and the FX gains or losses posted to the books.' }),
            f.sel('manualLevel', 'Level for Manual Prices', ['Level 3', 'Level 2'], { req: true }),
            f.num('history', 'Snapshot History (years)', { req: true, info: 'How many years of revaluation snapshots are kept: each run’s values, inputs and results per deal. They support audit, reconciliation with the ledger and reporting on past dates. Set 5 to 30 years.' }),
            f.ro('onCorrection', 'On Market Data Correction', (v) => `From Market Data Governance: ${(mdSettingsFor(v.entity)?.correction ?? 'Notify and owner decides').replace(/^./, (c) => c.toLowerCase())}`),
            f.ro('postingRules', 'Posting Rules', () => 'Per accounting book (Accounting and Posting)'),
          ],
        },
      ],
    },
  ],
  // no Legal Entity field (2 Dec 2026): a new record takes the bank's entity, like Pricing Setup
  blank: () => ({ entity: defaultEntity(), trigger: 'After official curves are built', latestStart: '19:00', cannotValue: 'Keep last value, flag it', escalate: '3', fxReval: 'On, daily', fxRate: 'OFFICIAL', manualLevel: 'Level 3', history: '10' }),
  sample: () => ({}),
  onChange: () => ({}),
  validate(v) {
    const e = {};
    if (!isBlank(v.escalate) && !(num(v.escalate) >= 1 && num(v.escalate) <= 10)) e.escalate = '1 to 10 business days';
    if (!isBlank(v.history) && !(num(v.history) >= 5 && num(v.history) <= 30)) e.history = '5 to 30 years';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${entityName(r.v.entity)}`,
    columns: [
      { header: 'Legal Entity', get: (r) => entityName(r.v.entity), strong: true },
      { header: 'Run Trigger', get: (r) => (r.v.trigger === 'At a set time' ? `At ${r.v.latestStart}` : `After curves, latest ${r.v.latestStart}`) },
      { header: 'Deal Cannot Be Valued', get: (r) => r.v.cannotValue },
      { header: 'FX Revaluation', get: (r) => r.v.fxReval },
      { header: 'Version', get: (r) => `v${r.version}` },
    ],
    filters: [],
  },
  hero: (r) => ({ tag: r.id, title: entityName(r.v.entity), subtitle: `${r.v.trigger} · latest start ${r.v.latestStart}` }),
  facts: (r) => [['Starts', r.v.trigger === 'At a set time' ? `At ${r.v.latestStart}` : 'After curves'], ['Latest start', r.v.latestStart], ['FX revaluation', r.v.fxReval], ['Settings version', `v${r.version}`]],
  retireMsg: () => 'The entity stops running revaluation.',
  task: { subject: 'Revaluation settings', from: 'Revaluation', category: 'market-data' },
};
export const rvSettingsStore = createProductStore({
  seed: () => bankEntities().map((e, i) => seeded(`RVS-00000${i + 1}`, 'Active', { ...rvSettingsDef.blank(), entity: e.id }, { version: 1 })),
  newId: (_v, all) => nextId('RVS-', 6, all, 1),
  def: () => rvSettingsDef,
});
rvSettingsDef.store = rvSettingsStore;
export const rvSettingsFor = (entity) => (rvSettingsStore.getAll().find((r) => r.v.entity === entity && r.status === 'Active') ?? rvSettingsStore.getAll()[0])?.v ?? rvSettingsDef.blank();
