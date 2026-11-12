import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bot, FileText } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import FormButtons from '../components/FormButtons.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import RuleAssistant from '../components/RuleAssistant.jsx';
import { cascade, ruleFields } from '../components/RuleComposer.jsx';
import { BLANK_RULE, RULES_BASE, createRule, fieldsOf, normalizeConditions, rulePath, validateRule } from '../data/rulesEngine.js';
import { CURRENT_USER } from '../data/mockData.js';
import './AccountingPages.css';
import './RulesPages.css';

const MODES = [
  { value: 'basic', label: 'Basic', icon: FileText },
  { value: 'advanced', label: 'Advanced', icon: Bot },
];

// Configuration › Rules Engine › New: fill the form (Basic) or describe the rule to the assistant (Advanced)
export default function RuleNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'advanced' ? 'advanced' : 'basic';
  const { wide, toggle } = useWideLayout();
  const [v, setV] = useState(BLANK_RULE);
  const [tried, setTried] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const set = (patch) => setV((x) => cascade(x, patch));
  const errors = validateRule(v);
  const ready = Object.keys(errors).length === 0;
  const err = (k) => (tried ? errors[k] : undefined);
  const fields = ruleFields({ v, set, err });
  const dirty = JSON.stringify(v) !== JSON.stringify(BLANK_RULE);
  const setMode = (m) => setParams(m === 'advanced' ? { mode: m } : {}, { replace: true });

  // Tab quick-fill: once the fields are filled, add one condition on the data object's first list field
  const latest = useRef(v);
  latest.current = v;
  useEffect(() => {
    const onFill = () => {
      const x = latest.current;
      if (x.conditions.length || !x.dataObject) return;
      const f = fieldsOf(x.dataObject, 'List')[0];
      if (!f) return;
      const c = { join: 'IF', fieldType: f.type, field: f.key, compareAgainst: 'VALUE', operator: '=', value: [f.values?.[0] ?? ''], secondaryField: null };
      setV((s) => ({ ...s, conditions: normalizeConditions([c]) }));
    };
    window.addEventListener('egora:quickfill', onFill);
    return () => window.removeEventListener('egora:quickfill', onFill);
  }, []);

  const done = (code, submit) => {
    toast(submit ? `${code} saved and sent for approval. Someone other than ${CURRENT_USER.name} must approve it.` : `${code} saved as a draft.`);
    navigate(rulePath(code));
  };
  const save = (submit) => {
    setTried(true);
    const errs = validateRule(v, { draft: !submit });
    if (Object.keys(errs).length) return toast(Object.values(errs)[0], { tone: 'warning' });
    const r = createRule(v, { submit });
    if (!r.ok) return toast(r.error, { tone: 'warning' });
    done(r.code, submit);
  };

  return (
    <div className="acc-page">
      <PageHeader
        backTo={RULES_BASE}
        title="New rule"
        actions={
          <div className="rule-head-actions">
            <SegmentedControl label="How to create the rule" size="sm" options={MODES} value={mode} onChange={setMode} />
            {mode === 'basic' && toggle}
          </div>
        }
      />

      {mode === 'advanced' ? (
        <RuleAssistant />
      ) : (
        <FormLayout
          wide={wide}
          onSubmit={(e) => {
            e.preventDefault();
            save(true);
          }}
          note={
            <>
              Fields marked <span className="field__req">*</span> are required · Submit sends the rule for approval by a second person
            </>
          }
          actions={
            <FormButtons ready={ready} onCancel={() => (dirty ? setLeaving(true) : navigate(RULES_BASE))} onDraft={() => save(false)} />
          }
        >
          <FormSection row={1} col={1} title="Basic Information" fold={false}>
            {fields.basic}
          </FormSection>
          <FormSection row={1} col={2} title="Control" fold={false}>
            {fields.control}
          </FormSection>
          <FormSection row={3} title="Conditions" fold={false}>
            {fields.conditions}
          </FormSection>
        </FormLayout>
      )}

      <ConfirmDialog
        open={leaving}
        tone="danger"
        title="Discard unsaved changes?"
        message="This rule hasn’t been saved."
        confirmLabel="Discard changes"
        onCancel={() => setLeaving(false)}
        onConfirm={() => navigate(RULES_BASE)}
      />
    </div>
  );
}
