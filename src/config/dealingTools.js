// Operation › Dealing Tools: the front office tools (EGORA-BRD-FOT-001), a fold-out under Deals
export const DEALING_BASE = '/operation';
export const DEALING_SECTIONS = [
  { seg: 'dealer', label: 'Dealer' },
  { seg: 'deal-blotter', label: 'Deal Blotter' },
  { seg: 'fx-position', label: 'FX Position' },
  { seg: 'securities-position', label: 'Securities Position' },
  { seg: 'money-market-position', label: 'Money Market Position' },
  { seg: 'dealer-pnl', label: 'Dealer P&L' },
  { seg: 'rate-board', label: 'Rate Board' },
].map((s) => ({ ...s, tab: s.seg, to: `${DEALING_BASE}/${s.seg}` }));
export const dealingSectionAt = (pathname) => DEALING_SECTIONS.find((s) => pathname === s.to || pathname.startsWith(`${s.to}/`)) ?? null;
