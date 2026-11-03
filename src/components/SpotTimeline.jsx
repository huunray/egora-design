import './SpotTimeline.css';

// T+0 … T+spot (Spot) … T+max → Forward, as a small segmented track.
export default function SpotTimeline({ spot, max }) {
  const last = Math.max(max, spot);
  const days = Array.from({ length: last + 2 }, (_, i) => i);

  return (
    <div className="spot-tl" aria-label={`Spot at T+${spot}, forward after T+${last}`}>
      <div className="spot-tl__track">
        {days.map((d) => (
          <span key={d} className={`spot-tl__day${d === spot ? ' is-spot' : ''}${d > last ? ' is-forward' : ''}`}>
            <i />
            <small>{d > last ? 'Fwd' : `T+${d}`}</small>
          </span>
        ))}
      </div>
      <p className="spot-tl__legend">
        Spot at <b>T+{spot}</b> · after <b>T+{last}</b> → Forward
      </p>
    </div>
  );
}
