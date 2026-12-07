import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, History, ListTree, PlusCircle, SearchX, User, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ApprovalBanner from '../components/ApprovalBanner.jsx';
import LinkTile, { LinkTiles } from '../components/LinkTile.jsx';
import RecordHero from '../components/RecordHero.jsx';
import SectionNav from '../components/SectionNav.jsx';
import RecordNav from '../components/RecordNav.jsx';
import RecordPicker from '../components/RecordPicker.jsx';
import DetailSection from '../components/DetailSection.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { displayCount, domainByName, domainStore, domainType, useDomainState } from '../data/domains.js';
import { formatDateTime } from '../utils/format.js';
import { DM_BASE } from './DomainRegistryPage.jsx';
import './DomainPages.css';

export const CHANGE_BASE = `${DM_BASE}/change-history`;
const dash = (v) => (v && v !== '—' ? v : '—');

// One entry from the Audit trail as a normal details page. Pending changes can be approved or rejected here.
export default function ChangeDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { history } = useDomainState();
  const [pickerOpen, setPickerOpen] = useState(false);

  const index = history.findIndex((h) => h.id === id);
  const change = history[index];
  const prev = history[index - 1];
  const next = history[index + 1];
  const goTo = (h) => navigate(`${CHANGE_BASE}/${h.id}`);

  if (!change) {
    return (
      <div className="dm-page">
        <PageHeader backTo={CHANGE_BASE} title="Change" />
        <Panel>
          <EmptyState icon={SearchX} title="Change not found" description="Go back to Audit to pick another." />
        </Panel>
      </div>
    );
  }

  const domain = domainByName(change.domain);
  const pending = change.status === 'Pending approval';
  const decided = change.approvedBy && change.approvedBy !== '—';
  const decidedAt = change.decidedAt ?? change.at;

  // Shape the entry like an approval-store record so the shared banner can show Approve / Reject
  const record = {
    id: change.id,
    status: change.status,
    pending: pending ? { type: 'edit', by: change.madeBy, at: change.at, changes: [{ field: change.action, from: dash(change.before), to: dash(change.after) }] } : null,
    activity: change.status === 'Rejected' ? [{ action: 'Rejected', by: change.approvedBy, at: decidedAt, note: change.comment }] : [],
  };

  const activity = [
    change.status === 'Applied' && decided && { key: 'decided', icon: CheckCircle2, tone: 'success', title: 'Approved', at: decidedAt, time: formatDateTime(decidedAt), by: change.approvedBy, note: change.comment || undefined },
    change.status === 'Rejected' && { key: 'decided', icon: XCircle, tone: 'danger', title: 'Rejected', at: decidedAt, time: formatDateTime(decidedAt), by: change.approvedBy, note: change.comment || undefined },
    { key: 'made', icon: PlusCircle, tone: 'neutral', title: pending || decided ? 'Submitted for approval' : 'Change made', at: change.at, time: formatDateTime(change.at), by: change.madeBy, note: change.reason || undefined },
  ].filter(Boolean);

  return (
    <div className="dm-page">
      <PageHeader
        backTo={CHANGE_BASE}
        title="Change"
        subtitle={
          <RecordNav
            label="All changes"
            index={index}
            total={history.length}
            onOpenList={() => setPickerOpen(true)}
            onPrev={prev && (() => goTo(prev))}
            onNext={next && (() => goTo(next))}
          />
        }
      />

      <ApprovalBanner record={record} name={`${change.action} on ${change.domain}`} subject="change" store={domainStore} />

      <div className="detail-body" key={change.id}>
        <RecordHero
          visual={<History size={26} />}
          tag={change.action}
          title={change.domain}
          subtitle={dash(change.value) === '—' ? undefined : change.value}
          status={change.status}
          watermark={History}
          highlights={[
            { icon: User, text: `User ${change.madeBy}` },
            { icon: Clock, text: formatDateTime(change.at) },
            decided && { icon: CheckCircle2, text: `${change.status === 'Rejected' ? 'Rejected' : 'Approved'} by ${change.approvedBy}` },
          ].filter(Boolean)}
        />

        <SectionNav />

        <div className="detail-cols">
          <div className="detail-cols__main">
            <DetailSection
              title="Change details"
              description="What changed, who made it and who reviewed it."
              fields={[
                ['Domain', change.domain],
                ['Value', dash(change.value)],
                ['Action', change.action],
                ['Status', <StatusPill key="s" status={change.status} />],
                ['User', change.madeBy],
                ['Date & time', formatDateTime(change.at)],
                ['Approved by', dash(change.approvedBy)],
                ...(change.reason ? [['Reason for the change', change.reason, { wide: true }]] : []),
                [change.status === 'Rejected' ? 'Reason for rejection' : 'Approver’s comment', change.comment || (pending ? 'Not reviewed yet.' : 'No comment.'), { wide: true }],
              ]}
            />

            <DetailSection title="Before and after" description="The value before this change and what it became.">
              <div className="hist-diff">
                <div>
                  <small>Before</small>
                  <span>{dash(change.before)}</span>
                </div>
                <ArrowRight size={16} />
                <div>
                  <small>After</small>
                  <b>{dash(change.after)}</b>
                </div>
              </div>
            </DetailSection>

            {domain && (
              <DetailSection title="Linked reference data" description="The domain this change belongs to. Open it to see or change its values.">
                <LinkTiles>
                  <LinkTile
                    to={`${DM_BASE}/domains-values?domain=${encodeURIComponent(domain.id)}`}
                    icon={<ListTree size={18} />}
                    label="Domain"
                    title={domain.name}
                    meta={`${displayCount(domain).toLocaleString('en-US')} values · ${domainType(domain)}`}
                  />
                </LinkTiles>
              </DetailSection>
            )}
          </div>

          <div className="detail-cols__side">
            <RecordActivity items={activity} />
          </div>
        </div>
      </div>

      <RecordPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Change history"
        currentId={change.id}
        searchPlaceholder="Search domain, value or action…"
        statuses={['Applied', 'Pending approval', 'Rejected']}
        items={history.map((h) => ({
          id: h.id,
          title: h.domain,
          subtitle: `${h.action}${dash(h.value) === '—' ? '' : ` · ${h.value}`}`,
          meta: formatDateTime(h.at),
          status: h.status,
          search: `${h.domain} ${h.value} ${h.action} ${h.madeBy}`,
        }))}
        onSelect={(selectedId) => {
          setPickerOpen(false);
          navigate(`${CHANGE_BASE}/${selectedId}`);
        }}
      />
    </div>
  );
}
