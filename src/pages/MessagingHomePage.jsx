import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Landmark, MailOpen, Network, Radar, Route, SearchX, Send, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import SearchField from '../components/SearchField.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { MESSAGE_GROUPS } from '../config/messaging.js';
import './MessagingPages.css';

const ICONS = { 'gpi-tracker': Radar, 'product-map': Route, incoming: MailOpen, outgoing: Send, 'cbn-returns': Landmark, 'nfiu-reports': ShieldCheck, 'gateway-log': Network };
const TONES = { 'gpi-tracker': 'purple', 'product-map': 'blue', incoming: 'green', outgoing: 'amber', 'cbn-returns': 'blue', 'nfiu-reports': 'green', 'gateway-log': 'purple' };

/**
 * Messaging (spec §2): the message groups on the left (with how many cards match the search), the chosen group's
 * cards on the right. Each card opens its screen with View details; cards not built yet say so.
 * The search matches the card name, description, reference code, keywords and group.
 */
export default function MessagingHomePage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [groupId, setGroupId] = useState(MESSAGE_GROUPS[0].id);

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    return MESSAGE_GROUPS.map((g) => ({
      ...g,
      shown: g.cards.filter((c) => !s || `${c.label} ${c.description} ${c.code} ${c.keywords} ${g.label}`.toLowerCase().includes(s)),
    }));
  }, [q]);
  // while searching, a group with no matches gives way to the first one that has some
  const current = matches.find((g) => g.id === groupId && (!q || g.shown.length)) ?? matches.find((g) => g.shown.length) ?? matches[0];

  return (
    <div className="msg-page msg-home">
      <PageHeader title="Messaging" />
      <SearchField value={q} onChange={setQ} placeholder="Search messaging tables, templates, SWIFT message types, or regulatory forms…" className="msg-home__search" />

      <div className="msg-home__cols">
        <Panel className="msg-home__groups">
          <h2 className="msg-home__groups-title">
            Message Groups <span className="panel__count">{MESSAGE_GROUPS.length}</span>
          </h2>
          <ul>
            {matches.map((g) => (
              <li key={g.id}>
                <button type="button" className={`msg-home__group${g.id === current.id ? ' is-current' : ''}`} aria-current={g.id === current.id ? 'true' : undefined} onClick={() => setGroupId(g.id)}>
                  <span>{g.label}</span>
                  <span className="msg-home__group-count">{g.shown.length}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel className="msg-home__cards-panel">
          <header className="msg-home__head">
            <h2>{current.label}</h2>
            <p>
              {current.description} · {current.cards.length} table{current.cards.length === 1 ? '' : 's'}
            </p>
          </header>
          {current.shown.length ? (
            <div className="msg-home__cards">
              {current.shown.map((c) => {
                const Icon = ICONS[c.seg] ?? Send;
                return (
                  <article key={c.seg} className={`msg-card${c.soon ? ' is-soon' : ''}`}>
                    <span className={`msg-card__ico msg-card__ico--${TONES[c.seg] ?? 'purple'}`}>
                      <Icon size={18} strokeWidth={1.8} />
                    </span>
                    <div className="msg-card__body">
                      <div className="msg-card__top">
                        <b>{c.label}</b>
                        <span className="msg-card__badge">{c.badge}</span>
                      </div>
                      <p>{c.description}</p>
                      <div className="msg-card__foot">
                        <span className="msg-card__code">{c.code}</span>
                        {c.soon ? (
                          <span className="msg-card__soon">Not available yet</span>
                        ) : (
                          <button type="button" className="msg-card__go" onClick={() => navigate(c.to)}>
                            View details
                            <ArrowRight size={14} strokeWidth={2} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState icon={SearchX} title="Nothing matches" description="Try a different word, or clear the search." />
          )}
        </Panel>
      </div>
    </div>
  );
}
