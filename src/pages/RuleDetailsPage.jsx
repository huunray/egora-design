import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Boxes, Check, GitBranch, Layers, ListChecks, Pause, Pencil, Play, Plus, SearchX, Send, Trash2, Workflow, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Callout from '../components/Callout.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { useToast } from '../components/Toast.jsx';
import { ConditionsEditor, Reads, cascade, ruleFields } from '../components/RuleComposer.jsx';
import { useRuleActions } from './RulesListPage.jsx';
import {
  ATTACH_POINT, RULES_BASE, RULE_NEW, attachmentsOf, dateTime, diffVersions, discardDraft, liveVersion, openVersion, ruleFormOf, rulePath,
  ruleStatus, saveRule, showDate, shownVersion, submitRule, useRules, validateRule,
} from '../data/rulesEngine.js';
import { useTradingBooks } from '../data/tradingBooks.js';
import { BOOKS_BASE } from '../hooks/useBookActions.jsx';
import { CURRENT_USER } from '../data/mockData.js';
import './CountryPages.css';
import './AccountingPages.css';
import './RulesPages.css';

const timeline = (activity) => toTimelineItems(activity, dateTime);

// Configuration › Rules Engine › <rule>: list on the left, the rule on the right; Edit happens in place
export default function RuleDetailsPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const { rules } = useRules();
  const books = useTradingBooks();
  const [q, setQ] = useState('');
  const { itemsFor, dialogs, approve, ask } = useRuleActions({ onRecycled: () => navigate(RULES_BASE) });
  const rule = rules.find((r) => r.code === code);
  const [form, setForm] = useState(null);
  const [tried, setTried] = useState(false);
  const editing = Boolean(form);
  const startEdit = () => {
    setForm(ruleFormOf(rule));
    setTried(false);
  };
  useEffect(() => {
    setForm(null);
    if (params.get('edit') === '1' && rule && openVersion(rule)?.status !== 'Pending approval') {
      startEdit();
      setParams({}, { replace: true });
    }
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rules.filter((r) => !s || `${r.code} ${shownVersion(r).data.description}`.toLowerCase().includes(s));
  }, [rules, q]);

  if (!rule) {
    return (
      <div className="acc-page country-page">
        <PageHeader backTo={RULES_BASE} title="Business Rule" />
        <Panel>
          <EmptyState icon={SearchX} title="Business rule not found" description="It may have been recycled. Go back to the Rules Engine to pick another." />
        </Panel>
      </div>
    );
  }

  const shown = shownVersion(rule);
  const d = shown.data;
  const open = openVersion(rule);
  const live = liveVersion(rule);
  const status = ruleStatus(rule);
  const pending = open?.status === 'Pending approval';
  const draft = open?.status === 'Draft';
  const neverApproved = !rule.versions.some((v) => v.approvedAt);
  const rejected = !live && !open && shown.status === 'Rejected' ? shown : null;
  const used = attachmentsOf(rule.code).filter((a) => a.targetType === 'TRADING_BOOK');
  const items = itemsFor(rule, navigate, { includeView: false });
  const suspendItem = items.find((i) => i.label === 'Suspend' || i.label === 'Reactivate');

  const editErrors = editing ? validateRule(form, { exceptCode: rule.code }) : {};
  const editFields = editing && ruleFields({ v: form, set: (patch) => setForm((f) => cascade(f, patch)), err: (k) => (tried ? editErrors[k] : undefined), codeLocked: !neverApproved });
  const saveEdit = (submit) => {
    setTried(true);
    const errs = validateRule(form, { exceptCode: rule.code, draft: !submit });
    if (Object.keys(errs).length) return toast(Object.values(errs)[0], { tone: 'warning' });
    const r = saveRule(rule.code, form, { submit });
    if (!r.ok) return toast(r.error, { tone: 'warning' });
    toast(submit ? `${r.code} saved and sent for approval. Someone other than ${CURRENT_USER.name} must approve it.` : `${r.code} saved as a draft.`);
    setForm(null);
    if (r.code !== rule.code) navigate(rulePath(r.code), { replace: true });
  };
  const changes = open && live ? diffVersions(live.data, open.data) : [];

  return (
    <div className="acc-page country-page">
      <PageHeader
        backTo={RULES_BASE}
        title={
          <span className="page-header__title-combo">
            Business Rule
            <IconButton label="New rule" variant="ghost" className="page-header__title-add" onClick={() => navigate(RULE_NEW)}>
              <Plus size={16} />
            </IconButton>
          </span>
        }
        actions={
          <div className="country-actions">
            {editing ? (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => setForm(null)}>
                  Cancel
                </Button>
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => saveEdit(false)}>
                  Save draft
                </Button>
                <Button block={false} className="btn--sm" onClick={() => saveEdit(true)}>
                  Submit for approval
                </Button>
              </>
            ) : (
              <>
                <Button block={false} className="btn--sm" disabled={pending} title={pending ? 'A change is waiting for approval.' : undefined} onClick={startEdit}>
                  <Pencil size={14} />
                  Edit
                </Button>
                {suspendItem && (
                  <Button block={false} variant="neutral" className="btn--sm" onClick={suspendItem.onClick}>
                    {suspendItem.label === 'Suspend' ? <Pause size={14} /> : <Play size={14} />}
                    {suspendItem.label}
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Business rules">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search rules…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((r) => {
              const current = r.code === rule.code;
              return (
                <li key={r.code}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(rulePath(r.code))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{r.code}</span>
                    </span>
                    <span className="picker__subtitle">
                      {shownVersion(r).data.category} · {ruleStatus(r)}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No rules match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={rule.code}>
          {editing ? (
            <>
              <DetailSection title={open || !live ? `Edit version ${open?.no ?? shown.no}` : `Edit rule · becomes version ${rule.versions.length + 1}`}>
                <div className="country-edit">{editFields.basic}</div>
              </DetailSection>
              <DetailSection title="Control">
                <div className="country-edit">{editFields.control}</div>
              </DetailSection>
              <DetailSection title="Conditions">{editFields.conditions}</DetailSection>
            </>
          ) : (
            <>
              <RecordHero visual={<ListChecks size={26} strokeWidth={1.7} />} tag={rule.code} title={d.description} subtitle={`Version ${shown.no}${shown.origin === 'Advanced' ? ' · composed with the rule assistant' : ''}`} status={status} />
              <FactCards
                facts={[
                  { label: 'Category', value: d.category, icon: Layers, tone: 'purple' },
                  { label: 'Product Class', value: d.productClass, icon: Boxes, tone: 'blue' },
                  { label: 'Service', value: d.service, icon: Workflow, tone: 'green' },
                  { label: 'Used by', value: String(used.length), icon: GitBranch, tone: 'amber' },
                ]}
              />

              {pending && (
                <Callout
                  tone="warning"
                  icon={Send}
                  title={`Version ${open.no} pending approval`}
                  actions={
                    open.maker === CURRENT_USER.name ? (
                      <span className="acc-waiting">You can’t approve your own change (RUL-010)</span>
                    ) : (
                      <>
                        <Button variant="neutral" block={false} className="btn--sm" onClick={() => ask({ type: 'reject', code: rule.code })}>
                          <XCircle size={14} />
                          Reject
                        </Button>
                        <Button block={false} className="btn--sm" onClick={() => approve(rule.code)}>
                          <Check size={14} />
                          Approve
                        </Button>
                      </>
                    )
                  }
                >
                  Submitted by {open.maker} on {dateTime(open.submittedAt)}. {open.data.reason ? `Reason: “${open.data.reason}”.` : ''}
                  {live ? ` Version ${live.no} keeps working until this one starts.` : ' It can’t be used until a different user approves it.'}
                  {changes.length > 0 && (
                    <ul className="acc-changes">
                      {changes.map((c) => (
                        <li key={c.field}>
                          <b>{c.field}:</b>
                          <span className="acc-changes__from">{c.from}</span>
                          <ArrowRight size={12} />
                          <span className="acc-changes__to">{c.to}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Callout>
              )}
              {draft && (
                <Callout
                  tone="info"
                  title={`Version ${open.no} is a draft`}
                  actions={
                    <>
                      <Button
                        variant="neutral"
                        block={false}
                        className="btn--sm"
                        onClick={() => {
                          const r = discardDraft(rule.code);
                          if (!r.ok) return toast(r.error, { tone: 'warning' });
                          toast('Draft discarded.');
                          if (r.removed) navigate(RULES_BASE);
                        }}
                      >
                        Discard draft
                      </Button>
                      <Button
                        block={false}
                        className="btn--sm"
                        onClick={() => {
                          const r = submitRule(rule.code);
                          toast(r.ok ? `${rule.code} sent for approval.` : r.error, r.ok ? undefined : { tone: 'warning' });
                        }}
                      >
                        <Send size={14} />
                        Submit for approval
                      </Button>
                    </>
                  }
                >
                  Saved by {open.maker} on {dateTime(open.submittedAt)}. Nobody sees it until it is submitted and approved.
                </Callout>
              )}
              {rejected && (
                <Callout tone="danger" title="Rejected">
                  {rejected.checker} rejected version {rejected.no}: “{rejected.rejectNote}”. Edit it and submit again.
                </Callout>
              )}
              {status === 'Suspended' && <Callout tone="warning" title="Suspended">Records it is attached to behave as if it isn’t attached. Reactivate it to use it again.</Callout>}
              {status === 'Expired' && <Callout tone="info" title="Expired">It stopped matching after {showDate(d.expires)}.</Callout>}

              <DetailSection
                title="Business Rule Details"
                fields={[
                  ['Code', rule.code],
                  ['Description', d.description],
                  ['Product Class', d.productClass],
                  ['Service', d.service],
                  ['Class SubCategory', d.subCategory || '—'],
                  ['SubProduct', d.subProduct || '—'],
                  ['Category', d.category],
                  ['Attaches to', ATTACH_POINT[d.category] ?? '—'],
                  ['Data Object', d.dataObject],
                  ['Status', <StatusPill key="s" status={status} />],
                ]}
              />
              <DetailSection
                title="Control"
                fields={[
                  ['Legal Entity', d.legalEntity],
                  ['Effective From', showDate(d.effectiveFrom)],
                  ['Relaxes a control', d.relaxes ? 'Yes' : 'No'],
                  ['Expires', showDate(d.expires)],
                  ['Reason / authority', d.reason || '—', { wide: true }],
                  ['Maker', `${shown.maker} · ${dateTime(shown.submittedAt)}`],
                  ['Checker', shown.checker ? `${shown.checker}${shown.approvedAt ? ` · ${dateTime(shown.approvedAt)}` : ''}` : '—'],
                ]}
              />
              <DetailSection title="Conditions">
                <ConditionsEditor value={d.conditions} dataObject={d.dataObject} />
                <Reads rule={d} />
              </DetailSection>

              <DetailSection title="Used by">
                {used.length ? (
                  <table className="attr-table acc-bk-table">
                    <thead>
                      <tr>
                        <th>Trading book</th>
                        <th>Attached</th>
                      </tr>
                    </thead>
                    <tbody>
                      {used.map((a) => (
                        <tr key={a.id}>
                          <td>
                            <Link to={`${BOOKS_BASE}/${a.targetId}`} className="acc-bk-a">
                              {a.targetId} · {books.find((b) => b.id === a.targetId)?.name ?? 'Trading book'}
                            </Link>
                          </td>
                          <td>
                            {a.attachedBy} · {dateTime(a.attachedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="muted-note">Not attached to anything yet.{ATTACH_POINT[d.category] ? ` ${d.category} rules are attached in ${ATTACH_POINT[d.category]}.` : ''}</p>
                )}
              </DetailSection>

              <DetailSection title="Versions">
                <table className="attr-table acc-bk-table">
                  <thead>
                    <tr>
                      <th>Version</th>
                      <th>Status</th>
                      <th>Effective From</th>
                      <th>Maker</th>
                      <th>Checker</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...rule.versions].reverse().map((v) => (
                      <tr key={v.no}>
                        <td>v{v.no}</td>
                        <td>
                          <StatusPill status={v.status} />
                        </td>
                        <td>{showDate(v.data.effectiveFrom)}</td>
                        <td>{v.maker}</td>
                        <td>{v.checker ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </DetailSection>

              <RecordActivity items={timeline(rule.activity)} />

              <section className="country-danger">
                <div>
                  <b>Recycle this rule</b>
                  <small>{used.length ? 'It is attached to records, so suspend it instead.' : 'Removes the rule and all its versions. This can’t be undone.'}</small>
                </div>
                <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={items.find((i) => i.label === 'Recycle').onClick}>
                  <Trash2 size={14} />
                  Recycle rule
                </Button>
              </section>
            </>
          )}
        </div>
      </div>
      {dialogs}
    </div>
  );
}
