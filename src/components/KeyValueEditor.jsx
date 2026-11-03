import { Plus, X } from 'lucide-react';
import { useAppVersion } from '../state/appVersion.js';
import './KeyValueEditor.css';

// Editable list of { key, value } rows with "+ Add" and per-row remove.
export default function KeyValueEditor({ rows, onChange, addLabel = 'Add attribute', keyPlaceholder = 'Name', valuePlaceholder = 'Value' }) {
  const update = (i, field, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [field]: v } : r)));
  const remove = (i) => onChange(rows.filter((_, j) => j !== i));
  const compact = useAppVersion() === 'v2';
  const add = () => onChange([...rows, { key: '', value: '' }]);

  return (
    <div className="kv">
      {rows.length > 0 && (
        <div className="kv__rows">
          {rows.map((r, i) => (
            <div key={i} className="kv__row">
              <input className="field__input kv__input" value={r.key} placeholder={keyPlaceholder} aria-label={`Attribute ${i + 1} name`} onChange={(e) => update(i, 'key', e.target.value)} />
              <input className="field__input kv__input" value={r.value} placeholder={valuePlaceholder} aria-label={`Attribute ${i + 1} value`} onChange={(e) => update(i, 'value', e.target.value)} />
              <button type="button" className="kv__remove" aria-label={`Remove attribute ${i + 1}`} onClick={() => remove(i)}>
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="kv__add" onClick={add} aria-label={addLabel} title={addLabel}>
        <Plus size={15} />
        {!compact && addLabel}
      </button>
    </div>
  );
}
