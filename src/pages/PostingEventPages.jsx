import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Boxes, Check, Eye, History, MoreVertical, Package, Pencil, Plus, SearchX, Workflow, X, Zap } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import Callout from '../components/Callout.jsx';
import DataTable from '../components/DataTable.jsx';
import KvTable, { KvChips, KvCode } from '../components/KvTable.jsx';
import FactCards from '../components/FactCard.jsx';
import RecordHero from '../components/RecordHero.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FormLayout from '../components/FormLayout.jsx';
import FormSection from '../components/FormSection.jsx';
import Menu from '../components/Menu.jsx';
import SelectField from '../components/SelectField.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import TextField from '../components/TextField.jsx';
import Modal from '../components/Modal.jsx';
import MultiSelectField from '../components/MultiSelectField.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import { EVENT_ATTRS, validateEvent } from '../data/posting/engine.js';
import { eventActions, rulesOf, usedBy, usePosting, usePostingUser } from '../data/posting/store.js';
import { EVENT_STATUSES, MODULES, POSTING_BASE, PRODUCTS, fmtDate, fmtNum, fmtWhen, keyFrom, servicesFor, servicesOf, triggersOf } from '../data/posting/reference.js';
import { Mono, Num, PstStatus, RecordSplit, ReviewPanel, Two, activityOf, useSentForApproval } from './PostingBits.jsx';
import './BpLibrary.css';
import './Products.css';
import './PostingEvents.css';

/* Posting › Events (spec §7): list, New (a pop-up, 16 Dec 2026), view (list left, event right) with Edit in place.
   An event is defined by its product, the services that raise it, a name, its key (made from the name), the module that
   raises it, a reference (generated) and a description. The accounting attributes behind it (type, category, property,
   retroactivity, prompt, trigger steps) and its one named amount are filled in by Egora, not asked for. */

const LIST = `${POSTING_BASE}/events`;
const eventPath = (key) => `${LIST}/${encodeURIComponent(key)}`;
const DESCRIPTION =
  'An event is something that happens in Egora and needs accounting entries, such as a placement paid out or a day’s interest accrued. Each event carries named amounts. A posting rule is always written for one event and can only use the amounts that event carries.';

// a sample value typed with thousands separators, kept as a plain number string
const digits = (s) => String(s ?? '').replace(/[^\d.]/g, '');
const grouped = (s) => {
  const [i, d] = digits(s).split('.');
  return `${(i ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${d !== undefined ? `.${d}` : ''}`;
};
const formOf = (e) => ({ key: e.key, label: e.label, module: e.module, product: e.product, ...Object.fromEntries(EVENT_ATTRS.map((k) => [k, k === 'triggers' ? [...(e[k] ?? [])] : k === 'services' ? [...servicesOf(e)] : e[k] ?? (k === 'fee' ? false : '')])), amounts: e.amounts.map((a) => ({ name: a.name, label: a.label, sample: String(a.sample) })), ref: e.ref });
// a new event opens filled with a sample, ready to submit; what Egora fills in itself sits behind it
const sampleEvent = () => ({
  label: 'Bond repaid at maturity',
  module: 'Deals',
  product: 'Bonds',
  services: ['Maturity', 'Redemption'],
  description: 'Principal and the final coupon received when a bond matures.',
  eventType: 'Nominal',
  category: 'REALIZED',
  property: 'PAYMENT',
  retroactivity: 'None',
  bookingMethod: 'N/A',
  prompt: 'Real time',
  fee: false,
  triggers: [],
  amounts: [{ name: 'amount', label: 'Amount', sample: '1000000' }],
  ref: '',
});
// the reference a new event gets when it is created
const nextRef = (events) => `EVT/${new Date().getFullYear()}/${String(events.length + 1).padStart(4, '0')}`;

/* ---------- the fields: Product · Services · Event name · Event key · Module · Reference · Description ---------- */
function EventFields({ v, set, errors, editing }) {
  const services = servicesFor(v.product);
  return (
    <>
      <SelectField label="Product" required value={v.product} options={PRODUCTS} disabled={editing} onChange={(e) => set({ ...v, product: e.target.value, services: (v.services ?? []).filter((x) => servicesFor(e.target.value).includes(x)) })} error={errors.product} info="The treasury product whose deals raise this event. It also starts the event key." />
      <MultiSelectField label="Services" required options={services} value={v.services ?? []} onChange={(next) => set({ ...v, services: next })} error={errors.services} info="The services on a deal that raise this event, such as Amend, Liquidate or Maturity. Each time one of them happens to a deal of this product, the event is posted." />
      <TextField label="Event name" required value={v.label} onChange={(e) => set({ ...v, label: e.target.value })} error={errors.label} placeholder="e.g. Bond repaid at maturity" />
      <TextField label="Event key" disabled value={v.key} placeholder="Made from the event name" error={errors.key} info="Made from the product and the event name, and fixed once the event is saved. Posting rules and journals refer to the event by this key." />
      <SelectField label="Module" required value={v.module} options={MODULES} onChange={(e) => set({ ...v, module: e.target.value })} error={errors.module} info="The part of Egora that raises the event, such as Deals or EOD Operations." />
      <TextField label="Reference" disabled value={v.ref || ''} placeholder="Generated when the event is created" />
      <div className="form-section__full">
        <TextField label="Description" maxLength={255} value={v.description} onChange={(e) => set({ ...v, description: e.target.value })} placeholder="e.g. Principal and the final coupon received when a bond matures" />
      </div>
    </>
  );
}

// Edit in place on the event's view
function EventForm({ v, set, errors, editing }) {
  return (
    <FormSection title="Event" fold={false}>
      <EventFields v={v} set={set} errors={errors} editing={editing} />
    </FormSection>
  );
}

/* ---------- New: a pop-up over the list ---------- */
function NewEventModal({ onClose }) {
  const user = usePostingUser();
  const sent = useSentForApproval();
  const s = usePosting();
  const [raw, setV] = useState(sampleEvent);
  const taken = s.events.map((x) => x.key);
  // the key is made from the product and the event name, never typed; the trigger steps follow the services
  const v = { ...raw, key: keyFrom(raw.product, raw.label, taken), triggers: triggersOf(raw.services) };
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const set = (next) => {
    setV(next);
    if (tried) setErrors(eventErrors({ ...next, key: keyFrom(next.product, next.label, taken), triggers: triggersOf(next.services) }, s, false));
  };
  const save = () => {
    setTried(true);
    const r = eventActions.create({ ...v, ref: nextRef(s.events) }, user);
    if (r.errors) return setErrors(r.errors);
    onClose();
    sent(`Event ${r.key} was sent for approval. Until it is approved, no posting rule can use it.`, eventPath(r.key));
  };
  const shown = tried ? errors : {};
  return (
    <Modal
      open
      size="lg"
      icon={Zap}
      title="New event"
      onClose={onClose}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onClose}>
            Cancel
          </Button>
          <Button block={false} onClick={save}>
            Submit for approval
          </Button>
        </>
      }
    >
      <div className="pst-ev-modal">
        <EventFields v={v} set={set} errors={shown} />
      </div>
    </Modal>
  );
}

/* ---------- list ---------- */
export function PostingEventsPage({ creating = false }) {
  const navigate = useNavigate();
  const [adding, setAdding] = useState(creating);
  const s = usePosting();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(ALL);
  const [module, setModule] = useState(ALL);
  const [product, setProduct] = useState(ALL);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return s.events.filter(
      (e) =>
        (status === ALL || e.status === status) &&
        (module === ALL || e.module === module) &&
        (product === ALL || e.product === product) &&
        (!t || [e.key, e.label, e.module, e.product, ...servicesOf(e)].some((x) => x.toLowerCase().includes(t)))
    );
  }, [s.events, q, status, module, product]);

  const pending = (e) => e.status === 'Pending approval' || Boolean(e.pend);
  const columns = [
    { key: 'label', header: 'Event', sortable: true, render: (e) => <Two top={e.label} sub={e.key} /> },
    { key: 'product', header: 'Product', sortable: true },
    { key: 'services', header: 'Services', wrap: true, render: (e) => servicesOf(e).join(', ') || '—' },
    { key: 'module', header: 'Module', sortable: true },
    {
      key: 'used',
      header: 'Used by',
      sortable: true,
      sortValue: (e) => usedBy(e.key, s),
      render: (e) => {
        const n = usedBy(e.key, s);
        return n ? `${n} rule${n === 1 ? '' : 's'}` : <span className="pst-tag pst-tag--muted">No rule</span>;
      },
    },
    { key: 'status', header: 'Status', sortable: true, render: (e) => <PstStatus status={e.pend ? 'Pending approval' : e.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (e) => (
        <span onClick={(x) => x.stopPropagation()}>
          <Menu
            label={`Actions for ${e.key}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View', icon: Eye, onClick: () => navigate(eventPath(e.key)) },
              { label: 'Edit', icon: Pencil, disabled: pending(e), disabledReason: 'A change is waiting for approval', onClick: () => navigate(`${eventPath(e.key)}?edit=1`) },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="pst-page">
      <PageHeader title="Events" />
      <Panel title="All events" help={DESCRIPTION}>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search event, key or service…"
          filters={[
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: EVENT_STATUSES, onChange: setStatus },
            { key: 'module', label: 'Module', allLabel: 'All', value: module, options: MODULES, onChange: setModule },
            { key: 'product', label: 'Product', allLabel: 'All', value: product, options: PRODUCTS, onChange: setProduct },
          ]}
          actions={
            <Button block={false} className="btn--sm" onClick={() => setAdding(true)}>
              <Plus size={15} /> New event
            </Button>
          }
        />
        <DataTable
          columns={columns}
          rows={rows}
          rowKey="key"
          pageSize={20}
          compact
          onRowClick={(e) => navigate(eventPath(e.key))}
          empty={s.events.length ? <EmptyState icon={SearchX} title="No matching events" description="Try a different search or clear the filters." /> : <EmptyState icon={Zap} title="No events yet" />}
        />
      </Panel>
      {adding && <NewEventModal onClose={() => (setAdding(false), creating && navigate(LIST, { replace: true }))} />}
    </div>
  );
}

/* ---------- New: /posting/events/new opens the list with the pop-up ---------- */
export function PostingEventNewPage() {
  return <PostingEventsPage creating />;
}
// the checks shown while the user corrects a failed save
const eventErrors = (v, s, editing) => validateEvent(v, { events: s.events, rules: s.rules, editing });

/* ---------- view (full page), Edit in place ---------- */
function changesOf(e) {
  const p = e.pend;
  const out = [];
  [
    ['Event name', e.label, p.label],
    ['Product', e.product, p.product],
    ['Services', servicesOf(e).join(', '), servicesOf(p).join(', ')],
    ['Module', e.module, p.module],
    ['Description', e.description || '—', p.description || '—'],
  ].forEach(([field, from, to]) => from !== to && out.push({ field, from, to }));
  return out;
}

export function PostingEventViewPage() {
  const { key } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const sent = useSentForApproval();
  const user = usePostingUser();
  const s = usePosting();
  const { wide } = useWideLayout();
  const e = s.events.find((x) => x.key === key);
  const pending = e && (e.status === 'Pending approval' || Boolean(e.pend));
  const editing = Boolean(e) && !pending && params.get('edit') === '1';
  const [v, setV] = useState(null);
  const [errors, setErrors] = useState({});
  const form = editing ? v ?? formOf(e) : null;

  if (!e)
    return (
      <div className="pst-page">
        <PageHeader backTo={LIST} title="Event" />
        <Panel>
          <EmptyState icon={SearchX} title="Event not found" description="Go back to Events to pick another." />
        </Panel>
      </div>
    );

  const stopEditing = () => {
    setV(null);
    setErrors({});
    const next = new URLSearchParams(params);
    next.delete('edit');
    setParams(next, { replace: true });
  };
  const save = () => {
    const r = eventActions.edit(form, user);
    if (r.errors) return setErrors(r.errors);
    const wasActive = e.status === 'Active';
    stopEditing();
    sent(wasActive ? `The change to ${e.key} was sent for approval. The current definition stays in use until it is approved.` : `Event ${e.key} was sent for approval again.`, eventPath(e.key));
  };
  const rules = rulesOf(e.key, s);
  const maker = e.pend ? e.pend.by : e.by;
  const last = e.log?.at(-1)?.when;

  return (
    <div className="pst-page">
      <PageHeader
        backTo={LIST}
        title={e.label}
        actions={
          editing ? (
            <>
              <Button variant="neutral" block={false} className="btn--sm" onClick={stopEditing}>
                Cancel
              </Button>
              <Button block={false} className="btn--sm" onClick={save}>
                Save
              </Button>
            </>
          ) : (
            !pending && (
              <Button block={false} className="btn--sm" onClick={() => setParams({ ...Object.fromEntries(params), edit: '1' }, { replace: true })}>
                <Pencil size={14} />
                Edit
              </Button>
            )
          )
        }
      />

      <RecordSplit label="Events" placeholder="Search events…" items={s.events.map((x) => ({ id: x.key, title: x.label, sub: x.key }))} current={e.key} to={eventPath} onPick={() => (setV(null), setErrors({}))}>
        {editing ? (
          <>
            {errors.form && <Callout tone="danger" title={errors.form} />}
            <FormLayout onSubmit={(x) => (x.preventDefault(), save())} autoFill={false} wide={wide} note={null} actions={null}>
              <EventForm v={form} set={(next) => (setV(next), errors.form && setErrors({}))} errors={errors} editing />
            </FormLayout>
          </>
        ) : (
          <>
            <RecordHero visual={<Zap size={22} strokeWidth={1.7} />} title={e.label} subtitle={`${e.key} · ${e.product} · ${e.module}`} badge={<PstStatus status={pending ? 'Pending approval' : e.status} />} />
            {pending && (
              <ReviewPanel
                title={e.pend ? 'Change pending approval' : 'New event pending approval'}
                maker={maker}
                user={user}
                onApprove={() => {
                  const r = eventActions.approve(e.key, user);
                  toast(r.error ?? (e.pend ? `Change to ${e.key} approved` : `${e.key} approved; it is Active`), r.error ? { tone: 'warning' } : undefined);
                }}
                onReturn={(reason) => {
                  const r = eventActions.return(e.key, reason, user);
                  if (!r.error) toast(`${e.key} returned to ${maker}`);
                  return r;
                }}
              >
                {e.pend ? (
                  <ul className="approval__changes">
                    {changesOf(e).map((c) => (
                      <li key={c.field}>
                        <b>{c.field}:</b>
                        <span className="approval__from">{c.from}</span>
                        <ArrowRight size={12} />
                        <span className="approval__to">{c.to}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  'Until it is approved, no posting rule can use it.'
                )}
              </ReviewPanel>
            )}
            {e.status === 'Returned' && (
              <Callout tone="danger" title="Returned">
                {e.returnReason || 'Returned by the approver.'} Edit the event and save it to send it for approval again.
              </Callout>
            )}
            <FactCards
              facts={[
                { label: 'Module', value: e.module, icon: Boxes, tone: 'purple' },
                { label: 'Product', value: e.product, icon: Package, tone: 'blue' },
                { label: 'Posting rules', value: rules.length ? `${rules.length} rule${rules.length === 1 ? '' : 's'}` : 'No rule', icon: Workflow, tone: 'green' },
                { label: 'Last updated', value: last ? fmtWhen(last) : '—', icon: History, tone: 'amber' },
              ]}
            />
            <Panel title="Event details">
              <KvTable
                wide
                rows={[
                  ['Product', e.product],
                  ['Services', servicesOf(e).length ? <KvChips items={servicesOf(e)} /> : '—'],
                  ['Event name', e.label],
                  ['Event key', <KvCode>{e.key}</KvCode>],
                  ['Module', e.module],
                  ['Reference', e.ref ? <KvCode>{e.ref}</KvCode> : '—'],
                  ['Defined by', e.by],
                  ['Status', <PstStatus status={pending ? 'Pending approval' : e.status} />],
                  ['Description', e.description || '—'],
                ]}
              />
            </Panel>
            <Panel title="Posting rules for this event" count={rules.length}>
              <DataTable
                compact
                rowKey="uid"
                pageSize={100}
                pageSizes={[100]}
                rows={rules.map((r) => ({ ...r, uid: `${r.id}@${r.version}` }))}
                onRowClick={(r) => navigate(`${POSTING_BASE}/rules/${r.id}?v=${r.version}`)}
                columns={[
                  {
                    key: 'id',
                    header: 'Rule',
                    render: (r) => (
                      <Link to={`${POSTING_BASE}/rules/${r.id}?v=${r.version}`} className="cell-link" onClick={(x) => x.stopPropagation()}>
                        <Two top={r.name} sub={r.id} />
                      </Link>
                    ),
                  },
                  { key: 'version', header: 'Version', render: (r) => `v${r.version}` },
                  { key: 'effective', header: 'Effective from', render: (r) => fmtDate(r.effective) },
                  { key: 'state', header: 'Status', render: (r) => <PstStatus status={r.state} /> },
                ]}
                empty={<EmptyState icon={Zap} title="No posting rule uses this event yet." description="Until one is approved, the event lands in suspense." />}
              />
            </Panel>
            <RecordActivity items={activityOf(e.log)} />
          </>
        )}
      </RecordSplit>
    </div>
  );
}
