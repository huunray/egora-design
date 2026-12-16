import { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import Checkbox from './Checkbox.jsx';
import LookupField from './LookupField.jsx';
import MultiSelectField from './MultiSelectField.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import SelectField from './SelectField.jsx';
import TextAreaField from './TextAreaField.jsx';
import TextField from './TextField.jsx';
import ToggleField from './ToggleField.jsx';
import KeyValueEditor from './KeyValueEditor.jsx';
import { PERIOD_UNITS, isBlank, lookupOf, naText, optsOf, parsePeriod, periodText, required, rowsOf, show } from '../data/products/core.js';
import '../pages/Products.css';
import { Select } from './Dropdown.jsx';
import { Input } from './DatePicker.jsx';
import InfoTip from './InfoTip.jsx';
import { expandAcronyms } from '../utils/fieldText.js';

/* Products: one field of a product form, by its type (text, choice, lookup, tick, rows…). */

// a label with its ⓘ tooltip
export const FieldInfo = ({ label, info, req }) => (
  <span className="field__label">
    {expandAcronyms(label)}
    {req && <span className="field__req">*</span>}
    {info && (
      <InfoTip text={info} label={label} />
    )}
  </span>
);

// a few choices on one line
export function RadioGroup({ label, info, required: req, options, value, onChange, error, disabled }) {
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <FieldInfo label={label} info={info} req={req} />
      <SegmentedControl fill label={label} options={options} value={value} onChange={onChange} disabled={disabled} />
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

// a period: the unit (Days, Weeks, Months, Years) picked first, then the number typed beside it, right-aligned
export function PeriodField({ label, info, required: req, value, onChange, error, disabled }) {
  const id = useId();
  const { n, unit } = parsePeriod(value);
  const [typed, setTyped] = useState(n);
  const [unitNow, setUnit] = useState(unit);
  // follow the value when it changes from outside (a reset, a type change)
  const shown = periodText(typed, unitNow) === (value ?? '') ? typed : n;
  const put = (num, u) => {
    setTyped(num);
    setUnit(u);
    onChange(periodText(num, u));
  };
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label htmlFor={`${id}-unit`}>
        <FieldInfo label={label} info={info} req={req} />
      </label>
      <div className="prd-period">
        <Select id={`${id}-unit`} className="field__input field__select" aria-label={`${label}, unit`} value={unitNow} disabled={disabled} onChange={(e) => put(shown, e.target.value)}>
          {PERIOD_UNITS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </Select>
        <Input className="field__input prd-period__num" inputMode="numeric" placeholder="0" aria-label={`${label}, number`} value={shown} disabled={disabled} onChange={(e) => put(e.target.value.replace(/\D/g, ''), unitNow)} />
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

// a typed field with no placeholder of its own prompts with its label ("Enter notice period (days)"); words in capitals stay
const promptOf = (label) => `Enter ${String(label).split(' ').map((w) => (/^[A-Z][a-z]/.test(w) ? w.toLowerCase() : w)).join(' ')}`;

/**
 * Rows in a table: a small + Add beside the title, × on each row; an empty table opens with one blank row.
 * field.min: rows that must stay (the last one's × is disabled). field.fixed: the rows can't be added or removed.
 */
export function RowsEditor({ field, v, value, onChange, error }) {
  const id = useId();
  const fixed = field.fixed || field.readOnly;
  const blank = () => Object.fromEntries(field.columns.map((c) => [c.key, c.type === 'sel' && c.key === 'status' ? optsOf(c, v)[0]?.value : '']));
  // an empty table opens with one blank row; it is kept only once something is typed into it
  const rows = value?.length || fixed ? (value ?? []) : [blank()];
  const set = (i, k, x) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: x } : r)));
  return (
    <div className={`field bp-rows prd-rows${error ? ' field--error' : ''}`} role="group" aria-labelledby={id}>
      <div className="rows-head">
        <span id={id}>
          <FieldInfo label={field.label} info={field.info} req={required(field, v)} />
        </span>
        {!fixed && (
          <button type="button" className="rows-add" onClick={() => onChange([...rows, blank()])}>
            <Plus size={13} />
            Add
          </button>
        )}
      </div>
      {rows.length > 0 && (
        <div className="bp-rows__scroll">
          <table className="bp-rows__table">
            <thead>
              <tr>
                {field.columns.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
                {!fixed && <th className="prd-rows__x" aria-label="Remove or add a row" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {field.columns.map((c) => (
                    <td key={c.key}>
                      {c.type === 'ro' || field.readOnly ? (
                        <span>{r[c.key] || '—'}</span>
                      ) : c.type === 'sel' ? (
                        <Select className="field__input field__select bp-rows__input" aria-label={`${c.label}, row ${i + 1}`} value={r[c.key] ?? ''} onChange={(e) => set(i, c.key, e.target.value)}>
                          {!optsOf(c, v, r).some((o) => o.value === '') && <option value="">Select…</option>}
                          {optsOf(c, v, r).map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Input className={`field__input bp-rows__input${c.type === 'num' ? ' is-num' : ''}`} type={c.type === 'date' ? 'date' : 'text'} aria-label={`${c.label}, row ${i + 1}`} placeholder={c.type === 'date' ? undefined : c.placeholder ?? (c.type === 'num' ? '0' : promptOf(c.label))} value={r[c.key] ?? ''} onChange={(e) => set(i, c.key, e.target.value)} />
                      )}
                    </td>
                  ))}
                  {!fixed && (
                    <td className="prd-rows__x">
                      <button type="button" aria-label={`Remove row ${i + 1}`} disabled={!value?.length || rows.length <= (field.min ?? 0)} onClick={() => onChange(rows.filter((_, j) => j !== i))}>
                        <X size={14} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

/** def: the product. v: the values with what the form knows about the record (_version, _approved…).
 * No "Bank policy" wording on product screens: a default is filled in as an ordinary selected value instead. */
export default function ProductField({ def, field, v, onChange, error }) {
  const value = v[field.key];
  const set = (x) => onChange(field.key, x);
  const na = naText(field, v);
  const req = required(field, v);
  const off = typeof field.disabled === 'function' ? Boolean(field.disabled(v)) : Boolean(field.disabled);
  const label = field.labelFn ? field.labelFn(v) : field.label;
  const common = { label, required: req, error, info: field.info };
  // a field that doesn't apply (term deal, spot, fixed rate…) is greyed out and reads "Not required"
  if (na) return <TextField label={label} info={field.info} value="Not required" disabled readOnly />;
  switch (field.type) {
    case 'rows':
      return <RowsEditor field={field} v={v} value={rowsOf(field, v)} onChange={set} error={error} />;
    case 'kv':
      return <KeyValueEditor rows={value ?? []} onChange={set} keyPlaceholder="Attribute name" valuePlaceholder="Attribute value" />;
    case 'ro':
      return <TextField {...common} value={show(field, v)} disabled readOnly />;
    case 'sel':
      return <SelectField {...common} clearable={!req && !isBlank(field.options)} placeholder="Select…" options={optsOf(field, v)} value={value ?? ''} disabled={off} onChange={(e) => set(e.target.value)} />;
    case 'period':
      return <PeriodField {...common} value={value} disabled={off} onChange={set} />;
    case 'radio':
      return <RadioGroup {...common} options={optsOf(field, v)} value={value} disabled={off} onChange={set} />;
    case 'multi':
      return <MultiSelectField {...common} options={optsOf(field, v)} value={value ?? []} disabled={off} placeholder="Select…" onChange={set} />;
    case 'look':
      return <LookupField {...common} lookup={lookupOf(field, v)} value={value} disabled={off} placeholder="Select" onChange={set} />;
    case 'looks':
      return <LookupField {...common} multiple lookup={lookupOf(field, v)} value={value ?? []} disabled={off} placeholder="Select" onChange={set} />;
    case 'tick':
      return (
        <div className="field prd-tick">
          <FieldInfo label={label} info={field.info} />
          <Checkbox label={value ? 'Yes' : 'No'} aria-label={label} checked={Boolean(value)} disabled={off} onChange={(e) => set(e.target.checked)} />
        </div>
      );
    case 'switch':
      return (
        <div className="field prd-tick">
          <FieldInfo label={label} info={field.info} />
          <ToggleField label={value ? 'On' : 'Off'} checked={Boolean(value)} disabled={off} onChange={set} />
        </div>
      );
    case 'area':
      return <TextAreaField {...common} rows={3} placeholder={field.placeholder ?? promptOf(label)} value={value ?? ''} disabled={off} onChange={(e) => set(e.target.value)} />;
    case 'date':
      return <TextField {...common} type="date" value={value ?? ''} disabled={off} onChange={(e) => set(e.target.value)} />;
    default: {
      // the other half of a linked pair was typed last: this one was worked out
      const auto = field.autoOf && v.basis === 'Discount' && ((v.linked === 'rate' && field.key === 'issuePrice') || (v.linked === 'price' && field.key === 'issueRate'));
      return <TextField {...common} label={auto ? `${label} (auto)` : label} inputMode={field.type === 'num' ? 'decimal' : undefined} placeholder={field.type === 'time' ? 'HH:MM' : field.placeholder ?? promptOf(label)} value={value ?? ''} disabled={off} onChange={(e) => set(e.target.value)} />;
    }
  }
}
