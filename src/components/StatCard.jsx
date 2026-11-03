import './StatCard.css';

export default function StatCard({ label, value, positive = false }) {
  return (
    <div className="stat">
      <span className="stat__label">{label}</span>
      <span className={`stat__value${positive ? ' stat__value--positive' : ''}`}>{value}</span>
    </div>
  );
}
