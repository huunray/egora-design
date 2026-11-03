import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import './LinkTile.css';

// Clickable tile pointing to a linked record: icon, small label, main line and a meta line.
export default function LinkTile({ to, icon, label, title, meta }) {
  return (
    <Link to={to} className="link-tile">
      <span className="link-tile__icon">{icon}</span>
      <span className="link-tile__text">
        <span className="link-tile__label">{label}</span>
        <span className="link-tile__main">{title}</span>
        {meta && <span className="link-tile__meta">{meta}</span>}
      </span>
      <ArrowRight size={16} className="link-tile__arrow" />
    </Link>
  );
}

export function LinkTiles({ children }) {
  return <div className="link-tiles">{children}</div>;
}
