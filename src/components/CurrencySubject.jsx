import Flag from './Flag.jsx';
import { PairLabel } from './PairsTable.jsx';
import { currencyFlagCode, findCurrency } from '../data/currencies.js';
import './CurrenciesTable.css';

// A currency ("USD") or a pair ("USD/NGN"), shown with its flag(s).
export default function CurrencySubject({ value, size = 18 }) {
  if (value?.includes('/')) {
    const [base, quote] = value.split('/');
    return <PairLabel pair={{ base, quote }} size={size} />;
  }
  return (
    <span className="pair-cell">
      <Flag code={currencyFlagCode(findCurrency(value) ?? { code: value })} size={size} />
      {value}
    </span>
  );
}
