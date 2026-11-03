/*
 * Mock core-banking source that "Pull Account" reads from (until the real integration exists).
 * Each customer owns several accounts; an account whose number already exists in Egora shows as "already pulled".
 */
const acc = (number, name, accountType, currency, branch, extra = {}) => ({
  number,
  name,
  accountType,
  currency,
  branch,
  coreBankingNo: number,
  status: 'Active',
  multicurrency: false,
  defaultCharge: false,
  portfolioManaged: false,
  ...extra,
});

const HO = 'Head Office - MWML';
const LI = 'Lagos Island Branch';
const AB = 'Abuja Branch';
const PH = 'Port Harcourt Branch';

const BASE_CUSTOMERS = [
  { id: 'CUS0001001', name: 'ADEBAYO OLUWASEUN', legalEntity: 'MERISTEM', accounts: [acc('0000451001', 'ADEBAYO OLUWASEUN', 'Liability', 'NGN', HO, { defaultCharge: true }), acc('0000451002', 'ADEBAYO OLUWASEUN', 'Cash & Balances', 'USD', HO, { multicurrency: true }), acc('0000451003', 'ADEBAYO OLUWASEUN LOAN', 'Asset', 'NGN', HO, { status: 'Inactive' })] },
  { id: 'CUS0001002', name: 'CHIOMA NWANKWO', legalEntity: 'MERISTEM', accounts: [acc('0000452001', 'CHIOMA NWANKWO', 'Liability', 'NGN', LI, { defaultCharge: true }), acc('0000452002', 'CHIOMA NWANKWO SAVINGS', 'Liability', 'NGN', LI, { status: 'Inactive' })] },
  { id: 'CUS0001003', name: 'IBRAHIM SULEIMAN', legalEntity: 'EGORA', accounts: [acc('0000453001', 'IBRAHIM SULEIMAN', 'Cash & Balances', 'NGN', AB, { defaultCharge: true }), acc('0000453002', 'IBRAHIM SULEIMAN FX', 'Cash & Balances', 'GBP', AB, { multicurrency: true }), acc('0000453003', 'IBRAHIM SULEIMAN LOAN', 'Asset', 'NGN', AB), acc('0000453004', 'IBRAHIM SULEIMAN EQUITY', 'Equity', 'NGN', AB, { status: 'Inactive' })] },
  { id: 'CUS0001004', name: 'FOLASADE AKINTOLA', legalEntity: 'MERISTEM', accounts: [acc('0000454001', 'FOLASADE AKINTOLA', 'Liability', 'USD', HO, { portfolioManaged: true })] },
  { id: 'CUS0001005', name: 'EMEKA OKONKWO', legalEntity: 'EGORA', accounts: [acc('0000455001', 'EMEKA OKONKWO', 'Cash & Balances', 'NGN', PH, { defaultCharge: true }), acc('0000455002', 'EMEKA OKONKWO LOAN', 'Asset', 'NGN', PH)] },
  { id: 'CUS0001006', name: 'ZENITH NOMINEES LTD', legalEntity: 'MERISTEM', accounts: [acc('0000456001', 'ZENITH NOMINEES LTD', 'Settlement Account', 'NGN', HO, { defaultCharge: true, portfolioManaged: true }), acc('0000456002', 'ZENITH NOMINEES LTD', 'Settlement Account', 'USD', HO, { multicurrency: true }), acc('0000456003', 'ZENITH NOMINEES LTD INCOME', 'Income', 'NGN', HO)] },
  { id: 'CUS0001007', name: 'AMINA YUSUF', legalEntity: 'EGORA', accounts: [acc('0000457001', 'AMINA YUSUF', 'Liability', 'NGN', AB), acc('0000003200', 'AMINA YUSUF PRIME', 'Liability', 'NGN', AB)] },
  { id: 'CUS0001008', name: 'OLUWATOBI BALOGUN', legalEntity: 'MERISTEM', accounts: [acc('0000458001', 'OLUWATOBI BALOGUN', 'Cash & Balances', 'EUR', LI, { multicurrency: true }), acc('0000458002', 'OLUWATOBI BALOGUN', 'Due from Banks', 'NGN', LI)] },
  { id: 'CUS0001009', name: 'GRACE EZEKWESILI', legalEntity: 'EGORA', accounts: [acc('0000459001', 'GRACE EZEKWESILI', 'Liability', 'NGN', PH, { defaultCharge: true }), acc('0000459002', 'GRACE EZEKWESILI LOAN', 'Asset', 'USD', PH)] },
  { id: 'CUS0001010', name: 'KUNLE ADEWALE', legalEntity: 'MERISTEM', accounts: [acc('0000460001', 'KUNLE ADEWALE', 'Cash & Balances', 'NGN', HO, { defaultCharge: true }), acc('0000460002', 'KUNLE ADEWALE OBS', 'OBS Asset', 'NGN', HO)] },
];

const EXTRA_TYPES = ['Liability', 'Cash & Balances', 'Asset', 'Equity', 'Income', 'Due from Banks', 'Settlement Account', 'OBS Asset'];
const SUFFIX = { Liability: 'SAVINGS', 'Cash & Balances': 'CASH', Asset: 'LOAN', Equity: 'EQUITY', Income: 'INCOME', 'Due from Banks': 'NOSTRO', 'Settlement Account': 'SETTLEMENT', 'OBS Asset': 'OBS' };
const CCY = ['NGN', 'USD', 'GBP', 'EUR'];
const BRANCHES = [HO, LI, AB, PH];
const pad = (n, l) => String(n).padStart(l, '0');

// Core-banking customer master, enriched with the identification facts "Pull Legal Entity" reads
// (BVN, Tax ID, RC No., contact details…). The same customer master backs "Pull Account".
const CITY_FOR = { HO: 'Lagos', LI: 'Lagos', AB: 'Abuja', PH: 'Port Harcourt' };
const BRANCH_KEY = { [HO]: 'HO', [LI]: 'LI', [AB]: 'AB', [PH]: 'PH' };
const CORPORATE = new Set(['ZENITH NOMINEES LTD']);

function customerProfile(c, i) {
  const corporate = CORPORATE.has(c.name);
  const branch = c.accounts[0]?.branch ?? HO;
  const city = CITY_FOR[BRANCH_KEY[branch]] ?? 'Lagos';
  const slug = c.name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/(^\.|\.$)/g, '');
  return {
    kind: corporate ? 'Corporate' : 'Individual',
    leStatus: ['Active', 'Active', 'Active', 'Dormant', 'Pending KYC'][i % 5],
    title: corporate ? '' : ['Mr', 'Mrs', 'Miss', 'Mr', 'Mrs'][i % 5],
    swiftBic: corporate ? `${c.name.replace(/[^A-Z]/g, '').padEnd(4, 'X').slice(0, 4)}NGLAXXX` : '',
    routingNumber: String(100000000 + i * 8123457).slice(0, 9),
    email: `${slug}@${corporate ? slug + '.com' : 'example.com'}`,
    branch,
    mailDeliveryBranch: branch,
    phone: `+234 ${String(700000000 + i * 1234567).slice(0, 10)}`,
    bvn: corporate ? '' : String(22100000000 + i * 97531113).slice(0, 11),
    city,
    taxIdNumber: `TX-${String(200000 + i * 653)}`,
    rcNumber: corporate ? `RC${String(400000 + i * 211)}` : '',
    nationality: corporate ? '' : 'NG',
    countryOfResidence: 'NG',
    countryOfRisk: 'NG',
    industry: corporate ? 'Nominee Services' : 'Individual',
    correspondenceLanguage: 'English',
    address: `${i + 1} ${['Marina', 'Adeola Odeku', 'Broad Street', 'Ahmadu Bello Way', 'Aba Road'][i % 5]}, ${city}`,
    cscsAccountNumber: String(60000000 + i * 4111),
  };
}

// every customer has at least ten accounts (a few real-looking ones plus generated ones)
export const CORE_CUSTOMERS = BASE_CUSTOMERS.map((c, ci) => {
  const accounts = [...c.accounts];
  for (let k = 0; accounts.length < 10 + (ci % 3); k += 1) {
    const type = EXTRA_TYPES[(ci + k) % EXTRA_TYPES.length];
    accounts.push(acc(`00007${pad(ci, 2)}${pad(k, 3)}`, `${c.name} ${SUFFIX[type]} ${k + 1}`, type, CCY[(ci + k) % 4], BRANCHES[(ci + k) % 4], { status: (ci + k) % 4 === 3 ? 'Inactive' : 'Active' }));
  }
  return { ...c, accounts, ...customerProfile(c, ci) };
});

// A customer's accounts, optionally of one type — padded to ten so a search always gives plenty to choose from
export function customerAccounts(customer, accountType) {
  if (!accountType) return customer.accounts;
  const ci = CORE_CUSTOMERS.findIndex((c) => c.id === customer.id);
  const ti = EXTRA_TYPES.indexOf(accountType);
  const list = customer.accounts.filter((a) => a.accountType === accountType);
  for (let k = 0; list.length < 10; k += 1) {
    list.push(acc(`0009${ci}${pad(Math.max(ti, 0), 2)}${pad(k, 3)}`, `${customer.name} ${(SUFFIX[accountType] ?? accountType).toUpperCase()} ${k + 1}`, accountType, CCY[(ci + k) % 4], BRANCHES[(ci + k) % 4], { status: k % 4 === 3 ? 'Inactive' : 'Active' }));
  }
  return list;
}

const norm = (v) => String(v ?? '').trim().toLowerCase();

// First account (with its customer) matching a number, name, customer ID or customer name
export function searchCoreAccounts(query) {
  const q = norm(query);
  if (!q) return [];
  return CORE_CUSTOMERS.flatMap((c) => c.accounts.map((a) => ({ customer: c, account: a }))).filter(({ customer, account }) => [account.number, account.name, customer.id, customer.name].some((v) => norm(v).includes(q)));
}

// Look up one or several customer IDs (separated by commas, spaces or new lines); optionally only one account type
export function findCoreCustomers(text, accountType) {
  const tokens = [...new Set(String(text ?? '').split(/[\s,;]+/).map(norm).filter(Boolean))];
  const groups = [];
  const missing = [];
  tokens.forEach((t) => {
    const hits = CORE_CUSTOMERS.filter((c) => norm(c.id).includes(t));
    if (!hits.length) missing.push(t.toUpperCase());
    hits.forEach((c) => !groups.some((g) => g.customer.id === c.id) && groups.push({ customer: c, accounts: customerAccounts(c, accountType) }));
  });
  return { groups: groups.filter((g) => g.accounts.length), missing };
}

// Look up several account numbers at once (separated by commas, spaces or new lines) → { hits: [{ customer, account }], missing }
export function findCoreAccounts(text) {
  const tokens = [...new Set(String(text ?? '').split(/[\s,;]+/).map(norm).filter(Boolean))];
  const hits = [];
  const missing = [];
  tokens.forEach((t) => {
    const customer = CORE_CUSTOMERS.find((c) => c.accounts.some((a) => a.number === t));
    if (!customer) return missing.push(t);
    hits.push({ customer, account: customer.accounts.find((a) => a.number === t) });
  });
  return { hits, missing };
}

/* ---------- Pull Legal Entity: the customer master itself, not its accounts ---------- */

// First customer matching an ID, name or BVN
export function searchCoreCustomer(query) {
  const q = norm(query);
  if (!q) return null;
  return CORE_CUSTOMERS.find((c) => [c.id, c.name, c.bvn, c.rcNumber].some((v) => v && norm(v).includes(q))) ?? null;
}
