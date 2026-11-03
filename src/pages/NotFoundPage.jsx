import { useNavigate } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';

// Any address the app doesn't have: you stay signed in, inside the app
export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div>
      <PageHeader title="Page not found" />
      <Panel>
        <EmptyState
          icon={Compass}
          title="We couldn’t find that page"
          description="The address may be mistyped, or the page may have moved. Use the menu, or go back home."
          action={
            <Button block={false} onClick={() => navigate('/home')}>
              <Home size={16} />
              Go to Home
            </Button>
          }
        />
      </Panel>
    </div>
  );
}
