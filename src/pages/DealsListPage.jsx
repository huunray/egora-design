import PageHeader from '../components/PageHeader.jsx';
import MyDealsTable from '../components/MyDealsTable.jsx';
import NewDealMenu from '../components/NewDealMenu.jsx';
import { useDeals } from '../data/deals.js';
import './DealPages.css';

// Operation › Deals: the single deals (a batch's deals arrive here once the batch is fully approved)
export default function DealsListPage() {
  const deals = useDeals();
  return (
    <div className="deal-page">
      <PageHeader title="Deals" subtitle="View, manage, and create treasury deals, one at a time or in batches." actions={<NewDealMenu />} />
      <MyDealsTable deals={deals} />
    </div>
  );
}
