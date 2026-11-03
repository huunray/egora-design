import { useEffect, useRef, useState } from 'react';
import { Check, Search, UserCircle2 } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import TextField from './TextField.jsx';
import StatusPill from './StatusPill.jsx';
import { useToast } from './Toast.jsx';
import { entitiesStore } from '../data/legalEntities.js';
import { CORE_LEGAL_ENTITIES, searchCoreLegalEntity } from '../data/coreLegalEntities.js';
import './PullAccountModal.css';

const LOAD_MS = 1000;
const PULL_MS = 2600;

function Loading({ text }) {
  return (
    <div className="pull-loading" role="status" aria-live="polite">
      <div className="pull-loading__head">
        <span className="pull-spinner" aria-hidden="true" />
        <span>
          <b>{text}</b>
          <small>Fetching from core banking…</small>
        </span>
      </div>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="pull-skeleton" style={{ width: `${96 - i * 7}%` }} aria-hidden="true" />
      ))}
    </div>
  );
}

const STEPS = [
  ['Connecting to core banking', 0],
  ['Fetching customer profile', 0.3],
  ['Validating KYC details', 0.62],
  ['Saving to Legal Entity', 0.85],
];
const RING = 2 * Math.PI * 38;

function Pulling({ who }) {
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
      <h3>Pulling from core banking</h3>
      <p>
        Legal entity for <b>{who}</b>
      </p>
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
 * "Pull Legal Entity" from core banking: search one counterparty in the core legal-entity / counterparty
 * registry (not the retail customer master Pull Account uses) by code, name, SWIFT BIC, RC or BVN number,
 * then pull it straight in — there's no account hierarchy here, so it's a single search-and-pull.
 * Nothing is searched until Search is clicked. Pulling an already-pulled entity just refreshes its
 * core-banking facts (roles, type and status stay as Egora has them) — it's always allowed again.
 */
export default function PullEntityModal({ onClose }) {
  const toast = useToast();
  const [working, setWorking] = useState(null); // who, while the entity is being pulled
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const [query, setQuery] = useState('');
  const [hit, setHit] = useState(null); // { q, entity }
  const searchOne = (q = query) => {
    if (!q.trim() || loading) return;
    setHit(null);
    setLoading(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setHit({ q, entity: searchCoreLegalEntity(q) });
      setLoading(false);
    }, LOAD_MS);
  };
  const tab = (e) => {
    if (e.key !== 'Tab' || e.shiftKey || loading) return;
    const cand = query.trim() ? (searchCoreLegalEntity(query)?.id ?? query) : CORE_LEGAL_ENTITIES[0].id;
    if (cand === hit?.q) return;
    setQuery(cand);
    searchOne(cand);
  };

  const pull = () => {
    const { entity } = hit;
    setWorking(entity.fullName);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const { refreshed } = entitiesStore.pull(entity);
      toast(`${entity.fullName} ${refreshed ? 'refreshed' : 'added'} from core banking.`, { title: 'Legal entity pulled' });
      onClose();
    }, PULL_MS);
  };

  return (
    <Modal
      open
      onClose={working ? () => {} : onClose}
      size="lg"
      title="Pull Legal Entity"
      description="Bring a legal entity in from core banking."
      actions={
        working ? null : (
          <>
            <Button variant="neutral" block={false} onClick={onClose}>
              Cancel
            </Button>
            <Button block={false} disabled={!hit?.entity} onClick={pull}>
              {hit?.entity ? `Pull for ${hit.entity.fullName}` : 'Pull'}
            </Button>
          </>
        )
      }
    >
      {working ? (
        <Pulling who={working} />
      ) : (
        <div className="pull-body">
          <div className="pull-fields pull-fields--two" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), searchOne())}>
            <TextField label="Legal entity code, name, SWIFT BIC, RC or BVN number" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={tab} placeholder="e.g. LEX00001 — Tab fills the best match" autoFocus />
            <Button block={false} variant="neutral" onClick={() => searchOne()} disabled={!query.trim() || loading}>
              <Search size={15} />
              {loading ? 'Searching…' : 'Search'}
            </Button>
          </div>
          {loading && <Loading text={`Searching for “${query.trim()}”`} />}
          {hit && !hit.entity && <p className="pull-empty">No legal entity in core banking matches “{hit.q}”.</p>}
          {hit?.entity && (
            <section className="pull-match">
              <span className="pull-match__tile">
                <UserCircle2 size={20} strokeWidth={1.6} />
              </span>
              <div className="pull-match__main">
                <b>{hit.entity.fullName}</b>
                <small>
                  <span className="num">{hit.entity.id}</span> · {hit.entity.kind} · {hit.entity.email}
                </small>
              </div>
              <ul className="pull-match__chips">
                <li className="is-type">{hit.entity.kind}</li>
                <li>{hit.entity.city}</li>
                <li>{hit.entity.phone}</li>
              </ul>
              <StatusPill status={hit.entity.leStatus} />
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}
