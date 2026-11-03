import GroupSection from './GroupSection.jsx';

export const CURRENCY_SECTION = '/static-data/currency';

// List-page frame for the Currency category (tabs across the top).
export default function CurrencySection(props) {
  return <GroupSection group="currency" {...props} />;
}
