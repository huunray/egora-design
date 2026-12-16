import { useId } from 'react';
import './ToggleField.css';
import { expandAcronyms } from '../utils/fieldText.js';

// On/off switch with a label, for boolean settings.
export default function ToggleField({ label, checked, onChange, disabled }) {
  const id = useId();
  return (
    <div className="toggle-field">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className={`toggle${checked ? ' is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="toggle__knob" />
      </button>
      <label htmlFor={id} className="toggle-field__text">
        <span className="toggle-field__label">{expandAcronyms(label)}</span>
      </label>
    </div>
  );
}
