import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  Building2,
  CheckCircle2,
  Clock3,
  FileCheck2,
  FileText,
  Hash,
  Landmark,
  Mail,
  MapPin,
  Quote,
  Receipt,
  Repeat,
  Route,
  ScrollText,
  Scale,
  Users,
} from 'lucide-react';
import Drawer from './Drawer.jsx';
import Tabs from './Tabs.jsx';
import StatusPill from './StatusPill.jsx';
import { formatDate, formatDateTime } from '../utils/format.js';
import './DetailSection.css';
import './ServiceDrawer.css';

// Operation › Deals › a deal › Service History › View: one service's full record in a wide slide-out.
// It only shows the record; nothing is changed from here.
const TABS = [
  { value: 'parties', label: 'Service & Parties', icon: Users },
  { value: 'banks', label: 'Banking & Routing', icon: Landmark },
  { value: 'terms', label: 'Terms', icon: ScrollText },
  { value: 'docs', label: 'Documents & Settlement', icon: FileCheck2 },
  { value: 'charges', label: 'Charges & Valuation', icon: Receipt },
];

const money = (n, min = 2) => Number(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: min, maximumFractionDigits: 2 });
// ISO dates and times read as the app shows them everywhere else, also inside sentences
const show = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) ? formatDateTime(v) : typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? formatDate(v) : v);
const inText = (t) => (typeof t === 'string' ? t.replace(/\d{4}-\d{2}-\d{2}(?!T)/g, (d) => formatDate(d)) : t);
const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

// a white section with a pastel icon tile before its title
export function Sec({ icon: Icon, tone = 'purple', title, aside, children }) {
  return (
    <section className="svc-sec">
      <header className="svc-sec__head">
        <span className={`svc-ico svc-ico--${tone}`}>
          <Icon size={16} strokeWidth={1.8} />
        </span>
        <h3>{title}</h3>
        {aside && <div className="svc-sec__aside">{aside}</div>}
      </header>
      {children}
    </section>
  );
}

// the same faint field boxes as every view page
export function Fields({ rows }) {
  return (
    <dl className="detail-section__fields svc-fields">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{show(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

// the few numbers that matter, large, each with its own tint
function Metrics({ items }) {
  return (
    <div className="svc-metrics">
      {items.map(([label, value, tone, sub]) => (
        <div key={label} className={`svc-metric svc-metric--${tone}`}>
          <small>{label}</small>
          <b>{show(value)}</b>
          {sub && <span>{sub}</span>}
        </div>
      ))}
    </div>
  );
}

function PartyCard({ p }) {
  return (
    <article className="svc-party">
      <header>
        <span className={`svc-avatar svc-avatar--${p.tone ?? 'purple'}`}>{initials(p.name)}</span>
        <div>
          <small>{p.role}</small>
          <b>{p.name}</b>
        </div>
        <span className={`svc-tag svc-tag--${p.tone ?? 'purple'}`}>{p.tag}</span>
      </header>
      <ul className="svc-lines">
        {p.lines.map((l) => (
          <li key={l}>
            <Hash size={14} strokeWidth={1.7} />
            {l}
          </li>
        ))}
        <li>
          <MapPin size={14} strokeWidth={1.7} />
          {p.address}
        </li>
        <li>
          <Mail size={14} strokeWidth={1.7} />
          {p.email}
        </li>
      </ul>
      {p.bank && (
        <footer>
          <Building2 size={14} strokeWidth={1.7} />
          <span>
            Receiving bank <b>{p.bank.split(' · ')[0]}</b>
          </span>
          <span className="svc-bic">{p.bank.split(' · ')[1]}</span>
        </footer>
      )}
    </article>
  );
}

export default function ServiceDrawer({ service: s, deal, onClose }) {
  const [tab, setTab] = useState('parties');
  // each service opens on its first tab
  useEffect(() => setTab('parties'), [s?.id]);

  const body = () => {
    if (!s) return null;
    const ccy = s.currency;
    switch (tab) {
      case 'parties': {
        const d = Object.fromEntries(s.details);
        return (
          <>
            <Sec icon={FileText} title="Service details" aside={<span className="svc-chip">Channel: {s.channel}</span>}>
              <p className="svc-impact">
                <span className="svc-impact__dot" />
                {inText(s.impact)}
              </p>
              <Metrics
                items={[
                  ['Service amount', d['Service Amount'], 'purple'],
                  ['Net amount', d['Net Amount'], 'green'],
                  ['Charges', `${ccy} ${money(s.feeTotal)}`, 'amber', 'Debited separately'],
                ]}
              />
              <Fields rows={s.details.filter(([k]) => !['Service Amount', 'Net Amount'].includes(k))} />
            </Sec>
            <Sec icon={Users} tone="blue" title="Parties">
              <div className="svc-grid svc-grid--2">
                {s.parties.map((p) => (
                  <PartyCard key={p.role} p={p} />
                ))}
              </div>
            </Sec>
          </>
        );
      }
      case 'banks':
        return (
          <>
            <Sec icon={Route} tone="blue" title="Payment route">
              {/* the money's path, left to right: numbered stops on one line, each with a short note under it */}
              <ol className="svc-route">
                {s.banks.map((b, k) => (
                  <li key={b.role} className="svc-hop">
                    <div className="svc-hop__rail" aria-hidden="true">
                      <span className="svc-step">{k + 1}</span>
                      {k < s.banks.length - 1 && (
                        <span className="svc-hop__line">
                          {b.next && <span className="svc-hop__msg">{b.next}</span>}
                          <ArrowRight size={13} strokeWidth={2.2} />
                        </span>
                      )}
                    </div>
                    <div className="svc-hop__body">
                      <small>{b.role}</small>
                      <b>{b.name}</b>
                      <span className="svc-hop__meta">
                        <span className="svc-bic">{b.bic}</span>
                        {b.foot}
                      </span>
                      <span className="svc-hop__addr" title={b.address}>
                        {b.address}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </Sec>
            <Sec icon={Landmark} title="Standard settlement instructions">
              <div className="svc-grid svc-grid--2">
                {s.ssis.map((b) => (
                  <article key={b.role} className="svc-bank">
                    <header>
                      <small>{b.role}</small>
                      <span className="svc-bic">{b.bic}</span>
                    </header>
                    <b>{b.name}</b>
                    {b.lines.map((l) => (
                      <span key={l} className="svc-bank__addr">
                        {l}
                      </span>
                    ))}
                    <footer>{b.foot}</footer>
                  </article>
                ))}
              </div>
              <blockquote className="svc-quote">
                <Quote size={16} strokeWidth={1.8} />
                <div>
                  <small>Instruction to the correspondent</small>
                  <p>{inText(s.instruction)}</p>
                </div>
              </blockquote>
            </Sec>
          </>
        );
      case 'terms': {
        const t = s.terms;
        const bar = s.exposureBar;
        const pct = (n) => `${Math.max(0, Math.min(100, (n / (bar.deal || 1)) * 100))}%`;
        return (
          <>
            <Sec icon={ScrollText} title="Key terms">
              <Metrics
                items={[
                  [t[4][0], t[4][1], 'purple'],
                  [t[5][0], t[5][1], 'blue'],
                  [t[6][0], t[6][1], 'green'],
                  [t[3][0], t[3][1], 'amber'],
                ]}
              />
              <Fields rows={[t[0], t[1], t[2], t[7]]} />
            </Sec>
            <Sec icon={Quote} tone="blue" title="Narrative">
              <p className="svc-narrative">{inText(s.narrative)}</p>
              <div className="svc-swift">
                <small>Sender to receiver information</small>
                <code>{s.senderInfo}</code>
              </div>
            </Sec>
            <Sec icon={Scale} tone="green" title="Deal exposure">
              <div className="svc-bar">
                <span className="svc-bar__settled" style={{ width: pct(bar.settled) }} />
                <span className="svc-bar__service" style={{ width: pct(bar.service) }} />
              </div>
              <ul className="svc-legend">
                {s.exposure.map(([label, value], k) => (
                  <li key={label} className={`svc-legend__${['deal', 'service', 'settled', 'rest'][k]}`}>
                    <i />
                    <small>{label}</small>
                    <b>{value}</b>
                  </li>
                ))}
              </ul>
            </Sec>
          </>
        );
      }
      case 'docs':
        return (
          <>
            <Sec icon={FileCheck2} tone="green" title="Document checks" aside={<StatusPill status={s.status === 'Pending' ? 'Pending' : 'Verified'} />}>
              <ul className="svc-checks">
                {s.checks.map(([label, ok, detail]) => (
                  <li key={label} className={ok ? 'is-ok' : 'is-wait'}>
                    {ok ? <CheckCircle2 size={18} strokeWidth={1.8} /> : <Clock3 size={18} strokeWidth={1.8} />}
                    <span>{label}</span>
                    <small>{show(detail)}</small>
                  </li>
                ))}
              </ul>
            </Sec>
            <Sec icon={Banknote} title="Settlement statement" aside={<span className="svc-chip">{ccy}</span>}>
              <dl className="svc-statement">
                {s.statement.map((l) => (
                  <div key={l.label} className={l.total ? 'is-total' : l.aside ? 'is-aside' : undefined}>
                    <dt>{l.label}</dt>
                    <dd className={l.amount < 0 ? 'is-minus' : undefined}>
                      {l.amount < 0 ? '− ' : ''}
                      {money(Math.abs(l.amount))}
                    </dd>
                  </div>
                ))}
              </dl>
            </Sec>
          </>
        );
      default: {
        // Charges & Valuation
        const fx = s.fx;
        return (
          <>
            <Sec icon={Receipt} tone="amber" title="Fees and charges" aside={<span className="svc-chip">{s.fees.length} items</span>}>
              <div className="svc-fees-wrap">
                <table className="svc-fees">
                  <thead>
                    <tr>
                      <th>Fee item</th>
                      <th className="num">Amount ({ccy})</th>
                      <th className="svc-fees__status">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.fees.map((f) => (
                      <tr key={f.item}>
                        <td>{f.item}</td>
                        <td className="num">{money(f.amount)}</td>
                        <td className="svc-fees__status">
                          <StatusPill status={f.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Total</td>
                      <td className="num">{money(s.feeTotal)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="svc-fees__foot">
                <span>
                  <Hash size={14} strokeWidth={1.7} />
                  Charge account <b>{s.chargeAccount}</b>
                </span>
                <span>
                  <Users size={14} strokeWidth={1.7} />
                  Borne by <b>{s.bearer}</b>
                </span>
              </div>
            </Sec>
            <Sec icon={Repeat} tone="blue" title="Currency valuation">
              <div className="svc-fx">
                <div className="svc-fx__tile is-base">
                  <small>Base amount</small>
                  <b>
                    {fx.ccy} {money(fx.amount)}
                  </b>
                </div>
                <span className="svc-fx__rate">
                  <ArrowRight size={14} strokeWidth={2} />
                  {fx.usdRate.toFixed(4)} {fx.ccy}/USD
                </span>
                <div className="svc-fx__tile">
                  <small>USD equivalent</small>
                  <b>USD {money(fx.usd)}</b>
                </div>
                <span className="svc-fx__rate">
                  <ArrowRight size={14} strokeWidth={2} />
                  {fx.ngnRate.toFixed(2)} NGN/{fx.ccy}
                </span>
                <div className="svc-fx__tile">
                  <small>NGN equivalent</small>
                  <b>NGN {money(fx.ngn)}</b>
                </div>
              </div>
            </Sec>
          </>
        );
      }
    }
  };

  return (
    <Drawer
      open={Boolean(s)}
      onClose={onClose}
      className="svc-drawer"
      title={s ? s.kind : ''}
      subtitle={
        s && (
          <>
            <span>
              {s.ref} · {deal.ref}
            </span>
            <StatusPill status={s.status} />
          </>
        )
      }
    >
      {s && (
        <div className="svc">
          <div className="deal-tabs svc-tabs">
            <Tabs label="Service areas" tabs={TABS} value={tab} onChange={setTab} />
          </div>
          <div className="svc-body">{body()}</div>
        </div>
      )}
    </Drawer>
  );
}
