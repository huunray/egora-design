// Configuration › Products: the reference records products point at, and the lists their fields offer.
import { activeCurrencies, currenciesStore } from '../currencies.js';
import { pairLabel, pairsStore } from '../currencyPairs.js';
import { calendarsStore } from '../holidayCalendars.js';
import { entitiesStore, findEntity } from '../legalEntities.js';
import { productMethodCodes } from '../settlement.js';
import { allTradingBooks } from '../tradingBooks.js';
import { allTeams } from '../teams.js';
import { lk } from './core.js';
import { SOURCES } from '../rates/engine.js';

const R = (id, name, o = {}) => ({ id, name, status: 'Active', ...o });

/* ---------- who ---------- */
export const REGIMES = ['Conventional', 'Non-interest window', 'Full non-interest'];
export const CP_TYPES = ['Financial Institution', 'Central Bank', 'Corporate', 'SME', 'Individual'];
export const CUSTOMER_TYPES = ['Corporate', 'SME', 'Individual'];
const TYPE_OF = { BANK: 'Financial Institution', '0001': 'Central Bank', CORP: 'Corporate', IND: 'Individual' };
export const cpTypeOf = (id) => TYPE_OF[findEntity(id)?.typeCode] ?? 'Financial Institution';
export const counterparties = () => entitiesStore.getAll().filter((e) => ['BANK', '0001', 'CORP', 'IND'].includes(e.typeCode) && e.status === 'Active' && !['MERISTEM', 'MERISTEM-WM', 'EGORA'].includes(e.shortName));
export const cpByShort = (s) => entitiesStore.getAll().find((e) => e.shortName === s)?.id ?? '';
export const cpShort = (id) => findEntity(id)?.shortName ?? id;
export const bankEntities = () => entitiesStore.getAll().filter((e) => ['MERISTEM', 'MERISTEM-WM'].includes(e.shortName));
export const SIGN_OFFS = ['Treasury', 'Finance', 'Compliance', 'Risk', 'Operations', 'Legal'];
const entityLk = (title, items) => lk(title, items, { label: (e) => e.fullName, describe: (e) => e.shortName, columns: [{ key: 'shortName', header: 'Short name' }, { key: 'fullName', header: 'Full name' }, { key: 'typeCode', header: 'Type' }], search: (e) => `${e.shortName} ${e.fullName}` });
export const LK_CPTY = entityLk('Counterparty', counterparties);
export const LK_BANKS = entityLk('Bank', () => counterparties().filter((e) => ['BANK', '0001'].includes(e.typeCode)));
export const LK_ENTITY = entityLk('Legal Entity', bankEntities);
export const LK_SIGN = lk('Required Sign-offs', () => SIGN_OFFS.map((id) => ({ id, name: id })), { describe: () => 'Signs off the settings before they are submitted' });
export const LK_TEAM = lk('Team', allTeams, { label: (t) => t.name, describe: (t) => t.description, columns: [{ key: 'name', header: 'Team' }, { key: 'description', header: 'Description' }], search: (t) => `${t.name} ${t.alias}` });
export const LK_BOOKS = lk('Trading Book', allTradingBooks, { label: (b) => b.name, describe: (b) => b.id, columns: [{ key: 'id', header: 'Book' }, { key: 'name', header: 'Name' }, { key: 'accountingCategory', header: 'Category' }], search: (b) => `${b.id} ${b.name}` });

/* ---------- currencies, calendars, pairs ---------- */
export const calendarOf = (ccy) => {
  const c = currenciesStore.getAll().find((x) => x.code === ccy);
  const cal = calendarsStore.getAll().find((x) => x.id === c?.holiday);
  return cal?.status === 'Active' ? cal : null;
};
export const currencyCodes = () => activeCurrencies().map((c) => c.code);
export const currencyError = (list = []) => (list.some((c) => !currencyCodes().includes(c) || !calendarOf(c)) ? 'Currency is inactive or missing a holiday calendar' : null);
export const pairNames = () => pairsStore.getAll().filter((p) => p.status === 'Active').map(pairLabel);
export const pairOf = (name) => pairsStore.getAll().find((p) => pairLabel(p) === name);
export const pairOk = (name) => {
  const p = pairOf(name);
  return Boolean(p && p.status === 'Active' && p.spotDays != null && calendarOf(p.base) && calendarOf(p.quote));
};
const ccyName = (code) => activeCurrencies().find((c) => c.code === code)?.name ?? code;
export const LK_PAIRS = lk(
  'Currency Pairs',
  () =>
    pairNames().map((id) => {
      const [base, quote] = id.split('/');
      return { id, name: `${ccyName(base)} / ${ccyName(quote)}`, spot: `Spot T+${pairOf(id).spotDays}` };
    }),
  { flags: (r) => r.id.split('/'), describe: (r) => `${r.name} · ${r.spot}` }
);
export const LK_CCY = lk('Currencies', () => activeCurrencies().map((c) => ({ id: c.code, name: c.name })), { flags: (r) => [r.id] });
export const cashMethods = (keep) => productMethodCodes('CASH', keep);
export const secMethods = (keep) => productMethodCodes('SECURITY', keep);
export const METHOD_INFO_CASH = 'How the cash legs of this product’s deals may be paid, such as RTGS, SWIFT through a correspondent, or netting. A deal offers only the methods chosen here; its settlement instruction and payment message follow the method picked on the deal. The list comes from Static Data › Domain Data › Settlement Method (active cash methods only).';
export const METHOD_INFO_SEC = 'How the securities of this product’s deals are delivered, such as delivery versus payment through the CSD or free of payment. It decides the settlement instruction and the securities message sent for each deal, and whether cash and securities must move together. The list comes from Static Data › Domain Data › Settlement Method (active securities methods only).';

/* ---------- accounting ---------- */
export const PROFIT_CENTRES = [R('PC_TREASURY', 'Treasury'), R('PC_FX', 'FX desk'), R('PC_MM', 'Money market desk'), R('PC_FI', 'Fixed income desk')];
export const LK_PC = lk('Profit Centre', () => PROFIT_CENTRES);
export const BOOKS = ['IFRS', 'Regulatory', 'Tax', 'Management'];
// accounting templates: family, and the type or direction they fit
export const TEMPLATES = [
  R('ACT_FX_SPOT_01', 'FX spot', { family: 'fx', fits: 'Spot' }),
  R('ACT_FX_FWD_01', 'FX outright forward', { family: 'fx', fits: 'Forward' }),
  R('ACT_FX_SWAP_01', 'FX swap', { family: 'fx', fits: 'Swap' }),
  R('ACT_FX_NDF_01', 'Non-deliverable forward', { family: 'fx', fits: 'NDF' }),
  R('ACT_FX_NDS_01', 'Non-deliverable swap', { family: 'fx', fits: 'NDS' }),
  R('ACT_FX_FWD_00', 'FX forward (old)', { family: 'fx', fits: 'Forward', status: 'Inactive' }),
  R('ACT_MM_PLC_01', 'Placement', { family: 'mm', fits: 'Placement' }),
  R('ACT_MM_TKG_01', 'Taking', { family: 'mm', fits: 'Taking' }),
  R('ACT_MM_CALL_PLC', 'Call placement', { family: 'mm', fits: 'Placement', call: true }),
  R('ACT_MM_CALL_TKG', 'Call taking', { family: 'mm', fits: 'Taking', call: true }),
  R('ACT_MM_NIB_01', 'Non-interest investment', { family: 'mm', fits: 'Taking' }),
  R('ACT_MM_PLC_00', 'Placement (old)', { family: 'mm', fits: 'Placement', status: 'Inactive' }),
  R('ACT_REPO_01', 'Repo', { family: 'repo', fits: 'Repo' }),
  R('ACT_RREPO_01', 'Reverse repo', { family: 'repo', fits: 'Reverse repo' }),
  R('ACT_REPO_00', 'Repo (old)', { family: 'repo', fits: 'Repo', status: 'Inactive' }),
  R('ACT_CHG_01', 'Charges and fees', { family: 'charge' }),
  R('ACT_COM_01', 'Commissions', { family: 'charge' }),
  R('ACT_TAX_01', 'Taxes', { family: 'charge' }),
  R('ACT_CHG_00', 'Charges (old)', { family: 'charge', status: 'Inactive' }),
  R('ACT_DI_AC_01', 'Debt at amortised cost', { family: 'debt', fits: 'AC' }),
  R('ACT_DI_FVOCI_01', 'Debt at FVOCI', { family: 'debt', fits: 'FVOCI' }),
  R('ACT_DI_FVTPL_01', 'Debt at FVTPL', { family: 'debt', fits: 'FVTPL' }),
  R('ACT_DI_AC_00', 'Debt at amortised cost (old)', { family: 'debt', fits: 'AC', status: 'Inactive' }),
];
export const POSTING_RULES = [R('PR_STD_A', 'Standard set A'), R('PR_STD_B', 'Standard set B'), R('PR_CUSTOM_01', 'Custom 01'), R('PR_OLD_01', 'Old 01', { status: 'Inactive' })];
export const LK_TEMPLATE = (family) => lk('Accounting Template', () => TEMPLATES.filter((t) => t.family === family));
export const template = (id) => TEMPLATES.find((t) => t.id === id);
export const postingOptions = [{ value: '', label: 'Standard rule' }, ...POSTING_RULES.map((r) => ({ value: r.id, label: `${r.id} ${r.name}` }))];
// one row per posting event of the type
export const eventRows = (events, had = []) => events.map(([code, name]) => ({ event: code, name, rule: had.find((x) => x.event === code)?.rule ?? '' }));
export const postingError = (rows = [], code) => (rows.some((r) => r.rule && POSTING_RULES.find((p) => p.id === r.rule)?.status !== 'Active') ? `Posting rule selected is inactive (${code})` : null);
export const EVENT_COLUMNS = [{ type: 'ro', key: 'event', label: 'Event' }, { type: 'ro', key: 'name', label: 'What happens' }, { type: 'sel', key: 'rule', label: 'Posting rule', options: postingOptions }];
export const WHT_CODES = [R('WHT_INT_10', 'Withholding tax on interest, 10%'), R('WHT_CPN_10', 'Withholding tax on coupons, 10%'), R('WHT_OLD', 'Withholding tax (old)', { status: 'Inactive' })];
export const LK_WHT = lk('WHT Code', () => WHT_CODES);

/* ---------- market data ---------- */
// the sources set up under Configuration › Rate Sources (FMDQ, Refinitiv, Bloomberg, CBN, Manual entry)
// each provider's own mark (public/logos, from their official sites, 16 Dec 2026); Refinitiv is now part of LSEG
const LOGO = (f) => `${import.meta.env.BASE_URL}logos/${f}`;
export const SOURCE_LOGOS = { FMDQ: LOGO('fmdq.svg'), REFINITIV: LOGO('lseg.svg'), LSEG: LOGO('lseg.svg'), BLOOMBERG: LOGO('bloomberg.ico'), CBN: LOGO('cbn.png') };
export const RATE_SOURCES = SOURCES.map((x) => R(x.key, x.name, { provides: x.provides, logo: SOURCE_LOGOS[x.key] }));
// the lookup shows the provider's name in bold, its code in a chip and what it supplies underneath
export const LK_RATE_SOURCE = lk('Rate Source', () => RATE_SOURCES, { label: (r) => r.name, describe: (r) => r.provides });
export const FIXING_SOURCES = [R('FMDQ_NAFEX', 'FMDQ NAFEX fixing', { logo: SOURCE_LOGOS.FMDQ }), R('WMR_4PM', 'WM/R 4 PM London', { logo: SOURCE_LOGOS.LSEG })];
export const LK_FIXING = lk('Fixing Source', () => FIXING_SOURCES, { label: (r) => r.name, describe: (r) => r.id.replace(/_/g, ' ') });
export const INDICES = [R('NIBOR_3M', 'NIBOR 3 months'), R('SOFR_3M', 'SOFR 3 months'), R('SONIA_3M', 'SONIA 3 months'), R('LIBOR_3M', 'LIBOR 3 months', { status: 'Inactive' })];
export const LK_INDEX = lk('Reference Index', () => INDICES);
export const PRICE_SOURCES = [R('FMDQ_LIST', 'FMDQ quotations list', { logo: SOURCE_LOGOS.FMDQ }), R('CSD_PRICES', 'CSD prices')];
export const PROFIT_POOLS = [R('POOL_GENERAL', 'General investment pool'), R('POOL_SPECIAL', 'Special investment pool')];
export const LK_POOL = lk('Profit Pool', () => PROFIT_POOLS);

/* ---------- shared choices ---------- */
export const DAY_COUNTS = ['ACT/365 Fixed', 'ACT/360', '30/360'];
export const BUSINESS_DAYS = ['Following', 'Modified Following', 'Preceding', 'Unadjusted'];
export const BACKDATED = ['Not allowed', 'Within a set window', 'Allowed'];
export const APPROVAL_RULE = ['Always', 'Above threshold', 'Not needed'];
export const FREQ = ['Monthly', 'Quarterly', 'Half-yearly', 'Yearly'];
export const ROUNDING = ['Half up, 2 decimals', 'Down, 2 decimals', 'Up, 2 decimals'];
export const IFRS9 = ['Amortised cost', 'FVOCI', 'FVTPL'];
export const ACCRUAL_FREQ = ['Daily', 'Monthly'];
export const BLOCK_OR = ['Block', 'Approver sign-off'];
export const AMENDABLE_FIELDS = ['Counterparty SSI', 'Our SSI', 'Maturity instruction', 'Deal notes', 'Confirmation method', 'Dealing method'];
export const AMOUNT_COLUMNS = (v) => [
  { type: 'sel', key: 'ccy', label: 'Currency', options: () => v },
  { type: 'num', key: 'min', label: 'Minimum' },
  { type: 'num', key: 'max', label: 'Maximum' },
  { type: 'num', key: 'senior', label: 'Senior approval above' },
];
export const timeError = (t) => (t && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? 'Enter a time as HH:MM' : null);
export const wholeError = (v, lo, hi, msg) => (v !== '' && v != null && (!/^-?\d+$/.test(String(v)) || Number(v) < lo || Number(v) > hi) ? msg : null);
