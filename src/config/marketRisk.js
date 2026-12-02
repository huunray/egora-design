// Configuration › Market Risks (1 Dec 2026): three sub-modules, before Products. Market Data Governance is built from
// EGORA-BRD-MDG-001 v0.3, Yield Curves and Pricing from EGORA-BRD-YCP-001 v0.2, Revaluation from EGORA-BRD-REV-001 v0.3.
// (Limits live in Configuration › Limits: config/limits.js.)
export const MARKET_RISK_BASE = '/configuration/market-risks';
export const MARKET_RISK_SECTIONS = [
  { seg: 'market-data-governance', label: 'Market Data Governance', short: 'Market Governance' },
  { seg: 'yield-curves-and-pricing', label: 'Yield Curves and Pricing' },
  { seg: 'revaluation', label: 'Revaluation' },
].map((s) => ({ ...s, tab: s.seg, to: `${MARKET_RISK_BASE}/${s.seg}` }));

export const MDG_BASE = MARKET_RISK_SECTIONS[0].to;
// the four tabs of Market Data Governance (SCR-04 Sign-off and Publish opens from Home › My Work and the Workbench)
export const MDG_TABS = [
  { value: 'items', label: 'Market Data Item Definition' },
  { value: 'sources', label: 'Source and Settings' },
  { value: 'workbench', label: 'Market Data Workbench' },
  { value: 'history', label: 'History and Correction' },
];
export const mdgTab = (tab, more = '') => `${MDG_BASE}${tab === 'items' ? '' : `?tab=${tab}`}${more ? `${tab === 'items' ? '?' : '&'}${more}` : ''}`;

// Yield Curves and Pricing (EGORA-BRD-YCP-001 v0.2): three small tabs
export const YC_BASE = MARKET_RISK_SECTIONS[1].to;
export const YC_TABS = [
  { value: 'curves', label: 'Curves Definition' },
  { value: 'pricing', label: 'Pricing Setup' },
  { value: 'monitor', label: 'Curve Build Monitor' },
];
export const ycTab = (tab) => `${YC_BASE}${tab === 'curves' ? '' : `?tab=${tab}`}`;

// Revaluation (EGORA-BRD-REV-001 v0.3): the Revaluation Monitor with two small tabs, Run (SCR-01A, with SCR-01B Rerun)
// and Settings (SCR-01C); SCR-02 is the Revaluation tab on every deal's page
export const RV_BASE = MARKET_RISK_SECTIONS[2].to;
export const RV_TABS = [
  { value: 'run', label: 'Run' },
  { value: 'settings', label: 'Settings' },
];
export const rvTab = (tab) => `${RV_BASE}${tab === 'run' ? '' : `?tab=${tab}`}`;
