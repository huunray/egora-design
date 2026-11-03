import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import './ChangeIndicator.css';

/**
 * Small trend pill used for any up/down movement (KPIs, market rates).
 * direction: 'up' | 'down' | 'flat'. `good` overrides colour when a fall is positive.
 */
export default function ChangeIndicator({ value, direction = 'up', good = direction === 'up' }) {
  const Icon = direction === 'flat' ? Minus : direction === 'down' ? TrendingDown : TrendingUp;
  const tone = direction === 'flat' ? 'flat' : good ? 'good' : 'bad';

  return (
    <span className={`change change--${tone}`}>
      <Icon size={13} />
      {value}
    </span>
  );
}
