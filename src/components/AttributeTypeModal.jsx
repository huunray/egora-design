import { useState } from 'react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import Callout from './Callout.jsx';
import { FORMATS, addAttributeType, isTypeCodeTaken } from '../data/additionalInfo.js';

/**
 * "Define new additional information type": a small pop-up on the Additional Information form. Saving adds the
 * type to the list and hands it back so the form can select it. Format and example are a proposed addition.
 */
export default function AttributeTypeModal({ open, onClose, onCreated }) {
  const [v, setV] = useState({ code: '', description: '', format: 'any', example: '' });
  const [errors, setErrors] = useState({});

  const set = (k, val) => {
    setV((s) => ({ ...s, [k]: val }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const close = () => {
    setV({ code: '', description: '', format: 'any', example: '' });
    setErrors({});
    onClose();
  };

  const save = () => {
    const e = {};
    if (!v.code.trim()) e.code = 'Enter a type code.';
    else if (!/^[A-Z][A-Z0-9_]*$/.test(v.code.trim())) e.code = 'Use capital letters, digits and underscores only.';
    else if (isTypeCodeTaken(v.code)) e.code = `${v.code.trim()} already exists.`;
    if (!v.description.trim()) e.description = 'Enter a description.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const t = addAttributeType(v);
    onCreated(t);
    close();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      size="md"
      title="Define new additional information type"
      description="The new type is added to the list and selected on the form."
      actions={
        <>
          <Button variant="neutral" block={false} onClick={close}>
            Cancel
          </Button>
          <Button block={false} onClick={save}>
            Save type
          </Button>
        </>
      }
    >
      <div className="ai-type-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && (e.preventDefault(), save())}>
        <TextField label="Type Code" required value={v.code} onChange={(e) => set('code', e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))} error={errors.code} placeholder="e.g. DUNS_NUMBER" />
        <TextField label="Description" required value={v.description} onChange={(e) => set('description', e.target.value)} error={errors.description} placeholder="e.g. D-U-N-S business identifier" />
        <SelectField label="Value Format" value={v.format} onChange={(e) => set('format', e.target.value)} options={FORMATS.map((f) => ({ value: f.id, label: f.label }))} />
        <TextField label="Example Value" value={v.example} onChange={(e) => set('example', e.target.value)} placeholder="Shown as the placeholder on the form" />
        <Callout tone="info">Format and example are a proposed addition — they aren’t part of the original type definition.</Callout>
      </div>
    </Modal>
  );
}
