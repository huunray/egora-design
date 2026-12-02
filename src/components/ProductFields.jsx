import { useId } from 'react';
import { Info, Plus, X } from 'lucide-react';
import Checkbox from './Checkbox.jsx';
import LookupField from './LookupField.jsx';
import MultiSelectField from './MultiSelectField.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import SelectField from './SelectField.jsx';
import TextAreaField from './TextAreaField.jsx';
import TextField from './TextField.jsx';
import ToggleField from './ToggleField.jsx';
import { isBlank, lookupOf, naText, optsOf, policyText, required, rowsOf, show } from '../data/products/core.js';
import '../pages/Products.css';
import { Select } from './Dropdown.jsx';
import { Input } from './DatePicker.jsx';

/* Products: one field of a product form, by its type (text, choice, lookup, tick, rows…). */

// a label with its ⓘ tooltip
export const FieldInfo = ({ label, info, req }) => (
  <span className="field__label">
    {label}
    {req && <span className="field__req">*</span>}
    {info && (
      <span className="field__info" title={info} aria-label={info} tabIndex={0}>
        <Info size={13} />
      </span>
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
                        <Input className={`field__input bp-rows__input${c.type === 'num' ? ' is-num' : ''}`} type={c.type === 'date' ? 'date' : 'text'} aria-label={`${c.label}, row ${i + 1}`} value={r[c.key] ?? ''} onChange={(e) => set(i, c.key, e.target.value)} />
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

/** def: the product (for bank policy). v: the values with what the form knows about the record (_version, _approved…). */
export default function ProductField({ def, field, v, onChange, error }) {
  const value = v[field.key];
  const set = (x) => onChange(field.key, x);
  const na = naText(field, v);
  const req = required(field, v);
  const off = typeof field.disabled === 'function' ? Boolean(field.disabled(v)) : Boolean(field.disabled);
  const policy = policyText(def, field, v);
  const label = field.labelFn ? field.labelFn(v) : field.label;
  const common = { label, required: req, error, info: field.info };
  if (na) return <TextField label={label} info={field.info} value={na} disabled readOnly />;
  switch (field.type) {
    case 'rows':
      return <RowsEditor field={field} v={v} value={rowsOf(field, v)} onChange={set} error={error} />;
    case 'ro':
      return <TextField {...common} value={show(field, v)} disabled readOnly />;
    case 'sel':
      return <SelectField {...common} clearable={!req && !isBlank(field.options)} placeholder={field.policyLabel ?? (policy ? `Bank policy: ${policy}` : 'Select…')} options={optsOf(field, v)} value={value ?? ''} disabled={off} onChange={(e) => set(e.target.value)} />;
    case 'radio':
      return <RadioGroup {...common} options={optsOf(field, v)} value={value} disabled={off} onChange={set} />;
    case 'multi':
      return <MultiSelectField {...common} options={optsOf(field, v)} value={value ?? []} disabled={off} placeholder={policy ? `Bank policy: ${policy}` : 'Select…'} onChange={set} />;
    case 'look':
      return <LookupField {...common} lookup={lookupOf(field, v)} value={value} disabled={off} placeholder={policy ? `Bank policy: ${policy}` : 'Select'} onChange={set} />;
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
      return <TextAreaField {...common} rows={3} value={value ?? ''} disabled={off} onChange={(e) => set(e.target.value)} />;
    case 'date':
      return <TextField {...common} type="date" value={value ?? ''} disabled={off} onChange={(e) => set(e.target.value)} />;
    default: {
      // the other half of a linked pair was typed last: this one was worked out
      const auto = field.autoOf && v.basis === 'Discount' && ((v.linked === 'rate' && field.key === 'issuePrice') || (v.linked === 'price' && field.key === 'issueRate'));
      return <TextField {...common} label={auto ? `${label} (auto)` : label} inputMode={field.type === 'num' ? 'decimal' : undefined} placeholder={policy ? `Bank policy: ${policy}` : field.type === 'time' ? 'HH:MM' : undefined} value={value ?? ''} disabled={off} onChange={(e) => set(e.target.value)} />;
    }
  }
}
