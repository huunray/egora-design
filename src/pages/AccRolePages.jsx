import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Archive, Eye, Hash, Layers, ListChecks, MoreVertical, Pencil, Plus, SearchX, Tags, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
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
import SetupLayout from '../components/SetupLayout.jsx';
import { useWideLayout } from '../components/LayoutToggle.jsx';
import { useToast } from '../components/Toast.jsx';
import {
  CLASSES, GL_ACCOUNTS, RESOLVE, ROLES_LIST, ROLE_NEW_PATH, ROLE_STATUSES, RULE_PRODUCTS, findAccEvent, glLabel, glName, resolveLabel, roleActions, roleEditPath, roleFormOf,
  roleGlSummary, rolePath, roleProblems, ruleAppliesTo, rulePath, rulesUsingRole, sampleRole, useAccEvents,
} from '../data/accEvents.js';
import './AccEvents.css';
import './AccBooks.css';
import './AccRoles.css';

/* Accounting › Account Roles (21 Dec 2026, from the user's screenshots): the list (with a "Why roles exist" note that can be
   closed), New account role, the role (mapping in force, the rules that use it) and Edit mapping. */

const INTRO = 'A posting rule names account roles, not GL accounts. Each role is mapped here to the GL account it means, for every book, per classification, or per product and classification.';
const NOTE_KEY = 'egora.accounting.rolesNote.closed';
const liveRules = (r, s) => rulesUsingRole(r, s).filter((x) => x.status === 'Active');

function useRetireRole() {
  const toast = useToast();
  const s = useAccEvents();
  const [asking, setAsking] = useState(null);
  const used = asking ? liveRules(asking, s).length : 0;
  const dialog = (
    <ConfirmDialog
      open={Boolean(asking)}
      title={`Retire ${asking?.name ?? ''}?`}
      message={used ? `${used} active posting rule${used === 1 ? ' uses' : 's use'} this role. Change those rules first.` : 'New posting rules can no longer pick this role. Journals already posted stay as they are.'}
      confirmLabel="Retire"
      onCancel={() => setAsking(null)}
      onConfirm={() => {
        if (used) return setAsking(null);
        roleActions.retire(asking.code);
        toast(`${asking.name} retired.`);
        setAsking(null);
      }}
    />
  );
  return { ask: setAsking, dialog };
}

/* ---------- list ---------- */
export function AccRolesList() {
  const s = useAccEvents();
  const navigate = useNavigate();
  const retire = useRetireRole();
  const [q, setQ] = useState('');
  const [resolve, setResolve] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [noteOpen, setNoteOpen] = useState(() => localStorage.getItem(NOTE_KEY) !== '1');

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return s.roles.filter(
      (r) => (resolve === ALL || r.resolve === resolve) && (status === ALL || r.status === status) && (!t || [r.code, r.name, r.description, roleGlSummary(r)].some((x) => x.toLowerCase().includes(t)))
    );
  }, [s.roles, q, resolve, status]);

  const columns = [
    {
      key: 'name',
      header: 'Account role',
      sortable: true,
      width: 320,
      render: (r) => (
        <span className="ace-name">
          <b>{r.name}</b>
          <small>
            {r.code} · {r.description}
          </small>
        </span>
      ),
    },
    { key: 'resolve', header: 'Resolved', sortable: true, sortValue: (r) => resolveLabel(r.resolve), render: (r) => resolveLabel(r.resolve) },
    { key: 'gl', header: 'GL accounts', render: (r) => <span className="ace-wrap">{roleGlSummary(r)}</span> },
    { key: 'rules', header: 'Rules using it', align: 'right', sortable: true, sortValue: (r) => rulesUsingRole(r, s).length, render: (r) => <span className="num">{rulesUsingRole(r, s).length}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: 40,
      align: 'right',
      render: (r) => (
        <span onClick={(x) => x.stopPropagation()}>
          <Menu
            label={`Actions for ${r.name}`}
            triggerClassName="row-action"
            trigger={<MoreVertical size={16} />}
            items={[
              { label: 'View', icon: Eye, onClick: () => navigate(rolePath(r.code)) },
              { label: 'Edit mapping', icon: Pencil, disabled: r.status === 'Retired', disabledReason: 'The role is retired', onClick: () => navigate(roleEditPath(r.code)) },
              { label: 'Retire', icon: Archive, danger: true, divider: true, disabled: r.status === 'Retired', disabledReason: 'Already retired', onClick: () => retire.ask(r) },
            ]}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="ace-page">
      <PageHeader title="Account roles" subtitle={INTRO} />
      {noteOpen && (
        <div className="acr-note" role="note">
          <div>
            <b>Why roles exist</b>
            <p>One rule can serve several books and still hit the right account in each. Change a mapping here and every rule that uses the role follows from the next journal; journals already built are not changed.</p>
          </div>
          <IconButton
            label="Close this note"
            onClick={() => {
              localStorage.setItem(NOTE_KEY, '1');
              setNoteOpen(false);
            }}
          >
            <X size={15} />
          </IconButton>
        </div>
      )}
      <Panel title="All account roles" count={s.roles.length}>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search role, code or GL account…"
          filters={[
            { key: 'resolve', label: 'Resolved', allLabel: 'All', value: resolve, options: RESOLVE.map((x) => ({ value: x.value, label: x.label })), onChange: setResolve },
            { key: 'status', label: 'Status', allLabel: 'All', value: status, options: ROLE_STATUSES, onChange: setStatus },
          ]}
          actions={
            <Button block={false} className="btn--sm" onClick={() => navigate(ROLE_NEW_PATH)}>
              <Plus size={15} /> New account role
            </Button>
          }
        />
        <DataTable
          columns={columns}
          rows={rows}
          compact
          pageSize={20}
          rowKey="code"
          onRowClick={(r) => navigate(rolePath(r.code))}
          empty={<EmptyState icon={SearchX} title="No matching roles" description="Try a different search or clear the filters." />}
        />
      </Panel>
      {retire.dialog}
    </div>
  );
}

/* ---------- the role ---------- */
function MappingInForce({ r }) {
  if (r.resolve === 'ssi')
    return (
      <table className="ace-dw__table">
        <thead>
          <tr>
            <th>When the deal settles</th>
            <th>GL account</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>With a bank: the nostro</td>
            <td>{r.gl?.nostro ? <span className="ace-name"><b>{glName(r.gl.nostro)}</b><small>{r.gl.nostro}</small></span> : <span className="acb-none">Not used</span>}</td>
          </tr>
          <tr>
            <td>Through the customer&apos;s own account</td>
            <td>{r.gl?.customer ? <span className="ace-name"><b>{glName(r.gl.customer)}</b><small>{r.gl.customer} · the account itself is posted in core banking</small></span> : <span className="acb-none">Not used</span>}</td>
          </tr>
        </tbody>
      </table>
    );
  if (r.resolve === 'one')
    return (
      <p className="acr-plain">
        <b>{glName(r.gl)}</b> <span className="acr-code">{r.gl}</span> in every accounting book.
      </p>
    );
  const cell = (code) =>
    code ? (
      <span className="ace-name">
        <b>{glName(code)}</b>
        <small>{code}</small>
      </span>
    ) : (
      <span className="acb-none">Not used</span>
    );
  if (r.resolve === 'class')
    return (
      <table className="ace-dw__table">
        <thead>
          <tr>
            <th>Classification</th>
            <th>GL account</th>
          </tr>
        </thead>
        <tbody>
          {CLASSES.map((c) => (
            <tr key={c}>
              <td>
                <b>{c}</b>
              </td>
              <td>{cell(r.gl?.[c])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  return (
    <table className="ace-dw__table">
      <thead>
        <tr>
          <th>Product</th>
          {CLASSES.map((c) => (
            <th key={c}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {RULE_PRODUCTS.map((p) => (
          <tr key={p}>
            <td>
              <b>{p}</b>
            </td>
            {CLASSES.map((c) => (
              <td key={c}>{cell(r.gl?.[p]?.[c])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AccRoleViewPage() {
  const { id } = useParams();
  const code = decodeURIComponent(id);
  const s = useAccEvents();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const retire = useRetireRole();
  const r = s.roles.find((x) => x.code === code);
  if (!r)
    return (
      <div className="ace-page">
        <PageHeader backTo={ROLES_LIST} title="Account role not found" />
        <EmptyState icon={SearchX} title="No such account role" description={`There is no account role ${code}.`} />
      </div>
    );
  if (params.get('edit') === '1' && r.status !== 'Retired') return <RoleEditPage r={r} />;
  const rules = rulesUsingRole(r, s);
  return (
    <div className="ace-page">
      <PageHeader
        backTo={ROLES_LIST}
        title={
          <span className="ace-drawer__title">
            {r.name}
            <StatusPill status={r.status} />
          </span>
        }
        subtitle={`${r.code} · ${r.description}`}
        actions={
          <span className="acb-actions">
            <Button variant="outline" block={false} className="acb-btn" disabled={r.status === 'Retired'} onClick={() => retire.ask(r)}>
              Retire
            </Button>
            <Button block={false} className="acb-btn acb-btn--primary" disabled={r.status === 'Retired'} onClick={() => navigate(roleEditPath(r.code))}>
              Edit mapping
            </Button>
          </span>
        }
      />
      <FactCards
        facts={[
          { label: 'Resolved', value: resolveLabel(r.resolve), icon: Layers, tone: 'purple' },
          { label: 'GL accounts', value: roleGlSummary(r), icon: Hash, tone: 'blue' },
          { label: 'Rules using it', value: rules.length, icon: ListChecks, tone: 'green' },
        ]}
      />
      <section className="ace-dw__block">
        <h3 className="acb-block-head">Mapping in force</h3>
        <MappingInForce r={r} />
      </section>
      <section className="ace-dw__block">
        <h3>
          Posting rules that use this role <span className="ace-dw__count">{rules.length}</span>
        </h3>
        {rules.length ? (
          <table className="ace-dw__table">
            <thead>
              <tr>
                <th>S/N</th>
                <th>Rule</th>
                <th>Event</th>
                <th>Product</th>
                <th>Applies to</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((x, i) => (
                <tr key={x.id}>
                  <td>{i + 1}</td>
                  <td>
                    <Link className="acb-link" to={rulePath(x.id)}>
                      {x.id}
                    </Link>
                  </td>
                  <td>{findAccEvent(x.event)?.name ?? x.event}</td>
                  <td>{x.product}</td>
                  <td>{ruleAppliesTo(x)}</td>
                  <td>
                    <StatusPill status={x.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState icon={Tags} title="No posting rule uses this role yet" />
        )}
      </section>
      {retire.dialog}
    </div>
  );
}

/* ---------- the form ---------- */
const glOptions = [{ value: '', label: 'Not used' }, ...GL_ACCOUNTS.map((g) => ({ value: g.code, label: glLabel(g.code) }))];

function RoleForm({ v, setV, errors, code }) {
  const put = (patch) => setV((x) => ({ ...x, ...patch }));
  const pick = RESOLVE.find((x) => x.value === v.resolve);
  return (
    <>
      <FormSection title="The role" stacked>
        <TextField label="Name" required value={v.name} onChange={(e) => put({ name: e.target.value })} error={errors.name} />
        <TextField label="ID" value={code ?? ''} placeholder="Given on save" disabled onChange={() => {}} />
        <div className="form-section__full">
          <TextAreaField label="Description" rows={2} value={v.description} onChange={(e) => put({ description: e.target.value })} />
        </div>
      </FormSection>

      <FormSection title="How it is resolved" stacked>
        <div className="form-section__full">
          <div className="ace-field">
            <span className="field__label">
              Resolved<span className="field__req">*</span>
            </span>
            <div className="ace-radios ace-radios--wrap" role="radiogroup" aria-label="Resolved">
              {RESOLVE.map((o) => (
                <label key={o.value} className="ace-radio">
                  <input type="radio" name="role-resolve" checked={v.resolve === o.value} onChange={() => put({ resolve: o.value })} />
                  {o.label}
                </label>
              ))}
            </div>
            {pick && <p className="ace-hint">{pick.hint}</p>}
          </div>
        </div>
      </FormSection>

      <FormSection title="GL accounts" stacked>
        {v.resolve === 'one' && (
          <div className="form-section__full">
            <SelectField label="GL account" required searchable options={glOptions.slice(1)} value={v.one} onChange={(e) => put({ one: e.target.value })} error={errors.one} />
          </div>
        )}
        {v.resolve === 'class' && (
          <>
            {CLASSES.map((c) => (
              <SelectField key={c} label={c} searchable options={glOptions} value={v.byClass[c]} onChange={(e) => put({ byClass: { ...v.byClass, [c]: e.target.value } })} />
            ))}
            {errors.byClass && <p className="field__error form-section__full">{errors.byClass}</p>}
          </>
        )}
        {v.resolve === 'productClass' && (
          <div className="form-section__full fl-solo acr-grid">
            <p className="ace-desc">Leave a cell as Not used where the role never applies.</p>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  {CLASSES.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {RULE_PRODUCTS.map((p) => (
                  <tr key={p}>
                    <th scope="row">{p}</th>
                    {CLASSES.map((c) => (
                      <td key={c}>
                        <SelectField
                          aria-label={`${p}, ${c}`}
                          searchable
                          options={glOptions}
                          value={v.byProduct[p]?.[c] ?? ''}
                          onChange={(e) => put({ byProduct: { ...v.byProduct, [p]: { ...v.byProduct[p], [c]: e.target.value } } })}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {errors.byProduct && <p className="field__error">{errors.byProduct}</p>}
          </div>
        )}
        {v.resolve === 'ssi' && (
          <>
            <SelectField label="Nostro GL account" required searchable options={glOptions} value={v.ssi.nostro} onChange={(e) => put({ ssi: { ...v.ssi, nostro: e.target.value } })} error={errors.ssiNostro} />
            <div>
              <SelectField label="Customer accounts control account" required searchable options={glOptions} value={v.ssi.customer} onChange={(e) => put({ ssi: { ...v.ssi, customer: e.target.value } })} error={errors.ssiCustomer} />
              <p className="ace-hint">Used in the journal. The account itself is posted in core banking.</p>
            </div>
          </>
        )}
      </FormSection>
    </>
  );
}

function RoleFormPage({ title, backTo, start, code, saveLabel, onSave, onCancel }) {
  const { wide, toggle } = useWideLayout();
  const [v, setV] = useState(start);
  const [tried, setTried] = useState(false);
  const problems = roleProblems(v, code);
  return (
    <div className={`ace-page prd-form${wide ? ' country-page--wide' : ''}`}>
      <PageHeader backTo={backTo} title={title} actions={toggle} />
      <SetupLayout
        plain
        wide={wide}
        areas={[{ id: 'role', label: 'Role' }]}
        area="role"
        onArea={() => {}}
        progress={{ overall: { done: 0, total: 0 } }}
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (!Object.keys(problems).length) onSave(v);
        }}
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              {saveLabel}
            </Button>
          </>
        }
      >
        <RoleForm v={v} setV={setV} errors={tried ? problems : {}} code={code} />
      </SetupLayout>
    </div>
  );
}

export function AccRoleNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  return (
    <RoleFormPage
      title="New account role"
      backTo={ROLES_LIST}
      start={sampleRole}
      saveLabel="Save"
      onCancel={() => navigate(ROLES_LIST)}
      onSave={(v) => {
        const r = roleActions.create(v);
        toast(`${r.name} was created.`);
        navigate(rolePath(r.code));
      }}
    />
  );
}

function RoleEditPage({ r }) {
  const navigate = useNavigate();
  const toast = useToast();
  return (
    <RoleFormPage
      key={r.code}
      title={`Edit ${r.name}`}
      backTo={rolePath(r.code)}
      start={() => roleFormOf(r)}
      code={r.code}
      saveLabel="Save changes"
      onCancel={() => navigate(rolePath(r.code))}
      onSave={(v) => {
        roleActions.update(r.code, v);
        toast(`${v.name.trim()} saved.`);
        navigate(rolePath(r.code));
      }}
    />
  );
}
