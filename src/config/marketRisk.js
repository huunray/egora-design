// Market Risk: its own sidebar entry (after Operation). Its sections are placeholders for now (Limits live in Configuration › Limits: config/limits.js).
export const MARKET_RISK_BASE = '/market-risk';
export const MARKET_RISK_SECTIONS = [
  { seg: 'valuation', label: 'Valuation' },
  { seg: 'market-quotes', label: 'Market Quotes' },
  { seg: 'market-data-governance', label: 'Market Data Governance' },
  { seg: 'yield-curves-and-pricing', label: 'Yield Curves and Pricing' },
  { seg: 'revaluation', label: 'Revaluation' },
].map((s) => ({ ...s, to: `${MARKET_RISK_BASE}/${s.seg}` }));

