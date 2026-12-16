import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Loader2, Play, SearchCheck, SearchX } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import Modal from '../components/Modal.jsx';
import RunProgress from '../components/RunProgress.jsx';
import DataTable from '../components/DataTable.jsx';
import Drawer from '../components/Drawer.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import { FieldGrid } from '../components/DetailSection.jsx';
import { UsageBar } from '../components/LimitBits.jsx';
import { limitPath } from '../config/limits.js';
import { LIMIT_COUNTERPARTIES, LIMIT_CURRENCIES, LIMIT_DEALERS, PRODUCT_TYPES, fmtM, fmtPct, useLimits } from '../data/limits.js';
import { ADVANCE_OPTIONS, CHECK_DEFAULTS, DAY_END_DEFAULTS, checkTransaction, dayEnd, dayEndWatch } from '../data/limitCheck.js';
import { formatDateTime, formatDay, todayIso } from '../utils/format.js';
import './AccountingPages.css';
import './CountryPages.css';
import './LimitPages.css';

/*
 * Configuration › Limits › Check Transaction and Day End (16 Nov rebuild, added 3 Dec 2026).
 *   - Check Transaction: the transaction on one compact line at the top, the result below; a result row opens its detail
 *     from the right. What Egora's deal screen asks the Limit Service before anything is saved. Nothing is stored.
 *   - Day End: the closing rate, a market move and how far to roll the date on one line; Run day end shows what the
 *     service would do at the roll, under the limits it looks at. A preview: nothing is stored.
 */

const money = (v) => (v == null ? '—' : fmtM(v));
const statusOf = (pct, warn, level) => (pct > level ? 'Breached' : pct >= warn ? 'Warning' : 'Normal');
const Pill = ({ tone, children }) => <span className={`lim-pill lim-pill--${tone}`}>{children}</span>;

/* the explanations behind each input's ⓘ: what it is for and where it is used */
const CHECK_INFO = {
  product: 'The product type of the deal being entered. It decides which limits apply: a limit counts a deal only when the product is in its Product Scope (counterparty, group and tenor limits) or is its Product Type (dealer and product limits).',
  counterparty: 'Who the deal is with. Brings in the counterparty limit, the limit of the group it belongs to, its settlement limit, its country limit and any tenor limit set for it.',
  amount: 'The deal amount in millions of the deal currency. It is converted into each limit’s own currency at the bank mid rate before it is added to the usage.',
  currency: 'The deal currency. A limit kept in another currency counts the amount after conversion; a settlement limit applies only when this currency is one of its Payment Currencies.',
  tenor: 'Days from value date to maturity. Checked against a tenor limit’s Max Tenor and a counterparty limit’s own Max Tenor; it does not change any amount.',
  dealer: 'The dealer entering the deal. Brings in the dealer limit for this product (per deal and per day), the dealer group limit of their team, and the product limit of their desk.',
};
const DAY_END_INFO = {
  rate: 'The USD/NGN rate at the close of the day. The day end uses it to revalue usage held in the other currency: USD deals on NGN limits and NGN deals on USD limits are converted again, so a weaker naira can push a limit over its line without any new deal. Today’s bank mid rate is 1,500.',
  mvMove: 'How much market prices moved over the day, in %. The day end applies it to every limit measured on market value (trading books and book groups), so their usage rises or falls with prices; a rise can take a limit past its line and raise a passive breach.',
  days: 'How far the business date moves forward. On the new date daily measures (dealer, settlement, stop-loss) start again at zero, limits past their expiry date expire, and limits with a review due within 30 days raise a review warning.',
};

/* =====================================================================================================
 * Check Transaction
 * ===================================================================================================== */
export function CheckTransactionPage() {
  const limits = useLimits();
  const [form, setForm] = useState(CHECK_DEFAULTS);
  const [asked, setAsked] = useState(CHECK_DEFAULTS);
  const [selId, setSelId] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const res = useMemo(() => checkTransaction(asked, limits), [asked, limits]);
  const sel = res.rows.find((x) => x.id === selId) ?? null;
  const numeric = (v) => v.replace(/[^\d.]/g, '');
  return (
    <div className="acc-page country-page limit-page lim-tool">
      <PageHeader title="Check Transaction" />
      <Panel className="lim-bar">
        <form
          className="lim-bar__form lim-bar__form--check"
          onSubmit={(e) => {
            e.preventDefault();
            setAsked(form);
            setSelId(null);
          }}
        >
          <SelectField label="Product" info={CHECK_INFO.product} value={form.product} options={PRODUCT_TYPES} onChange={set('product')} />
          <SelectField label="Counterparty" info={CHECK_INFO.counterparty} value={form.counterparty} options={LIMIT_COUNTERPARTIES.map((c) => ({ value: c.id, label: c.name }))} onChange={set('counterparty')} />
          <TextField label="Amount (m)" info={CHECK_INFO.amount} inputMode="decimal" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: numeric(e.target.value) }))} />
          <SelectField label="Currency" info={CHECK_INFO.currency} value={form.currency} options={LIMIT_CURRENCIES} onChange={set('currency')} />
          <TextField label="Tenor (days)" info={CHECK_INFO.tenor} inputMode="numeric" value={form.tenor} onChange={(e) => setForm((f) => ({ ...f, tenor: e.target.value.replace(/\D/g, '') }))} />
          <SelectField label="Dealer" info={CHECK_INFO.dealer} value={form.dealer} options={LIMIT_DEALERS.map((d) => ({ value: d.id, label: d.name }))} onChange={set('dealer')} />
          <Button type="submit" block={false} className="lim-bar__go">
            <SearchCheck size={15} />
            Check
          </Button>
        </form>
      </Panel>

      <Panel title={`Result for ${res.ref}`} count={res.rows.length} actions={<Pill tone={res.verdict.tone}>{res.verdict.label}</Pill>}>
        <DataTable
          rows={res.rows}
          rowKey="id"
          onRowClick={(x) => setSelId(x.id)}
          rowClass={(x) => (x.id === selId ? 'is-selected' : undefined)}
          empty={<EmptyState icon={SearchX} title="No limit applies" description="No active limit covers this product, counterparty and dealer." />}
          columns={[
            { key: 'limit', header: 'Limit', wrap: true, render: (x) => <LimitCell x={x} /> },
            { key: 'counts', header: 'How it counts', wrap: true, render: (x) => <span className="lim-muted">{x.counts}</span> },
            { key: 'before', header: 'Before (m)', align: 'right', render: (x) => (x.tenor ? '' : money(x.before)) },
            { key: 'this', header: 'This (m)', align: 'right', render: (x) => (x.tenor ? '' : `+${money(x.this)}`) },
            { key: 'after', header: 'After (m)', align: 'right', render: (x) => (x.tenor ? '' : <b>{money(x.after)}</b>) },
            { key: 'line', header: 'Line (m)', align: 'right', render: (x) => (x.tenor ? `${x.tenor.max} days` : <span>{money(x.line)} <small className="lim-muted">{x.ccy}</small></span>) },
            { key: 'usage', header: 'Usage after', render: (x) => (x.tenor ? <span className="lim-muted">{x.tenor.days} of {x.tenor.max} days</span> : <UsageBar pct={x.pct} status={statusOf(x.pct, x.warn, x.level)} />) },
            { key: 'outcome', header: 'Outcome', wrap: true, render: (x) => <Outcome o={x.outcome} /> },
          ]}
        />
        {res.rows.length > 0 && <p className={`lim-verdict lim-verdict--${res.verdict.tone}`}>{res.verdict.text}</p>}
      </Panel>
      <CheckDrawer x={sel} asked={asked} onClose={() => setSelId(null)} />
    </div>
  );
}

const LimitCell = ({ x }) => (
  <span className="lim-limit">
    <b>{x.r.name}</b>
    <small>
      {x.id} · {x.type} · {x.control}
    </small>
  </span>
);
const Outcome = ({ o }) => (
  <span className="lim-outcome">
    <Pill tone={o.tone}>{o.label}</Pill>
    {o.code && <code>{o.code}</code>}
    {o.text && <small>{o.text}</small>}
  </span>
);

// one result's detail, from the right: the outcome, the limit, then the arithmetic
function CheckDrawer({ x, asked, onClose }) {
  const navigate = useNavigate();
  const counterparty = LIMIT_COUNTERPARTIES.find((c) => c.id === asked.counterparty)?.name;
  return (
    <Drawer
      open={Boolean(x)}
      onClose={onClose}
      title={x?.r.name ?? ''}
      subtitle={x ? `${x.id} · ${x.type} · ${x.control} limit` : ''}
      footer={
        x && (
          <div className="limit-resolve__foot">
            <Button block={false} variant="neutral" onClick={onClose}>
              Close
            </Button>
            <Button block={false} onClick={() => navigate(limitPath(x.id))}>
              Open limit
              <ArrowUpRight size={14} />
            </Button>
          </div>
        )
      }
    >
      {x && (
        <div className="lim-drawer">
          <div className={`lim-drawer__verdict lim-drawer__verdict--${x.outcome.tone}`}>
            <Outcome o={x.outcome} />
          </div>
          <section>
            <h3>The transaction</h3>
            <FieldGrid
              columns={2}
              fields={[
                ['Product', asked.product],
                ['Counterparty', counterparty],
                ['Amount', `${asked.currency} ${money(Number(asked.amount) * 1e6)}m`],
                ['Tenor', `${asked.tenor} days`],
                ['How it counts', x.counts, { wide: true }],
              ]}
            />
          </section>
          {x.tenor ? (
            <section>
              <h3>Tenor check</h3>
              <FieldGrid columns={2} fields={[['Deal tenor', `${x.tenor.days} days`], ['Maximum', `${x.tenor.max} days`], ['Measured as', x.r.tenorMeasuredAs || '—', { wide: true }]]} />
            </section>
          ) : (
            <section>
              <h3>Usage</h3>
              <div className="lim-calc">
                <span>Used before</span>
                <b>
                  {x.ccy} {money(x.before)}m
                </b>
                <span>This transaction</span>
                <b>
                  +{x.ccy} {money(x.this)}m
                  {x.converted && (
                    <small>
                      {x.converted.from} {money(x.converted.amount)}m converted at the bank mid rate
                    </small>
                  )}
                </b>
                <span>Used after</span>
                <b className="is-total">
                  {x.ccy} {money(x.after)}m
                </b>
                <span>Line</span>
                <b>
                  {x.ccy} {money(x.line)}m
                </b>
                <span>{x.available < 0 ? 'Over the line' : 'Available after'}</span>
                <b className={x.available < 0 ? 'is-over' : undefined}>
                  {x.ccy} {money(Math.abs(x.available))}m
                </b>
              </div>
              <div className="lim-drawer__bar">
                <span>{fmtPct(x.pctBefore)}</span>
                <UsageBar pct={x.pct} status={statusOf(x.pct, x.warn, x.level)} />
              </div>
            </section>
          )}
          <section>
            <h3>The limit</h3>
            <FieldGrid
              columns={2}
              fields={[
                ['Control', `${x.control} limit`],
                ['Currency', x.ccy],
                ['Warning at', fmtPct(x.warn ?? Number(x.r.warningPct))],
                ['Limit level', fmtPct(x.level ?? Number(x.r.levelPct))],
                ['Temporary excess', x.r.allowExcess ? `Up to ${fmtPct(Number(x.r.maxExcessPct))}, with approval` : 'Not allowed'],
                ['Expires', formatDay(x.r.expiryDate)],
              ]}
            />
          </section>
        </div>
      )}
    </Drawer>
  );
}

/* =====================================================================================================
 * Day End
 * ===================================================================================================== */
// the last run stays while the app is open, so coming back to the page still shows it
let lastRun = null;
const STEP_MS = 650;

export function DayEndPage() {
  const limits = useLimits();
  const [form, setForm] = useState(DAY_END_DEFAULTS);
  const [run, setRunState] = useState(lastRun);
  const [popup, setPopup] = useState(false);
  // the run being played out step by step; it becomes the Last run result when its last step is done
  const [active, setActive] = useState(null);
  const [stepAt, setStepAt] = useState(0);
  const running = Boolean(active) && stepAt < active.steps.length;
  useEffect(() => {
    if (!active) return undefined;
    if (stepAt >= active.steps.length) {
      lastRun = active;
      setRunState(active);
      return undefined;
    }
    const t = setTimeout(() => setStepAt((n) => n + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [active, stepAt]);
  const setRun = (next) => {
    setActive(next);
    setStepAt(0);
    setPopup(true);
  };
  const today = todayIso();
  const watch = useMemo(() => dayEndWatch(limits, today), [limits, today]);
  const numeric = (v) => v.replace(/[^\d.-]/g, '');
  return (
    <div className="acc-page country-page limit-page lim-tool">
      <PageHeader title="Day End" />
      <Callout tone="info" title="A limit can be passed without a new deal">
        At each business-date roll the service revalues usage, resets daily measures, expires limits, warns about reviews, ends temporary excesses and releases stale reservations. Usage in another currency is converted at the closing rate and market-value measures follow prices, so a limit can go over its line overnight: the service then raises a “Breach (passive)” alert. Move the rate or the market below and run the day end to see it.
      </Callout>
      <Panel className="lim-bar">
        <form
          className="lim-bar__form lim-bar__form--day"
          onSubmit={(e) => {
            e.preventDefault();
            setRun({ ...dayEnd(form, limits, today), days: Number(form.days), at: Date.now() });
          }}
        >
          <TextField label="USD/NGN rate at the close" info={DAY_END_INFO.rate} inputMode="decimal" value={form.rate} onChange={(e) => setForm((f) => ({ ...f, rate: numeric(e.target.value) }))} />
          <TextField label="Market value move, trading books %" info={DAY_END_INFO.mvMove} inputMode="decimal" value={form.mvMove} onChange={(e) => setForm((f) => ({ ...f, mvMove: numeric(e.target.value) }))} />
          <SelectField label="Advance the business date by" info={DAY_END_INFO.days} value={form.days} options={ADVANCE_OPTIONS} onChange={(e) => setForm((f) => ({ ...f, days: e.target.value }))} />
          <Button type="submit" block={false} className="lim-bar__go" disabled={running}>
            {running ? <Loader2 size={14} className="acr-spin" /> : <Play size={14} />}
            {running ? 'Running…' : 'Run day end'}
          </Button>
        </form>
      </Panel>

      <Panel title="What will be checked" count={watch.length}>
        <DataTable
          pageSize={15}
          rows={watch}
          rowKey="id"
          columns={[
            { key: 'limit', header: 'Limit', wrap: true, render: (w) => <b>{w.r.name}</b> },
            { key: 'expires', header: 'Expires', render: (w) => (
              <span>
                {formatDay(w.expires)} <small className={`lim-muted${w.expiresIn <= Number(form.days) ? ' is-hot' : ''}`}>in {w.expiresIn} d</small>
              </span>
            ) },
            { key: 'review', header: 'Review', render: (w) => formatDay(w.review) },
            { key: 'excess', header: 'Excess until', render: (w) => (w.excessUntil ? formatDay(w.excessUntil) : '—') },
            { key: 'usage', header: 'Usage', render: (w) => <UsageBar pct={w.pct} status={statusOf(w.pct, Number(w.r.warningPct) || 80, Number(w.r.levelPct) || 100)} /> },
          ]}
        />
      </Panel>
      {run && (
        <Panel title="Last run result" count={run.rows.filter((x) => x.events.length).length} description={`For ${formatDay(run.date)} · ${runMeta(run)}`}>
          <DayEndBody run={run} />
        </Panel>
      )}
      {active && popup && <DayEndModal run={active} stepAt={stepAt} onClose={() => setPopup(false)} />}
    </div>
  );
}

// the steps the run took and what happens to each limit (shared by the pop-up and Last run result)
function DayEndBody({ run, steps = true }) {
  const changed = run.rows.filter((x) => x.events.length);
  return (
    <>
      {steps && <div className="lim-steps">
        {run.steps.map((s) => (
          <div key={s.key} className={`lim-step${s.value ? ' is-on' : ''}${s.key === 'alerts' && s.value ? ' is-alert' : ''}`}>
            <b>{s.value}</b>
            <small>{s.label}</small>
          </div>
        ))}
      </div>}
      <DataTable
        pageSize={10}
        rows={changed}
        rowKey="id"
        empty={<EmptyState icon={SearchX} title="Nothing changes at this roll" description="Move the rate, the market or the date and run it again." />}
        columns={[
          { key: 'limit', header: 'Limit', wrap: true, render: (x) => <b>{x.r.name}</b> },
          { key: 'before', header: 'Usage before', render: (x) => <UsageBar pct={x.pctBefore} status={statusOf(x.pctBefore, Number(x.r.warningPct) || 80, Number(x.r.levelPct) || 100)} /> },
          { key: 'after', header: 'Usage after', render: (x) => <UsageBar pct={x.pct} status={statusOf(x.pct, Number(x.r.warningPct) || 80, Number(x.r.levelPct) || 100)} /> },
          { key: 'used', header: 'Used (m)', align: 'right', render: (x) => <span>{money(x.after)} <small className="lim-muted">{x.ccy}</small></span> },
          {
            key: 'events',
            header: 'What happens',
            wrap: true,
            render: (x) => (
              <span className="lim-events">
                {x.events.map((e) => (
                  <span key={e.label} className="lim-event">
                    <Pill tone={e.tone}>{e.label}</Pill>
                    <small>{e.text}</small>
                  </span>
                ))}
              </span>
            ),
          },
        ]}
      />
    </>
  );
}

const runMeta = (run) => `USD/NGN ${Number(run.rate).toLocaleString('en-US')} · market ${run.mv > 0 ? '+' : ''}${run.mv}% · rolled ${run.days} day${run.days === 1 ? '' : 's'} · run ${formatDateTime(new Date(run.at).toISOString())}`;

// Run day end: the result as a pop-up
// what each step reports once done
const STEP_NOTE = {
  revalued: (n) => (n ? `${n} limit${n === 1 ? '' : 's'} revalued` : 'No change'),
  reset: (n) => (n ? `${n} measure${n === 1 ? '' : 's'} back to zero` : 'None to reset'),
  expired: (n) => (n ? `${n} limit${n === 1 ? '' : 's'} expired` : 'None expire'),
  reviews: (n) => (n ? `${n} review${n === 1 ? '' : 's'} due` : 'None due'),
  excess: (n) => (n ? `${n} excess${n === 1 ? '' : 'es'} ended` : 'None end'),
  reservations: (n) => (n ? `${n} released` : 'None stale'),
  alerts: (n) => (n ? `${n} alert${n === 1 ? '' : 's'} raised` : 'No alerts'),
};
const STEP_NOW = {
  revalued: 'Revaluing usage at the closing rate and prices',
  reset: 'Resetting daily measures',
  expired: 'Checking expiry dates',
  reviews: 'Checking review dates',
  excess: 'Ending temporary excesses',
  reservations: 'Releasing stale reservations',
  alerts: 'Raising alerts',
};
const WARN_STEPS = ['expired', 'alerts'];

// Run day end: the pop-up plays the run step by step (bar and steps), then shows the result under it
function DayEndModal({ run, stepAt, onClose }) {
  const total = run.steps.length;
  const done = stepAt >= total;
  const pct = Math.round((Math.min(stepAt, total) / total) * 100);
  const stages = run.steps.map((s, i) => {
    if (i < stepAt) return { label: s.label, state: s.value && WARN_STEPS.includes(s.key) ? 'warn' : 'done', note: STEP_NOTE[s.key](s.value) };
    if (i === stepAt) return { label: s.label, state: 'now', note: STEP_NOW[s.key] };
    return { label: s.label, state: 'todo', note: 'Waiting' };
  });
  return (
    <Modal
      open
      size="xl"
      icon={done ? CheckCircle2 : Loader2}
      title={done ? `Day end result for ${formatDay(run.date)}` : `Running day end for ${formatDay(run.date)}…`}
      description={runMeta(run)}
      onClose={onClose}
      actions={
        <Button block={false} variant={done ? undefined : 'neutral'} onClick={onClose}>
          {done ? 'Close' : 'Run in background'}
        </Button>
      }
    >
      <div className="lim-modal">
        <RunProgress pct={pct} stages={stages} columns={4} />
        {done && (
          <div className="lim-modal__result">
            <DayEndBody run={run} steps={false} />
          </div>
        )}
      </div>
    </Modal>
  );
}
