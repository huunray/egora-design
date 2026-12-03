import { useState } from 'react';
import { Download, LineChart } from 'lucide-react';
import Panel from './Panel.jsx';
import Button from './Button.jsx';
import SelectField from './SelectField.jsx';
import StatusPill from './StatusPill.jsx';
import EmptyState from './EmptyState.jsx';
import { FieldGrid } from './DetailSection.jsx';
import { PlainTable } from './RecordTabs.jsx';
import { downloadExcel } from '../utils/csv.js';
import { dmy } from '../data/marketData/ops.js';
import { acceptedOf, historyOf, itemById, itemOfDeal, sharesOf, statusOn, useRv } from '../data/revaluation/ops.js';
import { ST } from '../data/revaluation/engine.js';
import '../pages/Products.css';
import './ValuationView.css';

/*
 * SCR-02 Valuation (EGORA-BRD-REV-001 v0.3, 8.2): one deal's fair value, level, inputs and revaluation postings for any
 * date, from the stored snapshots. Shown as the Revaluation tab of every deal's page and, for an item that has no deal
 * page here, in the Revaluation Monitor's View Deal slide-out. A securities purchase deal also shows its share of the
 * position (9.2).
 */
export const money = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const signed = (n) => <span className={n < 0 ? 'rv-neg' : n > 0 ? 'rv-pos' : undefined}>{money(n)}</span>;
export const levelText = (l, source) => `Level ${l} (${source === 'price' ? 'market price' : source === 'manual' ? 'manual price' : 'from curves'})`;
const TONE = { [ST.valued]: 'green', [ST.last]: 'amber', [ST.prev]: 'amber', [ST.rejected]: 'red', [ST.accepted]: 'blue' };
export const RvPill = ({ s }) => <StatusPill tone={TONE[s] ?? 'slate'} label={s} />;

export function flagsText(snap, accepted) {
  const out = [];
  if (snap.flags.lastValue) out.push(`Last value kept (from ${dmy(snap.flags.lastValue)})`);
  if (snap.flags.previous) out.push(`Previous curve (${snap.flags.previous})`);
  if (accepted) out.push(`Accepted by ${accepted.by}: ${accepted.reason}`);
  return out.join('; ') || 'None';
}

export default function ValuationView({ itemId, dealRef }) {
  useRv();
  const item = itemId ? itemById(itemId) : itemOfDeal(dealRef);
  const history = item ? historyOf(item.id) : [];
  const [pick, setPick] = useState(history[0]?.id ?? '');
  if (!item || !history.length)
    return (
      <Panel className="deal-tab-table" title="Revaluation">
        <EmptyState icon={LineChart} title="Not revalued" description="Only open deals are revalued, every business day after the official curves are built." />
      </Panel>
    );
  const snap = history.find((s) => s.id === pick) ?? history[0];
  const dates = [...new Set(history.map((s) => s.date))];
  const versions = history.filter((s) => s.date === snap.date);
  const accepted = acceptedOf(item.id, snap);
  const status = statusOn(item.id, snap);
  const foreign = item.ccy !== 'NGN' && item.kind !== 'fx';
  const shares = item.kind === 'sec' ? sharesOf(item, snap) : [];
  const mine = dealRef ? shares.find((d) => d.ref === dealRef) : null;
  const diff = snap.fv - snap.carrying;
  const carryingText = item.kind === 'fx' ? 'fair value at the last posting' : item.measurement === 'FVTPL' && item.kind === 'sec' ? 'fair value' : 'amortised cost';
  const ccy = item.ccy;
  const exportIt = () =>
    downloadExcel(
      `valuation-${item.ref}-${snap.date}.xls`,
      ['Book', 'Event', 'Measurement', 'Rule', 'Adjustment (NGN)', 'Posted To', 'Journal'].map((h, i) => ({ header: h, value: (l) => [l.book, l.event, l.measurement, l.rule, l.to ? l.amount : (l.disclosure ?? 0), l.to ?? '—', l.journal ?? '—'][i] })),
      snap.lines,
    );

  return (
    <div className="rv-view">
      <Panel
        className="deal-tab-table"
        title={mine ? `Valuation on ${dmy(snap.date)} · ${item.label}` : `Valuation on ${dmy(snap.date)}`}
        actions={
          <Button variant="neutral" block={false} className="btn--sm" onClick={exportIt}>
            <Download size={14} />
            Export
          </Button>
        }
      >
        <div className="rv-view__pad">
          <div className="rv-bar">
            <div className="rv-bar__pick">
              <SelectField label="Valuation On" required value={snap.date} options={dates.map((d) => ({ value: d, label: dmy(d) }))} onChange={(e) => setPick(history.find((s) => s.date === e.target.value)?.id ?? '')} />
            </div>
            {versions.length > 1 && (
              <div className="rv-bar__pick rv-bar__pick--wide">
                <SelectField label="Snapshot Version" required value={snap.id} options={versions.map((s) => ({ value: s.id, label: `${s.id}${s === versions[0] ? ' (latest)' : ''}` }))} onChange={(e) => setPick(e.target.value)} />
              </div>
            )}
            <span className="rv-bar__status">
              <RvPill s={status} />
            </span>
          </div>
          <FieldGrid
            fields={[
              [`Fair Value (${ccy})`, foreign ? `${money(snap.fv)} · NGN ${money(snap.fvBase)}` : money(snap.fv)],
              ['Fair Value Level', levelText(snap.level, snap.source)],
              [`Carrying Amount (${ccy})`, `${money(snap.carrying)} (${carryingText})`],
              [`Difference (${ccy})`, signed(diff)],
              ['PV01 (NGN)', money(snap.pv01)],
              ['Method', snap.method],
              ['Flags', flagsText(snap, accepted), { span: 2 }],
              ['Inputs', `${snap.inputs}; snapshot ${snap.id}`, { wide: true }],
            ]}
          />
        </div>
      </Panel>
      {mine && (
        <Panel className="deal-tab-table" title="Deal’s Share of the Position">
          <div className="rv-view__pad">
            <FieldGrid
              columns={3}
              fields={[
                ['Position', `${item.isin} in ${item.book}`],
                ['Nominal Held', `${money(mine.nominal)} of ${money(item.nominal)}`],
                ['Share', `${mine.share.toFixed(2)}%`],
                ['Share of Fair Value (NGN)', money(mine.fv)],
                ['Share of Adjustment (NGN)', signed(mine.adjustment)],
                ['Share of OCI Reserve (NGN)', signed(mine.oci)],
              ]}
            />
          </div>
        </Panel>
      )}
      <Panel className="deal-tab-table" title="Revaluation by Accounting Book" count={snap.lines.length}>
        <PlainTable
          numeric={[4]}
          columns={['Book', 'Event', 'Measurement', 'Rule', 'Adjustment (NGN)', 'Posted To', 'Journal']}
          rows={snap.lines.map((l) => [l.book, l.event, l.measurement, l.rule, l.to ? signed(l.amount) : <span className="rv-muted">{money(l.disclosure ?? 0)}</span>, l.to ?? '—', l.journal ? <span className="prd-mono">{l.journal}</span> : '—'])}
        />
      </Panel>
      {item.kind === 'sec' && !mine && shares.length > 1 && (
        <Panel className="deal-tab-table" title="Shares to Purchase Deals" count={shares.length}>
          <PlainTable numeric={[1, 2, 3, 4, 5]} columns={['Deal', 'Nominal Held', 'Share', 'Share of Fair Value (NGN)', 'Share of Adjustment (NGN)', 'Share of OCI (NGN)']} rows={shares.map((d) => [d.ref, money(d.nominal), `${d.share.toFixed(2)}%`, money(d.fv), signed(d.adjustment), signed(d.oci)])} />
        </Panel>
      )}
      <Panel className="deal-tab-table" title="Valuation History" count={history.length}>
        <PlainTable
          numeric={[2, 4]}
          onRow={(i) => setPick(history[i].id)}
          columns={['Date', 'Snapshot', `Fair Value (${ccy})`, 'Level', 'PV01', 'Flags']}
          rows={history.map((s) => [dmy(s.date), <span key="s" className={`prd-mono${s.id === snap.id ? ' rv-on' : ''}`}>{s.id}</span>, money(s.fv), s.level, money(s.pv01), s.flagged ? (s.flags.lastValue ? 'Last value kept' : 'Previous curve') : '—'])}
        />
      </Panel>
    </div>
  );
}
