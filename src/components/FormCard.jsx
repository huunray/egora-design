import './FormCard.css';

export default function FormCard({ title, subtitle, align = 'left', children }) {
  return (
    <section className={`card card--${align}`}>
      <h2 className="card__title">{title}</h2>
      {subtitle && <p className="card__subtitle">{subtitle}</p>}
      {children}
    </section>
  );
}
