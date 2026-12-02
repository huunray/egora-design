import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Activity, ArrowLeftRight, BellRing, BookOpen, CircleCheck, CircleDashed, CircleX, FileCode2, Gauge, Layers, Link2, Network, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { sectionOf } from '../config/messaging.js';
import { CATALOGUE, COMPATIBILITY, GATEWAYS, LIFECYCLE, MATCH_STATUSES, MESSAGE_KINDS, TRANSLATIONS } from '../data/messaging/framework.js';
import './MessagingPages.css';
import './Catalogue.css';

const SECTION = sectionOf('catalogue');
const TABS = [
  { value: 'types', label: 'Types', title: 'Message Types', icon: Layers },
  { value: 'mt', label: 'MT', title: 'MT Catalogue', icon: BookOpen },
  { value: 'mx', label: 'MX', title: 'MX Catalogue', icon: FileCode2 },
  { value: 'gateways', label: 'Gateways', icon: Network },
  { value: 'compatibility', label: 'Compatibility', icon: Link2 },
  { value: 'translations', label: 'Translations', icon: ArrowLeftRight },
  { value: 'statuses', label: 'Statuses', icon: Activity },
];
const HEALTH_TONE = { Connected: 'green', Degraded: 'amber', Down: 'red' };
// §4.2 "Moves to" for each delivery status
const MOVES = {
  PREVIEW: ['READY_TO_SEND, HELD, REJECTED', 'Message Engine'],
  READY_TO_SEND: ['SENT, HELD', 'Sender Engine'],
  HELD: ['READY_TO_SEND, REJECTED', 'Compliance or Operations'],
  SENT: ['DELIVERED, FAILED', 'Sender Engine'],
  DELIVERED: ['CANCELLED, ARCHIVED', 'Gateway'],
  FAILED: ['READY_TO_SEND, REJECTED', 'Operations'],
  REJECTED: ['ARCHIVED', 'System or user'],
  CANCELLED: ['ARCHIVED', 'System'],
  ARCHIVED: ['—', 'System'],
};
const phaseChip = (p) => <span className={`cat-phase cat-phase--${p}`}>Phase {p}</span>;
const code = (s) => <span className="cat-code">{s}</span>;

export function CatalogueGatewaysPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'types';
  const mtCount = CATALOGUE.filter((m) => m.std === 'MT').length;
  const mxCount = CATALOGUE.filter((m) => m.std === 'MX').length;
  const counts = { types: MESSAGE_KINDS.length, mt: mtCount, mx: mxCount, gateways: GATEWAYS.length };

  return (
    <div className="msg-page cat-page">
      <PageHeader title={SECTION.label} />
      <div className="tabs-track">
        <Tabs label="Catalogue" tabs={TABS.map((t) => ({ ...t, title: t.title ?? t.label, count: counts[t.value] }))} value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} />
      </div>
      {tab === 'types' && <MessageTypes />}
      {(tab === 'mt' || tab === 'mx') && <Catalogue key={tab} std={tab.toUpperCase()} />}
      {tab === 'gateways' && <Gateways />}
      {tab === 'compatibility' && <Compatibility />}
      {tab === 'translations' && <Translations />}
      {tab === 'statuses' && <Statuses />}
    </div>
  );
}

/* ---------- the 14 message types (§7.1) ---------- */
function MessageTypes() {
  const families = [...new Set(MESSAGE_KINDS.map((k) => k.family))];
  return families.map((f) => (
    <Panel key={f} title={f} count={MESSAGE_KINDS.filter((k) => k.family === f).length}>
      <DataTable
        rowKey="code"
        compact
        pageSize={20}
        rows={MESSAGE_KINDS.filter((k) => k.family === f)}
        columns={[
          { key: 'code', header: 'Type', width: 190, render: (k) => code(k.code) },
          { key: 'what', header: 'What it is', wrap: true, render: (k) => k.what },
          { key: 'starts', header: 'Starts when', wrap: true, width: 190, render: (k) => <span className="cat-mono-soft">{k.starts}</span> },
          { key: 'to', header: 'Delivered to, and timing', wrap: true, width: 230, render: (k) => k.to },
          { key: 'swift', header: 'Typical SWIFT output', wrap: true, width: 170, render: (k) => k.swift },
        ]}
      />
    </Panel>
  ));
}

/* ---------- Appendix A: MT and MX catalogue, by group and phase ---------- */
function Catalogue({ std }) {
  const [q, setQ] = useState('');
  const [phase, setPhase] = useState(ALL);
  const all = CATALOGUE.filter((m) => m.std === std);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return all.filter((m) => (phase === ALL || String(m.phase) === phase) && (!s || `${m.id} ${m.name} ${m.group}`.toLowerCase().includes(s)));
  }, [all, q, phase]);
  const groups = [...new Set(all.map((m) => m.group))];
  const per = (list, p) => list.filter((m) => m.phase === p).length;

  return (
    <>
      <div className="cat-tiles">
        {[
          ['All', all.length, ALL],
          ['Phase 1', per(all, 1), '1'],
          ['Phase 2', per(all, 2), '2'],
          ['Phase 3', per(all, 3), '3'],
        ].map(([label, n, v]) => (
          <button key={label} type="button" className={`cat-tile${phase === v ? ' is-on' : ''}`} onClick={() => setPhase(v)}>
            <small>{label}</small>
            <b>{n}</b>
            <span>{std} types</span>
          </button>
        ))}
      </div>
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder={std === 'MT' ? 'Search MT number or name…' : 'Search message ID or name…'}
          filters={[{ key: 'phase', label: 'Phase', value: phase, options: ['1', '2', '3'].map((p) => ({ value: p, label: `Phase ${p}` })), allLabel: 'All phases', onChange: setPhase }]}
        />
        {rows.length === 0 ? (
          <EmptyState icon={SearchX} title="No messages match" description="Try a different search or clear the filters." />
        ) : (
          <div className="cat-groups">
            {groups
              .filter((g) => rows.some((m) => m.group === g))
              .map((g) => {
                const inGroup = all.filter((m) => m.group === g);
                const shown = rows.filter((m) => m.group === g);
                return (
                  <section key={g} className="cat-group">
                    <header>
                      <h3>{g}</h3>
                      <span className="cat-group__counts">
                        <span>{inGroup.length} types</span>
                        <span className="cat-phase cat-phase--1">Ph.1 {per(inGroup, 1)}</span>
                        <span className="cat-phase cat-phase--2">Ph.2 {per(inGroup, 2)}</span>
                        <span className="cat-phase cat-phase--3">Ph.3 {per(inGroup, 3)}</span>
                      </span>
                    </header>
                    <ul>
                      {shown.map((m) => (
                        <li key={m.id}>
                          {code(m.id)}
                          <span className="cat-name">{m.name}</span>
                          {phaseChip(m.phase)}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
          </div>
        )}
      </Panel>
    </>
  );
}

/* ---------- gateways and networks (§5.2) with health (GWY-04) ---------- */
function Gateways() {
  const live = GATEWAYS.filter((g) => g.phase === 1);
  const n = (h) => live.filter((g) => g.health === h).length;
  return (
    <>
      <div className="cat-tiles">
        {[
          ['Connected', n('Connected'), CircleCheck, 'green'],
          ['Degraded', n('Degraded'), Gauge, 'amber'],
          ['Down', n('Down'), CircleX, 'red'],
          ['Not delivered yet', GATEWAYS.length - live.length, CircleDashed, 'slate'],
          ['Alert after a failure', 'Within 60 s', BellRing, 'purple'],
        ].map(([label, value, Icon, tone]) => (
          <div key={label} className={`cat-tile cat-tile--${tone}`}>
            <small>
              <Icon size={14} strokeWidth={1.9} />
              {label}
            </small>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <Panel title="Gateways and Networks" count={GATEWAYS.length}>
        <DataTable
          compact
          pageSize={30}
          rows={GATEWAYS}
          rowClass={(g) => (g.phase > 1 ? 'cat-row--later' : '')}
          columns={[
            { key: 'name', header: 'Gateway or network', wrap: true, width: 240, render: (g) => <span className="cat-gw"><b>{g.name}</b><small>{g.id}</small></span> },
            { key: 'region', header: 'Region', render: (g) => g.region },
            { key: 'use', header: 'Used for', wrap: true, render: (g) => g.use },
            { key: 'phase', header: 'Phase', render: (g) => phaseChip(g.phase), sortValue: (g) => g.phase },
            { key: 'adapter', header: 'Adapter', render: (g) => (g.adapter ? code(g.adapter) : <span className="muted">—</span>) },
            { key: 'conn', header: 'Primary / secondary', render: (g) => (g.primary ? <span className="cat-mono-soft">{g.primary} / {g.secondary}</span> : <span className="muted">—</span>) },
            {
              key: 'health',
              header: 'Health',
              wrap: true,
              render: (g) =>
                g.phase > 1 ? (
                  <span className="cat-later">Phase {g.phase} — not delivered yet</span>
                ) : (
                  <span className="cat-health">
                    <StatusPill status={g.health} tone={HEALTH_TONE[g.health]} />
                    {g.note && <small>{g.note}</small>}
                  </span>
                ),
            },
          ]}
        />
      </Panel>
    </>
  );
}

/* ---------- what can go together (§6.6) ---------- */
function Compatibility() {
  const rows = [...COMPATIBILITY, { address: 'Custom', gateway: 'A registered custom gateway', formats: ['As registered'], contact: 'As registered' }];
  return (
    <Panel title="Address Type, Gateway and Format" count={rows.length}>
      <DataTable
        rowKey="address"
        compact
        rows={rows}
        columns={[
          { key: 'address', header: 'Address Type', render: (r) => code(r.address) },
          { key: 'gateway', header: 'Gateway', render: (r) => code(r.gateway) },
          { key: 'formats', header: 'Formats allowed', wrap: true, render: (r) => <span className="cat-chips">{r.formats.map((f) => <span key={f} className="cat-chip">{f}</span>)}</span> },
          { key: 'contact', header: 'The contact must have', render: (r) => r.contact },
        ]}
      />
    </Panel>
  );
}

/* ---------- MT ↔ MX translation (CAT-05) ---------- */
function Translations() {
  return (
    <Panel title="MT and MX Translation" count={TRANSLATIONS.length} actions={phaseChip(2)}>
      <DataTable
        rowKey="mt"
        compact
        rows={TRANSLATIONS.map(([mt, mx]) => ({ mt, mx }))}
        columns={[
          { key: 'mt', header: 'MT', render: (r) => code(r.mt) },
          { key: 'arrow', header: '', width: 40, render: () => <ArrowLeftRight size={15} className="cat-arrow" /> },
          { key: 'mx', header: 'MX', render: (r) => code(r.mx) },
          { key: 'rule', header: 'Rule', wrap: true, render: () => 'Two-way, by SWIFT’s published rules. Fields with no equivalent go to the standard fall-back elements; every translation is logged before and after.' },
        ]}
      />
    </Panel>
  );
}

/* ---------- message lifecycle (§4.2) and matching statuses (§8.2) ---------- */
function Statuses() {
  return (
    <div className="cat-two">
      <Panel title="Message Lifecycle" count={LIFECYCLE.length}>
        <DataTable
          rowKey="status"
          compact
          pageSize={20}
          rows={LIFECYCLE}
          columns={[
            { key: 'status', header: 'Status', render: (s) => <StatusPill status={s.status} tone={s.tone} /> },
            { key: 'meaning', header: 'Meaning', wrap: true, render: (s) => s.meaning },
            { key: 'moves', header: 'Moves to', wrap: true, render: (s) => <span className="cat-mono-soft">{MOVES[s.status][0]}</span> },
            { key: 'by', header: 'Moved by', render: (s) => MOVES[s.status][1] },
          ]}
        />
      </Panel>
      <Panel title="Matching Statuses" count={MATCH_STATUSES.length}>
        <DataTable
          rowKey="status"
          compact
          pageSize={20}
          rows={MATCH_STATUSES}
          columns={[
            { key: 'status', header: 'Status', render: (s) => <StatusPill status={s.status} tone={s.tone} /> },
            { key: 'meaning', header: 'Meaning', wrap: true, render: (s) => s.meaning },
            { key: 'next', header: 'What happens next', wrap: true, render: (s) => s.next },
          ]}
        />
      </Panel>
    </div>
  );
}
