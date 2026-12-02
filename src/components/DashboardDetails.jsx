import { useState } from 'react';
import { Download } from 'lucide-react';
import StatusPill from './StatusPill.jsx';
import SearchField from './SearchField.jsx';
import { downloadCsv } from '../utils/csv.js';
import { BATCH_QUEUES } from '../config/dealProducts.js';
import { DEALS, TRANSACTION_VOLUME, UNSETTLED_DEALS } from '../data/mockData.js';
import { isInWorkflow, useBatches } from '../data/batchDeals.js';
import { STATE_LABEL, partyName, useTransfers } from '../data/settlement.js';
import { decisionCount, getBrRules, inProgressVersion, liveVersion, pendingVersions } from '../data/businessRules.js';
import { alertsSnapshot, amountText, fmtPct, limitStore, objectOf, typeName, usagePct } from '../data/limits.js';
import { grouped, isOverdue, notifyStore } from '../data/notifications/store.js';
import { channelLabel } from '../data/notifications/config.js';
import { fmtAmount as runAmount, runEvent, runSubject, runsSnapshot, whereNow } from '../data/bpRuns.js';
import {
  BALANCE_SHEET,
  DESK_PNL,
  DV01_LADDER,
  LCR,
  REPRICING_GAP,
  SECURITIES,
  VAR,
  lcrFigures,
  varTotal,
  CCY_NAME,
  COUNTERPARTY_TYPES,
  FX_POSITIONS,
  HEATMAP,
  HOURS,
  limitRows,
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
import { BUSINESS_DATE } from '../data/marketData/ops.js';
import { rowsOn, summaryOn, tilesOn } from '../data/revaluation/ops.js';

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
    case 'kpi-ntf-delivery':
    case 'chart-ntf-channels': {
      const s = notifyStore.get();
      const list = grouped(s.log);
      const msgs = s.log.map((m) => ({ m }));
      const chans = [...new Set(s.log.map((m) => m.method))];
      const ok = (m) => ['Delivered', 'Printed'].includes(m.status);
      return {
        stats: [['Notifications', list.length], ['Messages', msgs.length], ['Delivered', pct(msgs.filter((x) => ok(x.m)).length, msgs.length)], ['Awaiting acknowledgement', s.acks.filter((a) => a.status === 'Pending' || isOverdue(a)).length]],
        columns: type === 'chart-ntf-channels' ? [col('Channel'), col('Messages', true), col('Delivered', true), col('Failed', true), col('Delivery rate', true)] : [col('Notification'), col('Recipient'), col('Channels'), col('State')],
        rows:
          type === 'chart-ntf-channels'
            ? chans.map((c) => {
                const of = msgs.filter((x) => x.m.method === c);
                const d = of.filter((x) => ok(x.m)).length;
                return [channelLabel(c), of.length, d, of.filter((x) => x.m.status === 'Failed').length, pct(d, of.length)];
              })
            : list.map((n) => [n.id, `${n.first.who} · ${n.first.org}`, n.ms.map((m) => channelLabel(m.method)).join(', '), n.state]),
      };
    }
    case 'kpi-reval-run': {
      const t = tilesOn(BUSINESS_DATE);
      return {
        stats: [['Items', t.items.toLocaleString('en-US')], ['Valued', t.valued.toLocaleString('en-US')], ['Flagged', t.last + t.prev + t.rejected], ['Accepted', t.accepted]],
        columns: [col('Revaluation type'), col('Items', true), col('Valued', true), col('Flagged', true), col('Postings', true), col('IFRS P&L', true), col('IFRS OCI', true), col('Management P&L', true)],
        rows: summaryOn(BUSINESS_DATE).map((s) => [s.label, s.items, s.valued, s.flagged, s.postings, money(s.ifrsPl), money(s.ifrsOci), money(s.mgmtPl)]),
      };
    }
    case 'chart-fv-levels': {
      const rows = rowsOn(BUSINESS_DATE);
      const total = sum(rows, (r) => Math.abs(r.snap.fvBase));
      const levels = [1, 2, 3].map((l) => {
        const of = rows.filter((r) => r.snap.level === l);
        return { l, n: of.length, fv: sum(of, (r) => Math.abs(r.snap.fvBase)) };
      });
      const how = ['Quoted price in an active market', 'Calculated from observable market data (curves)', 'Unobservable inputs (manual price)'];
      return {
        stats: levels.map((x) => [`Level ${x.l}`, compact(x.fv)]),
        columns: [col('Level'), col('How it was found'), col('Items', true), col('Fair value (NGN)', true), col('Share', true)],
        rows: levels.map((x) => [`Level ${x.l}`, how[x.l - 1], x.n, money(x.fv), pct(x.fv, total)]),
      };
    }
    case 'kpi-limit':
    case 'list-limits': {
      const rows = limitRows();
      const use = limitUse(rows);
      return {
        stats: [['Utilisation', pct(use.used, use.limit)], ['Used', compact(use.used)], ['Approved', compact(use.limit)], ['Over 90%', rows.filter((l) => l.used / l.limit >= 0.9).length]],
        columns: [col('Limit ID'), col('Object'), col('Type'), col('Approved limit', true), col('Used', true), col('Available', true), col('Utilisation', true)],
        rows: [...rows].sort((a, b) => b.used / b.limit - a.used / a.limit).map((l) => [l.id, l.name, l.type, money(l.limit), money(l.used), money(l.limit - l.used), pct(l.used, l.limit)]),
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
      const rows = limitStore.getAll();
      return {
        stats: [['Limits', rows.length], ...countBy(rows, 'status').map((s) => [s.label, s.value])],
        columns: [col('Limit ID'), col('Type'), col('Name'), col('Limit', true), col('Usage', true), col('Status')],
        rows: rows.map((r) => [r.id, typeName(r.typeCode), r.name, amountText(r), fmtPct(usagePct(r)), <StatusPill status={r.status} />]),
      };
    }
    case 'list-limit-alerts': {
      const rows = alertsSnapshot();
      const open = rows.filter((a) => a.status !== 'Resolved');
      return {
        stats: [['Open', open.length], ['Escalated', open.filter((a) => a.escalatedTo).length], ...countBy(open, 'type').map((t) => [t.label, t.value])],
        columns: [col('Alert ID'), col('Time'), col('Limit'), col('Object'), col('Alert type'), col('Usage', true), col('Escalated to'), col('Status')],
        rows: rows.map((a) => [a.id, formatDateTime(a.at), a.limitId, objectOf(limitStore.get(a.limitId) ?? {}) || '—', a.type, fmtPct(a.usage), a.escalatedTo || '—', <StatusPill status={a.status} />]),
      };
    }
    case 'chart-rule-status': {
      const rules = getBrRules();
      const statusOf = (r) => (pendingVersions(r).length ? 'Pending approval' : liveVersion(r) ? 'Live' : 'Draft');
      const states = countBy(rules.map((r) => ({ status: statusOf(r) })), 'status');
      return {
        stats: [['Rules', rules.length], ...states.map((s) => [s.label, s.value]), ['AI-eligible', rules.filter((r) => r.tier > 1).length]],
        columns: [col('Key'), col('Rule'), col('Domain'), col('Status'), col('Decisions', true)],
        rows: rules.map((r) => [r.key, r.name, r.domain, <StatusPill status={statusOf(r)} />, decisionCount(inProgressVersion(r) ?? liveVersion(r))]),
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
    case 'chart-balance-sheet': {
      const assets = sum(BALANCE_SHEET.assets, (r) => r.value);
      const funding = sum(BALANCE_SHEET.liabilities, (r) => r.value);
      const equity = BALANCE_SHEET.liabilities.find((r) => r.label === 'Equity')?.value ?? 0;
      const deposits = BALANCE_SHEET.liabilities.find((r) => r.label === 'Customer deposits')?.value ?? 0;
      const loans = BALANCE_SHEET.assets.find((r) => r.label === 'Loans & placements')?.value ?? 0;
      return {
        stats: [['Total assets', compact(assets)], ['Liabilities', compact(funding - equity)], ['Equity', compact(equity)], ['Loans to deposits', pct(loans, deposits)]],
        columns: [col('Side'), col('Line'), col('Amount', true), col('Share of side', true)],
        rows: [
          ...BALANCE_SHEET.assets.map((r) => ['Assets', r.label, money(r.value), pct(r.value, assets)]),
          ...BALANCE_SHEET.liabilities.map((r) => [r.label === 'Equity' ? 'Equity' : 'Liabilities', r.label, money(r.value), pct(r.value, funding)]),
        ],
      };
    }
    case 'kpi-lcr': {
      const l = lcrFigures();
      return {
        stats: [['LCR', `${l.ratio.toFixed(1)}%`], ['Minimum', `${LCR.minimum}%`], ['HQLA', compact(l.hqla)], ['Net outflows (30 days)', compact(l.net)]],
        columns: [col('Component'), col('Line'), col('Amount', true), col('Haircut', true), col('Counted', true)],
        rows: [
          ...LCR.hqla.map((r) => ['HQLA', r.label, money(r.value), `${Math.round(r.haircut * 100)}%`, money(r.value * (1 - r.haircut))]),
          ...LCR.outflows.map((r) => ['Outflow', r.label, money(r.value), '—', money(r.value)]),
          ...LCR.inflows.map((r) => ['Inflow', r.label, money(r.value), '—', money(r.value)]),
        ],
      };
    }
    case 'chart-repricing': {
      const rsa = sum(REPRICING_GAP, (r) => r.rsa);
      const rsl = sum(REPRICING_GAP, (r) => r.rsl);
      const oneYear = sum(REPRICING_GAP.slice(0, 4), (r) => r.rsa - r.rsl);
      return {
        stats: [['Rate-sensitive assets', compact(rsa)], ['Rate-sensitive liabilities', compact(rsl)], ['Gap within 1 year', signed(oneYear)], ['Total gap', signed(rsa - rsl)]],
        columns: [col('Bucket'), col('Assets', true), col('Liabilities', true), col('Gap', true), col('Cumulative', true)],
        rows: REPRICING_GAP.map((r, i) => [r.label, money(r.rsa), money(r.rsl), signed(r.rsa - r.rsl), signed(sum(REPRICING_GAP.slice(0, i + 1), (x) => x.rsa - x.rsl))]),
      };
    }
    case 'kpi-var': {
      const total = varTotal();
      return {
        stats: [['VaR', compact(total)], ['Limit', compact(VAR.limit)], ['Used', pct(total, VAR.limit)], ['Basis', `${VAR.horizon}, ${VAR.confidence}`]],
        columns: [col('Desk'), col('VaR', true), col('Share of limit', true)],
        rows: [...VAR.desks.map((d) => [d.label, money(d.value), pct(d.value, VAR.limit)]), ['Diversification', signed(VAR.diversification), '—'], ['Total', money(total), pct(total, VAR.limit)]],
      };
    }
    case 'chart-desk-pnl': {
      const today = sum(DESK_PNL, (d) => d.today);
      return {
        stats: [['Today', signed(today)], ['Month to date', signed(sum(DESK_PNL, (d) => d.mtd))], ['Year to date', signed(sum(DESK_PNL, (d) => d.ytd))], ['Best desk today', DESK_PNL.reduce((a, b) => (b.today > a.today ? b : a)).label]],
        columns: [col('Desk'), col('Today', true), col('Month to date', true), col('Year to date', true)],
        rows: DESK_PNL.map((d) => [d.label, signed(d.today), signed(d.mtd), signed(d.ytd)]),
      };
    }
    case 'chart-securities': {
      const total = sum(SECURITIES, (r) => r.value);
      const wy = sum(SECURITIES, (r) => r.yield * r.value) / total;
      const wd = sum(SECURITIES, (r) => r.duration * r.value) / total;
      return {
        stats: [['Market value', compact(total)], ['Face value', compact(sum(SECURITIES, (r) => r.face))], ['Weighted yield', `${wy.toFixed(2)}%`], ['Weighted duration', `${wd.toFixed(1)} years`]],
        columns: [col('Instrument'), col('Book'), col('Face value', true), col('Market value', true), col('Yield', true), col('Duration (years)', true), col('Share', true)],
        rows: SECURITIES.map((r) => [r.label, r.book, money(r.face), money(r.value), `${r.yield.toFixed(2)}%`, r.duration.toFixed(1), pct(r.value, total)]),
      };
    }
    case 'chart-dv01': {
      const total = sum(DV01_LADDER, (r) => r.value);
      const worst = DV01_LADDER.reduce((a, b) => (b.value < a.value ? b : a));
      return {
        stats: [['Total DV01', `${signed(total)} per bp`], ['Largest bucket', worst.label], ['+100 bp shift', signed(total * 100)]],
        columns: [col('Tenor'), col('DV01 (per bp)', true), col('+100 bp', true), col('Share', true)],
        rows: DV01_LADDER.map((r) => [r.label, signed(r.value), signed(r.value * 100), pct(Math.abs(r.value), sum(DV01_LADDER, (x) => Math.abs(x.value)))]),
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
