import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import CurrencySection from '../components/CurrencySection.jsx';
import Button from '../components/Button.jsx';
import PairsTable from '../components/PairsTable.jsx';
import { PAIRS_BASE } from '../hooks/usePairActions.jsx';

export default function PairListPage() {
  const navigate = useNavigate();
  return (
    <CurrencySection
      table="pairs"
      subtitle="How each currency pair is quoted, settled and risk-flagged. Each pair exists in both directions; one is the position reference."
      actions={
        <Button block={false} onClick={() => navigate(`${PAIRS_BASE}/new`)}>
          <Plus size={16} />
          New currency pair
        </Button>
      }
    >
      <PairsTable />
    </CurrencySection>
  );
}
