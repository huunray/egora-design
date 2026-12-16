import { forwardRef, useId } from 'react';

import './TextField.css';
import InfoTip from './InfoTip.jsx';
import { expandAcronyms } from '../utils/fieldText.js';

// Multi-line field styled like TextField (shares its stylesheet).
const TextAreaField = forwardRef(function TextAreaField({ label, required, error, rows = 4, info, ...props }, ref) {
  const id = useId();
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      {label && (
        <label className="field__label" htmlFor={id}>
          {expandAcronyms(label)}
          {required && <span className="field__req">*</span>}
        {info && (
          <InfoTip text={info} label={label} />
        )}
        </label>
      )}
      <textarea
        ref={ref}
        id={id}
        className="field__input field__textarea"
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error && <p className="field__error">{error}</p>}
    </div>
  );
});

export default TextAreaField;
