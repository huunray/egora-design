import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader.jsx';
import Button from '../components/Button.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import LookupField from '../components/LookupField.jsx';
import Callout from '../components/Callout.jsx';
import { useToast } from '../components/Toast.jsx';
import {
  ACCOUNT_TYPES, ALL, CURRENCIES, PRODUCTS, SDFS, accountName, accountingType, accountsFor, bookName, findAccount, reversalRules, saveBookMappings, saveRuleDefinition, saveRuleLines, tabPath, useAccounting,
  validateLine, validateMapping, validateRuleDefinition,
} from '../data/accounting.js';
import './AccountingPages.css';
import './AccRules.css';

// Configuration › Accounting › Accounting Rules: one create screen per tab — a rule definition, one posting line, one book mapping.
// The field builders and checks below are shared with the views' in-place Edit, so New and Edit show the very same fields.
const EAP = 'End of Adjustment Period';
const NO_SDF = '-';
const POLARITIES = [
  { value: '+', label: '+ (Positive)' },
  { value: '−', label: '− (Negative)' },
];
const backTo = (view, ruleId) => tabPath('rules', `&view=${view}${ruleId ? `&rule=${ruleId}` : ''}`);
const ruleOptions = (rules) => rules.filter((r) => r.status !== 'Archived').map((r) => ({ value: r.id, label: `${r.id} · ${r.name}` }));
const accountOption = (a) => ({ value: a.id, label: `${a.name} · ${a.currency}` });

/* ---------- shared: values, fields and checks ---------- */

export const BLANK_DEFINITION = { name: '', processingOrg: '', currency: 'Trade Currency', holiday: '', reversalRule: '', adjustDays: '' };
export const definitionFormOf = (r) => ({ name: r.name, processingOrg: r.processingOrg, currency: r.currency, holiday: r.holiday, reversalRule: r.reversalRule, adjustDays: r.adjustDays });
export const lineFormOf = (l) => ({ id: l.id, ruleId: l.rule.id, event: l.event, polarity: l.polarity, debitType: accountingType(findAccount(l.debitAccount)), debitAccount: l.debitAccount, creditType: accountingType(findAccount(l.creditAccount)), creditAccount: l.creditAccount });
export const mappingFormOf = (m) => ({ id: m.id, name: m.name, ruleId: m.rule.id, bookId: m.bookId, product: m.product, sdf: m.sdf ?? '', priority: String(m.priority) });

export function definitionFields({ form, set, err, rule }) {
  return (
    <>
      <TextField label="Rule Name" required value={form.name} maxLength={100} placeholder="e.g. MTM & Accrual Posting Rule" onChange={(e) => set({ name: e.target.value })} error={err('name')} />
      <TextField label="Rule ID" value={rule?.id ?? ''} placeholder="Generated on save" disabled readOnly />
      <LookupField label="Processing Org" required lookup="processingOrgAll" value={form.processingOrg} onChange={(v) => set({ processingOrg: v })} error={err('processingOrg')} placeholder="Select organisation or ALL" />
      <SelectField label="Currency" required value={form.currency} options={['Trade Currency', ...CURRENCIES]} onChange={(e) => set({ currency: e.target.value })} error={err('currency')} />
      <LookupField label="Holiday" required lookup="holiday" value={form.holiday} onChange={(v) => set({ holiday: v })} error={err('holiday')} placeholder="Select holiday calendar" />
      <SelectField label="Reversal Rule" required value={form.reversalRule} placeholder="Select reversal rule" options={reversalRules()} onChange={(e) => set({ reversalRule: e.target.value, adjustDays: e.target.value === EAP ? form.adjustDays || '7' : '' })} error={err('reversalRule')} />
      <TextField label="Adjust Days" required={form.reversalRule === EAP} type="number" min={1} max={31} value={form.adjustDays} disabled={form.reversalRule !== EAP} placeholder={form.reversalRule === EAP ? '1 to 31' : 'Not applicable'} onChange={(e) => set({ adjustDays: e.target.value })} error={err('adjustDays')} />
    </>
  );
}

// One posting line's checks: a rule picked, Table 25's checks, and no second line for the same event + polarity
export function lineErrors(line, rule) {
  const e = { ...validateLine(line, rule) };
  if (!rule) e.ruleId = 'Select the rule.';
  else if (rule.lines.some((l) => l.id !== line.id && l.event === line.event && l.polarity === line.polarity)) e.polarity = `${rule.name} already maps ${line.event} ${line.polarity}.`;
  return e;
}

// { posting, debit, credit }; `lockRule` keeps an existing line on its rule
export function mappingFields({ line, set, err, rules, events, lockRule = false }) {
  const rule = rules.find((r) => r.id === line.ruleId);
  const eventOptions = [...new Set([...events.filter((e) => e.status === 'Active' && e.approval === 'Approved').map((e) => e.eventType), ...(line.event ? [line.event] : [])])].sort();
  const debitOptions = accountsFor(line.debitType || null, rule?.currency).map(accountOption);
  const creditOptions = accountsFor(line.creditType || null, rule?.currency).map(accountOption);
  const placeholder = (type, options) => (type ? (options.length ? 'Select account' : 'No matching account') : 'Choose a type first');
  const leg = (side, options) => (
    <>
      <div className="form-section__full">
        <SelectField label="Account Type" required value={line[`${side}Type`]} placeholder="Select type" options={ACCOUNT_TYPES.map((t) => t.type)} onChange={(e) => set({ [`${side}Type`]: e.target.value, [`${side}Account`]: '' })} />
      </div>
      <div className="form-section__full">
        <SelectField label="Account" required value={line[`${side}Account`]} placeholder={placeholder(line[`${side}Type`], options)} disabled={!line[`${side}Type`]} options={options} onChange={(e) => set({ [`${side}Account`]: e.target.value })} error={err(`${side}Account`)} />
      </div>
      <div className="form-section__full">
        <TextField label={side === 'debit' ? 'Selected Debit' : 'Selected Credit'} value={line[`${side}Account`] ? accountName(line[`${side}Account`]) : ''} placeholder="—" disabled readOnly />
      </div>
    </>
  );
  return {
    posting: (
      <>
        <div className="form-section__full">
          {lockRule ? (
            <TextField label="Rule" value={rule ? `${rule.id} · ${rule.name}` : ''} disabled readOnly />
          ) : (
            <SelectField label="Rule" required value={line.ruleId} placeholder="Select rule" options={ruleOptions(rules)} onChange={(e) => set({ ruleId: e.target.value, debitAccount: '', creditAccount: '' })} error={err('ruleId')} />
          )}
        </div>
        <SelectField
          label="Event"
          required
          value={line.event}
          placeholder="Select event"
          // events this rule already maps with the chosen polarity are marked, so they aren't picked twice
          options={eventOptions.map((ev) => (ev !== line.event && rule?.lines.some((l) => l.id !== line.id && l.event === ev && l.polarity === line.polarity) ? { value: ev, label: `${ev} · in use` } : ev))}
          onChange={(e) => set({ event: e.target.value })}
          error={err('event')}
        />
        <SelectField label="Polarity" required value={line.polarity} options={POLARITIES} onChange={(e) => set({ polarity: e.target.value })} error={err('polarity')} />
      </>
    ),
    debit: leg('debit', debitOptions),
    credit: leg('credit', creditOptions),
  };
}
// a posting line as the store keeps it
export const cleanLine = (line) => ({ id: line.id ?? `l${Date.now()}`, event: line.event, polarity: line.polarity, debitAccount: line.debitAccount, creditAccount: line.creditAccount });

export function bookMappingErrors(m, rule) {
  const draft = { ...m, id: m.id ?? '__new' };
  return rule ? validateMapping(draft, rule) : { ...validateMapping(draft, { id: '', bookMappings: [], lines: [] }), ruleId: 'Select the rule.' };
}

export function bookMappingFields({ m, set, err, rules, books, lockRule = false }) {
  const rule = rules.find((r) => r.id === m.ruleId);
  const usable = books.filter((b) => (b.status !== 'Closed' && b.approval !== 'Rejected' && b.pending?.type !== 'create') || b.id === m.bookId);
  return (
    <>
      <div className="form-section__full">
        <TextField label="Book Mapping Name" required value={m.name} maxLength={100} placeholder="e.g. Loans Book - Loan Rule Mapping" onChange={(e) => set({ name: e.target.value })} error={err('name')} />
      </div>
      {lockRule ? (
        <TextField label="Rule" value={rule ? `${rule.id} · ${rule.name}` : ''} disabled readOnly />
      ) : (
        <SelectField label="Rule" required value={m.ruleId} placeholder="Select rule" options={ruleOptions(rules)} onChange={(e) => set({ ruleId: e.target.value })} error={err('ruleId')} />
      )}
      <SelectField
        label="Accounting Book"
        required
        value={m.bookId}
        placeholder="Select accounting book"
        options={usable.map((b) => ({ value: b.id, label: `${bookName(b.id)} · ${b.gaap} · ${b.classification}` }))}
        onChange={(e) => set({ bookId: e.target.value })}
        error={err('bookId')}
      />
      <SelectField
        label="Product Type"
        required
        value={m.product}
        placeholder="Select product"
        // products another rule already maps for this book (and the same events) are marked "in use"
        options={[{ value: ALL, label: 'ALL' }, ...PRODUCTS].map((o) => {
          const p = typeof o === 'string' ? { value: o, label: o } : o;
          const clash = rule && m.bookId && p.value !== m.product && validateMapping({ ...m, id: m.id ?? '__new', product: p.value }, rule).bookId;
          return clash ? { ...p, label: `${p.label} · in use` } : p;
        })}
        onChange={(e) => set({ product: e.target.value })}
        error={err('product')}
      />
      <SelectField label="Static Data Filter" value={m.sdf || NO_SDF} options={[{ value: NO_SDF, label: 'No filter' }, ...SDFS.map((s) => ({ value: s.name, label: `${s.name} · ${s.description}` }))]} onChange={(e) => set({ sdf: e.target.value === NO_SDF ? '' : e.target.value })} />
      <TextField label="Priority" required type="number" min={1} max={99} value={m.priority} onChange={(e) => set({ priority: e.target.value })} error={err('priority')} />
    </>
  );
}
// a book mapping as the store keeps it
export const cleanMapping = (m) => ({ id: m.id ?? `m${Date.now()}`, bookId: m.bookId, product: m.product, sdf: m.sdf, priority: Number(m.priority), name: m.name.trim() });

/* ---------- the create screens ---------- */

function CreateForm({ title, back, onSave, error, children }) {
  const navigate = useNavigate();
  return (
    <div className="acc-page">
      <PageHeader backTo={back} title={title} />
      <FormLayout
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => navigate(back)}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Save
            </Button>
          </>
        }
      >
        {children}
        {error && (
          <FormSection row={9} header={false}>
            <div className="form-section__full">
              <Callout tone="danger">{error}</Callout>
            </div>
          </FormSection>
        )}
      </FormLayout>
    </div>
  );
}

export function RuleDefinitionNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(BLANK_DEFINITION);
  const [tried, setTried] = useState(false);
  const errors = validateRuleDefinition(form);
  const err = (k) => (tried ? errors[k] : undefined);
  const back = backTo('definition');

  const save = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    const id = saveRuleDefinition(form);
    toast(`Rule ${id} saved as Draft.`);
    navigate(back);
  };

  return (
    <CreateForm title="New rule definition" back={back} onSave={save}>
      <FormSection row={1} title="Rule Definition" fold={false}>
        {definitionFields({ form, set: (patch) => setForm((f) => ({ ...f, ...patch })), err })}
      </FormSection>
    </CreateForm>
  );
}

export function RuleMappingNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const { rules, events } = useAccounting();
  const [line, setLine] = useState({ ruleId: params.get('rule') ?? '', event: '', polarity: '+', debitType: '', debitAccount: '', creditType: '', creditAccount: '' });
  const [tried, setTried] = useState(false);
  const [saveError, setSaveError] = useState('');
  const rule = rules.find((r) => r.id === line.ruleId);
  const errors = lineErrors(line, rule);
  const err = (k) => (tried ? errors[k] : undefined);
  const fields = mappingFields({ line, set: (patch) => setLine((l) => ({ ...l, ...patch })), err, rules, events });

  const save = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    const r = saveRuleLines(rule.id, [...rule.lines, cleanLine(line)], { oneAtATime: true });
    if (!r.ok) return setSaveError(r.error);
    toast(`${line.event} ${line.polarity} mapped on ${rule.name}.`);
    navigate(backTo('mapping', rule.id));
  };

  return (
    <CreateForm title="New rule mapping" back={backTo('mapping', params.get('rule'))} onSave={save} error={saveError}>
      <FormSection row={1} title="Posting Lines" fold={false}>
        {fields.posting}
      </FormSection>
      <FormSection row={2} col={1} title="Debit Leg" fold={false}>
        {fields.debit}
      </FormSection>
      <FormSection row={2} col={2} title="Credit Leg" fold={false}>
        {fields.credit}
      </FormSection>
    </CreateForm>
  );
}

export function BookMappingNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const { rules, books } = useAccounting();
  const [m, setM] = useState({ name: '', ruleId: params.get('rule') ?? '', bookId: '', product: '', sdf: '', priority: '50' });
  const [tried, setTried] = useState(false);
  const rule = rules.find((r) => r.id === m.ruleId);
  const errors = bookMappingErrors(m, rule);
  const err = (k) => (tried ? errors[k] : undefined);

  const save = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    saveBookMappings(rule.id, [...rule.bookMappings, cleanMapping(m)]);
    toast(`${m.name.trim()} saved on ${rule.name}.`);
    navigate(backTo('books', rule.id));
  };

  return (
    <CreateForm title="New book mapping" back={backTo('books', params.get('rule'))} onSave={save}>
      <FormSection row={1} title="Book Mapping" fold={false}>
        {bookMappingFields({ m, set: (patch) => setM((x) => ({ ...x, ...patch })), err, rules, books })}
      </FormSection>
    </CreateForm>
  );
}
