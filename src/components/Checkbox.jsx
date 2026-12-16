import './Checkbox.css';
import { expandAcronyms } from '../utils/fieldText.js';

export default function Checkbox({ label, ...props }) {
  return (
    <label className="check">
      <input type="checkbox" {...props} />
      <span>{expandAcronyms(label)}</span>
    </label>
  );
}
