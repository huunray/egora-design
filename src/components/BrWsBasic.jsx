import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import Button from './Button.jsx';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import SelectField from './SelectField.jsx';
import { DOMAINS, MODULES, OWNERS, TIERS, ruleInfoOf, updateRuleInfo } from '../data/businessRules.js';

/*
 * Rule workspace › Basic Information: the New rule pop-up's fields, as input fields. Save writes them back to the
 * rule, so the builder, the vocabulary and every tab follow (a new calling module brings its own fields and Product
 * class values). Read-only (disabled) while the rule is locked or for a role that can't author.
 */
export function BasicInfoTab({ rule, canChange, onBuildWithAi }) {
  const saved = ruleInfoOf(rule);
  const [form, setForm] = useState(saved);
  const [error, setError] = useState(null);
  const [base, setBase] = useState(JSON.stringify(saved));
  // the rule changed elsewhere (e.g. after Save) and nothing is being typed: show the saved values
  if (JSON.stringify(saved) !== base) {
    const dirtyNow = JSON.stringify(form) !== base;
    setBase(JSON.stringify(saved));
    if (!dirtyNow) setForm(saved);
  }
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const put = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = () => {
    const res = updateRuleInfo(rule.key, form);
    if (!res.ok) return setError(res.error);
    setError(null);
  };
  const off = !canChange;

  return (
    <div className="br-basic">
      <div className="br-basic__head">
        <h3 className="br-basic__title">Basic Information</h3>
        <span className="br-basic__btns">
          {onBuildWithAi && !dirty && (
            <Button variant="soft" block={false} className="br-btn-sm" onClick={onBuildWithAi}>
              <Sparkles size={13} />
              Build it with AI
            </Button>
          )}
          {dirty && (
            <>
              <Button variant="neutral" block={false} className="br-btn-sm" onClick={() => (setForm(saved), setError(null))}>
                Discard
              </Button>
              <Button block={false} className="br-btn-sm" onClick={save}>
                Save
              </Button>
            </>
          )}
        </span>
      </div>
      {error && <p className="br-modal-error">{error}</p>}
      <div className="br-basic__form">
        <TextField label="Rule name" required value={form.name} disabled={off} onChange={put('name')} />
        <TextField label="Rule key" required value={form.key} disabled readOnly tabIndex={-1} />
        <SelectField label="Domain (category)" required options={DOMAINS} value={form.domain} disabled={off} onChange={put('domain')} />
        <SelectField label="Calling module" required options={MODULES} value={form.module} disabled={off} onChange={put('module')} />
        <div className="br-basic__wide">
          <TextAreaField label="The question it answers" required rows={2} value={form.question} disabled={off} onChange={put('question')} />
        </div>
        <div className="br-basic__half">
          <TextField label="Outputs" required value={form.outputs} disabled={off} onChange={put('outputs')} />
        </div>
        <SelectField label="Default tier" required options={TIERS.map((t) => ({ value: String(t.value), label: `${t.label} · ${t.help}` }))} value={String(form.tier)} disabled={off} onChange={(e) => setForm((f) => ({ ...f, tier: Number(e.target.value) }))} />
        <SelectField label="Business owner" required options={OWNERS} value={form.owner} disabled={off} onChange={put('owner')} />
      </div>
    </div>
  );
}
