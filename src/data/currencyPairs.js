import { createApprovalStore, seedActivity } from './approvalStore.js';
import { fxRate } from './fxReference.js';

/*
 * Currency pairs: 1 unit of Base priced in Quote (mock data). Each pair carries its own quoting
 * and tolerance settings — spot days, point value, rate type, basis point and the rounding/rate
 * tolerances used when a deal is booked against it.
 */

export const RATE_TYPES = ['Direct', 'Indirect'];

export const PAIR_FIELDS = {
  spotDays: 'Spot Days',
  pointValue: 'Point Value',
  rateType: 'Rate Type',
  basisPoint: 'Basis Point',
  rateReductionTolerance: 'Rate Reduction Tolerance (%)',
  rateIncreaseTolerance: 'Rate Increase Tolerance (%)',
  amountToleranceRoundUp: 'Amount Tolerance Round-up',
  amountToleranceRoundDown: 'Amount Tolerance Round-down',
  effectiveDate: 'Effective Date',
  attributes: 'Additional information',
};

let seq = 0;
const seed = (base, quote, values) => ({
  id: String(++seq),
  base,
  quote,
  spotDays: 2,
  pointValue: 0.0001,
  rateType: 'Direct',
  basisPoint: 1,
  rateReductionTolerance: 0.5,
  rateIncreaseTolerance: 0.5,
  amountToleranceRoundUp: 0.01,
  amountToleranceRoundDown: 0.01,
  effectiveDate: '2020-01-06',
  attributes: [],
  ...values,
  status: 'Active',
  pending: null,
  createdAt: '2020-01-06T10:00:00',
  updatedAt: '2020-01-07T09:30:00',
  activity: seedActivity({ createdBy: 'Sarah Ojomo', createdAt: '2020-01-06T10:00:00', approvedBy: 'Omotoyosi Iodeyeyiwa', approvedAt: '2020-01-07T09:30:00' }),
});

const SEED = [
  seed('USD', 'EUR', { rateReductionTolerance: 0.4, rateIncreaseTolerance: 0.4 }),
  seed('EUR', 'USD', {}),
  seed('GBP', 'USD', { basisPoint: 2 }),
  seed('USD', 'JPY', { pointValue: 0.01, rateType: 'Indirect', amountToleranceRoundUp: 1, amountToleranceRoundDown: 1 }),
  seed('USD', 'CHF', {}),
  seed('USD', 'NGN', {
    spotDays: 0,
    pointValue: 0.01,
    basisPoint: 5,
    rateReductionTolerance: 1,
    rateIncreaseTolerance: 1,
    effectiveDate: '2024-03-18',
  }),
  seed('EUR', 'GBP', { effectiveDate: '' }),
  seed('GBP', 'EUR', {}),
];

// GBP/EUR: a change waiting for someone else's approval
Object.assign(SEED[7], {
  status: 'Pending approval',
  pending: {
    type: 'edit',
    by: 'Sarah Ojomo',
    at: '2026-10-09T13:40:00',
    previousStatus: 'Active',
    values: { basisPoint: 3 },
    changes: [{ field: 'Basis Point', from: '1', to: '3' }],
  },
});

const store = createApprovalStore({
  seed: SEED,
  fields: PAIR_FIELDS,
  audit: { object: 'Currency Pair', id: (p) => `${p.base}/${p.quote}`, name: (p) => `${p.base}/${p.quote}` },
  display: (field, value) => {
    if (field === 'effectiveDate') return value || '—';
    if (field === 'attributes') return value.map((a) => `${a.key}: ${a.value}`).join(', ');
    return value;
  },
});

export const pairsStore = {
  ...store,
  findDirection: (base, quote) => store.find((p) => p.base === base && p.quote === quote),
};

export const usePairs = store.use;
export const pairLabel = (p) => `${p.base}/${p.quote}`;
export const pairsFor = (pairs, code) => pairs.filter((p) => p.base === code || p.quote === code);

// Indicative rate for display only (no quoting factors are stored any more)
export const sampleRate = (p) => fxRate(p.base, p.quote);
