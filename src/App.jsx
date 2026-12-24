import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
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
import { TbFormPage, TbListPage, TbViewPage } from './pages/TradingBookSimplePages.jsx'; // simpler trading books (22 Dec 2026); the older pages stay in the folder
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
// Accounting Books redone 21 Dec 2026; AccBookFormPage / AccBookDetailsPage are parked
import { AccBookNewPage, AccBookViewPage } from './pages/AccBookPages.jsx';
// Accounting Events redone 21 Dec 2026 (AccEventPages); the earlier AccEventFormPage / AccEventDetailsPage are parked, not routed
import { AccEventNewPage, AccEventViewPage } from './pages/AccEventPages.jsx';
import { AccRuleEditPage, AccRuleNewPage } from './pages/AccPostingRulePages.jsx';
import { AccRoleNewPage, AccRoleViewPage } from './pages/AccRolePages.jsx';
import { BookMappingNewPage, RuleMappingNewPage } from './pages/AccRuleCreatePages.jsx';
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
import { CASH_FLOW_BASE, CHARGES_BASE, COLLATERAL_BASE, DEBT_BASE, NAV_ROUTES, PRODUCTS_BASE } from './config/navigation.js';
import { ACCOUNTING_ENABLED, ACCOUNTING_EVENTS_ENABLED } from './config/features.js';
import { DashboardNewPage, DashboardTemplatesPage, DashboardViewPage, DashboardsListPage } from './pages/DashboardPages.jsx';
import { BR_BASE } from './config/businessRules.js';
import { BrApprovalsPage, BrCatalogPage, BrDecisionViewPage, BrReviewPage, BrRuleSummaryPage } from './pages/BrCatalogPages.jsx';
import BrUseCasesPage from './pages/BrUseCasesPage.jsx';
import { BrWorkspacePage } from './pages/BrWorkspacePage.jsx';
import { IncomingListPage, IncomingMessagePage } from './pages/IncomingMessagePages.jsx';
import { MessageBuilderPage, OutgoingListPage, OutgoingMessagePage } from './pages/OutgoingMessagePages.jsx';
import { MESSAGING_BASE, MESSAGING_HOME, MESSAGING_START } from './config/messaging.js';
import { ExceptionPage, ExceptionWorkbenchPage } from './pages/ExceptionWorkbenchPages.jsx';
import { MessageSetupFormPage, MessageSetupListPage, MessageSetupPage, SetupRequestPage } from './pages/MessageSetupPages.jsx';
import { SenderSetupFormPage, SenderSetupListPage, SenderSetupPage } from './pages/SenderSetupPages.jsx';
import { TemplateListPage, TemplatePage } from './pages/TemplateLibraryPages.jsx';
import { CatalogueGatewaysPage } from './pages/CatalogueGatewayPages.jsx';
import { ACCRUALS_BASE, OLD_ACCRUALS_BASE } from './data/accruals/config.js';
import { NOTIFY_BASE } from './data/notifications/config.js';
import { NotifyApprovalPage } from './pages/NotifyApprovalPage.jsx';
import { NotifyAdhocPage, NotifyLogPage, NotifyNewAdhocPage, NotifyOverviewPage } from './pages/NotifyDeskPages.jsx';
import { NotifyNewSchedulePage, NotifySchedulesPage } from './pages/NotifyReminderPages.jsx';
import { NotifyCampaignFormPage, NotifyCampaignPage, NotifyCampaignsPage } from './pages/NotifyCampaignDesk.jsx';
import { NotifyNonProductFormPage, NotifyNonProductPage } from './pages/NotifyNonProductPages.jsx';
import { NotifyBrandingEditPage, NotifyBrandingPage } from './pages/NotifyBrandingPages.jsx';
import { NotifyTemplatesPage, NotifyNewTemplatePage, NotifyTemplatePage } from './pages/NotifyTemplatePages.jsx';
import { NotifyNewTypePage, NotifyTypePage, NotifyTypesPage } from './pages/NotifyTypePages.jsx';
import { AccrualRunPage, AccrualLedgerPage, AccrualExceptionsPage, AccrualPeriodEndPage } from './pages/AccrualRunPages.jsx';
import { AccrualComponentsPage, AccrualComponentPage, AccrualNewComponentPage, AccrualFixingsPage, AccrualApprovalPage } from './pages/AccrualComponentPages.jsx';
import { BrAiGovernancePage, BrExplainPage, BrVocabularyPage } from './pages/BrInsightPages.jsx';
import BusinessProcessRoutes from './pages/BusinessProcessRoutes.jsx';
import LimitRoutes from './pages/LimitRoutes.jsx';
import PostingRoutes from './pages/PostingRoutes.jsx';
import ProductRoutes, { ChargeRoutes, CollateralRoutes, DebtRoutes } from './pages/ProductRoutes.jsx';
import CashFlowRoutes from './pages/CashFlowPages.jsx';
import MarketRiskRoutes from './pages/MarketDataPages.jsx';
import { AUDIT_BASE } from './data/audit/config.js';
import { AuditActorsPage, AuditControlsPage, AuditEntitiesPage, AuditEntityPage, AuditExplorerPage, AuditOverviewPage } from './pages/AuditPages.jsx';
import { AuditBatchPage, AuditChangedPage, AuditCoveragePage, AuditExportsPage, AuditFindingsPage, AuditIntegrityPage, AuditLedgerPage, AuditNewFindingPage, AuditTracePage } from './pages/AuditMorePages.jsx';
import { FO_ROUTE_LIST } from './pages/FrontOfficePages.jsx';
import { CAL_BASE, CAL_SECTIONS } from './data/calendars/config.js';
import FoCalendarsPage from './pages/FoCalendarsPage.jsx';
import FoCalendarPage from './pages/FoCalendarPage.jsx';
import FoCalendarApprovalPage from './pages/FoCalendarApprovalPage.jsx';
import { OLD_RATE_BASE, OLD_RATE_SOURCES_PATH, RATE_BASE, RATE_SOURCES_PATH } from './data/rates/config.js';
import { FixingDeskPage } from './pages/RateFixingPages.jsx';
import { RateTypePage, RateTypesPage } from './pages/RateTypePages.jsx';
import { BoardRatesPage, ExceptionsPage, HistoryPage, SourcesPage } from './pages/RateDeskPages.jsx';
import { CalendarFormPage as FoCalendarFormPage, CutoffAddPage, CutoffChangePage, FeedPage, HolidayFormPage, LoadYearPage, LockPage, PlaceFormPage, PolicyPage, RetirePage, RuleFormPage } from './pages/FoCalendarForms.jsx';
import { MARKET_RISK_BASE, MARKET_RISK_SECTIONS } from './config/marketRisk.js';
import { LIMIT_BASE, OLD_LIMIT_BASE } from './config/limits.js';

// Routes with a real page; every other nav route falls back to the placeholder.
const BUILT_ROUTES = new Set([CAL_BASE, ...FO_ROUTE_LIST.map(([seg]) => `/operation/${seg}`), '/home', '/static-data', '/operation/my-deals', '/configuration/limits', '/configuration/eod-setup', '/operation/eod-operations', '/configuration/accounting', '/configuration/settlement', '/configuration/dashboards', '/configuration/trading-books', '/configuration/business-rules']);
const isBuilt = (path) =>
  BUILT_ROUTES.has(path) || path === CHARGES_BASE || path === CASH_FLOW_BASE || path === COLLATERAL_BASE || path === DEBT_BASE ||
  path.startsWith('/administration/') || path.startsWith('/posting/') || path.startsWith(`${PRODUCTS_BASE}/`) || path.startsWith(`${MARKET_RISK_BASE}/`) || path.startsWith('/business-process/') || path.startsWith(`${AUDIT_BASE}/`) || ['/static-data/account/', '/static-data/countries/', '/static-data/currency/', '/static-data/domain-manager/', '/static-data/holiday-calendar/', '/static-data/legal-entity/', '/static-data/trading-books/', `${RATE_BASE}/`, RATE_SOURCES_PATH].some((p) => path.startsWith(p));

// an address that moved: the same page at its new place, the rest of the path and the query kept
function OldAddress({ from, to }) {
  const { pathname, search } = useLocation();
  return <Navigate to={`${to}${pathname.slice(from.length)}${search}`} replace />;
}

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
// a module that moved (Accrual Engine → Operation › Accruals, Static Data › Rate Engine → Rates): the same page at its new address
function Moved({ from, to }) {
  const { pathname, search } = useLocation();
  return <Navigate to={`${to}${pathname.slice(from.length)}${search}`} replace />;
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
          {/* Rates (Rate Engine Build Blueprint, 3 Dec 2026; Static Data › Rate Engine until 7 Dec 2026) */}
          <Route path={`${OLD_RATE_BASE}/*`} element={<Moved from={OLD_RATE_BASE} to={RATE_BASE} />} />
          <Route path={RATE_BASE} element={<Navigate to={`${RATE_BASE}/fixings`} replace />} />
          <Route path={`${RATE_BASE}/fixings`} element={<FixingDeskPage />} />
          <Route path={`${RATE_BASE}/rate-types`} element={<RateTypesPage />} />
          <Route path={`${RATE_BASE}/rate-types/:key`} element={<RateTypePage />} />
          <Route path={OLD_RATE_SOURCES_PATH} element={<Navigate to={RATE_SOURCES_PATH} replace />} />
          <Route path={RATE_SOURCES_PATH} element={<SourcesPage />} />
          <Route path={`${RATE_BASE}/board-rates`} element={<BoardRatesPage />} />
          <Route path={`${RATE_BASE}/history`} element={<HistoryPage />} />
          <Route path={`${RATE_BASE}/exceptions`} element={<ExceptionsPage />} />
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
          {/* Operation › front office tools (their settings page was taken off Configuration on 30 Nov 2026; FrontOfficeSettingsPage is kept) */}
          {FO_ROUTE_LIST.map(([seg, Page]) => (
            <Route key={seg} path={`/operation/${seg}`} element={<Page />} />
          ))}
          <Route path="/configuration/front-office-tools/*" element={<Navigate to={CAL_SECTIONS[0].to} replace />} />
          {/* Configuration › Calendars (CALENDARS.md, 30 Nov 2026): one page per sub-menu entry */}
          <Route path={CAL_BASE} element={<Navigate to={CAL_SECTIONS[0].to} replace />} />
          {CAL_SECTIONS.map((x) => (
            <Route key={x.seg} path={x.to} element={<FoCalendarsPage section={x} />} />
          ))}
          <Route path={`${CAL_BASE}/add`} element={<FoCalendarFormPage />} />
          <Route path={`${CAL_BASE}/view/:code`} element={<FoCalendarPage />} />
          <Route path={`${CAL_BASE}/view/:code/edit`} element={<FoCalendarFormPage />} />
          <Route path={`${CAL_BASE}/view/:code/retire`} element={<RetirePage />} />
          <Route path={`${CAL_BASE}/view/:code/load`} element={<LoadYearPage />} />
          <Route path={`${CAL_BASE}/view/:code/rules/add`} element={<RuleFormPage />} />
          <Route path={`${CAL_BASE}/view/:code/rules/:id`} element={<RuleFormPage />} />
          <Route path={`${CAL_BASE}/holidays/declare`} element={<HolidayFormPage mode="declare" />} />
          <Route path={`${CAL_BASE}/holidays/import`} element={<FeedPage />} />
          <Route path={`${CAL_BASE}/holidays/:id/confirm`} element={<HolidayFormPage mode="confirm" />} />
          <Route path={`${CAL_BASE}/holidays/:id/withdraw`} element={<HolidayFormPage mode="withdraw" />} />
          <Route path={`${CAL_BASE}/cut-offs/add`} element={<CutoffAddPage />} />
          <Route path={`${CAL_BASE}/cut-offs/:id/change`} element={<CutoffChangePage />} />
          <Route path={`${CAL_BASE}/cut-offs/:id/override`} element={<CutoffChangePage override />} />
          <Route path={`${CAL_BASE}/places/add`} element={<PlaceFormPage />} />
          <Route path={`${CAL_BASE}/places/:id/change`} element={<PlaceFormPage />} />
          <Route path={`${CAL_BASE}/periods/:id/lock`} element={<LockPage />} />
          <Route path={`${CAL_BASE}/policies/:id/change`} element={<PolicyPage />} />
          <Route path={`${CAL_BASE}/approvals/:ref`} element={<FoCalendarApprovalPage />} />
          <Route path="/business-process/*" element={<BusinessProcessRoutes />} />
          {/* Market Risk: its sections are placeholders (from the menu). Limit moved to Configuration › Limits */}
          {/* Messaging › Financial Messages */}
          <Route path={MESSAGING_BASE} element={<Navigate to={MESSAGING_START} replace />} />
          {/* Overview, GPI Tracker and Incoming Product Map are parked (24 Nov 2026): their addresses open Incoming
              Messages. To bring one back, unhide it in config/messaging.js and restore its routes:
              MESSAGING_HOME → MessagingHomePage; gpi-tracker → GpiTrackerPage, gpi-tracker/:uetr → GpiPaymentPage;
              product-map → ProductMapListPage, product-map/new and product-map/:id/edit → ProductMapFormPage */}
          <Route path={MESSAGING_HOME} element={<Navigate to={MESSAGING_START} replace />} />
          <Route path={`${MESSAGING_BASE}/gpi-tracker/*`} element={<Navigate to={MESSAGING_START} replace />} />
          <Route path={`${MESSAGING_BASE}/product-map/*`} element={<Navigate to={MESSAGING_START} replace />} />
          {/* Operation › Accruals (the Accrual Engine module until 7 Dec 2026) */}
          <Route path={`${OLD_ACCRUALS_BASE}/*`} element={<Moved from={OLD_ACCRUALS_BASE} to={ACCRUALS_BASE} />} />
          <Route path={ACCRUALS_BASE} element={<Navigate to={`${ACCRUALS_BASE}/run`} replace />} />
          <Route path={`${ACCRUALS_BASE}/run`} element={<AccrualRunPage />} />
          <Route path={`${ACCRUALS_BASE}/components`} element={<AccrualComponentsPage />} />
          <Route path={`${ACCRUALS_BASE}/components/new`} element={<AccrualNewComponentPage />} />
          <Route path={`${ACCRUALS_BASE}/components/:id`} element={<AccrualComponentPage />} />
          <Route path={`${ACCRUALS_BASE}/ledger`} element={<AccrualLedgerPage />} />
          <Route path={`${ACCRUALS_BASE}/fixings`} element={<AccrualFixingsPage />} />
          <Route path={`${ACCRUALS_BASE}/period-end`} element={<AccrualPeriodEndPage />} />
          <Route path={`${ACCRUALS_BASE}/exceptions`} element={<AccrualExceptionsPage />} />
          <Route path={`${ACCRUALS_BASE}/approvals/:id`} element={<AccrualApprovalPage />} />
          {/* Notifications (Kachasi Notification Engine design, in Egora terms) */}
          <Route path={NOTIFY_BASE} element={<Navigate to={`${NOTIFY_BASE}/overview`} replace />} />
          <Route path={`${NOTIFY_BASE}/overview`} element={<NotifyOverviewPage />} />
          <Route path={`${NOTIFY_BASE}/log`} element={<NotifyLogPage />} />
          {/* not in the menu any more (NOTIFICATIONS.md §17): rules, audiences, channels and the centre open the Overview; their pages are kept */}
          {['centre', 'rules', 'audiences', 'settings'].map((x) => (
            <Route key={x} path={`${NOTIFY_BASE}/${x}/*`} element={<Navigate to={`${NOTIFY_BASE}/overview`} replace />} />
          ))}
          <Route path={`${NOTIFY_BASE}/adhoc`} element={<NotifyAdhocPage />} />
          <Route path={`${NOTIFY_BASE}/adhoc/new`} element={<NotifyNewAdhocPage />} />
          <Route path={`${NOTIFY_BASE}/non-product`} element={<NotifyNonProductPage />} />
          <Route path={`${NOTIFY_BASE}/non-product/new`} element={<NotifyNonProductFormPage />} />
          <Route path={`${NOTIFY_BASE}/non-product/:id`} element={<NotifyNonProductFormPage />} />
          <Route path={`${NOTIFY_BASE}/templates`} element={<NotifyTemplatesPage />} />
          <Route path={`${NOTIFY_BASE}/templates/new`} element={<NotifyNewTemplatePage />} />
          <Route path={`${NOTIFY_BASE}/templates/:key`} element={<NotifyTemplatePage />} />
          <Route path={`${NOTIFY_BASE}/types`} element={<NotifyTypesPage />} />
          <Route path={`${NOTIFY_BASE}/types/new`} element={<NotifyNewTypePage />} />
          <Route path={`${NOTIFY_BASE}/types/:code`} element={<NotifyTypePage />} />
          <Route path={`${NOTIFY_BASE}/branding`} element={<NotifyBrandingPage />} />
          <Route path={`${NOTIFY_BASE}/branding/:channel`} element={<NotifyBrandingEditPage />} />
          <Route path={`${NOTIFY_BASE}/brand-kit`} element={<Navigate to={`${NOTIFY_BASE}/branding`} replace />} />
          <Route path={`${NOTIFY_BASE}/schedules`} element={<NotifySchedulesPage />} />
          <Route path={`${NOTIFY_BASE}/schedules/new`} element={<NotifyNewSchedulePage />} />
          <Route path={`${NOTIFY_BASE}/campaigns`} element={<NotifyCampaignsPage />} />
          <Route path={`${NOTIFY_BASE}/campaigns/new`} element={<NotifyCampaignFormPage />} />
          <Route path={`${NOTIFY_BASE}/campaigns/:id/edit`} element={<NotifyCampaignFormPage />} />
          <Route path={`${NOTIFY_BASE}/campaigns/:id`} element={<NotifyCampaignPage />} />
          <Route path={`${NOTIFY_BASE}/approvals/:id`} element={<NotifyApprovalPage />} />
          {/* Messaging Framework (BRD EGR-BRD-MSG-001) */}
          <Route path={`${MESSAGING_BASE}/exceptions`} element={<ExceptionWorkbenchPage />} />
          <Route path={`${MESSAGING_BASE}/exceptions/:id`} element={<ExceptionPage />} />
          <Route path={`${MESSAGING_BASE}/setup`} element={<MessageSetupListPage />} />
          <Route path={`${MESSAGING_BASE}/setup/new`} element={<MessageSetupFormPage />} />
          <Route path={`${MESSAGING_BASE}/setup/:id`} element={<MessageSetupPage />} />
          <Route path={`${MESSAGING_BASE}/senders`} element={<SenderSetupListPage />} />
          <Route path={`${MESSAGING_BASE}/senders/new`} element={<SenderSetupFormPage />} />
          <Route path={`${MESSAGING_BASE}/senders/:id`} element={<SenderSetupPage />} />
          <Route path={`${MESSAGING_BASE}/templates`} element={<TemplateListPage />} />
          <Route path={`${MESSAGING_BASE}/templates/:id`} element={<TemplatePage />} />
          <Route path={`${MESSAGING_BASE}/catalogue`} element={<CatalogueGatewaysPage />} />
          <Route path={`${MESSAGING_BASE}/approvals/:id`} element={<SetupRequestPage />} />
          <Route path={`${MESSAGING_BASE}/incoming`} element={<IncomingListPage />} />
          <Route path={`${MESSAGING_BASE}/incoming/:id`} element={<IncomingMessagePage />} />
          <Route path={`${MESSAGING_BASE}/outgoing`} element={<OutgoingListPage />} />
          <Route path={`${MESSAGING_BASE}/outgoing/new`} element={<MessageBuilderPage />} />
          <Route path={`${MESSAGING_BASE}/outgoing/:id`} element={<OutgoingMessagePage />} />
          <Route path={`${MESSAGING_BASE}/outgoing/:id/edit`} element={<MessageBuilderPage />} />
          {/* Audit (AUDIT.md) */}
          <Route path={AUDIT_BASE} element={<Navigate to={`${AUDIT_BASE}/overview`} replace />} />
          <Route path={`${AUDIT_BASE}/overview`} element={<AuditOverviewPage />} />
          <Route path={`${AUDIT_BASE}/explorer`} element={<AuditExplorerPage />} />
          <Route path={`${AUDIT_BASE}/entity-trail`} element={<AuditEntitiesPage />} />
          <Route path={`${AUDIT_BASE}/entity-trail/:ref`} element={<AuditEntityPage />} />
          <Route path={`${AUDIT_BASE}/trace`} element={<AuditTracePage />} />
          <Route path={`${AUDIT_BASE}/actors`} element={<AuditActorsPage />} />
          <Route path={`${AUDIT_BASE}/controls`} element={<AuditControlsPage />} />
          <Route path={`${AUDIT_BASE}/ledger`} element={<AuditLedgerPage />} />
          <Route path={`${AUDIT_BASE}/batch`} element={<AuditBatchPage />} />
          <Route path={`${AUDIT_BASE}/integrity`} element={<AuditIntegrityPage />} />
          <Route path={`${AUDIT_BASE}/integrity/:id`} element={<AuditChangedPage />} />
          <Route path={`${AUDIT_BASE}/coverage`} element={<AuditCoveragePage />} />
          <Route path={`${AUDIT_BASE}/exports`} element={<AuditExportsPage />} />
          <Route path={`${AUDIT_BASE}/findings`} element={<AuditFindingsPage />} />
          <Route path={`${AUDIT_BASE}/findings/new`} element={<AuditNewFindingPage />} />
          <Route path="/market-risk" element={<Navigate to={MARKET_RISK_SECTIONS[0].to} replace />} />
          <Route path={`${MARKET_RISK_BASE}/*`} element={<MarketRiskRoutes />} />
          <Route path={`${OLD_LIMIT_BASE}/*`} element={<OldLimitAddress />} />
          <Route path="/configuration/limits/*" element={<LimitRoutes />} />
          {/* Posting, its own sidebar module (15 Dec 2026; was Operation › Posting) */}
          <Route path="/posting/*" element={<PostingRoutes />} />
          <Route path="/operation/posting/*" element={<Navigate to="/posting" replace />} />
          <Route path="/workflow/batch-deals/:ref" element={<BatchDealDetailsPage mode="review" />} />
          {/* Configuration › Accounting: hidden for now (config/features.js) */}
          {/* Configuration › Accounting: Accounting Events back on 7 Dec 2026; the other sections stay hidden (config/features.js) */}
          {(ACCOUNTING_ENABLED || ACCOUNTING_EVENTS_ENABLED) && (
            <>
              <Route path="/configuration/accounting" element={<AccountingPage />} />
              <Route path="/configuration/accounting/events/new" element={<AccEventNewPage />} />
              <Route path="/configuration/accounting/events/:id" element={<AccEventViewPage />} />
            </>
          )}
          {ACCOUNTING_ENABLED && (
            <>
              <Route path="/configuration/accounting/books/new" element={<AccBookNewPage />} />
              <Route path="/configuration/accounting/books/:id" element={<AccBookViewPage />} />
              <Route path="/configuration/accounting/rules/new" element={<AccRuleNewPage />} />
              <Route path="/configuration/accounting/rules/mapping/new" element={<RuleMappingNewPage />} />
              <Route path="/configuration/accounting/rules/book-mapping/new" element={<BookMappingNewPage />} />
              <Route path="/configuration/accounting/rules/definition/:id" element={<RuleDefinitionViewPage />} />
              <Route path="/configuration/accounting/rules/mapping/:id" element={<RuleMappingViewPage />} />
              <Route path="/configuration/accounting/rules/book-mapping/:id" element={<BookMappingViewPage />} />
              <Route path="/configuration/accounting/rules/:id" element={<AccRuleEditPage />} />
              <Route path="/configuration/accounting/roles/new" element={<AccRoleNewPage />} />
              <Route path="/configuration/accounting/roles/:id" element={<AccRoleViewPage />} />
            </>
          )}
          {/* Configuration › Settlement: SSI, Transfer Workbench, Netting Rules, Settlement Controls. Agents moved to Legal Entity,
              Settlement Methods to Domain Data; Message Configuration waits for the SWIFT message module. */}
          <Route path="/configuration/settlement" element={<SettlementPage />} />
          <Route path="/configuration/settlement/agents/*" element={<Navigate to="/static-data/legal-entity/legal-entity" replace />} />
          <Route path="/configuration/settlement/methods/*" element={<Navigate to="/static-data/domain-manager/domains-values?domain=settlementMethod" replace />} />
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
          {/* Trading Books: Configuration since 20 Dec 2026 (was Static Data); old addresses forward */}
          <Route path="/configuration/trading-books" element={<TbListPage />} />
          <Route path="/configuration/trading-books/new" element={<TbFormPage />} />
          <Route path="/configuration/trading-books/:id/edit" element={<TbFormPage />} />
          <Route path="/configuration/trading-books/:id" element={<TbViewPage />} />
          <Route path="/static-data/trading-books/trading-books/*" element={<OldAddress from="/static-data/trading-books/trading-books" to="/configuration/trading-books" />} />
          {/* Accounting was its own module at /accounting 20–21 Dec 2026: those addresses open under Configuration */}
          <Route path="/accounting/*" element={<OldAddress from="/accounting" to="/configuration/accounting" />} />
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
          <Route path="/static-data/domain-manager/domains-values/:domainId" element={<DomainsValuesPage />} />
          {/* Domain Registry, Constraints and Import / Export folded into Domains (3 Dec 2026) */}
          {["domain-registry", "constraints", "import-export"].map((t) => (
            <Route key={t} path={`/static-data/domain-manager/${t}/*`} element={<Navigate to="/static-data/domain-manager/domains-values" replace />} />
          ))}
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
            <Route path="desks" element={<TeamsPage />} />
            <Route path="teams/*" element={<Navigate to="/administration/desks" replace />} />
            <Route path="desks/:id" element={<TeamViewPage />} />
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
          {/* Configuration › Products */}
          <Route path={`${PRODUCTS_BASE}/*`} element={<ProductRoutes />} />
          <Route path={`${CHARGES_BASE}/*`} element={<ChargeRoutes />} />
          <Route path={`${COLLATERAL_BASE}/*`} element={<CollateralRoutes />} />
          <Route path={`${DEBT_BASE}/*`} element={<DebtRoutes />} />
          <Route path={`${CASH_FLOW_BASE}/*`} element={<CashFlowRoutes />} />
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
