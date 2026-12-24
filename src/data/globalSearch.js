/*
 * The top bar's search: everything that can be opened, as one list of { id, kind, title, sub, to, words }.
 * Built when the search opens, from the menu and from each module's own records, so it is always current.
 */
import { navigationFor } from '../config/navigation.js';
import { STATIC_DATA_GROUPS } from '../config/staticData.js';
import { BP_BASE } from '../config/businessProcess.js';
import { decisionViewPath, rulePath } from '../config/businessRules.js';
import { batchPath, dealPath, findProduct } from '../config/dealProducts.js';
import { LIMIT_BASE } from '../config/limits.js';
import { MESSAGING_BASE } from '../config/messaging.js';
import { ACCOUNTS_BASE } from '../hooks/useAccountActions.jsx';
import { AI_BASE } from '../hooks/useAdditionalInfoActions.jsx';
import { BOOKS_BASE } from '../hooks/useBookActions.jsx';
import { CALENDAR_BASE } from '../hooks/useCalendarActions.jsx';
import { CONTACT_BASE } from '../hooks/useContactActions.jsx';
import { COUNTRY_BASE } from '../hooks/useCountryActions.jsx';
import { CURRENCY_BASE } from '../hooks/useCurrencyActions.jsx';
import { LE_BASE } from '../hooks/useEntityActions.jsx';
import { PAIRS_BASE } from '../hooks/usePairActions.jsx';
import { accountsStore } from './accounts.js';
import { EVENT_NEW_PATH, ROLE_NEW_PATH, rolePath, roleGlSummary, RULE_NEW_PATH, accEventPath, accEventsSnapshot, findAccEvent, rulePath as postingRulePath, ruleAppliesTo, ruleEntriesText } from './accEvents.js';
import { accrualStore, componentPath } from './accruals/store.js';
import { allAttributes } from './additionalInfo.js';
import { ROLES_BASE, USERS_BASE } from './adminAccess.js';
import { auditPath } from './audit/config.js';
import { DEF_LIST, recordPath } from './products/index.js';
import { auditStore, records as auditRecords } from './audit/store.js';
import { batchesStore } from './batchDeals.js';
import { BP_KINDS, BP_KIND_INFO, bpItemPath, bpItems } from './bpLibrary.js';
import { runPath, runsSnapshot } from './bpRuns.js';
import { isSetUp, workflowName, workflowPath, workflowStatus, workflowsSnapshot } from './bpWorkflows.js';
import { getBrRules, liveVersion } from './businessRules.js';
import { calPath } from './calendars/config.js';
import { calStore } from './calendars/store.js';
import { CASH_FLOW_BASE, allTemplates as cftList, cfType, cftPath } from './cashflowTemplates.js';
import { ratePath } from './rates/config.js';
import { rateStore } from './rates/store.js';
import { allContacts } from './contacts.js';
import { countriesStore } from './countries.js';
import { currenciesStore } from './currencies.js';
import { pairsStore } from './currencyPairs.js';
import { DASHBOARDS_BASE } from './dashboards.js';
import { dealsStore } from './deals.js';
import { calendarsStore } from './holidayCalendars.js';
import { entitiesStore, findEntity } from './legalEntities.js';
import { limitStore } from './limits.js';
import { EXC_BASE, exceptionsStore } from './messaging/exceptions.js';
import { incomingStore } from './messaging/incoming.js';
import { outgoingPath, outgoingStore } from './messaging/outgoing.js';
import { notifyPath, notifyStore } from './notifications/store.js';
import { SETTLEMENT_BASE, ssisStore } from './settlement.js';
import { rolesStore } from './systemRoles.js';
import { TEAMS_BASE } from './teams.js';
import { allTradingBooks } from './tradingBooks.js';
import { fullName, usersStore } from './users.js';

// the groups, in the order they show
export const KINDS = [
  ['page', 'Pages'],
  ['create', 'Create'],
  ['deal', 'Deals'],
  ['entity', 'Legal Entities'],
  ['account', 'Accounts'],
  ['product', 'Products'],
  ['limit', 'Limits'],
  ['rule', 'Business Rules'],
  ['process', 'Business Process'],
  ['message', 'Messages'],
  ['settlement', 'Settlement'],
  ['accrual', 'Accruals'],
  ['notify', 'Notifications'],
  ['static', 'Static Data'],
  ['calendar', 'Calendars'],
  ['people', 'People and Roles'],
  ['audit', 'Audit'],
  ['accounting', 'Accounting'],
  ['dashboard', 'Dashboards'],
].map(([id, label]) => ({ id, label }));

const NEW = [
  ['New Accounting Event', EVENT_NEW_PATH],
  ['New Posting Rule', RULE_NEW_PATH],
  ['New Account Role', ROLE_NEW_PATH],
  ['New Cash Flow Template', `${CASH_FLOW_BASE}/new`],
  ['New Account', `${ACCOUNTS_BASE}/new`],
  ['New Legal Entity', `${LE_BASE}/new`],
  ['New Contact', `${CONTACT_BASE}/new`],
  ['New Country', `${COUNTRY_BASE}/new`],
  ['New Currency', `${CURRENCY_BASE}/new`],
  ['New Currency Pair', `${PAIRS_BASE}/new`],
  ['New Trading Book', `${BOOKS_BASE}/new`],
  ['New Holiday Calendar', `${CALENDAR_BASE}/new`],
  ...DEF_LIST.map((d) => [`New ${d.one}`, `${d.base}/new`, 'product']),
  ['New Limit', `${LIMIT_BASE}/new`],
  ['New Standard Settlement Instruction', `${SETTLEMENT_BASE}/ssi/new`, 'ssi'],
  ['New Queue', `${BP_BASE}/queues/new`],
  ['New Checklist Item', `${BP_BASE}/checklist-items/new`],
  ['New Transformation Rule', `${BP_BASE}/transformation-rules/new`],
  ['New Outgoing Message', `${MESSAGING_BASE}/outgoing/new`, 'swift'],
  ['New Accruing Component', componentPath('new')],
  ['New Adhoc Message', notifyPath.newAdhoc],
  ['New Campaign', `${notifyPath.overview.replace('overview', 'campaigns')}/new`],
  ['New Dashboard', `${DASHBOARDS_BASE}/new`],
  ['New User', `${USERS_BASE}/new`],
  ['New Role', `${ROLES_BASE}/new`],
  ['Raise Finding', auditPath.newFinding()],
];

// every page on the menu, with where it sits: Configuration › Limits › Limit Monitoring
function pages() {
  const out = [];
  const add = (title, to, trail) => to && out.push({ kind: 'page', title, sub: trail.join(' › ') || 'Main menu', to, words: trail.join(' ') });
  for (const g of navigationFor()) {
    if (!g.children) add(g.label, g.to, []);
    else
      for (const c of g.children) {
        if (c.children) c.children.forEach((k) => add(k.label, k.to, [g.label, c.label]));
        else if (g.id !== 'static-data') add(c.label, c.to, [g.label]);
      }
  }
  STATIC_DATA_GROUPS.forEach((g) => g.tables.forEach((t) => add(t.label, t.to, ['Static Data', g.label])));
  add('Inbox', '/inbox', []);
  add('Dashboard', '/home?tab=dashboard', ['Home']);
  return out;
}

const live = (list) => list.filter((x) => !x.retired);
// the list in a store whose state is either the list itself or an object holding it
const listIn = (s) => (Array.isArray(s) ? s : (Object.values(s).find(Array.isArray) ?? []));

/** Everything that can be found. `extra`: lists only a hook can read ({ teams, dashboards, transfers }). */
export function buildIndex({ teams = [], dashboards = [], transfers = [] }) {
  const out = [...pages(), ...NEW.map(([title, to, words]) => ({ kind: 'create', title, sub: 'Create', to, words }))];
  const add = (kind, title, sub, to, ...words) => title && to && out.push({ kind, title: String(title), sub: [sub].flat().filter(Boolean).join(' · '), to, words: words.filter(Boolean).join(' ') });
  // one module failing to list its records must not stop the search
  const from = (fn) => {
    try {
      fn();
    } catch {
      /* that module has nothing to search right now */
    }
  };

  from(() => accEventsSnapshot().events.forEach((e) => add('accounting', e.name, ['Accounting event', e.key, e.category, e.status], accEventPath(e.key), e.description, e.sentBy, ...e.amounts.map((x) => x.name))));
  from(() => accEventsSnapshot().rules.forEach((r) => add('accounting', r.name, ['Posting rule', r.id, r.product, r.status], postingRulePath(r.id), findAccEvent(r.event)?.name, ruleAppliesTo(r), ruleEntriesText(r))));
  from(() => accEventsSnapshot().roles.forEach((r) => add('accounting', r.name, ['Account role', r.code, r.status], rolePath(r.code), r.description, roleGlSummary(r))));
  from(() => dealsStore.getAll().forEach((d) => add('deal', d.ref, [findProduct(d.productId)?.label ?? findProduct(d.productId)?.name, d.counterpartyName, d.status], dealPath(d.ref), d.currency, d.createdBy)));
  from(() => batchesStore.getAll().forEach((b) => add('deal', b.ref, ['Batch', b.product, b.subType, b.status], batchPath(b.ref), b.fileName, b.uploadedBy)));
  from(() => live(entitiesStore.getAll()).forEach((e) => add('entity', e.fullName, [e.shortName, e.leId, e.countryOfResidence], `${LE_BASE}/${e.id}`, e.typeCode)));
  from(() => live(allContacts()).forEach((c) => add('entity', [c.firstName, c.lastName].filter(Boolean).join(' ') || c.id, ['Contact', c.contactType, findEntity(c.entityId)?.fullName], `${CONTACT_BASE}/${c.id}`, c.id, c.email)));
  from(() => allAttributes().forEach((a) => add('entity', a.attributeValue, [a.attributeType, findEntity(a.entityId)?.fullName], `${AI_BASE}/${a.id}`, a.id)));
  from(() => live(accountsStore.getAll()).forEach((a) => add('account', a.name, [a.accountId, a.number, a.currency], `${ACCOUNTS_BASE}/${a.id}`, a.glAccount, a.accountType)));
  from(() => rateStore.get().types.forEach((t) => add('static', t.name || t.key, ['Rate type', t.key, t.family], ratePath.type(t.key), t.unit, t.owner)));
  from(() => limitStore.getAll().forEach((l) => add('limit', l.name || l.id, [l.id, l.currency, l.control], `${LIMIT_BASE}/${l.id}`, l.counterparty, l.owner)));
  from(() =>
    getBrRules().forEach((r) => {
      add('rule', r.name, [r.key, r.domain, r.module], rulePath(r.key), r.question, r.owner);
      (liveVersion(r) ?? r.versions?.[0])?.decisions?.forEach((d) => add('rule', d.name, ['Decision', r.name], decisionViewPath(r.key, d.id), d.description));
    })
  );
  from(() => workflowsSnapshot().filter(isSetUp).forEach((w) => add('process', workflowName(w), ['Workflow', w.code, workflowStatus(w)], workflowPath(w.id))));
  from(() => BP_KINDS.filter((k) => k !== 'decisionRule').forEach((k) => bpItems(k).forEach((x) => add('process', x.name, [BP_KIND_INFO[k].label, x.id, x.status], bpItemPath(k, x.id)))));
  from(() => runsSnapshot().forEach((r) => add('process', r.ref, ['Workflow run', r.status], runPath(r.id), r.id, r.customer, r.item)));
  from(() => listIn(incomingStore.get()).forEach((m) => add('message', m.reference ?? m.id, ['Incoming', m.messageType, m.counterpartyBank, m.status], `${MESSAGING_BASE}/incoming/${encodeURIComponent(m.id)}`, m.messageName, m.instrumentReference)));
  from(() => listIn(outgoingStore.get()).forEach((m) => add('message', m.reference ?? m.id, ['Outgoing', m.messageType, m.counterpartyBank, m.status], outgoingPath(m.id), m.messageName, m.instrumentReference)));
  from(() => listIn(exceptionsStore.get()).forEach((x) => add('message', x.id, ['Exception', x.counterparty, x.status], `${EXC_BASE}/${x.id}`, x.dealRef, x.cause)));
  from(() => live(ssisStore.getAll()).forEach((x) => add('settlement', x.id, ['Standard settlement instruction', x.beneficiary, x.currency], `${SETTLEMENT_BASE}/ssi/${x.id}`, x.comment, 'ssi')));
  from(() => transfers.forEach((t) => add('settlement', t.id, ['Transfer', t.counterparty, t.currency, t.valueDate], `${SETTLEMENT_BASE}/transfers/${t.id}`, t.trade, t.type)));
  from(() => accrualStore.get().components.forEach((c) => add('accrual', c.name, [c.instrument, c.customer, c.ccy], componentPath(c.id), c.type)));
  from(() => {
    const s = notifyStore.get();
    s.types.forEach((t) => add('notify', t.description, ['Type', t.code], notifyPath.type(t.code)));
    s.templates.forEach((t) => add('notify', t.name, ['Template', t.code ?? t.key], notifyPath.template(t.key)));
    s.cmps.forEach((c) => add('notify', c.name, ['Campaign', c.id, c.status], `${notifyPath.overview.replace('overview', 'campaigns')}/${c.id}`));
  });
  from(() => live(countriesStore.getAll()).forEach((c) => add('static', c.name, ['Country', c.iso2], `${COUNTRY_BASE}/${c.id}`)));
  from(() => live(currenciesStore.getAll()).forEach((c) => add('static', c.code, ['Currency', c.name], `${CURRENCY_BASE}/${c.id}`)));
  from(() => live(pairsStore.getAll()).forEach((c) => add('static', `${c.base}/${c.quote}`, 'Currency pair', `${PAIRS_BASE}/${c.id}`)));
  from(() => live(allTradingBooks()).forEach((b) => add('static', b.name, ['Trading book', b.id, b.baseCurrency], `${BOOKS_BASE}/${b.id}`, b.businessActivity)));
  from(() => live(calendarsStore.getAll()).forEach((c) => add('calendar', c.name, ['Holiday calendar', c.code, c.city], `${CALENDAR_BASE}/${c.id}`)));
  from(() => calStore.get().calendars.forEach((c) => add('calendar', c.name, ['Calendar', c.code, c.kind], calPath.view(c.code))));
  from(() => cftList().forEach((t) => add('product', t.code, ['Cash flow template', t.name, cfType(t.type)?.label], cftPath(t.id))));
  from(() => live(usersStore.getAll()).forEach((u) => add('people', fullName(u), ['User', u.username, u.branch], `${USERS_BASE}/${u.id}`, u.email)));
  from(() => live(rolesStore.getAll()).forEach((r) => add('people', r.name, ['Role', r.id], `${ROLES_BASE}/${r.id}`, r.comment)));
  from(() => teams.forEach((t) => add('people', t.name, ['Desk', t.alias], `${TEAMS_BASE}/${t.id}`, t.description)));
  from(() => {
    const s = auditStore.get();
    auditRecords(s).forEach((r) => add('audit', r.ref, ['Entity trail', r.type, r.name], auditPath.entity(r.ref)));
    s.findings.forEach((f) => add('audit', f.id, ['Finding', f.title, f.status], auditPath.finding(f.id), f.owner));
  });
  from(() => DEF_LIST.forEach((d) => d.store.getAll().forEach((r) => add('product', r.v.name || r.v.code, [d.one, r.id, r.v.code || r.v.isin], recordPath(d, r.id)))));
  from(() => dashboards.forEach((d) => add('dashboard', d.name, ['Dashboard', d.id], `${DASHBOARDS_BASE}/${d.id}`)));

  const seen = new Set();
  return out
    .map((x) => ({ ...x, id: plain(`${x.kind} ${x.title} ${x.to}`).replace(/[^a-z0-9]+/g, '-') }))
    .filter((x) => !seen.has(x.id) && seen.add(x.id))
    .map((x) => ({ ...x, t: plain(x.title), s: plain(x.sub), w: plain(x.words ?? '') }))
    // a piece of additional information is found by its own value, not by the entity it belongs to
    .map((x) => (x.to.startsWith(`${AI_BASE}/`) ? { ...x, s: '' } : x));
}

// lower case, no accents, so "nestle" finds "Nestlé"
export const plain = (v) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
const tight = (v) => v.replace(/[^a-z0-9]/g, '');

// how well one item answers what was typed; 0 = not at all. Every word typed must be found somewhere
function score(x, q, words) {
  let total = 0;
  for (const w of words) {
    if (x.t === w) total += 120;
    else if (x.t.startsWith(w)) total += 80;
    else if (x.t.split(/[^a-z0-9]+/).some((p) => p.startsWith(w))) total += 60;
    else if (x.t.includes(w)) total += 40;
    else if (x.s.split(/[^a-z0-9]+/).some((p) => p.startsWith(w))) total += 25;
    else if (x.s.includes(w)) total += 18;
    else if (x.w.includes(w)) total += 8;
    // a reference typed without its slashes: FXS20260000123
    else if (tight(w).length > 3 && tight(x.t).includes(tight(w))) total += 50;
    else return 0;
  }
  if (x.t === q) total += 200;
  else if (x.t.startsWith(q)) total += 60;
  return total / words.length + (x.kind === 'page' ? 6 : 0);
}

/** → [{ kind, label, best, items }], the best group first */
export function search(index, text) {
  const q = plain(text).trim();
  if (!q) return [];
  const words = q.split(/\s+/);
  const groups = new Map();
  for (const x of index) {
    const n = score(x, q, words);
    if (!n) continue;
    const g = groups.get(x.kind) ?? { kind: x.kind, label: KINDS.find((k) => k.id === x.kind).label, best: 0, items: [] };
    g.items.push({ ...x, n });
    g.best = Math.max(g.best, n);
    groups.set(x.kind, g);
  }
  const order = KINDS.map((k) => k.id);
  return [...groups.values()]
    .map((g) => ({ ...g, items: g.items.sort((a, b) => b.n - a.n || a.title.length - b.title.length || a.title.localeCompare(b.title)) }))
    .sort((a, b) => b.best - a.best || order.indexOf(a.kind) - order.indexOf(b.kind));
}

/* ---------- what was opened from the search lately (this visit) ---------- */
let recent = [];
export const recentItems = () => recent;
export const remember = (x) => {
  recent = [x, ...recent.filter((r) => r.id !== x.id)].slice(0, 5);
};
