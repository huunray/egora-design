import { useId, useState } from 'react';

import DatePicker from './DatePicker.jsx';
import './TextField.css';
import InfoTip from './InfoTip.jsx';
import { expandAcronyms } from '../utils/fieldText.js';

export default function TextField({ label, type = 'text', required, error, inputRef, info, ...props }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  // a description or a comment is always a text area on a row of its own (15 Dec 2026)
  const isDescription = type === 'text' && typeof label === 'string' && /(description|comments?|notes?|remarks?|narrative)$/i.test(label.trim());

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
        {type === 'date' ? (
          // the app's own date picker (DatePicker.jsx), not the browser's
          <DatePicker
            id={id}
            name={props.name}
            value={props.value}
            min={props.min}
            max={props.max}
            disabled={props.disabled}
            readOnly={props.readOnly}
            required={required}
            invalid={Boolean(error)}
            placeholder={props.placeholder}
            ariaLabel={props['aria-label']}
            onChange={(v) => props.onChange?.({ target: { value: v, name: props.name }, currentTarget: { value: v, name: props.name } })}
          />
        ) : isDescription ? (
          <textarea ref={inputRef} id={id} className="field__input field__textarea" rows={3} required={required} aria-invalid={error ? true : undefined} {...props} />
        ) : (
          <input ref={inputRef} id={id} className="field__input" type={isPassword && visible ? 'text' : type} required={required} aria-invalid={error ? true : undefined} {...props} />
        )}
        {isPassword && (
          <button type="button" className="field__toggle" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Hide password' : 'Show password'}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" />
              <circle cx="12" cy="12" r="3" />
              {!visible && <path d="M3 3l18 18" />}
            </svg>
          </button>
        )}
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}
