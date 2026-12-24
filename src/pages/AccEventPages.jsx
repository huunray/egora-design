import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Archive, Braces, Eye, Hash, Trash2, Layers, MoreVertical, Pencil, Plus, SearchX, Send, ShieldCheck, X, Zap } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Drawer from '../components/Drawer.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import DataTable from '../components/DataTable.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusPill from '../components/StatusPill.jsx';
import FactCards from '../components/FactCard.jsx';
import FormSection from '../components/FormSection.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import InfoTip from '../components/InfoTip.jsx';
import SetupLayout from '../components/SetupLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import { AMOUNT_MEANING, CLASSES, CUSTOMER_ACCOUNTS, accountsOfModule, newAccountRow, EVENTS_LIST, productsOfModule, amountsForProducts, EVENT_CATEGORIES, EVENT_NEW_PATH, EVENT_STATUSES, SENT_BY, accEventActions, whereOptions, accEventEditPath, accEventPath, eventProblems, formOf, postsIn, ruleAppliesTo, ruleEntriesText, rulesOf, sampleEvent, useAccEvents } from '../data/accEvents.js';
import './AccEvents.css';

/* Accounting › Accounting Events (21 Dec 2026, from the user's screenshots): the list, New event, and the event view,
   where Edit swaps the details for the form in place. */

const INTRO = 'An event is something that happens to a deal and must reach the accounts. Each event names the amounts it carries and says how each kind of accounting book treats it.';
const opts = (list) => list.map((x) => ({ value: x, label: x }));

function EventName({ e }) {
  return (
    <span className="ace-name">
      <b>{e.name}</b>
      <small>{e.description ? `${e.key} · ${e.description}` : e.key}</small>
    </span>
  );
}

// View · Edit · Retire, on the list's ⋯ menu and the view page
function useRetire() {
  const toast = useToast();
  const [asking, setAsking] = useState(null);
  const dialog = (
    <ConfirmDialog
      open={Boolean(asking)}
      title={`Retire ${asking?.name ?? ''}?`}
      message="Modules can no longer raise this event, and its posting rules stop being used. Entries already posted stay as they are."
      confirmLabel="Retire"
      onCancel={() => setAsking(null)}
      onConfirm={() => {
        accEventActions.retire(asking.key);
        toast(`${asking.name} retired.`);
        setAsking(null);
      }}
    />
  );
  return { ask: setAsking, dialog };
}

/* ---------- list ---------- */
export function AccEventsList() {
  const s = useAccEvents();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState(ALL);
  const [sentBy, setSentBy] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const retire = useRetire();
  const [params, setParams] = useSearchParams();
  const openKey = params.get('event');
  const openEvent = (key) => setParams((p) => { const n = new URLSearchParams(p); n.set('event', key); return n; });
  const closeEvent = () => setParams((p) => { const n = new URLSearchParams(p); n.delete('event'); return n; }, { replace: true });

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return s.events.filter(
      (e) =>
        (category === ALL || e.category === category) &&
        (sentBy === ALL || e.sentBy === sentBy) &&
        (status === ALL || e.status === status) &&
        (!t || [e.name, e.key, e.description, e.category, e.sentBy, ...e.amounts.map((a) => a.name)].some((x) => x.toLowerCase().includes(t)))
    );
  }, [s.events, q, category, sentBy, status]);

  const columns = [
    { key: 'name', header: 'Event', sortable: true, render: (e) => <EventName e={e} /> },
    { key: 'category', header: 'Category', sortable: true },
    { key: 'sentBy', header: 'Sent by', sortable: true },
    { key: 'amounts', header: 'Named amounts', render: (e) => e.amounts.map((a) => a.name).join(', ') },
    { key: 'postsIn', header: 'Posts in', sortable: true, sortValue: postsIn, render: postsIn },
    { key: 'rules', header: 'Rules', align: 'right', sortable: true, sortValue: (e) => rulesOf(e.key, s).length, render: (e) => rulesOf(e.key, s).length },
    { key: 'status', header: 'Status', sortable: true, render: (e) => <StatusPill status={e.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (e) => (
        <span onClick={(x) => x.stopPropagation()}>
          <Menu
            label={`Actions for ${e.name}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View', icon: Eye, onClick: () => openEvent(e.key) },
              { label: 'Edit', icon: Pencil, onClick: () => navigate(accEventEditPath(e.key)) },
              { label: 'Retire', icon: Archive, danger: true, divider: true, disabled: e.status === 'Retired', disabledReason: 'Already retired', onClick: () => retire.ask(e) },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="ace-page">
      <PageHeader title="Events" subtitle={INTRO} />
      <Panel title="All events" count={s.events.length}>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search event, key or amount…"
          filters={[
            { key: 'category', label: 'Category', allLabel: 'All', value: category, options: EVENT_CATEGORIES, onChange: setCategory },
            { key: 'sentBy', label: 'Sent by', allLabel: 'All', value: sentBy, options: SENT_BY, onChange: setSentBy },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: EVENT_STATUSES, onChange: setStatus },
          ]}
          actions={
            <Button block={false} className="btn--sm" onClick={() => navigate(EVENT_NEW_PATH)}>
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
          onRowClick={(e) => openEvent(e.key)}
          empty={s.events.length ? <EmptyState icon={SearchX} title="No matching events" description="Try a different search or clear the filters." /> : <EmptyState icon={Zap} title="No events yet" />}
        />
      </Panel>
      {retire.dialog}
      <EventDrawer eventKey={openKey} onClose={closeEvent} />
    </div>
  );
}

/* ---------- the form: the event, its named amounts, its treatment by classification ---------- */
/* 22 Dec 2026: no Event key on the form (Egora gives it on save; the event view shows it); Products sits in its place, and each
   named amount's name is a drop-down of what the chosen product carries (one product since 23 Dec 2026). Picking a name fills its meaning. */
function EventForm({ v, setV, errors }) {
  const put = (patch) => setV((x) => ({ ...x, ...patch }));
  const putAmount = (i, patch) => put({ amounts: v.amounts.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const offered = v.product ? amountsForProducts([v.product]) : [];
  // changing the product clears any amount the new one does not carry
  const setProduct = (product, extra = {}) => {
    const keep = product ? amountsForProducts([product]) : [];
    put({ ...extra, product, amounts: v.amounts.map((a) => (!a.name || keep.includes(a.name) ? a : { name: '', meaning: '' })) });
  };
  // 23 Dec 2026: Name · Sent by (Module) · Product · Category. A module offers only its products; changing it clears a product it lacks
  const moduleProducts = productsOfModule(v.sentBy);
  const setModule = (sentBy) => setProduct(productsOfModule(sentBy).includes(v.product) ? v.product : '', { sentBy, accounts: (v.accounts ?? []).filter((a) => accountsOfModule(sentBy).includes(a.name)) });
  const accounts = v.accounts ?? [];
  const putAccount = (i, patch) => put({ accounts: accounts.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const canInsert = accountsOfModule(v.sentBy).filter((n) => !accounts.some((a) => a.name === n));
  const pickAmount = (i, name) => {
    const a = v.amounts[i];
    const auto = !a.meaning.trim() || a.meaning === AMOUNT_MEANING[a.name];
    putAmount(i, { name, meaning: auto ? AMOUNT_MEANING[name] ?? '' : a.meaning });
  };
  const putClass = (c, patch) => put({ treatment: { ...v.treatment, [c]: { ...v.treatment[c], ...patch } } });
  return (
    <>
      <FormSection title="The event" stacked>
        <TextField label="Name" required value={v.name} onChange={(e) => put({ name: e.target.value })} error={errors.name} />
        <SelectField label="Sent by (Module)" required searchable options={opts(SENT_BY)} value={v.sentBy} onChange={(e) => setModule(e.target.value)} placeholder="Choose the module" error={errors.sentBy} info="The Egora module that raises this event. It decides which products the event can be raised for." />
        <SelectField label="Product" required options={opts(moduleProducts)} value={v.product} onChange={(e) => setProduct(e.target.value)} disabled={!v.sentBy} placeholder={v.sentBy ? 'Choose the product' : 'Choose a module first'} error={errors.product} info="The product this event is raised for, from those the module handles. Its amounts fill the Named amounts drop-down." />
        <SelectField label="Category" required options={opts(EVENT_CATEGORIES)} value={v.category} onChange={(e) => put({ category: e.target.value })} error={errors.category} />
        <div className="form-section__full">
          <TextAreaField label="Description" rows={2} value={v.description} onChange={(e) => put({ description: e.target.value })} />
        </div>
      </FormSection>

      <FormSection title="Customer accounts" stacked>
        <div className="form-section__full ace-rows ace-acc">
          <div className="ace-rows__bar">
            <p className="ace-desc">Each is a named slot the module fills with an account number. A posting rule's Customer account resolver picks one by name.</p>
          </div>
          {/* the table shows its column heads even when empty, with one empty line under them (23 Dec 2026) */}
          <div className="ace-acc__table">
              <div className="ace-acc__row ace-acc__row--head">
                <span>Name used in rules</span>
                <span>What it is</span>
                <span>Required / optional</span>
                <span>Comes from</span>
                <span>Used by</span>
                <span />
              </div>
              {accounts.map((a, i) => (
                <div key={a.name} className="ace-acc__row">
                  <code className="ace-acc__name">{a.name}</code>
                  <TextField aria-label={`${a.name}: what it is`} value={a.what} onChange={(e) => putAccount(i, { what: e.target.value })} />
                  <SegmentedControl size="sm" label={`${a.name} required or optional`} options={[{ value: true, label: 'Required' }, { value: false, label: 'Optional' }]} value={a.required} onChange={(x) => putAccount(i, { required: x })} />
                  <span>{a.from}</span>
                  <span className="ace-acc__muted">Not used</span>
                  <IconButton label={`Remove ${a.name}`} onClick={() => put({ accounts: accounts.filter((_, j) => j !== i) })}>
                    <Trash2 size={15} />
                  </IconButton>
                </div>
              ))}
              {!accounts.length && <div className="ace-acc__none">No customer account yet</div>}
          </div>
          <div className="ace-acc__foot">
            <Menu
              label="Insert field"
              align="start"
              triggerClassName="ace-acc__insert"
              trigger={
                <>
                  <Braces size={13} /> Insert field
                </>
              }
              items={
                canInsert.length
                  ? canInsert.map((n) => ({ label: `${n} · ${CUSTOMER_ACCOUNTS[n].what}`, onClick: () => put({ accounts: [...accounts, newAccountRow(n)] }) }))
                  : [{ label: v.sentBy ? 'Every customer account of this module is already here' : 'Choose a module first', disabled: true, onClick: () => {} }]
              }
            />
          </div>
        </div>
      </FormSection>

      <FormSection title="Named amounts" stacked>
        <div className="form-section__full ace-rows">
          <div className="ace-rows__bar">
            <p className="ace-desc">The amounts the event carries. A posting rule posts these by name. One row per amount.</p>
            <Button type="button" variant="outline" block={false} className="btn--sm" onClick={() => put({ amounts: [...v.amounts, { name: '', meaning: '' }] })}>
              <Plus size={14} /> Add amount
            </Button>
          </div>
          <div className="ace-rows__head">
            <span>Name</span>
            <span>Meaning</span>
            <span />
          </div>
          {v.amounts.map((a, i) => (
            <div key={i} className="ace-rows__row">
              <SelectField aria-label={`Amount ${i + 1} name`} value={a.name} placeholder={v.product ? 'Choose the amount' : 'Choose a product first'} disabled={!v.product} options={offered.map((n) => ({ value: n, label: n, hint: AMOUNT_MEANING[n], disabled: v.amounts.some((b, j) => j !== i && b.name === n) }))} onChange={(e) => pickAmount(i, e.target.value)} error={errors[`amount-${i}`]} />
              <TextField aria-label={`Amount ${i + 1} meaning`} value={a.meaning} placeholder="What the amount is" onChange={(e) => putAmount(i, { meaning: e.target.value })} />
              <IconButton label={`Remove amount ${i + 1}`} disabled={v.amounts.length === 1} onClick={() => put({ amounts: v.amounts.filter((_, j) => j !== i) })}>
                <X size={15} />
              </IconButton>
            </div>
          ))}
          {errors.amounts && <p className="field__error">{errors.amounts}</p>}
        </div>
      </FormSection>

      <FormSection title="Treatment by classification" stacked>
        <div className="form-section__full ace-treat">
          <div className="ace-treat__head">
            <span>
              Classification
              <InfoTip text="Whether the event posts in each kind of accounting book. Not posted is not an error: the engine records it and moves on." label="Classification" />
            </span>
            <span>Result</span>
            <span>Where it goes, or why not</span>
          </div>
          {CLASSES.map((c) => (
            <div key={c} className="ace-treat__row">
              <b>{c}</b>
              <div className="ace-radios" role="radiogroup" aria-label={`${c} result`}>
                {[[true, 'Posted'], [false, 'Not posted']].map(([on, text]) => (
                  <label key={text} className="ace-radio">
                    <input type="radio" name={`treat-${c}`} checked={v.treatment[c].posted === on} onChange={() => putClass(c, { posted: on, where: whereOptions(on).includes(v.treatment[c].where) ? v.treatment[c].where : '' })} />
                    {text}
                  </label>
                ))}
              </div>
              <SelectField aria-label={`${c}: where it goes, or why not`} placeholder={v.treatment[c].posted ? 'Choose where it goes' : 'Choose why not'} options={opts(whereOptions(v.treatment[c].posted))} value={v.treatment[c].where} onChange={(e) => putClass(c, { where: e.target.value })} error={errors[`where-${c}`]} />
            </div>
          ))}
        </div>
      </FormSection>
    </>
  );
}

function useEventForm(start) {
  const [v, setV] = useState(start);
  const [tried, setTried] = useState(false);
  const problems = eventProblems(v);
  return { v, setV, errors: tried ? problems : {}, check: () => (setTried(true), Object.keys(problems).length === 0) };
}

/* ---------- New event ---------- */
export function AccEventNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const form = useEventForm(sampleEvent);
  const { wide, toggle } = useWideLayout();
  const submit = (e) => {
    e.preventDefault();
    if (!form.check()) return;
    const ev = accEventActions.create(form.v);
    toast(`${ev.name} (${ev.key}) was created.`);
    navigate(accEventPath(ev.key));
  };
  return (
    <div className={`ace-page ace-evpage prd-form${wide ? ' country-page--wide' : ''}`}>
      <PageHeader backTo={EVENTS_LIST} title="New event" actions={toggle} />
      <SetupLayout
        plain
        wide={wide}
        areas={[{ id: 'event', label: 'Event' }]}
        area="event"
        onArea={() => {}}
        progress={{ overall: { done: 0, total: 0 } }}
        onSubmit={submit}
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => navigate(EVENTS_LIST)}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Save
            </Button>
          </>
        }
      >
        <EventForm v={form.v} setV={form.setV} errors={form.errors} />
      </SetupLayout>
    </div>
  );
}

/* ---------- the event view: a slide-over from the right of the Events list (21 Dec 2026) ---------- */
function EventDrawer({ eventKey, onClose }) {
  const s = useAccEvents();
  const navigate = useNavigate();
  const retire = useRetire();
  const e = eventKey ? s.events.find((x) => x.key === eventKey) : null;
  // keep the last event while the panel slides out
  const [shown, setShown] = useState(e);
  if (e && e !== shown) setShown(e);
  const ev = e ?? shown;
  const rules = ev ? rulesOf(ev.key, s) : [];
  return (
    <>
      <Drawer
        open={Boolean(e)}
        onClose={onClose}
        className="ace-drawer"
        title={
          ev ? (
            <span className="ace-drawer__title">
              {ev.name}
              <StatusPill status={ev.status} />
            </span>
          ) : (
            ''
          )
        }
        subtitle={ev ? (ev.description ? `${ev.key} · ${ev.description}` : ev.key) : ''}
        footer={
          ev ? (
            <>
              <Button variant="outline" block={false} disabled={ev.status === 'Retired'} onClick={() => retire.ask(ev)}>
                <Archive size={14} /> Retire
              </Button>
              <Button block={false} onClick={() => navigate(accEventEditPath(ev.key))}>
                <Pencil size={14} /> Edit
              </Button>
            </>
          ) : null
        }
      >
        {ev && (
          <div className="ace-dw">
            <FactCards
              facts={[
                { label: 'Category', value: ev.category, icon: Layers },
                { label: 'Sent by', value: ev.sentBy, icon: Send },
                { label: 'Named amounts', value: ev.amounts.length, icon: Hash },
                { label: 'Rules', value: rules.length, icon: ShieldCheck },
              ]}
            />

            <section className="ace-dw__block">
              <h3>
                Named amounts
                <InfoTip text="What a posting rule can post: the event carries these amounts, and rules post them by name." label="Named amounts" />
              </h3>
              <table className="ace-dw__table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Meaning</th>
                  </tr>
                </thead>
                <tbody>
                  {ev.amounts.map((a) => (
                    <tr key={a.name}>
                      <td>
                        <b>{a.name}</b>
                      </td>
                      <td>{a.meaning || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="ace-dw__block">
              <h3>
                Treatment by classification
                <InfoTip text="Checked before a posting rule is looked for: a classification marked Not posted is recorded and skipped." label="Treatment by classification" />
              </h3>
              <table className="ace-dw__table">
                <thead>
                  <tr>
                    <th>Classification</th>
                    <th>Result</th>
                    <th>Where it goes, or why not</th>
                  </tr>
                </thead>
                <tbody>
                  {CLASSES.map((c) => (
                    <tr key={c}>
                      <td>
                        <b>{c}</b>
                      </td>
                      <td>{ev.treatment[c].posted ? <StatusPill tone="green" label="Posted" /> : <StatusPill tone="slate" label="Not posted" />}</td>
                      <td>{ev.treatment[c].where || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="ace-dw__block">
              <h3>
                Posting rules for this event <span className="ace-dw__count">{rules.length}</span>
              </h3>
              {rules.length ? (
                <ul className="ace-dw__rules">
                  {rules.map((r) => (
                    <li key={r.id}>
                      <div className="ace-dw__rule-top">
                        <b>{r.id}</b>
                        <StatusPill status={r.status} />
                      </div>
                      <div className="ace-dw__rule-sub">
                        {r.product} · {ruleAppliesTo(r)}
                      </div>
                      <div className="ace-dw__entries">{ruleEntriesText(r)}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={ShieldCheck} title="No posting rules yet" />
              )}
            </section>
          </div>
        )}
      </Drawer>
      {retire.dialog}
    </>
  );
}

/* ---------- Edit: the event's form on a page of its own; Save or Cancel goes back to the list with the event open ---------- */
export function AccEventViewPage() {
  const { id } = useParams();
  const key = decodeURIComponent(id);
  const s = useAccEvents();
  const navigate = useNavigate();
  const e = s.events.find((x) => x.key === key);
  const [params] = useSearchParams();
  const { wide, toggle } = useWideLayout();

  if (!e)
    return (
      <div className="ace-page">
        <PageHeader backTo={EVENTS_LIST} title="Event not found" />
        <EmptyState icon={SearchX} title="No such event" description={`There is no event with the key ${key}.`} />
      </div>
    );
  // the event itself opens in the list's slide-over
  if (params.get('edit') !== '1') return <Navigate to={accEventPath(e.key)} replace />;

  const back = () => navigate(accEventPath(e.key));
  return (
    <div className={`ace-page ace-evpage prd-form${wide ? ' country-page--wide' : ''}`}>
      <PageHeader backTo={accEventPath(e.key)} title={`Edit ${e.name}`} actions={toggle} />
      <EventEdit key={e.key} e={e} wide={wide} done={back} />
    </div>
  );
}

function EventEdit({ e, wide, done }) {
  const toast = useToast();
  const form = useEventForm(() => formOf(e));
  const submit = (x) => {
    x.preventDefault();
    if (!form.check()) return;
    accEventActions.update(e.key, form.v);
    toast(`${form.v.name.trim()} saved.`);
    done();
  };
  return (
      <SetupLayout
        plain
        wide={wide}
        areas={[{ id: 'event', label: 'Event' }]}
        area="event"
        onArea={() => {}}
        progress={{ overall: { done: 0, total: 0 } }}
        onSubmit={submit}
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={done}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Save changes
            </Button>
          </>
        }
      >
        <EventForm v={form.v} setV={form.setV} errors={form.errors} />
      </SetupLayout>
  );
}

