import { activeCountries, findCountry } from './countries.js';
import { activeCalendars, findCalendar } from './holidayCalendars.js';
import { activeTypes, findType } from './legalEntityTypes.js';
import { ROLES, activeEntities, findEntity, hasRole, inheritedSsis, withRole } from './legalEntities.js';
import { ISO_CURRENCIES } from './currencies.js';
import { ALL, attributeTypes, findAttributeType, formatById } from './additionalInfo.js';
import { PRODUCTS, STATIC_FILTERS } from './contacts.js';
import { BRANCHES, accountsStore } from './accounts.js';
import { domainByName } from './domains.js';
import { ACCOUNTING_BOOKS, LEDGER_BOOKS, activeBooks, findAccountingBook, findBook, findLedgerBook } from './tradingBooks.js';
import { findRole, liveRoles } from './systemRoles.js';
import { findUser, fullName, proxyCandidates, roleSummary } from './users.js';
import { isCounterparty } from '../config/dealProducts.js';
import {
  LIMIT_BOOK_GROUPS,
  LIMIT_BOOKS,
  LIMIT_COUNTERPARTIES,
  LIMIT_COUNTRIES,
  LIMIT_DEALERS,
  LIMIT_GROUPS,
  LIMIT_ISSUERS,
  LIMIT_TEAMS,
  LIMIT_TRADERS,
  MEMBER_KINDS,
  activeLimitTypes,
  amountText,
  findLimitType,
  groupMembers,
  isLiveLimit,
  kindMembers,
  limitStore,
  objectOf,
  refName,
  typeName,
} from './limits.js';

/*
 * Lookup definitions for reference fields. Each one says which records can be picked, how a picked
 * record reads in the field, and which columns / filters the pop-up shows. Records are chosen by id.
 *   items()  → records offered   get(id) → one record (even if no longer offered)   label(record) → field text
 *   filters  → [{ key, label, get(record) }] — dropdown options come from the offered records
 */

const entityColumns = [
  { key: 'shortName', header: 'Short name', render: (e) => <b>{e.shortName}</b> },
  { key: 'fullName', header: 'Full name' },
  { key: 'typeCode', header: 'Type' },
  { key: 'country', header: 'Country', render: (e) => e.countryOfResidence },
];
const entityFilters = [
  { key: 'type', label: 'Type', get: (e) => e.typeCode },
  { key: 'country', label: 'Country', get: (e) => e.countryOfResidence },
];
const entity = (title, items) => ({
  title,
  searchPlaceholder: 'Search short or full name…',
  items,
  get: findEntity,
  id: (e) => e.id,
  label: (e) => (e ? e.fullName || e.shortName : ''),
  searchText: (e) => `${e.shortName} ${e.fullName}`,
  columns: entityColumns,
  filters: entityFilters,
});

export const LOOKUPS = {
  entityType: {
    title: 'Select Legal Entity Type',
    searchPlaceholder: 'Search code or description…',
    items: activeTypes,
    get: findType,
    id: (t) => t.code,
    label: (t) => (t ? t.description || t.code : ''),
    searchText: (t) => `${t.code} ${t.description}`,
    columns: [
      { key: 'code', header: 'Code', render: (t) => <b>{t.code}</b> },
      { key: 'description', header: 'Description' },
      { key: 'category', header: 'Category' },
      { key: 'subCategory', header: 'Sub-category' },
    ],
    filters: [
      { key: 'category', label: 'Category', get: (t) => t.category },
      { key: 'subCategory', label: 'Sub-category', get: (t) => t.subCategory },
    ],
  },

  // anyone saved can be a parent; the form itself rejects loops
  parent: {
    ...entity('Select Parent', activeEntities),
  },
  entity: entity('Select Legal Entity', activeEntities),
  processingOrg: entity('Select Processing Organization', () => withRole('Processing Org')),
  calcAgent: entity('Select Calculation Agent', () => withRole('Calculation Agent')),
  agent: entity('Select Agent', () => withRole('Agent')),

  country: {
    title: 'Select Country',
    searchPlaceholder: 'Search ISO code or name…',
    items: activeCountries,
    flags: (c) => [c.iso2],
    get: (iso2) => findCountry(iso2),
    id: (c) => c.iso2,
    label: (c) => (c ? c.name : ''),
    searchText: (c) => `${c.iso2} ${c.name}`,
    columns: [
      { key: 'iso2', header: 'ISO', render: (c) => <b>{c.iso2}</b> },
      { key: 'name', header: 'Name' },
      { key: 'currency', header: 'Currency' },
    ],
    filters: [{ key: 'currency', label: 'Currency', get: (c) => c.currency }],
  },

  holiday: {
    title: 'Select Holiday Calendar',
    searchPlaceholder: 'Search code or name…',
    items: activeCalendars,
    flags: (c) => (c.currency ? [c.currency] : []),
    get: findCalendar,
    id: (c) => c.code,
    label: (c) => (c ? c.name : ''),
    searchText: (c) => `${c.code} ${c.name}`,
    columns: [
      { key: 'code', header: 'Code', render: (c) => <b>{c.code}</b> },
      { key: 'name', header: 'Name' },
      { key: 'currency', header: 'Currency' },
    ],
    filters: [{ key: 'currency', label: 'Currency', get: (c) => c.currency }],
  },

  // account types now live in Domain Data (domain "accountType")
  accountType: {
    title: 'Select Account Type',
    searchPlaceholder: 'Search account types…',
    items: () => (domainByName('accountType')?.values ?? []).filter((v) => v.status === 'Active').map((v) => ({ id: v.value, value: v.value, comment: v.comment })),
    get: (id) => (id ? { id, value: id } : undefined),
    id: (v) => v.id,
    label: (v) => (v ? v.value : ''),
    searchText: (v) => `${v.value} ${v.comment ?? ''}`,
    columns: [
      { key: 'value', header: 'Account type', render: (v) => <b>{v.value}</b> },
      { key: 'comment', header: 'Classification' },
    ],
  },

  // trading books
  bookOwner: {
    title: 'Select Legal Entity',
    note: 'Only Processing Org entities can own a trading book',
    searchPlaceholder: 'Search short or full name…',
    items: () => withRole('Processing Org').filter((e) => e.lifecycle === 'Enabled'),
    get: findEntity,
    id: (e) => e.id,
    label: (e) => (e ? e.fullName : ''),
    searchText: (e) => `${e.shortName} ${e.fullName}`,
    columns: [
      { key: 'shortName', header: 'Short name', render: (e) => <b>{e.shortName}</b> },
      { key: 'fullName', header: 'Full name' },
      { key: 'country', header: 'Country', render: (e) => e.countryOfResidence },
      { key: 'roles', header: 'Roles', render: (e) => e.roles.join(', ') },
    ],
  },
  accountingBook: {
    title: 'Select Book Type',
    note: 'Accounting classifications only. GAAP is an accounting framework rather than a measurement category — how it relates to the other three is to be confirmed.',
    searchPlaceholder: 'Search accounting classifications…',
    items: () => ACCOUNTING_BOOKS,
    get: findAccountingBook,
    id: (a) => a.id,
    label: (a) => (a ? a.name : ''),
    searchText: (a) => `${a.id} ${a.name} ${a.scheme}`,
    columns: [
      { key: 'name', header: 'Accounting classification', render: (a) => <b>{a.name}</b> },
      { key: 'scheme', header: 'Type' },
    ],
  },
  ledgerBook: {
    title: 'Select Accounting Book',
    note: 'Only Accounting Books already set up in Accounting can be linked.',
    searchPlaceholder: 'Search name, scheme or ledger…',
    items: () => LEDGER_BOOKS,
    get: findLedgerBook,
    id: (a) => a.id,
    label: (a) => (a ? a.name : ''),
    searchText: (a) => `${a.id} ${a.name} ${a.scheme} ${a.ledger}`,
    columns: [
      { key: 'name', header: 'Accounting Book', render: (a) => <b>{a.name}</b> },
      { key: 'scheme', header: 'Scheme' },
      { key: 'ledger', header: 'Ledger' },
      { key: 'currency', header: 'Ccy' },
    ],
  },
  currency: {
    title: 'Select Base Currency',
    searchPlaceholder: 'Search code or name…',
    items: () => ISO_CURRENCIES,
    flags: (c) => [c.code],
    describe: (c) => `${c.minor} decimal place${c.minor === 1 ? '' : 's'} · ISO ${c.numeric}`,
    get: (code) => ISO_CURRENCIES.find((c) => c.code === code),
    id: (c) => c.code,
    label: (c) => (c ? c.name : ''),
    searchText: (c) => `${c.code} ${c.name}`,
    columns: [
      { key: 'code', header: 'Code', render: (c) => <b>{c.code}</b> },
      { key: 'name', header: 'Name' },
      { key: 'minor', header: 'Decimals' },
    ],
  },
  holidays: {
    title: 'Select Holiday Calendars',
    searchPlaceholder: 'Search calendars…',
    items: activeCalendars,
    flags: (c) => (c.currency ? [c.currency] : []),
    get: findCalendar,
    id: (c) => c.code,
    label: (c) => (c ? c.name : ''),
    describe: (c) => `${c.currency || 'No currency'} · version ${c.version}`,
    searchText: (c) => `${c.code} ${c.name}`,
  },
  parentBook: {
    title: 'Select Parent Book',
    searchPlaceholder: 'Search book ID or name…',
    items: () => activeBooks(),
    get: findBook,
    id: (b) => b.id,
    label: (b) => (b ? b.name : ''),
    searchText: (b) => `${b.id} ${b.name}`,
    columns: [
      { key: 'id', header: 'Book ID', render: (b) => <b>{b.id}</b> },
      { key: 'name', header: 'Name' },
      { key: 'businessActivity', header: 'Business Activity' },
    ],
    filters: [{ key: 'activity', label: 'Business Activity', get: (b) => b.businessActivity }],
  },
  tradingBook: {
    title: 'Select Trading Book',
    note: 'Only Active books are listed',
    searchPlaceholder: 'Search book ID or name…',
    items: () => activeBooks(),
    get: findBook,
    id: (b) => b.id,
    label: (b) => (b ? b.name : ''),
    searchText: (b) => `${b.id} ${b.name}`,
    columns: [
      { key: 'id', header: 'Book ID', render: (b) => <b>{b.id}</b> },
      { key: 'name', header: 'Name' },
      { key: 'businessActivity', header: 'Business Activity' },
      { key: 'baseCurrency', header: 'Base Currency' },
    ],
    filters: [{ key: 'ccy', label: 'Base Currency', get: (b) => b.baseCurrency }],
  },
  // settlement instructions of any entity; narrow with filter(record) by entityId
  ssi: {
    title: 'Select a settlement instruction',
    searchPlaceholder: 'Search currency, market or bank…',
    items: () => activeEntities().flatMap((e) => [...e.sections.ssis.filter((s) => !s.approval), ...inheritedSsis(e)].map((s) => ({ ...s, entityId: e.id }))),
    get: (id) => activeEntities().flatMap((e) => [...e.sections.ssis, ...inheritedSsis(e)]).find((s) => s.id === id),
    id: (s) => s.id,
    label: (s) => (s ? `${s.currency} · ${s.market} — ${findEntity(s.correspondent)?.shortName ?? ''} ${s.accountNumber}` : ''),
    searchText: (s) => `${s.currency} ${s.market} ${findEntity(s.correspondent)?.shortName ?? ''} ${s.accountNumber}`,
    columns: [
      { key: 'currency', header: 'Currency', render: (s) => <b>{s.currency}</b> },
      { key: 'market', header: 'Market' },
      { key: 'bank', header: 'Correspondent', render: (s) => findEntity(s.correspondent)?.shortName ?? '—' },
      { key: 'routing', header: 'BIC / IBAN / ABA' },
      { key: 'accountNumber', header: 'Account' },
    ],
  },

  role: {
    title: 'Select Roles',
    searchPlaceholder: 'Search roles…',
    items: () => ROLES,
    get: (name) => ROLES.find((r) => r.name === name),
    id: (r) => r.name,
    label: (r) => (r ? r.name : ''),
    searchText: (r) => `${r.name} ${r.description}`,
    columns: [
      { key: 'name', header: 'Role', render: (r) => <b>{r.name}</b> },
      { key: 'description', header: 'Description' },
    ],
  },
};

/* ---------- Additional Information and Contact: pickers that also offer ALL ---------- */

const ALL_ROLE = { name: ALL, description: 'Applies to every role' };
const ALL_ORG = { id: ALL, shortName: ALL, fullName: 'All processing organizations', typeCode: '', country: '' };
const ALL_PRODUCT = { name: ALL };

Object.assign(LOOKUPS, {
  // another account (Parent, End of Year Closing Account); the form hides the account being edited
  account: {
    title: 'Select Account',
    searchPlaceholder: 'Search account ID, number or name…',
    items: () => accountsStore.getAll().filter((a) => a.status !== 'Rejected'),
    get: (id) => accountsStore.get(id),
    id: (a) => a.id,
    label: (a) => (a ? a.name : ''),
    searchText: (a) => `${a.accountId} ${a.number} ${a.name}`,
    columns: [
      { key: 'accountId', header: 'Account ID', render: (a) => <b>{a.accountId}</b> },
      { key: 'name', header: 'Account name' },
      { key: 'currency', header: 'Currency' },
      { key: 'accountType', header: 'Type' },
    ],
    filters: [{ key: 'ccy', label: 'Currency', get: (a) => a.currency }],
  },
  roleAll: {
    title: 'Select Role',
    note: 'ALL applies to every role. Otherwise only roles the legal entity holds are offered.',
    searchPlaceholder: 'Search roles…',
    items: () => [ALL_ROLE, ...ROLES],
    get: (name) => (name === ALL ? ALL_ROLE : ROLES.find((r) => r.name === name)),
    id: (r) => r.name,
    label: (r) => (r ? r.name : ''),
    searchText: (r) => `${r.name} ${r.description}`,
    columns: [
      { key: 'name', header: 'Role', render: (r) => <b>{r.name}</b> },
      { key: 'description', header: 'Description' },
    ],
  },
  processingOrgAll: {
    title: 'Select Processing Organization',
    note: 'ALL applies to every processing organization. Otherwise only entities with the Processing Org role are offered.',
    searchPlaceholder: 'Search short or full name…',
    items: () => [ALL_ORG, ...withRole('Processing Org')],
    get: (id) => (id === ALL ? ALL_ORG : findEntity(id)),
    id: (e) => e.id,
    label: (e) => (e ? (e.id === ALL ? ALL : e.fullName) : ''),
    searchText: (e) => `${e.shortName} ${e.fullName}`,
    columns: [
      { key: 'shortName', header: 'Short name', render: (e) => <b>{e.shortName}</b> },
      { key: 'fullName', header: 'Full name' },
      { key: 'country', header: 'Country' },
    ],
  },
  productAll: {
    title: 'Select Product',
    searchPlaceholder: 'Search products…',
    items: () => [ALL_PRODUCT, ...PRODUCTS],
    get: (name) => (name === ALL ? ALL_PRODUCT : PRODUCTS.find((p) => p.name === name)),
    id: (p) => p.name,
    label: (p) => (p ? p.name : ''),
    searchText: (p) => p.name,
    columns: [{ key: 'name', header: 'Product', render: (p) => <b>{p.name}</b> }],
  },
  attributeType: {
    title: 'Select Additional Information Type',
    searchPlaceholder: 'Search code or description…',
    items: () => attributeTypes(),
    get: findAttributeType,
    id: (t) => t.code,
    label: (t) => (t ? t.description || t.code : ''),
    searchText: (t) => `${t.code} ${t.description}`,
    columns: [
      { key: 'code', header: 'Type', render: (t) => <b>{t.code}</b> },
      { key: 'description', header: 'Description' },
      { key: 'format', header: 'Value format', render: (t) => formatById(t.format).label },
    ],
  },
  staticFilter: {
    title: 'Select Static Data Filter',
    searchPlaceholder: 'Search filters…',
    items: () => STATIC_FILTERS,
    get: (name) => STATIC_FILTERS.find((f) => f.name === name),
    id: (f) => f.name,
    label: (f) => (f ? f.name : ''),
    searchText: (f) => `${f.name} ${f.description}`,
    columns: [
      { key: 'name', header: 'Filter', render: (f) => <b>{f.name}</b> },
      { key: 'description', header: 'Description' },
    ],
  },
});

/* ---------- Administration ---------- */

Object.assign(LOOKUPS, {
  // saved roles that are in use (a role being approved can be picked; recycled ones can't)
  systemRole: {
    title: 'Select System Roles',
    searchPlaceholder: 'Search roles…',
    items: () => liveRoles().filter((r) => r.status !== 'Rejected' && !(r.status === 'Pending approval' && r.pending?.type === 'create')),
    get: findRole,
    id: (r) => r.id,
    label: (r) => (r ? r.name : ''),
    describe: (r) => r.comment,
    searchText: (r) => `${r.name} ${r.comment}`,
    columns: [
      { key: 'name', header: 'Role', render: (r) => <b>{r.name}</b> },
      { key: 'comment', header: 'Comment' },
    ],
  },
  branch: {
    title: 'Select Branch',
    searchPlaceholder: 'Search branches…',
    items: () => BRANCHES.map((name) => ({ name })),
    get: (name) => (BRANCHES.includes(name) ? { name } : undefined),
    id: (b) => b.name,
    label: (b) => (b ? b.name : ''),
    searchText: (b) => b.name,
    columns: [{ key: 'name', header: 'Branch', render: (b) => <b>{b.name}</b> }],
  },
  // saved, active users (Proxy User; Assign users to a role — narrowed with `filter`)
  user: {
    title: 'Select User',
    searchPlaceholder: 'Search name or username…',
    items: () => proxyCandidates(),
    get: findUser,
    id: (u) => u.id,
    label: (u) => (u ? fullName(u) || u.username : ''),
    describe: (u) => fullName(u),
    searchText: (u) => `${u.username} ${fullName(u)} ${u.email}`,
    columns: [
      { key: 'username', header: 'Username', render: (u) => <b>{u.username}</b> },
      { key: 'name', header: 'Full Name', render: (u) => fullName(u) },
      { key: 'roles', header: 'Roles', render: (u) => roleSummary(u.roleIds) },
    ],
  },
});

export { hasRole };

/* ---------- Operation › All Deals ---------- */

Object.assign(LOOKUPS, {
  // individuals, banks and corporate organizations that are Enabled (config/dealProducts.js)
  counterparty: {
    ...entity('Select Counterparty', () => activeEntities().filter(isCounterparty)),
    // code and full name (deal screen specifications)
    label: (e) => (e ? `${e.shortName}: ${e.fullName}` : ''),
  },
  // Cashflow › Charge / Settlement Account; the form narrows it with `filter` (currency and trading book owner)
  dealAccount: {
    title: 'Select Account',
    searchPlaceholder: 'Search account number or name…',
    items: () => accountsStore.getAll(),
    get: (id) => accountsStore.get(id),
    id: (a) => a.id,
    label: (a) => (a ? a.name : ''),
    searchText: (a) => `${a.number} ${a.name} ${a.accountId}`,
    columns: [
      { key: 'number', header: 'Account No.', render: (a) => <b>{a.number}</b> },
      { key: 'name', header: 'Account name' },
      { key: 'currency', header: 'Currency' },
      { key: 'accountType', header: 'Type' },
    ],
  },
});

/* ---------- Configuration › Limits: the reference fields of a limit (data/limits.js) ---------- */

// a code + name list ("CPTY_BANK_A · Bank A Plc")
const limitRef = (title, items, extra = {}) => ({
  title,
  searchPlaceholder: 'Search code or name…',
  items,
  get: (id) => items().find((x) => x.id === id),
  id: (x) => x.id,
  label: (x) => (x ? x.name : ''),
  searchText: (x) => `${x.id} ${x.name}`,
  columns: [
    { key: 'id', header: 'Code', render: (x) => <b>{x.id}</b> },
    { key: 'name', header: 'Name' },
    ...(extra.columns ?? []),
  ],
  filters: extra.filters ?? [],
});

// people (traders, dealers): their team, desk and where they sit
const PERSON_COLUMNS = [
  { key: 'team', header: 'Team', render: (p) => refName(p.team) || '—' },
  { key: 'location', header: 'Location' },
  { key: 'desk', header: 'Desk', render: (p) => refName(p.desk) || p.desk },
];
const PERSON_FILTERS = [
  { key: 'location', label: 'Location', get: (p) => p.location },
  { key: 'desk', label: 'Desk', get: (p) => p.desk },
];
const teamColumns = (kind) => [
  { key: 'desk', header: 'Desk', render: (t) => refName(t.desk) || t.desk },
  { key: 'members', header: 'Members', render: (t) => kindMembers(MEMBER_KINDS[kind], t.id).length },
];

Object.assign(LOOKUPS, {
  limitCounterparty: limitRef('Select Counterparty', () => LIMIT_COUNTERPARTIES, {
    columns: [
      { key: 'group', header: 'Group', render: (c) => c.group ?? '—' },
      { key: 'country', header: 'Country of risk' },
      { key: 'kind', header: 'Kind' },
    ],
    filters: [
      { key: 'country', label: 'Country', get: (c) => c.country },
      { key: 'kind', label: 'Kind', get: (c) => c.kind },
    ],
  }),
  limitGroup: limitRef('Select Counterparty Group', () => LIMIT_GROUPS, { columns: [{ key: 'members', header: 'Members', render: (g) => groupMembers(g.id).length }] }),
  limitCountry: limitRef('Select Country', () => LIMIT_COUNTRIES),
  limitIssuer: limitRef('Select Issuer', () => LIMIT_ISSUERS),
  limitDealer: limitRef('Select Dealer', () => LIMIT_DEALERS, { columns: PERSON_COLUMNS, filters: PERSON_FILTERS }),
  limitTrader: limitRef('Select Trader', () => LIMIT_TRADERS, { columns: PERSON_COLUMNS, filters: PERSON_FILTERS }),
  limitTraderTeam: limitRef('Select Trading Team', () => LIMIT_TEAMS.filter((t) => t.kind === 'trader'), { columns: teamColumns('trader') }),
  limitDealerTeam: limitRef('Select Dealing Team', () => LIMIT_TEAMS.filter((t) => t.kind === 'dealer'), { columns: teamColumns('dealer') }),
  limitBook: limitRef('Select Trading Book', () => LIMIT_BOOKS, { columns: [{ key: 'desk', header: 'Desk' }, { key: 'group', header: 'Book Group', render: (b) => refName(b.group) || '—' }] }),
  limitBookGroup: limitRef('Select Book Group', () => LIMIT_BOOK_GROUPS, { columns: [{ key: 'members', header: 'Books', render: (g) => kindMembers(MEMBER_KINDS.book, g.id).length }] }),
  // the limit types kept in Domain Data (domain "limitType")
  limitType: {
    title: 'Select Limit Type',
    searchPlaceholder: 'Search code or name…',
    items: activeLimitTypes,
    get: findLimitType,
    id: (t) => t.code,
    label: (t) => (t ? t.name : ''),
    searchText: (t) => `${t.code} ${t.name} ${t.object} ${t.measure}`,
    columns: [
      { key: 'code', header: 'Code', render: (t) => <b>{t.code}</b> },
      { key: 'name', header: 'Name' },
      { key: 'category', header: 'Category' },
      { key: 'group', header: 'Type', render: (t) => (t.isGroup === 'Yes' ? 'Group' : 'Single') },
      { key: 'object', header: 'Limit object' },
    ],
    filters: [{ key: 'category', label: 'Category', get: (t) => t.category }],
  },
  // a limit above this one in the hierarchy (the form narrows it to the right kind of limit)
  limitParent: {
    title: 'Select Parent Limit',
    searchPlaceholder: 'Search limit ID or object…',
    items: () => limitStore.getAll().filter(isLiveLimit),
    get: (id) => limitStore.get(id),
    id: (l) => l.id,
    label: (l) => (l ? l.name : ''),
    searchText: (l) => `${l.id} ${objectOf(l)} ${l.name}`,
    columns: [
      { key: 'id', header: 'Limit ID', render: (l) => <b>{l.id}</b> },
      { key: 'object', header: 'Object', render: objectOf },
      { key: 'type', header: 'Type', render: (l) => typeName(l.typeCode) },
      { key: 'amount', header: 'Limit', render: amountText },
    ],
    filters: [],
  },
});
