/*
 * Reference data shared by the currency section (mock, until the API exists):
 * indicative FX rates, trading books, legal entities and the GL chart of accounts.
 */

// Units of each currency per 1 USD (indicative mid rates)
const PER_USD = {
  USD: 1,
  EUR: 0.9234,
  GBP: 0.7874,
  JPY: 149.85,
  CHF: 0.8812,
  AUD: 1.5211,
  CAD: 1.3685,
  CNY: 7.2405,
  INR: 83.92,
  NGN: 1612.5,
  AED: 3.6725,
  SGD: 1.341,
  ZAR: 18.402,
};

// 1 base = rate × quote
export const fxRate = (base, quote) => (PER_USD[base] && PER_USD[quote] ? PER_USD[quote] / PER_USD[base] : 1);

// Egora reports in NGN
export const BASE_CURRENCY = 'NGN';

export const LEGAL_ENTITIES = [
  { code: 'EGT', name: 'EGORA Treasury Ltd', role: 'Processing Org' },
  { code: 'MSL', name: 'Meristem Securities Ltd', role: 'Processing Org' },
  { code: 'DCP', name: 'Dangote Cement Plc', role: 'Counterparty' },
  { code: 'ACB', name: 'Access Bank Plc', role: 'Counterparty' },
];

export const processingOrgs = () => LEGAL_ENTITIES.filter((e) => e.role === 'Processing Org');
export const findEntity = (name) => LEGAL_ENTITIES.find((e) => e.name === name);

export const TRADING_BOOKS = [
  { code: 'TBK000124', name: 'FX Spot Trading Book', entity: 'EGORA Treasury Ltd' },
  { code: 'TBK000126', name: 'FX Forwards Book', entity: 'EGORA Treasury Ltd' },
  { code: 'TBK000120', name: 'NGN Fixed Income Book', entity: 'Meristem Securities Ltd' },
  { code: 'TBK000131', name: 'Money Market Book', entity: 'Meristem Securities Ltd' },
];

export const findBook = (code) => TRADING_BOOKS.find((b) => b.code === code);
export const bookLabel = (code) => {
  const b = findBook(code);
  return b ? `${b.code} ${b.name}` : code || 'All books';
};

// General ledger accounts a position can post to
export const CHART_OF_ACCOUNTS = [
  { code: '110', name: 'CCY Position Account', kind: 'position' },
  { code: '111', name: 'EUR Position Account', kind: 'position' },
  { code: '112', name: 'GBP Position Account', kind: 'position' },
  { code: '113', name: 'JPY Position Account', kind: 'position' },
  { code: '115', name: 'NGN Position Account', kind: 'position' },
  { code: '110-EQ', name: 'USD Equivalent', kind: 'equivalent' },
  { code: '111-EQ', name: 'EUR Equivalent', kind: 'equivalent' },
  { code: '112-EQ', name: 'GBP Equivalent', kind: 'equivalent' },
  { code: '113-EQ', name: 'JPY Equivalent', kind: 'equivalent' },
  { code: '115-EQ', name: 'NGN Equivalent', kind: 'equivalent' },
  { code: '404', name: 'FX Reval Gain', kind: 'gain' },
  { code: '405', name: 'FX Reval Gain – Forwards', kind: 'gain' },
  { code: '504', name: 'FX Reval Loss', kind: 'loss' },
  { code: '505', name: 'FX Reval Loss – Forwards', kind: 'loss' },
];

export const glLabel = (code) => {
  const a = CHART_OF_ACCOUNTS.find((x) => x.code === code);
  return a ? `${a.code} ${a.name}` : code;
};
export const glOptions = (kind) => CHART_OF_ACCOUNTS.filter((a) => a.kind === kind).map((a) => ({ value: a.code, label: `${a.code} — ${a.name}` }));

// Deterministic pseudo-random number in [0, 1) from a string — keeps mock data stable
export function seeded(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}
