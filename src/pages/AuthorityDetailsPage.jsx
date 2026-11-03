import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { KeyRound, LayoutGrid, SearchX, ShieldCheck, Users } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SearchField from '../components/SearchField.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import AdminStagedBar from '../components/AdminStagedBar.jsx';
import DataTable from '../components/DataTable.jsx';
import { AUTHORITIES, findAuthority } from '../data/authorityRegistry.js';
import { AUTHORITIES_BASE, ROLES_BASE } from '../data/adminAccess.js';
import { liveRoles, useSystemRoles } from '../data/systemRoles.js';
import { approvedAuthorityRows, useRoleAuthorities } from '../data/roleAuthorities.js';
import { usersWithRole, useUsers } from '../data/users.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './AdminViewPages.css';

const authorityPath = (code) => `${AUTHORITIES_BASE}/${encodeURIComponent(code)}`;

// Read-only view of one authority: what it is, which module it belongs to and the privileges it offers.
// The registry carries no dates yet, so there are no Created / Last updated cards.
export default function AuthorityDetailsPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const listRef = useRef(null);
  const authority = findAuthority(code);
  useSystemRoles();
  useRoleAuthorities();
  useUsers();
  // the live roles holding this authority, with the privileges each was given (approved)
  const holders = liveRoles()
    .map((r) => ({ role: r, grant: approvedAuthorityRows(r.id).find((g) => g.code === code) }))
    .filter((h) => h.grant)
    .map(({ role, grant }) => ({ id: role.id, name: role.name, users: usersWithRole(role.id).length, privileges: grant.privileges }));

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return AUTHORITIES.filter((a) => !s || `${a.name} ${a.code}`.toLowerCase().includes(s));
  }, [q]);

  // keep the open authority in view in the left list
  useEffect(() => {
    const ul = listRef.current;
    const item = ul?.querySelector('[aria-current="true"]');
    if (!ul || !item) return;
    const box = ul.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    if (r.top < box.top || r.bottom > box.bottom) ul.scrollTop += r.top - box.top - (box.height - r.height) / 2;
  }, [code]);

  if (!authority) {
    return (
      <div className="admin-page">
        <PageHeader backTo={AUTHORITIES_BASE} title="Authority" />
        <AdminStagedBar />
        <Panel>
          <EmptyState icon={SearchX} title="Authority not found" description="There’s no authority with this code. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <PageHeader backTo={AUTHORITIES_BASE} title="Authority" />
      <AdminStagedBar />

      <div className="country-split">
        <aside className="country-mini" aria-label="Authorities">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search authorities…" className="picker__search" />
          </div>
          <ul className="country-mini__list" ref={listRef}>
            {list.map((a) => {
              const current = a.code === authority.code;
              return (
                <li key={a.code}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(authorityPath(a.code))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{a.name}</span>
                    </span>
                    <span className="picker__subtitle admin-mini__sub">{a.code}</span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No authorities match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={authority.code}>
          <RecordHero visual={<ShieldCheck size={24} strokeWidth={1.7} />} tag={authority.code} title={authority.name} subtitle={authority.description} />

          <div className="authority-facts">
            <FactCards
              facts={[
                { label: 'Module', value: authority.module, icon: LayoutGrid, tone: 'blue' },
                { label: 'Operational privileges', value: authority.privileges.length, icon: KeyRound, tone: 'purple' },
                { label: 'System roles', value: holders.length, icon: Users, tone: 'green' },
              ]}
            />
          </div>

          <DetailSection
            title="Authority Information"
            fields={[
              ['Code', authority.code],
              ['Name', authority.name],
              ['Description', authority.description],
              ['Module', authority.module],
            ]}
          />

          <DetailSection title={`Operational Privileges (${authority.privileges.length})`}>
            <ul className="privilege-chips">
              {authority.privileges.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </DetailSection>

          <DetailSection title={`System Roles (${holders.length})`}>
            <DataTable
              columns={[
                {
                  key: 'name',
                  header: 'System Role',
                  sortable: true,
                  render: (h) => (
                    <Link to={`${ROLES_BASE}/${h.id}`} className="cell-link">
                      {h.name}
                    </Link>
                  ),
                },
                { key: 'users', header: 'Users', sortable: true, render: (h) => <span className="num">{h.users}</span> },
                { key: 'privileges', header: 'Privileges Given', wrap: true, render: (h) => (h.privileges.length === authority.privileges.length ? 'All privileges' : h.privileges.join(', ')) },
              ]}
              rows={holders}
              pageSize={10}
              compact
              empty={<EmptyState icon={Users} title="No role holds this authority" description="Give it to a role from that role’s Configure Authorities." />}
            />
          </DetailSection>
          {/* a catalogue entry has no change history of its own: the panel holds comments and emails */}
          <RecordActivity items={[]} />
        </div>
      </div>
    </div>
  );
}
