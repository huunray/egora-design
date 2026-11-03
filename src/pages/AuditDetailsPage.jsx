import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRightCircle, CalendarClock, Download, FileClock, History, SearchX, Tag, TextCursorInput, UserRound } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Button from '../components/Button.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import AuditActivity from '../components/AuditActivity.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import { AdminLock } from '../components/AdminLayout.jsx';
import { useToast } from '../components/Toast.jsx';
import { exportObjectHistory, historyOf, useAuditTrail, utcStamp } from '../data/auditTrail.js';
import { AUDIT_BASE, CAN_VIEW_AUDIT_TRAIL } from '../data/adminAccess.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './AdminViewPages.css';

const auditPath = (id) => `${AUDIT_BASE}/${encodeURIComponent(id)}`;
const KIND_LABEL = { Created: 'Record created', Updated: 'Updated by a user', System: 'Automatic (system)' };

// an empty value is shown as such — never filled in
const valueOrEmpty = (v) => v || <span className="audit-empty-value">Empty</span>;

// Read-only view of one audited change (one field of one object), with the object's whole history. All times UTC.
export default function AuditDetailsPage() {
  if (!CAN_VIEW_AUDIT_TRAIL) return <AdminLock title="Manage Audit" />;
  return <AuditRecord />;
}

function AuditRecord() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const all = useAuditTrail();
  const [q, setQ] = useState('');
  const listRef = useRef(null);
  const row = all.find((r) => r.id === id);

  // newest first, like the table
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return [...all]
      .sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id))
      .filter((r) => !s || [r.id, r.objectType, r.objectId, r.name, r.field, r.user, utcStamp(r.at)].some((v) => String(v).toLowerCase().includes(s)));
  }, [all, q]);

  // the object's whole history; `all` changes whenever a new change is recorded
  const history = useMemo(() => (row && all ? historyOf(row.objectType, row.objectId) : []), [row, all]);

  // keep the open record in view in the left list
  useEffect(() => {
    const ul = listRef.current;
    const item = ul?.querySelector('[aria-current="true"]');
    if (!ul || !item) return;
    const box = ul.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    if (r.top < box.top || r.bottom > box.bottom) ul.scrollTop += r.top - box.top - (box.height - r.height) / 2;
  }, [id]);

  if (!row) {
    return (
      <div className="admin-page">
        <PageHeader backTo={AUDIT_BASE} title="Audit Record" />
        <AdminStagedBar />
        <Panel>
          <EmptyState icon={SearchX} title="Audit record not found" description="There’s no audit record with this id. Go back to Manage Audit to pick another." />
        </Panel>
      </div>
    );
  }

  const stamp = `${utcStamp(row.at)} UTC`;
  const exportHistory = () => {
    const count = exportObjectHistory(row.objectType, row.objectId);
    toast(`Exported the history of ${row.objectType} ${row.objectId} — ${count} change${count === 1 ? '' : 's'}`);
  };

  return (
    <div className="admin-page">
      <PageHeader
        backTo={AUDIT_BASE}
        title="Audit Record"
        actions={
          <Button block={false} variant="neutral" className="btn--sm" onClick={exportHistory}>
            <Download size={14} />
            Export history
          </Button>
        }
      />
      <AdminStagedBar />

      <div className="country-split">
        <aside className="country-mini" aria-label="Audit records">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search audit records…" className="picker__search" />
          </div>
          <ul className="country-mini__list" ref={listRef}>
            {list.map((r) => {
              const current = r.id === row.id;
              return (
                <li key={r.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(auditPath(r.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">
                        {r.objectType} · {r.name}
                      </span>
                    </span>
                    <span className="picker__subtitle admin-mini__sub">
                      {r.field} · {r.user} · {utcStamp(r.at)}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No audit records match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={row.id}>
          <RecordHero visual={<FileClock size={24} strokeWidth={1.7} />} tag={row.objectId} title={row.name} subtitle={row.objectType} />

          <div className="audit-facts">
            <FactCards
              facts={[
                { label: 'Object name', value: row.objectType, icon: Tag, tone: 'purple' },
                { label: 'Field name', value: row.field, icon: TextCursorInput, tone: 'blue' },
                { label: 'User', value: row.user, icon: UserRound, tone: 'green' },
                { label: 'Date/Time (UTC)', value: utcStamp(row.at), icon: CalendarClock, tone: 'amber' },
                { label: 'Old value', value: row.oldValue || '—', icon: History, tone: 'blue' },
                { label: 'New value', value: row.newValue || '—', icon: ArrowRightCircle, tone: 'green' },
              ]}
            />
          </div>

          <DetailSection
            title="Change Information"
            fields={[
              ['Id', <span className="admin-code">{row.id}</span>],
              ['Object Name', row.objectType],
              ['Id Value', row.objectId],
              ['Name', row.name],
              ['Field Name', row.field],
              ['Change', KIND_LABEL[row.kind] ?? row.kind],
              ['Old Value', <span className="audit-value">{valueOrEmpty(row.oldValue)}</span>],
              ['New Value', <span className="audit-value">{valueOrEmpty(row.newValue)}</span>],
              ['User', row.user],
              // a change is written once and never edited: its Date/Time is both created and last updated
              ['Created', stamp],
              ['Last updated', stamp],
            ]}
          />

          <Panel title="Activity" count={history.length}>
            <AuditActivity items={history} currentId={row.id} linkTo={auditPath} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
