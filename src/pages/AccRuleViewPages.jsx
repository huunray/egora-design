import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, BookCopy, FileText, Pencil, Plus, SearchX, Send, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Callout from '../components/Callout.jsx';
import EmptyState from '../components/EmptyState.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { AccApprovalBanner } from '../components/AccShared.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { useToast } from '../components/Toast.jsx';
import {
  BOOK_MAPPING_NEW, RULE_MAPPING_NEW, RULE_NEW, accountName, accountingType, approveRule, bookMappingPath, bookName, canConfigure, dateTime, deleteRule, findAccount, holidayText, orgName, rejectRule,
  ruleDefinitionPath, ruleMappingPath, ruleReady, saveBookMappings, saveRuleDefinition, saveRuleLines, submitRule, tabPath, useAccounting, validateRuleDefinition,
} from '../data/accounting.js';
import {
  bookMappingErrors, bookMappingFields, cleanLine, cleanMapping, definitionFields, definitionFormOf, lineErrors, lineFormOf, mappingFields, mappingFormOf,
} from './AccRuleCreatePages.jsx';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './AccountingPages.css';
import './AccSetup.css';
import './AccRules.css';

// Configuration › Accounting › Accounting Rules: the minimal view screen of each tab's record — list on the left, details on the
// right. Edit happens in place: the details box turns into the record's New fields, with Save / Cancel in the header.
const POLARITY = { '+': '+ (Positive)', '−': '− (Negative)' };
const ruleLink = (r) => (
  <Link to={ruleDefinitionPath(r.id)} className="acc-bk-a">
    {r.id} · {r.name}
  </Link>
);
const archived = (r) => (r.status === 'Archived' ? 'Archived rules can’t be edited.' : undefined);

// Edit state for one record: `form` is null while viewing. ?edit=1 (the tables' Edit) opens straight into it.
function useInlineEdit(id, formOf, canEdit) {
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState(null);
  const [tried, setTried] = useState(false);
  const start = () => {
    setForm(formOf());
    setTried(false);
  };
  useEffect(() => {
    setForm(null);
    if (params.get('edit') === '1') {
      if (canEdit) start();
      setParams({}, { replace: true });
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return { form, editing: Boolean(form), tried, setTried, start, cancel: () => setForm(null), set: (patch) => setForm((f) => ({ ...f, ...patch })) };
}

function RuleItemView({ kind, back, newTo, items, current, search, itemTitle, itemSubtitle, pathOf, edit, editBlocked, onSave, editFields, headerExtra, banner, hero, fields, recycle }) {
  const navigate = useNavigate();
  const { role } = useAccounting();
  const admin = canConfigure(role);
  const [q, setQ] = useState('');
  const [asking, setAsking] = useState(false);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter((x) => !s || search(x).toLowerCase().includes(s));
  }, [items, q, search]);
  // with hundreds in the list, bring the open record into sight
  useEffect(() => {
    const el = document.querySelector('.country-mini__list .is-current');
    const list = el?.closest('.country-mini__list');
    if (list) list.scrollTop += el.getBoundingClientRect().top - list.getBoundingClientRect().top - (list.clientHeight - el.clientHeight) / 2;
  }, [current?.id]);

  if (!current) {
    return (
      <div className="acc-page country-page">
        <PageHeader backTo={back} title={kind} />
        <Panel>
          <EmptyState icon={SearchX} title={`${kind} not found`} description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  return (
    <div className="acc-page country-page">
      <PageHeader
        backTo={back}
        title={
          <span className="page-header__title-combo">
            {kind}
            {admin && !edit.editing && (
              <IconButton label={`New ${kind.toLowerCase()}`} variant="ghost" className="page-header__title-add" onClick={() => navigate(newTo)}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={
          admin && (
            <div className="country-actions">
              {edit.editing ? (
                <>
                  <Button block={false} variant="neutral" className="btn--sm" onClick={edit.cancel}>
                    Cancel
                  </Button>
                  <Button block={false} className="btn--sm" onClick={onSave}>
                    Save
                  </Button>
                </>
              ) : (
                <>
                  <Button block={false} className="btn--sm" disabled={Boolean(editBlocked)} title={editBlocked} onClick={edit.start}>
                    <Pencil size={14} />
                    Edit
                  </Button>
                  {headerExtra}
                </>
              )}
            </div>
          )
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label={kind}>
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => {
              const on = x.id === current.id;
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${on ? ' is-current' : ''}`} aria-current={on ? 'true' : undefined} onClick={() => navigate(pathOf(x))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{itemTitle(x)}</span>
                    </span>
                    <span className="picker__subtitle">{itemSubtitle(x)}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={current.id}>
          {edit.editing ? (
            <DetailSection title={`Edit ${kind.toLowerCase()}`}>
              <div className="country-edit">{editFields}</div>
            </DetailSection>
          ) : (
            <>
              <RecordHero {...hero} />
              {banner}
              <DetailSection title={`${kind} Details`} fields={fields} />
              {admin && (
                <section className="country-danger">
                  <div>
                    <b>Recycle this {kind.toLowerCase()}</b>
                    <small>Recycles the {kind.toLowerCase()}. This can’t be undone.</small>
                  </div>
                  <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => setAsking(true)}>
                    <Trash2 size={14} />
                    Recycle
                  </Button>
                </section>
              )}
            </>
          )}
          {/* a posting line or book mapping shows the history of the rule it belongs to */}
          <RecordActivity items={toTimelineItems((current.rule ?? current).activity ?? [], dateTime)} />
        </div>
      </div>

      <ConfirmDialog
        open={asking}
        title={`Recycle ${itemTitle(current)}?`}
        message="This can’t be undone."
        confirmLabel="Recycle"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          recycle();
        }}
      />
    </div>
  );
}

/* ---------- Rule Definition ---------- */

export function RuleDefinitionViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { rules } = useAccounting();
  const back = tabPath('rules', '&view=definition');
  const rule = rules.find((r) => r.id === id);
  const edit = useInlineEdit(id, () => definitionFormOf(rule), rule && !archived(rule));
  const errors = edit.editing ? validateRuleDefinition(edit.form, rule.id) : {};
  const pending = rule?.status === 'Pending approval' ? { type: 'submit', by: rule.submittedBy ?? rule.createdBy, at: rule.updatedAt } : null;
  const rejected = rule?.status === 'Rejected' ? rule.activity.find((a) => a.action === 'Rejected') : null;

  const save = () => {
    edit.setTried(true);
    if (Object.keys(errors).length) return;
    saveRuleDefinition(edit.form, rule.id);
    toast('Rule definition saved.');
    edit.cancel();
  };
  const submit = () => {
    const r = submitRule(rule.id);
    if (!r.ok) return toast(r.error, { tone: 'warning' });
    toast(`${rule.name} sent for approval.`);
  };

  return (
    <RuleItemView
      kind="Rule Definition"
      back={back}
      newTo={RULE_NEW}
      items={rules}
      current={rule}
      search={(r) => `${r.id} ${r.name}`}
      itemTitle={(r) => r.name}
      itemSubtitle={(r) => `${r.id} · ${orgName(r.processingOrg)} · ${r.currency}`}
      pathOf={(r) => ruleDefinitionPath(r.id)}
      edit={edit}
      editBlocked={rule && archived(rule)}
      onSave={save}
      editFields={edit.editing && definitionFields({ form: edit.form, set: edit.set, err: (k) => (edit.tried ? errors[k] : undefined), rule })}
      headerExtra={
        rule && (rule.status === 'Draft' || rule.status === 'Rejected') && (
          <Button block={false} variant="neutral" className="btn--sm" disabled={!ruleReady(rule)} title={ruleReady(rule) ? undefined : 'Map both polarities of each event and add a book mapping first.'} onClick={submit}>
            <Send size={14} />
            Submit for approval
          </Button>
        )
      }
      banner={
        rule && (
          <>
            <AccApprovalBanner subject="rule activation" name={rule.name} pending={pending} rejected={rejected} onApprove={() => approveRule(rule.id)} onReject={(reason) => rejectRule(rule.id, reason)} />
            {rule.status === 'Archived' && <Callout tone="info" title="Archived">This rule no longer fires. Its postings stay.</Callout>}
          </>
        )
      }
      hero={rule && { visual: <FileText size={26} strokeWidth={1.7} />, tag: rule.id, title: rule.name, status: rule.status }}
      fields={
        rule && [
          ['Rule Name', rule.name],
          ['Rule ID', rule.id],
          ['Processing Org', orgName(rule.processingOrg)],
          ['Currency', rule.currency],
          ['Holiday', holidayText(rule.holiday)],
          ['Reversal Rule', rule.reversalRule],
          ['Adjust Days', rule.adjustDays || '—'],
          ['Status', <StatusPill key="s" status={rule.status} />],
          ['Created', `${dateTime(rule.createdAt)} · ${rule.createdBy}`],
          ['Last updated', dateTime(rule.updatedAt)],
        ]
      }
      recycle={() => {
        const r = deleteRule(rule.id);
        if (!r.ok) return toast(r.error, { tone: 'warning' });
        toast(`${rule.name} recycled.`);
        navigate(back);
      }}
    />
  );
}

/* ---------- Rule Mapping: one posting line ---------- */

export function RuleMappingViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { rules, events } = useAccounting();
  const back = tabPath('rules', '&view=mapping');
  const lines = useMemo(() => rules.flatMap((r) => r.lines.map((l) => ({ ...l, rule: r }))), [rules]);
  const line = lines.find((l) => l.id === id);
  const label = (l) => `${l.event} ${l.polarity}`;
  const edit = useInlineEdit(id, () => lineFormOf(line), line && !archived(line.rule));
  const errors = edit.editing ? lineErrors(edit.form, line.rule) : {};

  const save = () => {
    edit.setTried(true);
    if (Object.keys(errors).length) return;
    const r = saveRuleLines(line.rule.id, line.rule.lines.map((l) => (l.id === line.id ? cleanLine(edit.form) : l)), { oneAtATime: true });
    if (!r.ok) return toast(r.error, { tone: 'warning' });
    toast('Rule mapping saved.');
    edit.cancel();
  };
  const editFields = edit.editing && mappingFields({ line: edit.form, set: edit.set, err: (k) => (edit.tried ? errors[k] : undefined), rules, events, lockRule: true });

  return (
    <RuleItemView
      kind="Rule Mapping"
      back={back}
      newTo={line ? `${RULE_MAPPING_NEW}?rule=${line.rule.id}` : RULE_MAPPING_NEW}
      items={lines}
      current={line}
      search={(l) => `${l.rule.id} ${l.rule.name} ${l.event} ${accountName(l.debitAccount)} ${accountName(l.creditAccount)}`}
      itemTitle={(l) => `${label(l)} · ${l.rule.name}`}
      itemSubtitle={(l) => `${accountName(l.debitAccount)} → ${accountName(l.creditAccount)}`}
      pathOf={(l) => ruleMappingPath(l.id)}
      edit={edit}
      editBlocked={line && archived(line.rule)}
      onSave={save}
      editFields={
        editFields && (
          <>
            {editFields.posting}
            <div className="acc-rl-legcol">
              <h3>Debit Leg</h3>
              {editFields.debit}
            </div>
            <div className="acc-rl-legcol">
              <h3>Credit Leg</h3>
              {editFields.credit}
            </div>
          </>
        )
      }
      hero={line && { visual: <ArrowLeftRight size={26} strokeWidth={1.7} />, tag: label(line), title: line.rule.name, status: line.rule.status }}
      fields={
        line && [
          ['Rule', ruleLink(line.rule), { wide: true }],
          ['Event', line.event],
          ['Polarity', POLARITY[line.polarity] ?? line.polarity],
          ['Debit Account Type', accountingType(findAccount(line.debitAccount)) || '—'],
          ['Debit Account', accountName(line.debitAccount)],
          ['Credit Account Type', accountingType(findAccount(line.creditAccount)) || '—'],
          ['Credit Account', accountName(line.creditAccount)],
        ]
      }
      recycle={() => {
        const r = saveRuleLines(line.rule.id, line.rule.lines.filter((l) => l.id !== line.id), { oneAtATime: true });
        if (!r.ok) return toast(r.error, { tone: 'warning' });
        toast(`${label(line)} removed from ${line.rule.name}.`);
        navigate(back);
      }}
    />
  );
}

/* ---------- Book Mapping ---------- */

export function BookMappingViewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { rules, books } = useAccounting();
  const back = tabPath('rules', '&view=books');
  const mappings = useMemo(() => rules.flatMap((r) => r.bookMappings.map((m) => ({ ...m, rule: r }))), [rules]);
  const m = mappings.find((x) => x.id === id);
  const edit = useInlineEdit(id, () => mappingFormOf(m), m && !archived(m.rule));
  const errors = edit.editing ? bookMappingErrors(edit.form, m.rule) : {};

  const save = () => {
    edit.setTried(true);
    if (Object.keys(errors).length) return;
    saveBookMappings(m.rule.id, m.rule.bookMappings.map((x) => (x.id === m.id ? cleanMapping(edit.form) : x)));
    toast('Book mapping saved.');
    edit.cancel();
  };

  return (
    <RuleItemView
      kind="Book Mapping"
      back={back}
      newTo={m ? `${BOOK_MAPPING_NEW}?rule=${m.rule.id}` : BOOK_MAPPING_NEW}
      items={mappings}
      current={m}
      search={(x) => `${x.name} ${x.rule.id} ${x.rule.name} ${bookName(x.bookId)} ${x.product} ${x.sdf}`}
      itemTitle={(x) => x.name}
      itemSubtitle={(x) => `${bookName(x.bookId)} · ${x.product} · Priority ${x.priority}`}
      pathOf={(x) => bookMappingPath(x.id)}
      edit={edit}
      editBlocked={m && archived(m.rule)}
      onSave={save}
      editFields={edit.editing && bookMappingFields({ m: edit.form, set: edit.set, err: (k) => (edit.tried ? errors[k] : undefined), rules, books, lockRule: true })}
      hero={m && { visual: <BookCopy size={26} strokeWidth={1.7} />, title: m.name, subtitle: bookName(m.bookId), status: m.rule.status }}
      fields={
        m && [
          ['Book Mapping Name', m.name, { wide: true }],
          ['Rule', ruleLink(m.rule), { wide: true }],
          ['Accounting Book', bookName(m.bookId)],
          ['Product Type', m.product],
          ['Static Data Filter', m.sdf || '—'],
          ['Priority', m.priority],
        ]
      }
      recycle={() => {
        saveBookMappings(m.rule.id, m.rule.bookMappings.filter((x) => x.id !== m.id));
        toast(`${m.name} recycled.`);
        navigate(back);
      }}
    />
  );
}
