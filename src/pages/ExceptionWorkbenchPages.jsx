import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertOctagon, ArrowRightLeft, Banknote, CalendarClock, CheckCircle2, Clock3, Copy, Eye, Fingerprint, Gavel, Hash, Landmark, Lock, MoreVertical, RefreshCw, Scale,
  SearchX, Send, ShieldAlert, ShieldCheck, Unlock, UserPlus, Wrench, Inbox } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import FilterSelect, { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StatusPill from '../components/StatusPill.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import Tabs from '../components/Tabs.jsx';
import SearchField from '../components/SearchField.jsx';
import SelectField from '../components/SelectField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import { useToast } from '../components/Toast.jsx';
import { dealPath } from '../config/dealProducts.js';
import { NAK_CODES, fmtDay, fmtMoney, fmtStamp } from '../data/messaging/common.js';
import { MATCH_STATUSES } from '../data/messaging/framework.js';
import {
  ESCALATION, EXC_BASE, KINDS, OWNERS, QUEUES, TOLERANCE, actionsFor, ageOf, bulkAssign, bulkResend, canCompliance, exceptionPath, findException, keyAgrees, ownerRole,
  queueOf, releaseBlock, runAction, summary, toneOf, useExceptions, utc,
} from '../data/messaging/exceptions.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './MessagingPages.css';
import './ProductMap.css';
import './ExceptionWorkbench.css';
import { Select } from '../components/Dropdown.jsx';

const QUEUE_ICON = { All: Inbox, Validation: AlertOctagon, Delivery: Send, Matching: Scale, Held: ShieldAlert, Duplicates: Fingerprint, 'Nostro breaks': Landmark };
const pill = (e) => <StatusPill status={e.status} tone={toneOf(e.status)} label={e.status} />;
const money = (e) => (e.amount != null ? fmtMoney(e.currency, e.amount) : '—');
const NAK_LABEL = (code) => `NAK ${code}: ${NAK_CODES[code] ?? 'Refused by the network'}.`;
const AGE_FILTERS = ['Under 1 hour', '1 to 24 hours', 'Over 24 hours', 'Past SLA'];
const SHOW = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'all', label: 'Open and closed' },
];

// the action buttons and their dialogs (§8.5 action table, CMP-01/07/10)
const ACTIONS = {
  ack: { label: 'ACK', icon: CheckCircle2, comment: 'Reviewed; all fields agree with our records.' },
  nack: { label: 'NACK', icon: AlertOctagon, comment: 'Quantity and price do not agree with our booking.', needs: true },
  match: { label: 'Match', icon: ArrowRightLeft, comment: 'Matched after checking trade capture.' },
  repair: { label: 'Repair', icon: Wrench, comment: 'Corrected the values above.' },
  resend: { label: 'Re-send', icon: Send, comment: 'Re-sent after the fix.' },
  reject: { label: 'Reject', icon: AlertOctagon, comment: 'No corresponding record in Egora.', needs: true, danger: true },
  escalate: { label: 'Escalate', icon: AlertOctagon, comment: 'Cannot be solved by Operations.', needs: true },
  dispute: { label: 'Dispute', icon: Gavel, comment: 'We dispute this; trade capture shows different terms.', needs: true },
  release: { label: 'Release', icon: ShieldCheck, comment: 'False positive: different entity (address and registration differ).', needs: true, compliance: true },
  block: { label: 'Block', icon: ShieldAlert, comment: 'Confirmed match. Payment blocked and reported.', needs: true, danger: true, compliance: true },
  releasePayment: { label: 'Release Payment', icon: ShieldCheck, comment: 'Checked beneficiary and amount against the deal.' },
  amend: { label: 'Send Amendment Request', icon: Send, comment: 'Value date agreed with the counterparty by phone.' },
  finance: { label: 'Raise to Finance', icon: Banknote, comment: 'Settled before the cancellation arrived; please reverse or recall.', needs: true },
  chase: { label: 'Send Query', icon: Send, comment: 'Please confirm the credit for this reference on your statement.' },
  resolve: { label: 'Resolve', icon: CheckCircle2, comment: 'Cleared on the next statement.' },
  assign: { label: 'Assign', icon: UserPlus, comment: '' },
  holdOn: { label: 'Place Legal Hold', icon: Lock, comment: 'Held at the request of Legal pending investigation.', needs: true, compliance: true },
  holdOff: { label: 'Lift Legal Hold', icon: Unlock, comment: 'Investigation closed; hold lifted.', needs: true, compliance: true },
};
const escalateTo = (e) => (queueOf(e) === 'Held' ? 'Compliance' : queueOf(e) === 'Delivery' ? 'IT' : e.kind === 'cancellation' ? 'Finance' : queueOf(e) === 'Matching' ? 'Dealing desk' : 'Operations');

function ExcActionModal({ e, action, onClose }) {
  const toast = useToast();
  const a = ACTIONS[action];
  const diffKeys = (e.keys ?? []).filter((k) => !keyAgrees(k));
  const repairRows = e.repairFields ?? diffKeys.map((k) => ({ field: k.key, from: String(k.theirs), to: String(k.ours) }));
  const [comment, setComment] = useState(a.comment);
  const [values, setValues] = useState(repairRows.map((r) => r.to));
  const options = e.candidates ?? (e.dealRef ? [`${e.dealRef} · ${e.counterparty} · ${money(e)}`] : []);
  const [record, setRecord] = useState(options[0] ?? '');
  const [contact, setContact] = useState(escalateTo(e));
  const [owner, setOwner] = useState(OWNERS.find((o) => o !== e.owner) ?? OWNERS[0]);
  const theirDate = e.keys?.find((k) => k.key === 'Value date')?.theirs ?? e.valueDate;
  const [date, setDate] = useState(theirDate);
  const [tried, setTried] = useState(false);
  const missing = a.needs && !comment.trim();
  const submit = () => {
    setTried(true);
    if (missing || (action === 'match' && !record)) return;
    runAction(e.id, action, {
      comment,
      record,
      contact: ESCALATION[contact],
      owner,
      values: action === 'repair' ? repairRows.map((r, i) => ({ field: r.field, from: r.from, to: values[i] })) : action === 'amend' ? [{ field: 'Value date', from: e.valueDate, to: date }] : [],
    });
    toast(
      {
        ack: 'ACKED. Nothing more to do.', nack: 'NACKED. The counterparty is told.', match: 'Matched. Settlement release started.', repair: 'Repaired. It re-enters matching.', resend: `Re-sent with the same reference ${e.message.reference}.`,
        reject: 'Rejected. Notice sent to the originator.', escalate: `Escalated to ${ESCALATION[contact]}.`, dispute: 'Dispute raised. Settlement suspended.', release: 'Released by Compliance.', block: 'Blocked.',
        releasePayment: 'Payment released.', amend: 'Amendment request sent (camt.087).', finance: 'Raised to Finance.', chase: `Query sent to ${e.counterparty}.`, resolve: 'Resolved.', assign: `Assigned to ${owner}.`, holdOn: 'Legal hold placed.', holdOff: 'Legal hold lifted.',
      }[action]
    );
    onClose();
  };
  return (
    <Modal
      open
      size="md"
      title={`${a.label} · ${e.id}`}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button variant={a.danger ? 'danger' : 'primary'} block={false} onClick={submit}>
            {a.label}
          </Button>
        </>
      }
    >
      <dl className="exc-mini-facts">
        <div>
          <dt>Message</dt>
          <dd>
            {e.message.type} · {e.message.reference}
          </dd>
        </div>
        <div>
          <dt>Counterparty</dt>
          <dd>{e.counterparty}</dd>
        </div>
        <div>
          <dt>Amount</dt>
          <dd>{money(e)}</dd>
        </div>
      </dl>
      {action === 'resend' && <p className="exc-note">The retry reuses reference {e.message.reference}, so the same message is never sent twice.</p>}
      {action === 'match' && <SelectField label="Egora record" required options={options} value={record} onChange={(ev) => setRecord(ev.target.value)} error={tried && !record ? 'Choose a record.' : undefined} />}
      {action === 'repair' &&
        repairRows.map((r, i) => (
          <TextField key={r.field} label={`${r.field} (now ${r.from})`} value={values[i]} onChange={(ev) => setValues(values.map((v, k) => (k === i ? ev.target.value : v)))} />
        ))}
      {action === 'amend' && <TextField label="Agreed value date" type="date" value={date} onChange={(ev) => setDate(ev.target.value)} />}
      {action === 'escalate' && (
        <SelectField
          label="Escalate to"
          required
          options={Object.entries(ESCALATION).map(([k, v]) => ({ value: k, label: `${k} · ${v}` }))}
          value={contact}
          onChange={(ev) => setContact(ev.target.value)}
        />
      )}
      {action === 'assign' && <SelectField label="Owner" required options={OWNERS.map((o) => ({ value: o, label: `${o} · ${ownerRole(o)}` }))} value={owner} onChange={(ev) => setOwner(ev.target.value)} />}
      <TextAreaField label="Comment" rows={3} maxLength={500} required={a.needs} value={comment} onChange={(ev) => setComment(ev.target.value)} error={tried && missing ? 'Enter a comment.' : undefined} />
    </Modal>
  );
}

/* ---------- the work queue (EXC-01, EXC-06) ---------- */

export function ExceptionWorkbenchPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const all = useExceptions();
  const [queue, setQueue] = useState('All');
  const [q, setQ] = useState('');
  const [owner, setOwner] = useState(ALL);
  const [age, setAge] = useState(ALL);
  const [show, setShow] = useState('open');
  const [picked, setPicked] = useState([]);
  const [bulkOwner, setBulkOwner] = useState(OWNERS[0]);
  const [dialog, setDialog] = useState(null); // { e, action }

  const s = summary(all);
  const shown = useMemo(() => all.filter((e) => (show === 'all' ? true : show === 'closed' ? e.closed : !e.closed)), [all, show]);
  const rows = useMemo(() => {
    const text = q.trim().toLowerCase();
    return shown.filter((e) => {
      const ag = ageOf(e);
      return (
        (queue === 'All' || queueOf(e) === queue) &&
        (owner === ALL || e.owner === owner) &&
        (age === ALL || (age === 'Past SLA' ? ag.tone === 'late' : age === 'Under 1 hour' ? ag.mins < 60 : age === '1 to 24 hours' ? ag.mins >= 60 && ag.mins < 1440 : ag.mins >= 1440)) &&
        (!text || `${e.id} ${e.message.reference} ${e.message.type} ${e.counterparty} ${e.bic} ${e.dealRef} ${KINDS[e.kind].label} ${e.status}`.toLowerCase().includes(text))
      );
    });
  }, [shown, queue, owner, age, q]);
  const tabs = ['All', ...QUEUES].map((v) => ({ value: v, label: v, title: v, icon: QUEUE_ICON[v], count: v === 'All' ? shown.length : shown.filter((e) => queueOf(e) === v).length }));
  const allPicked = rows.length > 0 && rows.every((e) => picked.includes(e.id));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const columns = [
    {
      key: 'pick',
      header: <input type="checkbox" className="exc-check" aria-label="Select all" checked={allPicked} onChange={() => setPicked(allPicked ? [] : rows.map((e) => e.id))} />,
      width: 40,
      sortable: false,
      render: (e) => (
        <span onClick={(ev) => ev.stopPropagation()}>
          <input type="checkbox" className="exc-check" aria-label={`Select ${e.id}`} checked={picked.includes(e.id)} onChange={() => toggle(e.id)} />
        </span>
      ),
    },
    {
      key: 'id',
      header: 'Reference · Owner',
      render: (e) => (
        <span className="msg-two">
          <span className="code-link">{e.id}</span>
          <small className="exc-owner">{e.owner}</small>
        </span>
      ),
    },
    {
      key: 'kind',
      header: 'Exception',
      wrap: true,
      sortValue: (e) => KINDS[e.kind].label,
      render: (e) => (
        <span className="msg-two exc-cause-cell">
          <span>
            {KINDS[e.kind].label}
            {e.legalHold && <Lock size={12} className="exc-lock" aria-label="Legal hold" />}
          </span>
          <small title={e.cause}>{e.nostro?.breakType ?? e.cause}</small>
        </span>
      ),
    },
    {
      key: 'message',
      header: 'Message',
      sortValue: (e) => e.message.type,
      render: (e) => (
        <span className="msg-two">
          <b className="exc-type">{e.message.type}</b>
          <small className="exc-ellipsis" title={e.message.reference}>{e.message.reference}</small>
        </span>
      ),
    },
    {
      key: 'counterparty',
      header: 'Counterparty',
      wrap: true,
      render: (e) => (
        <span className="msg-two msg-two--narrow">
          <span>{e.counterparty}</span>
          <small>{e.dealRef || e.bic || '—'}</small>
        </span>
      ),
    },
    { key: 'amount', header: 'Amount', align: 'right', sortValue: (e) => e.amount ?? 0, render: (e) => <span className="num">{money(e)}</span> },
    {
      key: 'status',
      header: 'Status · Age',
      sortValue: (e) => ageOf(e).mins,
      render: (e) => {
        const ag = ageOf(e);
        return (
          <span className={`exc-status exc-age exc-age--${ag.tone}`}>
            {pill(e)}
            <small title={ag.note}>
              {ag.text} · {ag.note}
            </small>
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: <span className="sr-only">Action</span>,
      width: 44,
      align: 'right',
      sortable: false,
      render: (e) => {
        const can = actionsFor(e);
        return (
          <span onClick={(ev) => ev.stopPropagation()}>
            <Menu
              label={`Actions for ${e.id}`}
              triggerClassName="row-action"
              trigger={<MoreVertical size={16} />}
              items={[
                { label: 'View', icon: Eye, onClick: () => navigate(exceptionPath(e.id)) },
                ...(can.includes('resend') ? [{ label: 'Re-send', icon: Send, onClick: () => setDialog({ e, action: 'resend' }) }] : []),
                ...(!e.closed && !e.legalHold ? [{ label: 'Assign', icon: UserPlus, onClick: () => setDialog({ e, action: 'assign' }) }] : []),
                ...(can.includes('escalate') ? [{ label: 'Escalate', icon: AlertOctagon, onClick: () => setDialog({ e, action: 'escalate' }) }] : []),
              ]}
            />
          </span>
        );
      },
    },
  ];

  const tiles = [
    { key: 'open', icon: AlertOctagon, tone: 'purple', label: 'Open', value: s.open, line: `${all.filter((e) => !e.closed && e.escalated).length} escalated`, go: () => (setShow('open'), setQueue('All'), setAge(ALL)) },
    { key: 'late', icon: Clock3, tone: 'red', label: 'Past SLA', value: s.late, line: 'Validation 5 min · delivery 1 h · dispute 4 h', go: () => (setShow('open'), setQueue('All'), setAge('Past SLA')) },
    { key: 'held', icon: ShieldAlert, tone: 'amber', label: 'Held', value: s.held, line: 'Sanctions, AML, release, legal hold', go: () => (setShow('open'), setQueue('Held'), setAge(ALL)) },
    { key: 'cleared', icon: CheckCircle2, tone: s.cleared >= 90 ? 'green' : 'red', label: 'Breaks cleared within 24 h', value: `${s.cleared}%`, line: `${s.clearedOf} · target 90%`, go: () => (setShow('closed'), setQueue('All'), setAge(ALL)) },
  ];

  return (
    <div className="msg-page exc-page">
      <PageHeader title="Exception Workbench" />
      <div className="exc-tiles">
        {tiles.map((t) => (
          <button key={t.key} type="button" className="exc-tile" onClick={t.go}>
            <span className={`exc-tile__ico exc-tile__ico--${t.tone}`}>
              <t.icon size={17} strokeWidth={1.8} />
            </span>
            <small>{t.label}</small>
            <b>{t.value}</b>
            <span>{t.line}</span>
          </button>
        ))}
      </div>
      <Panel className="exc-queue">
        <div className="tabs-track exc-tabs">
          <Tabs label="Queues" tabs={tabs} value={queue} onChange={(v) => (setQueue(v), setPicked([]))} />
        </div>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search reference, message, counterparty, deal…"
          filters={[
            { key: 'owner', label: 'Owner', value: owner, options: [...new Set(all.map((e) => e.owner))].sort(), allLabel: 'All owners', onChange: setOwner },
            { key: 'age', label: 'Age', value: age, options: AGE_FILTERS, allLabel: 'Any age', onChange: setAge },
          ]}
          extra={<FilterSelect label="Show" value={show} options={SHOW} allLabel={null} onChange={(v) => (setShow(v), setPicked([]))} />}
          onExport={() => toast('Export ready')}
        />
        {picked.length > 0 && (
          <div className="exc-bulk" role="region" aria-label="Bulk actions">
            <b>{picked.length} selected</b>
            <label className="exc-bulk__owner">
              <span>Assign to</span>
              <Select value={bulkOwner} onChange={(ev) => setBulkOwner(ev.target.value)}>
                {OWNERS.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </Select>
            </label>
            <Button block={false} className="btn--sm" onClick={() => (bulkAssign(picked, bulkOwner), toast(`${picked.length} assigned to ${bulkOwner}`), setPicked([]))}>
              <UserPlus size={14} />
              Assign
            </Button>
            <Button
              variant="neutral"
              block={false}
              className="btn--sm"
              onClick={() => {
                const r = bulkResend(picked);
                toast(r.skipped ? `${r.sent} re-sent · ${r.skipped} skipped (not a delivery failure)` : `${r.sent} re-sent`);
                setPicked([]);
              }}
            >
              <RefreshCw size={14} />
              Re-send
            </Button>
            <button type="button" className="exc-bulk__clear" onClick={() => setPicked([])}>
              Clear
            </button>
          </div>
        )}
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={10}
          compact
          rowClass={(e) => (picked.includes(e.id) ? 'is-picked' : '')}
          onRowClick={(e) => navigate(exceptionPath(e.id))}
          empty={<EmptyState icon={SearchX} title="Nothing in this queue" description="Try another queue, or clear the filters." />}
        />
      </Panel>
      {dialog && <ExcActionModal e={dialog.e} action={dialog.action} onClose={() => setDialog(null)} />}
    </div>
  );
}

/* ---------- one item: queue on the left, the item on the right ---------- */

function Compare({ e }) {
  return (
    <Panel className="exc-panel">
      <header className="exc-panel__head">
        <h3>Match keys</h3>
        <span className="exc-chip">{e.instrument}</span>
      </header>
      <table className="exc-table">
        <thead>
          <tr>
            <th>Key</th>
            <th>Ours (Egora)</th>
            <th>Theirs</th>
            <th>Tolerance</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {e.keys.map((k) => {
            const ok = keyAgrees(k);
            const show = (v) => (k.num ? Number(v).toLocaleString('en-US', { minimumFractionDigits: k.dp ?? 2, maximumFractionDigits: k.dp ?? 2 }) : /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDay(v) : v);
            const diff = k.num ? Math.abs(k.theirs - k.ours) : null;
            return (
              <tr key={k.key} className={ok ? '' : 'is-off'}>
                <td>{k.key}</td>
                <td className="mono">{show(k.ours)}</td>
                <td className="mono">{show(k.theirs)}</td>
                <td>{(TOLERANCE[k.tol] ?? TOLERANCE.exact).text}</td>
                <td>
                  {ok ? (
                    <span className="exc-ok">
                      <CheckCircle2 size={14} /> Agrees
                    </span>
                  ) : (
                    <span className="exc-off">{diff != null ? `Differs by ${diff.toLocaleString('en-US', { maximumFractionDigits: k.dp ?? 4 })}` : 'Differs'}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}

function NostroBreak({ e }) {
  const n = e.nostro;
  const side = (title, x) => (
    <div className={`exc-side${x ? '' : ' is-empty'}`}>
      <small>{title}</small>
      {x ? (
        <>
          <b>{fmtMoney(e.currency, x.amount)}</b>
          <span>
            {x.side} · value {fmtDay(x.valueDate)}
          </span>
          <span className="mono">{x.ref}</span>
        </>
      ) : (
        <b className="muted">Not there</b>
      )}
    </div>
  );
  const action = { 'Timing difference': 'None. Monitor; it should clear within 1 business day.', 'Amount difference': 'To the Exception Workbench.', 'Missing item': 'Alert Operations at once.', 'Unknown item': 'Chase the counterparty or bank.' }[n.breakType];
  return (
    <Panel className="exc-panel">
      <header className="exc-panel__head">
        <h3>Reconciliation</h3>
        <span className="exc-chip">{n.breakType}</span>
      </header>
      <div className="exc-sides">
        {side(`Statement (${e.message.type})`, n.statement)}
        {side('Egora ledger', n.ledger)}
      </div>
      <dl className="exc-mini-facts exc-mini-facts--line">
        <div>
          <dt>Account</dt>
          <dd>{n.account}</dd>
        </div>
        <div>
          <dt>Action</dt>
          <dd>{action}</dd>
        </div>
      </dl>
    </Panel>
  );
}

function Screening({ e }) {
  const s = e.screening;
  return (
    <Panel className="exc-panel">
      <header className="exc-panel__head">
        <h3>{e.kind === 'aml' ? 'AML review' : 'Sanctions screening'}</h3>
        <span className="exc-chip exc-chip--amber">{s.list}</span>
      </header>
      <dl className="exc-mini-facts">
        <div>
          <dt>{e.kind === 'aml' ? 'Rule' : 'Matched entry'}</dt>
          <dd>{s.matched}</dd>
        </div>
        {s.score != null && (
          <div>
            <dt>Score</dt>
            <dd>{s.score}%</dd>
          </div>
        )}
        <div>
          <dt>Checked</dt>
          <dd>{s.checked}</dd>
        </div>
        <div>
          <dt>{e.kind === 'aml' ? 'Flagged' : 'Lists refreshed'}</dt>
          <dd>{fmtStamp(s.refreshed)}</dd>
        </div>
      </dl>
    </Panel>
  );
}

function Release({ e }) {
  const r = e.release;
  return (
    <Panel className="exc-panel">
      <header className="exc-panel__head">
        <h3>Four-eyes release</h3>
        <span className="exc-chip exc-chip--amber">Limit {fmtMoney(e.currency, r.limit)}</span>
      </header>
      <dl className="exc-mini-facts">
        <div>
          <dt>Booked by</dt>
          <dd>{r.bookedBy}</dd>
        </div>
        <div>
          <dt>Approved by</dt>
          <dd>{r.approvedBy}</dd>
        </div>
        <div>
          <dt>Release requested</dt>
          <dd>{fmtStamp(r.requestedAt)}</dd>
        </div>
        <div>
          <dt>Releaser</dt>
          <dd>Not the booker or the approver</dd>
        </div>
      </dl>
    </Panel>
  );
}

function Duplicate({ e }) {
  const d = e.duplicateOf;
  return (
    <Panel className="exc-panel">
      <header className="exc-panel__head">
        <h3>Duplicate of</h3>
        <span className="exc-chip">90-day window</span>
      </header>
      <div className="exc-sides">
        <div className="exc-side">
          <small>Original</small>
          <b className="mono">{d.ref}</b>
          <span>
            Received {fmtStamp(d.at)} · {d.status}
          </span>
        </div>
        <div className="exc-side">
          <small>This message</small>
          <b className="mono">{e.message.reference}</b>
          <span>Received {fmtStamp(e.raisedAt)} · DUPLICATE_REJECTED</span>
        </div>
      </div>
      <dl className="exc-mini-facts exc-mini-facts--line">
        <div>
          <dt>Fingerprint (SHA-256 of type, sender BIC, reference, amount, value date)</dt>
          <dd className="mono exc-hash">{e.fingerprint}</dd>
        </div>
      </dl>
    </Panel>
  );
}

function Delivery({ e }) {
  return (
    <Panel className="exc-panel">
      <header className="exc-panel__head">
        <h3>Delivery attempts</h3>
        <span className="exc-chip exc-chip--red">{e.nak ? `NAK ${e.nak}` : e.message.gateway}</span>
      </header>
      {e.nak && <p className="exc-nak">{NAK_LABEL(e.nak)}</p>}
      <ol className="exc-steps">
        {[...e.retries].map((r) => (
          <li key={r.attempt}>
            <b>{r.attempt}</b>
            <span>{r.result}</span>
            <time>{fmtStamp(new Date(Date.now() - r.min * 60e3).toISOString())}</time>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function ExceptionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const all = useExceptions();
  const [q, setQ] = useState('');
  const [dialog, setDialog] = useState(null);
  const e = findException(id);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return all.filter((x) => !x.closed || x.id === id).filter((x) => !s || `${x.id} ${x.message.type} ${x.counterparty} ${KINDS[x.kind].label}`.toLowerCase().includes(s));
  }, [all, q, id]);

  if (!e) {
    return (
      <div className="msg-page">
        <PageHeader backTo={EXC_BASE} title="Exception" />
        <Panel>
          <EmptyState icon={SearchX} title="Exception not found" description="Go back to the Exception Workbench to pick another." />
        </Panel>
      </div>
    );
  }

  const Q = QUEUE_ICON[queueOf(e)] ?? AlertOctagon;
  const ag = ageOf(e);
  const can = actionsFor(e);
  const next = MATCH_STATUSES.find((m) => m.status === e.status)?.next;
  const compliance = canCompliance();
  const releaseWhy = releaseBlock(e);
  const blockedReason = (action) => {
    if (ACTIONS[action].compliance && !compliance) return 'Only a Compliance Officer can do this.';
    if (action === 'releasePayment') return releaseWhy;
    return null;
  };
  const timeline = toTimelineItems(
    e.audit.map((a, i) => ({ id: `${e.id}-${i}`, action: a.action, at: a.at, by: a.user, note: a.note, changes: a.field ? [{ field: a.field, from: a.from ?? '—', to: a.to ?? '—' }] : undefined })),
    fmtStamp
  );

  return (
    <div className="msg-page exc-page">
      <PageHeader
        backTo={EXC_BASE}
        title="Exception"
        actions={
          <div className="country-actions">
            <Button
              variant="neutral"
              block={false}
              className="btn--sm"
              onClick={() => {
                navigator.clipboard?.writeText(e.message.body).catch(() => {});
                toast('Message copied');
              }}
            >
              <Copy size={15} />
              Copy Message
            </Button>
          </div>
        }
      />
      <div className="country-split">
        <aside className="country-mini" aria-label="Exceptions">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search reference, message or bank…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((x) => {
              const current = x.id === e.id;
              return (
                <li key={x.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(exceptionPath(x.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">
                        {x.id} · {x.message.type}
                      </span>
                      <span className={`exc-dot exc-dot--${ageOf(x).tone}`} title={ageOf(x).note} />
                    </span>
                    <span className="picker__subtitle">{KINDS[x.kind].label}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No exceptions match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={e.id}>
          <RecordHero
            visual={<Q size={26} strokeWidth={1.7} />}
            tag={e.message.type}
            title={KINDS[e.kind].label}
            subtitle={`${e.message.direction} · ${e.counterparty}${e.bic ? ` (${e.bic})` : ''} · ${e.message.gateway}`}
            badge={pill(e)}
            highlights={[
              { icon: Hash, text: e.id },
              { icon: CalendarClock, text: `Raised ${fmtStamp(e.raisedAt)}` },
              ...(e.valueDate ? [{ icon: CalendarClock, text: `Value ${fmtDay(e.valueDate)}` }] : []),
              ...(e.legalHold ? [{ icon: Lock, text: 'Legal hold' }] : []),
            ]}
          />
          <FactCards
            facts={[
              { label: 'Deal', value: e.dealRef ? <Link className="cell-link" to={dealPath(e.dealRef)}>{e.dealRef}</Link> : '—', icon: ArrowRightLeft, tone: 'blue' },
              { label: 'Amount', value: money(e), icon: Banknote, tone: 'green' },
              { label: 'Owner', value: e.owner, icon: UserPlus, tone: 'purple' },
            ]}
          />

          <section className={`exc-cause exc-cause--${e.closed ? 'done' : ag.tone}`}>
            <div className="exc-cause__text">
              <div className="exc-cause__chips">
                <span className="exc-chip">{queueOf(e)}</span>
                <span className={`exc-chip exc-chip--${ag.tone === 'late' ? 'red' : ag.tone === 'warn' ? 'amber' : 'green'}`}>
                  {ag.text} · {ag.note}
                </span>
                {e.escalated && <span className="exc-chip exc-chip--purple">Escalated</span>}
                {e.legalHold && (
                  <span className="exc-chip exc-chip--red">
                    <Lock size={11} /> Legal hold: cannot be changed or archived
                  </span>
                )}
              </div>
              <p>{e.cause}</p>
              {next && !e.closed && <p className="exc-next">Next: {next}</p>}
            </div>
            {!e.closed && (
              <div className="exc-cause__actions">
                {can.map((action, i) => {
                  const a = ACTIONS[action];
                  const why = blockedReason(action);
                  return (
                    <span key={action} title={why || undefined}>
                      <Button variant={i === 0 ? (a.danger ? 'danger' : 'primary') : a.danger ? 'danger' : 'neutral'} block={false} className="btn--sm" disabled={Boolean(why)} onClick={() => setDialog({ e, action })}>
                        <a.icon size={14} />
                        {a.label}
                      </Button>
                    </span>
                  );
                })}
                {!e.legalHold && (
                  <Button variant="neutral" block={false} className="btn--sm" onClick={() => setDialog({ e, action: 'assign' })}>
                    <UserPlus size={14} />
                    Assign
                  </Button>
                )}
                <span title={compliance ? undefined : 'Only a Compliance Officer can do this.'}>
                  <Button variant="neutral" block={false} className="btn--sm" disabled={!compliance} onClick={() => setDialog({ e, action: e.legalHold ? 'holdOff' : 'holdOn' })}>
                    {e.legalHold ? <Unlock size={14} /> : <Lock size={14} />}
                    {e.legalHold ? 'Lift Legal Hold' : 'Legal Hold'}
                  </Button>
                </span>
              </div>
            )}
          </section>

          {e.keys && <Compare e={e} />}
          {e.nostro && <NostroBreak e={e} />}
          {e.screening && <Screening e={e} />}
          {e.release && <Release e={e} />}
          {e.duplicateOf && <Duplicate e={e} />}
          {e.retries && <Delivery e={e} />}

          <Panel className="exc-panel">
            <header className="exc-panel__head">
              <h3>Message</h3>
              <span className="exc-chip">
                {e.message.direction} · {e.message.gateway} · {e.message.reference}
              </span>
            </header>
            <pre className="exc-raw">{e.message.body}</pre>
            {e.uetr && (
              <p className="exc-meta">
                UETR <span className="mono">{e.uetr}</span>
              </p>
            )}
          </Panel>

          <Panel className="exc-panel">
            <header className="exc-panel__head">
              <h3>Audit trail</h3>
              <span className="exc-chip">{e.audit.length} {e.audit.length === 1 ? 'entry' : 'entries'}</span>
            </header>
            <table className="exc-table exc-table--audit">
              <thead>
                <tr>
                  <th>Date / time (UTC)</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Field</th>
                  <th>Old value</th>
                  <th>New value</th>
                </tr>
              </thead>
              <tbody>
                {e.audit.map((a, i) => (
                  <tr key={`${a.at}-${i}`}>
                    <td className="mono">{utc(a.at)}</td>
                    <td>{a.user}</td>
                    <td>
                      {a.action}
                      {a.note && <small className="exc-audit-note">{a.note}</small>}
                    </td>
                    <td>{a.field ?? '—'}</td>
                    <td>{a.from ?? '—'}</td>
                    <td>{a.to ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      </div>
      <RecordActivity items={timeline} />
      {dialog && <ExcActionModal e={dialog.e} action={dialog.action} onClose={() => setDialog(null)} />}
    </div>
  );
}
