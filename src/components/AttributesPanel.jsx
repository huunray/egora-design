import DetailSection from './DetailSection.jsx';
import AttributeGrid from './AttributeGrid.jsx';
import KeyValueEditor from './KeyValueEditor.jsx';
import { attributesOf } from '../data/additionalInfo.js';

/**
 * The Additional information section on a legal entity's page: plain attribute / value pairs, like every other
 * record's. They're added and changed with Edit (AttributesEditor), never from here.
 */
export default function AttributesPanel({ entity }) {
  const records = attributesOf(entity.id);
  return (
    <DetailSection id="attributes" title="Additional information" description="Extra facts recorded for this entity.">
      <AttributeGrid items={records.map((a) => ({ label: a.attributeType, value: a.attributeValue }))} />
    </DetailSection>
  );
}

// The same pairs while editing: name / value rows with "+ Add attribute" and per-row remove
export function AttributesEditor({ rows, onChange, error }) {
  return (
    <div className="country-edit-extra">
      <h3>Additional information</h3>
      <KeyValueEditor rows={rows} onChange={onChange} keyPlaceholder="e.g. BIC_CODE" valuePlaceholder="e.g. GLOBUS33XXX" />
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

// Unnamed rows with a value are an error; fully empty rows are simply dropped on save
export const attributesError = (rows) => (rows.some((a) => !a.key.trim() && a.value.trim()) ? 'Give every attribute a name.' : undefined);
export const cleanAttributes = (rows) => rows.filter((a) => a.key.trim()).map((a) => ({ key: a.key.trim(), value: a.value.trim() }));
