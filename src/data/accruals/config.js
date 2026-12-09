/*
 * Accruals (Operation › Accruals; was the Accrual Engine module until 7 Dec 2026) — reference data (configuration, not code). GL codes, benchmarks, people and minor units are the
 * Blueprint's [adapt] items, set here for Meristem / Egora.
 */
export const ACCRUALS_BASE = '/operation/accruals';
// its address until 7 Dec 2026; App forwards it here
export const OLD_ACCRUALS_BASE = '/accruals';

// component types (§3): kind time = basis × rate × day fraction; amort = total ÷ tenor days
export const TYPES = {
  INTEREST_RECEIVABLE: { kind: 'time', label: 'Interest receivable', what: 'Loan or placement interest earned daily, collected on due dates', debit: '1410 · Interest receivable', credit: '4310 · Interest income' },
  INCOME_ACCRUED: { kind: 'time', label: 'Income accrued', what: 'Commission earned daily, collected in arrears', debit: '1420 · Commission receivable', credit: '4210 · Commission income' },
  CHARGE_PERIODIC: { kind: 'time', label: 'Periodic charge', what: 'Periodic fee on a basis (commitment fee on undrawn)', debit: '1430 · Fee receivable', credit: '4230 · Fee income' },
  PENALTY_INTEREST: { kind: 'time', label: 'Penalty interest', what: 'Default interest on an overdue amount', debit: '1415 · Penalty receivable', credit: '4315 · Penalty income' },
  INCOME_DEFERRED: { kind: 'amort', label: 'Income deferred', what: 'Commission collected upfront, recognised over the tenor', debit: '2410 · Deferred commission income', credit: '4210 · Commission income' },
  CHARGE_AMORTISED: { kind: 'amort', label: 'Charge amortised', what: 'Fee collected upfront, spread over the life', debit: '2420 · Deferred fee income', credit: '4230 · Fee income' },
};
export const pairFor = (type) => ({ debit: TYPES[type].debit, credit: TYPES[type].credit });
export const MEMO_PAIR = { debit: '1419 · Interest receivable (memo)', credit: '2490 · Interest in suspense' };
export const PPA_CREDIT = '4990 · Prior-period adjustment';
export const FX_PAIR = { debit: '1410 · Interest receivable', credit: '4520 · FX revaluation gain' };

export const DAY_COUNTS = ['ACT/365F', 'ACT/360'];
export const DENOMINATOR = { 'ACT/365F': 365, 'ACT/360': 360 };
export const CURRENCIES = ['NGN', 'USD'];
export const MINOR_UNITS = { NGN: 2, USD: 2, EUR: 2, GBP: 2, JPY: 0, KWD: 3 };
export const BENCHMARKS = ['NIBOR-3M', 'TERM-SOFR-3M'];
export const COLLECTIONS = ['Monthly', 'Quarterly', 'Quarterly in arrears', 'At maturity', 'Upfront', 'On settlement'];

// the people in the seeded history (finance operations, head of finance, rates desk); in the app whoever is signed in acts
export const PEOPLE = { OPS: 'Pamela Ogochukwu', HEAD: 'Femi Adewale', RATES: 'Chinedu Okafor' };

// exception catalogue (Spec §A10); the reference build raises RATE_FIXING_MISSED
export const EXCEPTION_TYPES = {
  RATE_FIXING_MISSED: { cls: 'BLOCKING', what: 'A floating component resets and no fixing is available' },
  ACCRUAL_FAILED: { cls: 'BLOCKING', what: 'A component cannot be computed or persisted after retry' },
  ACCRUAL_RUN_INCOMPLETE: { cls: 'BLOCKING', what: 'The run ends with components unprocessed' },
  ACCRUAL_RECON_BREAK: { cls: 'BLOCKING at month-end, WARNING daily', what: 'Ledger totals do not equal GL movement' },
  SCHEDULE_GAP: { cls: 'BLOCKING', what: 'A component has no accrual for a calendar day it was active' },
  BACKDATE_BEYOND_WINDOW: { cls: 'WARNING', what: 'Amendment effective date exceeds the allowed window (90 days)' },
};
export const BACKDATE_WINDOW_DAYS = 90;
