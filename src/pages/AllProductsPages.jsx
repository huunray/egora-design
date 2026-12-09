import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { MoreVertical, SearchX } from 'lucide-react';
import NewProductMenu from '../components/NewProductMenu.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { PRODUCTS_BASE, day } from '../data/products/core.js';
import { PRODUCT_FAMILIES, categoryOptions, familyOf, subtypeOf } from '../data/products/catalog.js';
import { recordPath } from '../data/products/index.js';
import { ProductForm, ProductStatus } from './ProductPages.jsx';
import './Products.css';

/* Configuration › Products › All Products (2 Dec 2026): every product in one table. New Product (7 Dec 2026) opens a menu
   of the product categories (Static Data › Domain Data › Product Category), like New Deal; the category picked opens
   its own New Product form, which names the category under its title and has Change category (like Change product). */

const TYPE_OPTIONS = PRODUCT_FAMILIES.map((p) => ({ value: p.key, label: p.label }));
const NEW_PATH = `${PRODUCTS_BASE}/all/new`;

export function AllProductsPage() {
  const lists = PRODUCT_FAMILIES.map((p) => p.def.store.use());
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const type = familyOf(params.get('type')) ? params.get('type') : ALL;
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const groups = PRODUCT_FAMILIES.map((p, i) =>
      lists[i]
        .map((r) => ({ id: `${p.key}:${r.id}`, r, p, subtype: subtypeOf(p.def, r.v) }))
        .filter((x) => (type === ALL || x.p.key === type) && (!s || `${x.r.id} ${x.r.v.code} ${x.r.v.name} ${x.p.label} ${x.subtype}`.toLowerCase().includes(s)))
    );
    // mixed, not one category after another (8 Dec 2026): one product from each category in turn
    const mixed = [];
    for (let k = 0; k < Math.max(0, ...groups.map((g) => g.length)); k++) groups.forEach((g) => g[k] && mixed.push(g[k]));
    return mixed;
  }, [lists, q, type]);
  const open = (x, more = '') => navigate(`${recordPath(x.p.def, x.r.id)}${more}`);
  return (
    <div className="prd-page">
      <PageHeader title="All Products" />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search name, code or product type"
          filters={[{ key: 'type', label: 'Product Category', value: type, allLabel: 'All Products', options: TYPE_OPTIONS, onChange: (t) => setParams(t === ALL ? {} : { type: t }, { replace: true }) }]}
          actions={
            <NewProductMenu to={(key) => `${NEW_PATH}?type=${key}`} />
          }
        />
        <DataTable
          pageSize={10}
          rows={rows}
          onRowClick={(x) => open(x)}
          empty={<EmptyState icon={SearchX} title="Nothing matches your filters" />}
          columns={[
            { key: 'sn', header: 'S/N', width: 56, render: (_x, i) => <span className="muted num">{i + 1}</span> },
            { key: 'type', header: 'Product Category', sortable: true, sortValue: (x) => x.p.label, render: (x) => x.p.label },
            { key: 'subtype', header: 'Product Type', sortable: true, sortValue: (x) => x.subtype, render: (x) => x.subtype },
            { key: 'name', header: 'Name', wrap: true, sortable: true, sortValue: (x) => x.r.v.name ?? '', render: (x) => <b className="prd-strong">{x.r.v.name}</b> },
            { key: 'from', header: 'Effective From', sortable: true, sortValue: (x) => x.r.v.from ?? '', render: (x) => day(x.r.v.from) },
            { key: 'version', header: 'Version', sortable: true, sortValue: (x) => x.r.version, render: (x) => `v${x.r.version}` },
            { key: 'status', header: 'Status', render: (x) => <ProductStatus def={x.p.def} r={x.r} /> },
            {
              key: 'actions',
              header: 'Actions',
              width: 72,
              align: 'right',
              render: (x) => (
                <span onClick={(e) => e.stopPropagation()}>
                  <Menu label={`Actions for ${x.r.id}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'View', onClick: () => open(x) }, { label: 'Edit', disabled: Boolean(x.r.pending), disabledReason: 'A change is waiting for approval', onClick: () => open(x, '?edit=1') }]} />
                </span>
              ),
            },
          ]}
        />
      </Panel>
    </div>
  );
}

/* ---------- New Product: the category picked from the New Product menu; without one, back to All Products ---------- */
export function AllProductsNewPage() {
  const [params] = useSearchParams();
  const family = familyOf(params.get('type'));
  if (!family) return <Navigate to={`${PRODUCTS_BASE}/all`} replace />;
  const category = categoryOptions(family.key).find((o) => o.value === family.key)?.label ?? family.label;
  return (
    <ProductForm
      key={family.key}
      def={family.def}
      title="New Product"
      badge={
        // the category picked stands out on the title line, after Draft: its icon and name on a soft purple chip (7 Dec 2026)
        <span className="prd-category">
          <family.def.icon size={14} strokeWidth={2} aria-hidden="true" />
          {category}
        </span>
      }
      actions={(leave) => <NewProductMenu change={family.key} to={(key) => `${NEW_PATH}?type=${key}`} onPick={leave} />}
    />
  );
}
