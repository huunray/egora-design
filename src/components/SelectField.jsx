import { useId } from 'react';

import Dropdown from './Dropdown.jsx';
import './TextField.css';
import InfoTip from './InfoTip.jsx';
import { expandAcronyms } from '../utils/fieldText.js';

// A dropdown field styled like TextField (shares its stylesheet). options: strings or { value, label }.
// clearable: the empty option can be picked again (e.g. "Bank policy: …"); info: an ⓘ by the label whose tooltip explains the field.
// onChange gets an event-like { target: { value } } as before. The list is the app's own (Dropdown.jsx), not the browser's.
export default function SelectField({ label, hint, options, placeholder = 'Select…', required, error, info, clearable = false, value, onChange, disabled, id: given, name, title, searchable, 'aria-label': ariaLabel }) {
  const autoId = useId();
  const id = given ?? autoId;
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label className="field__label" id={`${id}-label`} htmlFor={id}>
        {expandAcronyms(label)}
        {required && <span className="field__req">*</span>}
        {info && (
          <InfoTip text={info} label={label} />
        )}
      </label>
      <div className="field__control">
        <Dropdown
          id={id}
          name={name}
          value={value}
          options={(options ?? []).map((o) => (typeof o === 'string' || typeof o === 'number' ? { value: String(o), label: String(o) } : o))}
          placeholder={placeholder}
          clearable={clearable}
          required={required}
          disabled={disabled}
          invalid={Boolean(error)}
          title={title}
          searchable={searchable}
          ariaLabel={ariaLabel}
          className="field__input field__select"
          onChange={(v) => onChange?.({ target: { value: v, name }, currentTarget: { value: v, name } })}
        />
      </div>
      {error ? <p className="field__error">{error}</p> : hint ? <p className="field__hint">{hint}</p> : null}
    </div>
  );
}
