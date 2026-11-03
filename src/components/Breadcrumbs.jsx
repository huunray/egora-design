import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import useBreadcrumbs from '../hooks/useBreadcrumbs.js';
import './Breadcrumbs.css';

export default function Breadcrumbs() {
  const crumbs = useBreadcrumbs();

  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={`${c.label}-${i}`} className={last ? 'is-current' : undefined}>
              {c.to && !last ? (
                <Link to={c.to} title={c.label}>
                  {c.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} title={c.label}>
                  {c.label}
                </span>
              )}
              {!last && <ChevronRight size={14} className="crumbs__sep" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
