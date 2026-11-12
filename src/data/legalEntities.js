import { createApprovalStore, isLive, seedActivity } from './approvalStore.js';
import { CURRENT_USER } from './mockData.js';
import { calendarsForCountry } from './holidayCalendars.js';
import { todayIso } from '../utils/format.js';

// Duplicated from data/accounts.js (not imported — that module imports entitiesStore from here, and a
// circular import would run this file's seed data before accounts.js finishes initialising BRANCHES).
const BRANCHES = ['Head Office - MWML', 'Lagos Island Branch', 'Abuja Branch', 'Port Harcourt Branch'];

/*
 * Legal Entities (mock data until the API is wired up): every organisation that takes part in a trade.
 * Creates and edits (including enable / disable and role changes) go through maker-checker approval.
 * `status` is the approval state kept by the store; `lifecycle` is the entity's own Enabled / Pending / Disabled state.
 */

export const ME_USER = 'pamela.ogochukwu';

export const ROLES = [
  ['Agent', 'Sends or receives cash or securities for another party; used on SSIs'],
  ['Borrower', 'Borrows cash or securities from the firm'],
  ['Broker', 'Receives brokerage fees on a trade'],
  ['BuySide', 'Counterparty that is not a calculation agent (CDS)'],
  ['Calculation Agent', 'Determines resets and valuations under a master agreement'],
  ['CCP', 'Central clearing counterparty'],
  ['Clearer', 'Clearing house for exchange-traded futures and options'],
  ['Counterparty', 'Standard external trade partner'],
  ['Dealer', 'Market-maker in OTC dealing'],
  ['Fund', 'Hedge or investment fund'],
  ['Guarantor', 'Referee for rate-reset and payment disputes under ISDA'],
  ['Investor', 'Subscribes to or redeems from a fund'],
  ['IPA', 'Issue and paying agent for a debt issuance'],
  ['Issuer', 'Originator of a debt or equity security'],
  ['Lead Manager', 'Organises a bond or credit-issuance syndicate'],
  ['Market Place', 'Trading venue'],
  ['Matching System', 'Trade and confirmation matching platform'],
  ['Processing Org', 'The firm’s own booking entity; owns trading books'],
  ['Provider', 'CFD counterparty'],
  ['Reference Bank', 'Quote provider for cash-settlement fixings'],
  ['Sales Location', 'Attribution of sales margin and revenue'],
  ['Subsidiary', 'Owned by another entity in the hierarchy'],
  ['Syndicate Manager', 'Managing underwriter of a new issue'],
  ['Triparty Agent', 'Triparty repo and securities-lending intermediary'],
  ['Trustee', 'Trustee of record for a debt issue'],
].map(([name, description]) => ({ name, description }));

export const LIFECYCLES = ['Enabled', 'Pending', 'Disabled'];
export const TITLES = ['Mr', 'Mrs', 'Ms', 'Miss', 'Dr', 'Chief', 'Engr', 'Messrs'];
export const PORTFOLIO_TYPES = ['Discretionary', 'Non-Discretionary', 'Advisory'];

// The main Legal Entity screen. Contact details live as the entity's contacts and identifiers as its Additional
// Information (see MOVED_ATTRIBUTES), so they're never kept twice.
export const ENTITY_FIELDS = {
  shortName: 'Short Name',
  fullName: 'Full Name',
  parentId: 'Parent',
  countryOfResidence: 'Country / Nationality',
  calendar: 'Holiday',
  typeCode: 'Classification',
  lifecycle: 'Status',
  roles: 'Role(s)',
  comment: 'Comment',
};
/* ---------- LEI (ISO 17442) ---------- */

// Check digits for an 18-character LEI prefix (ISO 7064 mod 97-10)
const toDigits = (s) => [...s.toUpperCase()].map((c) => (/[A-Z]/.test(c) ? String(c.charCodeAt(0) - 55) : c)).join('');
const mod97 = (digits) => digits.split('').reduce((r, d) => (r * 10 + Number(d)) % 97, 0);
export const makeLei = (prefix18) => `${prefix18.toUpperCase()}${String(98 - mod97(`${toDigits(prefix18)}00`)).padStart(2, '0')}`;
export const isValidLei = (lei) => /^[A-Z0-9]{18}[0-9]{2}$/.test(lei) && mod97(toDigits(lei)) === 1;

// Mock GLEIF registry: LEI → registered legal name
const GLEIF = {};
const registered = (prefix, name) => {
  const lei = makeLei(prefix);
  GLEIF[lei] = name;
  return lei;
};
export const gleifLookup = (lei) => GLEIF[lei.toUpperCase()];

/* ---------- seed ---------- */

let rseq = 0;
const row = (obj, by = 'Sarah Ojomo', at = '2024-05-15T11:00:00', approval = null) => ({ id: `r${++rseq}`, ...obj, createdBy: by, createdAt: at, approval });

const emptySections = () => ({ attributes: [], contact: [], agreements: [], rating: [], ssis: [], netting: [], accounts: [], relations: [], registration: [] });

// [short, full, type, parent short, country, lifecycle, classification, activeFrom, roles, extra]
const LIST = [
  ['GLOBEX', 'Globex Corporation', 'BANK', 'GLOBEX GROUP', 'US', 'Enabled', 'Financial', '2024-01-01', ['Borrower', 'Dealer', 'Counterparty', 'Investor'], { usage: { trades: 1204, books: 0 }, enteredAt: '2024-05-15T10:32:45', enteredBy: 'john.doe', externalRef: 'GC-10001', comment: 'Strategic counterparty — annual credit review in March.' }],
  ['GLOBEX-UK', 'Globex UK Limited', 'BANK', 'GLOBEX GROUP', 'GB', 'Enabled', 'Financial', '2023-03-10', ['Counterparty', 'Dealer'], { usage: { trades: 412, books: 0 } }],
  ['GLOBEX-US', 'Globex USA Inc.', 'BANK', 'GLOBEX GROUP', 'US', 'Enabled', 'Financial', '2022-07-15', ['Counterparty'], { usage: { trades: 233, books: 0 } }],
  ['GLOBEX-SG', 'Globex Singapore Pte. Ltd.', 'CORP', 'GLOBEX GROUP', 'SG', 'Enabled', 'Non-Financial', '2023-01-05', ['Counterparty'], { usage: { trades: 58, books: 0 } }],
  ['GLOBEX-DE', 'Globex Germany GmbH', 'BANK', 'GLOBEX GROUP', 'DE', 'Enabled', 'Financial', '2023-02-20', ['Counterparty'], { usage: { trades: 97, books: 0 } }],
  ['GLOBEX GROUP', 'Globex Group Holdings plc', 'CORP', null, 'GB', 'Enabled', 'Non-Financial', '2019-01-01', ['Counterparty', 'Guarantor'], { usage: { trades: 0, books: 0 } }],
  ['MERISTEM', 'Meristem Securities Limited', 'BANK', null, 'NG', 'Enabled', 'Financial', '2015-06-01', ['Processing Org', 'Dealer'], { usage: { trades: 8420, books: 12 }, enteredBy: 'john.doe' }],
  ['MERISTEM-WM', 'Meristem Wealth Management Limited', 'BANK', 'MERISTEM', 'NG', 'Enabled', 'Financial', '2017-04-01', ['Processing Org', 'Subsidiary'], { effectiveTo: '2026-09-30', usage: { trades: 910, books: 3 } }],
  ['CBN', 'Central Bank of Nigeria', '0001', null, 'NG', 'Enabled', 'Financial', '2015-06-01', ['Counterparty', 'Market Place'], { usage: { trades: 320, books: 0 } }],
  ['CITI-NY', 'Citibank N.A. New York', 'BANK', null, 'US', 'Enabled', 'Financial', '2016-02-01', ['Agent', 'Counterparty', 'Calculation Agent'], { usage: { trades: 640, books: 0 } }],
  ['JPM', 'JPMorgan Chase Bank N.A.', 'BANK', null, 'US', 'Enabled', 'Financial', '2016-02-01', ['Agent', 'Broker', 'Dealer', 'Calculation Agent'], { usage: { trades: 702, books: 0 } }],
  ['SCB-LON', 'Standard Chartered Bank London', 'BANK', null, 'GB', 'Enabled', 'Financial', '2016-09-12', ['Agent', 'Counterparty'], { usage: { trades: 288, books: 0 } }],
  ['DB-FRA', 'Deutsche Bank AG', 'BANK', null, 'DE', 'Enabled', 'Financial', '2017-01-09', ['Agent', 'Broker', 'Dealer', 'Clearer'], { usage: { trades: 351, books: 0 } }],
  ['BNP-PAR', 'BNP Paribas SA', 'BANK', null, 'FR', 'Enabled', 'Financial', '2018-05-21', ['Counterparty', 'Dealer'], { usage: { trades: 145, books: 0 } }],
  ['UBS-ZRH', 'UBS Switzerland AG', 'BANK', null, 'CH', 'Enabled', 'Financial', '2018-05-21', ['Agent', 'Counterparty'], { usage: { trades: 122, books: 0 } }],
  ['SBSA-JNB', 'Standard Bank of South Africa Limited', 'BANK', null, 'ZA', 'Enabled', 'Financial', '2019-08-05', ['Counterparty'], { usage: { trades: 64, books: 0 } }],
  ['ZENITH', 'Zenith Bank Plc', 'BANK', null, 'NG', 'Enabled', 'Financial', '2015-06-01', ['Counterparty', 'Dealer'], { usage: { trades: 1890, books: 0 } }],
  ['ACCESS', 'Access Bank Plc', 'BANK', null, 'NG', 'Enabled', 'Financial', '2015-06-01', ['Counterparty', 'Dealer'], { usage: { trades: 1544, books: 0 } }],
  ['DANGOTE', 'Dangote Cement Plc', 'CORP', null, 'NG', 'Enabled', 'Non-Financial', '2017-03-14', ['Counterparty', 'Borrower'], { usage: { trades: 76, books: 0 } }],
  ['MTN-NG', 'MTN Nigeria Communications Plc', 'CORP', null, 'NG', 'Enabled', 'Non-Financial', '2018-10-01', ['Counterparty'], { usage: { trades: 41, books: 0 } }],
  ['NBL', 'Nigerian Breweries Plc', 'CORP', null, 'NG', 'Enabled', 'Non-Financial', '2018-10-01', ['Counterparty'], { usage: { trades: 29, books: 0 } }],
  ['ARM-MF01', 'ARM Mutual Fund 01', 'MF01', null, 'NG', 'Enabled', 'Financial', '2020-02-03', ['Fund', 'Investor'], { usage: { trades: 210, books: 0 } }],
  ['STANBIC-AM', 'Stanbic IBTC Asset Management Limited', 'MF01', null, 'NG', 'Enabled', 'Financial', '2020-02-03', ['Fund', 'Investor'], { usage: { trades: 88, books: 0 } }],
  ['PAYSTACK', 'Paystack Payments Limited', 'NFI', null, 'NG', 'Pending', 'Non-Financial', '2026-10-15', ['Counterparty'], { usage: { trades: 0, books: 0 }, enteredBy: 'sarah.ojomo', enteredAt: '2026-10-08T15:20:00', pendingCreate: true }],
  ['EGORA', 'EGORA Treasury Ltd', 'BANK', null, 'GB', 'Enabled', 'Financial', '2014-01-01', ['Processing Org', 'Dealer'], { usage: { trades: 5400, books: 19 }, enteredBy: 'john.doe' }],
  ['INDV-001', 'Adaeze Okafor', 'IND', null, 'NG', 'Enabled', 'Non-Financial', '2023-09-18', ['Investor'], { usage: { trades: 0, books: 0 }, personal: true }],
  ['OPTIMAL-01', 'Egora Optimal Portfolio Fund', 'OPT', null, 'NG', 'Enabled', 'Financial', '2021-11-02', ['Fund', 'Investor'], { usage: { trades: 34, books: 0 } }],
];

const ENTITY_IDS = Object.fromEntries(LIST.map((r, i) => [r[0], `le${i + 1}`]));

const GLOBEX_LEI = registered('5493001KJTIIGC8Y1R', 'Globex Corporation');
const lei = (prefix, name) => registered(prefix.padEnd(18, '0').slice(0, 18), name);

// Additional Information (attributes) and Contact rows carry readable ids (A######## / C######), "ALL" for
// role / processing org / product, and — for contacts — separate first and last names. See data/additionalInfo.js and data/contacts.js.
let aseq = 12300;
let cseq = 1000;
const ATTR_TYPE = { BIC: 'BIC_CODE', 'SWIFT Code': 'SWIFT_CODE', 'Tax ID': 'TAX_ID', 'Local Code': 'LOCAL_CODE', 'ISIN Issuer Code': 'ISIN_ISSUER_CODE' };
function migrate(s, country) {
  s.attributes = s.attributes.map((a) => ({
    ...a,
    id: `A${String(++aseq).padStart(8, '0')}`,
    role: a.role ?? 'ALL',
    processingOrg: a.processingOrg ?? 'ALL',
    attributeType: ATTR_TYPE[a.attributeType] ?? a.attributeType,
  }));
  s.contact = s.contact.map((c) => {
    const { name, language, fixedId, ...rest } = c;
    const parts = (name ?? '').split(' ');
    const team = parts.length < 2 || /desk|team/i.test(name);
    return {
      role: 'ALL',
      product: 'ALL',
      processingOrg: 'ALL',
      staticFilter: '',
      title: '',
      city: '',
      state: '',
      zip: '',
      country,
      fax: '',
      telex: '',
      swift: '',
      comment: '',
      effectiveFrom: '2024-01-01',
      effectiveTo: '',
      ...rest,
      id: fixedId ?? `C${String(++cseq).padStart(6, '0')}`,
      firstName: rest.firstName ?? (team ? '' : parts[0]),
      lastName: rest.lastName ?? (team ? name : parts.slice(1).join(' ')),
    };
  });
  return s;
}

// Facts kept off the main Legal Entity screen, held as Additional Information instead: [field, type, group]
const MOVED_ATTRIBUTES = [
  ['swiftBic', 'BIC_CODE', 'Identification'],
  ['routingNumber', 'ROUTING_NO', 'Identification'],
  ['customerNumber', 'CUSTOMER_NO', 'Identification'],
  ['bvn', 'BVN', 'Identification'],
  ['externalRef', 'EXTERNAL_REF', 'Identification'],
  ['taxIdNumber', 'TAX_ID', 'Tax'],
  ['rcNumber', 'REGISTRATION_NO', 'Regulatory'],
  ['nationality', 'NATIONALITY', 'Regulatory'],
  ['countryOfRisk', 'COUNTRY_OF_RISK', 'Regulatory'],
  ['cscsAccountNumber', 'CSCS_ACCOUNT_NO', 'Operational'],
  ['branch', 'BRANCH', 'Operational'],
  ['mailDeliveryBranch', 'MAIL_DELIVERY_BRANCH', 'Operational'],
  ['portfolioType', 'PORTFOLIO_TYPE', 'Operational'],
  ['industry', 'INDUSTRY', 'Operational'],
  ['correspondenceLanguage', 'CORRESPONDENCE_LANGUAGE', 'Operational'],
  ['salutation', 'SALUTATION', 'Operational'],
  ['effectiveTo', 'EFFECTIVE_TO', 'Operational'],
];

// Adds those facts to `s` (before migrate): one attribute per filled field, and the e-mail, phone and address as a
// Default contact. A nationality equal to the country is already the main screen's Country / Nationality.
function addMovedFacts(s, f, { full, country, individual, by, at, source }) {
  for (const [key, type, group] of MOVED_ATTRIBUTES) {
    const value = f[key];
    if (!value || (key === 'nationality' && value === country)) continue;
    if (s.attributes.some((a) => (ATTR_TYPE[a.attributeType] ?? a.attributeType) === type && a.attributeValue === value)) continue;
    s.attributes.push(row({ role: 'ALL', processingOrg: 'ALL', attributeGroup: group, attributeType: type, attributeValue: value, source }, by, at));
  }
  if (f.email || f.customerPhoneNo || f.address) {
    const [first, ...rest] = full.split(' ');
    s.contact.push(
      row({ contactType: 'Default', firstName: individual ? first : '', lastName: individual ? rest.join(' ') : full, title: f.title ?? '', email: f.email ?? '', phone: f.customerPhoneNo ?? '', address: f.address ?? '', city: f.city ?? '', country, source }, by, at)
    );
  }
  return s;
}

function buildSections(short, full, classification, parent, country, facts, individual) {
  const s = emptySections();
  const id = ENTITY_IDS[short];
  const pid = (n) => ENTITY_IDS[n];

  // every financial entity carries a BIC; every entity a registration record
  if (classification === 'Financial') {
    s.attributes.push(row({ role: null, attributeGroup: 'Identification', attributeType: 'BIC', processingOrg: pid('MERISTEM'), attributeValue: facts.swiftBic || `${short.replace(/[^A-Z]/g, '').padEnd(4, 'X').slice(0, 4)}US33XXX` }));
  }
  s.registration.push(
    row({
      lei: lei(`${short.replace(/[^A-Z0-9]/g, '')}LEI`, full),
      taxId: `TX-${String(100000 + id.length * 7919).slice(0, 6)}`,
      giin: classification === 'Financial' ? 'ABC12D.00000.ME.566' : '',
      crs: classification === 'Financial' ? 'Reportable' : 'Active NFE',
      emir: classification === 'Financial' ? 'FC' : 'NFC',
      kyc: 'Verified',
      lastReview: '2026-03-10',
      leiExpiry: short === 'JPM' ? '2026-11-02' : '2027-04-18',
      sanctions: false,
    })
  );

  if (short === 'GLOBEX') {
    s.attributes = [
      row({ role: 'Counterparty', attributeGroup: 'Identification', attributeType: 'BIC', processingOrg: pid('MERISTEM'), attributeValue: 'GLOBUS33XXX' }),
      row({ role: 'Counterparty', attributeGroup: 'Identification', attributeType: 'LEI', processingOrg: pid('MERISTEM'), attributeValue: GLOBEX_LEI }),
      row({ role: 'Dealer', attributeGroup: 'Identification', attributeType: 'SWIFT Code', processingOrg: pid('MERISTEM'), attributeValue: 'GLOBUS33' }),
    ];
    s.contact = [
      row({ name: 'Jane Whitfield', contactType: 'Legal', email: 'jane.whitfield@globex.com', phone: '+1 212 555 0142', address: '1 Globex Plaza, New York, NY 10004', language: 'English' }),
      row({ name: 'Marc Alvarez', contactType: 'Operations', email: 'marc.alvarez@globex.com', phone: '+1 212 555 0177', address: '1 Globex Plaza, New York, NY 10004', language: 'Spanish' }),
      row({ name: 'Priya Nair', contactType: 'Credit', email: 'priya.nair@globex.com', phone: '+44 20 7946 0321', address: '25 Canada Square, London E14', language: 'English' }),
    ];
    s.agreements = [
      row({ agreementType: 'ISDA', effectiveDate: '2024-01-15', terminationDate: '', netting: 'Yes', collateral: 'CSA — daily margining, USD 250k minimum transfer', calcAgent: pid('JPM') }),
      row({ agreementType: 'GMRA', effectiveDate: '2023-06-01', terminationDate: '2028-06-01', netting: 'Yes', collateral: 'Title transfer, 102% margin', calcAgent: pid('CITI-NY') }),
    ];
    s.rating = [
      row({ agency: 'Moody’s', rating: 'A2', outlook: 'Stable', effectiveDate: '2024-03-01', internalScore: '82' }),
      row({ agency: 'S&P', rating: 'A', outlook: 'Stable', effectiveDate: '2024-02-14', internalScore: '80' }),
      row({ agency: 'Fitch', rating: 'A+', outlook: 'Positive', effectiveDate: '2024-02-20', internalScore: '84' }),
    ];
    s.ssis = [
      row({ currency: 'USD', market: 'New York', correspondent: pid('CITI-NY'), routing: 'CITIUS33XXX', accountNumber: '4471 0021 08', effectiveFrom: '2024-01-01', effectiveTo: '' }),
      row({ currency: 'EUR', market: 'Frankfurt', correspondent: pid('DB-FRA'), routing: 'DEUTDEFFXXX', accountNumber: 'DE89 3704 0044 0532 0130 00', effectiveFrom: '2024-01-01', effectiveTo: '' }),
      row({ currency: 'GBP', market: 'London', correspondent: pid('SCB-LON'), routing: 'SCBLGB2LXXX', accountNumber: '5520 7781 04', effectiveFrom: '2026-11-01', effectiveTo: '' }, 'Sarah Ojomo', '2026-10-09T09:15:00', 'Pending approval'),
    ];
    s.netting = [row({ reference: 'NET-GLX-2024-001', nettingType: 'Close-out', nettingSetId: 'GLX-CO-01', products: 'FX, Money Market' }), row({ reference: 'NET-GLX-2024-002', nettingType: 'Payment', nettingSetId: 'GLX-PAY-01', products: 'FX' })];
    s.accounts = [
      row({ currency: 'USD', market: 'New York', accountNumber: '004471002', custodian: pid('CITI-NY'), accountType: 'Cash' }),
      row({ currency: 'USD', market: 'New York', accountNumber: 'SEC-880214', custodian: pid('CITI-NY'), accountType: 'Securities' }),
    ];
    s.relations = [
      row({ relatedEntity: pid('GLOBEX GROUP'), relationshipType: 'Guarantor', effectiveDate: '2022-03-01' }),
      row({ relatedEntity: pid('GLOBEX-UK'), relationshipType: 'Affiliate', effectiveDate: '2023-03-10' }),
    ];
    s.registration[0] = row({ lei: GLOBEX_LEI, taxId: 'US-12-3456789', giin: 'GLX12D.00000.ME.840', crs: 'Reportable', emir: 'FC', kyc: 'Verified', lastReview: '2026-06-12', leiExpiry: '2027-03-15', sanctions: false });
  }
  if (short === 'GLOBEX GROUP') {
    s.ssis = [
      row({ currency: 'USD', market: 'New York', correspondent: pid('JPM'), routing: 'CHASUS33XXX', accountNumber: '9120 4451 77', effectiveFrom: '2019-01-01', effectiveTo: '' }),
      row({ currency: 'EUR', market: 'Paris', correspondent: pid('BNP-PAR'), routing: 'BNPAFRPPXXX', accountNumber: 'FR76 3000 4000 0312 3456 7890 143', effectiveFrom: '2019-01-01', effectiveTo: '' }),
    ];
    s.relations = [row({ relatedEntity: pid('GLOBEX'), relationshipType: 'Affiliate', effectiveDate: '2019-01-01' })];
  }
  if (short === 'EGORA') {
    s.ssis = [
      row({ currency: 'USD', market: 'New York', correspondent: pid('CITI-NY'), routing: 'CITIUS33XXX', accountNumber: '3301 8842 17', effectiveFrom: '2014-01-01', effectiveTo: '' }),
      row({ currency: 'GBP', market: 'London', correspondent: pid('SCB-LON'), routing: 'SCBLGB2LXXX', accountNumber: '7710 4406 22', effectiveFrom: '2014-01-01', effectiveTo: '' }),
      row({ currency: 'EUR', market: 'Frankfurt', correspondent: pid('DB-FRA'), routing: 'DEUTDEFFXXX', accountNumber: 'DE02 1007 0024 0055 5555 00', effectiveFrom: '2014-01-01', effectiveTo: '' }),
      row({ currency: 'EUR', market: 'Paris', correspondent: pid('BNP-PAR'), routing: 'BNPAFRPPXXX', accountNumber: 'FR14 2004 1010 0505 0001 3M02 606', effectiveFrom: '2016-01-01', effectiveTo: '' }),
    ];
    s.contact = [row({ name: 'Treasury Operations Desk', contactType: 'Operations', email: 'treasury.ops@egora.com', phone: '+44 20 7946 0100', address: '10 Finsbury Square, London EC2A', language: 'English' })];
  }
  if (short === 'INDV-001') {
    s.contact = [row({ name: 'Adaeze Okafor', contactType: 'Legal', email: 'adaeze.okafor@example.com', phone: '+234 803 555 0191', address: '14 Admiralty Way, Lekki, Lagos', language: 'English' })];
  }
  if (short === 'SCB-LON') {
    s.contact = [
      row({ fixedId: 'C001234', firstName: 'John', lastName: 'Smith', title: 'Treasury Manager', role: 'Agent', product: 'FX', contactType: 'Payment', processingOrg: pid('MERISTEM'), address: '1 Basinghall Avenue', city: 'London', state: '', zip: 'EC2V 5DD', country: 'GB', phone: '+44 20 7885 8888', email: 'john.smith@sc.com', fax: '', telex: '', swift: 'SCBLGB2LXXX', staticFilter: 'FX_DESK', comment: 'Primary payment contact for FX settlements.', effectiveFrom: '2024-01-01', effectiveTo: '' }),
    ];
  }
  if (parent) s.relations.push(row({ relatedEntity: pid(parent), relationshipType: 'Affiliate', effectiveDate: '2023-01-01' }));
  return migrate(addMovedFacts(s, facts, { full, country, individual }), country);
}

// Fields the core-banking integration would normally supply (swift BIC, routing number, BVN, CSCS account…).
// Derived from the simpler seed columns above so every entity gets plausible values without hand-typing them.
const DIAL_CODE = { NG: '+234', US: '+1', GB: '+44', DE: '+49', FR: '+33', CH: '+41', ZA: '+27', SG: '+65' };
const CITY_OF = { NG: 'Lagos', US: 'New York', GB: 'London', DE: 'Frankfurt', FR: 'Paris', CH: 'Zurich', ZA: 'Johannesburg', SG: 'Singapore' };
const INDUSTRY_OF = { BANK: 'Banking', '0001': 'Central Banking', OPT: 'Asset Management', CORP: 'Conglomerate', MF01: 'Asset Management', NFI: 'Financial Services', IND: 'Individual', INV: 'Investment Management' };

function deriveExtra(short, country, typeCode, personal, i) {
  const isIndividual = personal || typeCode === 'IND';
  const slug = short.toLowerCase().replace(/[^a-z0-9]/g, '');
  const phoneDigits = String(800000000 + i * 1234567).slice(0, 9).replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
  return {
    swiftBic: !isIndividual ? `${short.replace(/[^A-Z]/g, '').padEnd(4, 'X').slice(0, 4)}${country}${country === 'GB' ? '2L' : country.slice(0, 2)}XXX` : '',
    title: isIndividual ? TITLES[i % 2] : '',
    routingNumber: isIndividual ? '' : String(100000000 + i * 7341109).slice(0, 9),
    portfolioType: PORTFOLIO_TYPES[i % PORTFOLIO_TYPES.length],
    email: `${slug}@${isIndividual ? 'example.com' : `${slug}.com`}`,
    branch: BRANCHES[i % BRANCHES.length],
    mailDeliveryBranch: BRANCHES[i % BRANCHES.length],
    customerPhoneNo: `${DIAL_CODE[country] ?? '+1'} ${phoneDigits}`,
    bvn: country === 'NG' && isIndividual ? String(22000000000 + i * 97531113).slice(0, 11) : '',
    customerNumber: String(10000 + i * 37),
    city: CITY_OF[country] ?? '',
    taxIdNumber: `TX-${String(100000 + i * 791)}`,
    rcNumber: country === 'NG' && !isIndividual ? `RC${String(100000 + i * 231)}` : '',
    nationality: isIndividual ? country : '',
    countryOfRisk: country,
    industry: INDUSTRY_OF[typeCode] ?? 'Other',
    correspondenceLanguage: 'English',
    address: `${i + 1} ${['Marina', 'Broad Street', 'Victoria Island', 'Wall Street', 'Canary Wharf'][i % 5]}, ${CITY_OF[country] ?? country}`,
    cscsAccountNumber: country === 'NG' ? String(50000000 + i * 4231) : '',
    salutation: isIndividual ? `Dear ${TITLES[i % 2]} ${short.split(' ').pop()}` : '',
  };
}

// GLOBEX: realistic hand-picked values for the showcase record instead of the generated ones
const GLOBEX_FACTS = {
  swiftBic: 'GLOBUS33XXX',
  title: '',
  routingNumber: '021000021',
  email: 'treasurybusiness@unionsystems.com',
  customerPhoneNo: '+1 212 555 0142',
  customerNumber: '10005',
  city: 'New York',
  address: 'Saka Tinubu Street, Victoria Island',
  cscsAccountNumber: '54829364',
};

const SEED = LIST.map(([short, full, typeCode, parent, country, lifecycle, classification, activeFrom, roles, extra], i) => {
  const enteredAt = extra.enteredAt ?? '2024-05-15T10:32:45';
  const individual = Boolean(extra.personal) || typeCode === 'IND';
  const facts = { ...deriveExtra(short, country, typeCode, Boolean(extra.personal), i), ...(i === 0 ? GLOBEX_FACTS : {}), externalRef: extra.externalRef ?? '', effectiveTo: extra.effectiveTo ?? '' };
  const rec = {
    id: `le${i + 1}`,
    leId: String(100001 + i * 17),
    shortName: short,
    fullName: full,
    typeCode,
    parentId: parent ? ENTITY_IDS[parent] : '',
    countryOfResidence: country,
    lifecycle,
    activeFrom,
    comment: extra.comment ?? '',
    roles,
    calendar: extra.calendar ?? calendarsForCountry(country)[0]?.code ?? '',
    enteredAt,
    enteredBy: extra.enteredBy ?? 'sarah.ojomo',
    ids: { coreBanking: `CB-${String(40000 + i * 13)}`, custodian: roles.includes('Agent') ? `CU-${String(7000 + i)}` : '', legacy: i === 0 ? 'T24: 0099812; Murex: GLB-001' : '' },
    sections: buildSections(short, full, classification, parent, country, facts, individual),
    usage: extra.usage,
    personal: Boolean(extra.personal),
    anonymized: false,
    status: extra.pendingCreate ? 'Pending approval' : 'Active',
    pending: extra.pendingCreate ? { type: 'create', by: 'Sarah Ojomo', at: enteredAt } : null,
    createdAt: enteredAt,
    updatedAt: i === 0 ? '2026-09-02T16:45:00' : enteredAt,
    activity: extra.pendingCreate
      ? [{ id: `${short}-c`, action: 'Created and submitted for approval', by: 'Sarah Ojomo', at: enteredAt }]
      : seedActivity({ createdBy: 'Sarah Ojomo', createdAt: enteredAt, approvedBy: 'Omotoyosi Iodeyeyiwa', approvedAt: '2024-05-16T09:10:00' }),
  };
  // GLOBEX: an approved role edit, to show old → new in the activity
  if (i === 0) {
    rec.activity = [
      { id: 'g3', action: 'Approved', by: 'Omotoyosi Iodeyeyiwa', at: '2026-09-02T16:45:00' },
      { id: 'g2', action: 'Edited and submitted for approval', by: 'Sarah Ojomo', at: '2026-09-02T11:20:00', changes: [{ field: 'Roles', from: 'Borrower, Dealer, Counterparty', to: 'Borrower, Dealer, Counterparty, Investor' }] },
      ...rec.activity,
    ];
  }
  return rec;
});

const display = (field, value) => {
  if (field === 'parentId') return value ? (store.find((e) => e.id === value)?.shortName ?? value) : '—';
  if (field === 'roles') return value.join(', ');
  return value;
};

const store = createApprovalStore({ seed: SEED, fields: ENTITY_FIELDS, display, audit: { object: 'Legal Entity', id: (e) => e.shortName, name: (e) => e.fullName } });

/* ---------- helpers ---------- */

export const useLegalEntities = store.use;
export const findEntity = (id) => store.find((e) => e.id === id);
export const entityDiff = store.diff;
export const entityLabel = (e) => (e ? `${e.shortName} — ${e.fullName}` : '');

// What the user sees: a brand-new entity is Pending until a second user approves it
export const entityStatus = (e) => {
  if (e.status === 'Rejected') return 'Rejected';
  if (e.status === 'Pending approval' && e.pending?.type === 'create') return 'Pending';
  return e.lifecycle;
};

export const childrenOf = (id) => store.getAll().filter((e) => e.parentId === id);
export const ancestorsOf = (id) => {
  const out = [];
  let cur = findEntity(id);
  const seen = new Set();
  while (cur?.parentId && !seen.has(cur.parentId)) {
    seen.add(cur.parentId);
    cur = findEntity(cur.parentId);
    if (cur) out.push(cur);
  }
  return out;
};
// "GLOBEX GROUP" or "GROUP › PARENT": the parent chain, top first
export const parentPath = (e) => {
  if (!e?.parentId) return '';
  return [...ancestorsOf(e.id)].reverse().map((a) => a.shortName).join(' › ');
};
// A parent that is the entity itself, or one of its own descendants, would loop
export const wouldCycle = (id, parentId) => Boolean(parentId) && Boolean(id) && (parentId === id || ancestorsOf(parentId).some((a) => a.id === id));

export const hasRole = (e, role) => e.roles.includes(role);
export const activeEntities = () => store.getAll().filter((e) => e.status !== 'Rejected' && !(e.status === 'Pending approval' && e.pending?.type === 'create'));
export const withRole = (role) => activeEntities().filter((e) => hasRole(e, role));
export const isLastActiveProcessingOrg = (e) => hasRole(e, 'Processing Org') && e.lifecycle === 'Enabled' && withRole('Processing Org').filter((x) => x.lifecycle === 'Enabled' && x.id !== e.id).length === 0;

export const entitiesUsingType = (code) => store.getAll().filter((e) => e.typeCode === code);

// SSIs the entity inherits from its parents unless it has its own for the same currency and market
export function inheritedSsis(e) {
  const own = new Set(e.sections.ssis.map((s) => `${s.currency}|${s.market}`));
  const out = [];
  for (const parent of ancestorsOf(e.id)) {
    for (const s of parent.sections.ssis) {
      const key = `${s.currency}|${s.market}`;
      if (own.has(key)) continue;
      own.add(key);
      out.push({ ...s, id: `inh-${parent.id}-${s.id}`, inheritedFrom: parent.shortName });
    }
  }
  return out;
}

// Where an entity is referenced (shown when deleting is blocked)
export function referencesFor(e) {
  const all = store.getAll();
  const refs = [];
  const add = (label, count) => count > 0 && refs.push({ label, count });
  add('Trades', e.usage.trades);
  add('Trading books', e.usage.books);
  add('Child entities', childrenOf(e.id).length);
  add('SSIs', e.sections.ssis.length + all.reduce((n, x) => n + x.sections.ssis.filter((s) => s.correspondent === e.id).length, 0));
  add('Accounts', e.sections.accounts.length + all.reduce((n, x) => n + x.sections.accounts.filter((a) => a.custodian === e.id).length, 0));
  add('Agreements', e.sections.agreements.length + all.reduce((n, x) => n + x.sections.agreements.filter((a) => a.calcAgent === e.id).length, 0));
  add('Attributes', all.reduce((n, x) => n + x.sections.attributes.filter((a) => a.processingOrg === e.id).length, 0));
  add('Related-entity links', all.reduce((n, x) => n + (x.id === e.id ? 0 : x.sections.relations.filter((r) => r.relatedEntity === e.id).length), 0));
  return refs;
}

// A role can't be removed while something relies on it. Returns a sentence, or null.
export function roleInUse(e, role) {
  const all = store.getAll();
  const count = (fn) => all.reduce((n, x) => n + fn(x), 0);
  if (role === 'Processing Org' && e.usage.books > 0) return `it owns ${e.usage.books} trading books`;
  if (role === 'Agent') {
    const n = count((x) => x.sections.ssis.filter((s) => s.correspondent === e.id).length + x.sections.accounts.filter((a) => a.custodian === e.id).length);
    if (n) return `it is the correspondent or custodian on ${n} SSI / account record${n === 1 ? '' : 's'}`;
  }
  if (role === 'Calculation Agent') {
    const n = count((x) => x.sections.agreements.filter((a) => a.calcAgent === e.id).length);
    if (n) return `it is the calculation agent on ${n} legal agreement${n === 1 ? '' : 's'}`;
  }
  if (['Counterparty', 'Dealer', 'Borrower', 'Broker'].includes(role) && e.usage.trades > 0) return `${e.usage.trades.toLocaleString('en-US')} trades use it`;
  return null;
}

let seq = 0;
export const entitiesStore = {
  ...store,
  isShortNameTaken: (name, exceptId) => store.find((e) => e.id !== exceptId && e.shortName.trim().toLowerCase() === name.trim().toLowerCase()),
  submitCreate(data) {
    const created = store.submitCreate(data, {
      leId: String(200001 + ++seq * 13),
      enteredAt: new Date().toISOString(),
      enteredBy: ME_USER,
      ids: { coreBanking: '', custodian: '', legacy: '' },
      sections: emptySections(),
      usage: { trades: 0, books: 0 },
      personal: false,
      anonymized: false,
    });
    return created;
  },
  // Pull one legal entity from core banking: it arrives already live (no approval) and is logged as pulled.
  // Its contact details and identifiers land as a Default contact and Additional Information (marked as from
  // core banking). Pulling again refreshes those facts — roles, type and status stay as Egora has them.
  pull(customer) {
    const existing = store.find((e) => e.ids?.coreBanking === customer.id);
    const country = customer.countryOfResidence;
    const main = { shortName: customer.shortName, fullName: customer.fullName, countryOfResidence: country, calendar: calendarsForCountry(country)[0]?.code ?? '' };
    const facts = { ...customer, customerPhoneNo: customer.phone };
    const core = migrate(addMovedFacts(emptySections(), facts, { full: customer.fullName, country, individual: customer.kind === 'Individual', by: CURRENT_USER.name, at: new Date().toISOString(), source: 'core' }), country);
    if (existing) {
      const keep = (rows) => rows.filter((x) => x.source !== 'core');
      store.amend(existing.id, (r) => ({ ...r, ...main, sections: { ...r.sections, attributes: [...keep(r.sections.attributes), ...core.attributes], contact: [...keep(r.sections.contact), ...core.contact] } }), { action: 'Refreshed from core banking' });
      return { refreshed: true };
    }
    const today = todayIso();
    const lifecycle = customer.leStatus === 'Dormant' ? 'Disabled' : customer.leStatus === 'Pending KYC' ? 'Pending' : 'Enabled';
    store.insert(
      { ...main, typeCode: customer.typeCode, roles: ['Counterparty'], parentId: '', comment: '', lifecycle, activeFrom: today },
      { leId: String(200001 + ++seq * 13), enteredAt: new Date().toISOString(), enteredBy: ME_USER, ids: { coreBanking: customer.id, custodian: '', legacy: '' }, sections: { ...emptySections(), ...core }, usage: { trades: 0, books: 0 }, personal: customer.kind === 'Individual', anonymized: false },
      'Pulled from core banking'
    );
    return { refreshed: false };
  },
  // Changes to a sub-table (contacts, SSIs…) are logged straight away; SSI and account rows still need approval
  saveSection(id, key, rows, action, changes) {
    store.amend(id, (r) => ({ ...r, sections: { ...r.sections, [key]: rows } }), { action, changes });
  },
  saveIds(id, ids) {
    store.amend(id, (r) => ({ ...r, ids }), { action: 'Identifiers updated', changes: [{ field: 'Identifiers', from: 'previous', to: 'updated' }] });
  },
  anonymize(id) {
    const token = `ANON-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    store.amend(
      id,
      (r) => ({
        ...r,
        shortName: token,
        fullName: `Anonymised entity (${token})`,
        comment: '',
        anonymized: true,

        ids: { coreBanking: '', custodian: '', legacy: '' },
        sections: {
          ...r.sections,
          contact: r.sections.contact.map((c) => ({ ...c, firstName: 'REDACTED', lastName: 'REDACTED', title: '', email: 'redacted', phone: 'redacted', fax: '', telex: '', address: 'redacted', city: '', zip: '' })),
          attributes: r.sections.attributes.map((a) => ({ ...a, attributeValue: 'REDACTED' })),
          registration: r.sections.registration.map((g) => ({ ...g, lei: '', taxId: 'REDACTED', giin: '' })),
        },
      }),
      { action: 'Anonymized (GDPR) — personal data redacted, trade history kept under token', changes: [{ field: 'Short name', from: r0(id), to: token }] }
    );
  },
};
const r0 = (id) => store.get(id)?.shortName ?? '';

export { isLive };
export const currentUserName = CURRENT_USER.name;
