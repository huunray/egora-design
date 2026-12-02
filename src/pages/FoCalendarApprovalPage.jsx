import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Info, SearchX, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import EmptyState from '../components/EmptyState.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import Checkbox from '../components/Checkbox.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useToast } from '../components/Toast.jsx';
import { CalStatus, ImpactList } from '../components/CalendarBits.jsx';
import { fStamp } from '../data/calendars/config.js';
import { impactOf } from '../data/calendars/engine.js';
import { claim, decide, useCal } from '../data/calendars/store.js';

/* Calendars: a setup change waiting in Home › My Work. Claim, tick the checklist, then approve, return or reject. */

const ACTION = {
  approve: { title: 'Approve this change?', button: 'Approve', done: 'approved' },
  return: { title: 'Return this change to the maker?', button: 'Return to maker', done: 'returned to the maker', need: true },
  reject: { title: 'Reject this change?', button: 'Reject', done: 'rejected', need: true, danger: true },
};
const STEPS = ['Submit change', 'Approve change', 'Make it live'];

export default function FoCalendarApprovalPage() {
  const s = useCal();
  const { ref } = useParams();
  const toast = useToast();
  const [ticked, setTicked] = useState(false);
  const [ask, setAsk] = useState(null);
  const [note, setNote] = useState('');
  const r = s.requests.find((x) => x.reference === ref);
  if (!r) {
    return (
      <div className="fcl-page">
        <PageHeader backTo="/home" title="Setup Change" />
        <Panel>
          <EmptyState icon={SearchX} title="Request not found" />
        </Panel>
      </div>
    );
  }
  const pending = r.status === 'Waiting for approval';
  const mine = r.requestedBy === s.user;
  const claimed = r.claimedBy === s.user;
  const items = r.impact ? impactOf(s, r.impact) : [];
  const step = pending ? 1 : r.status === 'Approved' ? 3 : 1;
  const a = ask && ACTION[ask];
  const open = (k) => {
    setNote('');
    setAsk(k);
  };
  const go = () => {
    const res = decide(r.reference, ask, note.trim());
    toast(res.error ?? `${r.reference} ${a.done}.`, res.error ? { tone: 'warning' } : undefined);
    setAsk(null);
  };
  return (
    <div className="fcl-page">
      <PageHeader
        backTo="/home"
        title={r.reference}
        actions={
          pending &&
          !mine && (
            <div className="fcl-foot">
              {!claimed ? (
                <Button block={false} className="btn--sm" onClick={() => claim(r.reference)}>
                  Claim task
                </Button>
              ) : (
                <>
                  <Button block={false} variant="neutral" className="btn--sm" onClick={() => open('reject')}>
                    Reject
                  </Button>
                  <Button block={false} variant="neutral" className="btn--sm" onClick={() => open('return')}>
                    Return to maker
                  </Button>
                  <Button block={false} className="btn--sm" disabled={!ticked} title={ticked ? undefined : 'Tick the checklist first'} onClick={() => open('approve')}>
                    Approve
                  </Button>
                </>
              )}
            </div>
          )
        }
      />
      <RecordHero
        visual={<ShieldCheck size={26} strokeWidth={1.7} />}
        tag="Setup change"
        title={r.label}
        subtitle={r.queue}
        badge={
          <span className="fcl-tags">
            {r.retroactive && <StatusPill tone="red" label="Retroactive" />}
            <CalStatus status={r.status} />
          </span>
        }
      />
      {pending && mine && (
        <p className="fcl-warn">
          <Info size={15} />
          <span>You submitted this change, so you can’t approve it.</span>
        </p>
      )}
      <ol className="fcl-steps">
        {STEPS.map((x, i) => (
          <li key={x} className={i < step ? 'is-done' : i === step && pending ? 'is-now' : undefined}>
            <b>{i + 1}</b>
            {x}
          </li>
        ))}
      </ol>
      <DetailSection
        title="Change"
        fields={[
          ...r.lines.map(([label, value, was]) => [
            label,
            was !== undefined && was !== null && was !== value ? (
              <span>
                <s className="muted">{was}</s> → <b>{value}</b>
              </span>
            ) : (
              value
            ),
            String(value).length > 60 ? { wide: true } : undefined,
          ]),
          ['Reason', r.reason, { span: 2 }],
          ['Impact report', r.impactRef ?? '—'],
          ['Asked by', `${r.requestedBy}, ${fStamp(r.at)}`],
          ...(r.decidedBy ? [[r.status === 'Approved' ? 'Approved by' : r.returned ? 'Returned by' : 'Rejected by', `${r.decidedBy}, ${fStamp(r.decidedAt)}`], ['Note', r.note || '—', { span: 2 }]] : []),
        ]}
      />
      {r.impact && pending && (
        <Panel title="Impact Preview">
          <div className="fcl-area">
            <ImpactList items={items} empty="Nothing falls on this day." />
          </div>
        </Panel>
      )}
      {pending && !mine && (
        <Panel title="Checklist">
          <div className="fcl-area">
            <Checkbox label="The details are correct" checked={ticked} disabled={!claimed} onChange={(e) => setTicked(e.target.checked)} />
          </div>
        </Panel>
      )}
      <Modal
        open={Boolean(ask)}
        size="md"
        tone={a?.danger ? 'danger' : undefined}
        title={a?.title}
        onClose={() => setAsk(null)}
        actions={
          <>
            <Button block={false} variant="neutral" onClick={() => setAsk(null)}>
              Cancel
            </Button>
            <Button block={false} variant={a?.danger ? 'danger' : undefined} disabled={a?.need && !note.trim()} onClick={go}>
              {a?.button}
            </Button>
          </>
        }
      >
        <TextAreaField label={a?.need ? 'Reason' : 'Note'} required={a?.need} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </Modal>
    </div>
  );
}
