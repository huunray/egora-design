import { useState } from 'react';
import { ArrowLeftRight, BarChart3, Check, ChevronRight, Coins, Landmark, Layers, MousePointerClick, PiggyBank, TrendingUp } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import { DEAL_CATEGORIES, findProduct, productsIn, subProductsFor } from '../config/dealProducts.js';
import { formatDate } from '../utils/format.js';

const CATEGORY_ICONS = { fx: ArrowLeftRight, fi: Landmark, mm: Coins, deriv: TrendingUp, funds: PiggyBank, equity: BarChart3 };

/**
 * New Deal: choose a category, then a product, then a sub-product. onPick(productId, subProductId).
 * `current` ({ productId, subProductId }) opens on what's already chosen (Change product).
 */
export default function DealProductPicker({ open, onClose, onPick, current }) {
  return open ? <Picker onClose={onClose} onPick={onPick} current={current} /> : null;
}

function Step({ n, title, done, active }) {
  return (
    <h3 className={`deal-picker__step${active ? ' is-active' : ''}${done ? ' is-done' : ''}`}>
      <span className="deal-picker__num">{done ? <Check size={11} strokeWidth={3} /> : n}</span>
      {title}
    </h3>
  );
}

function Picker({ onClose, onPick, current }) {
  const startProduct = current?.productId ?? '';
  const startCategory = startProduct ? (DEAL_CATEGORIES.find((c) => productsIn(c.id).some((p) => p.id === startProduct))?.id ?? '') : '';
  const [category, setCategory] = useState(startCategory || DEAL_CATEGORIES[0].id);
  const [product, setProduct] = useState(startProduct);
  const products = productsIn(category);
  const subs = product ? subProductsFor(product) : [];
  const currentSub = current?.productId === product ? current?.subProductId : '';
  const path = [DEAL_CATEGORIES.find((c) => c.id === category)?.name, findProduct(product)?.name].filter(Boolean);

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      icon={Layers}
      title="New Deal"
      actions={
        <>
          <span className="deal-picker__path">
            {path.map((p, i) => (
              <span key={p}>
                {i > 0 && <ChevronRight size={13} />}
                {p}
              </span>
            ))}
          </span>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <div className="deal-picker">
        {/* 1 · Category */}
        <div className="deal-picker__col deal-picker__col--cats">
          <Step n={1} title="Category" done active={false} />
          <ul>
            {DEAL_CATEGORIES.map((c) => {
              const Icon = CATEGORY_ICONS[c.id] ?? Layers;
              const on = c.id === category;
              return (
                <li key={c.id}>
                  <button type="button" className={`deal-picker__item deal-picker__item--cat${on ? ' is-current' : ''}`} aria-current={on ? 'true' : undefined} onClick={() => (setCategory(c.id), setProduct(''))}>
                    <span className="deal-picker__icon">
                      <Icon size={15} />
                    </span>
                    <span className="deal-picker__name">{c.name}</span>
                    <span className="deal-picker__count">{productsIn(c.id).length}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* 2 · Product */}
        <div className="deal-picker__col">
          <Step n={2} title="Product" done={Boolean(product)} active={!product} />
          <ul>
            {products.map((p) => {
              const on = p.id === product;
              const count = subProductsFor(p.id).length;
              return (
                <li key={p.id}>
                  <button type="button" className={`deal-picker__item${on ? ' is-current' : ''}`} aria-current={on ? 'true' : undefined} onClick={() => setProduct(p.id)}>
                    <span className="deal-picker__name">
                      {p.name}
                      <small>
                        {count} sub-product{count === 1 ? '' : 's'}
                      </small>
                    </span>
                    <ChevronRight size={15} className="deal-picker__chev" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* 3 · Sub-product */}
        <div className="deal-picker__col deal-picker__col--subs">
          <Step n={3} title="Sub-product" active={Boolean(product)} />
          {product ? (
            <ul>
              {subs.map((s) => {
                const facts = [s.rate != null && `${s.rate}%`, s.maturityDate && `Matures ${formatDate(s.maturityDate)}`, s.issuer].filter(Boolean);
                return (
                  <li key={s.id}>
                    <button type="button" className={`deal-picker__sub${s.id === currentSub ? ' is-current' : ''}`} onClick={() => onPick(product, s.id)}>
                      <span className="deal-picker__sub-head">
                        <b>{s.name}</b>
                        {s.currency && <span className="deal-picker__ccy">{s.currency}</span>}
                      </span>
                      {facts.length > 0 && <small>{facts.join(' · ')}</small>}
                    </button>
                  </li>
                );
              })}
              {subs.length === 0 && <li className="deal-picker__none">None available.</li>}
            </ul>
          ) : (
            <div className="deal-picker__empty">
              <span>
                <MousePointerClick size={20} />
              </span>
              <b>Choose a product</b>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
