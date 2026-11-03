/*
 * The central, read-only list of authorities a role can be given (51). The Authorities page and a role's
 * Configure Authorities both read this list, so they can't disagree. A role's grants are matched to it by
 * `key` (the code), so renaming an authority never loses a grant. No create / edit / delete.
 * TODO(backend): served by an endpoint, with created / updated dates.
 */

export const PRIVILEGES = ['VIEW', 'CREATE', 'MODIFY', 'APPROVE', 'OPEN', 'DELETE', 'UPLOAD', 'UPDATE', 'PROCESS', 'DOWNLOAD', 'ACTIVATE', 'DEACTIVATE', 'START'];

export const MODULES = ['Sidebar', 'generalservice', 'Static Data'];

// [code, name, module, page] — the reference list first, with its exact codes and spelling
const REFERENCE = [
  ['sidebar.generalservice', 'General Service', 'Sidebar', '/configuration/general-service'],
  ['sidebar.workflow', 'Workflow', 'Sidebar', '/configuration/workflows'],
  ['sidebar.deal', 'Deal', 'Sidebar', '/operation/my-deals'],
  ['sidebar.marketrisk', 'Market Risk', 'Sidebar', '/operation/market-risks'],
  ['sidebar.dashboard', 'Dashboard', 'Sidebar', '/dashboard'],
  ['sidebar.auxilliaryservice', 'Auxilliary Service', 'Sidebar', '/operation/auxiliary-services'],
  ['sidebar.message', 'Message', 'Sidebar', null],
  ['sidebar.utility', 'Utility', 'Sidebar', '/operation/utilities'],
  ['sidebar.report', 'Report', 'Sidebar', '/insights/reports'],
  ['sidebar.analytic', 'Analytic', 'Sidebar', '/insights/analysis'],
  ['generalservice.reference.reference', 'Reference Number Scheme', 'generalservice', null],
  ['generalservice.rate.marginrate', 'Margin Rate', 'generalservice', null],
  ['generalservice.rate.indexrate', 'Index Rate', 'generalservice', null],
  ['generalservice.rate.exchangerate', 'Exchange Rate', 'generalservice', null],
  ['sidebar.updates', 'Updates', 'Sidebar', null],
  ['sidebar.resources', 'Resources', 'Sidebar', null],
  ['sidebar.feedback', 'Feedback', 'Sidebar', null],
  ['sidebar.community', 'Community', 'Sidebar', null],
  ['sidebar.events', 'Events', 'Sidebar', null],
  ['sidebar.partners', 'Partners', 'Sidebar', null],
  ['sidebar.jobs', 'Jobs', 'Sidebar', null],
  ['sidebar.subscriptions', 'Subscriptions', 'Sidebar', null],
  ['sidebar.notifications', 'Notifications', 'Sidebar', null],
  ['sidebar.integrations', 'Integrations', 'Sidebar', null],
];

// every other page in the navigation
const SIDEBAR_PAGES = [
  ['sidebar.home', 'Home', '/home'],
  ['sidebar.roles', 'Roles', '/administration/system-roles'],
  ['sidebar.users', 'Users', '/administration/users'],
  ['sidebar.applications', 'Applications', '/administration/applications'],
  ['sidebar.authorities', 'Authorities', '/administration/authorities'],
  ['sidebar.bookauthority', 'Book Authority', '/administration/book-authority'],
  ['sidebar.workflowauthority', 'Workflow Authority', '/administration/workflow-authority'],
  ['sidebar.policies', 'Policies', '/administration/policies'],
  ['sidebar.audits', 'Audits', '/administration/manage-audit-trail'],
  ['sidebar.products', 'Products', '/configuration/products'],
  ['sidebar.batchoperations', 'Batch Operations', '/batch-operations'],
  ['sidebar.mydeals', 'My Deals', '/operation/my-deals'],
  ['sidebar.batchdeals', 'Batch Deals', '/operation/batch-deals'],
];

// every Static Data table
const STATIC_DATA_TABLES = [
  ['staticdata.accounts', 'Account Definition', '/static-data/account/accounts'],
  ['staticdata.countryconfiguration', 'Country Configuration', '/static-data/countries/country-configuration'],
  ['staticdata.currencydefinition', 'Currency Definition', '/static-data/currency/currency-definition'],
  ['staticdata.pairs', 'Currency Pair', '/static-data/currency/pairs'],
  ['staticdata.legalentity', 'Legal Entity', '/static-data/legal-entity/legal-entity'],
  ['staticdata.additionalinformation', 'Additional Information', '/static-data/legal-entity/additional-information'],
  ['staticdata.contact', 'Contact', '/static-data/legal-entity/contact'],
  ['staticdata.tradingbooks', 'Trading Book', '/static-data/trading-books/trading-books'],
  ['staticdata.domainsvalues', 'Domains & Values', '/static-data/domain-manager/domains-values'],
  ['staticdata.domainregistry', 'Domain Registry', '/static-data/domain-manager/domain-registry'],
  ['staticdata.constraints', 'Constraints', '/static-data/domain-manager/constraints'],
  ['staticdata.importexport', 'Import / Export', '/static-data/domain-manager/import-export'],
  ['staticdata.changehistory', 'Domain Data Audit', '/static-data/domain-manager/change-history'],
  ['staticdata.holidaycalendars', 'Holiday Calendar', '/static-data/holiday-calendar/holiday-calendars'],
];

const make = (code, name, module, page) => ({ code, key: code, name, description: name.toLowerCase(), module, page, privileges: PRIVILEGES });

export const AUTHORITIES = [
  ...REFERENCE.map(([code, name, module, page]) => make(code, name, module, page)),
  ...SIDEBAR_PAGES.map(([code, name, page]) => make(code, name, 'Sidebar', page)),
  ...STATIC_DATA_TABLES.map(([code, name, page]) => make(code, name, 'Static Data', page)),
];

export const findAuthority = (code) => AUTHORITIES.find((a) => a.code === code);
export const authorityForPage = (path) => AUTHORITIES.find((a) => a.page && path.startsWith(a.page));
