import { Link } from 'react-router-dom';
import './BackLink.css';

export default function BackLink({ to, children }) {
  return (
    <Link to={to} className="back">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      {children}
    </Link>
  );
}
