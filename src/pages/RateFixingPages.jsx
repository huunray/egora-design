import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Download, Eye, Hourglass, MoreVertical, PenLine, Repeat, Send, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import Menu from '../components/Menu.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useToast } from '../components/Toast.jsx';
import { FixingDrawer, FixingPill, ManualModal, RateClock, Titled, Two } from '../components/RateBits.jsx';
import { FIXING_STATUS, fDay, fDuration, fHm, fPct, fVal } from '../data/rates/config.js';
import { CONDITIONS, instName, isAnnounced, isDerived, previousFixing, sourceName, typeOf } from '../data/rates/engine.js';
import { rates, useRates } from '../data/rates/store.js';
import './RateEngine.css';

/* Static Data › Rate Engine › Fixings — the fixing desk (Blueprint §11.1). A row opens the fixing view (§11.2). */

const HELP =
  'At each rate’s fixing time the service collects a quote from every permitted source, discards stale or invalid ones, chooses a value by the rate’s method, and checks it: how far it moved from the previous fixing, and whether the sources agree. If every check passes it is published automatically; otherwise it waits for a second person.';

export function useFixingParam() {
  const [params, setParams] = useSearchParams();
  const id = params.get('fixing');
  const open = (fid) => setParams((p) => (p.set('fixing', fid), p), { replace: false });
  const close = () => setParams((p) => (p.delete('fixing'), p), { replace: true });
  return [id, open, close];
}

const TILES = [
  ['PUBLISHED', 'Published', CheckCircle2, 'green'],
  ['COLLECTED', 'Ready to publish', Send, 'blue'],
  ['EXPECTED', 'Waiting for their time', CalendarClock, 'slate'],
  ['PENDING_APPROVAL', 'Awaiting approval', Hourglass, 'amber'],
  ['CARRIED', 'Carried', Repeat, 'purple'],
  ['MISSING', 'Missing', XCircle, 'red'],
];

export function FixingDeskPage() {
  const s = useRates();
  const toast = useToast();
  const [id, open, close] = useFixingParam();
  const [announce, setAnnounce] = useState(null);

  const today = useMemo(
    () =>
      s.fixings
        .filter((f) => f.date === s.date && f.status !== 'SUPERSEDED' && !isAnnounced(typeOf(s, f.inst)))
        .sort((a, b) => (typeOf(s, a.inst).time ?? 9999) - (typeOf(s, b.inst).time ?? 9999) || a.inst.localeCompare(b.inst)),
    [s]
  );
  const counts = Object.fromEntries(TILES.map(([k]) => [k, today.filter((f) => f.status === k).length]));
  const degraded = Object.entries(s.cond).filter(([, c]) => c !== 'healthy');
  const earlier = s.fixings.filter((f) => f.date < s.date && ['EXPECTED', 'MISSING', 'COLLECTED', 'PENDING_APPROVAL'].includes(f.status));
  const announced = s.types.filter((t) => t.state === 'ACTIVE' && isAnnounced(t));

  const columns = [
    { key: 'inst', header: 'Rate', render: (f) => <Two a={instName(s, f.inst)} b={f.inst} /> },
    {
      key: 'time',
      header: 'Fixing time',
      sortValue: (f) => typeOf(s, f.inst).time ?? 9999,
      render: (f) => {
        const t = typeOf(s, f.inst);
        if (isDerived(t)) return <span className="rte-muted">when inputs publish</span>;
        if (f.status !== 'EXPECTED') return fHm(t.time);
        const left = t.time - s.min;
        return (
          <span className="rte-two">
            <b>{fHm(t.time)}</b>
            {left > 0 ? <small>in {fDuration(left)}</small> : <small className="rte-bad">due now</small>}
          </span>
        );
      },
    },
    { key: 'status', header: 'Status', render: (f) => <FixingPill f={f} /> },
    { key: 'value', header: 'Value', align: 'right', render: (f) => <b>{fVal(f.value, typeOf(s, f.inst).dp)}</b> },
    { key: 'prev', header: 'Previous', align: 'right', render: (f) => fVal(previousFixing(s, f.inst, f.date)?.value, typeOf(s, f.inst).dp) },
    {
      key: 'change',
      header: 'Change',
      align: 'right',
      render: (f) => {
        const p = previousFixing(s, f.inst, f.date);
        if (f.value == null || !p) return '—';
        const pct = ((f.value - p.value) / p.value) * 100;
        const t = typeOf(s, f.inst);
        return <span className={!isDerived(t) && Math.abs(pct) > t.moveTol ? 'rte-bad' : ''}>{fPct(pct)}</span>;
      },
    },
    { key: 'src', header: 'Source used', render: (f) => f.src ?? '—' },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 36,
      align: 'right',
      render: (f) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${instName(s, f.inst)}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View details', icon: Eye, onClick: () => open(f.id) },
              ['EXPECTED', 'MISSING'].includes(f.status) &&
                !isDerived(typeOf(s, f.inst)) && {
                  label: 'Collect now',
                  icon: Download,
                  onClick: () => {
                    rates.collect(f.id);
                    open(f.id);
                  },
                },
            ].filter(Boolean)}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="rte-page">
      <PageHeader
        title={<Titled title="Fixing Desk" help={HELP} />}
        actions={
          <>
            <RateClock />
            <Button block={false} onClick={() => toast(`${rates.collectDue().count || 'No'} fixing(s) collected`)}>Collect everything due now</Button>
          </>
        }
      />
      {degraded.length > 0 && (
        <Callout tone="warning" title="Source conditions">
          {degraded.map(([k, c]) => `${sourceName(k)} ${c === 'down' ? 'down' : CONDITIONS.find((x) => x.value === c)?.label.toLowerCase()}`).join(' · ')}. Fixings will fall back, cross-check or wait.
        </Callout>
      )}
      {earlier.length > 0 && (
        <Callout tone="danger">
          {earlier.length} fixing(s) from earlier days are unresolved: {earlier.map((f) => `${instName(s, f.inst)} (${fDay(f.date)}, ${FIXING_STATUS[f.status][0].toLowerCase()})`).join('; ')}.
        </Callout>
      )}
      <div className="rte-tiles rte-tiles--6">
        {TILES.map(([k, label, Icon, tone]) => (
          <div key={k} className={`rte-tile rte-tile--${tone}${k === 'MISSING' && counts[k] > 0 ? ' is-alert' : ''}`}>
            <span className="rte-tile__icon"><Icon size={16} /></span>
            <span>
              <small>{label}</small>
              <b>{counts[k]}</b>
            </span>
          </div>
        ))}
      </div>
      <Panel title={`${fDay(s.date)} — fixings`} count={today.length}>
        <DataTable columns={columns} rows={today} pageSize={20} onRowClick={(f) => open(f.id)} empty="No fixings today" />
      </Panel>
      <Panel title={<Titled title="Rates fixed on announcement" help="No daily fixing — the latest published value stands." />}>
        <DataTable
          rowKey="key"
          pageSize={10}
          rows={announced}
          onRowClick={(t) => {
            const p = s.fixings.filter((f) => f.inst === t.key && f.status !== 'SUPERSEDED').sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))[0];
            if (p) open(p.id);
          }}
          columns={[
            { key: 'name', header: 'Rate', render: (t) => <Two a={t.name} b={t.key} /> },
            {
              key: 'value',
              header: 'Current value',
              align: 'right',
              render: (t) => {
                const p = previousFixing(s, t.key, `${s.date}Z`);
                return p ? <span><b>{fVal(p.value, t.dp)}</b> <small className="rte-muted">{t.unit}</small></span> : '—';
              },
            },
            { key: 'published', header: 'Published', render: (t) => fDay(previousFixing(s, t.key, `${s.date}Z`)?.date) },
            {
              key: 'src',
              header: 'Source',
              render: (t) => {
                const pend = s.fixings.find((f) => f.inst === t.key && f.status === 'PENDING_APPROVAL');
                return pend ? <StatusPill status="New rate pending approval" tone="amber" /> : sourceName(previousFixing(s, t.key, `${s.date}Z`)?.src);
              },
            },
            {
              key: 'actions',
              header: <span className="sr-only">Actions</span>,
              width: 36,
              align: 'right',
              render: (t) => (
                <span onClick={(e) => e.stopPropagation()}>
                  <Menu label={`Actions for ${t.name}`}triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={[{ label: 'Enter new rate', icon: PenLine, onClick: () => setAnnounce(t.key) }]} />
                </span>
              ),
            },
          ]}
        />
      </Panel>
      <FixingDrawer id={id} onClose={close} />
      {announce && <ManualModal open announce s={s} inst={announce} onClose={() => setAnnounce(null)} />}
    </div>
  );
}

