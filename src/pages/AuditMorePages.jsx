import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Download, Eye, FileWarning, Link2, Link2Off, Lock, MailWarning, Plus, ScanSearch, SearchX, ShieldCheck, TriangleAlert, XCircle } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import DetailSection from '../components/DetailSection.jsx';
import EmptyState from '../components/EmptyState.jsx';
import SearchSelectField from '../components/SearchSelectField.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import StatusPill from '../components/StatusPill.jsx';
import TableToolbar from '../components/TableToolbar.jsx';
import { useToast } from '../components/Toast.jsx';
import SignedExportModal, { buildExport } from '../components/SignedExport.jsx';
import { ActivityFor, ActorIcon, AuditDesk, ChangeTable, ClassTag, FindingFields, FindingPanel, FindingStatus, FlagTag, Outcome, ReasonDialog, Ref, Two, exportFinding, hasTrail, pageTitle, rowMenu, sn, useDesk, Wait, useFindingForm, useRaised } from '../components/AuditBits.jsx';
import { SAVED_QUERIES, SEVERITY_TONE, auditPath, fDay, fSpan, fStamp, fTime, fWeekday, minsBetween, nowIso, plural } from '../data/audit/config.js';
import { CLASSES, audit, myName, myRole, batchRun, changedFields, coverage, daySeals, eodBlockedByAudit, eventById, flagOf, flagState, isChanged, isUnknown, moduleOf, newestFirst, oldestFirst, outcomeOf, recordOf, records, sealOf, useAudit, waitOf } from '../data/audit/store.js';
import { OPS_BASE } from '../data/eodOps.js';
import { INSTITUTION } from '../data/mockData.js';

/* Audit: Transaction Trace, Integration Ledger, Batch Audit, Integrity, Coverage Register, Exports and Reports, Findings (AUDIT.md §9, §12–§17). */

const blank = (title) => <EmptyState icon={SearchX} title={title} />;
const has = (q, ...vals) => !q.trim() || vals.some((v) => String(v ?? '').toLowerCase().includes(q.trim().toLowerCase()));

/* ---------- transaction trace ---------- */
function Trace() {
  const s = useAudit();
  const desk = useDesk();
  const [params, setParams] = useSearchParams();
  const ids = useMemo(() => {
    const map = new Map();
    s.events.filter(hasTrail).forEach((e) => map.set(e.technical.correlation, [...(map.get(e.technical.correlation) ?? []), e]));
    return [...map.entries()].filter(([, list]) => list.length > 1).sort((a, b) => b[1].length - a[1].length);
  }, [s.events]);
  const [id, list] = ids.find(([k]) => k === params.get('id')) ?? ids[0];
  const hops = oldestFirst(list);
  const days = [...new Set(hops.map((e) => e.at.slice(0, 10)))];
  const start = new Date(hops[0].at).getTime();
  const span = Math.max(1, new Date(hops.at(-1).at).getTime() - start);
  const hours = Math.round(minsBetween(hops[0].at, hops.at(-1).at) / 60);
  return (
    <>
      <PageHeader title={pageTitle('trace')} />
      <Panel>
        <div className="adt-pad adt-trace__pick">
          <SearchSelectField label="Correlation Id" value={id} options={ids.map(([k, l]) => ({ value: k, label: k, meta: `${l[0].record.ref}${l[0].record.name ? ` · ${l[0].record.name}` : ''}` }))} onChange={(v) => setParams({ id: v }, { replace: true })} />
        </div>
      </Panel>
      <Panel title={<span><span className="adt-mono">{id}</span>{` · ${plural(hops.length, 'hop')} · ${hours} h end to end`}</span>}>
        <div className="adt-line adt-line--trace">
          {days.map((d) => (
            <section key={d}>
              <h3>{fWeekday(d)}</h3>
              <ul>
                {hops
                  .filter((e) => e.at.startsWith(d))
                  .map((e) => {
                    const i = hops.indexOf(e);
                    const flag = flagOf(s, e);
                    return (
                      <li key={e.id}>
                        <button type="button" onClick={() => desk.open(e.id)}>
                          <time>{fTime(e.at)}</time>
                          <ActorIcon kind={e.who.kind} bad={isUnknown(e) || Boolean(flag)} />
                          <span className="adt-two">
                            <b>
                              {e.text}
                              {flag && <FlagTag flag={flag} />}
                            </b>
                            <small className="adt-hop__where">{[e.who.name, moduleOf(e), e.technical.action, CLASSES[e.kind]].join(' · ')}</small>
                            <Wait s={s} e={e} />
                          </span>
                          <span className={`adt-hop__bar${isUnknown(e) ? ' is-bad' : ''}`} title={`${Math.round(((new Date(e.at).getTime() - start) / span) * 100)}% of the way`}>
                            <i style={{ width: `${Math.max(2, ((new Date(e.at).getTime() - start) / span) * 100)}%` }} />
                          </span>
                          <span className="adt-hop__step">
                            <b>Hop {i + 1}</b>
                            <small>{i ? `+${fSpan(minsBetween(hops[i - 1].at, e.at))}` : 'Start'}</small>
                          </span>
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>
      </Panel>
    </>
  );
}
export const AuditTracePage = () => (
  <AuditDesk page="Transaction Trace">
    <Trace />
  </AuditDesk>
);

/* ---------- integration ledger ---------- */
function Ledger() {
  const s = useAudit();
  const desk = useDesk();
  const [q, setQ] = useState('');
  const rows = useMemo(() => newestFirst(s.events.filter((e) => e.kind === 'integration' && has(q, e.text, e.who.name, e.record.ref, e.technical.action, e.technical.correlation, e.context))), [s.events, q]);
  const settled = (e) => !isUnknown(e) || e.resolvedBy;
  return (
    <>
      <PageHeader title={pageTitle('ledger')} />
      <div className="adt-rule">
        <ShieldCheck size={16} />
        Unknown is a recorded outcome. Nothing about money is allowed to simply disappear from the trail.
      </div>
      <Panel>
        <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search action, system, reference or correlation" />
        <DataTable
          pageSize={10}
          rows={rows}
          onRowClick={(e) => desk.open(e.id)}
          empty={blank('Nothing matches')}
          columns={[
            sn,
            { key: 'at', header: 'When', render: (e) => <Two main={fDay(e.at)} sub={fTime(e.at)} /> },
            { key: 'act', header: 'Action', render: (e) => <Two mono main={e.technical.action} sub={e.who.name} /> },
            { key: 'ref', header: 'Counterparty / ref', render: (e) => <Ref rec={e.record} /> },
            { key: 'out', header: 'Outcome', render: (e) => <StatusPill tone={settled(e) ? 'green' : 'amber'} label={settled(e) ? 'Success' : 'Unknown'} /> },
            {
              key: 'det',
              header: 'Detail',
              wrap: true,
              render: (e) => {
                const w = waitOf(s, e);
                return (
                  <span className="adt-two adt-what">
                    <b>{e.text}</b>
                    {e.context && <small>{e.context}</small>}
                    {w && <small className={w.late ? 'adt-bad' : undefined}>{w.text}</small>}
                  </span>
                );
              },
            },
            { key: 'cor', header: 'Correlation', render: (e) => <span className="adt-mono">{e.technical.correlation}</span> },
          ]}
        />
      </Panel>
    </>
  );
}
export const AuditLedgerPage = () => (
  <AuditDesk page="Integration Ledger">
    <Ledger />
  </AuditDesk>
);

/* ---------- batch audit ---------- */
const RESULT_TONE = { passed: 'green', blocked: 'red', overridden: 'amber', 'not recorded': 'slate' };
function Batch() {
  const s = useAudit();
  const desk = useDesk();
  const navigate = useNavigate();
  const run = batchRun(s);
  if (!run) return <PageHeader title={pageTitle('batch')} />;
  const clean = run.checks.every((c) => c.result === 'passed');
  return (
    <>
      <PageHeader
        title={pageTitle('batch')}
        actions={
          <Button block={false} variant="outline" onClick={() => navigate(OPS_BASE)}>
            Open End of Day
            <ArrowRight size={15} />
          </Button>
        }
      />
      <Panel
        title={
          <span className="adt-tags">
            {`End of Day for ${fDay(run.date)}`}
            <StatusPill tone={clean ? 'green' : 'amber'} label={clean ? 'clean · no override' : 'needs a look'} />
          </span>
        }
      >
        <ul className="adt-checks">
          {run.checks.map((c) => (
            <li key={c.id}>
              <span className={`adt-checks__ico is-${RESULT_TONE[c.result]}`}>{c.result === 'passed' ? <CheckCircle2 size={18} /> : c.result === 'not recorded' ? <AlertTriangle size={18} /> : <XCircle size={18} />}</span>
              <Two main={c.label} sub={c.ev ? `${c.ev.text} · ${fStamp(c.ev.at)}` : c.id === 'over' ? 'No override event in this run' : 'No event in this run'} />
              <StatusPill tone={RESULT_TONE[c.result]} label={c.result} />
              {c.ev ? (
                <button type="button" className="adt-link" onClick={() => desk.open(c.ev.id)}>
                  {c.ev.id}
                </button>
              ) : (
                <span className="muted">—</span>
              )}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Events in This Run" count={run.events.length}>
        <DataTable
          pageSize={10}
          rows={run.events}
          onRowClick={(e) => desk.open(e.id)}
          columns={[
            sn,
            { key: 'at', header: 'When', render: (e) => <Two main={fDay(e.at)} sub={fTime(e.at)} /> },
            { key: 'text', header: 'Action', wrap: true, render: (e) => <span className="adt-two adt-what"><b>{e.text}</b><small className="adt-mono">{e.technical.action}</small></span> },
            { key: 'auth', header: 'Authority', wrap: true, render: (e) => e.authority },
            { key: 'out', header: 'Outcome', render: (e) => <Outcome e={e} /> },
          ]}
        />
      </Panel>
    </>
  );
}
export const AuditBatchPage = () => (
  <AuditDesk page="Batch Audit">
    <Batch />
  </AuditDesk>
);

/* ---------- integrity ---------- */
const CHAIN_SIZE = 10;
const short = (h) => (h ? `${h.slice(0, 10)}…${h.slice(-6)}` : '—');
function Integrity() {
  const s = useAudit();
  const desk = useDesk();
  const navigate = useNavigate();
  const toast = useToast();
  const [clearing, setClearing] = useState(false);
  const { blocked } = eodBlockedByAudit();
  const { check } = s;
  const bad = check.links.filter((l) => !l.ok);
  const days = daySeals(s);
  // the chain is shown newest last; "Go to the broken link" opens the page that holds it
  const [goto, setGoto] = useState(null);
  const chain = useMemo(() => (goto ? [...check.links.filter((l) => l.id === goto), ...check.links.filter((l) => l.id !== goto)] : check.links).map((l) => ({ ...l, key: l.id })), [check, goto]);
  const status = (l) => (s.flags[l.id] && s.flags[l.id].status !== 'Not reviewed' ? s.flags[l.id].status : 'Not reviewed');
  return (
    <>
      <PageHeader
        title={pageTitle('integrity')}
        actions={
          <>
            <Button
              block={false}
              variant="neutral"
              onClick={() => {
                setGoto(null);
                audit.tamper(!s.tampered);
              }}
            >
              {s.tampered ? 'Undo Tamper' : 'Simulate Tampering'}
            </Button>
            <Button
              block={false}
              onClick={() => {
                const ok = audit.verify();
                toast(ok ? 'Chain intact' : 'Chain broken', ok ? {} : { tone: 'warning' });
              }}
            >
              <ShieldCheck size={15} />
              Verify Whole Chain
            </Button>
          </>
        }
      />
      <section className={`adt-result${check.ok ? '' : ' is-bad'}`} role="status">
        {check.ok ? <Link2 size={20} /> : <Link2Off size={20} />}
        <p>
          <b>{check.ok ? 'Chain intact' : `Chain broken at ${check.firstBad}`}</b>
          {check.ok ? `${plural(check.count, 'event')} verified; every link matches; every day sealed. Checked ${fStamp(check.at)}.` : blocked ? 'End of Day cannot start until Internal Audit clears it.' : `Cleared for End of Day by ${s.clearance.by} on ${fStamp(s.clearance.at)}: ${s.clearance.reason}`}
        </p>
        {!check.ok && blocked && (
          <Button block={false} onClick={() => setClearing(true)}>
            Clear End of Day
          </Button>
        )}
      </section>
      {bad.length > 0 && (
        <Panel title="Changed Events" count={bad.length}>
          <DataTable
            pageSize={10}
            rows={bad}
            onRowClick={(l) => navigate(auditPath.changed(l.id))}
            columns={[
              sn,
              { key: 'ref', header: 'Reference', render: (l) => <Ref rec={l.event.record} /> },
              { key: 'was', header: 'What was recorded', wrap: true, render: (l) => <Two main={l.event.text} sub={l.id} /> },
              { key: 'at', header: 'Recorded on', render: (l) => fStamp(l.event.at) },
              { key: 'what', header: 'What changed', wrap: true, render: (l) => changedFields(s, l.id).map((c) => c.field).join(', ') || 'Place in the trail' },
              { key: 'st', header: 'Status', render: (l) => <StatusPill tone={status(l) === 'Not reviewed' ? 'amber' : 'blue'} label={status(l)} /> },
              rowMenu((l) => l.id, (l) => [
                { label: 'View', icon: Eye, onClick: () => navigate(auditPath.changed(l.id)) },
                !s.flags[l.id]?.findingId && { label: 'Raise Finding', icon: TriangleAlert, onClick: () => desk.raise(l.id) },
                hasTrail(l.event) && { label: 'Open Entity Trail', icon: ScanSearch, onClick: () => navigate(auditPath.entity(l.event.record.ref)) },
              ]),
            ]}
          />
        </Panel>
      )}
      <Panel title="Sealed Business Days">
        <DataTable
          pageSize={10}
          rows={days}
          columns={[
            { key: 'day', header: 'Day', render: (d) => fDay(d.day) },
            { key: 'count', header: 'Events', align: 'right' },
            { key: 'ok', header: 'Check', render: (d) => <StatusPill tone={d.ok ? 'green' : 'red'} label={d.ok ? 'Matches' : 'Changed'} /> },
            { key: 'seal', header: 'Day seal', render: (d) => <span className="adt-mono" title={d.seal}>{short(d.seal)}</span> },
          ]}
        />
      </Panel>
      <Panel
        title="Chain"
        count={check.count}
        actions={
          !check.ok && (
            <button type="button" className="adt-link" onClick={() => setGoto(check.firstBad)}>
              Go to the broken link
            </button>
          )
        }
      >
        <DataTable
          pageSize={CHAIN_SIZE}
          rows={chain}
          rowKey="key"
          rowClass={(l) => (l.ok ? undefined : 'adt-row-flag')}
          onRowClick={(l) => (l.ok ? desk.open(l.id) : navigate(auditPath.changed(l.id)))}
          columns={[
            { key: 'n', header: '#', width: 56, render: (l) => <span className="muted num">{l.n}</span> },
            { key: 'ev', header: 'Event', wrap: true, render: (l) => <Two main={l.event.text} sub={`${l.id} · ${fStamp(l.event.at)}`} /> },
            { key: 'h', header: 'Chain hash', render: (l) => (l.ok ? <span className="adt-mono">{short(l.seal)}</span> : <Two mono main={`stored ${short(l.seal)}`} sub={l.missing ? 'deleted' : `recomputed ${short(l.now)}`} />) },
            { key: 'ok', header: 'Link', render: (l) => <StatusPill tone={l.ok ? 'green' : 'red'} label={l.ok ? 'ok' : 'mismatch'} /> },
          ]}
        />
      </Panel>
      {clearing && (
        <ReasonDialog
          title="Clear End of Day"
          description="Only when tonight’s postings are known to be safe. The event stays changed and flagged."
          confirm="Clear End of Day"
          onClose={() => setClearing(false)}
          onConfirm={(reason) => {
            audit.clearEod(reason);
            toast('End of Day cleared');
            setClearing(false);
          }}
        />
      )}
    </>
  );
}
export const AuditIntegrityPage = () => (
  <AuditDesk page="Integrity">
    <Integrity />
  </AuditDesk>
);

function Changed({ id }) {
  const s = useAudit();
  const desk = useDesk();
  const navigate = useNavigate();
  const e = s.check.links.find((l) => l.id === id)?.event ?? null;
  if (!e)
    return (
      <>
        <PageHeader backTo={auditPath.integrity} title="Changed Event" />
        <Panel>{blank('Nothing is recorded with this id')}</Panel>
      </>
    );
  const still = isChanged(s, id);
  const st = flagState(s, id);
  return (
    <>
      <PageHeader
        backTo={auditPath.integrity}
        title={e.text}
        actions={
          <>
            <Button block={false} variant="outline" disabled={Boolean(s.told[id])} onClick={() => desk.tellIt(id)}>
              <MailWarning size={15} />
              {s.told[id] ? 'IT Told' : 'Tell IT'}
            </Button>
            <Button block={false} variant="outline" disabled={Boolean(s.holds[e.record.ref])} onClick={() => desk.hold(e.record.ref)}>
              <Lock size={15} />
              {s.holds[e.record.ref] ? 'On Legal Hold' : 'Place Legal Hold'}
            </Button>
            <Button block={false} variant="outline" onClick={() => desk.evidence(id)}>
              <Download size={15} />
              Export Evidence
            </Button>
            {st.findingId ? (
              <Button block={false} onClick={() => navigate(auditPath.finding(st.findingId))}>
                View Finding
              </Button>
            ) : (
              <Button block={false} onClick={() => desk.raise(id)}>
                Raise Finding
              </Button>
            )}
          </>
        }
      />
      <section className={`adt-result${still ? ' is-bad' : ''}`}>
        {still ? <Link2Off size={20} /> : <Link2 size={20} />}
        <p>
          <b>{still ? 'Changed after recording' : 'The recorded value is back'}</b>
          {still ? 'The change did not go through Egora, so there is no maker, approval or reason. Trust the recorded value.' : 'What is stored now matches what was sealed.'}
        </p>
      </section>
      {still && (
        <DetailSection title="Recorded Against Stored Now">
          <ChangeTable s={s} heads={['Field', 'Recorded (sealed)', 'Stored now']} rows={changedFields(s, id)} />
        </DetailSection>
      )}
      <DetailSection
        title="The Original Event"
        fields={[
          ['When', fStamp(e.at)],
          ['Who', `${e.who.name} · ${e.who.role}`],
          ['Authority', e.authority],
          ['Record', <Ref key="r" rec={e.record} />],
          ['Fingerprint', <span key="f" className="adt-mono adt-break">{sealOf(s, id)}</span>, { wide: true }],
        ]}
      />
      <DetailSection title="What to Do">
        <ol className="adt-todo">
          <li>Raise a finding for IT Operations to explain the change and put the value back.</li>
          <li>Place a legal hold on the record.</li>
          <li>Export the evidence.</li>
          <li>Clear End of Day only when tonight’s postings are known to be safe.</li>
        </ol>
      </DetailSection>
      <ActivityFor events={recordOf(s, e.record.ref)?.events ?? [e]} />
    </>
  );
}
export function AuditChangedPage() {
  const { id } = useParams();
  return (
    <AuditDesk key={id} page={`Integrity › ${id}`}>
      <Changed id={id} />
    </AuditDesk>
  );
}

/* ---------- coverage register ---------- */
const DOT = { seen: 'seen', none: 'not seen yet', old: 'not seen in 30 days' };
function Coverage() {
  const s = useAudit();
  const [q, setQ] = useState('');
  const rows = useMemo(() => coverage(s).filter((r) => has(q, r.module, ...r.actions.map((a) => a.code))), [s, q]);
  return (
    <>
      <PageHeader title={pageTitle('coverage')} />
      <Panel>
        <TableToolbar search={q} onSearch={setQ} searchPlaceholder="Search module or action" />
        <p className="adt-legend">
          {Object.entries(DOT).map(([k, label]) => (
            <span key={k}>
              <i className={`adt-dot is-${k}`} />
              {label}
            </span>
          ))}
        </p>
        <DataTable
          pageSize={20}
          rows={rows}
          empty={blank('Nothing matches')}
          columns={[
            sn,
            { key: 'module', header: 'Module', render: (r) => <b className="adt-strong">{r.module}</b> },
            {
              key: 'acts',
              header: 'Declared actions',
              wrap: true,
              render: (r) => (
                <span className="adt-codes">
                  {r.actions.map((a) => (
                    <span key={a.code} title={a.meaning}>
                      <i className={`adt-dot is-${a.state}`} />
                      {a.code}
                    </span>
                  ))}
                </span>
              ),
            },
            { key: 'seen', header: 'Seen', align: 'center', render: (r) => `${r.seen}/${r.actions.length}` },
            { key: 'miss', header: 'Not seen in 30 days', align: 'center', headerWrap: true, render: (r) => r.missing.length || <span className="muted">—</span> },
            { key: 'st', header: 'Status', render: (r) => <StatusPill tone={r.status === 'complete' ? 'green' : 'amber'} label={r.status} /> },
          ]}
        />
      </Panel>
    </>
  );
}
export const AuditCoveragePage = () => (
  <AuditDesk page="Coverage Register">
    <Coverage />
  </AuditDesk>
);

/* ---------- exports and reports ---------- */
function Exports() {
  const s = useAudit();
  const list = records(s).filter((r) => r.type !== 'User');
  const [ref, setRef] = useState(() => list.find((r) => r.type === 'Deal')?.ref ?? list[0].ref);
  const r = list.find((x) => x.ref === ref) ?? list[0];
  const events = oldestFirst(r.events);
  const days = daySeals(s).filter((d) => events.some((e) => e.at.startsWith(d.day)));
  const [signed, setSigned] = useState(null);
  const generate = () => {
    const at = nowIso();
    const n = s.events.filter((e) => e.record.ref === 'Export').length + 1;
    setSigned(
      buildExport({
        id: `EXP/${at.slice(0, 10).replaceAll('-', '')}/${String(n).padStart(4, '0')}`,
        at,
        by: { name: myName(), role: myRole() },
        record: r,
        events,
        days,
        sealOf: (id) => sealOf(s, id),
        intact: !events.some((e) => isChanged(s, e.id)),
      })
    );
    audit.signedExport(r.ref);
  };
  const facts = [
    ['Tenant', INSTITUTION.name],
    ['Entity', `${r.ref}${r.name ? ` · ${r.name}` : ''}`],
    ['Generated by', 'You, when generated'],
    ['Events', events.length],
    ['Day anchors', plural(days.length, 'day')],
    ['Signature', 'Added by the export service'],
    ['Verify at', 'egora/verify'],
  ];
  return (
    <>
      <PageHeader title={pageTitle('exports')} />
      <div className="adt-cols adt-cols--even">
        <Panel title="Export Preview">
          <div className="adt-pad adt-stack">
            <SearchSelectField label="Record" value={r.ref} options={list.map((x) => ({ value: x.ref, label: x.ref, meta: `${x.type}${x.name ? ` · ${x.name}` : ''}` }))} onChange={setRef} />
            <dl className="adt-facts">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <ul className="adt-next">
              {events.slice(0, 3).map((e) => (
                <li key={e.id}>
                  <small>{`${fStamp(e.at)} · ${e.who.name}`}</small>
                  {e.text}
                </li>
              ))}
            </ul>
            <Button onClick={generate}>Generate Signed Export (PDF + JSON)</Button>
          </div>
        </Panel>
        <Panel title="Saved Queries and Schedules">
          <DataTable
            pageSize={10}
            rows={SAVED_QUERIES.map(([name, owner, schedule]) => ({ id: name, name, owner, schedule }))}
            columns={[
              { key: 'name', header: 'Query', wrap: true, render: (x) => <b className="adt-strong">{x.name}</b> },
              { key: 'owner', header: 'Owner' },
              { key: 'schedule', header: 'Schedule', wrap: true },
            ]}
          />
        </Panel>
      </div>
      <SignedExportModal x={signed} onClose={() => setSigned(null)} />
    </>
  );
}
export const AuditExportsPage = () => (
  <AuditDesk page="Exports and Reports">
    <Exports />
  </AuditDesk>
);

/* ---------- findings ---------- */
function Findings() {
  const s = useAudit();
  const desk = useDesk();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const open = params.get('open');
  const opened = s.findings.find((f) => f.id === open);
  const [show, setShow] = useState(opened?.status === 'Closed' ? 'all' : 'open');
  const [q, setQ] = useState('');
  const close = useCallback(() => setParams({}, { replace: true }), [setParams]);
  const n = (f) => s.findings.filter(f).length;
  const rows = useMemo(() => s.findings.filter((f) => (show === 'all' || (show === 'closed') === (f.status === 'Closed')) && has(q, f.id, f.title, f.owner, f.severity)), [s.findings, show, q]);
  return (
    <>
      <PageHeader
        title={pageTitle('findings')}
        actions={
          <Button block={false} onClick={() => navigate(auditPath.newFinding())}>
            <Plus size={16} />
            Raise Finding
          </Button>
        }
      />
      <Panel>
        <TableToolbar
          search={q}
          onSearch={setQ}
          searchPlaceholder="Search reference, finding or owner"
          extra={
            <SegmentedControl
              size="sm"
              label="Show"
              value={show}
              onChange={setShow}
              options={[
                { value: 'open', label: `Open · ${n((f) => f.status !== 'Closed')}` },
                { value: 'closed', label: `Closed · ${n((f) => f.status === 'Closed')}` },
                { value: 'all', label: `All · ${s.findings.length}` },
              ]}
            />
          }
        />
        <DataTable
          pageSize={10}
          rows={rows}
          onRowClick={(f) => setParams({ open: f.id }, { replace: true })}
          empty={blank('No findings here')}
          columns={[
            sn,
            { key: 'id', header: 'Reference', render: (f) => <b className="adt-mono adt-strong">{f.id}</b> },
            { key: 'title', header: 'Finding', wrap: true, render: (f) => <Two main={f.title} sub={f.eventId} /> },
            { key: 'sev', header: 'Severity', render: (f) => <StatusPill tone={SEVERITY_TONE[f.severity]} label={f.severity} /> },
            { key: 'owner', header: 'Owner' },
            { key: 'due', header: 'Due', render: (f) => fDay(f.due) },
            { key: 'st', header: 'Status', render: (f) => <FindingStatus f={f} /> },
            rowMenu((f) => f.id, (f) => [
              { label: 'View', icon: Eye, onClick: () => setParams({ open: f.id }, { replace: true }) },
              f.eventId && { label: 'View the Event', icon: FileWarning, onClick: () => desk.open(f.eventId) },
              { label: 'Export', icon: Download, onClick: () => exportFinding(f) },
            ]),
          ]}
        />
      </Panel>
      {opened && <FindingPanel key={opened.id} id={opened.id} onClose={close} />}
    </>
  );
}
export const AuditFindingsPage = () => (
  <AuditDesk page="Findings">
    <Findings />
  </AuditDesk>
);

function NewFinding() {
  const s = useAudit();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // opens filled in: the event asked for, else the newest flag nobody has reviewed
  const form = useFindingForm(params.get('event') ?? newestFirst(s.events.filter((e) => flagOf(s, e) && flagState(s, e.id).status === 'Not reviewed'))[0]?.id ?? '');
  const raised = useRaised();
  const e = form.f.eventId ? eventById(s, form.f.eventId) : null;
  const submit = (ev) => {
    ev.preventDefault();
    const id = form.submit();
    if (id) raised(id);
  };
  return (
    <>
      <PageHeader backTo={auditPath.findings} title="Raise Finding" />
      <form className="adt-cols" onSubmit={submit} noValidate>
        <Panel>
          <div className="adt-pad adt-pad--top">
            <FindingFields form={form} linkable />
          </div>
          <div className="adt-formfoot">
            <Button type="button" block={false} variant="outline" onClick={() => navigate(auditPath.findings)}>
              Cancel
            </Button>
            <Button type="submit" block={false}>
              Raise Finding
            </Button>
          </div>
        </Panel>
        <div className="adt-side adt-side--stick">
          <Panel title="Evidence">
            {e ? (
              <div className="adt-pad adt-stack">
                <div className="adt-tags">
                  <ClassTag kind={e.kind} />
                  <FlagTag flag={flagOf(s, e)} />
                  <Outcome e={e} />
                </div>
                <b className="adt-strong">{e.text}</b>
                <dl className="adt-facts">
                  {[['Event', e.id], ['When', fStamp(e.at)], ['Who', `${e.who.name} · ${e.who.role}`], ['Record', e.record.ref], ['Authority', e.authority], ['Outcome', outcomeOf(e)]].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                {e.changes?.length > 0 && <ChangeTable s={s} heads={['Field', 'Before', 'After']} rows={e.changes} />}
                {(e.reason || e.context) && <p className="adt-quiet">{[e.reason, e.context].filter(Boolean).join(' · ')}</p>}
              </div>
            ) : (
              <p className="adt-none">No event is linked. This is a general finding.</p>
            )}
          </Panel>
        </div>
      </form>
    </>
  );
}
export function AuditNewFindingPage() {
  const [params] = useSearchParams();
  return (
    <AuditDesk page="Raise Finding">
      <NewFinding key={params.get('event') ?? ''} />
    </AuditDesk>
  );
}
