import { createApprovalStore, isLive, seedActivity } from './approvalStore.js';

/*
 * Currencies: how each one settles and is priced (mock data until the API is wired up).
 * Each currency links to one Country (by ISO code). Changes go through maker-checker approval —
 * see approvalStore.js.
 */

// ISO 4217 reference list: code, name, minor unit (decimal places) and 3-digit numeric code
export const ISO_CURRENCIES = [
  ['USD', 'US Dollar', 2, '840'], ['EUR', 'Euro', 2, '978'], ['GBP', 'British Pound', 2, '826'], ['JPY', 'Japanese Yen', 0, '392'],
  ['CHF', 'Swiss Franc', 2, '756'], ['AUD', 'Australian Dollar', 2, '036'], ['CAD', 'Canadian Dollar', 2, '124'], ['CNY', 'Chinese Yuan', 2, '156'],
  ['INR', 'Indian Rupee', 2, '356'], ['NGN', 'Nigerian Naira', 2, '566'], ['AED', 'UAE Dirham', 2, '784'], ['SGD', 'Singapore Dollar', 2, '702'],
  ['ZAR', 'South African Rand', 2, '710'], ['HKD', 'Hong Kong Dollar', 2, '344'], ['NZD', 'New Zealand Dollar', 2, '554'], ['SEK', 'Swedish Krona', 2, '752'],
  ['NOK', 'Norwegian Krone', 2, '578'], ['DKK', 'Danish Krone', 2, '208'], ['KES', 'Kenyan Shilling', 2, '404'], ['GHS', 'Ghanaian Cedi', 2, '936'],
  ['XOF', 'West African CFA Franc', 0, '952'], ['EGP', 'Egyptian Pound', 2, '818'], ['SAR', 'Saudi Riyal', 2, '682'], ['KWD', 'Kuwaiti Dinar', 3, '414'],
  ['BHD', 'Bahraini Dinar', 3, '048'], ['BRL', 'Brazilian Real', 2, '986'], ['MXN', 'Mexican Peso', 2, '484'], ['KRW', 'South Korean Won', 0, '410'],
].map(([code, name, minor, numeric]) => ({ code, name, minor, numeric }));

export const isoCurrency = (code) => ISO_CURRENCIES.find((c) => c.code === code);

// Benchmark rates; `ceased` ones are LIBOR-style indices that are no longer published
export const REF_INDICES = [
  { code: 'SOFR', currency: 'USD' },
  { code: '€STR', currency: 'EUR' },
  { code: 'SONIA', currency: 'GBP' },
  { code: 'TONA', currency: 'JPY' },
  { code: 'SARON', currency: 'CHF' },
  { code: 'AONIA', currency: 'AUD' },
  { code: 'CORRA', currency: 'CAD' },
  { code: 'SHIBOR', currency: 'CNY' },
  { code: 'MIBOR', currency: 'INR' },
  { code: 'NIBOR', currency: 'NGN' },
  { code: 'EIBOR', currency: 'AED' },
  { code: 'SORA', currency: 'SGD' },
  { code: 'JIBAR', currency: 'ZAR' },
  { code: 'USD LIBOR', currency: 'USD', ceased: 'June 2023' },
  { code: 'GBP LIBOR', currency: 'GBP', ceased: 'December 2021' },
  { code: 'EONIA', currency: 'EUR', ceased: 'January 2022' },
];

export const TENORS = ['1M', '3M', '6M'];
export const DAY_COUNTS = ['ACT/360', 'ACT/365', '30/360'];
export const ROUNDING = ['Nearest', 'Up', 'Down'];
export const CURRENCY_TYPES = ['Major', 'Minor', 'Exotic'];

export const CURRENCY_FIELDS = {
  name: 'Name',
  isoNumeric: 'ISO numeric code',
  country: 'Country',
  spotDays: 'Spot days',
  rounding: 'Rounding',
  dayCount: 'Day count',
  decimals: 'Decimals',
  rateDecimals: 'Rate decimals',
  refIndex: 'Reference index',
  tenor: 'Tenor',
  holiday: 'Holiday',
  timeZone: 'Time zone',
  settlementCutoff: 'Settlement cut-off',
  tradingCutoff: 'Trading cut-off',
  type: 'Currency type',
  riskCurrency: 'Risk currency',
  active: 'Active',
  reporting: 'Reporting currency',
  financialCenter: 'Financial center',
  comment: 'Comment',
  externalCode: 'External system code',
  attributes: 'Additional information',
};

const SUBMITTER = 'Sarah Ojomo';
const APPROVER = 'Omotoyosi Iodeyeyiwa';

let seq = 0;
const seed = (code, values, usage) => ({
  id: String(++seq),
  code,
  name: isoCurrency(code).name,
  isoNumeric: isoCurrency(code).numeric,
  rounding: 'Nearest',
  decimals: isoCurrency(code).minor,
  riskCurrency: false,
  active: true,
  reporting: false,
  comment: '',
  externalCode: '',
  attributes: [],
  ...values,
  usage,
  status: 'Active',
  pending: null,
  createdAt: '2019-12-16T09:40:00',
  updatedAt: '2025-06-02T14:10:00',
  activity: seedActivity({ createdBy: SUBMITTER, createdAt: '2019-12-16T09:40:00', approvedBy: APPROVER, approvedAt: '2019-12-17T10:02:00' }),
});

const SEED = [
  seed('USD', { holiday: 'USNYC', country: 'US', spotDays: 2, dayCount: 'ACT/360', rateDecimals: 5, refIndex: 'SOFR', tenor: '3M', timeZone: 'America/New_York', settlementCutoff: '17:00', tradingCutoff: '16:00', type: 'Major', reporting: true, financialCenter: 'New York', externalCode: 'T24-USD' }, { legalEntities: 41, openPositions: 230 }),
  seed('EUR', { holiday: 'DEFRA', country: 'DE', spotDays: 2, dayCount: 'ACT/360', rateDecimals: 5, refIndex: '€STR', tenor: '3M', timeZone: 'Europe/Berlin', settlementCutoff: '16:00', tradingCutoff: '15:00', type: 'Major', financialCenter: 'Frankfurt' }, { legalEntities: 18, openPositions: 96 }),
  seed('GBP', { holiday: 'GBLON', country: 'GB', spotDays: 2, dayCount: 'ACT/365', rateDecimals: 5, refIndex: 'SONIA', tenor: '3M', timeZone: 'Europe/London', settlementCutoff: '16:00', tradingCutoff: '15:30', type: 'Major', financialCenter: 'London' }, { legalEntities: 12, openPositions: 64 }),
  seed('JPY', { holiday: 'JPTYO', country: 'JP', spotDays: 2, dayCount: 'ACT/365', rateDecimals: 3, refIndex: 'TONA', tenor: '3M', timeZone: 'Asia/Tokyo', settlementCutoff: '15:00', tradingCutoff: '14:00', type: 'Major', financialCenter: 'Tokyo' }, { legalEntities: 3, openPositions: 22 }),
  seed('CHF', { holiday: 'CHZRH', country: 'CH', spotDays: 2, dayCount: 'ACT/360', rateDecimals: 5, refIndex: 'SARON', tenor: '3M', timeZone: 'Europe/Zurich', settlementCutoff: '16:00', tradingCutoff: '15:00', type: 'Major', financialCenter: 'Zurich' }, { legalEntities: 2, openPositions: 11 }),
  seed('AUD', { holiday: 'AUSYD', country: 'AU', spotDays: 2, dayCount: 'ACT/365', rateDecimals: 5, refIndex: 'AONIA', tenor: '3M', timeZone: 'Australia/Sydney', settlementCutoff: '16:00', tradingCutoff: '15:00', type: 'Minor', financialCenter: 'Sydney' }, { legalEntities: 1, openPositions: 8 }),
  seed('CAD', { holiday: 'CATOR', country: 'CA', spotDays: 1, dayCount: 'ACT/365', rateDecimals: 5, refIndex: 'CORRA', tenor: '3M', timeZone: 'America/Toronto', settlementCutoff: '17:00', tradingCutoff: '16:00', type: 'Minor', financialCenter: 'Toronto' }, { legalEntities: 1, openPositions: 5 }),
  seed('CNY', { holiday: 'CNBEJ', country: 'CN', spotDays: 2, dayCount: 'ACT/360', rateDecimals: 4, refIndex: 'SHIBOR', tenor: '3M', timeZone: 'Asia/Shanghai', settlementCutoff: '15:00', tradingCutoff: '11:00', type: 'Exotic', riskCurrency: true, financialCenter: 'Beijing', comment: 'Onshore CNY; offshore CNH handled as a separate risk line.' }, { legalEntities: 2, openPositions: 14 }),
  seed('INR', { holiday: 'INMUM', country: 'IN', spotDays: 2, dayCount: 'ACT/365', rateDecimals: 4, refIndex: 'MIBOR', tenor: '3M', timeZone: 'Asia/Kolkata', settlementCutoff: '15:00', tradingCutoff: '14:30', type: 'Exotic', financialCenter: 'Mumbai' }, { legalEntities: 1, openPositions: 6 }),
  seed('NGN', { holiday: 'NGLAG', country: 'NG', spotDays: 2, dayCount: 'ACT/365', rateDecimals: 4, refIndex: 'NIBOR', tenor: '3M', timeZone: 'Africa/Lagos', settlementCutoff: '15:00', tradingCutoff: '14:00', type: 'Exotic', riskCurrency: true, financialCenter: 'Lagos', externalCode: 'T24-NGN' }, { legalEntities: 24, openPositions: 180 }),
  seed('AED', { holiday: 'AEDXB', country: 'AE', spotDays: 2, dayCount: 'ACT/360', rateDecimals: 4, refIndex: 'EIBOR', tenor: '3M', timeZone: 'Asia/Dubai', settlementCutoff: '14:00', tradingCutoff: '13:00', type: 'Minor', financialCenter: 'Dubai' }, { legalEntities: 2, openPositions: 4 }),
  seed('SGD', { holiday: 'SGSIN', country: 'SG', spotDays: 2, dayCount: 'ACT/365', rateDecimals: 4, refIndex: 'SORA', tenor: '3M', timeZone: 'Asia/Singapore', settlementCutoff: '16:00', tradingCutoff: '15:00', type: 'Minor', financialCenter: 'Singapore' }, { legalEntities: 1, openPositions: 3 }),
  seed('ZAR', { holiday: 'ZAJHB', country: 'ZA', spotDays: 2, dayCount: 'ACT/365', rateDecimals: 4, refIndex: 'JIBAR', tenor: '3M', timeZone: 'Africa/Johannesburg', settlementCutoff: '15:00', tradingCutoff: '14:00', type: 'Exotic', financialCenter: 'Johannesburg' }, { legalEntities: 4, openPositions: 9 }),
];

// ZAR: a change waiting for someone else's approval
const zar = SEED[12];
zar.status = 'Pending approval';
zar.pending = {
  type: 'edit',
  by: SUBMITTER,
  at: '2026-10-09T11:05:00',
  previousStatus: 'Active',
  values: { settlementCutoff: '14:00' },
  changes: [{ field: 'Settlement cut-off', from: '15:00', to: '14:00' }],
};
zar.activity = [{ id: 'z1', action: 'Edited and submitted for approval', by: SUBMITTER, at: '2026-10-09T11:05:00', changes: zar.pending.changes }, ...zar.activity];

const display = (field, value) => {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (field === 'spotDays') return `T+${value}`;
  if (field === 'attributes') return value.map((a) => `${a.key}: ${a.value}`).join(', ');
  return value;
};

const store = createApprovalStore({
  seed: SEED,
  fields: CURRENCY_FIELDS,
  audit: { object: 'Currency', id: (c) => c.code },
  display,
  // The Active toggle decides whether an approved currency is Active or Inactive
  resolveStatus: (record) => (record.active ? 'Active' : 'Inactive'),
});

export const currenciesStore = {
  ...store,
  isCodeTaken: (code, exceptId) => store.find((c) => c.id !== exceptId && c.code === code),
  isNumericTaken: (num, exceptId) => store.find((c) => c.id !== exceptId && c.isoNumeric === num.trim()),
  submitCreate: (data) => store.submitCreate(data, { usage: { legalEntities: 0, openPositions: 0 } }),
  submitDeactivate: (id) => store.submitDeactivate(id, { active: false }),
};

// ISO 4217 numeric code: required, exactly 3 digits and not used by another currency
export function isoNumericError(value, existing) {
  const num = (value ?? '').trim();
  if (!num) return 'Enter the 3-digit ISO numeric code.';
  if (!/^\d{3}$/.test(num)) return 'Use exactly 3 digits, e.g. 566.';
  const owner = currenciesStore.isNumericTaken(num, existing?.id);
  return owner ? `${num} is already used by ${owner.code}.` : undefined;
}

export const useCurrencies = store.use;
export const findCurrency = (code) => store.find((c) => c.code === code);
export const activeCurrencies = () => store.getAll().filter(isLive);

/* ---------- formatting helpers ---------- */

export const spotLabel = (days) => `T+${days}`;

// Round to `decimals` places using the currency's rounding rule
export function roundAmount(value, decimals, rounding = 'Nearest') {
  const f = 10 ** decimals;
  const fn = rounding === 'Up' ? Math.ceil : rounding === 'Down' ? Math.floor : Math.round;
  return fn(value * f) / f;
}

export const formatAmount = (value, decimals, rounding) =>
  roundAmount(value, decimals, rounding).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

// Sample records that use a currency (shown when recycling is blocked)
export const SAMPLE_ENTITIES = ['Dangote Cement Plc', 'Access Bank Plc', 'MTN Nigeria Plc', 'Zenith Bank Plc', 'Citibank N.A.', 'Standard Chartered'];
export const samplePositions = (code, count) => Array.from({ length: Math.min(count, 5) }, (_, i) => `POS-${code}-${String(10412 + i * 97)}`);

// Currencies show their issuing country's flag; the euro gets the EU flag.
const CCY_COUNTRY = {
  USD: 'US', GBP: 'GB', JPY: 'JP', CHF: 'CH', AUD: 'AU', CAD: 'CA', CNY: 'CN', INR: 'IN', NGN: 'NG', AED: 'AE', SGD: 'SG', ZAR: 'ZA', HKD: 'HK',
  NZD: 'NZ', SEK: 'SE', NOK: 'NO', DKK: 'DK', KES: 'KE', GHS: 'GH', XOF: 'XOF', EGP: 'EG', SAR: 'SA', KWD: 'KW', BHD: 'BH', BRL: 'BR', MXN: 'MX', KRW: 'KR',
};
export const currencyFlagCode = (currency) => (currency?.code === 'EUR' ? 'EU' : currency?.country ?? CCY_COUNTRY[currency?.code]);
