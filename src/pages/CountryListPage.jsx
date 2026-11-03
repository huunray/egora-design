import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import CountriesTable from '../components/CountriesTable.jsx';
import PullCountriesModal from '../components/PullCountriesModal.jsx';
import { COUNTRY_BASE } from '../hooks/useCountryActions.jsx';
import './CountryPages.css';

// Countries are pulled from the ISO 3166 reference; creating one by hand stays available behind the "+"
export default function CountryListPage() {
  const navigate = useNavigate();
  const [pulling, setPulling] = useState(false);

  return (
    <div className="country-page">
      <PageHeader
        title="Countries"
        subtitle="Define and manage countries used in the treasury application."
        actions={
          <>
            <IconButton label="New country" variant="outline" onClick={() => navigate(`${COUNTRY_BASE}/new`)}>
              <Plus size={18} />
            </IconButton>
            <Button block={false} onClick={() => setPulling(true)}>
              <Download size={16} />
              Pull
            </Button>
          </>
        }
      />
      <CountriesTable onPull={() => setPulling(true)} />
      {pulling && <PullCountriesModal onClose={() => setPulling(false)} />}
    </div>
  );
}
