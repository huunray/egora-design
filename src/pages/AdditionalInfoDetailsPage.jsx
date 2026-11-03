import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MoreHorizontal, Pencil, SearchX, Tags } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import Button from '../components/Button.jsx';
import FactCards from '../components/FactCard.jsx';
import RecordHero from '../components/RecordHero.jsx';
import DetailSection from '../components/DetailSection.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { findAttribute, findAttributeType, processingOrgText } from '../data/additionalInfo.js';
import { findEntity, useLegalEntities } from '../data/legalEntities.js';
import useAdditionalInfoActions, { AI_BASE, aiPath } from '../hooks/useAdditionalInfoActions.jsx';
import { CAN_MANAGE_ENTITIES, LE_BASE } from '../hooks/useEntityActions.jsx';
import { formatDateTime } from '../utils/format.js';
import './LegalEntityPages.css';

export default function AdditionalInfoDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  useLegalEntities();
  const from = params.get('from') && findEntity(params.get('from')) ? params.get('from') : '';
  const backTo = from ? `${LE_BASE}/${from}#attributes` : AI_BASE;
  const { itemsFor, dialogs } = useAdditionalInfoActions({ from, includeView: false, onDeleted: () => navigate(backTo, { replace: true }) });
  const rec = findAttribute(id);

  if (!rec) {
    return (
      <div className="le-page">
        <PageHeader backTo={AI_BASE} title="Additional Information" />
        <Panel>
          <EmptyState icon={SearchX} title="Record not found" description="It may have been recycled. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const entity = findEntity(rec.entityId);
  const type = findAttributeType(rec.attributeType);
  const org = processingOrgText(rec.processingOrg);
  const entityLink = entity && (
    <Link key="e" className="cell-link" to={`${LE_BASE}/${entity.id}`}>
      {entity.shortName} <small className="muted">— {entity.fullName}</small>
    </Link>
  );
  // seeded records carry no history, so the timeline shows who created them and when
  const activity = rec.activity?.length ? rec.activity : [{ id: 'c', action: 'Created record', by: rec.createdBy, at: rec.createdAt }];

  return (
    <div className="le-page">
      <PageHeader
        backTo={backTo}
        title="Additional Information"
        subtitle={rec.id}
        actions={
          <>
            {from && (
              <Button variant="outline" block={false} onClick={() => navigate(backTo)}>
                <ArrowLeft size={15} />
                Back to Legal Entity
              </Button>
            )}
            {CAN_MANAGE_ENTITIES && (
              <Button variant="outline" block={false} onClick={() => navigate(aiPath(rec.id, { from, edit: true }))}>
                <Pencil size={15} />
                Edit
              </Button>
            )}
            <Menu label={`Actions for ${rec.id}`} triggerClassName="page-more" trigger={<MoreHorizontal size={18} />} items={itemsFor(rec).filter((i) => i.label !== 'View Details')} />
          </>
        }
      />

      <div className="detail-body" key={rec.id}>
        <RecordHero
          visual={<Tags size={26} strokeWidth={1.7} />}
          tag={rec.id}
          title={`${rec.attributeType} · ${rec.attributeValue}`}
          subtitle={entity && <div className="le-hero-sub"><span>{entity.shortName} — {entity.fullName}</span></div>}
          watermark={Tags}
          highlights={[{ icon: Tags, text: `Role ${rec.role}` }, { icon: Tags, text: `Processing org ${org}` }, { icon: Tags, text: rec.attributeType }]}
        />

        <FactCards
          facts={[
            { label: 'Legal entity', value: entity?.shortName ?? '—' },
            { label: 'Attribute type', value: rec.attributeType },
            { label: 'Processing organization', value: org },
            { label: 'Record ID', value: rec.id },
          ]}
        />

        <div className="detail-cols">
          <div className="detail-cols__main">
            <DetailSection
              title="Additional Information Details"
              description="What is recorded, for whom, and where it applies."
              fields={[
                ['ID', rec.id],
                ['Legal Entity', entityLink],
                ['Role', rec.role],
                ['Processing Organization', org],
                ['Attribute Group', rec.attributeGroup || '—'],
                ['Type', type ? `${type.code} — ${type.description}` : rec.attributeType],
                ['Value', <b key="v" className="num">{rec.attributeValue}</b>, { wide: true }],
                ['Created by', rec.createdBy],
                ['Created', formatDateTime(rec.createdAt)],
              ]}
            />
          </div>
          <div className="detail-cols__side">
            <RecordActivity items={toTimelineItems(activity, formatDateTime)} />
          </div>
        </div>
      </div>
      {dialogs}
    </div>
  );
}
