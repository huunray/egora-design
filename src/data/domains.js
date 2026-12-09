import { useSyncExternalStore } from 'react';
import { CURRENT_USER } from './mockData.js';
import { seeded } from './fxReference.js';

/*
 * Domain Data store (mock data until the API exists).
 * Matches the Optimus Code List flow (Administration › Code List), per the 3 Dec 2026 review:
 * - a domain (code list type) has a Name, a Description and a random Key made by the system (what other screens
 *   link it by, e.g. 7BvDIQ1K);
 * - an item has a Value (`value`: what is saved on records), a Display text (`name`: what dropdowns show), a
 *   Description and Metadata: key/value pairs. Sub-types live in metadata: the FX item carries SPOT → FX Spot,
 *   FORWARD → FX Forward, SWAP → FX Swap…;
 * - Egora adds Activate (Mr. Emma, 3 Dec): a new item starts Inactive and must be activated before it can be used;
 *   an item is deactivated, not deleted, once in use.
 * Every domain is a plain list. Domains that used to have their own columns (settlement methods, tenor codes, limit types…)
 * keep those details as metadata (e.g. 3M → Tenor Unit: Month, Number of Units: 3); `fields` is rebuilt from them for the
 * screens that read it.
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

// Product Category (3 Dec review): FX, Money Market… with each category's product types as metadata under it
// (FX → SPOT: FX Spot, FORWARD: FX Forward…). Picking a category on the product form offers its types.
const md = (pairs) => pairs.map(([key, value]) => ({ key, value }));
const PRODUCT_CATEGORIES = [
  ['FX', 'Foreign Exchange', 'Spot, forwards, swaps and non-deliverables', md([['FX_SPOT', 'Spot'], ['FX_FORWARD', 'Outright Forward'], ['FX_SWAP', 'FX Swap'], ['FX_NDF', 'Non-Deliverable Forward (NDF)'], ['FX_NDS', 'Non-Deliverable Swap (NDS)']])],
  ['MM', 'Money Market', 'Placements and takings', md([['MM_TERM', 'Term'], ['MM_CALL', 'Call'], ['MM_SECURED', 'Secured'], ['MM_MUDARABAH', 'Mudarabah'], ['MM_WAKALAH', 'Wakalah'], ['MM_CMURABAHA', 'Commodity murabaha']])],
  ['REPO', 'Repurchase Agreements', 'Repo and reverse repo', md([['REPO_CLASSIC', 'Classic repo'], ['REPO_BSB', 'Buy/sell-back']])],
  ['DEBT', 'Debt Instruments', 'Bonds, bills, commercial paper and notes', md([['BOND', 'Bond'], ['TBILL', 'Treasury bill'], ['CP', 'Commercial paper'], ['PN', 'Promissory note']])],
];
// each method's Categories metadata says which product categories offer it (FX, MM, REPO, DEBT)
const CONFIRMATION_METHODS = [
  ['MT300', 'MT300', 'SWIFT FX confirmation', [{ key: 'Categories', value: 'FX' }]],
  ['FXTR014', 'ISO 20022 fxtr.014', 'ISO 20022 FX confirmation', [{ key: 'Categories', value: 'FX' }]],
  ['MT320', 'MT320', 'SWIFT money market and repo confirmation', [{ key: 'Categories', value: 'MM, REPO' }]],
  ['MT515', 'SWIFT MT515', 'SWIFT securities trade confirmation', [{ key: 'Categories', value: 'DEBT' }]],
  ['PLATFORM', 'Platform', 'Confirmed on the trading platform', [{ key: 'Categories', value: 'REPO, DEBT' }]],
  ['EMAIL', 'Email', 'Confirmation sent by email', [{ key: 'Categories', value: 'FX, MM, REPO, DEBT' }]],
];
// Rates › Rate Types › Owner: the department that owns a rate type (8 Dec 2026)
const RATE_TYPE_OWNERS = [
  ['TREASURY', 'Treasury', 'Treasury and the dealing room'],
  ['TRADE', 'Trade', 'Trade finance and trade services'],
  ['CREDIT', 'Credit', 'Credit and lending'],
  ['ONLINE_BANKING', 'Online Banking', 'Internet and mobile banking channels'],
  ['RETAIL', 'Retail Banking', 'Branch and retail customers'],
  ['CORPORATE', 'Corporate Banking', 'Corporate and commercial customers'],
  ['FINANCE', 'Finance', 'Financial control and reporting'],
  ['RISK', 'Risk Management', 'Market and credit risk management'],
  ['COMPLIANCE', 'Compliance', 'Regulatory compliance'],
];
const plainValue = ([code, name, description, metadata = []], i, tag) => ({
  id: `v-${tag}-${code}`, value: code, name, description, metadata, comment: '', status: 'Active', pending: null,
  createdBy: 'Sarah Ojomo', createdAt: dayIso(300 + i), updatedAt: dayIso(300 + i), usage: 0,
});
const NEW_PLAIN = [
  { id: 'productCategory', description: 'Product categories, with their product types as metadata', usedIn: ['Configuration › Products › Category', 'Configuration › Products › Product Type (from the category’s metadata)'], usageLabel: 'products', values: PRODUCT_CATEGORIES.map((r, i) => plainValue(r, i, 'pc')) },
  { id: 'confirmationMethod', description: 'How a deal is confirmed to the counterparty', usedIn: ['Configuration › Products › Confirmation Method'], usageLabel: 'products', values: CONFIRMATION_METHODS.map((r, i) => plainValue(r, i, 'cm')) },
  { id: 'rateType', description: 'The departments that can own a rate type', usedIn: ['Rates › Rate Types › Owner'], usageLabel: 'rate types', values: RATE_TYPE_OWNERS.map((r, i) => plainValue(r, i, 'rto')) },
].map((d) => ({
  name: d.id, controlled: false, type: 'Standard', status: 'Active', constraint: null, constraintPending: false, totalCount: null,
  createdBy: 'Sarah Ojomo', createdAt: dayIso(300), updatedAt: dayIso(320), ...d,
}));

const OTHER = [
  'assetClass', 'bankType', 'brokerType', 'businessLine', 'calendarType', 'collateralType', 'couponFrequency', 'counterpartyRating', 'countryRegion', 'customerSegment',
  'dayCountBasis', 'dealStatus', 'dealType', 'depositType', 'documentType', 'exchangeCode', 'fixingMethod', 'fxDealType', 'holidayType', 'instrumentGroup',
  'interestBasis', 'marginType', 'messageFormat', 'paymentMethod', 'portfolioType', 'priceSource', 'quoteType',
  'ratingScale', 'repoType', 'riskCategory', 'settlementStatus', 'sourceSystem', 'swiftMessageType', 'taxCategory', 'tradeSide', 'workflowStage',
];
const FILL = ['STANDARD', 'SPECIAL', 'MANUAL', 'AUTO', 'INTERNAL', 'EXTERNAL', 'DEFAULT', 'OTHER'];
const CONTROLLED_OTHER = new Set(['settlementStatus', 'marginType', 'taxCategory']);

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

// extra options: usedIn, `lockWhenUsed` (columns that can't change once a record is in use, which also can't be
// deactivated then, unless `deactivateWhenUsed`) and `validate(fields, { id })` → { key: message } for rules across
// columns; `controlled` sends every save to a second user; `sample()` fills the New record form; `inUse` holds the
// in-use messages ({ deactivate, recycle })
// a structured row → a plain item: first column = Value, name/description as usual, every other column = a metadata pair
const extraColumns = (columns) => columns.slice(1).filter((c) => c.key !== 'name' && c.key !== 'description');
function itemFromFields(columns, r) {
  const f = r.fields;
  const value = String(f[columns[0].key]);
  return {
    ...r,
    value,
    name: String(f.name ?? f.description ?? value),
    description: f.name != null ? String(f.description ?? '') : '',
    metadata: extraColumns(columns)
      .map((c) => ({ key: c.label, value: String(f[c.key] ?? '').trim() }))
      .filter((m) => m.value),
  };
}
// a module page that edits a structured record by its fields (Limits › Limit Types) saves it as the item Domain Data keeps
export const itemForRecord = (domainId, fields) => {
  const d = find(domainId);
  const { value, name, description, metadata } = itemFromFields(d.extras, { fields });
  return { value, name, description, metadata, fields };
};
// the other way: screens that read `fields` (limits, settlement, FX) keep working after an item is edited on Domain Data
export function fieldsFromItem(d, item) {
  if (!d?.extras) return item.fields ?? null;
  const cols = d.extras;
  const meta = Object.fromEntries((item.metadata ?? []).map((m) => [m.key.toLowerCase(), m.value]));
  const fields = { ...(item.fields ?? {}), [cols[0].key]: item.value };
  if (cols.some((c) => c.key === 'name')) fields.name = item.name;
  if (cols.some((c) => c.key === 'description')) fields.description = cols.some((c) => c.key === 'name') ? item.description : item.name;
  extraColumns(cols).forEach((c) => {
    fields[c.key] = meta[c.label.toLowerCase()] ?? '';
  });
  return fields;
}

function buildStructuredDomain({ id, home, description, recordLabel, usageLabel = 'records', columns, rows, usedIn = [], lockWhenUsed, deactivateWhenUsed = false, validate, controlled = false, sample, inUse }) {
  return {
    id,
    home, // a module page that keeps this domain instead of Domain Data (e.g. Limits › Limit Types)
    name: id,
    description,
    recordLabel,
    lockWhenUsed,
    deactivateWhenUsed,
    validate,
    sample,
    inUse,
    controlled,
    type: 'Standard',
    status: 'Active',
    constraint: null,
    constraintPending: false,
    usedIn,
    usageLabel,
    totalCount: null,
    // since 7 Dec 2026 every domain is a plain list (as in the boss's prototype): the extra columns live on as metadata
    extras: columns,
    values: rows.map((r) => itemFromFields(columns, r)),
    createdBy: 'Sarah Ojomo',
    createdAt: dayIso(250),
    updatedAt: dayIso(290),
  };
}

const CCY_OPTIONS = ['NGN', 'USD', 'GBP', 'EUR'];

/* ---------- limitType: the limit types of Configuration › Limits (BRD LIM-002 §6.2, SCR-01) ----------
 * Fourteen shipped types (four of them group types) the bank can rename, re-default or add to. Code, category, object and measure lock once a
 * limit uses the type (LMT-010), and a type in use can't be deactivated (LMT-011). `usage` = limits using it. */
export const LIMIT_CATEGORIES = ['Credit', 'Settlement', 'Market', 'Regulatory', 'Operational'];
export const LIMIT_OBJECTS = ['Counterparty', 'Counterparty group', 'Country', 'Issuer', 'Dealer', 'Dealer group', 'Trader group', 'Desk', 'Desk and Product Type', 'Trading book', 'Trading book group', 'Legal entity'];
export const LIMIT_MEASURES = ['Exposure amount', 'Payments per value date', 'Face or market value held', 'Deal size', 'Outstanding notional', 'Market value of positions', 'Tenor (days)', 'NOP amount', 'P&L loss'];
const limitTypeRow = (code, name, category, object, measure, control, excess, review, usage, status) => ({
  ...rec({ code, name, isGroup: object.endsWith(' group') ? 'Yes' : 'No', category, object, measure, control, warning: '80.00', level: '100.00', excess, review }, status),
  usage,
});
const num = (v) => Number(String(v ?? '').replace(/,/g, ''));
const validateLimitType = (f, { id } = {}) => {
  const e = {};
  if (f.code && !/^[A-Z0-9_]+$/.test(f.code)) e.code = 'Use capitals, digits and underscore only (LMT-002).';
  else if (f.code && domainById('limitType')?.values.some((v) => v.id !== id && v.fields.code === f.code)) e.code = 'Limit type code already exists or is in use (LMT-002).';
  const w = num(f.warning);
  const l = num(f.level);
  if (f.warning !== '' && (Number.isNaN(w) || w < 1 || w > 99.99)) e.warning = 'Enter 1.00 to 99.99.';
  else if (f.level !== '' && !Number.isNaN(l) && w >= l) e.warning = 'Warning % must be lower than limit level % (LMT-006).';
  if (f.level !== '' && (Number.isNaN(l) || l <= 0)) e.level = 'Enter a percentage above zero.';
  if (f.review !== '' && f.review != null && !/^\d+$/.test(String(f.review))) e.review = 'Enter whole months.';
  if (f.category === 'Regulatory' && f.control && f.control !== 'Hard limit') e.control = 'A Regulatory type is always a hard limit.';
  if (f.category === 'Regulatory' && f.excess === 'Allowed') e.excess = 'A Regulatory type can’t allow temporary excess.';
  return e;
};

/* ---------- tenorCode: the tenor codes dealers pick instead of a maturity date (EGORA-BRD-SD-TNR-001, 18 Nov 2026) ----------
 * Shared by Money Market, FX, Repo and Debt Instruments. Maturity = the Counted From date + units of the unit; Business
 * day type skips non-business days; each product then applies its own business day convention and calendars. Every
 * save goes to a second user (TNR-005). A code in use never changes and can't be recycled, only deactivated (TNR-004). */
export const TENOR_UNITS = ['Day', 'Week', 'Month', 'Year'];
export const TENOR_DAY_TYPES = ['Calendar', 'Business'];
export const TENOR_FROM = ['Trade date', 'Trade date + 1', 'Spot or start date'];
export const TENOR_MODULES = ['Money Market', 'FX', 'Repo', 'Debt Instruments'];
const tenorRow = (code, description, unit, units, dayType, countedFrom, order, usage, usedBy = '') => ({
  ...rec({ code, description, unit, units: String(units), dayType, countedFrom, eom: unit === 'Month' || unit === 'Year' ? 'Yes' : 'No', usedBy, order: String(order) }),
  usage,
});
const validateTenor = (f, { id } = {}) => {
  const e = {};
  const code = String(f.code ?? '');
  if (code && !/^[A-Z0-9]{1,10}$/.test(code)) e.code = 'Use up to 10 capitals and digits, e.g. 3M.';
  else if (code && domainById('tenorCode')?.values.some((v) => v.id !== id && v.fields?.code === code)) e.code = 'Tenor code already exists. (TNR-001)';
  if (String(f.description ?? '').length > 50) e.description = 'Use 50 characters or fewer.';
  if (f.units !== '' && f.units != null && !(/^\d+$/.test(String(f.units)) && Number(f.units) > 0)) e.units = 'Number of units must be a whole number above 0. (TNR-002)';
  if (f.dayType === 'Business' && f.unit && f.unit !== 'Day') e.dayType = 'Business day type is allowed for day units only. (TNR-003)';
  if (f.eom === 'Yes' && f.unit && !['Month', 'Year'].includes(f.unit)) e.eom = 'The end-of-month rule is for month and year units only.';
  if (f.order && !/^\d+$/.test(String(f.order))) e.order = 'Enter a whole number.';
  return e;
};

/* ---------- settlementMethod: how an SSI settles (moved here from Configuration › Settlement, 16 Nov 2026) ----------
 * One record per method. The SSI's Method dropdown lists the Active ones; code and Applies To lock once an SSI uses it
 * (MTH-02). `usage` = SSIs using the method. */
export const METHOD_APPLIES = ['CASH', 'SECURITY', 'BOTH'];
export const METHOD_STANDARD_OPTIONS = ['ISO 20022', 'SWIFT MT', 'ISO 20022 / SWIFT MT', 'ISO 20022 / Domestic', 'Domestic', 'None'];
const methodRow = (code, description, appliesTo, standard, requiresBic, requiresAccount, usage) => ({ ...rec({ code, description, appliesTo, standard, requiresBic, requiresAccount }), usage });
const validateMethod = (f, { id } = {}) => {
  const e = {};
  if (f.code && !/^[A-Za-z0-9_]+$/.test(f.code)) e.code = 'Use letters, digits and underscore only.';
  else if (f.code && domainById('settlementMethod')?.values.some((v) => v.id !== id && v.fields.code.toLowerCase() === f.code.toLowerCase())) e.code = 'This code is already used (MTH-01).';
  return e;
};

/* ---------- fxType: the FX Type list on an FX product (FX product review, 1 Dec 2026) ----------
 * The bank adds its own kinds of FX (structured products too); each maps to one of Egora's FX engines so it can be
 * priced and booked. `usage` = FX products of the type. */
export const FX_ENGINES = ['Spot', 'Forward', 'Swap', 'NDF', 'NDS'];
const fxTypeRow = (code, name, engine, usage) => ({ ...rec({ code, name, engine }), usage });
const validateFxType = (f, { id } = {}) => {
  const e = {};
  if (f.code && !/^[A-Z0-9_]+$/.test(f.code)) e.code = 'Use capital letters, digits and underscores only.';
  else if (f.code && domainById('fxType')?.values.some((v) => v.id !== id && v.fields?.code === f.code)) e.code = 'This code is already used.';
  return e;
};

const STRUCTURED_DOMAINS = [
  buildStructuredDomain({
    id: 'settlementMethod',
    description: 'Settlement methods an SSI can use: what they apply to, the message standard and the details they need.',
    recordLabel: 'Settlement Method',
    usageLabel: 'SSIs',
    usedIn: ['Configuration › Settlement › SSI › Method'],
    lockWhenUsed: ['code', 'appliesTo'],
    validate: validateMethod,
    columns: [
      { key: 'code', label: 'Method Code', type: 'text', placeholder: 'e.g. SWIFT' },
      { key: 'description', label: 'Description', type: 'text', placeholder: 'e.g. SWIFT network instruction' },
      { key: 'appliesTo', label: 'Applies To', type: 'select', options: METHOD_APPLIES },
      { key: 'standard', label: 'Message Standard', type: 'select', options: METHOD_STANDARD_OPTIONS },
      { key: 'requiresBic', label: 'Requires BIC', type: 'select', options: ['Yes', 'No'], table: false },
      { key: 'requiresAccount', label: 'Requires Account', type: 'select', options: ['Yes', 'No'], table: false },
    ],
    rows: [
      methodRow('SWIFT', 'SWIFT network instruction', 'BOTH', 'ISO 20022 / SWIFT MT', 'Yes', 'Yes', 4),
      methodRow('RTGS', 'Real-time gross settlement (central bank)', 'CASH', 'ISO 20022 / Domestic', 'Yes', 'Yes', 2),
      methodRow('ACH', 'Automated clearing house (batch)', 'CASH', 'Domestic', 'No', 'Yes', 0),
      methodRow('FED', 'Fedwire funds transfer', 'CASH', 'Domestic', 'No', 'Yes', 0),
      methodRow('CSD', 'Central securities depository instruction', 'SECURITY', 'ISO 20022 / SWIFT MT', 'Yes', 'Yes', 1),
      methodRow('DDA', 'Debit or credit of a demand deposit account', 'CASH', 'None', 'No', 'Yes', 0),
      methodRow('Internal', 'Book transfer inside the processing org', 'BOTH', 'None', 'No', 'Yes', 1),
      methodRow('Letter', 'Paper (letter) instruction', 'BOTH', 'None', 'No', 'No', 0),
    ],
  }),
  buildStructuredDomain({
    id: 'tenorCode',
    description: 'Tenor codes (ON, 1W, 3M…) dealers pick instead of typing a maturity date, shared by Money Market, FX, Repo and Debt Instruments.',
    recordLabel: 'Tenor Code',
    usageLabel: 'deals',
    usedIn: ['Money Market › Tenor', 'FX › Tenor', 'Repo › Tenor', 'Debt Instruments › Tenor'],
    controlled: true,
    lockWhenUsed: ['code'],
    deactivateWhenUsed: true,
    inUse: { recycle: 'Code is in use. Deactivate it instead of deleting. (TNR-004)' },
    validate: validateTenor,
    sample: () => ({ code: '4M', description: 'Four months', unit: 'Month', units: '4', dayType: 'Calendar', countedFrom: 'Spot or start date', eom: 'Yes', usedBy: 'Money Market, FX', order: '115' }),
    columns: [
      { key: 'code', label: 'Tenor Code', type: 'text', placeholder: 'e.g. 3M' },
      { key: 'description', label: 'Description', type: 'text', placeholder: 'e.g. Three months' },
      { key: 'unit', label: 'Tenor Unit', type: 'select', options: TENOR_UNITS },
      { key: 'units', label: 'Number of Units', type: 'number', placeholder: 'e.g. 3' },
      { key: 'dayType', label: 'Day Type', type: 'select', options: TENOR_DAY_TYPES },
      { key: 'countedFrom', label: 'Counted From', type: 'select', options: TENOR_FROM },
      { key: 'eom', label: 'End-of-month Rule', type: 'switch', table: false },
      { key: 'usedBy', label: 'Used By', type: 'multi', options: TENOR_MODULES, optional: true, empty: 'All modules', table: false },
      { key: 'order', label: 'Display Order', type: 'number', placeholder: 'e.g. 40', optional: true, table: false },
    ],
    rows: [
      // short dates
      tenorRow('ON', 'Overnight', 'Day', 1, 'Business', 'Trade date', 10, 214, 'Money Market, Repo'),
      tenorRow('TN', 'Tomorrow-next', 'Day', 1, 'Business', 'Trade date + 1', 20, 86, 'Money Market, FX, Repo'),
      tenorRow('SN', 'Spot-next', 'Day', 1, 'Business', 'Spot or start date', 30, 41, 'FX'),
      tenorRow('TOD', 'Today', 'Day', 1, 'Business', 'Trade date', 40, 12, 'FX'),
      tenorRow('TOM', 'Tomorrow', 'Day', 1, 'Business', 'Trade date', 50, 18, 'FX'),
      tenorRow('SPOT', 'Spot', 'Day', 2, 'Business', 'Trade date', 60, 302, 'FX'),
      // weeks
      tenorRow('1W', 'One week', 'Week', 1, 'Calendar', 'Spot or start date', 70, 95),
      tenorRow('2W', 'Two weeks', 'Week', 2, 'Calendar', 'Spot or start date', 80, 37),
      tenorRow('3W', 'Three weeks', 'Week', 3, 'Calendar', 'Spot or start date', 90, 9),
      // months
      tenorRow('1M', 'One month', 'Month', 1, 'Calendar', 'Spot or start date', 100, 188),
      tenorRow('2M', 'Two months', 'Month', 2, 'Calendar', 'Spot or start date', 110, 44),
      tenorRow('3M', 'Three months', 'Month', 3, 'Calendar', 'Spot or start date', 120, 156),
      tenorRow('6M', 'Six months', 'Month', 6, 'Calendar', 'Spot or start date', 130, 73),
      tenorRow('9M', 'Nine months', 'Month', 9, 'Calendar', 'Spot or start date', 140, 15),
      tenorRow('12M', 'Twelve months', 'Month', 12, 'Calendar', 'Spot or start date', 150, 22),
      // years
      tenorRow('1Y', 'One year', 'Year', 1, 'Calendar', 'Spot or start date', 160, 31, 'Debt Instruments, Repo'),
      tenorRow('2Y', 'Two years', 'Year', 2, 'Calendar', 'Spot or start date', 170, 6, 'Debt Instruments'),
      tenorRow('3Y', 'Three years', 'Year', 3, 'Calendar', 'Spot or start date', 180, 4, 'Debt Instruments'),
      tenorRow('5Y', 'Five years', 'Year', 5, 'Calendar', 'Spot or start date', 190, 3, 'Debt Instruments'),
      tenorRow('7Y', 'Seven years', 'Year', 7, 'Calendar', 'Spot or start date', 200, 0, 'Debt Instruments'),
      tenorRow('10Y', 'Ten years', 'Year', 10, 'Calendar', 'Spot or start date', 210, 0, 'Debt Instruments'),
    ],
  }),
  buildStructuredDomain({
    id: 'limitType',
    // kept in Configuration › Limits › Limit Types (7 Dec 2026), not listed in Domain Data
    home: '/configuration/limits/types',
    description: 'Limit types for Configuration › Limits: what a limit attaches to, how its usage is measured and the defaults a new limit copies.',
    recordLabel: 'Limit Type',
    usageLabel: 'limits',
    usedIn: ['Configuration › Limits › Limit Definitions › Limit Type'],
    lockWhenUsed: ['code', 'isGroup', 'category', 'object', 'measure'],
    validate: validateLimitType,
    // New Limit Type opens filled in, ready to save
    sample: () => ({ code: 'DESK_NOTIONAL', name: 'Desk notional limit', isGroup: 'No', category: 'Market', object: 'Desk', measure: 'Outstanding notional', control: 'Soft limit', warning: '80.00', level: '100.00', excess: 'Allowed', review: '12' }),
    columns: [
      { key: 'code', label: 'Code', type: 'text', placeholder: 'e.g. PRODUCT' },
      { key: 'name', label: 'Name', type: 'text', placeholder: 'e.g. Product limit' },
      // a group type's limits list their members (Group Members on the limit)
      { key: 'isGroup', label: 'Group', type: 'switch' },
      { key: 'category', label: 'Category', type: 'select', options: LIMIT_CATEGORIES, table: false },
      { key: 'object', label: 'Limit Object', type: 'select', options: LIMIT_OBJECTS },
      { key: 'measure', label: 'Measure', type: 'select', options: LIMIT_MEASURES },
      { key: 'control', label: 'Default Control', type: 'select', options: ['Soft limit', 'Hard limit'], table: false },
      { key: 'warning', label: 'Default Warning %', type: 'number', placeholder: 'e.g. 80.00', table: false },
      { key: 'level', label: 'Default Limit Level %', type: 'number', placeholder: 'e.g. 100.00', table: false },
      { key: 'excess', label: 'Temporary Excess', type: 'select', options: ['Allowed', 'Not allowed'], table: false },
      { key: 'review', label: 'Review Cycle (months)', type: 'number', placeholder: 'e.g. 12', optional: true, table: false },
    ],
    rows: [
      limitTypeRow('CPTY', 'Counterparty limit', 'Credit', 'Counterparty', 'Exposure amount', 'Hard limit', 'Allowed', '12', 3),
      limitTypeRow('CPTY_GROUP', 'Counterparty group limit', 'Credit', 'Counterparty group', 'Exposure amount', 'Hard limit', 'Allowed', '12', 2),
      limitTypeRow('TRADER_GROUP', 'Trader group limit', 'Market', 'Trader group', 'Outstanding notional', 'Hard limit', 'Allowed', '12', 1),
      limitTypeRow('DEALER_GROUP', 'Dealer group limit', 'Operational', 'Dealer group', 'Deal size', 'Hard limit', 'Not allowed', '12', 0),
      limitTypeRow('BOOK_GROUP', 'Trading book group limit', 'Market', 'Trading book group', 'Market value of positions', 'Hard limit', 'Allowed', '12', 0),
      limitTypeRow('SETTLE', 'Settlement limit', 'Settlement', 'Counterparty', 'Payments per value date', 'Hard limit', 'Allowed', '12', 1),
      limitTypeRow('COUNTRY', 'Country limit', 'Credit', 'Country', 'Exposure amount', 'Hard limit', 'Allowed', '12', 1),
      limitTypeRow('ISSUER', 'Issuer limit', 'Credit', 'Issuer', 'Face or market value held', 'Hard limit', 'Allowed', '12', 1),
      limitTypeRow('DEALER', 'Dealer limit', 'Operational', 'Dealer', 'Deal size', 'Hard limit', 'Not allowed', '12', 1),
      limitTypeRow('PRODUCT', 'Product limit', 'Market', 'Desk and Product Type', 'Outstanding notional', 'Soft limit', 'Allowed', '12', 1),
      limitTypeRow('TRADING_BOOK', 'Trading book limit', 'Market', 'Trading book', 'Market value of positions', 'Hard limit', 'Allowed', '12', 1),
      limitTypeRow('TENOR', 'Tenor limit', 'Credit', 'Counterparty', 'Tenor (days)', 'Hard limit', 'Not allowed', '12', 1),
      limitTypeRow('NOP', 'Net open position', 'Regulatory', 'Legal entity', 'NOP amount', 'Hard limit', 'Not allowed', '12', 1),
      limitTypeRow('STOPLOSS', 'Stop-loss limit', 'Market', 'Desk', 'P&L loss', 'Soft limit', 'Not allowed', '1', 1),
    ],
  }),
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
  buildStructuredDomain({
    id: 'fxType',
    description: 'The kinds of FX the bank offers (FX Type on an FX product). Each one is priced and booked by one of Egora’s FX engines.',
    recordLabel: 'FX Type',
    usageLabel: 'FX products',
    usedIn: ['Configuration › Products › Foreign Exchange › FX Type'],
    lockWhenUsed: ['code', 'engine'],
    validate: validateFxType,
    columns: [
      { key: 'code', label: 'Code', type: 'text', placeholder: 'e.g. FX_SPOT' },
      { key: 'name', label: 'Name', type: 'text', placeholder: 'e.g. Spot' },
      { key: 'engine', label: 'Engine', type: 'select', options: FX_ENGINES },
    ],
    rows: [
      fxTypeRow('FX_SPOT', 'Spot', 'Spot', 2),
      fxTypeRow('FX_FORWARD', 'Outright Forward', 'Forward', 3),
      fxTypeRow('FX_SWAP', 'FX Swap', 'Swap', 1),
      fxTypeRow('FX_NDF', 'Non-Deliverable Forward (NDF)', 'NDF', 1),
      fxTypeRow('FX_NDS', 'Non-Deliverable Swap (NDS)', 'NDS', 1),
    ],
  }),
];

const SEED = [
  ...Object.entries(EXPLICIT).map(([name, ex]) => seedDomain(name, ex)),
  ...OTHER.map((name) => seedDomain(name, { description: `Allowed values for ${name.replace(/([A-Z])/g, ' $1').toLowerCase()}`, controlled: CONTROLLED_OTHER.has(name), count: 2 + Math.floor(seeded(name) * 14), values: [] })),
  ...STRUCTURED_DOMAINS,
  ...NEW_PLAIN,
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

// bondStatus: a new value not activated yet
const bondStatus = SEED.find((d) => d.id === 'bondStatus');
bondStatus.values.push({ id: 'v-auth', value: 'AUTHORIZED', comment: '', status: 'Inactive', pending: null, createdBy: ME, createdAt: '2026-10-10T09:42:00', updatedAt: '2026-10-10T09:42:00', usage: 0 });

// the Key other screens link a domain by: 8 random letters and digits made by the system, as in Optimus (e.g. 7BvDIQ1K)
const KEY_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const randomKey = (rand = Math.random) => Array.from({ length: 8 }, () => KEY_CHARS[Math.floor(rand() * KEY_CHARS.length)]).join('');
// a stable key per seeded domain: a small hash-based generator so similar names don't give similar keys
const seededKey = (name) => {
  let h = 2166136261;
  for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return randomKey(() => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  });
};
// every domain and value in the code-list shape (3 Dec 2026): no "controlled" or "deprecated" any more, Inactive instead
SEED.forEach((d, i) => {
  d.key ??= seededKey(d.name);
  d.controlled = false;
  if (d.status === 'Deprecated' || d.status === 'Pending approval') d.status = d.status === 'Deprecated' ? 'Inactive' : 'Active';
  d.values = d.values.map((v) => ({
    ...v,
    name: v.name ?? (v.fields ? v.fields.name ?? v.fields.description ?? '' : v.value),
    description: v.description ?? v.comment ?? '',
    metadata: v.metadata ?? [],
    status: v.status === 'Deprecated' || v.status === 'Pending approval' ? 'Inactive' : v.status,
    pending: null,
  }));
  void i;
});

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

// a deactivation another user asked for (7 Dec 2026), waiting for approval: lets the checker try Approve / Reject
{
  const d = SEED.find((x) => x.id === 'settlementMethod');
  const v = d?.values.find((x) => x.value === 'Letter');
  if (v) {
    const reason = 'Paper instructions are no longer accepted by our correspondents.';
    v.pending = { op: 'status', to: 'Inactive', reason, by: 'J. Doe', at: '2026-12-04T15:10:00' };
    HISTORY.unshift(H({ at: '2026-12-04T15:10:00', domain: d.name, value: 'Letter', action: 'Deactivated', before: 'Active', after: 'Inactive', reason, madeBy: 'J. Doe', status: 'Pending approval', payload: { kind: 'value', domainId: d.id, valueIds: [v.id] } }));
  }
}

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
// a readable title for screens: seeded names are camelCase ids (brokerType → Broker Type, Bond.subtype → Bond Subtype);
// names typed into New Domain are shown as typed
export const domainTitle = (d) =>
  !d ? '' : /\s/.test(d.name) ? d.name : d.name.replace(/\./g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/\b[a-z]/g, (c) => c.toUpperCase());
export const domainTitleById = (id) => domainTitle(find(id)) || id;
const patchDomain = (id, fn) => set({ domains: state.domains.map((d) => (d.id === id ? fn(d) : d)) });
const push = (...es) => {
  const rows = es.map((e) => H({ at: now(), madeBy: ME, ...e }));
  set({ history: [...rows, ...state.history] });
  return rows[0]?.id;
};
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

// Error text for a candidate value's code, or null when it's fine. `staged` are other unsaved values in this domain.
export function valueError(d, text, { ignoreId, staged = [] } = {}) {
  const v = String(text ?? '').trim();
  if (!v) return 'Enter the value.';
  if (/\s/.test(v)) return 'Use letters, digits and underscores only, no spaces.';
  const c = d.constraint;
  if (c && v.length > c.max) return `${v} exceeds maximum length of ${c.max} characters`;
  if (c && v.length < c.min) return `${v} is shorter than the minimum length of ${c.min} characters`;
  const lower = v.toLowerCase();
  if (d.values.some((x) => x.id !== ignoreId && x.value.toLowerCase() === lower) || staged.some((x) => x.value.trim().toLowerCase() === lower)) return `${v} already exists in ${d.name}`;
  return null;
}

// a domain's items for a dropdown: Active only
export const valuesOf = (domainId, { all = false } = {}) => (find(domainId)?.values ?? []).filter((v) => all || v.status === 'Active');
// one metadata detail of an item (e.g. a product type's Category)
export const metaOf = (item, key) => item?.metadata?.find((m) => m.key.toLowerCase() === key.toLowerCase())?.value ?? '';
// Product Type options for a category: the category's metadata (FX → SPOT: FX Spot, FORWARD: FX Forward…)
export const productTypeOptions = (category) =>
  (valuesOf('productCategory').find((v) => v.value === category)?.metadata ?? []).map((m) => ({ value: m.key, label: m.value || m.key }));
export const valueOptions = (domainId, opts) => valuesOf(domainId, opts).map((v) => ({ value: v.value, label: v.name || v.value }));
export const valueName = (domainId, code) => find(domainId)?.values.find((v) => v.value === code)?.name || code;

// Rules for a domain name, or null when valid (any name, as in Optimus; the Key is what screens link by)
export function domainNameError(name, exceptId) {
  const n = name.trim();
  if (!n) return 'Enter the name.';
  const clash = domainByName(n);
  if (clash && clash.id !== exceptId) return `${clash.name} already exists.`;
  return null;
}
// metadata rows: blank rows are dropped; a key can't repeat
export const cleanMetadata = (rows = []) => rows.map((m) => ({ key: m.key.trim(), value: m.value.trim() })).filter((m) => m.key || m.value);
export function metadataError(rows = []) {
  const list = cleanMetadata(rows);
  if (list.some((m) => !m.key)) return 'A metadata value needs a key.';
  if (list.some((m) => !m.value)) return 'A metadata key needs a value.';
  const keys = list.map((m) => m.key.toLowerCase());
  const dup = keys.find((k, i) => keys.indexOf(k) !== i);
  return dup ? `Metadata key ${list.find((m) => m.key.toLowerCase() === dup).key} is used twice.` : null;
}

const applyPending = (v) => {
  const { op, after } = v.pending;
  if (op === 'add') return { ...v, status: 'Active', pending: null };
  if (op === 'edit') return { ...v, ...after, status: 'Active', pending: null, updatedAt: now() };
  if (op === 'deprecate') return { ...v, status: v.pending.label ?? 'Deprecated', pending: null, updatedAt: now() };
  if (op === 'status') return { ...v, status: v.pending.to, why: { note: v.pending.reason, at: now() }, pending: null, updatedAt: now() };
  return v;
};

export const domainStore = {
  /** Add values to a domain. A new value starts Inactive until someone activates it (a module's own records, such as a
   * limit type, pass status: 'Active'). batch → one history entry. */
  addValues(domainId, items, { batch = false, label = 'Imported', status = 'Inactive' } = {}) {
    const d = find(domainId);
    const created = items.map((it) => ({
      id: nid(), value: it.value.trim(), name: (it.name ?? it.value).trim(), description: (it.description ?? it.comment ?? '').trim(), metadata: cleanMetadata(it.metadata),
      comment: '', fields: fieldsFromItem(d, { ...it, value: it.value.trim(), name: (it.name ?? it.value).trim(), description: (it.description ?? '').trim(), metadata: cleanMetadata(it.metadata) }), status, pending: null,
      createdBy: ME, createdAt: now(), updatedAt: now(), usage: 0,
    }));
    patchDomain(domainId, (x) => ({ ...x, updatedAt: now(), values: [...created, ...x.values] }));
    if (batch) push({ domain: d.name, value: `${created.length} values`, action: label, after: `${created.length} values`, status: 'Applied' });
    else created.forEach((c) => push({ domain: d.name, value: c.value, action: 'Created', after: c.value, status: 'Applied' }));
    return { pending: false, count: created.length };
  },

  editValue(domainId, valueId, after) {
    const d = find(domainId);
    const v = d.values.find((x) => x.id === valueId);
    const clean = {
      value: after.value.trim(),
      ...(after.name != null ? { name: after.name.trim() } : {}),
      ...(after.description != null ? { description: after.description.trim() } : {}),
      ...(after.metadata != null ? { metadata: cleanMetadata(after.metadata) } : {}),
    };
    if (d.extras) clean.fields = fieldsFromItem(d, { ...v, ...clean });
    patchDomain(domainId, (x) => ({ ...x, values: x.values.map((y) => (y.id !== valueId ? y : { ...y, ...clean, updatedAt: now() })) }));
    push({ domain: d.name, value: clean.value, action: 'Edited', before: v.name || v.value, after: clean.name || clean.value, status: 'Applied' });
    return { pending: false };
  },

  /**
   * Ask to activate or deactivate an item. It goes through workflow approval (maker-checker): the item keeps its status
   * until another user approves the request in Audit; a rejection leaves it as it was. The reason goes with the request.
   */
  setValueStatus(domainId, valueId, status, reason = '') {
    const d = find(domainId);
    const v = d.values.find((x) => x.id === valueId);
    if (v.pending) return { pending: true };
    const note = reason.trim();
    patchDomain(domainId, (x) => ({ ...x, values: x.values.map((y) => (y.id !== valueId ? y : { ...y, pending: { op: 'status', to: status, reason: note, by: ME, at: now() } })) }));
    const id = push({ domain: d.name, value: v.value, action: status === 'Active' ? 'Activated' : 'Deactivated', before: v.status, after: status, reason: note, status: 'Pending approval', payload: { kind: 'value', domainId, valueIds: [valueId] } });
    return { pending: true, historyId: id };
  },

  /** A new domain (code list type): Name and Description; the system makes a random Key. */
  createDomain({ name, description }) {
    const n = name.trim();
    let key = randomKey();
    while (state.domains.some((x) => x.key === key)) key = randomKey();
    const d = {
      id: key, name: n, key, description: description.trim(), controlled: false, type: 'Standard', status: 'Active',
      constraint: null, constraintPending: false, usedIn: [], usageLabel: 'records', totalCount: null, values: [],
      createdBy: ME, createdAt: now(), updatedAt: now(),
    };
    set({ domains: [...state.domains, d].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })) });
    push({ domain: n, action: 'Created', after: n, status: 'Applied' });
    return d;
  },

  editDomain(id, { name, description }) {
    const d = find(id);
    patchDomain(id, (x) => ({ ...x, ...(name != null ? { name: name.trim() } : {}), description: description.trim(), updatedAt: now() }));
    push({ domain: d.name, action: 'Edited', before: d.description, after: description.trim(), status: 'Applied' });
  },

  /** Ask to activate or deactivate a whole domain: same workflow approval as an item. */
  setDomainStatus(id, status, reason = '') {
    const d = find(id);
    if (d.pendingStatus) return { pending: true };
    const note = reason.trim();
    patchDomain(id, (x) => ({ ...x, pendingStatus: { to: status, reason: note, by: ME, at: now() } }));
    const hid = push({ domain: d.name, action: status === 'Active' ? 'Activated' : 'Deactivated', before: d.status, after: status, reason: note, status: 'Pending approval', payload: { kind: 'domainStatus', domainId: id } });
    return { pending: true, historyId: hid };
  },

  // `label` lets a structured domain (records like Basis/Position, not plain list values) read "Inactive" instead
  deprecateValue(domainId, valueId, label = 'Deprecated') {
    const d = find(domainId);
    const v = d.values.find((x) => x.id === valueId);
    const ctrl = d.controlled;
    patchDomain(domainId, (x) => ({ ...x, values: x.values.map((y) => (y.id !== valueId ? y : ctrl ? { ...y, status: 'Pending approval', pending: { op: 'deprecate', label } } : { ...y, status: label, updatedAt: now() })) }));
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
    if (p?.kind === 'domainStatus')
      patchDomain(p.domainId, (d) => (d.pendingStatus ? { ...d, status: d.pendingStatus.to, why: { note: d.pendingStatus.reason, at: now() }, pendingStatus: null, updatedAt: now() } : d));
    set({ history: state.history.map((x) => (x.id === historyId ? { ...x, status: 'Applied', approvedBy: ME, decidedAt: now() } : x)) });
  },

  reject(historyId, reason) {
    const h = state.history.find((x) => x.id === historyId);
    const p = h.payload;
    if (p?.kind === 'value')
      patchDomain(p.domainId, (d) => ({
        ...d,
        values: d.values
          .filter((v) => !(p.valueIds.includes(v.id) && v.pending?.op === 'add'))
          .map((v) => (p.valueIds.includes(v.id) && v.pending ? (v.pending.op === 'status' ? { ...v, pending: null } : { ...v, status: 'Active', pending: null }) : v)),
      }));
    if (p?.kind === 'domainStatus') patchDomain(p.domainId, (d) => ({ ...d, pendingStatus: null }));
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
