import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Download, EyeOff, History, MoreHorizontal, Pencil, Plus, Power, SearchX, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import SearchField from '../components/SearchField.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import LookupField from '../components/LookupField.jsx';
import FactCards from '../components/FactCard.jsx';
import Callout from '../components/Callout.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import SectionNav from '../components/SectionNav.jsx';
import RecordNav from '../components/RecordNav.jsx';
import RecordPicker from '../components/RecordPicker.jsx';
import DetailSection from '../components/DetailSection.jsx';
import EntityAccountsPanel from '../components/EntityAccountsPanel.jsx';
import AttributesPanel, { AttributesEditor, attributesError, cleanAttributes } from '../components/AttributesPanel.jsx';
import ContactsPanel from '../components/ContactsPanel.jsx';
import PullEntityModal from '../components/PullEntityModal.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { useToast } from '../components/Toast.jsx';
import { ancestorsOf, childrenOf, entitiesStore, entityDiff, entityStatus, findEntity, isLastActiveProcessingOrg, roleInUse, useLegalEntities, wouldCycle } from '../data/legalEntities.js';
import { findType, typeLabel } from '../data/legalEntityTypes.js';
import { attributePairs, saveEntityAttributes } from '../data/additionalInfo.js';
import { findCountry } from '../data/countries.js';
import { ddmmyyyy, findCalendar } from '../data/holidayCalendars.js';
import useEntityActions, { CAN_MANAGE_ENTITIES, LE_BASE } from '../hooks/useEntityActions.jsx';
import { useAppVersion } from '../state/appVersion.js';
import { formatDateTime } from '../utils/format.js';
import { RoleChips } from './LegalEntityListPage.jsx';
import './LegalEntityPages.css';
import { EntityForm } from './LegalEntityFormPage.jsx';
import './CountryPages.css';

const WAITING = 'A change is waiting for approval';

const dash = (v) => v || '—';
const stamp = (iso) => {
  const d = new Date(iso);
  return `${ddmmyyyy(iso.slice(0, 10))} ${d.toLocaleTimeString('en-GB')}`;
};
// The entity type's category (e.g. "Customer", "Bank", "Optimal") rather than its raw code
const typeCategory = (typeCode) => findType(typeCode)?.category || typeCode;

function HierarchyTree({ chain, entity, kids }) {
  const nodes = [...chain, entity];
  const render = (i) => {
    const node = nodes[i];
    const current = node.id === entity.id;
    return (
      <li key={node.id} className={current ? 'is-current' : undefined}>
        {current ? <b>{node.shortName}</b> : <Link to={`${LE_BASE}/${node.id}`}>{node.shortName}</Link>}
        <small>{node.fullName}</small>
        {!current && <ul>{render(i + 1)}</ul>}
        {current && kids.length > 0 && (
          <ul>
            {kids.map((k) => (
              <li key={k.id}>
                <Link to={`${LE_BASE}/${k.id}`}>{k.shortName}</Link>
                <small>{k.fullName}</small>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };
  return <ul className="le-tree">{render(0)}</ul>;
}

// the main screen; contact details and identifiers are the Contact and Additional Information sections below
function basicInfoFields(entity, country) {
  const calendar = findCalendar(entity.calendar);
  const parent = entity.parentId ? findEntity(entity.parentId) : null;
  return [
    ['Unique ID', entity.leId],
    ['Short Name', dash(entity.shortName)],
    ['Full Name', dash(entity.fullName)],
    ['Parent', parent ? <Link to={`${LE_BASE}/${parent.id}`} className="code-link">{parent.shortName}</Link> : '—'],
    ['Country / Nationality', country ? `${country.iso2} – ${country.name}` : dash(entity.countryOfResidence)],
    ['Holiday', calendar ? `${calendar.code} — ${calendar.name}` : dash(entity.calendar)],
    ['Classification', typeLabel(entity.typeCode)],
    ['Status', entityStatus(entity)],
    ['User', entity.enteredBy],
    ['Entered Date/Time', stamp(entity.enteredAt)],
    ['Role(s)', <RoleChips key="roles" roles={entity.roles} max={entity.roles.length} />, { wide: true }],
    ['Comment', dash(entity.comment), { wide: true }],
  ];
}

function LegalEntityDetailsLegacy() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const entities = useLegalEntities();
  const [pickerOpen, setPickerOpen] = useState(false);
  const { itemsFor, dialogs } = useEntityActions({ includeView: false, onDeleted: () => navigate(LE_BASE) });

  // coming back from Additional Information / Contact lands on that section (#attributes, #contact)
  useEffect(() => {
    if (!hash) return undefined;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }), 120);
    return () => clearTimeout(t);
  }, [hash, id]);

  const index = entities.findIndex((e) => e.id === id);
  const entity = entities[index];
  const prev = entities[index - 1];
  const next = entities[index + 1];
  const goTo = (e) => navigate(`${LE_BASE}/${e.id}`);

  if (!entity) {
    return (
      <div className="le-page">
        <PageHeader backTo={LE_BASE} title="Legal Entity" />
        <Panel>
          <EmptyState icon={SearchX} title="Legal entity not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const status = entityStatus(entity);
  const country = findCountry(entity.countryOfResidence);
  const kids = childrenOf(entity.id);
  const chain = [...ancestorsOf(entity.id)].reverse();
  const canEdit = CAN_MANAGE_ENTITIES && !entity.anonymized;

  return (
    <div className="le-page">
      <PageHeader
        backTo={LE_BASE}
        title="Legal Entity"
        subtitle={
          <RecordNav
            label="All legal entities"
            index={index}
            total={entities.length}
            onOpenList={() => setPickerOpen(true)}
            onPrev={prev && (() => goTo(prev))}
            onNext={next && (() => goTo(next))}
          />
        }
        actions={<Menu label={`Actions for ${entity.shortName}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={itemsFor(entity)} />}
      />

      <ApprovalBanner record={entity} name={entity.shortName} subject="legal entity" store={entitiesStore} editTo onEdit={() => navigate(`${LE_BASE}/${entity.id}/edit`)} />

      {status === 'Pending' && (
        <Callout tone="warning" icon={ShieldAlert} title="Pending">
          Onboarding / compliance review — trade entry allowed with a warning
        </Callout>
      )}
      {status === 'Disabled' && (
        <Callout tone="danger" title="Disabled">
          Blocked from new trade entry — historical trades kept
        </Callout>
      )}
      {entity.anonymized && (
        <Callout tone="info" icon={ShieldCheck} title="Anonymised">
          Personal data was redacted under GDPR. Trade history is kept under an anonymised token, and the action is permanently logged.
        </Callout>
      )}

      <div className="detail-body" key={entity.id}>
        <FactCards
          facts={[
            { label: 'Effective date', value: ddmmyyyy(entity.activeFrom) },
            { label: 'Classification', value: typeCategory(entity.typeCode) },
            { label: 'Entered', value: `${stamp(entity.enteredAt)} by ${entity.enteredBy}` },
            { label: 'Last updated', value: formatDateTime(entity.updatedAt) },
          ]}
        />

        <SectionNav />

        <div className="detail-cols">
          <div className="detail-cols__main">
            <DetailSection title="Basic Info" description="Who the entity is, where it sits and what it does. Contact details and identifiers are kept in Contact and Additional Information." fields={basicInfoFields(entity, country)}>
              <div className="le-hier">
                <h3>Hierarchy</h3>
                <HierarchyTree chain={chain} entity={entity} kids={kids} />
                <p className="muted-note">Children inherit SSIs and configuration from the parent unless overridden.</p>
              </div>
            </DetailSection>

            <AttributesPanel entity={entity} />
            <ContactsPanel entity={entity} canEdit={canEdit} />

            <EntityAccountsPanel entity={entity} />
          </div>

          <div className="detail-cols__side">
            <RecordActivity items={toTimelineItems(entity.activity, formatDateTime)} />
          </div>
        </div>
      </div>

      <RecordPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Legal entities"
        currentId={entity.id}
        searchPlaceholder="Search short or full name…"
        statuses={['Enabled', 'Pending', 'Disabled']}
        items={entities.map((e) => ({
          id: e.id,
          title: e.shortName,
          subtitle: e.fullName,
          meta: `${typeCategory(e.typeCode)} · ${e.countryOfResidence}`,
          status: entityStatus(e),
          search: `${e.shortName} ${e.fullName}`,
        }))}
        onSelect={(selectedId) => {
          setPickerOpen(false);
          navigate(`${LE_BASE}/${selectedId}`);
        }}
      />

      {dialogs}
    </div>
  );
}

/* ---------- Version 1: master/detail view, same pattern as Account, Country and Currency ---------- */

const editValues = (e) => ({
  shortName: e.shortName,
  fullName: e.fullName,
  parentId: e.parentId || '',
  countryOfResidence: e.countryOfResidence || '',
  calendar: e.calendar || '',
  typeCode: e.typeCode,
  roles: [...e.roles],
  comment: e.comment || '',
  attributes: attributePairs(e.id),
});

const SHORT_MAX = 32;

function validateEdit(v, existing) {
  const e = {};
  const short = v.shortName.trim();
  if (!short) e.shortName = 'Enter a short name.';
  else if (short.length > SHORT_MAX) e.shortName = `Keep it to ${SHORT_MAX} characters or fewer.`;
  else if (entitiesStore.isShortNameTaken(short, existing?.id)) e.shortName = `${short} already exists`;
  if (existing && wouldCycle(existing.id, v.parentId)) e.parentId = 'That entity sits below this one — choose another parent.';
  if (!v.typeCode) e.typeCode = 'Choose a classification.';
  if (v.roles.length === 0) e.roles = 'Select at least one role';
  if (v.comment.length > 255) e.comment = 'Keep the comment to 255 characters or fewer.';
  const attrs = attributesError(v.attributes);
  if (attrs) e.attributes = attrs;
  return e;
}

// Shared by the inline Edit box and the inline "create new" box
function LegalEntityFieldsForm({ entity, values, change, set, touch, errorFor, canRemoveRole }) {
  const pick = (f) => (v) => (set(f)(v), touch(f)());
  return (
    <>
      <div className="country-edit">
        <TextField label="Unique ID" value={entity.leId} readOnly />
        <TextField label="Short Name" required value={values.shortName} onChange={change('shortName')} onBlur={touch('shortName')} error={errorFor('shortName')} maxLength={SHORT_MAX} />
        <TextField label="Full Name" value={values.fullName} onChange={change('fullName')} />
        <LookupField label="Parent" lookup="entity" value={values.parentId} onChange={pick('parentId')} error={errorFor('parentId')} filter={(e) => !wouldCycle(entity.id, e.id)} placeholder="No parent" />
        <LookupField label="Country / Nationality" lookup="country" value={values.countryOfResidence} onChange={set('countryOfResidence')} placeholder="Select a country" />
        <LookupField label="Holiday" lookup="holidays" value={values.calendar} onChange={set('calendar')} placeholder="Select a holiday calendar" />
        <LookupField label="Classification" required lookup="entityType" value={values.typeCode} onChange={pick('typeCode')} error={errorFor('typeCode')} placeholder="Select a classification" />
        <TextField label="Status" value={entityStatus(entity)} readOnly hint="Change it with Enable / Disable." />
        <TextField label="User" value={entity.enteredBy} readOnly />
        <TextField label="Entered Date/Time" value={stamp(entity.enteredAt)} readOnly />
        <div className="form-section__full">
          <LookupField label="Role(s)" required multiple lookup="role" addLabel="Add roles" value={values.roles} onChange={set('roles')} error={errorFor('roles')} canRemove={canRemoveRole} placeholder="Select roles" />
        </div>
        <div className="form-section__full">
          <TextAreaField label="Comment" rows={3} maxLength={255} value={values.comment} onChange={change('comment')} onBlur={touch('comment')} error={errorFor('comment')} placeholder="Anything other users should know" />
        </div>
      </div>
      <AttributesEditor rows={values.attributes} onChange={set('attributes')} error={errorFor('attributes')} />
    </>
  );
}

function LegalEntityDetailsV1() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { hash } = useLocation();
  const entities = useLegalEntities();
  const [q, setQ] = useState('');
  const { dialogs, askSwitch, askDelete, askAnonymize } = useEntityActions({ includeView: false, allowDelete: false, onDeleted: () => navigate(LE_BASE) });
  const entity = entities.find((e) => e.id === id);

  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pulling, setPulling] = useState(false);
  const [values, setValues] = useState(() => (entity ? editValues(entity) : null));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  useEffect(() => {
    setEditing(false);
    setCreating(false);
  }, [id]);

  useEffect(() => {
    if (!hash || editing) return undefined;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }), 120);
    return () => clearTimeout(t);
  }, [hash, id, editing]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return entities.filter((e) => !s || `${e.shortName} ${e.fullName}`.toLowerCase().includes(s));
  }, [entities, q]);

  if (!entity) {
    return (
      <div className="le-page">
        <PageHeader backTo={LE_BASE} title="Legal Entity" />
        <Panel>
          <EmptyState icon={SearchX} title="Legal entity not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const status = entityStatus(entity);
  const pendingApproval = entity.status === 'Pending approval';
  const country = findCountry(entity.countryOfResidence);
  const kids = childrenOf(entity.id);
  const chain = [...ancestorsOf(entity.id)].reverse();
  const canEdit = CAN_MANAGE_ENTITIES && !entity.anonymized;

  const errors = validateEdit(values, entity);
  const errorFor = (f) => ((touched[f] || submitted) && errors[f]) || undefined;
  const set = (f) => (v) => setValues((s) => ({ ...s, [f]: v }));
  const change = (f) => (e) => set(f)(e.target.value);
  const touch = (f) => () => setTouched((t) => ({ ...t, [f]: true }));
  const canRemoveRole = (role) => {
    if (!entity.roles.includes(role)) return null;
    if (role === 'Processing Org' && isLastActiveProcessingOrg(entity) && status === 'Enabled') return 'it is the last active Processing Org';
    return roleInUse(entity, role);
  };

  const startEdit = () => {
    setValues(editValues(entity));
    setTouched({});
    setSubmitted(false);
    setEditing(true);
  };
  const cancelEdit = () => setEditing(false);
  const saveEdit = () => {
    setSubmitted(true);
    if (Object.keys(errors).length || pendingApproval) return;
    const { attributes, ...main } = values;
    const data = { ...main, shortName: main.shortName.trim(), fullName: main.fullName.trim() };
    // additional information applies straight away, like the standalone module; the entity itself goes for approval
    const attrsChanged = saveEntityAttributes(entity.id, cleanAttributes(attributes));
    if (entityDiff(entity, data).length === 0) {
      toast(attrsChanged ? `Additional information for “${entity.shortName}” saved` : 'No changes to submit');
      return setEditing(false);
    }
    const renamed = data.shortName !== entity.shortName;
    entitiesStore.submitEdit(entity.id, data);
    toast(renamed ? `“${entity.shortName}” renamed — changes submitted for approval. Integration teams will be flagged.` : `Changes to “${data.shortName}” submitted for approval`);
    setEditing(false);
  };

  const startCreating = () => setCreating(true);

  // the + shows the very same form as the list's "New" button, in place; Cancel / back return here
  if (creating) return <EntityForm key="new" onCancel={() => setCreating(false)} />;

  return (
    <div className="le-page">
      <PageHeader
        backTo={LE_BASE}
        title={
          <span className="page-header__title-combo">
            Legal Entity
            {CAN_MANAGE_ENTITIES && !editing && (
              <Menu
                label="New legal entity"
                align="start"
                triggerClassName="page-header__title-add"
                trigger={<Plus size={16} />}
                items={[
                  { label: 'Pull legal entity', icon: Download, onClick: () => setPulling(true) },
                  { label: 'Create from scratch', icon: Pencil, muted: true, hint: 'Enter every detail manually', onClick: startCreating },
                ]}
              />
            )}
          </span>
        }
        actions={
          <div className="country-actions">
            {editing ? (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={cancelEdit}>
                  Cancel
                </Button>
                <Button block={false} className="btn--sm" onClick={saveEdit}>
                  Save
                </Button>
              </>
            ) : (
              CAN_MANAGE_ENTITIES &&
              !entity.anonymized && (
                <>
                  <Button block={false} className="btn--sm" disabled={pendingApproval} title={pendingApproval ? WAITING : undefined} onClick={startEdit}>
                    <Pencil size={14} />
                    Edit
                  </Button>
                  <Button
                    block={false}
                    variant="neutral"
                    className="btn--sm"
                    disabled={pendingApproval || status === 'Rejected'}
                    title={pendingApproval ? WAITING : undefined}
                    onClick={() => askSwitch(entity, status === 'Enabled' ? 'Disabled' : 'Enabled')}
                  >
                    {status === 'Enabled' ? <Power size={14} /> : <CheckCircle2 size={14} />}
                    {status === 'Enabled' ? 'Disable' : 'Enable'}
                  </Button>
                  <Button block={false} variant="neutral" className="btn--sm" onClick={() => askAnonymize(entity)}>
                    <EyeOff size={14} />
                    Anonymize
                  </Button>
                </>
              )
            )}
          </div>
        }
      />

      {pulling && <PullEntityModal onClose={() => setPulling(false)} />}

      <div className="country-split">
        <aside className="country-mini" aria-label="Legal entities">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search short or full name…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((e) => {
              const current = e.id === entity.id;
              return (
                <li key={e.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(`${LE_BASE}/${e.id}`)}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{e.shortName}</span>
                    </span>
                    <span className="picker__subtitle">{e.fullName}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No legal entities match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={entity.id}>
          <ApprovalBanner record={entity} name={entity.shortName} subject="legal entity" store={entitiesStore} editTo onEdit={startEdit} />

          {status === 'Pending' && (
            <Callout tone="warning" icon={ShieldAlert} title="Pending">
              Onboarding / compliance review — trade entry allowed with a warning
            </Callout>
          )}
          {status === 'Disabled' && (
            <Callout tone="danger" title="Disabled">
              Blocked from new trade entry — historical trades kept
            </Callout>
          )}
          {entity.anonymized && (
            <Callout tone="info" icon={ShieldCheck} title="Anonymised">
              Personal data was redacted under GDPR. Trade history is kept under an anonymised token, and the action is permanently logged.
            </Callout>
          )}

          {!editing && (
            <FactCards
              facts={[
                { label: 'Effective date', value: ddmmyyyy(entity.activeFrom), icon: History, tone: 'blue' },
                { label: 'Classification', value: typeCategory(entity.typeCode), icon: ShieldCheck, tone: 'purple' },
                { label: 'Entered', value: stamp(entity.enteredAt), icon: History, tone: 'green' },
                { label: 'Last updated', value: formatDateTime(entity.updatedAt), icon: History, tone: 'amber' },
              ]}
            />
          )}

          {editing ? (
            <DetailSection title="Edit legal entity" description="Change what you need, then save.">
              <LegalEntityFieldsForm entity={entity} values={values} change={change} set={set} touch={touch} errorFor={errorFor} canRemoveRole={canRemoveRole} />
            </DetailSection>
          ) : (
            <DetailSection title="Basic Info" description="Who the entity is, where it sits and what it does. Contact details and identifiers are kept in Contact and Additional Information." fields={basicInfoFields(entity, country)}>
              <div className="le-hier">
                <h3>Hierarchy</h3>
                <HierarchyTree chain={chain} entity={entity} kids={kids} />
                <p className="muted-note">Children inherit SSIs and configuration from the parent unless overridden.</p>
              </div>
            </DetailSection>
          )}

          {!editing && <AttributesPanel entity={entity} />}
          <ContactsPanel entity={entity} canEdit={canEdit} />

          <EntityAccountsPanel entity={entity} />

          {!editing && (
            <>
              <RecordActivity items={toTimelineItems(entity.activity, formatDateTime)} />

              {CAN_MANAGE_ENTITIES && (
                <section className="country-danger">
                  <div>
                    <b>Recycle this legal entity</b>
                    <small>Recycles the entity. This can’t be undone.</small>
                  </div>
                  <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={() => askDelete(entity)}>
                    <Trash2 size={14} />
                    Recycle legal entity
                  </Button>
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {dialogs}
    </div>
  );
}

// Version 1 shows the master/detail view (mini list + inline edit); the other versions keep the original layout
export default function LegalEntityDetailsPage() {
  return useAppVersion() === 'v1' ? <LegalEntityDetailsV1 /> : <LegalEntityDetailsLegacy />;
}
