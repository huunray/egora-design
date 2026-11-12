import { useState } from 'react';
import { Inbox, Plus, X } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import SelectField from './SelectField.jsx';
import TextField from './TextField.jsx';
import Checkbox from './Checkbox.jsx';
import {
  CATEGORIES, FIELD_TYPES, PRODUCT_CLASSES, SERVICES, checkValue, dataObjectFor, dataObjectsOf, expression, fieldsOf, findField,
  legalEntities, normalizeConditions, operatorsFor, readsOf, subCategoriesOf, subProductsOf,
} from '../data/rulesEngine.js';
import './RuleComposer.css';

/* The Business Rule form (Basic), shared by New and the rule's in-place Edit, plus Compose New. */

const NONE = '-';
const optional = (list) => [{ value: NONE, label: '[---SELECT---]' }, ...list];

// apply a change with the form's cascades: Product Class clears SubCategory, SubProduct and Data Object;
// Service picks the matching Data Object; a new Data Object drops conditions on fields it doesn't have
export function cascade(v, patch) {
  const next = { ...v, ...patch };
  if ('productClass' in patch && patch.productClass !== v.productClass) {
    next.subCategory = '';
    next.subProduct = '';
    next.dataObject = dataObjectFor(next.productClass, next.service);
  }
  if ('subCategory' in patch && next.subProduct && !subProductsOf(next.productClass, next.subCategory).includes(next.subProduct)) next.subProduct = '';
  if ('service' in patch && next.productClass) next.dataObject = dataObjectFor(next.productClass, next.service) || next.dataObject;
  if (next.dataObject !== v.dataObject && next.dataObject) {
    const keys = fieldsOf(next.dataObject).map((f) => f.key);
    next.conditions = normalizeConditions(next.conditions.filter((c) => keys.includes(c.field) && (!c.secondaryField || keys.includes(c.secondaryField))));
  }
  if ('relaxes' in patch && !patch.relaxes) next.expires = next.expires ?? '';
  return next;
}

// { basic, control, conditions }: the three sections of the form
export function ruleFields({ v, set, err, codeLocked = false }) {
  const pick = (k) => (e) => set({ [k]: e.target.value === NONE ? '' : e.target.value });
  return {
    basic: (
      <>
        <SelectField label="Product Class" required value={v.productClass} placeholder="Select product class" options={PRODUCT_CLASSES} onChange={pick('productClass')} error={err('productClass')} />
        <SelectField label="Service" required value={v.service} placeholder="Select service" options={SERVICES} onChange={pick('service')} error={err('service')} />
        <SelectField label="Class SubCategory" value={v.subCategory || NONE} options={optional(subCategoriesOf(v.productClass))} onChange={pick('subCategory')} disabled={!v.productClass} />
        <SelectField label="SubProduct" value={v.subProduct || NONE} options={optional(subProductsOf(v.productClass, v.subCategory))} onChange={pick('subProduct')} disabled={!v.productClass} />
        <SelectField label="Category" required value={v.category} placeholder="Select category" options={CATEGORIES} onChange={pick('category')} error={err('category')} />
        <SelectField label="Data Object" required value={v.dataObject} placeholder={v.productClass ? 'Select data object' : 'Choose a Product Class first'} options={dataObjectsOf(v.productClass)} onChange={pick('dataObject')} disabled={!v.productClass} error={err('dataObject')} />
        <TextField label="Code" required maxLength={30} value={v.code} placeholder="e.g. BNDBANKAFSBUY" disabled={codeLocked} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') })} error={err('code')} />
        <TextField label="Description" required maxLength={100} value={v.description} placeholder="e.g. Bond Bank AFS Buy" onChange={(e) => set({ description: e.target.value })} error={err('description')} />
      </>
    ),
    control: (
      <>
        <SelectField label="Legal Entity" required value={v.legalEntity} placeholder="Select legal entity" options={legalEntities()} onChange={pick('legalEntity')} error={err('legalEntity')} />
        <TextField label="Effective From" required type="date" value={v.effectiveFrom} onChange={(e) => set({ effectiveFrom: e.target.value })} error={err('effectiveFrom')} />
        <div className="rule-check">
          <Checkbox label="Relaxes a control" checked={Boolean(v.relaxes)} onChange={(e) => set({ relaxes: e.target.checked })} />
        </div>
        <TextField label="Expires" required={Boolean(v.relaxes)} type="date" value={v.expires} onChange={(e) => set({ expires: e.target.value })} error={err('expires')} />
        <div className="form-section__full">
          <TextField label="Reason / authority" maxLength={200} value={v.reason} placeholder="e.g. Finance memo FM-0211 of 22/10/2026" onChange={(e) => set({ reason: e.target.value })} error={err('reason')} />
        </div>
      </>
    ),
    conditions: (
      <div className="form-section__full">
        <ConditionsEditor value={v.conditions} dataObject={v.dataObject} onChange={(conditions) => set({ conditions })} error={err('conditions')} />
        <Reads rule={v} />
      </div>
    ),
  };
}

// The "Reads" sentence in a soft box
export function Reads({ rule, label = 'Reads' }) {
  const text = readsOf(rule);
  if (!text) return null;
  return (
    <p className="rule-reads">
      <b>{label}</b>
      <span>{text}</span>
    </p>
  );
}

// Type · Join · Expression grid; read-only when onChange is missing
export function ConditionsEditor({ value, dataObject, onChange, error }) {
  const [composing, setComposing] = useState(false);
  const editable = Boolean(onChange);
  const remove = (i) => onChange(normalizeConditions(value.filter((_, j) => j !== i)));
  return (
    <div className={`rule-conds${error ? ' has-error' : ''}`}>
      {editable && (
        <div className="rule-conds__bar">
          <button type="button" className="rule-link" disabled={!dataObject} title={dataObject ? undefined : 'Choose a Data Object first'} onClick={() => setComposing(true)}>
            <Plus size={14} />
            Add Item
          </button>
        </div>
      )}
      <table className="rule-conds__table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Join</th>
            <th>Expression</th>
            {editable && <th aria-label="Remove" />}
          </tr>
        </thead>
        <tbody>
          {value.map((c, i) => (
            <tr key={`${c.field}-${i}`}>
              <td>Condition</td>
              <td>
                <span className={`rule-join rule-join--${(i === 0 ? 'IF' : c.join).toLowerCase()}`}>{i === 0 ? 'IF' : c.join}</span>
              </td>
              <td className="rule-expr">{expression(c)}</td>
              {editable && (
                <td className="rule-conds__end">
                  <button type="button" className="rule-x" aria-label={`Remove ${expression(c)}`} onClick={() => remove(i)}>
                    <X size={14} />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {value.length === 0 && (
        <div className="rule-conds__empty">
          <Inbox size={22} strokeWidth={1.5} />
          <b>No Data</b>
          <span>{!editable ? 'No conditions.' : dataObject ? 'No conditions yet. Click + Add Item.' : 'Choose a Data Object first: it decides which fields you can use.'}</span>
        </div>
      )}
      {error && <p className="field__error">{error}</p>}
      {composing && <ComposeModal first={value.length === 0} dataObject={dataObject} onClose={() => setComposing(false)} onAdd={(c) => onChange(normalizeConditions([...value, c]))} />}
    </div>
  );
}

const BLANK_COND = { join: 'AND', fieldType: '', field: '', compareAgainst: 'VALUE', operator: '', value: ['', ''], secondaryField: '' };

// Compose New: add one condition
function ComposeModal({ first, dataObject, onClose, onAdd }) {
  const [c, setC] = useState({ ...BLANK_COND, join: first ? 'IF' : 'AND' });
  const [tried, setTried] = useState(false);
  const put = (patch) => setC((x) => ({ ...x, ...patch }));
  const field = findField(c.field);
  const fields = fieldsOf(dataObject, c.fieldType);
  const ops = c.fieldType ? operatorsFor(c.fieldType) : [];
  const multi = c.operator === 'in list';
  const two = c.operator === 'between';
  const listValues = field?.values;
  const values = multi ? c.value.filter(Boolean) : two ? c.value.slice(0, 2) : c.value.slice(0, 1);

  const errors = {};
  if (!c.fieldType) errors.fieldType = 'Field Type is required.';
  if (!c.field) errors.field = 'Primary Data Field is required.';
  if (!c.operator) errors.operator = 'Operator is required.';
  if (c.compareAgainst === 'VALUE') {
    if (!values.length || values.some((x) => x === '' || x == null)) errors.value = two ? 'Enter both values.' : 'Value is required.';
    else {
      const bad = values.map((x) => checkValue(c.field, x)).find(Boolean);
      if (bad) errors.value = bad;
      else if (two && Number(values[0]) > Number(values[1]) && field?.type !== 'Date') errors.value = 'The first value must be the smaller one.';
    }
  } else if (!c.secondaryField) errors.secondaryField = 'Secondary Data Field is required.';
  const err = (k) => (tried ? errors[k] : undefined);

  const out = () => {
    const num = field?.type === 'Amount' || field?.type === 'Number';
    return {
      join: first ? 'IF' : c.join,
      fieldType: c.fieldType,
      field: c.field,
      compareAgainst: c.compareAgainst,
      operator: c.operator,
      value: c.compareAgainst === 'VALUE' ? values.map((x) => (num ? Number(String(x).replace(/,/g, '')) : x)) : null,
      secondaryField: c.compareAgainst === 'SAME_DATA_FIELD' ? c.secondaryField : null,
    };
  };
  const add = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    onAdd(out());
    onClose();
  };
  const preview = c.field && c.operator ? expression({ ...out(), value: c.compareAgainst === 'VALUE' ? values.map((x) => x || '?') : null }) : '';
  const inputType = field?.type === 'Date' ? 'date' : field?.type === 'Amount' || field?.type === 'Number' ? 'text' : 'text';
  const example = field?.type === 'Amount' ? 'e.g. 1,000,000' : field?.type === 'Number' ? 'e.g. 90' : 'Enter a value';

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Compose New"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={add}>
            Add
          </Button>
        </>
      }
    >
      <div className="rule-compose">
        {first ? (
          <TextField label="Join Condition" required value="IF" disabled readOnly />
        ) : (
          <SelectField label="Join Condition" required value={c.join} options={['AND', 'OR']} onChange={(e) => put({ join: e.target.value })} />
        )}
        <SelectField label="Field Type" required value={c.fieldType} placeholder="Select field type" options={FIELD_TYPES.filter((t) => fieldsOf(dataObject, t).length)} onChange={(e) => put({ fieldType: e.target.value, field: '', operator: '', value: ['', ''], secondaryField: '' })} error={err('fieldType')} />
        <SelectField label="Primary Data Field" required value={c.field} placeholder={c.fieldType ? 'Select field' : 'Choose a Field Type first'} disabled={!c.fieldType} options={fields.map((f) => ({ value: f.key, label: f.label }))} onChange={(e) => put({ field: e.target.value, value: ['', ''], secondaryField: '' })} error={err('field')} />
        <SelectField label="Compare Against" required value={c.compareAgainst} options={[{ value: 'VALUE', label: 'VALUE' }, { value: 'SAME_DATA_FIELD', label: 'SAME_DATA_FIELD' }]} onChange={(e) => put({ compareAgainst: e.target.value, value: ['', ''], secondaryField: '' })} />
        <SelectField label="Operator" required value={c.operator} placeholder={c.fieldType ? 'Select operator' : 'Choose a Field Type first'} disabled={!c.fieldType} options={c.compareAgainst === 'SAME_DATA_FIELD' ? ops.filter((o) => o !== 'in list' && o !== 'between') : ops} onChange={(e) => put({ operator: e.target.value, value: ['', ''] })} error={err('operator')} />
        {c.compareAgainst === 'VALUE' ? (
          multi && listValues ? (
            <div className="field rule-compose__wide">
              <span className="field__label">
                Value<span className="field__req">*</span>
              </span>
              <div className="rule-chips" role="group" aria-label="Values">
                {listValues.map((x) => {
                  const on = c.value.includes(x);
                  return (
                    <button key={x} type="button" aria-pressed={on} className={`rule-chip${on ? ' is-on' : ''}`} onClick={() => put({ value: on ? c.value.filter((y) => y !== x) : [...c.value.filter(Boolean), x] })}>
                      {x}
                    </button>
                  );
                })}
              </div>
              {err('value') && <p className="field__error">{err('value')}</p>}
            </div>
          ) : listValues ? (
            <SelectField label="Value" required value={c.value[0]} placeholder="Select value" options={listValues} onChange={(e) => put({ value: [e.target.value] })} error={err('value')} />
          ) : two ? (
            <div className="rule-compose__pair">
              <TextField label="From" required type={inputType} value={c.value[0]} placeholder={example} disabled={!c.field} onChange={(e) => put({ value: [e.target.value, c.value[1]] })} error={err('value')} />
              <TextField label="To" required type={inputType} value={c.value[1]} placeholder={example} disabled={!c.field} onChange={(e) => put({ value: [c.value[0], e.target.value] })} />
            </div>
          ) : (
            <TextField label="Value" required type={inputType} value={c.value[0]} placeholder={multi ? 'e.g. 30, 60, 90' : example} disabled={!c.field} onChange={(e) => put({ value: multi ? e.target.value.split(',').map((s) => s.trim()) : [e.target.value] })} error={err('value')} />
          )
        ) : (
          <SelectField label="Secondary Data Field" required value={c.secondaryField} placeholder="Select field" disabled={!c.field} options={fields.filter((f) => f.key !== c.field).map((f) => ({ value: f.key, label: f.label }))} onChange={(e) => put({ secondaryField: e.target.value })} error={err('secondaryField')} />
        )}
        <p className="rule-reads rule-compose__wide">
          <b>Preview</b>
          <span className="rule-expr">{preview || '—'}</span>
        </p>
      </div>
    </Modal>
  );
}
