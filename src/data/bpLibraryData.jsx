import { Link } from 'react-router-dom';
import {
  AlarmClock,
  Bot,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileDiff,
  FlaskConical,
  Gauge,
  GitBranch,
  Hash,
  Inbox,
  KeyRound,
  LayoutTemplate,
  Link2,
  ListChecks,
  Plug,
  Radio,
  Route,
  Shield,
  Shuffle,
  Sparkles,
  Split,
  Timer,
  Users,
  Workflow,
} from 'lucide-react';
import { BP_BASE } from '../config/businessProcess.js';
import { bpItemPath, bpItems, bpUsage, countSteps, findBpItem } from './bpLibrary.js';
import { queueLoad } from './bpRuns.js';
import { BP_PRODUCTS, dealField } from './bpLibrarySeeds.js';
import { formatDateTime } from '../utils/format.js';

/*
 * Per-kind configuration the generic library pages read (spec §18 `BP_MODULES`): page wording, list columns and
 * filters, and what the view page shows (hero, fact cards, detail cards). The form lives in components/BpEditors.jsx.
 */

const dash = (x) => (x === '' || x == null ? '—' : x);
export const appliesText = (list = []) => (list.length === BP_PRODUCTS.length ? 'All products' : list.length ? `${list[0]}${list.length > 1 ? ` +${list.length - 1}` : ''}` : '—');
export const slaText = (q) => (q.sla ? `${q.sla} ${q.slaUnit === 'business days' ? (Number(q.sla) === 1 ? 'business day' : 'business days') : Number(q.sla) === 1 ? 'hour' : 'hours'}` : '—');
export const answerText = (r) => (r.answerKind === 'Yes / no' ? 'Yes / no' : `${r.answerName || 'Answer'} (${r.answers?.length ?? 0} answers)`);
export const nameOf = (kind, id) => findBpItem(kind, id)?.name ?? (id || '—');
export const testText = (a) => a.lastTest?.result ?? 'Not tested';
const itemLink = (kind, id) => {
  const r = findBpItem(kind, id);
  return r ? (
    <Link className="cell-link" to={bpItemPath(kind, r.id)} onClick={(e) => e.stopPropagation()}>
      {r.name}
    </Link>
  ) : (
    dash(id)
  );
};
const list = (items) => (items?.length ? items.join(', ') : '—');
const n = (x) => <span className="num">{x}</span>;

// a sortable, exportable column: text(r) is the value used for sorting and export; render(r) what the cell shows
const col = (key, header, text, render, extra = {}) => ({ key, header, sortable: true, sortValue: text, text, render: render ?? text, ...extra });
const idCol = (kind, header) =>
  col('id', header, (r) => r.id, (r) => (
    <Link to={bpItemPath(kind, r.id)} className="cell-link" onClick={(e) => e.stopPropagation()}>
      <b className="ref">{kind === 'queue' || kind === 'template' ? (r.code || r.id) : r.id}</b>
    </Link>
  ));
const nameCol = (header) => col('name', header, (r) => r.name, undefined, { wrap: true });
const versionCol = col('version', 'Version', (r) => r.version, (r) => n(`v${r.version}`), { align: 'right' });
const filter = (key, label, get, options) => ({ key, label, get, options });
const statusFilter = filter('status', 'Status', (r) => r.status, ['Draft', 'Pending approval', 'Active', 'Deactivated']);
const uniq = (items, get) => [...new Set(items.map(get).filter(Boolean))].sort();

/* ---------- the modules ---------- */

export const BP_MODULES = {
  queue: {
    title: 'Queues',
    subtitle: 'Where tasks for people wait, who works them, and how long each may take.',
    newLabel: 'New queue',
    icon: Inbox,
    searchPlaceholder: 'Search by name, code, ID or role…',
    search: (r) => [r.name, r.code, r.id, ...(r.roles ?? [])].join(' '),
    columns: () => [
      idCol('queue', 'Code'),
      nameCol('Queue Name'),
      col('type', 'Type', (r) => r.type),
      col('roles', 'Roles', (r) => list(r.roles), undefined, { wrap: true }),
      col('handOut', 'Hand-out', (r) => r.handOut),
      col('sla', 'Default SLA', (r) => slaText(r)),
      col('waiting', 'Waiting now', (r) => queueLoad(r.id).waiting, (r) => n(queueLoad(r.id).waiting), { align: 'right' }),
      col('late', 'Late', (r) => queueLoad(r.id).late, (r) => <span className={`num${queueLoad(r.id).late ? ' bp-late' : ''}`}>{queueLoad(r.id).late}</span>, { align: 'right' }),
    ],
    filters: () => [filter('type', 'Type', (r) => r.type, ['Input', 'Review', 'Authorise']), filter('handOut', 'Hand-out', (r) => r.handOut, ['Pick up', 'In turn', 'Least busy']), statusFilter],
    view: (r) => {
      const load = queueLoad(r.id);
      return {
        tag: r.code || r.id,
        subtitle: `${r.type} queue · ${r.handOut}`,
        highlights: [
          { icon: Users, text: list(r.roles) },
          { icon: Timer, text: `SLA ${slaText(r)}` },
        ],
        facts: [
          { label: 'Type', value: r.type, icon: Inbox, tone: 'purple' },
          { label: 'Waiting now', value: String(load.waiting), icon: Clock, tone: 'blue' },
          { label: 'Late', value: String(load.late), icon: AlarmClock, tone: load.late ? 'amber' : 'green' },
          { label: 'Default SLA', value: slaText(r), icon: Timer, tone: 'green' },
        ],
        cards: [
          { title: 'Queue', fields: [['Queue name', r.name], ['Code', dash(r.code)], ['Queue type', r.type], ['Status', r.status], ['Purpose', dash(r.purpose), { wide: true }]] },
          { title: 'Who works it', fields: [['Roles', list(r.roles)], ['Branches', list(r.branches)], ['How work is handed out', r.handOut], ['Tasks per person', r.limitTasks ? `Up to ${r.tasksPerPerson}` : 'No limit']] },
          {
            title: 'Time',
            fields: [
              ['Default SLA', slaText(r)],
              ['Working hours', dash(r.workingHours)],
              ['Holiday calendar', dash(r.calendar)],
              ['Remind after', r.remindAfter ? `${r.remindAfter} hours` : '—'],
              ['Escalate to', r.escalateTo ? itemLink('queue', r.escalateTo) : '—'],
              ['Supervisors', list(r.supervisors)],
            ],
          },
          {
            title: 'Which deals',
            fields: [
              ['Currencies', r.currencyMode === 'All' ? 'All currencies' : `${r.currencyMode}: ${list(r.currencies)}`],
              ['Amount in USD equivalent', r.amountMode === 'Any' ? 'Any amount' : `${r.amountMode} ${Number(r.amountLimit).toLocaleString('en-US')}`],
            ],
          },
          {
            title: 'Claim policy',
            fields: [
              ['Who sees a claimed task', r.claimVisibility],
              ['Who can take it over', r.takeOver === 'Supervisors, then the same role after N hours' ? `Supervisors, then the same role after ${r.takeOverHours} hours` : r.takeOver],
              ['Auto-release', r.autoRelease === 'Never' ? 'Never' : `After ${r.autoReleaseHours} hours`],
            ],
          },
        ],
      };
    },
  },

  decisionRule: {
    title: 'Decision Rules',
    subtitle: 'Decision tables that answer a question, such as which approval level a deal needs.',
    newLabel: 'New decision rule',
    icon: GitBranch,
    searchPlaceholder: 'Search by rule ID or name…',
    search: (r) => [r.id, r.name, r.question].join(' '),
    columns: () => [
      idCol('decisionRule', 'Rule ID'),
      nameCol('Rule Name'),
      col('appliesTo', 'Applies to', (r) => appliesText(r.appliesTo)),
      col('service', 'Service', (r) => r.service),
      col('answer', 'Answer', answerText),
      col('rows', 'Rows', (r) => r.rows.length, (r) => n(r.rows.length), { align: 'right' }),
      versionCol,
    ],
    filters: (items) => [filter('service', 'Service', (r) => r.service, uniq(items, (r) => r.service)), filter('answer', 'Answer', (r) => r.answerKind, ['Yes / no', 'Several named answers']), statusFilter],
    view: (r) => ({
      subtitle: r.question,
      highlights: [{ icon: Split, text: answerText(r) }, { icon: Route, text: r.matchPolicy }],
      facts: [
        { label: 'Answer', value: r.answerKind === 'Yes / no' ? 'Yes / no' : `${r.answers.length} answers`, icon: Split, tone: 'purple' },
        { label: 'Rows', value: String(r.rows.length), icon: Hash, tone: 'blue' },
        { label: 'Inputs', value: String(r.inputs.length), icon: ListChecks, tone: 'green' },
        { label: 'Match policy', value: r.matchPolicy, icon: Route, tone: 'amber' },
      ],
      cards: [
        {
          title: 'What it decides',
          fields: [
            ['Rule ID', r.id],
            ['Name', r.name],
            ['Service', r.service],
            ['Applies to', list(r.appliesTo)],
            ['Answer kind', r.answerKind],
            ['Answer name', dash(r.answerName)],
            ['Answers', list(r.answers)],
            ['Match policy', r.matchPolicy],
            ['What it decides', r.question, { wide: true }],
          ],
        },
        { title: 'Decision table', table: decisionTable(r) },
      ],
    }),
  },

  transformationRule: {
    title: 'Transformation Rules',
    subtitle: 'Field mappings that turn deal data into another shape, such as a SWIFT message or an API request.',
    newLabel: 'New transformation rule',
    icon: Shuffle,
    searchPlaceholder: 'Search by rule ID or name…',
    search: (r) => [r.id, r.name, r.source, r.target].join(' '),
    columns: () => [
      idCol('transformationRule', 'Rule ID'),
      nameCol('Rule Name'),
      col('from', 'From', (r) => `${r.fromKind}${r.fromKind === 'Sample JSON' ? '' : ` · ${r.source}`}`),
      col('to', 'To', (r) => `${r.toKind} · ${targetText(r)}`),
      col('mode', 'Mode', (r) => r.mode),
      col('mappings', 'Mappings', (r) => (r.mode === 'Visual mapping' ? r.mappings.length : 0), (r) => (r.mode === 'Visual mapping' ? n(r.mappings.length) : <span className="muted">Template</span>), { align: 'right' }),
      versionCol,
    ],
    filters: () => [filter('mode', 'Mode', (r) => r.mode, ['Visual mapping', 'FreeMarker template']), filter('target', 'Target', (r) => r.toKind, ['API request', 'Message', 'Sample JSON']), statusFilter],
    view: (r) => ({
      subtitle: dash(r.description),
      highlights: [{ icon: Shuffle, text: `${r.fromKind} → ${r.toKind}` }],
      facts: [
        { label: 'Mode', value: r.mode, icon: Shuffle, tone: 'purple' },
        { label: 'From', value: r.fromKind === 'Sample JSON' ? 'Sample JSON' : r.source, icon: Workflow, tone: 'blue' },
        { label: 'To', value: targetText(r), icon: Route, tone: 'green' },
        { label: 'Mappings', value: r.mode === 'Visual mapping' ? String(r.mappings.length) : 'Template', icon: Hash, tone: 'amber' },
      ],
      cards: [
        {
          title: 'From and to',
          fields: [
            ['Rule ID', r.id],
            ['Name', r.name],
            ['Mode', r.mode],
            ['From', r.fromKind],
            ['Source', r.fromKind === 'Sample JSON' ? <pre className="bp-code">{r.source}</pre> : r.source],
            ['To', r.toKind],
            ['Target', r.toKind === 'Sample JSON' ? <pre className="bp-code">{r.target}</pre> : targetText(r)],
            ['Description', dash(r.description), { wide: true }],
          ],
        },
        r.mode === 'Visual mapping' ? { title: `Mappings (${r.mappings.length})`, table: mappingsTable(r.mappings) } : { title: 'Template', content: <pre className="bp-code">{r.template}</pre> },
        ...(r.previous ? [{ title: `Compared with version ${r.previous.version}`, icon: FileDiff, compare: true }] : []),
      ],
    }),
  },

  api: {
    title: 'APIs',
    newLabel: 'New API',
    icon: Plug,
    searchPlaceholder: 'Search by API ID, name or path…',
    search: (r) => [r.id, r.name, r.path, r.owner].join(' '),
    columns: () => [
      idCol('api', 'API ID'),
      nameCol('API Name'),
      col('path', 'Method and Path', (r) => `${r.method} ${r.path}`, (r) => (
        <span className="bp-endpoint">
          <b>{r.method}</b> {r.path}
        </span>
      )),
      col('connection', 'Connection', (r) => nameOf('connection', r.connection)),
      col('owner', 'Owner team', (r) => r.owner),
      col('reply', 'Reply', (r) => r.reply),
      col('lastTest', 'Last test', testText, (r) => <span className={`bp-test bp-test--${r.lastTest?.result === 'Passed' ? 'ok' : r.lastTest ? 'bad' : 'none'}`}>{testText(r)}</span>),
    ],
    filters: (items) => [filter('owner', 'Owner team', (r) => r.owner, uniq(items, (r) => r.owner)), filter('lastTest', 'Last test', testText, ['Passed', 'Failed', 'Not tested']), statusFilter],
    view: (r) => ({
      subtitle: dash(r.description),
      highlights: [
        { icon: Link2, text: nameOf('connection', r.connection) },
        { icon: Users, text: r.owner },
      ],
      facts: [
        { label: 'Method and path', value: `${r.method} ${r.path}`, icon: Plug, tone: 'purple' },
        { label: 'Connection', value: nameOf('connection', r.connection), icon: Link2, tone: 'blue' },
        { label: 'Reply', value: r.reply, icon: Radio, tone: 'green' },
        { label: 'Last test', value: testText(r), icon: FlaskConical, tone: r.lastTest?.result === 'Failed' ? 'amber' : 'green' },
      ],
      cards: [
        {
          title: 'API',
          fields: [
            ['API ID', r.id],
            ['Name', r.name],
            ['Owner team', r.owner],
            ['Connection', itemLink('connection', r.connection)],
            ['Route', r.route],
            ['Method', r.method],
            ['Endpoint path', <code key="p">{r.path}</code>],
            ['Description', dash(r.description), { wide: true }],
          ],
        },
        {
          title: 'Reply and failure',
          fields: [
            ['Reply', r.reply],
            ['Event to wait for', r.reply === 'Later' ? itemLink('event', r.event) : '—'],
            ['Time limit', r.reply === 'Later' ? `${r.timeLimit} ${r.timeUnit}` : '—'],
            ['Failures that count', list(r.failures)],
            ['Timeout', r.timeout ? `${r.timeout} seconds` : '—'],
            ['Retries', String(r.retries ?? 0)],
          ],
        },
        {
          title: `Inputs (${r.inputs.length})`,
          table: {
            columns: [
              { key: 'name', label: 'Name', render: (i) => <code>{i.name}</code> },
              { key: 'type', label: 'Type' },
              { key: 'required', label: 'Required', render: (i) => (i.required ? 'Yes' : 'No') },
              { key: 'from', label: 'What it comes from', render: (i) => dash(i.from) },
            ],
            rows: r.inputs,
            empty: 'No inputs.',
          },
        },
        {
          title: `Outputs (${r.outputs.length})`,
          table: {
            columns: [
              { key: 'field', label: 'Response field', render: (o) => <code>{o.field}</code> },
              { key: 'saveAs', label: 'Where it is saved', render: (o) => dash(o.saveAs) },
            ],
            rows: r.outputs,
            empty: 'No outputs.',
          },
        },
        { title: 'Test', apiTest: true },
      ],
    }),
  },

  event: {
    title: 'Events',
    newLabel: 'New event',
    icon: Radio,
    searchPlaceholder: 'Search by event ID or name…',
    search: (r) => [r.id, r.name, r.source].join(' '),
    columns: () => [
      idCol('event', 'Event ID'),
      nameCol('Event Name'),
      col('source', 'Comes from', (r) => r.source),
      col('matchedBy', 'Matched by', (r) => r.matchedBy),
      col('fields', 'Fields', (r) => r.fields.length, (r) => n(r.fields.length), { align: 'right' }),
    ],
    filters: () => [filter('source', 'Comes from', (r) => r.source, ['Kafka', 'HTTP', 'SWIFT gateway', 'Customer portal', 'Core banking webhook']), statusFilter],
    view: (r) => ({
      subtitle: dash(r.description),
      highlights: [{ icon: Radio, text: r.source }],
      facts: [
        { label: 'Comes from', value: r.source, icon: Radio, tone: 'purple' },
        { label: 'Matched by', value: r.matchedBy, icon: KeyRound, tone: 'blue' },
        { label: 'Fields', value: String(r.fields.length), icon: Hash, tone: 'green' },
        { label: 'Used in', value: String(bpUsage('event', r.id).length), icon: Workflow, tone: 'amber' },
      ],
      cards: [
        { title: 'Event', fields: [['Event ID', r.id], ['Name', r.name], ['Comes from', r.source], ['Matched by', r.matchedBy], ['Description', dash(r.description), { wide: true }]] },
        {
          title: `Fields (${r.fields.length})`,
          table: { columns: [{ key: 'name', label: 'Name', render: (f) => <code>{f.name}</code> }, { key: 'type', label: 'Type' }], rows: r.fields, empty: 'No fields.' },
        },
      ],
    }),
  },

  connection: {
    title: 'Connections',
    newLabel: 'New connection',
    icon: Link2,
    searchPlaceholder: 'Search by connection ID, name or URL…',
    search: (r) => [r.id, r.name, r.baseUrl].join(' '),
    columns: () => [
      idCol('connection', 'Connection ID'),
      nameCol('Name'),
      col('baseUrl', 'Base URL', (r) => r.baseUrl, (r) => <code className="bp-url">{r.baseUrl}</code>),
      col('auth', 'Authentication', (r) => r.auth),
      col('apis', 'APIs', (r) => apisOn(r.id), (r) => n(apisOn(r.id)), { align: 'right' }),
    ],
    filters: () => [filter('auth', 'Authentication', (r) => r.auth, ['None', 'API key', 'OAuth 2.0', 'Basic', 'Mutual TLS']), statusFilter],
    view: (r) => ({
      subtitle: dash(r.description),
      highlights: [{ icon: Shield, text: r.auth }],
      facts: [
        { label: 'Authentication', value: r.auth, icon: Shield, tone: 'purple' },
        { label: 'Base URL', value: r.baseUrl, icon: Link2, tone: 'blue' },
        { label: 'APIs', value: String(apisOn(r.id)), icon: Plug, tone: 'green' },
      ],
      cards: [{ title: 'Connection', fields: [['Connection ID', r.id], ['Name', r.name], ['Authentication', r.auth], ['Base URL', <code key="u">{r.baseUrl}</code>], ['Description', dash(r.description), { wide: true }]] }],
    }),
  },

  checklistItem: {
    title: 'Checklist Items',
    subtitle: 'Checks a person, a rule or an API must pass at a step.',
    newLabel: 'New checklist item',
    icon: ListChecks,
    searchPlaceholder: 'Search by item ID or text…',
    search: (r) => [r.id, r.name].join(' '),
    columns: () => [
      idCol('checklistItem', 'Item ID'),
      nameCol('Item Text'),
      col('method', 'How It’s Checked', (r) => r.method),
      col('appliesTo', 'Applies to', (r) => appliesText(r.appliesTo)),
      col('onFail', 'If It Fails', (r) => r.onFail),
      versionCol,
    ],
    filters: () => [filter('method', 'How checked', (r) => r.method, ['Person', 'Rule', 'API']), filter('onFail', 'If it fails', (r) => r.onFail, ['Block', 'Override']), statusFilter],
    view: (r) => ({
      subtitle: `Checked by ${r.method === 'Person' ? 'a person' : r.method === 'Rule' ? 'a decision rule' : 'an API'}`,
      highlights: [{ icon: Shield, text: r.onFail === 'Block' ? 'Blocks the task when it fails' : 'Can be overridden with a reason' }],
      facts: [
        { label: 'How it’s checked', value: r.method, icon: ListChecks, tone: 'purple' },
        { label: 'If it fails', value: r.onFail, icon: Shield, tone: r.onFail === 'Block' ? 'amber' : 'blue' },
        { label: 'Applies to', value: appliesText(r.appliesTo), icon: Workflow, tone: 'green' },
      ],
      cards: [
        {
          title: 'Checklist item',
          fields: [
            ['Item ID', r.id],
            ['How it’s checked', r.method],
            ...(r.method === 'Person' ? [['Can attach evidence', r.evidence ? 'Yes' : 'No']] : []),
            ...(r.method === 'Rule' ? [['Decision rule', itemLink('decisionRule', r.rule)], ['Passes when the answer is', dash(r.passValue)]] : []),
            ...(r.method === 'API' ? [['API', itemLink('api', r.api)], ['Passes when', dash(r.passWhen)]] : []),
            ['Applies to', list(r.appliesTo)],
            ['If it fails', r.onFail],
            ...(r.onFail === 'Override' ? [['Roles who may override', list(r.overrideRoles)]] : []),
            ['Item text', r.name, { wide: true }],
          ],
        },
      ],
    }),
  },

  aiSkill: {
    title: 'AI skills',
    newLabel: 'New AI skill',
    icon: Sparkles,
    searchPlaceholder: 'Search by skill ID, name or agent…',
    search: (r) => [r.id, r.name, nameOf('aiAgent', r.agent), r.owner].join(' '),
    columns: () => [
      idCol('aiSkill', 'Skill ID'),
      nameCol('Skill Name'),
      col('agent', 'Agent', (r) => nameOf('aiAgent', r.agent)),
      col('owner', 'Owner', (r) => r.owner),
      col('appliesTo', 'Applies to', (r) => appliesText(r.appliesTo)),
      col('agreement', 'Agreement Rate', (r) => r.agreementRate ?? -1, (r) => (r.agreementRate == null ? <span className="muted">—</span> : n(`${r.agreementRate}%`)), { align: 'right' }),
      versionCol,
    ],
    filters: () => [filter('agent', 'Agent', (r) => nameOf('aiAgent', r.agent), bpItems('aiAgent').map((a) => a.name)), statusFilter],
    view: (r) => ({
      subtitle: `Briefs the ${nameOf('aiAgent', r.agent)}`,
      highlights: [{ icon: Users, text: r.owner }],
      facts: [
        { label: 'Agent', value: nameOf('aiAgent', r.agent), icon: Bot, tone: 'purple' },
        { label: 'Owner', value: r.owner, icon: Users, tone: 'blue' },
        { label: 'Agreement rate', value: r.agreementRate == null ? '—' : `${r.agreementRate}%`, icon: Gauge, tone: 'green' },
        { label: 'Tests', value: r.lastRun ? `${r.lastRun.passed} of ${r.lastRun.total} passed` : `${r.tests.length} not run`, icon: FlaskConical, tone: 'amber' },
      ],
      cards: [
        { title: 'AI skill', fields: [['Skill ID', r.id], ['Name', r.name], ['Agent', itemLink('aiAgent', r.agent)], ['Owner', r.owner], ['Applies to', list(r.appliesTo)], ['Checks against', list(r.checksAgainst)]] },
        { title: 'Instructions', content: <p className="bp-prose">{r.instructions}</p> },
        { title: `Tests (${r.tests.length})`, skillTests: true },
      ],
    }),
  },

  aiAgent: {
    title: 'AI agents',
    icon: Bot,
    searchPlaceholder: 'Search by agent ID or name…',
    search: (r) => [r.id, r.name, r.does].join(' '),
    columns: () => [
      idCol('aiAgent', 'Agent ID'),
      nameCol('Agent Name'),
      col('does', 'What It Does', (r) => r.does, undefined, { wrap: true }),
      col('givesBack', 'Gives Back', (r) => r.givesBack),
      col('skills', 'Skills', (r) => skillsOf(r.id).length, (r) => n(skillsOf(r.id).length), { align: 'right' }),
    ],
    filters: () => [],
    view: (r) => ({
      subtitle: r.does,
      highlights: [{ icon: CheckCircle2, text: `Provided by ${r.provider}` }],
      facts: [
        { label: 'Gives back', value: r.givesBack, icon: Bot, tone: 'purple' },
        { label: 'Autonomy', value: r.autonomy.join(' · '), icon: Gauge, tone: 'blue' },
        { label: 'Skills', value: String(skillsOf(r.id).length), icon: Sparkles, tone: 'green' },
      ],
      cards: [
        { title: 'AI agent information', fields: [['Agent ID', r.id], ['Name', r.name], ['Provided by', r.provider], ['Status', r.status]] },
        {
          title: 'What it can and can’t do',
          fields: [
            ['It can', r.does, { wide: true }],
            ['It can’t', list(r.cannot), { wide: true }],
          ],
        },
        { title: 'What it reads and gives back', fields: [['Reads', r.reads], ['Gives back', r.givesBack]] },
        {
          title: `Skills that brief it (${skillsOf(r.id).length})`,
          table: {
            columns: [
              { key: 'id', label: 'Skill ID', render: (s) => <b className="ref">{s.id}</b> },
              { key: 'name', label: 'Skill Name', render: (s) => itemLink('aiSkill', s.id) },
              { key: 'owner', label: 'Owner' },
              { key: 'status', label: 'Status', pill: true },
            ],
            rows: skillsOf(r.id),
            empty: 'No skills brief this agent yet.',
          },
        },
      ],
    }),
  },

  template: {
    title: 'Templates',
    newLabel: 'New template',
    icon: LayoutTemplate,
    searchPlaceholder: 'Search by code, ID or name…',
    search: (r) => [r.id, r.code, r.name].join(' '),
    columns: () => [
      idCol('template', 'Code'),
      nameCol('Template Name'),
      col('type', 'Type', (r) => r.type),
      col('appliesTo', 'Applies to', (r) => appliesText(r.appliesTo)),
      col('steps', 'Steps', (r) => countSteps(r.blocks), (r) => n(countSteps(r.blocks)), { align: 'right' }),
      col('used', 'Used', templateUsed, (r) => n(templateUsed(r)), { align: 'right' }),
      versionCol,
    ],
    filters: () => [filter('appliesTo', 'Applies to', (r) => r.appliesTo, BP_PRODUCTS), statusFilter],
    view: (r) => ({
      tag: r.code || undefined,
      subtitle: dash(r.description),
      highlights: [{ icon: LayoutTemplate, text: r.type }],
      facts: [
        { label: 'Type', value: r.type, icon: LayoutTemplate, tone: 'purple' },
        { label: 'Steps', value: String(countSteps(r.blocks)), icon: Workflow, tone: 'blue' },
        { label: 'Used', value: r.type === 'Starting point' ? `${templateUsed(r)} times` : `${templateUsed(r)} workflows`, icon: CalendarClock, tone: 'green' },
        { label: 'Applies to', value: appliesText(r.appliesTo), icon: Route, tone: 'amber' },
      ],
      cards: [
        { title: 'Template', fields: [['Template ID', r.id], ['Code', dash(r.code)], ['Name', r.name], ['Type', r.type], ['Applies to', list(r.appliesTo)], ['Description', dash(r.description), { wide: true }]] },
        { title: `Steps (${countSteps(r.blocks)})`, designer: true },
      ],
    }),
  },
};

/* ---------- helpers the configs use ---------- */

function targetText(r) {
  if (r.toKind === 'API request') return nameOf('api', r.target);
  if (r.toKind === 'Sample JSON') return 'Sample JSON';
  return r.target || '—';
}
const apisOn = (connId) => bpItems('api').filter((a) => a.connection === connId).length;
const skillsOf = (agentId) => bpItems('aiSkill').filter((s) => s.agent === agentId);
// Starting point: times used to create a workflow; Reusable step: workflows using it
export const templateUsed = (r) => (r.type === 'Starting point' ? (r.usedCount ?? 0) : bpUsage('template', r.id).filter((u) => u.kind === 'Workflow').length);

const cellText = (c) => (c?.op ? `${c.op} ${c.value}` : 'Any');
function decisionTable(r) {
  return {
    columns: [
      { key: 'n', label: '#', render: (_x, i) => <span className="muted num">{i + 1}</span> },
      ...r.inputs.map((k) => ({ key: k, label: dealField(k)?.label ?? k, render: (row) => (row.isDefault ? <span className="muted">Any</span> : cellText(row.when[k])) })),
      { key: 'answer', label: r.answerName || 'Answer', render: (row) => <b>{row.answer}</b> },
      { key: 'isDefault', label: 'Default', render: (row) => (row.isDefault ? 'Yes' : '') },
    ],
    rows: r.rows,
    empty: 'No rows.',
  };
}

export function mappingsTable(mappings) {
  return {
    columns: [
      { key: 'target', label: 'Target field', render: (m) => <code>{m.target}</code> },
      { key: 'fill', label: 'Fill type' },
      { key: 'source', label: 'Source field or value', render: (m) => dash(dealField(m.source)?.label ?? m.source) },
      { key: 'transform', label: 'Field transform', render: (m) => dash(m.transform) },
    ],
    rows: mappings,
    empty: 'No mappings.',
  };
}

// The tab pages of Integrations, AI Skills and Templates
export const BP_TABBED = {
  integrations: {
    title: 'Integrations',
    subtitle: 'The APIs a workflow calls, the events it can wait for, and the saved connections they use.',
    tabs: [
      { value: 'apis', label: 'APIs', kind: 'api' },
      { value: 'events', label: 'Events', kind: 'event' },
      { value: 'connections', label: 'Connections', kind: 'connection' },
    ],
  },
  aiSkills: {
    title: 'AI Skills',
    subtitle: 'The bank’s briefing notes for the trained AI agents. The agents are provided; the skills are yours.',
    tabs: [
      { value: 'skills', label: 'AI skills', kind: 'aiSkill' },
      { value: 'agents', label: 'AI agents', kind: 'aiAgent' },
    ],
  },
  templates: {
    title: 'Templates',
    subtitle: 'Starting points for new workflows, and reusable steps for many workflows.',
    tabs: [
      { value: 'starting', label: 'Starting points', kind: 'template', type: 'Starting point' },
      { value: 'reusable', label: 'Reusable steps', kind: 'template', type: 'Reusable step' },
    ],
  },
};

export const fmtWhen = (iso) => (iso ? formatDateTime(iso) : '—');
export { BP_BASE };
