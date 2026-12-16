import { chipText } from '../utils/chipCase.js';
import './Badge.css';

export default function Badge({ children, dot = true }) {
  return (
    <span className="badge">
      {dot && <span className="badge__dot" />}
      {chipText(children)}
    </span>
  );
}
