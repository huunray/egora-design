import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, MoreHorizontal, Pencil, SearchX, User } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import Flag from '../components/Flag.jsx';
import FactCards from '../components/FactCard.jsx';
import RecordHero from '../components/RecordHero.jsx';
import RecordNav from '../components/RecordNav.jsx';
import RecordPicker from '../components/RecordPicker.jsx';
import SectionNav from '../components/SectionNav.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { allContacts, contactName, contactStatus, contactsOf, findContact } from '../data/contacts.js';
import { findCountry } from '../data/countries.js';
import { findEntity, useLegalEntities } from '../data/legalEntities.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import useContactActions, { CONTACT_BASE, contactPath } from '../hooks/useContactActions.jsx';
import { CAN_MANAGE_ENTITIES, LE_BASE } from '../hooks/useEntityActions.jsx';
import { formatDateTime } from '../utils/format.js';
import './LegalEntityPages.css';
import './ContactPages.css';

const dash = (v) => v || '—';
const day = (v) => (v ? ddmmyyyy(v) : '—');

export default function ContactDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  useLegalEntities();
  const [pickerOpen, setPickerOpen] = useState(false);
  const from = params.get('from') && findEntity(params.get('from')) ? params.get('from') : '';
  const backTo = from ? `${LE_BASE}/${from}#contact` : CONTACT_BASE;
  const { itemsFor, dialogs } = useContactActions({ from, includeView: false, onDeleted: () => navigate(backTo, { replace: true }) });
  const rec = findContact(id);

  if (!rec) {
    return (
      <div className="le-page">
        <PageHeader backTo={CONTACT_BASE} title="Contact" />
        <Panel>
          <EmptyState icon={SearchX} title="Contact not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  // the switcher walks every contact, or just this entity's when we came from it
  const set = from ? contactsOf(from) : allContacts();
  const index = set.findIndex((c) => c.id === id);
  const prev = set[index - 1];
  const next = set[index + 1];
  const go = (c) => navigate(contactPath(c.id, { from }));

  const entity = findEntity(rec.entityId);
  const status = contactStatus(rec);
  const country = rec.country && findCountry(rec.country);
  const name = contactName(rec);
  const entityLink = entity && (
    <Link key="e" className="cell-link" to={`${LE_BASE}/${entity.id}`}>
      {entity.shortName} <small className="muted">— {entity.fullName}</small>
    </Link>
  );
  const activity = rec.activity?.length ? rec.activity : [{ id: 'c', action: 'Created record', by: rec.createdBy, at: rec.createdAt }];

  return (
    <div className="le-page">
      <PageHeader
        backTo={backTo}
        title="Contact"
        subtitle={
          <RecordNav
            label={from ? `${entity?.shortName} contacts` : 'All contacts'}
            index={index}
            total={set.length}
            onOpenList={() => setPickerOpen(true)}
            onPrev={prev && (() => go(prev))}
            onNext={next && (() => go(next))}
          />
        }
        actions={
          <>
            {from && (
              <Button variant="outline" block={false} onClick={() => navigate(backTo)}>
                <ArrowLeft size={15} />
                Back to Legal Entity
              </Button>
            )}
            {CAN_MANAGE_ENTITIES && (
              <Button variant="outline" block={false} onClick={() => navigate(`${contactPath(rec.id, { from, edit: true })}${from ? '&' : '?'}back=view`)}>
                <Pencil size={15} />
                Edit
              </Button>
            )}
            <Menu label={`Actions for ${rec.id}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={itemsFor(rec, { backToView: true })} />
          </>
        }
      />

      <div className="detail-body" key={rec.id}>
        <RecordHero
          visual={<User size={26} strokeWidth={1.7} />}
          tag={rec.id}
          title={name}
          subtitle={
            <div className="le-hero-sub">
              <span>
                {[rec.title, entity ? `${entity.shortName} – ${entity.fullName}` : ''].filter(Boolean).join(' · ')}
              </span>
              {(rec.city || country) && (
                <span className="le-hero-sub__where">
                  {country && <Flag code={country.iso2} size={16} />}
                  {[rec.city, country?.name].filter(Boolean).join(', ')}
                </span>
              )}
              <ul className="lookup-chips">
                <li className="lookup-chip">{rec.contactType}</li>
                <li className="lookup-chip">Product: {rec.product}</li>
              </ul>
            </div>
          }
          status={status}
          watermark={User}
          highlights={[
            { icon: CalendarClock, text: `Effective ${day(rec.effectiveFrom)} → ${rec.effectiveTo ? ddmmyyyy(rec.effectiveTo) : 'open'}` },
          ].filter(Boolean)}
        />

        <FactCards
          facts={[
            { label: 'Legal entity', value: entity?.shortName ?? '—' },
            { label: 'Contact type', value: rec.contactType },
            { label: 'Product', value: rec.product },
            { label: 'Last updated', value: formatDateTime(rec.activity?.[0]?.at ?? rec.createdAt) },
          ]}
        />

        <SectionNav />

        <div className="detail-cols">
          <div className="detail-cols__main">
            <DetailSection
              title="Contact Association"
              description="The legal entity and business context."
              fields={[
                ['Legal Entity', entityLink],
                ['Product', rec.product],
                ['Contact Type', rec.contactType],
                ['Static Data Filter', dash(rec.staticFilter)],
              ]}
            />
            <DetailSection
              title="Contact Identity"
              description="Who the contact is."
              fields={[
                ['Contact ID', rec.id],
                ['First Name', dash(rec.firstName)],
                ['Last Name', dash(rec.lastName)],
                ['Title', dash(rec.title)],
              ]}
            />
            <DetailSection
              title="Address Information"
              description="Physical location and mailing address."
              fields={[
                ['Address', dash(rec.address), { wide: true }],
                ['City', dash(rec.city)],
                ['State', dash(rec.state)],
                ['Zip Code', dash(rec.zip)],
                ['Country', country ? `${country.iso2} – ${country.name}` : '—'],
              ]}
            />
            <DetailSection
              title="Communication Details"
              description="How to reach the contact."
              fields={[
                ['Phone', dash(rec.phone)],
                ['E-Mail', dash(rec.email)],
                ['Comment', dash(rec.comment), { wide: true }],
              ]}
            />
            <DetailSection
              title="Effective Period"
              description="When this contact is valid."
              fields={[
                ['Effective From', day(rec.effectiveFrom)],
                ['Effective To', rec.effectiveTo ? ddmmyyyy(rec.effectiveTo) : 'Open-ended'],
                ['Created by', dash(rec.createdBy)],
                ['Created', rec.createdAt ? formatDateTime(rec.createdAt) : '—'],
              ]}
            />
          </div>
          <div className="detail-cols__side">
            <RecordActivity items={toTimelineItems(activity, formatDateTime)} />
          </div>
        </div>
      </div>

      <RecordPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={from ? `${entity?.shortName} contacts` : 'Contacts'}
        currentId={rec.id}
        searchPlaceholder="Search contact ID or name…"
        statuses={['Active', 'Inactive']}
        items={set.map((c) => ({ id: c.id, title: contactName(c), subtitle: c.id, meta: `${findEntity(c.entityId)?.shortName ?? ''} · ${c.contactType}`, status: contactStatus(c), search: `${c.id} ${contactName(c)}` }))}
        onSelect={(selectedId) => {
          setPickerOpen(false);
          navigate(contactPath(selectedId, { from }));
        }}
      />
      {dialogs}
    </div>
  );
}
