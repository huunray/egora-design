import { useState } from 'react';
import { AlertTriangle, ArrowRight, Building2, CalendarClock, Check, Clock, FileCog, Flag, Gauge, Hash, Landmark, Layers, Mail, Plus, Route, ShieldCheck, Split, Users } from 'lucide-react';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import LookupField from '../components/LookupField.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import { LOOKUPS } from '../data/lookups.jsx';
import { todayIso } from '../utils/format.js';
import {
  ALL, ANY, APPROVER_ROLES, CALENDARS, CASH_SEC, CONTACTS, CURRENCIES, GATEWAYS, GROUP_BY, GROUP_FIXED,
  LIMIT_PERIODS, LIMIT_TYPES, MESSAGE_STANDARDS, MESSAGE_TYPES, NETTING_AGREEMENTS, NETTING_TYPES, PARTIES, PAY_REC, PROCESSING_ORGS, PRODUCTS,
  RELEASE_MODES, SETTLE_ACCOUNTS, SETTLEMENT_BASE, SSI_ROLES, STATIC_FILTERS, TEMPLATES, TIME_ZONES, TRIGGERS,
  agentName, agentsStore, cutoffsStore, ddmmyyyy, findAgent, fourEyeStore,
  limitsStore, messageCode, messageConfigsStore, methodCodes, money, nettingRulesStore, partiesFor, partyName, productsText, settleAccount,
  ssiDescription, ssiOverlaps, ssiRouteSteps, ssiStatus, ssiUsage, ssisStore, useCutoffs, useFourEye, useLimits, useMessageConfigs, useMethods,
  useNettingRules, useSsis, validateCutoff, validateFourEye, validateLimit, validateMessageConfig, validateNettingRule, validateSsi,
} from '../data/settlement.js';

/*
 * Configuration › Settlement: each section described once — its table, its form (New and the view's in-place Edit)
 * and its view. The shared pages live in components/SetShared.jsx.
 */

// "…" pickers for the SSI (Section 4.3: lookup button)
Object.assign(LOOKUPS, {
  setParty: {
    title: 'Select Beneficiary',
    searchPlaceholder: 'Search code or name…',
    items: () => PARTIES,
    get: (code) => PARTIES.find((p) => p.code === code),
    id: (p) => p.code,
    label: (p) => (p ? p.code : ''),
    searchText: (p) => `${p.code} ${p.name}`,
    columns: [
      { key: 'code', header: 'Code', render: (p) => <b>{p.code}</b> },
      { key: 'name', header: 'Name' },
      { key: 'roles', header: 'Roles', render: (p) => p.roles.join(', ') },
    ],
  },
  setAgent: {
    title: 'Select Agent',
    note: 'Only Active legal entities with the role AGENT are listed (AGT-09, AGT-10).',
    searchPlaceholder: 'Search short or full name…',
    items: () => agentsStore.getAll().filter((a) => a.status === 'Active' || a.pending?.type === 'edit'),
    get: (code) => findAgent(code),
    id: (a) => a.code,
    label: (a) => (a ? a.name : ''),
    searchText: (a) => `${a.code} ${a.name} ${a.bic}`,
    columns: [
      { key: 'code', header: 'Code', render: (a) => <b>{a.code}</b> },
      { key: 'name', header: 'Agent' },
      { key: 'type', header: 'Type' },
      { key: 'bic', header: 'BIC' },
    ],
  },
});

const opts = (list, wildcard) => [...(wildcard ? [{ value: wildcard, label: wildcard }] : []), ...list];
const full = (node) => <div className="form-section__full">{node}</div>;
const nextDay = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const ref = (v) => <b className="ref">{v}</b>;
const yes = (v) => (v ? 'Yes' : 'No');
const ccyOptions = (wild) => opts(CURRENCIES, wild);

/* ======================= SSI (Section 5) ======================= */

// Once an agent is picked its profile shows (BIC, country, clearing code, IBAN); only the account is entered
function AgentProfile({ code }) {
  const a = code && code !== 'NONE' ? findAgent(code) : null;
  if (!a) return null;
  return (
    <dl className="set-agent">
      {[['BIC', a.bic], ['Type', a.type], ['Country', a.country], ['Clearing code', a.clearingCode], ['IBAN', a.iban], ['Msg Generation', a.msgGeneration ? 'On' : 'Off']].map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RoutePreview({ values }) {
  const steps = ssiRouteSteps(values);
  return (
    <div className="set-route" aria-label="Settlement route">
      {steps.map((s, i) => (
        <span key={s.k} className="set-route__step">
          {i > 0 && <ArrowRight size={14} className="set-route__arrow" />}
          <span className={`set-route__node${i === 0 ? ' is-org' : i === steps.length - 1 ? ' is-end' : ''}`}>
            <small>{s.k}</small>
            <b>{s.v}</b>
          </span>
        </span>
      ))}
    </div>
  );
}

// one stop on the route (start, end or a hop), drawn on a vertical line
function RouteStop({ mark, label, value, end = false }) {
  return (
    <li className={`set-hop set-hop--stop${end ? ' is-end' : ''}`}>
      <span className="set-hop__dot">{mark}</span>
      <div className="set-hop__stop">
        <small>{label}</small>
        <b>{value}</b>
      </div>
    </li>
  );
}

// an agent or intermediary on the route: who it is, the beneficiary's account there, and its details once picked
function RouteHop({ n, title, k, form, set, err, required = false, onRemove }) {
  const panel = form[k];
  const orgBeneficiary = form.role === 'ProcessingOrg';
  const setPanel = (patch) => set((f) => ({ [k]: { ...f[k], ...patch } }));
  const picked = panel.agent && panel.agent !== 'NONE';
  return (
    <li className="set-hop">
      <span className="set-hop__dot is-hop">{n}</span>
      <div className="set-hop__card">
        <div className="set-hop__head">
          <b>{title}</b>
          {picked && <span>{agentName(panel.agent)}</span>}
          {onRemove && (
            <button type="button" className="mw-link set-clear" onClick={onRemove}>
              Remove
            </button>
          )}
        </div>
        <div className="set-grid">
          <LookupField
            label="Legal Entity"
            required={required}
            lookup="setAgent"
            value={panel.agent === 'NONE' ? '' : panel.agent}
            placeholder={required ? 'Select agent, or NONE' : 'Select intermediary'}
            onChange={(v) => setPanel({ agent: v || (required ? 'NONE' : '') })}
            error={err(k)}
          />
          <TextField label="Account" maxLength={34} value={panel.account} onChange={(e) => setPanel({ account: e.target.value })} error={k === 'agent' ? err('agentAccount') : undefined} placeholder="Beneficiary’s account here" />
          <TextField label="Name" value={partyName(form.beneficiary)} readOnly />
          <SelectField label="Contact" value={panel.contact} placeholder="Select contact" options={CONTACTS} onChange={(e) => setPanel({ contact: e.target.value })} />
          <SelectField
            label="GL Account"
            disabled={!orgBeneficiary}
            value={panel.glAccount}
            placeholder={orgBeneficiary ? 'Select a Settle account' : ''}
            options={SETTLE_ACCOUNTS.map((x) => ({ value: x.id, label: x.id }))}
            onChange={(e) => setPanel({ glAccount: e.target.value })}
          />
          <div className="set-grid__check">
            <Checkbox label="Msg" checked={panel.msg} disabled={form.payRec === 'RECEIVE'} onChange={(e) => setPanel({ msg: e.target.checked })} />
          </div>
          {picked && (
            <div className="form-section__full">
              <AgentProfile code={panel.agent} />
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

const CLEAR_HOP = { agent: '', account: '', contact: '', glAccount: '', msg: false };

// The route, read top to bottom: Processing Org → Agent → (intermediaries, added when needed) → Beneficiary,
// or Processing Org → the beneficiary's direct account
function SsiRouteFields({ form, set, err }) {
  const [extra, setExtra] = useState(form.intermediary2?.agent ? 2 : form.intermediary?.agent ? 1 : 0);
  const orgBeneficiary = form.role === 'ProcessingOrg';
  const directLocked = orgBeneficiary || form.processingOrg === ALL;
  const org = ssiRouteSteps(form)[0].v;
  const acc = settleAccount(form.dda);
  const setDirect = (on) => {
    if (on) setExtra(0);
    set((f) =>
      on
        ? { direct: true, agent: { ...f.agent, ...CLEAR_HOP }, intermediary: { ...f.intermediary, ...CLEAR_HOP }, intermediary2: { ...f.intermediary2, ...CLEAR_HOP } }
        : { direct: false, dda: '', agent: { ...f.agent, agent: 'NONE', msg: true } }
    );
  };
  const removeLast = () => {
    const k = extra === 2 ? 'intermediary2' : 'intermediary';
    set((f) => ({ [k]: { ...f[k], ...CLEAR_HOP } }));
    setExtra(extra - 1);
  };
  return (
    <div className="form-section__full set-routebox">
      <div className="set-route-mode">
        <span className="field__label">Settles</span>
        <SegmentedControl
          label="How it settles"
          size="sm"
          options={[
            { value: 'agent', label: 'Through agents' },
            { value: 'direct', label: 'Direct to an account' },
          ]}
          value={form.direct ? 'direct' : 'agent'}
          disabled={directLocked && !form.direct}
          onChange={(v) => setDirect(v === 'direct')}
        />
      </div>
      {err('direct') && <p className="field__error">{err('direct')}</p>}
      <ol className="set-hops" aria-label="Settlement route">
        <RouteStop mark={<Building2 size={13} />} label="Processing Org" value={org || '—'} />
        {form.direct ? (
          <li className="set-hop">
            <span className="set-hop__dot is-hop">
              <Landmark size={13} />
            </span>
            <div className="set-hop__card">
              <div className="set-hop__head">
                <b>Direct account</b>
                {form.dda && <span>{form.dda}</span>}
              </div>
              <div className="set-grid">
                <SelectField label="DDA" required value={form.dda} placeholder="Select the direct account" options={SETTLE_ACCOUNTS.filter((x) => x.type === 'Settle - Customer').map((x) => ({ value: x.id, label: x.id }))} onChange={(e) => set({ dda: e.target.value })} error={err('dda')} />
                <TextField label="Account Type" value={acc?.type ?? ''} readOnly />
                <TextField label="Account Currency" value={acc?.currency ?? ''} readOnly />
              </div>
            </div>
          </li>
        ) : (
          <>
            <RouteHop n={1} title="Agent" k="agent" required form={form} set={set} err={err} />
            {extra >= 1 && <RouteHop n={2} title="Intermediary" k="intermediary" form={form} set={set} err={err} onRemove={extra === 1 ? removeLast : undefined} />}
            {extra >= 2 && <RouteHop n={3} title="Intermediary 2" k="intermediary2" form={form} set={set} err={err} onRemove={removeLast} />}
            {extra < 2 && (
              <li className="set-hop set-hop--add">
                <span className="set-hop__dot is-add">
                  <Plus size={13} />
                </span>
                <button type="button" className="set-hop__add" onClick={() => setExtra(extra + 1)}>
                  {extra ? 'Add a second intermediary' : 'Add an intermediary'}
                </button>
              </li>
            )}
          </>
        )}
        <RouteStop mark={<Flag size={13} />} label="Beneficiary" value={partyName(form.beneficiary) || 'Pick the beneficiary above'} end />
      </ol>
    </div>
  );
}

function ProductPicker({ value, onChange, error }) {
  const flip = (p) => {
    if (p === ALL) return onChange([ALL]);
    const rest = value.filter((x) => x !== ALL);
    onChange(rest.includes(p) ? rest.filter((x) => x !== p) : [...rest, p]);
  };
  return (
    <div className="form-section__full set-products">
      <p className="field__label">
        Products <span className="field__req">*</span>
      </p>
      <div className="acc-ev-chips" role="group" aria-label="Products">
        {[ALL, ...PRODUCTS].map((p) => {
          const on = value.includes(p);
          return (
            <button key={p} type="button" aria-pressed={on} className={`acc-ev-chip${on ? ' is-on' : ''}`} onClick={() => flip(p)}>
              {on && <Check size={12} strokeWidth={3} />}
              {p}
            </button>
          );
        })}
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

// Method: the Active settlement methods of Domain Data (settlementMethod)
function MethodField({ form, set, err }) {
  const methods = useMethods();
  return (
    <SelectField
      label="Method"
      required
      value={form.method}
      placeholder="Select method"
      options={methods.filter((m) => m.status === 'Active' || m.code === form.method).map((m) => m.code)}
      onChange={(e) => set({ method: e.target.value })}
      error={err('method')}
    />
  );
}

const ssiForm = ({ form, set, err, existing }) => {
  const orgBeneficiary = form.role === 'ProcessingOrg';
  const auto = ssiDescription(form);
  return [
    {
      title: 'SSI Details',
      col: 1,
      body: (
        <>
          <TextField label="SSI Id" value={existing?.id ?? 'Assigned on first save'} readOnly />
          <SelectField label="Role" required value={form.role} placeholder="Select role" options={SSI_ROLES} onChange={(e) => set((f) => ({ role: e.target.value, beneficiary: '', ...(e.target.value === 'ProcessingOrg' ? { direct: false } : { agent: { ...f.agent, glAccount: '' }, intermediary: { ...f.intermediary, glAccount: '' }, intermediary2: { ...f.intermediary2, glAccount: '' } }) }))} error={err('role')} />
          <LookupField
            label="Beneficiary"
            required
            lookup="setParty"
            value={form.beneficiary}
            filter={(p) => !form.role || p.roles.includes(form.role)}
            placeholder={form.role ? 'Select beneficiary' : 'Choose the role first'}
            disabled={!form.role}
            onChange={(v) => set({ beneficiary: v, ...(form.role === 'ProcessingOrg' ? { processingOrg: partyName(v) } : {}) })}
            error={err('beneficiary')}
          />
          <TextField label="Name of Beneficiary" value={partyName(form.beneficiary)} readOnly />
          <SelectField label="Currency" required value={form.currency} options={ccyOptions(ANY)} onChange={(e) => set({ currency: e.target.value })} error={err('currency')} />
          <SelectField label="Pay/Rec" required value={form.payRec} options={PAY_REC} onChange={(e) => set({ payRec: e.target.value })} error={err('payRec')} />
          <SelectField label="Cash/Security" required value={form.cashSec} options={CASH_SEC} onChange={(e) => set({ cashSec: e.target.value })} error={err('cashSec')} />
          <SelectField label="Contact" value={form.contact} placeholder="Select contact" options={CONTACTS} onChange={(e) => set({ contact: e.target.value })} />
          <SelectField label="Processing Org" required disabled={orgBeneficiary} value={form.processingOrg} options={opts(PROCESSING_ORGS, ALL)} onChange={(e) => set({ processingOrg: e.target.value, ...(e.target.value === ALL ? { direct: false } : {}) })} error={err('processingOrg')} />
          <SelectField label="Trade Counterparty" required value={form.tradeCounterparty} options={opts(partiesFor('Counterparty').map((p) => ({ value: p.code, label: p.code })), ALL)} onChange={(e) => set({ tradeCounterparty: e.target.value })} error={err('tradeCounterparty')} />
        </>
      ),
    },
    {
      title: 'Products & Method',
      col: 2,
      body: (
        <>
          <ProductPicker value={form.products} onChange={(products) => set({ products })} error={err('products')} />
          <SelectField label="Static Data Filter" value={form.staticFilter} placeholder="Optional" options={[{ value: '', label: 'None' }, ...STATIC_FILTERS]} onChange={(e) => set({ staticFilter: e.target.value })} />
          <MethodField form={form} set={set} err={err} />
          {full(
            <>
              <div className="set-checks">
                <span className="set-pref">
                  <Checkbox label="Preferred" checked={form.preferred} onChange={(e) => set({ preferred: e.target.checked, priority: e.target.checked ? form.priority || '0' : '' })} />
                  {form.preferred && (
                    <label className="set-pref__priority" title="0 = highest">
                      Priority<span className="field__req">*</span>
                      <input className={`field__input${err('priority') ? ' is-error' : ''}`} type="number" min="0" max="99" value={form.priority} aria-label="Priority (0 = highest)" onChange={(e) => set({ priority: e.target.value })} />
                    </label>
                  )}
                </span>
                <Checkbox label="By Trade Date" checked={form.byTradeDate} onChange={(e) => set({ byTradeDate: e.target.checked })} />
              </div>
              {err('priority') && <p className="field__error">{err('priority')}</p>}
            </>
          )}
          <TextField label="Effective From" type="date" value={form.effectiveFrom} onChange={(e) => set({ effectiveFrom: e.target.value })} />
          <TextField label="Effective To" type="date" value={form.effectiveTo} onChange={(e) => set({ effectiveTo: e.target.value })} error={err('effectiveTo')} />
          {full(<TextField label="Comment" maxLength={255} value={form.comment} placeholder={auto || 'Filled in automatically once the SSI is complete'} onChange={(e) => set({ comment: e.target.value })} />)}
        </>
      ),
    },
    { title: 'Route', row: 2, body: <SsiRouteFields form={form} set={set} err={err} /> },
  ];
};

const ssiBlank = () => ({
  role: '', beneficiary: '', currency: 'USD', payRec: 'PAY', cashSec: 'CASH', contact: '', processingOrg: 'London Branch', products: [ALL], staticFilter: '', tradeCounterparty: ALL, method: '',
  preferred: false, priority: '', direct: false, dda: '', effectiveFrom: todayIso(), effectiveTo: '', byTradeDate: false, comment: '',
  agent: { agent: 'NONE', account: '', msg: true, contact: '', glAccount: '' },
  intermediary: { agent: '', account: '', msg: false, contact: '', glAccount: '' },
  intermediary2: { agent: '', account: '', msg: false, contact: '', glAccount: '' },
  active: true,
});
const ssiFormOf = (r) => ({ ...ssiBlank(), ...Object.fromEntries(Object.keys(ssiBlank()).map((k) => [k, r[k]])), products: [...r.products], agent: { ...r.agent }, intermediary: { ...r.intermediary }, intermediary2: { ...r.intermediary2 } });
const withComment = (v) => ({ ...v, comment: v.comment.trim() || ssiDescription(v) });

// The two prompts of 5.8: "Possible SSI Overlap" (M08) and "SSI In Use"
function SsiGuardDialog({ guard, existing, onCancel, onConfirm }) {
  const [mode, setMode] = useState('date');
  const [date, setDate] = useState(todayIso());
  const [regen, setRegen] = useState('regenerate');
  if (guard.kind === 'overlap') {
    return (
      <Modal
        open
        size="md"
        onClose={onCancel}
        icon={AlertTriangle}
        tone="warning"
        title="Possible SSI Overlap"
        description={`This preferred SSI may overlap with ${guard.overlaps.length} other SSI${guard.overlaps.length > 1 ? 's' : ''}. Both could match the same trade.`}
        actions={
          <>
            <Button variant="neutral" block={false} onClick={onCancel}>
              Back to Edit
            </Button>
            <Button block={false} onClick={() => onConfirm(true)}>
              Confirm and Save
            </Button>
          </>
        }
      >
        <table className="set-mini-table">
          <thead>
            <tr>
              <th>SSI Id</th>
              <th>Overlap</th>
              <th>Ccy</th>
              <th>Product</th>
              <th>Pri</th>
              <th>Effective</th>
            </tr>
          </thead>
          <tbody>
            {guard.overlaps.map(({ ssi, overlap }) => (
              <tr key={ssi.id}>
                <td>{ssi.id}</td>
                <td>{overlap}</td>
                <td>{ssi.currency}</td>
                <td>{productsText(ssi.products)}</td>
                <td>{ssi.priority}</td>
                <td>{`${ddmmyyyy(ssi.effectiveFrom) || '—'} - ${ddmmyyyy(ssi.effectiveTo) || 'open'}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="set-note">
          Priorities differ: {guard.priority} (this SSI) and {guard.overlaps.map((o) => `${o.ssi.priority} (${o.ssi.id})`).join(', ')}. Confirm that the priority separates them.
        </p>
      </Modal>
    );
  }
  const backdated = mode === 'date' && date < todayIso();
  return (
    <Modal
      open
      size="md"
      onClose={onCancel}
      icon={CalendarClock}
      tone="warning"
      title="SSI In Use"
      description={`${existing.id} is used by ${guard.count} transfers. Choose how to apply your change.`}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onCancel}>
            Cancel
          </Button>
          <Button block={false} disabled={mode === 'date' && !date} onClick={() => onConfirm({ mode, date, regen: backdated ? regen : null })}>
            OK
          </Button>
        </>
      }
    >
      <div className="set-choice">
        <label className="set-radio">
          <input type="radio" name="inuse" checked={mode === 'date'} onChange={() => setMode('date')} />
          <span>Apply from an effective date</span>
        </label>
        {mode === 'date' && (
          <div className="set-choice__body">
            <TextField label="Effective date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            {date && (
              <p className="set-note">
                {existing.id} stays valid until {ddmmyyyy(date)}. A new SSI starts on {ddmmyyyy(nextDay(date))}. Transfers settling up to {ddmmyyyy(date)} keep the old SSI.
              </p>
            )}
            {backdated && (
              <div className="set-choice">
                <label className="set-radio">
                  <input type="radio" name="regen" checked={regen === 'regenerate'} onChange={() => setRegen('regenerate')} />
                  <span>Regenerate the related transfers now</span>
                </label>
                <label className="set-radio">
                  <input type="radio" name="regen" checked={regen === 'list'} onChange={() => setRegen('list')} />
                  <span>List the impacted trades for later re-processing</span>
                </label>
              </div>
            )}
          </div>
        )}
        <label className="set-radio">
          <input type="radio" name="inuse" checked={mode === 'override'} onChange={() => setMode('override')} />
          <span>
            Update the existing SSI <small>Needs the SSI-OVERRIDE authority. Use only for corrections.</small>
          </span>
        </label>
      </div>
    </Modal>
  );
}

// Direct settles straight to the beneficiary's account: no agent, so the table's Method reads Direct
const methodCell = (r) => (r.direct ? 'Direct' : r.method);
const agentCell = (r) => (r.direct ? '' : r.agent.agent === 'NONE' ? 'NONE' : agentName(r.agent.agent));
const panelFields = (r, k, title) => {
  const p = r[k];
  if (!p?.agent || p.agent === 'NONE') return null;
  const a = findAgent(p.agent);
  return { title, fields: [['Legal Entity', a?.name ?? p.agent], ['Name', partyName(r.beneficiary) || '—'], ['Account', p.account || '—'], ['Msg', yes(p.msg)], ['Contact', p.contact || '—'], ['BIC', a?.bic || '—'], ...(r.role === 'ProcessingOrg' ? [['GL Account', p.glAccount || '—']] : [])] };
};

export const SSIS = {
  tab: 'ssi',
  seg: 'ssi',
  title: 'Standard Settlement Instructions',
  singular: 'SSI',
  Singular: 'SSI',
  plural: 'SSIs',
  file: 'ssis',
  icon: Split,
  store: ssisStore,
  use: useSsis,
  name: (r) => r.id,
  heroTitle: (r) => `${partyName(r.beneficiary)} · ${r.currency} ${r.payRec}`,
  tag: (r) => r.id,
  subtitle: (r) => r.comment,
  status: ssiStatus,
  mini: (r) => `${r.beneficiary} · ${r.currency} ${r.payRec} · ${r.method}`,
  searchText: (r) => `${r.id} ${r.beneficiary} ${partyName(r.beneficiary)} ${r.currency} ${r.method} ${r.role} ${r.comment}`,
  searchPlaceholder: 'Search SSI Id, beneficiary or method…',
  columns: [
    { key: 'id', header: 'SSI Id', sortable: true, render: (r) => ref(r.id) },
    { key: 'beneficiary', header: 'Beneficiary', sortable: true },
    { key: 'currency', header: 'Ccy', sortable: true },
    { key: 'payRec', header: 'Pay/Rec', sortable: true },
    { key: 'method', header: 'Method', sortable: true, sortValue: methodCell, render: methodCell },
    { key: 'products', header: 'Product', render: (r) => productsText(r.products) },
    { key: 'preferred', header: 'Pref', sortable: true, render: (r) => yes(r.preferred) },
    { key: 'priority', header: 'Pri', sortable: true, render: (r) => (r.preferred ? r.priority : '—') },
    { key: 'effectiveFrom', header: 'From', sortable: true, render: (r) => ddmmyyyy(r.effectiveFrom) || '—' },
    { key: 'effectiveTo', header: 'To', sortable: true, render: (r) => ddmmyyyy(r.effectiveTo) || '—' },
  ],
  filters: [
    { key: 'role', label: 'Role', options: SSI_ROLES, get: (r) => r.role },
    { key: 'currency', label: 'Currency', get: (r) => r.currency },
    { key: 'payRec', label: 'Pay/Rec', options: PAY_REC, get: (r) => r.payRec },
    { key: 'method', label: 'Method', get: methodCell },
    { key: 'status', label: 'Status', options: ['Active', 'Expired', 'Inactive', 'Pending approval', 'Rejected'], get: ssiStatus },
  ],
  exportCols: [
    { header: 'SSI Id', value: (r) => r.id },
    { header: 'Role', value: (r) => r.role },
    { header: 'Beneficiary', value: (r) => partyName(r.beneficiary) },
    { header: 'Currency', value: (r) => r.currency },
    { header: 'Pay/Rec', value: (r) => r.payRec },
    { header: 'Cash/Security', value: (r) => r.cashSec },
    { header: 'Processing Org', value: (r) => r.processingOrg },
    { header: 'Products', value: (r) => productsText(r.products) },
    { header: 'Method', value: methodCell },
    { header: 'Agent', value: agentCell },
    { header: 'Preferred', value: (r) => yes(r.preferred) },
    { header: 'Priority', value: (r) => r.priority },
    { header: 'Effective From', value: (r) => ddmmyyyy(r.effectiveFrom) },
    { header: 'Effective To', value: (r) => ddmmyyyy(r.effectiveTo) },
    { header: 'Comment', value: (r) => r.comment },
  ],
  blank: ssiBlank,
  formOf: ssiFormOf,
  validate: validateSsi,
  form: ssiForm,
  guards: ({ values, existing }) => {
    const overlaps = ssiOverlaps(values, existing?.id).filter((o) => !o.samePriority);
    const count = existing ? ssiUsage(existing.id) : 0;
    return [overlaps.length ? { kind: 'overlap', overlaps, priority: values.priority } : null, count ? { kind: 'inUse', count } : null];
  },
  GuardDialog: SsiGuardDialog,
  persist: ({ values, existing, choices }) => {
    const v = withComment(values);
    if (!existing) return ssisStore.submitCreate(v);
    const inUse = choices.inUse;
    if (inUse?.mode === 'date') {
      ssisStore.submitEdit(existing.id, { effectiveTo: inUse.date });
      const created = ssisStore.submitCreate({ ...v, effectiveFrom: nextDay(inUse.date) });
      const tail = inUse.regen === 'regenerate' ? ' Affected transfers will be regenerated.' : inUse.regen === 'list' ? ' Impacted trades listed for re-processing.' : '';
      return { record: created, toast: `Sent for approval. ${existing.id} ends ${ddmmyyyy(inUse.date)}; ${created.id} starts ${ddmmyyyy(nextDay(inUse.date))}.${tail}` };
    }
    ssisStore.submitEdit(existing.id, v);
    return existing;
  },
  usage: (r) => ssiUsage(r.id),
  endInstead: (r) => ssisStore.submitEdit(r.id, { effectiveTo: todayIso() }),
  noToggle: true,
  facts: (r) => [
    { label: 'Method', value: r.method, icon: Route, tone: 'purple' },
    { label: 'Preferred', value: r.preferred ? `Yes · priority ${r.priority}` : 'No', icon: Gauge, tone: 'blue' },
    { label: 'Effective', value: `${ddmmyyyy(r.effectiveFrom) || 'Beginning'} – ${ddmmyyyy(r.effectiveTo) || 'open'}`, icon: CalendarClock, tone: 'amber' },
    { label: 'Used by transfers', value: ssiUsage(r.id), icon: Hash, tone: 'green' },
  ],
  details: (r) =>
    [
      { title: 'Settlement route', body: <RoutePreview values={r} /> },
      {
        title: 'SSI Details',
        fields: [
          ['SSI Id', r.id],
          ['Role', r.role],
          ['Beneficiary', `${r.beneficiary} · ${partyName(r.beneficiary)}`],
          ['Currency', r.currency],
          ['Pay/Rec', r.payRec],
          ['Cash/Security', r.cashSec],
          ['Contact', r.contact || '—'],
          ['Processing Org', r.processingOrg],
          ['Products', productsText(r.products)],
          ['Static Data Filter', r.staticFilter || '—'],
          ['Trade Counterparty', r.tradeCounterparty],
          ['Method', r.method],
          ['Preferred', r.preferred ? `Yes · priority ${r.priority}` : 'No'],
          ['Direct', yes(r.direct)],
          ['Effective From', ddmmyyyy(r.effectiveFrom) || '—'],
          ['Effective To', ddmmyyyy(r.effectiveTo) || 'Always active'],
          ['By Trade Date', yes(r.byTradeDate)],
          ['Comment', r.comment || '—', { wide: true }],
        ],
      },
      r.direct ? { title: 'Direct', fields: [['DDA', r.dda], ['Account Type', settleAccount(r.dda)?.type ?? '—'], ['Account Currency', settleAccount(r.dda)?.currency ?? '—']] } : panelFields(r, 'agent', 'Agent'),
      !r.direct && panelFields(r, 'intermediary', 'Intermediary'),
      !r.direct && panelFields(r, 'intermediary2', 'Intermediary 2'),
    ].filter(Boolean),
};

/* ======================= Message Configuration (Section 9) ======================= */

const messageForm = ({ form, set, err }) => [
  {
    title: 'Configuration Details',
    col: 1,
    body: (
      <>
        <TextField label="Config Name" required maxLength={100} value={form.name} onChange={(e) => set({ name: e.target.value })} error={err('name')} placeholder="e.g. USD Cash Payment - SWIFT" />
        <SelectField label="Processing Org" required value={form.processingOrg} options={opts(PROCESSING_ORGS, ALL)} onChange={(e) => set({ processingOrg: e.target.value })} error={err('processingOrg')} />
        <SelectField label="Role" required value={form.role} options={opts(SSI_ROLES, ALL)} onChange={(e) => set({ role: e.target.value })} error={err('role')} />
        <SelectField label="Transfer Type" required value={form.transferType} options={['CASH', 'SECURITY', ALL]} onChange={(e) => set({ transferType: e.target.value })} error={err('transferType')} />
        <SelectField label="Pay/Rec" required value={form.payRec} options={PAY_REC} onChange={(e) => set({ payRec: e.target.value })} error={err('payRec')} />
        <SelectField label="Settlement Method" required value={form.method} placeholder="Select method" options={methodCodes()} onChange={(e) => set({ method: e.target.value })} error={err('method')} />
        <SelectField label="Currency" value={form.currency} options={ccyOptions(ANY)} onChange={(e) => set({ currency: e.target.value })} />
      </>
    ),
  },
  {
    title: 'Message',
    col: 2,
    body: (
      <>
        <SelectField label="Message Standard" required value={form.standard} options={MESSAGE_STANDARDS} onChange={(e) => set({ standard: e.target.value, messageType: '' })} error={err('standard')} />
        <SelectField label="Message Type" required value={form.messageType} placeholder="Select message" options={MESSAGE_TYPES[form.standard] ?? []} onChange={(e) => set({ messageType: e.target.value })} error={err('messageType')} />
        <SelectField label="Gateway" required value={form.gateway} options={GATEWAYS} onChange={(e) => set({ gateway: e.target.value })} error={err('gateway')} />
        <SelectField label="Trigger" required value={form.trigger} options={TRIGGERS} onChange={(e) => set({ trigger: e.target.value })} error={err('trigger')} />
        <SelectField label="Release Mode" required value={form.releaseMode} options={RELEASE_MODES} onChange={(e) => set({ releaseMode: e.target.value })} error={err('releaseMode')} />
        <SelectField label="Template" value={form.template} placeholder="Optional" options={[{ value: '', label: 'None' }, ...TEMPLATES]} onChange={(e) => set({ template: e.target.value })} />
        <div className="set-grid__check">
          <Checkbox label="Cover message" checked={form.cover} onChange={(e) => set({ cover: e.target.checked })} />
        </div>
      </>
    ),
  },
];

export const MESSAGES = {
  tab: 'messages',
  seg: 'messages',
  title: 'Message Configurations',
  singular: 'message configuration',
  Singular: 'Message Configuration',
  plural: 'message configurations',
  file: 'message-configurations',
  icon: Mail,
  store: messageConfigsStore,
  use: useMessageConfigs,
  usedFor: 'messages',
  name: (r) => r.name,
  subtitle: (r) => `${r.role} · ${r.transferType} ${r.payRec} · ${r.method} · ${r.currency || ANY}`,
  mini: (r) => `${messageCode(r.messageType)} · ${r.gateway}`,
  searchText: (r) => `${r.name} ${r.messageType} ${r.method} ${r.currency} ${r.gateway}`,
  searchPlaceholder: 'Search name, message or method…',
  columns: [
    { key: 'name', header: 'Config Name', sortable: true, render: (r) => <b>{r.name}</b> },
    { key: 'role', header: 'Role', sortable: true },
    { key: 'transferType', header: 'Type', sortable: true },
    { key: 'payRec', header: 'Pay/Rec', sortable: true },
    { key: 'method', header: 'Method', sortable: true },
    { key: 'currency', header: 'Ccy', sortable: true, render: (r) => r.currency || ANY },
    { key: 'standard', header: 'Standard', sortable: true },
    { key: 'messageType', header: 'Message', sortable: true, render: (r) => messageCode(r.messageType) },
    { key: 'releaseMode', header: 'Release', sortable: true },
  ],
  filters: [
    { key: 'standard', label: 'Standard', options: MESSAGE_STANDARDS, get: (r) => r.standard },
    { key: 'payRec', label: 'Pay/Rec', options: PAY_REC, get: (r) => r.payRec },
    { key: 'method', label: 'Method', get: (r) => r.method },
  ],
  exportCols: [
    { header: 'Config Name', value: (r) => r.name },
    { header: 'Processing Org', value: (r) => r.processingOrg },
    { header: 'Role', value: (r) => r.role },
    { header: 'Transfer Type', value: (r) => r.transferType },
    { header: 'Pay/Rec', value: (r) => r.payRec },
    { header: 'Method', value: (r) => r.method },
    { header: 'Currency', value: (r) => r.currency || ANY },
    { header: 'Standard', value: (r) => r.standard },
    { header: 'Message Type', value: (r) => r.messageType },
    { header: 'Gateway', value: (r) => r.gateway },
    { header: 'Trigger', value: (r) => r.trigger },
    { header: 'Release Mode', value: (r) => r.releaseMode },
  ],
  blank: () => ({ name: '', processingOrg: 'London Branch', role: 'Agent', transferType: 'CASH', payRec: 'PAY', method: '', currency: ANY, standard: 'ISO 20022', messageType: '', gateway: 'SWIFT Alliance', trigger: 'On release', releaseMode: 'Auto', template: '', cover: false, active: true }),
  formOf: (r) => ({ name: r.name, processingOrg: r.processingOrg, role: r.role, transferType: r.transferType, payRec: r.payRec, method: r.method, currency: r.currency, standard: r.standard, messageType: r.messageType, gateway: r.gateway, trigger: r.trigger, releaseMode: r.releaseMode, template: r.template, cover: r.cover, active: r.active }),
  validate: validateMessageConfig,
  form: messageForm,
  facts: (r) => [
    { label: 'Message', value: messageCode(r.messageType), icon: Mail, tone: 'purple' },
    { label: 'Gateway', value: r.gateway, icon: Route, tone: 'blue' },
    { label: 'Trigger', value: r.trigger, icon: Clock, tone: 'amber' },
    { label: 'Release Mode', value: r.releaseMode, icon: ShieldCheck, tone: 'green' },
  ],
  details: (r) => [
    {
      title: 'Configuration Details',
      fields: [
        ['Config Name', r.name],
        ['Processing Org', r.processingOrg],
        ['Role', r.role],
        ['Transfer Type', r.transferType],
        ['Pay/Rec', r.payRec],
        ['Settlement Method', r.method],
        ['Currency', r.currency || ANY],
        ['Message Standard', r.standard],
        ['Message Type', r.messageType],
        ['Gateway', r.gateway],
        ['Trigger', r.trigger],
        ['Release Mode', r.releaseMode],
        ['Template', r.template || '—'],
        ['Cover message', yes(r.cover)],
      ],
    },
  ],
};

/* ======================= Netting Rules (Section 10) ======================= */

const nettingForm = ({ form, set, err }) => [
  {
    title: 'Rule Details',
    col: 1,
    body: (
      <>
        <TextField label="Rule Name" required maxLength={100} value={form.name} onChange={(e) => set({ name: e.target.value })} error={err('name')} placeholder="e.g. USD Bond Cash - Barclays" />
        <SelectField label="Processing Org" required value={form.processingOrg} options={PROCESSING_ORGS} onChange={(e) => set({ processingOrg: e.target.value })} error={err('processingOrg')} />
        <SelectField label="Netting Type" required value={form.type} options={NETTING_TYPES} onChange={(e) => set({ type: e.target.value })} error={err('type')} />
        <SelectField label="Counterparty" value={form.counterparty || ALL} options={opts(partiesFor('Counterparty').map((p) => ({ value: p.code, label: p.code })), ALL)} onChange={(e) => set({ counterparty: e.target.value === ALL ? '' : e.target.value })} />
        <SelectField label="Product" value={form.product || ALL} options={opts(PRODUCTS, ALL)} onChange={(e) => set({ product: e.target.value === ALL ? '' : e.target.value })} />
        <SelectField label="Currency" value={form.currency || ANY} options={ccyOptions(ANY)} onChange={(e) => set({ currency: e.target.value === ANY ? '' : e.target.value })} />
        <SelectField label="Transfer Type" required value={form.transferType} options={['CASH', 'SECURITY']} onChange={(e) => set({ transferType: e.target.value })} error={err('transferType')} />
      </>
    ),
  },
  {
    title: 'Run & Agreement',
    col: 2,
    body: (
      <>
        <TextField label="Minimum Transfers" required type="number" min="2" value={form.minTransfers} onChange={(e) => set({ minTransfers: e.target.value })} error={err('minTransfers')} />
        <TextField label="Netting Run Time" required type="time" value={form.runTime} onChange={(e) => set({ runTime: e.target.value })} error={err('runTime')} />
        <SelectField label="Netting Agreement" required value={form.agreement} placeholder="Select agreement" options={NETTING_AGREEMENTS} onChange={(e) => set({ agreement: e.target.value })} error={err('agreement')} />
        <TextField label="Agreement Date" required type="date" value={form.agreementDate} onChange={(e) => set({ agreementDate: e.target.value })} error={err('agreementDate')} />
        <SelectField label="Status" required value={form.active ? 'Active' : 'Inactive'} options={['Active', 'Inactive']} onChange={(e) => set({ active: e.target.value === 'Active' })} />
        <TextField label="Effective From" type="date" value={form.effectiveFrom} onChange={(e) => set({ effectiveFrom: e.target.value })} />
        <TextField label="Effective To" type="date" value={form.effectiveTo} onChange={(e) => set({ effectiveTo: e.target.value })} error={err('effectiveTo')} />
        {full(
          <>
            <p className="field__label">
              Group transfers by <span className="field__req">*</span>
            </p>
            <div className="set-checks">
              {GROUP_BY.map((g) => (
                <Checkbox
                  key={g}
                  label={GROUP_FIXED.includes(g) ? `${g} (fixed)` : g}
                  checked={form.groupBy.includes(g)}
                  disabled={GROUP_FIXED.includes(g)}
                  onChange={(e) => set({ groupBy: e.target.checked ? [...form.groupBy, g] : form.groupBy.filter((x) => x !== g) })}
                />
              ))}
            </div>
          </>
        )}
      </>
    ),
  },
];

// The worked example of 10.2: four gross transfers become one net transfer
function NettingPreview({ rule }) {
  const ccy = rule.currency || 'USD';
  const rows = [
    ['TRF-100231', 'TRD-55012', 'PAY', 5000000],
    ['TRF-100233', 'TRD-55014', 'RECEIVE', 3500000],
    ['TRF-100234', 'TRD-55015', 'PAY', 2000000],
    ['TRF-100235', 'TRD-55016', 'RECEIVE', 1200000],
  ];
  const net = rows.reduce((s, r) => s + (r[2] === 'PAY' ? r[3] : -r[3]), 0);
  const gross = rows.reduce((s, r) => s + r[3], 0);
  return (
    <>
      <table className="set-mini-table">
        <thead>
          <tr>
            <th>Transfer</th>
            <th>Trade</th>
            <th>Pay/Rec</th>
            <th className="num">Amount ({ccy})</th>
            <th>State</th>
            <th>Net set</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              <td>{r[0]}</td>
              <td>{r[1]}</td>
              <td>{r[2]}</td>
              <td className="num">{money(r[3])}</td>
              <td>VERIFIED</td>
              <td>NET-100057</td>
            </tr>
          ))}
          <tr className="is-total">
            <td>NET-100057</td>
            <td>4 gross transfers</td>
            <td>{net >= 0 ? 'PAY' : 'RECEIVE'}</td>
            <td className="num">{money(Math.abs(net))}</td>
            <td>PENDING_VERIFICATION</td>
            <td>Net transfer</td>
          </tr>
        </tbody>
      </table>
      <p className="set-note">
        Gross: 4 transfers, {money(gross)} moved. Net: 1 transfer, {money(Math.abs(net))} moved. Saving: 75% fewer transfers, {Math.round((1 - Math.abs(net) / gross) * 100)}% less value.
      </p>
    </>
  );
}

export const NETTING = {
  tab: 'netting',
  seg: 'netting',
  title: 'Netting Rules',
  singular: 'netting rule',
  Singular: 'Netting Rule',
  plural: 'netting rules',
  file: 'netting-rules',
  icon: Layers,
  store: nettingRulesStore,
  use: useNettingRules,
  usedFor: 'netting runs',
  name: (r) => r.name,
  subtitle: (r) => `${r.type} · ${r.counterparty || 'ALL'} · ${r.product || 'ALL'} · ${r.currency || 'ANY'}`,
  mini: (r) => `${r.type} · ${r.transferType} · ${r.runTime}`,
  searchText: (r) => `${r.name} ${r.type} ${r.counterparty} ${r.product} ${r.currency} ${r.agreement}`,
  searchPlaceholder: 'Search rule, counterparty or agreement…',
  columns: [
    { key: 'name', header: 'Rule Name', sortable: true, render: (r) => <b>{r.name}</b> },
    { key: 'type', header: 'Netting Type', sortable: true },
    { key: 'counterparty', header: 'Counterparty', sortable: true, render: (r) => r.counterparty || 'ALL' },
    { key: 'product', header: 'Product', sortable: true, render: (r) => r.product || 'ALL' },
    { key: 'currency', header: 'Ccy', sortable: true, render: (r) => r.currency || 'ANY' },
    { key: 'transferType', header: 'Transfer Type', sortable: true },
    { key: 'runTime', header: 'Run Time', sortable: true },
    { key: 'agreement', header: 'Agreement', sortable: true },
  ],
  filters: [
    { key: 'type', label: 'Netting Type', options: NETTING_TYPES, get: (r) => r.type },
    { key: 'transferType', label: 'Transfer Type', options: ['CASH', 'SECURITY'], get: (r) => r.transferType },
  ],
  exportCols: [
    { header: 'Rule Name', value: (r) => r.name },
    { header: 'Processing Org', value: (r) => r.processingOrg },
    { header: 'Netting Type', value: (r) => r.type },
    { header: 'Counterparty', value: (r) => r.counterparty || 'ALL' },
    { header: 'Product', value: (r) => r.product || 'ALL' },
    { header: 'Currency', value: (r) => r.currency || 'ANY' },
    { header: 'Transfer Type', value: (r) => r.transferType },
    { header: 'Minimum Transfers', value: (r) => r.minTransfers },
    { header: 'Run Time', value: (r) => r.runTime },
    { header: 'Agreement', value: (r) => r.agreement },
    { header: 'Group by', value: (r) => r.groupBy.join(', ') },
  ],
  blank: () => ({ name: '', processingOrg: 'London Branch', type: 'Bilateral', counterparty: '', product: '', currency: '', transferType: 'CASH', minTransfers: '2', runTime: '16:00', agreement: '', agreementDate: '', effectiveFrom: todayIso(), effectiveTo: '', groupBy: ['Currency', 'Value Date', 'Beneficiary', 'Method'], active: true }),
  formOf: (r) => ({ name: r.name, processingOrg: r.processingOrg, type: r.type, counterparty: r.counterparty, product: r.product, currency: r.currency, transferType: r.transferType, minTransfers: r.minTransfers, runTime: r.runTime, agreement: r.agreement, agreementDate: r.agreementDate, effectiveFrom: r.effectiveFrom, effectiveTo: r.effectiveTo, groupBy: [...r.groupBy], active: r.active }),
  validate: validateNettingRule,
  form: nettingForm,
  facts: (r) => [
    { label: 'Netting Type', value: r.type, icon: Layers, tone: 'purple' },
    { label: 'Run Time', value: r.runTime, icon: Clock, tone: 'blue' },
    { label: 'Agreement', value: r.agreement, icon: FileCog, tone: 'amber' },
  ],
  details: (r) => [
    {
      title: 'Rule Details',
      fields: [
        ['Rule Name', r.name],
        ['Processing Org', r.processingOrg],
        ['Netting Type', r.type],
        ['Counterparty', r.counterparty ? `${r.counterparty} · ${partyName(r.counterparty)}` : 'ALL'],
        ['Product', r.product || 'ALL'],
        ['Currency', r.currency || 'ANY'],
        ['Transfer Type', r.transferType],
        ['Minimum Transfers', r.minTransfers],
        ['Netting Run Time', r.runTime],
        ['Netting Agreement', r.agreement],
        ['Agreement Date', ddmmyyyy(r.agreementDate)],
        ['Effective', `${ddmmyyyy(r.effectiveFrom) || '—'} – ${ddmmyyyy(r.effectiveTo) || 'open'}`],
        ['Group transfers by', r.groupBy.join(', '), { wide: true }],
      ],
    },
    { title: 'Netting preview (example)', body: <NettingPreview rule={r} /> },
  ],
};

/* ======================= Settlement Controls (Section 12) ======================= */

const CONTROLS = `${SETTLEMENT_BASE}?tab=controls`;

export const CUTOFFS = {
  tab: 'controls',
  view: 'cutoffs',
  seg: 'controls/cutoffs',
  listPath: `${CONTROLS}&view=cutoffs`,
  title: 'Cut-off Times',
  singular: 'cut-off time',
  Singular: 'Cut-off Time',
  plural: 'cut-off times',
  file: 'settlement-cutoff-times',
  icon: Clock,
  store: cutoffsStore,
  use: useCutoffs,
  name: (r) => `${r.currency} / ${r.method}`,
  subtitle: (r) => `${r.time} ${r.timeZone} · ${r.calendar}`,
  mini: (r) => `${r.time} · ${r.timeZone}`,
  searchText: (r) => `${r.currency} ${r.method} ${r.timeZone} ${r.calendar}`,
  searchPlaceholder: 'Search currency, method or calendar…',
  columns: [
    { key: 'currency', header: 'Currency', sortable: true, render: (r) => ref(r.currency) },
    { key: 'method', header: 'Method', sortable: true },
    { key: 'time', header: 'Cut-off', sortable: true },
    { key: 'timeZone', header: 'Time Zone', sortable: true },
    { key: 'calendar', header: 'Holiday Calendar', sortable: true },
  ],
  filters: [{ key: 'currency', label: 'Currency', get: (r) => r.currency }],
  exportCols: [
    { header: 'Currency', value: (r) => r.currency },
    { header: 'Method', value: (r) => r.method },
    { header: 'Cut-off', value: (r) => r.time },
    { header: 'Time Zone', value: (r) => r.timeZone },
    { header: 'Holiday Calendar', value: (r) => r.calendar },
  ],
  blank: () => ({ currency: '', method: '', time: '17:00', timeZone: '', calendar: '', active: true }),
  formOf: (r) => ({ currency: r.currency, method: r.method, time: r.time, timeZone: r.timeZone, calendar: r.calendar, active: r.active }),
  validate: validateCutoff,
  form: ({ form, set, err }) => [
    {
      title: 'Cut-off Time',
      col: 1,
      body: (
        <>
          <SelectField label="Currency" required value={form.currency} placeholder="Select currency" options={CURRENCIES} onChange={(e) => set({ currency: e.target.value })} error={err('currency')} />
          <SelectField label="Settlement Method" required value={form.method} placeholder="Select method" options={methodCodes()} onChange={(e) => set({ method: e.target.value })} error={err('method')} />
          <TextField label="Cut-off Time" required type="time" value={form.time} onChange={(e) => set({ time: e.target.value })} error={err('time')} />
        </>
      ),
    },
    {
      title: 'Time Zone & Calendar',
      col: 2,
      body: (
        <>
          <SelectField label="Time Zone" required value={form.timeZone} placeholder="Select time zone" options={TIME_ZONES} onChange={(e) => set({ timeZone: e.target.value })} error={err('timeZone')} />
          <SelectField label="Holiday Calendar" required value={form.calendar} placeholder="Select calendar" options={CALENDARS} onChange={(e) => set({ calendar: e.target.value })} error={err('calendar')} />
        </>
      ),
    },
  ],
  details: (r) => [{ title: 'Cut-off Time', fields: [['Currency', r.currency], ['Settlement Method', r.method], ['Cut-off Time', r.time], ['Time Zone', r.timeZone], ['Holiday Calendar', r.calendar]] }],
};

export const LIMITS = {
  tab: 'controls',
  view: 'limits',
  seg: 'controls/limits',
  listPath: `${CONTROLS}&view=limits`,
  title: 'Limits',
  singular: 'limit',
  Singular: 'Limit',
  plural: 'limits',
  file: 'settlement-limits',
  icon: Gauge,
  store: limitsStore,
  use: useLimits,
  name: (r) => `${r.limitType} · ${r.currency}`,
  subtitle: (r) => `${r.appliesTo === ALL ? 'ALL' : partyName(r.appliesTo)} · ${money(r.amount, r.currency)} · ${r.period}`,
  mini: (r) => `${r.appliesTo} · ${money(r.amount)}`,
  searchText: (r) => `${r.limitType} ${r.appliesTo} ${r.currency} ${r.period}`,
  searchPlaceholder: 'Search type, party or currency…',
  columns: [
    { key: 'limitType', header: 'Limit Type', sortable: true, render: (r) => <b>{r.limitType}</b> },
    { key: 'appliesTo', header: 'Applies To', sortable: true },
    { key: 'currency', header: 'Ccy', sortable: true },
    { key: 'amount', header: 'Limit Amount', sortable: true, align: 'right', sortValue: (r) => Number(r.amount), render: (r) => <span className="num">{money(r.amount)}</span> },
    { key: 'soft', header: 'Soft %', sortable: true, align: 'right' },
    { key: 'hard', header: 'Hard %', sortable: true, align: 'right' },
    { key: 'period', header: 'Period', sortable: true },
  ],
  filters: [
    { key: 'limitType', label: 'Limit Type', options: LIMIT_TYPES, get: (r) => r.limitType },
    { key: 'currency', label: 'Currency', get: (r) => r.currency },
  ],
  exportCols: [
    { header: 'Limit Type', value: (r) => r.limitType },
    { header: 'Applies To', value: (r) => r.appliesTo },
    { header: 'Currency', value: (r) => r.currency },
    { header: 'Limit Amount', value: (r) => r.amount },
    { header: 'Soft %', value: (r) => r.soft },
    { header: 'Hard %', value: (r) => r.hard },
    { header: 'Period', value: (r) => r.period },
  ],
  blank: () => ({ limitType: 'Per transaction', appliesTo: ALL, currency: 'USD', amount: '', soft: '80', hard: '100', period: 'Each transfer', active: true }),
  formOf: (r) => ({ limitType: r.limitType, appliesTo: r.appliesTo, currency: r.currency, amount: r.amount, soft: r.soft, hard: r.hard, period: r.period, active: r.active }),
  validate: validateLimit,
  form: ({ form, set, err }) => [
    {
      title: 'Limit',
      col: 1,
      body: (
        <>
          <SelectField label="Limit Type" required value={form.limitType} options={LIMIT_TYPES} onChange={(e) => set({ limitType: e.target.value, period: e.target.value === 'Per transaction' ? 'Each transfer' : 'Per day' })} error={err('limitType')} />
          <SelectField label="Applies To" required value={form.appliesTo} options={opts(partiesFor('Counterparty').map((p) => ({ value: p.code, label: p.code })), ALL)} onChange={(e) => set({ appliesTo: e.target.value })} error={err('appliesTo')} />
          <SelectField label="Currency" required value={form.currency} options={CURRENCIES} onChange={(e) => set({ currency: e.target.value })} error={err('currency')} />
        </>
      ),
    },
    {
      title: 'Amount & Thresholds',
      col: 2,
      body: (
        <>
          <TextField label="Limit Amount" required type="number" min="0" value={form.amount} onChange={(e) => set({ amount: e.target.value })} error={err('amount')} placeholder="e.g. 25000000" />
          <TextField label="Soft %" required type="number" min="1" max="100" value={form.soft} onChange={(e) => set({ soft: e.target.value })} error={err('soft')} />
          <TextField label="Hard %" required type="number" min="1" max="100" value={form.hard} onChange={(e) => set({ hard: e.target.value })} error={err('hard')} />
          <SelectField label="Period" required value={form.period} options={LIMIT_PERIODS} onChange={(e) => set({ period: e.target.value })} error={err('period')} />
        </>
      ),
    },
  ],
  details: (r) => [
    {
      title: 'Limit',
      fields: [
        ['Limit Type', r.limitType],
        ['Applies To', r.appliesTo === ALL ? 'ALL' : `${r.appliesTo} · ${partyName(r.appliesTo)}`],
        ['Currency', r.currency],
        ['Limit Amount', money(r.amount, r.currency)],
        ['Soft threshold', `${r.soft}% · warn at ${money((Number(r.amount) * Number(r.soft)) / 100, r.currency)}`],
        ['Hard threshold', `${r.hard}% · block at ${money((Number(r.amount) * Number(r.hard)) / 100, r.currency)}`],
        ['Period', r.period],
      ],
    },
  ],
};

export const FOUR_EYE = {
  tab: 'controls',
  view: 'four-eye',
  seg: 'controls/four-eye',
  listPath: `${CONTROLS}&view=four-eye`,
  title: 'Four-Eye Thresholds',
  singular: 'four-eye threshold',
  Singular: 'Four-Eye Threshold',
  plural: 'four-eye thresholds',
  file: 'four-eye-thresholds',
  icon: Users,
  store: fourEyeStore,
  use: useFourEye,
  name: (r) => `${r.currency} threshold`,
  subtitle: (r) => `${money(r.amount, r.currency)} and above · ${r.approverRole}`,
  mini: (r) => `${money(r.amount)} · ${r.approverRole}`,
  searchText: (r) => `${r.currency} ${r.approverRole}`,
  searchPlaceholder: 'Search currency or role…',
  columns: [
    { key: 'currency', header: 'Currency', sortable: true, render: (r) => ref(r.currency) },
    { key: 'amount', header: 'Threshold Amount', sortable: true, align: 'right', sortValue: (r) => Number(r.amount), render: (r) => <span className="num">{money(r.amount)}</span> },
    { key: 'approverRole', header: 'Approver Role', sortable: true },
  ],
  filters: [],
  exportCols: [
    { header: 'Currency', value: (r) => r.currency },
    { header: 'Threshold Amount', value: (r) => r.amount },
    { header: 'Approver Role', value: (r) => r.approverRole },
  ],
  blank: () => ({ currency: '', amount: '', approverRole: 'Settlement Supervisor', active: true }),
  formOf: (r) => ({ currency: r.currency, amount: r.amount, approverRole: r.approverRole, active: r.active }),
  validate: validateFourEye,
  form: ({ form, set, err }) => [
    {
      title: 'Four-Eye Threshold',
      col: 1,
      body: (
        <>
          <SelectField label="Currency" required value={form.currency} placeholder="Select currency" options={CURRENCIES} onChange={(e) => set({ currency: e.target.value })} error={err('currency')} />
          <TextField label="Threshold Amount" required type="number" min="0" value={form.amount} onChange={(e) => set({ amount: e.target.value })} error={err('amount')} placeholder="e.g. 10000000" />
        </>
      ),
    },
    {
      title: 'Approval',
      col: 2,
      body: (
        <>
          <SelectField label="Approver Role" required value={form.approverRole} options={APPROVER_ROLES} onChange={(e) => set({ approverRole: e.target.value })} error={err('approverRole')} />
        </>
      ),
    },
  ],
  details: (r) => [{ title: 'Four-Eye Threshold', fields: [['Currency', r.currency], ['Threshold Amount', money(r.amount, r.currency)], ['Approver Role', r.approverRole], ['Rule', 'The approver can’t be the initiator or the person who releases the message (CTL-14).', { wide: true }]] }],
};

export const CONTROL_VIEWS = [CUTOFFS, LIMITS, FOUR_EYE];
// MESSAGES (Message Configuration) has no menu or route since 16 Nov 2026: it is kept for the SWIFT message module.
export const SETTLEMENT_ENTITIES = [SSIS, MESSAGES, NETTING, ...CONTROL_VIEWS];

