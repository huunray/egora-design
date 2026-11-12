import { useMemo } from 'react';
import { DEALS, INSTRUMENT_RATES, MARKET_RATES, WORKFLOW_TASKS } from './mockData.js';
import { dealWorkflowTasks, useDeals } from './deals.js';
import { batchWorkflowTasks, useBatches } from './batchDeals.js';

/*
 * The numbers behind the Configuration › Dashboards cards, shared by each card and its expanded view.
 * Deal, batch and workflow figures come from the live stores where the app has them; the rest
 * (P&L, limits, maturities, money-market rates…) is repeatable sample data until the API exists.
 */

export const TO_NGN = { NGN: 1, USD: 1627.5, EUR: 1765, GBP: 2052 };
export const CCY_NAME = { NGN: 'Nigerian Naira', USD: 'US Dollar', EUR: 'Euro', GBP: 'Pound Sterling' };
export const ngn = (amount, ccy) => amount * (TO_NGN[ccy] ?? 1);
export const pct = (v, total) => `${Math.round((v / (total || 1)) * 100)}%`;

export const countBy = (rows, key) => {
  const m = new Map();
  rows.forEach((r) => m.set(r[key], (m.get(r[key]) ?? 0) + 1));
  return [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
};

// a smooth, repeatable series
export const series = (seed, n, base, swing) => Array.from({ length: n }, (_, i) => base + swing * (Math.sin(i / 2.1 + seed) + 0.45 * Math.cos(i * 1.7 + seed * 2)) + i * swing * 0.08);

const dayLabel = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};
const isoIn = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/* ---------- deals ---------- */

// every item in an approval queue: live deals and batches, plus the sample settlement / limit tasks
export function useWorkflowTasks() {
  const deals = useDeals();
  const batches = useBatches();
  return useMemo(() => [...dealWorkflowTasks(deals), ...batchWorkflowTasks(batches), ...WORKFLOW_TASKS.map((t) => ({ ...t, product: t.type }))], [deals, batches]);
}
export const isWaiting = (t) => ['Submitted', 'Pending'].includes(t.status);

export const VOLUME_SERIES = series(0, 14, 560e6, 120e6).map((value, i) => ({ label: dayLabel(i - 13), value: Math.round(value / 1e6) * 1e6 }));
export const productMix = () => countBy(DEALS, 'product').slice(0, 6);
export const statusMix = () => countBy(DEALS, 'status');
export const recentDeals = () => [...DEALS].sort((a, b) => b.trade.localeCompare(a.trade));

export function currencyExposure() {
  const by = new Map();
  DEALS.forEach((d) => {
    const c = by.get(d.currency) ?? { value: 0, deals: 0 };
    by.set(d.currency, { value: c.value + d.balance, deals: c.deals + 1 });
  });
  const rows = [...by].map(([ccy, c]) => ({ ccy, ...c, ngn: ngn(c.value, ccy) })).sort((a, b) => b.ngn - a.ngn);
  const total = rows.reduce((t, r) => t + r.ngn, 0);
  return rows.map((r) => ({ ...r, share: r.ngn / (total || 1) }));
}

export function counterpartyExposure() {
  const by = new Map();
  DEALS.forEach((d) => {
    const c = by.get(d.counterparty) ?? { value: 0, deals: 0 };
    by.set(d.counterparty, { value: c.value + ngn(d.balance, d.currency), deals: c.deals + 1 });
  });
  return [...by].map(([name, c]) => ({ name, ...c })).sort((a, b) => b.value - a.value);
}

export const MATURITY = [
  { label: '0–30d', value: 1.82e9, deals: 6 },
  { label: '31–90d', value: 2.95e9, deals: 8 },
  { label: '91–180d', value: 1.64e9, deals: 4 },
  { label: '181d–1y', value: 0.98e9, deals: 3 },
  { label: '1y+', value: 2.4e9, deals: 3 },
];

// deals by how long they run (24, like the Home deals)
export const TENOR = [
  { label: 'Overnight', value: 4 },
  { label: '≤ 30 days', value: 6 },
  { label: '31–90 days', value: 7 },
  { label: '91–180 days', value: 4 },
  { label: '181–365 days', value: 2 },
  { label: '> 1 year', value: 1 },
];

export const COUNTERPARTY_TYPES = [
  { label: 'Banks', value: 4.9e9 },
  { label: 'Government', value: 3.6e9 },
  { label: 'Corporates', value: 2.1e9 },
  { label: 'Funds', value: 1.2e9 },
  { label: 'Individuals', value: 0.4e9 },
];

// daily P&L for two weeks, ending today
export const PNL = series(3, 14, 6e6, 22e6).map((v, i) => ({ label: dayLabel(i - 13), value: Math.round(v / 1e5) * 1e5 }));

// deals booked by weekday and hour (09:00–16:00)
export const HOURS = [9, 10, 11, 12, 13, 14, 15, 16];
export const HEATMAP = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((day, r) => ({
  day,
  counts: HOURS.map((h, c) => Math.max(0, Math.round(4 + 3.2 * Math.sin((c + 1) / 1.6) + 2.2 * Math.cos(r * 1.3 + c) - (h === 13 ? 3 : 0)))),
}));

// expected inflows and outflows by time bucket (NGN)
export const LIQUIDITY_GAP = [
  { label: '0–7d', inflow: 2.4e9, outflow: 1.9e9 },
  { label: '8–30d', inflow: 1.6e9, outflow: 2.2e9 },
  { label: '31–90d', inflow: 2.9e9, outflow: 2.1e9 },
  { label: '91–180d', inflow: 1.2e9, outflow: 1.5e9 },
  { label: '181d+', inflow: 2.2e9, outflow: 1.4e9 },
];

// deals falling due in the next 30 days
export const MATURING = [
  { ref: 'ZCB2026/0000214', counterparty: 'Access Bank Plc', product: 'Treasury Bill', amount: 450e6, currency: 'NGN', date: isoIn(2) },
  { ref: 'FGN2026/0001021', counterparty: 'Debt Management Office', product: 'FGN Bond', amount: 1.2e9, currency: 'NGN', date: isoIn(5) },
  { ref: 'IBC2026/0000162', counterparty: 'Fidelity Bank', product: 'Interbank Call', amount: 300e6, currency: 'NGN', date: isoIn(9) },
  { ref: 'FXS2026/0000231', counterparty: 'Stanbic IBTC Holdings', product: 'FX Swap', amount: 1.8e6, currency: 'USD', date: isoIn(14) },
  { ref: 'CPP2026/0000127', counterparty: 'Dangote Cement Plc', product: 'Commercial Paper', amount: 750e6, currency: 'NGN', date: isoIn(21) },
  { ref: 'MMD2026/0000088', counterparty: 'GTBank', product: 'Term Deposit', amount: 500e6, currency: 'NGN', date: isoIn(28) },
];

// counterparty limits: approved and used (NGN)
export const LIMITS = [
  { name: 'Access Bank Plc', limit: 5e9, used: 3.91e9 },
  { name: 'Zenith Bank Plc', limit: 4.5e9, used: 4.1e9 },
  { name: 'GTBank', limit: 4e9, used: 3.1e9 },
  { name: 'Fidelity Bank', limit: 2.2e9, used: 2e9 },
  { name: 'First Bank of Nigeria', limit: 3e9, used: 1.79e9 },
  { name: 'Central Bank of Nigeria', limit: 10e9, used: 2.5e9 },
];
export const limitUse = () => {
  const used = LIMITS.reduce((t, l) => t + l.used, 0);
  const limit = LIMITS.reduce((t, l) => t + l.limit, 0);
  return { used, limit, share: used / limit };
};

export const SETTLEMENTS_TODAY = [
  { ref: 'ZCB2026/0000301', counterparty: 'Access Bank Plc', amount: 320e6, currency: 'NGN' },
  { ref: 'IBC2026/0000171', counterparty: 'GTBank', amount: 250e6, currency: 'NGN' },
  { ref: 'FXS2026/0000240', counterparty: 'Stanbic IBTC Holdings', amount: 0.9e6, currency: 'USD' },
  { ref: 'FGN2026/0001033', counterparty: 'Debt Management Office', amount: 410e6, currency: 'NGN' },
  { ref: 'MMD2026/0000091', counterparty: 'Fidelity Bank', amount: 120e6, currency: 'NGN' },
  { ref: 'CPP2026/0000131', counterparty: 'MTN Nigeria Communications Plc', amount: 95e6, currency: 'NGN' },
  { ref: 'REP2026/0005812', counterparty: 'United Bank for Africa', amount: 45e6, currency: 'NGN' },
];

// net FX position per currency against NGN (positive = long)
export const FX_POSITIONS = [
  { ccy: 'USD', position: 3.2e6 },
  { ccy: 'EUR', position: -0.45e6 },
  { ccy: 'GBP', position: 0.28e6 },
];

export const PORTFOLIO_YIELD = [
  { label: 'Treasury Bills', yield: 18.4, weight: 0.42 },
  { label: 'FGN Bonds', yield: 16.9, weight: 0.31 },
  { label: 'Commercial Paper', yield: 21.0, weight: 0.12 },
  { label: 'Placements', yield: 15.2, weight: 0.15 },
];
export const portfolioYield = () => PORTFOLIO_YIELD.reduce((t, p) => t + p.yield * p.weight, 0);

/* ---------- markets ---------- */

export const fxRates = () => (MARKET_RATES.find((g) => /exchange/i.test(g.group)) ?? MARKET_RATES[0]).items.slice(0, 6);

const cbn = (label) => INSTRUMENT_RATES.flatMap((g) => g.items).find((r) => r.label === label);
export const MONEY_RATES = [
  { id: 'mpr', symbol: 'MPR', last: '27.50%', change: 0, unit: ' bps' },
  { id: 'nibor-on', symbol: 'NIBOR O/N', last: '29.10%', change: 40, unit: ' bps' },
  { id: 'nibor-1m', symbol: 'NIBOR 1M', last: '27.85%', change: -20, unit: ' bps' },
  { id: 'nibor-3m', symbol: 'NIBOR 3M', last: '28.40%', change: 10, unit: ' bps' },
  { id: 'sdf', symbol: 'SDF', last: cbn('Standing Deposit Facility')?.rate ?? '26.75%', change: 0, unit: ' bps' },
  { id: 'slf', symbol: 'SLF', last: cbn('Standing Lending Facility')?.rate ?? '32.75%', change: 0, unit: ' bps' },
];

// USD/NGN for the last 30 days, ending on today's rate
export const USDNGN = series(2, 30, 1605, 14).map((v, i, all) => ({ label: dayLabel(i - 29), value: Math.round((v + (1627.5 - all[all.length - 1])) * 100) / 100 }));

// tenor label from today to a maturity date
const tenor = (iso) => {
  const months = Math.round((new Date(iso) - new Date()) / (30.44 * 864e5));
  return months < 12 ? `${Math.max(1, months)}M` : `${Math.round(months / 12)}Y`;
};
export const yieldPoints = () =>
  INSTRUMENT_RATES.flatMap((g) => g.items.map((r) => ({ ...r, group: g.group })))
    .filter((r) => r.maturity && /Bills|Bonds/.test(r.group))
    .map((r) => ({ label: tenor(r.maturity), name: r.label, rate: parseFloat(r.rate), change: r.change, at: new Date(r.maturity).getTime() }))
    .sort((a, b) => a.at - b.at);
