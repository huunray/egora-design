import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Info, SearchX, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import { useToast } from '../components/Toast.jsx';
import Checkbox from '../components/Checkbox.jsx';
import Modal from '../components/Modal.jsx';
import { ChannelChips, ChecksList, MessagePreview } from '../components/NotifyShared.jsx';
import { subjectOf } from '../components/NotifyFlowBits.jsx';
import { CampaignEmail } from './NotifyCampaignDesk.jsx';
import { APPROVAL_KINDS, CHANNELS, channelLabel } from '../data/notifications/config.js';
import { METHOD_CHANGE, checksFor, notifyActions, notifyPath, npData, reachOf, useNotify } from '../data/notifications/store.js';
import { formatDateTime } from '../utils/format.js';
import { RECIPIENTS, TYPE_PRIORITIES, TYPE_STATUS, findAdvice, planSentence, productName } from '../data/notifications/types.js';
import './NotifyApproval.css';

/*
 * Notifications › a request waiting in Home › My Work: a template version, a rule, a campaign launch, a bulk resend,
 * a brand kit version or an acknowledgement recorded on someone's behalf. The requester cannot decide it.
 */

const TONE = { PENDING: 'amber', APPROVED: 'green', REJECTED: 'red' };

function TemplateBody({ s, t }) {
  const chs = Object.keys(t.variants).filter((c) => CHANNELS[c]);
  const [ch, setCh] = useState(chs[0]);
  return (
    <div className="nap-split">
      <Panel title="The message" actions={chs.length > 1 ? <SegmentedControl size="sm" options={chs.map((c) => ({ value: c, label: channelLabel(c) }))} value={ch} onChange={setCh} /> : null}>
        <div className="nap-pad">
          <MessagePreview template={t} channel={ch} brand={s.brand} />
        </div>
      </Panel>
      <Panel title="Design checks">
        <div className="nap-pad">
          <ChecksList checks={checksFor(s, t)} />
        </div>
      </Panel>
    </div>
  );
}

function Subject({ s, a }) {
  if (a.kind === 'TEMPLATE') {
    const t = s.templates.find((x) => x.key === a.subjectId);
    if (!t) return null;
    const p = t.pending;
    return (
      <>
        <DetailSection
          title="Template"
          fields={[
            ['Template', <Link key="l" to={notifyPath.template(t.key)}>{t.name}</Link>, { span: 2 }],
            ['Notification type', t.code],
            ['Effective date', formatDateTime(`${p?.effective ?? t.effective}T00:00:00`).split(' · ')[0]],
            ...(p?.changes ?? []).map((c) => [channelLabel(c.ch), METHOD_CHANGE[c.change]]),
          ]}
        />
        {p && <TemplateBody s={s} t={{ ...t, variants: Object.fromEntries((p.changes.length ? p.changes.map((c) => c.ch) : Object.keys(p.variants)).filter((ch) => p.variants[ch]).map((ch) => [ch, p.variants[ch]])) }} />}
      </>
    );
  }
  if (a.kind === 'NONPRODUCT') {
    const t = s.nonProduct.find((x) => x.id === a.subjectId);
    if (!t) return null;
    const next = { ...t, ...(t.pending?.patch ?? {}) };
    return (
      <>
        <DetailSection title="Non-Product Template" fields={[['Template type', next.templateType], ['Delivery method', channelLabel(next.method)], ['Effective date', next.effective], ['Status', next.status === 'ACTIVE' ? 'Active' : 'Inactive']]} />
        <Panel title="The message">
          <div className="nap-preview">
            <MessagePreview channel={next.method} brand={s.brand} data={npData()} template={{ name: next.templateType, variants: { [next.method]: { subject: next.subject, title: next.subject, body: next.body, delivery: 'DISPATCH' } } }} />
          </div>
        </Panel>
      </>
    );
  }
  if (a.kind === 'SCHEDULE') {
    const was = s.remRules.find((x) => x.id === a.subjectId);
    const x = a.spec;
    const row = (label, v, old) => [label, was && a.status === 'PENDING' && old !== v ? <span key={label}><s className="muted">{old}</s> → <b>{v}</b></span> : v];
    const days = (l) => l.map((n) => (n ? `${n} days before` : 'On the day')).join(', ');
    const chs = (l) => l.map(channelLabel).join(', ');
    return <DetailSection title="Schedule" fields={[['Milestone', x.kind], row('Offsets', days(x.daysBefore), was && days(was.daysBefore)), row('Channels', chs(x.channels), was && chs(was.channels)), ['Non-business day', x.adjust === 'NEXT' ? 'Next business day' : 'Previous business day'], ['Send at', x.sendAt], row('Status', x.on === false ? 'Inactive' : 'Active', was && (was.on ? 'Active' : 'Inactive'))]} />;
  }
  if (a.kind === 'TYPE') {
    const t = s.types.find((x) => x.code === a.subjectId);
    if (!t) return null;
    // what the type would be once approved: a new type as it stands, a change shown as from → to
    const next = { ...t, ...(t.pending?.patch ?? {}) };
    const LABEL = { description: 'Description', product: 'Product', object: 'Primary Object', recipient: 'Recipient Category', priority: 'Priority', adhoc: 'Adhoc Generation', advices: 'Advices', effective: 'Effective Date', status: 'Status', plan: 'How It’s Sent', statusNote: 'Reason' };
    const show = (k, v) => (k === 'product' ? `${v} · ${productName(v)}` : k === 'recipient' ? RECIPIENTS[v] : k === 'priority' ? TYPE_PRIORITIES[v] : k === 'status' ? TYPE_STATUS[v] : k === 'adhoc' ? (v ? 'Yes' : 'No') : k === 'advices' ? (v.length ? v.map((c) => findAdvice(c)?.code ?? c).join(', ') : 'None') : k === 'plan' ? planSentence(v, channelLabel) : String(v ?? '—'));
    const changed = t.isNew ? [] : Object.keys(t.pending?.patch ?? {}).filter((k) => JSON.stringify(t[k]) !== JSON.stringify(t.pending.patch[k]));
    return (
      <>
        <DetailSection
          title="Notification Type"
          fields={[
            ['Code', <Link to={notifyPath.type(t.code)}>{t.code}</Link>],
            ['Description', next.description, { span: 2 }],
            ['Product', show('product', next.product)],
            ['Primary Object', next.object],
            ['Recipient Category', show('recipient', next.recipient)],
            ['Priority', show('priority', next.priority)],
            ['Adhoc Generation', show('adhoc', next.adhoc)],
            ['Advices', show('advices', next.advices), { span: 2 }],
            ['Effective Date', next.effective],
            ['Status', show('status', next.status)],
            ['How It’s Sent', show('plan', next.plan), { span: 4 }],
          ]}
        />
        {changed.length > 0 && (
          <DetailSection title="What Changes" fields={changed.map((k) => [LABEL[k] ?? k, <span>{k === 'statusNote' ? '' : `${show(k, t[k])} → `}<b>{show(k, t.pending.patch[k])}</b></span>, { span: k === 'plan' || k === 'advices' ? 4 : 2 }])} />
        )}
      </>
    );
  }
  if (a.kind === 'CAMPAIGN') {
    const c = s.cmps.find((x) => x.id === a.subjectId);
    if (!c) return null;
    const r = reachOf(c);
    return (
      <>
        <DetailSection title="Campaign" fields={[['Campaign', <Link key="l" to={notifyPath.campaign(c.id)}>{c.name}</Link>, { span: 2 }], ['Kind', c.kind], ['Objective', c.objective], ['Audience', c.audience], ['Reaches', `${r.sent} contacts`], ['Kept back', r.control || 'None'], ['Uploaded list', c.usesUploadedList ? 'Included, attested' : 'Not used']]} />
        <Panel title="The message">
          <div className="nap-preview">
            <CampaignEmail c={c} />
          </div>
        </Panel>
      </>
    );
  }
  if (a.kind === 'BULK_RESEND') {
    const rows = (a.ids ?? []).map((id) => s.log.find((m) => m.id === id)).filter(Boolean);
    return (
      <Panel title="Messages to resend" count={rows.length}>
        <table className="nap-table">
          <thead>
            <tr>
              <th>Notification</th>
              <th>Recipient</th>
              <th>Channel</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <td>
                  <b>{subjectOf(s, m)}</b>
                  <small>{m.ref}</small>
                </td>
                <td>
                  <b>{m.who}</b>
                  <small>{m.to}</small>
                </td>
                <td>
                  <ChannelChips channels={[m.method]} small={false} />
                </td>
                <td>{m.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    );
  }
  if (a.kind === 'BRAND_KIT' && s.brandDraft) {
    // a Branding change: what differs on its channel (old → new) and how messages will look once approved
    const ch = s.brandDraft.channel;
    if (ch && s.brandDraft[ch]) {
      const LABEL = { layout: 'Layout', name: 'Bank Name', department: 'Team in the Header', logo: 'Logo', logoDark: 'Logo for Dark Backgrounds', colour: 'Brand Colour', senderName: 'Sender Name', senderEmail: 'Sender Email', replyTo: 'Reply-to Email', address: 'Address', helpline: 'Help Line', website: 'Website', disclaimer: 'Footer Disclaimer', social: 'Social Media', ownHtml: 'HTML File', letterhead: 'Letterhead', senderId: 'Sender ID' };
      const show = (k, v) => (k === 'social' ? (v ?? []).map((x) => x.platform).join(', ') || 'None' : k === 'ownHtml' ? v?.name ?? '—' : k === 'logo' || k === 'logoDark' || k === 'letterhead' ? (v ? 'Uploaded' : 'None') : k === 'layout' ? (v === 'OWN' ? 'Our own' : 'Egora') : String(v || '—'));
      const before = s.brand[ch] ?? {};
      const after = s.brandDraft[ch];
      const diff = Object.keys(LABEL).filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null));
      const t = s.templates.find((x) => x.key === 'deal.confirmation-advice');
      const chan = { email: 'EMAIL', print: 'PRINT', sms: 'SMS' }[ch];
      return (
        <>
          <DetailSection title="What Changes" fields={diff.length ? diff.map((k) => [LABEL[k], <span>{show(k, before[k])} → <b>{show(k, after[k])}</b></span>, k === 'disclaimer' || k === 'social' ? { wide: true } : { span: 2 }]) : [['Changes', 'Nothing differs from what is in use']]} />
          {t && (t.variants?.[chan] || chan !== 'PRINT') && (
            <Panel title="How It Will Look">
              <div className="nap-preview">
                <MessagePreview template={t.variants?.[chan] ? t : { ...t, variants: { ...t.variants, [chan]: chan === 'SMS' ? { body: '<p>Meristem: Deal {{deal.reference}} is confirmed.</p>' } : t.variants.EMAIL } }} channel={chan} brand={s.brandDraft} />
              </div>
            </Panel>
          )}
        </>
      );
    }
    const keys = ['primary', 'accent', 'text', 'page'];
    return (
      <Panel title={`Brand kit v${s.brand.version} → v${s.brandDraft.version}`}>
        <div className="nap-swatches">
          {keys.map((k) => (
            <div key={k}>
              <small>{k}</small>
              <span>
                <i style={{ background: s.brand.palette[k] }} />
                <i style={{ background: s.brandDraft.palette[k] }} />
              </span>
            </div>
          ))}
        </div>
      </Panel>
    );
  }
  return null;
}

const ASK = {
  approve: { title: 'Approve this change?', button: 'Approve', done: 'approved' },
  back: { title: 'Return this change to the maker?', button: 'Return to maker', done: 'returned to the maker', need: true },
  reject: { title: 'Reject this change?', button: 'Reject', done: 'rejected', need: true, danger: true },
};
export function NotifyApprovalPage() {
  const { id } = useParams();
  const s = useNotify();
  const toast = useToast();
  const [ticked, setTicked] = useState(false);
  const [ask, setAsk] = useState(null);
  const [note, setNote] = useState('');
  const a = s.approvals.find((x) => x.id === id);

  if (!a) {
    return (
      <div className="nap-page">
        <PageHeader backTo="/home" title="Request" />
        <Panel>
          <EmptyState icon={SearchX} title="Request not found" />
        </Panel>
      </div>
    );
  }
  const pending = a.status === 'PENDING';
  const mine = a.requestedBy === s.user;
  const claimed = a.claimedBy === s.user;
  const label = a.status === 'REJECTED' && a.returned ? 'Returned' : a.status.charAt(0) + a.status.slice(1).toLowerCase();
  const open = (k) => {
    setNote('');
    setAsk(k);
  };
  const go = () => {
    const r = ask === 'approve' ? notifyActions.approve(a.id, note.trim()) : ask === 'back' ? notifyActions.sendBack(a.id, note.trim()) : notifyActions.reject(a.id, note.trim());
    toast(r?.error ?? `${a.id} ${ASK[ask].done}.`, r?.error ? { tone: 'warning' } : undefined);
    setAsk(null);
  };
  const cur = ask && ASK[ask];

  return (
    <div className="nap-page">
      <PageHeader
        backTo="/home"
        title={`Request ${a.id}`}
        actions={
          pending &&
          !mine && (
            <div className="nap-actions">
              {!claimed ? (
                <Button block={false} className="btn--sm" onClick={() => notifyActions.claim(a.id)}>
                  Claim task
                </Button>
              ) : (
                <>
                  <Button block={false} variant="neutral" className="btn--sm" onClick={() => open('reject')}>
                    Reject
                  </Button>
                  <Button block={false} variant="neutral" className="btn--sm" onClick={() => open('back')}>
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
      <RecordHero visual={<ShieldCheck size={26} strokeWidth={1.7} />} tag={a.id} title={APPROVAL_KINDS[a.kind] ?? a.kind} subtitle={a.summary} badge={<StatusPill tone={TONE[a.status] ?? 'slate'} label={label} />} />
      {pending && mine && (
        <p className="nap-alert">
          <Info size={16} />
          <span>You submitted this change, so you can’t approve it.</span>
        </p>
      )}
      <DetailSection
        title="Request"
        fields={[
          ['Requested by', a.requestedBy],
          ['Requested at', formatDateTime(a.requestedAt)],
          ['Approver needed', a.needs],
          ['Status', <StatusPill key="s" tone={TONE[a.status] ?? 'slate'} label={label} />],
          ['Summary', a.summary, { wide: true }],
          ...(a.decidedBy ? [['Decided by', `${a.decidedBy} · ${formatDateTime(a.decidedAt)}`, { span: 2 }], ['Note', a.note || '—', { span: 2 }]] : []),
        ]}
      />
      <Subject s={s} a={a} />
      {pending && !mine && (
        <Panel title="Checklist">
          <div className="nap-pad">
            <Checkbox label="The details are correct" checked={ticked} disabled={!claimed} onChange={(e) => setTicked(e.target.checked)} />
          </div>
        </Panel>
      )}
      <Modal
        open={Boolean(ask)}
        size="md"
        tone={cur?.danger ? 'danger' : undefined}
        title={cur?.title}
        onClose={() => setAsk(null)}
        actions={
          <>
            <Button block={false} variant="neutral" onClick={() => setAsk(null)}>
              Cancel
            </Button>
            <Button block={false} variant={cur?.danger ? 'danger' : undefined} disabled={cur?.need && !note.trim()} onClick={go}>
              {cur?.button}
            </Button>
          </>
        }
      >
        <TextAreaField label={cur?.need ? 'Reason' : 'Note'} required={cur?.need} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </Modal>
    </div>
  );
}
