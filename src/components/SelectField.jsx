import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import './TextField.css';

// Native select styled like TextField (shares its stylesheet). options: strings or { value, label }.
export default function SelectField({ label, options, placeholder = 'Select…', required, error, ...props }) {
  const id = useId();

  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label className="field__label" htmlFor={id}>
        {label}
        {required && <span className="field__req">*</span>}
      </label>
      <div className="field__control">
        <select id={id} className="field__input field__select" required={required} aria-invalid={error ? true : undefined} {...props}>
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((o) => {
            const { value, label, disabled } = typeof o === 'string' ? { value: o, label: o } : o;
            return (
              <option key={value} value={value} disabled={disabled}>
                {label}
              </option>
            );
          })}
        </select>
        <ChevronDown className="field__chevron" size={16} />
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}
