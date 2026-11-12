// Market Risk: its own sidebar entry (after Operation). Its sections are placeholders for now (Limit moved to Configuration › Limits).
export const MARKET_RISK_BASE = '/market-risk';
export const MARKET_RISK_SECTIONS = [
  { seg: 'valuation', label: 'Valuation' },
  { seg: 'market-quotes', label: 'Market Quotes' },
  { seg: 'market-data-governance', label: 'Market Data Governance' },
  { seg: 'yield-curves-and-pricing', label: 'Yield Curves and Pricing' },
  { seg: 'revaluation', label: 'Revaluation' },
].map((s) => ({ ...s, to: `${MARKET_RISK_BASE}/${s.seg}` }));

// Configuration › Limits (moved from Market Risk, 12 Nov 2026): one page with a tab per sub-module (`?tab=<slug>`);
// records under /configuration/limits/<slug>/(new | :id). The old /market-risk/limit addresses redirect here.
export const OLD_LIMIT_BASE = `${MARKET_RISK_BASE}/limit`;
export const LIMIT_BASE = '/configuration/limits';
export const LIMIT_SECTIONS = [
  { slug: 'country', label: 'Country' },
  { slug: 'global-position', label: 'Global Position' },
  { slug: 'desk-limit', label: 'Desk Limit' },
  { slug: 'counterparty', label: 'Counterparty' },
  { slug: 'currency', label: 'Currency' },
  { slug: 'business-role', label: 'Business Role' },
  { slug: 'product-category', label: 'Product Category' },
  { slug: 'trading-book', label: 'Trading Book' },
  { slug: 'limit-review', label: 'Limit Review' },
  { slug: 'traders-limit', label: 'Traders Limit' },
].map((s) => ({ ...s, tab: s.slug, to: `${LIMIT_BASE}?tab=${s.slug}` }));

// the Limit sub-module showing at this address (the tab, or the record's sub-module), or null outside Limit
export const limitSectionAt = (pathname, search) => {
  if (pathname === LIMIT_BASE) {
    const tab = new URLSearchParams(search).get('tab');
    return LIMIT_SECTIONS.find((s) => s.slug === tab) ?? LIMIT_SECTIONS[0];
  }
  return LIMIT_SECTIONS.find((s) => pathname.startsWith(`${LIMIT_BASE}/${s.slug}/`)) ?? null;
};
