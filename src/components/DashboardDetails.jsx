import { useState } from 'react';
import { Download } from 'lucide-react';
import StatusPill from './StatusPill.jsx';
import SearchField from './SearchField.jsx';
import { downloadCsv } from '../utils/csv.js';
import { BATCH_QUEUES } from '../config/dealProducts.js';
import { DEALS, TRANSACTION_VOLUME, UNSETTLED_DEALS } from '../data/mockData.js';
import { isInWorkflow, useBatches } from '../data/batchDeals.js';
import { STATE_LABEL, partyName, useTransfers } from '../data/settlement.js';
import { attachmentsOf, getRules, ruleStatus, shownVersion } from '../data/rulesEngine.js';
import { LIMIT_MODULES, fmtAmount } from '../data/limits.js';
import { fmtAmount as runAmount, runEvent, runSubject, runsSnapshot, whereNow } from '../data/bpRuns.js';
import {
  CCY_NAME,
  COUNTERPARTY_TYPES,
  FX_POSITIONS,
  HEATMAP,
  HOURS,
  LIMITS,
  LIQUIDITY_GAP,
  MATURING,
  MATURITY,
  MONEY_RATES,
  PNL,
  PORTFOLIO_YIELD,
  SETTLEMENTS_TODAY,
  TENOR,
  USDNGN,
  VOLUME_SERIES,
  counterpartyExposure,
  countBy,
  currencyExposure,
  fxRates,
  isWaiting,
  limitUse,
  ngn,
  pct,
  portfolioYield,
  productMix,
  recentDeals,
  statusMix,
  useWorkflowTasks,
  yieldPoints,
} from '../data/dashboardData.js';
import { formatCompactMoney, formatDate, formatDateTime, formatMoney } from '../utils/format.js';

/*
 * The expanded view of a dashboard card: headline figures beside the chart, then a searchable, exportable
 * table of every number behind it. details(type, live) → { stats: [[label, value]], columns: [{ label, right? }], rows: [[cell…]] }.
 */

const money = (v, ccy = 'NGN') => formatMoney(v, ccy);
const compact = (v, ccy = 'NGN') => formatCompactMoney(v, ccy);
const signed = (v) => `${v >= 0 ? '+' : '−'}${compact(Math.abs(v))}`;
const col = (label, right = false) => ({ label, right });
const sum = (rows, f) => rows.reduce((t, r) => t + f(r), 0);
const dealsTable = (rows) => ({
  columns: [col('Deal Ref.'), col('Counterparty'), col('Product'), col('Start Amount', true), col('Balance', true), col('Trade Date'), col('Status')],
  rows: rows.map((d) => [d.ref, d.counterparty, d.product, money(d.start, d.currency), money(d.balance, d.currency), formatDate(d.trade), <StatusPill status={d.status} />]),
});
const tasksTable = (rows) => ({
  columns: [col('Reference'), col('Product'), col('Queue'), col('Originating User'), col('Submitted'), col('Status')],
  rows: rows.map((t) => [t.ref, t.product, t.to, t.user, formatDateTime(t.submitted), <StatusPill status={t.status} />]),
});
const shareTable = (rows, valueLabel, format = (v) => v) => {
  const total = sum(rows, (r) => r.value);
  return {
    columns: [col('Category'), col(valueLabel, true), col('Share', true)],
    rows: rows.map((r) => [r.label, format(r.value), pct(r.value, total)]),
  };
};

const transfersTable = (rows) => ({
  columns: [col('Transfer Id'), col('Type'), col('Counterparty'), col('Amount', true), col('Value Date'), col('State'), col('Exception')],
  rows: rows.map((t) => [t.id, `${t.type} ${t.payRec}`, partyName(t.counterparty), money(t.amount, t.currency), t.valueDate.split('-').reverse().join('/'), <StatusPill status={STATE_LABEL[t.state]} />, t.exception?.type ?? '—']),
});

function details(type, { tasks, batches, transfers }) {
  const waiting = tasks.filter(isWaiting);
  switch (type) {
    case 'kpi-volume': {
      const total = sum(VOLUME_SERIES, (d) => d.value);
      return {
        stats: [['This week', compact(TRANSACTION_VOLUME.NGN)], ['In USD', compact(TRANSACTION_VOLUME.USD, 'USD')], ['14-day total', compact(total)], ['Daily average', compact(total / VOLUME_SERIES.length)]],
        columns: [col('Day'), col('Volume', true)],
        rows: [...VOLUME_SERIES].reverse().map((d) => [d.label, money(d.value)]),
      };
    }
    case 'kpi-pending':
    case 'table-workflow':
      return {
        stats: [['Waiting', waiting.length], ['Pending', waiting.filter((t) => t.status === 'Pending').length], ['Deals', waiting.filter((t) => t.category === 'deal').length], ['Batches', waiting.filter((t) => t.category === 'batch').length]],
        ...tasksTable(waiting),
      };
    case 'kpi-unsettled':
      return {
        stats: [['Unsettled', UNSETTLED_DEALS], ['Due today', SETTLEMENTS_TODAY.length], ['Value due today', compact(sum(SETTLEMENTS_TODAY, (x) => ngn(x.amount, x.currency)))]],
        columns: [col('Deal Ref.'), col('Counterparty'), col('Amount', true)],
        rows: SETTLEMENTS_TODAY.map((x) => [x.ref, x.counterparty, money(x.amount, x.currency)]),
      };
    case 'kpi-activated':
      return { stats: [['Activated', DEALS.filter((d) => d.status === 'Activated').length], ['All deals', DEALS.length], ['Share', pct(DEALS.filter((d) => d.status === 'Activated').length, DEALS.length)]], ...dealsTable(DEALS.filter((d) => d.status === 'Activated')) };
    case 'kpi-matured':
      return { stats: [['Matured', DEALS.filter((d) => d.status === 'Matured').length], ['All deals', DEALS.length]], ...dealsTable(DEALS.filter((d) => d.status === 'Matured')) };
    case 'kpi-settlements':
      return {
        stats: [['Settling today', SETTLEMENTS_TODAY.length], ['Value (NGN equiv.)', compact(sum(SETTLEMENTS_TODAY, (x) => ngn(x.amount, x.currency)))], ['Largest', compact(Math.max(...SETTLEMENTS_TODAY.map((x) => ngn(x.amount, x.currency))))]],
        columns: [col('Deal Ref.'), col('Counterparty'), col('Amount', true), col('NGN equivalent', true)],
        rows: SETTLEMENTS_TODAY.map((x) => [x.ref, x.counterparty, money(x.amount, x.currency), money(ngn(x.amount, x.currency))]),
      };
    case 'kpi-limit':
    case 'list-limits': {
      const use = limitUse();
      return {
        stats: [['Utilisation', pct(use.used, use.limit)], ['Used', compact(use.used)], ['Approved', compact(use.limit)], ['Over 90%', LIMITS.filter((l) => l.used / l.limit >= 0.9).length]],
        columns: [col('Counterparty'), col('Approved limit', true), col('Used', true), col('Available', true), col('Utilisation', true)],
        rows: [...LIMITS].sort((a, b) => b.used / b.limit - a.used / a.limit).map((l) => [l.name, money(l.limit), money(l.used), money(l.limit - l.used), pct(l.used, l.limit)]),
      };
    }
    case 'kpi-fxpos':
      return {
        stats: FX_POSITIONS.map((p) => [`${p.ccy} position`, `${p.position >= 0 ? 'Long' : 'Short'} ${compact(Math.abs(p.position), p.ccy)}`]),
        columns: [col('Currency'), col('Position', true), col('Direction'), col('NGN equivalent', true)],
        rows: FX_POSITIONS.map((p) => [`${p.ccy} · ${CCY_NAME[p.ccy] ?? p.ccy}`, money(Math.abs(p.position), p.ccy), p.position >= 0 ? 'Long' : 'Short', money(ngn(Math.abs(p.position), p.ccy))]),
      };
    case 'kpi-transfer-exceptions': {
      const held = transfers.filter((t) => t.exception);
      return { stats: [['Open exceptions', held.length], ...countBy(held.map((t) => t.exception), 'type').map((c) => [c.label, c.value])], ...transfersTable(held) };
    }
    case 'chart-run-status': {
      const runs = runsSnapshot();
      return {
        stats: [['Runs', runs.length], ...countBy(runs, 'status').map((s) => [s.label, s.value])],
        columns: [col('Reference'), col('Workflow'), col('Event'), col('Customer / Item'), col('Amount', true), col('Where it is now'), col('Status')],
        rows: runs.map((r) => [r.ref, r.workflowName, runEvent(r), runSubject(r), runAmount(r.amount, r.currency), whereNow(r), <StatusPill status={r.status} />]),
      };
    }
    case 'chart-limit-status': {
      const rows = LIMIT_MODULES.flatMap((m) => m.store.getAll().map((r) => ({ m, r })));
      return {
        stats: [['Limits', rows.length], ...countBy(rows.map(({ r }) => r), 'status').map((s) => [s.label, s.value])],
        columns: [col('Limit ID'), col('Sub-module'), col('Name'), col('Limit', true), col('Utilised', true), col('Status')],
        rows: rows.map(({ m, r }) => [r.id, m.label, m.nameOf(r), m.monetary ? fmtAmount(r.currency, r.amount) : '—', m.monetary ? `${m.pct(r)}%` : '—', <StatusPill status={r.status} />]),
      };
    }
    case 'chart-rule-status': {
      const rules = getRules().rules;
      const states = countBy(rules.map((r) => ({ status: ruleStatus(r) })), 'status');
      return {
        stats: [['Rules', rules.length], ...states.map((s) => [s.label, s.value]), ['Attached', getRules().attachments.length]],
        columns: [col('Code'), col('Description'), col('Category'), col('Status'), col('Used by', true)],
        rows: rules.map((r) => [r.code, shownVersion(r).data.description, shownVersion(r).data.category, <StatusPill status={ruleStatus(r)} />, attachmentsOf(r.code).length]),
      };
    }
    case 'chart-transfer-states': {
      const states = countBy(transfers.map((t) => ({ state: STATE_LABEL[t.state] })), 'state');
      return { stats: states.map((s) => [s.label, s.value]), ...transfersTable(transfers) };
    }
    case 'kpi-batches':
    case 'list-batches': {
      const shown = type === 'kpi-batches' ? batches.filter(isInWorkflow) : batches;
      return {
        stats: [['In workflow', batches.filter(isInWorkflow).length], ['Deals waiting', sum(batches.filter(isInWorkflow), (b) => b.dealCount)], ['Activated', batches.filter((b) => b.status === 'Activated').length], ['Rejected', batches.filter((b) => b.status === 'Rejected').length]],
        columns: [col('Reference'), col('Product'), col('Sub-Type'), col('Deals', true), col('Queue'), col('Uploaded By'), col('Status')],
        rows: shown.map((b) => [b.ref, b.product, b.subType, b.dealCount, b.queue ?? '—', b.uploadedBy, <StatusPill status={b.status} />]),
      };
    }
    case 'kpi-yield':
      return {
        stats: [['Portfolio yield', `${portfolioYield().toFixed(2)}%`], ['Highest', `${Math.max(...PORTFOLIO_YIELD.map((p) => p.yield)).toFixed(2)}%`], ['Lowest', `${Math.min(...PORTFOLIO_YIELD.map((p) => p.yield)).toFixed(2)}%`]],
        columns: [col('Asset class'), col('Yield', true), col('Weight', true), col('Contribution', true)],
        rows: PORTFOLIO_YIELD.map((p) => [p.label, `${p.yield.toFixed(2)}%`, pct(p.weight, 1), `${(p.yield * p.weight).toFixed(2)}%`]),
      };
    case 'chart-volume': {
      const values = VOLUME_SERIES.map((d) => d.value);
      return {
        stats: [['Today', compact(values[values.length - 1])], ['Peak', compact(Math.max(...values))], ['Low', compact(Math.min(...values))], ['14-day total', compact(sum(VOLUME_SERIES, (d) => d.value))]],
        columns: [col('Day'), col('Volume', true), col('Change', true)],
        rows: VOLUME_SERIES.map((d, i) => [d.label, money(d.value), i ? signed(d.value - VOLUME_SERIES[i - 1].value) : '—']).reverse(),
      };
    }
    case 'chart-product': {
      const mix = productMix();
      return { stats: [['Deals', DEALS.length], ['Products', countBy(DEALS, 'product').length], ['Largest', mix[0]?.label]], ...shareTable(countBy(DEALS, 'product'), 'Deals') };
    }
    case 'chart-status':
      return { stats: statusMix().map((s) => [s.label, s.value]), ...shareTable(statusMix(), 'Deals') };
    case 'chart-batch-status':
      return { stats: countBy(batches, 'status').map((s) => [s.label, s.value]), ...shareTable(countBy(batches, 'status'), 'Batches') };
    case 'chart-currency': {
      const rows = currencyExposure();
      return {
        stats: rows.map((r) => [r.ccy, pct(r.share, 1)]),
        columns: [col('Currency'), col('Deals', true), col('Balance', true), col('NGN equivalent', true), col('Share', true)],
        rows: rows.map((r) => [`${r.ccy} · ${CCY_NAME[r.ccy] ?? r.ccy}`, r.deals, money(r.value, r.ccy), money(r.ngn), pct(r.share, 1)]),
      };
    }
    case 'chart-maturity':
      return {
        stats: [['Total falling due', compact(sum(MATURITY, (m) => m.value))], ['Largest bucket', MATURITY.reduce((a, b) => (b.value > a.value ? b : a)).label]],
        columns: [col('Bucket'), col('Deals', true), col('Balance', true), col('Share', true)],
        rows: MATURITY.map((m) => [m.label, m.deals, money(m.value), pct(m.value, sum(MATURITY, (x) => x.value))]),
      };
    case 'chart-queue': {
      const counts = countBy(waiting, 'to');
      return {
        stats: [['Waiting', waiting.length], ...BATCH_QUEUES.map((q) => [q, counts.find((c) => c.label === q)?.value ?? 0])],
        ...tasksTable(waiting),
      };
    }
    case 'chart-tenor':
      return { stats: [['Deals', sum(TENOR, (t) => t.value)], ['Most common', TENOR.reduce((a, b) => (b.value > a.value ? b : a)).label]], ...shareTable(TENOR, 'Deals') };
    case 'chart-cptype':
      return { stats: [['Total exposure', compact(sum(COUNTERPARTY_TYPES, (c) => c.value))], ['Largest', COUNTERPARTY_TYPES[0].label]], ...shareTable(COUNTERPARTY_TYPES, 'Exposure', (v) => money(v)) };
    case 'chart-pnl': {
      const total = sum(PNL, (d) => d.value);
      return {
        stats: [['Today', signed(PNL[PNL.length - 1].value)], ['14-day total', signed(total)], ['Best day', signed(Math.max(...PNL.map((d) => d.value)))], ['Worst day', signed(Math.min(...PNL.map((d) => d.value)))]],
        columns: [col('Day'), col('P&L', true)],
        rows: [...PNL].reverse().map((d) => [d.label, <span className={d.value >= 0 ? 'dc-pos' : 'dc-neg'}>{signed(d.value)}</span>]),
      };
    }
    case 'chart-heatmap': {
      const all = HEATMAP.flatMap((r) => r.counts.map((n, c) => ({ day: r.day, hour: HOURS[c], n })));
      const busiest = [...all].sort((a, b) => b.n - a.n)[0];
      return {
        stats: [['Deals this week', sum(all, (x) => x.n)], ['Busiest slot', `${busiest.day} ${busiest.hour}:00`], ['Busiest day', HEATMAP.map((r) => ({ day: r.day, n: sum(r.counts, (n) => n) })).sort((a, b) => b.n - a.n)[0].day]],
        columns: [col('Day'), ...HOURS.map((h) => col(`${h}:00`, true)), col('Total', true)],
        rows: HEATMAP.map((r) => [r.day, ...r.counts, sum(r.counts, (n) => n)]),
      };
    }
    case 'chart-liquidity': {
      const net = sum(LIQUIDITY_GAP, (d) => d.inflow - d.outflow);
      return {
        stats: [['Inflows', compact(sum(LIQUIDITY_GAP, (d) => d.inflow))], ['Outflows', compact(sum(LIQUIDITY_GAP, (d) => d.outflow))], ['Net gap', signed(net)]],
        columns: [col('Bucket'), col('Inflows', true), col('Outflows', true), col('Gap', true), col('Cumulative', true)],
        rows: LIQUIDITY_GAP.map((d, i) => {
          const cumulative = sum(LIQUIDITY_GAP.slice(0, i + 1), (x) => x.inflow - x.outflow);
          return [d.label, money(d.inflow), money(d.outflow), signed(d.inflow - d.outflow), signed(cumulative)];
        }),
      };
    }
    case 'table-recent':
      return { stats: [['Deals', DEALS.length], ['Latest trade', formatDate(recentDeals()[0].trade)]], ...dealsTable(recentDeals()) };
    case 'table-counterparties': {
      const rows = counterpartyExposure();
      const total = sum(rows, (r) => r.value);
      return {
        stats: [['Counterparties', rows.length], ['Top five share', pct(sum(rows.slice(0, 5), (r) => r.value), total)], ['Total balance', compact(total)]],
        columns: [col('Counterparty'), col('Deals', true), col('Balance (NGN)', true), col('Share', true)],
        rows: rows.map((r) => [r.name, r.deals, money(r.value), pct(r.value, total)]),
      };
    }
    case 'list-maturing':
      return {
        stats: [['Maturing', MATURING.length], ['Value (NGN equiv.)', compact(sum(MATURING, (m) => ngn(m.amount, m.currency)))]],
        columns: [col('Maturity'), col('Deal Ref.'), col('Counterparty'), col('Product'), col('Amount', true)],
        rows: MATURING.map((m) => [formatDate(m.date), m.ref, m.counterparty, m.product, money(m.amount, m.currency)]),
      };
    case 'market-fx':
      return {
        stats: fxRates().slice(0, 3).map((r) => [r.symbol, r.last]),
        columns: [col('Pair'), col('Name'), col('Last', true), col('Change', true)],
        rows: fxRates().map((r) => [r.symbol, r.name, r.last, `${r.change >= 0 ? '+' : ''}${r.change}%`]),
      };
    case 'market-money':
      return {
        stats: MONEY_RATES.slice(0, 4).map((r) => [r.symbol, r.last]),
        columns: [col('Rate'), col('Level', true), col('Change', true)],
        rows: MONEY_RATES.map((r) => [r.symbol, r.last, r.change ? `${r.change > 0 ? '+' : ''}${r.change} bps` : 'Unchanged']),
      };
    case 'market-usdngn': {
      const values = USDNGN.map((d) => d.value);
      const f = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2 });
      return {
        stats: [['Today', f(values[values.length - 1])], ['30-day high', f(Math.max(...values))], ['30-day low', f(Math.min(...values))], ['Change', `${(((values[values.length - 1] - values[0]) / values[0]) * 100).toFixed(2)}%`]],
        columns: [col('Day'), col('USD/NGN', true), col('Change', true)],
        rows: USDNGN.map((d, i) => [d.label, f(d.value), i ? (d.value - USDNGN[i - 1].value).toFixed(2) : '—']).reverse(),
      };
    }
    case 'market-bills': {
      const pts = yieldPoints();
      return {
        stats: [['Shortest', `${pts[0].label} · ${pts[0].rate.toFixed(2)}%`], ['Longest', `${pts[pts.length - 1].label} · ${pts[pts.length - 1].rate.toFixed(2)}%`]],
        columns: [col('Instrument'), col('Tenor'), col('Yield', true), col('Change', true)],
        rows: pts.map((p) => [p.name, p.label, `${p.rate.toFixed(2)}%`, `${p.change > 0 ? '+' : ''}${p.change} bps`]),
      };
    }
    default:
      return null;
  }
}

export function useCardDetails(type) {
  const tasks = useWorkflowTasks();
  const batches = useBatches();
  const transfers = useTransfers();
  return details(type, { tasks, batches, transfers });
}

// a cell as plain text (for search and CSV): status pills give their status
const cellText = (cell) => (cell == null ? '' : typeof cell === 'object' ? (cell.props?.status ?? (typeof cell.props?.children === 'string' ? cell.props.children : '')) : String(cell));
const PCT = /^(\d+(?:\.\d+)?)%$/;

// the breakdown under the expanded chart: search, export, and a soft bar under every percentage
export function DetailTable({ d, name }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const rows = q ? d.rows.filter((r) => r.some((c) => cellText(c).toLowerCase().includes(q))) : d.rows;
  const exportCsv = () =>
    downloadCsv(
      `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`,
      d.columns.map((c, j) => ({ header: c.label, value: (r) => cellText(r[j]) })),
      rows
    );
  return (
    <section className="dx__panel dx__table">
      <div className="dx__table-bar">
        <span className="dx__label">
          Breakdown <em>{rows.length === d.rows.length ? d.rows.length : `${rows.length} of ${d.rows.length}`}</em>
        </span>
        <SearchField value={query} onChange={setQuery} placeholder="Search the breakdown…" className="dx__search" />
        <button type="button" className="dash-tb-btn" onClick={exportCsv}>
          <Download size={14} />
          Export
        </button>
      </div>
      <div className="dx__scroll">
        <table>
          <thead>
            <tr>
              {d.columns.map((c) => (
                <th key={c.label} className={c.right ? 'is-right' : undefined}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, j) => {
                  const share = typeof cell === 'string' && PCT.exec(cell);
                  return (
                    <td key={j} className={d.columns[j]?.right ? 'is-right' : undefined}>
                      {share ? (
                        <span className="dx__pct">
                          <span className="dx__pct-bar">
                            <i style={{ width: `${Math.min(100, Number(share[1]))}%` }} />
                          </span>
                          {cell}
                        </span>
                      ) : (
                        cell
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={d.columns.length} className="dx__none">
                  {q ? `Nothing matches “${query}”` : 'Nothing to show'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
