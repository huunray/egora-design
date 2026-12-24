import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Archive, ArrowRight, Check, ExternalLink, Scale, Workflow, ChevronLeft, ChevronRight, Eye, Filter, GitCommitHorizontal, MoreVertical, Pencil, Plus, ScrollText, SearchX, ShieldCheck, Wand2, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Drawer from '../components/Drawer.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusPill from '../components/StatusPill.jsx';
import KvTable from '../components/KvTable.jsx';
import Callout from '../components/Callout.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import Dropdown from '../components/Dropdown.jsx';
import { liveVersion, useBrRules } from '../data/businessRules.js';
import { rulePath as brRulePath } from '../config/businessRules.js';
import InfoTip from '../components/InfoTip.jsx';
import SetupLayout from '../components/SetupLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import { formatDay } from '../utils/format.js';
import {
  activeRoleNames, COND_FIELDS, COND_TESTS, NEGATIVE, RELEASE, RULES_LIST, RULE_NEW_PATH, RULE_PRODUCTS, RULE_STATUSES,
  ENTRY_GROUPS, balanceEntries, entryGroups, groupBalanced, groupNets, groupOf, groupTotals, pctOf,
  GROUP_FUNDS, GROUP_MODES, RUN_CUTOFF, RUN_ON_FAIL, RUN_ORDERS, groupRunOf, modeLongOf, modeWordsOf, runLabel, runOf,
  amountChoices, brCondName, accBook, accBookLabel, accountingBooks, amountMeaning, booksForRule, conditionsText, defaultRuleName, findAccEvent, glFor, isBalanced,
  ruleActions, ruleAppliesTo, ruleEditPath, ruleEntriesText, ruleFormOf, rulePath, ruleProblems, sampleRule, standardEntries, tradingBookName,
  tradingBooksFor, treatmentNote, useAccEvents,
} from '../data/accEvents.js';
import './AccEvents.css';

/* Accounting › Posting Rules (21 Dec 2026, from the user's screenshots): the list, the rule in a slide-over from the right,
   and New / Edit posting rule. The module's earlier Accounting Rules page (AccRulesTab) is parked. */

const INTRO = 'A posting rule gives the entries for one event on one product. The most specific rule wins: one that names a trading book, then one that names an accounting book, then one with conditions, then the rule for all books.';
const opts = (list) => list.map((x) => (typeof x === 'string' ? { value: x, label: x } : x));
const eventName = (key) => findAccEvent(key)?.name ?? key;

function RuleName({ r }) {
  return (
    <span className="ace-name">
      <b className="ace-rule">{r.id}</b>
      <small>{r.name}</small>
    </span>
  );
}

function useRetireRule() {
  const toast = useToast();
  const [asking, setAsking] = useState(null);
  const dialog = (
    <ConfirmDialog
      open={Boolean(asking)}
      title={`Retire ${asking?.id ?? ''}?`}
      message="The rule stops being used for new journals. Journals already posted stay as they are."
      confirmLabel="Retire"
      onCancel={() => setAsking(null)}
      onConfirm={() => {
        ruleActions.retire(asking.id);
        toast(`${asking.id} retired.`);
        setAsking(null);
      }}
    />
  );
  return { ask: setAsking, dialog };
}

/* ---------- list ---------- */
export function AccPostingRulesList() {
  const s = useAccEvents();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [event, setEvent] = useState(ALL);
  const [product, setProduct] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const retire = useRetireRule();
  const [params, setParams] = useSearchParams();
  const openId = params.get('rule');
  const openRule = (id) => setParams((p) => { const n = new URLSearchParams(p); n.set('rule', id); return n; });
  const closeRule = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('rule'); return n; }, { replace: true });

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return s.rules.filter(
      (r) =>
        (event === ALL || r.event === event) &&
        (product === ALL || r.product === product) &&
        (status === ALL || r.status === status) &&
        (!t || [r.id, r.name, eventName(r.event), r.product, ruleAppliesTo(r), ruleEntriesText(r)].some((x) => x.toLowerCase().includes(t)))
    );
  }, [s.rules, q, event, product, status]);

  const columns = [
    { key: 'id', header: 'Rule', sortable: true, width: '28%', render: (r) => <RuleName r={r} /> },
    { key: 'event', header: 'Event', sortable: true, width: '20%', sortValue: (r) => eventName(r.event), render: (r) => <span className="ace-wrap">{eventName(r.event)}</span> },
    { key: 'product', header: 'Product', sortable: true, width: '14%' }, // 23 Dec 2026: no Entries column; widths as shares so the table is even, text left
    { key: 'appliesTo', header: 'Applies to', width: '24%', render: (r) => <span className="ace-wrap">{ruleAppliesTo(r)}</span> },
    { key: 'status', header: 'Status', sortable: true, width: '14%', render: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (r) => (
        <span onClick={(x) => x.stopPropagation()}>
          <Menu
            label={`Actions for ${r.id}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View', icon: Eye, onClick: () => openRule(r.id) },
              { label: 'Edit', icon: Pencil, onClick: () => navigate(ruleEditPath(r.id)) },
              { label: 'Retire', icon: Archive, danger: true, divider: true, disabled: r.status === 'Retired', disabledReason: 'Already retired', onClick: () => retire.ask(r) },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="ace-page">
      <PageHeader title="Posting rules" subtitle={INTRO} />
      <Panel title="All posting rules" count={s.rules.length}>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search rule, event, product or account…"
          filters={[
            { key: 'event', label: 'Event', allLabel: 'Every event', value: event, options: s.events.map((e) => ({ value: e.key, label: e.name })), onChange: setEvent },
            { key: 'product', label: 'Product', allLabel: 'All', value: product, options: RULE_PRODUCTS, onChange: setProduct },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: RULE_STATUSES, onChange: setStatus },
          ]}
          actions={
            <Button block={false} className="btn--sm" onClick={() => navigate(RULE_NEW_PATH)}>
              <Plus size={15} /> New rule
            </Button>
          }
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={20}
          compact
          onRowClick={(r) => openRule(r.id)}
          empty={s.rules.length ? <EmptyState icon={SearchX} title="No matching rules" description="Try a different search or clear the filters." /> : <EmptyState icon={ShieldCheck} title="No posting rules yet" />}
        />
      </Panel>
      {retire.dialog}
      <RuleDrawer ruleId={openId} onClose={closeRule} />
    </div>
  );
}

/* ---------- the rule: a slide-over from the right ---------- */
function RuleDrawer({ ruleId, onClose }) {
  const s = useAccEvents();
  const navigate = useNavigate();
  const retire = useRetireRule();
  const r = ruleId ? s.rules.find((x) => x.id === ruleId) : null;
  const [shown, setShown] = useState(r);
  if (r && r !== shown) setShown(r);
  const rule = r ?? shown;
  const books = rule ? booksForRule(rule) : [];
  const viewOf = (list, value) => list.find((x) => x.value === value)?.view ?? value;
  return (
    <>
      <Drawer
        open={Boolean(r)}
        onClose={onClose}
        className="ace-drawer ace-drawer--rule"
        title={
          rule ? (
            <span className="ace-drawer__title">
              {rule.name}
              <StatusPill status={rule.status} />
            </span>
          ) : (
            ''
          )
        }
        subtitle={rule?.id ?? ''}
        footer={
          rule ? (
            <>
              <Button variant="outline" block={false} disabled={rule.status === 'Retired'} onClick={() => retire.ask(rule)}>
                <Archive size={14} /> Retire
              </Button>
              <Button block={false} onClick={() => navigate(ruleEditPath(rule.id))}>
                <Pencil size={14} /> Edit
              </Button>
            </>
          ) : null
        }
      >
        {rule && (
          <div className="ace-dw">
            <div className="ace-dw__pair">
              <KvTable
                groups={[
                  {
                    title: 'When it is used',
                    rows: [
                      ['Event', eventName(rule.event)],
                      ['Product', rule.product],
                      ['Accounting book', rule.books === 'all' ? 'All accounting books' : (accBook(rule.books)?.name ?? rule.books)],
                      ['Trading book', rule.tradingBook ? tradingBookName(rule.tradingBook) : 'Any'],
                      ['Conditions', conditionsText(rule)],
                      ['Effective from', rule.effective ? formatDay(rule.effective) : '—'],
                    ],
                  },
                ]}
              />
              <KvTable
                groups={[
                  {
                    title: 'How it posts',
                    rows: [
                      ['Negative amount', viewOf(NEGATIVE, rule.negative)],
                      ['Release', viewOf(RELEASE, rule.release)],
                      ['Narration', rule.narration],
                      ['Created by', rule.createdBy],
                    ],
                  },
                ]}
              />
            </div>

            <section className="ace-dw__block">
              <h3>
                Entries <span className="ace-dw__count">{rule.entries.length}</span>
              </h3>
              <table className="ace-dw__table">
                <thead>
                  <tr>
                    <th>S/N</th>
                    <th>Group</th>
                    <th>Dr/Cr</th>
                    <th>Account role</th>
                    <th>Amount posted</th>
                    <th className="align-right">%</th>
                  </tr>
                </thead>
                <tbody>
                  {[...rule.entries].sort((a, b) => groupOf(a).localeCompare(groupOf(b))).map((x, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{groupOf(x)}</td>
                      <td>{x.side}</td>
                      <td>
                        <b>{x.role}</b>
                      </td>
                      <td>
                        <span className="ace-name">
                          <span>{amountMeaning(rule.event, x.amount)}</span>
                          {amountMeaning(rule.event, x.amount).toLowerCase() !== x.amount.toLowerCase() && <small>{x.amount}</small>}
                        </span>
                      </td>
                      <td className="align-right">{pctOf(x)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="ace-dw__block">
              <h3>
                Accounting books this rule can post in <span className="ace-dw__count">{books.length}</span>
                <InfoTip text="With the GL account each account role resolves to in that book. A book whose classification does not post this event is left out." label="Accounting books this rule can post in" />
              </h3>
              {books.length ? (
                <table className="ace-dw__table">
                  <thead>
                    <tr>
                      <th>S/N</th>
                      <th>Accounting book</th>
                      <th>Classification</th>
                      <th>Accounting standard</th>
                      <th>Journal in this book</th>
                    </tr>
                  </thead>
                  <tbody>
                    {books.map((b, i) => (
                      <tr key={b.id}>
                        <td>{i + 1}</td>
                        <td>
                          <span className="ace-name">
                            <b>{b.name}</b>
                            <small>{b.id}</small>
                          </span>
                        </td>
                        <td>{b.classification}</td>
                        <td>{b.gaap}</td>
                        <td>{b.journal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <EmptyState icon={ShieldCheck} title="No accounting book takes this rule" />
              )}
            </section>
          </div>
        )}
      </Drawer>
      {retire.dialog}
    </>
  );
}

/* ---------- the form ---------- */
function Hint({ children }) {
  return <p className="ace-hint">{children}</p>;
}

function Radios({ name, label, required, options, value, onChange, hint, error }) {
  return (
    <div className={`ace-field${error ? ' field--error' : ''}`}>
      <span className="field__label">
        {label}
        {required && <span className="field__req">*</span>}
      </span>
      <div className="ace-radios ace-radios--wrap" role="radiogroup" aria-label={label}>
        {opts(options).map((o) => (
          <label key={o.value} className="ace-radio">
            <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
      {hint && <Hint>{hint}</Hint>}
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

/* The stepper view (22 Dec 2026): the header's second icon walks the form one step at a time — What and where,
   Conditions, Entries, Release, then a Preview whose Edit buttons jump back to a step. Any step can be opened at once. */
const STEPS = [
  { id: 'what', label: 'What and where' },
  { id: 'cond', label: 'Conditions' },
  { id: 'entries', label: 'Entries' },
  { id: 'release', label: 'Release' },
  { id: 'preview', label: 'Preview' },
];
// the step an error belongs to
const stepOfProblem = (k) =>
  ['event', 'product', 'books', 'name', 'effective'].includes(k) ? 'what' : k.startsWith('cond-') ? 'cond' : k === 'entries' || k.startsWith('entry-') ? 'entries' : 'release';
const blankCond = () => ({ field: COND_FIELDS[0].key, test: 'is', value: '' });

function RuleStepper({ step, bad, onStep }) {
  const at = STEPS.findIndex((x) => x.id === step);
  return (
    <ol className="ace-stepper" aria-label="Steps">
      {STEPS.map((x, i) => {
        const err = bad.includes(x.id);
        const cls = err ? 'is-error' : i === at ? 'is-now' : i < at ? 'is-done' : '';
        return (
          <li key={x.id} className={cls}>
            <button type="button" aria-current={i === at ? 'step' : undefined} onClick={() => onStep(x.id)}>
              <span className="ace-stepper__dot" aria-hidden="true">{cls === 'is-done' && <Check size={9} strokeWidth={3.4} />}</span>
              <span className="ace-stepper__label">{x.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/* Back and Next under the card, one at each end (22 Dec 2026), not in the action bar */
function StepNav({ step, onStep }) {
  const at = STEPS.findIndex((x) => x.id === step);
  const prev = STEPS[at - 1];
  const next = STEPS[at + 1];
  return (
    <div className="ace-stepnav">
      {prev ? (
        <button type="button" className="ace-stepnav__btn" onClick={() => onStep(prev.id)}>
          <ChevronLeft size={15} />
          Back
        </button>
      ) : (
        <span />
      )}
      {next && (
        <button type="button" className="ace-stepnav__btn is-next" onClick={() => onStep(next.id)}>
          Next
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
}

export function SideSwitch({ value, onChange, n }) {
  return (
    <span className="ace-side" role="radiogroup" aria-label={`Entry ${n} debit or credit`}>
      {['Dr', 'Cr'].map((x) => (
        <button key={x} type="button" role="radio" aria-checked={value === x} className={value === x ? `is-on is-${x.toLowerCase()}` : ''} onClick={() => onChange(x)}>
          {x}
        </button>
      ))}
    </span>
  );
}

function RuleForm({ v, setV, errors, nameTouched, setNameTouched, wide, step }) {
  const s = useAccEvents();
  const brRules = useBrRules();
  const ev = findAccEvent(v.event);
  const book = v.books !== 'all' ? accBook(v.books) : null;
  const tbooks = tradingBooksFor(v.product);
  // a change to the event, product or book renames the rule while its name is still the default one
  const put = (patch) =>
    setV((x) => {
      const n = { ...x, ...patch };
      if (!nameTouched && ('event' in patch || 'product' in patch || 'books' in patch)) n.name = defaultRuleName(n);
      return n;
    });
  const pickEvent = (key) => {
    const names = findAccEvent(key)?.amounts.map((a) => a.name) ?? [];
    const keep = v.entries.length && v.entries.every((x) => names.includes(x.amount));
    const p = findAccEvent(key)?.product || v.product;
    put({ event: key, product: p, tradingBook: tradingBooksFor(p).some((b) => b.id === v.tradingBook) ? v.tradingBook : '', entries: keep ? v.entries : (standardEntries(key) ?? [{ side: 'Dr', role: '', amount: names[0] ?? '' }, { side: 'Cr', role: '', amount: names[0] ?? '' }]) });
  };
  const setRow = (key, i, patch) => put({ [key]: v[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const dropRow = (key, i) => put({ [key]: v[key].filter((_, j) => j !== i) });
  const amountOpts = amountChoices(v.event, v.product);
  /* Entries by transaction group (23 Dec 2026, as Posting › Posting rules): one table per group; under each, + Debit / credit
     pair and + Single entry; under the last, + Transaction group; View balance check opens the check in a slide-in */
  const [checkOpen, setCheckOpen] = useState(false);
  const groups = entryGroups(v.entries);
  const nextGroup = ENTRY_GROUPS.find((g) => !groups.includes(g));
  const outGroups = groups.filter((g) => !groupBalanced(v.entries, g));
  const blankEntry = (g, side, amount = amountOpts[0]?.value ?? '', pct = 100) => ({ g, side, role: '', amount, pct, narr: '' });
  const addPair = (g) => put({ entries: [...v.entries, blankEntry(g, 'Dr'), blankEntry(g, 'Cr')] });
  // a single entry balances its group when it is out (the side and % that close the first open amount); otherwise a plain debit
  const addSingle = (g) => {
    const open = Object.entries(groupNets(v.entries, g)).find(([, n]) => Math.abs(n) > 1e-9);
    put({ entries: [...v.entries, open ? blankEntry(g, open[1] > 0 ? 'Cr' : 'Dr', open[0], Math.abs(open[1])) : blankEntry(g, 'Dr')] });
  };
  const balanced = isBalanced(v.entries) && v.entries.length >= 2;
  const note = treatmentNote(v.event, v.books);
  const notPosted = book && ev && !ev.treatment[book.classification]?.posted;

  const whatSec = (
      <FormSection title="What the rule answers" stacked>
        <div className="fl-solo">
          <SelectField label="Event" required options={s.events.filter((e) => e.status === 'Active' || e.key === v.event).map((e) => ({ value: e.key, label: e.name }))} value={v.event} onChange={(e) => pickEvent(e.target.value)} error={errors.event} />
          {ev && <Hint>Carries: {ev.amounts.map((a) => a.name).join(', ')}</Hint>}
        </div>
        {/* 23 Dec 2026: no Product pick; the event names its product, shown in a read-only box as tall as the Event field */}
        <div className="field">
          {/* no label (23 Dec 2026): a fine preview; the hidden label line keeps it level with the Event drop-down */}
          <span className="field__label ace-evbox__gap" aria-hidden="true">Product</span>
          <div className="field__input ace-evbox" aria-live="polite" aria-label="Product of the event">
            {ev ? (
              <>
                <b>{v.product || '—'}</b>
                <span>{ev.name}</span>
              </>
            ) : (
              <span>Choose an event</span>
            )}
          </div>
        </div>
      </FormSection>
  );
  const whereSec = (
      <FormSection title="Where it applies" stacked>
        <div className="form-section__full">
          <Radios
            name="rule-books"
            label="Accounting books"
            required
            options={[
              { value: 'all', label: 'All accounting books' },
              { value: 'one', label: 'One accounting book' },
            ]}
            value={v.books === 'all' ? 'all' : 'one'}
            onChange={(x) => put({ books: x === 'all' ? 'all' : ((accountingBooks().find((b) => ev?.treatment[b.classification]?.posted) ?? accountingBooks()[0])?.id ?? '') })}
            hint="Use one book when the entries depend on how the book measures the deal."
          />
        </div>
        {v.books !== 'all' && (
          <div>
            <SelectField label="Accounting book" required options={accountingBooks().map((b) => ({ value: b.id, label: accBookLabel(b) }))} value={v.books} onChange={(e) => put({ books: e.target.value })} error={errors.books} />
          </div>
        )}
        <div className={v.books === 'all' ? 'form-section__full' : undefined}>
          <SelectField
            label="Trading book"
            searchable
            placeholder="Any trading book"
            options={[{ value: '', label: 'Any trading book' }, ...tbooks.map((b) => ({ value: b.id, label: `${b.name} (${b.id})` }))]}
            value={v.tradingBook}
            onChange={(e) => put({ tradingBook: e.target.value })}
          />
          <Hint>{tbooks.length ? `Pick one only if this desk must post differently. Showing the ${v.product.toLowerCase()} books.` : `No trading book carries ${v.product.toLowerCase()} yet.`}</Hint>
        </div>
        {note && (
          <div className="form-section__full">
            <Callout tone={notPosted ? 'warning' : 'info'}>{note}</Callout>
          </div>
        )}
      </FormSection>
  );
  // Conditions and Entries each take a full row of their own in the two-column layout (fl-solo).
  // The first condition is always shown and cannot be removed; the ones added after it can (22 Dec 2026).
  /* Conditions from Business Rules (23 Dec 2026): no field / test / value rows; a lookup attaches business rules already set
     up in Configuration › Business Rules (Accounting ones first). The posting rule is used only when each one applies. */
  const attached = v.conditions.filter((c) => c.br);
  const brOptions = brRules
    .filter((r) => liveVersion(r) && !attached.some((c) => c.br === r.key))
    .sort((x, y) => (x.module === 'Accounting' ? 0 : 1) - (y.module === 'Accounting' ? 0 : 1) || x.name.localeCompare(y.name))
    .map((r) => ({ value: r.key, label: r.name, hint: `${r.module} · ${r.question}` }));
  const condSec = (
      <FormSection title="Conditions" stacked>
        <div className="form-section__full ace-rows fl-solo">
          <div className="ace-subhead">
            <p className="ace-desc">
              Picked from Business Rules. The rule is used only when every attached business rule applies; with none, it is used for every deal.
            </p>
            <span className="ace-subhead__btns ace-brpick">
              <Dropdown className="field__input" ariaLabel="Attach a business rule" placeholder="Attach business rule" searchable value="" options={brOptions.length ? brOptions : [{ value: '', label: 'Every live business rule is attached', disabled: true }]} onChange={(key) => key && put({ conditions: [...v.conditions, { br: key }] })} />
            </span>
          </div>
          <div className="ace-brt">
            <div className="ace-brt__row ace-brt__row--head">
              <span>Business rule</span>
              <span>What it answers</span>
              <span>Module</span>
              <span>Version</span>
              <span />
            </div>
            {attached.map((c) => {
              const r = brRules.find((x) => x.key === c.br);
              const lv = r && liveVersion(r);
              return (
                <div key={c.br} className="ace-brt__row">
                  <span className="ace-brt__name">
                    <b>{brCondName(c.br)}</b>
                    <small>{c.br}</small>
                  </span>
                  <span>{r?.question ?? '—'}</span>
                  <span>{r?.module ?? '—'}</span>
                  <span>{lv ? <StatusPill tone="green" label={`Live v${lv.no}`} /> : <StatusPill tone="amber" label="Not live" />}</span>
                  <span className="ace-brt__acts">
                    <a className="ace-brt__open" href={brRulePath(c.br)} target="_blank" rel="noreferrer" title="Open in Business Rules" aria-label={`Open ${brCondName(c.br)} in Business Rules`}>
                      <ExternalLink size={14} />
                    </a>
                    <IconButton label={`Remove ${brCondName(c.br)}`} onClick={() => put({ conditions: v.conditions.filter((x) => x !== c) })}>
                      <X size={15} />
                    </IconButton>
                  </span>
                </div>
              );
            })}
            {!attached.length && <div className="ace-brt__none">No business rule attached</div>}
          </div>
        </div>
      </FormSection>
  );;
  // each entry is a line with one coloured edge on its right: red for a debit, green for a credit (22 Dec 2026)
  const entrySec = (
      <>
      <FormSection
        title={
          <span className="ace-title-chip">
            Entries
            {v.entries.length > 0 && (balanced ? <StatusPill tone="green" label="Balanced" /> : <StatusPill tone="amber" label="Not balanced" />)}
          </span>
        }
        stacked
      >
        <div className="form-section__full ace-rows fl-solo">
          <div className="ace-subhead">
            <p className="ace-desc">One table per transaction group; each group must balance on its own. The GL account comes from the role&apos;s mapping.</p>
            <span className="ace-subhead__btns">
              <Button type="button" variant="outline" block={false} className="ace-add" disabled={!standardEntries(v.event)} onClick={() => put({ entries: standardEntries(v.event) })}>
                <Wand2 size={14} /> Use the standard entries
              </Button>
              <Button type="button" variant="outline" block={false} className="ace-add" disabled={!groups.length} onClick={() => setCheckOpen(true)}>
                <Scale size={14} /> View balance check
              </Button>
            </span>
          </div>
          <div className="ace-ws ace-ws--groups">
            {groups.map((g) => {
              const rows = v.entries.map((x, i) => ({ x, i })).filter((r) => groupOf(r.x) === g);
              const ok = groupBalanced(v.entries, g);
              return (
                <section key={g} className="ace-grp" aria-label={`Transaction group ${g}`}>
                  <header className="ace-grp__head">
                    <span className="ace-grp__tag">Group {g}</span>
                    <span className="ace-grp__count">
                      {rows.length} entr{rows.length === 1 ? 'y' : 'ies'}
                    </span>
                    {ok ? <StatusPill tone="green" label="Balanced" /> : <StatusPill tone="amber" label="Out of balance" />}
                  </header>
                  <div className="ace-entry ace-entry--g ace-entry--head">
                    <span>Dr/Cr</span>
                    <span>Account role</span>
                    <span>Amount to post</span>
                    <span className="is-num">%</span>
                    <span>Narration</span>
                    <span />
                  </div>
                  {rows.map(({ x, i }) => (
                    <div key={i} className={`ace-entry ace-entry--g ace-rows__row ace-line is-${x.side === 'Dr' ? 'dr' : 'cr'}`}>
                      <SideSwitch n={i + 1} value={x.side} onChange={(side) => setRow('entries', i, { side })} />
                      <SelectField aria-label={`Entry ${i + 1} account role`} options={opts([...new Set([...activeRoleNames(), ...(x.role ? [x.role] : [])])])} value={x.role} onChange={(e) => setRow('entries', i, { role: e.target.value })} error={errors[`entry-${i}`]} />
                      <SelectField aria-label={`Entry ${i + 1} amount`} options={amountOpts} value={x.amount} onChange={(e) => setRow('entries', i, { amount: e.target.value })} />
                      <input className="field__input ace-in ace-in--num" aria-label={`Entry ${i + 1} percentage`} inputMode="decimal" value={x.pct ?? 100} onChange={(e) => setRow('entries', i, { pct: e.target.value.replace(/[^\d.]/g, '') })} />
                      <input className="field__input ace-in" aria-label={`Entry ${i + 1} narration`} placeholder={v.narration || 'Narration'} title={x.narr || v.narration} value={x.narr ?? ''} onChange={(e) => setRow('entries', i, { narr: e.target.value })} />
                      <IconButton label={`Remove entry ${i + 1}`} onClick={() => dropRow('entries', i)}>
                        <X size={15} />
                      </IconButton>
                    </div>
                  ))}
                  <div className="ace-grp__adds">
                    <button type="button" className="ace-dashed" onClick={() => addPair(g)}>
                      <Plus size={13} /> Debit / credit pair
                    </button>
                    <button type="button" className="ace-dashed" onClick={() => addSingle(g)}>
                      <Plus size={13} /> Single entry
                    </button>
                  </div>
                </section>
              );
            })}
            {nextGroup && (
              <button type="button" className="ace-dashed ace-dashed--wide" onClick={() => addPair(nextGroup)}>
                <Plus size={14} /> Transaction group {nextGroup}
              </button>
            )}
          </div>
          {errors.entries && <p className="field__error">{errors.entries}</p>}
        </div>
        <div className="form-section__full">
          <Radios name="rule-negative" label="If the amount is negative" required options={NEGATIVE} value={v.negative} onChange={(x) => put({ negative: x })} hint="A loss or a reversal arrives as a negative amount." />
        </div>
      </FormSection>
      <Drawer
        open={checkOpen}
        onClose={() => setCheckOpen(false)}
        className="ace-bc-drawer"
        title="Balance check"
        footer={
          <>
            <Button variant="outline" block={false} onClick={() => setCheckOpen(false)}>
              Close
            </Button>
            <Button block={false} disabled={!outGroups.length} onClick={() => put({ entries: balanceEntries(v.entries) })}>
              Balance it for me
            </Button>
          </>
        }
      >
        <div className="table-wrap">
          <table className="table table--compact">
            <thead>
              <tr>
                <th>Group</th>
                <th className="align-right">Debits</th>
                <th className="align-right">Credits</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => {
                const t = groupTotals(v.entries, g);
                return (
                  <tr key={g}>
                    <td>Group {g}</td>
                    <td className="align-right">{t.dr}%</td>
                    <td className="align-right">{t.cr}%</td>
                    <td>{groupBalanced(v.entries, g) ? <StatusPill tone="green" label="Balanced" /> : <StatusPill tone="amber" label="Out of balance" />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Drawer>
      </>
  );
  // Basic details first (23 Dec 2026): Rule name and Effective from, before What the rule answers (also step one of the stepper)
  const basicSec = (
      <FormSection title="Basic details" stacked>
        <TextField
          label="Rule name"
          required
          value={v.name}
          onChange={(e) => {
            setNameTouched(true);
            setV((x) => ({ ...x, name: e.target.value }));
          }}
          error={errors.name}
        />
        <TextField label="Effective from" type="date" required value={v.effective} onChange={(e) => put({ effective: e.target.value })} error={errors.effective} />
      </FormSection>
  );
  /* Release (23 Dec 2026, as Posting › Posting rules): How the groups run (a chain of the groups, then Order · If a group
     fails · After the core cut-off), then one card per transaction group from Entries, one under another */
  const run = runOf(v);
  const putRun = (patch) => put({ run: { ...run, ...patch } });
  const putGroupRun = (g, patch) => putRun({ groups: { ...run.groups, [g]: { ...groupRunOf(v, g), ...patch } } });
  const releaseSec = (
      <FormSection title="Release" stacked>
        <div className="form-section__full ace-run fl-solo">
          <header className="ace-run__head">
            <span className="ace-run__icon" aria-hidden="true">
              <Workflow size={16} />
            </span>
            <span>
              <b>How the groups run</b>
              <small>Applies to every group below</small>
            </span>
          </header>
          <div className="ace-run__chain">
            {groups.map((g, i) => {
              const c = groupRunOf(v, g);
              return (
                <span key={g} className="ace-run__step">
                  {i > 0 && <ArrowRight size={13} className="ace-run__arrow" />}
                  <span className="ace-run__chip">
                    {g} · {modeWordsOf(c.mode)}
                    {c.after ? `, after ${c.after}` : ''}
                  </span>
                </span>
              );
            })}
            <span className="ace-run__sum">
              {RUN_ORDERS.find((x) => x.value === run.order)?.words} · If one fails: {runLabel(RUN_ON_FAIL, run.onFail).toLowerCase()}
            </span>
          </div>
          <div className="ace-run__row">
            <SelectField label="Order" options={RUN_ORDERS} value={run.order} onChange={(e) => putRun({ order: e.target.value })} />
            <SelectField label="If a group fails" options={RUN_ON_FAIL} value={run.onFail} onChange={(e) => putRun({ onFail: e.target.value })} />
            <SelectField label="After the core cut-off" options={RUN_CUTOFF} value={run.cutoff} onChange={(e) => putRun({ cutoff: e.target.value })} />
          </div>
        </div>
        {groups.map((g) => {
          const c = groupRunOf(v, g);
          const others = groups.filter((x) => x !== g).map((x) => ({ value: x, label: `Group ${x}` }));
          return (
            <div key={g} className="form-section__full ace-rgrp fl-solo" role="group" aria-label={`Group ${g} release`}>
              <header className="ace-rgrp__head">
                <span className="ace-rgrp__badge">{g}</span>
                <span>
                  <b>Group {g}</b>
                  <small>{modeLongOf(c.mode)}</small>
                </span>
              </header>
              <div className="ace-rgrp__row fl-own">
                <SelectField label="Release mode" options={GROUP_MODES} value={c.mode} onChange={(e) => putGroupRun(g, { mode: e.target.value })} />
                <TextField label="Wait for the core" inputMode="numeric" disabled={c.mode !== 'SYNC'} value={c.mode === 'SYNC' ? c.wait : ''} placeholder={c.mode === 'SYNC' ? '' : 'SYNC only'} onChange={(e) => putGroupRun(g, { wait: e.target.value.replace(/\D/g, '') })} info="Seconds before the outcome is treated as unknown." />
                <TextField label="Auto-retries" inputMode="numeric" value={c.retries} onChange={(e) => putGroupRun(g, { retries: e.target.value.replace(/\D/g, '') })} info="Only when nothing was sent." />
                <SelectField label="Funds" options={GROUP_FUNDS} value={c.funds} onChange={(e) => putGroupRun(g, { funds: e.target.value })} />
                <SelectField label="Release only after" placeholder="No dependency" clearable disabled={!others.length} options={others} value={c.after || ''} onChange={(e) => putGroupRun(g, { after: e.target.value })} />
              </div>
            </div>
          );
        })}
        <div className="form-section__full">
          <Radios name="rule-release" label="Journal approval" required options={RELEASE} value={v.release} onChange={(x) => put({ release: x })} />
        </div>
        <div className="form-section__full">
          <TextAreaField label="Narration" required rows={3} value={v.narration} onChange={(e) => put({ narration: e.target.value })} error={errors.narration} />
          <Hint>Text on every journal. {'{event}'}, {'{deal}'} and {'{book}'} are filled in by the engine.</Hint>
        </div>
      </FormSection>
  );
  // the stepper view shows one step at a time
  if (step === 'what')
    return (
      <>
        {basicSec}
        {whatSec}
        {whereSec}
      </>
    );
  if (step === 'cond') return condSec;
  if (step === 'entries') return entrySec;
  if (step === 'release') return releaseSec;
  // two-column layout, balanced (21 Dec 2026): What the rule answers on a row of its own, then Where it applies beside
  // Conditions and Entries full width, then Release (23 Dec 2026: it follows the groups made in Entries). Basic details lead both layouts.
  return wide ? (
    <>
      {basicSec}
      {whatSec}
      {whereSec}
      {condSec}
      {entrySec}
      {releaseSec}
    </>
  ) : (
    <>
      {basicSec}
      {whatSec}
      {whereSec}
      {condSec}
      {entrySec}
      {releaseSec}
    </>
  );
}

/* the stepper's last step: the whole rule on one page, top to bottom in step order (22 Dec 2026): a header band, then
   What and where (two-column table), Conditions (one line), Entries (the entry table in its dotted workspace) and
   Release (two-column table; Rule name and Effective from moved to the first card on 23 Dec 2026) — each with an Edit that opens its step */
function PvCard({ no, title, extra, errors, onEdit, children }) {
  return (
    <section className={`ace-pv__card${errors.length ? ' is-error' : ''}`}>
      <header>
        <span className="ace-pv__no">{no}</span>
        <h3>{title}</h3>
        {extra}
        <button type="button" className="ace-pv__edit" onClick={onEdit}>
          <Pencil size={12} /> Edit
        </button>
      </header>
      {errors.length > 0 && <p className="ace-pv__bad">{errors.join(' ')}</p>}
      {children}
    </section>
  );
}

function RulePreview({ v, problems, onEdit }) {
  const ev = findAccEvent(v.event);
  const book = v.books !== 'all' ? accBook(v.books) : null;
  const conds = v.conditions.filter((c) => c.br || (c.field && c.value));
  const brRules = useBrRules();
  const balanced = isBalanced(v.entries) && v.entries.length >= 2;
  const bad = (id) => [...new Set(Object.keys(problems).filter((k) => stepOfProblem(k) === id).map((k) => problems[k]))];
  const viewOf = (list, value) => list.find((x) => x.value === value)?.view ?? value;
  const card = (no, id, title, extra) => ({ no, title, extra, errors: bad(id), onEdit: () => onEdit(id) });
  return (
    <div className="ace-pv">
      <div className="ace-pv__hero">
        <span className="ace-pv__icon" aria-hidden="true">
          <ScrollText size={18} />
        </span>
        <div className="ace-pv__heroText">
          <small>Posting rule</small>
          <b>{v.name || 'No name yet'}</b>
          <span className="ace-pv__tags">
            <span>{ev?.name ?? 'No event'}</span>
            <span>{v.product || 'No product'}</span>
            <span>{book ? book.name : 'All accounting books'}</span>
          </span>
        </div>
        <span className="ace-pv__chips">
          <StatusPill tone="slate" label={`${v.entries.length} ${v.entries.length === 1 ? 'entry' : 'entries'}`} />
          {balanced ? <StatusPill tone="green" label="Balanced" /> : <StatusPill tone="amber" label="Not balanced" />}
        </span>
      </div>

      <PvCard {...card(1, 'what', 'Basic details, what and where')}>
        <KvTable
          rows={[
            ['Rule name', v.name || '—'],
            ['Effective from', v.effective ? formatDay(v.effective) : '—'],
            ['Event', ev?.name ?? '—'],
            ['Product', v.product || '—'],
            ['Accounting books', book ? accBookLabel(book) : 'All accounting books'],
            ['Trading book', v.tradingBook ? tradingBookName(v.tradingBook) : 'Any trading book'],
          ]}
        />
      </PvCard>

      <PvCard {...card(2, 'cond', 'Conditions', conds.length > 1 && <span className="ace-pv__count">All {conds.length} must apply</span>)}>
        {conds.length ? (
          <table className="ace-pv__tbl">
            <thead>
              <tr>
                <th className="ace-pv__join" aria-label="Joined by" />
                <th>Business rule</th>
                <th>What it answers</th>
                <th>Version</th>
              </tr>
            </thead>
            <tbody>
              {conds.map((c, i) => {
                const r = c.br ? brRules.find((x) => x.key === c.br) : null;
                const lv = r && liveVersion(r);
                return (
                  <tr key={i}>
                    <td className="ace-pv__join">
                      <span>{i === 0 ? 'If' : 'And'}</span>
                    </td>
                    <td>
                      <b>{c.br ? brCondName(c.br) : `${COND_FIELDS.find((f) => f.key === c.field)?.label ?? c.field} ${c.test} ${c.value}`}</b>
                    </td>
                    <td>{r?.question ?? '—'}</td>
                    <td>{lv ? `Live v${lv.no}` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="ace-pv__empty">
            <span className="ace-pv__emptyIcon" aria-hidden="true">
              <Filter size={15} />
            </span>
            <span>
              <b>No conditions</b>
              <small>No business rule attached: the rule is used for every deal with this event and product.</small>
            </span>
          </div>
        )}
      </PvCard>

      <PvCard {...card(3, 'entries', 'Entries')}>
        {/* by transaction group (23 Dec 2026), as on the form */}
        <div className="ace-ws ace-pv__ws ace-ws--groups">
          {entryGroups(v.entries).map((g) => (
            <section key={g} className="ace-grp">
              <header className="ace-grp__head">
                <span className="ace-grp__tag">Group {g}</span>
                {groupBalanced(v.entries, g) ? <StatusPill tone="green" label="Balanced" /> : <StatusPill tone="amber" label="Out of balance" />}
              </header>
              <div className="ace-pv__row ace-pv__row--g ace-pv__row--head">
                <span>Dr/Cr</span>
                <span>Account role</span>
                <span>Amount to post</span>
                <span className="is-num">%</span>
                <span>{book ? `GL account in ${book.name}` : 'GL account'}</span>
              </div>
              {v.entries.filter((x) => groupOf(x) === g).map((x, i) => (
                <div key={i} className={`ace-pv__row ace-pv__row--g ace-line is-${x.side === 'Dr' ? 'dr' : 'cr'}`}>
                  <span className={`ace-pv__side is-${x.side.toLowerCase()}`}>{x.side}</span>
                  <b>{x.role || '—'}</b>
                  <span>{x.amount ? amountMeaning(v.event, x.amount) : '—'}</span>
                  <span className="is-num">{pctOf(x)}%</span>
                  <span className="ace-pv__muted">{x.role ? glFor(x.role, v.product, book?.classification) : '—'}</span>
                </div>
              ))}
            </section>
          ))}
        </div>
        <p className="ace-pv__foot">If the amount is negative: {viewOf(NEGATIVE, v.negative).toLowerCase()}.</p>
      </PvCard>

      <PvCard {...card(4, 'release', 'Release')}>
        <KvTable
          rows={[
            ['Order', runLabel(RUN_ORDERS, runOf(v).order)],
            ['If a group fails', runLabel(RUN_ON_FAIL, runOf(v).onFail)],
            ['After the core cut-off', runLabel(RUN_CUTOFF, runOf(v).cutoff)],
            ...entryGroups(v.entries).map((g) => {
              const c = groupRunOf(v, g);
              return [`Group ${g}`, [c.mode, c.mode === 'SYNC' ? `wait ${c.wait} s` : null, `${c.retries} retries`, runLabel(GROUP_FUNDS, c.funds).toLowerCase(), c.after ? `after group ${c.after}` : null].filter(Boolean).join(' · ')];
            }),
            ['Journal approval', viewOf(RELEASE, v.release)],
            ['Narration', v.narration || '—'],
          ]}
        />
      </PvCard>
    </div>
  );
}

function useRuleForm(start, touched) {
  // conditions are attached business rules (23 Dec 2026): no blank first row any more
  const [v, setV] = useState(() => {
    const x = start();
    return { ...x, conditions: x.conditions.filter((c) => c.br || c.value) };
  });
  const [tried, setTried] = useState(false);
  const [nameTouched, setNameTouched] = useState(touched);
  const problems = ruleProblems(v);
  return { v, setV, nameTouched, setNameTouched, tried, problems, errors: tried ? problems : {}, check: () => (setTried(true), Object.keys(problems).length === 0) };
}

/* Buttons on every view (22 Dec 2026): Cancel · Save as draft · Submit. Save as draft is offered on a new rule and on a
   draft; an active rule is changed with Submit. In the stepper, Back · Next sit on the left and Submit opens on Preview. */
function RuleFormPage({ title, backTo, start, touched, canDraft = true, onSave, onCancel }) {
  const { wide: wideOn, toggle } = useWideLayout();
  const [steps, setSteps] = useState(false);
  const [step, setStep] = useState('what');
  const form = useRuleForm(start, touched);
  const wide = wideOn && !steps;
  const badSteps = form.tried ? [...new Set(Object.keys(form.problems).map(stepOfProblem))] : [];
  const goStep = (id) => {
    setStep(id);
    document.querySelector('.deal-form')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const submit = (e) => {
    e.preventDefault();
    if (steps && step !== 'preview') return;
    if (!form.check()) {
      if (steps) setStep('preview');
      return;
    }
    onSave(form.v, 'Active');
  };
  const saveDraft = () => {
    if (!form.v.event || !form.v.product) {
      form.check();
      if (steps) setStep('what');
      return;
    }
    onSave(form.v, 'Draft');
  };
  const modes = (
    <span className={`ace-modes${steps ? ' is-steps' : ''}`}>
      {toggle && <span onClickCapture={() => setSteps(false)}>{toggle}</span>}
      <IconButton
        label={steps ? 'Leave the step-by-step view' : 'Step-by-step view'}
        variant={steps ? 'ghost' : 'outline'}
        className={`layout-toggle ace-steps-btn${steps ? ' is-active' : ''}`}
        aria-pressed={steps}
        onClick={() => setSteps((x) => !x)}
      >
        <GitCommitHorizontal size={16} />
      </IconButton>
    </span>
  );
  return (
    <div className={`ace-page prd-form${wide ? ' country-page--wide' : ''}`}>
      <PageHeader backTo={backTo} title={title} actions={modes} />
      <SetupLayout
        plain
        wide={wide}
        areas={[{ id: 'rule', label: 'Rule' }]}
        area="rule"
        onArea={() => {}}
        progress={{ overall: { done: 0, total: 0 } }}
        onSubmit={submit}
        below={steps ? <StepNav step={step} onStep={goStep} /> : undefined}
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={onCancel}>
              Cancel
            </Button>
            {canDraft && (
              <Button type="button" variant="neutral" block={false} onClick={saveDraft}>
                Save as draft
              </Button>
            )}
            <Button type="submit" block={false} disabled={steps && step !== 'preview'}>
              Submit
            </Button>
          </>
        }
      >
        {steps && <RuleStepper step={step} bad={badSteps} onStep={goStep} />}
        {steps && step === 'preview' ? (
          <RulePreview v={form.v} problems={form.errors} onEdit={goStep} />
        ) : (
          <RuleForm v={form.v} setV={form.setV} errors={form.errors} nameTouched={form.nameTouched} setNameTouched={form.setNameTouched} wide={wide} step={steps ? step : null} />
        )}
      </SetupLayout>
    </div>
  );
}

export function AccRuleNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const back = params.get('back') || RULES_LIST;
  return (
    <RuleFormPage
      title="New posting rule"
      backTo={back}
      start={() => sampleRule({ event: params.get('event'), product: params.get('product'), book: params.get('book') })}
      touched={false}
      onCancel={() => navigate(RULES_LIST)}
      onSave={(v, status) => {
        const r = ruleActions.create(v, status);
        toast(status === 'Draft' ? `${r.id} was saved as a draft.` : `${r.id} was created.`);
        navigate(rulePath(r.id));
      }}
    />
  );
}

/* Edit: /accounting/rules/:id?edit=1; without ?edit the rule opens in the list's slide-over */
export function AccRuleEditPage() {
  const { id } = useParams();
  const key = decodeURIComponent(id);
  const s = useAccEvents();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const r = s.rules.find((x) => x.id === key);
  if (!r)
    return (
      <div className="ace-page">
        <PageHeader backTo={RULES_LIST} title="Rule not found" />
        <EmptyState icon={SearchX} title="No such rule" description={`There is no posting rule ${key}.`} />
      </div>
    );
  if (params.get('edit') !== '1') return <Navigate to={rulePath(r.id)} replace />;
  return (
    <RuleFormPage
      key={r.id}
      title={`Edit ${r.id}`}
      backTo={rulePath(r.id)}
      start={() => ruleFormOf(r)}
      touched
      canDraft={r.status === 'Draft'}
      onCancel={() => navigate(rulePath(r.id))}
      onSave={(v, status) => {
        ruleActions.update(r.id, v, status);
        toast(status === 'Draft' ? `${r.id} saved as a draft.` : `${r.id} saved.`);
        navigate(rulePath(r.id));
      }}
    />
  );
}
