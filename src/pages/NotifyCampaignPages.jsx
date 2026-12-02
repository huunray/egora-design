import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Ban,
  CheckCircle2,
  Circle,
  ClipboardList,
  Clock3,
  ExternalLink,
  Flag,
  GitBranch,
  Info,
  ListChecks,
  LogOut,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  Repeat,
  Rocket,
  SearchX,
  Send,
  ShieldOff,
  Target,
  Trophy,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormButtons from '../components/FormButtons.jsx';
import FormSection from '../components/FormSection.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import SelectField from '../components/SelectField.jsx';
import MultiSelectField from '../components/MultiSelectField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import ToggleField from '../components/ToggleField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import Tabs from '../components/Tabs.jsx';
import Drawer from '../components/Drawer.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import { CampaignStatePill, ChannelChip, ChannelChips, CH_PASTEL, MessagePreview } from '../components/NotifyShared.jsx';
import { notifyActions, notifyPath, useNotify, launchChecklist, matcher, templateByKey } from '../data/notifications/store.js';
import { CAMPAIGN_FLOW, CAMPAIGN_KINDS, CAMPAIGN_STATES, CATEGORIES, CHANNELS, TOPICS, channelLabel } from '../data/notifications/config.js';
import { addDays, reach } from '../data/notifications/engine.js';
import { formatDate, formatDateTime, todayIso } from '../utils/format.js';
import './CountryPages.css';
import './NotifyCampaigns.css';

/*
 * Notifications › Campaigns (list, record, new) and Audiences & Consent (audiences with a live reach estimate,
 * contacts with notice and marketing consent and their preference centre, and the suppression list) — §A15, §A9,
 * §B15 of the Notification Engine design in Egora terms: counterparties and their contacts, dealers, conversions
 * observed in Deals. Launches are approved by a second person through Home › My Work.
 */

const num = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
const money = (ccy, n) => `${ccy} ${Number(n ?? 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
const pct = (a, b, dp = 1) => (b ? `${((a / b) * 100).toFixed(dp)}%` : '—');
const whenText = (x) => (!x ? '—' : x.length > 10 ? formatDateTime(x) : formatDate(x));

const KIND_LOOK = {
  PROMOTIONAL: { icon: Megaphone, pastel: 0 },
  SERVICE: { icon: Info, pastel: 1 },
  LIFECYCLE: { icon: Repeat, pastel: 2 },
  SURVEY: { icon: ClipboardList, pastel: 3 },
  INTERNAL: { icon: Users, pastel: 5 },
};

function useResult() {
  const toast = useToast();
  return (res, ok) => {
    if (res?.error) toast(res.error, { tone: 'warning' });
    else if (ok) toast(ok);
    return !res?.error;
  };
}

/* ---------- list ---------- */
export function NotifyCampaignsPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [state, setState] = useState('ALL');
  const needle = q.trim().toLowerCase();
  const rows = s.campaigns.filter((c) => (state === 'ALL' || c.state === state) && (!needle || `${c.id} ${c.name} ${c.objective} ${c.owner}`.toLowerCase().includes(needle)));
  const counts = s.campaigns.reduce((m, c) => ({ ...m, [c.state]: (m[c.state] ?? 0) + 1 }), {});
  const running = s.campaigns.filter((c) => c.state === 'RUNNING');
  const sent = s.campaigns.reduce((n, c) => n + (c.stats?.sent ?? 0), 0);
  const conv = s.campaigns.reduce((n, c) => n + (c.stats?.converted ?? 0), 0);
  const spent = s.campaigns.reduce((n, c) => n + (c.budget?.spent ?? 0), 0);

  const columns = [
    {
      key: 'name',
      header: 'Campaign',
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => (
        <span className="ntc-two">
          <b>{c.name}</b>
          <small>
            {c.id} · {c.owner}
          </small>
        </span>
      ),
    },
    { key: 'kind', header: 'Kind', render: (c) => <KindTag kind={c.kind} /> },
    { key: 'channels', header: 'Channels', render: (c) => <ChannelChips channels={c.channels} /> },
    { key: 'window', header: 'Sending', sortable: true, sortValue: (c) => c.schedule?.start ?? '', render: (c) => <span className="ntc-two"><span>{whenText(c.schedule?.start)}</span><small>to {whenText(c.schedule?.end)}</small></span> },
    { key: 'sent', header: 'Sent', align: 'right', sortable: true, sortValue: (c) => c.stats?.sent ?? 0, render: (c) => num(c.stats?.sent) },
    { key: 'conv', header: 'Converted', align: 'right', sortable: true, sortValue: (c) => c.stats?.converted ?? 0, render: (c) => (c.stats ? <span className="ntc-two ntc-two--r"><b>{num(c.stats.converted)}</b><small>{pct(c.stats.converted, c.stats.sent)}</small></span> : '—') },
    { key: 'state', header: 'Status', render: (c) => <CampaignStatePill state={c.state} /> },
  ];

  return (
    <div className="ntc-page">
      <PageHeader
        title="Campaigns"
        actions={
          <Button block={false} onClick={() => navigate(notifyPath.newCampaign)}>
            <Plus size={16} />
            New Campaign
          </Button>
        }
      />
      <FactCards
        facts={[
          { label: 'Running', value: running.length, icon: PlayCircle, tone: 'green' },
          { label: 'Sent (all campaigns)', value: num(sent), icon: Send, tone: 'blue' },
          { label: 'Converted', value: `${num(conv)} · ${pct(conv, sent)}`, icon: Target, tone: 'purple' },
          { label: 'Spent', value: money('NGN', spent), icon: Wallet, tone: 'amber' },
        ]}
      />
      <Panel title="Campaigns" count={rows.length}>
        <div className="ntc-filter">
          <SegmentedControl
            size="sm"
            label="Status"
            value={state}
            onChange={setState}
            options={[{ value: 'ALL', label: `All ${s.campaigns.length}` }, ...Object.entries(CAMPAIGN_STATES).filter(([k]) => counts[k]).map(([k, v]) => ({ value: k, label: `${v.label} ${counts[k]}` }))]}
          />
        </div>
        <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search name, objective or owner…" />
        <DataTable compact pageSize={10} rows={rows} columns={columns} onRowClick={(c) => navigate(notifyPath.campaign(c.id))} empty={<EmptyState icon={SearchX} title="No matching campaigns" />} />
      </Panel>
    </div>
  );
}

const KindTag = ({ kind }) => {
  const look = KIND_LOOK[kind] ?? KIND_LOOK.SERVICE;
  const Icon = look.icon;
  return (
    <span className={`ntc-kind pastel-${look.pastel}`}>
      <Icon size={12} strokeWidth={2} />
      {CAMPAIGN_KINDS[kind]?.label ?? kind}
    </span>
  );
};

/* ---------- the record ---------- */
function Stepper({ state }) {
  const at = state === 'PAUSED' ? CAMPAIGN_FLOW.indexOf('RUNNING') : state === 'CANCELLED' ? -1 : CAMPAIGN_FLOW.indexOf(state);
  return (
    <ol className={`ntc-steps${state === 'CANCELLED' ? ' is-cancelled' : ''}`}>
      {CAMPAIGN_FLOW.map((k, i) => {
        const cls = i < at || state === 'COMPLETED' ? 'is-done' : i === at ? 'is-now' : '';
        const label = k === 'RUNNING' ? (state === 'PAUSED' ? 'Paused' : 'Running ⇄ Paused') : CAMPAIGN_STATES[k].label;
        return (
          <li key={k} className={cls}>
            <span className="ntc-steps__dot">{cls === 'is-done' ? <CheckCircle2 size={14} strokeWidth={2.2} /> : i + 1}</span>
            <span>{label}</span>
          </li>
        );
      })}
      {state === 'CANCELLED' && (
        <li className="is-cancel">
          <span className="ntc-steps__dot">
            <XCircle size={14} strokeWidth={2.2} />
          </span>
          <span>Cancelled</span>
        </li>
      )}
    </ol>
  );
}

function Funnel({ c }) {
  const st = c.stats;
  const sn = c.snapshot;
  const top = sn?.targeted || st.sent || 1;
  const rows = [
    { label: 'Targeted', n: sn?.targeted ?? st.sent, p: 0 },
    { label: 'Sent', n: st.sent, p: 1 },
    { label: 'Delivered', n: st.delivered, p: 2 },
    { label: 'Clicked', n: st.clicked, p: 3 },
    { label: 'Converted', n: st.converted, p: 4 },
  ];
  return (
    <div className="ntc-funnel">
      {rows.map((r, i) => (
        <div key={r.label} className={`ntc-funnel__row pastel-${r.p}`}>
          <span className="ntc-funnel__label">{r.label}</span>
          <span className="ntc-funnel__track">
            <span style={{ width: `${Math.max(2, (r.n / top) * 100)}%` }} />
          </span>
          <b>{num(r.n)}</b>
          <small>{i === 0 ? '' : pct(r.n, rows[i - 1].n, 0)}</small>
        </div>
      ))}
    </div>
  );
}

function Measurement({ c }) {
  const st = c.stats;
  const sn = c.snapshot;
  const conv = st.sent ? (st.converted / st.sent) * 100 : 0;
  const ctrl = st.controlConvRate;
  const max = Math.max(conv, ctrl ?? 0, 0.1);
  const reasons = Object.entries(sn?.reasons ?? {}).sort((a, b) => b[1] - a[1]);
  return (
    <DetailSection title="Measurement" actions={<span className="ntc-dim">Opens not tracked · first-party links only</span>}>
      <div className="ntc-measure">
        <Funnel c={c} />
        <div className="ntc-measure__side">
          <div className="ntc-uplift">
            <h4>Uplift against the control group</h4>
            {ctrl != null ? (
              <>
                <div className="ntc-uplift__bar pastel-0">
                  <span>Contacted</span>
                  <i style={{ width: `${(conv / max) * 100}%` }} />
                  <b>{conv.toFixed(1)}%</b>
                </div>
                <div className="ntc-uplift__bar pastel-5">
                  <span>Control ({num(sn?.control)})</span>
                  <i style={{ width: `${(ctrl / max) * 100}%` }} />
                  <b>{ctrl.toFixed(1)}%</b>
                </div>
                <p className="ntc-uplift__sum">
                  <Trophy size={14} />+{(conv - ctrl).toFixed(1)} pts · {(conv / ctrl).toFixed(1)}× the control
                </p>
              </>
            ) : (
              <p className="ntc-dim">No control group held out</p>
            )}
          </div>
          <dl className="ntc-mini">
            <div>
              <dt>Cost per conversion</dt>
              <dd>{st.converted ? money(c.budget.ccy, c.budget.spent / st.converted) : '—'}</dd>
            </div>
            <div>
              <dt>Bounced</dt>
              <dd>{num(st.bounced)}</dd>
            </div>
            <div>
              <dt>Unsubscribed</dt>
              <dd>{num(st.unsubscribed)}</dd>
            </div>
            <div>
              <dt>Complaints</dt>
              <dd className={st.complaints ? 'ntc-warn' : undefined}>{num(st.complaints)}</dd>
            </div>
          </dl>
        </div>
      </div>
      {reasons.length > 0 && (
        <div className="ntc-excl">
          <span className="ntc-excl__title">
            Excluded <b>{num(sn.excluded)}</b>
          </span>
          {reasons.map(([why, n]) => (
            <span key={why} className="ntc-chip">
              {why} <b>{num(n)}</b>
            </span>
          ))}
        </div>
      )}
    </DetailSection>
  );
}

function Variants({ c }) {
  const result = useResult();
  const rate = (v) => (v.sent ? v.converted / v.sent : 0);
  const lead = c.variants.reduce((a, v) => (rate(v) > rate(a) ? v : a), c.variants[0]);
  const live = ['RUNNING', 'PAUSED'].includes(c.state);
  return (
    <DetailSection title="Variants" actions={<span className="ntc-dim">{c.winner ? `Variant ${c.winner} goes to the remainder` : c.testEnds ? `Test window ends ${formatDateTime(c.testEnds)}` : `${c.variants.map((v) => `${v.share}%`).join(' + ')} of the audience`}</span>}>
      <div className="ntc-variants">
        {c.variants.map((v) => {
          const winner = c.winner === v.key;
          const leading = Boolean(!c.winner && v.sent && v === lead);
          return (
            <div key={v.key} className={`ntc-variant${winner ? ' is-winner' : leading ? ' is-leading' : ''}`}>
              <div className="ntc-variant__head">
                <span className="ntc-variant__key">{v.key}</span>
                <span className="ntc-variant__label">{v.label}</span>
                {winner && <StatusPill tone="green" label="Winner" />}
                {leading && <StatusPill tone="purple" label="Leading" />}
              </div>
              {v.sent != null ? (
                <dl className="ntc-mini ntc-mini--3">
                  <div>
                    <dt>Sent</dt>
                    <dd>{num(v.sent)}</dd>
                  </div>
                  <div>
                    <dt>Clicked</dt>
                    <dd>
                      {num(v.clicked)} <small>{pct(v.clicked, v.sent)}</small>
                    </dd>
                  </div>
                  <div>
                    <dt>Converted</dt>
                    <dd>
                      {num(v.converted)} <small>{pct(v.converted, v.sent)}</small>
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="ntc-dim">{v.share}% of the audience · not sent yet</p>
              )}
              {live && !c.winner && v.sent != null && (
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => result(notifyActions.pickWinner(c.id, v.key), `Variant ${v.key} will go to the remainder.`)}>
                  <Trophy size={14} />
                  Choose {v.key}
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </DetailSection>
  );
}

const STEP_ICON = { SEND: Send, WAIT: Clock3, BRANCH: GitBranch, TASK: UserCheck, EXIT: LogOut };
function Journey({ steps }) {
  return (
    <DetailSection title="Journey" actions={<span className="ntc-dim">{num(steps.reduce((n, x) => n + (x.at ?? 0), 0))} recipients in the journey</span>}>
      <ol className="ntc-journey">
        {steps.map((st, i) => {
          const Icon = STEP_ICON[st.kind] ?? Circle;
          return (
            <li key={i} className={`is-${st.kind.toLowerCase()}`}>
              <span className="ntc-journey__ico">
                <Icon size={14} strokeWidth={2} />
              </span>
              <span className="ntc-journey__body">
                <b>{st.label}</b>
                <span className="ntc-journey__meta">
                  <em>{st.kind.charAt(0) + st.kind.slice(1).toLowerCase()}</em>
                  {st.channel && <ChannelChip channel={st.channel} />}
                  {st.kind === 'BRANCH' && (
                    <>
                      <span className="ntc-branch is-yes">Yes → {st.yes}</span>
                      <span className="ntc-branch is-no">No → {st.no}</span>
                    </>
                  )}
                </span>
              </span>
              <span className="ntc-journey__at" title="Recipients at this step now">
                {num(st.at)}
              </span>
            </li>
          );
        })}
      </ol>
    </DetailSection>
  );
}

function Batches({ batches }) {
  return (
    <DetailSection title="Batches" actions={<span className="ntc-dim">{batches.filter((b) => b.state === 'Sent').length} of {batches.length} sent</span>}>
      <ol className="ntc-batches">
        {batches.map((b) => (
          <li key={b.n} className={b.state === 'Sent' ? 'is-sent' : 'is-wait'}>
            <span className="ntc-batches__dot">{b.state === 'Sent' ? <CheckCircle2 size={13} strokeWidth={2.2} /> : <Clock3 size={13} strokeWidth={2.2} />}</span>
            <b>Batch {b.n}</b>
            <span>{num(b.size)} contacts</span>
            <small>{formatDateTime(b.at)}</small>
            {b.note && <small>{b.note}</small>}
          </li>
        ))}
      </ol>
    </DetailSection>
  );
}

function ContentPreview({ c }) {
  const s = useNotify();
  const t = templateByKey(s, c.templateKey);
  const chans = (c.channels ?? []).filter((ch) => t?.variants?.[ch]);
  const [ch, setCh] = useState(chans[0] ?? 'EMAIL');
  const [device, setDevice] = useState('desktop');
  return (
    <DetailSection
      title="Content"
      actions={
        t && (
          <Link className="ntc-link" to={notifyPath.template(t.key)}>
            {t.name} v{t.version}
            <ExternalLink size={13} />
          </Link>
        )
      }
    >
      {!t ? (
        <p className="ntc-dim">Template not found</p>
      ) : (
        <div className="ntc-content">
          <div className="ntc-content__bar">
            <SegmentedControl size="sm" label="Channel" value={ch} onChange={setCh} options={chans.map((k) => ({ value: k, label: channelLabel(k), icon: CHANNELS[k].icon }))} />
            {ch === 'EMAIL' && (
              <SegmentedControl
                size="sm"
                label="Device"
                value={device}
                onChange={setDevice}
                options={[
                  { value: 'desktop', label: 'Desktop' },
                  { value: 'mobile', label: 'Mobile' },
                ]}
              />
            )}
          </div>
          <MessagePreview template={t} channel={ch} device={device} brand={s.brand} />
        </div>
      )}
    </DetailSection>
  );
}

function ReasonModal({ title, label, cta, danger, onClose, onConfirm }) {
  const [why, setWhy] = useState('');
  return (
    <Modal
      open
      size="sm"
      title={title}
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} block={false} disabled={!why.trim()} onClick={() => onConfirm(why.trim())}>
            {cta}
          </Button>
        </>
      }
    >
      <TextAreaField label={label} required rows={3} maxLength={250} value={why} onChange={(e) => setWhy(e.target.value)} />
    </Modal>
  );
}

export function NotifyCampaignPage() {
  const { id } = useParams();
  const s = useNotify();
  const navigate = useNavigate();
  const result = useResult();
  const [q, setQ] = useState('');
  const [ask, setAsk] = useState(null);
  const c = s.campaigns.find((x) => x.id === id);
  const needle = q.trim().toLowerCase();
  const list = s.campaigns.filter((x) => !needle || `${x.id} ${x.name}`.toLowerCase().includes(needle));

  if (!c) {
    return (
      <div className="ntc-page">
        <PageHeader backTo={notifyPath.campaigns} title="Campaign" />
        <Panel>
          <EmptyState icon={SearchX} title="Campaign not found" />
        </Panel>
      </div>
    );
  }

  const au = s.audiences.find((a) => a.id === c.audienceId);
  const kind = CAMPAIGN_KINDS[c.kind] ?? {};
  const pending = s.approvals.find((a) => a.kind === 'CAMPAIGN' && a.subjectId === c.id && a.status === 'PENDING');
  const checklist = launchChecklist(s, c);
  const st = c.stats;
  const est = au ? reach({ match: matcher(au.criteria), promotional: au.promotional, topic: au.topic }, s.contacts, c.channels) : null;
  const look = KIND_LOOK[c.kind] ?? KIND_LOOK.SERVICE;
  const KindIcon = look.icon;
  const by = (x) => (x ? `${x.by} · ${formatDate(x.at.slice(0, 10))}` : 'Waiting');

  const act = (res, ok) => result(res, ok);
  const actions = [];
  if (c.state === 'DRAFT') {
    actions.push(
      <Button key="test" block={false} variant="neutral" className="btn--sm" onClick={() => act(notifyActions.testSendCampaign(c.id), 'Sent to the seed list — check it as a customer would see it.')}>
        <Send size={14} />
        Test send to seed list
      </Button>,
      <Button key="submit" block={false} className="btn--sm" onClick={() => act(notifyActions.submitCampaign(c.id), 'Submitted — waiting for approval in Home › My Work.')}>
        <Rocket size={14} />
        Submit for approval
      </Button>
    );
  }
  if (c.state === 'APPROVED')
    actions.push(
      <Button key="sched" block={false} className="btn--sm" onClick={() => act(notifyActions.setCampaignState(c.id, 'SCHEDULED'), 'Scheduled.')}>
        <Clock3 size={14} />
        Schedule
      </Button>
    );
  if (c.state === 'SCHEDULED')
    actions.push(
      <Button key="launch" block={false} className="btn--sm" onClick={() => act(notifyActions.setCampaignState(c.id, 'RUNNING', 'Launched now'), 'Launched — the audience is snapshotted and the first batch is going out.')}>
        <Rocket size={14} />
        Launch now
      </Button>
    );
  if (c.state === 'RUNNING')
    actions.push(
      <Button key="pause" block={false} variant="neutral" className="btn--sm" onClick={() => setAsk('pause')}>
        <PauseCircle size={14} />
        Pause
      </Button>
    );
  if (c.state === 'PAUSED')
    actions.push(
      <Button key="resume" block={false} className="btn--sm" onClick={() => act(notifyActions.setCampaignState(c.id, 'RUNNING', 'Resumed'), 'Resumed.')}>
        <PlayCircle size={14} />
        Resume
      </Button>
    );
  if (['DRAFT', 'APPROVED', 'SCHEDULED', 'RUNNING', 'PAUSED'].includes(c.state))
    actions.push(
      <Button key="cancel" block={false} variant="neutral" className="btn--sm" onClick={() => setAsk('cancel')}>
        <Ban size={14} />
        Cancel
      </Button>
    );

  const tiles = st
    ? [
        { label: 'Targeted', value: num(c.snapshot?.targeted), icon: Users, tone: 'purple' },
        { label: 'Delivered', value: `${num(st.delivered)} · ${pct(st.delivered, st.sent)}`, icon: Send, tone: 'blue' },
        { label: 'Clicked', value: `${num(st.clicked)} · ${pct(st.clicked, st.delivered)}`, icon: Target, tone: 'amber' },
        { label: 'Converted', value: `${num(st.converted)} · ${pct(st.converted, st.sent)}`, icon: Flag, tone: 'green' },
      ]
    : [
        { label: 'Reachable now', value: est ? `${num(est.reachable)} of ${num(est.matched)}` : '—', icon: Users, tone: 'purple' },
        { label: 'Starts', value: whenText(c.schedule?.start), icon: Clock3, tone: 'blue' },
        { label: 'Budget estimate', value: money(c.budget.ccy, c.budget.estimate), icon: Wallet, tone: 'amber' },
        { label: 'Goal', value: c.goal?.event?.split(' (')[0] ?? '—', icon: Flag, tone: 'green' },
      ];

  const fields = [
    ['Objective', c.objective, { span: 2 }],
    ['Owner', c.owner],
    ['Source', c.source],
    ['Audience', au ? <Link className="ntc-link" to={`${notifyPath.audiences}?a=${au.id}`}>{au.name}</Link> : '—', { span: 2 }],
    ['Consent basis', kind.basis, { span: 2 }],
    ['Channels', <ChannelChips channels={c.channels} small={false} />],
    ['Second channel', c.secondChannel ? 'Allowed when the first cannot reach' : 'Not used'],
    ['Sending window', `${c.schedule.window}${c.schedule.businessDaysOnly ? ' · business days' : ''}`, { span: 2 }],
    ['Start', whenText(c.schedule.start)],
    ['End', whenText(c.schedule.end)],
    ['Batch · rate', `${num(c.schedule.batch)} · ${c.schedule.rate}`],
    ['Frequency cap', c.cap],
    ['Goal', c.goal.event, { span: 2 }],
    ['Attribution window', `${c.goal.days} days`],
    ['Budget', `${money(c.budget.ccy, c.budget.spent)} of ${money(c.budget.ccy, c.budget.cap)} cap · est. ${money(c.budget.ccy, c.budget.estimate)}`, { span: 2 }],
    ['Tracking', `Links ${c.tracking?.links ? 'tracked' : 'off'} · opens ${c.tracking?.opens ? 'tracked (disclosed)' : 'off'}`],
    ['Content approval', by(c.approvals?.content)],
    ['Audience approval', by(c.approvals?.audience)],
    ['Launch approval', by(c.approvals?.launch)],
    ['Created', `${c.createdBy} · ${formatDateTime(c.createdAt)}`],
  ];

  const history = [...(c.history ?? []), { at: c.createdAt, by: c.createdBy, note: 'Created' }];

  return (
    <div className="ntc-page country-page">
      <PageHeader backTo={notifyPath.campaigns} title="Campaign" actions={actions.length ? <div className="ntc-head-actions">{actions}</div> : null} />
      <div className="country-split">
        <aside className="country-mini" aria-label="Campaigns">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search campaigns…" className="picker__search" />
          </div>
          <ul className="country-mini__list ntc-rail">
            {list.map((x) => {
              const lk = KIND_LOOK[x.kind] ?? KIND_LOOK.SERVICE;
              const Icon = lk.icon;
              return (
                <li key={x.id}>
                  <button type="button" className={`ntc-rail__item${x.id === c.id ? ' is-current' : ''}${['CANCELLED', 'COMPLETED'].includes(x.state) ? ' is-muted' : ''}`} aria-current={x.id === c.id ? 'true' : undefined} onClick={() => navigate(notifyPath.campaign(x.id))}>
                    <span className={`ntc-rail__ico pastel-${lk.pastel}`}>
                      <Icon size={15} strokeWidth={1.9} />
                    </span>
                    <span className="ntc-rail__text">
                      <b>{x.name}</b>
                      <small>{CAMPAIGN_KINDS[x.kind]?.label}</small>
                      <span className="ntc-rail__meta">
                        <i className={`ntc-dot is-${CAMPAIGN_STATES[x.state]?.tone}`} />
                        {CAMPAIGN_STATES[x.state]?.label}
                        <span>{x.stats ? `${num(x.stats.sent)} sent` : <ChannelChips channels={x.channels} />}</span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">Nothing matches “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={c.id}>
          <RecordHero
            visual={<KindIcon size={26} strokeWidth={1.7} />}
            tag={c.id}
            title={c.name}
            subtitle={`${kind.label} · ${au?.name ?? 'No audience'} · ${c.owner}`}
            badge={<CampaignStatePill state={c.state} />}
          />
          {pending && (
            <div className="ntc-strip">
              <ListChecks size={15} />
              <span>
                Waiting for content, audience and launch approval in Home › My Work · asked by {pending.requestedBy}
              </span>
              <Link to={notifyPath.approval(pending.id)}>Open request</Link>
            </div>
          )}
          <Panel className="ntc-steps-panel">
            <Stepper state={c.state} />
          </Panel>
          <FactCards facts={tiles} />
          {['DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED'].includes(c.state) && (
            <DetailSection title="Launch checklist" actions={<span className="ntc-dim">{checklist.filter((x) => x.ok).length} of {checklist.length} done</span>}>
              <ul className="ntc-check">
                {checklist.map((x) => (
                  <li key={x.key} className={x.ok ? 'is-ok' : 'is-open'}>
                    {x.ok ? <CheckCircle2 size={15} strokeWidth={2} /> : <Circle size={15} strokeWidth={2} />}
                    {x.label}
                  </li>
                ))}
              </ul>
            </DetailSection>
          )}
          {st && <Measurement c={c} />}
          {c.variants?.length > 0 && <Variants c={c} />}
          {c.journey?.length > 0 && <Journey steps={c.journey} />}
          {c.batches?.length > 0 && <Batches batches={c.batches} />}
          <DetailSection title="Campaign" fields={fields} />
          <DetailSection
            title="Auto-pause"
            fields={[
              ['Bounce rate above', c.autoPause?.bounce],
              ['Complaint rate above', c.autoPause?.complaints],
              ['Unsubscribes above', c.autoPause?.unsubscribes],
              ['Provider errors above', c.autoPause?.errors],
              ['Budget cap', c.autoPause?.budget],
            ]}
          />
          <ContentPreview c={c} />
          <DetailSection title="History">
            <ol className="ntc-history">
              {history.map((h, i) => (
                <li key={i}>
                  <b>{h.note}</b>
                  <small>
                    {h.by} · {formatDateTime(h.at)}
                  </small>
                </li>
              ))}
            </ol>
          </DetailSection>
        </div>
      </div>
      {ask === 'pause' && <ReasonModal title="Pause campaign" label="Reason" cta="Pause" onClose={() => setAsk(null)} onConfirm={(why) => act(notifyActions.setCampaignState(c.id, 'PAUSED', why), 'Paused — nothing more is enqueued; queued messages are held.') && setAsk(null)} />}
      {ask === 'cancel' && <ReasonModal title="Cancel campaign" label="Reason" cta="Cancel Campaign" danger onClose={() => setAsk(null)} onConfirm={(why) => act(notifyActions.setCampaignState(c.id, 'CANCELLED', why), 'Cancelled.') && setAsk(null)} />}
    </div>
  );
}

/* ---------- new campaign ---------- */
const GOALS = ['Auction bid submitted (Deals › T-Bills)', 'CP subscription booked (Deals › Promissory Notes)', 'First deal booked (Deals)', 'Placement rolled over (Deals › Money Market)', 'Survey completed', 'Link clicked'];

export function NotifyNewCampaignPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const result = useResult();
  const { wide, toggle } = useWideLayout();
  const today = todayIso();
  const campaignTemplates = s.templates.filter((t) => CATEGORIES[t.category]?.campaign && t.state !== 'RETIRED');
  const [f, setF] = useState(() => ({
    name: 'Q1 FGN bond reopening',
    kind: 'PROMOTIONAL',
    objective: 'Bids from bank treasuries in the January FGN bond reopening',
    source: 'DMO bond issuance calendar, Q1 2027',
    audienceId: 'AU-01',
    templateKey: campaignTemplates[0]?.key ?? '',
    channels: ['EMAIL', 'WHATSAPP'],
    secondChannel: false,
    start: `${addDays(today, 7)}T09:00`,
    end: addDays(today, 14),
    window: '09:00 – 17:00 recipient time',
    businessDaysOnly: true,
    batch: '250',
    rate: '50 a minute',
    goal: GOALS[0],
    days: '14',
    estimate: '120000',
    cap: '150000',
    opens: false,
    ab: true,
    varA: 'Subject: "FGN bond reopening — bid through Meristem"',
    varB: 'Subject: "January bond auction: your bids by Tuesday"',
    share: '10',
  }));
  const [tried, setTried] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));

  const errors = {};
  for (const [k, label] of [['name', 'Name'], ['objective', 'Objective'], ['audienceId', 'Audience'], ['templateKey', 'Template'], ['start', 'Start'], ['end', 'End'], ['window', 'Sending window']]) if (!String(f[k]).trim()) errors[k] = `${label} is required.`;
  if (!f.channels.length) errors.channels = 'Choose at least one channel.';
  if (!(+f.batch > 0)) errors.batch = 'Enter a batch size.';
  if (!(+f.days > 0)) errors.days = 'Enter the days.';
  if (!(+f.estimate >= 0)) errors.estimate = 'Enter the estimate.';
  if (!(+f.cap > 0)) errors.cap = 'Enter the cap.';
  if (+f.estimate > +f.cap) errors.estimate = 'The estimate is above the cap.';
  if (f.start && f.end && f.end < f.start.slice(0, 10)) errors.end = 'The end must be after the start.';
  if (f.ab && (!f.varA.trim() || !f.varB.trim())) errors.var = 'Describe both variants.';
  const err = (k) => (tried ? errors[k] : undefined);

  const au = s.audiences.find((a) => a.id === f.audienceId);
  const est = au ? reach({ match: matcher(au.criteria), promotional: au.promotional, topic: au.topic }, s.contacts, f.channels.length ? f.channels : ['EMAIL']) : null;

  const onSubmit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.keys(errors).length) return;
    const spec = {
      name: f.name.trim(),
      kind: f.kind,
      objective: f.objective.trim(),
      source: f.source.trim(),
      audienceId: f.audienceId,
      templateKey: f.templateKey,
      channels: f.channels,
      secondChannel: f.secondChannel,
      schedule: { start: f.start, end: f.end, window: f.window, businessDaysOnly: f.businessDaysOnly, batch: +f.batch, rate: f.rate },
      cap: f.kind === 'SERVICE' || f.kind === 'INTERNAL' ? 'Not counted (service)' : `${s.settings.promoCap} promotional messages a week per contact`,
      goal: { event: f.goal, days: +f.days },
      budget: { estimate: +f.estimate, cap: +f.cap, spent: 0, ccy: 'NGN' },
      tracking: { links: true, opens: f.opens },
      variants: f.ab
        ? [
            { key: 'A', label: f.varA.trim(), share: +f.share || 10 },
            { key: 'B', label: f.varB.trim(), share: +f.share || 10 },
          ]
        : [],
    };
    const res = notifyActions.createCampaign(spec);
    if (result(res, `Campaign ${res?.id} saved as a draft.`)) navigate(notifyPath.campaign(res.id));
  };

  return (
    <div className="ntc-page">
      <PageHeader backTo={notifyPath.campaigns} title="New Campaign" actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={onSubmit}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={<FormButtons ready={Object.keys(errors).length === 0} submitLabel="Save Campaign" onCancel={() => navigate(notifyPath.campaigns)} />}
      >
        <FormSection row={1} col={1} title="Campaign" fold={false}>
          <TextField label="Name" required value={f.name} error={err('name')} onChange={(e) => set({ name: e.target.value })} />
          <SelectField label="Kind" required options={Object.entries(CAMPAIGN_KINDS).map(([value, k]) => ({ value, label: k.label }))} value={f.kind} onChange={(e) => set({ kind: e.target.value })} />
          <TextField label="Objective" required value={f.objective} error={err('objective')} onChange={(e) => set({ objective: e.target.value })} />
          <TextField label="Source reference" value={f.source} onChange={(e) => set({ source: e.target.value })} />
        </FormSection>
        <FormSection row={1} col={2} title="Audience and content" fold={false}>
          <SelectField label="Audience" required options={s.audiences.map((a) => ({ value: a.id, label: a.name }))} value={f.audienceId} error={err('audienceId')} onChange={(e) => set({ audienceId: e.target.value })} />
          <SelectField label="Template" required options={campaignTemplates.map((t) => ({ value: t.key, label: t.name }))} value={f.templateKey} error={err('templateKey')} onChange={(e) => set({ templateKey: e.target.value })} />
          <MultiSelectField label="Channels" required options={['EMAIL', 'SMS', 'WHATSAPP', 'INAPP'].map((k) => ({ value: k, label: channelLabel(k) }))} value={f.channels} error={err('channels')} onChange={(v) => set({ channels: v })} />
          <ToggleField label="Second channel when the first cannot reach" checked={f.secondChannel} onChange={(v) => set({ secondChannel: v })} />
        </FormSection>
        <FormSection row={2} col={1} title="Schedule" fold={false}>
          <TextField label="Start" type="datetime-local" required value={f.start} error={err('start')} onChange={(e) => set({ start: e.target.value })} />
          <TextField label="End" type="date" required value={f.end} error={err('end')} onChange={(e) => set({ end: e.target.value })} />
          <TextField label="Sending window" required value={f.window} error={err('window')} onChange={(e) => set({ window: e.target.value })} />
          <TextField label="Batch size" required inputMode="numeric" value={f.batch} error={err('batch')} onChange={(e) => set({ batch: e.target.value })} />
          <TextField label="Rate" value={f.rate} onChange={(e) => set({ rate: e.target.value })} />
          <ToggleField label="Business days only" checked={f.businessDaysOnly} onChange={(v) => set({ businessDaysOnly: v })} />
        </FormSection>
        <FormSection row={2} col={2} title="Goal and budget" fold={false}>
          <SelectField label="Goal" required options={GOALS} value={f.goal} onChange={(e) => set({ goal: e.target.value })} />
          <TextField label="Attribution window (days)" required inputMode="numeric" value={f.days} error={err('days')} onChange={(e) => set({ days: e.target.value })} />
          <TextField label="Budget estimate (NGN)" required inputMode="decimal" value={f.estimate} error={err('estimate')} onChange={(e) => set({ estimate: e.target.value })} />
          <TextField label="Budget cap (NGN)" required inputMode="decimal" value={f.cap} error={err('cap')} onChange={(e) => set({ cap: e.target.value })} />
          <ToggleField label="Track opens (disclosed in the privacy notice)" checked={f.opens} onChange={(v) => set({ opens: v })} />
        </FormSection>
        <FormSection row={3} col={1} title="Variants" fold={false}>
          <ToggleField label="Test two variants" checked={f.ab} onChange={(v) => set({ ab: v })} />
          {f.ab && (
            <>
              <TextField label="Test share per variant (%)" inputMode="numeric" value={f.share} onChange={(e) => set({ share: e.target.value })} />
              <TextField label="Variant A" required value={f.varA} error={err('var')} onChange={(e) => set({ varA: e.target.value })} />
              <TextField label="Variant B" required value={f.varB} error={err('var')} onChange={(e) => set({ varB: e.target.value })} />
            </>
          )}
        </FormSection>
        <FormSection row={3} col={2} title="Reach" fold={false}>
          <div className="form-section__full">
            {est ? (
              <div className="ntc-reach ntc-reach--form">
                <div className="ntc-reach__big">
                  <b>{num(est.reachable)}</b>
                  <span>reachable of {num(est.matched)} matched</span>
                </div>
                <div className="ntc-reach__chs">
                  {Object.entries(est.byChannel).map(([ch, n]) => (
                    <span key={ch} className={`ntc-reach__ch pastel-${CH_PASTEL[ch]}`}>
                      <ChannelChip channel={ch} small />
                      <b>{num(n)}</b>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="ntc-dim">Choose an audience</p>
            )}
          </div>
        </FormSection>
      </FormLayout>
    </div>
  );
}

/* ---------- Audiences & Consent ---------- */
const NOTICE_CH = ['EMAIL', 'SMS', 'WHATSAPP', 'INAPP'];
const MARKETING_CH = ['EMAIL', 'SMS', 'WHATSAPP'];

function CriteriaChips({ criteria = {}, contacts }) {
  if (criteria.ids) {
    return (
      <span className="ntc-crit">
        {criteria.ids.map((id) => (
          <span key={id} className="ntc-chip">
            {contacts.find((c) => c.id === id)?.name ?? id}
          </span>
        ))}
      </span>
    );
  }
  const group = (label, list, cls) =>
    list?.length ? (
      <span className={`ntc-crit__group ${cls}`}>
        <em>{label}</em>
        {list.map((t) => (
          <span key={t} className="ntc-chip">
            {t}
          </span>
        ))}
      </span>
    ) : null;
  return (
    <span className="ntc-crit">
      {group('All of', criteria.all, 'is-all')}
      {group('Any of', criteria.any, 'is-any')}
      {group('None of', criteria.none, 'is-none')}
    </span>
  );
}

function ReachCard({ a, contacts }) {
  const r = reach({ match: matcher(a.criteria), promotional: a.promotional, topic: a.topic }, contacts, MARKETING_CH);
  const reasons = Object.entries(r.reasons).sort((x, y) => y[1] - x[1]);
  return (
    <div className="ntc-reach">
      <div className="ntc-reach__big">
        <b>{num(r.reachable)}</b>
        <span>reachable of {num(r.matched)} matched</span>
      </div>
      <div className="ntc-reach__bars">
        {MARKETING_CH.map((ch) => (
          <div key={ch} className={`ntc-reach__bar pastel-${CH_PASTEL[ch]}`}>
            <ChannelChip channel={ch} />
            <span className="ntc-reach__track">
              <i style={{ width: `${r.matched ? (r.byChannel[ch] / r.matched) * 100 : 0}%` }} />
            </span>
            <b>{num(r.byChannel[ch])}</b>
          </div>
        ))}
      </div>
      {reasons.length > 0 && (
        <div className="ntc-excl ntc-excl--flat">
          <span className="ntc-excl__title">Excluded by channel</span>
          {reasons.map(([why, n]) => (
            <span key={why} className="ntc-chip">
              {why} <b>{n}</b>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function NewAudienceModal({ contacts, onClose, onSaved }) {
  const result = useResult();
  const tags = [...new Set(contacts.flatMap((c) => c.tags))].sort();
  const [f, setF] = useState({ name: 'Bond investors — banks', all: ['Bank'], any: ['Bonds', 'T-Bills'], none: ['Dormant'], topic: 'Auctions and market updates', promotional: true });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const preview = reach({ match: matcher({ all: f.all, any: f.any.length ? f.any : undefined, none: f.none }), promotional: f.promotional, topic: f.topic || null }, contacts, MARKETING_CH);
  const save = () => {
    const res = notifyActions.createAudience({ name: f.name.trim(), kind: 'Segment', criteria: { all: f.all, ...(f.any.length ? { any: f.any } : {}), none: f.none }, topic: f.topic || null, promotional: f.promotional });
    if (result(res, `Audience ${res?.id} created.`)) onSaved(res.id);
  };
  return (
    <Modal
      open
      size="md"
      title="New Audience"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Close
          </Button>
          <Button block={false} disabled={!f.name.trim()} onClick={save}>
            Create Audience
          </Button>
        </>
      }
    >
      <TextField label="Name" required value={f.name} onChange={(e) => set({ name: e.target.value })} />
      <MultiSelectField label="Has all of" options={tags} value={f.all} onChange={(v) => set({ all: v })} />
      <MultiSelectField label="Has any of" options={tags} value={f.any} onChange={(v) => set({ any: v })} />
      <MultiSelectField label="Has none of" options={tags} value={f.none} onChange={(v) => set({ none: v })} />
      <SelectField label="Topic" options={[{ value: '', label: 'None (service)' }, ...TOPICS.map((t) => ({ value: t, label: t }))]} value={f.topic} onChange={(e) => set({ topic: e.target.value })} />
      <ToggleField label="Promotional (marketing consent required)" checked={f.promotional} onChange={(v) => set({ promotional: v })} />
      <p className="ntc-modal-reach">
        <Users size={14} />
        <b>{preview.reachable}</b> reachable of {preview.matched} matched
      </p>
    </Modal>
  );
}

function AudiencesTab() {
  const s = useNotify();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const pick = params.get('a') ?? s.audiences[0]?.id;
  const a = s.audiences.find((x) => x.id === pick) ?? s.audiences[0];
  const needle = q.trim().toLowerCase();
  const list = s.audiences.filter((x) => !needle || `${x.id} ${x.name}`.toLowerCase().includes(needle));
  const select = (id) => setParams((p) => {
    const n = new URLSearchParams(p);
    n.set('a', id);
    n.set('tab', 'audiences');
    return n;
  });
  const usedBy = a ? s.campaigns.filter((c) => c.audienceId === a.id) : [];

  return (
    <div className="country-split">
      <aside className="country-mini" aria-label="Audiences">
        <div className="country-mini__search ntc-mini-head">
          <SearchField value={q} onChange={setQ} placeholder="Search audiences…" className="picker__search" />
          <Button block={false} className="btn--sm" onClick={() => setAdding(true)} title="New audience">
            <Plus size={14} />
          </Button>
        </div>
        <ul className="country-mini__list ntc-rail">
          {list.map((x) => (
            <li key={x.id}>
              <button type="button" className={`ntc-rail__item${x.id === a?.id ? ' is-current' : ''}`} onClick={() => select(x.id)}>
                <span className={`ntc-rail__ico pastel-${x.kind === 'Static list' ? 3 : x.promotional ? 0 : 1}`}>
                  {x.kind === 'Static list' ? <ListChecks size={15} strokeWidth={1.9} /> : <Users size={15} strokeWidth={1.9} />}
                </span>
                <span className="ntc-rail__text">
                  <b>{x.name}</b>
                  <small>
                    {x.kind} · {x.promotional ? 'Promotional' : 'Service'}
                  </small>
                  <span className="ntc-rail__meta">
                    <i className={`ntc-dot is-${x.approvedBy ? 'green' : 'amber'}`} />
                    {x.approvedBy ? 'Approved' : 'Not approved'}
                    <span>{s.contacts.filter(matcher(x.criteria)).length} matched</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      {a ? (
        <div className="country-main" key={a.id}>
          <RecordHero
            visual={a.kind === 'Static list' ? <ListChecks size={26} strokeWidth={1.7} /> : <Users size={26} strokeWidth={1.7} />}
            tag={a.id}
            title={a.name}
            subtitle={`${a.kind} · ${a.promotional ? 'Promotional — marketing consent required' : 'Service — notice consent'} · ${a.owner}`}
            badge={<StatusPill tone={a.approvedBy ? 'green' : 'amber'} label={a.approvedBy ? 'Approved' : 'Not approved'} />}
          />
          <DetailSection title="Reach estimate">
            <ReachCard a={a} contacts={s.contacts} />
          </DetailSection>
          <DetailSection
            title="Definition"
            fields={[
              ['Criteria', <CriteriaChips criteria={a.criteria} contacts={s.contacts} />, { wide: true }],
              ['Topic', a.topic ?? 'None'],
              ['Promotional', a.promotional ? 'Yes' : 'No'],
              ['Owner', a.owner],
              ['Approved by (data owner)', a.approvedBy ?? 'Waiting'],
              ...(a.snapshotAt ? [['Last snapshot', formatDateTime(a.snapshotAt)]] : []),
              ...(a.attestation ? [['Consent attestation', a.attestation, { span: 2 }]] : []),
              ['Policy exclusions', 'Recovery or litigation · sanctions or compliance hold · open complaint · dormant · do-not-contact', { wide: true }],
            ]}
          />
          <DetailSection title="Matched contacts" actions={<span className="ntc-dim">Re-checked for each contact at send time</span>}>
            <MatchedTable a={a} />
          </DetailSection>
          {usedBy.length > 0 && (
            <DetailSection title="Used by">
              <ul className="ntc-used">
                {usedBy.map((c) => (
                  <li key={c.id}>
                    <Link to={notifyPath.campaign(c.id)}>{c.name}</Link>
                    <CampaignStatePill state={c.state} />
                  </li>
                ))}
              </ul>
            </DetailSection>
          )}
        </div>
      ) : (
        <Panel>
          <EmptyState icon={Users} title="No audiences yet" />
        </Panel>
      )}
      {adding && <NewAudienceModal contacts={s.contacts} onClose={() => setAdding(false)} onSaved={(id) => (setAdding(false), select(id))} />}
    </div>
  );
}

function MatchedTable({ a }) {
  const s = useNotify();
  const rows = s.contacts.filter(matcher(a.criteria));
  const why = (c) => {
    if (c.policyHold) return c.policyHold;
    if (c.unsubscribedAll) return 'Unsubscribed';
    if (a.promotional && !MARKETING_CH.some((ch) => c.marketing?.[ch])) return 'No marketing consent';
    if (a.topic && !c.topics?.includes(a.topic)) return 'Topic not chosen';
    return null;
  };
  return (
    <DataTable
      compact
      pageSize={8}
      rows={rows}
      columns={[
        { key: 'name', header: 'Contact', render: (c) => <span className="ntc-two"><b>{c.name}</b><small>{c.org}</small></span> },
        { key: 'purpose', header: 'Purpose', render: (c) => c.purpose },
        { key: 'mk', header: 'Marketing opt-in', render: (c) => <span className="ntc-chs">{MARKETING_CH.map((ch) => <ChannelChip key={ch} channel={ch} small muted={!c.marketing?.[ch]} />)}</span> },
        { key: 'state', header: 'At send time', render: (c) => (why(c) ? <StatusPill tone="slate" label={why(c)} /> : <StatusPill tone="green" label="Eligible" />) },
      ]}
      empty={<EmptyState icon={SearchX} title="No contacts match" />}
    />
  );
}

function ConsentToggles({ c, marketing = false }) {
  const result = useResult();
  const chans = marketing ? MARKETING_CH : NOTICE_CH;
  const values = marketing ? c.marketing : c.consent;
  return (
    <span className="ntc-chs ntc-chs--row">
      {chans.map((ch) => {
        const on = Boolean(values?.[ch]);
        const blocked = !marketing && ch === 'WHATSAPP' && c.whatsapp === false;
        return (
          <button
            key={ch}
            type="button"
            className={`ntc-tg${on ? ' is-on' : ''}`}
            disabled={blocked}
            title={`${channelLabel(ch)} ${marketing ? 'marketing' : 'notices'}: ${on ? 'yes' : 'no'}${blocked ? ' (not on WhatsApp)' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              result(notifyActions.setConsent(c.id, ch, !on, marketing), `${c.name}: ${channelLabel(ch)} ${marketing ? 'marketing' : 'notices'} ${on ? 'off' : 'on'}.`);
            }}
          >
            <ChannelChip channel={ch} small muted={!on} />
          </button>
        );
      })}
    </span>
  );
}

function PreferenceCentre({ cid, onClose }) {
  const s = useNotify();
  const result = useResult();
  const c = s.contacts.find((x) => x.id === cid);
  const sup = c ? s.suppressions.filter((x) => x.contactId === c.id) : [];
  return (
    <Drawer open={Boolean(c)} onClose={onClose} className="ntc-pc-drawer" title={c ? c.name : ''} subtitle={c ? `${c.org} · ${c.purpose}` : ''}>
      {c && (
        <div className="ntc-pc">
          <section className="ntc-pc__card">
            <h3>Addresses</h3>
            <dl className="ntc-mini ntc-mini--2">
              <div>
                <dt>Email</dt>
                <dd>{c.email}</dd>
              </div>
              <div>
                <dt>Mobile</dt>
                <dd>{c.phone}</dd>
              </div>
              <div>
                <dt>WhatsApp</dt>
                <dd>{c.whatsapp === false ? 'Not on WhatsApp' : c.phone}</dd>
              </div>
              <div>
                <dt>Verified</dt>
                <dd>{c.verified ? 'Yes' : 'No'}</dd>
              </div>
            </dl>
            {sup.length > 0 && (
              <p className="ntc-pc__warn">
                <ShieldOff size={14} />
                Suppressed: {sup.map((x) => `${channelLabel(x.channel)} — ${x.reason}`).join(' · ')}
              </p>
            )}
            {c.policyHold && (
              <p className="ntc-pc__warn">
                <Ban size={14} />
                Policy hold: {c.policyHold}
              </p>
            )}
          </section>

          <section className="ntc-pc__card">
            <div className="ntc-pc__head">
              <h3>Notices</h3>
              <StatusPill tone="blue" label="Mandatory: transactional, regulatory, security" />
            </div>
            <div className="ntc-pc__toggles">
              {NOTICE_CH.map((ch) => (
                <ToggleField key={ch} label={channelLabel(ch)} checked={Boolean(c.consent[ch])} disabled={ch === 'WHATSAPP' && c.whatsapp === false} onChange={(v) => result(notifyActions.setConsent(c.id, ch, v, false))} />
              ))}
            </div>
          </section>

          <section className="ntc-pc__card ntc-pc__card--mk">
            <div className="ntc-pc__head">
              <h3>Marketing</h3>
              <StatusPill tone={c.unsubscribedAll ? 'red' : 'green'} label={c.unsubscribedAll ? 'Unsubscribed from all' : 'Opt-in per channel'} />
            </div>
            <div className="ntc-pc__toggles">
              {MARKETING_CH.map((ch) => (
                <ToggleField key={ch} label={channelLabel(ch)} checked={Boolean(c.marketing[ch])} onChange={(v) => result(notifyActions.setConsent(c.id, ch, v, true))} />
              ))}
            </div>
            <dl className="ntc-mini ntc-mini--1">
              <div>
                <dt>Consent source</dt>
                <dd>{c.marketingSource ?? '—'}</dd>
              </div>
            </dl>
            <h4>Topics</h4>
            <div className="ntc-pc__topics">
              {TOPICS.map((t) => (
                <Checkbox key={t} label={t} checked={c.topics.includes(t)} onChange={(e) => result(notifyActions.setTopics(c.id, e.target.checked ? [...c.topics, t] : c.topics.filter((x) => x !== t)))} />
              ))}
            </div>
            <Button block={false} variant="neutral" className="btn--sm ntc-unsub" disabled={c.unsubscribedAll} onClick={() => result(notifyActions.unsubscribeAll(c.id), `${c.name} unsubscribed from all promotional messages — notices still go.`)}>
              <Ban size={14} />
              Unsubscribe from all promotional messages
            </Button>
          </section>

          <section className="ntc-pc__card">
            <h3>Preferences</h3>
            <div className="ntc-pc__prefs">
              <SelectField label="Language" options={['English', 'French']} value={c.prefs.language} onChange={(e) => result(notifyActions.setPrefs(c.id, { language: e.target.value }))} />
              <SelectField label="Preferred channels" options={['Email first', 'WhatsApp first', 'SMS first', 'In-App first']} value={c.prefs.channels} onChange={(e) => result(notifyActions.setPrefs(c.id, { channels: e.target.value }))} />
              <SelectField label="Quiet hours" options={['21:00 – 07:00', '20:00 – 08:00', '22:00 – 06:00', 'None']} value={c.prefs.quiet} onChange={(e) => result(notifyActions.setPrefs(c.id, { quiet: e.target.value }))} />
              <ToggleField label="Morning digest instead of single messages" checked={Boolean(c.prefs.digest)} onChange={(v) => result(notifyActions.setPrefs(c.id, { digest: v }))} />
            </div>
          </section>
        </div>
      )}
    </Drawer>
  );
}

function ContactsTab() {
  const s = useNotify();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const needle = q.trim().toLowerCase();
  const rows = s.contacts.filter((c) => !needle || `${c.name} ${c.org} ${c.purpose} ${c.email}`.toLowerCase().includes(needle));
  return (
    <Panel title="Contacts and consent" count={rows.length}>
      <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search contact, counterparty or email…" />
      <DataTable
        compact
        pageSize={12}
        rows={rows}
        onRowClick={(c) => setOpen(c.id)}
        rowClass={(c) => (c.policyHold ? 'row-muted' : '')}
        columns={[
          { key: 'name', header: 'Contact', sortable: true, sortValue: (c) => c.name, render: (c) => <span className="ntc-two"><b>{c.name}</b><small>{c.purpose}</small></span> },
          { key: 'org', header: 'Counterparty', sortable: true, sortValue: (c) => c.org, render: (c) => c.org },
          { key: 'addr', header: 'Addresses', render: (c) => <span className="ntc-two"><span>{c.email}</span><small>{c.phone}</small></span> },
          { key: 'notices', header: 'Notices', render: (c) => <ConsentToggles c={c} /> },
          { key: 'mk', header: 'Marketing opt-in', render: (c) => <ConsentToggles c={c} marketing /> },
          { key: 'prefs', header: 'Preferences', render: (c) => <span className="ntc-two"><span>{c.prefs.language} · {c.prefs.channels}</span><small>Quiet {c.prefs.quiet}{c.prefs.digest ? ' · digest' : ''}</small></span> },
          { key: 'hold', header: 'Hold', render: (c) => (c.policyHold ? <span className="ntc-chip ntc-hold is-amber" title={c.policyHold}>{c.policyHold}</span> : c.unsubscribedAll ? <span className="ntc-chip ntc-hold is-red">Unsubscribed</span> : c.suppressed.length ? <span className="ntc-chip ntc-hold" title={`${c.suppressed.map(channelLabel).join(', ')} suppressed`}><ShieldOff size={12} />{c.suppressed.map(channelLabel).join(', ')}</span> : <span className="muted">—</span>) },
        ]}
        empty={<EmptyState icon={SearchX} title="No matching contacts" />}
      />
      <PreferenceCentre cid={open} onClose={() => setOpen(null)} />
    </Panel>
  );
}

function SuppressionTab() {
  const s = useNotify();
  const result = useResult();
  const [lift, setLift] = useState(null);
  const rows = s.suppressions.map((x) => ({ ...x, contact: s.contacts.find((c) => c.id === x.contactId) }));
  return (
    <Panel title="Suppression list" count={rows.length}>
      <DataTable
        compact
        pageSize={12}
        rows={rows}
        columns={[
          { key: 'address', header: 'Address', render: (x) => <span className="ntc-two"><b>{x.address}</b><small>{x.contact ? `${x.contact.name} · ${x.contact.org}` : x.contactId}</small></span> },
          { key: 'channel', header: 'Channel', render: (x) => <ChannelChip channel={x.channel} /> },
          { key: 'reason', header: 'Reason', wrap: true, render: (x) => x.reason },
          { key: 'at', header: 'Since', sortable: true, sortValue: (x) => x.at, render: (x) => formatDateTime(x.at) },
          { key: 'source', header: 'Source', render: (x) => x.source },
          {
            key: 'act',
            header: <span className="sr-only">Actions</span>,
            align: 'right',
            render: (x) => (
              <Button block={false} variant="neutral" className="btn--sm" onClick={() => setLift(x)}>
                Lift
              </Button>
            ),
          },
        ]}
        empty={<EmptyState icon={CheckCircle2} title="Nothing suppressed" />}
      />
      {lift && (
        <ReasonModal
          title={`Lift suppression — ${lift.address}`}
          label="Reason (for example, the contact was corrected on the counterparty record)"
          cta="Lift"
          onClose={() => setLift(null)}
          onConfirm={(why) => result(notifyActions.liftSuppression(lift.id, why), `${lift.address} can be sent to again.`) && setLift(null)}
        />
      )}
    </Panel>
  );
}

export function NotifyAudiencesPage() {
  const s = useNotify();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'audiences';
  const setTab = (t) => setParams((p) => {
    const n = new URLSearchParams(p);
    n.set('tab', t);
    return n;
  });
  const optedIn = useMemo(() => s.contacts.filter((c) => MARKETING_CH.some((ch) => c.marketing?.[ch])).length, [s.contacts]);
  return (
    <div className="ntc-page">
      <PageHeader title="Audiences & Consent" />
      <FactCards
        facts={[
          { label: 'Audiences', value: s.audiences.length, icon: Users, tone: 'purple' },
          { label: 'Contacts', value: s.contacts.length, icon: UserCheck, tone: 'blue' },
          { label: 'Marketing opt-in', value: `${optedIn} of ${s.contacts.length}`, icon: Megaphone, tone: 'green' },
          { label: 'Suppressed addresses', value: s.suppressions.length, icon: ShieldOff, tone: 'amber' },
        ]}
      />
      <Panel className="tabs-track ntc-tabs">
        <Tabs
          label="Audiences and consent"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'audiences', label: 'Audiences', icon: Users, count: s.audiences.length },
            { value: 'contacts', label: 'Contacts & consent', icon: UserCheck, count: s.contacts.length },
            { value: 'suppression', label: 'Suppression', icon: ShieldOff, count: s.suppressions.length },
          ]}
        />
      </Panel>
      {tab === 'audiences' && <AudiencesTab />}
      {tab === 'contacts' && <ContactsTab />}
      {tab === 'suppression' && <SuppressionTab />}
    </div>
  );
}
