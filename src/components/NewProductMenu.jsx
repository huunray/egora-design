import { useNavigate } from 'react-router-dom';
import { ChevronDown, Plus, Repeat } from 'lucide-react';
import Menu from './Menu.jsx';
import { PRODUCT_FAMILIES, categoryOptions } from '../data/products/catalog.js';

/**
 * "New Product ▾" (All Products, 7 Dec 2026): the button opens a plain list of the product categories (Static Data ›
 * Domain Data › Product Category, active ones only), the same menu as a deal's row actions, so a category added later
 * is just one more line. Picking one opens that category's New Product form.
 * `change`: the New Product form's "Change category" button (like a new deal's Change product); the category in use is
 * left out, and `onPick` decides how to leave the form (it asks first when there are unsaved changes).
 * `newLabel`: the button's words when it is not New Product (New settings in Revaluation); `compact`: the small + beside a
 * record's title instead of a button.
 */
export default function NewProductMenu({ to, change = null, onPick, newLabel = 'New Product', compact = false }) {
  const navigate = useNavigate();
  const items = categoryOptions()
    .filter((o) => o.value !== change)
    .map((o) => ({
      label: o.label,
      icon: PRODUCT_FAMILIES.find((p) => p.key === o.value)?.def.icon,
      onClick: () => (onPick ? onPick(to(o.value)) : navigate(to(o.value))),
    }));
  return (
    <Menu
      label={change ? 'Change category' : newLabel}
      triggerClassName={compact ? 'prd-plus' : `btn btn--${change ? 'neutral' : 'primary'} btn--inline btn--sm`}
      trigger={
        compact ? (
          <Plus size={16} />
        ) : (
        <>
          {change ? <Repeat size={14} /> : <Plus size={15} />}
          {change ? 'Change category' : newLabel}
          <ChevronDown size={15} />
        </>
        )
      }
      items={items}
    />
  );
}
