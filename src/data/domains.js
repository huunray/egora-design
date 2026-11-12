import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from './mockData.js';
import { seeded } from './fxReference.js';

/*
 * Domain Data store (mock data until the API exists).
 * A domain is a named list of allowed values. Controlled domains need a second approver:
 * their changes are held as `pending` and applied (or discarded) from Audit.
 * Value `pending` = { op: 'add' | 'edit' | 'deprecate' | 'delete', after? }.
 */

export const ME = CURRENT_USER.name;
const PEOPLE = ['J. Doe', 'A. Smith', 'Sarah Ojomo', 'Omotoyosi Iodeyeyiwa', ME];
const iso = (d) => d.toISOString();
const dayIso = (n) => iso(new Date(Date.UTC(2024, 0, 10) + n * 86400000));

/* ---------- seed ---------- */

const EXPLICIT = {
  legalEntityType: {
    description: 'How a legal entity is classified — category and sub-category (moved here from the old Legal Entity Types table)',
    controlled: true,
    count: 10,
    values: ['IND', '0001', 'OPT', 'BANK', 'REG', 'CORP', 'MF01', 'AUP101', 'NFI', 'INV'],
    comments: ['Individual · Customer › Individual', 'Central Bank of Nigeria · Bank › Local', 'Optimal Portfolio · Optimal › Optimal', 'Financial Institution · Bank › Local', 'Regulatory · Bank › Corporate', 'Corporate · Customer › Corporate', 'Mutual Funds 01 · Third-party › Corporate', 'Authorized Participant Testing · Authorized Participant › Foreign Banks', 'Non-Financial Institution · Bank › Local', 'INVESTMENT · Bank › Corporate'],
    deprecated: ['REG'],
    usage: { BANK: 16, CORP: 3, IND: 1, MF01: 2, NFI: 1, '0001': 1, OPT: 0, REG: 0, AUP101: 0, INV: 0 },
    usedIn: ['Legal Entity › Legal Entity Type'],
    usageLabel: 'legal entities',
  },
  accountType: {
    description: 'How an account is classified (moved here from the old Account Type table)',
    controlled: true,
    count: 18,
    values: ['Liability', 'Expense', 'CCY Position Account', 'Retained Earnings', 'Expenses', 'OBS Liability', 'OBS Asset', 'Reserves', 'Equity', 'Income', 'Asset', 'Cash & Balances', 'Due from Banks', 'Settlement Account', 'Closing', 'Link', 'Stock', 'Suspense'],
    comments: ['Code 112 · General Ledger › Liability', 'Code 111 · General Ledger › Expense', 'Code 110 · General Ledger › Asset', 'Code 104 · General Ledger › Owner’s Equity', 'Code 103 · General Ledger › Expense', 'Code 109 · General Ledger › Liability', 'Code 108 · General Ledger › Asset', 'Code 105 · General Ledger › Owner’s Equity', 'Code 106 · General Ledger › Owner’s Equity', 'Code 107 · General Ledger › Income', 'Code 100 · General Ledger › Asset', 'Code 101 · General Ledger › Asset', 'Code 102 · General Ledger › Asset', 'Code 113 · General Ledger › Asset', 'Code 114 · Year-end closing · No manual postings', 'Code 115 · Transit · Nets to zero within the value date', 'Code 116 · Securities (physical) ledger', 'Code 117 · Unallocated · Must be zero at end of day'],
    usedIn: ['Account Definition › Account type', 'GL account mapping'],
    usageLabel: 'accounts',
  },
  // Accounting module (Configuration › Accounting): lists an administrator extends with no release.
  // `locked` values are delivered with the system and can't be edited or deleted.
  accountingClassification: {
    description: 'Classification of an accounting book: decides measurement and where gains and losses go',
    controlled: false,
    count: 4,
    values: ['AmortizedValue', 'AmortizedCost', 'Trading', 'FairValue'],
    comments: ['Amortized value (AFS / OCI)', 'Amortized cost (HTM / AMC)', 'Held for trading', 'Fair value through P&L (FVTPL)'],
    locked: true,
    usedIn: ['Accounting › Accounting Book › Classification'],
    usageLabel: 'accounting books',
  },
  accountingGAAP: {
    description: 'Accounting standards an accounting book can follow',
    controlled: false,
    count: 3,
    values: ['IFRS 9', 'US GAAP', 'Local GAAP'],
    comments: ['IFRS 9 (with IAS 32). Global default', 'US GAAP (ASC 320, 815, 825)', 'Any country standard'],
    locked: true,
    usedIn: ['Accounting › Accounting Book › Financial Standard'],
    usageLabel: 'accounting books',
  },
  accountingEventType: {
    description: 'Accounting classification of an accounting event (Accrual, MTM, Nominal, Interest…)',
    controlled: false,
    count: 13,
    values: ['Nominal', 'Accrual', 'MTM', 'Interest', 'Payment', 'Realised_PnL', 'Fee', 'CST', 'Amortisation', 'FX_Revaluation', 'Impairment', 'Maturity', 'Hedge_Adj'],
    comments: ['Principal / notional at inception', 'Daily coupon or EIR accrual', 'Fair value change', 'Interest recognition from accruals', 'Coupon, dividend, principal cash flow', 'Gain or loss on sale or close-out', 'Fees (Fee Event ticked)', 'Cash settlement postings', 'Premium or discount amortisation', 'Period-end FX translation', 'IFRS 9 expected credit loss', 'Derecognition at maturity', 'Hedge fair value adjustment'],
    locked: true,
    usedIn: ['Accounting › Accounting Event › Event Type'],
    usageLabel: 'accounting events',
  },
  retroactivityOptions: {
    description: 'What to do when a trade is changed after the fact',
    controlled: false,
    count: 7,
    values: ['Closing Period', 'None', 'Full', 'Account Closing Date', 'Current', 'DATE:MM/DD/YYYY', 'Entered Date'],
    comments: ['Changes before the last closing period are ignored; correct the GL manually', 'No retroactivity. Past postings stand as they are', 'Every change to a past posting creates a reversal and a rebooking', 'Ignore changes before the account’s own Last Closing Date', 'No postings dated before today', 'No postings before the given date (typical go-live cut-over)', 'Ignore postings dated before the trade entry date'],
    locked: true,
    usedIn: ['Accounting › Accounting Event › Retroactivity'],
    usageLabel: 'accounting events',
  },
  reversalRule: {
    description: 'How inventory postings are reversed',
    controlled: false,
    count: 6,
    values: ['None', 'Next Day', 'Next Business Day', 'Next Inventory Date', 'Next Day, Next Inventory Date', 'End of Adjustment Period'],
    comments: ['Postings are never reversed', 'Daily accruals reversed the next day', 'As Next Day, skipping weekends and holidays', 'Month-end valuations reversed at the next closing', 'Mix of Next Day and Next Inventory Date', 'Users need days after month-end to check figures'],
    locked: true,
    usedIn: ['Accounting › Accounting Rule › Reversal Rule'],
    usageLabel: 'accounting rules',
  },
  eventProperty: {
    description: 'Property of an accounting event',
    controlled: false,
    count: 7,
    values: ['NONE', 'BOOK_CANCEL', 'BOOK_ZERO', 'NET', 'UNNET', 'PAYMENT', 'STOCK'],
    comments: ['Event not related to transfers (default)', 'Cancellation event: retroactivity is ignored and postings are reversed', 'MTM follows the long/short position accounting rule', 'Only netted transfers trigger the event', 'Only individual transfers before netting trigger the event', 'Payment-related events, distinct from net/unnet events', 'Stock ledger accounting'],
    locked: true,
    usedIn: ['Accounting › Accounting Event › Event Property'],
    usageLabel: 'accounting events',
  },
  triggerEvent: {
    description: 'System events that fire an accounting event',
    controlled: false,
    count: 9,
    values: ['TRADE_CREATION', 'TRADE_VALUATION', 'POSITION_VALUATION', 'PAYMENT', 'TRADE_TERMINATION', 'SETTLEMENT', 'FX_REVALUATION', 'IMPAIRMENT', 'MATURITY'],
    locked: true,
    usedIn: ['Accounting › Accounting Event › Trigger Events'],
    usageLabel: 'accounting events',
  },
  accountSubtype: {
    description: 'Subtype of a SETTLE account',
    controlled: false,
    count: 2,
    values: ['Cash', 'Security'],
    locked: true,
    usedIn: ['Accounting › Account › Subtype'],
    usageLabel: 'accounts',
  },
  dateRollConvention: {
    description: 'How a balance date moves when it falls on a holiday',
    controlled: false,
    count: 4,
    values: ['Following', 'Modified Following', 'Preceding', 'None'],
    locked: true,
    usedIn: ['Accounting › Account › Roll'],
    usageLabel: 'accounts',
  },
  // Trading Book › Accounting book: fixed lists delivered with the system (TRADING_BOOK_SPEC.md)
  financialStandard: {
    description: 'Financial Standard a trading book reports under',
    controlled: false,
    count: 2,
    values: ['IFRS', 'GAAP'],
    comments: ['IFRS 9 · three categories', 'GAAP · one category (Fair Value)'],
    locked: true,
    usedIn: ['Static Data › Trading Book › Financial Standard'],
    usageLabel: 'trading books',
  },
  accountingCategory: {
    description: 'Category a trading book reports under, allowed by its Financial Standard',
    controlled: false,
    count: 4,
    values: ['AC', 'FVOCI', 'FVTPL', 'FV'],
    comments: ['IFRS · Amortised Cost (Held to Maturity)', 'IFRS · Fair Value through OCI (Available for Sale)', 'IFRS · Fair Value through Profit or Loss (Held for Trading)', 'GAAP · Fair Value'],
    locked: true,
    usedIn: ['Static Data › Trading Book › Category'],
    usageLabel: 'trading books',
  },
  contactType: { description: 'What a legal-entity contact is used for', controlled: false, count: 8, values: ['Payment', 'Settlement', 'Confirmation', 'Default', 'Legal', 'Operations', 'Credit', 'Compliance'], usedIn: ['Legal Entity › Contact'], usageLabel: 'contacts' },
  accBookClassification: { description: 'Accounting classification of a book: FVTPL, OCI, Amortised Cost or GAAP', controlled: true, count: 4, values: ['FVTPL', 'OCI', 'AmortisedCost', 'GAAP'] },
  accCurType: { description: 'Currency conversion rule for postings: EURO or TRADE', controlled: true, count: 2, values: ['EURO', 'TRADE'], constraint: { min: 4, max: 5, by: 'J. Doe', at: '2026-08-14T10:20:00' } },
  accEventType: { description: 'Permitted accounting entry types', controlled: true, count: 48, values: ['BOOK', 'REVERSE', 'AMORTISE', 'REVALUE', 'ACCRUE', 'SETTLE'] },
  accountStatus: { description: 'Settle account statuses (Active / Closed / Pending / Suspended)', controlled: false, count: 9, values: ['Active', 'Closed', 'Pending', 'Suspended', 'Dormant', 'Frozen', 'Blocked', 'Restricted', 'Archived'] },
  addressMethod: { description: 'Gateway methods used to route messages', controlled: false, count: 7, values: ['SWIFT', 'FIX', 'EMAIL', 'SFTP', 'API', 'MQ', 'FAX'] },
  bondStatus: {
    description: 'Drives Bloomberg bond-import handling',
    controlled: true,
    count: 3,
    values: ['PENDING', 'VERIFIED', 'NOUPDATE'],
    comments: ['Default — amend the bond on import, no task raised', "Don't amend on create — raise Bloomberg exception task", 'Never amend — raise Bloomberg exception task'],
    constraint: { min: 1, max: 8, by: 'J. Doe', at: '2026-10-08T11:05:00' },
    usedIn: ['Bond product › Bond status dropdown', 'Bloomberg bond import'],
    usage: { VERIFIED: 312, PENDING: 140, NOUPDATE: 58 },
    usageLabel: 'bonds',
  },
  bondType: { description: 'Bond, BondAssetBacked, BondFRN, BondConvertible…', controlled: false, count: 24, values: ['Bond', 'BondAssetBacked', 'BondFRN', 'BondConvertible', 'BondZeroCoupon', 'BondInflationLinked'] },
  'Bond.subtype': { description: 'Bond subtypes (BTAN, BTPS, Bund…)', controlled: false, count: 47, values: ['BTAN', 'BTPS', 'Bund', 'OAT', 'Gilt', 'Schatz', 'Bobl'], constraint: { min: 2, max: 30, by: 'A. Smith', at: '2026-07-02T09:00:00' } },
};

const OTHER = [
  'assetClass', 'bankType', 'brokerType', 'businessLine', 'calendarType', 'collateralType', 'couponFrequency', 'counterpartyRating', 'countryRegion', 'customerSegment',
  'dayCountBasis', 'dealStatus', 'dealType', 'depositType', 'documentType', 'exchangeCode', 'fixingMethod', 'fxDealType', 'holidayType', 'instrumentGroup',
  'interestBasis', 'limitType', 'marginType', 'messageFormat', 'paymentMethod', 'portfolioType', 'priceSource', 'productType', 'quoteType', 'rateType',
  'ratingScale', 'repoType', 'riskCategory', 'settlementMethod', 'settlementStatus', 'sourceSystem', 'swiftMessageType', 'taxCategory', 'tradeSide', 'workflowStage',
];
const FILL = ['STANDARD', 'SPECIAL', 'MANUAL', 'AUTO', 'INTERNAL', 'EXTERNAL', 'DEFAULT', 'OTHER'];
const CONTROLLED_OTHER = new Set(['settlementMethod', 'settlementStatus', 'marginType', 'taxCategory']);

const abbreviation = (name) => name.replace(/[a-z.]/g, '') || name.slice(0, 3).toUpperCase();

let vseq = 0;
function makeValues(name, ex) {
  const list = [...ex.values];
  const abbr = abbreviation(name);
  for (let i = 0; list.length < ex.count; i++) list.push(i < FILL.length && ex.count < 12 ? FILL[i] : `${abbr}_${String(i + 1).padStart(2, '0')}`);
  return list.slice(0, ex.count).map((value, i) => {
    const r = seeded(`${name}-${value}`);
    const usage = ex.usage?.[value] ?? (r < 0.3 ? 0 : Math.floor(r * 400));
    return {
      id: `v${++vseq}`,
      value,
      comment: ex.comments?.[i] ?? '',
      status: ex.deprecated?.includes(value) ? 'Deprecated' : 'Active',
      locked: ex.locked === true && i < ex.values.length,
      pending: null,
      createdBy: PEOPLE[Math.floor(seeded(`${name}-${i}-by`) * 4)],
      createdAt: dayIso(Math.floor(r * 400)),
      updatedAt: dayIso(Math.floor(r * 400) + Math.floor(seeded(`${value}-u`) * 200)),
      usage,
    };
  });
}

const seedDomain = (name, ex) => ({
  id: name,
  name,
  description: ex.description,
  controlled: ex.controlled,
  type: 'Standard',
  status: 'Active',
  constraint: ex.constraint ?? null,
  constraintPending: false,
  usedIn: ex.usedIn ?? [`${name} setup › ${name} dropdown`, `${name} import`],
  usageLabel: ex.usageLabel ?? 'records',
  totalCount: null,
  values: makeValues(name, ex),
  createdBy: PEOPLE[Math.floor(seeded(`${name}-c`) * 4)],
  createdAt: dayIso(Math.floor(seeded(`${name}-d`) * 300)),
  updatedAt: dayIso(300 + Math.floor(seeded(`${name}-m`) * 300)),
});

/* ---------- structured domains: multi-field records, not a plain value+comment list ----------
 * Used for the old Currency sub-screens (Basis, Position, Position Account) now tracked here instead.
 * `columns` describes the extra fields a record carries; the Domains & Values page swaps the usual
 * single "value" input for a small form with one of these per column, and shows them as table columns.
 * The record's own `value` (used for the left-tree label and search) is just its first column's value —
 * duplicates are expected and allowed (several rows share the same Count Basis, for instance).
 */
let rseq = 0;
const rec = (fields, status = 'Active') => ({
  id: `v${++vseq}`,
  value: '',
  comment: '',
  fields,
  status,
  pending: null,
  createdBy: PEOPLE[Math.floor(seeded(`rec-${++rseq}`) * 4)],
  createdAt: dayIso(240 + Math.floor(seeded(`rec-${rseq}-c`) * 60)),
  updatedAt: dayIso(280 + Math.floor(seeded(`rec-${rseq}-u`) * 20)),
  usage: 0,
});

function buildStructuredDomain({ id, description, recordLabel, usageLabel = 'records', columns, rows }) {
  return {
    id,
    name: id,
    description,
    recordLabel,
    controlled: false,
    type: 'Standard',
    status: 'Active',
    constraint: null,
    constraintPending: false,
    usedIn: [],
    usageLabel,
    totalCount: null,
    columns,
    values: rows.map((r) => ({ ...r, value: String(r.fields[columns[0].key]) })),
    createdBy: 'Sarah Ojomo',
    createdAt: dayIso(250),
    updatedAt: dayIso(290),
  };
}

const CCY_OPTIONS = ['NGN', 'USD', 'GBP', 'EUR'];

const STRUCTURED_DOMAINS = [
  buildStructuredDomain({
    id: 'currencyBasis',
    description: 'Day-count basis per currency, product and sub-product — drives interest and revaluation on a deal.',
    recordLabel: 'Basis',
    usageLabel: 'deals',
    columns: [
      { key: 'countBasis', label: 'Count Basis', type: 'select', options: ['ACTACT', 'ACT360', 'ACT365', '30360'] },
      { key: 'ccy', label: 'Ccy', type: 'select', options: CCY_OPTIONS },
      { key: 'product', label: 'Product', type: 'select', options: ['RA', 'PN', 'ZB', 'BND', 'MF', 'EQ', 'LN'] },
      { key: 'subProduct', label: 'Sub-Product', type: 'text', placeholder: 'e.g. RP' },
      { key: 'effectiveDate', label: 'Effective Date', type: 'date' },
    ],
    rows: [
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'RA', subProduct: 'RP', effectiveDate: '2025-01-13' }),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'RA', subProduct: 'SB', effectiveDate: '2026-01-16' }),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'PN', subProduct: 'PN', effectiveDate: '2026-03-01' }),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'ZB', subProduct: 'TB', effectiveDate: '2026-03-14' }),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'BND', subProduct: 'FBD', effectiveDate: '2026-03-17' }, 'Inactive'),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'MF', subProduct: 'MF', effectiveDate: '2026-03-22' }),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'ZB', subProduct: 'CP', effectiveDate: '2026-03-27' }),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'BND', subProduct: 'CBD', effectiveDate: '2026-04-17' }),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'EQ', subProduct: 'EQ', effectiveDate: '2026-04-19' }),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'LN', subProduct: 'LN', effectiveDate: '2026-04-22' }),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'EQ', subProduct: 'EQ', effectiveDate: '2026-04-29' }, 'Inactive'),
      rec({ countBasis: 'ACTACT', ccy: 'NGN', product: 'LN', subProduct: 'LN', effectiveDate: '2026-05-04' }),
    ],
  }),
  buildStructuredDomain({
    id: 'currencyPosition',
    description: 'Revaluation setup per currency — how often an open position is revalued.',
    recordLabel: 'Position',
    usageLabel: 'currencies',
    columns: [
      { key: 'ccy', label: 'Ccy', type: 'select', options: CCY_OPTIONS },
      { key: 'description', label: 'Description', type: 'text', placeholder: 'e.g. FX Invincible Bids' },
      { key: 'revaluationFrequency', label: 'Revaluation Frequency', type: 'text', placeholder: 'e.g. 1 - Days' },
    ],
    rows: [
      rec({ ccy: 'NGN', description: 'FX Invincible Bids', revaluationFrequency: '-Days' }),
      rec({ ccy: 'NGN', description: 'FX Invincible Bids', revaluationFrequency: '-Days' }),
      rec({ ccy: 'NGN', description: 'FX Invincible Bids', revaluationFrequency: '-Days' }),
      rec({ ccy: 'NGN', description: 'FX Invincible Bids', revaluationFrequency: '-Days' }),
      rec({ ccy: 'USD', description: 'USD Position', revaluationFrequency: '1 - Days' }, 'Inactive'),
      rec({ ccy: 'EUR', description: 'EUR Position', revaluationFrequency: '1 - Days' }),
    ],
  }),
  buildStructuredDomain({
    id: 'positionAccount',
    description: 'GL account mapping per currency — the foreign-currency and local-equivalent accounts a position posts to.',
    recordLabel: 'Position Account',
    usageLabel: 'currencies',
    columns: [
      { key: 'ccy', label: 'Ccy', type: 'select', options: CCY_OPTIONS },
      { key: 'foreignCcyAccount', label: 'Foreign Ccy Account', type: 'text', placeholder: 'e.g. 210122-MERISTEM FIXTIP (GBP)' },
      { key: 'localEquivalentAccount', label: 'Local Equivalent Account', type: 'text', placeholder: 'e.g. 140201-Mericuisine income Receivables' },
    ],
    rows: [
      rec({ ccy: 'NGN', foreignCcyAccount: 'MWL-F-1506-MWML OWNED - NGN', localEquivalentAccount: '140202-Cash Advance' }),
      rec({ ccy: 'GBP', foreignCcyAccount: '210122-MERISTEM FIXTIP (GBP)', localEquivalentAccount: '140201-Mericuisine income Receivables' }),
      rec({ ccy: 'GBP', foreignCcyAccount: '210122-MERISTEM FIXTIP (GBP)', localEquivalentAccount: '110301-Fixed Deposits' }),
      rec({ ccy: 'GBP', foreignCcyAccount: '210122-MERISTEM FIXTIP (GBP)', localEquivalentAccount: '140201-Mericuisine income Receivables' }),
      rec({ ccy: 'GBP', foreignCcyAccount: '210122-MERISTEM FIXTIP (GBP)', localEquivalentAccount: '140201-Mericuisine income Receivables' }, 'Inactive'),
      rec({ ccy: 'USD', foreignCcyAccount: '110307-INTEREST RECEIVABLE USD', localEquivalentAccount: '120101-FGN HFT Bond GL' }),
    ],
  }),
  buildStructuredDomain({
    id: 'portfolioClass',
    description: 'Table showing lists of position accounts',
    recordLabel: 'Portfolio Class',
    usageLabel: 'position accounts',
    columns: [
      { key: 'code', label: 'Code', type: 'text', placeholder: 'e.g. MWML 3' },
      { key: 'name', label: 'Name', type: 'text', placeholder: 'e.g. MWML - Investment A/C Three' },
      { key: 'assignedUser', label: 'Assigned User', type: 'text', placeholder: 'e.g. name@meristemng.com' },
      { key: 'createdDate', label: 'Created Date', type: 'date' },
    ],
    rows: [
      rec({ code: 'MWML 3', name: 'MWMLL - INVESTMENT A/C THREE', assignedUser: 'omotolanianjorin@meristemng.com', createdDate: '2022-01-13' }),
      rec({ code: 'MWML 6', name: 'MWML INVESTMENT ACCOUNT SIX', assignedUser: 'eniolaademola@meristermng.com', createdDate: '2022-01-13' }),
      rec({ code: 'MWML 5', name: 'MWML - INVESTMENT A/C FIVE', assignedUser: 'adedotunadebayo@meristemng.com', createdDate: '2022-01-13' }),
      rec({ code: 'MWTA', name: 'MERISTEM WEALTH TRADING ACCOUNT', assignedUser: 'taiwoyusuf@meristemng.com', createdDate: '2022-01-13' }),
      rec({ code: 'MWML NOM', name: 'MWML NOMINEE LTD - BB ACCOUNT', assignedUser: 'julianaogunkoya@meristemng.com', createdDate: '2022-01-13' }, 'Inactive'),
      rec({ code: 'CL', name: 'Nicaragua', assignedUser: 'CL', createdDate: '2022-01-13' }),
    ],
  }),
];

const SEED = [
  ...Object.entries(EXPLICIT).map(([name, ex]) => seedDomain(name, ex)),
  ...OTHER.map((name) => seedDomain(name, { description: `Allowed values for ${name.replace(/([A-Z])/g, ' $1').toLowerCase()}`, controlled: CONTROLLED_OTHER.has(name), count: 2 + Math.floor(seeded(name) * 14), values: [] })),
  ...STRUCTURED_DOMAINS,
].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));

// domainName is the reserved registry of domain names
const registryNames = SEED.map((d) => d.name);
SEED.push({
  ...seedDomain('domainName', { description: 'System — reserved', controlled: false, count: 0, values: [] }),
  type: 'System',
  totalCount: 1742,
  usedIn: ['Domain Registry', 'Domains & Values'],
  usageLabel: 'domains',
  values: registryNames.map((value) => ({ id: `v${++vseq}`, value, comment: '', status: 'Active', pending: null, createdBy: 'System', createdAt: dayIso(0), updatedAt: dayIso(0), usage: 1 })),
});
SEED.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));

// bondStatus: a value waiting for a second approver (made by the current user, so they can't approve it)
const bondStatus = SEED.find((d) => d.id === 'bondStatus');
const PENDING_VALUE = { id: 'v-auth', value: 'AUTHORIZED', comment: '', status: 'Pending approval', pending: { op: 'add' }, createdBy: ME, createdAt: '2026-10-10T09:42:00', updatedAt: '2026-10-10T09:42:00', usage: 0 };
bondStatus.values.push(PENDING_VALUE);

let hseq = 100;
const H = (e) => ({ id: `h${++hseq}`, before: '—', after: '—', value: '—', approvedBy: '—', comment: '', ...e });
const HISTORY = [
  H({ at: '2026-10-10T09:42:00', domain: 'bondStatus', value: 'AUTHORIZED', action: 'Created', after: 'AUTHORIZED', madeBy: ME, status: 'Pending approval', payload: { kind: 'value', domainId: 'bondStatus', valueIds: ['v-auth'] } }),
  H({ at: '2026-10-09T16:10:00', domain: 'accountStatus', value: 'SUSPENDED_KYC', action: 'Created', after: 'SUSPENDED_KYC', madeBy: 'J. Doe', approvedBy: 'A. Smith', status: 'Applied', comment: 'KYC suspension is a valid state.' }),
  H({ at: '2026-10-09T11:30:00', domain: 'Bond.subtype', value: 'Constraint', action: 'Constraint changed', before: '2–30', after: '2–25', madeBy: 'J. Doe', status: 'Pending approval', payload: { kind: 'constraint', domainId: 'Bond.subtype', after: { min: 2, max: 25 } } }),
  H({ at: '2026-10-08T11:05:00', domain: 'bondStatus', value: 'Constraint', action: 'Constraint changed', before: '1–6', after: '1–8', madeBy: 'J. Doe', approvedBy: 'A. Smith', status: 'Applied', comment: 'Needed room for VERIFIED and NOUPDATE.' }),
  H({ at: '2026-10-07T15:20:00', domain: 'accCurType', value: 'NONE', action: 'Created', after: 'NONE', madeBy: 'J. Doe', approvedBy: 'A. Smith', status: 'Rejected', comment: 'Not a valid currency conversion rule.' }),
  H({ at: '2026-10-06T10:02:00', domain: 'addressMethod', value: 'FAX', action: 'Deprecated', before: 'Active', after: 'Deprecated', madeBy: 'Sarah Ojomo', approvedBy: '—', status: 'Applied' }),
  H({ at: '2026-10-05T14:45:00', domain: 'accEventType', value: '48 values', action: 'Imported', after: '46 ok · 2 failed', madeBy: 'Omotoyosi Iodeyeyiwa', approvedBy: 'A. Smith', status: 'Applied' }),
  H({ at: '2026-10-03T09:15:00', domain: 'bondStatus', value: 'NOUPDATE', action: 'Edited', before: 'Never amend', after: 'Never amend — raise Bloomberg exception task', madeBy: 'J. Doe', approvedBy: 'A. Smith', status: 'Applied' }),
  H({ at: '2026-10-01T13:00:00', domain: 'accountStatus', value: 'Archived', action: 'Created', after: 'Archived', madeBy: 'Sarah Ojomo', status: 'Applied' }),
];

const IMPORTS = [
  { id: 'i3', file: 'acc-event-types.csv', domain: 'accEventType', rows: 48, ok: 46, failed: 2, by: 'Omotoyosi Iodeyeyiwa', at: '2026-10-05T14:45:00', status: 'Completed with errors' },
  { id: 'i2', file: 'bond-statuses-q3.csv', domain: 'bondStatus', rows: 3, ok: 3, failed: 0, by: 'J. Doe', at: '2026-09-30T10:15:00', status: 'Completed' },
  { id: 'i1', file: 'bond-subtypes.csv', domain: 'Bond.subtype', rows: 47, ok: 47, failed: 0, by: 'A. Smith', at: '2026-09-12T08:40:00', status: 'Completed' },
];

const EXPORTS = [
  { id: 'e3', file: 'domain-values.csv', domains: 'All domains', format: 'CSV', values: 1204, deprecated: false, by: 'A. Smith', at: '2026-10-08T16:20:00', status: 'Completed' },
  { id: 'e2', file: 'bondStatus-values.xls', domains: 'bondStatus', format: 'Excel (.xls)', values: 4, deprecated: true, by: 'J. Doe', at: '2026-09-29T11:05:00', status: 'Completed' },
  { id: 'e1', file: 'domain-values.csv', domains: '3 domains', format: 'CSV', values: 61, deprecated: false, by: 'Sarah Ojomo', at: '2026-09-15T09:30:00', status: 'Completed' },
];

/* ---------- store ---------- */

let state = { domains: SEED, history: HISTORY, imports: IMPORTS, exports: EXPORTS };
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useDomainState = () => useSyncExternalStore(subscribe, () => state);

const now = () => new Date().toISOString();
const find = (id) => state.domains.find((d) => d.id === id);
const patchDomain = (id, fn) => set({ domains: state.domains.map((d) => (d.id === id ? fn(d) : d)) });
const push = (...es) => set({ history: [...es.map((e) => H({ at: now(), madeBy: ME, ...e })), ...state.history] });
const nid = () => `v${++vseq}`;

export const domainById = find;
export const domainByName = (name) => state.domains.find((d) => d.name.toLowerCase() === String(name).trim().toLowerCase());
export const domainType = (d) => (d.type === 'System' ? 'System' : d.controlled ? 'Controlled' : 'Standard');
export const constraintText = (c) => (c ? `${c.min}–${c.max}` : '—');
export const activeValues = (d) => d.values.filter((v) => v.status === 'Active');
export const displayCount = (d) => d.totalCount ?? activeValues(d).length;

// Active values that break a length rule
export const breaching = (d, rule = d.constraint) =>
  rule ? activeValues(d).filter((v) => v.value.length < rule.min || v.value.length > rule.max) : [];

// Error text for a candidate value, or null when it's fine. `staged` are other unsaved values in this domain.
export function valueError(d, text, { ignoreId, staged = [] } = {}) {
  const v = String(text ?? '').trim();
  if (!v) return 'Enter a value.';
  const c = d.constraint;
  if (c && v.length > c.max) return `${v} exceeds maximum length of ${c.max} characters`;
  if (c && v.length < c.min) return `${v} is shorter than the minimum length of ${c.min} characters`;
  const lower = v.toLowerCase();
  if (d.values.some((x) => x.id !== ignoreId && x.value.toLowerCase() === lower) || staged.some((x) => x.value.trim().toLowerCase() === lower)) return `${v} already exists in ${d.name}`;
  return null;
}

// Rules for a new domain name, or null when valid
export function domainNameError(name, exceptId) {
  const n = name.trim();
  if (!n) return 'Enter the domain name.';
  if (/[^A-Za-z0-9.]/.test(n)) return 'Use letters, digits and dots only — no spaces or symbols.';
  if (!/^[A-Za-z]/.test(n)) return 'Start with a letter.';
  if ((n.match(/\./g) || []).length > 1) return 'Use at most one dot, e.g. Bond.subtype.';
  if (/\.$/.test(n)) return 'Add the subtype after the dot, e.g. Bond.subtype.';
  if (!n.includes('.') && !/^[a-z]/.test(n)) return 'Use camelCase (start with a lowercase letter) or ProductType.subtype.';
  const clash = domainByName(n);
  if (clash && clash.id !== exceptId) return `${clash.name} already exists.`;
  return null;
}

const applyPending = (v) => {
  const { op, after } = v.pending;
  if (op === 'add') return { ...v, status: 'Active', pending: null };
  if (op === 'edit') return { ...v, ...after, status: 'Active', pending: null, updatedAt: now() };
  if (op === 'deprecate') return { ...v, status: 'Deprecated', pending: null, updatedAt: now() };
  return v;
};

export const domainStore = {
  /** Add values to a domain. Controlled domains hold them for approval. batch → one history entry. */
  addValues(domainId, items, { batch = false, label = 'Imported' } = {}) {
    const d = find(domainId);
    const ctrl = d.controlled && d.type !== 'System';
    const created = items.map((it) => ({
      id: nid(), value: it.value.trim(), comment: (it.comment ?? '').trim(), fields: it.fields ?? null,
      status: ctrl ? 'Pending approval' : 'Active', pending: ctrl ? { op: 'add' } : null,
      createdBy: ME, createdAt: now(), updatedAt: now(), usage: 0,
    }));
    patchDomain(domainId, (x) => ({ ...x, updatedAt: now(), values: [...created, ...x.values] }));
    const status = ctrl ? 'Pending approval' : 'Applied';
    if (batch) push({ domain: d.name, value: `${created.length} values`, action: label, after: `${created.length} values`, status, payload: ctrl ? { kind: 'value', domainId, valueIds: created.map((c) => c.id) } : undefined });
    else created.forEach((c) => push({ domain: d.name, value: c.value, action: 'Created', after: c.value, status, payload: ctrl ? { kind: 'value', domainId, valueIds: [c.id] } : undefined }));
    return { pending: ctrl, count: created.length };
  },

  editValue(domainId, valueId, after) {
    const d = find(domainId);
    const v = d.values.find((x) => x.id === valueId);
    const ctrl = d.controlled;
    const clean = { value: after.value.trim(), comment: (after.comment ?? '').trim(), ...(after.fields ? { fields: after.fields } : {}) };
    const changedValue = clean.value !== v.value;
    patchDomain(domainId, (x) => ({
      ...x,
      values: x.values.map((y) => (y.id !== valueId ? y : ctrl ? { ...y, status: 'Pending approval', pending: { op: 'edit', after: clean } } : { ...y, ...clean, updatedAt: now() })),
    }));
    push({
      domain: d.name, value: clean.value, action: 'Edited',
      before: changedValue ? v.value : v.comment || '—', after: changedValue ? clean.value : clean.comment || '—',
      status: ctrl ? 'Pending approval' : 'Applied', payload: ctrl ? { kind: 'value', domainId, valueIds: [valueId] } : undefined,
    });
    return { pending: ctrl };
  },

  // `label` lets a structured domain (records like Basis/Position, not plain list values) read "Inactive" instead
  deprecateValue(domainId, valueId, label = 'Deprecated') {
    const d = find(domainId);
    const v = d.values.find((x) => x.id === valueId);
    const ctrl = d.controlled;
    patchDomain(domainId, (x) => ({ ...x, values: x.values.map((y) => (y.id !== valueId ? y : ctrl ? { ...y, status: 'Pending approval', pending: { op: 'deprecate' } } : { ...y, status: label, updatedAt: now() })) }));
    push({ domain: d.name, value: v.value, action: label, before: 'Active', after: label, status: ctrl ? 'Pending approval' : 'Applied', payload: ctrl ? { kind: 'value', domainId, valueIds: [valueId] } : undefined });
    return { pending: ctrl };
  },

  removeValue(domainId, valueId) {
    const d = find(domainId);
    const v = d.values.find((x) => x.id === valueId);
    patchDomain(domainId, (x) => ({ ...x, values: x.values.filter((y) => y.id !== valueId) }));
    push({ domain: d.name, value: v.value, action: 'Recycled', before: v.value, status: 'Applied' });
  },

  registerDomain({ name, description, controlled, initialValues = [] }) {
    const n = name.trim();
    const ctrl = controlled;
    const d = {
      id: n, name: n, description: description.trim(), controlled: ctrl, type: 'Standard', status: ctrl ? 'Pending approval' : 'Active',
      constraint: null, constraintPending: false, usedIn: [], usageLabel: 'records', totalCount: null,
      values: initialValues.map((value) => ({ id: nid(), value, comment: '', status: 'Active', pending: null, createdBy: ME, createdAt: now(), updatedAt: now(), usage: 0 })),
      createdBy: ME, createdAt: now(), updatedAt: now(),
    };
    set({
      domains: [...state.domains.map((x) => (x.id === 'domainName' ? { ...x, totalCount: (x.totalCount ?? 0) + 1, values: [...x.values, { id: nid(), value: n, comment: '', status: 'Active', pending: null, createdBy: ME, createdAt: now(), updatedAt: now(), usage: 1 }] } : x)), d].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })),
    });
    push({ domain: n, action: 'Created', after: n, status: ctrl ? 'Pending approval' : 'Applied', payload: ctrl ? { kind: 'domain', domainId: n } : undefined });
    return { pending: ctrl };
  },

  updateDomain(id, { description }) {
    const d = find(id);
    patchDomain(id, (x) => ({ ...x, description: description.trim(), updatedAt: now() }));
    push({ domain: d.name, action: 'Edited', before: d.description, after: description.trim(), status: 'Applied' });
  },

  markControlled(id) {
    const d = find(id);
    patchDomain(id, (x) => ({ ...x, controlled: true, updatedAt: now() }));
    push({ domain: d.name, action: 'Edited', before: 'Standard', after: 'Controlled', status: 'Applied' });
  },

  deprecateDomain(id) {
    const d = find(id);
    patchDomain(id, (x) => ({ ...x, status: 'Deprecated', updatedAt: now() }));
    push({ domain: d.name, action: 'Deprecated', before: 'Active', after: 'Deprecated', status: 'Applied' });
  },

  /** rule: { min, max } or null to remove */
  setConstraint(id, rule) {
    const d = find(id);
    const ctrl = d.controlled;
    patchDomain(id, (x) => (ctrl ? { ...x, constraintPending: true } : { ...x, constraint: rule && { ...rule, by: ME, at: now() }, updatedAt: now() }));
    push({
      domain: d.name, value: 'Constraint', action: 'Constraint changed', before: constraintText(d.constraint), after: constraintText(rule),
      status: ctrl ? 'Pending approval' : 'Applied', payload: ctrl ? { kind: 'constraint', domainId: id, after: rule } : undefined,
    });
    return { pending: ctrl };
  },

  approve(historyId) {
    const h = state.history.find((x) => x.id === historyId);
    const p = h.payload;
    if (p?.kind === 'value')
      patchDomain(p.domainId, (d) => ({ ...d, values: d.values.map((v) => (p.valueIds.includes(v.id) ? applyPending(v) : v)).filter((v) => !(p.valueIds.includes(v.id) && v.pending?.op === 'delete')) }));
    if (p?.kind === 'constraint') patchDomain(p.domainId, (d) => ({ ...d, constraintPending: false, constraint: p.after && { ...p.after, by: h.madeBy, at: now() } }));
    if (p?.kind === 'domain') patchDomain(p.domainId, (d) => ({ ...d, status: 'Active' }));
    set({ history: state.history.map((x) => (x.id === historyId ? { ...x, status: 'Applied', approvedBy: ME, decidedAt: now() } : x)) });
  },

  reject(historyId, reason) {
    const h = state.history.find((x) => x.id === historyId);
    const p = h.payload;
    if (p?.kind === 'value')
      patchDomain(p.domainId, (d) => ({
        ...d,
        values: d.values.filter((v) => !(p.valueIds.includes(v.id) && v.pending?.op === 'add')).map((v) => (p.valueIds.includes(v.id) && v.pending ? { ...v, status: 'Active', pending: null } : v)),
      }));
    if (p?.kind === 'constraint') patchDomain(p.domainId, (d) => ({ ...d, constraintPending: false }));
    if (p?.kind === 'domain')
      set({ domains: state.domains.filter((d) => d.id !== p.domainId).map((d) => (d.id === 'domainName' ? { ...d, totalCount: d.totalCount - 1, values: d.values.filter((v) => v.value !== p.domainId) } : d)) });
    set({ history: state.history.map((x) => (x.id === historyId ? { ...x, status: 'Rejected', approvedBy: ME, comment: reason, decidedAt: now() } : x)) });
  },

  addImport(rec) {
    set({ imports: [{ id: `i${Date.now()}`, by: ME, at: now(), ...rec }, ...state.imports] });
  },
  addExport(rec) {
    set({ exports: [{ id: `e${Date.now()}`, by: ME, at: now(), status: 'Completed', ...rec }, ...state.exports] });
  },
  logImport(domain, ok, failed) {
    push({ domain, value: `${ok + failed} rows`, action: 'Imported', after: `${ok} ok · ${failed} failed`, status: 'Applied' });
  },
};
