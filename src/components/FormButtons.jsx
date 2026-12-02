import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import Button from './Button.jsx';
import { useToast } from './Toast.jsx';

/**
 * The standard form footer: Cancel · Save as draft (secondary) · Submit (primary).
 * Save as draft and Submit stay greyed out until the form is complete (`ready`).
 */
export default function FormButtons({ onCancel, onDraft, ready, submitLabel = 'Submit', draftLabel = 'Save as draft', disabled = false, locked = false }) {
  return (
    <>
      {onCancel && (
        <Button type="button" variant="outline" block={false} onClick={onCancel}>
          Cancel
        </Button>
      )}
      {onDraft && (
        <Button type="button" variant="neutral" block={false} disabled={!ready || disabled} onClick={onDraft}>
          {draftLabel}
        </Button>
      )}
      <Button type="submit" block={false} disabled={!ready || disabled || locked}>
        {submitLabel}
      </Button>
    </>
  );
}

/* ---------- drafts for forms without a draft state of their own ---------- */

// address (path + query) → saved form values; a draft opens again the next time that form is opened.
// The query is part of the key: /deals/new?product=FX and ?product=MM, or a contact opened from two entities, are different forms.
const drafts = new Map();
const copy = (v) => JSON.parse(JSON.stringify(v));

/**
 * Save as draft for a form page: returns save() which keeps the values for this address. When the form opens
 * again, the draft is put back (once) and a toast says so.
 */
export function useFormDraft(values, setValues) {
  const { pathname, search } = useLocation();
  const address = pathname + search;
  const toast = useToast();
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const d = drafts.get(address);
    if (!d) return;
    drafts.delete(address);
    setValues(d);
    toast('Draft restored');
  }, [address, setValues, toast]);
  return () => {
    drafts.set(address, copy(values));
    toast('Draft saved. It opens again the next time you come back to this form.');
  };
}
