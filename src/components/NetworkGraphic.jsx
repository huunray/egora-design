import { useEffect, useState } from 'react';
import './NetworkGraphic.css';

// Counterparties spread around the panel, as fractions of its width/height.
// `to` is the node each one settles through; omitted means straight to the Egora hub.
const NODES = [
  { id: 'cbn', fx: 0.13, fy: 0.27, label: 'CBN' },
  { id: 'bank-a', fx: 0.34, fy: 0.16, label: 'Bank A' },
  { id: 'clients', fx: 0.68, fy: 0.14, label: 'Clients' },
  { id: 'dmo', fx: 0.88, fy: 0.29, label: 'DMO' },
  { id: 'bank-b', fx: 0.08, fy: 0.6, label: 'Bank B', to: 'cbn' },
  { id: 'custodian', fx: 0.16, fy: 0.87, label: 'Custodian', to: 'bank-b' },
  { id: 'fx', fx: 0.92, fy: 0.62, label: 'FX Desk', to: 'dmo' },
  { id: 'corporates', fx: 0.82, fy: 0.88, label: 'Corporates', to: 'fx' },
];

const TRANSACTIONS = [
  { node: 'cbn', type: 'SDF placement', amount: '₦5.0B', status: 'Booked' },
  { node: 'clients', type: 'T-Bill 91D', amount: '₦850M', status: 'Matured' },
  { node: 'fx', type: 'USD/NGN spot', amount: '$2.4M', status: 'Settled' },
  { node: 'bank-a', type: 'Interbank call', amount: '₦3.1B', status: 'Booked' },
  { node: 'corporates', type: 'Commercial paper', amount: '₦600M', status: 'Booked' },
  { node: 'dmo', type: 'FGN Bond 2034', amount: '₦1.2B', status: 'Booked' },
  { node: 'custodian', type: 'Collateral pledge', amount: '₦2.0B', status: 'Settled' },
  { node: 'bank-b', type: 'FX swap', amount: '$1.1M', status: 'Settled' },
];

const curve = (a, b) => {
  const my = (a.y + b.y) / 2;
  return `M${a.x},${a.y} C${a.x},${my} ${b.x},${my} ${b.x},${b.y}`;
};

export default function NetworkGraphic({ containerRef, hubRef }) {
  const [box, setBox] = useState(null);
  const [index, setIndex] = useState(0);

  // useEffect (not useLayoutEffect): the panel/hub refs belong to the parent and
  // later siblings, so they're only guaranteed to be attached once the commit finishes.
  useEffect(() => {
    const panelEl = containerRef.current;
    if (!panelEl) return;
    const measure = () => {
      const panel = containerRef.current?.getBoundingClientRect();
      const hub = hubRef.current?.getBoundingClientRect();
      if (!panel || !hub) return;
      setBox({
        w: panel.width,
        h: panel.height,
        hub: { x: hub.left - panel.left + hub.width / 2, y: hub.top - panel.top + hub.height / 2 },
      });
    };
    measure();
    document.fonts?.ready.then(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(panelEl);
    return () => ro.disconnect();
  }, [containerRef, hubRef]);

  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % TRANSACTIONS.length), 3200);
    return () => clearInterval(t);
  }, []);

  if (!box) return null;

  const pos = Object.fromEntries(NODES.map((n) => [n.id, { x: n.fx * box.w, y: n.fy * box.h }]));
  const tx = TRANSACTIONS[index];
  const active = NODES.find((n) => n.id === tx.node);
  const ap = pos[active.id];

  return (
    <div className="network" aria-hidden="true">
      <svg width={box.w} height={box.h} viewBox={`0 0 ${box.w} ${box.h}`} fill="none">
        <defs>
          <radialGradient id="packet-glow">
            <stop offset="0%" stopColor="#7f52b5" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#7f52b5" stopOpacity="0" />
          </radialGradient>
        </defs>

        {NODES.map((n) => (
          <path
            key={n.id}
            id={`rail-${n.id}`}
            d={curve(pos[n.id], n.to ? pos[n.to] : box.hub)}
            className={`network__rail${n.id === active.id ? ' is-active' : ''}`}
          />
        ))}

        {NODES.map((n, i) => {
          const dur = `${3.2 + (i % 4) * 0.6}s`;
          const begin = `${i * 0.7}s`;
          return (
            <g key={`pkt-${n.id}`}>
              {[{ r: 6, fill: 'url(#packet-glow)' }, { r: 1.8, fill: '#643a93' }].map((c) => (
                <circle key={c.r} r={c.r} fill={c.fill} opacity="0">
                  <animateMotion dur={dur} begin={begin} repeatCount="indefinite">
                    <mpath href={`#rail-${n.id}`} />
                  </animateMotion>
                  <animate
                    attributeName="opacity"
                    values="0;1;1;0"
                    keyTimes="0;0.15;0.85;1"
                    dur={dur}
                    begin={begin}
                    repeatCount="indefinite"
                  />
                </circle>
              ))}
            </g>
          );
        })}

        {NODES.map((n) => {
          const p = pos[n.id];
          const isActive = n.id === active.id;
          return (
            <g key={`node-${n.id}`} className={`network__node${isActive ? ' is-active' : ''}`}>
              <circle cx={p.x} cy={p.y} r="10" className="network__ring" />
              <circle cx={p.x} cy={p.y} r="3" className="network__dot" />
              <text x={p.x} y={p.y + 15} className="network__label">
                {n.label}
              </text>
            </g>
          );
        })}

        <circle cx={box.hub.x} cy={box.hub.y} r="24" className="network__halo" />
      </svg>

      <div
        key={index}
        className={`network__tx${active.fx > 0.5 ? ' network__tx--left' : ''}`}
        style={{ left: ap.x, top: ap.y }}
      >
        <span className="network__tx-type">{tx.type}</span>
        <span className="network__tx-amount">{tx.amount}</span>
        <span className={`network__tx-status network__tx-status--${tx.status.toLowerCase()}`}>{tx.status}</span>
      </div>
    </div>
  );
}
