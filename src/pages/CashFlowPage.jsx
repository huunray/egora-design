import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { PlainTable } from '../components/RecordTabs.jsx';
import { CF_COLUMNS, CF_LAYOUTS, CF_PREREQS, CF_PREREQ_RULES, CF_RULES, layoutOfProduct } from '../data/cashflow.js';
import { PRODUCT_FAMILIES, subtypeOf } from '../data/products/catalog.js';
import { recordPath } from '../data/products/index.js';
import { ProductStatus } from './ProductPages.jsx';
import './Products.css';
import './MarketData.css';
import './CashFlow.css';

/*
 * Configuration › Cash Flow (EGORA-BRD-CF-001 v2.0, configuration parts only). Read-only: nothing is set up for cash
 * flows. Layouts (SCR-01 to SCR-05, with the products each one serves), Rules (8.1 common columns and rules) and
 * Prerequisites (Part 1). The schedules themselves live on the deals.
 */
const TABS = [
  { value: 'layouts', label: 'Layouts' },
  { value: 'rules', label: 'Rules' },
  { value: 'prerequisites', label: 'Prerequisites' },
];

export default function CashFlowPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'layouts';
  const set = (next) => setParams(next, { replace: true });
  return (
    <div className="prd-page mdg-page">
      <PageHeader title="Cash Flow" />
      <Panel className="tabs-track mdg-track">
        <Tabs label="Cash Flow" value={tab} onChange={(t) => set(t === 'layouts' ? {} : { tab: t })} tabs={TABS} />
      </Panel>
      {tab === 'layouts' && <LayoutsTab layoutId={params.get('layout')} onLayout={(id) => set({ layout: id })} />}
      {tab === 'rules' && <RulesTab />}
      {tab === 'prerequisites' && <PrereqTab />}
    </div>
  );
}

// every product with the layout its type and subtype give it (a mixed debt product counts under both of its layouts)
function useProductsByLayout() {
  const lists = PRODUCT_FAMILIES.map((p) => p.def.store.use());
  const by = Object.fromEntries(CF_LAYOUTS.map((l) => [l.id, []]));
  PRODUCT_FAMILIES.forEach((p, i) => {
    const field = p.def.tabs[0].sections[0].fields.find((x) => x.key === 'cfLayout');
    lists[i].forEach((r) => {
      const l = layoutOfProduct(p.key, field ? field.shape(r.v) : r.v);
      if (!l) return;
      [l.id, l.also].filter(Boolean).forEach((id) => by[id].push({ p, r }));
    });
  });
  return by;
}

/* ---------- Layouts: the five layouts left, the chosen one right ---------- */
function LayoutsTab({ layoutId, onLayout }) {
  const navigate = useNavigate();
  const by = useProductsByLayout();
  const layout = CF_LAYOUTS.find((l) => l.id === layoutId) ?? CF_LAYOUTS[0];
  const products = by[layout.id];
  return (
    <div className="cf-split">
      <Panel className="cf-list">
        <ul>
          {CF_LAYOUTS.map((l) => (
            <li key={l.id}>
              <button type="button" className={`cf-item cf-item--${l.id}${l.id === layout.id ? ' is-on' : ''}`} onClick={() => onLayout(l.id)}>
                <span className="cf-item__code">{l.code}</span>
                <b>{l.name}</b>
                <small>{l.usedBy}</small>
                <span className="cf-item__count">{by[l.id].length}</span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>
      <div className="cf-detail">
        <DetailSection
          title={`${layout.name} layout`}
          actions={<span className={`cf-chip cf-chip--${layout.id}`}>{layout.code}</span>}
          fields={[
            ['Used by', layout.usedBy, { span: 2 }],
            ['Rows produced', layout.rows, { span: 2 }],
            ['How it is built', layout.built, { wide: true }],
            ['Amount formula', layout.formula, { wide: true }],
            ['Worked example', layout.example, { wide: true }],
          ]}
        />
        <Panel title="Layout columns" count={layout.columns.length}>
          <div className="cf-pad">
            <PlainTable columns={['Column', 'Meaning and rule', 'Downstream impact']} rows={layout.columns.map(([c, m, d]) => [<b key="c">{c}</b>, m, d])} />
          </div>
        </Panel>
        {layout.variants && (
          <Panel title="Variants on this layout" count={layout.variants.length}>
            <div className="cf-pad">
              <PlainTable columns={['Variant', 'How the rows differ', 'Example']} rows={layout.variants.map(([v, h, e]) => [<b key="v">{v}</b>, h, e])} />
            </div>
          </Panel>
        )}
        <Panel title="Products on this layout" count={products.length}>
          <div className="cf-pad">
            {products.length ? (
              <PlainTable
                columns={['Code', 'Name', 'Product Type', 'Product Subtype', 'Status']}
                rows={products.map(({ p, r }) => [r.v.code || r.id, <b key="n">{r.v.name}</b>, p.label, subtypeOf(p.def, r.v), <ProductStatus key="s" def={p.def} r={r} />])}
                onRow={(i) => navigate(recordPath(products[i].p.def, products[i].r.id))}
              />
            ) : (
              <p className="mdg-none">No product uses this layout yet.</p>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

/* ---------- Rules: 8.1 common columns and the rules fixed in Egora ---------- */
function RulesTab() {
  return (
    <>
      <Panel title="Common columns" count={CF_COLUMNS.length}>
        <div className="cf-pad">
          <PlainTable columns={['Column', 'Meaning and rule', 'Downstream impact']} rows={CF_COLUMNS.map(([c, m, d]) => [<b key="c">{c}</b>, m, d])} />
        </div>
      </Panel>
      <Panel title="Common rules" count={CF_RULES.length}>
        <div className="cf-pad">
          <PlainTable columns={['Rule', 'Definition']} rows={CF_RULES.map(([r, d]) => [<b key="r">{r}</b>, d])} />
        </div>
      </Panel>
    </>
  );
}

/* ---------- Prerequisites: Part 1, each owned by another module ---------- */
function PrereqTab() {
  const navigate = useNavigate();
  return (
    <>
      <Panel title="Prerequisites" count={CF_PREREQS.length}>
        <div className="cf-pad">
          <PlainTable
            columns={['#', 'Prerequisite', 'Owner', 'What the schedule takes from it']}
            rows={CF_PREREQS.map(([name, owner, to, takes], i) => [
              <span key="n" className="muted num">{i + 1}</span>,
              <b key="p">{name}</b>,
              <button key="o" type="button" className="cf-owner" onClick={() => navigate(to)}>
                {owner}
                <ArrowUpRight size={13} />
              </button>,
              takes,
            ])}
          />
        </div>
      </Panel>
      <Panel title="Prerequisite rules" count={CF_PREREQ_RULES.length}>
        <div className="cf-pad">
          <PlainTable columns={['ID', 'Rule']} rows={CF_PREREQ_RULES.map(([id, r]) => [<span key="i" className="cf-chip">{id}</span>, r])} />
        </div>
      </Panel>
    </>
  );
}
