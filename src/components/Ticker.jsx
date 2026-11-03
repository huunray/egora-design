import './Ticker.css';

const RATES = [
  { pair: 'BTC', value: '67,172', change: '▲ 1.4%', up: true },
  { pair: 'EUR/GBP', value: '0.8571' },
  { pair: 'T-BILL 91D', value: '4.55%' },
  { pair: 'USD/EUR', value: '0.9242' },
  { pair: 'GBP/USD', value: '1.2745' },
];

export default function Ticker() {
  return (
    <div className="ticker" aria-label="Market rates">
      <div className="ticker__track">
        {[...RATES, ...RATES].map((r, i) => (
          <span className="ticker__item" key={i}>
            <b>{r.pair}</b>
            <span className={r.up ? 'ticker__up' : undefined}>{r.change ?? r.value}</span>
            {r.change && <span>{r.value}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}
