import { useState } from 'react';
import { Link2 } from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import SelectField from './SelectField.jsx';
import { Reads } from './RuleComposer.jsx';
import { attachableForBook, ruleStatus, shownVersion, useRules } from '../data/rulesEngine.js';
import { eventTypes } from '../data/accounting.js';

/**
 * Attach rule (Accounting Books): pick the accounting event and an Active Account Rule that fits the book's
 * trading books. onAttach({ context, code }) returns { ok, error }.
 */
export default function RuleAttachModal({ onClose, productCategories = [], onAttach }) {
  useRules();
  const [context, setContext] = useState('');
  const [code, setCode] = useState('');
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const { offered, waiting } = attachableForBook(productCategories);
  const rule = offered.find((r) => r.code === code);
  const attach = () => {
    setTried(true);
    if (!context || !code) return;
    const r = onAttach({ context, code });
    if (r?.ok === false) return setError(r.error);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      icon={Link2}
      size="md"
      title="Attach rule"
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={attach}>
            Attach
          </Button>
        </>
      }
    >
      <div className="rule-compose">
        <SelectField label="Accounting event" required value={context} placeholder="Select accounting event" options={eventTypes()} onChange={(e) => (setContext(e.target.value), setError(''))} error={tried && !context ? 'Accounting event is required.' : undefined} />
        <SelectField
          label="Rule"
          required
          value={code}
          placeholder={offered.length ? 'Select rule' : 'No active Account Rule fits'}
          options={offered.map((r) => ({ value: r.code, label: `${r.code} — ${shownVersion(r).data.description}` }))}
          onChange={(e) => (setCode(e.target.value), setError(''))}
          error={(tried && !code ? 'Rule is required.' : undefined) || error || undefined}
        />
        {rule && (
          <div className="rule-compose__wide">
            <Reads rule={shownVersion(rule).data} />
          </div>
        )}
        {waiting.length > 0 && (
          <p className="rule-note rule-compose__wide">
            Not offered until approved: {waiting.map((r) => `${r.code} (${ruleStatus(r)})`).join(', ')}
          </p>
        )}
      </div>
    </Modal>
  );
}
