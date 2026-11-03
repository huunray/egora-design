import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import CurrencySection from '../components/CurrencySection.jsx';
import Button from '../components/Button.jsx';
import CurrenciesTable from '../components/CurrenciesTable.jsx';
import { CURRENCY_BASE } from '../hooks/useCurrencyActions.jsx';

export default function CurrencyListPage() {
  const navigate = useNavigate();
  return (
    <CurrencySection
      table="currency-definition"
      subtitle="Define and manage currencies used in the treasury application."
      actions={
        <Button block={false} onClick={() => navigate(`${CURRENCY_BASE}/new`)}>
          <Plus size={16} />
          New currency
        </Button>
      }
    >
      <CurrenciesTable />
    </CurrencySection>
  );
}
