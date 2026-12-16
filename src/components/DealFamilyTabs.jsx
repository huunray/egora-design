import { Fragment, useId, useState } from 'react';
import { ChevronDown, Eye, Info, Plus, Search, Wand2, X } from 'lucide-react';
import FormSection from './FormSection.jsx';
import { WideColumns } from './FormLayout.jsx';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import TextAreaField from './TextAreaField.jsx';
import LookupField from './LookupField.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import Checkbox from './Checkbox.jsx';
import { Documents, ExternalDocs } from './DealSections.jsx';
import { InstrumentModal, ViewMessageModal } from './DealFamilyDialogs.jsx';
import { AMEND_REASONS, BANK_HOLDINGS, DEBT_DOCUMENTS, DEBT_INSTRUMENTS, MESSAGE_CHANGE_REASONS, SECURITIES, familyOf, findSecurity, instrumentLabel } from '../config/dealFamilies.js';
import { fieldsOf, isShown, labelOf, optionsOf } from '../config/dealFamilyFields.js';
import { cashflowTemplate, chargesPayable, collateralMode, collateralRows, dayText, familyCashflows, familyCharges, familyFigures, familyMessages, fmt, holdingsOf, keyTerms, num } from '../data/dealMath.js';
import { dealChanges } from '../data/deals.js';
import { findEntity } from '../data/legalEntities.js';
import './DealFamilyTabs.css';
import { Select } from './Dropdown.jsx';
import { Link } from 'react-router-dom';
import { cftPath, templateByCode } from '../data/cashflowTemplates.js';

// the deal's cash flow template, opening it in Configuration › Cash Flow
function TemplateLink({ code }) {
  const t = templateByCode(code);
  return t ? (
    <Link to={cftPath(t.id)} className="code-link" title={`Open ${t.name} in Cash Flow Templates`}>
      {code}
    </Link>
  ) : (
    code
  );
}

/*
 * The tabs of the deal screen for the four deal families (Money Market, Repo, FX, Debt Instruments).
 * ctx: { values, fig, extra: { ref, dealStatus, dealer }, set(key, value), patch(obj), errorFor(key), readOnly(key),
 *        productId, touch(key), tables (false when the tables are view only), original (amend: the approved values) }
 */

const toneOf = (s) => ({ Projected: 'blue', Settled: 'green', Covered: 'green', 'Not covered': 'red', New: 'blue', Changed: 'amber', Removed: 'red', Unchanged: 'slate', Eligible: 'green', Ineligible: 'red', Pending: 'amber', Profit: 'green', Loss: 'red', Waived: 'slate' })[s] ?? 'slate';
export const Chip = ({ children, tone }) => <span className={`pill pill--${tone ?? toneOf(children)} fam-chip`}>{children}</span>;

/* ---------- one field ---------- */

function MoneyInput({ id, value, ccy, readOnly, error, onChange, onBlur, dp = 2 }) {
  return (
    <div className="deal-amount deal-amount--calc">
      <input className="field__input" readOnly aria-label="Currency" value={ccy ?? ''} tabIndex={-1} />
      <input
        id={id}
        className="field__input num"
        inputMode="decimal"
        readOnly={readOnly}
        aria-invalid={error ? true : undefined}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          const n = num(value);
          if (n != null) onChange(fmt(n, dp));
          onBlur?.();
        }}
      />
    </div>
  );
}

function Wrap({ label, req, error, htmlFor, children, full }) {
  return (
    <div className={`field${error ? ' field--error' : ''}${full ? ' form-section__full' : ''}`}>
      <label className="field__label" htmlFor={htmlFor}>
        {label}
        {req && <span className="field__req">*</span>}
      </label>
      {children}
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

export function FamField({ def, ctx }) {
  const id = useId();
  const [info, setInfo] = useState(false);
  const { values: v, fig: f, extra: x, set, errorFor, productId } = ctx;
  const label = labelOf(def, v, f);
  const error = errorFor(def.key);
  const ro = ctx.readOnly(def.key);
  const touch = () => ctx.touch?.(def.key);
  switch (def.type) {
    case 'ro': {
      const val = def.get(v, f, x) ?? '';
      if (def.pill && val) return <Wrap label={label} req={def.req}><span className="field__input fam-ro fam-ro--box"><Chip tone={val === 'New' ? 'amber' : undefined}>{val}</Chip></span></Wrap>;
      return <TextField label={label} required={def.req} readOnly value={val} className={`field__input${def.num ? ' num' : ''}`} />;
    }
    case 'pl': {
      const pl = f.pl;
      const kind = pl == null ? '' : pl > 0 ? 'Profit' : pl < 0 ? 'Loss' : 'Nil';
      return (
        <Wrap label={label}>
          <span className="fam-ro fam-pl">
            {kind && <Chip>{kind}</Chip>}
            <b className={`num ${pl < 0 ? 'is-loss' : 'is-gain'}`}>{pl == null ? '' : `${pl > 0 ? '+' : ''}${fmt(pl)}`}</b>
          </span>
        </Wrap>
      );
    }
    case 'counterparty':
      return <LookupField label={label} required={def.req} lookup="counterparty" value={v.counterparty} disabled={ro} error={error} placeholder="Select Counterparty" onChange={(val) => (ctx.onCounterparty ? ctx.onCounterparty(val) : set('counterparty', val), touch())} />;
    case 'select':
      return <SelectField label={label} required={def.req} options={optionsOf(def, v, f, productId)} value={v[def.key] ?? ''} disabled={ro} error={error} placeholder={`Select ${label.replace(/ \(.*\)$/, '')}`} onChange={(e) => set(def.key, e.target.value)} onBlur={touch} />;
    case 'date':
      return <TextField label={label} required={def.req} type="date" value={v[def.key] ?? ''} readOnly={ro} error={error} onChange={(e) => set(def.key, e.target.value)} onBlur={touch} />;
    case 'time':
      return <TextField label={label} required={def.req} type="time" value={v[def.key] ?? ''} readOnly={ro} error={error} onChange={(e) => set(def.key, e.target.value)} onBlur={touch} />;
    case 'textarea':
      return (
        <div className="form-section__full">
          <TextAreaField label={label} required={def.req} rows={2} value={v[def.key] ?? ''} readOnly={ro} error={error} onChange={(e) => set(def.key, e.target.value)} onBlur={touch} />
        </div>
      );
    case 'money':
      return (
        <Wrap label={label} req={def.req} error={error} htmlFor={id}>
          <MoneyInput id={id} value={v[def.key]} ccy={def.ccy?.(v, f)} readOnly={ro} error={error} onChange={(val) => set(def.key, val)} onBlur={touch} />
        </Wrap>
      );
    case 'rate': {
      const dp = typeof def.dp === 'function' ? def.dp(v, f) : (def.dp ?? 4);
      return <TextField label={label} required={def.req} inputMode="decimal" className="field__input num" value={v[def.key] ?? ''} readOnly={ro} error={error} onChange={(e) => set(def.key, e.target.value)} onBlur={() => (num(v[def.key]) != null && set(def.key, fmt(num(v[def.key]), dp)), touch())} />;
    }
    case 'check':
      return (
        <Wrap label={label}>
          <span className="fam-ro">
            <Checkbox label="Same amount on both legs" checked={v[def.key] !== false} disabled={ro} onChange={(e) => set(def.key, e.target.checked)} />
          </span>
        </Wrap>
      );
    case 'radio':
      return (
        <Wrap label={label} req={def.req} error={error}>
          <SegmentedControl size="sm" label={label} disabled={ro} value={v[def.key]} onChange={(val) => set(def.key, val)} options={optionsOf(def, v, f, productId)} />
        </Wrap>
      );
    case 'quote': {
      const bill = f.instrument?.kind === 'bill';
      return (
        <Wrap label={label} req={def.req} error={error} htmlFor={id} full>
          <div className="fam-quote">
            <SegmentedControl
              size="sm"
              label="Quote by"
              disabled={ro}
              value={v.quoteBy}
              onChange={(val) => ctx.patch({ quoteBy: val, quote: val === 'yield' ? fmt(f.yld ?? num(v.quote), 6) : bill ? fmt(f.discountRate ?? num(v.quote), 6) : fmt(f.clean ?? num(v.quote), 6) })}
              options={[
                { value: bill ? 'discount' : 'price', label: bill ? 'Discount rate' : 'Clean price' },
                { value: 'yield', label: 'Yield' },
              ]}
            />
            <input id={id} className="field__input num" inputMode="decimal" readOnly={ro} value={v.quote ?? ''} aria-invalid={error ? true : undefined} onChange={(e) => set('quote', e.target.value)} onBlur={() => (num(v.quote) != null && set('quote', fmt(num(v.quote), 6)), touch())} />
          </div>
        </Wrap>
      );
    }
    case 'instrument': {
      const list = DEBT_INSTRUMENTS[productId] ?? [];
      return (
        <Wrap label={label} req={def.req} error={error} htmlFor={id} full>
          <div className="fam-instrument">
            <div className="field__control">
              <Select id={id} className="field__input field__select" value={v.instrument ?? ''} disabled={ro} onChange={(e) => ctx.onInstrument(e.target.value)}>
                {list.map((i) => (
                  <option key={i.id} value={i.id}>
                    {instrumentLabel(i)}
                  </option>
                ))}
              </Select>
              <ChevronDown className="field__chevron" size={16} />
            </div>
            <button type="button" className="fam-icon-btn" aria-label="Instrument details" title="Instrument details" onClick={() => setInfo(true)}>
              <Info size={15} />
            </button>
          </div>
          <InstrumentModal open={info} instrument={f.instrument} settlementDate={v.settlementDate} onClose={() => setInfo(false)} />
        </Wrap>
      );
    }
    case 'fxValueDate':
      if (v.tenor === 'Broken') return <TextField label={label} required type="date" value={v.valueDate ?? ''} readOnly={ro} error={error} onChange={(e) => set('valueDate', e.target.value)} onBlur={touch} />;
      return <TextField label={label} required readOnly value={dayText(f.valueDate)} />;
    default:
      return <TextField label={label} required={def.req} value={v[def.key] ?? ''} readOnly={ro} error={error} onChange={(e) => set(def.key, e.target.value)} onBlur={touch} />;
  }
}

/* ---------- small table ---------- */

export function Table({ columns, rows, empty = 'Nothing to show.', rowClass, foot }) {
  return (
    <div className="form-section__full">
      <div className="table-wrap fam-table">
        <table className="table table--compact">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`align-${c.align ?? 'left'}`} style={c.width ? { width: c.width } : undefined}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((r, i) => (
                <tr key={r.id ?? i} className={rowClass?.(r)}>
                  {columns.map((c) => (
                    <td key={c.key} className={`align-${c.align ?? 'left'}`}>
                      {c.render(r, i)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="deal-table-empty">
                  {empty}
                </td>
              </tr>
            )}
          </tbody>
          {foot}
        </table>
      </div>
    </div>
  );
}
const Amount = ({ n, dp = 2 }) => <span className="num">{n == null ? '—' : fmt(n, dp)}</span>;

/* ---------- blocks ---------- */

function KeyStrip({ ctx }) {
  const items = keyTerms(ctx.values, ctx.productId, ctx.extra.ref).filter(Boolean);
  return (
    <div className="fam-strip form-section__full" aria-label="Key deal terms">
      {items.map((t, i) => (i === 0 ? <b key={t}>{t}</b> : <span key={t}>{t}</span>))}
    </div>
  );
}

function ChargesBlock({ ctx }) {
  const { values: v, fig: f, productId } = ctx;
  const rows = familyCharges(v, f, productId);
  const ro = !ctx.tables;
  const toggle = (code, on) => ctx.set('waived', { ...(v.waived ?? {}), [code]: on });
  return (
    <>
      <Table
        rows={rows.map((r) => ({ ...r, id: r.code }))}
        empty="None set on the product."
        columns={[
          { key: 'code', header: 'Code', render: (r) => <b className="fam-code">{r.code}</b> },
          { key: 'type', header: 'Type', render: (r) => r.type },
          { key: 'basis', header: 'Basis', render: (r) => r.basis },
          { key: 'amount', header: 'Amount', align: 'right', render: (r) => (r.atCoupon ? <span className="muted">at coupon</span> : r.waived ? (<span className="num"><s className="muted">{fmt(r.amount)}</s> 0.00</span>) : <Amount n={r.amount} />) },
          { key: 'ccy', header: 'Ccy', render: (r) => r.ccy },
          {
            key: 'waive',
            header: 'Waive',
            render: (r) => (r.tax ? <span className="muted fam-small">Not waivable</span> : <input type="checkbox" className="fam-check" aria-label={`Waive ${r.code}`} checked={r.waived} disabled={ro} onChange={(e) => toggle(r.code, e.target.checked)} />),
          },
        ]}
      />
      <div className="fam-line form-section__full">
        <span>Charges Payable</span>
        <b>{chargesPayable(rows)}</b>
      </div>
    </>
  );
}

// the schedule, and in Amend mode the proposed version compared with the approved one
function CashflowBlock({ ctx }) {
  const { values: v, fig: f, productId, original } = ctx;
  const fam = familyOf(productId);
  const rows = familyCashflows(v, f, productId);
  const debt = fam === 'debt';
  const compare = Boolean(original);
  let shown = rows;
  if (compare) {
    const old = familyCashflows(original, familyFigures(original, productId), productId);
    const byId = Object.fromEntries(old.map((r) => [r.id, r]));
    shown = rows.map((r) => {
      const o = byId[r.id];
      if (!o) return { ...r, change: 'New' };
      const changed = o.amount !== r.amount || o.direction !== r.direction || o.date !== r.date || o.ssi !== r.ssi;
      return { ...r, change: changed ? 'Changed' : 'Unchanged', old: changed ? o : null };
    });
    old.filter((o) => !rows.some((r) => r.id === o.id)).forEach((o) => shown.push({ ...o, change: 'Removed' }));
  }
  // long coupon lists: the first three, a summary row, the last two
  if (debt && shown.length > 9) {
    const coupons = shown.filter((r) => /^c\d+$/.test(r.id));
    const keep = [...coupons.slice(0, 3), ...coupons.slice(-2)];
    const hidden = coupons.slice(3, -2);
    const at = shown.indexOf(coupons[3]);
    shown = shown.filter((r) => !/^c\d+$/.test(r.id) || keep.includes(r));
    if (hidden.length) shown.splice(at, 0, { id: 'more', more: true, label: `Coupons ${4} to ${coupons.length - 2}, every ${(f.instrument?.couponDates ?? []).map((d) => d.split('-').reverse().join('/')).join(' and ')}` });
  }
  const cols = [
    { key: 'date', header: 'Value Date', render: (r) => (r.more ? '…' : /^\d/.test(r.date ?? '') ? dayText(r.date) : r.date) },
    ...(fam === 'fx' ? [{ key: 'leg', header: 'Leg', render: (r) => (r.more ? '' : r.label) }] : [{ key: 'label', header: 'Flow', render: (r) => (r.more ? <span className="muted">{r.label}</span> : r.label) }]),
    { key: 'dir', header: 'Direction', render: (r) => (r.more ? '' : r.old && r.old.direction !== r.direction ? (<><s className="muted">{r.old.direction}</s> {r.direction}</>) : r.direction) },
    { key: 'ccy', header: 'Ccy', render: (r) => (r.more ? '' : r.ccy) },
    ...(debt
      ? [
          { key: 'gross', header: 'Gross', align: 'right', render: (r) => (r.more ? '' : <Amount n={r.gross} />) },
          { key: 'wht', header: 'WHT', align: 'right', render: (r) => (r.more ? '' : r.wht == null ? '—' : <Amount n={r.wht} />) },
          { key: 'net', header: 'Net', align: 'right', render: (r) => (r.more ? '' : <Amount n={r.net} />) },
        ]
      : [{ key: 'amount', header: fam === 'repo' ? 'Amount / Nominal' : 'Amount', align: 'right', render: (r) => (r.more ? '' : (<span className="num">{r.old && r.old.amount !== r.amount && <s className="muted">{fmt(r.old.amount)} </s>}{r.nominal ? `Nominal ${fmt(r.amount, 0)}` : fmt(r.amount)}{r.note ? ` ${r.note}` : ''}</span>)) }]),
    { key: 'ssi', header: fam === 'repo' ? 'SSI / Account' : 'SSI', render: (r) => (r.more ? '' : r.ssi || '—') },
    { key: 'status', header: 'Status', render: (r) => (r.more ? '' : <Chip>{r.status}</Chip>) },
    ...(compare ? [{ key: 'change', header: 'Change', render: (r) => (r.more ? '' : <Chip>{r.change}</Chip>) }] : []),
  ];
  const sum = (pred) => shown.filter((r) => !r.more && pred(r));
  const net = (list) => list.reduce((n, r) => n + (/^Bank receives$/.test(r.direction) ? r.amount : /^Bank pays$/.test(r.direction) ? -r.amount : 0), 0);
  const facts = [];
  if (fam === 'mm') {
    const s = net(sum((r) => r.date === v.startDate && !/Tax/.test(r.direction)));
    const e = net(sum((r) => r.date === (f.maturityDate || 'On call') && !/Tax/.test(r.direction))) - (v.direction === 'Placement' ? (f.wht ?? 0) : -(f.wht ?? 0));
    facts.push(['Net Cash at Start', `Bank ${s < 0 ? 'pays' : 'receives'} ${fmt(Math.abs(s))}`], ['Net Cash at Maturity', /^Roll/.test(v.maturityInstruction ?? '') ? `${fmt(0)} (rolled)` : `Bank ${e < 0 ? 'pays' : 'receives'} ${fmt(Math.abs(e))}`]);
  }
  if (debt) {
    if (f.instrument?.kind === 'bond' && !f.sell) {
      const cps = rows.filter((r) => /^c\d+$/.test(r.id));
      facts.push(['Total Coupons (net)', cps.length ? `${f.ccy} ${fmt(cps.reduce((n, r) => n + r.net, 0))} (${cps.length} × ${fmt(cps[0].net)})` : '—']);
    } else if (!f.sell) facts.push(['Discount Earned (gross)', `${f.ccy} ${fmt(f.discount)}`]);
  }
  facts.push(['Version', compare ? 'V2 (draft) compared with V1' : 'V1 (on approval)'], ['Cash Flow Template', <TemplateLink code={cashflowTemplate(productId, v)} />]);
  return (
    <>
      <Table rows={shown} columns={cols} empty="No cash flows yet." rowClass={(r) => (r.change === 'Removed' ? 'fam-removed' : undefined)} />
      <div className="fam-facts form-section__full">
        {facts.map(([k, val]) => (
          <span key={k}>
            <small>{k}</small>
            <b>{val}</b>
          </span>
        ))}
      </div>
    </>
  );
}

function Coverage({ cov, error }) {
  if (!cov) return null;
  return (
    <div className={`fam-coverage form-section__full${error ? ' is-error' : ''}`}>
      <span>
        Required cover <b className="num">{fmt(cov.required)}</b>
      </span>
      <span>
        Pledged after haircut <b className="num">{fmt(cov.pledged)}</b>
      </span>
      <span>
        {cov.diff >= 0 ? 'Excess' : 'Shortfall'} <b className="num">{fmt(Math.abs(cov.diff ?? 0))}</b>
      </span>
      <Chip>{cov.covered ? 'Covered' : 'Not covered'}</Chip>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

function CollateralBlock({ ctx }) {
  const { values: v, fig: f, productId } = ctx;
  const [q, setQ] = useState('');
  const mode = collateralMode(v);
  const rows = collateralRows(v);
  const ro = !ctx.tables;
  const put = (list) => ctx.set('collateral', list);
  const patchRow = (k, p) => put((v.collateral ?? []).map((r, i) => (i === k ? { ...r, ...p } : r)));
  const remove = (k) => put((v.collateral ?? []).filter((_, i) => i !== k));
  const fam = familyOf(productId);
  const required = fam === 'repo' ? 'cash amount' : 'from Deal Terms';
  const err = ctx.errorFor('collateral');
  const rowErr = (k) => ctx.errorFor(`coll:${k}`);
  const facts = (
    <div className="fam-facts form-section__full">
      <span>
        <small>Selection Source</small>
        <b>{mode === 'record' ? (fam === 'repo' ? 'Counterparty delivers (record only)' : 'Counterparty pledges (record only)') : fam === 'repo' ? 'Bank inventory (own holdings)' : 'Bank pledges own holdings'}</b>
      </span>
      <span>
        <small>Required Cover</small>
        <b>
          {fmt(f.requiredCover)} ({required})
        </b>
      </span>
    </div>
  );

  if (mode === 'record') {
    return (
      <>
        {facts}
        {!ro && (
          <div className="form-section__full deal-rec-actions">
            <button type="button" className="rows-add" onClick={() => put([...(v.collateral ?? []), { security: '', nominal: '' }])}>
              <Plus size={13} />
              {fam === 'repo' ? 'Add Security' : 'Add Row'}
            </button>
          </div>
        )}
        <Table
          rows={rows}
          empty="No collateral recorded."
          columns={[
            {
              key: 'sec',
              header: 'ISIN / Security',
              width: 170,
              render: (r, k) =>
                ro ? (
                  r.security
                ) : (
                  <div className="field__control fam-cell">
                    <Select className="field__input field__select" aria-label="Security" value={r.security} onChange={(e) => patchRow(k, { security: e.target.value })}>
                      <option value="">Choose…</option>
                      {SECURITIES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.id}
                        </option>
                      ))}
                    </Select>
                    <ChevronDown className="field__chevron" size={14} />
                  </div>
                ),
            },
            { key: 'desc', header: 'Description', render: (r, k) => (<>{r.sec?.description ?? '—'}{rowErr(k) && <p className="field__error">{rowErr(k)}</p>}</>) },
            { key: 'nominal', header: 'Nominal', align: 'right', width: 160, render: (r, k) => (ro ? <Amount n={r.nominalN} dp={0} /> : <input className="field__input num fam-cell" aria-label="Nominal" inputMode="decimal" value={r.nominal} onChange={(e) => patchRow(k, { nominal: e.target.value })} onBlur={() => num(r.nominal) != null && patchRow(k, { nominal: fmt(num(r.nominal), 0) })} />) },
            { key: 'price', header: 'Price', align: 'right', render: (r) => <Amount n={r.price} /> },
            { key: 'mv', header: 'Market Value', align: 'right', render: (r) => <Amount n={r.mv} /> },
            { key: 'hc', header: 'Haircut', align: 'right', render: (r) => (r.haircut == null ? '—' : `${fmt(r.haircut)}%`) },
            { key: 'after', header: 'Value after Haircut', align: 'right', render: (r) => <Amount n={r.after} /> },
            { key: 'elig', header: 'Eligibility', render: (r) => (r.sec ? <Chip>{r.eligible ? 'Eligible' : 'Ineligible'}</Chip> : '—') },
            { key: 'x', header: <span className="sr-only">Remove</span>, align: 'right', render: (r, k) => !ro && (<button type="button" className="kv__remove" aria-label="Remove" title="Remove" onClick={() => remove(k)}><X size={14} /></button>) },
          ]}
        />
        <Coverage cov={f.coverage} error={err} />
        {fam === 'mm' && <TextField label="Custodian / Lien Ref" value={v.lienRef ?? ''} readOnly={ctx.readOnly('lienRef')} onChange={(e) => ctx.set('lienRef', e.target.value)} />}
      </>
    );
  }

  // the bank delivers from its own unencumbered holdings
  const needle = q.trim().toLowerCase();
  const holdings = BANK_HOLDINGS.map((h) => ({ ...h, sec: findSecurity(h.id) })).filter((h) => h.sec?.eligible && (!needle || `${h.id} ${h.sec.type}`.toLowerCase().includes(needle)));
  const add = (id) => {
    if ((v.collateral ?? []).some((r) => r.security === id)) return;
    const short = Math.max(0, -(f.coverage?.diff ?? -f.requiredCover));
    const s = findSecurity(id);
    const need = short > 0 ? Math.ceil(short / ((s.price / 100) * (1 - s.haircut / 100)) / 1e6) * 1e6 : 0;
    put([...(v.collateral ?? []), { security: id, nominal: fmt(Math.min(need || 1e8, BANK_HOLDINGS.find((h) => h.id === id).free), 0) }]);
  };
  const autoAllocate = () => {
    const s = findSecurity(holdings[0]?.id);
    if (!s) return;
    const need = Math.ceil(f.requiredCover / ((s.price / 100) * (1 - s.haircut / 100)) / 1e6) * 1e6;
    put([{ security: s.id, nominal: fmt(Math.min(need, holdings[0].free), 0) }]);
  };
  return (
    <>
      {facts}
      {!ro && (
        <div className="form-section__full fam-searchrow">
          <label className="fam-search">
            <Search size={14} />
            <input data-no-autofill placeholder="ISIN or security code" aria-label="Search holdings" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          {fam === 'mm' && (
            <button type="button" className="kv__add" onClick={autoAllocate}>
              <Wand2 size={14} />
              Auto-allocate
            </button>
          )}
        </div>
      )}
      <h4 className="fam-subtitle form-section__full">Bank&rsquo;s Unencumbered Holdings (eligible only)</h4>
      <Table
        rows={holdings}
        columns={[
          { key: 'id', header: 'Security', render: (h) => h.id },
          { key: 'type', header: 'Type', render: (h) => h.sec.type },
          { key: 'mat', header: 'Maturity', render: (h) => dayText(h.sec.maturity) },
          { key: 'price', header: 'Dirty Price', align: 'right', render: (h) => <Amount n={h.sec.price} /> },
          { key: 'hc', header: 'Haircut', align: 'right', render: (h) => `${fmt(h.sec.haircut)}%` },
          { key: 'free', header: 'Unencumbered Nominal', align: 'right', render: (h) => <Amount n={h.free} /> },
          { key: 'add', header: <span className="sr-only">Add</span>, align: 'right', render: (h) => !ro && (<button type="button" className="kv__add" disabled={(v.collateral ?? []).some((r) => r.security === h.id)} onClick={() => add(h.id)}><Plus size={13} />Add</button>) },
        ]}
      />
      <h4 className="fam-subtitle form-section__full">{fam === 'repo' ? 'Collateral Delivered by the Bank' : 'Pledged by the Bank'}</h4>
      <Table
        rows={rows}
        empty="Nothing pledged yet. Add a holding above."
        columns={[
          { key: 'sec', header: 'Security', render: (r, k) => (<>{r.security}{rowErr(k) && <p className="field__error">{rowErr(k)}</p>}</>) },
          { key: 'nominal', header: 'Nominal', align: 'right', width: 170, render: (r, k) => (ro ? <Amount n={r.nominalN} dp={0} /> : <input className="field__input num fam-cell" aria-label="Nominal" inputMode="decimal" value={r.nominal} onChange={(e) => patchRow(k, { nominal: e.target.value })} onBlur={() => num(r.nominal) != null && patchRow(k, { nominal: fmt(num(r.nominal), 0) })} />) },
          { key: 'price', header: 'Price', align: 'right', render: (r) => <Amount n={r.price} /> },
          { key: 'mv', header: 'Market Value', align: 'right', render: (r) => <Amount n={r.mv} /> },
          { key: 'hc', header: 'Haircut', align: 'right', render: (r) => (r.haircut == null ? '—' : `${fmt(r.haircut)}%`) },
          { key: 'after', header: 'Value after Haircut', align: 'right', render: (r) => <Amount n={r.after} /> },
          { key: 'x', header: <span className="sr-only">Remove</span>, align: 'right', render: (r, k) => !ro && (<button type="button" className="kv__remove" aria-label="Remove" title="Remove" onClick={() => remove(k)}><X size={14} /></button>) },
        ]}
      />
      <Coverage cov={f.coverage} error={err} />
    </>
  );
}

function SwapBlock({ ctx }) {
  const f = ctx.fig;
  const dir = (l) => `Bank ${l.sells ? 'sells' : 'buys'} ${f.base} / ${l.sells ? 'buys' : 'sells'} ${f.quote}`;
  const signed = (n) => (n == null ? '—' : `${n > 0 ? '+' : ''}${fmt(n)}`);
  return (
    <>
      <h4 className="fam-subtitle form-section__full">Legs</h4>
      <Table
        rows={f.legs.map((l) => ({ ...l, id: l.leg }))}
        empty="Enter the near rate and swap points."
        columns={[
          { key: 'leg', header: 'Leg', render: (l) => l.leg },
          { key: 'date', header: 'Value Date', render: (l) => dayText(l.date) },
          { key: 'dir', header: 'Bank Direction', render: dir },
          { key: 'base', header: `${f.base} Amount`, align: 'right', render: (l) => <Amount n={l.base} /> },
          { key: 'rate', header: 'Rate', align: 'right', render: (l) => <Amount n={l.rate} dp={4} /> },
          { key: 'quote', header: `${f.quote} Amount`, align: 'right', render: (l) => <Amount n={l.quote} /> },
        ]}
      />
      <h4 className="fam-subtitle form-section__full">Net by Currency</h4>
      <Table
        rows={f.legs.length ? [{ id: 'b', ccy: f.base, near: f.legs[0].sells ? -f.legs[0].base : f.legs[0].base, far: f.legs[1].sells ? -f.legs[1].base : f.legs[1].base, net: f.net.base }, { id: 'q', ccy: f.quote, near: f.legs[0].sells ? f.legs[0].quote : -f.legs[0].quote, far: f.legs[1].sells ? f.legs[1].quote : -f.legs[1].quote, net: f.net.quote }] : []}
        columns={[
          { key: 'ccy', header: 'Ccy', render: (r) => r.ccy },
          { key: 'near', header: 'Near', align: 'right', render: (r) => <span className="num">{signed(r.near)}</span> },
          { key: 'far', header: 'Far', align: 'right', render: (r) => <span className="num">{signed(r.far)}</span> },
          { key: 'net', header: 'Net', align: 'right', render: (r) => <b className="num">{signed(r.net)}</b> },
        ]}
      />
    </>
  );
}

function HoldingBlock({ ctx }) {
  const f = ctx.fig;
  const lots = holdingsOf(f.instrument?.id);
  const relieve = Math.min(f.nominal ?? 0, f.held ?? 0);
  return (
    <>
      <div className="fam-facts form-section__full">
        <span>
          <small>Cost Method (book)</small>
          <b>Weighted average cost ({ctx.values.tradingBook})</b>
        </span>
      </div>
      <Table
        rows={lots.map((l) => ({ ...l, id: l.lot }))}
        empty="The bank holds none of this instrument."
        columns={[
          { key: 'lot', header: 'Tranche', render: (l) => l.lot },
          { key: 'deal', header: 'Deal', render: (l) => l.deal },
          { key: 'nom', header: f.instrument?.kind === 'bill' ? 'Face Value Held' : 'Nominal Held', align: 'right', render: (l) => <Amount n={l.nominal} /> },
          { key: 'cost', header: `Amortised Cost at ${dayText(ctx.values.settlementDate)}`, align: 'right', render: (l) => <Amount n={l.amortisedCost} /> },
          { key: 'rel', header: 'Relieve', align: 'right', render: (l) => <Amount n={f.held ? (l.nominal / f.held) * relieve : 0} /> },
        ]}
      />
      <div className="fam-tiles form-section__full">
        <span>
          <small>Cost relieved</small>
          <b className="num">{fmt(f.costRelieved)}</b>
        </span>
        <span>
          <small>of which OCI recycled</small>
          <b className={`num ${f.ociRecycled < 0 ? 'is-loss' : 'is-gain'}`}>
            {f.ociRecycled > 0 ? '+' : ''}
            {fmt(f.ociRecycled)}
          </b>
        </span>
      </div>
    </>
  );
}

function MessagesBlock({ ctx }) {
  const { values: v, fig: f, productId } = ctx;
  const [view, setView] = useState(null);
  const rows = familyMessages(v, f, productId);
  const ro = !ctx.tables;
  const setSend = (m, on) => {
    ctx.set('msgSend', { ...(v.msgSend ?? {}), [m.id]: on });
    if (on === m.config) ctx.set('msgReason', { ...(v.msgReason ?? {}), [m.id]: '' });
  };
  return (
    <>
      <Table
        rows={rows}
        columns={[
          { key: 'n', header: '#', render: (m, i) => i + 1 },
          { key: 'event', header: 'Event', render: (m) => m.event },
          { key: 'msg', header: 'Message', render: (m) => m.message },
          { key: 'ch', header: 'Channel', render: (m) => <Chip tone={m.channel === 'SWIFT' ? 'blue' : 'slate'}>{m.channel}</Chip> },
          { key: 'to', header: 'Recipient', render: (m) => <span className="fam-small">{m.recipient}</span> },
          { key: 'gen', header: 'Generated', render: (m) => m.generated },
          {
            key: 'send',
            header: 'Send',
            render: (m) => (
              <span className="fam-send">
                <input type="checkbox" className="fam-check" aria-label={`Send ${m.message}`} checked={m.send} disabled={ro} onChange={(e) => setSend(m, e.target.checked)} />
                {m.changed && <Chip tone="amber">Changed</Chip>}
              </span>
            ),
          },
          {
            key: 'reason',
            header: 'Reason',
            width: 210,
            render: (m) =>
              !m.changed ? (
                '—'
              ) : ro ? (
                m.reason || '—'
              ) : (
                <div className={`fam-reason${ctx.errorFor(`msg:${m.id}`) ? ' field--error' : ''}`}>
                  <div className="field__control fam-cell">
                    <Select className="field__input field__select" aria-label="Reason" value={m.reason} onChange={(e) => ctx.set('msgReason', { ...(v.msgReason ?? {}), [m.id]: e.target.value })}>
                      <option value="">Choose a reason…</option>
                      {MESSAGE_CHANGE_REASONS.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </Select>
                    <ChevronDown className="field__chevron" size={14} />
                  </div>
                  {ctx.errorFor(`msg:${m.id}`) && <p className="field__error">{ctx.errorFor(`msg:${m.id}`)}</p>}
                </div>
              ),
          },
          {
            key: 'view',
            header: <span className="sr-only">View</span>,
            align: 'right',
            render: (m) => (
              <button type="button" className="kv__add" onClick={() => setView(m)}>
                <Eye size={13} />
                View
              </button>
            ),
          },
        ]}
      />
      <ViewMessageModal open={Boolean(view)} message={view} index={view ? rows.findIndex((r) => r.id === view.id) + 1 : 0} total={rows.length} ctx={ctx} onClose={() => setView(null)} />
    </>
  );
}

/* ---------- Amend: version comparison, reason and comment ---------- */

function AmendBlock({ ctx }) {
  const changes = dealChanges(ctx.original, ctx.values, ctx.productId);
  return (
    <FormSection id="deal-amend" title="Version 1 (approved) → Version 2 (this amendment)" stacked fold={false}>
      <Table
        rows={changes.map((c, i) => ({ ...c, id: i }))}
        empty="Nothing changed yet. Only the product's amendable fields are open."
        columns={[
          { key: 'field', header: 'Field', render: (c) => c.field },
          { key: 'from', header: 'Version 1', render: (c) => c.from },
          { key: 'to', header: 'Version 2', render: (c) => c.to },
        ]}
      />
      <SelectField label="Reason" required options={AMEND_REASONS} value={ctx.values.amendReason ?? ''} placeholder="Select Reason" error={ctx.errorFor('amendReason')} onChange={(e) => ctx.set('amendReason', e.target.value)} />
      <TextField label="Comment" maxLength={250} value={ctx.values.amendComment ?? ''} onChange={(e) => ctx.set('amendComment', e.target.value)} />
    </FormSection>
  );
}

/* ---------- one tab ---------- */

const weight = (d) => (d.type === 'textarea' ? 2 : 1);

export function FamilyTab({ tab, ctx, wide, first }) {
  const { values: v, fig: f, productId } = ctx;
  const fam = familyOf(productId);
  const defs = fieldsOf(productId).filter((d) => d.tab === tab && isShown(d, v, f));
  const before = defs.filter((d) => !d.after);
  const after = defs.filter((d) => d.after);
  const groups = (list) => [...new Set(list.map((d) => d.group))].map((g) => ({ title: g, fields: list.filter((d) => d.group === g) }));
  const fieldsView = (list, key) => {
    if (!list.length) return null;
    if (wide) {
      const total = list.reduce((n, d) => n + weight(d), 0);
      let run = 0;
      const left = [];
      const right = [];
      list.forEach((d) => {
        (run < total / 2 ? left : right).push(d);
        run += weight(d);
      });
      const col = (l, k) => (
        <FormSection key={k} fold={false}>
          {l.map((d) => (
            <FamField key={d.key} def={d} ctx={ctx} />
          ))}
        </FormSection>
      );
      return <WideColumns key={key} left={col(left, 'l')} right={col(right, 'r')} />;
    }
    return groups(list).map((g) => (
      <FormSection key={`${key}${g.title}`} id={`deal-${tab}-${g.title}`} title={g.title}>
        {g.fields.map((d) => (
          <FamField key={d.key} def={d} ctx={ctx} />
        ))}
      </FormSection>
    ));
  };
  const block = (id, title, node) => (
    <FormSection key={id} id={`deal-${id}`} title={title} stacked fold={false}>
      {node}
    </FormSection>
  );
  const blocks = [];
  if (tab === 'settlement') blocks.push(block('charges', 'Charges and Tax', <ChargesBlock ctx={ctx} />));
  if (tab === 'cashflow') blocks.push(block('cashflow', ctx.original ? 'Proposed Cash Flow Schedule' : 'Cash Flow Schedule', <CashflowBlock ctx={ctx} />));
  if (tab === 'collateral') blocks.push(block('collateral', collateralMode(v) === 'record' ? (fam === 'repo' ? 'Collateral Received' : 'Collateral Received') : 'Collateral', <CollateralBlock ctx={ctx} />));
  if (tab === 'swap') blocks.push(<Fragment key="swap">{block('swaplegs', 'Legs and Net by Currency', <SwapBlock ctx={ctx} />)}</Fragment>);
  if (tab === 'messages') blocks.push(block('messages', 'Messages for this Deal', <MessagesBlock ctx={ctx} />));
  if (tab === 'terms' && fam === 'debt' && v.direction === 'Sell') blocks.push(block('holding', 'Holding to Relieve (Sell only)', <HoldingBlock ctx={ctx} />));
  if (tab === 'documents') {
    blocks.push(block('external', 'External Document', <ExternalDocs ctx={ctx} />));
    blocks.push(block('documents', 'Documents', <Documents ctx={ctx} docs={DEBT_DOCUMENTS} />));
  }
  return (
    <>
      {!first && <KeyStrip ctx={ctx} />}
      {ctx.original && <AmendBlock ctx={ctx} />}
      {fieldsView(before, 'a')}
      {blocks}
      {fieldsView(after, 'b')}
    </>
  );
}

/* ---------- read-only: the deal's Summary tab (view page) ---------- */

// The deal view's Summary: the terms cards (settlement and the cash flow schedule have their own tabs);
// Deal Notes leave the grid and `note` shows inside the first card instead.
export function FamilySummary({ deal, DetailSection, note }) {
  const v = deal.values;
  const productId = deal.productId;
  const fig = familyFigures(v, productId);
  const STATUS_VIEW = { Submitted: 'Pending Approval', Pending: 'Pending Approval', Rejected: 'Returned', Activated: 'Live', Matured: 'Matured', Liquidated: 'Closed', Inactive: 'Cancelled' };
  const x = { ref: deal.ref, dealStatus: STATUS_VIEW[deal.status] ?? deal.status, dealer: deal.createdBy };
  const fam = familyOf(productId);
  const text = (d) => {
    if (d.type === 'ro') return d.get(v, fig, x) || '—';
    if (d.type === 'counterparty') return v.counterparty ? `${findEntityName(v.counterparty)}` : '—';
    if (d.type === 'date') return v[d.key] ? dayText(v[d.key]) : '—';
    if (d.type === 'instrument') return instrumentLabel(fig.instrument) || '—';
    if (d.type === 'quote') return `${v.quoteBy === 'yield' ? 'Yield' : fig.instrument?.kind === 'bill' ? 'Discount rate' : 'Clean price'} ${v.quote}`;
    if (d.type === 'pl') return fig.pl == null ? '—' : fmt(fig.pl);
    if (d.type === 'check') return v[d.key] === false ? 'No' : 'Yes';
    if (d.type === 'fxValueDate') return dayText(fig.valueDate) || '—';
    if (d.type === 'select') return optionsOf(d, v, fig, productId).find((o) => o.value === v[d.key])?.label ?? (v[d.key] || '—');
    if (d.type === 'money') return v[d.key] ? `${d.ccy?.(v, fig) ?? ''} ${v[d.key]}` : '—';
    return v[d.key] || '—';
  };
  const defs = fieldsOf(productId).filter((d) => isShown(d, v, fig) && !['dealReference'].includes(d.key) && !(note && d.key === 'dealNotes'));
  const tabs = fam === 'debt' ? ['terms', 'implied'] : fam === 'fx' && v.dealType === 'FX swap' ? ['terms', 'swap'] : ['terms'];
  const sections = tabs
    .flatMap((t) => [...new Set(defs.filter((d) => d.tab === t).map((d) => d.group))].map((g) => ({ id: `${t}-${g}`, title: g, fields: defs.filter((d) => d.tab === t && d.group === g) })))
    .filter((s) => s.fields.length);
  const coll = collateralRows(v);
  return (
    <div className="deal-summary">
      {sections.map((s, i) => (
        <DetailSection key={s.id} first={i === 0} defaultOpen={i === 0} title={s.title} fields={s.fields.map((d) => [labelOf(d, v, fig), text(d), d.type === 'textarea' ? { wide: true } : undefined])}>
          {i === 0 ? note : null}
        </DetailSection>
      ))}
      {coll.length > 0 && <DetailSection title="Collateral" fields={[...coll.map((r) => [r.security, `Nominal ${fmt(r.nominalN, 0)} · after haircut ${fmt(r.after)}`]), ['Coverage', fig.coverage?.covered ? 'Covered' : 'Not covered']]} />}
    </div>
  );
}
const findEntityName = (id) => {
  const e = findEntity(id);
  return e ? `${e.shortName}: ${e.fullName}` : id;
};
