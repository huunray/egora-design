// The Product Map form's two lookups (registered into the shared LOOKUPS so LookupField can use them):
//   msgCustomer — SWIFT CUSTOMER (any sender) first, then every active legal entity, keyed by short name
//   msgProduct  — Any deal, Settlement transfers, then every deal product
import { LOOKUPS } from '../lookups.jsx';
import { activeEntities } from '../legalEntities.js';
import { MAP_TARGETS, SWIFT_CUSTOMER } from './productMap.js';

const SWIFT_ROW = { id: SWIFT_CUSTOMER.code, shortName: SWIFT_CUSTOMER.code, fullName: SWIFT_CUSTOMER.name, typeCode: 'Any', countryOfResidence: '—' };
const customers = () => [SWIFT_ROW, ...activeEntities().map((e) => ({ id: e.shortName, shortName: e.shortName, fullName: e.fullName, typeCode: e.typeCode, countryOfResidence: e.countryOfResidence }))];

Object.assign(LOOKUPS, {
  msgCustomer: {
    title: 'Select Customer',
    searchPlaceholder: 'Search short or full name…',
    items: customers,
    get: (id) => customers().find((c) => c.id === id),
    id: (c) => c.id,
    label: (c) => (c ? c.fullName : ''),
    searchText: (c) => `${c.shortName} ${c.fullName}`,
    columns: [
      { key: 'shortName', header: 'Short name', render: (c) => <b>{c.shortName}</b> },
      { key: 'fullName', header: 'Full name' },
      { key: 'typeCode', header: 'Type' },
      { key: 'country', header: 'Country', render: (c) => c.countryOfResidence },
    ],
    filters: [{ key: 'type', label: 'Type', get: (c) => c.typeCode }],
  },
  msgProduct: {
    title: 'Select Product',
    searchPlaceholder: 'Search products…',
    items: () => MAP_TARGETS,
    get: (id) => MAP_TARGETS.find((t) => t.id === id),
    id: (t) => t.id,
    label: (t) => (t ? t.name : ''),
    searchText: (t) => `${t.name} ${t.category}`,
    columns: [
      { key: 'name', header: 'Product', render: (t) => <b>{t.name}</b> },
      { key: 'category', header: 'Category' },
    ],
    filters: [{ key: 'category', label: 'Category', get: (t) => t.category }],
  },
});

export const PRODUCT_MAP_LOOKUPS = true;
