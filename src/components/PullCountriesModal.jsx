import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import Modal from './Modal.jsx';
import { useToast } from './Toast.jsx';
import { ISO_3166, countriesStore } from '../data/countries.js';
import './PullAccountModal.css';

const PULL_MS = 2600;
const countries = (n) => `${n} ${n === 1 ? 'country' : 'countries'}`;

// Same progress screen as the account / legal-entity pulls: ring, live count and step list
const STEPS = [
  ['Connecting to ISO 3166 reference', 0],
  ['Fetching country codes', 0.28],
  ['Matching existing countries', 0.58],
  ['Saving to Country', 0.82],
];
const RING = 2 * Math.PI * 38;

function Pulling({ count }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setP(Math.min(1, (Date.now() - start) / PULL_MS)), 60);
    return () => clearInterval(t);
  }, []);
  const active = STEPS.reduce((n, [, at], i) => (p >= at ? i : n), 0);
  const eased = 1 - (1 - p) ** 2;

  return (
    <div className="pull-work" role="status" aria-live="polite">
      <div className="pull-work__ring">
        <svg viewBox="0 0 88 88" width="132" height="132" aria-hidden="true">
          <circle cx="44" cy="44" r="38" className="pull-work__track" />
          <circle cx="44" cy="44" r="38" className="pull-work__arc" strokeDasharray={RING} strokeDashoffset={RING * (1 - eased)} />
        </svg>
        <span className="pull-work__pct">
          {Math.round(eased * 100)}
          <small>%</small>
        </span>
      </div>
      <h3>Pulling from ISO 3166 reference</h3>
      <p>
        <b>{countries(count)}</b> in the reference
      </p>
      <span className="pull-work__count">
        <b>{Math.min(count, Math.round(eased * count))}</b> of {count} checked
      </span>
      <ol className="pull-work__steps">
        {STEPS.map(([label], i) => (
          <li key={label} className={i < active ? 'is-done' : i === active ? 'is-active' : undefined}>
            <span>{i < active ? <Check size={12} strokeWidth={3} /> : i === active ? <i /> : null}</span>
            {label}
          </li>
        ))}
      </ol>
      <small>Please keep this window open</small>
    </div>
  );
}

/**
 * "Pull" on the Country list: there's nothing to choose — every country in the ISO 3166 reference is
 * checked straight away. New ones are added live (logged "Pulled from ISO 3166"), ones already in Egora
 * only get their ISO short name refreshed, so pulling again never duplicates anything.
 */
export default function PullCountriesModal({ onClose }) {
  const toast = useToast();
  const timer = useRef(null);

  useEffect(() => {
    timer.current = setTimeout(() => {
      const tally = { added: 0, refreshed: 0 };
      ISO_3166.forEach((ref) => {
        const r = countriesStore.pull(ref);
        if (r.added) tally.added += 1;
        if (r.refreshed) tally.refreshed += 1;
      });
      const parts = [tally.added && `${countries(tally.added)} added`, tally.refreshed && `${tally.refreshed} refreshed`].filter(Boolean);
      toast(parts.length ? `${parts.join(' · ')} from the ISO 3166 reference.` : 'Countries are up to date — nothing new in the ISO 3166 reference.', {
        title: parts.length ? 'Countries pulled' : 'Countries are up to date',
      });
      onClose();
    }, PULL_MS);
    return () => clearTimeout(timer.current);
    // runs once: the pull starts as soon as the window opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal open onClose={() => {}} size="lg" title="Pull countries" description="Bring countries in from the ISO 3166 reference.">
      <Pulling count={ISO_3166.length} />
    </Modal>
  );
}
