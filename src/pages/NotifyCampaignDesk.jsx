import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Eye, Megaphone, Pencil, Plus, SearchX, Send, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Drawer from '../components/Drawer.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import TextField from '../components/TextField.jsx';
import SelectField from '../components/SelectField.jsx';
import MultiSelectField from '../components/MultiSelectField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import StatusPill from '../components/StatusPill.jsx';
import RichTextEditor from '../components/RichTextEditor.jsx';
import { MessagePreview } from '../components/NotifyShared.jsx';
import { Choice, FormFoot, LivePreview, StateTag, Two, fDay, fTime, rowMenu, sn, useResult } from '../components/NotifyFlowBits.jsx';
import { addDays } from '../data/notifications/engine.js';
import { isBlank } from '../data/notifications/richtext.js';
import { AUDIENCES2, CAMPAIGN_CONTACTS, OBJECTIVES, SEGMENTS, notifyActions, notifyPath, plain, reachOf, readiness, recipientsOf, upliftOf, useNotify } from '../data/notifications/store.js';
import './NotifyFlow.css';

/* Notifications › Campaigns (NOTIFICATIONS.md §8): email only, its own queue, approved by Compliance and the Head of Treasury. */

const TONE = { Scheduled: 'purple', Sending: 'purple' };
const CState = ({ c }) => (TONE[c.status] ? <StatusPill tone={TONE[c.status]} label={c.status} /> : <StateTag state={c.status} />);
const KindPill = ({ kind }) => <StatusPill tone={kind === 'Service' ? 'green' : 'purple'} label={kind} />;
const pct = (a, b) => (b ? `${Math.round((a / b) * 1000) / 10}%` : '—');
const whenText = (w) => (w ? `${fDay(w.slice(0, 10))}, ${fTime(w.slice(11, 16))}` : '—');

// the branded email as a contact gets it
export function CampaignEmail({ c, variant = 'A', device = 'desktop' }) {
  const s = useNotify();
  const subject = variant === 'B' && c.subjectB ? c.subjectB : c.subject;
  const body = `${c.body || ''}${c.button ? `<p><b>${c.button}</b></p>` : ''}`;
  return <MessagePreview channel="EMAIL" device={device} brand={{ ...s.brand, email: { ...s.brand.email, senderName: 'Meristem Markets', senderEmail: 'markets@news.meristem.com.ng', department: 'Meristem Markets' } }} data={{ 'counterparty.name': 'Ngozi Eze' }} template={{ name: c.kind, category: 'CAMPAIGN_PROMO', variants: { EMAIL: { subject, body } } }} />;
}
function PreviewDrawer({ c, onClose }) {
  const [v, setV] = useState('A');
  const [device, setDevice] = useState('desktop');
  return (
    <Drawer open onClose={onClose} title={c.name} subtitle="Preview" className="nfl-drawer nfl-drawer--wide">
      <div className="nfl-body">
        <div className="nfl-foot nfl-foot--start">
          {c.subjectB && <Choice label="Subject" value={v} onChange={setV} options={[{ value: 'A', label: 'A' }, { value: 'B', label: 'B' }]} />}
          <Choice label="Device" value={device} onChange={setDevice} options={[{ value: 'desktop', label: 'Desktop' }, { value: 'mobile', label: 'Mobile' }]} />
        </div>
        <div className="nfl-stage">
          <CampaignEmail c={c} variant={v} device={device} />
        </div>
      </div>
    </Drawer>
  );
}

const JOURNEY = ['Welcome', 'Wait 3 days', 'How to book online', 'Wait 7 days', 'Booked?', 'If not, a task for the dealer', 'Exit'];

/* ---------- list ---------- */
export function NotifyCampaignsPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(ALL);
  const [pv, setPv] = useState(null);
  const rows = useMemo(() => s.cmps.filter((c) => (status === ALL || c.status === status) && (!q.trim() || `${c.name} ${c.id} ${c.objective}`.toLowerCase().includes(q.trim().toLowerCase()))), [s.cmps, q, status]);
  const out = (k) => CAMPAIGN_CONTACTS.filter((c) => c.out === k).length;
  const cards = [
    ['Contacts', CAMPAIGN_CONTACTS.length],
    ['Reachable by email', CAMPAIGN_CONTACTS.filter((c) => !c.out).length],
    ['From uploaded lists', CAMPAIGN_CONTACTS.filter((c) => c.uploaded).length],
    ['Unsubscribed · on hold', `${out('Unsubscribed')} · ${out('On hold')}`],
  ];
  const res = (f) => (c) => (c.results ? f(c) : <span className="muted">—</span>);
  const columns = [
    sn,
    { key: 'name', header: 'Campaign', wrap: true, render: (c) => <Two main={c.name} sub={`${c.id} · ${c.objective} · Email`} /> },
    { key: 'kind', header: 'Kind', render: (c) => <KindPill kind={c.kind} /> },
    { key: 'status', header: 'Status', render: (c) => <CState c={c} /> },
    { key: 'sent', header: 'Sent', align: 'right', render: res((c) => c.results.sent) },
    { key: 'o', header: 'Opened', align: 'right', render: res((c) => pct(c.results.opened, c.results.sent)) },
    { key: 'c', header: 'Clicked', align: 'right', render: res((c) => pct(c.results.clicked, c.results.sent)) },
    { key: 'v', header: 'Converted', align: 'right', render: res((c) => pct(c.results.converted, c.results.sent)) },
    { key: 'u', header: 'Uplift vs Control', render: res((c) => { const u = upliftOf(c); return u ? `${u.rate}% vs ${u.control}%` : '—'; }) },
    rowMenu((c) => c.name, (c) => [
      { label: 'View', icon: Eye, onClick: () => navigate(notifyPath.campaign(c.id)) },
      { label: 'Preview', icon: Megaphone, onClick: () => setPv(c) },
      ['Draft', 'Declined'].includes(c.status) && { label: 'Edit', icon: Pencil, onClick: () => navigate(notifyPath.editCampaign(c.id)) },
    ]),
  ];
  return (
    <div className="nfl-page">
      <PageHeader
        title="Campaigns"
        actions={
          <Button block={false} onClick={() => navigate(notifyPath.newCampaign)}>
            <Plus size={16} />
            New Campaign
          </Button>
        }
      />
      <div className="nfl-rules">
        <p>
          <b>A campaign never delays a notice.</b> It has its own queue, a limit per hour and its own sender, Meristem Markets.
        </p>
        <p>
          <b>A campaign never borrows a notice’s authority.</b> Email only, an unsubscribe link in every message, and no promotion may call itself an advice, reminder or notice.
        </p>
      </div>
      <div className="nfl-cards nfl-cards--4">
        {cards.map(([label, v]) => (
          <div key={label} className="nfl-card">
            <span className="nfl-card__sub">{label}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <Panel>
        <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search campaign, reference or objective" filters={[{ key: 's', label: 'Status', value: status, options: ['Draft', 'Waiting for approval', 'Scheduled', 'Sent', 'Declined'], onChange: setStatus }]} />
        <DataTable pageSize={10} rows={rows} columns={columns} onRowClick={(c) => navigate(notifyPath.campaign(c.id))} empty={<EmptyState icon={SearchX} title="No campaigns match" />} />
      </Panel>
      <Panel title="Example Journey">
        <ol className="nfl-journey">
          {JOURNEY.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      </Panel>
      {pv && <PreviewDrawer c={pv} onClose={() => setPv(null)} />}
    </div>
  );
}

/* ---------- new / edit ---------- */
export function NotifyCampaignFormPage() {
  const s = useNotify();
  const { id } = useParams();
  const old = id ? s.cmps.find((c) => c.id === id) : null;
  if (id && (!old || !['Draft', 'Declined'].includes(old.status))) {
    return (
      <div className="nfl-page">
        <PageHeader backTo={notifyPath.campaigns} title="Campaign" />
        <Panel>
          <EmptyState icon={SearchX} title={old ? 'Only a draft or declined campaign can be changed' : 'Campaign not found'} />
        </Panel>
      </div>
    );
  }
  return <CampaignForm key={id ?? 'new'} s={s} old={old} />;
}
function CampaignForm({ s, old }) {
  const navigate = useNavigate();
  const result = useResult();
  const [f, setF] = useState(
    () =>
      old ?? {
        name: 'Placement offer for cement and food manufacturers',
        kind: 'Promotional',
        objective: 'Deals booked',
        audience: 'Money market counterparties',
        segments: { segment: [], sector: ['Manufacturing', 'Consumer goods'], branch: [], product: [] },
        usesUploadedList: false,
        attested: false,
        subject: 'Put your idle naira to work this quarter',
        subjectB: 'Better rates on 90-day placements',
        testPct: 20,
        body: '<p>Dear client,</p><p>We have improved our rates on 90-day placements from NGN 100 million. Your dealer can book one for you the same day.</p>',
        button: 'Talk to your dealer',
        when: `${addDays(s.today, 4)}T09:00`,
        perHour: 150,
        batch: 50,
        controlPct: 5,
      }
  );
  const [tried, setTried] = useState(false);
  const [v, setV] = useState('A');
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const r = reachOf(f);
  const notice = f.kind === 'Promotional' && /\b(advice|reminder|notice)\b/i.test(`${f.name} ${f.subject} ${f.subjectB}`);
  const errors = {
    name: f.name.trim() ? null : 'Enter the campaign name.',
    subject: !f.subject.trim() ? 'Enter the subject.' : notice ? 'A promotion may not call itself an advice, reminder or notice.' : null,
    body: isBlank(f.body) ? 'Write the message.' : null,
  };
  const err = (k) => (tried ? errors[k] : undefined);
  const back = old ? notifyPath.campaign(old.id) : notifyPath.campaigns;
  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    const res = notifyActions.saveCampaignDraft(f);
    if (result(res, 'Draft saved')) navigate(notifyPath.campaign(res.id));
  };
  const opt = (list) => list.map((x) => ({ value: String(x.value ?? x), label: String(x.label ?? x) }));
  return (
    <div className="nfl-page">
      <PageHeader backTo={back} title={old ? 'Edit Campaign' : 'New Campaign'} />
      <div className="ntt-split">
        <form className="ntt-split__main" onSubmit={submit} noValidate>
          <DetailSection title="1. Campaign">
            <div className="ntt-grid">
              <TextField label="Name" required value={f.name} error={err('name')} onChange={(e) => set({ name: e.target.value })} />
              <SelectField label="Objective" options={OBJECTIVES} value={f.objective} onChange={(e) => set({ objective: e.target.value })} />
              <Choice label="Kind" value={f.kind} onChange={(kind) => set({ kind })} options={['Promotional', 'Service'].map((x) => ({ value: x, label: x }))} />
            </div>
          </DetailSection>
          <DetailSection title="2. Audience">
            <div className="ntt-grid">
              <SelectField label="Audience" options={AUDIENCES2} value={f.audience} onChange={(e) => set({ audience: e.target.value })} />
              <TextField label="Channel" readOnly value="Email" />
              {Object.entries(SEGMENTS).map(([k, x]) => (
                <MultiSelectField key={k} label={x.label} placeholder="Any" options={x.options} value={f.segments?.[k] ?? []} onChange={(list) => set({ segments: { ...f.segments, [k]: list } })} />
              ))}
              <div className="nfl-full nfl-stack">
                <Checkbox label="Include an uploaded list" checked={f.usesUploadedList} onChange={(e) => set({ usesUploadedList: e.target.checked, attested: false })} />
                {f.usesUploadedList && <Checkbox label="I confirm these contacts agreed to hear from Meristem about treasury products" checked={f.attested} onChange={(e) => set({ attested: e.target.checked })} />}
              </div>
            </div>
          </DetailSection>
          <DetailSection title="3. Message">
            <div className="ntt-grid">
              <div className="nfl-full">
                <TextField label="Subject" required value={f.subject} error={err('subject')} onChange={(e) => set({ subject: e.target.value })} />
              </div>
              <TextField label="Subject B (A/B Test)" value={f.subjectB} onChange={(e) => set({ subjectB: e.target.value })} />
              <SelectField label="Test Share" disabled={!f.subjectB} options={opt([20, 30, 50].map((n) => ({ value: n, label: `${n}%` })))} value={String(f.testPct)} onChange={(e) => set({ testPct: Number(e.target.value) })} />
              <div className="nfl-full">
                <RichTextEditor id="nfl-cmp" label="Message" required value={f.body} error={err('body')} minRows={7} footer={<span>{`${plain(f.body).length} characters`}</span>} onChange={(body) => setF((x) => ({ ...x, body }))} />
              </div>
              <TextField label="Button" value={f.button} onChange={(e) => set({ button: e.target.value })} />
              <p className="nfl-full nfl-unsub">Unsubscribe · This line cannot be removed.</p>
            </div>
          </DetailSection>
          <DetailSection title="4. Sending">
            <div className="ntt-grid">
              <TextField label="Send On" type="datetime-local" value={f.when} onChange={(e) => set({ when: e.target.value })} />
              <SelectField label="Per Hour" options={opt([50, 150, 300])} value={String(f.perHour)} onChange={(e) => set({ perHour: Number(e.target.value) })} />
              <SelectField label="Batches Of" options={opt([25, 50, 100])} value={String(f.batch)} onChange={(e) => set({ batch: Number(e.target.value) })} />
              <SelectField label="Control Group" options={opt([{ value: 0, label: 'None' }, { value: 5, label: '5%' }, { value: 10, label: '10%' }])} value={String(f.controlPct)} onChange={(e) => set({ controlPct: Number(e.target.value) })} />
            </div>
          </DetailSection>
          <FormFoot back={back} submitLabel="Save Draft" />
        </form>
        <div className="nfl-aside">
          <LivePreview
            tabs={f.subjectB ? [{ value: 'A', label: 'Subject A' }, { value: 'B', label: 'Subject B' }] : null}
            active={v}
            setActive={setV}
            foot={
              <dl className="nfl-sum">
                <div><dt>Reaches</dt><dd>{`${r.sent} contacts`}</dd></div>
                <div><dt>Kept back</dt><dd>{r.control ? `${r.control} (control)` : 'None'}</dd></div>
                <div><dt>A/B</dt><dd>{f.subjectB ? `${f.testPct}% test` : 'No'}</dd></div>
                <div><dt>Takes</dt><dd>{`about ${r.hours} ${r.hours === 1 ? 'hour' : 'hours'}`}</dd></div>
              </dl>
            }
          >
            <CampaignEmail c={f} variant={v} />
          </LivePreview>
        </div>
      </div>
    </div>
  );
}

/* ---------- one campaign ---------- */
export function NotifyCampaignPage() {
  const s = useNotify();
  const { id } = useParams();
  const navigate = useNavigate();
  const result = useResult();
  const [pv, setPv] = useState(false);
  const [q, setQ] = useState('');
  const [state, setState] = useState(ALL);
  const c = s.cmps.find((x) => x.id === id);
  const people = useMemo(() => (c ? recipientsOf(c) : []), [c]);
  const rows = useMemo(() => people.filter((p) => (state === ALL || p.state === state) && (!q.trim() || `${p.name} ${p.email}`.toLowerCase().includes(q.trim().toLowerCase()))), [people, q, state]);
  if (!c) {
    return (
      <div className="nfl-page">
        <PageHeader backTo={notifyPath.campaigns} title="Campaign" />
        <Panel>
          <EmptyState icon={SearchX} title="Campaign not found" />
        </Panel>
      </div>
    );
  }
  const draft = ['Draft', 'Declined'].includes(c.status);
  const ready = readiness(c);
  const ok = ready.every((r) => r.ok);
  const r = reachOf(c);
  const u = upliftOf(c);
  const R = c.results;
  const approval = s.approvals.find((a) => a.kind === 'CAMPAIGN' && a.subjectId === c.id && a.status === 'PENDING');
  const act = (kind, text) => result(notifyActions.campaign(c.id, kind), text);
  return (
    <div className="nfl-page">
      <PageHeader
        backTo={notifyPath.campaigns}
        title="Campaign"
        actions={
          <div className="nfl-foot">
            <Button block={false} variant="neutral" className="btn--sm" onClick={() => setPv(true)}>
              <Eye size={14} />
              Preview
            </Button>
            {draft && (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => navigate(notifyPath.editCampaign(c.id))}>
                  <Pencil size={14} />
                  Edit
                </Button>
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => act('test', 'Test sent to the seed list of 3')}>
                  <Send size={14} />
                  Send a Test
                </Button>
                <Button block={false} className="btn--sm" disabled={!ok} title={ok ? undefined : 'Finish the readiness list first'} onClick={() => act('submit', 'Submitted. The approval is in Home › My Work.')}>
                  Submit for Approval
                </Button>
              </>
            )}
            {c.status === 'Scheduled' && (
              <Button block={false} className="btn--sm" onClick={() => act('send', 'Sent')}>
                Send Now (Demo)
              </Button>
            )}
          </div>
        }
      />
      <RecordHero
        visual={<Megaphone size={26} strokeWidth={1.7} />}
        tag={c.id}
        title={c.name}
        subtitle={`${c.objective} · Email`}
        badge={
          <span className="nfl-tags">
            <KindPill kind={c.kind} />
            <CState c={c} />
          </span>
        }
      />
      {R && (
        <div className="nfl-cards">
          {[
            ['Sent', R.sent],
            ['Opened', `${R.opened}`, pct(R.opened, R.sent)],
            ['Clicked', `${R.clicked}`, pct(R.clicked, R.sent)],
            ['Converted', `${R.converted}`, pct(R.converted, R.sent)],
            ['Uplift vs control', u ? `+${Math.round((u.rate - u.control) * 10) / 10} pts` : '—', u ? `${u.rate}% vs ${u.control}%` : null],
          ].map(([label, v, sub]) => (
            <div key={label} className="nfl-card">
              <span className="nfl-card__sub">{label}</span>
              <b>
                {v} {sub && <small>{sub}</small>}
              </b>
            </div>
          ))}
        </div>
      )}
      <div className="nfl-cols nfl-cols--2">
        <Panel title="Readiness">
          <ul className="nfl-ready">
            {ready.map((x) => (
              <li key={x.key} className={x.ok ? 'is-ok' : undefined}>
                {x.ok ? <Check size={15} /> : <X size={15} />}
                {x.label}
              </li>
            ))}
          </ul>
        </Panel>
        <DetailSection
          columns={2}
          title="Approvals"
          fields={[
            ['Compliance (content)', c.approvals?.compliance ?? (approval ? 'Waiting' : 'Not yet')],
            ['Head of Treasury (audience)', c.approvals?.head ?? (approval ? 'Waiting' : 'Not yet')],
          ]}
        />
      </div>
      <DetailSection
        title="Message"
        fields={[
          ['Subject', c.subject, { span: 2 }],
          ['Subject B', c.subjectB || '—', { span: 2 }],
          ['Test share', c.subjectB ? `${c.testPct}%` : '—'],
          ['Button', c.button || '—'],
          ['Message', plain(c.body), { wide: true }],
        ]}
      />
      <DetailSection
        title="Audience and Reach"
        fields={[
          ['Audience', c.audience],
          ...Object.entries(SEGMENTS).map(([k, x]) => [x.label, c.segments?.[k]?.length ? c.segments[k].join(', ') : 'Any']),
          ['Uploaded list', c.usesUploadedList ? (c.attested ? 'Included, attested' : 'Included, not attested') : 'Not used'],
          ['Reaches', `${r.sent} contacts`],
          ['Kept back', r.control ? `${r.control} (control)` : 'None'],
        ]}
      />
      <DetailSection title="Sending" fields={[['Send on', whenText(c.when)], ['Per hour', c.perHour], ['Batches of', c.batch], ['Control group', c.controlPct ? `${c.controlPct}%` : 'None']]} />
      <Panel title="Recipients" count={people.length}>
        <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search name or email" filters={[{ key: 's', label: 'State', value: state, options: c.status === 'Sent' ? ['Converted', 'Clicked', 'Opened', 'Delivered', 'Unsubscribed', 'Bounced'] : ['Scheduled'], onChange: setState }]} />
        <DataTable
          pageSize={10}
          rows={rows}
          empty={<EmptyState icon={SearchX} title="No recipients match" />}
          columns={[
            sn,
            { key: 'name', header: 'Name', sortable: true, render: (p) => <Two main={p.name} sub={p.email} /> },
            { key: 'segment', header: 'Segment' },
            { key: 'sector', header: 'Sector' },
            { key: 'state', header: 'State', render: (p) => <StatusPill tone={{ Converted: 'green', Clicked: 'blue', Opened: 'purple', Delivered: 'green', Bounced: 'red', Scheduled: 'amber' }[p.state] ?? 'slate'} label={p.state} /> },
            rowMenu((p) => p.name, () => [{ label: 'View the email', icon: Eye, onClick: () => setPv(true) }]),
          ]}
        />
      </Panel>
      {pv && <PreviewDrawer c={c} onClose={() => setPv(false)} />}
    </div>
  );
}
