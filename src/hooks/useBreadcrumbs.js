import { matchPath, useLocation } from 'react-router-dom';
import { domainTitleById } from '../data/domains.js';
import { NAV_ROUTES, SETTLEMENT_BASE, SETTLEMENT_SECTIONS, accountingSectionAt, settlementSectionAt } from '../config/navigation.js';
import { SETTLEMENT_ENTITIES } from '../config/settlementEntities.jsx';
import { useTransfers } from '../data/settlement.js';
import { STATIC_DATA_GROUPS } from '../config/staticData.js';
import { useAccounts } from '../data/accounts.js';
import { useCountries } from '../data/countries.js';
import { useCurrencies } from '../data/currencies.js';
import { useCalendars } from '../data/holidayCalendars.js';
import { pairLabel, usePairs } from '../data/currencyPairs.js';
import { formatDay } from '../utils/format.js';
import { useAppVersion } from '../state/appVersion.js';
import { ACCOUNTS_BASE } from './useAccountActions.jsx';
import { COUNTRY_BASE } from './useCountryActions.jsx';
import { CALENDAR_BASE } from './useCalendarActions.jsx';
import { useLegalEntities } from '../data/legalEntities.js';
import { LE_BASE } from './useEntityActions.jsx';
import { BOOKS_BASE } from './useBookActions.jsx';
import { AI_BASE } from './useAdditionalInfoActions.jsx';
import { CASH_FLOW_BASE, findTemplate as findCfTemplate } from '../data/cashflowTemplates.js';
import { CONTACT_BASE } from './useContactActions.jsx';
import { findAttribute } from '../data/additionalInfo.js';
import { findContact } from '../data/contacts.js';
import { useTradingBooks } from '../data/tradingBooks.js';
import { AUDIT_BASE, AUTHORITIES_BASE, ROLES_BASE, USERS_BASE } from '../data/adminAccess.js';
import { findRoleView, findUserView, useStaged } from '../data/adminStaging.js';
import { findRole, useSystemRoles } from '../data/systemRoles.js';
import { BOOK_AUTHORITY_BASE } from '../data/bookAuthorities.js';
import { WORKFLOW_AUTHORITY_BASE } from '../data/workflowAuthorities.js';
import { findUser, useUsers } from '../data/users.js';
import { TEAMS_BASE, findTeam, useTeams } from '../data/teams.js';
import { findAuthority } from '../data/authorityRegistry.js';
import { findAuditRow } from '../data/auditTrail.js';
import { EOD_BASE, PYTHON_NEW, useEod } from '../data/eodSetup.js';
import { ACC_BASE, useAccounting } from '../data/accounting.js';
import { findAccEvent, findRole as findAccRole, findRule, useAccEvents } from '../data/accEvents.js';
import { BATCHES_BASE, DEALS_BASE, slugToRef } from '../config/dealProducts.js';
import { DASHBOARDS_BASE, useDashboards } from '../data/dashboards.js';
import { findTemplate } from '../config/dashboardCards.js';
import { useRules } from '../data/rulesEngine.js';
import useBpCrumbs from './useBpCrumbs.js';
import useLimitCrumbs from './useLimitCrumbs.js';
import useBrCrumbs from './useBrCrumbs.js';
import useMessagingCrumbs from './useMessagingCrumbs.js';
import useAccrualCrumbs from './useAccrualCrumbs.js';
import usePostingCrumbs from './usePostingCrumbs.js';
import useNotifyCrumbs from './useNotifyCrumbs.js';
import useFoCalendarCrumbs from './useFoCalendarCrumbs.js';
import useRateCrumbs from './useRateCrumbs.js';
import useAuditCrumbs from './useAuditCrumbs.js';
import useProductCrumbs from './useProductCrumbs.js';

const HOME = { label: 'Home', to: '/home' };
const STATIC_DATA = { label: 'Static Data', to: '/static-data' };
const ADMIN = { label: 'Administration' };
const accountList = (v1) => ({ label: v1 ? 'Account' : 'Account Definition', to: ACCOUNTS_BASE });
const COUNTRY_LIST = { label: 'Country Configuration', to: COUNTRY_BASE };
const CURRENCY_SECTION = '/static-data/currency';
const CURRENCY = { label: 'Currency', to: `${CURRENCY_SECTION}/currency-definition` };
const CURRENCY_TABLES = STATIC_DATA_GROUPS.find((g) => g.slug === 'currency').tables;

/**
 * Breadcrumb trail for the current page: [{ label, to? }]. The last item is the current page
 * and has no link. Items without `to` (e.g. sidebar group names) aren't pages themselves.
 */
export default function useBreadcrumbs() {
  const { pathname, search } = useLocation();
  const accounts = useAccounts();
  const countries = useCountries();
  const currencies = useCurrencies();
  const calendars = useCalendars();
  const legalEntities = useLegalEntities();
  const tradingBooks = useTradingBooks();
  const at = (p) => matchPath(p, pathname);
  const v1 = useAppVersion() === 'v1';
  const ACCOUNT_LIST = accountList(v1);
  const accountNumber = (id) => { const a = accounts.find((x) => x.id === id); return a ? (v1 ? a.number : a.accountId) : 'Not found'; };
  const countryName = (id) => countries.find((c) => c.id === id)?.name ?? 'Not found';
  const pairs = usePairs();

  // record names for each currency-section table
  const currencyRecord = {
    'currency-definition': (id) => currencies.find((c) => c.id === id)?.code,
    pairs: (id) => {
      const p = pairs.find((x) => x.id === id);
      return p && pairLabel(p);
    },
  };

  useSystemRoles();
  useUsers();
  useTeams();
  useStaged();
  const eod = useEod();
  const acc = useAccounting();
  useAccEvents();
  const dashboards = useDashboards();
  useRules();
  useTransfers();
  SETTLEMENT_ENTITIES.forEach((e) => e.use()); // eslint-disable-line react-hooks/rules-of-hooks
  // Business Process, Configuration › Limits and Configuration › Business Rules build their own trails below the menu entry
  const bpTrail = useBpCrumbs();
  const limitTrail = useLimitCrumbs();
  const brTrail = useBrCrumbs();
  const messagingTrail = useMessagingCrumbs();
  const accrualTrail = useAccrualCrumbs();
  const postingTrail = usePostingCrumbs();
  const notifyTrail = useNotifyCrumbs();
  const calendarTrail = useFoCalendarCrumbs();
  const rateTrail = useRateCrumbs();
  const auditTrail = useAuditCrumbs();
  const productTrail = useProductCrumbs();
  if (bpTrail) return bpTrail;
  if (limitTrail) return limitTrail;
  if (brTrail) return brTrail;
  if (messagingTrail) return messagingTrail;
  if (accrualTrail) return accrualTrail;
  if (postingTrail) return postingTrail;
  if (notifyTrail) return notifyTrail;
  if (calendarTrail) return calendarTrail;
  if (rateTrail) return rateTrail;
  if (auditTrail) return auditTrail;
  if (productTrail) return productTrail;

  if (at('/inbox')) return [HOME, { label: 'Inbox' }];
  if (at('/home')) return new URLSearchParams(search).get('tab') === 'dashboard' ? [HOME, { label: 'Dashboard' }] : [{ label: 'Home' }];

  // Operation › Deals (› New / New batch / reference › Edit / Amend), and the approver's Home › Workflow › reference
  // (the batch view page sits under Business Process: its trail is useBpCrumbs')
  const OPERATION = { label: 'Operation' };
  const DEALS = { label: 'Deals', to: DEALS_BASE };
  if (at(`${DEALS_BASE}/new`)) return [HOME, OPERATION, DEALS, { label: 'New' }];
  const dealEdit = at(`${DEALS_BASE}/:ref/edit`);
  if (dealEdit) return [HOME, OPERATION, DEALS, { label: slugToRef(dealEdit.params.ref), to: `${DEALS_BASE}/${dealEdit.params.ref}` }, { label: search.includes('amend=1') ? 'Amend' : 'Edit' }];
  const dealView = at(`${DEALS_BASE}/:ref`);
  if (dealView) return [HOME, OPERATION, DEALS, { label: slugToRef(dealView.params.ref) }];
  if (at(`${BATCHES_BASE}/new`)) return [HOME, OPERATION, DEALS, { label: 'New batch' }];
  const review = at('/workflow/deals/:ref') ?? at('/workflow/batch-deals/:ref');
  if (review) return [HOME, { label: 'Workflow', to: '/home' }, { label: slugToRef(review.params.ref) }];

  // Configuration › Dashboards › New (› template) / <dashboard>
  const DASHBOARDS = [HOME, { label: 'Configuration' }, { label: 'Dashboards', to: DASHBOARDS_BASE }];
  if (at(`${DASHBOARDS_BASE}/new`)) return [...DASHBOARDS, { label: 'New' }];
  const dashNew = at(`${DASHBOARDS_BASE}/new/:template`);
  if (dashNew) return [...DASHBOARDS, { label: 'New', to: `${DASHBOARDS_BASE}/new` }, { label: findTemplate(dashNew.params.template)?.name ?? 'Not found' }];
  const dashView = at(`${DASHBOARDS_BASE}/:id`);
  if (dashView) {
    const name = dashboards.find((d) => d.id === dashView.params.id)?.name ?? 'Not found';
    return search.includes('edit=1') ? [...DASHBOARDS, { label: name, to: `${DASHBOARDS_BASE}/${dashView.params.id}` }, { label: 'Edit' }] : [...DASHBOARDS, { label: name }];
  }

  // Configuration › Processing Cycle Setup › Python processor editor
  const EOD_SETUP = [HOME, { label: 'Configuration' }, { label: 'Processing Cycle Setup', to: `${EOD_BASE}?tab=processors` }];
  if (at(PYTHON_NEW)) return [...EOD_SETUP, { label: 'New Python processor' }];
  const pyEdit = at(`${EOD_BASE}/processors/python/:id`);
  if (pyEdit) return [...EOD_SETUP, { label: eod.processors.find((p) => p.id === pyEdit.params.id)?.displayName ?? 'Not found' }];
  const SCHEDULES = [HOME, { label: 'Configuration' }, { label: 'Processing Cycle Setup', to: EOD_BASE }, { label: 'Schedules', to: `${EOD_BASE}?tab=schedules` }];
  if (at(`${EOD_BASE}/schedules/new`)) return [...SCHEDULES, { label: 'New' }];
  const schedEdit = at(`${EOD_BASE}/schedules/:id/edit`);
  if (schedEdit) return [...SCHEDULES, { label: eod.schedules.find((s) => s.id === schedEdit.params.id)?.name ?? 'Not found' }, { label: 'Edit' }];
  // Configuration › Accounting › <tab> › <record> (› New / Edit)
  const ACC = [HOME, { label: 'Configuration' }, { label: 'Accounting', to: ACC_BASE }]; // Configuration › Accounting since 21 Dec 2026
  const accTrail = (seg, tab, label, find) => {
    const list = { label, to: `${ACC_BASE}?tab=${tab}` };
    if (at(`${ACC_BASE}/${seg}/new`)) return [...ACC, list, { label: 'New' }];
    const edit = at(`${ACC_BASE}/${seg}/:id/edit`);
    if (edit) return [...ACC, list, { label: find(edit.params.id) ?? 'Not found', to: `${ACC_BASE}/${seg}/${edit.params.id}` }, { label: 'Edit' }];
    const view = at(`${ACC_BASE}/${seg}/:id`);
    if (view) return [...ACC, list, { label: find(view.params.id) ?? 'Not found' }];
    return null;
  };
  const RULES = { label: 'Posting Rules', to: `${ACC_BASE}?tab=rules` };
  const RULE_TABS = [
    ['definition', 'definition', 'Rule Definition', (id) => acc.rules.find((r) => r.id === id)?.name],
    ['mapping', 'mapping', 'Rule Mapping', (id) => {
      const r = acc.rules.find((x) => x.lines.some((l) => l.id === id));
      const l = r?.lines.find((x) => x.id === id);
      return l && `${l.event} ${l.polarity} · ${r.name}`;
    }],
    ['book-mapping', 'books', 'Book Mapping', (id) => acc.rules.flatMap((r) => r.bookMappings).find((m) => m.id === id)?.name],
  ];
  for (const [seg, view, label, find] of RULE_TABS) {
    const list = { label, to: `${ACC_BASE}?tab=rules&view=${view}` };
    if (at(`${ACC_BASE}/rules/${seg}/new`)) return [...ACC, RULES, list, { label: 'New' }];
    const rec = at(`${ACC_BASE}/rules/${seg}/:id`);
    if (rec) return [...ACC, RULES, list, { label: find(rec.params.id) ?? 'Not found' }];
  }
  const accCrumbs =
    accTrail('books', 'books', 'Accounting Books', (id) => acc.books.find((b) => b.id === id)?.name) ??
    accTrail('events', 'events', 'Events', (id) => findAccEvent(decodeURIComponent(id))?.name) ??
    accTrail('rules', 'rules', 'Posting Rules', (id) => findRule(decodeURIComponent(id))?.name) ??
    accTrail('roles', 'roles', 'Account Roles', (id) => findAccRole(decodeURIComponent(id))?.name);
  if (accCrumbs) return accCrumbs;
  if (pathname === ACC_BASE) return [...ACC, { label: accountingSectionAt(pathname, search).label }];
  // Configuration › Settlement › <section> (› <tab>) › <record> / New
  const SET = [HOME, { label: 'Configuration' }, { label: 'Settlement', to: SETTLEMENT_BASE }];
  if (pathname === SETTLEMENT_BASE) return [...SET, { label: settlementSectionAt(pathname, search).label }];
  const trfView = at(`${SETTLEMENT_BASE}/transfers/:id`);
  if (trfView) return [...SET, { label: 'Transfer Workbench', to: `${SETTLEMENT_BASE}?tab=transfers` }, { label: trfView.params.id }];
  for (const e of SETTLEMENT_ENTITIES) {
    const section = SETTLEMENT_SECTIONS.find((s) => s.tab === e.tab);
    const trail = [...SET, { label: section.label, to: `${SETTLEMENT_BASE}?tab=${e.tab}` }, ...(e.view ? [{ label: e.title, to: e.listPath }] : [])];
    if (at(`${SETTLEMENT_BASE}/${e.seg}/new`)) return [...trail, { label: 'New' }];
    const rec = at(`${SETTLEMENT_BASE}/${e.seg}/:id`);
    if (rec) {
      const r = e.store.get(rec.params.id);
      return [...trail, { label: r ? e.name(r) : 'Not found' }];
    }
  }
  // Administration: Home › Administration › System Roles › <role> (› Edit / Configure Authority / Configure Books)
  const adminTrail = (base, listLabel, name, configures = [['configure', 'Configure Authority']]) => {
    const list = { label: listLabel, to: base };
    if (at(base)) return [HOME, ADMIN, { label: listLabel }];
    if (at(`${base}/new`)) return [HOME, ADMIN, list, { label: 'New' }];
    for (const [suffix, last] of [['edit', 'Edit'], ...configures]) {
      const m = at(`${base}/:id/${suffix}`);
      if (m) return [HOME, ADMIN, list, { label: name(m.params.id) ?? 'Not found', to: `${base}/${m.params.id}` }, { label: last }];
    }
    const view = at(`${base}/:id`);
    if (view) return [HOME, ADMIN, list, { label: name(view.params.id) ?? 'Not found' }];
    return null;
  };
  const adminCrumbs =
    adminTrail(ROLES_BASE, 'System Roles', (id) => findRoleView(id)?.name, [['configure', 'Configure Authority'], ['books', 'Configure Books']]) ??
    adminTrail(USERS_BASE, 'System Users', (id) => (findUserView(id) ?? findUser(id))?.username) ??
    adminTrail(AUTHORITIES_BASE, 'Authority', (code) => findAuthority(code)?.code) ??
    adminTrail(BOOK_AUTHORITY_BASE, 'Book Authority', (id) => findRole(id)?.name, [['configure', 'Configure Books']]) ??
    adminTrail(WORKFLOW_AUTHORITY_BASE, 'Workflow Authority', (id) => findRole(id)?.name, [['configure', 'Configure Workflows']]) ??
    adminTrail(AUDIT_BASE, 'Audits', (id) => findAuditRow(id)?.id) ??
    (at('/administration/policies') ? [HOME, ADMIN, { label: 'Security Policy' }] : null) ??
    adminTrail(TEAMS_BASE, 'Desks', (id) => findTeam(id)?.name);
  if (adminCrumbs) return adminCrumbs;

  if (at('/static-data')) {
    const group = STATIC_DATA_GROUPS.find((g) => g.slug === new URLSearchParams(search).get('group'));
    return group ? [HOME, STATIC_DATA, { label: group.label }] : [HOME, { label: 'Static Data' }];
  }

  // Account Definition: single table (the Account Type table now lives in Domain Data)
  if (at(ACCOUNTS_BASE)) return [HOME, STATIC_DATA, { label: ACCOUNT_LIST.label }];
  if (at(`${ACCOUNTS_BASE}/new`)) return [HOME, STATIC_DATA, ACCOUNT_LIST, { label: 'New' }];
  const accEdit = at(`${ACCOUNTS_BASE}/:id/edit`);
  if (accEdit) return [HOME, STATIC_DATA, ACCOUNT_LIST, { label: accountNumber(accEdit.params.id), to: `${ACCOUNTS_BASE}/${accEdit.params.id}` }, { label: 'Edit' }];
  const accView = at(`${ACCOUNTS_BASE}/:id`);
  if (accView) return [HOME, STATIC_DATA, ACCOUNT_LIST, { label: accountNumber(accView.params.id) }];

  // Trading Books: single table, records identified by Book ID
  const BOOK_LIST = { label: 'Trading Books', to: BOOKS_BASE };
  if (at(BOOKS_BASE)) return [HOME, { label: 'Configuration' }, { label: 'Trading Books' }];
  if (at(`${BOOKS_BASE}/new`)) return [HOME, { label: 'Configuration' }, BOOK_LIST, { label: 'New' }];
  const bookEdit = at(`${BOOKS_BASE}/:id/edit`);
  if (bookEdit) return [HOME, { label: 'Configuration' }, BOOK_LIST, { label: bookEdit.params.id, to: `${BOOKS_BASE}/${bookEdit.params.id}` }, { label: 'Edit' }];
  const bookView = at(`${BOOKS_BASE}/:id`);
  if (bookView) return [HOME, { label: 'Configuration' }, BOOK_LIST, { label: tradingBooks.find((x) => x.id === bookView.params.id)?.id ?? 'Not found' }];

  // Legal Entity: single table (the type list now lives in Domain Data)
  const ENTITY_LIST = { label: 'Legal Entity', to: LE_BASE };
  if (at(LE_BASE)) return [HOME, STATIC_DATA, { label: 'Legal Entity' }];
  if (at(`${LE_BASE}/new`)) return [HOME, STATIC_DATA, ENTITY_LIST, { label: 'New' }];
  const leEdit = at(`${LE_BASE}/:id/edit`);
  if (leEdit) return [HOME, STATIC_DATA, ENTITY_LIST, { label: legalEntities.find((e) => e.id === leEdit.params.id)?.shortName ?? 'Not found', to: `${LE_BASE}/${leEdit.params.id}` }, { label: 'Edit' }];
  const leView = at(`${LE_BASE}/:id`);
  if (leView) return [HOME, STATIC_DATA, ENTITY_LIST, { label: legalEntities.find((e) => e.id === leView.params.id)?.shortName ?? 'Not found' }];

  // Legal Entity › Additional Information and Contact (records opened from an entity add that entity before them)
  const fromEntity = legalEntities.find((e) => e.id === new URLSearchParams(search).get('from'));
  const LE_TRAIL = fromEntity ? [HOME, STATIC_DATA, ENTITY_LIST, { label: fromEntity.shortName, to: `${LE_BASE}/${fromEntity.id}` }] : [HOME, STATIC_DATA];
  const AI_LIST = { label: 'Additional Information', to: AI_BASE };
  if (at(AI_BASE)) return [HOME, STATIC_DATA, { label: 'Additional Information' }];
  if (at(`${AI_BASE}/new`)) return [...LE_TRAIL, AI_LIST, { label: 'New' }];
  const aiEdit = at(`${AI_BASE}/:id/edit`);
  if (aiEdit) return [...LE_TRAIL, AI_LIST, { label: findAttribute(aiEdit.params.id) ? aiEdit.params.id : 'Not found', to: `${AI_BASE}/${aiEdit.params.id}` }, { label: 'Edit' }];
  const aiView = at(`${AI_BASE}/:id`);
  if (aiView) return [...LE_TRAIL, AI_LIST, { label: findAttribute(aiView.params.id) ? aiView.params.id : 'Not found' }];
  const CONTACT_LIST = { label: 'Contact', to: CONTACT_BASE };
  if (at(CONTACT_BASE)) return [HOME, STATIC_DATA, { label: 'Contact' }];
  if (at(`${CONTACT_BASE}/new`)) return [...LE_TRAIL, CONTACT_LIST, { label: 'New' }];
  const ctEdit = at(`${CONTACT_BASE}/:id/edit`);
  if (ctEdit) return [...LE_TRAIL, CONTACT_LIST, { label: findContact(ctEdit.params.id) ? ctEdit.params.id : 'Not found', to: `${CONTACT_BASE}/${ctEdit.params.id}` }, { label: 'Edit' }];
  const ctView = at(`${CONTACT_BASE}/:id`);
  if (ctView) return [...LE_TRAIL, CONTACT_LIST, { label: findContact(ctView.params.id) ? ctView.params.id : 'Not found' }];
  // placeholder modules of the Legal Entity group
  const placeholder = at('/static-data/legal-entity/:slug');
  if (placeholder) {
    const t = STATIC_DATA_GROUPS.find((g) => g.slug === 'legal-entity').tables.find((x) => x.slug === placeholder.params.slug);
    if (t) return [HOME, STATIC_DATA, { label: t.label }];
  }

  // Holiday Calendar: single table, records identified by code
  const CALENDAR_LIST = { label: 'Holiday Calendar', to: CALENDAR_BASE };
  if (at(CALENDAR_BASE)) return [HOME, STATIC_DATA, { label: 'Holiday Calendar' }];
  if (at(`${CALENDAR_BASE}/new`)) return [HOME, STATIC_DATA, CALENDAR_LIST, { label: 'New' }];
  const calEdit = at(`${CALENDAR_BASE}/:id/edit`);
  if (calEdit) {
    const code = calendars.find((c) => c.id === calEdit.params.id)?.code ?? 'Not found';
    return [HOME, STATIC_DATA, CALENDAR_LIST, { label: code, to: `${CALENDAR_BASE}/${calEdit.params.id}` }, { label: 'Edit' }];
  }
  const calView = at(`${CALENDAR_BASE}/:id`);
  if (calView) return [HOME, STATIC_DATA, CALENDAR_LIST, { label: calendars.find((c) => c.id === calView.params.id)?.code ?? 'Not found' }];

  if (at(COUNTRY_BASE)) return [HOME, STATIC_DATA, { label: 'Country Configuration' }];
  if (at(`${COUNTRY_BASE}/new`)) return [HOME, STATIC_DATA, COUNTRY_LIST, { label: 'New' }];
  const countryEdit = at(`${COUNTRY_BASE}/:id/edit`);
  if (countryEdit) {
    const { id } = countryEdit.params;
    return [HOME, STATIC_DATA, COUNTRY_LIST, { label: countryName(id), to: `${COUNTRY_BASE}/${id}` }, { label: 'Edit' }];
  }
  const country = at(`${COUNTRY_BASE}/:id`);
  if (country) return [HOME, STATIC_DATA, COUNTRY_LIST, { label: countryName(country.params.id) }];

  // Domain Data: /static-data/domain-manager/:table[/new | /:id/edit]
  const dm = at('/static-data/domain-manager/:table/*');
  if (dm) {
    const t = STATIC_DATA_GROUPS.find((g) => g.slug === 'domain-manager').tables.find((x) => x.slug === dm.params.table);
    if (t) {
      const trail = [HOME, STATIC_DATA, { label: 'Domain Data', to: '/static-data/domain-manager/domains-values' }];
      const [id, action] = (dm.params['*'] || '').split('/').filter(Boolean);
      const list = { label: t.label, to: `/static-data/domain-manager/${t.slug}` };
      if (!id) return [...trail, { label: t.label }];
      if (id === 'new') return [...trail, list, { label: 'New' }];
      if (id === 'new-import' || id === 'new-export') return [...trail, list, { label: id === 'new-import' ? 'New import' : 'New export' }];
      if (t.slug === 'change-history') return [...trail, list, { label: 'Change details' }];
      return [...trail, list, { label: domainTitleById(decodeURIComponent(id)) }, ...(action === 'edit' ? [{ label: 'Edit' }] : [])];
    }
  }

  // Currency section: /static-data/currency/:table[/new | /:id | /:id/edit]
  const ccyTable = at(`${CURRENCY_SECTION}/:table/*`);
  if (ccyTable) {
    const { table, '*': rest } = ccyTable.params;
    const t = CURRENCY_TABLES.find((x) => x.slug === table);
    if (t) {
      const listCrumb = { label: t.label, to: `${CURRENCY_SECTION}/${table}` };
      const trail = [HOME, STATIC_DATA, CURRENCY];
      const [id, action] = (rest || '').split('/').filter(Boolean);
      if (!id) return [...trail, { label: t.label }];
      if (id === 'new') return [...trail, listCrumb, { label: 'New' }];
      const name = currencyRecord[table]?.(id) ?? 'Not found';
      return action === 'edit' ? [...trail, listCrumb, { label: name, to: `${CURRENCY_SECTION}/${table}/${id}` }, { label: 'Edit' }] : [...trail, listCrumb, { label: name }];
    }
  }

  // Configuration › Cash Flow: New and a template's view
  const cft = at(`${CASH_FLOW_BASE}/:id`);
  if (cft) return [HOME, { label: 'Configuration' }, { label: 'Cash Flow', to: CASH_FLOW_BASE }, { label: cft.params.id === 'new' ? 'New' : findCfTemplate(cft.params.id)?.code ?? 'Not found' }];

  const route = NAV_ROUTES.find((r) => r.to === pathname);
  if (route) return [HOME, ...(route.group ? [{ label: route.group }] : []), ...(route.parent ? [route.parent] : []), { label: route.title ?? route.label }];

  return [HOME];
}
