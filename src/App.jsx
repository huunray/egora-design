import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import SignInPage from './pages/SignInPage.jsx';
import TwoFactorPage from './pages/TwoFactorPage.jsx';
import HomePage from './pages/HomePage.jsx';
import InboxPage from './pages/InboxPage.jsx';
import TeamsPage, { TeamViewPage } from './pages/TeamsPage.jsx';
import StaticDataPage from './pages/StaticDataPage.jsx';
import AccountsListPage from './pages/AccountsListPage.jsx';
import AccountFormPage from './pages/AccountFormPage.jsx';
import AccountDetailsPage from './pages/AccountDetailsPage.jsx';
import CountryListPage from './pages/CountryListPage.jsx';
import CountryFormPage from './pages/CountryFormPage.jsx';
import CountryDetailsPage from './pages/CountryDetailsPage.jsx';
import CurrencyListPage from './pages/CurrencyListPage.jsx';
import CurrencyFormPage from './pages/CurrencyFormPage.jsx';
import CurrencyDetailsPage from './pages/CurrencyDetailsPage.jsx';
import PairListPage from './pages/PairListPage.jsx';
import PairFormPage from './pages/PairFormPage.jsx';
import PairDetailsPage from './pages/PairDetailsPage.jsx';
import DomainsValuesPage from './pages/DomainsValuesPage.jsx';
import DomainRegistryPage from './pages/DomainRegistryPage.jsx';
import DomainFormPage from './pages/DomainFormPage.jsx';
import ConstraintsPage from './pages/ConstraintsPage.jsx';
import ConstraintFormPage from './pages/ConstraintFormPage.jsx';
import ImportExportPage from './pages/ImportExportPage.jsx';
import ImportFormPage from './pages/ImportFormPage.jsx';
import ExportFormPage from './pages/ExportFormPage.jsx';
import ChangeHistoryPage from './pages/ChangeHistoryPage.jsx';
import ChangeDetailsPage from './pages/ChangeDetailsPage.jsx';
import CalendarListPage from './pages/CalendarListPage.jsx';
import CalendarFormPage from './pages/CalendarFormPage.jsx';
import CalendarDetailsPage from './pages/CalendarDetailsPage.jsx';
import LegalEntityListPage from './pages/LegalEntityListPage.jsx';
import LegalEntityFormPage from './pages/LegalEntityFormPage.jsx';
import LegalEntityDetailsPage from './pages/LegalEntityDetailsPage.jsx';
import AdditionalInfoListPage from './pages/AdditionalInfoListPage.jsx';
import AdditionalInfoFormPage from './pages/AdditionalInfoFormPage.jsx';
import AdditionalInfoDetailsPage from './pages/AdditionalInfoDetailsPage.jsx';
import ContactListPage from './pages/ContactListPage.jsx';
import ContactFormPage from './pages/ContactFormPage.jsx';
import ContactDetailsPage from './pages/ContactDetailsPage.jsx';
import TradingBooksListPage from './pages/TradingBooksListPage.jsx';
import TradingBookFormPage from './pages/TradingBookFormPage.jsx';
import TradingBookDetailsPage from './pages/TradingBookDetailsPage.jsx';
import DealsListPage from './pages/DealsListPage.jsx';
import DealFormPage from './pages/DealFormPage.jsx';
import DealDetailsPage from './pages/DealDetailsPage.jsx';
import BatchDealFormPage from './pages/BatchDealFormPage.jsx';
import BatchDealDetailsPage from './pages/BatchDealDetailsPage.jsx';
import EodSetupPage from './pages/EodSetupPage.jsx';
import EodOperationsPage from './pages/EodOperationsPage.jsx';
import EodPythonEditorPage from './pages/EodPythonEditorPage.jsx';
import EodScheduleFormPage from './pages/EodScheduleFormPage.jsx';
import AccountingPage from './pages/AccountingPage.jsx';
import AccBookFormPage from './pages/AccBookFormPage.jsx';
import AccBookDetailsPage from './pages/AccBookDetailsPage.jsx';
import AccEventFormPage from './pages/AccEventFormPage.jsx';
import AccEventDetailsPage from './pages/AccEventDetailsPage.jsx';
import { BookMappingNewPage, RuleDefinitionNewPage, RuleMappingNewPage } from './pages/AccRuleCreatePages.jsx';
import { BookMappingViewPage, RuleDefinitionViewPage, RuleMappingViewPage } from './pages/AccRuleViewPages.jsx';
import SettlementPage from './pages/SettlementPage.jsx';
import { SetNewPage, SetViewPage } from './components/SetShared.jsx';
import { TransferDetailsPage } from './components/TransferWorkbench.jsx';
import { SETTLEMENT_ENTITIES } from './config/settlementEntities.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import AdminLayout from './components/AdminLayout.jsx';
import SystemRolesListPage from './pages/SystemRolesListPage.jsx';
import SystemRoleFormPage from './pages/SystemRoleFormPage.jsx';
import SystemRoleDetailsPage from './pages/SystemRoleDetailsPage.jsx';
import UsersListPage from './pages/UsersListPage.jsx';
import UserFormPage from './pages/UserFormPage.jsx';
import UserDetailsPage from './pages/UserDetailsPage.jsx';
import AuthoritiesListPage from './pages/AuthoritiesListPage.jsx';
import AuthorityDetailsPage from './pages/AuthorityDetailsPage.jsx';
import PoliciesPage from './pages/PoliciesPage.jsx';
import ManageAuditTrailPage from './pages/ManageAuditTrailPage.jsx';
import AuditDetailsPage from './pages/AuditDetailsPage.jsx';
import BookAuthorityListPage from './pages/BookAuthorityListPage.jsx';
import BookAuthorityDetailsPage from './pages/BookAuthorityDetailsPage.jsx';
import WorkflowAuthorityListPage from './pages/WorkflowAuthorityListPage.jsx';
import WorkflowAuthorityDetailsPage from './pages/WorkflowAuthorityDetailsPage.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { SuccessProvider } from './components/SuccessDialog.jsx';
import { NAV_ROUTES, PRODUCTS_BASE, PRODUCTS_SECTIONS } from './config/navigation.js';
import { ACCOUNTING_ENABLED } from './config/features.js';
import { DashboardNewPage, DashboardTemplatesPage, DashboardViewPage, DashboardsListPage } from './pages/DashboardPages.jsx';
import { BR_BASE } from './config/businessRules.js';
import { BrApprovalsPage, BrCatalogPage, BrDecisionViewPage, BrReviewPage, BrRuleSummaryPage } from './pages/BrCatalogPages.jsx';
import BrUseCasesPage from './pages/BrUseCasesPage.jsx';
import { BrWorkspacePage } from './pages/BrWorkspacePage.jsx';
import { BrAiGovernancePage, BrExplainPage, BrVocabularyPage } from './pages/BrInsightPages.jsx';
import BusinessProcessRoutes from './pages/BusinessProcessRoutes.jsx';
import LimitRoutes from './pages/LimitRoutes.jsx';
import { MARKET_RISK_SECTIONS } from './config/marketRisk.js';
import { LIMIT_BASE, OLD_LIMIT_BASE } from './config/limits.js';

// Routes with a real page; every other nav route falls back to the placeholder.
const BUILT_ROUTES = new Set(['/home', '/static-data', '/operation/my-deals', '/configuration/limits', '/configuration/eod-setup', '/operation/eod-operations', '/configuration/accounting', '/configuration/settlement', '/configuration/dashboards', '/configuration/business-rules']);
const isBuilt = (path) =>
  BUILT_ROUTES.has(path) ||
  path.startsWith('/administration/') || path.startsWith('/business-process/') || ['/static-data/account/', '/static-data/countries/', '/static-data/currency/', '/static-data/domain-manager/', '/static-data/holiday-calendar/', '/static-data/legal-entity/', '/static-data/trading-books/'].some((p) => path.startsWith(p));

// old System Role Authorities addresses open the matching role
function OldRoleAuthorities() {
  const { id } = useParams();
  return <Navigate to={`/administration/system-roles/${id}`} replace />;
}

// the deal's old Service address opens its view page; an old batch address opens the batch in Workflow History
function OldDealService() {
  const { ref } = useParams();
  return <Navigate to={`/operation/my-deals/${ref}`} replace />;
}
// an old Market Risk › Limit address opens Configuration › Limits (its old sub-module pages are gone)
function OldLimitAddress() {
  return <Navigate to={LIMIT_BASE} replace />;
}
function OldBatchView() {
  const { ref } = useParams();
  return <Navigate to={`/business-process/workflow-history/batched/${ref}`} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <SuccessProvider>
      <Routes>
        <Route path="/login" element={<SignInPage />} />
        <Route path="/login/verify" element={<TwoFactorPage />} />

        <Route element={<AppLayout />}>
          <Route path="/home" element={<HomePage />} />
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="/static-data" element={<StaticDataPage />} />
          <Route path="/static-data/account/accounts" element={<AccountsListPage />} />
          <Route path="/static-data/account/accounts/new" element={<AccountFormPage />} />
          <Route path="/static-data/account/accounts/:id/edit" element={<AccountFormPage />} />
          <Route path="/static-data/account/accounts/:id" element={<AccountDetailsPage />} />
          {/* Account Type moved into Domain Data; Broker, Business Unit, Chart of Accounts and Settlement were retired */}
          <Route path="/static-data/account/account-type/*" element={<Navigate to="/static-data/domain-manager/domains-values?domain=accountType" replace />} />
          <Route path="/static-data/account/*" element={<Navigate to="/static-data/account/accounts" replace />} />
          <Route path="/static-data/countries/country-configuration" element={<CountryListPage />} />
          <Route path="/static-data/countries/country-configuration/new" element={<CountryFormPage />} />
          <Route path="/static-data/countries/country-configuration/:id" element={<CountryDetailsPage />} />
          <Route path="/static-data/countries/country-configuration/:id/edit" element={<CountryFormPage />} />
          <Route path="/static-data/currency/currency-definition" element={<CurrencyListPage />} />
          <Route path="/static-data/currency/currency-definition/new" element={<CurrencyFormPage />} />
          <Route path="/static-data/currency/currency-definition/:id" element={<CurrencyDetailsPage />} />
          <Route path="/static-data/currency/currency-definition/:id/edit" element={<CurrencyFormPage />} />
          {[
            ['pairs', PairListPage, PairFormPage, PairDetailsPage],
          ].flatMap(([slug, List, Form, Details]) => [
            <Route key={slug} path={`/static-data/currency/${slug}`} element={<List />} />,
            <Route key={`${slug}-new`} path={`/static-data/currency/${slug}/new`} element={<Form />} />,
            <Route key={`${slug}-view`} path={`/static-data/currency/${slug}/:id`} element={<Details />} />,
            <Route key={`${slug}-edit`} path={`/static-data/currency/${slug}/:id/edit`} element={<Form />} />,
          ])}
          {/* Operation › All Deals and Batch Deals; the approver reviews them from Home › Workflow */}
          <Route path="/operation/my-deals" element={<DealsListPage />} />
          <Route path="/operation/my-deals/new" element={<DealFormPage />} />
          <Route path="/operation/my-deals/:ref" element={<DealDetailsPage />} />
          <Route path="/operation/my-deals/:ref/edit" element={<DealFormPage mode="edit" />} />
          <Route path="/workflow/deals/:ref" element={<DealFormPage mode="review" />} />
          <Route path="/operation/my-deals/:ref/service" element={<OldDealService />} />
          <Route path="/operation/deal-capture" element={<Navigate to="/operation/my-deals" replace />} />
          {/* batches are created from Deals › New Deal › Batch Deal and followed in Business Process › Workflow History › Batched Deal */}
          <Route path="/operation/batch-deals" element={<Navigate to="/business-process/workflow-history?mode=batch" replace />} />
          <Route path="/operation/batch-deals/new" element={<BatchDealFormPage />} />
          <Route path="/operation/batch-deals/:ref" element={<OldBatchView />} />
          <Route path="/business-process/workflow-history/batched/:ref" element={<BatchDealDetailsPage />} />
          <Route path="/business-process/*" element={<BusinessProcessRoutes />} />
          {/* Market Risk: its sections are placeholders (from the menu). Limit moved to Configuration › Limits */}
          <Route path="/market-risk" element={<Navigate to={MARKET_RISK_SECTIONS[0].to} replace />} />
          <Route path={`${OLD_LIMIT_BASE}/*`} element={<OldLimitAddress />} />
          <Route path="/configuration/limits/*" element={<LimitRoutes />} />
          <Route path="/workflow/batch-deals/:ref" element={<BatchDealDetailsPage mode="review" />} />
          {/* Configuration › Accounting: hidden for now (config/features.js) */}
          {ACCOUNTING_ENABLED && (
            <>
              <Route path="/configuration/accounting" element={<AccountingPage />} />
              <Route path="/configuration/accounting/books/new" element={<AccBookFormPage />} />
              <Route path="/configuration/accounting/books/:id" element={<AccBookDetailsPage />} />
              <Route path="/configuration/accounting/events/new" element={<AccEventFormPage />} />
              <Route path="/configuration/accounting/events/:id" element={<AccEventDetailsPage />} />
              <Route path="/configuration/accounting/rules/new" element={<RuleDefinitionNewPage />} />
              <Route path="/configuration/accounting/rules/mapping/new" element={<RuleMappingNewPage />} />
              <Route path="/configuration/accounting/rules/book-mapping/new" element={<BookMappingNewPage />} />
              <Route path="/configuration/accounting/rules/definition/:id" element={<RuleDefinitionViewPage />} />
              <Route path="/configuration/accounting/rules/mapping/:id" element={<RuleMappingViewPage />} />
              <Route path="/configuration/accounting/rules/book-mapping/:id" element={<BookMappingViewPage />} />
            </>
          )}
          {/* Configuration › Settlement: SSI, Transfer Workbench, Netting Rules, Settlement Controls. Agents moved to Legal Entity,
              Settlement Methods to Domain Data; Message Configuration waits for the SWIFT message module. */}
          <Route path="/configuration/settlement" element={<SettlementPage />} />
          <Route path="/configuration/settlement/agents/*" element={<Navigate to="/static-data/legal-entity/legal-entity" replace />} />
          <Route path="/configuration/settlement/methods/*" element={<Navigate to="/static-data/domain-manager/domains-values?domain=settlementMethod" replace />} />
          <Route path="/configuration/settlement/messages/*" element={<Navigate to="/configuration/settlement" replace />} />
          <Route path="/configuration/settlement/transfers/:id" element={<TransferDetailsPage />} />
          {SETTLEMENT_ENTITIES.flatMap((e) => [
            <Route key={`${e.seg}-new`} path={`/configuration/settlement/${e.seg}/new`} element={<SetNewPage key={e.seg} entity={e} />} />,
            <Route key={`${e.seg}-view`} path={`/configuration/settlement/${e.seg}/:id`} element={<SetViewPage key={e.seg} entity={e} />} />,
          ])}
          <Route path="/configuration/eod-setup" element={<EodSetupPage />} />
          {/* Configuration › Dashboards; Home › Dashboard shows the ones assigned to the current role */}
          {/* Configuration › Business Rules (replaces the Rules Engine; its old addresses open the catalog) */}
          <Route path="/configuration/rules/*" element={<Navigate to={BR_BASE} replace />} />
          <Route path={BR_BASE} element={<BrCatalogPage />} />
          <Route path={`${BR_BASE}/rules/:key`} element={<BrWorkspacePage />} />
          <Route path={`${BR_BASE}/rules/:key/summary`} element={<BrRuleSummaryPage />} />
          <Route path={`${BR_BASE}/rules/:key/decisions/:id`} element={<BrDecisionViewPage />} />
          <Route path={`${BR_BASE}/use-cases`} element={<BrUseCasesPage />} />
          {/* Templates moved into Use cases › Saved templates */}
          <Route path={`${BR_BASE}/templates`} element={<Navigate to={`${BR_BASE}/use-cases?tab=templates`} replace />} />
          <Route path={`${BR_BASE}/approvals`} element={<BrApprovalsPage />} />
          <Route path={`${BR_BASE}/approvals/:id`} element={<BrReviewPage />} />
          <Route path={`${BR_BASE}/explain`} element={<BrExplainPage />} />
          <Route path={`${BR_BASE}/vocabulary`} element={<BrVocabularyPage />} />
          <Route path={`${BR_BASE}/ai-governance`} element={<BrAiGovernancePage />} />
          <Route path="/configuration/dashboards" element={<DashboardsListPage />} />
          <Route path="/configuration/dashboards/new" element={<DashboardTemplatesPage />} />
          <Route path="/configuration/dashboards/new/:template" element={<DashboardNewPage />} />
          <Route path="/configuration/dashboards/:id" element={<DashboardViewPage />} />
          <Route path="/dashboard" element={<Navigate to="/home?tab=dashboard" replace />} />
          <Route path="/operation/eod-operations" element={<EodOperationsPage />} />
          <Route path="/configuration/eod-setup/processors/python/new" element={<EodPythonEditorPage />} />
          <Route path="/configuration/eod-setup/processors/python/:id" element={<EodPythonEditorPage />} />
          <Route path="/configuration/eod-setup/schedules/new" element={<EodScheduleFormPage />} />
          <Route path="/configuration/eod-setup/schedules/:id/edit" element={<EodScheduleFormPage />} />
          <Route path="/static-data/trading-books/trading-books" element={<TradingBooksListPage />} />
          <Route path="/static-data/trading-books/trading-books/new" element={<TradingBookFormPage />} />
          <Route path="/static-data/trading-books/trading-books/:id/edit" element={<TradingBookFormPage />} />
          <Route path="/static-data/trading-books/trading-books/:id" element={<TradingBookDetailsPage />} />
          {/* Legal Entity Types moved into Domain Data */}
          <Route path="/static-data/legal-entity/legal-entity-types/*" element={<Navigate to="/static-data/domain-manager/domains-values?domain=legalEntityType" replace />} />
          <Route path="/static-data/legal-entity/legal-entity" element={<LegalEntityListPage />} />
          <Route path="/static-data/legal-entity/legal-entity/new" element={<LegalEntityFormPage />} />
          <Route path="/static-data/legal-entity/legal-entity/:id/edit" element={<LegalEntityFormPage />} />
          <Route path="/static-data/legal-entity/legal-entity/:id" element={<LegalEntityDetailsPage />} />
          <Route path="/static-data/legal-entity/additional-information" element={<AdditionalInfoListPage />} />
          <Route path="/static-data/legal-entity/additional-information/new" element={<AdditionalInfoFormPage />} />
          <Route path="/static-data/legal-entity/additional-information/:id/edit" element={<AdditionalInfoFormPage />} />
          <Route path="/static-data/legal-entity/additional-information/:id" element={<AdditionalInfoDetailsPage />} />
          <Route path="/static-data/legal-entity/contact" element={<ContactListPage />} />
          <Route path="/static-data/legal-entity/contact/new" element={<ContactFormPage />} />
          <Route path="/static-data/legal-entity/contact/:id/edit" element={<ContactFormPage />} />
          <Route path="/static-data/legal-entity/contact/:id" element={<ContactDetailsPage />} />
          <Route path="/static-data/holiday-calendar/holiday-calendars" element={<CalendarListPage />} />
          <Route path="/static-data/holiday-calendar/holiday-calendars/new" element={<CalendarFormPage />} />
          <Route path="/static-data/holiday-calendar/holiday-calendars/:id/edit" element={<CalendarFormPage />} />
          <Route path="/static-data/holiday-calendar/holiday-calendars/:id" element={<CalendarDetailsPage />} />
          <Route path="/static-data/domain-manager/domains-values" element={<DomainsValuesPage />} />
          <Route path="/static-data/domain-manager/domain-registry" element={<DomainRegistryPage />} />
          <Route path="/static-data/domain-manager/domain-registry/new" element={<DomainFormPage />} />
          <Route path="/static-data/domain-manager/domain-registry/:id/edit" element={<DomainFormPage />} />
          <Route path="/static-data/domain-manager/constraints" element={<ConstraintsPage />} />
          <Route path="/static-data/domain-manager/constraints/new" element={<ConstraintFormPage />} />
          <Route path="/static-data/domain-manager/constraints/:id/edit" element={<ConstraintFormPage />} />
          <Route path="/static-data/domain-manager/import-export" element={<ImportExportPage />} />
          <Route path="/static-data/domain-manager/import-export/new-import" element={<ImportFormPage />} />
          <Route path="/static-data/domain-manager/import-export/new-export" element={<ExportFormPage />} />
          <Route path="/static-data/domain-manager/change-history" element={<ChangeHistoryPage />} />
          <Route path="/static-data/domain-manager/change-history/:id" element={<ChangeDetailsPage />} />
          {/* Basis, Position, Position Account and Position Account Balance were removed from Currency */}
          <Route path="/static-data/currency/basis/*" element={<Navigate to="/static-data/currency/currency-definition" replace />} />
          <Route path="/static-data/currency/position/*" element={<Navigate to="/static-data/currency/currency-definition" replace />} />
          <Route path="/static-data/currency/position-account/*" element={<Navigate to="/static-data/currency/currency-definition" replace />} />
          <Route path="/static-data/currency/position-account-balance/*" element={<Navigate to="/static-data/currency/currency-definition" replace />} />
          <Route path="/administration" element={<AdminLayout />}>
            <Route index element={<Navigate to="/administration/system-roles" replace />} />
            <Route path="system-roles" element={<SystemRolesListPage />} />
            <Route path="system-roles/new" element={<SystemRoleFormPage />} />
            <Route path="system-roles/:id" element={<SystemRoleDetailsPage />} />
            <Route path="system-roles/:id/edit" element={<SystemRoleDetailsPage mode="edit" />} />
            <Route path="system-roles/:id/configure" element={<SystemRoleDetailsPage mode="configure" />} />
            <Route path="system-roles/:id/books" element={<SystemRoleDetailsPage mode="books" />} />
            <Route path="system-role-authorities" element={<Navigate to="/administration/system-roles" replace />} />
            <Route path="system-role-authorities/:id/*" element={<OldRoleAuthorities />} />
            <Route path="users" element={<UsersListPage />} />
            <Route path="users/new" element={<UserFormPage />} />
            <Route path="users/:id" element={<UserDetailsPage />} />
            <Route path="users/:id/edit" element={<UserDetailsPage mode="edit" />} />
            <Route path="teams" element={<TeamsPage />} />
            <Route path="teams/:id" element={<TeamViewPage />} />
            <Route path="authorities" element={<AuthoritiesListPage />} />
            <Route path="authorities/:code" element={<AuthorityDetailsPage />} />
            <Route path="book-authority" element={<BookAuthorityListPage />} />
            <Route path="book-authority/:id" element={<BookAuthorityDetailsPage />} />
            <Route path="book-authority/:id/configure" element={<BookAuthorityDetailsPage mode="configure" />} />
            <Route path="workflow-authority" element={<WorkflowAuthorityListPage />} />
            <Route path="workflow-authority/:id" element={<WorkflowAuthorityDetailsPage />} />
            <Route path="workflow-authority/:id/configure" element={<WorkflowAuthorityDetailsPage mode="configure" />} />
            <Route path="policies" element={<PoliciesPage />} />
            <Route path="manage-audit-trail" element={<ManageAuditTrailPage />} />
            <Route path="manage-audit-trail/:id" element={<AuditDetailsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          <Route path={PRODUCTS_BASE} element={<Navigate to={PRODUCTS_SECTIONS[0].to} replace />} />
          {NAV_ROUTES.filter((r) => !isBuilt(r.to)).map((r) => (
            <Route key={r.to} path={r.to} element={<PlaceholderPage />} />
          ))}
          {/* any address the app doesn't have: an in-app page (you stay signed in) */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="/" element={<Navigate to="/login" replace />} />
      </Routes>
      </SuccessProvider>
    </ToastProvider>
  );
}
