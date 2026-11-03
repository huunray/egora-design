import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Button from '../components/Button.jsx';
import MyDealsTable from '../components/MyDealsTable.jsx';
import DealProductPicker from '../components/DealProductPicker.jsx';
import { useDeals } from '../data/deals.js';
import { newDealPath } from '../hooks/useDealActions.jsx';
import './DealPages.css';

// Operation › My Deals
export default function DealsListPage() {
  const navigate = useNavigate();
  const deals = useDeals();
  const [picking, setPicking] = useState(false);

  return (
    <div className="deal-page">
      <PageHeader
        title="My Deals"
        subtitle="View, manage, and create treasury deals across multiple products."
        actions={
          <Button block={false} onClick={() => setPicking(true)}>
            <Plus size={16} />
            New Deal
          </Button>
        }
      />
      <MyDealsTable deals={deals} />
      <DealProductPicker open={picking} onClose={() => setPicking(false)} onPick={(product, template) => navigate(newDealPath({ product, template }))} />
    </div>
  );
}
