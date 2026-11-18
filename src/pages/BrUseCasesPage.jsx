import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Banknote,
  BellRing,
  BookOpenCheck,
  CalendarClock,
  Coins,
  FileCheck2,
  Gauge,
  GitPullRequestArrow,
  Handshake,
  Landmark,
  LayoutGrid,
  LayoutTemplate,
  Library,
  Lightbulb,
  Lock,
  Plus,
  Receipt,
  Scale,
  SearchX,
  ShieldAlert,
  Sparkles,
  Table2,
  Vault,
  X,
} from 'lucide-react';
import Panel from '../components/Panel.jsx';
import Tabs from '../components/Tabs.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import Drawer from '../components/Drawer.jsx';
import { chooseInto } from '../components/BrWhereDialog.jsx';
import { Shell, NewRuleModal, BrTemplatesTab } from './BrCatalogPages.jsx';
import { rulePath } from '../config/businessRules.js';
import { UC_CATEGORIES, UC_COMPLEXITY, USE_CASES, ucCategory, useCaseTerms } from '../data/brUseCases.js';
import {
  applyUseCase,
  draftVersion,
  findBrRule,
  isLocked,
  latestVersionNo,
  liveVersion,
  lockMessageOf,
  brAlert,
  plainOf,
  ruleStatus,
  termById,
  useBrRules,
  useBrTemplates,
  useBrVocabulary,
  useCaseRulePrefill,
  useCaseTarget,
} from '../data/businessRules.js';
import './BusinessRules.css';
import './BrScreens.css';
import '../components/BrChanges.css';
import './BrUseCases.css';

/*
 * Configuration › Business Rules › Use cases (13 Nov 2026): the library of ready-made business scenarios
 * (src/data/brUseCases.js) and, on a second tab, the saved templates. A use case opens a preview; "Use this use case"
 * copies its decisions into a draft of the rule it belongs to (or a new rule), ready to check and submit.
 */

const CATEGORY_ICONS = {
  deals: Handshake,
  posting: BookOpenCheck,
  txn: ArrowLeftRight,
  gl: Landmark,
  approvals: GitPullRequestArrow,
  settlement: Banknote,
  limits: Gauge,
  compliance: Scale,
  aml: ShieldAlert,
  confirmations: FileCheck2,
  pricing: Receipt,
  mmfi: Coins,
  eod: CalendarClock,
  collateral: Vault,
  alerts: BellRing,
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const TYPE_LABEL = { list: 'List', number: 'Number', amount: 'Amount', date: 'Date' };
// outputs in a line: short value lists in full, long ones (e.g. GL accounts) as a count
const outputsLine = (outputs) => outputs.map((o) => (o.values ? (o.values.length <= 5 ? `${o.name} (${o.values.join('/')})` : `${o.name} (${o.values.length} choices)`) : o.name)).join(', ');

export default function BrUseCasesPage() {
  const [params, setParams] = useSearchParams();
  const templates = useBrTemplates();
  const tab = params.get('tab') === 'templates' ? 'templates' : 'library';
  const [choosing, setChoosing] = useState(false);
  return (
    <Shell
      title={
        <>
          Use cases <span className="brs-count">{USE_CASES.length} ready-made</span>
        </>
      }
      actions={
        tab === 'templates' && (
          <Button block={false} onClick={() => setChoosing(true)}>
            <Plus size={16} /> New template
          </Button>
        )
      }
    >
      <Panel className="ucp">
        <div className="ucp__tabs">
        <Tabs
          label="Use cases"
          value={tab}
          onChange={(t) => setParams(t === 'templates' ? { tab: 'templates' } : {}, { replace: true })}
          tabs={[
            { value: 'library', label: 'Use case library', icon: Library, count: USE_CASES.length },
            { value: 'templates', label: 'Saved templates', icon: LayoutTemplate, count: templates.length },
          ]}
        />
        </div>
        {tab === 'library' ? <UseCaseLibrary /> : <BrTemplatesTab choosing={choosing} setChoosing={setChoosing} />}
      </Panel>
    </Shell>
  );
}

/* ---------- the library ---------- */

function UseCaseLibrary({ inModal = false, ruleKey: ruleProp = null, onDone }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  useBrRules();
  const [modalRule, setModalRule] = useState(ruleProp);
  const ruleKey = inModal ? modalRule : params.get('rule');
  const forRule = ruleKey ? findBrRule(ruleKey) : null;
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const [complexity, setComplexity] = useState(ALL);
  const [works, setWorks] = useState(ALL);
  const [openId, setOpenId] = useState(null);
  const [newRuleFor, setNewRuleFor] = useState(null); // { uc, locked }

  // everything except the category: the side list counts from this
  const base = useMemo(() => {
    const q = query.trim().toLowerCase();
    return USE_CASES.filter((u) => {
      if (ruleKey && u.target.ruleKey !== ruleKey) return false;
      if (complexity !== ALL && u.complexity !== complexity) return false;
      if (works === 'Adds to an existing rule' && !u.target.ruleKey) return false;
      if (works === 'Creates a new rule' && !u.target.newRule) return false;
      if (!q) return true;
      const target = u.target.ruleKey ? findBrRule(u.target.ruleKey)?.name : u.target.newRule.name;
      return [u.title, u.summary, u.why, ucCategory(u.category).name, target, ...u.tags].some((x) => String(x ?? '').toLowerCase().includes(q));
    });
  }, [query, complexity, works, ruleKey]);
  const shown = cat === 'all' ? base : base.filter((u) => u.category === cat);
  const groups = UC_CATEGORIES.map((c) => ({ c, items: shown.filter((u) => u.category === c.id) })).filter((g) => g.items.length);
  const open = USE_CASES.find((u) => u.id === openId) ?? null;

  const clearRule = () => {
    if (inModal) return setModalRule(null);
    const next = new URLSearchParams(params);
    next.delete('rule');
    setParams(next, { replace: true });
  };
  const goToDraft = (res) => {
    onDone?.();
    return navigate(`${rulePath(res.key)}?v=${res.no}${res.firstId ? `&d=${res.firstId}` : '&tab=table'}`);
  };
  const use = async (u) => {
    const tg = useCaseTarget(u);
    if (tg.isNew) return setNewRuleFor({ uc: u, locked: false });
    if (isLocked(tg.rule)) return setNewRuleFor({ uc: u, locked: true });
    // a live rule: this version (changed in place once approved) or a new version
    const into = await chooseInto(tg.rule.key);
    if (!into) return;
    if (into.error) return brAlert('error', into.error);
    const res = applyUseCase(u.id, { into });
    if (!res.ok) return res.locked ? setNewRuleFor({ uc: u, locked: true }) : setNewRuleFor(null);
    setOpenId(null);
    goToDraft(res);
  };

  return (
    <div className={`ucl${inModal ? ' ucl--modal' : ''}`}>
      {/* categories */}
      <nav className="ucl__cats" aria-label="Categories">
        <button type="button" className={`ucl__cat${cat === 'all' ? ' is-on' : ''}`} onClick={() => setCat('all')}>
          <span className="ucl__cat-icon brs-tone-0">
            <LayoutGrid size={13} />
          </span>
          <span className="ucl__cat-name">All use cases</span>
          <span className="ucl__cat-n">{base.length}</span>
        </button>
        <span className="ucl__cats-rule" />
        {UC_CATEGORIES.map((c) => {
          const Icon = CATEGORY_ICONS[c.id] ?? Sparkles;
          const n = base.filter((u) => u.category === c.id).length;
          return (
            <button key={c.id} type="button" className={`ucl__cat${cat === c.id ? ' is-on' : ''}${n ? '' : ' is-empty'}`} onClick={() => setCat(c.id)}>
              <span className={`ucl__cat-icon brs-tone-${c.tone}`}>
                <Icon size={13} />
              </span>
              <span className="ucl__cat-name">{c.name}</span>
              <span className="ucl__cat-n">{n}</span>
            </button>
          );
        })}
      </nav>

      {/* cards */}
      <div className="ucl__main">
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="What do you want to do? e.g. hold payments, T-bill postings…"
          filters={[
            { key: 'complexity', label: 'Complexity', allLabel: 'All', value: complexity, options: UC_COMPLEXITY, onChange: setComplexity },
            { key: 'works', label: 'Works on', allLabel: 'All', value: works, options: ['Adds to an existing rule', 'Creates a new rule'], onChange: setWorks },
          ]}
        />
        {ruleKey && (
          <div className="ucl__for">
            <span>
              Use cases for <b>{forRule?.name ?? ruleKey}</b>
            </span>
            <button type="button" aria-label="Show every use case" title="Show every use case" onClick={clearRule}>
              <X size={13} />
            </button>
          </div>
        )}
        {groups.length === 0 ? (
          <div className="ucl__empty">
            <EmptyState icon={SearchX} title="No use cases match" description={ruleKey ? 'No ready-made use case adds to this rule yet. Show every use case, or start a new decision in the rule.' : 'Try other words, or clear the filters.'} />
          </div>
        ) : (
          groups.map(({ c, items }) => {
            const Icon = CATEGORY_ICONS[c.id] ?? Sparkles;
            return (
              <section key={c.id} className="ucl__group" aria-label={c.name}>
                <header className="ucl__group-head">
                  <span className={`ucl__cat-icon brs-tone-${c.tone}`}>
                    <Icon size={13} />
                  </span>
                  <h3>{c.name}</h3>
                  <span className="ucl__group-n">{items.length}</span>
                  <p>{c.blurb}</p>
                </header>
                <div className="ucl__grid">
                  {items.map((u) => (
                    <UseCaseCard key={u.id} u={u} tone={c.tone} Icon={Icon} onOpen={() => setOpenId(u.id)} />
                  ))}
                </div>
              </section>
            );
          })
        )}
      </div>

      {inModal ? (
        <div className={`ucm-preview${open ? ' is-open' : ''}`} aria-hidden={!open}>
          {open && (
            <>
              <header className="ucm-preview__head">
                <div>
                  <h3>{open.title}</h3>
                  <p>
                    {ucCategory(open.category).name} · {open.complexity}
                  </p>
                </div>
                <button type="button" className="ucm__x" aria-label="Back to the use cases" onClick={() => setOpenId(null)}>
                  <X size={16} />
                </button>
              </header>
              <div className="ucm-preview__body">
                <UseCasePreview u={open} />
              </div>
              <footer className="ucm-preview__foot">
                <PreviewFooter u={open} onClose={() => setOpenId(null)} onUse={() => use(open)} />
              </footer>
            </>
          )}
        </div>
      ) : (
      <Drawer
        open={Boolean(open)}
        onClose={() => setOpenId(null)}
        title={open?.title ?? ''}
        subtitle={open ? `${ucCategory(open.category).name} · ${open.complexity}` : ''}
        footer={open && <PreviewFooter u={open} onClose={() => setOpenId(null)} onUse={() => use(open)} />}
      >
        {open && <UseCasePreview u={open} />}
      </Drawer>
      )}

      {newRuleFor && (
        <NewRuleModal
          key={newRuleFor.uc.id}
          title={newRuleFor.locked ? 'Create as a new rule' : 'New rule from a use case'}
          initial={useCaseRulePrefill(newRuleFor.uc)}
          lead={
            <p className="ucl__modal-lead">
              <Library size={14} />
              <span>
                From <b>{newRuleFor.uc.title}</b>: {contentsOf(newRuleFor.uc)} will be added to v1 as a draft.
              </span>
            </p>
          }
          onClose={() => setNewRuleFor(null)}
          onCreate={(form) => {
            const res = applyUseCase(newRuleFor.uc.id, { asNewRule: true, form });
            if (!res.ok) return res;
            setNewRuleFor(null);
            setOpenId(null);
            goToDraft(res);
            return res;
          }}
        />
      )}
    </div>
  );
}

const contentsOf = (u) => [u.decisions.length && plural(u.decisions.length, 'decision'), u.table && plural(u.table.rows.length, 'table row')].filter(Boolean).join(' and ');

function UseCaseCard({ u, tone, Icon, onOpen }) {
  const tg = useCaseTarget(u);
  const locked = !tg.isNew && isLocked(tg.rule);
  return (
    <button type="button" className={`ucl-card brs-tone-${tone}`} onClick={onOpen}>
      <span className="ucl-card__top">
        <span className="ucl__cat-icon">
          <Icon size={13} />
        </span>
        <span className="ucl-card__meta">
          <span className="ucl-card__n">{contentsOf(u)}</span>
          <span className={`ucl-card__cx ucl-card__cx--${u.complexity.toLowerCase()}`}>{u.complexity}</span>
        </span>
      </span>
      <b className="ucl-card__title">{u.title}</b>
      <span className="ucl-card__sum">{u.summary}</span>
      <span className="ucl-card__tags">
        {u.tags.slice(0, 3).map((t) => (
          <span key={t}>{t}</span>
        ))}
      </span>
      <span className="ucl-card__foot">
        <span className="ucl-card__target" title={tg.isNew ? `Creates the rule ${tg.rule.name}` : `Adds to ${tg.rule?.name}`}>
          {tg.isNew ? <Sparkles size={12} /> : locked ? <Lock size={12} /> : <ArrowRight size={12} />}
          {tg.isNew ? `New rule · ${tg.rule.name}` : `Adds to · ${tg.rule?.name}`}
        </span>
      </span>
    </button>
  );
}

/* ---------- the preview (drawer) ---------- */

function UseCasePreview({ u }) {
  useBrVocabulary();
  const tg = useCaseTarget(u);
  const rule = tg.rule;
  const status = !tg.isNew ? ruleStatus(rule) : null;
  const locked = !tg.isNew && isLocked(rule);
  const draft = !tg.isNew ? draftVersion(rule) : null;
  const live = !tg.isNew ? liveVersion(rule) : null;
  const terms = useCaseTerms(u).map(termById).filter(Boolean);
  const cat = ucCategory(u.category);
  return (
    <div className="ucp">
      <p className="ucp__lead">{u.summary}</p>
      <div className={`ucp__why brs-tone-${cat.tone}`}>
        <Lightbulb size={14} />
        <span>
          <b>When to use it.</b> {u.why}
        </span>
      </div>
      <div className="ucp__tags">
        {u.tags.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>

      <section>
        <h4 className="brc-title">Where it goes</h4>
        {tg.isNew ? (
          <div className="ucp__target">
            <div className="ucp__target-head">
              <Sparkles size={14} />
              <b>Creates a new rule</b>
              <span className="ucp__mono">{tg.settings.key}</span>
            </div>
            <dl className="ucp__facts">
              {[
                ['Rule', tg.settings.name],
                ['Question', tg.settings.question],
                ['Domain', tg.settings.domain],
                ['Called by', tg.settings.module],
                ['Outputs', tg.settings.outputs],
                ['Owner', tg.settings.owner],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <p className="ucp__note">The rule starts with v1 as a draft holding these decisions. You check them, then submit.</p>
          </div>
        ) : (
          <div className="ucp__target">
            <div className="ucp__target-head">
              <ArrowRight size={14} />
              <b>{rule.name}</b>
              <span className="ucp__mono">{rule.key}</span>
              <span className={`br-pill br-pill--${status.tone}`}>{status.label}</span>
            </div>
            <dl className="ucp__facts">
              <div>
                <dt>Question</dt>
                <dd>{rule.question}</dd>
              </div>
              <div>
                <dt>Outputs</dt>
                <dd>{outputsLine(rule.outputs)}</dd>
              </div>
            </dl>
            {locked ? (
              <div className="ucp__locked" role="note">
                <Lock size={14} />
                <span>
                  {lockMessageOf(rule)} You can still use this as the start of a <b>new rule</b>.
                </span>
              </div>
            ) : (
              <p className="ucp__note">
                {live ? `You choose where it goes: live v${live.no} itself (changed once approved) or ${draft ? `the open draft v${draft.no}` : `a new version v${latestVersionNo(rule) + 1}`}.` : draft ? `Goes into the open draft v${draft.no}.` : `Starts draft v${latestVersionNo(rule) + 1}.`} Nothing is submitted until you press Submit for approval.
              </p>
            )}
          </div>
        )}
      </section>

      {u.decisions.length > 0 && (
        <section>
          <h4 className="brc-title">
            Decisions <span>{u.decisions.length}</span>
          </h4>
          <ol className="ucp__decs">
            {u.decisions.map((d) => (
              <li key={d.name} className="ucp__dec">
                <div className="ucp__dec-head">
                  <b>{d.name}</b>
                  <span>Priority {d.priority}</span>
                </div>
                <p className="ucp__dec-desc">{d.description}</p>
                <p className="brc-logic">{plainOf({ ...d, owner: rule.owner }, rule)}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {u.table && (
        <section>
          <h4 className="brc-title">
            Decision table <span>{u.table.rows.length} rows</span>
          </h4>
          <div className="ucp__table-meta">
            <Table2 size={13} />
            <b>{u.table.name}</b>
            <span>{u.table.hitPolicy}</span>
            <span>adds a default row if the rule has no table</span>
          </div>
          <div className="ucp__table-wrap">
            <table className="ucp__table">
              <thead>
                <tr>
                  <th>Row</th>
                  {u.table.condCols.map((c) => (
                    <th key={c}>{termById(c)?.label ?? c}</th>
                  ))}
                  {u.table.outCols.map((c) => (
                    <th key={c} className="is-out">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {u.table.rows.map((r) => (
                  <tr key={r.name}>
                    <td>{r.name}</td>
                    {u.table.condCols.map((c) => (
                      <td key={c} className={r.cells[c] ? '' : 'is-any'}>
                        {r.cells[c] ?? '–'}
                      </td>
                    ))}
                    {u.table.outCols.map((c) => (
                      <td key={c} className="is-out">
                        {r.outputs[c] || '–'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <h4 className="brc-title">
          Terms it reads <span>{terms.length}</span>
        </h4>
        <div className="ucp__terms">
          {terms.map((t) => (
            <span key={t.id} className="ucp__term">
              {t.label}
              <small>
                {TYPE_LABEL[t.type] ?? t.type} · {t.source}
              </small>
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

function PreviewFooter({ u, onClose, onUse }) {
  const tg = useCaseTarget(u);
  const locked = !tg.isNew && isLocked(tg.rule);
  return (
    <span className="ucp__foot">
      <Button variant="neutral" block={false} className="br-btn-sm" onClick={onClose}>
        Cancel
      </Button>
      <Button block={false} className="br-btn-sm" onClick={onUse}>
        {locked ? <Plus size={14} /> : <Library size={14} />}
        {locked ? 'Create as a new rule' : 'Use this use case'}
      </Button>
    </span>
  );
}


/* ---------- "Start from a use case": the whole library in a big pop-up ---------- */
export function UseCasePicker({ open, onClose, ruleKey = null }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && !document.querySelector('.ucm-preview.is-open, .modal') && onClose();
    document.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="ucm" role="presentation">
      <div className="ucm__scrim" onClick={onClose} />
      <div className="ucm__card" role="dialog" aria-modal="true" aria-label="Start from a use case">
        <header className="ucm__head">
          <span className="ucm__icon">
            <Library size={17} />
          </span>
          <div>
            <h2>Start from a use case</h2>
            <p>{USE_CASES.length} ready-made business scenarios</p>
          </div>
          <button type="button" className="ucm__x" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="ucm__body">
          <UseCaseLibrary inModal ruleKey={ruleKey} onDone={onClose} />
        </div>
      </div>
    </div>,
    document.body
  );
}
