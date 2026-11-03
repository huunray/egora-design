/*
 * Mock core-banking legal entity / counterparty registry that "Pull Legal Entity" reads from (until the
 * real integration exists). This is a separate register from the retail customer master behind "Pull
 * Account" (data/coreBanking.js) — pulling a legal entity brings in a counterparty profile, not a
 * deposit-account customer, so it has its own ID scheme and its own set of identifying facts.
 */

const CITY_OF = { HO: 'Lagos', AB: 'Abuja', PH: 'Port Harcourt' };
const BRANCHES = ['Head Office - MWML', 'Lagos Island Branch', 'Abuja Branch', 'Port Harcourt Branch'];

// [short name, full name, kind, typeCode, branch key]
const SPEC = [
  ['FBNH', 'FBN Holdings Plc', 'Bank', 'BANK', 'HO'],
  ['DANGSUGAR', 'Dangote Sugar Refinery Plc', 'Corporate', 'CORP', 'HO'],
  ['SEPLAT', 'Seplat Energy Plc', 'Corporate', 'CORP', 'PH'],
  ['TRANSHOTEL', 'Transcorp Hotels Plc', 'Corporate', 'CORP', 'AB'],
  ['FCMB', 'First City Monument Bank Limited', 'Bank', 'BANK', 'HO'],
  ['UBN', 'Union Bank of Nigeria Plc', 'Bank', 'BANK', 'HO'],
  ['NESTLE-NG', 'Nestlé Nigeria Plc', 'Corporate', 'CORP', 'HO'],
  ['OKONKWO-C', 'Chukwuemeka Okonkwo', 'Individual', 'IND', 'PH'],
  ['ADEYEMI-B', 'Babatunde Adeyemi', 'Individual', 'IND', 'HO'],
  ['ALIYU-I', 'Ibrahim Aliyu', 'Individual', 'IND', 'AB'],
];

export const CORE_LEGAL_ENTITIES = SPEC.map(([shortName, fullName, kind, typeCode, branchKey], i) => {
  const corporate = kind !== 'Individual';
  const slug = fullName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/(^\.|\.$)/g, '');
  const branch = BRANCHES[i % BRANCHES.length];
  const city = CITY_OF[branchKey];
  return {
    id: `LEX${String(i + 1).padStart(5, '0')}`,
    shortName,
    fullName,
    kind,
    typeCode,
    leStatus: ['Active', 'Active', 'Active', 'Dormant', 'Pending KYC'][i % 5],
    swiftBic: corporate ? `${shortName.replace(/[^A-Z]/g, '').padEnd(4, 'X').slice(0, 4)}NGLAXXX` : '',
    title: corporate ? '' : ['Mr', 'Mrs', 'Chief'][i % 3],
    routingNumber: String(100000000 + i * 9123457).slice(0, 9),
    email: `${slug}@${corporate ? slug + '.com' : 'example.com'}`,
    branch,
    mailDeliveryBranch: branch,
    phone: `+234 ${String(800000000 + i * 1357924).slice(0, 10)}`,
    bvn: !corporate ? String(22300000000 + i * 86531119).slice(0, 11) : '',
    customerNumber: String(70000 + i * 211),
    city,
    taxIdNumber: `TX-${String(300000 + i * 743)}`,
    rcNumber: corporate ? `RC${String(500000 + i * 317)}` : '',
    nationality: !corporate ? 'NG' : '',
    countryOfResidence: 'NG',
    countryOfRisk: 'NG',
    industry: corporate ? ['Banking', 'Manufacturing', 'Energy', 'Hospitality', 'Banking', 'Banking', 'Consumer Goods'][i % 7] : 'Individual',
    correspondenceLanguage: 'English',
    address: `${i + 1} ${['Marina', 'Broad Street', 'Ahmadu Bello Way', 'Aba Road'][i % 4]}, ${city}`,
    cscsAccountNumber: String(80000000 + i * 5231),
  };
});

const norm = (v) => String(v ?? '').trim().toLowerCase();

// First legal entity matching a code, short/full name, SWIFT BIC, RC number or BVN
export function searchCoreLegalEntity(query) {
  const q = norm(query);
  if (!q) return null;
  return CORE_LEGAL_ENTITIES.find((e) => [e.id, e.shortName, e.fullName, e.swiftBic, e.rcNumber, e.bvn].some((v) => v && norm(v).includes(q))) ?? null;
}
