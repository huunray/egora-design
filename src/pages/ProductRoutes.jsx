import { Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Clock, FileDown, Plus, TriangleAlert } from 'lucide-react';
import Button from '../components/Button.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import PlaceholderPage from './PlaceholderPage.jsx';
import ReadinessPanel from '../components/ReadinessPanel.jsx';
import Tabs from '../components/Tabs.jsx';
import { PlainTable } from '../components/RecordTabs.jsx';
import { useToast } from '../components/Toast.jsx';
import { useDeals } from '../data/deals.js';
import { findEntity } from '../data/legalEntities.js';
import { membersOfTeam, findTeam, useTeams } from '../data/teams.js';
import { day, isLive, plural } from '../data/products/core.js';
import { DEFS, recordPath } from '../data/products/index.js';
import { COLLATERAL_BASE, COLLATERAL_POLICY, agreementDef, agreementForDeal, agreementStatus, agreementStore, agreementsOn, daysTo, hasContract, haircutDef, haircutStore } from '../data/products/collateral.js';
import { debtProductDef, instrumentDef } from '../data/products/debt.js';
import { printOverview } from '../utils/overviewPdf.js';
import { ProductList, ProductListPage, ProductNewPage, ProductViewPage } from './ProductPages.jsx';
import { ProductSimulationPage, ProductSummaryPage } from './ProductSimPages.jsx';
import './Products.css';

/* Configuration › Products: its addresses, and the two pages with tabs (Collateral Management, Debt Instruments). */

function TabbedPage({ title, tabs, children }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = tabs.find((t) => t.value === params.get('tab')) ?? tabs[0];
  return (
    <div className="prd-page">
      <PageHeader
        title={title}
        actions={
          tab.def && (
            <Button block={false} onClick={() => navigate(`${tab.def.base}/new`)}>
              <Plus size={16} />
              New
            </Button>
          )
        }
      />
      <Panel className="deal-tabs tabs-hug">
        <Tabs label={title} value={tab.value} onChange={(t) => setParams(t === tabs[0].value ? {} : { tab: t }, { replace: true })} tabs={tabs.map(({ value, label }) => ({ value, label }))} />
      </Panel>
      {children(tab)}
    </div>
  );
}

/* ---------- collateral ---------- */
function CollateralPage() {
  const [params] = useSearchParams();
  return (
    <TabbedPage
      title="Collateral Management"
      tabs={[
        { value: 'agreements', label: 'Agreements', def: agreementDef },
        { value: 'schedules', label: 'Eligibility and Haircut', def: haircutDef },
        { value: 'summary', label: 'Configuration Summary' },
      ]}
    >
      {(tab) =>
        tab.def ? (
          <Panel>
            <ProductList key={`${tab.value}-${params.get('status') ?? ''}`} def={tab.def} />
          </Panel>
        ) : (
          <CollateralSummary />
        )
      }
    </TabbedPage>
  );
}
function CollateralSummary() {
  const agreements = agreementStore.use();
  const schedules = haircutStore.use();
  const deals = useDeals();
  useTeams();
  const navigate = useNavigate();
  const toast = useToast();
  const team = findTeam('TEAM-009');
  const members = membersOfTeam(team).length;
  const live = agreements.filter(isLive);
  const noContract = live.filter((r) => r.v.scope === 'Bank-specific' && !hasContract(r.v));
  const soon = live.filter((r) => agreementStatus(r) === 'Active' && r.v.review && daysTo(r.v.review) >= 0 && daysTo(r.v.review) <= 30);
  const expired = agreements.filter((r) => agreementStatus(r) === 'Expired');
  const secured = deals.filter((d) => ['Submitted', 'Pending', 'Activated'].includes(d.status) && (d.productId === 'repo' || d.values?.secured));
  const without = secured.filter((d) => !agreementForDeal(d.values.counterparty).ok);
  const items = [
    ...(noContract.length ? noContract.map((r) => ({ id: r.id, state: 'open', text: `${r.id} ${r.v.name}: no signed contract (COL-034)` })) : [{ id: 'contracts', state: 'done', text: 'Every bank agreement has a signed contract' }]),
    { id: 'users', state: members ? 'done' : 'open', text: members ? `Users and roles set (Collateral Desk, ${plural(members, 'member')})` : 'Users and roles: the Collateral Desk has no members' },
    { id: 'deals', state: without.length ? 'open' : 'done', text: without.length ? `${plural(without.length, 'deal')} without an active agreement (COL-033)` : 'Every repo and secured deal has an active agreement' },
    ...expired.map((r) => ({ id: `x${r.id}`, state: 'open', text: `${r.id} ${r.v.name}: not active (COL-002)` })),
    ...soon.map((r) => ({ id: `s${r.id}`, state: 'open', text: `${r.id} ${r.v.name}: review date in ${plural(daysTo(r.v.review), 'day')} (COL-003)` })),
  ];
  const open = items.filter((x) => x.state !== 'done').length;
  const line = open ? `Sign-off waits for ${open} open ${open === 1 ? 'item' : 'items'}` : 'Ready for sign-off';
  const cards = [
    [CheckCircle2, 'Active', live.filter((r) => agreementStatus(r) === 'Active').length, 2, 'Active'],
    [Clock, 'Pending approval', agreements.filter((r) => r.status === 'Pending approval').length, 5, 'Pending approval'],
    [TriangleAlert, 'Expired', expired.length, 4, 'Expired'],
    [CalendarClock, 'Review in 30 days', soon.length, 1, 'review'],
  ];
  const sched = schedules.map((r) => [r.id, r.v.name, `v${r.version}`, agreementsOn(r.id).length]);
  const policy = COLLATERAL_POLICY.rows;
  const print = () => {
    const ok = printOverview({ title: 'Collateral Configuration Summary', subtitle: findEntity(agreements[0]?.v.entity)?.fullName, tabs: [{ label: 'Eligibility and Haircut', sections: [{ title: 'Schedules', columns: ['Schedule', 'Name', 'Version', 'Agreements'], rows: sched }] }, { label: 'Bank policy', sections: [{ title: `Version ${COLLATERAL_POLICY.version}, approved ${day(COLLATERAL_POLICY.approved)}`, columns: ['Setting', 'Value', 'Effect'], rows: policy }] }], blocks: [{ title: 'Readiness', items: [...items, { state: open ? 'open' : 'done', text: `${line} (COL-020)` }] }] });
    if (!ok) toast('Allow pop-ups to export a PDF.', { tone: 'warning' });
  };
  return (
    <>
      <div className="prd-row-end">
        <b className="prd-strong">{findEntity(agreements[0]?.v.entity)?.fullName}</b>
        <Button block={false} variant="outline" onClick={print}>
          <FileDown size={15} />
          Export PDF
        </Button>
      </div>
      <ReadinessPanel items={[...items, { id: 'sign', state: open ? 'open' : 'done', text: `${line} (COL-020)` }]} status={line} />
      <div className="prd-cards">
        {cards.map(([Icon, label, n, tone, status]) => (
          <button key={label} type="button" onClick={() => navigate(`${COLLATERAL_BASE}?status=${encodeURIComponent(status)}`)}>
            <span className={`prd-cards__ico pastel-${tone}`}>
              <Icon size={17} strokeWidth={1.8} />
            </span>
            <small>{label}</small>
            <b>{n}</b>
          </button>
        ))}
      </div>
      <Panel title="Eligibility and Haircut">
        <PlainTable columns={['Schedule', 'Name', 'Version', 'Agreements using it']} rows={sched} onRow={(i) => navigate(recordPath(haircutDef, schedules[i].id))} />
      </Panel>
      {without.length > 0 && (
        <Panel title="Deals without an agreement" count={without.length}>
          <PlainTable columns={['Deal', 'Counterparty', 'Why']} rows={without.map((d) => [d.ref, d.counterpartyName, agreementForDeal(d.values.counterparty).why])} />
        </Panel>
      )}
      <Panel title="Bank policy" actions={<span className="prd-note">{`Version ${COLLATERAL_POLICY.version}, approved ${day(COLLATERAL_POLICY.approved)}`}</span>}>
        <PlainTable columns={['Setting', 'Value', 'Effect']} rows={policy} />
      </Panel>
    </>
  );
}

/* ---------- debt ---------- */
function DebtPage() {
  const [params] = useSearchParams();
  return (
    <TabbedPage
      title="Debt Instruments"
      tabs={[
        { value: 'products', label: 'Debt Products', def: debtProductDef },
        { value: 'instruments', label: 'Debt Instruments', def: instrumentDef },
      ]}
    >
      {(tab) => (
        <Panel>
          <ProductList key={`${tab.value}-${params.get('product') ?? ''}`} def={tab.def} />
        </Panel>
      )}
    </TabbedPage>
  );
}

// an old edit address opens the view with its form open
function EditAddress({ family }) {
  const { id } = useParams();
  return <Navigate to={`${recordPath(DEFS[family], id)}?edit=1`} replace />;
}
const record = (path, family, summary) => [
  <Route key={`${path}-new`} path={`${path}/new`} element={<ProductNewPage family={family} />} />,
  <Route key={`${path}-view`} path={`${path}/:id`} element={<ProductViewPage family={family} />} />,
  <Route key={`${path}-edit`} path={`${path}/:id/edit`} element={<EditAddress family={family} />} />,
  ...(summary
    ? [
        <Route key={`${path}-sim`} path={`${path}/:id/simulation`} element={<ProductSimulationPage family={family} />} />,
        <Route key={`${path}-sum`} path={`${path}/:id/summary`} element={<ProductSummaryPage family={family} />} />,
      ]
    : []),
];

// every address under /configuration/products/*
export default function ProductRoutes() {
  return (
    <Routes>
      <Route index element={<Navigate to="fx" replace />} />
      {[
        ['fx', 'fx'],
        ['money-market-placement', 'mm'],
        ['repo', 'repo'],
        ['charges', 'charge'],
      ].flatMap(([path, family]) => [<Route key={path} path={path} element={<ProductListPage key={family} family={family} />} />, ...record(path, family, true)])}
      <Route path="collateral-management" element={<CollateralPage />} />
      {record('collateral-management/agreements', 'agreement')}
      {record('collateral-management/schedules', 'haircut')}
      <Route path="debt-instruments" element={<DebtPage />} />
      {record('debt-instruments/products', 'debtProduct')}
      {record('debt-instruments/instruments', 'instrument')}
      <Route path="*" element={<PlaceholderPage />} />
    </Routes>
  );
}
