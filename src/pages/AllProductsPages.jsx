import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MoreVertical, Plus, SearchX } from 'lucide-react';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import SelectField from '../components/SelectField.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { PRODUCTS_BASE, day } from '../data/products/core.js';
import { PRODUCT_FAMILIES, familyOf, subtypeOf } from '../data/products/catalog.js';
import { recordPath } from '../data/products/index.js';
import { ProductForm, ProductStatus } from './ProductPages.jsx';
import './Products.css';

/* Configuration › Products › All Products (2 Dec 2026): every product type in one table, and one New Product form whose
   first field, Product Type, loads that type's own steps, fields and rules. */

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
    return PRODUCT_FAMILIES.flatMap((p, i) =>
      lists[i].map((r) => ({ id: `${p.key}:${r.id}`, r, p, subtype: subtypeOf(p.def, r.v) }))
    ).filter((x) => (type === ALL || x.p.key === type) && (!s || `${x.r.id} ${x.r.v.code} ${x.r.v.name} ${x.p.label} ${x.subtype}`.toLowerCase().includes(s)));
  }, [lists, q, type]);
  const open = (x, more = '') => navigate(`${recordPath(x.p.def, x.r.id)}${more}`);
  return (
    <div className="prd-page">
      <PageHeader title="All Products" />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search name, code or subtype"
          filters={[{ key: 'type', label: 'Product Type', value: type, allLabel: 'All Products', options: TYPE_OPTIONS, onChange: (t) => setParams(t === ALL ? {} : { type: t }, { replace: true }) }]}
          actions={
            <Button block={false} className="btn--sm" onClick={() => navigate(`${NEW_PATH}${type === ALL ? '' : `?type=${type}`}`)}>
              <Plus size={15} />
              New Product
            </Button>
          }
        />
        <DataTable
          pageSize={10}
          rows={rows}
          onRowClick={(x) => open(x)}
          empty={<EmptyState icon={SearchX} title="Nothing matches your filters" />}
          columns={[
            { key: 'sn', header: 'S/N', width: 56, render: (_x, i) => <span className="muted num">{i + 1}</span> },
            { key: 'type', header: 'Product Type', sortable: true, sortValue: (x) => x.p.label, render: (x) => x.p.label },
            { key: 'subtype', header: 'Product Subtype', sortable: true, sortValue: (x) => x.subtype, render: (x) => x.subtype },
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

/* ---------- New Product: General › Product Type first (Foreign Exchange by default), then that type's own form ---------- */
export function AllProductsNewPage() {
  const [params, setParams] = useSearchParams();
  const family = familyOf(params.get('type')) ?? PRODUCT_FAMILIES[0];
  const lead = <SelectField label="Product Type" required value={family.key} options={TYPE_OPTIONS} onChange={(e) => e.target.value && setParams({ type: e.target.value }, { replace: true })} />;
  return <ProductForm key={family.key} def={family.def} lead={lead} title="New Product" />;
}
