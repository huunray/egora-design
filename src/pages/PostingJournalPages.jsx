import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, CalendarDays, Eye, FileStack, FileText, MoreVertical, Plus, RotateCcw, RefreshCw, SearchX, Sigma, Undo2, Wrench, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import DataTable from '../components/DataTable.jsx';
import DetailSection from '../components/DetailSection.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FactCards from '../components/FactCard.jsx';
import RecordHero from '../components/RecordHero.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import Menu from '../components/Menu.jsx';
import Modal from '../components/Modal.jsx';
import SelectField from '../components/SelectField.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import TextField from '../components/TextField.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { Select } from '../components/Dropdown.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import { businessDate, findRule, handoffActions, journalActions, journalTotal, usePosting, usePostingUser } from '../data/posting/store.js';
import { creditTotal, debitTotal, validateManual } from '../data/posting/engine.js';
import { ACCOUNTS, JOURNAL_STATUSES, KINDS, MJ_REASONS, POSTING_BASE, fmtAmt, fmtDate, fmtNum } from '../data/posting/reference.js';
import { EntryLines, Mono, Num, PstStatus, RecordSplit, ReviewPanel, Two, activityOf, useSentForApproval } from './PostingBits.jsx';
import './BpLibrary.css';
import './Products.css';
import './PostingJournals.css';

/* Operation › Posting › Journals (spec §10): one list of automatic and manual journals, the journal view, and
   New manual journal. A posted journal is never edited, only reversed. */

const LIST = `${POSTING_BASE}/journals`;
const journalPath = (id) => `${LIST}/${encodeURIComponent(id)}`;
// a journal field worth a box: set, and not the '—' placeholder
const shown = (v) => v != null && v !== '' && v !== '—';
const DESCRIPTION =
  'A journal is one accounting entry: a debit to one account and an equal credit to another. Automatic journals are built from an event and its posting rule; manual journals are keyed by a person. A posted journal is never edited, only reversed.';

/* ---------- list ---------- */
export function JournalsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const user = usePostingUser();
  const s = usePosting();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [picked, setPicked] = useState([]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return s.journals.filter((j) => (kind === ALL || j.kind === kind) && (status === ALL || j.status === status) && (!t || [j.id, j.deal, j.event].some((x) => String(x ?? '').toLowerCase().includes(t))));
  }, [s.journals, q, kind, status]);
  // every row can be ticked; only the Ready ones among the ticked go into a hand-off batch
  const shownIds = rows.map((j) => j.id);
  const chosen = picked.filter((id) => s.journals.some((j) => j.id === id));
  const readyChosen = chosen.filter((id) => s.journals.find((j) => j.id === id)?.status === 'Ready');
  const allOn = shownIds.length > 0 && shownIds.every((id) => chosen.includes(id));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const retry = (j) => {
    const r = journalActions.retry(j.id, user);
    toast(r.error ?? `${j.id} retried; it is Ready`, r.error ? { tone: 'warning' } : undefined);
  };
  const items = (j) =>
    [
      { label: 'View', icon: Eye, onClick: () => navigate(journalPath(j.id)) },
      j.status === 'Posted' && { label: 'Reverse', icon: Undo2, onClick: () => navigate(`${journalPath(j.id)}?do=reverse`) },
      j.status === 'Failed' && { label: 'Retry', icon: RefreshCw, onClick: () => retry(j) },
      j.status === 'Held in suspense' && { label: 'Resolve', icon: Wrench, onClick: () => navigate(`${journalPath(j.id)}?do=resolve`) },
    ].filter(Boolean);

  const columns = [
    {
      key: 'pick',
      header: (
        <input type="checkbox" className="pst-jn-check" aria-label="Select every journal shown" checked={allOn} disabled={!shownIds.length} onChange={() => setPicked(allOn ? chosen.filter((id) => !shownIds.includes(id)) : [...new Set([...chosen, ...shownIds])])} />
      ),
      width: 36,
      render: (j) => (
        <span onClick={(e) => e.stopPropagation()}>
          <input type="checkbox" className="pst-jn-check" aria-label={`Select ${j.id}`} checked={chosen.includes(j.id)} onChange={() => toggle(j.id)} />
        </span>
      ),
    },
    {
      key: 'id',
      header: 'Journal ID',
      sortable: true,
      render: (j) => (
        <Link to={journalPath(j.id)} className="cell-link" onClick={(e) => e.stopPropagation()}>
          <Mono>{j.id}</Mono>
        </Link>
      ),
    },
    { key: 'date', header: 'Value date', sortable: true, render: (j) => fmtDate(j.date) },
    { key: 'deal', header: 'Deal', sortable: true, render: (j) => <Mono>{j.deal}</Mono> },
    { key: 'event', header: 'Event', sortable: true, wrap: true },
    { key: 'total', header: 'Debit total', align: 'right', sortable: true, sortValue: journalTotal, render: (j) => <Num v={journalTotal(j)} /> },
    { key: 'status', header: 'Status', sortable: true, render: (j) => <PstStatus status={j.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (j) => (
        <span onClick={(e) => e.stopPropagation()}>
          <Menu label={`Actions for ${j.id}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={items(j)} />
        </span>
      ),
    },
  ];

  const addToBatch = () => {
    const r = handoffActions.create(readyChosen, user);
    if (r.error) return toast(r.error, { tone: 'warning' });
    toast(r.message);
    setPicked([]);
    navigate(`${POSTING_BASE}/handoff/${r.id}`);
  };

  return (
    <div className="pst-page">
      <PageHeader title="Journals" />
      <Panel title="All journals" help={DESCRIPTION}>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search journal ID, deal or event…"
          filters={[
            { key: 'kind', label: 'Kind', allLabel: 'All', value: kind, options: KINDS, onChange: setKind },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: JOURNAL_STATUSES, onChange: setStatus },
          ]}
          actions={
            <>
              {readyChosen.length > 0 && (
                <Button variant="neutral" block={false} className="btn--sm" onClick={addToBatch}>
                  <FileStack size={15} /> Add to hand-off batch ({readyChosen.length})
                </Button>
              )}
              <Button block={false} className="btn--sm" onClick={() => navigate(`${LIST}/new`)}>
                <Plus size={15} /> New manual journal
              </Button>
            </>
          }
        />
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={20}
          compact
          onRowClick={(j) => navigate(journalPath(j.id))}
          rowClass={(j) => (j.status === 'Rejected' || j.status === 'Reversed' ? 'row-muted' : '')}
          empty={s.journals.length ? <EmptyState icon={SearchX} title="No matching journals" description="Try a different search or clear the filters." /> : <EmptyState icon={BookOpen} title="No journals yet" />}
        />
      </Panel>
    </div>
  );
}

/* ---------- view (full page) ---------- */
export function JournalViewPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const sent = useSentForApproval();
  const user = usePostingUser();
  const s = usePosting();
  const j = s.journals.find((x) => x.id === id);
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState(null); // 'reverse' | 'resolve'
  const [reason, setReason] = useState('');
  const [ruleId, setRuleId] = useState('');
  const [err, setErr] = useState('');

  // ?do=reverse / ?do=resolve (from the list's row menu) opens that dialog
  useEffect(() => {
    const d = params.get('do');
    if (!d || !j) return;
    if ((d === 'reverse' && j.status === 'Posted') || (d === 'resolve' && j.status === 'Held in suspense')) open(d);
    const next = new URLSearchParams(params);
    next.delete('do');
    setParams(next, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!j)
    return (
      <div className="pst-page">
        <PageHeader backTo={LIST} title="Journal" />
        <Panel>
          <EmptyState icon={SearchX} title="Journal not found" description="Go back to Journals to pick another." />
        </Panel>
      </div>
    );

  const rules = s.rules.filter((r) => r.event === j.eventKey && r.state === 'ACTIVE');
  function open(d) {
    setDialog(d);
    setErr('');
    setReason('');
    setRuleId(d === 'resolve' ? s.rules.find((r) => r.event === j.eventKey && r.state === 'ACTIVE')?.id ?? '' : '');
  }
  const reverse = () => {
    const r = journalActions.reverse(j.id, reason, user);
    if (r.error) return setErr(r.error);
    setDialog(null);
    sent(`Reversal ${r.id} of ${j.id} was sent for approval. Once it is approved and posted, ${j.id} shows Reversed.`, journalPath(r.id));
  };
  const resolve = () => {
    const r = journalActions.resolve(j.id, ruleId, user);
    if (r.error) return setErr(r.error);
    setDialog(null);
    sent(`Correction ${r.id} was sent for approval. Once it is approved, ${j.id} leaves suspense.`, journalPath(r.id));
  };
  const retry = () => {
    const r = journalActions.retry(j.id, user);
    if (r.error) return setNotice(r.error);
    setNotice('');
    toast(`${j.id} retried; it is Ready`);
  };

  const rule = j.rule && j.rule !== '—' ? findRule(j.rule, j.ruleVersion, s) ?? findRule(j.rule, undefined, s) : null;
  const ev = j.eventKey ? s.events.find((e) => e.key === j.eventKey) : null;
  const total = journalTotal(j);
  const why = j.why;

  const failed = j.status === 'Failed' || j.status === 'Held in suspense';
  return (
    <div className="pst-page">
      <PageHeader
        backTo={LIST}
        title={j.id}
        actions={
          <>
            {j.status === 'Posted' && (
              <Button variant="neutral" block={false} className="btn--sm" onClick={() => open('reverse')}>
                <Undo2 size={14} />
                Reverse
              </Button>
            )}
            {j.status === 'Failed' && (
              <Button block={false} className="btn--sm" onClick={retry}>
                <RotateCcw size={14} />
                Retry
              </Button>
            )}
            {j.status === 'Held in suspense' && (
              <Button block={false} className="btn--sm" onClick={() => open('resolve')}>
                <Wrench size={14} />
                Resolve
              </Button>
            )}
          </>
        }
      />

      <RecordSplit label="Journals" placeholder="Search journals…" items={s.journals.map((x) => ({ id: x.id, title: x.id, sub: `${x.kind} · ${x.event}` }))} current={j.id} to={journalPath} onPick={() => setNotice('')}>
        <RecordHero visual={<BookOpen size={22} strokeWidth={1.7} />} title={j.id} subtitle={[j.kind, j.event, j.deal !== '—' ? j.deal : null].filter(Boolean).join(' · ')} badge={<PstStatus status={j.status} />} />
        {notice && <Callout tone="danger" title={notice} />}
        {j.status === 'Pending approval' && (
          <ReviewPanel
            title={`${j.kind} journal pending approval`}
            maker={j.by}
            user={user}
            returnLabel="Reject"
            onApprove={() => {
              const r = journalActions.approve(j.id, user);
              toast(r.error ?? `${j.id} approved; it is Ready`, r.error ? { tone: 'warning' } : undefined);
            }}
            onReturn={(text) => {
              const r = journalActions.reject(j.id, text, user);
              if (!r.error) toast(`${j.id} rejected`);
              return r;
            }}
            onWithdraw={() => {
              journalActions.withdraw(j.id, user);
              toast(`${j.id} withdrawn`);
            }}
          >
            {fmtAmt(total)} debit total{j.of ? `, relates to ${j.of}` : ''}.
          </ReviewPanel>
        )}
        {failed && j.err && (
          <Callout tone="danger" title="What went wrong">
            {j.err}
          </Callout>
        )}
        <FactCards
          facts={[
            { label: 'Kind', value: j.kind, icon: FileText, tone: 'purple' },
            { label: 'Value date', value: fmtDate(j.date), icon: CalendarDays, tone: 'blue' },
            { label: 'Debit total (NGN)', value: fmtNum(total), icon: Sigma, tone: 'green' },
            { label: 'Batch', value: shown(j.batch) ? j.batch : 'Not in a batch', icon: FileStack, tone: 'amber' },
          ]}
        />
        <DetailSection
          title="Journal details"
          fields={[
            ['Kind', j.kind],
            ['Value date', fmtDate(j.date)],
            ['Event', ev ? <Two key="e" top={ev.label} sub={ev.key} bold={false} /> : j.event],
            shown(j.deal) && ['Deal', <Mono key="d">{j.deal}</Mono>],
            rule && ['Posting rule', <Link key="r" className="cell-link" to={`${POSTING_BASE}/rules/${rule.id}?v=${rule.version}`}><Two top={rule.name} sub={`${rule.id} · v${j.ruleVersion || rule.version}`} /></Link>],
            shown(j.group) && ['Transaction group', j.group],
            shown(j.book) && ['Trading book', <Mono key="b">{j.book}</Mono>],
            shown(j.src) && ['Source', j.src],
            shown(j.batch) && ['Batch', <Link key="bt" className="cell-link" to={`${POSTING_BASE}/handoff/${j.batch}`}>{j.batch}</Link>],
            shown(j.glref) && ['Ledger reference', <Mono key="g">{j.glref}</Mono>],
            ['Raised by', j.by],
            shown(j.of) && ['Related journal', <Link key="of" className="cell-link" to={journalPath(j.of)}>{j.of}</Link>],
            ...(why
              ? [
                  ['Reason', why.reason],
                  ['Reference', <Mono key="ref">{why.ref}</Mono>],
                  ['Narrative', why.narrative, { wide: true }],
                  ...(why.rejected ? [['Rejected because', why.rejected, { wide: true }]] : []),
                ]
              : []),
          ].filter(Boolean)}
        />
        <Panel title="Entry lines" count={j.lines.length}>
          <EntryLines lines={j.lines} />
        </Panel>
        <RecordActivity items={activityOf(j.hist)} />
      </RecordSplit>

      {/* Reverse: a Reversal journal with the sides swapped, waiting for approval (PST-007 if one exists) */}
      <Modal
        open={dialog === 'reverse'}
        onClose={() => setDialog(null)}
        icon={Undo2}
        title={`Reverse ${j.id}`}
        description="A reversal journal with the sides swapped is sent for approval."
        size="sm"
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button block={false} onClick={reverse}>
              Send for approval
            </Button>
          </>
        }
      >
        <TextAreaField label="Reason" required rows={3} value={reason} onChange={(e) => (setReason(e.target.value), setErr(''))} error={err} />
      </Modal>

      {/* Resolve: pick the rule that should have applied; a correction moves the amount out of suspense */}
      <Modal
        open={dialog === 'resolve'}
        onClose={() => setDialog(null)}
        icon={Wrench}
        title={`Resolve ${j.id}`}
        size="md"
        actions={
          <>
            <Button variant="neutral" block={false} onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button block={false} disabled={!rules.length} onClick={resolve}>
              Send for approval
            </Button>
          </>
        }
      >
        {rules.length ? (
          <div className="pst-jn-resolve">
            <SelectField label="Posting rule that should have applied" required value={ruleId} options={rules.map((r) => ({ value: r.id, label: `${r.id} · ${r.name}` }))} onChange={(e) => (setRuleId(e.target.value), setErr(''))} error={err} />
            {ruleId && <EntryLines lines={journalActions.correctionLines(j.id, ruleId)} />}
          </div>
        ) : (
          <Callout tone="warning" title={`No active posting rule for ${j.eventKey}`}>
            Create the missing posting rule under <Link to={`${POSTING_BASE}/rules/new`}>Posting rules</Link> and have it approved, then resolve.
          </Callout>
        )}
      </Modal>
    </div>
  );
}

/* ---------- New manual journal (full page) ---------- */
const blankLine = (side = 'Debit') => ({ side, account: '', amount: '' });
const sampleManual = () => ({
  date: businessDate(),
  reason: 'Period-end adjustment',
  ref: 'FIN/ADJ/2026/131',
  narrative: 'Interest accrued on FGN bond coupons not yet picked up by the accrual run.',
  lines: [
    { side: 'Debit', account: '10410001', amount: '2500000' },
    { side: 'Credit', account: '40120001', amount: '2500000' },
  ],
});
const digits = (s) => String(s ?? '').replace(/[^\d.]/g, '');
const grouped = (s) => {
  const [i, d] = digits(s).split('.');
  return `${(i ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${d !== undefined ? `.${d}` : ''}`;
};

export function ManualJournalNewPage() {
  const navigate = useNavigate();
  const user = usePostingUser();
  const sent = useSentForApproval();
  const { wide, toggle } = useWideLayout();
  const [v, setV] = useState(sampleManual);
  const [tried, setTried] = useState(false);
  const errors = tried ? validateManual(v, businessDate()) : {};
  const lineErrors = [errors.lines, errors.account].filter(Boolean);
  const setLine = (i, k, x) => setV({ ...v, lines: v.lines.map((l, j) => (j === i ? { ...l, [k]: x } : l)) });
  const d = debitTotal(v.lines);
  const c = creditTotal(v.lines);

  const submit = (e) => {
    e?.preventDefault();
    setTried(true);
    const r = journalActions.createManual(v, user);
    if (r.errors) return;
    sent(`Manual journal ${r.id} was sent for approval. It becomes Ready once the approver approves it.`, journalPath(r.id));
  };

  return (
    <div className="pst-page">
      <PageHeader backTo={LIST} title="New manual journal" actions={toggle} />
      {Object.keys(errors).length > 0 && (
        <Callout tone="danger" title={`Fix ${Object.keys(errors).length === 1 ? 'this' : `these ${Object.keys(errors).length}`} before submitting`}>
          <ul className="pst-jn-errors">
            {[...new Set(Object.values(errors))].map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Callout>
      )}
      <FormLayout
        onSubmit={submit}
        autoFill={false}
        wide={wide}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <>
            <Button type="button" variant="neutral" block={false} onClick={() => navigate(LIST)}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Submit
            </Button>
          </>
        }
      >
        <FormSection title="Journal" row={1} fold={false}>
          <TextField label="Value date" type="date" required value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} error={errors.date} />
          <SelectField label="Reason" required value={v.reason} options={MJ_REASONS} onChange={(e) => setV({ ...v, reason: e.target.value })} />
          <TextField label="Reference" required value={v.ref} onChange={(e) => setV({ ...v, ref: e.target.value })} placeholder="e.g. FIN/ADJ/2026/131" />
          <TextField label="Narrative" required value={v.narrative} onChange={(e) => setV({ ...v, narrative: e.target.value })} placeholder="What the journal corrects and why" />
        </FormSection>
        <FormSection title="Entry lines" row={2} header={false} fold={false}>
          <div className={`form-section__full field bp-rows prd-rows${lineErrors.length ? ' field--error' : ''}`} role="group" aria-label="Entry lines">
            <div className="rows-head">
              <span className="field__label">
                Entry lines<span className="field__req">*</span>
              </span>
              <button type="button" className="rows-add" onClick={() => setV({ ...v, lines: [...v.lines, blankLine(d > c ? 'Credit' : 'Debit')] })}>
                <Plus size={13} />
                Add line
              </button>
            </div>
            <div className="bp-rows__scroll">
              <table className="bp-rows__table">
                <thead>
                  <tr>
                    <th className="pst-jn-side">Side</th>
                    <th>Account</th>
                    <th className="pst-jn-num">Amount (NGN)</th>
                    <th className="prd-rows__x" aria-label="Remove" />
                  </tr>
                </thead>
                <tbody>
                  {v.lines.map((l, i) => (
                    <tr key={i}>
                      <td>
                        <Select className="field__input field__select bp-rows__input" aria-label={`Side, line ${i + 1}`} value={l.side} onChange={(e) => setLine(i, 'side', e.target.value)}>
                          <option value="Debit">Debit</option>
                          <option value="Credit">Credit</option>
                        </Select>
                      </td>
                      <td>
                        <Select className="field__input field__select bp-rows__input pst-jn-acct" aria-label={`Account, line ${i + 1}`} value={l.account} onChange={(e) => setLine(i, 'account', e.target.value)}>
                          <option value="">Select account…</option>
                          {ACCOUNTS.map((a) => (
                            <option key={a.code} value={a.code}>
                              {`${a.code} · ${a.name}${a.status === 'Active' ? '' : ' (closed)'}`}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td>
                        <input className="field__input bp-rows__input is-num" inputMode="decimal" aria-label={`Amount, line ${i + 1}`} placeholder="0.00" value={grouped(l.amount)} onChange={(e) => setLine(i, 'amount', digits(e.target.value))} />
                      </td>
                      <td className="prd-rows__x">
                        <button type="button" aria-label={`Remove line ${i + 1}`} disabled={v.lines.length <= 1} onClick={() => setV({ ...v, lines: v.lines.filter((_, k) => k !== i) })}>
                          <X size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pst-jn-running">
              <span>
                Debit total <b className="pst-num">{fmtNum(d)}</b>
              </span>
              <span>
                Credit total <b className="pst-num">{fmtNum(c)}</b>
              </span>
              <span className={Math.abs(d - c) < 0.005 ? 'is-ok' : 'is-bad'}>
                Difference <b className="pst-num">{fmtNum(Math.abs(d - c))}</b>
              </span>
            </div>
            {lineErrors.map((m) => (
              <p key={m} className="field__error">
                {m}
              </p>
            ))}
          </div>
        </FormSection>
      </FormLayout>
    </div>
  );
}

