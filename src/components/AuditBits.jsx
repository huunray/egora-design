import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, Building2, Check, ChevronDown, Eye, EyeOff, FileText, Lock, MoreVertical, Server, ShieldAlert, User, X } from 'lucide-react';
import Button from './Button.jsx';
import Checkbox from './Checkbox.jsx';
import Drawer from './Drawer.jsx';
import Menu from './Menu.jsx';
import Modal from './Modal.jsx';
import RecordActivity from './ActivityPanel.jsx';
import SearchSelectField from './SearchSelectField.jsx';
import SelectField from './SelectField.jsx';
import StatusPill from './StatusPill.jsx';
import TextAreaField from './TextAreaField.jsx';
import TextField from './TextField.jsx';
import { useToast } from './Toast.jsx';
import { TitleInfo } from '../pages/ProductMapPages.jsx';
import { auditSection } from '../config/audit.js';
import { CLASSES, FINDING_TONE, FLAG_TONE, FOUR_EYES, HIDDEN_REASONS, HOLD_REASONS, OWNERS, SEVERITIES, SEVERITY_TONE, SOD_TONE, auditPath, fDay, fStamp, plusDays } from '../data/audit/config.js';
import { audit, auditStore, changedFields, connection, eventById, exportRows, flagOf, flagState, isChanged, moduleOf, myName, newestFirst, oldestFirst, outcomeOf, recordOf, sealOf, shownValue, useAudit, waitOf } from '../data/audit/store.js';
import '../pages/AuditPages.css';

/* Audit: the pieces its pages share — tags, the event panel, findings, and the small dialogs that ask for a reason. */

/* ---------- tags and cells ---------- */
export const FlagTag = ({ flag }) => (flag ? <StatusPill tone={FLAG_TONE[flag]} label={flag} /> : null);
export const ClassTag = ({ kind }) => <span className={`adt-class adt-class--${kind}`}>{CLASSES[kind]}</span>;
export const Outcome = ({ e }) => <StatusPill tone={outcomeOf(e) === 'Success' ? 'green' : 'amber'} label={outcomeOf(e)} />;
export const FourEyes = ({ value }) => <StatusPill tone={FOUR_EYES[value][1]} label={FOUR_EYES[value][0]} />;
export const Sod = ({ value }) => (value ? <StatusPill tone={SOD_TONE[value]} label={value} /> : <span className="muted">—</span>);
export const FindingStatus = ({ f }) => <StatusPill tone={FINDING_TONE[f.status]} label={f.status === 'Waiting for explanation' && f.explanation ? 'Explained' : f.status} />;
export const HoldTag = () => (
  <span className="adt-hold">
    <Lock size={11} />
    On legal hold
  </span>
);
export const Two = ({ main, sub, mono }) => (
  <span className="adt-two">
    <b className={mono ? 'adt-mono' : undefined}>{main}</b>
    {sub && <small>{sub}</small>}
  </span>
);
export const sn = { key: 'sn', header: 'S/N', width: 56, render: (_r, i) => <span className="muted num">{i + 1}</span> };
export const rowMenu = (labelOf, itemsOf) => ({
  key: 'actions',
  header: <span className="sr-only">Actions</span>,
  width: 36,
  align: 'right',
  render: (r) => (
    <span onClick={(e) => e.stopPropagation()}>
      <Menu label={`Actions for ${labelOf(r)}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsOf(r).filter(Boolean)} />
    </span>
  ),
});
const KIND_ICON = { person: User, system: Server, ai: Bot, outside: Building2 };
export function ActorIcon({ kind, bad = false, size = 15 }) {
  const Icon = KIND_ICON[kind];
  return (
    <span className={`adt-actor adt-actor--${kind}${bad ? ' is-bad' : ''}`}>
      <Icon size={size} strokeWidth={1.8} />
    </span>
  );
}
export const Actor = ({ who }) => (
  <span className="adt-who">
    <ActorIcon kind={who.kind} />
    <Two main={who.name} sub={who.role} />
  </span>
);
// a record's reference: opens its Entity Trail (Audit's own records have none)
export function Ref({ rec, sub }) {
  const own = rec.type === 'Audit' || rec.type === 'Finding';
  return (
    <span className="adt-two" onClick={(e) => e.stopPropagation()}>
      {own ? rec.type === 'Finding' ? <Link className="adt-link adt-mono" to={auditPath.finding(rec.ref)}>{rec.ref}</Link> : <b>{rec.ref}</b> : <Link className="adt-link" to={auditPath.entity(rec.ref)}>{rec.ref}</Link>}
      <small>{sub ?? rec.name ?? rec.type}</small>
    </span>
  );
}
export const hasTrail = (e) => e.record.type !== 'Audit' && e.record.type !== 'Finding';
export function Wait({ s, e }) {
  const w = waitOf(s, e);
  return w ? <small className={`adt-wait${w.late ? ' is-late' : ''}`}>{w.text}</small> : null;
}
export function Cards({ items }) {
  return (
    <div className="adt-cards" style={{ '--n': items.length }}>
      {items.map(({ icon: Icon, label, value, tone = 0, bad, onClick, on, sub }) => {
        const Box = onClick ? 'button' : 'div';
        return (
          <Box key={label} {...(onClick ? { type: 'button', onClick } : {})} className={`adt-card${on ? ' is-on' : ''}`}>
            <span className={`adt-card__ico pastel-${tone}`}>
              <Icon size={17} strokeWidth={1.8} />
            </span>
            <small>{label}</small>
            <b className={bad ? 'adt-bad' : undefined}>
              {value} {sub && <em>{sub}</em>}
            </b>
          </Box>
        );
      })}
    </div>
  );
}
export function Chips({ items, onClear }) {
  if (!items.length) return null;
  return (
    <div className="adt-chips">
      {items.map(([label, remove]) => (
        <button key={label} type="button" onClick={remove} aria-label={`Remove ${label}`}>
          {label}
          <X size={12} />
        </button>
      ))}
      <button type="button" className="adt-link" onClick={onClear}>
        Clear all
      </button>
    </div>
  );
}
export const pageTitle = (seg) => {
  const p = auditSection(seg);
  return <TitleInfo info={p.info}>{p.label}</TitleInfo>;
};
// the Activity panel of a record, person or changed event: what the trail holds about it, comments and emails
export const ActivityFor = ({ events }) => <RecordActivity seeded={false} items={newestFirst(events).map((e) => ({ key: e.id, title: e.text, by: e.who.name, at: e.at, note: e.reason }))} />;

/* ---------- the desk: every Audit page opens panels and dialogs through it ---------- */
const Desk = createContext(null);
export const useDesk = () => useContext(Desk);

export function AuditDesk({ page, children }) {
  const toast = useToast();
  const [ev, setEv] = useState(null);
  const [raising, setRaising] = useState(null);
  const [ask, setAsk] = useState(null); // { kind: 'review' | 'hold' | 'release' | 'hidden', id?, ref? }
  useEffect(() => audit.view(page), [page]);
  const closeEv = useCallback(() => setEv(null), []);
  const closeRaise = useCallback(() => setRaising(null), []);
  const closeAsk = useCallback(() => setAsk(null), []);
  const desk = useMemo(
    () => ({
      open: setEv,
      raise: (id) => {
        setEv(null);
        setRaising(id);
      },
      review: (id) => setAsk({ kind: 'review', id }),
      hold: (ref) => setAsk({ kind: 'hold', ref }),
      release: (ref) => setAsk({ kind: 'release', ref }),
      hidden: () => setAsk({ kind: 'hidden' }),
      tellIt: (id) => {
        audit.tellIt(id);
        toast('Recorded: IT Operations told');
      },
      evidence: (id) => {
        const st = auditStore.get();
        exportRows(`evidence-${id}`, `the evidence of ${id}`, [['Field', (r) => r.field], ['Recorded (sealed)', (r) => r.recorded], ['Stored now', (r) => r.stored], ['Fingerprint', () => sealOf(st, id)]], changedFields(st, id).map((c) => ({ ...c, recorded: shownValue(st, c, c.recorded), stored: shownValue(st, c, c.stored) })));
      },
    }),
    [toast]
  );
  return (
    <Desk.Provider value={desk}>
      <div className="adt-page">{children}</div>
      {ev && <EventPanel key={ev} id={ev} onClose={closeEv} />}
      {raising && <RaiseDrawer key={raising} id={raising} onClose={closeRaise} />}
      {ask?.kind === 'review' && <ReviewDialog id={ask.id} onClose={closeAsk} />}
      {ask?.kind === 'hold' && <HoldDialog refId={ask.ref} onClose={closeAsk} />}
      {ask?.kind === 'release' && <ReleaseDialog refId={ask.ref} onClose={closeAsk} />}
      {ask?.kind === 'hidden' && <HiddenDialog onClose={closeAsk} />}
    </Desk.Provider>
  );
}

/* ---------- dialogs that ask for a reason ---------- */
export function ReasonDialog({ title, description, icon, label = 'Reason', required = true, confirm, onConfirm, onClose, children, size = 'md' }) {
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const bad = required && !text.trim();
  return (
    <Modal
      open
      size={size}
      icon={icon}
      title={title}
      description={description}
      onClose={onClose}
      actions={
        <>
          <Button block={false} variant="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={() => (bad ? setTried(true) : onConfirm(text.trim()))}>
            {confirm}
          </Button>
        </>
      }
    >
      <div className="adt-stack">
        {children}
        <TextAreaField label={label} required={required} rows={3} value={text} error={tried && bad ? `Enter the ${label.toLowerCase()}.` : undefined} onChange={(e) => setText(e.target.value)} />
      </div>
    </Modal>
  );
}
function ReviewDialog({ id, onClose }) {
  const toast = useToast();
  const s = useAudit();
  return (
    <ReasonDialog
      title="Mark Reviewed"
      description={eventById(s, id)?.text}
      label="Note"
      required={false}
      confirm="Mark Reviewed"
      onClose={onClose}
      onConfirm={(note) => {
        audit.review(id, note);
        toast('Marked reviewed');
        onClose();
      }}
    />
  );
}
function HoldDialog({ refId, onClose }) {
  const toast = useToast();
  const [reason, setReason] = useState(HOLD_REASONS[0]);
  const [caseRef, setCase] = useState('');
  return (
    <Modal
      open
      size="md"
      icon={Lock}
      title="Place Legal Hold"
      description={`Everything recorded about ${refId} is kept. A hold protects the evidence, not the business: the transaction carries on.`}
      onClose={onClose}
      actions={
        <>
          <Button block={false} variant="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button
            block={false}
            onClick={() => {
              audit.hold(refId, reason, caseRef.trim());
              toast('Legal hold placed');
              onClose();
            }}
          >
            Place Legal Hold
          </Button>
        </>
      }
    >
      <div className="adt-stack">
        <SelectField label="Why" required options={HOLD_REASONS} value={reason} onChange={(e) => setReason(e.target.value)} />
        <TextField label="Case Reference" value={caseRef} onChange={(e) => setCase(e.target.value)} />
      </div>
    </Modal>
  );
}
function ReleaseDialog({ refId, onClose }) {
  const toast = useToast();
  return (
    <ReasonDialog
      title="Release Legal Hold"
      description={`${refId} goes back to normal retention.`}
      confirm="Release Legal Hold"
      onClose={onClose}
      onConfirm={(reason) => {
        audit.release(refId, reason);
        toast('Legal hold released');
        onClose();
      }}
    />
  );
}
function HiddenDialog({ onClose }) {
  const [reason, setReason] = useState(HIDDEN_REASONS[0]);
  return (
    <ReasonDialog
      icon={Eye}
      title="Show Hidden Values"
      description="Amounts, limits and fees stay shown for the rest of this session. The reason is recorded."
      label="Note"
      required={false}
      confirm="Show Hidden Values"
      onClose={onClose}
      onConfirm={(note) => {
        audit.showHidden(reason, note);
        onClose();
      }}
    >
      <SelectField label="Why" required options={HIDDEN_REASONS} value={reason} onChange={(e) => setReason(e.target.value)} />
    </ReasonDialog>
  );
}

/* ---------- before and after ---------- */
export function ChangeTable({ rows, heads, s }) {
  return (
    <table className="adt-diff">
      <thead>
        <tr>
          {heads.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((c) => (
          <tr key={c.field}>
            <td>{c.field}</td>
            <td className="is-was">{c.recorded != null ? <span>{shownValue(s, c, c.recorded)}</span> : c.before == null ? '—' : <s>{shownValue(s, c, c.before)}</s>}</td>
            <td className="is-now">{shownValue(s, c, c.stored ?? c.after)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------- the event panel ---------- */
export function EventPanel({ id, onClose }) {
  const s = useAudit();
  const desk = useDesk();
  const navigate = useNavigate();
  const [tech, setTech] = useState(false);
  const e = eventById(s, id);
  if (!e) return null;
  const changed = isChanged(s, id);
  const flag = flagOf(s, e);
  const net = connection(e);
  const wait = waitOf(s, e);
  const trail = hasTrail(e);
  const later = trail ? oldestFirst((recordOf(s, e.record.ref)?.events ?? []).filter((x) => x.at > e.at)).slice(0, 3) : [];
  const anyHidden = e.changes?.some((c) => c.hidden);
  const facts = [
    ['Who', <Two key="w" main={e.who.name} sub={e.who.role} />, net && <small className={net.tone === 'red' ? 'adt-bad' : undefined}>{`Connected from ${e.place ? `${e.place} · ` : ''}${net.label}`}</small>],
    ['Entity', <Ref key="r" rec={e.record} sub={[e.record.name, e.record.type].filter(Boolean).join(' · ')} />],
    ['On What Authority', e.authority],
    ['Outcome', <Outcome key="o" e={e} />, wait && <small className={wait.late ? 'adt-bad' : undefined}>{wait.text}</small>],
  ];
  return (
    <Drawer
      open
      className="adt-drawer"
      title={e.text}
      subtitle={`${fStamp(e.at)} · ${moduleOf(e)}`}
      onClose={onClose}
      footer={
        <div className="adt-foot">
          <Button block={false} variant="outline" onClick={() => desk.raise(id)}>
            Raise Finding
          </Button>
          {trail && (
            <Button block={false} onClick={() => navigate(auditPath.entity(e.record.ref))}>
              Open Entity Trail
            </Button>
          )}
        </div>
      }
    >
      <div className="adt-body">
        {changed && (
          <section className="adt-alert">
            <h3>
              <ShieldAlert size={16} />
              Changed after recording
            </h3>
            <p>What is stored now is not what was sealed. There is no maker, approval or reason behind the change. Trust the recorded value.</p>
            <ChangeTable s={s} heads={['Field', 'Recorded', 'Stored now']} rows={changedFields(s, id)} />
            <div className="adt-acts">
              <Button block={false} className="btn--sm" onClick={() => desk.raise(id)}>
                Raise Finding
              </Button>
              <Button block={false} className="btn--sm" variant="outline" disabled={Boolean(s.told[id])} onClick={() => desk.tellIt(id)}>
                {s.told[id] ? 'IT Told' : 'Tell IT'}
              </Button>
              <Button block={false} className="btn--sm" variant="outline" disabled={Boolean(s.holds[e.record.ref])} onClick={() => desk.hold(e.record.ref)}>
                {s.holds[e.record.ref] ? 'On Legal Hold' : 'Place Legal Hold'}
              </Button>
              <Button block={false} className="btn--sm" variant="outline" onClick={() => desk.evidence(id)}>
                Export Evidence
              </Button>
              <Button block={false} className="btn--sm" variant="outline" onClick={() => navigate(auditPath.changed(id))}>
                Open in Integrity
              </Button>
            </div>
          </section>
        )}
        {flag && !changed && (
          <div className="adt-tags">
            <FlagTag flag={flag} />
            <StatusPill tone={{ 'Not reviewed': 'amber', 'Finding raised': 'blue' }[flagState(s, id).status] ?? 'green'} label={flagState(s, id).status} />
          </div>
        )}
        <dl className="adt-facts">
          {facts.map(([k, v, more]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>
                {v}
                {more}
              </dd>
            </div>
          ))}
        </dl>
        {(e.reason || e.context) && (
          <section className={`adt-why${e.flag ? ' is-flag' : ''}`}>
            <h3>Reason and context</h3>
            {e.reason && <p>{e.reason}</p>}
            {e.context && <p>{e.context}</p>}
          </section>
        )}
        {e.changes?.length > 0 && (
          <section className="adt-block">
            <h3>
              Before → after
              {changed && <em className="adt-bad">as stored now, not reliable</em>}
              {anyHidden && !s.shown && (
                <button type="button" className="adt-link" onClick={desk.hidden}>
                  <EyeOff size={13} /> Show hidden values
                </button>
              )}
            </h3>
            <ChangeTable s={s} heads={['Field', 'Before', 'After']} rows={e.changes} />
          </section>
        )}
        {e.evidence?.length > 0 && (
          <section className="adt-block">
            <h3>Links and Evidence</h3>
            <ul className="adt-files">
              {e.evidence.map((f) => (
                <li key={f}>
                  <FileText size={16} />
                  <Two main={f} sub="Unchanged since upload" />
                </li>
              ))}
            </ul>
          </section>
        )}
        {(e.next || later.length > 0) && (
          <section className="adt-block">
            <h3>Happened next</h3>
            <ul className="adt-next">
              {e.next && <li>{e.next}</li>}
              {later.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => desk.open(x.id)}>
                    <small>{fStamp(x.at)}</small>
                    {x.text}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="adt-tech">
          <button type="button" aria-expanded={tech} onClick={() => setTech((t) => !t)}>
            Technical details (for IT)
            <ChevronDown size={15} />
          </button>
          {tech && (
            <dl>
              {[['Event id', e.id], ['Class', CLASSES[e.kind]], ['Action code', e.technical.action], ['Session', e.technical.session ?? '—'], ['IP', e.technical.ip ?? '—'], ['Fingerprint', sealOf(s, id)]].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd className="adt-mono">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </div>
    </Drawer>
  );
}

/* ---------- raise a finding ---------- */
export function findingFor(s, id) {
  const e = id ? eventById(s, id) : null;
  if (!e) return { eventId: '', title: '', severity: 'Medium', owner: 'Head of Operations', due: plusDays(14), found: '', explainFrom: null, ask: false, hold: false };
  const flag = flagOf(s, e);
  const changed = flag === 'Changed after recording';
  const diff = changed ? changedFields(s, id).map((c) => `${c.field}: recorded “${shownValue(s, c, c.recorded)}”, stored now “${shownValue(s, c, c.stored)}”.`) : [];
  const found = [
    changed ? `${id} was changed after it was recorded.` : null,
    `${e.who.name} (${e.who.role}) on ${fStamp(e.at)}: ${e.text}.`,
    e.control && `Maker ${e.control.maker}${e.control.checker ? `, checker ${e.control.checker}` : ', no checker'}.`,
    ...diff,
    e.context,
    e.reason && `Reason given: ${e.reason}.`,
  ];
  return {
    eventId: id,
    title: flag ? `${flag}: ${e.text}` : e.text,
    severity: ['After hours', 'Breached limit', 'Changed after recording'].includes(flag) ? 'High' : 'Medium',
    owner: changed ? 'IT Operations' : e.record.type === 'Deal' ? 'Treasury Operations' : 'Head of Operations',
    due: plusDays(14),
    found: found.filter(Boolean).join(' '),
    explainFrom: e.who.kind === 'person' ? e.who.name : null,
    ask: e.who.kind === 'person' && !changed,
    hold: changed,
    record: e.record,
  };
}
export function useFindingForm(id) {
  const s = useAudit();
  const [f, setF] = useState(() => findingFor(s, id));
  const [tried, setTried] = useState(false);
  const errors = { title: f.title.trim() ? null : 'Enter a title.', due: !f.due ? 'Enter the due date.' : f.due < plusDays(0) ? 'Choose today or a later date.' : null, found: f.found.trim() ? null : 'Enter what you found.' };
  return { s, f, setF, err: (k) => (tried ? errors[k] : undefined), submit: () => (setTried(true), Object.values(errors).some(Boolean) ? null : audit.raise(f)), link: (x) => setF(findingFor(s, x)) };
}
export function FindingFields({ form, linkable = false }) {
  const { s, f, setF, err, link } = form;
  const put = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const list = newestFirst(s.events.filter(hasTrail));
  const opt = (e) => ({ value: e.id, label: e.text, meta: `${fStamp(e.at)}${flagOf(s, e) ? ` · ${flagOf(s, e)}` : ''}` });
  const rec = f.record && f.record.type !== 'Audit' && f.record.type !== 'Finding' ? f.record : null;
  return (
    <div className="adt-form">
      {linkable && (
        <div className="adt-full">
          <SearchSelectField label="Linked Event" value={f.eventId} onChange={link} searchPlaceholder="Search events" options={[{ value: '', label: 'None (a general finding)' }, ...list.filter((e) => flagOf(s, e)).map(opt), ...list.filter((e) => !flagOf(s, e)).map(opt)]} />
        </div>
      )}
      <div className="adt-full">
        <TextField label="Title" required value={f.title} error={err('title')} onChange={put('title')} />
      </div>
      <SelectField label="Severity" options={SEVERITIES} value={f.severity} onChange={put('severity')} />
      <SelectField label="Owner" options={OWNERS} value={f.owner} onChange={put('owner')} />
      <TextField label="Due Date" type="date" min={plusDays(0)} value={f.due} error={err('due')} onChange={put('due')} />
      <div className="adt-full">
        <TextAreaField label="What We Found" required rows={6} value={f.found} error={err('found')} onChange={put('found')} />
      </div>
      {(f.explainFrom || rec) && (
        <div className="adt-full adt-ticks">
          {f.explainFrom && <Checkbox label={`Ask ${f.explainFrom} to explain`} checked={f.ask} onChange={(e) => setF({ ...f, ask: e.target.checked })} />}
          {rec && <Checkbox label={`Place a legal hold on ${rec.ref}`} checked={f.hold} disabled={Boolean(s.holds[rec.ref])} onChange={(e) => setF({ ...f, hold: e.target.checked })} />}
        </div>
      )}
    </div>
  );
}
// where every Raise Finding lands
export function useRaised() {
  const toast = useToast();
  const navigate = useNavigate();
  return (id) => {
    toast(`Finding ${id} Raised`);
    navigate(auditPath.finding(id));
  };
}
function RaiseDrawer({ id, onClose }) {
  const form = useFindingForm(id);
  const raised = useRaised();
  const navigate = useNavigate();
  const save = () => {
    const made = form.submit();
    if (!made) return;
    onClose();
    raised(made);
  };
  return (
    <Drawer
      open
      className="adt-drawer"
      title="Raise Finding"
      subtitle={id}
      onClose={onClose}
      footer={
        <div className="adt-foot">
          <button type="button" className="adt-link adt-foot__start" onClick={() => navigate(auditPath.newFinding(id))}>
            Open full page
          </button>
          <Button block={false} variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={save}>
            Raise Finding
          </Button>
        </div>
      }
    >
      <div className="adt-body">
        <FindingFields form={form} />
      </div>
    </Drawer>
  );
}

/* ---------- a finding ---------- */
const STEPS = ['Explanation asked', 'Explained', 'Fix agreed', 'Closed'];
export function exportFinding(f) {
  exportRows(f.id, `finding ${f.id}`, [['Field', (r) => r[0]], ['Value', (r) => r[1]]], [['Reference', f.id], ['Finding', f.title], ['Severity', f.severity], ['Owner', f.owner], ['Due', fDay(f.due)], ['Status', f.status], ['Raised by', f.raisedBy], ['Raised', fStamp(f.raisedAt)], ['Event', f.eventId ?? ''], ['What we found', f.found], ['Explanation', f.explanation ?? ''], ['Fix agreed', f.fix ?? ''], ['Fix by', f.fixBy ? fDay(f.fixBy) : ''], ['Closing note', f.closingNote ?? '']]);
}
export function FindingPanel({ id, onClose }) {
  const s = useAudit();
  const desk = useDesk();
  const toast = useToast();
  const [text, setText] = useState('');
  const [by, setBy] = useState(() => plusDays(14));
  const [tried, setTried] = useState(false);
  const f = s.findings.find((x) => x.id === id);
  if (!f) return null;
  const done = [Boolean(f.explainFrom), Boolean(f.explanation), Boolean(f.fix), f.status === 'Closed'];
  const step = f.status === 'Closed' ? null : f.fix ? 'close' : f.explanation ? 'fix' : 'explain';
  const now = { explain: f.explainFrom ? 1 : 0, fix: 2, close: 3 }[step];
  const mine = f.raisedBy === myName();
  const act = { explain: ['Record Explanation', f.explainFrom ? `${f.explainFrom}’s Explanation` : 'Explanation'], fix: ['Agree Fix', 'Fix Agreed'], close: ['Close Finding', 'Closing Note'] }[step];
  const save = () => {
    setTried(true);
    if (!text.trim() || (step === 'fix' && (!by || by < plusDays(0)))) return;
    if (step === 'explain') audit.explain(id, text.trim());
    if (step === 'fix') audit.agreeFix(id, text.trim(), by);
    if (step === 'close') audit.close(id, text.trim());
    toast({ explain: 'Explanation recorded', fix: 'Fix agreed', close: `${id} closed` }[step]);
    setText('');
    setTried(false);
  };
  const blocks = [['What We Found', f.found], [f.explainFrom ? `${f.explainFrom}’s Explanation` : 'Explanation', f.explanation], ['Fix Agreed', f.fix && `${f.fix} (by ${fDay(f.fixBy)})`], ['Closing Note', f.closingNote]].filter(([, v]) => v);
  return (
    <Drawer
      open
      className="adt-drawer adt-drawer--wide"
      title={f.title}
      subtitle={f.id}
      onClose={onClose}
      footer={
        act && (
          <div className="adt-foot">
            {step === 'close' && !mine && <span className="adt-foot__start">{`Only ${f.raisedBy}, who raised it, can close it.`}</span>}
            <Button block={false} variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button block={false} disabled={step === 'close' && !mine} onClick={save}>
              {act[0]}
            </Button>
          </div>
        )
      }
    >
      <div className="adt-body">
        <div className="adt-tags">
          <StatusPill tone={SEVERITY_TONE[f.severity]} label={f.severity} />
          <FindingStatus f={f} />
        </div>
        <dl className="adt-facts">
          {[['Owner', f.owner], ['Due', fDay(f.due)], ['Raised By', f.raisedBy], ['Raised', fStamp(f.raisedAt)]].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <ol className="adt-steps">
          {STEPS.map((label, i) => (
            <li key={label} className={done[i] ? 'is-done' : i === now ? 'is-now' : undefined}>
              <i>{done[i] ? <Check size={12} strokeWidth={3} /> : i + 1}</i>
              {label}
            </li>
          ))}
        </ol>
        {blocks.map(([k, v]) => (
          <section key={k} className="adt-block">
            <h3>{k}</h3>
            <p>{v}</p>
            {k === 'What We Found' && f.eventId && (
              <button type="button" className="adt-link" onClick={() => desk.open(f.eventId)}>
                View the event
              </button>
            )}
          </section>
        ))}
        {step && (step !== 'close' || mine) && (
          <section className="adt-do">
            <TextAreaField label={act[1]} required rows={3} value={text} error={tried && !text.trim() ? 'Enter this first.' : undefined} onChange={(e) => setText(e.target.value)} />
            {step === 'fix' && <TextField label="Fix By" type="date" required min={plusDays(0)} value={by} error={tried && (!by || by < plusDays(0)) ? 'Choose today or a later date.' : undefined} onChange={(e) => setBy(e.target.value)} />}
          </section>
        )}
        <section className="adt-block">
          <h3>History</h3>
          <ul className="adt-next">
            {[...f.steps].reverse().map((x, i) => (
              <li key={i}>
                <small>{`${fStamp(x.at)} · ${x.by}`}</small>
                {x.text}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Drawer>
  );
}
