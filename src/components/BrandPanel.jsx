import { useRef } from 'react';
import Logo from './Logo.jsx';
import NetworkGraphic from './NetworkGraphic.jsx';
import StatCard from './StatCard.jsx';
import Ticker from './Ticker.jsx';
import './BrandPanel.css';

const STATS = [
  { label: 'Managed', value: '$4.2B' },
  { label: 'Yield', value: '5.38%', positive: true },
  { label: 'Uptime', value: '99.99' },
];

export default function BrandPanel() {
  const panelRef = useRef(null);
  const hubRef = useRef(null);

  return (
    <aside className="brand" ref={panelRef}>
      <NetworkGraphic containerRef={panelRef} hubRef={hubRef} />

      <div className="brand__logo">
        <Logo width={128} />
      </div>

      <div className="brand__body">
        <div className="brand__hub" ref={hubRef}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5" />
          </svg>
        </div>
        <h1 className="brand__title">
          Egora Treasury,
          <br />
          moving in real time.
        </h1>
        <p className="brand__tagline">Smarter Treasury. Sharper Investments. Total Control.</p>
        <p className="brand__sub">The Complete Platform Built for Financial Institutions Ready to Lead.</p>
        <div className="brand__stats">
          {STATS.map((s) => (
            <StatCard key={s.label} {...s} />
          ))}
        </div>
      </div>

      <Ticker />
    </aside>
  );
}
