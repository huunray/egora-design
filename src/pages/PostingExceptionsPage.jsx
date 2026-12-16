import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CircleAlert, Eye, MoreVertical, RotateCcw, Wrench } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import Drawer from '../components/Drawer.jsx';
import Menu from '../components/Menu.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SelectField from '../components/SelectField.jsx';
import { useToast } from '../components/Toast.jsx';
import { POSTING_BASE, fmtDate } from '../data/posting/reference.js';
import { findJournal, findRule, isException, journalActions, rulesOf, usePosting, usePostingUser } from '../data/posting/store.js';
import { EntryLines, Facts, History, Mono, PstStatus, useSentForApproval } from './PostingBits.jsx';
import './PostingExceptions.css';

/* Operation › Deals › Posting › Exceptions (spec §12): every journal that is Failed or Held in suspense; each opens in a
   slide-in from the right with what went wrong, what to do next, its lines, details, history and the action. */

const journalPath = (id) => `${POSTING_BASE}/journals/${encodeURIComponent(id)}`;
const rulePath = (id) => `${POSTING_BASE}/rules/${encodeURIComponent(id)}`;
const held = (j) => j.status === 'Held in suspense';
const closedAccount = (j) => /PST-006/.test(j.err ?? '');

// What to do next, by kind of exception (§12.2)
const stepsFor = (j) =>
  held(j)
    ? ['Create the missing posting rule under Posting rules and have it approved.', 'Come back here and press Resolve, choosing the posting rule that should have applied.', 'The correcting entry (debit Suspense) goes for approval; once approved, the amount leaves suspense in the next batch.']
    : closedAccount(j)
      ? ['Ask Finance to reopen the account, or choose another account.', 'If the rule names the wrong account, create a new version of the rule.', 'Come back here and press Retry.']
      : ['Read the general ledger’s reason above.', 'Fix the cause.', 'Come back here and press Retry.'];

function ExceptionPanel({ id, act, onClose }) {
  const s = usePosting();
  const toast = useToast();
  const sent = useSentForApproval();
  const user = usePostingUser();
  const [err, setErr] = useState('');
  const [resolving, setResolving] = useState(false);
  const [ruleId, setRuleId] = useState('');
  const j = id ? s.journals.find((x) => x.id === id) : null;
  const rule = j && j.rule && j.rule !== '—' ? findRule(j.rule) : null;
  const active = j ? rulesOf(j.eventKey, s).filter((r) => r.state === 'ACTIVE') : [];
  const refusedIn = j && !held(j) ? j.batch || '—' : '—';

  const close = () => {
    setErr('');
    setResolving(false);
    setRuleId('');
    onClose();
  };
  const retry = () => {
    const r = journalActions.retry(j.id, user);
    if (r.error) return setErr(r.error);
    toast(`${j.id} is Ready again`);
    close();
  };
  const startResolve = () => {
    setErr('');
    setResolving(true);
    setRuleId(active[0] ? `${active[0].id}` : '');
  };
  const resolve = () => {
    const r = journalActions.resolve(j.id, ruleId, user);
    if (r.error) return setErr(r.error);
    close();
    sent(`Correction ${r.id} for ${j.id} was sent for approval. Once approved, it is Ready with ${j.id} and the amount leaves suspense when both post.`, journalPath(r.id));
  };

  // Retry / Resolve chosen from the row menu: run it once the panel is open, so any error shows inside it
  const done = useRef('');
  useEffect(() => {
    if (!j || !act || done.current === `${j.id}:${act}`) return;
    done.current = `${j.id}:${act}`;
    if (act === 'retry' && !held(j)) retry();
    if (act === 'resolve' && held(j)) startResolve();
  }); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!id) done.current = '';
  }, [id]);

  const footer = j && (
    <div className="pst-ex-foot">
      <Link className="btn btn--neutral btn--inline btn--sm" to={journalPath(j.id)}>
        Open journal
      </Link>
      {rule && (
        <Link className="btn btn--neutral btn--inline btn--sm" to={rulePath(rule.id)}>
          Open posting rule
        </Link>
      )}
      <span className="pst-ex-foot__gap" />
      {held(j) ? (
        resolving ? (
          <>
            <Button variant="neutral" block={false} className="btn--sm" onClick={() => (setResolving(false), setErr(''))}>
              Back
            </Button>
            <Button block={false} className="btn--sm" disabled={!ruleId} onClick={resolve}>
              <CheckCircle2 size={14} />
              Send for approval
            </Button>
          </>
        ) : (
          <Button block={false} className="btn--sm" onClick={startResolve}>
            <Wrench size={14} />
            Resolve
          </Button>
        )
      ) : (
        <Button block={false} className="btn--sm" onClick={retry}>
          <RotateCcw size={14} />
          Retry
        </Button>
      )}
    </div>
  );

  return (
    <Drawer open={Boolean(j)} onClose={close} className="pst-ex-drawer" title={j ? `${j.id} · ${j.status}` : ''} subtitle={j ? `${j.event} · ${j.deal} · value date ${fmtDate(j.date)}` : ''} footer={footer}>
      {j && (
        <div className="pst-ex-body">
          {err && (
            <p className="pst-ex-err" role="alert">
              <CircleAlert size={14} />
              {err}
            </p>
          )}
          <section>
            <h3 className="pst-ex-h">What went wrong</h3>
            <div className="pst-ex-wrong">{j.err || 'The general ledger refused this journal.'}</div>
          </section>

          {resolving ? (
            <section className="pst-ex-resolve">
              <h3 className="pst-ex-h">Resolve</h3>
              {active.length ? (
                <>
                  <SelectField
                    label="Posting rule that should have applied"
                    required
                    value={ruleId}
                    onChange={(e) => (setRuleId(e.target.value), setErr(''))}
                    options={active.map((r) => ({ value: r.id, label: `${r.id} v${r.version} · ${r.name}` }))}
                  />
                  {ruleId && (
                    <>
                      <h4 className="pst-ex-sub">Correcting entry</h4>
                      <EntryLines lines={journalActions.correctionLines(j.id, ruleId)} />
                    </>
                  )}
                </>
              ) : (
                <p className="pst-ex-none">
                  No active posting rule for <Mono>{j.eventKey}</Mono> yet. Create it under Posting rules and have it approved, then resolve.{' '}
                  <Link to={`${POSTING_BASE}/rules/new`}>New posting rule</Link>
                </p>
              )}
            </section>
          ) : (
            <section>
              <h3 className="pst-ex-h">What to do next</h3>
              <ol className="pst-ex-steps">
                {stepsFor(j).map((t, i) => (
                  <li key={i}>
                    <span className="pst-ex-steps__no">{i + 1}</span>
                    {t}
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section>
            <h3 className="pst-ex-h">Entry lines</h3>
            <EntryLines lines={j.lines} />
          </section>
          <section>
            <h3 className="pst-ex-h">Details</h3>
            <Facts
              rows={[
                ['Event', j.eventKey ? <>{j.event} · <Mono>{j.eventKey}</Mono></> : j.event],
                ['Posting rule', rule ? <Link to={rulePath(rule.id)}>{rule.name} · {rule.id}</Link> : '—'],
                ['Trading book', j.book ? <Mono>{j.book}</Mono> : '—'],
                ['Source', j.src],
                ['Batch it was refused in', refusedIn === '—' ? '—' : <Link to={`${POSTING_BASE}/handoff/${encodeURIComponent(refusedIn)}`}>{refusedIn}</Link>],
              ]}
            />
          </section>
          <section>
            <h3 className="pst-ex-h">History</h3>
            <History items={j.hist} />
          </section>
        </div>
      )}
    </Drawer>
  );
}

export function ExceptionsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { journals } = usePosting();
  const rows = journals.filter(isException);
  // the panel open on screen (?open=JNL-…, so it can be linked to)
  const openId = params.get('open');
  const open = (id, act) => setParams(id ? { open: id, ...(act ? { do: act } : {}) } : {}, { replace: true });
  const openJ = openId && findJournal(openId) && isException(findJournal(openId)) ? openId : null;

  const columns = [
    { key: 'id', header: 'Journal ID', sortable: true, render: (j) => <Mono>{j.id}</Mono> },
    { key: 'date', header: 'Value date', sortable: true, render: (j) => fmtDate(j.date) },
    { key: 'deal', header: 'Deal', sortable: true, render: (j) => <Mono>{j.deal}</Mono> },
    { key: 'err', header: 'Problem', wrap: true, render: (j) => <span className="pst-ex-problem">{j.err}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (j) => <PstStatus status={j.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (j) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu
            label={`Actions for ${j.id}`}
            trigger={<MoreVertical size={16} />}
            triggerClassName="row-action"
            items={[
              { label: 'View', icon: Eye, onClick: () => open(j.id) },
              held(j) ? { label: 'Resolve', icon: Wrench, onClick: () => open(j.id, 'resolve') } : { label: 'Retry', icon: RotateCcw, onClick: () => open(j.id, 'retry') },
              { label: 'Open journal', icon: Eye, onClick: () => navigate(journalPath(j.id)) },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="pst-page">
      <PageHeader title="Exceptions" />
      <Panel
        title="All exceptions"
        help="Entries that could not post cleanly. Failed: the general ledger refused it; fix the cause and retry. Held in suspense: no posting rule matched; resolve it with the right rule."
      >
        <DataTable compact pageSize={10} rows={rows} columns={columns} onRowClick={(j) => open(j.id)} empty={<EmptyState icon={CheckCircle2} title="No exceptions" description="Every entry has posted or is waiting for its batch." />} />
      </Panel>
      <ExceptionPanel id={openJ} act={params.get('do')} onClose={() => open(null)} />
    </div>
  );
}
