import { useMemo, useState } from 'react';
import { KeyRound, SearchX } from 'lucide-react';
import Panel from '../components/Panel.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { ALL } from '../components/FilterSelect.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Callout from '../components/Callout.jsx';
import Modal from '../components/Modal.jsx';
import Button from '../components/Button.jsx';
import Checkbox from '../components/Checkbox.jsx';
import { AUTHORITIES, MODULES, PRIVILEGES } from '../data/authorityRegistry.js';
import '../components/ToggleField.css';
import './RolePages.css';

const sameSet = (a = [], b = []) => a.length === b.length && a.every((x) => b.includes(x));
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** What changed between two grant lists: { added, changed, removed } (counts). */
export function grantSummary(before = [], after = []) {
  const b = new Map(before.map((g) => [g.key, g.privileges]));
  const a = new Map(after.map((g) => [g.key, g.privileges]));
  let added = 0;
  let changed = 0;
  let removed = 0;
  a.forEach((privileges, key) => {
    if (!b.has(key)) added += 1;
    else if (!sameSet(b.get(key), privileges)) changed += 1;
  });
  b.forEach((_, key) => {
    if (!a.has(key)) removed += 1;
  });
  return { added, changed, removed, total: added + changed + removed };
}

/**
 * Operational Privileges: ALL + the 13 privileges. Save stays disabled until at least one is ticked;
 * Cancel assigns nothing.
 */
function PrivilegesModal({ authority, initial, onCancel, onSave }) {
  const [ticks, setTicks] = useState(() => new Set(initial));
  const all = PRIVILEGES.every((p) => ticks.has(p));
  const toggle = (p) =>
    setTicks((s) => {
      const next = new Set(s);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });

  return (
    <Modal
      open
      onClose={onCancel}
      size="md"
      icon={KeyRound}
      title="Operational Privileges"
      description={`${authority.name} · ${authority.code}`}
      actions={
        <>
          <Button variant="neutral" block={false} onClick={onCancel}>
            Cancel
          </Button>
          <Button block={false} disabled={ticks.size === 0} title={ticks.size === 0 ? 'Tick at least one privilege' : undefined} onClick={() => onSave(PRIVILEGES.filter((p) => ticks.has(p)))}>
            Save
          </Button>
        </>
      }
    >
      <div className="role-privs">
        <div className="role-privs__all">
          <Checkbox label="ALL" checked={all} onChange={() => setTicks(all ? new Set() : new Set(PRIVILEGES))} />
        </div>
        <div className="role-privs__grid">
          {PRIVILEGES.map((p) => (
            <Checkbox key={p} label={p} checked={ticks.has(p)} onChange={() => toggle(p)} />
          ))}
        </div>
      </div>
    </Modal>
  );
}

/**
 * Configure Authorities, shown in place on a role's view page (the page owns Save / Cancel in its header).
 * Lists every registered authority with an Access switch and its privileges. `grants` is the working copy,
 * `baseline` what it started from (the staged grants, or the approved ones). Grants for codes outside the
 * registry are left untouched; wildcards live elsewhere on the record and are never changed here.
 */
export default function RoleAuthorityConfig({ grants, baseline, onChange }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(ALL);
  const [access, setAccess] = useState(ALL);
  const [config, setConfig] = useState(ALL);
  const [editing, setEditing] = useState(null); // { authority, initial, adding }

  const byKey = useMemo(() => new Map(grants.map((g) => [g.key, g])), [grants]);
  // the list only depends on the grants while an Access / Configuration filter is on, so paging survives a toggle
  const grantsForFilter = access !== ALL || config !== ALL ? byKey : null;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AUTHORITIES.filter((a) => {
      const g = grantsForFilter?.get(a.code);
      if (category !== ALL && a.module !== category) return false;
      if (access !== ALL && (access === 'Enabled') !== Boolean(g)) return false;
      if (config !== ALL && (config === 'Configured') !== Boolean(g?.privileges.length)) return false;
      return !q || a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q);
    });
  }, [query, category, access, config, grantsForFilter]);

  const summary = grantSummary(baseline, grants);

  const switchOff = (code) => onChange(grants.filter((g) => g.key !== code));
  const savePrivileges = (privileges) => {
    const { authority, adding } = editing;
    onChange(adding ? [...grants, { key: authority.code, privileges }] : grants.map((g) => (g.key === authority.code ? { ...g, privileges } : g)));
    setEditing(null);
  };

  const columns = [
    { key: 'code', header: 'Authority Code', sortable: true, render: (a) => <b className="ref">{a.code}</b> },
    { key: 'name', header: 'Authority Name', sortable: true },
    { key: 'module', header: 'Category', sortable: true },
    {
      key: 'access',
      header: 'Access',
      render: (a) => {
        const on = byKey.has(a.code);
        return (
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label={`Access to ${a.name}`}
            className={`toggle${on ? ' is-on' : ''}`}
            onClick={() => (on ? switchOff(a.code) : setEditing({ authority: a, initial: [], adding: true }))}
          >
            <span className="toggle__knob" />
          </button>
        );
      },
    },
    {
      key: 'configuration',
      header: 'Configuration',
      render: (a) => {
        const g = byKey.get(a.code);
        if (!g) return <span className="muted">Not configured</span>;
        return (
          <button type="button" className="code-link role-privs-btn" onClick={() => setEditing({ authority: a, initial: g.privileges, adding: false })}>
            {plural(g.privileges.length, 'privilege')}
          </button>
        );
      },
    },
  ];

  const enabled = AUTHORITIES.filter((a) => byKey.has(a.code)).length;

  return (
    <>
      {summary.total > 0 && (
        <Callout tone="warning" title={`Not staged yet — ${summary.added} added · ${summary.changed} changed · ${summary.removed} removed`}>
          Save to stage this configuration, or Cancel to drop it.
        </Callout>
      )}

      <Panel title="Configure Authorities">
        <TableToolbar
          search={query}
          onSearch={setQuery}
          searchPlaceholder="Search by code or name…"
          filters={[
            { key: 'category', label: 'Category', allLabel: 'All', value: category, options: MODULES, onChange: setCategory },
            { key: 'access', label: 'Access', allLabel: 'All', value: access, options: ['Enabled', 'Disabled'], onChange: setAccess },
            { key: 'config', label: 'Configuration', allLabel: 'All', value: config, options: ['Configured', 'Unconfigured'], onChange: setConfig },
          ]}
        />
        <p className="role-count">
          {rows.length === AUTHORITIES.length ? <><b>{AUTHORITIES.length}</b> authorities</> : <><b>{rows.length}</b> of {AUTHORITIES.length} authorities</>} · <b>{enabled}</b> enabled
        </p>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey="code"
          pageSize={25}
          compact
          empty={<EmptyState icon={SearchX} title="No matching authorities" description="Try a different code or name, or clear the filters." />}
        />
      </Panel>

      {editing && <PrivilegesModal authority={editing.authority} initial={editing.initial} onCancel={() => setEditing(null)} onSave={savePrivileges} />}
    </>
  );
}
