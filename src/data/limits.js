import { useMemo, useSyncExternalStore } from 'react';
import { Building2, Flag, Gauge, HandCoins, Landmark, Library, Network, Timer, TrendingDown, UserRound, Users } from 'lucide-react';
import { createApprovalStore } from './approvalStore.js';
import { domainById, useDomainState } from './domains.js';
import { CURRENT_USER } from './mockData.js';
import { limitPath } from '../config/limits.js';
import { formatDay, isoDay, todayIso } from '../utils/format.js';

/*
 * Configuration › Limits (EGORA-BRD-LIM-002): limits, their usage, the hierarchy, breach alerts and the approval
 * queue. Mock data until the limit engine's API exists (/api/v1/limits…).
 *   - Limit types come from Configuration › Limits › Limit Types (the `limitType` structured domain).
 *   - A limit is fields 1–17 (common) plus the Limit Details panel of its type (SCR-02A to SCR-02K), one form.
 *   - Every new limit and every change waits for a second user (createApprovalStore); approved changes go to
 *     Administration › Audits as "Limit". An approved change to a live limit makes a new version.
 *   - Usage (`used`) is sample data in the limit currency; the deals behind it are sample deals.
 */

/* ---------- reference data (read from Static Data in the real system) ---------- */

export const LIMIT_ENTITIES = [
  { id: 'LE_001', name: 'Meristem Securities Limited', ccy: 'NGN' },
  { id: 'LE_002', name: 'Meristem Wealth Management', ccy: 'NGN' },
];
export const LIMIT_OWNERS = [
  { id: 'RISK_01', name: 'Ngozi Okafor', role: 'Limit Officer' },
  { id: 'RISK_02', name: 'Tunde Bakare', role: 'Limit Officer' },
  { id: 'RISK_03', name: 'Adaeze Nwosu', role: 'Limit Officer' },
];
export const LIMIT_COUNTERPARTIES = [
  { id: 'CPTY_BANK_A', name: 'Bank A Plc', group: 'GRP_BANK_A', country: 'CTRY_NG', kind: 'Banks' },
  { id: 'CPTY_BANK_A_SEC', name: 'Bank A Securities Ltd', group: 'GRP_BANK_A', country: 'CTRY_NG', kind: 'Banks' },
  { id: 'CPTY_BANK_E', name: 'Bank E Plc', group: 'GRP_BANK_E', country: 'CTRY_NG', kind: 'Banks' },
  { id: 'CPTY_BANK_F', name: 'Bank F Plc', group: null, country: 'CTRY_NG', kind: 'Banks' },
  { id: 'CPTY_BANK_G', name: 'Bank G Plc', group: 'GRP_BANK_G', country: 'CTRY_NG', kind: 'Banks' },
  { id: 'CPTY_BANK_UK', name: 'Bank UK Ltd', group: null, country: 'CTRY_GB', kind: 'Banks' },
  { id: 'CPTY_BANK_LDN', name: 'London Clearing Bank', group: null, country: 'CTRY_GB', kind: 'Banks' },
  { id: 'CPTY_BANK_US', name: 'Bank US NA', group: null, country: 'CTRY_US', kind: 'Banks' },
  { id: 'CPTY_CORP_B', name: 'Corporate B Ltd', group: null, country: 'CTRY_NG', kind: 'Corporates' },
];
export const LIMIT_GROUPS = [
  { id: 'GRP_BANK_A', name: 'Bank A Group' },
  { id: 'GRP_BANK_E', name: 'Bank E Group' },
  { id: 'GRP_BANK_G', name: 'Bank G Group' },
];
export const LIMIT_COUNTRIES = [
  { id: 'CTRY_NG', name: 'Nigeria' },
  { id: 'CTRY_GB', name: 'United Kingdom' },
  { id: 'CTRY_US', name: 'United States' },
  { id: 'CTRY_ZA', name: 'South Africa' },
];
export const LIMIT_ISSUERS = [
  { id: 'ISS_CORP_C', name: 'Corporate C Plc' },
  { id: 'ISS_FGN', name: 'Federal Government of Nigeria' },
  { id: 'ISS_BANK_D', name: 'Bank D Plc' },
];
export const LIMIT_DESKS = [
  { id: 'DESK_MM', name: 'Money Market' },
  { id: 'DESK_FX', name: 'FX' },
  { id: 'DESK_FI', name: 'Fixed Income' },
];
// the teams people sit in: trading teams hold traders, dealing teams hold dealers (a Trader / Dealer group limit)
export const LIMIT_TEAMS = [
  { id: 'TEAM_FX_TRADING', name: 'FX trading team', kind: 'trader', desk: 'DESK_FX' },
  { id: 'TEAM_FI_TRADING', name: 'Fixed income trading team', kind: 'trader', desk: 'DESK_FI' },
  { id: 'TEAM_MM_DEALING', name: 'Money market dealing team', kind: 'dealer', desk: 'DESK_MM' },
  { id: 'TEAM_FX_DEALING', name: 'FX dealing team', kind: 'dealer', desk: 'DESK_FX' },
];
export const LIMIT_TRADERS = [
  { id: 'TRADER_01', name: 'Kemi Adeyemi', team: 'TEAM_FX_TRADING', desk: 'DESK_FX', location: 'Lagos' },
  { id: 'TRADER_02', name: 'Daniel Mensah', team: 'TEAM_FX_TRADING', desk: 'DESK_FX', location: 'London' },
  { id: 'TRADER_03', name: 'Aisha Bello', team: 'TEAM_FX_TRADING', desk: 'DESK_FX', location: 'Abuja' },
  { id: 'TRADER_04', name: 'Oluwaseun Ojo', team: 'TEAM_FI_TRADING', desk: 'DESK_FI', location: 'Lagos' },
  { id: 'TRADER_05', name: 'Sarah Johnson', team: 'TEAM_FI_TRADING', desk: 'DESK_FI', location: 'Johannesburg' },
];
export const LIMIT_DEALERS = [
  { id: 'DEALER_01', name: 'Chinedu Okafor', desk: 'DESK_MM', team: 'TEAM_MM_DEALING', location: 'Lagos' },
  { id: 'DEALER_02', name: 'Femi Adewale', desk: 'DESK_FX', team: 'TEAM_FX_DEALING', location: 'Lagos' },
  { id: 'DEALER_03', name: 'Grace Williams', desk: 'DESK_FI', team: 'TEAM_FX_DEALING', location: 'London' },
  { id: 'DEALER_04', name: 'Ibrahim Musa', desk: 'DESK_MM', team: 'TEAM_MM_DEALING', location: 'Abuja' },
  { id: 'DEALER_05', name: 'Tolu Bankole', desk: 'DESK_MM', team: 'TEAM_MM_DEALING', location: 'Port Harcourt' },
];
export const LIMIT_BOOK_GROUPS = [
  { id: 'BKG_TRADING', name: 'Trading books' },
  { id: 'BKG_BANKING', name: 'Banking books' },
];
export const LIMIT_BOOKS = [
  { id: 'TB_FX_TRADING', name: 'FX trading book', desk: 'DESK_FX', group: 'BKG_TRADING' },
  { id: 'TB_MM_BOOK', name: 'Money market book', desk: 'DESK_MM', group: 'BKG_BANKING' },
  { id: 'TB_FI_TRADING', name: 'Fixed income trading book', desk: 'DESK_FI', group: 'BKG_TRADING' },
  { id: 'TB_FX_SWAPS', name: 'FX swaps book', desk: 'DESK_FX', group: 'BKG_TRADING' },
  { id: 'TB_LIQUIDITY', name: 'Liquidity book', desk: 'DESK_MM', group: 'BKG_BANKING' },
];
export const PRODUCT_TYPES = ['MM Placement', 'MM Taking', 'FX Spot', 'FX Forward', 'FX Swap', 'Commercial Paper', 'Bonds', 'Treasury Bills', 'Repo'];
const SECURITY_TYPES = ['Commercial Paper', 'Bonds', 'Treasury Bills'];
const SUB_PRODUCTS = ['Call', 'Fixed term', 'Rollover', 'Discounted', 'Interest bearing'];
export const LIMIT_CURRENCIES = ['NGN', 'USD', 'EUR', 'GBP'];
// conversion at the bank policy rate type (bank mid rate), illustrative
export const FX_TO_NGN = { NGN: 1, USD: 1500, EUR: 1650, GBP: 1900 };
export const CAPITAL_BASE = { ccy: 'NGN', amount: 600e9, approvedOn: '2026-09-30' };
export const NOP_METHOD = 'Net aggregate';
// bank policy defaults (BRD §6.1): one approved set per legal entity
export const BANK_POLICY = { version: 'POL-LIM-LE_001 v2', approvedOn: '2026-10-15', refreshMinutes: 5, staleMinutes: 10, escalateAfter: 30, escalateTo: 'Head of Risk', approver: 'Risk Officer' };
export const ON_EXPIRY = ['Block new deals', 'Suspend'];
export const CONTROLS = ['Soft limit', 'Hard limit'];
export const LIMIT_STATUS_FILTER = ['Active', 'Pending approval', 'Suspended', 'Expired', 'Closed', 'Rejected'];

const byId = (list) => (id) => list.find((x) => x.id === id) ?? null;
export const cptyOf = byId(LIMIT_COUNTERPARTIES);
export const dealerOf = byId(LIMIT_DEALERS);
export const bookOf = byId(LIMIT_BOOKS);
export const entityOf = byId(LIMIT_ENTITIES);
export const ownerOf = byId(LIMIT_OWNERS);
export const traderOf = byId(LIMIT_TRADERS);
const REF_LISTS = [LIMIT_COUNTERPARTIES, LIMIT_GROUPS, LIMIT_COUNTRIES, LIMIT_ISSUERS, LIMIT_DESKS, LIMIT_DEALERS, LIMIT_BOOKS, LIMIT_ENTITIES, LIMIT_OWNERS, LIMIT_TEAMS, LIMIT_TRADERS, LIMIT_BOOK_GROUPS];
// the readable name behind a reference code (CPTY_BANK_A → Bank A Plc)
export const refName = (id) => REF_LISTS.reduce((hit, list) => hit ?? list.find((x) => x.id === id)?.name, null) ?? '';
export const ownerText = (id) => ownerOf(id)?.name || id || '—';
// the only parent a counterparty limit can have (LMT-003): the live group limit of the counterparty's own group, same
// entity. null when the counterparty has no group, or its group has no limit yet (then Parent Limit stays empty).
export function groupLimitFor(counterparty, entity, all = limitStore.getAll()) {
  const group = cptyOf(counterparty)?.group;
  if (!group) return null;
  return all.find((r) => isLiveLimit(r) && r.group === group && (!entity || r.entity === entity) && panelKeyOf(findLimitType(r.typeCode)) === 'group') ?? null;
}
export const groupMembers = (groupId) => LIMIT_COUNTERPARTIES.filter((c) => c.group === groupId).map((c) => c.id);

/* ---------- group limits: what their members are ----------
 * Each group panel names a member kind. `groupKey` is the panel field holding the group (counterparty group, team,
 * book group); picking it brings that group's members in. `inGroup` = members can only come from that group;
 * `allocation` = each member takes an optional share of the limit (every group type). People keep a
 * location in the data, but the form and view no longer show it. */
export const MEMBER_KINDS = {
  counterparty: { groupKey: 'group', lookup: 'limitCounterparty', label: 'Counterparty', noun: 'counterparty', list: LIMIT_COUNTERPARTIES, inGroup: false, allocation: true },
  trader: { groupKey: 'team', lookup: 'limitTrader', label: 'Trader', noun: 'trader', list: LIMIT_TRADERS, inGroup: true, allocation: true },
  dealer: { groupKey: 'team', lookup: 'limitDealer', label: 'Dealer', noun: 'dealer', list: LIMIT_DEALERS, inGroup: true, allocation: true },
  book: { groupKey: 'bookGroup', lookup: 'limitBook', label: 'Trading Book', noun: 'trading book', list: LIMIT_BOOKS, inGroup: true, allocation: true },
};
const groupField = (kind) => (kind.groupKey === 'team' ? 'team' : 'group');
export const memberKindOf = (panelKey) => MEMBER_KINDS[PANELS[panelKey]?.members] ?? null;
// the ids in one group: counterparties by their group, people by their team, books by their book group
export const kindMembers = (kind, groupId) => (kind && groupId ? kind.list.filter((x) => x[groupField(kind)] === groupId).map((x) => x.id) : []);
export const locationOf = (id) => (traderOf(id) ?? dealerOf(id))?.location ?? '';
// a group limit's members: a flat list of { id, ref, amount, parent } read as a tree (parent = another member's id)
let memberSeq = 0;
export const newMemberId = () => `m${Date.now().toString(36)}${++memberSeq}`;
export const defaultMembers = (kind, groupId) => kindMembers(kind, groupId).map((ref) => ({ id: newMemberId(), ref, amount: '', parent: null }));
export const membersOf = (r) => (Array.isArray(r?.members) ? r.members : []);

/* ---------- numbers ---------- */

const num = (v) => (v === '' || v == null ? NaN : Number(String(v).replace(/,/g, '')));
const toNum = (v) => (Number.isNaN(num(v)) ? 0 : num(v));
export const fmtMoney = (ccy, v) => `${ccy} ${toNum(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// "40,000.00" — amounts in millions, as on the BRD's grids
export const fmtM = (v) => (v == null || Number.isNaN(Number(v)) ? '—' : (Number(v) / 1e6).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const fmtPct = (v) => (v == null || Number.isNaN(Number(v)) ? '—' : `${Number(v).toFixed(2)}%`);
export const toNgn = (amount, ccy) => toNum(amount) * (FX_TO_NGN[ccy] ?? 1);
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
const addYears = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setFullYear(d.getFullYear() + n);
  d.setDate(d.getDate() - 1);
  return isoDay(d);
};
export const daysUntil = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${todayIso()}T00:00:00`)) / 864e5);

/* ---------- limit types (Configuration › Limits › Limit Types; the limitType domain) ---------- */

export const allLimitTypes = () => (domainById('limitType')?.values ?? []).filter((v) => v.fields).map((v) => ({ ...v.fields, status: v.status }));
export const findLimitType = (code) => allLimitTypes().find((t) => t.code === code) ?? null;
export const activeLimitTypes = () => allLimitTypes().filter((t) => t.status === 'Active');
export function useLimitTypes() {
  const { domains } = useDomainState();
  return useMemo(() => allLimitTypes(), [domains]); // eslint-disable-line react-hooks/exhaustive-deps
}
export const typeName = (code) => findLimitType(code)?.name ?? code;

/* ---------- the Limit Details panels (SCR-02A to SCR-02K): which fields a type shows ----------
 * field: { key, label, type, required?, options?(), lookup?, when?(form), requiredWhen?(form), value?(form) for read-only }
 * types: lookup | select | multi | money | days | pct | check | radio | read (filled by Egora, never typed: FR-LM-15)
 */
const f = (key, label, type, extra = {}) => ({ key, label, type, ...extra });
const CURRENCY = f('currency', 'Limit Currency', 'select', { required: true, options: () => LIMIT_CURRENCIES });
const AMOUNT = (label = 'Limit Amount') => f('amount', label, 'money', { required: true, positive: true });
const CPTY = (extra) => f('counterparty', 'Counterparty', 'lookup', { lookup: 'limitCounterparty', required: true, ...extra });
const deskOptions = () => LIMIT_DESKS.map((d) => ({ value: d.id, label: `${d.id} · ${d.name}` }));
const capitalPct = (pct) => (Number.isNaN(num(pct)) ? '—' : fmtMoney(CAPITAL_BASE.ccy, (CAPITAL_BASE.amount * num(pct)) / 100));

export const PANELS = {
  counterparty: {
    code: 'SCR-02A',
    label: 'Counterparty limit',
    icon: Building2,
    object: (x) => x.counterparty,
    fields: [
      CPTY(),
      f('parentLimit', 'Parent Limit', 'lookup', { lookup: 'limitParent', requiredWhen: (x) => Boolean(groupLimitFor(x.counterparty, x.entity)), parentPanel: 'group' }),
      CURRENCY,
      AMOUNT(),
      f('maxTenor', 'Max Tenor (days)', 'days'),
      f('productScope', 'Product Scope', 'multi', { required: true, options: () => PRODUCT_TYPES }),
    ],
    sample: { counterparty: 'CPTY_BANK_F', parentLimit: '', currency: 'NGN', amount: '20000000000', maxTenor: '365', productScope: ['MM Placement', 'FX Spot', 'FX Forward'] },
  },
  group: {
    code: 'SCR-02B',
    label: 'Counterparty group limit',
    icon: Users,
    members: 'counterparty',
    object: (x) => x.group,
    fields: [
      f('group', 'Counterparty Group', 'lookup', { lookup: 'limitGroup', required: true }),
      f('parentLimit', 'Parent Limit', 'lookup', { lookup: 'limitParent', parentPanel: 'country' }),
      CURRENCY,
      AMOUNT(),
      f('productScope', 'Product Scope', 'multi', { required: true, options: () => ['All Product Types', ...PRODUCT_TYPES] }),
      // edited in its own Group Members block under the details
      f('members', 'Group Members', 'members'),
    ],
    sample: { group: 'GRP_BANK_G', parentLimit: '', currency: 'NGN', amount: '25000000000', productScope: ['All Product Types'], members: [] },
  },
  // the other group types: members are people of one team (with where they sit) or the books of one book group
  traderGroup: {
    code: 'SCR-02B',
    label: 'Trader group limit',
    icon: Users,
    members: 'trader',
    object: (x) => x.team,
    fields: [
      f('team', 'Team', 'lookup', { lookup: 'limitTraderTeam', required: true }),
      CURRENCY,
      AMOUNT(),
      f('productScope', 'Product Scope', 'multi', { required: true, options: () => ['All Product Types', ...PRODUCT_TYPES] }),
      f('members', 'Group Members', 'members'),
    ],
    sample: { team: 'TEAM_FX_TRADING', currency: 'NGN', amount: '40000000000', productScope: ['FX Spot', 'FX Forward', 'FX Swap'], members: [] },
  },
  dealerGroup: {
    code: 'SCR-02B',
    label: 'Dealer group limit',
    icon: Users,
    members: 'dealer',
    object: (x) => x.team,
    fields: [
      f('team', 'Team', 'lookup', { lookup: 'limitDealerTeam', required: true }),
      CURRENCY,
      AMOUNT('Max Per Deal'),
      f('maxPerDay', 'Max Per Day', 'money', { positive: true }),
      f('productScope', 'Product Scope', 'multi', { required: true, options: () => ['All Product Types', ...PRODUCT_TYPES] }),
      f('members', 'Group Members', 'members'),
    ],
    sample: { team: 'TEAM_MM_DEALING', currency: 'NGN', amount: '8000000000', maxPerDay: '25000000000', productScope: ['MM Placement', 'MM Taking'], members: [] },
  },
  bookGroup: {
    code: 'SCR-02B',
    label: 'Trading book group limit',
    icon: Library,
    members: 'book',
    object: (x) => x.bookGroup,
    fields: [
      f('bookGroup', 'Book Group', 'lookup', { lookup: 'limitBookGroup', required: true }),
      f('measuredOn', 'Measured On', 'select', { required: true, options: () => ['Market value of positions', 'Notional of positions'] }),
      CURRENCY,
      AMOUNT(),
      f('members', 'Group Members', 'members'),
    ],
    sample: { bookGroup: 'BKG_TRADING', measuredOn: 'Market value of positions', currency: 'NGN', amount: '200000000000', members: [] },
  },
  settlement: {
    code: 'SCR-02C',
    label: 'Settlement limit',
    icon: HandCoins,
    object: (x) => x.counterparty,
    fields: [
      CPTY(),
      CURRENCY,
      AMOUNT('Daily Payment Amount'),
      f('paymentCurrencies', 'Payment Currencies', 'multi', { required: true, options: () => LIMIT_CURRENCIES }),
      f('countedOn', 'Counted On', 'read', { value: () => 'Each value date separately' }),
      f('releasedWhen', 'Released When', 'select', { required: true, options: () => ['Payment sent', 'Payment confirmed', 'Counter-payment received'] }),
    ],
    sample: { counterparty: 'CPTY_BANK_E', currency: 'NGN', amount: '10000000000', paymentCurrencies: ['NGN', 'USD'], releasedWhen: 'Payment confirmed' },
  },
  country: {
    code: 'SCR-02D',
    label: 'Country limit',
    icon: Flag,
    object: (x) => x.country,
    fields: [
      f('country', 'Country', 'lookup', { lookup: 'limitCountry', required: true }),
      f('kinds', 'Kinds Covered', 'select', { required: true, options: () => ['Banks', 'Corporates', 'All'] }),
      CURRENCY,
      AMOUNT(),
      f('covered', 'Counterparties Covered', 'read', {
        value: (x) => `${LIMIT_COUNTERPARTIES.filter((c) => c.country === x.country && (x.kinds === 'All' || !x.kinds || c.kind === x.kinds)).length} active`,
      }),
    ],
    sample: { country: 'CTRY_US', kinds: 'Banks', currency: 'USD', amount: '150000000' },
  },
  issuer: {
    code: 'SCR-02E',
    label: 'Issuer limit',
    icon: Landmark,
    object: (x) => x.issuer,
    fields: [
      f('issuer', 'Issuer', 'lookup', { lookup: 'limitIssuer', required: true }),
      f('productTypes', 'Product Types', 'multi', { required: true, options: () => SECURITY_TYPES }),
      f('measuredOn', 'Measured On', 'select', { required: true, options: () => ['Face value held', 'Market value held'] }),
      CURRENCY,
      AMOUNT(),
      f('includePending', 'Include pending purchases', 'check'),
    ],
    sample: { issuer: 'ISS_FGN', productTypes: ['Bonds', 'Treasury Bills'], measuredOn: 'Face value held', currency: 'NGN', amount: '50000000000', includePending: true },
  },
  dealer: {
    code: 'SCR-02F',
    label: 'Dealer limit',
    icon: UserRound,
    object: (x) => x.dealer,
    fields: [
      f('dealer', 'Dealer', 'lookup', { lookup: 'limitDealer', required: true }),
      f('dealerDesk', 'Desk', 'read', { value: (x) => dealerOf(x.dealer)?.desk ?? '—' }),
      f('productType', 'Product Type', 'select', { required: true, options: () => PRODUCT_TYPES }),
      CURRENCY,
      AMOUNT('Max Per Deal'),
      f('maxPerDay', 'Max Per Day', 'money', { positive: true }),
      f('maxTenor', 'Max Tenor (days)', 'days'),
    ],
    sample: { dealer: 'DEALER_02', productType: 'FX Spot', currency: 'NGN', amount: '5000000000', maxPerDay: '15000000000', maxTenor: '180' },
  },
  product: {
    code: 'SCR-02G',
    label: 'Product limit',
    icon: Gauge,
    object: (x) => (x.desk && x.productType ? `${x.desk} ${x.productType}` : ''),
    fields: [
      f('desk', 'Desk', 'select', { required: true, options: deskOptions }),
      f('productType', 'Product Type', 'select', { required: true, options: () => PRODUCT_TYPES }),
      f('subProducts', 'Sub Product Types', 'multi', { options: () => SUB_PRODUCTS, empty: 'All' }),
      f('measuredOn', 'Measured On', 'select', { required: true, options: () => ['Outstanding notional', 'Amount dealt today'] }),
      CURRENCY,
      AMOUNT(),
      f('bookScope', 'Book Scope', 'multi', { options: () => LIMIT_BOOKS.map((b) => b.id), empty: 'All books' }),
    ],
    sample: { desk: 'DESK_FX', productType: 'FX Forward', subProducts: [], measuredOn: 'Outstanding notional', currency: 'NGN', amount: '80000000000', bookScope: [] },
  },
  tradingBook: {
    code: 'SCR-02H',
    label: 'Trading book limit',
    icon: Library,
    object: (x) => x.tradingBook,
    fields: [
      f('tradingBook', 'Trading Book', 'lookup', { lookup: 'limitBook', required: true }),
      f('bookDesk', 'Desk', 'read', { value: (x) => bookOf(x.tradingBook)?.desk ?? '—' }),
      f('measuredOn', 'Measured On', 'select', { required: true, options: () => ['Market value of positions', 'Notional of positions'] }),
      CURRENCY,
      AMOUNT(),
      f('productScope', 'Product Scope', 'multi', { options: () => PRODUCT_TYPES, empty: 'All products in the book' }),
    ],
    sample: { tradingBook: 'TB_MM_BOOK', measuredOn: 'Market value of positions', currency: 'NGN', amount: '120000000000', productScope: [] },
  },
  tenor: {
    code: 'SCR-02I',
    label: 'Tenor limit',
    icon: Timer,
    object: (x) => (x.appliesTo === 'Product Type' ? x.productType : x.counterparty),
    fields: [
      f('appliesTo', 'Applies To', 'radio', { required: true, options: () => ['Counterparty', 'Product Type'] }),
      CPTY({ when: (x) => x.appliesTo !== 'Product Type' }),
      f('productType', 'Product Type', 'select', { required: true, options: () => PRODUCT_TYPES, when: (x) => x.appliesTo === 'Product Type' }),
      f('maxTenor', 'Max Tenor (days)', 'days', { required: true, max: 18250 }),
      f('tenorMeasuredAs', 'Tenor Measured As', 'select', { required: true, options: () => ['Trade date to maturity', 'Value date to maturity'] }),
      f('productScope', 'Product Scope', 'multi', { required: true, options: () => PRODUCT_TYPES }),
    ],
    sample: { appliesTo: 'Counterparty', counterparty: 'CPTY_BANK_E', productType: '', maxTenor: '730', tenorMeasuredAs: 'Value date to maturity', productScope: ['MM Placement', 'FX Forward'] },
  },
  nop: {
    code: 'SCR-02J',
    label: 'NOP limit',
    icon: Network,
    object: (x) => x.entity,
    fields: [
      f('nopEntity', 'Legal Entity', 'read', { value: (x) => x.entity || '—' }),
      f('nopMethod', 'NOP Method', 'read', { value: () => `${NOP_METHOD} (bank policy)` }),
      f('capitalBase', 'Capital Base', 'read', { value: () => fmtMoney(CAPITAL_BASE.ccy, CAPITAL_BASE.amount) }),
      f('longPct', 'Long %', 'pct', { required: true }),
      f('shortPct', 'Short %', 'pct', { required: true }),
      f('longAmount', 'Long Amount', 'read', { value: (x) => capitalPct(x.longPct) }),
      f('shortAmount', 'Short Amount', 'read', { value: (x) => capitalPct(x.shortPct) }),
      f('currenciesCovered', 'Currencies Covered', 'multi', { required: true, options: () => ['All foreign currencies', 'USD', 'EUR', 'GBP'] }),
    ],
    sample: { entity: 'LE_002', longPct: '0.00', shortPct: '20.00', currenciesCovered: ['All foreign currencies'] },
  },
  stoploss: {
    code: 'SCR-02K',
    label: 'Stop-loss limit',
    icon: TrendingDown,
    object: (x) => (x.appliesTo === 'Dealer' ? x.dealer : x.appliesTo === 'Trading book' ? x.tradingBook : x.desk),
    fields: [
      f('appliesTo', 'Applies To', 'radio', { required: true, options: () => ['Desk', 'Dealer', 'Trading book'] }),
      f('desk', 'Desk', 'select', { required: true, options: deskOptions, when: (x) => !x.appliesTo || x.appliesTo === 'Desk' }),
      f('dealer', 'Dealer', 'lookup', { lookup: 'limitDealer', required: true, when: (x) => x.appliesTo === 'Dealer' }),
      f('tradingBook', 'Trading Book', 'lookup', { lookup: 'limitBook', required: true, when: (x) => x.appliesTo === 'Trading book' }),
      f('period', 'Period', 'select', { required: true, options: () => ['Daily', 'Month-to-date', 'Year-to-date'] }),
      CURRENCY,
      AMOUNT('Loss Amount'),
      f('lossesCounted', 'Losses Counted', 'read', { value: () => 'Realised and unrealised' }),
      f('periodResets', 'Period Resets', 'read', { value: () => 'Start of the period, entity time' }),
    ],
    sample: { appliesTo: 'Desk', desk: 'DESK_MM', dealer: '', tradingBook: '', period: 'Daily', currency: 'NGN', amount: '300000000' },
  },
};

// which panel a type shows: by its measure first, then by what it attaches to
export function panelKeyOf(type) {
  if (!type) return null;
  // a group type: what it groups picks the members (people of a team, books, or counterparties)
  if (type.isGroup === 'Yes') return { 'Trader group': 'traderGroup', 'Dealer group': 'dealerGroup', Dealer: 'dealerGroup', 'Trading book group': 'bookGroup', 'Trading book': 'bookGroup' }[type.object] ?? 'group';
  const { measure, object } = type;
  if (measure === 'Tenor (days)') return 'tenor';
  if (measure === 'NOP amount' || object === 'Legal entity') return 'nop';
  if (measure === 'P&L loss') return 'stoploss';
  if (measure === 'Payments per value date') return 'settlement';
  return { 'Counterparty group': 'group', Country: 'country', Issuer: 'issuer', Dealer: 'dealer', Desk: 'product', 'Desk and Product Type': 'product', 'Trading book': 'tradingBook' }[object] ?? 'counterparty';
}
export const panelOf = (r) => PANELS[panelKeyOf(findLimitType(r.typeCode))] ?? null;
export const panelFields = (panel, form) => (panel?.fields ?? []).filter((x) => !x.when || x.when(form));
const ALL_PANEL_KEYS = [...new Set(Object.values(PANELS).flatMap((p) => p.fields.filter((x) => x.type !== 'read').map((x) => x.key)))];

/* ---------- reading a limit ---------- */

export const objectOf = (r) => panelOf(r)?.object(r) ?? '';
export const isTenor = (r) => panelKeyOf(findLimitType(r.typeCode)) === 'tenor';
// the limit currency (NOP is measured in the entity's own currency)
export const ccyOf = (r) => (panelKeyOf(findLimitType(r.typeCode)) === 'nop' ? CAPITAL_BASE.ccy : r.currency || 'NGN');
// the 100% line usage is compared with: none for a tenor limit, the short limit for NOP, the daily total for a dealer
export function lineOf(r) {
  const key = panelKeyOf(findLimitType(r.typeCode));
  if (key === 'tenor') return null;
  if (key === 'nop') return (CAPITAL_BASE.amount * toNum(r.shortPct)) / 100;
  if ((key === 'dealer' || key === 'dealerGroup') && toNum(r.maxPerDay) > 0) return toNum(r.maxPerDay);
  return toNum(r.amount);
}
export const amountText = (r) => (isTenor(r) ? `${toNum(r.maxTenor).toLocaleString('en-US')} days` : fmtMoney(ccyOf(r), lineOf(r)));
export const usagePct = (r) => {
  const line = lineOf(r);
  return line ? (toNum(r.used) / line) * 100 : null;
};
// Normal below warning, Warning from warning to limit level, Breached above limit level (FR-LM-23)
export function usageStatus(r) {
  const p = usagePct(r);
  if (p == null) return 'Normal';
  if (p > toNum(r.levelPct || 100)) return 'Breached';
  if (p >= toNum(r.warningPct || 80)) return 'Warning';
  return 'Normal';
}
export const isLiveLimit = (r) => !['Rejected', 'Closed'].includes(r.status) && r.pending?.type !== 'create';
export const subtitleOf = (r) => [typeName(r.typeCode), objectOf(r) && refName(objectOf(r)) ? `${objectOf(r)} · ${refName(objectOf(r))}` : objectOf(r), r.entity].filter(Boolean).join(' · ');

/* ---------- the form ---------- */

const COMMON_KEYS = ['name', 'entity', 'typeCode', 'owner', 'control', 'warningPct', 'levelPct', 'allowExcess', 'maxExcessPct', 'effectiveDate', 'expiryDate', 'reviewDate', 'onExpiry'];
export const COMMON_LABELS = {
  name: 'Limit Name',
  entity: 'Legal Entity',
  typeCode: 'Limit Type',
  owner: 'Limit Owner',
  approvalRef: 'Approval Reference',
  control: 'Control Type',
  warningPct: 'Warning %',
  levelPct: 'Limit Level %',
  allowExcess: 'Allow temporary excess',
  maxExcessPct: 'Max Excess %',
  effectiveDate: 'Effective Date',
  expiryDate: 'Expiry Date',
  reviewDate: 'Next Review Date',
  onExpiry: 'On Expiry',
};
const PANEL_LABELS = Object.fromEntries(Object.values(PANELS).flatMap((p) => p.fields.filter((x) => x.type !== 'read').map((x) => [x.key, x.key === 'amount' ? 'Limit Amount' : x.label])));
export const LIMIT_LABELS = { ...COMMON_LABELS, ...PANEL_LABELS };

// the name a new limit gets until the user types their own: "CPTY_BANK_F counterparty limit"
export const autoName = (form) => {
  const type = findLimitType(form.typeCode);
  const obj = PANELS[panelKeyOf(type)]?.object(form);
  return type ? `${obj ? `${obj} ` : ''}${type.name.charAt(0).toLowerCase()}${type.name.slice(1)}` : '';
};

// what a type copies onto the limit (fields 7 to 11, FR-LM-08) plus its panel's sample values
export function typeDefaults(code, form = {}) {
  const type = findLimitType(code);
  const key = panelKeyOf(type);
  const panel = PANELS[key];
  const excess = type?.excess === 'Allowed';
  const blankPanel = Object.fromEntries(ALL_PANEL_KEYS.map((k) => [k, Array.isArray(panel?.sample?.[k]) ? [] : '']));
  const months = Number(type?.review) || 12;
  const review = form.expiryDate ? addDays(form.expiryDate, -30) : '';
  return {
    ...blankPanel,
    entity: form.entity || 'LE_001',
    ...(panel?.sample ?? {}),
    // a group limit starts with its group's members (counterparties, the team's people, the book group's books)
    ...(memberKindOf(key) ? { members: defaultMembers(memberKindOf(key), panel.sample[memberKindOf(key).groupKey]) } : {}),
    typeCode: code,
    control: type?.category === 'Regulatory' ? 'Hard limit' : type?.control || 'Hard limit',
    warningPct: type?.warning || '80.00',
    levelPct: type?.level || '100.00',
    allowExcess: excess,
    maxExcessPct: excess ? '10.00' : '',
    reviewDate: months < 12 && form.effectiveDate ? addDays(form.effectiveDate, months * 30) : review,
  };
}

// a new limit opens filled with a sample counterparty limit (forms open prefilled)
export function blankLimit() {
  const effective = todayIso();
  const expiry = addYears(effective, 1);
  const base = { name: '', entity: 'LE_001', owner: 'RISK_01', effectiveDate: effective, expiryDate: expiry, onExpiry: 'Block new deals' };
  const form = { ...base, ...typeDefaults('CPTY', base), nameAuto: true };
  return { ...form, name: autoName(form) };
}

// a record → form values (every key, arrays kept)
export const formOf = (r) => ({ ...Object.fromEntries([...COMMON_KEYS, ...ALL_PANEL_KEYS].map((k) => [k, r[k] ?? (Array.isArray(PANELS.counterparty.sample[k]) ? [] : '')])), nameAuto: false });

// form → stored values (only the common fields and the visible fields of its panel)
export function valuesOf(form) {
  const panel = PANELS[panelKeyOf(findLimitType(form.typeCode))];
  const keys = [...COMMON_KEYS, ...panelFields(panel, form).filter((x) => x.type !== 'read').map((x) => x.key)];
  const out = Object.fromEntries(keys.map((k) => [k, typeof form[k] === 'string' ? form[k].trim() : form[k]]));
  if (!out.allowExcess) out.maxExcessPct = '';
  return out;
}

const isBlank = (v) => v == null || v === '' || (Array.isArray(v) && v.length === 0);

/**
 * Save's checks (FR-LM-10): every failure, with its message code. → { missing: [keys], errors: { key: message } }
 * `record` is the limit being edited (it doesn't clash with itself).
 */
export function validateLimit(form, record, all) {
  const errors = {};
  const missing = [];
  const need = (k, label) => {
    if (isBlank(form[k])) {
      missing.push(k);
      errors[k] = `${label} is required (LMT-001).`;
    }
  };
  ['name', 'entity', 'typeCode', 'owner', 'warningPct', 'effectiveDate', 'expiryDate', 'reviewDate', 'onExpiry'].forEach((k) => need(k, COMMON_LABELS[k]));
  if (form.allowExcess) need('maxExcessPct', COMMON_LABELS.maxExcessPct);

  const type = findLimitType(form.typeCode);
  if (form.typeCode && (!type || type.status !== 'Active') && !record) errors.typeCode = 'This limit type is not active (LMT-031).';
  const panel = PANELS[panelKeyOf(type)];
  panelFields(panel, form).forEach((x) => {
    if (x.type === 'read') return;
    if (x.required || x.requiredWhen?.(form)) need(x.key, x.label);
    const v = form[x.key];
    if (isBlank(v)) return;
    if (x.type === 'money' && !(num(v) > 0)) errors[x.key] = 'Amount must be greater than zero (LMT-005).';
    if (x.type === 'days' && (!/^\d+$/.test(String(v)) || num(v) < 1 || (x.max && num(v) > x.max))) errors[x.key] = `Enter 1 to ${(x.max ?? 18250).toLocaleString('en-US')} days.`;
    if (x.type === 'pct' && (Number.isNaN(num(v)) || num(v) < 0 || num(v) > 100)) errors[x.key] = 'Percentage must be between 0.00 and 100.00 (LMT-040).';
  });

  const w = num(form.warningPct);
  const l = num(form.levelPct);
  if (!isBlank(form.warningPct) && (Number.isNaN(w) || w < 1 || w > 99.99)) errors.warningPct = 'Enter 1.00 to 99.99.';
  else if (!Number.isNaN(l) && w >= l) errors.warningPct = `Warning % must be lower than the limit level, ${l.toFixed(2)}% (LMT-006).`;
  if (form.allowExcess && !isBlank(form.maxExcessPct) && !(num(form.maxExcessPct) > 0 && num(form.maxExcessPct) <= 100)) errors.maxExcessPct = 'Enter 0.01 to 100.00.';
  if (form.expiryDate && form.effectiveDate && form.expiryDate <= form.effectiveDate) errors.expiryDate = 'Expiry must be after the effective date (LMT-007).';
  if (form.reviewDate && form.expiryDate && form.reviewDate > form.expiryDate) errors.reviewDate = 'Review must be on or before expiry (LMT-007).';
  // group members: each row names a member once (from the picked team or book group when the kind asks); an
  // allocation is optional but must be above zero
  const kind = memberKindOf(panelKeyOf(type));
  if (kind) {
    const seen = new Set();
    const inGroup = new Set(kindMembers(kind, form[kind.groupKey]));
    membersOf(form).forEach((m) => {
      if (!m.ref) errors[`member:${m.id}`] = `Pick a ${kind.noun}.`;
      else if (seen.has(m.ref)) errors[`member:${m.id}`] = `${refName(m.ref) || m.ref} is already a member.`;
      else if (kind.inGroup && !inGroup.has(m.ref)) errors[`member:${m.id}`] = `${refName(m.ref) || m.ref} is not in ${refName(form[kind.groupKey]) || 'this group'}.`;
      else if (kind.allocation && !isBlank(m.amount) && !(num(m.amount) > 0)) errors[`member:${m.id}`] = 'Allocation must be greater than zero.';
      seen.add(m.ref);
    });
  }

  // the counterparty's own group limit must be its parent (LMT-003); no group limit, no parent
  if (panelKeyOf(type) === 'counterparty' && form.counterparty && form.parentLimit) {
    const own = groupLimitFor(form.counterparty, form.entity, all);
    if (!own) errors.parentLimit = `${form.counterparty} has no group limit, so it takes no parent limit (LMT-003).`;
    else if (form.parentLimit !== own.id) errors.parentLimit = `The parent must be ${own.id}, the ${own.group} group limit (LMT-003).`;
  }
  // one active limit per legal entity, limit type and limit object (LMT-004)
  const obj = panel?.object(form);
  if (obj && form.typeCode && form.entity) {
    const clash = all.find((r) => r.id !== record?.id && isLiveLimit(r) && r.entity === form.entity && r.typeCode === form.typeCode && objectOf(r) === obj);
    if (clash) {
      const key = panel.fields.find((x) => x.type !== 'read' && x.key !== 'appliesTo' && (!x.when || x.when(form)))?.key ?? 'typeCode';
      errors[key] = `An active limit already exists for this entity, type and object: ${clash.id} (LMT-004).`;
    }
  }
  return { missing, errors };
}

/* ---------- seeds ---------- */

const MAKER = 'Sarah Ojomo';
const APPROVER = 'Omotoyosi Iodeyeyiwa';
const at = (day, time = '10:00:00') => `${day}T${time}`;

let seedSeq = 0;
function L(id, typeCode, details, { name, entity = 'LE_001', owner = 'RISK_01', ref, eff = '2026-10-19', exp = '2027-10-18', review, used = 0, version = 1, approvedOn = '2026-10-17', status = 'Active', control, excess = true, pendingEdit, pendingCreate } = {}) {
  const type = findLimitType(typeCode);
  const base = {
    id,
    typeCode,
    entity,
    owner,
    approvalRef: ref,
    control: control ?? type?.control ?? 'Hard limit',
    warningPct: '80.00',
    levelPct: '100.00',
    allowExcess: excess && type?.excess === 'Allowed',
    maxExcessPct: excess && type?.excess === 'Allowed' ? '10.00' : '',
    effectiveDate: eff,
    expiryDate: exp,
    reviewDate: review ?? addDays(exp, -30),
    onExpiry: 'Block new deals',
    ...details,
    used,
    version,
    approvedOn,
  };
  const rec = { ...base, name: name ?? autoName(base), limitStatus: status, status, pending: null };
  const created = at(addDays(approvedOn, -2), '09:20:00');
  const activity = [
    { id: `s${++seedSeq}`, action: 'Approved', by: APPROVER, at: at(approvedOn, '11:10:00'), note: `Version ${version} in force from ${formatDay(eff)}` },
    { id: `s${++seedSeq}`, action: 'Created and submitted for approval', by: MAKER, at: created, note: `Approval reference ${ref}` },
  ];
  if (status === 'Suspended') activity.unshift({ id: `s${++seedSeq}`, action: 'Suspended', by: APPROVER, at: at('2026-11-12', '16:05:00'), note: 'Counterparty downgraded; existing deals run to maturity' });
  if (pendingCreate) {
    const when = at(pendingCreate, '15:02:00');
    return { ...rec, status: 'Pending approval', version: 0, approvedOn: '', pending: { type: 'create', by: MAKER, at: when }, createdAt: when, updatedAt: when, activity: [{ id: `s${++seedSeq}`, action: 'Created and submitted for approval', by: MAKER, at: when }] };
  }
  const out = { ...rec, createdAt: created, updatedAt: at(approvedOn, '11:10:00'), activity };
  if (pendingEdit) {
    const values = { ...out, ...pendingEdit.values };
    const changes = Object.keys(pendingEdit.values).map((k) => ({ field: LIMIT_LABELS[k], from: displayValue(k, out[k], out), to: displayValue(k, values[k], values) }));
    const when = at(pendingEdit.day, '10:25:00');
    return {
      ...out,
      status: 'Pending approval',
      pending: { type: 'edit', by: MAKER, at: when, values: valuesOf({ ...formOf(out), ...pendingEdit.values }), changes, previousStatus: out.status, reason: pendingEdit.reason },
      activity: [{ id: `s${++seedSeq}`, action: 'Edited and submitted for approval', by: MAKER, at: when, changes, note: pendingEdit.reason }, ...activity],
    };
  }
  return out;
}

// a stored value as text (amounts with their currency, dates, lists)
export function displayValue(key, v, r = {}) {
  if (isBlank(v)) return key === 'subProducts' ? 'All' : key === 'bookScope' ? 'All books' : key === 'productScope' && r.typeCode === 'TRADING_BOOK' ? 'All products in the book' : '—';
  if (key === 'members') return `${v.length} member${v.length === 1 ? '' : 's'}: ${v.map((m) => refName(m.ref) || m.ref).join(', ')}`;
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (['amount', 'maxPerDay'].includes(key)) return r.currency ? fmtMoney(r.currency, v) : toNum(v).toLocaleString('en-US', { minimumFractionDigits: 2 });
  if (['warningPct', 'levelPct', 'maxExcessPct', 'longPct', 'shortPct'].includes(key)) return `${toNum(v).toFixed(2)}%`;
  if (['maxTenor'].includes(key)) return `${toNum(v).toLocaleString('en-US')} days`;
  if (['effectiveDate', 'expiryDate', 'reviewDate'].includes(key)) return formatDay(v);
  if (key === 'owner') return ownerText(v);
  if (key === 'typeCode') return typeName(v);
  return String(v);
}

const SEED = () => [
  L('LIM-000305', 'CPTY', { counterparty: 'CPTY_BANK_US', parentLimit: '', currency: 'USD', amount: '50000000', maxTenor: '180', productScope: ['MM Placement', 'FX Spot'] }, { ref: 'MCC/2026/097', eff: '2026-04-01', exp: '2027-03-31', used: 12e6, version: 2, approvedOn: '2026-03-30', status: 'Suspended', owner: 'RISK_02' }),
  L('LIM-000310', 'CPTY_GROUP', { group: 'GRP_BANK_A', parentLimit: '', currency: 'NGN', amount: '50000000000', productScope: ['All Product Types'], members: [{ id: 'm310a', ref: 'CPTY_BANK_A', amount: '40000000000', parent: null }, { id: 'm310b', ref: 'CPTY_BANK_A_SEC', amount: '15000000000', parent: 'm310a' }] }, { ref: 'MCC/2026/117', used: 42495e6, version: 2 }),
  L('LIM-000311', 'CPTY', { counterparty: 'CPTY_BANK_A', parentLimit: 'LIM-000310', currency: 'NGN', amount: '40000000000', maxTenor: '365', productScope: ['MM Placement', 'FX Spot', 'FX Forward'] }, { ref: 'MCC/2026/118', used: 36495e6, version: 3, review: '2027-09-18' }),
  L('LIM-000313', 'CPTY', { counterparty: 'CPTY_BANK_A_SEC', parentLimit: 'LIM-000310', currency: 'NGN', amount: '15000000000', maxTenor: '365', productScope: ['MM Placement'] }, { ref: 'MCC/2026/118', used: 6000e6 }),
  L('LIM-000314', 'CPTY_GROUP', { group: 'GRP_BANK_E', parentLimit: '', currency: 'NGN', amount: '30000000000', productScope: ['All Product Types'], members: [{ id: 'm314a', ref: 'CPTY_BANK_E', amount: '', parent: null }] }, { ref: 'MCC/2026/121', used: 18200e6, owner: 'RISK_02' }),
  L('LIM-000315', 'SETTLE', { counterparty: 'CPTY_BANK_A', currency: 'NGN', amount: '15000000000', paymentCurrencies: ['NGN', 'USD'], releasedWhen: 'Payment confirmed' }, { ref: 'MCC/2026/118', used: 14000e6 }),
  L('LIM-000320', 'ISSUER', { issuer: 'ISS_CORP_C', productTypes: ['Commercial Paper', 'Bonds'], measuredOn: 'Face value held', currency: 'NGN', amount: '10000000000', includePending: true }, { ref: 'MCC/2025/203', eff: '2025-12-02', exp: '2026-12-31', review: '2026-12-01', used: 7500e6, approvedOn: '2025-11-28', owner: 'RISK_03' }),
  L('LIM-000330', 'COUNTRY', { country: 'CTRY_GB', kinds: 'Banks', currency: 'USD', amount: '200000000' }, { ref: 'ALCO/2026/07', used: 214e6, version: 2, pendingEdit: { day: '2026-11-16', values: { amount: '250000000' }, reason: 'Breach ALT-000071; correspondent activity grows' } }),
  L('LIM-000345', 'TRADER_GROUP', { team: 'TEAM_FX_TRADING', currency: 'NGN', amount: '40000000000', productScope: ['FX Spot', 'FX Forward', 'FX Swap'], members: [{ id: 'm345a', ref: 'TRADER_01', amount: '20000000000', parent: null }, { id: 'm345b', ref: 'TRADER_03', amount: '8000000000', parent: 'm345a' }, { id: 'm345c', ref: 'TRADER_02', amount: '12000000000', parent: null }] }, { name: 'FX trading team limit', ref: 'TRS/MAND/2026/021', used: 26400e6, owner: 'RISK_02' }),
  L('LIM-000340', 'DEALER', { dealer: 'DEALER_01', productType: 'MM Placement', currency: 'NGN', amount: '10000000000', maxPerDay: '30000000000', maxTenor: '365' }, { ref: 'TRS/MAND/2026/014', used: 22000e6, excess: false }),
  L('LIM-000350', 'PRODUCT', { desk: 'DESK_MM', productType: 'MM Placement', subProducts: [], measuredOn: 'Outstanding notional', currency: 'NGN', amount: '150000000000', bookScope: [] }, { ref: 'ALCO/2026/05', used: 117000e6 }),
  L('LIM-000360', 'TENOR', { appliesTo: 'Counterparty', counterparty: 'CPTY_BANK_A', maxTenor: '365', tenorMeasuredAs: 'Value date to maturity', productScope: ['MM Placement', 'FX Forward'] }, { ref: 'MCC/2026/118', used: null, excess: false }),
  L('LIM-000370', 'TRADING_BOOK', { tradingBook: 'TB_FX_TRADING', measuredOn: 'Market value of positions', currency: 'NGN', amount: '60000000000', productScope: [] }, { ref: 'ALCO/2026/05', used: 57000e6, owner: 'RISK_02' }),
  L('LIM-000380', 'NOP', { longPct: '0.00', shortPct: '20.00', currenciesCovered: ['All foreign currencies'] }, { name: 'LE_001 net open position', ref: 'ALCO/2026/09', used: 15500e6, excess: false }),
  L('LIM-000390', 'STOPLOSS', { appliesTo: 'Desk', desk: 'DESK_FX', period: 'Daily', currency: 'NGN', amount: '500000000' }, { ref: 'ALCO/2026/05', used: 410e6, owner: 'RISK_02', excess: false }),
  L('LIM-000395', 'CPTY', { counterparty: 'CPTY_CORP_B', parentLimit: '', currency: 'NGN', amount: '5000000000', maxTenor: '180', productScope: ['MM Placement'] }, { ref: 'MCC/2026/129', pendingCreate: '2026-11-15', owner: 'RISK_03' }),
];

let seeded = null;
const seed = () => (seeded ??= SEED());

const nextLimitId = (rows) => `LIM-${String(Math.max(395, ...rows.map((r) => Number(String(r.id).split('-')[1]) || 0)) + 1).padStart(6, '0')}`;

const store = createApprovalStore({
  seed: seed(),
  fields: LIMIT_LABELS,
  display: (k, v) => displayValue(k, v),
  resolveStatus: (r) => r.limitStatus || 'Active',
  audit: { object: 'Limit', id: (r) => r.id, name: (r) => r.name },
  newId: nextLimitId,
});

// the store, with an approved change to a live limit making a new version (FR-LM-12)
export const limitStore = {
  ...store,
  submitCreate: (values) => store.submitCreate({ ...values, limitStatus: 'Active', used: 0, version: 0, approvedOn: '' }),
  approve(id) {
    const before = store.get(id);
    store.approve(id);
    store.amend(id, (r) => ({ ...r, version: before?.pending?.type === 'edit' ? (r.version || 1) + 1 : r.version || 1, approvedOn: todayIso() }));
  },
};
export const useLimits = () => limitStore.use();
export const findLimit = (id) => limitStore.get(id);

/* ---------- the deals behind each limit's usage (sample) ---------- */

const DEAL_STATUS = ['Verified', 'Verified', 'Pending Verification'];
const SPLITS = [[0.55, 0.3, 0.15], [0.6, 0.4], [0.45, 0.35, 0.2]];
const BRD_DEALS = {
  'LIM-000311': [
    { ref: 'MM-2026-000398', product: 'MM Placement', maturity: '2027-01-15', amount: 'NGN 20,000.00m', counts: 'Principal', used: 20000e6, status: 'Verified' },
    { ref: 'FX-2026-000405', product: 'FX Forward', maturity: '2028-05-04', amount: 'USD 5.00m', counts: 'MTM 120.00 + 7,500.00 × 5%', used: 495e6, status: 'Verified' },
    { ref: 'MM-2026-000412', product: 'MM Placement', maturity: '2026-11-20', amount: 'NGN 8,000.00m', counts: 'Principal', used: 8000e6, status: 'Verified' },
    { ref: 'MM-2026-000420', product: 'MM Placement', maturity: '2026-12-20', amount: 'NGN 3,000.00m', counts: 'Principal', used: 3000e6, status: 'Pending Verification' },
    { ref: 'MM-2026-000501', product: 'MM Placement', maturity: '2027-02-02', amount: 'NGN 5,000.00m', counts: 'Principal', used: 5000e6, status: 'Verified' },
  ],
  'LIM-000313': [{ ref: 'MM-2026-000377', product: 'MM Placement', maturity: '2027-03-10', amount: 'NGN 6,000.00m', counts: 'Principal', used: 6000e6, status: 'Verified' }],
};
const COUNTS = { counterparty: 'Principal', group: 'Member usage', traderGroup: 'Member usage', dealerGroup: 'Amount dealt today', bookGroup: 'Market value of position', settlement: 'Amount paid on the value date', country: 'Counterparty usage, converted', issuer: 'Face value held', dealer: 'Amount dealt today', product: 'Outstanding notional', tradingBook: 'Market value of position', nop: 'Net short position', stoploss: 'Realised and unrealised loss' };

// every deal using a limit; the total always equals the limit's Used (FR-LM-24)
export function dealsOf(r) {
  if (!toNum(r.used)) return [];
  const key = panelKeyOf(findLimitType(r.typeCode));
  if (BRD_DEALS[r.id]) return BRD_DEALS[r.id];
  if (key === 'group') return groupMembers(r.group).flatMap((c) => limitStore.getAll().filter((x) => x.counterparty === c && x.typeCode === 'CPTY').flatMap(dealsOf));
  const ccy = ccyOf(r);
  const n = Number(r.id.slice(-2)) || 0;
  const split = SPLITS[n % SPLITS.length];
  const scope = r.productScope?.length ? r.productScope : r.productTypes?.length ? r.productTypes : [r.productType || 'MM Placement'];
  let left = toNum(r.used);
  return split.map((share, i) => {
    const used = i === split.length - 1 ? left : Math.round((toNum(r.used) * share) / 1e6) * 1e6;
    left -= used;
    const product = scope[i % scope.length] === 'All Product Types' ? PRODUCT_TYPES[i] : scope[i % scope.length];
    const prefix = /^FX/.test(product) ? 'FX' : /Paper|Bond|Bill/.test(product) ? 'SEC' : 'MM';
    return { ref: `${prefix}-2026-${String(((n * 7 + i * 13) % 600) + 300).padStart(6, '0')}`, product, maturity: addDays('2026-12-01', (n + i) * 37), amount: `${ccy} ${fmtM(used)}m`, counts: COUNTS[key] ?? 'Principal', used, status: DEAL_STATUS[(n + i) % 3] };
  });
}

/* ---------- monitoring: when the figures were last calculated ---------- */

let refresh = { at: new Date(Date.now() - 3 * 60e3).toISOString() };
const refreshListeners = new Set();
export const useLimitRefresh = () =>
  useSyncExternalStore(
    (l) => (refreshListeners.add(l), () => refreshListeners.delete(l)),
    () => refresh
  );
export const refreshUsage = () => {
  refresh = { at: new Date().toISOString() };
  refreshListeners.forEach((l) => l());
};
export const LAST_EOD = { at: '2026-11-13T19:00:00', took: '4 min 12 s' };

/* ---------- a tiny store for the hierarchy and the alerts ---------- */

function miniStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    set(next) {
      state = typeof next === 'function' ? next(state) : next;
      listeners.forEach((l) => l());
    },
    use: () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => state),
  };
}
const now = () => new Date().toISOString();

/* ---------- hierarchy (SCR-03) ---------- */

export const HIERARCHIES = [
  { id: 'HIER-LE_001-CREDIT', entity: 'LE_001', category: 'Credit' },
  { id: 'HIER-LE_001-MARKET', entity: 'LE_001', category: 'Market' },
];
export const SHARING_MODES = ['Shared pool', 'Allocated, parent cap binds', 'Allocated, strict'];
const BINDS = SHARING_MODES[1];
const N = (id, hier, parent, extra) => ({ id, hier, parent, sharing: BINDS, maxOver: '120.00', ...extra });
const hierarchy = miniStore({
  nodes: [
    N('N-CREDIT', 'HIER-LE_001-CREDIT', null, { label: 'LE_001 credit appetite', ccy: 'NGN', amount: 1000e9 }),
    N('N-BANKS-LOCAL', 'HIER-LE_001-CREDIT', 'N-CREDIT', { label: 'SECTOR_BANKS_LOCAL', note: 'Local banks', ccy: 'NGN', amount: 220e9 }),
    N('N-310', 'HIER-LE_001-CREDIT', 'N-BANKS-LOCAL', { limitId: 'LIM-000310' }),
    N('N-311', 'HIER-LE_001-CREDIT', 'N-310', { limitId: 'LIM-000311' }),
    N('N-313', 'HIER-LE_001-CREDIT', 'N-310', { limitId: 'LIM-000313' }),
    N('N-314', 'HIER-LE_001-CREDIT', 'N-BANKS-LOCAL', { limitId: 'LIM-000314' }),
    N('N-BANKS-FOREIGN', 'HIER-LE_001-CREDIT', 'N-CREDIT', { label: 'SECTOR_BANKS_FOREIGN', note: 'Foreign banks', ccy: 'USD', amount: 400e6 }),
    N('N-330', 'HIER-LE_001-CREDIT', 'N-BANKS-FOREIGN', { limitId: 'LIM-000330' }),
    N('N-305', 'HIER-LE_001-CREDIT', 'N-BANKS-FOREIGN', { limitId: 'LIM-000305' }),
    N('N-CORP', 'HIER-LE_001-CREDIT', 'N-CREDIT', { label: 'SECTOR_CORPORATES', note: 'Corporates', ccy: 'NGN', amount: 90e9 }),
    N('N-320', 'HIER-LE_001-CREDIT', 'N-CORP', { limitId: 'LIM-000320' }),
    N('N-MARKET', 'HIER-LE_001-MARKET', null, { label: 'LE_001 market appetite', ccy: 'NGN', amount: 300e9 }),
    N('N-350', 'HIER-LE_001-MARKET', 'N-MARKET', { limitId: 'LIM-000350' }),
    N('N-370', 'HIER-LE_001-MARKET', 'N-MARKET', { limitId: 'LIM-000370' }),
  ],
  pending: [
    {
      id: 'HCH-1',
      req: 'REQ-000234',
      hier: 'HIER-LE_001-CREDIT',
      kind: 'settings',
      nodeId: 'N-310',
      values: { maxOver: '130.00' },
      changes: [{ field: 'Max Over-allocation %', from: '120.00%', to: '130.00%' }],
      by: MAKER,
      at: at('2026-11-15', '11:40:00'),
      reason: 'GRP_BANK_A members need room for year-end roll-overs',
    },
  ],
});
export const useHierarchy = () => hierarchy.use();

// what a node stands for: its limit's figures, or its own amount for a sector / appetite node (usage summed below it)
export function nodeFigures(node, nodes, limits) {
  if (node.limitId) {
    const l = limits.find((x) => x.id === node.limitId);
    if (!l) return { label: node.limitId, ccy: 'NGN', amount: 0, used: 0 };
    return { label: `${l.id} ${objectOf(l)}`, ccy: ccyOf(l), amount: lineOf(l) ?? 0, used: toNum(l.used), limit: l };
  }
  const used = nodes.filter((n) => n.parent === node.id).reduce((t, c) => {
    const fc = nodeFigures(c, nodes, limits);
    return t + toNgn(fc.used, fc.ccy) / (FX_TO_NGN[node.ccy] ?? 1);
  }, 0);
  return { label: node.label, ccy: node.ccy, amount: node.amount, used };
}
export const childrenOf = (nodes, id) => nodes.filter((n) => n.parent === id);
export const descendantsOf = (nodes, id) => childrenOf(nodes, id).flatMap((c) => [c.id, ...descendantsOf(nodes, c.id)]);
export const pathOf = (nodes, id) => {
  const out = [];
  let n = nodes.find((x) => x.id === id);
  while (n) {
    out.push(n);
    n = nodes.find((x) => x.id === n.parent);
  }
  return out;
};

// children add up beyond the parent: strict allows 100%, "parent cap binds" up to Max Over-allocation % (LMT-008)
export function overAllocation(node, nodes, limits, settings = node) {
  const kids = childrenOf(nodes, node.id);
  if (!kids.length || settings.sharing === 'Shared pool') return null;
  const parent = nodeFigures(node, nodes, limits);
  const sum = kids.reduce((t, k) => {
    const fk = nodeFigures(k, nodes, limits);
    return t + toNgn(fk.amount, fk.ccy) / (FX_TO_NGN[parent.ccy] ?? 1);
  }, 0);
  const pct = parent.amount ? (sum / parent.amount) * 100 : 0;
  const allowed = settings.sharing === 'Allocated, strict' ? 100 : toNum(settings.maxOver || 100);
  return { sum, pct, allowed, over: pct > allowed + 1e-9 };
}

const requestNo = (() => {
  let n = 240;
  const seen = new Map([['LIM-000330@2026-11-16T10:25:00', 'REQ-000233'], ['LIM-000395@2026-11-15T15:02:00', 'REQ-000229']]);
  return (key) => {
    if (!seen.has(key)) seen.set(key, `REQ-000${++n}`);
    return seen.get(key);
  };
})();

export const hierarchyStore = {
  // every change waits for the approver (FR-LM-20); one pending change per node
  submit(change) {
    const id = `HCH-${Date.now()}`;
    hierarchy.set((s) => ({ ...s, pending: [...s.pending, { ...change, id, req: requestNo(id), by: CURRENT_USER.name, at: now() }] }));
  },
  approve(id) {
    const ch = hierarchy.get().pending.find((p) => p.id === id);
    if (!ch) return;
    hierarchy.set((s) => {
      let nodes = s.nodes;
      if (ch.kind === 'settings') nodes = nodes.map((n) => (n.id === ch.nodeId ? { ...n, ...ch.values } : n));
      if (ch.kind === 'move') nodes = nodes.map((n) => (n.id === ch.nodeId ? { ...n, parent: ch.values.parent } : n));
      if (ch.kind === 'add') nodes = [...nodes, N(`N-${ch.values.limitId.slice(-3)}-${Date.now() % 1000}`, ch.hier, ch.nodeId, { limitId: ch.values.limitId })];
      return { nodes, pending: s.pending.filter((p) => p.id !== id) };
    });
  },
  reject(id) {
    hierarchy.set((s) => ({ ...s, pending: s.pending.filter((p) => p.id !== id) }));
  },
};

/* ---------- breach alerts (SCR-07) ---------- */

export const ALERT_TYPES = ['Warning', 'Soft limit exceeded', 'Hard limit stop', 'Breach (passive)', 'Override approved', 'Excess ending', 'Excess ended over limit', 'Review due', 'Expiry due'];
export const ALERT_STATUSES = ['Open', 'Acknowledged', 'Covered by override', 'Resolved'];
export const ROOT_CAUSES = ['Market movement (FX rate)', 'MTM increase', 'Limit reduced', 'Limit expired', 'Deal booking error', 'Other'];
export const ACTIONS_TAKEN = ['Exposure reduced', 'Temporary excess', 'Deal override', 'Limit increase requested', 'Accepted by Risk Officer', 'Other'];
const A = (id, day, time, limitId, type, usage, extra = {}) => ({
  id,
  at: at(day, time),
  limitId,
  type,
  usage,
  owner: 'RISK_01',
  escalatedTo: '',
  status: 'Open',
  detail: '',
  rootCause: '',
  action: '',
  resolvedOn: '',
  comment: '',
  history: [{ at: at(day, time), by: 'Egora', text: `${type} raised at ${fmtPct(usage)}` }],
  ...extra,
});
const alerts = miniStore([
  A('ALT-000071', '2026-11-16', '09:40:00', 'LIM-000330', 'Breach (passive)', 107, {
    escalatedTo: 'Head of Risk',
    detail: 'USD 214m used of USD 200m; cause: USD/NGN rate move; new CTRY_GB deals stopped.',
    rootCause: 'Market movement (FX rate)',
    action: 'Limit increase requested',
    resolvedOn: '',
    comment: 'Increase to USD 250m raised as REQ-000233',
    history: [
      { at: at('2026-11-16', '10:25:00'), by: 'Ngozi Okafor', text: 'Saved: limit increase requested (REQ-000233)' },
      { at: at('2026-11-16', '10:10:00'), by: 'Egora', text: 'Escalated to Head of Risk after 30 minutes (LMT-016)' },
      { at: at('2026-11-16', '09:40:00'), by: 'Egora', text: 'Breach (passive) raised at 107.00%' },
    ],
  }),
  A('ALT-000074', '2026-11-16', '10:18:00', 'LIM-000311', 'Hard limit stop', 103.74, { status: 'Acknowledged', detail: 'MM-2026-000502, NGN 5,000m for 30 days, not saved: it would take the limit to 103.74%, NGN 1,495m over (LMT-014).' }),
  A('ALT-000072', '2026-11-16', '10:05:00', 'LIM-000311', 'Warning', 91.24, { status: 'Acknowledged', detail: 'MM-2026-000501, NGN 5,000m, took the limit from 78.74% to 91.24%.' }),
  A('ALT-000073', '2026-11-16', '10:05:00', 'LIM-000315', 'Warning', 93.33, { detail: 'Payments to CPTY_BANK_A on 17/11/2026 reach NGN 14,000m of NGN 15,000m.' }),
  A('ALT-000075', '2026-11-16', '08:30:00', 'LIM-000370', 'Warning', 95, { owner: 'RISK_02', detail: 'Overnight price moves took TB_FX_TRADING to NGN 57,000m of NGN 60,000m.' }),
  A('ALT-000070', '2026-11-15', '08:00:00', 'LIM-000320', 'Review due', 75, { owner: 'RISK_03', detail: 'Review of LIM-000320 is due on 01/12/2026 (LMT-018).' }),
  A('ALT-000069', '2026-11-15', '16:10:00', 'LIM-000390', 'Warning', 82, {
    owner: 'RISK_02',
    status: 'Resolved',
    detail: 'DESK_FX lost NGN 410m of its NGN 500m daily stop-loss.',
    rootCause: 'MTM increase',
    action: 'Exposure reduced',
    resolvedOn: '2026-11-15',
    comment: 'Desk head cut the EUR position; back to zero at the start of the next business day',
    history: [
      { at: at('2026-11-15', '17:05:00'), by: 'Tunde Bakare', text: 'Resolved: exposure reduced' },
      { at: at('2026-11-15', '16:10:00'), by: 'Egora', text: 'Warning raised at 82.00%' },
    ],
  }),
]);
export const useAlerts = () => alerts.use();
export const alertsSnapshot = () => alerts.get();

const logAlert = (id, patch, text) =>
  alerts.set((list) => list.map((a) => (a.id === id ? { ...a, ...patch, history: [{ at: now(), by: CURRENT_USER.name, text }, ...a.history] } : a)));
export const alertStore = {
  acknowledge: (id) => logAlert(id, { status: 'Acknowledged' }, 'Acknowledged'),
  escalate: (id) => logAlert(id, { escalatedTo: BANK_POLICY.escalateTo }, `Escalated to ${BANK_POLICY.escalateTo}`),
  save: (id, values) => logAlert(id, values, values.comment ? `Saved: ${values.comment}` : 'Saved'),
  resolve: (id, values) => logAlert(id, { ...values, status: 'Resolved' }, `Resolved: ${values.action.toLowerCase()}`),
};
// a breach can't be resolved while usage is still over, unless the Risk Officer accepts it (LMT-017)
export const stillOver = (alert) => {
  const l = findLimit(alert.limitId);
  return Boolean(l && usageStatus(l) === 'Breached');
};

/* ---------- the approval queue (SCR-08): every request waiting, from limits and the hierarchy ---------- */

const changeKind = (r) => {
  const amount = r.pending.changes?.find((c) => c.field === LIMIT_LABELS.amount);
  if (!amount) return 'Amend terms';
  return toNum(r.pending.values.amount) > toNum(r.amount) ? 'Increase' : 'Decrease';
};
export const REQUEST_TYPES = ['New limit', 'Increase', 'Decrease', 'Amend terms', 'Configuration change'];

export function buildRequests(limits, pending, nodes) {
  const fromLimits = limits
    .filter((r) => r.pending && r.pending.type !== 'deactivate')
    .map((r) => {
      const create = r.pending.type === 'create';
      const after = create ? r : { ...r, ...r.pending.values };
      const before = create ? null : r;
      const pctOf = (x) => (lineOf(x) ? (toNum(x.used) / lineOf(x)) * 100 : null);
      const rows = create
        ? [
            { field: 'Limit type', from: '—', to: displayValue('typeCode', r.typeCode) },
            { field: 'Object', from: '—', to: objectOf(r) },
            { field: 'Limit amount', from: '—', to: amountText(r) },
            { field: 'Control', from: '—', to: r.control },
            { field: 'Effective', from: '—', to: `${formatDay(r.effectiveDate)} to ${formatDay(r.expiryDate)}` },
          ]
        : [...(r.pending.changes ?? []), ...(lineOf(before) && lineOf(after) !== lineOf(before) ? [{ field: 'Usage', from: fmtPct(pctOf(before)), to: fmtPct(pctOf(after)) }] : [])];
      const amountChange = r.pending.changes?.find((c) => c.field === LIMIT_LABELS.amount);
      return {
        id: requestNo(`${r.id}@${r.pending.at}`),
        kind: 'limit',
        type: create ? 'New limit' : changeKind(r),
        limitId: r.id,
        object: objectOf(r),
        change: create ? amountText(r) : amountChange ? `${amountChange.from} to ${amountChange.to}` : r.pending.changes?.map((c) => c.field).join(', ') || 'Changes',
        maker: r.pending.by,
        at: r.pending.at,
        reason: r.pending.reason ?? '',
        approvalRef: after.approvalRef,
        rows,
        path: limitPath(r.id),
      };
    });
  const fromHierarchy = pending.map((p) => {
    const node = nodes.find((n) => n.id === p.nodeId);
    const label = node?.limitId ?? node?.label ?? p.nodeId;
    return {
      id: p.req,
      kind: 'hierarchy',
      type: 'Configuration change',
      limitId: node?.limitId ?? p.hier,
      object: p.hier,
      change: p.kind === 'add' ? `Add ${p.values.limitId} under ${label}` : p.kind === 'move' ? `Move ${label}` : `${label}: ${p.changes.map((c) => c.field).join(', ')}`,
      maker: p.by,
      at: p.at,
      reason: p.reason ?? '',
      approvalRef: '',
      rows: p.changes,
      changeId: p.id,
      path: `/configuration/limits/hierarchy?node=${encodeURIComponent(p.nodeId)}`,
    };
  });
  // overrides and excesses first in the real queue; here the newest first
  return [...fromLimits, ...fromHierarchy].sort((a, b) => b.at.localeCompare(a.at));
}

export function useLimitRequests() {
  const limits = useLimits();
  const h = useHierarchy();
  return useMemo(() => buildRequests(limits, h.pending, h.nodes), [limits, h]);
}
export const useLimitRequestCount = () => useLimitRequests().length;

// Home › My Work: limit requests in the workflow, to be approved from the limit's own page
export const limitWorkflowTasks = (requests) =>
  requests.map((q) => ({
    id: `limit-${q.id}`,
    category: 'limit',
    ref: q.limitId,
    product: `${q.type} · ${q.object}`,
    from: 'Limit Officer',
    to: BANK_POLICY.approver,
    user: q.maker,
    submitted: q.at,
    status: 'Submitted',
    path: q.path,
  }));

/* ---------- configuration summary (SCR-12, view-only) ---------- */

export function limitsSummary(limits, entity) {
  const mine = limits.filter((r) => r.entity === entity);
  const rows = allLimitTypes()
    .map((t) => {
      const of = mine.filter((r) => r.typeCode === t.code);
      return {
        code: t.code,
        name: t.name,
        active: of.filter((r) => r.status === 'Active' || (r.pending && r.pending.type !== 'create')).length,
        pending: of.filter((r) => r.pending).length,
        suspended: of.filter((r) => r.status === 'Suspended').length,
        expired: of.filter((r) => r.status === 'Expired').length,
        review: of.filter((r) => isLiveLimit(r) && r.reviewDate && daysUntil(r.reviewDate) <= 30).length,
        total: of.length,
      };
    })
    .filter((r) => r.total > 0);
  return rows;
}

export function readiness(limits, nodes, entity) {
  const mine = limits.filter((r) => r.entity === entity && isLiveLimit(r));
  const cpty = mine.filter((r) => panelKeyOf(findLimitType(r.typeCode)) === 'counterparty' && cptyOf(r.counterparty)?.group);
  const unparented = cpty.filter((r) => !r.parentLimit);
  const inTree = new Set(nodes.map((n) => n.limitId).filter(Boolean));
  const outside = mine.filter((r) => !inTree.has(r.id) && !isTenor(r) && !['NOP', 'STOPLOSS', 'DEALER', 'SETTLE'].includes(r.typeCode));
  const expiring = mine.filter((r) => r.expiryDate && daysUntil(r.expiryDate) <= 30);
  const reviews = mine.filter((r) => r.reviewDate && daysUntil(r.reviewDate) <= 30);
  return [
    { ok: activeLimitTypes().length > 0, text: `${activeLimitTypes().length} limit types active in Limit Types` },
    { ok: unparented.length === 0, text: unparented.length ? `${unparented.length} counterparty limit${unparented.length === 1 ? '' : 's'} not under ${unparented.length === 1 ? 'its' : 'their'} group limit` : 'Every counterparty limit sits under its group limit' },
    { ok: outside.length === 0, text: outside.length ? `${outside.map((r) => r.id).join(', ')} not placed in a hierarchy` : 'Every credit and market limit is placed in a hierarchy' },
    { ok: expiring.length === 0, text: expiring.length ? `${expiring.length} limit${expiring.length === 1 ? '' : 's'} expire within 30 days` : 'No limit expires within 30 days' },
    { ok: reviews.length === 0, text: reviews.length ? `${reviews.length} review${reviews.length === 1 ? '' : 's'} due within 30 days` : 'No review due within 30 days' },
    { ok: true, text: `Capital base approved ${formatDay(CAPITAL_BASE.approvedOn)}; NOP amounts current` },
    { ok: true, text: 'Risk Officer role held by 2 users (four-eyes possible)' },
  ];
}

/* ---------- dashboards ---------- */

// credit limits with an amount, for the Limit Utilisation and Limit Watch cards (in NGN)
export const limitWatch = (limits = limitStore.getAll()) =>
  limits
    .filter((r) => isLiveLimit(r) && lineOf(r) && ['counterparty', 'group', 'country'].includes(panelKeyOf(findLimitType(r.typeCode))))
    .map((r) => ({ id: r.id, name: objectOf(r), type: typeName(r.typeCode), limit: toNgn(lineOf(r), ccyOf(r)), used: toNgn(r.used, ccyOf(r)) }));

